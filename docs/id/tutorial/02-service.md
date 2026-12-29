---
sidebar_position: 3
id: "id/tutorial/service"
slug: "/id/docs/tutorial/service"
title: "2. Layanan dengan basis data"
description: "Ganti layanan hello dengan layanan nyata yang didukung oleh Postgres."
locale: "id"
canonicalId: "tutorial/service"
canonicalSha256: "7bf37db43fd20d17"
---

# Langkah 2 — Layanan nyata {#step-2-a-real-service}

Pada akhirnya: sebuah `UsersService` dengan `findById` / `create` / `list`, yang menyimpan data ke Postgres melalui `titan-database`.

## Menambahkan modul basis data {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.43 @omnitron-dev/cuid@0.4.43 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` dan `LoggerModule` tidak memerlukan instalasi — keduanya sudah tersedia di dalam `@omnitron-dev/titan`, yang sudah Anda miliki, dan diimpor dari subpath `./module/config` serta `./module/logger`. Subpath bukanlah sebuah paket: `pnpm add @omnitron-dev/titan/module/config` akan meminta paket dengan nama tersebut ke registri dan gagal.

Jalankan Postgres secara lokal:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Skema {#schema}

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

## Migrasi {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Jalankan migrasi tersebut:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repositori {#repository}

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

## Layanan {#service}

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

## Menghubungkan modul {#wire-the-module}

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

Perbarui `apps/api/src/main.ts`:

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

Jalankan + uji:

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

Perjalanan bolak-balik ini menguji basis data melalui transport HTTP. Gunakan proxy layanan bertipe, seperti di [panduan cepat](../getting-started/quickstart.md), saat memanggil dari TypeScript.

## Apa yang berubah {#what-changed}

| Bagian | Fungsinya |
| ------ | --------- |
| `TitanDatabaseModule.forRoot({...})` | Melakukan bootstrap instance Kysely terhadap DB Anda |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Menyuntikkan (DI) query builder bertipe |
| `UserRepo` | Lapisan akses basis data — repo menangani SQL |
| `UsersService` | Lapisan bisnis — layanan menyusun repo + cross-cutting concerns |
| `@Validate({ input: schema })` | Memvalidasi argumen pertama terhadap skema sebelum mengeksekusi metode |
| `Errors.notFound(...)` | Mengembalikan `NOT_FOUND` bertipe melalui jaringan — klien melihat `TitanError` dengan `code: 'NOT_FOUND'` |

Pemisahan repo + layanan adalah pola kanonik — lebih mudah diuji, tanggung jawab lebih jelas.

## Lakukan commit {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Pemecahan masalah {#troubleshooting}

| Gejala | Solusi |
| ------ | ------ |
| `ECONNREFUSED 5432` | Postgres tidak berjalan; jalankan `docker start pg` |
| `password authentication failed` | `DATABASE_URL` salah; periksa env |
| `relation "users" does not exist` | Migrasi belum berjalan; jalankan ulang perintah psql |
| `Errors.notFound is not a function` | Path impor: `import { Errors } from '@omnitron-dev/titan/errors';` |
