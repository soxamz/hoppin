import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

type Options = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};
export function originalKey(roomId: string, objectId: string) {
  if (
    ![roomId, objectId].every((id) =>
      /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id),
    )
  )
    throw new Error("Expected UUIDs");
  return `rooms/${roomId}/objects/${objectId}/original`;
}
export function signedLifetime(expiresAt: Date | null, now = Date.now()) {
  const seconds = expiresAt
    ? Math.floor((expiresAt.getTime() - now) / 1000)
    : 300;
  if (!Number.isFinite(seconds) || seconds < 1)
    throw new Error("Access expired");
  return Math.min(300, seconds);
}
export function createStorage({
  endpoint,
  region,
  bucket,
  accessKeyId,
  secretAccessKey,
}: Options) {
  const client = new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  const input = (Key: string) => ({ Bucket: bucket, Key });
  return {
    ready: () =>
      client.send(new HeadBucketCommand({ Bucket: bucket }), {
        abortSignal: AbortSignal.timeout(5000),
      }),
    // Authorize membership and check the room state before signing.
    upload: (key: string, expiresAt: Date | null, size?: number) =>
      getSignedUrl(
        client,
        new PutObjectCommand({
          ...input(key),
          IfNoneMatch: "*",
          ContentLength: size,
        }),
        { expiresIn: signedLifetime(expiresAt) },
      ),
    download: (key: string, expiresAt: Date | null) =>
      getSignedUrl(
        client,
        new GetObjectCommand({
          ...input(key),
          ResponseContentDisposition: "attachment",
        }),
        { expiresIn: signedLifetime(expiresAt) },
      ),
    open: (key: string, range?: string) =>
      client.send(new GetObjectCommand({ ...input(key), Range: range }), {
        abortSignal: AbortSignal.timeout(120000),
      }),
    inspect: (key: string) => client.send(new HeadObjectCommand(input(key))),
    remove: (key: string) => client.send(new DeleteObjectCommand(input(key))),
    close: () => client.destroy(),
  };
}
