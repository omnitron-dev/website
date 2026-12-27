---
sidebar_position: 4
id: "pl/titan/modules-system/authoring-modules"
slug: "/pl/docs/titan/modules-system/authoring-modules"
title: "Tworzenie modułu"
description: "Jak zbudować, spakować i opublikować moduł Titan, aby udostępnić go społeczności."
locale: "pl"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "e4fe0b46b191a153"
---

# Tworzenie modułu {#authoring-a-module}

Oto kanoniczny przepis na zbudowanie modułu Titan. Każdy oficjalny
pakiet `titan-*` powstaje na bazie tego szablonu i każdy moduł
społeczności wart wdrożenia ma taką samą strukturę.

Celem jest **moduł, który wygląda i zachowuje się jak oficjalny**:
typowane opcje `forRoot`, serwisy świadome cyklu życia, eksportowane
tokeny, dokumentacja w tym samym formacie — gotowy do wpięcia
w istniejącą aplikację bez niespodzianek.

## Co oznacza „moduł” w Titan {#what-a-module-means-in-titan}

Moduł to klasa z dekoratorem `@Module`, która:

1. **Deklaruje dostawców (providers)** — serwisy przekazywane do kontenera.
2. **Deklaruje eksporty (exports)** — dostawców widocznych dla modułów importujących.
3. **Opcjonalnie udostępnia statyczną fabrykę `forRoot` (oraz `forRootAsync`)**,
   zwracającą `DynamicModule` i konfigurującą swoich dostawców na podstawie
   opcji przekazanych przez wywołującego.

Ten wzorzec pozwala każdej aplikacji Titan komponować własny zestaw
modułów z potrzebną konfiguracją — ten sam kod, różne powiązania.

## Szkielet pakietu {#package-skeleton}

Zacznij od takiego układu plików:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — klasa @Module + forRoot
  - `foo.service.ts` — główny serwis udostępniany odbiorcom
  - `foo.types.ts` — typy publiczne (opcje, interfejsy)
  - `foo.tokens.ts` — tokeny DI dla każdego eksportu
  - `foo.decorators.ts` — opcjonalnie: dekoratory, jeśli są potrzebne
  - `index.ts` — publiczny plik barrel
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Podstawy `package.json` {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**Zawsze** deklaruj `@omnitron-dev/titan` jako `peerDependency` —
nigdy jako zwykłą zależność. W przeciwnym razie odbiorca skończy
z dwiema kopiami frameworka, a mechanizm DI przestanie działać po cichu.

## Krok 1 — zdefiniuj interfejs opcji {#step-1--define-the-options-interface}

Metoda `forRoot` każdego modułu przyjmuje pojedynczy obiekt opcji.
Umieść jego interfejs w pliku `*.types.ts`:

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

Konwencje nazewnictwa:

- Nazwa interfejsu = `I` + nazwa modułu + `ModuleOptions`
- Wariant asynchroniczny = to samo + `Async`
- Każde pole udokumentowane komentarzem JSDoc
- Pola opcjonalne kończą się znakiem `?`; pola wymagane nie

## Krok 2 — zdefiniuj tokeny DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Tokeny trafiają do osobnego pliku, dzięki czemu odbiorcy mogą je
importować bez wciągania samej implementacji.

## Krok 3 — napisz serwis {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.getLogger().child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug('fetch', { path });
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**Najważniejsze konwencje:**

- `@Injectable()`, aby kontener mógł utworzyć instancję serwisu.
- Wstrzykuj pakiet opcji za pomocą dedykowanego tokenu; **nigdy**
  nie wstrzykuj `IFooModuleOptions` bezpośrednio.
- Wstrzykuj logger, aby odbiorcy widzieli, co robi Twój moduł.
- Implementuj interfejsy cyklu życia (`OnInit`, `OnStart`, `OnStop`,
  `OnDestroy`), jeśli Twój serwis utrzymuje zasoby.

## Krok 4 — napisz klasę modułu {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` na klasie jest celowo puste** — metody
`forRoot`/`forRootAsync` tworzą w momencie wywołania obiekt
`DynamicModule` zawierający właściwą listę dostawców.

## Krok 5 — napisz publiczny plik barrel {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

Eksportuj wyłącznie to, co jest naprawdę publiczne. Wewnętrzne
funkcje pomocnicze pozostają nieeksportowane.

## Krok 6 — napisz plik README dla odbiorców {#step-6--write-the-consumer-facing-readme}

Plik README stanowi publiczny kontrakt. Użyj poniższego szkieletu
(tego samego formatu używa każdy oficjalny moduł):

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## Opcjonalnie — wzorce opcji asynchronicznych {#optional--async-options-patterns}

W przypadku modułów, których opcje muszą zostać wczytane z `ConfigModule`
lub innego asynchronicznego źródła, `forRootAsync` obsługuje kilka
rodzajów fabryk:

### `useFactory` (najczęstszy) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — dla fabryk z własnymi zależnościami {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — gdy klasa fabryki jest już dostarczona {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opcjonalnie — dekoratory {#optional--decorators}

Jeśli Twój moduł zyskuje na zastosowaniu dekoratora (np. `@FooCache`,
`@FooLog`), umieść go w `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Natomiast w przypadku dekoratorów na poziomie metod zastosuj wzorzec
`createMethodInterceptor` z `@omnitron-dev/titan/decorators`.

## Opcjonalnie — wskaźnik kondycji {#optional--health-indicator}

Jeśli Twój moduł komunikuje się z zewnętrzną zależnością, dołącz
wskaźnik kondycji umożliwiający rejestrację w
[`titan-health`](../modules/health.mdx):

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

Wyeksportuj go jako `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Lista kontrolna konwencji modułu {#module-conventions-checklist}

Gdy Twój moduł będzie gotowy do udostępnienia, sprawdź poniższe punkty:

- [ ] `@omnitron-dev/titan` jest zadeklarowany jako `peerDependency` (a nie `dependency`)
- [ ] Klasa modułu nazywa się `TitanFooModule` (zgodnie z oficjalną konwencją nazewnictwa)
- [ ] `forRoot(options)` zwraca `DynamicModule` z jawnymi polami `providers` / `exports`
- [ ] `forRootAsync(options)` istnieje, jeśli opcje mogą pochodzić z innego modułu
- [ ] Każdy publiczny eksport znajduje się w `index.ts`; nic nie wycieka przez głębokie importy
- [ ] Każdy token DI jest typowany (`createToken<T>(name)`)
- [ ] Główny serwis ma dekorator `@Injectable()`
- [ ] Hooki cyklu życia (`onInit`/`onStart`/`onStop`/`onDestroy`) są zaimplementowane tam, gdzie wymaga tego stan
- [ ] Interfejs opcji jest w pełni udokumentowany komentarzami JSDoc
- [ ] Plik README ma strukturę oficjalnego modułu
- [ ] Wskaźnik kondycji jest eksportowany, jeśli moduł zarządza zewnętrzną zależnością
- [ ] Zestaw testów obejmuje ścieżkę poprawną, cykl życia oraz obsługę błędów

## Publikacja {#publishing}

Przed opublikowaniem własnego modułu sprawdź zawartość pakietu. Wybierz
rejestr, w którym kontrolujesz zakres (scope). [Czytelnicy Omnitron](../../getting-started/package-registry.md#access)
mają wyłącznie uprawnienia do pobierania.

```bash
pnpm build
npm pack --dry-run
```

Aby dodać moduł do dokumentacji Titan:

1. Dodaj wpis w sekcji [Moduły społeczności](../modules/community.mdx)
   z adresem URL pakietu oraz jednozdaniowym opisem przeznaczenia.
2. Otwórz PR w repozytorium `omnitron-dev/omni`, wskazując swoje
   repozytorium, deklarację utrzymania oraz linki do dokumentacji i testów.

## Praktyczny przykład — kompletny `titan-foo` {#worked-example--complete-titan-foo}

Zbierając wszystko w jedną całość:

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

Kod odbiorcy:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

Odbiorca korzystający z Twojego modułu nie powinien być w stanie
odróżnić, czy jest to moduł oficjalny, czy społecznościowy. Taki
jest nasz standard.

## Zobacz także {#see-also}

- [System modułów / Definiowanie modułów](./defining-modules.md) — podstawy
  działania modułów
- [System modułów / Moduły dynamiczne](./dynamic-modules.md) — wzorce
  forRoot / forRootAsync
- [Moduły społeczności](../modules/community.mdx) — jak zarejestrować
  swój moduł w katalogu
- [Testowanie / Moduły](../testing/modules.md) — pisanie testów dla
  modułu, na których odbiorcy mogą polegać
