/*
  Warnings:

  - Added the required column `startsAt` to the `Reservation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tableId` to the `Reservation` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "OrderPaymentMethod" AS ENUM ('AT_RESTAURANT', 'ON_DELIVERY');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentMethod" "OrderPaymentMethod" NOT NULL DEFAULT 'AT_RESTAURANT';

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "startsAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "tableId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "RestaurantTable" ADD COLUMN     "capacity" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE "OtpChallenge" (
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "sentCount" INTEGER NOT NULL DEFAULT 1,
    "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OtpChallenge_pkey" PRIMARY KEY ("phone")
);

-- CreateIndex
CREATE INDEX "Reservation_tableId_startsAt_status_idx" ON "Reservation"("tableId", "startsAt", "status");

-- AddForeignKey
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "RestaurantTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
