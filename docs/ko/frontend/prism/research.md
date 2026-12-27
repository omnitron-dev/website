---
sidebar_position: 12
id: "ko/frontend/prism/research"
slug: "/ko/docs/frontend/prism/research"
title: "연구 워크스페이스"
description: "공유 MUI 테마를 사용하는 과학 문서, 블록 편집 및 타입 지정 지식 그래프."
locale: "ko"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# 연구 워크스페이스 {#research-workspaces}

Prism은 연구용 애플리케이션을 위해 독립적으로 조합할 수 있는 컴포넌트를 제공합니다:

| 컴포넌트 | 가져오기 | 역할 |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown, 수식, 다이어그램, 소스 메타데이터 및 등록된 인터랙티브 블록 렌더링 |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | 과학 문서 블록 편집 및 정확한 소스 스냅샷 전달 |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX를 인플레이스 시각 모드로 편집하거나 소스 필드를 통해 편집 |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | 그래프 또는 검색 가능한 인덱스를 통해 엔티티와 타입 지정 관계 검사 |

각 컴포넌트에 해당하는 `styles.css` 하위 경로를 가져와 애플리케이션의 Prism 테마 아래에서 렌더링합니다. 버튼, 검색 필드, 삽입 대화상자, 블록 메뉴는 모두 MUI를 사용하므로 애플리케이션의 컴포넌트 오버라이드와 로케일 설정이 워크스페이스 내부에도 동일하게 적용됩니다.

`parseResearchMarkdown`은 수식 렌더러를 로드하지 않고도 인라인 수식과 블록 수식을 인식합니다. 명시적인 `{#id}` 제목 앵커와 네임스페이스가 지정된 `#fragment` 링크를 선언하는 문서를 렌더링할 때는 `ResearchDocument` 또는 `parseResearchMarkdown`에 `sourceProfile="docusaurus"`를 전달합니다(기본 `'research'` 프로필은 제목을 문자 그대로 처리합니다). 리더와 에디터는 Prism에 선언된 KaTeX 의존성을 통해 렌더링하며, Markdown 토크나이저는 Prism에 내장되어 있습니다. 사용 측에서 별도의 두 번째 렌더러 버전을 오버라이드할 필요가 없습니다. 다이어그램은 본래 너비까지 가운데 정렬되며, 좁은 화면에서는 가로 스크롤이 생기기 전에 최대 75%까지 축소됩니다. 커스텀 렌더러도 `@omnitron-dev/prism/components/doc-layout`의 `diagramMediaStyle(viewBox, fit)`과 `useDiagramFontRevision(fontFamily)`를 통해 동일한 크기 조정 동작을 공유할 수 있습니다.

## 단일 시각 시스템 {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ko" />

색상은 `theme.palette`에서 가져오며, 에디터와 그래프의 테두리 반경은 `theme.shape.borderRadius`에서 가져옵니다. 전역 `button` 또는 `input` CSS를 추가하는 대신 [Prism 테마](./theme.md)를 통해 이를 재정의합니다. 과학 문서 컴포넌트는 또한 상속되는 두 가지 CSS 변수를 노출합니다:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

첫 번째 변수는 구조적 경계를 제어하고, 두 번째 변수는 키보드 포커스와 에디터의 삽입 표시기를 제어합니다. 선택 상태는 레이아웃을 이동시키지 않고 색상만 변경합니다. React Flow 노드, 컨트롤, 엣지 및 검색 가능한 인덱스도 동일한 팔레트를 상속합니다. 네이티브 캔버스 컨트롤은 그래프 범위 내로만 제한됩니다.

`className`과 `sx`를 통해 인스턴스별 조합이 가능합니다. 그래프와 에디터 레이블은 구성할 수 있으며, `labels` 객체를 전달하여 컨트롤을 현지화할 수 있습니다. 그래프의 `renderDetails` 슬롯에는 Prism을 해당 애플리케이션의 백엔드와 결합하지 않고도 애플리케이션 고유의 리비전 및 검증 정보를 담을 수 있습니다.

## 문서와 지식 시맨틱 분리 {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ko" />

`ResearchEditor`는 `initialSource`를 받습니다. `onChange` 콜백은 `ResearchSnapshot`을 전달하며, `getSource()`를 호출하면 정확한 현재 소스를 얻을 수 있습니다. 명령형 `ResearchEditorHandle.getSnapshot()`은 마지막으로 전달된 트랜잭션을 포함하여 동일한 상태를 읽습니다. 다른 판본을 로드할 때는 React key를 교체하거나, 교체하기 전에 기존 초안을 명시적으로 조정합니다. `readOnly`는 contenteditable 표면 자체의 편집을 비활성화합니다.

등록된 과학 위젯은 명시적인 type/version 항목을 사용합니다. 문서는 새로운 실행 가능 위젯을 임의로 인가할 수 없습니다. 지원되지 않는 소스 블록은 그대로 보존되며, 호스트의 위젯 레지스트리를 변경하더라도 초안은 폐기되지 않습니다.

`KnowledgeGraph`는 안정적인 엔티티 및 관계 식별자를 가진 `KnowledgeGraphData`를 받습니다. 관계는 순서가 지정된 입력/출력 포트를 가지며, 임의의 쌍별(pairwise) 엣지로 평탄화되지 않습니다. 컴포넌트는 투영 전에 참조를 검증하고 `visibleBudget`으로 표시되는 주변 영역(neighbourhood)을 제한합니다. 생략된 관계는 명시적으로 집계됩니다. 드래그는 `onLayoutChange`를 통해 시각적 좌표만 변경할 뿐 지식 관계 자체를 변경하지는 않습니다.

엣지 역할(role)은 함께 측정 및 배치되며, 노드 경계를 피하면서 서로 겹치지 않는 레이블 상자를 사용합니다. 점선 지시선은 위치가 이동된 레이블과의 연결 관계를 유지하며, 반복되는 역할은 절대 병합되지 않습니다. `edgeLabelGap`과 `edgeLabelMaxWidth`는 간격과 줄바꿈을 구성합니다. 전체 보기(fit-to-view)는 레이블 영역까지 포함합니다. 선을 클릭하면 해당 관계가 선택되며, 드래그는 계속해서 좌표만 변경합니다. 그래프를 확장하면 보이는 그래프 제목(`labels.title`)을 접근성 이름으로 사용하는 전체 화면 대화상자가 열리며, Escape를 누르거나 축소(Collapse)를 실행하면 키보드 포커스가 인라인 확장 버튼(`labels.expand` / `labels.collapse`)으로 복원됩니다.

호스트는 영속성, 권한, 리비전 선택 및 증명 검증을 소유합니다. 시각적 선택이나 렌더링된 수식은 증명 인증서가 아닙니다. 검증 상태와 진단 정보는 호스트에서 `renderDetails`와 일반 Prism 컴포넌트를 통해 제공합니다.

## 인플레이스 수식 편집 {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ko" />

인라인 수식과 디스플레이 수식은 문서 내부에서 바로 열립니다. 수식을 클릭하거나 화살표 키로 인접한 인라인 수식으로 진입할 수 있습니다. `Ctrl/Command + Shift + M`은 인라인 수식을 삽입합니다. `Escape` 또는 `Enter`는 문서로 돌아가며, `Shift + Enter`는 MathLive용으로 유지됩니다. 경계 화살표 키를 누르면 수식 밖으로 이동합니다. 도달 가능한 인접 텍스트가 없는 디스플레이 수식은 빠져나올 때 편집 가능한 단락 하나를 생성합니다. 수식 편집 내용은 LaTeX 소스 필드에서의 편집을 포함하여 문서의 실행 취소/다시 실행 기록에 포함됩니다.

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

`math.labels`는 호스트 컨트롤을 현지화하고, `math.locale`은 MathLive의 로케일을 선택합니다. MathLive는 문서 전체에 적용되는 로케일과 가상 키보드를 사용합니다. 한 페이지에 있는 에디터들은 애플리케이션의 로케일을 공유해야 합니다. 호스트는 `math.options`를 통해 매크로, 인라인 단축키 및 키 바인딩을 구성할 수 있습니다. 이는 신뢰할 수 있는 초기 설정이므로 교체하려면 입력 컴포넌트를 다시 마운트해야 합니다. 가져온 문서 텍스트는 절대 실행 가능한 구성을 제공하지 않습니다.

`MathInput`은 독립적으로도 사용할 수 있습니다. 제어되는 `value`와 `onChange`를 제공하며, `false`를 반환하면 편집이 동기적으로 거부됩니다. `onExit`는 포커스를 호스트로 되돌려주며, `onHistory`는 실행 취소/다시 실행을 호스트의 트랜잭션 기록에 위임합니다. `readOnly`, 레이블 및 값은 반응형으로 유지됩니다. 호스트는 초안 저장 및 충돌 해결을 소유합니다.

시각 엔진은 첫 번째 편집 시 로드되는 [MathLive](https://mathlive.io/mathfield/guides/integration/)입니다. 글꼴은 로컬에 번들링되며, 컴포넌트는 CDN 에셋, 사운드 파일 또는 연산 엔진을 로드하지 않습니다. MUI 컨트롤과 키보드 색상은 Prism 테마를 상속합니다. 새니타이저(sanitizer)는 활성 마크업과 외부 리소스 참조를 제거하면서 수식 레이아웃, 편집 가능한 입력 싱크 및 로컬 SVG 아이콘을 보존합니다. 시각 엔진 로딩에 실패하더라도 LaTeX 소스 필드는 계속 사용할 수 있습니다.

수정하지 않은 블록은 줄바꿈 문자를 포함해 원본 소스를 그대로 유지합니다. 편집한 블록은 Markdown/LaTeX로 직렬화되며, 인접한 미수정 블록은 바이트 단위로 동일하게 유지됩니다. 지원되지 않는 수식 메타데이터는 소스 보존 블록 에디터에 남아 있습니다. 비어 있는 시각적 슬롯은 `\placeholder{}`로 명시적으로 저장됩니다. 구문 오류는 해당 소스와 함께 계속 표시됩니다. 입력 및 문서 제한을 초과하면 잘린 표현식을 저장하는 대신 변경 사항을 원자적으로 거부합니다.

이는 표기법 편집 기능입니다. 수학적 동치성을 입증하거나 증명을 검증하거나 인증서를 부여하지 않으며, 이러한 작업은 호스트의 검증 서비스에 속합니다. 길이 제한은 임의의 LaTeX나 신뢰할 수 있는 사용자 정의 매크로에 대한 시간 상한을 보장하지 않습니다.

### 지식 그래프의 관찰 배지 {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity`와 `KnowledgeRelation`은 선택적 속성인 `badges: readonly KnowledgeBadge[]`를 받습니다. 각 배지는 `label`과 선택적 MUI `tone`(`default`, `info`, `success`, `warning`, `error`)을 가집니다. 캔버스와 인덱스는 동일하게 줄바꿈되는 MUI 칩을 렌더링하며, 배지 텍스트는 인덱스 검색에 포함됩니다. 관찰 정보를 업데이트해도 객체 식별자, 선택 상태 및 결합 구조(incidence structure)는 보존됩니다.

배지는 호스트가 제공하는 관찰 정보입니다. Prism은 색상, 관계 또는 레이아웃 성공 여부만으로 증명의 유효성이나 의존성의 최신성을 추론하지 않습니다. 예를 들어 `Judgment verified`와 `Review dependencies`처럼 독립적인 차원을 분리하여 유지하고, 인스펙터에서 정확한 관찰 식별자를 유지합니다.
