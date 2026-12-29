---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React in produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system: componenti precomposti e
sensibili al tema, insieme a interi blocchi UI per costruire frontend React
in produzione — basato su **MUI v9** + **React 19**, integrato con
**react-hook-form + zod**, pronto all'uso per **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Per i React Server Components, posiziona i provider e i componenti Prism
interattivi al confine client (`client boundary`). Gli entry point UI
pubblicati dichiarano `"use client"`. Gli entry point neutrali lato server
senza `"use client"` (e senza dipendenze runtime da React o MUI) includono
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` e
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomi di React 19 + MUI v9"}
Prism adotta i pattern più recenti di entrambi gli upstream:

- **Niente `forwardRef`** — React 19 instrada `ref` direttamente attraverso le
  props, quindi ogni componente accetta `ref` come una normale prop.
- **API `slotProps`** — il sostituto in v9 delle famiglie legacy
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la sintassi abbreviata
  `<Grid item xs={...}>` della v1 è stata rimossa.
- **Classi di posizione per i controlli raggruppati** —
  `ToggleButtonGroup` e `ButtonGroup` marcano i figli con
  `firstButton` / `middleButton` / `lastButton`; gli override del tema
  prendono di mira queste classi anziché il selettore di fratelli deprecato
  `:not(:first-of-type)`.

Consulta [Componenti → Refs (React 19)](./components.md#refs-react-19)
e [Componenti → Slot props di MUI v9](./components.md#mui-v9-slot-props)
per il promemoria di migrazione lato consumer.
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

- [**Blocchi**](./blocks.md) — copia un `<DashboardBlock>`, compila gli
  slot e rilascia una schermata.
- [**Layout**](./layouts.md) — gestisci direttamente il routing; usa
  `<DashboardLayout>` come shell.
- [**Componenti**](./components.md) — componi l'interfaccia partendo da
  `<Card>` / `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palette, tipografia, ombreggiature,
  densità e modalità scura.
- [**Form**](./forms.md) — form basati su schema con `<Field>` +
  `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 55 hook React.
- [**Mappe**](./maps.md) — mappa MapLibre self-hosted, marker,
  selettore di punto e layer di copertura.

## Export dei subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con relative
dichiarazioni JavaScript e TypeScript. Ad esempio, sono disponibili
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` e `./components/map`. Una directory sorgente da sola non
crea un percorso di importazione pubblico; non esistono export wildcard dei
componenti.

Le importazioni nominali dalla root o da `./components` scartano i moduli dei
componenti non utilizzati. Importare `Card` non trattiene nel bundle
l'editor, le mappe o i motori per i grafici. Scegli un subpath pubblico quando
rende più chiaro il confine di lazy-loading di una rotta. Editor, mappe,
documenti di ricerca e selettori di emoji dovrebbero essere caricati insieme
alle rotte che li utilizzano.

Importa esplicitamente gli entry `styles.css` documentati per i componenti che
richiedono CSS; questi stili mantengono il loro effetto collaterale e
sopravvivono all'ottimizzazione in produzione, mentre le dichiarazioni `.d.ts`
pubblicate rimuovono gli import CSS interni con effetto collaterale e
conservano la type augmentation dello store Immer di Zustand. La registrazione
della locale del calendario rimane con il relativo componente. La CI compila
i consumer a partire dall'archivio reale del pacchetto e verifica sia la
rimozione delle dipendenze inutilizzate sia la conservazione delle dipendenze
di calendario, mappa e fogli di stile. Esegui `pnpm check:packages` dopo la
build del workspace (oppure `pnpm -F @omnitron-dev/prism run test:dist` per
ispezionare direttamente gli entry point compilati, gli import statici e i
budget in byte). Misura separatamente i chunk finali dell'applicazione: la
dimensione dipende dai componenti selezionati, dalle peer dependency e dai
confini delle rotte.


| Subpath | Cosa esporta |
| ------- | --------------- |
| `@omnitron-dev/prism` | Import nominali attraverso l'API pubblica; i moduli non utilizzati vengono scartati |
| `@omnitron-dev/prism/ui` | Primitive MUI v9 curate, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, tipografia, ombreggiature, preset, utilità per i colori, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Override condivisi del tema del brand Omnitron (`omnitronTheme`), token e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinatori di provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` a direzione fissa LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` senza includere `stylis-plugin-rtl` nel bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Import nominali dal catalogo dei componenti (oltre a 37 subpath per singolo componente sotto `/components/*` — vedi [Catalogo dei componenti](./components.md#opt-in-component-imports) — e 5 subpath `styles.css` con effetto collaterale per `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre (caricata in lazy-loading con PMTiles al mount), marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e ricerca luoghi |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con blocchi di codice con evidenziazione della sintassi, come chunk separato |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con blocchi di codice modificabili semplici — omette le grammatiche lowlight e il selettore di linguaggio |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` in sola lettura e `registerTipTapNode` senza dipendenze dell'editor |
| `@omnitron-dev/prism/components/markdown-view` | Renderer sanitizzato `<MarkdownView>` per Markdown + HTML senza grammatiche di evidenziazione della sintassi |
| `@omnitron-dev/prism/components/emoji` | Renderer di glifi `<Emoji>` senza il catalogo di ricerca del selettore emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Solo `<EmojiPicker>` — il dataset è circa ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` senza la barra completa dei filtri né il barrel delle icone |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pillola di stato autonoma |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutrale lato server (nessun `"use client"`, nessun React o MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilità neutrali lato server per la formattazione di decimali e importi di valuta (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tutti i 55 hook React |
| `@omnitron-dev/prism/state` | Factory di store basata su Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione della vista |
| `@omnitron-dev/prism/netron` | Netron RPC unificato, tipi per letture limitate (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guard di autenticazione, UI di connessione (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), trasporti di token e hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher neutrali lato server (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (utilizzati dal binario `prism`) |

Il tree-shaking funziona su ogni subpath — importa lo scope più ristretto
necessario al tuo bundler.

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

`<PrismProvider>` costruisce il tema autonomamente — non devi chiamare
`createPrismTheme()` per poi passarglielo, e non esiste alcuna prop `theme`
a cui passarlo. Legge lo store delle impostazioni (persistito, in modo che le
scelte dell'utente sopravvivano al ricaricamento della pagina), ricorre a
`defaultSettings` per qualsiasi valore non impostato, risolve `mode: 'system'`
rispetto alle preferenze del sistema operativo e invoca `createPrismTheme()`
con il risultato. La console di Omnitron fornisce `mode`, `preset` e
`direction` attraverso questa interfaccia delle impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` e `navLayout`. Per personalizzazioni a
livello MUI usa `themeOverrides`, che viene unito al tema generato; `config`
trasporta configurazioni non legate al tema. `createPrismTheme()` viene
esportata per costruire un tema al di fuori del provider (un albero MUI
autonomo, uno snapshot test), non per reinserirlo al suo interno.

Oltre al tema, il provider configura `CacheProvider` di Emotion,
`ThemeProvider` di MUI, `PrismContext`, `LocalizationProvider` di dayjs
(`dateAdapterLocale`, `dateLocaleText`), gli stili globali del filtro per la
vista e `CssBaseline`. **Non** monta `<SnackbarProvider>` né
`<PrismIconProvider>` — monta esplicitamente `<SnackbarProvider>` quando chiami
`useSnackbar()`, e `<PrismIconProvider>` quando sostituisci la famiglia di
icone semantiche.

Per applicazioni più complesse, usa `<ProviderStack>` (oppure
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` da `@omnitron-dev/prism/core`) per
stratificare più provider in modo pulito:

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

## Gestione dello stato — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism include factory di store basate su Zustand (con Immer + DevTools +
persistenza opzionale su localStorage integrata). Usa `createPrismStore` per
lo stato generale e `createPersistedStore` per lo stato persistito con
migrazione sensibile alla versione:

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

Per preferenze persistite con migrazioni, passa una `version` e una callback
`migrate` attraverso le opzioni di persistenza:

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

Quando incrementi `version`, lo stato persistito dalle versioni precedenti
viene elaborato tramite `migrate` prima di essere adottato. (Vedi anche gli
helper per le impostazioni versionate in `@omnitron-dev/prism/state`.)

## Accessibilità {#accessibility}

`@omnitron-dev/prism/accessibility` esporta la simulazione della vista tramite
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per
l'effettiva superficie API e un flusso di verifica a livello applicativo.

## Integrazione con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding pre-configurati di autenticazione + UI per applicazioni che
comunicano con un backend Titan tramite Netron:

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

L'entry point `@omnitron-dev/prism/netron` riesporta inoltre componenti UI per
lo stato di connessione e l'autorizzazione (`ConnectionAware`,
`RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), trasporti di token lato client
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
middleware per errori di autenticazione (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (con
`SensitiveQueryOptions`) e tutti gli hook di `@omnitron-dev/netron-react` —
consulta [netron/react](../netron/react.md) per il riferimento completo agli
hook.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilizza i template in `templates/` (distribuiti con il pacchetto)
insieme allo schema in `registry.json` per i metadati dei componenti
disponibili.

## Buone pratiche {#best-practices}

- **Scegli il livello più piccolo.** Un [`<DashboardBlock>`](./blocks.md)
  è più veloce rispetto a comporlo da 12 componenti, ma ti vincola
  alla sua API delle prop. Scendi a [`<DashboardLayout>`](./layouts.md)
  + componenti quando ti serve flessibilità.
- **Un solo `<PrismProvider>` per app.** Provider multipli creano
  contesti di tema in conflitto e regole `CssBaseline` duplicate.
- **Usa gli entry point dichiarati.** Consulta l'[indice API](../../reference/api-index.mdx);
  i percorsi arbitrari per singolo componente non vengono pubblicati.
- **Usa form guidati da schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX coerente senza
  boilerplate per singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva
  i toast (`<Snackbar>`) agli eventi transitori in background.
- **Preferisci `createPrismStore` / `createPersistedStore` rispetto a
  Zustand puro** per qualsiasi stato persistente: gli helper per le
  impostazioni con versioning gestiscono le migrazioni.

### Guide di approfondimento {#further-guides}

- [Stato e persistenza](./state.md) — store, hydration e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni il codice sorgente locale dei componenti.
- [Indice API](../../reference/api-index.mdx) — ogni export pubblico dichiarato.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — oltre 50 widget con
  prop ed esempi
- [Blocchi](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layout](./layouts.md) — tre shell applicative
- [Tema](./theme.md) — palette, tipografia, modalità scura
- [Form](./forms.md) — pattern per form basati su schema
- [Catalogo degli hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — il client RPC
- [netron-react](../netron/react.md) — hook React per RPC
- [Panoramica del frontend](../overview.md) — il quadro generale dei tre pacchetti
