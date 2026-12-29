---
id: "ko/lumen/overview"
slug: "/ko/docs/lumen/overview"
title: "Lumen 개요"
description: "Lumen으로 정적 문서 사이트를 빌드하고 출판물에 필요한 패키지를 선택합니다."
locale: "ko"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen은 Omnitron의 문서 컴파일러이자 퍼블리싱 시스템입니다. Markdown과 PDX 문서로 이루어진 코퍼스를 정적 HTML, 로컬 검색 인덱스, Markdown 미러, 에이전트가 읽을 수 있는 내보내기로 변환합니다. 타입이 지정된 문서 트리와 코퍼스 그래프는 이러한 출력물을 라우트, 헤딩, 참조, 접근 메타데이터와 연결합니다.

제품 문서 사이트, 엔지니어링 지식 베이스, 또는 읽기 쉬운 페이지와 구조화된 재사용이 모두 필요한 기술 출판물에 사용할 수 있습니다. React 아일랜드는 유용한 위치에 인터랙티브 예제를 추가합니다. 이 웹사이트는 Prism 컴포넌트와 함께 이러한 방식을 사용하며, 일반 문서는 인터랙티브 컨트롤이 로드되기 전에도 읽을 수 있습니다.

## 해결하려는 질문부터 시작하기 {#start-with-the-question-you-need-to-answer}

| 질문 | 다음 읽기 |
| --- | --- |
| 소스 파일과 브라우저 사이에서 어떤 일이 일어나나요? | [아키텍처](./architecture.md)에서 파싱, 검사, 프로젝션, 렌더링 및 활성화를 설명합니다 |
| 어떤 부분이 바로 사용 가능하고, 어떤 부분에 애플리케이션 작업이 필요한가요? | [사용 사례](./use-cases.md)에서 정적 퍼블리싱과 인증된 서비스를 구분합니다 |
| 다른 문서화 도구와 비교하면 어떤가요? | [엔지니어링 비교](./comparison.md)에서 렌더링, 작성, 검색 및 운영 비용을 살펴봅니다 |
| 실제로 무엇과 상호작용할 수 있나요? | [쇼케이스](./showcase.md)에 동작하는 예제가 포함되어 있으며 실행 경계를 설명합니다 |
| 페이지는 어떻게 작성하나요? | [작성 가이드](./authoring.md)에서 디렉티브, 타입이 지정된 예제, 수식 및 플레이그라운드를 다룹니다 |

## 경계 선택하기 {#choose-the-boundary}

| 패키지 | 역할 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX 파싱, 타입 지정 노드, HTML/Markdown/Typst 변환, 구문 강조, 수식 및 다이어그램 지원 |
| `@omnitron-dev/lumen` | 코퍼스 그래프, 검증 게이트, 정적 생성 및 CLI |
| `@omnitron-dev/lumen-ui` | 문서 레이아웃, 로컬 검색 UI 및 선택적으로 활성화되는 아일랜드를 위한 공유 React 컨텍스트 |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 애플리케이션의 Netron 노출 문서 서비스, 접근 프로젝션, 리비전 인식 편집 및 HTTP MCP 어댑터 |
| `@omnitron-dev/lumen-migrate` | Docusaurus 콘텐츠 변환 및 라우트/앵커 비교 |

Prism은 React 컴포넌트 시스템, 디자인 토큰, 리서치/문서 컨트롤을 제공하며, Lumen은 문서 및 퍼블리싱 라이프사이클을 제공합니다. 두 패키지의 역할은 상호 보완적입니다.

정적 빌드에는 Titan 서버가 필요하지 않습니다. 애플리케이션에 인증된 문서 서비스가 필요한 경우에만 Titan-Lumen을 추가하세요. 공개 정적 아티팩트는 해당 파일을 수신하는 누구나 읽을 수 있으며, 권한이 필요한 빌드에는 그에 상응하는 호스팅 경계가 필요합니다.

## 문서 사이트 빌드하기 {#build-a-document-site}

하나의 문서와 하나의 구성 파일로 시작하세요. 소스 디렉터리가 문서 라우트를 결정합니다. 기본 라우트 규칙에 따라 `docs/intro.md`는 `/docs/intro`가 됩니다.

:::filetree{title="엔지니어링 매뉴얼"}
- `docs/` — 공개 문서 소스
  - `intro.md` — 첫 페이지
- `lumen.config.ts` — 빌드 구성
:::

입력 및 출력 디렉터리를 명시적으로 설정하세요(`defineLumenConfig`는 기본적으로 `outDir`을 `'dist'`, `url`을 `'http://localhost:3000'`, `baseUrl`을 `'/'`, `trailingSlash`를 `false`, `theme.defaultMode`를 `'dark'`로 설정합니다):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

주요 `lumen.config.ts` 옵션(`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples`(`sources`, `language`, `labels`), `stylesheets`, `sidebars`(`collapsed`/`href`를 포함하는 `doc`/`link`/`category`), `katexMacros`, `locales`, `defaultLocale`, `theme`(`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, 및 `pdf: { paperSections }`.

`build`는 출력을 게시하기 전에 유효하지 않은 라우트와 깨진 내부 링크를 거부합니다. `serve`는 기존 빌드를 미리 보며, 백엔드를 시작하거나 사이트를 배포하지는 않습니다. `dev`는 감시 대상 콘텐츠를 다시 빌드하고 로컬 미리보기를 새로고침합니다. 빌드 구성을 변경한 후에는 다시 시작하세요.

## 코퍼스 읽기 및 재사용 {#read-and-reuse-the-corpus}

모든 공개 문서에는 Markdown 미러가 있습니다. [Markdown 형식의 이 페이지](/ko/docs/lumen/overview.md), [에이전트 인덱스](https://omnitron.dev/llms.txt), [전체 공개 코퍼스](https://omnitron.dev/llms-full.txt)는 사이트와 동일한 공개 프로젝션에서 생성됩니다.

HTML 페이지 옆에 Markdown 미러를 열어 헤딩을 비교해 보세요. 에이전트 인덱스는 개별 문서로 연결됩니다. 전체 코퍼스는 한 번의 다운로드가 필요한 클라이언트를 위해 문서들을 하나로 결합합니다.

기본 정적 대상은 익명 사용자입니다. 제한된 문서와 섹션은 HTML, 검색 또는 에이전트 내보내기가 생성되기 전에 프로젝션으로 제외됩니다. 공개 콘텐츠나 클라이언트 props에 비밀 정보를 넣지 마세요.

## 로컬 MCP 접근 {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

공식 MCP SDK는 `search_corpus`, `get_document`, `lumen_inspect_ast`를 제공합니다. 리소스 경로는 코퍼스 기준 상대 경로이며, 예를 들어 `lumen://corpus/docs/intro.md`와 같습니다. 로컬 엔드포인트는 익명 프로젝션만 노출하므로 제한된 문서와 섹션은 검색, 리소스 및 AST 출력에서 제외됩니다. 시작 시 누락되었거나 유효하지 않은 코퍼스는 거부합니다.

프로세스를 실행하는 주체가 이 로컬 신뢰 경계를 소유합니다. 호출자가 전달한 역할(role)은 접근 권한을 부여하지 않습니다. Netron을 통한 인증된 실시간 호출에는 Titan-Lumen의 어댑터를 사용하세요. 두 어댑터 모두 격리된 Node 전용 `@omnitron-dev/lumen-ast/mcp` 진입점(`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`)을 공유하며, AST 루트와 브라우저 진입점은 서버 SDK를 가져오지 않습니다. 진단은 stderr로 출력되며, 전송 계층은 개행 문자가 도착하기 전이라도 1 MiB 버퍼 제한을 초과하는 입력을 닫습니다.

`createLumenMcpServer(corpus, identity)`는 서버 전체에 `maxToolInputElements: 128` 제한이 적용된 독립형 `McpServer`를 구성합니다. 애플리케이션이 이미 자체 도구, 리소스 및 호스트 `maxToolInputElements`를 가진 `McpServer`를 소유하고 있다면, `server.connect(transport)` **이전에** `registerLumenMcp(server, corpus)`를 호출하세요(연결 이후에 호출하면 예외가 발생합니다):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

각 Lumen 도구(`search_corpus`, `get_document`, `lumen_inspect_ast`)는 정확한 `tools/list` JSON Schema를 유지하면서 엄격한 Zod 검증 전에 자체적인 재귀적 128개 요소 인수 상한을 적용합니다(더 낮은 호스트 `maxToolInputElements`가 여전히 우선 적용되며, 전송 바이트 제한은 별도로 구성됩니다). `registerLumenMcp`는 도구 이름 `search_corpus`, `get_document`, `lumen_inspect_ast`, 리소스 템플릿 `'corpus'`, 그리고 `lumen://corpus/` URI 접두사를 예약합니다. 이름 충돌(동일한 서버에 두 번째 코퍼스를 등록하는 경우 포함)이 발생하면 해당 호출 중에 추가된 모든 항목을 롤백하고 이전 서버 기능 및 핸들러를 그대로 유지합니다. 호스트 애플리케이션은 여전히 인증, 전송 설정, 종료 및 서버당 하나의 인가된 코퍼스 프로젝션 제공을 담당합니다.

## 프로그래밍 방식 코퍼스 및 빌드 API {#programmatic-corpus-and-build-api}

Lumen을 직접 내장하는 사이트와 도구는 코퍼스 그래프, 검증 게이트, 정적 빌더 및 CLI 러너를 프로그래밍 방식으로 호출할 수 있습니다:

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### 수학 출판물 및 증명 대안 {#mathematical-publications}

`CorpusGraph`는 여러 판본(edition)과 로캘에 걸쳐 게시된 수학적 명제(`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`)를 추적하고, 소스 문서가 교체되거나 제거될 때마다 지원 근거(support)를 다시 계산할 수 있습니다:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

제한된 대상에 대해 `getMathSupport`를 확인하기 전에 `projectCorpus(graph, { roles })`를 조회하여 제외된 소스가 증명 지원 근거를 제공하지 않도록 하세요. 여러 판본이 동일한 앵커를 공유할 때는 `resolveMathRef(anchor, docId)`를 사용하세요.

## 현재 경계 {#current-boundaries}

CLI에는 동작하는 정적 생성, 코퍼스 검사, 공개 내보내기, 로컬 MCP, PDF 내보내기 및 생성된 식별자 타입이 포함되어 있습니다. 더 풍부한 서비스는 별도의 통합 작업입니다. Titan-Lumen은 애플리케이션 내부에서 구성해야 하며, 에디터 컴포넌트가 자체적으로 영속성 서비스를 생성하지는 않습니다.

로캘 메타데이터, 번역 최신성(staleness) 검사 및 로캘별 Pagefind 인덱싱은 기본 내장되어 있으며(로캘별 제목 인덱스 및 ICU 일본어 분절이 있는 경우 검증된 일본어 분절 테이블 포함), 번역 작성 워크플로, 로캘 전환 UI 크롬 및 문서 버전 관리는 여전히 사이트 수준의 통합 영역입니다. 다국어 검색은 명시적으로 검증하세요. 마찬가지로 코드 펜스(code fence)는 테스트된 프로그램이 아닙니다. `codeExamplesGate`는 비어 있는 최상위 예제를 검사하며, Twoslash는 명시적으로 표시된 펜스만 분석합니다. [검증 경계](./architecture.md#what-checks-prove)를 참고하세요.

## 함께 보기 {#continue}

- [아키텍처 및 검증](./architecture.md)
- [배포 선택 및 사용 사례](./use-cases.md)
- [엔지니어링 비교](./comparison.md)
- [동작 쇼케이스](./showcase.md)
- [작성 레퍼런스](./authoring.md)
- [이 사이트의 빌드](./this-site.md)
- [정확한 공개 패키지 내보내기](../reference/api-index.mdx)
