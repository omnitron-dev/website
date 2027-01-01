---
sidebar_position: 3
id: "id/titan/migrations/from-express"
slug: "/id/docs/titan/migrations/from-express"
title: "Dari Express"
description: "Memigrasikan layanan Express berbasis Node standar ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Dari Express {#from-express}

Layanan Express cenderung memiliki bentuk yang mudah dikenali: sebuah objek
aplikasi, tumpukan middleware, satu atau dua file router, konfigurasi ad-hoc
tingkat proses melalui `process.env`, dan `console.log` untuk
observabilitas. Tidak ada yang salah dengan hal tersebut — Titan hanya menukar
pengkabelan manual dengan sebuah container yang terstruktur secara opiniatif.

Tujuan halaman ini bukanlah untuk menceramahi Anda tentang mengapa suatu
framework lebih baik; tujuannya adalah menunjukkan **pemetaan konkret terkecil**
antara apa yang Anda tulis di Express dan bentuk ekuivalennya di Titan,
sehingga Anda dapat memutuskan apakah pertukaran tersebut sepadan.

## Sekilas {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplikasi `express()`                 | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC Netron melalui HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Metode `@Service` dengan `@Public()`                 |
| `req.body` / `req.query` / `req.params` | Argumen metode biasa                              |
| `req.headers`                        | `ExecutionContext` RPC (autentikasi, pelacakan)      |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` bawaan (menggunakan pino di balik layar) |
| `helmet` / `cors` / `compression`    | Opsi tingkat transport atau middleware per metode    |
| `joi` / `ajv` / `class-validator`    | Skema Zod + `@Contract(...)` tingkat kelas (validasi input RPC otomatis) atau `@Validate` dengan `ValidationMiddleware` |
| Middleware `error-handler`           | Subkelas `TitanError` (diserialisasi otomatis)       |
| `node-cron`                          | Dekorator `@Cron(...)` dari `titan-scheduler`        |
| `prom-client`                        | Counter / gauge / histogram dari `titan-metrics`     |
| `winston-loki` / rotasi file         | Transport logger (dikonfigurasi secara deklaratif)   |
| Antrean `bull` / `bullmq`            | `titan-notifications` (rotif) atau `titan-scheduler` |
| Koneksi `redis` manual               | `titan-redis` (cluster, sentinel, instans bernama)   |
| Handler graceful shutdown manual     | Siklus hidup bawaan (`OnDestroy` pada provider, `onStop` pada `@Module` / `app.onStop`) |

## Contoh konkret berdampingan {#a-side-by-side-concrete-example}

Misalkan Anda memiliki sebuah endpoint REST kecil yang membuat pengguna baru.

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

- **Parsing body.** Lapisan transport langsung memberikan argumen bertipe kepada Anda.
- **Try/catch per handler.** Lempar error bertipe; framework akan
  menserialisasikannya melalui jaringan.
- **Pemetaan kode status.** `Errors.notFound(...)` / `Errors.validation(...)`
  membawa kode ekuivalen HTTP-nya sendiri.
- **Manajemen listen / port.** Dikonfigurasi secara deklaratif pada
  transport Netron.

## Memetakan middleware {#mapping-middleware}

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

Hal-hal ini termasuk dalam **transport** HTTP, bukan service. Konfigurasikan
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

### Mencatat log permintaan {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: aktifkan logger bawaan, lalu daftarkan fungsi middleware pencatatan
permintaan pada `MiddlewarePipeline` milik server HTTP:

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
mendapatkan type-safety dan satu sumber kebenaran tunggal.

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

## Penonaktifan bertahap (graceful shutdown) {#graceful-shutdown}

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

`Application` mendaftarkan signal handler, menjalankan `app.onStop()` serta
hook `onStop` modul, membersihkan provider melalui `onDestroy()`, dan keluar
dengan bersih.

→ [Aplikasi / Penonaktifan](../application/shutdown.md)

## Pekerjaan latar belakang (cron, antrean) {#background-work-cron-queues}

| Penyiapan Express                        | Ekuivalen Titan                            |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manual             | `titan-scheduler` `@Cron('0 * * * *')`     |
| Antrean `bullmq` + proses worker         | Tulang punggung rotif `titan-notifications` |
| `setInterval` manual                     | `@Interval(60_000)`                        |
| `setTimeout` + pencatatan status         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
dan [`NotificationsModule`](../modules/notifications.mdx).

## Urutan migrasi — direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Bungkus aplikasi `express()` Anda di dalam shell
   Application yang berjalan berdampingan dengannya — pindahkan endpoint secara bertahap.
2. **Konfigurasi + logger.** Ganti pembacaan `process.env` dan pemanggilan
   `console.log`. Manfaatnya langsung terasa (type-safety + log
   terstruktur).
3. **Satu endpoint.** Pilih endpoint berisiko rendah, ubah menjadi
   `@Service` dengan `@Public()`. Tempatkan di belakang proxy Express tipis
   jika diperlukan:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Kebutuhan lintas-fungsi (cross-cutting concerns).** Ganti middleware (autentikasi, rate-limit,
   metrik) dengan modul Titan satu per satu.
5. **Pekerjaan latar belakang.** Migrasikan cron / antrean ke modul scheduler /
   notifications.
6. **Putuskan ketergantungan.** Setelah semua endpoint selesai dikonversi, hapus
   proxy Express dan gunakan transport HTTP Netron secara langsung.

## Apa yang Anda dapatkan {#what-you-gain}

- **Validasi, error, logging, metrik sebagai fitur kelas satu** — bukan
  tempelan tambahan.
- **Fleksibilitas transport.** Service yang sama berjalan melalui HTTP, WS,
  TCP, Unix tanpa menulis ulang handler.
- **DI sesungguhnya.** Pengujian lebih mudah; pemisahan tanggung jawab lebih bersih;
  override kontekstual untuk skenario multi-tenant.
- **Operabilitas.** Graceful shutdown bawaan, health probe,
  endpoint metrik, serta ID yang dapat dilacak.

## Apa yang Anda lepaskan {#what-you-give-up}

- **Nuansa "satu file, satu aplikasi".** Aplikasi Titan bersifat
  terstruktur. Jika layanan Anda kurang dari 200 baris Express,
  keuntungan ergonomisnya tergolong kecil.
- **Kontrol langsung atas siklus permintaan/respons.** Anda akan
  jarang membutuhkannya, tetapi jika perlu (misalnya melakukan streaming unggahan
  multipart byte demi byte), Anda perlu menggunakan mekanisme tingkat transport.
- **Gaya kode yang sarat dekorator.** Jika tim Anda tidak menyukai dekorator,
  Titan akan terasa berat.

## Lihat juga {#see-also}

- [Resep / Penerima webhook](../recipes/webhook-receiver.md) —
  padanan langsung terdekat untuk layanan Express kecil
- [Konsep / Model Mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge, dan histogram untuk layanan yang bermigrasi dari `prom-client`
