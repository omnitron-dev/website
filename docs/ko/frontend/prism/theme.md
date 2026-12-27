---
sidebar_position: 7
id: "ko/frontend/prism/theme"
slug: "/ko/docs/frontend/prism/theme"
title: "테마"
description: "팔레트, 타이포그래피, 그림자, 다크 모드, 프리셋."
locale: "ko"
canonicalId: "frontend/prism/theme"
canonicalSha256: "89a34b634b855a88"
---

# 테마 {#theme}

Prism의 테마는 MUI v9의 테마에 확장 기능(커스텀 그림자, 밀도 토큰, 브랜드 프리셋, 런타임 기본 색상 재정의)을 더한 것입니다. 팩토리 함수는 `createPrismTheme`이며, 적은 수의 상위 수준 옵션으로부터 완전한 형태의 MUI 테마를 생성합니다.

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
> 설정 스토어를 기반으로 테마를 자동으로 생성해 줍니다. React 외부(SSR, Storybook,
> 테스트)에서 테마가 필요한 경우에만 이 팩토리를 사용하세요.

## 팔레트 {#palette}

`createPrismTheme`은 원시 MUI `palette` 객체를 받지 않습니다. 대신 `preset`과
(선택적으로) `primaryColor`를 선택하면, Prism이 라이트/다크 색 구성표 및 채널
변형을 포함한 전체 팔레트를 생성해 줍니다. 결과로 생성되는 `theme.palette`는
표준 MUI 팔레트입니다.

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
밝은 음영/어두운 음영과 대비 텍스트 색상을 자동으로 도출합니다. 더 세밀한
커스터마이징이 필요하다면 `overrides` 옵션을 통해 원시 MUI 옵션을 전달하세요
(`createPrismTheme({ overrides: { palette: { … } } })`).

### 시맨틱 색상 토큰 {#semantic-colour-tokens}

앱 코드에서 16진수(hex) 색상 코드는 피하고 테마 토큰을 사용하세요.

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

이렇게 하면 다크 모드가 자동으로 동작하며, 컴포넌트 코드를 건드리지 않고도
스킨을 변경할 수 있습니다.

### 가독성 있는 상태 표면 {#readable-status-surfaces}

표준 및 소프트(soft) 알림(alert), 소프트 칩(chip), 소프트 레이블(label)은
하나의 대비 정책을 공유합니다. Prism은 `background.paper` 위에 합성된 반투명
채우기와 시맨틱 색상 톤을 비교하여, 가능한 경우 최소 4.5:1 이상의 대비를
갖는 톤을 선택합니다. 색상 토큰을 유지하고 양쪽 색 구성표 규칙을 모두
생성하므로, 커스텀 CSS 변수 접두사와 실시간 라이트/다크 전환이 계속 동작합니다.
이는 `PrismProvider` 또는 `createPrismTheme` 아래에서 직접 사용되는 MUI
`Alert` 및 `Chip`에도 적용됩니다.

커스텀 팔레트는 일반적인 MUI 톤 역할이나 Prism의 반전된 다크 스케일 중 하나를
사용할 수 있습니다. 제공된 톤 중 가독성이 확보되는 톤이 없거나 브라우저에서만
해석할 수 있는 색상인 경우, Prism은 `text.primary`를 사용합니다. 반전된
레이블은 테마의 흰색 표면과 회색 텍스트 폴백을 사용합니다. 브라우저에서
해석되는 색상, 커스텀 부모 배경, 애플리케이션의 `sx` 재정의는 최종 UI에서
여전히 대비 확인이 필요합니다. 이 계산은 반투명 채우기 아래에 불투명한
`background.paper`가 있다고 가정합니다.

알림의 `color`는 외관을 재정의하지만, `severity`는 여전히 의미와 아이콘을
선택합니다. 예를 들어 `<Alert severity="warning" color="error">`는
오류 팔레트와 경고 아이콘을 함께 사용합니다. 상태를 설명할 때는 색상뿐만 아니라
텍스트도 함께 사용하세요.

## 타이포그래피 {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

`<Typography>` 또는 `sx`를 통해 적용하세요.

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## 간격 {#spacing}

`spacing: 8`은 `theme.spacing(N) === 8 × N` 픽셀을 의미합니다. `sx` 축약
속성은 숫자를 간격 단위로 해석합니다.

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

규칙: 픽셀 값(`p: '16px'`) 대신 간격 단위(`p: 2`)를 사용하세요. 일관된
리듬을 유지하고 조정이 쉬워집니다.

## 모양과 그림자 {#shape--shadows}

`borderRadius` 옵션(px 단위 숫자)을 통해 기본 모서리 반경을 설정하세요
(`createPrismTheme({ borderRadius: 8 })`). 이 값은 결과 MUI 테마의
`theme.shape.borderRadius`로 노출됩니다. 그림자는 자동으로 생성됩니다.

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

`shadows`에는 `<Paper elevation={N}>`을 사용하고, 커스텀 변형에는 `sx`를 통해
`boxShadow: 'customShadows.z4'`를 사용하세요.

## 다크 모드 {#dark-mode}

Prism은 두 가지 MUI 색 구성표를 모두 컴파일합니다. 컴포넌트는 색상에 CSS
변수를 사용하고 색 구성표별 규칙에는 `theme.applyStyles('dark', styles)`를
사용하며, `theme.palette.mode`로 렌더링 스타일을 선택해서는 안 됩니다.

`PrismProvider`는 세 가지 명시적 소유권 모델을 지원합니다.

| 소유자 | 프로바이더 구성 | 환경설정 업데이트 |
| --- | --- | --- |
| 애플리케이션 설정 | mode prop 없음 | `usePrismContext().setMode()` 또는 설정 스토어 |
| 부모 컴포넌트 | `mode` 및 `onModeChange` | 부모가 제어된(controlled) prop을 업데이트 |
| 웹사이트 환경설정 | `modeStorageKey` 및 선택적 `defaultMode` | `usePrismContext().setMode()`; 네이티브 MUI가 이를 유지하고 동기화 |

`mode`와 `modeStorageKey`를 함께 사용하지 마세요. 제어된(controlled) 선택은
전역 Prism 설정 스토어에 절대 기록하지 않습니다. 환경설정 값은 `light`, `dark`
또는 `system`이며, `theme.palette.mode`는 해석된(resolved) 팔레트입니다.
`toggleMode()`는 현재 해석된 팔레트의 반대 팔레트를 선택하고, `setMode('system')`은
운영체제 추적을 복원합니다.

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

`PrismProvider`는 사용자가 **저장**을 선택하기 전에 색상, 대비, 프리셋 또는
글꼴 크기 변경 사항을 미리 보고자 하는 폼을 위해 `appearance` prop을
지원합니다. 초안(draft)은 폼에 보관하세요. 미리 보려는 필드만 전달하고,
라이트 또는 다크 모드를 미리 볼 때는 `mode`를 별도로 전달하세요. **취소**를
누르면 초안이 지워지고 저장된 외관이 복원됩니다. 페이지를 새로고침해도
초안은 폐기됩니다.

원격 환경설정을 저장하려면 서버가 초안을 수락할 때까지 기다린 다음,
`useSettingsStore.getState().updateSettings(values)`로 확정된 값을 적용하세요.
저장에 실패하면 재시도할 수 있도록 초안을 유지하세요. [프로바이더 구현](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/prism/src/core/provider.tsx)

### 잘못된 테마 깜박임 방지(SSR) {#flash-of-wrong-theme-prevention-ssr}

서버 레이아웃과 클라이언트 트리에서 동일한 `PrismProvider` 구성(`modeStorageKey`
및 `defaultMode`)을 사용하고, 보이는 콘텐츠보다 먼저 `PrismThemeScript`를
렌더링하세요. 이 스크립트는 MUI의 `InitColorSchemeScript`와 프로바이더의 실제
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

정적 HTML에는 두 팔레트가 모두 포함됩니다. 작은 초기 스크립트가 React가
로드되기 전에 저장된 환경설정을 선택합니다. 명시적 `system` 기본값은
JavaScript나 스토리지 접근 권한이 없는 사용자를 위해 CSS 미디어 폴백도 함께
생성합니다. 명시적 라이트/다크 환경설정과 강제 모드가 우선합니다. 이 스크립트는
CSP `nonce`를 받을 수 있으며, 프로바이더 외부에서 렌더링할 때는 일치하는
`attribute`를 전달하세요.

Lumen과 같은 수집형 렌더러에서 Prism은 표준 클래스 또는 데이터 속성 선택자에
대한 낮은 우선순위의 캔버스 규칙도 제공합니다. 리터럴 팔레트 배경을 사용하면
브라우저가 외부 CSS가 도착하기 전에 저장된 모드를 페인트할 수 있습니다. CSS
변수로 표현된 배경에는 여전히 해당 변수 정의가 필요합니다. 스크립트 정책과
스타일 정책 모두에서 동일한 nonce를 허용하세요. 사이트 자체의 스타일이 우선
적용됩니다.

첫 번째 페인트를 검증하려면, 라이트 모드를 사용하는 시스템에서 다크 모드를
선택하고 외부 CSS 로드를 지연시킨 뒤 새로고침하세요. 첫 번째 클라이언트 모듈이
실행되기 전에 문서 배경을 검사하세요. 환경설정을 반대로 바꾸거나 System을
선택한 상태에서도 반복해 보세요.

애플리케이션 팔레트의 경우 `themeOverrides={({ mode }) => ({ palette: ... })}`를
전달하세요. 팩토리는 해당 콜백을 `system`이 아닌 **두 가지** 구체적인 모드에
대해 평가합니다. 공통 타이포그래피와 컴포넌트 정의는 해당 콜백의 `mode`와
독립적으로 유지하세요. 컴포넌트 스타일은 초기 서버 마크업과 클라이언트 마크업이
안정적으로 유지되도록 `theme.vars`와 `theme.applyStyles()`를 사용합니다.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## 프리셋 {#presets}

일반적인 미적 감각에 맞게 사전 조정된 팔레트입니다. `preset` 옵션을 통해
이름으로 선택할 수 있습니다.

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

사용 가능한 프리셋(`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. 모든 프리셋은 쌍을 이루는 라이트 및 다크 팔레트를 제공합니다.
프리셋의 시각적 정체성은 선택한 모드를 대체하지 않습니다. 프리셋을 선택한 다음
그 위에 `primaryColor`, `borderRadius`, `density`를 덧입혀 사용하세요.

## 밀도 {#density}

세 가지 밀도 옵션이 간격 + 타이포그래피 + 컨트롤 크기를 조정합니다.

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

테이블, 목록, 폼, 다이얼로그가 자동으로 반응합니다. 정보 밀도가 높은 관리자
화면에 유용합니다.

## 믹스인 {#mixins}

재사용 가능한 스타일 헬퍼입니다(대부분 `sx`에 스프레드하여 사용할 수 있는
`CSSObject`를 반환하는 함수입니다).

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

내장 믹스인(`mixins` 객체의 키):

| 믹스인 | 효과 |
| ----- | ------ |
| `textGradient(direction, ...colors)` | 그라디언트 텍스트 채우기 |
| `bgGradient({ direction, colors, ... })` | 선형 그라디언트 배경 |
| `bgBlur({ blur, color })` | 배경 블러 |
| `borderGradient({ color, borderWidth, borderRadius })` | 그라디언트 테두리 |
| `maxLine({ lines, lineHeight })` | 말줄임표가 포함된 여러 줄 자르기 |
| `scrollbarStyles(theme, { autoHide: true })` | 네이티브 테마 스크롤바; 정밀 포인터에서 호버/포커스 시 표시 |
| `hideScrollX` / `hideScrollY` | 숨겨진 스크롤바 컨테이너(객체) |

(독립형 스크롤바/말줄임 헬퍼도 이름으로 내보내집니다:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## 컴포넌트 테마 재정의 {#components-theme-overrides}

`overrides` 옵션을 통해 원시 MUI 컴포넌트 재정의를 전달하세요.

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

프로젝트 전반의 규칙(예: "모든 버튼은 contained 스타일이며 대문자 변환 없음")을
강제할 때 유용합니다.

## CSS 변수 내보내기 {#css-variables-export}

Prism 프로바이더 주변의 컴포넌트와 CSS에는 `var(--prism-palette-primary-main)`과
같이 MUI가 생성하는 변수를 사용하세요. 별도의 테마 생성기 없이도 활성 색
구성표와 구성된 접두사를 따릅니다.

`generateCssVariables(theme, config)`는 해석된 단일 팔레트를 비-MUI 소비자를
위한 별도의 변수 딕셔너리로 투영합니다.

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

반환 결과는 스타일시트 문자열이 아닌 객체입니다. 브라우저에서 이 API는 문서에도
투영 결과를 설치합니다. 쌍을 이루는 SSR 색 구성표를 제공하거나 `PrismThemeScript`를
대체하지는 않으므로, 프로바이더 옆에서 두 번째 모드 소유자로 실행하지 마세요.

## 안티패턴 {#anti-patterns}

- **컴포넌트에 하드코딩된 16진수(hex) 색상.** 다크 모드와 테마 전환이 동작하도록
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`을 사용하세요.
- **모든 곳에 `px` 사용.** 간격 단위를 사용하고, 타이포그래피에는 상대 단위인
  `rem`을 사용하세요.
- **트리 내 여러 개의 `<ThemeProvider>`.** 상속이 혼란스러워지고 스낵바
  호스트가 중복됩니다.
- **일회성 색상을 위한 컴포넌트별 `styled()`.** 일회성 스타일에는 `sx`를
  우선 사용하고, 반복되는 패턴에만 `styled()`를 사용하세요.
- **경쟁하는 모드 소유자.** 설정 스토어, 제어된 부모 또는 네이티브 웹사이트
  영속성 중 하나를 선택하세요. 사이트별 스토리지/미디어 리스너를 추가하지 마세요.
- **`styleOverrides` 내 `:not(:first-of-type)` / `:nth-of-type` 형제 선택자.**
  MUI v9는 레거시 of-type 패턴을 폐기하고 명시적 위치 클래스(`ToggleButtonGroup`의
  `firstButton` / `middleButton` / `lastButton` 및 다른 그룹화된 컴포넌트의 유사
  태그)를 채택했습니다. 소비자가 래퍼 요소나 프래그먼트를 추가하면 of-type 형식은
  조용히 오작동합니다. 위치 클래스가 없을 때는 범용 대체 수단으로 자식 위치
  선택자(`:first-child` / `:last-child` / `:nth-child`)를 사용하세요.
- **컴포넌트 코드의 `forwardRef` 래퍼.** React 19는 props를 통해 `ref`를
  자동으로 전달하므로, props 인터페이스에 `ref?: Ref<HTMLElement>`를 선언하고
  직접 사용하세요. `forwardRef`나 후속 `displayName` 지정이 필요 없습니다.

## 공유 Omnitron 아이덴티티 — `@omnitron-dev/prism/identity` {#omnitron-identity}

Omnitron Console과 이 문서 사이트는 모두 `@omnitron-dev/prism/identity`를 통해
팔레트 토큰, MUI 테마 재정의, 벡터 브랜드 마크를 공유합니다.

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
| `omnitronTheme({ mode })` | 쌍을 이루는 라이트/다크 MUI 재정의 및 `--omni-*` CSS 변수를 반환하는 `PrismProvider.themeOverrides` 콜백 |
| `omnitronTokens` / `omnitronCssVariables(mode)` | 원시 색상, 글꼴, 반경 토큰 및 CSS 변수 맵(`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'`를 지원하는 접근성 있는 SVG 마크(화면 밖이나 `prefers-reduced-motion` 상태에서 애니메이션 일시 정지) 및 쌍을 이루는 브랜드 록업 |
| `OmnitronSplash` | `OmnitronMark`를 중심으로 구축된 전체 화면 로딩 스플래시 |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | 파비콘 또는 SSR 셸을 위한 원시 SVG 경로 지오메트리 및 정적 SVG 마크업 |

## 애플리케이션 아이콘 패밀리 {#application-icon-families}

`@omnitron-dev/prism/icons`의 `PrismIconProvider`는 포털을 포함한 레이아웃, 에디터, 그래프 및 MUI 슬롯에 시맨틱 아이콘 세트를 제공합니다. `icons` prop은 부분 `PrismIconSet`을 받으며, 누락된 슬롯은 상위 프로바이더 또는 번들 기본 아이콘을 유지합니다. 모든 슬롯을 컴파일 타임에 빠짐없이 다루려면 `Record<PrismIconName, PrismIconComponent>`를 사용하고, 슬롯을 열거하려면 `prismIconNames`를 사용합니다. 제공되는 컴포넌트는 `SvgIconProps`를 받고, SVG ref를 전달하며, MUI 접근성 시맨틱을 유지합니다.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

애플리케이션은 자체 아트워크를 제공하고 라이선스를 관리합니다. 프로바이더는 아이콘을 네트워크로 가져오거나 렌더링된 DOM을 교체하지 않습니다. 컴포넌트 수준의 MUI 슬롯과 명시적인 아이콘 props가 우선 적용되며, 중첩된 프로바이더는 바깥쪽 세트를 상속합니다.

## 참고 항목 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 이 토큰들을 통해 테마가 적용되는 컴포넌트
- [레이아웃](./layouts.md) — `<DashboardLayout>`이 밀도(density)를 읽습니다
- [훅 카탈로그](./hooks-catalog.md) — `useSettingsStore`, 테마 인식 훅
- [MUI v9 테마 문서](https://mui.com/material-ui/customization/theming/) — 기반이 되는 테마 시스템
