---
sidebar_position: 6
id: "pl/utilities/kb"
slug: "/pl/docs/utilities/kb"
title: "Baza wiedzy (kb)"
description: "Framework bazy wiedzy — analiza kodu i wyszukiwanie semantyczne."
locale: "pl"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Framework bazy wiedzy do wyodrębniania, indeksowania i
odpytywania ustrukturyzowanej wiedzy z baz kodu TypeScript.
Zasila serwer MCP w Omnitron (`omnitron kb mcp`), dzięki czemu agenci mogą
wnioskować o kodzie, korzystając z tych samych prymitywów co reszta
stosu.

Zweryfikowano względem `packages/kb/src/`.

## Do czego służy {#what-it-does}

- **Wyodrębnia** ustrukturyzowaną wiedzę (symbole, moduły, wzorce,
  pułapki, dokumentację) z pakietów TypeScript.
- **Indeksuje** wyodrębnione dane w hybrydowym magazynie pełnotekstowym + semantycznym.
- **Odpytuje** za pomocą pytań w języku naturalnym oraz precyzyjnych
  wyszukiwań symboli i wzorców.

Od początku do końca: od plików `.ts` na dysku po odpowiedzi typu „znajdź kanoniczny sposób
na zrobienie X” w ciągu milisekund.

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
| **Moduł** | Pakiet lub moduł funkcyjny | `titan-auth`, `omnitron/orchestrator` |
| **Wzorzec** | Kanoniczny przepis programistyczny | „service-rpc-module”, „preset-infrastructure” |
| **Pułapka** | Znany problem i krytyczne ostrzeżenie | „Nie używaj await wewnątrz @PostConstruct” |
| **Specyfikacja** | Dokument specyfikacji | „Specyfikacja silnika płatności v0.2” |
| **Dokument** | Dłuższy dokument Markdown | README, CONTRIBUTING, dokumenty projektowe |

Każdy wpis zawiera: `id`, `type`, `name`, `summary`, `body`, `related` (odniesienia
krzyżowe) oraz `source-location` (plik + numer linii).

## Konfiguracja dla poszczególnych pakietów — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Każdy pakiet dostarcza własne reguły ekstrakcji w pliku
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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` uzupełnia rozsądne wartości domyślne (`symbols: true`,
standardowy zestaw dekoratorów, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Mechanizm wykrywania przeszukuje przestrzeń roboczą w poszukiwaniu każdego
pliku `kb/kb.config.ts`, a indekser scala wyniki w
centralnym magazynie.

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

→ [Strona Omnitron MCP](../omnitron/mcp.md) szczegółowo omawia integrację
z agentami.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Kształty zwracanych danych odpowiadają odpowiedziom narzędzi MCP — zobacz
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Backendy magazynu {#store-backends}

| Backend | Kiedy używać | Uwagi |
| ------- | ------------ | ----- |
| **SurrealKV** (domyślny) | Lokalnie, jeden użytkownik | Oparty na plikach; zachowuje stan po restarcie |
| **SurrealDB** (zdalny) | Współdzielony indeks zespołowy | Wymaga uruchomionej instancji SurrealDB |
| **In-memory** | CI / testy | Nietrwały |

Interfejs magazynu (`IKbStore`) jest wymienny — udostępnia metody upsert
specyficzne dla typów oraz hybrydową metodę `query`:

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

`SurrealKbStore` (z `@omnitron-dev/kb/surreal`) to jedyna
dostarczana implementacja (`surrealdb` jest opcjonalną zależnością równorzędną — zainstaluj ją,
gdy używasz `SurrealKbStore`); zaimplementuj `IKbStore`, aby podłączyć kb do dowolnego
preferowanego magazynu danych. `@omnitron-dev/kb/surreal` eksportuje także `KB_SCHEMA`
oraz `getVectorIndexSchema(dimensions)` do bezpośredniego inicjowania lub inspekcji
schematu SurrealDB.

## Integracja z Titan DI i eksporty podścieżek {#titan-di-and-subpaths}

Aplikacje działające na Titan mogą rejestrować bazę wiedzy bezpośrednio przez
`@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` rejestruje `KB_CONFIG`, `KB_STORE` (oparty na
`SurrealKbStore`) oraz `KB_SERVICE` (`KnowledgeBaseService`) jako singletony.
Pakiet dostarcza również plik binarny CLI `kb-extract` i eksportuje `Indexer` z
głównego punktu wejścia pakietu obok `KnowledgeBase`.

Narzędzia niższego poziomu do ekstrakcji i obsługi specyfikacji są udostępnione w dedykowanych
podścieżkach:

| Punkt wejścia | Kluczowe eksporty |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` oraz helpery wykrywania manifestów pakietów |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Wyszukiwanie hybrydowe {#hybrid-search}

Dwa indeksy na każdy wpis:

| Indeks | Sterownik | Zastosowanie |
| ------ | --------- | ------------ |
| **Pełnotekstowy BM25** | Natywny SurrealKV | Dokładne / częściowe dopasowania nazw; zapytania słowami kluczowymi |
| **Embeddingi semantyczne** | Opcjonalny (zależy od skonfigurowanego modelu) | Pytania otwarte, parafrazy |

Domyślne zapytanie uruchamia oba indeksy i łączy ich rankingi. Zapytania oparte wyłącznie na słowach kluczowych
działają bez embeddingów; zapytania semantyczne wymagają
podpiętego modelu embeddingów.

### Konfiguracja modelu embeddingów {#embedding-model-setup}

`KnowledgeBase` domyślnie używa `NullEmbeddingProvider` (brak wektorów
semantycznych). Aby włączyć wyszukiwanie semantyczne, przekaż rzeczywistego dostawcę —
dostawcy embeddingów znajdują się w podścieżce `@omnitron-dev/kb/embeddings`:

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
`OpenAIEmbeddingProvider` oraz `VoyageEmbeddingProvider`. Bez
rzeczywistego dostawcy wyszukiwanie semantyczne nie wykonuje żadnej operacji — wyszukiwanie pełnotekstowe nadal działa.

## Wykrywanie konfiguracji {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` uruchamia to wewnętrznie podczas `reindex()`.
Konstruktor przyjmuje ścieżkę do wbudowanych specyfikacji przekrojowych; metoda
`discover(workspaceRoot)` znajduje każdy plik `kb/kb.config.ts` w
przestrzeni roboczej bez konieczności ich ręcznego wymieniania.

## Kiedy warto używać bezpośrednio {#when-youd-use-this-directly}

- **Budowanie niestandardowego serwera MCP** z narzędziami specyficznymi dla projektu
  opartymi na standardowej bazie kb.
- **Programowe generowanie dokumentacji** na podstawie wpisów KB.
- **Wewnętrzny interfejs wyszukiwania** — podpięcie zapytań kb do pola wyszukiwania.
- **Raporty architektoniczne** — odpytanie „co zależy od titan-auth”
  w celu wygenerowania grafów zależności.

Dla większości użytkowników wystarczy CLI `omnitron kb mcp`.

## Wydajność {#performance}

| Operacja | Czas |
| -------- | ---- |
| Indeksowanie 1 000 plików źródłowych (pełne) | ~10–30 s |
| Przyrostowe przeindeksowanie 1 zmienionego pliku | ~50–200 ms |
| Zapytanie pełnotekstowe | poniżej 10 ms |
| Zapytanie semantyczne (z embeddingami) | ~50–200 ms na zimno; poniżej 50 ms na ciepło |
| Uruchomienie serwera MCP (na zimno) | ~1–3 s |
| Wywołanie narzędzia MCP (na ciepło) | ~10–50 ms |

Koszt modelu embeddingów jest dominujący; reszta jest niemal pomijalna.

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

## Zobacz także {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — integracja agentów
  zbudowana na bazie tego pakietu
- [Omnitron / Baza wiedzy CLI](../omnitron/cli.md#knowledge-base-mcp) —
  polecenia `omnitron kb ...`
- [common](./common.md) — prymitywy narzędziowe wykorzystywane wewnętrznie przez kb
