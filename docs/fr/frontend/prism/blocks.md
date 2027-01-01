---
sidebar_position: 3
id: "fr/frontend/prism/blocks"
slug: "/fr/docs/frontend/prism/blocks"
title: "Blocs"
description: "Composites pleine page : déposez-en un, remplissez les emplacements et livrez un écran."
locale: "fr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "d49482fdb2d25c3f"
---

# Blocs {#blocks}

Les blocs se situent un niveau au-dessus des [mises en page](./layouts.md) et des composants.
Ce sont des composites de plus haut niveau — formulaires d'authentification + gardes,
panneau de tableau de bord repliable, grille de données complète — que vous déposez
dans une route, reliez à vos rappels de données et mettez en production.

Importez `AuthBlock`, `DashboardBlock` et `DataGridBlock` depuis `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulaires d'authentification et gardes de route {#authblock}

`AuthBlock` est un **espace de noms** regroupant des formulaires d'authentification prêts à l'emploi :
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ces mêmes composants
sont également exportés individuellement sous les noms `LoginForm`,
`RegisterForm`, etc.). Il n'existe pas de composant unique `<AuthBlock mode="…">` :
affichez le formulaire dont vous avez besoin et branchez son gestionnaire `onSubmit` :

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="fr" />

### Les formulaires {#the-forms}

| Membre (espace de noms) | Export autonome | Charge utile à la soumission |
| ----------------------- | --------------- | ---------------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props communes des formulaires {#common-form-props}

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Gestionnaire de soumission du formulaire |
| `loading` | `boolean` | Désactive le formulaire et affiche une progression. Optionnel — voir ci-dessous |
| `disabled` | `boolean` | Désactive le formulaire |
| `schema` | `z.ZodSchema` | Remplace la validation Zod intégrée |
| `labels` | surcharges de libellés par champ | Internationalisation (i18n) / personnalisation des textes |
| `sx` | `SxProps<Theme>` | Styles appliqués au conteneur du formulaire |
| `slotProps` | `{ wrapper, submitButton, textField }` | Surcharges des emplacements MUI |

Les formulaires utilisent react-hook-form + Zod en interne : vous bénéficiez
sans configuration de la validation d'e-mail et des erreurs par champ.

**Vous n'avez pas besoin de passer `loading` pour éviter une double soumission.**
Le formulaire attend la résolution de votre `onSubmit` et s'appuie sur la propriété
`isSubmitting` de react-hook-form, de sorte que chaque contrôle reste désactivé tant que
la promesse est en cours. Passez `loading` lorsque le *parent* gère un état
d'attente que le formulaire ne peut pas voir — par exemple une redirection exécutée
après la connexion, pendant laquelle le bouton doit rester désactivé au-delà de la
résolution de `onSubmit`.

**Les messages d'erreur provenant de `onSubmit` sont affichés après assainissement.**
Un rejet est intercepté et son message est affiché au-dessus du formulaire, sauf s'il
ressemble à une information interne : une frame de pile d'exécution, un errno, un fragment
SQL, un chemin de fichier ou la valeur d'un identifiant secret divulgué. Le filtrage porte
sur la *valeur*, si bien que « Password must contain at least 2 digits » et
« Reset token expired » parviennent à l'utilisateur, contrairement à `password=hunter2` ou à un JWT.

### Props spécifiques par formulaire {#per-form-props}

| Formulaire | Prop | Notes |
| ---------- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` et `showForgotPassword` valent `true` par défaut |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` vaut `false` par défaut ; `requireTerms` vaut `true` par défaut |
| Register / ResetPassword | `minPasswordLength` | Alimente le schéma intégré (`8` par défaut) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 6 par défaut |
| VerifyCode | `onResendCode`, `resendCooldown` | Nombre de secondes avant la réactivation du renvoi (60 par défaut) |

Le renvoi est protégé contre un second clic tant que la première requête est encore
en cours : un double-clic n'envoie donc qu'un seul code au lieu de deux — ce qui
compte sur un point de terminaison soumis à une limitation de débit, où la deuxième
tentative risque justement de bloquer l'utilisateur en plein parcours.

### Gardes de route {#route-guards}

Le bloc exporte également des gardes de route composables (chacun accepte un hook
`useAuth` afin que vous puissiez y brancher votre propre store d'authentification) :

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

`AuthGuard` accepte aussi `loadingComponent` et `unauthenticatedComponent` ;
`GuestGuard` accepte `loadingComponent`, `onAuthenticated` et
`authenticatedComponent` ; et `RoleBasedGuard` accepte en plus
`permissionStrategy` (`'any' | 'all'`, `'all'` par défaut),
`requireEmailVerified` (`false` par défaut) et `onAccessDenied` (appelé avec
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Les fonctions utilitaires `hasRole`, `hasPermission` et `createConditionalRender`
sont exportées pour les vérifications en ligne. `hasRole` et `hasPermission` échouent
par défaut de manière restrictive : passer un tableau requis vide (`[]`) renvoie
toujours `false`.

## `<DashboardBlock>` — panneau de contenu repliable {#dashboardblock--collapsible-content-panel}

Utilisez `DashboardBlock` pour une section dotée d'un titre qui se charge, échoue ou
se replie indépendamment de ses voisines. Fournissez le contenu et placez les
commandes secondaires dans `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="fr" />

| Prop | Type | Rôle |
| ---- | ---- | ---- |
| `title` / `subtitle` | `string` | Texte d'en-tête |
| `icon` | `ReactNode` | Icône en tête de l'en-tête |
| `actions` | `ReactNode` | Emplacement en haut à droite de l'en-tête |
| `children` | `ReactNode` | Corps du panneau |
| `footer` | `ReactNode` | Emplacement de pied de panneau |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Style visuel |
| `loading` | `boolean` | Affiche le squelette de chargement |
| `loadingConfig` | `LoadingConfig` | Surcharges du squelette/chargeur (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Affiche l'état d'erreur (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Configuration de l'interface d'erreur (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Affiche l'état vide (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Configuration de l'interface d'état vide (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Surcharges des textes (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Enveloppe le corps dans un `<ErrorBoundary>` interne avec réessai ; `true` par défaut |
| `disablePadding` | `boolean` | Supprime la marge interne du corps ; `false` par défaut |
| `footerDivider` | `boolean` | Affiche un séparateur au-dessus de `footer` ; `true` par défaut |
| `collapsible` | `boolean` | Active les contrôles de repli ; `false` par défaut |
| `defaultCollapsed` | `boolean` | État initial pour un bloc non contrôlé |
| `mountOnEnter` | `boolean` | Monte le contenu à la première ouverture et conserve son état lors des replis suivants |
| `slotProps` | `{ header?, content?, footer? }` | Surcharges des emplacements, dont `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / rappel | État contrôlé et changements demandés |
| `sx` | `SxProps<Theme>` | Styles du conteneur du bloc |

Depuis Prism 0.4.13, le titre et le chevron forment un seul bouton. Cliquez sur l'un
ou l'autre, touchez la ligne d'en-tête, ou focalisez-la avec Tab puis appuyez sur
Entrée ou Espace. Tab passe ensuite aux actions secondaires telles que **Refresh**,
qui maintiennent le panneau dans son état actuel. Les lecteurs d'écran annoncent le
titre et l'état déplié/replié. La même version ajoute `mountOnEnter` et
`slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` et
`DashboardBlockFooter` sont exportés pour une composition entièrement personnalisée
avec les types `EmptyConfig` et `DashboardBlockLabels`, tandis que `useDashboardBlock`
pilote les états de repli, de chargement et d'erreur (notamment `actions.setLoading()`,
`actions.setError()`, `actions.clearError()` et `actions.reset()`).

Capacité et état sont distincts : sans `collapsible`, le bloc reste déplié,
n'affiche aucun bouton de repli et ignore les actions de repli du contexte, même si
un état replié a été fourni. Les en-têtes personnalisés lisent ce même indicateur
`collapsible` depuis `useDashboardBlockContext`. Lorsqu'il est activé, un bloc replie
l'ensemble de son corps, y compris les états de chargement, d'erreur et vide ; son
en-tête reste disponible.

Utilisez `defaultCollapsed` pour un état interne, ou associez `collapsed` à
`onCollapseChange` pour un état détenu par l'appelant. Le rappel signale les
changements demandés dans les deux modes. Le hook public fournit les props d'état :
activez donc explicitement la capacité lorsque vous les propagez :

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Des contrôles externes peuvent utiliser `actions.expand()`, `actions.collapse()` et
`actions.toggleCollapse()` du hook pour mettre à jour ce même état contrôlé.

## `<DataGridBlock>` — tableau filtrable, triable et paginé {#datagridblock--filterable--sortable--paginated-table}

Le bloc le plus utilisé. Il encapsule **MUI X DataGrid** et y ajoute une
barre d'outils, des actions par ligne, la sélection et des états vide/erreur
derrière une seule API de props. Les colonnes sont des `GridColDef` MUI et les
lignes sont passées directement via la prop `rows` :

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <span>{fDate(p.value)}</span> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="fr" />

### Colonnes {#columns}

Les colonnes sont des `GridColDef` MUI X standard — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, etc.
(Et non un `ColumnDef` spécifique.) La visibilité des colonnes est contrôlée via
`columnVisibilityModel` / `onColumnVisibilityChange`, ou via le sélecteur
`columnVisibility` de la barre d'outils. Une barre d'outils personnalisée ou des
enfants d'emplacements placés dans `<DataGridBlock>` peuvent lire l'état de la
grille via `useDataGridBlockContext()` depuis `@omnitron-dev/prism/blocks`.

### Actions par ligne {#row-actions}

Lorsque 1 à 2 actions sont visibles pour une ligne, `rowActions` s'affiche sous
forme de boutons `IconButton` en ligne dotés de `Tooltip` ; lorsqu'au moins
3 actions sont visibles, elles se regroupent dans un menu déroulant par ligne.
Chaque action possède une clé et reçoit la ligne ainsi que l'événement de clic
(utilisez `rowActionsWidth`, `80` par défaut, pour ajuster la largeur de la
colonne d'actions) :

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

Les actions prennent en charge `disabled` / `hidden` (booléen ou `(row) =>
boolean`), `color` et `divider`. (Il n'y a pas de champ `confirm` intégré :
ouvrez votre propre `<ConfirmDialog>` depuis `onClick`.)

### Sélection et opérations groupées {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` remonte le `GridRowSelectionModel` de MUI ; pilotez votre
propre barre d'actions groupées à partir de cette sélection.

### Configuration de la barre d'outils {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

Par défaut, tous les contrôles de la barre d'outils (`quickFilter`,
`columnVisibility`, `densitySelector`, `export.csv`, `export.print`),
`selection.enabled` et `disableRowSelectionOnClick` valent `true`, et `height`
vaut `500` par défaut.
`export.excel`, `export.fileName` et `columnVisibility.defaultModel` sont
déclarés sur `DataGridToolbarConfig` par souci de compatibilité ascendante, mais
ne sont pas câblés dans MUI X `DataGrid` en `v0.4.45` ; passez directement
`columnVisibilityModel` ou `slotProps` sur `<DataGridBlock>` lorsque vous avez
besoin d'une visibilité initiale ou d'options d'export personnalisées. Parmi les
autres props de `<DataGridBlock>` figurent `error`, `errorMessage`, `onRetry`,
`density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, ainsi que les options
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Données côté serveur — `useDataGridBlock` {#server-side-data--usedatagridblock}

Pour la pagination, le tri et le filtrage pilotés par le serveur, utilisez le hook
`useDataGridBlock` : passez un `fetcher` et reliez l'état et les gestionnaires
qu'il renvoie au bloc en mode de pagination serveur. Ne propagez **pas** `grid`
directement sur `<DataGridBlock>` : `grid.error` est de type `Error | null`,
alors que la prop `error` de `<DataGridBlock>` est un `boolean` (convertissez-la
avec `error={!!grid.error}` et `errorMessage={grid.error?.message}`), et `total`,
`refresh` ainsi que `reset` ne sont pas des props de `DataGridBlock` :

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

La barre d'outils applique les termes de recherche séparés par des espaces à
`filterModel.quickFilterValues`. Les grilles côté client filtrent leurs lignes
immédiatement après le délai de rebond (debounce). Les grilles côté serveur
transmettent ces mêmes termes au `fetcher`, avec `quickFilterValue` disponible
sous forme de texte joint. Transférez le `signal` de la requête à votre client
HTTP pour annuler les appels devenus obsolètes. La grille n'affiche que la
dernière réponse, même si le serveur termine une requête plus ancienne par la
suite. Échap efface la recherche. Passez `toolbar={{ show: false }}` pour la
masquer.

Le hook accepte également `initialSortModel`, `initialFilterModel`, `autoFetch`
(`true` par défaut) et `keepPreviousData` (`true` par défaut), et renvoie `error`
(`Error | null`), `refresh()` et `reset()`. Pour des données côté client, passez
simplement le tableau complet `rows` et utilisez le mode de pagination par
défaut (`'client'`).

## Quand utiliser un bloc ou composer vos propres composants {#when-to-use-a-block-vs-compose-your-own}

| Choisissez un bloc lorsque… | Composez des composants lorsque… |
| --------------------------- | -------------------------------- |
| L'écran correspond à un modèle standard | La mise en page diffère du gabarit |
| Vous souhaitez une cohérence entre de nombreux écrans similaires | L'écran est unique |
| La rapidité d'itération prime sur le contrôle | La précision au pixel près prime sur la rapidité |
| Vous concevez des interfaces d'administration ou d'exploitation | Vous concevez une page marketing ou vitrine |

Les blocs sont des compositions de composants publics et de hooks, ce qui rend la transition peu coûteuse. Si `<DataGridBlock>` ne suffit plus à vos besoins, passez directement à MUI X `<DataGrid>` (ou à `<FilterToolbar>` + `<Table>` de Prism) sans modifier le reste de votre page.

## Imports par sous-chemin {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Point d'entrée dédié aux gardes {#guard-only-entry-point}

Utilisez `@omnitron-dev/prism/auth` lorsque vous avez besoin de gardes sans dépendances de formulaires ou de mise en page :

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Ce point d'entrée exporte `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` ainsi que leurs types. Les gardes sont indépendants du routeur. Fournissez un hook d'authentification adossé à la session de l'application et à la politique serveur en vigueur. `RoleBasedGuard` évalue les autorisations pendant le rendu, empêchant ainsi l'affichage d'éléments enfants révoqués lors d'un rendu obsolète pendant qu'un effet met à jour l'état. Les gardes d'interface utilisateur ne remplacent jamais l'autorisation côté backend.

Omnitron utilise ce point d'entrée avec les [capacités dérivées de RPC](../../omnitron/access.md), préservant ainsi la même politique de rôles dans la Console et la CLI.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — ce dont les blocs sont composés
- [Mises en page](./layouts.md) — les structures qui accueillent les blocs
- [Formulaires](./forms.md) — `<AuthBlock>` utilise ces primitives
