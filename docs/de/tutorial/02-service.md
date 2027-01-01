---
sidebar_position: 3
id: "de/tutorial/service"
slug: "/de/docs/tutorial/service"
title: "2. Service mit Datenbank"
description: "Ersetzen Sie den Hello-Service durch einen echten Service mit Postgres-Backend."
locale: "de"
canonicalId: "tutorial/service"
canonicalSha256: "b3ec8d445c7f4c20"
---

# Schritt 2 — Ein echter Service {#step-2-a-real-service}

Am Ende dieses Schritts steht ein `UsersService` mit `findById` / `create` / `list`, der Daten über `titan-database` in Postgres persistiert.

## Das Datenbankmodul hinzufügen {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.46 @omnitron-dev/cuid@0.4.46 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` und `LoggerModule` müssen nicht installiert werden – sie sind in `@omnitron-dev/titan` enthalten, das Sie bereits haben, und werden über die Subpfade `./module/config` und `./module/logger` importiert. Ein Subpfad ist kein eigenes Paket: `pnpm add @omnitron-dev/titan/module/config` sucht in der Registry nach einem Paket dieses Namens und schlägt fehl.

Starten Sie Postgres lokal:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Schema {#schema}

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

Führen Sie die Migration aus:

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

## Modul verdrahten {#wire-the-module}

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

Aktualisieren Sie `apps/api/src/main.ts`:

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

Starten + testen:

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

Dieser Durchlauf testet die Datenbank über den HTTP-Transport. Verwenden Sie bei Aufrufen aus TypeScript einen typisierten Service-Proxy, wie im [Schnellstart](../getting-started/quickstart.md) beschrieben.

## Was sich geändert hat {#what-changed}

| Bestandteil | Aufgabe |
| ----------- | ------- |
| `TitanDatabaseModule.forRoot({...})` | Initialisiert eine Kysely-Instanz für Ihre Datenbank |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Injiziert den typisierten Query-Builder per DI |
| `UserRepo` | Datenbankzugriffsschicht – Repositories übernehmen SQL |
| `UsersService` | Geschäftslogik-Schicht – Services kombinieren Repositories + Querschnittsaufgaben |
| `@Validate({ input: schema })` | Hängt Validierungs-Metadaten an die Methode an (wird erzwungen, wenn sie mit `ValidationMiddleware` umschlossen ist; verwenden Sie `@Contract` auf Klassenebene oberhalb von `@Service` für automatische Netron-Eingabevalidierung) |
| `Errors.notFound(...)` | Wirft einen `TitanError` mit numerischem `code: ErrorCode.NOT_FOUND` (`404`); über den HTTP-`createClient` erhalten Aufrufer einen `HttpRefusalError` mit `status: 404` und `code: '404'` |

Die Aufteilung in Repository und Service ist das kanonische Muster – einfacher zu testen und mit klareren Zuständigkeiten.

## Commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Fehlerbehebung {#troubleshooting}

| Symptom | Lösung |
| ------- | ------ |
| `ECONNREFUSED 5432` | Postgres läuft nicht; führen Sie `docker start pg` aus |
| `password authentication failed` | Falsche `DATABASE_URL`; prüfen Sie die Umgebungsvariablen |
| `relation "users" does not exist` | Migration wurde nicht ausgeführt; führen Sie den psql-Befehl erneut aus |
| `Errors.notFound is not a function` | Importpfad prüfen: `import { Errors } from '@omnitron-dev/titan/errors';` |
