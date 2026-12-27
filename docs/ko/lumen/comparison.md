---
id: "ko/lumen/comparison"
slug: "/ko/docs/lumen/comparison"
title: "Lumen 엔지니어링 비교"
description: "저작 모델, 렌더링, 검색 및 퍼블리케이션 요구 사항을 기준으로 Lumen과 다른 문서 시스템을 비교합니다."
locale: "ko"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Lumen 엔지니어링 비교 {#lumen-engineering-comparison}

Lumen은 Omnitron 내부의 문서 컴파일러이자 정적 퍼블리셔이며, 선택적 서비스 통합 기능을 제공합니다. 다른 도구와 의미 있게 비교하려면 무엇이 실행되는지, 작성자가 무엇을 표현할 수 있는지, 데이터가 어디로 흐르는지, 그리고 팀이 무엇을 유지보수해야 하는지를 살펴보아야 합니다. 유사한 기능이 있다고 해서 공통된 기원이나 아키텍처 의존성이 성립하는 것은 아닙니다.

이 비교는 구현된 Lumen 패키지 경계와 다른 시스템의 연결된 공식 문서를 기준으로 작성되었습니다. 측정되지 않은 속도, 번들 크기 또는 보안 수준에 대해서는 순위를 매기지 않습니다. Docusaurus는 문서화된 3.x 계열을 지칭하며, 다른 이름들도 최신 릴리스에 대한 단정이 아니라 각 프로젝트를 식별하기 위한 표기입니다.

## 비교 표 읽는 법 {#how-to-read-the-comparison}

**구현됨(Implemented)**은 Lumen의 공개 진입점과 구현 코드에서 기존 메커니즘을 확인할 수 있음을 의미합니다. **통합 필요(Integration)**는 호스트 애플리케이션이 해당 기능을 조립, 구성 또는 검증해야 함을 의미합니다. **워크플로 미지원(Missing workflow)**은 현재의 Lumen 구성과 CLI가 종단 간(end-to-end) 기능을 제공하지 않음을 의미합니다. 익숙한 타입 이름이나 구성 필드가 있다고 해서 통합 작업이 완성된 워크플로로 승격되는 것은 아닙니다.

| 기준 | Lumen의 현재 경계 |
| --- | --- |
| 렌더링과 아일랜드 | **구현됨:** 공유 컨텍스트 아래의 정적 HTML 및 등록된 React 아일랜드(load/idle/visible/interaction 트리거 지원) |
| 저작 및 콘텐츠 검증 | **구현됨:** Markdown/PDX AST, 리터럴 위젯 props, 라우트/링크/앵커 검사 및 구성 가능한 게이트. **통합 필요:** 동작 검토 및 임포트하는 예제의 컴파일 |
| 타입 지원 | **구현됨:** 타입이 지정된 AST/구성, 공개 식별자 유니온 및 선택적 Twoslash. **제한:** 코드 펜스가 설치된 SDK를 기준으로 자동 타입 검사되지는 않음 |
| 검색 및 개인정보 보호 | **구현됨:** 공개 프로젝션에서 생성된 로컬 Pagefind 출력. **통합 필요:** 호스트 접근 규칙, 캐시 정책 및 추가 제공자 |
| 현지화 및 버전 관리 | **구현됨:** 로캘 메타데이터 및 번역 최신성(staleness) 검사. **워크플로 미지원:** 자동 로캘/버전 라우팅, 릴리스 스냅샷 및 선택기. **0.4.13부터:** Pagefind가 각 문서를 정규(canonical) 로캘 아래에 인덱싱함. 서버 검색은 아직 로캘 옵션을 강제하지 않음 |
| 인터랙티브 데모 | **구현됨:** 등록된 컴포넌트 및 격리된 QuickJS 실행. **통합 필요:** 소스/미리보기 연동, SSR 호환성 및 사이트 내 브라우저 테스트 |
| 확장 제어 | **구현됨:** 커스텀 게이트, 신뢰할 수 있는 레이아웃, 아일랜드 레지스트리 및 분리된 파서/렌더러 API. **통합 필요:** 해당 확장의 유지보수 및 품질 검증 |
| 배포 및 검증 근거 | **구현됨:** 정적 퍼블리케이션 및 분리된 PDF/타입 내보내기. **통합 필요:** 호스팅, 인증된 Titan 서비스, 재현 가능한 의존성 설치 및 아티팩트 검증 |

[아키텍처 가이드](./architecture.md)에서는 이러한 설명의 근거가 되는 소스 경계를 명시하고 있습니다. [쇼케이스](./showcase.md)에서는 기능 배지를 나열하는 대신 실제 인터랙션을 직접 확인할 수 있습니다.

## 렌더링 및 컴포넌트 모델 {#rendering-and-component-models}

| 시스템 | 문서 및 렌더링 모델 | 인터랙티브 레퍼런스에 미치는 영향 |
| --- | --- | --- |
| Lumen | 타입이 지정된 Markdown/PDX 트리, 정적 퍼블리케이션, 명시적 React 아일랜드 레지스트리 | 작성자는 승인된 컴포넌트에 데이터를 전달하고, 사이트가 컴포넌트 코드와 활성화를 소유합니다 |
| Docusaurus 3 | MDX가 React 컴포넌트로 컴파일되며, Node 플러그인과 React 테마가 빌드 파이프라인을 통해 통신 | MDX 컴포넌트 스코프와 테마 커스터마이징을 갖춘 React 문서 애플리케이션입니다. [MDX](https://docusaurus.io/docs/markdown-features/react), [아키텍처](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro는 기본적으로 컴포넌트를 HTML로 렌더링하며, `client:*` 디렉티브를 통해 컴포넌트에 브라우저 동작을 선택적으로 부여 | 대부분 정적인 문서에 선별된 인터랙티브 영역을 두는 경우에 적합하며, 통합 기능을 통해 React도 지원합니다. [Astro 아일랜드](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | 콘텐츠 소스가 Core 및 UI로 전달되며, Fumadocs MDX가 문서를 React 컴포넌트와 구조화된 데이터로 변환 | 선택한 React 프레임워크 안에서 문서를 구성할 수 있습니다. 현재 문서는 Next.js 전용 통합 이상의 옵션을 제공합니다. [소개](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown이 Vue 단일 파일 컴포넌트로 처리되며, 정적 영역은 초기 페이지 JavaScript에서 최적화로 제외되고 하이드레이션 시 건너뜀 | SSR 호환성을 준수하면서 Vue 컴포넌트와 페이지 내 로직을 사용할 수 있습니다. React 아일랜드는 문서화된 컴포넌트 모델이 아닙니다. [Markdown에서 Vue 사용하기](https://vitepress.dev/guide/using-vue) |
| Rspress | React와 MDX를 사용하는 Rspack 기반 정적 문서 도구 | 문서 내에서 React 컴포넌트와 제공되는 테마/빌드 확장 모델을 사용할 수 있습니다. [소개](https://rspress.rs/guide/start/introduction) |
| Mintlify | MDX 페이지에 커스텀 JSX/TSX 컴포넌트와 클라이언트 상태를 포함할 수 있음 | 문서화된 컴포넌트 환경에는 제약이 있습니다: 주입된 훅, 구성된 서드파티 패키지, default export 불가, 동적 import 또는 `React.lazy` 불가. [React 컴포넌트](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown과 실행 가능한 코드 셀을 통해 문서와 웹사이트를 생성 | 핵심 저작 워크플로가 서술과 연산을 연결하며, 선택한 언어/런타임에 맞는 인터랙티브 출력 메커니즘을 사용합니다. [실행 옵션](https://quarto.org/docs/computations/execution-options.html), [웹사이트](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown과 노트북이 구조화된 문서 모델을 형성하며, 웹 테마가 책/아티클 읽기 경험을 제공 | 테마 커스터마이징과 함께 과학 문서 구성 및 노트북 재사용성을 평가해야 합니다. 이는 별도의 Sphinx 파서 단독이 아니라 MyST CLI를 지칭합니다. [개요](https://mystmd.org/guide), [테마](https://mystmd.org/guide/website-templates) |

Lumen과 Astro 모두 명시적인 활성화 경계를 노출하지만, 서로 다른 구성 및 확장 API를 가진 별개의 구현체입니다. Lumen의 공유 React 컨텍스트는 여러 Prism 컨트롤이 동일한 테마나 프로바이더를 필요로 할 때 중요합니다. Astro의 문서화된 모델 역시 독립적인 컴포넌트와 여러 UI 프레임워크를 지원합니다. 두 관찰 중 어느 것도 보편적인 성능 우위를 입증하지는 않습니다.

## 저작, 검증 및 타입 지원 {#authoring-validation-and-typing}

Lumen의 문서 소스는 구조화된 데이터입니다. PDX는 등록된 위젯에 대해 리터럴 props를 허용하고, 신뢰할 수 있는 구현은 일반 TypeScript 모듈에 담깁니다. 이는 문서가 실행할 수 있는 범위를 좁혀 주며, 동시에 임의의 MDX import나 JavaScript 표현식이 곧바로 사용할 수 있는 저작 기능은 아님을 의미합니다. CLI의 게이트는 정의된 관계와 선택된 소스 계약을 다루며, `codeExamplesGate`는 스니펫을 컴파일하지 않습니다. [검증이 증명하는 범위](./architecture.md#what-checks-prove)를 참고하십시오.

Docusaurus와 Rspress는 React/MDX 저작을 중심에 둡니다. Docusaurus는 import와 전역 컴포넌트 스코프를 지원하며, Rspress는 저작 모델의 일부로 Markdown, MDX 및 React 컴포넌트를 문서화합니다. 이는 작성자가 본문과 함께 UI 코드를 유지보수할 때 유용합니다. 그럼에도 통합 계층에서는 import된 코드를 어떻게 타입 검사하고 실행 검증할지 결정해야 합니다. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [Rspress 가이드](https://rspress.rs/guide/start/introduction).

Starlight는 필수 페이지 메타데이터가 포함된 Markdown을 받아들이며, 각각의 문법을 갖춘 MDX 또는 Markdoc을 제공합니다. 플러그인 카탈로그에는 커뮤니티 링크 검증기와 TypeDoc 통합이 별도로 소개되어 있습니다. 스키마상 유효한 메타데이터를 소스/API의 정확성과 동일시해서는 안 됩니다. [저작](https://starlight.astro.build/guides/authoring-content/), [플러그인](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX는 타입이 지정된 콘텐츠 컬렉션을 제공합니다. 컬렉션 스키마는 Standard Schema 호환 검증기를 포함하여 프론트매터(frontmatter)나 메타데이터를 검증합니다. 이는 단순히 사이트 구성에만 타입을 부여하는 것과 구별되는 유용한 차이점입니다. 다만 이것만으로 코드 예제가 설명된 대로 동작한다는 점까지 보장하지는 않습니다. [MDX](https://www.fumadocs.dev/docs/mdx), [컬렉션 스키마](https://www.fumadocs.dev/docs/mdx/collections).

VitePress의 Vue 컴파일은 Markdown 내에서 템플릿 표현식, 디렉티브 및 컴포넌트 로직을 허용합니다. Mintlify는 문서화된 MDX 제약 내에서 재사용 가능한 React 컴포넌트를 지원합니다. 두 시스템 모두 무제한적인 JavaScript 지원을 가정하기보다는 예제에 필요한 정확한 저작 기능과 의존성을 직접 테스트해야 합니다. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Quarto의 실행 가능한 셀은 평가 및 출력 제어를 노출합니다. MyST의 과학 문서 저작 기능은 구조화된 메타데이터, 인용 및 상호 참조를 포함합니다. 이러한 기능은 출판물에 연산 기록이나 학술적 기록이 필요할 때 가치가 큽니다. Lumen은 수식 객체, KaTeX 및 Typst 내보내기를 지원하지만, 내장된 Jupyter/Knitr 파이프라인이나 증명 보조기(proof assistant)는 없습니다. [Quarto 실행](https://quarto.org/docs/computations/execution-options.html), [MyST 과학 문서](https://mystmd.org/guide/quickstart-myst-documents).

모든 시스템에서 문서 문법, 메타데이터 스키마, 예제 컴파일, 예제 동작의 네 가지 검증을 구분해야 합니다. 라이브러리의 TypeScript 선언만으로는 이 네 가지를 모두 자동으로 보장할 수 없습니다. 좋은 도입 테스트는 의도적으로 깨진 링크, 잘못된 필드, 잘못된 import, 틀린 단언(assertion)을 포함시킨 뒤 각 실패를 어느 계층에서 포착하는지 기록하는 것입니다.

## 검색 및 개인정보 보호 {#search-and-privacy}

| 시스템 | 문서화된 검색 경로 | 검증해야 할 결정 사항 |
| --- | --- | --- |
| Lumen | 익명 프로젝션으로부터 빌드된 Pagefind 인덱스 및 에셋 | 관련성, 샤드 다운로드 및 모든 게시된 내보내기 결과물을 테스트해야 합니다. 인증된 서버 검색은 별도의 경로입니다 |
| Docusaurus 3 | Algolia DocSearch, Typesense, 커뮤니티 로컬 검색 플러그인 또는 커스텀 검색 컴포넌트 | 제공자를 의도적으로 선택해야 하며, 본질적으로 SaaS에만 제한되지는 않습니다. [검색](https://docusaurus.io/docs/search) |
| Starlight | 기본값은 Pagefind이며, 선택적으로 Algolia DocSearch 플러그인 지원 | 여기서는 로컬 인덱싱이 이미 표준 옵션입니다. [사이트 검색](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | 내장 서버 검색 또는 정적 클라이언트에서 소비하는 정적 내보내기 인덱스(다른 제공자도 사용 가능) | 정적 모드는 내보낸 인덱스를 다운로드하므로 말뭉치(corpus) 크기가 클라이언트 비용에 영향을 미칩니다. [내장 검색](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | 로컬 제공자를 사용한 브라우저 내 MiniSearch(Algolia 및 기타 통합을 대안으로 선택 가능) | 토큰화, 관련성 및 다운로드되는 인덱스 크기를 평가해야 합니다. [검색](https://vitepress.dev/reference/default-theme-search) |
| Rspress | FlexSearch를 사용한 내장 전문(full-text) 검색 | 생성된 인덱스와 커스텀 검색 확장을 점검해야 합니다. [소개](https://rspress.rs/guide/start/introduction) |
| Mintlify | 순위, 제외 및 결과 표시를 구성할 수 있는 관리형 문서 검색 | 서비스 구성과 접근 규칙을 점검해야 합니다. 검색에서 페이지를 제외하더라도 해당 페이지에 접근할 수 없게 되는 것은 아닙니다. [검색](https://www.mintlify.com/docs/optimize/search) |
| Quarto | 기본값은 로컬에서 빌드된 전문 인덱스이며, 선택적으로 호스팅된 Algolia 지원 | 로컬 인덱스 전송 방식 또는 선택한 외부 서비스를 평가해야 합니다. [웹사이트 검색](https://quarto.org/docs/websites/website-search.html) |
| MyST | 검색 동작은 선택한 사이트/테마 및 배포 환경에 따름 | 실제 배포 환경에서 네트워크 동작을 점검해야 합니다. 이 비교는 모든 MyST 테마가 특정 로컬 엔진을 사용한다는 근거 없는 주장을 하지 않습니다. [테마](https://mystmd.org/guide/website-templates), [배포](https://mystmd.org/guide/deployment) |

로컬 인덱스는 쿼리 처리를 브라우저 안에 유지할 수 있지만, 호스트는 여전히 페이지와 에셋을 전송합니다. 애널리틱스, 커스텀 컴포넌트 및 외부 제공자는 네트워크 트래픽을 추가할 수 있습니다. 반대로 검색 서비스를 자체 호스팅(self-host)할 수도 있습니다. 실제 요청과 배포 경계를 검토해야 하며, "정적(static)"이나 "로컬 검색(local search)"이라는 사실만으로 모든 콘텐츠의 기밀성이 입증되지는 않습니다.

## 로캘 및 버전 {#locales-and-versions}

| 시스템 | 확립된 워크플로 또는 통합 경계 |
| --- | --- |
| Lumen | 로캘 필드와 오래된 번역(stale-translation) 진단은 존재합니다. 로캘 라우트, 번역된 UI, 버전 스냅샷 및 선택기는 애플리케이션 측 구현이 필요합니다. 설치된 Pagefind의 언어 처리를 검증하세요. 서버 검색의 로캘 옵션은 아직 강제 적용되지 않습니다 |
| Docusaurus 3 | 내장 번역 파일 규칙과 버전별 문서/사이드바 스냅샷을 제공합니다. [i18n](https://docusaurus.io/docs/i18n/introduction), [버전 관리](https://docusaurus.io/docs/versioning) |
| Starlight | 내장 다국어 라우팅, 폴백 콘텐츠 및 RTL을 지원합니다. 공식 카탈로그에는 문서 버전 관리가 커뮤니티 플러그인으로 등록되어 있습니다. [i18n](https://starlight.astro.build/guides/i18n/), [플러그인](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | 문서 i18n은 호스트 프레임워크와 연동되며, 버전별 루트 폴더가 하나의 사이트를 공유하거나 버전별로 별도 배포를 사용할 수 있습니다. [i18n 통합](https://www.fumadocs.dev/docs/next/internationalization), [버전 내비게이션](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | 로캘 디렉터리와 로캘별 구성이 문서화되어 있습니다. 릴리스 버전 배포 및 내비게이션 전략은 별도로 선택하고 검증해야 합니다. [국제화(i18n)](https://vitepress.dev/guide/i18n) |
| Rspress | 언어 구성 및 언어별 문서/내비게이션과 기본 테마의 다중 버전 구성 및 버전 디렉터리를 제공합니다. [i18n](https://rspress.rs/guide/basic/i18n), [다중 버전](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | 내비게이션 그룹이 버전 선택기와 언어 구성을 지원합니다. 다만 콘텐츠 수명 주기와 번역 프로세스에는 여전히 편집 정책이 필요합니다. [내비게이션](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | 게시 및 호스팅 구조에서 시작해 필요한 로캘/버전 URL, 선택기, 내보내기를 검증합니다. 여기에 인용된 웹사이트 및 테마 문서에는 동등한 턴키 방식의 SDK 버전 워크플로가 제시되어 있지 않습니다. [Quarto 웹사이트](https://quarto.org/docs/websites/), [MyST 배포](https://mystmd.org/guide/deployment) |

번역 메타데이터, 번역된 인터페이스 레이블, 로캘 라우팅, 검색 언어 처리는 각각 별개의 기능입니다. 마찬가지로 두 빌드를 연결하는 드롭다운과 릴리스 스냅샷을 생성하고 유지 관리하는 것은 다릅니다. 시험 검증 과정에 구버전 딥 링크, 누락된 번역, 버전 간 내비게이션을 반드시 포함하세요.

## 확장 제어, 배포 및 검증 비용 {#extension-control-deployment-and-evidence-cost}

| 선택지 | 팀이 제어하는 영역 | 고려해야 할 작업 |
| --- | --- | --- |
| Lumen | 파서/변환 API, 코퍼스 게이트, 신뢰할 수 있는 React 레이아웃 및 아일랜드; 정적 출력 또는 선택적 Titan 서비스 | 확장 기능 유지 관리; 모든 내보내기와 상호작용 테스트; 인증된 호스팅 및 라이브 서비스 명시적 구성 |
| Docusaurus 3 | Node 플러그인 수명 주기, 테마 및 React/MDX 컴포넌트 | 지원되는 모든 버전에 걸쳐 플러그인/테마 변경 사항과 콘텐츠 검증. [아키텍처](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Astro 통합, UI 재정의 및 공식/커뮤니티 플러그인 | 선택한 플러그인과 아일랜드/프레임워크 통합 검증. [플러그인 모델](https://starlight.astro.build/resources/plugins/), [아일랜드](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | 선택한 프레임워크 내의 핵심 유틸리티, UI 및 콘텐츠 소스 | 프레임워크 라우팅/렌더링, 소스 스키마 및 검색 배포 직접 관리. [소개](https://www.fumadocs.dev/docs), [검색](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Vue 또는 React 문서 코드, 테마 구성 및 빌드 확장 기능 | 선택한 컴포넌트 생태계 유지 관리 및 SSR, 검색, 커스텀 통합 검증. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | 리포지토리 콘텐츠, 문서화된 컴포넌트 확장 및 관리형 프로젝트 설정 | 플랫폼 제약 사항과 서비스 구성 검토; 빠른 시작 가이드는 관리형 배포와 Git 또는 웹 편집기를 사용합니다. 이는 다른 모든 내보내기/호스팅 옵션이 불가능함을 단정하는 것은 아닙니다. [빠른 시작](https://www.mintlify.com/docs/quickstart), [컴포넌트](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | 문서 소스, 실행 옵션 및 게시 출력물 | 언어 환경과 생성 결과 재현; 정적 웹사이트 호스팅 지원. [실행](https://quarto.org/docs/computations/execution-options.html), [웹사이트 게시](https://quarto.org/docs/websites/) |
| MyST | 문서 구조, 테마 및 정적 또는 애플리케이션 배포 | 선택한 테마와 내보내기 경로 검증; 두 배포 모드는 동작과 운영 요구 사항이 서로 다름. [배포](https://mystmd.org/guide/deployment) |

확장 기능을 직접 소유하면 동작에 대한 제어권을 얻는 대신 업그레이드, 접근성 및 결함에 대한 책임도 함께 지게 됩니다. 관리형 서비스는 이러한 작업의 일부를 제공업체로 넘기지만 서비스 계약을 수반합니다. 정적 빌드는 문서를 읽기 위한 필수 애플리케이션 서버를 제거해 주지만, 빌드 의존성과 클라이언트 에셋은 여전히 유지 관리해야 합니다. 어느 선택지도 의존성이나 공급망 위험을 완전히 없애 주지는 못합니다.

## 작게 동작하는 코퍼스로 선택하기 {#choose-with-a-small-working-corpus}

확립된 릴리스 스냅샷과 번역을 갖춘 React SDK 포털이라면 먼저 문서화된 Docusaurus와 Rspress 워크플로를 살펴보세요. 명시적인 클라이언트 아일랜드와 내장 로컬 검색을 갖춘 정적 위주의 사이트라면 Starlight가 적절한 비교 대상입니다. React 애플리케이션에 내장되는 문서라면 Fumadocs의 소스와 UI 구성을 평가해 보세요. 팀과 예제가 Vue를 사용한다면 VitePress가 적합한 선택지입니다. 관리형 게시 워크플로가 필요하다면 필수 컴포넌트 및 데이터 경계에 비추어 Mintlify를 평가해 볼 가치가 있습니다. 노트북, 인용 및 과학적 내보내기가 핵심이라면 Quarto와 MyST를 직접 시험해 보는 것이 좋습니다.

동일한 코퍼스에 대해 Omnitron 스택 내에서 그래프 검사, 대상 독자 프로젝션(audience projection), 다중 내보내기 및 제어된 React 데모가 필요하다면 Lumen을 시험해 볼 가치가 있습니다. 현재 감수해야 할 비용으로는 로캘/버전 워크플로 조립과 사이트별 예제, 배포 및 접근 제어 동작에 대한 검증이 있습니다. 이는 위에서 살펴본 메커니즘에 기반한 엔지니어링 판단일 뿐, 특정 시스템이 모든 환경에서 최선이라고 주장하는 것은 아닙니다.

대표적인 가이드 하나, 깨진 참조, 임포트가 포함된 예제, 접근 제한 섹션, 번역된 페이지, 그리고 대량의 검색 결과 집합을 사용해 보세요. 각 후보 시스템이 의도한 경로를 통해 이를 빌드하고 배포해 보시기 바랍니다. 측정 결과와 함께 생성된 아티팩트 및 미해결 통합 작업을 기록해 두세요. 이것이 단순한 기능 개수 비교보다 훨씬 유용한 의사결정 기록이 됩니다.

## 함께 보기 {#see-also}

- [Lumen 아키텍처 및 검증](./architecture.md)
- [사용 사례 및 배포 경계](./use-cases.md)
- [동작 쇼케이스](./showcase.md)
- [문서 작성](./authoring.md)
- [이 사이트의 구현](./this-site.md)
