---
sidebar_position: 2
id: "tr/titan/migrations/from-nestjs"
slug: "/tr/docs/titan/migrations/from-nestjs"
title: "NestJS'ten Geçiş"
description: "NestJS'ten Titan'a kavram bazlı eşleştirme."
locale: "tr"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# NestJS'ten Geçiş {#from-nestjs}

NestJS ve Titan; dekoratör odaklı, konteyner merkezli bir yaklaşımı paylaşır — kavramların çoğu birebir eşleşir. Gerçek farklar, Titan'ın farklı kararlar aldığı noktalardadır; bu sayfa, çerçeveyle ters düşmemeniz için bu farkları açıkça ortaya koyar.

## Bir bakışta {#at-a-glance}

| NestJS | Titan | Not |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()` | `@Module()` | Aynı yapı |
| `@Injectable()` | `@Injectable()` | Aynı |
| `@Controller()` | `@Service({ name, version })` | HTTP rotası değil, RPC sözleşmesi |
| `@Get()` / `@Post()` vb. | `@Public()` | Aktarım katmanından bağımsız dışa açma |
| `@Inject(TOKEN)` | `@Inject(TOKEN)` | Aynı |
| `@Optional()` | `@Optional()` | Aynı |
| `@Global()` | `@Global()` + `DynamicModule` üzerinde `global: true` | İkisi de mevcut |
| `OnModuleInit` | `OnInit` | Biraz farklı ad |
| `OnModuleDestroy` | `OnDestroy` | Biraz farklı ad |
| `OnApplicationBootstrap` | `OnStart` | Biraz farklı ad |
| `OnApplicationShutdown` | `OnStop` | Sonlandırma için ayrıca `OnDestroy` |
| `ModuleRef.get()` | `app.resolve(Token)` veya `container.resolve(Token)` | Aynı mantık |
| `DynamicModule` | `DynamicModule` | Aynı yapı |
| `forRoot / forRootAsync` | `forRoot / forRootAsync` | Aynı kalıplar |
| `HttpException` / `RpcException` | `TitanError` ve alt sınıfları | Farklı hiyerarşi |
| `ConfigModule` (`@nestjs/config`) | `ConfigModule` (yerleşik) | Benzer, çoklu kaynak birleştirme |
| `Logger` | `LoggerService` (yerleşik, pino tabanlı) | 4 seviye |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`) | Aynı `@Cron` / `@Interval` kalıbı |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`) | Yerleşik çok katmanlı (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`) | Üç algoritma |
| `BullModule` / `BullMQModule` | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Farklı ayrıştırma |
| Guard'lar (`@UseGuards`) | `@Auth(...)` veya Netron üzerinden ara katman | Kimlik doğrulamaya özgü yüzey |
| Interceptor'lar | RPC ara katmanı (çağrı başına) + DI ara katmanı (çözümleme başına) | İki ayrı katman |
| Pipe'lar (`@UsePipes`) | `@Validate({ input: schema })` / `@Contract(...)` | `class-validator` yerine Zod şemaları |
| Filter'lar (`@UseFilters`) | Hata sınıfı hiyerarşisi + ara katman | Hatalar olay değil, değerdir |

## En büyük fark — controller'lar ve servisler {#the-biggest-delta--controllers-vs-services}

En büyük zihinsel değişim şudur: NestJS controller'ları HTTP farkındalığına sahiptir (`@Get`, `@Post`, `@Param`, `@Body`). Titan'ın `@Service` yapısı ise **aktarım katmanından bağımsızdır**. Aynı servis sınıfına HTTP, WebSocket, TCP ve Unix üzerinden erişilebilir — çerçeve, protokolden bağımsız olarak aynı metot gövdesine yönlendirme yapar.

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

URL'ler ve parametre eşlemeleri artık sözleşmenin bir parçası değildir. İstemciler doğrudan `users.findById('u_42')` çağrısı yapar — iletişim biçimi çerçevenin sorumluluğundadır.

→ Sözleşme semantiğinin tamamı için [Netron / Servisler](../netron/services.md) sayfasına bakın.

## Yaşam döngüsü kancaları {#lifecycle-hooks}

| NestJS arayüzü | Titan arayüzü | Tetiklenme zamanı |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit` | `OnInit` | Oluşturmadan sonra, başlatmadan önce |
| `OnApplicationBootstrap` | `OnStart` | Tüm `onInit` çağrıları tamamlandığında |
| `OnApplicationShutdown(sig)` | `OnStop` | `app.stop()` çağrısında (ters bağımlılık sırasıyla) |
| `OnModuleDestroy` | `OnDestroy` | Son temizlik aşaması |

Mevcut kancalarınızı buna göre eşleştirin. `OnApplicationShutdown` üzerindeki `signal` argümanı bir `ShutdownReason` olur — ancak `OnStop` arayüz metodu argüman almaz. Nedene ihtiyacınız varsa, nedeni alan `app.onStop((reason, details) => …)` üzerinden bir kapatma işleyicisi kaydedin.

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

Şemanın **kendisi** tiptir. Ayrı bir DTO sınıfı yoktur; dekoratör karmaşası yoktur; `z.infer` size kesin derleme zamanı tiplerini verir.

→ [Doğrulama / Sözleşmeler](../validation/contracts.md)

## Hatalar — istisna filtreleri → tipli hatalar {#errors--exception-filters--typed-errors}

NestJS hataları filtreler aracılığıyla yakalar:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan'da hatalar değerdir; çerçeve bunları sınıfları bozulmadan ağ üzerinden serileştirir.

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

| NestJS kapsamı | Titan karşılığı (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT` | `Scope.Singleton` |
| `Scope.REQUEST` | `Scope.Request` |
| `Scope.TRANSIENT` | `Scope.Transient` |
| (karşılığı yok) | `Scope.Scoped` |

Buna ek olarak Titan'ın [bağlamsal enjeksiyon](../di/contextual-injection.md) özelliği vardır — tek bir token, birden fazla sağlayıcı ve istek bağlamına göre seçim. Bu, Titan'da NestJS'in istek kapsamlı sağlayıcılarına en yakın mekanizmadır ancak daha fazlasını kapsar (kiracı başına, özellik bayrağı başına, ortam başına).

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

Veya RPC ara katmanını genel olarak kaydedin. Ara katman, HTTP sunucusunun `MiddlewarePipeline` yapısına kaydedilen düz bir `(ctx, next)` fonksiyonudur (`netron.use()` yoktur); HTTP sunucusu kimlik doğrulamayı zaten bağlar — uygulama önyüklemesi geri kalanını ekler:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Ara Katman](../netron/middleware.md) ve [Netron / Kimlik Doğrulama](../netron/authentication.md)

## Modül yardımcıları {#module-helpers}

NestJS'te testler için `Test.createTestingModule()` gibi yardımcılar bulunur. Titan ise bir sağlayıcıyı **en son** kaydederek geçersiz kılar — `Application.create` metoduna `providers` demet (tuple) dizisini geçirin; girdiler modüllerin kendi sağlayıcılarından sonra bağlanır, dolayısıyla bir token için yapılan son kayıt geçerli olur:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [Test / DI Geçersiz Kılmaları](../testing/di-overrides.md)

## Önerilen geçiş sırası {#migration-order--recommended}

1. **Önyükleme.** Giriş noktasını `Application.create` içine taşıyın; eski sağlayıcıları `providers: [[TOKEN, { useValue: ... }]]` üzerinden köprüleyin.
2. **Tek bir modül.** Düşük riskli bir özellik modülü seçin; controller → `@Service`, DTO'lar → Zod, guard'lar → `@Auth` dönüşümünü yapın.
3. **Yaşam döngüsü.** `OnModuleInit` → `OnInit` vb. yeniden adlandırmaları yapın.
4. **Hatalar.** `HttpException` örneklerini `Errors` ad alanıyla değiştirin.
5. **Yapılandırma / günlükleme.** `@nestjs/config` ve `Logger` kullanımlarını kaldırın — yerleşik karşılıkları otomatik olarak yüklenir.
6. **Modül modül tekrarlayın.** Strangler-fig yaklaşımı — tek seferde büyük değişim yok.

## Kazandıklarınız {#what-you-gain}

- **Aktarım katmanından bağımsız RPC.** İşleyicileri kopyalamadan aynı servisi HTTP / WS / TCP / Unix üzerinden sunma.
- **Yerleşik zaman serisi metrikleri.** `prom-client` gerekmez; yerleşik depolama arka uçları mevcuttur.
- **Uçtan uca tipli hatalar.** Hatalar durum kodları olarak değil, sınıflar olarak taşınır.
- **İsteğe bağlı modül paketleri.** Yalnızca seçilen modülü ve bildirilen bağımlılıklarını kurun. Titan çekirdeğinin kendisi günlükleme, doğrulama ve aktarım katmanlarını içerir.

## Farklı olanlar (daha iyi ya da kötü değil, sadece farklı) {#whats-different-not-better-or-worse-just-different}

- **Doğrulama `class-validator` değil Zod iledir.** Kod tabanınız yoğun şekilde sınıf dekoratörlü DTO'lardan oluşuyorsa, yeniden yazım ciddi bir iştir.
- **`@Get('/path')` semantiği yoktur.** RPC öncelikli yaklaşım, URL rotaları yerine servis metotları cinsinden düşünmek anlamına gelir.
- **`OnApplicationShutdown(signal)` → `OnStop` (argümansız); `ShutdownReason`, `app.onStop((reason, details) => …)` üzerinden kaydedilen işleyicilere iletilir** — biraz farklı bir API.

## Ayrıca bakınız {#see-also}

- [Kavramlar / Tasarım İlkeleri](../concepts/design-principles.md)
- [Reçeteler / API servis yığını](../recipes/api-service.md) — standart NestJS REST API'sinin Titan karşılığı
