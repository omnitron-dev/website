---
sidebar_position: 4
id: "ko/tutorial/auth"
slug: "/ko/docs/tutorial/auth"
title: "3. 인증"
description: "수명이 짧은 액세스 토큰을 발급하고, 데이터베이스 세션에 바인딩하며, Netron 호출에 역할을 적용합니다."
locale: "ko"
canonicalId: "tutorial/auth"
canonicalSha256: "2be793c87fc9f57d"
---

# 3단계 — 로그인 및 요청 권한 부여 {#step-3-sign-in-and-authorize-requests}

사용자는 한 번 로그인한 뒤 이후 요청에서 bearer 토큰을 제시합니다. PostgreSQL이 세션과 현재 역할을 소유합니다. 로그아웃하면 이전에 발급된 토큰으로 보낸 요청을 포함해 해당 세션이 해지됩니다.

## 인증 추가 {#add-the-auth-module--redis}

워크스페이스 루트에서 API 애플리케이션에 검증기, 비밀번호 해셔, 토큰 발급기를 설치합니다.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.46 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

이 값을 API 프로세스의 환경에 유지합니다. 이 튜토리얼의 발급기와 검증기는 동일한 시크릿을 사용합니다. 새 시크릿을 생성하면 이전에 서명된 토큰은 무효화됩니다.

## 스키마 추가 {#schema-additions}

튜토리얼 데이터베이스에 `apps/api/migrations/002_auth.sql`을 적용합니다.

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

`apps/api/src/db/schema.ts`를 확장합니다. 기존 사용자는 비밀번호를 설정한 후 로그인할 수 있습니다. 2단계의 리포지토리는 계속해서 네 개의 공개 컬럼만 반환합니다.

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

## 인증 서비스 {#auth-service}

`apps/api/src/auth/settings.ts`에서 시작 시 서명 구성을 한 번 읽습니다.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

`apps/api/src/auth/auth.service.ts`에서 15분 유효한 토큰을 발급하고 반환하기 전에 세션을 기록합니다. 비밀번호 해시는 API 프로세스 내부에만 유지됩니다. 서버는 검증된 호출로부터 해지할 세션을 가져옵니다.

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

## 모듈 연결 {#wire-the-module}

2단계의 `TitanDatabaseModule` 구성을 `camelCase: true`를 포함해 그대로 유지합니다. `AppModule`에서 `imports`에 `TitanAuthModule.forRoot(authSettings)`를, `providers`에 `AuthService`를 추가합니다.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

`apps/api/src/auth/configure.ts`를 추가합니다. 공유 세션 프리셋은 JWT를 검증하고 보호된 각 요청마다 `sessionAuthority`를 호출합니다. 하나의 쿼리가 세션과 사용자의 현재 역할을 함께 읽습니다.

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

`main.ts`에서 `configureAuth`를 임포트하고 `await app.start()` 전에 `await configureAuth(app)`를 호출합니다. 2단계의 HTTP 전송 등록은 그대로 유지합니다.

## UsersService.list를 관리자로 제한 {#gate-usersservicelist-to-admins}

`UsersService`에서 `findById`에는 로그인한 사용자를, `list`와 `create`에는 관리자 역할을 요구하도록 설정합니다. 2단계의 메서드 본문과 유효성 검사는 그대로 유지합니다.

| 메서드 | 노출 설정 |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` 및 `create` | `@Public({ auth: { roles: ['admin'] } })` |

## 관리자 사용자 시딩 {#seed-an-admin-user}

로컬 예제를 위해 `TUTORIAL_PASSWORD`를 비공개로 설정합니다. 이 명령들은 `apps/api`에서 실행됩니다. 이미 존재하는 이메일을 시딩하면 실패하므로, 이 예제가 기존 계정의 자격 증명이나 역할을 덮어쓸 수 없습니다.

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

## 확인 {#verify}

`JWT_SECRET`이 설정된 셸에서 `pnpm dev`로 API를 시작합니다. 동일한 튜토리얼 비밀번호가 설정된 `apps/api`의 두 번째 셸에서 로그인, 보호된 메서드, 세션 해지를 테스트합니다.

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

## 변경 사항 {#whats-new}

API가 토큰 발급을 소유합니다. Titan은 각 자격 증명을 검증하고, 현재 데이터베이스 세션을 확인하며, 호출자의 역할을 Netron에 제공합니다. 동일한 정책이 4단계의 웹 클라이언트에도 적용됩니다. 여러 백엔드가 협력하는 경우에 대해서는 [공유 인증](../omnitron/best-practices.md#shared-authentication-across-apps)을 참고하세요.

## 커밋 {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## 문제 해결 {#troubleshooting}

| 결과 | 확인 사항 |
| --- | --- |
| 시작 시 `JWT_SECRET`이 거부됨 | API 프로세스 환경에 시크릿을 설정하세요. |
| 요청이 401을 반환함 | bearer 토큰의 발급자(issuer), 대상(audience), 만료 시간 및 활성 세션을 확인하세요. |
| 유효한 세션이 403을 받음 | PostgreSQL에서 메서드 정책과 현재 역할을 확인하세요. |
| 권한 검증기가 503을 반환함 | 데이터베이스 연결과 로그를 확인하세요. 복구 후 요청을 다시 시도하세요. |
