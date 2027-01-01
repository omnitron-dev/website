---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React in produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system. Componenti pre-composti e
sensibili al tema, insieme a interi blocchi UI per costruire frontend React
di produzione — basato su **MUI v9** + **React 19**, integrato con
**react-hook-form + zod** e pronto all'uso per **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Per i React Server Components, posiziona i provider e i componenti interattivi
di Prism sul boundary client. Gli entry point UI pubblicati dichiarano
`"use client"`. Gli entry point neutrali lato server privi di `"use client"` (e
senza dipendenze runtime da React o MUI) includono `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` e `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomi React 19 + MUI v9"}
Prism utilizza i pattern più recenti di entrambi gli upstream:

- **Niente `forwardRef`** — React 19 instrada `ref` direttamente attraverso le
  prop, quindi ogni componente accetta `ref` come una normale prop.
- **API `slotProps`** — il sostituto in v9 per le famiglie legacy
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la sintassi abbreviata
  `<Grid item xs={...}>` della v1 non esiste più.
- **Classi di posizione per i controlli raggruppati** —
  `ToggleButtonGroup` e `ButtonGroup` contrassegnano i figli con
  `firstButton` / `middleButton` / `lastButton`; gli override del tema fanno
  riferimento a queste classi anziché al selettore di fratelli deprecato
  `:not(:first-of-type)`.

Consulta [Componenti → Refs (React 19)](./components.md#refs-react-19)
e [Componenti → MUI v9 slot props](./components.md#mui-v9-slot-props)
per il promemoria rapido sulla migrazione lato consumer.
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

- [**Blocks**](./blocks.md) — copia un `<DashboardBlock>`, compila gli slot e
  pubblica subito una schermata.
- [**Layouts**](./layouts.md) — gestisci direttamente il routing; usa
  `<DashboardLayout>` per la shell.
- [**Components**](./components.md) — componi l'interfaccia partendo da
  `<Card>` / `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — palette, tipografia, ombre, densità, modalità
  scura.
- [**Forms**](./forms.md) — form basati su schema con `<Field>` +
  `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 55 hook React.
- [**Maps**](./maps.md) — mappa MapLibre self-hosted, marker, selettore di
  punti e layer di copertura.

## Export dei subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con corrispondenti
dichiarazioni JavaScript e TypeScript. Ad esempio, sono disponibili
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` e `./components/map`. Una directory sorgente da sola non
crea un percorso di importazione pubblico; non esistono export wildcard per i
componenti.

Gli import nominali dalla root o da `./components` scartano i moduli dei
componenti non utilizzati. Importare `Card` non include nel bundle l'editor,
le mappe o i motori dei grafici. Scegli un subpath pubblico quando rende più
chiaro il boundary di lazy-loading di una route. Editor, mappe, documenti di
ricerca e selettori di emoji dovrebbero caricarsi insieme alle route che li
utilizzano.

Importa esplicitamente gli entry point `styles.css` documentati per i componenti
che richiedono CSS; questi stili mantengono il loro effetto collaterale e
sopravvivono all'ottimizzazione di produzione, mentre le dichiarazioni `.d.ts`
pubblicate rimuovono gli import CSS interni con side-effect e preservano
l'estensione dei tipi dello store Immer di Zustand. La registrazione della
locale del calendario resta associata al rispettivo componente. La CI compila i
consumer dall'archivio reale del pacchetto e verifica sia la rimozione delle
dipendenze inutilizzate sia la conservazione delle dipendenze di calendario,
mappa e fogli di stile. Esegui `pnpm check:packages` dopo la build del workspace
(oppure `pnpm -F @omnitron-dev/prism run test:dist` per ispezionare
direttamente gli entry point compilati, gli import statici e i budget in byte).
Misura separatamente i chunk finali dell'applicazione: la dimensione dipende dai
componenti selezionati, dalle peer dependency e dai boundary delle route.


| Subpath | Cosa esporta |
| ------- | --------------- |
| `@omnitron-dev/prism` | Import nominali da tutta l'API pubblica; i moduli non utilizzati vengono scartati |
| `@omnitron-dev/prism/ui` | Primitive MUI v9 selezionate (118 export), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palette, tipografia, ombre, preset, utility per i colori, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Override del tema condiviso per il brand Omnitron (`omnitronTheme`), token e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (accetta `muiLocale`), `<ProviderStack>`, combinatori di provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` a LTR fisso, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` senza includere `stylis-plugin-rtl` nel bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Import nominali dal catalogo dei componenti (oltre a 38 subpath per singolo componente sotto `/components/*` — vedi [Catalogo dei componenti](./components.md#opt-in-component-imports) — e 5 subpath `styles.css` con side-effect per `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` senza selettori di data/ora o bundle dell'editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre (caricata in lazy-loading con PMTiles al mount), marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e ricerca luoghi |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con blocchi di codice con syntax highlighting, in un proprio chunk dedicato |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con blocchi di codice modificabili in testo semplice — omette le grammatiche lowlight e il selettore di linguaggio |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` in sola lettura e `registerTipTapNode` senza dipendenze dell'editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` renderer sanitizzato per Markdown + HTML senza grammatiche di syntax highlighting |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` renderer di glifi senza il catalogo di ricerca del selettore di emoji |
| `@omnitron-dev/prism/components/emoji-picker` | Solo `<EmojiPicker>` — il dataset è ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` senza la barra degli strumenti completa dei filtri o il barrel delle icone |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pillola di stato autonoma |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutrale lato server (nessun `"use client"`, né React o MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utility neutrali lato server per la formattazione di decimali e importi in coin (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tutti i 55 hook React |
| `@omnitron-dev/prism/state` | Factory per store basati su Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione della vista |
| `@omnitron-dev/prism/netron` | RPC Netron unificato, tipi per letture limitate (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guardie di autenticazione, UI di connessione (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), trasporti di token e hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher neutrali lato server (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (usati dal binario `prism`) |

Il tree-shaking funziona su ogni subpath — importa lo scope più ristretto di
cui il tuo bundler ha bisogno.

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
`createPrismTheme()` per passarglielo, e non esiste alcuna prop `theme` a cui
assegnarlo. Legge lo store delle impostazioni (persistito, così le scelte
dell'utente sopravvivono al ricaricamento della pagina), usa `defaultSettings`
come fallback per ciò che non è impostato, risolve `mode: 'system'` in base
alla preferenza del sistema operativo e invoca `createPrismTheme()` con il
risultato. La console di Omnitron fornisce `mode`, `preset` e `direction` tramite
questa interfaccia di impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` e `navLayout`. Per personalizzazioni a
livello MUI usa `themeOverrides`, che viene unito al tema generato; `config`
trasporta la configurazione non legata al tema. `createPrismTheme()` è esportato
per costruire un tema al di fuori del provider (un albero MUI autonomo, uno
snapshot test), non per passarlo nuovamente al provider.

Oltre al tema, il provider configura `CacheProvider` di Emotion,
`ThemeProvider` di MUI, `PrismContext`, `LocalizationProvider` di dayjs
(`dateAdapterLocale`, `dateLocaleText`), gli stili globali dei filtri visivi e
`CssBaseline`. **Non** monta `<SnackbarProvider>` né `<PrismIconProvider>` —
monta `<SnackbarProvider>` esplicitamente quando chiami `useSnackbar()`, e
`<PrismIconProvider>` quando esegui l'override della famiglia di icone
semantiche.

Per applicazioni più articolate, usa `<ProviderStack>` (oppure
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

Prism include factory per store basate su Zustand (con Immer + DevTools +
persistenza opzionale su localStorage integrati). Usa `createPrismStore` per lo
stato generale e `createPersistedStore` per lo stato persistito con migrazione
basata sulla versione:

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

Per preferenze persistite con migrazioni, passa una `version` insieme a una
callback `migrate` tramite le opzioni di persistenza:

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

Quando incrementi `version`, lo stato persistito delle versioni precedenti
passa attraverso `migrate` prima di essere adottato. (Vedi anche gli helper per
le impostazioni versionate in `@omnitron-dev/prism/state`.)

## Accessibilità {#accessibility}

`@omnitron-dev/prism/accessibility` esporta la simulazione della vista tramite
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per la
superficie effettiva e un flusso di verifica a livello applicativo.

## Integrazione con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding preconfigurati per autenticazione e UI per applicazioni che comunicano con un backend Titan tramite Netron:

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

L'entry point `@omnitron-dev/prism/netron` riesporta inoltre i componenti UI per stato di connessione e autorizzazione (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), i trasporti per i token lato client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), i middleware per gli errori di autenticazione (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (con `SensitiveQueryOptions`) e tutti gli hook di `@omnitron-dev/netron-react` — consulta [netron/react](../netron/react.md) per il riferimento completo agli hook.

## CLI — eseguibile `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilizza i template presenti in `templates/` (distribuiti con il pacchetto) insieme allo schema in `registry.json` per i metadati dei componenti disponibili.

## Best practice {#best-practices}

- **Scegli il livello più piccolo.** Un [`<DashboardBlock>`](./blocks.md) è più veloce da usare rispetto a comporlo da 12 componenti, ma ti vincola alla sua API di prop. Scendi a [`<DashboardLayout>`](./layouts.md) + componenti quando hai bisogno di flessibilità.
- **Un solo `<PrismProvider>` per app.** Più provider creano contesti di tema in conflitto e duplicano le regole `CssBaseline`.
- **Usa gli entry point dichiarati.** Consulta l'[indice API](../../reference/api-index.mdx); percorsi arbitrari per singolo componente non sono pubblicati.
- **Usa form guidati da schema.** [`<Field>` + `SchemaProvider`](./forms.md) produce una UX coerente senza alcun boilerplate per singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva i toast (`<Snackbar>`) agli eventi transitori in background.
- **Preferisci `createPrismStore` / `createPersistedStore` a Zustand puro** per qualsiasi stato persistente — gli helper per le impostazioni versionate gestiscono le migrazioni.

### Guide di approfondimento {#further-guides}

- [Stato e persistenza](./state.md) — store, hydration e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni il codice sorgente locale dei componenti.
- [Indice API](../../reference/api-index.mdx) — ogni esportazione pubblica dichiarata.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — oltre 50 widget con prop ed esempi
- [Blocchi](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layout](./layouts.md) — tre shell applicative
- [Tema](./theme.md) — palette, tipografia, modalità scura
- [Form](./forms.md) — pattern per form basati su schema
- [Catalogo degli hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — il client RPC
- [netron-react](../netron/react.md) — hook React per RPC
- [Panoramica del frontend](../overview.md) — il quadro complessivo dei tre pacchetti
