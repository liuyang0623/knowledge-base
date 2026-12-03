import type { PageStatus, SpaceRole } from "./constants";
import type { PublicUser } from "./schemas/auth";

export type { PublicUser };

export type User = PublicUser;

export type PublicSpace = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** @deprecated Prefer PublicSpace */
export type Space = PublicSpace;

export type SpaceListItem = PublicSpace & {
  role: SpaceRole;
};

export type SpaceMember = {
  spaceId: string;
  userId: string;
  role: SpaceRole;
};

export type SpaceMemberListItem = {
  spaceId: string;
  userId: string;
  role: SpaceRole;
  createdAt: string;
  user: PublicUser;
};

export type PageSummary = {
  id: string;
  spaceId: string;
  parentId: string | null;
  title: string;
  status: PageStatus;
  sortOrder: number;
  createdById: string;
  updatedById: string;
  createdAt: string;
  updatedAt: string;
};

export type PageDetail = PageSummary & {
  contentJson: unknown;
};

/** Inbound link source page (backlink list item). */
export type BacklinkItem = {
  id: string;
  title: string;
  updatedAt: string;
};

/** Space-scoped page search hit (T-60). */
export type SearchHit = {
  id: string;
  title: string;
  parentId: string | null;
  updatedAt: string;
};

/** In-app notification (T-80). */
export type PublicNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

/** User channel preferences (T-81). `inApp` is always on. */
export type PublicNotificationPreferences = {
  inApp: boolean;
  email: boolean;
  webPush: boolean;
  appPush: boolean;
};

/** Page comment author snippet (T-90). */
export type CommentAuthor = {
  id: string;
  displayName: string;
  email: string;
};

/** Mention summary on a comment (T-91). */
export type CommentMentionSummary = {
  id: string;
  displayName: string;
};

/** Flat page comment (T-90 / T-91). */
export type PublicComment = {
  id: string;
  pageId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: CommentAuthor;
  mentions: CommentMentionSummary[];
};

/** Root comment with one-level replies. */
export type CommentThread = PublicComment & {
  replies: PublicComment[];
};

/** Page version author snippet (T-101). */
export type PageVersionAuthor = {
  id: string;
  displayName: string;
};

/** Version list item without full body (T-101). */
export type PageVersionSummary = {
  id: string;
  title: string;
  createdAt: string;
  createdBy: PageVersionAuthor;
};

/** Version detail for read-only preview (T-101). */
export type PageVersionDetail = PageVersionSummary & {
  pageId: string;
  contentJson: unknown;
};

/** @deprecated Prefer PageDetail */
export type Page = PageDetail;

export type PublicFile = {
  id: string;
  spaceId: string;
  key: string;
  mimeType: string;
  sizeBytes: number;
  status: "pending" | "ready";
  uploadedById: string;
  createdAt: string;
};

export type PresignFileResult = {
  file: PublicFile;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
};

export type FileReadUrlResult = {
  url: string;
  expiresAt: string;
};
