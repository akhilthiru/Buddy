-- Migration DOWN: 006_user_last_seen_and_chat_hide.down.sql
-- Description: Rollback last_seen_at and hidden_for_user_ids columns.

BEGIN;

ALTER TABLE conversations
    DROP COLUMN IF EXISTS hidden_for_user_ids;

ALTER TABLE users
    DROP COLUMN IF EXISTS last_seen_at;

COMMIT;

