---
sidebar_position: 4
id: "zh-tw/tutorial/auth"
slug: "/zh-tw/docs/tutorial/auth"
title: "3. 驗證"
description: "核發短期存取權杖、將其繫結至資料庫工作階段，並在 Netron 呼叫上強制執行角色權限。"
locale: "zh-tw"
canonicalId: "tutorial/auth"
canonicalSha256: "ef174885f7d2c830"
---

# 步驟 3 — 登入並授權請求 {#step-3-sign-in-and-authorize-requests}

使用者登入一次後，即可在後續請求中提供 Bearer 權杖。PostgreSQL 會掌管工作階段與目前的角色。登出時會撤銷該工作階段，包含使用先前核發權杖發出的請求。

## 加入驗證機制 {#add-the-auth-module--redis}

在工作區根目錄中，於 API 應用程式安裝驗證器、密碼雜湊器與權杖核發器。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.49 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

請將此值保存在 API 程序的環境變數中。本教學中的核發器與驗證器使用相同的密鑰。產生新密鑰會使先前簽署的權杖失效。

## 新增結構描述 {#schema-additions}

將 `apps/api/migrations/002_auth.sql` 套用至教學資料庫。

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

擴充 `apps/api/src/db/schema.ts`。現有使用者在設定密碼後即可登入。步驟 2 中的儲存庫仍只會回傳原有的四個公開欄位。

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

## 驗證服務 {#auth-service}

在 `apps/api/src/auth/settings.ts` 中，於啟動時讀取一次簽署組態。

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

在 `apps/api/src/auth/auth.service.ts` 中，核發有效期為 15 分鐘的權杖，並在回傳前記錄其工作階段。密碼雜湊值會保留在 API 程序內。伺服器會從經過驗證的呼叫中取得要撤銷的工作階段。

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

## 連接模組 {#wire-the-module}

保留步驟 2 的 `TitanDatabaseModule` 組態（包含 `camelCase: true`）。在 `AppModule` 中，將 `TitanAuthModule.forRoot(authSettings)` 加入 `imports`，並將 `AuthService` 加入 `providers`。

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

新增 `apps/api/src/auth/configure.ts`。共用工作階段預設（shared-session preset）會驗證 JWT，並針對每個受保護的請求呼叫 `sessionAuthority`。單一查詢即可同時讀取工作階段與使用者目前的角色。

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

在 `main.ts` 中匯入 `configureAuth`，並在 `await app.start()` 之前呼叫 `await configureAuth(app)`。保留步驟 2 的 HTTP 傳輸註冊設定。

## 限制僅限管理員存取 UsersService.list {#gate-usersservicelist-to-admins}

在 `UsersService` 中，要求 `findById` 必須為已登入使用者，而 `list` 與 `create` 則須具備 admin 角色。保留步驟 2 的方法主體與驗證邏輯。

| 方法 | 公開設定 |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` 與 `create` | `@Public({ auth: { roles: ['admin'] } })` |

## 建立管理員種子資料 {#seed-an-admin-user}

為本機範例私密設定 `TUTORIAL_PASSWORD`。這些指令會在 `apps/api` 目錄中執行。針對現有電子郵件建立種子資料將會失敗，因此範例不會覆寫現有帳號的憑證或角色。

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

## 驗證 {#verify}

在已設定 `JWT_SECRET` 的終端機中使用 `pnpm dev` 啟動 API。在 `apps/api` 目錄下開啟第二個終端機並設定相同的教學密碼，依序測試登入、受保護的方法以及權杖撤銷。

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

## 變更內容 {#whats-new}

API 負責權杖的核發。Titan 會驗證每份憑證、解析目前的資料庫工作階段，並向 Netron 提供呼叫端的使用者角色。相同的原則也適用於步驟 4 的 Web 用戶端。若需了解多個協作後端的架構，請參閱[共用驗證機制](../omnitron/best-practices.md#shared-authentication-across-apps)。

## 提交變更 {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## 疑難排解 {#troubleshooting}

| 結果 | 檢查項目 |
| --- | --- |
| 啟動時拒絕 `JWT_SECRET` | 請在 API 程序的環境變數中設定該密鑰。 |
| 請求回傳 401 | 請檢查 Bearer 權杖的核發者（issuer）、受眾（audience）、到期時間以及作用中的工作階段。 |
| 有效的工作階段收到 403 | 請檢查方法原則以及 PostgreSQL 中目前的角色設定。 |
| 驗證機構（authority）回傳 503 | 請檢查資料庫連線與日誌，並在恢復後重試請求。 |
