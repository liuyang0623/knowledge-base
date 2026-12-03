-- CreateEnum
CREATE TYPE "FileStatus" AS ENUM ('pending', 'ready');

-- Clear any placeholder rows (table unused before T-40)
DELETE FROM "files";

-- AlterTable
ALTER TABLE "files" ADD COLUMN "space_id" UUID NOT NULL;
ALTER TABLE "files" ADD COLUMN "status" "FileStatus" NOT NULL DEFAULT 'pending';

-- CreateIndex
CREATE INDEX "files_space_id_status_idx" ON "files"("space_id", "status");

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
