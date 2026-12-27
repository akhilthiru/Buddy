import http from 'node:http';
import { app } from './app.ts';
import { env } from './config/env.ts';
import { db } from './database/in-memory-db.ts';
import { postgresStore } from './database/postgres-store.ts';
import { attachWebSocketServer } from './modules/messaging/websocket.server.ts';

const server = http.createServer((req, res) => {
  app.handleRequest(req, res);
});

const wss = attachWebSocketServer(server);

async function shutdown(signal: string): Promise<void> {
  console.log(`[Server] Received ${signal}, shutting down cleanly...`);
  for (const client of wss.clients) {
    try { client.close(); } catch {}
  }
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await postgresStore.close();
  process.exit(0);
}

if (process.env.NODE_ENV !== 'test') {
  process.on('SIGINT', () => { void shutdown('SIGINT'); });
  process.on('SIGTERM', () => { void shutdown('SIGTERM'); });

  (async () => {
    const pgConnected = await postgresStore.initAndHydrate(db);
    const dbMode = pgConnected ? 'PostgreSQL' : 'In-Memory Fallback';

    server.listen(env.PORT, '0.0.0.0', () => {
      console.log(`Buddy Modular Monolith API listening on port ${env.PORT} [${env.NODE_ENV}] (${dbMode})`);
      console.log(`📱 Real Buddy User App:          http://localhost:${env.PORT}/`);
      console.log(`⚡ Developer API Test Console:  http://localhost:${env.PORT}/test-console`);
      console.log(`💬 Real-Time WebSocket Gateway: ws://localhost:${env.PORT}/ws`);
    });
  })().catch((err) => {
    console.error('[Server] Fatal startup failure:', err);
    process.exit(1);
  });
}

export { server, wss };
