---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React in produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system. Componenti pre-composti e
consapevoli del tema e interi blocchi UI per costruire
frontend React in produzione — basato su **MUI v9** + **React 19**,
integrato con **react-hook-form + zod**, pronto all'uso per **Vite /
Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Per i React Server Components, posiziona i provider e i componenti Prism interattivi al
confine client. Gli entry point UI pubblicati dichiarano `"use client"`.
Importa direttamente `@omnitron-dev/prism/http` per le chiamate HTTP lato server.

:::tip{title="Idiomi React 19 + MUI v9"}
Prism adotta i pattern più recenti di entrambi gli upstream:

- **Niente `forwardRef`** — React 19 instrada `ref` direttamente tramite
  le prop, quindi ogni componente accetta `ref` come una normale prop.
- **API `slotProps`** — il sostituto v9 per le famiglie legacy
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la scorciatoia
  `<Grid item xs={...}>` della v1 è stata rimossa.
- **Classi di posizione per controlli raggruppati** —
  `ToggleButtonGroup` e `ButtonGroup` marcano i figli con
  `firstButton` / `middleButton` / `lastButton`; gli override del tema
  puntano a queste classi invece che al selettore di fratelli deprecato
  `:not(:first-of-type)`.

Consulta [Componenti → Ref (React 19)](./components.md#refs-react-19)
e [Componenti → Slot props MUI v9](./components.md#mui-v9-slot-props)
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
  `<DashboardLayout>` per la shell.
- [**Componenti**](./components.md) — assembla a partire da `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palette, tipografia, ombre,
  densità, modalità scura.
- [**Form**](./forms.md) — form basati su schema con `<Field>` +
  `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 55 hook React.
- [**Mappe**](./maps.md) — mappa MapLibre self-hosted, marker,
  selettore di punti e layer di copertura.

## Export per subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con relative dichiarazioni
JavaScript e TypeScript. Ad esempio, sono disponibili `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` e `./components/map`.
Una directory sorgente da sola non crea un percorso di importazione pubblico; non esistono
export wildcard per i componenti.

Gli import nominali dalla root o da `./components` scartano i moduli dei componenti inutilizzati.
Importare `Card` non include l'editor, le mappe o i motori dei grafici. Scegli un
subpath pubblico quando rende più chiaro il confine di lazy-loading di una rotta. Editor,
mappe, documenti di ricerca ed emoji picker dovrebbero caricarsi insieme alle rotte che li
utilizzano.

Importa esplicitamente gli entry point documentati `styles.css` per i componenti che richiedono CSS;
questi stili mantengono i propri side effect e sopravvivono all'ottimizzazione in produzione. La registrazione
dei locale del calendario resta associata al rispettivo componente. La CI compila i consumer dall'archivio
reale del pacchetto e verifica sia la rimozione delle dipendenze inutilizzate sia la preservazione delle
dipendenze di calendario, mappe e fogli di stile. Esegui `pnpm check:packages` dopo la
build del workspace per ripetere questo controllo. Misura separatamente i chunk finali dell'applicazione:
la dimensione dipende dai componenti selezionati, dalle peer dependency e dai confini delle rotte.


| Subpath | Cosa esporta |
| ------- | ------------ |
| `@omnitron-dev/prism` | Import nominali dell'intera API pubblica; i moduli inutilizzati vengono scartati |
| `@omnitron-dev/prism/ui` | Primitive MUI v9 selezionate, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` e `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, tipografia, ombre, preset, utility per i colori |
| `@omnitron-dev/prism/identity` | Override condivisi del tema del brand Omnitron (`omnitronTheme`), token e `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` e oltre 45 icone semantiche |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinatori di provider (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), helper ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Import nominali dal catalogo dei componenti (oltre a 30 subpath per singolo componente sotto `/components/*` — consulta [Catalogo dei componenti](./components.md#opt-in-component-imports) — e subpath `styles.css` con side effect per `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre, marker, layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) e ricerca di luoghi |
| `@omnitron-dev/prism/components/editor` | `<Editor>` da solo, nel proprio chunk dedicato |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` da solo — il dataset pesa ~80 kB gz |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tutti i 55 hook React |
| `@omnitron-dev/prism/state` | Factory di store basata su Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione della vista |
| `@omnitron-dev/prism/netron` | RPC Netron unificato, guard di autenticazione, UI di connessione (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), trasporti per token e hook |
| `@omnitron-dev/prism/http` | Helper per fetcher HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Helper CLI (usati dal binario `prism`) |

Il tree-shaking funziona su ogni subpath — importa lo scope minimo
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
`createPrismTheme()` e passarglielo, né esiste una prop `theme`
a cui assegnarlo. Legge lo store delle impostazioni (persistito, in modo che le
scelte dell'utente sopravvivano al ricaricamento), usa
`defaultSettings` come fallback per ciò che non è impostato, risolve `mode: 'system'`
rispetto alle preferenze del sistema operativo e chiama `createPrismTheme()` con
il risultato. La console di Omnitron fornisce `mode`, `preset` e
`direction` attraverso questa interfaccia delle impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` e
`navLayout`. Per personalizzazioni a livello MUI usa `themeOverrides`, che viene
unito al tema generato; `config` trasporta configurazioni non legate al
tema. `createPrismTheme()` è esportato per costruire un
tema al di fuori del provider (un albero MUI autonomo, uno snapshot
test), non per reinserirlo al suo interno.

Oltre al tema, il provider configura il `CacheProvider` di Emotion,
il `ThemeProvider` di MUI, `PrismContext`, il `LocalizationProvider` di dayjs
(`dateAdapterLocale`, `dateLocaleText`), gli stili globali per i filtri visivi e
`CssBaseline`. **Non** monta `<SnackbarProvider>` né
`<PrismIconProvider>` — monta esplicitamente `<SnackbarProvider>` quando chiami
`useSnackbar()`, e `<PrismIconProvider>` quando sovrascrivi la famiglia di
icone semantiche.

Per applicazioni più articolate, usa `<ProviderStack>` (oppure `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` da `@omnitron-dev/prism/core`) per comporre in modo ordinato
più provider:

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
persistenza opzionale su localStorage integrati). Usa
`createPrismStore` per lo stato generico e `createPersistedStore`
per lo stato persistito con migrazione consapevole della versione:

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

Per preferenze persistite con migrazioni, passa una `version`
e una callback `migrate` tramite le opzioni di persistenza:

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
viene elaborato tramite `migrate` prima di essere adottato. (Consulta anche gli
helper per le impostazioni versionate in `@omnitron-dev/prism/state`.)

## Accessibilità {#accessibility}

`@omnitron-dev/prism/accessibility` esporta la simulazione della vista tramite
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per
l'API effettiva e un flusso di verifica a livello applicativo.

## Integrazione Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding preconfigurati di autenticazione + UI per app che comunicano con un backend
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

L'entry point `@omnitron-dev/prism/netron` riesporta anche componenti UI per stato
di connessione e autorizzazione (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), trasporti client per token (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware per errori di autenticazione (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) e tutti gli hook di `@omnitron-dev/netron-react` — consulta
[netron/react](../netron/react.md) per il riferimento completo agli hook.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilizza i template presenti in `templates/` (distribuiti con il
pacchetto) oltre allo schema in `registry.json` per i metadati dei
componenti disponibili.

## Best practice {#best-practices}

- **Scegli il livello più piccolo.** Un [`<DashboardBlock>`](./blocks.md)
  è più rapido rispetto a comporlo da 12 componenti, ma ti vincola
  alla sua API delle prop. Scendi a [`<DashboardLayout>`](./layouts.md)
  + componenti quando hai bisogno di flessibilità.
- **Un solo `<PrismProvider>` per app.** Provider multipli creano
  contesti di tema in conflitto e duplicano le regole `CssBaseline`.
- **Usa gli entry point dichiarati.** Consulta l'[indice API](../../reference/api-index.mdx);
  percorsi arbitrari per singoli componenti non sono pubblicati.
- **Usa form guidati da schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX coerente senza alcun
  boilerplate per singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva
  i toast (`<Snackbar>`) agli eventi transitori in background.
- **Preferisci `createPrismStore` / `createPersistedStore` a Zustand
  grezzo** per qualsiasi stato che persiste — gli helper per le impostazioni versionate
  gestiscono le migrazioni.

### Guide aggiuntive {#further-guides}

- [Stato e persistenza](./state.md) — store, hydration e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni il sorgente locale dei componenti.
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
- [Panoramica frontend](../overview.md) — il quadro dei tre pacchetti
