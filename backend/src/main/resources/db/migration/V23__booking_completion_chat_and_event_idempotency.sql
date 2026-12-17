ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS event_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS notifications_user_event_key_uidx
    ON notifications (user_id, event_key)
    WHERE event_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS chat_conversations (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('SHOP_CUSTOMER', 'DIRECT', 'CUSTOM')),
    shop_id UUID REFERENCES shops (id) ON DELETE CASCADE,
    customer_id UUID REFERENCES users (id) ON DELETE CASCADE,
    participant_a UUID REFERENCES users (id) ON DELETE CASCADE,
    participant_b UUID REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chat_conversations_shop_customer_idx
    ON chat_conversations (shop_id, customer_id);

CREATE INDEX IF NOT EXISTS chat_conversations_participants_idx
    ON chat_conversations (participant_a, participant_b);

CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id TEXT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users (id) ON DELETE SET NULL,
    sender_email TEXT,
    sender_name TEXT,
    message_type TEXT NOT NULL DEFAULT 'TEXT' CHECK (message_type IN ('TEXT', 'SYSTEM')),
    appointment_id UUID REFERENCES appointments (id) ON DELETE SET NULL,
    event_key TEXT,
    text TEXT NOT NULL DEFAULT '',
    metadata JSONB,
    removed_for_everyone BOOLEAN NOT NULL DEFAULT false,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS chat_messages_conv_event_key_uidx
    ON chat_messages (conversation_id, event_key)
    WHERE event_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS chat_messages_conv_sent_idx
    ON chat_messages (conversation_id, sent_at ASC, id ASC);

CREATE TABLE IF NOT EXISTS chat_user_state (
    conversation_id TEXT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ,
    nickname TEXT,
    muted BOOLEAN NOT NULL DEFAULT false,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS chat_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id TEXT NOT NULL,
    reporter_id UUID REFERENCES users (id) ON DELETE SET NULL,
    target_name TEXT,
    reason TEXT NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointment_event_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    event_key TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    actor_id UUID NOT NULL REFERENCES users (id),
    customer_id UUID NOT NULL REFERENCES users (id),
    shop_id UUID NOT NULL REFERENCES shops (id),
    shop_owner_id UUID NOT NULL REFERENCES users (id),
    notification_title TEXT NOT NULL,
    notification_body TEXT NOT NULL,
    notification_url TEXT NOT NULL,
    chat_text TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    notification_delivered_at TIMESTAMPTZ,
    chat_delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS appointment_event_outbox_pending_idx
    ON appointment_event_outbox (created_at)
    WHERE notification_delivered_at IS NULL OR chat_delivered_at IS NULL;

CREATE OR REPLACE FUNCTION notify_appointment_update() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    changed_fields text;
    recipient uuid;
    inbox_id uuid;
BEGIN
    IF current_setting('pawtner.skip_appointment_trigger', true) = 'on' THEN
        RETURN NEW;
    END IF;
    IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
    SELECT string_agg(CASE field.key
        WHEN 'status' THEN 'trạng thái (' || OLD.status || ' → ' || NEW.status || ')'
        WHEN 'scheduled_at' THEN 'giờ hẹn (' || to_char(OLD.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM HH24:MI')
            || ' → ' || to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM HH24:MI') || ')'
        WHEN 'care_result' THEN 'kết quả chăm sóc'
        WHEN 'booking_notes' THEN 'ghi chú'
        WHEN 'service_id' THEN 'dịch vụ'
        WHEN 'pet_id' THEN 'thú cưng'
        ELSE field.key END, ', ' ORDER BY field.key)
    INTO changed_fields FROM jsonb_each(to_jsonb(NEW)) field
    WHERE field.value IS DISTINCT FROM (to_jsonb(OLD) -> field.key);
    FOR recipient IN
        SELECT NEW.user_id UNION SELECT OLD.user_id UNION
        SELECT s.owner_id FROM shops s JOIN services v ON v.shop_id=s.id
        WHERE v.id IN (OLD.service_id, NEW.service_id)
    LOOP
        INSERT INTO notifications(user_id,type,title,body,url,data)
        VALUES (recipient,'BOOKING','Lịch hẹn đã cập nhật',
            'Lịch ' || NEW.id || ' đã cập nhật ' || changed_fields || '.',
            '/booking?appointment=' || NEW.id,
            jsonb_build_object('appointmentId',NEW.id)) RETURNING id INTO inbox_id;
        PERFORM pg_notify('pawtner_appointment_inbox',inbox_id::text);
    END LOOP;
    RETURN NEW;
END $$;
