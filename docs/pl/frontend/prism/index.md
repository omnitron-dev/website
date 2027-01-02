---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowy dla produkcyjnych frontendów w React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowy. Gotowe, świadome motywu komponenty oraz całe bloki UI do budowania produkcyjnych frontendów w React — oparte na **MUI v9** + **React 19**, zintegrowane z **react-hook-form + zod** i gotowe do użycia z **Vite / Next / Remix** od razu po instalacji.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery i interaktywne komponenty Prism po stronie klienta (na granicy klienta). Opublikowane punkty wejścia UI deklarują dyrektywę `"use client"`. Punkty wejścia neutralne serwerowo, bez `"use client"` (oraz bez zależności uruchomieniowych Reacta czy MUI), obejmują `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` oraz `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism korzysta z najnowszych wzorców z obu bibliotek nadrzędnych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez propsy, dzięki czemu każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — zamiennik w wersji v9 dla starszych rodzin propsów `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **Ujednolicony `<Grid>` z `size={{ xs, sm, md }}`** — skrócona składnia `<Grid item xs={...}>` z wersji v1 została usunięta.
- **Klasy pozycyjne dla zgrupowanych kontrolek** — `ToggleButtonGroup` i `ButtonGroup` oznaczają elementy potomne klasami `firstButton` / `middleButton` / `lastButton`; nadpisania motywu celują w te klasy zamiast przestarzałego selektora rodzeństwa `:not(:first-of-type)`.

Zobacz [Komponenty → Referencje (React 19)](./components.md#refs-react-19) oraz [Komponenty → Propsy slotów w MUI v9](./components.md#mui-v9-slot-props), aby uzyskać ściągawkę migracyjną po stronie aplikacji klienckiej.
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

- [**Bloki**](./blocks.md) — skopiuj `<DashboardBlock>`, wypełnij sloty i wdróż gotowy ekran.
- [**Układy (Layouts)**](./layouts.md) — zachowaj pełną kontrolę nad routingiem; użyj `<DashboardLayout>` jako szkieletu aplikacji.
- [**Komponenty**](./components.md) — składaj interfejs z `<Card>` / `<Table>` / `<Drawer>`.
- [**Motyw (Theme)**](./theme.md) — paleta, typografia, cienie, zagęszczenie i tryb ciemny.
- [**Formularze**](./forms.md) — formularze świadome schematów z `<Field>` + `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków Reacta.
- [**Mapy**](./maps.md) — self-hosted mapa MapLibre, markery, wybór punktu i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki to jawne eksporty pakietu z dopasowanymi plikami JavaScript oraz deklaracjami TypeScript. Dostępne są na przykład `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` oraz `./components/map`. Sam katalog źródłowy nie tworzy publicznej ścieżki importu; pakiet nie udostępnia eksportów wieloznacznych (wildcard) dla komponentów.

Importy nazwane z głównego punktu wejścia lub z `./components` odrzucają nieużywane moduły komponentów. Import `Card` nie zatrzymuje w bundlu edytora, map ani silników wykresów. Wybierz publiczną podścieżkę, gdy poprawia ona czytelność granicy leniwego ładowania (lazy-loading) dla danej trasy. Edytory, mapy, dokumenty badawcze i selektory emoji powinny ładować się wraz z trasami, które z nich korzystają.

Jawnie importuj udokumentowane wpisy `styles.css` dla komponentów wymagających CSS; style te pozostają efektami ubocznymi i przetrwają optymalizację produkcyjną, podczas gdy publikowane deklaracje `.d.ts` usuwają wewnętrzne importy CSS z efektami ubocznymi i zachowują rozszerzenie typów magazynu Immer dla Zustand. Rejestracja lokalizacji kalendarza pozostaje przy jego komponencie. CI buduje aplikacje konsumenckie z rzeczywistego archiwum pakietu i weryfikuje zarówno usuwanie nieużywanych zależności, jak i zachowanie zależności kalendarza, map oraz arkuszy stylów. Uruchom `pnpm check:packages` po zbudowaniu workspace'a (lub `pnpm -F @omnitron-dev/prism run test:dist`, aby bezpośrednio sprawdzić zbudowane punkty wejścia, importy statyczne i limity bajtów). Rozmiar finalnych chunków aplikacji mierz osobno: zależy on od wybranych komponentów, zależności peer oraz granic tras.


| Podścieżka | Co eksportuje |
| ------- | --------------- |
| `@omnitron-dev/prism` | Importy nazwane w ramach całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9 (118 eksportów, w tym wrappery `Select` i `TextField` resetujące fokus), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, paleta, typografia, cienie, presety, narzędzia kolorów, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Współdzielone nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` i ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (przyjmuje `muiLocale`), `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pomocniki ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` ze stałym kierunkiem LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` oraz `usePrismContext` bez dołączania `stylis-plugin-rtl` do bundla |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Strażniki tras niezależne od routera i pomocniki uprawnień (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Importy nazwane z katalogu komponentów (oraz 38 podścieżek dla pojedynczych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — a także 5 podścieżek `styles.css` z efektami ubocznymi dla `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` bez selektorów daty/czasu ani bundli edytora |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (leniwie ładowana z PMTiles przy montowaniu), markery, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) i wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | `<Editor>` z podświetlaniem składni bloków kodu, jako osobny chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` ze zwykłymi edytowalnymi blokami kodu — pomija gramatyki lowlight i selektor języka |
| `@omnitron-dev/prism/components/tiptap-renderer` | Tylko do odczytu `<TipTapRenderer>` i `registerTipTapNode` bez zależności edytora |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` — bezpieczny (sanitized) renderer Markdown + HTML bez gramatyk podświetlania składni |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` — renderer glifów bez katalogu wyszukiwania selektora emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Lekki punkt wejścia `<AdminDataTable>` (`< 26 KB`, z wyłączeniem `FilterToolbar`, `TextField`/`Select` oraz walidacji profilu ikon) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Samodzielna pigułka statusu `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Neutralny serwerowo `createUpdateMonitor` (bez `"use client"`, bez Reacta i MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Neutralne serwerowo narzędzia do formatowania liczb dziesiętnych i kwot kryptowalut (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Pomocniki formularzy świadome schematów (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków Reacta |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider i kontrolki symulacji zaburzeń widzenia |
| `@omnitron-dev/prism/netron` | Zunifikowane RPC Netron, typy zapytań z ograniczonym odczytem (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, strażniki uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Neutralne serwerowo pomocniki klienta HTTP (`createHttpClient`, `http`; plus typ `HttpClient`) |
| `@omnitron-dev/prism/cli` | Pomocniki CLI (używane przez binarkę `prism`) |

Tree-shaking działa na każdej podścieżce — importuj najmniejszy zakres, jakiego potrzebuje Twój bundler.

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

`<PrismProvider>` sam buduje motyw — nie wywołujesz `createPrismTheme()` ręcznie ani nie przekazujesz wyniku dalej, a komponent nie przyjmuje też propa `theme`. Odczytuje on magazyn ustawień (trwały, dzięki czemu wybory użytkownika przetrwają przeładowanie strony), dla nieustawionych wartości sięga po `defaultSettings`, rozwiązuje `mode: 'system'` względem preferencji systemu operacyjnego i wywołuje `createPrismTheme()` z otrzymanym wynikiem. Konsola Omnitron dostarcza `mode`, `preset` oraz `direction` właśnie przez ten interfejs ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz `navLayout`. W przypadku niestandardowych zmian na poziomie MUI użyj `themeOverrides`, które jest scalane z wygenerowanym motywem; `config` przenosi konfigurację niezwiązaną z motywem. Funkcja `createPrismTheme()` jest eksportowana do budowania motywu poza providerem (samodzielne drzewo MUI, test migawkowy), a nie do przekazywania go z powrotem do providera.

Poza samym motywem provider konfiguruje `CacheProvider` z biblioteki Emotion, `ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` dla dayjs (`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów widzenia oraz `CssBaseline`. **Nie** montuje jednak `<SnackbarProvider>` ani `<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz `useSnackbar()`, oraz `<PrismIconProvider>`, gdy nadpisujesz semantyczną rodzinę ikon.

W bardziej złożonych aplikacjach użyj `<ProviderStack>` (lub `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` z `@omnitron-dev/prism/core`), aby przejrzyście ułożyć wiele warstw providerów:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Zarządzanie stanem — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism dostarcza fabryki magazynów oparte na bibliotece Zustand (z wbudowanym Immer + DevTools + opcjonalną persystencją w localStorage). Użyj `createPrismStore` dla ogólnego stanu oraz `createPersistedStore` dla trwałego stanu z migracją uwzględniającą wersje:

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

Dla trwałych preferencji wymagających migracji przekaż `version` oraz callback `migrate` przez opcje persystencji:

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

Po podbiciu `version` zapisany stan ze starszych wersji przechodzi przez `migrate`, zanim zostanie przyjęty. (Zobacz także pomocniki do wersjonowanych ustawień w `@omnitron-dev/prism/state`.)

## Dostępność (Accessibility) {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację zaburzeń widzenia poprzez `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz `getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać pełny zakres API oraz proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Wstępnie skonfigurowane powiązania uwierzytelniania i UI dla aplikacji komunikujących się z backendem Titan przez Netron:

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

Punkt wejścia `@omnitron-dev/prism/netron` reeksportuje również komponenty UI obsługujące stan połączenia i autoryzację (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transporty tokenów po stronie klienta (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware do obsługi błędów uwierzytelniania (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) oraz hooki Reacta `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` z `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — `useQueries`, `LocalTokenStorage` i `MemoryTokenStorage` należy importować bezpośrednio z `@omnitron-dev/netron-react` lub `@omnitron-dev/netron-browser`). Pełną dokumentację hooków znajdziesz w [netron/react](../netron/react.md).

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów z katalogu `templates/` (dostarczanego razem z pakietem) oraz ze schematu w pliku `registry.json` zawierającego metadane dostępnych komponentów.

## Dobre praktyki {#best-practices}

- **Wybieraj najmniejszą warstwę.** Użycie [`<DashboardBlock>`](./blocks.md) jest szybsze niż składanie całości z 12 komponentów, ale ogranicza Cię do jego API opartego na propsach. Zejdź poziom niżej do [`<DashboardLayout>`](./layouts.md) i pojedynczych komponentów, gdy potrzebujesz większej elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wiele providerów tworzy kolidujące konteksty motywu i duplikuje reguły `CssBaseline`.
- **Korzystaj z zadeklarowanych punktów wejścia.** Zajrzyj do [indeksu API](../../reference/api-index.mdx); dowolne ścieżki do poszczególnych komponentów nie są publikowane.
- **Używaj formularzy opartych na schematach.** [`<Field>` + `SchemaProvider`](./forms.md) zapewnia spójny UX bez powtarzalnego kodu dla każdego pola.
- **Wyświetlaj błędy formularza bezpośrednio w treści za pomocą `<FormAlert>`**; toasty (`<Snackbar>`) zostaw na przejściowe zdarzenia w tle.
- **Wybieraj `createPrismStore` / `createPersistedStore` zamiast surowego Zustand** dla każdego trwałego stanu — funkcje pomocnicze do wersjonowanych ustawień obsługują migracje.

### Dalsze poradniki {#further-guides}

- [Stan i trwałość danych](./state.md) — store'y, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — wszystkie zadeklarowane publiczne eksporty.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z opisem propsów i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Układy (Layouts)](./layouts.md) — trzy szkielety aplikacji
- [Motyw](./theme.md) — paleta barw, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schematach
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd frontendu](../overview.md) — architektura oparta na trzech pakietach
