-- CreateEnum
CREATE TYPE "ShowcasePlacement" AS ENUM ('HERO', 'GALLERY');

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cgstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "discountPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "gstRateBps" INTEGER NOT NULL DEFAULT 500,
ADD COLUMN     "serviceChargePaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sgstPaise" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ShowcaseCard" (
    "id" TEXT NOT NULL,
    "placement" "ShowcasePlacement" NOT NULL,
    "title" TEXT NOT NULL,
    "shortName" TEXT,
    "badge" TEXT,
    "category" TEXT NOT NULL,
    "subtitle" TEXT NOT NULL,
    "priceRupees" INTEGER,
    "imageUrl" TEXT NOT NULL,
    "isJain" BOOLEAN NOT NULL DEFAULT true,
    "isSignature" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShowcaseCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestaurantSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "restaurantName" TEXT NOT NULL DEFAULT 'RASORAA',
    "legalName" TEXT NOT NULL DEFAULT 'RASORAA Pure Veg & Jain Restaurant',
    "address" TEXT NOT NULL DEFAULT '39, Ambalathadayar Madam Street, Heritage Town, Pondicherry - 605 001',
    "phone" TEXT NOT NULL DEFAULT '+91 94845 94845',
    "gstin" TEXT NOT NULL DEFAULT '',
    "gstRateBps" INTEGER NOT NULL DEFAULT 500,
    "cgstRateBps" INTEGER NOT NULL DEFAULT 250,
    "sgstRateBps" INTEGER NOT NULL DEFAULT 250,
    "serviceChargeBps" INTEGER NOT NULL DEFAULT 0,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RestaurantSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "tableCode" TEXT,
    "restaurantName" TEXT NOT NULL,
    "restaurantAddress" TEXT NOT NULL,
    "gstin" TEXT NOT NULL DEFAULT '',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "subtotalPaise" INTEGER NOT NULL,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "serviceChargePaise" INTEGER NOT NULL DEFAULT 0,
    "gstRateBps" INTEGER NOT NULL DEFAULT 500,
    "cgstPaise" INTEGER NOT NULL DEFAULT 0,
    "sgstPaise" INTEGER NOT NULL DEFAULT 0,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShowcaseCard_placement_isActive_sortOrder_idx" ON "ShowcaseCard"("placement", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_orderId_key" ON "Invoice"("orderId");

-- CreateIndex
CREATE INDEX "Invoice_issuedAt_idx" ON "Invoice"("issuedAt");

-- CreateIndex
CREATE INDEX "Invoice_orderNumber_idx" ON "Invoice"("orderNumber");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
