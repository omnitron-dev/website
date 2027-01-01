---
sidebar_position: 3
id: "pl/tutorial/service"
slug: "/pl/docs/tutorial/service"
title: "2. Serwis z bazą danych"
description: "Zastąp serwis powitalny prawdziwym serwisem opartym na Postgresie."
locale: "pl"
canonicalId: "tutorial/service"
canonicalSha256: "b3ec8d445c7f4c20"
---

# Krok 2 — Prawdziwy serwis {#step-2-a-real-service}

Na koniec: serwis `UsersService` z metodami `findById` / `create` / `list`, zapisujący dane w Postgresie za pomocą `titan-database`.

## Dodaj moduł bazy danych {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.46 @omnitron-dev/cuid@0.4.46 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` i `LoggerModule` nie wymagają instalacji — są dostarczane wewnątrz pakietu `@omnitron-dev/titan`, który już posiadasz, i importuje się je z jego podścieżek `./module/config` oraz `./module/logger`. Podścieżka nie jest osobnym pakietem: polecenie `pnpm add @omnitron-dev/titan/module/config` pyta rejestr o pakiet o takiej nazwie i kończy się błędem.

Uruchom Postgresa lokalnie:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Schemat bazy danych {#schema}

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

## Migracja {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Uruchom ją:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repozytorium {#repository}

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

## Serwis {#service}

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

## Podłącz moduł {#wire-the-module}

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

Zaktualizuj `apps/api/src/main.ts`:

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

Uruchom i przetestuj:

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

To wywołanie testuje bazę danych przez transport HTTP. Podczas wywoływania z TypeScriptu użyj typowanego proxy serwisu, tak jak w [szybkim starcie](../getting-started/quickstart.md).

## Co się zmieniło {#what-changed}

| Element | Za co odpowiada |
| ------- | --------------- |
| `TitanDatabaseModule.forRoot({...})` | Inicjalizuje instancję Kysely dla Twojej bazy danych |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Wstrzykuje przez DI typowany query builder |
| `UserRepo` | Warstwa dostępu do bazy danych — repozytoria obsługują zapytania SQL |
| `UsersService` | Warstwa biznesowa — serwisy łączą repozytoria i aspekty przekrojowe |
| `@Validate({ input: schema })` | Dołącza metadane walidacji metody (egzekwowane przy opakowaniu w `ValidationMiddleware`; użyj `@Contract` na poziomie klasy nad `@Service`, aby uzyskać automatyczną walidację danych wejściowych w Netron) |
| `Errors.notFound(...)` | Rzuca `TitanError` z numerycznym kodem `code: ErrorCode.NOT_FOUND` (`404`); po stronie HTTP `createClient` wywołujący otrzymują `HttpRefusalError` z `status: 404` oraz `code: '404'` |

Podział na repozytorium i serwis to kanoniczny wzorzec — ułatwia testowanie i jasno rozdziela odpowiedzialności.

## Zatwierdź zmiany {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Rozwiązywanie problemów {#troubleshooting}

| Objaw | Rozwiązanie |
| ----- | ----------- |
| `ECONNREFUSED 5432` | Postgres nie działa; uruchom `docker start pg` |
| `password authentication failed` | Niepoprawny `DATABASE_URL`; sprawdź zmienne środowiskowe |
| `relation "users" does not exist` | Migracja nie została uruchomiona; uruchom ponownie polecenie `psql` |
| `Errors.notFound is not a function` | Ścieżka importu: `import { Errors } from '@omnitron-dev/titan/errors';` |
