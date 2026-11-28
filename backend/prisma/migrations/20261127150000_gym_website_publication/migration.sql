ALTER TABLE "GymAdmin"
  ADD COLUMN "websiteLogoUrl" TEXT,
  ADD COLUMN "websiteHeadline" TEXT,
  ADD COLUMN "websitePrimaryColor" TEXT,
  ADD COLUMN "websiteIntro" TEXT,
  ADD COLUMN "websiteContactEmail" TEXT,
  ADD COLUMN "websiteContactPhone" TEXT;

ALTER TABLE "Gym" ADD COLUMN "websitePublished" BOOLEAN NOT NULL DEFAULT false;
