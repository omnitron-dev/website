---
sidebar_position: 6
id: "it/utilities/kb"
slug: "/it/docs/utilities/kb"
title: "Base di conoscenza (kb)"
description: "Framework per basi di conoscenza — code intelligence e ricerca semantica."
locale: "it"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework per basi di conoscenza pensato per estrarre, indicizzare ed eseguire query su informazioni strutturate provenienti da codebase TypeScript. Alimenta il server MCP di Omnitron (`omnitron kb mcp`) consentendo agli agenti di ragionare sulla codebase utilizzando le stesse primitive impiegate dal resto dello stack.

Verificato su `packages/kb/src/`.

## Cosa fa {#what-it-does}

- **Estrae** conoscenza strutturata (simboli, moduli, pattern, insidie, documentazione) dai pacchetti TypeScript.
- **Indicizza** gli elementi estratti in uno store ibrido full-text + semantico.
- **Esegue query** tramite domande in linguaggio naturale e ricerche puntuali per simbolo o pattern.

End-to-end: dai file `.ts` su disco fino a risposte del tipo "trova il modo canonico per fare X" in pochi millisecondi.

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

| Tipo | Descrizione | Esempio |
| ---- | ----------- | ------- |
| **Simbolo** | Classe, interfaccia, tipo, funzione, enum | `TitanError`, `IUserService`, `cuid()` |
| **Modulo** | Pacchetto o modulo di funzionalità | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Ricetta di sviluppo canonica | "service-rpc-module", "preset-infrastructure" |
| **Insidia** | Problema noto + avviso critico | "Non usare await dentro @PostConstruct" |
| **Specifica** | Documento di specifica | "Specifica del motore pagamenti v0.2" |
| **Documento** | Markdown esteso | README, CONTRIBUTING, documenti di progettazione |

Ogni voce contiene: id, type, name, summary, body, related (riferimenti incrociati), source-location (file + riga).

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

`defineKnowledge` imposta valori predefiniti sensati (`symbols: true`, un set standard di decorator, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Il meccanismo di discovery esplora il workspace alla ricerca di ogni file `kb/kb.config.ts` e l'indicizzatore unisce i risultati nello store centrale.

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

→ La pagina [Omnitron MCP](../omnitron/mcp.md) illustra nel dettaglio l'integrazione con gli agenti.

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

Le strutture dei valori restituiti rispecchiano le risposte dei tool MCP — consulta [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend dello store {#store-backends}

| Backend | Quando usarlo | Note |
| ------- | ------------- | ---- |
| **SurrealKV** (predefinito) | Locale per singolo utente | Basato su file; persiste ai riavvii |
| **SurrealDB** (remoto) | Indice condiviso dal team | Richiede un'istanza SurrealDB in esecuzione |
| **In-memory** | CI / test | Volatile |

L'interfaccia dello store (`IKbStore`) è estensibile — offre metodi di upsert specifici per tipo oltre a una `query` ibrida:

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

`SurrealKbStore` (da `@omnitron-dev/kb/surreal`) è l'unica implementazione inclusa (`surrealdb` è una peer dependency opzionale — installala quando usi `SurrealKbStore`); implementa `IKbStore` per collegare kb a qualsiasi backend di persistenza preferito. `@omnitron-dev/kb/surreal` esporta inoltre `KB_SCHEMA` e `getVectorIndexSchema(dimensions)` per inizializzare o ispezionare direttamente lo schema SurrealDB.

## Integrazione con la DI di Titan ed export per subpath {#titan-di-and-subpaths}

Le applicazioni basate su Titan possono registrare la knowledge base direttamente tramite `@omnitron-dev/kb/titan`:

```typescript
import os from 'node:os';
import path from 'node:path';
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
      // Resolve home paths explicitly — `forRoot` passes `surrealkv://${dbPath}`
      // verbatim without expanding `~`.
      dbPath: path.join(os.homedir(), '.omnitron', 'kb.db'),
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` registra `KB_CONFIG`, `KB_STORE` (supportato da `SurrealKbStore`) e `KB_SERVICE` (`KnowledgeBaseService`) come singleton. Il pacchetto include inoltre il binario CLI `kb-extract` ed esporta `Indexer` dalla root del pacchetto insieme a `KnowledgeBase`.

Gli strumenti di estrazione e gestione delle specifiche di livello più basso sono esposti su subpath dedicati:

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` e helper per il rilevamento dei manifest dei pacchetti |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Ricerca ibrida {#hybrid-search}

Due indici per ogni voce:

| Indice | Driver | Caso d'uso |
| ------ | ------ | ---------- |
| **BM25 full-text** | Nativo di SurrealKV | Corrispondenze esatte / parziali sui nomi; query per parole chiave |
| **Embedding semantici** | Opzionale (dipende dal modello configurato) | Domande aperte, parafrasi |

La query predefinita li esegue entrambi e combina i punteggi di ranking. Le query basate esclusivamente su parole chiave funzionano senza embedding; le query con comprensione semantica richiedono un modello di embedding configurato.

### Configurazione del modello di embedding {#embedding-model-setup}

`KnowledgeBase` utilizza in modo predefinito `NullEmbeddingProvider` (nessun vettore semantico). Per abilitare la ricerca semantica, passa un provider reale — i provider di embedding si trovano sul subpath `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Provider inclusi: `NullEmbeddingProvider` (predefinito, esportato anche dalla root del pacchetto), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` e `VoyageEmbeddingProvider`. Senza un provider reale, la ricerca semantica è una no-op — la ricerca full-text continua comunque a funzionare.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` esegue questa operazione internamente durante `reindex()`. Il costruttore accetta il percorso delle specifiche trasversali integrate; il metodo `discover(workspaceRoot)` individua ogni file `kb/kb.config.ts` nel workspace senza bisogno di elencarli manualmente.

## Quando usarlo direttamente {#when-youd-use-this-directly}

- **Creare un server MCP personalizzato** con tool specifici per il progetto sopra la base standard di kb.
- **Generare documentazione** in modo programmatico a partire dalle voci della KB.
- **UI di ricerca interna** — collegare le query di kb a una casella di ricerca.
- **Report architetturali** — eseguire la query "what depends on titan-auth" per generare grafi delle dipendenze.

Per la maggior parte degli utenti è sufficiente la CLI `omnitron kb mcp`.

## Prestazioni {#performance}

| Operazione | Tempo |
| ---------- | ----- |
| Indicizzazione di 1 000 file sorgente (completa) | ~10–30 s |
| Reindicizzazione incrementale di 1 file modificato | ~50–200 ms |
| Query full-text | sotto i 10 ms |
| Query semantica (con embedding) | ~50–200 ms a freddo; sotto i 50 ms a caldo |
| Avvio server MCP (a freddo) | ~1–3 s |
| Chiamata tool MCP (a caldo) | ~10–50 ms |

Il modello di embedding rappresenta il costo dominante; tutto il resto ha un impatto praticamente nullo.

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

Lo store è lo stesso artefatto che serve sia le query umane sia quelle degli agenti — nessuna "API per agenti" separata.

## Vedi anche {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrazione con gli agenti costruita sopra questo pacchetto
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) — comandi `omnitron kb ...`
- [common](./common.md) — primitive di utilità usate internamente da kb
