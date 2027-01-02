---
sidebar_position: 3
id: "it/titan/configuration/validation"
slug: "/it/docs/titan/configuration/validation"
title: "Validazione della configurazione"
description: "Configurazione verificata tramite schema — errore all'avvio, non alle 3 di notte."
locale: "it"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Validazione della configurazione {#configuration-validation}

Uno schema tipizzato per la configurazione è il modo più economico per ottenere maggiore affidabilità. Un errore di configurazione diventa un fallimento all'avvio anziché un crash a runtime ore più tardi.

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

In zod 4 `.default(v)` è un valore predefinito **di output**: quando la chiave è assente, `v` viene restituito così com'è, senza essere analizzato. Quindi `z.object({ tier: …default('memory') }).default({})` produce `{}` — i valori predefiniti interni non vengono mai eseguiti e `config.cache.tier` risulta `undefined`, mentre lo schema appare come se non potesse esserlo. TypeScript lo segnala come errore (il valore predefinito deve soddisfare il tipo di output), ed è bene non aggirarlo con un cast.

`.prefault({})` è il valore predefinito **di input**: il valore viene analizzato, quindi i valori predefiniti interni si applicano e si ottiene `{ tier: 'memory', ttlMs: 60000 }`. Anche scrivere l'oggetto per intero — `.default({ tier: 'memory', ttlMs: 60_000 })` — funziona, al costo di dover specificare ogni valore predefinito due volte.
:::

Collegalo. **`validateOnStartup` è obbligatorio** — non ha alcun valore predefinito, quindi uno schema da solo non viene analizzato da nulla e una configurazione non valida viene caricata in silenzio:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Cosa succede all'avvio {#what-happens-at-boot}

1. Le sorgenti vengono caricate e unite in un oggetto di configurazione candidato.
2. Quando sono impostati sia `validateOnStartup: true` sia `schema`, `ConfigService.onInit()` valida la configurazione unita rispetto allo schema (nota: `ConfigValidatorService` esegue `schema.parse(config)` per verificarne la validità e scarta la copia analizzata — **non** congela `this.config` e **non** scrive i valori Zod `.default()` / `.prefault({})` nello store grezzo di `ConfigService`).
3. In caso di successo: la configurazione caricata viene esposta tramite `ConfigService` (usa `config.getTyped(AppConfigSchema)` o `ConfigModule.forFeature(name, schema)` per ottenere l'oggetto analizzato da Zod con i valori predefiniti dello schema applicati).
4. In caso di errore: `ConfigService.onInit()` lancia `Errors.badRequest('Configuration validation failed', { errors })`, che emerge come un `TitanError` con codice `BAD_REQUEST`. Non esiste alcuna classe `ConfigValidationError`.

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

`path` è il percorso del problema Zod unito con `.`, quindi un campo annidato appare come `database.url`. Usalo per fallire subito in CI: una configurazione che non passa la validazione in locale non la passerà nemmeno in produzione.

Questo viene eseguito solo quando sono impostati sia `validateOnStartup` sia `schema`, come mostrato sopra.

## Valori predefiniti {#defaults}

I valori predefiniti a livello di schema (`z.number().default(60_000)`) si applicano quando si legge tramite `config.getTyped(schema, path?)` o `ConfigModule.forFeature(name, schema)` (la sola validazione all'avvio non scrive i valori predefiniti di Zod nelle ricerche grezze `config.get(...)` — passa un argomento di fallback a `config.get(path, fallback)`, usa `ConfigModule.forRoot({ defaults })` quando `sources` è omesso oppure inserisci `{ type: 'object', data: { ... } }` come prima voce quando specifichi `sources` esplicite). Questo è il posto giusto per i "valori predefiniti sensati per lo sviluppo":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Non mettere qui i valori predefiniti di produzione — dovrebbero provenire da `production.yaml` in modo da risultare espliciti.

## Coercizione {#coercion}

`@omnitron-dev/titan/validation` riesporta lo Zod standard (`export { z } from 'zod'`) senza un wrapper personalizzato per la coercizione. Invece, `ConfigLoaderService.parseEnvValue()` pre-analizza le stringhe delle variabili d'ambiente convertendole in booleani (`true` / `false`), numeri interi/a virgola mobile, `null` e array/oggetti JSON — quindi un campo `z.number()` o `z.boolean()` riceve il tipo primitivo già analizzato da una sorgente `env`. Le date **non** vengono analizzate automaticamente da `parseEnvValue()` (rimangono stringhe a meno che lo schema non usi `z.coerce.date()`).

## Validazione per sezione {#per-section-validation}

Puoi validare solo una porzione della configurazione senza caricare l'intero schema:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analizza il valore in `path` (o l'intera configurazione quando `path` è omesso) e lancia un'eccezione se non corrisponde.

Utile nei moduli dinamici le cui opzioni sono un sottoalbero della configurazione globale.

## Tipi branded per la sicurezza {#branded-types-for-safety}

Per i valori che non dovrebbero mai convertirsi accidentalmente l'uno nell'altro (ad es. URL rispetto a semplici stringhe), usa `.brand` di Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` e `string` sono ora tipi distinti; non è possibile passare una semplice stringa dove è atteso un `DatabaseUrl`. Intercetta a livello di tipo i bug del tipo "ho dimenticato di leggere la chiave di configurazione corretta".

## Anti-pattern {#anti-patterns}

- **`z.unknown()` ovunque.** Vanifica lo scopo. Usa tipi specifici; se un valore può avere più forme, usa un'unione.
- **Validare nel codice invece che nello schema.** Un controllo a runtime in `onInit` va bene per invarianti derivati dallo stato (lo schema del database corrisponde al mio codice), ma non per la struttura della configurazione — a questo serve lo schema.
- **Opzionale contro predefinito per i valori di produzione.** Usa i valori predefiniti per comodità in sviluppo. I valori di produzione dovrebbero essere obbligatori, in modo che la mancanza di uno di essi blocchi l'avvio.
