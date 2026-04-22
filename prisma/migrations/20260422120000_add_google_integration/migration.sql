-- Add Google integration fields to users
ALTER TABLE "users" ADD COLUMN "googleAccessToken" TEXT;
ALTER TABLE "users" ADD COLUMN "googleRefreshToken" TEXT;
ALTER TABLE "users" ADD COLUMN "googleTokenExpiry" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "googleEmail" TEXT;
ALTER TABLE "users" ADD COLUMN "gmailSyncEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "gmailLastSyncAt" TIMESTAMP(3);
ALTER TABLE "users" ADD COLUMN "gmailHistoryId" TEXT;

-- Add Google Calendar fields to activities
ALTER TABLE "activities" ADD COLUMN "googleCalendarEventId" TEXT;
ALTER TABLE "activities" ADD COLUMN "googleCalendarSynced" BOOLEAN NOT NULL DEFAULT false;
