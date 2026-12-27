import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import * as vm from 'node:vm';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { UsersService } from '../src/modules/users/users.service.ts';
import { PreferencesService } from '../src/modules/preferences/preferences.service.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';
import { renderStatusDot, formatLastOnline } from '../src/lib/presence.ts';

const baseLifestyle = {
  sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
  cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
  dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
  social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
  substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
  financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
  work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
} as any;

let server: http.Server;
let baseUrl: string;

before(async () => {
  server = http.createServer((req, res) => app.handleRequest(req, res));
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function createCompleteUser(phone: string, displayName: string) {
  await AuthService.sendOtp(phone);
  const { session } = await AuthService.verifyOtp(phone, '123456');
  const userId = session.user.id;

  UsersService.updateProfile(userId, {
    displayName,
    birthDate: '1999-04-12',
    gender: 'MALE',
    preferredGender: 'ANY',
    occupation: 'Software Engineer',
    minBudget: 6000,
    maxBudget: 12000,
    modality: 'MODALITY_2',
    preferredSuburbs: ['KAZHAKKOOTTAM'],
  });
  UsersService.addPhoto(userId, `https://example.com/${userId}.jpg`, 0, true);
  PreferencesService.updateLifestyle(userId, baseLifestyle);

  return { userId, token: session.accessToken };
}

describe('Discovery Action Buttons, Presence Helpers, Chat Tabs & Remove Action', () => {
  beforeEach(() => {
    db.reset();
  });

  describe('Shared presence helpers (StatusDot + formatLastOnline)', () => {
    it('renders green dot when online and grey dot when offline', () => {
      const onlineHtml = renderStatusDot(true, 'status-dot-avatar');
      assert.ok(onlineHtml.includes('status-dot is-online status-dot-avatar'));
      assert.ok(onlineHtml.includes('aria-label="Online"'));

      const offlineHtml = renderStatusDot(false);
      assert.ok(offlineHtml.includes('status-dot is-offline'));
      assert.ok(offlineHtml.includes('aria-label="Offline"'));
    });

    it('formats last online text across minutes, hours, and days without the word Online', () => {
      const now = Date.UTC(2026, 11, 21, 12, 0, 0);
      assert.equal(formatLastOnline(true, new Date(now - 600_000).toISOString(), now), '');
      assert.equal(formatLastOnline(false, null, now), '');
      assert.equal(formatLastOnline(false, new Date(now - 20_000).toISOString(), now), 'just now');
      assert.equal(formatLastOnline(false, new Date(now - 5 * 60_000).toISOString(), now), '5 min ago');
      assert.equal(formatLastOnline(false, new Date(now - 2 * 3600_000).toISOString(), now), '2 hr ago');
      assert.equal(formatLastOnline(false, new Date(now - 24 * 3600_000).toISOString(), now), '1 day ago');
      assert.equal(formatLastOnline(false, new Date(now - 3 * 24 * 3600_000).toISOString(), now), '3 days ago');
    });
  });

  describe('Client HTML UI structure & client-side filtering', () => {
    it('renders only Love and Reject buttons in discovery, Unread/All tabs, shared header dot, and no Delete chat', () => {
      const html = renderClientAppHtml();

      // 1. Only 2 discovery action buttons (Reject + Love)
      const controlsMatch = html.match(/<div class="action-controls">([\s\S]*?)<\/div>/);
      assert.ok(controlsMatch, 'action-controls block should exist');
      const buttons = controlsMatch[1].match(/<button\b/g) || [];
      assert.equal(buttons.length, 2, 'Discovery should have exactly 2 action buttons');
      assert.ok(controlsMatch[1].includes('handlePass()'));
      assert.ok(controlsMatch[1].includes('handleLike()'));
      assert.equal(controlsMatch[1].includes('handleRewind()'), false);
      assert.equal(controlsMatch[1].includes('handleSuperlike()'), false);

      // 2. Chat list tabs (All default, Unread)
      assert.ok(html.includes('id="chatTabAll" class="chat-filter-tab active"'));
      assert.ok(html.includes('id="chatTabUnread"'));

      // 3. Chat screen header status dot next to #chatName and status text under it
      assert.ok(html.includes('id="chatHeaderDot"'));
      assert.ok(html.includes('id="chatStatus"'));

      // 4. No separate "Delete chat" option anywhere
      assert.equal(/delete chat/i.test(html), false, 'Must not contain any Delete chat option');
    });

    it('filters conversations by Unread vs All and uses shared presence helpers in chat list & header', async () => {
      const html = renderClientAppHtml();
      const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
      assert.ok(scriptMatch, 'Inline client script should exist');

      const elements = new Map<string, any>();
      const getEl = (id: string) => {
        if (!elements.has(id)) {
          const classes = new Set<string>();
          elements.set(id, {
            id,
            innerHTML: '',
            textContent: '',
            value: '',
            src: '',
            style: {},
            attributes: new Map<string, string>(),
            setAttribute(k: string, v: string) { this.attributes.set(k, v); },
            getAttribute(k: string) { return this.attributes.get(k); },
            classList: {
              add: (c: string) => classes.add(c),
              remove: (c: string) => classes.delete(c),
              toggle: (c: string, force?: boolean) => {
                if (force === undefined) classes.has(c) ? classes.delete(c) : classes.add(c);
                else if (force) classes.add(c);
                else classes.delete(c);
              },
              contains: (c: string) => classes.has(c),
            },
          });
        }
        return elements.get(id);
      };

      const sandbox: any = {
        window: {
          location: { pathname: '/', search: '', hash: '', protocol: 'http:', host: 'localhost:3000' },
          history: { pushState: () => {}, replaceState: () => {} },
          addEventListener: () => {},
        },
        document: {
          getElementById: getEl,
          querySelectorAll: () => [],
          querySelector: () => getEl('__queryDummy'),
          addEventListener: () => {},
        },
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        navigator: {},
        fetch: async () => ({ ok: true, json: async () => ({}) }),
        console,
        Date,
        Map,
        Set,
        Array,
        JSON,
        Number,
        Boolean,
        String,
        Math,
        URL,
        URLSearchParams,
        setTimeout: () => 0,
        clearTimeout: () => {},
        encodeURIComponent,
      };
      vm.createContext(sandbox);
      vm.runInContext(scriptMatch[1].replace(/\/\/ Start App\s+init\(\);/, ''), sandbox);

      const fiveMinsAgo = new Date(Date.now() - 5 * 60_000).toISOString();
      const nowIso = new Date().toISOString();
      vm.runInContext(
        `
        currentToken = 'tok';
        currentUser = { id: 'u-me', name: 'Me', avatar: 'x', modality: 'MODALITY_2', gender: 'MALE' };
        allLoadedConversations = ${JSON.stringify([
          {
            id: 'c-1',
            participant: { id: 'u-1', displayName: 'Asha', isOnline: true, lastSeenAt: nowIso },
            lastMessage: { content: 'Hi there', createdAt: nowIso },
            lastMessageAt: nowIso,
            unreadCount: 2,
            location: { area: 'Kazhakkoottam', city: 'Thiruvananthapuram' },
            distanceKm: 1.4,
          },
          {
            id: 'c-2',
            participant: { id: 'u-2', displayName: 'Binu', isOnline: false, lastSeenAt: fiveMinsAgo },
            lastMessage: { content: 'Seen earlier', createdAt: fiveMinsAgo },
            lastMessageAt: fiveMinsAgo,
            unreadCount: 0,
            location: { area: 'Kowdiar', city: 'Thiruvananthapuram' },
            distanceKm: 9.7,
          },
        ])};
        `,
        sandbox
      );

      // Default tab is All
      sandbox.renderConversationsList();
      const allHtml = getEl('desktopChatGrid').innerHTML;
      assert.ok(allHtml.includes('Asha'));
      assert.ok(allHtml.includes('Binu'));
      assert.ok(allHtml.includes('status-dot is-online status-dot-avatar'));
      assert.ok(allHtml.includes('status-dot is-offline status-dot-avatar'));
      assert.ok(allHtml.includes('5 min ago'));
      assert.equal(allHtml.includes('Online 5 min ago'), false);
      assert.ok(allHtml.includes('1 km away'));
      assert.ok(allHtml.includes('10 km away'));
      assert.equal(allHtml.includes('Kazhakkoottam'), false);
      assert.equal(allHtml.includes('Kowdiar'), false);
      assert.ok(allHtml.includes('>Remove<'));

      // Unread tab shows only chats with unreadCount > 0
      sandbox.setChatFilter('unread');
      const unreadHtml = getEl('desktopChatGrid').innerHTML;
      assert.ok(unreadHtml.includes('Asha'));
      assert.equal(unreadHtml.includes('Binu'), false);

      // Chat screen header uses the same helper (online = no text, offline = short time)
      sandbox.updateChatHeaderPresence(true, nowIso);
      assert.ok(getEl('chatHeaderDot').innerHTML.includes('status-dot is-online'));
      assert.equal(getEl('chatStatus').textContent, '');
      assert.equal(getEl('chatStatus').style.display, 'none');

      sandbox.updateChatHeaderPresence(false, fiveMinsAgo);
      assert.ok(getEl('chatHeaderDot').innerHTML.includes('status-dot is-offline'));
      assert.equal(getEl('chatStatus').textContent, '5 min ago');
      assert.equal(getEl('chatStatus').style.display, 'block');
      await new Promise((r) => setImmediate(r));
    });
  });

  describe('Remove from Chat List API & Re-appearance in Discover', () => {
    it('removes user from chat list, preserves message history, and re-surfaces user in Discover', async () => {
      const userA = await createCompleteUser('+919800000001', 'Arjun');
      const userB = await createCompleteUser('+919800000002', 'Kiran');

      // 1. User A likes User B -> creates conversation
      const swipeRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userA.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidateUserId: userB.userId, action: 'LIKE' }),
      });
      assert.equal(swipeRes.status, 200);
      const swipeData = (await swipeRes.json()) as any;
      const convId = swipeData.conversationId;
      assert.ok(convId);

      // User B is now excluded from User A's Discover feed
      const feedAfterSwipe = await (
        await fetch(`${baseUrl}/api/v1/discovery/feed`, {
          headers: { Authorization: `Bearer ${userA.token}` },
        })
      ).json() as any;
      assert.equal(
        feedAfterSwipe.cards.some((c: any) => c.userId === userB.userId),
        false
      );

      // 2. User A sends a message in the conversation
      const msgRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userA.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content: 'Hey Kiran, nice profile!' }),
      });
      assert.equal(msgRes.status, 201);

      // 3. Chat list returns participant with isOnline and lastSeenAt
      const listBefore = await (
        await fetch(`${baseUrl}/api/v1/conversations`, {
          headers: { Authorization: `Bearer ${userA.token}` },
        })
      ).json() as any;
      assert.equal(listBefore.conversations.length, 1);
      assert.equal(typeof listBefore.conversations[0].participant.isOnline, 'boolean');
      assert.ok(listBefore.conversations[0].participant.lastSeenAt);

      // 4. User A removes User B from the chat list
      const removeRes = await fetch(`${baseUrl}/api/v1/conversations/${convId}/remove`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${userA.token}` },
      });
      assert.equal(removeRes.status, 200);

      // 5. Chat list no longer shows User B
      const listAfter = await (
        await fetch(`${baseUrl}/api/v1/conversations`, {
          headers: { Authorization: `Bearer ${userA.token}` },
        })
      ).json() as any;
      assert.equal(listAfter.conversations.length, 0);

      // 6. Message history is NOT cleared or deleted
      const storedMsgs = db.messages.filter((m) => m.conversationId === convId);
      assert.equal(storedMsgs.length, 1);
      assert.equal(storedMsgs[0].content, 'Hey Kiran, nice profile!');

      // 7. User B shows up again in User A's Discover feed
      const feedAfterRemove = await (
        await fetch(`${baseUrl}/api/v1/discovery/feed`, {
          headers: { Authorization: `Bearer ${userA.token}` },
        })
      ).json() as any;
      assert.equal(
        feedAfterRemove.cards.some((c: any) => c.userId === userB.userId),
        true
      );

      // 8. Liking User B again restores the conversation with intact history
      const reSwipeRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${userA.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidateUserId: userB.userId, action: 'LIKE' }),
      });
      assert.equal(reSwipeRes.status, 200);
      const historyRes = await (
        await fetch(`${baseUrl}/api/v1/conversations/${convId}/messages`, {
          headers: { Authorization: `Bearer ${userA.token}` },
        })
      ).json() as any;
      assert.equal(historyRes.messages.length, 1);
      assert.equal(historyRes.messages[0].content, 'Hey Kiran, nice profile!');
    });
  });
});
