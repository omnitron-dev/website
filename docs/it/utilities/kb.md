---
sidebar_position: 6
id: "it/utilities/kb"
slug: "/it/docs/utilities/kb"
title: "Base di conoscenza (kb)"
description: "Framework per basi di conoscenza — code intelligence e ricerca semantica."
locale: "it"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Un framework per basi di conoscenza progettato per estrarre, indicizzare e interrogare informazioni strutturate da codebase TypeScript. Alimenta il server MCP di Omnitron (`omnitron kb mcp`) consentendo agli agenti di ragionare sul codebase utilizzando le stesse primitive impiegate dal resto dello stack.

Verificato su `packages/kb/src/`.

## Cosa fa {#what-it-does}

- **Estrae** conoscenza strutturata (simboli, moduli, pattern, criticità note, documentazione) dai pacchetti TypeScript.
- **Indicizza** i dati estratti in uno store ibrido full-text e semantico.
- **Interroga** tramite domande in linguaggio naturale e ricerche precise su simboli e pattern.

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
| ---- | ---- | ------- |
| **Symbol** | Classe, interfaccia, tipo, funzione, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Pacchetto o modulo funzionale | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Ricetta di sviluppo canonica | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Insidia nota e avvertenza critica | "Non usare await dentro @PostConstruct" |
| **Spec** | Documento di specifica | "Specifica motore pagamenti v0.2" |
| **Doc** | Markdown esteso | README, CONTRIBUTING, documenti di design |

Ogni voce contiene: id, tipo, nome, riepilogo, corpo, voci correlate (riferimenti incrociati), posizione nel sorgente (file + riga).

## Configurazione per pacchetto — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Ogni pacchetto contribuisce alle proprie regole di estrazione tramite un file `kb/kb.config.ts`:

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

`defineKnowledge` imposta valori predefiniti ragionevoli (`symbols: true`, un set standard di decoratori, `entryPoints: ['src/index.ts']`, `specs: './specs'`). Il rilevamento esplora il workspace alla ricerca di ogni `kb/kb.config.ts` e l'indicizzatore unisce i risultati nello store centrale.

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

→ La pagina [Omnitron MCP](../omnitron/mcp.md) tratta in dettaglio l'integrazione con gli agenti.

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

Le strutture restituite rispecchiano le risposte degli strumenti MCP — consulta [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backend dello store {#store-backends}

| Backend | Quando usarlo | Note |
| ------- | ---- | ----- |
| **SurrealKV** (predefinito) | Locale per singolo utente | Basato su file; persiste ai riavvii |
| **SurrealDB** (remoto) | Indice condiviso del team | Richiede un'istanza SurrealDB in esecuzione |
| **In-memory** | CI / test | Volatile |

L'interfaccia dello store (`IKbStore`) è intercambiabile — metodi di upsert specifici per tipo più una `query` ibrida:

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

`SurrealKbStore` (da `@omnitron-dev/kb/surreal`) è l'unica implementazione fornita; implementa `IKbStore` per collegare kb a qualsiasi backend di archiviazione preferito.

## Ricerca ibrida {#hybrid-search}

Due indici per ogni voce:

| Indice | Driver | Caso d'uso |
| ----- | ------ | -------- |
| **BM25 full-text** | Nativo di SurrealKV | Corrispondenze esatte o parziali sui nomi; query per parole chiave |
| **Embedding semantici** | Opzionale (dipende dal modello configurato) | Domande aperte, parafrasi |

La query predefinita esegue entrambi e combina il ranking. Le query basate esclusivamente su parole chiave funzionano senza embedding; le query con comprensione semantica richiedono un modello di embedding collegato.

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

Provider inclusi: `NullEmbeddingProvider` (predefinito, esportato anche dalla radice del pacchetto), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` e `VoyageEmbeddingProvider`. Senza un provider reale, la ricerca semantica non produce risultati — la ricerca full-text continua comunque a funzionare.

## Rilevamento {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` esegue questa operazione internamente durante `reindex()`. Il costruttore accetta il percorso delle specifiche trasversali integrate; il metodo `discover(workspaceRoot)` individua automaticamente ogni `kb/kb.config.ts` nel workspace senza doverli elencare manualmente.

## Quando usarlo direttamente {#when-youd-use-this-directly}

- **Costruzione di un server MCP personalizzato** con strumenti specifici di progetto sopra la base kb standard.
- **Generazione programmatica di documentazione** a partire dalle voci della KB.
- **UI di ricerca interna** — collega le query di kb a una casella di ricerca.
- **Report architetturali** — interroga «cosa dipende da titan-auth» per generare grafi delle dipendenze.

Per la maggior parte degli utenti è sufficiente la CLI `omnitron kb mcp`.

## Prestazioni {#performance}

| Operazione | Tempo |
| -- | ---- |
| Indicizzazione di 1 000 file sorgente (completa) | ~10–30 s |
| Reindicizzazione incrementale di 1 file modificato | ~50–200 ms |
| Query full-text | sotto i 10 ms |
| Query semantica (con embedding) | ~50–200 ms a freddo; sotto i 50 ms a caldo |
| Avvio del server MCP (a freddo) | ~1–3 s |
| Chiamata a strumento MCP (a caldo) | ~10–50 ms |

Il modello di embedding rappresenta il costo dominante; il resto è pressoché istantaneo.

## Collocazione nello stack {#where-it-sits-in-the-stack}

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

Lo store è lo stesso artefatto che serve sia le query degli utenti umani sia quelle degli agenti — nessuna «API per agenti» separata.

## Vedi anche {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integrazione con gli agenti costruita sopra questo pacchetto
- [Omnitron / Base di conoscenza CLI](../omnitron/cli.md#knowledge-base-mcp) — comandi `omnitron kb ...`
- [common](./common.md) — primitive di utilità usate internamente da kb
