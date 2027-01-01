---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React di produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system. Componenti pre-composti e consapevoli del tema e interi blocchi UI per realizzare frontend React di produzione — basato su **MUI v9** + **React 19**, integrato con **react-hook-form + zod**, pronto per **Vite / Next / Remix** fin da subito.

```bash
pnpm add @omnitron-dev/prism
```

Per i React Server Components, posiziona i provider e i componenti Prism interattivi al confine client. Gli entry point UI pubblicati dichiarano `"use client"`. Gli entry point server-neutral senza `"use client"` (e privi di dipendenze runtime da React o MUI) includono `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` e `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomi React 19 + MUI v9"}
Prism adotta i pattern più recenti di entrambi gli upstream:

- **Niente `forwardRef`** — React 19 instrada `ref` direttamente attraverso le prop, quindi ogni componente riceve `ref` come una normale prop.
- **API `slotProps`** — il sostituto della v9 per le famiglie legacy `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la sintassi abbreviata `<Grid item xs={...}>` della v1 non esiste più.
- **Classi di posizione per i controlli raggruppati** — `ToggleButtonGroup` e `ButtonGroup` contrassegnano i figli con `firstButton` / `middleButton` / `lastButton`; gli override del tema puntano a queste classi invece che al selettore di fratelli deprecato `:not(:first-of-type)`.

Consulta [Componenti → Ref (React 19)](./components.md#refs-react-19) e [Componenti → Slot prop di MUI v9](./components.md#mui-v9-slot-props) per il promemoria di migrazione lato consumer.
:::

## Tre livelli di API {#three-layers-of-api}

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

Scegli il livello più adatto alle tue esigenze:

- [**Blocchi**](./blocks.md) — copia un `<DashboardBlock>`, popola gli slot e rilascia una schermata.
- [**Layout**](./layouts.md) — mantieni il controllo del routing; usa `<DashboardLayout>` per la shell.
- [**Componenti**](./components.md) — assembla partendo da `<Card>` / `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palette, tipografia, ombre, densità, dark mode.
- [**Form**](./forms.md) — form basati su schema con `<Field>` + `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 55 hook React.
- [**Mappe**](./maps.md) — mappa MapLibre self-hosted, marker, selettore di punti e layer di copertura.

## Esportazioni di subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con relative dichiarazioni JavaScript e TypeScript. Ad esempio, sono disponibili `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` e `./components/map`. Una directory sorgente da sola non crea un percorso di importazione pubblico; non esistono export wildcard dei componenti.

Gli import nominali dalla root o da `./components` scartano i moduli di componenti inutilizzati. Importare `Card` non trattiene nel bundle l'editor, le mappe o i motori dei grafici. Scegli un subpath pubblico quando rende più chiaro il confine di lazy-loading di una rotta. Editor, mappe, documenti di ricerca e selettori emoji dovrebbero caricarsi insieme alle rotte che li utilizzano.

Importa esplicitamente gli entry `styles.css` documentati per i componenti che richiedono CSS; questi stili mantengono i propri side-effect e sopravvivono all'ottimizzazione di produzione, mentre le dichiarazioni `.d.ts` pubblicate rimuovono gli import CSS interni con side-effect e conservano l'estensione di tipo dello store Immer di Zustand. La registrazione della locale del calendario resta associata al rispettivo componente. La CI compila i consumer dall'archivio reale del pacchetto e verifica sia la rimozione delle dipendenze inutilizzate sia la preservazione delle dipendenze di calendario, mappe e fogli di stile. Esegui `pnpm check:packages` dopo la build del workspace (oppure `pnpm -F @omnitron-dev/prism run test:dist` per ispezionare direttamente gli entry point compilati, gli import statici e i budget in byte). Misura separatamente i chunk finali dell'applicazione: la dimensione dipende dai componenti selezionati, dalle peer dependency e dai confini delle rotte.


| Subpath | Cosa esporta |
| ------- | ------------ |
| `@omnitron-dev/prism` | Import nominali da tutta l'API pubblica; i moduli inutilizzati vengono scartati |
| `@omnitron-dev/prism/ui` | Primitive MUI v9 curate (118 export), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palette, tipografia, ombre, preset, utility per i colori, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Override condivisi del tema del brand Omnitron (`omnitronTheme`), token e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (accetta `muiLocale`), `<ProviderStack>`, combinatori di provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` a LTR fisso, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` senza includere `stylis-plugin-rtl` nel bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Viste di autenticazione standalone (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Import nominali dal catalogo dei componenti (oltre a 38 subpath per singolo componente sotto `/components/*` — vedi [Catalogo dei componenti](./components.md#opt-in-component-imports) — e 5 subpath `styles.css` con side-effect per `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` senza bundle di selettori data/ora o editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre (caricata in lazy-loading con PMTiles al mount), marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e ricerca luoghi |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con blocchi di codice con evidenziazione della sintassi, come chunk separato |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con blocchi di codice modificabili in testo semplice — omette le grammatiche lowlight e il selettore di linguaggio |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` in sola lettura e `registerTipTapNode` senza dipendenze dell'editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` renderer sanitizzato di Markdown + HTML senza grammatiche di syntax highlighting |
| `@omnitron-dev/prism/components/emoji` | Renderer di glifi `<Emoji>` senza il catalogo di ricerca del selettore emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Solo `<EmojiPicker>` — il dataset è di ~80 kB gzippati |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` senza l'intera toolbar dei filtri o il barrel delle icone |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Pillola di stato standalone `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` server-neutral (senza `"use client"`, senza React né MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utility server-neutral per la formattazione di decimali e importi di valuta (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tutti i 55 hook React |
| `@omnitron-dev/prism/state` | Factory di store basata su Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione della vista |
| `@omnitron-dev/prism/netron` | RPC Netron unificato, tipi per letture delimitate (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard di autenticazione, UI di connessione (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), trasporti token e hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher server-neutral (`createHttpClient`, `http`; oltre al tipo `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (usati dal binario `prism`) |

Il tree-shaking funziona su ogni subpath — importa lo scope più piccolo necessario al tuo bundler.

## Configurazione minima {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="it" />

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

`<PrismProvider>` costruisce il tema autonomamente — non devi chiamare `createPrismTheme()` e passarglielo, né esiste alcuna prop `theme` a cui passarlo. Legge lo store delle impostazioni (persistito, così che le scelte dell'utente sopravvivano al ricaricamento), ricorre a `defaultSettings` per tutto ciò che non è impostato, risolve `mode: 'system'` rispetto alle preferenze del sistema operativo e chiama `createPrismTheme()` con il risultato. La console Omnitron fornisce `mode`, `preset` e `direction` tramite questa interfaccia di impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` e `navLayout`. Per escape a livello di MUI usa `themeOverrides`, che viene unito al tema generato; `config` trasporta la configurazione non relativa al tema. `createPrismTheme()` è esportato per costruire un tema all'esterno del provider (un albero MUI standalone, uno snapshot test), non per reintrodurne uno al suo interno.

Oltre al tema, il provider configura `CacheProvider` di Emotion, `ThemeProvider` di MUI, `PrismContext`, `LocalizationProvider` di dayjs (`dateAdapterLocale`, `dateLocaleText`), gli stili globali dei filtri per la vista e `CssBaseline`. **Non** monta `<SnackbarProvider>` né `<PrismIconProvider>` — monta esplicitamente `<SnackbarProvider>` quando chiami `useSnackbar()` e `<PrismIconProvider>` quando esegui l'override della famiglia di icone semantiche.

Per applicazioni più sofisticate, usa `<ProviderStack>` (oppure `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` da `@omnitron-dev/prism/core`) per stratificare più provider in modo pulito:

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

## Gestione dello stato — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism include factory di store basate su Zustand (con Immer + DevTools + persistenza opzionale su localStorage integrati). Usa `createPrismStore` per lo stato generico e `createPersistedStore` per lo stato persistito con migrazione consapevole della versione:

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

Per preferenze persistite con migrazioni, passa una `version` insieme a una callback `migrate` tramite le opzioni di persistenza:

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

Quando incrementi `version`, lo stato persistito delle versioni precedenti passa attraverso `migrate` prima di essere adottato. (Vedi anche gli helper per le impostazioni versionate in `@omnitron-dev/prism/state`.)

## Accessibilità {#accessibility}

`@omnitron-dev/prism/accessibility` esporta la simulazione della vista tramite `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e `getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per l'API effettiva e un flusso di verifica a livello applicativo.

## Integrazione Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding preconfigurati per autenticazione e UI per applicazioni che comunicano con un backend
Titan tramite Netron:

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

Per configurazioni multi-backend:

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

L'entry point `@omnitron-dev/prism/netron` riesporta inoltre i componenti UI per lo stato di connessione
e l'autorizzazione (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), i trasporti dei token client (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), i middleware per gli errori di autenticazione (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) e gli hook React `useNetron*` (`useNetronQuery`,
`useNetronSensitiveQuery` con `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — importa `useQueries`,
`LocalTokenStorage` e `MemoryTokenStorage` direttamente da `@omnitron-dev/netron-react`
o `@omnitron-dev/netron-browser`). Consulta
[netron/react](../netron/react.md) per il riferimento completo agli hook.

## CLI — eseguibile `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilizza i template in `templates/` (distribuiti con il
pacchetto) insieme allo schema in `registry.json` per i metadati dei
componenti disponibili.

## Best practice {#best-practices}

- **Scegli il layer più piccolo.** Un [`<DashboardBlock>`](./blocks.md)
  è più rapido da usare rispetto a comporlo da 12 componenti, ma ti vincola
  alla sua API di prop. Scendi a [`<DashboardLayout>`](./layouts.md)
  + componenti quando hai bisogno di flessibilità.
- **Un solo `<PrismProvider>` per applicazione.** Provider multipli creano
  contesti di tema in conflitto e duplicano le regole di `CssBaseline`.
- **Usa gli entry point dichiarati.** Consulta l'[indice delle API](../../reference/api-index.mdx);
  i percorsi arbitrari per singolo componente non sono pubblicati.
- **Usa form guidati da schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) offre una UX coerente senza alcun
  boilerplate per singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva
  i toast (`<Snackbar>`) agli eventi transitori in background.
- **Preferisci `createPrismStore` / `createPersistedStore` a Zustand
  puro** per qualsiasi stato persistente — gli helper per le impostazioni
  versionate gestiscono le migrazioni.

### Guide di approfondimento {#further-guides}

- [Stato e persistenza](./state.md) — store, hydration e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni i sorgenti locali dei componenti.
- [Indice delle API](../../reference/api-index.mdx) — tutti gli export pubblici dichiarati.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — oltre 50 widget con
  prop ed esempi
- [Blocchi](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layout](./layouts.md) — tre shell applicative
- [Tema](./theme.md) — palette, tipografia, dark mode
- [Form](./forms.md) — pattern per form basati su schema
- [Catalogo degli hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — il client RPC
- [netron-react](../netron/react.md) — hook React per RPC
- [Panoramica frontend](../overview.md) — il quadro d'insieme dei tre pacchetti
