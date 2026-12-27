-- Migration DOWN: 004_single_profile_location.down.sql

BEGIN;

ALTER TABLE user_preferences
    DROP COLUMN IF EXISTS max_distance_km;

DROP INDEX IF EXISTS idx_user_profiles_lat_lng;

ALTER TABLE user_profiles
    DROP COLUMN IF EXISTS location_needs_reselect,
    DROP COLUMN IF EXISTS location_place_id,
    DROP COLUMN IF EXISTS location_provider,
    DROP COLUMN IF EXISTS location_lng,
    DROP COLUMN IF EXISTS location_lat,
    DROP COLUMN IF EXISTS location_city,
    DROP COLUMN IF EXISTS location_area,
    DROP COLUMN IF EXISTS location_display_name;

COMMIT;

