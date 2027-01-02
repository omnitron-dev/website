---
sidebar_position: 2
id: "pl/titan/migrations/from-nestjs"
slug: "/pl/docs/titan/migrations/from-nestjs"
title: "Migracja z NestJS"
description: "Mapowanie pojęć z NestJS na framework Titan."
locale: "pl"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# Migracja z NestJS {#from-nestjs}

NestJS i Titan opierają się na tym samym podejściu opartym na dekoratorach i kontenerze DI — większość pojęć ma bezpośrednie odpowiedniki. Rzeczywiste różnice wynikają z miejsc, w których Titan przyjął odmienne założenia projektowe; na tej stronie zostały one wyraźnie wskazane, abyś nie walczył z frameworkiem.

## Szybkie porównanie {#at-a-glance}

| NestJS                              | Titan                                              | Uwagi                                |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Ten sam kształt                      |
| `@Injectable()`                     | `@Injectable()`                                    | Bez zmian                            |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrakt RPC, nie trasa HTTP         |
| `@Get()` / `@Post()` itd.           | `@Public()`                                        | Ekspozycja niezależna od transportu  |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Bez zmian                            |
| `@Optional()`                       | `@Optional()`                                      | Bez zmian                            |
| `@Global()`                         | `@Global()` + `global: true` w DynamicModule       | Dostępne obie opcje                  |
| `OnModuleInit`                      | `OnInit` (`onInit()` na dostawcach)                | Nieco inna nazwa                     |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` na dostawcach) | Nieco inna nazwa                |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Poziom modułu / aplikacji (nie dostawców) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Poziom modułu / aplikacji (nie dostawców) |
| `ModuleRef.get()`                   | `app.resolve(Token)` lub `container.resolve(Token)` | Ta sama idea                        |
| `DynamicModule`                     | `DynamicModule`                                    | Ten sam kształt                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Te same wzorce                       |
| `HttpException` / `RpcException`    | `TitanError` i podklasy                            | Inna hierarchia                      |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (wbudowany)                         | Podobny, łączenie wielu źródeł       |
| `Logger`                            | `LoggerService` (wbudowany, oparty na pino)        | 6 poziomów (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Ten sam wzorzec `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natywny wielopoziomowy (L1/L2)       |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Trzy algorytmy                       |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Inna dekompozycja             |
| Guards (`@UseGuards`)               | `@Auth(...)` lub middleware przez Netron           | Interfejs dedykowany do uwierzytelniania |
| Interceptors                        | Middleware RPC (per wywołanie) + middleware DI (per rozwiązanie) | Dwie odrębne warstwy |
| Pipes (`@UsePipes`)                 | `@Contract(...)` na poziomie klasy (automatyczna walidacja wejścia RPC) / `@Validate` z `ValidationMiddleware` | Schematy Zod zamiast class-validator |
| Filters (`@UseFilters`)             | Hierarchia klas błędów + middleware                | Błędy są wartościami, nie zdarzeniami |

## Największa różnica — kontrolery a serwisy {#the-biggest-delta--controllers-vs-services}

Największa zmiana sposobu myślenia: kontrolery w NestJS są ściśle powiązane z HTTP (`@Get`, `@Post`, `@Param`, `@Body`). `@Service` w frameworku Titan jest **niezależny od transportu**. Ta sama klasa serwisu jest osiągalna przez HTTP, WebSocket, TCP oraz Unix — framework kieruje wywołania do tej samej metody niezależnie od protokołu.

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

Adresy URL i mapowanie parametrów nie są już częścią kontraktu. Klienci wywołują bezpośrednio `users.findById('u_42')` — formatem przesyłania danych w sieci zajmuje się framework.

→ Pełną semantykę kontraktów znajdziesz w [Netron / Serwisy](../netron/services.md).

## Hooki cyklu życia {#lifecycle-hooks}

| Interfejs NestJS             | Odpowiednik w Titan                                    | Kiedy się wykonuje                      |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` na `@Injectable` / `@Service`)    | Po utworzeniu instancji, przed startem  |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Po zakończeniu `onInit` wszystkich dostawców |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Podczas `app.stop()` (najpierw `app.onStop()`, następnie `onDestroy()` dostawców, a potem `onStop()` modułów w odwrotnej kolejności) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` na dostawcach) | Podczas `app.stop()` po `app.onStop()` i **przed** `onStop(app)` modułów |

Pamiętaj, że Nexus DI wywołuje `onInit()` oraz `onDestroy()` / `dispose()` wyłącznie na dostawcach oznaczonych jako `@Injectable()` / `@Service()` — metody `onStart(app)` i `onStop(app)` umieszczaj w klasach `@Module` lub rejestruj wywołania zwrotne przez `app.onStart()` / `app.onStop()`. Ani `onStop(app)` na module, ani `app.onStop(() => ...)` nie otrzymują argumentu `ShutdownReason`; jeśli potrzebujesz poznać powód zamknięcia aplikacji, zasubskrybuj zdarzenie `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`.

→ [Aplikacja / Cykl życia](../application/lifecycle.md)

## Walidacja — class-validator → Zod {#validation--class-validator--zod}

W NestJS powszechnie używa się `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan korzysta z biblioteki Zod (reeksportowanej z `@omnitron-dev/titan/validation`):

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

Schemat **jest** jednocześnie typem. Bez osobnej klasy DTO i bez natłoku dekoratorów; `z.infer` daje dokładnie określone typy na etapie kompilacji.

→ [Walidacja / Kontrakty](../validation/contracts.md)

## Błędy — filtry wyjątków → typowane błędy {#errors--exception-filters--typed-errors}

NestJS przechwytuje błędy za pomocą filtrów:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: błędy są typowanymi wartościami `TitanError`; framework serializuje je przez sieć, zachowując ich `code`, `httpStatus` oraz `details`.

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

Klasy filtrów nie są potrzebne. Sama klasa błędu stanowi kontrakt sieciowy.

→ [Błędy](../errors/overview.md)

## Zakresy DI {#di-scopes}

| Zakres NestJS      | Odpowiednik w Titan (Nexus) |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| (brak odpowiednika) | `Scope.Scoped`             |

Dodatkowo Titan oferuje [wstrzykiwanie kontekstowe](../di/contextual-injection.md) — jeden token i wielu dostawców wybieranych na podstawie kontekstu żądania. To najbliższy odpowiednik dostawców o zakresie żądania z NestJS, ale o znacznie szerszym zastosowaniu (per tenant, per flaga funkcji, per środowisko).

## Guardy / middleware {#guards--middleware}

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

Możesz też zarejestrować middleware RPC globalnie. Middleware to zwykła funkcja `(ctx, next)` rejestrowana w potoku `MiddlewarePipeline` serwera HTTP (nie ma metody `netron.use()`); serwer HTTP ma już wpięte uwierzytelnianie — konfiguracja startowa aplikacji dodaje resztę:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) oraz [Netron / Uwierzytelnianie](../netron/authentication.md)

## Pomocnicze narzędzia modułów {#module-helpers}

NestJS udostępnia w testach pomocniki takie jak `Test.createTestingModule()`. W Titan dostawcę zarejestrowanego już przez moduł możesz nadpisać przed wywołaniem `app.start()` za pomocą `app.register(token, def, { override: true })`, modułu testowego lub `createTestModule` z `@omnitron-dev/testing/titan` (zwróć uwagę, że `Application.create({ providers })` dodaje dostawców głównych bez `{ override: true }` i rzuca `DuplicateRegistrationError` dla tokenów zarejestrowanych już przez `modules`):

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

→ [Testowanie / Nadpisywanie DI](../testing/di-overrides.md)

## Kolejność migracji — zalecana {#migration-order--recommended}

1. **Inicjalizacja.** Przenieś punkt wejścia do `Application.create`; dotychczasowych dostawców podepnij przez `providers: [[TOKEN, { useValue: ... }]]`.
2. **Jeden moduł.** Wybierz mało krytyczny moduł funkcyjny; zamień kontroler → `@Service`, DTO → Zod, guardy → `@Auth`.
3. **Cykl życia.** Zmień nazwy `OnModuleInit` → `OnInit` itd.
4. **Błędy.** Zastąp instancje `HttpException` przestrzenią nazw `Errors`.
5. **Konfiguracja / logowanie.** Usuń `@nestjs/config` oraz `Logger` — wbudowane odpowiedniki są ładowane automatycznie.
6. **Powtarzaj moduł po module.** Wzorzec strangler-fig — bez rewolucji na raz.

## Co zyskujesz {#what-you-gain}

- **RPC niezależne od transportu.** Ten sam serwis przez HTTP / WS / TCP / Unix bez duplikowania handlerów.
- **Natywne metryki szeregów czasowych.** Bez prom-client; wbudowane backendy pamięci masowej.
- **Typowane błędy end-to-end.** Błędy podróżują jako typowane instancje `TitanError` z nienaruszonymi polami `code`, `httpStatus` i `details`, zamiast surowych kodów statusu.
- **Opcjonalne pakiety modułów.** Instalujesz tylko wybrany moduł i jego zadeklarowane zależności. Sam rdzeń Titan zawiera już logowanie, walidację i transporty.

## Co jest inne (nie lepsze ani gorsze, po prostu inne) {#whats-different-not-better-or-worse-just-different}

- **Walidacja opiera się na Zod, a nie na class-validator.** Jeśli Twoja baza kodu intensywnie korzysta z DTO udekorowanych klasowo, przepisanie ich będzie wymagało realnego nakładu pracy.
- **Brak semantyki `@Get('/path')`.** Podejście RPC-first oznacza myślenie w kategoriach metod serwisu, a nie tras URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (bez argumentu powodu; zasubskrybuj `ApplicationEvent.ShutdownStart`, aby otrzymać `{ reason, details }`)** — nieco inne API.

## Zobacz również {#see-also}

- [Koncepcje / Zasady projektowe](../concepts/design-principles.md)
- [Przepisy / Stos serwisu API](../recipes/api-service.md) — odpowiednik klasycznego REST API z NestJS w frameworku Titan
