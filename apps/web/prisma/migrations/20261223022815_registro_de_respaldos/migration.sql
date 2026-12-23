-- CreateTable
CREATE TABLE "Backup" (
    "id" SERIAL NOT NULL,
    "fileName" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "periods" INTEGER NOT NULL,
    "payments" INTEGER NOT NULL,
    "photos" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Backup_pkey" PRIMARY KEY ("id")
);
