import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  PutBucketCorsCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getS3Client() {
  const keyId = process.env.B2_KEY_ID;
  const applicationKey = process.env.B2_APPLICATION_KEY;
  const endpoint = process.env.B2_ENDPOINT;

  if (!keyId || !applicationKey || !endpoint) {
    throw new Error('Backblaze B2 environment variables are not set');
  }

  return new S3Client({
    endpoint,
    region: process.env.B2_REGION ?? 'us-east-005',
    credentials: {
      accessKeyId: keyId,
      secretAccessKey: applicationKey,
    },
    forcePathStyle: true,
  });
}

function getBucket(): string {
  const bucket = process.env.B2_BUCKET_NAME;
  if (!bucket) {
    throw new Error('B2_BUCKET_NAME environment variable is not set');
  }
  return bucket;
}

/** Generate a signed upload URL (PUT) — use from a Route Handler, never client-side */
export async function getUploadUrl(key: string, contentType: string, expiresIn = 3600) {
  const s3 = getS3Client();
  const command = new PutObjectCommand({
    Bucket: getBucket(),
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(s3, command, { expiresIn });
}

/** Generate a signed download URL (GET) — short-lived for security */
export async function getDownloadUrl(key: string, expiresIn = 900) {
  const s3 = getS3Client();
  const command = new GetObjectCommand({ Bucket: getBucket(), Key: key });
  return getSignedUrl(s3, command, { expiresIn });
}

/** Upload an object directly from the server (fallback when bucket CORS is not set) */
export async function uploadObject(key: string, body: Buffer | Uint8Array, contentType: string) {
  const s3 = getS3Client();
  await s3.send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

/** Delete an object from storage */
export async function deleteObject(key: string) {
  const s3 = getS3Client();
  await s3.send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
}

/**
 * Set permissive CORS on the B2 bucket so browsers can PUT presigned URLs directly.
 * Safe to call repeatedly — idempotent. Call once per server cold-start from the
 * upload route handler (guarded by a module-level flag).
 */
export async function ensureBucketCors(allowedOrigin = '*') {
  const s3 = getS3Client();
  await s3.send(
    new PutBucketCorsCommand({
      Bucket: getBucket(),
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedMethods: ['PUT', 'GET', 'HEAD', 'DELETE'],
            AllowedOrigins: [allowedOrigin],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 86400,
          },
        ],
      },
    }),
  );
}

/** Build a deterministic storage key for a media upload */
export function mediaStorageKey(userId: string, assetId: string, filename: string): string {
  const ext = filename.split('.').pop() ?? 'bin';
  return `media/${userId}/${assetId}.${ext}`;
}
