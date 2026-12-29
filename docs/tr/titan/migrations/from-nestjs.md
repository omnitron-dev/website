---
sidebar_position: 2
id: "tr/titan/migrations/from-nestjs"
slug: "/tr/docs/titan/migrations/from-nestjs"
title: "NestJS'ten Geçiş"
description: "NestJS'ten Titan'a kavram bazlı eşleştirme."
locale: "tr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# NestJS'ten Geçiş {#from-nestjs}

NestJS ve Titan; dekoratör odaklı, konteyner merkezli bir yaklaşımı
paylaşır — kavramların çoğu doğrudan eşleşir. Gerçek farklar,
Titan'ın farklı kararlar aldığı noktalardır; bu sayfa framework ile
çatışmamanız için bu noktaları açıkça ortaya koyar.

## Bir bakışta {#at-a-glance}

| NestJS                              | Titan                                              | Not                                  |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Aynı yapı                            |
| `@Injectable()`                     | `@Injectable()`                                    | Aynı                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP rotası değil, RPC sözleşmesi    |
| `@Get()` / `@Post()` vb.            | `@Public()`                                        | Aktarımdan bağımsız dışa açma        |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Aynı                                 |
| `@Optional()`                       | `@Optional()`                                      | Aynı                                 |
| `@Global()`                         | `@Global()` + `DynamicModule` üzerinde `global: true` | İkisi de mevcut                   |
| `OnModuleInit`                      | `OnInit` (sağlayıcılarda `onInit()`)               | Biraz farklı isim                    |
| `OnModuleDestroy`                   | `OnDestroy` (sağlayıcılarda `onDestroy()` / `dispose()`) | Biraz farklı isim              |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Modül / uygulama düzeyinde (sağlayıcılarda değil) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Modül / uygulama düzeyinde (sağlayıcılarda değil) |
| `ModuleRef.get()`                   | `app.resolve(Token)` veya `container.resolve(Token)` | Aynı mantık                        |
| `DynamicModule`                     | `DynamicModule`                                    | Aynı yapı                            |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Aynı kalıplar                        |
| `HttpException` / `RpcException`    | `TitanError` ve alt sınıfları                      | Farklı hiyerarşi                     |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (yerleşik)                          | Benzer, çok kaynaklı birleştirme     |
| `Logger`                            | `LoggerService` (yerleşik pino tabanlı)            | 6 seviye (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Aynı `@Cron` / `@Interval` kalıbı    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Yerleşik çok katmanlı (L1/L2)        |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Üç algoritma                         |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Farklı ayrıştırma              |
| Guard'lar (`@UseGuards`)            | `@Auth(...)` veya Netron üzerinden middleware      | Kimlik doğrulamaya özgü yüzey        |
| Interceptor'lar                     | RPC middleware (çağrı başına) + DI middleware (çözümleme başına) | İki ayrı katman          |
| Pipe'lar (`@UsePipes`)              | `@Validate({ input: schema })` / `@Contract(...)`  | `class-validator` yerine Zod şemaları |
| Filtreler (`@UseFilters`)           | Hata sınıfı hiyerarşisi + middleware               | Hatalar olay değil, değerdir         |

## En büyük fark — controller'lar ve servisler {#the-biggest-delta--controllers-vs-services}

En büyük zihinsel değişim: NestJS controller'ları HTTP farkındalığına
sahiptir (`@Get`, `@Post`, `@Param`, `@Body`). Titan'ın `@Service`
dekoratörü ise **aktarımdan bağımsızdır** (transport-agnostic). Aynı
servis sınıfına HTTP, WebSocket, TCP ve Unix üzerinden erişilebilir —
framework aktarım katmanından bağımsız olarak aynı metot gövdesine
yönlendirme yapar.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL'ler ve parametre eşlemeleri artık sözleşmenin bir parçası değildir.
İstemciler doğrudan `users.findById('u_42')` çağrısı yapar — tel
üzerindeki veri biçimi (wire format) framework'ün sorumluluğundadır.

→ Sözleşme semantiğinin tamamı için [Netron / Servisler](../netron/services.md)
sayfasına bakın.

## Yaşam döngüsü kancaları {#lifecycle-hooks}

| NestJS arayüzü               | Titan karşılığı                                          | Ne zaman tetiklenir                        |
| ---------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service` üzerinde `onInit()`) | Oluşturma sonrasında, başlatma öncesinde  |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`               | Sağlayıcı `onInit` tamamlandığında         |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`                 | `app.stop()` sırasında (ters sırada)       |
| `OnModuleDestroy`            | `OnDestroy` (sağlayıcılarda `onDestroy()` / `dispose()`) | Son DI konteyneri imha aşamasında          |

Nexus DI'ın `onInit()` ve `onDestroy()` / `dispose()` metotlarını yalnızca
`@Injectable()` / `@Service()` sağlayıcılarında çağırdığını unutmayın —
`onStart(app)` ve `onStop(app)` metotlarını `@Module` sınıflarına ekleyin
veya `app.onStart()` / `app.onStop()` geri çağrılarını kaydedin. Ne modül
`onStop(app)` ne de `app.onStop(() => ...)` `ShutdownReason` değerini
almaz; kapatma nedenine ihtiyaç duyduğunuzda
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`
olayına abone olun.

→ [Uygulama / Yaşam Döngüsü](../application/lifecycle.md)

## Doğrulama — class-validator → Zod {#validation--class-validator--zod}

NestJS genellikle `class-validator` + `class-transformer` kullanır:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan ise (`@omnitron-dev/titan/validation` üzerinden dışa aktarılan) Zod kullanır:

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Şemanın **kendisi** tiptir. Ayrı bir DTO sınıfına veya dekoratör
kalabalığına gerek yoktur; `z.infer` size derleme zamanında kesin tipleri
verir.

→ [Doğrulama / Sözleşmeler](../validation/contracts.md)

## Hatalar — istisna filtreleri → tipli hatalar {#errors--exception-filters--typed-errors}

NestJS hataları filtreler aracılığıyla yakalar:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan'da ise hatalar birer değerdir; framework bunları sınıfları
korunacak şekilde ağ üzerinden serileştirir.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

Filtre sınıflarına gerek yoktur. Hata sınıfının kendisi ağ sözleşmesidir.

→ [Hatalar](../errors/overview.md)

## DI kapsamları {#di-scopes}

| NestJS kapsamı     | Titan karşılığı (Nexus)  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (karşılığı yok)    | `Scope.Scoped`           |

Buna ek olarak Titan'ın [bağlamsal enjeksiyon](../di/contextual-injection.md)
özelliği vardır — tek bir token, birden fazla sağlayıcı ve istek bağlamına
göre seçim. Bu özellik, Titan'da NestJS'in istek kapsamlı sağlayıcılarına
en yakın mekanizmadır ancak daha fazlasını kapsar (kiracı başına, özellik
bayrağı başına, ortam başına).

## Guard'lar / middleware {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

Veya RPC middleware'ini global olarak kaydedin. Middleware, HTTP
sunucusunun `MiddlewarePipeline` yapısına kaydedilen düz bir `(ctx, next)`
fonksiyonudur (`netron.use()` diye bir şey yoktur); HTTP sunucusu kimlik
doğrulamayı zaten bağlar — uygulama başlatma (bootstrap) aşaması ise
geri kalanını ekler:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) ve
[Netron / Kimlik Doğrulama](../netron/authentication.md)

## Modül yardımcıları {#module-helpers}

NestJS'te testler için `Test.createTestingModule()` gibi yardımcılar
bulunur. Titan ise bir sağlayıcıyı **en son** kaydederek geçersiz kılar
— `Application.create`'e `providers` demet (tuple) dizisini geçin; bu
girdiler modüllerin kendi sağlayıcılarından sonra bağlandığı için bir
token'a ait son kayıt geçerli olur:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [Test / DI Geçersiz Kılmaları](../testing/di-overrides.md)

## Geçiş sırası — önerilen {#migration-order--recommended}

1. **Başlatma (Bootstrap).** Giriş noktasını `Application.create` içine
   taşıyın; eski sağlayıcıları `providers: [[TOKEN, { useValue: ... }]]`
   ile köprüleyin.
2. **Tek bir modül.** Düşük riskli bir özellik modülü seçin;
   controller → `@Service`, DTO'lar → Zod, guard'lar → `@Auth` dönüşümünü
   yapın.
3. **Yaşam döngüsü.** `OnModuleInit` → `OnInit` vb. yeniden
   adlandırmaları yapın.
4. **Hatalar.** `HttpException` örneklerini `Errors` ad alanıyla
   değiştirin.
5. **Yapılandırma / günlükleme.** `@nestjs/config` ve `Logger`
   kullanımını bırakın — yerleşik karşılıkları otomatik yüklenir.
6. **Modül modül tekrarlayın.** Boğucu incir (strangler-fig) yaklaşımıyla
   ilerleyin — tek seferde büyük bir geçişe gerek yok.

## Neler kazanırsınız {#what-you-gain}

- **Aktarımdan bağımsız RPC.** İşleyicileri kopyalamadan HTTP / WS / TCP /
  Unix üzerinden aynı servisi kullanın.
- **Yerleşik zaman serisi metrikleri.** `prom-client` gerekmez; yerleşik
  depolama arka uçları mevcuttur.
- **Uçtan uca tipli hatalar.** Hatalar durum kodları olarak değil,
  sınıflar olarak taşınır.
- **İsteğe bağlı modül paketleri.** Yalnızca seçilen modülü ve bildirdiği
  bağımlılıkları kurun. Titan çekirdeğinin kendisi günlükleme, doğrulama
  ve aktarım katmanlarını içerir.

## Neler farklı (daha iyi veya kötü değil, sadece farklı) {#whats-different-not-better-or-worse-just-different}

- **Doğrulama `class-validator` değil, Zod ile yapılır.** Kod
  tabanınız ağırlıklı olarak sınıf dekoratörlü DTO'lardan oluşuyorsa
  yeniden yazım gerçek bir emek gerektirir.
- **`@Get('/path')` semantiği yoktur.** Önce-RPC (RPC-first) yaklaşımı,
  URL rotaları yerine servis metotları cinsinden düşünmek anlamına gelir.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (sebep argümanı yoktur; `{ reason, details }` için `ApplicationEvent.ShutdownStart`
  olayına abone olun)** — biraz farklı bir API.

## Ayrıca bkz. {#see-also}

- [Kavramlar / Tasarım İlkeleri](../concepts/design-principles.md)
- [Tarifler / API servis yığını](../recipes/api-service.md) — standart
  NestJS REST API'sinin Titan karşılığı
