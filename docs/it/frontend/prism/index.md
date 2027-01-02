---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React di produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system. Componenti pre-composti e
consapevoli del tema e interi blocchi UI per realizzare frontend React di
produzione — basato su **MUI v9** + **React 19**, integrato con
**react-hook-form + zod**, pronto all'uso per **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Con i React Server Components, posiziona i provider e i componenti interattivi
di Prism al confine del client. Gli entry point UI pubblicati dichiarano
`"use client"`. Gli entry point neutrali rispetto al server senza `"use client"`
(e privi di dipendenze runtime da React o MUI) includono
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` e
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomi di React 19 + MUI v9"}
Prism adotta i pattern più recenti di entrambi i progetti upstream:

- **Niente `forwardRef`** — React 19 passa `ref` direttamente attraverso le
  prop, quindi ogni componente accetta `ref` come una normale prop.
- **API `slotProps`** — la sostituzione nella v9 delle famiglie legacy
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la sintassi abbreviata
  `<Grid item xs={...}>` della v1 è stata rimossa.
- **Classi di posizione per i controlli raggruppati** —
  `ToggleButtonGroup` e `ButtonGroup` contrassegnano i figli con
  `firstButton` / `middleButton` / `lastButton`; gli override del tema puntano
  a queste classi anziché al selettore di fratelli deprecato
  `:not(:first-of-type)`.

Consulta [Componenti → Ref (React 19)](./components.md#refs-react-19) e
[Componenti → Prop slot di MUI v9](./components.md#mui-v9-slot-props) per il
riepilogo rapido di migrazione lato consumer.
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

- [**Blocchi**](./blocks.md) — copia un `<DashboardBlock>`, popola gli slot e
  rilascia una schermata.
- [**Layout**](./layouts.md) — gestisci il routing in autonomia; usa
  `<DashboardLayout>` per la shell.
- [**Componenti**](./components.md) — componi a partire da `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palette, tipografia, ombre, densità, modalità scura.
- [**Form**](./forms.md) — form basati su schema con `<Field>` +
  `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 55 hook React.
- [**Mappe**](./maps.md) — mappa MapLibre self-hosted, marker, selettore di
  punti e layer di copertura.

## Export tramite subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con corrispondenti
dichiarazioni JavaScript e TypeScript. Ad esempio, sono disponibili
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` e `./components/map`. Una directory sorgente di per sé
non crea un percorso di importazione pubblico; non esistono export wildcard dei
componenti.

Le importazioni nominali dalla root o da `./components` scartano i moduli dei
componenti non utilizzati. Importare `Card` non trattiene l'editor, le mappe o
i motori dei grafici. Scegli un subpath pubblico quando rende più chiaro il
confine di lazy-loading di una rotta. Editor, mappe, documenti di ricerca ed
emoji picker dovrebbero caricarsi con le rotte che li utilizzano.

Importa esplicitamente i file `styles.css` documentati per i componenti che
richiedono CSS; questi stili mantengono i propri effetti collaterali e
sopravvivono alle ottimizzazioni di produzione, mentre le dichiarazioni `.d.ts`
pubblicate rimuovono gli import CSS interni con effetti collaterali e
mantengono la type augmentation dello store Immer di Zustand. La registrazione
della locale del calendario rimane insieme al relativo componente. La CI compila
i consumer a partire dal vero archivio del pacchetto e verifica sia la rimozione
delle dipendenze inutilizzate sia la conservazione delle dipendenze di
calendario, mappa e fogli di stile. Esegui `pnpm check:packages` dopo la build
del workspace (oppure `pnpm -F @omnitron-dev/prism run test:dist` per
ispezionare direttamente gli entry point compilati, gli import statici e i
budget in byte). Misura separatamente i chunk finali dell'applicazione: la
dimensione dipende dai componenti selezionati, dalle peer dependency e dai
confini delle rotte.


| Subpath | Cosa esporta |
| ------- | ------------ |
| `@omnitron-dev/prism` | Importazioni nominali lungo tutta l'API pubblica; i moduli inutilizzati vengono scartati |
| `@omnitron-dev/prism/ui` | Primitive MUI v9 selezionate (118 export, con wrapper `Select` e `TextField` con reset del focus), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palette, tipografia, ombre, preset, utility per i colori, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Override condivisi del tema del brand Omnitron (`omnitronTheme`), token e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (accetta `muiLocale`), `<ProviderStack>`, combinatori di provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` fisso in LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` e `usePrismContext` senza includere `stylis-plugin-rtl` nel bundle |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Route guard indipendenti dal router e helper per i permessi (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Importazioni nominali dal catalogo dei componenti (oltre a 38 subpath per singolo componente sotto `/components/*` — vedi [Catalogo dei componenti](./components.md#opt-in-component-imports) — e 5 subpath `styles.css` con effetti collaterali per `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` senza i bundle dei selettori di data/ora o dell'editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre (caricata in lazy-loading con PMTiles al mount), marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e ricerca di luoghi |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con blocchi di codice con evidenziazione della sintassi, come chunk dedicato |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con blocchi di codice modificabili in chiaro — omette le grammatiche lowlight e il selettore di linguaggio |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` in sola lettura e `registerTipTapNode` senza dipendenze dell'editor |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` renderer sanitizzato di Markdown + HTML senza grammatiche di evidenziazione della sintassi |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` renderer dei glifi senza il catalogo di ricerca dell'emoji picker |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` da solo — il dataset pesa ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` entry snella (`< 26 KB`, escludendo `FilterToolbar`, `TextField`/`Select` e validazione del profilo icone) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` pillola di stato autonoma |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutrale rispetto al server (senza `"use client"`, senza React o MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utility neutrali rispetto al server per la formattazione di decimali e importi in criptovalute (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tutti i 55 hook React |
| `@omnitron-dev/prism/state` | Factory di store basata su Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione visiva |
| `@omnitron-dev/prism/netron` | RPC Netron unificato, tipi per letture limitate (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, auth guard, UI di connessione (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), trasporti di token e hook |
| `@omnitron-dev/prism/http` | Helper HTTP fetcher neutrali rispetto al server (`createHttpClient`, `http`; oltre al tipo `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (utilizzati dal binario `prism`) |

Il tree-shaking funziona su ogni subpath — importa l'ambito più piccolo di cui
il tuo bundler ha bisogno.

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
`createPrismTheme()` e passarglielo, né esiste una prop `theme` a cui
assegnarlo. Legge lo store delle impostazioni (persistito, in modo che le
scelte dell'utente sopravvivano al ricaricamento), ricorre a `defaultSettings`
per tutto ciò che non è impostato, risolve `mode: 'system'` rispetto alla
preferenza del sistema operativo e invoca `createPrismTheme()` con il
risultato. La console di Omnitron fornisce `mode`, `preset` e `direction`
tramite questa interfaccia delle impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` e `navLayout`. Per personalizzazioni a
livello di MUI usa `themeOverrides`, che viene unito al tema generato;
`config` trasporta la configurazione non legata al tema. `createPrismTheme()` è
esportato per costruire un tema al di fuori del provider (un albero MUI
autonomo, uno snapshot test), non per passarlo nuovamente al provider.

Oltre al tema, il provider configura `CacheProvider` di Emotion, `ThemeProvider`
di MUI, `PrismContext`, `LocalizationProvider` di dayjs (`dateAdapterLocale`,
`dateLocaleText`), gli stili globali del filtro visivo e `CssBaseline`. **Non**
monta `<SnackbarProvider>` né `<PrismIconProvider>` — monta esplicitamente
`<SnackbarProvider>` quando chiami `useSnackbar()`, e `<PrismIconProvider>`
quando sostituisci la famiglia di icone semantiche.

Per applicazioni più articolate, usa `<ProviderStack>` (oppure
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` da `@omnitron-dev/prism/core`) per
stratificare in modo pulito più provider:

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

Prism include factory per store basate su Zustand (Immer + DevTools +
persistenza opzionale su localStorage integrata). Usa `createPrismStore` per
lo stato generale e `createPersistedStore` per lo stato persistito con
migrazione consapevole della versione:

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

Quando incrementi `version`, lo stato persistito delle versioni precedenti passa
attraverso `migrate` prima di essere adottato. (Vedi anche gli helper per le
impostazioni versionate in `@omnitron-dev/prism/state`.)

## Accessibilità {#accessibility}

`@omnitron-dev/prism/accessibility` esporta la simulazione visiva tramite
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per la
superficie effettiva e un flusso di verifica a livello applicativo.

## Integrazione con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding UI e autenticazione preconfigurati per le app che comunicano con un
backend Titan tramite Netron:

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

L'entry point `@omnitron-dev/prism/netron` riesporta inoltre i componenti UI per
lo stato della connessione e l'autorizzazione (`ConnectionAware`, `RequireConnection`,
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
[netron/react](../netron/react.md) per il riferimento completo degli hook.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilizza i template presenti in `templates/` (inclusi nel
pacchetto) insieme allo schema in `registry.json` per i metadati dei
componenti disponibili.

## Best practice {#best-practices}

- **Scegli il livello più piccolo.** Un [`<DashboardBlock>`](./blocks.md)
  è più veloce rispetto alla composizione da 12 componenti, ma ti vincola
  alla sua API di prop. Passa a [`<DashboardLayout>`](./layouts.md)
  + componenti quando hai bisogno di flessibilità.
- **Un solo `<PrismProvider>` per app.** Più provider creano
  contesti di tema in conflitto e duplicano le regole di `CssBaseline`.
- **Usa gli entry point dichiarati.** Consulta l'[indice delle API](../../reference/api-index.mdx);
  i percorsi arbitrari per singoli componenti non sono pubblicati.
- **Usa i form guidati da schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX coerente senza
  boilerplate per singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva
  i toast (`<Snackbar>`) agli eventi transitori in background.
- **`createPrismStore` / `createPersistedStore` rispetto a Zustand
  puro** per qualsiasi stato persistente — gli helper per le impostazioni
  versionate gestiscono le migrazioni.

### Guide di approfondimento {#further-guides}

- [Stato e persistenza](./state.md) — store, hydration e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni i sorgenti locali dei componenti.
- [Indice delle API](../../reference/api-index.mdx) — ogni export pubblico dichiarato.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — oltre 50 widget con
  prop ed esempi
- [Blocchi](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layout](./layouts.md) — tre shell applicative
- [Tema](./theme.md) — palette, tipografia, modalità scura
- [Form](./forms.md) — pattern di form basati su schema
- [Catalogo degli hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — il client RPC
- [netron-react](../netron/react.md) — hook React per RPC
- [Panoramica frontend](../overview.md) — il quadro d'insieme dei tre pacchetti
