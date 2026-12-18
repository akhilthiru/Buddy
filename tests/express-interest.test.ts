import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import * as vm from 'node:vm';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { UsersService } from '../src/modules/users/users.service.ts';
import {
  calculateProfileCompletion,
  getMissingBasicFields,
  getMissingInterestFields,
} from '../src/lib/profile-progress.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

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

describe('Express Interest 4-Field Gating (Unit, API & Client Integration)', () => {
  beforeEach(() => {
    db.reset();
  });

  it('1. getMissingInterestFields validates ONLY displayName, gender, photo, and modality and leaves calculateProfileCompletion unchanged', () => {
    const validMinimal = {
      displayName: 'Ananya Menon',
      gender: 'FEMALE',
      modality: 'MODALITY_2',
      photos: [{ id: 'p1', photoUrl: 'https://example.com/photos/ananya.jpg', orderIndex: 0 }],
      isOnboardingCompleted: false,
    };
    assert.deepEqual(getMissingInterestFields(validMinimal), []);

    // Empty, null, undefined, and placeholders are treated as not filled
    assert.deepEqual(getMissingInterestFields(null), ['displayName', 'gender', 'photo', 'modality']);
    assert.deepEqual(getMissingInterestFields({}), ['displayName', 'gender', 'photo', 'modality']);
    assert.deepEqual(
      getMissingInterestFields({
        displayName: '   ',
        gender: null,
        modality: '',
        photos: [],
      }),
      ['displayName', 'gender', 'photo', 'modality']
    );
    assert.deepEqual(
      getMissingInterestFields({
        displayName: 'Buddy User',
        gender: 'MALE',
        modality: 'MODALITY_4',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
      }),
      ['displayName', 'photo']
    );
    assert.deepEqual(
      getMissingInterestFields({
        displayName: 'Karthik',
        gender: 'MALE',
        modality: 'MODALITY_4',
        photos: [{ photoUrl: 'https://example.com/default-avatar.png' }],
      }),
      ['photo']
    );
    assert.deepEqual(
      getMissingInterestFields({
        displayName: 'Karthik',
        gender: 'MALE',
        modality: 'MODALITY_4',
        avatarUrl: '/assets/placeholder-user.jpg',
      }),
      ['photo']
    );

    // Profile completion % calculation remains unchanged (22/23 = 96%)
    const nearlyCompleteProfile = {
      profile: {
        displayName: 'Ananya Menon',
        gender: 'FEMALE',
        birthDate: '1998-06-10',
        photos: [{ id: 'p1', photoUrl: 'https://example.com/photos/ananya.jpg', orderIndex: 0 }],
        occupation: 'Product Designer',
        collegeOrCompany: 'Technopark',
        bio: 'Clean, quiet professional seeking a flat near Phase 1.',
        modality: 'MODALITY_2',
        preferredGender: 'FEMALE',
        moveInFlexibility: 'WITHIN_1_MONTH',
        maxBudget: 12000,
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['coffee', 'reading'],
        verificationBadge: 'UNVERIFIED', // 1 missing optional/trust field -> 22/23 = 96%
        isOnboardingCompleted: false,
      },
    };
    const almostCompleteLifestyle = {
      sleep: { sleepPattern: 'EARLY_BIRD' },
      cleanliness: { cleanlinessLevel: 'METICULOUS' },
      dietary: { dietType: 'VEGETARIAN' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_SOME' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS' },
    };
    const comp = calculateProfileCompletion(nearlyCompleteProfile, almostCompleteLifestyle);
    assert.equal(comp.totalFields, 23);
    assert.equal(comp.completedFields, 22);
    assert.equal(comp.percentage, 96);
    assert.deepEqual(getMissingInterestFields(nearlyCompleteProfile), []);
  });

  it('2. Backend API allows LIKE at 96% with isOnboardingCompleted=false when 4 fields exist, and blocks missing fields even if isOnboardingCompleted=true', async () => {
    // Candidate with full 4 required fields
    await AuthService.sendOtp('+919876511101');
    const candAuth = await AuthService.verifyOtp('+919876511101', '123456');
    const candidateId = candAuth.session.user.id;
    UsersService.updateProfile(candidateId, {
      displayName: 'Target Candidate',
      gender: 'FEMALE',
      preferredGender: 'ANY',
      birthDate: '1997-04-10',
      occupation: 'Engineer',
      modality: 'MODALITY_1',
      minBudget: 5000,
      maxBudget: 12000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: true,
    });
    UsersService.addPhoto(candidateId, 'https://example.com/photos/cand.jpg', 0, true);

    // Actor 1: 96% complete profile with all 4 required fields filled, isOnboardingCompleted: false
    await AuthService.sendOtp('+919876511102');
    const actor96Auth = await AuthService.verifyOtp('+919876511102', '123456');
    const actor96Res = await fetch(`${baseUrl}/api/v1/profiles/me`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Divya Nair',
        gender: 'FEMALE',
        preferredGender: 'ANY',
        birthDate: '1998-07-12',
        occupation: 'Analyst',
        collegeOrCompany: 'UST',
        bio: 'Calm and organized.',
        modality: 'MODALITY_2',
        minBudget: 6000,
        maxBudget: 11000,
        moveInFlexibility: 'WITHIN_1_MONTH',
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['music'],
        isOnboardingCompleted: false,
      }),
    });
    assert.equal(actor96Res.status, 200);
    await fetch(`${baseUrl}/api/v1/profiles/me/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoUrl: 'https://example.com/photos/divya.jpg', orderIndex: 0, isPrimary: true }),
    });

    // LIKE & SUPERLIKE must succeed with 200 despite isOnboardingCompleted: false
    const okLike = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: candidateId, action: 'LIKE' }),
    });
    assert.equal(okLike.status, 200);

    // Candidate swipes back so a mutual match + conversation is created
    const candLike = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${candAuth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: actor96Auth.session.user.id, action: 'LIKE' }),
    });
    assert.equal(candLike.status, 200);
    const matchBody = (await candLike.json()) as any;
    assert.equal(matchBody.isMutualMatch, true);
    assert.ok(matchBody.conversationId);

    // Match listing, conversations, messages, and send message MUST succeed at 96% with isOnboardingCompleted: false when all 4 basics are filled
    const actorMatchesRes = await fetch(`${baseUrl}/api/v1/matches`, {
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}` },
    });
    assert.equal(actorMatchesRes.status, 200);
    const actorConvsRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}` },
    });
    assert.equal(actorConvsRes.status, 200);
    const actorSendRes = await fetch(`${baseUrl}/api/v1/conversations/${matchBody.conversationId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'Hi! Excited to connect.' }),
    });
    assert.equal(actorSendRes.status, 201);
    const actorMsgsRes = await fetch(`${baseUrl}/api/v1/conversations/${matchBody.conversationId}/messages`, {
      headers: { Authorization: `Bearer ${actor96Auth.session.accessToken}` },
    });
    assert.equal(actorMsgsRes.status, 200);

    // Actor 2: isOnboardingCompleted=true bypass attempt, but missing photo and modality -> MUST be blocked (403) across swipe, match & chat
    await AuthService.sendOtp('+919876511103');
    const incompleteActorAuth = await AuthService.verifyOtp('+919876511103', '123456');
    UsersService.updateProfile(incompleteActorAuth.session.user.id, {
      displayName: 'Bypass Tester',
      gender: 'MALE',
      preferredGender: 'ANY',
      birthDate: '1997-01-15',
      occupation: 'Developer',
      modality: '' as any,
      minBudget: 5000,
      maxBudget: 10000,
      moveInFlexibility: 'WITHIN_1_MONTH',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: true,
    });

    const blockedLike = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${incompleteActorAuth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: candidateId, action: 'LIKE' }),
    });
    assert.equal(blockedLike.status, 403);
    const blockedBody = (await blockedLike.json()) as any;
    assert.ok(blockedBody.detail.includes('Complete your basic details to match and chat.'));
    assert.deepEqual(
      blockedBody.invalidParams.map((p: any) => p.name),
      ['photo', 'modality']
    );

    const blockedMatches = await fetch(`${baseUrl}/api/v1/matches`, {
      headers: { Authorization: `Bearer ${incompleteActorAuth.session.accessToken}` },
    });
    assert.equal(blockedMatches.status, 403);
    const blockedConvs = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Authorization: `Bearer ${incompleteActorAuth.session.accessToken}` },
    });
    assert.equal(blockedConvs.status, 403);

    // PASS remains allowed even when required fields are missing
    const passRes = await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${incompleteActorAuth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateUserId: candidateId, action: 'PASS' }),
    });
    assert.equal(passRes.status, 200);
  });

  it('3. Client UI modal lists only missing fields, navigates & scrolls to first missing field, highlights only missing ones, and unblocks after save without refresh', async () => {
    // Seed candidate in DB
    await AuthService.sendOtp('+919876522201');
    const candAuth = await AuthService.verifyOtp('+919876522201', '123456');
    UsersService.updateProfile(candAuth.session.user.id, {
      displayName: 'Vikram Menon',
      gender: 'MALE',
      preferredGender: 'ANY',
      birthDate: '1997-02-11',
      occupation: 'Architect',
      modality: 'MODALITY_1',
      minBudget: 7000,
      maxBudget: 13000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: true,
    });
    UsersService.addPhoto(candAuth.session.user.id, 'https://example.com/photos/vikram.jpg', 0, true);

    // Seed actor missing ONLY Photo and Living Modality (Name & Gender filled, isOnboardingCompleted: false)
    const actorPhone = '+919876522202';
    await AuthService.sendOtp(actorPhone);
    const actorAuth = await AuthService.verifyOtp(actorPhone, '123456');
    await fetch(`${baseUrl}/api/v1/profiles/me`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${actorAuth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Sneha Varma',
        gender: 'FEMALE',
        preferredGender: 'ANY',
        birthDate: '1999-03-15',
        occupation: 'QA Lead',
        collegeOrCompany: 'Infosys',
        bio: 'Easy-going and tidy.',
        modality: '',
        minBudget: 5000,
        maxBudget: 10000,
        moveInFlexibility: 'WITHIN_1_MONTH',
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['coffee'],
        isOnboardingCompleted: false,
        registrationWizardDismissed: true,
      }),
    });

    // Boot client script in headless VM DOM shim
    const html = renderClientAppHtml();
    const scriptMatches = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g));
    const scriptSrc = scriptMatches.map((m) => m[1]).sort((a, b) => b.length - a.length)[0];

    const elements = new Map<string, any>();
    const scrolledTargets: string[] = [];

    const makeEl = (id = '', tag = 'DIV') => {
      const classes = new Set<string>();
      const attrs = new Map<string, string>();
      const styleObj: any = {};
      const el: any = {
        id,
        tagName: tag,
        value: '',
        src: '',
        textContent: '',
        _innerHTML: '',
        style: styleObj,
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
        scrollIntoView: () => {
          if (el.id) scrolledTargets.push(el.id);
        },
        focus: () => {},
        appendChild: (child: any) => {
          if (child && child.id) elements.set(child.id, child);
          return child;
        },
        addEventListener: () => {},
        remove: () => {},
        querySelector: () => null,
        querySelectorAll: () => [],
      };
      Object.defineProperty(el, 'innerHTML', {
        get: () => el._innerHTML,
        set: (v: string) => {
          el._innerHTML = String(v || '');
          const idMatches = el._innerHTML.matchAll(/id="([^"]+)"/g);
          for (const m of idMatches) {
            const childId = m[1];
            const existing = elements.get(childId) || makeEl(childId, childId.includes('Url') || childId.includes('Name') || childId.includes('Gender') || childId.includes('Modality') || childId.includes('Budget') || childId.includes('BirthDate') ? 'INPUT' : 'DIV');
            const escapedId = childId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const valMatch = el._innerHTML.match(new RegExp(`<input[^>]*id="${escapedId}"[^>]*value="([^"]*)"`));
            if (valMatch) existing.value = valMatch[1];
            elements.set(childId, existing);
          }
        },
      });
      if (id) elements.set(id, el);
      return el;
    };

    const essentialIds = [
      'profileContainer',
      'view-profile',
      'view-discover',
      'view-matches',
      'matchesListingContainer',
      'desktopMatchGrid',
      'mobileNewMatchesTray',
      'mobileConvList',
      'activeChatContainer',
      'chatName',
      'chatAvatar',
      'chatStatus',
      'msgStream',
      'chatInputBox',
      'cardStack',
      'actionControls',
      'incompleteRegModal',
      'incompletePromptName',
      'incompletePromptDesc',
      'incompleteMissingFieldsList',
      'incompleteGoToProfileBtn',
      'modalPartnerName',
      'modalMyImg',
      'modalPartnerImg',
      'matchModal',
    ];
    essentialIds.forEach((id) => makeEl(id));

    const sandbox: any = {
      window: null,
      document: {
        getElementById: (id: string) => elements.get(id) || null,
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: (tag: string) => makeEl('', tag.toUpperCase()),
        body: { classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false }, style: {}, appendChild: () => {} },
        addEventListener: () => {},
        title: '',
      },
      localStorage: {
        _store: new Map<string, string>(),
        getItem(k: string) { return this._store.get(k) ?? null; },
        setItem(k: string, v: string) { this._store.set(k, String(v)); },
        removeItem(k: string) { this._store.delete(k); },
      },
      fetch: (url: string, opts?: any) => globalThis.fetch(String(url).startsWith('/') ? `${baseUrl}${url}` : url, opts),
      requestAnimationFrame: (cb: () => void) => cb(),
      FileReader: class {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL(f: any) {
          this.result = f.dataUrl;
          this.onload?.();
        }
      },
      AbortController: globalThis.AbortController,
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      console,
      URLSearchParams,
      Date,
      Math,
      JSON,
      Promise,
      Set,
      Map,
      RegExp,
      Array,
      Object,
      Number,
      String,
      Boolean,
      Error,
      navigator: {},
    };
    sandbox.window = sandbox;
    sandbox.window.history = { pushState: () => {}, replaceState: () => {} };
    sandbox.window.location = { pathname: '/', search: '', hash: '' };
    sandbox.window.addEventListener = () => {};

    const ctx = vm.createContext(sandbox);
    vm.runInContext(scriptSrc, ctx);

    // Log in into VM session and load profile + feed
    const exported = vm.runInContext(
      `({
        loginWithToken: async (token, userObj) => {
          currentToken = token;
          currentUser = userObj;
          await loadUserProfile();
          await loadFeed();
          renderDeck();
        },
        handleLike,
        goToMissingInterestFields,
        ensureAutoSaveForSection,
        pickSingleSelectionOption,
        navigateTab,
        getMissing: () => getMissingInterestFields(currentUser),
        getSwipeCount: () => candidates.length,
        getCardIndex: () => currentCardIndex
      })`,
      ctx
    );

    await exported.loginWithToken(actorAuth.session.accessToken, {
      id: actorAuth.session.user.id,
      phone: actorPhone,
      name: 'Sneha Varma',
      avatar: '',
      isOnboardingCompleted: false,
    });

    assert.deepEqual(Array.from(exported.getMissing()), ['photo', 'modality']);
    assert.ok(exported.getSwipeCount() >= 1);

    // 1. Click LIKE while missing photo & modality -> swipe MUST NOT go through, modal lists ONLY photo & modality
    const cardEl = elements.get('deck-card-0') || makeEl('deck-card-0');
    elements.set('deck-card-0', cardEl);
    await vm.runInContext(`executeSwipeAction(document.getElementById('deck-card-0'), 'LIKE')`, ctx);

    assert.equal(elements.get('incompleteRegModal').classList.contains('active'), true);
    const modalListHtml = elements.get('incompleteMissingFieldsList').innerHTML;
    assert.ok(modalListHtml.includes('Profile Photo'), 'Modal must list Profile Photo');
    assert.ok(modalListHtml.includes('Living Modality'), 'Modal must list Living Modality');
    assert.equal(modalListHtml.includes('>Name<'), false, 'Modal must NOT list Name since Name is filled');
    assert.equal(modalListHtml.includes('>Gender<'), false, 'Modal must NOT list Gender since Gender is filled');
    assert.equal(exported.getCardIndex(), 0, 'Card must NOT advance when blocked');

    // 2. Click CTA -> navigates to Profile edit, scrolls to first missing field (profBasicsPhotoUrl), highlights ONLY missing ones
    // 2. Click CTA -> navigates to Profile edit, scrolls to first missing field (profileAvatarTrigger), highlights ONLY missing ones
    scrolledTargets.length = 0;
    vm.runInContext(`closeIncompleteRegModal(); goToMissingInterestFields();`, ctx);

    assert.equal(scrolledTargets[0], 'profBasicsPhotoUrl', 'Should scroll to first missing field (Profile Photo)');
    assert.equal(scrolledTargets[0], 'profileAvatarTrigger', 'Should scroll to first missing field (Profile Photo)');
    assert.equal(elements.get('profBasicsName').classList.contains('is-field-error'), false, 'Filled Name must NOT be highlighted');
    assert.equal(elements.get('overviewRow_profGender').classList.contains('is-field-error'), false, 'Filled Gender must NOT be highlighted');
    assert.equal(elements.get('profBasicsPhotoUrl').classList.contains('is-field-error'), true, 'Missing Photo must be highlighted');
    assert.equal(elements.get('profileAvatarTrigger').classList.contains('is-field-error'), true, 'Missing Photo must be highlighted');
    assert.equal(elements.get('overviewRow_profModality').classList.contains('is-field-error'), true, 'Missing Modality must be highlighted');
    assert.equal(elements.get('interestErr_photo').textContent, 'Required');
    assert.equal(elements.get('interestErr_modality').textContent, 'Required');
    assert.equal(elements.get('interestErr_displayName').textContent, '');
    assert.equal(elements.get('interestErr_gender').textContent, '');

    // Verify Match listing and Chat also show "Complete your basic details to match and chat." while missing basics
    vm.runInContext(`openChatWithMatch({ matchedUserId: 'x', matchedUserDisplayName: 'Vikram Menon' })`, ctx);
    assert.equal(elements.get('incompleteRegModal').classList.contains('active'), true);
    assert.equal(elements.get('activeChatContainer').style.display, undefined);
    vm.runInContext(`closeIncompleteRegModal()`, ctx);

    // 3. Save Profile Photo & Living Modality WITHOUT refresh -> highlights clear and LIKE succeeds on return to Discover!
    elements.get('profBasicsPhotoUrl').value = 'https://example.com/photos/sneha-real.jpg';
    await exported.ensureAutoSaveForSection('prof-sec-basics').saveNow({ force: true });
    assert.equal(elements.get('profBasicsPhotoUrl').classList.contains('is-field-error'), false, 'Photo highlight clears after save');
    // 3. Upload Profile Photo & save Living Modality WITHOUT refresh -> highlights clear and LIKE succeeds on return to Discover!
    const sampleDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    await vm.runInContext(
      `handleProfilePhotoSelected({ target: { files: [{ name: 'sneha.png', type: 'image/png', dataUrl: ${JSON.stringify(sampleDataUrl)} }], value: 'x' } })`,
      ctx
    );
    assert.equal(elements.get('profileAvatarTrigger').classList.contains('is-field-error'), false, 'Photo highlight clears after upload');
    assert.equal(elements.get('overviewRow_profModality').classList.contains('is-field-error'), true, 'Modality remains highlighted until saved');

    await exported.pickSingleSelectionOption('profModality', 'MODALITY_2');
    assert.equal(elements.get('overviewRow_profModality').classList.contains('is-field-error'), false, 'Modality highlight clears after save');
    assert.deepEqual(Array.from(exported.getMissing()), []);

    // Seed cand -> actor mutual swipe so actor's LIKE creates a real match & conversation
    await fetch(`${baseUrl}/api/v1/discovery/swipe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${candAuth.session.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: actorAuth.session.user.id, action: 'LIKE' }),
    });

    // Return to Discover WITHOUT page reload -> Express Interest goes through normally!
    exported.navigateTab('discover');
    await vm.runInContext(`executeSwipeAction(document.getElementById('deck-card-0'), 'LIKE')`, ctx);
    await new Promise((r) => setTimeout(r, 240));

    assert.equal(elements.get('incompleteRegModal').classList.contains('active'), false, 'Modal must stay closed when eligible');
    assert.equal(exported.getCardIndex(), 1, 'Interest swipe succeeded and advanced deck without page refresh');

    // Verify Chat opens & sends cleanly after saving basic details without refresh (even with isOnboardingCompleted=false)
    assert.deepEqual(Array.from(getMissingBasicFields({ displayName: 'A', gender: 'FEMALE', modality: 'MODALITY_2', avatarUrl: 'https://example.com/a.jpg' })), []);
    const convsRes = await fetch(`${baseUrl}/api/v1/conversations`, {
      headers: { Authorization: `Bearer ${actorAuth.session.accessToken}` },
    });
    const convsData = await convsRes.json();
    const realConv = (convsData.conversations || [])[0];
    assert.ok(realConv && realConv.id, 'Real conversation created from mutual match');
    await vm.runInContext(`openChatWithMatch(${JSON.stringify(realConv)})`, ctx);
    assert.equal(elements.get('activeChatContainer').style.display, 'flex', 'Chat must open once 4 basic fields are filled without refresh');
    elements.get('chatInputBox').value = 'Hey Vikram!';
    await vm.runInContext(`sendChatMessage()`, ctx);
    assert.equal(elements.get('incompleteRegModal').classList.contains('active'), false);
    assert.equal(elements.get('chatInputBox').value, '', 'Chat message input cleared after send');
  });

  it('4. Match profile and chat room CSS/markup use flat cards, zero internal divider lines, icon-based chat actions (no call buttons), and dark mode tokens', () => {
    const html = renderClientAppHtml();
    assert.ok(html.includes('.match-hero-card'), 'Flat hero card class present');
    assert.ok(html.includes('box-shadow: none;'), 'Flat cards use no box-shadow');
    assert.equal(html.includes('aria-label="Voice call"'), false, 'Voice call button removed from chat header');
    assert.equal(html.includes('aria-label="Video call"'), false, 'Video call button removed from chat header');
    assert.ok(html.includes('aria-label="More options"') && html.includes('aria-label="Back to matches"'), 'Chat header uses icon-based action buttons');
    assert.ok(html.includes(':root[data-theme="dark"]'), 'Dark mode token overrides supported');
    assert.ok(html.includes('Complete your basic details to match and chat.'), 'Short unified gating prompt copy present');
    assert.equal(html.includes('← Back to Matches'), false, 'Verbose back text button replaced by icon button');
  });
});
