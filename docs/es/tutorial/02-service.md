---
sidebar_position: 3
id: "es/tutorial/service"
slug: "/es/docs/tutorial/service"
title: "2. Servicio con una base de datos"
description: "Reemplaza el servicio de saludo por uno real respaldado por Postgres."
locale: "es"
canonicalId: "tutorial/service"
canonicalSha256: "7dcfd2d2447ae6a6"
---

# Paso 2 — Un servicio real {#step-2-a-real-service}

Al finalizar: un `UsersService` con `findById` / `create` / `list`, que persiste en Postgres mediante `titan-database`.

## Agregar el módulo de base de datos {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.47 @omnitron-dev/cuid@0.4.47 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` y `LoggerModule` no necesitan instalación — vienen incluidos dentro de `@omnitron-dev/titan`, que ya tienes, y se importan desde sus subrutas `./module/config` y `./module/logger`. Una subruta no es un paquete: `pnpm add @omnitron-dev/titan/module/config` solicita al registro un paquete con ese nombre y falla.

Inicia Postgres localmente:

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

## Migración {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Ejecútala:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repositorio {#repository}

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

## Servicio {#service}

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

## Conectar el módulo {#wire-the-module}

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

Actualiza `apps/api/src/main.ts`:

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

Ejecuta y prueba:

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

El recorrido completo ejercita la base de datos a través del transporte HTTP. Usa un proxy de servicio tipado, como en la [guía de inicio rápido](../getting-started/quickstart.md), cuando realices llamadas desde TypeScript.

## Qué cambió {#what-changed}

| Pieza | Qué hace |
| ----- | -------- |
| `TitanDatabaseModule.forRoot({...})` | Inicializa una instancia de Kysely contra tu base de datos |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Inyecta mediante DI el constructor de consultas tipado |
| `UserRepo` | Capa de acceso a base de datos — los repositorios manejan el SQL |
| `UsersService` | Capa de negocio — los servicios componen repositorios y aspectos transversales |
| `@Validate({ input: schema })` | Adjunta metadatos de validación de métodos (se aplican cuando se envuelven con `ValidationMiddleware`; usa `@Contract` a nivel de clase encima de `@Service` para validación automática de entradas en Netron) |
| `Errors.notFound(...)` | Lanza un `TitanError` con `code: ErrorCode.NOT_FOUND` numérico (`404`); sobre HTTP `createClient`, los llamadores reciben un `HttpRefusalError` con `status: 404` y `code: '404'` |

La separación entre repositorio y servicio es el patrón canónico — más fácil de probar y con responsabilidades más claras.

## Hacer commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Solución de problemas {#troubleshooting}

| Síntoma | Solución |
| ------- | -------- |
| `ECONNREFUSED 5432` | Postgres no está en ejecución; `docker start pg` |
| `password authentication failed` | `DATABASE_URL` incorrecto; revisa las variables de entorno |
| `relation "users" does not exist` | La migración no se ejecutó; vuelve a ejecutar el comando psql |
| `Errors.notFound is not a function` | Ruta de importación: `import { Errors } from '@omnitron-dev/titan/errors';` |
