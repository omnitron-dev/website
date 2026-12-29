---
sidebar_position: 3
id: "de/titan/configuration/validation"
slug: "/de/docs/titan/configuration/validation"
title: "Konfigurationsvalidierung"
description: "Schemageprüfte Konfiguration — Absturz beim Start statt um 3 Uhr nachts."
locale: "de"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Konfigurationsvalidierung {#configuration-validation}

Ein typisiertes Schema für Ihre Konfiguration ist der günstigste Gewinn an Zuverlässigkeit, den Sie mitnehmen können. Eine Fehlkonfiguration wird zu einem Fehler beim Start statt zu einem Runtime-Absturz Stunden später.

## Ein Schema definieren {#defining-a-schema}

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

:::warning{title=".default({}) auf einem verschachtelten Objekt verwirft die inneren Standardwerte"}

In zod 4 ist `.default(v)` ein **Output**-Standardwert: Wenn der Schlüssel fehlt, wird `v` unverändert zurückgegeben, ohne geparst zu werden. Daher ergibt `z.object({ tier: …default('memory') }).default({})` einfach `{}` — die inneren Standardwerte werden nie ausgeführt, und `config.cache.tier` ist `undefined`, während das Schema so aussieht, als könnte es das nicht sein. TypeScript lehnt dies ab (der Standardwert muss dem Output-Typ entsprechen), was es sich lohnt, nicht per Cast zu umgehen.

`.prefault({})` ist der **Input**-Standardwert: Der Wert wird geparst, sodass die inneren Standardwerte greifen und Sie `{ tier: 'memory', ttlMs: 60000 }` erhalten. Das Objekt vollständig auszuschreiben — `.default({ tier: 'memory', ttlMs: 60_000 })` — funktioniert ebenfalls, allerdings um den Preis, jeden Standardwert zweimal anzugeben.
:::

Binden Sie es ein. **`validateOnStartup` ist erforderlich** — es hat keinen Standardwert, sodass ein Schema allein von nichts geparst wird und eine ungültige Konfiguration stillschweigend geladen wird:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Was beim Start passiert {#what-happens-at-boot}

1. Quellen werden geladen und zu einem Kandidaten-Konfigurationsobjekt zusammengeführt.
2. Wenn sowohl `validateOnStartup: true` als auch `schema` gesetzt sind, validiert `ConfigService.onInit()` die zusammengeführte Konfiguration gegen das Schema (Hinweis: `ConfigValidatorService` führt `schema.parse(config)` zur Gültigkeitsprüfung aus und verwirft die geparste Kopie — er friert `this.config` **nicht** ein und schreibt Zod-Werte von `.default()` / `.prefault({})` **nicht** in den rohen `ConfigService`-Speicher zurück).
3. Bei Erfolg: Die geladene Konfiguration wird über `ConfigService` bereitgestellt (verwenden Sie `config.getTyped(AppConfigSchema)` oder `ConfigModule.forFeature(name, schema)`, um das von Zod geparste Objekt mit angewendeten Schema-Standardwerten zu erhalten).
4. Bei Fehlschlag: `ConfigService.onInit()` wirft `Errors.badRequest('Configuration validation failed', { errors })`, was als `TitanError` mit dem Code `BAD_REQUEST` erscheint. Es gibt keine `ConfigValidationError`-Klasse.

Jedes ungültige Feld wird in `details.errors` aufgeführt, ein Eintrag pro Zod-Issue:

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

`path` ist der mit `.` zusammengefügte Zod-Issue-Pfad, sodass ein verschachteltes Feld `database.url` lautet. Nutzen Sie dies für Fail-Fast in der CI: Eine Konfiguration, die lokal nicht validiert, wird auch in der Produktion nicht validieren.

Dies wird nur ausgeführt, wenn sowohl `validateOnStartup` als auch `schema` wie oben gesetzt sind.

## Standardwerte {#defaults}

Standardwerte auf Schema-Ebene (`z.number().default(60_000)`) greifen beim Lesen über `config.getTyped(schema, path?)` oder `ConfigModule.forFeature(name, schema)` (die Startvalidierung allein schreibt Zod-Standardwerte nicht in rohe `config.get(...)`-Abfragen zurück — übergeben Sie ein Fallback-Argument an `config.get(path, fallback)` oder verwenden Sie `ConfigModule.forRoot({ defaults })` für rohe Abfragen). Dies ist der richtige Ort für „sinnvolle Standardwerte für die Entwicklung“:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Legen Sie hier keine Produktions-Standardwerte ab — diese sollten aus `production.yaml` stammen, damit sie explizit sind.

## Typumwandlung (Coercion) {#coercion}

`@omnitron-dev/titan/validation` re-exportiert Standard-Zod (`export { z } from 'zod'`) ohne eigenen Coercion-Wrapper. Stattdessen parst `ConfigLoaderService.parseEnvValue()` Umgebungsvariablen-Strings vorab in Booleans (`true` / `false`), Ganzzahlen/Gleitkommazahlen, `null` und JSON-Arrays/-Objekte — sodass ein `z.number()`- oder `z.boolean()`-Feld den geparsten primitiven Wert aus einer `env`-Quelle erhält. Datumsangaben werden von `parseEnvValue()` **nicht** automatisch geparst (sie bleiben Strings, sofern Ihr Schema nicht `z.coerce.date()` verwendet).

## Abschnittsweise Validierung {#per-section-validation}

Sie können auch nur einen Teilbereich der Konfiguration validieren, ohne das gesamte Schema zu laden:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parst den Wert unter `path` (oder die gesamte Konfiguration, wenn `path` weggelassen wird) und wirft einen Fehler, wenn er nicht passt.

Nützlich in dynamischen Modulen, deren Optionen ein Teilbaum der globalen Konfiguration sind.

## Branded Types für Sicherheit {#branded-types-for-safety}

Für Werte, die niemals versehentlich ineinander umgewandelt werden sollten (z. B. URLs vs. einfache Strings), verwenden Sie Zods `.brand`:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` und `string` sind nun unterschiedliche Typen; Sie können keinen einfachen String übergeben, wo eine `DatabaseUrl` erwartet wird. So werden Fehler vom Typ „Ich habe vergessen, den richtigen Konfigurationsschlüssel auszulesen“ bereits auf Typebene abgefangen.

## Anti-Patterns {#anti-patterns}

- **`z.unknown()` überall.** Verfehlt den Zweck. Verwenden Sie spezifische Typen; wenn ein Wert eine von mehreren Formen annehmen kann, nutzen Sie eine Union.
- **Validierung im Code statt im Schema.** Eine Runtime-Prüfung in `onInit` ist für zustandsabhängige Invarianten in Ordnung (das Datenbankschema passt zu meinem Code), aber nicht für die Struktur der Konfiguration — dafür ist das Schema da.
- **Optional vs. Standardwert für Produktionswerte.** Verwenden Sie Standardwerte für Erleichterungen in der Entwicklung. Produktionswerte sollten erforderlich sein, damit ein fehlender Wert den Start abbricht.
