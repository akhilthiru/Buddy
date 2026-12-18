import fs from 'node:fs/promises';
import nodePath from 'node:path';
import crypto from 'node:crypto';
import { BadRequestError } from '../../common/errors/problem-details.ts';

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

// TODO: Move room photo storage to cloud storage for production (include size/type validation and signed URLs).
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
    const mimeType = (input.mimeType || '').trim().toLowerCase();
    const ext = MIME_TO_EXT[mimeType];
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

    await this.ensureDir();

    const id = crypto.randomUUID();
    const safeUser = (input.userId || 'user').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'user';
    const filename = `${safeUser}-${id}.${ext}`;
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
    const safeName = nodePath.basename(filename);
    if (!safeName || safeName !== filename || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
      return null;
    }

    const ext = nodePath.extname(safeName).replace('.', '').toLowerCase();
    const mimeType = EXT_TO_MIME[ext];
    if (!mimeType) {
      return null;
    }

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
    const filename = nodePath.basename(urlOrFilename);
    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) return;

    const filePath = nodePath.join(this.baseDir, filename);
    try {
      await fs.unlink(filePath);
    } catch {
      // Ignore if file already removed
    }
  }
}

export const roomPhotoStorage: PhotoStorageService = new LocalPhotoStorageService();

// TODO: Move profile photo storage to cloud (next requirement). Local file paths won't sync across devices.
export const profilePhotoStorage: PhotoStorageService = new LocalPhotoStorageService(
  nodePath.resolve(process.cwd(), 'uploads', 'profile-photos'),
  '/uploads/profile-photos'
);

export async function saveProfilePhoto(input: SavePhotoInput): Promise<StoredPhoto> {
  return profilePhotoStorage.savePhoto(input);
}

export async function deleteProfilePhoto(urlOrFilename: string): Promise<void> {
  return profilePhotoStorage.deletePhoto(urlOrFilename);
}

