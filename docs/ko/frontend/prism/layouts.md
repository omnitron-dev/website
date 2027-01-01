---
sidebar_position: 4
id: "ko/frontend/prism/layouts"
slug: "/ko/docs/frontend/prism/layouts"
title: "레이아웃"
description: "DashboardLayout + 세 가지 인증 레이아웃 + 핵심 레이아웃 프리미티브."
locale: "ko"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "a5981d95f8a67612"
---

# 레이아웃 {#layouts}

레이아웃은 페이지 셸(page-shell) 컴포넌트입니다. 크롬(사이드바, 헤더, 푸터)을 소유하고, 라우트 콘텐츠(일반적으로 react-router의 `<Outlet />`)를 슬롯에 배치합니다.

모든 요소는 **단일** 하위 경로인 `@omnitron-dev/prism/layouts` 아래에 위치합니다. `/layouts/dashboard`, `/layouts/auth` 또는 `/layouts/core` 같은 딥 임포트(deep import)는 **없습니다** — 패키지의 `exports` 맵은 `./layouts`만 선언하므로 딥 임포트는 해석되지 않습니다.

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

| Export | 설명 |
| ------ | ---- |
| `DashboardLayout` | 전체 앱 셸 — sidenav / topnav / combo + 헤더 + 콘텐츠 |
| `DashboardContent` | 대시보드 `<main>` 내부에서 사용하는 여백(padding)이 적용된 콘텐츠 래퍼 |
| `PanelLayout` / `SidebarToggle` | 독립적인 접기 상태와 공유 엣지 컨트롤을 갖춘 중첩 내비게이션 |
| `Sidenav` / `MobileSidenav` | 데스크톱 / 모바일 사이드바 (`DashboardLayout`이 렌더링) |
| `AuthCenteredLayout` | 카드 중앙 정렬 인증 셸 (로그인 / 회원가입 / 비밀번호 재설정) |
| `AuthSplitLayout` | 화면 분할 인증 셸 (일러스트레이션 + 폼) |
| `AuthSimpleLayout` | 최소 구성의 인증/오류/점검 셸 |
| `LayoutProvider` | 레이아웃 설정과 내비게이션 상태를 보관하는 컨텍스트 프로바이더 |
| `LayoutSection` / `MainSection` | 커스텀 셸을 위한 구조적 프리미티브 |
| `HeaderSection` / `HeaderToolbar` | 슬롯 기반 고정(sticky) 헤더 |
| `UserMenu` | 헤더의 `rightArea`를 위한 아바타 트리거 계정 드롭다운 |
| `LayoutGlobalStyles` | 전역 레이아웃 CSS 변수 헬퍼 (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav`는 `'topnav'` 및 `'combo'` 모드를 위해 `DashboardLayout`이 렌더링하는 내부 컴포넌트이며 `@omnitron-dev/prism/layouts`에서 내보내지 않습니다.)

단일 `<AuthLayout>` 컴포넌트는 **없으며** (`AuthLayoutProps` / `AuthLayoutVariant` _타입_만 존재), `<CoreLayout>`도 **없습니다** — 최소 구성의 셸은 `LayoutSection` + `HeaderSection`으로 조합하거나 `AuthSimpleLayout`을 사용합니다.

## `<PanelLayout>`으로 보조 내비게이션 구성하기 {#secondary-navigation-with-panellayout}

애플리케이션에는 하나의 `DashboardLayout`을 사용하고, 말뭉치(corpus) 콘텐츠, 문서 내비게이션, 그래프 인덱스 또는 관리 도구를 위해 그 안에 `PanelLayout`을 배치하세요. 각 패널은 독립적으로 접을 수 있습니다. 패널이 접히거나 모바일 드로어가 열려도 메인 에디터는 마운트된 상태를 유지합니다. 패널을 함수로 렌더링하면 동일한 컴포넌트와 상태를 유지하면서 컴팩트 내비게이션을 제공할 수 있습니다. 일반 React 노드는 접혔을 때 마운트된 상태로 숨겨집니다. 모바일 드로어는 열고 닫는 동안에도 본문 상태를 유지합니다.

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

`PanelLayout`은 라우터를 필요로 하지 않습니다. `navigationKey`는 호스트가 선택 항목을 변경한 후 모바일 드로어를 닫습니다. 라우트 기반 애플리케이션에서는 `useLocation().key`를 전달할 수 있습니다. 이는 데스크톱 기본 설정을 초기화하지 않습니다. 애플리케이션 사이드바와 각 유형의 중첩 패널에는 서로 다른 `persistKey` 값을 사용하세요.

| Prop | 타입 | 기본값 | 설명 |
| ---- | ---- | ------ | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (필수) | 보조 내비게이션 콘텐츠 |
| `title` | `string` | — (필수) | 패널 헤더 및 모바일 드로어 제목 |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (필수) | 접근성 컨트롤 레이블 |
| `children` | `ReactNode` | — (필수) | 메인 작업 공간 콘텐츠 |
| `defaultCollapsed` | `boolean` | `false` | 데스크톱에서의 초기 접힘 상태 |
| `persistKey` | `string` | — | 선택적 설정 저장소(settings-store) 영속화 키 |
| `navigationKey` | `string \| number` | — | 변경 시 모바일 드로어를 닫음 |
| `width` / `collapsedWidth` | `number` | `264` / `64` | 확장 및 컴팩트 레일 너비(px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | 그래프와 같은 임베디드 영역을 위한 재정의 값 |
| `layoutQuery` | `Breakpoint` | `'md'` | 영구 레일과 모바일 드로어를 구분하는 데스크톱 브레이크포인트 |
| `offset` | `number` | `88` | 고정(sticky) 상단 오프셋(px) |
| `sx` | `SxProps<Theme>` | — | 외부 컨테이너 스타일 |

`DocSidebar`는 `compact`, 전체 툴팁/접근성 레이블, 활성 대상 식별, 선택적 항목 `shortLabel` 값을 지원합니다. 입력 상태를 유지하는 것이 중요할 때는 보조 검색 컨트롤을 언마운트하지 말고 숨기세요. 대시보드와 중첩 패널은 `SidebarToggle`(`collapsed`, `labels: { expand, collapse }`)과 테마가 적용된 `Scrollbar`를 공유합니다. 스크롤바 스타일은 Prism의 CSS 베이스라인을 통해 중첩 오버플로 영역에도 적용됩니다. 정밀 포인터(fine pointer) 환경에서는 레이아웃 변경 없이 영역 내부에 마우스를 올리거나 키보드 포커스가 들어올 때 스크롤바 썸(thumb)이 표시됩니다. 터치 입력에서는 기본 컨트롤이 계속 표시되며, 강제 색상(forced-colors) 모드에서는 기본 색상과 크기가 유지됩니다.

내장 MUI 컨트롤과 스토리지 실패 폴백을 포함한 공유 Prism 설정 저장소를 사용합니다. 모바일 브레이크포인트를 넘나들 때 패널 본문이 다시 마운트될 수 있으므로, 유지해야 하는 초안(draft)과 검색 상태는 상위 기능으로 끌어올리세요.

`DashboardLayout.labels`는 내비게이션 열기/닫기, 접기/펼치기, 메인 랜드마크 및 건너뛰기 링크(skip link)를 현지화합니다. `slotProps.main.id`와 `className`은 애플리케이션의 포커스 및 프래그먼트 내비게이션과 통합됩니다. 모바일 드로어는 실제 라우터 내비게이션 시 닫히며, 접힌 상태의 대상 항목도 접근 가능한 이름과 `aria-current` 값을 유지합니다. 공개 웹사이트와 작업 공간은 전체 애플리케이션을 제한된 마케팅 컨테이너 내부에 배치하기보다 별도의 셸로 렌더링해야 합니다.

## `<DashboardLayout>` {#dashboardlayout}

관리자 및 운영자 콘솔 셸입니다. 자식 요소를 [`LayoutProvider`](#layoutprovider)로 감싸고, `initialConfig.navigationMenuType`(기본값 `'sidenav'`)에 따라 헤더와 함께 사이드 내비게이션(sidenav), 상단 내비게이션(topnav), 또는 둘 다 렌더링합니다.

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

### 경계가 지정된 워크스페이스 {#bounded-workspaces}

터미널, 편집기, 인프라 콘솔에서는 `contentMode="workspace"`를 설정하세요. 이 셸은 `100dvh`를 사용하고, 사용 가능한 높이 내에 헤더와 푸터를 유지하며, 메인 영역에 `minHeight: 0`과 숨겨진 overflow를 적용합니다. 자식 요소는 `minHeight: 0`과 `minWidth: 0`을 포함한 flex 크기 조정을 사용해야 하며, 스크롤이 필요한 패널에 직접 스크롤을 배치해야 합니다. 동일한 셸 내부에서 일반 페이지를 스크롤하려면 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`를 사용하세요. 기본 `document` 모드는 다른 애플리케이션을 위해 일반 페이지 스크롤 방식을 유지합니다.

### Props {#props}

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 페이지 콘텐츠(사용자의 `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 문서 흐름 모드 또는 각 패널이 스크롤을 관리하는 뷰포트 경계 셸 모드 |
| `navData` | `LayoutNavData` | — | 내비게이션 트리 — `LayoutNavSection[]` (아래 참조) |
| `headerSlots` | `HeaderSlots` | — | 슬롯별 헤더 콘텐츠 (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | 데스크톱 사이드 내비게이션과 모바일 드로어 헤더 내부에 표시되는 로고(상단 헤더 바에 로고를 표시하려면 `headerSlots.leftArea`를 전달하세요) |
| `compactLogo` | `ReactNode` | — | 축소된/미니 내비게이션 레일에 표시되는 컴팩트 로고 |
| `labels` | `Partial<DashboardLabels>` | — | 셸 내비게이션 컨트롤용 현지화된 접근성 레이블 |
| `footer` | `ReactNode` | — | 메인 칼럼 하단에 렌더링됩니다 |
| `sidenavFooter` | `ReactNode` | — | 사이드 내비게이션 내부에 고정되는 푸터 콘텐츠 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 데스크톱 사이드 내비게이션이 표시되고 모바일 드로어/메뉴 버튼이 숨겨지는 기준 브레이크포인트(해당 브레이크포인트 이상) |
| `initialConfig` | `Partial<LayoutConfig>` | — | 초기 레이아웃 설정(내비게이션 타입, 사이드 내비게이션 변형, 내비게이션 색상 등) |
| `persistKey` | `string` | — | 설정 시 사이드 내비게이션 축소 상태가 이 키로 `localStorage`에 저장됩니다. 레이아웃마다 고유한 키를 사용하세요(예: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`는 `HeaderSection`으로 전달되며, `main`은 `{ id, className, sx, disablePadding, maxWidth }`를 받습니다 |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` prop은 **없습니다**. 헤더는 `headerSlots`로 구성하고, 로고는 `logo`를 통해 전달하며, 내비게이션은 `navData`를 사용합니다. `DashboardLayout`에 전달하기 전에 역할/권한에 따른 표시 여부에 맞게 `navData`를 미리 필터링하세요(기본 `Sidenav` / `Topnav` 항목은 `allowedRoles`나 `allowedPermissions`를 자동으로 평가하지 않습니다. [`LayoutNavItem`](#layoutnavitem)을 참조하세요).

:::note{title="모바일 메뉴 버튼은 자동으로 추가됩니다"}
사이드 내비게이션이 활성화된 경우 `DashboardLayout`은 `layoutQuery` 미만 화면에서 헤더의 `leftArea`에 햄버거 `<IconButton>`을 자동으로 삽입합니다(모바일 드로어를 토글합니다). 직접 버튼을 추가할 필요가 없으며, `headerSlots.leftArea`에 전달한 요소는 이 버튼 **뒤에** 렌더링됩니다.
:::

### `LayoutNavData` {#layoutnavdata}

내비게이션은 **섹션(section)** 목록으로 구성되며, 각 섹션에는 선택적 부제목(`subheader`)과 항목 목록이 포함됩니다.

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

사이드바와 상단 내비게이션은 현재 경로명(pathname)에 해당하는 섹션을 강조 표시합니다. Prism 0.4.15부터는 내부 링크에 필터나 프래그먼트가 포함되어 있어도 해당 섹션을 활성 상태로 표시할 수 있습니다. 예를 들어 `/projects/reports/apps?stack=dev` 링크는 `/projects/reports/apps/dev/api` 경로에서도 계속 강조 표시됩니다.

- **정확히 일치(Exact match)**: 쿼리, 프래그먼트 및 끝 슬래시(trailing slash)를 제거한 후 경로 세그먼트를 비교합니다.
- **`deepMatch`**: 기본적으로 하위 경로도 함께 일치시킵니다. 하위 섹션을 열 때 강조 표시가 해당 위치로 이동하도록 하려면 워크스페이스 개요 항목에서 `deepMatch: false`를 사용하세요.
- **`selectionPrefix`**: 대체 URL을 위한 리터럴 접두사를 추가합니다. `/communities` 항목에 `selectionPrefix: '/c/'`를 설정하면 `/c/opensource`에서도 활성 상태를 유지합니다. 끝의 슬래시가 이 접두사를 `/calendar`와 구분해 줍니다.
- **`current`** (`'page' | 'location' | false`): 라우터에서 확인된 선택 상태가 기본 제공 경로 매칭을 재정의하고, `Sidenav`, `MobileSidenav`, `Topnav` 전반에 걸쳐 일관되게 `aria-current`를 설정할 수 있도록 합니다.
- **`LayoutNavSection.collapsible: true`**: `Sidenav`와 `MobileSidenav`에서 `subheader`를 선언한 비활성 다중 항목 섹션을 접습니다(열림 상태는 `LayoutContext`에서 공유됨). 활성 섹션, 단일 항목 섹션, 컴팩트 아이콘 전용 레일은 펼쳐진 상태를 유지합니다.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, `external`은 `v0.4.45`의 `LayoutNavItem`에 정의된 타입 수준 메타데이터 필드입니다. 기본 제공 `Sidenav`, `MobileSidenav`, `Topnav` 항목 렌더러는 평면 항목만 렌더링하며 `children`을 확장하거나, `allowedRoles`/`allowedPermissions`를 평가하거나, `badge`/`external` 속성을 자동으로 렌더링하지 **않습니다**. `DashboardLayout`에 전달하기 전에 사용자의 역할/권한에 따라 `navData`를 미리 필터링하거나, 중첩된 확장 가능 그룹이 필요한 경우 `renderNavItem`과 `useNavActive(pathname).isNestedActive`를 사용해 커스텀 `Sidenav`를 구현하세요.

### 동작 방식 {#behaviour}

- **내비게이션 타입** — `initialConfig.navigationMenuType`으로 `'sidenav'`(기본값), `'topnav'`, 또는 `'combo'`(둘 다)를 선택합니다. `sidenav`와 `combo`는 `Sidenav` + `MobileSidenav`를 렌더링하고, `topnav`와 `combo`는 `Topnav` 바를 렌더링합니다.
- **Sidenav 변형** — `initialConfig.sidenavVariant`는 `'default'`, `'mini'`, `'stacked'` 중 하나이며, 너비는 `DRAWER_WIDTHS`(`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`)에서 가져옵니다. `v0.4.45`에서 `'stacked'`는 드로어 너비만 조정합니다(2열 보조 레일을 렌더링하지 않습니다).
- **반응형** — `layoutQuery` 이상에서는 데스크톱 `Sidenav`가 표시되고 메인 콘텐츠는 드로어 너비만큼 오프셋됩니다. 그 미만에서는 사이드바가 자동으로 삽입된 헤더 메뉴 버튼으로 토글되는 `MobileSidenav` 드로어로 전환됩니다. `MobileSidenav`는 `useTheme()`을 통해 브레이크포인트를 해석하며(커스텀 테마와 기본 MUI 테마 모두 지원), 뷰포트가 `layoutQuery` 이상으로 넓어지거나 `prefers-reduced-motion`이 활성화된 경우 `transitionDuration: 0`으로 닫혀 모달 포커스 트랩과 본문 스크롤 잠금을 즉시 해제하고, 모바일 라우트 변경 시에는 정상적으로 닫힙니다.
- **축소 상태 유지** — 축소 상태를 토글하면 `persistKey` 아래의 설정 스토어에 저장되며 마운트 시 복원됩니다. `persistKey`가 없으면 축소 상태는 메모리에만 유지됩니다.
- **접근성** — `#main-content`로 이동하는 `SkipLink`, `role="main"` 랜드마크, 그리고 헤더 및 내비게이션용 ARIA 레이블을 렌더링합니다.

### `DashboardContent` {#dashboardcontent}

대시보드 `<main>` 내부에 렌더링되는 콘텐츠를 위한 선택적 패딩 래퍼입니다(`slotProps.main`을 전달하지 않을 때 유용합니다):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 레이아웃 밀도 {#layout-density}

밀도는 레이아웃 prop이 아니라 Prism 설정 스토어의 설정 항목입니다. `useSettingsStore`로 읽고 쓸 수 있습니다:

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

`ComponentDensity`는 `'compact' | 'standard' | 'comfortable'`입니다. 테이블, 목록, 폼은 테마 간격(spacing) 토큰을 통해 이에 반응합니다.

## 인증(Auth) 레이아웃 {#auth-layouts}

인증용 셸은 세 가지가 있습니다. `AuthSplitLayout`과 `AuthSimpleLayout`은 도움말 링크 헤더(`showHelp`, `helpUrl`, `helpText`, `settingsButton`)를 공유하는 반면, `AuthCenteredLayout`은 선택적 모서리 로고와 가운데 정렬된 카드만 렌더링합니다. 세 레이아웃 모두 `LayoutProvider`가 필요하지 않습니다.

### `<AuthCenteredLayout>` {#authcenteredlayout}

은은한 그라디언트 배경 위에 카드가 가운데 정렬된 폼으로, 로그인 / 회원가입 / 비밀번호 재설정 / 인증 화면의 기본 레이아웃입니다.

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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

보조 컴포넌트: `AuthCenteredContent` — 직접 가운데 정렬 셸을 구성할 때 사용할 수 있는 독립형 카드 래퍼(`children`, `maxWidth = 420`, `sx`)입니다.

### `<AuthSplitLayout>` {#authsplitlayout}

분할 화면 레이아웃으로, 왼쪽에는 브랜드 일러스트레이션 창(`md` 미만에서는 숨김), 오른쪽에는 폼이 배치됩니다. 헤더에 기본 도움말 링크가 포함됩니다.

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
| ---- | ---- | ------- |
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

`md` 브레이크포인트 미만에서는 일러스트레이션 창이 숨겨지고 폼이 전체 너비를 차지합니다. 보조 컴포넌트인 `AuthSplitIllustration`(`title` / `subtitle` / `illustration` / `sx`)과 `AuthSplitContent`(`children` / `maxWidth` / `sx`)를 사용하면 커스텀 분할 화면을 조립할 수 있습니다.

### `<AuthSimpleLayout>` {#authsimplelayout}

도움말 링크 헤더만 있는 최소한의 셸로, 오류 페이지(404 / 500), 점검 페이지 또는 컴팩트한 인증 폼에 적합합니다.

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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

`compact`를 설정하면 콘텐츠가 `448px` 너비의 열에 가운데 정렬되며, 그렇지 않으면 `<Container maxWidth={maxWidth}>`를 채웁니다. 보조 컴포넌트: 컴팩트 래퍼만 단독으로 사용하는 `SimpleCompactContent`(`children` / `sx`)가 있습니다.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`은 내부적으로 `LayoutProvider`를 마운트합니다. 기본 요소(primitives)로 커스텀 대시보드 스타일의 셸을 직접 구축하면서 레이아웃 설정 및 내비게이션 상태에 접근해야 하는 경우에만 직접 사용하세요.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | 타입 | 기본값 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig`에는 `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth`, `compactLayout` 속성이 포함됩니다.

### 훅(Hooks) {#hooks}

| 훅 | 반환값 |
| ---- | ------- |
| `useLayoutContext()` | 전체 컨텍스트: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. `LayoutProvider` 외부에서 호출하면 오류가 발생합니다. |
| `useLayoutConfig()` | 현재 `LayoutConfig`만 반환합니다. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'`인 경우 `true`를 반환합니다. |
| `useTopnavVisible()` | `'topnav'` / `'combo'`인 경우 `true`를 반환합니다. |
| `useNavActive(pathname)` | 주어진 경로명(`pathname`)에 대한 `{ isItemActive, isNestedActive }`를 반환합니다(라우터의 `useLocation().pathname`을 전달하세요). |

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

## 코어 프리미티브 (커스텀 셸) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

기본 제공 셸 중 적합한 것이 없다면 코어 프리미티브를 조합해 직접 구성할 수 있습니다. 별도의 `<CoreLayout>`은 없으며, `LayoutSection`이 루트 컨테이너, `HeaderSection`이 슬롯 기반 헤더, `MainSection`이 패딩이 적용된 `<main>` 역할을 합니다.

```tsx
import {
  LayoutSection,
  MainSection,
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
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| 속성 | 타입 | 비고 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 상단에 렌더링됩니다 |
| `sidebarSection` | `ReactNode` | 존재할 경우 flex 사이드바+메인 행을 렌더링합니다 |
| `footerSection` | `ReactNode` | 메인 열의 하단에 렌더링됩니다 |
| `children` | `ReactNode` | 메인 콘텐츠 |
| `cssVars` | `Record<string, string \| number>` | 레이아웃 CSS 변수 재정의 |
| `sx` | `SxProps<Theme>` | — |

`MainSection`은 `children`과 `sx`만 받습니다(패딩이 적용된 `<main>` flex 열).

### `HeaderSection` {#headersection}

스크롤 블러 및 엘리베이션 효과가 있는 고정형(sticky) 슬롯 기반 `AppBar`입니다. 대시보드와 분할(split)/심플 인증 레이아웃에서 내부적으로 사용되며, 단독으로도 사용할 수 있습니다.

| 속성 | 타입 | 기본값 | 비고 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 슬롯별 `SxProps` + `container` + `toolbar` | — | 각 슬롯, 컨테이너 또는 툴바 스타일 지정 |
| `disableSticky` | `boolean` | `false` | `position="static"` 사용 |
| `disableOffset` | `boolean` | `false` | 스크롤 블러 배경 레이어 비활성화 |
| `disableElevation` | `boolean` | `false` | 스크롤 그림자 비활성화 |
| `containerized` | `boolean` | `false` | 최대 너비 `Container`로 툴바 감싸기 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized` 활성화 시 컨테이너 너비 |
| `sx` | `SxProps<Theme>` | — | — |

함께 제공되는 `HeaderToolbar`(`children` / `sx`)는 `AppBar` 래퍼가 없는 기본 툴바입니다.

### `UserMenu` {#usermenu}

헤더의 `rightArea`용으로 설계된 아바타 트리거 계정 드롭다운입니다.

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

## 하나의 앱에서 여러 레이아웃 함께 사용하기 {#mixing-layouts-in-one-app}

레이아웃은 단순한 라우트 요소 래퍼이며, 나머지는 react-router 7이 처리합니다. `@omnitron-dev/prism/auth`(또는 `@omnitron-dev/prism/blocks`)의 `AuthGuard`와 `GuestGuard`를 사용할 때는 `useAuth` 훅을 전달해야 합니다. 대신 `@omnitron-dev/netron-react/auth`에서 컨텍스트가 연결된 가드를 임포트하면 `<AuthProvider>`에서 `useAuth`를 자동으로 읽어옵니다:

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

(`ConsoleShell`은 이 페이지 상단에 표시된 `DashboardLayout` 래퍼로, 일치하는 하위 라우트에 대해 `<Outlet />`을 렌더링합니다.)

## 참고 항목 {#see-also}

- [블록](./blocks.md) — 레이아웃 내부에 자주 배치되는 복합 컴포넌트
- [컴포넌트 카탈로그](./components.md) — 커스텀 레이아웃에 사용되는 컴포넌트
- [테마](./theme.md) — 밀도 및 간격 토큰
