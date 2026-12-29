---
sidebar_position: 2
id: "it/titan/configuration/sources"
slug: "/it/docs/titan/configuration/sources"
title: "Sorgenti di configurazione"
description: "File, variabili d'ambiente, argv, oggetti, remoto — tutti i modi per caricare la configurazione."
locale: "it"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Sorgenti di configurazione {#configuration-sources}

Una sorgente produce un oggetto di configurazione parziale. Più sorgenti vengono unite; l'unione risultante è ciò che vede la tua applicazione.

Le strutture seguenti costituiscono l'effettiva unione `ConfigSource` da `@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Cinque tipi di sorgente predefiniti {#five-built-in-source-types}

### File — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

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

Legge un file all'avvio. Se `format` non è specificato, il formato viene rilevato automaticamente dall'estensione.

> Il tipo `format` accetta `'toml' | 'ini'`, ma l'attuale
> `ConfigLoaderService` effettua il parsing solo di `json`, `yaml`, `env` e
> `properties` — passare `toml`/`ini` genera un'eccezione al momento del caricamento.
> Usa uno dei formati supportati finché non verrà introdotto il supporto nel loader.

#### Cosa tollera `optional` {#what-optional-forgives}

`optional: true` significa che il file può essere ASSENTE. Non significa che il file possa essere ERRATO.

Un percorso mancante restituisce `{}` e l'avvio prosegue, che è esattamente lo scopo dell'opzione — ad esempio un file `config/local.yaml` ignorato da git e assente sulla maggior parte delle macchine. Tuttavia, un file che ESISTE ma non può essere utilizzato — contenuto non parsabile, un `format` non supportato, un percorso illeggibile — genera un'eccezione, che `optional` sia impostato o meno.

Il confine è tracciato nello stesso punto in cui lo traccia già il loader: la verifica dell'esistenza. In passato, un errore di battitura in un file YAML opzionale veniva ignorato tanto facilmente quanto un file mancante, quindi l'applicazione si avviava con i valori predefiniti senza alcuna indicazione che il file indicato fosse stato ignorato. Questo è il tipo di errore che `optional` può permettersi meno di ogni altro, perché chi ha scritto il file è convinto che sia attivo.

I due casi vengono distinti nel codice — il loader contrassegna l'errore come `malformed` — invece che confrontando il testo del messaggio, quindi questo comportamento non cambia anche se cambia la formulazione del messaggio.

### Variabili d'ambiente {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Le variabili d'ambiente che corrispondono a `prefix` diventano chiavi di configurazione. `APP_DATABASE__URL` diventa `database.url` quando `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Legge i flag da riga di comando.

### Oggetto inline {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Nota l'uso di `data` (non `value`). Un oggetto letterale; utile per valori predefiniti che non giustificano un file dedicato.

### HTTP remoto {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Recupera la configurazione una sola volta per ogni chiamata a `load()` / `reload()` (**non** esegue polling periodico). `ConfigLoaderService.loadRemote()` usa come impostazioni predefinite `timeout: 5_000` ms e `retry: 3` tentativi con backoff esponenziale da 200 ms a 2 s + jitter su `5xx`, `408`, `429`, `AbortError` ed errori di rete transitori.

## Ordine delle sorgenti {#source-ordering}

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

Le sorgenti vengono unite nell'ordine in cui sono elencate (deep merge — l'ultima vince per ogni chiave foglia):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Puoi anche assegnare un valore esplicito di `priority` sull'interfaccia base `IConfigSource` quando l'ordine naturale risulta scomodo.

## Struttura convenzionale delle sorgenti {#conventional-source-layout}

Uno schema comune:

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

- `default.yaml` — committato in git, valori predefiniti sensati.
- `local.yaml` — ignorato da git, override locali dello sviluppatore.
- Variabili d'ambiente `APP_*` — segreti di produzione, parametri dinamici dell'infrastruttura.

File specifici per ambiente (`production.yaml`, ecc.) possono essere caricati aggiungendo un'ulteriore sorgente il cui `path` viene calcolato all'avvio a partire dal rilevamento dell'ambiente della tua applicazione.

## Sorgenti personalizzate {#custom-sources}

Fornisci il tuo loader personalizzato estendendo `ConfigLoaderService` oppure implementando `IConfigSource` insieme a uno shim di registrazione. Entrambi sono esportati da `@omnitron-dev/titan/module/config`.

## Anti-pattern {#anti-patterns}

- **Segreti in file committati in git.** `config/default.yaml` non deve contenere segreti di produzione. Usa variabili d'ambiente o un gestore di segreti.
- **Percorsi di configurazione dinamici provenienti da input utente.** Una vulnerabilità di config-injection. Usa solo percorsi statici o valori provenienti da sorgenti attendibili.
- **Configurazione monolitica di grandi dimensioni.** Un `default.yaml` da 500 righe è difficile da gestire e comprendere. Suddividilo in file per dominio e caricali singolarmente.
