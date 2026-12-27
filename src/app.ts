import http from 'node:http';
import fs from 'node:fs';
import nodePath from 'node:path';
import { db } from './database/in-memory-db.ts';
import { postgresStore } from './database/postgres-store.ts';
import { AuthService } from './modules/auth/auth.service.ts';
import { UsersService } from './modules/users/users.service.ts';
import { PreferencesService } from './modules/preferences/preferences.service.ts';
import { DiscoveryService } from './modules/discovery/discovery.service.ts';
import { LocationService } from './modules/locations/location.service.ts';
import { MessagingService } from './modules/messaging/messaging.service.ts';
import { ListingsService } from './modules/listings/listings.service.ts';
import { roomPhotoStorage, profilePhotoStorage } from './modules/storage/photo-storage.service.ts';
import { isRoomLive } from './lib/profile-progress.ts';
import { SafetyService } from './modules/safety/safety.service.ts';
import { ScoringEngine } from './modules/matching/scoring.engine.ts';
import { geminiAIService } from './modules/ai/gemini.client.ts';
import { JwtUtil } from './common/utils/jwt.ts';
import { env } from './config/env.ts';
import {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  BadRequestError,
} from './common/errors/problem-details.ts';
import { renderTestConsoleHtml } from './app/test-console.html.ts';
import { renderClientAppHtml } from './app/client-app.html.ts';

export interface HttpRequest {
  method: string;
  url: string;
  pathname: string;
  query: Record<string, string>;
  params: Record<string, string>;
  headers: http.IncomingHttpHeaders;
  cookies: Record<string, string>;
  body: any;
  user?: {
    userId: string;
    role: string;
    status: string;
  };
}

export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string | string[]>;
  body?: string;
  status(code: number): HttpResponse;
  header(name: string, value: string | string[]): HttpResponse;
  json(data: unknown): void;
  send(data?: string): void;
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const [key, ...vals] = part.trim().split('=');
    if (key) {
      cookies[key] = decodeURIComponent(vals.join('='));
    }
  }
  return cookies;
}

export class BuddyApp {
  private authenticate(req: HttpRequest): void {
    let token: string | undefined;
    const auth = req.headers['authorization'] || (req.headers as any)['Authorization'];
    if (auth && typeof auth === 'string' && auth.startsWith('Bearer ')) {
      token = auth.substring(7);
    } else if (req.cookies['access_token']) {
      token = req.cookies['access_token'];
    }

    if (!token) {
      throw new UnauthorizedError('Missing authentication token');
    }

    try {
      const decoded = JwtUtil.verify(token, env.JWT_SECRET);
      if (!decoded.sub) {
        throw new UnauthorizedError('Invalid token subject');
      }

      const dbUser = db.users.get(decoded.sub);
      if (postgresStore.isEnabled() && !dbUser) {
        throw new UnauthorizedError('User session not found; please sign in again');
      }
      const effectiveStatus = dbUser ? dbUser.status : (decoded.status || 'ACTIVE');

      if (effectiveStatus === 'BANNED' || effectiveStatus === 'SUSPENDED' || effectiveStatus === 'QUARANTINED') {
        throw new ForbiddenError(`Account is ${effectiveStatus.toLowerCase()}`);
      }

      if (dbUser) {
        dbUser.lastSeenAt = new Date();
      }
      req.user = {
        userId: decoded.sub,
        role: decoded.role || 'USER',
        status: effectiveStatus,
      };
    } catch (err: any) {
      if (err instanceof AppError) {
        throw err;
      }
      if (err.name === 'TokenExpiredError') {
        throw new UnauthorizedError('Access token has expired');
      }
      throw new UnauthorizedError('Invalid access token');
    }
  }

  private optionalAuthenticate(req: HttpRequest): void {
    let token: string | undefined;
    const auth = req.headers['authorization'] || (req.headers as any)['Authorization'];
    if (auth && typeof auth === 'string' && auth.startsWith('Bearer ')) {
      token = auth.substring(7);
    } else if (req.cookies['access_token']) {
      token = req.cookies['access_token'];
    }

    if (!token) return;

    try {
      const decoded = JwtUtil.verify(token, env.JWT_SECRET);
      if (!decoded.sub) return;

      const dbUser = db.users.get(decoded.sub);
      if (postgresStore.isEnabled() && !dbUser) {
        throw new UnauthorizedError('User session not found; please sign in again');
      }
      const effectiveStatus = dbUser ? dbUser.status : (decoded.status || 'ACTIVE');

      if (effectiveStatus === 'BANNED' || effectiveStatus === 'SUSPENDED' || effectiveStatus === 'QUARANTINED') {
        return;
      }

      if (dbUser) {
        dbUser.lastSeenAt = new Date();
      }
      req.user = {
        userId: decoded.sub,
        role: decoded.role || 'USER',
        status: effectiveStatus,
      };
    } catch {
      // Treat as unauthenticated guest on token verification error
    }
  }

  private parseMaxDistanceQuery(rawValue: unknown): number | null | undefined {
    if (rawValue === undefined) return undefined;
    const rawDist = String(rawValue).trim().toLowerCase();
    if (!rawDist || rawDist === 'all' || rawDist === 'unlimited' || rawDist === '100+') {
      return null;
    }
    const parsed = Number(rawDist);
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 100
      ? Math.max(10, Math.round(parsed))
      : null;
  }

  private matchRoute(
    pattern: string,
    pathname: string
  ): { matched: boolean; params: Record<string, string> } {
    const patternParts = pattern.split('/');
    const pathParts = pathname.split('/');

    if (patternParts.length !== pathParts.length) {
      return { matched: false, params: {} };
    }

    const params: Record<string, string> = {};
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        const paramName = patternParts[i].substring(1);
        params[paramName] = pathParts[i];
      } else if (patternParts[i] !== pathParts[i]) {
        return { matched: false, params: {} };
      }
    }
    return { matched: true, params };
  }

  private getMaxBodyBytes(pathname: string): number {
    if (
      pathname === '/api/v1/profiles/me/photo/upload' ||
      pathname === '/api/v1/profiles/me/room/photos/upload'
    ) {
      return 8 * 1024 * 1024; // 8 MB ceiling for base64 image payloads
    }
    return 256 * 1024; // 256 KB ceiling for regular JSON API payloads
  }

  private resolveCorsOrigin(req: http.IncomingMessage): string {
    const configured = (process.env.CORS_ORIGIN || env.CORS_ORIGIN)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    if (requestOrigin && configured.includes(requestOrigin)) {
      return requestOrigin;
    }
    return configured[0] || 'http://localhost:3000';
  }

  private getClientIp(req: HttpRequest): string {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) {
      return cfIp.trim();
    }
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim();
    }
    return 'local';
  }

  private buildRefreshCookieHeaders(rawRefreshToken: string): string[] {
    const isProd = (process.env.NODE_ENV || env.NODE_ENV) === 'production';
    const hostCookie = `__Host-refresh_token=${rawRefreshToken}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${env.JWT_REFRESH_EXPIRY_SECONDS}`;
    if (isProd) {
      return [hostCookie];
    }
    const devCookie = `refresh_token=${rawRefreshToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${env.JWT_REFRESH_EXPIRY_SECONDS}`;
    return [devCookie, hostCookie];
  }

  public async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;
    const query: Record<string, string> = {};
    urlObj.searchParams.forEach((val, key) => {
      query[key] = val;
    });

    const cookies = parseCookies(req.headers['cookie']);

    const responseHeaders: Record<string, string | string[]> = {
      'Access-Control-Allow-Origin': this.resolveCorsOrigin(req),
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      Vary: 'Origin',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    };

    const sendProblemDetails = (err: AppError) => {
      const payload = err.toProblemDetails(pathname);
      res.writeHead(err.status, {
        ...responseHeaders,
        'Content-Type': 'application/problem+json',
      });
      res.end(JSON.stringify(payload));
    };

    // Parse Body with strict size cap
    let body: any = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
      const maxBytes = this.getMaxBodyBytes(pathname);
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      try {
        for await (const chunk of req) {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > maxBytes) {
            sendProblemDetails(
              new AppError(
                413,
                'Payload Too Large',
                `Request payload exceeds the ${Math.round(maxBytes / 1024)} KB limit`
              )
            );
            req.destroy();
            return;
          }
          chunks.push(buf);
        }
      } catch {
        return;
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      if (rawBody.trim().length > 0) {
        try {
          body = JSON.parse(rawBody);
        } catch {
          body = {};
        }
      }
    }

    const httpReq: HttpRequest = {
      method: req.method || 'GET',
      url: req.url || '/',
      pathname,
      query,
      params: {},
      headers: req.headers,
      cookies,
      body,
    };

    if (httpReq.method === 'OPTIONS') {
      res.writeHead(204, responseHeaders);
      res.end();
      return;
    }

    try {
      await this.dispatch(httpReq, res, responseHeaders);
    } catch (err: any) {
      if (err instanceof AppError) {
        sendProblemDetails(err);
      } else {
        console.error('[Unhandled Request Error]:', err);
        sendProblemDetails(
          new AppError(500, 'Internal Server Error', err.message || 'An unexpected error occurred')
        );
      }
    }
  }

  private async dispatch(
    req: HttpRequest,
    res: http.ServerResponse,
    responseHeaders: Record<string, string | string[]>
  ): Promise<void> {
    const method = req.method;
    const path = req.pathname;

    let bufferedResponse: {
      statusCode: number;
      headers: Record<string, string | string[]>;
      body?: string;
    } | null = null;

    const json = (statusCode: number, data: unknown, extraHeaders: Record<string, string | string[]> = {}) => {
      bufferedResponse = {
        statusCode,
        headers: {
          ...responseHeaders,
          'Content-Type': 'application/json',
          ...extraHeaders,
        },
        body: JSON.stringify(data),
      };
    };

    const noContent = () => {
      bufferedResponse = {
        statusCode: 204,
        headers: responseHeaders,
      };
    };

    await this.routeDispatch(req, res, responseHeaders, method, path, json, noContent);

    if (postgresStore.isEnabled() && method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      await postgresStore.syncAll(db);
    }

    if (bufferedResponse && !res.writableEnded) {
      res.writeHead(bufferedResponse.statusCode, bufferedResponse.headers);
      if (bufferedResponse.body !== undefined) {
        res.end(bufferedResponse.body);
      } else {
        res.end();
      }
    }
  }

  private async routeDispatch(
    req: HttpRequest,
    res: http.ServerResponse,
    responseHeaders: Record<string, string | string[]>,
    method: string,
    path: string,
    json: (statusCode: number, data: unknown, extraHeaders?: Record<string, string | string[]>) => void,
    noContent: () => void
  ): Promise<void> {

    // ==========================================
    // SYSTEM & HEALTH CHECKS
    // ==========================================
    if (method === 'GET' && path === '/healthz') {
      return json(200, {
        status: 'UP',
        timestamp: new Date().toISOString(),
        service: 'buddy-modular-monolith',
        version: '1.0.0',
        environment: env.NODE_ENV,
        database: {
          usersCount: db.users.size,
          profilesCount: db.userProfiles.size,
          listingsCount: db.roomListings.size,
          conversationsCount: db.conversations.length,
        },
      });
    }

    const clientRoutes = new Set([
      '/',
      '/app',
      '/discover',
      '/chats',
      '/matches',
      '/profile',
      '/profile/room',
      '/preferences',
    ]);
    if (method === 'GET' && clientRoutes.has(path)) {
      const html = renderClientAppHtml();
      res.writeHead(200, {
        ...responseHeaders,
        'Content-Type': 'text/html; charset=utf-8',
      });
      res.end(html);
      return;
    }

    if (method === 'GET' && path === '/test-console') {
      const testConsoleDisabled =
        process.env.DISABLE_TEST_CONSOLE === 'true' ||
        (process.env.NODE_ENV === 'production' && process.env.DISABLE_TEST_CONSOLE !== 'false');
      if (testConsoleDisabled) {
        throw new NotFoundError('Endpoint GET /test-console not found on Buddy API');
      }
      const html = renderTestConsoleHtml();
      res.writeHead(200, {
        ...responseHeaders,
        'Content-Type': 'text/html; charset=utf-8',
      });
      res.end(html);
      return;
    }

    // ==========================================
    // PWA STATIC ASSETS
    // ==========================================
    const publicDir = nodePath.resolve(process.cwd(), 'public');

    if (method === 'GET' && (path === '/manifest.webmanifest' || path === '/manifest.json')) {
      const manifestPath = nodePath.join(publicDir, 'manifest.webmanifest');
      if (fs.existsSync(manifestPath)) {
        res.writeHead(200, {
          ...responseHeaders,
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(fs.readFileSync(manifestPath));
        return;
      }
    }

    if (method === 'GET' && path === '/sw.js') {
      const swPath = nodePath.join(publicDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        res.writeHead(200, {
          ...responseHeaders,
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Service-Worker-Allowed': '/',
        });
        res.end(fs.readFileSync(swPath));
        return;
      }
    }

    if (method === 'GET' && path === '/offline.html') {
      const offlinePath = nodePath.join(publicDir, 'offline.html');
      if (fs.existsSync(offlinePath)) {
        res.writeHead(200, {
          ...responseHeaders,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(fs.readFileSync(offlinePath));
        return;
      }
    }

    if (method === 'GET' && path.startsWith('/icons/')) {
      const iconName = nodePath.basename(path);
      const allowedIcons = new Set([
        'icon-192.png',
        'icon-512.png',
        'icon-512-maskable.png',
        'apple-touch-icon.png',
      ]);
      if (allowedIcons.has(iconName)) {
        const iconPath = nodePath.join(publicDir, 'icons', iconName);
        if (fs.existsSync(iconPath)) {
          res.writeHead(200, {
            ...responseHeaders,
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=86400',
          });
          res.end(fs.readFileSync(iconPath));
          return;
        }
      }
    }

    if (method === 'GET' && path.startsWith('/logo/')) {
      const logoName = nodePath.basename(path);
      const logoMimeTypes: Record<string, string> = {
        'buddy-logo.svg': 'image/svg+xml; charset=utf-8',
        'buddy-mark.svg': 'image/svg+xml; charset=utf-8',
        'buddy-logo.png': 'image/png',
      };
      const mimeType = logoMimeTypes[logoName];
      if (mimeType) {
        const logoPath = nodePath.join(publicDir, 'logo', logoName);
        if (fs.existsSync(logoPath)) {
          res.writeHead(200, {
            ...responseHeaders,
            'Content-Type': mimeType,
            'Cache-Control': 'public, max-age=86400',
          });
          res.end(fs.readFileSync(logoPath));
          return;
        }
      }
    }

    if (method === 'GET' && (path === '/favicon.ico' || path === '/favicon.svg' || path === '/og-image.png' || path === '/tokens.css')) {
      const staticAssetMap: Record<string, { file: string; mime: string }> = {
        '/favicon.ico': { file: 'favicon.ico', mime: 'image/x-icon' },
        '/favicon.svg': { file: 'favicon.svg', mime: 'image/svg+xml; charset=utf-8' },
        '/og-image.png': { file: 'og-image.png', mime: 'image/png' },
        '/tokens.css': { file: 'tokens.css', mime: 'text/css; charset=utf-8' },
      };
      const asset = staticAssetMap[path];
      if (asset) {
        const assetPath = nodePath.join(publicDir, asset.file);
        if (fs.existsSync(assetPath)) {
          res.writeHead(200, {
            ...responseHeaders,
            'Content-Type': asset.mime,
            'Cache-Control': 'public, max-age=3600',
          });
          res.end(fs.readFileSync(assetPath));
          return;
        }
      }
    }

    const uploadedRoomPhotoMatch = this.matchRoute('/uploads/room-photos/:filename', path);
    const uploadedProfilePhotoMatch = this.matchRoute('/uploads/profile-photos/:filename', path);
    if (method === 'GET' && (uploadedRoomPhotoMatch.matched || uploadedProfilePhotoMatch.matched)) {
      const isProfileUpload = uploadedProfilePhotoMatch.matched;
      const storage = isProfileUpload ? profilePhotoStorage : roomPhotoStorage;
      const filename = isProfileUpload
        ? uploadedProfilePhotoMatch.params.filename
        : uploadedRoomPhotoMatch.params.filename;
      const fileData = await storage.readPhoto(filename);
      if (fileData) {
        res.writeHead(200, {
          ...responseHeaders,
          'Content-Type': fileData.mimeType,
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(fileData.buffer);
        return;
      }
      throw new NotFoundError(isProfileUpload ? 'Uploaded profile photo not found' : 'Uploaded room photo not found');
    }

    // ==========================================
    // DOMAIN 1: AUTHENTICATION
    // ==========================================
    if (method === 'POST' && path === '/api/v1/auth/otp/send') {
      const result = await AuthService.sendOtp(req.body.phoneNumber);
      return json(200, result);
    }

    if (method === 'POST' && path === '/api/v1/auth/otp/verify') {
      const { session, rawRefreshToken } = await AuthService.verifyOtp(
        req.body.phoneNumber,
        req.body.otp
      );

      const cookieHeader = this.buildRefreshCookieHeaders(rawRefreshToken);

      return json(200, session, { 'Set-Cookie': cookieHeader });
    }

    if (method === 'POST' && path === '/api/v1/auth/refresh') {
      const rawRefreshToken =
        req.cookies['__Host-refresh_token'] || req.cookies['refresh_token'] || req.body.refreshToken;
      const { response, newRawRefreshToken } = await AuthService.refreshSession(rawRefreshToken);

      const cookieHeader = this.buildRefreshCookieHeaders(newRawRefreshToken);

      return json(200, response, { 'Set-Cookie': cookieHeader });
    }

    if (method === 'POST' && path === '/api/v1/auth/logout') {
      this.authenticate(req);
      const rawRefreshToken = req.cookies['__Host-refresh_token'] || req.cookies['refresh_token'];
      await AuthService.logout(req.user!.userId, rawRefreshToken);
      return noContent();
    }

    if (method === 'POST' && path === '/api/v1/auth/institution/verify-request') {
      this.authenticate(req);
      const result = await AuthService.requestInstitutionVerification(req.user!.userId, req.body);
      return json(202, result);
    }

    if (method === 'POST' && path === '/api/v1/auth/institution/verify-confirm') {
      this.authenticate(req);
      const result = await AuthService.confirmInstitutionVerification(req.user!.userId, req.body.token);
      return json(200, result);
    }

    // ==========================================
    // DOMAIN 2: PROFILES
    // ==========================================
    if (method === 'GET' && path === '/api/v1/profiles/me') {
      this.authenticate(req);
      const profile = UsersService.getProfile(req.user!.userId);
      return json(200, profile);
    }

    if (method === 'PUT' && path === '/api/v1/profiles/me') {
      this.authenticate(req);
      const profile = UsersService.updateProfile(req.user!.userId, req.body);
      return json(200, profile);
    }

    if (method === 'POST' && path === '/api/v1/profiles/me/photos') {
      this.authenticate(req);
      const photo = UsersService.addPhoto(
        req.user!.userId,
        req.body.photoUrl,
        req.body.orderIndex,
        req.body.isPrimary
      );
      return json(201, photo);
    }

    if (method === 'POST' && path === '/api/v1/profiles/me/photo/upload') {
      this.authenticate(req);
      const profile = await UsersService.uploadProfilePhoto(req.user!.userId, req.body || {});
      return json(201, { photo: profile.photos[0], profile });
    }

    const photoDeleteMatch = this.matchRoute('/api/v1/profiles/me/photos/:photoId', path);
    if (method === 'DELETE' && photoDeleteMatch.matched) {
      this.authenticate(req);
      UsersService.deletePhoto(req.user!.userId, photoDeleteMatch.params.photoId);
      return noContent();
    }

    if (method === 'GET' && path === '/api/v1/profiles/me/room') {
      this.authenticate(req);
      const room = ListingsService.getOptionalListing(req.user!.userId);
      const live = isRoomLive(room);
      return json(200, { room, hasRoom: live, isLive: live });
    }

    if (method === 'PUT' && path === '/api/v1/profiles/me/room') {
      this.authenticate(req);
      const room = ListingsService.saveProfileRoom(req.user!.userId, req.body || {});
      const live = isRoomLive(room);
      return json(200, { room, hasRoom: live, isLive: live });
    }

    if (method === 'DELETE' && path === '/api/v1/profiles/me/room') {
      this.authenticate(req);
      await ListingsService.deleteListing(req.user!.userId);
      return noContent();
    }

    if (method === 'POST' && path === '/api/v1/profiles/me/room/photos/upload') {
      this.authenticate(req);
      const result = await ListingsService.uploadPhoto(req.user!.userId, req.body || {});
      const live = isRoomLive(result.room);
      return json(201, { ...result, hasRoom: live, isLive: live });
    }

    if (method === 'PUT' && path === '/api/v1/profiles/me/room/photos/reorder') {
      this.authenticate(req);
      const room = ListingsService.reorderPhotos(req.user!.userId, req.body?.photoIds);
      const live = isRoomLive(room);
      return json(200, { room, hasRoom: live, isLive: live });
    }

    const profileRoomPhotoDeleteMatch = this.matchRoute('/api/v1/profiles/me/room/photos/:photoId', path);
    if (method === 'DELETE' && profileRoomPhotoDeleteMatch.matched) {
      this.authenticate(req);
      const room = await ListingsService.deletePhoto(req.user!.userId, profileRoomPhotoDeleteMatch.params.photoId);
      const live = isRoomLive(room);
      return json(200, { room, hasRoom: live, isLive: live });
    }

    const candidateProfileMatch = this.matchRoute('/api/v1/profiles/:userId', path);
    if (method === 'GET' && candidateProfileMatch.matched) {
      this.authenticate(req);
      const cand = UsersService.getCandidateProfile(
        req.user!.userId,
        candidateProfileMatch.params.userId
      );
      return json(200, cand);
    }

    // ==========================================
    // DOMAIN 3: LIFESTYLE PREFERENCES (7 VECTORS)
    // ==========================================
    if (method === 'GET' && path === '/api/v1/lifestyle/me') {
      this.authenticate(req);
      const lifestyle = PreferencesService.getLifestyle(req.user!.userId);
      return json(200, lifestyle);
    }

    if (method === 'PUT' && path === '/api/v1/lifestyle/me') {
      this.authenticate(req);
      const lifestyle = PreferencesService.updateLifestyle(req.user!.userId, req.body);
      return json(200, lifestyle);
    }

    if (method === 'GET' && path === '/api/v1/preferences/me') {
      this.authenticate(req);
      const preferences = PreferencesService.getPreferences(req.user!.userId);
      return json(200, preferences);
    }

    if (method === 'PUT' && path === '/api/v1/preferences/me') {
      this.authenticate(req);
      const preferences = PreferencesService.updatePreferences(req.user!.userId, req.body);
      return json(200, preferences);
    }

    // ==========================================
    // GEOLOCATION PROXY (SERVER-SIDE ONLY)
    // ==========================================
    if (method === 'GET' && path === '/api/v1/locations/autocomplete') {
      try {
        this.optionalAuthenticate(req);
      } catch {
        // Anonymous onboarding/guest searches permitted within rate limit
      }
      const q = req.query.q || '';
      const nearLatRaw = req.query.nearLat !== undefined ? Number(req.query.nearLat) : undefined;
      const nearLngRaw = req.query.nearLng !== undefined ? Number(req.query.nearLng) : undefined;
      const rateKey = req.user?.userId || this.getClientIp(req);
      const result = await LocationService.searchAutocomplete(q, {
        rateKey,
        ...(nearLatRaw !== undefined && Number.isFinite(nearLatRaw) ? { nearLat: nearLatRaw } : {}),
        ...(nearLngRaw !== undefined && Number.isFinite(nearLngRaw) ? { nearLng: nearLngRaw } : {}),
      });
      return json(200, result);
    }

    if (method === 'GET' && path === '/api/v1/locations/reverse') {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new BadRequestError('Valid lat and lng query parameters are required');
      }
      const location = await LocationService.reverseGeocode(lat, lng);
      return json(200, { location });
    }

    // ==========================================
    // DOMAIN 4 & 5: DISCOVERY & SWIPING
    // ==========================================
    if (method === 'GET' && path === '/api/v1/discovery/feed') {
      this.optionalAuthenticate(req);
      const maxDistanceKm = this.parseMaxDistanceQuery(req.query.maxDistanceKm);
      const feed = DiscoveryService.getFeed(req.user?.userId, { maxDistanceKm });
      return json(200, feed);
    }

    if (method === 'POST' && path === '/api/v1/discovery/swipe') {
      this.authenticate(req);
      const candidateId = req.body.candidateUserId || req.body.targetUserId;
      const result = DiscoveryService.swipe(
        req.user!.userId,
        candidateId,
        req.body.action
      );
      return json(200, result);
    }

    if (method === 'POST' && path === '/api/v1/discovery/rewind') {
      this.authenticate(req);
      const result = DiscoveryService.rewind(req.user!.userId);
      return json(200, result);
    }

    const compBreakdownMatch = this.matchRoute('/api/v1/discovery/compatibility/:candidateId', path);
    if (method === 'GET' && compBreakdownMatch.matched) {
      this.authenticate(req);
      const breakdown = DiscoveryService.getCompatibilityBreakdown(
        req.user!.userId,
        compBreakdownMatch.params.candidateId
      );
      return json(200, breakdown);
    }

    // ==========================================
    // DOMAIN 7: CONVERSATIONS & MESSAGING
    // ==========================================
    if (method === 'GET' && path === '/api/v1/conversations') {
      this.authenticate(req);
      const maxDistanceKm =
        req.query.maxDistanceKm !== undefined
          ? this.parseMaxDistanceQuery(req.query.maxDistanceKm)
          : undefined;
      const result = MessagingService.listConversations(req.user!.userId, {
        ...(maxDistanceKm !== undefined ? { maxDistanceKm } : {}),
      });
      return json(200, result);
    }

    if (method === 'POST' && path === '/api/v1/conversations') {
      this.authenticate(req);
      const targetUserId = req.body.targetUserId || req.body.participantUserId || req.body.candidateUserId;
      const conversation = MessagingService.createOrGetConversation(req.user!.userId, targetUserId);
      return json(201, { conversation });
    }

    const msgListMatch = this.matchRoute('/api/v1/conversations/:conversationId/messages', path);
    if (method === 'GET' && msgListMatch.matched) {
      this.authenticate(req);
      const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
      const history = MessagingService.getMessages(
        msgListMatch.params.conversationId,
        req.user!.userId,
        limit
      );
      if (postgresStore.isEnabled() && (history.markedReadCount || 0) > 0) {
        await postgresStore.syncAll(db);
      }
      return json(200, { messages: history.messages, hasMore: history.hasMore });
    }

    if (method === 'POST' && msgListMatch.matched) {
      this.authenticate(req);
      const message = MessagingService.sendMessage(
        msgListMatch.params.conversationId,
        req.user!.userId,
        req.body.content
      );
      return json(201, message);
    }

    const readConvMatch = this.matchRoute('/api/v1/conversations/:conversationId/read', path);
    if (method === 'POST' && readConvMatch.matched) {
      this.authenticate(req);
      const resRead = MessagingService.markConversationRead(
        readConvMatch.params.conversationId,
        req.user!.userId
      );
      return json(200, resRead);
    }

    const archiveConvMatch = this.matchRoute('/api/v1/conversations/:conversationId/archive', path);
    if (method === 'POST' && archiveConvMatch.matched) {
      this.authenticate(req);
      MessagingService.archiveConversation(archiveConvMatch.params.conversationId, req.user!.userId);
      return noContent();
    }

    const removeConvMatch = this.matchRoute('/api/v1/conversations/:conversationId/remove', path);
    if (method === 'POST' && removeConvMatch.matched) {
      this.authenticate(req);
      const resRemove = MessagingService.removeConversationFromList(
        removeConvMatch.params.conversationId,
        req.user!.userId
      );
      return json(200, resRemove);
    }

    // ==========================================
    // DOMAIN 8: ROOM LISTINGS
    // ==========================================
    if (method === 'GET' && path === '/api/v1/rooms/me') {
      this.authenticate(req);
      const room = ListingsService.getListing(req.user!.userId);
      return json(200, room);
    }

    if ((method === 'POST' || method === 'PUT') && path === '/api/v1/rooms/me') {
      this.authenticate(req);
      const room = ListingsService.createOrUpdateListing(req.user!.userId, req.body);
      return json(method === 'POST' ? 201 : 200, room);
    }

    if (method === 'DELETE' && path === '/api/v1/rooms/me') {
      this.authenticate(req);
      await ListingsService.deleteListing(req.user!.userId);
      return noContent();
    }

    if (method === 'POST' && path === '/api/v1/rooms/me/photos') {
      this.authenticate(req);
      const photo = ListingsService.addPhoto(req.user!.userId, req.body.photoUrl, req.body.orderIndex);
      return json(201, photo);
    }

    const roomListingMatch = this.matchRoute('/api/v1/rooms/:listingId', path);
    if (method === 'GET' && roomListingMatch.matched) {
      let viewerUserId: string | undefined;
      try {
        this.authenticate(req);
        viewerUserId = req.user?.userId;
      } catch {
        viewerUserId = undefined;
      }
      const room = ListingsService.getListingByIdForViewer(roomListingMatch.params.listingId, viewerUserId);
      return json(200, room);
    }

    // ==========================================
    // DOMAIN 9: TRUST & SAFETY
    // ==========================================
    if (method === 'GET' && path === '/api/v1/safety/blocks') {
      this.authenticate(req);
      const blocks = SafetyService.listBlockedUsers(req.user!.userId);
      return json(200, { blocks });
    }

    if (method === 'POST' && path === '/api/v1/safety/blocks') {
      this.authenticate(req);
      const targetUserId = req.body.targetUserId || req.body.blockedUserId;
      const result = SafetyService.blockUser(req.user!.userId, {
        targetUserId,
        reason: req.body.reason,
      });
      return json(201, result);
    }

    const blockDeleteMatch = this.matchRoute('/api/v1/safety/blocks/:blockedUserId', path);
    if (method === 'DELETE' && blockDeleteMatch.matched) {
      this.authenticate(req);
      const result = SafetyService.unblockUser(req.user!.userId, blockDeleteMatch.params.blockedUserId);
      return json(200, result);
    }

    if (method === 'POST' && path === '/api/v1/safety/reports') {
      this.authenticate(req);
      const targetUserId = req.body.targetUserId || req.body.reportedUserId;
      let category = req.body.category;
      if (category === 'HARASSMENT') category = 'HARASSMENT_OR_ABUSE';
      if (category === 'SPAM_COMMERCIAL') category = 'SPAM_OR_COMMERCIAL_BROKER';
      if (category === 'FAKE_PROFILE') category = 'FAKE_PROFILE_IMPERSONATION';

      const result = SafetyService.reportUser(req.user!.userId, {
        targetUserId,
        category,
        details: req.body.details,
      });
      return json(201, result);
    }

    // ==========================================
    // DOMAIN 10: ASSISTIVE AI ASSISTANT
    // ==========================================
    if (method === 'POST' && path === '/api/v1/ai/harmony-explanation') {
      this.authenticate(req);
      const candidateId = req.body.candidateUserId;
      if (!candidateId) {
        throw new BadRequestError('candidateUserId is required');
      }

      const userProfile = db.userProfiles.get(req.user!.userId);
      const candProfile = db.userProfiles.get(candidateId);
      const userLife = db.lifestyleProfiles.get(req.user!.userId);
      const candLife = db.lifestyleProfiles.get(candidateId);

      if (!userProfile || !candProfile || !userLife || !candLife) {
        throw new NotFoundError('Profiles or lifestyle data not found for AI evaluation');
      }

      const comp = ScoringEngine.calculateCompatibility(
        userProfile,
        userLife,
        candProfile,
        candLife
      );

      const aiResult = await geminiAIService.generateHarmonyExplanation({
        userA: {
          userId: req.user!.userId,
          displayName: userProfile.displayName,
          suburb: userProfile.location?.area || userProfile.preferredSuburbs[0] || 'Metro Area',
          modality: userProfile.modality,
          bio: userProfile.bio,
          vectors: {
            sleep: userLife.sleep.sleepPattern,
            cleanliness: userLife.cleanliness.cleanlinessLevel,
            dietary: userLife.dietary.dietType,
            social: userLife.social.guestFrequency,
            substances: userLife.substances.smokingHabit,
            financial: userLife.financial.rentPaymentHabit,
            work: userLife.work.workMode,
          },
        },
        userB: {
          userId: candidateId,
          displayName: candProfile.displayName,
          suburb: candProfile.location?.area || candProfile.preferredSuburbs[0] || 'Metro Area',
          modality: candProfile.modality,
          bio: candProfile.bio,
          vectors: {
            sleep: candLife.sleep.sleepPattern,
            cleanliness: candLife.cleanliness.cleanlinessLevel,
            dietary: candLife.dietary.dietType,
            social: candLife.social.guestFrequency,
            substances: candLife.substances.smokingHabit,
            financial: candLife.financial.rentPaymentHabit,
            work: candLife.work.workMode,
          },
        },
        compatibilityScore: comp.overallScore,
        vectorBreakdown: comp.vectors as any,
      });

      return json(200, aiResult.data);
    }

    // 404 Route Not Found
    throw new NotFoundError(`Endpoint ${method} ${path} not found on Buddy API`);
  }
}

export const app = new BuddyApp();
export const FlatmateApp = BuddyApp;
