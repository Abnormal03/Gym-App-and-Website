ALTER TYPE "PayoutMethod" ADD VALUE IF NOT EXISTS 'TELEBIRR';

ALTER TABLE "PayoutRequest"
  ADD COLUMN "payoutMethod" "PayoutMethod",
  ADD COLUMN "payoutAccountName" TEXT,
  ADD COLUMN "payoutAccountNumber" TEXT,
  ADD COLUMN "payoutBankName" TEXT;
