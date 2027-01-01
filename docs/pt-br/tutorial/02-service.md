---
sidebar_position: 3
id: "pt-br/tutorial/service"
slug: "/pt-br/docs/tutorial/service"
title: "2. Serviço com banco de dados"
description: "Substitua o serviço hello por um serviço real respaldado pelo Postgres."
locale: "pt-br"
canonicalId: "tutorial/service"
canonicalSha256: "b3ec8d445c7f4c20"
---

# Passo 2 — Um serviço real {#step-2-a-real-service}

Ao final: um `UsersService` com `findById` / `create` /
`list`, persistindo no Postgres por meio do `titan-database`.

## Adicione o módulo de banco de dados {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.46 @omnitron-dev/cuid@0.4.46 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` e `LoggerModule` não precisam de instalação — eles vêm
dentro de `@omnitron-dev/titan`, que você já possui, e são
importados de seus subcaminhos `./module/config` e `./module/logger`.
Um subcaminho não é um pacote: `pnpm add
@omnitron-dev/titan/module/config` solicita ao registro um
pacote com esse nome e falha.

Suba o Postgres localmente:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Esquema {#schema}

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

## Migração {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Execute-a:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repositório {#repository}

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

## Serviço {#service}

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

## Conecte o módulo {#wire-the-module}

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

Atualize `apps/api/src/main.ts`:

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

Execute + teste:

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

A chamada de ida e volta exercita o banco de dados através do transporte HTTP. Use um proxy de serviço tipado, como no [guia de início rápido](../getting-started/quickstart.md), ao chamar a partir do TypeScript.

## O que mudou {#what-changed}

| Parte | O que faz |
| ----- | --------- |
| `TitanDatabaseModule.forRoot({...})` | Inicializa uma instância do Kysely conectada ao seu banco de dados |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Injeta via DI o construtor de consultas tipado |
| `UserRepo` | Camada de acesso a banco de dados — repositórios lidam com SQL |
| `UsersService` | Camada de negócios — serviços compõem repositórios + preocupações transversais |
| `@Validate({ input: schema })` | Anexa metadados de validação ao método (aplicados quando envolvido com `ValidationMiddleware`; use `@Contract` no nível da classe acima de `@Service` para validação automática de entrada do Netron) |
| `Errors.notFound(...)` | Lança um `TitanError` com `code: ErrorCode.NOT_FOUND` numérico (`404`); via HTTP `createClient`, os chamadores recebem um `HttpRefusalError` com `status: 404` e `code: '404'` |

A separação entre repositório + serviço é o padrão canônico — mais fácil de testar,
responsabilidades mais claras.

## Commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Solução de problemas {#troubleshooting}

| Sintoma | Correção |
| ------- | -------- |
| `ECONNREFUSED 5432` | Postgres não está em execução; `docker start pg` |
| `password authentication failed` | `DATABASE_URL` incorreta; verifique as variáveis de ambiente |
| `relation "users" does not exist` | A migração não foi executada; execute novamente o comando psql |
| `Errors.notFound is not a function` | Caminho de importação: `import { Errors } from '@omnitron-dev/titan/errors';` |
