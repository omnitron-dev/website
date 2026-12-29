---
sidebar_position: 4
id: "de/frontend/prism/layouts"
slug: "/de/docs/frontend/prism/layouts"
title: "Seitenlayouts"
description: "DashboardLayout + die drei Auth-Layouts + die zentralen Layout-Primitive."
locale: "de"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Seitenlayouts {#layouts}

Layouts sind Page-Shell-Komponenten — sie verwalten den Rahmen (Sidebar,
Header, Footer) und binden Ihren Routen-Inhalt ein (typischerweise ein
`<Outlet />` von react-router).

Alles befindet sich unter einem **einzigen** Subpfad, `@omnitron-dev/prism/layouts`.
Es gibt **keine** Deep-Imports wie `/layouts/dashboard`, `/layouts/auth` oder
`/layouts/core` — die `exports`-Map des Pakets deklariert nur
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
| `DashboardContent` | Inhalts-Wrapper mit Innenabstand zur Verwendung im `<main>`-Bereich des Dashboards |
| `PanelLayout` / `SidebarToggle` | Verschachtelte Navigation mit unabhängigem Einklapp-Zustand und einem gemeinsamen Rand-Steuerelement |
| `Sidenav` / `MobileSidenav` | Die Desktop- / Mobile-Sidebar (gerendert von `DashboardLayout`) |
| `AuthCenteredLayout` | Auth-Shell mit zentrierter Card (Anmeldung / Registrierung / Zurücksetzen) |
| `AuthSplitLayout` | Split-Screen-Auth-Shell (Illustration + Formular) |
| `AuthSimpleLayout` | Minimale Auth-/Fehler-/Wartungs-Shell |
| `LayoutProvider` | Context-Provider für Layout-Konfiguration + Navigationszustand |
| `LayoutSection` / `MainSection` | Strukturelle Primitive für benutzerdefinierte Shells |
| `HeaderSection` / `HeaderToolbar` | Slot-basierter Sticky-Header |
| `UserMenu` | Konto-Dropdown mit Avatar-Trigger für den `rightArea`-Bereich des Headers |
| `LayoutGlobalStyles` | Hilfsmodul für globale Layout-CSS-Variablen (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` ist eine interne Komponente, die von `DashboardLayout` für die Modi `'topnav'`
und `'combo'` gerendert wird und nicht aus `@omnitron-dev/prism/layouts` exportiert wird.)

Es gibt **keine** einzelne `<AuthLayout>`-Komponente (nur einen
_Typ_ `AuthLayoutProps` / `AuthLayoutVariant`), und es gibt **kein**
`<CoreLayout>` — die minimale Shell wird aus `LayoutSection` +
`HeaderSection` zusammengesetzt, oder Sie greifen auf `AuthSimpleLayout` zurück.

## Sekundäre Navigation mit `<PanelLayout>` {#secondary-navigation-with-panellayout}

Verwenden Sie ein anwendungsweites `DashboardLayout` und platzieren Sie `PanelLayout` darin für
Korpusinhalte, Dokumentnavigation, Graph-Indizes oder Verwaltungswerkzeuge.
Jedes Panel lässt sich unabhängig einklappen. Der Haupteditor bleibt gemountet, wenn ein
Panel eingeklappt oder sein mobiler Drawer geöffnet wird. Rendern Sie das Panel als Funktion, um
eine kompakte Navigation bereitzustellen und dabei dieselbe Komponente samt ihrem Zustand beizubehalten.
Ein einfacher React-Node bleibt im eingeklappten Zustand gemountet, wird jedoch ausgeblendet. Mobile Drawer
behalten ihren Inhalt zwischen dem Öffnen und Schließen bei.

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

`PanelLayout` erfordert keinen Router. `navigationKey` schließt den mobilen
Drawer, nachdem der Host die Auswahl geändert hat; routenbasierte Anwendungen können
`useLocation().key` übergeben. Die Desktop-Präferenz wird dadurch nicht zurückgesetzt. Verwenden Sie unterschiedliche
`persistKey`-Werte für die Anwendungs-Sidebar und jede Art von verschachteltem Panel.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (erforderlich) | Inhalt der sekundären Navigation |
| `title` | `string` | — (erforderlich) | Titel der Panel-Kopfzeile und des mobilen Drawers |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (erforderlich) | Barrierefreie Beschriftungen der Steuerelemente |
| `children` | `ReactNode` | — (erforderlich) | Inhalt des Hauptarbeitsbereichs |
| `defaultCollapsed` | `boolean` | `false` | Anfänglicher eingeklappter Zustand auf dem Desktop |
| `persistKey` | `string` | — | Optionaler Persistenzschlüssel für den Settings-Store |
| `navigationKey` | `string \| number` | — | Schließt den mobilen Drawer bei Änderung |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Breite der ausgeklappten und kompakten Leiste (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Überschreibung für eingebettete Oberflächen wie einen Graphen |
| `layoutQuery` | `Breakpoint` | `'md'` | Desktop-Breakpoint für persistente Leiste vs. mobilen Drawer |
| `offset` | `number` | `88` | Sticky-Abstand nach oben (px) |
| `sx` | `SxProps<Theme>` | — | Styles für den äußeren Container |

`DocSidebar` unterstützt `compact`, vollständige Tooltip-/Barrierefreiheits-
Beschriftungen, eine aktive Ziel-Identität und optionale `shortLabel`-Werte für Einträge.
Blenden Sie zusätzliche Suchsteuerelemente aus, statt sie zu unmounten, wenn der Erhalt ihres
Eingabezustands wichtig ist. Das Dashboard und verschachtelte Panels teilen sich `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) sowie die
gestaltete `Scrollbar`; das Scrollbar-Styling gilt über die CSS-Baseline von Prism auch für verschachtelte Overflow-
Bereiche. Bei einem präzisen Zeigegerät erscheinen die Scrollbar-Anfasser beim Überfahren mit der Maus
oder bei Tastaturfokus innerhalb des Bereichs, ohne das Layout zu verändern. Bei Touch-Eingabe bleiben
die nativen Steuerelemente sichtbar; im Modus für erzwungene Farben (Forced Colors) bleiben native Farben und Abmessungen erhalten.

Es verwendet native MUI-Steuerelemente und den gemeinsamen Prism-Settings-Store einschließlich seines
Fallbacks bei Speicherfehlern. Der Panel-Body kann beim Überschreiten des mobilen
Breakpoints neu gemountet werden; lagern Sie dauerhafte Entwürfe und Suchzustände in das übergeordnete Feature aus.

`DashboardLayout.labels` lokalisiert das Öffnen/Schließen der Navigation, das Ein-/Ausklappen,
die Haupt-Landmark und den Skip-Link. `slotProps.main.id` und `className` integrieren sich in
die Fokus- und Fragmentnavigation der Anwendung. Der mobile Drawer schließt sich bei einer
tatsächlichen Router-Navigation; eingeklappte Ziele behalten ihre barrierefreien Namen und
`aria-current`-Werte bei. Eine öffentliche Website und ein Arbeitsbereich sollten getrennte
Shells rendern, statt die gesamte Anwendung in einem begrenzten Marketing-Container zu platzieren.

## `<DashboardLayout>` {#dashboardlayout}

Shell für Admin- und Operator-Konsolen. Sie umschließt ihre Children mit einem
[`LayoutProvider`](#layoutprovider) und rendert einen Header sowie eine
Sidenav, eine Topnav oder beides – gesteuert durch `initialConfig.navigationMenuType`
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

### Begrenzte Arbeitsbereiche {#bounded-workspaces}

Setzen Sie für Terminals, Editoren und Infrastruktur-Konsolen `contentMode="workspace"`. Die Shell verwendet `100dvh`, hält ihren Header und Footer innerhalb der verfügbaren Höhe und gibt dem Hauptbereich `minHeight: 0` sowie ausgeblendeten Overflow. Children sollten Flex-Sizing mit `minHeight: 0` und `minWidth: 0` verwenden; legen Sie das Scrollen auf das Panel, das dafür zuständig ist. Um normale Seiten innerhalb derselben Shell zu scrollen, verwenden Sie `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Der Standardmodus `document` behält das normale Seitenscrollen für andere Anwendungen bei.

### Props {#props}

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `children` | `ReactNode` | — | Seiteninhalt (Ihr `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Dokumentfluss oder eine auf den Viewport begrenzte Shell, deren Panels das Scrollen selbst übernehmen |
| `navData` | `LayoutNavData` | — | Navigationsbaum – `LayoutNavSection[]` (siehe unten) |
| `headerSlots` | `HeaderSlots` | — | Header-Inhalt pro Slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo, das in der Desktop-Sidenav und im Header des mobilen Drawers angezeigt wird (übergeben Sie `headerSlots.leftArea`, um ein Logo in der oberen Header-Leiste anzuzeigen) |
| `compactLogo` | `ReactNode` | — | Kompaktes Logo, das in eingeklappten / Mini-Navigationsleisten angezeigt wird |
| `labels` | `Partial<DashboardLabels>` | — | Lokalisierte barrierefreie Beschriftungen für Navigationssteuerelemente der Shell |
| `footer` | `ReactNode` | — | Wird am unteren Ende der Hauptspalte gerendert |
| `sidenavFooter` | `ReactNode` | — | Footer-Inhalt, der innerhalb der Sidenav fixiert ist |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint, ab dem die Desktop-Sidenav angezeigt und der mobile Drawer bzw. Menü-Button ausgeblendet wird |
| `initialConfig` | `Partial<LayoutConfig>` | — | Initiale Layout-Konfiguration (Navigationstyp, Sidenav-Variante, Navigationsfarbe, …) |
| `persistKey` | `string` | — | Wenn gesetzt, wird der eingeklappte Zustand der Sidenav unter diesem Key in `localStorage` persistiert. Verwenden Sie pro Layout einen eindeutigen Key (z. B. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` wird an `HeaderSection` weitergeleitet; `main` akzeptiert `{ id, className, sx, disablePadding, maxWidth }` |

Es gibt **keine** Props `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Der Header wird über `headerSlots`
zusammengestellt, das Logo läuft über `logo`, und die Navigation nutzt
`navData`. Filtern Sie `navData` vorab nach Rollen-/Berechtigungssichtbarkeit,
bevor Sie es an `DashboardLayout` übergeben (die Standard-Items von
`Sidenav` / `Topnav` werten `allowedRoles` oder `allowedPermissions` nicht
automatisch aus; siehe [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobiler Menü-Button ist automatisch"}
Wenn eine Sidenav aktiv ist, fügt `DashboardLayout` unterhalb von
`layoutQuery` einen Hamburger-`<IconButton>` in `leftArea` des Headers ein
(er schaltet den mobilen Drawer um). Sie müssen keinen eigenen hinzufügen –
alles, was Sie über `headerSlots.leftArea` übergeben, wird **danach**
gerendert.
:::

### `LayoutNavData` {#layoutnavdata}

Die Navigation ist eine Liste von **Abschnitten** (`sections`), jeweils mit
einem optionalen Subheader und einer Liste von Einträgen:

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

Die Seitenleiste und die obere Navigation heben den Abschnitt für den aktuellen Pfadnamen hervor. Ab Prism 0.4.15 kann ein interner Link einen Filter oder ein Fragment enthalten und seinen Abschnitt dennoch als aktiv markieren. Beispielsweise bleibt ein Link auf `/projects/reports/apps?stack=dev` auch unter `/projects/reports/apps/dev/api` hervorgehoben.

- **Exakter Abgleich** vergleicht die Pfadsegmente nach dem Entfernen von Query, Fragment und abschließendem Schrägstrich.
- **`deepMatch`** gleicht standardmäßig auch untergeordnete Pfade ab. Verwenden Sie `deepMatch: false` bei einer Workspace-Übersicht, damit beim Öffnen eines Unterabschnitts die Hervorhebung dorthin wandert.
- **`selectionPrefix`** fügt ein literales Präfix für eine alternative URL hinzu. Ein Eintrag unter `/communities` kann `selectionPrefix: '/c/'` verwenden, um unter `/c/opensource` aktiv zu bleiben. Der abschließende Schrägstrich unterscheidet dieses Präfix von `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` und `external` sind
Metadatenfelder auf Typebene in `LayoutNavItem` in `v0.4.43`: Die integrierten
Item-Renderer `Sidenav`, `MobileSidenav` und `Topnav` rendern flache Einträge
und klappen `children` **nicht** auf, werten `allowedRoles`/`allowedPermissions`
**nicht** aus und rendern `badge`/`external`-Attribute **nicht** automatisch.
Filtern Sie `navData` vorab nach den Rollen/Berechtigungen des Benutzers,
bevor Sie es an `DashboardLayout` übergeben, oder erstellen Sie eine eigene
`Sidenav` mit `renderNavItem` und `useNavActive(pathname).isNestedActive`,
wenn Sie verschachtelte, aufklappbare Gruppen benötigen.

### Verhalten {#behaviour}

- **Navigationstyp** – `initialConfig.navigationMenuType` wählt `'sidenav'`
  (Standard), `'topnav'` oder `'combo'` (beides). `sidenav` und `combo`
  rendern `Sidenav` + `MobileSidenav`; `topnav` und `combo` rendern die
  `Topnav`-Leiste.
- **Sidenav-Varianten** – `initialConfig.sidenavVariant` ist `'default'`,
  `'mini'` oder `'stacked'`; die Breiten stammen aus `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
  In `v0.4.43` passt `'stacked'` nur die Drawer-Breite an (es wird keine
  zweispaltige sekundäre Leiste gerendert).
- **Responsives Verhalten** – Ab `layoutQuery` wird die Desktop-`Sidenav`
  angezeigt und der Hauptinhalt um die Drawer-Breite versetzt; darunter wird
  die Seitenleiste zu einem `MobileSidenav`-Drawer, der über den eingefügten
  Header-Menü-Button umgeschaltet wird. `MobileSidenav` löst Breakpoints über
  `useTheme()` auf (funktioniert sowohl mit einem benutzerdefinierten Theme
  als auch mit dem Standard-MUI-Theme), schließt mit `transitionDuration: 0`
  (wobei modale Fokusfalle und Body-Scroll-Sperre sofort aufgehoben werden),
  wenn sich der Viewport auf `layoutQuery` verbreitert oder
  `prefers-reduced-motion` aktiv ist, und schließt regulär bei mobilen
  Routenwechseln.
- **Persistenz des Einklappzustands** – Das Umschalten des Einklappens wird
  unter `persistKey` im Settings-Store persistiert (und beim Mounten
  wiederhergestellt). Ohne `persistKey` bleibt der Zustand nur im Speicher.
- **Barrierefreiheit** – Rendert einen `SkipLink` zu `#main-content`, eine
  `role="main"`-Landmarke sowie ARIA-Labels für Header und Navigation.

### `DashboardContent` {#dashboardcontent}

Optionaler Wrapper mit Innenabstand für Inhalte, die innerhalb des
Dashboard-`<main>` gerendert werden (praktisch, wenn Sie `slotProps.main`
nicht übergeben):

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

Die Dichte ist eine Einstellung im Settings-Store von Prism, kein Layout-Prop
– lesen und schreiben Sie sie mit `useSettingsStore`:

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
Listen und Formulare reagieren darauf über Theme-Spacing-Tokens.

## Auth-Layouts {#auth-layouts}

Es gibt drei Auth-Shells. `AuthSplitLayout` und `AuthSimpleLayout` teilen
sich einen Header mit Hilfe-Link (`showHelp`, `helpUrl`, `helpText`,
`settingsButton`), während `AuthCenteredLayout` nur ein optionales Logo in
der Ecke und eine zentrierte Card rendert. Keine von ihnen benötigt einen
`LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Zentriertes Card-Formular auf einem dezenten Farbverlauf – der Standard für
Anmeldung / Registrierung / Zurücksetzen / Verifizierung.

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

Begleitkomponente: `AuthCenteredContent` – ein eigenständiger Card-Wrapper
(`children`, `maxWidth = 420`, `sx`) zum Zusammenstellen einer eigenen
zentrierten Shell.

### `<AuthSplitLayout>` {#authsplitlayout}

Geteilter Bildschirm: gebrandeter Illustrationsbereich links (unterhalb von
`md` ausgeblendet), Formular rechts. Enthält einen integrierten Hilfe-Link
im Header.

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

Der Illustrationsbereich wird unterhalb des `md`-Breakpoints ausgeblendet;
das Formular nimmt dann die volle Breite ein. Mit den Begleitkomponenten
`AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) und
`AuthSplitContent` (`children` / `maxWidth` / `sx`) können Sie ein
benutzerdefiniertes Split-Layout zusammenstellen.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimale Shell mit lediglich einem Header samt Hilfe-Link – für Fehlerseiten
(404 / 500), Wartungsseiten oder kompakte Auth-Formulare.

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

Mit `compact` wird der Inhalt in einer `448px` breiten Spalte zentriert;
andernfalls füllt er einen `<Container maxWidth={maxWidth}>`. Begleitkomponente:
`SimpleCompactContent` (`children` / `sx`) allein für den kompakten Wrapper.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` mountet einen `LayoutProvider` automatisch für Sie.
Verwenden Sie ihn nur dann direkt, wenn Sie eine eigene Shell im
Dashboard-Stil aus den Primitiven bauen und Zugriff auf Layout-Konfiguration
und Navigationszustand benötigen.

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

`LayoutConfig` enthält: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` und `compactLayout`.

### Hooks {#hooks}

| Hook | Rückgabewert |
| ---- | ------------ |
| `useLayoutContext()` | Vollständiger Kontext: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Wirft außerhalb eines `LayoutProvider` einen Fehler. |
| `useLayoutConfig()` | Nur die aktuelle `LayoutConfig`. |
| `useSidenavVisible()` | `true` für `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` für `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` für einen gegebenen Pfadnamen (übergeben Sie `useLocation().pathname` aus Ihrem Router). |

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

Wenn keine der vorgefertigten Shells passt, stellen Sie sich Ihre eigene aus den Kern-Primitives zusammen. Es gibt kein `<CoreLayout>` — `LayoutSection` ist der Root-Container, `HeaderSection` ist der Slot-basierte Header und `MainSection` ist ein mit Padding versehenes `<main>`.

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
| `sidebarSection` | `ReactNode` | Rendert bei Vorhandensein eine Flex-Zeile aus Sidebar und Main |
| `footerSection` | `ReactNode` | Wird unten in der Hauptspalte gerendert |
| `children` | `ReactNode` | Hauptinhalt |
| `cssVars` | `Record<string, string \| number>` | Layout-CSS-Variablen überschreiben |
| `sx` | `SxProps<Theme>` | — |

`MainSection` akzeptiert lediglich `children` + `sx` (mit Padding versehene `<main>`-Flex-Spalte).

### `HeaderSection` {#headersection}

Eine fixierte (sticky), Slot-basierte `AppBar` mit Scroll-Blur-/Elevation-Effekt. Wird intern von den Dashboard- sowie Split-/Simple-Auth-Layouts verwendet und lässt sich auch eigenständig einsetzen.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` pro Slot + `container` + `toolbar` | — | Jeden Slot, den Container oder die Toolbar stylen |
| `disableSticky` | `boolean` | `false` | `position="static"` verwenden |
| `disableOffset` | `boolean` | `false` | Hintergrundebene für den Scroll-Blur deaktivieren |
| `disableElevation` | `boolean` | `false` | Scroll-Schatten deaktivieren |
| `containerized` | `boolean` | `false` | Toolbar in einen `Container` mit maximaler Breite einbetten |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Container-Breite, wenn `containerized` aktiv ist |
| `sx` | `SxProps<Theme>` | — | — |

Die zugehörige `HeaderToolbar` (`children` / `sx`) ist die reine Toolbar ohne den `AppBar`-Wrapper.

### `UserMenu` {#usermenu}

Konto-Dropdown mit Avatar-Trigger, konzipiert für die `rightArea` des Headers.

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Jedes `UserMenuItem` hat die Struktur `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Layouts in einer App kombinieren {#mixing-layouts-in-one-app}

Layouts sind lediglich Wrapper für Route-Elemente — react-router 7 übernimmt den Rest. Wenn Sie `AuthGuard` und `GuestGuard` aus `@omnitron-dev/prism/auth` (oder `@omnitron-dev/prism/blocks`) verwenden, übergeben Sie Ihren `useAuth`-Hook; importieren Sie stattdessen die kontextgebundenen Guards aus `@omnitron-dev/netron-react/auth`, wird `useAuth` automatisch aus `<AuthProvider>` gelesen:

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

(`ConsoleShell` ist der oben auf dieser Seite gezeigte `DashboardLayout`-Wrapper; er rendert `<Outlet />` für die passenden Child-Routen.)

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — zusammengesetzte Bausteine, die häufig innerhalb von Layouts platziert werden
- [Komponentenkatalog](./components.md) — Komponenten für benutzerdefinierte Layouts
- [Theme](./theme.md) — Dichte- und Abstands-Tokens
