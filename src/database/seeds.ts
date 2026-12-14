import { db, type DbUser, type DbUserProfile, type DbRoomListing } from './in-memory-db.ts';
import { CryptoUtil } from '../common/utils/crypto.ts';
import type { LifestyleProfile } from '../modules/matching/matching.types.ts';

export function seedDevelopmentData(): void {
  // If already seeded or running tests, return
  if (db.users.size > 0) return;

  const now = new Date();

  // -------------------------------------------------------------
  // USER 1: Adarsh Nair (Technopark Software Engineer)
  // Modality 1: Has a room in Kazhakkoottam, looking for a flatmate
  // -------------------------------------------------------------
  const user1Id = '11111111-1111-4111-8111-000000000001';
  const user1: DbUser = {
    id: user1Id,
    phoneHash: CryptoUtil.hashDeterministic('+919876543211'),
    phoneEncrypted: CryptoUtil.encryptAesGcm('+919876543211'),
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };
  db.users.set(user1Id, user1);

  const profile1: DbUserProfile = {
    id: '22222222-2222-4222-8222-000000000001',
    userId: user1Id,
    displayName: 'Adarsh Nair',
    gender: 'MALE',
    birthDate: new Date('1999-04-12'),
    occupation: 'Senior Backend Engineer',
    collegeOrCompany: 'TCS (Technopark Phase I)',
    bio: 'Looking for a flatmate for the master bedroom in my 2BHK flat near Kazhakkoottam junction. Calm, tidy, enjoys badminton on weekends.',
    modality: 'MODALITY_1', // Has a room
    preferredGender: 'MALE',
    minBudget: 7000,
    maxBudget: 9000,
    moveInFlexibility: 'WITHIN_15_DAYS',
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    isOnboardingCompleted: true,
    location: {
      displayName: 'Kazhakkoottam, Thiruvananthapuram',
      area: 'Kazhakkoottam',
      city: 'Thiruvananthapuram',
      latitude: 8.5686,
      longitude: 76.8731,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-kazhakkoottam',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM'],
    interests: ['badminton', 'coffee', 'quiet_respect', 'tech_blogs'],
    photos: [
      {
        id: '33333333-3333-4333-8333-000000000001',
        photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
        orderIndex: 0,
        isPrimary: true,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.userProfiles.set(user1Id, profile1);

  const lifestyle1: LifestyleProfile = {
    userId: user1Id,
    sleep: {
      sleepPattern: 'EARLY_BIRD',
      shiftSchedule: 'NORMAL_DAY',
      noiseSensitivity: 'LIGHT_SLEEPER',
      isDealbreaker: true,
    },
    cleanliness: {
      cleanlinessLevel: 'METICULOUS',
      kitchenSinkRule: 'IMMEDIATE_WASH',
      maidPreference: 'OPEN_TO_MAID',
      isDealbreaker: true,
    },
    dietary: {
      dietType: 'NON_VEGETARIAN',
      kitchenPolicy: 'NO_RESTRICTIONS',
      isDealbreaker: false,
    },
    social: {
      guestFrequency: 'OCCASIONAL_FRIENDS',
      overnightGuestPolicy: 'SAME_GENDER_ONLY',
      partyPreference: 'OCCASIONAL_WEEKENDS',
      isDealbreaker: false,
    },
    substances: {
      smokingHabit: 'NON_SMOKER_STRICT',
      alcoholHabit: 'TEETOTALER',
      isDealbreaker: true,
    },
    financial: {
      rentPaymentHabit: 'STRICT_1ST_OF_MONTH',
      acBillSplit: 'EQUAL_SPLIT',
      groceryTracking: 'SPLITWISE_APP',
      isDealbreaker: true,
    },
    work: {
      workMode: 'HYBRID',
      callFrequency: 'LOW',
      workspacePreference: 'PRIVATE_ROOM_DESK',
      isDealbreaker: false,
    },
    household: {
      householdVibe: 'BALANCED_CASUAL',
      billsHabit: 'SPLIT_EVERYTHING',
      sharingHabit: 'SHARE_SOME',
    },
  };
  db.lifestyleProfiles.set(user1Id, lifestyle1);

  // Adarsh's Room Listing (Modality 1)
  const roomListing1: DbRoomListing = {
    id: '44444444-4444-4444-8444-000000000001',
    userId: user1Id,
    roomAvailable: true,
    propertyType: 'APARTMENT',
    configuration: '2_BHK',
    locationLocality: 'Kazhakkoottam',
    locationCity: 'Thiruvananthapuram',
    bathroomType: 'ATTACHED_PRIVATE',
    monthlyRent: 7500,
    securityDeposit: 20000,
    maintenanceCharges: 1200,
    utilityBilling: 'SHARED',
    availableFrom: '2026-12-01',
    minimumStayMonths: 6,
    locationSuburb: 'KAZHAKKOOTTAM',
    amenities: ['AC', 'WiFi', 'Attached Bathroom', 'Washing Machine', 'Covered Parking', 'Gated Security'],
    furnishings: ['ac', 'fan', 'geyser', 'bed', 'wardrobe', 'study_table', 'fridge', 'wifi', 'washing_machine'],
    parking: 'BOTH',
    maxOccupants: 2,
    bedsAvailable: 1,
    petsAllowed: false,
    entryTimeType: 'NONE',
    visitorsPolicy: 'DAY_ONLY',
    substancePolicy: 'NOT_ALLOWED',
    cookingAllowed: true,
    noticePeriodValue: 1,
    noticePeriodUnit: 'MONTHS',
    photos: [
      {
        id: '55555555-5555-4555-8555-000000000001',
        photoUrl: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=600&q=80',
        orderIndex: 0,
      },
      {
        id: '55555555-5555-4555-8555-000000000002',
        photoUrl: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=600&q=80',
        orderIndex: 1,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.roomListings.set(user1Id, roomListing1);

  // -------------------------------------------------------------
  // USER 2: Sneha Menon (CET Trivandrum Postgraduate Student)
  // Modality 2: Needs a room near Sreekaryam / Kariavattom
  // -------------------------------------------------------------
  const user2Id = '11111111-1111-4111-8111-000000000002';
  const user2: DbUser = {
    id: user2Id,
    phoneHash: CryptoUtil.hashDeterministic('+919876543212'),
    phoneEncrypted: CryptoUtil.encryptAesGcm('+919876543212'),
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };
  db.users.set(user2Id, user2);

  const profile2: DbUserProfile = {
    id: '22222222-2222-4222-8222-000000000002',
    userId: user2Id,
    displayName: 'Sneha Menon',
    gender: 'FEMALE',
    birthDate: new Date('2001-08-20'),
    occupation: 'M.Tech AI Student',
    collegeOrCompany: 'College of Engineering Trivandrum (CET)',
    bio: 'Grad student at CET. Looking for a quiet, study-friendly room in a shared apartment. Non-smoker, vegetarian kitchen preferred.',
    modality: 'MODALITY_2', // Seeking existing room
    preferredGender: 'FEMALE',
    minBudget: 5000,
    maxBudget: 7500,
    moveInFlexibility: 'IMMEDIATELY',
    verificationBadge: 'VERIFIED_STUDENT',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    isOnboardingCompleted: true,
    location: {
      displayName: 'Sreekaryam, Thiruvananthapuram',
      area: 'Sreekaryam',
      city: 'Thiruvananthapuram',
      latitude: 8.5489,
      longitude: 76.9161,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-sreekaryam',
      needsReselect: false,
    },
    preferredSuburbs: ['SREEKARYAM', 'KARIAVATTOM'],
    interests: ['fiction', 'chai_tea', 'yoga', 'quiet_respect'],
    photos: [
      {
        id: '33333333-3333-4333-8333-000000000002',
        photoUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80',
        orderIndex: 0,
        isPrimary: true,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.userProfiles.set(user2Id, profile2);

  const lifestyle2: LifestyleProfile = {
    userId: user2Id,
    sleep: {
      sleepPattern: 'NIGHT_OWL',
      shiftSchedule: 'NORMAL_DAY',
      noiseSensitivity: 'HEAVY_SLEEPER',
      isDealbreaker: false,
    },
    cleanliness: {
      cleanlinessLevel: 'METICULOUS',
      kitchenSinkRule: 'IMMEDIATE_WASH',
      maidPreference: 'OPEN_TO_MAID',
      isDealbreaker: true,
    },
    dietary: {
      dietType: 'STRICT_VEGETARIAN',
      kitchenPolicy: 'VEG_ONLY_KITCHEN',
      isDealbreaker: true,
    },
    social: {
      guestFrequency: 'NO_GUESTS',
      overnightGuestPolicy: 'SAME_GENDER_ONLY',
      partyPreference: 'NEVER_AT_HOME',
      isDealbreaker: true,
    },
    substances: {
      smokingHabit: 'NON_SMOKER_STRICT',
      alcoholHabit: 'TEETOTALER',
      isDealbreaker: true,
    },
    financial: {
      rentPaymentHabit: 'STRICT_1ST_OF_MONTH',
      acBillSplit: 'EQUAL_SPLIT',
      groceryTracking: 'INDIVIDUAL_PROVISIONS',
      isDealbreaker: true,
    },
    work: {
      workMode: 'OFFICE_DAILY',
      callFrequency: 'LOW',
      workspacePreference: 'PRIVATE_ROOM_DESK',
      isDealbreaker: false,
    },
    household: {
      householdVibe: 'QUIET_SANCTUARY',
      billsHabit: 'SPLIT_FAIRLY',
      sharingHabit: 'KEEP_SEPARATE',
    },
  };
  db.lifestyleProfiles.set(user2Id, lifestyle2);

  // -------------------------------------------------------------
  // USER 3: Rahul Pillai (UST Global Analyst)
  // Modality 3: Has accommodation in Kowdiar, desires relocation
  // -------------------------------------------------------------
  const user3Id = '11111111-1111-4111-8111-000000000003';
  const user3: DbUser = {
    id: user3Id,
    phoneHash: CryptoUtil.hashDeterministic('+919876543213'),
    phoneEncrypted: CryptoUtil.encryptAesGcm('+919876543213'),
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };
  db.users.set(user3Id, user3);

  const profile3: DbUserProfile = {
    id: '22222222-2222-4222-8222-000000000003',
    userId: user3Id,
    displayName: 'Rahul Pillai',
    gender: 'MALE',
    birthDate: new Date('1997-11-05'),
    occupation: 'Financial Analyst',
    collegeOrCompany: 'UST Global (Technopark Phase II)',
    bio: 'Currently in Kowdiar but commute to Technopark is too long. Relocating to Kazhakkoottam or Kariavattom. Foodie and football fan.',
    modality: 'MODALITY_3', // Relocating
    preferredGender: 'ANY',
    minBudget: 8000,
    maxBudget: 12000,
    moveInFlexibility: 'FLEXIBLE',
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    isOnboardingCompleted: true,
    location: {
      displayName: 'Kowdiar, Thiruvananthapuram',
      area: 'Kowdiar',
      city: 'Thiruvananthapuram',
      latitude: 8.5244,
      longitude: 76.9602,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-kowdiar',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM', 'KOWDIAR'],
    interests: ['football', 'street_food', 'road_trips', 'indie_cinema'],
    photos: [
      {
        id: '33333333-3333-4333-8333-000000000003',
        photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
        orderIndex: 0,
        isPrimary: true,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.userProfiles.set(user3Id, profile3);

  const lifestyle3: LifestyleProfile = {
    userId: user3Id,
    sleep: {
      sleepPattern: 'EARLY_BIRD',
      shiftSchedule: 'NORMAL_DAY',
      noiseSensitivity: 'LIGHT_SLEEPER',
      isDealbreaker: false,
    },
    cleanliness: {
      cleanlinessLevel: 'MODERATE',
      kitchenSinkRule: 'SAME_DAY',
      maidPreference: 'MUST_HAVE_MAID',
      isDealbreaker: false,
    },
    dietary: {
      dietType: 'NON_VEGETARIAN',
      kitchenPolicy: 'NO_RESTRICTIONS',
      isDealbreaker: false,
    },
    social: {
      guestFrequency: 'OCCASIONAL_FRIENDS',
      overnightGuestPolicy: 'FLEXIBLE_WITH_NOTICE',
      partyPreference: 'OCCASIONAL_WEEKENDS',
      isDealbreaker: false,
    },
    substances: {
      smokingHabit: 'NON_SMOKER_STRICT',
      alcoholHabit: 'SOCIAL_DRINKER',
      isDealbreaker: false,
    },
    financial: {
      rentPaymentHabit: 'BEFORE_5TH',
      acBillSplit: 'EQUAL_SPLIT',
      groceryTracking: 'SPLITWISE_APP',
      isDealbreaker: true,
    },
    work: {
      workMode: 'HYBRID',
      callFrequency: 'LOW',
      workspacePreference: 'PRIVATE_ROOM_DESK',
      isDealbreaker: false,
    },
    household: {
      householdVibe: 'BALANCED_CASUAL',
      billsHabit: 'SPLIT_EVERYTHING',
      sharingHabit: 'SHARE_AND_SPLIT',
    },
  };
  db.lifestyleProfiles.set(user3Id, lifestyle3);

  // -------------------------------------------------------------
  // USER 4: Anjali Krishna (HR Specialist at Allianz Technopark)
  // Modality 4: Looking for flatmate first before apartment hunting
  // -------------------------------------------------------------
  const user4Id = '11111111-1111-4111-8111-000000000004';
  const user4: DbUser = {
    id: user4Id,
    phoneHash: CryptoUtil.hashDeterministic('+919876543214'),
    phoneEncrypted: CryptoUtil.encryptAesGcm('+919876543214'),
    status: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };
  db.users.set(user4Id, user4);

  const profile4: DbUserProfile = {
    id: '22222222-2222-4222-8222-000000000004',
    userId: user4Id,
    displayName: 'Anjali Krishna',
    gender: 'FEMALE',
    birthDate: new Date('1998-02-14'),
    occupation: 'HR Specialist',
    collegeOrCompany: 'Allianz (Technopark Phase III)',
    bio: 'Want to team up with another female professional first, then search together for a spacious 2BHK/3BHK in Kazhakkoottam. Plant lover, quiet evenings.',
    modality: 'MODALITY_4', // Team up first
    preferredGender: 'FEMALE',
    minBudget: 8000,
    maxBudget: 11000,
    moveInFlexibility: 'WITHIN_30_DAYS',
    verificationBadge: 'VERIFIED_PROFESSIONAL',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    isOnboardingCompleted: true,
    location: {
      displayName: 'Technopark, Thiruvananthapuram',
      area: 'Technopark',
      city: 'Thiruvananthapuram',
      latitude: 8.5566,
      longitude: 76.8820,
      provider: 'curated',
      providerPlaceId: 'curated-tvm-technopark',
      needsReselect: false,
    },
    preferredSuburbs: ['KAZHAKKOOTTAM', 'KARIAVATTOM', 'VELLAYAMBALAM'],
    interests: ['indoor_plants', 'cafe_hopping', 'fiction', 'sustainability'],
    photos: [
      {
        id: '33333333-3333-4333-8333-000000000004',
        photoUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80',
        orderIndex: 0,
        isPrimary: true,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  db.userProfiles.set(user4Id, profile4);

  const lifestyle4: LifestyleProfile = {
    userId: user4Id,
    sleep: {
      sleepPattern: 'FLEXIBLE',
      shiftSchedule: 'NORMAL_DAY',
      noiseSensitivity: 'LIGHT_SLEEPER',
      isDealbreaker: false,
    },
    cleanliness: {
      cleanlinessLevel: 'METICULOUS',
      kitchenSinkRule: 'IMMEDIATE_WASH',
      maidPreference: 'MUST_HAVE_MAID',
      isDealbreaker: true,
    },
    dietary: {
      dietType: 'NON_VEGETARIAN',
      kitchenPolicy: 'NO_RESTRICTIONS',
      isDealbreaker: false,
    },
    social: {
      guestFrequency: 'OCCASIONAL_FRIENDS',
      overnightGuestPolicy: 'SAME_GENDER_ONLY',
      partyPreference: 'NEVER_AT_HOME',
      isDealbreaker: false,
    },
    substances: {
      smokingHabit: 'NON_SMOKER_STRICT',
      alcoholHabit: 'TEETOTALER',
      isDealbreaker: true,
    },
    financial: {
      rentPaymentHabit: 'STRICT_1ST_OF_MONTH',
      acBillSplit: 'EQUAL_SPLIT',
      groceryTracking: 'SPLITWISE_APP',
      isDealbreaker: true,
    },
    work: {
      workMode: 'HYBRID',
      callFrequency: 'LOW',
      workspacePreference: 'PRIVATE_ROOM_DESK',
      isDealbreaker: false,
    },
    household: {
      householdVibe: 'QUIET_SANCTUARY',
      billsHabit: 'SPLIT_FAIRLY',
      sharingHabit: 'SHARE_SOME',
    },
  };
  db.lifestyleProfiles.set(user4Id, lifestyle4);

  // Seed a mutual match between Adarsh (has room) and Rahul so Match immediately showcases room toggle
  db.matches.push({
    id: '66666666-6666-4666-8666-000000000001',
    user1Id: user1Id,
    user2Id: user3Id,
    compatibilityScore: 88,
    status: 'ACTIVE',
    matchedAt: now,
    updatedAt: now,
  });
  db.conversations.push({
    id: '77777777-7777-4777-8777-000000000001',
    matchId: '66666666-6666-4666-8666-000000000001',
    user1Id: user1Id,
    user2Id: user3Id,
    status: 'ACTIVE',
    lastMessageAt: now,
    createdAt: now,
    updatedAt: now,
  });

  console.log('✔ Buddy Development Seed Data loaded (4 profiles across Modalities 1-4, 1 room listing, 1 seeded match).');
}

