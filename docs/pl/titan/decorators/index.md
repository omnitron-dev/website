---
sidebar_position: 1
id: "pl/titan/decorators/index"
slug: "/pl/docs/titan/decorators"
title: "Dekoratory"
description: "Wszystkie dekoratory dostarczane przez Titan — co robią, kiedy ich używać i co importować."
locale: "pl"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Dekoratory {#decorators}

Dekoratory frameworka Titan pochodzą z dwóch lokalizacji:

| Ścieżka importu                        | Zakres                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Zestaw podstawowy: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Pełny zestaw: wszystko powyższe oraz `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, a także funkcje pomocnicze do własnych dekoratorów (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

W codziennym kodzie importuj zestaw podstawowy z głównego punktu wejścia.
Po podścieżkę `/decorators` sięgaj wtedy, gdy potrzebujesz dodatkowych dekoratorów.

## Poziom klasy {#class-level}

### `@Module(options)` {#moduleoptions}

Oznacza klasę jako moduł. Bez tego dekoratora klasa jest niewidoczna
dla rejestru modułów.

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

Oznacza klasę jako rozwiązywalną przez kontener DI. Kontener potrafi
utworzyć jej instancję, a parametry konstruktora są rozwiązywane jako
zależności.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implikuje `@Injectable()`. Dekoratora `@Injectable()` używaj
dla klas pomocniczych niebędących serwisami (repozytoria, mappery, wewnętrzne
narzędzia).

→ [Providery](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Oznacza klasę jako serwis RPC w Netron.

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Kwalifikowany identyfikator ma postać `name@version`. Nazwa musi pasować do
wzorca `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — dozwolone są wyłącznie litery
łacińskie, cyfry i kropki (kropki służą do tworzenia przestrzeni nazw). Jeśli
podano wersję, musi ona być poprawnym numerem semver.

`@Service` implikuje `@Injectable()`.

→ [Serwisy Netron](../netron/services.md)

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

Dekoratory `Singleton` i `Transient` są również reeksportowane z głównego
punktu wejścia; `Scoped` i `Request` znajdują się w `/decorators`.

→ [Zakresy](../di/scopes.md)

### `@Global()` {#global}

Oznacza moduł jako globalny — jego eksporty są widoczne dla każdego
modułu w aplikacji bez konieczności jawnego importowania.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Stosuj oszczędnie. Przeznaczone dla infrastruktury frameworka.

## Poziom metod — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Udostępnia metodę (lub właściwość) przez Netron. Obiekt opcji może
zawierać pola `auth`, `transports`, `readonly`, `holds` oraz pola wyłącznie
metadanych (`rateLimit`, `cache`, `audit`, `prefetch`). Metody bez `@Public`
są widoczne w ramach procesu, ale nie można ich wywoływać przez RPC.

> **Pola egzekwowane vs wyłącznie metadane:** W czasie wykonania Netron egzekwuje
> `auth`, `transports`, `readonly` oraz `holds` (`holds: true` wyklucza czas
> oczekiwania długiego odpytywania (long-poll) z okien opóźnień HTTP). Pola
> `rateLimit`, `cache`, `audit` i `prefetch` zapisują jedynie metadane Reflect —
> Titan ani Netron **nie** egzekwują na ich podstawie automatycznie limitowania
> żądań, buforowania odpowiedzi, audytu ani wstępnego pobierania. Jeśli potrzebujesz
> egzekwowania w czasie wykonania, użyj `TransportRequestLimiter` /
> `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` lub middleware
> Netron.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` działa na zasadzie **opt-in**. Domyślnie metody są wewnętrzne —
metody zaprojektowane do użytku wewnątrz procesu nie powinny po cichu stawać
się wywoływalne przez RPC bez wyraźnej decyzji.

Lista `transports` elementu zawęża własną listę serwisu; nie może jej
rozszerzyć. Jej pominięcie oznacza brak ograniczeń, a `[]` blokuje wszystkie
transporty zdalne. Ta sama zasada obejmuje metody i właściwości oraz transporty
HTTP i trwałe. Zobacz [granice transportów](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` i osobny `@Auth(...)` komponują się w dowolnej
kolejności dekoratorów; opcje transportu nigdy nie znoszą wymagań autoryzacji.

### `@Auth(config)` {#authconfig}

Konfiguruje uwierzytelnianie i autoryzację dla metody. Używaj obok `@Public()`
dla czystszego rozdzielenia odpowiedzialności. Struktura `AuthConfig`:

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

Framework polityk (zobacz `BuiltInPolicies` w `@omnitron-dev/titan/netron/auth`)
dostarcza gotowe polityki wielokrotnego użytku: `requireRole`, `requireAnyRole`,
`requireAllRoles`, `requirePermission` i tym podobne.

→ [Uwierzytelnianie w Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Zapisuje na metodzie metadane Reflect dotyczące limitowania żądań
(`method:rateLimit`) z użyciem `RateLimitConfig` z `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Typ `RateLimitConfig` nie ma właściwości `limit` na najwyższym poziomie — limity
konfiguruje się przez `defaultTier` i `tiers` (każdy `RateLimitTier` wymaga
pola `name: string`).

> **Wyłącznie metadane:** Dekorator `@RateLimit` z `@omnitron-dev/titan/decorators`
> dołącza jedynie metadane Reflect; Netron **nie** egzekwuje ich automatycznie
> podczas przekazywania wywołań. Aby egzekwować limity żądań w czasie wykonania,
> użyj `TransportRequestLimiter` na poziomie transportu, middleware limitującego
> żądania HTTP w Netron albo dekoratora opakowującego `@RateLimit` eksportowanego
> z `@omnitron-dev/titan-ratelimit` (który przyjmuje `windowMs` zamiast `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Zapisuje na metodzie metadane Reflect dotyczące buforowania (`method:cache`):

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Wyłącznie metadane:** Dekorator `@Cache` z `@omnitron-dev/titan/decorators`
> **nie** opakowuje ani nie buforuje samego wywołania metody — przechowuje jedynie
> metadane dla własnych interceptorów lub narzędzi. Aby uzyskać rzeczywiste
> buforowanie, wstrzyknij `CacheService` z `@omnitron-dev/titan-cache` lub użyj
> `@Memoize()` do memoizacji w pamięci dla pojedynczej instancji.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` i `@Contract(contract)` {#validateschema-options-and-contractcontract}

Waliduje dane wejściowe (oraz opcjonalnie wyjściowe) względem schematów Zod.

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

`@Validate` jest dekoratorem **metody**. Przyjmuje obiekt opcji `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) ze schematami Zod — nie jest
to sam schemat ani dekorator parametru.

Pozostałe eksporty walidacji z `@omnitron-dev/titan/decorators`: `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract` (dekorator
poziomu klasy), `contract` (konstruktor) oraz `Contracts` (przestrzeń nazw z
szablonami kontraktów, takimi jak `Contracts.crud(...)`).

→ [Walidacja](../validation/overview.md)

## Poziom metod — narzędzia {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizacja wyników metody na poziomie instancji, indeksowana za pomocą
`JSON.stringify` argumentów. Działa wyłącznie w pamięci i żyje tak długo,
jak sama instancja.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Ponawia wywołanie metody w przypadku błędu ze **stałym** opóźnieniem między
próbami. Domyślna wartość `attempts` to 3, a `delay` to 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Aby użyć wykładniczego opóźnienia (exponential backoff) i filtrowania za pomocą
predykatu bezpośrednio jako dekoratora, użyj `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
z `@omnitron-dev/titan/decorators` lub połącz `computeBackoff` z
`@omnitron-dev/titan/utils` z własną pętlą ponawiania. Zobacz
[Odporność / Ponawianie](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Oznacza metodę jako przestarzałą i **loguje ostrzeżenie przy każdym wywołaniu**
(przez `logger` / `_logger` / `log` instancji albo awaryjnie przez ostrzeżenie w
konsoli).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Dodatkowe użytkowe interceptory metod (oraz `TimeoutError`) eksportowane z
`@omnitron-dev/titan/decorators`. W przeciwieństwie do dekoratorów RPC
zapisujących wyłącznie metadane, te dekoratory opakowują `descriptor.value` w
czasie wykonania.

## Poziom parametrów {#parameter-level}

### `@Inject(token)` {#injecttoken}

Określa token DI dla danego parametru. Wymagany dla tokenów symbolowych
oraz multi-tokenów; opcjonalny dla tokenów klasowych (wykrywanych automatycznie
z metadanych konstruktora).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Czyni zależność opcjonalną. Jeśli żaden provider nie jest zarejestrowany,
parametr otrzymuje wartość `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Wstrzykuje wszystkich providerów zarejestrowanych pod danym multi-tokenem.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Warunkowo wstrzykuje `token`, gdy spełniony jest predykat `condition(context)`,
a w przeciwnym razie używa wartości zastępczej `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Wstrzykują dane ze źródeł konfiguracji. `@Value` rozwiązuje ścieżkę w drzewie
konfiguracji; `@InjectEnv` odczytuje `process.env`; `@InjectConfig` odczytuje
wartości przez `ConfigService` (zobacz [Konfiguracja](../configuration/overview.md)).

## Poziom właściwości {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Dekorator właściwości** (nie parametrów konstruktora), który definiuje
leniwy getter na właściwości klasy i rozwiązuje zależność przy pierwszym
odczycie. Służy do przerywania zależności cyklicznych.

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

Odpowiadają implementacji interfejsów `OnInit` / `OnDestroy`. Zobacz
[Dekoratory cyklu życia](./lifecycle.md).

## Kolejność dekoratorów {#decorator-order}

Odróżniaj **dekoratory metadanych** od **interceptorów opakowujących**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` i `@Validate` wywołują wyłącznie
  `Reflect.defineMetadata(...)`. Układanie ich w stos w dowolnej kolejności
  tworzy dokładnie takie same metadane; kolejność wykonywania w czasie wywołania
  wyznacza potok żądań Netron, a nie kolejność deklaracji.
- Interceptory opakowujące zbudowane za pomocą `createMethodInterceptor`
  (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`,
  `@Deprecated`) opakowują `descriptor.value`, więc najbardziej zewnętrzna
  otoczka wykonuje się jako pierwsza przy wejściu i jako ostatnia przy powrocie.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Zobacz [Cechy metod](./method-traits.md), aby uzyskać wskazówki dotyczące
łączenia dekoratorów.

## Antywzorce {#anti-patterns}

- **Dekorowanie prywatnych metod za pomocą `@Public`.** Metody prywatne nie są
  przeznaczone do wywoływania z zewnątrz; udostępnienie ich przez RPC stanowi
  zagrożenie bezpieczeństwa.
- **Oczekiwanie, że `@RateLimit` lub `@Cache` z `@omnitron-dev/titan/decorators`
  będą egzekwować limity żądań lub buforowanie w czasie wykonania.** Zapisują
  one wyłącznie metadane Reflect; do egzekwowania w czasie wykonania użyj
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` oraz
  `@omnitron-dev/titan-cache`.
- **Używanie `@Memoize` do buforowania współdzielonego między instancjami.**
  Memoizacja działa wyłącznie w ramach jednej instancji. Aby współdzielić pamięć
  podręczną między wywołaniami i instancjami, wstrzyknij `CacheService` z
  `@omnitron-dev/titan-cache`.
- **Dekorowanie konstruktorów.** Dekoratory na konstruktorach nic nie robią w
  frameworku Titan — framework odczytuje dekoratory na poziomie klasy, a nie
  konstruktora. Przenieś metadane na klasę.
