---
sidebar_position: 3
id: "id/titan/migrations/from-express"
slug: "/id/docs/titan/migrations/from-express"
title: "Dari Express"
description: "Memigrasikan layanan Express Node biasa ke Titan."
locale: "id"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "324429efd3ca29f4"
---

# Dari Express {#from-express}

Layanan Express cenderung memiliki pola yang mudah dikenali: satu objek aplikasi, tumpukan middleware, satu atau dua file router, konfigurasi tingkat proses secara ad-hoc melalui `process.env`, dan `console.log` untuk observabilitas. Tidak ada yang salah dengan pendekatan ini — Titan hanya menukar penyambungan manual tersebut dengan kontainer yang terstruktur dan beropini.

Tujuan halaman ini bukan untuk menggurui Anda mengenai mengapa suatu kerangka kerja lebih baik; melainkan untuk menunjukkan **pemetaan konkret terkecil** antara kode yang Anda tulis di Express dan padanannya di Titan, sehingga Anda dapat memutuskan apakah pertukaran tersebut sepadan.

## Sekilas {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplikasi `express()`                 | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC Netron melalui `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Metode `@Service` dengan `@Public()`                 |
| `req.body` / `req.query` / `req.params` | Argumen metode biasa                              |
| `req.headers`                        | `ExecutionContext` RPC (autentikasi, tracing)        |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` bawaan (menggunakan pino di balik layar) |
| `helmet` / `cors` / `compression`    | Opsi tingkat transport atau middleware per metode    |
| `joi` / `ajv` / `class-validator`    | Skema Zod + `@Validate({ input: schema })`           |
| Middleware `error-handler`           | Subkelas `TitanError` (otomatis diserialisasi)       |
| `node-cron`                          | Dekorator `@Cron(...)` dari `titan-scheduler`        |
| `prom-client`                        | Counter / gauge / histogram `titan-metrics`          |
| `winston-loki` / rotasi file         | Transport logger (dikonfigurasi secara deklaratif)   |
| Antrean `bull` / `bullmq`            | `titan-notifications` (rotif) atau `titan-scheduler` |
| Koneksi `redis` manual               | `titan-redis` (kluster, sentinel, instance bernama)  |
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
import { Application, Module, Service, Injectable, Inject }
  from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

@Injectable()
class UserRepo { /* ... */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Hal-hal yang tidak perlu Anda tulis sendiri lagi:

- **Body parsing.** Lapisan transport langsung memberikan argumen bertipe kepada Anda.
- **Try/catch per handler.** Lempar error bertipe; kerangka kerja akan menserialisasikannya di jaringan.
- **Pemetaan kode status.** `Errors.notFound(...)` / `Errors.validation(...)` membawa kode padanan HTTP masing-masing.
- **Pengelolaan listen / port.** Dikonfigurasi secara deklaratif pada transport Netron.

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

Semua ini merupakan tanggung jawab **transport** HTTP, bukan layanan. Konfigurasikan langsung pada transport HTTP Netron:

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

### Mencatat log request {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: aktifkan logger bawaan, lalu daftarkan fungsi middleware pencatatan request pada `MiddlewarePipeline` server HTTP:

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

→ Lihat [Netron / Middleware](../netron/middleware.md) untuk kontrak middleware lengkapnya.

## Konfigurasi {#configuration}

Ganti pembacaan `process.env` secara ad-hoc dengan skema yang tervalidasi. Anda mendapatkan keamanan tipe (*type-safety*) dan satu sumber kebenaran (*single source of truth*).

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

## Logging {#logging}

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

## Graceful shutdown {#graceful-shutdown}

Express memerlukan handler `SIGTERM` / `SIGINT` dan orkestrasi `server.close()` secara manual. Titan menangani hal ini secara otomatis:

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

`Application` mendaftarkan handler sinyal, menjalankan `app.onStop()` serta hook `onStop` modul, membersihkan provider melalui `onDestroy()`, dan keluar dengan bersih.

→ [Application / Shutdown](../application/shutdown.md)

## Tugas latar belakang (cron, antrean) {#background-work-cron-queues}

| Pengaturan Express                       | Padanan Titan                              |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manual             | `titan-scheduler` `@Cron('0 * * * *')`     |
| Antrean `bullmq` + proses worker         | Backbone rotif `titan-notifications`       |
| setInterval manual                       | `@Interval(60_000)`                        |
| `setTimeout` + pencatatan manual         | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
dan [`NotificationsModule`](../modules/notifications.mdx).

## Urutan migrasi — direkomendasikan {#migration-order--recommended}

1. **Bootstrap.** Bungkus aplikasi `express()` Anda di dalam shell Application yang berjalan berdampingan dengannya — pindahkan endpoint secara bertahap.
2. **Konfigurasi + logger.** Ganti pembacaan `process.env` dan pemanggilan `console.log`. Manfaatnya langsung terasa (keamanan tipe + log terstruktur).
3. **Satu endpoint.** Pilih satu endpoint berisiko rendah, ubah menjadi `@Service` dengan `@Public()`. Tempatkan di belakang proxy Express tipis jika diperlukan:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Kebutuhan lintas modul (*cross-cutting concerns*).** Ganti middleware (autentikasi, rate-limit, metrik) dengan modul Titan satu per satu.
5. **Tugas latar belakang.** Migrasikan cron / antrean ke modul scheduler / notifications.
6. **Putuskan ketergantungan.** Setelah semua endpoint selesai dikonversi, hapus proxy Express dan gunakan transport HTTP Netron secara langsung.

## Apa yang Anda dapatkan {#what-you-gain}

- **Validasi, error, logging, metrik sebagai fitur utama** — bukan tempelan tambahan.
- **Fleksibilitas transport.** Layanan yang sama dapat bekerja melalui HTTP, WS, TCP, maupun Unix tanpa perlu menulis ulang handler.
- **DI sesungguhnya.** Pengujian lebih mudah; pemisahan tanggung jawab (*separation of concerns*) lebih bersih; override kontekstual untuk skenario multi-tenant.
- **Operabilitas.** Graceful shutdown bawaan, health probe, endpoint metrik, dan ID yang dapat ditelusuri (*traceable IDs*).

## Apa yang Anda korbankan {#what-you-give-up}

- **Kesan "satu file, satu aplikasi".** Aplikasi Titan memiliki struktur yang jelas. Jika layanan Anda kurang dari 200 baris kode Express, peningkatan ergonominya tidak terlalu signifikan.
- **Kontrol langsung atas siklus request/response.** Anda jarang membutuhkannya, tetapi jika memang perlu (misalnya melakukan streaming unggahan multipart byte demi byte), Anda dapat menggunakan mekanisme khusus di tingkat transport.
- **Gaya kode yang sarat dekorator.** Jika tim Anda tidak menyukai dekorator, Titan akan terasa berat.

## Lihat juga {#see-also}

- [Resep / Penerima webhook](../recipes/webhook-receiver.md) — padanan langsung terdekat untuk layanan Express berukuran kecil
- [Konsep / Model Mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge, dan histogram untuk layanan yang bermigrasi dari `prom-client`
