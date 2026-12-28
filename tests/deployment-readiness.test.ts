import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  detectImageMimeFromMagicBytes,
  LocalPhotoStorageService,
  S3PhotoStorageService,
} from '../src/modules/storage/photo-storage.service.ts';
import { AuthService } from '../src/modules/auth/auth.service.ts';
import { app } from '../src/app.ts';
import { db } from '../src/database/in-memory-db.ts';
import { applyStartupSeedIfNeeded } from '../src/database/postgres-store.ts';

const VALID_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const VALID_WEBP_BYTES = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

const VALID_GIF_BYTES = Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00', 'binary');

describe('Cloud Deployment Readiness & Storage Hardening', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevOtpPreview = process.env.ALLOW_DEV_OTP_PREVIEW;
  const prevDisableConsole = process.env.DISABLE_TEST_CONSOLE;
  const prevSeedDemoData = process.env.SEED_DEMO_DATA;

  beforeEach(() => {
    db.reset();
  });

  afterEach(() => {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevOtpPreview === undefined) delete process.env.ALLOW_DEV_OTP_PREVIEW;
    else process.env.ALLOW_DEV_OTP_PREVIEW = prevOtpPreview;
    if (prevDisableConsole === undefined) delete process.env.DISABLE_TEST_CONSOLE;
    else process.env.DISABLE_TEST_CONSOLE = prevDisableConsole;
    if (prevSeedDemoData === undefined) delete process.env.SEED_DEMO_DATA;
    else process.env.SEED_DEMO_DATA = prevSeedDemoData;
  });

  describe('Magic-byte image validation', () => {
    it('detects valid JPEG, PNG, WebP, and GIF signatures', () => {
      assert.equal(detectImageMimeFromMagicBytes(VALID_PNG_BYTES), 'image/png');
      assert.equal(detectImageMimeFromMagicBytes(VALID_JPEG_BYTES), 'image/jpeg');
      assert.equal(detectImageMimeFromMagicBytes(VALID_WEBP_BYTES), 'image/webp');
      assert.equal(detectImageMimeFromMagicBytes(VALID_GIF_BYTES), 'image/gif');
    });

    it('rejects disguised non-image payloads claiming image/png', async () => {
      const storage = new LocalPhotoStorageService();
      await assert.rejects(
        () =>
          storage.savePhoto({
            userId: 'user-1',
            buffer: Buffer.from('<html><script>alert(1)</script></html>'),
            mimeType: 'image/png',
          }),
        /signature does not match/i
      );
    });

    it('rejects mismatched image signature (JPEG bytes labeled image/png)', async () => {
      const storage = new LocalPhotoStorageService();
      await assert.rejects(
        () =>
          storage.savePhoto({
            userId: 'user-1',
            buffer: VALID_JPEG_BYTES,
            mimeType: 'image/png',
          }),
        /signature does not match/i
      );
    });
  });

  describe('S3PhotoStorageService (R2 / B2 / S3 compatible)', () => {
    it('signs and executes PutObject, GetObject, and DeleteObject calls', async () => {
      const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = [];
      const storedObjects = new Map<string, { body: Buffer; contentType: string }>();

      const mockFetch = (async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method || 'GET';
        const headers = (init?.headers || {}) as Record<string, string>;
        calls.push({ url, method, headers });

        if (method === 'PUT') {
          const buf = Buffer.from(init?.body as Uint8Array);
          storedObjects.set(url, { body: buf, contentType: headers['Content-Type'] });
          return new Response(null, { status: 200 });
        }
        if (method === 'GET') {
          const obj = storedObjects.get(url);
          if (!obj) return new Response(null, { status: 404 });
          return new Response(new Uint8Array(obj.body), {
            status: 200,
            headers: { 'Content-Type': obj.contentType },
          });
        }
        if (method === 'DELETE') {
          storedObjects.delete(url);
          return new Response(null, { status: 204 });
        }
        return new Response(null, { status: 405 });
      }) as typeof fetch;

      const s3 = new S3PhotoStorageService({
        endpoint: 'https://acct123.r2.cloudflarestorage.com',
        region: 'auto',
        bucket: 'buddy-media-prod',
        accessKeyId: 'test-key-id',
        secretAccessKey: 'test-secret-key',
        keyPrefix: 'room-photos',
        publicUrlPrefix: '/uploads/room-photos',
        publicBaseUrl: 'https://cdn.buddyflatmates.in',
        fetcher: mockFetch,
      });

      const saved = await s3.savePhoto({
        userId: 'user-abc',
        buffer: VALID_PNG_BYTES,
        mimeType: 'image/png',
      });

      assert.ok(saved.url.startsWith('https://cdn.buddyflatmates.in/room-photos/user-abc-'));
      assert.ok(saved.url.endsWith('.png'));
      assert.equal(calls[0].method, 'PUT');
      assert.ok(calls[0].headers['Authorization'].startsWith('AWS4-HMAC-SHA256 '));
      assert.ok(calls[0].headers['x-amz-content-sha256']);
      assert.ok(calls[0].headers['x-amz-date']);

      const readBack = await s3.readPhoto(saved.filename);
      assert.ok(readBack);
      assert.equal(readBack.mimeType, 'image/png');
      assert.deepEqual(readBack.buffer, VALID_PNG_BYTES);

      await s3.deletePhoto(saved.url);
      assert.equal(calls[2].method, 'DELETE');
      const afterDelete = await s3.readPhoto(saved.filename);
      assert.equal(afterDelete, null);
    });
  });

  describe('Production Auth & HTTP Hardening', () => {
    it('supports ALLOW_DEV_OTP_PREVIEW in production and hides previewOtp when disabled', async () => {
      process.env.NODE_ENV = 'production';
      process.env.ALLOW_DEV_OTP_PREVIEW = 'true';

      const betaRes = await AuthService.sendOtp('+919876543299');
      assert.equal(betaRes.success, true);
      assert.match(betaRes.previewOtp || '', /^\d{6}$/);

      const verifyRes = await AuthService.verifyOtp('+919876543299', betaRes.previewOtp!);
      assert.ok(verifyRes.session.accessToken);

      process.env.ALLOW_DEV_OTP_PREVIEW = 'false';
      const strictRes = await AuthService.sendOtp('+919876543298');
      assert.equal(strictRes.success, true);
      assert.equal(strictRes.previewOtp, undefined);
    });

    it('gates /test-console in production and enforces 413 payload size limits', async () => {
      const server = http.createServer((req, res) => app.handleRequest(req, res));
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      const addr = server.address() as { port: number };
      const baseUrl = `http://127.0.0.1:${addr.port}`;

      try {
        process.env.NODE_ENV = 'production';
        delete process.env.DISABLE_TEST_CONSOLE;

        const consoleRes = await fetch(`${baseUrl}/test-console`);
        assert.equal(consoleRes.status, 404);

        // Standard API route enforces 256 KB limit
        const oversized = JSON.stringify({ phoneNumber: '+919876543210', pad: 'x'.repeat(300 * 1024) });
        const limitRes = await fetch(`${baseUrl}/api/v1/auth/otp/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: oversized,
        });
        assert.equal(limitRes.status, 413);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('seeds 20 demo profiles in production when SEED_DEMO_DATA=true even if users already exist, and stays idempotent', async () => {
      process.env.NODE_ENV = 'production';
      process.env.SEED_DEMO_DATA = 'false';

      // Production with SEED_DEMO_DATA=false never seeds
      const skipped = await applyStartupSeedIfNeeded(db);
      assert.equal(skipped, false);
      assert.equal(db.userProfiles.size, 0);

      // Simulate existing OTP sign-in users without profiles
      db.users.set('existing-user-1', {
        id: 'existing-user-1',
        phoneHash: 'hash-1',
        phoneEncrypted: Buffer.from('enc-1'),
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      process.env.SEED_DEMO_DATA = 'true';
      const seeded = await applyStartupSeedIfNeeded(db);
      assert.equal(seeded, true);
      assert.equal(db.users.size, 21);
      assert.equal(db.userProfiles.size, 20);
      assert.equal(db.roomListings.size, 7);

      // Subsequent startup does not re-seed/overwrite when demo profiles already exist
      const secondRun = await applyStartupSeedIfNeeded(db);
      assert.equal(secondRun, false);
    });
  });
});

