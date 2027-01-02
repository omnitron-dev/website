---
sidebar_position: 3
id: "tr/titan/migrations/from-express"
slug: "/tr/docs/titan/migrations/from-express"
title: "Express'ten Geçiş"
description: "Saf Node.js tabanlı bir Express servisinin Titan'a taşınması."
locale: "tr"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Express'ten Geçiş {#from-express}

Express servisleri genellikle tanıdık bir yapı paylaşır: bir uygulama
nesnesi, bir middleware yığını, bir veya iki yönlendirici (router)
dosyası, `process.env` üzerinden duruma göre eklenen süreç düzeyi
yapılandırma ve gözlemlenebilirlik için `console.log`. Bunların hiçbiri
yanlış değildir — Titan yalnızca bu manuel bağlantıları belirli bir
mimari görüşe sahip bir container ile değiştirir.

Bu sayfanın amacı size bir framework'ün neden daha iyi olduğu konusunda
ders vermek değildir; Express'te yazdıklarınız ile bunların Titan'daki
karşılıkları arasındaki **en küçük somut eşleşmeyi** göstererek bu
değişimin sizin için değer olup olmadığına karar vermenizi sağlamaktır.

## Bir bakışta {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` uygulaması               | `Application.create({ modules: [...] })`             |
| `app.use(mw)` middleware'i           | HTTP `MiddlewarePipeline` üzerinden Netron RPC middleware'i |
| `app.get('/path', handler)`          | `@Public()` ile işaretlenmiş `@Service` metodu       |
| `req.body` / `req.query` / `req.params` | Düz metot argümanları                             |
| `req.headers`                        | RPC `ExecutionContext` (kimlik doğrulama, izleme)    |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Yerleşik `LoggerService` (arka planda pino kullanır) |
| `helmet` / `cors` / `compression`    | Taşıma (transport) düzeyi seçenekler veya metot bazlı middleware |
| `joi` / `ajv` / `class-validator`    | Zod şemaları + sınıf düzeyinde `@Contract(...)` (otomatik RPC girdi doğrulaması) veya `ValidationMiddleware` ile `@Validate` |
| `error-handler` middleware'i         | `TitanError` alt sınıfları (otomatik serileştirilir) |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` dekoratörü            |
| `prom-client`                        | `titan-metrics` sayaçları (counter) / göstergeleri (gauge) / histogramları |
| `winston-loki` / dosya döndürme (rotation) | Logger taşıyıcıları (bildirimsel olarak yapılandırılır) |
| `bull` / `bullmq` kuyrukları         | `titan-notifications` (rotif) veya `titan-scheduler` |
| Manuel `redis` bağlantısı            | `titan-redis` (küme, sentinel, adlandırılmış örnekler) |
| Manuel kontrollü kapatma işleyicileri | Yerleşik yaşam döngüsü (provider'larda `OnDestroy`, `@Module` / `app.onStop` üzerinde `onStop`) |

## Yan yana somut bir örnek {#a-side-by-side-concrete-example}

Kullanıcı oluşturan küçük bir REST uç noktanız (endpoint) olduğunu varsayalım.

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

Artık kendiniz yazmayı bıraktığınız şeyler:

- **Body ayrıştırma (parsing).** Taşıma katmanı size tipli argümanlar sunar.
- **İşleyici başına try/catch.** Tipli bir hata fırlatın; framework bunu
  iletim hattı üzerinde serileştirir.
- **Durum kodu eşleştirme.** `Errors.notFound(...)` / `Errors.validation(...)`
  kendi HTTP karşılığı kodlarını taşır.
- **Dinleme / port yönetimi.** Netron taşıma katmanı üzerinde bildirimsel
  olarak yapılandırılır.

## Middleware eşleştirilmesi {#mapping-middleware}

### Kimlik doğrulama {#authentication}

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

### CORS / Helmet / Compression {#cors--helmet--compression}

Bunlar servise değil, HTTP **taşıma katmanına (transport)** aittir.
Doğrudan Netron HTTP taşıma katmanı üzerinde yapılandırın:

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

### İsteklerin loglanması {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: yerleşik logger'ı etkinleştirin, ardından HTTP sunucusunun
`MiddlewarePipeline` bileşenine bir istek loglama middleware fonksiyonu
kaydedin:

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

→ Tam middleware sözleşmesi için [Netron / Middleware](../netron/middleware.md)
sayfasına bakın.

## Yapılandırma {#configuration}

Dağınık `process.env` okumalarını doğrulanmış bir şema ile değiştirin.
Tip güvenliği ve tek bir doğruluk kaynağı (single source of truth) elde edersiniz.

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

## Loglama {#logging}

`console.log` ve `winston`'ı bırakın:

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

## Kontrollü kapatma {#graceful-shutdown}

Express, manuel `SIGTERM` / `SIGINT` işleyicileri ve `server.close()`
orkestrasyonu gerektirir. Titan bunu otomatik olarak halleder:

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

`Application`, sinyal işleyicilerini kaydeder, `app.onStop()` kancalarını
çalıştırır, provider'ları `onDestroy()` üzerinden sonlandırır, modül
`onStop` kancalarını ters bağımlılık sırasıyla çalıştırır ve temiz bir
şekilde çıkış yapar.

→ [Application / Kapatma](../application/shutdown.md)

## Arka plan işleri (cron, kuyruklar) {#background-work-cron-queues}

| Express kurulumu                         | Titan karşılığı                            |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + manuel işleyici            | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` kuyruğu + worker süreci         | `titan-notifications` rotif omurgası       |
| Manuel setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + durum takibi              | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
ve [`NotificationsModule`](../modules/notifications.mdx).

## Önerilen geçiş sırası {#migration-order--recommended}

1. **Önyükleme (Bootstrap).** `express()` uygulamanızı onunla yan yana
   çalışan bir Application kabuğunun içine sarın — uç noktaları kademeli
   olarak taşıyın.
2. **Yapılandırma + logger.** `process.env` okumalarını ve `console.log`
   çağrılarını değiştirin. Kazanımlar anlıktır (tip güvenliği + yapılandırılmış
   loglar).
3. **Tek bir uç nokta.** Düşük riskli bir uç nokta seçin, onu `@Public()`
   ile `@Service`'e dönüştürün. Gerekirse önüne ince bir Express vekili (proxy)
   koyun:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Kesişen ilgiler (Cross-cutting concerns).** Middleware'leri (kimlik
   doğrulama, hız sınırlama, metrikler) tek tek Titan modülleriyle değiştirin.
5. **Arka plan işleri.** Cron ve kuyrukları scheduler / notifications
   modüllerine taşıyın.
6. **Bağı koparın.** Tüm uç noktalar dönüştürüldüğünde Express vekilini
   kaldırın ve doğrudan Netron HTTP taşıma katmanını kullanın.

## Kazandıklarınız {#what-you-gain}

- **Birinci sınıf vatandaş olarak doğrulama, hatalar, loglama ve metrikler** —
  sonradan eklenmiş yamalar değil.
- **Taşıma esnekliği.** Aynı servis; işleyicileri yeniden yazmadan HTTP, WS,
  TCP, Unix üzerinden çalışır.
- **Gerçek DI.** Daha kolay testler; daha temiz sorumluluk ayrımı; çok kiracılı
  (multi-tenant) senaryolar için bağlamsal geçersiz kılmalar.
- **İşletilebilirlik.** Yerleşik kontrollü kapatma, sağlık yoklamaları (health
  probes), metrik uç noktası, izlenebilir kimlikler.

## Vazgeçtikleriniz {#what-you-give-up}

- **"Tek dosya, tek uygulama" hissi.** Titan uygulamaları yapılandırılmıştır.
  Servisiniz 200 satırdan kısa bir Express koduysa ergonomik kazanım
  sınırlı olacaktır.
- **İstek/yanıt döngüsü üzerinde doğrudan kontrol.** Buna nadiren ihtiyaç
  duyarsınız; ancak ihtiyaç duyarsanız (örneğin çok parçalı bir yüklemeyi
  bayt bayt akışla iletmek), taşıma düzeyi kaçış yollarına başvurursunuz.
- **Dekoratör ağırlıklı kod stili.** Ekibiniz dekoratörlere mesafeliyse
  Titan ağır hissettirebilir.

## Ayrıca bakınız {#see-also}

- [Tarifler / Webhook alıcısı](../recipes/webhook-receiver.md) —
  küçük bir Express servisine en yakın doğrudan benzerlik
- [Kavramlar / Zihinsel Model](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — `prom-client`'tan geçiş yapan servisler için sayaçlar, göstergeler ve histogramlar
