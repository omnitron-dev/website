---
sidebar_position: 1
id: "ko/frontend/prism/index"
slug: "/ko/docs/frontend/prism"
title: "개요"
description: "프로덕션 React 프론트엔드를 위한 디자인 시스템 — MUI v9 + Prism."
locale: "ko"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code>은 프로덕션 React 프론트엔드를 구축하기 위한
디자인 시스템입니다. **MUI v9** + **React 19** 기반의 사전 조합된
테마 인식 컴포넌트와 전체 UI 블록을 제공하며, **react-hook-form + zod**와
통합되어 있어 **Vite / Next / Remix** 환경에서 별도 설정 없이 바로
사용할 수 있습니다.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components 환경에서는 프로바이더와 대화형 Prism 컴포넌트를
클라이언트 경계에 배치하세요. 배포된 UI 진입점에는 `"use client"`가
선언되어 있습니다. `"use client"`가 없으며 React나 MUI 런타임 의존성도
포함하지 않는 서버 중립 진입점으로는 `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor`,
`@omnitron-dev/prism/utils/format-crypto`가 있습니다.

:::tip{title="React 19 + MUI v9 관용 패턴"}
Prism은 두 업스트림의 최신 패턴을 사용합니다:

- **`forwardRef` 미사용** — React 19에서는 `ref`가 props를 통해 직접
  전달되므로, 모든 컴포넌트가 `ref`를 일반 prop으로 받습니다.
- **`slotProps` API** — 기존 `InputProps={...}` / `MenuProps={...}` /
  `TabIndicatorProps={...}` / `BackdropProps={...}` /
  `componentsProps={...}` 계열을 대체하는 v9 표준 API입니다.
- **`size={{ xs, sm, md }}`를 사용하는 통합 `<Grid>`** — v1의
  `<Grid item xs={...}>` 축약 문법은 제거되었습니다.
- **그룹화된 컨트롤용 위치 클래스** — `ToggleButtonGroup`과
  `ButtonGroup`은 자식 요소에 `firstButton` / `middleButton` /
  `lastButton` 클래스를 부여합니다. 테마 오버라이드는 더 이상 사용되지
  않는 `:not(:first-of-type)` 형제 선택자 대신 해당 클래스를 대상으로
  합니다.

소비자 측 마이그레이션 요약표는
[컴포넌트 → Refs (React 19)](./components.md#refs-react-19) 및
[컴포넌트 → MUI v9 slot props](./components.md#mui-v9-slot-props)를
참고하세요.
:::

## API의 세 가지 계층 {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

필요에 맞는 수준을 선택하세요:

- [**블록**](./blocks.md) — `<DashboardBlock>`을 복사해 슬롯만 채우고
  바로 화면을 배포하세요.
- [**레이아웃**](./layouts.md) — 라우팅을 직접 제어하고, 셸(shell)에는
  `<DashboardLayout>`을 사용하세요.
- [**컴포넌트**](./components.md) — `<Card>` / `<Table>` /
  `<Drawer>` 등을 조합해 구성하세요.
- [**테마**](./theme.md) — 팔레트, 타이포그래피, 그림자, 밀도, 다크
  모드를 설정하세요.
- [**폼**](./forms.md) — `<Field>` + `SchemaProvider`를 통한 스키마
  기반 폼을 구축하세요.
- [**훅 카탈로그**](./hooks-catalog.md) — 55개의 모든 React 훅을
  확인하세요.
- [**지도**](./maps.md) — 셀프 호스팅 MapLibre 지도, 마커, 위치 선택기
  및 커버리지 레이어를 사용하세요.

## 서브패스 내보내기 {#subpath-exports}

공개 서브패스는 일치하는 JavaScript 및 TypeScript 선언과 함께 명시적인
패키지 내보내기(export)로 정의됩니다. 예를 들어 `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart`,
`./components/map`을 사용할 수 있습니다. 소스 디렉터리 자체만으로는
공개 임포트 경로가 생성되지 않으며, 와일드카드 컴포넌트 내보내기는
제공하지 않습니다.

루트 또는 `./components`에서 이름 지정 임포트(named import)를 사용하면
사용하지 않는 컴포넌트 모듈은 제거됩니다. `Card`를 임포트하더라도 에디터,
지도 또는 차트 엔진은 번들에 남지 않습니다. 라우트의 지연 로딩(lazy-loading)
경계를 더 명확하게 구분해야 할 때는 공개 서브패스를 선택하세요. 에디터,
지도, 리서치 문서 및 이모지 선택기는 이를 사용하는 라우트와 함께 로드되어야
합니다.

CSS가 필요한 컴포넌트의 경우 문서화된 `styles.css` 진입점을 명시적으로
임포트하세요. 이 스타일은 부수 효과(side-effectful)를 유지하여 프로덕션
최적화 후에도 보존되며, 배포된 `.d.ts` 선언에서는 내부 부수 효과 CSS
임포트를 제거하고 Zustand의 Immer 스토어 타입 확장(augmentation)은
유지합니다. 캘린더 로케일 등록은 해당 컴포넌트와 함께 유지됩니다. CI는
실제 패키지 아카이브에서 소비자를 빌드하여 미사용 의존성 제거와 캘린더,
지도 및 스타일시트 의존성 보존 여부를 모두 검증합니다. 워크스페이스 빌드
후 `pnpm check:packages`를 실행하세요(또는 빌드된 진입점, 정적 임포트,
바이트 예산을 직접 검사하려면 `pnpm -F @omnitron-dev/prism run test:dist`를
실행하세요). 최종 애플리케이션 청크 크기는 선택한 컴포넌트, 피어 의존성
및 라우트 경계에 따라 달라지므로 별도로 측정하세요.


| 서브패스 | 내보내는 항목 |
| -------- | ------------- |
| `@omnitron-dev/prism` | 공개 API 전반에 걸친 이름 지정 임포트(named import); 미사용 모듈은 제거됨 |
| `@omnitron-dev/prism/ui` | 엄선된 MUI v9 프리미티브(포커스를 초기화하는 `Select` 및 `TextField` 래퍼 포함 118개 내보내기), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, 팔레트, 타이포그래피, 그림자, 프리셋, 색상 유틸리티, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | 공유 Omnitron 브랜드 테마 오버라이드(`omnitronTheme`), 토큰 및 `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` 및 45개 이상의 시맨틱 아이콘 |
| `@omnitron-dev/prism/core` | `<PrismProvider>`(`muiLocale` 지원), `<ProviderStack>`, 프로바이더 조합기(`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA 헬퍼(`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl`을 번들링하지 않는 고정 LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope`, `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | 라우터 독립적인 라우트 가드 및 권한 헬퍼(`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | 컴포넌트 카탈로그의 이름 지정 임포트(및 `/components/*` 하위 38개 개별 컴포넌트 서브패스 — [컴포넌트 카탈로그](./components.md#opt-in-component-imports) 참고 — 그리고 `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`용 부수 효과 `styles.css` 서브패스 5개) |
| `@omnitron-dev/prism/components/field/upload` | 날짜/시간 선택기나 에디터 번들을 제외한 `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre 지도(마운트 시 PMTiles와 함께 지연 로드), 마커, 레이어(`MapSource`, `MapLayer`, `MapPopup`, `useMap`) 및 장소 검색 |
| `@omnitron-dev/prism/components/editor` | 자체 청크로 분리된 구문 강조 코드 블록 포함 `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | 일반 편집 가능 코드 블록을 제공하는 `<Editor>` — lowlight 문법 및 언어 선택기 제외 |
| `@omnitron-dev/prism/components/tiptap-renderer` | 에디터 의존성 없는 읽기 전용 `<TipTapRenderer>` 및 `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | 구문 강조 문법이 없는 정제된(sanitized) Markdown + HTML 렌더러 `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | 이모지 선택기 검색 카탈로그가 없는 `<Emoji>` 글리프 렌더러 |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` 단독 내보내기 — 데이터셋 크기는 약 80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` 경량 진입점(`< 26 KB`, `FilterToolbar`, `TextField`/`Select` 및 아이콘 프로필 유효성 검사 제외) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` 독립형 상태 배지 |
| `@omnitron-dev/prism/update-monitor` | 서버 중립 `createUpdateMonitor` (`"use client"`, React, MUI 없음) |
| `@omnitron-dev/prism/utils/format-crypto` | 서버 중립 소수 및 코인 금액 포맷팅 유틸리티(`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | 스키마 기반 폼 헬퍼(`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | 55개 전체 React 훅 |
| `@omnitron-dev/prism/state` | Zustand 기반 스토어 팩토리(`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | 시각 시뮬레이션 프로바이더 및 컨트롤 |
| `@omnitron-dev/prism/netron` | 통합 Netron RPC, 제한된 조회(bounded-read) 타입(`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, 인증 가드, 연결 UI(`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), 토큰 전송 및 훅 |
| `@omnitron-dev/prism/http` | 서버 중립 HTTP 페처 헬퍼(`createHttpClient`, `http` 및 `HttpClient` 타입) |
| `@omnitron-dev/prism/cli` | CLI 헬퍼(`prism` 바이너리에서 사용) |

트리 셰이킹(tree-shaking)은 모든 서브패스에서 동작하므로 번들러에 필요한
가장 작은 범위를 임포트하세요.

## 최소 구성 연결 {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="ko" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>`는 테마를 자체적으로 생성하므로 `createPrismTheme()`을
호출해 전달할 필요가 없으며, 이를 전달받는 `theme` prop도 존재하지
않습니다. 대신 설정 스토어(영속화되어 사용자의 선택이 새로고침 후에도
유지됨)를 읽고, 설정되지 않은 항목은 `defaultSettings`로 대체하며,
`mode: 'system'`은 OS 기본 설정에 따라 해석한 뒤, 그 결과로
`createPrismTheme()`을 호출합니다. Omnitron 콘솔은 이 설정 인터페이스를
통해 `mode`, `preset`, `direction`을 제공합니다.

`defaultSettings`는 `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily`, `navLayout`을 받습니다. MUI 수준의
세부 조정이 필요한 경우에는 생성된 테마에 병합되는 `themeOverrides`를
사용하세요. `config`는 테마 외의 설정을 전달합니다.
`createPrismTheme()`은 프로바이더 외부에서 테마를 빌드하기 위해(독립형
MUI 트리, 스냅샷 테스트 등) 내보내지는 함수이며, 프로바이더에 다시
주입하기 위한 용도가 아닙니다.

테마 외에도 이 프로바이더는 Emotion의 `CacheProvider`, MUI의
`ThemeProvider`, `PrismContext`, dayjs `LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), 시각 필터 전역 스타일 및
`CssBaseline`을 설정합니다. 단, `<SnackbarProvider>`나
`<PrismIconProvider>`는 마운트하지 **않으므로**, `useSnackbar()`를
호출할 때는 `<SnackbarProvider>`를, 시맨틱 아이콘 패밀리를 재정의할 때는
`<PrismIconProvider>`를 명시적으로 마운트하세요.

보다 복잡한 애플리케이션에서는 `@omnitron-dev/prism/core`의
`<ProviderStack>`(또는 `composeProviders`, `createProviderStack`,
`conditionalProvider`, `filterProviders`, `withProviderProps`)을 사용해
여러 프로바이더를 깔끔하게 계층화할 수 있습니다:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## 상태 관리 — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism은 Zustand 기반 스토어 팩토리(Immer + DevTools + 선택적
localStorage 영속화 내장)를 제공합니다. 일반 상태에는 `createPrismStore`를,
버전 인식 마이그레이션이 포함된 영속 상태에는 `createPersistedStore`를
사용하세요:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

마이그레이션이 포함된 영속 환경 설정을 구현하려면 persist 옵션을 통해
`version`과 `migrate` 콜백을 전달하세요:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

`version`을 올리면 이전 버전의 영속 상태가 적용되기 전에 `migrate`를
거칩니다. (`@omnitron-dev/prism/state`의 버전 관리 설정 헬퍼도 함께
참고하세요.)

## 접근성 {#accessibility}

`@omnitron-dev/prism/accessibility`는 `VisionModeProvider`,
`useVisionMode`, `VISION_MODE_OPTIONS`, `getVisionModeStyles`를 통해
시각 시뮬레이션 기능을 내보냅니다. 실제 API 구성과 애플리케이션 수준
검증 워크플로는 [접근성](./accessibility.md)을 참고하세요.

## Netron 통합 — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron을 통해 Titan 백엔드와 통신하는 앱을 위해 미리 구성된 인증 및 UI 바인딩입니다:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

멀티 백엔드 설정의 경우:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

`@omnitron-dev/prism/netron` 진입점은 연결 상태 및 권한 부여 UI 컴포넌트(`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), 클라이언트 토큰 전송 계층(`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), 인증 오류 미들웨어(`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), 그리고 `useNetron*` React 훅(`useNetronQuery`, `SensitiveQueryOptions`가 포함된 `useNetronSensitiveQuery`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — `useQueries`, `LocalTokenStorage`, `MemoryTokenStorage`는 `@omnitron-dev/netron-react` 또는 `@omnitron-dev/netron-browser`에서 직접 임포트하세요)도 다시 내보냅니다. 전체 훅 레퍼런스는 [netron/react](../netron/react.md)를 참고하세요.

## CLI — `prism` 바이너리 {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI는 패키지와 함께 제공되는 `templates/`의 템플릿과 사용 가능한 컴포넌트 메타데이터가 담긴 `registry.json`의 스키마를 사용합니다.

## 모범 사례 {#best-practices}

- **가장 작은 레이어를 선택하세요.** [`<DashboardBlock>`](./blocks.md)은 12개의 컴포넌트로 직접 조합하는 것보다 빠르지만 prop API 범위로 제약됩니다. 유연성이 필요할 때는 [`<DashboardLayout>`](./layouts.md) + 컴포넌트 조합으로 내려가세요.
- **앱당 하나의 `<PrismProvider>`만 사용하세요.** 여러 프로바이더를 사용하면 테마 컨텍스트가 충돌하고 `CssBaseline` 규칙이 중복됩니다.
- **선언된 진입점을 사용하세요.** [API 인덱스](../../reference/api-index.mdx)를 확인하세요. 임의의 컴포넌트별 경로는 배포되지 않습니다.
- **스키마 기반 폼을 사용하세요.** [`<Field>` + `SchemaProvider`](./forms.md)는 필드별 보일러플레이트 없이 일관된 UX를 제공합니다.
- **폼 오류는 `<FormAlert>`로 인라인에 표시하세요.** 토스트(`<Snackbar>`)는 일시적인 백그라운드 이벤트용으로 남겨두세요.
- **영구 저장되는 모든 상태에는 원시 Zustand 대신 `createPrismStore` / `createPersistedStore`를 사용하세요.** 버전 관리되는 설정 헬퍼가 마이그레이션을 처리합니다.

### 추가 가이드 {#further-guides}

- [상태 및 영속성](./state.md) — 스토어, 하이드레이션 및 마이그레이션.
- [HTTP 클라이언트](./http.md) — REST 요청, 취소 및 인터셉터.
- [컴포넌트 CLI](./cli.md) — 로컬 컴포넌트 소스 복사 및 유지 관리.
- [API 인덱스](../../reference/api-index.mdx) — 선언된 모든 공개 내보내기.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — props 및 예제가 포함된 50개 이상의 위젯
- [블록](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [레이아웃](./layouts.md) — 세 가지 앱 셸
- [테마](./theme.md) — 팔레트, 타이포그래피, 다크 모드
- [폼](./forms.md) — 스키마 인식 폼 패턴
- [훅 카탈로그](./hooks-catalog.md) — React 훅
- [netron-browser](../netron/browser.md) — RPC 클라이언트
- [netron-react](../netron/react.md) — RPC용 React 훅
- [프론트엔드 개요](../overview.md) — 세 가지 패키지의 전체 구조
