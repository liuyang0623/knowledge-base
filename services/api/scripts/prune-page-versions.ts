/**
 * T-103: trim pages that already have more than PAGE_VERSION_RETENTION versions.
 * New writes prune automatically; this is for existing data.
 *
 *   pnpm --filter @kb/api versions:prune            # dry-run: report only
 *   pnpm --filter @kb/api versions:prune --apply    # delete (back up first!)
 *
 * Deletion is permanent. Run scripts/backup-postgres.sh before --apply.
 */
import { prisma } from "../src/lib/prisma.js";
import {
  PAGE_VERSION_RETENTION,
  prunePageVersionsAcrossPages,
} from "../src/lib/page-versions.js";

const apply = process.argv.includes("--apply");

async function main() {
  const report = await prunePageVersionsAcrossPages(prisma, { apply });

  console.log(
    `Retention: newest ${PAGE_VERSION_RETENTION} versions per page. Mode: ${apply ? "APPLY" : "dry-run"}`,
  );
  if (report.pages.length === 0) {
    console.log("No page exceeds the limit. Nothing to do.");
    return;
  }
  for (const p of report.pages) {
    console.log(`  page ${p.pageId}: ${p.total} versions, ${p.toDelete} over limit`);
  }
  console.log(`Pages over limit: ${report.pages.length}; versions over limit: ${report.totalToDelete}`);
  if (apply) {
    console.log(`Deleted: ${report.deleted}`);
  } else {
    console.log("Dry-run only. Back up (scripts/backup-postgres.sh), then re-run with --apply.");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
