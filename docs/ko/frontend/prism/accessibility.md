---
id: "ko/frontend/prism/accessibility"
slug: "/ko/docs/frontend/prism/accessibility"
title: "접근성"
description: "Prism을 활용한 시각 시뮬레이션, 키보드 상호작용 및 접근성 기반 화면 구성에 대해 설명합니다."
locale: "ko"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# 접근성 {#accessibility}

Prism의 접근성 하위 경로는 **시각 시뮬레이션** 도구인 `VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` 및 `VISION_MODE_OPTIONS`를 내보냅니다. 일반적인 ARIA, 건너뛰기 링크(skip-link), 포커스 및 키보드 도우미는 `@omnitron-dev/prism/core`(`SkipLink`, `srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` 및 `useOverlayFocusReturn`)에 있습니다. 컴포넌트 접근성은 애플리케이션에서 제공하는 레이블, 시맨틱 및 포커스 동작에도 좌우됩니다.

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

지원 모드는 `normal`, `protanopia`, `deuteranopia`, `tritanopia`, `achromatopsia`입니다. 이 훅은 `toggle`, `reset` 및 `isFiltered`도 제공합니다. 프로바이더는 SVG 필터를 설치하고 선택한 모드를 전역으로 적용합니다. 개발 화면이나 미리보기 화면에서 눈에 띄는 재설정 컨트롤과 함께 사용하십시오.

| 프로바이더 옵션 | 의미 |
| --- | --- |
| `defaultMode` | 저장된 기본 설정이 우선 적용되지 않을 때 사용하는 초기 모드 |
| `storageKey` | 영구 저장 키. 기본값은 `prism-vision-mode` |
| `disablePersistence` | 저장된 기본 설정을 읽거나 쓰지 않고 시작 |
| `attributeName` | 필터에 사용되는 속성. 기본값은 `data-vision` |

시뮬레이션은 색상에 의존하는 구분 요소를 찾는 데 도움이 됩니다. 하지만 명암비를 측정하거나 표준 준수 여부를 입증하지 않으며, 키보드 및 보조 기술 테스트를 대체하지도 않습니다.

## 접근성을 갖춘 화면 구성 {#compose-accessible-screens}

| 화면 영역 | 애플리케이션 책임 |
| --- | --- |
| 아이콘 전용 작업 | `aria-label`과 같은 명확한 접근 가능한 이름을 제공하고, 컴팩트한 원형 아이콘 포커스 링에는 [`iconFocusRingProps`](./theme.md#mixins)를 사용합니다 |
| 입력 필드 | 레이블과 설명을 연결하고, 유효성 검사 오류를 해당 필드에 연결합니다 |
| 대화 상자 및 드로어 | 초기 포커스, Escape 키 동작 및 포커스 복원을 확인합니다. 임시 `Drawer`는 표시되는 `title`에서 `aria-labelledby`를 자동으로 연결하고, 지역화된 `closeLabel`을 지원하며, `44 × 44` px 닫기 버튼을 강제하고, `useOverlayFocusReturn`을 통해 순서가 지정된 `fallbackFocusRef` 배열을 받습니다(`visualViewport`, 클리핑 스크롤 컨테이너 및 sticky 겹침 확인 포함) |
| 테이블 및 비교 | 제목을 유지하고, 정렬 상태를 노출하며, `selectionLabels`로 `AdminDataTable` 체크박스를 지역화합니다. 행 상세 드로어가 새로고침이나 빈 상태 전반에 걸쳐 지속적인 포커스 폴백이 필요할 때는 `viewportRef`를 전달합니다. `AdminDataTable`이 백그라운드 `refreshing` 업데이트, 행 확장/정렬(평면 형제 `detail:` 행), 비활성화된 헤더 컨트롤, 사라지는 일괄 작업, 페이지네이션 전환(비어 있게 되는 페이지 포함) 전반에 걸쳐 키보드 포커스와 저장되지 않은 셀 편집 내용을 유지할 수 있도록 안정적인 행 키(`rowKey` 또는 `row.id`)를 제공합니다. 잘린 `:focus-visible` 컨트롤의 자동 수평 노출과 200% 텍스트 크기에서 일괄 작업이 줄바꿈되도록 하는 `scrollMarginBlock`을 활용하며, 공유 범위 숫자 비교에는 [`ComparisonScale`](./components.md#table)을 사용합니다 |
| 대화형 대상 및 비활성화된 컨트롤 | 브레드크럼 링크는 `24 × 24` px 대상 크기를 강제합니다. 스크롤 가능한 `Tabs`는 내부 포커스 윤곽선(`outlineOffset: -4`)을 사용하고, 포커스가 다른 곳으로 이동하면 지연된 닫기 포커스 복원을 취소합니다. `ConfirmDialog`는 `busy` 또는 `disabled`로 인해 포커스된 작업 버튼이 비활성화될 때 포커스를 `[role="dialog"]`로 이동시켜 `Escape` 키가 대화 상자 내부에 머무르도록 합니다. `FilterToolbar`는 불리언 칩에 `aria-pressed`를, 숫자 범위 경계에 `<fieldset>`/`<legend>`를 노출합니다. `DurationPicker`는 높은 확대 배율에서 긴 번역 단위 레이블을 줄바꿈하고 `onValidityChange`와 `role="alert"`를 통해 유효하지 않은 초안을 보고합니다. `CountrySelect`는 장식용 국기를 접근성 트리에서 제외한 채 각 국가를 한 번만 알리며, 독립형 `FlagIcon`은 이미지 오류 폴백 시 `role="img"` + `aria-label`을 유지합니다. 사용할 수 없는 `Editor` 도구 모음 작업은 실제로 비활성화되며 Tab 순서에서 건너뜁니다. 장식용 [`MapMarker`](./maps.md#mapmarker) 레이블에는 `interactive={false}`를 설정하여 `inert`를 적용합니다 |
| 비동기 결과 | 로딩, 빈 상태 및 실패 상태를 제공하고, 의미 있는 변경 사항을 알립니다 |
| 상태 색상 | 색상 외에도 텍스트나 아이콘 모양을 포함합니다 |
| 모션 | 동작 줄이기 설정을 존중합니다(`prefers-reduced-motion: reduce` 환경에서 `FormAlert`의 `autoScroll`은 `'instant'`로 전환되고 임시 `Drawer`는 `transitionDuration={0}`을 사용합니다) |

기본 컨트롤의 시맨틱에서 시작하십시오. 버튼을 클릭 가능한 `div`로 대체하지 마십시오. 사용자 지정 렌더러와 슬롯을 사용하면 기본 컴포넌트가 제공하는 시맨틱이 제거될 수 있으므로 최종 구성을 테스트해야 합니다.

## 메뉴 및 팝오버 {#menus-and-popovers}

`createPrismTheme` 또는 `PrismProvider` 환경에서 메뉴, Select 드롭다운 및 팝오버는 `open`이 `false`가 되면 포인터 입력을 해제합니다. DOM에서 퇴장 애니메이션이 계속 진행 중일 수 있지만, 인접한 컨트롤에 대한 다음 클릭은 즉시 작동합니다. 열린 오버레이는 MUI의 외부 클릭 닫기(click-away) 동작, 키보드 탐색 및 포커스 복원을 유지합니다. 대화 상자 내부의 메뉴를 닫아도 상위 대화 상자의 모달 상태는 유지됩니다.

트리거를 마운트된 상태로 유지하고 접근 가능한 이름을 부여하십시오. 기본 Escape 키 및 포커스 복원 동작을 사용하십시오. 애니메이션을 보완하기 위해 이를 비활성화하면 키보드 사용자가 고립될 수 있습니다. Prism의 `Select`, `TextField`(`select` 포함), `Field.Select`, `DurationPicker` 단위 선택기 및 테이블 페이지네이션 메뉴는 필드를 다시 마운트하지 않고도 빠르게 Escape 키를 누른 뒤 다시 열 때 이동식(roving) 메뉴 포커스를 선택된 옵션으로 재설정합니다. `AdminDataTable`에서는 읽기로 인해 중단될 경우 포털로 렌더링된 열린 페이지당 행 수 메뉴가 즉시 닫힙니다. 상호작용에서 즉각적인 시각적 제거가 필요한 경우, `@omnitron-dev/prism/ui`에서 내보내는 MUI `Menu`는 일반 공개 API를 통해 `transitionDuration={{ exit: 0 }}`을 허용합니다.

선택 후 첫 번째 클릭, 즉시 다시 열기, Escape 키 입력 후 Tab 키 이동, 대화 상자 내부의 메뉴를 테스트하십시오. 애니메이션이 끝날 때까지 차단된 클릭을 재시도하는 테스트는 첫 번째 클릭이 누락되는 문제를 가릴 수 있습니다.

## 검증 루프 {#verification-loop}

Tab, Shift+Tab, Enter, Space 및 Escape 키만 사용하여 대표적인 화면을 탐색해 보십시오. 두 테마 모두에서 포커스 표시 상태를 확인한 다음, 확대/축소 및 좁은 뷰포트를 테스트하십시오. 저장소의 테스트 애플리케이션용 `pnpm -F @omnitron-dev/prism test:a11y` 스위트를 실행하고, 직접 작성한 화면에 대한 검사도 추가하십시오. 컴포넌트 수준 예제는 [React 테스트](../../testing/react.md)를 참고하십시오.
