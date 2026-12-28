---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout, trzy układy uwierzytelniania oraz podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Układy {#layouts}

Układy to komponenty szkieletu strony — zarządzają jej ramą (paskiem bocznym, nagłówkiem, stopką) i osadzają w odpowiednim miejscu treść trasy (zazwyczaj `<Outlet />` z react-router).

Wszystko znajduje się pod **jedną** podścieżką: `@omnitron-dev/prism/layouts`. **Nie ma** głębokich importów takich jak `/layouts/dashboard`, `/layouts/auth` ani `/layouts/core` — mapa `exports` pakietu deklaruje wyłącznie `./layouts`, więc głębokie importy nie zostaną rozwiązane.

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

| Eksport | Opis |
| ------- | ---- |
| `DashboardLayout` | Pełny szkielet aplikacji — pasek boczny / górny pasek nawigacji / układ łączony + nagłówek + treść |
| `DashboardContent` | Opakowanie treści z odstępami wewnętrznymi do użycia wewnątrz `<main>` panelu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwijania oraz współdzielonym elementem sterującym na krawędzi |
| `Sidenav` / `MobileSidenav` | Pasek boczny dla wersji desktopowej / mobilnej (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Wyśrodkowany kafelkowy szkielet uwierzytelniania (logowanie / rejestracja / reset hasła) |
| `AuthSplitLayout` | Podzielony ekranowo szkielet uwierzytelniania (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalny szkielet uwierzytelniania / błędu / trybu konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu i stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne do budowania niestandardowych szkieletów |
| `HeaderSection` / `HeaderToolbar` | Przyklejony nagłówek oparty na slotach |
| `UserMenu` | Rozwijane menu konta z awatarem jako wyzwalaczem, przeznaczone dla slotu `rightArea` w nagłówku |

**Nie ma** jednego wspólnego komponentu `<AuthLayout>` (istnieje jedynie _typ_ `AuthLayoutProps` / `AuthLayoutVariant`), a także **nie ma** komponentu `<CoreLayout>` — minimalny szkielet buduje się z `LayoutSection` + `HeaderSection` lub sięga po `AuthSimpleLayout`.

## Nawigacja drugorzędna z `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego komponentu `DashboardLayout` dla całej aplikacji i umieść wewnątrz niego `PanelLayout` na potrzeby spisu zawartości korpusu, nawigacji po dokumentach, indeksów grafowych czy narzędzi administracyjnych. Każdy panel może zwijać się niezależnie. Główny edytor pozostaje zamontowany, gdy panel się zwija lub otwiera się jego mobilna szuflada. Wyrenderuj panel jako funkcję, aby zapewnić kompaktową nawigację przy jednoczesnym zachowaniu tego samego komponentu i jego stanu. Zwykły węzeł Reacta po zwinięciu pozostaje zamontowany, ale ukryty. Mobilne szuflady zachowują swoją zawartość pomiędzy kolejnymi otwarciami.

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

`PanelLayout` nie wymaga routera. `navigationKey` zamyka mobilną szufladę po zmianie wyboru przez aplikację nadrzędną; aplikacje oparte na trasach mogą przekazać `useLocation().key`. Nie resetuje to preferencji dla widoku desktopowego. Używaj osobnych wartości `persistKey` dla paska bocznego aplikacji oraz każdego rodzaju zagnieżdżonego panelu. Domyślny punkt przerwania dla desktopu to `md`, szerokość po rozwinięciu wynosi 264 px, a przesunięcie dla pozycji przyklejonej to 88 px. Kompaktowa szyna ma szerokość 64 px. Jej wysokość jest identyczna w obu trybach: domyślnie `calc(100dvh - (offset + 24px))`. W razie potrzeby nadpisz `height` dla osadzonych powierzchni, takich jak graf, a także `collapsedWidth`, `layoutQuery`, `width`, `offset` oraz `sx`. `DocSidebar` obsługuje `compact`, pełne etykiety podpowiedzi i dostępności, identyfikację aktywnego celu oraz opcjonalne wartości `shortLabel` dla elementów. Ukrywaj pomocnicze kontrolki wyszukiwania zamiast je odmontowywać, gdy ważne jest zachowanie wpisanego w nie stanu. Panel główny i zagnieżdżone panele współdzielą `SidebarToggle` oraz ostylowany zgodnie z motywem `Scrollbar`; stylizacja pasków przewijania obejmuje również zagnieżdżone obszary z przepełnieniem dzięki bazowym stylom CSS biblioteki Prism. Przy precyzyjnym urządzeniu wskazującym uchwyty pasków pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiatury wewnątrz obszaru, bez zmiany układu. Obsługa dotykowa pozostawia natywne kontrolki widoczne; tryb wymuszonych kolorów zachowuje natywne kolory i wymiary.

Wykorzystuje natywne kontrolki MUI oraz współdzielony magazyn ustawień Prism, wraz z jego mechanizmem awaryjnym na wypadek błędów zapisu. Zawartość panelu może zostać ponownie zamontowana po przekroczeniu mobilnego punktu przerwania; trwałe wersje robocze i stan wyszukiwania warto wynieść do funkcji nadrzędnej będącej ich właścicielem.

`DashboardLayout.labels` pozwala zlokalizować etykiety otwierania i zamykania nawigacji, zwijania i rozwijania, głównego punktu orientacyjnego oraz linku pominięcia nawigacji. `slotProps.main.id` i `className` integrują się z obsługą fokusu oraz nawigacją po fragmentach URL w aplikacji. Mobilna szuflada zamyka się przy faktycznej nawigacji routera; zwinięte pozycje zachowują dostępne nazwy i wartości `aria-current`. Publiczna strona internetowa i przestrzeń robocza powinny renderować oddzielne szkielety, zamiast umieszczać całą aplikację wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Szkielet konsoli administratora / operatora. Opakowuje swoje dzieci w [`LayoutProvider`](#layoutprovider) i renderuje nagłówek oraz pasek boczny, górny pasek nawigacji albo oba naraz — w zależności od `initialConfig.navigationMenuType` (domyślnie `'sidenav'`).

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

W przypadku terminali, edytorów i konsol infrastrukturalnych ustaw `contentMode="workspace"`. Szkielet wykorzystuje wysokość `100dvh`, mieści nagłówek i stopkę w dostępnej przestrzeni oraz nadaje obszarowi głównemu `minHeight: 0` i ukryte przepełnienie. Elementy podrzędne powinny korzystać z wymiarowania flex z `minHeight: 0` i `minWidth: 0`; przewijanie umieść w panelu, który za nie odpowiada. Aby przewijać zwykłe strony wewnątrz tego samego szkieletu, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje standardowe przewijanie strony dla pozostałych aplikacji.

### Propsy {#props}

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `children` | `ReactNode` | — | Treść strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub szkielet ograniczony do widoku, w którym panele same odpowiadają za przewijanie |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (patrz niżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka w podziale na sloty (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w pasku bocznym (oraz jako lewy slot nagłówka w wersji mobilnej) |
| `compactLogo` | `ReactNode` | — | Kompaktowe logo wyświetlane w zwiniętych / mini szynach nawigacji |
| `labels` | `Partial<DashboardLabels>` | — | Zlokalizowane etykiety dostępności dla kontrolek nawigacji szkieletu |
| `footer` | `ReactNode` | — | Renderowana u dołu głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz paska bocznego |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punkt przerwania, od którego w górę wyświetla się desktopowy pasek boczny, a mobilna szuflada i przycisk menu zostają ukryte |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant paska bocznego, kolor nawigacji, …) |
| `persistKey` | `string` | — | Gdy ustawione, stan zwinięcia paska bocznego jest zapisywany w `localStorage` pod tym kluczem. Użyj unikalnego klucza dla każdego układu (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazuje właściwości do `HeaderSection`; `main` przyjmuje `{ id, className, sx, disablePadding, maxWidth }` |

**Nie ma** propów `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. Nagłówek buduje się przez `headerSlots`, logo przekazuje się przez `logo`, nawigacja korzysta z `navData`, a widoczność poszczególnych pozycji nawigacji określa się na poziomie elementu za pomocą `allowedRoles` / `allowedPermissions` (zobacz [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Przycisk menu mobilnego jest dodawany automatycznie"}
Gdy pasek boczny jest aktywny, `DashboardLayout` wstrzykuje przycisk hamburgera `<IconButton>` do slotu `leftArea` nagłówka poniżej `layoutQuery` (przełącza on mobilną szufladę). Nie musisz dodawać go samodzielnie — wszystko, co przekażesz w `headerSlots.leftArea`, zostanie wyrenderowane **za** nim.
:::

### `LayoutNavData` {#layoutnavdata}

Nawigacja to lista **sekcji**, z których każda ma opcjonalny podnagłówek i listę pozycji:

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

Pasek boczny i górna nawigacja podświetlają sekcję odpowiadającą bieżącej ścieżce. Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Na przykład link do `/projects/reports/apps?stack=dev` pozostaje podświetlony na `/projects/reports/apps/dev/api`.

- **Dopasowanie dokładne** porównuje segmenty ścieżki po usunięciu parametrów zapytania, fragmentu i końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` w widoku przeglądu przestrzeni roboczej, aby otwarcie sekcji podrzędnej przeniosło podświetlenie na tę sekcję.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Pozycja w `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywną na `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.

Pozycje z `children` renderują się jako grupy rozwijane w linii; element nadrzędny pozostaje podświetlony, gdy aktywny jest jeden z jego elementów podrzędnych.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba naraz). Tryby sidenav i combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują pasek `Topnav`.
- **Warianty paska bocznego** — `initialConfig.sidenavVariant` przyjmuje `'default'`, `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsywność** — na poziomie `layoutQuery` i powyżej wyświetla się desktopowy `Sidenav`, a główna treść jest przesunięta o szerokość szuflady; poniżej tego progu pasek boczny zamienia się w szufladę `MobileSidenav`, przełączaną wstrzykniętym przyciskiem menu w nagłówku. `MobileSidenav` rozwiązuje punkty przerwania przez `useTheme()` (działając zarówno z własnym motywem, jak i domyślnym motywem MUI) i natychmiast zamyka każdą otwartą szufladę (`transitionDuration: 0`, zwalniając pułapkę fokusu modala i blokadę przewijania body), gdy okno poszerzy się do `layoutQuery` lub zmieni się trasa.
- **Trwałość stanu zwinięcia** — przełączenie zwinięcia zapisuje stan w magazynie ustawień pod kluczem `persistKey` (i odtwarza go przy montowaniu). Bez `persistKey` stan zwinięcia jest przechowywany wyłącznie w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny `role="main"` oraz etykiety ARIA dla nagłówka i nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalne opakowanie z odstępami wewnętrznymi dla treści renderowanej wewnątrz `<main>` panelu (przydatne, gdy nie przekazujesz `slotProps.main`):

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

Gęstość to ustawienie w magazynie ustawień Prism, a nie prop układu — odczytuj i zapisuj je za pomocą `useSettingsStore`:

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

Dostępne są trzy powłoki uwierzytelniania. Dzielą ten sam wzorzec nagłówka z linkiem pomocy, ale różnią się sposobem oprawienia formularza. Żadna z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formularz wyśrodkowany na karcie z subtelnym gradientem w tle — domyślny wybór dla logowania, rejestracji, resetowania hasła i weryfikacji.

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

Komponent towarzyszący: `AuthCenteredContent` — samodzielny wrapper karty (`children`, `maxWidth = 420`, `sx`) do budowania własnej wyśrodkowanej powłoki.

### `<AuthSplitLayout>` {#authsplitlayout}

Podzielony ekran: panel z firmową ilustracją po lewej (ukrywany poniżej breakpointu `md`), formularz po prawej. Zawiera wbudowany link pomocy w nagłówku.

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

Panel z ilustracją jest ukrywany poniżej breakpointu `md`; formularz zajmuje wtedy całą szerokość. Komponenty towarzyszące `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) oraz `AuthSplitContent` (`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ dzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalistyczna powłoka z samym nagłówkiem z linkiem pomocy — przeznaczona dla stron błędów (404 / 500), stron prac technicznych lub kompaktowych formularzy uwierzytelniania.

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

Z włączoną opcją `compact` zawartość jest wyśrodkowana w kolumnie o szerokości `448px`; w przeciwnym razie wypełnia komponent `<Container maxWidth={maxWidth}>`. Komponent towarzyszący: `SimpleCompactContent` (`children` / `sx`) udostępniający sam kompaktowy wrapper.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` montuje `LayoutProvider` automatycznie. Używaj go bezpośrednio tylko wtedy, gdy budujesz własną powłokę w stylu dashboardu z prymitywów i potrzebujesz dostępu do konfiguracji układu oraz stanu nawigacji.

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

`LayoutConfig` przechowuje: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` oraz `compactLayout`.

### Hooki {#hooks}

| Hook | Zwracana wartość |
| ---- | ---------------- |
| `useLayoutContext()` | Pełny kontekst: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Rzuca wyjątek poza `LayoutProvider`. |
| `useLayoutConfig()` | Tylko bieżąca konfiguracja `LayoutConfig`. |
| `useSidenavVisible()` | `true` dla `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` dla `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` dla podanej ścieżki (przekaż `useLocation().pathname` z routera). |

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

Gdy żadna z gotowych powłok nie pasuje, złóż własną z podstawowych prymitywów. Nie ma komponentu `<CoreLayout>` — głównym kontenerem jest `LayoutSection`, nagłówkiem opartym na slotach jest `HeaderSection`, a `MainSection` to element `<main>` z dopełnieniem.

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
| `sidebarSection` | `ReactNode` | Renderuje wiersz flex z paskiem bocznym i treścią główną, gdy jest obecny |
| `footerSection` | `ReactNode` | Renderowany na dole głównej kolumny |
| `children` | `ReactNode` | Główna zawartość |
| `cssVars` | `Record<string, string \| number>` | Nadpisanie zmiennych CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje wyłącznie `children` + `sx` (kolumna flex `<main>` z dopełnieniem).

### `HeaderSection` {#headersection}

Przypięty, oparty na slotach komponent `AppBar` z efektem rozmycia i uniesienia podczas przewijania. Używany wewnętrznie przez układy dashboardu oraz dzielone i proste układy uwierzytelniania; nadaje się też do samodzielnego użycia.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` | — | Stylowanie każdego ze slotów |
| `disableSticky` | `boolean` | `false` | Używa `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącza warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącza cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Owija pasek narzędzi komponentem `Container` o maksymalnej szerokości |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera przy włączonym `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Komponent towarzyszący `HeaderToolbar` (`children` / `sx`) to sam pasek narzędzi bez wrappera `AppBar`.

### `UserMenu` {#usermenu}

Rozwijane menu konta wywoływane kliknięciem awatara, zaprojektowane dla slotu `rightArea` w nagłówku.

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

Każdy `UserMenuItem` ma postać `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Łączenie układów w jednej aplikacji {#mixing-layouts-in-one-app}

Układy to po prostu wrappery elementów tras — resztą zajmuje się react-router 7:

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

(`ConsoleShell` to wrapper `DashboardLayout` pokazany na górze tej strony; renderuje on `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — kompozyty często umieszczane wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty używane we własnych układach
- [Motyw](./theme.md) — tokeny gęstości i odstępów
