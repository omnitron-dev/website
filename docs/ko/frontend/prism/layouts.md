---
sidebar_position: 4
id: "ko/frontend/prism/layouts"
slug: "/ko/docs/frontend/prism/layouts"
title: "레이아웃"
description: "DashboardLayout, 세 가지 인증 레이아웃, 핵심 레이아웃 프리미티브를 설명합니다."
locale: "ko"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# 레이아웃 {#layouts}

레이아웃은 페이지 셸 컴포넌트입니다. 크롬(사이드바, 헤더, 푸터)을 담당하고, 라우트 콘텐츠(일반적으로 react-router의 `<Outlet />`)를 내부에 배치합니다.

모든 항목은 **단일** 서브패스인 `@omnitron-dev/prism/layouts` 아래에 위치합니다. `/layouts/dashboard`, `/layouts/auth`, `/layouts/core` 같은 깊은 경로(deep import)는 **없습니다**. 패키지의 `exports` 맵은 `./layouts`만 선언하므로 깊은 경로 임포트는 해석되지 않습니다.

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

| 내보내기 | 설명 |
| ------ | ---------- |
| `DashboardLayout` | 전체 앱 셸 — 사이드 내비게이션 / 상단 내비게이션 / 콤보 + 헤더 + 콘텐츠 |
| `DashboardContent` | 대시보드 `<main>` 내부에서 사용하는 패딩 적용 콘텐츠 래퍼 |
| `PanelLayout` / `SidebarToggle` | 독립적인 접기 상태와 공유 엣지 컨트롤을 갖춘 중첩 내비게이션 |
| `Sidenav` / `MobileSidenav` | 데스크톱 / 모바일 사이드바 (`DashboardLayout`에서 렌더링) |
| `AuthCenteredLayout` | 카드 중앙 정렬 인증 셸 (로그인 / 회원가입 / 비밀번호 재설정) |
| `AuthSplitLayout` | 화면 분할 인증 셸 (일러스트레이션 + 폼) |
| `AuthSimpleLayout` | 최소 구성 인증 / 오류 / 점검 셸 |
| `LayoutProvider` | 레이아웃 설정과 내비게이션 상태를 보관하는 컨텍스트 프로바이더 |
| `LayoutSection` / `MainSection` | 커스텀 셸을 위한 구조적 프리미티브 |
| `HeaderSection` / `HeaderToolbar` | 슬롯 기반 고정 헤더 |
| `UserMenu` | 헤더 `rightArea`용 아바타 트리거 계정 드롭다운 |

단일 `<AuthLayout>` 컴포넌트는 **없으며** (`AuthLayoutProps` / `AuthLayoutVariant` *타입*만 존재합니다), `<CoreLayout>` 또한 **없습니다**. 최소 셸은 `LayoutSection` + `HeaderSection`으로 조합하거나 `AuthSimpleLayout`을 사용하면 됩니다.

## `<PanelLayout>`을 사용한 보조 내비게이션 {#secondary-navigation-with-panellayout}

애플리케이션에서는 하나의 `DashboardLayout`을 사용하고, 코퍼스 목차, 문서 내비게이션, 그래프 인덱스 또는 관리 도구를 위해 그 안에 `PanelLayout`을 배치합니다. 각 패널은 독립적으로 접을 수 있습니다. 패널이 접히거나 모바일 드로어가 열려도 메인 에디터는 마운트된 상태를 유지합니다. 패널을 함수로 렌더링하면 동일한 컴포넌트와 상태를 유지하면서 컴팩트 내비게이션을 제공할 수 있습니다. 일반 React 노드는 접혔을 때 마운트 상태를 유지한 채 숨겨집니다. 모바일 드로어는 열고 닫는 동안 본문 상태를 유지합니다.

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

`PanelLayout`은 라우터를 필요로 하지 않습니다. `navigationKey`는 호스트가 선택을 변경한 뒤 모바일 드로어를 닫아 주며, 라우트 기반 애플리케이션에서는 `useLocation().key`를 전달할 수 있습니다. 이때 데스크톱 기본 설정은 초기화되지 않습니다. 애플리케이션 사이드바와 각 종류의 중첩 패널에는 서로 다른 `persistKey` 값을 사용하세요. 기본 데스크톱 브레이크포인트는 `md`, 펼친 너비는 264 px, 고정(sticky) 오프셋은 88 px입니다. 컴팩트 레일의 너비는 64 px입니다. 높이는 두 모드에서 동일하며 기본값은 `calc(100dvh - (offset + 24px))`입니다. 그래프와 같은 임베디드 영역에서는 `height`를 재정의하고, 필요에 따라 `collapsedWidth`, `layoutQuery`, `width`, `offset`, `sx`를 조정하세요. `DocSidebar`는 `compact`, 전체 툴팁/접근성 레이블, 활성 대상 식별자, 선택적 항목 `shortLabel` 값을 지원합니다. 입력 상태를 유지해야 하는 보조 검색 컨트롤은 언마운트하지 말고 숨김 처리하세요. 대시보드와 중첩 패널은 `SidebarToggle`과 테마가 적용된 `Scrollbar`를 공유하며, 스크롤바 스타일은 Prism의 CSS 베이스라인을 통해 중첩된 오버플로 영역에도 적용됩니다. 정밀 포인터 환경에서는 영역 내부에 마우스를 올리거나 키보드 포커스가 들어왔을 때 레이아웃 변경 없이 스크롤바 썸이 나타납니다. 터치 입력 환경에서는 네이티브 컨트롤이 계속 표시되며, 강제 색상(forced-colors) 모드에서는 네이티브 색상과 크기가 유지됩니다.

이 컴포넌트는 네이티브 MUI 컨트롤과 스토리지 실패 폴백을 포함한 공유 Prism 설정 스토어를 사용합니다. 모바일 브레이크포인트를 넘나들 때 패널 본문이 다시 마운트될 수 있으므로, 유지되어야 하는 초안(draft)과 검색 상태는 상위 기능 컴포넌트로 끌어올려 관리하세요.

`DashboardLayout.labels`는 내비게이션 열기/닫기, 접기/펼치기, 메인 랜드마크, 건너뛰기 링크(skip link)를 현지화합니다. `slotProps.main.id`와 `className`은 애플리케이션의 포커스 및 프래그먼트 내비게이션과 연동됩니다. 모바일 드로어는 실제 라우터 내비게이션 시 닫히며, 접힌 상태의 대상 항목도 접근 가능한 이름과 `aria-current` 값을 유지합니다. 공개 웹사이트와 워크스페이스는 전체 애플리케이션을 제한된 마케팅 컨테이너 안에 넣지 말고 별도의 셸로 렌더링해야 합니다.

## `<DashboardLayout>` {#dashboardlayout}

관리자 / 운영자 콘솔 셸입니다. 자식을 [`LayoutProvider`](#layoutprovider)로 감싸고, `initialConfig.navigationMenuType`(기본값 `'sidenav'`)에 따라 헤더와 함께 사이드 내비게이션, 상단 내비게이션 또는 둘 다를 렌더링합니다.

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

### 뷰포트 제한 작업 공간 {#bounded-workspaces}

터미널, 에디터, 인프라 콘솔의 경우 `contentMode="workspace"`를 설정하세요. 이 모드에서는 셸이 `100dvh`를 사용하고, 사용 가능한 높이 안에 헤더와 푸터를 유지하며, 메인 영역에 `minHeight: 0`과 숨겨진 오버플로를 적용합니다. 자식 요소는 `minHeight: 0` 및 `minWidth: 0`과 함께 플렉스 크기 조정을 사용해야 하며, 스크롤은 스크롤을 담당하는 패널에 직접 지정해야 합니다. 동일한 셸 내부에서 일반 페이지를 스크롤하려면 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`를 사용하세요. 기본 `document` 모드는 다른 애플리케이션을 위한 일반적인 페이지 스크롤을 유지합니다.

### 속성(Props) {#props}

| 속성 | 타입 | 기본값 | 설명 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 페이지 콘텐츠 (`<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 일반 문서 흐름 또는 패널이 자체 스크롤을 소유하는 뷰포트 제한 셸 |
| `navData` | `LayoutNavData` | — | 내비게이션 트리 — `LayoutNavSection[]` (아래 참조) |
| `headerSlots` | `HeaderSlots` | — | 슬롯별 헤더 콘텐츠 (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | 사이드 내비게이션에 표시되는 로고 (모바일 헤더 왼쪽 슬롯으로도 사용됨) |
| `compactLogo` | `ReactNode` | — | 접힌 / 미니 내비게이션 레일에 표시되는 컴팩트 로고 |
| `labels` | `Partial<DashboardLabels>` | — | 셸 내비게이션 컨트롤용 현지화된 접근성 레이블 |
| `footer` | `ReactNode` | — | 메인 컬럼 하단에 렌더링되는 요소 |
| `sidenavFooter` | `ReactNode` | — | 사이드 내비게이션 내부에 고정되는 푸터 콘텐츠 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 데스크톱 사이드 내비게이션이 표시되고 모바일 드로어/메뉴 버튼이 숨겨지는 기준 브레이크포인트 |
| `initialConfig` | `Partial<LayoutConfig>` | — | 초기 레이아웃 설정 (내비게이션 타입, 사이드 내비게이션 변형, 내비게이션 색상 등) |
| `persistKey` | `string` | — | 설정 시 사이드 내비게이션 접힘 상태가 이 키로 `localStorage`에 저장됩니다. 레이아웃마다 고유한 키를 사용하세요 (예: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`는 `HeaderSection`으로 전달되며, `main`은 `{ id, className, sx, disablePadding, maxWidth }`를 받습니다 |

`brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles` prop은 **없습니다**. 헤더는 `headerSlots`로 구성하고, 로고는 `logo`로 전달하며, 내비게이션은 `navData`를 사용합니다. 내비게이션 항목의 표시 여부는 각 항목의 `allowedRoles` / `allowedPermissions`로 지정합니다([`LayoutNavItem`](#layoutnavitem) 참조).

:::note{title="모바일 메뉴 버튼은 자동으로 추가됩니다"}
사이드 내비게이션이 활성화되어 있으면 `DashboardLayout`이 `layoutQuery` 미만 화면에서 헤더의 `leftArea`에 햄버거 `<IconButton>`을 자동으로 삽입합니다(모바일 드로어를 토글함). 직접 버튼을 추가할 필요가 없으며, `headerSlots.leftArea`에 전달한 요소는 그 **뒤**에 렌더링됩니다.
:::

### `LayoutNavData` {#layoutnavdata}

내비게이션은 **섹션** 목록으로 구성되며, 각 섹션은 선택적인 서브헤더와 항목 목록을 가집니다.

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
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
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

사이드바와 상단 내비게이션은 현재 경로 이름에 해당하는 섹션을 강조 표시합니다. Prism 0.4.15부터는 내부 링크에 필터나 프래그먼트가 포함되어 있어도 해당 섹션을 활성 상태로 표시할 수 있습니다. 예를 들어 `/projects/reports/apps?stack=dev` 링크는 `/projects/reports/apps/dev/api`에서도 강조 표시를 유지합니다.

- **정확한 일치(Exact match)**는 쿼리, 프래그먼트, 후행 슬래시를 제거한 뒤 경로 세그먼트를 비교합니다.
- **`deepMatch`**는 기본적으로 하위 경로도 함께 일치시킵니다. 하위 섹션을 열었을 때 강조 표시가 해당 항목으로 이동하도록 하려면 워크스페이스 개요 항목에 `deepMatch: false`를 사용하세요.
- **`selectionPrefix`**는 대체 URL을 위한 리터럴 접두사를 추가합니다. `/communities` 항목에 `selectionPrefix: '/c/'`를 설정하면 `/c/opensource`에서도 활성 상태를 유지합니다. 마지막 슬래시는 이 접두사를 `/calendar`와 구분해 줍니다.

`children`이 있는 항목은 인라인으로 펼칠 수 있는 그룹으로 렌더링되며, 하위 항목 중 하나가 활성화되면 상위 항목도 강조 표시를 유지합니다.

### 동작 방식 {#behaviour}

- **내비게이션 타입** — `initialConfig.navigationMenuType`은 `'sidenav'`(기본값), `'topnav'`, `'combo'`(둘 다) 중 하나를 선택합니다. `sidenav`와 `combo`는 `Sidenav` + `MobileSidenav`를 렌더링하고, `topnav`와 `combo`는 `Topnav` 바를 렌더링합니다.
- **사이드 내비게이션 변형** — `initialConfig.sidenavVariant`는 `'default'`, `'mini'`, `'stacked'` 중 하나이며, 너비는 `DRAWER_WIDTHS`(`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`)에서 가져옵니다.
- **반응형** — `layoutQuery` 이상에서는 데스크톱 `Sidenav`가 표시되고 메인 콘텐츠가 드로어 너비만큼 오프셋됩니다. 그 미만에서는 사이드바가 자동으로 삽입된 헤더 메뉴 버튼으로 토글되는 `MobileSidenav` 드로어로 전환됩니다. `MobileSidenav`는 `useTheme()`을 통해 브레이크포인트를 해석하므로(커스텀 테마와 기본 MUI 테마 모두 동작), 뷰포트가 `layoutQuery` 이상으로 넓어지거나 라우트가 변경되면 열려 있던 드로어를 즉시 닫습니다(`transitionDuration: 0`, 모달 포커스 트랩과 본문 스크롤 잠금 해제).
- **접힘 상태 저장** — 접기/펼치기 전환 상태는 `persistKey` 아래의 설정 스토어에 저장되며 마운트 시 복원됩니다. `persistKey`가 없으면 접힘 상태는 메모리에만 유지됩니다.
- **접근성** — `#main-content`로 이동하는 `SkipLink`, `role="main"` 랜드마크, 헤더 및 내비게이션용 ARIA 레이블을 렌더링합니다.

### `DashboardContent` {#dashboardcontent}

대시보드 `<main>` 내부에 렌더링되는 콘텐츠용 선택적 패딩 래퍼입니다(`slotProps.main`을 전달하지 않을 때 유용합니다).

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| 속성 | 타입 | 기본값 |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### 레이아웃 밀도 {#layout-density}

밀도(density)는 레이아웃 prop이 아니라 Prism 설정 스토어의 설정 항목입니다. `useSettingsStore`로 읽고 쓸 수 있습니다.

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

`ComponentDensity`는 `'compact' | 'standard' | 'comfortable'`입니다. 테이블, 목록, 폼은 테마 간격 토큰을 통해 이 설정에 반응합니다.

## 인증 레이아웃 {#auth-layouts}

인증 셸은 세 가지가 있습니다. 모두 도움말 링크가 포함된 헤더 패턴을 공유하지만, 폼을 감싸는 방식이 다릅니다. 세 가지 모두 `LayoutProvider`가 필요하지 않습니다.

### `<AuthCenteredLayout>` {#authcenteredlayout}

은은한 그라데이션 배경 위에 카드 중앙 정렬 폼을 배치합니다. 로그인 / 회원가입 / 비밀번호 재설정 / 인증 화면의 기본 레이아웃입니다.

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

분할 화면 레이아웃입니다. 왼쪽에는 브랜드 일러스트레이션 영역(`md` 미만에서는 숨김), 오른쪽에는 폼을 배치합니다. 헤더에 도움말 링크가 기본 포함되어 있습니다.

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

일러스트레이션 영역은 `md` 브레이크포인트 미만에서 숨겨지며, 이때 폼이 전체 너비를 차지합니다. 보조 컴포넌트인 `AuthSplitIllustration`(`title` / `subtitle` / `illustration` / `sx`)과 `AuthSplitContent`(`children` / `maxWidth` / `sx`)를 사용하면 커스텀 분할 레이아웃을 직접 조립할 수 있습니다.

### `<AuthSimpleLayout>` {#authsimplelayout}

도움말 링크 헤더만 있는 최소한의 셸로, 오류 페이지(404 / 500), 점검 페이지 또는 콤팩트한 인증 폼에 적합합니다.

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

`compact`를 지정하면 콘텐츠가 `448px` 열의 중앙에 배치되며, 그렇지 않으면 `<Container maxWidth={maxWidth}>`를 채웁니다. 콤팩트 래퍼만 단독으로 사용하려면 보조 컴포넌트인 `SimpleCompactContent`(`children` / `sx`)를 사용하세요.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`은 내부적으로 `LayoutProvider`를 마운트합니다. 기본 프리미티브로 커스텀 대시보드 스타일 셸을 직접 구축하면서 레이아웃 설정 및 내비게이션 상태에 접근해야 하는 경우에만 직접 사용하세요.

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

`LayoutConfig`에는 `navigationMenuType`(`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant`(`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor`(`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth`, `compactLayout`이 포함됩니다.

### 훅 {#hooks}

| 훅 | 반환값 |
| -- | ------ |
| `useLayoutContext()` | 전체 컨텍스트: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. `LayoutProvider` 외부에서 호출하면 오류를 발생시킵니다. |
| `useLayoutConfig()` | 현재 `LayoutConfig`만 반환합니다. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'`일 때 `true`를 반환합니다. |
| `useTopnavVisible()` | `'topnav'` / `'combo'`일 때 `true`를 반환합니다. |
| `useNavActive(pathname)` | 지정한 pathname에 대한 `{ isItemActive, isNestedActive }`를 반환합니다(라우터의 `useLocation().pathname`을 전달하세요). |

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

## 핵심 프리미티브 (커스텀 셸) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

사전 구성된 셸 중 적합한 것이 없다면 핵심 프리미티브로 직접 조합해 보세요. `<CoreLayout>`은 존재하지 않으며, `LayoutSection`이 루트 컨테이너, `HeaderSection`이 슬롯 기반 헤더, `MainSection`이 패딩이 적용된 `<main>` 역할을 합니다.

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

| Prop | 타입 | 참고 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 상단에 렌더링됩니다 |
| `sidebarSection` | `ReactNode` | 전달 시 flex 기반 사이드바 + 메인 행을 렌더링합니다 |
| `footerSection` | `ReactNode` | 메인 열 하단에 렌더링됩니다 |
| `children` | `ReactNode` | 메인 콘텐츠 |
| `cssVars` | `Record<string, string \| number>` | 레이아웃 CSS 변수를 재정의합니다 |
| `sx` | `SxProps<Theme>` | — |

`MainSection`은 `children`과 `sx`만 받습니다(패딩이 적용된 `<main>` flex 열).

### `HeaderSection` {#headersection}

스크롤 블러 및 엘리베이션 효과를 갖춘 sticky 슬롯 기반 `AppBar`입니다. 대시보드 및 split/simple 인증 레이아웃 내부에서 사용되며, 단독으로도 사용할 수 있습니다.

| Prop | 타입 | 기본값 | 참고 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 슬롯별 `SxProps` + `container` | — | 각 슬롯에 스타일 지정 |
| `disableSticky` | `boolean` | `false` | `position="static"` 사용 |
| `disableOffset` | `boolean` | `false` | 스크롤 블러 배경 레이어 비활성화 |
| `disableElevation` | `boolean` | `false` | 스크롤 그림자 비활성화 |
| `containerized` | `boolean` | `false` | 툴바를 최대 너비 `Container`로 감싸기 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized`가 활성화된 경우의 컨테이너 너비 |
| `sx` | `SxProps<Theme>` | — | — |

보조 컴포넌트 `HeaderToolbar`(`children` / `sx`)는 `AppBar` 래퍼가 없는 기본 툴바입니다.

### `UserMenu` {#usermenu}

아바타를 트리거로 사용하는 계정 드롭다운으로, 헤더의 `rightArea`에 배치하도록 설계되었습니다.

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

| Prop | 타입 | 기본값 |
| ---- | ---- | ------ |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (필수) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

각 `UserMenuItem`은 `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }` 형태입니다.

## 하나의 앱에서 여러 레이아웃 함께 사용하기 {#mixing-layouts-in-one-app}

레이아웃은 단순한 라우트 요소 래퍼이므로, 나머지는 react-router 7이 처리합니다.

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell`은 이 페이지 상단에 나온 `DashboardLayout` 래퍼로, 일치하는 하위 라우트에 대해 `<Outlet />`을 렌더링합니다.)

## 함께 보기 {#see-also}

- [블록](./blocks.md) — 레이아웃 내부에 자주 배치되는 복합 컴포넌트
- [컴포넌트 카탈로그](./components.md) — 커스텀 레이아웃에 사용되는 컴포넌트
- [테마](./theme.md) — 밀도 및 간격 토큰
