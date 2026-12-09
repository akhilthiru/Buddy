import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as vm from 'node:vm';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

function extractClientScript(html: string): string {
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
  const match = scriptRegex.exec(html);
  assert.ok(match && match[1], 'Client app script block must exist');
  return match[1];
}

function createDomSandbox(html: string) {
  const script = extractClientScript(html);
  const elements = new Map<string, any>();
  const docListeners = new Map<string, Array<(e: any) => void>>();

  const makeEl = (id: string) => {
    if (!elements.has(id)) {
      const attrs = new Map<string, string>();
      const classes = new Set<string>();
      const children: any[] = [];
      let _innerHTML = '';
      elements.set(id, {
        id,
        style: {
          setProperty: () => {},
        },
        value: '',
        textContent: '',
        get innerHTML() {
          return _innerHTML;
        },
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
    setTimeout: (fn: any) => {
      if (typeof fn === 'function') fn();
      return 0;
    },
    clearTimeout: () => {},
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ cards: [], matches: [] }) }),
    alert: () => {},
    confirm: () => true,
    document: {
      title: '',
      body: makeEl('body'),
      addEventListener: (type: string, fn: (e: any) => void) => {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type)!.push(fn);
      },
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
  vm.runInContext(script, sandbox);

  return { sandbox, docListeners, makeEl };
}

describe('Match UI Refactor: Tokens, InfoCard/PropertyRow, Modality & Verified Cleanup, Tooltips', () => {
  it('1. Defines light & dark background/card theme tokens and removes Verified Pro dead code/styles', () => {
    const html = renderClientAppHtml();
    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'public/tokens.css'), 'utf8');

    // Theme tokens
    assert.ok(html.includes('--bg: #F4F5F7;'), 'Page background token #F4F5F7 defined in client app');
    assert.ok(html.includes('--card-bg: #FFFFFF;'), 'Card background token defined');
    assert.ok(html.includes('--card-border: rgba(15, 23, 42, 0.06);'), 'Light subtle card border token defined');
    assert.ok(html.includes('--card-divider: rgba(15, 23, 42, 0.06);'), 'Subtle divider token defined');
    assert.ok(html.includes('--card-shadow:'), 'Card shadow token defined');
    assert.ok(html.includes(':root[data-theme="dark"]'), 'Dark mode theme overrides present');
    assert.ok(tokensCss.includes('--bg: #F4F5F7;'), 'tokens.css defines off-white background token');
    assert.ok(tokensCss.includes('--card-shadow:'), 'tokens.css defines card shadow token');

    // Removals
    assert.equal(html.includes('Verified Pro'), false, 'Verified Pro text must be completely removed');
    assert.equal(html.includes('Verified Student'), false, 'Verified Student pill text must be removed');
    assert.equal(html.includes('match-verify-pill'), false, 'Dead .match-verify-pill CSS/markup must be removed');
  });

  it('2. Renders shared HeroPhotoCard overlay and icon-only IconProperty groups without visible labels', () => {
    const html = renderClientAppHtml();
    const { sandbox } = createDomSandbox(html);

    const cand = {
      userId: 'u-match-1',
      displayName: 'Ananya Menon',
      age: 25,
      gender: 'FEMALE',
      occupation: 'UX Designer',
      collegeOrCompany: 'Technopark',
      bio: 'Calm, tidy designer looking for a peaceful flat.',
      modality: 'MODALITY_1',
      preferredGender: 'FEMALE',
      moveInFlexibility: 'WITHIN_15_DAYS',
      compatibilityScore: 91,
      verificationBadge: 'VERIFIED_PROFESSIONAL',
      photos: [
        { id: 'p1', photoUrl: 'https://example.com/p1.jpg', orderIndex: 0 },
        { id: 'p2', photoUrl: 'https://example.com/p2.jpg', orderIndex: 1 },
      ],
      preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM'],
      distanceKm: 2.4,
      interests: ['coffee', 'badminton'],
      causes: ['Sustainability'],
      languages: ['English', 'Malayalam'],
      prompts: [{ question: 'Sunday morning routine', answer: 'Filter coffee and badminton.' }],
      budgetRange: { min: 7000, max: 11000 },
      roomListing: {
        id: 'room-1',
        roomAvailable: true,
        propertyType: 'APARTMENT',
        configuration: '2_BHK',
        locationLocality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
        monthlyRent: 9500,
        photos: [
          { id: 'rp1', photoUrl: 'https://example.com/rp1.jpg', orderIndex: 0 },
          { id: 'rp2', photoUrl: 'https://example.com/rp2.jpg', orderIndex: 1 },
        ],
      },
      lifestyle: {
        sleepPattern: 'EARLY_BIRD',
        cleanlinessLevel: 'METICULOUS',
        dietType: 'STRICT_VEGETARIAN',
        smokingHabit: 'NON_SMOKER_STRICT',
        alcoholHabit: 'RARELY',
        householdVibe: 'QUIET_SANCTUARY',
        guestFrequency: 'NO_GUESTS',
        billsHabit: 'SPLIT_EVERYTHING',
        sharingHabit: 'SHARE_AND_SPLIT',
        workMode: 'HYBRID',
      },
    };

    const rendered = vm.runInContext(
      `renderProfileCardContentHtml({ cand: ${JSON.stringify(cand)}, hasRoom: true, toggleFn: 'toggleDeckCardRoomView' })`,
      sandbox
    ) as string;

    // Shared HeroPhotoCard structure (same .match-hero-card.is-photo-hero / .card-photo-box / .card-gradient / overlays as room card)
    assert.ok(rendered.includes('match-hero-card is-photo-hero'), 'Uses shared hero photo card class');
    assert.ok(rendered.includes('class="card-photo-box"'), 'Reuses room card photo box');
    assert.ok(rendered.includes('class="card-gradient"'), 'Includes bottom gradient overlay for text legibility');
    assert.ok(rendered.includes('class="card-top-badges"'), 'Includes top overlay container');
    assert.ok(rendered.includes('91% match'), 'Top-left compatibility match badge rendered');
    assert.ok(rendered.includes('aria-label="View room"'), 'Top-right room toggle icon rendered');
    assert.ok(rendered.includes('class="card-info-overlay"'), 'Includes bottom-left overlay container');
    assert.ok(rendered.includes('Ananya Menon, 25'), 'Name and age rendered in bottom overlay');
    assert.ok(rendered.includes('verify-icon-btn'), 'Blue verified tick rendered');
    assert.ok(rendered.includes('match-hero-modality-overlay'), 'Modality badge rendered in bottom-left overlay');
    assert.equal(rendered.includes('Verified Pro'), false, 'No Verified Pro badge');
    assert.equal(rendered.includes('match-verify-pill'), false, 'No match-verify-pill');

    const modalityLabel = 'I have a room';
    const modalityOccurrences = rendered.split(modalityLabel).length - 1;
    assert.equal(modalityOccurrences, 1, 'Modality must appear strictly once (in hero overlay)');

    // Reusable InfoCard & inline ParamBadge layout (NO row dividers, NO visible text labels)
    assert.ok(rendered.includes('class="info-card"'), 'Uses reusable InfoCard markup');
    assert.ok(rendered.includes('class="param-badges-wrap"'), 'Uses wrapping inline badges container');
    assert.ok(rendered.includes('class="param-badge match-tip-trigger"'), 'Uses reusable ParamBadge button');
    assert.equal(rendered.includes('class="icon-prop-item"'), false, 'No row separation in profile parameters');
    assert.equal(rendered.includes('class="property-row-label"'), false, 'No visible text labels in profile parameters');

    // Values are visible inside inline badges; popovers show "<Label>: <shortDescription>"
    assert.ok(rendered.includes('>Lifestyle</h3>'), 'Lifestyle card heading present');
    assert.ok(rendered.includes('aria-label="Sleep: Early Bird"') && rendered.includes('>Early Bird</span>'));
    assert.ok(rendered.includes('>Sleep: Sleep by 10:30 PM, awake by 6:30 AM</span>'));
    assert.ok(rendered.includes('aria-label="Cleanliness: Meticulous"') && rendered.includes('>Meticulous</span>'));
    assert.ok(rendered.includes('>Cleanliness: Dishes washed immediately, spotless common spaces</span>'));
    assert.ok(rendered.includes('aria-label="Vibe: Quiet Sanctuary"') && rendered.includes('>Quiet Sanctuary</span>'));

    assert.ok(rendered.includes('>Living habits</h3>'), 'Living habits card heading present');
    assert.ok(rendered.includes('aria-label="Visitors: Rarely or Never"') && rendered.includes('>Rarely or Never</span>'));
    assert.ok(rendered.includes('aria-label="Sharing and splitting: Share and split"') && rendered.includes('>Share and split</span>'));
    assert.ok(rendered.includes('>Sharing and splitting: Sharing is fine, with costs split fairly</span>'));
    assert.ok(rendered.includes('aria-label="Bills: Split everything"') && rendered.includes('>Split everything</span>'));

    // Strip tooltip spans and verify badge parameter labels are not rendered as visible badge text
    const withoutTooltips = rendered.replace(/<span[^>]*role="tooltip"[^>]*>[\s\S]*?<\/span>/g, '');
    for (const hiddenLabel of ['Sleep', 'Cleanliness', 'Vibe', 'Visitors', 'Sharing and splitting', 'Bills']) {
      assert.equal(withoutTooltips.includes(`>${hiddenLabel}<`), false, `Label "${hiddenLabel}" must not be visibly rendered`);
    }

    // Work details merged inside About card below bio and above About badges (no separate Work and education card)
    assert.equal(rendered.includes('>Work and education</h3>'), false, 'Separate Work and education card must be removed');
    assert.ok(rendered.includes('>About</h3>'), 'About card heading present');
    assert.ok(rendered.includes('Calm, tidy designer looking for a peaceful flat.'), 'Bio inside About card');
    const bioIdx = rendered.indexOf('Calm, tidy designer looking for a peaceful flat.');
    const workIdx = rendered.indexOf('<span class="plain-kv-label">Occupation:</span>');
    const dietBadgeIdx = rendered.indexOf('data-param="food"');
    assert.ok(bioIdx !== -1 && workIdx > bioIdx && dietBadgeIdx > workIdx, 'About card order must be Bio -> Work/Education rows -> About badges');
    assert.ok(rendered.includes('class="plain-kv-row"'), 'Uses plain label: value rows');
    assert.ok(rendered.includes('<span class="plain-kv-label">Occupation:</span><span class="plain-kv-val">UX Designer</span>'));
    assert.ok(rendered.includes('<span class="plain-kv-label">Education / Company:</span><span class="plain-kv-val">Technopark</span>'));
    assert.ok(rendered.includes('<span class="plain-kv-label">Work mode:</span><span class="plain-kv-val">Hybrid</span>'));
    assert.equal(rendered.includes('data-param="occupation"'), false, 'Occupation must not be rendered as a ParamBadge');
    assert.equal(rendered.includes('data-param="workMode"'), false, 'Work mode must not be rendered as a ParamBadge');

    assert.ok(rendered.includes('>Preferences</h3>'), 'Preferences card heading present');
    assert.ok(rendered.includes('>Interests</h3>'), 'Interests card heading present');
    assert.ok(rendered.includes('>Causes</h3>'), 'Causes card heading present');
    assert.ok(rendered.includes('Sunday morning routine'), 'Prompts card rendered');

    // Room view: House rules pets, smoking/drinking, cooking, visitors rendered as ParamBadge with muted negative styles
    const roomHtml = vm.runInContext(
      `renderRoomCardContentHtml({ userId: 'cand-1', toggleFn: 'toggleDeckCardRoomView', stepPhotoFn: 'stepRoomPhoto', room: ${JSON.stringify({
        propertyType: 'APARTMENT',
        configuration: 'BHK_2',
        locality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
        monthlyRent: 9500,
        petsAllowed: false,
        substancePolicy: 'NOT_ALLOWED',
        cookingAllowed: true,
        visitorsPolicy: 'DAY_ONLY',
      })} })`,
      sandbox
    ) as string;
    assert.ok(roomHtml.includes('>House rules</h3>'), 'House rules card rendered');
    assert.ok(roomHtml.includes('class="param-badge match-tip-trigger is-muted" data-param="roomPetsAllowed"'), 'Negative pets badge uses muted style');
    assert.ok(roomHtml.includes('>No pets</span>'), 'No pets label rendered');
    assert.ok(roomHtml.includes('>Pets allowed: Pets are not allowed on the property</span>'), 'Pets tooltip sourced from PARAM_METADATA');
    assert.ok(roomHtml.includes('M10 5.172C10 3.782'), 'Dog icon rendered on pets badge');
    assert.ok(roomHtml.includes('class="param-badge match-tip-trigger is-muted" data-param="roomSubstancePolicy"'), 'Negative substance policy uses muted style');
    assert.ok(roomHtml.includes('>No smoking/drinking</span>'), 'No smoking/drinking label rendered');
    assert.ok(roomHtml.includes('class="param-badge match-tip-trigger" data-param="roomCookingAllowed"'), 'Positive cooking badge uses default style');
    assert.ok(roomHtml.includes('>Cooking allowed</span>'), 'Cooking allowed label rendered');
    assert.ok(roomHtml.includes('>Daytime visitors only</span>'), 'Visitors policy badge rendered');

    // CSS refinements: compact badge geometry + 44px touch pseudo-element + display:none closed tooltip + flex:0 0 auto badges + no dividers
    assert.ok(html.includes('.param-badge::after') && html.includes('min-height: 44px;'), 'Extended >=40px touch hit area on compact pills');
    assert.equal(html.includes('.property-row + .property-row'), false, 'No divider rules between property rows');
    assert.ok(html.includes('.match-tip-bubble {\n      display: none;') || html.includes('.match-tip-bubble {\r\n      display: none;'), 'Closed tooltips must use display: none so they do not widen scrollWidth');
    assert.ok(html.includes('scrollLeft = 0'), 'Tab navigation must reset scrollLeft');
  });

  it('3. ParamBadge popovers enforce single-open, flip/shift positioning, aria attributes, outside tap, and Escape', () => {
    const html = renderClientAppHtml();
    const { sandbox, docListeners } = createDomSandbox(html);

    const badgeHtml = vm.runInContext(
      `renderParamBadgeHtml({ parameter: 'cleanliness', option: 'METICULOUS' })`,
      sandbox
    ) as string;

    assert.ok(badgeHtml.includes('role="tooltip"'), 'Popover has role="tooltip"');
    assert.ok(badgeHtml.includes('aria-label="Cleanliness: Meticulous"'), 'Button has aria-label');
    assert.ok(badgeHtml.includes('aria-describedby="match-tip-'), 'Button has aria-describedby');
    assert.ok(badgeHtml.includes('aria-expanded="false"'), 'Button starts collapsed');
    assert.ok(badgeHtml.includes('<button type="button"'), 'Keyboard-accessible button element used');
    assert.ok(badgeHtml.includes('Cleanliness: Dishes washed immediately, spotless common spaces'), 'Popover sourced from central PARAM_METADATA');

    // Verify all PARAM_METADATA options have non-empty shortDescription
    const missingDescCount = vm.runInContext(`
      Object.entries(PARAM_METADATA).reduce((acc, [paramKey, meta]) => {
        if (meta.options) {
          for (const [optKey, optVal] of Object.entries(meta.options)) {
            if (!optVal.shortDescription || !optVal.shortDescription.trim()) acc.push(paramKey + '.' + optKey);
          }
        } else if (!meta.defaultDescription) {
          acc.push(paramKey);
        }
        return acc;
      }, []).length
    `, sandbox);
    assert.equal(missingDescCount, 0, 'Every parameter and option in PARAM_METADATA must have a description');

    // Simulate two ParamBadge popovers + flip-down positioning near top of viewport
    const createMockTip = (topVal: number) => {
      const classes = new Set<string>(['match-tip-wrap']);
      const btnAttrs = new Map<string, string>([['aria-expanded', 'false']]);
      const bubbleAttrs = new Map<string, string>([['aria-hidden', 'true']]);
      const tipVars = new Map<string, string>();
      const bubbleEl = {
        style: { setProperty: (k: string, v: string) => tipVars.set(k, v) },
        getBoundingClientRect: () => ({
          top: classes.has('is-flipped-down') ? 64 : topVal,
          bottom: classes.has('is-flipped-down') ? 110 : topVal + 40,
          left: -10,
          right: 220,
        }),
        setAttribute: (k: string, v: string) => bubbleAttrs.set(k, v),
      };
      const btnEl: any = {
        setAttribute: (k: string, v: string) => btnAttrs.set(k, v),
        closest: (sel: string) => (sel === '.match-tip-wrap' ? wrapEl : null),
      };
      const wrapEl: any = {
        closest: () => null,
        classList: {
          add: (c: string) => classes.add(c),
          remove: (c: string) => classes.delete(c),
          contains: (c: string) => classes.has(c),
        },
        querySelector: (sel: string) => {
          if (sel === '.match-tip-trigger') return btnEl;
          if (sel === '.match-tip-bubble') return bubbleEl;
          return null;
        },
      };
      return { classes, btnAttrs, bubbleAttrs, tipVars, btnEl, wrapEl };
    };

    const tip1 = createMockTip(-20); // near top edge -> should flip down and shift right
    const tip2 = createMockTip(200);

    sandbox.document.querySelectorAll = (sel: string) => {
      if (sel.includes('.match-tip-wrap.is-open')) {
        return [tip1.wrapEl, tip2.wrapEl].filter((w) =>
          w.classList.contains('is-open') ||
          w.classList.contains('is-hover-open') ||
          w.classList.contains('is-focus-open')
        );
      }
      return [];
    };

    // Tap 1 -> opens tip1, flips down, and shifts horizontally inside viewport
    sandbox.toggleMatchTooltip(tip1.btnEl, { stopPropagation: () => {} });
    assert.equal(tip1.classes.has('is-open'), true, '1st tap opens popover 1');
    assert.equal(tip1.classes.has('is-flipped-down'), true, 'Popover flips down when clipped above top');
    assert.equal(tip1.tipVars.get('--tip-shift'), '22px', 'Popover shifts horizontally to avoid left edge overflow');
    assert.equal(tip1.btnAttrs.get('aria-expanded'), 'true');
    assert.equal(tip1.bubbleAttrs.get('aria-hidden'), 'false');

    // Tap 2 -> opens tip2 AND closes tip1 (only one open at a time)
    sandbox.toggleMatchTooltip(tip2.btnEl, { stopPropagation: () => {} });
    assert.equal(tip1.classes.has('is-open'), false, 'Opening popover 2 closes popover 1');
    assert.equal(tip1.btnAttrs.get('aria-expanded'), 'false');
    assert.equal(tip2.classes.has('is-open'), true, 'Popover 2 is now open');
    assert.equal(tip2.btnAttrs.get('aria-expanded'), 'true');

    // Outside tap -> closes tip2
    const pointerHandlers = docListeners.get('pointerdown') || [];
    assert.ok(pointerHandlers.length > 0, 'Document pointerdown listener registered for outside tap');
    pointerHandlers.forEach((fn) => fn({ target: { closest: () => null } }));
    assert.equal(tip2.classes.has('is-open'), false, 'Outside tap dismisses popover 2');
    assert.equal(tip2.btnAttrs.get('aria-expanded'), 'false');

    // Re-open and test Escape dismissal
    sandbox.toggleMatchTooltip(tip1.btnEl, { stopPropagation: () => {} });
    assert.equal(tip1.classes.has('is-open'), true);
    const keyHandlers = docListeners.get('keydown') || [];
    assert.ok(keyHandlers.length > 0, 'Document keydown listener registered');
    keyHandlers.forEach((fn) => fn({ key: 'Escape' }));
    assert.equal(tip1.classes.has('is-open'), false, 'Escape key dismisses popover');
  });
});

