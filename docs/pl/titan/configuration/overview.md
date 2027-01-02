---
sidebar_position: 1
id: "pl/titan/configuration/overview"
slug: "/pl/docs/titan/configuration/overview"
title: "Konfiguracja"
description: "Warstwowa, walidowana konfiguracja z przeładowywaniem na gorąco dla aplikacji Titan."
locale: "pl"
canonicalId: "titan/configuration/overview"
canonicalSha256: "73f144a1243cbda8"
---

# Konfiguracja {#configuration}

`ConfigModule` to jedna z podstawowych usług automatycznie ładowanych w każdej
aplikacji Titan (obok `LoggerModule` i singletona `Netron` pod tokenem `NETRON_TOKEN`).
Wyłącz ją za pomocą `disableCoreModules: true`, jeśli musisz dostarczyć własną implementację.

To jest punkt wyjścia. Szczegóły znajdziesz w:

- [Źródła](./sources.md) — pliki, env, argv, obiekty, źródła zdalne.
- [Walidacja](./validation.md) — konfiguracja weryfikowana schematem przy starcie aplikacji.
- [Przeładowywanie na gorąco](./hot-reload.md) — `ConfigWatcherService` i callback `onChange`.

## Model mentalny {#the-mental-model}

Konfiguracja ma charakter **warstwowy**: wiele źródeł łączy się w jeden
typowany obiekt. Późniejsze źródła nadpisują wcześniejsze. Opcjonalnie
całość jest walidowana względem schematu Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` przyjmuje również opcje `defaults` (skrócone wartości domyślne inline),
`cache: { enabled, ttl }`, `global` oraz `environment`. Do konfiguracji asynchronicznej użyj
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, a do
typowanych poddrzew funkcji użyj `ConfigModule.forFeature(name, schema)`.

> **Trzy zastrzeżenia dotyczące `ConfigModule` w wersji `v0.4.48`:**
> - `defaults` jest **ignorowane za każdym razem, gdy podano również `sources`** — jeśli przekazujesz
>   `sources`, umieść zamiast tego `{ type: 'object', data: defaults }` jako pierwszy element w `sources`.
> - `ConfigModule.forRootAsync({ imports })` **nie** dołącza `imports` do
>   zwracanego `DynamicModule` — zaimportuj moduły wymagane przez `inject` bezpośrednio w
>   swoim module głównym lub module funkcji.
> - `ConfigModule.forFeature(name, schema)` rejestruje swój walidowany asynchroniczny
>   provider fabrykujący pod tokenem `createToken(\`Config:${name}\`)` (z
>   `@omnitron-dev/titan/nexus`), więc wstrzyknij ten token, aby otrzymać typowany wycinek konfiguracji.

## Odczyt konfiguracji {#reading-config}

### Przez `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` zwraca wartość spod ścieżki z kropkami, używając
typu generycznego `<T>` podanego przez wywołującego (**nie** jest on automatycznie wywodzony ze
schematu Zod na poziomie modułu). Użyj `getTyped<T>(schema, path?)` (lub
`ConfigModule.forFeature(name, schema)`), gdy potrzebujesz walidacji Zod,
wywnioskowanych typów zwracanych oraz zastosowania wartości `.default()` / `.prefault()` ze schematu Zod.

### Przez dekoratory {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` z `@omnitron-dev/titan/module/config` to skrócony dekorator parametru
dla `@Inject(CONFIG_SERVICE_TOKEN)` — wstrzykuje on **instancję `ConfigService`**,
a nie surowy obiekt konfiguracji. (Uwaga: `@omnitron-dev/titan/decorators` eksportuje
osobny dekorator `@InjectConfig(path)` oparty na wewnętrznym magazynie konfiguracji Nexus.)

:::warning{title="Dekoratory konfiguracji obsługujące wyłącznie metadane w wersji `v0.4.48`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` oraz `@ConfigProvider` (dekorator metody) z
`@omnitron-dev/titan/module/config` są w wersji `v0.4.48` zaślepkami przechowującymi wyłącznie metadane i
**nie** są podpięte do `ConfigModule`, `ConfigService` ani systemu DI Nexus (`@Config`
odczytuje `this.__configService`, którego nic nie ustawia, więc zawsze przyjmuje wartość
`undefined`). Zawsze wstrzykuj `ConfigService` przez `@Inject(CONFIG_SERVICE_TOKEN)`
(lub `@InjectConfig()`) i subskrybuj zmiany za pomocą `config.onChange(...)`.
:::

## Dlaczego warto walidować przy starcie {#why-validate-at-boot}

Typowany schemat konfiguracji oznacza, że:

- **Błędna konfiguracja powoduje błąd już przy starcie**, a nie dopiero przy pierwszym wywołaniu,
  które potrzebuje nieprawidłowej wartości.
- **Typowane odczyty poddrzew** — `config.getTyped(CacheConfigSchema, 'cache')`
  oraz `ConfigModule.forFeature('cache', CacheConfigSchema)` zwracają
  wywnioskowany typ Zod z zastosowanymi wartościami domyślnymi.
- **Dokumentacja znajduje się w schemacie** — czytelnicy wiedzą, jaką konfigurację
  przyjmuje aplikacja, czytając bezpośrednio schemat Zod.

## Kiedy czego użyć {#when-to-use-what}

| Podejście | Kiedy stosować |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Odczyt pojedynczych kluczy lub dynamicznych ścieżek kluczy |
| `ConfigService.getTyped(schema, path?)` | Walidowane, typowane odczyty poddrzew z zastosowanymi wartościami domyślnymi Zod |
| `ConfigModule.forFeature(name, schema)` | Dostarczanie zwalidowanego wycinka konfiguracji funkcji do modułu |
| Stałe czasu kompilacji | Wartości czasu kompilacji, które nie zmieniają się w zależności od środowiska |

Dla wartości zmieniających się w zależności od środowiska **zawsze** używaj konfiguracji —
zahardkodowanie `localhost:5432` w kodzie przywiązuje aplikację do jednego wdrożenia.

## Czytaj dalej {#read-on}

- [Źródła](./sources.md) — każdy typ źródła oraz to, co przyjmuje.
- [Walidacja](./validation.md) — wzorce schematów i obsługa
  błędów.
- [Przeładowywanie na gorąco](./hot-reload.md) — `ConfigWatcherService` oraz
  callback `ConfigService.onChange()`.
