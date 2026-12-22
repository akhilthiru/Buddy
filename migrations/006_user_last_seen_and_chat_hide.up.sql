-- Migration UP: 006_user_last_seen_and_chat_hide.up.sql
-- Description: Add last_seen_at presence timestamp on users and per-user chat list removal on conversations.

BEGIN;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

ALTER TABLE conversations
    ADD COLUMN IF NOT EXISTS hidden_for_user_ids UUID[] NOT NULL DEFAULT '{}';

COMMIT;

