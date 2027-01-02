---
id: "ko/lumen/architecture"
slug: "/ko/docs/lumen/architecture"
title: "Lumen 아키텍처"
description: "파싱, 접근 프로젝션, 정적 렌더링, 로컬 검색, 브라우저 활성화를 거치는 문서 처리 흐름을 살펴봅니다."
locale: "ko"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Lumen 아키텍처 {#lumen-architecture}

Lumen은 문서의 의미, 발행, 브라우저 동작을 분리합니다. 컴파일러는 타입이 지정된 트리를 생성하고, 코퍼스는 문서 식별자를 할당하고 참조를 해석하며, 퍼블리셔는 선택된 대상(audience)에 맞는 아티팩트를 출력합니다. 그다음 신뢰할 수 있는 React 컴포넌트가 선택된 영역을 대화형으로 만듭니다. 이러한 분리를 통해 소스를 애플리케이션 모듈로 취급하지 않고도 동일한 문서를 웹 페이지, Markdown 클라이언트, 검색 인덱스 또는 PDF에 공급할 수 있습니다.

## 파이프라인 살펴보기 {#explore-the-pipeline}

이 작동하는 Prism 예제에서 단계를 선택해 보세요. 파싱, 링크 해석, 검증, 프로젝션, 발행 패널은 작은 가상 코퍼스에 대해 설치된 Lumen API에서 캡처한 결과를 보여줍니다. **활성화(Activate)** 단계에는 실제 React 상태 업데이트가 포함되어 있습니다. 단계 선택 자체는 사이트를 다시 빌드하거나 서비스를 시작하지 않습니다.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="ko" />

**검증(Verify)** 단계는 허용된 링크와 누락된 대상을 비교하고, **프로젝션(Project)** 단계는 발행 전에 제한된 콘텐츠를 제거하는 것이 브라우저에서 숨기는 것과 왜 다른지 보여줍니다. **렌더링(Render)** 단계에서는 HTML, Markdown, 검색 레코드 및 에이전트 인덱스를 검사할 수 있습니다. 소스 패널에는 여기에 사용된 예제 컴포넌트가 표시됩니다.

## 문서 처리 흐름 따라가기 {#follow-a-document}

| 단계 | 입력 | 출력 | 실행 환경 |
| --- | --- | --- | --- |
| Parse | Markdown/PDX 및 frontmatter | `LumenDocumentAst`, 위치 정보 및 진단 결과 | 빌드 프로세스(파싱 API는 독립적으로도 사용 가능) |
| Assemble | 파싱된 문서 및 라우트 설정 | ID, 라우트, 앵커 및 선언된 관계가 포함된 `CorpusGraph` | 빌드 프로세스 |
| Verify | 그래프, 문서 트리 및 선택된 게이트 | 오류 또는 경고가 포함된 명명된 결과 | CLI 또는 자체 통합 환경 |
| Project | 코퍼스 및 대상(audience) 역할 | 파생된 메타데이터가 포함된 허용된 문서 및 섹션 | 공개 렌더링, 인덱싱 및 내보내기 이전 |
| Publish | 프로젝션된 문서, 신뢰할 수 있는 레이아웃 및 아일랜드 레지스트리 | HTML, 번들된 에셋, Pagefind 파일, Markdown 미러 및 에이전트 내보내기 | 빌드 프로세스 |
| Activate | 발행된 HTML, 아일랜드 디스크립터 및 클라이언트 레지스트리 | `LumenShell` 하위의 대화형 컴포넌트 | 독자의 브라우저 |

이 단계들은 각 단계의 책임을 설명하는 것이지, 모든 명령이 모든 게이트를 실행한다는 보장은 아닙니다. [검증 표](#what-checks-prove)에서 이러한 차이를 설명합니다. 브라우저 활성화는 전체 소스 코퍼스를 다시 파싱하거나 Titan 서비스를 시작하지 않습니다.

## 문서는 데이터이며, 컴포넌트는 신뢰할 수 있는 코드입니다 {#a-document-is-data-a-component-is-trusted-code}

공개 `@omnitron-dev/lumen-ast` 엔트리는 `parseDocument`, `parseDocumentSync`, 타입이 지정된 노드 및 변환 함수를 내보냅니다. 파서는 Markdown, 지원되는 디렉티브, 리터럴 PDX 위젯을 허용합니다. 문서 텍스트에서 MDX import, 임의의 JavaScript 표현식 또는 이벤트 핸들러 표현식은 실행하지 않습니다.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

위젯은 사이트의 신뢰할 수 있는 레지스트리에 있는 컴포넌트를 지정하고 직렬화 가능한 데이터를 전달합니다. 빌드는 유용한 초기 미리보기를 생성하기 위해 해당 컴포넌트가 필요하며, 브라우저는 동작을 연결하기 위해 그에 대응하는 등록 정보가 필요합니다. 등록이 누락된 경우 이름에서 새 컴포넌트를 추론하는 것이 아니라 통합 오류로 처리됩니다.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`은 Lumen UI의 `ComponentExample`(`@omnitron-dev/lumen-ui/blocks`)을 감싸는 이 웹사이트의 래퍼이며, 모든 프로젝트에서 사용할 수 있는 기본 제공 Lumen 태그가 아닙니다. 해당 소스와 미리보기는 동일한 예제 모듈에서 제공됩니다. 등록 및 소스 표시 세부 정보는 [작성 가이드](./authoring.md)를 참조하세요.

## 그래프가 문서를 연결합니다 {#the-graph-connects-documents}

`CorpusGraph`는 문서 ID, 소스 경로, 출력 라우트, 제목 앵커, 수학 객체 및 관계를 저장합니다. 링크는 파일 이름에만 의존하는 대신 그래프를 통해 해석될 수 있습니다. 명시적 종속성 엣지는 종속성 순서 결정에 참여하며, 일반 탐색 링크는 순환(cycle)을 형성할 수 있습니다.

`lumen types --outDir generated`는 공개 문서 ID, 라우트 및 수학 객체 ID의 유니언 타입을 발행합니다. 애플리케이션은 컴파일 타임 식별자 검사가 필요한 곳에서 이러한 선언을 사용할 수 있습니다. 그렇다고 해서 애플리케이션 코드의 모든 Markdown 링크나 임의의 문자열에 자동으로 타입이 부여되는 것은 아닙니다.

## 검사가 증명하는 범위 {#what-checks-prove}

| 검사 | 구현된 검증 근거 | 한계 |
| --- | --- | --- |
| 파싱 및 라우트 조립 | 구문 진단 결과. 중복 ID/라우트와 잘못된 라우트는 거부됨 | 유효한 문서라도 잘못된 주장을 포함할 수 있음 |
| `linksGate` 및 `anchorsGate` | 내부 대상과 프래그먼트가 코퍼스 내에서 해석됨 | 외부 URL과 배포된 HTTP 동작은 별도의 검사가 필요함 |
| `codeDefaultsGate` | 명시적으로 참조된 소스 파일을 포함하여, 선택된 문서상의 기본값을 지원되는 TypeScript 선언과 비교함 | 모든 런타임 기본값이나 설정 분기를 추론할 수는 없음 |
| `undocumentedExportsGate` | 선언된 심볼과 선택된 소스 export를 문서 근거와 대조함 | 심볼이 언급되었다고 해서 동작 범위가 입증되지는 않음 |
| `codeExamplesGate` | 비어 있는 최상위 코드 블록을 거부함 | 예제를 컴파일하거나 실행하지는 않음 |
| `mathKernelGate` | 수학적 종속성/참조 무결성, 순환 검사 및 오래된 번역 진단 | 증명 보조 도구나 정리 검증기가 아님 |
| `typescript twoslash` 펜스 | 패키지된 표준 라이브러리를 사용한 해당 펜스의 TypeScript 언어 서비스 분석 | 예제를 실행하거나 이 웹사이트의 워크스페이스 종속성을 해석하지는 않음 |

`lumen check`는 기본 제공 게이트 세트와 설정된 사용자 정의 게이트를 실행하며, `--gates`로 하위 집합을 선택할 수 있습니다. `lumen build`는 파싱/라우트 검사, 설정된 링크/앵커 검사 및 사용자 정의 게이트를 수행합니다. 전체 `check` 스위트를 암묵적으로 실행하지는 않습니다. 깨진 링크와 앵커에서 발행을 중단해야 하는 경우 이를 `throw`로 설정하세요.

이 저장소는 자체 보증 범위를 포괄하기 위해 소스, import, 라우트 및 브라우저 검사를 추가합니다. 이러한 스크립트는 웹사이트 통합 기능이며 새 Lumen 프로젝트가 자동으로 상속하는 기능이 아닙니다. 실패 시에는 파싱 오류, 해석되지 않은 앵커, 잘못된 import, 접근 불가능한 컨트롤 또는 부정확한 설명 등 근거를 명시해야 합니다.

## 하나의 공개 프로젝션, 여러 출력 {#one-public-projection-several-outputs}

기본 대상(audience)은 익명(anonymous)입니다. `projectDocumentAst`, `projectCorpusDocument` 및 `projectCorpus`는 공개 출력을 파생하기 전에 접근 규칙을 적용하고, 표시되는 제목에서 `headers`를 다시 빌드하며, 첫 번째 표시 제목(또는 문서 ID)에서 추론된 제목을 다시 파생하여 제한된 섹션이 `<title>`, `og:title`, `llms.txt` 또는 `llms-full.txt`로 유출되지 않도록 합니다. 프로젝션된 트리는 HTML, 검색 텍스트, Markdown 미러 및 에이전트 내보내기(`llmsFull: { mode: 'split', maxBytes }`가 설정된 경우 언어별 분할 파일 `llms-full/<locale>/NNNN.txt` 포함)에 콘텐츠를 제공합니다. 공개 내비게이션과 레이아웃 데이터는 동일한 프로젝션된 코퍼스를 사용해야 합니다.

정적 아티팩트에는 요청 시점의 신원 확인이 없습니다. 권한이 필요한 빌드를 전달받은 사람은 누구나 검색 샤드와 Markdown 내보내기를 포함한 해당 파일을 읽을 수 있습니다. 공개 아티팩트와 권한이 필요한 아티팩트는 별도의 발행 경계로 분리하여 유지하고 모든 출력 형식을 검사하세요. 내비게이션 항목을 숨기는 것은 접근 정책이 아닙니다.

Pagefind는 빌드 중에 로컬 인덱스를 생성합니다. 브라우저는 사이트 호스트에서 발행된 모듈과 샤드를 가져오므로 일반 쿼리에는 검색 SaaS나 Titan 엔드포인트가 필요하지 않습니다. 호스팅 로그, 사용자 정의 아일랜드, 분석 도구 및 추가 검색 공급자는 별도의 개인정보 보호 결정 사항으로 남습니다. Pagefind는 각 문서를 정식 로캘(생략된 경우에만 설정된 기본값으로 대체) 아래에 인덱싱하고, 로캘별 제목 인덱스(`lumen-titles.<tag>.<hash>.json`)를 출력하며, 일본어 ICU 지원이 모호하지 않은 경계를 감지하면 다이제스트 검증과 함께 온디맨드로 로드되는 검증된 일본어 분절 테이블(`lumen-segments.ja.<hash>.json`)을 출력합니다. Worker 및 인라인 검색 클라이언트 모두 `pagefind-entry.json`의 SHA-256을 메타데이터 캐시 태그로 사용하고, 파일 전송당 유휴 15초 / 전체 90초를 허용하며, 일시적인 네트워크/408/429/5xx 오류 시 캐시를 우회하는 재시도를 한 번 수행합니다. `pagefind/` 디렉터리 전체를 함께 배포하고 출력된 언어 인덱스를 명시적으로 검증하세요.

`/manual/`에서 호스팅되는 매뉴얼의 경우 사용자 정의 `LumenSearchDialog`가 `/manual/pagefind/pagefind.js`를 가리키도록 지정하세요. Lumen 0.4.13은 인덱스를 기준으로 상대적인 라우트를 저장하고 배포 접두사 해석은 Pagefind에 맡깁니다. 공개 `buildSearchIndex` 항목에는 전체 사이트 경로가 포함되며 `trailingSlash`를 준수합니다. 또한 `LumenSearchDialog`는 `describeResult`(`resolveSearchSelection`과 함께 사용)를 받아 추가 네트워크 가져오기 없이 매니페스트를 기준으로 발행된 장(chapter) 앵커를 검증하고 번역이 누락된 경우 사용 가능한 장의 `contentLocale`을 식별합니다.

## 정적 HTML과 선택적 React 활성화 {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`는 `LumenShell`, 아일랜드(island) 런타임 기본 요소, 탐색 및 검색 컴포넌트를 내보냅니다. 아일랜드는 셸의 React 프로바이더 컨텍스트를 공유합니다. `load`, `idle`, `visible`, `interaction` 또는 사용자 정의 `on<event>` 트리거가 활성화 시점을 제어하며, props는 `MAX_ISLAND_PROPS_BYTES` = `256 KiB`와 `64`단계 중첩으로 제한되는 엄격한 JSON 경계를 통과합니다. 런타임은 교체 대상이 커밋될 때까지 서버 미리보기를 유지하므로, 지연된 코드가 로드되는 동안에도 원본 HTML을 사용할 수 있습니다. 미리보기 전환 과정에서 `replacePreview`는 교체 포커스 대상이나 그 상위 요소 중 비활성화되었거나, 숨겨졌거나, `inert` 상태이거나, `aria-hidden="true"`인 요소가 있는지 확인하며, 교체 대상이 보조 기술로부터 숨겨져 있을 때는 미리보기 컨트롤에 포커스를 유지합니다.

이 매뉴얼은 헤더, 검색, 예제를 위해 사이트 전역 클라이언트를 제공합니다. 기본 레이아웃과 클라이언트를 사용하는 프로젝트의 경우, Lumen은 문서 탭, 다이어그램 또는 위젯이 포함된 페이지에서 클라이언트를 로드합니다. 유일한 컨트롤이 `:::tabs` 그룹뿐인 매뉴얼에는 키보드 탐색 기능이 제공되며, 같은 빌드 내의 일반 Markdown 페이지에는 클라이언트 스크립트가 필요하지 않습니다. 모든 패널은 활성화 전에도 읽을 수 있는 상태로 유지됩니다. 탭 하이드레이션(hydration) 중에는 이미 키보드 포커스를 가진 패널이 URL 프래그먼트보다 우선권을 가지며 해당 값을 일치하는 `syncKey` 그룹에 전파합니다. 또한 `LumenShell`은 문서 내 어디서든 활성화된 포인터 누름 동작이 끝날 때까지 정적 탭 패널을 접는 작업을 지연하여, 클릭 도중 탭 그룹 아래의 링크 위치가 밀리지 않도록 합니다.

아일랜드는 보안 샌드박스가 아닙니다. 신뢰할 수 있는 컴포넌트 코드는 클라이언트 애플리케이션의 일반적인 권한을 그대로 가집니다. 격리된 QuickJS 플레이그라운드는 다른 경계를 가진 별도의 실행 메커니즘입니다. 아일랜드의 지연 로딩을 접근 제한 수단으로 사용하지 마세요.

Mermaid 역시 별도의 브라우저 워크로드입니다. 실제 엔진이 활성화된 후에 다이어그램 소스를 SVG로 변환합니다. JavaScript가 없으면 독자에게는 소스 폴백(fallback)이 유지됩니다. 구문 강조, 명시적으로 요청된 Twoslash 분석, KaTeX HTML 조판은 빌드 중에 수행될 수 있습니다. 이러한 작업들은 각기 다른 비용을 가지므로, 모든 기능이 정적이라고 하나로 묶어 설명해서는 안 됩니다.

### 대규모 코퍼스 렌더링 {#rendering-a-large-corpus}

Lumen 0.4.13부터 렌더러는 기본적으로 한 번에 네 개의 문서를 처리합니다. 다른 양의 정수를 지정하려면 `lumen.config.ts`에서 `renderConcurrency`를 설정하세요. 페이지의 30초 제한 시간은 해당 페이지의 렌더링이 시작될 때부터 계산됩니다. 페이지 렌더링에 실패하면 Lumen은 진행 중인 렌더링을 취소하고 이전에 게시된 세대(generation)를 유지합니다. 뒤쪽 페이지가 먼저 완료되더라도 라우트와 매니페스트 항목은 코퍼스 순서를 따릅니다. 렌더러는 병렬 빌드 중에 일시 중단된(suspended) React 미리보기가 로딩을 마칠 수 있도록 페이지 간에 제어권을 양보합니다. 단일 불변 Prism 식별자(identity)를 사용하는 정적 빌드에서는 `externalSsrStyles: true`, `cacheSsrThemes: true`(`@omnitron-dev/prism/core`의 `createPrismSsrThemeScope()` 기반), `singleClientStylesheet: true`, `compactCodeLines: true`가 여러 페이지에 걸쳐 공통 CSS와 줄 래퍼의 중복을 제거합니다. `externalSsrStyles: true`가 활성화되면 클라이언트 빌드는 SSR 스타일 전환 부트스트랩과 정적 임포트를 초기 청크(`$initial`)에 함께 유지하여 공유 클라이언트 캐시가 초기화되기 전에 서버 렌더링 스타일이 적용되도록 하며, 지연 로딩되는 대화형 예제는 계속해서 필요 시점에 분할됩니다. `.lumen-generation.json`의 게시된 세대 증명은 동시 렌더링 완료 순서와 무관하게 인벤토리 경로를 결정론적으로 정렬합니다. 프로그래밍 방식의 소비자는 코퍼스 로딩, 검사 및 렌더링을 `withLumenProject(root, async ({ config, build }) => { ... })`로 감싸서 실행합니다.
[정적 렌더러](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## 포맷 및 런타임 진입점 {#formats-and-runtime-entry-points}

| 용도 | 공개 진입점 또는 명령 | 통합 경계 |
| --- | --- | --- |
| 문서 파싱 또는 변환 | `@omnitron-dev/lumen-ast` | 타입이 지정된 트리 및 출력 변환 |
| 브라우저 구문 강조 또는 다이어그램 | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | 특정 브라우저 기능만 로드하고, 광범위한 서버 지향 임포트는 지양 |
| 정적 프로젝트 | `@omnitron-dev/lumen`, `lumen check/build/serve` | 빌드 구성, 코퍼스, 레이아웃 및 배포 |
| 공유 UI 및 아일랜드 | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | 컴포넌트 및 클라이언트 동작을 명시적으로 등록 |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Node 전용 오프라인 Typst 워커, 선택된 용지 섹션 및 글꼴 |
| 로컬 에이전트 접근 | `lumen mcp --stdio` | 익명 로컬 코퍼스 투영, Node 전용 MCP 계약 |
| 인증된 실시간 문서 | `@omnitron-dev/titan-lumen` | 호스트 애플리케이션, 승인된 Netron 신원, 영속성 및 정책 |

PDF 내보내기는 번들된 글꼴과 인메모리 소스를 사용하는 실제 Typst 컴파일러를 사용합니다. 패키지 레지스트리나 호스트 글꼴 조회는 수행하지 않습니다. 지원되지 않는 수식이나 누락된 글리프가 있으면 실패하며, 다이어그램은 이 출력에서 소스를 유지합니다. 이는 사이트의 React 레이아웃 스크린샷이 아니라 문서 내보내기입니다.

Titan-Lumen은 `LumenService`, 모듈 팩토리, 접근 필터링, 리비전 인식 실시간 편집 및 `LumenMcpAdapter`를 노출합니다([Titan-Lumen 모듈 가이드](../titan/modules/lumen.mdx) 참조). 역할은 승인된 Netron 호출에서 전달됩니다. HTTP MCP 어댑터는 호스트의 기존 Netron 핸들러를 통해 위임하며, 별도의 인증 스택이나 리스너를 구축하지 않습니다. 로컬 파일 검색은 정적 Pagefind 검색과 구별됩니다. 선택적으로 구성된 지식 기반(knowledge base)은 추가적인 검색 의존성을 더합니다. 현재 서버 검색은 `locale` 옵션을 수락하지만 두 소스 모두에 적용하지 않으므로, 이 옵션을 강제 언어 필터로 사용하지 마세요. 이를 바로잡으려면 지식 기반 검색을 포함하여 결과 수 제한 이전에 적용되는 공유 필터링 계약이 필요합니다.

## 워크스루 재현 {#reproduce-the-walkthrough}

이 웹사이트 저장소에서 `.xec/tasks/lumen-example.js`의 Xec 작업은 공개 패키지 내보내기를 사용하여 임시 2-문서 코퍼스를 빌드합니다. 실제 파서, 그래프, 링크/앵커 게이트, 대상(audience) 투영, 직렬화기 및 Pagefind 빌더를 실행한 다음 그 결과를 `src/data/lumen-pipeline.json`에 캡처합니다.

고정(frozen) 의존성 설치를 마친 뒤 웹사이트 저장소 루트에서 다음을 실행하세요:

```bash
pnpm exec xec run check-lumen-example
```

이 검사는 의도적으로 깨진 링크와 공개 출력에서 제외된 예제의 팀 노트를 포함하여, 캡처된 결과를 설치된 SDK와 비교합니다. 일반 `pnpm build`에도 이 검사가 포함되어 있습니다. 검토용 픽스처를 다시 생성하려면 `pnpm exec xec run update-lumen-example`을 사용하세요. 이는 웹사이트 시연용 검사이며, Lumen에 내장된 추가 명령이 아닙니다. 전체 정적 사이트는 여전히 자체 빌드 및 브라우저 검증이 필요합니다.

## 구현 검토 {#review-the-implementation}

주요 소스 경계는 `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration`, `packages/titan-lumen/src`입니다. 어떤 진입점이 공개되는지는 패키지 매니페스트가 정의합니다. 의존하는 동작에 대해서는 구현과 테스트를 직접 확인하세요. 내보낸 타입 이름이나 과거 감사 보고서만으로는 해당 동작이 보장되지 않습니다.

## 함께 보기 {#see-also}

- [사용 사례 및 배포 책임](./use-cases.md)
- [엔지니어링 비교](./comparison.md)
- [동작 쇼케이스](./showcase.md)
- [저작 및 내보내기 명령](./authoring.md)
- [이 웹사이트의 구현](./this-site.md)
