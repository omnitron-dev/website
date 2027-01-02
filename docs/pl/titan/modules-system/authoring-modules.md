---
sidebar_position: 4
id: "pl/titan/modules-system/authoring-modules"
slug: "/pl/docs/titan/modules-system/authoring-modules"
title: "Tworzenie modułu"
description: "Jak zbudować, spakować i opublikować moduł Titan, aby udostępnić go społeczności."
locale: "pl"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# Tworzenie modułu {#authoring-a-module}

Oto kanoniczny przepis na zbudowanie modułu Titan. Każdy
oficjalny pakiet `titan-*` powstaje na bazie tego szablonu, a każdy
warty uwagi moduł społecznościowy zachowuje dokładnie tę samą strukturę.

Celem jest **moduł, który wygląda i zachowuje się jak oficjalny**:
z typowanymi opcjami `forRoot`, serwisami świadomymi cyklu życia, wyeksportowanymi tokenami,
udokumentowany w tym samym formacie i gotowy do wpięcia w istniejącą
aplikację bez żadnych niespodzianek.

## Co oznacza „moduł” w Titan {#what-a-module-means-in-titan}

Moduł to klasa z dekoratorem `@Module`, która:

1. **Deklaruje dostawców (providers)** — serwisy dostarczane do kontenera.
2. **Deklaruje eksporty** — dostawców widocznych dla modułów importujących.
3. **Opcjonalnie udostępnia statyczną fabrykę `forRoot` (oraz `forRootAsync`)**,
   która zwraca obiekt `DynamicModule`, konfigurując swoich dostawców
   na podstawie opcji przekazanych przez wywołującego.

Ten wzorzec pozwala każdej aplikacji Titan skomponować własny zestaw modułów
z potrzebną konfiguracją — ten sam kod, różne powiązania.

## Szkielet pakietu {#package-skeleton}

Zacznij od takiego układu plików:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — klasa `@Module` + `forRoot`
  - `foo.service.ts` — główny serwis udostępniany odbiorcom
  - `foo.types.ts` — publiczne typy (opcje, interfejsy)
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
nigdy jako zwykłą zależność (`dependencies`). W przeciwnym razie odbiorca skończy
z dwiema kopiami frameworka, a wstrzykiwanie zależności (DI) przestanie działać po cichu.

## Krok 1 — zdefiniowanie interfejsu opcji {#step-1--define-the-options-interface}

Metoda `forRoot` każdego modułu przyjmuje pojedynczy obiekt z opcjami. Umieść ten
interfejs w pliku `*.types.ts`:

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

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

Przyjęte konwencje nazewnictwa:

- Nazwa interfejsu = `I` + nazwa modułu + `ModuleOptions`
- Wariant asynchroniczny = to samo + `Async`
- Każde pole udokumentowane za pomocą JSDoc
- Pola opcjonalne kończą się znakiem `?`; pola wymagane go nie mają

## Krok 2 — zdefiniowanie tokenów DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Tokeny trafiają do osobnego pliku, aby odbiorcy mogli je importować bez
wciągania samej implementacji.

## Krok 3 — napisanie serwisu {#step-3--write-the-service}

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
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug({ path }, 'fetch');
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

**Kluczowe konwencje:**

- Dekorator `@Injectable()`, aby kontener mógł go rozwiązać.
- Wstrzykuj pakiet opcji przez dedykowany token; **nigdy** nie
  wstrzykuj `IFooModuleOptions` bezpośrednio.
- Wstrzykuj logger, aby odbiorcy widzieli, co robi Twój moduł.
- Implementuj hooki cyklu życia dostawcy (`OnInit`, `OnDestroy` / `dispose`) w
  swoich serwisach, jeśli utrzymują zasoby, oraz hooki modułu (`onStart`, `onStop`)
  w klasie `@Module` (`IModule`), gdy moduł zarządza zewnętrznymi cyklami życia.

## Krok 4 — napisanie klasy modułu {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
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
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**Dekorator `@Module({})` na klasie jest celowo pusty** — to metody
`forRoot`/`forRootAsync` w momencie wywołania tworzą `DynamicModule`
zawierający faktyczną listę dostawców.

## Krok 5 — napisanie publicznego pliku barrel {#step-5--write-the-public-barrel}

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

Eksportuj wyłącznie to, co rzeczywiście publiczne. Wewnętrzne funkcje pomocnicze pozostają niewyeksportowane.

## Krok 6 — napisanie pliku README dla odbiorców {#step-6--write-the-consumer-facing-readme}

Plik README stanowi publiczny kontrakt. Użyj poniższego szkieletu (tego samego
układu, z którego korzysta każdy oficjalny moduł):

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

W przypadku modułów, których opcje muszą być wczytane z `ConfigModule` lub
innego źródła asynchronicznego, `forRootAsync` obsługuje kilka fabryk:

### `useFactory` (najczęstszy) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — dla fabryk z własnymi zależnościami {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

Jeśli Twój moduł zyska na użyciu dekoratora (np. `@FooCache`,
`@FooLog`), umieść go w pliku `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Natomiast dla dekoratorów na poziomie metod zastosuj wzorzec `createMethodInterceptor`
z `@omnitron-dev/titan/decorators`.

## Opcjonalnie — wskaźnik kondycji (health indicator) {#optional--health-indicator}

Jeśli Twój moduł komunikuje się z zewnętrzną zależnością, dołącz wskaźnik
kondycji (health indicator), aby odbiorcy mogli zarejestrować go w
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

- [ ] `@omnitron-dev/titan` jest w `peerDependency` (nie w `dependency`)
- [ ] Klasa modułu nazywa się `TitanFooModule` (zgodnie z oficjalnym nazewnictwem)
- [ ] `forRoot(options)` zwraca `DynamicModule` z jawnymi polami
  `providers` / `exports`
- [ ] `forRootAsync(options)` istnieje, jeśli opcje mogą pochodzić z innego modułu
- [ ] Każdy publiczny eksport znajduje się w `index.ts`; nic nie wycieka przez głębokie
  importy
- [ ] Każdy token DI jest typowany (`createToken<T>(name)`)
- [ ] Główny serwis ma dekorator `@Injectable()`
- [ ] Hooki cyklu życia (`onInit` / `onDestroy` w dostawcach; `onStart` /
  `onStop` w klasach `@Module`) są zaimplementowane tam, gdzie wymaga tego stan
- [ ] Interfejs opcji jest w pełni udokumentowany za pomocą JSDoc
- [ ] README jest zgodny ze strukturą oficjalnego modułu
- [ ] Wyeksportowano wskaźnik kondycji, jeśli moduł zarządza zewnętrzną zależnością
- [ ] Zestaw testów obejmuje ścieżkę pozytywną (happy path), cykl życia i obsługę błędów

## Publikacja {#publishing}

Przed opublikowaniem własnego modułu sprawdź zawartość pakietu. Wybierz rejestr, w którym kontrolujesz dany scope. [Osoby z uprawnieniami odczytu w Omnitron](../../getting-started/package-registry.md#access) mają wyłącznie dostęp do pobierania.

```bash
pnpm build
npm pack --dry-run
```

Aby dodać moduł do dokumentacji Titan:

1. Dodaj wpis w sekcji [Moduły społeczności](../modules/community.mdx)
   zawierający URL pakietu + jednozdaniowy opis przeznaczenia.
2. Otwórz PR w repozytorium `omnitron-dev/omni`, wskazując swoje repozytorium,
   deklarację utrzymania oraz linki do dokumentacji i testów.

## Praktyczny przykład — kompletny `titan-foo` {#worked-example--complete-titan-foo}

Składając wszystko w całość:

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

Odbiorca:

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

Odbiorca korzystający z Twojego modułu nie powinien być w stanie odróżnić, czy jest to moduł
oficjalny, czy społecznościowy. Taka jest poprzeczka.

## Zobacz także {#see-also}

- [System modułów / Definiowanie modułów](./defining-modules.md) — podstawy
  modułów
- [System modułów / Moduły dynamiczne](./dynamic-modules.md) —
  wzorce `forRoot` / `forRootAsync`
- [Moduły społeczności](../modules/community.mdx) — jak zarejestrować
  swój moduł w katalogu
- [Testowanie / Moduły](../testing/modules.md) — jak pisać testy dla
  modułu, na których odbiorcy mogą polegać
