# page_deleted_at

Adds `pages.deleted_at` for soft-delete (T-22 / pages-crud).

**Rollback:**

```sql
DROP INDEX IF EXISTS "pages_space_id_deleted_at_idx";
ALTER TABLE "pages" DROP COLUMN IF EXISTS "deleted_at";
```

Then remove the pages API routes / revert to previous deploy.
