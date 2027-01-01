---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowy dla produkcyjnych frontendów w React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowy. Gotowe,
świadome motywu komponenty oraz całe bloki interfejsu użytkownika do budowania
produkcyjnych frontendów w React — oparte na **MUI v9** + **React 19**,
zintegrowane z **react-hook-form + zod**, gotowe do użycia z **Vite /
Next / Remix** od ręki.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty Prism
na granicy klienta. Publikowane punkty wejścia UI deklarują `"use client"`.
Punkty wejścia neutralne serwerowo bez `"use client"` (oraz bez zależności
runtime od React lub MUI) obejmują `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` oraz
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce z obu bibliotek bazowych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez
  propsy, więc każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — odpowiednik w wersji v9 zastępujący starsze rodziny
  propsów `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Zunifikowany `<Grid>` z `size={{ xs, sm, md }}`** — skrócona składnia
  `<Grid item xs={...}>` z v1 została usunięta.
- **Klasy pozycji dla grupowanych kontrolek** —
  `ToggleButtonGroup` oraz `ButtonGroup` oznaczają elementy potomne klasami
  `firstButton` / `middleButton` / `lastButton`; nadpisania motywu
  odwołują się do tych klas zamiast przestarzałego selektora rodzeństwa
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
  `<DashboardLayout>` jako szkieletu aplikacji.
- [**Komponenty**](./components.md) — buduj interfejs z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta barw, typografia, cienie,
  gęstość i tryb ciemny.
- [**Formularze**](./forms.md) — formularze świadome schematu z `<Field>` +
  `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków React.
- [**Mapy**](./maps.md) — self-hostowana mapa MapLibre, znaczniki,
  selektor punktów i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki to jawne eksporty pakietu z odpowiadającymi im deklaracjami
JavaScript i TypeScript. Przykładowo dostępne są `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` oraz `./components/map`.
Sama obecność katalogu źródłowego nie tworzy publicznej ścieżki importu;
nie ma eksportów komponentów z użyciem symboli wieloznacznych.

Nazwane importy z głównego punktu wejścia lub `./components` odrzucają nieużywane
moduły komponentów. Import `Card` nie zatrzymuje w bundlu edytora, map ani silników wykresów.
Wybierz publiczną podścieżkę, gdy poprawia to czytelność granicy leniwego ładowania trasy.
Edytory, mapy, dokumenty badawcze oraz selektory emoji powinny ładować się wraz z trasami,
które z nich korzystają.

Importuj udokumentowane pliki `styles.css` jawnie dla komponentów wymagających CSS;
style te zachowują efekty uboczne i przetrwają optymalizację produkcyjną, podczas gdy
publikowane deklaracje `.d.ts` usuwają wewnętrzne importy CSS z efektami ubocznymi
i zachowują rozszerzenia typów magazynu Immer w Zustand. Rejestracja lokalizacji kalendarza
pozostaje przy jego komponencie. CI buduje konsumentów z rzeczywistego archiwum pakietu
i weryfikuje zarówno usuwanie nieużywanych zależności, jak i zachowanie zależności kalendarza,
map oraz arkuszy stylów. Uruchom
`pnpm check:packages` po zbudowaniu przestrzeni roboczej (lub `pnpm -F @omnitron-dev/prism run test:dist`,
aby bezpośrednio zbadać zbudowane punkty wejścia, importy statyczne i budżety bajtów).
Finalne paczki aplikacji mierz osobno: ich rozmiar zależy od wybranych
komponentów, zależności równorzędnych oraz granic tras.


| Podścieżka | Co eksportuje |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9 (118 eksportów), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, paleta, typografia, cienie, presety, narzędzia kolorów, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Współdzielone nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` oraz ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (przyjmuje `muiLocale`), `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), narzędzia ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Stały kierunek LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` oraz `usePrismContext` bez dołączania `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów (plus 38 podścieżek dla pojedynczych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — oraz 5 podścieżek `styles.css` z efektami ubocznymi dla `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` bez selektorów daty/czasu ani bundli edytora |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (ładowana leniwie z PMTiles przy montowaniu), znaczniki, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) oraz wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | `<Editor>` z blokami kodu z podświetlaniem składni jako osobny chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` ze zwykłymi edytowalnymi blokami kodu — pomija gramatyki lowlight i selektor języka |
| `@omnitron-dev/prism/components/tiptap-renderer` | Tylko do odczytu `<TipTapRenderer>` i `registerTipTapNode` bez zależności edytora |
| `@omnitron-dev/prism/components/markdown-view` | Bezpieczny renderer Markdown + HTML `<MarkdownView>` bez gramatyk podświetlania składni |
| `@omnitron-dev/prism/components/emoji` | Renderer glifów `<Emoji>` bez katalogu wyszukiwania selektora emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` bez pełnego paska narzędzi filtrów ani pliku barrel ikon |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Samodzielna pigułka statusu `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Neutralny serwerowo `createUpdateMonitor` (bez `"use client"`, bez React ani MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Neutralne serwerowo narzędzia do formatowania liczb dziesiętnych i kwot kryptowalut (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Narzędzia formularzy świadome schematu (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków React |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider i kontrolki symulacji wad wzroku |
| `@omnitron-dev/prism/netron` | Zunifikowane RPC Netron, typy odczytów z ograniczeniami (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, strażnicy uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Neutralne serwerowo narzędzia klienta HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Narzędzia CLI (używane przez binarkę `prism`) |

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

`<PrismProvider>` sam buduje motyw — nie wywołujesz
`createPrismTheme()`, aby go przekazać, i nie istnieje prop `theme`,
do którego można by go podać. Odczytuje on magazyn ustawień (utrwalony, dzięki czemu
wybory użytkownika przetrwają przeładowanie), w przypadku brakujących wartości
sięga po `defaultSettings`, rozwiązuje `mode: 'system'` zgodnie z preferencją
systemu operacyjnego i wywołuje `createPrismTheme()` z uzyskanym wynikiem.
Konsola Omnitron dostarcza `mode`, `preset` oraz `direction` poprzez ten
interfejs ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz
`navLayout`. Do niestandardowych modyfikacji na poziomie MUI użyj `themeOverrides`,
które jest scalane z wygenerowanym motywem; `config` przenosi konfigurację
niezwiązaną z motywem. `createPrismTheme()` jest eksportowane do budowania
motywu poza providerem (np. dla niezależnego drzewa MUI lub testu migawkowego),
a nie do przekazywania go z powrotem do providera.

Poza samym motywem provider konfiguruje `CacheProvider` z Emotion,
`ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` z dayjs
(`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów widzenia oraz
`CssBaseline`. **Nie** montuje on natomiast `<SnackbarProvider>` ani
`<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz
`useSnackbar()`, a `<PrismIconProvider>`, gdy nadpisujesz semantyczną rodzinę
ikon.

W bardziej zaawansowanych aplikacjach użyj `<ProviderStack>` (lub `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` z `@omnitron-dev/prism/core`), aby przejrzyście układać
wiele providerów warstwami:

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

Prism dostarcza fabryki magazynów oparte na Zustand (z wbudowanym Immer + DevTools +
opcjonalną persystencją w localStorage). Użyj
`createPrismStore` dla ogólnego stanu oraz `createPersistedStore`
dla stanu utrwalonego z obsługą migracji wersji:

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

W przypadku utrwalonych preferencji wymagających migracji przekaż `version`
oraz callback `migrate` przez opcje persystencji:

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

Gdy podbijesz `version`, utrwalony stan ze starszych wersji
przechodzi przez `migrate` przed przyjęciem. (Zobacz też narzędzia
wersjonowanych ustawień w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację wad wzroku poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać
rzeczywisty interfejs API oraz proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Gotowe powiązania uwierzytelniania i interfejsu użytkownika dla aplikacji komunikujących się z backendem Titan przez Netron:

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

Dla konfiguracji z wieloma backendami:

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

Punkt wejścia `@omnitron-dev/prism/netron` reeksportuje również komponenty UI stanu połączenia i autoryzacji (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transporty tokenów po stronie klienta (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware błędów uwierzytelniania (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (z `SensitiveQueryOptions`) oraz wszystkie hooki z `@omnitron-dev/netron-react` — pełną dokumentację hooków znajdziesz w [netron/react](../netron/react.md).

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów z katalogu `templates/` (dołączonego do pakietu) oraz ze schematu w pliku `registry.json`, który zawiera metadane dostępnych komponentów.

## Dobre praktyki {#best-practices}

- **Wybieraj najmniejszą potrzebną warstwę.** Użycie [`<DashboardBlock>`](./blocks.md) jest szybsze niż składanie widoku z 12 komponentów, ale ogranicza Cię do jego API propsów. Zejdź poziom niżej do [`<DashboardLayout>`](./layouts.md) + komponentów, gdy potrzebujesz większej elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wiele providerów tworzy kolidujące konteksty motywu i duplikuje reguły `CssBaseline`.
- **Korzystaj z zadeklarowanych punktów wejścia.** Zajrzyj do [indeksu API](../../reference/api-index.mdx) — dowolne ścieżki do pojedynczych komponentów nie są publikowane.
- **Stosuj formularze oparte na schematach.** [`<Field>` + `SchemaProvider`](./forms.md) zapewnia spójny UX bez powtarzalnego kodu dla każdego pola.
- **Wyświetlaj błędy formularza w linii za pomocą `<FormAlert>`**; toasty (`<Snackbar>`) zostaw dla przejściowych zdarzeń działających w tle.
- **Preferuj `createPrismStore` / `createPersistedStore` zamiast surowego Zustanda** dla każdego utrwalanego stanu — pomocnicze funkcje do wersjonowanych ustawień obsługują migracje.

### Dalsze przewodniki {#further-guides}

- [Stan i trwałość danych](./state.md) — store'y, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnych źródeł komponentów.
- [Indeks API](../../reference/api-index.mdx) — wszystkie zadeklarowane publiczne eksporty.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z opisem propsów i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Układy](./layouts.md) — trzy główne szkielety aplikacji
- [Motyw](./theme.md) — paleta barw, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schematach
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd warstwy frontendowej](../overview.md) — ogólny obraz trzech pakietów
