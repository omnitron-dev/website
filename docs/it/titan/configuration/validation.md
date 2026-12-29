---
sidebar_position: 3
id: "it/titan/configuration/validation"
slug: "/it/docs/titan/configuration/validation"
title: "Validazione della configurazione"
description: "Configurazione verificata tramite schema — fallisci all'avvio, non alle 3 di notte."
locale: "it"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Validazione della configurazione {#configuration-validation}

Uno schema tipizzato per la tua configurazione è il guadagno di affidabilità più economico che tu possa ottenere. Un errore di configurazione diventa un fallimento all'avvio anziché un crash a runtime ore dopo.

## Definire uno schema {#defining-a-schema}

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

:::warning{title=".default({}) su un oggetto annidato scarta i valori predefiniti interni"}

In zod 4 `.default(v)` è un valore predefinito di **output**: quando la chiave è assente, `v` viene restituito così com'è, senza essere sottoposto a parsing. Quindi `z.object({ tier: …default('memory') }).default({})` produce `{}` — i valori predefiniti interni non vengono mai applicati e `config.cache.tier` risulta `undefined`, mentre lo schema appare come se non potesse esserlo. TypeScript lo rifiuta (il valore predefinito deve soddisfare il tipo di output), ed è bene non aggirarlo con un cast.

`.prefault({})` è il valore predefinito di **input**: il valore viene sottoposto a parsing, quindi i valori predefiniti interni vengono applicati e si ottiene `{ tier: 'memory', ttlMs: 60000 }`. Funziona anche scrivere l'oggetto per intero — `.default({ tier: 'memory', ttlMs: 60_000 })` — al costo di dichiarare due volte ogni valore predefinito.
:::

Collegalo. **`validateOnStartup` è obbligatorio** — non ha un valore predefinito, quindi uno schema da solo non viene sottoposto a parsing da nulla e una configurazione non valida viene caricata in silenzio:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Cosa succede all'avvio {#what-happens-at-boot}

1. Le sorgenti vengono caricate e unite in un oggetto di configurazione candidato.
2. Quando sia `validateOnStartup: true` sia `schema` sono impostati, `ConfigService.onInit()` valida la configurazione unita rispetto allo schema (nota: `ConfigValidatorService` esegue `schema.parse(config)` per verificarne la validità e scarta la copia risultante dal parsing — **non** congela `this.config` e **non** riscrive i valori `.default()` / `.prefault({})` di Zod nello store raw di `ConfigService`).
3. In caso di successo: la configurazione caricata viene esposta tramite `ConfigService` (usa `config.getTyped(AppConfigSchema)` o `ConfigModule.forFeature(name, schema)` per ottenere l'oggetto sottoposto a parsing da Zod con i valori predefiniti dello schema applicati).
4. In caso di errore: `ConfigService.onInit()` lancia `Errors.badRequest('Configuration validation failed', { errors })`, che emerge come un `TitanError` con codice `BAD_REQUEST`. Non esiste una classe `ConfigValidationError`.

Ogni campo non valido è riportato in `details.errors`, una voce per ciascun problema segnalato da Zod:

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

`path` è il percorso dell'errore Zod unito con `.`, quindi un campo annidato appare come `database.url`. Sfrutta questo comportamento per fallire subito in CI: una configurazione che non supera la validazione in locale non la supererà nemmeno in produzione.

Questo viene eseguito solo quando sono impostati sia `validateOnStartup` sia `schema`, come mostrato sopra.

## Valori predefiniti {#defaults}

I valori predefiniti a livello di schema (`z.number().default(60_000)`) si applicano quando si legge tramite `config.getTyped(schema, path?)` o `ConfigModule.forFeature(name, schema)` (la sola validazione all'avvio non riscrive i valori predefiniti Zod nelle letture raw tramite `config.get(...)` — passa un argomento di fallback a `config.get(path, fallback)` oppure usa `ConfigModule.forRoot({ defaults })` per le letture raw). Questo è il posto giusto per un "valore predefinito sensato per lo sviluppo":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Non inserire qui i valori predefiniti di produzione: devono provenire da `production.yaml` così da essere espliciti.

## Coercizione {#coercion}

`@omnitron-dev/titan/validation` riesporta Zod standard (`export { z } from 'zod'`) senza un wrapper di coercizione personalizzato. Invece, `ConfigLoaderService.parseEnvValue()` effettua il pre-parsing delle stringhe delle variabili d'ambiente in valori booleani (`true` / `false`), interi/float, `null` e array/oggetti JSON — quindi un campo `z.number()` o `z.boolean()` riceve la primitiva già convertita da una sorgente `env`. Le date **non** vengono convertite automaticamente da `parseEnvValue()` (rimangono stringhe a meno che lo schema non usi `z.coerce.date()`).

## Validazione per sezione {#per-section-validation}

Puoi validare solo una porzione della configurazione senza caricare l'intero schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` effettua il parsing del valore in corrispondenza di `path` (o dell'intera configurazione quando `path` viene omesso) e lancia un'eccezione se non corrisponde.

Utile nei moduli dinamici le cui opzioni sono un sottoalbero della configurazione globale.

## Tipi branded per la sicurezza {#branded-types-for-safety}

Per i valori che non dovrebbero mai essere convertiti accidentalmente l'uno nell'altro (ad es. URL rispetto a semplici stringhe), usa `.brand` di Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` e `string` ora sono tipi distinti; non puoi passare una semplice stringa dove è atteso un `DatabaseUrl`. Intercetta a livello di tipi i bug del tipo "ho dimenticato di leggere la chiave di configurazione corretta".

## Anti-pattern {#anti-patterns}

- **`z.unknown()` ovunque.** Ne vanifica lo scopo. Usa tipi specifici; se un valore può assumere una tra diverse forme, usa una union.
- **Validare nel codice invece che nello schema.** Un controllo a runtime in `onInit` va bene per gli invarianti derivati dallo stato (lo schema del database corrisponde al codice), ma non per la struttura della configurazione: è a questo che serve lo schema.
- **Opzionale vs predefinito per i valori di produzione.** Usa i valori predefiniti per comodità in sviluppo. I valori di produzione devono essere obbligatori, in modo che la mancanza di uno di essi faccia fallire l'avvio.
