-- AlterEnum
ALTER TYPE "SalesRoomBlockType" ADD VALUE 'IMAGE';

-- AlterTable: add image fields to sales_room_blocks
ALTER TABLE "sales_room_blocks"
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "imageAlt" TEXT,
  ADD COLUMN "imageCaption" TEXT;

-- AlterTable: add image fields to resource_library_items
ALTER TABLE "resource_library_items"
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "imageAlt" TEXT,
  ADD COLUMN "imageCaption" TEXT;
