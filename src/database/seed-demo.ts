/**
 * Demo Seed Script (Re-runnable / Idempotent)
 *
 * Populates 20 complete demo accounts across Bengaluru, Thiruvananthapuram,
 * Kochi, Chennai, and Kozhikode with varied genders, ages, interests,
 * locations at varying distances, rooms, preferences, and pre-existing matches.
 *
 * Run:
 *   npm run db:seed
 *
 * Demo Login Credentials (OTP is always `123456` in development):
 *   - +919900000001 : Arjun Nair       (Bengaluru M, ANY, pre-matched w/ Diya & Siddharth)
 *   - +919900000002 : Ananya Iyer      (Bengaluru F, pref FEMALE, <=50 km, pre-matched w/ Meera)
 *   - +919900000003 : Karthik Menon    (Trivandrum M, pref MALE, <=20 km, pre-matched w/ Vivek)
 *   - +919900000007 : Rhea D'Souza     (Bengaluru F, pref FEMALE, <=30 km, strict soft-relaxation demo)
 *   - +919900000004 .. +919900000020 : Complete demo flatmates across TVM / BLR / Kochi / Chennai / Kozhikode
 */
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { db, type InMemoryDb, type DbUser, type DbUserProfile, type DbRoomListing } from './in-memory-db.ts';
import { postgresStore } from './postgres-store.ts';
import { CryptoUtil } from '../common/utils/crypto.ts';
import type {
  LifestyleProfile,
  UserPreferences,
  GenderType,
  PreferredGenderType,
  DiscoveryModality,
  VerificationBadge,
} from '../modules/matching/matching.types.ts';
import type { ProfileLocationRecord } from '../modules/locations/location.service.ts';

interface DemoAccountSpec {
  index: number;
  phone: string;
  displayName: string;
  gender: GenderType;
  preferredGender: PreferredGenderType;
  birthDate: string;
  occupation: string;
  collegeOrCompany: string;
  bio: string;
  modality: DiscoveryModality;
  minBudget: number;
  maxBudget: number;
  verificationBadge: VerificationBadge;
  avatarUrl: string;
  location: ProfileLocationRecord;
  preferredSuburbs: string[];
  interests: string[];
  lifestyle: Omit<LifestyleProfile, 'userId'>;
  preferences?: Omit<UserPreferences, 'userId' | 'updatedAt'>;
  room?: {
    propertyType: 'FLAT' | 'APARTMENT' | 'INDEPENDENT_HOUSE';
    configuration: '1_RK' | 'STUDIO' | '1_BHK' | '2_BHK' | '3_BHK';
    monthlyRent: number;
    bathroomType: 'ATTACHED_PRIVATE' | 'SHARED';
    furnishings: string[];
    parking: 'NONE' | 'BIKE' | 'CAR' | 'BOTH';
    petsAllowed: boolean;
    cookingAllowed: boolean;
    visitorsPolicy: 'YES' | 'NO' | 'DAY_ONLY';
    substancePolicy: 'ALLOWED' | 'NOT_ALLOWED';
  };
}

function demoUuid(prefix: string, num: number): string {
  const padded = String(num).padStart(12, '0');
  return `${prefix}-0000-4000-8000-${padded}`;
}

export const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    index: 1,
    phone: '+919900000001',
    displayName: 'Arjun Nair',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1999-04-12',
    occupation: 'Senior Software Engineer',
    collegeOrCompany: 'Razorpay',
    bio: 'Tidy, easy-going developer based in Koramangala. Enjoy weekend badminton, pour-over coffee, and quiet weeknights.',
    modality: 'MODALITY_2',
    minBudget: 9000,
    maxBudget: 16000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Koramangala, Bengaluru, Karnataka',
      area: 'Koramangala',
      city: 'Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
      provider: 'curated',
      providerPlaceId: 'demo-blr-koramangala',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['coffee', 'badminton', 'coding', 'music'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    preferences: {
      preferredGender: 'ANY',
      maxDistanceKm: null,
      maxBudget: 20000,
    },
  },
  {
    index: 2,
    phone: '+919900000002',
    displayName: 'Ananya Iyer',
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '2000-06-18',
    occupation: 'Product Designer',
    collegeOrCompany: 'Swiggy',
    bio: 'Offering a sunlit private room in our peaceful HSR Layout 2BHK. Early riser, vegetarian kitchen, yoga & specialty coffee fan.',
    modality: 'MODALITY_1',
    minBudget: 11000,
    maxBudget: 15000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'HSR Layout, Bengaluru, Karnataka',
      area: 'HSR Layout',
      city: 'Bengaluru',
      latitude: 12.9121,
      longitude: 77.6446,
      provider: 'curated',
      providerPlaceId: 'demo-blr-hsr',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['yoga', 'reading', 'cooking', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'STRICT_VEGETARIAN', kitchenPolicy: 'VEG_ONLY_KITCHEN', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
    preferences: {
      preferredGender: 'FEMALE',
      maxDistanceKm: 50,
      maxBudget: 18000,
      maxAgeGap: 4,
      smokingHabits: ['NON_SMOKER_STRICT'],
      dietaryTypes: ['STRICT_VEGETARIAN', 'EGGETARIAN'],
      sleepPatterns: ['EARLY_BIRD', 'FLEXIBLE'],
      cleanlinessLevels: ['METICULOUS'],
    },
    room: {
      propertyType: 'APARTMENT',
      configuration: '2_BHK',
      monthlyRent: 13500,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'washing_machine', 'fridge', 'bed', 'wardrobe'],
      parking: 'BIKE',
      petsAllowed: false,
      cookingAllowed: true,
      visitorsPolicy: 'DAY_ONLY',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 3,
    phone: '+919900000003',
    displayName: 'Karthik Menon',
    gender: 'MALE',
    preferredGender: 'MALE',
    birthDate: '1998-03-08',
    occupation: 'Platform Engineer',
    collegeOrCompany: 'UST (Technopark)',
    bio: 'Looking for a flat near Technopark Kazhakkoottam. Quiet weekday routine, badminton after work, zero smoke household.',
    modality: 'MODALITY_2',
    minBudget: 7000,
    maxBudget: 11000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Kazhakkoottam, Thiruvananthapuram, Kerala',
      area: 'Kazhakkoottam',
      city: 'Thiruvananthapuram',
      latitude: 8.5686,
      longitude: 76.8731,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-kazhakkoottam',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM'],
    interests: ['badminton', 'coffee', 'coding'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'OFFICE_DAILY', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    preferences: {
      preferredGender: 'MALE',
      maxDistanceKm: 20,
      maxBudget: 12000,
      smokingHabits: ['NON_SMOKER_STRICT'],
    },
  },
  {
    index: 4,
    phone: '+919900000004',
    displayName: 'Diya Sharma',
    gender: 'FEMALE',
    preferredGender: 'ANY',
    birthDate: '2001-01-22',
    occupation: 'UX Researcher',
    collegeOrCompany: 'Flipkart',
    bio: 'Plant mom and weekend baker in Koramangala 4th Block. Clean common spaces, calm vibe, always up for filter coffee.',
    modality: 'MODALITY_1',
    minBudget: 10000,
    maxBudget: 14500,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Koramangala 4th Block, Bengaluru, Karnataka',
      area: 'Koramangala',
      city: 'Bengaluru',
      latitude: 12.9339,
      longitude: 77.6288,
      provider: 'curated',
      providerPlaceId: 'demo-blr-korm4',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['coffee', 'reading', 'badminton'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'EGGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    room: {
      propertyType: 'FLAT',
      configuration: '2_BHK',
      monthlyRent: 14000,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'fridge', 'bed', 'wardrobe'],
      parking: 'BOTH',
      petsAllowed: true,
      cookingAllowed: true,
      visitorsPolicy: 'YES',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 5,
    phone: '+919900000005',
    displayName: 'Siddharth Verma',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1998-09-14',
    occupation: 'Data Scientist',
    collegeOrCompany: 'CRED',
    bio: 'Living in Indiranagar, looking for a 3BHK buddy who likes indie music, weekend treks, and keeping shared spaces neat.',
    modality: 'MODALITY_4',
    minBudget: 12000,
    maxBudget: 18000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Indiranagar, Bengaluru, Karnataka',
      area: 'Indiranagar',
      city: 'Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
      provider: 'curated',
      providerPlaceId: 'demo-blr-indiranagar',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['coding', 'music', 'hiking', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'FLEXIBLE_WITH_NOTICE', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'SOCIALLY_ACTIVE', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
  },
  {
    index: 6,
    phone: '+919900000006',
    displayName: 'Meera Krishnan',
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '2000-02-27',
    occupation: 'Frontend Engineer',
    collegeOrCompany: 'Meesho',
    bio: 'Strict vegetarian, morning runner in BTM Layout. Respects quiet work hours and splits groceries transparently.',
    modality: 'MODALITY_2',
    minBudget: 8500,
    maxBudget: 13500,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'BTM Layout, Bengaluru, Karnataka',
      area: 'BTM Layout',
      city: 'Bengaluru',
      latitude: 12.9166,
      longitude: 77.6101,
      provider: 'curated',
      providerPlaceId: 'demo-blr-btm',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['yoga', 'coffee', 'reading'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'STRICT_VEGETARIAN', kitchenPolicy: 'VEG_ONLY_KITCHEN', isDealbreaker: false },
      social: { guestFrequency: 'NO_GUESTS', overnightGuestPolicy: 'NO_OVERNIGHT', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: '100_PERCENT_REMOTE', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 7,
    phone: '+919900000007',
    displayName: "Rhea D'Souza",
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '1999-11-03',
    occupation: 'Marketing Strategist',
    collegeOrCompany: 'Zomato',
    bio: 'Looking for a calm flat near Indiranagar with respectful flatmates. Very strict about cleanliness and zero smoking indoors.',
    modality: 'MODALITY_2',
    minBudget: 10000,
    maxBudget: 16000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Indiranagar 100ft Rd, Bengaluru, Karnataka',
      area: 'Indiranagar',
      city: 'Bengaluru',
      latitude: 12.9719,
      longitude: 77.6412,
      provider: 'curated',
      providerPlaceId: 'demo-blr-ind-2',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['music', 'coffee', 'reading'],
    lifestyle: {
      sleep: { sleepPattern: 'NIGHT_OWL', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    preferences: {
      preferredGender: 'FEMALE',
      maxDistanceKm: 30,
      maxBudget: 16000,
      smokingHabits: ['NON_SMOKER_STRICT'],
      dietaryTypes: ['HALAL_ONLY'],
      sleepPatterns: ['NIGHT_OWL'],
      cleanlinessLevels: ['METICULOUS'],
      maxAgeGap: 2,
    },
  },
  {
    index: 8,
    phone: '+919900000008',
    displayName: 'Kabir Sen',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1997-08-19',
    occupation: 'DevOps Lead',
    collegeOrCompany: 'SAP Labs',
    bio: 'Private room available in Whitefield gated society. Night owl coder, casual smoker on balcony, chill flat atmosphere.',
    modality: 'MODALITY_1',
    minBudget: 12000,
    maxBudget: 17000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Whitefield, Bengaluru, Karnataka',
      area: 'Whitefield',
      city: 'Bengaluru',
      latitude: 12.9698,
      longitude: 77.75,
      provider: 'curated',
      providerPlaceId: 'demo-blr-whitefield',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['gaming', 'coding', 'fitness'],
    lifestyle: {
      sleep: { sleepPattern: 'NIGHT_OWL', shiftSchedule: 'US_SHIFT', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'FREQUENT_GUESTS', overnightGuestPolicy: 'FLEXIBLE_WITH_NOTICE', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'BALCONY_ONLY', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'BEFORE_5TH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'HIGH', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'SOCIALLY_ACTIVE', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
    room: {
      propertyType: 'APARTMENT',
      configuration: '3_BHK',
      monthlyRent: 14500,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'ac', 'washing_machine', 'gym'],
      parking: 'CAR',
      petsAllowed: true,
      cookingAllowed: true,
      visitorsPolicy: 'YES',
      substancePolicy: 'ALLOWED',
    },
  },
  {
    index: 9,
    phone: '+919900000009',
    displayName: 'Nisha Rao',
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '2001-05-09',
    occupation: 'ML Engineer',
    collegeOrCompany: 'Infosys BLR',
    bio: 'Relocating to Electronic City Phase 1. Early bird, spotless kitchen habits, enjoys yoga and weekend home-cooked meals.',
    modality: 'MODALITY_3',
    minBudget: 9500,
    maxBudget: 14000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Electronic City, Bengaluru, Karnataka',
      area: 'Electronic City',
      city: 'Bengaluru',
      latitude: 12.8452,
      longitude: 77.6602,
      provider: 'curated',
      providerPlaceId: 'demo-blr-ecity',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['yoga', 'cooking', 'reading', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'STRICT_VEGETARIAN', kitchenPolicy: 'VEG_ONLY_KITCHEN', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'OFFICE_DAILY', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 10,
    phone: '+919900000010',
    displayName: 'Vikram Patil',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1994-12-01',
    occupation: 'Civil Consultant',
    collegeOrCompany: 'L&T Infrastructure',
    bio: 'Based in Tumakuru (~70 km NW of Bengaluru). Easy-going, clean habits, loves nature trails and landscape photography.',
    modality: 'MODALITY_2',
    minBudget: 6500,
    maxBudget: 11000,
    verificationBadge: 'UNVERIFIED',
    avatarUrl: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Tumakuru, Karnataka',
      area: 'Tumakuru',
      city: 'Tumakuru',
      latitude: 13.3392,
      longitude: 77.114,
      provider: 'curated',
      providerPlaceId: 'demo-tmk-center',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['hiking', 'photography', 'music'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'DIY_ONLY', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'INDIVIDUAL_PROVISIONS', isDealbreaker: false },
      work: { workMode: 'OFFICE_DAILY', callFrequency: 'LOW', workspacePreference: 'LIVING_ROOM_DESK_OK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 11,
    phone: '+919900000011',
    displayName: 'Sneha Pillai',
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '2001-07-15',
    occupation: 'QA Engineer',
    collegeOrCompany: 'Allianz Technopark',
    bio: 'Private room available steps from Technopark Phase 3. Calm flat, non-smoking, avid reader and coffee brewer.',
    modality: 'MODALITY_1',
    minBudget: 7000,
    maxBudget: 10000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Technopark, Thiruvananthapuram, Kerala',
      area: 'Technopark',
      city: 'Thiruvananthapuram',
      latitude: 8.5567,
      longitude: 76.8814,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-technopark',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['coffee', 'music', 'reading'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'NO_GUESTS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
    room: {
      propertyType: 'APARTMENT',
      configuration: '2_BHK',
      monthlyRent: 8500,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'washing_machine', 'bed', 'wardrobe'],
      parking: 'BIKE',
      petsAllowed: false,
      cookingAllowed: true,
      visitorsPolicy: 'DAY_ONLY',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 12,
    phone: '+919900000012',
    displayName: 'Rohan George',
    gender: 'MALE',
    preferredGender: 'MALE',
    birthDate: '2000-04-21',
    occupation: 'Fullstack Developer',
    collegeOrCompany: 'Nissan Digital',
    bio: 'Looking for a flatmate for my 2BHK near Kariavattom. Non-smoker, plays badminton daily, clean shared kitchen.',
    modality: 'MODALITY_1',
    minBudget: 7500,
    maxBudget: 10500,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Kariavattom, Thiruvananthapuram, Kerala',
      area: 'Kariavattom',
      city: 'Thiruvananthapuram',
      latitude: 8.5675,
      longitude: 76.8906,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-kariavattom',
      needsReselect: false,
    },
    preferredSuburbs: ['KARIAVATTOM', 'KAZHAKKOOTTAM'],
    interests: ['badminton', 'coding', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    room: {
      propertyType: 'FLAT',
      configuration: '2_BHK',
      monthlyRent: 8000,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'fridge', 'bed', 'study_table'],
      parking: 'BIKE',
      petsAllowed: false,
      cookingAllowed: true,
      visitorsPolicy: 'YES',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 13,
    phone: '+919900000013',
    displayName: 'Vivek Kumar',
    gender: 'MALE',
    preferredGender: 'MALE',
    birthDate: '1997-10-11',
    occupation: 'Cloud Architect',
    collegeOrCompany: 'Infosys TVM',
    bio: 'Relocating within Kazhakkoottam. Morning gym routine, casual weekend gaming, prompt on rent and bills.',
    modality: 'MODALITY_3',
    minBudget: 8000,
    maxBudget: 12000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Kazhakkoottam Bypass, Thiruvananthapuram, Kerala',
      area: 'Kazhakkoottam',
      city: 'Thiruvananthapuram',
      latitude: 8.572,
      longitude: 76.8742,
      provider: 'curated',
      providerPlaceId: 'demo-tvm-kazh2',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['fitness', 'gaming', 'badminton'],
    lifestyle: {
      sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
  },
  {
    index: 14,
    phone: '+919900000014',
    displayName: 'Aditya Varma',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1995-03-30',
    occupation: 'Sound Designer',
    collegeOrCompany: 'Indie Studio Kowdiar',
    bio: 'Creative professional in Kowdiar (~13 km from Kazhakkoottam). Night owl schedule, balcony smoker, weekend chef.',
    modality: 'MODALITY_4',
    minBudget: 9000,
    maxBudget: 15000,
    verificationBadge: 'UNVERIFIED',
    avatarUrl: 'https://images.unsplash.com/photo-1504257432389-52343af06ae3?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Kowdiar, Thiruvananthapuram, Kerala',
      area: 'Kowdiar',
      city: 'Thiruvananthapuram',
      latitude: 8.5241,
      longitude: 76.9602,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-kowdiar',
      needsReselect: false,
    },
    preferredSuburbs: ['KOWDIAR'],
    interests: ['music', 'cooking', 'photography'],
    lifestyle: {
      sleep: { sleepPattern: 'NIGHT_OWL', shiftSchedule: 'UK_SHIFT', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'RELAXED', kitchenSinkRule: 'NEXT_DAY', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'FREQUENT_GUESTS', overnightGuestPolicy: 'FLEXIBLE_WITH_NOTICE', partyPreference: 'FREQUENT', isDealbreaker: false },
      substances: { smokingHabit: 'SMOKER', alcoholHabit: 'REGULAR', isDealbreaker: false },
      financial: { rentPaymentHabit: 'FLEXIBLE', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'INDIVIDUAL_PROVISIONS', isDealbreaker: false },
      work: { workMode: '100_PERCENT_REMOTE', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'SOCIALLY_ACTIVE', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 15,
    phone: '+919900000015',
    displayName: 'Lakshmi Mohan',
    gender: 'FEMALE',
    preferredGender: 'ANY',
    birthDate: '2000-09-25',
    occupation: 'Systems Analyst',
    collegeOrCompany: 'TCS Infopark Kochi',
    bio: 'Private bedroom available in Kakkanad Infopark corridor. Calm home, eggetarian, morning yoga & filter coffee lover.',
    modality: 'MODALITY_1',
    minBudget: 8000,
    maxBudget: 12000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Kakkanad, Kochi, Kerala',
      area: 'Kakkanad',
      city: 'Kochi',
      latitude: 10.0159,
      longitude: 76.3419,
      provider: 'curated',
      providerPlaceId: 'curated-kochi-kakkanad',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['yoga', 'music', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'EGGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    room: {
      propertyType: 'APARTMENT',
      configuration: '2_BHK',
      monthlyRent: 9500,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'washing_machine', 'ac', 'bed'],
      parking: 'BOTH',
      petsAllowed: false,
      cookingAllowed: true,
      visitorsPolicy: 'DAY_ONLY',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 16,
    phone: '+919900000016',
    displayName: 'Faisal Rahman',
    gender: 'MALE',
    preferredGender: 'MALE',
    birthDate: '1998-05-17',
    occupation: 'Backend Engineer',
    collegeOrCompany: 'KeyValue Software',
    bio: 'Looking for a flat in Edappally/Kakkanad, Kochi. Early bird, Halal kitchen preferred, enjoys football & cooking.',
    modality: 'MODALITY_2',
    minBudget: 7500,
    maxBudget: 12000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1513956589380-bad6acb9b9d4?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Edappally, Kochi, Kerala',
      area: 'Edappally',
      city: 'Kochi',
      latitude: 10.0261,
      longitude: 76.3125,
      provider: 'curated',
      providerPlaceId: 'curated-kochi-edappally',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['cooking', 'coding', 'fitness'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'HALAL_ONLY', kitchenPolicy: 'SEPARATE_UTENSILS_OK', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
  },
  {
    index: 17,
    phone: '+919900000017',
    displayName: 'Aarav Menon',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '2003-01-10',
    occupation: 'CS Student',
    collegeOrCompany: 'CUSAT Kochi',
    bio: 'Final year CS student near Vyttila/Kakkanad. Night owl, quiet with headphones, non-smoker.',
    modality: 'MODALITY_4',
    minBudget: 5000,
    maxBudget: 8500,
    verificationBadge: 'VERIFIED_STUDENT',
    avatarUrl: 'https://images.unsplash.com/photo-1519345182560-3f2917c472ef?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Vyttila, Kochi, Kerala',
      area: 'Vyttila',
      city: 'Kochi',
      latitude: 9.9658,
      longitude: 76.3183,
      provider: 'curated',
      providerPlaceId: 'demo-kochi-vyttila',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['gaming', 'music', 'coding'],
    lifestyle: {
      sleep: { sleepPattern: 'NIGHT_OWL', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'DIY_ONLY', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'PROPORTIONAL_TO_USAGE', groceryTracking: 'INDIVIDUAL_PROVISIONS', isDealbreaker: false },
      work: { workMode: '100_PERCENT_REMOTE', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 18,
    phone: '+919900000018',
    displayName: 'Neha Thomas',
    gender: 'FEMALE',
    preferredGender: 'FEMALE',
    birthDate: '1997-11-29',
    occupation: 'Architect',
    collegeOrCompany: 'Design Collective Kochi',
    bio: 'Seeking a peaceful heritage-style flat near Fort Kochi / Marine Drive. Strict vegetarian kitchen, early bird, reader.',
    modality: 'MODALITY_3',
    minBudget: 8000,
    maxBudget: 13000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1517365830460-955ce3ccd263?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Marine Drive, Kochi, Kerala',
      area: 'Marine Drive',
      city: 'Kochi',
      latitude: 9.9776,
      longitude: 76.2775,
      provider: 'curated',
      providerPlaceId: 'demo-kochi-marine',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['reading', 'photography', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'STRICT_VEGETARIAN', kitchenPolicy: 'VEG_ONLY_KITCHEN', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'NEVER_AT_HOME', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'TEETOTALER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'QUIET_SANCTUARY', billsHabit: 'SPLIT_FAIRLY', sharingHabit: 'KEEP_SEPARATE', isDealbreaker: false },
    },
  },
  {
    index: 19,
    phone: '+919900000019',
    displayName: 'Pranav S.',
    gender: 'MALE',
    preferredGender: 'ANY',
    birthDate: '1999-07-04',
    occupation: 'Security Analyst',
    collegeOrCompany: 'PayPal Chennai',
    bio: 'Private AC room on OMR Sholinganallur. Clean, gym-focused lifestyle, non-smoker, high-speed fiber Wi-Fi included.',
    modality: 'MODALITY_1',
    minBudget: 10000,
    maxBudget: 15000,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Sholinganallur OMR, Chennai, Tamil Nadu',
      area: 'Sholinganallur OMR',
      city: 'Chennai',
      latitude: 12.901,
      longitude: 80.2279,
      provider: 'curated',
      providerPlaceId: 'curated-che-omr',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['fitness', 'coding', 'coffee'],
    lifestyle: {
      sleep: { sleepPattern: 'EARLY_BIRD', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'LIGHT_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'METICULOUS', kitchenSinkRule: 'IMMEDIATE_WASH', maidPreference: 'MUST_HAVE_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'SAME_GENDER_ONLY', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
    room: {
      propertyType: 'APARTMENT',
      configuration: '2_BHK',
      monthlyRent: 12000,
      bathroomType: 'ATTACHED_PRIVATE',
      furnishings: ['wifi', 'ac', 'washing_machine', 'fridge'],
      parking: 'BIKE',
      petsAllowed: false,
      cookingAllowed: true,
      visitorsPolicy: 'YES',
      substancePolicy: 'NOT_ALLOWED',
    },
  },
  {
    index: 20,
    phone: '+919900000020',
    displayName: 'Samira K.',
    gender: 'NON_BINARY',
    preferredGender: 'ANY',
    birthDate: '2000-12-12',
    occupation: 'UI Illustrator',
    collegeOrCompany: 'Cyberpark Kozhikode',
    bio: 'Illustrator working near Cyberpark / Hilite City, Kozhikode. Loves indie gigs, hiking, photography, and respectful shared living.',
    modality: 'MODALITY_2',
    minBudget: 7000,
    maxBudget: 11500,
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
    location: {
      displayName: 'Hilite City, Kozhikode, Kerala',
      area: 'Hilite City',
      city: 'Kozhikode',
      latitude: 11.2488,
      longitude: 75.834,
      provider: 'curated',
      providerPlaceId: 'curated-kzd-hilite',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM'],
    interests: ['music', 'photography', 'hiking'],
    lifestyle: {
      sleep: { sleepPattern: 'FLEXIBLE', shiftSchedule: 'NORMAL_DAY', noiseSensitivity: 'HEAVY_SLEEPER', isDealbreaker: false },
      cleanliness: { cleanlinessLevel: 'MODERATE', kitchenSinkRule: 'SAME_DAY', maidPreference: 'OPEN_TO_MAID', isDealbreaker: false },
      dietary: { dietType: 'NON_VEGETARIAN', kitchenPolicy: 'NO_RESTRICTIONS', isDealbreaker: false },
      social: { guestFrequency: 'OCCASIONAL_FRIENDS', overnightGuestPolicy: 'FLEXIBLE_WITH_NOTICE', partyPreference: 'OCCASIONAL_WEEKENDS', isDealbreaker: false },
      substances: { smokingHabit: 'NON_SMOKER_STRICT', alcoholHabit: 'SOCIAL_DRINKER', isDealbreaker: false },
      financial: { rentPaymentHabit: 'STRICT_1ST_OF_MONTH', acBillSplit: 'EQUAL_SPLIT', groceryTracking: 'SPLITWISE_APP', isDealbreaker: false },
      work: { workMode: 'HYBRID', callFrequency: 'LOW', workspacePreference: 'PRIVATE_ROOM_DESK', isDealbreaker: false },
      household: { householdVibe: 'BALANCED_CASUAL', billsHabit: 'SPLIT_EVERYTHING', sharingHabit: 'SHARE_AND_SPLIT', isDealbreaker: false },
    },
  },
];

const DEMO_CONVERSATION_PAIRS: Array<{
  num: number;
  userAIndex: number;
  userBIndex: number;
  score: number;
  starterMessage: string;
}> = [
  {
    num: 1,
    userAIndex: 1,
    userBIndex: 4,
    score: 94,
    starterMessage: 'Hey Diya! Is the Koramangala 4th Block room still open for next month?',
  },
  {
    num: 2,
    userAIndex: 1,
    userBIndex: 5,
    score: 91,
    starterMessage: 'Hi Siddharth! Let us check out 3BHK options around Indiranagar/Koramangala this weekend.',
  },
  {
    num: 3,
    userAIndex: 2,
    userBIndex: 6,
    score: 96,
    starterMessage: 'Hi Meera! Your vegetarian & early-bird routine fits our HSR 2BHK really well.',
  },
  {
    num: 4,
    userAIndex: 3,
    userBIndex: 13,
    score: 92,
    starterMessage: 'Hey Vivek! Saw you are relocating near Kazhakkoottam — want to team up near Technopark?',
  },
];

export function hasDemoAccountsSeeded(targetDb: InMemoryDb = db): boolean {
  const existingUsersByHash = new Map<string, string>();
  for (const user of targetDb.users.values()) {
    existingUsersByHash.set(user.phoneHash, user.id);
  }

  return DEMO_ACCOUNTS.every((spec) => {
    const userId = existingUsersByHash.get(CryptoUtil.hashDeterministic(spec.phone));
    return Boolean(userId && targetDb.userProfiles.has(userId));
  });
}

export function seedDemoData(targetDb: InMemoryDb = db): {
  usersCount: number;
  conversationsCount: number;
  roomsCount: number;
} {
  const now = new Date();
  const userIdsByIndex = new Map<number, string>();

  for (const spec of DEMO_ACCOUNTS) {
    const phoneHash = CryptoUtil.hashDeterministic(spec.phone);
    const existingByPhone = Array.from(targetDb.users.values()).find((u) => u.phoneHash === phoneHash);
    const userId = existingByPhone ? existingByPhone.id : demoUuid('d0000001', spec.index);
    userIdsByIndex.set(spec.index, userId);

    const user: DbUser = {
      id: userId,
      phoneHash,
      phoneEncrypted: existingByPhone?.phoneEncrypted || CryptoUtil.encryptAesGcm(spec.phone),
      status: 'ACTIVE',
      createdAt: existingByPhone?.createdAt || now,
      updatedAt: now,
    };
    targetDb.users.set(userId, user);

    const existingProf = targetDb.userProfiles.get(userId);
    const profile: DbUserProfile = {
      id: existingProf?.id || demoUuid('d1000001', spec.index),
      userId,
      displayName: spec.displayName,
      gender: spec.gender,
      birthDate: new Date(spec.birthDate),
      occupation: spec.occupation,
      collegeOrCompany: spec.collegeOrCompany,
      bio: spec.bio,
      modality: spec.modality,
      preferredGender: spec.preferredGender,
      minBudget: spec.minBudget,
      maxBudget: spec.maxBudget,
      moveInFlexibility: 'WITHIN_15_DAYS',
      verificationBadge: spec.verificationBadge,
      avatarUrl: spec.avatarUrl,
      isOnboardingCompleted: true,
      registrationWizardDismissed: false,
      location: { ...spec.location },
      preferredSuburbs: spec.preferredSuburbs as any,
      interests: [...spec.interests],
      photos: [
        {
          id: existingProf?.photos?.[0]?.id || demoUuid('d2000001', spec.index),
          photoUrl: spec.avatarUrl,
          orderIndex: 0,
          isPrimary: true,
        },
      ],
      createdAt: existingProf?.createdAt || now,
      updatedAt: now,
    };
    targetDb.userProfiles.set(userId, profile);

    targetDb.lifestyleProfiles.set(userId, {
      userId,
      ...spec.lifestyle,
    });

    if (spec.preferences) {
      targetDb.userPreferences.set(userId, {
        userId,
        ...spec.preferences,
        updatedAt: now,
      });
    } else if (!targetDb.userPreferences.has(userId)) {
      targetDb.userPreferences.set(userId, {
        userId,
        preferredGender: spec.preferredGender,
        updatedAt: now,
      });
    }

    if (spec.room) {
      const existingRoom = targetDb.roomListings.get(userId);
      const room: DbRoomListing = {
        id: existingRoom?.id || demoUuid('d3000001', spec.index),
        userId,
        roomAvailable: true,
        propertyType: spec.room.propertyType,
        configuration: spec.room.configuration,
        locationLocality: spec.location.area,
        locationCity: spec.location.city,
        bathroomType: spec.room.bathroomType,
        monthlyRent: spec.room.monthlyRent,
        securityDeposit: spec.room.monthlyRent * 2,
        availableFrom: '2026-12-20',
        locationSuburb: (spec.preferredSuburbs[0] || 'KAZHAKKOOTTAM') as any,
        amenities: ['High-Speed WiFi', 'Washing Machine'],
        furnishings: spec.room.furnishings,
        parking: spec.room.parking,
        maxOccupants: 2,
        bedsAvailable: 1,
        petsAllowed: spec.room.petsAllowed,
        entryTimeType: 'NONE',
        visitorsPolicy: spec.room.visitorsPolicy,
        substancePolicy: spec.room.substancePolicy,
        cookingAllowed: spec.room.cookingAllowed,
        noticePeriodValue: 1,
        noticePeriodUnit: 'MONTHS',
        photos: [
          {
            id: existingRoom?.photos?.[0]?.id || demoUuid('d4000001', spec.index * 2 - 1),
            photoUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
            orderIndex: 0,
          },
          {
            id: existingRoom?.photos?.[1]?.id || demoUuid('d4000001', spec.index * 2),
            photoUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
            orderIndex: 1,
          },
        ],
        createdAt: existingRoom?.createdAt || now,
        updatedAt: now,
      };
      targetDb.roomListings.set(userId, room);
    }
  }

  for (const pair of DEMO_CONVERSATION_PAIRS) {
    const u1Raw = userIdsByIndex.get(pair.userAIndex);
    const u2Raw = userIdsByIndex.get(pair.userBIndex);
    if (!u1Raw || !u2Raw) continue;
    const [u1, u2] = u1Raw < u2Raw ? [u1Raw, u2Raw] : [u2Raw, u1Raw];

    if (!targetDb.discoverySwipes.some((s) => s.actorUserId === u1Raw && s.targetUserId === u2Raw)) {
      targetDb.discoverySwipes.push({
        id: demoUuid('d5000001', pair.num),
        actorUserId: u1Raw,
        targetUserId: u2Raw,
        action: 'LIKE',
        createdAt: now,
      });
    }

    const existingConv = targetDb.conversations.find(
      (c) => (c.user1Id === u1 && c.user2Id === u2) || (c.user1Id === u2 && c.user2Id === u1)
    );
    const convId = existingConv ? existingConv.id : demoUuid('d6000001', pair.num);
    if (!existingConv) {
      targetDb.conversations.push({
        id: convId,
        user1Id: u1,
        user2Id: u2,
        status: 'ACTIVE',
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    const hasStarter = targetDb.messages.some((msg) => msg.conversationId === convId);
    if (!hasStarter) {
      targetDb.messages.push({
        id: demoUuid('d7000001', pair.num),
        conversationId: convId,
        senderUserId: u1Raw,
        content: pair.starterMessage,
        status: 'SENT',
        createdAt: now,
      });
    }
  }

  return {
    usersCount: DEMO_ACCOUNTS.length,
    conversationsCount: DEMO_CONVERSATION_PAIRS.length,
    roomsCount: DEMO_ACCOUNTS.filter((a) => Boolean(a.room)).length,
  };
}

async function runCli(): Promise<void> {
  const pgConnected = await postgresStore.initAndHydrate(db);
  const summary = seedDemoData(db);

  if (pgConnected && postgresStore.isEnabled()) {
    await postgresStore.syncAll(db);
    await postgresStore.close();
  }

  console.log(
    `✔ Seeded ${summary.usersCount} demo profiles (${summary.roomsCount} rooms, ${summary.conversationsCount} conversations) [${pgConnected ? 'PostgreSQL' : 'In-Memory'}].`
  );
  console.log('Demo Credentials (OTP: 123456):');
  for (const acc of DEMO_ACCOUNTS.slice(0, 7)) {
    console.log(
      `  ${acc.phone} -> ${acc.displayName} (${acc.gender}, ${acc.location.area}, ${acc.location.city})`
    );
  }
  console.log('  ... +919900000008 .. +919900000020 (all use OTP 123456)');
}

const entryUrl = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (entryUrl === import.meta.url) {
  runCli().catch((err) => {
    console.error('[SeedDemo] Failed:', err);
    process.exit(1);
  });
}
