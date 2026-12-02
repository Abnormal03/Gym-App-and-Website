CREATE TYPE "ChatMessageType" AS ENUM ('TEXT', 'VIDEO');
CREATE TYPE "VideoReportTarget" AS ENUM ('PROVIDER_INTRO', 'CHAT_MESSAGE');
CREATE TYPE "VideoReportReason" AS ENUM ('SPAM', 'INAPPROPRIATE', 'MISLEADING', 'COPYRIGHT', 'OTHER');
CREATE TYPE "VideoReportStatus" AS ENUM ('PENDING', 'DISMISSED', 'ACTIONED');

ALTER TABLE "Provider" ADD COLUMN "introVideoUrl" TEXT;
ALTER TABLE "Message"
  ADD COLUMN "type" "ChatMessageType" NOT NULL DEFAULT 'TEXT',
  ADD COLUMN "videoUrl" TEXT,
  ADD COLUMN "videoRemovedAt" TIMESTAMP(3);

CREATE TABLE "VideoReport" (
  "id" SERIAL NOT NULL,
  "targetType" "VideoReportTarget" NOT NULL,
  "providerId" INTEGER,
  "messageId" INTEGER,
  "reporterRole" TEXT NOT NULL,
  "reporterId" INTEGER NOT NULL,
  "reason" "VideoReportReason" NOT NULL,
  "details" TEXT,
  "videoUrlSnapshot" TEXT NOT NULL,
  "targetLabelSnapshot" TEXT NOT NULL,
  "targetBodySnapshot" TEXT,
  "status" "VideoReportStatus" NOT NULL DEFAULT 'PENDING',
  "resolutionNote" TEXT,
  "handledBySuperAdminId" INTEGER,
  "handledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VideoReport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VideoReport_target_check" CHECK (
    ("targetType" = 'PROVIDER_INTRO' AND "providerId" IS NOT NULL AND "messageId" IS NULL) OR
    ("targetType" = 'CHAT_MESSAGE' AND "messageId" IS NOT NULL AND "providerId" IS NULL)
  )
);

CREATE INDEX "VideoReport_status_createdAt_idx" ON "VideoReport"("status", "createdAt");
CREATE INDEX "VideoReport_targetType_providerId_idx" ON "VideoReport"("targetType", "providerId");
CREATE INDEX "VideoReport_targetType_messageId_idx" ON "VideoReport"("targetType", "messageId");
ALTER TABLE "VideoReport" ADD CONSTRAINT "VideoReport_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VideoReport" ADD CONSTRAINT "VideoReport_messageId_fkey"
  FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VideoReport" ADD CONSTRAINT "VideoReport_handledBySuperAdminId_fkey"
  FOREIGN KEY ("handledBySuperAdminId") REFERENCES "SuperAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
