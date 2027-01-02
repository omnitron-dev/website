---
sidebar_position: 3
id: "zh-tw/tutorial/service"
slug: "/zh-tw/docs/tutorial/service"
title: "2. 具備資料庫的服務"
description: "將 hello 服務替換為以 Postgres 作為後端的真實服務。"
locale: "zh-tw"
canonicalId: "tutorial/service"
canonicalSha256: "434e63d18f9689f9"
---

# 步驟 2 — 真實的服務 {#step-2-a-real-service}

完成後，您將擁有一個具備 `findById` / `create` / `list` 方法的 `UsersService`，並透過 `titan-database` 將資料持久化儲存至 Postgres。

## 加入資料庫模組 {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.51 @omnitron-dev/cuid@0.4.51 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` 與 `LoggerModule` 不需要額外安裝——它們已內建於您已經安裝的 `@omnitron-dev/titan` 中，可從其 `./module/config` 與 `./module/logger` 子路徑匯入。子路徑並不是獨立套件：執行 `pnpm add @omnitron-dev/titan/module/config` 會向套件庫查詢該名稱的套件並導致失敗。

在本機啟動 Postgres：

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## 資料表結構 {#schema}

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

## 儲存庫 {#repository}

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

## 服務 {#service}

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

## 串接模組 {#wire-the-module}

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

此來回請求會透過 HTTP 傳輸測試資料庫操作。從 TypeScript 呼叫時，請比照[快速入門](../getting-started/quickstart.md)使用具型別的服務代理（service proxy）。

## 變更內容 {#what-changed}

| 項目 | 用途 |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | 針對您的資料庫初始化 Kysely 實例 |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | 透過 DI 注入具型別的查詢建構器 |
| `UserRepo` | 資料庫存取層——由 repo 負責處理 SQL |
| `UsersService` | 商業邏輯層——由 service 組合 repo 與跨領域關注點 |
| `@Validate({ input: schema })` | 附加方法驗證中繼資料（搭配 `ValidationMiddleware` 包裝時強制執行；若需自動進行 Netron 輸入驗證，請在 `@Service` 上方使用類別層級的 `@Contract`） |
| `Errors.notFound(...)` | 拋出帶有數值 `code: ErrorCode.NOT_FOUND`（`404`）的 `TitanError`；透過 HTTP `createClient` 呼叫時，呼叫端會收到 `status: 404` 且 `code: '404'` 的 `HttpRefusalError` |

Repo 與 Service 分離是標準模式——更易於測試，且職責劃分更明確。

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## 疑難排解 {#troubleshooting}

| 狀況 | 解決方式 |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres 尚未執行；請執行 `docker start pg` |
| `password authentication failed` | `DATABASE_URL` 不正確；請檢查環境變數 |
| `relation "users" does not exist` | 遷移尚未執行；請重新執行 psql 指令 |
| `Errors.notFound is not a function` | 匯入路徑錯誤：應為 `import { Errors } from '@omnitron-dev/titan/errors';` |
