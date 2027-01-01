---
sidebar_position: 6
id: "ko/utilities/kb"
slug: "/ko/docs/utilities/kb"
title: "지식 베이스 (kb)"
description: "지식 베이스 프레임워크 — 코드 인텔리전스 및 시맨틱 검색."
locale: "ko"
canonicalId: "utilities/kb"
canonicalSha256: "0312be93dffa262a"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript 코드베이스에서 구조화된 인텔리전스를 추출, 인덱싱 및
쿼리하기 위한 지식 베이스 프레임워크입니다. Omnitron의 MCP 서버(`omnitron kb mcp`)를
구동하여 에이전트가 스택의 나머지 부분에서 사용하는 것과 동일한 프리미티브를
사용해 코드베이스를 추론할 수 있도록 합니다.

`packages/kb/src/` 기준으로 검증되었습니다.

## 주요 기능 {#what-it-does}

- TypeScript 패키지에서 구조화된 지식(심볼, 모듈, 패턴,
  주의사항(gotcha), 문서)을 **추출**합니다.
- 추출한 내용을 하이브리드 전문(full-text) + 시맨틱 스토어에
  **인덱싱**합니다.
- 자연어 질문과 정밀한 심볼/패턴 조회로
  **쿼리**합니다.

디스크의 `.ts` 파일부터 "X를 수행하는 표준 방식 찾기" 답변까지
엔드투엔드로 밀리초 단위로 처리합니다.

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
| **심볼 (Symbol)** | 클래스, 인터페이스, 타입, 함수, 열거형 | `TitanError`, `IUserService`, `cuid()` |
| **모듈 (Module)** | 패키지 또는 기능 모듈 | `titan-auth`, `omnitron/orchestrator` |
| **패턴 (Pattern)** | 표준 개발 레시피 | "service-rpc-module", "preset-infrastructure" |
| **주의사항 (Gotcha)** | 알려진 함정 + 주요 경고 | "Don't await inside @PostConstruct" |
| **명세 (Spec)** | 명세 문서 | "Payments engine spec v0.2" |
| **문서 (Doc)** | 장문 마크다운 문서 | README, CONTRIBUTING, 설계 문서 |

각 엔트리는 id, type, name, summary, body, related(상호 참조),
source-location(파일 + 줄 번호)을 포함합니다.

## 패키지별 설정 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

각 패키지는 `kb/kb.config.ts` 파일을 통해 자체 추출 규칙을
제공합니다:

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

`defineKnowledge`는 합리적인 기본값(`symbols: true`, 표준 데코레이터 세트,
`entryPoints: ['src/index.ts']`, `specs: './specs'`)을 채워 넣습니다.
(`relationships`는 설정 타입에는 존재하지만 `v0.4.46`에서는 디스커버리나
인덱싱 시 읽지 않습니다.) 디스커버리는 워크스페이스 전체에서 모든
`kb/kb.config.ts` 파일을 탐색하며, 인덱서는 그 결과를 중앙 스토어에 병합합니다.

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

*(참고: CLI 옵션 파싱에서 `--watch`를 허용하고 타입에 `IKbModuleConfig.watchMode`가
존재하지만, `v0.4.46`에서는 감시 모드가 구현되어 있지 않습니다. `omnitron kb index`는
단일 재인덱싱을 실행한 후 종료됩니다.)*

→ [Omnitron MCP 페이지](../omnitron/mcp.md)에서 에이전트 통합에 대한
전체 내용을 다룹니다.

## 프로그래매틱 API {#programmatic-api}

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

`KnowledgeBaseConfig`는 `builtinSpecs`와 `usePrebuilt`도 허용합니다.
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode`, `IKbModuleConfig.additionalSpecs`는 타입에
선언되어 있지만 `v0.4.46`에서는 `NOT IMPLEMENTED`로 표시되어 있습니다.
루트 내보내기에는 `SpecsManager`와 `SpecsParser`도 포함됩니다.

반환 형태는 MCP 도구 응답과 동일합니다. 자세한 내용은
[Omnitron MCP](../omnitron/mcp.md#kb-tools)를 참고하세요.

## 스토어 백엔드 {#store-backends}

| 백엔드 | 사용 시점 | 비고 |
| ------- | ---- | ----- |
| **SurrealKV** (기본값) | 로컬 단일 사용자 | 파일 기반; 재시작 후에도 유지됨 |
| **SurrealDB** (원격) | 팀 공유 인덱스 | 실행 중인 SurrealDB 인스턴스 필요 |
| **인메모리(In-memory)** | CI / 테스트 | 휘발성 |

스토어 인터페이스(`IKbStore`)는 플러그인 형태로 교체 가능하며,
유형별 upsert 메서드와 하이브리드 `query`를 제공합니다:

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

(`@omnitron-dev/kb/surreal`에서 제공하는) `SurrealKbStore`가 기본으로
제공되는 유일한 구현체입니다(`surrealdb`는 선택적 피어 의존성이므로
`SurrealKbStore`를 사용할 때 설치해야 합니다). 원하는 백킹 스토어에
kb를 연결하려면 `IKbStore`를 구현하세요. 또한 `@omnitron-dev/kb/surreal`은
SurrealDB 스키마를 직접 초기화하거나 검사할 때 사용할 수 있도록
`KB_SCHEMA`와 `getVectorIndexSchema(dimensions)`도 내보냅니다.

## Titan DI 통합 및 서브패스 내보내기 {#titan-di-and-subpaths}

Titan에서 실행되는 애플리케이션은 `@omnitron-dev/kb/titan` 토큰(`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`)을 통해 `KnowledgeBase` 또는
`KnowledgeBaseService` 인스턴스를 등록할 수 있습니다:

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

:::note{title="`v0.4.46`에서의 `KnowledgeBaseModule.forRoot` 호환성"}
`@omnitron-dev/kb/titan`은 `KnowledgeBaseModule.forRoot(...)`도 내보내지만,
이는 Nexus 튜플 프로바이더를 갖춘 클래스 모듈이 아니라 문자열 `module` 이름과
NestJS 스타일의 `{ provide, useValue }` 프로바이더 객체를 반환합니다. Titan의
`ModuleRegistry`는 클래스 생성자와 Nexus 프로바이더 튜플을 요구하므로,
위 예시처럼 `[TOKEN, { useValue }]`를 사용하여 `KnowledgeBase` / `SurrealKbStore`를
직접 등록하세요.
:::

이 패키지는 `kb-extract` CLI 바이너리도 함께 제공하며, 패키지 루트에서
`KnowledgeBase`와 함께 `Indexer`, `SpecsManager`, `SpecsParser`를
내보냅니다.

저수준 추출 및 명세 도구는 전용 서브패스를 통해 노출됩니다:

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 및 패키지 매니페스트 탐색 헬퍼 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 하이브리드 검색 {#hybrid-search}

엔트리당 두 가지 인덱스가 생성됩니다:

| 인덱스 | 드라이버 | 사용 사례 |
| ----- | ------ | -------- |
| **BM25 전문(full-text) 검색** | SurrealKV 네이티브 | 정확한 / 부분 이름 일치, 키워드 쿼리 |
| **시맨틱 임베딩(Semantic embeddings)** | 선택 사항 (설정된 모델에 따라 다름) | 개방형 질문, 의역된 질의 |

기본 쿼리는 두 인덱스를 모두 실행하여 순위를 결합합니다. 순수 키워드
쿼리는 임베딩 없이도 동작하며, 시맨틱 인식 쿼리를 사용하려면 임베딩
모델을 연결해야 합니다.

### 임베딩 모델 설정 {#embedding-model-setup}

`KnowledgeBase`는 기본적으로 `NullEmbeddingProvider`(시맨틱 벡터 없음)를
사용합니다. 시맨틱 검색을 활성화하려면 실제 프로바이더를 전달하세요.
임베딩 프로바이더는 `@omnitron-dev/kb/embeddings` 서브패스에 있습니다:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

기본 제공 프로바이더는 `NullEmbeddingProvider`(기본값, 패키지 루트에서도
내보냄), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`,
`VoyageEmbeddingProvider`입니다. 실제 프로바이더가 없으면 시맨틱 검색은
동작하지 않지만(no-op), 전문 검색은 여전히 정상 작동합니다.

## 디스커버리 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase`는 `reindex()` 실행 중 이를 내부적으로 수행합니다.
생성자는 내장된 횡단 관심사(cross-cutting) 명세 경로를 받으며,
`discover(workspaceRoot)` 메서드는 사용자가 일일이 나열하지 않아도
워크스페이스 내 모든 `kb/kb.config.ts` 파일을 찾아냅니다.

## 직접 사용해야 하는 경우 {#when-youd-use-this-directly}

- 표준 kb 기반 위에 프로젝트별 도구를 갖춘
  **커스텀 MCP 서버 구축**
- KB 엔트리로부터 프로그래밍 방식으로 **문서 생성**
- **내부 검색 UI** — kb 쿼리를 검색창에 연결
- **아키텍처 보고서** — "titan-auth에 의존하는 항목"을 쿼리하여
  의존성 그래프 생성

대부분의 사용자에게는 `omnitron kb mcp` CLI만으로 충분합니다.

## 성능 {#performance}

| 작업 | 소요 시간 |
| -- | ---- |
| 1,000개 소스 파일 인덱싱 (전체) | ~10–30초 |
| 변경된 1개 파일 증분 재인덱싱 | ~50–200 ms |
| 전문(full-text) 쿼리 | 10 ms 미만 |
| 시맨틱 쿼리 (임베딩 포함) | 콜드 스타트 ~50–200 ms, 웜 상태 50 ms 미만 |
| MCP 서버 부팅 (콜드) | ~1–3초 |
| MCP 도구 호출 (웜) | ~10–50 ms |

임베딩 모델이 주된 비용을 차지하며, 나머지 작업은 거의 비용이 들지 않습니다.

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

이 스토어는 사람과 에이전트의 쿼리를 모두 처리하는 동일한 아티팩트이므로
별도의 "에이전트 API"가 필요하지 않습니다.

## 관련 문서 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 이 패키지 위에 구축된
  에이전트 통합
- [Omnitron / CLI 지식 베이스](../omnitron/cli.md#knowledge-base-mcp) —
  `omnitron kb ...` 명령어
- [common](./common.md) — kb가 내부적으로 사용하는 유틸리티 프리미티브
