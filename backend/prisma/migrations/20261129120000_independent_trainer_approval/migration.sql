CREATE TYPE "ProviderApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "ProviderApprovalDecision" AS ENUM ('APPROVED', 'REJECTED');

ALTER TABLE "Provider"
  ADD COLUMN "approvalStatus" "ProviderApprovalStatus" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedBySuperAdminId" INTEGER,
  ADD COLUMN "rejectionReason" TEXT;

CREATE INDEX "Provider_approvalStatus_gymId_type_idx"
  ON "Provider"("approvalStatus", "gymId", "type");

ALTER TABLE "Provider"
  ADD CONSTRAINT "Provider_reviewedBySuperAdminId_fkey"
  FOREIGN KEY ("reviewedBySuperAdminId") REFERENCES "SuperAdmin"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ProviderApprovalAudit" (
  "id" SERIAL NOT NULL,
  "providerId" INTEGER NOT NULL,
  "superAdminId" INTEGER NOT NULL,
  "decision" "ProviderApprovalDecision" NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProviderApprovalAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProviderApprovalAudit_providerId_createdAt_idx"
  ON "ProviderApprovalAudit"("providerId", "createdAt");
CREATE INDEX "ProviderApprovalAudit_superAdminId_createdAt_idx"
  ON "ProviderApprovalAudit"("superAdminId", "createdAt");

ALTER TABLE "ProviderApprovalAudit"
  ADD CONSTRAINT "ProviderApprovalAudit_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "Provider"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProviderApprovalAudit"
  ADD CONSTRAINT "ProviderApprovalAudit_superAdminId_fkey"
  FOREIGN KEY ("superAdminId") REFERENCES "SuperAdmin"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
