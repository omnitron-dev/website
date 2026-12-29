---
sidebar_position: 2
id: "pl/titan/configuration/sources"
slug: "/pl/docs/titan/configuration/sources"
title: "Źródła konfiguracji"
description: "Pliki, zmienne środowiskowe, argv, obiekty, zdalne źródła — wszystkie sposoby wczytywania konfiguracji."
locale: "pl"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Źródła konfiguracji {#configuration-sources}

Źródło generuje częściowy obiekt konfiguracji. Wiele źródeł łączy się ze sobą;
to, co widzi Twoja aplikacja, jest ich sumą.

Poniższe kształty reprezentują rzeczywistą unię `ConfigSource` z
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Pięć wbudowanych typów źródeł {#five-built-in-source-types}

### Plik — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Odczytuje plik podczas uruchamiania. Format jest wykrywany automatycznie na podstawie rozszerzenia, jeśli
`format` nie zostanie określony.

> Typ `format` akceptuje `'toml' | 'ini'`, jednak obecny
> `ConfigLoaderService` parsuje wyłącznie `json`, `yaml`, `env` oraz
> `properties` — przekazanie `toml`/`ini` zgłasza wyjątek w trakcie wczytywania. Użyj jednego
> z obsługiwanych formatów do czasu dodania obsługi w loaderze.

#### Co wybacza opcja `optional` {#what-optional-forgives}

`optional: true` oznacza, że plik może być NIEOBECNY. Nie oznacza, że plik może być
BŁĘDNY.

Brakująca ścieżka zwraca `{}` i uruchamianie jest kontynuowane, co jest głównym celem tej
opcji — np. ignorowany przez gita plik `config/local.yaml`, którego większość maszyn nie posiada. Natomiast
plik, który ISTNIEJE, ale nie może zostać użyty — zawiera nieparsowalną treść, nieobsługiwany
`format` lub nieczytelną ścieżkę — zgłasza wyjątek niezależnie od ustawienia `optional`.

Granica przebiega tam, gdzie loader już ją wyznacza: na etapie sprawdzania istnienia pliku.
Literówka w opcjonalnym pliku YAML była wcześniej pomijana tak samo łatwo jak brakujący plik,
przez co aplikacja uruchamiała się z wartościami domyślnymi bez żadnego sygnału, że wskazany
plik został zignorowany. Jest to awaria, na którą `optional` może pozwolić sobie najmniej,
ponieważ operator, który utworzył plik, jest przekonany, że jego ustawienia obowiązują.

Oba przypadki są rozróżniane w kodzie — loader oznacza błąd jako `malformed` —
a nie poprzez dopasowanie treści komunikatu, więc zachowanie to nie ulegnie zmianie w razie
modyfikacji komunikatu błędu.

### Zmienne środowiskowe {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Zmienne środowiskowe pasujące do `prefix` stają się kluczami konfiguracji. `APP_DATABASE__URL`
zamienia się w `database.url` przy ustawieniu `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Odczytuje flagi wiersza poleceń.

### Obiekt wbudowany {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Zwróć uwagę na `data` (nie `value`). Literał obiektowy; przydatny dla wartości domyślnych,
które nie wymagają osobnego pliku.

### Zdalne źródło HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Pobiera konfigurację jednorazowo przy każdym wywołaniu `load()` / `reload()` (**nie** odpytuje
okresowo). `ConfigLoaderService.loadRemote()` używa domyślnie `timeout: 5_000`
ms oraz `retry: 3` prób z wykładniczym czasem oczekiwania 200 ms–2 s + jitter w przypadku
`5xx`, `408`, `429`, `AbortError` oraz przejściowych błędów sieciowych.

## Kolejność źródeł {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Źródła są łączone w podanej kolejności (głębokie łączenie — późniejsze źródło wygrywa dla każdego
klucza-liścia):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Możesz także przypisać jawny `priority` na bazowym `IConfigSource`,
gdy naturalna kolejność jest niewygodna.

## Konwencjonalny układ źródeł {#conventional-source-layout}

Typowy wzorzec:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — dodany do gita, rozsądne wartości domyślne.
- `local.yaml` — ignorowany przez gita, lokalne nadpisania programisty.
- zmienne środowiskowe `APP_*` — sekrety produkcyjne, dynamiczne parametry infrastruktury.

Pliki specyficzne dla środowiska (`production.yaml` itp.) można wczytać,
dodając dodatkowe źródło, którego `path` jest obliczana przy starcie na podstawie
mechanizmu wykrywania środowiska w aplikacji.

## Niestandardowe źródła {#custom-sources}

Dostarcz własny loader, rozszerzając `ConfigLoaderService` lub
implementując `IConfigSource` wraz z warstwą rejestrującą. Oba elementy są eksportowane z
`@omnitron-dev/titan/module/config`.

## Antywzorce {#anti-patterns}

- **Sekrety w plikach zatwierdzonych w gicie.** Plik `config/default.yaml`
  nie powinien zawierać sekretów produkcyjnych. Użyj zmiennych środowiskowych lub menedżera
  sekretów.
- **Dynamiczne ścieżki konfiguracji z danych wejściowych użytkownika.** Podatność na wstrzyknięcie
  konfiguracji (config injection). Stosuj wyłącznie statyczne ścieżki lub wartości z zaufanych
  źródeł.
- **Duża, monolityczna konfiguracja.** 500-liniowy plik `default.yaml` jest trudny do
  ogarnięcia. Podziel konfigurację na pliki domenowe i wczytuj je
  osobno.
