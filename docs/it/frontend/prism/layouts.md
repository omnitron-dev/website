---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout + i tre layout di autenticazione + le primitive di layout principali."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "6ba4e211322b19dc"
---

# Layout {#layouts}

I layout sono componenti page-shell — gestiscono la cornice dell'interfaccia (sidebar,
header, footer) e ospitano il contenuto delle route (tipicamente un
`<Outlet />` di react-router).

Tutto si trova sotto un **unico** sottopercorso, `@omnitron-dev/prism/layouts`.
Non esistono importazioni dirette `/layouts/dashboard`, `/layouts/auth` o
`/layouts/core` — la mappa `exports` del pacchetto dichiara solo
`./layouts`, quindi gli import nidificati non verranno risolti.

```tsx
import {
  // Application shell
  DashboardLayout,
  // Auth shells
  AuthCenteredLayout,
  AuthSplitLayout,
  AuthSimpleLayout,
  // Context / config
  LayoutProvider,
  useLayoutContext,
  useLayoutConfig,
  useNavActive,
  // Core primitives (build-your-own)
  LayoutSection,
  MainSection,
  HeaderSection,
  UserMenu,
} from '@omnitron-dev/prism/layouts';
```

| Export | Cos'è |
| ------ | ----- |
| `DashboardLayout` | Shell completa dell'app — sidenav / topnav / combo + header + contenuto |
| `DashboardContent` | Wrapper con padding per il contenuto da usare dentro il `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e controllo condiviso sul bordo |
| `Sidenav` / `MobileSidenav` | La sidebar desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione con card centrata (sign-in / sign-up / reset) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + form) |
| `AuthSimpleLayout` | Shell minimale per autenticazione / errore / manutenzione |
| `LayoutProvider` | Context provider che mantiene configurazione del layout + stato della navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Header sticky basato su slot |
| `UserMenu` | Menu a discesa dell'account attivato dall'avatar per la `rightArea` dell'header |
| `LayoutGlobalStyles` | Helper per le variabili CSS globali del layout (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` è un componente interno renderizzato da `DashboardLayout` per le modalità `'topnav'`
e `'combo'` e non viene esportato da `@omnitron-dev/prism/layouts`.)

Non esiste un **singolo** componente `<AuthLayout>` (solo un
_tipo_ `AuthLayoutProps` / `AuthLayoutVariant`), e non esiste
`<CoreLayout>` — la shell minimale si compone con `LayoutSection` +
`HeaderSection`, oppure si utilizza `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un solo `DashboardLayout` per l'applicazione e inserisci `PanelLayout` al suo interno
per indici del corpus, navigazione tra documenti, indici di grafi o strumenti di amministrazione.
Ogni pannello può essere compresso in modo indipendente. L'editor principale rimane montato
quando un pannello viene compresso o quando si apre il relativo drawer mobile. Renderizza
il pannello come funzione per fornire una navigazione compatta mantenendo lo stesso componente
e il suo stato. Un normale nodo React rimane montato ma nascosto quando è compresso. I drawer
mobili mantengono il proprio contenuto tra un'apertura e l'altra.

```tsx
import { PanelLayout } from '@omnitron-dev/prism/layouts';

<PanelLayout
  title="Document contents"
  labels={{ expand: 'Expand contents', collapse: 'Collapse contents', close: 'Close contents' }}
  persistKey="research.document-contents"
  navigationKey={selectedDocumentId}
  panel={({ collapsed }) => <DocumentContents compact={collapsed} />}
>
  <DocumentEditor />
</PanelLayout>
```

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer mobile
dopo che l'host cambia selezione; le applicazioni basate su route possono passare
`useLocation().key`. Non reimposta la preferenza desktop. Usa valori
`persistKey` distinti per la sidebar dell'applicazione e per ciascun tipo di pannello annidato.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (obbligatoria) | Contenuto della navigazione secondaria |
| `title` | `string` | — (obbligatoria) | Intestazione del pannello e titolo del drawer mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (obbligatoria) | Etichette accessibili per i controlli |
| `children` | `ReactNode` | — (obbligatoria) | Contenuto principale dell'area di lavoro |
| `defaultCollapsed` | `boolean` | `false` | Stato iniziale compresso su desktop |
| `persistKey` | `string` | — | Chiave opzionale per la persistenza nello store delle impostazioni |
| `navigationKey` | `string` | — | Chiude il drawer mobile quando cambia |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Larghezze in versione espansa e barra compatta (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Sovrascrittura per superfici incorporate come un grafo |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktop per distinguere barra persistente e drawer mobile |
| `offset` | `number` | `88` | Offset superiore sticky (px) |
| `sx` | `SxProps<Theme>` | — | Stili per il contenitore esterno |

`DocSidebar` supporta `compact`, etichette complete per tooltip e accessibilità,
identificazione della destinazione attiva e valori opzionali `shortLabel` per gli elementi.
Nascondi i controlli di ricerca ausiliari invece di smontarli quando è importante preservare
lo stato dell'input. La dashboard e i pannelli annidati condividono `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) e la
`Scrollbar` tematizzata; lo styling delle scrollbar si applica anche alle regioni con overflow
annidate tramite il CSS baseline di Prism. Con un puntatore di precisione, gli indicatori di scorrimento
appaiono al passaggio del mouse o al focus da tastiera all'interno della regione senza alterare il layout.
L'input touch mantiene visibili i controlli nativi; la modalità forced-colors mantiene colori e dimensioni nativi.

Utilizza controlli MUI nativi e lo store delle impostazioni condiviso di Prism, incluso
il relativo fallback in caso di errore dello storage. Il corpo del pannello può essere rimontato
quando si attraversa il breakpoint mobile; sposta le bozze persistenti e lo stato di ricerca
nella funzionalità proprietaria.

`DashboardLayout.labels` localizza apertura/chiusura della navigazione, compressione/espansione,
landmark principale e skip link. `slotProps.main.id` e `className` si integrano con
la gestione del focus e della navigazione per frammenti dell'applicazione. Il relativo drawer mobile
si chiude alla navigazione effettiva del router; le destinazioni compresse mantengono nomi accessibili
e valori `aria-current`. Un sito pubblico e un'area di lavoro dovrebbero renderizzare shell separate,
invece di inserire l'intera applicazione all'interno di un contenitore marketing vincolato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione e operatori. Avvolge i propri figli in un
[`LayoutProvider`](#layoutprovider) e renderizza un'intestazione più una
sidenav, una topnav o entrambe — in base a `initialConfig.navigationMenuType`
(`'sidenav'` per impostazione predefinita).

```tsx
import { DashboardLayout, UserMenu } from '@omnitron-dev/prism/layouts';
import type { LayoutNavData } from '@omnitron-dev/prism/layouts';
import { Outlet } from 'react-router-dom';

const navData: LayoutNavData = [
  {
    id: 'main',
    subheader: 'Overview',
    items: [
      { id: 'dashboard', title: 'Dashboard', path: '/', icon: <DashboardIcon /> },
      { id: 'apps', title: 'Apps', path: '/apps', icon: <AppsIcon /> },
    ],
  },
  {
    id: 'infra',
    subheader: 'Infrastructure',
    items: [
      { id: 'containers', title: 'Containers', path: '/containers', icon: <GridIcon /> },
      { id: 'nodes', title: 'Nodes', path: '/nodes', icon: <GridIcon /> },
      // Pre-filter navData by role/permission before passing it to DashboardLayout
      ...(isAdmin ? [{ id: 'settings', title: 'Settings', path: '/settings', icon: <CogIcon /> }] : []),
    ],
  },
];

function ConsoleShell() {
  return (
    <DashboardLayout
      logo={<Logo size={32} />}
      navData={navData}
      headerSlots={{
        centerArea: <CommandPaletteTrigger />,
        rightArea: (
          <>
            <NotificationsBell />
            <UserMenu user={{ name: 'Ada Lovelace', email: 'ada@example.com' }} />
          </>
        ),
      }}
      initialConfig={{ navigationMenuType: 'sidenav', sidenavVariant: 'default' }}
      persistKey="console"
    >
      <Outlet />
    </DashboardLayout>
  );
}
```

### Aree di lavoro delimitate {#bounded-workspaces}

Per terminali, editor e console infrastrutturali, imposta `contentMode="workspace"`. La shell utilizza `100dvh`, mantiene intestazione e piè di pagina all'interno dell'altezza disponibile e assegna alla regione principale `minHeight: 0` e overflow nascosto. I figli dovrebbero usare il dimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento al pannello che lo gestisce. Per far scorrere pagine ordinarie all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` mantiene il normale scorrimento di pagina per le altre applicazioni.

### Prop {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso documento, oppure una shell delimitata dal viewport in cui i pannelli gestiscono lo scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'intestazione per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav desktop e nell'intestazione del drawer mobile (passa `headerSlots.leftArea` per mostrare un logo nella barra d'intestazione superiore) |
| `compactLogo` | `ReactNode` | — | Logo compatto mostrato nelle barre di navigazione compresse / mini |
| `labels` | `Partial<DashboardLabels>` | — | Etichette accessibili localizzate per i controlli di navigazione della shell |
| `footer` | `ReactNode` | — | Renderizzato in fondo alla colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del piè di pagina fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partire dal quale la sidenav desktop viene mostrata e il drawer / pulsante del menu mobile viene nascosto |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di navigazione, variante della sidenav, colore di navigazione, …) |
| `persistKey` | `string` | — | Se impostata, lo stato compresso della sidenav viene salvato in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` viene inoltrato a `HeaderSection`; `main` accetta `{ id, className, sx, disablePadding, maxWidth }` |

Non esiste **alcuna** prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. L'intestazione è composta tramite
`headerSlots`, il logo passa da `logo` e la navigazione utilizza `navData`.
Pre-filtra `navData` in base alla visibilità per ruolo/permesso prima di
passarlo a `DashboardLayout` (gli elementi predefiniti di `Sidenav` / `Topnav`
non valutano automaticamente `allowedRoles` o `allowedPermissions`; vedi
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante del menu mobile è automatico"}
Quando una sidenav è attiva, `DashboardLayout` inserisce un `<IconButton>`
hamburger nella `leftArea` dell'intestazione al di sotto di `layoutQuery`
(che apre/chiude il drawer mobile). Non devi aggiungerne uno manualmente —
tutto ciò che passi in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è una lista di **sezioni**, ciascuna con un sottotitolo
opzionale e una lista di elementi:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
  collapsible?: boolean;    // fold inactive multi-item sections with subheader in Sidenav/MobileSidenav
  items: LayoutNavItem[];
}
```

### `LayoutNavItem` {#layoutnavitem}

```typescript
interface LayoutNavItem {
  id: string;                       // unique item ID (required)
  title: string;                    // display label
  path?: string;                    // route (leaf items)
  icon?: ReactNode;                 // icon element
  info?: ReactNode;                 // trailing info/label
  caption?: string;                 // secondary description text
  disabled?: boolean;
  external?: boolean;               // external link
  children?: LayoutNavItem[];       // nested menu — expands inline
  allowedRoles?: string[];          // visibility filter (roles)
  allowedPermissions?: string[];    // visibility filter (permissions)
  deepMatch?: boolean;              // active on child routes (default: true)
  current?: 'page' | 'location' | false; // explicit router-resolved aria-current override
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

La barra laterale e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. A partire da Prism 0.4.15, un link interno può includere un filtro o un frammento mantenendo comunque attiva la propria sezione. Ad esempio, un link a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- **Corrispondenza esatta** confronta i segmenti del percorso dopo aver rimosso query, frammento e slash finale.
- **`deepMatch`** corrisponde per impostazione predefinita anche ai percorsi figli. Usa `deepMatch: false` su una panoramica dello spazio di lavoro in modo che l'apertura di una sezione figlia sposti lì l'evidenziazione.
- **`selectionPrefix`** aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. Lo slash finale distingue questo prefisso da `/calendar`.
- **`current`** (`'page' | 'location' | false`) consente alla selezione risolta dal router di prevalere sulla corrispondenza integrata del percorso (e di impostare `aria-current`) in modo coerente su `Sidenav`, `MobileSidenav` e `Topnav`.
- **`LayoutNavSection.collapsible: true`** comprime le sezioni multi-elemento inattive che dichiarano un `subheader` in `Sidenav` e `MobileSidenav` (condividendo lo stato aperto in `LayoutContext`); la sezione attiva, le sezioni con un solo elemento e la barra compatta a sole icone rimangono espanse.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ed `external` sono
campi di metadati a livello di tipo su `LayoutNavItem` nella `v0.4.49`: i
renderer predefiniti degli elementi di `Sidenav`, `MobileSidenav` e `Topnav`
renderizzano elementi piatti e **non** espandono `children`, non valutano
`allowedRoles`/`allowedPermissions` e non renderizzano automaticamente gli
attributi `badge`/`external`. Pre-filtra `navData` in base ai ruoli/permessi
dell'utente prima di passarlo a `DashboardLayout`, oppure costruisci una
`Sidenav` personalizzata con `renderNavItem` e `useNavActive(pathname).isNestedActive`
quando hai bisogno di gruppi annidati espandibili.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona
  `'sidenav'` (predefinito), `'topnav'` o `'combo'` (entrambi). Sidenav e
  combo renderizzano `Sidenav` + `MobileSidenav`; topnav e combo renderizzano
  la barra `Topnav`.
- **Varianti della sidenav** — `initialConfig.sidenavVariant` è `'default'`,
  `'mini'` o `'stacked'`; le larghezze provengono da `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Nella `v0.4.49`, `'stacked'` regola solo la larghezza
  del drawer (non renderizza una barra secondaria a due colonne).
- **Responsività** — a livello di `layoutQuery` o superiore viene mostrata la
  `Sidenav` desktop e il contenuto principale viene spostato della larghezza del
  drawer; al di sotto, la barra laterale diventa un drawer `MobileSidenav`
  attivato dal pulsante del menu inserito nell'intestazione. `MobileSidenav`
  risolve i breakpoint tramite `useTheme()` (funzionando sia con un tema
  personalizzato sia con il tema MUI predefinito), si chiude con
  `transitionDuration: 0` (rilasciando immediatamente il proprio focus trap
  modale e il blocco dello scorrimento del body) quando il viewport si allarga
  fino a `layoutQuery` o quando `prefers-reduced-motion` è attivo, e si chiude
  normalmente ai cambi di rotta su mobile.
- **Persistenza della compressione** — attivare/disattivare la compressione
  salva lo stato nello store delle impostazioni sotto `persistKey` (e lo
  ripristina al mount). Senza `persistKey`, la compressione rimane solo in
  memoria.
- **Accessibilità** — renderizza un `SkipLink` verso `#main-content`, un
  landmark `role="main"` ed etichette ARIA per intestazione e navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con padding per i contenuti renderizzati all'interno del
`<main>` della dashboard (comodo quando non passi `slotProps.main`):

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densità del layout {#layout-density}

La densità è un'impostazione nello store delle impostazioni di Prism, non una
prop di layout — leggila e modificala con `useSettingsStore`:

```tsx
import { useSettingsStore } from '@omnitron-dev/prism';

function DensityToggle() {
  const density = useSettingsStore((s) => s.density);
  const setDensity = useSettingsStore((s) => s.setDensity);
  return (
    <select value={density} onChange={(e) => setDensity(e.target.value as any)}>
      <option value="compact">Compact</option>
      <option value="standard">Standard</option>
      <option value="comfortable">Comfortable</option>
    </select>
  );
}
```

`ComponentDensity` è `'compact' | 'standard' | 'comfortable'`. Tabelle,
liste e form rispondono a questa impostazione tramite i token di spaziatura
del tema.

## Layout di autenticazione {#auth-layouts}

Esistono tre shell di autenticazione. `AuthSplitLayout` e `AuthSimpleLayout`
condividono un'intestazione con link di aiuto (`showHelp`, `helpUrl`,
`helpText`, `settingsButton`), mentre `AuthCenteredLayout` renderizza solo un
logo opzionale nell'angolo e una card centrata. Nessuna di esse richiede un
`LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Form centrato in una card su un gradiente leggero — la scelta predefinita per
accesso, registrazione, reimpostazione e verifica.

```tsx
import { AuthCenteredLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthCenteredLayout logo={<Logo />}>
      <SignInForm />
    </AuthCenteredLayout>
  );
}
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Componente di supporto: `AuthCenteredContent` — un wrapper card autonomo
(`children`, `maxWidth = 420`, `sx`) per comporre la tua shell centrata
personalizzata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: pannello con illustrazione del brand a sinistra (nascosto sotto
`md`), form a destra. Include un link di aiuto integrato nell'intestazione.

```tsx
import { AuthSplitLayout } from '@omnitron-dev/prism/layouts';

function SignInPage() {
  return (
    <AuthSplitLayout
      logo={<Logo />}
      title="Welcome to Platform"
      subtitle="Sign in to continue to your dashboard"
      illustration={<img src="/auth-illustration.svg" alt="" />}
    >
      <SignInForm />
    </AuthSplitLayout>
  );
}
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `title` | `string` | `'Welcome'` |
| `subtitle` | `string` | — |
| `illustration` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `480` |
| `illustrationSx` | `SxProps<Theme>` | — |
| `sx` | `SxProps<Theme>` | — |

Il pannello dell'illustrazione è nascosto al di sotto del breakpoint `md`; il
form occupa quindi l'intera larghezza. I componenti di supporto
`AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) e
`AuthSplitContent` (`children` / `maxWidth` / `sx`) ti permettono di assemblare
una suddivisione personalizzata.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con la sola intestazione dotata di link di aiuto — per pagine di
errore (404 / 500), pagine di manutenzione o form di autenticazione compatti.

```tsx
import { AuthSimpleLayout } from '@omnitron-dev/prism/layouts';

function NotFoundPage() {
  return (
    <AuthSimpleLayout logo={<Logo />} compact>
      <NotFoundContent />
    </AuthSimpleLayout>
  );
}
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Con `compact`, il contenuto viene centrato in una colonna di `448px`; altrimenti
riempie un `<Container maxWidth={maxWidth}>`. Componente di supporto:
`SimpleCompactContent` (`children` / `sx`) per il solo wrapper compatto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta un `LayoutProvider` per te. Usalo direttamente solo
quando costruisci una shell personalizzata in stile dashboard a partire dalle
primitive e hai bisogno di accedere alla configurazione del layout e allo stato
di navigazione.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` contiene: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` e `compactLayout`.

### Hook {#hooks}

| Hook | Restituisce |
| ---- | ----------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Lancia un'eccezione al di fuori di un `LayoutProvider`. |
| `useLayoutConfig()` | Solo il `LayoutConfig` corrente. |
| `useSidenavVisible()` | `true` per `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` per `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` per un determinato pathname (passa `useLocation().pathname` dal tuo router). |

```tsx
import { useLayoutContext } from '@omnitron-dev/prism/layouts';

function CollapseToggle() {
  const { config, toggleSidenavCollapse } = useLayoutContext();
  return (
    <IconButton onClick={toggleSidenavCollapse}>
      {config.sidenavCollapsed ? <MenuOpenIcon /> : <MenuIcon />}
    </IconButton>
  );
}
```

## Primitive di base (shell personalizzate) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Quando nessuna delle shell predefinite è adatta, puoi comporre la tua a
partire dalle primitive di base. Non esiste alcun `<CoreLayout>`: `LayoutSection`
funge da contenitore radice (renderizza già `<Box component="main">` per i suoi
`children`) e `HeaderSection` è l'header basato su slot. Anche `MainSection`
renderizza un `<Box component="main">` con padding, quindi usalo come landmark
`<main>` autonomo alternativo al di fuori di `LayoutSection` anziché annidare
`<MainSection>` dentro `<LayoutSection>` (cosa che creerebbe landmark `<main>`
annidati).

```tsx
import {
  LayoutSection,
  HeaderSection,
  Sidenav,
} from '@omnitron-dev/prism/layouts';

function CustomShell() {
  return (
    <LayoutSection
      headerSection={
        <HeaderSection
          slots={{ leftArea: <Logo />, rightArea: <UserMenu user={user} /> }}
        />
      }
      sidebarSection={<Sidenav navData={navData} />}
      footerSection={<Footer />}
    >
      <Outlet />
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | Renderizzato in alto |
| `sidebarSection` | `ReactNode` | Renderizza una riga flex sidebar+main quando presente |
| `footerSection` | `ReactNode` | Renderizzato in fondo alla colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (colonna flex `<main>` con padding).

### `HeaderSection` {#headersection}

Un componente `AppBar` sticky basato su slot con effetto di sfocatura ed
elevazione allo scorrimento. Usato internamente dai layout della dashboard e dai
layout di autenticazione split/simple; utilizzabile anche autonomamente.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` + `toolbar` | — | Applica stili a ogni slot, al contenitore o alla toolbar |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disabilita il livello di sfondo con effetto scroll-blur |
| `disableElevation` | `boolean` | `false` | Disabilita l'ombra durante lo scorrimento |
| `containerized` | `boolean` | `false` | Racchiude la toolbar in un `Container` a larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente associato `HeaderToolbar` (`children` / `sx`) è la toolbar
essenziale senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a discesa dell'account attivato tramite avatar, progettato per la
`rightArea` dell'header.

```tsx
import { UserMenu } from '@omnitron-dev/prism/layouts';

<UserMenu
  user={{ name: 'Ada Lovelace', email: 'ada@example.com', role: 'Admin' }}
  menuItems={[
    { key: 'profile', label: 'Profile', onClick: goToProfile },
    { key: 'logout', label: 'Sign out', destructive: true, onClick: signOut },
  ]}
  showEmail
/>
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obbligatorio) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Ogni `UserMenuItem` è `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinare più layout in un'unica app {#mixing-layouts-in-one-app}

I layout sono semplici wrapper degli elementi di route: react-router 7 gestisce
tutto il resto. Quando usi `AuthGuard` e `GuestGuard` da
`@omnitron-dev/prism/auth` (o `@omnitron-dev/prism/blocks`), passa il tuo hook
`useAuth`; se invece importi le guardie collegate al contesto da
`@omnitron-dev/netron-react/auth`, `useAuth` viene letto automaticamente da
`<AuthProvider>`:

```tsx
<Routes>
  {/* Auth flow */}
  <Route
    element={
      <GuestGuard useAuth={useAuth}>
        <AuthCenteredLayout logo={<Logo />}>
          <Outlet />
        </AuthCenteredLayout>
      </GuestGuard>
    }
  >
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard useAuth={useAuth}><ConsoleShell /></AuthGuard>}>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/apps" element={<AppsPage />} />
  </Route>

  {/* Error pages */}
  <Route path="*" element={<AuthSimpleLayout logo={<Logo />} compact><NotFound /></AuthSimpleLayout>} />
</Routes>
```

(`ConsoleShell` è il wrapper di `DashboardLayout` mostrato all'inizio di questa
pagina; renderizza `<Outlet />` per le route figlie corrispondenti.)

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — componenti compositi spesso collocati all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti utilizzati nei layout personalizzati
- [Tema](./theme.md) — token di densità e spaziatura
