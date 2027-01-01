---
sidebar_position: 1
id: "pl/titan/configuration/overview"
slug: "/pl/docs/titan/configuration/overview"
title: "Konfiguracja"
description: "Warstwowa, walidowana konfiguracja z obsługą hot-reload dla aplikacji Titan."
locale: "pl"
canonicalId: "titan/configuration/overview"
canonicalSha256: "7df5436bad0c4410"
---

# Konfiguracja {#configuration}

`ConfigModule` to jeden z dwóch modułów podstawowych ładowanych automatycznie z każdą
aplikacją Titan (drugim jest `LoggerModule`). Wyłącz go za pomocą
`disableCoreModules: true`, jeśli musisz dostarczyć własny.

To jest punkt wyjścia. Szczegóły znajdziesz w:

- [Źródła](./sources.md) — pliki, zmienne środowiskowe (env), argv, obiekty, źródła zdalne.
- [Walidacja](./validation.md) — konfiguracja sprawdzana schematem przy starcie.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` oraz callback `onChange`.

## Model mentalny {#the-mental-model}

Konfiguracja jest **warstwowa**: wiele źródeł łączy się w jeden
typowany obiekt. Późniejsze źródła nadpisują wcześniejsze. Opcjonalnie
jest walidowana względem schematu Zod.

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

`ConfigModule.forRoot` przyjmuje również `defaults` (skrócone wartości domyślne inline),
`cache: { enabled, ttl }`, `global` oraz `environment`. Do konfiguracji asynchronicznej użyj
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, a
dla typowanych poddrzew funkcji użyj `ConfigModule.forFeature(name, schema)`.

## Odczytywanie konfiguracji {#reading-config}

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

`get<T>(path, default?)` zwraca wartość pod ścieżką z kropkami przy użyciu
typu generycznego `<T>` przekazanego przez wywołującego (**nie** jest ona automatycznie typowana na podstawie
schematu Zod na poziomie modułu). Użyj `getTyped<T>(schema, path?)` (lub
`ConfigModule.forFeature(name, schema)`), gdy chcesz zastosować walidację Zod,
wnioskowane typy zwracane oraz wartości `.default()` / `.prefault()` z Zod.

### Przez dekoratory {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` z `@omnitron-dev/titan/module/config` to skrót dekoratora
parametru dla `@Inject(CONFIG_SERVICE_TOKEN)` — wstrzykuje on
**instancję `ConfigService`**, a nie surowy obiekt konfiguracji. (Uwaga:
`@omnitron-dev/titan/decorators` eksportuje osobny dekorator `@InjectConfig(path)`
oparty na wewnętrznym magazynie konfiguracji Nexus.)

:::warning{title="Dekoratory konfiguracji będące wyłącznie metadanymi w `v0.4.45`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` oraz `@ConfigProvider` (dekorator metody) z
`@omnitron-dev/titan/module/config` to w wersji `v0.4.45` zaślepki przechowujące wyłącznie metadane i
**nie są** podpięte do `ConfigModule`, `ConfigService` ani DI Nexus (`@Config`
odczytuje `this.__configService`, którego nic nie ustawia, więc zawsze ewaluuje się do
`undefined`). Zawsze wstrzykuj `ConfigService` przez `@Inject(CONFIG_SERVICE_TOKEN)`
(lub `@InjectConfig()`) i subskrybuj zmiany za pomocą `config.onChange(...)`.
:::

## Dlaczego warto walidować przy starcie {#why-validate-at-boot}

Typowany schemat konfiguracji oznacza, że:

- **Błędna konfiguracja powoduje awarię już przy uruchomieniu**, a nie przy pierwszym wywołaniu,
  które potrzebuje nieprawidłowej wartości.
- **Typowane odczyty poddrzew** — `config.getTyped(CacheConfigSchema, 'cache')`
  oraz `ConfigModule.forFeature('cache', CacheConfigSchema)` zwracają
  wnioskowany typ Zod z zastosowanymi wartościami domyślnymi.
- **Dokumentacja znajduje się w schemacie** — czytelnicy wiedzą, jaką konfigurację
  przyjmuje aplikacja, czytając schemat Zod.

## Kiedy czego używać {#when-to-use-what}

| Podejście | Kiedy |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Odczytywanie pojedynczych kluczy lub dynamicznych ścieżek kluczy |
| `ConfigService.getTyped(schema, path?)` | Walidowane, typowane odczyty poddrzew z zastosowanymi wartościami domyślnymi Zod |
| `ConfigModule.forFeature(name, schema)` | Dostarczanie zwalidowanego wycinka konfiguracji funkcji do modułu |
| Stałe czasu kompilacji | Wartości czasu kompilacji, które nie zmieniają się w zależności od środowiska |

Dla wartości zmieniających się w zależności od środowiska **zawsze** używaj konfiguracji —
zakodowanie na stałe `localhost:5432` w kodzie przywiązuje Cię do jednego wdrożenia.

## Czytaj dalej {#read-on}

- [Źródła](./sources.md) — każdy typ źródła i to, co przyjmuje.
- [Walidacja](./validation.md) — wzorce schematów i obsługa
  błędów.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` oraz
  callback `ConfigService.onChange()`.
