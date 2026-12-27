---
sidebar_position: 1
id: "pl/titan/configuration/overview"
slug: "/pl/docs/titan/configuration/overview"
title: "Konfiguracja"
description: "Warstwowa, walidowana konfiguracja z przeładowywaniem na gorąco dla aplikacji Titan."
locale: "pl"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Konfiguracja {#configuration}

`ConfigModule` to jeden z dwóch podstawowych modułów ładowanych
automatycznie w każdej aplikacji Titan (drugi to `LoggerModule`). Wyłącz go
za pomocą `disableCoreModules: true`, jeśli musisz dostarczyć własny.

To jest punkt wyjścia. Szczegóły znajdziesz w:

- [Źródła](./sources.md) — pliki, zmienne środowiskowe, argumenty wiersza poleceń, obiekty, źródła zdalne.
- [Walidacja](./validation.md) — sprawdzanie konfiguracji względem schematu przy starcie.
- [Przeładowanie na gorąco](./hot-reload.md) — `ConfigWatcherService` oraz wywołanie zwrotne `onChange`.

## Model myślowy {#the-mental-model}

Konfiguracja jest **warstwowa**: wiele źródeł łączy się w jeden typowany
obiekt. Późniejsze źródła nadpisują wcześniejsze. Opcjonalnie jest
walidowana względem schematu Zod.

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

## Odczytywanie konfiguracji {#reading-config}

### Poprzez `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // …
  }
}
```

`get<T>(path, default?)` zwraca typowaną wartość pod ścieżką rozdzieloną
kropkami. Jeśli klucz nie istnieje, zwracana jest wartość domyślna.

### Poprzez dekoratory {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` wstrzykuje konkretną wartość. `@InjectConfig()`
wstrzykuje cały obiekt konfiguracji.

Dodatkowe dekoratory konfiguracji:

| Dekorator                  | Działanie                                                             |
| -------------------------- | --------------------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Schemat Zod na poziomie klasy dla poddrzewa konfiguracji tej klasy    |
| `@Configuration(prefix?)`  | Powiązanie klasy z prefiksem konfiguracji (automatycznie wypełnia pola) |
| `@ConfigWatch(path)`       | Metoda uruchamia się, gdy obserwowana ścieżka ulegnie zmianie         |
| `@ConfigDefaults({...})`   | Zapewnienie wartości domyślnych na poziomie klasy                     |
| `@ConfigProvider(name)`    | Oznaczenie klasy jako niestandardowego dostawcy konfiguracji          |

## Dlaczego warto walidować przy starcie {#why-validate-at-boot}

Typowany schemat konfiguracji oznacza:

- **Błędna konfiguracja przerywa działanie już przy starcie**, a nie
  dopiero przy pierwszym wywołaniu potrzebującym nieprawidłowej wartości.
- **Bezpieczeństwo typów w kodzie** — `config.get('database.url')` zwraca
  typ ze schematu, a nie `string | undefined`.
- **Dokumentacja znajduje się w schemacie** — czytelnicy wiedzą, jaką
  konfigurację akceptuje aplikacja, czytając schemat Zod.

## Kiedy czego używać {#when-to-use-what}

| Podejście                 | Kiedy stosować                                                                   |
| ------------------------- | -------------------------------------------------------------------------------- |
| `ConfigService.get(path)` | Odczytywanie wielu niepowiązanych kluczy; dynamiczne ścieżki kluczy              |
| `@Config(path, default?)` | Klasa potrzebuje jednej lub dwóch konkretnych wartości                           |
| `@Configuration(prefix)`  | Klasa jest *typowanym widokiem* poddrzewa konfiguracji                           |
| Stałe czasu kompilacji    | Wartości znane w czasie kompilacji, które nie zmieniają się między środowiskami |

Dla wartości zmieniających się w zależności od środowiska **zawsze** używaj
konfiguracji — zakodowanie na sztywno `localhost:5432` w kodzie przywiązuje
aplikację do jednego wdrożenia.

## Czytaj dalej {#read-on}

- [Źródła](./sources.md) — każdy typ źródła i to, co akceptuje.
- [Walidacja](./validation.md) — wzorce schematów i obsługa błędów.
- [Przeładowanie na gorąco](./hot-reload.md) — `ConfigWatcherService` oraz
  wywołanie zwrotne `ConfigService.onChange()`.
