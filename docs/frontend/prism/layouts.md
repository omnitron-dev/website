---
id: "frontend/prism/layouts"
slug: "/docs/frontend/prism/layouts"
sidebar_position: 4
title: Layouts
description: DashboardLayout + the three auth layouts + the core layout primitives.
---

# Layouts

Layouts are page-shell components — they own the chrome (sidebar,
header, footer) and slot in your route content (typically a
react-router `<Outlet />`).

Everything lives under a **single** subpath, `@omnitron-dev/prism/layouts`.
There are **no** `/layouts/dashboard`, `/layouts/auth`, or
`/layouts/core` deep imports — the package `exports` map only declares
`./layouts`, so deep imports will not resolve.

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

| Export | What it is |
| ------ | ---------- |
| `DashboardLayout` | Full app shell — sidenav / topnav / combo + header + content |
| `DashboardContent` | Padded content wrapper for use inside the dashboard `<main>` |
| `PanelLayout` / `SidebarToggle` | Nested navigation with independent collapse state and a shared edge control |
| `Sidenav` / `MobileSidenav` | The desktop / mobile sidebar (rendered by `DashboardLayout`) |
| `AuthCenteredLayout` | Card-centered auth shell (sign-in / sign-up / reset) |
| `AuthSplitLayout` | Split-screen auth shell (illustration + form) |
| `AuthSimpleLayout` | Minimal auth/error/maintenance shell |
| `LayoutProvider` | Context provider holding layout config + nav state |
| `LayoutSection` / `MainSection` | Structural primitives for custom shells |
| `HeaderSection` / `HeaderToolbar` | Slot-based sticky header |
| `UserMenu` | Avatar-trigger account dropdown for the header `rightArea` |
| `LayoutGlobalStyles` | Global layout CSS variable helper (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` is an internal component rendered by `DashboardLayout` for `'topnav'`
and `'combo'` modes and is not exported from `@omnitron-dev/prism/layouts`.)

There is **no** single `<AuthLayout>` component (only an
`AuthLayoutProps` / `AuthLayoutVariant` _type_), and there is **no**
`<CoreLayout>` — the minimal shell is composed from `LayoutSection` +
`HeaderSection`, or you reach for `AuthSimpleLayout`.

## Secondary navigation with `<PanelLayout>` {#secondary-navigation-with-panellayout}

Use one application `DashboardLayout` and place `PanelLayout` inside it for
corpus contents, document navigation, graph indexes or administration tools.
Each panel can collapse independently. The main editor remains mounted when a
panel collapses or its mobile drawer opens. Render the panel as a function to
provide compact navigation while retaining the same component and its state.
A plain React node remains mounted but hidden when collapsed. Mobile drawers
retain their body between openings.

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

`PanelLayout` does not require a router. `navigationKey` closes the mobile
drawer after the host changes selection; route-based applications can pass
`useLocation().key`. It does not reset the desktop preference. Use distinct
`persistKey` values for the application sidebar and each kind of nested panel.

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (required) | Secondary navigation content |
| `title` | `string` | — (required) | Panel header and mobile drawer title |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (required) | Accessible control labels |
| `children` | `ReactNode` | — (required) | Main workspace content |
| `defaultCollapsed` | `boolean` | `false` | Initial collapsed state on desktop |
| `persistKey` | `string` | — | Optional settings-store persistence key |
| `navigationKey` | `string` | — | Closes the mobile drawer when changed |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Expanded and compact rail widths (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Override for embedded surfaces such as a graph |
| `layoutQuery` | `Breakpoint` | `'md'` | Desktop breakpoint for persistent rail vs mobile drawer |
| `offset` | `number` | `88` | Sticky top offset (px) |
| `sx` | `SxProps<Theme>` | — | Styles for the outer container |

`DocSidebar` supports `compact`, full tooltip/accessibility
labels, active destination identity and optional item `shortLabel` values.
Hide auxiliary search controls instead of unmounting them when retaining their
input state matters. The dashboard and nested panels share `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) and
the themed `Scrollbar`; scrollbar styling also applies to nested overflow
regions through Prism's CSS baseline. On a fine pointer, thumbs reveal on hover
or keyboard focus inside the region without changing layout. Touch input keeps
the native controls visible; forced-colors mode keeps native colors and dimensions.

It uses native MUI controls and the shared Prism settings store, including its
storage-failure fallback. The panel body may remount when crossing the mobile
breakpoint; lift durable drafts and search state into the owning feature.

`DashboardLayout.labels` localizes opening/closing navigation, collapse/expand,
main landmark and skip link. `slotProps.main.id` and `className` integrate with
the application's focus and fragment navigation. Its mobile drawer closes on
actual router navigation; collapsed destinations retain accessible names and
`aria-current` values. A public website and a workspace should render separate
shells, rather than placing the full application inside a bounded marketing
container.

## `<DashboardLayout>` {#dashboardlayout}

Admin / operator console shell. It wraps its children in a
[`LayoutProvider`](#layoutprovider) and renders a header plus a
sidenav, a topnav, or both — driven by `initialConfig.navigationMenuType`
(`'sidenav'` by default).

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

### Bounded workspaces {#bounded-workspaces}

For terminals, editors and infrastructure consoles, set `contentMode="workspace"`. The shell uses `100dvh`, keeps its header and footer in the available height, and gives the main region `minHeight: 0` and hidden overflow. Children should use flex sizing with `minHeight: 0` and `minWidth: 0`; put scrolling on the panel that owns it. To scroll ordinary pages inside the same shell, use `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Default `document` mode retains normal page scrolling for other applications.

### Props {#props}

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Page content (your `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Document flow, or a viewport-bounded shell whose panels own scrolling |
| `navData` | `LayoutNavData` | — | Navigation tree — `LayoutNavSection[]` (see below) |
| `headerSlots` | `HeaderSlots` | — | Header content per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo shown in the desktop sidenav and inside the mobile drawer header (pass `headerSlots.leftArea` to display a logo in the top header bar) |
| `compactLogo` | `ReactNode` | — | Compact logo shown in collapsed / mini navigation rails |
| `labels` | `Partial<DashboardLabels>` | — | Localized accessible labels for shell navigation controls |
| `footer` | `ReactNode` | — | Rendered at the bottom of the main column |
| `sidenavFooter` | `ReactNode` | — | Footer content pinned inside the sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint at/above which the desktop sidenav shows and the mobile drawer/menu-button hides |
| `initialConfig` | `Partial<LayoutConfig>` | — | Initial layout config (nav type, sidenav variant, nav color, …) |
| `persistKey` | `string` | — | When set, sidenav collapsed state persists to `localStorage` under this key. Use a unique key per layout (e.g. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` forwards to `HeaderSection`; `main` accepts `{ id, className, sx, disablePadding, maxWidth }` |

There is **no** `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles` prop. The header is composed via
`headerSlots`, the logo goes through `logo`, and navigation uses `navData`.
Pre-filter `navData` for role/permission visibility before passing it to
`DashboardLayout` (default `Sidenav` / `Topnav` items do not evaluate
`allowedRoles` or `allowedPermissions` automatically; see
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobile menu button is automatic"}
When a sidenav is active, `DashboardLayout` injects a hamburger
`<IconButton>` into the header `leftArea` below `layoutQuery` (it
toggles the mobile drawer). You don't need to add one yourself —
anything you pass in `headerSlots.leftArea` renders **after** it.
:::

### `LayoutNavData` {#layoutnavdata}

Navigation is a list of **sections**, each with an optional subheader
and a list of items:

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

The sidebar and top navigation highlight the section for the current pathname. From Prism 0.4.15, an internal link can carry a filter or fragment and still mark its section active. For example, a link to `/projects/reports/apps?stack=dev` stays highlighted on `/projects/reports/apps/dev/api`.

- **Exact match** compares the path segments after removing the query, fragment and trailing slash.
- **`deepMatch`** also matches child paths by default. Use `deepMatch: false` on a workspace overview so that opening a child section moves the highlight there.
- **`selectionPrefix`** adds a literal prefix for an alternate URL. An entry at `/communities` can use `selectionPrefix: '/c/'` to stay active on `/c/opensource`. The final slash distinguishes this prefix from `/calendar`.
- **`current`** (`'page' | 'location' | false`) lets router-resolved selection override built-in path matching (and set `aria-current`) consistently across `Sidenav`, `MobileSidenav` and `Topnav`.
- **`LayoutNavSection.collapsible: true`** folds inactive multi-item sections that declare a `subheader` in `Sidenav` and `MobileSidenav` (sharing open state in `LayoutContext`); the active section, single-item sections and the compact icon-only rail stay expanded.

`children`, `allowedRoles`, `allowedPermissions`, `badge`, and `external` are
type-level metadata fields on `LayoutNavItem` in `v0.4.49`: the built-in
`Sidenav`, `MobileSidenav`, and `Topnav` item renderers render flat items and
do **not** expand `children`, evaluate `allowedRoles`/`allowedPermissions`, or
render `badge`/`external` attributes automatically. Pre-filter `navData` by
the user's roles/permissions before passing it to `DashboardLayout`, or build a
custom `Sidenav` with `renderNavItem` and `useNavActive(pathname).isNestedActive`
when you need nested expandable groups.

### Behaviour {#behaviour}

- **Navigation type** — `initialConfig.navigationMenuType` selects
  `'sidenav'` (default), `'topnav'`, or `'combo'` (both). Sidenav and
  combo render `Sidenav` + `MobileSidenav`; topnav and combo render the
  `Topnav` bar.
- **Sidenav variants** — `initialConfig.sidenavVariant` is `'default'`,
  `'mini'`, or `'stacked'`; widths come from `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). In `v0.4.49`, `'stacked'` adjusts drawer width only
  (it does not render a two-column secondary rail).
- **Responsive** — at/above `layoutQuery` the desktop `Sidenav` shows
  and the main content is offset by the drawer width; below it, the
  sidebar becomes a `MobileSidenav` drawer toggled by the injected
  header menu button. `MobileSidenav` resolves breakpoints through
  `useTheme()` (working with either a custom theme or the default MUI
  theme), closes with `transitionDuration: 0` (immediately releasing its
  modal focus trap and body scroll lock) when the viewport widens to
  `layoutQuery` or `prefers-reduced-motion` is active, and closes normally
  on mobile route changes.
- **Collapse persistence** — toggling collapse persists to the settings
  store under `persistKey` (and is restored on mount). Without
  `persistKey`, collapse is in-memory only.
- **Accessibility** — renders a `SkipLink` to `#main-content`, a
  `role="main"` landmark, and ARIA labels for the header / nav.

### `DashboardContent` {#dashboardcontent}

Optional padded wrapper for content rendered inside the dashboard
`<main>` (handy when you don't pass `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Type | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Layout density {#layout-density}

Density is a setting on Prism's settings store, not a layout prop —
read/write it with `useSettingsStore`:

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

`ComponentDensity` is `'compact' | 'standard' | 'comfortable'`. Tables,
lists, and forms respond to it via theme spacing tokens.

## Auth layouts {#auth-layouts}

There are three auth shells. `AuthSplitLayout` and `AuthSimpleLayout` share a
help-link header (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), whereas
`AuthCenteredLayout` renders only an optional corner logo and a centered card.
None of them require a `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Card-centered form on a subtle gradient — the default for sign-in /
sign-up / reset / verify.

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

| Prop | Type | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Companion: `AuthCenteredContent` — a standalone card wrapper
(`children`, `maxWidth = 420`, `sx`) for composing your own centered shell.

### `<AuthSplitLayout>` {#authsplitlayout}

Split-screen: branded illustration pane on the left (hidden below `md`),
form on the right. Includes a built-in help link in the header.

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

| Prop | Type | Default |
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

The illustration pane is hidden below the `md` breakpoint; the form
then takes the full width. Companions `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) and `AuthSplitContent`
(`children` / `maxWidth` / `sx`) let you assemble a custom split.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimal shell with just a help-link header — for error pages (404 /
500), maintenance pages, or compact auth forms.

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

| Prop | Type | Default |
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

With `compact`, content is centered in a `448px` column; otherwise it
fills a `<Container maxWidth={maxWidth}>`. Companion:
`SimpleCompactContent` (`children` / `sx`) for the compact wrapper alone.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` mounts a `LayoutProvider` for you. Use it directly
only when you build a custom dashboard-style shell from the primitives
and need access to layout config + nav state.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Type | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` holds: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth`, and `compactLayout`.

### Hooks {#hooks}

| Hook | Returns |
| ---- | ------- |
| `useLayoutContext()` | Full context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Throws outside a `LayoutProvider`. |
| `useLayoutConfig()` | Just the current `LayoutConfig`. |
| `useSidenavVisible()` | `true` for `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` for `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` for a given pathname (pass `useLocation().pathname` from your router). |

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

## Core primitives (custom shells) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" />

When none of the pre-built shells fit, compose your own from the core
primitives. There is no `<CoreLayout>` — `LayoutSection` is the root
container (it already renders `<Box component="main">` for its `children`),
and `HeaderSection` is the slotted header. `MainSection` also renders a padded
`<Box component="main">`, so use it as an alternative standalone `<main>`
landmark outside `LayoutSection` rather than nesting `<MainSection>` inside
`<LayoutSection>` (which would create nested `<main>` landmarks).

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

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Rendered at the top |
| `sidebarSection` | `ReactNode` | Renders a flex sidebar+main row when present |
| `footerSection` | `ReactNode` | Rendered at the bottom of the main column |
| `children` | `ReactNode` | Main content |
| `cssVars` | `Record<string, string \| number>` | Override layout CSS variables |
| `sx` | `SxProps<Theme>` | — |

`MainSection` takes just `children` + `sx` (padded `<main>` flex column).

### `HeaderSection` {#headersection}

A sticky, slot-based `AppBar` with a scroll blur/elevation effect. Used
internally by the dashboard and split/simple auth layouts; usable
standalone.

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | per-slot `SxProps` + `container` + `toolbar` | — | Style each slot, the container, or the toolbar |
| `disableSticky` | `boolean` | `false` | Use `position="static"` |
| `disableOffset` | `boolean` | `false` | Disable the scroll-blur background layer |
| `disableElevation` | `boolean` | `false` | Disable the scroll shadow |
| `containerized` | `boolean` | `false` | Wrap the toolbar in a max-width `Container` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Container width when `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Companion `HeaderToolbar` (`children` / `sx`) is the bare toolbar
without the `AppBar` wrapper.

### `UserMenu` {#usermenu}

Avatar-trigger account dropdown, designed for the header `rightArea`.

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

| Prop | Type | Default |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (required) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Each `UserMenuItem` is `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Mixing layouts in one app {#mixing-layouts-in-one-app}

Layouts are just route-element wrappers — react-router 7 handles the rest.
When using `AuthGuard` and `GuestGuard` from `@omnitron-dev/prism/auth` (or
`@omnitron-dev/prism/blocks`), pass your `useAuth` hook; if you import the
context-wired guards from `@omnitron-dev/netron-react/auth` instead, `useAuth`
is read from `<AuthProvider>` automatically:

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

(`ConsoleShell` is the `DashboardLayout` wrapper shown at the top of
this page; it renders `<Outlet />` for the matched child routes.)

## See also {#see-also}

- [Blocks](./blocks.md) — composites that often sit inside layouts
- [Components catalog](./components.md) — components used in custom layouts
- [Theme](./theme.md) — density / spacing tokens
