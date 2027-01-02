---
sidebar_position: 4
id: "ko/frontend/prism/layouts"
slug: "/ko/docs/frontend/prism/layouts"
title: "레이아웃"
description: "DashboardLayout, 세 가지 인증 레이아웃, 핵심 레이아웃 기본 요소를 다룹니다."
locale: "ko"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "86c094e39a148a6f"
---

# 레이아웃 {#layouts}

레이아웃은 페이지 셸(shell) 컴포넌트로, 사이드바·헤더·푸터와 같은 UI 크롬(chrome)을 관리하고 그 안에 라우트 콘텐츠(일반적으로 react-router의 `<Outlet />`)를 배치합니다.

모든 레이아웃은 **단일** 하위 경로인 `@omnitron-dev/prism/layouts` 아래에 제공됩니다. `/layouts/dashboard`, `/layouts/auth`, `/layouts/core`와 같은 깊은(deep) 임포트 경로는 **없으며**, 패키지의 `exports` 맵에는 `./layouts`만 선언되어 있으므로 깊은 임포트는 해석되지 않습니다.

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| 내보내기(Export) | 설명 |
| ------ | ---------- |
| `DashboardLayout` | 전체 앱 셸 — 사이드 내비게이션 / 상단 내비게이션 / 콤보 + 헤더 + 콘텐츠 |
| `DashboardContent` | 대시보드 `<main>` 내부에서 사용하는 패딩 적용 콘텐츠 래퍼 |
| `PanelLayout` / `SidebarToggle` | 독립적인 접기 상태와 공유 가장자리 컨트롤을 갖춘 중첩 내비게이션 |
| `Sidenav` / `MobileSidenav` | 데스크톱 / 모바일 사이드바(`DashboardLayout`이 렌더링함) |
| `AuthCenteredLayout` | 카드 중앙 정렬 인증 셸(로그인 / 회원가입 / 비밀번호 재설정) |
| `AuthSplitLayout` | 분할 화면 인증 셸(일러스트레이션 + 폼) |
| `AuthSimpleLayout` | 최소 구성 인증/오류/점검 셸 |
| `LayoutProvider` | 레이아웃 설정과 내비게이션 상태를 보관하는 컨텍스트 프로바이더 |
| `LayoutSection` / `MainSection` | 커스텀 셸을 위한 구조적 기본 요소 |
| `HeaderSection` / `HeaderToolbar` | 슬롯 기반 고정(sticky) 헤더 |
| `UserMenu` | 헤더의 `rightArea`에 배치하는 아바타 트리거 기반 계정 드롭다운 |
| `LayoutGlobalStyles` | 전역 레이아웃 CSS 변수 헬퍼(`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav`는 `'topnav'` 및 `'combo'` 모드에서 `DashboardLayout`이 렌더링하는 내부 컴포넌트로, `@omnitron-dev/prism/layouts`에서 내보내지 않습니다.)

단일 `<AuthLayout>` 컴포넌트는 **없으며**(`AuthLayoutProps` / `AuthLayoutVariant` _타입_만 존재), `<CoreLayout>` 역시 **없습니다**. 최소 셸은 `LayoutSection` + `HeaderSection`을 조합해 구성하거나 `AuthSimpleLayout`을 사용하면 됩니다.

## `<PanelLayout>`을 사용한 보조 내비게이션 {#secondary-navigation-with-panellayout}

코퍼스 목차, 문서 내비게이션, 그래프 인덱스 또는 관리 도구를 구성할 때는 애플리케이션에 `DashboardLayout`을 하나 두고 그 내부에 `PanelLayout`을 배치합니다. 각 패널은 독립적으로 접을 수 있으며, 패널이 접히거나 모바일 드로어가 열려도 메인 에디터는 마운트된 상태를 유지합니다. 패널을 함수로 렌더링하면 동일한 컴포넌트와 상태를 유지하면서 컴팩트 내비게이션을 제공할 수 있습니다. 일반 React 노드는 접힌 상태에서도 마운트된 채 숨겨지며, 모바일 드로어는 다시 열릴 때까지 본문을 유지합니다.

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout`은 라우터를 필요로 하지 않습니다. `navigationKey`는 호스트가 선택 항목을 변경한 뒤 모바일 드로어를 닫는 데 사용되며, 라우트 기반 애플리케이션에서는 `useLocation().key`를 전달할 수 있습니다. 이 값은 데스크톱 설정을 초기화하지 않습니다. 애플리케이션 사이드바와 각 중첩 패널 유형에는 서로 다른 `persistKey` 값을 사용하세요.

| Prop | 타입 | 기본값 | 설명 |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (필수) | 보조 내비게이션 콘텐츠 |
| `title` | `string` | — (필수) | 패널 헤더 및 모바일 드로어 제목 |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (필수) | 접근성 컨트롤 레이블 |
| `children` | `ReactNode` | — (필수) | 메인 워크스페이스 콘텐츠 |
| `defaultCollapsed` | `boolean` | `false` | 데스크톱에서의 초기 접힘 상태 |
| `persistKey` | `string` | — | 선택적 설정 스토어 영속성 키 |
| `navigationKey` | `string` | — | 변경 시 모바일 드로어를 닫음 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 펼침 상태 및 컴팩트 레일 너비(px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 그래프 같은 임베디드 영역을 위한 높이 재정의 |
| `layoutQuery` | `Breakpoint` | `'md'` | 상시 레일과 모바일 드로어를 전환하는 데스크톱 브레이크포인트 |
| `offset` | `number` | `88` | 고정(sticky) 상단 오프셋(px) |
| `sx` | `SxProps<Theme>` | — | 외부 컨테이너 스타일 |

`DocSidebar`는 `compact` 모드, 전체 툴팁/접근성 레이블, 활성 대상 식별, 선택적 항목 `shortLabel` 값을 지원합니다. 입력 상태를 유지해야 하는 경우 보조 검색 컨트롤을 마운트 해제하지 말고 숨김 처리하세요. 대시보드와 중첩 패널은 `SidebarToggle`(`collapsed`, `labels: { expand, collapse }`)과 테마가 적용된 `Scrollbar`를 공유하며, 스크롤바 스타일은 Prism의 CSS 베이스라인을 통해 중첩된 오버플로 영역에도 적용됩니다. 정밀 포인터 환경에서는 영역 내부에서 호버하거나 키보드 포커스가 이동할 때 레이아웃 변경 없이 스크롤바 썸(thumb)이 표시됩니다. 터치 입력에서는 기본 컨트롤이 계속 표시되며, 강제 색상(forced-colors) 모드에서는 기본 색상과 크기가 유지됩니다.

내부적으로 기본 MUI 컨트롤과 Prism 공용 설정 스토어(스토리지 실패 폴백 포함)를 사용합니다. 모바일 브레이크포인트를 넘나들 때 패널 본문이 다시 마운트될 수 있으므로, 유지해야 하는 임시 작성 내용이나 검색 상태는 이를 소유한 기능 계층으로 끌어올려 관리하세요.

`DashboardLayout.labels`는 내비게이션 열기/닫기, 접기/펼치기, 메인 랜드마크, 건너뛰기 링크(skip link)를 현지화합니다. `slotProps.main.id`와 `className`은 애플리케이션의 포커스 및 프래그먼트 내비게이션과 연동됩니다. 모바일 드로어는 실제 라우터 내비게이션이 발생할 때 닫히며, 접힌 상태의 대상 항목도 접근 가능한 이름과 `aria-current` 값을 유지합니다. 공개 웹사이트와 워크스페이스는 전체 애플리케이션을 제한된 마케팅 컨테이너 안에 넣기보다 별도의 셸로 렌더링해야 합니다.

## `<DashboardLayout>` {#dashboardlayout}

관리자/운영자 콘솔 셸입니다. 자식을 [`LayoutProvider`](#layoutprovider)로 감싸고 헤더와 함께 사이드 내비게이션(sidenav), 상단 내비게이션(topnav) 또는 둘 다 렌더링하며, 이는 `initialConfig.navigationMenuType`(기본값 `'sidenav'`)에 따라 결정됩니다.

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### 제한된 작업 공간 {#bounded-workspaces}

터미널, 편집기 및 인프라 콘솔의 경우 `contentMode="workspace"`를 설정하세요. 이 셸은 `100dvh`를 사용하고 사용 가능한 높이 내에 헤더와 푸터를 유지하며, 메인 영역에 `minHeight: 0`과 숨겨진 오버플로(`overflow: hidden`)를 적용합니다. 자식 요소는 `minHeight: 0` 및 `minWidth: 0`과 함께 플렉스(flex) 크기 조정을 사용해야 하며, 스크롤은 해당 패널에 직접 배치하세요. 동일한 셸 내에서 일반 페이지를 스크롤하려면 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`를 사용하세요. 기본 `document` 모드는 다른 애플리케이션을 위해 일반적인 페이지 스크롤을 유지합니다.

### Props {#props}

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------ | ---- |
| `children` | `ReactNode` | — | 페이지 콘텐츠 (`<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 문서 흐름 또는 패널이 스크롤을 제어하는 뷰포트 제한 셸 |
| `navData` | `LayoutNavData` | — | 내비게이션 트리 — `LayoutNavSection[]` (아래 참조) |
| `headerSlots` | `HeaderSlots` | — | 슬롯별 헤더 콘텐츠 (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | 데스크톱 사이드 내비게이션과 모바일 드로어 헤더 내부에 표시되는 로고 (상단 헤더 바에 로고를 표시하려면 `headerSlots.leftArea`를 전달하세요) |
| `compactLogo` | `ReactNode` | — | 축소/미니 내비게이션 레일에 표시되는 컴팩트 로고 |
| `labels` | `Partial<DashboardLabels>` | — | 셸 내비게이션 컨트롤용 현지화된 접근성 레이블 |
| `footer` | `ReactNode` | — | 메인 열 하단에 렌더링됩니다 |
| `sidenavFooter` | `ReactNode` | — | 사이드 내비게이션 내부에 고정되는 푸터 콘텐츠 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 데스크톱 사이드 내비게이션이 표시되고 모바일 드로어/메뉴 버튼이 숨겨지는 기준 브레이크포인트(이상) |
| `initialConfig` | `Partial<LayoutConfig>` | — | 초기 레이아웃 구성 (내비게이션 유형, 사이드 내비게이션 변형, 내비게이션 색상 등) |
| `persistKey` | `string` | — | 설정 시 사이드 내비게이션 축소 상태가 이 키 아래에 `localStorage`로 유지됩니다. 레이아웃마다 고유한 키를 사용하세요 (예: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`는 `HeaderSection`으로 전달되며, `main`은 `{ id, className, sx, disablePadding, maxWidth }`를 받습니다 |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` prop은 **없습니다**. 헤더는 `headerSlots`로 구성하고, 로고는 `logo`를 통해 전달하며, 내비게이션은 `navData`를 사용합니다.
`DashboardLayout`에 전달하기 전에 역할/권한 표시 여부에 따라 `navData`를 미리 필터링하세요(기본 `Sidenav` / `Topnav` 항목은 `allowedRoles` 또는 `allowedPermissions`를 자동으로 평가하지 않습니다. [`LayoutNavItem`](#layoutnavitem)을 참조하세요).

:::note{title="모바일 메뉴 버튼은 자동으로 추가됩니다"}
사이드 내비게이션이 활성화되면 `DashboardLayout`은 `layoutQuery` 미만의 화면에서 헤더 `leftArea`에 햄버거 `<IconButton>`을 자동으로 삽입합니다(모바일 드로어를 토글합니다). 직접 추가할 필요가 없으며, `headerSlots.leftArea`에 전달한 요소는 모두 그 **뒤에** 렌더링됩니다.
:::

### `LayoutNavData` {#layoutnavdata}

내비게이션은 선택적 소제목(`subheader`)과 항목 목록을 포함하는 **섹션**들의 리스트입니다:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

사이드바와 상단 내비게이션은 현재 경로(pathname)에 해당하는 섹션을 강조 표시합니다. Prism 0.4.15부터는 내부 링크에 필터나 프래그먼트가 포함되어도 해당 섹션을 활성 상태로 표시할 수 있습니다. 예를 들어 `/projects/reports/apps?stack=dev` 링크는 `/projects/reports/apps/dev/api`에서도 강조 표시가 유지됩니다.

- **정확한 일치(Exact match)**는 쿼리, 프래그먼트 및 후행 슬래시를 제거한 후 경로 세그먼트를 비교합니다.
- **`deepMatch`**는 기본적으로 하위 경로도 함께 일치시킵니다. 하위 섹션을 열었을 때 강조 표시가 해당 위치로 이동하도록 하려면 워크스페이스 개요에서 `deepMatch: false`를 사용하세요.
- **`selectionPrefix`**는 대체 URL에 대한 리터럴 접두사를 추가합니다. `/communities` 항목에서 `selectionPrefix: '/c/'`를 사용하면 `/c/opensource`에서도 활성 상태를 유지할 수 있습니다. 끝의 슬래시로 `/calendar`와 이 접두사를 구분합니다.
- **`current`** (`'page' | 'location' | false`)를 사용하면 라우터에서 확인된 선택 상태가 기본 경로 일치를 재정의하고 `Sidenav`, `MobileSidenav`, `Topnav` 전반에 일관되게 `aria-current`를 설정할 수 있습니다.
- **`LayoutNavSection.collapsible: true`**는 `Sidenav`와 `MobileSidenav`에서 `subheader`를 선언한 비활성 다중 항목 섹션을 접습니다(열림 상태는 `LayoutContext`에서 공유). 활성 섹션, 단일 항목 섹션 및 컴팩트 아이콘 전용 레일은 펼쳐진 상태로 유지됩니다.

`v0.4.47`에서 `children`, `allowedRoles`, `allowedPermissions`, `badge`, `external`은 `LayoutNavItem`의 타입 수준 메타데이터 필드입니다. 기본 내장 `Sidenav`, `MobileSidenav`, `Topnav` 항목 렌더러는 평면 항목만 렌더링하며 `children`을 펼치거나 `allowedRoles`/`allowedPermissions`를 평가하거나 `badge`/`external` 속성을 자동으로 렌더링하지 **않습니다**. `DashboardLayout`에 전달하기 전에 사용자의 역할/권한에 따라 `navData`를 미리 필터링하거나, 중첩된 확장 가능 그룹이 필요한 경우 `renderNavItem`과 `useNavActive(pathname).isNestedActive`를 사용하여 커스텀 `Sidenav`를 구성하세요.

### 동작 방식 {#behaviour}

- **내비게이션 유형** — `initialConfig.navigationMenuType`은 `'sidenav'`(기본값), `'topnav'`, 또는 `'combo'`(둘 다) 중 하나를 선택합니다. `sidenav`와 `combo`는 `Sidenav` + `MobileSidenav`를 렌더링하고, `topnav`와 `combo`는 `Topnav` 바를 렌더링합니다.
- **사이드 내비게이션 변형** — `initialConfig.sidenavVariant`는 `'default'`, `'mini'`, 또는 `'stacked'`이며, 너비는 `DRAWER_WIDTHS`(`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`)에서 가져옵니다. `v0.4.47`에서 `'stacked'`는 드로어 너비만 조정합니다(2열 보조 레일을 렌더링하지 않습니다).
- **반응형** — `layoutQuery` 이상에서는 데스크톱 `Sidenav`가 표시되고 메인 콘텐츠가 드로어 너비만큼 오프셋됩니다. 그 미만에서는 사이드바가 삽입된 헤더 메뉴 버튼으로 토글되는 `MobileSidenav` 드로어로 전환됩니다. `MobileSidenav`는 `useTheme()`을 통해 브레이크포인트를 해석하며(커스텀 테마와 기본 MUI 테마 모두에서 동작), 뷰포트가 `layoutQuery` 이상으로 넓어지거나 `prefers-reduced-motion`이 활성화된 경우 `transitionDuration: 0`으로 닫혀 모달 포커스 트랩과 본문 스크롤 잠금을 즉시 해제하고, 모바일 경로 변경 시에는 정상적으로 닫힙니다.
- **축소 상태 유지** — 축소 토글 상태는 `persistKey` 아래의 설정 스토어에 저장되며 마운트 시 복원됩니다. `persistKey`가 없으면 축소 상태는 메모리에만 유지됩니다.
- **접근성** — `#main-content`로 이동하는 `SkipLink`, `role="main"` 랜드마크, 그리고 헤더/내비게이션용 ARIA 레이블을 렌더링합니다.

### `DashboardContent` {#dashboardcontent}

대시보드 `<main>` 내부에 렌더링되는 콘텐츠용 선택적 패딩 래퍼입니다(`slotProps.main`을 전달하지 않을 때 유용합니다):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 레이아웃 밀도 {#layout-density}

밀도는 레이아웃 prop이 아니라 Prism 설정 스토어의 설정입니다 — `useSettingsStore`로 읽고 쓸 수 있습니다:

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity`는 `'compact' | 'standard' | 'comfortable'`입니다. 테이블, 목록 및 폼은 테마 간격 토큰을 통해 이에 반응합니다.

## 인증 레이아웃 {#auth-layouts}

인증 셸은 세 가지가 있습니다. `AuthSplitLayout`과 `AuthSimpleLayout`은 도움말 링크 헤더(`showHelp`, `helpUrl`, `helpText`, `settingsButton`)를 공유하는 반면, `AuthCenteredLayout`은 선택적 모서리 로고와 중앙 배치 카드만 렌더링합니다. 세 가지 모두 `LayoutProvider`가 필요하지 않습니다.

### `<AuthCenteredLayout>` {#authcenteredlayout}

은은한 그라데이션 위에 카드가 중앙에 배치된 폼입니다 — 로그인 / 회원가입 / 재설정 / 인증의 기본 레이아웃입니다.

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

보조 컴포넌트: `AuthCenteredContent` — 직접 중앙 정렬 셸을 구성할 때 사용하는 독립형 카드 래퍼(`children`, `maxWidth = 420`, `sx`)입니다.

### `<AuthSplitLayout>` {#authsplitlayout}

분할 화면입니다: 왼쪽에는 브랜드 일러스트레이션 창(`md` 미만에서는 숨겨짐), 오른쪽에는 폼이 배치됩니다. 헤더에 내장 도움말 링크가 포함됩니다.

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

일러스트레이션 창은 `md` 브레이크포인트 미만에서 숨겨지며, 이때 폼이 전체 너비를 차지합니다. 보조 컴포넌트 `AuthSplitIllustration`(`title` / `subtitle` / `illustration` / `sx`)과 `AuthSplitContent`(`children` / `maxWidth` / `sx`)를 사용하면 커스텀 분할 레이아웃을 조립할 수 있습니다.

### `<AuthSimpleLayout>` {#authsimplelayout}

도움말 링크 헤더만 있는 최소한의 셸입니다 — 오류 페이지(404 / 500), 점검 페이지 또는 컴팩트한 인증 폼에 적합합니다.

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

`compact`를 사용하면 콘텐츠가 `448px` 열의 중앙에 배치되며, 그렇지 않으면 `<Container maxWidth={maxWidth}>`를 채웁니다. 보조 컴포넌트: 컴팩트 래퍼만 단독으로 사용할 수 있는 `SimpleCompactContent`(`children` / `sx`).

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`은 `LayoutProvider`를 자동으로 마운트합니다. 프리미티브로 대시보드 스타일의 커스텀 셸을 직접 구축하면서 레이아웃 구성과 내비게이션 상태에 접근해야 할 때만 직접 사용하세요.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig`에는 `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, `compactLayout`이 포함됩니다.

### 훅(Hooks) {#hooks}

| 훅 | 반환값 |
| ---- | ------ |
| `useLayoutContext()` | 전체 컨텍스트: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. `LayoutProvider` 외부에서 호출하면 오류가 발생합니다. |
| `useLayoutConfig()` | 현재 `LayoutConfig`만 반환합니다. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'`인 경우 `true`를 반환합니다. |
| `useTopnavVisible()` | `'topnav'` / `'combo'`인 경우 `true`를 반환합니다. |
| `useNavActive(pathname)` | 지정한 pathname에 대한 `{ isItemActive, isNestedActive }`를 반환합니다(라우터에서 `useLocation().pathname`을 전달하세요). |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## 코어 프리미티브(커스텀 셸) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

사전 구성된 셸 중 적합한 것이 없다면 코어 프리미티브로 직접 구성할 수 있습니다. `<CoreLayout>`은 별도로 존재하지 않으며, `LayoutSection`이 루트 컨테이너 역할을 하고(`children`을 위해 이미 `<Box component="main">`을 렌더링합니다), `HeaderSection`이 슬롯 기반 헤더 역할을 합니다. `MainSection` 역시 패딩이 적용된 `<Box component="main">`을 렌더링하므로, `<LayoutSection>` 내부에 `<MainSection>`을 중첩해 `<main>` 랜드마크가 중첩되지 않도록 하고 `LayoutSection` 외부에서 독립형 `<main>` 랜드마크의 대안으로 사용하세요.

```tsx
import {
  LayoutSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| 속성 | 타입 | 참고 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 상단에 렌더링 |
| `sidebarSection` | `ReactNode` | 지정 시 사이드바와 메인의 flex 행(row) 렌더링 |
| `footerSection` | `ReactNode` | 메인 컬럼 하단에 렌더링 |
| `children` | `ReactNode` | 메인 콘텐츠 |
| `cssVars` | `Record<string, string \| number>` | 레이아웃 CSS 변수 재정의 |
| `sx` | `SxProps<Theme>` | — |

`MainSection`은 `children`과 `sx`만 받습니다(패딩이 적용된 `<main>` flex 컬럼).

### `HeaderSection` {#headersection}

스크롤 블러/엘리베이션 효과가 적용된 고정(sticky) 슬롯 기반 `AppBar`입니다. 대시보드 및 분할/심플 인증 레이아웃 내부에서 사용되며, 단독으로도 사용할 수 있습니다.

| 속성 | 타입 | 기본값 | 참고 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 슬롯별 `SxProps` + `container` + `toolbar` | — | 각 슬롯, 컨테이너 또는 툴바 스타일 지정 |
| `disableSticky` | `boolean` | `false` | `position="static"` 사용 |
| `disableOffset` | `boolean` | `false` | 스크롤 블러 배경 레이어 비활성화 |
| `disableElevation` | `boolean` | `false` | 스크롤 그림자 비활성화 |
| `containerized` | `boolean` | `false` | 최대 너비 `Container`로 툴바 감싸기 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized`가 true일 때 컨테이너 너비 |
| `sx` | `SxProps<Theme>` | — | — |

함께 제공되는 `HeaderToolbar`(`children` / `sx`)는 `AppBar` 래퍼가 없는 순수 툴바 컴포넌트입니다.

### `UserMenu` {#usermenu}

헤더의 `rightArea`에 맞게 설계된 아바타 트리거 계정 드롭다운입니다.

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| 속성 | 타입 | 기본값 |
| ---- | ---- | ------ |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (필수) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

각 `UserMenuItem`은 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` 형태입니다.

## 하나의 앱에서 레이아웃 조합하기 {#mixing-layouts-in-one-app}

레이아웃은 단순한 라우트 요소 래퍼이므로 나머지는 react-router 7이 처리합니다. `@omnitron-dev/prism/auth`(또는 `@omnitron-dev/prism/blocks`)의 `AuthGuard`와 `GuestGuard`를 사용할 때는 `useAuth` 훅을 전달하세요. 대신 `@omnitron-dev/netron-react/auth`에서 컨텍스트가 연결된 가드를 가져오면 `<AuthProvider>`에서 `useAuth`를 자동으로 읽어옵니다.

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell`은 이 페이지 상단에서 살펴본 `DashboardLayout` 래퍼로, 일치하는 하위 라우트에 대해 `<Outlet />`을 렌더링합니다.)

## 참고 문서 {#see-also}

- [블록](./blocks.md) — 레이아웃 내부에 주로 배치되는 복합 컴포넌트
- [컴포넌트 카탈로그](./components.md) — 커스텀 레이아웃에 사용되는 컴포넌트
- [테마](./theme.md) — 밀도 및 간격 토큰
