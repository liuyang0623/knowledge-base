import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "./errors.js";
import { config } from "./config.js";

export type ObjectHead = {
  contentLength?: number;
  contentType?: string;
};

export type StorageDriver = {
  configured: boolean;
  ensureBucket: () => Promise<void>;
  presignPut: (input: {
    key: string;
    mimeType: string;
    expiresIn: number;
  }) => Promise<string>;
  presignGet: (input: { key: string; expiresIn: number }) => Promise<string>;
  headObject: (key: string) => Promise<ObjectHead | null>;
};

function createS3Driver(): StorageDriver {
  const s3 = config.s3;
  if (!s3.configured) {
    return {
      configured: false,
      ensureBucket: async () => {
        throw new AppError(
          "STORAGE_UNAVAILABLE",
          "Object storage is not configured (S3_*)",
          503,
        );
      },
      presignPut: async () => {
        throw new AppError(
          "STORAGE_UNAVAILABLE",
          "Object storage is not configured (S3_*)",
          503,
        );
      },
      presignGet: async () => {
        throw new AppError(
          "STORAGE_UNAVAILABLE",
          "Object storage is not configured (S3_*)",
          503,
        );
      },
      headObject: async () => {
        throw new AppError(
          "STORAGE_UNAVAILABLE",
          "Object storage is not configured (S3_*)",
          503,
        );
      },
    };
  }

  const clientConfig: S3ClientConfig = {
    region: s3.region,
    credentials: {
      accessKeyId: s3.accessKey,
      secretAccessKey: s3.secretKey,
    },
    forcePathStyle: s3.forcePathStyle,
  };
  if (s3.endpoint) {
    clientConfig.endpoint = s3.endpoint;
  }

  const client = new S3Client(clientConfig);
  const bucket = s3.bucket;
  let bucketReady = false;

  return {
    configured: true,
    async ensureBucket() {
      if (bucketReady) return;
      try {
        await client.send(new HeadBucketCommand({ Bucket: bucket }));
        bucketReady = true;
        return;
      } catch {
        // try create
      }
      try {
        await client.send(new CreateBucketCommand({ Bucket: bucket }));
        bucketReady = true;
      } catch {
        throw new AppError(
          "STORAGE_UNAVAILABLE",
          `Unable to access or create bucket "${bucket}"`,
          503,
        );
      }
    },
    async presignPut({ key, mimeType, expiresIn }) {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: mimeType,
      });
      return getSignedUrl(client, command, { expiresIn });
    },
    async presignGet({ key, expiresIn }) {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      return getSignedUrl(client, command, { expiresIn });
    },
    async headObject(key) {
      try {
        const res = await client.send(
          new HeadObjectCommand({ Bucket: bucket, Key: key }),
        );
        return {
          contentLength: res.ContentLength,
          contentType: res.ContentType,
        };
      } catch {
        return null;
      }
    },
  };
}

let driver: StorageDriver = createS3Driver();

/** Test helper — swap storage backend (e.g. in-memory). */
export function setStorageDriverForTests(next: StorageDriver | null) {
  driver = next ?? createS3Driver();
}

export function getStorage(): StorageDriver {
  return driver;
}

export function assertStorageConfigured(): StorageDriver {
  const storage = getStorage();
  if (!storage.configured) {
    throw new AppError(
      "STORAGE_UNAVAILABLE",
      "Object storage is not configured (S3_*)",
      503,
    );
  }
  return storage;
}
