---
sidebar_position: 3
id: "vi/tutorial/service"
slug: "/vi/docs/tutorial/service"
title: "2. Service kết nối cơ sở dữ liệu"
description: "Thay thế service xin chào bằng một service thực tế dùng Postgres."
locale: "vi"
canonicalId: "tutorial/service"
canonicalSha256: "434e63d18f9689f9"
---

# Bước 2 — Một service thực tế {#step-2-a-real-service}

Kết quả đạt được: một `UsersService` với các phương thức `findById` / `create` / `list`, lưu trữ dữ liệu vào Postgres thông qua `titan-database`.

## Thêm module cơ sở dữ liệu {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.51 @omnitron-dev/cuid@0.4.51 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` và `LoggerModule` không cần cài đặt riêng — chúng được tích hợp sẵn bên trong `@omnitron-dev/titan` mà bạn đã cài đặt, và được import từ các đường dẫn con `./module/config` và `./module/logger`. Đường dẫn con (subpath) không phải là một gói riêng: lệnh `pnpm add @omnitron-dev/titan/module/config` sẽ hỏi registry một gói có tên như vậy và sẽ thất bại.

Khởi chạy Postgres cục bộ:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Lược đồ (Schema) {#schema}

`apps/api/src/db/schema.ts`:

```typescript
import type { Generated } from 'kysely';

export interface UsersTable {
  id:        Generated<string>;
  email:     string;
  name:      string;
  createdAt: Generated<Date>;
}

export interface Database {
  users: UsersTable;
}
```

## Migration {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Chạy tệp migration:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repository {#repository}

`apps/api/src/users/user.repo.ts`:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import type { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@omnitron-dev/titan-database';
import { cuid } from '@omnitron-dev/cuid';
import type { Database } from '../db/schema.js';

export interface User {
  id:        string;
  email:     string;
  name:      string;
  createdAt: Date;
}

const publicUserColumns = ['id', 'email', 'name', 'createdAt'] as const;

@Injectable()
export class UserRepo {
  constructor(@Inject(DATABASE_CONNECTION) private db: Kysely<Database>) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.db.selectFrom('users')
      .select(publicUserColumns)
      .where('id', '=', id)
      .executeTakeFirst();
    return row ?? null;
  }

  async create(input: { email: string; name: string }): Promise<User> {
    return await this.db.insertInto('users')
      .values({ id: cuid(), ...input })
      .returning(publicUserColumns)
      .executeTakeFirstOrThrow();
  }

  async list(): Promise<User[]> {
    return await this.db.selectFrom('users')
      .select(publicUserColumns)
      .orderBy('createdAt', 'desc')
      .limit(100)
      .execute();
  }
}
```

## Service {#service}

`apps/api/src/users/users.service.ts`:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { Errors } from '@omnitron-dev/titan/errors';
import { z } from 'zod';
import { UserRepo, type User } from './user.repo.js';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});
type CreateUser = z.infer<typeof CreateUserSchema>;

@Service('users@1.0.0')
export class UsersService {
  constructor(@Inject(UserRepo) private readonly repo: UserRepo) {}

  @Public()
  async findById(id: string): Promise<User> {
    const user = await this.repo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser): Promise<User> {
    return this.repo.create(input);
  }

  @Public()
  async list(): Promise<User[]> {
    return this.repo.list();
  }
}
```

## Kết nối module {#wire-the-module}

`apps/api/src/app.module.ts`:

```typescript
import { Module } from '@omnitron-dev/titan';
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { UserRepo }     from './users/user.repo.js';
import { UsersService } from './users/users.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      sources: [{ type: 'env', prefix: 'API_' }],
    }),
    TitanDatabaseModule.forRoot({
      camelCase: true, // created_at in SQL ↔ createdAt in TypeScript
      // `connection` is the whole connection, not just its URL — dialect and
      // DSN travel together, which is what lets `connections: { … }` name
      // several of them.
      connection: {
        dialect: 'postgres',
        connection: process.env['DATABASE_URL'] ?? 'postgres://postgres:dev@localhost:5432/platform',
      },
    }),
  ],
  providers: [UserRepo, UsersService],
})
export class AppModule {}
```

Cập nhật `apps/api/src/main.ts`:

```typescript
import { Application } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { AppModule }   from './app.module.js';

const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { host: process.env.API_HOST ?? '127.0.0.1', port: 3001 },
});
await app.start();
console.log('api ready');

// Application owns signal handling and shutdown.
```

Chạy và kiểm thử:

```bash
pnpm dev
```

```bash
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const c = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await c.connect();

  // Create:
  const u = await c.invoke('users@1.0.0', 'create', [{ email: 'alice@example.com', name: 'Alice' }]);
  console.log('created:', u);

  // Fetch:
  const fetched = await c.invoke('users@1.0.0', 'findById', [u.id]);
  console.log('found:', fetched);

  // List:
  const all = await c.invoke('users@1.0.0', 'list', []);
  console.log('all:', all);
} finally {
  await c.disconnect();
}
JS
```

Vòng lặp gọi kiểm thử này thực thi trực tiếp tới cơ sở dữ liệu thông qua giao vận HTTP. Hãy sử dụng service proxy có định kiểu (typed), như trong [hướng dẫn bắt đầu nhanh](../getting-started/quickstart.md), khi gọi từ TypeScript.

## Những gì đã thay đổi {#what-changed}

| Thành phần | Chức năng |
| ---------- | --------- |
| `TitanDatabaseModule.forRoot({...})` | Khởi tạo một instance Kysely kết nối tới DB của bạn |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Tiêm (DI) query builder có định kiểu |
| `UserRepo` | Tầng truy cập cơ sở dữ liệu — các repo xử lý câu lệnh SQL |
| `UsersService` | Tầng nghiệp vụ — các service kết hợp repo cùng các tác vụ xuyên suốt (cross-cutting concerns) |
| `@Validate({ input: schema })` | Gắn metadata kiểm tra hợp lệ cho phương thức (được thực thi khi bọc với `ValidationMiddleware`; dùng `@Contract` ở cấp lớp phía trên `@Service` để Netron tự động kiểm tra đầu vào) |
| `Errors.notFound(...)` | Ném ra một `TitanError` với mã số `code: ErrorCode.NOT_FOUND` (`404`); qua giao vận HTTP `createClient`, phía gọi sẽ nhận được `HttpRefusalError` với `status: 404` và `code: '404'` |

Tách biệt repo và service là mô hình chuẩn mực — dễ kiểm thử hơn và phân tách trách nhiệm rõ ràng hơn.

## Commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Khắc phục sự cố {#troubleshooting}

| Triệu chứng | Cách khắc phục |
| ----------- | -------------- |
| `ECONNREFUSED 5432` | Postgres chưa chạy; chạy `docker start pg` |
| `password authentication failed` | Sai `DATABASE_URL`; kiểm tra lại biến môi trường |
| `relation "users" does not exist` | Migration chưa chạy; chạy lại lệnh psql ở trên |
| `Errors.notFound is not a function` | Sai đường dẫn import: `import { Errors } from '@omnitron-dev/titan/errors';` |
