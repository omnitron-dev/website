---
sidebar_position: 3
id: "tr/titan/migrations/from-express"
slug: "/tr/docs/titan/migrations/from-express"
title: "Express'ten Geçiş"
description: "Sade bir Node Express servisini Titan'a geçirme."
locale: "tr"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Express'ten Geçiş {#from-express}

Express servisleri genellikle tanıdık bir yapıya sahiptir: bir app
nesnesi, bir middleware yığını, bir veya iki router dosyası, `process.env`
üzerinden duruma göre yapılan süreç düzeyinde yapılandırma ve gözlemlenebilirlik
için `console.log`. Bunların hiçbiri yanlış değildir — Titan yalnızca
elle yapılan bu bağlantıları kendi yaklaşımına sahip bir konteyner ile takas eder.

Bu sayfanın amacı size bir framework'ün neden daha iyi olduğu konusunda
ders vermek değildir; Express'te yazdıklarınız ile bunların Titan'daki
karşılıkları arasındaki **en küçük somut eşleştirmeyi** göstererek bu
değişimin buna değip değmeyeceğine karar vermenize yardımcı olmaktır.

## Bir bakışta {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` uygulaması               | `Application.create({ modules: [...] })`             |
| `app.use(mw)` middleware'i           | HTTP `MiddlewarePipeline` üzerinden Netron RPC middleware'i |
| `app.get('/path', handler)`          | `@Public()` ile `@Service` metodu                    |
| `req.body` / `req.query` / `req.params` | Düz metot argümanları                             |
| `req.headers`                        | RPC `ExecutionContext` (kimlik doğrulama, izleme)    |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | Yerleşik `LoggerService` (arka planda pino kullanır) |
| `helmet` / `cors` / `compression`    | Aktarım katmanı seçenekleri veya metot bazlı middleware |
| `joi` / `ajv` / `class-validator`    | Zod şemaları + `@Validate({ input: schema })`        |
| `error-handler` middleware'i         | `TitanError` alt sınıfları (otomatik serileştirilir) |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` dekoratörü            |
| `prom-client`                        | `titan-metrics` sayaçlar / göstergeler / histogramlar |
| `winston-loki` / dosya döndürme      | Logger transport'ları (bildirimsel olarak yapılandırılır) |
| `bull` / `bullmq` kuyrukları         | `titan-notifications` (rotif) veya `titan-scheduler` |
| Elle `redis` bağlantısı              | `titan-redis` (kümeler, sentinel, adlandırılmış örnekler) |
| Elle zarif kapanma işleyicileri      | Yerleşik yaşam döngüsü (`OnStop` / `OnDestroy`)      |

## Yan yana somut bir örnek {#a-side-by-side-concrete-example}

Kullanıcı oluşturan küçük bir REST uç noktanız olduğunu varsayalım.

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

Artık kendiniz yazmayı bırakacağınız şeyler:

- **Gövde ayrıştırma.** Aktarım katmanı size tipli argümanlar sunar.
- **Her işleyici için try/catch.** Tipli bir hata fırlatın; framework
  bunu ağ üzerinden serileştirir.
- **Durum kodu eşleme.** `Errors.notFound(...)` / `Errors.validation(...)`
  kendi HTTP karşılığı kodlarını taşır.
- **Dinleme / port yönetimi.** Netron aktarımı üzerinde bildirimsel
  olarak yapılandırılır.

## Middleware eşleme {#mapping-middleware}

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

### CORS / Helmet / Sıkıştırma {#cors--helmet--compression}

Bunlar servise değil, HTTP **aktarım katmanına** aittir. Doğrudan
Netron HTTP aktarımı üzerinde yapılandırın:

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

### İstekleri günlükleme {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: yerleşik logger'ı etkinleştirin, ardından HTTP sunucusunun
`MiddlewarePipeline` bileşenine bir istek günlükleme middleware
fonksiyonu kaydedin:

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

Duruma göre yapılan `process.env` okumalarını doğrulanmış bir
şemayla değiştirin. Tip güvenliği ve tek bir doğruluk kaynağı
elde edersiniz.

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
  schema:  AppConfigSchema,
  sources: [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Günlükleme {#logging}

`console.log` ve `winston`'ı bırakın:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan
@Injectable()
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Zarif kapanma {#graceful-shutdown}

Express elle `SIGTERM` / `SIGINT` işleyicileri ve `server.close()`
orkestrasyonu gerektirir. Titan bunu otomatik olarak halleder:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan
@Injectable()
class FlushBuffersOnShutdown implements OnStop {
  async onStop() { await this.bufferedWriter.flush(); }
}
```

`Application` sinyal işleyicilerini kaydeder, ters bağımlılık
sırasıyla `OnStop` → `OnDestroy` kancalarını tetikler ve temiz
bir şekilde sonlanır.

→ [Uygulama / Kapanma](../application/shutdown.md)

## Arka plan işleri (cron, kuyruklar) {#background-work-cron-queues}

| Express kurulumu                         | Titan karşılığı                            |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + elle işleyici              | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` kuyruğu + worker süreci         | `titan-notifications` rotif omurgası       |
| Elle setInterval                         | `@Interval(60_000)`                        |
| `setTimeout` + durum takibi              | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
ve [`NotificationsModule`](../modules/notifications.mdx).

## Geçiş sırası — önerilen {#migration-order--recommended}

1. **Önyükleme.** `express()` uygulamanızı, yanında çalışan bir
   Application kabuğunun içine sarın ve uç noktaları kademeli
   olarak taşıyın.
2. **Yapılandırma + günlükleyici.** `process.env` okumalarını ve
   `console.log` çağrılarını değiştirin. Kazanımlar anlıktır
   (tip güvenliği + yapılandırılmış günlükler).
3. **Tek bir uç nokta.** Düşük riskli bir uç nokta seçin, onu
   `@Public()` ile bir `@Service`'e dönüştürün. Gerekirse önüne
   ince bir Express proxy'si koyun:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Kesişen ilgiler.** Middleware'leri (kimlik doğrulama, hız
   sınırlama, metrikler) teker teker Titan modülleriyle değiştirin.
5. **Arka plan işleri.** Cron / kuyrukları scheduler /
   notifications modüllerine taşıyın.
6. **Bağı kesin.** Tüm uç noktalar dönüştürüldüğünde Express
   proxy'sini kaldırın ve doğrudan Netron HTTP aktarımını kullanın.

## Kazandıklarınız {#what-you-gain}

- **Birinci sınıf doğrulama, hatalar, günlükleme ve metrikler** —
  sonradan eklenmiş yamalar değil.
- **Aktarım esnekliği.** Aynı servis, işleyicileri yeniden yazmadan
  HTTP, WS, TCP ve Unix üzerinden çalışır.
- **Gerçek DI.** Daha kolay testler; daha temiz sorumluluk ayrımı;
  çok kiracılı senaryolar için bağlamsal geçersiz kılmalar.
- **İşletilebilirlik.** Yerleşik zarif kapanma, sağlık yoklamaları,
  metrik uç noktası ve izlenebilir kimlikler.

## Vazgeçtikleriniz {#what-you-give-up}

- **"Tek dosya, tek uygulama" hissi.** Titan uygulamaları
  yapılandırılmıştır. Servisiniz 200 satırdan kısa bir Express
  koduysa ergonomik kazanç sınırlı kalır.
- **İstek/yanıt döngüsü üzerinde doğrudan kontrol.** Buna nadiren
  ihtiyaç duyarsınız; ancak ihtiyaç duyduğunuzda (örneğin çok
  parçalı bir yüklemeyi bayt bayt akıtmak gibi), aktarım katmanı
  kaçış yollarına başvurursunuz.
- **Dekoratör ağırlıklı kod stili.** Ekibiniz dekoratörlere
  mesafeliyse Titan ağır gelebilir.

## Ayrıca bakınız {#see-also}

- [Tarifler / Webhook alıcısı](../recipes/webhook-receiver.md) —
  küçük bir Express servisine en yakın doğrudan benzerlik
- [Kavramlar / Zihinsel Model](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — `prom-client` üzerinden geçiş yapan servisler için sayaçlar, göstergeler ve histogramlar
