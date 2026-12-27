---
sidebar_position: 4
id: "pl/titan/di/tokens"
slug: "/pl/docs/titan/di/tokens"
title: "Tokeny"
description: "Tokeny klasowe, symboliczne, multi, leniwe, asynchroniczne, opcjonalne, konfiguracyjne i strumieniowe — rodzina tokenów."
locale: "pl"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Tokeny {#tokens}

Token to klucz, którego kontener używa do wyszukiwania dostawcy. Nexus dostarcza bogatą rodzinę konstruktorów tokenów przeznaczonych do różnych zastosowań.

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

## Interfejs tokenu {#token-interface}

Każdy token implementuje:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Fantomowe pole `type?: T` przenosi typ wartości na potrzeby sprawdzania w czasie kompilacji; w czasie wykonywania tokeny są dopasowywane przez równość referencji (tożsamość = symbol `id`).

## Rodzaje tokenów {#token-kinds}

### Token klasowy — sama klasa {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Gdy masz konkretną klasę, to sama klasa **jest** tokenem. Jest to idiomatyczna forma dla klas serwisów.

### Token symboliczny — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Nazwa pełni jednocześnie rolę etykiety debugowania **oraz** klucza rejestru: `createToken` buforuje tokeny według nazwy w globalnym rejestrze procesu, więc dwa wywołania `createToken('Logger')` (bez metadanych) zwracają **tę samą** instancję tokenu. W czasie wykonywania tokeny nadal są dopasowywane po tożsamości `symbol` — rejestr jedynie gwarantuje, że dla danej nazwy ta tożsamość jest współdzielona.

Zastosowanie: interfejsy, pakiety konfiguracji, typy zewnętrznych bibliotek.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Zastosowanie: rejestracja wtyczek, łańcuchy middleware, walidatory. Zobacz [Wstrzykiwanie wielokrotne](./multi-injection.md).

### Token opcjonalny — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` pozwala je rozróżnić w czasie wykonywania.

### Token leniwy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Oznacza token jako leniwy (`isLazy: true`); użyj go w parze z `container.resolveLazy(AUTH)`, aby odroczyć tworzenie instancji do pierwszego użycia. Przydatne do przerywania cyklicznych grafów importów. Zobacz [Zależności cykliczne](./circular-dependencies.md).

### Token asynchroniczny — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token konfiguracyjny — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Typowany token przeznaczony specjalnie do pakietów konfiguracji. Moduł `@omnitron-dev/titan/module/config` wykorzystuje je wewnętrznie.

### Token strumieniowy — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Token do strumieniowania wartości (asynchronicznych obiektów iterowalnych). Stosowany w zaawansowanych wzorcach, w których dostawca dostarcza dane w sposób ciągły.

### Token zakresowy — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Wbudowuje domyślny zakres w sam token; dostawcy zarejestrowani pod tym tokenem dziedziczą ten zakres, o ile nie zostanie on jawnie nadpisany.

## Funkcja pomocnicza klasa → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Przydatne, gdy musisz przekazywać token dalej (np. do logów lub komunikatów błędów) bez konieczności ponownego wyprowadzania go z klasy.

## Wstrzykiwanie tokenów {#injecting-tokens}

W klasie użyj `@Inject(TOKEN)` dla tokenów niebędących klasami:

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

Tokeny klasowe nie wymagają `@Inject` — Titan korzysta z metadanych konstruktora emitowanych przez TypeScript. Tokeny oparte na symbolach zawsze wymagają `@Inject`, ponieważ TypeScript nie potrafi ich emitować.

## Unikalność tokenów {#token-uniqueness}

W czasie wykonywania tokeny są dopasowywane po tożsamości `symbol`, a `createToken` wspiera tę tożsamość globalnym rejestrem procesu indeksowanym nazwą: dwa wywołania `createToken('Logger')` (bez metadanych) zwracają **ten sam** token. Przekazanie metadanych omija pamięć podręczną i zwraca nowy, niebuforowany token.

Dla przejrzystości nadal warto zadeklarować współdzielony token raz we wspólnym module i importować go wszędzie, zamiast polegać na rejestrze nazw do uzgadniania niezależnie utworzonych tokenów.

## Konwencje nazewnictwa tokenów {#token-naming-conventions}

| Konwencja             | Przykład                            |
| --------------------- | ----------------------------------- |
| `SCREAMING_SNAKE`     | `LOGGER`, `API_KEY`, `DB_POOL`      |
| Nazwa opisowa         | `'Logger'`, `'DatabasePool'`        |
| Przyrostek `_TOKEN`   | `LOGGER_TOKEN` (moduły ekosystemu)  |
| Przyrostek `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`   |

Moduły ekosystemu (`titan-cache`, `titan-redis` itp.) konsekwentnie stosują przyrostek `_TOKEN` dla swoich eksportowanych tokenów.

## Antywzorce {#anti-patterns}

- **Tokeny tekstowe.** Niektóre frameworki DI akceptują `'logger'` jako token; Nexus tego nie robi. Użyj `createToken`, aby uzyskać typowaną tożsamość.
- **Tokeny deklarowane w pliku implementacji.** Konsument wstrzykujący `LOGGER` nie powinien musieć importować implementacji tylko po to, aby uzyskać token. Umieszczaj tokeny w osobnym pliku (lub w pliku zbiorczym `*.tokens.ts`), który importuje również sama implementacja.
- **Ponowne tworzenie tokenów w miejscach użycia.** Choć `createToken` uzgadnia same nazwy za pośrednictwem globalnego rejestru, ponowne wyprowadzanie tokenu w każdym miejscu wywołania jest kruche (literówka lub dowolny argument metadanych przerywa tożsamość). Zawsze importuj tę samą instancję tokenu.
