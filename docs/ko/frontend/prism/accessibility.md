---
id: "ko/frontend/prism/accessibility"
slug: "/ko/docs/frontend/prism/accessibility"
title: "접근성"
description: "Prism을 활용한 시각 시뮬레이션, 키보드 상호작용 및 접근성 있는 화면 구성 방법입니다."
locale: "ko"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# 접근성 {#accessibility}

Prism의 접근성 하위 경로는 **시각 시뮬레이션** 도구인 `VisionModeProvider`, `useVisionMode`, `getVisionModeStyles`, `VISION_MODE_OPTIONS`를 내보냅니다. 일반적인 ARIA, 건너뛰기 링크(skip-link), 포커스 및 키보드 헬퍼는 `@omnitron-dev/prism/core`에 있습니다(`SkipLink`, `srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown`, `useOverlayFocusReturn`). 컴포넌트의 접근성은 애플리케이션에서 제공하는 레이블, 시맨틱, 포커스 동작에도 좌우됩니다.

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

지원되는 모드는 `normal`, `protanopia`, `deuteranopia`, `tritanopia`, `achromatopsia`입니다. 또한 이 훅은 `toggle`, `reset`, `isFiltered`를 제공합니다. 프로바이더는 SVG 필터를 설치하고 선택한 모드를 전역으로 적용합니다. 눈에 잘 띄는 초기화 컨트롤과 함께 개발 또는 미리보기 화면에서 사용하십시오.

| 프로바이더 옵션 | 의미 |
| --- | --- |
| `defaultMode` | 저장된 기본 설정이 우선 적용되지 않을 때의 초기 모드 |
| `storageKey` | 영구 저장 키. 기본값은 `prism-vision-mode`입니다 |
| `disablePersistence` | 저장된 설정을 읽거나 쓰지 않고 시작합니다 |
| `attributeName` | 필터에 사용되는 속성. 기본값은 `data-vision`입니다 |

시뮬레이션은 색상에 의존하는 구분을 찾는 데 도움이 됩니다. 대비를 측정하거나 준수 여부를 확정하지 않으며, 키보드 및 보조 기술 테스트를 대체하지 않습니다.

## 접근성 있는 화면 구성 {#compose-accessible-screens}

| 화면 요소 | 애플리케이션 책임 |
| --- | --- |
| 아이콘 전용 작업 | `aria-label` 등 명확한 접근성 이름 제공 |
| 입력 필드 | 레이블과 설명 연결, 유효성 검사 오류를 필드에 연결 |
| 다이얼로그 및 드로어 | 초기 포커스, Escape 동작, 포커스 복원 확인 |
| 테이블 | 제목 셀 유지, 정렬 상태 노출, 행 작업에 레이블 지정 |
| 비동기 결과 | 로딩, 빈 상태, 실패 상태 제공 및 의미 있는 변경 사항 알림 |
| 상태 색상 | 색상 외에 텍스트 또는 아이콘 형태 함께 포함 |
| 모션 | 동작 줄이기(reduced-motion) 기본 설정 준수 |

기반 컨트롤의 시맨틱부터 시작하십시오. 버튼을 클릭 가능한 `div`로 대체하지 마십시오. 커스텀 렌더러와 슬롯은 기본 컴포넌트가 제공하는 시맨틱을 제거할 수 있으므로 최종 구성을 테스트해야 합니다.

## 메뉴와 팝오버 {#menus-and-popovers}

`createPrismTheme` 또는 `PrismProvider` 환경에서는 `open`이 `false`가 되면 메뉴, Select 드롭다운, 팝오버가 포인터 입력을 해제합니다. 종료 애니메이션이 DOM에서 계속 마무리되더라도 인접한 컨트롤에 대한 다음 클릭은 즉시 동작합니다. 열려 있는 오버레이는 MUI의 외부 클릭 닫기(click-away) 동작, 키보드 탐색, 포커스 복원을 유지합니다. 다이얼로그 내부의 메뉴를 닫아도 상위 다이얼로그는 모달 상태로 유지됩니다.

트리거를 마운트된 상태로 유지하고 접근성 이름을 부여하십시오. 기본 제공 Escape 및 포커스 복원 동작을 사용하십시오. 애니메이션을 보완하기 위해 이를 비활성화하면 키보드 사용자가 갇힐 수 있습니다. 상호작용에서 즉각적인 시각적 제거가 필요한 경우, `@omnitron-dev/prism/ui`에서 내보내는 MUI `Menu`는 일반 공개 API를 통해 `transitionDuration={{ exit: 0 }}`을 지원합니다.

선택 후 첫 번째 클릭, 즉시 다시 열기, Escape 후 Tab 이동, 다이얼로그 내부의 메뉴를 테스트하십시오. 애니메이션이 끝날 때까지 차단된 클릭을 재시도하는 테스트는 첫 번째 클릭이 누락되는 문제를 가릴 수 있습니다.

## 검증 루프 {#verification-loop}

Tab, Shift+Tab, Enter, Space, Escape만 사용하여 대표적인 화면을 탐색해 보십시오. 두 테마 모두에서 보이는 포커스를 확인한 다음 확대/축소와 좁은 뷰포트를 테스트하십시오. 테스트 애플리케이션에 대해 저장소의 `pnpm -F @omnitron-dev/prism test:a11y` 스위트를 실행하고, 직접 만든 화면에 대한 검사도 추가하십시오. 컴포넌트 수준의 예제는 [React 테스트](../../testing/react.md)를 참고하십시오.
