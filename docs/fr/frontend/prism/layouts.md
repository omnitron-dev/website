---
sidebar_position: 4
id: "fr/frontend/prism/layouts"
slug: "/fr/docs/frontend/prism/layouts"
title: "Mises en page"
description: "DashboardLayout, les trois mises en page d'authentification et les primitives de mise en page principales."
locale: "fr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "e72c28bc12391b0b"
---

# Mises en page {#layouts}

Les mises en page sont des composants d'enveloppe de page (*page-shell*) : elles gèrent l'habillage de l'interface (barre latérale, en-tête, pied de page) et intègrent le contenu de votre route (généralement un `<Outlet />` de `react-router`).

Tout se trouve sous un **unique** sous-chemin, `@omnitron-dev/prism/layouts`. Il n'existe **aucun** import profond `/layouts/dashboard`, `/layouts/auth` ou `/layouts/core` : le champ `exports` du paquet ne déclare que `./layouts`, donc les imports profonds ne seront pas résolus.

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

| Export | Description |
| ------ | ----------- |
| `DashboardLayout` | Enveloppe d'application complète : navigation latérale / supérieure / combinée + en-tête + contenu |
| `DashboardContent` | Conteneur avec marges internes destiné au `<main>` du tableau de bord |
| `PanelLayout` / `SidebarToggle` | Navigation imbriquée avec état de repli indépendant et contrôle de bord partagé |
| `Sidenav` / `MobileSidenav` | Barre latérale desktop / mobile (rendue par `DashboardLayout`) |
| `AuthCenteredLayout` | Enveloppe d'authentification centrée sur carte (connexion / inscription / réinitialisation) |
| `AuthSplitLayout` | Enveloppe d'authentification en écran partagé (illustration + formulaire) |
| `AuthSimpleLayout` | Enveloppe minimale pour authentification, erreur ou maintenance |
| `LayoutProvider` | Fournisseur de contexte contenant la configuration de mise en page et l'état de navigation |
| `LayoutSection` / `MainSection` | Primitives structurelles pour des enveloppes personnalisées |
| `HeaderSection` / `HeaderToolbar` | En-tête fixe (*sticky*) basé sur des emplacements (*slots*) |
| `UserMenu` | Menu déroulant de compte déclenché par avatar pour le `rightArea` de l'en-tête |

Il n'existe **aucun** composant unique `<AuthLayout>` (seulement un _type_ `AuthLayoutProps` / `AuthLayoutVariant`), et il n'existe **aucun** `<CoreLayout>` : l'enveloppe minimale se compose à partir de `LayoutSection` + `HeaderSection`, ou vous pouvez utiliser `AuthSimpleLayout`.

## Navigation secondaire avec `<PanelLayout>` {#secondary-navigation-with-panellayout}

Utilisez un seul `DashboardLayout` pour l'application et placez `PanelLayout` à l'intérieur pour les contenus de corpus, la navigation documentaire, les index de graphes ou les outils d'administration. Chaque panneau peut se replier indépendamment. L'éditeur principal reste monté lorsqu'un panneau se replie ou que son tiroir mobile s'ouvre. Passez le panneau sous forme de fonction de rendu pour proposer une navigation compacte tout en conservant le même composant et son état. Un nœud React classique reste monté mais masqué lorsqu'il est replié. Les tiroirs mobiles conservent leur contenu entre deux ouvertures.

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

`PanelLayout` ne nécessite pas de routeur. `navigationKey` ferme le tiroir mobile après un changement de sélection par l'hôte ; les applications basées sur un routeur peuvent passer `useLocation().key`. Cela ne réinitialise pas la préférence desktop. Utilisez des valeurs `persistKey` distinctes pour la barre latérale de l'application et pour chaque type de panneau imbriqué. Le point de rupture desktop par défaut est `md`, la largeur déployée est de 264 px et le décalage *sticky* est de 88 px. Le rail compact mesure 64 px de large. Sa hauteur est identique dans les deux modes : par défaut `calc(100dvh - (offset + 24px))`. Surchargez `height` pour les surfaces intégrées comme un graphe, ainsi que `collapsedWidth`, `layoutQuery`, `width`, `offset` et `sx` selon vos besoins. `DocSidebar` prend en charge `compact`, des infobulles et libellés d'accessibilité complets, l'identité de la destination active et des valeurs `shortLabel` optionnelles par élément. Masquez les contrôles de recherche auxiliaires au lieu de les démonter lorsque la conservation de l'état de saisie importe. Le tableau de bord et les panneaux imbriqués partagent `SidebarToggle` et le `Scrollbar` thématisé ; le style des barres de défilement s'applique également aux zones de débordement imbriquées via la base CSS de Prism. Avec un pointeur fin, les curseurs de défilement apparaissent au survol ou à la prise de focus clavier à l'intérieur de la zone, sans modifier la mise en page. Les entrées tactiles gardent les contrôles natifs visibles ; le mode couleurs forcées conserve les couleurs et dimensions natives.

Il s'appuie sur les contrôles MUI natifs et le store de paramètres partagé de Prism, y compris son mécanisme de repli en cas d'échec de stockage. Le corps du panneau peut être remonté lors du franchissement du point de rupture mobile ; remontez les brouillons durables et l'état de recherche dans la fonctionnalité propriétaire.

`DashboardLayout.labels` localise l'ouverture et la fermeture de la navigation, le repli et le déploiement, le repère principal et le lien d'évitement. `slotProps.main.id` et `className` s'intègrent à la gestion du focus et à la navigation par fragment de l'application. Son tiroir mobile se ferme lors d'une véritable navigation du routeur ; les destinations repliées conservent leurs noms accessibles et leurs valeurs `aria-current`. Un site web public et un espace de travail doivent rendre des enveloppes distinctes, plutôt que de placer toute l'application dans un conteneur marketing borné.

## `<DashboardLayout>` {#dashboardlayout}

Enveloppe de console d'administration ou d'opérateur. Elle enveloppe ses enfants dans un [`LayoutProvider`](#layoutprovider) et rend un en-tête ainsi qu'une navigation latérale (`sidenav`), une navigation supérieure (`topnav`) ou les deux — piloté par `initialConfig.navigationMenuType` (`'sidenav'` par défaut).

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

### Espaces de travail bornés {#bounded-workspaces}

Pour les terminaux, éditeurs et consoles d'infrastructure, définissez `contentMode="workspace"`. L'enveloppe utilise `100dvh`, maintient son en-tête et son pied de page dans la hauteur disponible et attribue à la zone principale `minHeight: 0` et un débordement masqué. Les enfants doivent utiliser un dimensionnement flex avec `minHeight: 0` et `minWidth: 0` ; placez le défilement sur le panneau qui en a la charge. Pour faire défiler des pages ordinaires dans la même enveloppe, utilisez `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Le mode `document` par défaut conserve le défilement normal de la page pour les autres applications.

### Propriétés {#props}

| Propriété | Type | Par défaut | Notes |
| --------- | ---- | ---------- | ----- |
| `children` | `ReactNode` | — | Contenu de la page (votre `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flux documentaire, ou enveloppe bornée à la fenêtre d'affichage dont les panneaux gèrent le défilement |
| `navData` | `LayoutNavData` | — | Arborescence de navigation — `LayoutNavSection[]` (voir ci-dessous) |
| `headerSlots` | `HeaderSlots` | — | Contenu de l'en-tête par emplacement (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo affiché dans la barre latérale (et dans l'emplacement gauche de l'en-tête mobile) |
| `footer` | `ReactNode` | — | Rendu en bas de la colonne principale |
| `sidenavFooter` | `ReactNode` | — | Contenu de pied de page épinglé dans la barre latérale |
| `layoutQuery` | `Breakpoint` | `'lg'` | Point de rupture à partir duquel la barre latérale desktop s'affiche et le tiroir mobile / bouton de menu est masqué |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuration initiale de la mise en page (type de navigation, variante de barre latérale, couleur de navigation, …) |
| `persistKey` | `string` | — | Lorsque défini, l'état replié de la barre latérale est persisté dans `localStorage` sous cette clé. Utilisez une clé unique par mise en page (par ex. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` est transmis à `HeaderSection` ; `main` accepte `{ sx, disablePadding, maxWidth }` |

Il n'existe **aucune** prop `brand` / `navItems` / `topRight` / `topLeft` / `sidebarWidth` / `defaultCollapsed` / `persistCollapse` / `showBreadcrumbs` / `userRoles`. L'en-tête est composé via `headerSlots` ; le logo passe par `logo` ; la navigation utilise `navData` ; et la visibilité des éléments de navigation s'exprime par élément avec `allowedRoles` / `allowedPermissions` (voir [`LayoutNavItem`](#layoutnavitem)).

:::note{title="Le bouton de menu mobile est automatique"}
Lorsqu'une barre latérale est active, `DashboardLayout` injecte un `<IconButton>` hamburger dans `leftArea` de l'en-tête sous `layoutQuery` (il ouvre/ferme le tiroir mobile). Vous n'avez pas besoin d'en ajouter un vous-même : tout ce que vous passez dans `headerSlots.leftArea` est rendu **après** celui-ci.
:::

### `LayoutNavData` {#layoutnavdata}

La navigation est une liste de **sections**, chacune dotée d'un sous-en-tête optionnel et d'une liste d'éléments :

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

La barre latérale et la navigation supérieure mettent en surbrillance la section correspondant au chemin courant. Depuis Prism 0.4.15, un lien interne peut contenir un filtre ou un fragment tout en marquant sa section comme active. Par exemple, un lien vers `/projects/reports/apps?stack=dev` reste en surbrillance sur `/projects/reports/apps/dev/api`.

- **Exact match** compare les segments de chemin après suppression de la requête, du fragment et du slash final.
- **`deepMatch`** correspond aussi aux chemins enfants par défaut. Utilisez `deepMatch: false` sur une vue d'ensemble d'espace de travail afin que l'ouverture d'une section enfant déplace la surbrillance vers celle-ci.
- **`selectionPrefix`** ajoute un préfixe littéral pour une URL alternative. Une entrée sur `/communities` peut utiliser `selectionPrefix: '/c/'` pour rester active sur `/c/opensource`. Le slash final distingue ce préfixe de `/calendar`.

Les éléments comportant `children` sont rendus comme des groupes dépliables en ligne ; un parent reste en surbrillance lorsqu'un de ses descendants est actif.

### Comportement {#behaviour}

- **Type de navigation** — `initialConfig.navigationMenuType` sélectionne `'sidenav'` (par défaut), `'topnav'` ou `'combo'` (les deux). `sidenav` et `combo` rendent `Sidenav` + `MobileSidenav` ; `topnav` et `combo` rendent la barre `Topnav`.
- **Variantes de barre latérale** — `initialConfig.sidenavVariant` vaut `'default'`, `'mini'` ou `'stacked'` ; les largeurs proviennent de `DRAWER_WIDTHS` (`full: 280`, `mini: 73`, `stackedExpanded: 300`, `stackedCollapsed: 72`).
- **Réactivité** — à partir de `layoutQuery`, la `Sidenav` desktop s'affiche et le contenu principal est décalé de la largeur du tiroir ; en dessous, la barre latérale devient un tiroir `MobileSidenav` basculé par le bouton de menu injecté dans l'en-tête. `MobileSidenav` résout les points de rupture via `useTheme()` (fonctionnant aussi bien avec un thème personnalisé qu'avec le thème MUI par défaut) et ferme immédiatement tout tiroir ouvert (`transitionDuration: 0`, libérant le piège à focus modal et le verrouillage de défilement du corps) lorsque la fenêtre s'élargit jusqu'à `layoutQuery` ou que la route change.
- **Persistance du repli** — le basculement du repli est persisté dans le store de paramètres sous `persistKey` (et restauré au montage). Sans `persistKey`, le repli reste uniquement en mémoire.
- **Accessibilité** — rend un `SkipLink` vers `#main-content`, un repère `role="main"` et des libellés ARIA pour l'en-tête et la navigation.

### `DashboardContent` {#dashboardcontent}

Conteneur optionnel avec marges internes pour le contenu rendu dans le `<main>` du tableau de bord (pratique lorsque vous ne passez pas `slotProps.main`) :

```tsx
import { DashboardContent } from '@omnitron-dev/prism/layouts';

<DashboardContent maxWidth="xl">
  <PageHeader title="Apps" />
  <AppsTable />
</DashboardContent>
```

| Propriété | Type | Par défaut |
| --------- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `disablePadding` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | — |
| `sx` | `SxProps<Theme>` | — |

### Densité de la mise en page {#layout-density}

La densité est un paramètre du store de paramètres de Prism, et non une prop de mise en page — lisez-la et modifiez-la avec `useSettingsStore` :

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

`ComponentDensity` vaut `'compact' | 'standard' | 'comfortable'`. Les tableaux, listes et formulaires s'y adaptent via les jetons d'espacement du thème.

## Mises en page d'authentification {#auth-layouts}

Il existe trois conteneurs d'authentification. Ils partagent un modèle d'en-tête avec lien d'aide, mais diffèrent par la façon dont le formulaire est encadré. Aucun d'eux ne nécessite de `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulaire centré dans une carte sur un dégradé subtil — la mise en page par défaut pour la connexion, l'inscription, la réinitialisation et la vérification.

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

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Composant associé : `AuthCenteredContent` — un conteneur de carte autonome (`children`, `maxWidth = 420`, `sx`) pour composer votre propre interface centrée.

### `<AuthSplitLayout>` {#authsplitlayout}

Écran scindé : volet d'illustration aux couleurs de la marque à gauche (masqué en dessous de `md`), formulaire à droite. Inclut un lien d'aide intégré dans l'en-tête.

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

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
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

Le volet d'illustration est masqué en dessous du point de rupture `md` ; le formulaire occupe alors toute la largeur. Les composants associés `AuthSplitIllustration` (`title` / `subtitle` / `illustration` / `sx`) et `AuthSplitContent` (`children` / `maxWidth` / `sx`) vous permettent d'assembler une disposition scindée personnalisée.

### `<AuthSimpleLayout>` {#authsimplelayout}

Conteneur minimal avec un simple en-tête doté d'un lien d'aide — idéal pour les pages d'erreur (404 / 500), les pages de maintenance ou les formulaires d'authentification compacts.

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

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Avec `compact`, le contenu est centré dans une colonne de `448px` ; sinon, il remplit un `<Container maxWidth={maxWidth}>`. Composant associé : `SimpleCompactContent` (`children` / `sx`) pour le conteneur compact seul.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monte automatiquement un `LayoutProvider` pour vous. Utilisez-le directement uniquement lorsque vous construisez une interface de type tableau de bord personnalisée à partir des primitives et que vous avez besoin d'accéder à la configuration de mise en page et à l'état de navigation.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` contient : `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`), `sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`, `topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`), `drawerOpen`, `drawerWidth` et `compactLayout`.

### Hooks {#hooks}

| Hook | Valeur de retour |
| ---- | ---------------- |
| `useLayoutContext()` | Contexte complet : `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen`, `isNavItemActive`, `isNestedItemActive`. Lève une erreur en dehors d'un `LayoutProvider`. |
| `useLayoutConfig()` | Uniquement l'objet `LayoutConfig` actuel. |
| `useSidenavVisible()` | `true` pour `'sidenav'` / `'combo'`. |
| `useTopnavVisible()` | `true` pour `'topnav'` / `'combo'`. |
| `useNavActive(pathname)` | `{ isItemActive, isNestedActive }` pour un chemin donné (passez `useLocation().pathname` depuis votre routeur). |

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

## Primitives de base (conteneurs personnalisés) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Si aucun des conteneurs prédéfinis ne convient, composez le vôtre à partir des primitives de base. Il n'existe pas de `<CoreLayout>` — `LayoutSection` est le conteneur racine, `HeaderSection` est l'en-tête à emplacements et `MainSection` est une balise `<main>` dotée d'une marge interne.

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

| Prop | Type | Remarques |
| ---- | ---- | --------- |
| `headerSection` | `ReactNode` | Affiché en haut |
| `sidebarSection` | `ReactNode` | Affiche une ligne flex barre latérale + contenu principal lorsqu'elle est présente |
| `footerSection` | `ReactNode` | Affiché en bas de la colonne principale |
| `children` | `ReactNode` | Contenu principal |
| `cssVars` | `Record<string, string \| number>` | Remplace les variables CSS de mise en page |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accepte simplement `children` + `sx` (une colonne flex `<main>` avec marge interne).

### `HeaderSection` {#headersection}

Une `AppBar` fixe (sticky) basée sur des emplacements, avec un effet de flou et d'élévation au défilement. Utilisée en interne par les mises en page de tableau de bord et d'authentification scindée/simple ; utilisable de manière autonome.

| Prop | Type | Par défaut | Remarques |
| ---- | ---- | ---------- | --------- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` par emplacement + `container` | — | Stylise chaque emplacement |
| `disableSticky` | `boolean` | `false` | Utilise `position="static"` |
| `disableOffset` | `boolean` | `false` | Désactive la couche d'arrière-plan floutée au défilement |
| `disableElevation` | `boolean` | `false` | Désactive l'ombre au défilement |
| `containerized` | `boolean` | `false` | Enveloppe la barre d'outils dans un `Container` à largeur maximale |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Largeur du conteneur lorsque `containerized` est activé |
| `sx` | `SxProps<Theme>` | — | — |

Le composant associé `HeaderToolbar` (`children` / `sx`) correspond à la barre d'outils nue sans le conteneur `AppBar`.

### `UserMenu` {#usermenu}

Menu déroulant de compte déclenché par l'avatar, conçu pour l'emplacement `rightArea` de l'en-tête.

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

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
| `user` | `UserMenuUser` (`{ name; email?; avatarUrl?; role? }`) | — (requis) |
| `menuItems` | `UserMenuItem[]` | — |
| `header` / `footer` | `ReactNode` | — |
| `avatarSize` | `'small' \| 'medium' \| 'large'` | `'medium'` |
| `showEmail` | `boolean` | — |
| `showRole` | `boolean` | — |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Chaque `UserMenuItem` suit la structure `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combiner plusieurs mises en page dans une application {#mixing-layouts-in-one-app}

Les mises en page sont de simples conteneurs d'éléments de route — react-router 7 gère le reste :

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

(`ConsoleShell` est le conteneur `DashboardLayout` présenté en haut de cette page ; il effectue le rendu de `<Outlet />` pour les routes enfants correspondantes.)

## Voir aussi {#see-also}

- [Blocs](./blocks.md) — composites souvent intégrés dans les mises en page
- [Catalogue des composants](./components.md) — composants utilisés dans les mises en page personnalisées
- [Thème](./theme.md) — jetons de densité et d'espacement
