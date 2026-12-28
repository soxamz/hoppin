import {
  GetBucketCorsCommand,
  PutBucketCorsCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY } =
  process.env;
if (
  !S3_ENDPOINT ||
  !S3_REGION ||
  !S3_BUCKET ||
  !S3_ACCESS_KEY ||
  !S3_SECRET_KEY
) {
  throw new Error("Configure the Neon Object Storage environment first.");
}
const endpoint = new URL(S3_ENDPOINT);
if (
  endpoint.protocol !== "https:" ||
  !/\.storage\..+\.aws\.neon\.tech$/.test(endpoint.hostname)
) {
  throw new Error("This command configures a Neon storage bucket.");
}
const origins = process.argv.slice(2);
if (!origins.length) {
  throw new Error("Pass the complete list of permitted browser origins.");
}
for (const origin of origins) {
  const url = new URL(origin);
  const localhost = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (
    url.origin !== origin ||
    !(url.protocol === "https:" || (localhost && url.protocol === "http:"))
  ) {
    throw new Error(
      "Use HTTPS origins or HTTP localhost origins without paths.",
    );
  }
}
const client = new S3Client({
  endpoint: S3_ENDPOINT,
  region: S3_REGION,
  credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY },
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
});
try {
  // S3 replaces the entire rule set. Use the complete list for this branch.
  await client.send(
    new PutBucketCorsCommand({
      Bucket: S3_BUCKET,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: [...new Set(origins)],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag", "Content-Length"],
            MaxAgeSeconds: 300,
          },
        ],
      },
    }),
  );
  const result = await client.send(
    new GetBucketCorsCommand({ Bucket: S3_BUCKET }),
  );
  console.log(
    "Permitted browser origins:",
    result.CORSRules?.flatMap((rule) => rule.AllowedOrigins ?? []).join(", "),
  );
} finally {
  client.destroy();
}
