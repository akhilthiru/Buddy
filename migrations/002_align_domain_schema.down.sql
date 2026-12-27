-- Migration DOWN: 002_align_domain_schema.down.sql
-- Description: Roll back 002 domain schema alignment additions cleanly

BEGIN;

ALTER TABLE messages
    DROP COLUMN IF EXISTS warning_notice;

ALTER TABLE room_listings
    DROP COLUMN IF EXISTS notice_period_unit,
    DROP COLUMN IF EXISTS notice_period_value,
    DROP COLUMN IF EXISTS cooking_allowed,
    DROP COLUMN IF EXISTS substance_policy,
    DROP COLUMN IF EXISTS visitors_policy,
    DROP COLUMN IF EXISTS entry_curfew_time,
    DROP COLUMN IF EXISTS entry_time_type,
    DROP COLUMN IF EXISTS beds_available,
    DROP COLUMN IF EXISTS max_occupants,
    DROP COLUMN IF EXISTS parking,
    DROP COLUMN IF EXISTS furnishings,
    DROP COLUMN IF EXISTS minimum_stay_months,
    DROP COLUMN IF EXISTS utility_billing,
    DROP COLUMN IF EXISTS maintenance_charges,
    DROP COLUMN IF EXISTS location_city,
    DROP COLUMN IF EXISTS location_locality,
    DROP COLUMN IF EXISTS configuration,
    DROP COLUMN IF EXISTS property_type,
    DROP COLUMN IF EXISTS room_available;

DROP TABLE IF EXISTS user_preferences CASCADE;

ALTER TABLE lifestyle_profiles
    DROP COLUMN IF EXISTS is_household_dealbreaker,
    DROP COLUMN IF EXISTS sharing_habit,
    DROP COLUMN IF EXISTS bills_habit,
    DROP COLUMN IF EXISTS household_vibe;

ALTER TABLE user_profiles
    DROP COLUMN IF EXISTS preferred_locations,
    DROP COLUMN IF EXISTS interests,
    DROP COLUMN IF EXISTS registration_wizard_dismissed;

ALTER TABLE users
    DROP COLUMN IF EXISTS rewinds_used;

COMMIT;

