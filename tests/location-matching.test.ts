import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { LocationService } from '../src/modules/locations/location.service.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';
import { env } from '../src/config/env.ts';

interface TestResponse {
  statusCode: number;
  headers: Record<string, string | string[]>;
  body: any;
  rawBody: string;
}

function request(
  method: string,
  path: string,
  options: {
    headers?: Record<string, string>;
    body?: any;
  } = {}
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
    const resHeaders: Record<string, string | string[]> = {};
    const chunks: Buffer[] = [];

    const mockRes: any = {
      writeHead(code: number, headersObj?: any) {
        statusCode = code;
        if (headersObj) Object.assign(resHeaders, headersObj);
        return this;
      },
      setHeader(name: string, value: string | string[]) {
        resHeaders[name.toLowerCase()] = value;
      },
      write(chunk: any) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return true;
      },
      end(chunk?: any) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const rawBody = Buffer.concat(chunks).toString('utf8');
        let parsedBody: any = {};
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          parsedBody = rawBody;
        }
        resolve({ statusCode, headers: resHeaders, body: parsedBody, rawBody });
      },
    };

    app.handleRequest(reqStream, mockRes);
  });
}

async function createAuthedUser(phone: string) {
  await AuthService.sendOtp(phone);
  const { session } = await AuthService.verifyOtp(phone, '123456');
  return { userId: session.user.id, token: session.accessToken };
}

function setCompleteProfile(
  userId: string,
  displayName: string,
  preferredGender: 'MALE' | 'FEMALE' | 'ANY',
  gender: 'MALE' | 'FEMALE',
  locationInput: {
    displayName: string;
    area: string;
    city: string;
    latitude: number;
    longitude: number;
    providerPlaceId: string;
  } | null
) {
  const normalizedLoc = locationInput
    ? {
        displayName: locationInput.displayName,
        area: locationInput.area,
        city: locationInput.city,
        latitude: locationInput.latitude,
        longitude: locationInput.longitude,
        provider: 'curated' as const,
        providerPlaceId: locationInput.providerPlaceId,
        needsReselect: false,
      }
    : undefined;

  const u = db.users.get(userId);
  if (u) u.status = 'ACTIVE';

  db.userProfiles.set(userId, {
    id: `prof-${userId}`,
    userId,
    displayName,
    gender,
    birthDate: new Date('1999-05-15'),
    occupation: 'WORKING_PROFESSIONAL',
    collegeOrCompany: 'TechHub India',
    bio: 'Clean, respectful flatmate',
    modality: 'LOOKING_FOR_ROOM',
    preferredGender,
    minBudget: 8000,
    maxBudget: 25000,
    moveInFlexibility: 'FLEXIBLE_30_DAYS',
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://example.com/avatar.jpg',
    isOnboardingCompleted: true,
    preferredSuburbs: locationInput ? ['KAZHAKKOOTTAM'] : [],
    location: normalizedLoc,
    photos: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  db.lifestyleProfiles.set(userId, {
    userId,
    sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
    cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
    dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
    social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'QUIET_WEEKENDS', isDealbreaker: false },
    substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
    financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
    work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
  });
}

describe('Location-Based Matching & Pan-India Geolocation Suite', () => {
  it('supports pan-India cities via autocomplete proxy without leaking server API keys', async () => {
    const kochiRes = await request('GET', '/api/v1/locations/autocomplete?q=Kakkanad', {
      headers: { 'x-forwarded-for': 'test-pan-1' },
    });
    assert.equal(kochiRes.statusCode, 200);
    assert.ok(Array.isArray(kochiRes.body.suggestions));
    assert.ok(
      kochiRes.body.suggestions.some((s: any) => s.area === 'Kakkanad' && s.city === 'Kochi'),
      'Must resolve Kochi hub Kakkanad'
    );

    const blrRes = await request('GET', '/api/v1/locations/autocomplete?q=Koramangala', {
      headers: { 'x-forwarded-for': 'test-pan-2' },
    });
    assert.equal(blrRes.statusCode, 200);
    assert.ok(
      blrRes.body.suggestions.some((s: any) => s.area === 'Koramangala' && s.city === 'Bengaluru'),
      'Must resolve Bengaluru hub Koramangala'
    );

    const chennaiRes = await request('GET', '/api/v1/locations/autocomplete?q=OMR', {
      headers: { 'x-forwarded-for': 'test-pan-3' },
    });
    assert.equal(chennaiRes.statusCode, 200);
    assert.ok(
      chennaiRes.body.suggestions.some((s: any) => s.city === 'Chennai'),
      'Must resolve Chennai OMR hub'
    );

    if (env.GEOAPIFY_API_KEY) {
      assert.ok(!kochiRes.rawBody.includes(env.GEOAPIFY_API_KEY));
    }
    const html = renderClientAppHtml();
    assert.ok(!html.includes('GEOAPIFY_API_KEY'));
  });

  it('gracefully handles Geoapify outage & enforces rate limits on autocomplete proxy', async () => {
    const originalFetch = globalThis.fetch;
    const originalKey = env.GEOAPIFY_API_KEY;
    (env as any).GEOAPIFY_API_KEY = 'dummy-test-secret-key';
    globalThis.fetch = async () => {
      throw new Error('Simulated Geoapify network timeout');
    };

    try {
      const res = await request('GET', '/api/v1/locations/autocomplete?q=Indiranagar', {
        headers: { 'x-forwarded-for': 'outage-client-1' },
      });
      assert.equal(res.statusCode, 200, 'Outage must gracefully fall back instead of crashing');
      assert.equal(res.body.degraded, true, 'Outage fallback should signal degraded mode');
      assert.ok(res.body.suggestions.some((s: any) => s.area === 'Indiranagar'));
      assert.ok(!res.rawBody.includes('dummy-test-secret-key'), 'Secret key must never leak');
    } finally {
      globalThis.fetch = originalFetch;
      (env as any).GEOAPIFY_API_KEY = originalKey;
    }

    // Rate limit enforcement (>30 calls per window)
    let hit429 = false;
    for (let i = 0; i < 35; i++) {
      const r = await request('GET', '/api/v1/locations/autocomplete?q=Kowdiar', {
        headers: { 'x-forwarded-for': 'rate-limit-attacker-ip' },
      });
      if (r.statusCode === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Must enforce rate limiting on location proxy');

    // Invalid coordinates on reverse geocode return 400
    const badReverse = await request('GET', '/api/v1/locations/reverse?lat=abc&lng=999');
    assert.equal(badReverse.statusCode, 400);
  });

  it('migrates legacy multi-suburb data non-destructively (keeps first, flags unresolvable)', () => {
    const migratedKnown = LocationService.normalizeProfileLocation(
      undefined,
      undefined,
      ['KAKKANAD', 'KOWDIAR']
    );
    assert.ok(migratedKnown, 'Must return normalized location for known legacy suburb');
    assert.equal(migratedKnown.area, 'Kakkanad');
    assert.equal(migratedKnown.needsReselect, false);
    assert.ok(typeof migratedKnown.latitude === 'number');

    const migratedUnknown = LocationService.normalizeProfileLocation(
      undefined,
      undefined,
      ['TIMBUKTU_UNKNOWN_LOCALITY']
    );
    assert.ok(migratedUnknown, 'Must preserve unresolvable legacy location label');
    assert.equal(migratedUnknown.needsReselect, true, 'Must flag unresolved location for user re-selection');
    assert.equal(migratedUnknown.latitude, null);
    assert.equal(migratedUnknown.longitude, null);
    assert.ok(migratedUnknown.displayName.length > 0);
  });

  it('orders Discover & Matches nearest-first by viewer city, tie-breaks within ~1 km by score, puts missing location last, and filters 10/50/100/100+', async () => {
    const viewerBlr = await createAuthedUser('+919700000101');
    const viewerKochi = await createAuthedUser('+919700000102');
    const viewerNoLoc = await createAuthedUser('+919700000103');

    const candIndiranagar = await createAuthedUser('+919700000111'); // ~4 km from Koramangala
    const candWhitefield = await createAuthedUser('+919700000112');  // ~16 km from Koramangala
    const candMysuru = await createAuthedUser('+919700000113');      // ~128 km from Koramangala (>100 km)
    const candKakkanad = await createAuthedUser('+919700000114');    // ~300 km from BLR, 0 km from Kochi
    const candNoLoc = await createAuthedUser('+919700000115');       // no location

    // Viewer in Koramangala, Bengaluru (12.9352, 77.6245)
    setCompleteProfile(viewerBlr.userId, 'Viewer BLR', 'ANY', 'MALE', {
      displayName: 'Koramangala, Bengaluru',
      area: 'Koramangala',
      city: 'Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
      providerPlaceId: 'v-blr',
    });

    // Viewer in Kakkanad, Kochi (10.0159, 76.3419)
    setCompleteProfile(viewerKochi.userId, 'Viewer Kochi', 'ANY', 'MALE', {
      displayName: 'Kakkanad, Kochi',
      area: 'Kakkanad',
      city: 'Kochi',
      latitude: 10.0159,
      longitude: 76.3419,
      providerPlaceId: 'v-kochi',
    });

    // Viewer without location
    setCompleteProfile(viewerNoLoc.userId, 'Viewer NoLoc', 'ANY', 'MALE', null);

    setCompleteProfile(candIndiranagar.userId, 'Cand Indiranagar', 'ANY', 'FEMALE', {
      displayName: 'Indiranagar, Bengaluru',
      area: 'Indiranagar',
      city: 'Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
      providerPlaceId: 'c-ind',
    });

    setCompleteProfile(candWhitefield.userId, 'Cand Whitefield', 'ANY', 'FEMALE', {
      displayName: 'Whitefield, Bengaluru',
      area: 'Whitefield',
      city: 'Bengaluru',
      latitude: 12.9698,
      longitude: 77.7500,
      providerPlaceId: 'c-wf',
    });

    // Place a hub ~85 km from Koramangala (e.g. Tumakuru ~70 km NW) and Mysuru (~128 km)
    setCompleteProfile(candMysuru.userId, 'Cand TumakuruNear70', 'ANY', 'FEMALE', {
      displayName: 'Tumakuru',
      area: 'Tumakuru',
      city: 'Tumakuru',
      latitude: 13.3392,
      longitude: 77.1140,
      providerPlaceId: 'c-tmk',
    });

    setCompleteProfile(candKakkanad.userId, 'Cand Kakkanad', 'ANY', 'FEMALE', {
      displayName: 'Kakkanad, Kochi',
      area: 'Kakkanad',
      city: 'Kochi',
      latitude: 10.0159,
      longitude: 76.3419,
      providerPlaceId: 'c-koc',
    });

    setCompleteProfile(candNoLoc.userId, 'Cand MissingLoc', 'ANY', 'FEMALE', null);

    // 1. Different viewers see different distance orderings
    const feedBlr100 = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    assert.equal(feedBlr100.statusCode, 200);
    assert.equal(feedBlr100.body.viewerHasLocation, true);

    const blrIds = feedBlr100.body.cards.map((c: any) => c.userId);
    const idxInd = blrIds.indexOf(candIndiranagar.userId);
    const idxWf = blrIds.indexOf(candWhitefield.userId);
    const idxTmk = blrIds.indexOf(candMysuru.userId);
    const idxKoc = blrIds.indexOf(candKakkanad.userId);
    const idxNoLoc = blrIds.indexOf(candNoLoc.userId);

    assert.ok(idxInd !== -1 && idxWf !== -1 && idxTmk !== -1 && idxKoc !== -1 && idxNoLoc !== -1);
    assert.ok(idxInd < idxWf, 'Indiranagar (~5km) must appear before Whitefield (~14km) for BLR viewer');
    assert.ok(idxWf < idxTmk, 'Whitefield (~14km) must appear before Tumakuru (~70km)');
    assert.ok(idxTmk < idxKoc, 'Tumakuru (~70km) must appear before Kochi (~350km)');
    assert.equal(idxNoLoc, blrIds.length - 1, 'Profile without location must be placed last');

    const feedKochiAll = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${viewerKochi.token}` },
    });
    const kochiIds = feedKochiAll.body.cards.map((c: any) => c.userId);
    assert.ok(
      kochiIds.indexOf(candKakkanad.userId) < kochiIds.indexOf(candIndiranagar.userId),
      'Kochi viewer must see Kakkanad before Indiranagar'
    );

    // 2. Radius filters 10 km, 50 km, 100 km, 100+ km
    const feed10 = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=10', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    const ids10 = feed10.body.cards.map((c: any) => c.userId);
    assert.ok(ids10.includes(candIndiranagar.userId), '10 km filter includes Indiranagar');
    assert.ok(!ids10.includes(candWhitefield.userId), '10 km filter excludes Whitefield (~14 km)');
    assert.ok(!ids10.includes(candMysuru.userId), '10 km filter excludes Tumakuru');
    assert.ok(!ids10.includes(candNoLoc.userId), '10 km filter excludes missing-location profile');

    const feed50 = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=50', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    const ids50 = feed50.body.cards.map((c: any) => c.userId);
    assert.ok(ids50.includes(candIndiranagar.userId));
    assert.ok(ids50.includes(candWhitefield.userId), '50 km filter includes Whitefield (~14 km)');
    assert.ok(!ids50.includes(candMysuru.userId), '50 km filter excludes Tumakuru (~70 km)');

    const feed100 = await request('GET', '/api/v1/discovery/feed?maxDistanceKm=100', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    const ids100 = feed100.body.cards.map((c: any) => c.userId);
    assert.ok(ids100.includes(candMysuru.userId), '100 km filter includes Tumakuru (~70 km)');
    assert.ok(!ids100.includes(candKakkanad.userId), '100 km filter excludes Kochi (~350 km)');

    // 3. Privacy: never expose candidate exact lat/lng or providerPlaceId
    for (const card of feedBlr100.body.cards) {
      assert.equal(card.location?.latitude, undefined, 'Candidate card must not expose latitude');
      assert.equal(card.location?.longitude, undefined, 'Candidate card must not expose longitude');
      assert.equal(card.location?.providerPlaceId, undefined, 'Candidate card must not expose providerPlaceId');
      if (card.userId === candIndiranagar.userId) {
        assert.ok(typeof card.distanceKm === 'number' && card.distanceKm > 0 && card.distanceKm <= 10);
      }
    }

    const candDetail = await request('GET', `/api/v1/profiles/${candIndiranagar.userId}`, {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    assert.equal(candDetail.statusCode, 200);
    assert.equal(candDetail.body.location?.latitude, undefined, 'Candidate profile endpoint must strip latitude');
    assert.equal(candDetail.body.location?.longitude, undefined, 'Candidate profile endpoint must strip longitude');

    // 4. Viewer without location sees prompt flag and fallback list
    const feedNoLoc = await request('GET', '/api/v1/discovery/feed', {
      headers: { Authorization: `Bearer ${viewerNoLoc.token}` },
    });
    assert.equal(feedNoLoc.statusCode, 200);
    assert.equal(feedNoLoc.body.viewerHasLocation, false);
    assert.ok(feedNoLoc.body.cards.length > 0);

    // 5. Tie-break within ~1 km sorts by compatibilityScore descending
    const { items: tieOrdered } = LocationService.sortAndFilterByDistance(
      {
        displayName: 'Koramangala, Bengaluru',
        area: 'Koramangala',
        city: 'Bengaluru',
        latitude: 12.9352,
        longitude: 77.6245,
        provider: 'curated',
        providerPlaceId: 'v-blr',
      },
      [
        {
          id: 'low-score-500m',
          compatibilityScore: 68,
          location: {
            displayName: 'A',
            area: 'A',
            city: 'Bengaluru',
            latitude: 12.9356,
            longitude: 77.6249,
            provider: 'curated',
            providerPlaceId: 'a',
          },
        },
        {
          id: 'high-score-800m',
          compatibilityScore: 94,
          location: {
            displayName: 'B',
            area: 'B',
            city: 'Bengaluru',
            latitude: 12.9360,
            longitude: 77.6252,
            provider: 'curated',
            providerPlaceId: 'b',
          },
        },
        {
          id: 'farther-3km',
          compatibilityScore: 99,
          location: {
            displayName: 'C',
            area: 'C',
            city: 'Bengaluru',
            latitude: 12.9620,
            longitude: 77.6245,
            provider: 'curated',
            providerPlaceId: 'c',
          },
        },
        {
          id: 'no-loc',
          compatibilityScore: 95,
          location: undefined,
        },
      ],
      null
    );
    assert.deepEqual(
      tieOrdered.map((x) => x.id),
      ['high-score-800m', 'low-score-500m', 'farther-3km', 'no-loc']
    );

    // 6. Conversations endpoint proximity sort & radius filter
    const convId1 = 'test-conv-ind-' + Date.now();
    const convId2 = 'test-conv-wf-' + Date.now();
    db.conversations.push(
      {
        id: convId1,
        user1Id: viewerBlr.userId,
        user2Id: candIndiranagar.userId,
        lastMessageAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        status: 'ACTIVE',
      },
      {
        id: convId2,
        user1Id: viewerBlr.userId,
        user2Id: candWhitefield.userId,
        lastMessageAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        status: 'ACTIVE',
      }
    );

    const convsAll = await request('GET', '/api/v1/conversations?maxDistanceKm=all', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    assert.equal(convsAll.statusCode, 200);
    assert.equal(convsAll.body.conversations[0].participant.id, candIndiranagar.userId, 'Nearest conversation first');
    assert.equal(convsAll.body.conversations[0].location?.latitude, undefined, 'Conversation must not expose latitude');
    assert.equal(convsAll.body.conversations[0].candidate?.location?.latitude, undefined, 'Conversation candidate must not expose latitude');

    const convs10 = await request('GET', '/api/v1/conversations?maxDistanceKm=10', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
    });
    assert.equal(convs10.body.conversations.length, 1);
    assert.equal(convs10.body.conversations[0].participant.id, candIndiranagar.userId);

    // 7. Preference persistence for maxDistanceKm
    const prefPut = await request('PUT', '/api/v1/preferences/me', {
      headers: { Authorization: `Bearer ${viewerBlr.token}` },
      body: { maxDistanceKm: 30 },
    });
    assert.equal(prefPut.statusCode, 200);
    assert.equal(prefPut.body.maxDistanceKm, 30);

    // 8. Rendered UI copy checks: "Location" everywhere & Distance controls in Match Preferences
    const html = renderClientAppHtml();
    assert.ok(html.includes('id="prefDistanceSlider"'), 'Distance slider must be present in Match Preferences');
    assert.ok(html.includes('id="prefDistanceChip"'), 'Distance active chip must be present in Match Preferences');
    assert.equal(html.includes('id="discoverDistanceBar"'), false, 'Distance bar must be removed from Discovery stage');
    assert.ok(!/Preferred location/i.test(html), '"Preferred location" label must be completely removed');
    assert.ok(LocationService.calculateHaversineKm(12.9352, 77.6245, 10.0159, 76.3419) > 300);
  });
});
