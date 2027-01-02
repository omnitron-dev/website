---
sidebar_position: 6
id: "pl/utilities/kb"
slug: "/pl/docs/utilities/kb"
title: "Baza wiedzy (kb)"
description: "Framework bazy wiedzy — analiza kodu i wyszukiwanie semantyczne."
locale: "pl"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Framework bazy wiedzy do wyodrębniania, indeksowania i
odpytywania ustrukturyzowanej wiedzy z baz kodu TypeScript.
Zasila serwer MCP narzędzia Omnitron (`omnitron kb mcp`), dzięki czemu agenci mogą
wnioskować o bazie kodu za pomocą tych samych prymitywów, których używa reszta
stosu.

Zweryfikowano względem `packages/kb/src/`.

## Do czego służy {#what-it-does}

- **Wyodrębnia** ustrukturyzowaną wiedzę (symbole, moduły, wzorce,
  pułapki, dokumentację) z pakietów TypeScript.
- **Indeksuje** wyodrębnione dane w hybrydowym magazynie pełnotekstowym i
  semantycznym.
- **Obsługuje zapytania** w języku naturalnym oraz precyzyjne
  wyszukiwanie symboli i wzorców.

Kompleksowo: od plików `.ts` na dysku do odpowiedzi na pytania w rodzaju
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

| Typ | Opis | Przykład |
| --- | ---- | -------- |
| **Symbol** | Klasa, interfejs, typ, funkcja, enum | `TitanError`, `IUserService`, `cuid()` |
| **Moduł** | Pakiet lub moduł funkcjonalny | `titan-auth`, `omnitron/orchestrator` |
| **Wzorzec** | Kanoniczny przepis programistyczny | "service-rpc-module", "preset-infrastructure" |
| **Pułapka** | Znany problem + krytyczne ostrzeżenie | "Nie używaj await wewnątrz @PostConstruct" |
| **Specyfikacja** | Dokument specyfikacji | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | Fragment kodu źródłowego do wyszukiwania / embeddingów | Wyodrębniony wycinek pliku lub sekcji |

Odpytywalne rekordy `IKnowledgeEntry` zawierają pola: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` oraz `tokens` (`filePath` i `line` są przechowywane w `ISymbolDoc`).

## Konfiguracja dla poszczególnych pakietów — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Każdy pakiet udostępnia własne reguły ekstrakcji w pliku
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

Funkcja `defineKnowledge` uzupełnia rozsądne wartości domyślne (`symbols: true`,
standardowy zestaw dekoratorów, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (Pole `relationships` występuje w typie konfiguracji, ale w wersji `v0.4.48` nie jest
odczytywane podczas wykrywania ani indeksowania.) Mechanizm wykrywania przeszukuje obszar roboczy w poszukiwaniu
każdego pliku `kb/kb.config.ts`, a indekser scala wyniki w centralnym
magazynie.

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

*(Uwaga: flaga `--watch` jest akceptowana przez parser opcji CLI, a pole `IKbModuleConfig.watchMode`
istnieje w typie, jednak tryb obserwacji nie jest zaimplementowany w wersji `v0.4.48` — `omnitron kb index`
wykonuje pojedyncze ponowne indeksowanie i kończy działanie.)*

→ [Strona Omnitron MCP](../omnitron/mcp.md) opisuje integrację z agentami
w pełnym zakresie.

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
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` akceptuje również pola `builtinSpecs` oraz `usePrebuilt`. Należy pamiętać, że
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` oraz `IKbModuleConfig.additionalSpecs` są zadeklarowane
w typach, ale oznaczone jako `NOT IMPLEMENTED` w wersji `v0.4.48`. Eksporty główne
zawierają także `SpecsManager` i `SpecsParser`.

Kształty zwracanych danych odpowiadają odpowiedziom narzędzi MCP — zobacz
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backendy magazynu danych {#store-backends}

| Backend | Kiedy używać | Uwagi |
| ------- | ------------ | ----- |
| **SurrealKV** (domyślny) | Lokalnie, jeden użytkownik | Oparty na plikach; zachowuje stan po restarcie |
| **SurrealDB** (zdalny) | Współdzielony indeks zespołu | Wymaga działającej instancji SurrealDB |
| **In-memory** | CI / testy | Nietrwały |

Interfejs magazynu (`IKbStore`) jest wymienny — udostępnia metody upsert specyficzne dla typów
oraz hybrydową metodę `query`:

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

`SurrealKbStore` (z `@omnitron-dev/kb/surreal`) jest jedyną
dostarczaną implementacją (`surrealdb` jest opcjonalną zależnością peer — zainstaluj ją,
gdy używasz `SurrealKbStore`); zaimplementuj `IKbStore`, aby skierować kb do dowolnego
preferowanego magazynu. `@omnitron-dev/kb/surreal` eksportuje także `KB_SCHEMA`
oraz `getVectorIndexSchema(dimensions)` do bezpośredniego inicjalizowania lub inspekcji schematu
SurrealDB.

## Integracja z Titan DI i eksporty podścieżek {#titan-di-and-subpaths}

Aplikacje działające na Titan mogą rejestrować instancję `KnowledgeBase` lub
`KnowledgeBaseService` za pomocą tokenów `@omnitron-dev/kb/titan` (`KB_CONFIG`,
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
`@omnitron-dev/kb/titan` eksportuje także `KnowledgeBaseModule.forRoot(...)`, które
ustawia `module: 'KnowledgeBaseModule'` (ciąg znaków) zamiast konstruktora klasy.
`ModuleRegistry` w Titan wymaga konstruktora klasy w `DynamicModule.module`
(choć Nexus obsługuje obiekty providerów `{ provide, useValue }`), dlatego rejestruj
`KnowledgeBase` / `SurrealKbStore` bezpośrednio za pomocą `[TOKEN, { useValue }]`, jak
pokazano powyżej.
:::

Pakiet dostarcza również plik binarny CLI `kb-extract` oraz eksportuje `Indexer`,
`SpecsManager` i `SpecsParser` z poziomu głównego pakietu obok
`KnowledgeBase`.

Narzędzia niższego poziomu do ekstrakcji i obsługi specyfikacji są udostępniane na dedykowanych
podścieżkach:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` oraz funkcje pomocnicze do wykrywania manifestów pakietów |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Wyszukiwanie hybrydowe {#hybrid-search}

Dwie ścieżki wyszukiwania w `SurrealKbStore.query()`:

| Ścieżka wyszukiwania | Sterownik | Przypadek użycia |
| -------------------- | --------- | ---------------- |
| **Filtr podciągów** | `string::contains` na `spec`, `symbol`, `gotcha`, `pattern` | Wyszukiwanie słów kluczowych bez rozróżniania wielkości liter oraz dokładne/częściowe dopasowania symboli |
| **Embeddingi semantyczne** | Opcjonalne cosinusowe KNN z HNSW na `spec` (wymaga `embeddingDimension` w `SurrealKbStore`) | Pytania otwarte, parafrazy |

Domyślnie `query()` wykonuje dopasowanie podciągów bez rozróżniania wielkości liter w kolekcjach `spec`,
`symbol`, `gotcha` oraz `pattern` (nie w `chunk`), a następnie opcjonalnie dołącza
zdeduplikowane dopasowania cosinusowego podobieństwa HNSW z `spec` bez ponownego szeregowania połączonych wyników
(brak indeksu pełnotekstowego BM25 w wersji `v0.4.48`). Zapytania czysto kluczowe działają
bez embeddingów; dopasowania semantyczne wymagają zarówno dostawcy embeddingów, jak i
pasującej wartości `embeddingDimension` w `SurrealKbStore`.

### Konfiguracja modelu embeddingów {#embedding-model-setup}

`KnowledgeBase` domyślnie używa `NullEmbeddingProvider` (brak wektorów
semantycznych). Aby włączyć wyszukiwanie semantyczne, przekaż rzeczywistego dostawcę z
`@omnitron-dev/kb/embeddings` **oraz** ustaw `embeddingDimension` w
`SurrealKbStore`, tak aby `store.initialize()` utworzyło indeks wektorowy HNSW:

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

Dostarczani dostawcy: `NullEmbeddingProvider` (domyślny, eksportowany również
z poziomu głównego pakietu), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` oraz `VoyageEmbeddingProvider`. Bez
rzeczywistego dostawcy wyszukiwanie semantyczne nie wykonuje żadnych operacji — wyszukiwanie pełnotekstowe nadal działa.

## Wykrywanie pakietów {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` uruchamia ten mechanizm wewnętrznie podczas `reindex()`.
Konstruktor przyjmuje ścieżkę do wbudowanych specyfikacji przekrojowych; metoda
`discover(workspaceRoot)` odnajduje każdy plik `kb/kb.config.ts` w
obszarze roboczym bez konieczności ręcznego ich wymieniania.

## Kiedy warto użyć tego bezpośrednio {#when-youd-use-this-directly}

- **Budowanie niestandardowego serwera MCP** z narzędziami specyficznymi dla projektu
  opartymi na standardowej bazie kb.
- **Programowe generowanie dokumentacji** na podstawie wpisów KB.
- **Wewnętrzny interfejs wyszukiwania** — podłączenie zapytań kb do pola wyszukiwania.
- **Raporty architektoniczne** — zapytania typu „co zależy od titan-auth”
  w celu generowania grafów zależności.

Dla większości użytkowników wystarczające jest CLI `omnitron kb mcp`.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Pełne indeksowanie 1 000 plików źródłowych | ~10–30 s |
| Przyrostowe ponowne indeksowanie 1 zmienionego pliku | ~50–200 ms |
| Zapytanie pełnotekstowe | poniżej 10 ms |
| Zapytanie semantyczne (z embeddingami) | ~50–200 ms (zimne); poniżej 50 ms (ciepłe) |
| Uruchomienie serwera MCP (zimne) | ~1–3 s |
| Wywołanie narzędzia MCP (ciepłe) | ~10–50 ms |

Dominującym kosztem jest model embeddingów; pozostałe operacje są niemal bezkosztowe.

## Miejsce w stosie technologicznym {#where-it-sits-in-the-stack}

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

Magazyn jest tym samym artefaktem obsługującym zarówno zapytania ludzi, jak i agentów
— nie ma osobnego „API dla agentów”.

## Zobacz też {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integracja z agentami
  zbudowana na bazie tego pakietu
- [Omnitron / Baza wiedzy CLI](../omnitron/cli.md#knowledge-base-mcp) —
  polecenia `omnitron kb ...`
- [common](./common.md) — prymitywy narzędziowe używane wewnętrznie przez kb
