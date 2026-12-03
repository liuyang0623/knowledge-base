import { createApiClient } from "@kb/api-client";

/** Empty baseUrl + Next rewrite → same-origin `/api/v1/*` (Cookie same-site). */
export const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  credentials: "include",
});
