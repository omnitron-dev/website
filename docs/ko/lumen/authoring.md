---
id: "ko/lumen/authoring"
slug: "/ko/docs/lumen/authoring"
title: "Lumen으로 문서 작성하기"
description: "링크, 탭, 실행 가능한 예제, 수식 및 다이어그램을 포함한 Lumen 페이지를 작성합니다."
locale: "ko"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Lumen으로 문서 작성하기 {#authoring-with-lumen}

문서는 정적 HTML 상태에서도 유용하게 읽힐 수 있어야 합니다. 독자가 결과를 직접 확인하는 데 상호작용이 도움이 되는 부분에만 아일랜드(island)를 추가하세요.

## 안정적인 라우트와 제목 {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

앞에 슬래시가 붙으면 `slug`는 절대 사이트 라우트가 됩니다. 상대 슬래그(slug)는 문서 디렉터리를 기준으로 해석됩니다. `index.md`는 상위 라우트를 사용합니다. `id`는 코퍼스와 사이드바에서 문서를 식별하는 이름으로, 공개 라우트와는 별개입니다.

다른 페이지나 외부 독자가 링크에 의존하는 경우 명시적 제목 ID를 사용하세요. 중복되는 자동 생성 제목에는 고유한 숫자 접미사가 붙습니다. 명시적 ID가 중복되면 오류가 발생합니다.

## 하나의 소스, 다양한 독자 {#one-source-multiple-readers}

:::note{title="계약 내용을 명확히 드러내기"}
예제 바로 옆에 소유권, 사전 요구 사항, 실패 시 동작 및 정리(cleanup) 방법을 명시하세요. 검색과 에이전트 내보내기 모두 동일한 공개 문서 트리를 참조합니다.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

다이어그램 아래의 **Diagram source**를 열면 해당 Mermaid 입력 소스를 볼 수 있습니다. 브라우저가 렌더링하는 것과 동일한 입력입니다.

Mermaid 다이어그램은 ELK 레이아웃을 포함한 실제 브라우저 엔진을 사용합니다. 정적 HTML에는 읽을 수 있는 다이어그램 소스가 유지됩니다. 클라이언트는 `MermaidDiagram`을 등록하고 아일랜드가 화면에 표시될 때 엔진을 로드합니다. 유효하지 않은 다이어그램은 오류를 표시하고 소스를 그대로 유지합니다. 공유 헬퍼는 `@omnitron-dev/lumen-ast/diagrams`에서 사용할 수 있습니다. SVG 렌더링에는 브라우저 DOM이 필요하며, PDF 및 Markdown 내보내기는 현재 다이어그램 소스를 그대로 유지합니다. 구두점이 포함된 레이블은 `A["Infrastructure (Docker / bare-metal)"]`처럼 따옴표로 묶어 작성하세요. Mermaid 이스케이프 코드는 HTML `&` 접두사 없이 `#quot;` 또는 `#40;`를 사용합니다. 좁은 화면에서는 다이어그램을 가로로 스크롤하거나 소스를 펼쳐서 확인하세요.

## 파일 트리 {#file-trees}

디렉터리 레이아웃에는 내장 파일 트리 블록을 사용하세요. 파일 이름은 인라인 코드로, 설명은 일반 Markdown으로 작성합니다. Lumen 0.4.8부터 하위 항목이 있는 폴더는 키보드로 접근 가능한 기본 펼치기/접기 컨트롤을 사용하며 기본적으로 펼쳐진 상태로 시작합니다.

:::filetree{title="my-service/"}
- `src/` — 애플리케이션 소스
  - `main.ts` — 진입점
  - `modules/`
    - `users.module.ts` — 기능 모듈
- `package.json` — 의존성 및 명령어
:::

이 트리를 재현하려면 아래 Markdown을 복사하세요.

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

이 블록은 정적 HTML로 렌더링됩니다. 중첩된 목록, 파일 이름 및 주석은 검색, Markdown, PDF 내보내기에서도 읽을 수 있는 상태로 유지되며, 파일은 가짜 링크로 변환되지 않습니다. 이는 Lumen 빌드 지시문입니다. Prism ResearchEditor는 이를 불투명한 소스(opaque source)로 보존하며, 독립 실행형 ResearchDocument 리더는 파일 트리를 렌더링하는 대신 알 수 없는 지시문으로 보고합니다.

## 선택적 React 아일랜드 {#selective-react-islands}

PDX 위젯은 리터럴 props를 선언합니다. 사이트의 클라이언트 진입점은 `LumenShell`에 React 컴포넌트를 등록하고, 공유 포털 런타임은 선언된 트리거 시점에 이를 활성화합니다.

```jsx
<ApiExplorer hydrate="load" />
```

이 사이트의 [API 탐색기](../reference/api-index.mdx)는 생성된 공개 내보내기 인벤토리를 기반으로 동작하는 아일랜드입니다. 문서의 나머지 부분은 서버에서 렌더링되며 JavaScript 없이도 읽을 수 있습니다.

지원되는 활성화 트리거는 `load`, `idle`, `visible`, `interaction`입니다. Props는 `@omnitron-dev/lumen-ast/islands`를 통해 SSR과 브라우저가 공유하는 엄격한 JSON 경계를 통과합니다. 지원되지 않는 값, 순환 참조, 크기 제한을 초과하는 props는 명시적으로 실패하며 다른 값으로 조용히 변환되지 않습니다. 임의의 문서 표현식은 애플리케이션 코드가 아닙니다. 신뢰할 수 있는 클라이언트 진입점에서 애플리케이션 컴포넌트를 가져와 등록하세요.

## 컴포넌트 소스 {#component-source}

신뢰할 수 있는 React 미리보기와 이를 구현하는 정확한 모듈을 나란히 유지하려면 `@omnitron-dev/lumen-ui/blocks`의 `ComponentExample`을 사용하세요.

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="버전 요구 사항"}
`ComponentExample`, 기본 Source 펼치기/접기 및 Reset 컨트롤은 Lumen 0.4.8부터 사용할 수 있습니다. 미리보기 오류 격리, 점진적 구문 강조 및 `@omnitron-dev/lumen-ast/highlight` 진입점은 Lumen 0.4.9 이상이 필요합니다.
:::

Source는 네이티브 펼치기/접기 컨트롤을 사용하며 하이드레이션 전에도 읽을 수 있습니다. Reset은 Source를 열어 둔 상태로 미리보기를 다시 마운트합니다. 클라이언트 렌더링 오류는 미리보기 영역 안에 격리되므로 Source와 Reset을 계속 사용할 수 있습니다. 복사 컨트롤은 원본 텍스트, 주석 및 줄바꿈을 그대로 유지합니다. [Prism 카탈로그](../frontend/prism/components.md)도 동일한 프레임을 사용합니다.

`CodeBlock`은 소스가 화면에 표시될 때 라이트 및 다크 구문 색상을 추가합니다. 이는 `highlightCode`와 리터럴 토큰 타입을 내보내고 요청된 언어 문법을 필요 시 로드하는 브라우저 안전 진입점 `@omnitron-dev/lumen-ast/highlight`를 사용합니다. TypeScript 컴파일러와 Twoslash는 클라이언트 번들에 포함되지 않습니다. 알 수 없는 언어는 일반 텍스트로 유지되며, 문법 다운로드에 실패하면 전체 소스 옆에 상태가 표시됩니다.

0.4.12부터 구문 색상은 머신 부하와 무관하게 일관되게 동작합니다. 토큰화는 최대 2,500줄(더 큰 블록의 경우 처음 400줄), 줄당 2,048자, 총 131,072자의 결정적 입력 예산을 사용합니다. 예산을 초과하는 첫 번째 줄 직전에서 중단하고 해당 줄과 이후의 모든 소스는 일반 텍스트로 유지합니다. 복사할 때는 항상 전체 원본 소스와 줄 끝 문자가 유지됩니다.

## 추론된 타입 검사 {#inspect-inferred-types}

`typescript twoslash` 코드 블록은 실제 TypeScript 언어 서비스에 분석을 요청합니다. 캐럿(`^?`)은 바로 윗줄의 심볼을 가리킵니다.

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

위의 주석은 이 사이트의 빌드 과정에서 생성된 것이며, 손으로 직접 작성한 타입 레이블이 아닙니다. 분석은 독립 실행형 가상 파일에서 컴파일러에 패키징된 표준 라이브러리를 사용하며, 코드를 실행하거나 이 웹사이트의 워크스페이스 의존성을 가져오지 않습니다.

## 수식이 포함된 문서 {#mathematical-documents}

$E = mc^2$ 같은 인라인 수식과 디스플레이 수식 블록은 KaTeX를 사용합니다.

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

이 사이트의 클라이언트 진입점은 `@omnitron-dev/prism/components/research/styles.css`를 가져오므로, Vite가 공유 수식 스타일시트와 해당 폰트를 다른 로컬 에셋과 함께 게시합니다. 별도의 폰트 CDN이 필요하지 않습니다.

논문이나 문서를 PDF로 출력하려면 `pdf.paperSections`에 원하는 문서 ID 또는 소스 경로를 설정한 다음 아래 명령을 실행하세요.

```bash
lumen pdf --outDir papers
```

이 명령은 오프라인 Typst 컴파일러를 사용하여 선택된 공개 문서당 하나의 PDF를 작성합니다. 출력 디렉터리는 필수이며, 공개 선택 항목이 비어 있거나 알 수 없는 `pdf.paperSections` 항목이 있으면 컴파일 전에 실패합니다. 해당 디렉터리 내 PDF 파일 이름은 문서 ID로 결정되며, 절대 경로와 경로 순회(traversal)는 거부됩니다. 지원되지 않는 수식 명령은 명시적으로 실패합니다. HTML `katexMacros`는 PDF 매크로를 정의하지 않으며, 다이어그램 블록은 PDF 출력에서 소스를 그대로 유지합니다.

공개 문서 ID, 라우트 및 수학 객체 ID의 TypeScript 유니온 타입을 내보내려면 `lumen types --outDir generated`를 사용하세요. 의도적으로 비어 있는 코퍼스는 `never` 유니온을 생성합니다. 두 내보내기 명령 모두 파싱 오류를 거부하고 Lumen의 검증된 게시자(publisher)를 통해 이전 생성 결과 전체를 원자적으로 교체합니다. 컴파일에 실패하면 이전 출력이 보존됩니다. 각 내보내기에는 정적 사이트의 출력 디렉터리 및 그 상위/하위 디렉터리와 분리된 전용 디렉터리를 사용하세요.

구성된 소스 디렉터리(기본값은 `docs`)는 반드시 존재해야 합니다. `pagesDir`에만 콘텐츠가 있는 사이트를 포함하여 비어 있을 수는 있지만, 명시적으로 구성된 pages 디렉터리 역시 존재해야 합니다. 디렉터리가 없으면 빈 코퍼스가 아니라 오류로 처리됩니다.

## 격리된 예제 실행 {#run-an-isolated-example}

이 JavaScript 스니펫은 권한이 없는(capability-free) QuickJS 런타임을 탑재한 전용 브라우저 워커 내부에서 실행됩니다. 네트워크, DOM, 파일 시스템 또는 호스트 자격 증명에 접근할 수 없습니다. 스니펫을 편집해도 이 로컬 예제만 변경되며 Omnitron 서비스를 호출하지 않습니다.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

위 에디터는 이 PDX 위젯의 리터럴 `code` 값으로 시작합니다.

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

초기 표현식을 실행하면 `[2, 4, 6]`이 생성됩니다. 곱하는 값을 변경하고 다시 실행해 보세요. 표현식을 초기화하려면 페이지를 새로고침하세요. 타임아웃이나 잘못된 표현식은 결과 영역에 표시되며, 이후 실행 시 새로운 실행 컨텍스트에서 시작됩니다.

## 넓은 콘텐츠 읽기 {#reading-wide-content}

코드, 테이블, 다이어그램 및 API 심볼 목록은 각자 고유한 네이티브 스크롤을 유지합니다. 내부 스크롤바는 얇게 유지되며 레이아웃을 변경하지 않고 마우스를 올리거나 키보드 포커스 시 나타납니다. 터치 및 고대비 모드에서는 기본 가시성이 유지됩니다. Tab 키로 코드 블록, 테이블 또는 다이어그램으로 이동한 다음 화살표 키로 스크롤하세요. 파일 트리는 기존의 펼치기/접기 컨트롤을 사용합니다. 정적 HTML은 클라이언트 JavaScript 없이도 사용할 수 있습니다.

Markdown 테이블에서 대시(`---`) 줄은 열 헤더를 구분합니다. 숫자 열을 오른쪽 정렬하려면 끝에 콜론(`:`)을 추가하고, 가운데 정렬하려면 양쪽 끝에 콜론을 붙이세요. 이 매뉴얼에는 HTML과 PDF에서 이러한 정렬 선택을 보존하는 Lumen 렌더러 수정 사항이 반영되어 있습니다. Markdown 미러는 원래의 정렬 구문을 유지합니다. [패키지 목록](../reference/packages.md)에서 해당 테이블을 확인할 수 있습니다.

## 결과 검증 {#verify-the-result}

작성하는 동안 `lumen check`를 실행한 다음 실제로 빌드하고 출력 결과를 검사하세요. 파서가 위젯을 수락했다고 해서 등록된 컴포넌트가 로드되었다는 증거는 아니므로 프로덕션 미리보기에서 직접 동작을 확인하세요. 키보드 포커스, 좁은 뷰포트 및 라이트/다크 색상 테마를 모두 점검하세요.

## 프로그래밍 방식의 AST 및 UI 진입점 {#programmatic-ast-and-ui}

커스텀 빌드 도구, 에디터 및 대화형 아일랜드는 CLI를 호출하지 않고도 기본 AST 컴파일러와 UI 프리미티브를 직접 사용할 수 있습니다.

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 참고 {#see-also}

- [아키텍처 및 검증 경계](./architecture.md)
- [동작 쇼케이스](./showcase.md)
- [사용 사례](./use-cases.md)
- [이 사이트의 빌드](./this-site.md)
