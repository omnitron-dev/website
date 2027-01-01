---
sidebar_position: 6
id: "de/utilities/kb"
slug: "/de/docs/utilities/kb"
title: "Wissensdatenbank (kb)"
description: "Wissensdatenbank-Framework — Code-Intelligenz + semantische Suche."
locale: "de"
canonicalId: "utilities/kb"
canonicalSha256: "0312be93dffa262a"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Ein Wissensdatenbank-Framework zum Extrahieren, Indexieren und
Abfragen strukturierter Informationen aus TypeScript-Codebasen.
Es treibt den MCP-Server von Omnitron (`omnitron kb mcp`) an, sodass Agenten
die Codebasis mithilfe derselben Primitive analysieren können, die auch der Rest
des Stacks verwendet.

Verifiziert gegen `packages/kb/src/`.

## Funktionsumfang {#what-it-does}

- **Extrahiert** strukturiertes Wissen (Symbole, Module, Patterns,
  Gotchas, Dokumentation) aus TypeScript-Paketen.
- **Indexiert** die extrahierten Daten in einen hybriden Volltext- und
  semantischen Store.
- **Fragt** mit natürlichsprachlichen Fragen sowie präzisen
  Symbol- und Pattern-Lookups ab.

End-to-End: von `.ts`-Dateien auf der Festplatte bis hin zu Antworten auf
„Finde den kanonischen Weg für X“ in Millisekunden.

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

| Typ | Was | Beispiel |
| --- | --- | -------- |
| **Symbol** | Klasse, Interface, Type, Funktion, Enum | `TitanError`, `IUserService`, `cuid()` |
| **Modul** | Paket- oder Feature-Modul | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Kanonisches Entwicklungsrezept | „service-rpc-module“, „preset-infrastructure“ |
| **Gotcha** | Bekannter Fallstrick + kritische Warnung | „Kein await innerhalb von @PostConstruct verwenden“ |
| **Spec** | Spezifikationsdokument | „Payments engine spec v0.2“ |
| **Doc** | Ausführliches Markdown-Dokument | README, CONTRIBUTING, Design-Dokumente |

Jeder Eintrag enthält: id, type, name, summary, body, related (Querverweise),
source-location (Datei + Zeile).

## Konfiguration pro Paket — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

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

`defineKnowledge` ergänzt sinnvolle Standardwerte (`symbols: true`, ein
Standard-Decorator-Set, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` ist im Konfigurationstyp vorhanden, wird
aber in `v0.4.46` weder von der Discovery noch bei der Indexierung ausgewertet.) Die Discovery durchsucht den Workspace nach
jeder `kb/kb.config.ts` und der Indexer führt die Ergebnisse im zentralen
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
existiert auf dem Typ, der Watch-Modus ist in `v0.4.46` jedoch nicht implementiert — `omnitron kb index`
führt eine einmalige Neuindexierung durch und beendet sich anschließend.)*

→ Die [Omnitron-MCP-Seite](../omnitron/mcp.md) beschreibt die
Agenten-Integration im Detail.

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
`IKbModuleConfig.watchMode` und `IKbModuleConfig.additionalSpecs` zwar in den
Typen deklariert sind, in `v0.4.46` jedoch als `NOT IMPLEMENTED` markiert sind. Zu den Root-Exporten
gehören außerdem `SpecsManager` und `SpecsParser`.

Die Rückgabeformate entsprechen den Antworten der MCP-Tools — siehe
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Store-Backends {#store-backends}

| Backend | Wann | Hinweise |
| ------- | ---- | -------- |
| **SurrealKV** (Standard) | Lokal, Einzelbenutzer | Dateibasiert; überdauert Neustarts |
| **SurrealDB** (Remote) | Gemeinsamer Team-Index | Erfordert eine laufende SurrealDB-Instanz |
| **In-Memory** | CI / Tests | Flüchtig |

Das Store-Interface (`IKbStore`) ist austauschbar — typspezifische
Upsert-Methoden plus eine hybride `query`:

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
mitgelieferte Implementierung (`surrealdb` ist eine optionale Peer-Dependency — installieren Sie sie,
wenn Sie `SurrealKbStore` verwenden); implementieren Sie `IKbStore`, um kb an einen
beliebigen bevorzugten Speicher-Store anzubinden. `@omnitron-dev/kb/surreal` exportiert außerdem `KB_SCHEMA`
und `getVectorIndexSchema(dimensions)` für die direkte Initialisierung oder Inspektion des
SurrealDB-Schemas.

## Titan-DI-Integration und Subpath-Exporte {#titan-di-and-subpaths}

Anwendungen, die auf Titan laufen, können eine `KnowledgeBase`- oder
`KnowledgeBaseService`-Instanz über die Tokens von `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Kompatibilität von `KnowledgeBaseModule.forRoot` in `v0.4.46`"}
`@omnitron-dev/kb/titan` exportiert außerdem `KnowledgeBaseModule.forRoot(...)`, das
einen String als `module`-Namen und NestJS-ähnliche `{ provide, useValue }`-Provider-Objekte
zurückgibt, anstatt eines Klassen-Moduls mit Nexus-Tupel-Providern. Titans
`ModuleRegistry` erfordert einen Klassenkonstruktor und Nexus-Provider-Tupel. Registrieren Sie
`KnowledgeBase` / `SurrealKbStore` daher direkt mit `[TOKEN, { useValue }]`,
wie oben gezeigt.
:::

Das Paket liefert zudem das CLI-Binary `kb-extract` mit und exportiert neben
`KnowledgeBase` auch `Indexer`, `SpecsManager` und `SpecsParser` aus dem
Paket-Root.

Low-Level-Werkzeuge für Extraktion und Spezifikationen werden über dedizierte
Subpaths bereitgestellt:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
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
| **BM25-Volltext** | SurrealKV nativ | Exakte / partielle Namensübereinstimmungen; Keyword-Abfragen |
| **Semantische Embeddings** | Optional (abhängig vom konfigurierten Modell) | Offene Fragen, Paraphrasierungen |

Die Standardabfrage führt beide Indizes aus und kombiniert das Ranking. Reine
Keyword-Abfragen funktionieren ohne Embeddings; semantische Abfragen erfordern ein
angebundenes Embedding-Modell.

### Einrichtung des Embedding-Modells {#embedding-model-setup}

`KnowledgeBase` verwendet standardmäßig `NullEmbeddingProvider` (keine semantischen
Vektoren). Um die semantische Suche zu aktivieren, übergeben Sie einen echten Provider — die
Embedding-Provider befinden sich unter dem Subpath `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Mitgelieferte Provider: `NullEmbeddingProvider` (Standard, ebenfalls aus
dem Paket-Root exportiert), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` und `VoyageEmbeddingProvider`. Ohne einen
echten Provider ist die semantische Suche ein No-op — die Volltextsuche funktioniert weiterhin.

## Discovery {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` führt dies intern während `reindex()` aus. Der
Konstruktor erwartet den Pfad zu den integrierten übergreifenden Specs; die
Methode `discover(workspaceRoot)` findet jede `kb/kb.config.ts` im
Workspace, ohne dass Sie diese manuell auflisten müssen.

## Wann Sie dieses Paket direkt verwenden sollten {#when-youd-use-this-directly}

- **Erstellen eines eigenen MCP-Servers** mit projektspezifischen Tools
  auf Basis der Standard-kb-Grundlage.
- **Programmatische Dokumentationserstellung** aus KB-Einträgen.
- **Interne Such-UI** — leiten Sie kb-Abfragen direkt in ein Suchfeld.
- **Architekturberichte** — fragen Sie „Was hängt von titan-auth ab?“ ab,
  um Abhängigkeitsgraphen zu generieren.

Für die meisten Nutzer reicht die CLI `omnitron kb mcp` aus.

## Performance {#performance}

| Vorgang | Zeit |
| ------- | ---- |
| 1 000 Quelldateien indexieren (vollständig) | ~10–30 s |
| Inkrementelle Neuindexierung einer geänderten Datei | ~50–200 ms |
| Volltext-Abfrage | unter 10 ms |
| Semantische Abfrage (mit Embeddings) | ~50–200 ms kalt; unter 50 ms warm |
| MCP-Server-Start (kalt) | ~1–3 s |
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

- [Omnitron / MCP](../omnitron/mcp.md) — Agenten-Integration,
  die auf diesem Paket aufbaut
- [Omnitron / CLI-Wissensdatenbank](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...`-Befehle
- [common](./common.md) — Hilfs-Primitive, die kb intern verwendet
