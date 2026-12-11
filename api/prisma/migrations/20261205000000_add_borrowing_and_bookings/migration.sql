CREATE TYPE "BorrowStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'RETURNED');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED');
CREATE TABLE "borrow_requests" (
  "id" UUID NOT NULL, "userId" UUID NOT NULL, "bookId" UUID NOT NULL,
  "status" "BorrowStatus" NOT NULL DEFAULT 'PENDING', "requestDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dueDate" TIMESTAMP(3), "returnedAt" TIMESTAMP(3), "fineAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "notes" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "borrow_requests_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "spaces" (
  "id" UUID NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "capacity" INTEGER NOT NULL DEFAULT 1,
  "location" TEXT, "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "spaces_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "bookings" (
  "id" UUID NOT NULL, "userId" UUID NOT NULL, "spaceId" UUID NOT NULL, "date" DATE NOT NULL,
  "startTime" TEXT NOT NULL, "endTime" TEXT NOT NULL, "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
  "purpose" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "spaces_name_key" ON "spaces"("name");
CREATE INDEX "borrow_requests_userId_status_idx" ON "borrow_requests"("userId", "status");
CREATE INDEX "borrow_requests_bookId_status_idx" ON "borrow_requests"("bookId", "status");
CREATE INDEX "bookings_spaceId_date_status_idx" ON "bookings"("spaceId", "date", "status");
CREATE INDEX "bookings_userId_idx" ON "bookings"("userId");
ALTER TABLE "borrow_requests" ADD CONSTRAINT "borrow_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrow_requests" ADD CONSTRAINT "borrow_requests_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "spaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
