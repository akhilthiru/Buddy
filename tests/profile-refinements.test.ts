import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as vm from 'node:vm';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';
import { ScoringEngine } from '../src/modules/matching/scoring.engine.ts';
import { UsersService } from '../src/modules/users/users.service.ts';
import { db } from '../src/database/in-memory-db.ts';
import type { UserProfile, LifestyleVector, UserPreferences } from '../src/modules/matching/matching.types.ts';

describe('Profile Refinements & Bug Fixes Test Suite', () => {
  const html = renderClientAppHtml();

  test('TC-PROF-SYNTAX-01: Client HTML script block compiles with zero syntax errors', () => {
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    let match;
    let count = 0;
    while ((match = scriptRegex.exec(html)) !== null) {
      count++;
      assert.doesNotThrow(() => {
        new vm.Script(match[1], { filename: `client-app-script-${count}.js` });
      }, `Script block ${count} has syntax errors!`);
    }
    assert.ok(count > 0, 'At least one script block must be present');
  });

  test('TC-PROF-LABELS-01: Section headings, quick-jump pills, and buttons reflect new labels', () => {
    // 1. Basic heading
    assert.ok(html.includes('<span>🪪</span> <span>Basic</span>'), 'Basic heading must be present');
    assert.ok(!html.includes('<span>🪪</span> <span>Basic Information</span>'), 'Old Basic Information heading must not appear');

    // 2. Professional Life heading
    assert.ok(html.includes('<span>💼</span> <span>Professional Life</span>'), 'Professional Life heading must be present');
    assert.ok(!html.includes('<span>💼</span> <span>About & Professional Life</span>'), 'Old About & Professional Life heading must not appear');

    // 3. Auto-save status indicator near section title & no manual Save Work button
    assert.ok(html.includes('renderSaveStatusSpan(&apos;prof-sec-about&apos;)') || html.includes("renderSaveStatusSpan('prof-sec-about')"), 'Professional Life must show auto-save status');
    assert.ok(!html.includes('Save Work ✔'), 'Manual Save Work button must be removed');
    assert.ok(!html.includes('Save About & Work ✔'), 'Old Save About & Work button must not appear');

    // 4. Quick-jump pills
    assert.ok(html.includes('🪪 Basic</button>'), 'Quick jump pill must have Basic');
    assert.ok(html.includes('💼 Professional Life</button>'), 'Quick jump pill must have Professional Life');

    // 5. Completion breakdown section names
    assert.ok(html.includes("name: 'Basic'"), "Completion breakdown must use name: 'Basic'");
    assert.ok(html.includes("name: 'Professional Life'"), "Completion breakdown must use name: 'Professional Life'");
  });

  test('TC-PROF-MAP-01: Single Location search input, dropdown, and chip markup are present', () => {
    assert.ok(html.includes('id="profLocSearchInput"'), 'Map search input must be present');
    assert.ok(html.includes('id="locSuggestionsDropdown"'), 'Suggestions dropdown must be present');
    assert.ok(html.includes('id="locSearchSpinner"'), 'Search spinner must be present');
    assert.ok(html.includes('id="profSelectedLocationsChips"'), 'Selected location chip wrapper must be present');
    assert.ok(!html.includes('Preferred locations'), 'Legacy plural Preferred locations label must be removed');
    assert.ok(!html.includes('Preferred location'), 'Legacy Preferred location label must be removed');
  });

  test('TC-PROF-MAP-02: Local curated dataset contains verified coordinates across launch cities', () => {
    assert.ok(html.includes('LOCAL_MAP_LOCATIONS = ['), 'Curated dataset must be defined');
    assert.ok(html.includes("'Kazhakkoottam'"), 'Kazhakkoottam must be in curated dataset');
    assert.ok(html.includes("'Technopark'"), 'Technopark must be in curated dataset');
    assert.ok(html.includes("'Kariavattom'"), 'Kariavattom must be in curated dataset');
    assert.ok(html.includes("'Kowdiar'"), 'Kowdiar must be in curated dataset');
    assert.ok(html.includes("'Kakkanad'"), 'Kakkanad (Kochi) must be in curated dataset');
    assert.ok(html.includes("'Koramangala'"), 'Koramangala (Bengaluru) must be in curated dataset');
  });

  test('TC-PROF-LOGIC-01: Single-location migration, unresolvable flag, replacement, and removal logic in script', () => {
    // Extract script code and evaluate location helpers in a sandbox
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const match = scriptRegex.exec(html);
    assert.ok(match, 'Script block must be found');

    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/', origin: 'http://localhost' },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      fetch: async () => ({ ok: false, json: async () => [] }),
      alert: () => {},
      showToast: () => {}
    };
    sandbox.window = sandbox;
    const createElStub = () => ({
      style: {},
      classList: { add: () => {}, remove: () => {}, toggle: () => {} },
      innerHTML: '',
      value: '',
      appendChild: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      focus: () => {},
      blur: () => {}
    });
    sandbox.document = { 
      addEventListener: () => {}, 
      removeEventListener: () => {}, 
      getElementById: () => createElStub(),
      querySelectorAll: () => [],
      querySelector: () => createElStub(),
      body: createElStub()
    };
    sandbox.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    vm.createContext(sandbox);

    // Evaluate script in sandbox
    vm.runInContext(match[1], sandbox);

    // 1. Test legacy multi-suburb migration keeps ONLY first location
    assert.equal(typeof sandbox.initProfileLocations, 'function');
    sandbox.initProfileLocations({ preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM'] });
    assert.equal(sandbox.currentSelectedLocations.length, 1, 'Legacy multi-suburb migration must keep single location');
    assert.equal(sandbox.currentSelectedLocations[0].name, 'Kazhakkoottam');
    assert.ok(sandbox.currentSelectedLocations[0].lat > 8.0, 'Must have valid latitude');
    assert.ok(sandbox.currentSelectedLocations[0].lng > 76.0, 'Must have valid longitude');
    assert.ok(Boolean(sandbox.currentSelectedLocations[0].placeId), 'Must have placeId');

    // 2. Test unresolvable legacy location is preserved with needsReselect flag
    sandbox.initProfileLocations({ preferredSuburbs: ['KULATHOOR_CUSTOM'] });
    assert.equal(sandbox.currentSelectedLocations.length, 1);
    assert.ok(sandbox.currentSelectedLocations[0].name.includes('Kulathoor'));
    assert.equal(sandbox.currentSelectedLocations[0].needsReselect, true, 'Unresolvable legacy location must flag needsReselect');

    // 3. Test preservation of structured single profile.location
    sandbox.initProfileLocations({
      location: {
        displayName: 'Koramangala, Bengaluru',
        area: 'Koramangala',
        city: 'Bengaluru',
        latitude: 12.9352,
        longitude: 77.6245,
        provider: 'geoapify',
        providerPlaceId: 'geo-blr-1',
        needsReselect: false
      }
    });
    assert.equal(sandbox.currentSelectedLocations.length, 1);
    assert.equal(sandbox.currentSelectedLocations[0].name, 'Koramangala');
    assert.equal(sandbox.currentSelectedLocations[0].city, 'Bengaluru');

    // 4. Test re-selecting the same location keeps single selection intact
    sandbox.currentLocSuggestions = [
      { id: 'tvm-technopark', placeId: 'curated-tvm-technopark', providerPlaceId: 'curated-tvm-technopark', name: 'Technopark', displayName: 'Technopark, Thiruvananthapuram, Kerala', area: 'Technopark', city: 'Thiruvananthapuram', lat: 8.5567, lng: 76.8814 }
    ];
    sandbox.initProfileLocations({
      location: {
        displayName: 'Technopark, Thiruvananthapuram, Kerala',
        area: 'Technopark',
        city: 'Thiruvananthapuram',
        latitude: 8.5567,
        longitude: 76.8814,
        provider: 'curated',
        providerPlaceId: 'curated-tvm-technopark'
      }
    });
    sandbox.selectLocationSuggestion(0);
    assert.equal(sandbox.currentSelectedLocations.length, 1, 'Re-selecting must keep exactly 1 location');
    assert.equal(sandbox.currentSelectedLocations[0].area, 'Technopark');

    // 5. Test selecting a different location cleanly replaces the single location
    sandbox.currentLocSuggestions = [
      { id: 'kochi-kakkanad', placeId: 'curated-kochi-kakkanad', name: 'Kakkanad', displayName: 'Kakkanad, Kochi, Kerala', area: 'Kakkanad', city: 'Kochi', lat: 10.0159, lng: 76.3419 }
    ];
    sandbox.selectLocationSuggestion(0);
    assert.equal(sandbox.currentSelectedLocations.length, 1, 'Must remain a single location');
    assert.equal(sandbox.currentSelectedLocations[0].name, 'Kakkanad');

    // 6. Test removal clears selection
    sandbox.removeSelectedLocation('curated-kochi-kakkanad');
    assert.equal(sandbox.currentSelectedLocations.length, 0);
  });

  test('TC-PROF-RESPONSIVE-01: Responsive form grid and dropdown positioning CSS rules', () => {
    // 1. Form grid 2-column with responsive 1-column mobile collapse
    assert.ok(html.includes('.form-grid-2col {'), 'Must define .form-grid-2col');
    assert.ok(html.includes('grid-template-columns: 1fr 1fr;'), 'Default 2 columns');
    assert.ok(html.includes('grid-template-columns: 1fr !important;'), 'Must collapse to 1 column on mobile');

    // 2. Select styling preventing horizontal scroll on mobile
    assert.ok(html.includes('.profile-card select {'), 'Must style .profile-card select');
    assert.ok(html.includes('text-overflow: ellipsis;'), 'Select must have text-overflow ellipsis');
    assert.ok(html.includes('-webkit-appearance: none;'), 'Select must normalize appearance');

    // 3. Dropdown bounds
    assert.ok(html.includes('.loc-suggestions-dropdown {'), 'Must style suggestions dropdown');
    assert.ok(html.includes('max-width: calc(100vw - 24px);'), 'Dropdown width must stay within viewport');
    assert.ok(html.includes('z-index: 9999;'), 'Dropdown must have high z-index');
    assert.ok(html.includes('overflow: visible !important;'), 'Profile card must not clip dropdown');

    // 4. Upward/downward positioning logic
    assert.ok(html.includes('spaceBelow < minBelowSpace && spaceAbove > spaceBelow'), 'Must detect upward open condition');
    assert.ok(html.includes('visualViewport'), 'Must listen to visualViewport for on-screen keyboard resize');
  });

  test('TC-PROF-SELECT-REMOVAL-01: Zero native select dropdowns in Client App; all converted to Selection Pages', () => {
    // Assert zero <select> dropdowns in client HTML
    const hasSelectTags = /<select\b[^>]*>/i.test(html);
    assert.equal(hasSelectTags, false, 'Client App HTML must contain 0 native <select> elements');

    // Assert presence of overview row pattern
    assert.ok(html.includes('selection-overview-row'), 'Must contain .selection-overview-row classes');
    assert.ok(html.includes('openSelectionPage('), 'Must trigger openSelectionPage on click');
    assert.ok(html.includes('id="selectionPageOverlay"'), 'Must contain full-screen selection page overlay');
  });

  test('TC-PROF-DEALBREAKER-REMOVAL-01: Zero Dealbreaker text or checkboxes in Client App', () => {
    const hasDealbreakerText = /dealbreaker/i.test(html);
    assert.equal(hasDealbreakerText, false, 'Client App HTML must contain 0 occurrences of "dealbreaker"');
  });

  test('TC-SELECTION-OVERLAY-01: Full-screen selection overlay contains hero question, options, and skip button', () => {
    assert.ok(html.includes('id="selectionPageCategory"'), 'Must have category indicator');
    assert.ok(html.includes('id="selectionPageHeroQuestion"'), 'Must have bold centered question');
    assert.ok(html.includes('id="selectionPageOptionsList"'), 'Must have options container');
    assert.ok(html.includes('class="fullscreen-selection-skip-btn"'), 'Must have skip button');
    assert.ok(html.includes('id="selectionPageMultiFooter"'), 'Must have multi-select sticky save footer');
  });

  test('TC-FEED-EMPTY-STATE-01: Feed card renders empty state message when zero profiles exist', () => {
    assert.ok(html.includes('No profiles yet'), 'Must have clean empty state heading');
    assert.ok(!html.includes('openPreferencesModal'), 'Old preferences modal handler must be removed');
    assert.ok(!html.includes('modalPreferences'), 'Old preferences modal markup must be removed');
  });

  test('TC-PREF-PAGE-01: Dedicated Preferences page is minimal with title, controls, save action, X close, and no intro description', () => {
    assert.ok(html.includes('id="view-preferences"'), 'Dedicated preferences view must exist');
    assert.ok(html.includes('<h1 id="preferencesPageTitle"'), 'Preferences page must have accessible h1 heading');
    assert.ok(html.includes('id="preferencesCloseBtn"'), 'Preferences page must have X close button');
    assert.ok(html.includes('id="preferencesSaveBtn"'), 'Preferences page must have Save button');
    assert.ok(html.includes('id="discardPreferencesModal"'), 'Preferences page must have unsaved changes discard prompt');
    assert.ok(!html.includes('class="preferences-card"'), 'Filter content must sit directly on page without extra card');
    assert.ok(!html.includes('Matching is based only on location and your preferences below.'), 'Preferences page must not have intro description text');
    assert.ok(!html.includes('headerInstallBtn'), 'Install button must remain removed from app');
  });

  test('TC-PREF-FILTERING-01: Preference-based filtering vs profile details immutability', () => {
    const viewerProfile: UserProfile = {
      userId: 'viewer-1',
      displayName: 'Adarsh',
      age: 26,
      gender: 'MALE',
      preferredGender: 'ANY',
      modality: 'MODALITY_2',
      maxBudget: 12000,
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      occupation: 'Frontend Engineer',
      collegeOrCompany: 'TCS',
      bio: 'Enjoys coding and weekend football'
    };

    const viewerLifestyle: LifestyleVector = {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' }
    };

    const candidateSmoker: { profile: UserProfile; lifestyle: LifestyleVector } = {
      profile: {
        userId: 'cand-smoker',
        displayName: 'Rahul',
        age: 27,
        gender: 'MALE',
        preferredGender: 'ANY',
        modality: 'MODALITY_1',
        maxBudget: 11000,
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        occupation: 'QA Analyst',
        bio: 'Chill guy'
      },
      lifestyle: {
        sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
        cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
        dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
        social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
        substances: { smokingHabit: 'SMOKER', alcoholHabit: 'CASUAL_DRINKER' },
        financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
        work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' }
      }
    };

    const candidateNonSmoker: { profile: UserProfile; lifestyle: LifestyleVector } = {
      profile: {
        userId: 'cand-nonsmoker',
        displayName: 'Kiran',
        age: 25,
        gender: 'MALE',
        preferredGender: 'ANY',
        modality: 'MODALITY_1',
        maxBudget: 10000,
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        occupation: 'DevOps Lead',
        bio: 'Music enthusiast'
      },
      lifestyle: {
        sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
        cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
        dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
        social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
        substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
        financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
        work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' }
      }
    };

    const candidates = [candidateSmoker, candidateNonSmoker];

    // Case 1: Unset preferences -> "no filter" (both candidates included)
    const emptyPrefs: UserPreferences = {
      preferredGender: 'ANY'
    };
    const res1 = ScoringEngine.rankBatch(viewerProfile, viewerLifestyle, candidates, emptyPrefs);
    assert.equal(res1.length, 2, 'Unset preferences must exclude nobody');

    // Case 2: Changing profile details (bio, work, occupation) does NOT change match results
    const modifiedViewerProfile: UserProfile = {
      ...viewerProfile,
      bio: 'Completely different bio! Likes jazz and cooking.',
      occupation: 'Architect and Designer',
      collegeOrCompany: 'New Studio'
    };
    const res2 = ScoringEngine.rankBatch(modifiedViewerProfile, viewerLifestyle, candidates, emptyPrefs);
    assert.equal(res2.length, 2, 'Changing profile details must not alter candidate match count');
    assert.equal(res1[0].candidate.userId, res2[0].candidate.userId, 'Rank ordering must be identical');
    assert.equal(res1[0].result.overallScore, res2[0].result.overallScore, 'Overall score must be identical');

    // Case 3: Changing a preference (smokingHabits = ['NON_SMOKER_STRICT']) DOES filter match results
    const strictSmokingPrefs: UserPreferences = {
      preferredGender: 'ANY',
      smokingHabits: ['NON_SMOKER_STRICT']
    };
    const res3 = ScoringEngine.rankBatch(viewerProfile, viewerLifestyle, candidates, strictSmokingPrefs);
    assert.equal(res3.length, 1, 'Only non-smoker should pass strict smoking preference filter');
    assert.equal(res3[0].candidate.userId, 'cand-nonsmoker');

    // Case 4: Multi-select preference OR logic
    const multiModalityPrefs: UserPreferences = {
      preferredGender: 'ANY',
      modalities: ['MODALITY_1', 'MODALITY_3']
    };
    const res4 = ScoringEngine.rankBatch(viewerProfile, viewerLifestyle, candidates, multiModalityPrefs);
    assert.equal(res4.length, 2, 'Both candidates have MODALITY_1 so both should pass OR filter');

    // Case 5: Inclusive behavior for unset candidate fields
    const candidateUnsetSubstances = {
      ...candidateNonSmoker,
      lifestyle: { ...candidateNonSmoker.lifestyle, substances: {} as any }
    };
    const res5 = ScoringEngine.rankBatch(viewerProfile, viewerLifestyle, [candidateUnsetSubstances], strictSmokingPrefs);
    assert.equal(res5.length, 1, 'Candidates with unset fields are included (not disqualified)');
  });

  test('TC-PROF-SHORT-LABELS-01: Main profile overview rows use short labels while selection pages and preferences retain descriptive text', () => {
    // 1. Profile overview rows call renderOverviewRowHtml with short labels
    assert.ok(html.includes("renderOverviewRowHtml('profSmoke', 'Smoking'"), "Must render 'Smoking' on profile overview row");
    assert.ok(html.includes("renderOverviewRowHtml('profDiet', 'Food'"), "Must render 'Food' on profile overview row");
    assert.ok(html.includes("renderOverviewRowHtml('profHostVibe', 'Vibe'"), "Must render 'Vibe' on profile overview row");
    assert.ok(html.includes("renderOverviewRowHtml('profHostGuest', 'Guests'"), "Must render 'Guests' on profile overview row");

    // 2. Selection pages retain original descriptive questions
    assert.ok(html.includes("question: 'Do you smoke?'"), "Selection page question for smoking must be unchanged");
    assert.ok(html.includes("question: 'What are your food & dietary habits?'"), "Selection page question for food must be unchanged");
    assert.ok(html.includes("question: 'What is your household atmosphere?'"), "Selection page question for vibe must be unchanged");
    assert.ok(html.includes("question: 'What is your guest and visitor frequency?'"), "Selection page question for guests must be unchanged");

    // 3. Preferences modal uses updated short sentence-case labels
    assert.ok(html.includes("renderOverviewRowHtml('prefSmoke', 'Smoking'"), "Preferences modal must use 'Smoking'");
    assert.ok(html.includes("renderOverviewRowHtml('prefDiet', 'Diet'"), "Preferences modal must use 'Diet'");
    assert.ok(html.includes("renderOverviewRowHtml('prefSleep', 'Sleep'"), "Preferences modal must use 'Sleep'");
    assert.ok(html.includes("renderOverviewRowHtml('prefClean', 'Cleanliness'"), "Preferences modal must use 'Cleanliness'");
    assert.ok(html.includes("renderOverviewRowHtml('prefVibe', 'Vibe'"), "Preferences modal must use 'Vibe'");

    // 4. SELECTION_FIELDS stores shortLabel and fullLabel separately
    assert.ok(html.includes("shortLabel: 'Smoking'"), "SELECTION_FIELDS must store shortLabel for smoking");
    assert.ok(html.includes("shortLabel: 'Food'"), "SELECTION_FIELDS must store shortLabel for food");
    assert.ok(html.includes("shortLabel: 'Vibe'"), "SELECTION_FIELDS must store shortLabel for vibe");
    assert.ok(html.includes("shortLabel: 'Guests'"), "SELECTION_FIELDS must store shortLabel for guests");
  });

  test('TC-PROF-COMPACT-TYPOGRAPHY-01: Compact typography, borderless rows, fixed icon/chevron alignment, and Add placeholder', () => {
    // 1. Compact typography (13.5px, regular weight for label, lighter/secondary color for value)
    assert.ok(html.includes('.selection-overview-label {'), 'Must style .selection-overview-label');
    assert.ok(html.includes('font-size: 13.5px;'), 'Label and value must use compact 13.5px font size');
    assert.ok(html.includes('font-weight: 500;'), 'Label must use regular weight (500)');
    assert.ok(html.includes('color: var(--text-secondary, #64748B);'), 'Value must use secondary lighter color');

    // 2. Row height & touch target at 44px minimum
    assert.ok(html.includes('min-height: 46px;'), 'Must have min-height >= 44px for WCAG compliance');

    // 3. Borderless rows (no box/outline around row or control, thin hairline divider)
    assert.ok(html.includes('border: none;'), 'Row must not have outer border');
    assert.ok(html.includes('border-bottom: 1px solid var(--border-light, #F1F5F9);'), 'Must have subtle hairline divider');

    // 4. Fixed-width columns for icon (24px) and chevron (12px)
    assert.ok(html.includes('min-width: 24px;'), 'Icon column must have fixed min-width 24px');
    assert.ok(html.includes('max-width: 24px;'), 'Icon column must have fixed max-width 24px');
    assert.ok(html.includes('min-width: 12px;'), 'Chevron column must have fixed min-width 12px');
    assert.ok(html.includes('max-width: 12px;'), 'Chevron column must have fixed max-width 12px');

    // 5. Empty values show "Add" in same style and position
    assert.ok(html.includes("isValEmpty ? 'Add' : escapeHtml(valueText)"), 'Empty rows must show "Add"');
    assert.ok(!html.includes("isValEmpty ? 'Add +' : escapeHtml(valueText)"), 'Must not have "Add +" with plus sign');

    // 6. Truncation and right alignment
    assert.ok(html.includes('text-overflow: ellipsis;'), 'Must truncate long text with ellipsis');
    assert.ok(html.includes('text-align: right;'), 'Values must be right aligned');
  });

  test('TC-PROF-BILLS-SHARING-01: Bills and Sharing in Household group with full questions and options', () => {
    // 1. Placement in Household Vibe group as last two rows
    assert.ok(html.includes("renderOverviewRowHtml('profHostBills', 'Bills'"), 'Must render Bills row in Household group');
    assert.ok(html.includes("renderOverviewRowHtml('profHostSharing', 'Sharing'"), 'Must render Sharing row in Household group');

    // 2. Selection questions
    assert.ok(html.includes('How do you feel about splitting bills?'), 'Bills selection question must match');
    assert.ok(html.includes('How do you feel about sharing food and household items?'), 'Sharing selection question must match');

    // 3. Bills options
    assert.ok(html.includes('Split everything'), 'Bills: Split everything');
    assert.ok(html.includes('Split fairly'), 'Bills: Split fairly');
    assert.ok(html.includes('Take turns'), 'Bills: Take turns');
    assert.ok(html.includes('Pay for myself'), 'Bills: Pay for myself');
    assert.ok(html.includes('Flexible'), 'Bills: Flexible');
    assert.ok(html.includes('Prefer not to say'), 'Bills: Prefer not to say');

    // 4. Sharing options
    assert.ok(html.includes('Share freely'), 'Sharing: Share freely');
    assert.ok(html.includes('Share and split'), 'Sharing: Share and split');
    assert.ok(html.includes('Share some'), 'Sharing: Share some');
    assert.ok(html.includes('Keep separate'), 'Sharing: Keep separate');

    // 5. Empty display helper returns empty string (which renders as 'Add')
    assert.ok(html.includes('function getBillsDisplayLabel('), 'Must have getBillsDisplayLabel');
    assert.ok(html.includes('function getSharingDisplayLabel('), 'Must have getSharingDisplayLabel');
  });

  test('TC-PROF-ALCOHOL-01: Alcohol row directly below Smoking in Lifestyle group', () => {
    // 1. Row placement directly below Smoking
    const smokingIdx = html.indexOf("renderOverviewRowHtml('profSmoke', 'Smoking'");
    const alcoholIdx = html.indexOf("renderOverviewRowHtml('profAlcohol', 'Alcohol'");
    assert.ok(smokingIdx !== -1, 'Must render Smoking row');
    assert.ok(alcoholIdx !== -1, 'Must render Alcohol row');
    assert.ok(alcoholIdx > smokingIdx, 'Alcohol row must appear below Smoking row');

    // 2. Selection question
    assert.ok(html.includes('Do you drink alcohol?'), 'Alcohol selection question must match');

    // 3. Single-select options
    assert.ok(html.includes("Don't drink"), 'Alcohol: Don\'t drink');
    assert.ok(html.includes("Rarely"), 'Alcohol: Rarely');
    assert.ok(html.includes("Socially"), 'Alcohol: Socially');
    assert.ok(html.includes("Regularly"), 'Alcohol: Regularly');
    assert.ok(html.includes("Trying to cut down"), 'Alcohol: Trying to cut down');
    assert.ok(html.includes("Prefer not to say"), 'Alcohol: Prefer not to say');

    // 4. Display label helper
    assert.ok(html.includes('function getAlcoholDisplayLabel('), 'Must have getAlcoholDisplayLabel');
  });

  test('TC-PROF-INTERESTS-SECTION-01: Interests section, counter, categories, show more/less, and sticky Continue button', () => {
    // 1. Overview Section & Borderless Interests Card (no inner bordered box, conditional + / > in heading row)
    assert.ok(html.includes('id="prof-sec-interests"'), 'Must render Interests section container');
    assert.ok(html.includes('Get specific about the things you love.'), 'Must display helper subtext');
    assert.ok(!html.includes('Add your favourite interest'), 'Old Add your favourite interest label must be removed');
    assert.ok(!html.includes('interests-overview-card') && !html.includes('interests-overview-header-row'), 'Old inner bordered card CSS and markup must be removed');
    assert.ok(html.includes('function renderInterestsCard(selectedIds)'), 'Must drive Interests card from single renderInterestsCard function');
    assert.ok(html.includes('interests-card-heading-row') && html.includes('interests-card-action-btn'), 'Heading row must host right-aligned action button');
    assert.ok(html.includes('width: 36px;') && html.includes('height: 36px;'), 'Action button tap area must be at least 36x36px');
    assert.ok(html.includes('interests-card-plus-circle') && html.includes('interests-card-chevron'), 'Must conditionally render + circle or > chevron');
    assert.ok(html.includes("'Add interests'") && html.includes("'Edit interests'"), 'Action button must set Add/Edit interests aria-label');
    assert.ok(html.includes('No interests yet'), 'Empty state must show muted hint');
    assert.ok(html.includes('MAX_CARD_CHIPS'), 'Card must cap visible rows and show +N overflow chip');
    assert.ok(html.includes('jumpToSection(&apos;prof-sec-interests&apos;)'), 'Must have quick-jump pill for Interests');

    // 2. Full-Screen Selection Overlay (exactly 1 in DOM, no duplicates)
    const overlayMatches = html.match(/id="interestsPageOverlay"/g) || [];
    assert.strictEqual(overlayMatches.length, 1, 'Must render exactly ONE #interestsPageOverlay in DOM');
    assert.ok(html.includes('id="interestsCounterText"'), 'Must have live counter element');
    assert.ok(html.includes('id="interestsCategoriesList"'), 'Must have categories list element');
    assert.ok(html.includes('cancelInterestsSelection()'), 'Back button must close and flush interests');
    assert.ok(html.includes('id="interestsAutoSaveStatus"'), 'Interests overlay must display live auto-save status');
    assert.equal(html.includes('id="interestsSaveBtn"'), false, 'Manual interests Save button must be removed');
    assert.ok(html.includes('body.interests-overlay-open .mobile-bottom-nav'), 'Must hide bottom nav when interests overlay is open');
    assert.ok(html.includes('padding: 12px 20px calc(12px + env(safe-area-inset-bottom, 0px));'), 'Sticky footer must include safe-area-inset-bottom padding');

    // 3. 13 Starter Categories
    const starterCategories = [
      'Self-care', 'Sports', 'Creativity', 'Going out', 'Staying in',
      'Film and TV', 'Reading', 'Music', 'Food and drink', 'Travelling',
      'Pets', 'Personality and traits', 'Values'
    ];
    for (const cat of starterCategories) {
      assert.ok(html.includes(`name: '${cat}'`), `Category '${cat}' must be in INTEREST_CATEGORIES`);
    }

    // 4. Show more / Show less toggle, Section dividers, Compact chips, no progress ring & unlimited interests
    assert.ok(html.includes('interest-show-more-btn'), 'Must have Show more/less toggle button class');
    assert.ok(html.includes('Show more ▾') && html.includes('Show less ▴'), 'Show more/less must include chevron');
    assert.ok(html.includes('border-bottom: 1px solid #E5E7EB;'), 'Sections must be separated by 1px #E5E7EB divider');
    assert.ok(html.includes('toggleCategoryExpand('), 'Must have toggleCategoryExpand function');
    assert.equal(html.includes('id="ring-slot-prof-sec-interests"'), false, 'Interests section must not render a progress ring');
    assert.equal(html.includes('tempSelectedInterests.size >= 5'), false, 'Interests selection must allow more than 5 items');
    assert.equal(html.includes("You've chosen the maximum"), false, 'Must remove max 5 interests cap copy');
    assert.ok(html.includes('Select as many interests as you like.'), 'Counter copy must reflect unlimited interests selection');
    assert.ok(html.includes('interest-pill-badge'), 'Must style badges as accessible pills');
    assert.ok(html.includes('role="checkbox"'), 'Badge must have role="checkbox" for accessibility');
    assert.ok(html.includes('height: 34px;') && html.includes('padding: 6px 10px;') && html.includes('gap: 6px;'), 'Chips must use compact 34px height, 6px 10px padding, and 6px gap');
    assert.ok(html.includes("triggerAutoSave('prof-sec-interests', 'immediate')"), 'Interest toggle must auto-save immediately');
  });

  test('TC-PROF-MATCHING-INVARIANCE-02: Bills, Sharing, Alcohol, and Interests are display-only and leave matching invariant', () => {
    const baseUser = {
      userId: 'user-viewer',
      displayName: 'Viewer',
      gender: 'MALE',
      preferredGender: 'ANY',
      modality: 'MODALITY_4',
      minBudget: 5000,
      maxBudget: 12000,
      preferredSuburbs: ['KAZHAKKOOTTAM'],
    };

    const userLifestyle = {
      userId: 'user-viewer',
      sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'DONT_DRINK' },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_FREELY' }
    };

    const viewerPreferences = {
      userId: 'user-viewer',
      preferredGender: 'ANY',
      modalities: ['MODALITY_4'],
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      smokingHabits: ['NON_SMOKER_STRICT'],
      dietaryTypes: ['NON_VEGETARIAN']
    };

    const candidate1 = {
      profile: {
        userId: 'cand-1',
        displayName: 'Candidate 1',
        gender: 'MALE',
        preferredGender: 'ANY',
        modality: 'MODALITY_4',
        minBudget: 6000,
        maxBudget: 10000,
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['meditation', 'badminton']
      },
      lifestyle: {
        userId: 'cand-1',
        sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
        cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
        dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
        social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
        substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'DONT_DRINK' },
        financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
        work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' },
        household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_FREELY' }
      }
    };

    // Candidate 2 with totally different alcohol, bills, sharing, and interests
    const candidate2 = {
      profile: {
        userId: 'cand-2',
        displayName: 'Candidate 2',
        gender: 'MALE',
        preferredGender: 'ANY',
        modality: 'MODALITY_4',
        minBudget: 6000,
        maxBudget: 10000,
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['board_games', 'anime', 'rock', 'coffee']
      },
      lifestyle: {
        userId: 'cand-2',
        sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER' },
        cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID' },
        dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS' },
        social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS' },
        substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'REGULARLY' }, // Different alcohol
        financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP' },
        work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK' },
        household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'PAY_FOR_MYSELF', sharingHabit: 'KEEP_SEPARATE' } // Different bills and sharing
      }
    };

    const initialRank = ScoringEngine.rankBatch(baseUser, userLifestyle, [candidate1, candidate2], viewerPreferences);
    assert.strictEqual(initialRank.length, 2, 'Both candidates must be included in match results');

    // Mutate viewer's alcohol, bills, sharing, and interests
    const modifiedUserLifestyle = {
      ...userLifestyle,
      substances: { ...userLifestyle.substances, alcoholHabit: 'SOCIALLY' },
      household: { ...userLifestyle.household, billsHabit: 'TAKE_TURNS', sharingHabit: 'SHARE_SOME' }
    };
    const modifiedUser = {
      ...baseUser,
      interests: ['pottery', 'hiking']
    };

    const reRank = ScoringEngine.rankBatch(modifiedUser, modifiedUserLifestyle, [candidate1, candidate2], viewerPreferences);
    assert.strictEqual(reRank.length, 2, 'Match results length must remain identical');
    assert.strictEqual(reRank[0].candidate.userId, initialRank[0].candidate.userId, 'Candidate order must remain identical');
    assert.strictEqual(reRank[1].candidate.userId, initialRank[1].candidate.userId, 'Candidate order must remain identical');
  });

  test('TC-BACKEND-INTERESTS-API-01: Backend UsersService stores and retrieves interests in user profile and candidate profile', () => {
    const testUserId = 'test-interests-user';
    db.users.set(testUserId, {
      id: testUserId,
      phoneHash: 'hash',
      phoneEncrypted: Buffer.from('phone'),
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const created = UsersService.updateProfile(testUserId, {
      displayName: 'Interests Tester',
      gender: 'FEMALE',
      birthDate: '1999-04-10',
      occupation: 'Designer',
      modality: 'MODALITY_4',
      preferredGender: 'ANY',
      minBudget: 5000,
      maxBudget: 9000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      interests: ['yoga', 'coffee', 'photography']
    });

    assert.deepStrictEqual(created.interests, ['yoga', 'coffee', 'photography'], 'Profile response must include interests');

    const retrieved = UsersService.getProfile(testUserId);
    assert.deepStrictEqual(retrieved.interests, ['yoga', 'coffee', 'photography'], 'getProfile must return stored interests');

    // Update interests
    const updated = UsersService.updateProfile(testUserId, {
      displayName: 'Interests Tester',
      gender: 'FEMALE',
      birthDate: '1999-04-10',
      occupation: 'Designer',
      modality: 'MODALITY_4',
      preferredGender: 'ANY',
      minBudget: 5000,
      maxBudget: 9000,
      moveInFlexibility: 'WITHIN_15_DAYS',
      preferredSuburbs: ['KAZHAKKOOTTAM'],
      interests: ['yoga', 'badminton']
    });
    assert.deepStrictEqual(updated.interests, ['yoga', 'badminton'], 'Updated profile must reflect modified interests');
  });

  test('TC-PROF-ACCOUNT-AND-ICONS-01: Clean colour emojis in Interests (no SVG/accent leftovers), minimal Log out / Delete profile actions, and updated preference labels', () => {
    // 1. Clean colour emojis in Interests (single shared template, 14px, colour emoji font stack, no SVG/accent leftovers)
    assert.ok(html.includes('function renderInterestEmojiHtml(emoji, className)'), 'Must define shared renderInterestEmojiHtml helper');
    assert.ok(html.includes('font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;'), 'Must set platform colour emoji font stack');
    assert.ok(html.includes('font-size: 14px;') && html.includes('line-height: 1;'), 'Emoji must be 14px and vertically centered');
    assert.ok(html.includes('aria-hidden="true"'), 'Emoji span must have aria-hidden="true"');
    assert.ok(html.includes("emoji: '🧘'") && html.includes("emoji: '🤸'") && html.includes("emoji: '🧴'") && html.includes("emoji: '💪'") && html.includes("emoji: '🏸'"), 'Updated emoji mappings must be present');
    assert.ok(!html.includes('PHOSPHOR_DUOTONE_PATHS') && !html.includes('getInterestIconSvg'), 'SVG icon code must be removed');
    assert.ok(!html.includes('color: var(--accent, #10B981)') && !html.includes('color: var(--accent-light'), 'Interests accent CSS variables must be removed');

    // 2. Account management removed & replaced with minimal Log out and Delete profile
    assert.ok(!html.includes('Account Management'), 'Account Management heading must be removed');
    assert.ok(!html.includes('prof-sec-account'), 'Old prof-sec-account section must be removed');
    assert.ok(!html.includes('Switch Persona'), 'Old Switch Persona button must be removed');
    assert.ok(!html.includes('cyclePersona'), 'Dead cyclePersona handler must be removed');
    assert.ok(html.includes('profile-minimal-actions'), 'Must render minimal bottom actions container');
    assert.ok(html.includes('align-items: center;') && html.includes('gap: 4px;'), 'Minimal actions container must be centred with 4px gap');
    assert.ok(html.includes('width: 200px;') && html.includes('max-width: 100%;'), 'Minimal action buttons must share 200px width');
    assert.ok(html.includes('calc(92px + env(safe-area-inset-bottom, 0px))'), 'Minimal actions must clear bottom nav plus safe-area inset');
    assert.ok(html.includes('background: #F3F4F6;'), 'Hover/pressed state must use #F3F4F6');
    assert.ok(html.includes('outline: 2px solid #111111;'), 'Focus-visible state must use 2px #111111 outline');
    assert.ok(html.includes('width: 40%;'), 'Divider must be 40% of container width');
    assert.ok(html.includes('<span>Log out</span>'), 'Must render Log out action');
    assert.ok(html.includes('<span>Delete profile</span>'), 'Must render Delete profile action');
    assert.ok(html.includes('color: #B91C1C;'), 'Delete profile must use muted red #B91C1C');
    assert.ok(html.includes("Delete your profile? This can't be undone."), 'Delete profile must have confirmation dialog');
    assert.ok(html.includes('openDeleteProfileConfirm()') && html.includes('confirmDeleteProfile()'), 'Must wire delete confirmation handlers');
    assert.ok(html.includes('logoutBtn.disabled = true') && html.includes('deleteBtn.disabled = true'), 'Buttons must disable while request runs');
  });

  test('TC-PROF-STRENGTH-SUGGESTION-01: Profile strength page renders 2-column airy tiles with line icons, status text, top-right progress rings, and X close only', () => {
    // 1. Reuses Suggestion page fullscreen mode hiding app header/nav
    assert.ok(html.includes('body.profile-completion-mode .app-header'), 'Must hide app header on Profile strength page');
    assert.ok(html.includes('body.profile-completion-mode .mobile-bottom-nav'), 'Must hide mobile bottom nav on Profile strength page');
    assert.ok(html.includes('id="profileCompletionCloseBtn"'), 'Must render exit (X) close button');
    assert.ok(html.includes('onclick="navigateTab(\'profile\')" aria-label="Close"'), 'X button must close back to profile');

    // 2. Removed header, tier label, description, click hint, and Edit button text must not appear in Profile strength view/renderer
    const fnMatch = html.match(/function renderProfileCompletionDashboard\(\)[\s\S]*?\n    \}/);
    assert.ok(fnMatch, 'renderProfileCompletionDashboard must exist');
    const fnSrc = fnMatch[0];

    assert.equal(fnSrc.includes('Buddy Profile Hub'), false, 'Old Buddy Profile Hub header must be removed');
    assert.equal(fnSrc.includes('Back to Profile'), false, 'Old Back to Profile button must be removed');
    assert.equal(fnSrc.includes('tierTitle'), false, 'Tier title ("Let\'s build your profile!") must be removed');
    assert.equal(fnSrc.includes('tierMessage'), false, 'Description message must be removed');
    assert.equal(fnSrc.includes('Click any card to edit details'), false, 'Click hint text must be removed');
    assert.equal(fnSrc.includes('Edit →'), false, 'Edit button must be removed from tiles');
    assert.equal(html.includes('Click any card to edit details'), false, 'Client HTML must not contain click hint');
    assert.equal(html.includes('Buddy Profile Hub'), false, 'Client HTML must not contain Buddy Profile Hub');

    // 3. Airy 2-column grid & tile styles with <= 319px 1-column fallback, icon, title, status, and top-right progress ring
    assert.ok(html.includes('.completion-cards-grid {'), 'Must define completion-cards-grid');
    assert.ok(html.includes('grid-template-columns: repeat(2, minmax(0, 1fr));'), 'Grid must use 2-column layout');
    assert.ok(html.includes('@media (max-width: 319px)'), 'Grid must fall back to 1 column below ~320px');
    assert.ok(html.includes('.completion-section-tile {'), 'Must define completion-section-tile');
    assert.ok(html.includes('.completion-tile-ring-corner {'), 'Must define corner ring positioning');
    assert.ok(html.includes('.completion-tile-icon {'), 'Must define tile icon container');
    assert.ok(html.includes('.completion-tile-status {'), 'Must define tile status text style');
    assert.ok(fnSrc.includes('<button type="button" class="completion-section-tile'), 'Each tile must be a clickable button');
    assert.ok(fnSrc.includes('aria-label="'), 'Each tile button must include an aria-label');
    assert.ok(fnSrc.includes('renderSectionProgressRing(s)'), 'Each tile must render its progress ring');
    assert.ok(fnSrc.includes('getProfileSectionIconSvg('), 'Each tile must render its section SVG icon');
    assert.ok(fnSrc.includes('completion-tile-name'), 'Each tile must render section name');
    assert.ok(fnSrc.includes('completion-tile-status'), 'Each tile must render status line');

    // 4. Sandbox DOM verification: rendering empty + populated status strings and clicking tiles
    const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
    const match = scriptRegex.exec(html);
    assert.ok(match);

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

    const sandbox: Record<string, any> = {
      URLSearchParams,
      location: { search: '', pathname: '/', origin: 'http://localhost' },
      history: { pushState: () => {}, replaceState: () => {} },
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: (fn: any) => { if (typeof fn === 'function') fn(); return 0; },
      clearTimeout: () => {},
      fetch: async () => ({ ok: false, json: async () => ({}) }),
      alert: () => {},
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

    sandbox.renderProfileCompletionDashboard();
    const renderedEmpty = makeEl('completionDashboardContainer').innerHTML;

    assert.equal((renderedEmpty.match(/class="completion-section-tile/g) || []).length, 8, 'Must render 8 section tiles including Room');
    assert.equal((renderedEmpty.match(/class="completion-tile-icon"/g) || []).length, 8, 'Every tile must have an icon');
    assert.equal((renderedEmpty.match(/class="completion-tile-ring-corner"/g) || []).length, 8, 'Every tile must have a corner ring slot');
    assert.equal((renderedEmpty.match(/class="comp-progress-ring-track"/g) || []).length, 8, 'Every tile must have an unchanged progress ring');
    assert.equal(renderedEmpty.includes('Edit →'), false, 'Rendered tiles must not contain Edit button');
    assert.equal(renderedEmpty.includes('Click any card'), false, 'Rendered HTML must not contain click hint');
    assert.equal(renderedEmpty.includes("Let's build your profile"), false, 'Rendered HTML must not contain tier title');
    assert.ok(renderedEmpty.includes('Not written'), 'Empty Professional Life/Bio must show Not written');
    assert.ok(renderedEmpty.includes('Not verified'), 'Empty Get verified must show Not verified');
    assert.ok(renderedEmpty.includes('Not added'), 'Empty Basic/Room must show Not added');
    assert.ok(renderedEmpty.includes('Not selected'), 'Empty Interests must show Not selected');
    assert.ok(renderedEmpty.includes('aria-label="Basic — Not added"'), 'Basic tile must include name and status in aria-label');

    // Status text calculation checks with real counts
    const compFull = sandbox.calculateProfileCompletion(
      {
        profile: {
          displayName: 'Adarsh',
          gender: 'MALE',
          birthDate: '1997-04-12',
          avatarUrl: 'https://example.com/a.jpg',
          occupation: 'Engineer',
          interests: ['badminton'],
          verificationBadge: 'VERIFIED_PROFESSIONAL',
        },
      },
      null
    );
    assert.equal(sandbox.getSectionTileStatusText(compFull.sections.basics, 'basics'), '4 of 4 added');
    assert.equal(sandbox.getSectionTileStatusText(compFull.sections.about, 'about'), '1 of 3 added');
    assert.equal(sandbox.getSectionTileStatusText(compFull.sections.trust, 'trust'), 'Verified');

    // Verify navigateToProfileSection navigates to profile and scrolls to target section
    let scrolledToBasics = false;
    makeEl('prof-sec-basics').scrollIntoView = () => { scrolledToBasics = true; };
    sandbox.navigateToProfileSection('prof-sec-basics');
    assert.equal(scrolledToBasics, true, 'Clicking tile must navigate to profile and scroll to section');
  });
});
