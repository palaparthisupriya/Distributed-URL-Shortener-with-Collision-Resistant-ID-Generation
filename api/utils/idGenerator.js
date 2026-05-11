const crypto = require('crypto');

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function toBase62(num) {
    if (num === 0n) return BASE62[0];
    let res = '';
    while (num > 0n) {
        res = BASE62[Number(num % 62n)] + res;
        num /= 62n;
    }
    return res;
}

// Snowflake settings
const EPOCH = 1672531200000n; // 2023-01-01T00:00:00Z
let sequence = 0n;
let lastTimestamp = -1n;

function generateSnowflake(nodeId) {
    let timestamp = BigInt(Date.now());

    if (timestamp < lastTimestamp) {
        throw new Error('Clock moved backwards');
    }

    if (timestamp === lastTimestamp) {
        sequence = (sequence + 1n) & 4095n;
        if (sequence === 0n) {
            while (timestamp <= lastTimestamp) {
                timestamp = BigInt(Date.now());
            }
        }
    } else {
        sequence = 0n;
    }

    lastTimestamp = timestamp;

    const id = ((timestamp - EPOCH) << 22n) |
               (BigInt(nodeId) << 12n) |
               sequence;
    
    return toBase62(id);
}

function generateHash(url, salt = '') {
    const hash = crypto.createHash('md5').update(url + salt + Date.now()).digest('hex');
    // Take first 8 bytes (16 hex chars) and convert to BigInt for Base62
    const num = BigInt('0x' + hash.substring(0, 10));
    return toBase62(num);
}

module.exports = {
    generateSnowflake,
    generateHash
};
