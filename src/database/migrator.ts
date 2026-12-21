import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class DatabaseMigrator {
  private static getMigrationsDir(): string {
    return path.resolve(__dirname, '../../migrations');
  }

  static listUpMigrations(): string[] {
    return fs
      .readdirSync(this.getMigrationsDir())
      .filter((f) => f.endsWith('.up.sql'))
      .sort();
  }

  static listDownMigrations(): string[] {
    return fs
      .readdirSync(this.getMigrationsDir())
      .filter((f) => f.endsWith('.down.sql'))
      .sort()
      .reverse();
  }

  static getUpSql(filename = '001_initial_schema.up.sql'): string {
    const filePath = path.join(this.getMigrationsDir(), filename);
    return fs.readFileSync(filePath, 'utf8');
  }

  static getDownSql(filename = '001_initial_schema.down.sql'): string {
    const filePath = path.join(this.getMigrationsDir(), filename);
    return fs.readFileSync(filePath, 'utf8');
  }

  private static createPool(PoolCtor: typeof import('pg').Pool) {
    return new PoolCtor({
      connectionString: env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
    });
  }

  static async runUp(): Promise<boolean> {
    const files = this.listUpMigrations();
    const maxAttempts = env.NODE_ENV === 'production' ? 3 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const { Pool } = await import('pg');
        const pool = this.createPool(Pool);
        const client = await pool.connect();
        try {
          await client.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations (
              version VARCHAR(120) PRIMARY KEY,
              applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);

          const appliedRes = await client.query<{ version: string }>(
            'SELECT version FROM schema_migrations'
          );
          const applied = new Set(appliedRes.rows.map((r) => r.version));

          for (const file of files) {
            if (applied.has(file)) continue;
            console.log(`[Migrator] Applying migration: ${file}`);
            const sql = this.getUpSql(file);
            await client.query(sql);
            await client.query(
              'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
              [file]
            );
            console.log(`[Migrator] Applied ${file} successfully.`);
          }
          return true;
        } finally {
          client.release();
          await pool.end();
        }
      } catch (err: any) {
        if (attempt < maxAttempts) {
          console.warn(
            `[Migrator] PostgreSQL connection attempt ${attempt}/${maxAttempts} failed (${err.message}); retrying in 1.5s...`
          );
          await new Promise((resolve) => setTimeout(resolve, 1500));
          continue;
        }
        console.warn(`[Migrator] Live PostgreSQL connection skipped or unavailable: ${err.message}`);
        return false;
      }
    }
    return false;
  }

  static async runDown(): Promise<boolean> {
    const files = this.listDownMigrations();

    try {
      const { Pool } = await import('pg');
      const pool = new Pool({ connectionString: env.DATABASE_URL });
      const client = await pool.connect();
      try {
        for (const file of files) {
          console.log(`[Migrator] Rolling back migration: ${file}`);
          const sql = this.getDownSql(file);
          await client.query(sql);
          const upVersion = file.replace('.down.sql', '.up.sql');
          await client.query(
            'DELETE FROM schema_migrations WHERE version = $1',
            [upVersion]
          ).catch(() => {});
        }
        await client.query('DROP TABLE IF EXISTS schema_migrations CASCADE;');
        console.log('[Migrator] Rollback completed successfully.');
        return true;
      } finally {
        client.release();
        await pool.end();
      }
    } catch (err: any) {
      console.warn(`[Migrator] Live PostgreSQL connection skipped or unavailable: ${err.message}`);
      return false;
    }
  }
}

// Allow direct CLI invocation
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  if (process.argv[2] === 'up') {
    DatabaseMigrator.runUp();
  } else if (process.argv[2] === 'down') {
    DatabaseMigrator.runDown();
  }
}
