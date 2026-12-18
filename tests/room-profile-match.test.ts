import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as vm from 'node:vm';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { calculateRoomCompletion, calculateRoomRequiredProgress, isRoomLive, getRoomMissingRequiredFields } from '../src/lib/profile-progress.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

// 1x1 valid PNG pixel
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const SAMPLE_DATA_URL = `data:image/png;base64,${SAMPLE_PNG_BASE64}`;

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

async function createAuthedUser(phone: string, displayName: string, modality: string) {
  await AuthService.sendOtp(phone);
  const { session } = await AuthService.verifyOtp(phone, '123456');
  const token = session.accessToken;

  await fetch(`${baseUrl}/api/v1/profiles/me`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      displayName,
      gender: 'MALE',
      birthDate: '1997-04-12',
      occupation: 'Software Engineer',
      collegeOrCompany: 'Technopark',
      bio: 'Clean, calm, early bird flatmate.',
      modality,
      preferredGender: 'ANY',
      minBudget: 5000,
      maxBudget: 12000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: true,
    }),
  });

  await fetch(`${baseUrl}/api/v1/profiles/me/photos`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      photoUrl: `https://example.com/photos/${encodeURIComponent(displayName)}.jpg`,
      orderIndex: 0,
      isPrimary: true,
    }),
  });

  await fetch(`${baseUrl}/api/v1/lifestyle/me`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' },
    }),
  });

  return { token, userId: session.user.id };
}

describe('Room-in-Profile, Local Photo Storage, and Match Room Toggle', () => {
  const html = renderClientAppHtml();

  beforeEach(() => {
    db.reset();
  });

  it('1. Old Room section is completely removed from nav, routes, views, and components', async () => {
    assert.equal(html.includes('id="dnav-rooms"'), false, 'Desktop Room Listings nav must be removed');
    assert.equal(html.includes('id="mnav-rooms"'), false, 'Mobile Rooms nav must be removed');
    assert.equal(html.includes('id="view-rooms"'), false, 'Old #view-rooms section must be removed');
    assert.equal(html.includes("'/rooms'"), false, 'Old /rooms route mapping must be removed');

    const oldComponentPath = path.resolve(process.cwd(), 'src/components/features/RoomListingManager.tsx');
    assert.equal(fs.existsSync(oldComponentPath), false, 'RoomListingManager.tsx must be deleted');

    const profilePageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/(dashboard)/profile/page.tsx'),
      'utf8'
    );
    assert.equal(profilePageSrc.includes('ROOM_LISTING'), false, 'Old ROOM_LISTING tab must be removed from profile page');
    assert.ok(profilePageSrc.includes('/profile/room'), 'Profile page must navigate to /profile/room');
    assert.ok(profilePageSrc.includes('polyline points="9 18 15 12 9 6"'), 'Profile page must use arrow icon for Room card');

    const oldRoomRouteRes = await fetch(`${baseUrl}/rooms`);
    assert.equal(oldRoomRouteRes.status, 404, 'GET /rooms route must no longer serve the app');

    const newRoomRouteRes = await fetch(`${baseUrl}/profile/room`);
    assert.equal(newRoomRouteRes.status, 200, 'GET /profile/room route must serve the app');
  });

  it('2. Client script compiles cleanly and renders Profile Add room + Room page subsections, furnishing groups, and rings', () => {
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const match = scriptRegex.exec(html);
    assert.ok(match, 'Main script block must exist');
    assert.doesNotThrow(() => new vm.Script(match[1], { filename: 'client-room-check.js' }));

    assert.ok(html.includes('id="view-room"'), 'Dedicated #view-room section must exist');
    assert.ok(html.includes('id="furnishingPageOverlay"'), 'Furnishing overlay must exist');
    assert.ok(html.includes('renderProfileRoomEntryCard()'), 'Profile must include room entry card');

    // Furnishing categories & exact items (no Comfort category, no duplicates)
    for (const label of [
      'Living', 'TV', 'Sofa', 'Center table', 'Dining table', 'Curtains',
      'Kitchen', 'Gas stove', 'Electric stove', 'Induction', 'Fridge', 'Microwave', 'Water purifier', 'Chimney', 'Cookware and utensils', 'Gas connection',
      'Appliances', 'Washing machine', 'AC', 'Fan', 'Geyser', 'Heater', 'Iron box',
      'Bedroom', 'Bed', 'Mattress', 'Wardrobe', 'Study table', 'Chair',
      'Utilities and services', 'Wi-Fi', '24x7 water supply', 'Housekeeping/maid', 'Cook', 'Power backup', 'Lift', 'Security/CCTV',
    ]) {
      assert.ok(html.includes(label), `Furnishing must include ${label}`);
    }

    // Parking options
    for (const opt of ['None', 'Bike', 'Car', 'Both']) {
      assert.ok(html.includes(opt), `Parking must include ${opt}`);
    }

    // Removed Room type, old Room details card, Comfort group, Sharing & privacy, and no Preferred tenant
    assert.equal(html.includes('id="room-sec-sharing"'), false, 'Sharing and privacy subsection must be removed');
    assert.equal(html.includes('id="room-sec-details"'), false, 'Separate Room details subsection must be replaced by Rent and terms');
    assert.equal(html.includes('Single bed per user'), false, 'Single bed per user must be removed');
    assert.equal(html.includes('Single room per user'), false, 'Single room per user must be removed');
    assert.equal(html.includes('Room type'), false, 'Room type field must be removed');

    // New Building, Rent and terms, Occupancy, and House rules subsections
    for (const label of [
      'id="room-sec-building"', 'Flat', 'Apartment', 'Independent house',
      '1 RK', 'Studio', '1 BHK', '2 BHK', '3 BHK', '4 BHK+', 'Locality', 'City',
      'id="room-sec-rent-terms"', 'Rent and terms', 'Maintenance Charges', 'Electricity and water billing', 'Minimum stay',
      'id="room-sec-occupancy"', 'Preferred max occupants', 'Beds available', 'selectMaxOccupantsPreset(',
      'id="room-sec-house-rules"', 'House rules', 'Pets allowed', 'Entry time restriction', 'Visitors in the property', 'Day only',
      'Smoking or drinking inside property', 'Cooking allowed', 'Notice period',
    ]) {
      assert.ok(html.includes(label), `Room view must include ${label}`);
    }

    const reactRoomSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/(dashboard)/profile/room/page.tsx'),
      'utf8'
    );
    assert.ok(reactRoomSrc.includes('Rent and terms'), 'React room page must merge Rent and terms');
    assert.ok(reactRoomSrc.includes('House rules'), 'React room page must include House rules');
    assert.ok(reactRoomSrc.includes('Utilities and services'), 'React room page must include Utilities and services');
    assert.equal(reactRoomSrc.includes('Preferred tenant'), false, 'React room page must NOT add Preferred tenant');
    assert.equal(reactRoomSrc.includes('Sharing and privacy'), false, 'React room page must remove Sharing and privacy');
    assert.equal(reactRoomSrc.includes('singleBedPerUser'), false, 'React room page must remove singleBedPerUser');

    // Ensure Room view JS does NOT render lifestyle fields or Preferred tenant, and has zero duplicate furnishing IDs
    const roomFnMatch = html.match(/function renderRoomView\(\)[\s\S]*?container\.innerHTML = topBarHtml \+ completionHtml \+ quickJumpHtml \+ sectionsHtml;/);
    assert.ok(roomFnMatch, 'renderRoomView must exist');
    assert.equal(roomFnMatch[0].includes('smokingHabit'), false, 'Room view must not contain lifestyle smokingHabit');
    assert.equal(roomFnMatch[0].includes('dietType'), false, 'Room view must not contain lifestyle dietType');
    assert.equal(roomFnMatch[0].includes('Preferred tenant'), false, 'Room view must not contain Preferred tenant');

    const furnBlockMatch = html.match(/const FURNISHING_CATEGORIES = \[([\s\S]*?)\];/);
    assert.ok(furnBlockMatch, 'FURNISHING_CATEGORIES must exist');
    const idMatches = Array.from(furnBlockMatch[1].matchAll(/id:\s*'([^']+)'/g)).map((m) => m[1]);
    const itemIds = idMatches.filter((id) => !['living', 'kitchen', 'appliances', 'bedroom', 'utilities_services'].includes(id));
    assert.equal(new Set(itemIds).size, itemIds.length, 'Furnishing items must not duplicate across categories');
  });

  it('3. Shared calculateRoomCompletion computes filled / total fields across all 7 subsections (21 fields) and safely handles legacy data', () => {
    const empty = calculateRoomCompletion(null);
    assert.equal(empty.totalFields, 21);
    assert.equal(empty.completedFields, 0);
    assert.equal(empty.percentage, 0);
    assert.equal(empty.sections.building.total, 4);
    assert.equal(empty.sections.rentTerms.total, 6);
    assert.equal(empty.sections.occupancy.total, 2);
    assert.equal(empty.sections.houseRules.total, 6);
    assert.equal(empty.sections.photos.total, 1);
    assert.equal(empty.sections.furnishing.total, 1);
    assert.equal(empty.sections.parking.total, 1);

    const partial = calculateRoomCompletion({
      propertyType: 'FLAT',
      configuration: '2_BHK',
      monthlyRent: 8000,
      securityDeposit: 16000,
      utilityBilling: 'SHARED',
      maxOccupants: 3,
      bedsAvailable: 5, // Invalid (> maxOccupants) should not count as completed
      petsAllowed: true,
      entryTimeType: 'CURFEW', // Without entryCurfewTime should not count
      visitorsPolicy: 'DAY_ONLY',
      photos: [{ id: 'p1', photoUrl: '/uploads/room-photos/a.png', orderIndex: 0 }],
      furnishings: ['ac', 'bed'],
      // Legacy removed fields must be safely ignored and not counted
      roomType: 'PRIVATE_ROOM',
      singleBedPerUser: true,
      singleRoomPerUser: false,
    });
    // building: 2/4, rentTerms: 3/6, occupancy: 1/2, houseRules: 2/6, photos: 1/1, furnishing: 1/1, parking: 0/1 => 10/21
    assert.equal(partial.sections.building.count, 2);
    assert.equal(partial.sections.building.percentage, 50);
    assert.equal(partial.sections.rentTerms.count, 3);
    assert.equal(partial.sections.rentTerms.percentage, 50);
    assert.equal(partial.sections.occupancy.count, 1);
    assert.equal(partial.sections.occupancy.percentage, 50);
    assert.equal(partial.sections.houseRules.count, 2);
    assert.equal(partial.sections.houseRules.percentage, 33);
    assert.equal(partial.sections.photos.count, 1);
    assert.equal(partial.sections.furnishing.count, 1);
    assert.equal(partial.sections.parking.count, 0);
    assert.equal(partial.completedFields, 10);
    assert.equal(partial.percentage, Math.round((10 / 21) * 100));

    const full = calculateRoomCompletion({
      propertyType: 'APARTMENT',
      configuration: '3_BHK',
      locationLocality: 'Kazhakkoottam',
      locationCity: 'Thiruvananthapuram',
      monthlyRent: 8000,
      securityDeposit: 16000,
      maintenanceCharges: 1200,
      utilityBilling: 'INCLUDED',
      availableFrom: '2026-12-15',
      minimumStayMonths: 6,
      maxOccupants: 4,
      bedsAvailable: 2,
      petsAllowed: false,
      entryTimeType: 'CURFEW',
      entryCurfewTime: '22:30',
      visitorsPolicy: 'DAY_ONLY',
      substancePolicy: 'NOT_ALLOWED',
      cookingAllowed: true,
      noticePeriodValue: 30,
      noticePeriodUnit: 'DAYS',
      photos: [{ id: 'p1', photoUrl: '/uploads/room-photos/a.png', orderIndex: 0 }],
      furnishings: ['ac', 'wifi'],
      parking: 'BOTH',
    });
    assert.equal(full.completedFields, 21);
    assert.equal(full.percentage, 100);

    // Legacy room record with only removed fields and rent must not crash
    const legacy = calculateRoomCompletion({
      roomType: 'SHARED_ROOM',
      singleBedPerUser: true,
      singleRoomPerUser: true,
      monthlyRent: 6500,
    });
    assert.equal(legacy.completedFields, 1);
    assert.equal(legacy.sections.rentTerms.count, 1);
  });

  it('4. Photo storage saves multiple photos locally in gitignored folder, reorders, serves, deletes, and has cloud TODOs', async () => {
    const gitignore = fs.readFileSync(path.resolve(process.cwd(), '.gitignore'), 'utf8');
    assert.ok(gitignore.includes('uploads/'), '.gitignore must ignore uploads/');

    const todoMd = fs.readFileSync(path.resolve(process.cwd(), 'TODO.md'), 'utf8');
    assert.ok(
      todoMd.includes('Move room photo storage to cloud storage for production'),
      'TODO.md must contain cloud storage TODO'
    );
    assert.ok(todoMd.includes('signed URLs'), 'TODO.md must mention signed URLs');

    const storageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/storage/photo-storage.service.ts'),
      'utf8'
    );
    assert.ok(
      storageSrc.includes('TODO: Move room photo storage to cloud storage for production'),
      'photo-storage.service.ts must contain cloud storage TODO'
    );

    const user = await createAuthedUser('+919876500111', 'Arjun Host', 'MODALITY_4');

    // Upload 2 photos
    const up1Res = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'room1.png', mimeType: 'image/png' }),
    });
    assert.equal(up1Res.status, 201);
    const up1 = (await up1Res.json()) as any;
    assert.ok(up1.photo.photoUrl.startsWith('/uploads/room-photos/'));

    const up2Res = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'room2.png', mimeType: 'image/png' }),
    });
    assert.equal(up2Res.status, 201);
    const up2 = (await up2Res.json()) as any;

    // Verify files exist locally on disk and are served over HTTP
    const file1Path = path.resolve(process.cwd(), up1.photo.photoUrl.replace(/^\//, ''));
    const file2Path = path.resolve(process.cwd(), up2.photo.photoUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(file1Path), 'Uploaded photo 1 must exist on local disk');
    assert.ok(fs.existsSync(file2Path), 'Uploaded photo 2 must exist on local disk');

    const imgGetRes = await fetch(`${baseUrl}${up1.photo.photoUrl}`);
    assert.equal(imgGetRes.status, 200);
    assert.equal(imgGetRes.headers.get('content-type'), 'image/png');

    // Reorder photos
    const reorderRes = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/reorder`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoIds: [up2.photo.id, up1.photo.id] }),
    });
    assert.equal(reorderRes.status, 200);
    const reordered = (await reorderRes.json()) as any;
    assert.equal(reordered.room.photos[0].id, up2.photo.id);
    assert.equal(reordered.room.photos[1].id, up1.photo.id);

    // Reject unsupported MIME type
    const badRes = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: 'data:text/plain;base64,aGVsbG8=',
        filename: 'evil.txt',
        mimeType: 'text/plain',
      }),
    });
    assert.equal(badRes.status, 400);

    // Delete both photos and verify disk cleanup
    const del1 = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/${up1.photo.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user.token}` },
    });
    assert.equal(del1.status, 200);
    assert.equal(fs.existsSync(file1Path), false, 'Deleted photo 1 must be removed from disk');

    const del2 = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/${up2.photo.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user.token}` },
    });
    assert.equal(del2.status, 200);
    assert.equal(fs.existsSync(file2Path), false, 'Deleted photo 2 must be removed from disk');
  });

  it('5. Occupancy validation rejects non-integers / excess beds, legacy payloads work safely, and Match toggles between Profile and new Room view', async () => {
    const host = await createAuthedUser('+919876500222', 'Vikram Menon', 'MODALITY_4');
    const seeker = await createAuthedUser('+919876500333', 'Nikhil Nair', 'MODALITY_2');

    // Validation: reject maxOccupants < 2
    const badMinOcc = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxOccupants: 1, bedsAvailable: 1 }),
    });
    assert.equal(badMinOcc.status, 400);

    // Validation: reject decimal whole numbers
    const badDecimal = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxOccupants: 3, bedsAvailable: 1.5 }),
    });
    assert.equal(badDecimal.status, 400);

    // Validation: reject bedsAvailable > maxOccupants
    const badBedsExceed = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxOccupants: 3, bedsAvailable: 4 }),
    });
    assert.equal(badBedsExceed.status, 400);

    // Validation: reject curfew without time
    const badCurfew = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ entryTimeType: 'CURFEW' }),
    });
    assert.equal(badCurfew.status, 400);

    // Host saves room details from Profile (including ignored legacy fields to verify safe handling)
    const saveRoomRes = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        propertyType: 'APARTMENT',
        configuration: '2_BHK',
        locationLocality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
        monthlyRent: 8500,
        securityDeposit: 20000,
        maintenanceCharges: 1200,
        utilityBilling: 'SHARED',
        availableFrom: '2026-12-20',
        minimumStayMonths: 6,
        maxOccupants: 3,
        bedsAvailable: 2,
        petsAllowed: false,
        entryTimeType: 'CURFEW',
        entryCurfewTime: '22:30',
        visitorsPolicy: 'DAY_ONLY',
        substancePolicy: 'NOT_ALLOWED',
        cookingAllowed: true,
        noticePeriodValue: 30,
        noticePeriodUnit: 'DAYS',
        furnishings: ['tv', 'fridge', 'washing_machine', 'mattress', 'wifi'],
        parking: 'BOTH',
        roomType: 'PRIVATE_ROOM',
        singleBedPerUser: true,
        singleRoomPerUser: true,
      }),
    });
    assert.equal(saveRoomRes.status, 200);
    const savedBody = (await saveRoomRes.json()) as any;
    assert.equal(savedBody.room.roomType, undefined);
    assert.equal(savedBody.room.singleBedPerUser, undefined);
    assert.equal(savedBody.room.singleRoomPerUser, undefined);
    assert.equal(savedBody.room.maintenanceCharges, 1200);
    assert.equal(savedBody.room.utilityBilling, 'SHARED');
    assert.equal(savedBody.room.minimumStayMonths, 6);
    assert.equal(savedBody.room.entryCurfewTime, '22:30');
    assert.equal(savedBody.room.visitorsPolicy, 'DAY_ONLY');
    assert.equal(savedBody.room.noticePeriodValue, 30);
    assert.equal(savedBody.room.noticePeriodUnit, 'DAYS');

    // Mutual swipe to create Match
    await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: seeker.userId, action: 'LIKE' }),
    });
    const swipe2 = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${seeker.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: host.userId, action: 'LIKE' }),
    });
    assert.equal(swipe2.status, 200);

    // Fetch matches before room is live (roomAvailable=false, 0 photos) -> room details MUST be blocked for others
    const nonLiveMatchesRes = await fetch(`${baseUrl}/api/v1/matches`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    assert.equal(nonLiveMatchesRes.status, 200);
    const nonLiveMatchesBody = (await nonLiveMatchesRes.json()) as any;
    assert.equal(nonLiveMatchesBody.matches.length, 1);
    assert.equal(nonLiveMatchesBody.matches[0].hasRoom, false, 'Matches API must NOT mark non-live room as hasRoom');
    assert.equal(nonLiveMatchesBody.matches[0].roomListing, undefined, 'Matches API must block roomListing when room is not live');

    const blockedRoomFetch = await fetch(`${baseUrl}/api/v1/rooms/${savedBody.room.id}`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    assert.equal(blockedRoomFetch.status, 403, 'Direct room API must block other users when room is not live');

    // Host uploads 2 photos and turns Room available = Yes -> room becomes live!
    for (const fname of ['live1.png', 'live2.png']) {
      const upRes = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: fname, mimeType: 'image/png' }),
      });
      assert.equal(upRes.status, 201);
    }
    const goLiveRes = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomAvailable: true }),
    });
    assert.equal(goLiveRes.status, 200);
    const goLiveBody = (await goLiveRes.json()) as any;
    assert.equal(goLiveBody.hasRoom, true);
    assert.equal(goLiveBody.isLive, true);

    // Fetch matches for seeker now that room is live
    const matchesRes = await fetch(`${baseUrl}/api/v1/matches`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    assert.equal(matchesRes.status, 200);
    const matchesBody = (await matchesRes.json()) as any;
    assert.equal(matchesBody.matches.length, 1);
    const matchItem = matchesBody.matches[0];
    assert.equal(matchItem.hasRoom, true);
    assert.equal(matchItem.roomListing.roomAvailable, true);
    assert.equal(matchItem.roomListing.propertyType, 'APARTMENT');
    assert.equal(matchItem.roomListing.configuration, '2_BHK');
    assert.equal(matchItem.roomListing.locationLocality, 'Kazhakkoottam');
    assert.equal(matchItem.roomListing.locationCity, 'Thiruvananthapuram');
    assert.equal(matchItem.roomListing.maxOccupants, 3);
    assert.equal(matchItem.roomListing.bedsAvailable, 2);
    assert.equal(matchItem.roomListing.monthlyRent, 8500);
    assert.equal(matchItem.roomListing.maintenanceCharges, 1200);
    assert.equal(matchItem.roomListing.utilityBilling, 'SHARED');
    assert.equal(matchItem.roomListing.minimumStayMonths, 6);
    assert.equal(matchItem.roomListing.petsAllowed, false);
    assert.equal(matchItem.roomListing.entryTimeType, 'CURFEW');
    assert.equal(matchItem.roomListing.entryCurfewTime, '22:30');
    assert.equal(matchItem.roomListing.visitorsPolicy, 'DAY_ONLY');
    assert.equal(matchItem.roomListing.substancePolicy, 'NOT_ALLOWED');
    assert.equal(matchItem.roomListing.cookingAllowed, true);
    assert.equal(matchItem.roomListing.parking, 'BOTH');
    assert.equal(matchItem.roomListing.roomType, undefined);
    assert.equal(matchItem.roomListing.singleBedPerUser, undefined);
    assert.equal(matchItem.roomListing.singleRoomPerUser, undefined);

    // Verify Match UI toggles between Profile (lifestyle only) and Room (property only)
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const scriptMatch = scriptRegex.exec(html);
    assert.ok(scriptMatch);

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

    const sampleConversation = {
      id: matchItem.conversationId,
      matchId: matchItem.id,
      status: 'ACTIVE',
      matchedAt: matchItem.matchedAt,
      lastMessageAt: '2026-12-08T08:00:00Z',
      lastMessage: {
        id: 'm1',
        conversationId: matchItem.conversationId,
        senderId: host.userId,
        content: 'See you at Kazhakkoottam!',
        status: 'DELIVERED',
        createdAt: '2026-12-08T08:00:00Z',
      },
      unreadCount: 2,
      participant: {
        id: host.userId,
        displayName: 'Anjali Menon',
        avatarUrl: 'https://example.com/photos/anjali.jpg',
        isOnline: true,
      },
    };

    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/matches', origin: 'http://localhost', protocol: 'http:', host: 'localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      fetch: async (url: string) => {
        if (url === '/api/v1/auth/otp/send') {
          return { ok: true, status: 200, json: async () => ({ success: true }) };
        }
        if (url === '/api/v1/auth/otp/verify') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              accessToken: 'test-token',
              user: { id: seeker.userId, status: 'ACTIVE', isOnboardingCompleted: true },
            }),
          };
        }
        if (url === '/api/v1/profiles/me') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              userId: seeker.userId,
              displayName: 'Nikhil Nair',
              gender: 'MALE',
              modality: 'MODALITY_2',
              avatarUrl: 'https://example.com/photos/nikhil.jpg',
              photos: [{ id: 'p1', photoUrl: 'https://example.com/photos/nikhil.jpg', orderIndex: 0 }],
              isOnboardingCompleted: true,
              preferredSuburbs: ['KAZHAKKOOTTAM'],
            }),
          };
        }
        if (url === '/api/v1/lifestyle/me') {
          return { ok: true, status: 200, json: async () => ({}) };
        }
        if (url === '/api/v1/profiles/me/room') {
          return { ok: true, status: 200, json: async () => ({ room: null, hasRoom: false }) };
        }
        if (url === '/api/v1/conversations') {
          return {
            ok: true,
            status: 200,
            json: async () => ({ conversations: sandbox.__testConversations || [sampleConversation] }),
          };
        }
        if (typeof url === 'string' && url.includes('/messages')) {
          return { ok: true, status: 200, json: async () => ({ messages: [] }) };
        }
        if (url === '/api/v1/matches') {
          return { ok: true, status: 200, json: async () => ({ matches: sandbox.__testMatches || [matchItem], totalCount: 1 }) };
        }
        return { ok: true, status: 200, json: async () => ({ cards: [], matches: [] }) };
      },
      alert: () => {},
      confirm: () => true,
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        getElementById: (id: string) => makeEl(id),
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);

    await sandbox.quickLoginPersona('rahul');
    await sandbox.loadMatches();

    const desktopGrid = makeEl('desktopMatchGrid');
    const mobileList = makeEl('mobileConvList');

    // Chat list renders ONLY minimal profile list items (avatar, name, last message, timestamp, unread count)
    assert.ok(desktopGrid.innerHTML.includes('chat-conv-row'), 'Desktop list must render minimal chat-conv-row');
    assert.ok(desktopGrid.innerHTML.includes('openPhotoViewer'), 'Avatar tap must trigger full-screen photo viewer');
    assert.ok(desktopGrid.innerHTML.includes('See you at Kazhakkoottam!'), 'Chat row must display last message');
    assert.ok(desktopGrid.innerHTML.includes('chat-unread-badge') && desktopGrid.innerHTML.includes('>2<'), 'Chat row must display unread count');
    assert.equal(desktopGrid.innerHTML.includes('Early Bird'), false, 'Chat list must NOT show extra profile details');
    assert.equal(desktopGrid.innerHTML.includes('₹8500/mo'), false, 'Chat list must NOT show room rent');
    assert.equal(desktopGrid.innerHTML.includes('View room'), false, 'Chat list must NOT show inline room toggle');

    assert.ok(mobileList.innerHTML.includes('chat-conv-row'), 'Mobile list must render minimal chat-conv-row');
    assert.ok(mobileList.innerHTML.includes('See you at Kazhakkoottam!'), 'Mobile chat row must display last message');
    assert.equal(mobileList.innerHTML.includes('Early Bird'), false, 'Mobile chat list must NOT show extra profile details');

    // Tapping avatar opens photo viewer without opening chat
    sandbox.openPhotoViewer('https://example.com/photos/anjali.jpg', 'Anjali Menon');
    assert.equal(makeEl('photoViewerModal').classList.contains('active'), true, 'Photo viewer modal must open on avatar tap');
    assert.notEqual(makeEl('activeChatContainer').style.display, 'flex', 'Avatar tap must NOT open chat');
    sandbox.closePhotoViewer();

    // Open chat & inspect partner profile modal (Profile view default -> Room view toggle)
    await sandbox.openChatByIndex(0);
    await sandbox.viewPartnerProfileFromChat();
    const partnerModalBody = makeEl('partnerProfileModalBody');
    assert.equal(makeEl('partnerProfileModal').classList.contains('active'), true, 'Partner profile modal must open from chat header');

    // Profile view (default): home icon only (NO Has room badge), lifestyle only, NO property specs
    assert.equal(partnerModalBody.innerHTML.includes('Has room'), false, 'Partner profile must NOT show Has room badge');
    assert.ok(partnerModalBody.innerHTML.includes('aria-label="View room"'), 'Partner profile must show home icon toggle with View room aria-label');
    assert.ok(partnerModalBody.innerHTML.includes('Early Bird'), 'Profile view must show lifestyle highlights');
    assert.equal(partnerModalBody.innerHTML.includes('₹8500/mo'), false, 'Profile view must NOT show room rent');
    assert.equal(partnerModalBody.innerHTML.includes('Max occupants'), false, 'Profile view must NOT show occupancy specs');

    // Tap home icon -> Room view: Property only, NO lifestyle details
    sandbox.togglePartnerModalRoomView();
    assert.equal(partnerModalBody.getAttribute('data-view-mode'), 'room', 'Partner modal must switch to room view');
    assert.ok(partnerModalBody.innerHTML.includes('Apartment'), 'Room view must show building property type');
    assert.ok(partnerModalBody.innerHTML.includes('2 BHK'), 'Room view must show configuration');
    assert.ok(partnerModalBody.innerHTML.includes('Kazhakkoottam, Thiruvananthapuram'), 'Room view must show location');
    assert.ok(partnerModalBody.innerHTML.includes('Max occupants'), 'Room view must show max occupants label');
    assert.ok(partnerModalBody.innerHTML.includes('Beds available'), 'Room view must show beds available label');
    assert.ok(partnerModalBody.innerHTML.includes('Rent and terms'), 'Room view must show Rent and terms heading');
    assert.ok(partnerModalBody.innerHTML.includes('₹8500/mo'), 'Room view must show monthly rent');
    assert.ok(partnerModalBody.innerHTML.includes('₹20000'), 'Room view must show deposit');
    assert.ok(partnerModalBody.innerHTML.includes('₹1200/mo'), 'Room view must show maintenance charges');
    assert.ok(partnerModalBody.innerHTML.includes('Shared'), 'Room view must show utility billing');
    assert.ok(partnerModalBody.innerHTML.includes('2026-12-20'), 'Room view must show available from');
    assert.ok(partnerModalBody.innerHTML.includes('6 months'), 'Room view must show minimum stay');
    assert.ok(partnerModalBody.innerHTML.includes('House rules'), 'Room view must show House rules heading');
    assert.ok(partnerModalBody.innerHTML.includes('Curfew (22:30)'), 'Room view must show curfew time');
    assert.ok(partnerModalBody.innerHTML.includes('Daytime visitors only'), 'Room view must show visitors policy');
    assert.ok(partnerModalBody.innerHTML.includes('No smoking/drinking'), 'Room view must show smoking/drinking property rule');
    assert.ok(partnerModalBody.innerHTML.includes('No pets'), 'Room view must show pets rule');
    assert.ok(partnerModalBody.innerHTML.includes('Cooking allowed'), 'Room view must show cooking rule');
    assert.ok(partnerModalBody.innerHTML.includes('30 days'), 'Room view must show notice period');
    assert.ok(partnerModalBody.innerHTML.includes('Appliances') && partnerModalBody.innerHTML.includes('Washing machine'), 'Room view must show grouped Appliances furnishing');
    assert.ok(partnerModalBody.innerHTML.includes('Utilities and services') && partnerModalBody.innerHTML.includes('Wi-Fi'), 'Room view must show grouped Utilities and services');
    assert.ok(partnerModalBody.innerHTML.includes('Mattress'), 'Room view must show Mattress chip');
    assert.ok(partnerModalBody.innerHTML.includes('Both'), 'Room view must show parking');
    assert.equal(partnerModalBody.innerHTML.includes('Single bed'), false, 'Room view must NOT show removed Single bed field');
    assert.equal(partnerModalBody.innerHTML.includes('Room type'), false, 'Room view must NOT show removed Room type field');
    assert.equal(partnerModalBody.innerHTML.includes('Early Bird'), false, 'Room view must NOT show lifestyle chips');
    assert.equal(partnerModalBody.innerHTML.includes('Software Engineer'), false, 'Room view must NOT show occupation');

    // Tap home icon again -> returns to Profile view
    sandbox.togglePartnerModalRoomView();
    assert.equal(partnerModalBody.getAttribute('data-view-mode'), 'profile', 'Tapping again must switch back to profile view');
    assert.ok(partnerModalBody.innerHTML.includes('Early Bird'), 'Returned profile view must show lifestyle details');
    assert.equal(partnerModalBody.innerHTML.includes('₹8500/mo'), false, 'Returned profile view must not show room rent');

    // When room is NOT live, toggling to room view must not render room view or home icon
    const nonLiveRoom = { ...matchItem.roomListing, roomAvailable: false };
    const nonLiveMatch = {
      ...matchItem,
      hasRoom: false,
      roomListing: nonLiveRoom,
      candidate: matchItem.candidate ? { ...matchItem.candidate, hasRoom: false, roomListing: nonLiveRoom } : undefined,
    };
    sandbox.__testMatches = [nonLiveMatch];
    await sandbox.loadMatches();
    await sandbox.viewPartnerProfileById(host.userId);
    sandbox.togglePartnerModalRoomView();
    assert.equal(partnerModalBody.innerHTML.includes('aria-label="View room"'), false, 'Non-live room must hide home icon in partner profile');
    assert.equal(partnerModalBody.innerHTML.includes('Has room'), false);
    assert.equal(desktopGrid.innerHTML.includes('aria-label="View room"'), false, 'Non-live room must hide home icon in chat list');
    assert.equal(mobileList.innerHTML.includes('aria-label="View room"'), false, 'Mobile chat list must hide home icon when room not live');
  });

  it('6. isRoomLive single source of truth, Living modality gating, Room available toggle, missing field highlighting, and API access block', async () => {
    // 6a. Unit tests for isRoomLive and getRoomMissingRequiredFields
    assert.equal(isRoomLive(null), false);
    assert.equal(isRoomLive(undefined), false);
    assert.equal(isRoomLive({}), false);

    const validBaseRoom = {
      roomAvailable: true,
      propertyType: 'APARTMENT',
      configuration: '2_BHK',
      locationLocality: 'Kazhakkoottam',
      locationCity: 'Thiruvananthapuram',
      photos: [
        { id: 'p1', photoUrl: '/uploads/room-photos/1.png', orderIndex: 0 },
        { id: 'p2', photoUrl: '/uploads/room-photos/2.png', orderIndex: 1 },
      ],
    };
    assert.equal(isRoomLive(validBaseRoom), true);
    assert.equal(getRoomMissingRequiredFields(validBaseRoom).hasMissingRequired, false);

    // Room available = No or omitted -> false
    assert.equal(isRoomLive({ ...validBaseRoom, roomAvailable: false }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, roomAvailable: undefined }), false);

    // Missing any required field -> false
    assert.equal(isRoomLive({ ...validBaseRoom, propertyType: '' }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, configuration: '' }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, locationLocality: '   ' }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, locationCity: '' }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, photos: [validBaseRoom.photos[0]] }), false);
    assert.equal(isRoomLive({ ...validBaseRoom, photos: [] }), false);

    const partialMissing = getRoomMissingRequiredFields({
      roomAvailable: true,
      propertyType: 'FLAT',
      photos: [{ id: 'p1', photoUrl: '/uploads/room-photos/1.png', orderIndex: 0 }],
    });
    assert.equal(partialMissing.roomAvailable, false);
    assert.equal(partialMissing.propertyType, false);
    assert.equal(partialMissing.configuration, true);
    assert.equal(partialMissing.locationLocality, true);
    assert.equal(partialMissing.locationCity, true);
    assert.equal(partialMissing.photos, true);
    assert.equal(partialMissing.hasMissingRequired, true);

    // 6b. API/data-layer enforcement for Discovery feed when room stops being live
    const host = await createAuthedUser('+919876500444', 'Deepak Nair', 'MODALITY_4');
    const seeker = await createAuthedUser('+919876500555', 'Rohan Pillai', 'MODALITY_2');

    await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomAvailable: true,
        propertyType: 'FLAT',
        configuration: '2_BHK',
        locationLocality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
      }),
    });
    // Upload only 1 photo first -> not live yet
    const p1Res = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'r1.png', mimeType: 'image/png' }),
    });
    assert.equal(p1Res.status, 201);
    const p1Body = (await p1Res.json()) as any;
    assert.equal(p1Body.isLive, false);

    const feedBeforeLive = await fetch(`${baseUrl}/api/v1/discovery/feed?limit=20`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    const feedBeforeJson = (await feedBeforeLive.json()) as any;
    const hostCardBefore = feedBeforeJson.cards.find((c: any) => c.userId === host.userId);
    assert.ok(hostCardBefore);
    assert.equal(hostCardBefore.hasRoom, false);
    assert.equal(hostCardBefore.roomListing, undefined);

    // Upload 2nd photo -> room is now live
    const p2Res = await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'r2.png', mimeType: 'image/png' }),
    });
    assert.equal(p2Res.status, 201);
    const p2Body = (await p2Res.json()) as any;
    assert.equal(p2Body.isLive, true);

    const feedWhileLive = await fetch(`${baseUrl}/api/v1/discovery/feed?limit=20`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    const feedLiveJson = (await feedWhileLive.json()) as any;
    const hostCardLive = feedLiveJson.cards.find((c: any) => c.userId === host.userId);
    assert.equal(hostCardLive.hasRoom, true);
    assert.equal(hostCardLive.roomListing.locationCity, 'Thiruvananthapuram');

    // Host switches Room available = No -> saved data stays in host's own GET /me/room, blocked for others
    const pauseRes = await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomAvailable: false }),
    });
    assert.equal(pauseRes.status, 200);
    const pauseJson = (await pauseRes.json()) as any;
    assert.equal(pauseJson.room.locationCity, 'Thiruvananthapuram', 'Saved data must be kept when Room available = No');
    assert.equal(pauseJson.isLive, false);

    const feedAfterPause = await fetch(`${baseUrl}/api/v1/discovery/feed?limit=20`, {
      headers: { Authorization: `Bearer ${seeker.token}` },
    });
    const feedPausedJson = (await feedAfterPause.json()) as any;
    const hostCardPaused = feedPausedJson.cards.find((c: any) => c.userId === host.userId);
    assert.equal(hostCardPaused.hasRoom, false);
    assert.equal(hostCardPaused.roomListing, undefined);

    // 6c. Client UI checks: arrow icon replaces Add room button, modality gating blocks MODALITY_1, Yes/No enables/disables
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const scriptMatch = scriptRegex.exec(html);
    assert.ok(scriptMatch);

    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        const classes = new Set<string>();
        elements.set(id, {
          id,
          style: {},
          value: '',
          textContent: '',
          innerHTML: '',
          disabled: false,
          inert: false,
          classList: {
            add: (...names: string[]) => names.forEach((n) => classes.add(n)),
            remove: (...names: string[]) => names.forEach((n) => classes.delete(n)),
            toggle: (name: string, force?: boolean) => {
              if (force === undefined) {
                if (classes.has(name)) classes.delete(name);
                else classes.add(name);
              } else if (force) classes.add(name);
              else classes.delete(name);
            },
            contains: (name: string) => classes.has(name),
          },
          setAttribute: () => {},
          getAttribute: () => null,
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

    const profilePutBodies: any[] = [];
    let currentServerRoom: any = {
      id: 'rm-1',
      roomAvailable: false,
      propertyType: 'FLAT',
      configuration: '',
      locationLocality: '',
      locationCity: 'Thiruvananthapuram',
      photos: [{ id: 'p1', photoUrl: '/uploads/room-photos/1.png', orderIndex: 0 }],
    };

    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/profile', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      fetch: async (url: string, init?: any) => {
        const method = init?.method ? init.method.toUpperCase() : 'GET';
        if (url === '/api/v1/auth/otp/send') return { ok: true, status: 200, json: async () => ({ success: true }) };
        if (url === '/api/v1/auth/otp/verify') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              accessToken: 'tok-ui',
              user: { id: host.userId, status: 'ACTIVE', isOnboardingCompleted: true },
            }),
          };
        }
        if (url === '/api/v1/profiles/me' && method === 'GET') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              userId: host.userId,
              displayName: 'Deepak Nair',
              modality: 'MODALITY_4',
              isOnboardingCompleted: true,
              preferredSuburbs: ['KAZHAKKOOTTAM'],
            }),
          };
        }
        if (url === '/api/v1/profiles/me' && method === 'PUT') {
          const parsed = JSON.parse(init.body);
          profilePutBodies.push(parsed);
          return { ok: true, status: 200, json: async () => ({ ...parsed, userId: host.userId }) };
        }
        if (url === '/api/v1/profiles/me/room' && method === 'GET') {
          return { ok: true, status: 200, json: async () => ({ room: currentServerRoom, hasRoom: isRoomLive(currentServerRoom) }) };
        }
        if (url === '/api/v1/profiles/me/room' && method === 'PUT') {
          const parsed = JSON.parse(init.body);
          currentServerRoom = { ...currentServerRoom, ...parsed };
          return { ok: true, status: 200, json: async () => ({ room: currentServerRoom, hasRoom: isRoomLive(currentServerRoom) }) };
        }
        return { ok: true, status: 200, json: async () => ({ cards: [], matches: [] }) };
      },
      alert: () => {},
      confirm: () => true,
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        getElementById: (id: string) => makeEl(id),
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);

    await sandbox.quickLoginPersona('rahul');
    sandbox.navigateTab('profile');

    const profileHtml = makeEl('profileContainer').innerHTML;
    assert.ok(profileHtml.includes('id="profileRoomArrowBtn"'), 'Profile Rooms card must render arrow button');
    assert.equal(profileHtml.includes('id="profileAddRoomBtn"'), false, 'Old Add room text button must be removed');
    const roomIdx = profileHtml.indexOf('id="prof-sec-room-entry"');
    const basicsIdx = profileHtml.indexOf('id="prof-sec-basics"');
    assert.ok(roomIdx !== -1 && basicsIdx !== -1 && roomIdx < basicsIdx, 'Rooms card must render above Basic card');
    assert.equal(profileHtml.includes('profile-room-cta-card'), false, 'Rooms card must match existing profile-card look');
    assert.ok(profileHtml.includes('<span>Rooms</span>'), 'Rooms card must show Rooms heading');
    assert.equal(profileHtml.includes('>Add room<'), false, 'Rooms card must not render an Add room button');
    assert.equal(profileHtml.includes('>Edit room<'), false, 'Rooms card must not render an Edit room button');
    assert.ok(
      profileHtml.includes('id="profileRoomArrowBtn"') && profileHtml.includes("onclick=\"navigateTab(&apos;room&apos;)\""),
      'Navigation to room happens only through arrow button'
    );
    assert.ok(
      /<div class="profile-card[^"]*" id="prof-sec-room-entry"[^>]*>/.test(profileHtml) &&
        !/id="prof-sec-room-entry"[^>]*onclick=/.test(profileHtml),
      'Outer Rooms card div must match existing cards and not be clickable itself'
    );

    const emptyRoomCard = sandbox.renderProfileRoomEntryCard(null);
    assert.ok(emptyRoomCard.includes('<span>Rooms</span>') && !emptyRoomCard.includes('>Add room<'));

    // Attempt to select "I have a room" (MODALITY_1) when room is not live -> blocked & not saved
    await sandbox.pickSingleSelectionOption('profModality', 'MODALITY_1');
    assert.equal(profilePutBodies.length, 0, 'MODALITY_1 must NOT be saved when room is not live');
    assert.ok(
      makeEl('profModalityGateContainer').innerHTML.includes('Add your room first.'),
      'Must show "Add your room first." error when blocked'
    );
    assert.ok(
      makeEl('profModalityGateContainer').innerHTML.includes('profModalityAddRoomLink'),
      'Error must include link to Add room page'
    );

    // Navigate to Room page: Room available is No -> subsections wrapper disabled
    sandbox.navigateTab('room');
    const roomHtmlNo = makeEl('roomContainer').innerHTML;
    assert.ok(roomHtmlNo.includes('Room available'), 'First section on Room page must be Room available');
    assert.ok(roomHtmlNo.includes('room-subsections-disabled'), 'Subsections must be visually disabled when Room available is No');

    // Toggle Room available to Yes -> active + highlights missing required fields
    await sandbox.selectRoomAvailable(true);
    assert.equal(makeEl('roomSubsectionsWrap').classList.contains('room-subsections-disabled'), false);
    assert.equal(makeEl('overviewRow_roomConfiguration').classList.contains('is-field-error'), true);
    assert.equal(makeEl('roomLocationLocality').classList.contains('is-field-error'), true);
    assert.equal(makeEl('roomLocationCity').classList.contains('is-field-error'), false);
    assert.equal(makeEl('room-sec-photos').classList.contains('room-card-required-error'), true);

    // Fill remaining required fields & 2 photos so room becomes live -> MODALITY_1 succeeds, then drops -> prompt shows
    currentServerRoom.configuration = '2_BHK';
    currentServerRoom.locationLocality = 'Kazhakkoottam';
    currentServerRoom.photos.push({ id: 'p2', photoUrl: '/uploads/room-photos/2.png', orderIndex: 1 });
    sandbox.currentRoom = currentServerRoom;
    await sandbox.pickSingleSelectionOption('profModality', 'MODALITY_1');
    assert.equal(profilePutBodies.length, 1, 'MODALITY_1 must save once room is live');

    // Now room stops being live while modality is still MODALITY_1 -> prompt user to fix one of them
    await sandbox.selectRoomAvailable(false);
    assert.ok(
      makeEl('profModalityGateContainer').innerHTML.includes('not live yet'),
      'Profile must prompt user when room stops being live while modality is I have a room'
    );
  });

  it('7. Insights card completely removed, Profile/Room views show grouped sections with no blanks, and swipe deck keeps view state stable', async () => {
    const html = renderClientAppHtml();
    assert.equal(html.includes('AI Living Harmony Insights'), false, 'AI Living Harmony Insights title must be removed');
    assert.equal(html.includes('/api/v1/ai/harmony-explanation'), false, 'Client app must not call harmony-explanation API');
    assert.equal(html.includes('ai-summary-card'), false, 'Insights card styles/markup must be removed');
    assert.equal(html.includes('sideAiHeadline'), false, 'Insights headline element must be removed');

    // Create two hosts with live rooms and full saved profiles
    const host1 = await createAuthedUser('+919876500661', 'Arjun Menon', 'MODALITY_1');
    const host2 = await createAuthedUser('+919876500662', 'Vikram Nair', 'MODALITY_1');
    const viewer = await createAuthedUser('+919876500663', 'Meera Pillai', 'MODALITY_2');

    await fetch(`${baseUrl}/api/v1/profiles/me`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host1.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Arjun Menon',
        gender: 'MALE',
        preferredGender: 'ANY',
        birthDate: '1997-04-10',
        occupation: 'Product Designer',
        collegeOrCompany: 'Technopark Phase III',
        bio: 'Quiet designer who loves morning coffee and clean kitchens.',
        modality: 'MODALITY_1',
        minBudget: 7000,
        maxBudget: 11000,
        moveInFlexibility: 'WITHIN_15_DAYS',
        preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM'],
        interests: ['coffee', 'badminton'],
        isOnboardingCompleted: true,
      }),
    });

    await fetch(`${baseUrl}/api/v1/lifestyle/me`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${host1.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
        cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
        dietary: { dietType: 'STRICT_VEGETARIAN', kitchenPolicy: 'VEG_ONLY_KITCHEN' },
        social: { guestFrequency: 'NO_GUESTS', overnightGuestPolicy: 'NO_OVERNIGHT', partyPreference: 'NEVER_AT_HOME' },
        substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
        financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
        work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' },
        household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_SOME' },
      }),
    });

    for (const h of [host1, host2]) {
      await fetch(`${baseUrl}/api/v1/profiles/me/room`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${h.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomAvailable: true,
          propertyType: 'APARTMENT',
          configuration: '2_BHK',
          locationLocality: 'Kazhakkoottam',
          locationCity: 'Thiruvananthapuram',
          monthlyRent: 9500,
          parking: 'CAR',
          furnishings: ['ac', 'wifi'],
        }),
      });
      for (const fname of ['d1.png', 'd2.png']) {
        await fetch(`${baseUrl}/api/v1/profiles/me/room/photos/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${h.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: fname, mimeType: 'image/png' }),
        });
      }
    }

    const feedRes = await fetch(`${baseUrl}/api/v1/discovery/feed?limit=10`, {
      headers: { Authorization: `Bearer ${viewer.token}` },
    });
    assert.equal(feedRes.status, 200);
    const feedJson = (await feedRes.json()) as any;
    const arjunCard = feedJson.cards.find((c: any) => c.userId === host1.userId);
    const vikramCard = feedJson.cards.find((c: any) => c.userId === host2.userId);
    assert.ok(arjunCard && vikramCard, 'Both hosts must appear in feed');
    assert.equal(arjunCard.bio, 'Quiet designer who loves morning coffee and clean kitchens.');
    assert.equal(arjunCard.gender, 'MALE');
    assert.equal(arjunCard.lifestyle.dietType, 'STRICT_VEGETARIAN');
    assert.deepEqual(arjunCard.interests, ['coffee', 'badminton']);

    // Run client script in VM to verify Discover card rendering, empty-section hiding, icon swap, and swipe view stability
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const scriptMatch = scriptRegex.exec(html);
    assert.ok(scriptMatch);

    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        const attrs = new Map<string, string>();
        const classes = new Set<string>();
        const children: any[] = [];
        let _innerHTML = '';
        elements.set(id, {
          id,
          style: {},
          value: '',
          textContent: '',
          get innerHTML() { return _innerHTML; },
          set innerHTML(v: string) {
            _innerHTML = String(v);
            if (_innerHTML === '') children.length = 0;
          },
          children,
          classList: {
            add: (...n: string[]) => n.forEach((x) => classes.add(x)),
            remove: (...n: string[]) => n.forEach((x) => classes.delete(x)),
            toggle: (n: string) => (classes.has(n) ? classes.delete(n) : classes.add(n)),
            contains: (n: string) => classes.has(n),
          },
          setAttribute: (k: string, v: string) => attrs.set(k, String(v)),
          getAttribute: (k: string) => attrs.get(k) ?? null,
          appendChild: (ch: any) => children.push(ch),
          addEventListener: () => {},
          querySelector: () => null,
          querySelectorAll: () => [],
        });
      }
      return elements.get(id);
    };

    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/discover', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: (fn: any) => { if (typeof fn === 'function') fn(); return 0; },
      clearTimeout: () => {},
      fetch: async (url: string) => {
        if (url === '/api/v1/auth/otp/send') {
          return { ok: true, status: 200, json: async () => ({ success: true }) };
        }
        if (url === '/api/v1/auth/otp/verify') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              accessToken: viewer.token,
              user: { id: viewer.userId, status: 'ACTIVE', isOnboardingCompleted: true },
            }),
          };
        }
        if (url === '/api/v1/profiles/me') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              userId: viewer.userId,
              displayName: 'Meera Pillai',
              isOnboardingCompleted: true,
              preferredSuburbs: ['KAZHAKKOOTTAM'],
            }),
          };
        }
        if (url === '/api/v1/lifestyle/me' || url === '/api/v1/profiles/me/room') {
          return { ok: true, status: 200, json: async () => ({ room: null, hasRoom: false }) };
        }
        if (url.startsWith('/api/v1/discovery/feed')) {
          return { ok: true, status: 200, json: async () => ({ cards: [arjunCard, vikramCard], hasMore: false }) };
        }
        return { ok: true, status: 200, json: async () => ({ isMutualMatch: false, matches: [] }) };
      },
      alert: () => {},
      confirm: () => true,
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        createElement: () => makeEl('dyn-' + Math.random()),
        getElementById: (id: string) => makeEl(id),
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);

    await sandbox.quickLoginPersona('rahul');
    await sandbox.loadFeed();

    const stack = makeEl('cardStack');
    const topProfileCard = stack.children[stack.children.length - 1];
    assert.equal(topProfileCard.getAttribute('data-view-mode'), 'profile');
    assert.ok(topProfileCard.innerHTML.includes('Arjun Menon'));
    assert.ok(topProfileCard.innerHTML.includes('Product Designer'));
    assert.ok(topProfileCard.innerHTML.includes('Quiet designer who loves morning coffee and clean kitchens.'));
    assert.ok(topProfileCard.innerHTML.includes('Strict Vegetarian'));
    assert.ok(topProfileCard.innerHTML.includes('Specialty Coffee'));
    assert.ok(topProfileCard.innerHTML.includes('aria-label="View room"'));
    assert.equal(topProfileCard.innerHTML.includes('aria-label="View profile"'), false);
    assert.equal(topProfileCard.innerHTML.includes('Prompts'), false, 'Empty Prompts section must be hidden');
    assert.equal(topProfileCard.innerHTML.includes('Not specified'), false, 'Profile view must never show Not specified');
    assert.equal(topProfileCard.innerHTML.includes('₹9500/mo'), false, 'Profile view must not show property rent');

    // Toggle to Room view on card 0 -> shows View profile aria-label and person icon, property sections only, hides empty Occupancy/House rules
    sandbox.toggleDeckCardRoomView(arjunCard.userId);
    const topRoomCard = stack.children[stack.children.length - 1];
    assert.equal(topRoomCard.getAttribute('data-view-mode'), 'room');
    assert.ok(topRoomCard.innerHTML.includes('aria-label="View profile"'));
    assert.equal(topRoomCard.innerHTML.includes('aria-label="View room"'), false);
    assert.ok(topRoomCard.innerHTML.includes('2 BHK Apartment'));
    assert.ok(topRoomCard.innerHTML.includes('₹9500/mo'));
    assert.ok(topRoomCard.innerHTML.includes('Rent and terms'));
    assert.ok(topRoomCard.innerHTML.includes('Furnishing') && topRoomCard.innerHTML.includes('AC'));
    assert.ok(topRoomCard.innerHTML.includes('Parking') && topRoomCard.innerHTML.includes('Car'));
    assert.equal(topRoomCard.innerHTML.includes('Not specified'), false, 'Room view must hide empty fields');
    assert.equal(topRoomCard.innerHTML.includes('Occupancy'), false, 'Empty Occupancy section must be hidden');
    assert.equal(topRoomCard.innerHTML.includes('Strict Vegetarian'), false, 'Room view must not show lifestyle fields');

    // Swipe to next card (vikramCard) -> view state remains stable in 'room' mode!
    await sandbox.executeSwipeAction(topRoomCard, 'PASS');
    const nextTopCard = stack.children[stack.children.length - 1];
    assert.equal(nextTopCard.getAttribute('data-user-id'), vikramCard.userId);
    assert.equal(nextTopCard.getAttribute('data-view-mode'), 'room', 'View state must stay stable across swiped cards when next card has live room');
  });

  it('8. Match shows ALL saved profiles (3 -> 4 profiles, excluding only current user) and shows "No profiles yet" when empty', async () => {
    // Clear DB and test empty state first
    db.reset();

    const emptyFeedRes = await fetch(`${baseUrl}/api/v1/discovery/feed`);
    assert.equal(emptyFeedRes.status, 200);
    const emptyFeed = (await emptyFeedRes.json()) as any;
    assert.equal(emptyFeed.cards.length, 0);

    // Create 3 profiles (including partial profile with no lifestyle & isOnboardingCompleted: false)
    const p1 = await createAuthedUser('+919876500701', 'Profile One', 'MODALITY_1');
    const p2 = await createAuthedUser('+919876500702', 'Profile Two', 'MODALITY_2');
    const p3Session = await (async () => {
      await fetch(`${baseUrl}/api/v1/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: '+919876500703' }),
      });
      const vRes = await fetch(`${baseUrl}/api/v1/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: '+919876500703', otp: '123456' }),
      });
      const vJson = (await vRes.json()) as any;
      await fetch(`${baseUrl}/api/v1/profiles/me`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${vJson.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Profile Three',
          gender: 'FEMALE',
          preferredGender: 'FEMALE',
          birthDate: '2000-03-15',
          occupation: 'Designer',
          bio: 'Short bio for profile three.',
          modality: 'MODALITY_4',
          minBudget: 5000,
          maxBudget: 8000,
          moveInFlexibility: 'FLEXIBLE',
          preferredSuburbs: ['KOWDIAR'],
          isOnboardingCompleted: false,
        }),
      });
      return { token: vJson.accessToken, userId: vJson.user.id };
    })();

    // Unauthenticated view -> all 3 profiles appear
    const feed3Guest = await (await fetch(`${baseUrl}/api/v1/discovery/feed`)).json() as any;
    assert.equal(feed3Guest.cards.length, 3, 'Guest Match must show all 3 created profiles');
    assert.ok(feed3Guest.cards.some((c: any) => c.displayName === 'Profile Three' && c.bio === 'Short bio for profile three.' && c.age > 0));

    // Logged in as p1 -> shows 2 profiles (excludes only p1's own profile)
    const feed3Authed = await (await fetch(`${baseUrl}/api/v1/discovery/feed`, {
      headers: { Authorization: `Bearer ${p1.token}` },
    })).json() as any;
    assert.equal(feed3Authed.cards.length, 2, 'Logged-in Match must exclude only current user');
    assert.equal(feed3Authed.cards.some((c: any) => c.userId === p1.userId), false);
    assert.ok(feed3Authed.cards.some((c: any) => c.userId === p2.userId));
    assert.ok(feed3Authed.cards.some((c: any) => c.userId === p3Session.userId));

    // Create a 4th profile -> immediately appears in Match
    const p4 = await createAuthedUser('+919876500704', 'Profile Four', 'MODALITY_3');
    const feed4Authed = await (await fetch(`${baseUrl}/api/v1/discovery/feed`, {
      headers: { Authorization: `Bearer ${p1.token}` },
    })).json() as any;
    assert.equal(feed4Authed.cards.length, 3, '4th created profile must immediately appear in Match');
    assert.ok(feed4Authed.cards.some((c: any) => c.userId === p4.userId && c.displayName === 'Profile Four'));

    // Verify client UI empty state shows "No profiles yet" when 0 profiles exist
    const html = renderClientAppHtml();
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const scriptMatch = scriptRegex.exec(html);
    assert.ok(scriptMatch);
    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        elements.set(id, {
          id,
          style: {},
          value: '',
          textContent: '',
          innerHTML: '',
          children: [],
          classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
          setAttribute: () => {},
          getAttribute: () => null,
          appendChild: () => {},
          addEventListener: () => {},
          querySelector: () => null,
          querySelectorAll: () => [],
        });
      }
      return elements.get(id);
    };
    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/discover', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      fetch: async () => ({ ok: true, status: 200, json: async () => ({ cards: [], matches: [] }) }),
      alert: () => {},
      confirm: () => true,
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        createElement: () => makeEl('dyn'),
        getElementById: (id: string) => makeEl(id),
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);
    await sandbox.loadFeed();
    assert.ok(makeEl('cardStack').innerHTML.includes('No profiles yet'), 'Empty Match view must display "No profiles yet"');
  });

  it('9. Match card tinted icons/badges, unlimited Interests/Furnishing without rings, and Room required-only gradient progress', () => {
    const html = renderClientAppHtml();

    // 1. Per-icon subtle muted color rules & neutral badge styling with consistent nowrap flex-wrap layout
    for (const p of ['location', 'budget', 'moveInFlexibility', 'occupation', 'sleep', 'cleanliness', 'vibe', 'roomPetsAllowed']) {
      assert.ok(html.includes(`.param-badge[data-param="${p}"]`), `ParamBadge semantic icon color rule missing for ${p}`);
    }
    assert.ok(html.includes('border-radius: 999px;') && html.includes('background: var(--icon-bg);') && html.includes('color: var(--icon-fg);'), 'Icon chip uses soft tinted background and icon color');
    assert.equal(html.includes('--badge-bg:'), false, 'Neutral badge style must not use coloured badge fill variables');
    assert.ok(html.includes('background: var(--surface-subtle);') && html.includes('border: 1px solid var(--card-divider);') && html.includes('color: var(--text);'), 'Badges use neutral background, border, and text colour');
    assert.ok(html.includes('white-space: nowrap;') && html.includes('flex: 0 0 auto;') && html.includes('width: auto;'), 'Badges keep labels single-line and size to content');

    // 2. Interests & Furnishing remove progress rings and limits
    assert.equal(html.includes('ring-slot-prof-sec-interests'), false, 'Interests progress ring removed');
    assert.equal(html.includes('ring-slot-room-sec-furnishing'), false, 'Furnishing progress ring removed');
    assert.equal(html.includes('tempSelectedInterests.size >= 5'), false, 'No 5-interest maximum cap');

    // 3. Room required-only progress ignores optional furnishing
    assert.deepEqual(calculateRoomRequiredProgress(null), { completedFields: 0, totalFields: 6, percentage: 0 });
    assert.deepEqual(
      calculateRoomRequiredProgress({ furnishings: ['tv', 'sofa', 'ac', 'wifi'], monthlyRent: 9000 }),
      { completedFields: 0, totalFields: 6, percentage: 0 }
    );
    assert.deepEqual(
      calculateRoomRequiredProgress({
        roomAvailable: true,
        propertyType: 'FLAT',
        configuration: '2_BHK',
      }),
      { completedFields: 3, totalFields: 6, percentage: 50 }
    );
    assert.deepEqual(
      calculateRoomRequiredProgress({
        roomAvailable: true,
        propertyType: 'FLAT',
        configuration: '2_BHK',
        locationLocality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
        photos: [{ photoUrl: '/a.jpg' }, { photoUrl: '/b.jpg' }],
      }),
      { completedFields: 6, totalFields: 6, percentage: 100 }
    );

    // 4. Rooms entry card uses proportional gradient fill and has NO ring, bar, or % badge
    assert.equal(html.includes('ring-slot-prof-sec-room-entry'), false, 'Rooms entry card has no progress ring');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        elements.set(id, { id, style: { setProperty: () => {} }, classList: { toggle: () => {}, add: () => {}, remove: () => {}, contains: () => false }, setAttribute: () => {}, innerHTML: '' });
      }
      return elements.get(id);
    };
    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      document: { title: '', body: makeEl('body'), addEventListener: () => {}, removeEventListener: () => {}, getElementById: makeEl, querySelectorAll: () => [], querySelector: () => null },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);

    const card0 = sandbox.renderProfileRoomEntryCard({ furnishings: ['tv', 'sofa', 'ac', 'wifi'] });
    assert.ok(card0.includes('data-room-progress="0"') && !card0.includes('has-room-progress'), '0% stays plain even with furnishings');
    const card50 = sandbox.renderProfileRoomEntryCard({ roomAvailable: true, propertyType: 'FLAT', configuration: '2_BHK' });
    assert.ok(card50.includes('data-room-progress="50"') && card50.includes('has-room-progress') && card50.includes('--room-progress: 50%;'), '50% fills halfway');
    const card100 = sandbox.renderProfileRoomEntryCard({
      roomAvailable: true,
      propertyType: 'FLAT',
      configuration: '2_BHK',
      locationLocality: 'Kazhakkoottam',
      locationCity: 'Thiruvananthapuram',
      photos: [{ photoUrl: '/a.jpg' }, { photoUrl: '/b.jpg' }],
    });
    assert.ok(card100.includes('data-room-progress="100"') && card100.includes('is-room-progress-complete'), '100% fills fully');

    // Selecting > 5 interests works cleanly via toggleInterestSelection
    vm.runInContext(
      `tempSelectedInterests = new Set();
       ['coffee', 'cooking', 'movies', 'cricket', 'running', 'reading'].forEach(id => toggleInterestSelection(id));`,
      sandbox
    );
    assert.equal(vm.runInContext('tempSelectedInterests.size', sandbox), 6);
    assert.equal(makeEl('interestsCounterText').textContent, '6 interests selected.');
  });

  it('10. Profile photo upload taps avatar, stores local file path, deletes previous file on replace, removes Photo URL, and handles legacy URL fallback', async () => {
    const { saveProfilePhoto, deleteProfilePhoto, profilePhotoStorage } = await import('../src/modules/storage/photo-storage.service.ts');
    const storageSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/modules/storage/photo-storage.service.ts'), 'utf8');
    assert.ok(storageSrc.includes('TODO: Move profile photo storage to cloud (next requirement)'), 'Must include cloud migration TODO comment');

    const userSession = await createAuthedUser('+919876500999', 'Kavya Nair', 'MODALITY_2');

    // 1. Upload first profile photo via POST /api/v1/profiles/me/photo/upload -> stores ONLY local path and serves file
    const upload1Res = await fetch(`${baseUrl}/api/v1/profiles/me/photo/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userSession.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'kavya-1.png', mimeType: 'image/png' }),
    });
    assert.equal(upload1Res.status, 201);
    const up1Json = (await upload1Res.json()) as any;
    const firstPath = up1Json.profile.avatarUrl as string;
    assert.ok(firstPath.startsWith('/uploads/profile-photos/'), 'Must store local /uploads/profile-photos/ path');
    assert.equal(up1Json.profile.photos[0].photoUrl, firstPath);

    const file1Name = path.basename(firstPath);
    const served1 = await fetch(`${baseUrl}${firstPath}`);
    assert.equal(served1.status, 200);
    assert.ok(await profilePhotoStorage.readPhoto(file1Name), 'First photo file must exist in local storage');

    // 2. Replace with second photo -> saves new file and deletes previous file from disk
    const upload2Res = await fetch(`${baseUrl}/api/v1/profiles/me/photo/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userSession.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ dataUrl: SAMPLE_DATA_URL, filename: 'kavya-2.png', mimeType: 'image/png' }),
    });
    assert.equal(upload2Res.status, 201);
    const up2Json = (await upload2Res.json()) as any;
    const secondPath = up2Json.profile.avatarUrl as string;
    assert.ok(secondPath.startsWith('/uploads/profile-photos/') && secondPath !== firstPath);
    assert.equal(await profilePhotoStorage.readPhoto(file1Name), null, 'Previous profile photo file must be deleted');
    assert.ok(await profilePhotoStorage.readPhoto(path.basename(secondPath)), 'New profile photo file must exist');

    // Clean up test file via deleteProfilePhoto helper
    await deleteProfilePhoto(secondPath);
    assert.equal(await profilePhotoStorage.readPhoto(path.basename(secondPath)), null);

    // Also verify saveProfilePhoto helper directly
    const directSaved = await saveProfilePhoto({
      userId: userSession.userId,
      buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
      mimeType: 'image/png',
    });
    assert.ok(directSaved.url.startsWith('/uploads/profile-photos/'));
    await deleteProfilePhoto(directSaved.url);

    // 3. UI & cleanup checks: Photo URL removed, avatar tap triggers picker, initials/legacy URL fallback, cancel & error recovery
    const html = renderClientAppHtml();
    assert.equal(html.includes('profBasicsPhotoUrl'), false, 'Profile Photo URL input must be removed');
    assert.equal(html.includes('Profile Photo URL'), false, 'Profile Photo URL label must be removed');
    assert.ok(html.includes('preparePhotoDataUrlForUpload') && html.includes('uploadPhotoToEndpoint'), 'Must reuse shared upload/compression helpers with room photo flow');

    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch);
    let pickerClicked = 0;
    const alerts: string[] = [];
    const toasts: string[] = [];
    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        elements.set(id, {
          id,
          style: { setProperty: () => {} },
          value: '',
          textContent: '',
          innerHTML: '',
          classList: { toggle: () => {}, add: () => {}, remove: () => {}, contains: () => false },
          setAttribute: () => {},
          removeAttribute: () => {},
          click: () => {
            if (id === 'profilePhotoInput') pickerClicked++;
          },
        });
      }
      return elements.get(id);
    };
    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/profile', origin: baseUrl },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      alert: (msg: string) => alerts.push(String(msg)),
      FileReader: class {
        result: string | null = null;
        onload: (() => void) | null = null;
        readAsDataURL(f: any) {
          this.result = f.dataUrl;
          this.onload?.();
        }
      },
      fetch: (url: string, opts?: any) => globalThis.fetch(String(url).startsWith('/') ? `${baseUrl}${url}` : url, opts),
      document: {
        title: '',
        body: makeEl('body'),
        addEventListener: () => {},
        removeEventListener: () => {},
        getElementById: makeEl,
        querySelectorAll: () => [],
        querySelector: () => null,
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(scriptMatch[1], sandbox);
    sandbox.showToast = (m: string) => toasts.push(m);

    // Tapping avatar opens photo picker directly
    sandbox.openProfilePhotoPicker();
    assert.equal(pickerClicked, 1, 'Tapping avatar must trigger file input click');

    // Empty photo & legacy external URL fall back gracefully to initials or default SVG without crashing
    const emptyFallback = sandbox.renderProfileAvatarMediaHtml('', 'Kavya Nair', 'myProfAvatar');
    const urlFallback = sandbox.renderProfileAvatarMediaHtml('https://example.com/old-avatar.jpg', 'Kavya Nair', 'myProfAvatar');
    const noNameFallback = sandbox.renderProfileAvatarMediaHtml('https://example.com/old-avatar.jpg', '', 'myProfAvatar');
    assert.ok(emptyFallback.includes('>KN</span>'), 'Empty photo shows user initials');
    assert.ok(urlFallback.includes('>KN</span>') && !urlFallback.includes('<img'), 'Legacy URL falls back to initials');
    assert.ok(noNameFallback.includes('<svg'), 'Empty name + legacy URL falls back to default user icon');

    // Cancel picker (no files) leaves current photo intact
    vm.runInContext(
      `currentToken = ${JSON.stringify(userSession.token)};
       currentUser = { id: ${JSON.stringify(userSession.userId)}, name: 'Kavya Nair', avatar: '/uploads/profile-photos/existing.png', profile: { displayName: 'Kavya Nair', avatarUrl: '/uploads/profile-photos/existing.png', photos: [] } };
       document.getElementById('profileAvatarMedia').innerHTML = renderProfileAvatarMediaHtml(currentUser.avatar, 'Kavya Nair', 'myProfAvatar');`,
      sandbox
    );
    await vm.runInContext(`handleProfilePhotoSelected({ target: { files: [], value: '' } })`, sandbox);
    assert.equal(vm.runInContext('currentUser.avatar', sandbox), '/uploads/profile-photos/existing.png');

    // Failed upload reverts preview & shows room-flow error handling
    await vm.runInContext(
      `handleProfilePhotoSelected({ target: { files: [{ name: 'bad.txt', type: 'text/plain', dataUrl: 'data:text/plain;base64,SGVsbG8=' }], value: 'x' } })`,
      sandbox
    );
    assert.ok(alerts.some((a) => a.includes('Photo upload error:')), 'Failed upload triggers shared Photo upload error alert');
    assert.equal(vm.runInContext('currentUser.avatar', sandbox), '/uploads/profile-photos/existing.png', 'Keeps previous photo on error');
    assert.ok(elements.get('profileAvatarMedia').innerHTML.includes('/uploads/profile-photos/existing.png'), 'Reverts avatar preview on error');
  });
});
