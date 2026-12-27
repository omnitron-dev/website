---
sidebar_position: 6
id: "ko/utilities/kb"
slug: "/ko/docs/utilities/kb"
title: "지식 베이스 (kb)"
description: "지식 베이스 프레임워크 — 코드 인텔리전스 및 시맨틱 검색."
locale: "ko"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

TypeScript 코드베이스에서 구조화된 인텔리전스를 추출, 인덱싱, 쿼리하기 위한 지식 베이스 프레임워크입니다. Omnitron의 MCP 서버(`omnitron kb mcp`)를 구동하여 에이전트가 스택의 나머지 부분과 동일한 기본 요소를 사용해 코드베이스를 추론할 수 있도록 합니다.

`packages/kb/src/` 기준으로 검증되었습니다.

## 주요 기능 {#what-it-does}

- TypeScript 패키지에서 구조화된 지식(심볼, 모듈, 패턴, 주의사항, 문서)을 **추출**합니다.
- 추출한 내용을 하이브리드 전문(full-text) + 시맨틱 스토어에 **인덱싱**합니다.
- 자연어 질문과 정밀한 심볼/패턴 조회로 **쿼리**합니다.

디스크의 `.ts` 파일에서 시작해 "X를 구현하는 표준 방법 찾기"에 대한 답변을 밀리초 단위로 제공하는 엔드투엔드 파이프라인입니다.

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
| ---- | ---- | ---- |
| **심볼 (Symbol)** | 클래스, 인터페이스, 타입, 함수, 열거형 | `TitanError`, `IUserService`, `cuid()` |
| **모듈 (Module)** | 패키지 또는 기능 모듈 | `titan-auth`, `omnitron/orchestrator` |
| **패턴 (Pattern)** | 표준 개발 레시피 | "service-rpc-module", "preset-infrastructure" |
| **주의사항 (Gotcha)** | 알려진 함정 및 중요 경고 | "Don't await inside @PostConstruct" |
| **명세 (Spec)** | 명세 문서 | "Payments engine spec v0.2" |
| **문서 (Doc)** | 장문 마크다운 문서 | README, CONTRIBUTING, 설계 문서 |

각 엔트리는 id, type, name, summary, body, related(상호 참조), source-location(파일 + 줄 번호)을 포함합니다.

## 패키지별 설정 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

각 패키지는 `kb/kb.config.ts` 파일을 통해 자체 추출 규칙을 제공합니다:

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

`defineKnowledge`는 합리적인 기본값(`symbols: true`, 표준 데코레이터 세트, `entryPoints: ['src/index.ts']`, `specs: './specs'`)을 자동으로 채워줍니다. 디스커버리 과정은 워크스페이스 내의 모든 `kb/kb.config.ts` 파일을 탐색하며, 인덱서는 결과를 중앙 스토어로 병합합니다.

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

→ 에이전트 통합에 대한 전체 내용은 [Omnitron MCP 페이지](../omnitron/mcp.md)에서 확인할 수 있습니다.

## 프로그래밍 방식 API {#programmatic-api}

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

반환 형태는 MCP 도구 응답과 동일하며, 자세한 내용은 [Omnitron MCP](../omnitron/mcp.md#kb-tools)에서 확인할 수 있습니다.

## 스토어 백엔드 {#store-backends}

| 백엔드 | 사용 시점 | 비고 |
| ------ | -------- | ---- |
| **SurrealKV** (기본값) | 로컬 단일 사용자 | 파일 기반; 재시작 후에도 유지됨 |
| **SurrealDB** (원격) | 팀 공유 인덱스 | 실행 중인 SurrealDB 인스턴스 필요 |
| **인메모리 (In-memory)** | CI / 테스트 | 휘발성 |

스토어 인터페이스(`IKbStore`)는 교체 가능한 구조로, 유형별 upsert 메서드와 하이브리드 `query`를 제공합니다:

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

기본 제공되는 유일한 구현체는 `@omnitron-dev/kb/surreal`의 `SurrealKbStore`입니다. 원하는 백킹 스토어에 kb를 연결하려면 `IKbStore`를 구현하면 됩니다.

## 하이브리드 검색 {#hybrid-search}

엔트리당 두 가지 인덱스가 유지됩니다:

| 인덱스 | 드라이버 | 사용 사례 |
| ------ | -------- | -------- |
| **BM25 전문 (full-text)** | SurrealKV 네이티브 | 정확 일치 / 부분 이름 일치; 키워드 쿼리 |
| **시맨틱 임베딩** | 선택 사항(설정된 모델에 따라 다름) | 개방형 질문, 의역된 표현 검색 |

기본 쿼리는 두 인덱스를 모두 실행하여 순위를 결합합니다. 순수 키워드 쿼리는 임베딩 없이도 동작하며, 시맨틱 인식 쿼리를 사용하려면 임베딩 모델을 연결해야 합니다.

### 임베딩 모델 설정 {#embedding-model-setup}

`KnowledgeBase`는 기본적으로 `NullEmbeddingProvider`(시맨틱 벡터 없음)를 사용합니다. 시맨틱 검색을 활성화하려면 실제 프로바이더를 전달해야 하며, 임베딩 프로바이더는 `@omnitron-dev/kb/embeddings` 하위 경로에 위치합니다:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

기본 제공 프로바이더로는 `NullEmbeddingProvider`(기본값이며 패키지 루트에서도 내보내짐), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider`가 있습니다. 실제 프로바이더가 없으면 시맨틱 검색은 아무 동작도 하지 않으며, 전문 검색은 여전히 정상 작동합니다.

## 디스커버리 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase`는 `reindex()` 실행 중 내부적으로 이 과정을 수행합니다. 생성자는 내장된 횡단 관심사 명세(cross-cutting specs)의 경로를 받으며, `discover(workspaceRoot)` 메서드는 사용자가 직접 나열하지 않아도 워크스페이스 내의 모든 `kb/kb.config.ts` 파일을 찾아냅니다.

## 직접 사용해야 하는 경우 {#when-youd-use-this-directly}

- 표준 kb 기반 위에 프로젝트별 도구를 갖춘 **커스텀 MCP 서버 구축**
- KB 엔트리에서 프로그래밍 방식으로 **문서 생성**
- **내부 검색 UI** — 검색창에 kb 쿼리를 연결
- **아키텍처 보고서** — "titan-auth에 의존하는 항목"을 쿼리하여 의존성 그래프 생성

대부분의 사용자에게는 `omnitron kb mcp` CLI만으로 충분합니다.

## 성능 {#performance}

| 작업 | 소요 시간 |
| ---- | -------- |
| 소스 파일 1,000개 인덱싱(전체) | ~10–30초 |
| 변경된 파일 1개 증분 재인덱싱 | ~50–200ms |
| 전문(full-text) 쿼리 | 10ms 미만 |
| 시맨틱 쿼리(임베딩 포함) | 콜드 ~50–200ms; 웜 50ms 미만 |
| MCP 서버 부팅(콜드) | ~1–3초 |
| MCP 도구 호출(웜) | ~10–50ms |

임베딩 모델이 비용의 대부분을 차지하며, 나머지는 거의 비용이 들지 않습니다.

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

이 스토어는 사람과 에이전트의 쿼리를 모두 처리하는 동일한 아티팩트이며, 별도의 "에이전트 API"는 존재하지 않습니다.

## 참고 항목 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 이 패키지 위에 구축된 에이전트 통합
- [Omnitron / CLI 지식 베이스](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 명령어
- [common](./common.md) — kb가 내부적으로 사용하는 유틸리티 기본 요소
