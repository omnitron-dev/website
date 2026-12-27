---
sidebar_position: 3
id: "de/titan/configuration/validation"
slug: "/de/docs/titan/configuration/validation"
title: "Konfigurationsvalidierung"
description: "Schemageprüfte Konfiguration – Absturz beim Start statt um 3 Uhr morgens."
locale: "de"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Konfigurationsvalidierung {#configuration-validation}

Ein typisiertes Schema für Ihre Konfiguration ist der einfachste Zuverlässigkeitsgewinn, den Sie mitnehmen können. Eine Fehlkonfiguration führt zu einem Fehler beim Start statt zu einem Runtime-Absturz Stunden später.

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

:::warning{title=".default({}) auf einem verschachtelten Objekt verwirft die inneren Standardwerte"}

In zod 4 ist `.default(v)` ein **Ausgabe**-Standardwert: Wenn der Schlüssel fehlt, wird `v` unverändert zurückgegeben, ohne geparst zu werden. Daher liefert `z.object({ tier: …default('memory') }).default({})` ein `{}` – die inneren Standardwerte werden nie angewendet, und `config.cache.tier` ist `undefined`, obwohl das Schema so aussieht, als könne das nicht passieren. TypeScript lehnt dies ab (der Standardwert muss dem Ausgabetyp entsprechen), was Sie nicht per Type-Cast umgehen sollten.

`.prefault({})` ist der **Eingabe**-Standardwert: Der Wert wird geparst, sodass die inneren Standardwerte greifen und Sie `{ tier: 'memory', ttlMs: 60000 }` erhalten. Das Objekt vollständig auszuschreiben – `.default({ tier: 'memory', ttlMs: 60_000 })` – funktioniert ebenfalls, allerdings um den Preis, dass jeder Standardwert zweimal angegeben werden muss.
:::

Binden Sie es ein. **`validateOnStartup` ist erforderlich** – es hat keinen Standardwert, sodass ein Schema allein von nichts geparst wird und eine ungültige Konfiguration stillschweigend geladen wird:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Was beim Start passiert {#what-happens-at-boot}

1. Die Quellen werden geladen und zu einem Kandidaten-Konfigurationsobjekt zusammengeführt.
2. Der Kandidat wird gegen das Schema geparst.
3. Bei Erfolg: Das typisierte Ergebnis wird eingefroren und über `ConfigService` bereitgestellt.
4. Bei Fehlschlag: `ConfigService.initialize()` wirft `Errors.badRequest('Configuration validation failed', { errors })`, was als `TitanError` mit dem Code `BAD_REQUEST` erscheint. Es gibt keine Klasse `ConfigValidationError`.

Jedes ungültige Feld wird in `details.errors` aufgeführt, mit einem Eintrag pro Zod-Issue:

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

`path` ist der mit `.` verbundene Zod-Issue-Pfad, sodass ein verschachteltes Feld beispielsweise `database.url` lautet. Nutzen Sie dies für Fail-Fast in der CI: Eine Konfiguration, die lokal nicht validiert, wird auch in der Produktion nicht validieren.

Dies wird nur ausgeführt, wenn wie oben beschrieben sowohl `validateOnStartup` als auch `schema` gesetzt sind.

## Standardwerte {#defaults}

Standardwerte auf Schema-Ebene (`z.number().default(60_000)`) greifen, wenn keine Quelle den Wert liefert. Dies ist der richtige Ort für einen „sinnvollen Standardwert für die Entwicklung“:

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Legen Sie hier keine Produktions-Standardwerte ab – diese sollten aus `production.yaml` stammen, damit sie explizit sind.

## Typumwandlung (Coercion) {#coercion}

`@omnitron-dev/titan/validation` stellt Zod mit aktivierter Typumwandlung (Coercion) für Umgebungsvariablen-Quellen bereit. Ein `z.number()`-Feld kann seinen Wert aus der Zeichenkette `"3000"` lesen und umwandeln. Dasselbe gilt für Booleans und Datumsangaben.

Für ein strengeres Parsing (die Quelle muss bereits den richtigen Typ liefern) verwenden Sie `z.number().strict()` usw.

## Abschnittsweise Validierung {#per-section-validation}

Sie können auch nur einen Teilbereich der Konfiguration validieren, ohne das gesamte Schema zu laden:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` parst den Wert unter `path` (oder die gesamte Konfiguration, wenn `path` weggelassen wird) und wirft einen Fehler, wenn er nicht passt.

Nützlich in dynamischen Modulen, deren Optionen ein Teilbaum der globalen Konfiguration sind.

## Branded Types für mehr Typsicherheit {#branded-types-for-safety}

Für Werte, die niemals versehentlich untereinander ausgetauscht werden sollten (z. B. URLs vs. einfache Strings), verwenden Sie `.brand` von Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` und `string` sind nun getrennte Typen; Sie können keinen einfachen String übergeben, wo eine `DatabaseUrl` erwartet wird. So werden Fehler wie „Ich habe vergessen, den richtigen Konfigurationsschlüssel auszulesen“ bereits auf Typebene abgefangen.

## Anti-Patterns {#anti-patterns}

- **Überall `z.unknown()` verwenden.** Das verfehlt den Zweck. Nutzen Sie spezifische Typen; wenn ein Wert eine von mehreren Formen annehmen kann, verwenden Sie eine Union.
- **Im Code statt im Schema validieren.** Eine Runtime-Prüfung in `onInit` ist für zustandsabgeleitete Invarianten (das Datenbankschema passt zu meinem Code) in Ordnung, nicht jedoch für die Struktur der Konfiguration – genau dafür ist das Schema da.
- **Optional vs. Standardwert bei Produktionswerten.** Verwenden Sie Standardwerte als Komfortfunktion für die Entwicklung. Produktionswerte sollten verpflichtend sein, sodass ein fehlender Wert den Start abbricht.
