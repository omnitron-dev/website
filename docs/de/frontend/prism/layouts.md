---
sidebar_position: 4
id: "de/frontend/prism/layouts"
slug: "/de/docs/frontend/prism/layouts"
title: "Seitenlayouts"
description: "DashboardLayout, die drei Auth-Layouts und die grundlegenden Layout-Primitive."
locale: "de"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Seitenlayouts {#layouts}

Layouts sind Seitengerüst-Komponenten – sie verwalten den Rahmen (Sidebar,
Header, Footer) und fügen Ihren Routen-Inhalt ein (typischerweise ein
`<Outlet />` von react-router).

Alles befindet sich unter einem **einzigen** Subpath: `@omnitron-dev/prism/layouts`.
Es gibt **keine** Deep-Imports wie `/layouts/dashboard`, `/layouts/auth` oder
`/layouts/core` – die `exports`-Map des Pakets deklariert nur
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
| `DashboardLayout` | Vollständiges App-Gerüst – Sidenav / Topnav / Kombi + Header + Inhalt |
| `DashboardContent` | Inhalts-Wrapper mit Innenabstand zur Verwendung innerhalb von `<main>` des Dashboards |
| `PanelLayout` / `SidebarToggle` | Verschachtelte Navigation mit unabhängigem Einklappzustand und gemeinsamem Rand-Steuerelement |
| `Sidenav` / `MobileSidenav` | Die Desktop-/Mobile-Sidebar (gerendert von `DashboardLayout`) |
| `AuthCenteredLayout` | Zentriertes Karten-Auth-Gerüst (Anmeldung / Registrierung / Zurücksetzen) |
| `AuthSplitLayout` | Geteiltes Auth-Gerüst (Illustration + Formular) |
| `AuthSimpleLayout` | Minimales Auth-, Fehler- oder Wartungsgerüst |
| `LayoutProvider` | Context-Provider für Layout-Konfiguration und Navigationszustand |
| `LayoutSection` / `MainSection` | Strukturelle Primitive für benutzerdefinierte Gerüste |
| `HeaderSection` / `HeaderToolbar` | Slot-basierter Sticky-Header |
| `UserMenu` | Konto-Dropdown mit Avatar-Trigger für den `rightArea`-Slot des Headers |

Es gibt **keine** einzelne `<AuthLayout>`-Komponente (nur den _Typ_
`AuthLayoutProps` / `AuthLayoutVariant`) und **kein** `<CoreLayout>` – das
minimale Gerüst wird aus `LayoutSection` + `HeaderSection` zusammengesetzt,
oder Sie greifen auf `AuthSimpleLayout` zurück.

## Sekundäre Navigation mit `<PanelLayout>` {#secondary-navigation-with-panellayout}

Verwenden Sie ein einzelnes `DashboardLayout` für die Anwendung und platzieren
Sie `PanelLayout` darin für Korpus-Inhalte, Dokumentnavigation, Graph-Indizes
oder Administrationswerkzeuge. Jedes Panel lässt sich unabhängig einklappen.
Der Haupteditor bleibt gemountet, wenn ein Panel eingeklappt wird oder sein
mobiler Drawer sich öffnet. Rendern Sie das Panel als Funktion, um eine
kompakte Navigation bereitzustellen und dabei dieselbe Komponente samt ihrem
Zustand beizubehalten. Ein einfacher React-Knoten bleibt im eingeklappten
Zustand gemountet, aber ausgeblendet. Mobile Drawer behalten ihren Inhalt
zwischen dem Öffnen bei.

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
Drawer, nachdem der Host die Auswahl geändert hat; routenbasierte Anwendungen
können `useLocation().key` übergeben. Dadurch wird die Desktop-Einstellung
nicht zurückgesetzt. Verwenden Sie unterschiedliche `persistKey`-Werte für die
Anwendungs-Sidebar und jede Art von verschachteltem Panel. Der
Standard-Desktop-Breakpoint ist `md`, die ausgeklappte Breite beträgt 264 px
und der Sticky-Offset liegt bei 88 px. Die kompakte Leiste ist 64 px breit.
Ihre Höhe ist in beiden Modi identisch: standardmäßig
`calc(100dvh - (offset + 24px))`. Überschreiben Sie `height` für eingebettete
Flächen wie einen Graphen sowie `collapsedWidth`, `layoutQuery`, `width`,
`offset` und `sx` nach Bedarf. `DocSidebar` unterstützt `compact`, vollständige
Tooltip- und Barrierefreiheits-Labels, eine aktive Ziel-Identität sowie
optionale `shortLabel`-Werte für Einträge. Blenden Sie ergänzende
Suchsteuerelemente aus, statt sie zu unmounten, wenn der Erhalt ihres
Eingabezustands wichtig ist. Das Dashboard und verschachtelte Panels teilen
sich `SidebarToggle` und das thematisierte `Scrollbar`-Element; das
Scrollbar-Styling gilt über die CSS-Baseline von Prism auch für verschachtelte
Overflow-Bereiche. Bei einem präzisen Zeigegerät werden Scrollbar-Thumbs bei
Hover oder Tastaturfokus innerhalb des Bereichs eingeblendet, ohne das Layout
zu verändern. Bei Touch-Eingabe bleiben die nativen Steuerelemente sichtbar; im
Modus für erzwungene Farben bleiben die nativen Farben und Abmessungen
erhalten.

Es verwendet native MUI-Steuerelemente und den gemeinsamen
Prism-Einstellungs-Store, einschließlich dessen Fallback bei Speicherfehlern.
Der Panel-Inhalt wird beim Überschreiten des mobilen Breakpoints möglicherweise
neu gemountet; heben Sie langlebige Entwürfe und Suchzustände in das
übergeordnete Feature an.

`DashboardLayout.labels` lokalisiert das Öffnen/Schließen der Navigation, das
Ein-/Ausklappen, den Haupt-Landmark und den Skip-Link. `slotProps.main.id` und
`className` integrieren sich in die Fokus- und Fragment-Navigation der
Anwendung. Der mobile Drawer schließt bei einer tatsächlichen
Router-Navigation; eingeklappte Ziele behalten barrierefreie Namen und
`aria-current`-Werte bei. Eine öffentliche Website und ein Arbeitsbereich
sollten getrennte Gerüste rendern, anstatt die gesamte Anwendung in einem
begrenzten Marketing-Container zu platzieren.

## `<DashboardLayout>` {#dashboardlayout}

Gerüst für die Admin- bzw. Operator-Console. Es umschließt seine Kindelemente
mit einem [`LayoutProvider`](#layoutprovider) und rendert einen Header sowie
eine Sidenav, eine Topnav oder beides – gesteuert über
`initialConfig.navigationMenuType` (standardmäßig `'sidenav'`).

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

### Begrenzte Arbeitsbereiche {#bounded-workspaces}

Für Terminals, Editoren und Infrastruktur-Consolen setzen Sie `contentMode="workspace"`. Das Gerüst nutzt `100dvh`, hält seinen Header und Footer innerhalb der verfügbaren Höhe und gibt dem Hauptbereich `minHeight: 0` sowie ausgeblendeten Overflow. Kindelemente sollten Flex-Sizing mit `minHeight: 0` und `minWidth: 0` verwenden; legen Sie das Scrollen auf das Panel, dem es gehört. Um normale Seiten innerhalb desselben Gerüsts zu scrollen, verwenden Sie `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Der Standardmodus `document` behält das normale Seiten-Scrolling für andere Anwendungen bei.

### Props {#props}

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `children` | `ReactNode` | — | Seiteninhalt (Ihr `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Dokumentfluss oder ein am Viewport begrenztes Gerüst, dessen Panels das Scrollen selbst verwalten |
| `navData` | `LayoutNavData` | — | Navigationsbaum – `LayoutNavSection[]` (siehe unten) |
| `headerSlots` | `HeaderSlots` | — | Header-Inhalt pro Slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo, das in der Sidenav (und als linker Slot des mobilen Headers) angezeigt wird |
| `footer` | `ReactNode` | — | Wird am unteren Ende der Hauptspalte gerendert |
| `sidenavFooter` | `ReactNode` | — | Footer-Inhalt, der innerhalb der Sidenav fixiert ist |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint, ab dem die Desktop-Sidenav angezeigt und der mobile Drawer/Menü-Button ausgeblendet wird |
| `initialConfig` | `Partial<LayoutConfig>` | — | Anfängliche Layout-Konfiguration (Navigationstyp, Sidenav-Variante, Navigationsfarbe, …) |
| `persistKey` | `string` | — | Wenn gesetzt, wird der Einklappzustand der Sidenav unter diesem Schlüssel in `localStorage` gespeichert. Verwenden Sie pro Layout einen eindeutigen Schlüssel (z. B. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` wird an `HeaderSection` weitergeleitet; `main` akzeptiert `{ sx, disablePadding, maxWidth }` |

Es gibt **keine** Props wie `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Der Header wird über `headerSlots`
zusammengesetzt; das Logo wird über `logo` übergeben; die Navigation nutzt
`navData`; und die Sichtbarkeit von Navigationseinträgen wird pro Eintrag über
`allowedRoles` / `allowedPermissions` festgelegt (siehe
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobiler Menü-Button ist automatisch"}
Wenn eine Sidenav aktiv ist, fügt `DashboardLayout` unterhalb von `layoutQuery`
automatisch einen Hamburger-`<IconButton>` in `leftArea` des Headers ein (dieser
schaltet den mobilen Drawer um). Sie müssen keinen eigenen Button hinzufügen –
alles, was Sie in `headerSlots.leftArea` übergeben, wird **danach** gerendert.
:::

### `LayoutNavData` {#layoutnavdata}

Die Navigation besteht aus einer Liste von **Abschnitten**, jeweils mit einem
optionalen Subheader und einer Liste von Einträgen:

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

Die Sidebar und die obere Navigation heben den Abschnitt für den aktuellen Pfadnamen hervor. Ab Prism 0.4.15 kann ein interner Link einen Filter oder ein Fragment enthalten und seinen Abschnitt dennoch als aktiv markieren. Beispielsweise bleibt ein Link auf `/projects/reports/apps?stack=dev` auch unter `/projects/reports/apps/dev/api` hervorgehoben.

- **Exakte Übereinstimmung** vergleicht die Pfadsegmente nach dem Entfernen von Query, Fragment und abschließendem Schrägstrich.
- **`deepMatch`** stimmt standardmäßig auch mit Kindpfaden überein. Verwenden Sie `deepMatch: false` auf einer Workspace-Übersicht, damit das Öffnen eines Unterabschnitts die Hervorhebung dorthin verschiebt.
- **`selectionPrefix`** fügt ein wörtliches Präfix für eine alternative URL hinzu. Ein Eintrag unter `/communities` kann `selectionPrefix: '/c/'` verwenden, um unter `/c/opensource` aktiv zu bleiben. Der abschließende Schrägstrich unterscheidet dieses Präfix von `/calendar`.

Einträge mit `children` werden als inline aufklappbare Gruppen gerendert; ein
übergeordneter Eintrag bleibt hervorgehoben, wenn einer seiner Nachkommen
aktiv ist.

### Verhalten {#behaviour}

- **Navigationstyp** – `initialConfig.navigationMenuType` wählt `'sidenav'`
  (Standard), `'topnav'` oder `'combo'` (beides). Sidenav und Combo rendern
  `Sidenav` + `MobileSidenav`; Topnav und Combo rendern die `Topnav`-Leiste.
- **Sidenav-Varianten** – `initialConfig.sidenavVariant` ist `'default'`,
  `'mini'` oder `'stacked'`; die Breiten stammen aus `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsives Verhalten** – ab `layoutQuery` wird die Desktop-`Sidenav`
  angezeigt und der Hauptinhalt um die Breite des Drawers versetzt; darunter
  wird die Sidebar zu einem `MobileSidenav`-Drawer, der über den eingefügten
  Header-Menü-Button umgeschaltet wird. `MobileSidenav` löst Breakpoints über
  `useTheme()` auf (funktioniert sowohl mit einem benutzerdefinierten Theme als
  auch mit dem Standard-MUI-Theme) und schließt jeden geöffneten Drawer sofort
  (`transitionDuration: 0`, wodurch die modale Fokusfalle und die
  Body-Scroll-Sperre aufgehoben werden), sobald der Viewport auf `layoutQuery`
  verbreitert wird oder sich die Route ändert.
- **Persistenz des Einklappzustands** – Das Umschalten des Einklappzustands wird
  unter `persistKey` im Einstellungs-Store gespeichert (und beim Mounten
  wiederhergestellt). Ohne `persistKey` wird der Zustand nur im Arbeitsspeicher
  gehalten.
- **Barrierefreiheit** – rendert einen `SkipLink` zu `#main-content`, einen
  `role="main"`-Landmark sowie ARIA-Labels für Header und Navigation.

### `DashboardContent` {#dashboardcontent}

Optionaler Wrapper mit Innenabstand für Inhalte, die innerhalb von `<main>` des
Dashboards gerendert werden (praktisch, wenn Sie `slotProps.main` nicht
übergeben):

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

Die Dichte ist eine Einstellung im Einstellungs-Store von Prism und keine
Layout-Prop – lesen und schreiben Sie sie mit `useSettingsStore`:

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

## Authentifizierungs-Layouts {#auth-layouts}

Es gibt drei Authentifizierungs-Shells. Sie teilen sich ein Header-Muster mit Hilfe-Link, unterscheiden sich aber darin, wie das Formular eingerahmt wird. Keine von ihnen erfordert einen `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Karten-zentriertes Formular auf einem dezenten Farbverlauf — der Standard für Anmeldung, Registrierung, Passwort-Zurücksetzung und Verifizierung.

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

Begleitkomponente: `AuthCenteredContent` — ein eigenständiger Card-Wrapper (`children`, `maxWidth = 420`, `sx`) zum Zusammenstellen Ihrer eigenen zentrierten Shell.

### `<AuthSplitLayout>` {#authsplitlayout}

Geteilter Bildschirm: Bereich mit Markenillustration links (unterhalb von `md` ausgeblendet), Formular rechts. Enthält einen integrierten Hilfe-Link im Header.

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

Der Illustrationsbereich wird unterhalb des `md`-Breakpoints ausgeblendet; das Formular nimmt dann die volle Breite ein. Mit den Begleitkomponenten `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) und `AuthSplitContent` (`children` / `maxWidth` / `sx`) können Sie eine benutzerdefinierte geteilte Ansicht zusammenstellen.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimale Shell mit lediglich einem Header mit Hilfe-Link — für Fehlerseiten (404 / 500), Wartungsseiten oder kompakte Authentifizierungsformulare.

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

Mit `compact` wird der Inhalt in einer `448px` breiten Spalte zentriert; andernfalls füllt er einen `<Container maxWidth={maxWidth}>` aus. Begleitkomponente: `SimpleCompactContent` (`children` / `sx`) allein für den kompakten Wrapper.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` bindet automatisch einen `LayoutProvider` für Sie ein. Verwenden Sie ihn nur dann direkt, wenn Sie aus den Primitiven eine benutzerdefinierte Shell im Dashboard-Stil erstellen und Zugriff auf Layout-Konfiguration und Navigationsstatus benötigen.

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
| `useLayoutContext()` | Vollständiger Kontext: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Löst außerhalb eines `LayoutProvider` einen Fehler aus. |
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

## Kern-Primitive (benutzerdefinierte Shells) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Wenn keine der vorgefertigten Shells passt, stellen Sie Ihre eigene aus den Kern-Primitiven zusammen. Es gibt kein `<CoreLayout>` — `LayoutSection` ist der Root-Container, `HeaderSection` der Slot-basierte Header und `MainSection` ein gepaddetes `<main>`-Element.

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
| `sidebarSection` | `ReactNode` | Rendert bei Vorhandensein eine Flex-Zeile aus Sidebar und Hauptbereich |
| `footerSection` | `ReactNode` | Wird unten in der Hauptspalte gerendert |
| `children` | `ReactNode` | Hauptinhalt |
| `cssVars` | `Record<string, string \| number>` | Layout-CSS-Variablen überschreiben |
| `sx` | `SxProps<Theme>` | — |

`MainSection` akzeptiert lediglich `children` + `sx` (gepaddete `<main>`-Flex-Spalte).

### `HeaderSection` {#headersection}

Eine fixierte (sticky), Slot-basierte `AppBar` mit Scroll-Blur- und Elevation-Effekt. Wird intern von den Dashboard- sowie den Split- und Simple-Authentifizierungs-Layouts verwendet; kann aber auch eigenständig eingesetzt werden.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` + `container` pro Slot | — | Jeden Slot individuell stylen |
| `disableSticky` | `boolean` | `false` | `position="static"` verwenden |
| `disableOffset` | `boolean` | `false` | Hintergrundebene mit Scroll-Blur deaktivieren |
| `disableElevation` | `boolean` | `false` | Scroll-Schatten deaktivieren |
| `containerized` | `boolean` | `false` | Toolbar in einen `Container` mit maximaler Breite einbetten |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Container-Breite, wenn `containerized` aktiv ist |
| `sx` | `SxProps<Theme>` | — | — |

Die Begleitkomponente `HeaderToolbar` (`children` / `sx`) ist die reine Toolbar ohne den `AppBar`-Wrapper.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Jedes `UserMenuItem` hat die Struktur `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Layouts in einer App mischen {#mixing-layouts-in-one-app}

Layouts sind lediglich Route-Element-Wrapper — react-router 7 übernimmt den Rest:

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

(`ConsoleShell` ist der oben auf dieser Seite gezeigte `DashboardLayout`-Wrapper; er rendert `<Outlet />` für die passenden untergeordneten Routen.)

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — zusammengesetzte Komponenten, die häufig innerhalb von Layouts platziert werden
- [Komponentenkatalog](./components.md) — Komponenten, die in benutzerdefinierten Layouts verwendet werden
- [Theme](./theme.md) — Tokens für Dichte und Abstände
