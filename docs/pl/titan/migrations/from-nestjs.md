---
sidebar_position: 2
id: "pl/titan/migrations/from-nestjs"
slug: "/pl/docs/titan/migrations/from-nestjs"
title: "Migracja z NestJS"
description: "Mapowanie pojęć z NestJS na Titan."
locale: "pl"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# Migracja z NestJS {#from-nestjs}

NestJS i Titan mają wspólne podejście oparte na dekoratorach i kontenerze
zależności — większość pojęć mapuje się bezpośrednio. Rzeczywiste różnice
wynikają z odmiennych decyzji projektowych w Titan; na tej stronie wskazujemy je
wprost, abyś nie musiał walczyć z frameworkiem.

## W skrócie {#at-a-glance}

| NestJS                              | Titan                                              | Uwaga                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------- |
| `@Module()`                         | `@Module()`                                        | Taki sam kształt                      |
| `@Injectable()`                     | `@Injectable()`                                    | Bez zmian                             |
| `@Controller()`                     | `@Service({ name, version })`                      | Kontrakt RPC, a nie trasa HTTP        |
| `@Get()` / `@Post()` itp.           | `@Public()`                                        | Ekspozycja niezależna od transportu   |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | Bez zmian                             |
| `@Optional()`                       | `@Optional()`                                      | Bez zmian                             |
| `@Global()`                         | `@Global()` + `global: true` w DynamicModule       | Obie opcje dostępne                   |
| `OnModuleInit`                      | `OnInit`                                           | Nieco inna nazwa                      |
| `OnModuleDestroy`                   | `OnDestroy`                                        | Nieco inna nazwa                      |
| `OnApplicationBootstrap`            | `OnStart`                                          | Nieco inna nazwa                      |
| `OnApplicationShutdown`             | `OnStop`                                           | Oraz `OnDestroy` do finalizacji       |
| `ModuleRef.get()`                   | `app.resolve(Token)` lub `container.resolve(Token)` | Ta sama idea                         |
| `DynamicModule`                     | `DynamicModule`                                    | Taki sam kształt                      |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | Te same wzorce                        |
| `HttpException` / `RpcException`    | `TitanError` i podklasy                            | Inna hierarchia                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (wbudowany)                         | Podobny, łączenie z wielu źródeł      |
| `Logger`                            | `LoggerService` (wbudowany, oparty na pino)        | 4 poziomy                             |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | Ten sam wzorzec `@Cron` / `@Interval` |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | Natywna wielopoziomowa pamięć podręczna (L1/L2) |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | Trzy algorytmy                        |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | Inna dekompozycja             |
| Guardy (`@UseGuards`)               | `@Auth(...)` lub middleware przez Netron           | Powierzchnia dedykowana uwierzytelnianiu |
| Interceptory                        | Middleware RPC (na wywołanie) + middleware DI (na rozwiązanie) | Dwie odrębne warstwy    |
| Pipe'y (`@UsePipes`)                | `@Validate({ input: schema })` / `@Contract(...)`  | Schematy Zod zamiast class-validator  |
| Filtry (`@UseFilters`)              | Hierarchia klas błędów + middleware                | Błędy są wartościami, nie zdarzeniami |

## Największa różnica — kontrolery a serwisy {#the-biggest-delta--controllers-vs-services}

Największa zmiana sposobu myślenia: kontrolery w NestJS są świadome HTTP (`@Get`,
`@Post`, `@Param`, `@Body`). Dekorator `@Service` w Titan jest **niezależny od
transportu**. Ta sama klasa serwisu jest dostępna przez HTTP, WebSocket, TCP i
Unix — framework kieruje wywołania do tego samego ciała metody niezależnie od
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
Klienci wywołują `users.findById('u_42')` bezpośrednio — format przesyłu po
sieci leży po stronie frameworka.

→ Pełną semantykę kontraktów opisano w sekcji [Netron / Serwisy](../netron/services.md).

## Hooki cyklu życia {#lifecycle-hooks}

| Interfejs NestJS             | Interfejs Titan         | Kiedy się uruchamia                                      |
| ---------------------------- | ----------------------- | -------------------------------------------------------- |
| `OnModuleInit`               | `OnInit`                | Po utworzeniu instancji, przed startem                   |
| `OnApplicationBootstrap`     | `OnStart`               | Po zakończeniu wszystkich `onInit`                       |
| `OnApplicationShutdown(sig)` | `OnStop`                | Przy `app.stop()` (w odwrotnej kolejności zależności)    |
| `OnModuleDestroy`            | `OnDestroy`             | Końcowa faza czyszczenia                                 |

Zmapuj swoje istniejące hooki odpowiednio do powyższej tabeli. Argument
`signal` z `OnApplicationShutdown` staje się w Titan wartością typu
`ShutdownReason` — jednak metoda interfejsu `OnStop` nie przyjmuje żadnego
argumentu. Jeśli potrzebujesz powodu zamknięcia, zarejestruj handler zamknięcia
przez `app.onStop((reason, details) => …)`, który go otrzyma.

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

Titan używa Zod (re-eksportowanego z `@omnitron-dev/titan/validation`):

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

Schemat **jest** typem. Nie ma osobnej klasy DTO ani natłoku dekoratorów;
`z.infer` daje dokładne typy w czasie kompilacji.

→ [Walidacja / Kontrakty](../validation/contracts.md)

## Błędy — filtry wyjątków → typowane błędy {#errors--exception-filters--typed-errors}

NestJS przechwytuje błędy za pomocą filtrów:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan: błędy są wartościami; framework serializuje je przez sieć z zachowaniem
ich klasy.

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

Nie potrzeba klas filtrów. Klasa błędu stanowi kontrakt sieciowy.

→ [Błędy](../errors/overview.md)

## Zakresy DI {#di-scopes}

| Zakres NestJS      | Odpowiednik w Titan (Nexus) |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| (brak odpowiednika) | `Scope.Scoped`             |

Do tego dochodzi [wstrzykiwanie kontekstowe](../di/contextual-injection.md) w
Titan — jeden token, wielu dostawców wybieranych na podstawie kontekstu
żądania. To najbliższy odpowiednik dostawców o zakresie żądania
(request-scoped) z NestJS, ale o szerszych możliwościach (per tenant, per flaga
funkcji, per środowisko).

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

Możesz też zarejestrować middleware RPC globalnie. Middleware to zwykła funkcja
`(ctx, next)` rejestrowana w potoku `MiddlewarePipeline` serwera HTTP (nie
istnieje `netron.use()`); serwer HTTP ma już podłączone uwierzytelnianie —
bootstrap aplikacji dodaje resztę:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / Middleware](../netron/middleware.md) oraz
[Netron / Uwierzytelnianie](../netron/authentication.md)

## Narzędzia pomocnicze modułów {#module-helpers}

NestJS udostępnia do testów narzędzia takie jak `Test.createTestingModule()`.
Titan nadpisuje dostawcę przez zarejestrowanie go **jako ostatniego** — przekaż
tablicę krotek `providers` do `Application.create`; wpisy są podłączane po
własnych dostawcach modułów, więc wygrywa ostatnia rejestracja dla danego
tokena:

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

→ [Testowanie / Nadpisywanie DI](../testing/di-overrides.md)

## Zalecana kolejność migracji {#migration-order--recommended}

1. **Bootstrap.** Przenieś punkt wejścia do `Application.create`; podłącz
   starszych dostawców przez `providers: [[TOKEN, { useValue: ... }]]`.
2. **Jeden moduł.** Wybierz moduł funkcjonalny o niskim ryzyku; zamień
   kontroler → `@Service`, DTO → Zod, guardy → `@Auth`.
3. **Cykl życia.** Zmień nazwy `OnModuleInit` → `OnInit` itd.
4. **Błędy.** Zastąp instancje `HttpException` przestrzenią nazw `Errors`.
5. **Konfiguracja / logowanie.** Usuń `@nestjs/config` oraz `Logger` —
   wbudowane odpowiedniki są ładowane automatycznie.
6. **Powtarzaj moduł po module.** Wzorzec dławika (strangler-fig) — bez
   wielkiego skoku.

## Co zyskujesz {#what-you-gain}

- **RPC niezależne od transportu.** Ten sam serwis przez HTTP / WS / TCP /
  Unix bez duplikowania handlerów.
- **Natywne metryki szeregów czasowych.** Bez prom-client; wbudowane backendy
  zapisu.
- **Typowane błędy end-to-end.** Błędy podróżują przez sieć jako klasy, a nie
  kody statusu.
- **Opcjonalne pakiety modułów.** Instalujesz wybrany moduł oraz zadeklarowane
  przez niego zależności. Sam rdzeń Titan zawiera już logowanie, walidację i
  transporty.

## Co działa inaczej (nie lepiej ani gorzej, po prostu inaczej) {#whats-different-not-better-or-worse-just-different}

- **Walidacja opiera się na Zod, a nie class-validator.** Jeśli Twoja baza kodu
  jest mocno oparta na klasach DTO z dekoratorami, przepisanie ich wymaga
  realnego nakładu pracy.
- **Brak semantyki `@Get('/path')`.** Podejście RPC-first wymaga myślenia w
  kategoriach metod serwisu, a nie tras URL.
- **`OnApplicationShutdown(signal)` → `OnStop` (bez argumentu);
  `ShutdownReason` jest przekazywany do handlerów rejestrowanych przez
  `app.onStop((reason, details) => …)`** — nieco inne API.

## Zobacz też {#see-also}

- [Koncepcje / Zasady projektowe](../concepts/design-principles.md)
- [Przepisy / Stos serwisu API](../recipes/api-service.md) — odpowiednik
  kanonicznego REST API z NestJS w Titan
