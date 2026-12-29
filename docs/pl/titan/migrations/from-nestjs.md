---
sidebar_position: 2
id: "pl/titan/migrations/from-nestjs"
slug: "/pl/docs/titan/migrations/from-nestjs"
title: "Migracja z NestJS"
description: "Mapowanie koncepcji z NestJS na framework Titan."
locale: "pl"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# Migracja z NestJS {#from-nestjs}

NestJS i Titan opierają się na podobnym podejściu opartym na dekoratorach i kontenerze DI — większość koncepcji przekłada się bezpośrednio. Rzeczywiste różnice pojawiają się tam, gdzie Titan podjął inne decyzje projektowe; na tej stronie omawiamy je wprost, aby uniknąć pracy wbrew frameworkowi.

## W skrócie {#at-a-glance}

| NestJS                              | Titan                                              | Uwaga                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Taka sama struktura                   |
| `@Injectable()`                     | `@Injectable()`                                    | Tak samo                              |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrakt RPC, a nie trasa HTTP        |
| `@Get()` / `@Post()` itp.           | `@Public()`                                        | Ekspozycja niezależna od transportu   |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Tak samo                              |
| `@Optional()`                       | `@Optional()`                                      | Tak samo                              |
| `@Global()`                         | `@Global()` + `global: true` w DynamicModule       | Obie opcje dostępne                   |
| `OnModuleInit`                      | `OnInit` (`onInit()` na providerach)               | Nieco inna nazwa                      |
| `OnModuleDestroy`                   | `OnDestroy` (`onDestroy()` / `dispose()` na providerach) | Nieco inna nazwa                |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | Poziom modułu / aplikacji (nie providerów) |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | Poziom modułu / aplikacji (nie providerów) |
| `ModuleRef.get()`                   | `app.resolve(Token)` lub `container.resolve(Token)` | Ta sama idea                         |
| `DynamicModule`                     | `DynamicModule`                                    | Taka sama struktura                   |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Te same wzorce                        |
| `HttpException` / `RpcException`    | `TitanError` i podklasy                            | Inna hierarchia                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (wbudowany)                         | Podobny, łączenie z wielu źródeł      |
| `Logger`                            | `LoggerService` (wbudowany, oparty na pino)        | 6 poziomów (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Ten sam wzorzec `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natywne wielopoziomowe cache (L1/L2)  |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Trzy algorytmy                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Inna dekompozycja               |
| Guardy (`@UseGuards`)               | `@Auth(...)` lub middleware przez Netron           | Powierzchnia dedykowana autoryzacji   |
| Interceptory                        | Middleware RPC (per wywołanie) + middleware DI (per rezolucja) | Dwie odrębne warstwy      |
| Pipe'y (`@UsePipes`)                | `@Validate({ input: schema })` / `@Contract(...)`  | Schematy Zod zamiast class-validator  |
| Filtry (`@UseFilters`)              | Hierarchia klas błędów + middleware                | Błędy to wartości, a nie zdarzenia    |

## Największa różnica — kontrolery a usługi {#the-biggest-delta--controllers-vs-services}

Największa zmiana sposobu myślenia: kontrolery w NestJS są świadome protokołu HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Dekorator `@Service` w Titan jest **niezależny od
transportu**. Ta sama klasa usługi jest dostępna przez HTTP, WebSocket,
TCP i Unix — framework kieruje wywołania do tego samego ciała metody
niezależnie od protokołu.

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

Adresy URL i mapowanie parametrów nie są już częścią kontraktu.
Klienci wywołują bezpośrednio `users.findById('u_42')` — format przesyłowy
jest zadaniem frameworka.

→ Zobacz [Netron / Usługi](../netron/services.md), aby poznać pełną
semantykę kontraktów.

## Hooki cyklu życia {#lifecycle-hooks}

| Interfejs NestJS             | Odpowiednik w Titan                                    | Kiedy się uruchamia                     |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`onInit()` na `@Injectable` / `@Service`)    | Po utworzeniu instancji, przed startem  |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | Po zakończeniu `onInit` providerów      |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | Przy `app.stop()` (w odwrotnej kolejności) |
| `OnModuleDestroy`            | `OnDestroy` (`onDestroy()` / `dispose()` na providerach) | Końcowa faza zwalniania kontenera DI  |

Zwróć uwagę, że Nexus DI wywołuje `onInit()` oraz `onDestroy()` / `dispose()` wyłącznie na
providerach `@Injectable()` / `@Service()` — umieszczaj `onStart(app)` i `onStop(app)`
w klasach `@Module` albo rejestruj callbacki `app.onStart()` / `app.onStop()`.
Ani metoda modułu `onStop(app)`, ani `app.onStop(() => ...)` nie otrzymują obiektu
`ShutdownReason`; zasubskrybuj zdarzenie
`app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`, gdy
potrzebujesz powodu zamknięcia aplikacji.

→ [Aplikacja / Cykl życia](../application/lifecycle.md)

## Walidacja — class-validator → Zod {#validation--class-validator--zod}

NestJS zazwyczaj korzysta z `class-validator` + `class-transformer`:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan używa Zod (reeksportowanego z `@omnitron-dev/titan/validation`):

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

Schemat **jest** typem. Brak osobnej klasy DTO, brak gąszczu
dekoratorów — `z.infer` daje dokładne typy w czasie kompilacji.

→ [Walidacja / Kontrakty](../validation/contracts.md)

## Błędy — filtry wyjątków → błędy typowane {#errors--exception-filters--typed-errors}

NestJS przechwytuje błędy za pomocą filtrów:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: błędy są wartościami; framework serializuje je przez sieć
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

Nie potrzeba żadnych klas filtrów. Sama klasa błędu stanowi kontrakt sieciowy.

→ [Błędy](../errors/overview.md)

## Zakresy DI {#di-scopes}

| Zakres NestJS      | Odpowiednik w Titan (Nexus) |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| (brak odpowiednika)| `Scope.Scoped`              |

Do tego dochodzi [wstrzykiwanie kontekstowe](../di/contextual-injection.md) w Titan —
jeden token, wiele providerów wybieranych na podstawie kontekstu żądania. To
najbliższy odpowiednik providerów o zakresie żądania z NestJS, ale o znacznie
szerszym zastosowaniu (per tenant, per flaga funkcji, per środowisko).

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

Możesz też zarejestrować middleware RPC globalnie. Middleware to zwykła
funkcja `(ctx, next)` rejestrowana w potoku `MiddlewarePipeline` serwera HTTP
(nie ma metody `netron.use()`); serwer HTTP ma już wbudowane uwierzytelnianie —
bootstrap aplikacji dodaje resztę:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) oraz
[Netron / Uwierzytelnianie](../netron/authentication.md)

## Narzędzia pomocnicze dla modułów {#module-helpers}

NestJS udostępnia do testów narzędzia takie jak `Test.createTestingModule()`.
Titan nadpisuje providera poprzez zarejestrowanie go jako **ostatniego** — przekaż
tablicę krotek `providers` do `Application.create`; wpisy są wiązane
po własnych providerach modułów, więc wygrywa ostatnia rejestracja dla danego
tokenu:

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

→ [Testowanie / Nadpisywanie DI](../testing/di-overrides.md)

## Zalecana kolejność migracji {#migration-order--recommended}

1. **Bootstrap.** Przenieś punkt wejścia do `Application.create`;
   starsze providery podepnij przez `providers: [[TOKEN, { useValue: ... }]]`.
2. **Jeden moduł.** Wybierz moduł funkcjonalny o niskim ryzyku; zamień
   kontroler → `@Service`, klasy DTO → Zod, guardy → `@Auth`.
3. **Cykl życia.** Zmień nazwy `OnModuleInit` → `OnInit` itd.
4. **Błędy.** Zastąp instancje `HttpException` przestrzenią nazw `Errors`.
5. **Konfiguracja / logowanie.** Usuń `@nestjs/config` oraz `Logger` —
   wbudowane odpowiedniki ładują się automatycznie.
6. **Powtarzaj moduł po module.** Wzorzec strangler-fig — bez rewolucji naraz.

## Co zyskujesz {#what-you-gain}

- **RPC niezależne od transportu.** Ta sama usługa przez HTTP / WS / TCP /
  Unix bez duplikowania handlerów.
- **Natywne metryki szeregów czasowych.** Bez `prom-client`; wbudowane
  backendy pamięci masowej.
- **Typowane błędy end-to-end.** Błędy podróżują jako klasy, a nie
  same kody statusu.
- **Opcjonalne pakiety modułów.** Instalujesz wybrany moduł oraz jego zadeklarowane
  zależności. Samo jądro Titan zawiera logowanie, walidację i transporty.

## Co jest inne (nie lepsze ani gorsze, po prostu inne) {#whats-different-not-better-or-worse-just-different}

- **Walidacja opiera się na Zod, a nie na class-validator.** Jeśli Twoja baza kodu
  intensywnie korzysta z klas DTO opartych na dekoratorach, przepisanie ich wymaga realnego nakładu pracy.
- **Brak semantyki `@Get('/path')`.** Podejście RPC-first oznacza myślenie w kategoriach
  metod usług, a nie tras URL.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`
  (bez argumentu z powodem; zasubskrybuj `ApplicationEvent.ShutdownStart`, aby otrzymać
  `{ reason, details }`)** — nieco inne API.

## Zobacz także {#see-also}

- [Koncepcje / Zasady projektowe](../concepts/design-principles.md)
- [Przepisy / Stos usługi API](../recipes/api-service.md) — odpowiednik
  kanonicznego REST API z NestJS w Titan
