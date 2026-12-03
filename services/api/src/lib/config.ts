function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

export const config = {
  get sessionSecret() {
    return required("SESSION_SECRET", "dev-only-change-me-knowledge-base-session");
  },
  get sessionCookieName() {
    return process.env.SESSION_COOKIE_NAME ?? "kb_session";
  },
  get sessionTtlDays() {
    return Number(process.env.SESSION_TTL_DAYS ?? 30);
  },
  get cookieSecure() {
    return process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production";
  },
  get cookieDomain() {
    return process.env.COOKIE_DOMAIN || undefined;
  },
  get webOrigin() {
    return process.env.WEB_ORIGIN ?? process.env.CORS_ORIGIN?.split(",")[0] ?? "http://localhost:3000";
  },
  get redisUrl() {
    return process.env.REDIS_URL ?? "";
  },
  /** When true, skip email queue enqueue (useful in focused unit tests). */
  get notificationEmailDisabled() {
    return process.env.NOTIFICATION_EMAIL_DISABLED === "1";
  },
  /** When true, skip push queue enqueue (T-110). */
  get notificationPushDisabled() {
    return process.env.NOTIFICATION_PUSH_DISABLED === "1";
  },
  /** Web Push VAPID keys (T-110). Unset → browser notifications unavailable. */
  get vapid() {
    const publicKey = process.env.VAPID_PUBLIC_KEY ?? "";
    const privateKey = process.env.VAPID_PRIVATE_KEY ?? "";
    const subject = process.env.VAPID_SUBJECT ?? "mailto:noreply@localhost";
    return { configured: Boolean(publicKey && privateKey), publicKey, privateKey, subject };
  },
  get authEmailDriver() {
    const driver = (process.env.AUTH_EMAIL_DRIVER ?? "log") as "log" | "smtp";
    return driver;
  },
  get github() {
    const clientId = process.env.GITHUB_CLIENT_ID ?? "";
    const clientSecret = process.env.GITHUB_CLIENT_SECRET ?? "";
    const callbackUrl =
      process.env.GITHUB_CALLBACK_URL ?? "http://localhost:4000/api/v1/auth/github/callback";
    return {
      enabled: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      callbackUrl,
    };
  },
  get smtp() {
    return {
      host: process.env.SMTP_HOST ?? "",
      port: Number(process.env.SMTP_PORT ?? 587),
      user: process.env.SMTP_USER ?? "",
      pass: process.env.SMTP_PASS ?? "",
      from: process.env.SMTP_FROM ?? "noreply@localhost",
    };
  },
  get s3() {
    const endpoint = process.env.S3_ENDPOINT ?? "";
    const accessKey = process.env.S3_ACCESS_KEY ?? "";
    const secretKey = process.env.S3_SECRET_KEY ?? "";
    const bucket = process.env.S3_BUCKET ?? "knowledge-base";
    const region = process.env.S3_REGION ?? "us-east-1";
    const forcePathStyle = process.env.S3_FORCE_PATH_STYLE !== "false";
    const maxUploadBytes = Number(
      process.env.S3_MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024,
    );
    const uploadUrlTtlSec = Number(process.env.S3_UPLOAD_URL_TTL_SEC ?? 900);
    const readUrlTtlSec = Number(process.env.S3_READ_URL_TTL_SEC ?? 900);
    const configured = Boolean(endpoint && accessKey && secretKey && bucket);
    return {
      configured,
      endpoint,
      accessKey,
      secretKey,
      bucket,
      region,
      forcePathStyle,
      maxUploadBytes,
      uploadUrlTtlSec,
      readUrlTtlSec,
    };
  },
};
