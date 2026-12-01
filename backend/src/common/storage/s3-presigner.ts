import { createHmac, createHash } from 'crypto';

export interface PresignedPutResult {
  mode: 's3_presigned' | 'direct_link';
  uploadUrl: string | null;
  objectUrl: string | null;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmacSha256(key: Buffer | string, value: string): Buffer {
  return createHmac('sha256', key).update(value, 'utf8').digest();
}

/**
 * Generates an AWS S3 / Cloudflare R2 SigV4 pre-signed PUT URL using Node's
 * built-in crypto module when S3 credentials are configured, or falls back cleanly
 * to direct link confirmation mode in local/dev environments.
 */
export function buildPresignedPutUrl(params: {
  storageKey: string;
  mimeType: string;
  expiresInSeconds?: number;
}): PresignedPutResult {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKey = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  const region = process.env.S3_REGION?.trim() || 'auto';
  const publicBase = process.env.S3_PUBLIC_BASE_URL?.trim();
  const expiresInSeconds = params.expiresInSeconds ?? 900;

  if (!endpoint || !bucket || !accessKey || !secretKey) {
    return {
      mode: 'direct_link',
      uploadUrl: null,
      objectUrl: null,
      headers: {},
      expiresInSeconds,
    };
  }

  const parsed = new URL(endpoint);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const cleanKey = params.storageKey.replace(/^\/+/, '');
  const basePath = parsed.pathname.replace(/\/+$/, '');
  const canonicalUri = `${basePath}/${bucket}/${cleanKey}`
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
    .replace(/%2F/g, '/');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const queryEntries: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${accessKey}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expiresInSeconds)],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  queryEntries.sort(([a], [b]) => a.localeCompare(b));

  const canonicalQuery = queryEntries
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalHeaders = `host:${parsed.host}\n`;
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning)
    .update(stringToSign, 'utf8')
    .digest('hex');

  const uploadUrl = `${parsed.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  const objectUrl = publicBase
    ? `${publicBase.replace(/\/+$/, '')}/${cleanKey}`
    : `${parsed.origin}${canonicalUri}`;

  return {
    mode: 's3_presigned',
    uploadUrl,
    objectUrl,
    headers: { 'Content-Type': params.mimeType },
    expiresInSeconds,
  };
}
