---
sidebar_position: 3
id: "de/titan/configuration/validation"
slug: "/de/docs/titan/configuration/validation"
title: "Konfigurationsvalidierung"
description: "Schemageprüfte Konfiguration – Absturz beim Start statt um 3 Uhr nachts."
locale: "de"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Konfigurationsvalidierung {#configuration-validation}

Ein typisiertes Schema für Ihre Konfiguration ist der günstigste Zuverlässigkeitsgewinn,
den Sie mitnehmen können. Eine Fehlkonfiguration wird so zu einem Fehler beim Start
statt zu einem Runtime-Absturz Stunden später.

## Schema definieren {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) bei einem verschachtelten Objekt verwirft die inneren Standardwerte"}

In Zod 4 ist `.default(v)` ein **Output**-Standardwert: Wenn der Schlüssel fehlt,
wird `v` unverändert zurückgegeben, ohne geparst zu werden. Daher liefert
`z.object({ tier: …default('memory') }).default({})` lediglich `{}` – die
inneren Standardwerte werden nie ausgeführt, und `config.cache.tier` ist `undefined`,
während das Schema so wirkt, als könne das nicht passieren. TypeScript lehnt dies ab
(der Standardwert muss dem Output-Typ entsprechen), weshalb es sich lohnt, dies nicht
per Type-Cast zu umgehen.

`.prefault({})` ist der **Input**-Standardwert: Der Wert wird geparst, sodass
die inneren Standardwerte greifen und Sie `{ tier: 'memory', ttlMs: 60000 }` erhalten.
Das Objekt vollständig auszuschreiben – `.default({ tier: 'memory', ttlMs:
60_000 })` – funktioniert ebenfalls, allerdings auf Kosten dessen, jeden Standardwert
doppelt anzugeben.
:::

Binden Sie es ein. **`validateOnStartup` ist erforderlich** – es hat keinen Standardwert,
sodass ein Schema allein von nichts geparst wird und eine ungültige Konfiguration
stillschweigend geladen wird:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Was beim Start passiert {#what-happens-at-boot}

1. Quellen werden geladen und zu einem Kandidaten-Konfigurationsobjekt zusammengeführt.
2. Wenn sowohl `validateOnStartup: true` als auch `schema` gesetzt sind,
   validiert `ConfigService.onInit()` die zusammengeführte Konfiguration gegen das Schema
   (Hinweis: `ConfigValidatorService` führt `schema.parse(config)` aus, um die
   Gültigkeit zu prüfen, und verwirft die geparste Kopie – es friert `this.config` **nicht** ein
   und schreibt **keine** Zod-`.default()`- / `.prefault({})`-Werte zurück in den
   rohen `ConfigService`-Store).
3. Bei Erfolg: Die geladene Konfiguration wird über `ConfigService` bereitgestellt (verwenden Sie
   `config.getTyped(AppConfigSchema)` oder `ConfigModule.forFeature(name, schema)`,
   um das von Zod geparste Objekt mit angewendeten Schema-Standardwerten zu erhalten).
4. Bei Fehlschlag: `ConfigService.onInit()` wirft
   `Errors.badRequest('Configuration validation failed', { errors })`,
   was als `TitanError` mit dem Code `BAD_REQUEST` erscheint. Es gibt
   keine `ConfigValidationError`-Klasse.

Jedes ungültige Feld ist in `details.errors` enthalten, mit einem Eintrag pro Zod-Issue:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` ist der mit `.` zusammengefügte Zod-Issue-Pfad, sodass ein verschachteltes Feld
als `database.url` dargestellt wird. Nutzen Sie dies für Fail-Fast in der CI: Eine Konfiguration,
die lokal nicht validiert wird, wird auch in der Produktion nicht validiert.

Dies wird nur ausgeführt, wenn sowohl `validateOnStartup` als auch `schema` wie oben beschrieben
gesetzt sind.

## Standardwerte {#defaults}

Standardwerte auf Schema-Ebene (`z.number().default(60_000)`) greifen beim Auslesen über
`config.getTyped(schema, path?)` oder `ConfigModule.forFeature(name, schema)`
(die Startvalidierung allein schreibt Zod-Standardwerte nicht zurück in rohe
`config.get(...)`-Abfragen – übergeben Sie einen Fallback-Wert als Argument an `config.get(path, fallback)`,
verwenden Sie `ConfigModule.forRoot({ defaults })`, wenn `sources` weggelassen wird, oder setzen Sie
`{ type: 'object', data: { ... } }` als ersten Eintrag, wenn Sie explizite
`sources` angeben). Dies ist der richtige Ort für „sinnvolle Standardwerte für die Entwicklung“:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Legen Sie hier keine Produktions-Standardwerte ab – diese sollten aus
`production.yaml` stammen, damit sie explizit sind.

## Typkonvertierung (Coercion) {#coercion}

`@omnitron-dev/titan/validation` re-exportiert Standard-Zod (`export { z } from 'zod'`)
ohne einen eigenen Coercion-Wrapper. Stattdessen parst `ConfigLoaderService.parseEnvValue()`
Strings aus Umgebungsvariablen vorab in Booleans (`true` / `false`),
Integers/Floats, `null` sowie JSON-Arrays/-Objekte – sodass ein `z.number()`- oder
`z.boolean()`-Feld bereits den geparsten primitiven Wert aus einer `env`-Quelle erhält. Datumswerte
werden von `parseEnvValue()` **nicht** automatisch geparst (sie bleiben Strings, sofern Ihr
Schema nicht `z.coerce.date()` verwendet).

## Validierung einzelner Abschnitte {#per-section-validation}

Sie können auch nur einen Teilbereich der Konfiguration validieren, ohne das gesamte
Schema zu laden:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parst den Wert unter `path` (oder die gesamte
Konfiguration, wenn `path` weggelassen wird) und wirft einen Fehler, wenn er nicht übereinstimmt.

Dies ist nützlich in dynamischen Modulen, deren Optionen ein Teilbaum der globalen
Konfiguration sind.

## Branded Types für Typsicherheit {#branded-types-for-safety}

Für Werte, die niemals versehentlich untereinander austauschbar sein sollten (z. B. URLs vs.
einfache Strings), verwenden Sie Zods `.brand`:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` und `string` sind nun unterschiedliche Typen; Sie können keinen
einfachen String übergeben, wo eine `DatabaseUrl` erwartet wird. So werden Fehler der Art
„Ich habe vergessen, den richtigen Konfigurationsschlüssel auszulesen“ bereits auf Typebene abgefangen.

## Anti-Patterns {#anti-patterns}

- **Überall `z.unknown()`.** Verfehlt den Zweck. Verwenden Sie spezifische
  Typen; wenn ein Wert mehrere Formen annehmen kann, nutzen Sie eine Union.
- **Validierung im Code statt im Schema.** Eine Laufzeitprüfung
  in `onInit` ist für zustandsabhängige Invarianten in Ordnung (das Datenbankschema
  passt zu meinem Code), aber nicht für die Struktur der Konfiguration – genau dafür
  ist das Schema da.
- **Optional vs. Standardwert bei Produktionswerten.** Nutzen Sie Standardwerte für
  Komfort in der Entwicklung. Produktionswerte sollten erforderlich sein,
  damit ein fehlender Wert den Start sofort abbricht.
