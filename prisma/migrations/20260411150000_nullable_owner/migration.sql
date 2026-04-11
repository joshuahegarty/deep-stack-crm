-- Allow companies and deals to be unassigned (ownerId nullable)
ALTER TABLE "companies" ALTER COLUMN "ownerId" DROP NOT NULL;
ALTER TABLE "deals" ALTER COLUMN "ownerId" DROP NOT NULL;
