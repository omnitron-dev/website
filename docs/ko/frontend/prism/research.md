---
sidebar_position: 12
id: "ko/frontend/prism/research"
slug: "/ko/docs/frontend/prism/research"
title: "연구 워크스페이스"
description: "공유 MUI 테마를 기반으로 하는 과학 문서, 블록 편집 및 타입이 지정된 지식 그래프입니다."
locale: "ko"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# 연구 워크스페이스 {#research-workspaces}

Prism은 연구 애플리케이션을 위해 독립적으로 조합할 수 있는 컴포넌트를 제공합니다:

| 컴포넌트 | 임포트 경로 | 역할 |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown, 수식, 독립형 Mermaid 다이어그램(`embeddedMedia="text"` 엄격한 텍스트 플로차트 허용 목록), 색인이 포함된 다중 페이지 아티클, 페이지 기반 비교(제어/비제어 변경 사항 탐색 및 `renderChangeActions` 포함), 정확한 소스 매핑 인용(`createResearchArticle`, `createResearchQuoteMapper`)을 렌더링합니다. |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | 실시간 Netron 협업(`ResearchCollaboration`, `createNetronResearchTransport`), 영속적인 오프라인 초안(`openResearchDraft`, `listResearchDrafts`), 리비전 히스토리, 앵커 기반 토론 및 제안을 통해 과학 블록, 표, 시각적 LaTeX 수식을 편집합니다. |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | 조건부 다단계 검토 경로를 설계하고(`createResearchRoute`, `researchRouteError`), 검토 분석 및 추세를 확인하며(`exportReviewOverview`, `researchReviewMetrics`), 개인 수신함 알림을 관리합니다. |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | 포커스를 유지하는 탐색과 제한된 포트를 통해 엔티티, 타입이 지정된 관계 및 중첩된 이웃 구조를 검사합니다. |

각 컴포넌트에 해당하는 `styles.css` 하위 경로를 임포트하고 애플리케이션의 Prism
테마 아래에서 렌더링하세요. 버튼, 검색 필드, 삽입 대화상자 및 블록 메뉴는
MUI를 사용하므로 애플리케이션 컴포넌트 오버라이드와 로캘 설정이 워크스페이스
내부에도 동일하게 적용됩니다.

`parseResearchMarkdown`은 수식 렌더러를 로드하지 않고도 인라인 수식과 블록
수식을 인식합니다. 명시적인 `{#id}` 헤딩 앵커, 네임스페이스가 지정된
`#fragment` 링크, 그리고 Docusaurus 스타일 콜아웃(`:::tip[Title]`,
`:::tip "Title"`, `:::tip{title="Title"}`, 바깥쪽 쌍에 콜론을 추가하는 중첩
콜아웃, 평탄화 전에 깊이 제한이 적용되는 리터럴 미매칭 오프너,
코드/수식/원시 HTML 내부의 온전한 펜스, 완전한 HTML 주석이나 단순한 짝을 이룬
`<div>` 바로 뒤의 콜아웃 등. 복잡한 HTML 블록 뒤에는 빈 줄이 필요하며, 기본
`'research'` 프로필은 헤딩을 리터럴 그대로 처리합니다)을 선언하는 문서를 렌더링할
때는 `ResearchDocument` 또는 `parseResearchMarkdown`에
`sourceProfile="docusaurus"`를 전달하세요. 리더와 에디터는 Prism에 선언된
KaTeX 의존성을 통해 렌더링되며, Markdown 토크나이저는 Prism에 내장되어
있습니다. 사용자는 두 번째 렌더러 버전을 별도로 오버라이드할 필요가 없습니다.
다이어그램은 자연 너비까지 중앙 정렬되며 좁은 화면에서는 가로 스크롤이 생기기
전에 75%까지 축소됩니다. 커스텀 렌더러는
`@omnitron-dev/prism/components/doc-layout`의
`diagramMediaStyle(viewBox, fit)` 및 `useDiagramFontRevision(fontFamily)`를
통해 동일한 크기 조정 방식을 공유할 수 있습니다.

## 하나의 시각적 시스템 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ko" />

색상은 `theme.palette`에서, 에디터 및 그래프의 모서리 반경은
`theme.shape.borderRadius`에서 가져옵니다. 전역 `button` 또는 `input` CSS를
추가하는 대신 [Prism 테마](./theme.md)를 통해 이를 오버라이드하세요.
과학 컴포넌트는 두 개의 상속되는 CSS 변수도 함께 노출합니다:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

첫 번째 변수는 구조적 경계를 제어합니다. 두 번째 변수는 키보드 포커스와
에디터의 삽입 표시기를 제어합니다. 선택 상태는 레이아웃을 이동시키지 않으면서
색상만 변경합니다. React Flow 노드, 컨트롤, 엣지 및 검색 가능한 색인 모두
동일한 팔레트를 상속합니다. 네이티브 캔버스 컨트롤은 그래프 범위 내로 유지됩니다.

`className`과 `sx`를 통해 인스턴스별 조합이 가능합니다. 그래프와 에디터 레이블은
구성 가능하므로, 컨트롤을 현지화하려면 `labels` 객체를 전달하세요. 그래프의
`renderDetails` 슬롯에는 애플리케이션 백엔드에 Prism을 결합하지 않고도
애플리케이션별 리비전 및 검증 정보를 담을 수 있습니다.

## 문서 시맨틱과 지식 시맨틱의 분리 유지 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ko" />

`ResearchEditor`는 `initialSource`를 받습니다. `onChange` 콜백은
`ResearchSnapshot`을 전달하며, `getSource()`를 호출하여 정확한 현재 소스를
얻을 수 있습니다. 명령형 `ResearchEditorHandle.getSnapshot()`은 마지막으로
전달된 트랜잭션을 포함해 동일한 상태를 읽습니다. ProseMirror 필터가 문서,
블록 소스 또는 링크 편집 트랜잭션을 거부하면 에디터는 `source_rejected`를
발생시키고 사용자의 입력을 그대로 유지한 채 편집 대화상자를 열어 둡니다. 다른
에디션을 로드할 때는 React key를 교체하거나, 교체하기 전에 기존 초안을
명시적으로 조정하세요. `readOnly`는 contenteditable 표면 자체의 편집을
비활성화합니다.

등록된 과학 위젯은 명시적인 타입/버전 엔트리를 사용합니다. 문서는 새로운
실행 가능 위젯을 스스로 인가할 수 없습니다. 지원되지 않는 소스 블록은 그대로
보존되며, 호스트의 위젯 레지스트리를 변경해도 초안이 폐기되지 않습니다.

`KnowledgeGraph`는 안정적인 엔티티 및 관계 식별자를 가진
`KnowledgeGraphData`를 받습니다. 관계는 순서가 지정된 입력/출력 포트를 가지며
임의의 쌍별 엣지로 평탄화되지 않습니다. 컴포넌트는 투영 전에 참조를 검증하고
`visibleBudget`으로 표시되는 이웃 범위를 제한합니다. 생략된 관계는 명시적으로
카운트됩니다. 드래그는 `onLayoutChange`를 통해 시각적 좌표만 변경하며 지식
관계 자체를 변경하지는 않습니다.

엣지 역할은 함께 측정 및 배치되며, 노드 경계를 피하면서 겹치지 않는 레이블
박스로 표시됩니다. 점선 지시선은 위치가 이동된 레이블과의 연결을 유지하며,
반복되는 역할은 절대 병합되지 않습니다. `edgeLabelGap`과
`edgeLabelMaxWidth`로 간격과 줄바꿈을 구성할 수 있습니다. 화면에
맞추기(Fit-to-view)는 레이블 영역까지 포함합니다. 선을 클릭하면 관계가
선택되며, 드래그는 계속해서 좌표만 변경합니다. 그래프를 확장하면 보이는 그래프
제목(`labels.title`)에서 접근성 이름을 가져오는 전체 화면 대화상자가 열리며,
Escape를 누르거나 축소(Collapse)를 누르면 인라인 확장 버튼(`labels.expand` /
`labels.collapse`)으로 키보드 포커스가 복원됩니다.

영속성, 권한, 리비전 선택 및 증명 확인은 호스트가 소유합니다. 시각적 선택이나
렌더링된 수식은 증명 인증서가 아닙니다. 검증 상태와 진단 정보는 호스트에서
`renderDetails`와 일반 Prism 컴포넌트를 통해 제공하세요.

## 인플레이스 수식 편집 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ko" />

인라인 수식과 디스플레이 수식은 문서 내부에서 열립니다. 수식을 클릭하거나
화살표 키로 인접한 인라인 수식으로 진입하세요. `Ctrl/Command + Shift + M`으로
인라인 수식을 삽입할 수 있습니다. `Escape` 또는 `Enter`를 누르면 문서로
돌아가며, `Shift + Enter`는 MathLive용으로 유지됩니다. 경계 화살표 키를 누르면
수식 밖으로 이동합니다. 도달 가능한 인접 텍스트가 없는 디스플레이 수식은
종료 시 편집 가능한 단락을 하나 생성합니다. LaTeX 소스 필드에서의 편집을
포함해 모든 수식 편집은 문서의 실행 취소/다시 실행 히스토리에 참여합니다.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels`는 호스트 컨트롤을 현지화하고, `math.locale`은 MathLive의 로캘을
선택합니다. MathLive는 문서 전체에 걸친 로캘과 가상 키보드를 사용합니다.
한 페이지에 있는 에디터들은 애플리케이션의 로캘을 공유해야 합니다. 호스트는
`math.options`를 통해 매크로, 인라인 단축키 및 키 바인딩을 구성할 수
있습니다. 이는 초기 신뢰 설정이므로 이를 교체하려면 입력 컴포넌트를 다시
마운트해야 합니다. 가져온 문서 텍스트는 실행 가능한 구성을 절대 제공하지
않습니다.

`MathInput`은 독립적으로도 사용할 수 있습니다. 제어되는 `value`와
`onChange`를 제공하세요. `false`를 반환하면 편집이 동기적으로 거부됩니다.
`onExit`은 포커스를 호스트로 되돌리고, `onHistory`는 실행 취소/다시 실행을
호스트의 트랜잭션 히스토리에 위임합니다. `readOnly`, 레이블 및 값은 반응형을
유지합니다. 초안 저장소와 충돌 해결은 호스트가 소유합니다.

시각적 엔진은 [MathLive](https://mathlive.io/mathfield/guides/integration/)이며
첫 편집 시 로드됩니다. 폰트는 로컬에 번들링되어 있으며, 컴포넌트는 CDN 애셋,
사운드 파일 또는 연산 엔진을 로드하지 않습니다. MUI 컨트롤과 키보드 색상은
Prism 테마를 상속합니다. 새니타이저는 활성 마크업과 외부 리소스 참조를 제거하는
동시에 수식 레이아웃, 편집 가능한 입력 싱크 및 로컬 SVG 아이콘을 보존합니다.
시각적 로딩에 실패하더라도 LaTeX 소스 필드는 계속 사용할 수 있습니다.

수정하지 않은 블록은 줄 바꿈 문자를 포함해 정확한 원본 소스를 유지합니다.
편집된 블록은 Markdown/LaTeX로 직렬화되며, 인접한 수정되지 않은 블록은
바이트 단위로 동일하게 유지됩니다. 지원되지 않는 수식 메타데이터는 소스 보존
블록 에디터에 그대로 유지됩니다. 빈 시각적 슬롯은 `\placeholder{}`로
명시적으로 저장됩니다. 구문 오류는 원본 소스와 함께 표시된 상태로 남습니다.
입력 및 문서 크기 제한은 잘린 표현식을 저장하는 대신 변경 사항을 원자적으로
거부합니다.

이는 표기법 편집 기능입니다. 수학적 동치성을 판별하거나, 증명을 검증하거나,
인증서를 부여하지 않으며, 이러한 작업은 호스트의 검증 서비스에 속합니다. 길이
제한은 임의의 LaTeX 또는 신뢰할 수 있는 사용자 정의 매크로에 대한 실행 시간
상한을 보장하지 않습니다.

### 지식 그래프의 관찰 배지 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity`와 `KnowledgeRelation`은 선택적인
`badges: readonly KnowledgeBadge[]`를 받습니다. 각 배지는 `label`과 선택적
MUI `tone`(`default`, `info`, `success`, `warning`, `error`)을 가집니다.
캔버스와 색인은 줄 바꿈이 가능한 동일한 MUI 칩을 렌더링하며, 배지 텍스트는
색인 검색에 포함됩니다. 관찰 정보를 업데이트해도 객체 식별자, 선택 상태 및
결합 구조(incidence structure)는 보존됩니다.

배지는 호스트가 제공하는 관찰 결과입니다. Prism은 색상, 관계 또는 성공적인
레이아웃으로부터 증명 유효성이나 의존성 최신 여부를 추론하지 않습니다. 예를
들어 `Judgment verified`와 `Review dependencies`처럼 독립적인 차원을 분리해
유지하고, 인스펙터에서도 정확한 관찰 식별자를 유지하세요.

중첩된 이웃 구조를 탐색할 때는(`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) 그래프 전환 전반에
걸쳐 포커스와 반복 포트 경계가 예측 가능하게 유지되도록
`@omnitron-dev/prism/components/knowledge-graph`의
`useKnowledgeNavigation`을 사용하세요. 동일한 하위 경로에서는 React 외부에서
제한된 뷰를 검증하고 투영하기 위한 그래프 모델 유틸리티인
`validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` 및
`defaultKnowledgeGraphLabels`도 내보냅니다.

## 협업 편집, 초안 및 리뷰 워크플로 {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)과 함께 사용하면
`@omnitron-dev/prism/components/research-editor`는 엔드투엔드 협업 편집 및
출판 리뷰 프리미티브를 제공합니다.

- **실시간 협업 및 오프라인 초안:** `CollaborativeResearchEditor`는
  `ResearchEditor`를 `ResearchCollaboration` 및 `createNetronResearchTransport`로
  감싸 범위 편집(range edits), 피어 선택 영역(`ResearchPeerSelection`),
  리비전 기록(`ResearchHistoryTransport`), 영역 단위 충돌 해결(`ResearchMergePlan`)을
  스트리밍하며, `openResearchDraft` 및 `listResearchDrafts`를 통해 영속적인
  오프라인 초안을 저장합니다(동시 세션이나 폐기된 세션에서는
  `ResearchDraftConflictError` 또는 `ResearchDraftRevokedError`가 발생합니다).
- **대용량 논문, 다이어그램, 비교 및 시각적 수식:** `createResearchArticle` /
  `createResearchArticleAsync`는 대규모 과학 원고를 소스 위치 기반 페이지로
  인덱싱합니다(`ResearchArticle`, `ResearchComparison` — `initialChangeIndex`,
  제어형 `changeIndex` / `onChangeIndexChange(index, change)` 및
  `renderChangeActions(change, index)` 지원 — Mermaid 로딩 전에 엄격한
  텍스트 전용 플로우차트를 허용하면서 비-Mermaid 엔진은 소스 블록으로 유지하는
  `embeddedMedia?: 'inline' | 'text'`를 갖춘 독립형 `ResearchDiagram`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`;
  `createResearchArticleAsync`에 `signal`이 전달되면 첫 번째 동기 파싱 전에
  마이크로태스크를 양보하여 동일 턴에서 대체된 편집이 작업을 건너뛰도록 하고,
  중단 시 즉시 타이머를 정리합니다). 또한 `ResearchEditor`는 논문 페이지 전반의
  편집, TipTap 내 표 구조 변경 및 재인덱싱 중 수식 초안 유지를 지원합니다.
- **토론, 제안 및 워크플로:** `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` 및 `ResearchNotifications`는 앵커 기반 문단 스레드,
  `@` 멘션, 변경 제안 및 다단계 승인 상태를 Titan-Lumen RPC 트랜스포트에
  연결합니다.
- **리뷰 라우트, 분석 및 수신함:** `ResearchRouteBuilder`는 조건부 중첩
  승인 라우트 및 리뷰어 단계(`createResearchRoute`, `researchRouteError`)를
  편집합니다. `ResearchReviewDashboard` 및 `ResearchReviewInsights`는 실시간
  리뷰 기간을 필터링하고(방문당 동시 페이지 로드를 최대 2개로 제한하고 후행
  새로고침을 병합함), 추세 막대에서 일치하는 문서로 이동하며, 권한이 부여된
  CSV/JSON 보고서(`exportReviewOverview`, `researchReviewMetrics`)를 내보냅니다.
  `ResearchNotificationCenter` 및 `ResearchInbox`는 개인 수신함 항목을
  표시하고 Netron을 통해 읽음 확인을 동기화합니다.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
