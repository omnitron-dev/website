---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowy dla produkcyjnych frontendów React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowy. Gotowe komponenty
świadome motywu oraz całe bloki UI do budowania
produkcyjnych frontendów React — oparty na **MUI v9** + **React 19**,
zintegrowany z **react-hook-form + zod** i gotowy do użycia z **Vite /
Next / Remix** od razu po instalacji.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty Prism
na granicy klienta. Opublikowane punkty wejścia UI deklarują `"use client"`.
Punkty wejścia neutralne serwerowo bez `"use client"` (oraz bez zależności uruchomieniowych Reacta ani MUI) obejmują `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` i
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce z obu projektów źródłowych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio
  przez propsy, więc każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — odpowiednik w v9 dla przestarzałych rodzin
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Zunifikowany `<Grid>` z `size={{ xs, sm, md }}`** — skrócona składnia
  `<Grid item xs={...}>` z v1 została usunięta.
- **Klasy pozycyjne dla zgrupowanych kontrolek** —
  `ToggleButtonGroup` oraz `ButtonGroup` oznaczają komponenty potomne klasami
  `firstButton` / `middleButton` / `lastButton`; nadpisania motywu
  odwołują się do tych klas zamiast do przestarzałego selektora sąsiedztwa
  `:not(:first-of-type)`.

Zobacz [Komponenty → Refs (React 19)](./components.md#refs-react-19)
oraz [Komponenty → slotProps w MUI v9](./components.md#mui-v9-slot-props),
aby zapoznać się ze ściągawką migracyjną po stronie konsumenta.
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
  sloty i opublikuj gotowy ekran.
- [**Układy (Layouts)**](./layouts.md) — zachowaj pełną kontrolę nad routingiem; użyj
  `<DashboardLayout>` jako szkieletu aplikacji.
- [**Komponenty**](./components.md) — buduj interfejs z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta barw, typografia, cienie,
  gęstość i tryb ciemny.
- [**Formularze**](./forms.md) — formularze świadome schematów z `<Field>` +
  `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków Reacta.
- [**Mapy**](./maps.md) — własna mapa MapLibre, znaczniki,
  wybór punktu i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki to jawne eksporty pakietu z odpowiadającymi deklaracjami JavaScript i
TypeScript. Dostępne są na przykład `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` oraz `./components/map`.
Sama obecność katalogu źródłowego nie tworzy publicznej ścieżki importu; nie ma
wieloznacznych eksportów komponentów (wildcard exports).

Nazwane importy z głównego punktu wejścia lub `./components` odrzucają nieużywane moduły komponentów.
Importowanie `Card` nie zatrzymuje w paczce edytora, map ani silników wykresów. Wybierz
publiczną podścieżkę, gdy sprawia ona, że granica leniwego ładowania (lazy-loading) trasy staje się czytelniejsza. Edytory,
mapy, dokumenty badawcze i selektory emoji powinny ładować się razem z trasami, które z nich
korzystają.

Importuj udokumentowane pliki `styles.css` jawnie dla komponentów wymagających CSS;
te style zachowują efekty uboczne (side-effectful) i przetrwają optymalizację produkcyjną, podczas gdy
publikowane deklaracje `.d.ts` usuwają wewnętrzne importy CSS z efektami ubocznymi i
zachowują rozszerzenie typów magazynu Immer dla Zustand. Rejestracja lokalizacji kalendarza pozostaje przy jego komponencie. CI buduje konsumentów z
rzeczywistego archiwum pakietu i weryfikuje zarówno usuwanie nieużywanych zależności, jak i
zachowanie zależności kalendarza, map oraz arkuszy stylów. Uruchom
`pnpm check:packages` po zbudowaniu przestrzeni roboczej (lub `pnpm -F @omnitron-dev/prism run test:dist`,
aby bezpośrednio zbadać zbudowane punkty wejścia, statyczne importy i limity bajtów).
Finalne chunki aplikacji mierz osobno: ich rozmiar zależy od wybranych
komponentów, zależności równorzędnych (peers) i granic tras.


| Podścieżka | Co eksportuje |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9 (118 eksportów), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, paleta, typografia, cienie, presety, narzędzia kolorów, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Wspólne nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` i ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (akceptuje `muiLocale`), `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), narzędzia ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` ze stałym kierunkiem LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` oraz `usePrismContext` bez dołączania `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Samodzielne widoki uwierzytelniania (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów (oraz 38 podścieżek dla poszczególnych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — a także 5 podścieżek `styles.css` z efektami ubocznymi dla `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` bez selektorów daty/czasu ani paczek edytora |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (leniwie ładowana z PMTiles przy montowaniu), znaczniki, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) oraz wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | `<Editor>` z blokami kodu z podświetlaniem składni, jako osobny chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` ze zwykłymi edytowalnymi blokami kodu — pomija gramatyki lowlight i wybór języka |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` tylko do odczytu oraz `registerTipTapNode` bez zależności edytora |
| `@omnitron-dev/prism/components/markdown-view` | Oczyszczony (sanitized) renderer `<MarkdownView>` dla Markdown + HTML bez gramatyk podświetlania składni |
| `@omnitron-dev/prism/components/emoji` | Renderer glifów `<Emoji>` bez katalogu wyszukiwania selektora emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ok. 80 kB po kompresji gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` bez pełnego paska narzędzi filtrów ani pliku barrel z ikonami |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Samodzielna plakietka statusu `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Neutralny serwerowo `createUpdateMonitor` (bez `"use client"`, bez Reacta ani MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Neutralne serwerowo narzędzia formatowania liczb dziesiętnych i kwot kryptowalut (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Narzędzia formularzy świadomych schematów (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków Reacta |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider i kontrolki symulacji widzenia |
| `@omnitron-dev/prism/netron` | Zunifikowane RPC Netron, typy zapytań z ograniczonym odczytem (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, strażnicy uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Neutralne serwerowo narzędzia klienta HTTP (`createHttpClient`, `http`; oraz typ `HttpClient`) |
| `@omnitron-dev/prism/cli` | Narzędzia CLI (używane przez plik binarny `prism`) |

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
`createPrismTheme()`, aby przekazać mu wynik, i nie ma też propa `theme`,
który można by podać. Odczytuje on magazyn ustawień (trwały, dzięki czemu
własne wybory użytkownika przetrwają przeładowanie strony), dla nieustawionych wartości
sięga po `defaultSettings`, rozwiązuje `mode: 'system'`
względem preferencji systemu operacyjnego i wywołuje `createPrismTheme()` z
uzyskanym wynikiem. Konsola Omnitron dostarcza `mode`, `preset` oraz
`direction` właśnie poprzez ten interfejs ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz
`navLayout`. Do niestandardowych modyfikacji na poziomie MUI użyj `themeOverrides`, które jest
łączone z wygenerowanym motywem; `config` przechowuje konfigurację niezwiązaną
z motywem. `createPrismTheme()` jest eksportowane do budowania
motywu poza providerem (samodzielne drzewo MUI, test
migawkowy), a nie do przekazywania go z powrotem do środka.

Poza samym motywem provider konfiguruje `CacheProvider` z Emotion,
`ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` z dayjs
(`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów widzenia oraz
`CssBaseline`. **Nie** montuje on `<SnackbarProvider>` ani
`<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz
`useSnackbar()`, a `<PrismIconProvider>`, gdy nadpisujesz rodzinę ikon semantycznych.

W bardziej rozbudowanych aplikacjach użyj `<ProviderStack>` (albo `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` z `@omnitron-dev/prism/core`), aby przejrzyście nakładać
wiele providerów warstwami:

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

Prism dostarcza fabryki magazynów oparte na Zustand (z wbudowanym wsparciem dla Immer + DevTools +
opcjonalnej trwałości w localStorage). Użyj
`createPrismStore` dla ogólnego stanu oraz `createPersistedStore`
dla stanu trwałego z migracjami uwzględniającymi wersjonowanie:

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
oraz callback `migrate` w opcjach trwałości:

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

Gdy zwiększysz `version`, trwały stan ze starszych wersji
przejdzie przez `migrate`, zanim zostanie przyjęty. (Zobacz także
narzędzia do wersjonowanych ustawień w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację widzenia poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby zapoznać się
z faktycznym interfejsem API oraz procesem weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Gotowe powiązania uwierzytelniania i interfejsu użytkownika (UI) dla aplikacji
komunikujących się z backendem Titan przez Netron:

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

Punkt wejścia `@omnitron-dev/prism/netron` reeksportuje również komponenty UI
dla stanu połączenia i autoryzacji (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transporty tokenów po stronie klienta (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware błędów uwierzytelniania (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) oraz hooki Reacta `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` z `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — `useQueries`,
`LocalTokenStorage` i `MemoryTokenStorage` należy importować bezpośrednio z `@omnitron-dev/netron-react`
lub `@omnitron-dev/netron-browser`). Pełną dokumentację hooków znajdziesz w
[netron/react](../netron/react.md).

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów z katalogu `templates/` (dostarczanego razem z
pakietem) oraz ze schematu w pliku `registry.json` zawierającego metadane
dostępnych komponentów.

## Dobre praktyki {#best-practices}

- **Wybierz najmniejszą warstwę.** [`<DashboardBlock>`](./blocks.md)
  jest szybszy niż składanie widoku z 12 komponentów, ale ogranicza
  cię do swojego API opartego na propsach. Zejdź do poziomu [`<DashboardLayout>`](./layouts.md)
  + komponenty, gdy potrzebujesz większej elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wiele providerów tworzy
  konfliktujące konteksty motywu i duplikuje reguły `CssBaseline`.
- **Korzystaj z zadeklarowanych punktów wejścia.** Sprawdź [indeks API](../../reference/api-index.mdx);
  dowolne ścieżki do pojedynczych komponentów nie są publikowane.
- **Stosuj formularze sterowane schematem.** [`<Field>` +
  `SchemaProvider`](./forms.md) zapewniają spójny UX bez
  żadnego kodu szablonowego (boilerplate) dla poszczególnych pól.
- **Prezentuj błędy formularzy liniowo za pomocą `<FormAlert>`**; powiadomienia
  toast (`<Snackbar>`) zarezerwuj dla przejściowych zdarzeń w tle.
- **`createPrismStore` / `createPersistedStore` zamiast surowego
  Zustanda** dla każdego utrwalanego stanu — helpery obsługujące
  wersjonowane ustawienia zajmują się migracjami.

### Dalsze przewodniki {#further-guides}

- [Stan i trwałość danych](./state.md) — store'y, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — każdy zadeklarowany publiczny eksport.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z
  propsami i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Układy](./layouts.md) — trzy szkieletowe powłoki aplikacji
- [Motyw](./theme.md) — paleta, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schemacie
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd frontendu](../overview.md) — ujęcie całościowe trzech pakietów
