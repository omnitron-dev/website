---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout + i tre layout di autenticazione + le primitive di layout principali."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "a5981d95f8a67612"
---

# Layout {#layouts}

I layout sono componenti di shell della pagina: gestiscono la cornice dell'interfaccia (barra laterale, intestazione, piè di pagina) e ospitano il contenuto delle route (tipicamente un `<Outlet />` di react-router).

Tutto risiede sotto un **unico** sottopercorso, `@omnitron-dev/prism/layouts`. **Non** esistono importazioni profonde `/layouts/dashboard`, `/layouts/auth` o `/layouts/core`: la mappa `exports` del pacchetto dichiara esclusivamente `./layouts`, quindi le importazioni annidate non vengono risolte.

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

| Export | Descrizione |
| ------ | ----------- |
| `DashboardLayout` | Shell completa dell'applicazione — sidenav / topnav / combo + intestazione + contenuto |
| `DashboardContent` | Wrapper con padding per il contenuto da usare all'interno del `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e controllo condiviso sul bordo |
| `Sidenav` / `MobileSidenav` | La barra laterale desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione centrata su card (accesso / registrazione / ripristino) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + modulo) |
| `AuthSimpleLayout` | Shell minimale per autenticazione, errori o manutenzione |
| `LayoutProvider` | Context provider che mantiene la configurazione del layout e lo stato della navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Intestazione sticky basata su slot |
| `UserMenu` | Menu a discesa dell'account attivato tramite avatar per `rightArea` nell'intestazione |
| `LayoutGlobalStyles` | Helper per le variabili CSS globali del layout (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` è un componente interno renderizzato da `DashboardLayout` per le modalità `'topnav'` e `'combo'` e non viene esportato da `@omnitron-dev/prism/layouts`.)

Non esiste **alcun** singolo componente `<AuthLayout>` (solo i _tipi_ `AuthLayoutProps` / `AuthLayoutVariant`), né esiste un `<CoreLayout>`: la shell minimale si compone combinando `LayoutSection` + `HeaderSection`, oppure utilizzando `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un singolo `DashboardLayout` applicativo e inserisci `PanelLayout` al suo interno per i contenuti di un corpus, la navigazione tra documenti, gli indici di grafi o gli strumenti di amministrazione. Ogni pannello può essere compresso in modo indipendente. L'editor principale rimane montato quando un pannello viene compresso o quando si apre il relativo drawer mobile. Renderizza il pannello come funzione per offrire una navigazione compatta mantenendo lo stesso componente e il suo stato. Un semplice nodo React rimane montato ma nascosto quando è compresso. I drawer mobili mantengono il proprio contenuto tra un'apertura e l'altra.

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

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer mobile dopo che l'host cambia selezione; le applicazioni basate su router possono passare `useLocation().key`. Non reimposta la preferenza desktop. Usa valori `persistKey` distinti per la barra laterale dell'applicazione e per ciascun tipo di pannello annidato.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (obbligatorio) | Contenuto della navigazione secondaria |
| `title` | `string` | — (obbligatorio) | Intestazione del pannello e titolo del drawer mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (obbligatorio) | Etichette accessibili per i controlli |
| `children` | `ReactNode` | — (obbligatorio) | Contenuto principale dell'area di lavoro |
| `defaultCollapsed` | `boolean` | `false` | Stato iniziale compresso su desktop |
| `persistKey` | `string` | — | Chiave opzionale di persistenza nello store delle impostazioni |
| `navigationKey` | `string \| number` | — | Chiude il drawer mobile quando cambia |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Larghezze in stato espanso e compatto (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Valore sostitutivo per superfici incorporate come un grafo |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktop per distinguere tra barra persistente e drawer mobile |
| `offset` | `number` | `88` | Scostamento superiore sticky (px) |
| `sx` | `SxProps<Theme>` | — | Stili per il contenitore esterno |

`DocSidebar` supporta la modalità `compact`, etichette complete per tooltip e accessibilità, identificazione della destinazione attiva e valori `shortLabel` opzionali per le voci. Nascondi i controlli di ricerca ausiliari invece di smontarli quando è importante conservare lo stato di input. La dashboard e i pannelli annidati condividono `SidebarToggle` (`collapsed`, `labels: { expand, collapse }`) e la `Scrollbar` tematizzata; lo stile delle scrollbar si applica anche alle regioni con overflow annidate tramite la CSS baseline di Prism. Con puntatore di precisione, i cursori di scorrimento appaiono al passaggio del mouse o al focus da tastiera all'interno della regione senza alterare il layout. L'input touch mantiene visibili i controlli nativi; la modalità forced-colors preserva colori e dimensioni nativi.

Utilizza controlli nativi MUI e lo store condiviso delle impostazioni di Prism, incluso il relativo fallback in caso di errore dello storage. Il corpo del pannello può rimontarsi al superamento del breakpoint mobile; sposta bozze persistenti e stato di ricerca nella funzionalità proprietaria.

`DashboardLayout.labels` localizza apertura/chiusura della navigazione, compressione/espansione, landmark principale e skip link. `slotProps.main.id` e `className` si integrano con la gestione del focus e la navigazione per frammenti dell'applicazione. Il drawer mobile si chiude al verificarsi di una navigazione effettiva del router; le destinazioni compresse mantengono i nomi accessibili e i valori `aria-current`. Un sito web pubblico e un workspace dovrebbero renderizzare shell separate, anziché inserire l'intera applicazione all'interno di un contenitore marketing delimitato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione e operatori. Racchiude i propri figli in un
[`LayoutProvider`](#layoutprovider) e renderizza un header più una
sidenav, una topnav o entrambe — controllate da `initialConfig.navigationMenuType`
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

### Workspace vincolati {#bounded-workspaces}

Per terminali, editor e console infrastrutturali, imposta `contentMode="workspace"`. La shell utilizza `100dvh`, mantiene header e footer all'interno dell'altezza disponibile e assegna alla regione principale `minHeight: 0` e overflow nascosto. I figli devono usare un dimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento direttamente al pannello che lo gestisce. Per far scorrere pagine ordinarie all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` conserva il normale scorrimento della pagina per le altre applicazioni.

### Proprietà {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso documento oppure shell vincolata al viewport i cui pannelli gestiscono autonomamente lo scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'header per ogni slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav desktop e all'interno dell'header del drawer mobile (passa `headerSlots.leftArea` per visualizzare un logo nella barra superiore dell'header) |
| `compactLogo` | `ReactNode` | — | Logo compatto mostrato nelle barre di navigazione compresse / mini |
| `labels` | `Partial<DashboardLabels>` | — | Etichette accessibili localizzate per i controlli di navigazione della shell |
| `footer` | `ReactNode` | — | Renderizzato in fondo alla colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del footer fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partire dal quale viene mostrata la sidenav desktop e vengono nascosti il drawer mobile / il pulsante menu |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di navigazione, variante della sidenav, colore della navigazione, …) |
| `persistKey` | `string` | — | Se impostato, lo stato compresso della sidenav viene salvato in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` viene inoltrato a `HeaderSection`; `main` accetta `{ id, className, sx, disablePadding, maxWidth }` |

Non esistono prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. L'header viene composto tramite
`headerSlots`, il logo passa attraverso `logo` e la navigazione usa `navData`.
Pre-filtra `navData` per la visibilità basata su ruoli/permessi prima di passarlo a
`DashboardLayout` (gli elementi predefiniti di `Sidenav` / `Topnav` non valutano
automaticamente `allowedRoles` o `allowedPermissions`; vedi
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante del menu mobile è automatico"}
Quando una sidenav è attiva, `DashboardLayout` inserisce un
`<IconButton>` hamburger in `leftArea` dell'header sotto `layoutQuery` (attiva e disattiva
il drawer mobile). Non è necessario aggiungerne uno manualmente —
tutto ciò che passi in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è un elenco di **sezioni**, ciascuna con un subheader opzionale
e una lista di elementi:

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

La barra laterale e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. A partire da Prism 0.4.15, un link interno può contenere un filtro o un frammento e contrassegnare comunque la propria sezione come attiva. Ad esempio, un link a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- **Corrispondenza esatta**: confronta i segmenti del percorso dopo aver rimosso query, frammento e slash finale.
- **`deepMatch`**: per impostazione predefinita corrisponde anche ai percorsi figli. Usa `deepMatch: false` su una panoramica di un workspace in modo che l'apertura di una sezione figlia sposti lì l'evidenziazione.
- **`selectionPrefix`**: aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. Lo slash finale distingue questo prefisso da `/calendar`.
- **`current`** (`'page' | 'location' | false`): consente alla selezione risolta dal router di sovrascrivere il matching integrato dei percorsi (e di impostare `aria-current`) in modo coerente tra `Sidenav`, `MobileSidenav` e `Topnav`.
- **`LayoutNavSection.collapsible: true`**: comprime le sezioni multi-elemento inattive che dichiarano un `subheader` in `Sidenav` e `MobileSidenav` (condividendo lo stato di apertura in `LayoutContext`); la sezione attiva, le sezioni con un singolo elemento e la barra compatta a sole icone restano espanse.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ed `external` sono
campi di metadati a livello di tipo su `LayoutNavItem` nella `v0.4.45`: i renderer
integrati di `Sidenav`, `MobileSidenav` e `Topnav` renderizzano elementi piatti e
**non** espandono `children`, non valutano `allowedRoles`/`allowedPermissions` né
renderizzano automaticamente gli attributi `badge`/`external`. Pre-filtra `navData` in base
ai ruoli/permessi dell'utente prima di passarlo a `DashboardLayout`, oppure costruisci una
`Sidenav` personalizzata con `renderNavItem` e `useNavActive(pathname).isNestedActive`
quando hai bisogno di gruppi annidati espandibili.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona
  `'sidenav'` (predefinito), `'topnav'` oppure `'combo'` (entrambe). `sidenav` e
  `combo` renderizzano `Sidenav` + `MobileSidenav`; `topnav` e `combo` renderizzano la
  barra `Topnav`.
- **Varianti della sidenav** — `initialConfig.sidenavVariant` può essere `'default'`,
  `'mini'` o `'stacked'`; le larghezze provengono da `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Nella `v0.4.45`, `'stacked'` regola solo la larghezza del drawer
  (non renderizza una barra secondaria a due colonne).
- **Comportamento responsive** — a partire da `layoutQuery` viene mostrata la `Sidenav` desktop
  e il contenuto principale viene spostato della larghezza del drawer; al di sotto, la
  barra laterale diventa un drawer `MobileSidenav` attivabile dal pulsante menu
  inserito nell'header. `MobileSidenav` risolve i breakpoint tramite
  `useTheme()` (funzionando sia con un tema personalizzato sia con il tema MUI
  predefinito), si chiude con `transitionDuration: 0` (rilasciando immediatamente il
  focus trap modale e il blocco dello scorrimento del body) quando il viewport si allarga fino a
  `layoutQuery` o è attivo `prefers-reduced-motion`, e si chiude normalmente
  ai cambi di rotta su mobile.
- **Persistenza della compressione** — attivare/disattivare la compressione salva lo stato nello store delle impostazioni
  sotto `persistKey` (e lo ripristina al mount). Senza
  `persistKey`, lo stato compresso esiste solo in memoria.
- **Accessibilità** — renderizza un `SkipLink` verso `#main-content`, un
  landmark `role="main"` e le etichette ARIA per header e navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con spaziatura per il contenuto renderizzato all'interno del
`<main>` della dashboard (utile quando non passi `slotProps.main`):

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

La densità è un'impostazione nello store delle impostazioni di Prism, non una prop di layout —
leggila e scrivila con `useSettingsStore`:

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
liste e form reagiscono a questa impostazione tramite i token di spaziatura del tema.

## Layout di autenticazione {#auth-layouts}

Esistono tre shell di autenticazione. `AuthSplitLayout` e `AuthSimpleLayout` condividono un
header con link di supporto (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), mentre
`AuthCenteredLayout` renderizza soltanto un logo opzionale nell'angolo e una card centrata.
Nessuna di esse richiede un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Form centrato in una card su una sfumatura discreta — la scelta predefinita per accesso /
registrazione / reimpostazione / verifica.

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

Componente associato: `AuthCenteredContent` — un wrapper autonomo a card
(`children`, `maxWidth = 420`, `sx`) per comporre la tua shell centrata personalizzata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: pannello con illustrazione del brand a sinistra (nascosto sotto `md`),
form a destra. Include un link di supporto integrato nell'header.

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

Il pannello dell'illustrazione viene nascosto al di sotto del breakpoint `md`; il form
occupa quindi l'intera larghezza. I componenti associati `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent`
(`children` / `maxWidth` / `sx`) ti permettono di assemblare un layout diviso personalizzato.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con il solo header contenente il link di supporto — ideale per pagine di errore (404 /
500), pagine di manutenzione o form di autenticazione compatti.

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

Con `compact`, il contenuto viene centrato in una colonna da `448px`; in caso contrario
riempie un `<Container maxWidth={maxWidth}>`. Componente associato:
`SimpleCompactContent` (`children` / `sx`) per il solo wrapper compatto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta automaticamente un `LayoutProvider` per te. Usalo direttamente
solo quando costruisci una shell in stile dashboard personalizzata a partire dalle primitive
e hai bisogno di accedere alla configurazione del layout e allo stato di navigazione.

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

| Hook | Valore restituito |
| ---- | ----------------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Lancia un'eccezione al di fuori di un `LayoutProvider`. |
| `useLayoutConfig()` | Solo l'oggetto `LayoutConfig` corrente. |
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

## Primitive core (shell personalizzate) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Quando nessuna delle shell predefinite è adatta, puoi comporre la tua
partendo dalle primitive core. Non esiste un componente `<CoreLayout>` —
`LayoutSection` è il contenitore radice, `HeaderSection` è l'header basato
su slot e `MainSection` è un elemento `<main>` con spaziatura interna.

```tsx
import {
  LayoutSection,
  MainSection,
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
      <MainSection>
        <Outlet />
      </MainSection>
    </LayoutSection>
  );
}
```

### `LayoutSection` {#layoutsection}

| Prop | Tipo | Note |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Renderizzato in alto |
| `sidebarSection` | `ReactNode` | Renderizza una riga flex sidebar+main quando presente |
| `footerSection` | `ReactNode` | Renderizzato in fondo alla colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (una colonna flex `<main>` con padding).

### `HeaderSection` {#headersection}

Una `AppBar` sticky basata su slot con un effetto di sfocatura ed elevazione
allo scorrimento. È utilizzata internamente dai layout dashboard e auth
split/simple, ma può essere usata anche autonomamente.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` + `toolbar` | — | Applica stili a ciascuno slot, al contenitore o alla toolbar |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disabilita il livello di sfondo con sfocatura allo scorrimento |
| `disableElevation` | `boolean` | `false` | Disabilita l'ombra allo scorrimento |
| `containerized` | `boolean` | `false` | Racchiude la toolbar in un `Container` a larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente complementare `HeaderToolbar` (`children` / `sx`) è la toolbar
essenziale senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a discesa dell'account attivato tramite avatar, progettato per la `rightArea` dell'header.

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

Ogni `UserMenuItem` ha la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinare più layout in una stessa app {#mixing-layouts-in-one-app}

I layout sono semplici wrapper di elementi di route — react-router 7 gestisce il resto.
Quando usi `AuthGuard` e `GuestGuard` da `@omnitron-dev/prism/auth` (oppure
`@omnitron-dev/prism/blocks`), passa il tuo hook `useAuth`; se invece importi
i guard collegati al contesto da `@omnitron-dev/netron-react/auth`, `useAuth`
viene letto automaticamente da `<AuthProvider>`:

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

(`ConsoleShell` è il wrapper di `DashboardLayout` mostrato all'inizio di
questa pagina; renderizza `<Outlet />` per le route figlie corrispondenti.)

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — componenti composti spesso inseriti all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti utilizzati nei layout personalizzati
- [Tema](./theme.md) — token di densità e spaziatura
