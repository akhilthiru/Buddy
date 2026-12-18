-- Migration DOWN: 005_direct_chat_and_block_cleanup.down.sql

BEGIN;

CREATE TYPE match_status AS ENUM ('ACTIVE', 'UNMATCHED');

CREATE TABLE matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user1_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user2_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    compatibility_score INT NOT NULL CHECK (compatibility_score BETWEEN 0 AND 100),
    status match_status NOT NULL DEFAULT 'ACTIVE',
    matched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unmatched_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_canonical_user_order CHECK (user1_id < user2_id),
    CONSTRAINT uq_matched_pair UNIQUE (user1_id, user2_id)
);

CREATE TRIGGER update_matches_updated_at
    BEFORE UPDATE ON matches
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX idx_matches_user1 ON matches (user1_id, status);
CREATE INDEX idx_matches_user2 ON matches (user2_id, status);

ALTER TABLE conversations
    DROP CONSTRAINT IF EXISTS uq_conversation_pair,
    DROP CONSTRAINT IF EXISTS chk_conversation_canonical_order,
    ADD COLUMN IF NOT EXISTS match_id UUID UNIQUE REFERENCES matches(id) ON DELETE SET NULL;

COMMIT;

