---
sidebar_position: 4
id: "it/titan/di/tokens"
slug: "/it/docs/titan/di/tokens"
title: "Token"
description: "Token di classe, simbolo, multi-, lazy, async, opzionali, di configurazione e stream: la famiglia dei token."
locale: "it"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Token {#tokens}

Un token è la chiave che il container utilizza per cercare un provider. Nexus
fornisce una ricca famiglia di costruttori di token per diversi casi d'uso.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Interfaccia Token {#token-interface}

Ogni token implementa:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Il campo phantom `type?: T` trasporta il tipo del valore per il controllo
a compile-time; i token vengono confrontati per uguaglianza di riferimento a runtime
(identità = simbolo `id`).

## Tipi di token {#token-kinds}

### Token di classe — la classe stessa {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Quando si dispone di una classe concreta, la classe **è** il token. Questa è
la forma idiomatica per le classi di servizio.

### Token simbolo — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Il nome funge sia da etichetta di debug **sia** da chiave nel registro: `createToken`
memorizza in cache per nome in un registro globale di processo, quindi due chiamate
a `createToken('Logger')` (senza metadati) restituiscono la **stessa** istanza di
token. I token vengono comunque confrontati per identità `symbol` a
runtime — il registro garantisce semplicemente che tale identità sia condivisa per un
determinato nome.

Da usare per: interfacce, bundle di configurazione, tipi di terze parti.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Da usare per: registrazione di plugin, catene di middleware, validatori. Consulta
[Multi-iniezione](./multi-injection.md).

### Token opzionale — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` li distingue a runtime.

### Token lazy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Contrassegna il token come lazy (`isLazy: true`); abbinalo a
`container.resolveLazy(AUTH)` per rimandarne la costruzione fino al primo utilizzo.
Utile per interrompere i grafi di importazione circolari. Consulta
[Dipendenze circolari](./circular-dependencies.md).

### Token asincrono — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token di configurazione — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Un token tipizzato specifico per i bundle di configurazione. Il modulo
`@omnitron-dev/titan/module/config` li utilizza internamente.

### Token stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un token per valori in streaming (async iterable). Utilizzato nei pattern
avanzati in cui il provider produce dati in modo continuo.

### Token con scope — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Integra uno scope predefinito nel token; i provider registrati su di esso
ereditano lo scope a meno che non venga esplicitamente sovrascritto.

## Helper classe → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Utile quando devi passare il token (log, messaggi di errore)
senza doverlo derivare nuovamente dalla classe.

## Iniezione dei token {#injecting-tokens}

In una classe, usa `@Inject(TOKEN)` per i token che non sono classi:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

I token di classe non richiedono `@Inject` — Titan utilizza i metadati del costruttore
emessi da TypeScript. I token basati su symbol richiedono sempre `@Inject`
perché TypeScript non può emetterli.

## Unicità dei token {#token-uniqueness}

I token vengono confrontati per identità `symbol` a runtime e `createToken`
supporta tale identità con un registro globale di processo indicizzato per nome: due
chiamate a `createToken('Logger')` (senza metadati) restituiscono lo **stesso**
token. Il passaggio di metadati bypassa la cache e restituisce un nuovo token
non memorizzato in cache.

Per chiarezza, è comunque consigliabile dichiarare un token condiviso una sola volta in un modulo condiviso e
importarlo ovunque, anziché affidarsi al registro per nome per
riconciliare token creati indipendentemente.

## Convenzioni di denominazione dei token {#token-naming-conventions}

| Convenzione         | Esempio                                 |
| ------------------- | --------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`          |
| Nome descrittivo    | `'Logger'`, `'DatabasePool'`            |
| Suffisso `_TOKEN`   | `LOGGER_TOKEN` (moduli dell'ecosistema) |
| Suffisso `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`       |

I moduli dell'ecosistema (`titan-cache`, `titan-redis`, ecc.) usano il
suffisso `_TOKEN` in modo coerente per i propri token esportati.

## Anti-pattern {#anti-patterns}

- **Token stringa.** Alcuni framework DI accettano `'logger'` come
  token; Nexus no. Usa `createToken` per un'identità tipizzata.
- **Token dichiarati nel file di implementazione.** Un consumer che
  inietta `LOGGER` non dovrebbe dover importare l'implementazione
  solo per ottenere il token. Inserisci i token in un file separato (o in un
  barrel `*.tokens.ts`) che anche l'implementazione importa.
- **Ricreare i token nei punti di utilizzo.** Sebbene `createToken`
  riconcili i nomi semplici tramite il suo registro globale, derivare nuovamente un
  token in ogni punto di chiamata è fragile (un errore di battitura o qualsiasi argomento
  metadata ne compromette l'identità). Importa sempre la stessa istanza del token.
