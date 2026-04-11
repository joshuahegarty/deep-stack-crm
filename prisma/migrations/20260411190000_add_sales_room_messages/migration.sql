-- CreateEnum
CREATE TYPE "SalesRoomMessageSide" AS ENUM ('BUYER', 'SELLER');

-- CreateTable
CREATE TABLE "sales_room_messages" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "fromSide" "SalesRoomMessageSide" NOT NULL,
    "body" TEXT NOT NULL,
    "visitorId" TEXT,
    "senderId" TEXT,
    "readBySellerAt" TIMESTAMP(3),
    "readByBuyerAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_room_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sales_room_messages_roomId_createdAt_idx" ON "sales_room_messages"("roomId", "createdAt");

-- CreateIndex
CREATE INDEX "sales_room_messages_visitorId_idx" ON "sales_room_messages"("visitorId");

-- CreateIndex
CREATE INDEX "sales_room_messages_senderId_idx" ON "sales_room_messages"("senderId");

-- AddForeignKey
ALTER TABLE "sales_room_messages" ADD CONSTRAINT "sales_room_messages_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "sales_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_messages" ADD CONSTRAINT "sales_room_messages_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "sales_room_visitors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_room_messages" ADD CONSTRAINT "sales_room_messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
