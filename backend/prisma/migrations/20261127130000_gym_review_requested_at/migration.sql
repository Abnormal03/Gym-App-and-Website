ALTER TABLE "Gym" ADD COLUMN "reviewRequestedAt" TIMESTAMP(3);

UPDATE "Gym"
SET "reviewRequestedAt" = "createdAt";

ALTER TABLE "Gym"
ALTER COLUMN "reviewRequestedAt" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "reviewRequestedAt" SET NOT NULL;
