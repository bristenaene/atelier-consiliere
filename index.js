import * as db from './db.js';
import { createApp } from './routes.js';

const _PORT = Number(process.env.PORT ?? 3000);

console.log('Starting Atelierul de Consiliere...');

const app = createApp({
    db,
    info: {
        version: process.env.APP_VERSION,
        build: process.env.BUILD_NUMBER,
        color: process.env.APP_COLOR
    }
});

await db.initializeDatabase();

const server = app.listen(_PORT, () => {
    console.log(`Server running on http://localhost:${_PORT}`);
});

// Oprire curată la `docker stop` (SIGTERM): termină cererile în curs și închide conexiunile la MySQL.
const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
        await db.closeDatabase();
        process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
