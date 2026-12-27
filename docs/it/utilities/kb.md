---
sidebar_position: 6
id: "it/utilities/kb"
slug: "/it/docs/utilities/kb"
title: "Base di conoscenza"
description: "Framework per base di conoscenza — code intelligence e ricerca semantica."
locale: "it"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework per base di conoscenza progettato per estrarre, indicizzare ed eseguire query su informazioni strutturate provenienti da codebase TypeScript. Alimenta il server MCP di Omnitron (`omnitron kb mcp`), consentendo agli agenti di ragionare sulla codebase utilizzando le stesse primitive impiegate dal resto dello stack.

Verificato rispetto a `packages/kb/src/`.

## Cosa fa {#what-it-does}

- **Estrae** conoscenza strutturata (simboli, moduli, pattern, insidie, documentazione) dai pacchetti TypeScript.
- **Indicizza** gli elementi estratti in uno store ibrido full-text e semantico.
- **Esegue query** tramite domande in linguaggio naturale e ricerche puntuali su simboli e pattern.

End-to-end: dai file `.ts` su disco alle risposte del tipo «trova il modo canonico per fare X» in pochi millisecondi.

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
| **Simbolo** | Classe, interfaccia, tipo, funzione, enum | `TitanError`, `IUserService`, `cuid()` |
| **Modulo** | Pacchetto o modulo funzionale | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Ricetta di sviluppo canonica | "service-rpc-module", "preset-infrastructure" |
| **Insidia** | Problema noto + avvertenza critica | "Non usare await dentro @PostConstruct" |
| **Specifica** | Documento di specifica | "Specifica motore pagamenti v0.2" |
| **Documentazione** | Markdown esteso | README, CONTRIBUTING, documenti di progettazione |

Ogni voce contiene: id, type, name, summary, body, related (riferimenti incrociati) e source-location (file + riga).

## Configurazione per pacchetto — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Ogni pacchetto contribuisce con le proprie regole di estrazione tramite un file `kb/kb.config.ts`:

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` imposta valori predefiniti sensati (`symbols: true`, un set standard di decoratori, `entryPoints: ['src/index.ts']`, `specs: './specs'`). La fase di discovery esplora il workspace alla ricerca di ogni `kb/kb.config.ts` e l'indicizzatore unisce i risultati nello store centrale.

## CLI {#cli}

```bash
# Build / rebuild the index:
omnitron kb index --full        # ignore cached manifests; reindex everything
omnitron kb index --watch       # incremental + watch for file changes

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

→ La [pagina MCP di Omnitron](../omnitron/mcp.md) illustra in dettaglio l'integrazione con gli agenti.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

La struttura dei valori restituiti rispecchia le risposte dei tool MCP — vedi [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend dello store {#store-backends}

| Backend | Quando usarlo | Note |
| ------- | ------------- | ---- |
| **SurrealKV** (predefinito) | Locale per singolo utente | Basato su file; persiste ai riavvii |
| **SurrealDB** (remoto) | Indice condiviso dal team | Richiede un'istanza SurrealDB in esecuzione |
| **In-memory** | CI / test | Volatile |

L'interfaccia dello store (`IKbStore`) è intercambiabile: fornisce metodi di upsert specifici per tipo più una `query` ibrida:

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
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore` (da `@omnitron-dev/kb/surreal`) è l'unica implementazione fornita; implementa `IKbStore` per collegare kb a qualsiasi backend di persistenza preferito. `@omnitron-dev/kb/surreal` esporta inoltre `KB_SCHEMA` e `getVectorIndexSchema(dimensions)` per inizializzare o ispezionare direttamente lo schema SurrealDB.

## Integrazione con Titan DI ed export dei sottopercorsi {#titan-di-and-subpaths}

Le applicazioni in esecuzione su Titan possono registrare la base di conoscenza direttamente tramite `@omnitron-dev/kb/titan`:

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import {
  KnowledgeBaseModule,
  KnowledgeBaseService,
  KB_SERVICE,
  KB_STORE,
  KB_CONFIG,
} from '@omnitron-dev/kb/titan';

@Module({
  imports: [
    KnowledgeBaseModule.forRoot({
      dbPath: '~/.omnitron/kb.db',
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` registra `KB_CONFIG`, `KB_STORE` (basato su `SurrealKbStore`) e `KB_SERVICE` (`KnowledgeBaseService`) come singleton.

Gli strumenti di estrazione di basso livello e di gestione delle specifiche sono esposti su sottopercorsi dedicati:

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Ricerca ibrida {#hybrid-search}

Due indici per ogni voce:

| Indice | Driver | Caso d'uso |
| ------ | ------ | ---------- |
| **Full-text BM25** | SurrealKV nativo | Corrispondenze esatte o parziali sui nomi; query per parole chiave |
| **Embedding semantici** | Opzionale (dipende dal modello configurato) | Domande aperte, parafrasi |

La query predefinita esegue entrambi gli indici combinandone il ranking. Le query basate solo su parole chiave funzionano senza embedding; le query con comprensione semantica richiedono la configurazione di un modello di embedding.

### Configurazione del modello di embedding {#embedding-model-setup}

`KnowledgeBase` usa per impostazione predefinita `NullEmbeddingProvider` (nessun vettore semantico). Per abilitare la ricerca semantica, passa un provider reale — i provider di embedding si trovano nel sottopercorso `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Provider inclusi: `NullEmbeddingProvider` (predefinito, esportato anche dalla root del pacchetto), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` e `VoyageEmbeddingProvider`. Senza un provider reale, la ricerca semantica non esegue alcuna operazione, mentre la ricerca full-text continua a funzionare.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` esegue questa fase internamente durante `reindex()`. Il costruttore accetta il percorso delle specifiche trasversali integrate; il metodo `discover(workspaceRoot)` individua ogni `kb/kb.config.ts` nel workspace senza doverli elencare manualmente.

## Quando usarlo direttamente {#when-youd-use-this-directly}

- **Creare un server MCP personalizzato** con tool specifici di progetto basati sullo strato standard di kb.
- **Generare documentazione** in modo programmatico a partire dalle voci della KB.
- **UI di ricerca interna** — collegare le query di kb a una casella di ricerca.
- **Report architetturali** — eseguire query come «cosa dipende da titan-auth» per generare grafi delle dipendenze.

Per la maggior parte degli utenti, la CLI `omnitron kb mcp` è sufficiente.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Indicizzazione di 1 000 file sorgente (completa) | ~10–30 s |
| Reindicizzazione incrementale di 1 file modificato | ~50–200 ms |
| Query full-text | meno di 10 ms |
| Query semantica (con embedding) | ~50–200 ms a freddo; meno di 50 ms a caldo |
| Avvio del server MCP (a freddo) | ~1–3 s |
| Chiamata a un tool MCP (a caldo) | ~10–50 ms |

Il modello di embedding rappresenta il costo dominante; il resto ha un impatto pressoché nullo.

## Dove si colloca nello stack {#where-it-sits-in-the-stack}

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

Lo store è lo stesso artefatto che serve sia le query umane sia quelle degli agenti — non esiste una «API per agenti» separata.

## Vedi anche {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrazione per agenti costruita sopra questo pacchetto
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) — comandi `omnitron kb ...`
- [common](./common.md) — primitive di utilità usate internamente da kb
