---
sidebar_position: 1
id: "it/titan/decorators/index"
slug: "/it/docs/titan/decorators"
title: "Decoratori"
description: "Tutti i decoratori forniti da Titan: cosa fanno, quando usarli e cosa importare."
locale: "it"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Decoratori {#decorators}

I decoratori di Titan provengono da due percorsi:

| Percorso di importazione               | Superficie                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Set principale: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Set completo: tutti i precedenti più `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Nel codice di tutti i giorni, importa il set principale dall'entry point principale.
Usa il sottopercorso `/decorators` quando ti servono i decoratori aggiuntivi.

## A livello di classe {#class-level}

### `@Module(options)` {#moduleoptions}

Contrassegna una classe come modulo. Senza di esso, la classe è invisibile
al registry dei moduli.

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

Contrassegna una classe come risolvibile tramite DI. Il container può costruirla;
i parametri del suo costruttore vengono risolti come dipendenze.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Usa `@Injectable()` per gli helper
che non sono servizi (repository, mapper, utility interne).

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

L'identificatore qualificato è `name@version`. Il nome deve corrispondere a
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — solo lettere latine, numeri e
punti (i punti servono per il namespacing). Se fornita, la versione deve
essere un semver valido.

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

Contrassegna un modulo come globale: le sue esportazioni sono visibili a ogni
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

## A livello di metodo — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Espone un metodo (o una proprietà) tramite Netron. L'oggetto delle opzioni può
contenere la configurazione per `auth`, `rateLimit`, `cache`, `audit`, `prefetch`,
`transports`, `readonly`. I metodi privi di `@Public` sono visibili all'interno
del processo ma non sono invocabili tramite RPC.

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

`@Public` è **opt-in**. Il comportamento predefinito è interno: i metodi che
vanno bene all'interno del processo non devono diventare silenziosamente
invocabili via RPC senza una decisione esplicita.

L'elenco `transports` di un membro restringe l'elenco del servizio stesso; non può
ampliarlo. Se omesso indica assenza di restrizioni, mentre `[]` nega tutti i
trasporti remoti. La stessa regola vale per metodi e proprietà, per trasporti
HTTP e persistenti. Consulta i [confini dei trasporti](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` e un decoratore `@Auth(...)` separato si
compongono in qualsiasi ordine; le opzioni di trasporto non annullano mai i
requisiti di autorizzazione.

### `@Auth(config)` {#authconfig}

Configura l'autenticazione e l'autorizzazione per un metodo. Usalo insieme
a `@Public()` per una separazione più netta delle responsabilità. La struttura
di `AuthConfig`:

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
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` e simili.

→ [Autenticazione Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Configura il rate limiting. La forma base:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Forma avanzata (basata su tier):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

La definizione effettiva di `RateLimitConfig` si trova in
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Questo decoratore REGISTRA il limite: scrive metadati che vengono letti dal
livello di autorizzazione di Netron. Un secondo decoratore con lo stesso nome,
esportato da `@omnitron-dev/titan-ratelimit`, AVVOLGE il metodo e applica
direttamente il limite. Si distinguono dal percorso di importazione e dalle
rispettive opzioni — qui `window`, lì `windowMs` — quindi uno stack che li
mescola compila ma fa qualcosa di diverso da ciò che sembra leggendo il codice.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Mette in cache il risultato del metodo. La struttura:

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
`MethodContract` (`{ input?, output?, errors?, stream?, options? }`) di schemi
Zod — non uno schema nudo e non è un decoratore di parametro.

Altri decoratori di validazione: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (a livello di classe), `contract` (builder).

→ [Validazione](../validation/overview.md)

## A livello di metodo — utility {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoizzazione per singola istanza dei risultati di un metodo, con chiave
generata tramite `JSON.stringify` degli argomenti. Solo in memoria; vive finché
vive l'istanza.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Ritenta il metodo in caso di errore con un ritardo **fisso** tra un tentativo
e l'altro. `attempts` ha valore predefinito 3, `delay` 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Per il backoff esponenziale e decisioni guidate da classificatori, usa l'helper
`computeBackoff` in `@omnitron-dev/titan/utils` con un tuo ciclo di retry.
Consulta [Resilienza / Retry](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Contrassegna il metodo come deprecato. Solo metadati; il framework non
registra avvisi nei log.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptor di utility aggiuntivi in
`@omnitron-dev/titan/decorators/utility.ts`. Usati meno frequentemente; consulta
il sorgente per le firme aggiornate.

## A livello di parametro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Specifica il token DI per questo parametro. Obbligatorio per i token symbol
e i multi-token; facoltativo per i token di classe (rilevati automaticamente
dai metadati del costruttore).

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

Inietta tutti i provider registrati per un multi-token.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Inietta da sorgenti di configurazione. `@Value` risolve tramite un albero
di configurazione; `@InjectEnv` legge `process.env`; `@InjectConfig` legge
tramite `ConfigService` (vedi [Configurazione](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Inietta un token risolto in modo lazy al primo utilizzo. Utilizzato per
interrompere le dipendenze circolari.

→ [Dipendenze circolari](../di/circular-dependencies.md)

## Decoratori del ciclo di vita {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Contrassegnano i metodi eseguiti durante le fasi del ciclo di vita
`onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalente all'implementazione delle interfacce `OnInit` / `OnDestroy`. Vedi
[Decoratori del ciclo di vita](./lifecycle.md).

## Ordine dei decoratori {#decorator-order}

Quando impili più decoratori, si dichiarano **dall'esterno verso l'interno**;
l'esecuzione al momento della chiamata avviene **dall'interno verso l'esterno**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Consulta [Tratti dei metodi](./method-traits.md) per le linee guida sull'impilamento.

## Anti-pattern {#anti-patterns}

- **Decorare metodi privati con `@Public`.** I metodi privati non sono
  pensati per essere chiamati dall'esterno; renderli invocabili via RPC
  rappresenta un rischio per la sicurezza.
- **Configurazione inline vs decoratori.** `@Public({ auth: …,
  rateLimit: …, cache: … })` equivale a impilare `@Public()
  @Auth(…) @RateLimit(…) @Cache(…)`. Scegli uno stile per ogni progetto
  e mantienilo coerente.
- **Usare `@Memoize` per la cache condivisa tra istanze.** La memoizzazione
  è per singola istanza. Per una cache condivisa tra chiamate e client, usa
  `@Cache`.
- **Decorare i costruttori.** I decoratori sui costruttori non hanno alcun
  effetto in Titan: il framework legge i decoratori a livello di classe,
  non a livello di costruttore. Sposta i metadati sulla classe.
