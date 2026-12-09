-- Migration UP: 002_align_domain_schema.up.sql
-- Description: Align PostgreSQL schema with all active domain fields (partial profiles,
-- household lifestyle vector, user preferences, room details & house rules, chat warnings).

BEGIN;

-- Track users.rewinds_used across restarts
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS rewinds_used INT NOT NULL DEFAULT 0;

-- Allow partial/draft user_profiles and store extended profile fields
ALTER TABLE user_profiles
    ALTER COLUMN gender DROP NOT NULL,
    ALTER COLUMN birth_date DROP NOT NULL,
    ALTER COLUMN occupation DROP NOT NULL,
    ALTER COLUMN modality DROP NOT NULL,
    ALTER COLUMN move_in_flexibility TYPE VARCHAR(40) USING move_in_flexibility::text,
    ALTER COLUMN bio TYPE TEXT;

ALTER TABLE user_profiles
    ADD COLUMN IF NOT EXISTS registration_wizard_dismissed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS interests TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS preferred_locations JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Extend lifestyle_profiles with household fields & nullable sub-fields for incremental saves
ALTER TABLE lifestyle_profiles
    ALTER COLUMN sleep_pattern DROP NOT NULL,
    ALTER COLUMN shift_schedule DROP NOT NULL,
    ALTER COLUMN noise_sensitivity DROP NOT NULL,
    ALTER COLUMN cleanliness_level DROP NOT NULL,
    ALTER COLUMN kitchen_sink_rule DROP NOT NULL,
    ALTER COLUMN maid_preference DROP NOT NULL,
    ALTER COLUMN diet_type DROP NOT NULL,
    ALTER COLUMN kitchen_policy DROP NOT NULL,
    ALTER COLUMN guest_frequency DROP NOT NULL,
    ALTER COLUMN overnight_guest_policy DROP NOT NULL,
    ALTER COLUMN party_preference DROP NOT NULL,
    ALTER COLUMN smoking_habit DROP NOT NULL,
    ALTER COLUMN alcohol_habit DROP NOT NULL,
    ALTER COLUMN rent_payment_habit DROP NOT NULL,
    ALTER COLUMN ac_bill_split DROP NOT NULL,
    ALTER COLUMN grocery_tracking DROP NOT NULL,
    ALTER COLUMN work_mode DROP NOT NULL,
    ALTER COLUMN call_frequency DROP NOT NULL,
    ALTER COLUMN workspace_preference DROP NOT NULL;

ALTER TABLE lifestyle_profiles
    ADD COLUMN IF NOT EXISTS household_vibe VARCHAR(40),
    ADD COLUMN IF NOT EXISTS bills_habit VARCHAR(40),
    ADD COLUMN IF NOT EXISTS sharing_habit VARCHAR(40),
    ADD COLUMN IF NOT EXISTS is_household_dealbreaker BOOLEAN NOT NULL DEFAULT FALSE;

-- User Discovery Preferences (ADR-008)
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    preferred_gender VARCHAR(20),
    preferred_modalities TEXT[],
    min_budget INT,
    max_budget INT,
    preferred_suburbs TEXT[],
    sleep_patterns TEXT[],
    cleanliness_levels TEXT[],
    dietary_types TEXT[],
    smoking_habits TEXT[],
    alcohol_habits TEXT[],
    household_vibes TEXT[],
    guest_frequencies TEXT[],
    max_age_gap INT,
    verified_only BOOLEAN,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extend room_listings with building/occupancy/rules/availability draft fields
ALTER TABLE room_listings
    ALTER COLUMN room_type DROP NOT NULL,
    ALTER COLUMN bathroom_type DROP NOT NULL,
    ALTER COLUMN available_from DROP NOT NULL,
    ALTER COLUMN location_suburb DROP NOT NULL;

ALTER TABLE room_listings
    DROP CONSTRAINT IF EXISTS room_listings_monthly_rent_check;
ALTER TABLE room_listings
    ADD CONSTRAINT room_listings_monthly_rent_check CHECK (monthly_rent >= 0);

ALTER TABLE room_listings
    ADD COLUMN IF NOT EXISTS room_available BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS property_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS configuration VARCHAR(30),
    ADD COLUMN IF NOT EXISTS location_locality VARCHAR(150),
    ADD COLUMN IF NOT EXISTS location_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS maintenance_charges INT,
    ADD COLUMN IF NOT EXISTS utility_billing VARCHAR(20),
    ADD COLUMN IF NOT EXISTS minimum_stay_months INT,
    ADD COLUMN IF NOT EXISTS furnishings TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS parking VARCHAR(20),
    ADD COLUMN IF NOT EXISTS max_occupants INT,
    ADD COLUMN IF NOT EXISTS beds_available INT,
    ADD COLUMN IF NOT EXISTS pets_allowed BOOLEAN,
    ADD COLUMN IF NOT EXISTS entry_time_type VARCHAR(20),
    ADD COLUMN IF NOT EXISTS entry_curfew_time VARCHAR(20),
    ADD COLUMN IF NOT EXISTS visitors_policy VARCHAR(20),
    ADD COLUMN IF NOT EXISTS substance_policy VARCHAR(20),
    ADD COLUMN IF NOT EXISTS cooking_allowed BOOLEAN,
    ADD COLUMN IF NOT EXISTS notice_period_value INT,
    ADD COLUMN IF NOT EXISTS notice_period_unit VARCHAR(20);

-- Store moderation warning notice with chat messages
ALTER TABLE messages
    ADD COLUMN IF NOT EXISTS warning_notice TEXT;

COMMIT;
