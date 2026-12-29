---
sidebar_position: 2
id: "de/titan/configuration/sources"
slug: "/de/docs/titan/configuration/sources"
title: "Konfigurationsquellen"
description: "Dateien, Umgebungsvariablen, argv, Objekte, Remote – alle Möglichkeiten, Konfiguration einzulesen."
locale: "de"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Konfigurationsquellen {#configuration-sources}

Eine Quelle erzeugt ein partielles Konfigurationsobjekt. Mehrere Quellen werden zusammengeführt;
Ihre Anwendung sieht die Vereinigung daraus.

Die nachfolgenden Strukturen entsprechen der tatsächlichen `ConfigSource`-Union aus
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Fünf integrierte Quelltypen {#five-built-in-source-types}

### Datei – JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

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

Liest beim Start eine Datei ein. Das Format wird automatisch anhand der Dateiendung erkannt, sofern
`format` nicht angegeben ist.

> Der Typ `format` akzeptiert zwar `'toml' | 'ini'`, der aktuelle
> `ConfigLoaderService` parst jedoch nur `json`, `yaml`, `env` und
> `properties` – die Übergabe von `toml`/`ini` wirft zur Ladezeit einen Fehler. Verwenden Sie eines
> der unterstützten Formate, bis der Loader diese unterstützt.

#### Was `optional` verzeiht {#what-optional-forgives}

`optional: true` bedeutet, dass die Datei FEHLEN darf. Es bedeutet nicht, dass die Datei
FEHLERHAFT sein darf.

Ein fehlender Pfad liefert `{}` zurück und der Startvorgang läuft weiter, was genau der Zweck dieser
Option ist – etwa eine von Git ignorierte `config/local.yaml`, die auf den meisten Systemen nicht existiert. Eine
Datei hingegen, die EXISTIERT, aber nicht verwendet werden kann – nicht parsbarer Inhalt, ein nicht unterstütztes
`format` oder ein nicht lesbarer Pfad –, wirft unabhängig von `optional` einen Fehler.

Die Grenze wird dort gezogen, wo der Loader sie ohnehin zieht: bei der Existenzprüfung. Ein
Tippfehler in einer optionalen YAML-Datei wurde früher genauso bereitwillig übersprungen wie eine fehlende Datei,
sodass die Anwendung mit Standardwerten startete, ohne irgendeinen Hinweis darauf, dass die zu lesende Datei
ignoriert wurde. Genau diesen Fehler darf sich `optional` am wenigsten leisten,
weil die Person, die die Datei erstellt hat, davon ausgeht, dass sie wirksam ist.

Beide Fälle werden im Code unterschieden – der Loader kennzeichnet den Fehler als `malformed`
– und nicht über den Abgleich eines Meldungstexts, sodass sich dieses Verhalten auch bei geänderter
Formulierung nicht ändert.

### Umgebungsvariablen {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Umgebungsvariablen, die dem `prefix` entsprechen, werden zu Konfigurationsschlüsseln. `APP_DATABASE__URL`
wird bei `separator: '__'` zu `database.url`.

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

Beachten Sie `data` (nicht `value`). Ein direkt angegebenes Objekt; nützlich für Standardwerte,
die keine eigene Datei rechtfertigen.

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

Ruft die Konfiguration einmal pro `load()` / `reload()` ab (es findet **kein** periodisches Polling
statt). `ConfigLoaderService.loadRemote()` verwendet standardmäßig `timeout: 5_000`
ms und `retry: 3` Versuche mit 200 ms–2 s exponentiellem Backoff + Jitter bei
`5xx`, `408`, `429`, `AbortError` sowie vorübergehenden Netzwerkfehlern.

## Reihenfolge der Quellen {#source-ordering}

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

Quellen werden in der angegebenen Reihenfolge zusammengeführt (Deep Merge – spätere Einträge überschreiben frühere je
Blattschlüssel):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Sie können auf der Basis-Schnittstelle `IConfigSource` auch explizit `priority` zuweisen,
wenn die natürliche Reihenfolge unpraktisch ist.

## Konventioneller Aufbau der Quellen {#conventional-source-layout}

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

- `default.yaml` – in Git eingecheckt, sinnvolle Standardwerte.
- `local.yaml` – von Git ignoriert, lokale Überschreibungen für die Entwicklung.
- `APP_*`-Umgebungsvariablen – Produktions-Secrets, dynamische Infrastrukturparameter.

Umgebungsspezifische Dateien (`production.yaml` usw.) lassen sich laden,
indem Sie eine zusätzliche Quelle hinzufügen, deren `path` beim Start anhand der
Umgebungserkennung Ihrer Anwendung berechnet wird.

## Benutzerdefinierte Quellen {#custom-sources}

Stellen Sie einen eigenen Loader bereit, indem Sie `ConfigLoaderService` erweitern oder
`IConfigSource` samt Registrierungs-Shim implementieren. Beides wird aus
`@omnitron-dev/titan/module/config` exportiert.

## Anti-Patterns {#anti-patterns}

- **Secrets in Dateien, die in Git eingecheckt werden.** `config/default.yaml`
  sollte keine Produktions-Secrets enthalten. Verwenden Sie Umgebungsvariablen oder einen
  Secret-Manager.
- **Dynamische Konfigurationspfade aus Benutzereingaben.** Dies stellt eine
  Config-Injection-Schwachstelle dar. Verwenden Sie ausschließlich statische Pfade oder Werte aus
  vertrauenswürdigen Quellen.
- **Große monolithische Konfiguration.** Eine 500-zeilige `default.yaml` ist schwer
  nachvollziehbar. Teilen Sie die Konfiguration in domänenspezifische Dateien auf und laden Sie diese
  einzeln.
