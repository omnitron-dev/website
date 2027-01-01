---
sidebar_position: 1
id: "de/titan/configuration/overview"
slug: "/de/docs/titan/configuration/overview"
title: "Konfiguration"
description: "Geschichtete, validierte Konfiguration mit Hot-Reload für Titan-Apps."
locale: "de"
canonicalId: "titan/configuration/overview"
canonicalSha256: "7df5436bad0c4410"
---

# Konfiguration {#configuration}

`ConfigModule` ist eines der beiden Core-Module, die automatisch mit jeder
Titan-App geladen werden (das andere ist `LoggerModule`). Deaktivieren Sie es mit
`disableCoreModules: true`, wenn Sie ein eigenes Modul bereitstellen müssen.

Dies ist der Einstiegspunkt. Details finden Sie unter:

- [Quellen](./sources.md) — Dateien, Umgebungsvariablen (`env`), `argv`, Objekte, Remote.
- [Validierung](./validation.md) — Schema-geprüfte Konfiguration beim Start.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` und der `onChange`-Callback.

## Das konzeptionelle Modell {#the-mental-model}

Die Konfiguration ist **geschichtet**: Mehrere Quellen werden zu einem einzigen
typisierten Objekt zusammengeführt. Spätere Quellen überschreiben frühere. Optional
erfolgt eine Validierung gegen ein Zod-Schema.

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

`ConfigModule.forRoot` akzeptiert außerdem `defaults` (Kurzform für Inline-Standardwerte),
`cache: { enabled, ttl }`, `global` und `environment`. Für eine asynchrone Einrichtung verwenden Sie
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, und
für typisierte Feature-Teilbäume verwenden Sie `ConfigModule.forFeature(name, schema)`.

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
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` gibt den Wert am durch Punkte getrennten Pfad unter Verwendung des
vom Aufrufer angegebenen Generics `<T>` zurück (er wird **nicht** automatisch aus dem
Zod-Schema auf Modulebene typisiert). Verwenden Sie `getTyped<T>(schema, path?)` (oder
`ConfigModule.forFeature(name, schema)`), wenn Sie eine Zod-Validierung,
abgeleitete Rückgabetypen und angewendete Zod-`.default()`- / `.prefault()`-Werte wünschen.

### Über Dekoratoren {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` aus `@omnitron-dev/titan/module/config` ist eine
Parameter-Dekorator-Kurzform für `@Inject(CONFIG_SERVICE_TOKEN)` — er injiziert die
**`ConfigService`-Instanz**, kein rohes Konfigurationsobjekt. (Hinweis:
`@omnitron-dev/titan/decorators` exportiert einen separaten `@InjectConfig(path)`-Dekorator,
der durch den internen Konfigurationsspeicher von Nexus gestützt wird.)

:::warning{title="Nur-Metadaten-Konfigurationsdekoratoren in `v0.4.45`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` und `@ConfigProvider` (ein Methoden-Dekorator) aus
`@omnitron-dev/titan/module/config` sind in `v0.4.45` reine Metadaten-Stubs und
sind **nicht** mit `ConfigModule`, `ConfigService` oder Nexus DI verdrahtet (`@Config`
liest `this.__configService`, was von nichts gesetzt wird, sodass es immer zu
`undefined` ausgewertet wird). Injizieren Sie `ConfigService` immer über `@Inject(CONFIG_SERVICE_TOKEN)`
(oder `@InjectConfig()`) und abonnieren Sie Änderungen mit `config.onChange(...)`.
:::

## Warum beim Start validieren {#why-validate-at-boot}

Ein typisiertes Schema für Ihre Konfiguration bedeutet:

- **Fehlkonfigurationen führen beim Start zum Absturz**, nicht erst beim ersten Aufruf,
  der den fehlerhaften Wert benötigt.
- **Typisierte Teilbaum-Abfragen** — `config.getTyped(CacheConfigSchema, 'cache')`
  und `ConfigModule.forFeature('cache', CacheConfigSchema)` geben den
  abgeleiteten Zod-Typ mit angewendeten Standardwerten zurück.
- **Dokumentation steckt im Schema** — Lesende wissen durch das Lesen des Zod-Schemas,
  welche Konfiguration die App akzeptiert.

## Wann was verwenden {#when-to-use-what}

| Ansatz | Wann |
| ------ | ---- |
| `ConfigService.get(path, default?)` | Auslesen einzelner Schlüssel oder dynamischer Schlüsselpfade |
| `ConfigService.getTyped(schema, path?)` | Validierte, typisierte Teilbaum-Abfragen mit angewendeten Zod-Standardwerten |
| `ConfigModule.forFeature(name, schema)` | Bereitstellen eines validierten Feature-Konfigurationsabschnitts für ein Modul |
| Compile-Time-Konstanten | Compile-Time-Werte, die sich nicht je nach Umgebung ändern |

Für Werte, die sich je nach Umgebung ändern, verwenden Sie **immer** die Konfiguration —
ein fest codiertes `localhost:5432` im Code bindet Sie an ein einziges Deployment.

## Weiterlesen {#read-on}

- [Quellen](./sources.md) — jeder Quelltyp und was er akzeptiert.
- [Validierung](./validation.md) — Schema-Muster und Fehlerbehandlung.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` und der
  `ConfigService.onChange()`-Callback.
