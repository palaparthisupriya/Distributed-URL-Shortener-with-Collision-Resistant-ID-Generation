const { createClient, commandOptions } = require('redis');
const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

const redisClient = createClient({ url: process.env.REDIS_URL });
const pgPool = new Pool({ connectionString: process.env.DATABASE_URL });

const STREAM_KEY = 'clicks';
const GROUP_NAME = 'analytics_workers';
const CONSUMER_NAME = `worker_${Math.random().toString(36).substring(7)}`;

async function init() {
    await redisClient.connect();
    
    // Create consumer group if not exists
    try {
        await redisClient.xGroupCreate(STREAM_KEY, GROUP_NAME, '0', { MKSTREAM: true });
    } catch (err) {
        if (err.message !== 'BUSYGROUP Consumer Group name already exists') {
            console.error('Error creating consumer group:', err);
        }
    }

    console.log('Worker started, listening for events...');
    processEvents();
}

async function processEvents() {
    while (true) {
        try {
            // Read from stream
            const results = await redisClient.xReadGroup(
                commandOptions({ isolated: true }),
                GROUP_NAME,
                CONSUMER_NAME,
                [
                    {
                        key: STREAM_KEY,
                        id: '>'
                    }
                ],
                {
                    COUNT: 10,
                    BLOCK: 5000
                }
            );

            if (results && results.length > 0) {
                const messages = results[0].messages;
                const aggregations = {};

                for (const msg of messages) {
                    const { short_code, timestamp } = msg.message;
                    // Truncate timestamp to hour
                    const hour = new Date(timestamp);
                    hour.setMinutes(0, 0, 0);
                    const hourISO = hour.toISOString();

                    const key = `${short_code}:${hourISO}`;
                    aggregations[key] = (aggregations[key] || 0) + 1;
                }

                // Batch UPSERT to PostgreSQL
                for (const [key, count] of Object.entries(aggregations)) {
                    const [short_code, hour] = key.split(/:(.+)/); // Split at first colon
                    await pgPool.query(
                        `INSERT INTO analytics_hourly (short_code, hour, click_count)
                         VALUES ($1, $2, $3)
                         ON CONFLICT (short_code, hour)
                         DO UPDATE SET click_count = analytics_hourly.click_count + EXCLUDED.click_count`,
                        [short_code, hour, count]
                    );
                }

                // Acknowledge messages
                const ids = messages.map(m => m.id);
                await redisClient.xAck(STREAM_KEY, GROUP_NAME, ids);
            }
        } catch (err) {
            console.error('Error processing events:', err);
            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }
}

init().catch(err => console.error('Initialization error:', err));
