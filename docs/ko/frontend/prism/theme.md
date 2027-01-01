---
sidebar_position: 7
id: "ko/frontend/prism/theme"
slug: "/ko/docs/frontend/prism/theme"
title: "테마"
description: "팔레트, 타이포그래피, 그림자, 다크 모드, 프리셋."
locale: "ko"
canonicalId: "frontend/prism/theme"
canonicalSha256: "e1d59eadaaad33a4"
---

# 테마 {#theme}

Prism의 테마는 MUI v9의 테마에 확장 기능(커스텀 그림자, 밀도 토큰, 브랜드 프리셋, 런타임 기본 색상 재정의)을 더한 것입니다. 팩토리 함수는 `createPrismTheme`이며, 소수의 상위 수준 옵션만으로 완전히 구성된 MUI 테마를 생성합니다.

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

> 대부분의 앱은 `createPrismTheme`을 직접 호출하지 않습니다. `<PrismProvider>`가
> 설정 스토어를 기반으로 테마를 대신 구성해 줍니다. React 외부(SSR, Storybook,
> 테스트)에서 테마가 필요한 경우에 이 팩토리를 사용하세요. 모든 `@mui/material/locale`
> 카탈로그가 번들에 포함되는 것을 피하려면 `<PrismProvider muiLocale={enUS}>`를 통해
> 특정 MUI `Localization` 객체를 전달하거나(`@omnitron-dev/prism/core`와 `/core/ltr`
> 모두에서 지원되며 기본값은 `enUS`입니다), `@omnitron-dev/prism/theme`에서
> `createPrismThemeWithLocale(locale, options)`를 호출하세요(문자열 기반의
> `createPrismTheme({ locale })`는 전체 로케일 레지스트리를 유지합니다).

## 팔레트 {#palette}

`createPrismTheme`은 원시 MUI `palette` 객체를 받지 않습니다. 대신 `preset`과
(선택적으로) `primaryColor`를 선택하면, Prism이 라이트/다크 색 구성표 및 채널
변형을 포함한 전체 팔레트를 자동으로 생성합니다. 결과로 생성되는 `theme.palette`는
표준 MUI 팔레트입니다:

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

브랜드 색상을 설정하려면 `primaryColor: '#7c4dff'`를 전달하세요. Prism이
밝은/어두운 음영과 대비 텍스트 색상을 자동으로 도출합니다. 더 세밀한
커스터마이징이 필요하면 `overrides` 옵션을 통해 원시 MUI 옵션을 전달하세요
(`createPrismTheme({ overrides: { palette: { … } } })`).

### 시맨틱 색상 토큰 {#semantic-colour-tokens}

앱 코드에서는 hex 코드를 직접 사용하지 말고 테마 토큰을 사용하세요:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

이렇게 하면 다크 모드가 자동으로 동작하며, 컴포넌트 코드를 건드리지 않고도
스킨을 변경할 수 있습니다.

### 읽기 쉬운 상태 표면 {#readable-status-surfaces}

표준 및 소프트(soft) 알림, 소프트 칩, 소프트 라벨은 하나의 대비 정책을 공유합니다.
Prism은 `background.paper` 위에 합성된 반투명 채우기와 시맨틱 색상 톤을 비교하여,
가능한 경우 4.5:1 이상의 대비를 갖는 톤을 선택합니다. 색상 토큰을 보존하고 두
색 구성표 규칙을 모두 출력하므로, 커스텀 CSS 변수 접두사와 실시간 라이트/다크
전환이 계속 정상적으로 동작합니다. 이는 `PrismProvider` 또는 `createPrismTheme`
하위에서 직접 사용하는 MUI `Alert` 및 `Chip`에도 적용됩니다.

커스텀 팔레트는 일반 MUI 톤 역할이나 Prism의 반전된 다크 스케일을 사용할 수
있습니다. 제공된 톤 중 읽기 쉬운 톤이 없거나 브라우저에서만 색상을 해석할 수 있는
경우, Prism은 `text.primary`를 사용합니다. 반전된 라벨은 테마의 흰색 표면과
회색 텍스트 폴백을 사용합니다. 브라우저에서 해석되는 색상, 커스텀 부모 배경,
애플리케이션의 `sx` 재정의는 최종 UI에서 별도의 대비 확인이 여전히 필요합니다.
이 계산은 반투명 채우기 아래에 불투명한 `background.paper`가 있다고 가정합니다.

알림의 `color`는 외관을 재정의하지만, `severity`는 여전히 의미와 아이콘을
결정합니다. 예를 들어 `<Alert severity="warning" color="error">`는 경고 아이콘과
함께 오류 팔레트를 사용합니다. 색상뿐만 아니라 텍스트도 함께 사용하여 상태를
설명하세요.

## 타이포그래피 {#typography}

Prism은 세 가지 글꼴 패밀리(`@omnitron-dev/prism/theme`의
`typography.fontFamily`)를 정의하며, `CreatePrismThemeOptions.fontSize`의 기본값은
**`16`** px입니다(`12–20` 범위로 제한됨):

- **`primary`** (본문 및 UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (제목 `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (코드 및 표 형식 데이터): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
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

`<Typography>` 또는 `sx`를 통해 적용하세요:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 간격 {#spacing}

`spacing: 8`은 `theme.spacing(N) === 8 × N` 픽셀을 의미합니다. `sx` 단축
속성은 숫자를 간격 단위로 해석합니다:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

규칙: 픽셀 값(`p: '16px'`) 대신 간격 단위(`p: 2`)를 사용하세요. 이를 통해
리듬을 일관되게 유지하고 쉽게 조정할 수 있습니다.

## 형태 및 그림자 {#shape--shadows}

`borderRadius` 옵션(px 단위 숫자)을 통해 기본 모서리 둥글기를 설정합니다 —
`createPrismTheme({ borderRadius: 8 })`. 이 값은 결과 MUI 테마의
`theme.shape.borderRadius`로 노출됩니다. 그림자는 `createShadows(primaryColor?, opacityMultiplier?)`로
생성된 표준 25단계 MUI `shadows` 튜플을 사용합니다(어두운 표면용 `darkShadow` 포함;
`PrismTheme`은 `customShadows` 객체를 연결하지 **않습니다**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`<Paper elevation={N}>` 또는 `sx={{ boxShadow: 2 }}`를 사용하여 `theme.shadows`의
단계를 선택하세요. `@omnitron-dev/prism/theme`은 또한 `generateColorScale`,
`invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`,
`mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`,
`PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles`, 그리고
애니메이션 키프레임(`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`,
`fadeInKeyframes`, `slideUpKeyframes`) 등의 색상 및 믹스인 헬퍼를 내보냅니다.

## 다크 모드 {#dark-mode}

Prism은 두 가지 MUI 색 구성표를 모두 컴파일합니다. 컴포넌트는 색상에 CSS 변수를
사용하고 색 구성표별 규칙에는 `theme.applyStyles('dark', styles)`를 사용하며,
렌더링할 스타일을 선택할 때 `theme.palette.mode`를 사용해서는 안 됩니다.

`PrismProvider`는 세 가지 명시적 소유권 모델을 지원합니다:

| 소유자 | 프로바이더 구성 | 환경설정 업데이트 |
| --- | --- | --- |
| 애플리케이션 설정 | 모드 prop 없음 | `usePrismContext().setMode()` 또는 설정 스토어 |
| 부모 컴포넌트 | `mode` 및 `onModeChange` | 부모가 제어되는 prop을 업데이트 |
| 웹사이트 환경설정 | `modeStorageKey` 및 선택적 `defaultMode` | `usePrismContext().setMode()`; 네이티브 MUI가 이를 저장하고 동기화 |

`mode`와 `modeStorageKey`를 함께 사용하지 마세요. 제어된(controlled) 선택 방식은
전역 Prism 설정 스토어에 절대 기록하지 않습니다. 환경설정은 `light`, `dark` 또는
`system`이며, `theme.palette.mode`는 해석된(resolved) 팔레트입니다. `toggleMode()`는
현재 해석된 팔레트의 반대 모드를 선택하고, `setMode('system')`은 운영체제 추적을
복원합니다.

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

### 저장 전 변경 사항 미리 보기 {#preview-before-saving}

`PrismProvider`는 사용자가 **Save**를 선택하기 전에 색상, 대비, 프리셋 또는
글꼴 크기 변경을 미리 보고자 하는 폼을 위해 `appearance` prop을 지원합니다.
임시 초안(draft)은 폼에 유지하세요. 미리 보려는 필드만 전달하고, 라이트 또는
다크를 미리 볼 때는 `mode`를 별도로 전달하세요. **Cancel**을 선택하면 초안이
지워지고 저장된 외관이 복원됩니다. 페이지를 새로 고침해도 초안은 삭제됩니다.

원격 환경설정을 저장하려면 서버가 초안을 수락할 때까지 기다린 다음,
`useSettingsStore.getState().updateSettings(values)`로 확정된 값을 적용하세요.
저장에 실패하면 재시도할 수 있도록 초안을 유지하세요. [프로바이더 구현](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/prism/src/core/provider-root.tsx)

### RTL 번들이 없는 고정 LTR 프로바이더 (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

런타임 RTL 전환이 필요하지 않은 왼쪽에서 오른쪽(LTR) 애플리케이션은
`@omnitron-dev/prism/core` 대신 `@omnitron-dev/prism/core/ltr`에서
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext`, `usePrismContext`를 가져올 수 있습니다.
LTR 진입점은 `stylis-plugin-rtl`을 가져오지 않으면서 동일한 Emotion 캐시, 팔레트,
베이스라인 및 로컬라이제이션을 공유합니다:

- `features.rtl`은 `false`로 강제되며 `theme.direction`은 `'ltr'`로 유지됩니다.
- `defaultSettings.direction`은 무시되고 `setDirection()`은 no-op이 되어,
  이전에 스토리지에 저장된 RTL 환경설정을 덮어쓰지 않고 그대로 유지합니다.
- 서버와 클라이언트 진입점 전반에서 일관되게 `@omnitron-dev/prism/core/ltr`을
  가져오세요. 동일한 번들 내 어디선가 전체 `@omnitron-dev/prism/core` 진입점을
  가져오면 `stylis-plugin-rtl`이 다시 포함됩니다.

### 잘못된 테마 깜박임 방지 (SSR) {#flash-of-wrong-theme-prevention-ssr}

서버 레이아웃과 클라이언트 트리에서 동일한 `PrismProvider` 구성(`modeStorageKey` 및
`defaultMode`)을 사용하고, 표시되는 콘텐츠보다 먼저 `PrismThemeScript`를
렌더링하세요. 이 컴포넌트는 MUI의 `InitColorSchemeScript`와 프로바이더의 실제
선택자를 사용하므로, 별도의 사이트 부트스트랩, 스토리지 리스너 또는 CSS 팔레트를
추가하지 마세요.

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

두 팔레트 모두 정적 HTML에 포함됩니다. 작은 초기 스크립트가 React가 로드되기
전에 저장된 환경설정을 선택합니다. 명시적 `system` 기본값은 JavaScript나
스토리지 접근이 없는 리더를 위해 CSS 미디어 폴백도 함께 출력합니다. 명시적인
라이트/다크 환경설정과 강제 모드가 우선 적용됩니다. 스크립트는 CSP `nonce`를
받으며, 프로바이더 외부에서 렌더링할 때는 일치하는 `attribute`를 전달하세요.

Lumen과 같은 수집형 렌더러에서 Prism은 표준 클래스 또는 데이터 속성 선택자에
대한 낮은 우선순위의 캔버스 규칙도 제공합니다. 리터럴 팔레트 배경을 사용하면
외부 CSS가 도착하기 전에 브라우저가 저장된 모드를 페인팅할 수 있습니다. CSS
변수로 표현된 배경은 여전히 해당 정의가 필요합니다. 스크립트와 스타일 정책 모두에
동일한 nonce를 허용하세요. 사이트 자체의 스타일이 우선 적용됩니다.

첫 페인트를 확인하려면 Light를 사용하는 시스템에서 Dark를 선택하고, 외부 CSS를
지연시킨 뒤 새로 고침하세요. 첫 번째 클라이언트 모듈이 실행되기 전에 문서 배경을
검사하세요. 환경설정을 반대로 설정하고 System을 선택한 상태에서도 반복해 보세요.

애플리케이션 팔레트의 경우 `themeOverrides={({ mode }) => ({ palette: ... })}`를
전달하세요. 팩토리는 이 콜백을 `system`이 아닌 **두 가지** 구체적인 모드 모두에
대해 평가합니다. 공통 타이포그래피와 컴포넌트 정의는 이 콜백의 모드와 독립적으로
유지하세요. 컴포넌트 스타일은 `theme.vars`와 `theme.applyStyles()`를 사용하여
초기 서버 및 클라이언트 마크업이 일관되게 유지되도록 합니다.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 프리셋 {#presets}

일반적인 미적 스타일에 맞춰 미리 조정된 팔레트입니다. `preset` 옵션을 통해
이름으로 선택하세요:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

사용 가능한 프리셋(`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. 모든 프리셋은 쌍을 이루는 라이트 및 다크 팔레트를 제공합니다.
프리셋의 시각적 정체성은 선택된 모드를 대체하지 않습니다. 프리셋을 선택한 뒤
`primaryColor`, `borderRadius`, `density`를 그 위에 겹쳐 구성하세요.

## 밀도 {#density}

세 가지 밀도 옵션이 간격 + 타이포그래피 + 컨트롤 크기를 조정합니다:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

테이블, 목록, 폼, 대화 상자가 자동으로 반응합니다. 정보 밀도가 높은 관리자
화면에 유용합니다.

## 믹스인 {#mixins}

재사용 가능한 스타일 헬퍼입니다(대부분 `sx`에 스프레드할 수 있는 `CSSObject`를
반환하는 함수입니다):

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
| `bgBlur({ blur, color })` | 배경 블러 |
| `borderGradient({ color, borderWidth, borderRadius })` | 그라데이션 테두리 |
| `maxLine({ lines, lineHeight })` | 말줄임표를 포함한 여러 줄 자르기 |
| `scrollbarStyles(theme, { autoHide: true })` | 네이티브 테마 스크롤바; 정밀 포인터에서 호버/포커스 시 표시 |
| `hideScrollX` / `hideScrollY` | 스크롤바 숨김 컨테이너(객체) |

(독립형 스크롤바/말줄임표 헬퍼도 이름으로 내보내집니다:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

넓은 히트 타겟 대신 내부 아이콘 주위에 원형 키보드 포커스 윤곽선이 감싸져야
하는 소형 아이콘 포함 컨트롤의 경우, `@omnitron-dev/prism/theme`(또는 패키지
루트)의 `iconFocusRingProps(options?: IconFocusRingOptions)`를 포커스 가능한
버튼이나 링크에 스프레드하고 정사각형 아이콘 래퍼에 `data-prism-focus-icon`(또는
커스텀 `iconSelector`)을 표시하세요:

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

`iconFocusRingProps`는 `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`를
반환합니다. `&:has(...)`를 통해 `:focus-visible` / `.Mui-focusVisible` 원형
윤곽선을 일치하는 하위 아이콘으로 이동시키고, `forced-colors: active` 환경에서는
`Highlight`에 맞게 적응하며, 이미 키보드 포커스가 있는 컨트롤을 포인터로 클릭할
때는 링을 숨기고, `:has()`나 아이콘 선택자가 없을 때는 우아하게 폴백합니다.

## 컴포넌트 테마 재정의 {#components-theme-overrides}

`overrides` 옵션을 통해 원시 MUI 컴포넌트 재정의를 전달하세요:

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

프로젝트 전체 규칙(예: "모든 버튼은 contained 스타일이며 대문자 변환 없음")을
적용할 때 유용합니다.

## CSS 변수 내보내기 {#css-variables-export}

Prism 프로바이더 주변의 컴포넌트와 CSS에서는 MUI가 생성하는 `var(--prism-palette-primary-main)`과 같은 변수를 사용합니다. 별도의 테마 생성기 없이도 활성 색상 스킴과 구성된 접두사를 따릅니다.

`generateCssVariables(theme, config)`는 MUI를 사용하지 않는 소비자를 위해 단일로 해석된 팔레트를 별도의 변수 딕셔너리로 투영합니다.

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

결과는 스타일시트 문자열이 아니라 객체입니다. 브라우저 환경에서는 이 API가 해당 투영 결과를 문서에 함께 설치합니다. 쌍을 이루는 SSR 스킴을 제공하거나 `PrismThemeScript`를 대체하지는 않으므로, 프로바이더 옆에서 두 번째 모드 소유자로 실행하지 마십시오.

## 안티패턴 {#anti-patterns}

- **컴포넌트에 하드코딩된 hex 색상 사용.** 다크 모드와 테마 전환이 동작하도록 `theme.palette.X` / `sx={{ color: 'primary.main' }}`를 사용하십시오.
- **모든 곳에 `px` 사용.** 간격 단위를 사용하고, 타이포그래피에는 상대 단위인 `rem`을 사용하십시오.
- **트리에 여러 `<ThemeProvider>` 배치.** 상속이 혼란스러워지고 `CssBaseline` 규칙이 중복됩니다.
- **일회성 색상을 위한 컴포넌트별 `styled()` 사용.** 일회성 스타일에는 `sx`를, 반복되는 패턴에는 `styled()`를 사용하십시오.
- **경합하는 모드 소유자.** 설정 스토어, 제어된 상위 컴포넌트 또는 네이티브 웹사이트 영속성 중 하나를 선택하고, 사이트별 스토리지/미디어 리스너를 추가하지 마십시오.
- **`styleOverrides`에서 `:not(:first-of-type)` / `:nth-of-type` 형제 선택자 사용.** MUI v9은 기존의 of-type 패턴을 폐기하고 명시적 위치 클래스(`ToggleButtonGroup`의 `firstButton` / `middleButton` / `lastButton` 및 다른 그룹 컴포넌트의 유사 태그)를 채택했습니다. 소비자가 래퍼 요소나 프래그먼트를 추가하면 of-type 형식은 조용히 오작동하며, 위치 클래스가 없을 때는 자식 위치 선택자(`:first-child` / `:last-child` / `:nth-child`)가 범용 대체 수단입니다.
- **컴포넌트 코드의 `forwardRef` 래퍼.** React 19는 `ref`를 props를 통해 자동으로 전달하므로 props 인터페이스에 `ref?: Ref<HTMLElement>`를 선언하고 직접 사용하십시오. `forwardRef`도, 후속 `displayName` 지정도 필요하지 않습니다.

## 공유 Omnitron 아이덴티티 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console과 이 문서 사이트는 모두 `@omnitron-dev/prism/identity`를 통해 팔레트 토큰, MUI 테마 오버라이드, 벡터 브랜드 마크를 공유합니다.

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
| `omnitronTheme({ mode })` | 쌍을 이루는 라이트/다크 MUI 오버라이드와 `--omni-*` CSS 변수를 반환하는 `PrismProvider.themeOverrides` 콜백 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 원시 색상, 글꼴, 반경 토큰 및 CSS 변수 맵(`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'`를 지원하며(화면 밖이나 `prefers-reduced-motion` 환경에서는 애니메이션 일시 중지) 접근성을 갖춘 SVG 마크 및 짝을 이루는 브랜드 록업 |
| `OmnitronSplash` | `OmnitronMark`를 중심으로 구축된 전체 화면 로딩 스플래시 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 파비콘 또는 SSR 셸을 위한 원시 SVG 경로 지오메트리 및 정적 SVG 마크업 |

## 엄선된 UI 프리미티브 — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`는 무거운 컴포넌트 번들을 가져오지 않고 테마가 적용된 프리미티브만 사용하려는 소비자를 위한 Prism의 경량 MUI v9 진입점(118개 내보내기)입니다. `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`(아이콘/아바타/삭제 컨트롤이 축소되지 않도록 유지하고 밀도를 반영한 `minHeight`를 적용하면서 공백 없는 긴 칩 레이블을 줄 바꿈하는 선택적 헬퍼; 부모 요소는 `minWidth: 0`으로 유지해야 합니다), `Scrollbar`, 핵심 MUI 서피스/입력 컴포넌트(`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …), 그리고 지역화된 날짜/시간 입력 컴포넌트(`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`)를 내보냅니다.

## 애플리케이션 아이콘 패밀리 {#application-icon-families}

`@omnitron-dev/prism/icons`의 `PrismIconProvider`는 포털을 포함하여 레이아웃, 편집기, 그래프, MUI 슬롯에 시맨틱 아이콘 세트를 제공합니다(`@omnitron-dev/prism/icons`는 `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [모드 옵션과 구별되는 외관 메뉴 런처용 `themePicker` 슬롯], `CameraIcon` [`camera` 슬롯], 그리고 `AddIcon`, `SearchIcon`, `PanelCollapseIcon` 등 45개 이상의 명명된 시맨틱 아이콘도 내보냅니다). `icons` prop은 부분적인 `PrismIconSet`을 받아 렌더링되는 슬롯별로 오버라이드를 지연 해석하며(SSR 중 로더를 호출하지 않고 React 컴포넌트, `forwardRef`, `memo`, `lazy` 래퍼를 검증합니다), 누락된 슬롯은 상위 프로바이더 또는 번들된 기본 아이콘을 유지합니다. 페이지별 선택적 번들링을 위해 검증된 아이콘 슬롯 하위 집합을 선택할 때는 `selectPrismIcons(profile, names)`(알 수 없는 슬롯이나 유효하지 않은 컴포넌트에 대해 `TypeError`를 발생시킴)를 사용하고, 모든 슬롯의 컴파일 타임 커버리지를 보장하려면 `Record<PrismIconName, PrismIconComponent>`를, 슬롯을 열거하려면 `prismIconNames`를 사용하십시오. 제공된 컴포넌트는 `SvgIconProps`를 받고 SVG ref를 전달하며 MUI 접근성 시맨틱을 유지합니다.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

애플리케이션은 아트워크를 직접 제공하고 라이선스를 관리합니다. 프로바이더는 아이콘을 가져오거나 렌더링된 DOM을 교체하지 않습니다. 컴포넌트 수준의 MUI 슬롯과 명시적 아이콘 props가 우선하며, 중첩된 프로바이더는 외부 세트를 상속합니다.

## 참고 항목 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 이 토큰을 통해 테마가 적용되는 컴포넌트
- [레이아웃](./layouts.md) — 밀도를 읽는 `<DashboardLayout>`
- [훅 카탈로그](./hooks-catalog.md) — `useSettingsStore`, 테마 인식 훅
- [MUI v9 테마 문서](https://mui.com/material-ui/customization/theming/) — 기반 기술 문서
