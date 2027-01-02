---
id: "ko/frontend/prism/accessibility"
slug: "/ko/docs/frontend/prism/accessibility"
title: "접근성"
description: "Prism을 활용한 시각 시뮬레이션, 키보드 상호작용 및 접근성 있는 화면 구성 방법입니다."
locale: "ko"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# 접근성 {#accessibility}

Prism의 접근성 서브패스(subpath)는 **시각 시뮬레이션(vision simulation)** 도구인 `VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, `VISION_MODE_OPTIONS`를 내보냅니다. 일반적인 ARIA, 건너뛰기 링크(skip-link), 포커스 및 키보드 헬퍼는 `@omnitron-dev/prism/core`에 제공됩니다(`SkipLink`, `srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, `useOverlayFocusReturn`). 컴포넌트 접근성은 애플리케이션에서 제공하는 레이블, 시맨틱, 포커스 동작에도 좌우됩니다.

## 색각 시뮬레이션 {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

지원하는 모드는 `normal`, `protanopia`, `deuteranopia`, `tritanopia`, `achromatopsia`입니다. 훅은 `toggle`, `reset`, `isFiltered`도 함께 제공합니다. 프로바이더는 SVG 필터를 설치하고 선택된 모드를 전역으로 적용합니다. 눈에 잘 띄는 초기화 컨트롤과 함께 개발 또는 미리보기 환경에서 사용하십시오.

| 프로바이더 옵션 | 의미 |
| --- | --- |
| `defaultMode` | 저장된 기본 설정이 우선 적용되지 않을 때의 초기 모드 |
| `storageKey` | 상태 저장 키. 기본값은 `prism-vision-mode` |
| `disablePersistence` | 저장된 설정을 읽거나 쓰지 않고 시작 |
| `attributeName` | 필터에 사용되는 속성. 기본값은 `data-vision` |

시뮬레이션은 색상에만 의존하는 구분 요소를 찾는 데 도움이 됩니다. 하지만 명암비를 측정하거나 규격 준수를 보장하지 않으며, 키보드 및 보조 기술 테스트를 대체하지 않습니다.

## 접근성 있는 화면 구성 {#compose-accessible-screens}

| 영역 | 애플리케이션 책임 |
| --- | --- |
| 아이콘 전용 액션 | `aria-label`과 같은 명확한 접근성 이름을 제공하고, 작은 원형 아이콘 포커스 링에는 [`iconFocusRingProps`](./theme.md#mixins)를 사용합니다 |
| 입력 필드 | 레이블과 설명을 연결하고, 유효성 검사 오류를 해당 필드에 연결합니다 |
| 다이얼로그 및 드로어 | 초기 포커스, Escape 키 동작 및 포커스 복원을 확인합니다 |
| 테이블 및 비교 | 머리글을 유지하고 정렬 상태를 노출합니다. `AdminDataTable` 체크박스는 `selectionLabels`로 현지화하고, 백그라운드 `refreshing` 업데이트(키가 지정된 확장 상세 행 내부 포함) 및 키보드 페이지네이션 전환(비어 있게 되는 페이지 포함) 전반에서 `AdminDataTable`이 키보드 포커스를 임시 보관하고 복원할 수 있도록 안정적인 행 키(`rowKey` 또는 `row.id`)를 제공합니다. 공유 범위의 수치 비교에는 [`ComparisonScale`](./components.md#table)을 사용합니다 |
| 인터랙티브 타겟 및 비활성화된 컨트롤 | 브레드크럼(Breadcrumb) 링크는 `24 × 24` px 타겟 크기를 적용합니다. 스크롤 가능한 `Tabs`는 스크롤러 양쪽 가장자리에서 포커스 링이 잘리지 않도록 안쪽 여백 포커스 윤곽선(`outlineOffset: -4`)을 사용합니다. `ConfirmDialog`는 작업 중(busy) 상태로 인해 액션 버튼이 비활성화될 때 `Escape` 키 동작이 다이얼로그 내부에 유지되도록 `[role="dialog"]`로 포커스를 이동합니다. 사용할 수 없는 `Editor` 도구 모음 액션은 실제로 비활성화되어 Tab 순서에서 건너뜁니다. 장식용 [`MapMarker`](./maps.md#mapmarker) 레이블에는 `interactive={false}`를 설정하여 `inert`를 적용합니다 |
| 비동기 결과 | 로딩, 빈 상태 및 실패 상태를 제공하고, 의미 있는 변경 사항을 알립니다 |
| 상태 색상 | 색상 외에도 텍스트 또는 아이콘 형태를 함께 포함합니다 |
| 모션 | 동작 줄이기(reduced-motion) 설정을 존중합니다 |

기본 컨트롤의 시맨틱부터 올바르게 시작하십시오. 버튼을 클릭 가능한 `div`로 대체하지 마십시오. 커스텀 렌더러와 슬롯은 기본 컴포넌트가 제공하는 시맨틱을 제거할 수 있으므로 최종 조합을 반드시 테스트해야 합니다.

## 메뉴 및 팝오버 {#menus-and-popovers}

`createPrismTheme` 또는 `PrismProvider` 환경에서는 `open`이 `false`가 될 때 메뉴, Select 드롭다운 및 팝오버가 포인터 입력을 즉시 해제합니다. DOM에서 종료 애니메이션이 계속 진행 중이더라도 인접한 컨트롤을 다음으로 클릭할 때 즉시 동작합니다. 열려 있는 오버레이는 MUI의 외부 클릭 닫기(click-away) 동작, 키보드 내비게이션 및 포커스 복원을 유지합니다. 다이얼로그 내부의 메뉴를 닫아도 상위 다이얼로그의 모달 상태는 그대로 유지됩니다.

트리거를 마운트된 상태로 유지하고 접근성 이름을 부여하십시오. 기본 Escape 및 포커스 복원 동작을 그대로 사용하십시오. 애니메이션을 보완하기 위해 이를 비활성화하면 키보드 사용자가 고립될 수 있습니다. 또한 Prism의 `Select`, `TextField`(`select` 포함), `Field.Select`, 테이블 페이지네이션 메뉴는 필드를 다시 마운트하지 않고도 빠른 Escape 후 다시 열기 시 순회 메뉴 포커스(roving menu focus)를 선택된 옵션으로 재설정합니다. `AdminDataTable`에서는 포털(portal)로 열린 페이지당 행 수 메뉴가 읽기 작업에 의해 중단되면 즉시 닫힙니다. 상호작용에 즉각적인 시각적 제거가 필요한 경우 `@omnitron-dev/prism/ui`에서 내보내는 MUI `Menu`의 일반 공개 API를 통해 `transitionDuration={{ exit: 0 }}`을 전달할 수 있습니다.

선택 직후의 첫 번째 클릭, 즉시 다시 열기, Escape 후 Tab 이동, 그리고 다이얼로그 내부의 메뉴 동작을 테스트하십시오. 애니메이션이 끝날 때까지 차단된 클릭을 재시도하는 테스트는 첫 번째 클릭이 유실되는 문제를 가릴 수 있습니다.

## 검증 루프 {#verification-loop}

Tab, Shift+Tab, Enter, Space, Escape 키만 사용하여 대표적인 화면을 탐색해 보십시오. 라이트/다크 두 테마 모두에서 포커스 표시를 확인한 다음, 화면 확대 및 좁은 뷰포트에서도 테스트하십시오. 테스트 애플리케이션을 위해 리포지토리의 `pnpm -F @omnitron-dev/prism test:a11y` 스위트를 실행하고, 직접 구현한 화면에 대한 검사도 추가하십시오. 컴포넌트 수준의 예시는 [React 테스트](../../testing/react.md)를 참조하십시오.
