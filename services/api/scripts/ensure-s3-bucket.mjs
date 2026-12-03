#!/usr/bin/env node
/**
 * Ensure S3_BUCKET exists and allow browser PUT from the Web origin (T-41).
 * Usage from repo root:
 *   pnpm --filter @kb/api exec node scripts/ensure-s3-bucket.mjs
 */
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const endpoint = process.env.S3_ENDPOINT;
const accessKey = process.env.S3_ACCESS_KEY;
const secretKey = process.env.S3_SECRET_KEY;
const bucket = process.env.S3_BUCKET ?? "knowledge-base";
const region = process.env.S3_REGION ?? "us-east-1";
const forcePathStyle = process.env.S3_FORCE_PATH_STYLE !== "false";
const webOrigin =
  process.env.WEB_ORIGIN ??
  process.env.CORS_ORIGIN?.split(",")[0]?.trim() ??
  "http://localhost:3000";

if (!endpoint || !accessKey || !secretKey) {
  console.error("Missing S3_ENDPOINT / S3_ACCESS_KEY / S3_SECRET_KEY");
  process.exit(1);
}

const client = new S3Client({
  region,
  endpoint,
  forcePathStyle,
  credentials: {
    accessKeyId: accessKey,
    secretAccessKey: secretKey,
  },
});

try {
  await client.send(new HeadBucketCommand({ Bucket: bucket }));
  console.log(`Bucket ready: ${bucket}`);
} catch {
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  console.log(`Bucket created: ${bucket}`);
}

await client.send(
  new PutBucketCorsCommand({
    Bucket: bucket,
    CORSConfiguration: {
      CORSRules: [
        {
          AllowedOrigins: [webOrigin, "http://localhost:3000", "http://127.0.0.1:3000"],
          AllowedMethods: ["GET", "PUT", "HEAD"],
          AllowedHeaders: ["*"],
          ExposeHeaders: ["ETag", "Content-Length"],
          MaxAgeSeconds: 3600,
        },
      ],
    },
  }),
);
console.log(`Bucket CORS set for browser upload (origins include ${webOrigin})`);
