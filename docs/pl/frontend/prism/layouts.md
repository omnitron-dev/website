---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout + trzy układy uwierzytelniania + podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Układy {#layouts}

Układy (layouts) to komponenty powłoki strony — zarządzają elementami ramowymi (panelem bocznym, nagłówkiem, stopką) i osadzają zawartość trasy (zazwyczaj `<Outlet />` z react-router).

Wszystko znajduje się pod **jedną** podścieżką `@omnitron-dev/prism/layouts`. **Nie ma** głębokich importów `/layouts/dashboard`, `/layouts/auth` ani `/layouts/core` — mapa `exports` pakietu deklaruje wyłącznie `./layouts`, więc głębokie importy nie zostaną rozwiązane.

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
| ------ | ---------- |
| `DashboardLayout` | Pełna powłoka aplikacji — sidenav / topnav / combo + nagłówek + zawartość |
| `DashboardContent` | Wrapper z dopełnieniem dla zawartości używanej wewnątrz `<main>` panelu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwinięcia i współdzieloną kontrolką krawędziową |
| `Sidenav` / `MobileSidenav` | Pasek boczny na desktop / urządzenia mobilne (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Powłoka uwierzytelniania z wyśrodkowaną kartą (logowanie / rejestracja / reset hasła) |
| `AuthSplitLayout` | Powłoka uwierzytelniania z podzielonym ekranem (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalna powłoka uwierzytelniania / błędu / konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu + stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne dla niestandardowych powłok |
| `HeaderSection` / `HeaderToolbar` | Przyklejony nagłówek oparty na slotach |
| `UserMenu` | Menu rozwijane konta wyzwalane awatarem dla `rightArea` nagłówka |

**Nie ma** pojedynczego komponentu `<AuthLayout>` (istnieje jedynie _typ_ `AuthLayoutProps` / `AuthLayoutVariant`) i **nie ma** `<CoreLayout>` — minimalną powłokę buduje się z `LayoutSection` + `HeaderSection` albo sięga się po `AuthSimpleLayout`.

## Nawigacja drugorzędna za pomocą `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego `DashboardLayout` w aplikacji i umieść wewnątrz niego `PanelLayout` dla spisu treści korpusu, nawigacji po dokumentach, indeksów grafów lub narzędzi administracyjnych. Każdy panel można zwijać niezależnie. Główny edytor pozostaje zamontowany, gdy panel się zwija lub otwiera się jego szuflada mobilna. Wyrenderuj panel jako funkcję, aby zapewnić kompaktową nawigację przy zachowaniu tego samego komponentu i jego stanu. Zwykły węzeł Reacta pozostaje zamontowany, ale ukryty po zwinięciu. Szuflady mobilne zachowują swoje ciało pomiędzy kolejnymi otwarciami.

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

`PanelLayout` nie wymaga routera. `navigationKey` zamyka szufladę mobilną po zmianie wyboru przez hosta; aplikacje oparte na routingu mogą przekazać `useLocation().key`. Nie resetuje to preferencji na desktopie. Używaj odrębnych wartości `persistKey` dla paska bocznego aplikacji oraz każdego rodzaju zagnieżdżonego panelu. Domyślny punkt przerwania dla desktopu to `md`, szerokość po rozwinięciu wynosi 264 px, a przesunięcie przyklejenia (sticky offset) to 88 px. Kompaktowa szyna ma szerokość 64 px. Jej wysokość jest identyczna w obu trybach: domyślnie `calc(100dvh - (offset + 24px))`. Nadpisz `height` dla osadzonych powierzchni, takich jak graf, a w razie potrzeby także `collapsedWidth`, `layoutQuery`, `width`, `offset` i `sx`. `DocSidebar` obsługuje tryb `compact`, pełne etykiety podpowiedzi/dostępności, tożsamość aktywnego celu oraz opcjonalne wartości `shortLabel` dla elementów. Ukrywaj pomocnicze kontrolki wyszukiwania zamiast je odmontowywać, gdy liczy się zachowanie stanu pola wprowadzania. Panel główny i zagnieżdżone panele współdzielą `SidebarToggle` oraz motywowany `Scrollbar`; stylowanie paska przewijania dotyczy również zagnieżdżonych obszarów z przepełnieniem poprzez bazę CSS pakietu Prism. W przypadku precyzyjnego wskaźnika suwaki pojawiają się po najechaniu kursorem lub uzyskaniu fokusu z klawiatury wewnątrz regionu bez zmiany układu. Obsługa dotykowa utrzymuje natywne kontrolki widoczne; tryb forced-colors zachowuje natywne kolory i wymiary.

Wykorzystuje natywne kontrolki MUI oraz współdzielony magazyn ustawień Prism, włącznie z mechanizmem awaryjnym na wypadek błędu pamięci masowej. Ciało panelu może zostać ponownie zamontowane podczas przekraczania mobilnego punktu przerwania; trwałe szkice i stan wyszukiwania należy przenieść do funkcji nadrzędnej.

`DashboardLayout.labels` lokalizuje otwieranie/zamykanie nawigacji, zwijanie/rozwijanie, główny punkt orientacyjny oraz link pomijający. `slotProps.main.id` i `className` integrują się z obsługą fokusu oraz nawigacją po fragmentach aplikacji. Jego szuflada mobilna zamyka się przy faktycznej nawigacji routera; zwinięte cele zachowują nazwy dostępnościowe oraz wartości `aria-current`. Publiczna strona internetowa i przestrzeń robocza powinny renderować osobne powłoki zamiast umieszczania całej aplikacji wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Powłoka konsoli administratora / operatora. Opakowuje swoje dzieci w [`LayoutProvider`](#layoutprovider) i renderuje nagłówek oraz sidenav, topnav lub oba — sterowane przez `initialConfig.navigationMenuType` (domyślnie `'sidenav'`).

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

### Ograniczone przestrzenie robocze {#bounded-workspaces}

W przypadku terminali, edytorów i konsol infrastrukturalnych ustaw `contentMode="workspace"`. Powłoka wykorzystuje `100dvh`, utrzymuje nagłówek i stopkę w dostępnej wysokości oraz nadaje głównemu regionowi `minHeight: 0` i ukrywa przepełnienie. Elementy potomne powinny używać rozmiarowania flex z `minHeight: 0` oraz `minWidth: 0`; przewijanie umieść w panelu, który za nie odpowiada. Aby przewijać zwykłe strony wewnątrz tej samej powłoki, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje standardowe przewijanie strony dla innych aplikacji.

### Właściwości (Props) {#props}

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Zawartość strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub powłoka ograniczona do widoku, której panele same obsługują przewijanie |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (patrz niżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka dla każdego slotu (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w sidenav (oraz jako lewy slot mobilnego nagłówka) |
| `footer` | `ReactNode` | — | Renderowane na dole głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punkt przerwania, od którego w górę wyświetla się desktopowy sidenav, a mobilna szuflada/przycisk menu są ukryte |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant sidenav, kolor nawigacji, …) |
| `persistKey` | `string` | — | Po ustawieniu stan zwinięcia sidenav jest zapisywany w `localStorage` pod tym kluczem. Użyj unikalnego klucza na układ (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazuje do `HeaderSection`; `main` przyjmuje `{ sx, disablePadding, maxWidth }` |

**Nie ma** właściwości `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Nagłówek komponuje się przez `headerSlots`; logo przekazuje się przez `logo`; nawigacja korzysta z `navData`; a widoczność elementów nawigacji określa się dla każdego elementu z osobna za pomocą `allowedRoles` / `allowedPermissions` (zobacz [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Przycisk menu mobilnego jest automatyczny"}
Gdy sidenav jest aktywny, `DashboardLayout` wstrzykuje hamburgerowy `<IconButton>` do `leftArea` nagłówka poniżej `layoutQuery` (przełącza on szufladę mobilną). Nie musisz dodawać go samodzielnie — wszystko, co przekażesz w `headerSlots.leftArea`, wyrenderuje się **za** nim.
:::

### `LayoutNavData` {#layoutnavdata}

Nawigacja to lista **sekcji**, z których każda ma opcjonalny podnagłówek i listę elementów:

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

Pasek boczny oraz górna nawigacja podświetlają sekcję dla bieżącej ścieżki (`pathname`). Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Przykładowo link do `/projects/reports/apps?stack=dev` pozostaje podświetlony na `/projects/reports/apps/dev/api`.

- **Dokładne dopasowanie** porównuje segmenty ścieżki po usunięciu zapytania (query), fragmentu oraz końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` na przeglądzie przestrzeni roboczej, aby otwarcie sekcji podrzędnej przenosiło tam podświetlenie.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Wpis w `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywny na `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.

Elementy posiadające `children` renderują się jako grupy rozwijane w linii; element nadrzędny pozostaje podświetlony, gdy aktywny jest którykolwiek z jego elementów podrzędnych.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba). Sidenav i combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują pasek `Topnav`.
- **Warianty sidenav** — `initialConfig.sidenavVariant` przyjmuje wartość `'default'`, `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsywność** — od `layoutQuery` w górę wyświetla się desktopowy `Sidenav`, a główna zawartość jest przesunięta o szerokość szuflady; poniżej tego progu pasek boczny staje się szufladą `MobileSidenav` przełączaną przez wstrzyknięty przycisk menu w nagłówku. `MobileSidenav` rozwiązuje punkty przerwania poprzez `useTheme()` (działając zarówno z niestandardowym motywem, jak i z domyślnym motywem MUI) i natychmiast zamyka otwartą szufladę (`transitionDuration: 0`, zwalniając pułapkę fokusu modala oraz blokadę przewijania `body`), gdy okno widoku rozszerzy się do `layoutQuery` lub zmieni się trasa.
- **Trwałość stanu zwinięcia** — przełączenie zwinięcia zapisuje się w magazynie ustawień pod kluczem `persistKey` (i jest przywracane przy montowaniu). Bez `persistKey` stan zwinięcia istnieje wyłącznie w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny `role="main"` oraz etykiety ARIA dla nagłówka / nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalny wrapper z dopełnieniem dla zawartości renderowanej wewnątrz `<main>` panelu (przydatny, gdy nie przekazujesz `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Gęstość układu {#layout-density}

Gęstość jest ustawieniem w magazynie ustawień Prism, a nie właściwością układu — odczytuj/zapisuj ją za pomocą `useSettingsStore`:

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

`ComponentDensity` to `'compact' | 'standard' | 'comfortable'`. Tabele, listy i formularze reagują na nią poprzez tokeny odstępów motywu.

## Układy uwierzytelniania {#auth-layouts}

Dostępne są trzy szkielety uwierzytelniania. Współdzielą wzorzec nagłówka z linkiem pomocy, ale różnią się sposobem oprawy formularza. Żaden z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formularz wyśrodkowany w karcie na subtelnym gradiencie — domyślny wybór dla ekranów logowania, rejestracji, resetowania hasła i weryfikacji.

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

| Prop | Typ | Wartość domyślna |
| ---- | --- | ---------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Komponent towarzyszący: `AuthCenteredContent` — samodzielny kontener karty (`children`, `maxWidth = 420`, `sx`) do budowania własnego wyśrodkowanego szkieletu.

### `<AuthSplitLayout>` {#authsplitlayout}

Podzielony ekran: panel z markową ilustracją po lewej stronie (ukrywany poniżej progu `md`), formularz po prawej. Zawiera wbudowany link pomocy w nagłówku.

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

| Prop | Typ | Wartość domyślna |
| ---- | --- | ---------------- |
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

Panel z ilustracją jest ukrywany poniżej punktu przerwania `md`; formularz zajmuje wtedy pełną szerokość. Komponenty towarzyszące `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) oraz `AuthSplitContent` (`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ dzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalny szkielet zawierający wyłącznie nagłówek z linkiem pomocy — przeznaczony dla stron błędów (404 / 500), stron prac konserwacyjnych lub kompaktowych formularzy uwierzytelniania.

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

| Prop | Typ | Wartość domyślna |
| ---- | --- | ---------------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Z właściwością `compact` zawartość jest wyśrodkowana w kolumnie o szerokości `448px`; w przeciwnym razie wypełnia komponent `<Container maxWidth={maxWidth}>`. Komponent towarzyszący: `SimpleCompactContent` (`children` / `sx`) zapewniający sam kompaktowy kontener.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` automatycznie montuje `LayoutProvider`. Używaj go bezpośrednio tylko wtedy, gdy budujesz własny szkielet w stylu panelu administracyjnego z prymitywów i potrzebujesz dostępu do konfiguracji układu oraz stanu nawigacji.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Typ | Wartość domyślna |
| ---- | --- | ---------------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` przechowuje: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` oraz `compactLayout`.

### Hooki {#hooks}

| Hook | Zwracana wartość |
| ---- | ---------------- |
| `useLayoutContext()` | Pełny kontekst: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Rzuca błąd poza `LayoutProvider`. |
| `useLayoutConfig()` | Wyłącznie bieżący obiekt `LayoutConfig`. |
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

## Podstawowe prymitywy (niestandardowe szkielety) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Gdy żaden z gotowych szkieletów nie pasuje, złóż własny z podstawowych prymitywów. Nie ma komponentu `<CoreLayout>` — `LayoutSection` stanowi główny kontener, `HeaderSection` to nagłówek oparty na slotach, a `MainSection` to element `<main>` z wewnętrznym odstępem.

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
| `headerSection` | `ReactNode` | Renderowany na górze |
| `sidebarSection` | `ReactNode` | Gdy obecny, renderuje elastyczny wiersz panel boczny + główna zawartość |
| `footerSection` | `ReactNode` | Renderowany na dole głównej kolumny |
| `children` | `ReactNode` | Główna zawartość |
| `cssVars` | `Record<string, string \| number>` | Nadpisanie zmiennych CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje wyłącznie `children` i `sx` (kolumna flex `<main>` z odstępem wewnętrznym).

### `HeaderSection` {#headersection}

Przyklejony (`sticky`), oparty na slotach komponent `AppBar` z efektem rozmycia i cienia podczas przewijania. Używany wewnętrznie przez układ panelu oraz układy uwierzytelniania split/simple; może być też stosowany samodzielnie.

| Prop | Typ | Wartość domyślna | Uwagi |
| ---- | --- | ---------------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` | — | Stylowanie poszczególnych slotów |
| `disableSticky` | `boolean` | `false` | Użyj `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącz warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącz cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Owiń pasek narzędzi w `Container` o maksymalnej szerokości |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera przy `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Komponent towarzyszący `HeaderToolbar` (`children` / `sx`) to sam pasek narzędzi bez kontenera `AppBar`.

### `UserMenu` {#usermenu}

Rozwijane menu konta wyzwalane awatarem, zaprojektowane dla slotu `rightArea` w nagłówku.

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

| Prop | Typ | Wartość domyślna |
| ---- | --- | ---------------- |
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

Układy są po prostu kontenerami dla elementów tras — react-router 7 zajmuje się resztą:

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

(`ConsoleShell` to wrapper oparty na `DashboardLayout` pokazany na górze tej strony; renderuje `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — komponenty złożone często umieszczane wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty używane w niestandardowych układach
- [Motyw](./theme.md) — tokeny gęstości i odstępów
