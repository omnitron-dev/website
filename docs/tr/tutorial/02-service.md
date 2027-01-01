---
sidebar_position: 3
id: "tr/tutorial/service"
slug: "/tr/docs/tutorial/service"
title: "2. Veritabanlı servis"
description: "Merhaba servisini Postgres destekli gerçek bir servisle değiştirin."
locale: "tr"
canonicalId: "tutorial/service"
canonicalSha256: "c07464c8dc15f4cb"
---

# Adım 2 — Gerçek bir servis {#step-2-a-real-service}

Sonunda: `titan-database` aracılığıyla Postgres üzerinde kalıcı olarak saklanan,
`findById` / `create` / `list` metotlarına sahip bir `UsersService`.

## Veritabanı modülünü ekleyin {#add-the-database-module}

```bash
cd apps/api
pnpm add --save-exact @omnitron-dev/titan-database@0.4.46 @omnitron-dev/cuid@0.4.46 kysely@0.29.10 pg zod@4
cd ../..
```

`ConfigModule` ve `LoggerModule` için kurulum gerekmez — bunlar halihazırda sahip
olduğunuz `@omnitron-dev/titan` paketinin içinde gelir ve onun `./module/config` ile `./module/logger`
alt yollarından içe aktarılır. Alt yol bir paket değildir: `pnpm add
@omnitron-dev/titan/module/config` komutu kayıt defterinden bu adda bir
paket ister ve başarısız olur.

Postgres'i yerelde ayağa kaldırın:

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=platform -p 127.0.0.1:5432:5432 postgres:16-alpine
```

## Şema {#schema}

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

## Migrasyon {#migration}

`apps/api/migrations/001_users.sql`:

```sql
CREATE TABLE users (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Çalıştırın:

```bash
PGPASSWORD=dev psql -U postgres -h localhost -d platform < apps/api/migrations/001_users.sql
```

## Repository katmanı {#repository}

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

## Servis {#service}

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

## Modülü bağlayın {#wire-the-module}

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

`apps/api/src/main.ts` dosyasını güncelleyin:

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

Çalıştırın + test edin:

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

Bu gidiş-dönüş (round trip), HTTP aktarımı üzerinden veritabanını çalıştırır. TypeScript'ten çağrı yaparken [hızlı başlangıç](../getting-started/quickstart.md) rehberindeki gibi tipli bir servis proxy'si kullanın.

## Neler değişti {#what-changed}

| Parça | Ne yapar |
| ----- | -------- |
| `TitanDatabaseModule.forRoot({...})` | Veritabanınıza karşı bir Kysely örneği başlatır |
| `@Inject(DATABASE_CONNECTION) db: Kysely<Database>` | Tipli sorgu oluşturucuyu DI ile enjekte eder |
| `UserRepo` | Veritabanı erişim katmanı — SQL sorgularını repo'lar yönetir |
| `UsersService` | İş mantığı katmanı — servisler repo'ları ve kesişen ilgileri (cross-cutting concerns) bir araya getirir |
| `@Validate({ input: schema })` | Metodu çalıştırmadan önce ilk argümanı şemaya göre doğrular |
| `Errors.notFound(...)` | Ağ üzerinden tipli bir `NOT_FOUND` hatası döndürür — istemci `code: 'NOT_FOUND'` alanına sahip bir `TitanError` görür |

Repo + servis ayrımı kurallı kalıptır — test etmesi daha kolay,
sorumluluklar daha nettir.

## Değişiklikleri commit etme {#commit}

```bash
git add .
git commit -m "step 2: real users service with Postgres"
```

## Sorun giderme {#troubleshooting}

| Belirti | Çözüm |
| ------- | ----- |
| `ECONNREFUSED 5432` | Postgres çalışmıyor; `docker start pg` |
| `password authentication failed` | Yanlış `DATABASE_URL`; ortam değişkenlerini kontrol edin |
| `relation "users" does not exist` | Migrasyon çalışmadı; psql komutunu tekrar çalıştırın |
| `Errors.notFound is not a function` | İçe aktarma yolu: `import { Errors } from '@omnitron-dev/titan/errors';` |
