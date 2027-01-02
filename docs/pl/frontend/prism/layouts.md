---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout + trzy układy uwierzytelniania + podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "6ba4e211322b19dc"
---

# Układy {#layouts}

Układy to komponenty szkieletu strony — odpowiadają za obramowanie interfejsu (pasek boczny,
nagłówek, stopkę) i osadzają zawartość trasy (zazwyczaj
`<Outlet />` z react-router).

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
| `DashboardLayout` | Pełny szkielet aplikacji — nawigacja boczna / górna / tryb łączony + nagłówek + zawartość |
| `DashboardContent` | Kontener zawartości z dopełnieniem wewnętrznym do użycia wewnątrz `<main>` pulpitu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwinięcia i współdzieloną kontrolką krawędziową |
| `Sidenav` / `MobileSidenav` | Pasek boczny dla wersji desktopowej / mobilnej (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Szkielet uwierzytelniania z wyśrodkowaną kartą (logowanie / rejestracja / reset hasła) |
| `AuthSplitLayout` | Szkielet uwierzytelniania z podzielonym ekranem (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalny szkielet uwierzytelniania / błędów / konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu i stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne dla niestandardowych szkieletów |
| `HeaderSection` / `HeaderToolbar` | Przyklejany nagłówek oparty na slotach |
| `UserMenu` | Rozwijane menu konta wyzwalane awatarem dla obszaru `rightArea` w nagłówku |
| `LayoutGlobalStyles` | Pomocnik globalnych zmiennych CSS układu (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` jest wewnętrznym komponentem renderowanym przez `DashboardLayout` w trybach `'topnav'`
oraz `'combo'` i nie jest eksportowany z `@omnitron-dev/prism/layouts`.)

**Nie** ma jednego komponentu `<AuthLayout>` (istnieje jedynie _typ_
`AuthLayoutProps` / `AuthLayoutVariant`) i **nie** ma komponentu
`<CoreLayout>` — minimalny szkielet komponuje się z `LayoutSection` +
`HeaderSection` albo sięga po `AuthSimpleLayout`.

## Nawigacja drugorzędna z `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego komponentu `DashboardLayout` dla aplikacji i umieść wewnątrz niego `PanelLayout` na potrzeby
spisów treści korpusu, nawigacji po dokumentach, indeksów grafów czy narzędzi administracyjnych.
Każdy panel można zwijać niezależnie. Główny edytor pozostaje zamontowany, gdy
panel się zwija lub otwiera się jego mobilna szuflada. Wyrenderuj panel jako funkcję, aby
zapewnić kompaktową nawigację przy zachowaniu tego samego komponentu i jego stanu.
Zwykły węzeł Reacta pozostaje zamontowany, ale ukryty po zwinięciu. Mobilne szuflady
zachowują swoją zawartość między otwarciami.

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

`PanelLayout` nie wymaga routera. `navigationKey` zamyka mobilną
szufladę po zmianie wyboru przez hosta; aplikacje oparte na trasach mogą przekazać
`useLocation().key`. Nie resetuje to preferencji na desktopie. Użyj różnych
wartości `persistKey` dla paska bocznego aplikacji oraz każdego rodzaju zagnieżdżonego panelu.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---------- | --- | --------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (wymagane) | Zawartość nawigacji drugorzędnej |
| `title` | `string` | — (wymagane) | Nagłówek panelu i tytuł mobilnej szuflady |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (wymagane) | Etykiety kontrolek dla ułatwień dostępu |
| `children` | `ReactNode` | — (wymagane) | Główna zawartość obszaru roboczego |
| `defaultCollapsed` | `boolean` | `false` | Początkowy stan zwinięcia na desktopie |
| `persistKey` | `string` | — | Opcjonalny klucz utrwalania w magazynie ustawień |
| `navigationKey` | `string` | — | Zamyka mobilną szufladę po zmianie |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Szerokość rozwiniętego i kompaktowego paska (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Nadpisanie dla osadzonych powierzchni, takich jak graf |
| `layoutQuery` | `Breakpoint` | `'md'` | Punkt przerwania na desktopie przełączający między stałym paskiem a mobilną szufladą |
| `offset` | `number` | `88` | Przesunięcie od góry w trybie przyklejonym (px) |
| `sx` | `SxProps<Theme>` | — | Style dla zewnętrznego kontenera |

`DocSidebar` obsługuje tryb `compact`, pełne etykiety podpowiedzi i ułatwień dostępu,
tożsamość aktywnego miejsca docelowego oraz opcjonalne wartości `shortLabel` dla elementów.
Ukrywaj pomocnicze kontrolki wyszukiwania zamiast je odmontowywać, gdy zachowanie ich
stanu wprowadzania ma znaczenie. Pulpit i zagnieżdżone panele współdzielą `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) oraz
stylowany zgodnie z motywem `Scrollbar`; stylowanie pasków przewijania dotyczy również zagnieżdżonych obszarów
przepełnienia poprzez bazowe style CSS Prism. Na precyzyjnym urządzeniu wskazującym suwaki pojawiają się po najechaniu kursorem
lub po przeniesieniu fokusa klawiatury do wnętrza obszaru, bez zmiany układu. Obsługa dotykowa utrzymuje
natywne kontrolki jako widoczne; tryb wymuszonych kolorów zachowuje natywne kolory i wymiary.

Komponent korzysta z natywnych kontrolek MUI i współdzielonego magazynu ustawień Prism, w tym jego
mechanizmu awaryjnego na wypadek błędów zapisu. Zawartość panelu może zostać ponownie zamontowana po przekroczeniu
mobilnego punktu przerwania; przenieś trwałe szkice i stan wyszukiwania do funkcji będącej właścicielem widoku.

`DashboardLayout.labels` lokalizuje otwieranie/zamykanie nawigacji, zwijanie/rozwijanie,
główny punkt orientacyjny oraz link pomijający. `slotProps.main.id` i `className` integrują się z
zarządzaniem fokusem i nawigacją po fragmentach w aplikacji. Jego mobilna szuflada zamyka się przy
faktycznej nawigacji routera; zwinięte miejsca docelowe zachowują dostępne nazwy oraz
wartości `aria-current`. Publiczna witryna internetowa i przestrzeń robocza powinny renderować osobne
szkielety, zamiast umieszczać całą aplikację wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Powłoka konsoli administratora / operatora. Opakowuje elementy potomne w [`LayoutProvider`](#layoutprovider) i renderuje nagłówek oraz nawigację boczną (sidenav), górną (topnav) lub obie — sterowane przez `initialConfig.navigationMenuType` (domyślnie `'sidenav'`).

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

### Ograniczone obszary robocze {#bounded-workspaces}

Dla terminali, edytorów i konsol infrastrukturalnych ustaw `contentMode="workspace"`. Powłoka używa `100dvh`, utrzymuje nagłówek i stopkę w dostępnej wysokości oraz nadaje głównemu obszarowi `minHeight: 0` i ukryty overflow. Elementy potomne powinny używać elastycznego wymiarowania (flex) z `minHeight: 0` i `minWidth: 0`; przewijanie należy umieścić na panelu, który za nie odpowiada. Aby przewijać zwykłe strony wewnątrz tej samej powłoki, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje standardowe przewijanie strony dla innych aplikacji.

### Właściwości (props) {#props}

| Prop | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Zawartość strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub powłoka ograniczona do widocznego obszaru (viewport), której panele same obsługują przewijanie |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (patrz niżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka w podziale na sloty (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w desktopowej nawigacji bocznej i w nagłówku szuflady mobilnej (przekaż `headerSlots.leftArea`, aby wyświetlić logo na górnym pasku nagłówka) |
| `compactLogo` | `ReactNode` | — | Kompaktowe logo wyświetlane w zwiniętych / wąskich (mini) paskach nawigacji |
| `labels` | `Partial<DashboardLabels>` | — | Zlokalizowane etykiety dostępności dla kontrolek nawigacji powłoki |
| `footer` | `ReactNode` | — | Renderowana na dole głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz nawigacji bocznej |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punkt przerwania (breakpoint), od którego wyświetla się desktopowa nawigacja boczna, a szuflada mobilna i przycisk menu zostają ukryte |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant sidenav, kolor nawigacji, …) |
| `persistKey` | `string` | — | Gdy jest ustawiony, stan zwinięcia nawigacji bocznej zapisuje się w `localStorage` pod tym kluczem. Użyj unikalnego klucza dla każdego układu (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazywany jest do `HeaderSection`; `main` akceptuje `{ id, className, sx, disablePadding, maxWidth }` |

Nie ma tu **żadnego** propa `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Nagłówek buduje się za pomocą
`headerSlots`, logo przekazuje się przez `logo`, a nawigacja korzysta z `navData`.
Przefiltruj `navData` pod kątem widoczności ról/uprawnień przed przekazaniem
go do `DashboardLayout` (domyślne elementy `Sidenav` / `Topnav` nie sprawdzają
automatycznie `allowedRoles` ani `allowedPermissions`; zobacz
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Przycisk menu mobilnego jest automatyczny"}
Gdy aktywna jest nawigacja boczna, `DashboardLayout` wstrzykuje przycisk
hamburgera `<IconButton>` do `leftArea` nagłówka poniżej `layoutQuery` (przełącza
on szufladę mobilną). Nie musisz dodawać go samodzielnie —
wszystko, co przekażesz w `headerSlots.leftArea`, wyrenderuje się **za** nim.
:::

### `LayoutNavData` {#layoutnavdata}

Nawigacja jest listą **sekcji**, z których każda ma opcjonalny podnagłówek
oraz listę elementów:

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

Nawigacja boczna i górna wyróżniają sekcję dla bieżącej ścieżki (`pathname`). Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Na przykład link do `/projects/reports/apps?stack=dev` pozostaje podświetlony na `/projects/reports/apps/dev/api`.

- **Dokładne dopasowanie** porównuje segmenty ścieżki po usunięciu zapytania (query), fragmentu oraz końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` w widoku przeglądu przestrzeni roboczej, aby otwarcie sekcji podrzędnej przenosiło podświetlenie właśnie do niej.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Wpis pod `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywnym pod `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.
- **`current`** (`'page' | 'location' | false`) pozwala wyborowi ustalonemu przez router nadpisać wbudowane dopasowanie ścieżek (oraz ustawić `aria-current`) spójnie w `Sidenav`, `MobileSidenav` i `Topnav`.
- **`LayoutNavSection.collapsible: true`** zwija nieaktywne wieloelementowe sekcje deklarujące `subheader` w `Sidenav` i `MobileSidenav` (współdzieląc stan otwarcia w `LayoutContext`); aktywna sekcja, sekcje jednoelementowe oraz kompaktowy pasek wyłącznie z ikonami pozostają rozwinięte.

`children`, `allowedRoles`, `allowedPermissions`, `badge` i `external` to w wersji
`v0.4.49` pola metadanych na poziomie typów w `LayoutNavItem`: wbudowane renderery
elementów `Sidenav`, `MobileSidenav` i `Topnav` renderują płaską listę pozycji
i **nie** rozwijają `children`, nie ewaluują `allowedRoles`/`allowedPermissions`
ani nie renderują automatycznie atrybutów `badge`/`external`. Przefiltruj `navData`
według ról/uprawnień użytkownika przed przekazaniem go do `DashboardLayout` albo
zbuduj własny `Sidenav` z użyciem `renderNavItem` i `useNavActive(pathname).isNestedActive`,
gdy potrzebujesz zagnieżdżonych rozwijanych grup.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera
  `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba). Warianty sidenav
  i combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują
  pasek `Topnav`.
- **Warianty nawigacji bocznej (Sidenav)** — `initialConfig.sidenavVariant` to `'default'`,
  `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). W wersji `v0.4.49` `'stacked'` dostosowuje wyłącznie
  szerokość szuflady (nie renderuje dwukolumnowego paska pomocniczego).
- **Responsywność** — od `layoutQuery` wzwyż wyświetla się desktopowy `Sidenav`,
  a główna treść jest odsunięta o szerokość szuflady; poniżej tego progu
  pasek boczny staje się szufladą `MobileSidenav` przełączaną przez wstrzyknięty
  przycisk menu w nagłówku. `MobileSidenav` rozwiązuje punkty przerwania poprzez
  `useTheme()` (działając zarówno z własnym motywem, jak i domyślnym motywem
  MUI), zamyka się z `transitionDuration: 0` (natychmiast zwalniając modalną
  pułapkę fokusu i blokadę przewijania `body`), gdy obszar widoczny rozszerzy się do
  `layoutQuery` lub aktywne jest `prefers-reduced-motion`, oraz zamyka się normalnie
  przy zmianie trasy na urządzeniach mobilnych.
- **Trwałość stanu zwinięcia** — przełączenie zwinięcia zapisuje stan w magazynie
  ustawień pod kluczem `persistKey` (i odtwarza go przy zamontowaniu). Bez
  `persistKey` stan zwinięcia istnieje wyłącznie w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny
  (landmark) `role="main"` oraz etykiety ARIA dla nagłówka / nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalny kontener z dopełnieniem (padding) dla treści renderowanych wewnątrz
`<main>` panelu (przydatny, gdy nie przekazujesz `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Typ | Domyślnie |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Gęstość układu {#layout-density}

Gęstość jest ustawieniem w magazynie ustawień Prism, a nie propem układu —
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
listy i formularze reagują na tę wartość poprzez tokeny odstępów motywu.

## Układy uwierzytelniania {#auth-layouts}

Dostępne są trzy powłoki uwierzytelniania. `AuthSplitLayout` i `AuthSimpleLayout`
współdzielą nagłówek z linkiem pomocy (`showHelp`, `helpUrl`, `helpText`, `settingsButton`),
podczas gdy `AuthCenteredLayout` renderuje jedynie opcjonalne logo w rogu i wyśrodkowaną kartę.
Żadna z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Wyśrodkowana karta z formularzem na subtelnym gradiencie — domyślny układ dla
logowania / rejestracji / resetowania / weryfikacji.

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
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Komponent towarzyszący: `AuthCenteredContent` — samodzielny kontener karty
(`children`, `maxWidth = 420`, `sx`) do budowania własnej wyśrodkowanej powłoki.

### `<AuthSplitLayout>` {#authsplitlayout}

Podzielony ekran: panel z markową ilustracją po lewej (ukryty poniżej `md`),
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

Panel z ilustracją jest ukryty poniżej punktu przerwania `md`; formularz
zajmuje wówczas pełną szerokość. Komponenty towarzyszące `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) oraz `AuthSplitContent`
(`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ podzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalistyczna powłoka z samym nagłówkiem zawierającym link pomocy — do stron
błędów (404 / 500), stron konserwacyjnych lub kompaktowych formularzy uwierzytelniania.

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

Z ustawieniem `compact` treść jest wyśrodkowana w kolumnie o szerokości `448px`;
w przeciwnym razie wypełnia `<Container maxWidth={maxWidth}>`. Komponent towarzyszący:
`SimpleCompactContent` (`children` / `sx`) dla samego kompaktowego kontenera.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` montuje `LayoutProvider` automatycznie. Używaj go bezpośrednio
tylko wtedy, gdy budujesz własną powłokę w stylu panelu administracyjnego z prymitywów
i potrzebujesz dostępu do konfiguracji układu oraz stanu nawigacji.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Typ | Domyślnie |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` przechowuje: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` oraz `compactLayout`.

### Hooki {#hooks}

| Hook | Zwracana wartość |
| ---- | ------- |
| `useLayoutContext()` | Pełny kontekst: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Rzuca wyjątek poza `LayoutProvider`. |
| `useLayoutConfig()` | Wyłącznie bieżąca konfiguracja `LayoutConfig`. |
| `useSidenavVisible()` | `true` dla `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` dla `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` dla podanej ścieżki pathname (przekaż `useLocation().pathname` ze swojego routera). |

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

## Podstawowe prymitywy (niestandardowe powłoki) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Gdy żadna z gotowych powłok nie pasuje, zbuduj własną z podstawowych
prymitywów. Nie ma `<CoreLayout>` — `LayoutSection` jest kontenerem
głównym (renderuje już `<Box component="main">` dla swoich `children`),
a `HeaderSection` to nagłówek oparty na slotach. `MainSection` również
renderuje `<Box component="main">` z dopełnieniem, więc używaj go jako
alternatywnego samodzielnego punktu orientacyjnego `<main>` poza
`LayoutSection`, zamiast zagnieżdżać `<MainSection>` wewnątrz
`LayoutSection` (co utworzyłoby zagnieżdżone elementy `<main>`).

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

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Renderowany na górze |
| `sidebarSection` | `ReactNode` | Gdy jest obecny, renderuje wiersz flex z paskiem bocznym i sekcją główną |
| `footerSection` | `ReactNode` | Renderowany na dole głównej kolumny |
| `children` | `ReactNode` | Główna zawartość |
| `cssVars` | `Record<string, string \| number>` | Nadpisanie zmiennych CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje jedynie `children` + `sx` (kolumna flex `<main>` z dopełnieniem).

### `HeaderSection` {#headersection}

Przyklejony, oparty na slotach `AppBar` z efektem rozmycia i uniesienia
przy przewijaniu. Używany wewnętrznie przez układ panelu oraz dzielone/proste
układy uwierzytelniania; nadaje się też do samodzielnego użycia.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` + `toolbar` | — | Stylowanie każdego slotu, kontenera lub paska narzędzi |
| `disableSticky` | `boolean` | `false` | Użyj `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącza warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącza cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Opakowuje pasek narzędzi w `Container` o maksymalnej szerokości |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera, gdy włączone jest `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Towarzyszący `HeaderToolbar` (`children` / `sx`) to czysty pasek narzędzi
bez opakowania `AppBar`.

### `UserMenu` {#usermenu}

Rozwijane menu konta wyzwalane awatarem, zaprojektowane dla obszaru `rightArea` nagłówka.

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

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (wymagane) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Każdy `UserMenuItem` ma postać `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Łączenie układów w jednej aplikacji {#mixing-layouts-in-one-app}

Układy to po prostu wrappery elementów tras — react-router 7 zajmuje się resztą.
Gdy używasz `AuthGuard` i `GuestGuard` z `@omnitron-dev/prism/auth` (lub
`@omnitron-dev/prism/blocks`), przekaż swój hook `useAuth`; jeśli zamiast tego
zaimportujesz strażniki powiązane z kontekstem z `@omnitron-dev/netron-react/auth`,
`useAuth` jest odczytywany z `<AuthProvider>` automatycznie:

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

(`ConsoleShell` to wrapper `DashboardLayout` pokazany na górze tej
strony; renderuje `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — komponenty złożone, które często znajdują się wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty używane w niestandardowych układach
- [Motyw](./theme.md) — tokeny gęstości / odstępów
