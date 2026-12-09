import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import * as vm from 'node:vm';
import WebSocket, { type WebSocketServer } from 'ws';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { UsersService } from '../src/modules/users/users.service.ts';
import { attachWebSocketServer } from '../src/modules/messaging/websocket.server.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

let server: http.Server;
let wss: WebSocketServer;
let baseUrl: string;
let wsBaseUrl: string;

async function createCompleteUser(phone: string, displayName: string, gender: 'MALE' | 'FEMALE', avatarUrl: string) {
  await AuthService.sendOtp(phone);
  const auth = await AuthService.verifyOtp(phone, '123456');
  const userId = auth.session.user.id;
  UsersService.updateProfile(userId, {
    displayName,
    gender,
    preferredGender: 'ANY',
    birthDate: '1998-06-15',
    occupation: 'Software Engineer',
    collegeOrCompany: 'Technopark',
    bio: 'Quiet coder looking for a clean apartment.',
    modality: 'MODALITY_2',
    minBudget: 7000,
    maxBudget: 12000,
    moveInFlexibility: 'IMMEDIATE',
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    isOnboardingCompleted: true,
  });
  UsersService.addPhoto(userId, avatarUrl, 0, true);
  return { userId, token: auth.session.accessToken };
}

function connectWs(token: string): Promise<{ ws: WebSocket; events: Array<{ event: string; payload: any }> }> {
  return new Promise((resolve, reject) => {
    const events: Array<{ event: string; payload: any }> = [];
    const ws = new WebSocket(`${wsBaseUrl}/ws?token=${encodeURIComponent(token)}`);
    ws.on('message', (data) => {
      try {
        events.push(JSON.parse(String(data)));
      } catch {}
    });
    ws.once('open', () => resolve({ ws, events }));
    ws.once('error', (err) => reject(err));
  });
}

async function waitForEvent(
  events: Array<{ event: string; payload: any }>,
  predicate: (e: { event: string; payload: any }) => boolean,
  timeoutMs = 2000
): Promise<{ event: string; payload: any }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const found = events.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`Timed out waiting for WebSocket event. Received: ${JSON.stringify(events)}`);
}

before(async () => {
  server = http.createServer((req, res) => app.handleRequest(req, res));
  wss = attachWebSocketServer(server);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
        wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  for (const client of wss.clients) {
    try { client.close(); } catch {}
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Real-Time WebSocket Chat, Unmatch & Clean Chat List', () => {
  beforeEach(() => {
    db.reset();
  });

  it('1. Rejects unauthenticated WebSocket connections and delivers real-time messages, typing, delivered & read receipts without bots', async () => {
    // Unauthenticated WS attempt must fail
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${wsBaseUrl}/ws`);
          ws.once('open', () => { ws.close(); resolve(); });
          ws.once('error', (err) => reject(err));
          ws.once('unexpected-response', () => reject(new Error('401 rejected')));
        }),
      /401 rejected|ECONNRESET|socket hang up/
    );

    const userA = await createCompleteUser('+919876540001', 'Aarav Menon', 'MALE', 'https://example.com/a.jpg');
    const userB = await createCompleteUser('+919876540002', 'Meera Nair', 'FEMALE', 'https://example.com/b.jpg');
    const userC = await createCompleteUser('+919876540003', 'Rohan Pillai', 'MALE', 'https://example.com/c.jpg');

    // Create mutual match between A and B
    await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userB.userId, action: 'LIKE' }),
    });
    const matchRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userA.userId, action: 'LIKE' }),
    });
    const matchData = await matchRes.json();
    assert.equal(matchData.isMutualMatch, true);
    const convId = matchData.conversationId;
    assert.ok(convId);

    // Connect User A first; send message while User B is offline -> status SENT
    const connA = await connectWs(userA.token);
    const connC = await connectWs(userC.token);

    const offlineSendRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Hi Meera, offline test!' }),
    });
    assert.equal(offlineSendRes.status, 201);
    const offlineMsg = await offlineSendRes.json();
    assert.equal(offlineMsg.status, 'SENT');

    // User B connects -> SENT upgrades to DELIVERED & User A receives MESSAGE_DELIVERED
    const connB = await connectWs(userB.token);
    const deliveredEvt = await waitForEvent(connA.events, (e) => e.event === 'MESSAGE_DELIVERED');
    assert.equal(deliveredEvt.payload.conversationId, convId);
    assert.ok(deliveredEvt.payload.messageIds.includes(offlineMsg.id));

    // User B sees unreadCount === 1 in conversation list (and participant metadata)
    const convsBRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    const convsBData = await convsBRes.json();
    assert.equal(convsBData.conversations.length, 1);
    assert.equal(convsBData.conversations[0].unreadCount, 1);
    assert.equal(convsBData.conversations[0].participant.displayName, 'Aarav Menon');
    assert.equal(convsBData.conversations[0].participant.isOnline, true);

    // Real-time TYPING indicator works for B and never leaks to C
    connA.ws.send(JSON.stringify({ event: 'TYPING', payload: { conversationId: convId, isTyping: true } }));
    const typingEvt = await waitForEvent(connB.events, (e) => e.event === 'TYPING');
    assert.equal(typingEvt.payload.isTyping, true);
    assert.equal(connC.events.some((e) => e.event === 'TYPING'), false);

    // User B sends real-time reply -> User A receives NEW_MESSAGE immediately; no bot message created
    const replyRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Hey Aarav, got your message!' }),
    });
    assert.equal(replyRes.status, 201);
    const replyMsg = await replyRes.json();
    assert.equal(replyMsg.status, 'DELIVERED');

    const incomingA = await waitForEvent(
      connA.events,
      (e) => e.event === 'NEW_MESSAGE' && e.payload && e.payload.id === replyMsg.id
    );
    assert.equal(incomingA.payload.content, 'Hey Aarav, got your message!');
    assert.equal(connC.events.some((e) => e.event === 'NEW_MESSAGE'), false);

    // Reading messages via GET /messages marks incoming messages READ and notifies sender
    const historyBRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    assert.equal(historyBRes.status, 200);
    const historyB = await historyBRes.json();
    assert.equal(historyB.messages.length, 2, 'Only real user messages exist (zero bot auto-replies)');
    await waitForEvent(
      connA.events,
      (e) => e.event === 'MESSAGE_READ' && e.payload.messageIds.includes(offlineMsg.id)
    );

    // Outsider User C cannot read or send in A-B conversation
    const forbiddenRead = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      headers: { Authorization: `Bearer ${userC.token}` },
    });
    assert.equal(forbiddenRead.status, 403);
    const forbiddenSend = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userC.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Intruder!' }),
    });
    assert.equal(forbiddenSend.status, 403);

    connA.ws.close();
    connB.ws.close();
    connC.ws.close();
  });

  it('2. Unmatch deletes match, notifies both users via WebSocket, removes conversation from both lists, and disables messaging', async () => {
    const userA = await createCompleteUser('+919876540011', 'Devika Raj', 'FEMALE', 'https://example.com/d.jpg');
    const userB = await createCompleteUser('+919876540012', 'Karthik V', 'MALE', 'https://example.com/k.jpg');
    const userC = await createCompleteUser('+919876540013', 'Nikhil S', 'MALE', 'https://example.com/n.jpg');

    await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userB.userId, action: 'LIKE' }),
    });
    const mRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userA.userId, action: 'LIKE' }),
    });
    const match = await mRes.json();
    assert.equal(match.isMutualMatch, true);

    const connA = await connectWs(userA.token);
    const connB = await connectWs(userB.token);

    // Outsider C cannot unmatch A-B
    const unauthUnmatch = await fetch(`${baseUrl}/api/v1/matches/${match.matchId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userC.token}` },
    });
    assert.equal(unauthUnmatch.status, 403);

    // User A unmatches User B
    const unmatchRes = await fetch(`${baseUrl}/api/v1/matches/${match.matchId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(unmatchRes.status, 204);
    assert.equal(db.matches.some((m) => m.id === match.matchId), false, 'Match deleted from store');

    // Both users receive MATCH_UNMATCHED live
    await waitForEvent(connA.events, (e) => e.event === 'MATCH_UNMATCHED' && e.payload.matchId === match.matchId);
    await waitForEvent(connB.events, (e) => e.event === 'MATCH_UNMATCHED' && e.payload.matchId === match.matchId);

    // Removed from both users' conversation lists & match lists
    const [convsA, convsB, matchesA, matchesB] = await Promise.all([
      fetch(`${baseUrl}/api/v1/conversations`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/conversations`, { headers: { Authorization: `Bearer ${userB.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/matches`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/matches`, { headers: { Authorization: `Bearer ${userB.token}` } }).then((r) => r.json()),
    ]);
    assert.equal(convsA.conversations.length, 0);
    assert.equal(convsB.conversations.length, 0);
    assert.equal(matchesA.matches.length, 0);
    assert.equal(matchesB.matches.length, 0);

    // Messaging is disabled for both users
    const postAfterUnmatchA = await fetch(`${baseUrl}/api/v1/conversations/${match.conversationId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Can I still send?' }),
    });
    const postAfterUnmatchB = await fetch(`${baseUrl}/api/v1/conversations/${match.conversationId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Me too?' }),
    });
    assert.equal(postAfterUnmatchA.status, 403);
    assert.equal(postAfterUnmatchB.status, 403);

    connA.ws.close();
    connB.ws.close();
  });

  it('3. Chatroom UI markup and client controller enforce clean list, photo viewer, profile header nav, no Call/Block/bot, and Unmatch flow', async () => {
    const html = renderClientAppHtml();
    assert.equal(html.includes('aria-label="Voice call"'), false, 'Voice call button removed');
    assert.equal(html.includes('aria-label="Video call"'), false, 'Video call button removed');
    assert.equal(html.includes('triggerBlock('), false, 'Block handler removed from chat options');
    assert.equal(html.includes('>Block User<'), false, 'Block User removed from chat options menu');
    assert.ok(html.includes('>View profile<'), 'View profile kept in chat options menu');
    assert.ok(html.includes('>Unmatch user<'), 'Unmatch user added to chat options menu');
    assert.ok(html.includes('id="unmatchConfirmModal"'), 'Unmatch confirmation modal exists');
    assert.ok(html.includes('id="photoViewerModal"'), 'Full-screen photo viewer modal exists');
    assert.ok(html.includes('id="partnerProfileModal"'), 'Partner profile modal exists');

    // End-to-end client controller verification with real API
    const userA = await createCompleteUser('+919876540021', 'Sneha Rao', 'FEMALE', 'https://example.com/s.jpg');
    const userB = await createCompleteUser('+919876540022', 'Vikram Das', 'MALE', 'https://example.com/v.jpg');

    await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userB.userId, action: 'LIKE' }),
    });
    const mRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userA.userId, action: 'LIKE' }),
    });
    const match = await mRes.json();
    assert.equal(match.isMutualMatch, true);

    await fetch(`${baseUrl}/api/v1/conversations/${match.conversationId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Hello from Vikram!' }),
    });

    const scriptSrc = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g))[0][1];
    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        const classes = new Set<string>();
        const attrs = new Map<string, string>();
        elements.set(id, {
          id,
          style: {},
          value: '',
          src: '',
          textContent: '',
          innerHTML: '',
          disabled: false,
          scrollTop: 0,
          scrollHeight: 100,
          classList: {
            add: (...c: string[]) => c.forEach((x) => classes.add(x)),
            remove: (...c: string[]) => c.forEach((x) => classes.delete(x)),
            toggle: (x: string, force?: boolean) => {
              if (force === undefined) {
                if (classes.has(x)) classes.delete(x);
                else classes.add(x);
              } else if (force) classes.add(x);
              else classes.delete(x);
            },
            contains: (x: string) => classes.has(x),
          },
          setAttribute: (k: string, v: string) => attrs.set(k, String(v)),
          removeAttribute: (k: string) => attrs.delete(k),
          getAttribute: (k: string) => attrs.get(k) ?? null,
          querySelector: () => null,
          querySelectorAll: () => [],
          scrollIntoView: () => {},
          focus: () => {},
          appendChild: () => {},
          addEventListener: () => {},
        });
      }
      return elements.get(id);
    };

    const sandbox: any = {
      URLSearchParams,
      Date,
      Math,
      JSON,
      Promise,
      Set,
      Map,
      Array,
      Object,
      Number,
      String,
      Boolean,
      RegExp,
      console,
      encodeURIComponent,
      requestAnimationFrame: (cb: () => void) => cb(),
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      fetch: (url: string, opts?: any) => globalThis.fetch(String(url).startsWith('/') ? `${baseUrl}${url}` : url, opts),
      location: { pathname: '/matches', search: '', host: 'localhost', protocol: 'http:' },
      history: { pushState: () => {}, replaceState: () => {} },
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        getElementById: (id: string) => makeEl(id),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: (tag: string) => makeEl(`__${tag}`),
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptSrc, sandbox);

    vm.runInContext(
      `currentToken = ${JSON.stringify(userA.token)}; currentUser = ${JSON.stringify({
        id: userA.userId,
        displayName: 'Sneha Rao',
        gender: 'FEMALE',
        modality: 'MODALITY_2',
        avatar: 'https://example.com/s.jpg',
        photos: [{ photoUrl: 'https://example.com/s.jpg' }],
      })};`,
      sandbox
    );

    await sandbox.loadMatches();
    const listHtml = makeEl('desktopMatchGrid').innerHTML;
    assert.ok(listHtml.includes('Vikram Das'), 'List displays partner name');
    assert.ok(listHtml.includes('Hello from Vikram!'), 'List displays last message');
    assert.ok(listHtml.includes('chat-unread-badge') && listHtml.includes('>1<'), 'List displays unread badge');
    assert.equal(listHtml.includes('Quiet coder'), false, 'List hides bio / profile details');

    // Open chat & verify message history loaded cleanly from DB/API
    await sandbox.openChatByIndex(0);
    const streamHtml = makeEl('msgStream').innerHTML;
    assert.ok(streamHtml.includes('Hello from Vikram!'), 'Message history loads on open');
    assert.equal(streamHtml.includes('glad we matched'), false, 'No hardcoded bot welcome message');

    // Open partner profile from chat header
    await sandbox.viewPartnerProfileFromChat();
    assert.equal(makeEl('partnerProfileModal').classList.contains('active'), true);
    assert.ok(makeEl('partnerProfileModalBody').innerHTML.includes('Quiet coder looking for a clean apartment.'));
    sandbox.closePartnerProfileModal();

    // Unmatch via modal confirm -> deletes match, returns to list, clears list
    sandbox.openUnmatchConfirmModal();
    assert.equal(makeEl('unmatchConfirmModal').classList.contains('active'), true);
    await sandbox.confirmUnmatch();
    assert.equal(makeEl('unmatchConfirmModal').classList.contains('active'), false);
    assert.equal(makeEl('activeChatContainer').style.display, 'none', 'Returns to chat list after unmatch');
    assert.equal(makeEl('matchesListingContainer').style.display, 'block');
    assert.equal(db.matches.length, 0, 'Match deleted after confirmUnmatch');
    assert.equal(makeEl('desktopMatchGrid').innerHTML.includes('Vikram Das'), false, 'Removed from chat list');
  });
});
