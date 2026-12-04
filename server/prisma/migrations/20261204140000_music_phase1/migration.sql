-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "music";

-- CreateEnum
CREATE TYPE "music"."AccountRole" AS ENUM ('FAN', 'ARTIST', 'EVENT_BOOKER', 'ADMIN');

-- CreateEnum
CREATE TYPE "music"."OrchestraRole" AS ENUM ('OWNER', 'MANAGER', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "music"."PerformanceStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "music"."ReleaseStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "music"."QuoteStatus" AS ENUM ('SENT', 'ACCEPTED', 'REPLACED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "music"."BookingStatus" AS ENUM ('ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'EVENT_COMPLETED');

-- CreateEnum
CREATE TYPE "music"."AvailabilityKind" AS ENUM ('UNAVAILABLE', 'CONFIRMED_BOOKING');

-- CreateTable
CREATE TABLE "music"."users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "displayName" VARCHAR(120) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."sessions" (
    "id" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."role_grants" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "music"."AccountRole" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."artist_profiles" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "displayName" VARCHAR(160) NOT NULL,
    "bio" VARCHAR(3000) NOT NULL DEFAULT '',
    "city" VARCHAR(120) NOT NULL DEFAULT '',
    "country" VARCHAR(80) NOT NULL DEFAULT 'India',
    "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "artist_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."orchestra_profiles" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "displayName" VARCHAR(160) NOT NULL,
    "bio" VARCHAR(3000) NOT NULL DEFAULT '',
    "city" VARCHAR(120) NOT NULL DEFAULT '',
    "country" VARCHAR(80) NOT NULL DEFAULT 'India',
    "travelArea" VARCHAR(500) NOT NULL DEFAULT '',
    "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ensembleSize" VARCHAR(120) NOT NULL DEFAULT '',
    "startingPriceMinor" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orchestra_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."orchestra_members" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "artistProfileId" UUID,
    "role" "music"."OrchestraRole" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orchestra_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."media_assets" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(40) NOT NULL DEFAULT 'external',
    "storageKey" VARCHAR(500),
    "publicUrl" VARCHAR(2000),
    "mimeType" VARCHAR(120),
    "sizeBytes" BIGINT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."performances" (
    "id" UUID NOT NULL,
    "artistProfileId" UUID,
    "orchestraProfileId" UUID,
    "mediaAssetId" UUID,
    "title" VARCHAR(180) NOT NULL,
    "description" VARCHAR(2000) NOT NULL DEFAULT '',
    "genre" VARCHAR(100) NOT NULL DEFAULT '',
    "status" "music"."PerformanceStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "performances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."music_releases" (
    "id" UUID NOT NULL,
    "artistProfileId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "releaseType" VARCHAR(40) NOT NULL DEFAULT 'SINGLE',
    "releaseDate" DATE,
    "status" "music"."ReleaseStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "music_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."music_tracks" (
    "id" UUID NOT NULL,
    "releaseId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "durationSec" INTEGER,
    "audioUrl" VARCHAR(2000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "music_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."artist_followers" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "artistProfileId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artist_followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."orchestra_followers" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orchestra_followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."orchestra_shortlists" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orchestra_shortlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."saved_tracks" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."service_packages" (
    "id" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(2000) NOT NULL DEFAULT '',
    "priceMinor" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "durationMinutes" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."booking_requests" (
    "id" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "contactName" VARCHAR(120) NOT NULL,
    "customerPhone" VARCHAR(40) NOT NULL,
    "eventType" VARCHAR(80) NOT NULL,
    "eventDate" DATE NOT NULL,
    "city" VARCHAR(120) NOT NULL,
    "guestCount" INTEGER NOT NULL,
    "musicPreference" VARCHAR(300) NOT NULL DEFAULT '',
    "durationMinutes" INTEGER,
    "budgetMinor" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "notes" VARCHAR(3000) NOT NULL DEFAULT '',
    "status" "music"."BookingStatus" NOT NULL DEFAULT 'ENQUIRY_RECEIVED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "booking_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."booking_quotes" (
    "id" UUID NOT NULL,
    "bookingRequestId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "inclusions" VARCHAR(3000) NOT NULL,
    "exclusions" VARCHAR(3000) NOT NULL DEFAULT '',
    "paymentTerms" VARCHAR(2000) NOT NULL DEFAULT '',
    "cancellationTerms" VARCHAR(2000) NOT NULL DEFAULT '',
    "status" "music"."QuoteStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."booking_status_events" (
    "id" UUID NOT NULL,
    "bookingRequestId" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "status" "music"."BookingStatus" NOT NULL,
    "note" VARCHAR(1000) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music"."availability_slots" (
    "id" UUID NOT NULL,
    "orchestraProfileId" UUID NOT NULL,
    "bookingRequestId" UUID,
    "date" DATE NOT NULL,
    "kind" "music"."AvailabilityKind" NOT NULL,
    "reason" VARCHAR(500) NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_slots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "music"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "music"."sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_expiresAt_idx" ON "music"."sessions"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "role_grants_userId_role_key" ON "music"."role_grants"("userId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "artist_profiles_slug_key" ON "music"."artist_profiles"("slug");

-- CreateIndex
CREATE INDEX "artist_profiles_isPublished_city_idx" ON "music"."artist_profiles"("isPublished", "city");

-- CreateIndex
CREATE UNIQUE INDEX "orchestra_profiles_slug_key" ON "music"."orchestra_profiles"("slug");

-- CreateIndex
CREATE INDEX "orchestra_profiles_isPublished_city_idx" ON "music"."orchestra_profiles"("isPublished", "city");

-- CreateIndex
CREATE INDEX "orchestra_members_orchestraProfileId_role_idx" ON "music"."orchestra_members"("orchestraProfileId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "orchestra_members_userId_orchestraProfileId_key" ON "music"."orchestra_members"("userId", "orchestraProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "performances_mediaAssetId_key" ON "music"."performances"("mediaAssetId");

-- CreateIndex
CREATE INDEX "performances_artistProfileId_status_idx" ON "music"."performances"("artistProfileId", "status");

-- CreateIndex
CREATE INDEX "performances_orchestraProfileId_status_idx" ON "music"."performances"("orchestraProfileId", "status");

-- CreateIndex
CREATE INDEX "music_releases_artistProfileId_status_idx" ON "music"."music_releases"("artistProfileId", "status");

-- CreateIndex
CREATE INDEX "music_tracks_releaseId_idx" ON "music"."music_tracks"("releaseId");

-- CreateIndex
CREATE INDEX "artist_followers_artistProfileId_idx" ON "music"."artist_followers"("artistProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "artist_followers_userId_artistProfileId_key" ON "music"."artist_followers"("userId", "artistProfileId");

-- CreateIndex
CREATE INDEX "orchestra_followers_orchestraProfileId_idx" ON "music"."orchestra_followers"("orchestraProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "orchestra_followers_userId_orchestraProfileId_key" ON "music"."orchestra_followers"("userId", "orchestraProfileId");

-- CreateIndex
CREATE INDEX "orchestra_shortlists_userId_createdAt_idx" ON "music"."orchestra_shortlists"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "orchestra_shortlists_userId_orchestraProfileId_key" ON "music"."orchestra_shortlists"("userId", "orchestraProfileId");

-- CreateIndex
CREATE INDEX "saved_tracks_userId_createdAt_idx" ON "music"."saved_tracks"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "saved_tracks_userId_trackId_key" ON "music"."saved_tracks"("userId", "trackId");

-- CreateIndex
CREATE INDEX "service_packages_orchestraProfileId_idx" ON "music"."service_packages"("orchestraProfileId");

-- CreateIndex
CREATE INDEX "booking_requests_customerId_createdAt_idx" ON "music"."booking_requests"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "booking_requests_orchestraProfileId_eventDate_status_idx" ON "music"."booking_requests"("orchestraProfileId", "eventDate", "status");

-- CreateIndex
CREATE INDEX "booking_quotes_bookingRequestId_createdAt_idx" ON "music"."booking_quotes"("bookingRequestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "booking_quotes_bookingRequestId_revision_key" ON "music"."booking_quotes"("bookingRequestId", "revision");

-- CreateIndex
CREATE INDEX "booking_status_events_bookingRequestId_createdAt_idx" ON "music"."booking_status_events"("bookingRequestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "availability_slots_bookingRequestId_key" ON "music"."availability_slots"("bookingRequestId");

-- CreateIndex
CREATE INDEX "availability_slots_orchestraProfileId_date_idx" ON "music"."availability_slots"("orchestraProfileId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "availability_slots_orchestraProfileId_date_key" ON "music"."availability_slots"("orchestraProfileId", "date");

-- AddForeignKey
ALTER TABLE "music"."sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."role_grants" ADD CONSTRAINT "role_grants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."artist_profiles" ADD CONSTRAINT "artist_profiles_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_members" ADD CONSTRAINT "orchestra_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_members" ADD CONSTRAINT "orchestra_members_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_members" ADD CONSTRAINT "orchestra_members_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "music"."artist_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."performances" ADD CONSTRAINT "performances_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "music"."artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."performances" ADD CONSTRAINT "performances_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."performances" ADD CONSTRAINT "performances_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "music"."media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."music_releases" ADD CONSTRAINT "music_releases_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "music"."artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."music_tracks" ADD CONSTRAINT "music_tracks_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "music"."music_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."artist_followers" ADD CONSTRAINT "artist_followers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."artist_followers" ADD CONSTRAINT "artist_followers_artistProfileId_fkey" FOREIGN KEY ("artistProfileId") REFERENCES "music"."artist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_followers" ADD CONSTRAINT "orchestra_followers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_followers" ADD CONSTRAINT "orchestra_followers_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_shortlists" ADD CONSTRAINT "orchestra_shortlists_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."orchestra_shortlists" ADD CONSTRAINT "orchestra_shortlists_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."saved_tracks" ADD CONSTRAINT "saved_tracks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "music"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."saved_tracks" ADD CONSTRAINT "saved_tracks_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "music"."music_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."service_packages" ADD CONSTRAINT "service_packages_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_requests" ADD CONSTRAINT "booking_requests_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "music"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_requests" ADD CONSTRAINT "booking_requests_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_quotes" ADD CONSTRAINT "booking_quotes_bookingRequestId_fkey" FOREIGN KEY ("bookingRequestId") REFERENCES "music"."booking_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_quotes" ADD CONSTRAINT "booking_quotes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "music"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_status_events" ADD CONSTRAINT "booking_status_events_bookingRequestId_fkey" FOREIGN KEY ("bookingRequestId") REFERENCES "music"."booking_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."booking_status_events" ADD CONSTRAINT "booking_status_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "music"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."availability_slots" ADD CONSTRAINT "availability_slots_orchestraProfileId_fkey" FOREIGN KEY ("orchestraProfileId") REFERENCES "music"."orchestra_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music"."availability_slots" ADD CONSTRAINT "availability_slots_bookingRequestId_fkey" FOREIGN KEY ("bookingRequestId") REFERENCES "music"."booking_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
