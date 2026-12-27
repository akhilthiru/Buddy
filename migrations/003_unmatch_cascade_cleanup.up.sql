-- Migration UP: 003_unmatch_cascade_cleanup.up.sql
-- Description: Preserve terminated conversations when a match row is deleted on unmatch
-- so active lists stay hidden while messaging attempts receive explicit 403 disabled status.

BEGIN;

ALTER TABLE conversations
    ALTER COLUMN match_id DROP NOT NULL;

ALTER TABLE conversations
    DROP CONSTRAINT IF EXISTS conversations_match_id_fkey;

ALTER TABLE conversations
    ADD CONSTRAINT conversations_match_id_fkey
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL;

COMMIT;
