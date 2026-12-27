---
sidebar_position: 2
id: "de/titan/configuration/sources"
slug: "/de/docs/titan/configuration/sources"
title: "Konfigurationsquellen"
description: "Dateien, Umgebungsvariablen, argv, Objekte, Remote — alle Möglichkeiten, Konfigurationen einzulesen."
locale: "de"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Konfigurationsquellen {#configuration-sources}

Eine Quelle erzeugt ein partielles Konfigurationsobjekt. Mehrere Quellen
werden zusammengeführt; die Vereinigung ist das, was Ihre Anwendung sieht.

Die untenstehenden Formen entsprechen der tatsächlichen `ConfigSource`-Union
aus `@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Fünf integrierte Quelltypen {#five-built-in-source-types}

### Datei — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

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

Liest beim Start eine Datei ein. Das Format wird anhand der Dateiendung
automatisch erkannt, sofern `format` nicht angegeben ist.

> Der Typ `format` akzeptiert `'toml' | 'ini'`, aber der aktuelle
> `ConfigLoaderService` parst nur `json`, `yaml`, `env` und
> `properties` — die Angabe von `toml`/`ini` löst beim Laden einen Fehler
> aus. Verwenden Sie eines der unterstützten Formate, bis die Unterstützung
> im Loader verfügbar ist.

#### Was `optional` verzeiht {#what-optional-forgives}

`optional: true` bedeutet, dass die Datei FEHLEN darf. Es bedeutet nicht, dass
die Datei FEHLERHAFT sein darf.

Ein fehlender Pfad gibt `{}` zurück und der Startvorgang läuft weiter, genau
dafür ist die Option gedacht — etwa eine von Git ignorierte `config/local.yaml`,
die auf den meisten Maschinen nicht existiert. Eine Datei hingegen, die
EXISTIERT und nicht verwendet werden kann — nicht parsbarer Inhalt, ein nicht
unterstütztes `format`, ein nicht lesbarer Pfad — wirft einen Fehler, ob
`optional` gesetzt ist oder nicht.

Die Grenze wird genau dort gezogen, wo der Loader sie bereits zieht: bei der
Existenzprüfung. Früher wurde ein Tippfehler in einer optionalen YAML-Datei
genauso bereitwillig übersprungen wie eine fehlende Datei, sodass die Anwendung
mit Standardwerten startete, ohne irgendeinen Hinweis darauf zu geben, dass
die einzulesende Datei ignoriert worden war. Das ist genau der Fehler, den sich
`optional` am wenigsten leisten kann, weil die Person, die die Datei erstellt
hat, davon ausgeht, dass sie aktiv ist.

Die beiden Fälle werden im Code unterschieden — der Loader markiert den Fehler
mit `malformed` — und nicht durch Abgleich des Meldungstextes, sodass sich
dieses Verhalten auch bei geänderten Formulierungen nicht ändert.

### Umgebungsvariablen {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Umgebungsvariablen, die zu `prefix` passen, werden zu Konfigurationsschlüsseln.
`APP_DATABASE__URL` wird bei `separator: '__'` zu `database.url`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Liest Kommandozeilen-Flags ein.

### Inline-Objekt {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Beachten Sie `data` (nicht `value`). Ein literales Objekt; nützlich für
Standardwerte, die keine eigene Datei rechtfertigen.

### Remote-HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Ruft die Konfiguration über eine URL ab. Ein periodisches erneutes Abrufen ist
implementierungsabhängig; prüfen Sie den Quellcode von `ConfigLoaderService`
auf das aktuelle Verhalten.

## Quellreihenfolge {#source-ordering}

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

Quellen werden in der angegebenen Reihenfolge zusammengeführt (Deep Merge —
spätere Quellen überschreiben frühere pro Blatt-Schlüssel):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Sie können auch eine explizite `priority` auf dem Basis-Interface `IConfigSource`
zuweisen, wenn die natürliche Reihenfolge unpraktisch ist.

## Konventioneller Quellaufbau {#conventional-source-layout}

Ein gängiges Muster:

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

- `default.yaml` — in Git eingecheckt, sinnvolle Standardwerte.
- `local.yaml` — von Git ignoriert, lokale Überschreibungen für Entwickler.
- `APP_*`-Umgebungsvariablen — Produktions-Secrets, dynamische
  Infrastrukturparameter.

Umgebungsspezifische Dateien (`production.yaml` usw.) können geladen werden,
indem eine zusätzliche Quelle hinzugefügt wird, deren `path` beim Start
anhand der Umgebungserkennung Ihrer Anwendung berechnet wird.

## Benutzerdefinierte Quellen {#custom-sources}

Stellen Sie Ihren eigenen Loader bereit, indem Sie `ConfigLoaderService`
erweitern oder `IConfigSource` zusammen mit einem Registrierungs-Shim
implementieren. Das Quell-Interface und der Loader befinden sich in
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Anti-Patterns {#anti-patterns}

- **Secrets in Dateien, die in Git eingecheckt werden.** `config/default.yaml`
  sollte keine Produktions-Secrets enthalten. Verwenden Sie Umgebungsvariablen
  oder einen Secret Manager.
- **Dynamische Konfigurationspfade aus Benutzereingaben.** Eine
  Config-Injection-Schwachstelle. Verwenden Sie ausschließlich statische Pfade
  oder Werte aus vertrauenswürdigen Quellen.
- **Große monolithische Konfiguration.** Eine 500 Zeilen lange `default.yaml`
  ist schwer nachvollziehbar. Teilen Sie sie in domänenspezifische Dateien auf
  und laden Sie diese einzeln.
