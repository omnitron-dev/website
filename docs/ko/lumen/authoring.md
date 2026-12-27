---
id: "ko/lumen/authoring"
slug: "/ko/docs/lumen/authoring"
title: "Lumen으로 문서 작성하기"
description: "링크, 탭, 실행 가능한 예제, 수식 및 다이어그램을 포함한 Lumen 페이지를 작성합니다."
locale: "ko"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Lumen으로 문서 작성하기 {#authoring-with-lumen}

문서는 정적 HTML 상태에서도 유용하게 읽힐 수 있도록 유지해야 합니다. 상호작용이 독자의 결과 확인에 도움이 되는 곳에만 아일랜드(island)를 추가하세요.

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

선행 슬래시를 붙이면 `slug`가 사이트의 절대 라우트가 됩니다. 상대 `slug`는 문서 디렉터리를 기준으로 해석되며, `index.md`는 상위 라우트를 사용합니다. `id`는 코퍼스와 사이드바에서 문서를 식별하는 이름으로, 공개 라우트와는 별개입니다.

다른 페이지나 외부 독자가 링크에 의존하는 경우 명시적인 제목 ID를 사용하세요. 동일한 자동 생성 제목이 반복되면 고유한 숫자 접미사가 붙습니다. 중복된 명시적 ID는 오류로 처리됩니다.

## 하나의 소스, 다양한 리더 {#one-source-multiple-readers}

:::note{title="계약 내용을 명확히 유지하세요"}
상태 소유권, 사전 조건, 실패 시 동작 및 정리 방법을 예제 바로 옆에 함께 명시하세요. 검색 기능과 에이전트 내보내기도 동일한 공개 문서 트리를 참조합니다.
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

다이어그램 아래의 **Diagram source**를 열면 Mermaid 입력 소스를 확인할 수 있습니다. 이는 브라우저가 실제로 렌더링하는 입력과 동일합니다.

Mermaid 다이어그램은 ELK 레이아웃을 포함해 실제 브라우저 엔진을 사용합니다. 정적 HTML은 읽을 수 있는 다이어그램 소스를 보존합니다. 클라이언트는 `MermaidDiagram`을 등록하고 아일랜드가 화면에 표시될 때 엔진을 로드합니다. 잘못된 다이어그램은 오류를 표시하고 소스를 그대로 유지합니다. 공유 헬퍼는 `@omnitron-dev/lumen-ast/diagrams`에서 제공됩니다. SVG 렌더링에는 브라우저 DOM이 필요하며, PDF 및 Markdown 내보내기에서는 현재 다이어그램 소스를 그대로 유지합니다. 문장 부호가 포함된 레이블은 `A["Infrastructure (Docker / bare-metal)"]`처럼 따옴표로 감싸세요. Mermaid 이스케이프 코드는 HTML `&` 접두사 없이 `#quot;` 또는 `#40;`을 사용합니다. 좁은 화면에서는 다이어그램을 가로로 스크롤하거나 소스를 펼쳐서 확인할 수 있습니다.

## 파일 트리 {#file-trees}

디렉터리 구조를 나타낼 때는 내장 파일 트리 블록을 사용하세요. 파일 이름은 인라인 코드로, 설명은 일반 Markdown으로 작성합니다. Lumen 0.4.8부터는 하위 항목이 있는 폴더에 키보드로 접근 가능한 기본 펼치기/접기 컨트롤이 제공되며, 초기 상태는 펼쳐져 있습니다.

:::filetree{title="my-service/"}
- `src/` — 애플리케이션 소스
  - `main.ts` — 진입점
  - `modules/`
    - `users.module.ts` — 기능 모듈
- `package.json` — 의존성 및 명령어
:::

동일한 트리를 재현하려면 아래 Markdown을 복사하세요:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

이 블록은 정적 HTML로 렌더링됩니다. 중첩 목록, 파일 이름 및 주석은 검색, Markdown 및 PDF 내보내기에서도 그대로 읽을 수 있으며, 파일이 가짜 링크로 변환되지 않습니다. 이는 Lumen 빌드 지시문입니다. Prism ResearchEditor는 이를 불투명(opaque) 소스로 보존하지만, 독립형 ResearchDocument 리더는 파일 트리를 렌더링하는 대신 알 수 없는 지시문으로 보고합니다.

## 선택적 React 아일랜드 {#selective-react-islands}

PDX 위젯은 리터럴 props를 선언합니다. 사이트의 클라이언트 진입점은 해당 React 컴포넌트를 `LumenShell`에 등록하고, 공유 포털 런타임이 선언된 트리거 시점에 이를 활성화합니다.

```jsx
<ApiExplorer hydrate="load" />
```

이 사이트의 [API 탐색기](../reference/api-index.mdx)는 생성된 공개 내보내기 인벤토리를 기반으로 동작하는 실제 아일랜드입니다. 문서의 나머지 부분은 서버에서 렌더링되며 JavaScript 없이도 읽을 수 있습니다.

지원되는 활성화 트리거는 `load`, `idle`, `visible`, `interaction`입니다. Props는 `@omnitron-dev/lumen-ast/islands`를 통해 SSR과 브라우저가 공유하는 엄격한 JSON 경계를 거칩니다. 지원되지 않는 값, 순환 참조, 크기 제한을 초과하는 props는 다른 값으로 조용히 변환되지 않고 명시적으로 실패합니다. 임의의 문서 표현식은 애플리케이션 코드가 아닙니다. 신뢰할 수 있는 클라이언트 진입점에서 애플리케이션 컴포넌트를 가져와 등록하세요.

## 컴포넌트 소스 {#component-source}

신뢰할 수 있는 React 미리보기를 이를 구현한 정확한 모듈 옆에 함께 표시하려면 `@omnitron-dev/lumen-ui/blocks`의 `ComponentExample`을 사용하세요:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="버전 요구 사항"}
`ComponentExample`과 기본 제공 Source 펼치기/접기 및 Reset 컨트롤은 Lumen 0.4.8부터 사용할 수 있습니다. 미리보기 오류 격리, 점진적 구문 강조, 그리고 `@omnitron-dev/lumen-ast/highlight` 진입점은 Lumen 0.4.9 이상이 필요합니다.
:::

Source는 기본 펼치기/접기 컨트롤을 사용하며 하이드레이션 전에도 읽을 수 있습니다. Reset은 Source를 열어 둔 상태로 미리보기를 다시 마운트합니다. 클라이언트 렌더링 오류가 발생해도 미리보기 영역 내부에 격리되므로 Source와 Reset을 계속 사용할 수 있습니다. 복사 컨트롤은 원본 텍스트, 주석 및 줄바꿈을 그대로 보존합니다. [Prism 카탈로그](../frontend/prism/components.md)에서도 동일한 프레임을 사용합니다.

`CodeBlock`은 소스가 화면에 보일 때 라이트 및 다크 테마의 구문 색상을 적용합니다. 브라우저에서 안전하게 동작하는 `@omnitron-dev/lumen-ast/highlight` 진입점을 사용하며, 이 진입점은 `highlightCode`와 리터럴 토큰 타입을 내보내고 요청된 언어 문법을 온디맨드로 로드합니다. TypeScript 컴파일러와 Twoslash는 클라이언트 번들에 포함되지 않습니다. 알 수 없는 언어는 일반 텍스트로 유지되며, 문법 다운로드에 실패하면 전체 소스 옆에 상태가 표시됩니다.

0.4.12부터 구문 색상은 머신 부하와 무관하게 일정하게 적용됩니다. 토큰화는 결정론적 입력 예산을 사용합니다. 최대 2,500줄(더 큰 블록의 경우 처음 400줄), 줄당 2,048자, 총 131,072자까지 처리합니다. 예산을 초과하는 첫 번째 줄 직전에서 중단되며, 해당 줄과 그 이후의 모든 소스는 일반 텍스트로 유지됩니다. 복사 기능은 항상 전체 원본 소스와 줄 끝 문자를 그대로 유지합니다.

## 추론된 타입 확인 {#inspect-inferred-types}

`typescript twoslash` 코드 펜스는 실제 TypeScript 언어 서비스에 분석을 요청합니다. 캐럿(`^`)은 앞선 줄의 심볼을 가리킵니다:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

위 주석은 이 사이트를 빌드하는 동안 생성된 것으로, 직접 작성한 타입 레이블이 아닙니다. 분석은 독립된 가상 파일 내에서 컴파일러에 패키징된 표준 라이브러리를 사용하며, 코드를 실행하거나 이 웹사이트의 워크스페이스 의존성을 가져오지 않습니다.

## 수식 문서 {#mathematical-documents}

$E = mc^2$ 같은 인라인 수식과 디스플레이 수식에는 KaTeX를 사용합니다:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

이 사이트의 클라이언트 진입점은 `@omnitron-dev/prism/components/research/styles.css`를 가져오므로, Vite가 공유 수식 스타일시트와 글꼴을 다른 로컬 에셋과 함께 번들링해 제공합니다. 별도의 글꼴 CDN은 필요하지 않습니다.

논문이나 문서를 PDF로 출력하려면 `pdf.paperSections`에 원하는 문서 ID 또는 소스 경로를 설정한 뒤 다음 명령을 실행하세요:

```bash
lumen pdf --outDir papers
```

이 명령은 오프라인 Typst 컴파일러를 사용하여 선택된 공개 문서마다 하나의 PDF를 생성합니다. 출력 디렉터리는 필수이며, 선택된 공개 문서가 비어 있거나 알 수 없는 `pdf.paperSections` 항목이 있으면 컴파일 전에 실패합니다. 해당 디렉터리 내의 PDF 파일 이름은 문서 ID에 따라 결정되며, 절대 경로와 경로 순회(traversal)는 거부됩니다. 지원되지 않는 수식 명령은 명시적으로 실패합니다. HTML용 `katexMacros`는 PDF 매크로를 정의하지 않으며, 다이어그램 블록은 PDF 출력에서 소스를 그대로 유지합니다.

공개 문서 ID, 라우트 및 수식 객체 ID의 TypeScript 유니온 타입을 내보내려면 `lumen types --outDir generated`를 사용하세요. 의도적으로 비워 둔 코퍼스는 `never` 유니온을 생성합니다. 두 내보내기 명령 모두 파싱 오류를 거부하며, Lumen의 검증된 퍼블리셔를 통해 이전 생성물 전체를 교체합니다. 컴파일에 실패하면 이전 출력이 그대로 보존됩니다. 각 내보내기에는 정적 사이트 출력 및 그 상위·하위 디렉터리와 분리된 전용 디렉터리를 사용하세요.

설정된 소스 디렉터리(기본값 `docs`)는 반드시 존재해야 합니다. `pagesDir`에만 콘텐츠가 있는 사이트를 포함하여 디렉터리가 비어 있을 수는 있지만, 명시적으로 설정한 pages 디렉터리 역시 반드시 존재해야 합니다. 디렉터리가 누락된 경우는 빈 코퍼스가 아니라 오류로 처리됩니다.

## 격리된 예제 실행 {#run-an-isolated-example}

이 JavaScript 스니펫은 권한이 없는(capability-free) QuickJS 런타임을 탑재한 전용 브라우저 워커 내부에서 실행됩니다. 네트워크, DOM, 파일 시스템 또는 호스트 자격 증명에 접근할 수 없습니다. 스니펫을 수정해도 이 로컬 예제만 변경되며 Omnitron 서비스를 호출하지 않습니다.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

위 편집기는 이 PDX 위젯의 리터럴 `code` 값으로 시작합니다:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

초기 표현식을 실행하면 `[2, 4, 6]`이 출력됩니다. 배수를 변경하고 다시 실행해 보세요. 표현식을 초기화하려면 페이지를 새로고침하면 됩니다. 타임아웃이나 잘못된 표현식은 결과 영역에 표시되며, 이후 실행 시에는 새로운 실행 컨텍스트로 시작합니다.

## 넓은 콘텐츠 읽기 {#reading-wide-content}

코드, 표, 다이어그램 및 API 심볼 목록은 각자 고유한 기본 스크롤을 유지합니다. 내부 스크롤바는 얇게 표시되며 레이아웃을 변경하지 않고 마우스 오버나 키보드 포커스 시에만 나타납니다. 터치 및 고대비 모드에서는 기본 가시성이 유지됩니다. Tab 키로 코드 블록, 표 또는 다이어그램으로 이동한 다음 화살표 키로 스크롤할 수 있으며, 파일 트리는 기존의 펼치기/접기 컨트롤을 사용합니다. 정적 HTML은 클라이언트 JavaScript 없이도 사용할 수 있습니다.

Markdown 표에서 대시(`-`) 줄은 열 헤더를 구분합니다. 숫자 열을 오른쪽 정렬하려면 끝에 콜론(`:`)을 추가하고, 가운데 정렬하려면 양쪽 끝에 콜론을 추가하세요. 이 매뉴얼에는 이러한 정렬 설정을 HTML과 PDF 모두에서 보존하는 Lumen 렌더러 수정 사항이 반영되어 있으며, Markdown 미러에서도 원래 정렬이 유지됩니다. [패키지 목록](../reference/packages.md)에서 해당 표를 확인할 수 있습니다.

## 결과 검증 {#verify-the-result}

문서를 작성하는 동안 `lumen check`를 실행한 다음, 실제로 빌드하고 출력 결과를 확인하세요. 파서가 위젯을 수락했다고 해서 등록된 컴포넌트가 정상적으로 로드되었다는 의미는 아니므로 프로덕션 미리보기에서 직접 동작을 테스트해야 합니다. 키보드 포커스, 좁은 뷰포트, 그리고 라이트/다크 컬러 테마를 모두 점검하세요.

## 프로그래밍 방식의 AST 및 UI 진입점 {#programmatic-ast-and-ui}

커스텀 빌드 도구, 편집기 및 대화형 아일랜드는 CLI를 호출하지 않고도 기반 AST 컴파일러와 UI 프리미티브를 직접 사용할 수 있습니다:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)`는 0 기반 반개방(half-open) UTF-16 범위(`LumenTextRange`)를 양방향(`'text'` → `'source'` 또는 `'source'` → `'text'`)으로 매핑합니다. 이 함수는 CRLF/CR → LF 줄 끝 정규화만 허용하며, 위치 정보가 누락되었거나 텍스트가 변환되었거나 범위가 유효하지 않거나 경계가 CRLF/서로게이트 쌍을 분할하는 경우에는 `{ kind: 'unavailable', reason }`을 반환합니다.

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## 참고 항목 {#see-also}

- [아키텍처 및 검증 경계](./architecture.md)
- [동작 쇼케이스](./showcase.md)
- [사용 사례](./use-cases.md)
- [이 사이트의 빌드 구성](./this-site.md)
