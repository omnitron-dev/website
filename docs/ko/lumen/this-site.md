---
id: "ko/lumen/this-site"
slug: "/ko/docs/lumen/this-site"
title: "이 매뉴얼의 빌드 방식"
description: "omnitron.dev가 페이지, 로컬 검색 및 Markdown 내보내기를 빌드, 검증 및 게시하는 방법을 확인합니다."
locale: "ko"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# 이 매뉴얼의 빌드 방식 {#how-this-manual-is-built}

이 저장소는 Lumen의 일반 CLI를 사용합니다. 레이아웃에는 Lumen 탐색 컴포넌트와 Omnitron Console에서 사용하는 공유 Prism 아이덴티티가 적용되어 있습니다.

## 빌드 경로 {#the-build-path}

1. 네이티브 Xec `build` 태스크가 Lumen을 실행한 다음 생성된 라우트를 검증합니다. `lumen.config.ts`는 문서 및 페이지 디렉터리, SSR 레이아웃, 공유 아일랜드 레지스트리 및 클라이언트 진입점을 선언합니다.
2. Lumen은 코퍼스를 파싱하고 공개 라우트를 해석하며 내부 링크와 앵커를 확인합니다.
3. 공개 대상(public audience) 프로젝션이 HTML, 검색 및 Markdown 내보내기를 제공합니다.
4. 등록된 React 예제는 빌드 중에 지연 로드(lazy) 모듈을 포함하여 페이지 컨텍스트와 함께 렌더링됩니다. Vite는 선언된 클라이언트 진입점을 번들링하며, `LumenShell`은 대화형 대체 컴포넌트가 커밋될 때까지 정적 미리보기를 계속 표시합니다.
5. 전체 인벤토리가 기록된 후 완료된 세대(generation)가 이전 출력을 대체합니다. 콘텐츠 검사에 실패하면 이전 세대가 유지됩니다.

이 정적 매뉴얼을 읽거나 검색하는 데에는 애플리케이션 RPC가 필요하지 않습니다.

빌드, 검사, 미리보기, 개발 및 코퍼스 내보내기 명령은 `import.meta.glob`과 원시(raw) 소스 임포트를 포함하여 동일한 실행 가능 프로젝트 그래프를 로드합니다. 프로그래밍 방식의 통합은 `withLumenProject(root, async ({ config, build }) => { ... })`를 사용하며 해당 콜백이 반환되기 전에 작업을 완료합니다.

Vite는 신뢰할 수 있는 구성, 레이아웃 및 렌더러를 함께 컴파일합니다. 로컬 컴포넌트와 임포트된 패키지는 프로젝트의 React 피어(peer) 의존성을 공유합니다. Lumen은 빌드 및 미리보기 시작 중에 지연 임포트를 포함하여 컴파일된 서버 모듈을 메모리에 보관합니다. 이를 통해 JavaScript 청크당 디스크 쓰기를 절약할 수 있습니다. 게시된 파일, 인벤토리 및 미리보기 스냅샷에는 여전히 디스크 공간이 필요합니다.

브라우저 리소스는 `clientEntry`, `stylesheets` 또는 `publicDir`을 통해 유입됩니다. 서버 레이아웃이나 등록된 예제에서 임포트한 CSS는 상대 경로의 글꼴과 이미지를 포함하여 동일한 검증된 출력 세대에 포함됩니다. 컴파일러는 지연 모듈 경계를 보존하므로, 관련 없는 정적 미리보기를 빌드하는 동안 지연된 브라우저 컴포넌트는 평가되지 않습니다. 서버 측 JavaScript에서 리소스 URL을 임포트하려면 인라인 애셋이나 명시적인 공개 URL이 필요하며, 충돌하는 출력 파일이 있으면 빌드가 실패합니다.

### 브라우저가 사용할 글꼴 사전 로드 {#client-asset-url}

클라이언트 스타일시트가 `./book.woff2`를 참조하고 해당 파일이 레이아웃 모듈 옆에 위치한다고 가정해 보겠습니다. 클라이언트 빌드에서는 콘텐츠 해시를 사용하여 파일 이름을 바꿀 수 있습니다. 서버 레이아웃에서 `clientAssetUrl`에 생성된 URL을 요청하면 사전 로드(preload)와 스타일시트가 동일한 파일을 요청하게 됩니다.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

이 조회는 새 파일을 생성하지 않습니다. URL에는 이미 배포 접두사가 포함되어 있습니다. 바이너리가 인라인되었거나, 소스가 여러 출력에 매핑되거나, 파일이 없거나, 클라이언트에 빌드 메타데이터가 없는 경우에는 사전 로드를 생략합니다. 브라우저의 네트워크 패널에서 `woff2`로 필터링하여 첫 방문 시 사전 로드와 CSS가 하나의 요청을 공유하는지 확인하세요.

동일한 애셋 디렉터리에 있는 동일한 서버 및 클라이언트 스타일시트의 경우, Lumen은 두 위치에서 하나의 URL을 재사용할 수 있습니다. 두 링크를 모두 유지하면 CSS 캐스케이드가 보존됩니다. 디렉터리가 다르면 상대 URL이 다르게 해석될 수 있으므로 해당 리소스는 별도로 유지됩니다.

Lumen은 페이지를 렌더링하는 동안 Prism의 [테마 초기화기](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)와 [사이드바 위치 지정](../frontend/prism/components.md#sidebar-position)도 수집합니다. 둘 다 별도의 보조 사이트 스크립트가 필요하지 않습니다.

### 전체 세대 교체 {#replace-generation}

게시는 이전 출력을 이동하기 전에 작은 복구 저널을 디스크에 저장합니다. 중단이 발생한 후 다음 빌드 또는 서빙은 완전한 새 세대를 유지하거나 완전한 이전 세대를 복원하기 전에 소유권과 파일 해시를 검증합니다. `lumen serve`는 종료될 때까지 검증된 스냅샷을 유지하므로, 이후 빌드를 미리 보려면 다시 시작해야 합니다. 다시 빌드하는 동안 가변(mutable) 출력을 다른 개발 서버에 연결하지 마세요. 이는 짧은 이름 변경 간격이 있는 로컬 macOS 또는 Linux 파일 시스템에서의 복구 가능한 디렉터리 교체 방식이며, Windows 게시는 지원되지 않습니다.

## 대화형 요소 {#what-is-interactive}

- 헤더에서 Lumen의 로컬 검색 대화 상자를 열 수 있습니다.
- 일반 Prism 예제는 정적 HTML에 초기 미리보기와 소스를 포함합니다. 핸들러가 준비되면 컨트롤이 활성화됩니다. 즉시 실행(immediate) 예제는 비동기 로딩이 Lumen의 외부 경계까지 도달하도록 하여 완전한 정적 미리보기를 유지하며, 로딩 자리 표시자로 대체하지 않습니다. 브라우저 전용 라이브러리가 필요한 예제는 빌드 중 조용히 실패하는 대신 명시적으로 **Load example**을 제공합니다.
- [Lumen 아키텍처 탐색기](./architecture.md#explore-the-pipeline)는 동일한 Prism 예제 레지스트리를 사용하여 재현 가능한 컴파일러/코퍼스 출력과 실제 로컬 React 상호 작용을 표시합니다.
- API 인덱스는 생성된 공개 심볼을 패키지, 임포트 경로 및 종류(kind)별로 필터링합니다.
- 작성 가이드는 제한된 QuickJS 워커 내부에서 편집 가능한 JavaScript를 실행하고 실제 브라우저 엔진으로 Mermaid 다이어그램을 렌더링합니다.
- 타입 주석과 수학 수식 조판은 빌드 중에 생성되며 JavaScript 없이도 읽을 수 있습니다.
- 테마 메뉴는 Light, Dark 및 System을 제공합니다. 선택한 모드를 기억하며, System은 운영 체제 기본 설정 변경 사항을 따릅니다. 공유 색상 토큰은 클라이언트가 마운트되기 전에 적용되며, PrismProvider가 실시간 테마 업데이트를 담당합니다.
- 헤더 마크는 마우스를 올리거나 키보드 포커스를 받을 때 펼쳐지고 이후 되돌아갑니다. 동작 줄이기(reduced motion)가 요청된 경우에는 정지 상태를 유지합니다.
- API 인벤토리는 페이지에 해당 아일랜드가 있을 때만 가져옵니다.
- 활성 섹션은 데스크톱과 모바일 모두에서 문서를 따라 이동합니다. 탐색 경로(breadcrumbs)는 게시된 상위 페이지로 연결됩니다. 좁은 화면에서는 **On this page**를 통해 섹션 링크와 Markdown 내보내기를 열 수 있습니다. 섹션이 없는 페이지에서는 **Page options**를 제공합니다.
- 이전(Previous) 및 다음(Next) 링크는 왼쪽 메뉴의 읽기 순서를 따릅니다. 링크가 카테고리 경계를 넘는 경우 방향 줄에 대상 카테고리의 이름이 표시됩니다.
- 탐색과 페이지 콘텐츠는 일반 링크 및 정적 HTML로 유지됩니다. 테마와 검색 컨트롤은 클라이언트 핸들러가 준비된 후에 활성화되며, 문서와 탐색 기능은 JavaScript 없이도 사용할 수 있습니다.

API 인벤토리는 공개 패키지 매니페스트와 TypeScript 재내보내기(re-exports)에서 생성됩니다. 각 진입점에 가이드가 있는지 확인하지만, 모든 동작에 완전한 예제가 있음을 증명하지는 않습니다.

## 사람과 도구를 위한 페이지 {#a-page-for-people-and-tools}

이 섹션의 대화형 읽기 형식 탭과 직접 Markdown 미러 링크를 사용하려면 Lumen 0.4.8 이상이 필요합니다.

작성 가이드의 형식을 선택하세요. 세 링크 모두 정적 문서의 일부입니다. 화살표 키로 탭을 전환하거나 Home 및 End 키로 양 끝으로 이동할 수 있습니다.

:::tabs{label="공개 읽기 형식"}
:::tab{label="HTML" value="html"}
다이어그램과 플레이그라운드를 사용해 보려면 [작성 가이드](./authoring.md)를 이용하세요.
:::
:::tab{label="Markdown" value="markdown"}
텍스트와 코드를 재사용하려면 [Markdown 형식의 작성 가이드](/ko/docs/lumen/authoring.md)를 읽으세요.
:::
:::tab{label="에이전트 인덱스" value="agents"}
[에이전트 인덱스](https://omnitron.dev/llms.txt)에서 공개 문서를 찾으세요.
:::
:::

아래 Markdown은 이 탭 그룹을 생성합니다. 한 페이지의 여러 그룹에서 동일한 선택 상태가 독자를 따라가도록 하려면 공유 `syncKey`를 추가하세요. 일치하는 선택 항목에는 동일한 `value`를 지정합니다.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## 공개 링크 보존 {#preserving-public-links}

마이그레이션은 이전 빌드 사이트의 라우트 및 앵커 인벤토리를 `migration/url-contract.json`에 기록합니다. 검증 단계에서는 새 출력을 해당 계약과 비교하고 프래그먼트 대상을 포함하여 생성된 HTML의 내부 링크를 확인합니다. 콘텐츠를 변경할 때는 외부에서 유용한 앵커를 유지하거나 검토된 명시적 리디렉션을 제공해야 합니다.

### 레이아웃, 검색 및 마이그레이션 패키지 {#layout-search-and-migration-packages}

이 사이트는 `@omnitron-dev/lumen-ui`를 사용하여 페이지 셸과 로컬 검색을 구성하고 `@omnitron-dev/lumen-migrate`를 통해 Docusaurus 라우트 동등성(parity)을 보존합니다:

| 진입점 | 주요 내보내기 |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

명령줄에서 `@omnitron-dev/lumen-migrate`를 실행하여 기존 Docusaurus 코퍼스를 변환하고 정확한 라우트 및 앵커 동등성을 검증하세요:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**마이그레이션 계약 및 안전 경계(`@omnitron-dev/lumen-migrate`):**

- **스테이징 및 대상 소유권:** `docusaurus`는 먼저 비공개 `.lumen-migrate-stage-*` 디렉터리로 파일을 변환하고 라우트/앵커 동등성을 검증한 후, **존재하지 않는** `targetDir`을 독점적으로 확보합니다(`mkdir` 모드 `0700`; 비어 있더라도 기존 디렉터리와 심볼릭 링크는 거부되며 상위 디렉터리는 이미 존재해야 함). `targetDir`로 복사하는 작업은 원자적 디렉터리 교체가 **아니므로**, 복사에 실패하면 운영자가 검사할 수 있도록 스테이징 경로와 불완전하게 확보된 대상이 모두 유지됩니다. 소스와 대상은 겹치지 않는 별도의 물리적 경로여야 하며, 소스는 읽기 전용으로 유지됩니다.
- **변환 범위 및 제한:** `<sourceDir>/docs`가 있으면 이를 선택하고(없으면 `<sourceDir>`), `.md`/`.mdx`/`.pdx` 파일을 `.pdx`로 변환하며, 기타 애셋은 바이트 단위로 그대로 복사합니다. 구성 및 사이드바 파싱은 엄격히 정적이며, 동적 JS/TS 표현식은 명시적으로 실패하고 사용자 지정 React 컴포넌트, 플러그인, 테마 및 `package.json`은 변환되지 않습니다. 허용 한도(`DOCUMENTATION_LIMITS`)는 입력을 `10,000`개 항목, `64`개 디렉터리 수준, 파일당 `16 MiB`, 총 `128 MiB`로 제한합니다. `verify`는 라우트 또는 앵커 동등성이 하나라도 누락되거나 일치하지 않으면 종료 코드 `1`로 종료합니다. 주요 내보내기 타입에는 `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` 및 `SidebarItem` 유니온(`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`)이 포함됩니다.

## 대화형 가이드의 동작 방식 {#interactive-guides}

[HTTP 둘러보기](../getting-started/quickstart.md#inside-the-call)는 게시된 SDK에서 캡처한 두 개의 호출을 사용합니다. 두 호출 모두 동일한 로컬 Titan 서비스로 전송됩니다. 클라이언트가 요청하는 버전만 달라집니다. 이 페이지는 라이브 API 없이도 요청, 응답 및 일치하는 식별자를 표시할 수 있습니다.

[스택 명령 빌더](../omnitron/cli.md#inspect-one-stack)는 브라우저에서 이름과 읽기 전용 옵션을 포맷합니다. Lumen은 서버에서 예제를 렌더링한 다음 사용자가 해당 위치에 도달하면 컨트롤을 활성화합니다. 레이아웃은 공유 Prism 팔레트, 제목 탐색 및 복사 컨트롤을 사용합니다. 공통 SSR 스타일은 빌드당 한 번 핑거프린트됩니다. 일반 코드 목록에서는 추가 줄 래퍼를 생략하지만 주석이 달린 예제에서는 이를 유지합니다.

## 소스 및 배포 {#source-and-distribution}

웹사이트와 프레임워크는 별도의 저장소로 분리되어 있습니다. 독자는 계정 없이도 HTML, Markdown 및 에이전트 인덱스를 사용할 수 있습니다. Pages 빌드는 [Omnitron 레지스트리](../getting-started/package-registry.md)에서 패키지를 익명으로 다운로드합니다. 그런 다음 잠금 파일(lockfile)을 기준으로 패키지 관리자 아카이브를 검증하고, OSV로 잠긴 패키지 버전을 확인합니다. 검증을 통과한 정적 출력물만 Pages로 배포됩니다.

CI는 웹사이트 잠금 파일에서 릴리스된 Lumen 및 Prism 버전을 설치한 다음, `src/data/api-index.json`에 기록된 정확한 Omni 커밋을 기준으로 문서를 검증합니다. 해당 커밋에는 더 최신 플랫폼 API가 포함될 수 있지만, 웹사이트를 푸시하기 전에 이미 GitHub에서 가져올 수 있는 상태여야 합니다. API 인덱스도 선언(declaration) 링크에 동일한 리비전을 사용합니다. 로컬에서 소스 확인이 성공했다고 해서 CI가 해당 소스를 가져올 수 있음을 보장하지는 않습니다.

개발 체크아웃에는 일반적인 Omnitron SDK 워크플로를 사용하고, 배포에는 릴리스된 패키지 버전을 사용하십시오. 게시되지 않은 SDK 후보는 명시적으로 자격 검증을 거쳐야 하며, 로컬 종속성 링크는 재현 가능한 레지스트리 설치의 근거가 되지 않습니다. 라이브 예제는 잠긴 렌더러에서 정상적으로 동작해야 합니다.

프로젝트 워크플로는 [기여 가이드](../community/contributing.md)를, 지원 버전은 [호환성](../reference/compatibility.md)을 참고하시기 바랍니다.


## 참고 자료 {#see-also}

- [Lumen 아키텍처](./architecture.md)
- [동작 쇼케이스](./showcase.md)
- [엔지니어링 비교](./comparison.md)
- [문서 작성](./authoring.md)
