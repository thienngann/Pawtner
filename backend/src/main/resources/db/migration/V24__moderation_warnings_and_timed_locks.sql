ALTER TABLE users ADD COLUMN lock_until TIMESTAMPTZ;

DO $$
DECLARE c record;
BEGIN
    FOR c IN
        SELECT conname FROM pg_constraint
        WHERE conrelid = 'content_moderations'::regclass AND contype = 'c'
    LOOP
        EXECUTE format('ALTER TABLE content_moderations DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;

ALTER TABLE content_moderations
    ADD COLUMN lock_until TIMESTAMPTZ,
    ADD COLUMN lock_duration_label TEXT,
    ADD CONSTRAINT content_moderations_target_type_check
        CHECK (target_type IN ('POST', 'COMMENT', 'ACCOUNT', 'SHOP')),
    ADD CONSTRAINT content_moderations_status_check
        CHECK (status IN ('PENDING', 'KEEP', 'WARN', 'REMOVE', 'LOCK', 'REVISE')),
    ADD CONSTRAINT content_moderations_cycle_check
        CHECK (current_cycle >= 1),
    ADD CONSTRAINT content_moderations_state_check
        CHECK (
            (status = 'PENDING' AND decided_by IS NULL AND decided_at IS NULL AND revise_deadline IS NULL AND revised_at IS NULL AND lock_until IS NULL)
            OR (status IN ('KEEP', 'WARN', 'REMOVE') AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND revise_deadline IS NULL AND revised_at IS NULL AND lock_until IS NULL)
            OR (status = 'LOCK' AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND revise_deadline IS NULL AND revised_at IS NULL)
            OR (status = 'REVISE' AND target_type = 'POST' AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND revise_deadline IS NOT NULL AND lock_until IS NULL)
        );

CREATE TABLE moderation_warnings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moderation_id UUID NOT NULL REFERENCES content_moderations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('POST', 'COMMENT', 'ACCOUNT', 'SHOP')),
    target_id UUID NOT NULL,
    target_text TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    acknowledged_at TIMESTAMPTZ
);

CREATE INDEX moderation_warnings_user_pending_idx
    ON moderation_warnings (user_id, created_at DESC, id DESC)
    WHERE acknowledged_at IS NULL;
