---
sidebar_position: 2
id: "fr/frontend/prism/components"
slug: "/fr/docs/frontend/prism/components"
title: "Catalogue des composants"
description: "Référence par composant pour les widgets dans Prism."
locale: "fr"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Catalogue des composants {#components-catalog}

Choisissez une tâche, testez l'exemple et ouvrez **Code source** pour inspecter le code TypeScript.
La référence reste disponible lorsque JavaScript est désactivé.

| Tâche | Aller à |
| --- | --- |
| Expliquer une erreur ou afficher une progression | [État et retours utilisateur](#status--feedback) |
| Proposer un rechargement sans perdre un brouillon | [Avis de mise à jour](#update-notices) |
| Présenter des enregistrements | [Affichage des données](#data-display) |
| Naviguer entre les écrans | [Navigation](#navigation) |
| Recueillir des saisies | [Formulaires](#input--form) |
| Organiser une page | [Utilitaires de mise en page](#layout--utility) ou [mises en page](./layouts.md) |
| Assembler un espace de travail documentaire | [Mise en page de document](#doclayout) ou [espaces de travail de recherche](./research.md) |

Utilisez les [blocs](./blocks.md) pour des sections d'écran complètes.
Consultez les [importations](#per-component-subpaths) et le [comportement au clavier](#accessibility--across-the-catalog)
avant d'intégrer un composant.

## État et retours utilisateur {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Cet exemple démarre dans un état valide. Sélectionnez **Afficher l'erreur de validation** pour inspecter
`FormAlert` ; le message appartient à cet exemple.

<PrismExample example="alert" hydrate="visible" locale="fr" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Détermine l'icône et la couleur |
| `title` | `ReactNode` | — | Ligne d'en-tête en gras |
| `onClose` | `() => void` | — | Rappel de fermeture (n'affiche le bouton de fermeture que lorsque `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Poids visuel |
| `icon` | `ReactNode \| false` | (dérivé) | Surcharge (ou `false` pour masquer) |
| `closable` | `boolean` | `false` | Affiche le bouton de fermeture (requis pour que `onClose` affiche un bouton) |

**`<FormAlert>`** est la surface canonique pour les erreurs de formulaire **en ligne** —
les composants toast/snackbar sont réservés aux événements transitoires en
arrière-plan. Il utilise par défaut `severity="error"` ; passez le message en tant que
**children** (il n'existe pas de prop `error`). Lorsque `autoScroll` est activé, il
respecte `prefers-reduced-motion: reduce` (en utilisant `behavior: 'instant'` au lieu
de `'smooth'`). Associez-le à
`react-hook-form` :

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Avis de mise à jour {#update-notices}

Conservez l'éditeur monté lorsqu'un nouveau build arrive. Créez un moniteur par
application et affichez son avis au-dessus du routeur. Le lecteur appartient à
votre application. Dans cet exemple, le serveur publie `{ "version": "…" }`
à l'adresse `/build.json` et le HTML contient une balise `<meta name="build">` correspondante.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

Le lecteur ci-dessus ne compare que les identifiants de build. Pour la maintenance, utilisez un point
de terminaison d'état de confiance qui autorise ou lève explicitement le blocage. Décidez comment
afficher chaque état avant d'activer une réponse bloquante.

| Instantané | Ce que voit l'utilisateur | Quand cela change |
| --- | --- | --- |
| `current` | Aucun avis | Également l'instantané serveur initial, avant la première lecture. |
| `scheduled` | Une annonce non bloquante | Le paramètre optionnel `checkAt` en millisecondes epoch demande une nouvelle lecture. L'atteindre ne peut pas déclencher un blocage. |
| `holding` | Une modale avec un `title` obligatoire | Un état vérifié ou `updates.hold(data)` après un refus de maintenance authentifié. |
| `unconfirmed` | L'avis bloquant reste ouvert | Une lecture a échoué ou la connectivité a été perdue pendant le blocage. Proposez `updates.refresh()`. |
| `available` / `load-error` | Un avis non bloquant avec l'action que vous fournissez | Un build différent ou une erreur de préchargement Vite. Une erreur de ressource seule ne prouve pas une mise à jour. |

`useUpdateMonitor` démarre et libère l'observateur avec son composant.
Les intervalles par défaut sont de 60 secondes en fonctionnement normal et de 5 secondes en cas de blocage.
Les lectures expirent au bout de 5 secondes. Les onglets masqués ou hors ligne arrêtent l'interrogation et
vérifient à nouveau au retour. Une lecture échouée seule ne peut pas lever un blocage. Conservez le
formulaire monté derrière la modale. La touche Échap et les clics sur l'arrière-plan ne peuvent pas la
fermer. Le moniteur ne recharge jamais l'onglet et ne relance jamais une opération utilisateur.
Pour initialiser le moniteur dans un module d'amorçage précoce ou du code indépendant du serveur
sans importer React ni MUI, importez `createUpdateMonitor` (et ses types
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
depuis `@omnitron-dev/prism/update-monitor` — il exporte exactement la même fabrique
que `@omnitron-dev/prism/components/alert` tout en gardant `useUpdateMonitor` et
`UpdateNotice` dans le point d'entrée de l'interface utilisateur.
Découvrez comment la [Console gère une route en échec](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exporte également `<NotificationCenter>`, une
boîte de dialogue de notifications accessible au clavier utilisée par la Console et les
espaces de travail de recherche collaboratifs. L'ouverture de la boîte de dialogue ne marque jamais
automatiquement les éléments comme lus ; l'hôte fournit les propriétés autorisées et paginées
`items: NotificationCenterItem[]`, `unreadCount`, l'état du filtre `unreadOnly`, ainsi que les
rappels `onOpenItem`, `onMarkRead` et `onMarkAllRead` (optionnel).

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="fr" />

Notifications globales transitoires. `<PrismProvider>` ne monte **pas**
automatiquement d'hôte de snackbar — enveloppez votre application avec `<SnackbarProvider>` (depuis
`@omnitron-dev/prism/components/snackbar` ou `@omnitron-dev/prism`) avant
d'appeler `useSnackbar()` :

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Type | Défaut |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` expose également les raccourcis `success` / `error` / `warning` /
`info` / `close`. Configurez `defaultDuration`, `defaultPosition`
et `sx` sur `<SnackbarProvider>` (`maxSnackbars` est déclaré sur le type de props
pour des raisons de compatibilité, mais ignoré à l'exécution : un seul snackbar au maximum est affiché à la
fois, et chaque appel à `show()` remplace le précédent).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="fr" />

`<ConfirmDialog>` est un composant contrôlé — passez `open` /
`onClose` / `onConfirm` (il n'existe pas de hook `useConfirmDialog`) :

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` peut être asynchrone — passez `loading` pour afficher un indicateur de chargement
pendant sa résolution. En interne, `<ConfirmDialog>` protège à la fois `onConfirm` et
`onClose` à l'aide d'une référence synchrone `acting` afin d'ignorer les doubles clics rapides ou les
rappels réentrants avant que React n'applique l'état désactivé, supprime les répétitions de touche
`Enter` maintenue (`event.repeat`) sur `DialogActions`, et déplace le focus vers
`[role="dialog"]` dans `useLayoutEffect` dès que `open && loading` désactive un bouton d'action
focalisé — ou lorsque `disabled` révoque la confirmation alors que **Confirmer**
a le focus (en laissant **Annuler** focalisé si **Annuler** avait le focus) — afin que le focus ne
retombe jamais sur `document.body` (ce qui maintient `Escape` piégé à l'intérieur de la boîte de dialogue même en
cas de rejet immédiat ou de changement de permission en cours d'examen). Un préréglage `<DeleteDialog>` est également exporté. Passez
`mobileSheet` (par défaut `false`) à `<ConfirmDialog>` ou `<DeleteDialog>` — ou
appliquez l'utilitaire exporté `mobileDialogSheetSx` depuis
`@omnitron-dev/prism/components/confirm-dialog` sur un composant MUI personnalisé
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — pour afficher une feuille inférieure (bottom sheet)
en dessous de `sm` (jusqu'à `90dvh`, prenant en compte les zones de sécurité et `env(keyboard-inset-height)`,
avec contenu défilant et actions avec retour à la ligne) tout en laissant le bureau, `fullScreen`
et `scroll="body"` inchangés.

Pour les longs examens opérationnels où le titre et les boutons de décision doivent rester
visibles pendant le défilement des éléments justificatifs, `@omnitron-dev/prism/components/confirm-dialog`
exporte également `<ReviewDialog>` :

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Omettez `onClose` lorsqu'un examen ne peut pas être fermé en toute sécurité ; le focus revient au
déclencheur après la fermeture via `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="fr" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Infobulle MUI standard avec intégration du thème Prism. Enveloppez un
seul élément enfant (pas un fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="fr" />

Barre de chargement sur toute la fenêtre d'affichage — l'utilisation typique est le fallback de Suspense :

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passez `portal` pour effectuer le rendu via un portail, ou surchargez
l'indicateur de progression via `slots.progress` / `slotProps.progress`.
`SplashScreen` (plein écran aux couleurs de la marque) et `Spinner` (en ligne) sont
également exportés.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="fr" />

Espace réservé animé pendant le chargement des données.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` enveloppe le composant Skeleton de MUI (`variant` : `text` /
`circular` / `rectangular`). Pour les espaces réservés composites, utilisez les
exports dédiés `<CardSkeleton>` et `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="fr" />

Carte d'état vide conviviale. Utilisez-la sur chaque liste susceptible d'être vide.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

`illustration` et `icon` acceptent tous deux un `ReactNode` (il n'existe pas
d'illustrations nommées intégrées). `icon` est affiché dans un
conteneur circulaire coloré ; `illustration` est affiché tel quel.
`SearchEmptyContent` et `LoadingEmptyContent` sont des variantes
prédéfinies.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="fr" />

`fallback` reçoit un unique objet `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`) :

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Intercepte les erreurs de rendu synchrones. N'intercepte pas les erreurs asynchrones ni celles des
gestionnaires d'événements — celles-ci passent par les gestionnaires d'erreurs globaux de `window`.
Omettez `fallback` pour utiliser l'écran d'erreur intégré (avec les détails de la pile
en mode développement).

Placez une limite d'erreur de route autour de l'outlet et gardez les éditeurs persistants
à l'extérieur. Si une nouvelle valeur de `resetKeys` provoque l'échec, la limite
affiche le fallback une fois. Une modification ultérieure des clés réinitialise un
fallback déjà visible. Cela évite de réessayer la route en échec pendant la
même mise à jour.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="fr" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Variantes linéaire et circulaire ; modes déterminé et
indéterminé. (Il n'existe pas d'export unique `<Progress>` — choisissez le
composant spécifique.)

`CountdownRing` effectue un compte à rebours jusqu'à une **échéance** (`Date` ou chaîne
ISO), et non pendant une durée : il survit à un remontage et à un onglet mis en
arrière-plan, deux cas qu'un minuteur basé sur la durée gère mal.
`totalMs` sert uniquement de dénominateur pour la fraction remplie — omettez-le
et l'anneau démarre plein. Il passe à `warningColor` en dessous de
`warningThresholdMs` et à `expiredColor` une fois l'échéance dépassée.

## Affichage de données {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="fr" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` accepte `label` et `value` (tous deux obligatoires), ainsi que `change` (un pourcentage, affiché avec sa direction), `icon`, `color`, `subtitle` et `loading`. Il étend `Omit<CardProps, 'children'>` ; `title` est donc une prop valide — héritée de `Card` — mais elle correspond à l'*en-tête de la carte*, et non à la statistique. Une tuile recevant `title` et `total` affiche un en-tête suivi d'une statistique vide, ce qui explique pourquoi une mauvaise paire de props ne semble pas cassée au premier coup d'œil. Sur les conteneurs étroits, `StatCard` utilise une container query en ligne (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'` lorsque `icon` est fourni) : la colonne de texte passe à la ligne proprement (`minWidth: 0`, `overflowWrap: 'anywhere'`), les squelettes de chargement sont plafonnés à `maxWidth: '100%'` et le conteneur décoratif `icon` (`aria-hidden="true"`) se masque automatiquement en dessous de `10rem`.

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ---------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Poids visuel |
| `title` | `ReactNode` | — | Titre d'en-tête de la carte |
| `subheader` | `ReactNode` | — | Sous-titre d'en-tête de la carte |
| `headerAction` | `ReactNode` | — | Emplacement d'en-tête en haut à droite |
| `actions` | `ReactNode` | — | Ligne d'actions en pied de carte |
| `disablePadding` | `boolean` | `false` | Supprimer le remplissage du contenu |

Card étend le composant `Card` de MUI, de sorte que les props MUI (`onClick`, `elevation`, `sx`, …) sont transmises. `CardSection` et `StatCard` sont également exportés. Les cartes sont généralement disposées dans un `<Grid>` — `<Card>` lui-même ne gère pas la mise en page.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="fr" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ---------- | ----- |
| `src` | `string` | — | URL de l'image ; bascule sur les initiales en repli |
| `name` | `string` | — | Utilisé pour les initiales et le texte alternatif |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Point indicateur de statut |
| `badge` | `ReactNode` | — | Badge d'angle (par ex. compteur) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Le repli est **déterministe** — un même nom produit toujours la même couleur et les mêmes initiales, afin que les utilisateurs restent visuellement identifiables même sans photo.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="fr" />

`<Badge>` encapsule le composant Badge de MUI (utilisez `badgeContent` / `variant="dot"`). Pour afficher un compteur en superposition, l'assistant `<CountBadge>` (avec `count` / `max`) est plus ergonomique ; `<StatusDot>` affiche un point de statut autonome :

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` plafonne la valeur affichée avec un suffixe `+` (`99+`) ; `variant="dot"` affiche un point de couleur sans nombre.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="fr" />

Le tableau de bas niveau. Pour la plupart des tableaux applicatifs, privilégiez [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou `<AdminDataTable>` (réexporté depuis `components/admin-filters`), qui ajoutent le filtrage, le tri, la pagination et les actions sur les lignes.

`<Table>` est piloté par configuration — passez `columns` + `data` (il ne s'agit pas d'une composition de type MUI à base de `<TableRow>` / `<TableCell>`) :

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

À partir de Prism 0.4.13, définissez `rowHeader: true` sur la colonne qui identifie chaque enregistrement. Ses cellules deviennent des en-têtes de ligne natifs, permettant à un lecteur d'écran d'identifier l'enregistrement lors de la lecture d'une mesure dans une autre colonne.
Le composant prend également en charge les props `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — générant un `<tbody>` étiqueté par groupe sur la page courante, avec des lignes `data-group-header` non sélectionnables ignorées par la navigation au clavier fléchée de `TableViewport` et exclues des compteurs de pagination tout en préservant les indices de page d'origine dans les callbacks de ligne) et `loading` (voir `TableProps`). `Table` et `AdminDataTable` utilisent tous deux un `TableViewport` borné et focalisable au clavier, doté d'un `scrollLabel` localisable.
La pagination reste en dehors de la zone de défilement et s'adapte à la largeur du conteneur (en masquant le sélecteur de lignes par page lorsque `onRowsPerPageChange` est omis, en dédupliquant la taille de page active et en réinitialisant le focus itinérant du menu de pagination à sa réouverture) ;
`maxHeight` limite les lignes. Les cellules d'en-tête fixes utilisent une surface de thème opaque.
Les lignes dotées de `onRowClick` acceptent les touches `Enter` et `Space` sans répétition lorsque la ligne elle-même est focalisée (en ignorant le maintien de touche `event.repeat`) ; les événements clavier provenant de contrôles interactifs imbriqués (y compris `[role="combobox"]` et `[role="option"]`) conservent leur comportement d'origine.

Utilisez `TableColumn.minWidth` ou la prop `sx` du tableau pour garder des colonnes lisibles. `AdminDataTable` accepte `minWidth` pour le tableau et `ColumnDef.minWidth` pour les colonnes individuelles. Pour un tableau MUI composé, réutilisez directement le même viewport :

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Conservez la pagination en dehors de `TableViewport`. Celui-ci fournit la zone de défilement, et non les données de lignes, le tri ou une seconde implémentation de pagination.

Pour les comparaisons numériques sur plage partagée où les utilisateurs de lecteurs d'écran et les lecteurs voyants ont besoin des valeurs exactes à côté des marqueurs visuels, `@omnitron-dev/prism/components/table` (également réexporté depuis `@omnitron-dev/prism/components` et la racine) exporte `ComparisonScale` (avec `ComparisonScaleProps` et `ComparisonScaleRow`) :

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` génère un élément natif `<table>` avec des en-têtes de ligne, une piste de graphique à points SVG décorative (`aria-hidden="true"`) et des valeurs `<bdi>`. Chaque ligne utilise l'une des quatre formes de marqueur distinctes (`'circle' | 'square' | 'diamond' | 'triangle'`) ; `0` s'affiche au début de la plage, `null` affiche `missingLabel` (`'—'` par défaut) sans marqueur, et des bornes invalides, des identifiants en double, des formes non prises en charge ou des valeurs hors plage lèvent une erreur `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (également réexporté depuis `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` et `@omnitron-dev/prism`) fournit un tableau d'administration paginé côté serveur, triable et sélectionnable, construit sur `TableViewport` avec une séparation explicite des états de lecture afin que les lignes obsolètes et les totaux prématurés ne fuient jamais lors d'un changement de requête ou d'autorisation.

| État | Props | Comportement affiché |
| --- | --- | --- |
| Premier chargement ou changement de portée | `loading={true}` (prioritaire sur `refreshing`) | Définit `aria-busy="true"` sur le tableau, affiche un libellé `role="status"` (`loadingLabel`, par défaut `'Loading data…'`) en dehors du tableau occupé, affiche des lignes squelettes `aria-hidden` et masque les lignes précédentes, `loadError`, `renderExpanded`, `bulkActions` et `TablePagination` (supprimant ainsi les totaux prématurés `0–0 of 0`). |
| Actualisation de la même page autorisée | `refreshing={true}` avec `data` confirmées (`loading={false}`) | Définit `aria-busy="true"`, annonce `refreshingLabel` (par défaut `'Refreshing data…'`, passant proprement à la ligne sur les fenêtres étroites) en dehors du tableau, maintient les lignes et la plage courantes visibles en lecture seule, désactive le tri, la sélection, la navigation clavier dans `TableViewport` et la pagination (fermant immédiatement tout menu portail de lignes par page ouvert via `<TablePagination key={busy ? 'pending' : 'ready'}>`), masque `bulkActions` et `loadError` partiel, applique `inert` sur `<tbody>`, affiche les lignes de détail dépliées comme éléments frères plats `<TableRow key="detail:...">` (de sorte que déplier, replier ou trier des lignes préserve les contrôles focalisés et les modifications non enregistrées sans remonter la ligne principale), replace le focus clavier depuis une ligne à clé, une ligne de détail dépliée à clé (`rowKey` ou `row.id != null` / `data-keyed`, en conservant les lignes interactives à `tabIndex={-1}`), un contrôle d'en-tête désactivé (`<StyledTableHead>`) ou une action groupée qui disparaît vers `TableViewport` (`[role="region"]`) — tout en laissant la restauration du focus aux boîtes de dialogue portails ouvertes depuis les actions groupées — puis restaure le focus sur ce nœud DOM exact après une actualisation propre (en annulant la restauration en cas de changement de pagination/tri, d'interaction utilisateur ou de ligne manquante), et bloque l'activation par pointeur, clic, changement, soumission et clavier depuis les **portails React** à l'intérieur des cellules ou lignes dépliées (en laissant `Tab` et `Escape` actifs pour déplacer le focus et fermer). |
| Actualisation sans lignes exploitables | `refreshing={true}` avec `data={[]}` | Affiche uniquement le statut `refreshingLabel` et les squelettes `aria-hidden` ; masque `emptyMessage`, `loadError`, la pagination et `Previous page`. |
| Requête vide confirmée | `data={[]}`, `total={0}`, `!loading && !refreshing`, sans `loadError` | Affiche `<EmptyIcon />` et `emptyMessage` (`role="status"`), sans plage de pagination et avec des en-têtes de tri simples non interactifs. |
| Page suivante vide | `data={[]}`, `total > 0`, `!loading && !refreshing`, sans `loadError` | Annonce `paginationLabels.emptyPage` (par défaut `'No rows on this page'`) et affiche un bouton focalisable `Previous page` (`paginationLabels.previousPage`) lorsque `page > 0`, sans plage trompeuse. |
| Échec de lecture | `loadError` non vide, `!loading && !refreshing` | Avec `data={[]}` : affiche `loadErrorLabels.empty` (`'Could not load this data'`) + le détail de l'erreur, supprime `emptyMessage` et la pagination, et garde `Previous page` activé lorsque `page > 0`. Avec `data.length > 0` : affiche une bannière d'avertissement (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) au-dessus des lignes existantes. |

`AdminDataTable` ne conserve aucun cache interne des pages précédentes. Passez `viewportRef` (`Ref<HTMLDivElement>`) pour référencer la zone de défilement persistante `TableViewport` (à l'exclusion de la pagination) à travers les états de chargement, d'actualisation, vide et d'erreur — par exemple comme `fallbackFocusRef` d'une superposition lorsqu'une ligne d'ouverture quitte le tableau alors qu'un tiroir de détail est ouvert. À l'intérieur d'un `TableViewport` à défilement horizontal, les contrôles `:focus-visible` (`button`, `a[href]`, `[role="button"]`) dont la boîte ou l'anneau de focus est rogné sur l'un des bords horizontaux défilent horizontalement dans la vue (`behavior: 'instant'`, en LTR comme en RTL) sans faire défiler la page ni déplacer à nouveau le focus (ce qui est ignoré pendant la restauration programmatique du focus après actualisation). Sa barre d'outils d'actions groupées utilise un retour à la ligne flex avec `marginInlineEnd: 'auto'` sur le compteur de sélection et `scrollMarginBlock: '6px'` sur la barre d'actions groupées et les contrôles de pagination afin que les actions groupées passent à la ligne proprement en LTR et en RTL à `320px` et à une taille de texte de 200 % sans rogner les anneaux de focus ; de plus, effacer la sélection, supprimer toutes les lignes ou actualiser renvoie le focus d'un bouton d'action groupée supprimé vers `TableViewport`, sauf si le focus a été déplacé ailleurs. Son contrôle de pagination masque le sélecteur de taille de page lorsque `onPageSizeChange` est omis, déduplique le `pageSize` actif, réinitialise le focus du menu à sa réouverture, ferme les menus de taille de page ouverts si une lecture les interrompt, replace le focus d'une pagination déclenchée au clavier sur `TableViewport` pendant `busy`/`loading`, et restaure le focus sur le bouton de pagination correspondant une fois que la page demandée arrive (ou sur le bouton **Previous page** de la page vide lorsqu'une page ultérieure devient vide). N'activez `refreshing` **que** lorsque l'utilisateur authentifié, les permissions, l'espace de travail, les filtres, le tri et la page sont inchangés. Dès que l'un de ces éléments change, effacez les `data`, `total`, `selectedKeys`, menus de ligne ouverts et `loadError` précédents, définissez `loading={true}` et ignorez les réponses tardives des requêtes obsolètes.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="fr" />

Wrapper ApexCharts avec des valeurs par défaut adaptées au thème.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` fusionne vos surcharges dans les valeurs par défaut du thème Prism
(couleurs, quadrillages, infobulles, polices). Passez toujours par ce hook
plutôt que de transmettre des options ApexCharts brutes — cela garantit la
cohérence du thème.

L'entrée autonome `components/chart` maintient les graphiques hors du barrel
principal des composants d'une application. La bibliothèque de tracé se charge de
manière paresseuse. Les hauteurs numériques réservent l'espace du graphique
pendant le chargement ; le wrapper peut rétrécir dans des espaces de travail
flex/grid. Les infobulles et les légendes héritent du thème actif, y compris des
préfixes de variables CSS personnalisés. `prefers-reduced-motion` désactive les
animations même si l'appelant les active.

Pour les séries temporelles opérationnelles, utilisez des lignes droites, des
unités explicites et des étiquettes horaires locales/UTC. `ChartSeries` accepte
`Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` et
`Array<{ x: string | number; y: [number, number] | null }>` (pour les intervalles
`rangeBar` et `rangeArea`, tandis que `number[]` au niveau racine reste
numérique pour les graphiques en secteurs/anneau). Utilisez `null` (`y: null`)
pour les échantillons manquants ; ne les remplacez pas par zéro et ne reliez pas
les longs intervalles vides. Fournissez un nom accessible (`role="img"`,
`aria-label`) ainsi qu'une alternative tabulaire lorsque les valeurs exactes
comptent. Les contrôles de sélection doivent être des boutons ordinaires
utilisables au clavier en dehors de l'image. `ChartLegends` passe les
étiquettes longues à la ligne.

Valeurs `type` prises en charge : `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Il n'existe pas de type `column` — utilisez `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="fr" />

Les diapositives sont passées en tant qu'**enfants** (et non via une prop tableau `slides`) :

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Type | Par défaut |
| ---- | ---- | ---------- |
| `children` | `ReactNode` (diapositives) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="fr" />

Pilotez l'état d'ouverture et d'index avec `useLightbox`, puis décomposez
`getLightboxProps()` sur `<Lightbox>` (qui prend un tableau `slides`). Il n'y a
pas de prop `controller` :

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Navigation au clavier (flèches, Échap), contrôles de zoom, vignettes,
compteur, boutons de téléchargement/partage optionnels.

### Sélecteur de point sur carte {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="fr" />

Choisissez un point sur la couche GeoJSON locale, déplacez la carte ou effacez la sélection. L'exemple s'exécute avec le worker cartographique fourni et ses propres données.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="fr" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Ajoute : un conteneur à ratio d'aspect via `ratio` (sans décalage de mise en page),
une solution de repli en cas d'erreur (URL `fallbackSrc` ou ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, affiché même lorsque
`fallback` est visible ou que `src`/`srcSet` sont vides), le chargement paresseux
par défaut (désactivable avec `disableLazy`) et un `placeholder` de chargement
optionnel. (`ratio` est le nom de la prop — et non `aspectRatio`.) Les mises à
jour de source (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) font
progresser une génération de rendu interne qui remonte l'élément `<img>`
sous-jacent de manière synchrone et ignore les rappels `onLoad`/`onError`
obsolètes issus de requêtes remplacées, évitant ainsi les flashs de pixels
obsolètes lors de transitions rapides `A → B → A`.

Pour les surfaces interactives d'envoi ou de modification d'avatar ou de
bannière, importez `<ImageAction>` (aux côtés de `Image` et `ImageWithDefault`)
depuis `@omnitron-dev/prism/components/image` :

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` enveloppe `<Image>` dans un unique `ButtonBase` accessible doté
d'une icône `CameraIcon` centrée (`dimEmpty`, `open`, `dragging`, `disabled`,
`fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`) ; conservez
toute action de suppression sous forme de bouton frère plutôt que d'imbriquer
des éléments interactifs à l'intérieur.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="fr" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Chaque étiquette a la forme `{ id, name, slug, postCount, … }` ; le nuage
dimensionne les étiquettes proportionnellement à `postCount`. `variant="list"`
affiche plutôt une liste classée. `onTagClick` reçoit l'objet étiquette complet.

## Navigation {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="fr" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ---------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Le fil d'Ariane |
| `heading` | `string` | — | Titre de page au-dessus du fil d'Ariane |
| `activeLast` | `boolean` | `false` | Garder le dernier élément cliquable |
| `backHref` | `string` | — | Affiche une flèche de retour avant le titre |
| `action` | `ReactNode` | — | Emplacement d'action à droite |
| `linkComponent` | `ElementType` | — | Composant `Link` du routeur pour la navigation côté client |

Passez `linkComponent` (par exemple le composant `Link` de react-router) pour
conserver la navigation du fil d'Ariane côté client. Donnez aux éléments
ancêtres de véritables destinations et laissez la page courante sans `href`. La
page courante est annoncée avec `aria-current="page"`. Les liens de retour, de
fil d'Ariane et de débordement replié imposent une taille de cible interactive
d'au moins `24 × 24` px. Ce site inclut le correctif Prism qui maintient les
deux niveaux lisibles dans le thème actif avant l'hydratation.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="fr" />

Menu déroulant. S'associe à `<IconButton>` ou à tout autre déclencheur :

`<Menu>` est piloté par configuration — passez `items` (un tableau
`MenuItemDef[]`) et gérez l'état d'ouverture et d'ancrage avec le hook
`useMenu`. Il n'y a pas de composants enfants `<MenuItem>` / `<MenuDivider>` :

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Forme d'un élément : `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Une variante `<ContextMenu>` est également exportée pour les menus contextuels (clic droit).

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="fr" />

Menu déroulant multicolonne pour les sites à navigation profonde. Il est piloté
par configuration — passez un tableau `data` (il n'y a pas de composant enfant
`<MegaMenuColumn>`). Utilisez `MegaMenu` (automatique) ou les variantes
explicites `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` :

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="fr" />

Cartes compactes pour les hubs de navigation. `<NavCard>` navigue via
`to` + `linkComponent` (et non `href`) ; `icon` est un `ReactNode`.
`<NavCardGrid>` passe automatiquement à la ligne en fonction de `minTileWidth`
(et non d'un nombre fixe de `columns`) :

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="fr" />

Générateur de navigation latérale. Le composant `<DashboardLayout>` l'utilise en
interne ; vous pouvez aussi l'utiliser de façon autonome :

Piloté par une prop `data` — un tableau de sections, chacune contenant un
`subheader` optionnel et un tableau `items` (l'état actif est déduit
automatiquement du routeur) :

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

Passez directement des éléments d'icônes React, ou passez des clés d'icône sous
forme de chaînes accompagnées d'une table
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (sans
`render.navIcon`, les clés textuelles sont affichées telles quelles).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sont les variantes de mise en page explicites.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="fr" />

Barre de chargement en haut de page — s'affiche pendant les transitions de
route. Fournissez-lui le `pathname` courant (et éventuellement `search`) depuis
le routeur ; elle se termine lorsqu'ils changent :

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (100 ms par défaut) évite les scintillements lors des transitions rapides.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="fr" />

`<Stepper>` est piloté par configuration — passez un tableau `steps` (il n'y a
pas de composant `<Step>` séparé) :

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Horizontal par défaut ; passez `orientation="vertical"` pour un assistant
latéral. `StepperActions` + `useStepper` prennent en charge le câblage
suivant/précédent/réinitialisation.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="fr" />

Il n'y a pas de composant `<Tab>` séparé. Passez soit un tableau `tabs` d'objets
`{ value, label, content }`, soit composez avec des enfants `<TabPanel>` —
`<Tabs>` construit la barre d'onglets à partir de `value` / `label` de chaque
panneau et affiche le panneau actif. `onChange` reçoit directement la nouvelle
valeur.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

Le hook `useTabs` gère pour vous l'état de la valeur active lorsque vous en avez
besoin à l'extérieur du composant. Les surcharges de thème `MuiTab` de Prism
appliquent un contour de focus clavier intérieur (`outlineOffset: -4`) sur
`:focus-visible` / `.Mui-focusVisible` afin que les anneaux de focus restent
intacts à l'intérieur des barres d'onglets défilantes (`.MuiTabs-scroller`) aux
deux extrémités sans modifier les zones cliquables.

Les onglets non contrôlés sélectionnent un élément activé. Si tous les éléments
sont désactivés, aucun panneau n'est actif. Les onglets contrôlés dont la valeur
`value` est absente ou désactivée laissent également tous les panneaux en ligne
inactifs. Pour un aperçu en lecture seule ou une vue en attente d'hydratation,
conservez la sélection dans l'état contrôlé `value` et `onChange` tout en
rendant le contenu initial en dehors de la barre d'onglets désactivée (ou via un
`panelId` externe) ; l'activation des onglets active alors cette sélection.
Passez `panelId` sur un `TabItem` pour lier un onglet à un panneau externe
lorsque `content` est omis, et définissez `compactBelow` (`Breakpoint | number`)
pour mesurer l'emplacement flex de la barre d'onglets (hors `action`) via
`ResizeObserver` et basculer vers un `NativeSelect` en dessous du seuil — en
transférant proprement le focus lors du changement de mode, en préservant la
sélection sans déclencher `onChange`, et en basculant les rôles des panneaux
vers `role="region"` (les onglets fermables restent des onglets à toutes les
largeurs).

Pour des onglets fermables individuellement, définissez `closable: true` sur
chaque élément et fournissez `onClose(value)`. L'icône de fermeture fait partie
de l'onglet concerné, et la touche **Suppr** demande la fermeture lorsque
l'onglet a le focus. Cliquer sur fermer ne sélectionne pas un onglet inactif.
`closeDisabled` suspend la fermeture tout en laissant la sélection disponible ;
`closeLabel` fournit un nom accessible localisé. Les mêmes options fonctionnent
sur les enfants `TabPanel`. La fermeture est une demande : l'appelant gère la
confirmation et la suppression, ainsi que la sélection en mode contrôlé. Le
focus se déplace vers l'onglet suivant disponible après la suppression, ou vers
l'onglet précédent lors de la fermeture du dernier — uniquement si le focus est
resté sur l'onglet en cours de fermeture ou sur `document.body`. Déplacer le
focus ailleurs (ou annuler une fermeture différée) annule la restauration de
focus en attente afin qu'une suppression ultérieure ne vole jamais le focus.
Lorsque tous les onglets sont supprimés, l'appelant doit placer le focus sur
son contrôle de création ou sur une autre action logique suivante. Par défaut,
les onglets restent non fermables.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="fr" />

Enveloppez le contenu dans `<ScrollSpyProvider>`, marquez chaque région suivie
avec `<ScrollSpySection id="…">`, et lisez la section visible à l'écran depuis
le hook `useScrollSpy()` (`activeId`) pour piloter votre propre navigation. Il
n'existe pas de widget de navigation tout-en-un `<ScrollSpy items={…}>` :

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Suit la section actuellement visible via `activeId`. Utilisé par les pages de
documentation.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="fr" />

Ramène la fenêtre tout en haut à chaque changement de route — passez le
`pathname` courant depuis le routeur :

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Cela réinitialise le défilement lors de la navigation — ce n'est pas un bouton
flottant « retour en haut ». Pour cela, consultez le hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="fr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Mise en forme multi-navigateurs du défilement natif. Sur un pointeur fin, le
curseur est transparent au repos et apparaît au survol du conteneur ou lors
d'un focus clavier à l'intérieur. Sa visibilité ne modifie pas la taille de la
zone de défilement. La saisie tactile et le mode de couleurs forcées conservent
les contrôles natifs visibles.

`autoHide` vaut `true` par défaut ; définissez `autoHide={false}` pour un
curseur persistant. `hideScrollbar` masque explicitement la barre tout en
préservant le défilement. La base CSS partagée confère le même comportement aux
régions de débordement imbriquées.

## Saisie et formulaires {#input--form}

### `Field` (espace de noms : `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="fr" />

`Field` est un **espace de noms** de champs intégrés à react-hook-form —
vous utilisez `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
et non un élément `<Field>` polymorphique unique. Chaque champ lit son état
depuis le `FormProvider` de react-hook-form englobant à partir de `name` :

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Les membres disponibles incluent notamment `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect` et `Field.Editor`.

Chaque champ texte étend les props de `TextField` de MUI et ajoute :

| Prop | Type | Remarques |
| ---- | ---- | --------- |
| `name` | `string` | Associe le champ à react-hook-form (obligatoire) |
| `rules` | `RegisterOptions` | Règles de validation react-hook-form propres au champ |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Héritées de `TextField` de MUI |

Lorsque vous enveloppez le formulaire dans [`<SchemaProvider>`](./forms.md),
les messages du schéma Zod sont automatiquement transmis aux champs (avec prise en charge i18n) ;
`rules` permet de les surcharger champ par champ.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="fr" />

Une petite pastille d'état ou de catégorie (et non une balise HTML `<label>` de formulaire).
Utilisez `color` + `variant` pour les badges de statut ; `StatusLabel` et
`BooleanLabel` sont des préréglages :

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Le point d'entrée isolé est `@omnitron-dev/prism/components/label`. Les variantes sont
`soft` (par défaut), `filled`, `outlined` et `inverted`. Les étiquettes `soft` colorées
calculent leur contraste par rapport à leur remplissage translucide composé sur la surface
`paper` du thème, plutôt que sur la seule couleur `paper`. Elles sélectionnent un ton
offrant au moins un contraste de 4,5:1 pour le petit texte, en recourant si nécessaire
à l'échelle tonale étendue de Prism. Cela prend également en charge les préréglages ayant
des rôles tonaux inversés en mode sombre. Les étiquettes `inverted` utilisent leur surface
blanche pour cette comparaison.

Les couleurs restent liées aux variables CSS du thème et au préfixe personnalisé. Les palettes
MUI standard sans ton approprié, ou les couleurs de marque qui ne peuvent être résolues que par
le navigateur, basculent vers le texte sémantique. `sx` permet de surcharger la présentation ;
lorsque vous modifiez la surface ou la couleur du texte, vérifiez le contraste obtenu. Conservez
un état textuel explicite en complément de la couleur et utilisez des tailles de texte lisibles
dans les visualisations mises à l'échelle.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="fr" />

Champ de recherche avec debounce et bouton d'effacement :

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Lorsque `debounce > 0`, `onChange` se déclenche après ce délai en ms une fois que
l'utilisateur a cessé de saisir (il reçoit la chaîne brute) — ce qui vous évite
de câbler `useDebounce` à chaque point d'appel. Un bouton d'effacement est intégré.
`aria-label` nomme le champ indépendamment de son placeholder ;
`clearTooltip` nomme le bouton d'effacement.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="fr" />

`<DateRangePicker>` est une boîte de dialogue pilotée par le hook
`useDateRangePicker` — déstructurez la valeur de retour du hook sur le composant
(les dates sont des valeurs Day.js) :

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` vaut `'input'` (par défaut) ou `'calendar'` ; passez
`translations` pour localiser la boîte de dialogue (y compris `loading`, `loadError` et
`retry` pour le bundle `@mui/x-date-pickers` chargé à la demande lors de la première
ouverture — Échap et Annuler restent actifs pendant le chargement, Appliquer attend que
les champs soient chargés et validés, et un échec de chargement affiche une bannière
`role="alert"` dotée d'un contrôle Réessayer). Un composant `<DateRangeInput>` (le
formulaire en ligne à deux champs, ouvrant la boîte de dialogue avec Entrée ou Espace et
synchronisant les mises à jour externes de `startDate`/`endDate` même pendant le
chargement) est également exporté.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="fr" />

Pour les saisies de durée (TTL, délais d'expiration). La valeur est une durée
**en secondes** (`null` = permanent/indéfini) :

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` reçoit un `number | null` (en secondes). Les valeurs personnalisées exigent un
entier compris dans `1..9999` (`/^\d+$/`) ; les brouillons vides, nuls, négatifs,
décimaux, en notation scientifique ou hors plage restent invalides sans émettre `onChange` —
ni la perte de focus ni le changement d'unité de temps ne réactivent une ancienne valeur valide.
Les brouillons invalides affichent un message visible `role="alert"` lié via `aria-describedby`,
définissent la validité de contrainte native via `setCustomValidity` (bloquant la soumission
du formulaire avec `Enter`) et notifient `onValidityChange?: (valid: boolean) => void` de façon
synchrone afin que les formulaires et boîtes de dialogue parents puissent désactiver la
confirmation tant que la valeur est `false`. Les mises à jour renvoyées par le parent maintiennent
le mode personnalisé éditable même lorsque le nombre de secondes correspond à un préréglage,
tandis qu'un changement externe de `value` remplace le brouillon sans arrondir les valeurs non
représentables (par exemple, `1.5` heure affiche `1.5` et signale `onValidityChange(false)`
jusqu'à correction ou sélection d'un préréglage).

Le sélecteur d'unité utilise le `Select` à réinitialisation de focus de Prism (de sorte
qu'annuler avec `Escape` puis rouvrir réinitialise le focus mobile sur l'option active) avec
un dimensionnement réactif `min(...)` et `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`
afin que les longs libellés d'unité traduits et les messages de validation `role="alert"`
passent proprement à la ligne à `320px` et à une taille de texte de 200 % sans débordement
horizontal. Le groupe de préréglages porte `aria-label={labels?.title ?? 'Duration'}`, et le
retour à la ligne flex basé sur `rem` évite que les contrôles soient tronqués. Passez `labels`
(`DurationPickerLabels`) pour localiser les intitulés des préréglages (`presets`), les libellés
d'unités personnalisées (`hours`, `days`, `weeks`, `months`), les noms accessibles des champs
(`amount`, `unit`) et le message de validation (`invalidAmount`, par défaut
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="fr" />

Liste déroulante de pays ISO 3166 avec drapeaux et recherche. Elle est
**sans assets embarqués** — le consommateur fournit la liste `options` (et
éventuellement un résolveur `getFlagSrc`) ; Prism n'embarque aucune donnée
de pays :

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

La valeur et le changement correspondent au code ISO 3166-1 alpha-2 en minuscules (passez `null`
pour effacer, ainsi que `worldwideValue` / `worldwideLabel` en option pour une entrée mondiale).
À l'intérieur du sélecteur, chaque nom de pays est annoncé **une seule fois** à partir de la
valeur du champ et du texte visible de l'option (les conteneurs du drapeau et du globe portent
`aria-hidden="true"` avec `alt=""`), les libellés d'option passent proprement à la ligne
(`overflowWrap: 'anywhere'`) à `320px` et à une taille de texte de 200 %, et les codes ISO
utilisent le contraste `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="fr" />

Éditeur de texte riche basé sur TipTap et moteur de rendu en lecture seule. La
prop `toolbar` accepte un **préréglage** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou une configuration explicite
`{ items: [...] }` — et non un tableau nu :

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Les modifications sont transmises de manière synchrone lors de la transaction de l'éditeur ; appliquez le debounce sur la persistance coûteuse ou les aperçus côté hôte, et non sur le brouillon faisant autorité.
Les éléments de barre d'outils désactivés transmettent `disabled` directement à `ButtonBase` afin
que les commandes indisponibles soient ignorées lors de la navigation par Tab et ne puissent pas être activées ;
`useToolbarState` évalue `canUndo` et `canRedo` indépendamment afin qu'une pile d'annulation
vide ne désactive jamais le rétablissement.

Pour alléger les bundles lorsqu'une route n'a pas besoin de coloration syntaxique ni d'édition :

- Importez `Editor` depuis `@omnitron-dev/prism/components/editor/plain` pour obtenir les
  mêmes préréglages de barre d'outils et des blocs de code éditables simples (en préservant
  l'attribut de langage du bloc de code) sans embarquer les grammaires lowlight ni le sélecteur
  de langage.
- Importez `TipTapRenderer` et `registerTipTapNode` depuis
  `@omnitron-dev/prism/components/tiptap-renderer` pour l'affichage en lecture seule
  sans inclure les dépendances de l'éditeur.

Le format de stockage est le document JSON de TipTap — portable entre
l'édition et la lecture, indexable pour la recherche plein texte et plus sûr que du HTML brut.
(L'export du moteur de rendu s'appelle `TipTapRenderer` — notez le T majuscule.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="fr" />

Utilisez ce point d'entrée dédié pour afficher des documents TipTap enregistrés, du Markdown ou du HTML. Importez la feuille de style une seule fois dans le point d'entrée de l'application si le contenu inclut du code coloré. Le moteur de rendu sélectionne le format d'après le contenu reçu.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props : `content`, `compact`, `className`, `sx`,
`markdownComponents` et `routerLinkComponent` (passez un `Link`
lié au routeur pour conserver la navigation interne côté client).

Pour afficher du Markdown et du HTML assaini sans grammaires de coloration syntaxique,
importez `MarkdownView` (avec `MarkdownProps`) depuis
`@omnitron-dev/prism/components/markdown-view` — il exécute `rehypeRaw` →
`rehypeSanitize` → les `rehypePlugins` personnalisés et prend en charge `embeddedMedia="text"`
ainsi que l'option `math` (chargeant KaTeX à la demande avec
`@omnitron-dev/prism/components/research/styles.css` pour `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` et les blocs délimités `math`/`latex`/`tex`, tout en protégeant
les montants monétaires comme `\$5` et en copiant un TeX propre dans le presse-papiers)
tout en omettant `rehype-highlight` (`Markdown` dans `content-renderer` enveloppe
`MarkdownView` avec la coloration syntaxique et partage la même prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="fr" />

Palette de commandes de style `Cmd+K`. Elle gère elle-même son état d'ouverture via
`triggerKey` (par défaut `'k'` + la touche méta de la plateforme) — passez simplement
`actions` :

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Chaque action a la forme `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Recherche floue sur `title` + `keywords` ; touches
fléchées + Entrée ; Échap ferme la palette. Passez `open` / `onOpenChange` pour
le mode contrôlé.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="fr" />

Barre d'outils de filtrage placée au-dessus des tableaux d'administration — types de filtres
`search`, `select`, `multi-select`, `date-range`, `boolean` et `number-range`.
L'état est centralisé : déclarez `filters` (un tableau `FilterConfig[]`), conservez
un unique objet `values` et mettez-le à jour via un seul `onChange` :

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Chaque filtre a la forme `{ key, type, label, options?, … }`. Le module
exporte également `AdminDataTable`, `StatusChip` et `AmountCell` pour les
vues tabulaires d'administration (ou importez `AdminDataTable` seul depuis
`@omnitron-dev/prism/components/admin-filters/admin-data-table` et `StatusChip`
seul depuis `@omnitron-dev/prism/components/admin-filters/status-chip` pour exclure
la barre de filtres complète et le barrel d'icônes du chunk d'une route). Passez
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) sur
`AdminDataTable` pour localiser les cases à cocher de sélection de lignes et les
annonces de sélection. (Il n'existe ni export `<AdminFilters>` ni
enregistrement intégré en tant que vue.) Les contrôles passent à la ligne dans la
largeur disponible. Un filtre `search` s'étend pour occuper l'espace libre ; les
contrôles de sélection et de plage se rétractent avant de pouvoir déborder. Utilisez
un seul champ de recherche avec debounce par barre d'outils — les saisies en attente
de debounce sont liées à leur `searchKey`, de sorte que changer de champ de recherche,
recevoir des mises à jour externes de `values` ou appeler `reset` annule immédiatement
les saisies obsolètes en attente, les soumissions renvoyées en écho laissent intactes
les frappes plus récentes, et le déclenchement fusionne les dernières valeurs des filtres
hors recherche sans redémarrer le minuteur de debounce lors de rendus de filtres non liés.

Les plages de dates stockent `<key>From` et `<key>To` ; les plages numériques stockent
`<key>Min` et `<key>Max`. La mise à jour d'une plage de dates émet les deux bornes en
un seul `onChange`, en préservant les autres valeurs de filtre. Passez `dateRangeTranslations`
et `dateRangePickerTranslations` sur `<FilterToolbar>` pour localiser les champs `date-range`
et les popovers de calendrier ; un `placeholder` propre à une entrée `date-range` surcharge
le placeholder partagé de plage de dates. Les puces à bascule `boolean` exposent `aria-pressed`
et passent proprement à la ligne via `multilineChipSx` (`minHeight: '2rem'`), tandis que les
filtres `number-range` rendent un `<fieldset>`/`<legend>` sémantique avec une grille auto-fit
de champs `min`/`max` (`aria-label="<label> min"` / `"<label> max"`) qui restent lisibles à
`320px` et à une taille de texte de 200 %. Une plage partielle, y compris zéro numérique, compte
comme active et peut être réinitialisée. `onReset` permet à l'hôte de restaurer ses propres
valeurs par défaut.

## Mise en page et utilitaires {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="fr" />

Panneau latéral — gauche, droite, haut, bas :

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Utilisez `width` pour les ancrages à gauche ou à droite et `height` pour le haut ou le bas
(il n’existe pas de prop `size` prédéfinie). Variantes via la prop `variant` :
- `temporary` (par défaut) — s’affiche en superposition et se ferme au clic sur l’arrière-plan
- `persistent` — repousse le contenu
- `permanent` — toujours visible

Les tiroirs temporaires définissent automatiquement `aria-labelledby` sur le titre
`title` visible, sauf si vous fournissez `PaperProps['aria-label']` ou
`PaperProps['aria-labelledby']`. Passez `closeLabel` (par défaut `'Close drawer'`) pour
localiser le bouton de fermeture `44×44` de l’en-tête ; `transitionDuration={0}` est
appliqué automatiquement lorsque `prefers-reduced-motion: reduce` est actif. Passez
`returnFocusRef` et `fallbackFocusRef` (soit une référence unique, soit un tableau ordonné
de références tel que `[viewportRef, searchRef]`) pour déléguer la restauration du focus
à la fermeture à `useOverlayFocusReturn`, qui vérifie la visibilité par rapport à
`visualViewport`, aux ancêtres de défilement qui rognent l’affichage et aux éléments frères
qui se chevauchent avant de choisir la première cible visible.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="fr" />

Un conteneur de contenu en pile verticale (espacement de section cohérent `gap`,
`fill` optionnel). Il ne génère **pas** d’en-tête avec titre ou fil d’Ariane —
composez `<Breadcrumbs>` + un titre au-dessus, ou utilisez une mise en page. Pour le
fil d’Ariane, utilisez le composant autonome `<Breadcrumbs>` (ci-dessus) :

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Utilisez `DocSidebar` pour les pages et `DocSectionNav` pour les titres de la page
courante. Attribuez à chaque page un identifiant stable et un `href` afin qu’elle puisse
s’ouvrir dans un autre onglet. Passez l’identifiant de la page courante via `activeId`.
Pour un chapitre qui se contente de regrouper des sujets, fournissez ses `children` et
omettez `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Restaurer la page courante avant l’activation {#sidebar-position}

Avec une mise en page statique Lumen, `DocSidebar` enregistre automatiquement
l’initialiseur pour la page courante. Un index personnalisé peut adopter le même
comportement. Placez sa racine **à l’intérieur** d’un élément `nav` ou `aside`
défilable. Utilisez un titre et un identifiant du premier élément stables côté serveur
comme côté client.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen collecte un initialiseur par document. Il respecte le focus clavier, les cibles
de fragment dans la barre latérale et le défilement manuel du lecteur. Le hook serveur
renvoie un objet vide sans moteur de rendu collecteur ou lorsqu’il est désactivé.
Lorsque les scripts sont désactivés, le lien courant reste marqué et utilisable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="fr" />

`<Accordion>` est piloté par la configuration — passez un tableau `items` (il n’existe
pas de composant enfant `<Accordion.Item>`). Un seul panneau est ouvert par défaut ;
passez `multiple` pour autoriser l’ouverture simultanée de plusieurs panneaux :

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Structure d’un élément : `{ id, title, subtitle?, content, icon?, disabled? }`.
Un wrapper pratique `<SimpleAccordion>` est également exporté ; il attribue des
attributs `id` et `aria-controls` déterministes basés sur `useId()` sur
`AccordionSummary` tout en conservant intact tout `id` externe de lien profond entre
le SSR et l’hydratation.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="fr" />

Le module `animate` exporte `AnimateBorder` — une `Box` dotée d’une bordure dégradée
animée — ainsi que `MotionLazy`, un fournisseur qui charge paresseusement les
fonctionnalités de framer-motion (il n’existe pas de wrapper d’entrée générique
`<Animate type="fade-up">`) :

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="fr" />

Intègre un SVG et lui applique une couleur via un masque CSS (utilise `currentColor`
par défaut — passez n’importe quelle couleur CSS, par exemple un jeton de thème via
`sx`) :

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Vous permet de teinter des icônes sans exporter de copies par couleur.

### Tiroir des paramètres — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="fr" />

Tiroir de paramètres intégré à l’application (mode de thème, mise en page, jeu de
couleurs). Enveloppez l’application dans `<SettingsProvider>`, montez `<SettingsDrawer>`
une seule fois et ouvrez-le via le hook `useSettingsDrawer` — il n’existe pas de
composant unique `<Settings>` avec des props `open`/`onClose` :

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

L’état est géré par le store de paramètres Prism (`useSettingsStore` depuis
`@omnitron-dev/prism/state`) — persisté dans `localStorage`. Passez `labels` sur
`<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`,
`mode`, `colorMode`, `light`, `dark`, `system`) pour localiser le titre du tiroir
(relié à `aria-labelledby` du composant Paper), les contrôles du panneau et les noms
des modes de thème.

### Journal des modifications — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="fr" />

Affiche un fil des modifications (il n’existe pas de composant `<Changelog>` unique —
composez un `<ChangelogTimeline>` avec des enfants `<ChangelogEntry>`) :

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Accessibilité — dans l’ensemble du catalogue {#accessibility--across-the-catalog}

Chaque composant interactif :

- **Gestion du focus** — `useFocusTrap` dans les modales et tiroirs,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) à la fermeture.
- **Navigation au clavier** — complète pour les menus, onglets,
  assistants par étapes, la palette de commandes et la visionneuse.
- **Rôles ARIA** — attributs `role` / `aria-*` conformes.
- **Texte pour lecteur d’écran** — utilitaire de style `srOnly`, `SkipLink` et
  `announceToScreenReader` (`@omnitron-dev/prism/core`) pour les boutons contenant
  uniquement une icône et les indicateurs d’état.
- **Mouvement réduit** — les animations respectent `prefers-reduced-motion`.

Les boutons, champs de saisie et sélecteurs héritent du socle d’accessibilité de
MUI v9, conforme par défaut au niveau WCAG 2.1 AA.

## Références (React 19) {#refs-react-19}

Chaque composant Prism expose son élément DOM sous-jacent via la prop standard `ref`.
React 19 transmet `ref` directement dans les props — il n’y a **aucun wrapper
`forwardRef`** à traverser, et les sites d’appel consommateurs n’ont pas non plus
besoin de `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Les composants qui exposent un handle impératif attachent le type du handle via un
champ `ref?: Ref<HandleType>` dans leur interface de props — une ergonomie d’appel
identique, sans le formalisme de `useImperativeHandle` côté consommateur.

## Props de slot MUI v9 {#mui-v9-slot-props}

Pour les composants dotés de slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …),
Prism réexporte l’API `slotProps` de MUI v9. Les anciennes formes `InputProps={…}` /
`InputLabelProps={…}` / `MenuProps={…}` fonctionnent encore pour la rétrocompatibilité,
mais émettent un avertissement de dépréciation en mode développement MUI v9 — migrez
vers `slotProps={{ input: { … } }}`, etc., à mesure que vous intervenez sur chaque
consommateur.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

La même migration s’applique à Tabs (`TabIndicatorProps` → `slotProps.indicator`),
Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) et Autocomplete
(`componentsProps` → `slotProps`).

## Importations des composants {#per-component-subpaths}

Utilisez le point d’entrée groupé des composants pour les contrôles ci-dessous.
L’[index des paquets](../../reference/api-index.mdx) répertorie les points d’entrée
dédiés aux fonctionnalités plus volumineuses, comme la carte et l’éditeur de recherche.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Également exportés {#also-exported}

Ces composants sont exportés depuis `@omnitron-dev/prism/components` et ne disposaient
pas d’entrée ici. Ils sont listés avec leurs véritables signatures plutôt qu’avec des
exemples inventés — ce qui manquait, c’est de mentionner leur existence.

### Listes et mise en page {#lists-and-layout}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Liste fenêtrée reposant sur `@tanstack/react-virtual`. Mesure les lignes au montage, ce qui permet aux **hauteurs variables de fonctionner** et à une ligne de se déployer sans casser le défilement. Gardez `getKey` stable et passez un nouveau tableau `items` lors d’un réordonnancement afin que les mesures de lignes mises en cache survivent aux défilements et aux rendus parents sans rapport. Définissez `maxHeight` lorsque le parent n’a pas de hauteur contrainte, par exemple dans un Dialog (applique `contain: 'content'` plutôt que `'strict'` afin que les zones d’affichage à hauteur automatique restent visibles). `onEndReached` mesure la distance réelle de défilement par rapport à `loadMoreThreshold` et se déclenche une fois par passage du seuil (puis à nouveau lorsqu’une queue ajoutée reste à portée) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Enveloppe chaque enfant direct dans une cellule de grille |
| `ContentRoot` | `div` stylisé | Le conteneur typographique dans lequel s’affiche le moteur de rendu de contenu |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigation documentaire](#doclayout) avec un rail compact optionnel |

### Contenu {#content}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (dans `@omnitron-dev/prism/components` et `content-renderer`) ajoute la coloration syntaxique ; `MarkdownView` est exporté **uniquement** depuis `@omnitron-dev/prism/components/markdown-view` (et non `@omnitron-dev/prism/components`) et effectue le rendu de Markdown + HTML assainis sans grammaires de coloration ; les deux acceptent `math` pour le chargement paresseux de KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un émoji issu d’un jeu sans charger le jeu de données du sélecteur (sous-chemin autonome `@omnitron-dev/prism/components/emoji` ; l’état d’échec SVG de Twemoji reste isolé par glyphe `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Drapeau de pays utilisé par `CountrySelect` / `Field.CountrySelect`. Pour un usage autonome, définissez un `alt` localisé (l’omettre revient à utiliser `code` en majuscules, tandis qu’un `alt=""` explicite garde l’icône décorative même avec `code`) ; si `src` est absent ou échoue au chargement, un drapeau nommé conserve `role="img"` et `aria-label` sur le `<span>` de repli contenant un SVG de globe `aria-hidden="true" focusable="false"`, et modifier `src` réinitialise l’état d’erreur |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` qui bascule sur une icône en cas d’échec de la source |

### Retours utilisateur et superpositions {#feedback-and-overlays}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerte intégrée dans le flux plutôt qu’en bordure de page. Pour les erreurs de formulaire, consultez la politique dans [Formulaires](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sans fournisseur — pour une surface qui n’a pas de `<PrismProvider>` au-dessus d’elle |
| `CustomPopover` | `{ … }` | La bulle contextuelle pour laquelle `usePopover()` est conçu |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatars superposés avec un compteur de dépassement |

### Graphiques {#charts}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Lignes de légende, utilisables indépendamment d’un graphique |
| `ChartLoading` | `{ sx, className, type }` | Squelette de chargement en forme de graphique |

### Composants internes de navigation {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` et `NavSectionMini`
constituent l’API de navigation et sont documentés ci-dessus. Les briques dont ils sont
assemblés — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sont
exportées afin qu’un projet puisse construire une forme de navigation que les quatre
préréglages ne couvrent pas. N’y recourez que dans ce cas ; les préréglages intègrent
le comportement d’accessibilité.

### Ailleurs {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` et `MapCoverageLayer` ont leur propre page :
[Cartes](./maps.md). Les champs `Field.*` se trouvent dans [Formulaires](./forms.md).

## Documents de recherche {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

`@omnitron-dev/prism/components/research` ajoute un pipeline préservant la source Markdown → document typé → React (et exporte le composant autonome `ResearchDiagram` prenant en charge `embeddedMedia?: 'inline' | 'text'` afin d'admettre des organigrammes strictement textuels avant le chargement de Mermaid, tout en conservant les moteurs autres que Mermaid sous forme de blocs source). Importez `@omnitron-dev/prism/components/research/styles.css` une seule fois. Il prend en charge GFM, les ancres de titres Unicode stables, les encadrés d'avertissement, les onglets, KaTeX et les diagrammes Mermaid stricts. `parseResearchMarkdown(source, documentId)` renvoie l'arbre du document, le plan des titres et les diagnostics ; les attributs des nœuds conservent les positions dans la source.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Utilisez `$...$` / `$$...$$` pour les formules mathématiques, un bloc délimité `mermaid` pour les diagrammes et un bloc délimité `prism` contenant `{"type":"quantity","version":1,"props":{"value":3}}` pour un widget enregistré. `:::note`, `:::warning` et `:::tabs` avec des `:::tab{label="..."}` imbriqués utilisent la syntaxe de directive. Les widgets personnalisés sont des composants React ordinaires appartenant à l'hôte, dotés d'une validation explicite et versionnée des props. La source ne peut ni importer de JavaScript, ni enregistrer de composants, ni accorder d'accès. Les registres appartiennent à chaque document et non à un état global du processus. `TipTapRenderer` expose également `nodeRenderers` et `inheritRegisteredNodes` ; les enregistrements globaux existants restent pris en charge par défaut, tandis que `ResearchDocument` désactive l'héritage.

Le HTML brut et les constructions non prises en charge restent inertes avec des diagnostics sur la source. Les moteurs de diagrammes non pris en charge conservent leur source ; Pintora n'est pas interprété comme du Mermaid. TeX s'exécute avec la confiance désactivée et des limites d'expansion et de taille. La source Mermaid ne peut pas modifier la configuration du moteur de rendu ; le SVG produit est assaini et affiché comme une image SVG isolée, préservant les styles de mise en page sans injecter de CSS contrôlé par le document dans la page. Les éléments actifs et les liens sont supprimés ; la frontière d'image du navigateur désactive les scripts et les ressources externes. Les changements de thème sont sérialisés. Les diagrammes sont centrés jusqu'à leur largeur naturelle et réduits jusqu'à 75 % sur les écrans étroits avant d'activer le défilement horizontal ; les moteurs de rendu personnalisés peuvent réutiliser `diagramMediaStyle(viewBox, fit)` et `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passez `sourceProfile="docusaurus"` lors du rendu de contenus utilisant des ancres de titres explicites `{#id}`, des liens vers des fragments avec espace de noms et des encarts de style Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, des encarts imbriqués avec des deux-points supplémentaires, des ouvertures littérales non appariées, des blocs délimités intacts dans du code, des formules mathématiques ou du HTML brut, ainsi que des encarts placés immédiatement après un commentaire HTML complet ou une balise `<div>` appariée simple). Pour le rendu de messages non fiables ou privés, `Markdown` de `@omnitron-dev/prism/components/content-renderer` et `MarkdownView` de `@omnitron-dev/prism/components/markdown-view` prennent en charge `embeddedMedia="text"` pour afficher la description des images tout en gardant les liens ordinaires cliquables. Les limites de source, d'AST, de blocs et d'arêtes bornent l'entrée acceptée, **et non le temps d'exécution** : Mermaid s'exécute sur le thread principal du navigateur. Les widgets appartenant à l'hôte doivent respecter indépendamment les politiques d'accessibilité, de ressources, de réseau et d'autorisations de l'hôte. Ce moteur de rendu assure la présentation, et non la vérification de preuves ni une sémantique de preuve propre au domaine. L'hôte est responsable de l'identité immuable des révisions, de la vérification des empreintes, de l'autorisation et de la publication. Les blocs inconnus ou en échec conservent leur source au lieu de se faire passer pour une vérification réussie.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Un éditeur scientifique orienté blocs reposant sur Tiptap/ProseMirror et sur le même contrat Markdown, mathématiques, diagrammes et widgets que `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` est intentionnellement initial, et non une chaîne contrôlée à chaque frappe. Remplacez la `key` React lors du chargement d'une autre édition ou lors de la réconciliation explicite d'un conflit. `onChange` reçoit un `ResearchSnapshot` synchrone et immuable (`format`, `blocks`, `getSource()`) ; une opération d'enregistrement n'attend pas une mise à jour différée par anti-rebond. Persistez le Markdown renvoyé, et non le JSON interne de ProseMirror. L'hôte gère les révisions, l'autorisation, les requêtes d'enregistrement, les conflits et la collaboration.

| Prop | Rôle |
| ---- | ---- |
| `initialSource` | Markdown initial. La source d'origine est conservée pour les blocs inchangés. |
| `onChange` | Instantané de transaction ; conservez le dernier instantané dans une ref afin d'éviter un nouveau rendu de toute l'application. |
| `ref` | `getSnapshot()`, `focus()` et `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Verrouille à la fois les contrôles et la surface éditable. |
| `maxSourceLength` | Limite de longueur de la source en unités de code UTF-16, bornée par la limite globale de l'analyseur de recherche. |
| `labels`, `previewLabels` | Libellés des contrôles de l'éditeur et de l'aperçu scientifique partagé. |
| `widgets` | Registre `ResearchWidgets` explicite et à portée dédiée. |
| `insertions` | Recettes de blocs supplémentaires `{ id, label, source, keywords? }` fournies par l'hôte. |
| `blockControls` | Affiche une gouttière contextuelle de bloc (par défaut `true`). Les raccourcis clavier restent disponibles lorsqu'elle est masquée. |
| `className`, `sx` | Personnalisation de la présentation compatible avec le thème. |

Tapez `/` dans un paragraphe vide pour ouvrir la palette d'insertion. Les titres, listes, listes de tâches, blocs de code, équations en ligne et tableaux GFM simples possèdent une structure éditable. Les équations en bloc, les diagrammes, les widgets enregistrés et la syntaxe non prise en charge conservent leur source sous forme de blocs atomiques dotés d'un aperçu scientifique et d'une boîte de dialogue de source. La gouttière contextuelle propose l'insertion et un menu de bloc sur le bloc survolé ou sélectionné. Faites glisser la poignée pour réordonner ; utilisez le menu sur les appareils tactiles. Ctrl/Commande + Alt + Haut/Bas déplace le bloc courant sans pointeur. Ces trois voies partagent des transactions ProseMirror basées sur l'identité, rejettent les identités obsolètes et préservent le curseur à l'intérieur d'un paragraphe déplacé. Chaque opération de bloc discrète constitue une étape d'annulation indépendante, séparée de la frappe adjacente. Les libellés `blockMenu` et `dragBlock` sont localisables. Une seule gouttière est montée pour le document ; le contenu scientifique n'est pas copié dans un second arbre DOM éditable. Les modifications du document entier et de la source d'un bloc sont des opérations explicites. Le passage à `readOnly` ferme les boîtes de dialogue d'édition ouvertes et verrouille les commandes de transaction. Les fusions de cellules de tableau non prises en charge et les opérations dépassant le budget sont rejetées, et non silencieusement aplaties ou tronquées ; si un filtre ProseMirror rejette un document, une transaction de source de bloc ou d'édition de lien, l'éditeur lève `source_rejected` et maintient la boîte de dialogue ouverte avec la saisie de l'utilisateur intacte.

Les blocs intacts conservent leurs fins de ligne et leur syntaxe d'origine. Les blocs pris en charge qui ont été modifiés sont sérialisés avec échappement Markdown. Cela ne constitue **pas** une garantie de préservation exacte au niveau de l'octet après chaque modification : un transfert HTML via le presse-papiers peut canoniser du Markdown ordinaire. Les atomes de formule, les sources scientifiques opaques et le formatage pris en charge sont conservés. Les liens de style référence, les tableaux alignés et les constructions inconnues restent des blocs source au lieu d'être approximés de manière destructive. Les identifiants de bloc de session ne sont pas des identifiants stables de publication ou de citation ; conservez l'identité d'édition immuable et les localisateurs de source dans le modèle de l'application.

Les aperçus scientifiques sont activés à proximité du viewport. React n'effectue pas de nouveau rendu du document parent à chaque transaction ; la sérialisation des blocs inchangés est mise en cache par nœud ProseMirror immuable. La sérialisation et la validation structurelle conservent toutefois un coût proportionnel au document, et les vues de nœuds React ont un coût propre. Mesurez la latence de saisie du navigateur séparément de l'analyse ou de la sérialisation ; aucune garantie d'édition en temps constant ni de taille arbitraire de document n'est fournie.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

Une surface React Flow configurable pour des relations de connaissances typées. Le modèle de données est indépendant des coordonnées des nœuds React Flow. Une relation est un nœud de premier plan doté d'occurrences d'entrée et de sortie ordonnées et nommées ; elle n'est pas aplatie en arêtes deux à deux sans lien entre elles.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

Le composant ne certifie pas la relation. L'hôte détermine si elle représente une citation, une hypothèse, une dérivation ou une autre relation. Les participants répétés dans différents rôles sont conservés et les cycles sont autorisés. La validation des entrées rejette les identités en double et les références pendantes. Les identifiants d'entités et de relations disposent d'espaces de noms indépendants.

| Prop | Rôle |
| ---- | ---- |
| `data` | `KnowledgeGraphData` contenant les entités et les relations. |
| `visibleBudget` | Nombre maximal de nœuds entité + relation visibles ; par défaut 300. |
| `labels` | Contrôles, instructions et diagnostics localisés. |
| `onSelect` | Sélection d'une entité ou d'une relation, y compris la désélection. |
| `layout` | Coordonnées fournies par l'hôte pour une `KnowledgeProjection`. |
| `onLayoutChange` | Coordonnées visuelles après un glisser-déposer ; ne constitue pas une mutation sémantique du graphe. |
| `renderDetails` | Inspecteur fourni par l'hôte pour l'objet sélectionné. |
| `height` | Hauteur de la carte, par défaut 560px. |
| `edgeLabelGap` | Écart minimal dans l'espace du canevas entre les libellés de rôle mesurés et les nœuds ; par défaut 8. |
| `edgeLabelMaxWidth` | Largeur maximale d'un libellé avant retour à la ligne, en unités du canevas ; par défaut 240. |
| `className`, `sx` | Styles et intégration au thème. |

L'index consultable et la carte partagent la même sélection. Le contrôle d'agrandissement ouvre un espace de travail plein écran accessible dont la boîte de dialogue tire son nom accessible du titre visible du graphe (`aria-labelledby`) tout en conservant la sélection et la disposition ; Échap ou Réduire ferme la boîte de dialogue et rétablit le focus clavier sur le bouton d'agrandissement (`labels.title`, `labels.expand` et `labels.collapse` localisent ces contrôles). Des contrôles d'index accessibles au clavier et une vue en liste offrent des alternatives à la navigation spatiale. Un voisinage borné n'admet une relation qu'avec l'ensemble de ses extrémités. L'interface signale explicitement les relations omises. Un graphe volumineux démarre avec un index à partir duquel l'utilisateur choisit un voisinage ; une arête absente dans cette vue ne signifie pas l'absence de relation. Ne transmettez que des données autorisées : ce budget de présentation n'est ni un contrôle d'accès, ni une limite de stockage, ni un substitut à la pagination côté serveur. La grille par défaut est une disposition de départ déterministe, et non un ordre causal. Utilisez `entityNodeId` et `relationNodeId` lorsque vous fournissez des coordonnées.

Les libellés de rôle partagent une même couche de placement mesurée. Chaque occurrence ordonnée conserve son texte complet et son identité, y compris pour les participants répétés. Prism mesure la boîte du libellé rendu, passe les rôles longs à la ligne et place les boîtes à distance des autres libellés et nœuds. Les libellés déplacés comportent un trait de rappel en pointillés jusqu'au point médian de leur propre tracé. Le placement est déterministe pour la géométrie mesurée ; il ne prétend pas à une disposition globalement minimale ni n'encode de priorité sémantique par la position.

Le composant recalcule le placement lorsque les tracés, le texte, les polices ou les dimensions des nœuds changent. Le panoramique et le zoom transforment la même géométrie du monde. Le contrôle d'ajustement inclut les libellés situés hors des limites des nœuds ; les modifications ultérieures préservent le viewport de l'utilisateur. Toutes les arêtes admises restent montées afin que l'écrêtage au viewport ne puisse pas écarter silencieusement des rôles ni modifier leur placement. `visibleBudget` continue de limiter la projection d'incidence admise. Sélectionnez une ligne pour inspecter sa relation et sa liste complète de ports ordonnés ; l'index consultable reste une alternative au clavier. Utilisez `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` pour gérer la navigation par voisinage imbriquée (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) tout en préservant le focus.

### Choix de moteur et portée {#engine-choices-and-scope}

L'éditeur scientifique étend la pile Tiptap/ProseMirror existante, évitant ainsi
un second modèle de document incompatible. BlockNote propose une expérience par blocs
prête à l'emploi sur ProseMirror ; Lexical fournit un autre système d'état d'éditeur et de
plugins ; Slate/Plate, Milkdown, Editor.js et Quill offrent différents contrats
d'intégration. Aucun n'est automatiquement plus rapide pour cette charge de travail. L'approche retenue
conserve le design MUI géré par l'hôte de Prism, la préservation Markdown et le rendu
scientifique sous un même contrat. Les
[recommandations de performance de Tiptap](https://tiptap.dev/docs/guides/performance) ont guidé
les abonnements aux transactions et le rendu React isolé.

React Flow est utilisé pour les diagrammes de relations interactifs et inspectables. Ses
[recommandations de performance](https://reactflow.dev/learn/advanced-use/performance)
orientent le recours à des composants de nœuds stables, des projections mémoïsées et des vues bornées.
Des moteurs de rendu Canvas ou WebGL tels que Cytoscape ou Sigma restent des choix possibles au niveau de l'hôte
pour les vues d'ensemble agrégées après mesure de l'échelle réelle. Le composant actuel
n'est ni un canevas illimité à un million de nœuds ni un moteur de raisonnement
sémantique. Les deux composants prennent en charge des libellés, des données, des politiques et des registres
d'extensions gérés par l'application ; aucun ne nécessite de backend métier particulier.

L'éditeur de recherche Prism est une interface implémentée de manière indépendante sur le noyau ouvert
Tiptap/ProseMirror. Il n'inclut pas le modèle Notion payant de Tiptap.
Le style d'interaction par blocs n'est ni un format de stockage ni un modèle de preuve. La collaboration en
temps réel, les identités de blocs durables, les brouillons hors ligne, les commandes sémantiques propres à un domaine
et la vérification de preuves exigent des protocoles hôtes explicites et ne sont pas impliqués par les
contrôles de blocs. La suite d'acceptation navigateur couvre le glisser-déposer réel, le déplacement
au clavier, les mises en page sombres étroites, l'accessibilité et les instantanés exacts de source sérialisée.
Un échantillon distinct de saisie de 2 000 blocs enregistre les temps entre beforeinput et la trame d'animation ;
il s'agit de mesures de diagnostic locales, et non de valeurs INP sur le terrain ni d'une prétention au titre d'éditeur le plus rapide.

### Composants exportés supplémentaires {#additional-exported-components}

| Composant / utilitaire | Point d'entrée | Rôle |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Sélecteur d'émojis avec recherche (jeu de données d'environ 80 ko gz ; importez-le via son sous-chemin pour le limiter à une route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Moteur de rendu d'un glyphe d'émoji unique sans le catalogue de recherche du sélecteur |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Moteur de rendu Markdown + HTML assaini sans grammaires de coloration syntaxique (prend en charge `math` pour KaTeX chargé à la demande) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Images à ratio d'aspect et boutons d'action accessibles pour avatar/bannière (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Champs de formulaire d'envoi de fichiers isolés sans sélecteurs de date/heure ni bundles d'éditeur |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Styles réutilisables de feuille inférieure (bottom sheet) mobile sous `sm` pour `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Utilitaire de style de puce optionnel pour le retour à la ligne des longs libellés sans espaces tout en conservant la taille des icônes et boutons de suppression |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Bloc de diagramme Mermaid autonome avec liste d'autorisation d'organigramme textuel `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Placement ordonné par priorité et sans chevauchement des étiquettes de carte autour des contrôles MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Affichage TipTap structuré en lecture seule sans dépendances d'éditeur |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tableau de comparaison numérique accessible à plage partagée avec des formes SVG distinctes |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barre de pagination accessible par curseur opaque (`first`, `previous`, `next`, `pending`, `labels`, `status`) avec préservation du focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Utilitaires neutres vis-à-vis du serveur pour le formatage exact de décimaux et de montants de jetons (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Fabrique de moniteur de mise à jour neutre vis-à-vis du serveur sans React ni MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Rail horizontal d'éléments à accrochage au défilement CSS (scroll-snap) avec `itemWidth` adaptatif et flèches de défilement réactives au survol |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Puce d'état de compte à rebours sensible aux paramètres régionaux évoluant selon `later` → `soon` → `urgent` → `overdue` avec une infobulle `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Emplacement `tile`/`banner`/`compact` repliable avec état de chargement préservant la mise en page |
| `useAccordion` | `@omnitron-dev/prism/components` | Utilitaire d'état d'accordéon contrôlé/non contrôlé |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Déclencheur impératif de périmètre d'erreur et utilitaires d'analyse de trames de pile |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin de spoiler Markdown et utilitaires de conversion HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitives et extensions personnalisables pour barre d'outils TipTap |

## Imports de composants à la carte {#opt-in-component-imports}

La Console importe ses composants via des points d'entrée de paquet dédiés. Chaque entrée dispose à la fois de JavaScript et des déclarations dans le build publié, ce qui permet aux applications d'utiliser la navigation, les retours visuels et les tableaux de données sans charger de cartes ni d'éditeurs de texte enrichi.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Les groupes de composants suivants peuvent être importés indépendamment :

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ainsi que les sous-chemins de feuilles de style dédiés `*/styles.css` pour `content-renderer`, `knowledge-graph`, `map`, `research` et `research-editor`).

Utilisez `@omnitron-dev/prism/core` (ou `@omnitron-dev/prism/core/ltr` pour les applications en direction LTR fixe sans `stylis-plugin-rtl`) pour `PrismProvider` et ses hooks principaux, `@omnitron-dev/prism/ui` pour les primitives légères MUI v9 et `PrismDatePicker`, `@omnitron-dev/prism/layouts` pour la composition de mise en page, `@omnitron-dev/prism/state` pour les stores, `@omnitron-dev/prism/netron` pour le RPC et les gardes d'authentification, ainsi que les modules neutres vis-à-vis du serveur `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` lorsque vous souhaitez éviter les dépendances d'interface client. Le point d'entrée racine reste compatible, mais les imports à la carte offrent au consommateur un contrôle plus fin sur son graphe de dépendances.

## Voir aussi {#see-also}

- [Blocs](./blocks.md) — assemblages pleine page construits à partir de composants
- [Mises en page](./layouts.md) — composants de structure
- [Formulaires](./forms.md) — `<Field>` et formulaires pilotés par schéma
- [Catalogue des hooks](./hooks-catalog.md) — l'ensemble des 55 hooks React
- [Thème](./theme.md) — couleurs, typographie, mode sombre
