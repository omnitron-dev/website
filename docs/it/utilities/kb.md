---
sidebar_position: 6
id: "it/utilities/kb"
slug: "/it/docs/utilities/kb"
title: "Base di conoscenza (kb)"
description: "Framework per knowledge base — analisi del codice e ricerca semantica."
locale: "it"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework per knowledge base progettato per estrarre, indicizzare ed
eseguire query di intelligence strutturata da codebase TypeScript.
Alimenta il server MCP di Omnitron (`omnitron kb mcp`) consentendo agli agenti
di ragionare sul codebase utilizzando le stesse primitive impiegate dal resto
dello stack.

Verificato rispetto a `packages/kb/src/`.

## Cosa fa {#what-it-does}

- **Estrae** conoscenza strutturata (simboli, moduli, pattern,
  insidie note, documentazione) dai pacchetti TypeScript.
- **Indicizza** i dati estratti in uno store ibrido full-text + semantico.
- **Interroga** lo store con domande in linguaggio naturale e ricerche
  precise per simbolo o pattern.

End-to-end: dai file `.ts` su disco a risposte sul "modo canonico
per fare X" in pochi millisecondi.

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

## Tipi di voci {#entry-types}

| Tipo | Cosa rappresenta | Esempio |
| ---- | ---------------- | ------- |
| **Symbol** | Classe, interfaccia, tipo, funzione, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Pacchetto o modulo funzionale | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Ricetta di sviluppo canonica | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Insidia nota + avviso critico | "Don't await inside @PostConstruct" |
| **Spec** | Documento di specifica | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | Frammento di codice sorgente per ricerca/embedding | Snippet di file o sezione estratto |

I record `IKnowledgeEntry` interrogabili contengono: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` e `tokens` (`filePath` e `line` sono memorizzati su `ISymbolDoc`).

## Configurazione per singolo pacchetto — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Ogni pacchetto contribuisce con le proprie regole di estrazione tramite un file
`kb/kb.config.ts`:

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

`defineKnowledge` imposta valori predefiniti sensati (`symbols: true`, un
set standard di decoratori, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` è presente nel tipo di configurazione ma
non viene letto né dal discovery né dall'indicizzazione nella versione `v0.4.48`.)
Il discovery esplora il workspace alla ricerca di ogni file `kb/kb.config.ts` e
l'indicizzatore unisce i risultati nello store centrale.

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

*(Nota: `--watch` è accettato dal parser delle opzioni CLI e `IKbModuleConfig.watchMode`
esiste sul tipo, ma la modalità watch non è implementata nella versione `v0.4.48` —
`omnitron kb index` esegue una singola reindicizzazione e termina.)*

→ La pagina [Omnitron MCP](../omnitron/mcp.md) tratta in modo completo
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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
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
nei tipi ma contrassegnati come `NOT IMPLEMENTED` nella versione `v0.4.48`. Le
esportazioni principali includono anche `SpecsManager` e `SpecsParser`.

I formati dei valori restituiti rispecchiano le risposte dei tool MCP — consulta
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend di archiviazione {#store-backends}

| Backend | Quando | Note |
| ------- | ------ | ---- |
| **SurrealKV** (predefinito) | Locale per singolo utente | Basato su file; persiste ai riavvii |
| **SurrealDB** (remoto) | Indice condiviso del team | Richiede un'istanza SurrealDB attiva |
| **In-memory** | CI / test | Volatile |

L'interfaccia dello store (`IKbStore`) è intercambiabile — metodi di upsert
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
fornita (`surrealdb` è una peer dependency opzionale — installala quando usi
`SurrealKbStore`); implementa `IKbStore` per collegare kb a qualsiasi backend di
archiviazione preferisci. `@omnitron-dev/kb/surreal` esporta anche `KB_SCHEMA`
e `getVectorIndexSchema(dimensions)` per inizializzare o ispezionare
direttamente lo schema SurrealDB.

## Integrazione con Titan DI ed esportazioni di subpath {#titan-di-and-subpaths}

Le applicazioni eseguite su Titan possono registrare un'istanza di `KnowledgeBase`
o `KnowledgeBaseService` tramite i token di `@omnitron-dev/kb/titan` (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`):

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

:::note{title="Compatibilità di `KnowledgeBaseModule.forRoot` nella versione `v0.4.48`"}
`@omnitron-dev/kb/titan` esporta anche `KnowledgeBaseModule.forRoot(...)`, che
imposta `module: 'KnowledgeBaseModule'` (una stringa) anziché un costruttore di
classe. `ModuleRegistry` di Titan richiede un costruttore di classe su
`DynamicModule.module` (sebbene Nexus supporti oggetti provider
`{ provide, useValue }`), pertanto registra direttamente `KnowledgeBase` /
`SurrealKbStore` con `[TOKEN, { useValue }]` come mostrato sopra.
:::

Il pacchetto distribuisce anche il binario CLI `kb-extract` ed esporta `Indexer`,
`SpecsManager` e `SpecsParser` dalla root del pacchetto insieme a
`KnowledgeBase`.

Gli strumenti di basso livello per l'estrazione e le specifiche sono esposti su
subpath dedicati:

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` e helper per la rilevazione dei manifest dei pacchetti |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Ricerca ibrida {#hybrid-search}

Due percorsi di ricerca in `SurrealKbStore.query()`:

| Percorso di ricerca | Driver | Caso d'uso |
| ------------------- | ------ | ---------- |
| **Filtro per sottostringa** | `string::contains` su `spec`, `symbol`, `gotcha`, `pattern` | Parole chiave case-insensitive e corrispondenze esatte o parziali sui simboli |
| **Embedding semantici** | HNSW cosine KNN opzionale su `spec` (richiede `embeddingDimension` su `SurrealKbStore`) | Domande aperte, parafrasi |

Per impostazione predefinita, `query()` esegue una corrispondenza per sottostringa
case-insensitive su `spec`, `symbol`, `gotcha` e `pattern` (non su `chunk`), poi
aggiunge opzionalmente corrispondenze deduplicate tramite similarità del coseno
HNSW da `spec` senza re-ranking combinato dei punteggi (nessun indice full-text
BM25 nella versione `v0.4.48`). Le query puramente per parole chiave funzionano
senza embedding; le corrispondenze semantiche richiedono sia un provider di
embedding sia un valore `embeddingDimension` corrispondente su `SurrealKbStore`.

### Configurazione del modello di embedding {#embedding-model-setup}

`KnowledgeBase` usa per impostazione predefinita `NullEmbeddingProvider` (nessun
vettore semantico). Per abilitare la ricerca semantica, passa un provider reale
da `@omnitron-dev/kb/embeddings` **e** imposta `embeddingDimension` su
`SurrealKbStore` in modo che `store.initialize()` crei l'indice vettoriale HNSW:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const store = new SurrealKbStore({
  url:                'surrealkv://./.omnitron/kb.db',
  embeddingDimension: embeddings.dimension,
});

const kb = new KnowledgeBase({ store, root: process.cwd(), embeddings });
```

Provider inclusi: `NullEmbeddingProvider` (predefinito, esportato anche dalla
root del pacchetto), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` e
`VoyageEmbeddingProvider`. Senza un provider reale, la ricerca semantica non
esegue alcuna operazione — il full-text continua comunque a funzionare.

## Individuazione (Discovery) {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` esegue questa operazione internamente durante `reindex()`. Il
costruttore accetta il percorso alle specifiche trasversali integrate; il metodo
`discover(workspaceRoot)` individua ogni file `kb/kb.config.ts` nel workspace
senza doverli elencare manualmente.

## Quando utilizzarlo direttamente {#when-youd-use-this-directly}

- **Costruire un server MCP personalizzato** con tool specifici per il progetto
  sopra la base standard di kb.
- **Generare documentazione** in modo programmatico a partire dalle voci della KB.
- **UI di ricerca interna** — collegare le query di kb a una casella di ricerca.
- **Report architetturali** — interrogare "cosa dipende da titan-auth"
  per generare grafi delle dipendenze.

Per la maggior parte degli utenti, la CLI `omnitron kb mcp` è sufficiente.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Indicizzazione di 1 000 file sorgente (completa) | ~10–30 s |
| Reindicizzazione incrementale di 1 file modificato | ~50–200 ms |
| Query full-text | inferiore a 10 ms |
| Query semantica (con embedding) | ~50–200 ms a freddo; inferiore a 50 ms a caldo |
| Avvio server MCP (a freddo) | ~1–3 s |
| Chiamata tool MCP (a caldo) | ~10–50 ms |

Il modello di embedding rappresenta il costo dominante; il resto ha un impatto quasi nullo.

## Posizionamento nello stack {#where-it-sits-in-the-stack}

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

Lo store è lo stesso artefatto che serve sia le query umane sia quelle degli
agenti — nessuna "API per agenti" separata.

## Vedi anche {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrazione con gli agenti
  costruita su questo pacchetto
- [Omnitron / Base di conoscenza CLI](../omnitron/cli.md#knowledge-base-mcp) —
  comandi `omnitron kb ...`
- [common](./common.md) — primitive di utilità usate internamente da kb
