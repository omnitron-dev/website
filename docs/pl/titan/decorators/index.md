---
sidebar_position: 1
id: "pl/titan/decorators/index"
slug: "/pl/docs/titan/decorators"
title: "Dekoratory"
description: "Każdy dekorator dostarczany przez Titan — co robi, kiedy go używać i co importować."
locale: "pl"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Dekoratory {#decorators}

Dekoratory Titan pochodzą z dwóch lokalizacji:

| Ścieżka importu                        | Zakres                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Podstawowy zestaw: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Pełny zestaw: wszystkie powyższe oraz `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

W codziennym kodzie importuj podstawowy zestaw z głównego punktu wejścia. Po
podścieżkę `/decorators` sięgaj wtedy, gdy potrzebujesz dodatkowych dekoratorów.

## Dekoratory klas {#class-level}

### `@Module(options)` {#moduleoptions}

Oznacza klasę jako moduł. Bez niego klasa jest niewidoczna dla
rejestru modułów.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definiowanie modułów](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Oznacza klasę jako możliwą do rozwiązania przez DI. Kontener potrafi ją utworzyć,
a parametry jej konstruktora są rozwiązywane jako zależności.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implikuje `@Injectable()`. Używaj `@Injectable()` dla
pomocniczych klas niebędących usługami (repozytoriów, maperów, wewnętrznych narzędzi).

→ [Providery](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Oznacza klasę jako usługę Netron RPC.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Kwalifikowany identyfikator ma postać `name@version`. Nazwa musi pasować do wyrażenia
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — wyłącznie litery łacińskie, cyfry oraz
kropki (kropki służą do przestrzeni nazw). Wersja, jeśli jest podana, musi być
poprawnym identyfikatorem semver.

`@Service` implikuje `@Injectable()`.

→ [Usługi Netron](../netron/services.md)

### Skróty zakresów {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` i `Transient` są również re-eksportowane z głównego punktu wejścia;
`Scoped` i `Request` znajdują się w `/decorators`.

→ [Zakresy](../di/scopes.md)

### `@Global()` {#global}

Oznacza moduł jako globalny — jego eksporty są widoczne dla każdego modułu
w aplikacji bez konieczności jawnego importowania.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Używaj oszczędnie. Przeznaczone dla infrastruktury frameworka.

## Dekoratory metod — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Udostępnia metodę (lub właściwość) przez Netron. Obiekt opcji może
zawierać konfigurację `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`
oraz `readonly`. Metody bez `@Public` są widoczne w ramach procesu, ale nie mogą być wywoływane przez RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` działa na zasadzie **opt-in**. Domyślnie metody są wewnętrzne — metody,
które wyglądają bezpiecznie w obrębie procesu, nie powinny po cichu stawać się
wywoływalne przez RPC bez świadomej decyzji.

Lista `transports` elementu zawęża listę samej usługi; nie może jej
rozszerzyć. Pominięcie oznacza brak ograniczeń, a `[]` blokuje wszystkie transporty zdalne. Ta sama
zasada dotyczy metod i właściwości, zarówno transportów HTTP, jak i trwałych. Zobacz
[granice transportów](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` oraz osobny dekorator `@Auth(...)` składają się w dowolnej
kolejności dekoratorów; opcje transportu nigdy nie znoszą wymagań autoryzacji.

### `@Auth(config)` {#authconfig}

Konfiguruje uwierzytelnianie i autoryzację dla metody. Używaj
razem z `@Public()` dla czystszego rozdziału odpowiedzialności. Kształt
`AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Framework polityk (zobacz `BuiltInPolicies` w
`@omnitron-dev/titan/netron/auth`) dostarcza gotowe do ponownego użycia polityki
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` i podobne.

→ [Uwierzytelnianie Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Konfiguruje ograniczanie liczby żądań (rate limiting). Podstawowa postać:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Zaawansowana (oparta na poziomach) postać:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Właściwa definicja `RateLimitConfig` znajduje się w
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Ten dekorator REJESTRUJE limit: zapisuje metadane, które odczytuje warstwa
autoryzacji Netron. Drugi dekorator o tej samej nazwie, eksportowany z
`@omnitron-dev/titan-ratelimit`, OPAKOWUJE metodę i samodzielnie egzekwuje limit.
Odróżnia je ścieżka importu oraz opcje — tutaj `window`,
tam `windowMs` — więc kod, który je miesza, skompiluje się, ale zadziała
inaczej, niż mogłoby się wydawać podczas czytania.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Buforuje wynik metody. Kształt konfiguracji:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` oraz `@Contract(contract)` {#validateschema-options-and-contractcontract}

Waliduje dane wejściowe (i opcjonalnie wyjściowe) względem schematów Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` jest dekoratorem **metody**. Przyjmuje obiekt opcji
`MethodContract` (`{ input?, output?, errors?, stream?, options? }`)
zawierający schematy Zod — nie sam goły schemat i nie jest dekoratorem parametru.

Inne dekoratory walidacji: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (na poziomie klasy), `contract` (konstruktor).

→ [Walidacja](../validation/overview.md)

## Dekoratory metod — narzędzia {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizacja wyników metody na poziomie instancji, z kluczem opartym na `JSON.stringify`
argumentów. Wyłącznie w pamięci; żyje tak długo jak instancja.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Ponawia wywołanie metody w przypadku błędu ze **stałym** opóźnieniem między
próbami. `attempts` przyjmuje domyślnie 3, a `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Aby użyć wykładniczego wycofywania (exponential backoff) oraz decyzji opartych na klasyfikatorze, użyj
funkcji pomocniczej `computeBackoff` z `@omnitron-dev/titan/utils` we własnej
pętli ponowień. Zobacz [Odporność / Ponawianie](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Oznacza metodę jako przestarzałą. Wyłącznie metadane; framework nie
loguje ostrzeżeń.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Dodatkowe narzędziowe interceptory w
`@omnitron-dev/titan/decorators/utility.ts`. Rzadziej używane; zobacz
kod źródłowy, aby sprawdzić aktualne sygnatury.

## Dekoratory parametrów {#parameter-level}

### `@Inject(token)` {#injecttoken}

Określa token DI dla tego parametru. Wymagany dla tokenów symbolicznych
oraz multi-tokenów; opcjonalny dla tokenów klasowych (wykrywany automatycznie
z metadanych konstruktora).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Czyni zależność opcjonalną. Jeśli żaden provider nie jest zarejestrowany,
parametr otrzymuje `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Wstrzykuje wszystkie providery zarejestrowane pod danym multi-tokenem.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Wstrzykuje wartości ze źródeł konfiguracji. `@Value` rozwiązuje ścieżkę w
drzewie konfiguracji; `@InjectEnv` odczytuje `process.env`; `@InjectConfig` odczytuje
przez `ConfigService` (zobacz [Konfiguracja](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Wstrzykuje token rozwiązywany leniwie przy pierwszym użyciu. Służy do przerywania
zależności cyklicznych.

→ [Zależności cykliczne](../di/circular-dependencies.md)

## Dekoratory cyklu życia {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Oznaczają metody uruchamiane w fazach cyklu życia `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Odpowiednik implementacji interfejsów `OnInit` / `OnDestroy`. Zobacz
[Dekoratory cyklu życia](./lifecycle.md).

## Kolejność dekoratorów {#decorator-order}

Podczas nakładania wielu dekoratorów kolejność deklaracji jest **od zewnątrz do wewnątrz**,
natomiast wykonanie w momencie wywołania odbywa się **od wewnątrz na zewnątrz**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Zobacz [Cechy metod](./method-traits.md), aby poznać wskazówki dotyczące łączenia dekoratorów.

## Antywzorce {#anti-patterns}

- **Oznaczanie prywatnych metod dekoratorem `@Public`.** Prywatne metody
  nie są przeznaczone do wywoływania z zewnątrz; udostępnienie ich przez RPC
  stanowi zagrożenie bezpieczeństwa.
- **Konfiguracja inline a osobne dekoratory.** `@Public({ auth: …,
  rateLimit: …, cache: … })` jest równoważne ułożeniu `@Public()
  @Auth(…) @RateLimit(…) @Cache(…)`. Wybierz jeden styl w projekcie
  i konsekwentnie się go trzymaj.
- **Używanie `@Memoize` do buforowania między instancjami.** Memoizacja działa
  na poziomie pojedynczej instancji. Do współdzielonego buforowania między wywołaniami i klientami użyj
  `@Cache`.
- **Dekorowanie konstruktorów.** Dekoratory na konstruktorach nie robią w Titan
  niczego — framework odczytuje dekoratory na poziomie klasy,
  a nie konstruktora. Przenieś metadane na klasę.
