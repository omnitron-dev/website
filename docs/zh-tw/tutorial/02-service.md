---
sidebar_position: 3
id: "zh-tw/tutorial/service"
slug: "/zh-tw/docs/tutorial/service"
title: "2. 搭配資料庫的服務"
description: "將 hello 服務替換為由 Postgres 支援的真實服務。"
locale: "zh-tw"
canonicalId: "tutorial/service"
canonicalSha256: "c07464c8dc15f4cb"
---

# 步驟 2 — 真實服務 {#step-2-a-real-service}

完成本步驟後：建立具備 `findById` / `create` / `list` 方法的 `UsersService`，並透過 `titan-database` 將資料持久化至 Postgres。

## 加入資料庫模組 {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.46 @omnitron-dev/cuid@0.4.46 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` 與 `LoggerModule` 無需額外安裝——它們已內建於您先前安裝的 `@omnitron-dev/titan` 中，只需從其 `./module/config` 與 `./module/logger` 子路徑匯入即可。子路徑並非獨立套件：執行 `pnpm add @omnitron-dev/titan/module/config` 會向套件登錄庫查詢該名稱的套件並導致失敗。

在本機啟動 Postgres：

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## 資料結構（Schema） {#schema}

`apps/api/src/db/schema.ts`：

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

## 資料庫遷移 {#migration}

`apps/api/migrations/001_users.sql`：

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

執行遷移：

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## 儲存庫（Repository） {#repository}

`apps/api/src/users/user.repo.ts`：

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

## 服務（Service） {#service}

`apps/api/src/users/users.service.ts`：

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

## 接線模組 {#wire-the-module}

`apps/api/src/app.module.ts`：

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

更新 `apps/api/src/main.ts`：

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

執行並測試：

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

這次來回呼叫透過 HTTP 傳輸層測試了資料庫操作。從 TypeScript 呼叫時，請使用具備型別的服務代理，如[快速入門](../getting-started/quickstart.md)所示。

## 變更內容 {#what-changed}

| 元件 | 功用 |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | 針對您的資料庫啟動 Kysely 執行個體 |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | 透過 DI 注入具型別的查詢建構器 |
| `UserRepo` | 資料庫存取層——儲存庫負責處理 SQL |
| `UsersService` | 商業邏輯層——服務負責組合儲存庫與橫切關注點 |
| `@Validate({ input: schema })` | 在執行方法前依據結構描述驗證第一個引數 |
| `Errors.notFound(...)` | 透過網路傳回具型別的 `NOT_FOUND`——用戶端會收到包含 `code: 'NOT_FOUND'` 的 `TitanError` |

將儲存庫與服務分離是標準做法——更容易測試，且職責更清楚。

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## 疑難排解 {#troubleshooting}

| 症狀 | 解決方式 |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres 尚未啟動；請執行 `docker start pg` |
| `password authentication failed` | `DATABASE_URL` 錯誤；請檢查環境變數 |
| `relation "users" does not exist` | 遷移尚未執行；請重新執行 psql 指令 |
| `Errors.notFound is not a function` | 匯入路徑應為：`import { Errors } from '@omnitron-dev/titan/errors';` |
