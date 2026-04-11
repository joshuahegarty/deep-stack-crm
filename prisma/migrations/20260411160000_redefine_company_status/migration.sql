-- Redefine CompanyStatus enum with new semantics:
--   SUSPECT, PROSPECT, QUALIFIED, ONBOARDING, CUSTOMER, LOST
-- Mapping from old values:
--   PROSPECT         -> SUSPECT      (never called by default)
--   QUALIFIED        -> QUALIFIED
--   ACTIVE_CUSTOMER  -> CUSTOMER
--   INACTIVE         -> LOST
--   CHURNED          -> LOST
--   DO_NOT_CONTACT   -> LOST

-- Drop default temporarily so we can retype the column cleanly
ALTER TABLE "companies" ALTER COLUMN "status" DROP DEFAULT;

CREATE TYPE "CompanyStatus_new" AS ENUM (
  'SUSPECT',
  'PROSPECT',
  'QUALIFIED',
  'ONBOARDING',
  'CUSTOMER',
  'LOST'
);

ALTER TABLE "companies"
  ALTER COLUMN "status" TYPE "CompanyStatus_new"
  USING (
    CASE "status"::text
      WHEN 'PROSPECT'        THEN 'SUSPECT'
      WHEN 'QUALIFIED'       THEN 'QUALIFIED'
      WHEN 'ACTIVE_CUSTOMER' THEN 'CUSTOMER'
      WHEN 'INACTIVE'        THEN 'LOST'
      WHEN 'CHURNED'         THEN 'LOST'
      WHEN 'DO_NOT_CONTACT'  THEN 'LOST'
      ELSE 'SUSPECT'
    END
  )::"CompanyStatus_new";

DROP TYPE "CompanyStatus";
ALTER TYPE "CompanyStatus_new" RENAME TO "CompanyStatus";

ALTER TABLE "companies" ALTER COLUMN "status" SET DEFAULT 'SUSPECT';
