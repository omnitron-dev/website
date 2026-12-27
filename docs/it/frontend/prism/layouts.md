---
sidebar_position: 4
id: "it/frontend/prism/layouts"
slug: "/it/docs/frontend/prism/layouts"
title: "Layout"
description: "DashboardLayout + i tre layout di autenticazione + le primitive di layout di base."
locale: "it"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Layout {#layouts}

I layout sono componenti shell di pagina: gestiscono la struttura esterna (barra laterale, intestazione, piè di pagina) e ospitano il contenuto della rotta (tipicamente un `<Outlet />` di react-router).

Tutto si trova sotto un **unico** subpath, `@omnitron-dev/prism/layouts`.
**Non** esistono import diretti `/layouts/dashboard`, `/layouts/auth` o `/layouts/core`: la mappa `exports` del pacchetto dichiara solo `./layouts`, quindi gli import in profondità non verranno risolti.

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
| `DashboardContent` | Wrapper con padding per il contenuto da usare dentro `<main>` della dashboard |
| `PanelLayout` / `SidebarToggle` | Navigazione annidata con stato di compressione indipendente e un controllo condiviso sul bordo |
| `Sidenav` / `MobileSidenav` | Barra laterale desktop / mobile (renderizzata da `DashboardLayout`) |
| `AuthCenteredLayout` | Shell di autenticazione centrata con card (accesso / registrazione / reimpostazione) |
| `AuthSplitLayout` | Shell di autenticazione a schermo diviso (illustrazione + form) |
| `AuthSimpleLayout` | Shell minimale per autenticazione, errori o manutenzione |
| `LayoutProvider` | Context provider che mantiene configurazione del layout e stato di navigazione |
| `LayoutSection` / `MainSection` | Primitive strutturali per shell personalizzate |
| `HeaderSection` / `HeaderToolbar` | Intestazione sticky basata su slot |
| `UserMenu` | Menu a discesa dell'account attivato dall'avatar per `rightArea` dell'intestazione |

**Non** esiste un singolo componente `<AuthLayout>` (solo un _tipo_ `AuthLayoutProps` / `AuthLayoutVariant`) e **non** esiste alcun `<CoreLayout>`: la shell minimale si compone con `LayoutSection` + `HeaderSection`, oppure si utilizza `AuthSimpleLayout`.

## Navigazione secondaria con `<PanelLayout>` {#secondary-navigation-with-panellayout}

Usa un unico `DashboardLayout` per l'applicazione e inserisci `PanelLayout` al suo interno per i contenuti del corpus, la navigazione dei documenti, gli indici a grafo o gli strumenti di amministrazione.
Ogni pannello può essere compresso in modo indipendente. L'editor principale resta montato quando un pannello viene compresso o quando si apre il relativo drawer mobile. Renderizza il pannello come funzione per fornire una navigazione compatta mantenendo lo stesso componente e il suo stato.
Un normale nodo React resta montato ma nascosto quando viene compresso. I drawer mobile mantengono il proprio corpo tra un'apertura e l'altra.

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

`PanelLayout` non richiede un router. `navigationKey` chiude il drawer mobile dopo che l'host cambia selezione; le applicazioni basate su router possono passare `useLocation().key`. Non reimposta la preferenza desktop. Usa valori distinti di `persistKey` per la barra laterale dell'applicazione e per ciascun tipo di pannello annidato.
Il breakpoint desktop predefinito è `md`, la larghezza espansa è 264 px e l'offset sticky è 88 px. La barra compatta (rail) è larga 64 px. La sua altezza è identica in entrambe le modalità: per impostazione predefinita `calc(100dvh - (offset + 24px))`. Sovrascrivi `height` per superfici incorporate come un grafo, e `collapsedWidth`, `layoutQuery`, `width`, `offset` e `sx` secondo necessità. `DocSidebar` supporta `compact`, tooltip ed etichette di accessibilità complete, identità della destinazione attiva e valori opzionali `shortLabel` per gli elementi.
Nascondi i controlli di ricerca ausiliari anziché smontarli quando è importante conservare lo stato dell'input. La dashboard e i pannelli annidati condividono `SidebarToggle` e lo `Scrollbar` tematizzato; lo stile della barra di scorrimento si applica anche alle regioni con overflow annidate tramite la baseline CSS di Prism. Con puntatore di precisione, gli indicatori di scorrimento si mostrano al passaggio del mouse o al focus da tastiera all'interno della regione senza alterare il layout. L'input touch mantiene visibili i controlli nativi; la modalità forced-colors mantiene colori e dimensioni nativi.

Utilizza controlli nativi MUI e lo store delle impostazioni condiviso di Prism, incluso il relativo fallback in caso di errore dello storage. Il corpo del pannello può essere rimontato quando si attraversa il breakpoint mobile; sposta le bozze persistenti e lo stato di ricerca nella funzionalità proprietaria.

`DashboardLayout.labels` localizza apertura/chiusura della navigazione, compressione/espansione, landmark principale e skip link. `slotProps.main.id` e `className` si integrano con la gestione del focus e la navigazione per frammenti dell'applicazione. Il suo drawer mobile si chiude al verificarsi di una navigazione effettiva del router; le destinazioni compresse mantengono nomi accessibili e valori `aria-current`. Un sito web pubblico e un workspace dovrebbero renderizzare shell separate, invece di inserire l'intera applicazione all'interno di un contenitore marketing delimitato.

## `<DashboardLayout>` {#dashboardlayout}

Shell per console di amministrazione / operatore. Avvolge i suoi figli in un [`LayoutProvider`](#layoutprovider) e renderizza un'intestazione insieme a una sidenav, una topnav o entrambe — in base a `initialConfig.navigationMenuType` (`'sidenav'` per impostazione predefinita).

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

Per terminali, editor e console di infrastruttura, imposta `contentMode="workspace"`. La shell usa `100dvh`, mantiene intestazione e piè di pagina entro l'altezza disponibile e assegna alla regione principale `minHeight: 0` e overflow nascosto. I figli devono usare il dimensionamento flex con `minHeight: 0` e `minWidth: 0`; applica lo scorrimento sul pannello che lo possiede. Per far scorrere pagine normali all'interno della stessa shell, usa `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. La modalità predefinita `document` mantiene il normale scorrimento di pagina per le altre applicazioni.

### Prop {#props}

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `children` | `ReactNode` | — | Contenuto della pagina (il tuo `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flusso documento, oppure una shell delimitata dal viewport i cui pannelli gestiscono il proprio scorrimento |
| `navData` | `LayoutNavData` | — | Albero di navigazione — `LayoutNavSection[]` (vedi sotto) |
| `headerSlots` | `HeaderSlots` | — | Contenuto dell'intestazione per slot (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo mostrato nella sidenav (e come slot sinistro dell'intestazione mobile) |
| `footer` | `ReactNode` | — | Renderizzato in fondo alla colonna principale |
| `sidenavFooter` | `ReactNode` | — | Contenuto del piè di pagina fissato all'interno della sidenav |
| `layoutQuery` | `Breakpoint` | `'lg'` | Breakpoint da cui in su viene mostrata la sidenav desktop e nascosto il drawer mobile / pulsante menu |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configurazione iniziale del layout (tipo di nav, variante sidenav, colore nav, …) |
| `persistKey` | `string` | — | Quando impostato, lo stato compresso della sidenav persiste in `localStorage` sotto questa chiave. Usa una chiave univoca per ogni layout (es. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` inoltra a `HeaderSection`; `main` accetta `{ sx, disablePadding, maxWidth }` |

**Non** esistono prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. L'intestazione si compone tramite `headerSlots`; il logo passa attraverso `logo`; la navigazione usa `navData`; e la visibilità degli elementi di navigazione si esprime per singolo elemento con `allowedRoles` / `allowedPermissions` (vedi [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Il pulsante del menu mobile è automatico"}
Quando è attiva una sidenav, `DashboardLayout` inserisce automaticamente un `<IconButton>` hamburger nella `leftArea` dell'intestazione al di sotto di `layoutQuery` (che attiva/disattiva il drawer mobile). Non devi aggiungerne uno tu — tutto ciò che passi in `headerSlots.leftArea` viene renderizzato **dopo** di esso.
:::

### `LayoutNavData` {#layoutnavdata}

La navigazione è una lista di **sezioni**, ciascuna con un sottotitolo opzionale (`subheader`) e una lista di elementi:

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

La barra laterale e la navigazione superiore evidenziano la sezione corrispondente al pathname corrente. Da Prism 0.4.15, un link interno può contenere un filtro o un frammento e continuare comunque a contrassegnare la propria sezione come attiva. Ad esempio, un link a `/projects/reports/apps?stack=dev` rimane evidenziato su `/projects/reports/apps/dev/api`.

- **Corrispondenza esatta** confronta i segmenti del percorso dopo aver rimosso query, frammento e barra finale.
- **`deepMatch`** corrisponde anche ai percorsi figli per impostazione predefinita. Usa `deepMatch: false` nella panoramica di un workspace in modo che l'apertura di una sezione figlia sposti lì l'evidenziazione.
- **`selectionPrefix`** aggiunge un prefisso letterale per un URL alternativo. Una voce su `/communities` può usare `selectionPrefix: '/c/'` per rimanere attiva su `/c/opensource`. La barra finale distingue questo prefisso da `/calendar`.

Gli elementi con `children` vengono renderizzati come gruppi espandibili in linea; un elemento genitore rimane evidenziato quando uno dei suoi discendenti è attivo.

### Comportamento {#behaviour}

- **Tipo di navigazione** — `initialConfig.navigationMenuType` seleziona `'sidenav'` (predefinito), `'topnav'` o `'combo'` (entrambi). Sidenav e combo renderizzano `Sidenav` + `MobileSidenav`; topnav e combo renderizzano la barra `Topnav`.
- **Varianti della sidenav** — `initialConfig.sidenavVariant` può essere `'default'`, `'mini'` o `'stacked'`; le larghezze provengono da `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Responsività** — a partire da `layoutQuery` in su viene mostrata la `Sidenav` desktop e il contenuto principale è spostato della larghezza del drawer; al di sotto, la barra laterale diventa un drawer `MobileSidenav` attivato dal pulsante menu inserito nell'intestazione. `MobileSidenav` risolve i breakpoint tramite `useTheme()` (funzionando sia con un tema personalizzato sia con il tema MUI predefinito) e chiude immediatamente qualsiasi drawer aperto (`transitionDuration: 0`, rilasciando il blocco del focus modale e il blocco dello scorrimento del body) quando il viewport si allarga fino a `layoutQuery` o quando cambia la rotta.
- **Persistenza della compressione** — l'attivazione/disattivazione della compressione persiste nello store delle impostazioni sotto `persistKey` (e viene ripristinata al montaggio). Senza `persistKey`, la compressione rimane solo in memoria.
- **Accessibilità** — renderizza uno `SkipLink` verso `#main-content`, un landmark `role="main"` ed etichette ARIA per intestazione e navigazione.

### `DashboardContent` {#dashboardcontent}

Wrapper opzionale con padding per il contenuto renderizzato dentro `<main>` della dashboard (comodo quando non passi `slotProps.main`):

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

La densità è un'impostazione nello store delle impostazioni di Prism, non una prop di layout — leggila e scrivila con `useSettingsStore`:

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

`ComponentDensity` è `'compact' | 'standard' | 'comfortable'`. Tabelle, liste e form rispondono ad essa tramite i token di spaziatura del tema.

## Layout di autenticazione {#auth-layouts}

Esistono tre shell di autenticazione. Condividono un pattern di header con link di aiuto, ma differiscono nel modo in cui il modulo viene incorniciato. Nessuna di queste richiede un `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Modulo centrato in una card su un gradiente leggero — il layout predefinito per accesso, registrazione, reimpostazione e verifica.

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

Componente associato: `AuthCenteredContent` — un wrapper card autonomo (`children`, `maxWidth = 420`, `sx`) per comporre la propria shell centrata.

### `<AuthSplitLayout>` {#authsplitlayout}

Schermo diviso: pannello con illustrazione del brand a sinistra (nascosto sotto `md`), modulo a destra. Include un link di aiuto integrato nell'header.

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

Il pannello dell'illustrazione è nascosto sotto il breakpoint `md`; il modulo occupa quindi l'intera larghezza. I componenti associati `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) e `AuthSplitContent` (`children` / `maxWidth` / `sx`) consentono di assemblare un layout diviso personalizzato.

### `<AuthSimpleLayout>` {#authsimplelayout}

Shell minimale con il solo header con link di aiuto — per pagine di errore (404 / 500), pagine di manutenzione o moduli di autenticazione compatti.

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

`DashboardLayout` monta automaticamente un `LayoutProvider`. Usalo direttamente solo quando costruisci una shell in stile dashboard personalizzata a partire dalle primitive e hai bisogno di accedere alla configurazione del layout e allo stato di navigazione.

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

| Hook | Restituisce |
| ---- | ----------- |
| `useLayoutContext()` | Contesto completo: `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Genera un'eccezione al di fuori di un `LayoutProvider`. |
| `useLayoutConfig()` | Solo il `LayoutConfig` corrente. |
| `useSidenavVisible()` | `true` per `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` per `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` per un dato pathname (passa `useLocation().pathname` dal tuo router). |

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

Quando nessuna delle shell predefinite è adatta, componi la tua a partire dalle primitive di base. Non esiste un `<CoreLayout>` — `LayoutSection` è il contenitore radice, `HeaderSection` è l'header basato su slot e `MainSection` è un `<main>` con padding.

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
| `footerSection` | `ReactNode` | Renderizzato in fondo alla colonna principale |
| `children` | `ReactNode` | Contenuto principale |
| `cssVars` | `Record<string, string \| number>` | Sovrascrive le variabili CSS del layout |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accetta solo `children` + `sx` (colonna flex `<main>` con padding).

### `HeaderSection` {#headersection}

Una `AppBar` sticky basata su slot con effetto sfocatura/elevazione allo scorrimento. Usata internamente dai layout dashboard e dai layout di autenticazione split/simple; utilizzabile anche in autonomia.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` per singolo slot + `container` | — | Applica stili a ciascuno slot |
| `disableSticky` | `boolean` | `false` | Usa `position="static"` |
| `disableOffset` | `boolean` | `false` | Disabilita il livello di sfondo con sfocatura allo scorrimento |
| `disableElevation` | `boolean` | `false` | Disabilita l'ombra allo scorrimento |
| `containerized` | `boolean` | `false` | Avvolge la toolbar in un `Container` con larghezza massima |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Larghezza del contenitore quando `containerized` è attivo |
| `sx` | `SxProps<Theme>` | — | — |

Il componente associato `HeaderToolbar` (`children` / `sx`) è la sola toolbar senza il wrapper `AppBar`.

### `UserMenu` {#usermenu}

Menu a discesa dell'account attivato dall'avatar, progettato per `rightArea` dell'header.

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

Ogni `UserMenuItem` è `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combinare più layout in un'unica app {#mixing-layouts-in-one-app}

I layout sono semplici wrapper degli elementi di rotta — react-router 7 gestisce il resto:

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

- [Blocchi](./blocks.md) — componenti composti spesso collocati all'interno dei layout
- [Catalogo dei componenti](./components.md) — componenti utilizzati nei layout personalizzati
- [Tema](./theme.md) — token di densità / spaziatura
