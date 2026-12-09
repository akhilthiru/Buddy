-- Migration DOWN: 003_unmatch_cascade_cleanup.down.sql
-- Description: Restore cascading foreign key from conversations.match_id to matches.id

BEGIN;

DELETE FROM conversations WHERE match_id IS NULL;

ALTER TABLE conversations
    DROP CONSTRAINT IF EXISTS conversations_match_id_fkey;

ALTER TABLE conversations
    ADD CONSTRAINT conversations_match_id_fkey
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;

ALTER TABLE conversations
    ALTER COLUMN match_id SET NOT NULL;

COMMIT;
