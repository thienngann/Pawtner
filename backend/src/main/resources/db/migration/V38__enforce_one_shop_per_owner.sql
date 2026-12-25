WITH reassigned AS (
    UPDATE shops AS shop
    SET owner_id = assignment.owner_id
    FROM (VALUES
        ('00000000-0000-4000-8000-000000000301'::uuid, '00000000-0000-4000-8000-000000000113'::uuid),
        ('00000000-0000-4000-8000-000000000302'::uuid, '00000000-0000-4000-8000-000000000110'::uuid),
        ('00000000-0000-4000-8000-000000000305'::uuid, '00000000-0000-4000-8000-000000000111'::uuid)
    ) AS assignment(shop_id, owner_id)
    JOIN users AS recipient ON recipient.id = assignment.owner_id
    WHERE shop.id = assignment.shop_id
      AND shop.owner_id = '00000000-0000-4000-8000-000000000102'
      AND recipient.role = 'USER'
      AND NOT EXISTS (SELECT 1 FROM shops WHERE owner_id = recipient.id)
      AND NOT EXISTS (
          SELECT 1 FROM shop_applications
          WHERE applicant_id = recipient.id AND status IN ('PENDING', 'APPROVED')
      )
    RETURNING shop.id, shop.owner_id
), promoted AS (
    UPDATE users AS recipient
    SET role = 'SHOP_OWNER'
    FROM reassigned
    WHERE recipient.id = reassigned.owner_id
)
UPDATE appointment_event_outbox AS event
SET shop_owner_id = reassigned.owner_id
FROM reassigned
WHERE event.shop_id = reassigned.id
  AND event.shop_owner_id = '00000000-0000-4000-8000-000000000102'
  AND event.notification_delivered_at IS NULL;

ALTER TABLE shops ADD CONSTRAINT shops_one_per_owner UNIQUE (owner_id);
