---
sidebar_position: 2
id: "pl/titan/migrations/from-nestjs"
slug: "/pl/docs/titan/migrations/from-nestjs"
title: "Migracja z NestJS"
description: "Mapowanie poszczególnych koncepcji z NestJS na Titan."
locale: "pl"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# Migracja z NestJS {#from-nestjs}

NestJS i Titan dzielą podejście oparte na dekoratorach i kontenerze DI — większość koncepcji ma bezpośrednie odpowiedniki. Istotne różnice wynikają z odmiennych decyzji projektowych w Titan; na tej stronie wskazujemy je wprost, abyś nie musiał walczyć z frameworkiem.

## W skrócie {#at-a-glance}

| NestJS                              | Titan                                              | Uwaga                                |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | Ta sama struktura                    |
| `@Injectable()`                     | `@Injectable()`                                    | Tak samo                             |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrakt RPC, a nie trasa HTTP       |
| `@Get()` / `@Post()` itp.           | `@Public()`                                        | Ekspozycja niezależna od transportu  |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Tak samo                             |
| `@Optional()`                       | `@Optional()`                                      | Tak samo                             |
| `@Global()`                         | `@Global()` + `global: true` w DynamicModule       | Oba warianty dostępne                |
| `OnModuleInit`                      | `OnInit` (`onInit()` na providerach)               | Nieco inna nazwa                     |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` na providerach) | Nieco inna nazwa               |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Poziom modułu / aplikacji (nie providerów) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Poziom modułu / aplikacji (nie providerów) |
| `ModuleRef.get()`                   | `app.resolve(Token)` lub `container.resolve(Token)` | Ta sama idea                        |
| `DynamicModule`                     | `DynamicModule`                                    | Ta sama struktura                    |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Te same wzorce                       |
| `HttpException` / `RpcException`    | `TitanError` i podklasy                            | Inna hierarchia                      |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (wbudowany)                         | Podobny, łączenie wielu źródeł       |
| `Logger`                            | `LoggerService` (wbudowany, oparty na pino)        | 6 poziomów (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Ten sam wzorzec `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)             | Natywny wielopoziomowy cache (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)     | Trzy algorytmy                       |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Inna dekompozycja             |
| Guardy (`@UseGuards`)               | `@Auth(...)` lub middleware przez Netron           | Warstwa dedykowana uwierzytelnianiu  |
| Interceptory                        | Middleware RPC (per wywołanie) + middleware DI (per rozwiązanie zależności) | Dwie odrębne warstwy |
| Pipe'y (`@UsePipes`)                | `@Contract(...)` na poziomie klasy (automatyczna walidacja wejścia RPC) / `@Validate` z `ValidationMiddleware` | Schematy Zod zamiast class-validator |
| Filtry (`@UseFilters`)              | Hierarchia klas błędów + middleware                | Błędy są wartościami, nie zdarzeniami |

## Największa różnica — kontrolery a serwisy {#the-biggest-delta--controllers-vs-services}

Największa zmiana sposobu myślenia: kontrolery w NestJS są świadome
protokołu HTTP (`@Get`, `@Post`, `@Param`, `@Body`). Dekorator
`@Service` w Titan jest **niezależny od transportu**. Ta sama klasa
serwisu jest dostępna przez HTTP, WebSocket, TCP oraz Unix — framework
kieruje wywołania do tego samego ciała metody niezależnie od
protokołu.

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

Adresy URL i mapowanie parametrów nie są już częścią kontraktu.
Klienci wywołują `users.findById('u_42')` bezpośrednio — format
przesyłania danych po sieci jest sprawą frameworka.

→ Pełną semantykę kontraktów znajdziesz w sekcji
[Netron / Serwisy](../netron/services.md).

## Hooki cyklu życia {#lifecycle-hooks}

| Interfejs NestJS             | Odpowiednik w Titan                                    | Kiedy się uruchamia                     |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` na `@Injectable` / `@Service`)    | Po utworzeniu instancji, przed startem  |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Po zakończeniu `onInit` providerów      |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Przy `app.stop()` (w odwrotnej kolejności) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` na providerach) | Końcowa faza zwalniania kontenera DI  |

Zwróć uwagę, że kontener DI Nexus wywołuje `onInit()` oraz
`onDestroy()` / `dispose()` wyłącznie na providerach `@Injectable()` /
`@Service()` — metody `onStart(app)` i `onStop(app)` umieszczaj w
klasach `@Module` lub rejestruj callbacki `app.onStart()` /
`app.onStop()`. Ani modułowe `onStop(app)`, ani
`app.onStop(() => ...)` nie otrzymuje `ShutdownReason`; jeśli
potrzebujesz przyczyny zatrzymania, zasubskrybuj zdarzenie
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`.

→ [Aplikacja / Cykl życia](../application/lifecycle.md)

## Walidacja — class-validator → Zod {#validation--class-validator--zod}

W NestJS zazwyczaj używa się `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan korzysta z biblioteki Zod (reeksportowanej z
`@omnitron-dev/titan/validation`):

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

Schemat **jest** typem. Bez osobnej klasy DTO i bez natłoku
dekoratorów; `z.infer` daje dokładne typy w czasie kompilacji.

→ [Walidacja / Kontrakty](../validation/contracts.md)

## Błędy — filtry wyjątków → typowane błędy {#errors--exception-filters--typed-errors}

NestJS przechwytuje błędy za pomocą filtrów:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: błędy są wartościami; framework serializuje je w sieci
z zachowaniem ich klasy.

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

Nie są potrzebne żadne klasy filtrów. Sama klasa błędu stanowi
kontrakt sieciowy.

→ [Błędy](../errors/overview.md)

## Zakresy DI {#di-scopes}

| Zakres NestJS      | Odpowiednik w Titan (Nexus) |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| (brak odpowiednika) | `Scope.Scoped`             |

Dodatkowo Titan oferuje
[wstrzykiwanie kontekstowe](../di/contextual-injection.md) — jeden
token, wiele providerów, wybieranych na podstawie kontekstu żądania.
To najbliższy odpowiednik providerów o zakresie żądania z NestJS, ale
o szerszych możliwościach (per tenant, per feature flag, per
środowisko).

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

Lub zarejestruj middleware RPC globalnie. Middleware to zwykła funkcja
`(ctx, next)` rejestrowana w `MiddlewarePipeline` serwera HTTP (nie ma
`netron.use()`); serwer HTTP ma już podłączone uwierzytelnianie —
etap uruchamiania aplikacji (bootstrap) dodaje resztę:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) oraz
[Netron / Uwierzytelnianie](../netron/authentication.md)

## Helpery modułów {#module-helpers}

NestJS udostępnia w testach helpery takie jak
`Test.createTestingModule()`. W Titan możesz nadpisać providera
zarejestrowanego już przez moduł za pomocą
`app.register(token, def, { override: true })` przed wywołaniem
`app.start()`, użyć modułu testowego albo `createTestModule` z
`@omnitron-dev/testing/titan` (pamiętaj, że
`Application.create({ providers })` dodaje root providery bez
`{ override: true }` i rzuca `DuplicateRegistrationError` dla tokenów
już zarejestrowanych przez `modules`):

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

→ [Testowanie / Nadpisywanie w DI](../testing/di-overrides.md)

## Zalecana kolejność migracji {#migration-order--recommended}

1. **Bootstrap.** Przenieś punkt wejścia do `Application.create`;
   połącz starsze providery przez `providers: [[TOKEN, { useValue: ... }]]`.
2. **Jeden moduł.** Wybierz moduł funkcjonalny o niskim ryzyku; zamień
   kontroler na `@Service`, klasy DTO na Zod, a guardy na `@Auth`.
3. **Cykl życia.** Zmień nazwy `OnModuleInit` → `OnInit` itd.
4. **Błędy.** Zastąp instancje `HttpException` przestrzenią nazw
   `Errors`.
5. **Konfiguracja / logowanie.** Usuń `@nestjs/config` oraz `Logger` —
   wbudowane odpowiedniki ładują się automatycznie.
6. **Powtarzaj moduł po module.** Wzorzec strangler fig — bez
   gwałtownej przebudowy (big bang).

## Co zyskujesz {#what-you-gain}

- **RPC niezależne od transportu.** Ten sam serwis dostępny przez
  HTTP / WS / TCP / Unix bez duplikowania handlerów.
- **Natywne metryki szeregów czasowych.** Bez prom-client; wbudowane
  backendy zapisu.
- **Typowane błędy end-to-end.** Błędy podróżują jako klasy, a nie
  kody statusu.
- **Opcjonalne pakiety modułów.** Instalujesz wybrany moduł i jego
  zadeklarowane zależności. Sam rdzeń Titan zawiera już logowanie,
  walidację oraz transporty.

## Co jest inne (nie lepsze ani gorsze, po prostu inne) {#whats-different-not-better-or-worse-just-different}

- **Walidacja opiera się na Zod, a nie na class-validator.** Jeśli
  Twoja baza kodu intensywnie korzysta z klas DTO opartych na
  dekoratorach, przepisanie ich wymaga realnego nakładu pracy.
- **Brak semantyki `@Get('/path')`.** Podejście RPC-first oznacza
  myślenie w kategoriach metod serwisu, a nie tras URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` /
  `app.onStop(() => …)` (bez argumentu przyczyny; zasubskrybuj
  `ApplicationEvent.ShutdownStart`, aby uzyskać `{ reason, details }`)**
  — nieco inne API.

## Zobacz także {#see-also}

- [Koncepcje / Zasady projektowe](../concepts/design-principles.md)
- [Przepisy / Stos serwisów API](../recipes/api-service.md) —
  odpowiednik kanonicznego REST API z NestJS w Titan
