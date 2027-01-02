---
sidebar_position: 3
id: "uk/tutorial/service"
slug: "/uk/docs/tutorial/service"
title: "2. Сервіс із базою даних"
description: "Замініть тестовий сервіс на реальний із підтримкою Postgres."
locale: "uk"
canonicalId: "tutorial/service"
canonicalSha256: "7dcfd2d2447ae6a6"
---

# Крок 2 — Реальний сервіс {#step-2-a-real-service}

У підсумку: `UsersService` із методами `findById` / `create` / `list`, що зберігає дані в Postgres через `titan-database`.

## Додавання модуля бази даних {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.47 @omnitron-dev/cuid@0.4.47 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` та `LoggerModule` не потребують встановлення — вони постачаються всередині `@omnitron-dev/titan`, який у вас уже є, й імпортуються з його підшляхів `./module/config` та `./module/logger`. Підшлях не є окремим пакетом: `pnpm add @omnitron-dev/titan/module/config` звертається до реєстру за пакетом із такою назвою та завершується помилкою.

Запустіть Postgres локально:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Схема {#schema}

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

## Міграція {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Запустіть її:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Репозиторій {#repository}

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

## Сервіс {#service}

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

## Підключення модуля {#wire-the-module}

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

Оновіть `apps/api/src/main.ts`:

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

Запустіть і протестуйте:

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

Повний цикл запиту перевіряє роботу бази даних через HTTP-транспорт. Для викликів із TypeScript використовуйте типізований проксі сервісу, як показано у [швидкому старті](../getting-started/quickstart.md).

## Що змінилося {#what-changed}

| Компонент | Що він робить |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | Ініціалізує екземпляр Kysely для вашої БД |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Впроваджує типізований конструктор запитів через DI |
| `UserRepo` | Шар доступу до бази даних — репозиторії відповідають за SQL |
| `UsersService` | Бізнес-шар — сервіси поєднують репозиторії та наскрізні аспекти |
| `@Validate({ input: schema })` | Додає метадані валідації методу (застосовується при обгортанні в `ValidationMiddleware`; використовуйте `@Contract` на рівні класу над `@Service` для автоматичної валідації вхідних даних у Netron) |
| `Errors.notFound(...)` | Викидає `TitanError` із числовим `code: ErrorCode.NOT_FOUND` (`404`); через HTTP `createClient` клієнти отримують `HttpRefusalError` зі `status: 404` та `code: '404'` |

Розділення на репозиторій та сервіс є канонічним шаблоном — його легше тестувати, і воно забезпечує чіткіший розподіл відповідальності.

## Коміт {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Усунення несправностей {#troubleshooting}

| Симптом | Виправлення |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres не запущено; виконайте `docker start pg` |
| `password authentication failed` | Неправильний `DATABASE_URL`; перевірте змінні середовища |
| `relation "users" does not exist` | Міграція не виконана; повторно запустіть команду psql |
| `Errors.notFound is not a function` | Шлях імпорту: `import { Errors } from '@omnitron-dev/titan/errors';` |
