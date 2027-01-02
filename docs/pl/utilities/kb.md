---
sidebar_position: 6
id: "pl/utilities/kb"
slug: "/pl/docs/utilities/kb"
title: "Baza wiedzy"
description: "Framework bazy wiedzy — inteligencja kodu i wyszukiwanie semantyczne."
locale: "pl"
canonicalId: "utilities/kb"
canonicalSha256: "380f5816a1e01d3f"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Framework bazy wiedzy do wyodrębniania, indeksowania oraz
odpytywania ustrukturyzowanej wiedzy z baz kodu TypeScript.
Zasila serwer MCP narzędzia Omnitron (`omnitron kb mcp`), dzięki czemu agenci mogą
analizować bazę kodu przy użyciu tych samych prymitywów, z których korzysta
reszta stosu.

Zweryfikowano względem `packages/kb/src/`.

## Do czego służy {#what-it-does}

- **Wyodrębnia** ustrukturyzowaną wiedzę (symbole, moduły, wzorce,
  pułapki, dokumentację) z pakietów TypeScript.
- **Indeksuje** wyodrębnione dane w hybrydowym magazynie
  pełnotekstowym i semantycznym.
- **Odpytuje** za pomocą pytań w języku naturalnym oraz precyzyjnego
  wyszukiwania symboli i wzorców.

Od początku do końca: od plików `.ts` na dysku do odpowiedzi na pytania typu
„znajdź kanoniczny sposób na zrobienie X” w ciągu milisekund.

## Architektura {#architecture}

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

## Typy wpisów {#entry-types}

| Typ | Co reprezentuje | Przykład |
| --- | --------------- | -------- |
| **Symbol** | Klasa, interfejs, typ, funkcja, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Pakiet lub moduł funkcjonalny | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Kanoniczna receptura programistyczna | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Znana pułapka + krytyczne ostrzeżenie | "Don't await inside @PostConstruct" |
| **Spec** | Dokument specyfikacji | "Payments engine spec v0.2" |
| **Doc** | Dłuższa dokumentacja Markdown | README, CONTRIBUTING, dokumenty projektowe |

Każdy wpis zawiera: id, typ, nazwę, podsumowanie, treść, powiązania (odniesienia
krzyżowe) oraz lokalizację źródłową (plik + linia).

## Konfiguracja dla poszczególnych pakietów — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Każdy pakiet udostępnia własne reguły wyodrębniania w pliku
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

`defineKnowledge` wypełnia rozsądne wartości domyślne (`symbols: true`,
standardowy zestaw dekoratorów, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (Pole `relationships` istnieje w typie konfiguracji, ale w wersji
`v0.4.48` nie jest odczytywane podczas wykrywania ani indeksowania.) Wykrywanie
przeszukuje przestrzeń roboczą w poszukiwaniu każdego pliku `kb/kb.config.ts`,
a indekser scala wyniki w centralnym magazynie.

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

*(Uwaga: opcja `--watch` jest akceptowana przez parser opcji CLI, a pole
`IKbModuleConfig.watchMode` istnieje w typie, ale tryb obserwowania nie jest
zaimplementowany w wersji `v0.4.48` — `omnitron kb index` wykonuje jednorazowe
przeindeksowanie i kończy działanie.)*

→ Strona [Omnitron MCP](../omnitron/mcp.md) opisuje integrację
agentów w pełnym zakresie.

## API programistyczne {#programmatic-api}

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

`KnowledgeBaseConfig` akceptuje również pola `builtinSpecs` i `usePrebuilt`.
Zwróć uwagę, że `IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` oraz `IKbModuleConfig.additionalSpecs` są
zadeklarowane w typach, ale w wersji `v0.4.48` oznaczone jako `NOT IMPLEMENTED`.
Eksporty z głównego punktu wejścia pakietu obejmują także `SpecsManager`
oraz `SpecsParser`.

Kształty zwracanych danych odzwierciedlają odpowiedzi narzędzi MCP — zobacz
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backendy magazynu {#store-backends}

| Backend | Kiedy używać | Uwagi |
| ------- | ------------ | ----- |
| **SurrealKV** (domyślny) | Lokalnie, jeden użytkownik | Oparty na plikach; zachowuje stan po restarcie |
| **SurrealDB** (zdalny) | Współdzielony indeks zespołu | Wymaga działającej instancji SurrealDB |
| **In-memory** | CI / testy | Nietrwały |

Interfejs magazynu (`IKbStore`) jest wymienny — udostępnia metody upsert
specyficzne dla typów oraz hybrydowe zapytanie `query`:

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

`SurrealKbStore` (z `@omnitron-dev/kb/surreal`) jest jedyną dostarczoną
implementacją (`surrealdb` jest opcjonalną zależnością peer — zainstaluj ją,
gdy używasz `SurrealKbStore`); zaimplementuj `IKbStore`, aby skierować kb do
dowolnego wybranego magazynu danych. `@omnitron-dev/kb/surreal` eksportuje również
`KB_SCHEMA` oraz `getVectorIndexSchema(dimensions)` na potrzeby bezpośredniej
inicjalizacji lub inspekcji schematu SurrealDB.

## Integracja z Titan DI i eksporty podścieżek {#titan-di-and-subpaths}

Aplikacje działające na Titan mogą rejestrować instancję `KnowledgeBase` lub
`KnowledgeBaseService` za pomocą tokenów z `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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

:::note{title="Zgodność `KnowledgeBaseModule.forRoot` w wersji `v0.4.48`"}
`@omnitron-dev/kb/titan` eksportuje również `KnowledgeBaseModule.forRoot(...)`,
które ustawia `module: 'KnowledgeBaseModule'` (ciąg znaków) zamiast konstruktora
klasy. `ModuleRegistry` w Titan wymaga konstruktora klasy w `DynamicModule.module`
(choć Nexus obsługuje obiekty providerów `{ provide, useValue }`), więc
rejestruj `KnowledgeBase` / `SurrealKbStore` bezpośrednio za pomocą
`[TOKEN, { useValue }]`, jak pokazano powyżej.
:::

Pakiet dostarcza również plik wykonywalny CLI `kb-extract` oraz eksportuje
`Indexer`, `SpecsManager` i `SpecsParser` z głównego punktu wejścia pakietu
obok `KnowledgeBase`.

Narzędzia niższego poziomu do wyodrębniania i obsługi specyfikacji są
udostępniane na dedykowanych podścieżkach:

| Punkt wejścia | Główne eksporty |
| ------------- | --------------- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` oraz helpery wykrywania manifestów pakietów |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Wyszukiwanie hybrydowe {#hybrid-search}

Dwa indeksy na każdy wpis:

| Indeks | Sterownik | Przypadek użycia |
| ------ | --------- | ---------------- |
| **BM25 pełnotekstowy** | Natywny SurrealKV | Dopasowania dokładne i częściowe nazw; zapytania słów kluczowych |
| **Embeddingi semantyczne** | Opcjonalny (zależy od skonfigurowanego modelu) | Pytania otwarte, parafrazy |

Domyślne zapytanie uruchamia oba indeksy i łączy rankingi. Zapytania oparte
wyłącznie na słowach kluczowych działają bez embeddingów; zapytania wykorzystujące
semantykę wymagają podłączonego modelu embeddingów.

### Konfiguracja modelu embeddingów {#embedding-model-setup}

`KnowledgeBase` domyślnie używa `NullEmbeddingProvider` (brak wektorów
semantycznych). Aby włączyć wyszukiwanie semantyczne, przekaż rzeczywistego
dostawcę — dostawcy embeddingów znajdują się pod podścieżką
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

Dostarczani dostawcy: `NullEmbeddingProvider` (domyślny, eksportowany również
z głównego punktu wejścia pakietu), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` oraz `VoyageEmbeddingProvider`. Bez rzeczywistego
dostawcy wyszukiwanie semantyczne nic nie robi — wyszukiwanie pełnotekstowe
nadal działa.

## Wykrywanie {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` uruchamia ten mechanizm wewnętrznie podczas `reindex()`.
Konstruktor przyjmuje ścieżkę do wbudowanych specyfikacji przekrojowych; metoda
`discover(workspaceRoot)` odnajduje każdy plik `kb/kb.config.ts` w przestrzeni
roboczej bez konieczności ręcznego ich wymieniania.

## Kiedy warto używać bezpośrednio {#when-youd-use-this-directly}

- **Budowanie własnego serwera MCP** z narzędziami specyficznymi dla projektu
  opartymi na standardowej bazie kb.
- **Programistyczne generowanie dokumentacji** na podstawie wpisów KB.
- **Wewnętrzny interfejs wyszukiwania** — podpięcie zapytań kb do pola
  wyszukiwania.
- **Raporty architektoniczne** — odpytywanie o „co zależy od titan-auth” w celu
  generowania grafów zależności.

Dla większości użytkowników w zupełności wystarcza CLI `omnitron kb mcp`.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Indeksowanie 1 000 plików źródłowych (pełne) | ~10–30 s |
| Przyrostowe przeindeksowanie 1 zmienionego pliku | ~50–200 ms |
| Zapytanie pełnotekstowe | poniżej 10 ms |
| Zapytanie semantyczne (z embeddingami) | ~50–200 ms na zimno; poniżej 50 ms na ciepło |
| Uruchomienie serwera MCP (na zimno) | ~1–3 s |
| Wywołanie narzędzia MCP (na ciepło) | ~10–50 ms |

Dominującym kosztem jest model embeddingów; cała reszta jest niemal bezkosztowa.

## Miejsce w stosie {#where-it-sits-in-the-stack}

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

Ten sam magazyn jest artefaktem obsługującym zarówno zapytania ludzi, jak
i agentów — bez osobnego „API dla agentów”.

## Zobacz także {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integracja agentów
  zbudowana na bazie tego pakietu
- [Omnitron / CLI bazy wiedzy](../omnitron/cli.md#knowledge-base-mcp) —
  polecenia `omnitron kb ...`
- [common](./common.md) — prymitywy narzędziowe używane wewnętrznie przez kb
