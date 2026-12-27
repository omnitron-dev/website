---
sidebar_position: 1
id: "pl/frontend/prism/index"
slug: "/pl/docs/frontend/prism"
title: "Przegląd"
description: "System projektowy dla produkcyjnych frontendów React — MUI v9 + Prism."
locale: "pl"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> to system projektowy. Gotowe, świadome motywu
komponenty oraz całe bloki interfejsu użytkownika do budowania produkcyjnych
frontendów React — oparty na **MUI v9** + **React 19**, zintegrowany z
**react-hook-form + zod** i gotowy do pracy z **Vite / Next / Remix** od razu
po zainstalowaniu.

```bash
pnpm add @omnitron-dev/prism
```

W przypadku React Server Components umieść providery oraz interaktywne komponenty
Prism na granicy klienta. Opublikowane punkty wejścia UI deklarują dyrektywę
`"use client"`. Do wywołań HTTP po stronie serwera zaimportuj bezpośrednio
`@omnitron-dev/prism/http`.

:::tip{title="Idiomy React 19 + MUI v9"}
Prism wykorzystuje najnowsze wzorce obu bibliotek bazowych:

- **Brak `forwardRef`** — React 19 przekazuje `ref` bezpośrednio przez
  propsy, dlatego każdy komponent przyjmuje `ref` jako zwykły prop.
- **API `slotProps`** — następca w v9 dla przestarzałych rodzin propsów
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Zunifikowany `<Grid>` z `size={{ xs, sm, md }}`** — skrócona składnia
  `<Grid item xs={...}>` z v1 została usunięta.
- **Klasy pozycyjne dla zgrupowanych kontrolek** — `ToggleButtonGroup` oraz
  `ButtonGroup` oznaczają komponenty potomne klasami `firstButton` /
  `middleButton` / `lastButton`; nadpisania motywu kierują się na te klasy
  zamiast przestarzałego selektora sąsiada `:not(:first-of-type)`.

Zobacz [Komponenty → Referencje (React 19)](./components.md#refs-react-19)
oraz [Komponenty → Propsy slotów MUI v9](./components.md#mui-v9-slot-props),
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

- [**Bloki**](./blocks.md) — skopiuj `<DashboardBlock>`, wypełnij sloty
  i wdróż gotowy ekran.
- [**Układy**](./layouts.md) — zachowaj pełną kontrolę nad routingiem; użyj
  `<DashboardLayout>` jako szkieletu aplikacji.
- [**Komponenty**](./components.md) — składaj interfejs z `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Motyw**](./theme.md) — paleta, typografia, cienie, gęstość oraz tryb
  ciemny.
- [**Formularze**](./forms.md) — formularze oparte na schematach z użyciem
  `<Field>` + `SchemaProvider`.
- [**Katalog hooków**](./hooks-catalog.md) — wszystkie 48 hooków Reacta.
- [**Mapy**](./maps.md) — samodzielnie hostowana mapa MapLibre, znaczniki,
  selektor punktów oraz warstwa zasięgu.

## Eksporty podścieżek {#subpath-exports}

Publiczne podścieżki są jawnymi eksportami pakietu z odpowiadającymi im
deklaracjami JavaScript i TypeScript. Dostępne są na przykład
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` oraz `./components/map`. Sam katalog źródłowy nie tworzy
publicznej ścieżki importu; nie ma eksportów wieloznacznych (wildcard) dla
komponentów.

Nazwane importy z głównego punktu wejścia lub `./components` odrzucają
nieużywane moduły komponentów. Zaimportowanie `Card` nie zatrzymuje w paczce
edytora, map ani silników wykresów. Wybierz publiczną podścieżkę, gdy poprawia
to przejrzystość granicy leniwego ładowania (lazy-loading) trasy. Edytory,
mapy, dokumenty badawcze oraz selektory emoji powinny ładować się wraz z
trasami, które z nich korzystają.

Jawnie importuj udokumentowane wpisy `styles.css` dla komponentów wymagających
CSS; style te zachowują efekty uboczne (side-effects) i przetrwają optymalizację
produkcyjną. Rejestracja ustawień regionalnych kalendarza pozostaje przy jego
komponencie. CI buduje aplikacje konsumenckie z rzeczywistego archiwum pakietu
i weryfikuje zarówno usuwanie nieużywanych zależności, jak i zachowanie
zależności kalendarza, map oraz arkuszy stylów. Uruchom `pnpm check:packages`
po zbudowaniu przestrzeni roboczej, aby powtórzyć tę weryfikację. Rozmiar
końcowych chunków aplikacji mierz osobno: zależy on od wybranych komponentów,
zależności równorzędnych (peers) oraz granic tras.


| Podścieżka | Co eksportuje |
| ---------- | ------------- |
| `@omnitron-dev/prism` | Nazwane importy z całego publicznego API; nieużywane moduły są odrzucane |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, typografia, cienie, presety |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, prymitywy kontekstu |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Nazwane importy z katalogu komponentów |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, znaczniki, warstwy i wyszukiwanie miejsc |
| `@omnitron-dev/prism/components/editor` | Sam `<Editor>`, jako osobny chunk |
| `@omnitron-dev/prism/components/emoji-picker` | Sam `<EmojiPicker>` — zbiór danych ma ~80 kB gz |
| `@omnitron-dev/prism/forms` | Pomocniki formularzy opartych na schematach |
| `@omnitron-dev/prism/hooks` | 48 hooków Reacta |
| `@omnitron-dev/prism/state` | Fabryka magazynów oparta na Zustand |
| `@omnitron-dev/prism/accessibility` | Provider symulacji wzroku oraz kontrolki |
| `@omnitron-dev/prism/netron` | Wstępnie skonfigurowane powiązania uwierzytelniania i UI dla Netron |
| `@omnitron-dev/prism/http` | Pomocniki zapytań HTTP |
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

`<PrismProvider>` sam buduje motyw — nie wywołujesz `createPrismTheme()` i nie
przekazujesz go ręcznie, nie ma też propa `theme`, do którego można by go
przekazać. Provider odczytuje magazyn ustawień (utrwalony, więc wybory
użytkownika przetrwają przeładowanie strony), dla nieustawionych opcji sięga po
`defaultSettings`, rozwiązuje `mode: 'system'` względem preferencji systemu
operacyjnego i wywołuje `createPrismTheme()` z uzyskanym wynikiem. Konsola
Omnitron dostarcza `mode`, `preset` oraz `direction` przez ten interfejs
ustawień.

`defaultSettings` przyjmuje `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` oraz `navLayout`. Do bezpośrednich
modyfikacji na poziomie MUI użyj `themeOverrides`, które jest łączone z
wygenerowanym motywem; `config` przenosi konfigurację niezwiązaną z motywem.
`createPrismTheme()` jest eksportowane do budowania motywu poza providerem
(samodzielne drzewo MUI, test migawkowy), a nie do przekazywania go z powrotem
do providera.

Poza samym motywem provider konfiguruje `ThemeProvider` z MUI, `CssBaseline`,
host powiadomień (snackbar), rejestr ikon oraz kontekst lokalizacji
(`dateAdapterLocale`, `dateLocaleText`).

W bardziej rozbudowanych aplikacjach użyj `<ProviderStack>`, aby czysto
ułożyć wiele providerów warstwowo:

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

Prism dostarcza fabryki magazynów oparte na Zustand (z wbudowanymi Immer +
DevTools + opcjonalną persystencją w localStorage). Użyj `createPrismStore`
do ogólnego stanu oraz `createPersistedStore` do stanu utrwalanego z obsługą
migracji wersji:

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

Gdy podbijesz `version`, utrwalony stan ze starszych wersji przechodzi przez
`migrate` przed jego załadowaniem. (Zobacz też pomocniki wersjonowanych
ustawień w `@omnitron-dev/prism/state`.)

## Dostępność {#accessibility}

`@omnitron-dev/prism/accessibility` eksportuje symulację wad wzroku poprzez
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` oraz
`getVisionModeStyles`. Zobacz [Dostępność](./accessibility.md), aby poznać
rzeczywisty interfejs i proces weryfikacji na poziomie aplikacji.

## Integracja z Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Wstępnie skonfigurowane powiązania uwierzytelniania i UI dla aplikacji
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

Powiązania reeksportują hooki `@omnitron-dev/netron-react` — pełną dokumentację
hooków znajdziesz w [netron/react](../netron/react.md).

## CLI — plik binarny `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI korzysta z szablonów z `templates/` (dostarczanych z pakietem) oraz ze
schematu w `registry.json` zawierającego metadane dostępnych komponentów.

## Dobre praktyki {#best-practices}

- **Wybieraj najmniejszą warstwę.** [`<DashboardBlock>`](./blocks.md) jest
  szybszy niż składanie widoku z 12 komponentów, ale ogranicza Cię do swojego
  API propsów. Zejdź do [`<DashboardLayout>`](./layouts.md) + komponenty,
  gdy potrzebujesz większej elastyczności.
- **Jeden `<PrismProvider>` na aplikację.** Wiele providerów tworzy
  zduplikowane hosty powiadomień (snackbar) i niespójne konteksty motywu.
- **Korzystaj z zadeklarowanych punktów wejścia.** Sprawdź [indeks API](../../reference/api-index.mdx);
  dowolne ścieżki do pojedynczych komponentów nie są publikowane.
- **Używaj formularzy sterowanych schematem.** [`<Field>` + `SchemaProvider`](./forms.md)
  zapewniają spójny UX bez powtarzalnego kodu dla każdego pola.
- **Wyświetlaj błędy formularza bezpośrednio przez `<FormAlert>`**; toasty
  (`<Snackbar>`) zarezerwuj dla ulotnych zdarzeń w tle.
- **`createPrismStore` / `createPersistedStore` zamiast surowego Zustand**
  dla każdego utrwalanego stanu — pomocniki wersjonowanych ustawień obsługują
  migracje.

### Dalsze przewodniki {#further-guides}

- [Stan i persystencja](./state.md) — magazyny, hydracja i migracje.
- [Klient HTTP](./http.md) — żądania REST, anulowanie i interceptory.
- [CLI komponentów](./cli.md) — kopiowanie i utrzymywanie lokalnego kodu
  źródłowego komponentów.
- [Indeks API](../../reference/api-index.mdx) — każdy zadeklarowany publiczny
  eksport.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — ponad 50 widżetów z propsami i
  przykładami
- [Bloki](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Układy](./layouts.md) — trzy szkielety aplikacji
- [Motyw](./theme.md) — paleta, typografia, tryb ciemny
- [Formularze](./forms.md) — wzorce formularzy opartych na schematach
- [Katalog hooków](./hooks-catalog.md) — hooki Reacta
- [netron-browser](../netron/browser.md) — klient RPC
- [netron-react](../netron/react.md) — hooki Reacta dla RPC
- [Przegląd frontendu](../overview.md) — obraz wszystkich trzech pakietów
