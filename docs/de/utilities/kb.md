---
sidebar_position: 6
id: "de/utilities/kb"
slug: "/de/docs/utilities/kb"
title: "Wissensdatenbank (kb)"
description: "Wissensdatenbank-Framework – Code-Intelligenz + semantische Suche."
locale: "de"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Ein Wissensdatenbank-Framework zum Extrahieren, Indexieren und
Abfragen strukturierter Informationen aus TypeScript-Codebases.
Es treibt den MCP-Server von Omnitron (`omnitron kb mcp`) an, sodass Agenten
die Codebase mithilfe derselben Primitiven analysieren können, die auch der Rest des
Stacks verwendet.

Verifiziert anhand von `packages/kb/src/`.

## Funktionsumfang {#what-it-does}

- **Extrahiert** strukturiertes Wissen (Symbole, Module, Patterns,
  Fallstricke, Dokumentationen) aus TypeScript-Paketen.
- **Indexiert** die extrahierten Daten in einem hybriden Volltext- und
  Semantik-Store.
- **Fragt** mit natürlichsprachlichen Fragen sowie präzisen
  Symbol-/Pattern-Suchen ab.

End-to-End: von `.ts`-Dateien auf der Festplatte bis hin zu Antworten auf „Wie lautet der kanonische Weg für X?“ in Millisekunden.

## Architektur {#architecture}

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

## Eintragstypen {#entry-types}

| Typ | Bedeutung | Beispiel |
| --- | --------- | -------- |
| **Symbol** | Klasse, Interface, Typ, Funktion, Enum | `TitanError`, `IUserService`, `cuid()` |
| **Modul** | Paket- oder Feature-Modul | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Kanonisches Entwicklungsrezept | „service-rpc-module“, „preset-infrastructure“ |
| **Gotcha** | Bekannter Fallstrick + kritische Warnung | „Innerhalb von @PostConstruct kein await verwenden“ |
| **Spec** | Spezifikationsdokument | „Spezifikation der Zahlungs-Engine v0.2“ |
| **Doc** | Ausführliches Markdown | README, CONTRIBUTING, Design-Dokumente |

Jeder Eintrag enthält: id, type, name, summary, body, related
(Querverweise), source-location (Datei + Zeile).

## Paketbezogene Konfiguration – `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Jedes Paket steuert seine eigenen Extraktionsregeln über eine
Datei `kb/kb.config.ts` bei:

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

`defineKnowledge` ergänzt sinnvolle Standardwerte (`symbols: true`, einen
Standard-Decorator-Satz, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Die Discovery durchläuft den Workspace nach jeder
`kb/kb.config.ts`-Datei, und der Indexer führt die Ergebnisse im
zentralen Store zusammen.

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

→ Die [Omnitron-MCP-Seite](../omnitron/mcp.md) beschreibt die
Agenten-Integration vollständig.

## Programmatische API {#programmatic-api}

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

Die Rückgabeformate entsprechen den Antworten der MCP-Tools – siehe
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Store-Backends {#store-backends}

| Backend | Wann | Hinweise |
| ------- | ---- | -------- |
| **SurrealKV** (Standard) | Lokal, Einzelbenutzer | Dateibasiert; überdauert Neustarts |
| **SurrealDB** (Remote) | Gemeinsamer Team-Index | Erfordert eine laufende SurrealDB-Instanz |
| **In-Memory** | CI / Tests | Flüchtig |

Das Store-Interface (`IKbStore`) ist austauschbar – typspezifische
Upsert-Methoden plus ein hybrides `query`:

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

`SurrealKbStore` (aus `@omnitron-dev/kb/surreal`) ist die einzige
mitgelieferte Implementierung; implementieren Sie `IKbStore`, um kb an
jeden beliebigen Store Ihrer Wahl anzubinden.

## Hybride Suche {#hybrid-search}

Zwei Indizes pro Eintrag:

| Index | Treiber | Anwendungsfall |
| ----- | ------- | -------------- |
| **BM25-Volltext** | SurrealKV nativ | Exakte / partielle Namensübereinstimmungen; Schlüsselwortabfragen |
| **Semantische Embeddings** | Optional (abhängig vom konfigurierten Modell) | Offene Fragen, Umformulierungen |

Die Standardabfrage führt beide aus und kombiniert das Ranking. Reine
Schlüsselwortabfragen funktionieren ohne Embeddings; semantische Abfragen
erfordern ein eingebundenes Embedding-Modell.

### Einrichtung des Embedding-Modells {#embedding-model-setup}

`KnowledgeBase` verwendet standardmäßig `NullEmbeddingProvider` (keine
semantischen Vektoren). Um die semantische Suche zu aktivieren, übergeben Sie einen echten Provider – die
Embedding-Provider befinden sich im Subpath `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Mitgelieferte Provider: `NullEmbeddingProvider` (Standard, wird auch
vom Paket-Root exportiert), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` und `VoyageEmbeddingProvider`. Ohne einen
echten Provider ist die semantische Suche ein No-op – die Volltextsuche funktioniert weiterhin.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` führt dies intern während `reindex()` aus. Der
Konstruktor erwartet den Pfad zu den integrierten querschnittlichen Spezifikationen; die
Methode `discover(workspaceRoot)` findet jede `kb/kb.config.ts` im
Workspace, ohne dass Sie sie manuell auflisten müssen.

## Wann Sie dies direkt verwenden sollten {#when-youd-use-this-directly}

- **Aufbau eines benutzerdefinierten MCP-Servers** mit projektspezifischen Tools
  auf Basis der Standard-kb-Grundlage.
- **Programmatische Dokumentationsgenerierung** aus KB-Einträgen.
- **Interne Suchoberfläche** – leiten Sie kb-Abfragen direkt in ein Suchfeld weiter.
- **Architekturberichte** – fragen Sie „Was hängt von titan-auth ab?“ ab,
  um Abhängigkeitsgraphen zu generieren.

Für die meisten Benutzer reicht die CLI `omnitron kb mcp` aus.

## Leistung {#performance}

| Vorgang | Dauer |
| ------- | ----- |
| 1.000 Quelldateien indexieren (vollständig) | ~10–30 s |
| Inkrementelle Neuindexierung einer geänderten Datei | ~50–200 ms |
| Volltextabfrage | unter 10 ms |
| Semantische Abfrage (mit Embeddings) | ~50–200 ms kalt; unter 50 ms warm |
| MCP-Server-Start (kalt) | ~1–3 s |
| MCP-Tool-Aufruf (warm) | ~10–50 ms |

Das Embedding-Modell verursacht den größten Kostenanteil; der Rest ist nahezu kostenlos.

## Einordnung im Stack {#where-it-sits-in-the-stack}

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

Der Store ist dasselbe Artefakt, das sowohl Anfragen von Menschen als auch von Agenten
bedient – es gibt keine separate „Agenten-API“.

## Siehe auch {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) – Agenten-Integration,
  die auf diesem Paket aufbaut
- [Omnitron / CLI-Wissensdatenbank](../omnitron/cli.md#knowledge-base-mcp) –
  `omnitron kb ...`-Befehle
- [common](./common.md) – Utility-Primitiven, die kb intern verwendet
