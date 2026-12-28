---
sidebar_position: 4
id: "it/titan/di/tokens"
slug: "/it/docs/titan/di/tokens"
title: "Token"
description: "Classe, simbolo, multi-, lazy, async, opzionali, di configurazione, stream — la famiglia dei token."
locale: "it"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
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

### Token simbolo — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Il nome funge sia da etichetta di debug **sia** da chiave del registro: `createToken`
memorizza nella cache per nome in un registro globale di processo, quindi due
chiamate a `createToken('Logger')` (senza metadati) restituiscono la **stessa**
istanza del token. I token vengono comunque confrontati per identità del `symbol` a
runtime — il registro garantisce semplicemente che l'identità sia condivisa per un
dato nome.

Casi d'uso: interfacce, bundle di configurazione, tipi di terze parti.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Usa `resolveAll(token)` (o `@InjectAll(token)` da
`@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` restituisce solo
il primo provider. Casi d'uso: registrazione di plugin, catene di middleware, validatori.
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

`isOptionalToken(token)` distingue questi token a runtime.

### Token lazy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Contrassegna il token come lazy (`isLazy: true`); abbinalo a
`container.resolveLazy(AUTH)` per posticipare la costruzione fino al primo utilizzo.
Utile per interrompere grafi di importazione circolari. Vedi
[Dipendenze circolari](./circular-dependencies.md).

### Token async — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token di configurazione — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Un token tipizzato specificamente per i bundle di configurazione. Il modulo
`@omnitron-dev/titan/module/config` li utilizza internamente.

### Token stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Un token per valori in streaming (iterabili asincroni). Utilizzato in pattern
avanzati in cui il provider produce dati in modo continuo.

### Token scoped — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Incorpora uno scope predefinito nel token; i provider registrati con esso
ereditano lo scope a meno che non venga esplicitamente sovrascritto.

## Helper da classe a token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Utile quando è necessario passare il token (log, messaggi di errore)
senza doverlo derivare nuovamente dalla classe.

## Iniezione dei token {#injecting-tokens}

In una classe, usa `@Inject(TOKEN)` per i token non di classe:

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

I token di classe non richiedono `@Inject` — Titan utilizza i metadati del
costruttore emessi da TypeScript. I token basati su symbol richiedono sempre `@Inject`
perché TypeScript non può emetterli.

## Unicità dei token {#token-uniqueness}

I token vengono confrontati per identità del `symbol` a runtime, e `createToken`
supporta tale identità con un registro globale di processo indicizzato per nome: due
chiamate a `createToken('Logger')` (senza metadati) restituiscono lo **stesso**
token. Il passaggio di metadati aggira la cache e produce un nuovo token
non memorizzato nella cache.

Per chiarezza, è comunque preferibile dichiarare un token condiviso una sola volta
in un modulo condiviso e importarlo ovunque, invece di affidarsi al registro per nome
per riconciliare token creati indipendentemente.

## Convenzioni di denominazione dei token {#token-naming-conventions}

| Convenzione         | Esempio                                    |
| ------------------- | ------------------------------------------ |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`             |
| Nome descrittivo    | `'Logger'`, `'DatabasePool'`               |
| Suffisso `_TOKEN`   | `LOGGER_TOKEN` (moduli dell'ecosistema)    |
| Suffisso `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`          |

I moduli dell'ecosistema (`titan-cache`, `titan-redis`, ecc.) utilizzano
costantemente il suffisso `_TOKEN` per i propri token esportati.

## Anti-pattern {#anti-patterns}

- **Token stringa o symbol grezzi.** Sebbene `ServiceIdentifier<T>` accetti token
  `string` e `symbol` grezzi sia a tempo di compilazione che a runtime, le stringhe
  grezze non trasportano alcun tipo di valore fantasma e favoriscono collisioni silenziose
  dovute a errori di battitura. Preferisci `createToken<T>(name)` per un'identità tipizzata.
- **Token dichiarati nel file di implementazione.** Un consumer che
  inietta `LOGGER` non dovrebbe dover importare l'implementazione
  solo per ottenere il token. Posiziona i token in un file separato (o in un
  barrel `*.tokens.ts`) che anche l'implementazione importa.
- **Ricreazione dei token nei punti di utilizzo.** Sebbene `createToken`
  riconcili i nomi semplici tramite il proprio registro globale, derivare nuovamente
  un token in ogni punto di chiamata è fragile (un errore di battitura, o qualsiasi
  argomento metadata, rompe l'identità). Importa sempre la stessa istanza del token.
