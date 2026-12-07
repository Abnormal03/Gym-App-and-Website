CREATE TYPE "CommunityContentStatus" AS ENUM ('VISIBLE', 'HIDDEN', 'REMOVED');
CREATE TYPE "CommunityReportStatus" AS ENUM ('PENDING', 'DISMISSED', 'ACTIONED');
CREATE TYPE "CommunityReportReason" AS ENUM ('SPAM', 'INAPPROPRIATE', 'MISLEADING', 'HARASSMENT', 'OTHER');

CREATE TABLE "CommunityPost" (
  "id" SERIAL NOT NULL,
  "authorId" INTEGER NOT NULL,
  "text" VARCHAR(2000) NOT NULL,
  "status" "CommunityContentStatus" NOT NULL DEFAULT 'VISIBLE',
  "hiddenAt" TIMESTAMP(3),
  "removedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunityPost_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CommunityPostImage" (
  "id" SERIAL NOT NULL,
  "postId" INTEGER NOT NULL,
  "url" VARCHAR(2048) NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "CommunityPostImage_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CommunityPostLike" (
  "id" SERIAL NOT NULL,
  "postId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunityPostLike_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CommunityComment" (
  "id" SERIAL NOT NULL,
  "postId" INTEGER NOT NULL,
  "authorId" INTEGER NOT NULL,
  "text" VARCHAR(1000) NOT NULL,
  "status" "CommunityContentStatus" NOT NULL DEFAULT 'VISIBLE',
  "hiddenAt" TIMESTAMP(3),
  "removedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunityComment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CommunityReport" (
  "id" SERIAL NOT NULL,
  "postId" INTEGER,
  "commentId" INTEGER,
  "reporterId" INTEGER NOT NULL,
  "reason" "CommunityReportReason" NOT NULL,
  "details" VARCHAR(1000),
  "status" "CommunityReportStatus" NOT NULL DEFAULT 'PENDING',
  "resolutionAction" TEXT,
  "resolutionNote" VARCHAR(1000),
  "handledBySuperAdminId" INTEGER,
  "handledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommunityReport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommunityReport_exactly_one_target" CHECK (("postId" IS NOT NULL)::integer + ("commentId" IS NOT NULL)::integer = 1)
);

CREATE UNIQUE INDEX "CommunityPostImage_postId_position_key" ON "CommunityPostImage"("postId", "position");
CREATE INDEX "CommunityPost_status_createdAt_id_idx" ON "CommunityPost"("status", "createdAt", "id");
CREATE INDEX "CommunityPost_authorId_createdAt_idx" ON "CommunityPost"("authorId", "createdAt");
CREATE UNIQUE INDEX "CommunityPostLike_postId_userId_key" ON "CommunityPostLike"("postId", "userId");
CREATE INDEX "CommunityPostLike_userId_createdAt_idx" ON "CommunityPostLike"("userId", "createdAt");
CREATE INDEX "CommunityComment_postId_status_createdAt_id_idx" ON "CommunityComment"("postId", "status", "createdAt", "id");
CREATE INDEX "CommunityComment_authorId_createdAt_idx" ON "CommunityComment"("authorId", "createdAt");
CREATE INDEX "CommunityReport_status_createdAt_idx" ON "CommunityReport"("status", "createdAt");
CREATE INDEX "CommunityReport_postId_reporterId_status_idx" ON "CommunityReport"("postId", "reporterId", "status");
CREATE INDEX "CommunityReport_commentId_reporterId_status_idx" ON "CommunityReport"("commentId", "reporterId", "status");
CREATE UNIQUE INDEX "CommunityReport_pending_post_reporter_key" ON "CommunityReport"("postId", "reporterId") WHERE "postId" IS NOT NULL AND "status" = 'PENDING';
CREATE UNIQUE INDEX "CommunityReport_pending_comment_reporter_key" ON "CommunityReport"("commentId", "reporterId") WHERE "commentId" IS NOT NULL AND "status" = 'PENDING';

ALTER TABLE "CommunityPost" ADD CONSTRAINT "CommunityPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityPostImage" ADD CONSTRAINT "CommunityPostImage_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommunityPostLike" ADD CONSTRAINT "CommunityPostLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommunityPostLike" ADD CONSTRAINT "CommunityPostLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityComment" ADD CONSTRAINT "CommunityComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommunityComment" ADD CONSTRAINT "CommunityComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityReport" ADD CONSTRAINT "CommunityReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CommunityPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityReport" ADD CONSTRAINT "CommunityReport_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "CommunityComment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityReport" ADD CONSTRAINT "CommunityReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CommunityReport" ADD CONSTRAINT "CommunityReport_handledBySuperAdminId_fkey" FOREIGN KEY ("handledBySuperAdminId") REFERENCES "SuperAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
