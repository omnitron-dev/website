---
sidebar_position: 1
id: "de/titan/configuration/overview"
slug: "/de/docs/titan/configuration/overview"
title: "Konfiguration"
description: "Geschichtete, validierte und per Hot-Reload aktualisierbare Konfiguration für Titan-Anwendungen."
locale: "de"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Konfiguration {#configuration}

`ConfigModule` ist eines der beiden Kernmodule, die automatisch mit jeder Titan-Anwendung geladen werden (das andere ist `LoggerModule`). Deaktivieren Sie es mit `disableCoreModules: true`, wenn Sie ein eigenes bereitstellen müssen.

Dies ist der Einstiegspunkt. Details finden Sie unter:

- [Quellen](./sources.md) – Dateien, env, argv, Objekte, Remote.
- [Validierung](./validation.md) – schemageprüfte Konfiguration beim Start.
- [Hot Reload](./hot-reload.md) – `ConfigWatcherService` und der `onChange`-Callback.

## Das Grundprinzip {#the-mental-model}

Die Konfiguration ist **geschichtet**: Mehrere Quellen werden zu einem einzigen typisierten Objekt zusammengeführt. Spätere Quellen überschreiben frühere. Optional erfolgt eine Validierung gegen ein Zod-Schema.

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

## Konfiguration auslesen {#reading-config}

### Über `ConfigService` {#through-configservice}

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

`get<T>(path, default?)` gibt den typisierten Wert am Punkt-Pfad zurück. Fehlt der Schlüssel, wird der Standardwert zurückgegeben.

### Über Dekoratoren {#through-decorators}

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

`@Config(path, default?)` injiziert einen bestimmten Wert. `@InjectConfig()` injiziert das gesamte Konfigurationsobjekt.

Weitere Konfigurationsdekoratoren:

| Dekorator                  | Wirkung                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `@ConfigSchema(schema)`    | Zod-Schema auf Klassenebene für den Konfigurations-Teilbaum dieser Klasse |
| `@Configuration(prefix?)`  | Bindet eine Klasse an ein Konfigurationspräfix (befüllt Felder automatisch) |
| `@ConfigWatch(path)`       | Methode wird ausgeführt, wenn sich der überwachte Pfad ändert            |
| `@ConfigDefaults({...})`   | Stellt Standardwerte auf Klassenebene bereit                             |
| `@ConfigProvider(name)`    | Markiert eine Klasse als benutzerdefinierten Konfigurations-Provider      |

## Warum bereits beim Start validieren {#why-validate-at-boot}

Ein typisiertes Schema für Ihre Konfiguration bedeutet:

- **Fehlkonfigurationen führen bereits beim Start zum Abbruch**, nicht erst beim ersten Aufruf, der den fehlerhaften Wert benötigt.
- **Typsicherheit im Code** – `config.get('database.url')` gibt den Typ des Schemas zurück, nicht `string | undefined`.
- **Die Dokumentation steckt im Schema** – Lesende erkennen direkt anhand des Zod-Schemas, welche Konfiguration die Anwendung akzeptiert.

## Wann welchen Ansatz verwenden {#when-to-use-what}

| Ansatz                    | Wann                                                                     |
| ------------------------- | ------------------------------------------------------------------------ |
| `ConfigService.get(path)` | Auslesen mehrerer unabhängiger Schlüssel; dynamische Schlüsselpfade      |
| `@Config(path, default?)` | Eine Klasse benötigt ein oder zwei konkrete Werte                        |
| `@Configuration(prefix)`  | Eine Klasse ist eine *typisierte Sicht* auf einen Konfigurations-Teilbaum |
| Compile-Zeit-Konstanten   | Compile-Zeit-Werte, die sich je Umgebung nicht ändern                    |

Verwenden Sie für Werte, die sich je nach Umgebung ändern, **immer** die Konfiguration – ein fest einkodiertes `localhost:5432` im Code bindet Sie an ein einzelnes Deployment.

## Weiterlesen {#read-on}

- [Quellen](./sources.md) – jeder Quellentyp und was er akzeptiert.
- [Validierung](./validation.md) – Schema-Muster und Fehlerbehandlung.
- [Hot Reload](./hot-reload.md) – `ConfigWatcherService` und der `ConfigService.onChange()`-Callback.
