---
sidebar_position: 1
id: "it/frontend/prism/index"
slug: "/it/docs/frontend/prism"
title: "Panoramica"
description: "Design system per frontend React in produzione — MUI v9 + Prism."
locale: "it"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> è il design system. Componenti precomposti e
consapevoli del tema e interi blocchi UI per costruire frontend React in
produzione — basato su **MUI v9** + **React 19**, integrato con
**react-hook-form + zod**, pronto all'uso per **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Per i React Server Components, posiziona i provider e i componenti interattivi
di Prism sul boundary client. Gli entry point UI pubblicati dichiarano
`"use client"`. Importa direttamente `@omnitron-dev/prism/http` per le chiamate
HTTP lato server.

:::tip{title="Idiomi di React 19 + MUI v9"}
Prism adotta i pattern più recenti di entrambi gli upstream:

- **Niente `forwardRef`** — React 19 instrada `ref` direttamente tramite le
  props, quindi ogni componente accetta `ref` come una normale prop.
- **API `slotProps`** — il sostituto v9 per le vecchie famiglie
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificato con `size={{ xs, sm, md }}`** — la sintassi abbreviata
  `<Grid item xs={...}>` della v1 non esiste più.
- **Classi di posizione per i controlli raggruppati** —
  `ToggleButtonGroup` e `ButtonGroup` contrassegnano i figli con
  `firstButton` / `middleButton` / `lastButton`; gli override del tema usano
  queste classi al posto del selettore di fratelli deprecato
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

Scegli il livello adatto alle tue esigenze:

- [**Blocchi**](./blocks.md) — copia un `<DashboardBlock>`, compila gli slot
  e rilascia una schermata.
- [**Layout**](./layouts.md) — gestisci direttamente il routing; usa
  `<DashboardLayout>` per la shell.
- [**Componenti**](./components.md) — assembla l'interfaccia partendo da
  `<Card>` / `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — palette, tipografia, ombre, densità, modalità scura.
- [**Form**](./forms.md) — form basati su schema con `<Field>` +
  `SchemaProvider`.
- [**Catalogo degli hook**](./hooks-catalog.md) — tutti i 48 hook React.
- [**Mappe**](./maps.md) — mappa MapLibre self-hosted, marker, selettore di
  punti e layer di copertura.

## Export dei subpath {#subpath-exports}

I subpath pubblici sono export espliciti del pacchetto con relative
dichiarazioni JavaScript e TypeScript. Ad esempio, sono disponibili
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` e `./components/map`. Una directory sorgente di per sé
non crea un percorso di import pubblico; non esistono export wildcard per i
componenti.

I named import dalla root o da `./components` scartano i moduli di componenti
inutilizzati. Importare `Card` non include l'editor, le mappe o i motori dei
grafici. Scegli un subpath pubblico quando rende più chiaro il boundary di
lazy-loading di una route. Editor, mappe, documenti di ricerca e selettori di
emoji dovrebbero essere caricati insieme alle route che li utilizzano.

Importa esplicitamente gli entry `styles.css` documentati per i componenti che
richiedono CSS; questi stili mantengono i propri side effect e sopravvivono
all'ottimizzazione in produzione. La registrazione delle locale del calendario
rimane con il relativo componente. La CI compila i consumer dall'archivio reale
del pacchetto e verifica sia la rimozione delle dipendenze inutilizzate sia la
conservazione delle dipendenze di calendario, mappa e fogli di stile. Esegui
`pnpm check:packages` dopo la build del workspace per ripetere questo controllo.
Misura separatamente i chunk finali dell'applicazione: la dimensione dipende dai
componenti selezionati, dalle peer dependency e dai boundary delle route.

| Subpath | Cosa esporta |
| ------- | ------------ |
| `@omnitron-dev/prism` | Named import sull'intera API pubblica; i moduli inutilizzati vengono scartati |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, tipografia, ombre, preset |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, primitive di contesto |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Named import dal catalogo dei componenti |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Mappa MapLibre, marker, layer e ricerca luoghi |
| `@omnitron-dev/prism/components/editor` | Il solo `<Editor>`, nel proprio chunk |
| `@omnitron-dev/prism/components/emoji-picker` | Il solo `<EmojiPicker>` — il dataset è ~80 kB gz |
| `@omnitron-dev/prism/forms` | Helper per form basati su schema |
| `@omnitron-dev/prism/hooks` | 48 hook React |
| `@omnitron-dev/prism/state` | Factory di store basate su Zustand |
| `@omnitron-dev/prism/accessibility` | Provider e controlli per la simulazione della vista |
| `@omnitron-dev/prism/netron` | Binding Netron auth/UI preconfigurati |
| `@omnitron-dev/prism/http` | Helper per fetcher HTTP |
| `@omnitron-dev/prism/cli` | Helper CLI (usati dal binario `prism`) |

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
`createPrismTheme()` e passarglielo, né esiste una prop `theme` a cui passarlo.
Legge lo store delle impostazioni (persistito, in modo che le scelte dell'utente
sopravvivano al ricaricamento), ricade su `defaultSettings` per qualsiasi valore
non impostato, risolve `mode: 'system'` rispetto alle preferenze del sistema
operativo e invoca `createPrismTheme()` con il risultato. La console di Omnitron
fornisce `mode`, `preset` e `direction` tramite questa interfaccia delle
impostazioni.

`defaultSettings` accetta `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` e `navLayout`. Per personalizzazioni a
livello MUI usa `themeOverrides`, che viene unito al tema generato; `config`
contiene la configurazione non legata al tema. `createPrismTheme()` viene
esportato per costruire un tema al di fuori del provider (un albero MUI
standalone, uno snapshot test), non per passarlo al provider stesso.

Oltre al tema, il provider configura `ThemeProvider` di MUI, `CssBaseline`,
l'host per gli snackbar, il registro delle icone e il contesto di localizzazione
(`dateAdapterLocale`, `dateLocaleText`).

Per applicazioni più sofisticate, usa `<ProviderStack>` per comporre più
provider in modo pulito:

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
persistenza opzionale su localStorage integrati). Usa `createPrismStore` per lo
stato generale e `createPersistedStore` per lo stato persistito con migrazione
basata su versione:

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

Per le preferenze persistite con migrazioni, passa una `version` insieme a una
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

`@omnitron-dev/prism/accessibility` esporta la simulazione della vista tramite
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` e
`getVisionModeStyles`. Consulta [Accessibilità](./accessibility.md) per la
superficie effettiva e un flusso di verifica a livello applicativo.

## Integrazione con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Binding auth + UI preconfigurati per le applicazioni che comunicano con un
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

I binding riesportano gli hook di `@omnitron-dev/netron-react` — consulta
[netron/react](../netron/react.md) per il riferimento completo agli hook.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI usa i template provenienti da `templates/` (distribuiti con il pacchetto)
insieme allo schema in `registry.json` per i metadati dei componenti
disponibili.

## Best practice {#best-practices}

- **Scegli il livello più piccolo.** Un [`<DashboardBlock>`](./blocks.md) è più
  veloce rispetto a comporlo da 12 componenti, ma ti vincola alla sua API di
  prop. Scendi a [`<DashboardLayout>`](./layouts.md) + componenti quando hai
  bisogno di flessibilità.
- **Un solo `<PrismProvider>` per app.** Provider multipli creano host snackbar
  duplicati e contesti di tema incoerenti.
- **Usa gli entry point dichiarati.** Consulta l'[indice delle API](../../reference/api-index.mdx);
  percorsi arbitrari per singoli componenti non sono pubblicati.
- **Usa form guidati da schema.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX coerente senza boilerplate per
  ogni singolo campo.
- **Mostra gli errori dei form inline con `<FormAlert>`**; riserva i toast
  (`<Snackbar>`) agli eventi transitori in background.
- **`createPrismStore` / `createPersistedStore` invece di Zustand puro** per
  qualsiasi stato che persiste — gli helper per le impostazioni versionate
  gestiscono le migrazioni.

### Guide aggiuntive {#further-guides}

- [Stato e persistenza](./state.md) — store, idratazione e migrazioni.
- [Client HTTP](./http.md) — richieste REST, cancellazione e interceptor.
- [CLI dei componenti](./cli.md) — copia e mantieni il sorgente locale dei componenti.
- [Indice delle API](../../reference/api-index.mdx) — ogni export pubblico dichiarato.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — oltre 50 widget con prop + esempi
- [Blocchi](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layout](./layouts.md) — tre shell applicative
- [Tema](./theme.md) — palette, tipografia, modalità scura
- [Form](./forms.md) — pattern per form basati su schema
- [Catalogo degli hook](./hooks-catalog.md) — hook React
- [netron-browser](../netron/browser.md) — il client RPC
- [netron-react](../netron/react.md) — hook React per RPC
- [Panoramica frontend](../overview.md) — il quadro d'insieme dei tre pacchetti
