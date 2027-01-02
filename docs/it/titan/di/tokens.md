---
sidebar_position: 4
id: "it/titan/di/tokens"
slug: "/it/docs/titan/di/tokens"
title: "Token"
description: "Classe, symbol, multi-, lazy, asincroni, opzionali, di configurazione, stream: la famiglia dei token."
locale: "it"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Token {#tokens}

Un token è la chiave utilizzata dal container per cercare un provider. Nexus
offre un'ampia famiglia di costruttori di token per diversi casi d'uso.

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

## Interfaccia dei token {#token-interface}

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

La proprietà fantasma `type?: T` trasporta il tipo del valore per il controllo
a tempo di compilazione; a runtime i token vengono confrontati per uguaglianza
di riferimento (identità = simbolo `id`).

## Tipi di token {#token-kinds}

### Token di classe — la classe stessa {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Quando si dispone di una classe concreta, la classe **è** il token. Questa è
la forma idiomatica per le classi di servizio.

### Token symbol — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Il nome funge sia da etichetta di debug **sia** da chiave di registro: `createToken`
memorizza nella cache in base al nome in un registro globale di processo, quindi due
chiamate `createToken('Logger')` (senza metadati) restituiscono la **stessa**
istanza di token. I token continuano a essere confrontati per identità `symbol` a
runtime: il registro garantisce semplicemente che l'identità sia condivisa per un
dato nome.

Usalo per: interfacce, bundle di configurazione, tipi di terze parti.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Usa `resolveAll(token)` (oppure `@InjectAll(token)` da
`@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` restituisce solo
il primo provider. Usalo per: registrazione di plugin, catene di middleware, validatori.
Vedi [Iniezione multipla](./multi-injection.md).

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
`container.resolveLazy(AUTH)` per posticipare la costruzione fino al primo utilizzo.
Utile per interrompere grafi di importazione circolari. Vedi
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

Un token tipizzato specifico per i bundle di configurazione, che trasporta
metadati opzionali `validate` e `defaults` per i consumer che leggono le
definizioni dei token di configurazione.

### Token stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un token per valori in streaming (iterabili asincroni). Utilizzato in pattern
avanzati in cui il provider produce dati in modo continuo.

### Token con scope — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Associa un campo di metadati `scope` al token a scopo di documentazione e
ispezione (`RegistrationService` non applica `token.scope` automaticamente —
imposta `scope` nella definizione del provider, in `@Injectable({ scope })`
o nelle opzioni di registrazione per applicare uno scope del ciclo di vita).

## Helper classe → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Utile quando è necessario passare il token (log, messaggi di errore)
senza doverlo derivare nuovamente dalla classe.

## Iniezione dei token {#injecting-tokens}

In una classe, usa `@Inject(TOKEN)` per i token non basati su classe:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

I token di classe non richiedono `@Inject`: Titan utilizza i metadati del
costruttore emessi da TypeScript. I token basati su symbol richiedono sempre
`@Inject` perché TypeScript non può emetterli.

## Univocità dei token {#token-uniqueness}

I token vengono confrontati per identità `symbol` a runtime e `createToken`
supporta tale identità con un registro globale di processo indicizzato per nome: due
chiamate `createToken('Logger')` (senza metadati) restituiscono lo **stesso**
token. Il passaggio di metadati aggira la cache e produce un nuovo token non
memorizzato nella cache.

Per chiarezza, è comunque buona norma dichiarare un token condiviso una sola volta
in un modulo condiviso e importarlo ovunque, invece di affidarsi al registro per
nome per riconciliare token creati in modo indipendente.

## Convenzioni di denominazione dei token {#token-naming-conventions}

| Convenzione         | Esempio                            |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Nome descrittivo    | `'Logger'`, `'DatabasePool'`       |
| Suffisso `_TOKEN`   | `LOGGER_TOKEN` (moduli dell'ecosistema) |
| Suffisso `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

I moduli dell'ecosistema (`titan-cache`, `titan-redis`, ecc.) utilizzano
costantemente il suffisso `_TOKEN` per i propri token esportati.

## Anti-pattern {#anti-patterns}

- **Token stringa o symbol grezzi.** Sebbene `ServiceIdentifier<T>` accetti token
  `string` e `symbol` grezzi sia a tempo di compilazione sia a runtime, le stringhe
  grezze non trasportano alcun tipo di valore fantasma ed espongono a collisioni
  silenziose dovute a errori di battitura. Preferisci `createToken<T>(name)` per
  un'identità tipizzata.
- **Token dichiarati nel file di implementazione.** Un consumer che inietta `LOGGER`
  non dovrebbe dover importare l'implementazione solo per ottenere il token. Inserisci
  i token in un file separato (o in un barrel `*.tokens.ts`) importato anche
  dall'implementazione.
- **Ricreare i token nei punti di consumo.** Sebbene `createToken` riconcili i
  nomi semplici attraverso il proprio registro globale, derivare nuovamente un token
  in ogni punto di chiamata è fragile (un errore di battitura o qualsiasi argomento
  di metadati rompe l'identità). Importa sempre la stessa istanza di token.
