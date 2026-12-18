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

describe('Real-Time WebSocket Chat, Direct Chat, Block & Unblock', () => {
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

    // Single LIKE swipe from A immediately creates direct conversation with B (no mutual match needed)
    const swipeRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: userB.userId, action: 'LIKE' }),
    });
    const swipeData = await swipeRes.json();
    assert.equal(swipeData.success, true);
    const convId = swipeData.conversationId;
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

  it('2. Block prevents messaging in both directions, hides from chat list & swipe feed, notifies via WS, and Unblock restores', async () => {
    const userA = await createCompleteUser('+919876540011', 'Devika Raj', 'FEMALE', 'https://example.com/d.jpg');
    const userB = await createCompleteUser('+919876540012', 'Karthik V', 'MALE', 'https://example.com/k.jpg');

    const swipeRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: userA.userId, action: 'LIKE' }),
    });
    const swipeData = await swipeRes.json();
    const convId = swipeData.conversationId;
    assert.ok(convId);

    const connA = await connectWs(userA.token);
    const connB = await connectWs(userB.token);

    // User A blocks User B
    const blockRes = await fetch(`${baseUrl}/api/v1/safety/blocks`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: userB.userId, reason: 'No longer comfortable chatting' }),
    });
    assert.equal(blockRes.status, 201);
    assert.equal(db.userBlocks.some((b) => b.blockerUserId === userA.userId && b.blockedUserId === userB.userId), true);

    // Both users receive USER_BLOCKED live
    await waitForEvent(connA.events, (e) => e.event === 'USER_BLOCKED' && e.payload.conversationId === convId);
    await waitForEvent(connB.events, (e) => e.event === 'USER_BLOCKED' && e.payload.conversationId === convId);

    // Removed from both users' conversation lists & hidden from swipe feed
    const [convsA, convsB, feedA, blocksA] = await Promise.all([
      fetch(`${baseUrl}/api/v1/conversations`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/conversations`, { headers: { Authorization: `Bearer ${userB.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/discovery/feed`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/safety/blocks`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
    ]);
    assert.equal(convsA.conversations.length, 0);
    assert.equal(convsB.conversations.length, 0);
    assert.equal(feedA.cards.some((c: any) => c.userId === userB.userId), false);
    assert.equal(blocksA.blocks.length, 1);
    assert.equal(blocksA.blocks[0].userId, userB.userId);

    // Messaging is disabled in both directions
    const postAfterBlockA = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Can I still send?' }),
    });
    const postAfterBlockB = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Me too?' }),
    });
    assert.equal(postAfterBlockA.status, 403);
    assert.equal(postAfterBlockB.status, 403);

    // User A unblocks User B -> restores conversation & messaging
    const unblockRes = await fetch(`${baseUrl}/api/v1/safety/blocks/${userB.userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    assert.equal(unblockRes.status, 200);
    await waitForEvent(connA.events, (e) => e.event === 'USER_UNBLOCKED' && e.payload.conversationId === convId);

    const [convsAfterA, blocksAfterA, msgAfterUnblock] = await Promise.all([
      fetch(`${baseUrl}/api/v1/conversations`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/safety/blocks`, { headers: { Authorization: `Bearer ${userA.token}` } }).then((r) => r.json()),
      fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${userA.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: 'Reconnected after unblock!' }),
      }),
    ]);
    assert.equal(convsAfterA.conversations.length, 1);
    assert.equal(blocksAfterA.blocks.length, 0);
    assert.equal(msgAfterUnblock.status, 201);

    connA.ws.close();
    connB.ws.close();
  });

  it('3. Chatroom UI markup and client controller enforce direct chat, photo viewer, profile header nav, Block/Unblock flow, and no match/unmatch UI', async () => {
    const html = renderClientAppHtml();
    assert.equal(html.includes('aria-label="Voice call"'), false, 'Voice call button removed');
    assert.equal(html.includes('aria-label="Video call"'), false, 'Video call button removed');
    assert.equal(html.includes('>Unmatch user<'), false, 'Unmatch user removed');
    assert.equal(html.includes('id="unmatchConfirmModal"'), false, 'Unmatch confirmation modal removed');
    assert.equal(html.includes('id="matchModal"'), false, 'Match celebration modal removed');
    assert.ok(html.includes('>View profile<'), 'View profile kept in chat options menu');
    assert.ok(html.includes('>Block user<'), 'Block user added to chat options menu');
    assert.ok(html.includes('id="blockConfirmModal"'), 'Block confirmation modal exists');
    assert.ok(html.includes('id="prof-sec-blocked"'), 'Blocked users section exists for unblocking');
    assert.ok(html.includes('id="swipeChatPromptBanner"'), 'Direct swipe chat prompt exists');
    assert.ok(html.includes('id="photoViewerModal"'), 'Full-screen photo viewer modal exists');
    assert.ok(html.includes('id="partnerProfileModal"'), 'Partner profile modal exists');

    // End-to-end client controller verification with real API
    const userA = await createCompleteUser('+919876540021', 'Sneha Rao', 'FEMALE', 'https://example.com/s.jpg');
    const userB = await createCompleteUser('+919876540022', 'Vikram Das', 'MALE', 'https://example.com/v.jpg');

    const swipeRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userB.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: userA.userId, action: 'LIKE' }),
    });
    const swipe = await swipeRes.json();
    assert.ok(swipe.conversationId);

    await fetch(`${baseUrl}/api/v1/conversations/${swipe.conversationId}/messages`, {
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
      location: { pathname: '/chats', search: '', host: 'localhost', protocol: 'http:' },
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

    await sandbox.loadConversations();
    const listHtml = makeEl('desktopChatGrid').innerHTML;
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

    // Block via modal confirm -> blocks user, returns to chat list, hides conversation
    sandbox.openBlockConfirmModal();
    assert.equal(makeEl('blockConfirmModal').classList.contains('active'), true);
    await sandbox.confirmBlockUser();
    assert.equal(makeEl('blockConfirmModal').classList.contains('active'), false);
    assert.equal(makeEl('activeChatContainer').style.display, 'none', 'Returns to chat list after block');
    assert.equal(makeEl('chatsListingContainer').style.display, 'block');
    assert.equal(db.userBlocks.length, 1, 'Block persisted after confirmBlockUser');
    assert.equal(makeEl('desktopChatGrid').innerHTML.includes('Vikram Das'), false, 'Removed from chat list');

    // Blocked users management section loads & supports unblocking
    await sandbox.loadBlockedUsers();
    assert.ok(makeEl('blockedUsersListBody').innerHTML.includes('Vikram Das'), 'Blocked user appears in blocked list');
    await sandbox.unblockUserById(userB.userId);
    assert.equal(db.userBlocks.length, 0, 'Block removed after unblockUserById');
    assert.ok(makeEl('desktopChatGrid').innerHTML.includes('Vikram Das'), 'Conversation restored to chat list after unblock');
  });
});
