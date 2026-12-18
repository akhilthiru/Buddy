-- Migration UP: 005_direct_chat_and_block_cleanup.up.sql
-- Description: Remove mutual-match requirement and matches/unmatch schema;
-- conversations connect two users directly via canonical (user1_id, user2_id).

BEGIN;

UPDATE conversations
SET user1_id = CASE WHEN user1_id < user2_id THEN user1_id ELSE user2_id END,
    user2_id = CASE WHEN user1_id < user2_id THEN user2_id ELSE user1_id END
WHERE user1_id > user2_id;

DELETE FROM conversations c1
USING conversations c2
WHERE c1.user1_id = c2.user1_id
  AND c1.user2_id = c2.user2_id
  AND (
    c1.last_message_at < c2.last_message_at
    OR (c1.last_message_at = c2.last_message_at AND c1.id < c2.id)
  );

ALTER TABLE conversations
    DROP CONSTRAINT IF EXISTS conversations_match_id_fkey,
    DROP CONSTRAINT IF EXISTS conversations_match_id_key,
    DROP COLUMN IF EXISTS match_id;

ALTER TABLE conversations
    ADD CONSTRAINT chk_conversation_canonical_order CHECK (user1_id < user2_id),
    ADD CONSTRAINT uq_conversation_pair UNIQUE (user1_id, user2_id);

DROP TABLE IF EXISTS matches CASCADE;
DROP TYPE IF EXISTS match_status;

COMMIT;

