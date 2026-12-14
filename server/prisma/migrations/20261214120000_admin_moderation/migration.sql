-- AlterTable
ALTER TABLE "music"."artist_profiles" ADD COLUMN     "hiddenAt" TIMESTAMPTZ(3),
ADD COLUMN     "hiddenReason" VARCHAR(500) NOT NULL DEFAULT '',
ADD COLUMN     "verifiedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "music"."music_releases" ADD COLUMN     "hiddenAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "music"."orchestra_profiles" ADD COLUMN     "hiddenAt" TIMESTAMPTZ(3),
ADD COLUMN     "hiddenReason" VARCHAR(500) NOT NULL DEFAULT '',
ADD COLUMN     "verifiedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "music"."performances" ADD COLUMN     "hiddenAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "music"."content_reports" (
    "id" UUID NOT NULL,
    "reporterId" UUID NOT NULL,
    "artistProfileId" UUID,
    "orchestraProfileId" UUID,
    "performanceId" UUID,
    "reason" VARCHAR(60) NOT NULL,
    "details" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(3),

    CONSTRAINT "content_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "content_reports_resolvedAt_createdAt_idx" ON "music"."content_reports"("resolvedAt", "createdAt");

-- AddForeignKey
ALTER TABLE "music"."content_reports" ADD CONSTRAINT "content_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."content_reports" ADD CONSTRAINT "content_reports_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "music"."artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."content_reports" ADD CONSTRAINT "content_reports_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."content_reports" ADD CONSTRAINT "content_reports_performanceId_fkey" FOREIGN KEY ("performanceId") REFERENCES "music"."performances"("id") ON DELETE CASCADE ON UPDATE CASCADE;

