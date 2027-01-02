---
sidebar_position: 1
id: "it/titan/decorators/index"
slug: "/it/docs/titan/decorators"
title: "Decoratori"
description: "Ogni decoratore incluso in Titan: cosa fa, quando usarlo e cosa importare."
locale: "it"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad88120cf59749de"
---

# Decoratori {#decorators}

I decoratori di Titan provengono da due percorsi:

| Percorso di importazione               | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set principale: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set completo: tutti i precedenti più `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` e gli helper per decoratori personalizzati (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — nota che `CustomDecoratorConfig.hooks.onResolve` non è implementato a runtime nella `v0.4.47`) |

Per il codice di tutti i giorni, importa il set principale dall'entry point principale. Ricorri al sottopercorso `/decorators` quando ti servono le funzionalità aggiuntive.

## A livello di classe {#class-level}

### `@Module(options)` {#moduleoptions}

Contrassegna una classe come modulo. Senza di esso, la classe è invisibile al registro dei moduli.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definire i moduli](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Contrassegna una classe come risolvibile tramite DI. Il container può istanziarla; i parametri del suo costruttore vengono risolti come dipendenze.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` per gli helper che non sono servizi (repository, mapper, utility interne).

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

L'identificatore qualificato è `name@version`. Il nome deve corrispondere a `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — solo lettere latine, numeri e punti (i punti servono per il namespacing). La versione, se fornita, deve essere in formato semver valido.

`@Service` implica `@Injectable()`.

→ [Servizi Netron](../netron/services.md)

### Abbreviazioni per gli scope {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` e `Transient` vengono riesportati anche dall'entry point principale; `Scoped` e `Request` si trovano in `/decorators`.

→ [Scope](../di/scopes.md)

### `@Global()` {#global}

Contrassegna un modulo come globale: i suoi export sono visibili a ogni modulo dell'applicazione senza importazioni esplicite.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Usalo con parsimonia. È riservato all'infrastruttura del framework.

## A livello di metodo — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Espone un metodo (o una proprietà) tramite Netron. L'oggetto delle opzioni può contenere `auth`, `transports`, `readonly`, `holds` e campi di soli metadati (`rateLimit`, `cache`, `audit`, `prefetch`). I metodi privi di `@Public` sono visibili all'interno del processo, ma non sono invocabili via RPC.

> **Campi applicati a runtime vs soli metadati:** A runtime, Netron applica `auth`,
> `transports`, `readonly` e `holds` (`holds: true` esclude la durata di attesa del
> long-poll dalle finestre di latenza HTTP). I campi `rateLimit`, `cache`, `audit` e
> `prefetch` registrano esclusivamente metadati Reflect: Titan/Netron **non**
> applica automaticamente rate limiting, caching delle risposte, auditing o prefetching
> a partire da questi campi. Usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` o il middleware di Netron quando hai bisogno di applicazione a runtime.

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

`@Public` è **opt-in**. Il comportamento predefinito è interno: i metodi pensati per l'uso interno al processo non devono diventare silenziosamente invocabili via RPC senza una decisione esplicita.

L'elenco `transports` di un membro restringe quello del servizio; non può ampliarlo. Ometterlo significa nessuna restrizione, mentre `[]` nega tutti i trasporti remoti. La stessa regola vale per metodi e proprietà, su trasporti HTTP e persistenti. Consulta i [limiti dei trasporti](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` e un decoratore `@Auth(...)` separato si compongono indipendentemente dall'ordine; le opzioni di trasporto non annullano mai i requisiti di autorizzazione.

### `@Auth(config)` {#authconfig}

Configura l'autenticazione e l'autorizzazione per un metodo. Usalo insieme a `@Public()` per una separazione delle responsabilità più pulita. La struttura di `AuthConfig`:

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

Il framework delle policy (vedi `BuiltInPolicies` in `@omnitron-dev/titan/netron/auth`) fornisce policy riutilizzabili come `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` e simili.

→ [Autenticazione Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Registra i metadati Reflect di rate-limit (`method:rateLimit`) su un metodo utilizzando `RateLimitConfig` da `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` non ha una proprietà `limit` di primo livello: i limiti vengono configurati tramite `defaultTier` e `tiers` (ogni `RateLimitTier` richiede `name: string`).

> **Solo metadati:** `@RateLimit` da `@omnitron-dev/titan/decorators` si limita ad
> associare metadati Reflect; Netron **non** lo applica automaticamente durante il
> dispatch. Per applicare i rate limit a runtime, usa `TransportRequestLimiter` sul
> trasporto, il middleware di rate-limit HTTP di Netron oppure il decoratore wrapper
> `@RateLimit` esportato da `@omnitron-dev/titan-ratelimit` (che accetta `windowMs`
> al posto di `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Registra i metadati Reflect di cache (`method:cache`) su un metodo:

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

> **Solo metadati:** `@Cache` da `@omnitron-dev/titan/decorators` **non** avvolge
> né mette in cache la chiamata al metodo stesso: memorizza solo metadati per
> interceptor personalizzati o strumenti esterni. Per un caching effettivo, inietta
> `CacheService` da `@omnitron-dev/titan-cache` oppure usa `@Memoize()` per la
> memoizzazione in memoria per singola istanza.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` e `@Contract(contract)` {#validateschema-options-and-contractcontract}

Associa schemi Zod a una classe di servizio (`@Contract`) o a singoli metodi (`@Validate`, `@ValidateInput`, `@ValidateOutput`):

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

> **Dispatch RPC automatico vs `ValidationMiddleware`:** Nella `v0.4.47`, il
> dispatch RPC di Netron applica **solo** gli schemi `input` definiti con `@Contract(...)`
> a livello di classe (sollevando `TitanError` `400 INVALID_ARGUMENT`). Posiziona `@Contract`
> **sopra** `@Service` (oppure passa `contract` dentro `@Service({ name, version, contract })`)
> in modo che i trasporti WebSocket / TCP / Unix ricevano i metadati del contratto.
> I decoratori di metodo (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) e i controlli `output`/`stream` vengono eseguiti solo quando
> il servizio è avvolto tramite `new ValidationMiddleware(new ValidationEngine())`
> (`applyToInstance` / `wrapService` / `wrapMethod`) da `@omnitron-dev/titan/validation`.

`@Validate` è un decoratore di **metodo** che accetta un oggetto `MethodContract` (`{ input?, output?, errors?, stream?, options? }`), non uno schema nudo e nemmeno un decoratore di parametro. Altri export di validazione da `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder` e `Contracts` (namespace di template come `Contracts.crud(...)`).

→ [Validazione](../validation/overview.md)

## A livello di metodo — utility {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizzazione per singola istanza dei risultati di un metodo, indicizzata tramite `JSON.stringify` degli argomenti. Solo in memoria; dura quanto l'istanza.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Riprova il metodo in caso di errore con un ritardo **fisso** tra i tentativi. `attempts` vale 3 per impostazione predefinita, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Per usare il backoff esponenziale e il filtraggio tramite predicato direttamente come decoratore, usa `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` da `@omnitron-dev/titan/decorators`, oppure combina `computeBackoff` da `@omnitron-dev/titan/utils` con un tuo ciclo di retry. Consulta [Resilienza / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Contrassegna il metodo come deprecato e **registra un avviso a ogni chiamata** (tramite `logger` / `_logger` / `log` dell'istanza, oppure tramite un avviso su console di fallback).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptor di metodo aggiuntivi di utilità (oltre a `TimeoutError`) esportati da `@omnitron-dev/titan/decorators`. A differenza dei decoratori RPC di soli metadati, questi avvolgono `descriptor.value` a runtime.

## A livello di parametro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Specifica il token DI per questo parametro. Obbligatorio per i token di tipo Symbol e i multi-token; facoltativo per i token di classe (rilevati automaticamente dai metadati del costruttore).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Rende la dipendenza facoltativa. Se non è registrato alcun provider, il parametro riceve `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Inietta tutti i provider registrati per un multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Inietta condizionalmente `token` quando il predicato senza argomenti `condition(): boolean` restituisce `true`, altrimenti ripiega su `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Iniettano valori da sorgenti di configurazione. `@Value` risolve tramite un albero di configurazione; `@InjectEnv` legge `process.env`; `@InjectConfig` legge tramite `ConfigService` (vedi [Configurazione](../configuration/overview.md)).

## A livello di proprietà {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decoratore di proprietà** (non un decoratore di parametro del costruttore) che definisce un getter lazy sulla proprietà della classe e risolve la dipendenza al primo accesso. Viene usato per interrompere le dipendenze circolari.

→ [Dipendenze circolari](../di/circular-dependencies.md)

## Decoratori del ciclo di vita {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Contrassegnano i metodi eseguiti durante le fasi del ciclo di vita `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivale a implementare le interfacce `OnInit` / `OnDestroy`. Consulta [Decoratori del ciclo di vita](./lifecycle.md).

## Ordine dei decoratori {#decorator-order}

Distingui i **decoratori di metadati** dagli **interceptor wrapper**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` e `@Validate` si limitano a chiamare `Reflect.defineMetadata(...)`. Impilare i decoratori di metadati sui metodi in qualsiasi ordine produce esattamente gli stessi metadati; l'ordine di esecuzione al momento della chiamata è determinato dalla pipeline delle richieste di Netron, non dall'ordine di dichiarazione. (Per la validazione a livello di classe, posiziona `@Contract(...)` **sopra** `@Service(...)` — oppure passa `contract` in `@Service({ name, version, contract })` — perché i decoratori di classe vengono valutati dal basso verso l'alto e `@Contract` esegue il merge nei metadati `'netron:service'` esistenti.)
- Gli interceptor wrapper costruiti con `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) avvolgono `descriptor.value`, quindi il wrapper più esterno viene eseguito per primo all'ingresso e per ultimo al ritorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Tratti dei metodi](./method-traits.md) per indicazioni su come impilarli.

## Anti-pattern {#anti-patterns}

- **Decorare metodi privati con `@Public`.** I metodi privati non sono pensati per essere chiamati dall'esterno; renderli invocabili via RPC rappresenta un rischio per la sicurezza.
- **Aspettarsi che `@RateLimit` o `@Cache` da `@omnitron-dev/titan/decorators` applichino limiti o caching a runtime.** Scrivono solo metadati Reflect; usa `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` e `@omnitron-dev/titan-cache` per l'applicazione a runtime.
- **Usare `@Memoize` per il caching tra più istanze.** La memoizzazione è per singola istanza. Per un caching condiviso tra chiamate e istanze, inietta `CacheService` da `@omnitron-dev/titan-cache`.
- **Decorare i costruttori.** I decoratori sui costruttori non hanno alcun effetto in Titan: il framework legge i decoratori a livello di classe, non a livello di costruttore. Sposta i metadati sulla classe.
