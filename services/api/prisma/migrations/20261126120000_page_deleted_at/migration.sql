-- AlterTable
ALTER TABLE "pages" ADD COLUMN "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "pages_space_id_deleted_at_idx" ON "pages"("space_id", "deleted_at");
