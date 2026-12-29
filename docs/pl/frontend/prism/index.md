---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowania dla produkcyjnych frontendów React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowania (design system). Gotowe, świadome
motywu komponenty oraz kompletne bloki UI do budowania produkcyjnych
frontendów React — oparte na **MUI v9** + **React 19**, zintegrowane
z **react-hook-form + zod** i gotowe do użycia z **Vite / Next / Remix**
od razu po instalacji.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty
Prism po stronie klienta. Opublikowane punkty wejścia UI deklarują `"use client"`.
Punkty wejścia neutralne względem serwera, bez `"use client"` (i bez zależności
uruchomieniowych od Reacta czy MUI), obejmują `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` oraz
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce obu bibliotek bazowych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez
  propsy, więc każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — odpowiednik w wersji v9 dla starszych rodzin
  propsów `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Ujednolicony `<Grid>` z `size={{ xs, sm, md }}`** — skrótowa składnia
  `<Grid item xs={...}>` z v1 została usunięta.
- **Klasy pozycyjne dla zgrupowanych kontrolek** —
  `ToggleButtonGroup` i `ButtonGroup` oznaczają komponenty potomne klasami
  `firstButton` / `middleButton` / `lastButton`; nadpisania motywu
  kierują się do tych klas zamiast przestarzałego selektora rodzeństwa
  `:not(:first-of-type)`.

Zobacz [Komponenty → Referencje (React 19)](./components.md#refs-react-19)
oraz [Komponenty → Propsy slotów MUI v9](./components.md#mui-v9-slot-props),
aby uzyskać ściągawkę migracyjną po stronie konsumenta.
:::

## Trzy warstwy API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Wybierz poziom dopasowany do swoich potrzeb:

- [**Bloki**](./blocks.md) — skopiuj `<DashboardBlock>`, wypełnij
  sloty i wdróż ekran.
- [**Układy**](./layouts.md) — zarządzaj routingiem samodzielnie; użyj
  `<DashboardLayout>` jako powłoki.
- [**Komponenty**](./components.md) — buduj z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta, typografia, cienie,
  gęstość i tryb ciemny.
- [**Formularze**](./forms.md) — formularze świadome schematu z `<Field>` +
  `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków Reacta.
- [**Mapy**](./maps.md) — samohostowana mapa MapLibre, znaczniki,
  selektor punktów i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki to jawne eksporty pakietu z odpowiadającymi im
deklaracjami JavaScript i TypeScript. Przykładowo dostępne są
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` oraz `./components/map`. Sam katalog źródłowy nie
tworzy publicznej ścieżki importu; nie ma eksportów wieloznacznych (wildcard)
dla komponentów.

Nazwane importy z głównego punktu wejścia lub z `./components` odrzucają
nieużywane moduły komponentów. Zaimportowanie `Card` nie zatrzymuje edytora,
map ani silników wykresów. Wybierz publiczną podścieżkę, gdy sprawia ona, że
granica leniwego ładowania (lazy-loading) trasy staje się wyraźniejsza.
Edytory, mapy, dokumenty badawcze i selektory emoji powinny ładować się
razem z trasami, które z nich korzystają.

Importuj udokumentowane pliki `styles.css` jawnie dla komponentów wymagających
CSS; style te zachowują efekty uboczne i przetrwają optymalizację produkcyjną,
podczas gdy opublikowane deklaracje `.d.ts` usuwają wewnętrzne importy CSS z
efektami ubocznymi i zachowują rozszerzenie typów magazynu Immer w Zustand.
Rejestracja lokalizacji kalendarza pozostaje przy swoim komponencie. CI buduje
projekty konsumenckie z prawdziwego archiwum pakietu i weryfikuje zarówno
usuwanie nieużywanych zależności, jak i zachowanie zależności kalendarza, map
oraz arkuszy stylów. Uruchom `pnpm check:packages` po zbudowaniu workspace'u
(lub `pnpm -F @omnitron-dev/prism run test:dist`, aby bezpośrednio sprawdzić
zbudowane punkty wejścia, statyczne importy i budżety bajtowe). Finalne paczki
(chunki) aplikacji mierz osobno: ich rozmiar zależy od wybranych komponentów,
zależności równorzędnych (peers) i granic tras.


| Podścieżka | Co eksportuje |
| ------- | --------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, typografia, cienie, presety, narzędzia kolorów, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Współdzielone nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` oraz ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pomocniki ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Stały kierunek LTR dla `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` i `usePrismContext` bez dołączania `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów (oraz 37 podścieżek dla pojedynczych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — i 5 podścieżek `styles.css` z efektami ubocznymi dla `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (leniwie ładowana z PMTiles przy montowaniu), znaczniki, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) oraz wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | `<Editor>` z blokami kodu podświetlanymi składniowo jako osobny chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` ze zwykłymi edytowalnymi blokami kodu — pomija gramatyki lowlight i selektor języka |
| `@omnitron-dev/prism/components/tiptap-renderer` | Tylko do odczytu `<TipTapRenderer>` i `registerTipTapNode` bez zależności edytora |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` — oczyszczony renderer Markdown + HTML bez gramatyk podświetlania składni |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` — renderer glifów bez katalogu wyszukiwania selektora emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ~80 kB po gzipie |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` bez pełnego paska filtrów i beczki ikon |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` — samodzielna etykieta statusu |
| `@omnitron-dev/prism/update-monitor` | Neutralny względem serwera `createUpdateMonitor` (bez `"use client"`, bez Reacta i MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Neutralne względem serwera narzędzia do formatowania liczb dziesiętnych i kwot kryptowalut (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Pomocniki formularzy świadome schematu (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków Reacta |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider i kontrolki symulacji wad wzroku |
| `@omnitron-dev/prism/netron` | Ujednolicone RPC Netron, typy ograniczonych odczytów (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, strażnicy uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Neutralne względem serwera pomocniki klienta HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Pomocniki CLI (używane przez binarkę `prism`) |

Tree-shaking działa na każdej podścieżce — importuj najmniejszy zakres,
jakiego potrzebuje Twój bundler.

## Minimalna konfiguracja {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` sam buduje motyw — nie wywołujesz `createPrismTheme()`,
by mu go przekazać, i nie ma do tego propa `theme`. Odczytuje on magazyn
ustawień (trwały, dzięki czemu wybory użytkownika przetrwają przeładowanie),
dla nieustawionych wartości sięga do `defaultSettings`, rozwiązuje
`mode: 'system'` względem preferencji systemu operacyjnego i wywołuje
`createPrismTheme()` z uzyskanym wynikiem. Konsola Omnitron dostarcza `mode`,
`preset` i `direction` właśnie przez ten interfejs ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz
`navLayout`. Do niestandardowych zmian na poziomie MUI użyj `themeOverrides`,
które jest scalane z wygenerowanym motywem; `config` przenosi konfigurację
niezwiązaną z motywem. `createPrismTheme()` jest eksportowane do budowania
motywu poza providerem (samodzielne drzewo MUI, test migawkowy), a nie do
przekazywania go z powrotem do providera.

Poza samym motywem provider konfiguruje `CacheProvider` z Emotion,
`ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` dla dayjs
(`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów widzenia
oraz `CssBaseline`. **Nie** montuje on `<SnackbarProvider>` ani
`<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz
`useSnackbar()`, a `<PrismIconProvider>` wtedy, gdy nadpisujesz rodzinę ikon
semantycznych.

W bardziej rozbudowanych aplikacjach użyj `<ProviderStack>` (lub
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` z `@omnitron-dev/prism/core`), aby
czytelnie układać wiele providerów w warstwy:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Zarządzanie stanem — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism dostarcza fabryki magazynów oparte na Zustand (z wbudowanym
Immer + DevTools + opcjonalną trwałością w localStorage). Użyj
`createPrismStore` dla stanu ogólnego oraz `createPersistedStore`
dla stanu trwałego z migracjami świadomymi wersji:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

W przypadku trwałych preferencji wymagających migracji przekaż `version`
oraz callback `migrate` przez opcje trwałości:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Gdy podbijesz `version`, stan zapisany przez starsze wersje przechodzi
przez `migrate` przed przyjęciem. (Zobacz też pomocniki wersjonowanych
ustawień w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację wad wzroku poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać
rzeczywiste API oraz proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Fabrycznie spięte powiązania uwierzytelniania + UI dla aplikacji komunikujących
się z backendem Titan przez Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Dla konfiguracji wielobackendowych:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Punkt wejścia `@omnitron-dev/prism/netron` reeksportuje również komponenty UI
stanu połączenia i autoryzacji (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), klienckie transporty tokenów (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware błędów uwierzytelniania (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (z `SensitiveQueryOptions`)
oraz wszystkie hooki `@omnitron-dev/netron-react` — pełną dokumentację hooków
znajdziesz w [netron/react](../netron/react.md).

## CLI — binarka `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów w `templates/` (dostarczanych wraz z pakietem)
oraz ze schematu w `registry.json` zawierającego metadane dostępnych
komponentów.

## Dobre praktyki {#best-practices}

- **Wybierz najprostszą warstwę.** [`<DashboardBlock>`](./blocks.md)
  jest szybszy w użyciu niż składanie widoku z 12 komponentów, ale
  ogranicza Cię do swojego API opartego na propsach. Zejdź poziom niżej
  do [`<DashboardLayout>`](./layouts.md) + komponentów, gdy potrzebujesz
  elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wielokrotne użycie providera
  tworzy kolidujące konteksty motywu i duplikuje reguły `CssBaseline`.
- **Korzystaj z zadeklarowanych punktów wejścia.** Sprawdź
  [indeks API](../../reference/api-index.mdx); dowolne ścieżki prowadzące
  bezpośrednio do pojedynczych komponentów nie są publikowane.
- **Używaj formularzy opartych na schematach.** [`<Field>` +
  `SchemaProvider`](./forms.md) zapewnia spójny UX bez powtarzalnego
  kodu dla każdego pola.
- **Wyświetlaj błędy formularza bezpośrednio w treści za pomocą
  `<FormAlert>`**; toasty (`<Snackbar>`) zarezerwuj dla ulotnych
  zdarzeń działających w tle.
- **`createPrismStore` / `createPersistedStore` zamiast surowego
  Zustand** dla każdego stanu wymagającego utrwalania — pomocniki
  do wersjonowania ustawień obsługują migracje.

### Dalsze przewodniki {#further-guides}

- [Stan i trwałość danych](./state.md) — magazyny stanu (stores), hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — wszystkie zadeklarowane eksporty publiczne.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z
  opisem propsów i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Układy](./layouts.md) — trzy szkielety aplikacji
- [Motyw](./theme.md) — paleta barw, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schematach
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd frontendu](../overview.md) — pełny obraz trzech pakietów
