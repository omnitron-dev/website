---
sidebar_position: 4
id: "id/tutorial/auth"
slug: "/id/docs/tutorial/auth"
title: "3. Autentikasi"
description: "Terbitkan token akses berumur pendek, ikat ke sesi basis data, dan terapkan peran pada panggilan Netron."
locale: "id"
canonicalId: "tutorial/auth"
canonicalSha256: "2496c49354a0a3db"
---

# Langkah 3 — Masuk dan otorisasi permintaan {#step-3-sign-in-and-authorize-requests}

Pengguna masuk satu kali dan menyertakan bearer token pada permintaan berikutnya. PostgreSQL mengelola sesi dan peran saat ini. Keluar akan mencabut sesi tersebut, termasuk permintaan yang dibuat dengan token yang sebelumnya telah diterbitkan.

## Tambahkan autentikasi {#add-the-auth-module--redis}

Dari root workspace, instal verifier, password hasher, dan penerbit token pada aplikasi API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.51 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Simpan nilai ini di environment proses API. Penerbit dan verifier dalam tutorial ini menggunakan secret yang sama. Membuat secret baru akan membatalkan token yang telah ditandatangani sebelumnya.

## Penambahan skema {#schema-additions}

Terapkan `apps/api/migrations/002_auth.sql` ke basis data tutorial.

```sql
ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN roles TEXT[] NOT NULL DEFAULT ARRAY['user'];

CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);
```

```bash
PGPASSWORD=dev psql -v ON_ERROR_STOP=1 -U postgres -h localhost -d platform -f apps/api/migrations/002_auth.sql
```

Perluas `apps/api/src/db/schema.ts`. Pengguna yang sudah ada dapat masuk setelah kata sandi ditetapkan. Repositori dari langkah 2 tetap hanya mengembalikan empat kolom publiknya.

```typescript
import type { Generated } from 'kysely';

export interface UsersTable {
  id: Generated<string>;
  email: string;
  name: string;
  passwordHash: string | null;
  roles: Generated<string[]>;
  createdAt: Generated<Date>;
}

export interface SessionsTable {
  id: string;
  userId: string;
  expiresAt: Date;
  isRevoked: Generated<boolean>;
  createdAt: Generated<Date>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
}
```

## Layanan autentikasi {#auth-service}

Di `apps/api/src/auth/settings.ts`, baca konfigurasi penandatanganan satu kali saat startup.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

Di `apps/api/src/auth/auth.service.ts`, terbitkan token 15 menit dan catat sesinya sebelum mengembalikannya. Hash kata sandi tetap berada di dalam proses API. Server memperoleh sesi yang akan dicabut dari pemanggilan yang terverifikasi.

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { Errors } from '@omnitron-dev/titan/errors';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { DATABASE_CONNECTION } from '@omnitron-dev/titan-database';
import { cuid } from '@omnitron-dev/cuid';
import { SignJWT } from 'jose';
import { verify } from 'argon2';
import type { Kysely } from 'kysely';
import { z } from 'zod';
import type { Database } from '../db/schema.js';
import { authSettings } from './settings.js';

const SignIn = z.object({ email: z.string().email(), password: z.string().min(8) });

@Service('auth@1.0.0')
export class AuthService {
  constructor(@Inject(DATABASE_CONNECTION) private readonly db: Kysely<Database>) {}

  @Public({ auth: { allowAnonymous: true } })
  @Validate({ input: SignIn })
  async signIn({ email, password }: z.infer<typeof SignIn>) {
    const user = await this.db.selectFrom('users').select(['id', 'email', 'passwordHash', 'roles'])
      .where('email', '=', email).executeTakeFirst();
    if (!user?.passwordHash || !await verify(user.passwordHash, password)) {
      throw Errors.unauthorized('Invalid credentials');
    }

    const id = cuid();
    const exp = Math.floor(Date.now() / 1000) + 15 * 60;
    const token = await new SignJWT({ sid: id, roles: user.roles })
      .setProtectedHeader({ alg: authSettings.algorithm }).setSubject(user.id)
      .setIssuer(authSettings.issuer).setAudience(authSettings.audience)
      .setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(authSettings.jwtSecret));
    await this.db.insertInto('sessions').values({ id, userId: user.id, expiresAt: new Date(exp * 1000) }).execute();
    return { token, user: { id: user.id, email: user.email, roles: user.roles } };
  }

  @Public({ auth: true })
  async signOut() {
    const auth = getCurrentInvocationContext()?.auth;
    const sid = auth?.claims?.sid;
    if (!auth || typeof sid !== 'string') throw Errors.unauthorized('Missing session');
    await this.db.updateTable('sessions').set({ isRevoked: true })
      .where('id', '=', sid).where('userId', '=', auth.userId).execute();
    return { success: true };
  }
}
```

## Hubungkan modul {#wire-the-module}

Pertahankan konfigurasi `TitanDatabaseModule` dari langkah 2, termasuk `camelCase: true`. Di `AppModule`, tambahkan `TitanAuthModule.forRoot(authSettings)` ke `imports` dan `AuthService` ke `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Tambahkan `apps/api/src/auth/configure.ts`. Preset shared-session memverifikasi JWT dan memanggil `sessionAuthority` untuk setiap permintaan yang dilindungi. Satu kueri membaca sesi dan peran pengguna saat ini secara bersamaan.

```typescript
import type { Application } from '@omnitron-dev/titan';
import { AuthorizationManager } from '@omnitron-dev/titan/netron/auth';
import { JWT_SERVICE_TOKEN, type IJWTService } from '@omnitron-dev/titan-auth';
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';
import { DATABASE_CONNECTION } from '@omnitron-dev/titan-database';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import { authSettings } from './settings.js';

export async function configureAuth(app: Application) {
  const { netron, logger } = app;
  if (!netron || !logger) throw new Error('Netron and the application logger are required');
  const jwtService = await app.container.resolveAsync<IJWTService>(JWT_SERVICE_TOKEN);
  const db = await app.container.resolveAsync<Kysely<Database>>(DATABASE_CONNECTION);
  const verifier = createSharedSessionAuthManager({
    logger, jwtService, expectedIssuer: authSettings.issuer,
    async sessionAuthority(id, userId) {
      const row = await db.selectFrom('sessions').innerJoin('users', 'users.id', 'sessions.userId')
        .select(['sessions.userId', 'sessions.expiresAt', 'sessions.isRevoked', 'users.roles'])
        .where('sessions.id', '=', id).where('sessions.userId', '=', userId).executeTakeFirst();
      return row && { ...row, permissions: [] };
    },
  });
  netron.configureAuth(verifier, new AuthorizationManager(logger));
}
```

Di `main.ts`, impor `configureAuth` dan panggil `await configureAuth(app)` sebelum `await app.start()`. Pertahankan registrasi transpor HTTP dari langkah 2.

## Batasi UsersService.list hanya untuk admin {#gate-usersservicelist-to-admins}

Di `UsersService`, wajibkan pengguna yang sudah masuk untuk `findById` dan peran admin untuk `list` dan `create`. Pertahankan isi metode dan validasi dari langkah 2.

| Metode | Eksposur |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` dan `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Seed pengguna admin {#seed-an-admin-user}

Tetapkan `TUTORIAL_PASSWORD` secara privat untuk contoh lokal. Perintah-perintah ini dijalankan dari `apps/api`. Melakukan seed pada email yang sudah ada akan gagal, sehingga contoh ini tidak dapat menimpa kredensial atau peran akun yang sudah ada.

```bash
cd apps/api
node --input-type=module <<'JS'
import { hash } from 'argon2';
import pg from 'pg';
import { cuid } from '@omnitron-dev/cuid';
const password = process.env.TUTORIAL_PASSWORD;
if (!password || password.length < 12) throw new Error('Set TUTORIAL_PASSWORD to at least 12 characters');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:dev@localhost:5432/platform' });
try {
  await pool.query('INSERT INTO users (id,email,name,password_hash,roles) VALUES ($1,$2,$3,$4,$5)',
    [cuid(), 'admin@example.com', 'Admin', await hash(password), ['admin']]);
} finally {
  await pool.end();
}
JS
```

## Verifikasi {#verify}

Jalankan API dengan `pnpm dev` di shell yang sudah memiliki `JWT_SECRET`. Dari shell kedua di `apps/api` dengan kata sandi tutorial yang sama, uji proses masuk, metode yang dilindungi, dan pencabutan sesi.

```bash
node --input-type=module <<'JS'
import { AuthenticationClient, HttpClient } from '@omnitron-dev/netron-browser';
const auth = new AuthenticationClient();
const client = new HttpClient({ url: 'http://127.0.0.1:3001', auth });
try {
  await client.connect();
  const { token } = await client.invoke('auth@1.0.0', 'signIn',
    [{ email: 'admin@example.com', password: process.env.TUTORIAL_PASSWORD }]);
  auth.setToken(token);
  const users = await client.invoke('users@1.0.0', 'list', []);
  console.log('Visible users:', users.length);
  await client.invoke('auth@1.0.0', 'signOut', []);
  try {
    await client.invoke('users@1.0.0', 'list', []);
    throw new Error('A revoked session was accepted');
  } catch (error) {
    if (error.code !== 'UNAUTHORIZED' && error.statusCode !== 401 && error.status !== 401) throw error;
    console.log('Revoked session refused');
  }
} finally {
  await client.disconnect();
  auth.destroy();
}
JS
```

## Apa yang berubah {#whats-new}

API bertanggung jawab atas penerbitan token. Titan memverifikasi setiap kredensial, me-resolve sesi basis data saat ini, dan memasok peran pemanggil ke Netron. Kebijakan yang sama berlaku untuk klien web pada langkah 4. Untuk beberapa backend yang bekerja sama, lihat [Autentikasi bersama](../omnitron/best-practices.md#shared-authentication-across-apps).

## Commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Pemecahan masalah {#troubleshooting}

| Hasil | Pemeriksaan |
| --- | --- |
| Startup menolak `JWT_SECRET` | Tetapkan secret di environment proses API. |
| Permintaan mengembalikan 401 | Periksa issuer, audience, masa kedaluwarsa bearer token, dan sesi yang masih aktif. |
| Sesi yang valid menerima 403 | Periksa kebijakan metode dan peran saat ini di PostgreSQL. |
| Authority mengembalikan 503 | Periksa koneksi basis data dan log. Coba ulangi permintaan setelah pemulihan. |
