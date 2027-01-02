---
sidebar_position: 3
id: "ko/tutorial/service"
slug: "/ko/docs/tutorial/service"
title: "2. 데이터베이스를 사용하는 서비스"
description: "인사말 서비스를 Postgres 기반의 실제 서비스로 교체합니다."
locale: "ko"
canonicalId: "tutorial/service"
canonicalSha256: "434e63d18f9689f9"
---

# 2단계 — 실제 서비스 구현 {#step-2-a-real-service}

이 단계를 완료하면 `titan-database`를 통해 Postgres에 데이터를 영속화하는 `findById` / `create` / `list` 메서드를 갖춘 `UsersService`가 완성됩니다.

## 데이터베이스 모듈 추가 {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.51 @omnitron-dev/cuid@0.4.51 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule`과 `LoggerModule`은 별도로 설치할 필요가 없습니다 — 이미 설치된 `@omnitron-dev/titan`에 내장되어 있으며 `./module/config` 및 `./module/logger` 서브패스에서 임포트합니다. 서브패스는 패키지가 아니므로 `pnpm add @omnitron-dev/titan/module/config`를 실행하면 레지스트리에서 해당 이름의 패키지를 찾다가 실패하게 됩니다.

로컬에서 Postgres를 실행합니다:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## 스키마 {#schema}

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

## 마이그레이션 {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

마이그레이션을 실행합니다:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## 리포지토리 {#repository}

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

## 서비스 {#service}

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

## 모듈 연결 {#wire-the-module}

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

`apps/api/src/main.ts`를 업데이트합니다:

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

실행 및 테스트:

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

이 왕복 요청은 HTTP 전송 계층을 통해 데이터베이스를 실제로 호출합니다. TypeScript에서 호출할 때는 [빠른 시작](../getting-started/quickstart.md)에서처럼 타입이 지정된 서비스 프록시를 사용하세요.

## 변경 사항 {#what-changed}

| 구성 요소 | 역할 |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | 데이터베이스에 연결된 Kysely 인스턴스를 부트스트랩합니다 |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | 타입이 지정된 쿼리 빌더를 의존성 주입합니다 |
| `UserRepo` | 데이터베이스 접근 계층 — 리포지토리가 SQL을 담당합니다 |
| `UsersService` | 비즈니스 계층 — 서비스가 리포지토리와 횡단 관심사를 조합합니다 |
| `@Validate({ input: schema })` | 메서드 유효성 검사 메타데이터를 연결합니다(`ValidationMiddleware`로 감쌀 때 적용되며, 자동 Netron 입력 유효성 검사를 원하면 `@Service` 위에 클래스 수준의 `@Contract`를 사용하세요) |
| `Errors.notFound(...)` | 숫자 `code: ErrorCode.NOT_FOUND`(`404`)를 가진 `TitanError`를 발생시킵니다. HTTP `createClient`를 거치면 호출자는 `status: 404`와 `code: '404'`를 가진 `HttpRefusalError`를 받습니다 |

리포지토리와 서비스의 분리는 표준 패턴입니다 — 테스트하기가 더 쉽고 책임이 명확해집니다.

## 커밋 {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## 문제 해결 {#troubleshooting}

| 증상 | 해결 방법 |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres가 실행 중이 아닙니다. `docker start pg`를 실행하세요 |
| `password authentication failed` | `DATABASE_URL`이 잘못되었습니다. 환경 변수를 확인하세요 |
| `relation "users" does not exist` | 마이그레이션이 실행되지 않았습니다. psql 명령을 다시 실행하세요 |
| `Errors.notFound is not a function` | 임포트 경로를 확인하세요: `import { Errors } from '@omnitron-dev/titan/errors';` |
