import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { Pool } from 'pg';

const PG_ADMIN_URL = 'postgresql://postgres:postgres@127.0.0.1:5433/postgres';
const TEST_DB_NAME = 'flatmate_test';
const TEST_DB_URL = `postgresql://postgres:postgres@127.0.0.1:5433/${TEST_DB_NAME}`;

async function canConnectLocalPostgres(): Promise<boolean> {
  const pool = new Pool({ connectionString: PG_ADMIN_URL });
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    await pool.end().catch(() => {});
  }
}

function startServer(port: number, databaseUrl: string): Promise<{ child: ChildProcess; logs: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['--experimental-strip-types', 'src/server.ts'], {
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: String(port),
        DATABASE_URL: databaseUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let logs = '';
    const onData = (chunk: Buffer) => {
      logs += chunk.toString();
      if (logs.includes(`listening on port ${port}`)) {
        cleanup();
        resolve({ child, logs });
      }
    };
    const cleanup = () => {
      clearTimeout(timer);
      child.stdout?.off('data', onData);
      child.stderr?.off('data', onData);
    };
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    const timer = setTimeout(() => {
      cleanup();
      try { child.kill('SIGKILL'); } catch {}
      reject(new Error(`Server boot timed out on port ${port}: ${logs}`));
    }, 8000);
  });
}

async function stopServer(child: ChildProcess): Promise<void> {
  await new Promise<void>((resolve) => {
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
    setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve();
    }, 3000);
  });
}

describe('PostgreSQL Persistence Across Server Restarts', async () => {
  const pgAvailable = await canConnectLocalPostgres();

  before(async () => {
    if (!pgAvailable) return;
    const pool = new Pool({ connectionString: PG_ADMIN_URL });
    try {
      await pool.query(`DROP DATABASE IF EXISTS ${TEST_DB_NAME}`);
      await pool.query(`CREATE DATABASE ${TEST_DB_NAME}`);
    } finally {
      await pool.end();
    }
  });

  after(async () => {
    if (!pgAvailable) return;
    const pool = new Pool({ connectionString: PG_ADMIN_URL });
    try {
      await pool.query(`DROP DATABASE IF EXISTS ${TEST_DB_NAME}`);
    } finally {
      await pool.end();
    }
  });

  it('persists newly created user profiles, photos, lifestyle, and rooms across full server restarts', { skip: !pgAvailable }, async () => {
    const port = 3098;

    // Boot 1: applies 001 & 002 migrations + seeds initial dev records once
    const boot1 = await startServer(port, TEST_DB_URL);
    assert.ok(boot1.logs.includes('(PostgreSQL)'));

    const phone = '+919911223344';
    await fetch(`http://127.0.0.1:${port}/api/v1/auth/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: phone }),
    });
    const verifyRes = await fetch(`http://127.0.0.1:${port}/api/v1/auth/otp/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: phone, otp: '123456' }),
    });
    assert.equal(verifyRes.status, 200);
    const { accessToken } = (await verifyRes.json()) as any;

    const putProfRes = await fetch(`http://127.0.0.1:${port}/api/v1/profiles/me`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        displayName: 'Dev Restart User',
        gender: 'MALE',
        birthDate: '1997-08-10',
        occupation: 'Systems Engineer',
        collegeOrCompany: 'UST Global',
        bio: 'Must survive nodemon/watch restarts.',
        modality: 'MODALITY_1',
        preferredGender: 'ANY',
        minBudget: 6000,
        maxBudget: 12000,
        moveInFlexibility: 'WITHIN_1_MONTH',
        preferredSuburbs: ['KAZHAKKOOTTAM'],
        interests: ['coffee'],
        isOnboardingCompleted: true,
      }),
    });
    assert.equal(putProfRes.status, 200);

    const photoRes = await fetch(`http://127.0.0.1:${port}/api/v1/profiles/me/photos`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        photoUrl: 'https://example.com/photos/restart-user.jpg',
        orderIndex: 0,
        isPrimary: true,
      }),
    });
    assert.equal(photoRes.status, 201);

    const roomRes = await fetch(`http://127.0.0.1:${port}/api/v1/profiles/me/room`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        roomAvailable: true,
        propertyType: 'APARTMENT',
        configuration: '2_BHK',
        locationLocality: 'Kazhakkoottam',
        locationCity: 'Thiruvananthapuram',
        monthlyRent: 9000,
      }),
    });
    assert.equal(roomRes.status, 200);

    await stopServer(boot1.child);

    // Boot 2: fresh server process on exact same port hydrates everything from Postgres
    const boot2 = await startServer(port, TEST_DB_URL);
    try {
      assert.ok(boot2.logs.includes('Hydrated InMemoryDb from PostgreSQL (5 users, 5 profiles, 2 rooms'));

      const reloadedProf = await fetch(`http://127.0.0.1:${port}/api/v1/profiles/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      assert.equal(reloadedProf.status, 200);
      const profJson = (await reloadedProf.json()) as any;
      assert.equal(profJson.displayName, 'Dev Restart User');
      assert.equal(profJson.avatarUrl, 'https://example.com/photos/restart-user.jpg');
      assert.equal(profJson.bio, 'Must survive nodemon/watch restarts.');

      const reloadedRoom = await fetch(`http://127.0.0.1:${port}/api/v1/profiles/me/room`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      assert.equal(reloadedRoom.status, 200);
      const roomJson = (await reloadedRoom.json()) as any;
      assert.equal(roomJson.room.monthlyRent, 9000);
      assert.equal(roomJson.room.locationLocality, 'Kazhakkoottam');
    } finally {
      await stopServer(boot2.child);
    }
  });
});

