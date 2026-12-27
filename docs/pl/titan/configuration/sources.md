---
sidebar_position: 2
id: "pl/titan/configuration/sources"
slug: "/pl/docs/titan/configuration/sources"
title: "Źródła konfiguracji"
description: "Pliki, zmienne środowiskowe, argv, obiekty, źródła zdalne — wszystkie sposoby dostarczania konfiguracji."
locale: "pl"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Źródła konfiguracji {#configuration-sources}

Źródło tworzy częściowy obiekt konfiguracyjny. Wiele źródeł łączy się ze sobą;
ich suma stanowi to, co widzi aplikacja.

Poniższe definicje to faktyczna unia `ConfigSource` z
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

Odczytuje plik przy starcie. Format jest wykrywany automatycznie na podstawie
rozszerzenia, jeśli parametr `format` nie został określony.

> Typ `format` akceptuje `'toml' | 'ini'`, jednak obecna implementacja
> `ConfigLoaderService` parsuje wyłącznie `json`, `yaml`, `env` oraz
> `properties` — przekazanie `toml`/`ini` rzuca wyjątek podczas ładowania.
> Do czasu dodania obsługi w loaderze należy używać jednego ze wspieranych formatów.

#### Co wybacza `optional` {#what-optional-forgives}

`optional: true` oznacza, że plik może NIE ISTNIEĆ. Nie oznacza natomiast, że
plik może być BŁĘDNY.

Brakująca ścieżka zwraca `{}` i uruchamianie jest kontynuowane, co jest głównym
celem tej opcji — przykładem jest ignorowany przez gita plik `config/local.yaml`,
którego większość maszyn nie posiada. Jeśli jednak plik ISTNIEJE i nie można go
użyć — z powodu niemożliwej do sparsowania zawartości, nieobsługiwanego `format`
lub braku możliwości odczytu ścieżki — rzucany jest wyjątek, niezależnie od
ustawienia `optional`.

Granica przebiega dokładnie tam, gdzie loader już ją wyznacza: na sprawdzeniu
istnienia pliku. Dawniej literówka w opcjonalnym pliku YAML była pomijana tak
samo łatwo jak brak pliku, więc aplikacja uruchamiała się na wartościach
domyślnych bez żadnej informacji, że wskazany plik został zignorowany. To błąd,
na który `optional` najmniej może sobie pozwolić, ponieważ operator, który
utworzył ten plik, jest przekonany, że konfiguracja obowiązuje.

Oba przypadki są rozróżniane w kodzie — loader oznacza błąd flagą `malformed` —
zamiast dopasowywania treści komunikatu, dzięki czemu zachowanie nie ulegnie
zmianie, nawet jeśli zmieni się brzmienie komunikatu.

### Zmienne środowiskowe {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Zmienne środowiskowe pasujące do `prefix` stają się kluczami konfiguracji.
`APP_DATABASE__URL` staje się `database.url`, gdy `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Odczytuje flagi wiersza poleceń.

### Obiekt inline {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Zwróć uwagę na `data` (nie `value`). Dosłowny obiekt; przydatny do wartości
domyślnych, które nie wymagają osobnego pliku.

### Zdalny HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Pobiera konfigurację spod adresu URL. Okresowe ponowne pobieranie zależy od
implementacji; aktualne zachowanie można sprawdzić w kodzie źródłowym
`ConfigLoaderService`.

## Kolejność źródeł {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Źródła łączą się w podanej kolejności (głębokie scalanie — późniejsze nadpisuje
wcześniejsze dla każdego klucza liścia):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Możesz także przypisać jawne `priority` w bazowym `IConfigSource`, gdy
naturalna kolejność jest niewygodna.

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

- `default.yaml` — zatwierdzony w gicie, rozsądne wartości domyślne.
- `local.yaml` — ignorowany przez gita, lokalne nadpisania programisty.
- zmienne środowiskowe `APP_*` — sekrety produkcyjne, dynamiczne parametry infrastruktury.

Pliki specyficzne dla środowiska (`production.yaml` itd.) można ładować, dodając
kolejne źródło, którego `path` jest wyliczane przy starcie na podstawie
wykrywania środowiska w aplikacji.

## Własne źródła {#custom-sources}

Dostarcz własny loader, rozszerzając `ConfigLoaderService` lub implementując
`IConfigSource` wraz z adapterem rejestracji. Interfejs źródła oraz loader
znajdują się w `@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Antywzorce {#anti-patterns}

- **Sekrety w plikach zatwierdzanych w gicie.** `config/default.yaml` nie
  powinien zawierać sekretów produkcyjnych. Używaj zmiennych środowiskowych lub
  menedżera sekretów.
- **Dynamiczne ścieżki konfiguracji z danych wejściowych użytkownika.** To
  podatność na wstrzykiwanie konfiguracji (config injection). Używaj wyłącznie
  statycznych ścieżek lub wartości z zaufanych źródeł.
- **Wielki, monolityczny plik konfiguracji.** 500-liniowy plik `default.yaml`
  jest trudny do ogarnięcia. Podziel konfigurację na pliki dla poszczególnych
  domen i ładuj je osobno.
