---
sidebar_position: 3
id: "id/titan/migrations/from-express"
slug: "/id/docs/titan/migrations/from-express"
title: "Dari Express"
description: "Memigrasikan layanan Express Node biasa ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Dari Express {#from-express}

Layanan Express cenderung memiliki struktur yang mudah dikenali: sebuah objek
app, tumpukan middleware, satu atau dua berkas router, konfigurasi ad-hoc di
level proses melalui `process.env`, serta `console.log` untuk observabilitas.
Tidak ada yang salah dengan pendekatan ini — Titan hanya menukar penyambungan
manual tersebut dengan container yang terstruktur dan beropini.

Tujuan halaman ini bukan untuk menceramahi Anda tentang mengapa suatu
framework lebih baik; melainkan untuk menunjukkan **pemetaan konkret terkecil**
antara apa yang Anda tulis di Express dan padanannya di Titan, sehingga Anda
dapat memutuskan apakah pertukaran tersebut sepadan.

## Sekilas {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplikasi `express()`                 | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC Netron melalui `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metode `@Service` dengan `@Public()`                 |
| `req.body` / `req.query` / `req.params` | Argumen metode biasa                              |
| `req.headers`                        | `ExecutionContext` RPC (auth, tracing)               |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` bawaan (menggunakan pino di balik layar) |
| `helmet` / `cors` / `compression`    | Opsi level transport atau middleware per metode      |
| `joi` / `ajv` / `class-validator`    | Skema Zod + `@Contract(...)` di level kelas (validasi input RPC otomatis) atau `@Validate` dengan `ValidationMiddleware` |
| Middleware `error-handler`           | Subkelas `TitanError` (diserialisasi otomatis)       |
| `node-cron`                          | Dekorator `@Cron(...)` `titan-scheduler`             |
| `prom-client`                        | Counter / gauge / histogram `titan-metrics`          |
| `winston-loki` / rotasi berkas       | Transport logger (dikonfigurasi secara deklaratif)   |
| Antrean `bull` / `bullmq`            | `titan-notifications` (rotif) atau `titan-scheduler` |
| Koneksi `redis` manual               | `titan-redis` (klaster, sentinel, instance bernama)  |
| Handler graceful shutdown manual     | Siklus hidup bawaan (`OnDestroy` pada provider, `onStop` pada `@Module` / `app.onStop`) |

## Contoh konkret berdampingan {#a-side-by-side-concrete-example}

Misalkan Anda memiliki endpoint REST kecil yang membuat pengguna baru.

```typescript
// Express — index.ts
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const CreateUserSchema = z.object({ email: z.string().email() });

app.post('/users', async (req, res, next) => {
  try {
    const input = CreateUserSchema.parse(req.body);
    const user  = await repo.create(input);
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: 'internal' });
});

app.listen(3000);
```

```typescript
// Titan — equivalent
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';
import { Contract, Public } from '@omnitron-dev/titan/decorators';
import { contract, z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Injectable()
class UserRepo { /* ... */ }

@Contract(UsersContract)          // place above @Service for automatic RPC input validation
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Hal-hal yang tidak perlu lagi Anda tulis sendiri:

- **Parsing body.** Lapisan transport memberikan argumen bertipe langsung kepada Anda.
- **Try/catch per handler.** Lemparkan error bertipe; framework akan
  menserialisasikannya di jaringan.
- **Pemetaan kode status.** `Errors.notFound(...)` / `Errors.validation(...)`
  membawa kode ekuivalen HTTP-nya sendiri.
- **Manajemen listen / port.** Dikonfigurasi secara deklaratif pada
  transport Netron.

## Pemetaan middleware {#mapping-middleware}

### Autentikasi {#authentication}

```typescript
// Express
app.use((req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).end();
  req.user = verifyJwt(token);
  next();
});
```

```typescript
// Titan — use titan-auth
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Module({
  imports: [TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET })],
})
class AppModule {}

// In your service — @Auth declares the requirement; the verified
// AuthContext is carried on the RPC ExecutionContext, not a parameter.
@Service('users@1.0.0')
class UsersService {
  @Public()
  @Auth({ roles: ['user'] })
  async me() { /* … */ }
}
```

### CORS / Helmet / Kompresi {#cors--helmet--compression}

Hal-hal ini termasuk dalam **transport** HTTP, bukan layanan. Konfigurasikan
langsung pada transport HTTP Netron:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api-http',
  options: {
    port: 3000,
    cors: { origin: 'https://example.com' },
    // compression, helmet-style headers, etc.
  },
});
```

### Pencatatan log permintaan {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: aktifkan logger bawaan, lalu daftarkan fungsi middleware pencatatan log
permintaan pada `MiddlewarePipeline` server HTTP:

```typescript
LoggerModule.forRoot({ level: 'info' });

// A middleware is a plain (ctx, next) function, registered on the
// pipeline — there is no netron.use().
const requestLogging: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();
  logger.info({ method: ctx.methodName, ms: performance.now() - t0 });
};
pipeline.use(requestLogging);
```

→ Lihat [Netron / Middleware](../netron/middleware.md) untuk
kontrak middleware selengkapnya.

## Konfigurasi {#configuration}

Ganti pembacaan `process.env` ad-hoc dengan skema yang tervalidasi. Anda
mendapatkan keamanan tipe (type-safety) dan satu sumber kebenaran tunggal.

```typescript
// Express — typical
const PORT      = parseInt(process.env.PORT ?? '3000', 10);
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
```

```typescript
// Titan
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { z } from 'zod';

const AppConfigSchema = z.object({
  port:     z.coerce.number().default(3000),
  redisUrl: z.string().url(),
});

ConfigModule.forRoot({
  schema:            AppConfigSchema,
  validateOnStartup: true,
  sources:           [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Pencatatan log {#logging}

Tinggalkan `console.log` dan `winston`:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan — LoggerModule registers LOGGER_TOKEN and LOGGER_SERVICE_TOKEN (not the LoggerService class)
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Injectable()
class UsersService {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Penutupan teratur (graceful shutdown) {#graceful-shutdown}

Express memerlukan handler `SIGTERM` / `SIGINT` manual dan
orkestrasi `server.close()`. Titan menanganinya secara otomatis:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan — providers implement OnDestroy (`onDestroy()`), while @Module classes and app.onStop() handle stop hooks
@Injectable()
class FlushBuffersOnShutdown implements OnDestroy {
  async onDestroy() { await this.bufferedWriter.flush(); }
}
```

`Application` mendaftarkan handler sinyal, menjalankan hook `app.onStop()`,
membuang provider melalui `onDestroy()`, menjalankan hook `onStop` modul dalam urutan
dependensi terbalik, dan keluar
dengan bersih.

→ [Aplikasi / Shutdown](../application/shutdown.md)

## Pekerjaan latar belakang (cron, antrean) {#background-work-cron-queues}

| Pengaturan Express                       | Padanan Titan                              |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manual             | `titan-scheduler` `@Cron('0 * * * *')`     |
| Antrean `bullmq` + proses worker         | Tulang punggung rotif `titan-notifications` |
| `setInterval` manual                     | `@Interval(60_000)`                        |
| `setTimeout` + pembukuan manual          | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
dan [`NotificationsModule`](../modules/notifications.mdx).

## Urutan migrasi — direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Bungkus aplikasi `express()` Anda di dalam kerangka
   Application yang berjalan berdampingan dengannya — pindahkan endpoint secara bertahap.
2. **Konfigurasi + logger.** Ganti pembacaan `process.env` dan
   pemanggilan `console.log`. Manfaatnya langsung terasa (keamanan tipe + log
   terstruktur).
3. **Satu endpoint.** Pilih endpoint berisiko rendah, ubah menjadi
   `@Service` dengan `@Public()`. Pasang proxy Express tipis di depannya
   jika diperlukan:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Kebutuhan lintas-fungsi (cross-cutting concerns).** Ganti middleware (auth, rate-limit,
   metrik) dengan modul Titan satu per satu.
5. **Pekerjaan latar belakang.** Migrasikan cron / antrean ke modul scheduler /
   notifications.
6. **Lepaskan ketergantungan.** Setelah semua endpoint dikonversi, hapus
   proxy Express dan gunakan transport HTTP Netron secara langsung.

## Apa yang Anda dapatkan {#what-you-gain}

- **Validasi, error, logging, metrik sebagai fitur kelas satu** — bukan
  tempelan tambahan.
- **Fleksibilitas transport.** Layanan yang sama bekerja di atas HTTP, WS,
  TCP, Unix tanpa menulis ulang handler.
- **DI nyata.** Pengujian lebih mudah; pemisahan tanggung jawab lebih bersih;
  penimpaan kontekstual untuk skenario multi-tenant.
- **Operabilitas.** Graceful shutdown bawaan, health probe,
  endpoint metrik, dan ID yang dapat dilacak.

## Apa yang perlu Anda korbankan {#what-you-give-up}

- **Nuansa "satu berkas, satu aplikasi".** Aplikasi Titan bersifat
  terstruktur. Jika layanan Express Anda < 200 baris, peningkatan
  ergonominya tidak terlalu besar.
- **Kontrol langsung atas siklus request/response.** Anda akan
  jarang membutuhkannya, tetapi jika memang perlu (misalnya, streaming unggahan
  multipart byte-per-byte), Anda dapat menggunakan jalur keluar level transport.
- **Gaya kode yang sarat dekorator.** Jika tim Anda menghindari dekorator,
  Titan akan terasa berat.

## Lihat juga {#see-also}

- [Resep / Penerima webhook](../recipes/webhook-receiver.md) —
  padanan langsung terdekat untuk layanan Express kecil
- [Konsep / Model Mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge, dan histogram untuk layanan yang bermigrasi dari `prom-client`
