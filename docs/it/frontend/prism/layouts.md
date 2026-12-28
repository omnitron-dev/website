---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout, i tre layout di autenticazione e le primitive di layout principali."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "7caf170d516dcb5d"
---

# Layout {#layouts}

I layout sono componenti shell di pagina: gestiscono la struttura esterna (sidebar, header, footer) e ospitano il contenuto delle rotte (in genere un `<Outlet />` di react-router).

Tutto risiede sotto un **unico** sottopercorso, `@omnitron-dev/prism/layouts`. Non esistono importazioni annidate `/layouts/dashboard`, `/layouts/auth` o `/layouts/core`: la mappa `exports` del pacchetto dichiara soltanto `./layouts`, quindi gli import profondi non vengono risolti.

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
| `DashboardLayout` | Shell completa dell'applicazione — sidenav / topnav / combo + header + contenuto |
| `DashboardContent` | Wrapper di contenuto con padding da usare all'interno del `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e un controllo sul bordo condiviso |
| `Sidenav` / `MobileSidenav` | Sidebar desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione centrata su card (accesso / registrazione / reimpostazione) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + modulo) |
| `AuthSimpleLayout` | Shell minima per autenticazione, errori o manutenzione |
| `LayoutProvider` | Provider di contesto che mantiene la configurazione del layout e lo stato di navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Header fisso basato su slot |
| `UserMenu` | Menu a discesa dell'account attivato dall'avatar per lo slot `rightArea` dell'header |

Non esiste un **unico** componente `<AuthLayout>` (esistono solo i _tipi_ `AuthLayoutProps` / `AuthLayoutVariant`), e non esiste alcun `<CoreLayout>`: la shell minima si compone con `LayoutSection` + `HeaderSection`, oppure si ricorre a `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un singolo `DashboardLayout` per l'applicazione e inserisci `PanelLayout` al suo interno per i contenuti del corpus, la navigazione tra i documenti, gli indici a grafo o gli strumenti di amministrazione. Ogni pannello può comprimersi in modo indipendente. L'editor principale rimane montato quando un pannello si comprime o si apre il relativo drawer mobile. Renderizza il pannello come funzione per offrire una navigazione compatta mantenendo lo stesso componente e il suo stato. Un normale nodo React rimane montato ma nascosto quando è compresso. I drawer mobile mantengono il proprio contenuto tra un'apertura e l'altra.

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

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer mobile dopo che l'host cambia selezione; le applicazioni basate su rotte possono passare `useLocation().key`. Non reimposta la preferenza desktop. Usa valori `persistKey` distinti per la sidebar dell'applicazione e per ciascun tipo di pannello annidato. Il breakpoint desktop predefinito è `md`, la larghezza espansa è 264 px e l'offset sticky è 88 px. La barra compatta è larga 64 px. La sua altezza è identica in entrambe le modalità: per impostazione predefinita `calc(100dvh - (offset + 24px))`. Sovrascrivi `height` per superfici incorporate come un grafo, e secondo necessità `collapsedWidth`, `layoutQuery`, `width`, `offset` e `sx`. `DocSidebar` supporta `compact`, etichette complete per tooltip e accessibilità, identità della destinazione attiva e valori opzionali `shortLabel` per gli elementi. Nascondi i controlli di ricerca ausiliari invece di smontarli quando è importante preservare lo stato dell'input. La dashboard e i pannelli annidati condividono `SidebarToggle` e il componente `Scrollbar` tematizzato; lo stile delle scrollbar si applica anche alle regioni con overflow annidate tramite la baseline CSS di Prism. Con un puntatore di precisione, gli indicatori di scorrimento si rivelano al passaggio del mouse o al focus da tastiera all'interno della regione senza alterare il layout. L'input touch mantiene visibili i controlli nativi; la modalità forced-colors mantiene colori e dimensioni nativi.

Utilizza controlli MUI nativi e lo store condiviso delle impostazioni di Prism, incluso il fallback in caso di errore dello storage. Il corpo del pannello potrebbe rimontarsi quando si supera il breakpoint mobile; sposta le bozze persistenti e lo stato di ricerca nella feature proprietaria.

`DashboardLayout.labels` localizza l'apertura/chiusura della navigazione, la compressione/espansione, il landmark principale e il collegamento per saltare al contenuto. `slotProps.main.id` e `className` si integrano con la gestione del focus e della navigazione a frammenti dell'applicazione. Il relativo drawer mobile si chiude alla navigazione effettiva del router; le destinazioni compresse mantengono nomi accessibili e valori `aria-current`. Un sito web pubblico e un workspace dovrebbero renderizzare shell separate, invece di inserire l'intera applicazione all'interno di un contenitore marketing delimitato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione e operatori. Avvolge i propri figli in un [`LayoutProvider`](#layoutprovider) e renderizza un header più una sidenav, una topnav o entrambe — in base a `initialConfig.navigationMenuType` (`'sidenav'` per impostazione predefinita).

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

### Workspace delimitati {#bounded-workspaces}

Per terminali, editor e console infrastrutturali, imposta `contentMode="workspace"`. La shell utilizza `100dvh`, mantiene header e footer entro l'altezza disponibile e assegna alla regione principale `minHeight: 0` e overflow nascosto. I figli dovrebbero usare dimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento al pannello che lo gestisce. Per far scorrere pagine ordinarie all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` mantiene il normale scorrimento di pagina per le altre applicazioni.

### Prop {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso documento, oppure una shell delimitata dal viewport in cui i pannelli gestiscono il proprio scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'header per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav (e nello slot sinistro dell'header mobile) |
| `compactLogo` | `ReactNode` | — | Logo compatto mostrato nelle barre di navigazione compresse / mini |
| `labels` | `Partial<DashboardLabels>` | — | Etichette accessibili localizzate per i controlli di navigazione della shell |
| `footer` | `ReactNode` | — | Renderizzato in fondo alla colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del piè di pagina fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint a partire dal quale viene mostrata la sidenav desktop e vengono nascosti il drawer mobile e il pulsante menu |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di navigazione, variante sidenav, colore nav, …) |
| `persistKey` | `string` | — | Se impostato, lo stato di compressione della sidenav viene salvato in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` inoltra a `HeaderSection`; `main` accetta `{ id, className, sx, disablePadding, maxWidth }` |

Non **esiste** alcuna prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. L'header si compone tramite `headerSlots`; il logo passa per `logo`; la navigazione usa `navData`; e la visibilità delle voci di navigazione viene espressa per singolo elemento con `allowedRoles` / `allowedPermissions` (vedi [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante menu mobile è automatico"}
Quando una sidenav è attiva, `DashboardLayout` inserisce un `<IconButton>` hamburger nello slot `leftArea` dell'header al di sotto di `layoutQuery` (per aprire/chiudere il drawer mobile). Non devi aggiungerne uno manualmente: tutto ciò che passi in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è un elenco di **sezioni**, ciascuna con una sottointestazione opzionale e una lista di voci:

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

La sidebar e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. A partire da Prism 0.4.15, un collegamento interno può includere un filtro o un frammento e contrassegnare comunque come attiva la propria sezione. Ad esempio, un collegamento a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- La **corrispondenza esatta** confronta i segmenti del percorso dopo aver rimosso query, frammento e barra finale.
- **`deepMatch`** corrisponde per impostazione predefinita anche ai percorsi figli. Usa `deepMatch: false` nella panoramica di un workspace in modo che l'apertura di una sottosezione sposti lì l'evidenziazione.
- **`selectionPrefix`** aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. La barra finale distingue questo prefisso da `/calendar`.

Le voci con `children` vengono renderizzate come gruppi espandibili in linea; un elemento genitore rimane evidenziato quando uno dei suoi discendenti è attivo.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona `'sidenav'` (predefinito), `'topnav'` o `'combo'` (entrambi). Sidenav e combo renderizzano `Sidenav` + `MobileSidenav`; topnav e combo renderizzano la barra `Topnav`.
- **Varianti della sidenav** — `initialConfig.sidenavVariant` può essere `'default'`, `'mini'` o `'stacked'`; le larghezze derivano da `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Comportamento responsive** — a partire da `layoutQuery` viene mostrata la `Sidenav` desktop e il contenuto principale è spostato della larghezza del drawer; al di sotto, la sidebar diventa un drawer `MobileSidenav` attivato dal pulsante menu inserito nell'header. `MobileSidenav` risolve i breakpoint tramite `useTheme()` (funzionando sia con un tema personalizzato sia con il tema MUI predefinito) e chiude immediatamente qualsiasi drawer aperto (`transitionDuration: 0`, rilasciando il focus trap modale e il blocco dello scorrimento del body) quando il viewport si allarga fino a `layoutQuery` o cambia la rotta.
- **Persistenza della compressione** — l'attivazione o disattivazione della compressione viene salvata nello store delle impostazioni sotto `persistKey` (e ripristinata al montaggio). Senza `persistKey`, lo stato di compressione esiste solo in memoria.
- **Accessibilità** — renderizza un `SkipLink` verso `#main-content`, un landmark `role="main"` ed etichette ARIA per l'header e la navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con padding per il contenuto renderizzato all'interno del `<main>` della dashboard (utile quando non passi `slotProps.main`):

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

La densità è un'impostazione nello store delle impostazioni di Prism, non una prop del layout — leggila e scrivila con `useSettingsStore`:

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

`ComponentDensity` è `'compact' | 'standard' | 'comfortable'`. Tabelle, liste e moduli rispondono a questa impostazione tramite i token di spaziatura del tema.

## Layout di autenticazione {#auth-layouts}

Sono disponibili tre shell di autenticazione. Condividono un pattern di intestazione con link di assistenza, ma differiscono nel modo in cui il modulo viene incorniciato. Nessuna di esse richiede un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Modulo centrato in una card su un gradiente delicato — l'impostazione predefinita per accesso, registrazione, reimpostazione e verifica.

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

Componente complementare: `AuthCenteredContent` — un wrapper card autonomo (`children`, `maxWidth = 420`, `sx`) per comporre la propria shell centrata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: pannello con illustrazione del brand a sinistra (nascosto sotto `md`), modulo a destra. Include un link di assistenza integrato nell'intestazione.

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

Il pannello con l'illustrazione viene nascosto al di sotto del breakpoint `md`; il modulo occupa quindi l'intera larghezza. I componenti complementari `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent` (`children` / `maxWidth` / `sx`) consentono di assemblare un layout diviso personalizzato.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con solo un'intestazione con link di assistenza — ideale per pagine di errore (404 / 500), pagine di manutenzione o moduli di autenticazione compatti.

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

Con `compact`, il contenuto viene centrato in una colonna da `448px`; in caso contrario occupa un `<Container maxWidth={maxWidth}>`. Componente complementare: `SimpleCompactContent` (`children` / `sx`) per il solo wrapper compatto.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monta automaticamente un `LayoutProvider`. Usalo direttamente solo quando costruisci una shell personalizzata in stile dashboard a partire dalle primitive e hai bisogno di accedere alla configurazione del layout e allo stato della navigazione.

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

`LayoutConfig` contiene: `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` e `compactLayout`.

### Hook {#hooks}

| Hook | Valore restituito |
| ---- | ----------------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Solleva un'eccezione al di fuori di un `LayoutProvider`. |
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

## Primitive core (shell personalizzate) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Quando nessuna delle shell predefinite è adatta, componi la tua a partire dalle primitive core. Non esiste un `<CoreLayout>` — `LayoutSection` è il contenitore radice, `HeaderSection` è l'intestazione basata su slot e `MainSection` è un elemento `<main>` con spaziatura interna.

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
| `sidebarSection` | `ReactNode` | Renderizza una riga flex sidebar+main quando presente |
| `footerSection` | `ReactNode` | Renderizzato in basso nella colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (colonna flex `<main>` con spaziatura interna).

### `HeaderSection` {#headersection}

Una `AppBar` sticky basata su slot con effetto di sfocatura ed elevazione allo scorrimento. Utilizzata internamente dai layout dashboard e dai layout di autenticazione split/simple; utilizzabile anche in autonomia.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per slot + `container` | — | Applica stili a ciascuno slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disattiva il livello di sfondo con sfocatura allo scorrimento |
| `disableElevation` | `boolean` | `false` | Disattiva l'ombra allo scorrimento |
| `containerized` | `boolean` | `false` | Racchiude la toolbar in un `Container` a larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente complementare `HeaderToolbar` (`children` / `sx`) rappresenta la semplice toolbar senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a discesa dell'account attivato dall'avatar, progettato per la `rightArea` dell'intestazione.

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
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Ogni `UserMenuItem` ha la struttura `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinazione di più layout in una stessa app {#mixing-layouts-in-one-app}

I layout sono semplicemente wrapper per gli elementi delle rotte — react-router 7 gestisce il resto:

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

(`ConsoleShell` è il wrapper `DashboardLayout` mostrato all'inizio di questa pagina; renderizza `<Outlet />` per le rotte figlie corrispondenti.)

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — componenti composti spesso utilizzati all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti usati nei layout personalizzati
- [Tema](./theme.md) — token di densità e spaziatura
