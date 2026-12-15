-- The sample "Mangala Isai Ensemble" orchestra gets the nadaswaram video and, where the
-- test orchestra account exists, that account becomes its owner (so it can be edited and
-- receives enquiries). The duplicate artist page added earlier is removed.
DO $$
DECLARE
  uid uuid;
BEGIN
  DELETE FROM "music"."artist_profiles" WHERE "slug" = 'sample-voices-mangala-isai';

  INSERT INTO "music"."performances" ("id", "orchestraProfileId", "mediaAssetId", "title", "description", "genre", "status", "createdAt", "updatedAt")
  SELECT '00000000-0000-4000-800b-000000000011', '00000000-0000-4000-8002-000000000001', '00000000-0000-4000-800a-000000000010',
    'A play of Nadaswaram · Thamizhpparithi Maari',
    'Recording from Wikimedia Commons, CC BY-SA 3.0, uploaded or produced by Thamizhpparithi Maari (TamilWiki Media Contest). Shown as a sample; the performer is not a Softwave member.',
    'Devotional', 'PUBLISHED', now(), now()
  WHERE EXISTS (SELECT 1 FROM "music"."orchestra_profiles" WHERE "id" = '00000000-0000-4000-8002-000000000001')
    AND EXISTS (SELECT 1 FROM "music"."media_assets" WHERE "id" = '00000000-0000-4000-800a-000000000010')
  ON CONFLICT DO NOTHING;

  SELECT "id" INTO uid FROM "music"."users" WHERE "email" = 'orchestra@softwave.test';
  IF uid IS NOT NULL AND EXISTS (SELECT 1 FROM "music"."orchestra_profiles" WHERE "id" = '00000000-0000-4000-8002-000000000001') THEN
    DELETE FROM "music"."orchestra_members" WHERE "orchestraProfileId" = '00000000-0000-4000-8002-000000000001';
    INSERT INTO "music"."orchestra_members" ("id", "userId", "orchestraProfileId", "role")
    VALUES ('00000000-0000-4000-8003-000000000011', uid, '00000000-0000-4000-8002-000000000001', 'OWNER') ON CONFLICT DO NOTHING;
  END IF;
END $$;
