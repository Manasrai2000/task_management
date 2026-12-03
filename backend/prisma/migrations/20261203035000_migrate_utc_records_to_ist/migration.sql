-- Backfill existing UTC defaults on seeded/older users and company settings to IST
UPDATE "users" SET "timezone" = 'Asia/Kolkata' WHERE "timezone" = 'UTC';
UPDATE "company_settings" SET "default_timezone" = 'Asia/Kolkata' WHERE "default_timezone" = 'UTC';
