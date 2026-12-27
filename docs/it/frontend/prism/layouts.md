---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout, i tre layout di autenticazione e le primitive di layout principali."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "038d045f41720dd7"
---

# Layout {#layouts}

I layout sono componenti di shell di pagina: gestiscono la struttura esterna (barra laterale, intestazione, piè di pagina) e inseriscono negli appositi slot il contenuto della rotta (tipicamente un `<Outlet />` di react-router).

Tutto si trova sotto un **unico** sottopercorso, `@omnitron-dev/prism/layouts`.
**Non** esistono importazioni dirette `/layouts/dashboard`, `/layouts/auth` o `/layouts/core`: la mappa `exports` del pacchetto dichiara soltanto `./layouts`, quindi le importazioni profonde non verranno risolte.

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
| `DashboardLayout` | Shell completa dell'applicazione — sidenav / topnav / combo + intestazione + contenuto |
| `DashboardContent` | Wrapper per i contenuti con padding, da usare all'interno del `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e un controllo laterale condiviso |
| `Sidenav` / `MobileSidenav` | La barra laterale desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione centrata su scheda (accesso / registrazione / reimpostazione) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + modulo) |
| `AuthSimpleLayout` | Shell minimale per autenticazione, errori o manutenzione |
| `LayoutProvider` | Provider di contesto che mantiene la configurazione del layout e lo stato della navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Intestazione fissa basata su slot |
| `UserMenu` | Menu a discesa dell'account attivato dall'avatar per la `rightArea` dell'intestazione |

**Non** esiste un singolo componente `<AuthLayout>` (solo i _tipi_ `AuthLayoutProps` / `AuthLayoutVariant`) e **non** esiste `<CoreLayout>`: la shell minimale si compone con `LayoutSection` + `HeaderSection`, oppure si utilizza `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un unico `DashboardLayout` per l'applicazione e posiziona `PanelLayout` al suo interno per i contenuti di un corpus, la navigazione di documenti, gli indici di grafi o gli strumenti di amministrazione. Ogni pannello può essere compresso in modo indipendente. L'editor principale rimane montato quando un pannello viene compresso o quando si apre il relativo drawer mobile. Renderizza il pannello come funzione per fornire una navigazione compatta mantenendo lo stesso componente e il suo stato. Un normale nodo React rimane montato ma nascosto quando viene compresso. I drawer mobili conservano il proprio contenuto tra un'apertura e l'altra.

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

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer mobile dopo che l'host cambia selezione; le applicazioni basate su rotte possono passare `useLocation().key`. Non reimposta la preferenza desktop. Usa valori `persistKey` distinti per la barra laterale dell'applicazione e per ciascun tipo di pannello annidato. Il breakpoint desktop predefinito è `md`, la larghezza espansa è 264 px e l'offset sticky è 88 px. La barra compatta (rail) è larga 64 px. La sua altezza è identica in entrambe le modalità: per impostazione predefinita `calc(100dvh - (offset + 24px))`. Sovrascrivi `height` per superfici integrate come un grafo e modifica `collapsedWidth`, `layoutQuery`, `width`, `offset` e `sx` secondo necessità. `DocSidebar` supporta `compact`, tooltip ed etichette di accessibilità complete, identità della destinazione attiva e valori opzionali `shortLabel` per le voci. Nascondi i controlli di ricerca ausiliari invece di smontarli quando è importante conservare lo stato dell'input. La dashboard e i pannelli annidati condividono `SidebarToggle` e il componente `Scrollbar` tematizzato; lo stile delle barre di scorrimento si applica anche alle aree annidate con overflow tramite la baseline CSS di Prism. Sui puntatori di precisione, i cursori di scorrimento compaiono al passaggio del mouse o con il focus da tastiera all'interno della regione senza alterare il layout. L'input touch mantiene visibili i controlli nativi; la modalità a colori forzati mantiene colori e dimensioni nativi.

Utilizza controlli MUI nativi e lo store condiviso delle impostazioni di Prism, incluso il relativo fallback in caso di errore di archiviazione. Il corpo del pannello può essere rimontato quando si attraversa il breakpoint mobile; sposta le bozze persistenti e lo stato della ricerca nella feature proprietaria.

`DashboardLayout.labels` localizza l'apertura/chiusura della navigazione, la compressione/espansione, il landmark principale e lo skip link. `slotProps.main.id` e `className` si integrano con la gestione del focus e la navigazione per frammenti dell'applicazione. Il relativo drawer mobile si chiude alla navigazione effettiva del router; le destinazioni compresse mantengono nomi accessibili e valori `aria-current`. Un sito web pubblico e un'area di lavoro dovrebbero renderizzare shell separate, anziché inserire l'intera applicazione all'interno di un contenitore marketing delimitato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione e operatori. Avvolge i propri figli in un [`LayoutProvider`](#layoutprovider) e renderizza un'intestazione più una sidenav, una topnav o entrambe — in base a `initialConfig.navigationMenuType` (`'sidenav'` per impostazione predefinita).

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
      {
        id: 'infrastructure',
        title: 'Infrastructure',
        icon: <GridIcon />,
        children: [
          { id: 'containers', title: 'Containers', path: '/containers' },
          { id: 'nodes', title: 'Nodes', path: '/nodes' },
        ],
      },
      {
        id: 'settings',
        title: 'Settings',
        path: '/settings',
        icon: <CogIcon />,
        allowedRoles: ['admin'],
      },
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

Per terminali, editor e console infrastrutturali, imposta `contentMode="workspace"`. La shell utilizza `100dvh`, mantiene intestazione e piè di pagina entro l'altezza disponibile e assegna alla regione principale `minHeight: 0` con overflow nascosto. I componenti figli dovrebbero usare il dimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento al pannello che ne è responsabile. Per far scorrere pagine ordinarie all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` mantiene il normale scorrimento di pagina per le altre applicazioni.

### Prop {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso documento, oppure una shell delimitata dal viewport i cui pannelli gestiscono lo scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'intestazione per singolo slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav (e come slot sinistro dell'intestazione mobile) |
| `footer` | `ReactNode` | — | Renderizzato nella parte inferiore della colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del piè di pagina fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partire dal quale la sidenav desktop viene mostrata e il drawer mobile / pulsante menu vengono nascosti |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di navigazione, variante della sidenav, colore della navigazione, …) |
| `persistKey` | `string` | — | Se impostato, lo stato compresso della sidenav viene salvato in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` viene inoltrato a `HeaderSection`; `main` accetta `{ sx, disablePadding, maxWidth }` |

**Non** esistono prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. L'intestazione si compone tramite `headerSlots`; il logo passa attraverso `logo`; la navigazione utilizza `navData`; e la visibilità delle voci di navigazione è espressa per singola voce con `allowedRoles` / `allowedPermissions` (vedi [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante del menu mobile è automatico"}
Quando una sidenav è attiva, `DashboardLayout` inserisce automaticamente un `<IconButton>` hamburger nello slot `leftArea` dell'intestazione al di sotto di `layoutQuery` (che apre e chiude il drawer mobile). Non devi aggiungerne uno manualmente: qualsiasi elemento passato in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è una lista di **sezioni**, ciascuna con una sotto-intestazione opzionale e una lista di voci:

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

La barra laterale e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. A partire da Prism 0.4.15, un collegamento interno può includere un filtro o un frammento e continuare a contrassegnare la propria sezione come attiva. Ad esempio, un collegamento a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- **Corrispondenza esatta** confronta i segmenti del percorso dopo aver rimosso query, frammento e barra finale.
- **`deepMatch`** per impostazione predefinita corrisponde anche ai percorsi figli. Usa `deepMatch: false` su una panoramica dell'area di lavoro in modo che l'apertura di una sottosezione sposti lì l'evidenziazione.
- **`selectionPrefix`** aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. La barra finale distingue questo prefisso da `/calendar`.

Le voci con `children` vengono renderizzate come gruppi espandibili inline; un elemento genitore rimane evidenziato quando uno dei suoi discendenti è attivo.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona `'sidenav'` (predefinito), `'topnav'` oppure `'combo'` (entrambi). `sidenav` e `combo` renderizzano `Sidenav` + `MobileSidenav`; `topnav` e `combo` renderizzano la barra `Topnav`.
- **Varianti di sidenav** — `initialConfig.sidenavVariant` può essere `'default'`, `'mini'` oppure `'stacked'`; le larghezze provengono da `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsività** — a partire da `layoutQuery` in su viene mostrata la `Sidenav` desktop e il contenuto principale viene spostato della larghezza del drawer; al di sotto, la barra laterale diventa un drawer `MobileSidenav` controllato dal pulsante del menu inserito nell'intestazione.
- **Persistenza della compressione** — l'attivazione/disattivazione della compressione viene salvata nello store delle impostazioni sotto `persistKey` (e ripristinata al montaggio). Senza `persistKey`, lo stato compresso esiste solo in memoria.
- **Accessibilità** — renderizza uno `SkipLink` verso `#main-content`, un landmark `role="main"` ed etichette ARIA per l'intestazione e la navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con padding per i contenuti renderizzati all'interno del `<main>` della dashboard (comodo quando non passi `slotProps.main`):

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

La densità è un'impostazione nello store delle impostazioni di Prism, non una prop del layout: leggila e modificala tramite `useSettingsStore`:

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

`ComponentDensity` è `'compact' | 'standard' | 'comfortable'`. Tabelle, elenchi e moduli rispondono a questo valore tramite i token di spaziatura del tema.

## Layout di autenticazione {#auth-layouts}

Esistono tre shell di autenticazione. Condividono lo stesso pattern di intestazione con collegamento di assistenza, ma differiscono per il modo in cui è incorniciato il modulo. Nessuna di esse richiede un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Modulo centrato in una scheda su un leggero gradiente: è l'impostazione predefinita per accesso, registrazione, reimpostazione e verifica.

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

Componente associato: `AuthCenteredContent` — un wrapper autonomo a scheda (`children`, `maxWidth = 420`, `sx`) per comporre la tua shell centrata personalizzata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: pannello con illustrazione del brand a sinistra (nascosto sotto `md`) e modulo a destra. Include un collegamento di assistenza integrato nell'intestazione.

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

Il pannello dell'illustrazione viene nascosto sotto il breakpoint `md`; il modulo occupa quindi l'intera larghezza. I componenti associati `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent` (`children` / `maxWidth` / `sx`) ti permettono di assemblare una divisione personalizzata.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con la sola intestazione dotata di collegamento di assistenza: pensata per pagine di errore (404 / 500), pagine di manutenzione o moduli di autenticazione compatti.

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

Con `compact`, il contenuto è centrato in una colonna da `448px`; altrimenti riempie un `<Container maxWidth={maxWidth}>`. Componente associato: `SimpleCompactContent` (`children` / `sx`) per il solo wrapper compatto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta automaticamente un `LayoutProvider`. Usalo direttamente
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

| Hook | Valore restituito |
| ---- | ----------------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Genera un'eccezione se usato al di fuori di un `LayoutProvider`. |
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

## Primitive di base (shell personalizzate) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Quando nessuna delle shell predefinite è adatta, componi la tua a partire dalle
primitive di base. Non esiste un `<CoreLayout>`: `LayoutSection` è il contenitore
radice, `HeaderSection` è l'intestazione basata su slot e `MainSection` è un
`<main>` con padding.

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
| `sidebarSection` | `ReactNode` | Renderizza una riga flex barra laterale + main quando presente |
| `footerSection` | `ReactNode` | Renderizzato in fondo alla colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (colonna flex `<main>` con padding).

### `HeaderSection` {#headersection}

Una `AppBar` sticky basata su slot con effetto di sfocatura ed elevazione allo scorrimento. È usata
internamente dai layout dashboard e auth split/simple, ed è utilizzabile
anche in autonomia.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` | — | Applica uno stile a ciascuno slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disabilita il livello di sfondo sfocato allo scorrimento |
| `disableElevation` | `boolean` | `false` | Disabilita l'ombra allo scorrimento |
| `containerized` | `boolean` | `false` | Racchiude la toolbar in un `Container` con larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente associato `HeaderToolbar` (`children` / `sx`) è la toolbar essenziale
senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a tendina dell'account attivato dall'avatar, progettato per `rightArea` nell'intestazione.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Ogni `UserMenuItem` ha la forma `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinare più layout in un'unica app {#mixing-layouts-in-one-app}

I layout sono semplici wrapper di elementi di route: react-router 7 si occupa del resto:

```tsx
<Routes>
  {/* Auth flow */}
  <Route element={<GuestGuard><AuthCenteredLayout logo={<Logo />}><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInForm />} />
    <Route path="/sign-up" element={<SignUpForm />} />
  </Route>

  {/* Authenticated app */}
  <Route element={<AuthGuard><ConsoleShell /></AuthGuard>}>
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

- [Blocchi](./blocks.md) — componenti compositi usati spesso all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti usati nei layout personalizzati
- [Tema](./theme.md) — token di densità / spaziatura
