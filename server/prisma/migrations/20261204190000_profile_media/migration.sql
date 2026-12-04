-- AlterTable
ALTER TABLE "music"."artist_profiles" ADD COLUMN     "coverUrl" VARCHAR(2000) NOT NULL DEFAULT '',
ADD COLUMN     "headline" VARCHAR(160) NOT NULL DEFAULT '',
ADD COLUMN     "imageUrl" VARCHAR(2000) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "music"."orchestra_profiles" ADD COLUMN     "coverUrl" VARCHAR(2000) NOT NULL DEFAULT '',
ADD COLUMN     "headline" VARCHAR(160) NOT NULL DEFAULT '',
ADD COLUMN     "imageUrl" VARCHAR(2000) NOT NULL DEFAULT '';

