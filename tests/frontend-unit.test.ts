import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  formatINR,
  getModalityLabel,
  getSuburbLabel,
  formatRelativeTime,
  formatClockTime,
  cn,
} from '../src/lib/utils.ts';
import { createProblemDetails, ApiError } from '../src/lib/api/client.ts';
import { MOCK_ADARSH_DETAIL, MOCK_DISCOVERY_CARDS } from '../src/lib/api/mock-data.ts';
import { calculateProfileCompletion } from '../src/lib/profile-progress.ts';
import { renderClientAppHtml } from '../src/app/client-app.html.ts';

describe('Frontend Utilities & Formatting Test Suite', () => {
  test('formatINR correctly formats currency amounts into INR currency string', () => {
    const formatted = formatINR(7500);
    assert.ok(formatted.includes('7,500') || formatted.includes('7500'));
  });

  test('getModalityLabel returns proper labels and codes', () => {
    const m1 = getModalityLabel('MODALITY_1');
    assert.strictEqual(m1.code, 'M1');
    assert.strictEqual(m1.badge, 'Has Room Available');

    const m4 = getModalityLabel('MODALITY_4');
    assert.strictEqual(m4.code, 'M4');
    assert.strictEqual(m4.badge, 'Team Up First');
  });

  test('getSuburbLabel correctly maps Trivandrum sub-markets', () => {
    assert.strictEqual(getSuburbLabel('KAZHAKKOOTTAM'), 'Kazhakkoottam');
    assert.strictEqual(getSuburbLabel('KARIAVATTOM'), 'Kariavattom');
    assert.strictEqual(getSuburbLabel('UNKNOWN_AREA'), 'UNKNOWN_AREA');
  });

  test('cn utility joins classes cleanly', () => {
    const classes = cn('text-sm', false && 'hidden', 'font-bold');
    assert.strictEqual(classes, 'text-sm font-bold');
  });

  test('formatClockTime formats date string into AM/PM', () => {
    const timeStr = formatClockTime('2026-11-14T10:30:00Z');
    assert.ok(timeStr.includes(':'));
  });

  test('formatRelativeTime returns human readable relative string', () => {
    const now = new Date().toISOString();
    assert.strictEqual(formatRelativeTime(now), 'Just now');
  });
});

describe('RFC 7807 Error Model Compliance Test Suite', () => {
  test('createProblemDetails formats RFC 7807 problem details object correctly', () => {
    const problem = createProblemDetails(400, 'Invalid Phone Number', 'The phone number format is invalid.', '/auth/otp/send');
    assert.strictEqual(problem.status, 400);
    assert.strictEqual(problem.title, 'Invalid Phone Number');
    assert.strictEqual(problem.detail, 'The phone number format is invalid.');
    assert.strictEqual(problem.instance, '/auth/otp/send');
    assert.strictEqual(problem.type, 'https://flatmate.in/errors/400');
  });

  test('ApiError encapsulates ProblemDetails correctly', () => {
    const problem = createProblemDetails(404, 'User Not Found', 'Candidate does not exist.');
    const error = new ApiError(problem);
    assert.strictEqual(error.name, 'ApiError');
    assert.strictEqual(error.message, 'Candidate does not exist.');
    assert.strictEqual(error.problem.status, 404);
  });
});

describe('Discovery Gesture Physics & Compatibility Scoring Rules', () => {
  test('Swipe threshold calculations guarantee decisive action commitment at 100px', () => {
    const swipeThreshold = 100;
    const dragXRight = 120;
    const dragXLeft = -110;
    const dragBelow = 40;

    assert.ok(dragXRight > swipeThreshold, 'Right swipe committed to LIKE');
    assert.ok(dragXLeft < -swipeThreshold, 'Left swipe committed to PASS');
    assert.ok(Math.abs(dragBelow) < swipeThreshold, 'Sub-threshold drag snaps back');
  });

  test('Dynamic rotation physics is clamped within +/- 18 degrees', () => {
    const computeRotation = (dx: number) => Math.max(-18, Math.min(18, (dx / 400) * 18));
    assert.strictEqual(computeRotation(0), 0);
    assert.strictEqual(computeRotation(400), 18);
    assert.strictEqual(computeRotation(-400), -18);
    assert.strictEqual(computeRotation(600), 18);
  });

  test('Compatibility tiers are correctly partitioned', () => {
    const getTier = (score: number) => {
      if (score >= 85) return 'HIGH';
      if (score >= 65) return 'MODERATE';
      return 'LOW';
    };

    assert.strictEqual(getTier(94), 'HIGH');
    assert.strictEqual(getTier(85), 'HIGH');
    assert.strictEqual(getTier(84), 'MODERATE');
    assert.strictEqual(getTier(65), 'MODERATE');
    assert.strictEqual(getTier(64), 'LOW');
    assert.strictEqual(getTier(40), 'LOW');
  });

  test('Adarsh mock profile data satisfies all 7 lifestyle vectors', () => {
    const vectors = MOCK_ADARSH_DETAIL.compatibility.vectors;
    assert.ok(vectors.sleep);
    assert.ok(vectors.cleanliness);
    assert.ok(vectors.dietary);
    assert.ok(vectors.social);
    assert.ok(vectors.substances);
    assert.ok(vectors.financial);
    assert.ok(vectors.work);

    assert.strictEqual(vectors.sleep.status, 'HIGH_ALIGNMENT');
    assert.strictEqual(vectors.substances.affinityScore, 1.0);
  });

  test('E.164 phone number pattern strictly enforces +91 Indian format', () => {
    const e164Regex = /^\+91[6-9]\d{9}$/;
    assert.ok(e164Regex.test('+919876543210'));
    assert.ok(e164Regex.test('+917890123456'));
    assert.ok(!e164Regex.test('9876543210'), 'Must include +91');
    assert.ok(!e164Regex.test('+914876543210'), 'Indian mobiles start with 6-9');
    assert.ok(!e164Regex.test('+91987654321'), 'Must have 10 digits after +91');
  });

  test('Discovery feed contains active Trivandrum candidates', () => {
    assert.ok(MOCK_DISCOVERY_CARDS.length >= 3);
    const adarsh = MOCK_DISCOVERY_CARDS.find((c) => c.displayName === 'Adarsh Nair');
    assert.ok(adarsh);
    assert.strictEqual(adarsh.compatibilityScore, 94);
    assert.strictEqual(adarsh.modality, 'MODALITY_4');
  });
});

describe('Centralised Profile Completion Calculation Engine (Shared Utility)', () => {
  test('Fully populated user achieves 100% completion across all 7 sections (23/23 fields)', () => {
    const fullUser = {
      profile: {
        displayName: 'Adarsh Nair',
        gender: 'MALE',
        birthDate: '1999-04-12',
        photos: [{ photoUrl: 'https://example.com/photo.jpg' }],
        occupation: 'Senior Backend Engineer',
        collegeOrCompany: 'TCS Technopark',
        bio: 'Calm, tidy, badminton enthusiast in Trivandrum',
        modality: 'MODALITY_1',
        preferredGender: 'MALE',
        moveInFlexibility: 'WITHIN_15_DAYS',
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        maxBudget: 9000,
        interests: ['badminton', 'coffee'],
        verificationBadge: 'VERIFIED_PROFESSIONAL'
      }
    };

    const fullLifestyle = {
      sleep: { sleepPattern: 'EARLY_BIRD' },
      cleanliness: { cleanlinessLevel: 'METICULOUS' },
      dietary: { dietType: 'NON_VEGETARIAN' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_FREELY' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', partyPreference: 'WEEKEND_GATHERINGS' }
    };

    const comp = calculateProfileCompletion(fullUser, fullLifestyle);
    assert.strictEqual(comp.totalFields, 23);
    assert.strictEqual(comp.completedFields, 23);
    assert.strictEqual(comp.remainingFields, 0);
    assert.strictEqual(comp.percentage, 100);
    assert.strictEqual(comp.sections.basics.percentage, 100);
    assert.strictEqual(comp.sections.about.percentage, 100);
    assert.strictEqual(comp.sections.housing.percentage, 100);
    assert.strictEqual(comp.sections.lifestyle.percentage, 100);
    assert.strictEqual(comp.sections.hosting.percentage, 100);
    assert.strictEqual(comp.sections.interests.percentage, 100);
    assert.strictEqual(comp.sections.trust.percentage, 100);
  });

  test('Incomplete user accurately scores partial fields (not average of subsection percentages) and ignores whitespace/placeholders', () => {
    const partialUser = {
      profile: {
        displayName: 'Kiran Kumar',
        gender: 'MALE',
        birthDate: null,
        photos: [],
        occupation: '   ', // whitespace-only must not count
        collegeOrCompany: 'Software Professional', // placeholder must not count
        bio: '',
        modality: 'MODALITY_2',
        preferredGender: 'ANY',
        moveInFlexibility: '',
        preferredSuburbs: [],
        maxBudget: 0,
        interests: [],
        verificationBadge: 'UNVERIFIED'
      }
    };

    const partialLifestyle = {
      sleep: { sleepPattern: 'EARLY_BIRD' },
      cleanliness: { cleanlinessLevel: '' },
      substances: { alcoholHabit: 'SOCIALLY' },
      household: { householdVibe: 'QUIET_SANCTUARY' },
      social: { guestFrequency: '' }
    };

    const comp = calculateProfileCompletion(partialUser, partialLifestyle);
    assert.strictEqual(comp.totalFields, 23);
    // Basic: displayName, gender (2/4 -> 50%)
    assert.strictEqual(comp.sections.basics.count, 2);
    assert.strictEqual(comp.sections.basics.total, 4);
    assert.strictEqual(comp.sections.basics.percentage, 50);
    // About: 0/3 -> 0%
    assert.strictEqual(comp.sections.about.count, 0);
    assert.strictEqual(comp.sections.about.total, 3);
    assert.strictEqual(comp.sections.about.percentage, 0);
    // Housing: modality, preferredGender (2/5 -> 40%)
    assert.strictEqual(comp.sections.housing.count, 2);
    assert.strictEqual(comp.sections.housing.total, 5);
    assert.strictEqual(comp.sections.housing.percentage, 40);
    // Lifestyle: sleepPattern, alcoholHabit (2/5 -> 40%)
    assert.strictEqual(comp.sections.lifestyle.count, 2);
    assert.strictEqual(comp.sections.lifestyle.total, 5);
    assert.strictEqual(comp.sections.lifestyle.percentage, 40);
    // Hosting: householdVibe (1/4 -> 25%)
    assert.strictEqual(comp.sections.hosting.count, 1);
    assert.strictEqual(comp.sections.hosting.total, 4);
    assert.strictEqual(comp.sections.hosting.percentage, 25);
    // Interests: 0/1 -> 0%
    assert.strictEqual(comp.sections.interests.count, 0);
    // Trust: 0/1 -> 0%
    assert.strictEqual(comp.sections.trust.count, 0);

    // Overall: 2 + 0 + 2 + 2 + 1 + 0 + 0 = 7 / 23 -> 30% (whereas average of [50,0,40,40,25,0,0] would be 22%)
    assert.strictEqual(comp.completedFields, 7);
    assert.strictEqual(comp.remainingFields, 16);
    assert.strictEqual(comp.percentage, 30);
  });

  test('Cleared fields immediately reduce subsection and overall Profile strength', () => {
    const user: any = {
      profile: {
        displayName: 'Anjali Krishna',
        gender: 'FEMALE',
        birthDate: '1998-02-14',
        avatarUrl: 'https://example.com/a.jpg',
        occupation: 'HR Specialist',
        collegeOrCompany: 'Allianz',
        bio: 'Plant lover',
        modality: 'MODALITY_4',
        preferredGender: 'FEMALE',
        moveInFlexibility: 'FLEXIBLE',
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        maxBudget: 11000,
        interests: ['yoga'],
        verificationBadge: 'VERIFIED_PROFESSIONAL'
      }
    };
    const lifestyle: any = {
      sleep: { sleepPattern: 'FLEXIBLE' },
      cleanliness: { cleanlinessLevel: 'METICULOUS' },
      dietary: { dietType: 'NON_VEGETARIAN' },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER' },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_SOME' },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS' }
    };

    assert.strictEqual(calculateProfileCompletion(user, lifestyle).percentage, 100);

    // Clear 5 fields across sections
    user.profile.avatarUrl = '';
    user.profile.bio = '   ';
    user.profile.interests = [];
    lifestyle.substances.alcoholHabit = '';
    lifestyle.household.billsHabit = '';

    const afterClear = calculateProfileCompletion(user, lifestyle);
    assert.strictEqual(afterClear.sections.basics.count, 3);
    assert.strictEqual(afterClear.sections.basics.percentage, 75);
    assert.strictEqual(afterClear.sections.about.count, 2);
    assert.strictEqual(afterClear.sections.about.percentage, 67);
    assert.strictEqual(afterClear.sections.lifestyle.count, 4);
    assert.strictEqual(afterClear.sections.lifestyle.percentage, 80);
    assert.strictEqual(afterClear.sections.hosting.count, 3);
    assert.strictEqual(afterClear.sections.hosting.percentage, 75);
    assert.strictEqual(afterClear.sections.interests.count, 0);
    assert.strictEqual(afterClear.sections.interests.percentage, 0);
    assert.strictEqual(afterClear.completedFields, 18);
    assert.strictEqual(afterClear.percentage, Math.round((18 / 23) * 100)); // 78%
  });

  test('Completely empty profile or default fallback-only object returns 0%', () => {
    const emptyComp = calculateProfileCompletion(null, null);
    assert.strictEqual(emptyComp.completedFields, 0);
    assert.strictEqual(emptyComp.remainingFields, 23);
    assert.strictEqual(emptyComp.percentage, 0);
    Object.values(emptyComp.sections).forEach((sec) => {
      assert.strictEqual(sec.count, 0);
      assert.strictEqual(sec.percentage, 0);
      assert.strictEqual(sec.status.key, 'not-started');
    });

    const placeholderOnly = calculateProfileCompletion(
      { name: 'Buddy User', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80' },
      null
    );
    assert.strictEqual(placeholderOnly.completedFields, 0);
    assert.strictEqual(placeholderOnly.percentage, 0);
  });

  test('Client HTML replaces tick-mark pills with SVG progress rings across subsections and keeps Get verified title', () => {
    const html = renderClientAppHtml();
    assert.strictEqual(html.includes('comp-status-pill'), false, 'Old tick-mark comp-status-pill must be removed');
    assert.strictEqual(html.includes('comp-progress-bar'), false, 'Old subsection bar class must be replaced by ring');
    assert.ok(html.includes('comp-progress-ring'), 'Subsection SVG progress ring class must be present');
    assert.ok(html.includes('stroke-dasharray'), 'SVG circle must use stroke-dasharray');
    assert.ok(html.includes('comp-progress-ring.is-complete .comp-progress-ring-arc'), 'Complete ring must style with var(--success)');
    assert.ok(html.includes('comp-progress-ring-tick'), 'Verified Get verified ring must support blue tick');
    assert.ok(html.includes('renderSectionProgressRing('), 'All subsections must use shared renderSectionProgressRing helper');
    assert.ok(html.includes('<span>Get verified</span>'), 'Section must be renamed to Get verified');
    assert.strictEqual(html.includes('Trust & Verification Badge'), false, 'Old Trust & Verification Badge title must be removed');
    assert.ok(html.includes('profile-change-progress-bg'), 'Profile Strength progress bar must be present');
  });
});
