# page_search_text

Adds `pages.search_text` and a `pg_trgm` GIN index for space-scoped keyword search (T-60 / `search-api`).

Historical rows are backfilled with **title only**; body text enters the index on the next title/`contentJson` save.

**Rollback:**

```sql
DROP INDEX IF EXISTS "pages_search_text_trgm_idx";
ALTER TABLE "pages" DROP COLUMN IF EXISTS "search_text";
-- Optional: DROP EXTENSION IF EXISTS pg_trgm;
```
