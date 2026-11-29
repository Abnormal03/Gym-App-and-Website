CREATE TYPE "PayoutRoute" AS ENUM ('GYM_ADMIN', 'SUPER_ADMIN');

ALTER TABLE "PayoutRequest"
  ADD COLUMN "payoutRoute" "PayoutRoute" NOT NULL DEFAULT 'GYM_ADMIN',
  ADD COLUMN "decidedBySuperAdminId" INTEGER;

CREATE INDEX "PayoutRequest_payoutRoute_status_idx"
  ON "PayoutRequest"("payoutRoute", "status");

ALTER TABLE "PayoutRequest"
  ADD CONSTRAINT "PayoutRequest_decidedBySuperAdminId_fkey"
  FOREIGN KEY ("decidedBySuperAdminId") REFERENCES "SuperAdmin"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
