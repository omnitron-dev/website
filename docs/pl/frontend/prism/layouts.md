---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout, trzy układy uwierzytelniania oraz podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Układy {#layouts}

Układy to komponenty powłoki strony (page shell) — zarządzają jej stałą oprawą (panelem bocznym, nagłówkiem, stopką) i osadzają treść trasy w wyznaczonym miejscu (zazwyczaj za pomocą `<Outlet />` z react-router).

Wszystko znajduje się pod **jedną** podścieżką `@omnitron-dev/prism/layouts`.
**Nie ma** głębokich importów takich jak `/layouts/dashboard`, `/layouts/auth` ani `/layouts/core` — mapa `exports` pakietu deklaruje wyłącznie `./layouts`, więc głębokie importy nie zostaną rozwiązane.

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
| `DashboardLayout` | Pełna powłoka aplikacji — nawigacja boczna (`sidenav`) / górna (`topnav`) / mieszana (`combo`) + nagłówek + treść |
| `DashboardContent` | Opakowanie treści z odstępami wewnętrznymi do użycia wewnątrz elementu `<main>` pulpitu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwinięcia i współdzielonym przyciskiem na krawędzi |
| `Sidenav` / `MobileSidenav` | Panel boczny w wersji desktopowej / mobilnej (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Powłoka uwierzytelniania z wyśrodkowaną kartą (logowanie / rejestracja / reset hasła) |
| `AuthSplitLayout` | Powłoka uwierzytelniania z podzielonym ekranem (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalna powłoka dla ekranów uwierzytelniania, błędów i trybu konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu oraz stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne do budowy niestandardowych powłok |
| `HeaderSection` / `HeaderToolbar` | Przyklejony nagłówek oparty na slotach |
| `UserMenu` | Rozwijane menu konta wyzwalane awatarem w obszarze `rightArea` nagłówka |
| `LayoutGlobalStyles` | Pomocnik globalnych zmiennych CSS układu (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` jest wewnętrznym komponentem renderowanym przez `DashboardLayout` dla trybów `'topnav'` i `'combo'` i nie jest eksportowany z `@omnitron-dev/prism/layouts`.)

**Nie ma** jednego komponentu `<AuthLayout>` (istnieją wyłącznie _typy_ `AuthLayoutProps` / `AuthLayoutVariant`) i **nie ma** komponentu `<CoreLayout>` — minimalną powłokę składa się z `LayoutSection` + `HeaderSection` albo korzysta z `AuthSimpleLayout`.

## Nawigacja pomocnicza z `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego komponentu `DashboardLayout` dla całej aplikacji i umieść w nim `PanelLayout` na potrzeby spisu treści korpusu, nawigacji po dokumentacji, indeksów grafu czy narzędzi administracyjnych.
Każdy panel może zwijać się niezależnie. Główny edytor pozostaje zamontowany, gdy panel się zwija lub otwiera się jego szuflada mobilna. Przekaż panel jako funkcję renderującą, aby zapewnić kompaktową nawigację przy jednoczesnym zachowaniu tego samego komponentu i jego stanu.
Zwykły węzeł Reacta pozostaje zamontowany, lecz ukryty po zwinięciu. Szuflady mobilne zachowują swoją zawartość pomiędzy otwarciami.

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

`PanelLayout` nie wymaga routera. `navigationKey` zamyka szufladę mobilną po zmianie wyboru przez komponent nadrzędny; aplikacje oparte na routingu mogą przekazać `useLocation().key`. Nie resetuje to preferencji dla widoku desktopowego. Używaj odrębnych wartości `persistKey` dla głównego paska bocznego aplikacji oraz każdego rodzaju zagnieżdżonego panelu.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (wymagane) | Zawartość nawigacji pomocniczej |
| `title` | `string` | — (wymagane) | Tytuł nagłówka panelu i szuflady mobilnej |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (wymagane) | Etykiety dostępności dla kontrolek |
| `children` | `ReactNode` | — (wymagane) | Główna zawartość obszaru roboczego |
| `defaultCollapsed` | `boolean` | `false` | Początkowy stan zwinięcia na desktopie |
| `persistKey` | `string` | — | Opcjonalny klucz zapisu w magazynie ustawień |
| `navigationKey` | `string \| number` | — | Zamyka szufladę mobilną po zmianie wartości |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Szerokość rozwiniętego i kompaktowego paska (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Nadpisanie dla osadzonych powierzchni, takich jak graf |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktopowy przełączający między stałym paskiem a szufladą mobilną |
| `offset` | `number` | `88` | Górny odstęp przyklejenia (px) |
| `sx` | `SxProps<Theme>` | — | Style zewnętrznego kontenera |

`DocSidebar` obsługuje tryb `compact`, pełne etykiety podpowiedzi (tooltip) i dostępności, identyfikację aktywnego elementu docelowego oraz opcjonalne wartości `shortLabel` pozycji.
Ukrywaj pomocnicze kontrolki wyszukiwania zamiast je odmontowywać, jeśli zależy Ci na zachowaniu stanu pola tekstowego. Pulpit i zagnieżdżone panele współdzielą `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) oraz ostylowany `Scrollbar`; stylowanie paska przewijania dotyczy również zagnieżdżonych obszarów przewijania dzięki bazowym stylom CSS biblioteki Prism. Na urządzeniach z precyzyjnym wskaźnikiem uchwyty przewijania pojawiają się po najechaniu kursorem lub ustawieniu fokusu klawiatury wewnątrz obszaru, bez zmiany układu strony. Obsługa dotykowa utrzymuje widoczność natywnych kontrolek, a tryb wymuszonych kolorów (forced-colors) zachowuje natywne kolory i wymiary.

Komponent korzysta z natywnych kontrolek MUI oraz współdzielonego magazynu ustawień Prism, wraz z jego mechanizmem awaryjnym na wypadek błędu zapisu. Zawartość panelu może zostać ponownie zamontowana po przekroczeniu mobilnego breakpointu; trwałe wersje robocze i stan wyszukiwania warto przenieść wyżej, do komponentu zarządzającego daną funkcją.

`DashboardLayout.labels` lokalizuje otwieranie i zamykanie nawigacji, zwijanie i rozwijanie, główny punkt orientacyjny (`main`) oraz link pominięcia nawigacji (skip link). `slotProps.main.id` i `className` integrują się z obsługą fokusu oraz nawigacją po fragmentach adresu w aplikacji. Szuflada mobilna zamyka się przy rzeczywistej zmianie trasy w routerze; zwinięte elementy docelowe zachowują nazwy dla technologii asystujących oraz wartości `aria-current`. Publiczna witryna i obszar roboczy powinny renderować osobne powłoki zamiast umieszczać całą aplikację wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Powłoka konsoli administratora / operatora. Opakowuje swoje elementy potomne w
[`LayoutProvider`](#layoutprovider) i renderuje nagłówek wraz z
panelem bocznym (sidenav), górną nawigacją (topnav) lub obydwoma — zależnie od `initialConfig.navigationMenuType`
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

Dla terminali, edytorów i konsol infrastruktury ustaw `contentMode="workspace"`. Powłoka używa `100dvh`, utrzymuje nagłówek i stopkę w dostępnej wysokości oraz nadaje głównej sekcji `minHeight: 0` i ukryty overflow. Elementy potomne powinny używać elastycznego wymiarowania (flex) z `minHeight: 0` i `minWidth: 0`; przewijanie należy umieścić na panelu, który za nie odpowiada. Aby przewijać zwykłe strony wewnątrz tej samej powłoki, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje normalne przewijanie strony dla pozostałych aplikacji.

### Właściwości {#props}

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Zawartość strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub powłoka ograniczona do viewportu, w której panele same obsługują przewijanie |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (zobacz poniżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka dla poszczególnych slotów (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w desktopowym panelu bocznym oraz w nagłówku mobilnej szuflady (przekaż `headerSlots.leftArea`, aby wyświetlić logo w górnym pasku nagłówka) |
| `compactLogo` | `ReactNode` | — | Kompaktowe logo wyświetlane w zwiniętych / miniaturowych paskach nawigacji |
| `labels` | `Partial<DashboardLabels>` | — | Zlokalizowane etykiety dostępności dla kontrolek nawigacji powłoki |
| `footer` | `ReactNode` | — | Renderowana na dole głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz panelu bocznego |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint, przy którym i powyżej którego widoczny jest desktopowy panel boczny, a mobilna szuflada i przycisk menu są ukrywane |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant panelu bocznego, kolor nawigacji, …) |
| `persistKey` | `string` | — | Po ustawieniu stan zwinięcia panelu bocznego jest utrwalany w `localStorage` pod tym kluczem. Użyj unikalnego klucza dla każdego układu (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazuje właściwości do `HeaderSection`; `main` akceptuje `{ id, className, sx, disablePadding, maxWidth }` |

Nie ma właściwości `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Nagłówek buduje się za pomocą
`headerSlots`, logo przekazuje się przez `logo`, a nawigacja używa `navData`.
Wstępnie przefiltruj `navData` pod kątem widoczności wynikającej z ról i uprawnień przed przekazaniem go do
`DashboardLayout` (domyślne elementy `Sidenav` / `Topnav` nie ewaluują automatycznie
`allowedRoles` ani `allowedPermissions`; zobacz
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Przycisk menu mobilnego jest dodawany automatycznie"}
Gdy panel boczny jest aktywny, `DashboardLayout` wstrzykuje przycisk hamburgera
`<IconButton>` do `leftArea` nagłówka poniżej `layoutQuery` (przełącza
on mobilną szufladę). Nie musisz dodawać go samodzielnie —
wszystko, co przekażesz w `headerSlots.leftArea`, jest renderowane **za** nim.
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

Nawigacja boczna i górna wyróżniają sekcję dla bieżącej ścieżki (`pathname`). Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Na przykład link do `/projects/reports/apps?stack=dev` pozostaje wyróżniony na stronie `/projects/reports/apps/dev/api`.

- **Dokładne dopasowanie** porównuje segmenty ścieżki po usunięciu zapytania (query), fragmentu oraz końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` w widoku ogólnym przestrzeni roboczej, aby otwarcie podsekcji przeniosło tam wyróżnienie.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Wpis w `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywnym na `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` i `external` to
pola metadanych na poziomie typów w `LayoutNavItem` w wersji `v0.4.43`: wbudowane
komponenty renderujące elementy `Sidenav`, `MobileSidenav` i `Topnav` renderują płaskie elementy i
**nie** rozwijają `children`, nie ewaluują `allowedRoles`/`allowedPermissions` ani nie
renderują automatycznie atrybutów `badge`/`external`. Wstępnie przefiltruj `navData` według
ról/uprawnień użytkownika przed przekazaniem do `DashboardLayout` albo zbuduj
niestandardowy `Sidenav` za pomocą `renderNavItem` oraz `useNavActive(pathname).isNestedActive`,
gdy potrzebujesz zagnieżdżonych rozwijanych grup.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera
  `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba). Sidenav i
  combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują
  pasek `Topnav`.
- **Warianty panelu bocznego** — `initialConfig.sidenavVariant` przyjmuje `'default'`,
  `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). W `v0.4.43` wariant `'stacked'` dostosowuje wyłącznie szerokość szuflady
  (nie renderuje dwukolumnowego paska pomocniczego).
- **Responsywność** — przy i powyżej `layoutQuery` wyświetlany jest desktopowy `Sidenav`,
  a główna treść jest przesunięta o szerokość szuflady; poniżej tego progu
  panel boczny staje się szufladą `MobileSidenav` przełączaną przez wstrzyknięty
  przycisk menu w nagłówku. `MobileSidenav` rozwiązuje breakpointy przez
  `useTheme()` (działając zarówno z niestandardowym motywem, jak i z domyślnym motywem MUI),
  zamyka się z `transitionDuration: 0` (natychmiast zwalniając modalną
  pułapkę fokusu i blokadę przewijania `body`), gdy viewport rozszerzy się do
  `layoutQuery` lub aktywne jest `prefers-reduced-motion`, oraz zamyka się normalnie
  przy zmianie trasy na urządzeniach mobilnych.
- **Utrwalanie zwinięcia** — przełączenie zwinięcia zapisuje stan w magazynie ustawień
  pod kluczem `persistKey` (i odtwarza go przy montowaniu). Bez
  `persistKey` stan zwinięcia istnieje tylko w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny
  `role="main"` oraz etykiety ARIA dla nagłówka i nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalny kontener z dopełnieniem dla treści renderowanych wewnątrz `<main>` panelu
(przydatny, gdy nie przekazujesz `slotProps.main`):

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

Gęstość jest ustawieniem w magazynie ustawień Prism, a nie właściwością układu —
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

Dostępne są trzy powłoki uwierzytelniania. `AuthSplitLayout` i `AuthSimpleLayout` współdzielą
nagłówek z linkiem pomocy (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), natomiast
`AuthCenteredLayout` renderuje jedynie opcjonalne logo w rogu i wyśrodkowaną kartę.
Żaden z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formularz wyśrodkowany na karcie na subtelnym gradiencie — domyślny wybór dla logowania /
rejestracji / resetowania hasła / weryfikacji.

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

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Komponent towarzyszący: `AuthCenteredContent` — samodzielny kontener karty
(`children`, `maxWidth = 420`, `sx`) do komponowania własnej wyśrodkowanej powłoki.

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

| Właściwość | Typ | Domyślnie |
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

Panel z ilustracją jest ukrywany poniżej breakpointu `md`; formularz
zajmuje wtedy pełną szerokość. Komponenty towarzyszące `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) i `AuthSplitContent`
(`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ podzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalna powłoka z samym nagłówkiem z linkiem pomocy — dla stron błędów (404 /
500), stron prac technicznych lub kompaktowych formularzy uwierzytelniania.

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

| Właściwość | Typ | Domyślnie |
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

Z włączonym `compact` treść jest wyśrodkowana w kolumnie o szerokości `448px`; w przeciwnym razie
wypełnia `<Container maxWidth={maxWidth}>`. Komponent towarzyszący:
`SimpleCompactContent` (`children` / `sx`) dla samego kompaktowego kontenera.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` montuje `LayoutProvider` automatycznie. Używaj go bezpośrednio
tylko wtedy, gdy budujesz z prymitywów niestandardową powłokę w stylu panelu
i potrzebujesz dostępu do konfiguracji układu oraz stanu nawigacji.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Właściwość | Typ | Domyślnie |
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
| `useLayoutConfig()` | Tylko bieżąca konfiguracja `LayoutConfig`. |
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

## Podstawowe prymitywy (niestandardowe powłoki) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Gdy żadna z gotowych powłok nie odpowiada Twoim potrzebom, stwórz własną z podstawowych
prymitywów. Nie istnieje komponent `<CoreLayout>` — `LayoutSection` pełni rolę kontenera
głównego, `HeaderSection` jest nagłówkiem opartym na slotach, a `MainSection` to
element `<main>` z wewnętrznym dopełnieniem (padding).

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
| `sidebarSection` | `ReactNode` | Gdy jest obecny, renderuje wiersz flex dla paska bocznego i sekcji głównej |
| `footerSection` | `ReactNode` | Renderowany na dole głównej kolumny |
| `children` | `ReactNode` | Główna treść |
| `cssVars` | `Record<string, string \| number>` | Nadpisuje zmienne CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje jedynie `children` oraz `sx` (kolumna flex `<main>` z dopełnieniem).

### `HeaderSection` {#headersection}

Przypięty komponent `AppBar` oparty na slotach, z efektem rozmycia i cienia podczas przewijania.
Używany wewnętrznie przez układ panelu oraz układy uwierzytelniania (podzielony i prosty); może być również stosowany samodzielnie.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` + `toolbar` | — | Stylowanie każdego slotu, kontenera lub paska narzędzi |
| `disableSticky` | `boolean` | `false` | Używa `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącza warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącza cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Opakowuje pasek narzędzi w komponent `Container` z maksymalną szerokością |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera, gdy aktywne jest `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Towarzyszący komponent `HeaderToolbar` (`children` / `sx`) to sam pasek narzędzi
bez otaczającego elementu `AppBar`.

### `UserMenu` {#usermenu}

Rozwijane menu konta aktywowane przez awatar, zaprojektowane dla obszaru `rightArea` w nagłówku.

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Każdy obiekt `UserMenuItem` ma postać `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Łączenie układów w jednej aplikacji {#mixing-layouts-in-one-app}

Układy to po prostu komponenty opakowujące elementy tras — resztą zajmuje się react-router 7.
Gdy używasz `AuthGuard` oraz `GuestGuard` z `@omnitron-dev/prism/auth` (lub
`@omnitron-dev/prism/blocks`), przekaż swój hook `useAuth`; jeśli zamiast tego zaimportujesz
guardy powiązane z kontekstem z `@omnitron-dev/netron-react/auth`, hook `useAuth`
jest odczytywany z `<AuthProvider>` automatycznie:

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

(`ConsoleShell` to komponent opakowujący `DashboardLayout` pokazany na początku
tej strony; renderuje on `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — złożone komponenty często umieszczane wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty wykorzystywane w niestandardowych układach
- [Motyw](./theme.md) — tokeny gęstości i odstępów
