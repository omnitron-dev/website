---
sidebar_position: 4
id: "ko/frontend/prism/layouts"
slug: "/ko/docs/frontend/prism/layouts"
title: "레이아웃"
description: "DashboardLayout, 세 가지 인증 레이아웃, 그리고 핵심 레이아웃 프리미티브입니다."
locale: "ko"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# 레이아웃 {#layouts}

레이아웃은 페이지 셸(page-shell) 컴포넌트로, 크롬(사이드바, 헤더, 푸터)을
구성하고 라우트 콘텐츠(일반적으로 react-router의 `<Outlet />`)를 내부에 배치합니다.

모든 항목은 **단일** 하위 경로인 `@omnitron-dev/prism/layouts` 아래에 있습니다.
`/layouts/dashboard`, `/layouts/auth`, `/layouts/core`와 같은 깊은(deep) 임포트는
**없으며**, 패키지의 `exports` 맵은 `./layouts`만 선언하므로 깊은 임포트는 해석되지 않습니다.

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
| `DashboardLayout` | 전체 앱 셸 — 사이드 내비게이션(sidenav) / 상단 내비게이션(topnav) / 콤보(combo) + 헤더 + 콘텐츠 |
| `DashboardContent` | 대시보드 `<main>` 내부에서 사용하는 패딩 적용 콘텐츠 래퍼 |
| `PanelLayout` / `SidebarToggle` | 독립적인 접기 상태와 공유 엣지 컨트롤을 갖춘 중첩 내비게이션 |
| `Sidenav` / `MobileSidenav` | 데스크톱 / 모바일 사이드바 (`DashboardLayout`이 렌더링) |
| `AuthCenteredLayout` | 카드 중앙 정렬 인증 셸 (로그인 / 회원가입 / 비밀번호 재설정) |
| `AuthSplitLayout` | 화면 분할형 인증 셸 (일러스트레이션 + 폼) |
| `AuthSimpleLayout` | 최소 구성 인증/오류/점검 셸 |
| `LayoutProvider` | 레이아웃 설정 및 내비게이션 상태를 보관하는 컨텍스트 프로바이더 |
| `LayoutSection` / `MainSection` | 커스텀 셸을 위한 구조적 프리미티브 |
| `HeaderSection` / `HeaderToolbar` | 슬롯 기반 고정(sticky) 헤더 |
| `UserMenu` | 헤더 `rightArea`용 아바타 트리거 계정 드롭다운 |

단일 `<AuthLayout>` 컴포넌트는 **없으며**(`AuthLayoutProps` / `AuthLayoutVariant`
*타입*만 존재합니다), `<CoreLayout>` 역시 **없습니다**. 최소 구성 셸은
`LayoutSection` + `HeaderSection`으로 조합하거나 `AuthSimpleLayout`을 사용하시면 됩니다.

## `<PanelLayout>`을 활용한 보조 내비게이션 {#secondary-navigation-with-panellayout}

애플리케이션의 단일 `DashboardLayout`을 사용하고, 그 안에 코퍼스 콘텐츠,
문서 내비게이션, 그래프 인덱스 또는 관리 도구용으로 `PanelLayout`을 배치합니다.
각 패널은 독립적으로 접을 수 있습니다. 패널이 접히거나 모바일 드로어가 열려도
메인 에디터는 마운트된 상태를 유지합니다. 동일한 컴포넌트와 그 상태를 유지하면서
컴팩트한 내비게이션을 제공하려면 패널을 함수 형태로 렌더링하세요.
일반 React 노드는 접혔을 때 숨겨지지만 마운트된 상태는 유지됩니다. 모바일 드로어는
열고 닫는 사이에도 본문(body)을 유지합니다.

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

`PanelLayout`은 라우터를 필요로 하지 않습니다. `navigationKey`는 호스트가 선택을
변경한 뒤 모바일 드로어를 닫는 역할을 하며, 라우트 기반 애플리케이션에서는
`useLocation().key`를 전달할 수 있습니다. 이는 데스크톱 기본 설정을 초기화하지
않습니다. 애플리케이션 사이드바와 각 종류의 중첩 패널에는 서로 다른 `persistKey`
값을 사용하세요. 기본 데스크톱 중단점(breakpoint)은 `md`, 확장 시 너비는 264 px,
고정(sticky) 오프셋은 88 px입니다. 컴팩트 레일의 너비는 64 px입니다. 높이는 두
모드에서 동일하며, 기본값은 `calc(100dvh - (offset + 24px))`입니다. 그래프와 같은
임베디드 영역에서는 `height`를 재정의하고, 필요에 따라 `collapsedWidth`,
`layoutQuery`, `width`, `offset`, `sx`를 재정의하세요. `DocSidebar`는 `compact`,
전체 툴팁/접근성 레이블, 활성 대상 식별 및 선택적 항목 `shortLabel` 값을 지원합니다.
입력 상태를 유지해야 할 때는 보조 검색 컨트롤을 언마운트하지 말고 숨기세요.
대시보드와 중첩 패널은 `SidebarToggle`과 테마가 적용된 `Scrollbar`를 공유하며,
스크롤바 스타일링은 Prism의 CSS 베이스라인을 통해 중첩 오버플로 영역에도 적용됩니다.
정밀 포인터(fine pointer) 환경에서는 레이아웃 변경 없이 영역 내부에 호버하거나
키보드 포커스가 이동할 때 스크롤바 썸(thumb)이 나타납니다. 터치 입력에서는 기본
컨트롤이 계속 표시되며, 강제 색상(forced-colors) 모드에서는 기본 색상과 크기를 유지합니다.

네이티브 MUI 컨트롤과 스토리지 실패 폴백을 포함한 공유 Prism 설정 스토어를
사용합니다. 모바일 중단점을 넘나들 때 패널 본문이 다시 마운트될 수 있으므로,
지속되어야 하는 초안(draft)과 검색 상태는 소유하는 기능 측으로 끌어올리세요.

`DashboardLayout.labels`는 내비게이션 열기/닫기, 접기/펼치기, 메인 랜드마크 및
건너뛰기 링크(skip link)를 현지화합니다. `slotProps.main.id`와 `className`은
애플리케이션의 포커스 및 프래그먼트 내비게이션과 통합됩니다. 모바일 드로어는 실제
라우터 내비게이션이 발생할 때 닫히며, 접힌 대상 항목들은 접근 가능한 이름과
`aria-current` 값을 유지합니다. 전체 애플리케이션을 경계가 지정된 마케팅 컨테이너
안에 배치하기보다는, 공개 웹사이트와 워크스페이스는 별도의 셸로 렌더링해야 합니다.

## `<DashboardLayout>` {#dashboardlayout}

관리자 / 운영자 콘솔 셸입니다. 자식을 [`LayoutProvider`](#layoutprovider)로
감싸고 `initialConfig.navigationMenuType`(기본값은 `'sidenav'`)에 따라
sidenav, topnav 또는 둘 다와 헤더를 렌더링합니다.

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

### 영역 제한 워크스페이스 {#bounded-workspaces}

터미널, 에디터 및 인프라 콘솔의 경우 `contentMode="workspace"`를 설정하세요. 이 셸은 `100dvh`를 사용하고 헤더와 푸터를 사용 가능한 높이 안에 유지하며, 메인 영역에 `minHeight: 0`과 숨겨진 오버플로를 부여합니다. 자식 요소는 `minHeight: 0`과 `minWidth: 0`을 포함한 flex 크기 조정을 사용해야 하며, 스크롤은 해당 스크롤을 소유하는 패널에 두어야 합니다. 동일한 셸 내부에서 일반 페이지를 스크롤하려면 `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`를 사용하세요. 기본 `document` 모드는 다른 애플리케이션을 위해 일반 페이지 스크롤을 유지합니다.

### 속성(Props) {#props}

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | 페이지 콘텐츠 (사용자의 `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | 문서 흐름(document flow), 또는 각 패널이 스크롤을 소유하는 뷰포트 제한 셸 |
| `navData` | `LayoutNavData` | — | 내비게이션 트리 — `LayoutNavSection[]` (아래 참조) |
| `headerSlots` | `HeaderSlots` | — | 슬롯별 헤더 콘텐츠 (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | sidenav(및 모바일 헤더 왼쪽 슬롯)에 표시되는 로고 |
| `footer` | `ReactNode` | — | 메인 열 하단에 렌더링됨 |
| `sidenavFooter` | `ReactNode` | — | sidenav 내부에 고정되는 푸터 콘텐츠 |
| `layoutQuery` | `Breakpoint` | `'lg'` | 데스크톱 sidenav가 표시되고 모바일 드로어/메뉴 버튼이 숨겨지는 기준 중단점(이상) |
| `initialConfig` | `Partial<LayoutConfig>` | — | 초기 레이아웃 설정 (내비게이션 유형, sidenav 변형, 내비게이션 색상 등) |
| `persistKey` | `string` | — | 설정 시 sidenav 접힘 상태가 이 키로 `localStorage`에 저장됩니다. 레이아웃마다 고유한 키를 사용하세요 (예: `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header`는 `HeaderSection`으로 전달되며, `main`은 `{ sx, disablePadding, maxWidth }`를 받습니다 |

`brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` prop은 **없습니다**. 헤더는
`headerSlots`로 구성하고, 로고는 `logo`로 전달하며, 내비게이션은 `navData`를 사용합니다.
내비게이션 항목의 표시 여부는 항목별로 `allowedRoles` /
`allowedPermissions`로 표현합니다([`LayoutNavItem`](#layoutnavitem) 참조).

:::note{title="모바일 메뉴 버튼은 자동으로 추가됩니다"}
sidenav가 활성화되어 있으면 `DashboardLayout`이 `layoutQuery` 미만 뷰포트에서
헤더의 `leftArea`에 햄버거 `<IconButton>`을 자동으로 삽입합니다(모바일 드로어를
토글합니다). 직접 버튼을 추가할 필요가 없으며, `headerSlots.leftArea`에
전달한 모든 요소는 그 **뒤에** 렌더링됩니다.
:::

### `LayoutNavData` {#layoutnavdata}

내비게이션은 **섹션**의 목록이며, 각 섹션에는 선택적 소제목(subheader)과
항목 목록이 포함됩니다:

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

사이드바와 상단 내비게이션은 현재 경로명(pathname)에 해당하는 섹션을 강조 표시합니다. Prism 0.4.15부터는 내부 링크에 필터나 프래그먼트가 포함되어 있어도 해당 섹션을 활성 상태로 표시할 수 있습니다. 예를 들어 `/projects/reports/apps?stack=dev`로의 링크는 `/projects/reports/apps/dev/api`에서도 강조 표시된 상태를 유지합니다.

- **정확 일치(Exact match)** — 쿼리, 프래그먼트 및 후행 슬래시를 제거한 뒤 경로 세그먼트를 비교합니다.
- **`deepMatch`** — 기본적으로 하위 경로도 함께 일치시킵니다. 하위 섹션을 열었을 때 강조 표시가 해당 위치로 이동하도록 하려면 워크스페이스 개요 항목에서 `deepMatch: false`를 사용하세요.
- **`selectionPrefix`** — 대체 URL에 대한 리터럴 접두사를 추가합니다. `/communities` 항목에서 `selectionPrefix: '/c/'`를 사용하면 `/c/opensource`에서도 활성 상태를 유지합니다. 끝의 슬래시가 이 접두사를 `/calendar`와 구분해 줍니다.

`children`이 있는 항목은 인라인으로 확장 가능한 그룹으로 렌더링되며,
하위 항목 중 하나가 활성화되면 상위 항목도 계속 강조 표시됩니다.

### 동작 방식 {#behaviour}

- **내비게이션 유형** — `initialConfig.navigationMenuType`은
  `'sidenav'`(기본값), `'topnav'`, 또는 `'combo'`(둘 다) 중 하나를 선택합니다.
  Sidenav와 combo는 `Sidenav` + `MobileSidenav`를 렌더링하고, topnav와 combo는
  `Topnav` 바를 렌더링합니다.
- **Sidenav 변형** — `initialConfig.sidenavVariant`는 `'default'`,
  `'mini'`, 또는 `'stacked'`이며, 너비는 `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`)에서 가져옵니다.
- **반응형** — `layoutQuery` 이상에서는 데스크톱 `Sidenav`가 표시되고
  메인 콘텐츠는 드로어 너비만큼 오프셋됩니다. 그 미만에서는 사이드바가
  삽입된 헤더 메뉴 버튼으로 토글되는 `MobileSidenav` 드로어로 전환됩니다.
  `MobileSidenav`는 `useTheme()`을 통해 중단점을 해석하므로(커스텀 테마와 기본 MUI
  테마 모두 지원), 뷰포트가 `layoutQuery` 이상으로 넓어지거나 라우트가 변경되면
  열려 있던 드로어를 즉시(`transitionDuration: 0`, 모달 포커스 트랩 및 본문 스크롤
  잠금 해제) 닫습니다.
- **접힘 상태 유지** — 접기/펼치기 전환 시 `persistKey` 아래의 설정 스토어에
  저장되며(마운트 시 복원됨), `persistKey`가 없으면 접힘 상태는 메모리에만 유지됩니다.
- **접근성** — `#main-content`로 이동하는 `SkipLink`,
  `role="main"` 랜드마크, 그리고 헤더 / 내비게이션용 ARIA 레이블을 렌더링합니다.

### `DashboardContent` {#dashboardcontent}

대시보드 `<main>` 내부에 렌더링되는 콘텐츠를 위한 선택적 패딩 래퍼입니다
(`slotProps.main`을 전달하지 않을 때 유용합니다):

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

밀도(density)는 레이아웃 prop이 아니라 Prism 설정 스토어의 설정 항목이며,
`useSettingsStore`로 읽고 쓸 수 있습니다:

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

`ComponentDensity`는 `'compact' | 'standard' | 'comfortable'`입니다. 테이블,
목록 및 폼은 테마 간격(spacing) 토큰을 통해 이에 반응합니다.

## 인증 레이아웃 {#auth-layouts}

인증 셸은 세 가지가 있습니다. 모두 도움말 링크 헤더 패턴을 공유하지만 폼을 감싸는 방식이 다릅니다. 세 가지 모두 `LayoutProvider`가 필요하지 않습니다.

### `<AuthCenteredLayout>` {#authcenteredlayout}

은은한 그라데이션 배경 위에 카드가 중앙 배치된 폼으로, 로그인 / 회원가입 / 재설정 / 인증 화면의 기본 레이아웃입니다.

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

보조 컴포넌트: `AuthCenteredContent` — 직접 중앙 배치 셸을 구성할 때 사용할 수 있는 독립형 카드 래퍼(`children`, `maxWidth = 420`, `sx`)입니다.

### `<AuthSplitLayout>` {#authsplitlayout}

분할 화면 레이아웃으로, 왼쪽에는 브랜드 일러스트 영역(`md` 미만에서는 숨김)이, 오른쪽에는 폼이 배치됩니다. 헤더에 기본 도움말 링크가 포함되어 있습니다.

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

일러스트 영역은 `md` 중단점 미만에서 숨겨지며, 이때 폼이 전체 너비를 차지합니다. 보조 컴포넌트인 `AuthSplitIllustration`(`title` / `subtitle` / `illustration` / `sx`)과 `AuthSplitContent`(`children` / `maxWidth` / `sx`)를 사용하면 커스텀 분할 레이아웃을 직접 조립할 수 있습니다.

### `<AuthSimpleLayout>` {#authsimplelayout}

도움말 링크 헤더만 있는 최소한의 셸로, 오류 페이지(404 / 500), 점검 페이지 또는 간결한 인증 폼에 적합합니다.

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

`compact`를 설정하면 콘텐츠가 `448px` 열의 중앙에 배치되며, 그렇지 않으면 `<Container maxWidth={maxWidth}>`를 채웁니다. 보조 컴포넌트: 컴팩트 래퍼만 단독으로 사용할 수 있는 `SimpleCompactContent`(`children` / `sx`)입니다.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout`은 내부적으로 `LayoutProvider`를 자동으로 마운트합니다. 프리미티브로 커스텀 대시보드 스타일의 셸을 직접 구축하면서 레이아웃 설정과 내비게이션 상태에 접근해야 할 때만 직접 사용하세요.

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
| `useLayoutContext()` | 전체 컨텍스트: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. `LayoutProvider` 외부에서 호출하면 예외가 발생합니다. |
| `useLayoutConfig()` | 현재 `LayoutConfig`만 반환합니다. |
| `useSidenavVisible()` | `'sidenav'` / `'combo'`일 때 `true`를 반환합니다. |
| `useTopnavVisible()` | `'topnav'` / `'combo'`일 때 `true`를 반환합니다. |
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

## 코어 프리미티브 (커스텀 셸) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="ko" />

사전 구축된 셸 중 적합한 것이 없다면 코어 프리미티브를 조합해 직접 만들 수 있습니다. 별도의 `<CoreLayout>`은 없으며, `LayoutSection`이 루트 컨테이너, `HeaderSection`이 슬롯 기반 헤더, `MainSection`이 패딩이 적용된 `<main>` 역할을 합니다.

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

| Prop | 타입 | 비고 |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | 상단에 렌더링됩니다 |
| `sidebarSection` | `ReactNode` | 지정 시 flex 기반 사이드바+메인 행을 렌더링합니다 |
| `footerSection` | `ReactNode` | 메인 열 하단에 렌더링됩니다 |
| `children` | `ReactNode` | 메인 콘텐츠 |
| `cssVars` | `Record<string, string \| number>` | 레이아웃 CSS 변수를 재정의합니다 |
| `sx` | `SxProps<Theme>` | — |

`MainSection`은 `children`과 `sx`만 받습니다(패딩이 적용된 `<main>` flex 열).

### `HeaderSection` {#headersection}

스크롤 블러/엘리베이션 효과가 적용된 sticky 슬롯 기반 `AppBar`입니다. 대시보드 및 분할/단순 인증 레이아웃에서 내부적으로 사용되며, 단독으로도 사용할 수 있습니다.

| Prop | 타입 | 기본값 | 비고 |
| ---- | ---- | ------ | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | 슬롯별 `SxProps` + `container` | — | 각 슬롯에 스타일을 적용합니다 |
| `disableSticky` | `boolean` | `false` | `position="static"`을 사용합니다 |
| `disableOffset` | `boolean` | `false` | 스크롤 블러 배경 레이어를 비활성화합니다 |
| `disableElevation` | `boolean` | `false` | 스크롤 그림자를 비활성화합니다 |
| `containerized` | `boolean` | `false` | 툴바를 최대 너비 `Container`로 감쌉니다 |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | `containerized`가 `true`일 때의 `Container` 너비 |
| `sx` | `SxProps<Theme>` | — | — |

보조 컴포넌트 `HeaderToolbar`(`children` / `sx`)는 `AppBar` 래퍼가 없는 순수 툴바입니다.

### `UserMenu` {#usermenu}

헤더의 `rightArea`에 맞게 설계된 아바타 트리거 기반 계정 드롭다운입니다.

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

## 하나의 앱에서 레이아웃 조합하기 {#mixing-layouts-in-one-app}

레이아웃은 단순한 라우트 요소 래퍼이므로 react-router 7이 나머지를 처리합니다:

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

(`ConsoleShell`은 이 페이지 상단에 나온 `DashboardLayout` 래퍼이며, 일치하는 자식 라우트를 위해 `<Outlet />`을 렌더링합니다.)

## 관련 문서 {#see-also}

- [블록](./blocks.md) — 레이아웃 내부에 자주 배치되는 복합 컴포넌트
- [컴포넌트 카탈로그](./components.md) — 커스텀 레이아웃에서 사용되는 컴포넌트
- [테마](./theme.md) — 밀도 / 간격 토큰
