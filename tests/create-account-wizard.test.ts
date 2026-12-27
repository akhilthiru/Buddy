import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';
import { UsersService } from '../src/modules/users/users.service.ts';
import { db } from '../src/database/in-memory-db.ts';

function createSandbox() {
  const html = renderClientAppHtml();
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
  const match = scriptRegex.exec(html);
  assert.ok(match, 'Main client script block must exist');

  const storage = new Map<string, string>();
  const classLists = new Map<string, Set<string>>();
  const elements = new Map<string, any>();

  const makeClassList = (key: string) => {
    if (!classLists.has(key)) classLists.set(key, new Set());
    const set = classLists.get(key)!;
    return {
      add: (...cls: string[]) => cls.forEach((c) => set.add(c)),
      remove: (...cls: string[]) => cls.forEach((c) => set.delete(c)),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (set.has(c)) set.delete(c);
          else set.add(c);
        } else if (force) {
          set.add(c);
        } else {
          set.delete(c);
        }
      },
      contains: (c: string) => set.has(c),
    };
  };

  const makeEl = (id: string) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        style: {},
        value: '',
        textContent: '',
        innerHTML: '',
        disabled: false,
        classList: makeClassList(id),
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

  // Pre-register key elements queried by view-panel / wizard / login
  const viewIds = [
    'view-registration',
    'view-discover',
    'view-chats',
    'view-room',
    'view-profile',
    'view-profile-completion',
    'view-preferences',
  ];
  for (const id of viewIds) makeEl(id);

  // Stateful mock backend for OTP & profiles
  let profileOnBackend: any = null;
  let lastPutProfilePayload: any = null;
  let currentOtpVerifiedCount = 0;

  const fetchMock = async (url: string, init?: any) => {
    const method = (init?.method || 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(init.body) : {};

    if (url === '/api/v1/auth/otp/send' && method === 'POST') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, message: 'OTP sent', expiresInSeconds: 300 }),
      };
    }

    if (url === '/api/v1/auth/otp/verify' && method === 'POST') {
      currentOtpVerifiedCount++;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          accessToken: 'jwt-test-token-' + currentOtpVerifiedCount,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: {
            id: 'usr_new_99999',
            status: 'ACTIVE',
            isOnboardingCompleted: profileOnBackend ? Boolean(profileOnBackend.isOnboardingCompleted) : false,
          },
        }),
      };
    }

    if (url === '/api/v1/auth/logout' && method === 'POST') {
      return { ok: true, status: 204, json: async () => ({}) };
    }

    if (url === '/api/v1/profiles/me' && method === 'GET') {
      if (!profileOnBackend) {
        return {
          ok: false,
          status: 404,
          json: async () => ({ title: 'Not Found', detail: 'Profile not found' }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => profileOnBackend,
      };
    }

    if (url === '/api/v1/profiles/me' && method === 'PUT') {
      lastPutProfilePayload = body;
      profileOnBackend = {
        id: 'prof_99999',
        userId: 'usr_new_99999',
        ...body,
        photos: [],
      };
      return {
        ok: true,
        status: 200,
        json: async () => profileOnBackend,
      };
    }

    if (url.startsWith('/api/v1/discovery/feed')) {
      return { ok: true, status: 200, json: async () => ({ cards: [] }) };
    }
    if (url.startsWith('/api/v1/conversations')) {
      return { ok: true, status: 200, json: async () => ({ conversations: [] }) };
    }
    if (url.startsWith('/api/v1/safety/blocks')) {
      return { ok: true, status: 200, json: async () => ({ blocks: [] }) };
    }
    if (url.startsWith('/api/v1/lifestyle/me')) {
      return { ok: false, status: 404, json: async () => ({}) };
    }
    if (url.startsWith('/api/v1/preferences/me')) {
      return { ok: false, status: 404, json: async () => ({}) };
    }

    return { ok: true, status: 200, json: async () => ({}) };
  };

  const sandbox: Record<string, any> = {
    URLSearchParams,
    location: { search: '', pathname: '/', origin: 'http://localhost' },
    history: { pushState: () => {}, replaceState: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: fetchMock,
    alert: () => {},
  };
  sandbox.window = sandbox;
  sandbox.localStorage = {
    getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
    setItem: (k: string, v: string) => storage.set(k, String(v)),
    removeItem: (k: string) => storage.delete(k),
  };
  sandbox.document = {
    title: '',
    body: makeEl('__body__'),
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: (id: string) => makeEl(id),
    querySelectorAll: (selector: string) => {
      if (selector === '.view-panel') {
        return viewIds.map((id) => makeEl(id));
      }
      return [];
    },
    querySelector: () => null,
    createElement: (tag: string) => makeEl(`__created_${tag}__`),
  };

  vm.createContext(sandbox);
  vm.runInContext(match[1], sandbox);

  return {
    sandbox,
    storage,
    makeEl,
    setBackendProfile: (prof: any) => {
      profileOnBackend = prof;
    },
    getLastPutProfilePayload: () => lastPutProfilePayload,
    reinitialize: () => {
      // Simulate a fresh page reload keeping only persistent localStorage & backend state
      const savedStorage = new Map(storage);
      const fresh = createSandboxFromStorage(savedStorage, () => profileOnBackend, (p) => {
        profileOnBackend = p;
      }, (payload) => {
        lastPutProfilePayload = payload;
      });
      return fresh;
    },
  };
}

function createSandboxFromStorage(
  storage: Map<string, string>,
  getBackendProfile: () => any,
  setBackendProfile: (p: any) => void,
  setLastPut: (p: any) => void
) {
  const html = renderClientAppHtml();
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
  const match = scriptRegex.exec(html)!;
  const classLists = new Map<string, Set<string>>();
  const elements = new Map<string, any>();

  const makeClassList = (key: string) => {
    if (!classLists.has(key)) classLists.set(key, new Set());
    const set = classLists.get(key)!;
    return {
      add: (...cls: string[]) => cls.forEach((c) => set.add(c)),
      remove: (...cls: string[]) => cls.forEach((c) => set.delete(c)),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (set.has(c)) set.delete(c);
          else set.add(c);
        } else if (force) set.add(c);
        else set.delete(c);
      },
      contains: (c: string) => set.has(c),
    };
  };

  const makeEl = (id: string) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        style: {},
        value: '',
        textContent: '',
        innerHTML: '',
        disabled: false,
        classList: makeClassList(id),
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

  const viewIds = [
    'view-registration',
    'view-discover',
    'view-chats',
    'view-room',
    'view-profile',
    'view-profile-completion',
    'view-preferences',
  ];
  for (const id of viewIds) makeEl(id);

  const sandbox: Record<string, any> = {
    URLSearchParams,
    location: { search: '', pathname: '/', origin: 'http://localhost' },
    history: { pushState: () => {}, replaceState: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    alert: () => {},
    fetch: async (url: string, init?: any) => {
      const method = (init?.method || 'GET').toUpperCase();
      const body = init?.body ? JSON.parse(init.body) : {};
      if (url === '/api/v1/auth/otp/send') {
        return { ok: true, status: 200, json: async () => ({ success: true }) };
      }
      if (url === '/api/v1/auth/otp/verify') {
        const prof = getBackendProfile();
        return {
          ok: true,
          status: 200,
          json: async () => ({
            accessToken: 'jwt-relogin',
            user: {
              id: 'usr_new_99999',
              status: 'ACTIVE',
              isOnboardingCompleted: prof ? Boolean(prof.isOnboardingCompleted) : false,
            },
          }),
        };
      }
      if (url === '/api/v1/profiles/me' && method === 'GET') {
        const prof = getBackendProfile();
        if (!prof) return { ok: false, status: 404, json: async () => ({ title: 'Not Found' }) };
        return { ok: true, status: 200, json: async () => prof };
      }
      if (url === '/api/v1/profiles/me' && method === 'PUT') {
        setLastPut(body);
        const nextProf = { id: 'prof_99999', userId: 'usr_new_99999', ...body, photos: [] };
        setBackendProfile(nextProf);
        return { ok: true, status: 200, json: async () => nextProf };
      }
      if (url.startsWith('/api/v1/discovery/feed')) return { ok: true, status: 200, json: async () => ({ cards: [] }) };
      if (url.startsWith('/api/v1/conversations')) return { ok: true, status: 200, json: async () => ({ conversations: [] }) };
      if (url.startsWith('/api/v1/safety/blocks')) return { ok: true, status: 200, json: async () => ({ blocks: [] }) };
      return { ok: false, status: 404, json: async () => ({}) };
    },
  };
  sandbox.window = sandbox;
  sandbox.localStorage = {
    getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
    setItem: (k: string, v: string) => storage.set(k, String(v)),
    removeItem: (k: string) => storage.delete(k),
  };
  sandbox.document = {
    title: '',
    body: makeEl('__body__'),
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: (id: string) => makeEl(id),
    querySelectorAll: (selector: string) => (selector === '.view-panel' ? viewIds.map((id) => makeEl(id)) : []),
    querySelector: () => null,
    createElement: (tag: string) => makeEl(`__created_${tag}__`),
  };

  vm.createContext(sandbox);
  vm.runInContext(match[1], sandbox);
  return { sandbox, makeEl, storage };
}

describe('Create-Account & Registration Wizard Flow', () => {
  beforeEach(() => {
    db.users.delete('test-wizard-dismiss-user');
    db.userProfiles.delete('test-wizard-dismiss-user');
  });

  it('UI markup replaces Edit Direct Below with I\'ll do this later and includes exit X icon in wizard', () => {
    const html = renderClientAppHtml();

    assert.equal(html.includes('Edit Direct Below'), false, 'Old "Edit Direct Below" label must be removed');
    assert.equal(html.includes('tabModeSignIn'), false, 'Separate Sign In tab must be removed');
    assert.equal(html.includes('tabModeRegister'), false, 'Separate Create Account tab must be removed');
    assert.equal(html.includes('login-toggle-tabs'), false, 'Login toggle tabs container must be removed');
    assert.equal(html.includes('setAuthMode'), false, 'setAuthMode helper must be removed');
    assert.equal(html.includes('id="loginTitle"'), false, 'Welcome heading must be removed from Sign in screen');
    assert.equal(html.includes('id="loginDesc"'), false, 'Description text must be removed from Sign in screen');
    assert.equal(html.includes('Mobile Phone Number'), false, 'Mobile Phone Number label must be removed');
    assert.ok(
      html.includes('id="loginPhoneInput" placeholder="Phone number" aria-label="Phone number"'),
      'Phone input must have placeholder="Phone number" and aria-label="Phone number"'
    );
    assert.ok(html.includes('.profile-view-wrap.auth-center-wrap'), 'Sign-in screen must include flex centering wrapper');
    assert.ok(html.includes('100dvh'), 'Sign-in screen must use 100dvh min-height for mobile keyboard safety');
    assert.ok(html.includes('id="wizardExitBtn"'), 'Wizard must contain exit (X) icon button');
    assert.ok(html.includes('onclick="cancelOnboarding()"'), 'Wizard exit button must call cancelOnboarding()');
    assert.ok(html.includes('id="wizardDoLaterBtn"'), 'Wizard must contain "I\'ll do this later" button');
    assert.ok(html.includes('onclick="dismissRegistrationWizard()"'), 'Wizard later button must call dismissRegistrationWizard()');
    assert.ok(html.includes("I'll do this later"), 'Wizard must display "I\'ll do this later" label');
    assert.ok(html.includes("I&apos;ll do this later"), 'Profile banner must display "I\'ll do this later" label');
  });

  it('Backend UsersService persists registrationWizardDismissed flag on user profile', () => {
    const userId = 'test-wizard-dismiss-user';
    db.users.set(userId, {
      id: userId,
      phoneHash: 'hash_wizard',
      phoneEncrypted: Buffer.from('phone'),
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = UsersService.updateProfile(userId, {
      displayName: 'New Member',
      gender: 'MALE',
      birthDate: '1999-05-10',
      occupation: 'Engineer',
      modality: 'MODALITY_4',
      preferredGender: 'ANY',
      minBudget: 5000,
      maxBudget: 9000,
      moveInFlexibility: 'WITHIN_1_MONTH',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: false,
      registrationWizardDismissed: true,
    });

    assert.equal(created.isOnboardingCompleted, false);
    assert.equal(created.registrationWizardDismissed, true);

    const fetched = UsersService.getProfile(userId);
    assert.equal(fetched.registrationWizardDismissed, true);
  });

  it('OTP success opens wizard, X closes it temporarily, and "I\'ll do this later" persists across refresh & re-login', async () => {
    const ctx = createSandbox();
    const { sandbox, makeEl } = ctx;

    // 1. Send OTP then Verify OTP in Create Account flow
    makeEl('loginPhoneInput').value = '+919876599999';
    await sandbox.handleLoginSubmit(); // Send OTP
    makeEl('loginOtpInput').value = '123456';
    await sandbox.handleLoginSubmit(); // Verify OTP

    // Wizard should open immediately after OTP verification
    assert.equal(makeEl('view-registration').classList.contains('active'), true, 'OTP success must open Registration wizard');
    assert.equal(makeEl('__body__').classList.contains('onboarding-mode'), true, 'onboarding-mode class must be active');

    // 2. Click X to close wizard (temporary close, NOT permanently dismissed)
    sandbox.cancelOnboarding();
    assert.equal(makeEl('view-registration').classList.contains('active'), false, 'X button must close Registration wizard');
    assert.equal(makeEl('__body__').classList.contains('onboarding-mode'), false, 'onboarding-mode must be removed');
    assert.equal(sandbox.isRegistrationWizardDismissed(), false, 'Clicking X must not permanently dismiss wizard');

    // Re-login after clicking X -> wizard should appear again
    await sandbox.handleLogout();
    makeEl('loginPhoneInput').value = '+919876599999';
    await sandbox.handleLoginSubmit();
    makeEl('loginOtpInput').value = '123456';
    await sandbox.handleLoginSubmit();
    assert.equal(makeEl('view-registration').classList.contains('active'), true, 'Wizard must reopen on login when only X was clicked');

    // 3. Click "I'll do this later" -> closes wizard & saves dismissed flag in persistent storage
    await sandbox.dismissRegistrationWizard();
    assert.equal(makeEl('view-registration').classList.contains('active'), false, '"I\'ll do this later" must close wizard');
    assert.equal(makeEl('__body__').classList.contains('onboarding-mode'), false);
    assert.equal(sandbox.isRegistrationWizardDismissed(), true, 'Dismissed flag must be saved');

    // 4. Simulate page refresh -> user remains logged in and wizard stays hidden
    const reloaded = ctx.reinitialize();
    await reloaded.sandbox.init();
    assert.equal(reloaded.makeEl('view-registration').classList.contains('active'), false, 'Wizard must stay hidden after refresh');
    assert.equal(reloaded.sandbox.isRegistrationWizardDismissed(), true, 'Dismissed flag must survive page refresh');
    const restoredUser = vm.runInContext('currentUser', reloaded.sandbox);
    assert.ok(restoredUser, 'Logged-in session must survive page refresh even without backend profile');

    // 5. Simulate logout and re-login -> wizard stays hidden
    await reloaded.sandbox.handleLogout();
    reloaded.makeEl('loginPhoneInput').value = '+919876599999';
    await reloaded.sandbox.handleLoginSubmit();
    reloaded.makeEl('loginOtpInput').value = '123456';
    await reloaded.sandbox.handleLoginSubmit();

    assert.equal(reloaded.makeEl('view-registration').classList.contains('active'), false, 'Wizard must stay hidden after re-login');
    assert.equal(reloaded.makeEl('view-discover').classList.contains('active'), true, 'Re-login after dismissal must land on Discover');
  });

  it('"I\'ll do this later" saves registrationWizardDismissed to backend user profile when one exists', async () => {
    const ctx = createSandbox();
    const { sandbox, makeEl } = ctx;

    ctx.setBackendProfile({
      id: 'prof_99999',
      userId: 'usr_new_99999',
      displayName: 'Kiran Kumar',
      gender: 'MALE',
      preferredGender: 'ANY',
      birthDate: '1999-01-01',
      occupation: 'Engineer',
      modality: 'MODALITY_2',
      minBudget: 4000,
      maxBudget: 9000,
      moveInFlexibility: 'WITHIN_1_MONTH',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: false,
      registrationWizardDismissed: false,
      photos: [],
    });

    makeEl('loginPhoneInput').value = '+919876599999';
    await sandbox.handleLoginSubmit();
    makeEl('loginOtpInput').value = '123456';
    await sandbox.handleLoginSubmit();

    assert.equal(makeEl('view-registration').classList.contains('active'), true);

    await sandbox.dismissRegistrationWizard();
    const putPayload = ctx.getLastPutProfilePayload();
    assert.ok(putPayload, 'Must PUT /api/v1/profiles/me when profile exists');
    assert.equal(putPayload.registrationWizardDismissed, true, 'Backend profile must save registrationWizardDismissed: true');
    assert.equal(putPayload.isOnboardingCompleted, false, 'isOnboardingCompleted must stay false');
  });

  it('Registered user navigates directly to Home (Discover) after OTP verification', async () => {
    const ctx = createSandbox();
    const { sandbox, makeEl } = ctx;

    ctx.setBackendProfile({
      id: 'prof_adarsh_001',
      userId: 'usr_new_99999',
      displayName: 'Adarsh Nair',
      gender: 'MALE',
      preferredGender: 'MALE',
      birthDate: '1999-04-12',
      occupation: 'Senior Backend Engineer',
      modality: 'MODALITY_1',
      minBudget: 7000,
      maxBudget: 9000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      isOnboardingCompleted: true,
      photos: [],
    });

    makeEl('loginPhoneInput').value = '+919876543211';
    await sandbox.handleLoginSubmit();
    makeEl('loginOtpInput').value = '123456';
    await sandbox.handleLoginSubmit();

    assert.equal(makeEl('view-discover').classList.contains('active'), true, 'Registered user must land on Home (Discover)');
    assert.equal(makeEl('view-registration').classList.contains('active'), false, 'Registered user must not see Registration wizard');
  });
});
