---
sidebar_position: 3
id: "zh/tutorial/service"
slug: "/zh/docs/tutorial/service"
title: "2. 带数据库的服务"
description: "将问候服务替换为基于 Postgres 的真实服务。"
locale: "zh"
canonicalId: "tutorial/service"
canonicalSha256: "7bf37db43fd20d17"
---

# 第 2 步 — 编写真实服务 {#step-2-a-real-service}

完成本步后：您将拥有一个包含 `findById` / `create` / `list` 方法的 `UsersService`，并通过 `titan-database` 将数据持久化到 Postgres。

## 添加数据库模块 {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.43 @omnitron-dev/cuid@0.4.43 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` 和 `LoggerModule` 无需单独安装——它们已内置在您安装的 `@omnitron-dev/titan` 中，直接通过其 `./module/config` 和 `./module/logger` 子路径导入即可。子路径并非独立包：执行 `pnpm add @omnitron-dev/titan/module/config` 会向 registry 请求该名称的包并导致失败。

在本地启动 Postgres：

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## 数据表结构 {#schema}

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

## 数据库迁移 {#migration}

`apps/api/migrations/001_users.sql`：

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

执行迁移：

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## 仓储层 {#repository}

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

## 服务层 {#service}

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

## 装配模块 {#wire-the-module}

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

运行并测试：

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

此次往返调用通过 HTTP 传输层对数据库进行了完整测试。在 TypeScript 中调用时，请参照[快速入门](../getting-started/quickstart.md)使用强类型服务代理。

## 变更说明 {#what-changed}

| 组件 | 作用 |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | 针对您的数据库初始化一个 Kysely 实例 |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | 通过 DI 注入强类型查询构建器 |
| `UserRepo` | 数据库访问层——仓储负责处理 SQL |
| `UsersService` | 业务逻辑层——服务负责编排仓储与横切关注点 |
| `@Validate({ input: schema })` | 在执行方法前根据 schema 校验第一个参数 |
| `Errors.notFound(...)` | 通过网络返回强类型的 `NOT_FOUND` 错误——客户端将收到带有 `code: 'NOT_FOUND'` 的 `TitanError` |

仓储层与服务层分离是标准实践模式——更易于测试，职责划分也更清晰。

## 提交代码 {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## 故障排查 {#troubleshooting}

| 现象 | 解决方法 |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres 未启动；请执行 `docker start pg` |
| `password authentication failed` | `DATABASE_URL` 不正确；请检查环境变量 |
| `relation "users" does not exist` | 未执行数据库迁移；请重新运行 psql 命令 |
| `Errors.notFound is not a function` | 检查导入路径：`import { Errors } from '@omnitron-dev/titan/errors';` |
