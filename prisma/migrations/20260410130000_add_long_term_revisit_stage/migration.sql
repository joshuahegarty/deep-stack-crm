-- Add the "Long Term Revisit" pipeline stage so GHL opportunities in
-- that GHL stage map across cleanly instead of falling back to Inbound.
INSERT INTO "pipeline_stages" ("id", "name", "order", "colour", "probability", "isDefault", "isWon", "isLost", "createdAt", "updatedAt")
SELECT gen_random_uuid(), 'Long Term Revisit', 15, '#64748b', 10, false, false, false, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "pipeline_stages" WHERE LOWER("name") = 'long term revisit'
);
