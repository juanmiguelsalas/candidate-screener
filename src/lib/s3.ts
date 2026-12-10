import { S3Client } from '@aws-sdk/client-s3';

export type BucketKey = 'pdfs' | 'candidate-media';

type BucketTarget = {
  client: S3Client;
  bucket: string;
};

export function getBucketTarget(bucketName: string): BucketTarget {
  if (bucketName === 'pdfs') {
    const bucket = process.env.BUCKET_NAME;
    const region = process.env.BUCKET_REGION || process.env.AWS_REGION || 'eu-north-1';
    if (!bucket) {
      throw new Error('BUCKET_NAME is not configured');
    }
    return { client: new S3Client({ region }), bucket };
  }

  if (bucketName === 'candidate-media') {
    const bucket = process.env.MEDIA_BUCKET_NAME;
    const region = process.env.MEDIA_BUCKET_REGION || process.env.AWS_REGION || 'eu-north-1';
    if (!bucket) {
      throw new Error('MEDIA_BUCKET_NAME is not configured');
    }
    return { client: new S3Client({ region }), bucket };
  }

  throw new Error(`Unsupported bucket: ${bucketName}`);
}

export function isSafeStoragePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')) {
    return false;
  }
  return true;
}
