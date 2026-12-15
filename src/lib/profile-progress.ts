export interface ProfileProgressStatus {
  key: 'completed' | 'partial' | 'not-started';
  isComplete: boolean;
  percentage: number;
  tooltip: string;
  pillClass: 'completed' | 'partial' | 'not-started';
}

export interface ProfileSectionProgress {
  count: number;
  total: number;
  remaining: number;
  percentage: number;
  status: ProfileProgressStatus;
  id: string;
  name: string;
  icon: string;
}

export interface ProfileCompletionResult {
  totalFields: number;
  completedFields: number;
  remainingFields: number;
  percentage: number;
  tierTitle: string;
  tierMessage: string;
  sections: {
    basics: ProfileSectionProgress;
    about: ProfileSectionProgress;
    housing: ProfileSectionProgress;
    lifestyle: ProfileSectionProgress;
    hosting: ProfileSectionProgress;
    interests: ProfileSectionProgress;
    trust: ProfileSectionProgress;
  };
}

/**
 * Shared profile progress calculation across all 7 profile subsections (23 total fields).
 * Kept self-contained without inline TypeScript syntax inside the body so `.toString()`
 * can be safely embedded into the browser client script as a single source of truth.
 */
export function calculateProfileCompletion(user: any, lifestyle: any): ProfileCompletionResult {
  const p = (user && user.profile) ? user.profile : (user || {});
  const l = lifestyle || {};

  const PLACEHOLDER_TEXTS: Record<string, boolean> = {
    'buddy user': true,
    'buddy member': true,
    'new member': true,
    'software professional': true,
  };

  function hasText(val: unknown) {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    if (trimmed.length === 0) return false;
    return !PLACEHOLDER_TEXTS[trimmed.toLowerCase()];
  }

  function hasDate(val: unknown) {
    if (!val) return false;
    if (val instanceof Date) return !Number.isNaN(val.getTime());
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length > 0 && !Number.isNaN(Date.parse(trimmed));
    }
    return false;
  }

  function hasPositiveNumber(val: unknown) {
    const num = Number(val);
    return typeof val !== 'boolean' && val !== null && val !== '' && Number.isFinite(num) && num > 0;
  }

  function hasList(arr: unknown) {
    if (!Array.isArray(arr) || arr.length === 0) return false;
    return arr.some((item) => {
      if (typeof item === 'string') return hasText(item);
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        return hasText(obj.name) || hasText(obj.suburbCode) || hasText(obj.displayName) || hasText(obj.id);
      }
      return false;
    });
  }

  // Subsection 1: Basic (4 fields: Name, Gender, Date of Birth, Profile Photo)
  const hasName = hasText(p.displayName) || hasText(p.name);
  const hasGender = hasText(p.gender);
  const hasBirthDate = hasDate(p.birthDate);
  const hasPhoto =
    (Array.isArray(p.photos) && p.photos.some((ph: any) => ph && hasText(ph.photoUrl))) ||
    hasText(p.avatarUrl);
  const basicsCount = [hasName, hasGender, hasBirthDate, hasPhoto].filter(Boolean).length;

  // Subsection 2: Professional Life (3 fields: Occupation, Company/University, Bio)
  const hasOcc = hasText(p.occupation) || hasText(p.work);
  const hasComp = hasText(p.collegeOrCompany);
  const hasBio = hasText(p.bio);
  const aboutCount = [hasOcc, hasComp, hasBio].filter(Boolean).length;

  // Subsection 3: Housing & Living Criteria (5 fields: Modality, Preferred Gender, Flexibility, Max Rent, Location)
  const hasMod = hasText(p.modality);
  const hasPrefGen = hasText(p.preferredGender);
  const hasFlex = hasText(p.moveInFlexibility);
  const hasBudget = hasPositiveNumber(p.maxBudget);
  const hasSingleLocation = Boolean(
    p.location &&
    typeof p.location === 'object' &&
    !(p.location as any).needsReselect &&
    (hasText((p.location as any).displayName) || hasText((p.location as any).area))
  );
  const hasLocations = hasSingleLocation || hasList(p.preferredLocations) || hasList(p.preferredSuburbs);
  const housingCount = [hasMod, hasPrefGen, hasFlex, hasBudget, hasLocations].filter(Boolean).length;

  // Subsection 4: Lifestyle & Daily Habits (5 fields: Sleep, Cleanliness, Food, Smoking, Alcohol)
  const hasSleep = Boolean(l.sleep && hasText(l.sleep.sleepPattern));
  const hasClean = Boolean(l.cleanliness && hasText(l.cleanliness.cleanlinessLevel));
  const hasDiet = Boolean(l.dietary && hasText(l.dietary.dietType));
  const hasSmoke = Boolean(l.substances && hasText(l.substances.smokingHabit));
  const hasAlcohol = Boolean(l.substances && hasText(l.substances.alcoholHabit));
  const lifestyleCount = [hasSleep, hasClean, hasDiet, hasSmoke, hasAlcohol].filter(Boolean).length;

  // Subsection 5: Household Vibe & Hosting (4 fields: Vibe, Guests, Bills, Sharing)
  const hasVibe = Boolean(l.household && hasText(l.household.householdVibe));
  const hasGuest = Boolean(l.social && hasText(l.social.guestFrequency));
  const hasBills = Boolean(l.household && hasText(l.household.billsHabit));
  const hasSharing = Boolean(l.household && hasText(l.household.sharingHabit));
  const hostingCount = [hasVibe, hasGuest, hasBills, hasSharing].filter(Boolean).length;

  // Subsection 6: Interests (1 multi-select field: >= 1 selected item)
  const interestsCount = hasList(p.interests) ? 1 : 0;

  // Subsection 7: Trust & Verification (1 field: verified status)
  const isVerified = Boolean(
    (hasText(p.verificationBadge) && String(p.verificationBadge).trim().toUpperCase() !== 'UNVERIFIED') ||
    p.institutionalEmailVerified === true
  );
  const trustCount = isVerified ? 1 : 0;

  const totalFields = 23;
  const completedFields =
    basicsCount + aboutCount + housingCount + lifestyleCount + hostingCount + interestsCount + trustCount;
  const remainingFields = Math.max(0, totalFields - completedFields);
  const percentage = Math.min(100, Math.round((completedFields / totalFields) * 100));

  function buildSection(
    count: number,
    total: number,
    id: string,
    name: string,
    icon: string
  ): ProfileSectionProgress {
    const secPercentage = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
    const isComplete = count === total && total > 0;
    const key = isComplete ? 'completed' : (count > 0 ? 'partial' : 'not-started');
    const tooltip = isComplete ? 'Completed' : (count > 0 ? (count + ' of ' + total + ' completed') : 'Not started');
    return {
      count,
      total,
      remaining: Math.max(0, total - count),
      percentage: secPercentage,
      status: {
        key,
        isComplete,
        percentage: secPercentage,
        tooltip,
        pillClass: key,
      },
      id,
      name,
      icon,
    };
  }

  let tierTitle = '';
  let tierMessage = '';
  if (percentage >= 90) {
    tierTitle = 'Profile Star! ⭐';
    tierMessage = 'Awesome! Your profile is comprehensive and verified. You stand out to 3x more potential flatmates.';
  } else if (percentage >= 70) {
    tierTitle = 'Looking Great! 🚀';
    tierMessage = 'Your profile is strong! Complete the remaining sections to reach 100% and get maximum match compatibility.';
  } else if (percentage >= 40) {
    tierTitle = 'Your profile has potential! 💡';
    tierMessage = 'Complete a few more sections to improve your profile and help find better roommate matches.';
  } else {
    tierTitle = "Let's build your profile! 🌱";
    tierMessage = 'Adding details about your habits, budget, and lifestyle helps us recommend your ideal flatmates.';
  }

  return {
    totalFields,
    completedFields,
    remainingFields,
    percentage,
    tierTitle,
    tierMessage,
    sections: {
      basics: { ...buildSection(basicsCount, 4, 'prof-sec-basics', 'Basic', '🪪'), name: 'Basic' },
      about: { ...buildSection(aboutCount, 3, 'prof-sec-about', 'Professional Life', '💼'), name: 'Professional Life' },
      housing: { ...buildSection(housingCount, 5, 'prof-sec-housing', 'Housing & Criteria', '🏡'), name: 'Housing & Criteria' },
      lifestyle: { ...buildSection(lifestyleCount, 5, 'prof-sec-lifestyle', 'Lifestyle & Habits', '🌿'), name: 'Lifestyle & Habits' },
      hosting: { ...buildSection(hostingCount, 4, 'prof-sec-hosting', 'Household & Hosting', '🎉'), name: 'Household & Hosting' },
      interests: { ...buildSection(interestsCount, 1, 'prof-sec-interests', 'Interests', '🎯'), name: 'Interests' },
      trust: { ...buildSection(trustCount, 1, 'prof-sec-trust', 'Get verified', '⭐'), name: 'Get verified' },
    },
  };
}

export interface RoomCompletionResult {
  totalFields: number;
  completedFields: number;
  remainingFields: number;
  percentage: number;
  tierTitle: string;
  tierMessage: string;
  sections: {
    building: ProfileSectionProgress;
    rentTerms: ProfileSectionProgress;
    occupancy: ProfileSectionProgress;
    houseRules: ProfileSectionProgress;
    photos: ProfileSectionProgress;
    furnishing: ProfileSectionProgress;
    parking: ProfileSectionProgress;
  };
}

/**
 * Shared room progress calculation across all 7 room subsections (21 total fields).
 * Kept self-contained without inline TypeScript syntax inside the body so `.toString()`
 * can be safely embedded into the browser client script as a single source of truth.
 */
export function calculateRoomCompletion(room: any): RoomCompletionResult {
  const r = room || {};

  function hasText(val: unknown) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  function hasDate(val: unknown) {
    if (!val) return false;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length > 0 && !Number.isNaN(Date.parse(trimmed));
    }
    return false;
  }

  function hasPositiveNumber(val: unknown) {
    const num = Number(val);
    return typeof val !== 'boolean' && val !== null && val !== undefined && val !== '' && Number.isFinite(num) && num > 0;
  }

  function hasNonNegativeNumber(val: unknown) {
    const num = Number(val);
    return typeof val !== 'boolean' && val !== null && val !== undefined && val !== '' && Number.isFinite(num) && num >= 0;
  }

  function hasWholeNumberAtLeast(val: unknown, minVal: number) {
    if (typeof val === 'boolean' || val === null || val === undefined || val === '') return false;
    const num = Number(val);
    return Number.isFinite(num) && Number.isInteger(num) && num >= minVal;
  }

  // Subsection 1: Building (4 fields: propertyType, configuration, locationLocality, locationCity)
  const hasPropertyType = hasText(r.propertyType);
  const hasConfiguration = hasText(r.configuration);
  const hasLocationLocality = hasText(r.locationLocality);
  const hasLocationCity = hasText(r.locationCity);
  const buildingCount = [hasPropertyType, hasConfiguration, hasLocationLocality, hasLocationCity].filter(Boolean).length;

  // Subsection 2: Rent and terms (6 fields: monthlyRent, securityDeposit, maintenanceCharges, utilityBilling, availableFrom, minimumStayMonths)
  const hasRent = hasPositiveNumber(r.monthlyRent);
  const hasDeposit = hasNonNegativeNumber(r.securityDeposit);
  const hasMaintenance = hasNonNegativeNumber(r.maintenanceCharges);
  const hasUtilityBilling = hasText(r.utilityBilling);
  const hasAvailableFrom = hasDate(r.availableFrom);
  const hasMinStay = hasWholeNumberAtLeast(r.minimumStayMonths, 1);
  const rentTermsCount = [
    hasRent,
    hasDeposit,
    hasMaintenance,
    hasUtilityBilling,
    hasAvailableFrom,
    hasMinStay,
  ].filter(Boolean).length;

  // Subsection 3: Occupancy (2 fields: maxOccupants >= 2 integer, bedsAvailable >= 1 integer and <= maxOccupants)
  const hasMaxOccupants = hasWholeNumberAtLeast(r.maxOccupants, 2);
  const hasBedsAvailable = hasWholeNumberAtLeast(r.bedsAvailable, 1)
    && (!hasMaxOccupants || Number(r.bedsAvailable) <= Number(r.maxOccupants));
  const occupancyCount = [hasMaxOccupants, hasBedsAvailable].filter(Boolean).length;

  // Subsection 4: House rules (6 property-only rule fields)
  const hasPetsAllowed = typeof r.petsAllowed === 'boolean';
  const hasEntryTime =
    r.entryTimeType === 'NONE' || (r.entryTimeType === 'CURFEW' && hasText(r.entryCurfewTime));
  const hasVisitorsPolicy = hasText(r.visitorsPolicy);
  const hasSubstancePolicy = hasText(r.substancePolicy);
  const hasCookingAllowed = typeof r.cookingAllowed === 'boolean';
  const hasNoticePeriod = hasWholeNumberAtLeast(r.noticePeriodValue, 0) && hasText(r.noticePeriodUnit);
  const houseRulesCount = [
    hasPetsAllowed,
    hasEntryTime,
    hasVisitorsPolicy,
    hasSubstancePolicy,
    hasCookingAllowed,
    hasNoticePeriod,
  ].filter(Boolean).length;

  // Subsection 5: Photos (1 field: at least one photo = filled)
  const hasPhotos = Array.isArray(r.photos) && r.photos.some((ph: any) => ph && hasText(ph.photoUrl));
  const photosCount = hasPhotos ? 1 : 0;

  // Subsection 6: Furnishing (1 field: at least one furnishing chip = filled)
  const hasFurnishing = Array.isArray(r.furnishings) && r.furnishings.some((f: any) => hasText(f));
  const furnishingCount = hasFurnishing ? 1 : 0;

  // Subsection 7: Parking (1 field: none / bike / car / both)
  const hasParking = hasText(r.parking);
  const parkingCount = hasParking ? 1 : 0;

  const totalFields = 21;
  const completedFields =
    buildingCount +
    rentTermsCount +
    occupancyCount +
    houseRulesCount +
    photosCount +
    furnishingCount +
    parkingCount;
  const remainingFields = Math.max(0, totalFields - completedFields);
  const percentage = Math.min(100, Math.round((completedFields / totalFields) * 100));

  function buildSection(
    count: number,
    total: number,
    id: string,
    name: string,
    icon: string
  ): ProfileSectionProgress {
    const secPercentage = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
    const isComplete = count === total && total > 0;
    const key = isComplete ? 'completed' : (count > 0 ? 'partial' : 'not-started');
    const tooltip = isComplete ? 'Completed' : (count > 0 ? (count + ' of ' + total + ' completed') : 'Not started');
    return {
      count,
      total,
      remaining: Math.max(0, total - count),
      percentage: secPercentage,
      status: {
        key,
        isComplete,
        percentage: secPercentage,
        tooltip,
        pillClass: key,
      },
      id,
      name,
      icon,
    };
  }

  let tierTitle = '';
  let tierMessage = '';
  if (percentage >= 90) {
    tierTitle = 'Room Ready!';
    tierMessage = 'Your room listing is complete and stands out in Match.';
  } else if (percentage >= 50) {
    tierTitle = 'Great Progress!';
    tierMessage = 'Add the remaining room details so matches can evaluate the space easily.';
  } else {
    tierTitle = 'Add your room details';
    tierMessage = 'Fill in property specifications, photos, and furnishings for your room.';
  }

  return {
    totalFields,
    completedFields,
    remainingFields,
    percentage,
    tierTitle,
    tierMessage,
    sections: {
      building: buildSection(buildingCount, 4, 'room-sec-building', 'Building', '🏢'),
      rentTerms: buildSection(rentTermsCount, 6, 'room-sec-rent-terms', 'Rent and terms', '💰'),
      occupancy: buildSection(occupancyCount, 2, 'room-sec-occupancy', 'Occupancy', '👥'),
      houseRules: buildSection(houseRulesCount, 6, 'room-sec-house-rules', 'House rules', '📋'),
      photos: buildSection(photosCount, 1, 'room-sec-photos', 'Photos', '📸'),
      furnishing: buildSection(furnishingCount, 1, 'room-sec-furnishing', 'Furnishing', '🛋️'),
      parking: buildSection(parkingCount, 1, 'room-sec-parking', 'Parking', '🅿️'),
    },
  };
}

export interface RoomRequiredFieldStatus {
  roomAvailable: boolean;
  propertyType: boolean;
  configuration: boolean;
  locationLocality: boolean;
  locationCity: boolean;
  photos: boolean;
  photoCount: number;
  hasMissingRequired: boolean;
}

/**
 * Computes which required fields for a live room are missing.
 * Kept free of inline TypeScript syntax inside the body so `.toString()`
 * can be safely embedded into the browser client script.
 */
export function getRoomMissingRequiredFields(room: any): RoomRequiredFieldStatus {
  const r = room && typeof room === 'object' ? room : {};
  function hasText(val: unknown) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  const missingRoomAvailable = r.roomAvailable !== true;
  const missingPropertyType = !hasText(r.propertyType);
  const missingConfiguration = !hasText(r.configuration);
  const missingLocationLocality = !hasText(r.locationLocality);
  const missingLocationCity = !hasText(r.locationCity);

  const photos = Array.isArray(r.photos) ? r.photos : [];
  let photoCount = 0;
  for (let i = 0; i < photos.length; i++) {
    const ph = photos[i];
    if (ph && hasText(ph.photoUrl)) {
      photoCount++;
    }
  }
  const missingPhotos = photoCount < 2;

  return {
    roomAvailable: missingRoomAvailable,
    propertyType: missingPropertyType,
    configuration: missingConfiguration,
    locationLocality: missingLocationLocality,
    locationCity: missingLocationCity,
    photos: missingPhotos,
    photoCount,
    hasMissingRequired:
      missingRoomAvailable ||
      missingPropertyType ||
      missingConfiguration ||
      missingLocationLocality ||
      missingLocationCity ||
      missingPhotos,
  };
}

export interface RoomRequiredProgressResult {
  completedFields: number;
  totalFields: number;
  percentage: number;
}

/**
 * Calculates completion strictly from required Room fields
 * (`roomAvailable === true`, `propertyType`, `configuration`, `locationLocality`,
 * `locationCity`, and at least 2 valid photos), excluding optional fields such as furnishing.
 * Kept self-contained so `.toString()` can be safely embedded into the browser script.
 */
export function calculateRoomRequiredProgress(room: any): RoomRequiredProgressResult {
  const r = room && typeof room === 'object' ? room : {};
  function hasText(val: unknown) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  let completed = 0;
  const total = 6;
  if (r.roomAvailable === true) completed++;
  if (hasText(r.propertyType)) completed++;
  if (hasText(r.configuration)) completed++;
  if (hasText(r.locationLocality)) completed++;
  if (hasText(r.locationCity)) completed++;

  const photos = Array.isArray(r.photos) ? r.photos : [];
  let photoCount = 0;
  for (let i = 0; i < photos.length; i++) {
    const ph = photos[i];
    if (ph && hasText(ph.photoUrl)) {
      photoCount++;
    }
  }
  if (photoCount >= 2) completed++;

  return {
    completedFields: completed,
    totalFields: total,
    percentage: Math.round((completed / total) * 100),
  };
}

/**
 * Single source of truth for whether a room listing is live and visible to other users.
 * Requires Room available = Yes (`roomAvailable === true`) and all required fields:
 * propertyType, configuration, locationLocality, locationCity, and at least 2 valid photos.
 * Kept self-contained so `.toString()` can be embedded in the browser client script.
 */
export function isRoomLive(room: any): boolean {
  if (!room || typeof room !== 'object') return false;
  if (room.roomAvailable !== true) return false;
  function hasText(val: unknown) {
    return typeof val === 'string' && val.trim().length > 0;
  }
  if (!hasText(room.propertyType)) return false;
  if (!hasText(room.configuration)) return false;
  if (!hasText(room.locationLocality)) return false;
  if (!hasText(room.locationCity)) return false;
  const photos = Array.isArray(room.photos) ? room.photos : [];
  let validPhotoCount = 0;
  for (let i = 0; i < photos.length; i++) {
    const ph = photos[i];
    if (ph && hasText(ph.photoUrl)) {
      validPhotoCount++;
    }
  }
  return validPhotoCount >= 2;
}

export type InterestRequiredFieldKey = 'displayName' | 'gender' | 'photo' | 'modality';

/**
 * Reusable validation helper for Express Interest, Matching, and Chatting.
 * Eligibility depends ONLY on 4 basic fields: Name (`displayName`), Gender (`gender`),
 * Profile Photo (`photo`), and Living Modality (`modality`).
 * Treats empty strings, null/undefined, and default/placeholder values as "not filled".
 * Kept self-contained so `.toString()` can be embedded in the browser client script.
 */
export function getMissingBasicFields(profile: any): InterestRequiredFieldKey[] {
  const missing: InterestRequiredFieldKey[] = [];
  if (!profile || typeof profile !== 'object') {
    return ['displayName', 'gender', 'photo', 'modality'];
  }

  const hasNestedProfile = Boolean(profile.profile && typeof profile.profile === 'object');
  const p = hasNestedProfile ? profile.profile : profile;

  function isMeaningfulText(val: any) {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    if (!trimmed) return false;
    const lower = trimmed.toLowerCase();
    return lower !== 'unset' && lower !== 'none' && lower !== 'null' && lower !== 'undefined';
  }

  function hasValidName(val: any) {
    if (!isMeaningfulText(val)) return false;
    const lower = String(val).trim().toLowerCase();
    return lower !== 'buddy user' && lower !== 'buddy member';
  }

  function isValidPhotoUrl(val: any) {
    if (!isMeaningfulText(val)) return false;
    const lower = String(val).trim().toLowerCase();
    if (
      lower === 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80' ||
      lower.includes('placeholder') ||
      lower.includes('default-avatar') ||
      lower.includes('default_avatar') ||
      lower.includes('no-photo')
    ) {
      return false;
    }
    return true;
  }

  // 1. Name
  const rawName = p.displayName !== undefined ? p.displayName : (!hasNestedProfile ? profile.name : '');
  if (!hasValidName(rawName)) {
    missing.push('displayName');
  }

  // 2. Gender
  if (!isMeaningfulText(p.gender)) {
    missing.push('gender');
  }

  // 3. Profile Photo
  let hasPhoto = false;
  if (Array.isArray(p.photos)) {
    for (let i = 0; i < p.photos.length; i++) {
      const ph = p.photos[i];
      if (ph && isValidPhotoUrl(ph.photoUrl)) {
        hasPhoto = true;
        break;
      }
    }
  }
  if (!hasPhoto && isValidPhotoUrl(p.avatarUrl)) {
    hasPhoto = true;
  }
  if (!hasPhoto && !hasNestedProfile && isValidPhotoUrl(profile.avatar)) {
    hasPhoto = true;
  }
  if (!hasPhoto) {
    missing.push('photo');
  }

  // 4. Living Modality
  const rawModality = p.modality !== undefined ? p.modality : (!hasNestedProfile ? profile.modality : '');
  if (!isMeaningfulText(rawModality)) {
    missing.push('modality');
  }

  return missing;
}

export const getMissingInterestFields = getMissingBasicFields;
