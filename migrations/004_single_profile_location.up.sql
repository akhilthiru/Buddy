-- Migration UP: 004_single_profile_location.up.sql
-- Description: Store single structured Location on user_profiles with spatial index,
-- add max_distance_km on user_preferences, and backfill from legacy first preferred location without losing data.

BEGIN;

ALTER TABLE user_profiles
    ADD COLUMN IF NOT EXISTS location_display_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS location_area VARCHAR(100),
    ADD COLUMN IF NOT EXISTS location_city VARCHAR(100),
    ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS location_provider VARCHAR(40),
    ADD COLUMN IF NOT EXISTS location_place_id VARCHAR(160),
    ADD COLUMN IF NOT EXISTS location_needs_reselect BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_user_profiles_lat_lng
    ON user_profiles (location_lat, location_lng)
    WHERE location_lat IS NOT NULL AND location_lng IS NOT NULL;

ALTER TABLE user_preferences
    ADD COLUMN IF NOT EXISTS max_distance_km INT;

-- 1. Backfill from user_profiles.preferred_locations[0] when present and valid
UPDATE user_profiles
SET
    location_display_name = COALESCE(
        NULLIF(TRIM(preferred_locations->0->>'displayName'), ''),
        NULLIF(TRIM(preferred_locations->0->>'name'), '')
    ),
    location_area = COALESCE(
        NULLIF(TRIM(preferred_locations->0->>'area'), ''),
        NULLIF(TRIM(preferred_locations->0->>'name'), '')
    ),
    location_city = COALESCE(
        NULLIF(TRIM(preferred_locations->0->>'city'), ''),
        CASE
            WHEN POSITION(',' IN COALESCE(preferred_locations->0->>'displayName', '')) > 0
            THEN TRIM(SPLIT_PART(preferred_locations->0->>'displayName', ',', 2))
            ELSE ''
        END
    ),
    location_lat = NULLIF(preferred_locations->0->>'lat', '')::double precision,
    location_lng = NULLIF(preferred_locations->0->>'lng', '')::double precision,
    location_provider = COALESCE(NULLIF(TRIM(preferred_locations->0->>'provider'), ''), 'legacy_migrated'),
    location_place_id = COALESCE(
        NULLIF(TRIM(preferred_locations->0->>'providerPlaceId'), ''),
        NULLIF(TRIM(preferred_locations->0->>'placeId'), '')
    ),
    location_needs_reselect = (
        NULLIF(preferred_locations->0->>'lat', '') IS NULL
        OR NULLIF(preferred_locations->0->>'lng', '') IS NULL
    )
WHERE location_display_name IS NULL
  AND jsonb_typeof(preferred_locations) = 'array'
  AND jsonb_array_length(preferred_locations) > 0;

-- 2. Backfill from first row in profile_preferred_suburbs + trivandrum_suburbs lookup
WITH first_suburb AS (
    SELECT DISTINCT ON (pps.user_id)
        pps.user_id,
        pps.suburb_code,
        ts.name AS suburb_name,
        ts.latitude AS suburb_lat,
        ts.longitude AS suburb_lng
    FROM profile_preferred_suburbs pps
    LEFT JOIN trivandrum_suburbs ts ON ts.code = pps.suburb_code
    ORDER BY pps.user_id, pps.created_at ASC
)
UPDATE user_profiles up
SET
    location_display_name = CASE
        WHEN fs.suburb_name IS NOT NULL THEN fs.suburb_name || ', Thiruvananthapuram'
        ELSE INITCAP(REPLACE(fs.suburb_code, '_', ' '))
    END,
    location_area = COALESCE(fs.suburb_name, INITCAP(REPLACE(fs.suburb_code, '_', ' '))),
    location_city = CASE WHEN fs.suburb_name IS NOT NULL THEN 'Thiruvananthapuram' ELSE '' END,
    location_lat = fs.suburb_lat::double precision,
    location_lng = fs.suburb_lng::double precision,
    location_provider = CASE WHEN fs.suburb_lat IS NOT NULL THEN 'legacy_migrated' ELSE 'legacy_unmatched' END,
    location_place_id = CASE WHEN fs.suburb_lat IS NOT NULL THEN 'legacy-' || LOWER(fs.suburb_code) ELSE NULL END,
    location_needs_reselect = (fs.suburb_lat IS NULL OR fs.suburb_lng IS NULL)
FROM first_suburb fs
WHERE up.user_id = fs.user_id
  AND up.location_display_name IS NULL;

COMMIT;

