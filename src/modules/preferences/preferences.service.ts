import { db } from '../../database/in-memory-db.ts';
import { NotFoundError } from '../../common/errors/problem-details.ts';
import type { LifestyleProfile, UserPreferences } from '../matching/matching.types.ts';

export class PreferencesService {
  static getLifestyle(userId: string): LifestyleProfile {
    const lifestyle = db.lifestyleProfiles.get(userId);
    if (!lifestyle) {
      throw new NotFoundError('Lifestyle profile not found for user');
    }
    return lifestyle;
  }

  static updateLifestyle(
    userId: string,
    data: Omit<LifestyleProfile, 'userId'>
  ): LifestyleProfile {
    const user = db.users.get(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const lifestyle: LifestyleProfile = {
      userId,
      sleep: data.sleep,
      cleanliness: data.cleanliness,
      dietary: data.dietary,
      social: data.social,
      substances: data.substances,
      financial: data.financial,
      work: data.work,
      household: data.household,
    };

    db.lifestyleProfiles.set(userId, lifestyle);

    // Migration helper: If user had dealbreakers set in their lifestyle update,
    // automatically migrate them into their UserPreferences record
    this.syncDealbreakersToPreferences(userId, lifestyle);

    return lifestyle;
  }

  static getPreferences(userId: string): UserPreferences {
    let pref = db.userPreferences.get(userId);
    if (!pref) {
      pref = this.migrateFromProfileAndLifestyle(userId);
      db.userPreferences.set(userId, pref);
    }
    return pref;
  }

  static updatePreferences(userId: string, data: Partial<UserPreferences>): UserPreferences {
    const current = this.getPreferences(userId);
    let nextMaxDistance = current.maxDistanceKm;
    if (Object.prototype.hasOwnProperty.call(data, 'maxDistanceKm')) {
      const rawDist = data.maxDistanceKm;
      if (rawDist === null || rawDist === undefined) {
        nextMaxDistance = null;
      } else {
        const num = Number(rawDist);
        nextMaxDistance = Number.isFinite(num) && num >= 10 && num <= 100 ? Math.round(num) : null;
      }
    }
    let nextMaxAgeGap = current.maxAgeGap;
    if (Object.prototype.hasOwnProperty.call(data, 'maxAgeGap')) {
      const rawGap = data.maxAgeGap;
      if (rawGap === null || rawGap === undefined || (rawGap as any) === '') {
        nextMaxAgeGap = null;
      } else {
        const gapNum = Number(rawGap);
        nextMaxAgeGap = Number.isFinite(gapNum) && gapNum > 0 ? Math.round(gapNum) : null;
      }
    }
    const nextModalities = Array.isArray(data.modalities)
      ? data.modalities
      : Array.isArray((data as any).preferredModalities)
        ? (data as any).preferredModalities
        : current.modalities;

    const updated: UserPreferences = {
      ...current,
      ...data,
      modalities: nextModalities,
      maxDistanceKm: nextMaxDistance,
      maxAgeGap: nextMaxAgeGap,
      userId,
      updatedAt: new Date(),
    };
    db.userPreferences.set(userId, updated);

    if (data.preferredGender) {
      const profile = db.userProfiles.get(userId);
      if (profile && profile.preferredGender !== data.preferredGender) {
        profile.preferredGender = data.preferredGender;
        profile.updatedAt = new Date();
      }
    }
    return updated;
  }

  static migrateFromProfileAndLifestyle(userId: string): UserPreferences {
    const profile = db.userProfiles.get(userId);
    const lifestyle = db.lifestyleProfiles.get(userId);

    const pref: UserPreferences = {
      userId,
      preferredGender: profile?.preferredGender || 'ANY',
      updatedAt: new Date(),
    };

    if (lifestyle) {
      // Migrate former substances dealbreaker
      if (lifestyle.substances?.isDealbreaker && lifestyle.substances.smokingHabit) {
        pref.smokingHabits = [lifestyle.substances.smokingHabit];
      }
      // Migrate former dietary dealbreaker
      if (lifestyle.dietary?.isDealbreaker) {
        if (lifestyle.dietary.kitchenPolicy === 'VEG_ONLY_KITCHEN' || lifestyle.dietary.dietType === 'STRICT_VEGETARIAN') {
          pref.dietaryTypes = ['STRICT_VEGETARIAN', 'EGGETARIAN'];
        } else if (lifestyle.dietary.dietType) {
          pref.dietaryTypes = [lifestyle.dietary.dietType];
        }
      }
      // Migrate former sleep dealbreaker
      if (lifestyle.sleep?.isDealbreaker && lifestyle.sleep.sleepPattern) {
        pref.sleepPatterns = [lifestyle.sleep.sleepPattern];
      }
      // Migrate former cleanliness dealbreaker
      if (lifestyle.cleanliness?.isDealbreaker && lifestyle.cleanliness.cleanlinessLevel) {
        pref.cleanlinessLevels = [lifestyle.cleanliness.cleanlinessLevel];
      }
      // Migrate former household vibe dealbreaker
      if (lifestyle.household?.isDealbreaker && lifestyle.household.householdVibe) {
        pref.householdVibes = [lifestyle.household.householdVibe];
      }
      // Migrate former guest frequency dealbreaker
      if (lifestyle.social?.isDealbreaker && lifestyle.social.guestFrequency) {
        pref.guestFrequencies = [lifestyle.social.guestFrequency];
      }
    }

    return pref;
  }

  static syncDealbreakersToPreferences(userId: string, lifestyle: LifestyleProfile): void {
    const pref = this.getPreferences(userId);
    let changed = false;

    if (lifestyle.substances?.isDealbreaker && lifestyle.substances.smokingHabit) {
      pref.smokingHabits = [lifestyle.substances.smokingHabit];
      changed = true;
    }
    if (lifestyle.dietary?.isDealbreaker) {
      if (lifestyle.dietary.kitchenPolicy === 'VEG_ONLY_KITCHEN' || lifestyle.dietary.dietType === 'STRICT_VEGETARIAN') {
        pref.dietaryTypes = ['STRICT_VEGETARIAN', 'EGGETARIAN'];
      } else if (lifestyle.dietary.dietType) {
        pref.dietaryTypes = [lifestyle.dietary.dietType];
      }
      changed = true;
    }
    if (lifestyle.sleep?.isDealbreaker && lifestyle.sleep.sleepPattern) {
      pref.sleepPatterns = [lifestyle.sleep.sleepPattern];
      changed = true;
    }
    if (lifestyle.cleanliness?.isDealbreaker && lifestyle.cleanliness.cleanlinessLevel) {
      pref.cleanlinessLevels = [lifestyle.cleanliness.cleanlinessLevel];
      changed = true;
    }
    if (lifestyle.household?.isDealbreaker && lifestyle.household.householdVibe) {
      pref.householdVibes = [lifestyle.household.householdVibe];
      changed = true;
    }
    if (lifestyle.social?.isDealbreaker && lifestyle.social.guestFrequency) {
      pref.guestFrequencies = [lifestyle.social.guestFrequency];
      changed = true;
    }

    if (changed) {
      pref.updatedAt = new Date();
      db.userPreferences.set(userId, pref);
    }
  }
}
