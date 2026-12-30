const http = require('http');

/**
 * Minimal in-memory Upstash Redis REST API mock server for local/CI tests.
 * Validates Bearer token authentication and handles EVAL, DECR, and DEL commands.
 */
async function startMockUpstashServer(token = 'mock-upstash-test-token') {
    const store = new Map(); // key -> { count: number, expiresAt: number }
    let failMode = false;
    let requestCount = 0;

    function pruneIfExpired(key) {
        const entry = store.get(key);
        if (entry && Date.now() >= entry.expiresAt) {
            store.delete(key);
            return null;
        }
        return entry || null;
    }

    function executeCommand(cmd) {
        if (!Array.isArray(cmd) || cmd.length === 0) {
            return { error: 'Empty command' };
        }
        const op = String(cmd[0]).toUpperCase();

        if (op === 'EVAL') {
            // ["EVAL", script, numKeys, key, windowMs]
            const key = String(cmd[3] ?? '');
            const windowMs = Number(cmd[4] ?? 60_000);
            const now = Date.now();
            let entry = pruneIfExpired(key);
            if (!entry) {
                entry = { count: 1, expiresAt: now + windowMs };
                store.set(key, entry);
            } else {
                entry.count += 1;
            }
            const pttl = Math.max(0, entry.expiresAt - now);
            return { result: [entry.count, pttl] };
        }

        if (op === 'DECR') {
            const key = String(cmd[1] ?? '');
            const entry = pruneIfExpired(key);
            if (!entry) {
                store.set(key, { count: -1, expiresAt: Date.now() + 60_000 });
                return { result: -1 };
            }
            entry.count -= 1;
            return { result: entry.count };
        }

        if (op === 'DEL') {
            let deleted = 0;
            for (const rawKey of cmd.slice(1)) {
                if (store.delete(String(rawKey))) deleted += 1;
            }
            return { result: deleted };
        }

        return { error: `Unsupported mock command: ${op}` };
    }

    const server = http.createServer((req, res) => {
        const auth = req.headers.authorization || '';
        if (auth !== `Bearer ${token}`) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'WRONGPASS invalid or missing auth token' }));
            return;
        }

        if (failMode) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Simulated Upstash outage' }));
            return;
        }

        let body = '';
        req.on('data', (chunk) => {
            body += chunk;
        });
        req.on('end', () => {
            requestCount += 1;
            try {
                const payload = JSON.parse(body || '[]');
                res.writeHead(200, { 'Content-Type': 'application/json' });
                if (req.url === '/pipeline' || (Array.isArray(payload) && Array.isArray(payload[0]))) {
                    res.end(JSON.stringify(payload.map(executeCommand)));
                } else {
                    res.end(JSON.stringify(executeCommand(payload)));
                }
            } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
            }
        });
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    return {
        url: `http://127.0.0.1:${port}`,
        token,
        setFailMode(enabled) {
            failMode = Boolean(enabled);
        },
        getKeys() {
            return Array.from(store.keys()).sort();
        },
        getCount(key) {
            const entry = pruneIfExpired(key);
            return entry ? entry.count : 0;
        },
        getRequestCount() {
            return requestCount;
        },
        reset() {
            store.clear();
            requestCount = 0;
            failMode = false;
        },
        async close() {
            await new Promise((resolve) => server.close(resolve));
        },
    };
}

module.exports = { startMockUpstashServer };
