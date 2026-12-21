-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isOwner" BOOLEAN NOT NULL DEFAULT false;

-- At most one user may hold platform ownership. Prisma cannot express a
-- partial unique index, so it is created here directly.
CREATE UNIQUE INDEX "User_single_owner" ON "User"("isOwner") WHERE "isOwner" = true;

-- Ownership is only meaningful for admin accounts.
ALTER TABLE "User" ADD CONSTRAINT "User_isOwner_requires_admin"
  CHECK (NOT "isOwner" OR "role" = 'ADMIN'::"Role");
