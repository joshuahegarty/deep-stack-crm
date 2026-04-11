-- CreateEnum
CREATE TYPE "SalesRoomStatus" AS ENUM ('DRAFT', 'ACTIVE', 'WON', 'LOST', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SalesRoomBlockType" AS ENUM ('WELCOME', 'DOCUMENT', 'VIDEO', 'RATE_CARD', 'TRANSCRIPT', 'NEXT_STEPS', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ResourceLibraryCategory" AS ENUM ('OVERVIEW', 'CASE_STUDY', 'PRICING', 'ONBOARDING', 'TECHNICAL', 'LEGAL', 'MARKETING', 'OTHER');

-- CreateEnum
CREATE TYPE "MapOwnerSide" AS ENUM ('SELLER', 'BUYER');

-- CreateEnum
CREATE TYPE "SalesRoomEventType" AS ENUM ('ROOM_OPENED', 'BLOCK_VIEWED', 'DOC_DOWNLOADED', 'VIDEO_STARTED', 'VIDEO_PROGRESS', 'VIDEO_COMPLETED', 'RATE_CARD_VIEWED', 'TRANSCRIPT_VIEWED', 'MAP_ITEM_TOGGLED', 'CTA_CLICKED', 'COMMENT_ADDED', 'ROOM_FORWARDED', 'VISITOR_IDENTIFIED');

-- CreateTable
CREATE TABLE "sales_rooms" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" "SalesRoomStatus" NOT NULL DEFAULT 'DRAFT',
    "heatScore" INTEGER NOT NULL DEFAULT 0,
    "lastActivityAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "dealId" TEXT,
    "companyId" TEXT,
    "ownerId" TEXT,

    CONSTRAINT "sales_rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_room_blocks" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "type" "SalesRoomBlockType" NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "bodyMarkdown" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "fileSizeBytes" INTEGER,
    "videoUrl" TEXT,
    "videoThumbnail" TEXT,
    "rateCardJson" JSONB,
    "transcriptText" TEXT,
    "libraryItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_room_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_library_items" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "SalesRoomBlockType" NOT NULL,
    "category" "ResourceLibraryCategory",
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bodyMarkdown" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "fileSizeBytes" INTEGER,
    "videoUrl" TEXT,
    "videoThumbnail" TEXT,
    "rateCardJson" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ownerId" TEXT,

    CONSTRAINT "resource_library_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_room_map_items" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "ownerSide" "MapOwnerSide" NOT NULL DEFAULT 'SELLER',
    "dueDate" TIMESTAMP(3),
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_room_map_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_room_visitors" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT,
    "jobTitle" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visitCount" INTEGER NOT NULL DEFAULT 1,
    "anonymousKey" TEXT,

    CONSTRAINT "sales_room_visitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_room_events" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "visitorId" TEXT,
    "type" "SalesRoomEventType" NOT NULL,
    "blockId" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_room_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sales_rooms_slug_key" ON "sales_rooms"("slug");
CREATE INDEX "sales_rooms_slug_idx" ON "sales_rooms"("slug");
CREATE INDEX "sales_rooms_dealId_idx" ON "sales_rooms"("dealId");
CREATE INDEX "sales_rooms_companyId_idx" ON "sales_rooms"("companyId");
CREATE INDEX "sales_rooms_ownerId_idx" ON "sales_rooms"("ownerId");
CREATE INDEX "sales_rooms_status_idx" ON "sales_rooms"("status");

-- CreateIndex
CREATE INDEX "sales_room_blocks_roomId_idx" ON "sales_room_blocks"("roomId");
CREATE INDEX "sales_room_blocks_libraryItemId_idx" ON "sales_room_blocks"("libraryItemId");

-- CreateIndex
CREATE INDEX "resource_library_items_type_idx" ON "resource_library_items"("type");
CREATE INDEX "resource_library_items_category_idx" ON "resource_library_items"("category");
CREATE INDEX "resource_library_items_isActive_idx" ON "resource_library_items"("isActive");

-- CreateIndex
CREATE INDEX "sales_room_map_items_roomId_idx" ON "sales_room_map_items"("roomId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_room_visitors_roomId_email_key" ON "sales_room_visitors"("roomId", "email");
CREATE UNIQUE INDEX "sales_room_visitors_roomId_anonymousKey_key" ON "sales_room_visitors"("roomId", "anonymousKey");
CREATE INDEX "sales_room_visitors_roomId_idx" ON "sales_room_visitors"("roomId");

-- CreateIndex
CREATE INDEX "sales_room_events_roomId_idx" ON "sales_room_events"("roomId");
CREATE INDEX "sales_room_events_visitorId_idx" ON "sales_room_events"("visitorId");
CREATE INDEX "sales_room_events_type_idx" ON "sales_room_events"("type");
CREATE INDEX "sales_room_events_createdAt_idx" ON "sales_room_events"("createdAt");

-- AddForeignKey
ALTER TABLE "sales_rooms" ADD CONSTRAINT "sales_rooms_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sales_rooms" ADD CONSTRAINT "sales_rooms_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sales_rooms" ADD CONSTRAINT "sales_rooms_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_blocks" ADD CONSTRAINT "sales_room_blocks_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "sales_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sales_room_blocks" ADD CONSTRAINT "sales_room_blocks_libraryItemId_fkey" FOREIGN KEY ("libraryItemId") REFERENCES "resource_library_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_library_items" ADD CONSTRAINT "resource_library_items_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_map_items" ADD CONSTRAINT "sales_room_map_items_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "sales_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_visitors" ADD CONSTRAINT "sales_room_visitors_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "sales_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_events" ADD CONSTRAINT "sales_room_events_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "sales_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sales_room_events" ADD CONSTRAINT "sales_room_events_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "sales_room_visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;
