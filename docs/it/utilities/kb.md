---
sidebar_position: 6
id: "it/utilities/kb"
slug: "/it/docs/utilities/kb"
title: "Base di conoscenza (kb)"
description: "Framework per basi di conoscenza — code intelligence e ricerca semantica."
locale: "it"
canonicalId: "utilities/kb"
canonicalSha256: "7f1bce059f813b8c"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework per knowledge base pensato per estrarre, indicizzare
e interrogare informazioni strutturate da codebase TypeScript.
Alimenta il server MCP di Omnitron (`omnitron kb mcp`) affinché gli
agenti possano ragionare sulla codebase utilizzando le stesse primitive
usate dal resto dello stack.

Verificato su `packages/kb/src/`.

## Cosa fa {#what-it-does}

- **Estrae** conoscenza strutturata (simboli, moduli, pattern,
  gotcha, documentazione) dai pacchetti TypeScript.
- **Indicizza** i dati estratti in uno store ibrido full-text +
  semantico.
- **Interroga** tramite domande in linguaggio naturale e ricerche
  precise per simbolo o pattern.

End-to-end: dai file `.ts` su disco alle risposte su "trova il modo
canonico per fare X" in pochi millisecondi.

## Architettura {#architecture}

```mermaid
flowchart LR
  TS[TypeScript source files]
  Manifest[kb/kb.config.ts<br/>per-package]
  Extr[Extractors<br/>symbols, specs, gotchas, patterns]
  Embed[Embeddings<br/>optional]
  Store[(SurrealKV store<br/>~/.omnitron/kb.db)]
  Q[Query API]
  CLI[omnitron kb ...]
  MCP[MCP server]

  TS --> Extr
  Manifest --> Extr
  Extr --> Embed
  Extr --> Store
  Embed --> Store
  Store --> Q
  Q --> CLI
  Q --> MCP
```

## Tipi di voce {#entry-types}

| Tipo | Cosa rappresenta | Esempio |
| ---- | ---------------- | ------- |
| **Symbol** | Classe, interfaccia, tipo, funzione, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Pacchetto o modulo di funzionalità | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Ricetta di sviluppo canonica | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Insidia nota + avviso critico | "Don't await inside @PostConstruct" |
| **Spec** | Documento di specifica | "Payments engine spec v0.2" |
| **Doc** | Markdown esteso | README, CONTRIBUTING, documenti di design |

Ogni voce dispone di: id, type, name, summary, body, related (riferimenti
incrociati), source-location (file + riga).

## Configurazione per pacchetto — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Ogni pacchetto contribuisce con le proprie regole di estrazione tramite
un file `kb/kb.config.ts`:

```typescript
// packages/titan/kb/kb.config.ts
import { defineKnowledge } from '@omnitron-dev/kb';

export default defineKnowledge({
  module: 'titan',
  name: 'Titan Framework',
  tags: ['di', 'modules', 'lifecycle'],
  extract: {
    symbols: true,                                   // or an array of entry points
    decorators: ['Injectable', 'Module', 'Inject'],
    entryPoints: ['src/index.ts'],
  },
  specs: './specs',
});
```

`defineKnowledge` imposta valori predefiniti sensati (`symbols: true`,
un set standard di decoratori, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` è presente nel tipo di configurazione,
ma non viene letto dalla discovery né dall'indicizzazione nella `v0.4.43`.)
La discovery esplora il workspace alla ricerca di ogni `kb/kb.config.ts`
e l'indexer unisce i risultati nello store centrale.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index               # incremental reindex
omnitron kb index --full        # ignore cached manifests; reindex everything

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

*(Nota: `--watch` è accettato dal parsing delle opzioni CLI e `IKbModuleConfig.watchMode`
esiste sul tipo, ma la modalità watch non è implementata nella `v0.4.43` — `omnitron kb index`
esegue una singola reindicizzazione e termina.)*

→ La [pagina MCP di Omnitron](../omnitron/mcp.md) tratta in dettaglio
l'integrazione con gli agenti.

## API programmatica {#programmatic-api}

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';   // store lives on a subpath

const store = new SurrealKbStore({ url: 'surrealkv://./.omnitron/kb.db' });
const kb    = new KnowledgeBase({ store, root: process.cwd() });
await kb.initialize();

// Build:
await kb.reindex({ full: false });   // { indexed, skipped }

// Query (question is a positional string; options are optional):
const results = await kb.query(
  'how do I make a service stream events to the browser',
  { maxResults: 10, scope: 'titan' },
);

// Direct lookups:
const api        = await kb.getApi('TitanAuthModule');     // ISymbolDoc | null
const matches    = await kb.searchSymbols('Auth', 'class');
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` accetta anche `builtinSpecs` e `usePrebuilt`. Si noti che
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` e `IKbModuleConfig.additionalSpecs` sono dichiarati
nei tipi ma contrassegnati come `NOT IMPLEMENTED` nella `v0.4.43`. Gli export
principali includono anche `SpecsManager` e `SpecsParser`.

I formati restituiti rispecchiano le risposte degli strumenti MCP — vedi
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend di archiviazione {#store-backends}

| Backend | Quando usarlo | Note |
| ------- | ------------- | ---- |
| **SurrealKV** (predefinito) | Locale per singolo utente | Basato su file; persiste ai riavvii |
| **SurrealDB** (remoto) | Indice condiviso dal team | Richiede un'istanza SurrealDB in esecuzione |
| **In-memory** | CI / test | Volatile |

L'interfaccia dello store (`IKbStore`) è estensibile — metodi di upsert
specifici per tipo più una `query` ibrida:

```typescript
interface IKbStore {
  initialize(): Promise<void>;
  upsertModule(m: IModuleInfo): Promise<void>;
  upsertSymbols(s: ISymbolDoc[]): Promise<void>;
  upsertSpecs(s: ISpecDoc[]): Promise<void>;
  upsertChunks(c: ICodeChunk[]): Promise<void>;
  upsertGotchas(g: IGotchaDoc[]): Promise<void>;
  upsertPatterns(p: IPatternDoc[]): Promise<void>;
  upsertDependencies(d: IDependency[]): Promise<void>;
  query(question: string, embedding: number[] | null, options: IQueryOptions): Promise<IQueryResult>;
  getSymbol(name: string): Promise<ISymbolDoc | null>;
  getModule(path: string): Promise<IModuleInfo | null>;
  getGotchas(modulePath?: string): Promise<IGotchaDoc[]>;
  getPattern(name: string): Promise<IPatternDoc | null>;
  listPatterns(): Promise<IPatternDoc[]>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (da `@omnitron-dev/kb/surreal`) è l'unica implementazione
fornita (`surrealdb` è una peer dependency opzionale — installala quando
usi `SurrealKbStore`); implementa `IKbStore` per collegare kb a qualsiasi
backing store tu preferisca. `@omnitron-dev/kb/surreal` esporta anche `KB_SCHEMA`
e `getVectorIndexSchema(dimensions)` per inizializzare o ispezionare
direttamente lo schema SurrealDB.

## Integrazione con Titan DI ed export dei subpath {#titan-di-and-subpaths}

Le applicazioni in esecuzione su Titan possono registrare un'istanza di
`KnowledgeBase` o `KnowledgeBaseService` tramite i token di `@omnitron-dev/kb/titan`
(`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`):

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { KB_SERVICE } from '@omnitron-dev/kb/titan';

const store = new SurrealKbStore({
  // Resolve home paths explicitly — `~` is not expanded automatically.
  url: `surrealkv://${path.join(os.homedir(), '.omnitron', 'kb.db')}`,
});
const kb = new KnowledgeBase({ store, root: process.cwd() });

@Module({
  providers: [[KB_SERVICE, { useValue: kb }]],
  exports: [KB_SERVICE],
})
export class KbAppModule {}
```

:::note{title="Compatibilità di `KnowledgeBaseModule.forRoot` nella `v0.4.43`"}
`@omnitron-dev/kb/titan` esporta anche `KnowledgeBaseModule.forRoot(...)`, che
restituisce una stringa per il nome `module` e oggetti provider in stile NestJS
`{ provide, useValue }` anziché un modulo di classe con tuple provider Nexus. Il
`ModuleRegistry` di Titan richiede un costruttore di classe e tuple provider Nexus,
quindi registra `KnowledgeBase` / `SurrealKbStore` direttamente con `[TOKEN, { useValue }]`
come mostrato sopra.
:::

Il pacchetto include anche il binario CLI `kb-extract` ed esporta `Indexer`,
`SpecsManager` e `SpecsParser` dalla root del pacchetto insieme a
`KnowledgeBase`.

Gli strumenti di estrazione e gestione delle specifiche di livello più basso
sono esposti su subpath dedicati:

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` e helper di discovery dai manifest dei pacchetti |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Ricerca ibrida {#hybrid-search}

Due indici per ogni voce:

| Indice | Driver | Caso d'uso |
| ------ | ------ | ---------- |
| **BM25 full-text** | SurrealKV nativo | Corrispondenze esatte / parziali sui nomi; query per parole chiave |
| **Embedding semantici** | Opzionale (dipende dal modello configurato) | Domande aperte, parafrasi |

La query predefinita esegue entrambi e combina il ranking. Le query
puramente per parole chiave funzionano senza embedding; le query
semantiche richiedono un modello di embedding collegato.

### Configurazione del modello di embedding {#embedding-model-setup}

`KnowledgeBase` usa per impostazione predefinita `NullEmbeddingProvider` (nessun
vettore semantico). Per abilitare la ricerca semantica, passa un provider
reale — i provider di embedding si trovano sul subpath
`@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Provider inclusi: `NullEmbeddingProvider` (predefinito, esportato anche
dalla root del pacchetto), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` e `VoyageEmbeddingProvider`. Senza un provider
reale, la ricerca semantica non produce risultati — la ricerca full-text
continua comunque a funzionare.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` la esegue internamente durante `reindex()`. Il costruttore
accetta il percorso alle specifiche trasversali integrate; il metodo
`discover(workspaceRoot)` individua ogni `kb/kb.config.ts` nel workspace
senza doverli elencare manualmente.

## Quando usarlo direttamente {#when-youd-use-this-directly}

- **Creare un server MCP personalizzato** con strumenti specifici del progetto
  sopra la base standard di kb.
- **Generare documentazione** in modo programmatico dalle voci della KB.
- **UI di ricerca interna** — collegare le query di kb a una casella di ricerca.
- **Report architetturali** — interrogare "what depends on titan-auth"
  per generare grafi delle dipendenze.

Per la maggior parte degli utenti, la CLI `omnitron kb mcp` è sufficiente.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Indicizzazione di 1 000 file sorgente (completa) | ~10–30 s |
| Reindicizzazione incrementale di 1 file modificato | ~50–200 ms |
| Query full-text | inferiore a 10 ms |
| Query semantica (con embedding) | ~50–200 ms a freddo; inferiore a 50 ms a caldo |
| Avvio del server MCP (a freddo) | ~1–3 s |
| Chiamata a uno strumento MCP (a caldo) | ~10–50 ms |

Il modello di embedding rappresenta il costo dominante; il resto è praticamente istantaneo.

## Posizione nello stack {#where-it-sits-in-the-stack}

```mermaid
flowchart LR
  Source[packages/**/*.ts]
  Source --> Kb[kb framework<br/>extract + index]
  Kb --> Store[(~/.omnitron/kb.db)]
  Store --> Mcp[omnitron kb mcp<br/>MCP server]
  Store --> CLI[omnitron kb query]
  Mcp --> Agents[Claude, IDE assistants, CI agents]
  CLI --> Operator[Operator at the terminal]
```

Lo store è lo stesso artefatto che serve sia le query umane sia quelle
degli agenti — non esiste una "agent API" separata.

## Vedi anche {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrazione con gli agenti
  costruita sopra questo pacchetto
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) —
  comandi `omnitron kb ...`
- [common](./common.md) — primitive di utilità usate internamente da kb
