---
sidebar_position: 3
id: "ja/tutorial/service"
slug: "/ja/docs/tutorial/service"
title: "2. データベースを備えたサービス"
description: "hello サービスを Postgres をバックエンドとする本格的なサービスに置き換えます。"
locale: "ja"
canonicalId: "tutorial/service"
canonicalSha256: "e8a2744165bc8624"
---

# ステップ 2 — 本格的なサービス {#step-2-a-real-service}

このステップを終えると、`titan-database` を使って Postgres にデータを永続化し、`findById` / `create` / `list` を備えた `UsersService` が完成します。

## データベースモジュールの追加 {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.39 @omnitron-dev/cuid@0.4.39 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` と `LoggerModule` はインストール不要です。これらはすでに導入済みの `@omnitron-dev/titan` 内に同梱されており、`./module/config` および `./module/logger` サブパスからインポートします。サブパスはパッケージではないため、`pnpm add @omnitron-dev/titan/module/config` を実行するとレジストリにその名前のパッケージを要求して失敗します。

ローカルで Postgres を起動します:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## スキーマ {#schema}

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

## マイグレーション {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

実行します:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## リポジトリ {#repository}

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

## サービス {#service}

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

## モジュールの接続 {#wire-the-module}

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

`apps/api/src/main.ts` を更新します:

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

実行とテスト:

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

この往復通信では、HTTP トランスポート経由でデータベースにアクセスします。TypeScript から呼び出す場合は、[クイックスタート](../getting-started/quickstart.md)と同様に型付きサービスプロキシを使用してください。

## 変更された点 {#what-changed}

| 要素 | 役割 |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | データベースに対する Kysely インスタンスをブートストラップ |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | 型付きクエリビルダーを DI 注入 |
| `UserRepo` | データベースアクセス層 — リポジトリが SQL を担当 |
| `UsersService` | ビジネス層 — サービスがリポジトリと横断的関心事を組み合わせる |
| `@Validate({ input: schema })` | メソッド実行前に第 1 引数をスキーマに対して検証 |
| `Errors.notFound(...)` | 型付きの `NOT_FOUND` をネットワーク越しに返す — クライアント側では `code: 'NOT_FOUND'` を持つ `TitanError` として受け取る |

リポジトリとサービスの分離は標準的なパターンであり、テストが容易になり責務も明確になります。

## コミット {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## トラブルシューティング {#troubleshooting}

| 症状 | 対処法 |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres が起動していません。`docker start pg` を実行してください |
| `password authentication failed` | `DATABASE_URL` が誤っています。環境変数を確認してください |
| `relation "users" does not exist` | マイグレーションが実行されていません。`psql` コマンドを再実行してください |
| `Errors.notFound is not a function` | インポートパスを確認してください: `import { Errors } from '@omnitron-dev/titan/errors';` |
