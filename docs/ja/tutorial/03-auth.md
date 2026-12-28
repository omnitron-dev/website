---
sidebar_position: 4
id: "ja/tutorial/auth"
slug: "/ja/docs/tutorial/auth"
title: "3. 認証"
description: "有効期間の短いアクセストークンを発行し、データベースセッションに紐づけて、Netron 呼び出しでロールを強制します。"
locale: "ja"
canonicalId: "tutorial/auth"
canonicalSha256: "05bdd792bc0665ff"
---

# ステップ 3 — サインインとリクエストの認可 {#step-3-sign-in-and-authorize-requests}

ユーザーは一度サインインし、以降のリクエストではベアラートークンを提示します。PostgreSQL がセッションと現在のロールを管理します。サインアウトすると、そのセッションが取り消され、以前に発行されたトークンを使用したリクエストも無効になります。

## 認証の追加 {#add-the-auth-module--redis}

ワークスペースルートから、API アプリケーションに検証モジュール、パスワードハッシャー、トークン発行モジュールをインストールします。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.42 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

この値は API プロセスの環境変数に保持してください。このチュートリアルの発行側と検証側では同じシークレットを使用します。新しいシークレットを生成すると、以前に署名されたトークンは無効になります。

## スキーマの追加 {#schema-additions}

チュートリアル用データベースに `apps/api/migrations/002_auth.sql` を適用します。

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

`apps/api/src/db/schema.ts` を拡張します。既存のユーザーは、パスワードが設定された後にサインインできるようになります。ステップ 2 で作成したリポジトリは、引き続き 4 つの公開カラムのみを返します。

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

## 認証サービス {#auth-service}

`apps/api/src/auth/settings.ts` で、起動時に署名設定を一度だけ読み込みます。

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

`apps/api/src/auth/auth.service.ts` で、15 分間有効なトークンを発行し、トークンを返す前にそのセッションを記録します。パスワードハッシュは API プロセス内に留まります。サーバーは、検証済みの呼び出しから取り消す対象のセッションを取得します。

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

## モジュールの組み込み {#wire-the-module}

ステップ 2 の `TitanDatabaseModule` の設定（`camelCase: true` を含む）はそのまま維持します。`AppModule` で、`imports` に `TitanAuthModule.forRoot(authSettings)` を、`providers` に `AuthService` を追加します。

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

`apps/api/src/auth/configure.ts` を追加します。共有セッションプリセットは、JWT を検証し、保護された各リクエストに対して `sessionAuthority` を呼び出します。1 回のクエリでセッションとユーザーの現在のロールをまとめて読み取ります。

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

`main.ts` で `configureAuth` をインポートし、`await app.start()` の前に `await configureAuth(app)` を呼び出します。ステップ 2 の HTTP トランスポート登録はそのまま維持してください。

## UsersService.list を管理者向けに制限する {#gate-usersservicelist-to-admins}

`UsersService` で、`findById` にはサインイン済みユーザーを、`list` と `create` には管理者ロールを必須にします。メソッド本体とバリデーションはステップ 2 のまま維持してください。

| メソッド | 公開範囲 |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` および `create` | `@Public({ auth: { roles: ['admin'] } })` |

## 管理者ユーザーのシード登録 {#seed-an-admin-user}

ローカルの例で使用するため、`TUTORIAL_PASSWORD` を非公開で設定します。これらのコマンドは `apps/api` から実行します。既存のメールアドレスに対するシード実行は失敗するため、既存アカウントの認証情報やロールが上書きされることはありません。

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

## 動作確認 {#verify}

`JWT_SECRET` を設定したシェルで `pnpm dev` を実行し、API を起動します。同じチュートリアル用パスワードを設定した 2 つ目のシェル（`apps/api` 内）から、サインイン、保護されたメソッドの呼び出し、およびトークンの取り消しを試します。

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

## 変更点 {#whats-new}

API がトークンの発行を担います。Titan は各認証情報を検証し、現在のデータベースセッションを解決して、呼び出し元のロールを Netron に渡します。ステップ 4 の Web クライアントにも同じポリシーが適用されます。連携する複数のバックエンドについては、[共有認証](../omnitron/best-practices.md#shared-authentication-across-apps)を参照してください。

## コミット {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## トラブルシューティング {#troubleshooting}

| 結果 | 確認事項 |
| --- | --- |
| 起動時に `JWT_SECRET` が拒否される | API プロセスの環境変数にシークレットを設定してください。 |
| リクエストが 401 を返す | ベアラートークンの発行者（issuer）、対象者（audience）、有効期限、および有効なセッションを確認してください。 |
| 有効なセッションで 403 が返される | メソッドのポリシーと PostgreSQL 内の現在のロールを確認してください。 |
| オーソリティが 503 を返す | データベース接続とログを確認してください。復旧後にリクエストを再試行してください。 |
