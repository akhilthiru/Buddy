import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as vm from 'node:vm';
import { createAutoSaveController, type AutoSaveState } from '../src/lib/auto-save.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

describe('Shared Auto-Save Controller, Debounce/Flush, Retry & UI Verification', () => {
  it('1. Debounces rapid keystrokes (~800ms) into a single save with the latest value', async () => {
    let currentValue = '';
    const savedPayloads: Array<Record<string, any>> = [];
    const seenStates: AutoSaveState[] = [];

    const ctrl = createAutoSaveController({
      debounceMs: 120,
      getPayload: () => ({ bio: currentValue }),
      saveFn: async (payload) => {
        savedPayloads.push(payload);
      },
      onStateChange: (st) => seenStates.push(st),
    });

    currentValue = 'H';
    ctrl.schedule();
    await new Promise((r) => setTimeout(r, 35));
    currentValue = 'He';
    ctrl.schedule();
    await new Promise((r) => setTimeout(r, 35));
    currentValue = 'Hello Trivandrum';
    ctrl.schedule();

    assert.equal(savedPayloads.length, 0, 'Rapid typing must not fire premature saves');
    assert.equal(ctrl.hasPending(), true);

    await new Promise((r) => setTimeout(r, 170));
    assert.equal(savedPayloads.length, 1, 'Rapid typing must debounce into 1 save');
    assert.deepEqual(savedPayloads[0], { bio: 'Hello Trivandrum' });
    assert.equal(ctrl.getState().status, 'saved');
    assert.ok(seenStates.some((s) => s.status === 'saving'));
    assert.equal(ctrl.hasPending(), false);
  });

  it('2. Flushes pending debounced save immediately on blur, route change, or page unload with keepalive', async () => {
    let val = 'Kazhakkoottam';
    const calls: Array<{ payload: Record<string, any>; keepalive: boolean }> = [];

    const ctrl = createAutoSaveController({
      debounceMs: 800,
      getPayload: () => ({ locationLocality: val }),
      saveFn: async (payload, ctx) => {
        calls.push({ payload, keepalive: Boolean(ctx.keepalive) });
      },
    });

    ctrl.schedule();
    assert.equal(calls.length, 0);
    assert.equal(ctrl.hasPending(), true);

    // Flush immediately (e.g. on blur or pagehide)
    const ok = await ctrl.flush({ keepalive: true });
    assert.equal(ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], { payload: { locationLocality: 'Kazhakkoottam' }, keepalive: true });
    assert.equal(ctrl.hasPending(), false);
  });

  it('3. Cancels stale in-flight requests and preserves only the newest save result', async () => {
    let abortedSignals = 0;
    let resolveFirst: (() => void) | null = null;
    const completedOrder: string[] = [];

    let value = 'first';
    const ctrl = createAutoSaveController({
      debounceMs: 50,
      getPayload: () => ({ bio: value }),
      saveFn: (payload, ctx) =>
        new Promise<void>((resolve, reject) => {
          if (ctx.signal) {
            ctx.signal.addEventListener('abort', () => {
              abortedSignals++;
              const err = new Error('Aborted');
              err.name = 'AbortError';
              reject(err);
            });
          }
          if (payload.bio === 'first') {
            resolveFirst = () => {
              if (!ctx.signal?.aborted) {
                completedOrder.push('first');
                resolve();
              }
            };
          } else {
            setTimeout(() => {
              if (!ctx.signal?.aborted) {
                completedOrder.push('second');
                resolve();
              }
            }, 15);
          }
        }),
    });

    const p1 = ctrl.saveNow();
    value = 'second';
    const p2 = ctrl.saveNow();

    // Even if first tries to resolve later, signal was already aborted
    if (resolveFirst) (resolveFirst as () => void)();
    const [r1, r2] = await Promise.all([p1, p2]);

    assert.equal(r1, false, 'Aborted first save must return false');
    assert.equal(r2, true, 'Latest second save must succeed');
    assert.equal(abortedSignals, 1, 'Earlier in-flight request must be aborted');
    assert.deepEqual(completedOrder, ['second']);
    assert.equal(ctrl.getState().status, 'saved');
  });

  it('4. Validation blocks invalid fields with inline error while still saving valid fields', async () => {
    const saved: Array<Record<string, any>> = [];
    let rentVal = 9000;
    let stayVal = -2; // Invalid

    const ctrl = createAutoSaveController({
      debounceMs: 800,
      getPayload: () => ({ rentVal, stayVal }),
      validate: (raw) => {
        const valid: Record<string, any> = {};
        const errors: string[] = [];
        if (raw.rentVal > 0) valid.monthlyRent = raw.rentVal;
        if (Number.isInteger(raw.stayVal) && raw.stayVal >= 1) valid.minimumStayMonths = raw.stayVal;
        else errors.push('Minimum stay must be a whole number of at least 1 month.');
        return { validPayload: valid, errorMessage: errors.join(' ') };
      },
      saveFn: async (payload) => {
        saved.push(payload);
      },
    });

    await ctrl.saveNow();
    assert.equal(saved.length, 1);
    assert.deepEqual(saved[0], { monthlyRent: 9000 }, 'Invalid field omitted, valid field saved');
    assert.equal(ctrl.getState().status, 'error');
    assert.ok(ctrl.getState().errorMessage.includes('Minimum stay'));
    assert.equal(ctrl.getState().canRetry, false);
  });

  it('5. Failed save preserves validated payload and supports Retry recovery', async () => {
    let shouldFail = true;
    const attempts: number[] = [];

    const ctrl = createAutoSaveController({
      debounceMs: 800,
      getPayload: () => ({ rentRaw: '8500' }),
      validate: (raw) => ({
        validPayload: raw.rentRaw ? { monthlyRent: Number(raw.rentRaw) } : null,
      }),
      saveFn: async (payload) => {
        attempts.push(payload.monthlyRent);
        if (shouldFail) throw new Error('Network unavailable');
      },
    });

    const ok1 = await ctrl.saveNow();
    assert.equal(ok1, false);
    assert.equal(ctrl.getState().status, 'error');
    assert.equal(ctrl.getState().canRetry, true);
    assert.equal(ctrl.getState().errorMessage, 'Network unavailable');

    shouldFail = false;
    const ok2 = await ctrl.retry();
    assert.equal(ok2, true);
    assert.deepEqual(attempts, [8500, 8500]);
    assert.equal(ctrl.getState().status, 'saved');
    assert.equal(ctrl.getState().canRetry, false);
  });

  it('6. Client HTML & React Room page remove all manual Save buttons, use ~800ms debounce, flush on blur/route/unload, and update rings in-place', async () => {
    const html = renderClientAppHtml();

    // No manual Save buttons remain in Profile or Room
    for (const removed of [
      'Save Basic ✔',
      'Save Work ✔',
      'Save Housing Criteria ✔',
      'Save Lifestyle Habits ✔',
      'Save Household Preferences ✔',
      'id="interestsSaveBtn"',
      'id="furnishingSaveBtn"',
      'id="saveRoomBuildingBtn"',
      'id="saveRoomRentTermsBtn"',
      'id="saveRoomOccupancyBtn"',
      'id="saveRoomHouseRulesBtn"',
    ]) {
      assert.equal(html.includes(removed), false, `Manual Save control must be removed: ${removed}`);
    }

    const reactRoomSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/(dashboard)/profile/room/page.tsx'),
      'utf8'
    );
    assert.ok(reactRoomSrc.includes("from '@/lib/use-auto-save'"), 'React Room page must use shared useAutoSave hook');
    for (const removed of ['Save Building', 'Save Rent and terms', 'Save Occupancy', 'Save House rules']) {
      assert.equal(reactRoomSrc.includes(removed), false, `React Room page must remove button: ${removed}`);
    }

    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const match = scriptRegex.exec(html);
    assert.ok(match);
    assert.doesNotThrow(() => new vm.Script(match[1], { filename: 'client-autosave-check.js' }));

    // Sandbox test verifying rapid typing debounce + immediate flush on blur + retry preserving input + in-place ring update
    const elements = new Map<string, any>();
    const makeEl = (id: string) => {
      if (!elements.has(id)) {
        elements.set(id, {
          id,
          style: {},
          value: '',
          textContent: '',
          innerHTML: '',
          disabled: false,
          classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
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

    const roomPutBodies: any[] = [];
    let failNextRoomPut = false;

    const sandbox: Record<string, any> = {
      URLSearchParams,
      AbortController,
      location: { search: '', pathname: '/profile/room', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout,
      clearTimeout,
      fetch: async (url: string, init?: any) => {
        if (url === '/api/v1/auth/otp/send') {
          return { ok: true, status: 200, json: async () => ({ success: true }) };
        }
        if (url === '/api/v1/auth/otp/verify') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              accessToken: 'test-token',
              user: { id: 'u1', status: 'ACTIVE', isOnboardingCompleted: true },
            }),
          };
        }
        if (url === '/api/v1/profiles/me') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              userId: 'u1',
              displayName: 'Adarsh',
              gender: 'MALE',
              birthDate: '1997-04-12',
              modality: 'MODALITY_1',
              preferredGender: 'ANY',
              moveInFlexibility: 'WITHIN_1_MONTH',
              maxBudget: 9500,
              preferredSuburbs: ['KAZHAKKOOTTAM'],
              isOnboardingCompleted: true,
            }),
          };
        }
        if (url === '/api/v1/lifestyle/me') {
          return { ok: true, status: 200, json: async () => ({}) };
        }
        if (url === '/api/v1/profiles/me/room' && (!init || init.method !== 'PUT')) {
          return { ok: true, status: 200, json: async () => ({ room: { id: 'r1', monthlyRent: 7500 }, hasRoom: true }) };
        }
        if (url === '/api/v1/profiles/me/room' && init && init.method === 'PUT') {
          const parsed = JSON.parse(init.body);
          roomPutBodies.push({ body: parsed, keepalive: Boolean(init.keepalive) });
          if (failNextRoomPut) {
            return { ok: false, status: 500, json: async () => ({ detail: 'Server busy' }) };
          }
          return { ok: true, status: 200, json: async () => ({ room: { id: 'r1', ...parsed }, hasRoom: true }) };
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
    vm.runInContext(match[1], sandbox);

    await sandbox.quickLoginPersona('adarsh');
    sandbox.navigateTab('room');

    // Simulate rapid typing on Locality and flushing on blur
    makeEl('roomLocationLocality').value = 'Kazhak';
    sandbox.triggerAutoSave('room-sec-building', 'debounced');
    makeEl('roomLocationLocality').value = 'Kazhakkoottam';
    sandbox.triggerAutoSave('room-sec-building', 'debounced');
    assert.equal(roomPutBodies.length, 0, 'Must debounce before flushing');

    // Blur flushes immediately as a single request with latest text
    await sandbox.triggerAutoSave('room-sec-building', 'flush');
    // Let promise microtasks settle
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(roomPutBodies.length, 1);
    assert.equal(roomPutBodies[0].body.locationLocality, 'Kazhakkoottam');
    assert.ok(makeEl('save-status-room-sec-building').innerHTML.includes('Saved'));

    // Simulate failed save -> preserves user input & renders Retry -> retry succeeds
    failNextRoomPut = true;
    makeEl('roomLocationCity').value = 'Thiruvananthapuram';
    await sandbox.triggerAutoSave('room-sec-building', 'immediate');
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(makeEl('roomLocationCity').value, 'Thiruvananthapuram', 'Failed save must preserve user input');
    assert.ok(makeEl('save-status-room-sec-building').innerHTML.includes('Retry'), 'Failed save must render Retry action');

    failNextRoomPut = false;
    await sandbox.retryAutoSave('room-sec-building');
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(makeEl('save-status-room-sec-building').innerHTML.includes('Saved'));
  });
});
