---
sidebar_position: 3
id: "it/titan/configuration/validation"
slug: "/it/docs/titan/configuration/validation"
title: "Validazione della configurazione"
description: "Configurazione verificata tramite schema: un errore all'avvio invece di un crash alle 3 di notte."
locale: "it"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Validazione della configurazione {#configuration-validation}

Uno schema tipizzato per la configurazione è il miglior guadagno in termini di affidabilità che si possa ottenere a costo minimo. Una configurazione errata diventa un errore all'avvio invece di un crash a runtime ore dopo.

## Definizione di uno schema {#defining-a-schema}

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

:::warning{title=".default({}) su un oggetto annidato ignora i valori predefiniti interni"}

In zod 4 `.default(v)` è un valore predefinito di **output**: quando la chiave è
assente, `v` viene restituito così com'è, senza essere analizzato. Quindi
`z.object({ tier: …default('memory') }).default({})` produce `{}`: i
valori predefiniti interni non vengono mai applicati e `config.cache.tier` risulta `undefined`,
mentre lo schema appare come se non potesse esserlo. TypeScript lo rifiuta (il
valore predefinito deve soddisfare il tipo di output), ed è bene non aggirarlo con un cast.

`.prefault({})` è il valore predefinito di **input**: il valore viene analizzato, quindi i
valori predefiniti interni vengono applicati e si ottiene `{ tier: 'memory', ttlMs: 60000 }`.
Anche scrivere l'oggetto per intero — `.default({ tier: 'memory', ttlMs:
60_000 })` — funziona, al prezzo di dover specificare ogni valore predefinito due volte.
:::

Collegalo al modulo. **`validateOnStartup` è obbligatorio**: non ha un valore predefinito, quindi
uno schema da solo non viene analizzato da nulla e una configurazione non valida viene caricata in
silenzio:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Cosa succede all'avvio {#what-happens-at-boot}

1. Le sorgenti vengono caricate e unite in un oggetto di configurazione candidato.
2. Il candidato viene analizzato rispetto allo schema.
3. In caso di successo: il risultato tipizzato viene congelato ed esposto tramite
   `ConfigService`.
4. In caso di errore: `ConfigService.initialize()` lancia
   `Errors.badRequest('Configuration validation failed', { errors })`,
   che emerge come un `TitanError` con codice `BAD_REQUEST`. Non esiste
   una classe `ConfigValidationError`.

Ogni campo non valido è riportato in `details.errors`, con una voce per ogni problema Zod:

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

`path` è il percorso del problema Zod unito con `.`, quindi un campo annidato appare come
`database.url`. Sfrutta questo comportamento per fallire subito in CI: una configurazione che non
supera la validazione in locale non la supererà nemmeno in produzione.

Questa verifica viene eseguita solo quando sia `validateOnStartup` sia `schema` sono impostati, come
nell'esempio sopra.

## Valori predefiniti {#defaults}

I valori predefiniti a livello di schema (`z.number().default(60_000)`) vengono applicati quando nessuna
sorgente fornisce il valore. È il posto giusto per un "valore
predefinito ragionevole per lo sviluppo":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Non inserire qui i valori predefiniti di produzione: devono provenire da
`production.yaml` in modo che siano espliciti.

## Coercizione {#coercion}

`@omnitron-dev/titan/validation` espone Zod con la coercizione abilitata
per le sorgenti basate su variabili d'ambiente. Un campo `z.number()` può leggere il proprio valore
dalla stringa `"3000"` ed eseguire la coercizione. Lo stesso vale per booleani e date.

Per un'analisi più rigorosa (in cui la sorgente deve fornire il tipo esatto), usa
`z.number().strict()` e simili.

## Validazione per sezione {#per-section-validation}

Puoi validare solo una porzione della configurazione senza caricare
l'intero schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analizza il valore in corrispondenza di `path` (o l'intera
configurazione quando `path` viene omesso) e lancia un'eccezione se non corrisponde.

Utile nei moduli dinamici le cui opzioni costituiscono un sottoalbero della configurazione
globale.

## Tipi branded per maggiore sicurezza {#branded-types-for-safety}

Per i valori che non dovrebbero mai convertirsi reciprocamente per errore (ad esempio URL rispetto a
semplici stringhe), usa `.brand` di Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` e `string` sono ora tipi distinti; non puoi passare una
semplice stringa dove è atteso un `DatabaseUrl`. Questo intercetta già a livello di tipi
i bug dovuti alla lettura della chiave di configurazione sbagliata.

## Anti-pattern {#anti-patterns}

- **`z.unknown()` ovunque.** Vanifica lo scopo. Usa tipi
  specifici; se un valore può avere più forme, usa un'unione.
- **Validare nel codice invece che nello schema.** Un controllo a runtime
  in `onInit` va bene per le invarianti derivate dallo stato (lo schema del database
  corrisponde al codice), ma non per la struttura della configurazione: a quello
  serve lo schema.
- **Opzionale rispetto a predefinito per i valori di produzione.** Usa i valori predefiniti per
  comodità in sviluppo. I valori di produzione dovrebbero essere obbligatori,
  così che la mancanza di uno di essi faccia fallire l'avvio.
