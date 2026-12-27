import 'dotenv/config';

export interface Env {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRY_SECONDS: number;
  JWT_REFRESH_EXPIRY_SECONDS: number;
  ENCRYPTION_KEY: string;
  HMAC_SALT: string;
  COOKIE_SECRET: string;
  CORS_ORIGIN: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEOAPIFY_API_KEY?: string;
  ALLOW_DEV_OTP_PREVIEW: boolean;
  SEED_DEMO_DATA: boolean;
  DISABLE_TEST_CONSOLE: boolean;
  S3_ENDPOINT?: string;
  S3_REGION: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_PUBLIC_BASE_URL?: string;
}

export const env: Env = {
  NODE_ENV: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 3000,
  DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/flatmate',
  JWT_SECRET: process.env.JWT_SECRET || 'flatmate-super-secret-jwt-access-key-2026',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'flatmate-super-secret-refresh-key-2026',
  JWT_ACCESS_EXPIRY_SECONDS: process.env.JWT_ACCESS_EXPIRY_SECONDS
    ? parseInt(process.env.JWT_ACCESS_EXPIRY_SECONDS, 10)
    : 900, // 15 mins
  JWT_REFRESH_EXPIRY_SECONDS: process.env.JWT_REFRESH_EXPIRY_SECONDS
    ? parseInt(process.env.JWT_REFRESH_EXPIRY_SECONDS, 10)
    : 1209600, // 14 days
  ENCRYPTION_KEY:
    process.env.ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  HMAC_SALT: process.env.HMAC_SALT || 'flatmate-hmac-salt-key-tvm',
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'flatmate-cookie-secret-2026',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL,
  GEOAPIFY_API_KEY: process.env.GEOAPIFY_API_KEY,
  ALLOW_DEV_OTP_PREVIEW: process.env.ALLOW_DEV_OTP_PREVIEW === 'true',
  SEED_DEMO_DATA: process.env.SEED_DEMO_DATA === 'true',
  DISABLE_TEST_CONSOLE:
    process.env.DISABLE_TEST_CONSOLE === 'true' || process.env.NODE_ENV === 'production',
  S3_ENDPOINT: process.env.S3_ENDPOINT,
  S3_REGION: process.env.S3_REGION || 'auto',
  S3_BUCKET: process.env.S3_BUCKET,
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID,
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY,
  S3_PUBLIC_BASE_URL: process.env.S3_PUBLIC_BASE_URL,
};
