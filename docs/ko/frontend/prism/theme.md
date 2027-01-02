---
sidebar_position: 7
id: "ko/frontend/prism/theme"
slug: "/ko/docs/frontend/prism/theme"
title: "테마"
description: "팔레트, 타이포그래피, 그림자, 다크 모드, 프리셋을 다룹니다."
locale: "ko"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# 테마 {#theme}

Prism의 테마는 MUI v9의 테마에 확장 기능(커스텀 그림자, 밀도 토큰, 브랜드 프리셋, 런타임 기본 색상 재정의)을 더한 것입니다. 팩토리 함수는 `createPrismTheme`이며, 소수의 고수준 옵션만으로 완성된 MUI 테마를 생성합니다.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> 대부분의 앱은 `createPrismTheme`을 직접 호출하지 않습니다. `<PrismProvider>`가 설정 스토어에서 테마를 자동으로 생성해 줍니다. React 외부(SSR, Storybook, 테스트)에서 테마가 필요할 때만 이 팩토리를 사용하십시오. 모든 `@mui/material/locale` 카탈로그가 번들링되는 것을 피하려면 `<PrismProvider muiLocale={enUS}>`를 통해 특정 MUI `Localization` 객체를 전달하거나(`@omnitron-dev/prism/core` 및 `/core/ltr` 모두에서 지원하며 기본값은 `enUS`입니다), `@omnitron-dev/prism/theme`에서 `createPrismThemeWithLocale(locale, options)`를 호출하십시오(문자열 기반의 `createPrismTheme({ locale })`은 전체 로캘 레지스트리를 유지합니다).

## 팔레트 {#palette}

`createPrismTheme`은 원시 MUI `palette` 객체를 받지 않습니다. 대신 `preset`과 (선택적으로) `primaryColor`를 지정하면, Prism이 라이트/다크 컬러 스킴과 채널 변형을 포함한 전체 팔레트를 자동으로 생성합니다. 생성된 `theme.palette`는 표준 MUI 팔레트입니다:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

브랜드 색상을 설정하려면 `primaryColor: '#7c4dff'`를 전달하십시오. Prism이 밝은/어두운 색조와 대비 텍스트를 자동으로 파생합니다. 더 세부적인 커스터마이징이 필요하면 `overrides` 옵션을 통해 원시 MUI 옵션을 그대로 전달하십시오(`createPrismTheme({ overrides: { palette: { … } } })`).

### 시맨틱 색상 토큰 {#semantic-colour-tokens}

앱 코드에서는 16진수(hex) 색상 코드를 직접 사용하지 말고 테마 토큰을 사용하십시오:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

이렇게 하면 다크 모드가 자동으로 동작하며, 컴포넌트 코드를 수정하지 않고도 스킨을 변경할 수 있습니다.

### 가독성 높은 상태 표면 {#readable-status-surfaces}

표준 및 소프트 알림(alert), 소프트 칩(chip), 소프트 레이블(label)은 하나의 대비 정책을 공유합니다. Prism은 시맨틱 색상 톤을 `background.paper` 위에 합성된 반투명 채우기와 비교하여, 가능한 경우 최소 4.5:1 이상의 대비를 갖는 톤을 선택합니다. 색상 토큰을 보존하고 두 스킴 규칙을 모두 생성하므로, 커스텀 CSS 변수 접두사와 실시간 라이트/다크 전환이 계속 정상 작동합니다. 이는 `PrismProvider` 또는 `createPrismTheme` 아래에서 직접 사용되는 MUI `Alert`와 `Chip`에도 동일하게 적용됩니다.

커스텀 팔레트는 일반 MUI 톤 역할이나 Prism의 반전된 다크 스케일을 모두 사용할 수 있습니다. 제공된 톤 중 가독성이 확보되는 색상이 없거나 브라우저에서만 색상을 해석할 수 있는 경우, Prism은 `text.primary`를 사용합니다. 반전 레이블은 테마의 흰색 표면과 회색 텍스트 폴백을 사용합니다. 브라우저에서 해석되는 색상, 커스텀 부모 배경, 애플리케이션의 `sx` 재정의는 최종 UI에서 별도의 대비 확인이 여전히 필요합니다. 이 계산은 반투명 채우기 아래에 불투명한 `background.paper`가 있다고 가정합니다.

알림의 `color`는 외관을 재정의하지만, `severity`는 여전히 의미와 아이콘을 결정합니다. 예를 들어 `<Alert severity="warning" color="error">`는 경고 아이콘과 함께 오류 팔레트를 사용합니다. 상태를 설명할 때는 색상뿐만 아니라 텍스트도 함께 사용하십시오.

## 타이포그래피 {#typography}

Prism은 세 가지 폰트 패밀리(`@omnitron-dev/prism/theme`의 `typography.fontFamily`)를 정의합니다. `createPrismTheme`은 MUI의 기본 `typography.fontSize`(`14`)를 변경하지 않고 유지하며, 런타임 루트 `rem` 스케일링(`12–20` px, 기본값 `16`)은 `useSettingsStore`가 관리하고 `PrismProvider`가 `<html>`에 적용합니다:

- **`primary`** (본문 및 UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (제목 `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (코드 및 표 형식 데이터): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

`<Typography>` 또는 `sx`를 통해 적용하십시오:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 간격 {#spacing}

`spacing: 8`은 `theme.spacing(N) === 8 × N` 픽셀을 의미합니다. `sx` 단축 속성은 숫자를 간격 단위로 해석합니다:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

규칙: 픽셀 값(`p: '16px'`) 대신 간격 단위(`p: 2`)를 사용하십시오. 이를 통해 시각적 리듬을 일관되게 유지하고 손쉽게 조정할 수 있습니다.

## 모양과 그림자 {#shape--shadows}

기본 반경은 `borderRadius` 옵션(px 단위 숫자)을 통해 설정합니다(`createPrismTheme({ borderRadius: 8 })`). 이 값은 생성된 MUI 테마의 `theme.shape.borderRadius`로 노출됩니다. 그림자는 `createShadows(primaryColor?, opacityMultiplier?)`가 생성하는 표준 25단계 MUI `shadows` 튜플을 사용합니다(또한 다크 표면을 위한 `darkShadow`도 포함되며, `PrismTheme`은 `customShadows` 객체를 연결하지 **않습니다**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`<Paper elevation={N}>` 또는 `sx={{ boxShadow: 2 }}`를 사용하여 `theme.shadows`에서 단계를 선택하십시오. `@omnitron-dev/prism/theme`은 `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles` 등의 색상 및 믹스인 헬퍼도 내보냅니다.

## 다크 모드 {#dark-mode}

Prism은 두 가지 MUI 컬러 스킴을 모두 컴파일합니다. 컴포넌트는 색상에 CSS 변수를 사용하고 스킴별 규칙에는 `theme.applyStyles('dark', styles)`를 사용합니다. 렌더링할 스타일을 선택할 때 `theme.palette.mode`를 사용해서는 안 됩니다.

`PrismProvider`는 세 가지 명시적 소유권 모델을 지원합니다:

| 소유자 | Provider 구성 | 환경설정 업데이트 |
| --- | --- | --- |
| 애플리케이션 설정 | 모드 prop 없음 | `usePrismContext().setMode()` 또는 설정 스토어 |
| 부모 컴포넌트 | `mode` 및 `onModeChange` | 부모가 제어된(controlled) prop 업데이트 |
| 웹사이트 환경설정 | `modeStorageKey` 및 선택적 `defaultMode` | `usePrismContext().setMode()`; 네이티브 MUI가 이를 유지하고 동기화함 |

`mode`와 `modeStorageKey`를 함께 사용하지 마십시오. 제어된(controlled) 선택은 전역 Prism 설정 스토어에 기록되지 않습니다. 환경설정은 `light`, `dark` 또는 `system`이며, `theme.palette.mode`는 최종 결정된 팔레트입니다. `toggleMode()`는 반대쪽 결정 팔레트를 선택하고, `setMode('system')`은 운영체제 설정 추적을 복원합니다.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### 저장 전 변경 사항 미리보기 {#preview-before-saving}

`PrismProvider`는 사용자가 **저장(Save)**을 선택하기 전에 색상, 대비, 프리셋 또는 글꼴 크기 변경을 미리 보고자 하는 폼을 위해 `appearance` prop을 지원합니다. 초안(draft)은 폼에 유지하십시오. 미리보기할 필드만 전달하고, 라이트 또는 다크 모드를 미리 볼 때는 `mode`를 별도로 전달하십시오. **취소(Cancel)**는 초안을 지우고 저장된 외관을 복원합니다. 페이지를 새로고침해도 초안은 폐기됩니다.

원격 환경설정을 저장하려면 서버가 초안을 수락할 때까지 기다린 다음, 확정된 값을 `useSettingsStore.getState().updateSettings(values)`로 적용하십시오. 저장에 실패하면 재시도할 수 있도록 초안을 유지하십시오. [Provider 구현](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### RTL 번들이 없는 고정 LTR Provider (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

런타임 RTL 반전이 필요하지 않은 왼쪽에서 오른쪽(LTR) 애플리케이션은 `@omnitron-dev/prism/core` 대신 `@omnitron-dev/prism/core/ltr`에서 `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext`, `usePrismContext`를 가져올 수 있습니다. LTR 진입점은 `stylis-plugin-rtl`을 가져오지 않으면서도 동일한 Emotion 캐시, 팔레트, 베이스라인 및 로컬라이제이션을 공유합니다:

- `features.rtl`은 `false`로 강제되며 `theme.direction`은 `'ltr'`로 유지됩니다.
- `defaultSettings.direction`은 무시되고 `setDirection()`은 아무 작업도 수행하지 않는(no-op) 함수가 되어, 스토리지에 이전에 유지된 RTL 환경설정을 덮어쓰지 않고 그대로 둡니다.
- 서버와 클라이언트 진입점 전반에서 일관되게 `@omnitron-dev/prism/core/ltr`를 가져오십시오. 동일한 번들 내 어디에서든 전체 `@omnitron-dev/prism/core` 진입점을 가져오면 `stylis-plugin-rtl`이 다시 포함됩니다.

### 잘못된 테마 깜빡임 방지 (SSR) {#flash-of-wrong-theme-prevention-ssr}

서버 레이아웃과 클라이언트 트리에서 동일한 `PrismProvider` 구성(`modeStorageKey` 및 `defaultMode`)을 사용하고, 표시되는 콘텐츠보다 먼저 `PrismThemeScript`를 렌더링하십시오. 이는 MUI의 `InitColorSchemeScript`와 provider의 실제 선택자를 사용하므로, 별도의 사이트 부트스트랩, 스토리지 리스너 또는 CSS 팔레트를 추가하지 마십시오.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

두 팔레트 모두 정적 HTML에 포함됩니다. 작은 초기 스크립트가 React가 로드되기 전에 저장된 환경설정을 선택합니다. 명시적 `system` 기본값은 JavaScript나 스토리지 접근 권한이 없는 리더를 위해 CSS 미디어 폴백도 출력합니다. 명시적인 라이트/다크 환경설정과 강제 모드가 우선 적용됩니다. 이 스크립트는 CSP `nonce`를 받을 수 있으며, provider 외부에서 렌더링할 때는 일치하는 `attribute`를 전달하십시오.

Lumen과 같은 수집형 렌더러(collecting renderer)에서 Prism은 표준 클래스 또는 데이터 속성 선택자를 위한 낮은 우선순위의 캔버스 규칙도 제공합니다. 리터럴 팔레트 배경을 사용하면 외부 CSS가 도착하기 전에 브라우저가 저장된 모드를 그릴 수 있습니다. CSS 변수로 표현된 배경은 여전히 해당 정의가 필요합니다. 스크립트 및 스타일 정책 모두에서 동일한 nonce를 허용하십시오. 사이트 자체 스타일이 우선 적용됩니다.

첫 번째 페인트를 확인하려면 라이트 모드를 사용하는 시스템에서 다크 모드를 선택하고, 외부 CSS 로드를 지연시킨 후 새로고침하십시오. 첫 번째 클라이언트 모듈이 실행되기 전에 문서 배경을 검사하십시오. 환경설정을 반대로 바꾸거나 System을 선택한 상태에서도 반복해 보십시오.

애플리케이션 팔레트의 경우 `themeOverrides={({ mode }) => ({ palette: ... })}`를 전달하십시오. 팩토리는 해당 콜백을 `system`이 아닌 **두** 구체적인 모드 모두에 대해 평가합니다. 공통 타이포그래피와 컴포넌트 정의는 해당 콜백의 모드와 무관하게 유지하십시오. 컴포넌트 스타일은 `theme.vars`와 `theme.applyStyles()`를 사용하므로 초기 서버 및 클라이언트 마크업이 안정적으로 유지됩니다.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 프리셋 {#presets}

일반적인 미학에 맞춰 사전 조정된 팔레트입니다. `preset` 옵션을 통해 이름으로 선택할 수 있습니다:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

사용 가능한 프리셋(`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. 모든 프리셋은 쌍을 이루는 라이트 및 다크 팔레트를 제공합니다. 프리셋의 시각적 정체성은 선택된 모드를 대체하지 않습니다. 프리셋을 선택한 뒤 그 위에 `primaryColor`, `borderRadius`, `density`를 덧입히십시오.

## 밀도 {#density}

세 가지 밀도 옵션이 간격, 타이포그래피, 컨트롤 크기를 조정합니다:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

테이블, 목록, 폼, 다이얼로그가 자동으로 반응합니다. 정보 밀도가 높은 관리자 화면에 유용합니다.

## 믹스인 {#mixins}

재사용 가능한 스타일 헬퍼입니다(대부분 `sx`에 전개(spread)할 수 있는 `CSSObject`를 반환하는 함수입니다):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

내장 믹스인(`mixins` 객체의 키):

| 믹스인 | 효과 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 그라데이션 텍스트 채우기 |
| `bgGradient({ direction, colors, ... })` | 선형 그라데이션 배경 |
| `bgBlur({ blur, color })` | 배경 블러(backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | 그라데이션 테두리 |
| `maxLine({ lines, lineHeight })` | 말줄임표(ellipsis)를 포함한 여러 줄 자르기 |
| `scrollbarStyles(theme, { autoHide: true })` | 네이티브 테마 스크롤바; 정밀 포인터에서 호버/포커스 시 표시 |
| `hideScrollX` / `hideScrollY` | 스크롤바가 숨겨진 컨테이너(객체) |

(독립형 스크롤바/말줄임표 헬퍼도 이름으로 내보내집니다: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

넓은 클릭 대상 대신 내부 아이콘을 감싸는 원형 키보드 포커스 윤곽선이 필요한 소형 아이콘 포함 컨트롤의 경우, `@omnitron-dev/prism/theme`(또는 패키지 루트)에서 가져온 `iconFocusRingProps(options?: IconFocusRingOptions)`를 포커스 가능한 버튼이나 링크에 전개(spread)하고 정사각형 아이콘 래퍼에 `data-prism-focus-icon`(또는 커스텀 `iconSelector`)을 표시하십시오:

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps`는 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`를 반환합니다. `&:has(...)`를 통해 `:focus-visible` / `.Mui-focusVisible` 원형 윤곽선을 일치하는 하위 아이콘으로 이동시키고, `forced-colors: active` 환경에서 `Highlight`에 맞춰 적응하며, 이미 키보드 포커스가 있는 컨트롤을 포인터로 클릭할 때 윤곽선을 숨기고, `:has()`나 아이콘 선택자가 없을 때는 자연스럽게 폴백(fallback)합니다.

## 컴포넌트 테마 재정의 {#components-theme-overrides}

`overrides` 옵션을 통해 원시 MUI 컴포넌트 재정의를 전달하십시오:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

프로젝트 전반의 규칙(예: "모든 버튼은 contained 스타일을 사용하며 대문자 변환을 하지 않음")을 강제할 때 유용합니다.

## CSS 변수 내보내기 {#css-variables-export}

Prism 프로바이더 주변의 컴포넌트와 CSS에서는 `var(--prism-palette-primary-main)`처럼 MUI가 생성하는 변수를 사용하십시오. 별도의 테마 생성기 없이도 활성 색상 스키마와 설정된 접두사를 따릅니다.

`generateCssVariables(theme, config)`는 MUI를 사용하지 않는 소비자를 위해 단일 해석 팔레트를 별도의 변수 딕셔너리로 투영합니다:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

반환 결과는 스타일시트 문자열이 아니라 객체입니다. 브라우저 환경에서 이 API는 해당 투영 결과를 문서에도 설치합니다. 다만 쌍으로 구성된 SSR 스키마를 제공하거나 `PrismThemeScript`를 대체하지는 않으므로, 프로바이더 옆에서 두 번째 모드 소유자로 실행하지 마십시오.

## 안티패턴 {#anti-patterns}

- **컴포넌트 내 하드코딩된 16진수(hex) 색상.** 다크 모드와 테마 전환이 정상 동작하도록 `theme.palette.X` / `sx={{ color: 'primary.main' }}`를 사용하십시오.
- **모든 곳에 `px` 사용.** 간격(spacing) 단위를 사용하고, 타이포그래피에는 상대 단위인 `rem`을 사용하십시오.
- **트리 내 다중 `<ThemeProvider>` 배치.** 상속 구조가 혼란스러워지고 `CssBaseline` 규칙이 중복 적용됩니다.
- **일회성 색상을 위한 컴포넌트별 `styled()` 사용.** 일회성 스타일에는 `sx`를, 반복되는 패턴에는 `styled()`를 사용하십시오.
- **경합하는 모드 소유자.** 설정 스토어, 제어되는(controlled) 부모 컴포넌트, 또는 네이티브 웹사이트 영속성 중 하나를 선택하고, 사이트별 스토리지/미디어 리스너를 추가하지 마십시오.
- **`styleOverrides`의 `:not(:first-of-type)` / `:nth-of-type` 형제 선택자.** MUI v9에서는 기존의 of-type 패턴을 폐기하고 명시적 위치 클래스(`ToggleButtonGroup`의 `firstButton` / `middleButton` / `lastButton` 및 기타 그룹 컴포넌트의 유사한 태그)를 채택했습니다. 소비자가 래퍼 요소나 프래그먼트를 추가하면 of-type 형식은 경고 없이 오작동하며, 위치 클래스가 없는 경우에는 자식 위치 선택자(`:first-child` / `:last-child` / `:nth-child`)가 범용 대체 수단입니다.
- **컴포넌트 코드의 `forwardRef` 래퍼.** React 19는 `ref`를 props를 통해 자동으로 전달합니다. props 인터페이스에 `ref?: Ref<HTMLElement>`를 선언하고 직접 사용하십시오. `forwardRef`나 후속 `displayName` 지정은 필요하지 않습니다.

## 공유 Omnitron 아이덴티티 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console과 이 문서 사이트는 모두 `@omnitron-dev/prism/identity`를 통해 팔레트 토큰, MUI 테마 오버라이드 및 벡터 브랜드 마크를 공유합니다:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| 내보내기 | 용도 |
| --- | --- |
| `omnitronTheme({ mode })` | 쌍으로 구성된 라이트/다크 MUI 오버라이드와 `--omni-*` CSS 변수를 반환하는 `PrismProvider.themeOverrides` 콜백 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 원시 색상, 폰트, 반경(radius) 토큰 및 CSS 변수 맵(`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'`를 지원하는 접근성 SVG 마크(화면 밖이거나 `prefers-reduced-motion` 환경에서는 애니메이션 일시 중지) 및 결합된 브랜드 록업 |
| `OmnitronSplash` | `OmnitronMark`를 중심으로 구성된 전체 화면 로딩 스플래시 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 파비콘 또는 SSR 셸을 위한 원시 SVG 경로 지오메트리 및 정적 SVG 마크업 |

## 엄선된 UI 프리미티브 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`는 무거운 컴포넌트 번들을 가져오지 않고도 테마가 적용된 프리미티브를 사용하려는 소비자를 위한 Prism의 경량 MUI v9 진입점(118개 내보내기)입니다. `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`(아이콘/아바타/삭제 컨트롤이 축소되지 않도록 유지하고 밀도를 인식하는 `minHeight`를 적용하면서 공백 없는 긴 칩 레이블을 줄바꿈하는 옵트인 헬퍼; 부모 요소는 `minWidth: 0` 유지), `Scrollbar`, 핵심 MUI 서피스/입력 컴포넌트(`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …), 그리고 현지화된 날짜/시간 입력 컴포넌트(`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`)를 내보냅니다.

`@omnitron-dev/prism/ui`에서 내보내는 `Select`와 `TextField`(`select` 사용 시)는 필드를 다시 마운트하지 않고도 드롭다운 메뉴를 닫은 직후 다시 열 때 이동 포커스(roving focus)가 선택된 옵션으로 초기화되도록 MUI 프리미티브를 래핑합니다. 두 래퍼 모두 `native`, 사용자 정의 `slots.select`, `MenuProps.slots.list`, 그리고 테마 수준의 `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` 오버라이드를 유지합니다.

## 애플리케이션 아이콘 패밀리 {#application-icon-families}

`@omnitron-dev/prism/icons`의 `PrismIconProvider`는 포털을 포함하여 레이아웃, 에디터, 그래프 및 MUI 슬롯에 시맨틱 아이콘 세트를 제공합니다(`@omnitron-dev/prism/icons`는 `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`[모드 옵션과 구별되는 테마 모양 메뉴 실행기용 `themePicker` 슬롯], `CameraIcon`[`camera` 슬롯], 그리고 `AddIcon`, `SearchIcon`, `PanelCollapseIcon` 같은 45개 이상의 명명된 시맨틱 아이콘도 함께 내보냅니다). `icons` prop은 부분 `PrismIconSet`을 받으며 렌더링된 슬롯별로 오버라이드를 지연 해석합니다(SSR 중 로더를 호출하지 않고 React 컴포넌트, `forwardRef`, `memo`, `lazy` 래퍼를 검증함). 누락된 슬롯은 부모 또는 번들 기본 아이콘을 유지합니다. 페이지별 선택적 번들링을 위해 검증된 아이콘 슬롯 하위 집합을 고르려면 `selectPrismIcons(profile, names)`를 사용하고(알 수 없는 슬롯이나 유효하지 않은 컴포넌트에 대해 `TypeError` 발생), 모든 슬롯의 컴파일 타임 커버리지를 보장하려면 `Record<PrismIconName, PrismIconComponent>`를, 전체 슬롯을 열거하려면 `prismIconNames`를 사용하십시오. 전달되는 컴포넌트는 `SvgIconProps`를 수용하고, SVG ref를 전달하며, MUI 접근성 시맨틱을 유지합니다.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

애플리케이션이 아트워크를 직접 제공하고 라이선스를 관리합니다. 프로바이더는 아이콘을 가져오거나 렌더링된 DOM을 교체하지 않습니다. 컴포넌트 수준의 MUI 슬롯과 명시적 아이콘 props가 우선 적용되며, 중첩된 프로바이더는 외부 세트를 상속합니다.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 이 토큰으로 테마가 지정되는 컴포넌트
- [레이아웃](./layouts.md) — `<DashboardLayout>`가 밀도(density)를 읽음
- [훅 카탈로그](./hooks-catalog.md) — `useSettingsStore`, 테마 인식 훅
- [MUI v9 테마 문서](https://mui.com/material-ui/customization/theming/) — 기반 아키텍처
