---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout + trzy układy uwierzytelniania + podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Układy {#layouts}

Układy to komponenty szkieletu strony — zarządzają oprawą interfejsu (pasek boczny,
nagłówek, stopka) i osadzają zawartość trasy (zazwyczaj `<Outlet />` z
react-router).

Wszystko znajduje się pod **jedną** podścieżką `@omnitron-dev/prism/layouts`.
**Nie** ma głębokich importów `/layouts/dashboard`, `/layouts/auth` ani
`/layouts/core` — mapa `exports` pakietu deklaruje wyłącznie
`./layouts`, więc głębokie importy nie zostaną rozwiązane.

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

| Eksport | Czym jest |
| ------- | --------- |
| `DashboardLayout` | Pełny szkielet aplikacji — sidenav / topnav / combo + nagłówek + zawartość |
| `DashboardContent` | Kontener zawartości z dopełnieniem do użycia wewnątrz `<main>` panelu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwinięcia i wspólną kontrolką na krawędzi |
| `Sidenav` / `MobileSidenav` | Pasek boczny desktopowy / mobilny (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Wyśrodkowany szkielet uwierzytelniania z kartą (logowanie / rejestracja / reset) |
| `AuthSplitLayout` | Dzielony szkielet uwierzytelniania (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalny szkielet uwierzytelniania / błędu / konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu i stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne dla własnych szkieletów |
| `HeaderSection` / `HeaderToolbar` | Przypięty (sticky) nagłówek oparty na slotach |
| `UserMenu` | Rozwijane menu konta wyzwalane awatarem dla obszaru `rightArea` nagłówka |

**Nie** istnieje pojedynczy komponent `<AuthLayout>` (jedynie _typ_
`AuthLayoutProps` / `AuthLayoutVariant`) i **nie** ma komponentu
`<CoreLayout>` — minimalny szkielet składa się z `LayoutSection` +
`HeaderSection`, albo sięga po `AuthSimpleLayout`.

## Nawigacja drugorzędna z `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego komponentu `DashboardLayout` dla aplikacji i umieść wewnątrz niego `PanelLayout` dla
spisów treści korpusu, nawigacji dokumentów, indeksów grafu lub narzędzi administracyjnych.
Każdy panel może być zwijany niezależnie. Główny edytor pozostaje zamontowany, gdy
panel jest zwijany lub otwiera się jego szuflada mobilna. Wyrenderuj panel jako funkcję, aby
zapewnić kompaktową nawigację przy zachowaniu tego samego komponentu i jego stanu.
Zwykły węzeł React pozostaje zamontowany, ale ukryty po zwinięciu. Szuflady mobilne
zachowują swoją zawartość między kolejnymi otwarciami.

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

`PanelLayout` nie wymaga routera. `navigationKey` zamyka szufladę mobilną
po zmianie wyboru przez hosta; aplikacje oparte na trasach mogą przekazać
`useLocation().key`. Nie resetuje to preferencji desktopowych. Użyj różnych
wartości `persistKey` dla paska bocznego aplikacji i każdego rodzaju zagnieżdżonego panelu.
Domyślny breakpoint desktopowy to `md`, szerokość po rozwinięciu wynosi 264 px, a przesunięcie sticky
wynosi 88 px. Kompaktowy pasek (rail) ma szerokość 64 px. Jego wysokość jest identyczna w obu
trybach: domyślnie `calc(100dvh - (offset + 24px))`. Nadpisz `height` dla osadzonych
powierzchni, takich jak graf, oraz w razie potrzeby `collapsedWidth`, `layoutQuery`, `width`, `offset`
i `sx`. `DocSidebar` obsługuje `compact`, pełne etykiety podpowiedzi/dostępności,
tożsamość aktywnego celu oraz opcjonalne wartości `shortLabel` elementów.
Ukrywaj pomocnicze kontrolki wyszukiwania zamiast ich odmontowywać, gdy ważne jest zachowanie stanu
wprowadzanego tekstu. Panel główny i zagnieżdżone panele współdzielą `SidebarToggle` oraz
ostylowany `Scrollbar`; stylowanie paska przewijania dotyczy również zagnieżdżonych obszarów
przewijania dzięki bazowemu CSS biblioteki Prism. Na urządzeniach z precyzyjnym wskaźnikiem suwaki pojawiają się po najechaniu
lub skupieniu klawiatury wewnątrz regionu bez zmiany układu. Obsługa dotykowa utrzymuje
natywne kontrolki widoczne; tryb wymuszonych kolorów (forced-colors) zachowuje natywne kolory i wymiary.

Korzysta z natywnych kontrolek MUI oraz współdzielonego magazynu ustawień Prism, w tym z jego
mechanizmu awaryjnego przy błędach zapisu. Wnętrze panelu może zostać ponownie zamontowane przy przekroczeniu mobilnego
breakpointu; przenieś trwałe szkice i stan wyszukiwania do funkcji nadrzędnej.

`DashboardLayout.labels` lokalizuje otwieranie/zamykanie nawigacji, zwijanie/rozwijanie,
główny punkt orientacyjny (landmark) oraz link pominięcia (skip link). `slotProps.main.id` i `className` integrują się z
zarządzaniem fokusem i nawigacją po fragmentach w aplikacji. Jego szuflada mobilna zamyka się przy
rzeczywistej nawigacji routera; zwinięte pozycje zachowują dostępne nazwy oraz
wartości `aria-current`. Publiczna witryna i obszar roboczy powinny renderować osobne
szkielety, zamiast umieszczać pełną aplikację wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Szkielet konsoli administratora / operatora. Opakowuje swoje dzieci w
[`LayoutProvider`](#layoutprovider) i renderuje nagłówek oraz
pasek boczny (sidenav), górny pasek (topnav) lub oba — sterowane przez `initialConfig.navigationMenuType`
(domyślnie `'sidenav'`).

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

### Ograniczone obszary robocze {#bounded-workspaces}

Dla terminali, edytorów i konsol infrastruktury ustaw `contentMode="workspace"`. Szkielet używa `100dvh`, utrzymuje nagłówek i stopkę w dostępnej wysokości oraz nadaje głównemu regionowi `minHeight: 0` i ukryty overflow. Dzieci powinny używać rozmiarowania flex z `minHeight: 0` i `minWidth: 0`; przewijanie umieść na panelu, który za nie odpowiada. Aby przewijać zwykłe strony w tym samym szkielecie, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje normalne przewijanie strony dla pozostałych aplikacji.

### Propsy {#props}

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `children` | `ReactNode` | — | Zawartość strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub szkielet ograniczony do viewportu, którego panele same zarządzają przewijaniem |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (zobacz poniżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka w podziale na sloty (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w pasku bocznym (oraz jako lewy slot mobilnego nagłówka) |
| `footer` | `ReactNode` | — | Renderowane na dole głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz paska bocznego |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint, od którego wyświetla się desktopowy pasek boczny, a mobilna szuflada/przycisk menu są ukrywane |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant sidenav, kolor nawigacji, …) |
| `persistKey` | `string` | — | Po ustawieniu stan zwinięcia paska bocznego jest zapisywany w `localStorage` pod tym kluczem. Użyj unikalnego klucza dla każdego układu (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazuje propsy do `HeaderSection`; `main` akceptuje `{ sx, disablePadding, maxWidth }` |

**Nie** ma propsów `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Nagłówek buduje się przez
`headerSlots`; logo przekazuje się przez `logo`; nawigacja używa `navData`; a
widoczność elementów nawigacji określa się per element za pomocą `allowedRoles` /
`allowedPermissions` (zobacz [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Przycisk menu mobilnego jest automatyczny"}
Gdy pasek boczny jest aktywny, `DashboardLayout` wstrzykuje przycisk hamburgera
`<IconButton>` do `leftArea` nagłówka poniżej `layoutQuery` (przełącza
szufladę mobilną). Nie musisz dodawać go samodzielnie —
wszystko, co przekażesz w `headerSlots.leftArea`, renderuje się **po** nim.
:::

### `LayoutNavData` {#layoutnavdata}

Nawigacja to lista **sekcji**, z których każda ma opcjonalny podnagłówek
oraz listę elementów:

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

Pasek boczny i nawigacja górna podświetlają sekcję dla bieżącej ścieżki (`pathname`). Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Na przykład link do `/projects/reports/apps?stack=dev` pozostaje podświetlony na `/projects/reports/apps/dev/api`.

- **Dopasowanie dokładne (Exact match)** porównuje segmenty ścieżki po usunięciu zapytania (query), fragmentu oraz końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` w widoku ogólnym obszaru roboczego, aby otwarcie sekcji podrzędnej przeniosło tam podświetlenie.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Wpis pod `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywnym na `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.

Elementy z `children` renderują się jako grupy rozwijane w linii; element nadrzędny
pozostaje podświetlony, gdy aktywny jest jeden z jego potomków.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera
  `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba). Sidenav i
  combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują pasek
  `Topnav`.
- **Warianty paska bocznego (Sidenav)** — `initialConfig.sidenavVariant` przyjmuje `'default'`,
  `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`).
- **Responsywność** — na `layoutQuery` i powyżej wyświetla się desktopowy `Sidenav`,
  a główna zawartość jest przesunięta o szerokość szuflady; poniżej tego progu
  pasek boczny staje się szufladą `MobileSidenav` przełączaną przez wstrzyknięty
  przycisk menu w nagłówku.
- **Trwałość zwinięcia** — przełączenie zwinięcia zapisuje stan w magazynie ustawień
  pod kluczem `persistKey` (i odtwarza go przy montowaniu). Bez
  `persistKey` stan zwinięcia istnieje wyłącznie w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny
  `role="main"` oraz etykiety ARIA dla nagłówka / nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalny kontener z dopełnieniem dla zawartości renderowanej wewnątrz `<main>` panelu
(przydatny, gdy nie przekazujesz `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Gęstość układu {#layout-density}

Gęstość to ustawienie w magazynie ustawień Prism, a nie prop układu —
odczytuj i zapisuj ją za pomocą `useSettingsStore`:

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

`ComponentDensity` to `'compact' | 'standard' | 'comfortable'`. Tabele,
listy i formularze reagują na nią poprzez tokeny odstępów motywu.

## Układy uwierzytelniania {#auth-layouts}

Istnieją trzy szkielety uwierzytelniania. Dzielą wspólny wzorzec nagłówka z linkiem pomocy, ale
różnią się sposobem obramowania formularza. Żaden z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Wyśrodkowany formularz na karcie na subtelnym gradiencie — domyślny układ dla logowania /
rejestracji / resetu / weryfikacji.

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Komponent towarzyszący: `AuthCenteredContent` — samodzielny kontener karty
(`children`, `maxWidth = 420`, `sx`) do budowania własnego wyśrodkowanego szkieletu.

### `<AuthSplitLayout>` {#authsplitlayout}

Ekran dzielony: panel z ilustracją marki po lewej (ukrywany poniżej `md`),
formularz po prawej. Zawiera wbudowany link pomocy w nagłówku.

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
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

Panel z ilustracją jest ukrywany poniżej breakpointu `md`; formularz
zajmuje wtedy pełną szerokość. Komponenty towarzyszące `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) oraz `AuthSplitContent`
(`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ dzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalny szkielet z samym nagłówkiem z linkiem pomocy — dla stron błędów (404 /
500), stron konserwacji lub kompaktowych formularzy uwierzytelniania.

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Z `compact` zawartość jest wyśrodkowana w kolumnie o szerokości `448px`; w przeciwnym razie
wypełnia `<Container maxWidth={maxWidth}>`. Komponent towarzyszący:
`SimpleCompactContent` (`children` / `sx`) dla samego kompaktowego kontenera.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` montuje `LayoutProvider` automatycznie. Używaj go bezpośrednio
tylko wtedy, gdy budujesz własną powłokę typu dashboard z prymitywów
i potrzebujesz dostępu do konfiguracji układu oraz stanu nawigacji.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` przechowuje: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` oraz `compactLayout`.

### Hooki {#hooks}

| Hook | Zwracana wartość |
| ---- | ---------------- |
| `useLayoutContext()` | Pełny kontekst: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Rzuca wyjątek poza `LayoutProvider`. |
| `useLayoutConfig()` | Tylko bieżący obiekt `LayoutConfig`. |
| `useSidenavVisible()` | `true` dla `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` dla `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` dla podanej ścieżki (przekaż `useLocation().pathname` ze swojego routera). |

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

## Podstawowe prymitywy (własne powłoki) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Gdy żadna z gotowych powłok nie pasuje, złóż własną z podstawowych
prymitywów. Nie ma komponentu `<CoreLayout>` — `LayoutSection` pełni rolę
kontenera głównego, `HeaderSection` to nagłówek oparty na slotach, a `MainSection`
to element `<main>` z wewnętrznymi odstępami.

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

| Prop | Typ | Uwagi |
| ---- | --- | ----- |
| `headerSection` | `ReactNode` | Renderowana na górze |
| `sidebarSection` | `ReactNode` | Renderuje wiersz flex (pasek boczny + treść główna), gdy jest przekazana |
| `footerSection` | `ReactNode` | Renderowana u dołu głównej kolumny |
| `children` | `ReactNode` | Główna zawartość |
| `cssVars` | `Record<string, string \| number>` | Nadpisanie zmiennych CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje jedynie `children` oraz `sx` (kolumna flex `<main>` z wewnętrznymi odstępami).

### `HeaderSection` {#headersection}

Przyklejony (`sticky`), oparty na slotach komponent `AppBar` z efektem rozmycia
i cienia podczas przewijania. Używany wewnętrznie przez układy dashboardu oraz
układy uwierzytelniania (split/simple); można go też stosować samodzielnie.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` | — | Stylowanie poszczególnych slotów |
| `disableSticky` | `boolean` | `false` | Używa `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącza warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącza cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Opakowuje pasek narzędzi w `Container` o maksymalnej szerokości |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera, gdy `containerized` ma wartość `true` |
| `sx` | `SxProps<Theme>` | — | — |

Towarzyszący mu `HeaderToolbar` (`children` / `sx`) to sam pasek narzędzi
bez otoczki `AppBar`.

### `UserMenu` {#usermenu}

Rozwijane menu konta wyzwalane awatarem, zaprojektowane dla obszaru `rightArea` w nagłówku.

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (wymagane) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Każdy element `UserMenuItem` ma postać `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Łączenie układów w jednej aplikacji {#mixing-layouts-in-one-app}

Układy to po prostu komponenty opakowujące elementy tras — resztą zajmuje się react-router 7:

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

(`ConsoleShell` to wrapper dla `DashboardLayout` pokazany na górze
tej strony; renderuje on `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — kompozycje często umieszczane wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty używane w niestandardowych układach
- [Motyw](./theme.md) — tokeny gęstości i odstępów
