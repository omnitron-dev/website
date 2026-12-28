---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowania dla produkcyjnych frontendów React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to nasz system projektowania. Gotowe,
świadome motywu komponenty oraz całe bloki UI do budowania
produkcyjnych frontendów w React — oparte na **MUI v9** + **React 19**,
zintegrowane z **react-hook-form + zod** i gotowe do użycia od razu w **Vite /
Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty Prism
na granicy klienta. Opublikowane punkty wejścia UI deklarują `"use client"`.
Do wywołań HTTP po stronie serwera zaimportuj bezpośrednio `@omnitron-dev/prism/http`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce z obu projektów nadrzędnych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez propsy,
  więc każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — następca w v9 dla starszych rodzin propsów
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Ujednolicony `<Grid>` z `size={{ xs, sm, md }}`** — skrótowy zapis
  `<Grid item xs={...}>` z v1 został usunięty.
- **Klasy pozycyjne dla grupowanych kontrolek** —
  `ToggleButtonGroup` oraz `ButtonGroup` oznaczają elementy potomne klasami
  `firstButton` / `middleButton` / `lastButton`; nadpisania motywu
  odwołują się do tych klas zamiast przestarzałego selektora sąsiadów
  `:not(:first-of-type)`.

Zobacz [Komponenty → Referencje (React 19)](./components.md#refs-react-19)
oraz [Komponenty → Właściwości slotów w MUI v9](./components.md#mui-v9-slot-props),
aby skorzystać ze ściągawki migracyjnej po stronie konsumenta.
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
- [**Komponenty**](./components.md) — składaj interfejs z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta, typografia, cienie,
  gęstość i tryb ciemny.
- [**Formularze**](./forms.md) — formularze świadome schematu z `<Field>` +
  `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków React.
- [**Mapy**](./maps.md) — samodzielnie hostowana mapa MapLibre, znaczniki,
  selektor punktów i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki są jawnymi eksportami pakietu z odpowiadającymi im
deklaracjami JavaScript i TypeScript. Dostępne są na przykład `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` oraz
`./components/map`. Sam katalog źródłowy nie tworzy publicznej ścieżki importu;
nie ma eksportów komponentów z użyciem symboli wieloznacznych (wildcard).

Nazwane importy z katalogu głównego lub z `./components` odrzucają nieużywane
moduły komponentów. Zaimportowanie `Card` nie dołącza do paczki edytora, map ani
silników wykresów. Wybierz publiczną podścieżkę wtedy, gdy poprawia to czytelność
granicy leniwego ładowania (lazy loading) dla danej trasy. Edytory, mapy,
dokumenty badawcze oraz selektory emoji powinny ładować się razem z trasami,
które z nich korzystają.

Importuj udokumentowane wpisy `styles.css` jawnie w przypadku komponentów,
które wymagają CSS; style te zachowują efekty uboczne i przetrwają optymalizację
produkcyjną. Rejestracja lokalizacji kalendarza pozostaje przy powiązanym z nią
komponencie. CI buduje konsumentów z rzeczywistego archiwum pakietu i weryfikuje
zarówno usuwanie nieużywanych zależności, jak i zachowanie zależności kalendarza,
mapy oraz arkuszy stylów. Uruchom `pnpm check:packages` po zbudowaniu przestrzeni
roboczej, aby powtórzyć tę kontrolę. Rozmiar docelowych chunków aplikacji mierz
oddzielnie — zależy on od wybranych komponentów, zależności peer oraz granic tras.


| Podścieżka | Co eksportuje |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, typografia, cienie, presety i narzędzia do obsługi kolorów |
| `@omnitron-dev/prism/identity` | Współdzielone nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` oraz ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pomocniki ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów (oraz 30 podścieżek dla pojedynczych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — a także podścieżki `styles.css` z efektami ubocznymi dla `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, znaczniki, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) oraz wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | Sam komponent `<Editor>`, wydzielony jako osobny chunk |
| `@omnitron-dev/prism/components/emoji-picker` | Sam komponent `<EmojiPicker>` — zbiór danych ma ~80 kB po gzip |
| `@omnitron-dev/prism/forms` | Pomocniki do formularzy świadomych schematu (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków React |
| `@omnitron-dev/prism/state` | Fabryka magazynów stanu oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider symulacji wad wzroku oraz kontrolki |
| `@omnitron-dev/prism/netron` | Ujednolicony klient RPC Netron, strażnicy uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Pomocniki do zapytań HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Pomocniki CLI (używane przez plik binarny `prism`) |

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
`createPrismTheme()` i nie przekazujesz wyniku dalej, ani nie ma propa
`theme`, do którego można by go podać. Provider odczytuje magazyn ustawień
(utrwalony, dzięki czemu własne wybory użytkownika przetrwają przeładowanie),
dla nieustawionych wartości sięga do `defaultSettings`, rozwiązuje
`mode: 'system'` względem preferencji systemu operacyjnego i wywołuje
`createPrismTheme()` z otrzymanym wynikiem. Konsola Omnitron dostarcza
`mode`, `preset` oraz `direction` poprzez ten interfejs ustawień.

`defaultSettings` akceptuje `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz
`navLayout`. W przypadku potrzeby obejścia ustawień na poziomie MUI użyj
`themeOverrides`, które jest scalane z wygenerowanym motywem; `config`
przenosi konfigurację niezwiązaną z motywem. Funkcja `createPrismTheme()`
jest eksportowana do budowania motywu poza providerem (samodzielne drzewo MUI,
test migawkowy), a nie do przekazywania go z powrotem do providera.

Poza samym motywem provider konfiguruje `CacheProvider` z Emotion,
`ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` z dayjs
(`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów wad wzroku
oraz `CssBaseline`. **Nie** montuje on natomiast `<SnackbarProvider>` ani
`<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz
`useSnackbar()`, a `<PrismIconProvider>`, gdy nadpisujesz rodzinę ikon
semantycznych.

W bardziej rozbudowanych aplikacjach użyj `<ProviderStack>` (lub
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` z `@omnitron-dev/prism/core`), aby
czysto układać wiele providerów warstwowo:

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

Prism dostarcza fabryki magazynów oparte na Zustand (z wbudowanym Immer +
DevTools + opcjonalną persystencją w localStorage). Użyj
`createPrismStore` dla ogólnego stanu oraz `createPersistedStore`
dla stanu utrwalonego z migracjami świadomymi wersji:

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
oraz funkcję zwrotną `migrate` w opcjach persystencji:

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

Gdy zwiększysz `version`, utrwalony stan ze starszych wersji
zostanie przepuszczony przez `migrate` przed przyjęciem do magazynu. (Zobacz
także pomocniki ustawień wersjonowanych w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację wad wzroku poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać
rzeczywistą powierzchnię API oraz proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Gotowe powiązania uwierzytelniania + UI dla aplikacji komunikujących się z
backendem Titan przez Netron:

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

Punkt wejścia `@omnitron-dev/prism/netron` reeksportuje także komponenty UI
stanu połączenia i autoryzacji (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transporty tokenów po stronie klienta
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware błędów uwierzytelniania (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) oraz wszystkie hooki `@omnitron-dev/netron-react` — zobacz
[netron/react](../netron/react.md), aby zapoznać się z pełną dokumentacją hooków.

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów w katalogu `templates/` (dostarczanym razem z
pakietem) oraz ze schematu w `registry.json` zawierającego metadane
dostępnych komponentów.

## Dobre praktyki {#best-practices}

- **Wybieraj najmniejszą warstwę.** [`<DashboardBlock>`](./blocks.md)
  jest szybszy niż składanie widoku z 12 komponentów, ale ogranicza Cię do
  swojego API propsów. Zejdź do [`<DashboardLayout>`](./layouts.md) +
  komponentów, gdy potrzebujesz elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wielokrotne providery tworzą
  konfliktujące konteksty motywu i duplikują reguły `CssBaseline`.
- **Korzystaj z zadeklarowanych punktów wejścia.** Sprawdź
  [Indeks API](../../reference/api-index.mdx); dowolne ścieżki dla
  pojedynczych komponentów nie są publikowane.
- **Stosuj formularze sterowane schematem.** [`<Field>` +
  `SchemaProvider`](./forms.md) zapewnia spójny UX bez nadmiarowego kodu
  powtarzanego dla każdego pola.
- **Błędy formularzy prezentuj w treści za pomocą `<FormAlert>`**; toasty
  (`<Snackbar>`) zarezerwuj dla ulotnych zdarzeń w tle.
- **Wybieraj `createPrismStore` / `createPersistedStore` zamiast surowego
  Zustand** dla każdego utrwalanego stanu — pomocniki ustawień wersjonowanych
  obsługują migracje.

### Dalsze przewodniki {#further-guides}

- [Stan i trwałość](./state.md) — magazyny, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — każdy zadeklarowany eksport publiczny.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z
  propsami i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Układy](./layouts.md) — trzy szkielety aplikacji
- [Motyw](./theme.md) — paleta, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy świadomych schematu
- [Katalog hooków](./hooks-catalog.md) — hooki React
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki React dla RPC
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
