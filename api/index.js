const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { query } = require('./utils/db');
const { client, connectRedis } = require('./utils/redis');
const { generateHash, generateSnowflake } = require('./utils/idGenerator');

const path = require('path');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const nodeId = process.env.NODE_ID || 1;
const baseUrl = process.env.BASE_URL || `http://localhost:${port}`;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Redis connection
connectRedis();

// Shorten URL Endpoint
app.post('/api/shorten', async (req, res) => {
    const { url, strategy, expires_at } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    let shortCode;
    try {
        if (strategy === 'snowflake') {
            shortCode = generateSnowflake(nodeId);
        } else {
            // Default to hash strategy
            shortCode = generateHash(url);
        }

        // Handle possible collisions for hash strategy (simple retry logic)
        let retryCount = 0;
        let success = false;
        while (retryCount < 3 && !success) {
            try {
                await query(
                    'INSERT INTO urls (short_code, original_url, strategy, expires_at) VALUES ($1, $2, $3, $4)',
                    [shortCode, url, strategy || 'hash', expires_at || null]
                );
                success = true;
            } catch (err) {
                if (err.code === '23505' && strategy !== 'snowflake') { // Unique violation
                    shortCode = generateHash(url, Math.random().toString());
                    retryCount++;
                } else {
                    throw err;
                }
            }
        }

        if (!success) {
            return res.status(500).json({ error: 'Failed to generate a unique short code' });
        }

        res.status(201).json({
            short_url: `${baseUrl}/${shortCode}`
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Redirect Endpoint
app.get('/:shortCode', async (req, res) => {
    const { shortCode } = req.params;

    try {
        // 1. Check Redis Cache
        const cachedUrl = await client.get(`url:${shortCode}`);
        if (cachedUrl) {
            // Publish click event asynchronously
            publishClickEvent(shortCode);
            res.set('X-Cache-Status', 'HIT');
            return res.redirect(cachedUrl);
        }

        // 2. Query Postgres
        const result = await query(
            'SELECT original_url, expires_at FROM urls WHERE short_code = $1',
            [shortCode]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Short URL not found' });
        }

        const { original_url, expires_at } = result.rows[0];

        // 3. Check Expiry
        if (expires_at && new Date(expires_at) < new Date()) {
            return res.status(404).json({ error: 'Short URL has expired' });
        }

        // 4. Populate Cache (TTL: 24 hours)
        await client.set(`url:${shortCode}`, original_url, {
            EX: 86400
        });

        // 5. Publish click event
        publishClickEvent(shortCode);

        res.set('X-Cache-Status', 'MISS');
        res.redirect(original_url);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Analytics Implementation and helper functions follow...
async function publishClickEvent(shortCode) {
    try {
        const event = {
            short_code: shortCode,
            timestamp: new Date().toISOString()
        };
        // Publish to Redis Stream 'clicks'
        await client.xAdd('clicks', '*', event);
    } catch (err) {
        console.error('Failed to publish click event:', err);
    }
}

// Analytics Endpoint
app.get('/api/analytics/:shortCode', async (req, res) => {
    const { shortCode } = req.params;

    try {
        const totalClicksResult = await query(
            'SELECT SUM(click_count) as total_clicks FROM analytics_hourly WHERE short_code = $1',
            [shortCode]
        );

        const historyResult = await query(
            'SELECT hour, click_count as clicks FROM analytics_hourly WHERE short_code = $1 ORDER BY hour ASC',
            [shortCode]
        );

        const totalClicks = parseInt(totalClicksResult.rows[0].total_clicks) || 0;

        res.status(200).json({
            total_clicks: totalClicks,
            history: historyResult.rows
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.listen(port, () => {
    console.log(`API Service listening at http://localhost:${port}`);
});
