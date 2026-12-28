---
sidebar_position: 4
id: "de/frontend/prism/layouts"
slug: "/de/docs/frontend/prism/layouts"
title: "Seitenlayouts"
description: "DashboardLayout + die drei Auth-Layouts + die zentralen Layout-Primitive."
locale: "de"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Seitenlayouts {#layouts}

Layouts sind Page-Shell-Komponenten — sie verwalten den Rahmen (Sidebar,
Header, Footer) und binden Ihren Routen-Inhalt ein (typischerweise ein
react-router `<Outlet />`).

Alles befindet sich unter einem **einzigen** Subpath, `@omnitron-dev/prism/layouts`.
Es gibt **keine** Deep-Imports wie `/layouts/dashboard`, `/layouts/auth` oder
`/layouts/core` — die `exports`-Map des Pakets deklariert ausschließlich
`./layouts`, sodass Deep-Imports nicht aufgelöst werden.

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

| Export | Beschreibung |
| ------ | ------------ |
| `DashboardLayout` | Vollständige App-Shell — Sidenav / Topnav / Combo + Header + Inhalt |
| `DashboardContent` | Inhalts-Wrapper mit Innenabstand zur Verwendung im Dashboard-`<main>` |
| `PanelLayout` / `SidebarToggle` | Verschachtelte Navigation mit unabhängigem Einklappzustand und gemeinsamem Rand-Steuerelement |
| `Sidenav` / `MobileSidenav` | Die Desktop-/Mobile-Sidebar (gerendert von `DashboardLayout`) |
| `AuthCenteredLayout` | Zentrierte Karten-Auth-Shell (Anmeldung / Registrierung / Zurücksetzen) |
| `AuthSplitLayout` | Geteilte Auth-Shell (Illustration + Formular) |
| `AuthSimpleLayout` | Minimale Auth-/Fehler-/Wartungs-Shell |
| `LayoutProvider` | Context-Provider für Layout-Konfiguration + Navigationszustand |
| `LayoutSection` / `MainSection` | Strukturelle Primitive für benutzerdefinierte Shells |
| `HeaderSection` / `HeaderToolbar` | Slot-basierter Sticky-Header |
| `UserMenu` | Konto-Dropdown mit Avatar-Trigger für `rightArea` im Header |

Es gibt **keine** einzelne `<AuthLayout>`-Komponente (nur die Typen
`AuthLayoutProps` / `AuthLayoutVariant`) und **kein**
`<CoreLayout>` — die minimale Shell wird aus `LayoutSection` +
`HeaderSection` zusammengesetzt, oder Sie greifen auf `AuthSimpleLayout` zurück.

## Sekundäre Navigation mit `<PanelLayout>` {#secondary-navigation-with-panellayout}

Verwenden Sie ein einziges `DashboardLayout` für die Anwendung und platzieren Sie `PanelLayout` darin für
Korpusinhalte, Dokumentnavigation, Graph-Indizes oder Administrationswerkzeuge.
Jedes Panel lässt sich unabhängig einklappen. Der Haupteditor bleibt gemountet, wenn ein
Panel eingeklappt oder sein mobiler Drawer geöffnet wird. Rendern Sie das Panel als Funktion, um
eine kompakte Navigation bereitzustellen und dabei dieselbe Komponente samt Zustand beizubehalten.
Ein einfacher React-Node bleibt im eingeklappten Zustand gemountet, ist jedoch ausgeblendet. Mobile Drawer
behalten ihren Inhalt zwischen den Öffnungen bei.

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

`PanelLayout` benötigt keinen Router. `navigationKey` schließt den mobilen
Drawer, nachdem der Host die Auswahl ändert; routenbasierte Anwendungen können
`useLocation().key` übergeben. Die Desktop-Einstellung wird dadurch nicht zurückgesetzt. Verwenden Sie eindeutige
`persistKey`-Werte für die Anwendungs-Sidebar und jede Art von verschachteltem Panel.
Der Standard-Desktop-Breakpoint ist `md`, die ausgeklappte Breite beträgt 264 px und der Sticky-Offset
88 px. Die kompakte Leiste (Rail) ist 64 px breit. Ihre Höhe ist in beiden Modi identisch:
standardmäßig `calc(100dvh - (offset + 24px))`. Überschreiben Sie `height` für eingebettete
Flächen wie einen Graphen sowie `collapsedWidth`, `layoutQuery`, `width`, `offset`
und `sx` nach Bedarf. `DocSidebar` unterstützt `compact`, vollständige Tooltip-/Barrierefreiheits-Labels,
die aktive Ziel-Identität und optionale `shortLabel`-Werte pro Element.
Blenden Sie zusätzliche Suchsteuerelemente aus, statt sie zu unmounten, wenn der Erhalt ihres
Eingabezustands wichtig ist. Dashboard und verschachtelte Panels teilen sich `SidebarToggle` und
die im Theme gestaltete `Scrollbar`; das Scrollbar-Styling gilt über die CSS-Baseline von Prism
auch für verschachtelte Overflow-Bereiche. Bei präzisen Zeigegeräten (Fine Pointer) erscheinen die Scrollbar-Thumbs bei Hover
oder Tastaturfokus innerhalb des Bereichs, ohne das Layout zu verändern. Bei Touch-Eingabe bleiben
die nativen Steuerelemente sichtbar; im Forced-Colors-Modus bleiben native Farben und Abmessungen erhalten.

Es verwendet native MUI-Steuerelemente und den gemeinsamen Prism-Settings-Store einschließlich seines
Fallbacks bei Speicherfehlern. Der Panel-Body kann beim Überschreiten des mobilen
Breakpoints neu gemountet werden; verlagern Sie dauerhafte Entwürfe und den Suchzustand in das übergeordnete Feature.

`DashboardLayout.labels` lokalisiert das Öffnen/Schließen der Navigation, das Ein-/Ausklappen,
die `main`-Landmark und den Skip-Link. `slotProps.main.id` und `className` integrieren sich in
die Fokus- und Fragment-Navigation der Anwendung. Der mobile Drawer schließt bei einer
tatsächlichen Router-Navigation; eingeklappte Ziele behalten barrierefreie Namen und
`aria-current`-Werte bei. Eine öffentliche Website und ein Workspace sollten getrennte
Shells rendern, statt die vollständige Anwendung in einen begrenzten Marketing-Container einzubetten.

## `<DashboardLayout>` {#dashboardlayout}

Admin- / Operator-Console-Shell. Sie umschließt ihre Children mit einem
[`LayoutProvider`](#layoutprovider) und rendert einen Header sowie eine
Sidenav, eine Topnav oder beides — gesteuert über `initialConfig.navigationMenuType`
(standardmäßig `'sidenav'`).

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

### Begrenzte Workspaces {#bounded-workspaces}

Setzen Sie für Terminals, Editoren und Infrastruktur-Konsolen `contentMode="workspace"`. Die Shell nutzt `100dvh`, hält Header und Footer innerhalb der verfügbaren Höhe und gibt dem Hauptbereich `minHeight: 0` sowie ausgeblendeten Overflow. Children sollten Flex-Sizing mit `minHeight: 0` und `minWidth: 0` verwenden; legen Sie das Scrolling auf das Panel, das dafür zuständig ist. Um reguläre Seiten innerhalb derselben Shell zu scrollen, verwenden Sie `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Der Standardmodus `document` behält für andere Anwendungen das normale Seiten-Scrolling bei.

### Props {#props}

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `children` | `ReactNode` | — | Seiteninhalt (Ihr `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Dokumentfluss oder eine auf den Viewport begrenzte Shell, deren Panels das Scrolling übernehmen |
| `navData` | `LayoutNavData` | — | Navigationsbaum — `LayoutNavSection[]` (siehe unten) |
| `headerSlots` | `HeaderSlots` | — | Header-Inhalt pro Slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo, das in der Sidenav (und als linker Slot im mobilen Header) angezeigt wird |
| `compactLogo` | `ReactNode` | — | Kompaktes Logo für eingeklappte / Mini-Navigationsleisten |
| `labels` | `Partial<DashboardLabels>` | — | Lokalisierte barrierefreie Labels für die Navigationssteuerelemente der Shell |
| `footer` | `ReactNode` | — | Wird am unteren Ende der Hauptspalte gerendert |
| `sidenavFooter` | `ReactNode` | — | Footer-Inhalt, der innerhalb der Sidenav fixiert ist |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint, ab dem die Desktop-Sidenav angezeigt und der mobile Drawer/Menü-Button ausgeblendet wird |
| `initialConfig` | `Partial<LayoutConfig>` | — | Initiale Layout-Konfiguration (Navigationstyp, Sidenav-Variante, Navigationsfarbe, …) |
| `persistKey` | `string` | — | Wenn gesetzt, wird der eingeklappte Zustand der Sidenav unter diesem Key in `localStorage` gespeichert. Verwenden Sie pro Layout einen eindeutigen Key (z. B. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` wird an `HeaderSection` weitergeleitet; `main` akzeptiert `{ id, className, sx, disablePadding, maxWidth }` |

Es gibt **keine** Props namens `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Der Header wird über
`headerSlots` zusammengesetzt; das Logo wird über `logo` übergeben; die Navigation nutzt `navData`; und
die Sichtbarkeit von Navigationspunkten wird pro Element über `allowedRoles` /
`allowedPermissions` festgelegt (siehe [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobiler Menü-Button wird automatisch eingefügt"}
Wenn eine Sidenav aktiv ist, fügt `DashboardLayout` unterhalb von `layoutQuery`
einen Hamburger-`<IconButton>` in `leftArea` des Headers ein (er
schaltet den mobilen Drawer um). Sie müssen keinen eigenen hinzufügen —
alles, was Sie in `headerSlots.leftArea` übergeben, wird **danach** gerendert.
:::

### `LayoutNavData` {#layoutnavdata}

Die Navigation ist eine Liste von **Abschnitten**, jeweils mit einem optionalen Untertitel (`subheader`)
und einer Liste von Elementen:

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

Sidebar und obere Navigation heben den Abschnitt für den aktuellen Pfadnamen (`pathname`) hervor. Ab Prism 0.4.15 kann ein interner Link einen Filter oder ein Fragment enthalten und seinen Abschnitt dennoch als aktiv markieren. Beispielsweise bleibt ein Link auf `/projects/reports/apps?stack=dev` unter `/projects/reports/apps/dev/api` hervorgehoben.

- **Exakter Abgleich** vergleicht die Pfadsegmente nach dem Entfernen von Query, Fragment und abschließendem Schrägstrich (`/`).
- **`deepMatch`** gleicht standardmäßig auch untergeordnete Pfade ab. Verwenden Sie `deepMatch: false` auf einer Workspace-Übersicht, sodass beim Öffnen eines Unterabschnitts die Hervorhebung dorthin wandert.
- **`selectionPrefix`** fügt ein literales Präfix für eine alternative URL hinzu. Ein Eintrag unter `/communities` kann `selectionPrefix: '/c/'` verwenden, um unter `/c/opensource` aktiv zu bleiben. Der abschließende Schrägstrich unterscheidet dieses Präfix von `/calendar`.

Elemente mit `children` werden als inline erweiterbare Gruppen gerendert; ein übergeordnetes Element
bleibt hervorgehoben, wenn eines seiner untergeordneten Elemente aktiv ist.

### Verhalten {#behaviour}

- **Navigationstyp** — `initialConfig.navigationMenuType` wählt
  `'sidenav'` (Standard), `'topnav'` oder `'combo'` (beides). Sidenav und
  Combo rendern `Sidenav` + `MobileSidenav`; Topnav und Combo rendern die
  `Topnav`-Leiste.
- **Sidenav-Varianten** — `initialConfig.sidenavVariant` ist `'default'`,
  `'mini'` oder `'stacked'`; die Breiten stammen aus `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`).
- **Responsiv** — ab `layoutQuery` wird die Desktop-`Sidenav` angezeigt
  und der Hauptinhalt um die Drawer-Breite versetzt; darunter wird die
  Sidebar zu einem `MobileSidenav`-Drawer, der über den eingefügten
  Header-Menü-Button umgeschaltet wird. `MobileSidenav` löst Breakpoints über
  `useTheme()` auf (funktioniert sowohl mit einem benutzerdefinierten Theme als auch mit dem Standard-MUI-Theme)
  und schließt jeden geöffneten Drawer sofort (`transitionDuration: 0`,
  wodurch die modale Focus-Trap und die Body-Scroll-Sperre aufgehoben werden), wenn der Viewport
  auf `layoutQuery` verbreitert wird oder sich die Route ändert.
- **Persistenz des Einklappzustands** — das Umschalten des Einklappzustands speichert diesen
  unter `persistKey` im Settings-Store (und stellt ihn beim Mounten wieder her). Ohne
  `persistKey` wird der Einklappzustand nur im Arbeitsspeicher gehalten.
- **Barrierefreiheit** — rendert einen `SkipLink` zu `#main-content`, eine
  `role="main"`-Landmark sowie ARIA-Labels für Header / Navigation.

### `DashboardContent` {#dashboardcontent}

Optionaler Wrapper mit Innenabstand für Inhalte, die innerhalb des Dashboard-`<main>`
gerendert werden (praktisch, wenn Sie `slotProps.main` nicht übergeben):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Layout-Dichte {#layout-density}

Die Dichte ist eine Einstellung im Settings-Store von Prism, kein Layout-Prop —
lesen und schreiben Sie sie mit `useSettingsStore`:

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

`ComponentDensity` ist `'compact' | 'standard' | 'comfortable'`. Tabellen,
Listen und Formulare reagieren über Theme-Spacing-Tokens darauf.

## Auth-Layouts {#auth-layouts}

Es gibt drei Auth-Shells. Sie teilen sich ein Header-Muster mit Hilfe-Link, unterscheiden sich jedoch darin, wie das Formular gerahmt wird. Keine von ihnen erfordert einen `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Auf einer Karte zentriertes Formular auf einem dezenten Farbverlauf — der Standard für Anmeldung / Registrierung / Passwort-Reset / Verifizierung.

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

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Begleitkomponente: `AuthCenteredContent` — ein eigenständiger Karten-Wrapper (`children`, `maxWidth = 420`, `sx`) zum Zusammenstellen Ihrer eigenen zentrierten Shell.

### `<AuthSplitLayout>` {#authsplitlayout}

Geteilter Bildschirm: gebrandeter Illustrationsbereich links (unterhalb von `md` ausgeblendet), Formular rechts. Enthält einen integrierten Hilfe-Link im Header.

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

| Prop | Typ | Standard |
| ---- | --- | -------- |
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

Der Illustrationsbereich wird unterhalb des Breakpoints `md` ausgeblendet; das Formular nimmt dann die volle Breite ein. Mit den Begleitkomponenten `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) und `AuthSplitContent` (`children` / `maxWidth` / `sx`) können Sie ein benutzerdefiniertes Split-Layout zusammenstellen.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimale Shell mit lediglich einem Header samt Hilfe-Link — für Fehlerseiten (404 / 500), Wartungsseiten oder kompakte Auth-Formulare.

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

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Mit `compact` wird der Inhalt in einer `448px` breiten Spalte zentriert; andernfalls füllt er einen `<Container maxWidth={maxWidth}>`. Begleitkomponente: `SimpleCompactContent` (`children` / `sx`) allein für den kompakten Wrapper.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` bindet einen `LayoutProvider` automatisch für Sie ein. Verwenden Sie ihn nur dann direkt, wenn Sie aus den Primitives eine benutzerdefinierte Shell im Dashboard-Stil bauen und Zugriff auf die Layout-Konfiguration sowie den Navigationsstatus benötigen.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` enthält: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` und `compactLayout`.

### Hooks {#hooks}

| Hook | Rückgabewert |
| ---- | ------------ |
| `useLayoutContext()` | Vollständiger Context: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Wirft außerhalb eines `LayoutProvider` einen Fehler. |
| `useLayoutConfig()` | Nur die aktuelle `LayoutConfig`. |
| `useSidenavVisible()` | `true` für `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` für `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` für einen angegebenen Pfadnamen (übergeben Sie `useLocation().pathname` aus Ihrem Router). |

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

## Kern-Primitives (benutzerdefinierte Shells) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Wenn keine der vorgefertigten Shells passt, stellen Sie Ihre eigene aus den Kern-Primitives zusammen. Es gibt kein `<CoreLayout>` — `LayoutSection` ist der Root-Container, `HeaderSection` ist der slot-basierte Header und `MainSection` ist ein `<main>`-Element mit Innenabstand.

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

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `headerSection` | `ReactNode` | Wird oben gerendert |
| `sidebarSection` | `ReactNode` | Rendert eine Flex-Zeile aus Sidebar + Hauptbereich, wenn vorhanden |
| `footerSection` | `ReactNode` | Wird unten in der Hauptspalte gerendert |
| `children` | `ReactNode` | Hauptinhalt |
| `cssVars` | `Record<string, string \| number>` | CSS-Variablen des Layouts überschreiben |
| `sx` | `SxProps<Theme>` | — |

`MainSection` akzeptiert nur `children` + `sx` (eine `<main>`-Flex-Spalte mit Innenabstand).

### `HeaderSection` {#headersection}

Eine fixierte („sticky“), slot-basierte `AppBar` mit Scroll-Blur- und Elevation-Effekt. Wird intern von den Dashboard- sowie Split-/Simple-Auth-Layouts verwendet; auch eigenständig einsetzbar.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` pro Slot + `container` | — | Jeden Slot individuell stylen |
| `disableSticky` | `boolean` | `false` | `position="static"` verwenden |
| `disableOffset` | `boolean` | `false` | Hintergrundebene mit Scroll-Blur deaktivieren |
| `disableElevation` | `boolean` | `false` | Scroll-Schatten deaktivieren |
| `containerized` | `boolean` | `false` | Toolbar in einen `Container` mit maximaler Breite einbetten |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Container-Breite bei aktiviertem `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Die Begleitkomponente `HeaderToolbar` (`children` / `sx`) ist die reine Toolbar ohne den `AppBar`-Wrapper.

### `UserMenu` {#usermenu}

Konto-Dropdown mit Avatar als Auslöser, konzipiert für die `rightArea` des Headers.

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

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (erforderlich) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Jedes `UserMenuItem` hat die Form `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Layouts in einer App kombinieren {#mixing-layouts-in-one-app}

Layouts sind lediglich Wrapper für Route-Elemente — react-router 7 übernimmt den Rest:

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

(`ConsoleShell` ist der oben auf dieser Seite gezeigte `DashboardLayout`-Wrapper; er rendert `<Outlet />` für die passenden Kind-Routen.)

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — zusammengesetzte Bausteine, die häufig in Layouts eingesetzt werden
- [Komponentenkatalog](./components.md) — Komponenten für benutzerdefinierte Layouts
- [Theme](./theme.md) — Density- und Spacing-Tokens
