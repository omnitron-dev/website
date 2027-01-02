---
sidebar_position: 3
id: "it/tutorial/service"
slug: "/it/docs/tutorial/service"
title: "2. Servizio con un database"
description: "Sostituisci il servizio hello con uno reale basato su Postgres."
locale: "it"
canonicalId: "tutorial/service"
canonicalSha256: "434e63d18f9689f9"
---

# Passaggio 2 — Un servizio reale {#step-2-a-real-service}

Al termine: un `UsersService` con `findById` / `create` /
`list`, che persiste su Postgres tramite `titan-database`.

## Aggiungi il modulo database {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.51 @omnitron-dev/cuid@0.4.51 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` e `LoggerModule` non richiedono installazione — sono inclusi
in `@omnitron-dev/titan`, che già possiedi, e vengono
importati dai relativi sottopercorsi `./module/config` e `./module/logger`.
Un sottopercorso non è un pacchetto: `pnpm add
@omnitron-dev/titan/module/config` richiede al registro un
pacchetto con quel nome e fallisce.

Avvia Postgres localmente:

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

## Migrazione {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Eseguila:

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

## Servizio {#service}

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

## Collega il modulo {#wire-the-module}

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

Aggiorna `apps/api/src/main.ts`:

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

Avvia e verifica:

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

Il round trip esercita il database attraverso il trasporto HTTP. Usa un proxy di servizio tipizzato, come nella [guida rapida](../getting-started/quickstart.md), quando effettui chiamate da TypeScript.

## Cosa è cambiato {#what-changed}

| Componente | Cosa fa |
| ----- | ------------ |
| `TitanDatabaseModule.forRoot({...})` | Inizializza un'istanza Kysely sul tuo DB |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Inietta tramite DI il query builder tipizzato |
| `UserRepo` | Livello di accesso al database — i repository gestiscono SQL |
| `UsersService` | Livello di business — i servizi compongono repository e aspetti trasversali |
| `@Validate({ input: schema })` | Associa metadati di validazione al metodo (applicati quando avvolto con `ValidationMiddleware`; usa `@Contract` a livello di classe sopra `@Service` per la validazione automatica degli input in Netron) |
| `Errors.notFound(...)` | Lancia un `TitanError` con `code: ErrorCode.NOT_FOUND` numerico (`404`); tramite HTTP `createClient`, i chiamanti ricevono un `HttpRefusalError` con `status: 404` e `code: '404'` |

La separazione tra repository e servizio è il pattern canonico — più semplice da testare,
responsabilità più chiare.

## Commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Risoluzione dei problemi {#troubleshooting}

| Sintomo | Soluzione |
| ------- | --- |
| `ECONNREFUSED 5432` | Postgres non in esecuzione; `docker start pg` |
| `password authentication failed` | `DATABASE_URL` errata; controlla le variabili d'ambiente |
| `relation "users" does not exist` | Migrazione non eseguita; riesegui il comando psql |
| `Errors.notFound is not a function` | Percorso di importazione: `import { Errors } from '@omnitron-dev/titan/errors';` |
