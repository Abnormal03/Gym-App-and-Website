ALTER TABLE "Gym"
ADD COLUMN "independentTrainerSessionFee" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TYPE "TrainerGymPartnershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'REVOKED');

CREATE TABLE "TrainerGymPartnership" (
  "id" SERIAL NOT NULL,
  "providerId" INTEGER NOT NULL,
  "gymId" INTEGER NOT NULL,
  "status" "TrainerGymPartnershipStatus" NOT NULL DEFAULT 'PENDING',
  "agreedSessionFee" DECIMAL(12,2) NOT NULL,
  "proposedSessionFee" DECIMAL(12,2),
  "proposedByProvider" BOOLEAN,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  "decidedByAdminId" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TrainerGymPartnership_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TrainerGymPartnership_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TrainerGymPartnership_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TrainerGymPartnership_decidedByAdminId_fkey" FOREIGN KEY ("decidedByAdminId") REFERENCES "GymAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TrainerGymPartnership_providerId_gymId_key" ON "TrainerGymPartnership"("providerId", "gymId");
CREATE INDEX "TrainerGymPartnership_gymId_status_requestedAt_idx" ON "TrainerGymPartnership"("gymId", "status", "requestedAt");
CREATE INDEX "TrainerGymPartnership_providerId_status_idx" ON "TrainerGymPartnership"("providerId", "status");

CREATE TABLE "GymLedgerEntry" (
  "id" SERIAL NOT NULL,
  "gymId" INTEGER NOT NULL,
  "orderItemId" INTEGER NOT NULL,
  "sessionId" INTEGER,
  "payoutRequestId" INTEGER,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "EarningStatus" NOT NULL DEFAULT 'AVAILABLE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GymLedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "GymLedgerEntry_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "GymLedgerEntry_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "GymLedgerEntry_payoutRequestId_fkey" FOREIGN KEY ("payoutRequestId") REFERENCES "PayoutRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "GymLedgerEntry_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GymLedgerEntry_sessionId_key" ON "GymLedgerEntry"("sessionId");
CREATE INDEX "GymLedgerEntry_gymId_status_idx" ON "GymLedgerEntry"("gymId", "status");

CREATE TYPE "PayoutPayeeType" AS ENUM ('PROVIDER', 'GYM');
ALTER TABLE "PayoutRequest" ALTER COLUMN "providerId" DROP NOT NULL;
ALTER TABLE "PayoutRequest" ADD COLUMN "payeeType" "PayoutPayeeType" NOT NULL DEFAULT 'PROVIDER';
UPDATE "PayoutRequest" SET "payoutRoute" = 'SUPER_ADMIN';
ALTER TABLE "TrainingSession" ADD COLUMN "hostGymFee" DECIMAL(12,2);
ALTER TABLE "PayoutRequest" ADD COLUMN "saasFeeAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayoutRequest" ADD COLUMN "chapaFeeAmount" DECIMAL(12,2);
ALTER TABLE "PayoutRequest" ADD COLUMN "netAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
UPDATE "PayoutRequest" SET "netAmount" = "amount";
ALTER TABLE "Payment" ADD COLUMN "refundedBySuperAdminId" INTEGER;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_refundedBySuperAdminId_fkey" FOREIGN KEY ("refundedBySuperAdminId") REFERENCES "SuperAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
