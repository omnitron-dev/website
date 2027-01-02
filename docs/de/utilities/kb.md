---
sidebar_position: 6
id: "de/utilities/kb"
slug: "/de/docs/utilities/kb"
title: "Wissensbasis (kb)"
description: "Wissensbasis-Framework – Code-Intelligenz + semantische Suche."
locale: "de"
canonicalId: "utilities/kb"
canonicalSha256: "380f5816a1e01d3f"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Ein Wissensbasis-Framework zum Extrahieren, Indexieren und
Abfragen von strukturiertem Wissen aus TypeScript-Codebasen.
Betreibt den MCP-Server von Omnitron (`omnitron kb mcp`), sodass Agenten
mithilfe derselben Primitiven über die Codebasis nachdenken können, die auch der Rest des
Stacks nutzt.

Verifiziert gegen `packages/kb/src/`.

## Funktionsumfang {#what-it-does}

- **Extrahiert** strukturiertes Wissen (Symbole, Module, Patterns,
  Gotchas, Dokumentationen) aus TypeScript-Paketen.
- **Indexiert** die Extrakte in einem hybriden Store aus Volltextsuche und
  semantischer Suche.
- **Beantwortet Abfragen** mit Fragen in natürlicher Sprache sowie präzisen
  Symbol-/Pattern-Lookups.

End-to-End: von `.ts`-Dateien auf dem Datenträger bis hin zu Antworten auf „Wie lautet der kanonische Weg,
X umzusetzen?“ in Millisekunden.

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
| **Module** | Paket oder Feature-Modul | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Kanonisches Entwicklungsrezept | „service-rpc-module“, „preset-infrastructure“ |
| **Gotcha** | Bekannter Fallstrick + kritische Warnung | „Nicht innerhalb von @PostConstruct mit await warten“ |
| **Spec** | Spezifikationsdokument | „Payments engine spec v0.2“ |
| **Doc** | Ausführliches Markdown | README, CONTRIBUTING, Design-Dokumente |

Jeder Eintrag enthält: id, type, name, summary, body, related (Querverweise),
source-location (Datei + Zeile).

## Paketbezogene Konfiguration — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Jedes Paket steuert seine eigenen Extraktionsregeln über eine
`kb/kb.config.ts`-Datei bei:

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

`defineKnowledge` füllt sinnvolle Standardwerte aus (`symbols: true`, ein
Standard-Decorator-Set, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` ist im Konfigurationstyp vorhanden, wird in
`v0.4.48` jedoch weder von der Discovery noch bei der Indexierung gelesen.) Die Discovery durchsucht den Workspace nach
jeder `kb/kb.config.ts`-Datei und der Indexer führt die Ergebnisse im zentralen
Store zusammen.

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

*(Hinweis: `--watch` wird beim Parsen der CLI-Optionen akzeptiert und `IKbModuleConfig.watchMode`
existiert im Typ, der Watch-Modus ist in `v0.4.48` jedoch nicht implementiert — `omnitron kb index`
führt eine einzelne Neuindexierung durch und beendet sich anschließend.)*

→ Die [Omnitron-MCP-Seite](../omnitron/mcp.md) behandelt die Agenten-Integration
vollständig.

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

`KnowledgeBaseConfig` akzeptiert außerdem `builtinSpecs` und `usePrebuilt`. Beachten Sie, dass
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` und `IKbModuleConfig.additionalSpecs` zwar in den Typen deklariert sind,
in `v0.4.48` jedoch als `NOT IMPLEMENTED` markiert sind. Zu den Root-Exporten gehören auch
`SpecsManager` und `SpecsParser`.

Die Rückgabeformen entsprechen den MCP-Tool-Antworten — siehe
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Store-Backends {#store-backends}

| Backend | Wann | Hinweise |
| ------- | ---- | -------- |
| **SurrealKV** (Standard) | Lokal, Einzelbenutzer | Dateibasiert; übersteht Neustarts |
| **SurrealDB** (remote) | Gemeinsamer Team-Index | Erfordert eine laufende SurrealDB-Instanz |
| **In-memory** | CI / Tests | Flüchtig |

Das Store-Interface (`IKbStore`) ist austauschbar — typspezifische
Upsert-Methoden sowie eine hybride `query`-Methode:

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

`SurrealKbStore` (aus `@omnitron-dev/kb/surreal`) ist die einzige
mitgelieferte Implementierung (`surrealdb` ist eine optionale Peer-Abhängigkeit — installieren Sie sie,
wenn Sie `SurrealKbStore` verwenden); implementieren Sie `IKbStore`, um kb auf ein beliebiges
bevorzugtes Backing-Store auszurichten. `@omnitron-dev/kb/surreal` exportiert außerdem `KB_SCHEMA`
und `getVectorIndexSchema(dimensions)` für die direkte Initialisierung oder Inspektion des
SurrealDB-Schemas.

## Titan-DI-Integration und Subpath-Exporte {#titan-di-and-subpaths}

Anwendungen, die auf Titan laufen, können eine `KnowledgeBase`- oder
`KnowledgeBaseService`-Instanz über `@omnitron-dev/kb/titan`-Tokens (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`) registrieren:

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

:::note{title="Kompatibilität von `KnowledgeBaseModule.forRoot` in `v0.4.48`"}
`@omnitron-dev/kb/titan` exportiert außerdem `KnowledgeBaseModule.forRoot(...)`, was
`module: 'KnowledgeBaseModule'` (einen String) anstelle eines Klassen-Konstruktors setzt.
Titans `ModuleRegistry` erfordert einen Klassen-Konstruktor für `DynamicModule.module`
(obwohl Nexus `{ provide, useValue }`-Provider-Objekte unterstützt). Registrieren Sie
`KnowledgeBase` / `SurrealKbStore` daher wie oben gezeigt direkt über `[TOKEN, { useValue }]`.
:::

Das Paket liefert außerdem das CLI-Binary `kb-extract` aus und exportiert neben
`KnowledgeBase` auch `Indexer`, `SpecsManager` und `SpecsParser` aus dem Paket-Root.

Low-Level-Tools für Extraktion und Spezifikationen werden über dedizierte
Subpaths bereitgestellt:

| Einstiegspunkt | Wichtige Exporte |
| -------------- | ---------------- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` und Hilfsfunktionen für die Paket-Manifest-Discovery |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Hybride Suche {#hybrid-search}

Zwei Indizes pro Eintrag:

| Index | Treiber | Anwendungsfall |
| ----- | ------- | -------------- |
| **BM25 full-text** | SurrealKV nativ | Exakte / partielle Namenstreffer; Keyword-Abfragen |
| **Semantic embeddings** | Optional (abhängig vom konfigurierten Modell) | Offene Fragen, Paraphrasen |

Die Standardabfrage führt beide aus und kombiniert die Rankings. Reine Keyword-Abfragen
funktionieren auch ohne Embeddings; semantische Abfragen erfordern ein
eingebundenes Embedding-Modell.

### Einrichtung des Embedding-Modells {#embedding-model-setup}

`KnowledgeBase` verwendet standardmäßig `NullEmbeddingProvider` (keine semantischen
Vektoren). Um die semantische Suche zu aktivieren, übergeben Sie einen echten Provider — die
Embedding-Provider befinden sich auf dem Subpath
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

Mitgelieferte Provider: `NullEmbeddingProvider` (Standard, auch aus dem
Paket-Root exportiert), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` und `VoyageEmbeddingProvider`. Ohne einen
echten Provider ist die semantische Suche eine No-Op — die Volltextsuche funktioniert weiterhin.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` führt dies während `reindex()` intern aus. Der
Konstruktor übernimmt den Pfad zu den integrierten übergreifenden Spezifikationen; die
Methode `discover(workspaceRoot)` findet jede `kb/kb.config.ts`-Datei im
Workspace, ohne dass Sie diese manuell auflisten müssen.

## Wann Sie dies direkt verwenden würden {#when-youd-use-this-directly}

- **Erstellung eines eigenen MCP-Servers** mit projektspezifischen Tools
  auf Basis der Standard-Wissensbasis.
- **Programmatische Generierung von Dokumentation** aus KB-Einträgen.
- **Interne Suchoberfläche** — leiten Sie kb-Abfragen direkt in ein Suchfeld.
- **Architekturberichte** — fragen Sie „what depends on titan-auth“ ab,
  um Abhängigkeitsgraphen zu generieren.

Für die meisten Benutzer reicht die CLI `omnitron kb mcp` aus.

## Performance {#performance}

| Vorgang | Dauer |
| ------- | ----- |
| Indexierung von 1.000 Quelldateien (vollständig) | ~10–30 s |
| Inkrementelle Neuindexierung einer geänderten Datei | ~50–200 ms |
| Volltextabfrage | unter 10 ms |
| Semantische Abfrage (mit Embeddings) | ~50–200 ms kalt; unter 50 ms warm |
| Start des MCP-Servers (kalt) | ~1–3 s |
| MCP-Tool-Aufruf (warm) | ~10–50 ms |

Das Embedding-Modell ist der dominante Kostenfaktor; der Rest ist nahezu kostenlos.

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

Der Store ist dasselbe Artefakt, das sowohl menschliche als auch Agenten-Abfragen
bedient — keine separate „Agenten-API“.

## Siehe auch {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — auf diesem Paket aufbauende
  Agenten-Integration
- [Omnitron / CLI-Wissensbasis](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...`-Befehle
- [common](./common.md) — Utility-Primitive, die kb intern verwendet
