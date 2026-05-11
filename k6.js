import http from 'k6/http';
import { check, sleep } from 'k6';
import { randomString } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

export const options = {
    vus: 50,
    duration: '1m',
};

const BASE_URL = 'http://localhost:3000';

export default function () {
    // 1. Shorten a URL (Write Load)
    const longUrl = `https://example.com/${randomString(10)}`;
    const strategy = Math.random() > 0.5 ? 'hash' : 'snowflake';
    
    const shortenRes = http.post(`${BASE_URL}/api/shorten`, JSON.stringify({
        url: longUrl,
        strategy: strategy
    }), {
        headers: { 'Content-Type': 'application/json' },
    });

    check(shortenRes, {
        'shorten success': (r) => r.status === 201,
        'has short_url': (r) => JSON.parse(r.body).short_url !== undefined,
    });

    if (shortenRes.status === 201) {
        const shortUrl = JSON.parse(shortenRes.body).short_url;
        const shortCode = shortUrl.split('/').pop();

        // 2. Redirect (Read Load) - Simulate multiple hits to test cache
        for (let i = 0; i < 3; i++) {
            const redirectRes = http.get(`${BASE_URL}/${shortCode}`, {
                redirects: 0,
            });

            check(redirectRes, {
                'redirect success': (r) => r.status === 302,
                'cache header present': (r) => r.headers['X-Cache-Status'] !== undefined,
            });

            sleep(0.1);
        }

        // 3. Analytics (Aggregation Load)
        const analyticsRes = http.get(`${BASE_URL}/api/analytics/${shortCode}`);
        check(analyticsRes, {
            'analytics success': (r) => r.status === 200,
        });
    }

    sleep(1);
}
