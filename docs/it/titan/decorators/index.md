---
sidebar_position: 1
id: "it/titan/decorators/index"
slug: "/it/docs/titan/decorators"
title: "Decoratori"
description: "Tutti i decoratori offerti da Titan: cosa fanno, quando usarli e da dove importarli."
locale: "it"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Decoratori {#decorators}

I decoratori di Titan provengono da due percorsi:

| Percorso di importazione               | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set principale: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set completo: tutto quanto sopra più `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` e gli helper per decoratori personalizzati (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Nel codice di tutti i giorni, importa il set principale dall'entry point
principale. Ricorri al subpath `/decorators` quando ti servono le funzionalità aggiuntive.

## Livello di classe {#class-level}

### `@Module(options)` {#moduleoptions}

Contrassegna una classe come modulo. Senza di esso, la classe è invisibile
al registro dei moduli.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definizione dei moduli](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Contrassegna una classe come risolvibile tramite DI. Il container può
istanziarla e i parametri del suo costruttore vengono risolti come dipendenze.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` per i helper che non
sono servizi (repository, mapper, utilità interne).

→ [Provider](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Contrassegna una classe come servizio RPC Netron.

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

L'identificatore qualificato è `name@version`. Il nome deve rispettare
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — solo lettere latine, numeri e punti
(i punti servono per il namespacing). La versione, se fornita, deve essere
un semver valido.

`@Service` implica `@Injectable()`.

→ [Servizi Netron](../netron/services.md)

### Abbreviazioni di scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` e `Transient` sono riesportati anche dall'entry point principale;
`Scoped` e `Request` si trovano in `/decorators`.

→ [Scope](../di/scopes.md)

### `@Global()` {#global}

Contrassegna un modulo come globale: i suoi export sono visibili a ogni
modulo dell'applicazione senza importazioni esplicite.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Usalo con parsimonia. È riservato all'infrastruttura del framework.

## Livello di metodo — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Espone un metodo (o una proprietà) tramite Netron. L'oggetto delle opzioni
può contenere `auth`, `transports`, `readonly`, `holds` e slot di soli
metadati (`rateLimit`, `cache`, `audit`, `prefetch`). I metodi privi di
`@Public` sono visibili all'interno del processo ma non invocabili via RPC.

> **Campi applicati a runtime vs soli metadati:** A runtime, Netron applica
> `auth`, `transports`, `readonly` e `holds` (`holds: true` esclude la durata
> di attesa del long-poll dalle finestre di latenza HTTP). I campi `rateLimit`,
> `cache`, `audit` e `prefetch` registrano esclusivamente metadati Reflect:
> Titan/Netron **non** applica automaticamente rate limiting, caching delle
> risposte, auditing o prefetching a partire da questi campi. Usa
> `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` o un middleware Netron quando ti serve
> l'applicazione a runtime.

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

`@Public` è **opt-in**. L'impostazione predefinita è interna: metodi pensati
per essere usati all'interno del processo non devono diventare invocabili via
RPC in modo silenzioso senza una scelta esplicita.

L'elenco `transports` di un membro restringe quello del servizio; non può
ampliarlo. Se omesso non impone restrizioni, mentre `[]` nega tutti i
trasporti remoti. La stessa regola vale per metodi e proprietà, sia per i
trasporti HTTP sia per quelli persistenti. Consulta
[limiti dei trasporti](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` e un `@Auth(...)` separato si compongono in
qualsiasi ordine dei decoratori; le opzioni di trasporto non annullano mai i
requisiti di autorizzazione.

### `@Auth(config)` {#authconfig}

Configura l'autenticazione e l'autorizzazione per un metodo. Usalo insieme
a `@Public()` per una separazione delle responsabilità più pulita. La
struttura di `AuthConfig`:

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

Il framework delle policy (vedi `BuiltInPolicies` in
`@omnitron-dev/titan/netron/auth`) fornisce policy riutilizzabili come
`requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` e
analoghe.

→ [Autenticazione Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Registra metadati Reflect di rate-limit (`method:rateLimit`) su un metodo
usando `RateLimitConfig` da `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` non ha una proprietà `limit` di primo livello: i limiti si
configurano tramite `defaultTier` e `tiers` (ogni `RateLimitTier` richiede
`name: string`).

> **Solo metadati:** `@RateLimit` da `@omnitron-dev/titan/decorators` si limita
> ad allegare metadati Reflect; Netron **non** li applica automaticamente
> durante il dispatch. Per applicare limiti di frequenza a runtime, usa
> `TransportRequestLimiter` sul trasporto, il middleware HTTP di rate-limit di
> Netron oppure il decoratore wrapper `@RateLimit` esportato da
> `@omnitron-dev/titan-ratelimit` (che accetta `windowMs` al posto di `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Registra metadati Reflect di cache (`method:cache`) su un metodo:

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

> **Solo metadati:** `@Cache` da `@omnitron-dev/titan/decorators` **non**
> esegue il wrapping né mette in cache la chiamata al metodo: memorizza solo
> metadati per interceptor personalizzati o tooling. Per un caching effettivo,
> inietta `CacheService` da `@omnitron-dev/titan-cache` oppure usa
> `@Memoize()` per la memoizzazione in memoria per singola istanza.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` e `@Contract(contract)` {#validateschema-options-and-contractcontract}

Validano l'input (e facoltativamente l'output) rispetto a schemi Zod.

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

`@Validate` è un decoratore di **metodo**. Accetta un oggetto di opzioni
`MethodContract` (`{ input?, output?, errors?, stream?, options? }`) composto
da schemi Zod — non uno schema nudo e nemmeno un decoratore di parametro.

Altri export di validazione da `@omnitron-dev/titan/decorators`: `ValidateInput`,
`ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`
(decoratore a livello di classe), `contract` (builder) e `Contracts` (namespace
di template di contratto come `Contracts.crud(...)`).

→ [Validazione](../validation/overview.md)

## Livello di metodo — utilità {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizzazione per singola istanza dei risultati di un metodo, indicizzata
tramite `JSON.stringify` degli argomenti. Solo in memoria; vive quanto
l'istanza.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Ritenta l'esecuzione del metodo in caso di errore con un ritardo **fisso**
tra un tentativo e l'altro. Il valore predefinito di `attempts` è 3, quello
di `delay` è 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Per ottenere backoff esponenziale e filtraggio tramite predicato direttamente
come decoratore, usa `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
da `@omnitron-dev/titan/decorators`, oppure combina `computeBackoff` da
`@omnitron-dev/titan/utils` con un tuo ciclo di retry. Consulta
[Resilienza / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Contrassegna il metodo come deprecato e **registra un avviso nei log a ogni
chiamata** (tramite `logger` / `_logger` / `log` dell'istanza, oppure con un
warning di fallback su console).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Ulteriori interceptor di utilità per metodi (oltre a `TimeoutError`) esportati
da `@omnitron-dev/titan/decorators`. A differenza dei decoratori RPC di soli
metadati, questi eseguono il wrapping di `descriptor.value` a runtime.

## Livello di parametro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Specifica il token DI per questo parametro. È obbligatorio per i token di
tipo symbol e i multi-token; è facoltativo per i token di classe (rilevati
automaticamente dai metadati del costruttore).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Rende facoltativa la dipendenza. Se non è registrato alcun provider, il
parametro riceve `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Iniettano tutti i provider registrati per un multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inietta `token` in modo condizionale quando `condition(context)` è vera; in
caso contrario ripiega su `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Iniettano valori provenienti dalle sorgenti di configurazione. `@Value`
risolve attraverso un albero di configurazione; `@InjectEnv` legge
`process.env`; `@InjectConfig` legge tramite `ConfigService` (consulta
[Configurazione](../configuration/overview.md)).

## Livello di proprietà {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decoratore di proprietà** (non un decoratore di parametro del costruttore)
che definisce un getter lazy sulla proprietà della classe e risolve la
dipendenza al primo accesso. Si usa per interrompere le dipendenze circolari.

→ [Dipendenze circolari](../di/circular-dependencies.md)

## Decoratori del ciclo di vita {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Contrassegnano i metodi eseguiti durante le fasi `onInit` / `onDestroy` del
ciclo di vita.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivale a implementare le interfacce `OnInit` / `OnDestroy`. Consulta
[Decoratori del ciclo di vita](./lifecycle.md).

## Ordine dei decoratori {#decorator-order}

Distingui tra **decoratori di metadati** e **interceptor con wrapping**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` e `@Validate` invocano soltanto
  `Reflect.defineMetadata(...)`. Impilarli in qualsiasi ordine produce gli
  stessi identici metadati; l'ordine di esecuzione al momento della chiamata è
  determinato dalla pipeline delle richieste di Netron, non dall'ordine di
  dichiarazione.
- Gli interceptor con wrapping costruiti con `createMethodInterceptor`
  (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`,
  `@Deprecated`) eseguono il wrapping di `descriptor.value`, quindi il wrapper
  più esterno viene eseguito per primo in ingresso e per ultimo al ritorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Tratti dei metodi](./method-traits.md) per indicazioni sulla combinazione dei decoratori.

## Anti-pattern {#anti-patterns}

- **Decorare metodi privati con `@Public`.** I metodi privati non sono pensati
  per essere chiamati dall'esterno; renderli invocabili via RPC rappresenta un
  rischio per la sicurezza.
- **Aspettarsi che `@RateLimit` o `@Cache` da `@omnitron-dev/titan/decorators`
  applichino limiti o caching a runtime.** Scrivono soltanto metadati Reflect;
  usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` e
  `@omnitron-dev/titan-cache` per l'applicazione a runtime.
- **Usare `@Memoize` per il caching condiviso tra istanze.** La memoizzazione
  è per singola istanza. Per una cache condivisa tra chiamate e istanze,
  inietta `CacheService` da `@omnitron-dev/titan-cache`.
- **Decorare i costruttori.** I decoratori sui costruttori non hanno alcun
  effetto in Titan: il framework legge i decoratori a livello di classe, non
  a livello di costruttore. Sposta i metadati sulla classe.
