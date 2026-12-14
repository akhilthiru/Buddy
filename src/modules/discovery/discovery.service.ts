import crypto from 'node:crypto';
import { db } from '../../database/in-memory-db.ts';
import { ScoringEngine } from '../matching/scoring.engine.ts';
import { PreferencesService } from '../preferences/preferences.service.ts';
import { LocationService, type ProfileLocationRecord } from '../locations/location.service.ts';
import { isRoomLive, getMissingBasicFields } from '../../lib/profile-progress.ts';
import {
  BadRequestError,
  NotFoundError,
  RateLimitError,
  RegistrationIncompleteError,
} from '../../common/errors/problem-details.ts';
import type {
  DiscoveryCardItem,
  SwipeResponse,
  RewindResponse,
} from './discovery.types.ts';
import type {
  UserProfileSummary,
  LifestyleProfile,
  CompatibilityResult,
  UserPreferences,
} from '../matching/matching.types.ts';

interface SoftFilterCandidateMeta {
  card: DiscoveryCardItem;
  location?: ProfileLocationRecord;
  compatibilityScore: number;
  lifestyle?: LifestyleProfile;
  minBudget: number;
  age: number;
  interests: string[];
  distanceKm?: number;
}

interface SoftPreferenceRule {
  key: string;
  matches: (c: SoftFilterCandidateMeta) => boolean;
}

export class DiscoveryService {
  private static readonly SWIPE_RATE_LIMIT = 60; // 60 per minute

  private static calculateAge(birthDate: Date): number {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  private static getTopHighlights(lifestyle: LifestyleProfile): string[] {
    const highlights: string[] = [];

    // Chronotype
    if (lifestyle.sleep.sleepPattern === 'EARLY_BIRD') highlights.push('Early Bird');
    else if (lifestyle.sleep.sleepPattern === 'NIGHT_OWL') highlights.push('Night Owl');

    // Cleanliness
    if (lifestyle.cleanliness.cleanlinessLevel === 'METICULOUS') highlights.push('Clean & Organized');

    // Diet
    if (lifestyle.dietary.dietType === 'STRICT_VEGETARIAN') highlights.push('Vegetarian');
    else if (lifestyle.dietary.dietType === 'NON_VEGETARIAN') highlights.push('Non-Veg Friendly');

    // Smoking
    if (lifestyle.substances.smokingHabit === 'NON_SMOKER_STRICT') highlights.push('Non-Smoker');

    // Rent
    if (lifestyle.financial.rentPaymentHabit === 'STRICT_1ST_OF_MONTH') highlights.push('Strict 1st Rent');

    // Work
    if (lifestyle.work.workMode === 'HYBRID') highlights.push('Hybrid WFH');
    else if (lifestyle.work.workMode === 'OFFICE_DAILY') highlights.push('Office Daily');

    return highlights.slice(0, 3);
  }

  private static buildSoftPreferenceRules(
    viewerPref: UserPreferences | undefined,
    viewerAge: number,
    viewerInterests: string[]
  ): SoftPreferenceRule[] {
    if (!viewerPref) return [];
    const rules: SoftPreferenceRule[] = [];

    if (viewerPref.smokingHabits && viewerPref.smokingHabits.length > 0) {
      const allowed = new Set(viewerPref.smokingHabits);
      rules.push({
        key: 'smokingHabits',
        matches: (c) => {
          const val = c.lifestyle?.substances?.smokingHabit;
          return val ? allowed.has(val) : true;
        },
      });
    }

    if (viewerPref.dietaryTypes && viewerPref.dietaryTypes.length > 0) {
      const allowed = new Set(viewerPref.dietaryTypes);
      rules.push({
        key: 'dietaryTypes',
        matches: (c) => {
          const val = c.lifestyle?.dietary?.dietType;
          return val ? allowed.has(val) : true;
        },
      });
    }

    const effModalities =
      viewerPref.modalities && viewerPref.modalities.length > 0
        ? viewerPref.modalities
        : ((viewerPref as any).preferredModalities as string[] | undefined);
    if (effModalities && effModalities.length > 0) {
      const allowed = new Set(effModalities);
      rules.push({
        key: 'modalities',
        matches: (c) => allowed.has(c.card.modality),
      });
    }

    if (typeof viewerPref.maxBudget === 'number' && viewerPref.maxBudget > 0) {
      const ceiling = viewerPref.maxBudget;
      rules.push({
        key: 'maxBudget',
        matches: (c) => c.minBudget <= ceiling,
      });
    }

    if (viewerPref.cleanlinessLevels && viewerPref.cleanlinessLevels.length > 0) {
      const allowed = new Set(viewerPref.cleanlinessLevels);
      rules.push({
        key: 'cleanlinessLevels',
        matches: (c) => {
          const val = c.lifestyle?.cleanliness?.cleanlinessLevel;
          return val ? allowed.has(val) : true;
        },
      });
    }

    if (viewerPref.sleepPatterns && viewerPref.sleepPatterns.length > 0) {
      const allowed = new Set(viewerPref.sleepPatterns);
      rules.push({
        key: 'sleepPatterns',
        matches: (c) => {
          const val = c.lifestyle?.sleep?.sleepPattern;
          return val ? allowed.has(val) : true;
        },
      });
    }

    if (viewerPref.householdVibes && viewerPref.householdVibes.length > 0) {
      const allowed = new Set(viewerPref.householdVibes);
      rules.push({
        key: 'householdVibes',
        matches: (c) => {
          const val = c.lifestyle?.household?.householdVibe;
          return val ? allowed.has(val) : true;
        },
      });
    }

    if (viewerPref.guestFrequencies && viewerPref.guestFrequencies.length > 0) {
      const allowed = new Set(viewerPref.guestFrequencies);
      rules.push({
        key: 'guestFrequencies',
        matches: (c) => {
          const val = c.lifestyle?.social?.guestFrequency;
          return val ? allowed.has(val) : true;
        },
      });
    }

    if (viewerPref.verifiedOnly === true) {
      rules.push({
        key: 'verifiedOnly',
        matches: (c) => c.card.verificationBadge !== 'UNVERIFIED',
      });
    }

    if (typeof viewerPref.maxAgeGap === 'number' && viewerPref.maxAgeGap > 0 && viewerAge > 0) {
      const maxGap = viewerPref.maxAgeGap;
      rules.push({
        key: 'maxAgeGap',
        matches: (c) => c.age > 0 && Math.abs(viewerAge - c.age) <= maxGap,
      });
    }

    const prefInterests =
      viewerPref.preferredInterests && viewerPref.preferredInterests.length > 0
        ? viewerPref.preferredInterests
        : [];
    if (prefInterests.length > 0) {
      const targetSet = new Set(prefInterests.map((i) => i.toLowerCase()));
      rules.push({
        key: 'preferredInterests',
        matches: (c) => c.interests.some((i) => targetSet.has(i.toLowerCase())),
      });
    } else if (viewerInterests.length > 0 && rules.length > 0) {
      // If other filters are active and viewer has profile interests, treat overlap as lowest-priority soft filter
      const targetSet = new Set(viewerInterests.map((i) => i.toLowerCase()));
      rules.push({
        key: 'interests',
        matches: (c) => c.interests.some((i) => targetSet.has(i.toLowerCase())),
      });
    }

    return rules;
  }

  /**
   * Lists active profiles excluding self, matched partners, and blocked users.
   * Enforces hard filters (gender, distance) strictly; applies soft preferences with step-by-step
   * relaxation when strict matches are empty; ranks candidates matching more preferences higher.
   */
  static getFeed(
    userId?: string,
    opts?: { maxDistanceKm?: number | null }
  ): {
    cards: DiscoveryCardItem[];
    hasMore: boolean;
    viewerHasLocation: boolean;
    viewerNeedsLocationReselect: boolean;
    activeMaxDistanceKm: number | null;
    relaxedFiltersApplied: boolean;
    relaxedFilters: string[];
  } {
    const userProfile = userId ? db.userProfiles.get(userId) : undefined;
    const userLifestyle = userId ? db.lifestyleProfiles.get(userId) : undefined;
    const viewerPref = userId
      ? (db.userPreferences.get(userId) || PreferencesService.migrateFromProfileAndLifestyle(userId))
      : undefined;
    const viewerLocation: ProfileLocationRecord | undefined = userProfile
      ? userProfile.location ||
        LocationService.normalizeProfileLocation(
          undefined,
          (userProfile as any).preferredLocations,
          userProfile.preferredSuburbs
        )
      : undefined;

    const requestedMaxDistance =
      opts && opts.maxDistanceKm !== undefined
        ? opts.maxDistanceKm
        : (viewerPref?.maxDistanceKm ?? null);
    const activeMaxDistanceKm =
      typeof requestedMaxDistance === 'number' &&
      Number.isFinite(requestedMaxDistance) &&
      requestedMaxDistance > 0 &&
      requestedMaxDistance <= 100
        ? requestedMaxDistance
        : null;

    const effectivePrefGender =
      viewerPref?.preferredGender || userProfile?.preferredGender || 'ANY';

    const matchedPartnerIds = new Set<string>();
    const blockedUserIds = new Set<string>();
    if (userId) {
      for (const m of db.matches) {
        if (m.status === 'ACTIVE') {
          if (m.user1Id === userId) matchedPartnerIds.add(m.user2Id);
          else if (m.user2Id === userId) matchedPartnerIds.add(m.user1Id);
        }
      }
      for (const b of db.userBlocks) {
        if (b.blockerUserId === userId) blockedUserIds.add(b.blockedUserId);
        else if (b.blockedUserId === userId) blockedUserIds.add(b.blockerUserId);
      }
    }

    const userSummary: UserProfileSummary | undefined = userProfile
      ? {
          userId: userProfile.userId,
          displayName: userProfile.displayName,
          gender: userProfile.gender,
          preferredGender: effectivePrefGender,
          modality: userProfile.modality,
          minBudget: userProfile.minBudget,
          maxBudget: userProfile.maxBudget,
          preferredSuburbs: userProfile.preferredSuburbs,
          verificationBadge: userProfile.verificationBadge,
          interests: userProfile.interests || [],
        }
      : undefined;

    const rawCandidates: SoftFilterCandidateMeta[] = [];

    for (const [candidateId, fullCandProfile] of db.userProfiles.entries()) {
      if (userId && candidateId === userId) continue;
      if (matchedPartnerIds.has(candidateId) || blockedUserIds.has(candidateId)) continue;
      const candUser = db.users.get(candidateId);
      if (candUser && candUser.status !== 'ACTIVE') continue;

      // Hard Filter 1: Gender must match exactly unless preferredGender is ANY
      if (userId && effectivePrefGender && effectivePrefGender !== 'ANY') {
        if (fullCandProfile.gender !== effectivePrefGender) {
          continue;
        }
      }

      const fullCandLifestyle = db.lifestyleProfiles.get(candidateId);
      const rawRoom = db.roomListings.get(candidateId);
      const room = rawRoom && isRoomLive(rawRoom) ? rawRoom : undefined;
      const candAge = fullCandProfile.birthDate ? this.calculateAge(fullCandProfile.birthDate) : 0;

      let compatibilityScore = 85;
      if (userSummary && userLifestyle && fullCandLifestyle) {
        const candSummary: UserProfileSummary = {
          userId: candidateId,
          displayName: fullCandProfile.displayName,
          gender: fullCandProfile.gender,
          preferredGender: fullCandProfile.preferredGender,
          modality: fullCandProfile.modality,
          minBudget: fullCandProfile.minBudget,
          maxBudget: fullCandProfile.maxBudget,
          preferredSuburbs: fullCandProfile.preferredSuburbs,
          verificationBadge: fullCandProfile.verificationBadge,
          interests: fullCandProfile.interests || [],
        };
        compatibilityScore = ScoringEngine.calculateCompatibility(
          userSummary,
          userLifestyle,
          candSummary,
          fullCandLifestyle
        ).overallScore;
      }

      const candLocation: ProfileLocationRecord | undefined =
        fullCandProfile.location ||
        LocationService.normalizeProfileLocation(
          undefined,
          (fullCandProfile as any).preferredLocations,
          fullCandProfile.preferredSuburbs
        );
      const publicLocation = LocationService.toPublicLocation(candLocation, fullCandProfile.preferredSuburbs);

      rawCandidates.push({
        location: candLocation,
        compatibilityScore,
        lifestyle: fullCandLifestyle,
        minBudget: fullCandProfile.minBudget ?? 0,
        age: candAge,
        interests: fullCandProfile.interests || [],
        card: {
          userId: candidateId,
          displayName: fullCandProfile.displayName,
          age: candAge,
          gender: fullCandProfile.gender,
          occupation: fullCandProfile.occupation,
          collegeOrCompany: fullCandProfile.collegeOrCompany,
          bio: fullCandProfile.bio,
          modality: fullCandProfile.modality,
          preferredGender: fullCandProfile.preferredGender,
          moveInFlexibility: fullCandProfile.moveInFlexibility,
          compatibilityScore,
          verificationBadge: fullCandProfile.verificationBadge,
          photos: fullCandProfile.photos || [],
          topHighlights: fullCandLifestyle ? this.getTopHighlights(fullCandLifestyle) : [],
          location: publicLocation,
          preferredSuburbs: fullCandProfile.preferredSuburbs || [],
          interests: fullCandProfile.interests || [],
          lifestyle: fullCandLifestyle
            ? {
                sleepPattern: fullCandLifestyle.sleep?.sleepPattern,
                cleanlinessLevel: fullCandLifestyle.cleanliness?.cleanlinessLevel,
                dietType: fullCandLifestyle.dietary?.dietType,
                smokingHabit: fullCandLifestyle.substances?.smokingHabit,
                alcoholHabit: fullCandLifestyle.substances?.alcoholHabit,
                householdVibe: fullCandLifestyle.household?.householdVibe,
                guestFrequency: fullCandLifestyle.social?.guestFrequency,
                billsHabit: fullCandLifestyle.household?.billsHabit,
                sharingHabit: fullCandLifestyle.household?.sharingHabit,
                workMode: fullCandLifestyle.work?.workMode,
              }
            : undefined,
          budgetRange: {
            min: fullCandProfile.minBudget,
            max: fullCandProfile.maxBudget,
          },
          hasRoom: Boolean(room),
          roomListing: room
            ? {
                id: room.id,
                roomAvailable: Boolean(room.roomAvailable),
                propertyType: room.propertyType,
                configuration: room.configuration,
                locationLocality: room.locationLocality,
                locationCity: room.locationCity,
                bathroomType: room.bathroomType,
                monthlyRent: room.monthlyRent,
                securityDeposit: room.securityDeposit,
                maintenanceCharges: room.maintenanceCharges,
                utilityBilling: room.utilityBilling,
                availableFrom: room.availableFrom,
                minimumStayMonths: room.minimumStayMonths,
                locationSuburb: room.locationSuburb,
                furnishings: room.furnishings || [],
                parking: room.parking,
                maxOccupants: room.maxOccupants,
                bedsAvailable: room.bedsAvailable,
                petsAllowed: room.petsAllowed,
                entryTimeType: room.entryTimeType,
                entryCurfewTime: room.entryCurfewTime,
                visitorsPolicy: room.visitorsPolicy,
                substancePolicy: room.substancePolicy,
                cookingAllowed: room.cookingAllowed,
                noticePeriodValue: room.noticePeriodValue,
                noticePeriodUnit: room.noticePeriodUnit,
                photos: [...(room.photos || [])].sort((a, b) => a.orderIndex - b.orderIndex),
              }
            : undefined,
        },
      });
    }

    // Hard Filter 2: Distance radius + distance computation (never relaxed)
    const { items: distanceEligible, viewerHasLocation } = LocationService.sortAndFilterByDistance(
      viewerLocation,
      rawCandidates,
      activeMaxDistanceKm
    );

    const viewerAge = userProfile?.birthDate ? this.calculateAge(userProfile.birthDate) : 0;
    const viewerInterests = userProfile?.interests || [];
    const softRules = userId
      ? this.buildSoftPreferenceRules(viewerPref, viewerAge, viewerInterests)
      : [];

    let selectedCandidates = distanceEligible;
    const relaxedFilters: string[] = [];

    if (softRules.length > 0 && distanceEligible.length > 0) {
      let activeCount = softRules.length;
      while (activeCount >= 0) {
        const activeSubset = softRules.slice(0, activeCount);
        const tier = distanceEligible.filter((cand) =>
          activeSubset.every((rule) => rule.matches(cand))
        );
        if (tier.length > 0 || activeCount === 0) {
          selectedCandidates = tier.length > 0 ? tier : distanceEligible;
          for (let i = activeCount; i < softRules.length; i++) {
            relaxedFilters.push(softRules[i].key);
          }
          break;
        }
        activeCount--;
      }
    }

    const interestSignalSet = new Set(
      (
        (viewerPref?.preferredInterests && viewerPref.preferredInterests.length > 0
          ? viewerPref.preferredInterests
          : viewerInterests) || []
      ).map((i) => i.toLowerCase())
    );

    const distanceOrderIndex = new Map<string, number>();
    distanceEligible.forEach((item, idx) => {
      distanceOrderIndex.set(item.card.userId, idx);
    });

    const ranked = selectedCandidates.map((cand) => {
      let preferenceMatches = 0;
      for (const rule of softRules) {
        if (rule.matches(cand)) preferenceMatches++;
      }
      const sharedInterestsCount =
        interestSignalSet.size > 0
          ? cand.interests.filter((i) => interestSignalSet.has(i.toLowerCase())).length
          : 0;
      return {
        cand,
        preferenceMatches,
        sharedInterestsCount,
        distIdx: distanceOrderIndex.get(cand.card.userId) ?? Number.MAX_SAFE_INTEGER,
      };
    });

    ranked.sort((a, b) => {
      // Keep profiles with no coordinates last in unfiltered views
      const aHasDist = a.cand.distanceKm !== undefined;
      const bHasDist = b.cand.distanceKm !== undefined;
      if (viewerHasLocation && aHasDist !== bHasDist) {
        return aHasDist ? -1 : 1;
      }
      // Rank candidates matching more preferences higher
      if (b.preferenceMatches !== a.preferenceMatches) {
        return b.preferenceMatches - a.preferenceMatches;
      }
      if (b.sharedInterestsCount !== a.sharedInterestsCount) {
        return b.sharedInterestsCount - a.sharedInterestsCount;
      }
      return a.distIdx - b.distIdx;
    });

    const cards: DiscoveryCardItem[] = ranked.map((entry) => ({
      ...entry.cand.card,
      ...(entry.cand.distanceKm !== undefined ? { distanceKm: entry.cand.distanceKm } : {}),
      ...(softRules.length > 0
        ? { preferenceMatches: entry.preferenceMatches, totalPreferences: softRules.length }
        : {}),
    }));

    return {
      cards,
      hasMore: false,
      viewerHasLocation,
      viewerNeedsLocationReselect: Boolean(viewerLocation?.needsReselect),
      activeMaxDistanceKm,
      relaxedFiltersApplied: relaxedFilters.length > 0,
      relaxedFilters,
    };
  }

  /**
   * Records swipe decision and checks for mutual match.
   */
  static swipe(
    actorUserId: string,
    candidateUserId: string,
    action: 'LIKE' | 'PASS' | 'SUPERLIKE'
  ): SwipeResponse {
    if (actorUserId === candidateUserId) {
      throw new BadRequestError('Cannot swipe on your own profile');
    }

    const candidateUser = db.users.get(candidateUserId);
    if (!candidateUser || candidateUser.status !== 'ACTIVE') {
      throw new NotFoundError('Candidate is no longer active on Buddy');
    }

    // Access control: expressing positive interest requires ONLY Name, Gender, Profile Photo, and Living Modality
    if (action === 'LIKE' || action === 'SUPERLIKE') {
      const actorProfile = db.userProfiles.get(actorUserId);
      const missingFields = getMissingBasicFields(actorProfile);
      if (missingFields.length > 0) {
        throw new RegistrationIncompleteError(
          `Complete your basic details to match and chat. Missing: ${missingFields.join(', ')}`,
          missingFields.map((name) => ({ name, reason: 'Required' }))
        );
      }
    }

    // Rate Limiting (60/min)
    const now = Date.now();
    const timestamps = db.swipeTimestamps.get(actorUserId) || [];
    const recent = timestamps.filter((t) => now - t < 60000);
    if (recent.length >= this.SWIPE_RATE_LIMIT) {
      throw new RateLimitError('Swipe limit exceeded (60 per minute). Please slow down.');
    }
    recent.push(now);
    db.swipeTimestamps.set(actorUserId, recent);

    // Record or update swipe
    const existingIndex = db.discoverySwipes.findIndex(
      (s) => s.actorUserId === actorUserId && s.targetUserId === candidateUserId
    );
    if (existingIndex !== -1) {
      db.discoverySwipes[existingIndex].action = action;
    } else {
      db.discoverySwipes.push({
        id: crypto.randomUUID(),
        actorUserId,
        targetUserId: candidateUserId,
        action,
        createdAt: new Date(),
      });
    }

    // Mutual match check
    if (action === 'LIKE' || action === 'SUPERLIKE') {
      const reciprocalSwipe = db.discoverySwipes.find(
        (s) =>
          s.actorUserId === candidateUserId &&
          s.targetUserId === actorUserId &&
          (s.action === 'LIKE' || s.action === 'SUPERLIKE')
      );

      if (reciprocalSwipe) {
        // Canonical ordering: user1_id < user2_id
        const [user1Id, user2Id] =
          actorUserId < candidateUserId
            ? [actorUserId, candidateUserId]
            : [candidateUserId, actorUserId];

        let match = db.matches.find((m) => m.user1Id === user1Id && m.user2Id === user2Id);

        if (!match) {
          // Calculate score when both users have lifestyle profiles; default to 85 otherwise (e.g. minimal basic-only profile)
          const u1Profile = db.userProfiles.get(user1Id)!;
          const u1Life = db.lifestyleProfiles.get(user1Id);
          const u2Profile = db.userProfiles.get(user2Id)!;
          const u2Life = db.lifestyleProfiles.get(user2Id);

          let compatibilityScore = 85;
          if (u1Profile && u2Profile && u1Life && u2Life) {
            compatibilityScore = ScoringEngine.calculateCompatibility(
              {
                userId: user1Id,
                displayName: u1Profile.displayName,
                gender: u1Profile.gender,
                preferredGender: u1Profile.preferredGender,
                modality: u1Profile.modality,
                minBudget: u1Profile.minBudget,
                maxBudget: u1Profile.maxBudget,
              },
              u1Life,
              {
                userId: user2Id,
                displayName: u2Profile.displayName,
                gender: u2Profile.gender,
                preferredGender: u2Profile.preferredGender,
                modality: u2Profile.modality,
                minBudget: u2Profile.minBudget,
                maxBudget: u2Profile.maxBudget,
              },
              u2Life
            ).overallScore;
          }

          match = {
            id: crypto.randomUUID(),
            user1Id,
            user2Id,
            compatibilityScore,
            status: 'ACTIVE',
            matchedAt: new Date(),
            updatedAt: new Date(),
          };
          db.matches.push(match);

          // Create conversation
          const conversation = {
            id: crypto.randomUUID(),
            matchId: match.id,
            user1Id,
            user2Id,
            status: 'ACTIVE' as const,
            lastMessageAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          db.conversations.push(conversation);

          return {
            isMutualMatch: true,
            matchId: match.id,
            conversationId: conversation.id,
          };
        } else {
          match.status = 'ACTIVE';
          const conv = db.conversations.find((c) => c.matchId === match!.id);
          return {
            isMutualMatch: true,
            matchId: match.id,
            conversationId: conv ? conv.id : undefined,
          };
        }
      }
    }

    return { isMutualMatch: false };
  }

  /**
   * Rewinds immediately preceding swipe action (max 1 per session).
   */
  static rewind(userId: string): RewindResponse {
    const rewinds = db.rewindsUsed.get(userId) || 0;
    if (rewinds >= 1) {
      throw new BadRequestError('Rewind limit reached: maximum 1 rewind allowed per session');
    }

    // Find the latest swipe by this user
    const userSwipes = db.discoverySwipes
      .filter((s) => s.actorUserId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const lastSwipe = userSwipes[0];
    if (!lastSwipe) {
      throw new NotFoundError('No swipe action found to rewind');
    }

    // Check if it created a match
    const isMatched = db.matches.some(
      (m) =>
        m.status === 'ACTIVE' &&
        ((m.user1Id === userId && m.user2Id === lastSwipe.targetUserId) ||
          (m.user2Id === userId && m.user1Id === lastSwipe.targetUserId))
    );

    if (isMatched) {
      throw new BadRequestError('Cannot rewind a profile that resulted in an active mutual match');
    }

    // Delete swipe record
    const idx = db.discoverySwipes.findIndex((s) => s.id === lastSwipe.id);
    if (idx !== -1) {
      db.discoverySwipes.splice(idx, 1);
    }

    db.rewindsUsed.set(userId, rewinds + 1);

    return {
      success: true,
      rewoundCandidateId: lastSwipe.targetUserId,
      remainingRewinds: 0,
    };
  }

  /**
   * Get 7-vector compatibility breakdown for a specific candidate.
   */
  static getCompatibilityBreakdown(userId: string, candidateId: string): CompatibilityResult {
    const uProfile = db.userProfiles.get(userId);
    const uLife = db.lifestyleProfiles.get(userId);
    const cProfile = db.userProfiles.get(candidateId);
    const cLife = db.lifestyleProfiles.get(candidateId);

    if (!uProfile || !uLife || !cProfile || !cLife) {
      throw new NotFoundError('Profile data incomplete for compatibility calculation');
    }

    return ScoringEngine.calculateCompatibility(
      {
        userId,
        displayName: uProfile.displayName,
        gender: uProfile.gender,
        preferredGender: uProfile.preferredGender,
        modality: uProfile.modality,
        minBudget: uProfile.minBudget,
        maxBudget: uProfile.maxBudget,
      },
      uLife,
      {
        userId: candidateId,
        displayName: cProfile.displayName,
        gender: cProfile.gender,
        preferredGender: cProfile.preferredGender,
        modality: cProfile.modality,
        minBudget: cProfile.minBudget,
        maxBudget: cProfile.maxBudget,
      },
      cLife
    );
  }
}
