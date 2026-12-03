-- T-25 workspace-home: indexes for GET /home ("最近编辑" / "我参与评论的").
-- NOTE: prisma migrate dev also proposed `DROP INDEX "pages_search_text_trgm_idx"`;
-- that index is created by raw SQL in 20261127160000_page_search_text and is not
-- expressible in schema.prisma, so the drop was removed on purpose. Keep it removed
-- if you regenerate this migration.
--
-- Rollback:
--   DROP INDEX "comments_author_id_created_at_idx";
--   DROP INDEX "page_versions_created_by_id_created_at_idx";

-- CreateIndex
CREATE INDEX "comments_author_id_created_at_idx" ON "comments"("author_id", "created_at");

-- CreateIndex
CREATE INDEX "page_versions_created_by_id_created_at_idx" ON "page_versions"("created_by_id", "created_at");
