---
sidebar_position: 4
id: "pl/frontend/prism/layouts"
slug: "/pl/docs/frontend/prism/layouts"
title: "Układy"
description: "DashboardLayout + trzy układy uwierzytelniania + podstawowe prymitywy układów."
locale: "pl"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "a5981d95f8a67612"
---

# Układy {#layouts}

Układy (layouts) to komponenty szkieletu strony — zarządzają elementami otaczającymi
(paskiem bocznym, nagłówkiem, stopką) i osadzają treść trasy (zazwyczaj
`<Outlet />` z react-router).

Wszystko znajduje się pod **jedną** podścieżką `@omnitron-dev/prism/layouts`.
**Nie ma** głębokich importów takich jak `/layouts/dashboard`, `/layouts/auth` ani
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

| Eksport | Przeznaczenie |
| ------- | ------------- |
| `DashboardLayout` | Pełny szkielet aplikacji — pasek boczny / górny pasek nawigacji / tryb łączony + nagłówek + treść |
| `DashboardContent` | Kontener treści z dopełnieniem do użycia wewnątrz `<main>` panelu |
| `PanelLayout` / `SidebarToggle` | Zagnieżdżona nawigacja z niezależnym stanem zwijania i współdzielonym przyciskiem krawędziowym |
| `Sidenav` / `MobileSidenav` | Pasek boczny w wersji desktopowej / mobilnej (renderowany przez `DashboardLayout`) |
| `AuthCenteredLayout` | Wyśrodkowany szkielet uwierzytelniania oparty na karcie (logowanie / rejestracja / reset hasła) |
| `AuthSplitLayout` | Szkielet uwierzytelniania z podzielonym ekranem (ilustracja + formularz) |
| `AuthSimpleLayout` | Minimalny szkielet uwierzytelniania / błędu / trybu konserwacji |
| `LayoutProvider` | Dostawca kontekstu przechowujący konfigurację układu oraz stan nawigacji |
| `LayoutSection` / `MainSection` | Prymitywy strukturalne dla własnych szkieletów |
| `HeaderSection` / `HeaderToolbar` | Przyklejony (sticky) nagłówek oparty na slotach |
| `UserMenu` | Rozwijane menu konta wyzwalane awatarem, przeznaczone do obszaru `rightArea` nagłówka |
| `LayoutGlobalStyles` | Moduł pomocniczy dla globalnych zmiennych CSS układu (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` jest wewnętrznym komponentem renderowanym przez `DashboardLayout` dla trybów `'topnav'`
oraz `'combo'` i nie jest eksportowany z `@omnitron-dev/prism/layouts`.)

Nie istnieje **żaden** pojedynczy komponent `<AuthLayout>` (jedynie _typy_
`AuthLayoutProps` / `AuthLayoutVariant`), a także **nie ma** komponentu
`<CoreLayout>` — minimalny szkielet buduje się z `LayoutSection` +
`HeaderSection` albo używa się `AuthSimpleLayout`.

## Dodatkowa nawigacja z `<PanelLayout>` {#secondary-navigation-with-panellayout}

Użyj jednego `DashboardLayout` dla całej aplikacji i umieść wewnątrz niego `PanelLayout` na potrzeby
spisu treści korpusu, nawigacji po dokumentach, indeksów grafów lub narzędzi administracyjnych.
Każdy panel może zwijać się niezależnie. Główny edytor pozostaje zamontowany, gdy
panel się zwija lub otwiera się jego mobilna szuflada. Wyrenderuj panel jako funkcję, aby
zapewnić kompaktową nawigację przy zachowaniu tego samego komponentu i jego stanu.
Zwykły węzeł Reacta pozostaje zamontowany, ale ukryty po zwinięciu. Mobilne szuflady
zachowują swoją zawartość pomiędzy kolejnymi otwarciami.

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
szufladę po zmianie wyboru przez aplikację nadrzędną; aplikacje oparte na trasach mogą przekazać
`useLocation().key`. Nie resetuje to preferencji dla wersji desktopowej. Używaj odrębnych
wartości `persistKey` dla paska bocznego aplikacji oraz każdego rodzaju zagnieżdżonego panelu.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (wymagany) | Treść dodatkowej nawigacji |
| `title` | `string` | — (wymagany) | Nagłówek panelu i tytuł mobilnej szuflady |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (wymagany) | Etykiety dostępności dla elementów sterujących |
| `children` | `ReactNode` | — (wymagany) | Główna zawartość obszaru roboczego |
| `defaultCollapsed` | `boolean` | `false` | Początkowy stan zwinięcia na desktopie |
| `persistKey` | `string` | — | Opcjonalny klucz utrwalania w magazynie ustawień |
| `navigationKey` | `string \| number` | — | Zamyka mobilną szufladę po zmianie wartości |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Szerokości rozwiniętego i kompaktowego paska (w px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Nadpisanie dla osadzonych powierzchni, takich jak graf |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktopowy rozróżniający stały pasek od mobilnej szuflady |
| `offset` | `number` | `88` | Górny odstęp przyklejenia sticky (w px) |
| `sx` | `SxProps<Theme>` | — | Style dla zewnętrznego kontenera |

`DocSidebar` obsługuje tryb `compact`, pełne etykiety podpowiedzi i dostępności,
identyfikację aktywnego celu oraz opcjonalne wartości `shortLabel` dla elementów.
Ukrywaj pomocnicze kontrolki wyszukiwania zamiast ich odmontowywać, jeśli zależy Ci na zachowaniu
wpisanego w nie tekstu. Panel główny i zagnieżdżone panele współdzielą `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) oraz
ostylowany zgodnie z motywem komponent `Scrollbar`; stylowanie pasków przewijania dotyczy również zagnieżdżonych obszarów
z przepełnieniem poprzez bazowy CSS pakietu Prism. W przypadku precyzyjnego urządzenia wskazującego suwaki pojawiają się po najechaniu kursorem
lub uzyskaniu fokusu klawiatury wewnątrz obszaru, bez zmiany układu. Obsługa dotykowa utrzymuje
natywne kontrolki w stanie widocznym; tryb wymuszonych kolorów (forced-colors) zachowuje natywne kolory i wymiary.

Wykorzystuje natywne kontrolki MUI oraz współdzielony magazyn ustawień Prism, w tym jego
mechanizm awaryjny na wypadek błędu pamięci masowej. Zawartość panelu może zostać ponownie zamontowana przy przekroczeniu mobilnego
breakpointu; trwałe wersje robocze i stan wyszukiwania warto wynieść do funkcji będącej właścicielem widoku.

`DashboardLayout.labels` odpowiada za lokalizację otwierania/zamykania nawigacji, zwijania/rozwijania,
głównego punktu orientacyjnego (landmark) oraz linku pominięcia. `slotProps.main.id` i `className` integrują się z
obsługą fokusu oraz nawigacją po fragmentach w aplikacji. Mobilna szuflada zamyka się podczas
faktycznej nawigacji routera; zwinięte pozycje zachowują nazwy dostępne dla czytników ekranu oraz
wartości `aria-current`. Publiczna strona internetowa i przestrzeń robocza aplikacji powinny renderować oddzielne
szkielety, zamiast umieszczać całą aplikację wewnątrz ograniczonego kontenera marketingowego.

## `<DashboardLayout>` {#dashboardlayout}

Powłoka konsoli administratora / operatora. Opakowuje swoje dzieci w
[`LayoutProvider`](#layoutprovider) i renderuje nagłówek oraz
panel boczny (`sidenav`), górną nawigację (`topnav`) albo oba te elementy — zgodnie z wartością `initialConfig.navigationMenuType`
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

W przypadku terminali, edytorów i konsol infrastrukturalnych ustaw `contentMode="workspace"`. Powłoka wykorzystuje `100dvh`, utrzymuje nagłówek i stopkę w dostępnej wysokości oraz nadaje głównemu obszarowi `minHeight: 0` i ukryty overflow. Elementy podrzędne powinny używać elastycznego rozmiaru (flex) z `minHeight: 0` oraz `minWidth: 0`; przewijanie należy umieścić na panelu, który za nie odpowiada. Aby przewijać zwykłe strony wewnątrz tej samej powłoki, użyj `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Domyślny tryb `document` zachowuje standardowe przewijanie strony dla innych aplikacji.

### Właściwości {#props}

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `children` | `ReactNode` | — | Zawartość strony (Twój `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Przepływ dokumentu lub powłoka ograniczona do widoku (viewportu), której panele same obsługują przewijanie |
| `navData` | `LayoutNavData` | — | Drzewo nawigacji — `LayoutNavSection[]` (zobacz poniżej) |
| `headerSlots` | `HeaderSlots` | — | Zawartość nagłówka dla poszczególnych slotów (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo wyświetlane w panelu bocznym na desktopie oraz w nagłówku szuflady mobilnej (przekaż `headerSlots.leftArea`, aby wyświetlić logo w górnym pasku nagłówka) |
| `compactLogo` | `ReactNode` | — | Kompaktowe logo wyświetlane w zwiniętych / miniaturowych paskach nawigacji |
| `labels` | `Partial<DashboardLabels>` | — | Zlokalizowane etykiety dostępności dla kontrolek nawigacji powłoki |
| `footer` | `ReactNode` | — | Renderowane u dołu głównej kolumny |
| `sidenavFooter` | `ReactNode` | — | Zawartość stopki przypięta wewnątrz panelu bocznego |
| `layoutQuery` | `Breakpoint` | `'lg'` | Punkt przerwania (breakpoint), od którego wzwyż wyświetla się panel boczny dla desktopu, a ukrywa szuflada mobilna / przycisk menu |
| `initialConfig` | `Partial<LayoutConfig>` | — | Początkowa konfiguracja układu (typ nawigacji, wariant panelu bocznego, kolor nawigacji, …) |
| `persistKey` | `string` | — | Gdy jest ustawiony, stan zwinięcia panelu bocznego jest zapisywany w `localStorage` pod tym kluczem. Użyj unikalnego klucza dla każdego układu (np. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` przekazuje właściwości do `HeaderSection`; `main` akceptuje `{ id, className, sx, disablePadding, maxWidth }` |

Nie ma właściwości `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. Nagłówek komponuje się przez
`headerSlots`, logo przekazuje się przez `logo`, a nawigacja korzysta z `navData`.
Wstępnie przefiltruj `navData` pod kątem widoczności ról/uprawnień przed przekazaniem go do
`DashboardLayout` (domyślne elementy `Sidenav` / `Topnav` nie ewaluują
`allowedRoles` ani `allowedPermissions` automatycznie; zobacz
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Mobilny przycisk menu jest automatyczny"}
Gdy panel boczny jest aktywny, `DashboardLayout` wstrzykuje przycisk hamburgera
`<IconButton>` do `leftArea` nagłówka poniżej `layoutQuery` (przełącza
on szufladę mobilną). Nie musisz dodawać go samodzielnie —
wszystko, co przekażesz w `headerSlots.leftArea`, renderuje się **po** nim.
:::

### `LayoutNavData` {#layoutnavdata}

Nawigacja jest listą **sekcji**, z których każda ma opcjonalny podnagłówek (`subheader`)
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

Panel boczny oraz górna nawigacja podświetlają sekcję odpowiadającą bieżącej ścieżce (`pathname`). Od wersji Prism 0.4.15 link wewnętrzny może zawierać filtr lub fragment i nadal oznaczać swoją sekcję jako aktywną. Przykładowo link do `/projects/reports/apps?stack=dev` pozostaje podświetlony na ścieżce `/projects/reports/apps/dev/api`.

- **Dokładne dopasowanie** porównuje segmenty ścieżki po usunięciu zapytania (query), fragmentu oraz końcowego ukośnika.
- **`deepMatch`** domyślnie dopasowuje również ścieżki podrzędne. Użyj `deepMatch: false` w widoku przeglądu obszaru roboczego, aby otwarcie sekcji podrzędnej przeniosło tam podświetlenie.
- **`selectionPrefix`** dodaje dosłowny prefiks dla alternatywnego adresu URL. Wpis dla `/communities` może użyć `selectionPrefix: '/c/'`, aby pozostać aktywnym pod `/c/opensource`. Końcowy ukośnik odróżnia ten prefiks od `/calendar`.
- **`current`** (`'page' | 'location' | false`) pozwala dopasowaniu wyznaczonemu przez router nadpisać wbudowane dopasowywanie ścieżek (oraz ustawić `aria-current`) spójnie w `Sidenav`, `MobileSidenav` i `Topnav`.
- **`LayoutNavSection.collapsible: true`** zwija nieaktywne sekcje wieloelementowe deklarujące `subheader` w `Sidenav` i `MobileSidenav` (współdzieląc stan otwarcia w `LayoutContext`); aktywna sekcja, sekcje jednoelementowe oraz kompaktowy pasek samych ikon pozostają rozwinięte.

`children`, `allowedRoles`, `allowedPermissions`, `badge` i `external` to
pola metadanych na poziomie typów w `LayoutNavItem` w wersji `v0.4.45`: wbudowane
komponenty renderujące elementy `Sidenav`, `MobileSidenav` i `Topnav` renderują płaskie elementy i
**nie** rozwijają `children`, nie ewaluują `allowedRoles`/`allowedPermissions` ani nie
renderują automatycznie atrybutów `badge`/`external`. Wstępnie przefiltruj `navData` według
ról/uprawnień użytkownika przed przekazaniem go do `DashboardLayout` albo zbuduj
niestandardowy `Sidenav` za pomocą `renderNavItem` i `useNavActive(pathname).isNestedActive`,
gdy potrzebujesz zagnieżdżonych, rozwijanych grup.

### Zachowanie {#behaviour}

- **Typ nawigacji** — `initialConfig.navigationMenuType` wybiera
  `'sidenav'` (domyślnie), `'topnav'` lub `'combo'` (oba). Sidenav i
  combo renderują `Sidenav` + `MobileSidenav`; topnav i combo renderują
  pasek `Topnav`.
- **Warianty panelu bocznego** — `initialConfig.sidenavVariant` przyjmuje `'default'`,
  `'mini'` lub `'stacked'`; szerokości pochodzą z `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). W `v0.4.45` `'stacked'` dostosowuje wyłącznie szerokość szuflady
  (nie renderuje dwukolumnowego paska pomocniczego).
- **Responsywność** — od `layoutQuery` wzwyż wyświetla się desktopowy `Sidenav`,
  a główna zawartość jest przesunięta o szerokość szuflady; poniżej tego progu
  panel boczny staje się szufladą `MobileSidenav` przełączaną przez wstrzyknięty
  przycisk menu w nagłówku. `MobileSidenav` rozwiązuje punkty przerwania poprzez
  `useTheme()` (działając zarówno z własnym motywem, jak i domyślnym motywem
  MUI), zamyka się z `transitionDuration: 0` (natychmiast zwalniając
  pułapkę fokusu modalu oraz blokadę przewijania `body`), gdy okno przeglądarki rozszerzy się do
  `layoutQuery` lub aktywne jest `prefers-reduced-motion`, i zamyka się normalnie
  przy zmianie trasy na urządzeniach mobilnych.
- **Trwałość zwinięcia** — przełączenie zwinięcia zapisuje stan w magazynie ustawień (settings store)
  pod kluczem `persistKey` (i odtwarza go przy montowaniu). Bez
  `persistKey` stan zwinięcia jest przechowywany wyłącznie w pamięci.
- **Dostępność** — renderuje `SkipLink` do `#main-content`, punkt orientacyjny (landmark)
  `role="main"` oraz etykiety ARIA dla nagłówka / nawigacji.

### `DashboardContent` {#dashboardcontent}

Opcjonalny wrapper z dopełnieniem (paddingiem) dla treści renderowanej wewnątrz
`<main>` panelu (przydatny, gdy nie przekazujesz `slotProps.main`):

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

Gęstość to ustawienie w magazynie ustawień Prism, a nie właściwość układu —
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
`AuthCenteredLayout` renderuje jedynie opcjonalne logo w rogu oraz wyśrodkowaną kartę.
Żadna z nich nie wymaga `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formularz wyśrodkowany na karcie na subtelnym gradiencie — domyślny układ do logowania /
rejestracji / resetu hasła / weryfikacji.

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

Komponent towarzyszący: `AuthCenteredContent` — samodzielny wrapper karty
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

Panel z ilustracją jest ukryty poniżej punktu przerwania `md`; formularz
zajmuje wtedy pełną szerokość. Komponenty towarzyszące `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) oraz `AuthSplitContent`
(`children` / `maxWidth` / `sx`) pozwalają złożyć własny układ podzielony.

### `<AuthSimpleLayout>` {#authsimplelayout}

Minimalistyczna powłoka zawierająca jedynie nagłówek z linkiem pomocy — dla stron błędów (404 /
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

Z opcją `compact` zawartość jest wyśrodkowana w kolumnie o szerokości `448px`; w przeciwnym razie
wypełnia `<Container maxWidth={maxWidth}>`. Komponent towarzyszący:
`SimpleCompactContent` (`children` / `sx`) dla samego kompaktowego wrappera.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` montuje `LayoutProvider` automatycznie. Używaj go bezpośrednio
wyłącznie wtedy, gdy budujesz własną powłokę w stylu panelu z prymitywów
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

## Podstawowe prymitywy (niestandardowe powłoki) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Gdy żadna z gotowych powłok nie odpowiada wymaganiom, skomponuj własną z
podstawowych prymitywów. Nie ma tu `<CoreLayout>` — `LayoutSection` stanowi
główny kontener, `HeaderSection` to nagłówek oparty na slotach, a `MainSection`
jest elementem `<main>` z dopełnieniem.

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
| `headerSection` | `ReactNode` | Renderowana u góry |
| `sidebarSection` | `ReactNode` | Gdy jest podana, renderuje wiersz flex dla paska bocznego i głównej zawartości |
| `footerSection` | `ReactNode` | Renderowana na dole głównej kolumny |
| `children` | `ReactNode` | Główna zawartość |
| `cssVars` | `Record<string, string \| number>` | Nadpisuje zmienne CSS układu |
| `sx` | `SxProps<Theme>` | — |

`MainSection` przyjmuje wyłącznie `children` + `sx` (kolumna flex `<main>` z dopełnieniem).

### `HeaderSection` {#headersection}

Przyklejony, oparty na slotach komponent `AppBar` z efektem rozmycia i uniesienia
podczas przewijania. Używany wewnętrznie przez układy dashboardu oraz
podzielonego/prostego uwierzytelniania; nadaje się też do użycia samodzielnego.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` dla każdego slotu + `container` + `toolbar` | — | Stylowanie każdego slotu, kontenera lub paska narzędzi |
| `disableSticky` | `boolean` | `false` | Używa `position="static"` |
| `disableOffset` | `boolean` | `false` | Wyłącza warstwę tła z rozmyciem przy przewijaniu |
| `disableElevation` | `boolean` | `false` | Wyłącza cień przy przewijaniu |
| `containerized` | `boolean` | `false` | Opakowuje pasek narzędzi w `Container` o maksymalnej szerokości |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Szerokość kontenera przy włączonym `containerized` |
| `sx` | `SxProps<Theme>` | — | — |

Towarzyszący komponent `HeaderToolbar` (`children` / `sx`) to sam pasek
narzędzi bez opakowania `AppBar`.

### `UserMenu` {#usermenu}

Menu rozwijane konta wyzwalane przez awatar, zaprojektowane dla obszaru `rightArea` nagłówka.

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

Każdy element `UserMenuItem` ma postać `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Łączenie układów w jednej aplikacji {#mixing-layouts-in-one-app}

Układy to po prostu komponenty opakowujące elementy tras — react-router 7
zajmuje się resztą. Gdy używasz `AuthGuard` i `GuestGuard` z
`@omnitron-dev/prism/auth` (lub `@omnitron-dev/prism/blocks`), przekaż swój
hook `useAuth`; jeśli zamiast tego zaimportujesz guardy powiązane z kontekstem
z `@omnitron-dev/netron-react/auth`, `useAuth` zostanie automatycznie odczytany
z `<AuthProvider>`:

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

(`ConsoleShell` to wrapper dla `DashboardLayout` pokazany na górze
tej strony; renderuje `<Outlet />` dla dopasowanych tras podrzędnych.)

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — komponenty złożone często umieszczane wewnątrz układów
- [Katalog komponentów](./components.md) — komponenty używane w niestandardowych układach
- [Motyw](./theme.md) — tokeny gęstości i odstępów
