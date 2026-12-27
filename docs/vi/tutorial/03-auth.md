---
sidebar_position: 4
id: "vi/tutorial/auth"
slug: "/vi/docs/tutorial/auth"
title: "3. Xác thực"
description: "Cấp access token ngắn hạn, gắn với phiên làm việc trong cơ sở dữ liệu và áp dụng phân quyền theo vai trò trên các lời gọi Netron."
locale: "vi"
canonicalId: "tutorial/auth"
canonicalSha256: "08ebf6f0264dbdae"
---

# Bước 3 — Đăng nhập và phân quyền yêu cầu {#step-3-sign-in-and-authorize-requests}

Người dùng đăng nhập một lần và gửi kèm bearer token trong các yêu cầu tiếp theo. PostgreSQL quản lý phiên làm việc và các vai trò hiện tại. Việc đăng xuất sẽ thu hồi phiên đó, bao gồm cả các yêu cầu sử dụng token đã được cấp trước đó.

## Thêm xác thực {#add-the-auth-module--redis}

Từ thư mục gốc của workspace, cài đặt bộ xác minh, bộ băm mật khẩu và bộ cấp token vào ứng dụng API.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/titan-auth@0.4.41 argon2 jose
export JWT_SECRET="$(openssl rand -hex 32)"
```

Giữ giá trị này trong biến môi trường của tiến trình API. Bộ cấp token và bộ xác minh trong hướng dẫn này sử dụng cùng một secret. Việc tạo secret mới sẽ làm mất hiệu lực của các token đã ký trước đó.

## Bổ sung schema {#schema-additions}

Áp dụng `apps/api/migrations/002_auth.sql` vào cơ sở dữ liệu của bài hướng dẫn.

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

Mở rộng `apps/api/src/db/schema.ts`. Các người dùng hiện có thể đăng nhập sau khi đã thiết lập mật khẩu. Repository từ bước 2 vẫn tiếp tục chỉ trả về bốn cột công khai của nó.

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

## Dịch vụ xác thực {#auth-service}

Trong `apps/api/src/auth/settings.ts`, đọc cấu hình ký token một lần khi khởi động.

```typescript
const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET requires at least 32 bytes');
export const authSettings = { algorithm: 'HS256', jwtSecret: secret, issuer: 'my-platform', audience: 'my-platform' } as const;
```

Trong `apps/api/src/auth/auth.service.ts`, cấp token có thời hạn 15 phút và ghi nhận phiên làm việc trước khi trả về. Giá trị băm mật khẩu chỉ nằm trong tiến trình API. Máy chủ lấy thông tin phiên cần thu hồi từ lời gọi đã được xác minh.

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

## Kết nối module {#wire-the-module}

Giữ nguyên cấu hình `TitanDatabaseModule` từ bước 2, bao gồm `camelCase: true`. Trong `AppModule`, thêm `TitanAuthModule.forRoot(authSettings)` vào `imports` và `AuthService` vào `providers`.

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { AuthService } from './auth/auth.service.js';
import { authSettings } from './auth/settings.js';
```

Thêm `apps/api/src/auth/configure.ts`. Cấu hình preset shared-session xác minh JWT và gọi `sessionAuthority` cho mỗi yêu cầu được bảo vệ. Một truy vấn duy nhất sẽ đọc đồng thời phiên làm việc và các vai trò hiện tại của người dùng.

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

Trong `main.ts`, import `configureAuth` và gọi `await configureAuth(app)` trước `await app.start()`. Giữ nguyên phần đăng ký HTTP transport từ bước 2.

## Giới hạn UsersService.list cho quản trị viên {#gate-usersservicelist-to-admins}

Trong `UsersService`, yêu cầu người dùng đã đăng nhập đối với `findById` và vai trò admin đối với `list` và `create`. Giữ nguyên phần thân phương thức và logic kiểm tra hợp lệ từ bước 2.

| Phương thức | Quyền truy cập |
| --- | --- |
| `findById` | `@Public({ auth: true })` |
| `list` và `create` | `@Public({ auth: { roles: ['admin'] } })` |

## Tạo dữ liệu mẫu người dùng quản trị {#seed-an-admin-user}

Thiết lập `TUTORIAL_PASSWORD` cục bộ cho ví dụ chạy trên máy. Các lệnh này chạy từ `apps/api`. Việc khởi tạo dữ liệu mẫu với một email đã tồn tại sẽ thất bại, do đó ví dụ này không thể ghi đè thông tin xác thực hoặc vai trò của tài khoản hiện có.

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

## Kiểm tra {#verify}

Khởi động API bằng `pnpm dev` trong shell đã thiết lập `JWT_SECRET`. Từ một shell thứ hai trong `apps/api` với cùng mật khẩu hướng dẫn, kiểm thử quá trình đăng nhập, phương thức được bảo vệ và việc thu hồi phiên.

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

## Những gì đã thay đổi {#whats-new}

API đảm nhiệm việc cấp token. Titan xác minh từng thông tin xác thực, truy xuất phiên làm việc hiện tại trong cơ sở dữ liệu và cung cấp các vai trò của người gọi cho Netron. Chính sách tương tự cũng áp dụng cho web client ở bước 4. Đối với nhiều backend phối hợp với nhau, hãy xem [Xác thực dùng chung](../omnitron/best-practices.md#shared-authentication-across-apps).

## Commit {#commit}

```bash
git add .
git commit -m "Add session authentication to the tutorial API"
```

## Xử lý sự cố {#troubleshooting}

| Kết quả | Kiểm tra |
| --- | --- |
| Quá trình khởi động từ chối `JWT_SECRET` | Thiết lập secret trong biến môi trường của tiến trình API. |
| Yêu cầu trả về mã 401 | Kiểm tra issuer, audience, thời hạn của bearer token và phiên làm việc đang hoạt động. |
| Phiên hợp lệ nhận về mã 403 | Kiểm tra chính sách của phương thức và các vai trò hiện tại trong PostgreSQL. |
| Bộ xác thực trả về mã 503 | Kiểm tra kết nối cơ sở dữ liệu và nhật ký (log). Thử lại yêu cầu sau khi khôi phục. |
