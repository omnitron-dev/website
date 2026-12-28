---
sidebar_position: 4
id: "pl/titan/di/tokens"
slug: "/pl/docs/titan/di/tokens"
title: "Tokeny"
description: "Klasowe, symbolowe, multi, leniwe, asynchroniczne, opcjonalne, konfiguracyjne, strumieniowe — rodzina tokenów."
locale: "pl"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# Tokeny {#tokens}

Token to klucz używany przez kontener do wyszukania providera. Nexus
dostarcza bogatą rodzinę konstruktorów tokenów do różnych zastosowań.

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

Fantomowe pole `type?: T` przenosi typ wartości na potrzeby sprawdzania
w czasie kompilacji; w czasie wykonywania tokeny są dopasowywane przez
równość referencyjną (tożsamość = symbol `id`).

## Rodzaje tokenów {#token-kinds}

### Token klasowy — sama klasa {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Gdy masz konkretną klasę, to ona **jest** tokenem. Jest to
idiomatyczna forma dla klas serwisów.

### Token symbolowy — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Nazwa pełni rolę zarówno etykiety debugowania, **jak i** klucza w rejestrze:
`createToken` buforuje według nazwy w rejestrze globalnym dla procesu,
dzięki czemu dwa wywołania `createToken('Logger')` (bez metadanych)
zwracają **tę samą** instancję tokena. W czasie wykonywania tokeny nadal są
dopasowywane według tożsamości `symbol` — rejestr gwarantuje jedynie, że
ta tożsamość jest współdzielona dla danej nazwy.

Zastosowanie: interfejsy, pakiety konfiguracyjne, typy z bibliotek zewnętrznych.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Użyj `resolveAll(token)` (lub `@InjectAll(token)` z
`@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` zwraca
tylko pierwszego providera. Zastosowanie: rejestracja wtyczek, łańcuchy middleware,
walidatory. Zobacz [Wstrzykiwanie wielokrotne](./multi-injection.md).

### Token opcjonalny — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

Funkcja `isOptionalToken(token)` rozróżnia je w czasie wykonywania.

### Token leniwy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Oznacza token jako leniwy (`isLazy: true`); połącz go z
`container.resolveLazy(AUTH)`, aby odroczyć tworzenie instancji do pierwszego
użycia. Przydatne do przerywania cyklicznych grafów importów. Zobacz
[Zależności cykliczne](./circular-dependencies.md).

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

Typowany token przeznaczony specjalnie do pakietów konfiguracyjnych.
Moduł `@omnitron-dev/titan/module/config` wykorzystuje go wewnętrznie.

### Token strumieniowy — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Token do strumieniowania wartości (asynchronicznych obiektów iterowalnych).
Stosowany w zaawansowanych wzorcach, w których provider dostarcza dane w sposób ciągły.

### Token z zakresem — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Wbudowuje domyślny zakres (scope) bezpośrednio w token; providery rejestrowane
pod tym tokenem dziedziczą ten zakres, o ile nie zostanie on jawnie nadpisany.

## Helper klasa → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Przydatne, gdy trzeba przekazywać token dalej (np. w logach lub komunikatach
błędów) bez ponownego wyprowadzania go z klasy.

## Wstrzykiwanie tokenów {#injecting-tokens}

W klasie użyj `@Inject(TOKEN)` dla tokenów innych niż klasowe:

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

Tokeny klasowe nie wymagają `@Inject` — Titan korzysta z metadanych
konstruktora emitowanych przez TypeScript. Tokeny oparte na symbolach
zawsze wymagają `@Inject`, ponieważ TypeScript nie potrafi ich wyemitować.

## Unikalność tokenów {#token-uniqueness}

W czasie wykonywania tokeny są dopasowywane według tożsamości `symbol`,
a `createToken` wspiera tę tożsamość rejestrem globalnym dla procesu
indeksowanym nazwą: dwa wywołania `createToken('Logger')` (bez metadanych)
zwracają **ten sam** token. Przekazanie metadanych omija pamięć podręczną
i zwraca nowy, niebuforowany token.

Dla przejrzystości nadal warto deklarować współdzielony token raz we wspólnym
module i importować go wszędzie, zamiast polegać na rejestrze nazw do
uzgadniania niezależnie tworzonych tokenów.

## Konwencje nazewnictwa tokenów {#token-naming-conventions}

| Konwencja             | Przykład                              |
| --------------------- | ------------------------------------- |
| `SCREAMING_SNAKE`     | `LOGGER`, `API_KEY`, `DB_POOL`        |
| Nazwa opisowa         | `'Logger'`, `'DatabasePool'`          |
| Przyrostek `_TOKEN`   | `LOGGER_TOKEN` (moduły ekosystemu)    |
| Przyrostek `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`     |

Moduły ekosystemu (`titan-cache`, `titan-redis` itd.) konsekwentnie stosują
przyrostek `_TOKEN` dla swoich eksportowanych tokenów.

## Antywzorce {#anti-patterns}

- **Gołe tokeny tekstowe lub symbolowe.** Choć `ServiceIdentifier<T>` akceptuje
  surowe tokeny typu `string` oraz `symbol` zarówno w czasie kompilacji, jak i
  wykonywania, gołe ciągi znaków nie przenoszą fantomowego typu wartości i sprzyjają
  cichym kolizjom wynikającym z literówek. Do typowanej tożsamości preferuj
  `createToken<T>(name)`.
- **Tokeny deklarowane w pliku implementacji.** Konsument wstrzykujący `LOGGER`
  nie powinien być zmuszony do importowania implementacji wyłącznie po to, aby
  uzyskać token. Umieszczaj tokeny w osobnym pliku (lub w pliku zbiorczym
  `*.tokens.ts`), który importuje również sama implementacja.
- **Ponowne tworzenie tokenów w miejscach użycia.** Choć `createToken` uzgadnia
  same nazwy za pośrednictwem globalnego rejestru, ponowne wyprowadzanie tokena
  w każdym miejscu wywołania jest kruche (literówka lub dowolny argument metadanych
  przerywa tożsamość). Zawsze importuj tę samą instancję tokena.
