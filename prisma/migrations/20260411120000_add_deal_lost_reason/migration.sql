-- Add structured lost reason + notes captured when a deal is moved to Closed Lost
ALTER TABLE "deals" ADD COLUMN "lostReason" TEXT;
ALTER TABLE "deals" ADD COLUMN "lostNotes" TEXT;
