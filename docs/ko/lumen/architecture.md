---
id: "ko/lumen/architecture"
slug: "/ko/docs/lumen/architecture"
title: "Lumen 아키텍처"
description: "파싱, 접근 프로젝션, 정적 렌더링, 로컬 검색, 브라우저 활성화에 이르는 문서의 처리 과정을 따라가 봅니다."
locale: "ko"
canonicalId: "lumen/architecture"
canonicalSha256: "e282d011c24b0fc5"
---

# Lumen 아키텍처 {#lumen-architecture}

Lumen은 문서의 의미, 퍼블리싱, 브라우저 동작을 분리합니다. 컴파일러는 타입이 지정된 트리를 생성하고, 코퍼스는 문서 식별자를 할당하며 참조를 해석하고, 퍼블리셔는 선택된 대상 독자에 맞는 산출물을 내보냅니다. 그런 다음 신뢰할 수 있는 React 컴포넌트가 선택된 영역을 대화형으로 만듭니다. 이러한 분리를 통해 소스를 애플리케이션 모듈로 취급하지 않고도 동일한 문서를 웹 페이지, Markdown 클라이언트, 검색 인덱스 또는 PDF에 공급할 수 있습니다.

## 파이프라인 살펴보기 {#explore-the-pipeline}

이 동작하는 Prism 예제에서 단계를 선택해 보세요. 파싱, 링크 해석, 검증, 프로젝션, 퍼블리싱 패널은 소규모 가상 코퍼스에 대해 설치된 Lumen API에서 캡처한 결과를 보여 줍니다. **활성화(Activate)** 단계에는 실제 React 상태 업데이트가 포함되어 있습니다. 단계 선택 자체는 사이트를 다시 빌드하거나 서비스를 시작하지 않습니다.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="ko" />

**검증(Verify)** 단계에서는 허용된 링크와 누락된 대상을 비교하며, **프로젝션(Project)**에서는 퍼블리싱 전에 제한된 콘텐츠를 제거하는 것이 브라우저에서 숨기는 것과 왜 다른지 보여 줍니다. **렌더링(Render)**에서는 HTML, Markdown, 검색 레코드, 에이전트 인덱스를 검사할 수 있습니다. 소스 패널에는 여기에 사용된 예제 컴포넌트가 표시됩니다.

## 문서 처리 흐름 따라가기 {#follow-a-document}

| 단계 | 입력 | 출력 | 실행 위치 |
| --- | --- | --- | --- |
| 파싱 (Parse) | Markdown/PDX 및 프론트매터 | `LumenDocumentAst`, 위치 정보 및 진단 결과 | 빌드 프로세스; 파싱 API는 독립적으로도 사용 가능 |
| 조립 (Assemble) | 파싱된 문서 및 라우트 구성 | ID, 라우트, 앵커, 선언된 관계가 포함된 `CorpusGraph` | 빌드 프로세스 |
| 검증 (Verify) | 그래프, 문서 트리 및 선택된 게이트 | 오류 또는 경고가 포함된 명명된 결과 | CLI 또는 자체 통합 환경 |
| 프로젝션 (Project) | 코퍼스 및 대상 독자 역할 | 파생된 메타데이터가 포함된 허용된 문서 및 섹션 | 공개 렌더링, 인덱싱 및 내보내기 전 |
| 퍼블리싱 (Publish) | 프로젝션된 문서, 신뢰할 수 있는 레이아웃 및 아일랜드 레지스트리 | HTML, 번들된 에셋, Pagefind 파일, Markdown 미러 및 에이전트 내보내기 | 빌드 프로세스 |
| 활성화 (Activate) | 퍼블리싱된 HTML, 아일랜드 디스크립터 및 클라이언트 레지스트리 | `LumenShell` 하위의 대화형 컴포넌트 | 독자의 브라우저 |

각 단계는 책임을 설명한 것이며, 모든 명령이 모든 게이트를 실행한다는 보장은 아닙니다. [검증 표](#what-checks-prove)에서 그 차이를 설명합니다. 브라우저 활성화는 전체 소스 코퍼스를 다시 파싱하거나 Titan 서비스를 시작하지 않습니다.

## 문서는 데이터이고, 컴포넌트는 신뢰할 수 있는 코드입니다 {#a-document-is-data-a-component-is-trusted-code}

공개 `@omnitron-dev/lumen-ast` 엔트리는 `parseDocument`, `parseDocumentSync`, 타입이 지정된 노드 및 변환을 내보냅니다. 파서는 Markdown, 지원되는 디렉티브, 리터럴 PDX 위젯을 허용합니다. 문서 텍스트에서 MDX import, 임의의 JavaScript 표현식 또는 이벤트 핸들러 표현식은 실행하지 않습니다.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

위젯은 사이트의 신뢰할 수 있는 레지스트리에 있는 컴포넌트를 지정하고 직렬화 가능한 데이터를 전달합니다. 빌드는 유용한 초기 미리보기를 생성하기 위해 해당 컴포넌트가 필요하며, 브라우저는 동작을 연결하기 위해 그에 상응하는 등록 정보가 필요합니다. 등록이 누락된 것은 이름에서 새 컴포넌트를 추론할 문제가 아니라 통합 오류입니다.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`은 Prism의 `ComponentExample`을 감싸는 이 웹사이트의 래퍼이며, 모든 프로젝트에서 사용할 수 있는 내장 Lumen 태그가 아닙니다. 소스와 미리보기는 동일한 예제 모듈에서 가져옵니다. 등록 및 소스 표시에 대한 자세한 내용은 [문서 작성](./authoring.md)을 참조하세요.

## 문서들을 연결하는 그래프 {#the-graph-connects-documents}

`CorpusGraph`는 문서 ID, 소스 경로, 출력 라우트, 제목 앵커, 수학적 객체 및 관계를 저장합니다. 링크는 파일 이름에만 의존하지 않고 그래프를 통해 해석될 수 있습니다. 명시적 의존성 간선(edge)은 의존성 순서 결정에 참여하며, 일반 탐색 링크는 순환(cycle)을 형성할 수 있습니다.

`lumen types --outDir generated`는 공개 문서 ID, 라우트, 수학적 객체 ID의 유니언 타입을 생성합니다. 애플리케이션은 컴파일 타임 식별자 검사가 필요한 곳에서 이러한 선언을 사용할 수 있습니다. 이것이 애플리케이션 코드의 모든 Markdown 링크나 모든 임의의 문자열에 자동으로 타입을 지정하는 것은 아닙니다.

## 검증이 증명하는 범위 {#what-checks-prove}

| 검사 | 구현된 근거 | 한계 |
| --- | --- | --- |
| 파싱 및 라우트 조립 | 구문 진단 결과; 중복된 ID/라우트와 잘못된 라우트는 거부됨 | 유효한 문서라도 잘못된 주장을 포함할 수 있음 |
| `linksGate` 및 `anchorsGate` | 내부 대상과 프래그먼트가 코퍼스 내에서 해석됨 | 외부 URL 및 배포된 HTTP 동작에는 별도의 검사가 필요함 |
| `codeDefaultsGate` | 선택된 문서화된 기본값을 명시적으로 참조된 소스 파일을 포함하여 지원되는 TypeScript 선언과 비교함 | 모든 런타임 기본값이나 구성 분기를 추론할 수는 없음 |
| `undocumentedExportsGate` | 선언된 심볼과 선택된 소스 export를 문서 근거와 대조함 | 심볼이 언급되었다고 해서 동작에 대한 커버리지가 입증되는 것은 아님 |
| `codeExamplesGate` | 비어 있는 최상위 코드 블록은 거부됨 | 예제를 컴파일하거나 실행하지는 않음 |
| `mathKernelGate` | 수학적 의존성/참조 무결성, 순환 검사 및 오래된 번역 진단 | 증명 보조 도구나 정리 검증기가 아님 |
| `typescript twoslash` 펜스 | 패키징된 표준 라이브러리를 사용하여 해당 펜스에 대한 TypeScript 언어 서비스 분석 수행 | 예제를 실행하거나 이 웹사이트의 워크스페이스 의존성을 해석하지는 않음 |

`lumen check`는 내장 게이트 세트와 구성된 사용자 지정 게이트를 실행하며, `--gates`로 하위 집합을 선택합니다. `lumen build`는 파싱/라우트 검사, 구성된 링크/앵커 검사, 사용자 지정 게이트를 수행합니다. 전체 `check` 모음을 암묵적으로 실행하지는 않습니다. 깨진 링크와 앵커 오류가 발생했을 때 퍼블리싱을 중단해야 한다면 이를 `throw`로 구성하세요.

이 리포지토리는 자체적인 보장을 다루기 위해 소스, import, 라우트 및 브라우저 검사를 추가합니다. 이러한 스크립트는 웹사이트 통합 기능이지 새 Lumen 프로젝트가 자동으로 물려받는 기능이 아닙니다. 실패 시에는 파싱 오류, 해석되지 않은 앵커, 유효하지 않은 import, 접근 불가능한 컨트롤 또는 부정확한 문구 등 근거를 명시해야 합니다.

## 하나의 공개 프로젝션, 여러 출력 {#one-public-projection-several-outputs}

기본 대상 독자는 익명(anonymous)입니다. `projectDocumentAst`, `projectCorpusDocument`, `projectCorpus`는 공개 출력을 파생하기 전에 접근 규칙을 적용합니다. 프로젝션된 트리는 HTML, 검색 텍스트, Markdown 미러 및 에이전트 내보내기를 위한 콘텐츠를 제공합니다. 공개 내비게이션과 레이아웃 데이터도 동일한 프로젝션된 코퍼스를 사용해야 합니다.

정적 산출물에는 요청 시점의 신원 확인 기능이 없습니다. 권한이 필요한 빌드를 전달받은 사람은 누구나 검색 샤드와 Markdown 내보내기를 포함한 해당 파일을 읽을 수 있습니다. 공개 산출물과 권한이 필요한 산출물은 서로 다른 퍼블리싱 경계로 분리하여 유지하고 모든 출력 형식을 검사하세요. 내비게이션 항목을 숨기는 것은 접근 정책이 아닙니다.

Pagefind는 빌드 중에 로컬 인덱스를 생성합니다. 브라우저는 사이트의 호스트에서 퍼블리싱된 모듈과 샤드를 가져오며, 일반 쿼리에는 검색 SaaS나 Titan 엔드포인트가 필요하지 않습니다. 호스팅 로그, 사용자 지정 아일랜드, 분석 도구 및 추가 검색 공급자는 별도의 개인정보 보호 결정 사항으로 남습니다. Pagefind는 각 문서를 정식 로캘(생략된 경우에만 구성된 기본값으로 폴백) 아래에 인덱싱하고, 로캘별 제목 인덱스(`lumen-titles.<tag>.<hash>.json`)를 내보내며, 일본어 ICU 지원이 모호하지 않은 경계를 감지하면 다이제스트 검증과 함께 필요 시 로드되는 검증된 일본어 분할 테이블(`lumen-segments.ja.<hash>.json`)을 내보냅니다. Worker 검색 클라이언트와 인라인 검색 클라이언트 모두 `pagefind-entry.json`의 SHA-256을 메타데이터 캐시 태그로 사용하고, 파일 전송당 유휴 15초 / 전체 90초를 허용하며, 일시적인 네트워크/408/429/5xx 오류 시 캐시를 우회하여 1회 재시도를 수행합니다. 전체 `pagefind/` 디렉터리를 함께 배포하고 생성된 언어 인덱스를 명시적으로 검증하세요.

`/manual/`에서 호스팅되는 매뉴얼의 경우, 사용자 지정 `LumenSearchDialog`가 `/manual/pagefind/pagefind.js`를 가리키도록 지정하세요. Lumen 0.4.13은 인덱스를 기준으로 상대적인 라우트를 저장하고 배포 접두사 해석을 Pagefind에 맡깁니다. 공개 `buildSearchIndex` 항목에는 전체 사이트 경로가 포함되며 `trailingSlash` 설정을 따릅니다.

## 정적 HTML과 선택적 React 활성화 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`는 `LumenShell`, 아일랜드 런타임 기본 요소, 내비게이션 및 검색 컴포넌트를 내보냅니다. 아일랜드는 셸의 React 프로바이더 컨텍스트를 공유합니다. `load`, `idle`, `visible`, `interaction` 또는 사용자 지정 `on<event>` 트리거가 활성화 시점을 제어합니다(props는 `MAX_ISLAND_PROPS_BYTES` = `256 KiB` 및 `64` 중첩 수준으로 제한된 엄격한 JSON 경계를 통과합니다). 런타임은 대체 UI가 커밋될 때까지 서버 미리보기를 유지하며, 지연된 코드가 로드되는 동안에도 소스 HTML을 계속 사용할 수 있습니다.

이 매뉴얼은 헤더, 검색 및 예제를 위해 사이트 전역 클라이언트를 제공합니다. 기본 레이아웃과 클라이언트를 사용하는 프로젝트의 경우, Lumen은 문서 탭, 다이어그램 또는 위젯이 포함된 페이지에서 클라이언트를 로드합니다. 유일한 컨트롤이 `:::tabs` 그룹인 매뉴얼은 키보드 탐색을 제공받으며, 동일한 빌드의 일반 Markdown 페이지에는 클라이언트 스크립트가 필요하지 않습니다. 모든 패널은 활성화 전에도 읽을 수 있는 상태를 유지합니다. 탭 하이드레이션(hydration) 중에는 이미 키보드 포커스를 보유한 패널이 URL 프래그먼트보다 우선하며 해당 값을 일치하는 `syncKey` 그룹으로 전파하고, `LumenShell`은 문서 내 어디에서든 활성 포인터 누르기가 끝날 때까지 정적 탭 패널 접기를 지연하여 탭 그룹 아래의 링크가 클릭 중에 밀리지 않도록 합니다.

아일랜드는 보안 샌드박스가 아닙니다. 신뢰할 수 있는 컴포넌트 코드는 클라이언트 애플리케이션의 일반 기능을 모두 가집니다. 격리된 QuickJS 플레이그라운드는 다른 경계를 가진 별도의 실행 메커니즘입니다. 아일랜드의 지연 로딩을 접근 제한 수단으로 사용하지 마세요.

Mermaid 역시 별개의 브라우저 워크로드입니다. 실제 엔진은 활성화 후에 다이어그램 소스를 SVG로 변환합니다. JavaScript가 없으면 독자는 소스 폴백을 유지하게 됩니다. 구문 강조, 명시적으로 요청된 Twoslash 분석 및 KaTeX HTML 조판은 빌드 중에 수행될 수 있습니다. 이러한 작업들은 비용이 서로 다르므로 모든 기능이 정적이라는 주장으로 묶어서는 안 됩니다.

### 대규모 코퍼스 렌더링 {#rendering-a-large-corpus}

Lumen 0.4.13부터 렌더러는 기본적으로 한 번에 네 개의 문서를 처리합니다.
다른 양의 정수를 선택하려면 `lumen.config.ts`에서 `renderConcurrency`를 설정하세요.
페이지의 30초 제한 시간은 렌더링이 시작될 때 시작됩니다. 페이지 렌더링에 실패하면
Lumen은 활성 렌더링을 취소하고 이전에 퍼블리싱된 세대를 유지합니다. 나중 페이지가
먼저 완료되더라도 라우트와 매니페스트 항목은 코퍼스 순서를 따릅니다. 렌더러는
병렬 빌드 중에 일시 중단된(suspended) React 미리보기가 로드를 마칠 수 있도록
페이지 사이에 제어권을 양보합니다. 단일 불변 Prism 아이덴티티를 사용하는 정적
빌드의 경우, `externalSsrStyles: true`, `cacheSsrThemes: true`
(`@omnitron-dev/prism/core`의 `createPrismSsrThemeScope()` 지원),
`singleClientStylesheet: true` 및 `compactCodeLines: true`는 페이지 전반의
공통 CSS와 줄 래퍼를 중복 제거합니다. 프로그래밍 방식의 소비자는 코퍼스 로딩,
검사 및 렌더링을 `withLumenProject(root, async ({ config, build }) => { ... })`로
감쌉니다.
[정적 렌더러](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## 형식 및 런타임 진입점 {#formats-and-runtime-entry-points}

| 목적 | 공개 진입점 또는 명령 | 통합 경계 |
| --- | --- | --- |
| 문서 파싱 또는 변환 | `@omnitron-dev/lumen-ast` | 타입이 지정된 트리 및 출력 변환 |
| 브라우저 구문 강조 또는 다이어그램 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 필요한 브라우저 기능만 로드하고 포괄적인 서버 지향 가져오기는 피함 |
| 정적 프로젝트 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 빌드 구성, 코퍼스, 레이아웃 및 배포 |
| 공유 UI 및 아일랜드 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 컴포넌트 및 클라이언트 동작을 명시적으로 등록 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Node 전용 오프라인 Typst 워커, 선택된 용지 섹션 및 글꼴 |
| 로컬 에이전트 액세스 | `lumen mcp --stdio` | 익명 로컬 코퍼스 프로젝션, Node 전용 MCP 계약 |
| 인증된 라이브 문서 | `@omnitron-dev/titan-lumen` | 호스트 애플리케이션, 승인된 Netron ID, 영속성 및 정책 |

PDF 내보내기는 번들된 글꼴과 인메모리 소스를 사용하는 실제 Typst 컴파일러를 사용합니다. 패키지 레지스트리나 호스트 글꼴 조회는 수행하지 않습니다. 지원되지 않는 수식이나 누락된 글리프가 있으면 실패하며, 다이어그램은 이 출력에서 소스를 유지합니다. 이는 사이트의 React 레이아웃을 찍은 스크린샷이 아니라 문서 내보내기입니다.

Titan-Lumen은 `LumenService`, 모듈 팩토리, 접근 필터링, 리비전 인식 라이브 편집 및 `LumenMcpAdapter`를 노출합니다([Titan-Lumen 모듈 가이드](../titan/modules/lumen.mdx)를 참조하세요). 역할은 승인된 Netron 호출에서 가져옵니다. HTTP MCP 어댑터는 호스트의 기존 Netron 핸들러를 통해 위임하며, 별도의 인증 스택이나 리스너를 설정하지 않습니다. 로컬 파일 검색은 정적 Pagefind 검색과 구분됩니다. 선택적으로 구성된 지식 베이스는 추가적인 검색 의존성을 더합니다. 현재 서버 검색은 `locale` 옵션을 받지만 두 소스 모두에 적용하지 않으므로, 이 옵션을 강제된 언어 필터로 사용하지 마세요. 이를 수정하려면 지식 베이스 검색을 포함해 결과 제한 이전에 적용되는 공유 필터링 계약이 필요합니다.

## 워크스루 재현하기 {#reproduce-the-walkthrough}

이 웹사이트 저장소에서 `.xec/tasks/lumen-example.js`의 Xec 태스크는 공개 패키지 내보내기를 사용하여 두 개의 문서로 이루어진 임시 코퍼스를 빌드합니다. 실제 파서, 그래프, 링크/앵커 게이트, 대상자 프로젝션, 직렬 변환기 및 Pagefind 빌더를 실행한 다음 그 결과를 `src/data/lumen-pipeline.json`에 캡처합니다.

고정된(frozen) 의존성 설치 후 웹사이트 저장소 루트에서 다음을 실행합니다:

```bash
pnpm exec xec run check-lumen-example
```

이 검사는 의도적으로 깨진 링크와 공개 출력에서 예제의 팀 노트가 제외되는 것을 포함하여 캡처된 결과를 설치된 SDK와 비교합니다. 일반 `pnpm build`에 이 검사가 포함되어 있습니다. 검토를 위해 픽스처를 다시 생성하려면 `pnpm exec xec run update-lumen-example`을 사용하세요. 이는 추가 내장 Lumen 명령이 아니라 웹사이트 데모 검사입니다. 전체 정적 사이트에는 여전히 자체 빌드와 브라우저 검증이 필요합니다.

## 구현 검토하기 {#review-the-implementation}

주요 소스 경계는 `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` 및 `packages/titan-lumen/src`입니다. 어떤 진입점이 공개되는지는 패키지 매니페스트에서 정의합니다. 의존하려는 동작에 대해서는 구현과 테스트를 직접 읽으세요. 내보낸 타입 이름과 과거 감사 보고서만으로는 해당 동작이 보장되지 않습니다.

## 참고 항목 {#see-also}

- [사용 사례 및 배포 책임](./use-cases.md)
- [엔지니어링 비교](./comparison.md)
- [작동 쇼케이스](./showcase.md)
- [작성 및 내보내기 명령](./authoring.md)
- [이 웹사이트의 구현](./this-site.md)
