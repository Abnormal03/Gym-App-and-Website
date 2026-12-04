CREATE TYPE "GymLedgerEntryType" AS ENUM ('BOOKING', 'SESSION', 'CONSULTATION');

ALTER TABLE "GymLedgerEntry"
ADD COLUMN "bookingOrderItemId" INTEGER,
ADD COLUMN "entryType" "GymLedgerEntryType" NOT NULL DEFAULT 'SESSION';

UPDATE "GymLedgerEntry" AS entry
SET "entryType" = 'CONSULTATION'
FROM "OrderItem" AS item
WHERE entry."orderItemId" = item.id
  AND item.type = 'CONSULTATION';

ALTER TABLE "GymLedgerEntry"
ADD CONSTRAINT "GymLedgerEntry_bookingOrderItemId_fkey"
FOREIGN KEY ("bookingOrderItemId") REFERENCES "OrderItem"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "GymLedgerEntry_bookingOrderItemId_key"
ON "GymLedgerEntry"("bookingOrderItemId");

INSERT INTO "GymLedgerEntry" (
  "gymId",
  "orderItemId",
  "bookingOrderItemId",
  "sessionId",
  "payoutRequestId",
  "amount",
  "status",
  "entryType",
  "createdAt"
)
SELECT
  orders."gymId",
  item.id,
  item.id,
  NULL,
  NULL,
  item.amount,
  'AVAILABLE',
  'BOOKING',
  COALESCE(payment."updatedAt", payment."createdAt", CURRENT_TIMESTAMP)
FROM "OrderItem" AS item
JOIN "Order" AS orders ON orders.id = item."orderId"
JOIN "Payment" AS payment ON payment."bookingId" = orders."bookingId"
WHERE item.type = 'GYM_BOOKING'
  AND item.amount > 0
  AND payment.status = 'success'
  AND payment."refundedAt" IS NULL
  AND orders."needsManualRefund" = false
ON CONFLICT ("bookingOrderItemId") DO NOTHING;
