---
id: "ko/frontend/prism/accessibility"
slug: "/ko/docs/frontend/prism/accessibility"
title: "접근성"
description: "Prism을 활용한 색각 이상 시뮬레이션, 키보드 상호작용 및 접근성 있는 화면 구성 방법을 안내합니다."
locale: "ko"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# 접근성 {#accessibility}

Prism의 접근성 하위 경로(subpath)는 `VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, `VISION_MODE_OPTIONS`와 같은 **색각 이상 시뮬레이션(vision simulation)** 도구를 내보냅니다. 일반적인 ARIA, 스킵 링크(skip-link), 포커스 및 키보드 헬퍼는 `@omnitron-dev/prism/core`에 제공됩니다(`SkipLink`, `srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, `useOverlayFocusReturn`). 컴포넌트 접근성은 애플리케이션에서 제공하는 레이블, 시맨틱, 포커스 동작에 따라서도 달라집니다.

## 색각 인지 시뮬레이션 {#simulate-colour-perception}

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

지원되는 모드는 `normal`, `protanopia`, `deuteranopia`, `tritanopia`, `achromatopsia`입니다. 또한 이 훅은 `toggle`, `reset`, `isFiltered`를 노출합니다. 프로바이더는 SVG 필터를 설치하고 선택한 모드를 전역적으로 적용합니다. 개발 환경이나 미리보기 화면에서는 눈에 띄는 초기화(reset) 컨트롤과 함께 사용하세요.

| 프로바이더 옵션 | 설명 |
| --- | --- |
| `defaultMode` | 저장된 사용자 설정이 없을 때 적용되는 초기 모드입니다. |
| `storageKey` | 설정을 저장할 키입니다. 기본값은 `prism-vision-mode`입니다. |
| `disablePersistence` | 저장된 설정을 읽거나 쓰지 않고 시작합니다. |
| `attributeName` | 필터에 사용하는 속성 이름입니다. 기본값은 `data-vision`입니다. |

시뮬레이션은 색상에만 의존하는 구분 요소를 찾는 데 유용합니다. 다만 대비(contrast)를 측정하거나, 표준 준수 여부를 판별하거나, 키보드 및 보조 기술(assistive-technology) 테스트를 대체하지는 않습니다.

## 접근성 있는 화면 구성 {#compose-accessible-screens}

| 영역 | 애플리케이션 책임 |
| --- | --- |
| 아이콘 전용 액션 | `aria-label`과 같은 명확한 접근 가능한 이름을 제공하세요. 콤팩트한 원형 아이콘 포커스 링에는 [`iconFocusRingProps`](./theme.md#mixins)를 사용하세요. |
| 입력 필드 | 레이블과 설명을 연결하고, 유효성 검사 오류를 해당 필드에 연결하세요. |
| 다이얼로그 및 드로어 | 초기 포커스, Escape 키 동작, 포커스 복원을 확인하세요. 임시 `Drawer`는 보이는 `title`에서 `aria-labelledby`를 자동으로 연결하고, 현지화된 `closeLabel`을 지원하며, `44 × 44` px 닫기 버튼을 강제하고, `useOverlayFocusReturn`을 통해 순서가 지정된 `fallbackFocusRef` 배열을 받습니다(`visualViewport`, 잘리는 스크롤 컨테이너, sticky 요소 겹침 여부 확인 포함). |
| 테이블 및 비교 | 제목 구조를 유지하고, 정렬 상태를 노출하며, `selectionLabels`로 `AdminDataTable` 체크박스를 현지화하세요. 행 상세 드로어가 새로고침이나 빈 상태에서도 유지되는 포커스 폴백(fallback)이 필요할 때는 `viewportRef`를 전달하고, 안정적인 행 키(`rowKey` 또는 `row.id`)를 제공하여 백그라운드 `refreshing` 업데이트(확장된 키 기반 상세 행 내부 포함)와 페이지네이션 전환(비어 있는 페이지로 전환되는 경우 포함) 중에도 `AdminDataTable`이 키보드 포커스를 유지하도록 하세요. 또한 잘린 `:focus-visible` 컨트롤의 자동 가로 스크롤 노출과 200% 텍스트 크기에서의 일괄 작업 줄바꿈을 활용하고, 공유 범위 수치 비교에는 [`ComparisonScale`](./components.md#table)을 사용하세요. |
| 대화형 대상 및 비활성화된 컨트롤 | 브레드크럼(breadcrumb) 링크는 `24 × 24` px 대상 크기를 보장합니다. 스크롤 가능한 `Tabs`는 안쪽 포커스 아웃라인(`outlineOffset: -4`)을 사용하며, 포커스가 다른 곳으로 이동하면 지연된 닫기 포커스 복원을 취소합니다. `ConfirmDialog`는 `busy` 또는 `disabled`로 인해 포커스된 액션 버튼이 비활성화될 때 `Escape` 키 동작이 다이얼로그 내부에 유지되도록 포커스를 `[role="dialog"]`로 이동합니다. `FilterToolbar`는 불리언 칩에 `aria-pressed`를, 숫자 범위 경계에는 `<fieldset>`/`<legend>`를 노출합니다. `DurationPicker`는 `onValidityChange`와 `role="alert"`를 통해 유효하지 않은 임시 입력을 알립니다. 사용할 수 없는 `Editor` 툴바 액션은 실제로 비활성화되어 Tab 순서에서 건너뛰어집니다. 장식용 [`MapMarker`](./maps.md#mapmarker) 레이블에는 `interactive={false}`를 설정해 `inert`를 적용하세요. |
| 비동기 결과 | 로딩, 빈 상태, 실패 상태를 제공하고 의미 있는 변경 사항을 스크린 리더에 알리세요. |
| 상태 색상 | 색상뿐만 아니라 텍스트나 아이콘 모양을 함께 제공하세요. |
| 모션 | 동작 감소 설정을 준수하세요(`prefers-reduced-motion: reduce` 환경에서는 `FormAlert`의 `autoScroll`이 `'instant'`로 전환되고 임시 `Drawer`는 `transitionDuration={0}`을 사용합니다). |

기본 컨트롤의 시맨틱에서 시작하세요. 버튼을 클릭 가능한 `div`로 대체하지 마세요. 커스텀 렌더러와 슬롯은 기본 컴포넌트가 제공하는 시맨틱을 제거할 수 있으므로 최종 조합 결과를 테스트해야 합니다.

## 메뉴 및 팝오버 {#menus-and-popovers}

`createPrismTheme` 또는 `PrismProvider` 환경에서는 `open`이 `false`가 되는 즉시 메뉴, Select 드롭다운, 팝오버가 포인터 입력을 해제합니다. 종료 애니메이션이 DOM에서 계속 진행 중이더라도 인접한 컨트롤에 대한 다음 클릭이 즉시 동작합니다. 열려 있는 오버레이는 MUI의 외부 클릭(click-away) 동작, 키보드 탐색, 포커스 복원 기능을 그대로 유지합니다. 다이얼로그 내부의 메뉴를 닫더라도 부모 다이얼로그는 모달 상태를 유지합니다.

트리거(trigger)는 마운트된 상태로 유지하고 접근 가능한 이름을 부여하세요. 기본 Escape 키 및 포커스 복원 동작을 그대로 사용하세요. 애니메이션 문제를 우회하려고 이를 비활성화하면 키보드 사용자가 갇힐 수 있습니다. Prism의 `Select`, `TextField`(`select` 사용 시), `Field.Select`, `DurationPicker` 단위 선택기, 테이블 페이지네이션 메뉴는 필드를 다시 마운트하지 않고도 빠른 Escape + 재오픈 시 로빙(roving) 메뉴 포커스를 선택된 옵션으로 초기화합니다. `AdminDataTable`에서는 열려 있는 포털(portalled) 페이지당 행 수 메뉴가 읽기 작업에 의해 중단되면 즉시 닫힙니다. 상호작용에서 시각적 제거가 즉시 필요한 경우, `@omnitron-dev/prism/ui`에서 내보내는 MUI `Menu`의 일반 공개 API를 통해 `transitionDuration={{ exit: 0 }}`을 전달할 수 있습니다.

선택 직후의 첫 번째 클릭, 즉시 다시 열기, Escape 후 Tab 이동, 그리고 다이얼로그 내부의 메뉴를 테스트하세요. 애니메이션이 끝날 때까지 차단된 클릭을 재시도하는 테스트는 첫 번째 클릭 유실 버그를 가릴 수 있습니다.

## 검증 루프 {#verification-loop}

Tab, Shift+Tab, Enter, Space, Escape만 사용하여 대표적인 화면을 탐색해 보세요. 라이트/다크 두 테마 모두에서 포커스 표시가 명확히 보이는지 확인한 뒤, 확대(zoom)와 좁은 뷰포트에서도 테스트하세요. 저장소의 테스트 애플리케이션용 `pnpm -F @omnitron-dev/prism test:a11y` 스위트를 실행하고 직접 작성한 화면에 대한 검사도 추가하세요. 컴포넌트 수준 예제는 [React 테스팅](../../testing/react.md) 문서를 참고하세요.
