# Project TODOs

## Production Readiness

- [ ] **Move room photo storage to cloud storage for production**
  - Swap `LocalPhotoStorageService` (behind `PhotoStorageService` in `src/modules/storage/photo-storage.service.ts`) with a cloud object storage implementation (e.g., S3 / GCS / Cloudflare R2).
  - Enforce strict server-side file size and MIME type / magic-byte validation on upload.
  - Serve room photos via time-limited signed URLs (or private CDN signed cookies) with proper access control.

