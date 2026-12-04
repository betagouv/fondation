import { ListMultipartUploadsCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';

// The settings of the CI workflows and of apps/api/scripts/init-buckets.js, which the local Versity shares
const BUCKET = process.env.S3_BUCKET ?? 'sandbox-csm-fondation-reports-context';
const s3 = new S3Client({
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY ?? 'fondation',
    secretAccessKey: process.env.S3_SECRET_KEY ?? 'fondation-secret',
  },
  endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
  forcePathStyle: true,
  region: process.env.S3_REGION ?? 'eu-west-2',
});

/** the objects of the storage under a prefix, with the multipart uploads left unfinished there */
export async function objectKeys(prefix: string): Promise<{ objects: string[]; uploads: string[] }> {
  const [objects, uploads] = await Promise.all([
    s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix })),
    s3.send(new ListMultipartUploadsCommand({ Bucket: BUCKET, Prefix: prefix })),
  ]);

  return {
    objects: (objects.Contents ?? []).flatMap(({ Key }) => (Key ? [Key] : [])),
    uploads: (uploads.Uploads ?? []).flatMap(({ Key }) => (Key ? [Key] : [])),
  };
}
