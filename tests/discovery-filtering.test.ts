import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { seedDemoData, DEMO_ACCOUNTS } from '../src/database/seed-demo.ts';
import { DiscoveryService } from '../src/modules/discovery/discovery.service.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

interface TestResponse {
  statusCode: number;
  body: any;
}

function request(
  method: string,
  path: string,
  options: { headers?: Record<string, string>; body?: any } = {}
): Promise<TestResponse> {
  return new Promise((resolve) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers || {})) {
      headers[k.toLowerCase()] = v;
    }
    const payload = options.body ? JSON.stringify(options.body) : '';
    if (payload) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = Buffer.byteLength(payload).toString();
    }
    const reqStream = new Readable({
      read() {
        if (payload) this.push(payload);
        this.push(null);
      },
    }) as any;
    reqStream.method = method;
    reqStream.url = path;
    reqStream.headers = headers;

    let statusCode = 200;
    const chunks: Buffer[] = [];
    const mockRes: any = {
      writeHead(code: number) {
        statusCode = code;
        return this;
      },
      setHeader() {},
      write(c: any) {
        chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
        return true;
      },
      end(c?: any) {
        if (c) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
        const raw = Buffer.concat(chunks).toString('utf8');
        let body: any = raw;
        try {
          body = JSON.parse(raw);
        } catch {}
        resolve({ statusCode, body });
      },
    };
    app.handleRequest(reqStream, mockRes);
  });
}

async function loginWithDemoPhone(phone: string) {
  await AuthService.sendOtp(phone);
  const { session } = await AuthService.verifyOtp(phone, '123456');
  return { userId: session.user.id, token: session.accessToken };
}

describe('Discover Preference Filtering, Soft Relaxation, Matched Hiding & Demo Seed', () => {
  beforeEach(() => {
    db.reset();
  });

  it('populates 20 complete demo accounts idempotently without duplicates on re-run', () => {
    const first = seedDemoData(db);
    assert.equal(first.usersCount, 20);
    assert.equal(db.users.size, 20);
    assert.equal(db.userProfiles.size, 20);
    assert.equal(db.lifestyleProfiles.size, 20);
    assert.equal(db.conversations.length, first.conversationsCount);
    assert.equal(db.roomListings.size, first.roomsCount);

    // Every profile has complete fields required by discovery & filters
    for (const p of db.userProfiles.values()) {
      assert.ok(p.displayName.length > 0);
      assert.ok(p.birthDate instanceof Date);
      assert.ok(p.gender);
      assert.ok(p.photos.length > 0);
      assert.ok((p.bio || '').length > 0);
      assert.ok(Array.isArray(p.interests) && p.interests.length >= 2);
      assert.ok(typeof p.location?.latitude === 'number' && typeof p.location?.longitude === 'number');
    }

    // Re-running seedDemoData leaves exact same entity counts
    seedDemoData(db);
    assert.equal(db.users.size, 20);
    assert.equal(db.userProfiles.size, 20);
    assert.equal(db.conversations.length, first.conversationsCount);
    assert.equal(db.roomListings.size, first.roomsCount);
  });

  it('enforces exact hard filters (gender & distance) and never relaxes them', async () => {
    seedDemoData(db);

    // Ananya Iyer (+919900000002): HSR BLR, preferredGender='FEMALE', maxDistanceKm=50
    const ananya = await loginWithDemoPhone('+919900000002');
    const feed = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${ananya.token}` },
    });
    assert.equal(feed.statusCode, 200);
    assert.ok(feed.body.cards.length >= 1, 'Expected eligible female candidates in BLR within 50 km');

    for (const card of feed.body.cards) {
      assert.equal(card.gender, 'FEMALE', `Hard gender filter violated by ${card.displayName}`);
      assert.ok(
        typeof card.distanceKm === 'number' && card.distanceKm <= 50,
        `Hard distance filter (<=50 km) violated by ${card.displayName} (${card.distanceKm} km)`
      );
    }

    // Karthik Menon (+919900000003): Kazhakkoottam TVM, preferredGender='MALE', maxDistanceKm=20
    const karthik = await loginWithDemoPhone('+919900000003');
    const kFeed = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${karthik.token}` },
    });
    assert.equal(kFeed.statusCode, 200);
    assert.ok(kFeed.body.cards.length >= 1);
    for (const card of kFeed.body.cards) {
      assert.equal(card.gender, 'MALE');
      assert.ok(typeof card.distanceKm === 'number' && card.distanceKm <= 20);
    }

    // Impossible hard constraint: NON_BINARY within 10 km from Bengaluru (only Samira is NON_BINARY and lives in Kozhikode)
    const arjun = await loginWithDemoPhone('+919900000001');
    await request('PUT', '/api/v1/preferences/me', {
      headers: { Authorization: `Bearer ${arjun.token}` },
      body: {
        preferredGender: 'NON_BINARY',
        maxDistanceKm: 10,
      },
    });
    const emptyHard = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=10', {
      headers: { Authorization: `Bearer ${arjun.token}` },
    });
    assert.equal(emptyHard.statusCode, 200);
    assert.equal(emptyHard.body.cards.length, 0, 'Hard filters must never relax even when 0 results exist');
  });

  it('applies soft filters strictly first, relaxes step by step when empty, and ranks more preference matches higher', async () => {
    seedDemoData(db);

    // Rhea (+919900000007) has FEMALE + 30 km (hard) and impossible soft combination (HALAL_ONLY + NIGHT_OWL + METICULOUS + maxAgeGap=2 + <=16000)
    const rhea = await loginWithDemoPhone('+919900000007');
    const rheaFeed = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${rhea.token}` },
    });
    assert.equal(rheaFeed.statusCode, 200);
    assert.equal(rheaFeed.body.relaxedFiltersApplied, true, 'Must progressively relax soft filters when strict tier is empty');
    assert.ok(rheaFeed.body.relaxedFilters.length >= 1);
    assert.ok(rheaFeed.body.cards.length >= 1, 'Relaxed feed must surface eligible females in radius');
    for (const card of rheaFeed.body.cards) {
      assert.equal(card.gender, 'FEMALE', 'Hard gender must remain enforced after soft relaxation');
      assert.ok(card.distanceKm <= 30, 'Hard distance must remain enforced after soft relaxation');
    }

    // Test ranking & step-by-step relaxation explicitly with Arjun (+919900000001)
    const arjun = await loginWithDemoPhone('+919900000001');
    // Require NON_SMOKER_STRICT + STRICT_VEGETARIAN + maxAgeGap=1 + preferredInterests=['astronomy_rare']
    // Only Meera (25) / Nisha (24) have STRICT_VEGETARIAN in BLR; nobody has 'astronomy_rare'.
    // Step 1 relaxes preferredInterests -> maxAgeGap=1 matches Diya(24, egg) or Meera(25, veg, age gap 2 from 26 -> 27-25=2! Arjun is 27? wait 1999->27)
    // Wait: let's set maxAgeGap: 1 (strictest age) so it must also relax age if needed, and verify higher preferenceMatches ranks first!
    await request('PUT', '/api/v1/preferences/me', {
      headers: { Authorization: `Bearer ${arjun.token}` },
      body: {
        preferredGender: 'ANY',
        maxDistanceKm: 50,
        smokingHabits: ['NON_SMOKER_STRICT'],
        cleanlinessLevels: ['METICULOUS'],
        maxAgeGap: 2,
        preferredInterests: ['coffee'],
      },
    });
    const strictRes = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${arjun.token}` },
    });
    assert.equal(strictRes.statusCode, 200);
    assert.equal(strictRes.body.relaxedFiltersApplied, false);
    for (const card of strictRes.body.cards) {
      assert.equal(card.lifestyle.smokingHabit, 'NON_SMOKER_STRICT');
      assert.equal(card.lifestyle.cleanlinessLevel, 'METICULOUS');
    }

    // Verify descending preferenceMatches ordering when soft filters relax
    await request('PUT', '/api/v1/preferences/me', {
      headers: { Authorization: `Bearer ${arjun.token}` },
      body: {
        preferredGender: 'ANY',
        maxDistanceKm: 50,
        smokingHabits: ['NON_SMOKER_STRICT'],
        dietaryTypes: ['STRICT_VEGETARIAN'],
        cleanlinessLevels: ['METICULOUS'],
        sleepPatterns: ['NIGHT_OWL'],
        maxAgeGap: 1,
        preferredInterests: ['nonexistent_interest_xyz'],
      },
    });
    const relaxedRanked = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${arjun.token}` },
    });
    assert.equal(relaxedRanked.statusCode, 200);
    assert.equal(relaxedRanked.body.relaxedFiltersApplied, true);
    assert.ok(relaxedRanked.body.cards.length >= 2);
    for (let i = 1; i < relaxedRanked.body.cards.length; i++) {
      assert.ok(
        (relaxedRanked.body.cards[i - 1].preferenceMatches ?? 0) >=
          (relaxedRanked.body.cards[i].preferenceMatches ?? 0),
        'Profiles matching more preferences must rank higher'
      );
    }
  });

  it('hides swiped and blocked profiles from Discover while keeping active chats in Chats', async () => {
    seedDemoData(db);

    // Arjun (+919900000001) has seeded conversations with Diya (+919900000004) and Siddharth (+919900000005)
    const arjun = await loginWithDemoPhone('+919900000001');
    const diyaSpec = DEMO_ACCOUNTS.find((a) => a.phone === '+919900000004')!;
    const sidSpec = DEMO_ACCOUNTS.find((a) => a.phone === '+919900000005')!;

    const arjunFeed = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${arjun.token}` },
    });
    const arjunChats = await request('GET', '/api/v1/conversations?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${arjun.token}` },
    });

    assert.equal(arjunChats.statusCode, 200);
    assert.equal(arjunChats.body.conversations.length, 2, 'Arjun must see Diya & Siddharth in Chats');
    assert.ok(arjunChats.body.conversations.some((c: any) => c.participant.displayName === diyaSpec.displayName));
    assert.ok(arjunChats.body.conversations.some((c: any) => c.participant.displayName === sidSpec.displayName));

    assert.equal(
      arjunFeed.body.cards.some((c: any) => c.displayName === diyaSpec.displayName),
      false,
      'Swiped/chat profile Diya must NOT appear in Arjun Discover feed'
    );
    assert.equal(
      arjunFeed.body.cards.some((c: any) => c.displayName === sidSpec.displayName),
      false,
      'Swiped/chat profile Siddharth must NOT appear in Arjun Discover feed'
    );

    // Single LIKE swipe unlocks conversation and hides swiped candidate from actor Discover feed
    const ananya = await loginWithDemoPhone('+919900000002');
    const nishaUser = Array.from(db.userProfiles.values()).find((p) => p.displayName === 'Nisha Rao')!;

    const beforeFeed = DiscoveryService.getFeed(ananya.userId);
    assert.ok(beforeFeed.cards.some((c) => c.userId === nishaUser.userId));

    const swipeRes = await request('POST', '/api/v1/discovery/swipe', {
      headers: { Authorization: `Bearer ${ananya.token}` },
      body: { candidateUserId: nishaUser.userId, action: 'LIKE', clientMutationId: 'c1' },
    });
    assert.equal(swipeRes.statusCode, 200);
    assert.ok(swipeRes.body.conversationId);

    const ananyaAfter = DiscoveryService.getFeed(ananya.userId);
    assert.equal(
      ananyaAfter.cards.some((c) => c.userId === nishaUser.userId),
      false,
      'Swiped Nisha must disappear from Ananya Discover feed'
    );

    // Blocking a user hides them from both feed and chats, and unblocking restores feed visibility (if unswiped) or chat
    const blockRes = await request('POST', '/api/v1/safety/blocks', {
      headers: { Authorization: `Bearer ${ananya.token}` },
      body: { targetUserId: nishaUser.userId },
    });
    assert.equal(blockRes.statusCode, 201);
    const chatsWhileBlocked = await request('GET', '/api/v1/conversations?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${ananya.token}` },
    });
    assert.equal(
      chatsWhileBlocked.body.conversations.some((c: any) => c.participant.id === nishaUser.userId),
      false,
      'Blocked user must be hidden from Chats'
    );

    await request('DELETE', `/api/v1/safety/blocks/${nishaUser.userId}`, {
      headers: { Authorization: `Bearer ${ananya.token}` },
    });
    const chatsAfterUnblock = await request('GET', '/api/v1/conversations?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${ananya.token}` },
    });
    assert.equal(
      chatsAfterUnblock.body.conversations.some((c: any) => c.participant.id === nishaUser.userId),
      true,
      'Unblocked user conversation must reappear in Chats'
    );

    // Client HTML exposes prefMaxAgeGap filter row in Preferences
    const html = renderClientAppHtml();
    assert.ok(html.includes('prefMaxAgeGap'), 'Preferences UI must include Age Difference filter');
  });
});

