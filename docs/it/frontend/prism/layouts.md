---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout + i tre layout di autenticazione + le primitive di layout principali."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Layout {#layouts}

I layout sono componenti page-shell — gestiscono il chrome (barra laterale,
intestazione, piè di pagina) e inseriscono negli slot il contenuto della tua rotta (tipicamente un
`<Outlet />` di react-router).

Tutto risiede sotto un **unico** sottopercorso, `@omnitron-dev/prism/layouts`.
**Non** esistono import diretti `/layouts/dashboard`, `/layouts/auth` o
`/layouts/core` — la mappa `exports` del pacchetto dichiara solo
`./layouts`, quindi gli import diretti non verranno risolti.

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
| `DashboardLayout` | Shell completa dell'app — sidenav / topnav / combo + intestazione + contenuto |
| `DashboardContent` | Wrapper del contenuto con padding da usare all'interno del `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e un controllo condiviso sul bordo |
| `Sidenav` / `MobileSidenav` | La barra laterale desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione con card centrata (sign-in / sign-up / reset) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + form) |
| `AuthSimpleLayout` | Shell minimale per autenticazione/errori/manutenzione |
| `LayoutProvider` | Context provider che mantiene la configurazione del layout + lo stato della navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Intestazione sticky basata su slot |
| `UserMenu` | Menu a discesa dell'account attivato dall'avatar per `rightArea` dell'intestazione |
| `LayoutGlobalStyles` | Helper globale per le variabili CSS del layout (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` è un componente interno renderizzato da `DashboardLayout` per le modalità `'topnav'`
e `'combo'` e non viene esportato da `@omnitron-dev/prism/layouts`.)

**Non** esiste un unico componente `<AuthLayout>` (solo un _tipo_
`AuthLayoutProps` / `AuthLayoutVariant`), e **non** esiste un
`<CoreLayout>` — la shell minimale si compone da `LayoutSection` +
`HeaderSection`, oppure si usa `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un `DashboardLayout` applicativo e posiziona `PanelLayout` al suo interno per
contenuti del corpus, navigazione dei documenti, indici del grafo o strumenti di amministrazione.
Ciascun pannello può essere compresso in modo indipendente. L'editor principale rimane montato quando un
pannello viene compresso o quando si apre il relativo drawer mobile. Renderizza il pannello come funzione per
fornire una navigazione compatta mantenendo lo stesso componente e il suo stato.
Un normale nodo React rimane montato ma nascosto quando è compresso. I drawer mobili
mantengono il proprio corpo tra un'apertura e l'altra.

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

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer
mobile dopo che l'host modifica la selezione; le applicazioni basate su router possono passare
`useLocation().key`. Non reimposta la preferenza desktop. Usa valori
`persistKey` distinti per la barra laterale dell'applicazione e per ogni tipo di pannello annidato.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (obbligatorio) | Contenuto della navigazione secondaria |
| `title` | `string` | — (obbligatorio) | Intestazione del pannello e titolo del drawer mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (obbligatorio) | Etichette accessibili dei controlli |
| `children` | `ReactNode` | — (obbligatorio) | Contenuto dell'area di lavoro principale |
| `defaultCollapsed` | `boolean` | `false` | Stato compresso iniziale su desktop |
| `persistKey` | `string` | — | Chiave opzionale per la persistenza nello store delle impostazioni |
| `navigationKey` | `string \| number` | — | Chiude il drawer mobile quando cambia |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Larghezze della barra espansa e compatta (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Override per superfici incorporate come un grafo |
| `layoutQuery` | `Breakpoint` | `'md'` | Breakpoint desktop tra barra persistente e drawer mobile |
| `offset` | `number` | `88` | Offset sticky superiore (px) |
| `sx` | `SxProps<Theme>` | — | Stili per il contenitore esterno |

`DocSidebar` supporta `compact`, etichette complete di tooltip/accessibilità,
identità della destinazione attiva e valori opzionali `shortLabel` per gli elementi.
Nascondi i controlli ausiliari di ricerca invece di smontarli quando è importante mantenere
il relativo stato di input. La dashboard e i pannelli annidati condividono `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) e la
`Scrollbar` tematizzata; lo stile della scrollbar si applica anche alle regioni con overflow annidate
tramite la baseline CSS di Prism. Con un puntatore preciso, i cursori compaiono al passaggio del mouse
o al focus da tastiera all'interno della regione senza alterare il layout. L'input touch mantiene
visibili i controlli nativi; la modalità forced-colors mantiene colori e dimensioni nativi.

Utilizza controlli nativi MUI e lo store delle impostazioni condiviso di Prism, incluso il suo
fallback in caso di errore di archiviazione. Il corpo del pannello può rimontarsi al superamento del breakpoint
mobile; sposta le bozze persistenti e lo stato di ricerca nella feature proprietaria.

`DashboardLayout.labels` localizza l'apertura/chiusura della navigazione, compressione/espansione,
il landmark principale e il link per saltare al contenuto. `slotProps.main.id` e `className` si integrano con
la gestione del focus e la navigazione per frammenti dell'applicazione. Il relativo drawer mobile si chiude alla
navigazione effettiva del router; le destinazioni compresse mantengono nomi accessibili e
valori `aria-current`. Un sito web pubblico e un workspace dovrebbero renderizzare shell
separate, invece di inserire l'intera applicazione all'interno di un contenitore marketing delimitato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione / operatore. Avvolge i propri figli in un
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

### Workspace delimitati {#bounded-workspaces}

Per terminali, editor e console di infrastruttura, imposta `contentMode="workspace"`. La shell utilizza `100dvh`, mantiene l'intestazione e il piè di pagina all'interno dell'altezza disponibile e assegna alla regione principale `minHeight: 0` e overflow nascosto. I figli devono utilizzare il ridimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento al pannello che lo gestisce. Per far scorrere pagine ordinarie all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` mantiene il normale scorrimento di pagina per le altre applicazioni.

### Props {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso del documento, oppure una shell delimitata dal viewport in cui i pannelli gestiscono lo scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'intestazione per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav desktop e all'interno dell'intestazione del drawer mobile (passa `headerSlots.leftArea` per mostrare un logo nella barra d'intestazione superiore) |
| `compactLogo` | `ReactNode` | — | Logo compatto mostrato nelle barre di navigazione compresse / mini |
| `labels` | `Partial<DashboardLabels>` | — | Etichette accessibili localizzate per i controlli di navigazione della shell |
| `footer` | `ReactNode` | — | Renderizzato in fondo alla colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del piè di pagina fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partire dal quale la sidenav desktop viene mostrata e il drawer / pulsante del menu mobile viene nascosto |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di navigazione, variante sidenav, colore nav, …) |
| `persistKey` | `string` | — | Quando impostato, lo stato compresso della sidenav viene salvato in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` inoltra a `HeaderSection`; `main` accetta `{ id, className, sx, disablePadding, maxWidth }` |

Non esiste **alcuna** prop `brand` / `navItems` / `topRight` / `topLeft` /
`sidebarWidth` / `defaultCollapsed` / `persistCollapse` /
`showBreadcrumbs` / `userRoles`. L'intestazione è composta tramite
`headerSlots`, il logo passa tramite `logo` e la navigazione utilizza `navData`.
Pre-filtra `navData` per la visibilità basata su ruoli/permessi prima di passarlo a
`DashboardLayout` (gli elementi predefiniti `Sidenav` / `Topnav` non valutano
automaticamente `allowedRoles` o `allowedPermissions`; vedi
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante del menu mobile è automatico"}
Quando una sidenav è attiva, `DashboardLayout` inserisce un `<IconButton>`
hamburger in `leftArea` dell'intestazione sotto `layoutQuery` (attiva/disattiva
il drawer mobile). Non devi aggiungerne uno manualmente —
tutto ciò che passi in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è un elenco di **sezioni**, ciascuna con un sottotitolo opzionale
e un elenco di elementi:

```typescript
type LayoutNavData = LayoutNavSection[];

interface LayoutNavSection {
  id: string;
  subheader?: string;       // group heading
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
  badge?: string | number;          // count / "new" indicator
  selectionPrefix?: string | string[]; // keep active across disjoint URL spaces
}
```

La barra laterale e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. A partire da Prism 0.4.15, un link interno può contenere un filtro o un frammento e continuare comunque a contrassegnare la propria sezione come attiva. Ad esempio, un link a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- **Corrispondenza esatta** confronta i segmenti del percorso dopo aver rimosso query, frammento e barra finale.
- **`deepMatch`** corrisponde per impostazione predefinita anche ai percorsi figli. Usa `deepMatch: false` su una panoramica del workspace in modo che l'apertura di una sezione figlia sposti lì l'evidenziazione.
- **`selectionPrefix`** aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. La barra finale distingue questo prefisso da `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` ed `external` sono
campi di metadati a livello di tipo su `LayoutNavItem` nella `v0.4.43`: i renderer
integrati per gli elementi di `Sidenav`, `MobileSidenav` e `Topnav` renderizzano elementi piatti e
**non** espandono `children`, non valutano `allowedRoles`/`allowedPermissions` né
renderizzano automaticamente gli attributi `badge`/`external`. Pre-filtra `navData` in base ai
ruoli/permessi dell'utente prima di passarlo a `DashboardLayout`, oppure costruisci una
`Sidenav` personalizzata con `renderNavItem` e `useNavActive(pathname).isNestedActive`
quando hai bisogno di gruppi espandibili annidati.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona
  `'sidenav'` (predefinito), `'topnav'` o `'combo'` (entrambi). Sidenav e
  combo renderizzano `Sidenav` + `MobileSidenav`; topnav e combo renderizzano la
  barra `Topnav`.
- **Varianti della sidenav** — `initialConfig.sidenavVariant` è `'default'`,
  `'mini'` o `'stacked'`; le larghezze provengono da `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Nella `v0.4.43`, `'stacked'` regola soltanto la larghezza del drawer
  (non renderizza una barra secondaria a due colonne).
- **Responsive** — a partire da `layoutQuery` viene mostrata la `Sidenav`
  desktop e il contenuto principale viene spostato della larghezza del drawer; al di sotto, la
  barra laterale diventa un drawer `MobileSidenav` attivato dal pulsante menu
  inserito nell'intestazione. `MobileSidenav` risolve i breakpoint tramite
  `useTheme()` (funzionando sia con un tema personalizzato sia con il tema MUI
  predefinito), si chiude con `transitionDuration: 0` (rilasciando immediatamente il
  focus trap modale e il blocco dello scorrimento del body) quando il viewport si allarga fino a
  `layoutQuery` o quando `prefers-reduced-motion` è attivo, e si chiude normalmente
  al cambio di rotta su mobile.
- **Persistenza della compressione** — l'attivazione/disattivazione della compressione viene salvata nello store
  delle impostazioni sotto `persistKey` (e ripristinata al mount). Senza
  `persistKey`, la compressione è solo in memoria.
- **Accessibilità** — renderizza un `SkipLink` verso `#main-content`, un
  landmark `role="main"` e etichette ARIA per l'intestazione / navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con padding per il contenuto renderizzato all'interno di `<main>` della
dashboard (comodo quando non passi `slotProps.main`):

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
leggila/scrivila con `useSettingsStore`:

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
elenchi e moduli rispondono ad essa tramite i token di spaziatura del tema.

## Layout di autenticazione {#auth-layouts}

Esistono tre shell di autenticazione. `AuthSplitLayout` e `AuthSimpleLayout` condividono
un'intestazione con link di aiuto (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), mentre
`AuthCenteredLayout` renderizza solo un logo opzionale nell'angolo e una card centrata.
Nessuna di esse richiede un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Modulo centrato in una card su un gradiente leggero — la scelta predefinita per accesso /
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

Componente associato: `AuthCenteredContent` — un wrapper card autonomo
(`children`, `maxWidth = 420`, `sx`) per comporre la tua shell centrata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: riquadro con illustrazione del brand a sinistra (nascosto sotto `md`),
modulo a destra. Include un link di aiuto integrato nell'intestazione.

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

Il riquadro dell'illustrazione è nascosto sotto il breakpoint `md`; il modulo
occupa quindi l'intera larghezza. I componenti associati `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent`
(`children` / `maxWidth` / `sx`) ti permettono di assemblare uno split personalizzato.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con solo un'intestazione con link di aiuto — per pagine di errore (404 /
500), pagine di manutenzione o moduli di autenticazione compatti.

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

Con `compact`, il contenuto è centrato in una colonna da `448px`; altrimenti
riempie un `<Container maxWidth={maxWidth}>`. Componente associato:
`SimpleCompactContent` (`children` / `sx`) per il solo wrapper compatto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta un `LayoutProvider` al posto tuo. Usalo direttamente
solo quando costruisci una shell personalizzata in stile dashboard a partire dalle primitive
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

| Hook | Restituisce |
| ---- | ----------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Genera un'eccezione al di fuori di un `LayoutProvider`. |
| `useLayoutConfig()` | Solo l'attuale `LayoutConfig`. |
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

Quando nessuna delle shell predefinite è adatta, componi la tua a partire dalle primitive di base. Non esiste alcun `<CoreLayout>`: `LayoutSection` è il contenitore radice, `HeaderSection` è l'header basato su slot e `MainSection` è un `<main>` con padding.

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
| ---- | ---- | ---- |
| `headerSection` | `ReactNode` | Renderizzato in alto |
| `sidebarSection` | `ReactNode` | Renderizza una riga flex barra laterale + contenuto principale quando presente |
| `footerSection` | `ReactNode` | Renderizzato in fondo alla colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (colonna flex `<main>` con padding).

### `HeaderSection` {#headersection}

Una `AppBar` sticky basata su slot con effetto di sfocatura ed elevazione allo scorrimento. Utilizzata internamente dai layout dashboard e di autenticazione split/simple; utilizzabile anche in autonomia.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` + `toolbar` | — | Applica stili a ciascuno slot, al contenitore o alla barra degli strumenti |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disabilita il livello di sfondo con sfocatura allo scorrimento |
| `disableElevation` | `boolean` | `false` | Disabilita l'ombra allo scorrimento |
| `containerized` | `boolean` | `false` | Racchiude la barra degli strumenti in un `Container` con larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente associato `HeaderToolbar` (`children` / `sx`) è la semplice barra degli strumenti senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a discesa dell'account attivato tramite avatar, progettato per l'area `rightArea` dell'header.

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
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (obbligatoria) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Ogni `UserMenuItem` ha la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinare più layout in un'unica app {#mixing-layouts-in-one-app}

I layout sono semplici wrapper di route element: al resto pensa react-router 7. Quando usi `AuthGuard` e `GuestGuard` da `@omnitron-dev/prism/auth` (o `@omnitron-dev/prism/blocks`), passa il tuo hook `useAuth`; se invece importi le guardie collegate al contesto da `@omnitron-dev/netron-react/auth`, `useAuth` viene letto automaticamente da `<AuthProvider>`:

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

(`ConsoleShell` è il wrapper `DashboardLayout` mostrato in cima a questa pagina; renderizza `<Outlet />` per le route figlie corrispondenti.)

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — componenti compositi spesso inseriti all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti utilizzati nei layout personalizzati
- [Tema](./theme.md) — token di densità e spaziatura
