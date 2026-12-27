import type http from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { parseCookies } from '../../app.ts';
import { env } from '../../config/env.ts';
import { db } from '../../database/in-memory-db.ts';
import { postgresStore } from '../../database/postgres-store.ts';
import { JwtUtil } from '../../common/utils/jwt.ts';
import { wsGateway, type WsClient } from './websocket.gateway.ts';
import { MessagingService } from './messaging.service.ts';
import { SafetyService } from '../safety/safety.service.ts';

function notifyPartnersPresence(userId: string, online: boolean, lastSeenAt?: Date): void {
  const userConvs = db.conversations.filter(
    (c) => c.status === 'ACTIVE' && (c.user1Id === userId || c.user2Id === userId)
  );
  for (const conv of userConvs) {
    const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
    if (SafetyService.isBlockedBetween(userId, partnerId)) continue;
    wsGateway.sendToUser(partnerId, 'PRESENCE', {
      conversationId: conv.id,
      userId,
      online,
      ...(lastSeenAt ? { lastSeenAt: lastSeenAt.toISOString() } : {}),
    });
  }
}

/**
 * Attaches the authenticated RFC-6455 WebSocket gateway (`/ws`) onto an HTTP server.
 */
export function attachWebSocketServer(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const authHeader = req.headers['authorization'];
    const headerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.substring(7)
        : undefined;
    const token = urlObj.searchParams.get('token') || headerToken || cookies['access_token'];

    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let userId = '';
    try {
      const decoded = JwtUtil.verify(token, env.JWT_SECRET);
      if (!decoded.sub) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      userId = decoded.sub;

      const dbUser = db.users.get(userId);
      if (postgresStore.isEnabled() && !dbUser) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      if (dbUser && (dbUser.status === 'BANNED' || dbUser.status === 'SUSPENDED' || dbUser.status === 'QUARANTINED')) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws: WebSocket) => {
      const client: WsClient = {
        userId,
        send: (data: string) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(data);
          }
        },
        close: () => ws.close(),
      };

      const wasOnline = wsGateway.isUserOnline(userId);
      wsGateway.registerClient(userId, client);
      const userRecord = db.users.get(userId);
      const connectedAt = new Date();
      if (userRecord) {
        userRecord.lastSeenAt = connectedAt;
      }

      const deliveredChanged = MessagingService.markDeliveredForUser(userId);
      if (deliveredChanged && postgresStore.isEnabled()) {
        void postgresStore.syncAll(db).catch(() => {});
      }

      if (!wasOnline) {
        notifyPartnersPresence(userId, true, connectedAt);
      }

      ws.on('message', async (raw) => {
        try {
          const msg = JSON.parse(String(raw || ''));
          if (!msg || typeof msg !== 'object') return;

          if (msg.event === 'PING') {
            client.send(JSON.stringify({ event: 'PONG', payload: { ts: Date.now() } }));
            return;
          }

          if (msg.event === 'MARK_READ' && msg.payload?.conversationId) {
            const resRead = MessagingService.markConversationRead(
              String(msg.payload.conversationId),
              userId
            );
            if (resRead.updatedCount > 0 && postgresStore.isEnabled()) {
              await postgresStore.syncAll(db);
            }
            return;
          }

          if (msg.event === 'TYPING' && msg.payload?.conversationId) {
            const convId = String(msg.payload.conversationId);
            const conv = db.conversations.find((c) => c.id === convId);
            if (!conv || conv.status !== 'ACTIVE') return;
            if (conv.user1Id !== userId && conv.user2Id !== userId) return;
            const partnerId = conv.user1Id === userId ? conv.user2Id : conv.user1Id;
            if (SafetyService.isBlockedBetween(userId, partnerId)) return;
            wsGateway.sendToUser(partnerId, 'TYPING', {
              conversationId: convId,
              userId,
              isTyping: Boolean(msg.payload.isTyping),
            });
          }
        } catch {
          // Ignore malformed client WS frames
        }
      });

      const handleDisconnect = () => {
        wsGateway.unregisterClient(userId, client);
        if (!wsGateway.isUserOnline(userId)) {
          const disconnectedAt = new Date();
          const u = db.users.get(userId);
          if (u) {
            u.lastSeenAt = disconnectedAt;
            if (postgresStore.isEnabled()) {
              void postgresStore.syncAll(db).catch(() => {});
            }
          }
          notifyPartnersPresence(userId, false, disconnectedAt);
        }
      };

      ws.on('close', handleDisconnect);
      ws.on('error', handleDisconnect);
    });
  });

  return wss;
}
