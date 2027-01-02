---
sidebar_position: 3
id: "fr/tutorial/service"
slug: "/fr/docs/tutorial/service"
title: "2. Service avec base de données"
description: "Remplacez le service de salutation par un véritable service adossé à Postgres."
locale: "fr"
canonicalId: "tutorial/service"
canonicalSha256: "5e3f36630d04eac2"
---

# Étape 2 — Un véritable service {#step-2-a-real-service}

À l'issue de cette étape : un `UsersService` doté des méthodes `findById` /
`create` / `list`, persistant ses données dans Postgres via `titan-database`.

## Ajouter le module de base de données {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.48 @omnitron-dev/cuid@0.4.48 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` et `LoggerModule` ne nécessitent aucune installation — ils sont
inclus dans `@omnitron-dev/titan`, dont vous disposez déjà, et sont importés
depuis ses sous-chemins `./module/config` et `./module/logger`. Un sous-chemin
n'est pas un paquet : exécuter `pnpm add @omnitron-dev/titan/module/config`
demande au registre un paquet portant ce nom et échoue.

Démarrez Postgres localement :

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Schéma {#schema}

`apps/api/src/db/schema.ts` :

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

`apps/api/migrations/001_users.sql` :

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Exécutez-la :

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Dépôt (repository) {#repository}

`apps/api/src/users/user.repo.ts` :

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

`apps/api/src/users/users.service.ts` :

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

## Câbler le module {#wire-the-module}

`apps/api/src/app.module.ts` :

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

Mettez à jour `apps/api/src/main.ts` :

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

Exécutez et testez :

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

Cet aller-retour sollicite la base de données via le transport HTTP. Utilisez un
proxy de service typé, comme dans le [démarrage rapide](../getting-started/quickstart.md),
lorsque vous effectuez l'appel depuis TypeScript.

## Ce qui a changé {#what-changed}

| Élément | Rôle |
| ------- | ---- |
| `TitanDatabaseModule.forRoot({...})` | Initialise une instance Kysely connectée à votre base de données |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Injecte le constructeur de requêtes typé via l'injection de dépendances |
| `UserRepo` | Couche d'accès aux données — les dépôts (repos) gèrent le SQL |
| `UsersService` | Couche métier — les services composent les dépôts et les préoccupations transversales |
| `@Validate({ input: schema })` | Attache des métadonnées de validation de méthode (appliquées lorsqu'elles sont encapsulées avec `ValidationMiddleware` ; utilisez `@Contract` au niveau de la classe au-dessus de `@Service` pour une validation automatique des entrées Netron) |
| `Errors.notFound(...)` | Lève une `TitanError` avec un `code` numérique `ErrorCode.NOT_FOUND` (`404`) ; via `createClient` HTTP, les appelants reçoivent une `HttpRefusalError` avec `status: 404` et `code: '404'` |

La séparation entre dépôt (repo) et service est le modèle canonique — plus
simple à tester, avec des responsabilités plus claires.

## Commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Dépannage {#troubleshooting}

| Symptôme | Solution |
| -------- | -------- |
| `ECONNREFUSED 5432` | Postgres n'est pas démarré ; exécutez `docker start pg` |
| `password authentication failed` | Mauvais `DATABASE_URL` ; vérifiez vos variables d'environnement |
| `relation "users" does not exist` | La migration n'a pas été exécutée ; relancez la commande psql |
| `Errors.notFound is not a function` | Chemin d'importation : `import { Errors } from '@omnitron-dev/titan/errors';` |
