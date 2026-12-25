ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
    CHECK (status IN (
        'PENDING', 'CONFIRMED', 'RECEIVED', 'IN_PROGRESS',
        'COMPLETED', 'RETURNED', 'EXPIRED', 'NO_SHOW',
        'CANCELLED', 'REJECTED_BY_SHOP', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_SHOP'
    ));
