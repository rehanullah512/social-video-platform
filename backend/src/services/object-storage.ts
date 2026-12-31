import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env";

const configured = Boolean(
  env.OBJECT_STORAGE_BUCKET &&
  env.OBJECT_STORAGE_ACCESS_KEY_ID &&
  env.OBJECT_STORAGE_SECRET_ACCESS_KEY
);

export const storageReady = configured;
const client = configured
  ? new S3Client({
      region: env.OBJECT_STORAGE_REGION,
      endpoint: env.OBJECT_STORAGE_ENDPOINT,
      forcePathStyle: Boolean(env.OBJECT_STORAGE_ENDPOINT),
      credentials: {
        accessKeyId: env.OBJECT_STORAGE_ACCESS_KEY_ID!,
        secretAccessKey: env.OBJECT_STORAGE_SECRET_ACCESS_KEY!
      }
    })
  : null;

export async function signUpload(objectKey: string, contentType: string, byteSize: number) {
  if (!client || !env.OBJECT_STORAGE_BUCKET) throw new Error("Object storage is not configured.");
  const command = new PutObjectCommand({
    Bucket: env.OBJECT_STORAGE_BUCKET,
    Key: objectKey,
    ContentType: contentType,
    ContentLength: byteSize
  });
  return getSignedUrl(client, command, { expiresIn: 300 });
}

export async function signPlayback(objectKey: string) {
  if (!client || !env.OBJECT_STORAGE_BUCKET) throw new Error("Object storage is not configured.");
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: objectKey }),
    { expiresIn: 300 }
  );
}

export async function inspectObject(objectKey: string) {
  if (!client || !env.OBJECT_STORAGE_BUCKET) throw new Error("Object storage is not configured.");
  return client.send(new HeadObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: objectKey }));
}

export async function deleteObject(objectKey: string) {
  if (!client || !env.OBJECT_STORAGE_BUCKET) throw new Error("Object storage is not configured.");
  await client.send(new DeleteObjectCommand({ Bucket: env.OBJECT_STORAGE_BUCKET, Key: objectKey }));
}
