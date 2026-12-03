/**
 * Idempotent demo seed (T-132). Dev credentials only — see docs/OPS.md.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/password.js";
import { buildPageSearchText } from "../src/lib/tiptap-plain-text.js";
import { syncPageLinksFromContent } from "../src/lib/page-links.js";

const prisma = new PrismaClient();

export const DEMO = {
  password: "demo-password-123",
  admin: {
    email: "demo@example.com",
    displayName: "Demo Admin",
  },
  member: {
    email: "demo-editor@example.com",
    displayName: "Demo Editor",
  },
  space: {
    name: "Demo Knowledge Base",
    slug: "demo",
    description: "Seeded workspace for local demos (T-132)",
  },
  keyword: "demoseedkw",
} as const;

function para(text: string): Prisma.InputJsonValue {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text }],
      },
    ],
  };
}

function docWithLink(
  before: string,
  pageId: string,
  title: string,
  after: string,
): Prisma.InputJsonValue {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: before },
          {
            type: "pageLink",
            attrs: { pageId, title },
          },
          { type: "text", text: after },
        ],
      },
    ],
  };
}

async function upsertDemoUser(email: string, displayName: string) {
  const passwordHash = await hashPassword(DEMO.password);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        displayName,
        passwordHash,
        emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
      },
    });
  }
  return prisma.user.create({
    data: {
      email,
      displayName,
      passwordHash,
      emailVerifiedAt: new Date(),
    },
  });
}

async function ensurePage(opts: {
  spaceId: string;
  title: string;
  parentId: string | null;
  sortOrder: number;
  contentJson: Prisma.InputJsonValue;
  userId: string;
}) {
  const found = await prisma.page.findFirst({
    where: {
      spaceId: opts.spaceId,
      title: opts.title,
      deletedAt: null,
      parentId: opts.parentId,
    },
  });
  const searchText = buildPageSearchText(opts.title, opts.contentJson);
  if (found) {
    return prisma.page.update({
      where: { id: found.id },
      data: {
        contentJson: opts.contentJson,
        searchText,
        status: "published",
        sortOrder: opts.sortOrder,
        updatedById: opts.userId,
      },
    });
  }
  return prisma.page.create({
    data: {
      spaceId: opts.spaceId,
      title: opts.title,
      parentId: opts.parentId,
      status: "published",
      contentJson: opts.contentJson,
      searchText,
      sortOrder: opts.sortOrder,
      createdById: opts.userId,
      updatedById: opts.userId,
    },
  });
}

async function main() {
  console.log("==> Demo seed (idempotent)");

  const admin = await upsertDemoUser(DEMO.admin.email, DEMO.admin.displayName);
  const editor = await upsertDemoUser(
    DEMO.member.email,
    DEMO.member.displayName,
  );
  console.log("    users:", admin.email, editor.email);

  let space = await prisma.space.findUnique({
    where: { slug: DEMO.space.slug },
  });
  if (!space) {
    space = await prisma.space.create({
      data: {
        name: DEMO.space.name,
        slug: DEMO.space.slug,
        description: DEMO.space.description,
      },
    });
  } else {
    space = await prisma.space.update({
      where: { id: space.id },
      data: {
        name: DEMO.space.name,
        description: DEMO.space.description,
        archivedAt: null,
      },
    });
  }

  await prisma.spaceMember.upsert({
    where: {
      spaceId_userId: { spaceId: space.id, userId: admin.id },
    },
    create: { spaceId: space.id, userId: admin.id, role: "admin" },
    update: { role: "admin" },
  });
  await prisma.spaceMember.upsert({
    where: {
      spaceId_userId: { spaceId: space.id, userId: editor.id },
    },
    create: { spaceId: space.id, userId: editor.id, role: "editor" },
    update: { role: "editor" },
  });
  console.log("    space:", space.slug);

  const l1 = await ensurePage({
    spaceId: space.id,
    title: "Demo Home",
    parentId: null,
    sortOrder: 0,
    contentJson: para(
      `Welcome to the demo space. Search keyword: ${DEMO.keyword}.`,
    ),
    userId: admin.id,
  });
  const l2 = await ensurePage({
    spaceId: space.id,
    title: "Getting Started",
    parentId: l1.id,
    sortOrder: 0,
    contentJson: para("Child page under Demo Home (level 2)."),
    userId: admin.id,
  });
  const l3 = await ensurePage({
    spaceId: space.id,
    title: "Deep Dive",
    parentId: l2.id,
    sortOrder: 0,
    contentJson: para("Grandchild page (level 3)."),
    userId: admin.id,
  });
  const p4 = await ensurePage({
    spaceId: space.id,
    title: "FAQ",
    parentId: null,
    sortOrder: 1,
    contentJson: para("Frequently asked questions for demos."),
    userId: admin.id,
  });
  const p5 = await ensurePage({
    spaceId: space.id,
    title: "Roadmap",
    parentId: null,
    sortOrder: 2,
    contentJson: para("Product roadmap notes."),
    userId: admin.id,
  });

  // Refresh L1 with a pageLink to L3 after all ids exist
  const linked = docWithLink(
    "See also: ",
    l3.id,
    "Deep Dive",
    ` — and remember ${DEMO.keyword}.`,
  );
  await prisma.page.update({
    where: { id: l1.id },
    data: {
      contentJson: linked,
      searchText: buildPageSearchText("Demo Home", linked),
      updatedById: admin.id,
    },
  });
  await syncPageLinksFromContent({
    fromPageId: l1.id,
    spaceId: space.id,
    contentJson: linked,
    tx: prisma,
  });

  console.log("    pages:", [l1.title, l2.title, l3.title, p4.title, p5.title].join(" → "));
  console.log("==> Done. Login:", DEMO.admin.email, "/", DEMO.password);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
