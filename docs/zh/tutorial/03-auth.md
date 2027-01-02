---
sidebar_position: 4
id: "zh/tutorial/auth"
slug: "/zh/docs/tutorial/auth"
title: "3. 身份认证"
description: "签发短期访问令牌，将其绑定到数据库会话，并在 Netron 调用中强制执行角色权限。"
locale: "zh"
canonicalId: "tutorial/auth"
canonicalSha256: "ef174885f7d2c830"
---

# 第 3 步 — 登录与请求授权 {#step-3-sign-in-and-authorize-requests}

用户只需登录一次，并在后续请求中提供承载令牌（Bearer Token）。PostgreSQL 负责维护会话和当前角色。退出登录会吊销该会话，包括使用先前签发的令牌发起的请求。

## 添加身份认证 {#add-the-auth-module--redis}

在工作区根目录下，为 API 应用安装验证器、密码哈希工具和令牌签发器。

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.49 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

将此值保留在 API 进程的环境变量中。本教程中的签发器和验证器使用相同的密钥。生成新密钥将使先前签名的令牌失效。

## 数据库模式扩展 {#schema-additions}

将 `apps/api/migrations/002_auth.sql` 应用到教程数据库。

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

扩展 `apps/api/src/db/schema.ts`。现有用户在设置密码后即可登录。第 2 步中的仓储（Repository）仍只返回其四个公开列。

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

## 认证服务 {#auth-service}

在 `apps/api/src/auth/settings.ts` 中，在启动时读取一次签名配置。

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

在 `apps/api/src/auth/auth.service.ts` 中，签发一个有效期为 15 分钟的令牌，并在返回前记录其会话。密码哈希保留在 API 进程中。服务端会从已验证的调用上下文中获取要吊销的会话。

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

## 装配模块 {#wire-the-module}

保留第 2 步中的 `TitanDatabaseModule` 配置，包括 `camelCase: true`。在 `AppModule` 中，将 `TitanAuthModule.forRoot(authSettings)` 添加到 `imports`，并将 `AuthService` 添加到 `providers`。

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

添加 `apps/api/src/auth/configure.ts`。共享会话预设会验证 JWT，并为每个受保护的请求调用 `sessionAuthority`。单次查询即可同时读取会话和用户的当前角色。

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

在 `main.ts` 中，导入 `configureAuth`，并在 `await app.start()` 之前调用 `await configureAuth(app)`。保留第 2 步中的 HTTP 传输层注册。

## 将 UsersService.list 限制为仅管理员可访问 {#gate-usersservicelist-to-admins}

在 `UsersService` 中，要求 `findById` 仅限已登录用户调用，而 `list` 和 `create` 需要 admin 角色。保留第 2 步中的方法体和参数校验。

| 方法 | 暴露策略 |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` 和 `create` | `@Public({ auth: { roles: ['admin'] } })` |

## 初始化管理员用户 {#seed-an-admin-user}

为本地示例私密设置 `TUTORIAL_PASSWORD`。以下命令在 `apps/api` 目录下运行。为已存在的邮箱填充种子数据会失败，因此该示例不会覆盖现有账户的凭据或角色。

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

## 验证 {#verify}

在已设置 `JWT_SECRET` 的终端中运行 `pnpm dev` 启动 API。在第二个终端中进入 `apps/api` 目录并使用相同的教程密码，依次测试登录、受保护的方法以及会话吊销。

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

## 变更内容 {#whats-new}

API 负责签发令牌。Titan 负责验证每个凭据、解析当前数据库会话，并向 Netron 提供调用方的角色。第 4 步中的 Web 客户端也适用相同的策略。对于多个协同工作的后端服务，请参阅[共享认证](../omnitron/best-practices.md#shared-authentication-across-apps)。

## 提交变更 {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## 故障排查 {#troubleshooting}

| 结果 | 检查项 |
| --- | --- |
| 启动时拒绝 `JWT_SECRET` | 请在 API 进程环境变量中设置该密钥。 |
| 请求返回 401 | 检查承载令牌的签发方（issuer）、受众（audience）、过期时间以及活跃会话状态。 |
| 有效会话收到 403 | 检查方法权限策略以及 PostgreSQL 中的当前角色。 |
| 认证中心返回 503 | 检查数据库连接和日志。恢复后重试请求。 |
