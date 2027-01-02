---
sidebar_position: 4
id: "pl/titan/di/tokens"
slug: "/pl/docs/titan/di/tokens"
title: "Tokeny"
description: "Klasy, symbole, tokeny multi-, leniwe, asynchroniczne, opcjonalne, konfiguracyjne i strumieniowe — rodzina tokenów."
locale: "pl"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Tokeny {#tokens}

Token to klucz używany przez kontener do wyszukiwania dostawcy (providera). Nexus oferuje rozbudowaną rodzinę konstruktorów tokenów przeznaczonych do różnych zastosowań.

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

## Interfejs tokena {#token-interface}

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

Fantomowe pole `type?: T` przenosi typ wartości na potrzeby sprawdzania w czasie kompilacji; w czasie wykonania tokeny są dopasowywane przez równość referencyjną (tożsamość = symbol `id`).

## Rodzaje tokenów {#token-kinds}

### Token klasowy — sama klasa {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Gdy dysponujesz konkretną klasą, to właśnie ona **jest** tokenem. Jest to idiomatyczna forma dla klas serwisowych.

### Token symbolowy — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Nazwa pełni zarówno rolę etykiety debugowej, **jak i** klucza w rejestrze: `createToken` buforuje według nazwy w globalnym rejestrze procesu, dzięki czemu dwa wywołania `createToken('Logger')` (bez metadanych) zwracają **tę samą** instancję tokena. W czasie wykonania tokeny nadal są dopasowywane na podstawie tożsamości typu `symbol` — rejestr jedynie gwarantuje współdzielenie tej tożsamości dla danej nazwy.

Zastosowanie: interfejsy, pakiety konfiguracyjne, typy pochodzące z zewnętrznych bibliotek.

### Token wielokrotny (multi-token) — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Użyj `resolveAll(token)` (lub `@InjectAll(token)` z `@omnitron-dev/titan/decorators`) — wywołanie `container.resolve(VALIDATORS)` zwraca wyłącznie pierwszego dostawcę. Zastosowanie: rejestracja wtyczek, łańcuchy middleware, walidatory. Zobacz [Wstrzykiwanie wielokrotne](./multi-injection.md).

### Token opcjonalny — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

Funkcja `isOptionalToken(token)` pozwala odróżnić je w czasie wykonania.

### Token leniwy (lazy) — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Oznacza token jako leniwy (`isLazy: true`); połącz go z `container.resolveLazy(AUTH)`, aby odroczyć konstrukcję obiektu do momentu pierwszego użycia. Przydatne do przerywania cyklicznych grafów importów. Zobacz [Zależności cykliczne](./circular-dependencies.md).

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

Typowany token przeznaczony specjalnie dla pakietów konfiguracyjnych, przechowujący opcjonalne metadane `validate` oraz `defaults` dla odbiorców odczytujących definicje tokenów konfiguracyjnych.

### Token strumieniowy — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Token przeznaczony dla wartości strumieniowych (asynchronicznych obiektów iterowalnych). Stosowany w zaawansowanych wzorcach, w których dostawca zwraca dane w sposób ciągły.

### Token z zakresem (scoped) — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Dołącza do tokena pole metadanych `scope` na potrzeby dokumentacji i inspekcji (`RegistrationService` nie wymusza `token.scope` automatycznie — aby wymusić zakres cyklu życia, ustaw `scope` w definicji dostawcy, w dekoratorze `@Injectable({ scope })` lub w opcjach rejestracji).

## Funkcja pomocnicza klasa → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Przydatne, gdy trzeba przekazywać token dalej (np. do logów lub komunikatów o błędach) bez konieczności ponownego wyprowadzania go z klasy.

## Wstrzykiwanie tokenów {#injecting-tokens}

Wewnątrz klasy użyj dekoratora `@Inject(TOKEN)` dla tokenów innych niż klasowe:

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

Tokeny klasowe nie wymagają `@Inject` — Titan korzysta z emitowanych przez TypeScript metadanych konstruktora. Tokeny oparte na symbolach zawsze wymagają `@Inject`, ponieważ TypeScript nie potrafi ich wyemitować.

## Unikalność tokenów {#token-uniqueness}

Tokeny są dopasowywane w czasie wykonania na podstawie tożsamości `symbol`, a `createToken` opiera tę tożsamość na globalnym w skali procesu rejestrze indeksowanym nazwą: dwa wywołania `createToken('Logger')` (bez metadanych) zwracają **ten sam** token. Przekazanie metadanych omija pamięć podręczną i tworzy nowy, niebuforowany token.

Dla przejrzystości nadal warto zadeklarować współdzielony token raz we wspólnym module i importować go wszędzie, zamiast polegać na rejestrze nazw do uzgadniania niezależnie utworzonych tokenów.

## Konwencje nazewnictwa tokenów {#token-naming-conventions}

| Konwencja | Przykład |
| --- | --- |
| `SCREAMING_SNAKE` | `LOGGER`, `API_KEY`, `DB_POOL` |
| Nazwa opisowa | `'Logger'`, `'DatabasePool'` |
| Przyrostek `_TOKEN` | `LOGGER_TOKEN` (moduły ekosystemu) |
| Przyrostek `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS` |

Moduły ekosystemu (`titan-cache`, `titan-redis` itd.) konsekwentnie stosują przyrostek `_TOKEN` dla eksportowanych przez siebie tokenów.

## Antywzorce {#anti-patterns}

- **Surowe tokeny będące łańcuchami znaków lub symbolami.** Choć `ServiceIdentifier<T>` akceptuje surowe tokeny typu `string` i `symbol` zarówno w czasie kompilacji, jak i wykonania, czyste łańcuchy znaków nie niosą fantomowego typu wartości i sprzyjają cichym kolizjom wynikającym z literówek. Wybieraj `createToken<T>(name)`, aby uzyskać typowaną tożsamość.
- **Tokeny deklarowane w pliku implementacji.** Konsument wstrzykujący `LOGGER` nie powinien musieć importować implementacji tylko po to, aby uzyskać token. Umieszczaj tokeny w osobnym pliku (lub w pliku zbiorczym `*.tokens.ts`), który importuje również sama implementacja.
- **Ponowne tworzenie tokenów w miejscach użycia.** Mimo że `createToken` uzgadnia same nazwy za pośrednictwem globalnego rejestru, ponowne tworzenie tokena w każdym miejscu wywołania jest kruche (literówka lub przekazanie dowolnego argumentu metadanych zrywa tożsamość). Zawsze importuj tę samą instancję tokena.
