---
sidebar_position: 2
id: "tr/titan/migrations/from-nestjs"
slug: "/tr/docs/titan/migrations/from-nestjs"
title: "NestJS'ten Geçiş"
description: "NestJS'ten Titan'a kavram bazlı eşleştirme."
locale: "tr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# NestJS'ten Geçiş {#from-nestjs}

NestJS ve Titan dekoratör odaklı, kapsayıcı (container) merkezli bir
yaklaşımı paylaşır — çoğu kavram doğrudan karşılık bulur. Gerçek farklar
Titan'ın farklı kararlar aldığı noktalardır; bu sayfa framework ile
çatışmamanız için bu farkları açıkça ortaya koyar.

## İlk bakışta {#at-a-glance}

| NestJS                              | Titan                                              | Not                                 |
| ----------------------------------- | -------------------------------------------------- | ----------------------------------- |
| `@Module()`                         | `@Module()`                                        | Aynı yapı                           |
| `@Injectable()`                     | `@Injectable()`                                    | Aynı                                |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP rotası değil, RPC sözleşmesi   |
| `@Get()` / `@Post()` vb.            | `@Public()`                                        | Taşıma katmanından bağımsız dışa açma |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Aynı                                |
| `@Optional()`                       | `@Optional()`                                      | Aynı                                |
| `@Global()`                         | `@Global()` + DynamicModule üzerinde `global: true` | Her ikisi de mevcut                 |
| `OnModuleInit`                      | `OnInit` (sağlayıcılar üzerinde `onInit()`)        | Biraz farklı ad                     |
| `OnModuleDestroy`                   | `OnDestroy` (sağlayıcılar üzerinde `onDestroy()` / `dispose()`) | Biraz farklı ad          |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Modül / uygulama düzeyi (sağlayıcılarda değil) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Modül / uygulama düzeyi (sağlayıcılarda değil) |
| `ModuleRef.get()`                   | `app.resolve(Token)` veya `container.resolve(Token)` | Aynı mantık                       |
| `DynamicModule`                     | `DynamicModule`                                    | Aynı yapı                           |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Aynı kalıplar                       |
| `HttpException` / `RpcException`    | `TitanError` ve alt sınıfları                      | Farklı hiyerarşi                    |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (yerleşik)                          | Benzer, çok kaynaklı birleştirme    |
| `Logger`                            | `LoggerService` (yerleşik pino tabanlı)            | 6 düzey (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Aynı `@Cron` / `@Interval` kalıbı   |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Yerleşik çok katmanlı (L1/L2)       |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Üç algoritma                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Farklı ayrıştırma             |
| Guard'lar (`@UseGuards`)            | `@Auth(...)` veya Netron üzerinden middleware      | Kimlik doğrulamaya özgü yüzey       |
| Interceptor'lar                     | RPC middleware (çağrı başına) + DI middleware (çözümleme başına) | İki ayrı katman       |
| Pipe'lar (`@UsePipes`)              | Sınıf düzeyinde `@Contract(...)` (otomatik RPC girdi doğrulaması) / `ValidationMiddleware` ile `@Validate` | class-validator değil, Zod şemaları |
| Filter'lar (`@UseFilters`)          | Hata sınıfı hiyerarşisi + middleware               | Hatalar olay değil, değerdir        |

## En büyük fark — controller'lar ve servisler {#the-biggest-delta--controllers-vs-services}

En büyük zihinsel geçiş: NestJS controller'ları HTTP'ye duyarlıdır (`@Get`,
`@Post`, `@Param`, `@Body`). Titan'ın `@Service` dekoratörü ise **taşıma
katmanından bağımsızdır**. Aynı servis sınıfına HTTP, WebSocket,
TCP ve Unix üzerinden erişilebilir — framework hangi taşıma katmanı
olursa olsun aynı metot gövdesine yönlendirme yapar.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL'ler ve parametre eşleştirmeleri artık sözleşmenin bir parçası değildir.
İstemciler doğrudan `users.findById('u_42')` çağrısı yapar — aktarım formatı
framework'ün sorumluluğundadır.

→ Tam sözleşme semantiği için [Netron / Servisler](../netron/services.md)
sayfasına bakın.

## Yaşam döngüsü kancaları {#lifecycle-hooks}

| NestJS arayüzü               | Titan karşılığı                                        | Ne zaman tetiklenir                     |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service` üzerinde `onInit()`) | Oluşturma sonrası, başlatma öncesi     |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sağlayıcı `onInit` tamamlandığında      |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | `app.stop()` çağrısında (ters sırada)   |
| `OnModuleDestroy`            | `OnDestroy` (sağlayıcılar üzerinde `onDestroy()` / `dispose()`) | Son DI kapsayıcısı elden çıkarma aşaması |

Nexus DI'ın `onInit()` ve `onDestroy()` / `dispose()` metotlarını yalnızca
`@Injectable()` / `@Service()` sağlayıcılarında çağırdığına dikkat edin —
`onStart(app)` ve `onStop(app)` metotlarını `@Module` sınıflarına koyun veya
`app.onStart()` / `app.onStop()` geri çağrıları (callback) kaydedin.
Ne modül `onStop(app)` ne de `app.onStop(() => ...)` geri çağrısı
`ShutdownReason` parametresini alır; kapanma nedenine ihtiyaç duyduğunuzda
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)` olayına
abone olun.

→ [Uygulama / Yaşam Döngüsü](../application/lifecycle.md)

## Doğrulama — class-validator → Zod {#validation--class-validator--zod}

NestJS yaygın olarak `class-validator` + `class-transformer` kullanır:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan ise Zod kullanır (`@omnitron-dev/titan/validation` üzerinden yeniden dışa aktarılır):

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

Şemanın kendisi **doğrudan** tiptir. Ayrı bir DTO sınıfına veya dekoratör
kalabalığına gerek yoktur; `z.infer` size derleme zamanında kesin tipleri verir.

→ [Doğrulama / Sözleşmeler](../validation/contracts.md)

## Hatalar — istisna filtreleri → tipli hatalar {#errors--exception-filters--typed-errors}

NestJS hataları filtreler aracılığıyla yakalar:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan'da ise hatalar değerdir; framework bunları sınıflarını koruyarak
ağ üzerinden serileştirir.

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

Filtre sınıflarına gerek yoktur. Hata sınıfının kendisi aktarım sözleşmesidir.

→ [Hatalar](../errors/overview.md)

## DI kapsamları {#di-scopes}

| NestJS kapsamı     | Titan karşılığı (Nexus)  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (karşılığı yok)    | `Scope.Scoped`           |

Buna ek olarak Titan'ın [bağlamsal enjeksiyon](../di/contextual-injection.md)
özelliği vardır — tek bir token, birden fazla sağlayıcı ve istek bağlamına göre
seçim. Bu, Titan'da NestJS'in istek kapsamlı (request-scoped) sağlayıcılarına
en yakın özelliktir ancak daha fazlasını kapsar (kiracı başına, özellik bayrağı
başına, ortam başına).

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

Ya da RPC middleware'ini global olarak kaydedin. Middleware, HTTP sunucusunun
`MiddlewarePipeline` yapısına kaydedilen yalın bir `(ctx, next)` fonksiyonudur
(`netron.use()` mevcut değildir); HTTP sunucusu kimlik doğrulamayı zaten
bağlar — uygulama başlatma (bootstrap) aşaması geri kalanını ekler:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) ve
[Netron / Kimlik Doğrulama](../netron/authentication.md)

## Modül yardımcıları {#module-helpers}

NestJS testler için `Test.createTestingModule()` gibi yardımcılara sahiptir.
Titan'da bir modül tarafından zaten kaydedilmiş bir sağlayıcıyı geçersiz
kılmak için `app.start()` öncesinde `app.register(token, def, { override: true })`
kullanın veya bir test modülü ya da `@omnitron-dev/testing/titan` içinden
`createTestModule` kullanın (`Application.create({ providers })` çağrısının kök
sağlayıcıları `{ override: true }` olmadan eklediğini ve `modules` tarafından
zaten kaydedilmiş token'larda `DuplicateRegistrationError` fırlattığını
unutmayın):

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Test / DI Geçersiz Kılmaları](../testing/di-overrides.md)

## Önerilen geçiş sırası {#migration-order--recommended}

1. **Başlatma (Bootstrap).** Giriş noktasını `Application.create` içine
   taşıyın; eski sağlayıcıları `providers: [[TOKEN, { useValue: ... }]]`
   aracılığıyla köprüleyin.
2. **Tek modül.** Düşük riskli bir özellik modülü seçin; controller'ı
   `@Service` olarak, DTO'ları Zod şemalarına, guard'ları `@Auth` olarak
   dönüştürün.
3. **Yaşam döngüsü.** `OnModuleInit` adını `OnInit` olarak değiştirin vb.
4. **Hatalar.** `HttpException` örneklerini `Errors` ad alanıyla değiştirin.
5. **Yapılandırma / günlükleme.** `@nestjs/config` ve `Logger` bağımlılıklarını
   kaldırın — yerleşik karşılıkları otomatik olarak yüklenir.
6. **Modül modül tekrarlayın.** Boğucu incir (strangler-fig) yaklaşımı — ani
   toplu geçiş yok.

## Kazandıklarınız {#what-you-gain}

- **Taşıma katmanından bağımsız RPC.** İşleyicileri (handler) çoğaltmadan
  HTTP / WS / TCP / Unix üzerinden aynı servis.
- **Yerleşik zaman serisi metrikleri.** prom-client gerekmez; yerleşik
  depolama arka uçları.
- **Uçtan uca tipli hatalar.** Hatalar durum kodları olarak değil, sınıflar
  olarak taşınır.
- **İsteğe bağlı modül paketleri.** Seçilen modülü ve bildirilen
  bağımlılıklarını kurun. Titan çekirdeği günlükleme, doğrulama ve taşıma
  katmanlarını kendisi içerir.

## Neler farklı (daha iyi ya da kötü değil, yalnızca farklı) {#whats-different-not-better-or-worse-just-different}

- **Doğrulama class-validator değil, Zod'dur.** Kod tabanınızda yoğun biçimde
  sınıf dekoratörlü DTO'lar varsa yeniden yazım ciddi bir iştir.
- **`@Get('/path')` semantiği yoktur.** Önce RPC (RPC-first) yaklaşımı, URL
  rotaları yerine servis metotları cinsinden düşünmek anlamına gelir.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (reason argümanı yoktur; `{ reason, details }` için `ApplicationEvent.ShutdownStart`
  olayına abone olun)** — biraz farklı bir API.

## Ayrıca bakınız {#see-also}

- [Kavramlar / Tasarım İlkeleri](../concepts/design-principles.md)
- [Tarifler / API servis yığını](../recipes/api-service.md) — standart
  NestJS REST API'sinin Titan karşılığı
