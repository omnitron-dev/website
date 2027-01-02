---
sidebar_position: 1
id: "pl/titan/decorators/index"
slug: "/pl/docs/titan/decorators"
title: "Dekoratory"
description: "Każdy dekorator dostarczany przez Titan — co robi, kiedy go używać i skąd go importować."
locale: "pl"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# Dekoratory {#decorators}

Dekoratory Titan pochodzą z dwóch lokalizacji:

| Ścieżka importu                        | Zakres                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Zestaw podstawowy: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Pełny zestaw: wszystko powyższe oraz `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` i helpery do własnych dekoratorów (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — uwaga: `CustomDecoratorConfig.hooks.onResolve` nie jest zaimplementowany w runtime w wersji `v0.4.51`) |

W codziennym kodzie importuj zestaw podstawowy z głównego punktu wejścia. Po
podścieżkę `/decorators` sięgaj wtedy, gdy potrzebujesz dodatkowych dekoratorów.

## Poziom klasy {#class-level}

### `@Module(options)` {#moduleoptions}

Oznacza klasę jako moduł. Bez tego dekoratora klasa jest niewidoczna dla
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

`@Service` implikuje `@Injectable()`. Używaj `@Injectable()` dla helperów
niebędących serwisami (repozytoria, mappery, wewnętrzne narzędzia).

→ [Providery](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Oznacza klasę jako serwis RPC Netron.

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
wzorca `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — wyłącznie litery alfabetu łacińskiego,
cyfry oraz kropki (kropki służą do przestrzeni nazw). Wersja, jeśli została
podana, musi być poprawnym zapisem semver.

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

`Singleton` i `Transient` są również re-eksportowane z głównego punktu wejścia;
`Scoped` i `Request` znajdują się w `/decorators`.

→ [Zakresy](../di/scopes.md)

### `@Global()` {#global}

Oznacza moduł jako globalny — jego eksporty są widoczne dla każdego modułu
w aplikacji bez jawnego importowania.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Stosuj oszczędnie. Przeznaczone dla infrastruktury frameworka.

## Poziom metody — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Udostępnia metodę (lub właściwość) przez Netron. Obiekt opcji może zawierać
pola `auth`, `transports`, `readonly`, `holds` oraz pola czysto metadanowe
(`rateLimit`, `cache`, `audit`, `prefetch`). Metody bez `@Public` są widoczne
w obrębie procesu, ale nie można ich wywoływać przez RPC.

> **Pola egzekwowane a pola czysto metadanowe:** W runtime Netron egzekwuje `auth`,
> `transports`, `readonly` oraz `holds` (`holds: true` wyklucza czas oczekiwania
> long-poll z okien opóźnień HTTP). Pola `rateLimit`, `cache`, `audit` oraz
> `prefetch` zapisują wyłącznie metadane Reflect — Titan/Netron **nie** egzekwuje
> automatycznie limitowania żądań, buforowania odpowiedzi, audytu ani prefetchingu
> na podstawie tych pól. Gdy potrzebujesz egzekwowania w runtime, użyj
> `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` lub middleware Netron.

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

`@Public` działa na zasadzie **opt-in**. Domyślnie metody są wewnętrzne — metody,
które sprawdzają się w obrębie procesu, nie powinny po cichu stawać się wywoływalne
przez RPC bez wyraźnej decyzji.

Lista `transports` elementu zawęża własną listę serwisu; nie może jej rozszerzyć.
Pominięcie oznacza brak ograniczeń, a `[]` blokuje wszystkie zdalne transporty.
Ta sama zasada dotyczy metod i właściwości, zarówno dla HTTP, jak i transportów
trwałych. Zobacz [granice transportów](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` oraz osobny `@Auth(...)` komponują się
w dowolnej kolejności dekoratorów; opcje transportu nigdy nie znoszą wymagań
autoryzacji.

### `@Auth(config)` {#authconfig}

Konfiguruje uwierzytelnianie i autoryzację dla metody. Stosuj obok `@Public()`
dla czystszego rozdziału odpowiedzialności. Kształt `AuthConfig`:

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
udostępnia gotowe do ponownego użycia polityki `requireRole`, `requireAnyRole`,
`requireAllRoles`, `requirePermission` i tym podobne.

→ [Uwierzytelnianie Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Zapisuje metadane Reflect limitu żądań (`method:rateLimit`) na metodzie przy
użyciu `RateLimitConfig` z `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` nie ma właściwości `limit` na najwyższym poziomie — limity
konfiguruje się poprzez `defaultTier` oraz `tiers` (każdy `RateLimitTier` wymaga
`name: string`).

> **Wyłącznie metadane:** `@RateLimit` z `@omnitron-dev/titan/decorators` jedynie
> dołącza metadane Reflect; Netron **nie** egzekwuje go automatycznie podczas
> obsługi wywołań. Aby egzekwować limity żądań w runtime, użyj
> `TransportRequestLimiter` na transporcie, middleware rate-limitingu HTTP Netron
> albo opakowującego dekoratora `@RateLimit` eksportowanego z
> `@omnitron-dev/titan-ratelimit` (który przyjmuje `windowMs` zamiast `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Zapisuje metadane Reflect pamięci podręcznej (`method:cache`) na metodzie:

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

> **Wyłącznie metadane:** `@Cache` z `@omnitron-dev/titan/decorators` **nie**
> opakowuje ani nie buforuje samego wywołania metody — przechowuje jedynie
> metadane dla własnych interceptorów lub narzędzi. Aby uzyskać rzeczywiste
> buforowanie, wstrzyknij `CacheService` z `@omnitron-dev/titan-cache` lub użyj
> `@Memoize()` do memoizacji w pamięci dla pojedynczej instancji.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` oraz `@Contract(contract)` {#validateschema-options-and-contractcontract}

Dołączają schematy Zod do klasy serwisu (`@Contract`) lub pojedynczych metod
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Automatyczne wywołania RPC a `ValidationMiddleware`:** W wersji `v0.4.51`
> obsługa RPC Netron egzekwuje **wyłącznie** schematy `input` z dekoratora
> `@Contract(...)` na poziomie klasy (rzucając `TitanError` `400 INVALID_ARGUMENT`).
> Umieść `@Contract` **nad** `@Service` (lub przekaż `contract` wewnątrz
> `@Service({ name, version, contract })`), aby transporty WebSocket / TCP / Unix
> otrzymały metadane kontraktu. Dekoratory metod (`@Validate`, `@ValidateInput`,
> `@ValidateOutput`, `@NoValidation`, `@WithValidationOptions`) oraz sprawdzenia
> `output`/`stream` działają wyłącznie po opakowaniu przez
> `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) z `@omnitron-dev/titan/validation`.

`@Validate` jest dekoratorem **metody** przyjmującym obiekt `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) — nie sam schemat ani nie
dekorator parametru. Pozostałe eksporty walidacji z
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder` oraz `Contracts` (przestrzeń nazw z szablonami takimi jak
`Contracts.crud(...)`).

→ [Walidacja](../validation/overview.md)

## Poziom metody — narzędzia pomocnicze {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizacja wyników metody w obrębie instancji, indeksowana przez `JSON.stringify`
argumentów. Wyłącznie w pamięci; żyje tak długo jak instancja.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Ponawia metodę po błędzie ze **stałym** opóźnieniem między próbami.
`attempts` domyślnie wynosi 3, a `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Aby uzyskać wykładniczy backoff i filtrowanie predykatem bezpośrednio jako
dekorator, użyj `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
z `@omnitron-dev/titan/decorators` lub połącz `computeBackoff` z
`@omnitron-dev/titan/utils` z własną pętlą ponowień. Zobacz
[Odporność / Ponawianie](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Oznacza metodę jako przestarzałą i **loguje ostrzeżenie przy każdym wywołaniu**
(przez `logger` / `_logger` / `log` instancji lub awaryjnie przez ostrzeżenie w konsoli).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Dodatkowe pomocnicze interceptory metod (oraz `TimeoutError`) eksportowane z
`@omnitron-dev/titan/decorators`. W przeciwieństwie do czysto metadanowych
dekoratorów RPC, te opakowują `descriptor.value` w runtime.

## Poziom parametru {#parameter-level}

### `@Inject(token)` {#injecttoken}

Określa token DI dla tego parametru. Wymagany dla tokenów symbolowych oraz
multi-tokenów; opcjonalny dla tokenów klasowych (wykrywanych automatycznie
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

Wstrzykują wszystkie providery zarejestrowane pod danym multi-tokenem.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Warunkowo wstrzykuje `token`, gdy bezargumentowy predykat `condition(): boolean`
zwraca `true`; w przeciwnym razie używa wartości zapasowej `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Wstrzykują wartości ze źródeł konfiguracji. `@Value` rozwiązuje wartość przez
drzewo konfiguracji; `@InjectEnv` odczytuje `process.env`; `@InjectConfig` odczytuje
przez `ConfigService` (zobacz [Konfiguracja](../configuration/overview.md)).

## Poziom właściwości {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Dekorator właściwości** (nie dekorator parametru konstruktora), który definiuje
leniwy getter na właściwości klasy i rozwiązuje zależność przy pierwszym dostępie.
Służy do przerywania cyklicznych zależności.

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

Rozróżniaj **dekoratory metadanych** od **opakowujących interceptorów**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` i `@Validate` wywołują wyłącznie
  `Reflect.defineMetadata(...)`. Układanie dekoratorów metadanych metody w dowolnej
  kolejności daje dokładnie te same metadane; kolejność wykonywania w czasie
  wywołania określa potok żądań Netron, a nie kolejność deklaracji. (W przypadku
  walidacji na poziomie klasy umieść `@Contract(...)` **nad** `@Service(...)` — lub
  przekaż `contract` w `@Service({ name, version, contract })` — ponieważ dekoratory
  klas są ewaluowane od dołu do góry, a `@Contract` scala się z istniejącymi
  metadanymi `'netron:service'`.)
- Opakowujące interceptory zbudowane za pomocą `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) opakowują
  `descriptor.value`, więc najbardziej zewnętrzny wrapper wykonuje się jako
  pierwszy przy wejściu i jako ostatni przy powrocie.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Wskazówki dotyczące łączenia dekoratorów znajdziesz w [Cechy metod](./method-traits.md).

## Antywzorce {#anti-patterns}

- **Dekorowanie prywatnych metod za pomocą `@Public`.** Metody prywatne nie są
  przeznaczone do wywoływania z zewnątrz; uczynienie ich wywoływalnymi przez RPC
  stanowi zagrożenie bezpieczeństwa.
- **Oczekiwanie, że `@RateLimit` lub `@Cache` z `@omnitron-dev/titan/decorators`
  będą egzekwować limity lub buforowanie w runtime.** Zapisują one wyłącznie
  metadane Reflect; do egzekwowania w runtime użyj `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` oraz `@omnitron-dev/titan-cache`.
- **Używanie `@Memoize` do buforowania współdzielonego między instancjami.**
  Memoizacja działa w obrębie pojedynczej instancji. Do buforowania współdzielonego
  między wywołaniami i instancjami wstrzyknij `CacheService` z
  `@omnitron-dev/titan-cache`.
- **Dekorowanie konstruktorów.** Dekoratory na konstruktorach nie robią w Titan
  niczego — framework odczytuje dekoratory na poziomie klasy, a nie konstruktora.
  Przenieś metadane na klasę.
