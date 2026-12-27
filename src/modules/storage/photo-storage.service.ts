import fs from 'node:fs/promises';
import nodePath from 'node:path';
import crypto from 'node:crypto';
import { BadRequestError } from '../../common/errors/problem-details.ts';
import { env } from '../../config/env.ts';

export interface SavePhotoInput {
  userId: string;
  buffer: Buffer;
  mimeType: string;
  originalName?: string;
}

export interface StoredPhoto {
  id: string;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PhotoStorageService {
  savePhoto(input: SavePhotoInput): Promise<StoredPhoto>;
  readPhoto(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  deletePhoto(urlOrFilename: string): Promise<void>;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Inspects leading file magic bytes to verify actual image format and prevent MIME spoofing.
 */
export function detectImageMimeFromMagicBytes(buffer: Buffer): string | null {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buffer.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return 'image/gif';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function validateAndPreparePhoto(input: SavePhotoInput): {
  id: string;
  filename: string;
  mimeType: string;
  ext: string;
} {
  const declaredMime = (input.mimeType || '').trim().toLowerCase();
  const normalizedDeclared = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
  const ext = MIME_TO_EXT[declaredMime];
  if (!ext) {
    throw new BadRequestError(
      'Unsupported image type. Allowed formats: JPEG, PNG, WebP, GIF.'
    );
  }

  if (!input.buffer || input.buffer.length === 0) {
    throw new BadRequestError('Uploaded image is empty');
  }

  if (input.buffer.length > MAX_PHOTO_SIZE_BYTES) {
    throw new BadRequestError('Image exceeds maximum allowed size of 5 MB');
  }

  const detectedMime = detectImageMimeFromMagicBytes(input.buffer);
  if (!detectedMime || detectedMime !== normalizedDeclared) {
    throw new BadRequestError(
      'Invalid image content. File signature does not match declared image format.'
    );
  }

  const id = crypto.randomUUID();
  const safeUser = (input.userId || 'user').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'user';
  const filename = `${safeUser}-${id}.${ext}`;

  return { id, filename, mimeType: normalizedDeclared, ext };
}

function sanitizeFilename(raw: string): string | null {
  const safeName = nodePath.basename(raw);
  if (!safeName || safeName !== raw || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return null;
  }
  return safeName;
}

// TODO: Move room photo storage to cloud storage for production (signed GET URLs for private buckets).
export class LocalPhotoStorageService implements PhotoStorageService {
  private readonly baseDir: string;
  private readonly publicUrlPrefix: string;

  constructor(
    baseDir = nodePath.resolve(process.cwd(), 'uploads', 'room-photos'),
    publicUrlPrefix = '/uploads/room-photos'
  ) {
    this.baseDir = baseDir;
    this.publicUrlPrefix = publicUrlPrefix;
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
  }

  public static parseDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string } {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
      throw new BadRequestError('Invalid image upload payload');
    }
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) {
      throw new BadRequestError('Malformed data URL');
    }
    const header = dataUrl.slice(5, commaIdx);
    const base64Part = dataUrl.slice(commaIdx + 1);
    const [mimeTypeRaw, ...flags] = header.split(';');
    const mimeType = (mimeTypeRaw || '').trim().toLowerCase();
    if (!flags.includes('base64')) {
      throw new BadRequestError('Image upload must be base64-encoded');
    }
    const buffer = Buffer.from(base64Part, 'base64');
    return { buffer, mimeType };
  }

  public static parsePhotoPayload(payload: {
    dataUrl?: string;
    base64Data?: string;
    mimeType?: string;
  }): { buffer: Buffer; mimeType: string } {
    if (payload.dataUrl) {
      return LocalPhotoStorageService.parseDataUrl(payload.dataUrl);
    }
    if (payload.base64Data && payload.mimeType) {
      return {
        buffer: Buffer.from(payload.base64Data, 'base64'),
        mimeType: payload.mimeType,
      };
    }
    throw new BadRequestError('Photo upload requires dataUrl or base64Data with mimeType');
  }

  async savePhoto(input: SavePhotoInput): Promise<StoredPhoto> {
    const { id, filename, mimeType } = validateAndPreparePhoto(input);
    await this.ensureDir();

    const targetPath = nodePath.join(this.baseDir, filename);
    await fs.writeFile(targetPath, input.buffer);

    return {
      id,
      filename,
      url: `${this.publicUrlPrefix}/${filename}`,
      mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  async readPhoto(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const safeName = sanitizeFilename(filename);
    if (!safeName) return null;

    const ext = nodePath.extname(safeName).replace('.', '').toLowerCase();
    const mimeType = EXT_TO_MIME[ext];
    if (!mimeType) return null;

    const filePath = nodePath.join(this.baseDir, safeName);
    try {
      const buffer = await fs.readFile(filePath);
      return { buffer, mimeType };
    } catch {
      return null;
    }
  }

  async deletePhoto(urlOrFilename: string): Promise<void> {
    if (!urlOrFilename) return;
    if (!urlOrFilename.startsWith(this.publicUrlPrefix + '/') && urlOrFilename.includes('/')) {
      return;
    }
    const filename = sanitizeFilename(nodePath.basename(urlOrFilename));
    if (!filename) return;

    const filePath = nodePath.join(this.baseDir, filename);
    try {
      await fs.unlink(filePath);
    } catch {
      // Ignore if file already removed
    }
  }
}

export interface S3PhotoStorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  keyPrefix: string;
  publicUrlPrefix: string;
  publicBaseUrl?: string;
  fetcher?: typeof fetch;
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeS3Path(rawPath: string): string {
  return rawPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

/**
 * Zero-dependency S3-compatible storage adapter using AWS Signature Version 4.
 * Works identically with Cloudflare R2, Backblaze B2, MinIO, and AWS S3.
 */
export class S3PhotoStorageService implements PhotoStorageService {
  private readonly endpointUrl: URL;
  private readonly region: string;
  private readonly bucket: string;
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly keyPrefix: string;
  private readonly publicUrlPrefix: string;
  private readonly publicBaseUrl?: string;
  private readonly fetcher: typeof fetch;

  constructor(config: S3PhotoStorageConfig) {
    this.endpointUrl = new URL(config.endpoint.replace(/\/+$/, ''));
    this.region = config.region || 'auto';
    this.bucket = config.bucket;
    this.accessKeyId = config.accessKeyId;
    this.secretAccessKey = config.secretAccessKey;
    this.keyPrefix = config.keyPrefix.replace(/^\/+|\/+$/g, '');
    this.publicUrlPrefix = config.publicUrlPrefix.replace(/\/+$/, '');
    this.publicBaseUrl = config.publicBaseUrl ? config.publicBaseUrl.replace(/\/+$/, '') : undefined;
    this.fetcher = config.fetcher || fetch;
  }

  private buildObjectKey(filename: string): string {
    return this.keyPrefix ? `${this.keyPrefix}/${filename}` : filename;
  }

  private buildSignedHeaders(
    method: 'PUT' | 'GET' | 'DELETE',
    objectKey: string,
    payload: Buffer | string,
    extraHeaders: Record<string, string> = {}
  ): { url: string; headers: Record<string, string> } {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);

    const basePath = this.endpointUrl.pathname.replace(/\/+$/, '');
    const canonicalUri = encodeS3Path(`${basePath}/${this.bucket}/${objectKey}`);
    const url = `${this.endpointUrl.origin}${canonicalUri}`;

    const payloadHash = sha256Hex(payload);
    const headersLower: Record<string, string> = {
      host: this.endpointUrl.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };

    for (const [k, v] of Object.entries(extraHeaders)) {
      headersLower[k.toLowerCase()] = v.trim();
    }

    const signedHeaderKeys = Object.keys(headersLower).sort();
    const canonicalHeaders = signedHeaderKeys.map((k) => `${k}:${headersLower[k]}\n`).join('');
    const signedHeaders = signedHeaderKeys.join(';');

    const canonicalRequest = [
      method,
      canonicalUri,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${this.region}/s3/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${this.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, this.region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign, 'utf8')
      .digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const outHeaders: Record<string, string> = {
      ...extraHeaders,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    };

    return { url, headers: outHeaders };
  }

  async savePhoto(input: SavePhotoInput): Promise<StoredPhoto> {
    const { id, filename, mimeType } = validateAndPreparePhoto(input);
    const key = this.buildObjectKey(filename);
    const { url, headers } = this.buildSignedHeaders('PUT', key, input.buffer, {
      'Content-Type': mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    });

    const res = await this.fetcher(url, {
      method: 'PUT',
      headers,
      body: new Uint8Array(input.buffer),
    });

    if (!res.ok) {
      throw new Error(`S3 PutObject failed with HTTP ${res.status}`);
    }

    const publicUrl = this.publicBaseUrl
      ? `${this.publicBaseUrl}/${key}`
      : `${this.publicUrlPrefix}/${filename}`;

    return {
      id,
      filename,
      url: publicUrl,
      mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  async readPhoto(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const safeName = sanitizeFilename(filename);
    if (!safeName) return null;

    const ext = nodePath.extname(safeName).replace('.', '').toLowerCase();
    const fallbackMime = EXT_TO_MIME[ext];
    if (!fallbackMime) return null;

    const key = this.buildObjectKey(safeName);
    const { url, headers } = this.buildSignedHeaders('GET', key, '');
    const res = await this.fetcher(url, { method: 'GET', headers });
    if (!res.ok) {
      return null;
    }

    const arrayBuffer = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || fallbackMime;
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: contentType,
    };
  }

  async deletePhoto(urlOrFilename: string): Promise<void> {
    if (!urlOrFilename) return;

    const isLocalPrefix = urlOrFilename.startsWith(`${this.publicUrlPrefix}/`);
    const isPublicCdnPrefix = this.publicBaseUrl
      ? urlOrFilename.startsWith(`${this.publicBaseUrl}/${this.keyPrefix}/`)
      : false;

    if (urlOrFilename.includes('/') && !isLocalPrefix && !isPublicCdnPrefix) {
      return;
    }

    const filename = sanitizeFilename(nodePath.basename(urlOrFilename));
    if (!filename) return;

    const key = this.buildObjectKey(filename);
    const { url, headers } = this.buildSignedHeaders('DELETE', key, '');
    await this.fetcher(url, { method: 'DELETE', headers }).catch(() => {});
  }
}

function isS3Configured(): boolean {
  return Boolean(
    env.NODE_ENV !== 'test' &&
      env.S3_ENDPOINT &&
      env.S3_BUCKET &&
      env.S3_ACCESS_KEY_ID &&
      env.S3_SECRET_ACCESS_KEY
  );
}

export function createPhotoStorage(folder: 'room-photos' | 'profile-photos'): PhotoStorageService {
  const publicUrlPrefix = `/uploads/${folder}`;
  if (isS3Configured()) {
    return new S3PhotoStorageService({
      endpoint: env.S3_ENDPOINT!,
      region: env.S3_REGION || 'auto',
      bucket: env.S3_BUCKET!,
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
      keyPrefix: folder,
      publicUrlPrefix,
      publicBaseUrl: env.S3_PUBLIC_BASE_URL,
    });
  }

  return new LocalPhotoStorageService(
    nodePath.resolve(process.cwd(), 'uploads', folder),
    publicUrlPrefix
  );
}

export const roomPhotoStorage: PhotoStorageService = createPhotoStorage('room-photos');
// TODO: Move profile photo storage to cloud (next requirement) when private signed URLs are enabled; local files fallback when S3_* env vars are unset.
export const profilePhotoStorage: PhotoStorageService = createPhotoStorage('profile-photos');

export async function saveProfilePhoto(input: SavePhotoInput): Promise<StoredPhoto> {
  return profilePhotoStorage.savePhoto(input);
}

export async function deleteProfilePhoto(urlOrFilename: string): Promise<void> {
  return profilePhotoStorage.deletePhoto(urlOrFilename);
}
