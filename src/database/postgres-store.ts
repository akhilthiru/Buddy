import type { Pool as PgPool, PoolClient } from 'pg';
import { env } from '../config/env.ts';
import { DatabaseMigrator } from './migrator.ts';
import { seedDevelopmentData } from './seeds.ts';
import type { InMemoryDb, DbUser, DbUserProfile, DbRoomListing } from './in-memory-db.ts';
import type { LifestyleProfile, UserPreferences } from '../modules/matching/matching.types.ts';
import { LocationService } from '../modules/locations/location.service.ts';

function toDateStr(val: Date | string | null | undefined): string {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return String(val).split('T')[0];
}

function toNullIfEmpty(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Populates demo or development seed data during startup when enabled.
 * In production, SEED_DEMO_DATA=true idempotently seeds the 20 demo profiles
 * even if initial OTP sign-in rows already exist without profiles.
 */
export async function applyStartupSeedIfNeeded(targetDb: InMemoryDb): Promise<boolean> {
  const isProduction = (process.env.NODE_ENV || env.NODE_ENV) === 'production';
  const seedDemoFlag = process.env.SEED_DEMO_DATA === 'true' || env.SEED_DEMO_DATA;

  if (seedDemoFlag) {
    const { hasDemoAccountsSeeded, seedDemoData } = await import('./seed-demo.ts');
    if (!hasDemoAccountsSeeded(targetDb)) {
      const summary = seedDemoData(targetDb);
      console.log(
        `✔ Seeded ${summary.usersCount} demo profiles (${summary.roomsCount} rooms, ${summary.conversationsCount} conversations) via SEED_DEMO_DATA.`
      );
      return true;
    }
    return false;
  }

  if (!isProduction && targetDb.users.size === 0) {
    seedDevelopmentData();
    return true;
  }

  return false;
}

class PostgresStore {
  private pool: PgPool | null = null;
  private enabled = false;
  private flushChain: Promise<void> = Promise.resolve();

  isEnabled(): boolean {
    return this.enabled && this.pool !== null;
  }

  async initAndHydrate(db: InMemoryDb): Promise<boolean> {
    if (env.NODE_ENV === 'test') {
      this.enabled = false;
      return false;
    }

    const migrated = await DatabaseMigrator.runUp();
    if (!migrated) {
      if (env.NODE_ENV === 'production') {
        throw new Error('Fatal: PostgreSQL connection failed in production environment.');
      }
      this.enabled = false;
      seedDevelopmentData();
      return false;
    }

    const { Pool } = await import('pg');
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
    });
    await this.pool.query('SELECT 1');
    this.enabled = true;

    await this.hydrate(db);

    if (await applyStartupSeedIfNeeded(db)) {
      await this.syncAll(db);
    }

    return true;
  }

  async close(): Promise<void> {
    await this.flushChain.catch(() => {});
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    this.enabled = false;
  }

  async hydrate(db: InMemoryDb): Promise<void> {
    if (!this.pool) return;
    db.reset();

    const [
      usersRes,
      otpsRes,
      instRes,
      profilesRes,
      suburbsRes,
      photosRes,
      lifestyleRes,
      prefsRes,
      roomsRes,
      roomPhotosRes,
      swipesRes,
      convsRes,
      msgsRes,
      blocksRes,
      reportsRes,
      refreshRes,
    ] = await Promise.all([
      this.pool.query('SELECT * FROM users'),
      this.pool.query('SELECT * FROM auth_otps ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM institution_verifications ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM user_profiles'),
      this.pool.query('SELECT * FROM profile_preferred_suburbs ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM profile_photos ORDER BY order_index ASC'),
      this.pool.query('SELECT * FROM lifestyle_profiles'),
      this.pool.query('SELECT * FROM user_preferences'),
      this.pool.query('SELECT * FROM room_listings'),
      this.pool.query('SELECT * FROM room_photos ORDER BY order_index ASC'),
      this.pool.query('SELECT * FROM discovery_swipes ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM conversations ORDER BY last_message_at DESC'),
      this.pool.query('SELECT * FROM messages ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM user_blocks ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM user_reports ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM refresh_tokens ORDER BY created_at ASC'),
    ]);

    for (const r of usersRes.rows) {
      const user: DbUser = {
        id: r.id,
        phoneHash: r.phone_hash,
        phoneEncrypted: Buffer.isBuffer(r.phone_encrypted)
          ? r.phone_encrypted
          : Buffer.from(r.phone_encrypted),
        status: r.status,
        lastSeenAt: r.last_seen_at ? new Date(r.last_seen_at) : undefined,
        createdAt: new Date(r.created_at),
        updatedAt: new Date(r.updated_at),
      };
      db.users.set(user.id, user);
      if (typeof r.rewinds_used === 'number' && r.rewinds_used > 0) {
        db.rewindsUsed.set(user.id, r.rewinds_used);
      }
    }

    for (const r of otpsRes.rows) {
      db.authOtps.push({
        id: r.id,
        phoneHash: r.phone_hash,
        otpHash: r.otp_hash,
        attemptsCount: r.attempts_count,
        expiresAt: new Date(r.expires_at),
        verifiedAt: r.verified_at ? new Date(r.verified_at) : undefined,
        createdAt: new Date(r.created_at),
      });
    }

    for (const r of instRes.rows) {
      db.institutionVerifications.push({
        id: r.id,
        userId: r.user_id,
        emailHash: r.email_hash,
        emailMasked: r.email_masked,
        institutionType: r.institution_type,
        institutionName: r.institution_name,
        domain: r.domain,
        status: r.status,
        tokenHash: r.token_hash,
        expiresAt: new Date(r.expires_at),
        verifiedAt: r.verified_at ? new Date(r.verified_at) : undefined,
        createdAt: new Date(r.created_at),
      });
    }

    const suburbsByUser = new Map<string, any[]>();
    for (const r of suburbsRes.rows) {
      const list = suburbsByUser.get(r.user_id) || [];
      list.push(r.suburb_code);
      suburbsByUser.set(r.user_id, list);
    }

    const photosByUser = new Map<string, DbUserProfile['photos']>();
    for (const r of photosRes.rows) {
      const list = photosByUser.get(r.user_id) || [];
      list.push({
        id: r.id,
        photoUrl: r.photo_url,
        orderIndex: r.order_index,
        isPrimary: Boolean(r.is_primary),
      });
      photosByUser.set(r.user_id, list);
    }

    for (const r of profilesRes.rows) {
      const migratedLocation = r.location_display_name
        ? {
            displayName: r.location_display_name,
            area: r.location_area || r.location_display_name,
            city: r.location_city || '',
            latitude: typeof r.location_lat === 'number' ? r.location_lat : null,
            longitude: typeof r.location_lng === 'number' ? r.location_lng : null,
            provider: r.location_provider || 'postgres',
            providerPlaceId: r.location_place_id || '',
            needsReselect: Boolean(r.location_needs_reselect),
          }
        : LocationService.normalizeProfileLocation(
            undefined,
            Array.isArray(r.preferred_locations) ? r.preferred_locations : undefined,
            suburbsByUser.get(r.user_id) || []
          );

      const profile: DbUserProfile = {
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name || '',
        gender: r.gender || '',
        birthDate: r.birth_date ? new Date(r.birth_date) : new Date('1998-05-15'),
        occupation: r.occupation || '',
        collegeOrCompany: r.college_or_company ?? undefined,
        bio: r.bio ?? undefined,
        modality: r.modality || '',
        preferredGender: r.preferred_gender || 'ANY',
        minBudget: r.min_budget ?? 3000,
        maxBudget: r.max_budget ?? 9500,
        moveInFlexibility: r.move_in_flexibility || 'WITHIN_1_MONTH',
        verificationBadge: r.verification_badge || 'UNVERIFIED',
        avatarUrl: r.avatar_url ?? undefined,
        isOnboardingCompleted: Boolean(r.is_onboarding_completed),
        registrationWizardDismissed: Boolean(r.registration_wizard_dismissed),
        location: migratedLocation,
        preferredSuburbs: (suburbsByUser.get(r.user_id) || []) as any,
        interests: Array.isArray(r.interests) ? r.interests : [],
        photos: photosByUser.get(r.user_id) || [],
        createdAt: new Date(r.created_at),
        updatedAt: new Date(r.updated_at),
      };
      if (Array.isArray(r.preferred_locations) && r.preferred_locations.length > 0) {
        (profile as any).preferredLocations = r.preferred_locations;
      }
      db.userProfiles.set(profile.userId, profile);
    }

    for (const r of lifestyleRes.rows) {
      const life: LifestyleProfile = {
        userId: r.user_id,
        sleep: {
          sleepPattern: r.sleep_pattern,
          shiftSchedule: r.shift_schedule,
          noiseSensitivity: r.noise_sensitivity,
          isDealbreaker: Boolean(r.is_sleep_dealbreaker),
        },
        cleanliness: {
          cleanlinessLevel: r.cleanliness_level,
          kitchenSinkRule: r.kitchen_sink_rule,
          maidPreference: r.maid_preference,
          isDealbreaker: Boolean(r.is_cleanliness_dealbreaker),
        },
        dietary: {
          dietType: r.diet_type,
          kitchenPolicy: r.kitchen_policy,
          isDealbreaker: Boolean(r.is_dietary_dealbreaker),
        },
        social: {
          guestFrequency: r.guest_frequency,
          overnightGuestPolicy: r.overnight_guest_policy,
          partyPreference: r.party_preference,
          isDealbreaker: Boolean(r.is_social_dealbreaker),
        },
        substances: {
          smokingHabit: r.smoking_habit,
          ...(r.alcohol_habit ? { alcoholHabit: r.alcohol_habit } : {}),
          isDealbreaker: Boolean(r.is_substances_dealbreaker),
        } as any,
        financial: {
          rentPaymentHabit: r.rent_payment_habit,
          acBillSplit: r.ac_bill_split,
          groceryTracking: r.grocery_tracking,
          isDealbreaker: Boolean(r.is_financial_dealbreaker),
        },
        work: {
          workMode: r.work_mode,
          callFrequency: r.call_frequency,
          workspacePreference: r.workspace_preference,
          isDealbreaker: Boolean(r.is_work_dealbreaker),
        },
        ...(r.household_vibe || r.bills_habit || r.sharing_habit
          ? {
              household: {
                householdVibe: r.household_vibe,
                billsHabit: r.bills_habit,
                sharingHabit: r.sharing_habit,
                isDealbreaker: Boolean(r.is_household_dealbreaker),
              },
            }
          : {}),
      };
      db.lifestyleProfiles.set(r.user_id, life);
    }

    for (const r of prefsRes.rows) {
      const pref: UserPreferences = {
        userId: r.user_id,
        ...(r.preferred_gender ? { preferredGender: r.preferred_gender } : {}),
        ...(r.preferred_modalities ? { modalities: r.preferred_modalities } : {}),
        ...(r.min_budget !== null ? { minBudget: r.min_budget } : {}),
        ...(r.max_budget !== null ? { maxBudget: r.max_budget } : {}),
        ...(r.preferred_suburbs ? { preferredSuburbs: r.preferred_suburbs } : {}),
        ...(r.max_distance_km !== undefined && r.max_distance_km !== null ? { maxDistanceKm: r.max_distance_km } : {}),
        ...(r.sleep_patterns ? { sleepPatterns: r.sleep_patterns } : {}),
        ...(r.cleanliness_levels ? { cleanlinessLevels: r.cleanliness_levels } : {}),
        ...(r.dietary_types ? { dietaryTypes: r.dietary_types } : {}),
        ...(r.smoking_habits ? { smokingHabits: r.smoking_habits } : {}),
        ...(r.alcohol_habits ? { alcoholHabits: r.alcohol_habits } : {}),
        ...(r.household_vibes ? { householdVibes: r.household_vibes } : {}),
        ...(r.guest_frequencies ? { guestFrequencies: r.guest_frequencies } : {}),
        ...(r.max_age_gap !== null ? { maxAgeGap: r.max_age_gap } : {}),
        ...(r.verified_only !== null ? { verifiedOnly: Boolean(r.verified_only) } : {}),
        updatedAt: new Date(r.updated_at),
      };
      db.userPreferences.set(r.user_id, pref);
    }

    const roomPhotosByListing = new Map<string, DbRoomListing['photos']>();
    for (const r of roomPhotosRes.rows) {
      const list = roomPhotosByListing.get(r.room_listing_id) || [];
      list.push({
        id: r.id,
        photoUrl: r.photo_url,
        orderIndex: r.order_index,
      });
      roomPhotosByListing.set(r.room_listing_id, list);
    }

    for (const r of roomsRes.rows) {
      const room: DbRoomListing = {
        id: r.id,
        userId: r.user_id,
        roomAvailable: Boolean(r.room_available),
        propertyType: r.property_type ?? undefined,
        configuration: r.configuration ?? undefined,
        locationLocality: r.location_locality ?? undefined,
        locationCity: r.location_city ?? undefined,
        sharingCount: r.sharing_count ?? undefined,
        bathroomType: r.bathroom_type ?? undefined,
        monthlyRent: r.monthly_rent ?? 0,
        securityDeposit: r.security_deposit ?? 0,
        maintenanceCharges: r.maintenance_charges ?? undefined,
        utilityBilling: r.utility_billing ?? undefined,
        availableFrom: toDateStr(r.available_from),
        minimumStayMonths: r.minimum_stay_months ?? undefined,
        locationSuburb: (r.location_suburb || 'KAZHAKKOOTTAM') as any,
        amenities: Array.isArray(r.amenities) ? r.amenities : [],
        furnishings: Array.isArray(r.furnishings) ? r.furnishings : [],
        parking: r.parking ?? undefined,
        maxOccupants: r.max_occupants ?? undefined,
        bedsAvailable: r.beds_available ?? undefined,
        petsAllowed: r.pets_allowed === null ? undefined : Boolean(r.pets_allowed),
        entryTimeType: r.entry_time_type ?? undefined,
        entryCurfewTime: r.entry_curfew_time ?? undefined,
        visitorsPolicy: r.visitors_policy ?? undefined,
        substancePolicy: r.substance_policy ?? undefined,
        cookingAllowed: r.cooking_allowed === null ? undefined : Boolean(r.cooking_allowed),
        noticePeriodValue: r.notice_period_value ?? undefined,
        noticePeriodUnit: r.notice_period_unit ?? undefined,
        photos: roomPhotosByListing.get(r.id) || [],
        createdAt: new Date(r.created_at),
        updatedAt: new Date(r.updated_at),
      };
      db.roomListings.set(room.userId, room);
    }

    for (const r of swipesRes.rows) {
      db.discoverySwipes.push({
        id: r.id,
        actorUserId: r.actor_user_id,
        targetUserId: r.target_user_id,
        action: r.action,
        createdAt: new Date(r.created_at),
      });
    }

    for (const r of convsRes.rows) {
      db.conversations.push({
        id: r.id,
        user1Id: r.user1_id,
        user2Id: r.user2_id,
        status: r.status,
        hiddenForUserIds: Array.isArray(r.hidden_for_user_ids) ? r.hidden_for_user_ids : [],
        lastMessageAt: new Date(r.last_message_at),
        createdAt: new Date(r.created_at),
        updatedAt: new Date(r.updated_at),
      });
    }

    for (const r of msgsRes.rows) {
      db.messages.push({
        id: r.id,
        conversationId: r.conversation_id,
        senderUserId: r.sender_user_id,
        content: r.content,
        status: r.status,
        createdAt: new Date(r.created_at),
        readAt: r.read_at ? new Date(r.read_at) : undefined,
        warningNotice: r.warning_notice ?? undefined,
      });
    }

    for (const r of blocksRes.rows) {
      db.userBlocks.push({
        id: r.id,
        blockerUserId: r.blocker_user_id,
        blockedUserId: r.blocked_user_id,
        reason: r.reason ?? undefined,
        createdAt: new Date(r.created_at),
      });
    }

    for (const r of reportsRes.rows) {
      db.userReports.push({
        id: r.id,
        reporterUserId: r.reporter_user_id,
        reportedUserId: r.reported_user_id,
        category: r.category,
        details: r.details,
        status: r.status,
        createdAt: new Date(r.created_at),
        actionedAt: r.actioned_at ? new Date(r.actioned_at) : undefined,
      });
    }

    for (const r of refreshRes.rows) {
      db.refreshTokens.push({
        id: r.id,
        userId: r.user_id,
        tokenHash: r.token_hash,
        familyId: r.family_id,
        isRevoked: Boolean(r.is_revoked),
        expiresAt: new Date(r.expires_at),
        createdAt: new Date(r.created_at),
      });
    }

    console.log(
      `✔ Hydrated InMemoryDb from PostgreSQL (${db.users.size} users, ${db.userProfiles.size} profiles, ${db.roomListings.size} rooms, ${db.conversations.length} conversations).`
    );
  }

  async syncAll(db: InMemoryDb): Promise<void> {
    if (!this.isEnabled() || !this.pool) return;

    const run = async () => {
      const client = await this.pool!.connect();
      try {
        await client.query('BEGIN');
        await this.writeSnapshotTx(client, db);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    };

    const next = this.flushChain.then(run, run);
    this.flushChain = next.catch(() => {});
    await next;
  }

  private async ensureSuburbExists(client: PoolClient, code: string): Promise<void> {
    const clean = code.trim().toUpperCase().slice(0, 50);
    if (!clean) return;
    const prettyName = clean.charAt(0) + clean.slice(1).toLowerCase().replace(/_/g, ' ');
    await client.query(
      `INSERT INTO trivandrum_suburbs (code, name, latitude, longitude)
       VALUES ($1, $2, 8.524100, 76.936600)
       ON CONFLICT (code) DO NOTHING`,
      [clean, prettyName]
    );
  }

  private async writeSnapshotTx(client: PoolClient, db: InMemoryDb): Promise<void> {
    // 1. Users
    const userIds = Array.from(db.users.keys());
    for (const u of db.users.values()) {
      await client.query(
        `INSERT INTO users (id, phone_hash, phone_encrypted, status, rewinds_used, last_seen_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           phone_hash = EXCLUDED.phone_hash,
           phone_encrypted = EXCLUDED.phone_encrypted,
           status = EXCLUDED.status,
           rewinds_used = EXCLUDED.rewinds_used,
           last_seen_at = EXCLUDED.last_seen_at,
           updated_at = EXCLUDED.updated_at`,
        [
          u.id,
          u.phoneHash,
          u.phoneEncrypted,
          u.status,
          db.rewindsUsed.get(u.id) || 0,
          u.lastSeenAt || null,
          u.createdAt,
          u.updatedAt,
        ]
      );
    }

    // 2. Auth OTPs
    for (const otp of db.authOtps) {
      await client.query(
        `INSERT INTO auth_otps (id, phone_hash, otp_hash, attempts_count, expires_at, verified_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           attempts_count = EXCLUDED.attempts_count,
           verified_at = EXCLUDED.verified_at`,
        [otp.id, otp.phoneHash, otp.otpHash, otp.attemptsCount, otp.expiresAt, otp.verifiedAt || null, otp.createdAt]
      );
    }

    // 3. Institution Verifications
    for (const v of db.institutionVerifications) {
      await client.query(
        `INSERT INTO institution_verifications (
           id, user_id, email_hash, email_masked, institution_type, institution_name, domain,
           status, token_hash, expires_at, verified_at, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           token_hash = EXCLUDED.token_hash,
           expires_at = EXCLUDED.expires_at,
           verified_at = EXCLUDED.verified_at`,
        [
          v.id,
          v.userId,
          v.emailHash,
          v.emailMasked,
          v.institutionType,
          v.institutionName,
          v.domain,
          v.status,
          v.tokenHash,
          v.expiresAt,
          v.verifiedAt || null,
          v.createdAt,
        ]
      );
    }

    // 4. User Profiles + Preferred Suburbs + Photos
    const activeProfileIds: string[] = [];
    for (const p of db.userProfiles.values()) {
      activeProfileIds.push(p.id);
      const loc = p.location;
      await client.query(
        `INSERT INTO user_profiles (
           id, user_id, display_name, gender, birth_date, occupation, college_or_company,
           bio, modality, preferred_gender, min_budget, max_budget, move_in_flexibility,
           verification_badge, avatar_url, is_onboarding_completed, registration_wizard_dismissed,
           interests, preferred_locations,
           location_display_name, location_area, location_city, location_lat, location_lng,
           location_provider, location_place_id, location_needs_reselect,
           created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
         ON CONFLICT (user_id) DO UPDATE SET
           display_name = EXCLUDED.display_name,
           gender = EXCLUDED.gender,
           birth_date = EXCLUDED.birth_date,
           occupation = EXCLUDED.occupation,
           college_or_company = EXCLUDED.college_or_company,
           bio = EXCLUDED.bio,
           modality = EXCLUDED.modality,
           preferred_gender = EXCLUDED.preferred_gender,
           min_budget = EXCLUDED.min_budget,
           max_budget = EXCLUDED.max_budget,
           move_in_flexibility = EXCLUDED.move_in_flexibility,
           verification_badge = EXCLUDED.verification_badge,
           avatar_url = EXCLUDED.avatar_url,
           is_onboarding_completed = EXCLUDED.is_onboarding_completed,
           registration_wizard_dismissed = EXCLUDED.registration_wizard_dismissed,
           interests = EXCLUDED.interests,
           preferred_locations = EXCLUDED.preferred_locations,
           location_display_name = EXCLUDED.location_display_name,
           location_area = EXCLUDED.location_area,
           location_city = EXCLUDED.location_city,
           location_lat = EXCLUDED.location_lat,
           location_lng = EXCLUDED.location_lng,
           location_provider = EXCLUDED.location_provider,
           location_place_id = EXCLUDED.location_place_id,
           location_needs_reselect = EXCLUDED.location_needs_reselect,
           updated_at = EXCLUDED.updated_at`,
        [
          p.id,
          p.userId,
          p.displayName,
          toNullIfEmpty(p.gender),
          p.birthDate || null,
          p.occupation || '',
          p.collegeOrCompany || null,
          p.bio || null,
          toNullIfEmpty(p.modality),
          p.preferredGender || 'ANY',
          p.minBudget ?? 3000,
          p.maxBudget ?? 9500,
          p.moveInFlexibility || 'WITHIN_1_MONTH',
          p.verificationBadge || 'UNVERIFIED',
          p.avatarUrl || null,
          Boolean(p.isOnboardingCompleted),
          Boolean(p.registrationWizardDismissed),
          Array.isArray(p.interests) ? p.interests : [],
          JSON.stringify((p as any).preferredLocations || (loc ? [loc] : [])),
          loc?.displayName || null,
          loc?.area || null,
          loc?.city || null,
          typeof loc?.latitude === 'number' ? loc.latitude : null,
          typeof loc?.longitude === 'number' ? loc.longitude : null,
          loc?.provider || null,
          loc?.providerPlaceId || null,
          Boolean(loc?.needsReselect),
          p.createdAt,
          p.updatedAt,
        ]
      );

      // Suburbs join rows
      const cleanSubs = Array.from(
        new Set(
          (p.preferredSuburbs || [])
            .map((s) => String(s).trim().toUpperCase().slice(0, 50))
            .filter(Boolean)
        )
      );
      await client.query(
        'DELETE FROM profile_preferred_suburbs WHERE user_id = $1 AND NOT (suburb_code = ANY($2::varchar[]))',
        [p.userId, cleanSubs]
      );
      for (const code of cleanSubs) {
        await this.ensureSuburbExists(client, code);
        await client.query(
          `INSERT INTO profile_preferred_suburbs (user_id, suburb_code)
           VALUES ($1, $2)
           ON CONFLICT (user_id, suburb_code) DO NOTHING`,
          [p.userId, code]
        );
      }

      // Profile Photos
      const photoIds = (p.photos || []).map((ph) => ph.id);
      await client.query(
        'DELETE FROM profile_photos WHERE user_id = $1 AND NOT (id = ANY($2::uuid[]))',
        [p.userId, photoIds]
      );
      for (const ph of p.photos || []) {
        await client.query(
          `INSERT INTO profile_photos (id, user_id, photo_url, order_index, is_primary)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET
             photo_url = EXCLUDED.photo_url,
             order_index = EXCLUDED.order_index,
             is_primary = EXCLUDED.is_primary`,
          [ph.id, p.userId, ph.photoUrl, ph.orderIndex, Boolean(ph.isPrimary)]
        );
      }
    }
    await client.query('DELETE FROM user_profiles WHERE NOT (id = ANY($1::uuid[]))', [activeProfileIds]);

    // 5. Lifestyle Profiles
    for (const l of db.lifestyleProfiles.values()) {
      await client.query(
        `INSERT INTO lifestyle_profiles (
           user_id, sleep_pattern, shift_schedule, noise_sensitivity, is_sleep_dealbreaker,
           cleanliness_level, kitchen_sink_rule, maid_preference, is_cleanliness_dealbreaker,
           diet_type, kitchen_policy, is_dietary_dealbreaker,
           guest_frequency, overnight_guest_policy, party_preference, is_social_dealbreaker,
           smoking_habit, alcohol_habit, is_substances_dealbreaker,
           rent_payment_habit, ac_bill_split, grocery_tracking, is_financial_dealbreaker,
           work_mode, call_frequency, workspace_preference, is_work_dealbreaker,
           household_vibe, bills_habit, sharing_habit, is_household_dealbreaker
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
         )
         ON CONFLICT (user_id) DO UPDATE SET
           sleep_pattern = EXCLUDED.sleep_pattern,
           shift_schedule = EXCLUDED.shift_schedule,
           noise_sensitivity = EXCLUDED.noise_sensitivity,
           is_sleep_dealbreaker = EXCLUDED.is_sleep_dealbreaker,
           cleanliness_level = EXCLUDED.cleanliness_level,
           kitchen_sink_rule = EXCLUDED.kitchen_sink_rule,
           maid_preference = EXCLUDED.maid_preference,
           is_cleanliness_dealbreaker = EXCLUDED.is_cleanliness_dealbreaker,
           diet_type = EXCLUDED.diet_type,
           kitchen_policy = EXCLUDED.kitchen_policy,
           is_dietary_dealbreaker = EXCLUDED.is_dietary_dealbreaker,
           guest_frequency = EXCLUDED.guest_frequency,
           overnight_guest_policy = EXCLUDED.overnight_guest_policy,
           party_preference = EXCLUDED.party_preference,
           is_social_dealbreaker = EXCLUDED.is_social_dealbreaker,
           smoking_habit = EXCLUDED.smoking_habit,
           alcohol_habit = EXCLUDED.alcohol_habit,
           is_substances_dealbreaker = EXCLUDED.is_substances_dealbreaker,
           rent_payment_habit = EXCLUDED.rent_payment_habit,
           ac_bill_split = EXCLUDED.ac_bill_split,
           grocery_tracking = EXCLUDED.grocery_tracking,
           is_financial_dealbreaker = EXCLUDED.is_financial_dealbreaker,
           work_mode = EXCLUDED.work_mode,
           call_frequency = EXCLUDED.call_frequency,
           workspace_preference = EXCLUDED.workspace_preference,
           is_work_dealbreaker = EXCLUDED.is_work_dealbreaker,
           household_vibe = EXCLUDED.household_vibe,
           bills_habit = EXCLUDED.bills_habit,
           sharing_habit = EXCLUDED.sharing_habit,
           is_household_dealbreaker = EXCLUDED.is_household_dealbreaker`,
        [
          l.userId,
          toNullIfEmpty(l.sleep?.sleepPattern),
          toNullIfEmpty(l.sleep?.shiftSchedule),
          toNullIfEmpty(l.sleep?.noiseSensitivity),
          Boolean(l.sleep?.isDealbreaker),
          toNullIfEmpty(l.cleanliness?.cleanlinessLevel),
          toNullIfEmpty(l.cleanliness?.kitchenSinkRule),
          toNullIfEmpty(l.cleanliness?.maidPreference),
          Boolean(l.cleanliness?.isDealbreaker),
          toNullIfEmpty(l.dietary?.dietType),
          toNullIfEmpty(l.dietary?.kitchenPolicy),
          Boolean(l.dietary?.isDealbreaker),
          toNullIfEmpty(l.social?.guestFrequency),
          toNullIfEmpty(l.social?.overnightGuestPolicy),
          toNullIfEmpty(l.social?.partyPreference),
          Boolean(l.social?.isDealbreaker),
          toNullIfEmpty(l.substances?.smokingHabit),
          toNullIfEmpty(l.substances?.alcoholHabit),
          Boolean(l.substances?.isDealbreaker),
          toNullIfEmpty(l.financial?.rentPaymentHabit),
          toNullIfEmpty(l.financial?.acBillSplit),
          toNullIfEmpty(l.financial?.groceryTracking),
          Boolean(l.financial?.isDealbreaker),
          toNullIfEmpty(l.work?.workMode),
          toNullIfEmpty(l.work?.callFrequency),
          toNullIfEmpty(l.work?.workspacePreference),
          Boolean(l.work?.isDealbreaker),
          toNullIfEmpty((l as any).household?.householdVibe),
          toNullIfEmpty((l as any).household?.billsHabit),
          toNullIfEmpty((l as any).household?.sharingHabit),
          Boolean((l as any).household?.isDealbreaker),
        ]
      );
    }

    // 6. User Preferences
    for (const pref of db.userPreferences.values()) {
      await client.query(
        `INSERT INTO user_preferences (
           user_id, preferred_gender, preferred_modalities, min_budget, max_budget,
           preferred_suburbs, max_distance_km, sleep_patterns, cleanliness_levels, dietary_types,
           smoking_habits, alcohol_habits, household_vibes, guest_frequencies,
           max_age_gap, verified_only, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         ON CONFLICT (user_id) DO UPDATE SET
           preferred_gender = EXCLUDED.preferred_gender,
           preferred_modalities = EXCLUDED.preferred_modalities,
           min_budget = EXCLUDED.min_budget,
           max_budget = EXCLUDED.max_budget,
           preferred_suburbs = EXCLUDED.preferred_suburbs,
           max_distance_km = EXCLUDED.max_distance_km,
           sleep_patterns = EXCLUDED.sleep_patterns,
           cleanliness_levels = EXCLUDED.cleanliness_levels,
           dietary_types = EXCLUDED.dietary_types,
           smoking_habits = EXCLUDED.smoking_habits,
           alcohol_habits = EXCLUDED.alcohol_habits,
           household_vibes = EXCLUDED.household_vibes,
           guest_frequencies = EXCLUDED.guest_frequencies,
           max_age_gap = EXCLUDED.max_age_gap,
           verified_only = EXCLUDED.verified_only,
           updated_at = EXCLUDED.updated_at`,
        [
          pref.userId,
          pref.preferredGender || null,
          pref.modalities || (pref as any).preferredModalities || null,
          pref.minBudget ?? null,
          pref.maxBudget ?? null,
          pref.preferredSuburbs || null,
          pref.maxDistanceKm ?? null,
          pref.sleepPatterns || null,
          pref.cleanlinessLevels || null,
          pref.dietaryTypes || null,
          pref.smokingHabits || null,
          pref.alcoholHabits || null,
          pref.householdVibes || null,
          pref.guestFrequencies || null,
          pref.maxAgeGap ?? null,
          pref.verifiedOnly ?? null,
          pref.updatedAt || new Date(),
        ]
      );
    }

    // 7. Room Listings + Room Photos
    const activeRoomIds: string[] = [];
    for (const r of db.roomListings.values()) {
      activeRoomIds.push(r.id);
      const subCode = toNullIfEmpty(r.locationSuburb)?.toUpperCase() || null;
      if (subCode) await this.ensureSuburbExists(client, subCode);

      await client.query(
        `INSERT INTO room_listings (
           id, user_id, room_available, property_type, configuration, location_locality, location_city,
           sharing_count, bathroom_type, monthly_rent, security_deposit, maintenance_charges,
           utility_billing, available_from, minimum_stay_months, location_suburb, amenities, furnishings,
           parking, max_occupants, beds_available, pets_allowed, entry_time_type, entry_curfew_time,
           visitors_policy, substance_policy, cooking_allowed, notice_period_value, notice_period_unit,
           created_at, updated_at
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
         )
         ON CONFLICT (user_id) DO UPDATE SET
           room_available = EXCLUDED.room_available,
           property_type = EXCLUDED.property_type,
           configuration = EXCLUDED.configuration,
           location_locality = EXCLUDED.location_locality,
           location_city = EXCLUDED.location_city,
           sharing_count = EXCLUDED.sharing_count,
           bathroom_type = EXCLUDED.bathroom_type,
           monthly_rent = EXCLUDED.monthly_rent,
           security_deposit = EXCLUDED.security_deposit,
           maintenance_charges = EXCLUDED.maintenance_charges,
           utility_billing = EXCLUDED.utility_billing,
           available_from = EXCLUDED.available_from,
           minimum_stay_months = EXCLUDED.minimum_stay_months,
           location_suburb = EXCLUDED.location_suburb,
           amenities = EXCLUDED.amenities,
           furnishings = EXCLUDED.furnishings,
           parking = EXCLUDED.parking,
           max_occupants = EXCLUDED.max_occupants,
           beds_available = EXCLUDED.beds_available,
           pets_allowed = EXCLUDED.pets_allowed,
           entry_time_type = EXCLUDED.entry_time_type,
           entry_curfew_time = EXCLUDED.entry_curfew_time,
           visitors_policy = EXCLUDED.visitors_policy,
           substance_policy = EXCLUDED.substance_policy,
           cooking_allowed = EXCLUDED.cooking_allowed,
           notice_period_value = EXCLUDED.notice_period_value,
           notice_period_unit = EXCLUDED.notice_period_unit,
           updated_at = EXCLUDED.updated_at`,
        [
          r.id,
          r.userId,
          Boolean(r.roomAvailable),
          r.propertyType || null,
          r.configuration || null,
          r.locationLocality || null,
          r.locationCity || null,
          r.sharingCount ?? null,
          r.bathroomType || null,
          r.monthlyRent ?? 0,
          r.securityDeposit ?? 0,
          r.maintenanceCharges ?? null,
          r.utilityBilling || null,
          toNullIfEmpty(r.availableFrom),
          r.minimumStayMonths ?? null,
          subCode,
          Array.isArray(r.amenities) ? r.amenities : [],
          Array.isArray(r.furnishings) ? r.furnishings : [],
          r.parking || null,
          r.maxOccupants ?? null,
          r.bedsAvailable ?? null,
          r.petsAllowed === undefined ? null : Boolean(r.petsAllowed),
          r.entryTimeType || null,
          r.entryCurfewTime || null,
          r.visitorsPolicy || null,
          r.substancePolicy || null,
          r.cookingAllowed === undefined ? null : Boolean(r.cookingAllowed),
          r.noticePeriodValue ?? null,
          r.noticePeriodUnit || null,
          r.createdAt,
          r.updatedAt,
        ]
      );

      const roomPhotoIds = (r.photos || []).map((ph) => ph.id);
      await client.query(
        'DELETE FROM room_photos WHERE room_listing_id = $1 AND NOT (id = ANY($2::uuid[]))',
        [r.id, roomPhotoIds]
      );
      for (const ph of r.photos || []) {
        await client.query(
          `INSERT INTO room_photos (id, room_listing_id, photo_url, order_index)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO UPDATE SET
             photo_url = EXCLUDED.photo_url,
             order_index = EXCLUDED.order_index`,
          [ph.id, r.id, ph.photoUrl, ph.orderIndex]
        );
      }
    }
    await client.query('DELETE FROM room_listings WHERE NOT (id = ANY($1::uuid[]))', [activeRoomIds]);

    // 8. Discovery Swipes (sync deletes from rewind too)
    const swipeIds = db.discoverySwipes.map((s) => s.id);
    await client.query('DELETE FROM discovery_swipes WHERE NOT (id = ANY($1::uuid[]))', [swipeIds]);
    for (const s of db.discoverySwipes) {
      await client.query(
        `INSERT INTO discovery_swipes (id, actor_user_id, target_user_id, action, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET action = EXCLUDED.action`,
        [s.id, s.actorUserId, s.targetUserId, s.action, s.createdAt]
      );
    }

    // 9. Conversations
    for (const c of db.conversations) {
      const [u1, u2] = c.user1Id < c.user2Id ? [c.user1Id, c.user2Id] : [c.user2Id, c.user1Id];
      const hiddenIds = Array.isArray(c.hiddenForUserIds) ? c.hiddenForUserIds : [];
      await client.query(
        `INSERT INTO conversations (id, user1_id, user2_id, status, hidden_for_user_ids, last_message_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::uuid[], $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           hidden_for_user_ids = EXCLUDED.hidden_for_user_ids,
           last_message_at = EXCLUDED.last_message_at,
           updated_at = EXCLUDED.updated_at`,
        [c.id, u1, u2, c.status, hiddenIds, c.lastMessageAt, c.createdAt, c.updatedAt]
      );
    }

    // 11. Messages
    for (const m of db.messages) {
      await client.query(
        `INSERT INTO messages (id, conversation_id, sender_user_id, content, status, created_at, read_at, warning_notice)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           read_at = EXCLUDED.read_at,
           warning_notice = EXCLUDED.warning_notice`,
        [m.id, m.conversationId, m.senderUserId, m.content, m.status, m.createdAt, m.readAt || null, m.warningNotice || null]
      );
    }

    // 12. Blocks (sync unblock deletes)
    const blockIds = db.userBlocks.map((b) => b.id);
    await client.query('DELETE FROM user_blocks WHERE NOT (id = ANY($1::uuid[]))', [blockIds]);
    for (const b of db.userBlocks) {
      await client.query(
        `INSERT INTO user_blocks (id, blocker_user_id, blocked_user_id, reason, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [b.id, b.blockerUserId, b.blockedUserId, b.reason || null, b.createdAt]
      );
    }

    // 13. Reports
    for (const r of db.userReports) {
      await client.query(
        `INSERT INTO user_reports (id, reporter_user_id, reported_user_id, category, details, status, created_at, actioned_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           actioned_at = EXCLUDED.actioned_at`,
        [r.id, r.reporterUserId, r.reportedUserId, r.category, r.details, r.status, r.createdAt, r.actionedAt || null]
      );
    }

    // 14. Refresh Tokens
    for (const rt of db.refreshTokens) {
      await client.query(
        `INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, is_revoked, expires_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET is_revoked = EXCLUDED.is_revoked`,
        [rt.id, rt.userId, rt.tokenHash, rt.familyId, Boolean(rt.isRevoked), rt.expiresAt, rt.createdAt]
      );
    }

    // Delete any deleted users last (cascades cleanly)
    await client.query('DELETE FROM users WHERE NOT (id = ANY($1::uuid[]))', [userIds]);
  }
}

export const postgresStore = new PostgresStore();

