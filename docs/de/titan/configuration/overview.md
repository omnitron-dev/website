---
sidebar_position: 1
id: "de/titan/configuration/overview"
slug: "/de/docs/titan/configuration/overview"
title: "Konfiguration"
description: "Geschichtete, validierte und per Hot-Reload aktualisierbare Konfiguration für Titan-Apps."
locale: "de"
canonicalId: "titan/configuration/overview"
canonicalSha256: "3d681d94217b6f27"
---

# Konfiguration {#configuration}

`ConfigModule` ist einer der Core-Services, die automatisch mit jeder
Titan-App geladen werden (zusammen mit `LoggerModule` und dem
`NETRON_TOKEN`-Singleton von `Netron`). Deaktivieren Sie dies mit
`disableCoreModules: true`, falls Sie eine eigene Implementierung bereitstellen müssen.

Dies ist der Einstiegspunkt. Details finden Sie in:

- [Quellen](./sources.md) — Dateien, env, argv, Objekte, Remote.
- [Validierung](./validation.md) — schemageprüfte Konfiguration beim Start.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` und der `onChange`-Callback.

## Das mentale Modell {#the-mental-model}

Die Konfiguration ist **geschichtet**: Mehrere Quellen werden zu einem
einzigen typisierten Objekt zusammengeführt. Spätere Quellen überschreiben
frühere. Optional erfolgt eine Validierung gegen ein Zod-Schema.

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

`ConfigModule.forRoot` akzeptiert außerdem `defaults` (Kurzform für
Inline-Standardwerte), `cache: { enabled, ttl }`, `global` und `environment`.
Für ein asynchrones Setup verwenden Sie
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })` und
für typisierte Feature-Teilbäume `ConfigModule.forFeature(name, schema)`.

> **Drei Besonderheiten von `ConfigModule` in `v0.4.49`:**
> - `defaults` wird **ignoriert, sobald gleichzeitig `sources` angegeben wird** — wenn Sie
>   `sources` übergeben, setzen Sie stattdessen `{ type: 'object', data: defaults }` an die
>   erste Stelle in `sources`.
> - `ConfigModule.forRootAsync({ imports })` hängt `imports` **nicht** an
>   das zurückgegebene `DynamicModule` an — importieren Sie Module, die von `inject` benötigt werden,
>   direkt in Ihrem Root- oder Feature-Modul.
> - `ConfigModule.forFeature(name, schema)` registriert seinen validierten
>   asynchronen Factory-Provider unter `createToken(\`Config:${name}\`)` (aus
>   `@omnitron-dev/titan/nexus`); injizieren Sie also dieses Token, um den typisierten Ausschnitt zu erhalten.

## Konfiguration lesen {#reading-config}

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

`get<T>(path, default?)` gibt den Wert am durch Punkte getrennten Pfad unter
Verwendung des vom Aufrufer angegebenen generischen Typs `<T>` zurück (er wird
**nicht** automatisch aus dem Zod-Schema auf Modulebene typisiert). Verwenden Sie
`getTyped<T>(schema, path?)` (oder `ConfigModule.forFeature(name, schema)`),
wenn eine Zod-Validierung, abgeleitete Rückgabetypen sowie die Anwendung von
`.default()`- / `.prefault()`-Werten von Zod gewünscht sind.

### Über Dekoratoren {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` aus `@omnitron-dev/titan/module/config` ist eine Kurzschreibweise
als Parameter-Dekorator für `@Inject(CONFIG_SERVICE_TOKEN)` — es injiziert die
**`ConfigService`-Instanz**, kein rohes Konfigurationsobjekt. (Hinweis:
`@omnitron-dev/titan/decorators` exportiert einen separaten Dekorator
`@InjectConfig(path)`, der vom internen Konfigurationsspeicher von Nexus unterstützt wird.)

:::warning{title="Nur-Metadaten-Konfigurationsdekoratoren in `v0.4.49`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` und `@ConfigProvider` (ein Methoden-Dekorator) aus
`@omnitron-dev/titan/module/config` sind in `v0.4.49` reine Metadaten-Stubs und
**nicht** mit `ConfigModule`, `ConfigService` oder Nexus DI verdrahtet (`@Config`
liest `this.__configService`, das von nichts gesetzt wird, und wertet daher immer zu
`undefined` aus). Injizieren Sie `ConfigService` immer über `@Inject(CONFIG_SERVICE_TOKEN)`
(oder `@InjectConfig()`) und abonnieren Sie Änderungen mit `config.onChange(...)`.
:::

## Warum beim Start validieren {#why-validate-at-boot}

Ein typisiertes Schema für Ihre Konfiguration bedeutet:

- **Fehlkonfigurationen führen bereits beim Start zum Absturz**, nicht erst beim ersten Aufruf,
  der den fehlerhaften Wert benötigt.
- **Typisierte Teilbaum-Lesezugriffe** — `config.getTyped(CacheConfigSchema, 'cache')`
  und `ConfigModule.forFeature('cache', CacheConfigSchema)` geben den
  abgeleiteten Zod-Typ inklusive angewandter Standardwerte zurück.
- **Die Dokumentation steckt im Schema** — Lesende wissen durch einen Blick
  in das Zod-Schema, welche Konfiguration die App akzeptiert.

## Wann man was verwendet {#when-to-use-what}

| Ansatz | Wann |
| ------ | ---- |
| `ConfigService.get(path, default?)` | Lesen einzelner Schlüssel oder dynamischer Schlüsselpfade |
| `ConfigService.getTyped(schema, path?)` | Validierte, typisierte Teilbaum-Lesezugriffe mit angewandten Zod-Standardwerten |
| `ConfigModule.forFeature(name, schema)` | Bereitstellen eines validierten Feature-Konfigurationsausschnitts für ein Modul |
| Compile-Time-Konstanten | Kompilierzeit-Werte, die sich je nach Umgebung nicht ändern |

Verwenden Sie für Werte, die sich je nach Umgebung ändern, **immer** die
Konfiguration — ein fest im Code verdrahtetes `localhost:5432` bindet Sie an ein einzelnes Deployment.

## Weiterlesen {#read-on}

- [Quellen](./sources.md) — jeder Quelltyp und was er akzeptiert.
- [Validierung](./validation.md) — Schemamuster und Fehlerbehandlung.
- [Hot Reload](./hot-reload.md) — `ConfigWatcherService` und der
  Callback `ConfigService.onChange()`.
