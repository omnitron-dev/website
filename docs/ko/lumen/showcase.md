---
id: "ko/lumen/showcase"
slug: "/ko/docs/lumen/showcase"
title: "Lumen 쇼케이스"
description: "실제로 동작하는 Lumen 예제를 체험하고, 빌드 시점에 렌더링되는 부분과 브라우저에서 실행되는 부분을 확인해 보세요."
locale: "ko"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Lumen 쇼케이스 {#lumen-showcase}

이 예제들은 현재 Lumen 발행물 내부에서 실행됩니다. 각 예제는 문서 내비게이션, 브라우저 상태 또는 격리된 워커라는 명확한 경계를 가집니다. 배포된 Omnitron 인스턴스를 제어하기보다는 컴포넌트와 통합 방식을 보여 주는 데 목적이 있습니다.

## 퍼블리싱 파이프라인 따라가기 {#follow-the-publishing-pipeline}

[대화형 아키텍처 둘러보기](./architecture.md#explore-the-pipeline)를 열어 보세요. 총 6개 단계에서는 파싱된 노드, 해석된 앵커, 성공 및 실패한 게이트 실행 결과, 익명 프로젝션, 발행 아티팩트 등 두 문서에 대해 실제로 캡처된 API 결과를 확인할 수 있습니다. 마지막 단계에는 명시적인 정적/대화형 전환 스위치가 포함된 라이브 React 컨트롤이 추가됩니다.

이는 재현 가능한 픽스처를 사용한 설명용 모델이며, 브라우저에서 실제 사이트를 컴파일하는 것처럼 흉내 내지 않습니다. **Missing target**을 사용해 실제 진단 결과를 확인하고, **HTML**, **Markdown**, **Search**, **Agent index**를 비교하여 출력 경계를 살펴보세요.

## 작은 문서 탐색하기 {#navigate-a-small-document}

**Prepare** 또는 **Verify**를 선택하거나, 버튼을 사용해 두 섹션 사이를 이동해 보세요. 선택된 섹션은 Prism의 `DocLayout`과 `DocSidebar` 내부에 있는 React 상태로 관리됩니다. 이는 실제로 동작하는 컴포넌트 미리보기이며, 웹사이트의 라우트를 변경하지는 않습니다. 주변의 사이드바와 페이지 링크가 실제 사이트의 내비게이션입니다.

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

예제의 소스 패널에는 미리보기를 렌더링하는 것과 동일한 TSX 모듈이 표시됩니다. Reset을 누르면 컴포넌트가 다시 마운트됩니다. 실제 구현과 화면에 표시되는 코드 간의 이러한 연결은 Lumen UI의 `ComponentExample`(`@omnitron-dev/lumen-ui/blocks`)을 사용하는 웹사이트 예제 래퍼의 일부입니다.

## 로컬 문서 편집하기 {#edit-a-local-document}

에디터의 텍스트를 수정한 뒤 **Save snapshot**을 선택하세요. **Saved Markdown**을 펼치면 캡처된 소스를 확인할 수 있습니다. 이 작업은 브라우저 메모리만 업데이트하므로 페이지를 새로고침하면 편집 내용이 사라지며, 문서 서비스는 전혀 호출되지 않습니다.

<PrismExample example="research-editor" hydrate="visible" locale="ko" />

Prism의 `ResearchEditor`는 소스 스냅샷을 내보냅니다. 프로덕션 저작 애플리케이션에서는 이 값을 Titan-Lumen의 리비전 인식 서비스에 연결할 수 있지만, 인증, 스토리지 및 충돌 처리는 별도로 제공해야 합니다. 미리보기에 표시된 시간 관련 문장은 샘플 텍스트일 뿐 성능 측정 결과가 아닙니다.

## 격리된 연산 실행하기 {#execute-a-bounded-computation}

배수나 배열을 변경한 다음 표현식을 실행해 보세요. 결과는 브라우저 워커 내부의 새로운 QuickJS 실행 환경에서 생성되며, 미리 기록된 출력값이 아닙니다. 이 예제에는 DOM, 네트워크, 파일 시스템 또는 호스트 자격 증명이 전혀 전달되지 않습니다.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

구문 오류가 발생하면 결과 영역에 표시됩니다. 이후 다시 실행하면 새로운 실행 환경이 시작됩니다. 이 플레이그라운드는 JavaScript 연산을 시연하기 위한 것이며, Omnitron SDK를 가져오거나 원격 서비스를 호출하지 않습니다.

## 하나의 문서를 여러 형식으로 읽기 {#read-one-document-in-several-formats}

아래의 탭은 Lumen 문서 지시자(directive)입니다. 탭의 콘텐츠는 정적 HTML에 이미 포함되어 있으며, 브라우저 동작을 통해 선택 기능과 키보드 내비게이션이 추가됩니다. 화살표 키를 사용해 탭을 전환하거나, Home 및 End 키로 양 끝 탭으로 이동할 수 있습니다.

:::tabs{label="Lumen 문서 하나 살펴보기"}
:::tab{label="HTML" value="html"}
제목, 표, 내비게이션이 포함된 [아키텍처 문서](./architecture.md)를 읽어 보세요.
:::
:::tab{label="Markdown" value="markdown"}
[아키텍처 Markdown 미러](/ko/docs/lumen/architecture.md)를 열어 동일한 공개 텍스트를 확인해 보세요.
:::
:::tab{label="에이전트 인덱스" value="agents"}
내비게이션을 스크래핑하지 않고 문서를 찾으려면 [에이전트 인덱스](https://omnitron.dev/llms.txt)를 사용하세요.
:::
:::

## 이 발행물 검색하기 {#search-this-publication}

헤더의 검색 컨트롤을 열고 **Lumen 아키텍처**를 검색한 뒤, 검색 결과를 클릭해 실제 문서로 이동해 보세요. 클라이언트는 이 사이트의 발행된 출력물에서 Pagefind 에셋을 불러오며, Titan 검색 서비스는 관여하지 않습니다. [API 인덱스](../reference/api-index.mdx)는 생성된 심볼 목록을 대상으로 패키지 및 가져오기 경로(import-path) 필터를 제공하는 별도의 대화형 뷰입니다.

검색과 필터링은 서로 다른 질문에 답합니다. 전문 검색은 설명 문서를 찾아 주고, API 인덱스는 공개 export를 식별합니다. 두 기능 모두 설명된 런타임 동작이 테스트되었음을 보장하지는 않습니다.

## 렌더링 경계 살펴보기 {#inspect-rendering-boundaries}

[저작 가이드](./authoring.md)에는 브라우저에서 실제로 렌더링되는 Mermaid 다이어그램, 빌드 시점의 KaTeX 출력, 그리고 Twoslash 타입 쿼리가 포함되어 있습니다. 이들의 초기 HTML과 활성화된 상태를 비교해 보세요. 다이어그램의 소스 폴백(fallback), 수식의 조판된 HTML, 컴파일러가 생성한 주석은 각각 파이프라인의 서로 다른 단계를 반영합니다.

구현 세부 사항은 [이 사이트의 빌드](./this-site.md)를 참고하세요. 지원되는 문법과 등록 방법은 [저작 가이드](./authoring.md)를 확인하세요. 이 데모들은 사이트의 기존 Prism 테마와 Lumen 아일랜드 런타임을 사용하며, 별도의 애플리케이션 프레임워크를 추가하지 않습니다.

## 함께 보기 {#see-also}

- [아키텍처](./architecture.md)
- [저작 예제](./authoring.md)
- [사용 사례](./use-cases.md)
- [엔지니어링 비교](./comparison.md)
- [이 사이트의 구현](./this-site.md)
