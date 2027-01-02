---
sidebar_position: 2
id: "tr/titan/migrations/from-nestjs"
slug: "/tr/docs/titan/migrations/from-nestjs"
title: "NestJS'ten Geçiş"
description: "NestJS'ten Titan'a kavram kavram eşleştirme."
locale: "tr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# NestJS'ten Geçiş {#from-nestjs}

NestJS ve Titan, dekoratör tabanlı ve konteyner merkezli bir yaklaşımı
paylaşır — kavramların çoğu birebir eşleşir. Asıl farklar Titan'ın
farklı kararlar aldığı noktalarda ortaya çıkar; bu sayfa, çerçeveyle
ters düşmemeniz için bu farkları açıkça belirtir.

## Bir bakışta {#at-a-glance}

| NestJS                              | Titan                                              | Not                                  |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Aynı yapı                            |
| `@Injectable()`                     | `@Injectable()`                                    | Aynı                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP rotası değil, RPC sözleşmesi    |
| `@Get()` / `@Post()` vb.            | `@Public()`                                        | Taşıma katmanından bağımsız dışa açma |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Aynı                                 |
| `@Optional()`                       | `@Optional()`                                      | Aynı                                 |
| `@Global()`                         | `@Global()` + DynamicModule üzerinde `global: true` | Her ikisi de mevcut                  |
| `OnModuleInit`                      | `OnInit` (sağlayıcılarda `onInit()`)               | Biraz farklı adlandırma              |
| `OnModuleDestroy`                   | `OnDestroy` (sağlayıcılarda `onDestroy()` / `dispose()`) | Biraz farklı adlandırma          |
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
| Guard'lar (`@UseGuards`)            | `@Auth(...)` veya Netron üzerinden ara katman      | Kimlik doğrulamaya özgü yüzey        |
| Interceptor'lar                     | RPC ara katmanı (çağrı başına) + DI ara katmanı (çözümleme başına) | İki ayrı katman          |
| Pipe'lar (`@UsePipes`)              | Sınıf düzeyinde `@Contract(...)` (otomatik RPC girdi doğrulaması) / `ValidationMiddleware` ile `@Validate` | class-validator yerine Zod şemaları |
| Filtreler (`@UseFilters`)           | Hata sınıfı hiyerarşisi + ara katman               | Hatalar olay değil, değerdir         |

## En büyük fark — denetleyiciler ve servisler {#the-biggest-delta--controllers-vs-services}

En büyük zihinsel değişim: NestJS denetleyicileri (controllers) HTTP
farkındalığına sahiptir (`@Get`, `@Post`, `@Param`, `@Body`). Titan'ın
`@Service` yapısı ise **taşıma katmanından bağımsızdır**. Aynı servis
sınıfına HTTP, WebSocket, TCP ve Unix üzerinden erişilebilir — çerçeve,
taşıma katmanından bağımsız olarak isteği aynı metot gövdesine yönlendirir.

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

URL'ler ve parametre eşlemeleri artık sözleşmenin bir parçası değildir.
İstemciler doğrudan `users.findById('u_42')` çağrısı yapar — iletişim
biçimi (wire format) çerçevenin sorumluluğundadır.

→ Tüm sözleşme semantiği için [Netron / Servisler](../netron/services.md)
sayfasına bakın.

## Yaşam döngüsü kancaları {#lifecycle-hooks}

| NestJS arayüzü               | Titan karşılığı                                        | Ne zaman tetiklenir                     |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service` üzerinde `onInit()`) | Oluşturma sonrasında, başlatmadan önce |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Sağlayıcı `onInit` çağrıları tamamlandığında |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | `app.stop()` sırasında (önce `app.onStop()`, ardından sağlayıcı `onDestroy()`, ardından ters sırada modül `onStop()`) |
| `OnModuleDestroy`            | `OnDestroy` (sağlayıcılarda `onDestroy()` / `dispose()`) | `app.stop()` sırasında `app.onStop()` sonrasında ve modül `onStop(app)` çağrısından **önce** |

Nexus DI'ın `onInit()` ve `onDestroy()` / `dispose()` metotlarını
yalnızca `@Injectable()` / `@Service()` sağlayıcılarında çağırdığına
dikkat edin — `onStart(app)` ve `onStop(app)` metotlarını `@Module`
sınıflarına ekleyin ya da `app.onStart()` / `app.onStop()` geri
çağırmalarını kaydedin. Ne modül `onStop(app)` ne de `app.onStop(() => ...)`
`ShutdownReason` bilgisini alır; kapanma nedenine ihtiyaç duyduğunuzda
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

Titan ise Zod kullanır (`@omnitron-dev/titan/validation` üzerinden yeniden
dışa aktarılır):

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

Şemanın **kendisi** tiptir. Ayrı bir DTO sınıfı yoktur; dekoratör
karmaşası yoktur; `z.infer` size derleme zamanında kesin tipler sunar.

→ [Doğrulama / Sözleşmeler](../validation/contracts.md)

## Hatalar — istisna filtreleri → tipli hatalar {#errors--exception-filters--typed-errors}

NestJS hataları filtreler aracılığıyla yakalar:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan'da hatalar tipli `TitanError` değerleridir; çerçeve bunları
`code`, `httpStatus` ve `details` alanlarını koruyarak ağ üzerinden
serileştirir.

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

Filtre sınıflarına gerek yoktur. Hata sınıfının kendisi iletişim sözleşmesidir.

→ [Hatalar](../errors/overview.md)

## DI kapsamları {#di-scopes}

| NestJS kapsamı     | Titan karşılığı (Nexus) |
| ------------------ | ----------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`       |
| `Scope.REQUEST`    | `Scope.Request`         |
| `Scope.TRANSIENT`  | `Scope.Transient`       |
| (karşılığı yok)    | `Scope.Scoped`          |

Ayrıca Titan'ın [bağlamsal enjeksiyon](../di/contextual-injection.md)
özelliği vardır — tek bir token, birden fazla sağlayıcı ve istek
bağlamına göre seçim. Bu özellik, Titan'da NestJS'in istek kapsamlı
sağlayıcılarına en yakın karşılıktır ancak daha fazlasını kapsar
(kiracı başına, özellik bayrağı başına, ortam başına).

## Guard'lar / ara katman {#guards--middleware}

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

Ya da RPC ara katmanını global olarak kaydedin. Ara katman, HTTP
sunucusunun `MiddlewarePipeline` yapısına kaydedilen yalın bir
`(ctx, next)` fonksiyonudur (`netron.use()` yoktur); HTTP sunucusu
kimlik doğrulamayı zaten bağlar — gerisini uygulama başlatma aşaması
ekler:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Ara Katmanlar](../netron/middleware.md) ve
[Netron / Kimlik Doğrulama](../netron/authentication.md)

## Modül yardımcıları {#module-helpers}

NestJS, testler için `Test.createTestingModule()` gibi yardımcılara
sahiptir. Titan'da bir modül tarafından zaten kaydedilmiş bir sağlayıcıyı
geçersiz kılmak için `app.start()` öncesinde
`app.register(token, def, { override: true })` kullanın, bir test modülü
oluşturun veya `@omnitron-dev/testing/titan` içinden `createTestModule`
kullanın (`Application.create({ providers })` çağrısının kök sağlayıcıları
`{ override: true }` olmadan eklediğini ve `modules` tarafından zaten
kaydedilmiş token'lar için `DuplicateRegistrationError` fırlattığını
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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [Test / DI Geçersiz Kılmaları](../testing/di-overrides.md)

## Geçiş sırası — önerilen {#migration-order--recommended}

1. **Başlatma (Bootstrap).** Giriş noktasını `Application.create` içine
   taşıyın; eski sağlayıcıları `providers: [[TOKEN, { useValue: ... }]]`
   ile köprüleyin.
2. **Tek bir modül.** Düşük riskli bir özellik modülü seçin; denetleyiciyi
   → `@Service`, DTO'ları → Zod, guard'ları → `@Auth` yapısına dönüştürün.
3. **Yaşam döngüsü.** `OnModuleInit` → `OnInit` vb. olacak şekilde
   yeniden adlandırın.
4. **Hatalar.** `HttpException` örneklerini `Errors` ad alanıyla
   değiştirin.
5. **Yapılandırma / günlükleme.** `@nestjs/config` ve `Logger`
   bağımlılıklarını kaldırın — yerleşik karşılıkları otomatik olarak
   yüklenir.
6. **Modül modül tekrarlayın.** Boğucu incir (strangler-fig) yaklaşımı —
   tek seferde büyük geçiş yapmayın.

## Neler kazanırsınız {#what-you-gain}

- **Taşıma katmanından bağımsız RPC.** İşleyicileri tekrarlamadan aynı
  servisi HTTP / WS / TCP / Unix üzerinden sunma.
- **Yerleşik zaman serisi metrikleri.** prom-client gerekmez; yerleşik
  depolama arka uçları mevcuttur.
- **Uçtan uca tipli hatalar.** Hatalar ham durum kodları yerine `code`,
  `httpStatus` ve `details` alanları korunmuş tipli `TitanError`
  örnekleri olarak iletilir.
- **İsteğe bağlı modül paketleri.** Yalnızca seçilen modülü ve tanımlı
  bağımlılıklarını kurun. Titan çekirdeği günlükleme, doğrulama ve
  taşıma katmanlarını zaten içerir.

## Neler farklı (daha iyi ya da kötü değil, yalnızca farklı) {#whats-different-not-better-or-worse-just-different}

- **Doğrulama class-validator değil, Zod'dur.** Kod tabanınız yoğun
  biçimde sınıf dekoratörlü DTO'lardan oluşuyorsa yeniden yazım gerçek
  bir emek gerektirir.
- **`@Get('/path')` semantiği yoktur.** RPC öncelikli yaklaşım, URL
  rotaları yerine servis metotları cinsinden düşünmek anlamına gelir.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (neden argümanı almaz; `{ reason, details }` için
  `ApplicationEvent.ShutdownStart` olayına abone olun)** — biraz farklı
  bir API.

## Ayrıca bkz. {#see-also}

- [Kavramlar / Tasarım İlkeleri](../concepts/design-principles.md)
- [Tarifler / API servis yığını](../recipes/api-service.md) — klasik
  NestJS REST API'sinin Titan karşılığı
