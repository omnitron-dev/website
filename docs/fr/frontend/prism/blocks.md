---
sidebar_position: 3
id: "fr/frontend/prism/blocks"
slug: "/fr/docs/frontend/prism/blocks"
title: "Blocs"
description: "Composites pleine page — intégrez-en un, remplissez les emplacements et publiez votre écran."
locale: "fr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Blocs {#blocks}

Les blocs se situent un niveau au-dessus des [mises en page](./layouts.md) et des composants.
Il s'agit de composants composites de plus haut niveau — formulaires d'authentification + gardes,
panneau de tableau de bord repliable, grille de données complète — que vous intégrez
dans une route, connectez à vos fonctions de rappel de données et publiez.

Importez `AuthBlock`, `DashboardBlock` et `DataGridBlock` depuis `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulaires d'authentification + gardes de route {#authblock}

`AuthBlock` est un **espace de noms** regroupant des formulaires d'authentification prêts à l'emploi —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (ces mêmes
composants sont également exportés individuellement sous les noms `LoginForm`,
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

| Prop | Type | Remarques |
| ---- | ---- | --------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Gestionnaire de soumission du formulaire |
| `loading` | `boolean` | Désactive le formulaire et affiche une progression. Optionnel — voir ci-dessous |
| `disabled` | `boolean` | Désactive le formulaire |
| `schema` | `z.ZodSchema` | Remplace la validation Zod intégrée |
| `labels` | surcharges de libellés par champ | Internationalisation (i18n) / personnalisation des textes |
| `sx` | `SxProps<Theme>` | Styles appliqués au conteneur du formulaire |
| `slotProps` | `{ wrapper, submitButton, textField }` | Surcharges des emplacements MUI |

Les formulaires utilisent react-hook-form + Zod en interne : vous bénéficiez gratuitement
de la validation d'e-mail et des erreurs par champ.

**Vous n'avez pas besoin de passer `loading` pour empêcher une double soumission.**
Le formulaire attend la résolution de votre `onSubmit` et s'appuie sur la propriété
`isSubmitting` de react-hook-form, ce qui désactive tous les contrôles tant que la
promesse est en cours. Passez `loading` lorsque le *parent* gère un état d'attente
que le formulaire ne peut pas voir — par exemple une redirection exécutée après la connexion,
où le bouton doit rester désactivé après la résolution de `onSubmit`.

**Les messages d'erreur issus de `onSubmit` sont affichés après assainissement.** Un rejet
est intercepté et son message est affiché au-dessus du formulaire, sauf s'il ressemble à
une information interne — une pile d'appels, un code errno, un fragment SQL, un
chemin de fichier ou la valeur d'un identifiant secret. La détection porte sur la *valeur*, donc
« Le mot de passe doit contenir au moins 2 chiffres » et « Le jeton de réinitialisation a expiré »
parviennent à l'utilisateur, contrairement à `password=hunter2` ou à un JWT.

### Props propres à chaque formulaire {#per-form-props}

| Formulaire | Prop | Remarques |
| ---------- | ---- | --------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Alimente le schéma intégré |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | 6 par défaut |
| VerifyCode | `onResendCode`, `resendCooldown` | Secondes avant la réactivation du renvoi (60 par défaut) |

Le bouton de renvoi est protégé contre un second clic tant que la première requête est
toujours en cours : un double-clic envoie ainsi un seul code au lieu de deux — ce qui est
essentiel sur un point de terminaison soumis à une limitation de débit, où la seconde tentative
risquerait de bloquer l'utilisateur dans le parcours qu'il est en train de terminer.

### Gardes de route {#route-guards}

Le bloc exporte également des gardes de route composables (chacun accepte un
hook `useAuth` afin que vous puissiez brancher votre propre magasin d'authentification) :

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

Les utilitaires `hasRole`, `hasPermission` et `createConditionalRender`
sont exportés pour les vérifications en ligne.

## `<DashboardBlock>` — panneau de contenu repliable {#dashboardblock--collapsible-content-panel}

Utilisez `DashboardBlock` pour une section titrée qui se charge, échoue ou se replie indépendamment de ses voisines. Fournissez le contenu et placez les commandes secondaires dans `actions`.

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
| `icon` | `ReactNode` | Icône de début d'en-tête |
| `actions` | `ReactNode` | Emplacement d'en-tête en haut à droite |
| `children` | `ReactNode` | Corps du panneau |
| `footer` | `ReactNode` | Emplacement de pied de panneau |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Style visuel |
| `loading` | `boolean` | Affiche le squelette de chargement |
| `error` | `boolean` | Affiche l'état d'erreur (`errorConfig`) |
| `collapsible` | `boolean` | Active les contrôles de repli ; `false` par défaut |
| `defaultCollapsed` | `boolean` | État initial pour un bloc non contrôlé |
| `mountOnEnter` | `boolean` | Monte le contenu lors de la première ouverture et conserve l'état lors des replis suivants |
| `slotProps.header.headingComponent` | `h1` à `h6` | Choisit le niveau sémantique du titre indépendamment de sa taille visuelle |
| `collapsed` / `onCollapseChange` | `boolean` / fonction de rappel | État contrôlé et changements demandés |

À partir de Prism 0.4.13, le titre et le chevron forment un seul bouton. Cliquez sur l'un ou l'autre, touchez la ligne d'en-tête, ou placez-y le focus avec Tab et appuyez sur Entrée ou Espace. Tab passe ensuite aux actions secondaires telles que **Refresh**, qui conservent le panneau dans son état actuel. Les lecteurs d'écran annoncent le titre et l'état développé ou replié. Cette même version ajoute `mountOnEnter` et `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` et
`DashboardBlockFooter` sont exportés pour une composition entièrement personnalisée,
et `useDashboardBlock` pilote l'état de repli et de chargement.

La capacité et l'état sont distincts : sans `collapsible`, le bloc reste
développé, n'affiche aucun bouton de repli et ignore les actions de repli du contexte, même
si un état replié a été fourni. Les en-têtes personnalisés lisent ce même indicateur `collapsible`
depuis `useDashboardBlockContext`. Lorsqu'il est activé, le bloc replie l'intégralité de son
corps, y compris les états de chargement, d'erreur et de contenu vide ; son en-tête reste accessible.

Utilisez `defaultCollapsed` pour un état interne, ou associez `collapsed` et
`onCollapseChange` pour un état géré par l'appelant. La fonction de rappel signale les changements
demandés dans les deux modes. Le hook public fournit les props d'état : activez donc explicitement
la capacité lorsque vous les propagez :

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

Les contrôles externes peuvent utiliser `actions.expand()`, `actions.collapse()` et
`actions.toggleCollapse()` du hook pour mettre à jour ce même état contrôlé.

## `<DataGridBlock>` — tableau filtrable, triable et paginé {#datagridblock--filterable--sortable--paginated-table}

Le bloc le plus utilisé. Il encapsule **MUI X DataGrid** et ajoute une
barre d'outils, des actions sur les lignes, la sélection et les états vide/erreur derrière
une API de props unifiée. Les colonnes sont des `GridColDef` MUI et les lignes sont passées
directement via la prop `rows` :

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
          renderCell: (p) => <DateCell value={p.value} /> },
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
(et non un type `ColumnDef` spécifique). La visibilité des colonnes est contrôlée via
`columnVisibilityModel` / `onColumnVisibilityChange`, ou via le sélecteur
`columnVisibility` de la barre d'outils.

### Actions sur les lignes {#row-actions}

`rowActions` s'affiche dans un menu par ligne — chaque action possède une clé et reçoit
la ligne ainsi que l'événement :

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
boolean`), `color` et `divider`. (Il n'existe pas de champ `confirm` intégré :
ouvrez votre propre `<ConfirmDialog>` depuis `onClick`.)

### Sélection et opérations en masse {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` remonte le `GridRowSelectionModel` de MUI ; pilotez
votre propre barre d'actions groupées à partir de cette sélection.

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

### Données côté serveur — `useDataGridBlock` {#server-side-data--usedatagridblock}

Pour une pagination, un tri et un filtrage pilotés par le serveur, utilisez le
hook `useDataGridBlock` : passez un `fetcher` et propagez son résultat
sur le bloc (mode de pagination serveur) :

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
`filterModel.quickFilterValues`. Les grilles côté client filtrent leurs lignes immédiatement
après le délai de debounce. Les grilles côté serveur transmettent ces mêmes termes au `fetcher`,
avec `quickFilterValue` disponible sous forme de texte joint. Transférez le
`signal` de la requête à votre client HTTP pour annuler les tâches obsolètes. La grille affiche
uniquement la réponse la plus récente, même si le serveur termine une requête plus ancienne
ultérieurement. La touche Échap efface la recherche. Passez `toolbar={{ show: false }}` pour la masquer.

Le hook renvoie également `refresh()` et `reset()`. Pour les données
côté client, passez simplement le tableau `rows` complet et utilisez le mode
de pagination par défaut (`'client'`).

## Quand utiliser un bloc ou composer le vôtre {#when-to-use-a-block-vs-compose-your-own}

| Choisissez un bloc lorsque… | Composez des composants lorsque… |
| --------------------------- | -------------------------------- |
| L'écran correspond à un modèle standard | La mise en page s'écarte du gabarit |
| Vous voulez de la cohérence entre de nombreux écrans similaires | L'écran est unique |
| La vitesse d'itération compte plus que le contrôle fin | La précision au pixel près compte plus que la vitesse |
| Vous construisez des interfaces d'administration ou d'opérateur | Vous construisez une page marketing ou vitrine |

Les blocs sont des compositions de composants et de hooks publics : en sortir
est donc peu coûteux. Si vos besoins dépassent `<DataGridBlock>`, passez directement à
`<DataGrid>` de MUI X (ou à `<FilterToolbar>` + `<Table>` de Prism)
sans modifier le reste de votre page.

## Imports par sous-chemin {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Point d'entrée dédié aux gardes {#guard-only-entry-point}

Utilisez `@omnitron-dev/prism/auth` lorsque vous avez besoin de gardes sans dépendances de formulaires ni de mise en page :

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

Ce point d'entrée exporte `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` ainsi que leurs types. Les gardes sont indépendants du routeur. Fournissez un hook d'authentification adossé à la session de l'application et à la politique serveur en vigueur. `RoleBasedGuard` évalue les autorisations pendant le rendu, de sorte que les enfants révoqués ne peuvent pas apparaître lors d'un rendu périmé pendant qu'un effet met à jour l'état. Les gardes d'interface ne remplacent jamais l'autorisation côté backend.

Omnitron utilise ce point d'entrée avec les [capacités dérivées de RPC](../../omnitron/access.md), préservant ainsi la même politique de rôles dans la Console et le CLI.

## Voir aussi {#see-also}

- [Catalogue de composants](./components.md) — ce dont les blocs sont
  composés
- [Mises en page](./layouts.md) — les structures qui accueillent les blocs
- [Formulaires](./forms.md) — `<AuthBlock>` s'appuie sur ces primitives
