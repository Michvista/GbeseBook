-- Run once against the existing database before deploying multi shop support.
-- This removes the one shop per phone constraint. Shops under the same phone share a PIN.
ALTER TABLE IF EXISTS "shops" DROP CONSTRAINT IF EXISTS "shops_phone_unique";
DROP INDEX IF EXISTS "shops_phone_unique";
