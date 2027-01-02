---
sidebar_position: 4
id: "tr/tutorial/auth"
slug: "/tr/docs/tutorial/auth"
title: "3. Kimlik Doğrulama"
description: "Kısa ömürlü bir erişim token'ı üretin, bir veritabanı oturumuna bağlayın ve Netron çağrılarında rolleri zorunlu kılın."
locale: "tr"
canonicalId: "tutorial/auth"
canonicalSha256: "ef174885f7d2c830"
---

# Adım 3 — Oturum açma ve istekleri yetkilendirme {#step-3-sign-in-and-authorize-requests}

Kullanıcı bir kez oturum açar ve sonraki isteklerde bir bearer token sunar. Oturumun ve güncel rollerin sahibi PostgreSQL'dir. Oturumu kapatmak, daha önce verilmiş bir token ile yapılan istekler de dahil olmak üzere o oturumu iptal eder.

## Kimlik doğrulama ekleyin {#add-the-auth-module--redis}

Çalışma alanı kök dizininden, doğrulayıcıyı, parola hash aracını ve token üreticisini API uygulamasına kurun.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.49 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Bu değeri API sürecinin ortam değişkenlerinde tutun. Bu öğreticideki üretici ve doğrulayıcı aynı gizli anahtarı (secret) kullanır. Yeni bir gizli anahtar üretmek, daha önce imzalanmış token'ları geçersiz kılar.

## Şema eklemeleri {#schema-additions}

`apps/api/migrations/002_auth.sql` dosyasını öğretici veritabanına uygulayın.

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

`apps/api/src/db/schema.ts` dosyasını genişletin. Parola belirlendikten sonra mevcut kullanıcılar oturum açabilir. 2. adımdaki repository yalnızca dört genel sütununu döndürmeye devam eder.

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

## Kimlik doğrulama servisi {#auth-service}

`apps/api/src/auth/settings.ts` içinde imzalama yapılandırmasını başlangıçta bir kez okuyun.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

`apps/api/src/auth/auth.service.ts` içinde 15 dakikalık bir token üretin ve döndürmeden önce oturumunu kaydedin. Parola hash'i API sürecinde kalır. Sunucu, iptal edilecek oturumu doğrulanmış çağrıdan alır.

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

## Modülü bağlayın {#wire-the-module}

2. adımdaki `TitanDatabaseModule` yapılandırmasını, `camelCase: true` dahil olmak üzere koruyun. `AppModule` içinde `imports` dizisine `TitanAuthModule.forRoot(authSettings)` ve `providers` dizisine `AuthService` ekleyin.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

`apps/api/src/auth/configure.ts` dosyasını ekleyin. Paylaşılan oturum (shared-session) ön ayarı her korumalı istek için JWT'yi doğrular ve `sessionAuthority`'yi çağırır. Tek bir sorgu, oturumu ve kullanıcının güncel rollerini birlikte okur.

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

`main.ts` içinde `configureAuth` işlevini içe aktarın ve `await app.start()` öncesinde `await configureAuth(app)` çağrısını yapın. 2. adımdaki HTTP aktarım (transport) kaydını koruyun.

## UsersService.list yöntemini yöneticilerle sınırlandırın {#gate-usersservicelist-to-admins}

`UsersService` içinde `findById` için oturum açmış bir kullanıcı, `list` ve `create` için ise yönetici (admin) rolünü zorunlu kılın. 2. adımdaki yöntem gövdelerini ve doğrulamayı koruyun.

| Yöntem | Erişim |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` ve `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Bir yönetici kullanıcı oluşturun (seed) {#seed-an-admin-user}

Yerel örnek için `TUTORIAL_PASSWORD` değişkenini gizli olarak ayarlayın. Bu komutlar `apps/api` dizininden çalıştırılır. Mevcut bir e-postayı yeniden eklemek (seed) başarısız olur; böylece örnek, mevcut bir hesabın kimlik bilgilerinin veya rollerinin üzerine yazamaz.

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

## Doğrulayın {#verify}

API'yi `JWT_SECRET` ayarlı kabukta `pnpm dev` ile başlatın. `apps/api` dizinindeki aynı öğretici parolaya sahip ikinci bir kabuktan oturum açmayı, korumalı yöntemi ve oturum iptalini test edin.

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

## Neler değişti {#whats-new}

Token üretiminin sahibi API'dir. Titan her kimlik bilgisini doğrular, güncel veritabanı oturumunu çözümler ve çağırıcının rollerini Netron'a iletir. Aynı politika 4. adımdaki web istemcisi için de geçerlidir. Birlikte çalışan birden fazla arka uç için [Paylaşılan kimlik doğrulama](../omnitron/best-practices.md#shared-authentication-across-apps) bölümüne bakın.

## Değişiklikleri commit edin {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Sorun giderme {#troubleshooting}

| Sonuç | Kontrol edilecekler |
| --- | --- |
| Başlangıç `JWT_SECRET` değerini reddediyor | Gizli anahtarı API sürecinin ortam değişkenlerinde ayarlayın. |
| İstek 401 döndürüyor | Bearer token'ın issuer, audience, geçerlilik süresi ve etkin oturum bilgilerini kontrol edin. |
| Geçerli bir oturum 403 alıyor | Yöntem politikasını ve PostgreSQL'deki güncel rolleri kontrol edin. |
| Authority 503 döndürüyor | Veritabanı bağlantısını ve günlükleri (log) kontrol edin. Kurtarma sonrası isteği yeniden deneyin. |
