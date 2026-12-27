---
sidebar_position: 2
id: "it/titan/configuration/sources"
slug: "/it/docs/titan/configuration/sources"
title: "Sorgenti di configurazione"
description: "File, variabili d'ambiente, argv, oggetti, sorgenti remote — tutti i modi per caricare la configurazione."
locale: "it"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Sorgenti di configurazione {#configuration-sources}

Una sorgente produce un oggetto di configurazione parziale. Più sorgenti vengono unite tramite merge;
l'unione risultante è ciò che vede la tua applicazione.

Le strutture seguenti corrispondono all'effettiva union `ConfigSource` di
`@omnitron-dev/titan/module/config`:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Cinque tipi di sorgente integrati {#five-built-in-source-types}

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

Legge un file all'avvio. Il formato viene rilevato automaticamente dall'estensione se
`format` non è specificato.

> Il tipo `format` accetta `'toml' | 'ini'`, ma l'attuale
> `ConfigLoaderService` effettua il parsing solo di `json`, `yaml`, `env` e
> `properties` — passare `toml`/`ini` solleva un'eccezione al momento del caricamento. Usa uno
> dei formati supportati finché non verrà aggiunto il supporto nel loader.

#### Cosa tollera `optional` {#what-optional-forgives}

`optional: true` significa che il file può essere ASSENTE. Non significa che il file possa
essere ERRATO.

Un percorso mancante restituisce `{}` e l'avvio prosegue, che è esattamente lo scopo
dell'opzione — ad esempio un file `config/local.yaml` ignorato da git che la maggior parte delle macchine non possiede. Ma
un file che ESISTE e non può essere utilizzato — contenuto non parsabile, un `format` non
supportato, un percorso illeggibile — solleva un'eccezione, indipendentemente da `optional`.

Il confine viene tracciato esattamente dove lo traccia già il loader: il controllo di esistenza. Un
errore di battitura in un file YAML opzionale in passato veniva saltato con la stessa facilità di un file mancante,
quindi l'applicazione si avviava con i valori predefiniti senza alcuna indicazione che il file che
avrebbe dovuto leggere fosse stato ignorato. Questo è il tipo di errore che `optional` può permettersi
meno di tutti, perché l'operatore che ha scritto il file è convinto che sia attivo.

I due casi vengono distinti nel codice — il loader contrassegna l'errore come `malformed`
— anziché confrontare il testo di un messaggio, quindi questo comportamento non cambia se cambia la
formulazione del messaggio.

### Variabili d'ambiente {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Le variabili d'ambiente che corrispondono a `prefix` diventano chiavi di configurazione. `APP_DATABASE__URL`
diventa `database.url` quando `separator: '__'`.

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

Nota `data` (e non `value`). Un oggetto letterale; utile per valori predefiniti
che non giustificano un file dedicato.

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

Recupera la configurazione da un URL. Il re-fetch periodico dipende
dall'implementazione; controlla il codice sorgente di `ConfigLoaderService` per il
comportamento attuale.

## Ordinamento delle sorgenti {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Le sorgenti vengono unite nell'ordine elencato (deep merge — l'ultima vince per
ogni chiave foglia):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Puoi anche assegnare una `priority` esplicita sull'interfaccia base `IConfigSource`
quando l'ordine naturale risulta scomodo.

## Struttura convenzionale delle sorgenti {#conventional-source-layout}

Un pattern comune:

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

- `default.yaml` — tracciato in git, valori predefiniti sensati.
- `local.yaml` — ignorato da git, override locali dello sviluppatore.
- Variabili d'ambiente `APP_*` — segreti di produzione, parametri infrastrutturali dinamici.

File specifici per ambiente (`production.yaml`, ecc.) possono essere caricati
aggiungendo una sorgente extra il cui `path` viene calcolato all'avvio a partire dal
rilevamento dell'ambiente della tua applicazione.

## Sorgenti personalizzate {#custom-sources}

Fornisci il tuo loader personalizzato estendendo `ConfigLoaderService` oppure
implementando `IConfigSource` insieme a uno shim di registrazione. L'interfaccia
della sorgente e il loader si trovano in
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Anti-pattern {#anti-patterns}

- **Segreti in file sottoposti a commit in git.** `config/default.yaml`
  non dovrebbe contenere segreti di produzione. Usa variabili d'ambiente o un
  secret manager.
- **Percorsi di configurazione dinamici da input utente.** È una vulnerabilità
  di config-injection. Usa solo percorsi statici o valori provenienti da sorgenti
  attendibili.
- **Configurazione monolitica di grandi dimensioni.** Un `default.yaml` di 500 righe è difficile da
  gestire e comprendere. Suddividilo in file per dominio e caricali
  singolarmente.
