---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowy (design system) dla produkcyjnych frontendów React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowy. Gotowe komponenty
świadome motywu oraz całe bloki UI do budowania produkcyjnych
frontendów React — oparte na **MUI v9** + **React 19**,
zintegrowane z **react-hook-form + zod**, gotowe do użycia z **Vite /
Next / Remix** od razu po instalacji.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty Prism
na granicy klienta. Publikowane punkty wejścia UI deklarują `"use client"`.
Do wywołań HTTP po stronie serwera importuj `@omnitron-dev/prism/http` bezpośrednio.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce z obu bibliotek bazowych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez
  propsy, więc każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — wprowadzony w v9 zamiennik starszych rodzin
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Zunifikowany `<Grid>` z `size={{ xs, sm, md }}`** — skrót
  `<Grid item xs={...}>` z v1 został usunięty.
- **Klasy pozycyjne dla zgrupowanych kontrolek** —
  `ToggleButtonGroup` i `ButtonGroup` oznaczają elementy podrzędne klasami
  `firstButton` / `middleButton` / `lastButton`; nadpisania motywu
  odwołują się do tych klas zamiast przestarzałego selektora sąsiada
  `:not(:first-of-type)`.

Zobacz [Komponenty → Referencje (React 19)](./components.md#refs-react-19)
oraz [Komponenty → Propsy slotów w MUI v9](./components.md#mui-v9-slot-props),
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
  sloty i wdróż ekran.
- [**Układy**](./layouts.md) — zarządzaj własnym routingiem; użyj
  `<DashboardLayout>` jako szkieletu aplikacji.
- [**Komponenty**](./components.md) — składaj interfejs z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta barw, typografia, cienie,
  gęstość, tryb ciemny.
- [**Formularze**](./forms.md) — formularze oparte na schematach z `<Field>` +
  `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 55 hooków Reacta.
- [**Mapy**](./maps.md) — samodzielnie hostowana mapa MapLibre, znaczniki,
  selektor punktów i warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki to jawne eksporty pakietu z odpowiadającymi im
deklaracjami JavaScript i TypeScript. Przykładowo dostępne są `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` oraz `./components/map`.
Sama obecność katalogu źródłowego nie tworzy publicznej ścieżki importu;
nie ma wieloznacznych eksportów komponentów (wildcard).

Nazwane importy z głównego punktu wejścia lub `./components` odrzucają nieużywane moduły komponentów.
Import `Card` nie zachowuje w paczce edytora, map ani silników wykresów. Wybierz
publiczną podścieżkę, gdy poprawia ona przejrzystość granicy leniwego ładowania (lazy-loading) trasy. Edytory,
mapy, dokumenty badawcze i selektory emoji powinny ładować się wraz z trasami, które z nich
korzystają.

Importuj udokumentowane pliki `styles.css` jawnie dla komponentów wymagających CSS;
style te zachowują efekty uboczne (side-effectful) i przetrwają optymalizację produkcyjną, podczas gdy
publikowane deklaracje `.d.ts` usuwają wewnętrzne importy CSS z efektami ubocznymi i
zachowują rozszerzenia typów magazynu Immer dla Zustand. Rejestracja lokalizacji
kalendarza pozostaje przy jego komponencie. CI buduje konsumentów z rzeczywistego
archiwum pakietu i weryfikuje zarówno usuwanie nieużywanych zależności, jak i zachowanie
zależności kalendarza, map oraz arkuszy stylów. Uruchom `pnpm check:packages` po
zbudowaniu workspace'u, aby powtórzyć tę weryfikację. Finalne chunki aplikacji mierz osobno:
ich rozmiar zależy od wybranych komponentów, zależności peer oraz granic tras.


| Podścieżka | Co eksportuje |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/ui` | Wyselekcjonowane prymitywy MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` oraz `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, typografia, cienie, presety, narzędzia kolorów |
| `@omnitron-dev/prism/identity` | Współdzielone nadpisania motywu marki Omnitron (`omnitronTheme`), tokeny oraz `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` oraz ponad 45 ikon semantycznych |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, kombinatory providerów (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), pomocniki ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów (plus 30 podścieżek dla pojedynczych komponentów w `/components/*` — zobacz [Katalog komponentów](./components.md#opt-in-component-imports) — oraz podścieżki `styles.css` z efektami ubocznymi dla `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, znaczniki, warstwy (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) oraz wyszukiwarka miejsc |
| `@omnitron-dev/prism/components/editor` | Sam `<Editor>` jako oddzielny chunk |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ok. 80 kB gz |
| `@omnitron-dev/prism/forms` | Pomocniki formularzy opartych na schematach (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Wszystkie 55 hooków Reacta |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider symulacji wzroku i kontrolki |
| `@omnitron-dev/prism/netron` | Zunifikowany Netron RPC, typy ograniczonych odczytów (`QueryCapacityError`, `QueryLimits`), strażnicy uwierzytelniania, UI połączenia (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transporty tokenów i hooki |
| `@omnitron-dev/prism/http` | Pomocniki klienta HTTP (`createHttpClient`, `HttpClient`) |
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

`<PrismProvider>` sam buduje motyw — nie wywołujesz
`createPrismTheme()`, aby przekazać wynik dalej, i nie ma propa `theme`,
do którego można by go podać. Odczytuje on magazyn ustawień (trwały, dzięki czemu
wybory użytkownika przetrwają przeładowanie strony), dla nieustawionych pól stosuje
`defaultSettings`, rozwiązuje `mode: 'system'` względem preferencji systemu
operacyjnego i wywołuje `createPrismTheme()` z uzyskanym wynikiem. Konsola Omnitron
dostarcza `mode`, `preset` i `direction` przez ten właśnie interfejs ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` oraz
`navLayout`. Do ucieczek na poziom MUI służy `themeOverrides`, które jest
łączone z wygenerowanym motywem; `config` przechowuje konfigurację
niezwiązaną z motywem. `createPrismTheme()` jest eksportowane do budowania
motywu poza providerem (np. niezależne drzewo MUI, test migawkowy),
a nie do przekazywania go z powrotem do providera.

Poza motywem provider konfiguruje `CacheProvider` z Emotion,
`ThemeProvider` z MUI, `PrismContext`, `LocalizationProvider` z dayjs
(`dateAdapterLocale`, `dateLocaleText`), globalne style filtrów widzenia oraz
`CssBaseline`. **Nie** montuje on `<SnackbarProvider>` ani
`<PrismIconProvider>` — zamontuj `<SnackbarProvider>` jawnie, gdy wywołujesz
`useSnackbar()`, a `<PrismIconProvider>`, gdy nadpisujesz rodzinę ikon
semantycznych.

W bardziej rozbudowanych aplikacjach użyj `<ProviderStack>` (lub `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` z `@omnitron-dev/prism/core`), aby przejrzyście układać warstwy
wielu providerów:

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
opcjonalną trwałością w `localStorage`). Użyj
`createPrismStore` dla stanu ogólnego oraz `createPersistedStore`
dla stanu trwałego z migracją świadomą wersji:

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
oraz funkcję zwrotną `migrate` w opcjach utrwalania:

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

Gdy podbijesz `version`, stan utrwalony ze starszych wersji
przechodzi przez `migrate` przed jego przyjęciem. (Zobacz też pomocniki
wersjonowanych ustawień w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację wzroku poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać
rzeczywisty interfejs i proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Fabrycznie skonfigurowane powiązania auth + UI dla aplikacji komunikujących się
z backendem Titan poprzez Netron:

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
`GuestGuard`, `Show`, `Hide`), transporty tokenów klienta (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware błędów uwierzytelniania (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) oraz wszystkie hooki `@omnitron-dev/netron-react` — pełną
dokumentację hooków znajdziesz w [netron/react](../netron/react.md).

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI wykorzystuje szablony z katalogu `templates/` (dostarczanego razem z
pakietem) oraz schemat z `registry.json` dla metadanych dostępnych
komponentów.

## Dobre praktyki {#best-practices}

- **Wybieraj najmniejszą warstwę.** [`<DashboardBlock>`](./blocks.md)
  jest szybszy niż składanie widoku z 12 komponentów, ale ogranicza
  Cię do swojego API propsów. Zejdź do [`<DashboardLayout>`](./layouts.md)
  + komponentów, gdy potrzebujesz elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wiele providerów tworzy
  konfliktujące konteksty motywu i duplikuje reguły `CssBaseline`.
- **Używaj zadeklarowanych punktów wejścia.** Sprawdź [indeks API](../../reference/api-index.mdx);
  dowolne ścieżki do pojedynczych komponentów nie są publikowane.
- **Używaj formularzy opartych na schematach.** [`<Field>` +
  `SchemaProvider`](./forms.md) zapewnia spójny UX bez powtarzalnego kodu
  dla każdego pola.
- **Wyświetlaj błędy formularza w linii przez `<FormAlert>`**; toasty
  (`<Snackbar>`) zarezerwuj dla ulotnych zdarzeń w tle.
- **`createPrismStore` / `createPersistedStore` zamiast surowego
  Zustand** dla każdego utrwalanego stanu — pomocniki wersjonowanych ustawień
  obsługują migracje.

### Dalsze przewodniki {#further-guides}

- [Stan i trwałość](./state.md) — magazyny, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — każdy zadeklarowany publiczny eksport.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z
  propsami i przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Układy](./layouts.md) — trzy szkielety aplikacji
- [Motyw](./theme.md) — paleta, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schematach
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
