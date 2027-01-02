---
sidebar_position: 6
id: "ko/utilities/kb"
slug: "/ko/docs/utilities/kb"
title: "지식 베이스 (kb)"
description: "지식 베이스 프레임워크 — 코드 인텔리전스 및 시맨틱 검색"
locale: "ko"
canonicalId: "utilities/kb"
canonicalSha256: "8d7d19d59cb7d934"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript 코드베이스에서 구조화된 인텔리전스를 추출, 인덱싱 및 조회하는 지식 베이스 프레임워크입니다. Omnitron의 MCP 서버(`omnitron kb mcp`)를 구동하여, 에이전트가 스택의 나머지 부분과 동일한 기본 요소를 사용해 코드베이스를 추론할 수 있도록 합니다.

`packages/kb/src/` 기준으로 검증되었습니다.

## 주요 기능 {#what-it-does}

- TypeScript 패키지에서 구조화된 지식(심볼, 모듈, 패턴, 주의사항, 문서)을 **추출**합니다.
- 추출된 결과를 하이브리드 전문(full-text) + 시맨틱 스토어에 **인덱싱**합니다.
- 자연어 질문 및 정밀한 심볼/패턴 조회로 **질의**합니다.

디스크의 `.ts` 파일에서 "X를 수행하는 표준 방법 찾기"에 대한 답변까지 밀리초 단위로 엔드투엔드 처리됩니다.

## 아키텍처 {#architecture}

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

## 엔트리 유형 {#entry-types}

| 유형 | 설명 | 예시 |
| ---- | ---- | ------- |
| **Symbol (심볼)** | 클래스, 인터페이스, 타입, 함수, 열거형(enum) | `TitanError`, `IUserService`, `cuid()` |
| **Module (모듈)** | 패키지 또는 기능 모듈 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern (패턴)** | 표준 개발 레시피 | "service-rpc-module", "preset-infrastructure" |
| **Gotcha (주의사항)** | 알려진 함정 및 주요 경고 | "Don't await inside @PostConstruct" |
| **Spec (명세)** | 명세(Specification) 문서 | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | 검색/임베딩용 소스 코드 청크 | 추출된 파일/섹션 스니펫 |

조회 가능한 `IKnowledgeEntry` 레코드는 `id`, `kind`(`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags`, `tokens`를 포함합니다(`filePath`와 `line`은 `ISymbolDoc`에 저장됩니다).

## 패키지별 설정 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

각 패키지는 `kb/kb.config.ts` 파일을 통해 자체 추출 규칙을 제공합니다.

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

`defineKnowledge`는 합리적인 기본값(`symbols: true`, 표준 데코레이터 세트, `entryPoints: ['src/index.ts']`, `specs: './specs'`)을 채워 넣습니다. (`relationships`는 설정 타입에 정의되어 있지만 `v0.4.51`에서는 탐색이나 인덱싱 과정에서 읽히지 않습니다.) 탐색기(Discovery)는 워크스페이스 전체를 순회하며 모든 `kb/kb.config.ts`를 찾고, 인덱서는 그 결과를 중앙 스토어에 병합합니다.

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

*(참고: CLI 옵션 파싱에서 `--watch`를 허용하고 타입에 `IKbModuleConfig.watchMode`가 존재하지만, `v0.4.51`에서는 감시 모드가 구현되어 있지 않습니다. `omnitron kb index`는 단일 재인덱싱을 실행한 후 종료됩니다.)*

→ [Omnitron MCP 페이지](../omnitron/mcp.md)에서 에이전트 통합에 대한 전체 내용을 확인할 수 있습니다.

## 프로그래밍 API {#programmatic-api}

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

`KnowledgeBaseConfig`는 `builtinSpecs` 및 `usePrebuilt`도 허용합니다. `IQueryOptions.includeScores`, `IQueryResult.scores`, `IKbModuleConfig.watchMode`, `IKbModuleConfig.additionalSpecs`는 타입에 선언되어 있으나 `v0.4.51`에서는 `NOT IMPLEMENTED`로 표시되어 있습니다. 루트 내보내기에는 `SpecsManager`와 `SpecsParser`도 포함됩니다.

반환 형태는 MCP 도구 응답과 동일합니다. 자세한 내용은 [Omnitron MCP](../omnitron/mcp.md#kb-tools)를 참조하세요.

## 스토어 백엔드 {#store-backends}

| 백엔드 | 사용 시점 | 비고 |
| ------- | ---- | ----- |
| **SurrealKV** (기본값) | 로컬 단일 사용자 | 파일 기반; 재시작 후에도 데이터 유지 |
| **SurrealDB** (원격) | 공유 팀 인덱스 | 실행 중인 SurrealDB 인스턴스 필요 |
| **In-memory** | CI / 테스트 | 휘발성 |

스토어 인터페이스(`IKbStore`)는 교체 가능한 구조이며, 타입별 upsert 메서드와 하이브리드 `query`를 제공합니다.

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

기본으로 제공되는 유일한 구현체는 `@omnitron-dev/kb/surreal`의 `SurrealKbStore`입니다(`surrealdb`는 선택적 피어 의존성이므로 `SurrealKbStore`를 사용할 때 설치해야 합니다). 원하는 백킹 스토어에 kb를 연결하려면 `IKbStore`를 구현하세요. `@omnitron-dev/kb/surreal`은 SurrealDB 스키마를 직접 초기화하거나 검사할 때 사용할 수 있는 `KB_SCHEMA` 및 `getVectorIndexSchema(dimensions)`도 내보냅니다.

## Titan DI 통합 및 하위 경로 내보내기 {#titan-di-and-subpaths}

Titan에서 실행되는 애플리케이션은 `@omnitron-dev/kb/titan` 토큰(`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`)을 통해 `KnowledgeBase` 또는 `KnowledgeBaseService` 인스턴스를 등록할 수 있습니다.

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

:::note{title="`v0.4.51`에서의 `KnowledgeBaseModule.forRoot` 호환성"}
`@omnitron-dev/kb/titan`은 `KnowledgeBaseModule.forRoot(...)`도 내보내지만, 이는 클래스 생성자 대신 `module: 'KnowledgeBaseModule'`(문자열)을 설정합니다. Titan의 `ModuleRegistry`는 `DynamicModule.module`에 클래스 생성자를 요구하므로(단, Nexus는 `{ provide, useValue }` 프로바이더 객체를 지원함), 위와 같이 `[TOKEN, { useValue }]`를 사용해 `KnowledgeBase` / `SurrealKbStore`를 직접 등록하세요.
:::

이 패키지는 `kb-extract` CLI 바이너리도 함께 제공하며, 패키지 루트에서 `KnowledgeBase`와 함께 `Indexer`, `SpecsManager`, `SpecsParser`를 내보냅니다.

저수준 추출 및 명세 도구는 전용 하위 경로를 통해 제공됩니다.

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 및 패키지 매니페스트 탐색 헬퍼 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 하이브리드 검색 {#hybrid-search}

`SurrealKbStore.query()`에는 두 가지 검색 경로가 있습니다.

| 검색 경로 | 드라이버 | 사용 사례 |
| ----------- | ------ | -------- |
| **부분 문자열 필터** | `spec`, `symbol`, `gotcha`, `pattern`에 대한 `string::contains` | 대소문자를 구분하지 않는 키워드 및 정확/부분 심볼 일치 검색 |
| **시맨틱 임베딩** | `spec`에 대한 선택적 HNSW 코사인 KNN(`SurrealKbStore`에 `embeddingDimension` 필요) | 개방형 질문, 의역된 질의 |

기본적으로 `query()`는 `spec`, `symbol`, `gotcha`, `pattern`(`chunk` 제외) 전반에 걸쳐 대소문자를 구분하지 않는 부분 문자열 매칭을 실행한 다음, 선택적으로 결합 점수 재순위 지정(re-ranking) 없이 `spec`에서 중복 제거된 HNSW 코사인 유사도 일치 항목을 추가합니다(`v0.4.51`에는 BM25 전문 인덱스가 없습니다). 순수 키워드 질의는 임베딩 없이도 작동하며, 시맨틱 매칭에는 임베딩 프로바이더와 `SurrealKbStore`의 일치하는 `embeddingDimension` 설정이 모두 필요합니다.

### 임베딩 모델 설정 {#embedding-model-setup}

`KnowledgeBase`는 기본적으로 `NullEmbeddingProvider`(시맨틱 벡터 없음)를 사용합니다. 시맨틱 검색을 활성화하려면 `@omnitron-dev/kb/embeddings`의 실제 프로바이더를 전달**하고** `SurrealKbStore`에 `embeddingDimension`을 설정하여 `store.initialize()`가 HNSW 벡터 인덱스를 생성하도록 하세요.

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

기본 제공 프로바이더로는 `NullEmbeddingProvider`(기본값이며 패키지 루트에서도 내보냄), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider`가 있습니다. 실제 프로바이더가 없으면 시맨틱 검색은 아무 동작도 하지 않지만, 전문 검색은 계속 작동합니다.

## 탐색 (Discovery) {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase`는 `reindex()` 실행 중 내부적으로 이를 수행합니다. 생성자는 내장된 횡단(cross-cutting) 명세 경로를 인수로 받으며, `discover(workspaceRoot)` 메서드는 사용자가 수동으로 나열하지 않아도 워크스페이스 내의 모든 `kb/kb.config.ts`를 자동으로 찾아냅니다.

## 직접 사용하는 경우 {#when-youd-use-this-directly}

- 표준 kb 베이스 위에 프로젝트별 도구를 추가하여 **커스텀 MCP 서버 구축**
- KB 엔트리에서 프로그래밍 방식으로 **문서 생성**
- **내부 검색 UI** — kb 질의를 검색창에 연결
- **아키텍처 보고서** — "what depends on titan-auth" 등을 질의하여 의존성 그래프 생성

대부분의 사용자에게는 `omnitron kb mcp` CLI만으로 충분합니다.

## 성능 {#performance}

| 작업 | 소요 시간 |
| -- | ---- |
| 1,000개 소스 파일 인덱싱(전체) | ~10–30초 |
| 변경된 1개 파일의 증분 재인덱싱 | ~50–200 ms |
| 전문(Full-text) 질의 | 10 ms 미만 |
| 시맨틱 질의(임베딩 포함) | 콜드 상태 ~50–200 ms; 웜 상태 50 ms 미만 |
| MCP 서버 부팅(콜드) | ~1–3초 |
| MCP 도구 호출(웜) | ~10–50 ms |

임베딩 모델이 주된 비용을 차지하며, 나머지는 거의 비용이 들지 않습니다.

## 스택 내 위치 {#where-it-sits-in-the-stack}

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

이 스토어는 사람과 에이전트의 질의를 모두 처리하는 동일한 아티팩트이며, 별도의 "에이전트 전용 API"는 없습니다.

## 참고 문서 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 이 패키지를 기반으로 구축된 에이전트 통합
- [Omnitron / CLI 지식 베이스](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 명령어
- [common](./common.md) — kb가 내부적으로 사용하는 유틸리티 기본 요소
