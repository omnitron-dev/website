---
id: "ko/lumen/authoring"
slug: "/ko/docs/lumen/authoring"
title: "Lumen으로 문서 작성하기"
description: "링크, 탭, 실행 가능한 예제, 수식 및 다이어그램을 포함하여 Lumen 페이지를 작성합니다."
locale: "ko"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Lumen으로 문서 작성하기 {#authoring-with-lumen}

문서는 정적 HTML로도 유용하게 읽힐 수 있도록 유지하십시오. 독자가 결과를 직접 확인하는 데 상호작용이 도움이 되는 부분에만 아일랜드(island)를 추가합니다.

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

선행 슬래시(`/`)를 사용하면 `slug`가 절대 사이트 라우트가 됩니다. 상대 `slug`는 문서 디렉터리를 기준으로 해석됩니다. `index.md`는 상위 라우트를 사용합니다. `id`는 코퍼스(corpus)와 사이드바에서 문서를 식별하는 이름으로, 공개 라우트와는 별개입니다.

다른 페이지나 외부 독자가 링크를 참조하는 경우에는 명시적인 제목 ID를 사용하십시오. 중복되는 자동 생성 제목에는 고유한 숫자 접미사가 붙습니다. 중복된 명시적 ID는 오류로 처리됩니다.

### 프론트매터 스키마 및 접근 권한 프로젝션 {#frontmatter-and-access}

`LumenFrontmatterSchema`(`@omnitron-dev/lumen-ast`, 하드 제한: `MAX_DOCUMENT_BYTES` = `10 MiB`, `MAX_FRONTMATTER_BYTES` = `64 KiB`)는 `id`, `title`, `description`, `status`, `version`, `tags`, `relations`(`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`(`'public' | 'internal' | 'confidential'`), `sidebar_position`, `sidebar_label`, `paper`, `authors`, `abstract`, `keywords`, `hide_table_of_contents`, `slug`, `custom_edit_url`을 검증합니다(`.passthrough()`가 적용되어 `locale`과 같은 추가 키도 코퍼스 로더로 전달됩니다).

접근 권한 프로젝션(access projection)은 `defaultDocRoleHierarchy`(`anonymous` `0` < `staff` `10` < `security_officer` `20` < `admin` `30`)와 `defaultRoleGrants`(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`)를 사용하며, 인식되지 않는 값이 지정되면 `FRONTMATTER_INVALID_ACCESS` 오류와 함께 fail-closed 방식으로 차단합니다. `access` 또는 `data-access` 속성을 사용하여 개별 제목이나 블록의 접근을 제한할 수도 있습니다. 제목의 접근을 제한하면 HTML, 검색 또는 Markdown 내보내기 전에 해당 섹션 전체와 중첩된 하위 섹션이 모두 제거됩니다.

## 하나의 소스, 다양한 리더 {#one-source-multiple-readers}

Lumen은 `:::<kind>{title="..."}` 구문을 사용하여 여섯 가지 내장 콜아웃(admonition) 유형(`ADMONITION_KINDS`: `note`, `tip`, `warning`, `danger`, `info`, `caution`)을 지원합니다:

:::note{title="계약을 명확하게 표시하기"}
상태 소유권, 사전 조건, 실패 시 동작 및 정리(cleanup) 방법을 예제 바로 옆에 함께 명시하십시오. 검색 인덱스와 에이전트 내보내기도 동일한 공개 문서 트리를 참조합니다.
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

다이어그램 아래의 **다이어그램 소스**를 열면 Mermaid 입력을 확인할 수 있습니다. 이는 브라우저가 렌더링하는 것과 동일한 입력입니다.

Mermaid 다이어그램은 ELK 레이아웃을 포함한 실제 브라우저 엔진을 사용합니다. 정적 HTML에는 읽을 수 있는 형태의 다이어그램 소스가 유지됩니다. 클라이언트는 `MermaidDiagram`을 등록하고 아일랜드가 화면에 표시될 때 엔진을 로드합니다. 유효하지 않은 다이어그램은 오류를 표시하고 소스를 그대로 유지합니다. 공유 헬퍼는 `@omnitron-dev/lumen-ast/diagrams`에서 제공됩니다. SVG 렌더링에는 브라우저 DOM이 필요하며, PDF 및 Markdown 내보내기에서는 현재 다이어그램 소스가 그대로 유지됩니다. 구두점이 포함된 레이블은 `A["Infrastructure (Docker / bare-metal)"]`처럼 따옴표로 감싸십시오. Mermaid 이스케이프 코드는 HTML `&` 접두사 없이 `#quot;` 또는 `#40;`을 사용합니다. 좁은 화면에서는 다이어그램을 가로로 스크롤하거나 소스를 펼쳐서 확인할 수 있습니다.

## 파일 트리 {#file-trees}

디렉터리 구조를 표현할 때는 내장 파일 트리 블록을 사용하십시오. 파일 이름은 인라인 코드로, 설명은 일반 Markdown으로 작성합니다. Lumen 0.4.8부터 하위 항목이 있는 폴더는 키보드 접근성이 보장되는 기본 접기/펼치기(disclosure) 컨트롤을 사용하며 기본적으로 펼쳐진 상태로 시작합니다.

:::filetree{title="my-service/"}
- `src/` — 애플리케이션 소스
  - `main.ts` — 진입점
  - `modules/`
    - `users.module.ts` — 기능 모듈
- `package.json` — 의존성 및 명령어
:::

트리를 재현하려면 다음 Markdown을 복사하십시오:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

이 블록은 정적 HTML로 렌더링됩니다. 중첩 목록, 파일 이름, 주석은 검색, Markdown 및 PDF 내보내기에서도 읽을 수 있는 상태로 유지되며, 파일은 가짜 링크로 변환되지 않습니다. 이는 Lumen 빌드 지시문입니다. Prism ResearchEditor는 이를 불투명(opaque) 소스로 보존하며, 독립형 ResearchDocument 리더는 파일 트리를 렌더링하는 대신 알 수 없는 지시문으로 보고합니다.

## 선택적 React 아일랜드 {#selective-react-islands}

PDX 위젯은 리터럴 props를 선언합니다. 사이트의 클라이언트 진입점이 해당 React 컴포넌트를 `LumenShell`에 등록하면, 공유 포털 런타임이 선언된 트리거 시점에 이를 활성화합니다.

```jsx
<ApiExplorer hydrate="load" />
```

이 사이트의 [API 탐색기](../reference/api-index.mdx)는 생성된 공개 export 인벤토리를 기반으로 동작하는 실제 아일랜드입니다. 문서의 나머지 부분은 서버에서 렌더링되며 JavaScript 없이도 읽을 수 있습니다.

지원되는 활성화 트리거는 `load`, `idle`, `visible`, `interaction`, 그리고 사용자 정의 DOM 이벤트 트리거(`on<event>`, 예: `onopen-inspector`, `setupEventTrigger` 기반)입니다.
Props는 `@omnitron-dev/lumen-ast/islands`를 통해 SSR과 브라우저가 공유하는 엄격한 JSON 경계를 통과합니다(`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, 최대 `64`단계 중첩). 지원되지 않는 값, 순환 참조, 크기 제한을 초과하는 props는 다른 값으로 조용히 변환되지 않고 명시적으로 실패합니다. 임의의 문서 표현식은 애플리케이션 코드가 아닙니다. 신뢰할 수 있는 클라이언트 진입점에서 애플리케이션 컴포넌트를 import하고 등록하십시오.

## 컴포넌트 소스 {#component-source}

신뢰할 수 있는 React 미리보기를 이를 구현하는 정확한 모듈 바로 옆에 나란히 배치하려면 `@omnitron-dev/lumen-ui/blocks`의 `ComponentExample`을 사용하십시오:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="버전 요구 사항"}
`ComponentExample`과 기본 Source(소스) 펼치기 및 Reset(초기화) 컨트롤은 Lumen 0.4.8부터 사용할 수 있습니다. 미리보기 오류 격리, 점진적 구문 강조(syntax highlighting) 및 `@omnitron-dev/lumen-ast/highlight` 진입점은 Lumen 0.4.9 이상이 필요합니다.
:::

Source는 기본(native) disclosure 컨트롤을 사용하므로 하이드레이션(hydration) 이전에도 읽을 수 있습니다. Reset은 소스를 펼쳐진 상태로 유지하면서 미리보기만 다시 마운트합니다. 클라이언트 렌더링 오류는 미리보기 영역 내부에 격리되므로 Source와 Reset 컨트롤은 계속 사용할 수 있습니다. 복사 컨트롤은 원본 텍스트, 주석 및 줄바꿈을 그대로 보존합니다. [Prism 카탈로그](../frontend/prism/components.md)도 동일한 프레임을 사용합니다.

`CodeBlock`은 소스가 화면에 표시될 때 라이트/다크 구문 색상을 추가합니다. 이는 브라우저 안전(browser-safe) 진입점인 `@omnitron-dev/lumen-ast/highlight`를 사용하며, 이 진입점은 `highlightCode(code, language?, { signal? })`와 리터럴 토큰 타입을 내보내고 요청된 언어 문법을 온디맨드(on demand)로 로드합니다. `AbortSignal`을 전달하면 여러 호출자 간에 문법 다운로드를 공유하는 동시에, 페이지 이동이나 prop 변경으로 블록이 대체될 때 토큰화(tokenization)를 건너뜁니다(`CodeBlock`은 이펙트 스코프의 시그널을 자동으로 전달합니다). TypeScript 컴파일러와 Twoslash는 클라이언트 번들 외부에 유지됩니다. 알 수 없는 언어는 일반 텍스트로 유지되며, 문법 다운로드에 실패하면 전체 소스 옆에 상태 메시지가 표시됩니다.

0.4.12부터 구문 색상은 머신 부하와 무관하게 일정하게 동작합니다. 토큰화는 최대 2,500줄(더 큰 블록의 경우 처음 400줄), 줄당 2,048자, 총 131,072자라는 결정론적(deterministic) 입력 예산을 사용합니다. 예산을 초과하는 첫 번째 줄 직전에서 중단하고, 해당 줄과 그 이후의 모든 소스는 정확한 UTF-16 코드 단위와 `\n`/`\r\n`/`\r` 줄 끝 문자를 보존하는 단일 일반 텍스트 노드로 유지합니다. 복사를 실행하면 항상 전체 원본 소스와 줄 끝 문자가 그대로 유지됩니다. `LumenShell`의 복사 컨트롤 컨트롤러(`DocumentCode`)는 `WeakMap`을 통해 호스트 소유권을 점진적으로 추적하므로(관련 없는 DOM 제거 시 코드 블록을 다시 스캔하지 않음), `contenteditable="true"` 영역 내부에서는 복사 컨트롤을 숨기고 편집 모드가 종료되면 복원하며, `<pre>`가 교체되거나 `.lumen-doc` 안으로 이동할 때 복사 대상을 깔끔하게 업데이트합니다.

코드 블록은 매직 라인 주석(`@omnitron-dev/lumen-ast`의 `parseCodeDirectives`)도 지원합니다. `//`, `#` 또는 `/* */` 주석 안에서 `[!code highlight]`, `[!code ++]`(diff 추가), `[!code --]`(diff 삭제), `[!code focus]`를 사용할 수 있습니다.

## 추론된 타입 검사하기 {#inspect-inferred-types}

`typescript twoslash` 코드 펜스(fence)는 실제 TypeScript 언어 서비스에 분석을 요청합니다. 캐럿(`^`)은 바로 앞 줄에 있는 심볼을 가리킵니다:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

위의 타입 주석은 이 사이트의 빌드 과정에서 생성된 것으로, 수동으로 작성된 타입 레이블이 아닙니다. 분석에는 독립적인 가상 파일에서 컴파일러에 패키징된 표준 라이브러리가 사용되며, 코드를 직접 실행하거나 이 웹사이트의 워크스페이스 의존성을 import하지 않습니다.

## 수학 문서 {#mathematical-documents}

$E = mc^2$ 같은 인라인 수식과 디스플레이 수식 블록은 KaTeX를 사용합니다:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

이 사이트의 클라이언트 진입점이 `@omnitron-dev/prism/components/research/styles.css`를 import하므로 Vite가 공유 수식 스타일시트와 해당 폰트를 다른 로컬 에셋과 함께 게시합니다. 별도의 폰트 CDN은 필요하지 않습니다.

### 형식 수학 환경 및 스마트 상호 참조 {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast`는 열 가지 형식 수학 환경 타입(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`)과 `id`, `title`, `status`(`MATH_STATUS_VALUES`: `verified`, `draft`, `axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`, `of`/`for`, `access` 속성을 지원합니다. `MathNumberingEngine`, `resolveProofLink`, `generateMathAnchor`, `QED_SYMBOL`이 문서 전반의 자동 번호 매기기와 증명 링크 연결을 처리합니다.

인라인 **스마트 상호 참조**(`@<domain>:<target>`, 예: `@thm:spectral-decomp` 또는 `@api:CorpusGraph#resolveAnchor`)는 `parseSmartRef`와 `splitTextWithSmartRefs`(`SMART_REF_PATTERN`)에 의해 파싱되어 코퍼스 그래프를 기준으로 해석됩니다.

논문(paper)을 생성하려면 `pdf.paperSections`에 원하는 문서 ID 또는 소스 경로를 설정한 다음 아래 명령을 실행하십시오:

```bash
lumen pdf --outDir papers
```

이 명령은 오프라인 Typst 컴파일러(`@omnitron-dev/lumen-ast/typst`의 `compileTypst(ast, options)`)를 사용하여 선택된 공개 문서당 하나의 PDF를 출력합니다. `PdfOptions` / `TypstOptions`로 `paperSize`(기본값 `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, 사용자 정의 `fontData`(최대 `16`개 파일 / `32 MiB`), `timeoutMs`(기본값 `30_000`, 최대 `120_000`), `signal`을 구성할 수 있습니다. 번들된 오프라인 폰트는 `NewCM10-*`, `NewCMMath-Regular.otf`, `DejaVuSansMono.ttf`이며, 하드 제한으로 Typst 소스는 `2 MiB`, 생성되는 PDF는 `64 MiB`, 개별 수식은 `32 KiB`, 동시 작업 수는 `4`개 워커로 제한됩니다. 출력 디렉터리는 필수이며, 공개 문서 선택이 비어 있거나 알 수 없는 `pdf.paperSections` 항목이 있으면 컴파일 전에 실패합니다. 해당 디렉터리 내의 PDF 파일 이름은 문서 ID에 따라 결정되며, 절대 경로와 상위 경로 탐색(traversal)은 거부됩니다. 지원되지 않는 수학 명령어는 명시적으로 실패합니다. HTML `katexMacros`는 PDF 매크로를 정의하지 않으며, 다이어그램 블록은 PDF 출력에서 소스를 그대로 유지합니다.

`lumen types --outDir generated`를 사용하면 공개 문서 ID, 라우트, 수학 객체 ID의 TypeScript 유니온 타입을 내보낼 수 있습니다. 의도적으로 비어 있는 코퍼스는 `never` 유니온을 생성합니다. 두 내보내기 명령어 모두 파싱 오류가 있으면 거부되며, Lumen의 검증된 퍼블리셔(verified publisher)를 통해 이전 생성 결과 전체를 교체합니다. 컴파일에 실패하면 이전 출력이 그대로 보존됩니다. 각 내보내기에는 정적 사이트 출력이나 그 상위 또는 하위 디렉터리와 분리된 전용 디렉터리를 사용하십시오.

구성된 소스 디렉터리(기본값 `docs`)는 반드시 존재해야 합니다. `pagesDir`에만 콘텐츠가 있는 사이트를 포함하여 비어 있을 수는 있지만, 명시적으로 구성된 페이지 디렉터리 역시 반드시 존재해야 합니다. 디렉터리가 누락된 것은 빈 코퍼스가 아니라 오류로 처리됩니다.

## 격리된 예제 실행하기 {#run-an-isolated-example}

이 JavaScript 스니펫은 기능 권한이 없는(capability-free) QuickJS 런타임을 갖춘 전용 브라우저 워커 내부에서 실행됩니다. 네트워크, DOM, 파일 시스템 또는 호스트 자격 증명에 접근할 수 없습니다. 스니펫을 편집해도 이 로컬 예제만 변경되며 Omnitron 서비스는 호출하지 않습니다.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

위 편집기는 이 PDX 위젯의 리터럴 `code` 값으로 시작합니다:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

초기 표현식을 실행하면 `[2, 4, 6]`이 생성됩니다. 배수를 변경하고 다시 실행해 보십시오. 페이지를 새로고침하면 표현식이 초기화됩니다. 시간 초과(timeout)나 유효하지 않은 표현식은 결과 영역에 표시되며, 이후 다시 실행하면 새로운 실행이 시작됩니다.

자체 대화형 플레이그라운드를 임베딩하는 애플리케이션은 `@omnitron-dev/lumen-ui`의 `NetronPlayground`와 `executeSandboxedCode`(`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`)를 사용할 수 있습니다.

## 넓은 콘텐츠 읽기 {#reading-wide-content}

코드, 표, 다이어그램 및 API 심볼 목록은 자체 기본 스크롤을 유지합니다.
내부 스크롤바는 얇게 유지되며, 레이아웃을 변경하지 않고 마우스를 올리거나
키보드 포커스를 받을 때 나타납니다. 터치 및 고대비 모드에서는 기본 표시 방식이
유지됩니다. Tab 키로 코드 블록, 표 또는 다이어그램으로 이동한 다음 방향키로
스크롤합니다. 파일 트리는 기존 펼치기/접기 컨트롤을 사용합니다. 정적 HTML은
클라이언트 JavaScript 없이도 사용할 수 있습니다.

Markdown 표에서는 대시 줄이 열 머리글을 구분합니다. 숫자 열을 오른쪽 정렬하려면 끝에 콜론을 추가하고, 가운데 정렬하려면 양 끝에 콜론을 추가합니다. 이 매뉴얼에는 HTML과 PDF에서 이러한 정렬 선택을 유지하는 Lumen 렌더러 수정 사항이 포함되어 있습니다. Markdown 미러도 원본 정렬을 유지합니다. [패키지 목록](../reference/packages.md)에서 표를 확인할 수 있습니다.

## 결과 검증 {#verify-the-result}

작성 중에는 `lumen check`를 실행한 다음 빌드하여 실제 출력을 확인합니다. 파서가 위젯을 수락하더라도 등록된 컴포넌트가 로드되었다는 증거는 아니므로 프로덕션 미리보기에서 직접 실행해 보아야 합니다. 키보드 포커스, 좁은 뷰포트 및 두 가지 색상 테마를 모두 점검합니다.

## 프로그래밍 방식 AST 및 UI 진입점 {#programmatic-ast-and-ui}

사용자 지정 빌드 도구, 편집기 및 대화형 아일랜드(interactive islands)는
CLI를 외부 프로세스로 호출하지 않고도 기본 AST 컴파일러와 UI 프리미티브를
직접 사용할 수 있습니다:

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

`projectTextRange(input, leaf, rendered, space, range)`는 0부터 시작하는
반열린(half-open) UTF-16 범위(`LumenTextRange`)를 양방향(`'text'` →
`'source'` 또는 `'source'` → `'text'`)으로 매핑합니다. 이 함수는 CRLF/CR → LF
줄 바꿈 정규화만 허용하며, 위치 정보가 누락되었거나 텍스트가 변환되었거나
범위가 유효하지 않거나 경계가 CRLF 또는 서로게이트 쌍을 분할하는 경우
`{ kind: 'unavailable', reason }`을 반환합니다.

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` 및 AST 타입 가드(`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## 함께 보기 {#see-also}

- [아키텍처 및 검증 경계](./architecture.md)
- [동작 쇼케이스](./showcase.md)
- [사용 사례](./use-cases.md)
- [이 사이트의 빌드](./this-site.md)
