import { API_PREFIX } from "@kb/shared";
import type {
  AddSpaceMemberInput,
  CreateSpaceInput,
  LoginInput,
  PublicSpace,
  PublicUser,
  RegisterInput,
  ResendVerificationInput,
  SpaceListItem,
  SpaceMemberListItem,
  BacklinkItem,
  CommentThread,
  CreateCommentInput,
  CreatePageInput,
  FileReadUrlResult,
  PageDetail,
  PageSummary,
  PageVersionDetail,
  PageVersionSummary,
  PresignFileInput,
  PresignFileResult,
  PublicComment,
  PublicFile,
  PublicNotification,
  PublicNotificationPreferences,
  SearchHit,
  HomeFeed,
  UpdateProfileInput,
  AvatarPresignInput,
  AvatarPresignResult,
  PushConfig,
  PublicPushDevice,
  RegisterPushDeviceInput,
  UpdateNotificationPreferencesInput,
  UpdatePageInput,
  MovePageInput,
  UpdateSpaceInput,
  UpdateSpaceMemberRoleInput,
  VerifyEmailInput,
} from "@kb/shared";

export type ApiClientOptions = {
  baseUrl: string;
  credentials?: RequestCredentials;
  fetch?: typeof fetch;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = { error?: { code?: string; message?: string } };

export function createApiClient(options: ApiClientOptions) {
  const fetchImpl = options.fetch ?? fetch;
  const credentials = options.credentials ?? "include";

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
      ...(init?.headers as Record<string, string> | undefined),
    };
    // Avoid Content-Type: application/json with an empty body — Fastify rejects it (500).
    if (init?.body !== undefined && headers["Content-Type"] === undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetchImpl(`${options.baseUrl}${API_PREFIX}${path}`, {
      ...init,
      credentials,
      headers,
    });

    if (!res.ok) {
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        body = undefined;
      }
      const msg =
        (body as ErrorBody)?.error?.message ??
        (body as ErrorBody)?.error?.code ??
        `API ${res.status}`;
      throw new ApiError(msg, res.status, body);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  return {
    health: () => request<{ ok: boolean }>("/health"),
    register: (body: RegisterInput) =>
      request<{ ok: true; email: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    verifyEmail: (body: VerifyEmailInput) =>
      request<{ user: PublicUser }>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    resendVerification: (body: ResendVerificationInput) =>
      request<{ ok: true }>("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: LoginInput) =>
      request<{ user: PublicUser }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => request<void>("/auth/logout", { method: "POST" }),
    me: () => request<{ user: PublicUser }>("/auth/me"),
    /** Profile (T-12). */
    updateProfile: (body: UpdateProfileInput) =>
      request<{ user: PublicUser }>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    presignAvatar: (body: AvatarPresignInput) =>
      request<AvatarPresignResult>("/auth/me/avatar/presign", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    completeAvatar: (key: string) =>
      request<{ user: PublicUser }>("/auth/me/avatar/complete", {
        method: "POST",
        body: JSON.stringify({ key }),
      }),
    removeAvatar: () =>
      request<{ user: PublicUser }>("/auth/me/avatar", { method: "DELETE" }),
    githubAuthorizeUrl: () => `${options.baseUrl}${API_PREFIX}/auth/github`,
    createSpace: (body: CreateSpaceInput) =>
      request<{ space: PublicSpace }>("/spaces", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listSpaces: (opts?: { includeArchived?: boolean }) => {
      const q = opts?.includeArchived ? "?includeArchived=true" : "";
      return request<{ spaces: SpaceListItem[] }>(`/spaces${q}`);
    },
    getSpace: (id: string) => request<{ space: PublicSpace }>(`/spaces/${id}`),
    updateSpace: (id: string, body: UpdateSpaceInput) =>
      request<{ space: PublicSpace }>(`/spaces/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    archiveSpace: (id: string) =>
      request<{ space: PublicSpace }>(`/spaces/${id}/archive`, {
        method: "POST",
      }),
    listSpaceMembers: (spaceId: string) =>
      request<{ members: SpaceMemberListItem[] }>(`/spaces/${spaceId}/members`),
    addSpaceMember: (spaceId: string, body: AddSpaceMemberInput) =>
      request<{ member: SpaceMemberListItem }>(`/spaces/${spaceId}/members`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateSpaceMemberRole: (
      spaceId: string,
      userId: string,
      body: UpdateSpaceMemberRoleInput,
    ) =>
      request<{ member: SpaceMemberListItem }>(
        `/spaces/${spaceId}/members/${userId}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        },
      ),
    removeSpaceMember: (spaceId: string, userId: string) =>
      request<void>(`/spaces/${spaceId}/members/${userId}`, {
        method: "DELETE",
      }),
    listPages: (spaceId: string) =>
      request<{ pages: PageSummary[] }>(`/spaces/${spaceId}/pages`),
    createPage: (spaceId: string, body: CreatePageInput) =>
      request<{ page: PageDetail }>(`/spaces/${spaceId}/pages`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listSpaceSearch: (spaceId: string, q: string) => {
      const params = new URLSearchParams({ q });
      return request<{ results: SearchHit[] }>(
        `/spaces/${spaceId}/search?${params.toString()}`,
      );
    },
    /** Workspace home feed (T-25). */
    getHome: () => request<HomeFeed>("/home"),
    getPage: (pageId: string) =>
      request<{ page: PageDetail }>(`/pages/${pageId}`),
    listBacklinks: (pageId: string) =>
      request<{ backlinks: BacklinkItem[] }>(`/pages/${pageId}/backlinks`),
    listPageVersions: (pageId: string) =>
      request<{ versions: PageVersionSummary[] }>(`/pages/${pageId}/versions`),
    getPageVersion: (pageId: string, versionId: string) =>
      request<{ version: PageVersionDetail }>(
        `/pages/${pageId}/versions/${versionId}`,
      ),
    restorePageVersion: (pageId: string, versionId: string) =>
      request<{ page: PageDetail }>(
        `/pages/${pageId}/versions/${versionId}/restore`,
        { method: "POST" },
      ),
    listPageComments: (pageId: string) =>
      request<{ comments: CommentThread[] }>(`/pages/${pageId}/comments`),
    /** Thread resolution (T-94); `commentId` must be a root comment. */
    resolveCommentThread: (commentId: string) =>
      request<{ comment: PublicComment }>(`/comments/${commentId}/resolve`, {
        method: "POST",
      }),
    reopenCommentThread: (commentId: string) =>
      request<{ comment: PublicComment }>(`/comments/${commentId}/reopen`, {
        method: "POST",
      }),
    createPageComment: (pageId: string, body: CreateCommentInput) =>
      request<{ comment: PublicComment }>(`/pages/${pageId}/comments`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updatePage: (pageId: string, body: UpdatePageInput) =>
      request<{ page: PageDetail }>(`/pages/${pageId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    movePage: (pageId: string, body: MovePageInput) =>
      request<{ pages: PageSummary[] }>(`/pages/${pageId}/move`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deletePage: (pageId: string) =>
      request<void>(`/pages/${pageId}`, {
        method: "DELETE",
      }),
    presignFile: (spaceId: string, body: PresignFileInput) =>
      request<PresignFileResult>(`/spaces/${spaceId}/files/presign`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    completeFile: (fileId: string) =>
      request<{ file: PublicFile }>(`/files/${fileId}/complete`, {
        method: "POST",
      }),
    getFileUrl: (fileId: string) =>
      request<FileReadUrlResult>(`/files/${fileId}/url`),
    listNotifications: (opts?: { limit?: number; cursor?: string }) => {
      const params = new URLSearchParams();
      if (opts?.limit !== undefined) params.set("limit", String(opts.limit));
      if (opts?.cursor) params.set("cursor", opts.cursor);
      const q = params.toString();
      return request<{
        notifications: PublicNotification[];
        nextCursor?: string;
      }>(`/notifications${q ? `?${q}` : ""}`);
    },
    unreadNotificationCount: () =>
      request<{ count: number }>("/notifications/unread-count"),
    markNotificationRead: (id: string) =>
      request<{ notification: PublicNotification }>(
        `/notifications/${id}/read`,
        { method: "POST" },
      ),
    markAllNotificationsRead: () =>
      request<{ updated: number }>("/notifications/read-all", {
        method: "POST",
      }),
    /** Web Push (T-110). */
    getPushConfig: () => request<PushConfig>("/push/config"),
    registerPushDevice: (body: RegisterPushDeviceInput) =>
      request<{ device: PublicPushDevice }>("/push/devices", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listPushDevices: () => request<{ devices: PublicPushDevice[] }>("/push/devices"),
    deletePushDevice: (deviceId: string) =>
      request<void>(`/push/devices/${deviceId}`, { method: "DELETE" }),
    getNotificationPreferences: () =>
      request<{ preferences: PublicNotificationPreferences }>(
        "/notifications/preferences",
      ),
    updateNotificationPreferences: (
      body: UpdateNotificationPreferencesInput,
    ) =>
      request<{ preferences: PublicNotificationPreferences }>(
        "/notifications/preferences",
        {
          method: "PATCH",
          body: JSON.stringify(body),
        },
      ),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
