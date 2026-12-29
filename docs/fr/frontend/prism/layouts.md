---
sidebar_position: 4
id: "fr/frontend/prism/layouts"
slug: "/fr/docs/frontend/prism/layouts"
title: "Mises en page"
description: "DashboardLayout + les trois mises en page d'authentification + les primitives de mise en page de base."
locale: "fr"
canonicalId: "frontend/prism/layouts"
canonicalSha256: "88c2b81fe0d94375"
---

# Mises en page {#layouts}

Les mises en page sont des composants d'enveloppe de page — elles gèrent le contour applicatif (barre latérale,
en-tête, pied de page) et intègrent le contenu de votre route (généralement un
`<Outlet />` de react-router).

Tout se trouve sous un **unique** sous-chemin, `@omnitron-dev/prism/layouts`.
Il n'y a **aucun** import profond `/layouts/dashboard`, `/layouts/auth` ou
`/layouts/core` — la carte `exports` du paquet déclare uniquement
`./layouts`, donc les imports profonds ne seront pas résolus.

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

| Export | Ce que c'est |
| ------ | ------------ |
| `DashboardLayout` | Enveloppe applicative complète — navigation latérale / supérieure / combinée + en-tête + contenu |
| `DashboardContent` | Conteneur de contenu avec marge intérieure à utiliser à l'intérieur du `<main>` du tableau de bord |
| `PanelLayout` / `SidebarToggle` | Navigation imbriquée avec état de repli indépendant et contrôle de bordure partagé |
| `Sidenav` / `MobileSidenav` | Barre latérale bureau / mobile (rendue par `DashboardLayout`) |
| `AuthCenteredLayout` | Enveloppe d'authentification centrée dans une carte (connexion / inscription / réinitialisation) |
| `AuthSplitLayout` | Enveloppe d'authentification en écran partagé (illustration + formulaire) |
| `AuthSimpleLayout` | Enveloppe minimale d'authentification, d'erreur ou de maintenance |
| `LayoutProvider` | Fournisseur de contexte contenant la configuration de mise en page et l'état de navigation |
| `LayoutSection` / `MainSection` | Primitives structurelles pour des enveloppes personnalisées |
| `HeaderSection` / `HeaderToolbar` | En-tête fixe basé sur des emplacements |
| `UserMenu` | Menu déroulant de compte déclenché par un avatar pour le `rightArea` de l'en-tête |
| `LayoutGlobalStyles` | Utilitaire global de variables CSS de mise en page (`DRAWER_WIDTHS`, `HEADER_HEIGHTS`, `LAYOUT_CSS_VARS`, `DEFAULT_LAYOUT_CSS_VARS`, `defaultLayoutConfig`, `LayoutContext`, `getBaseLayoutCssVars`, `getNavColorCssVars`, `mergeLayoutCssVars`) |

(`Topnav` est un composant interne rendu par `DashboardLayout` pour les modes `'topnav'`
et `'combo'` et n'est pas exporté depuis `@omnitron-dev/prism/layouts`.)

Il n'existe **aucun** composant `<AuthLayout>` unique (uniquement un _type_
`AuthLayoutProps` / `AuthLayoutVariant`), et il n'y a **pas** de
`<CoreLayout>` — l'enveloppe minimale est composée à partir de `LayoutSection` +
`HeaderSection`, ou vous pouvez utiliser `AuthSimpleLayout`.

## Navigation secondaire avec `<PanelLayout>` {#secondary-navigation-with-panellayout}

Utilisez un seul `DashboardLayout` applicatif et placez `PanelLayout` à l'intérieur pour
les contenus de corpus, la navigation documentaire, les index de graphes ou les outils d'administration.
Chaque panneau peut se replier indépendamment. L'éditeur principal reste monté lorsqu'un
panneau se replie ou que son tiroir mobile s'ouvre. Rendez le panneau sous forme de fonction pour
fournir une navigation compacte tout en conservant le même composant et son état.
Un simple nœud React reste monté mais masqué lorsqu'il est replié. Les tiroirs mobiles
conservent leur corps entre les ouvertures.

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

`PanelLayout` ne nécessite pas de routeur. `navigationKey` ferme le tiroir mobile
après que l'hôte a modifié la sélection ; les applications basées sur des routes peuvent passer
`useLocation().key`. Cela ne réinitialise pas la préférence bureau. Utilisez des valeurs
`persistKey` distinctes pour la barre latérale de l'application et chaque type de panneau imbriqué.

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ---------- | ----- |
| `panel` | `ReactNode \| ({ collapsed }) => ReactNode` | — (requis) | Contenu de la navigation secondaire |
| `title` | `string` | — (requis) | Titre de l'en-tête du panneau et du tiroir mobile |
| `labels` | `{ expand: string; collapse: string; close: string }` | — (requis) | Libellés accessibles des contrôles |
| `children` | `ReactNode` | — (requis) | Contenu principal de l'espace de travail |
| `defaultCollapsed` | `boolean` | `false` | État replié initial sur ordinateur |
| `persistKey` | `string` | — | Clé optionnelle de persistance dans le store de paramètres |
| `navigationKey` | `string \| number` | — | Ferme le tiroir mobile lorsqu'elle change |
| `width` / `collapsedWidth` | `number` | `264` / `64` | Largeurs étendue et du rail compact (px) |
| `height` | `string \| number` | `calc(100dvh - (offset + 24px))` | Surcharge pour les surfaces intégrées telles qu'un graphe |
| `layoutQuery` | `Breakpoint` | `'md'` | Point de rupture bureau entre rail persistant et tiroir mobile |
| `offset` | `number` | `88` | Décalage supérieur fixe (px) |
| `sx` | `SxProps<Theme>` | — | Styles pour le conteneur externe |

`DocSidebar` prend en charge `compact`, des infobulles et libellés d'accessibilité complets,
l'identité de la destination active ainsi que des valeurs `shortLabel` optionnelles par élément.
Masquez les contrôles de recherche auxiliaires au lieu de les démonter lorsque la conservation de leur
état de saisie est importante. Le tableau de bord et les panneaux imbriqués partagent `SidebarToggle`
(`collapsed`, `labels: { expand, collapse }`) et
le composant thématisé `Scrollbar` ; le style des barres de défilement s'applique également aux zones
de débordement imbriquées via la ligne de base CSS de Prism. Sur un pointeur précis, les curseurs apparaissent
au survol ou lors du focus clavier à l'intérieur de la zone sans modifier la mise en page. Les entrées tactiles
conservent les contrôles natifs visibles ; le mode à contraste forcé conserve les couleurs et dimensions natives.

Il utilise les contrôles natifs MUI et le store de paramètres partagé de Prism, y compris son
mécanisme de repli en cas d'échec de stockage. Le corps du panneau peut être remonté lors du passage
du point de rupture mobile ; remontez les brouillons durables et l'état de recherche dans la fonctionnalité propriétaire.

`DashboardLayout.labels` localise l'ouverture/la fermeture de la navigation, le repli/dépli,
le repère principal et le lien d'évitement. `slotProps.main.id` et `className` s'intègrent à
la navigation par focus et par fragment de l'application. Son tiroir mobile se ferme lors d'une
véritable navigation du routeur ; les destinations repliées conservent leurs noms accessibles et
leurs valeurs `aria-current`. Un site web public et un espace de travail doivent rendre des enveloppes
distinctes, plutôt que de placer l'application complète dans un conteneur marketing borné.

## `<DashboardLayout>` {#dashboardlayout}

Conteneur principal de console d'administration ou d'opérateur. Il enveloppe ses enfants dans un
[`LayoutProvider`](#layoutprovider) et affiche un en-tête ainsi qu'une
barre de navigation latérale (`sidenav`), supérieure (`topnav`), ou les deux — selon `initialConfig.navigationMenuType`
(`'sidenav'` par défaut).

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

### Espaces de travail délimités {#bounded-workspaces}

Pour les terminaux, les éditeurs et les consoles d'infrastructure, définissez `contentMode="workspace"`. Le conteneur utilise `100dvh`, maintient son en-tête et son pied de page dans la hauteur disponible et attribue à la zone principale `minHeight: 0` avec un débordement masqué (`overflow: hidden`). Les enfants doivent utiliser un dimensionnement flex avec `minHeight: 0` et `minWidth: 0` ; placez le défilement sur le panneau qui en est responsable. Pour faire défiler des pages ordinaires dans le même conteneur, utilisez `slotProps={{ main: { sx: { overflowY: 'auto' } } }}`. Le mode `document` par défaut conserve le défilement normal de la page pour les autres applications.

### Propriétés {#props}

| Propriété | Type | Par défaut | Notes |
| --------- | ---- | ---------- | ----- |
| `children` | `ReactNode` | — | Contenu de la page (votre `<Outlet />`) |
| `contentMode` | `'document' \| 'workspace'` | `'document'` | Flux de document ou conteneur borné à la fenêtre dont les panneaux gèrent le défilement |
| `navData` | `LayoutNavData` | — | Arborescence de navigation — `LayoutNavSection[]` (voir ci-dessous) |
| `headerSlots` | `HeaderSlots` | — | Contenu de l'en-tête par emplacement (`leftArea` / `centerArea` / `rightArea` / `topArea` / `bottomArea`) |
| `logo` | `ReactNode` | — | Logo affiché dans la barre latérale bureau et dans l'en-tête du tiroir mobile (passez `headerSlots.leftArea` pour afficher un logo dans la barre d'en-tête supérieure) |
| `compactLogo` | `ReactNode` | — | Logo compact affiché dans les rails de navigation réduits / mini |
| `labels` | `Partial<DashboardLabels>` | — | Libellés d'accessibilité localisés pour les contrôles de navigation du conteneur |
| `footer` | `ReactNode` | — | Affiché en bas de la colonne principale |
| `sidenavFooter` | `ReactNode` | — | Contenu de pied de page épinglé à l'intérieur de la barre latérale |
| `layoutQuery` | `Breakpoint` | `'lg'` | Point de rupture à partir duquel la barre latérale bureau s'affiche et le tiroir/bouton de menu mobile est masqué |
| `initialConfig` | `Partial<LayoutConfig>` | — | Configuration initiale de la mise en page (type de navigation, variante de barre latérale, couleur de navigation, …) |
| `persistKey` | `string` | — | Lorsqu'elle est définie, l'état réduit de la barre latérale est enregistré dans `localStorage` sous cette clé. Utilisez une clé unique par mise en page (par ex. `'main'`, `'admin'`) |
| `slotProps` | `{ header?, main? }` | — | `header` est transmis à `HeaderSection` ; `main` accepte `{ id, className, sx, disablePadding, maxWidth }` |

Il n'existe **aucune** propriété `brand`, `navItems`, `topRight`, `topLeft`,
`sidebarWidth`, `defaultCollapsed`, `persistCollapse`,
`showBreadcrumbs` ou `userRoles`. L'en-tête est composé via
`headerSlots`, le logo passe par `logo` et la navigation utilise `navData`.
Pré-filtrez `navData` selon la visibilité des rôles et permissions avant de le passer à
`DashboardLayout` (les éléments `Sidenav` / `Topnav` par défaut n'évaluent pas
`allowedRoles` ou `allowedPermissions` automatiquement ; voir
[`LayoutNavItem`](#layoutnavitem)).

:::note{title="Le bouton de menu mobile est automatique"}
Lorsqu'une barre latérale est active, `DashboardLayout` injecte un bouton hamburger
`<IconButton>` dans la zone `leftArea` de l'en-tête en dessous de `layoutQuery` (il
bascule le tiroir mobile). Vous n'avez pas besoin de l'ajouter vous-même —
tout ce que vous passez dans `headerSlots.leftArea` s'affiche **après** lui.
:::

### `LayoutNavData` {#layoutnavdata}

La navigation est une liste de **sections**, chacune comportant un sous-en-tête optionnel
et une liste d'éléments :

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

La barre latérale et la navigation supérieure mettent en surbrillance la section correspondant au chemin d'URL courant (`pathname`). Depuis Prism 0.4.15, un lien interne peut comporter un filtre ou un fragment tout en conservant sa section active. Par exemple, un lien vers `/projects/reports/apps?stack=dev` reste en surbrillance sur `/projects/reports/apps/dev/api`.

- **Correspondance exacte** : compare les segments de chemin après avoir supprimé la chaîne de requête, le fragment et le slash final.
- **`deepMatch`** : correspond également aux chemins enfants par défaut. Utilisez `deepMatch: false` sur une vue d'ensemble d'espace de travail afin que l'ouverture d'une section enfant y déplace la surbrillance.
- **`selectionPrefix`** : ajoute un préfixe littéral pour une URL alternative. Une entrée sur `/communities` peut utiliser `selectionPrefix: '/c/'` pour rester active sur `/c/opensource`. Le slash final distingue ce préfixe de `/calendar`.

`children`, `allowedRoles`, `allowedPermissions`, `badge` et `external` sont
des champs de métadonnées au niveau du type sur `LayoutNavItem` dans `v0.4.43` : les moteurs de rendu intégrés
`Sidenav`, `MobileSidenav` et `Topnav` affichent des éléments plats et
ne déploient **pas** `children`, n'évaluent pas `allowedRoles`/`allowedPermissions` et
n'affichent pas automatiquement les attributs `badge`/`external`. Pré-filtrez `navData` selon
les rôles et permissions de l'utilisateur avant de le passer à `DashboardLayout`, ou construisez un
`Sidenav` personnalisé avec `renderNavItem` et `useNavActive(pathname).isNestedActive`
lorsque vous avez besoin de groupes imbriqués dépliables.

### Comportement {#behaviour}

- **Type de navigation** — `initialConfig.navigationMenuType` sélectionne
  `'sidenav'` (par défaut), `'topnav'` ou `'combo'` (les deux). `sidenav` et
  `combo` affichent `Sidenav` + `MobileSidenav` ; `topnav` et `combo` affichent la
  barre `Topnav`.
- **Variantes de barre latérale** — `initialConfig.sidenavVariant` vaut `'default'`,
  `'mini'` ou `'stacked'` ; les largeurs proviennent de `DRAWER_WIDTHS`
  (`full: 280`, `mini: 73`, `stackedExpanded: 300`,
  `stackedCollapsed: 72`). Dans `v0.4.43`, `'stacked'` ajuste uniquement la largeur du tiroir
  (il n'affiche pas de rail secondaire à deux colonnes).
- **Adaptatif (Responsive)** — à partir de `layoutQuery`, la `Sidenav` bureau s'affiche
  et le contenu principal est décalé de la largeur du tiroir ; en dessous, la
  barre latérale devient un tiroir `MobileSidenav` basculé par le bouton de menu
  injecté dans l'en-tête. `MobileSidenav` résout les points de rupture via
  `useTheme()` (fonctionnant avec un thème personnalisé ou le thème MUI par défaut),
  se ferme avec `transitionDuration: 0` (libérant immédiatement le piège de focus modal et
  le verrouillage du défilement du corps de page) lorsque la fenêtre s'élargit jusqu'à
  `layoutQuery` ou que `prefers-reduced-motion` est actif, et se ferme normalement
  lors des changements de route sur mobile.
- **Persistance de la réduction** — basculer la réduction enregistre l'état dans le magasin
  de paramètres sous `persistKey` (et le restaure au montage). Sans
  `persistKey`, la réduction reste uniquement en mémoire.
- **Accessibilité** — génère un `SkipLink` vers `#main-content`, un repère
  `role="main"` et des attributs ARIA pour l'en-tête et la navigation.

### `DashboardContent` {#dashboardcontent}

Enveloppe optionnelle avec marges internes pour le contenu affiché à l'intérieur du `<main>` du tableau de bord
(pratique lorsque vous ne passez pas `slotProps.main`) :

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

### Densité de mise en page {#layout-density}

La densité est un paramètre du magasin de paramètres de Prism, et non une propriété de mise en page —
lisez-la et modifiez-la avec `useSettingsStore` :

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

`ComponentDensity` vaut `'compact' | 'standard' | 'comfortable'`. Les tableaux,
listes et formulaires y réagissent via les jetons d'espacement du thème.

## Mises en page d'authentification {#auth-layouts}

Il existe trois conteneurs d'authentification. `AuthSplitLayout` et `AuthSimpleLayout` partagent un
en-tête avec lien d'aide (`showHelp`, `helpUrl`, `helpText`, `settingsButton`), tandis que
`AuthCenteredLayout` n'affiche qu'un logo optionnel dans un coin et une carte centrée.
Aucun d'eux ne nécessite de `LayoutProvider`.

### `<AuthCenteredLayout>` {#authcenteredlayout}

Formulaire centré dans une carte sur un dégradé subtil — la mise en page par défaut pour la connexion,
l'inscription, la réinitialisation ou la vérification.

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

| Propriété | Type | Par défaut |
| --------- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `maxWidth` | `number \| string` | `420` |
| `sx` | `SxProps<Theme>` | — |

Composant compagnon : `AuthCenteredContent` — une enveloppe de carte autonome
(`children`, `maxWidth = 420`, `sx`) pour composer votre propre conteneur centré.

### `<AuthSplitLayout>` {#authsplitlayout}

Écran scindé : volet d'illustration à votre image à gauche (masqué en dessous de `md`),
formulaire à droite. Inclut un lien d'aide intégré dans l'en-tête.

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

| Propriété | Type | Par défaut |
| --------- | ---- | ---------- |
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

Le volet d'illustration est masqué en dessous du point de rupture `md` ; le formulaire
prend alors toute la largeur. Les compagnons `AuthSplitIllustration`
(`title` / `subtitle` / `illustration` / `sx`) et `AuthSplitContent`
(`children` / `maxWidth` / `sx`) vous permettent d'assembler un écran scindé personnalisé.

### `<AuthSimpleLayout>` {#authsimplelayout}

Conteneur minimaliste doté uniquement d'un en-tête avec lien d'aide — pour les pages d'erreur (404 /
500), les pages de maintenance ou les formulaires d'authentification compacts.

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

| Propriété | Type | Par défaut |
| --------- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `logo` | `ReactNode` | — |
| `showHelp` | `boolean` | `true` |
| `helpUrl` | `string` | `'/help'` |
| `helpText` | `string` | `'Need help?'` |
| `settingsButton` | `ReactNode` | — |
| `compact` | `boolean` | `false` |
| `maxWidth` | `Breakpoint \| false` | `'lg'` |
| `sx` | `SxProps<Theme>` | — |

Avec `compact`, le contenu est centré dans une colonne de `448px` ; sinon, il
remplit un `<Container maxWidth={maxWidth}>`. Compagnon :
`SimpleCompactContent` (`children` / `sx`) pour utiliser l'enveloppe compacte seule.

## `<LayoutProvider>` {#layoutprovider}

`DashboardLayout` monte un `LayoutProvider` pour vous. Utilisez-le directement
uniquement lorsque vous construisez un conteneur personnalisé de type tableau de bord à partir des primitives
et que vous avez besoin d'accéder à la configuration de mise en page ainsi qu'à l'état de la navigation.

```tsx
import { LayoutProvider, useLayoutContext } from '@omnitron-dev/prism/layouts';

<LayoutProvider initialConfig={{ navigationMenuType: 'combo' }} persistKey="admin">
  <CustomShell />
</LayoutProvider>
```

| Propriété | Type | Par défaut |
| --------- | ---- | ---------- |
| `children` | `ReactNode` | — |
| `initialConfig` | `Partial<LayoutConfig>` | — |
| `persistKey` | `string` | — |

`LayoutConfig` contient : `navigationMenuType` (`'sidenav' \| 'topnav' \| 'combo'`),
`sidenavVariant` (`'default' \| 'mini' \| 'stacked'`), `sidenavCollapsed`,
`topnavVariant`, `navColor` (`'default' \| 'vibrant' \| 'integrate'`),
`drawerOpen`, `drawerWidth` et `compactLayout`.

### Hooks {#hooks}

| Hook | Valeur de retour |
| ---- | ---------------- |
| `useLayoutContext()` | Contexte complet : `config`, `isMobile`, `setConfig`, `toggleDrawer`, `toggleSidenavCollapse`, `setNavigationMenuType`, `setSidenavVariant`, `setNavColor`, `openItems` / `toggleItem` / `isItemOpen` / `setOpenItems`, `isNavItemActive`, `isNestedItemActive`. Lève une erreur en dehors d'un `LayoutProvider`. |
| `useLayoutConfig()` | Uniquement l'objet `LayoutConfig` courant. |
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

## Primitives de base (structures personnalisées) {#core-primitives-custom-shells}

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Lorsqu'aucune des structures prédéfinies ne convient, composez la vôtre à partir des primitives de base. Il n'existe pas de `<CoreLayout>` — `LayoutSection` est le conteneur racine, `HeaderSection` est l'en-tête basé sur des emplacements et `MainSection` est un élément `<main>` avec marge intérieure.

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

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `headerSection` | `ReactNode` | Rendu en haut |
| `sidebarSection` | `ReactNode` | Affiche une rangée flex barre latérale + contenu principal lorsqu'elle est présente |
| `footerSection` | `ReactNode` | Rendu en bas de la colonne principale |
| `children` | `ReactNode` | Contenu principal |
| `cssVars` | `Record<string, string \| number>` | Surcharge les variables CSS de mise en page |
| `sx` | `SxProps<Theme>` | — |

`MainSection` accepte uniquement `children` et `sx` (une colonne flex `<main>` avec marge intérieure).

### `HeaderSection` {#headersection}

Une `AppBar` fixe basée sur des emplacements, dotée d'un effet de flou et d'élévation au défilement. Utilisée en interne par les mises en page de tableau de bord et d'authentification scindée/simple ; utilisable de manière autonome.

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ---------- | ----- |
| `slots` | `HeaderSlots` | — | `topArea` / `leftArea` / `centerArea` / `rightArea` / `bottomArea` |
| `slotProps` | `SxProps` par emplacement + `container` + `toolbar` | — | Applique un style à chaque emplacement, au conteneur ou à la barre d'outils |
| `disableSticky` | `boolean` | `false` | Utilise `position="static"` |
| `disableOffset` | `boolean` | `false` | Désactive la couche d'arrière-plan floutée au défilement |
| `disableElevation` | `boolean` | `false` | Désactive l'ombre au défilement |
| `containerized` | `boolean` | `false` | Enveloppe la barre d'outils dans un `Container` à largeur maximale |
| `maxWidth` | `Breakpoint \| false` | `'lg'` | Largeur du conteneur lorsque `containerized` est activé |
| `sx` | `SxProps<Theme>` | — | — |

Le composant compagnon `HeaderToolbar` (`children` / `sx`) correspond à la barre d'outils brute sans l'enveloppe `AppBar`.

### `UserMenu` {#usermenu}

Menu déroulant de compte déclenché par un avatar, conçu pour l'emplacement `rightArea` de l'en-tête.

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
| `showEmail` | `boolean` | `true` |
| `showRole` | `boolean` | `false` |
| `sx` / `popoverSx` | `SxProps<Theme>` | — |
| `onOpen` / `onClose` | `() => void` | — |

Chaque `UserMenuItem` a la forme `{ key, label, icon?, onClick?, destructive?, disabled?, dividerAfter? }`.

## Combiner plusieurs mises en page dans une application {#mixing-layouts-in-one-app}

Les mises en page sont de simples enveloppes d'éléments de route — react-router 7 gère le reste. Lorsque vous utilisez `AuthGuard` et `GuestGuard` depuis `@omnitron-dev/prism/auth` (ou `@omnitron-dev/prism/blocks`), transmettez votre hook `useAuth` ; si vous importez plutôt les gardes reliés au contexte depuis `@omnitron-dev/netron-react/auth`, `useAuth` est lu automatiquement depuis `<AuthProvider>` :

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

(`ConsoleShell` est l'enveloppe `DashboardLayout` présentée en haut de cette page ; elle restitue `<Outlet />` pour les routes enfants correspondantes.)

## Voir aussi {#see-also}

- [Blocs](./blocks.md) — composants composites souvent placés à l'intérieur des mises en page
- [Catalogue des composants](./components.md) — composants utilisés dans les mises en page personnalisées
- [Thème](./theme.md) — jetons de densité et d'espacement
