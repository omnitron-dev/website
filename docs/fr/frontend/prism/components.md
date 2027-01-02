---
sidebar_position: 2
id: "fr/frontend/prism/components"
slug: "/fr/docs/frontend/prism/components"
title: "Catalogue des composants"
description: "Référence par composant pour les widgets de Prism."
locale: "fr"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Catalogue des composants {#components-catalog}

Choisissez une tâche, essayez l'exemple et ouvrez **Code source** pour inspecter le TypeScript.
La référence reste disponible avec JavaScript désactivé.

| Tâche | Aller à |
| --- | --- |
| Expliquer une erreur ou afficher une progression | [État et retours](#status--feedback) |
| Proposer un rechargement sans perdre un brouillon | [Avis de mise à jour](#update-notices) |
| Présenter des enregistrements | [Affichage de données](#data-display) |
| Naviguer entre les écrans | [Navigation](#navigation) |
| Recueillir une saisie | [Formulaires](#input--form) |
| Organiser une page | [Utilitaires de mise en page](#layout--utility) ou [mises en page](./layouts.md) |
| Assembler un espace documentaire | [Mise en page documentaire](#doclayout) ou [espaces de recherche](./research.md) |

Utilisez les [blocs](./blocks.md) pour des sections d'écran complètes.
Vérifiez les [importations](#per-component-subpaths) et le [comportement au clavier](#accessibility--across-the-catalog)
avant d'intégrer un composant.

## État et retours {#status--feedback}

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
| `onClose` | `() => void` | — | Fonction de rappel de fermeture (n'affiche le bouton de fermeture que lorsque `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Poids visuel |
| `icon` | `ReactNode \| false` | (dérivé) | Remplacement (ou `false` pour masquer) |
| `closable` | `boolean` | `false` | Affiche le bouton de fermeture (requis pour que `onClose` affiche un bouton) |

**`<FormAlert>`** est la surface canonique pour les erreurs de formulaire **en ligne**
— le toast/snackbar est réservé aux événements transitoires en arrière-plan.
Il utilise `severity="error"` par défaut ; passez le message en tant que
**children** (il n'y a pas de prop `error`). À associer avec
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

Gardez l'éditeur monté lorsqu'un nouveau build arrive. Créez un seul moniteur par
application et affichez son avis au-dessus du routeur. Le lecteur appartient à
votre application. Dans cet exemple, le serveur publie `{ "version": "…" }`
sur `/build.json` et le HTML contient une balise `<meta name="build">` correspondante.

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

Le lecteur ci-dessus compare uniquement les identifiants de build. Pour la maintenance, utilisez un point
de terminaison d'état de confiance qui autorise ou lève explicitement le blocage. Décidez comment
afficher chaque état avant d'activer une réponse bloquante.

| Instantané | Ce que voit l'utilisateur | Quand il change |
| --- | --- | --- |
| `current` | Aucun avis | Également l'instantané initial du serveur, avant la première lecture. |
| `scheduled` | Une annonce non bloquante | Le paramètre optionnel `checkAt` en millisecondes epoch demande une nouvelle lecture. L'atteindre ne peut pas déclencher un blocage. |
| `holding` | Une fenêtre modale avec un `title` obligatoire | Un état vérifié ou `updates.hold(data)` après un refus de maintenance authentifié. |
| `unconfirmed` | L'avis bloquant reste ouvert | Une lecture a échoué ou la connectivité a été perdue pendant le blocage. Proposez `updates.refresh()`. |
| `available` / `load-error` | Un avis non bloquant avec l'action que vous fournissez | Un build différent ou une erreur de préchargement Vite. Une erreur de ressource seule ne peut pas prouver une mise à jour. |

`useUpdateMonitor` démarre et libère l'observateur avec son composant.
Les intervalles par défaut sont de 60 secondes en temps normal et de 5 secondes en cas de blocage.
Les lectures expirent après 5 secondes. Les onglets masqués ou hors ligne arrêtent l'interrogation et
vérifient à nouveau au retour. Un échec de lecture seul ne peut pas lever un blocage. Gardez le
formulaire monté derrière la fenêtre modale. La touche Échap et les clics sur l'arrière-plan ne peuvent pas
la fermer. Le moniteur ne recharge jamais l'onglet ni ne relance une opération utilisateur.
Pour initialiser le moniteur dans un module d'amorçage précoce ou dans du code indépendant du serveur
sans importer React ni MUI, importez `createUpdateMonitor` (ainsi que ses types
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
depuis `@omnitron-dev/prism/update-monitor` — il exporte exactement la même fabrique
que `@omnitron-dev/prism/components/alert` tout en conservant `useUpdateMonitor` et
`UpdateNotice` dans le point d'entrée UI.
Découvrez comment [Console gère une route en échec](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exporte également `<NotificationCenter>`, une
boîte de dialogue de notifications accessible au clavier utilisée par Console et les espaces de
recherche collaboratifs. L'ouverture de la boîte de dialogue ne marque jamais les éléments comme lus automatiquement ;
l'hôte fournit les éléments autorisés et paginés `items: NotificationCenterItem[]`,
`unreadCount`, l'état du filtre `unreadOnly`, ainsi que les fonctions de rappel `onOpenItem`, `onMarkRead` et
l'optionnelle `onMarkAllRead`.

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

Notifications globales transitoires. `<PrismProvider>` ne monte **pas** d'hôte
snackbar automatiquement — enveloppez votre application avec `<SnackbarProvider>` (depuis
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
par compatibilité mais ignoré à l'exécution : au plus un snackbar est affiché à la
fois, et chaque `show()` remplace le précédent).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="fr" />

`<ConfirmDialog>` est un composant contrôlé — transmettez `open` /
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
`onClose` avec une référence synchrone `acting` afin que les doubles clics rapides ou les appels
réentrants soient ignorés avant que React ne valide l'état désactivé, supprime les répétitions
de touche `Enter` maintenue (`event.repeat`) sur `DialogActions`, et déplace le focus sur
`[role="dialog"]` dans `useLayoutEffect` chaque fois que `open && loading` désactive un
bouton d'action focalisé afin que le focus ne retombe jamais sur `document.body` (gardant ainsi `Escape`
piégé dans la boîte de dialogue même en cas de rejet immédiat). Un préréglage `<DeleteDialog>` est également exporté. Passez
`mobileSheet` (`false` par défaut) sur `<ConfirmDialog>` ou `<DeleteDialog>` — ou
appliquez l'utilitaire exporté `mobileDialogSheetSx` depuis
`@omnitron-dev/prism/components/confirm-dialog` sur un
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` MUI personnalisé — pour afficher une feuille inférieure
en dessous de `sm` (jusqu'à `90dvh`, tenant compte des zones sûres et de `env(keyboard-inset-height)`,
avec contenu défilant et actions avec retour à la ligne) tout en laissant inchangés le mode bureau, `fullScreen`
et `scroll="body"`.

For long? Wait:
Pour les longues revues opérationnelles où le titre et les boutons de décision doivent rester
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

Omettez `onClose` tant qu'une revue ne peut pas être fermée en toute sécurité ; le focus revient sur le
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

Barre de chargement sur toute la fenêtre d'affichage — l'utilisation typique est la solution de repli Suspense :

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passez `portal` pour effectuer le rendu via un portail, ou remplacez
l'indicateur de progression via `slots.progress` / `slotProps.progress`.
`SplashScreen` (plein écran avec identité visuelle) et `Spinner` (en ligne) sont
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

Carte d'état vide conviviale. À utiliser sur chaque liste susceptible d'être vide.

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
d'illustrations nommées intégrées). `icon` est rendu à l'intérieur d'un
conteneur circulaire coloré ; `illustration` est rendu tel quel.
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

Intercepte les erreurs de rendu synchrones. N'intercepte pas les erreurs asynchrones ni celles des gestionnaires
d'événements — celles-ci passent par les gestionnaires d'erreurs globaux de fenêtre.
Omettez `fallback` pour utiliser l'écran d'erreur intégré (avec les détails de la pile en mode
développement).

Placez une limite de route autour de l'outlet et gardez les éditeurs persistants
à l'extérieur. Si une nouvelle valeur de `resetKeys` provoque l'échec, la limite
affiche le repli une seule fois. Un changement ultérieur des clés réinitialise un
repli déjà visible. Cela évite de réessayer la route en échec lors de
la même mise à jour.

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

Variantes linéaires et circulaires ; modes déterminé et indéterminé.
(Il n'y a pas d'export `<Progress>` unique — choisissez le
composant spécifique.)

`CountdownRing` effectue un compte à rebours jusqu'à une **échéance** (`Date` ou chaîne
ISO), et non pour une durée : il survit à un remontage ainsi qu'à un
onglet mis en arrière-plan, deux cas qu'un minuteur de durée gère mal.
`totalMs` n'est que le dénominateur de la fraction remplie — omettez-le
et l'anneau démarre plein. Il passe à `warningColor` en dessous de
`warningThresholdMs` et à `expiredColor` une fois l'échéance dépassée.

## Affichage des données {#data-display}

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

`StatCard` accepte `label` et `value` (tous deux requis), ainsi que
`change` (un pourcentage affiché avec sa direction), `icon`,
`color`, `subtitle` et `loading`. Ce composant étend
`Omit<CardProps, 'children'>` ; `title` est donc une prop valide —
héritée de `Card` —, mais elle correspond à l’*en-tête de la carte*, et non à la
statistique. Une tuile recevant `title` et `total` affiche un en-tête avec une
statistique vide en dessous, ce qui explique pourquoi une mauvaise paire de props
ne semble pas cassée au premier coup d’œil. Sur les conteneurs étroits, `StatCard`
utilise une requête de conteneur en ligne (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
lorsqu’`icon` est fourni) : la colonne de texte passe proprement à la ligne (`minWidth: 0`,
`overflowWrap: 'anywhere'`), les squelettes de chargement sont plafonnés à `maxWidth: '100%'`, et
le conteneur décoratif `icon` (`aria-hidden="true"`) est automatiquement masqué en dessous de
`10rem`.

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------ | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Poids visuel |
| `title` | `ReactNode` | — | Titre de l’en-tête de la carte |
| `subheader` | `ReactNode` | — | Sous-titre de l’en-tête de la carte |
| `headerAction` | `ReactNode` | — | Emplacement en haut à droite de l’en-tête |
| `actions` | `ReactNode` | — | Ligne d’actions en pied de carte |
| `disablePadding` | `boolean` | `false` | Supprime les marges internes du contenu |

Card étend le composant `Card` de MUI, de sorte que les props MUI (`onClick`, `elevation`,
`sx`, …) sont transmises directement. `CardSection` et `StatCard` sont également
exportés. Les cartes sont généralement disposées dans un `<Grid>` — `<Card>`
ne gère pas la mise en page par lui-même.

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

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------ | ----- |
| `src` | `string` | — | URL de l’image ; bascule vers les initiales en repli |
| `name` | `string` | — | Utilisé pour les initiales et le texte alternatif |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Point indicateur d’état |
| `badge` | `ReactNode` | — | Badge d’angle (par exemple un compteur) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Le repli est **déterministe** : un même nom produit toujours
la même couleur et les mêmes initiales, ce qui rend les utilisateurs
visuellement identifiables même sans photo.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="fr" />

`<Badge>` encapsule le composant Badge de MUI (utilisez `badgeContent` / `variant="dot"`).
Pour afficher un compteur en superposition, l’assistant `<CountBadge>` (avec `count` /
`max`) est plus ergonomique ; `<StatusDot>` affiche un point
d’état autonome :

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

`max` plafonne la valeur affichée avec un suffixe `+` (`99+`) ;
`variant="dot"` affiche un point de couleur sans nombre.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="fr" />

Le tableau de bas niveau. Pour la plupart des tableaux d’application, privilégiez
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (réexporté depuis `components/admin-filters`),
qui ajoutent le filtrage, le tri, la pagination et les actions sur les lignes.

`<Table>` est piloté par configuration : passez `columns` + `data` (il ne s’agit pas
d’une composition à la MUI de `<TableRow>` / `<TableCell>`) :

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

À partir de Prism 0.4.13, définissez `rowHeader: true` sur la colonne qui identifie chaque enregistrement. Ses cellules deviennent des en-têtes de ligne natifs, permettant à un lecteur d’écran d’identifier l’enregistrement lors de la lecture d’une mesure dans une autre colonne.
Le composant prend également en charge les props `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — générant un
`<tbody>` étiqueté par groupe sur la page courante, avec des lignes `data-group-header`
non sélectionnables ignorées par la navigation aux touches fléchées de `TableViewport` et exclues
des comptages de pagination tout en conservant les indices de page d’origine dans les callbacks de ligne)
et `loading` (voir `TableProps`). `Table` et `AdminDataTable` utilisent tous deux un
`TableViewport` borné, focalisable au clavier, doté d’un `scrollLabel` localisable.
La pagination reste en dehors de la zone de défilement et s’adapte à la largeur du conteneur
(en masquant le sélecteur de lignes par page lorsque `onRowsPerPageChange` est omis,
en dédupliquant la taille de page active et en réinitialisant le focus itinérant du menu de
pagination à la réouverture) ;
`maxHeight` limite les lignes affichées. Les cellules d’en-tête figées utilisent une surface opaque du thème.
Les lignes dotées de `onRowClick` acceptent les touches `Enter` et `Space` sans répétition lorsque la ligne
elle-même a le focus (en ignorant `event.repeat` lors d’un appui prolongé) ; les événements clavier provenant de
contrôles interactifs imbriqués (y compris `[role="combobox"]` et `[role="option"]`)
conservent leur comportement d’origine.

Utilisez `TableColumn.minWidth` ou la prop `sx` du tableau pour obtenir des colonnes lisibles.
`AdminDataTable` accepte `minWidth` pour le tableau et `ColumnDef.minWidth` pour
les colonnes individuelles. Pour un tableau MUI composé manuellement, réutilisez directement le même viewport :

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Conservez la pagination en dehors de `TableViewport`. Ce composant fournit uniquement la zone de défilement, et non les données
des lignes, le tri ou une seconde implémentation de pagination.

Pour les comparaisons numériques sur plage partagée où les utilisateurs de lecteurs d’écran et les lecteurs
voyants ont besoin de valeurs exactes aux côtés de repères visuels, `@omnitron-dev/prism/components/table`
(également réexporté depuis `@omnitron-dev/prism/components` et la racine) exporte
`ComparisonScale` (avec `ComparisonScaleProps` et `ComparisonScaleRow`) :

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

`ComparisonScale` génère un `<table>` natif avec des en-têtes de ligne, une piste décorative
en nuage de points SVG (`aria-hidden="true"`) et des valeurs `<bdi>`. Chaque ligne utilise
l’une des quatre formes de marqueur distinctes (`'circle' | 'square' | 'diamond' | 'triangle'`) ;
`0` s’affiche au début de la plage, `null` affiche `missingLabel` (`'—'`
par défaut) sans marqueur, et des bornes invalides, des identifiants en double, des formes non prises en charge ou
des valeurs hors plage lèvent une `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (également
réexporté depuis `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` et `@omnitron-dev/prism`) fournit un
tableau d’administration paginé côté serveur, triable et sélectionnable, bâti sur
`TableViewport` avec une séparation explicite des états de lecture afin que des lignes obsolètes ou des totaux
prématurés ne fuient jamais entre des changements de requête ou d’autorisation.

| État | Props | Comportement affiché |
| --- | --- | --- |
| Première lecture ou changement de périmètre | `loading={true}` (a priorité sur `refreshing`) | Définit `aria-busy="true"` sur le tableau, affiche un libellé `role="status"` (`loadingLabel`, `'Loading data…'` par défaut) en dehors du tableau occupé, affiche des lignes squelettes `aria-hidden` et masque les lignes précédentes, `loadError`, `renderExpanded`, `bulkActions` et `TablePagination` (supprimant les totaux prématurés `0–0 of 0`). |
| Actualisation de la même page autorisée | `refreshing={true}` avec `data` confirmé (`loading={false}`) | Définit `aria-busy="true"`, annonce `refreshingLabel` (`'Refreshing data…'` par défaut, passant proprement à la ligne sur les fenêtres étroites) en dehors du tableau, conserve les lignes et la plage actuelles visibles en lecture seule, désactive le tri, la sélection, la navigation clavier de `TableViewport` et la pagination (fermant immédiatement tout menu ouvert de lignes par page via `<TablePagination key={busy ? 'pending' : 'ready'}>`), masque `bulkActions` et `loadError` partiel, applique `inert` sur `<tbody>`, place le focus clavier depuis une ligne indexée ou une ligne de détail étendue indexée (`rowKey` ou `row.id != null` / `data-keyed`, en maintenant les lignes interactives à `tabIndex={-1}` et en préfixant les clés de fragments de groupe par `group:`) sur `TableViewport` (`[role="region"]`) et restaure le focus sur ce même nœud DOM après une actualisation réussie (en annulant la restauration en cas de changement de pagination/tri, d’interaction utilisateur ou de ligne manquante), et bloque l’activation au pointeur, au clic, au changement, à la soumission et au clavier depuis les **portails React** à l’intérieur des cellules ou des lignes étendues (tout en laissant `Tab` et `Escape` actifs pour le déplacement du focus et la fermeture). |
| Actualisation sans lignes exploitables | `refreshing={true}` avec `data={[]}` | Affiche uniquement le statut `refreshingLabel` et les squelettes `aria-hidden` ; masque `emptyMessage`, `loadError`, la pagination et `Previous page`. |
| Requête vide confirmée | `data={[]}`, `total={0}`, `!loading && !refreshing`, sans `loadError` | Affiche `<EmptyIcon />` et `emptyMessage` (`role="status"`), sans plage de pagination et avec des en-têtes de tri simples non interactifs. |
| Page ultérieure vide | `data={[]}`, `total > 0`, `!loading && !refreshing`, sans `loadError` | Annonce `paginationLabels.emptyPage` (`'No rows on this page'` par défaut) et affiche un bouton focalisable `Previous page` (`paginationLabels.previousPage`) lorsque `page > 0` sans plage trompeuse. |
| Échec de lecture | `loadError` non vide, `!loading && !refreshing` | Avec `data={[]}` : affiche `loadErrorLabels.empty` (`'Could not load this data'`) + le détail de l’erreur, supprime `emptyMessage` et la pagination, et laisse `Previous page` activé lorsque `page > 0`. Avec `data.length > 0` : affiche une bannière d’avertissement (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) au-dessus des lignes existantes. |

`AdminDataTable` ne conserve aucun cache interne des pages précédentes. Son contrôle de pagination
masque le sélecteur de taille de page lorsque `onPageSizeChange` est omis,
déduplique le `pageSize` actif, réinitialise le focus du menu à la réouverture, ferme les menus
de taille de page ouverts si une lecture les interrompt, place le focus de pagination déclenché au clavier
sur `TableViewport` pendant `busy`/`loading`, et restaure le focus sur le
bouton de pagination correspondant une fois la page demandée arrivée (ou sur le bouton
**Previous page** de page vide lorsqu’une page ultérieure devient vide). N’activez
`refreshing` **que** lorsque l’utilisateur authentifié, les permissions, l’espace de travail,
les filtres, le tri et la page sont inchangés. Dès que l’un de ces éléments change, effacez
`data`, `total`, `selectedKeys`, les menus de ligne ouverts et `loadError` précédents, définissez
`loading={true}` et ignorez les réponses tardives des requêtes remplacées.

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

Encapsuleur ApexCharts doté de valeurs par défaut adaptées au thème.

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

`useChart` fusionne vos surcharges avec les valeurs par défaut du thème Prism
(couleurs, quadrillage, infobulles, polices). Passez toujours par ce hook
plutôt que de fournir des options ApexCharts brutes — cela garantit la cohérence
du thème.

Le point d'entrée autonome `components/chart` exclut les graphiques du barrel
principal des composants d'une application. La bibliothèque de tracé est chargée
à la demande. Les hauteurs numériques réservent l'espace du graphique pendant
le chargement ; l'encapsuleur peut se réduire dans les espaces de travail flex/grid.
Les infobulles et les légendes héritent du thème actif, y compris des préfixes
de variables CSS personnalisés. `prefers-reduced-motion` désactive les animations
même si l'appelant les active.

Pour les séries temporelles opérationnelles, utilisez des lignes droites, des unités explicites et des étiquettes d'heure locale/UTC. `ChartSeries` accepte `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` et `Array<{ x: string | number; y: [number, number] | null }>` (pour les intervalles `rangeBar` et `rangeArea`, tandis que le type de premier niveau `number[]` reste numérique pour les graphiques `pie`/`donut`). Utilisez `null` (`y: null`) pour les échantillons manquants ; ne les remplacez pas par zéro et ne reliez pas les grands écarts. Fournissez un nom accessible (`role="img"`, `aria-label`) ainsi qu'une alternative tabulaire lorsque les valeurs exactes comptent. Les contrôles de sélection doivent être des boutons classiques manipulables au clavier en dehors de l'image. `ChartLegends` passe les longues étiquettes à la ligne.

Valeurs de `type` prises en charge : `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Il n'existe pas de type `column` — utilisez `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="fr" />

Les diapositives sont passées via **children** (et non via une prop tableau `slides`) :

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

Pilotez l'état d'ouverture et d'index avec `useLightbox`, puis appliquez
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

Navigation au clavier (flèches, Échap), contrôles de zoom, miniatures,
compteur, boutons optionnels de téléchargement/partage.

### Sélecteur de point sur carte {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="fr" />

Sélectionnez un point sur la couche GeoJSON locale, déplacez la carte ou effacez la sélection. L'exemple s'exécute avec le worker cartographique fourni et ses propres données.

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
un repli en cas d'erreur (`fallbackSrc` sous forme d'URL ou un `ReactNode` `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, affiché même lorsque
`fallback` est visible ou lorsque `src`/`srcSet` sont vides),
le chargement différé par défaut (désactivable avec `disableLazy`), et un
`placeholder` de chargement optionnel. (`ratio` est le nom de la prop — pas
`aspectRatio`.) Les mises à jour de source (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) incrémentent une génération de rendu interne qui remonte
l'élément `<img>` sous-jacent de manière synchrone et ignore les rappels `onLoad`/`onError`
obsolètes issus de requêtes remplacées, évitant ainsi les flashs d'anciens pixels
lors de transitions rapides `A → B → A`.

Pour les surfaces interactives de téléversement ou de modification d'avatar ou de bannière, importez `<ImageAction>`
(aux côtés de `Image` et `ImageWithDefault`) depuis
`@omnitron-dev/prism/components/image` :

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

`ImageAction` enveloppe `<Image>` dans un unique `ButtonBase` accessible doté d'une
icône `CameraIcon` centrée (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`) ; conservez toute action de suppression
comme bouton frère plutôt que d'imbriquer des éléments interactifs à l'intérieur.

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

Chaque étiquette a la forme `{ id, name, slug, postCount, … }` ; le nuage dimensionne
les étiquettes proportionnellement à `postCount`. `variant="list"` affiche à la place
une liste classée. `onTagClick` reçoit l'objet étiquette complet.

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
| `backHref` | `string` | — | Affiche une flèche retour avant le titre |
| `action` | `ReactNode` | — | Emplacement d'action à droite |
| `linkComponent` | `ElementType` | — | `Link` du routeur pour la navigation côté client |

Passez `linkComponent` (par ex. le composant `Link` de react-router) pour conserver
une navigation côté client sur les liens du fil d'Ariane. Donnez aux éléments ancêtres de vraies destinations et laissez la page courante sans `href`. La page courante est annoncée avec `aria-current="page"`. Les liens de retour, du fil d'Ariane et de débordement replié imposent une taille de cible interactive d'au moins `24 × 24` px. Ce site inclut le correctif Prism qui maintient les deux niveaux lisibles dans le thème actif avant l'hydratation.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="fr" />

Menu déroulant. S'associe à `<IconButton>` ou à n'importe quel déclencheur :

`<Menu>` est piloté par la configuration — passez `items` (un `MenuItemDef[]`), et
gérez l'état d'ouverture et d'ancrage avec le hook `useMenu`. Il n'y a pas de
composants enfants `<MenuItem>` / `<MenuDivider>` :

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

Structure d'un élément : `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Une variante `<ContextMenu>` est également exportée pour les menus contextuels (clic droit).

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="fr" />

Menu déroulant multicolonne pour les sites à navigation profonde. Il est
piloté par la configuration — passez un tableau `data` (il n'y a pas de composant
enfant `<MegaMenuColumn>`). Utilisez `MegaMenu` (automatique), ou les variantes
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

Cartes compactes pour les portails de navigation. `<NavCard>` navigue via
`to` + `linkComponent` (et non `href`) ; `icon` est un `ReactNode`.
`<NavCardGrid>` passe automatiquement à la ligne selon `minTileWidth` (et non un
nombre fixe de `columns`) :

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

Générateur de navigation latérale. `<DashboardLayout>` l'utilise en
interne ; vous pouvez l'utiliser de façon autonome :

Piloté par une prop `data` — un tableau de sections, chacune dotée d'un
`subheader` optionnel et d'un tableau `items` (l'état actif est
déduit automatiquement du routeur) :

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

Passez directement des éléments d'icône React, ou passez des clés textuelles d'icône accompagnées d'une table de correspondance
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (sans
`render.navIcon`, les clés textuelles s'affichent comme du texte brut).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sont les variantes de mise en page explicites.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="fr" />

Barre de chargement en haut de page — s'affiche pendant les transitions de route. Fournissez-lui
le `pathname` courant (et éventuellement `search`) depuis le routeur ; elle
se termine lorsque ces valeurs changent :

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (100 ms par défaut) évite les scintillements lors des transitions rapides.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="fr" />

`<Stepper>` est piloté par la configuration — passez un tableau `steps` (il n'y a pas
de composant `<Step>` séparé) :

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
latéral. `StepperActions` + `useStepper` prennent en charge le câblage suivant/retour/réinitialisation.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="fr" />

Il n'y a pas de composant `<Tab>` séparé. Passez soit un tableau `tabs`
de `{ value, label, content }`, soit des enfants `<TabPanel>` —
`<Tabs>` construit la barre d'onglets à partir de `value` / `label` de chaque panneau
et affiche celui qui est actif. `onChange` reçoit directement la nouvelle valeur.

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

Le hook `useTabs` gère l'état de la valeur active pour vous lorsque vous en
avez besoin en dehors du composant. Les surcharges de thème `MuiTab` de Prism appliquent un contour
de focus clavier intérieur (`outlineOffset: -4`) sur `:focus-visible` /
`.Mui-focusVisible` afin que les anneaux de focus ne soient pas rognés dans les barres
d'onglets défilantes (`.MuiTabs-scroller`) aux deux bords, sans modifier les zones cliquables.

Les onglets non contrôlés sélectionnent un élément activé. Si tous les éléments sont désactivés, il n'y a aucun
panneau actif. Les onglets contrôlés dont la `value` est absente ou désactivée laissent également tous les
panneaux en ligne inactifs. Pour un aperçu en lecture seule ou une vue en attente d'hydratation,
conservez la sélection dans l'état contrôlé `value` et `onChange` tout en affichant
le contenu initial hors de la barre d'onglets désactivée (ou via un `panelId` externe) ;
la réactivation des onglets active alors cette sélection. Passez `panelId` sur un `TabItem` pour relier un onglet à un panneau externe lorsque
`content` est omis, et définissez `compactBelow` (`Breakpoint | number`) pour mesurer
l'emplacement flex de la barre d'onglets (hors `action`) via `ResizeObserver` et basculer
vers un `NativeSelect` sous le seuil — en transférant proprement le focus lors du changement
de mode, en préservant la sélection sans déclencher `onChange`, et en basculant les rôles des panneaux
vers `role="region"` (les onglets fermables restent des onglets à toutes les largeurs).

Pour des onglets fermables individuellement, définissez `closable: true` sur chaque élément et fournissez
`onClose(value)`. L'icône de fermeture fait partie de cet onglet, et la touche **Suppr** demande
la fermeture lorsque l'onglet a le focus. Cliquer sur fermer ne sélectionne pas un onglet inactif.
`closeDisabled` suspend la fermeture tout en laissant la sélection disponible ;
`closeLabel` fournit un nom accessible localisé. Les mêmes options fonctionnent sur
les enfants `TabPanel`. La fermeture est une demande : l'appelant gère la confirmation et
la suppression, ainsi que la sélection en mode contrôlé. Le focus se déplace vers l'onglet disponible suivant
après suppression, ou vers l'onglet précédent lors de la fermeture du dernier. Lorsque tous les onglets
sont supprimés, l'appelant doit placer le focus sur son contrôle de création ou sur une autre action logique
suivante. Par défaut, les onglets restent non fermables.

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

Enveloppez le contenu dans `<ScrollSpyProvider>`, marquez chaque zone suivie
avec `<ScrollSpySection id="…">`, et lisez la section visible à l'écran
depuis le hook `useScrollSpy()` (`activeId`) pour piloter votre propre
navigation. Il n'existe pas de widget de navigation tout-en-un `<ScrollSpy items={…}>` :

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

Suit la section visible à l'écran via `activeId`. Utilisé par les pages
de documentation.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="fr" />

Ramène la fenêtre en haut de page à chaque changement de route —
passez le `pathname` courant depuis le routeur :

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

Mise en forme multi-navigateur du défilement natif. Sur un pointeur fin, le curseur est
transparent au repos et apparaît au survol du conteneur ou lorsque le focus clavier est à l'intérieur.
Sa visibilité ne modifie pas la taille de la zone de défilement. Les entrées tactiles et le mode
couleurs forcées conservent les contrôles natifs visibles.

`autoHide` vaut `true` par défaut ; définissez `autoHide={false}` pour un curseur persistant.
`hideScrollbar` masque explicitement la barre tout en préservant le défilement.
La base CSS partagée confère le même comportement aux zones de débordement imbriquées.

## Saisie et formulaires {#input--form}

### `Field` (espace de noms : `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="fr" />

`Field` est un **espace de noms** de champs intégrés à react-hook-form —
vous utilisez `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
et non un unique élément `<Field>` polymorphique. Chaque champ lit le
`FormProvider` react-hook-form englobant via `name` :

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

Les membres disponibles incluent `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, et d'autres encore.

Chaque champ texte étend les props du `TextField` de MUI avec en plus :

| Propriété | Type | Remarques |
| --------- | ---- | --------- |
| `name` | `string` | Correspond au champ react-hook-form (obligatoire) |
| `rules` | `RegisterOptions` | Règles de validation react-hook-form par champ |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Héritées de MUI `TextField` |

Lorsque vous enveloppez le formulaire dans [`<SchemaProvider>`](./forms.md),
les messages du schéma Zod sont transmis aux champs (avec prise en charge i18n) ;
`rules` permet de les surcharger champ par champ.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="fr" />

Une petite pastille de statut ou de catégorie (et non un élément HTML
`<label>` de formulaire). Utilisez `color` + `variant` pour les pastilles
de statut ; `StatusLabel` et `BooleanLabel` sont des préréglages :

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Le point d'entrée isolé est `@omnitron-dev/prism/components/label`. Les variantes
sont `soft` (par défaut), `filled`, `outlined` et `inverted`. Les étiquettes `soft`
colorées mesurent le contraste par rapport à leur remplissage translucide composé
sur la surface `paper` du thème, plutôt que sur la seule couleur `paper`. Elles
sélectionnent une teinte offrant un contraste d'au moins 4,5:1 pour le texte de
petite taille, en utilisant l'échelle tonale étendue de Prism lorsque nécessaire.
Cela gère également les préréglages dotés de rôles tonaux inversés en mode sombre.
Les étiquettes `inverted` utilisent leur surface blanche pour la comparaison.

Les couleurs restent liées aux variables CSS du thème et au préfixe personnalisé.
Les palettes MUI simples sans teinte appropriée, ou les couleurs de marque qui ne
peuvent être résolues que par le navigateur, se replient sur le texte sémantique.
`sx` peut surcharger la présentation ; lorsque vous modifiez la couleur de surface
ou de texte, vérifiez le contraste résultant. Conservez un état écrit en plus de
la couleur et utilisez des tailles de texte lisibles à l'intérieur des visualisations
mises à l'échelle.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="fr" />

Champ de recherche avec anti-rebond (debounce) et bouton d'effacement :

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

Lorsque `debounce > 0`, `onChange` est déclenché après ce nombre de ms une fois
que l'utilisateur cesse de saisir (il reçoit la chaîne brute) — ce qui vous évite
de câbler `useDebounce` à chaque point d'appel. Un bouton d'effacement est
intégré. `aria-label` nomme le champ indépendamment de son texte d'indication
(placeholder) ; `clearTooltip` nomme le bouton d'effacement.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="fr" />

`<DateRangePicker>` est une boîte de dialogue pilotée par le hook
`useDateRangePicker` — déstructurez la valeur de retour du hook dessus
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
`retry` pour le bundle `@mui/x-date-pickers` chargé à la demande lors de la
première ouverture de la boîte de dialogue — Échap et Annuler restent actifs
pendant le chargement, Appliquer attend que les champs soient chargés et validés,
et un échec de chargement affiche une bannière `role="alert"` avec un contrôle
Réessayer). Un composant `<DateRangeInput>` (le formulaire en ligne à deux champs,
ouvrant la boîte de dialogue avec Entrée ou Espace et synchronisant les mises à
jour externes de `startDate`/`endDate` même pendant le chargement) est également
exporté.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="fr" />

Pour les saisies de type « quelle durée » (TTL, délais d'expiration). La valeur
est une durée **en secondes** (`null` = permanent/indéfini) :

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` reçoit un `number | null` (secondes). Passez `labels`
pour localiser les libellés d'unités.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="fr" />

Liste déroulante des pays ISO 3166 avec drapeaux et recherche. Elle est
**sans ressources intégrées** — le consommateur fournit la liste `options`
(et éventuellement un résolveur `getFlagSrc`) ; Prism n'embarque aucune donnée
de pays :

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

La valeur et le changement correspondent au code ISO 3166-1 alpha-2 en minuscules.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="fr" />

Éditeur de texte enrichi basé sur TipTap et moteur de rendu en lecture seule.
La prop `toolbar` accepte un **préréglage** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou une configuration explicite
`{ items: [...] }` — pas un simple tableau nu :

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

Les modifications sont transmises de manière synchrone lors de la transaction de
l'éditeur ; appliquez l'anti-rebond sur la persistance coûteuse ou les aperçus
dans l'hôte, pas sur le brouillon faisant autorité. Les éléments de barre d'outils
désactivés transmettent `disabled` directement à `ButtonBase` afin que les
commandes indisponibles soient ignorées dans la navigation par Tab et ne puissent
pas être activées ; `useToolbarState` évalue `canUndo` et `canRedo` indépendamment
afin qu'une pile d'annulation vide ne désactive jamais le rétablissement.

Pour des bundles plus légers lorsqu'une route n'a pas besoin de coloration syntaxique
ni d'édition :

- Importez `Editor` depuis `@omnitron-dev/prism/components/editor/plain` pour
  disposer des mêmes préréglages de barre d'outils et de blocs de code éditables
  simples (en conservant l'attribut de langage du bloc de code) sans embarquer
  les grammaires lowlight ni le sélecteur de langage.
- Importez `TipTapRenderer` et `registerTipTapNode` depuis
  `@omnitron-dev/prism/components/tiptap-renderer` pour un affichage en lecture
  seule sans tirer les dépendances de l'éditeur.

Le format de stockage est le document JSON de TipTap — portable entre l'édition
et la lecture, indexable pour la recherche plein texte et plus sûr que du HTML
brut. (L'export du moteur de rendu est `TipTapRenderer` — notez le T majuscule.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="fr" />

Utilisez le point d'entrée dédié pour afficher des documents TipTap enregistrés,
du Markdown ou du HTML. Importez la feuille de style une seule fois dans le point
d'entrée de l'application si le contenu inclut du code avec coloration syntaxique.
Le moteur de rendu sélectionne le format à partir du contenu qu'il reçoit.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props : `content`, `compact`, `className`, `sx`, `markdownComponents` et
`routerLinkComponent` (passez un `Link` connecté au routeur pour conserver les
liens internes côté client).

Pour effectuer le rendu de Markdown et de HTML assaini sans grammaires de
coloration syntaxique, importez `MarkdownView` (avec `MarkdownProps`) depuis
`@omnitron-dev/prism/components/markdown-view` — il exécute `rehypeRaw` →
`rehypeSanitize` → les `rehypePlugins` personnalisés et prend en charge
`embeddedMedia="text"` ainsi que `math` en option (chargeant KaTeX à la demande
avec `@omnitron-dev/prism/components/research/styles.css` pour `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` et les blocs délimités `math`/`latex`/`tex`, tout en
protégeant les montants monétaires comme `\$5` et en copiant du TeX propre lors de
la copie dans le presse-papiers) tout en omettant `rehype-highlight` (`Markdown`
dans `content-renderer` enveloppe `MarkdownView` avec la coloration syntaxique et
partage la même prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="fr" />

Palette de commandes de style `Cmd+K`. Elle gère elle-même son état d'ouverture
via `triggerKey` (par défaut `'k'` + la touche méta de la plateforme) — passez
simplement `actions` :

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
shortcut?, onSelect }`. Recherche floue sur le titre et les mots-clés ; touches
fléchées + Entrée ; Échap pour fermer. Passez `open` / `onOpenChange` pour le
mode contrôlé.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="fr" />

Barre d'outils de filtres au-dessus des tableaux d'administration — types de
filtres `search`, `select`, `multi-select`, `date-range`, `boolean`,
`number-range`. L'état est centralisé : déclarez `filters` (un
`FilterConfig[]`), conservez un seul objet `values` et mettez-le à jour via un
unique `onChange` :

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

Chaque filtre est `{ key, type, label, options?, … }`. Le module exporte
également `AdminDataTable`, `StatusChip` et `AmountCell` pour les surfaces de
tableaux d'administration (ou importez `AdminDataTable` seul depuis
`@omnitron-dev/prism/components/admin-filters/admin-data-table` et `StatusChip`
seul depuis `@omnitron-dev/prism/components/admin-filters/status-chip` pour
exclure la barre de filtres complète et le fichier barrel d'icônes d'un chunk de
route). Passez `selectionLabels` (`selectAllOnPage`, `selectRow`,
`selectedCount`) sur `AdminDataTable` pour localiser les cases à cocher de
sélection de lignes et les annonces de sélection. (Il n'y a pas d'export
`<AdminFilters>` ni d'enregistrement intégré en tant que vue.) Les contrôles
passent à la ligne dans la largeur disponible. Un filtre `search` s'étire pour
occuper l'espace libre ; les contrôles select et de plage se réduisent avant de
pouvoir déborder. Utilisez un seul champ de recherche avec anti-rebond par barre
d'outils — les modifications en attente d'anti-rebond sont liées à leur
`searchKey`, de sorte que changer de champ de recherche, recevoir des mises à
jour externes de `values` ou appeler la réinitialisation annule immédiatement
les modifications obsolètes en attente, les soumissions répercutées laissent
intactes les frappes plus récentes et le déclenchement fusionne les dernières
valeurs des filtres hors recherche sans redémarrer le minuteur d'anti-rebond lors
de rendus de filtres sans rapport.

Les plages de dates stockent `<key>From` et `<key>To` ; les plages numériques
stockent `<key>Min` et `<key>Max`. La mise à jour d'une plage de dates émet les
deux bornes dans un seul `onChange`, en préservant les autres valeurs de filtres.
Passez `dateRangeTranslations` et `dateRangePickerTranslations` sur
`<FilterToolbar>` pour localiser les champs `date-range` et les fenêtres
contextuelles de calendrier ; un `placeholder` par filtre sur une entrée
`date-range` surcharge le texte d'indication partagé de plage de dates. Une plage
partielle, y compris le zéro numérique, compte comme active et peut être
réinitialisée. `onReset` permet à l'hôte de restaurer ses propres valeurs par
défaut.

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

Utilisez `width` pour les ancrages gauche/droite et `height` pour haut/bas
(il n'existe pas de prop `size` prédéfinie). Variantes via la prop `variant` :
- `temporary` (par défaut) — se superpose au contenu, se ferme au clic sur l'arrière-plan
- `persistent` — décale le contenu
- `permanent` — toujours visible

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="fr" />

Un conteneur d'empilement vertical (`gap` cohérent entre les sections,
`fill` optionnel). Il n'affiche **pas** d'en-tête avec titre ou fil
d'Ariane — composez `<Breadcrumbs>` + un titre au-dessus, ou utilisez une
mise en page. Pour le fil d'Ariane, utilisez le composant autonome
`<Breadcrumbs>` (ci-dessus) :

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Utilisez `DocSidebar` pour les pages et `DocSectionNav` pour les titres de la page
active. Attribuez à chaque page un identifiant stable et un `href` afin qu'elle puisse
s'ouvrir dans un autre onglet. Passez l'identifiant de la page active via `activeId`.
Pour un chapitre qui ne fait que regrouper des rubriques, fournissez ses `children`
et omettez `href`.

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

#### Restaurer la page active avant l'activation {#sidebar-position}

Avec une mise en page Lumen statique, `DocSidebar` enregistre automatiquement
l'initialiseur pour la page active. Un index personnalisé peut reprendre le même
comportement. Placez sa racine **à l'intérieur** d'un élément `nav` ou `aside`
défilant. Utilisez un titre et un identifiant de premier élément stables côté serveur
et côté client.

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

Lumen collecte un initialiseur par document. Il respecte le focus clavier,
les cibles de fragment dans la barre latérale ainsi que le défilement manuel
du lecteur. Le hook serveur renvoie un objet vide en l'absence de moteur de
rendu collecteur ou lorsqu'il est désactivé. Lorsque les scripts sont désactivés,
le lien actif reste marqué et utilisable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="fr" />

`<Accordion>` fonctionne par configuration — passez un tableau `items` (il n'y
a pas d'enfant `<Accordion.Item>`). Un seul panneau ouvert par défaut ; passez
`multiple` pour autoriser l'ouverture de plusieurs panneaux :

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

Structure d'un élément : `{ id, title, subtitle?, content, icon?, disabled? }`.
Un wrapper pratique `<SimpleAccordion>` est également exporté ; il attribue un
`id` déterministe basé sur `useId()` et `aria-controls` sur `AccordionSummary`,
tout en conservant intact tout `id` de lien profond externe lors du SSR et de l'hydratation.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="fr" />

Le module `animate` exporte `AnimateBorder` — une `Box` dotée d'une bordure
dégradée animée — et `MotionLazy`, un fournisseur qui charge paresseusement
les fonctionnalités de framer-motion (il n'existe pas de wrapper d'entrée
générique `<Animate type="fade-up">`) :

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

Intègre un SVG en ligne et lui applique une couleur via un masque CSS (utilise
`currentColor` par défaut — passez n'importe quelle couleur CSS, par exemple un
jeton de thème via `sx`) :

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permet de teinter les icônes sans exporter une copie par couleur.

### Tiroir de paramètres — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="fr" />

Tiroir de paramètres intégré à l'application (mode de thème, mise en page,
préréglage de couleur). Enveloppez l'application dans `<SettingsProvider>`,
montez `<SettingsDrawer>` une seule fois et ouvrez-le via le hook
`useSettingsDrawer` — il n'existe pas de composant unique `<Settings>` avec
des props `open`/`onClose` :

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

L'état s'appuie sur le store de paramètres Prism (`useSettingsStore`
depuis `@omnitron-dev/prism/state`), persisté dans localStorage. Passez `labels`
à `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) pour localiser le titre
du tiroir (relié à `aria-labelledby` du composant Paper), les contrôles du
panneau et les noms des modes de thème.

### Journal des modifications — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="fr" />

Affiche un fil des modifications (il n'existe pas de composant unique
`<Changelog>` — composez un `<ChangelogTimeline>` à partir d'enfants
`<ChangelogEntry>`) :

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

## Accessibilité — dans tout le catalogue {#accessibility--across-the-catalog}

Chaque composant interactif :

- **Gestion du focus** — `useFocusTrap` dans les modales et tiroirs,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) à la fermeture.
- **Navigation au clavier** — prise en charge complète pour les menus, onglets,
  assistants par étapes, palette de commandes et visionneuse.
- **Rôles ARIA** — attributs `role` / `aria-*` appropriés.
- **Texte pour lecteurs d'écran** — utilitaire de style `srOnly`, `SkipLink` et
  `announceToScreenReader` (`@omnitron-dev/prism/core`) pour les boutons à icône
  seule et les indicateurs d'état.
- **Mouvement réduit** — les animations respectent `prefers-reduced-motion`.

Les boutons, champs de saisie et sélecteurs héritent des fondations
d'accessibilité de MUI v9, conformes nativement au niveau WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Chaque composant Prism expose son élément DOM sous-jacent via la prop
standard `ref`. React 19 achemine directement `ref` via les props — il n'y a
**aucun wrapper `forwardRef`** à traverser, et les sites d'appel
consommateurs n'ont pas non plus besoin de `React.forwardRef`.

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

Les composants qui exposent un handle impératif attachent le type du handle
via un champ `ref?: Ref<HandleType>` sur leur interface de props — ergonomie
identique au site d'appel, sans cérémonie `useImperativeHandle` côté
consommateur.

## Props de slot MUI v9 {#mui-v9-slot-props}

Pour les composants disposant de slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism réexporte l'API `slotProps` de MUI v9.
Les anciennes formes `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
fonctionnent toujours pour la rétrocompatibilité mais émettent un avertissement
d'obsolescence en mode développement MUI v9 — migrez vers
`slotProps={{ input: { … } }}`, etc., au fur et à mesure que vous intervenez
sur chaque consommateur.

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

La même migration s'applique à Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) et Autocomplete
(`componentsProps` → `slotProps`).

## Imports des composants {#per-component-subpaths}

Utilisez le barrel des composants pour les contrôles ci-dessous. L'[index des paquets](../../reference/api-index.mdx) répertorie les points d'entrée dédiés aux fonctionnalités plus volumineuses, telles que la carte et l'éditeur de recherche.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Également exportés {#also-exported}

Ces composants sont exportés depuis `@omnitron-dev/prism/components` et ne
disposaient pas d'entrée ici. Ils sont répertoriés avec leurs signatures réelles
plutôt qu'avec des exemples inventés — ce qui manquait était simplement de
mentionner leur existence.

### Listes et mise en page {#lists-and-layout}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Liste fenêtrée basée sur `@tanstack/react-virtual`. Mesure les lignes au montage, ce qui permet de **gérer les hauteurs variables** et d'étendre une ligne sans casser le défilement. Conservez `getKey` stable et passez un nouveau tableau `items` lors d'un réordonnancement afin que les mesures de lignes en cache survivent aux défilements et aux rendus parents sans rapport. Définissez `maxHeight` lorsque le parent n'a pas de hauteur contrainte, par exemple dans un `Dialog` (applique `contain: 'content'` plutôt que `'strict'` afin que les fenêtres à hauteur automatique restent visibles). `onEndReached` mesure la distance de défilement réelle par rapport à `loadMoreThreshold` et se déclenche une fois par atteinte du seuil (et à nouveau lorsqu'une suite ajoutée reste dans la plage) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Enveloppe chaque enfant direct dans une cellule de grille |
| `ContentRoot` | `div` stylisé | Le conteneur typographique dans lequel le moteur de rendu de contenu effectue le rendu |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigation documentaire](#doclayout) avec un rail compact optionnel |

### Contenu {#content}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (dans `@omnitron-dev/prism/components` et `content-renderer`) ajoute la coloration syntaxique ; `MarkdownView` est exporté **uniquement** depuis `@omnitron-dev/prism/components/markdown-view` (et non `@omnitron-dev/prism/components`) et restitue du Markdown + HTML assaini sans grammaires de coloration ; les deux acceptent `math` pour le chargement paresseux de KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un emoji issu d'un jeu sans charger le jeu de données du sélecteur (sous-chemin autonome `@omnitron-dev/prism/components/emoji` ; l'état d'échec SVG Twemoji reste isolé par glyphe `native`) |
| `FlagIcon` | `{ code, … }` | Drapeau de pays, tel qu'utilisé par `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` qui se rabat sur une icône lorsque la source échoue |

### Retours et superpositions {#feedback-and-overlays}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerte intégrée dans le flux plutôt qu'en bordure de page. Pour les erreurs de formulaire, consultez la politique dans [Formulaires](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sans fournisseur — pour une surface qui ne dispose pas de `<PrismProvider>` au-dessus d'elle |
| `CustomPopover` | `{ … }` | Le popover pour lequel `usePopover()` est conçu |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatars superposés avec un compteur de dépassement |

### Graphiques {#charts}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Lignes de légende, utilisables indépendamment d'un graphique |
| `ChartLoading` | `{ sx, className, type }` | Squelette en forme de graphique |

### Éléments internes de navigation {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` et `NavSectionMini`
constituent l'API de navigation et sont documentés ci-dessus. Les briques à
partir desquelles ils sont assemblés — `Nav`, `NavList`, `NavSubList`,
`NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`,
`NavArrow`, `NavSubheader` — sont exportées afin qu'un projet puisse construire
une forme de navigation que les quatre préréglages ne couvrent pas. N'y
recourez que dans ce cas ; les préréglages embarquent les comportements
d'accessibilité.

### Ailleurs {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` et `MapCoverageLayer` disposent de leur
propre page : [Cartes](./maps.md). Les champs `Field.*` se trouvent dans
[Formulaires](./forms.md).

## Documents de recherche {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

`@omnitron-dev/prism/components/research` ajoute un pipeline Markdown préservant la source → document typé → React (et exporte de manière autonome `ResearchDiagram` prenant en charge `embeddedMedia?: 'inline' | 'text'` afin d'accepter les organigrammes strictement textuels avant le chargement de Mermaid tout en conservant les moteurs autres que Mermaid sous forme de blocs source). Importez `@omnitron-dev/prism/components/research/styles.css` une seule fois. Il prend en charge GFM, les ancres de titres Unicode stables, les admonitions, les onglets, KaTeX et les diagrammes Mermaid en mode strict. `parseResearchMarkdown(source, documentId)` renvoie l'arborescence du document, le plan des titres et les diagnostics ; les attributs des nœuds conservent les positions dans la source.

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

Utilisez `$...$` / `$$...$$` pour les formules mathématiques, un bloc délimité `mermaid` pour les diagrammes et un bloc délimité `prism` contenant `{"type":"quantity","version":1,"props":{"value":3}}` pour un widget enregistré. `:::note`, `:::warning` et `:::tabs` avec des `:::tab{label="..."}` imbriqués utilisent la syntaxe de directive. Les widgets personnalisés sont des composants React ordinaires appartenant à l'hôte avec une validation explicite et versionnée des props. La source ne peut ni importer de JavaScript, ni enregistrer de composants, ni accorder d'accès. Les registres appartiennent à chaque document, et non à un état global au processus. `TipTapRenderer` expose également `nodeRenderers` et `inheritRegisteredNodes` ; les enregistrements globaux existants restent pris en charge par défaut, tandis que `ResearchDocument` désactive l'héritage.

Le HTML brut et les constructions non prises en charge restent inertes, accompagnés de diagnostics liés à la source. Les moteurs de diagrammes non pris en charge conservent leur source ; Pintora n'est pas interprété comme du Mermaid. TeX s'exécute avec le mode de confiance désactivé et des limites d'expansion et de taille. La source Mermaid ne peut pas modifier la configuration du moteur de rendu ; le SVG généré est assaini et affiché en tant qu'image SVG isolée, ce qui préserve les styles de mise en page sans injecter dans la page de CSS contrôlé par le document. Les éléments actifs et les liens sont supprimés ; la frontière d'image du navigateur désactive les scripts et les ressources externes. Les changements de thème sont sérialisés. Les diagrammes sont centrés jusqu'à leur largeur naturelle et réduits jusqu'à 75 % sur les écrans étroits avant d'activer le défilement horizontal ; les moteurs de rendu personnalisés peuvent réutiliser `diagramMediaStyle(viewBox, fit)` et `useDiagramFontRevision(fontFamily)` depuis `@omnitron-dev/prism/components/doc-layout`. Passez `sourceProfile="docusaurus"` lors du rendu de contenus utilisant des ancres de titre explicites `{#id}`, des liens de fragment avec espace de noms et des encadrés de style Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, encadrés imbriqués avec des deux-points supplémentaires, balises ouvrantes littérales sans fermeture correspondante, blocs délimités intacts à l'intérieur de code/formules/HTML brut et encadrés placés immédiatement après un commentaire HTML complet ou un `<div>` apparié simple). Pour le rendu de messages privés ou non approuvés, `Markdown` depuis `@omnitron-dev/prism/components/content-renderer` et `MarkdownView` depuis `@omnitron-dev/prism/components/markdown-view` prennent en charge `embeddedMedia="text"` pour afficher les descriptions d'images tout en conservant les liens ordinaires cliquables. Les limites sur la source, l'AST, les blocs et les arêtes bornent les entrées acceptées, **et non le temps d'exécution** : Mermaid s'exécute sur le thread principal du navigateur. Les widgets appartenant à l'hôte doivent respecter indépendamment les politiques d'accessibilité, de ressources, de réseau et d'autorisation de l'hôte. Ce moteur de rendu assure la présentation, et non la vérification de preuves ni une sémantique de preuve spécifique à un domaine. L'hôte est responsable de l'identité immuable des révisions, de la vérification d'empreinte, de l'autorisation et de la publication. Les blocs inconnus ou en échec préservent la source au lieu de se faire passer pour une vérification réussie.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Un éditeur scientifique orienté blocs s'appuyant sur Tiptap/ProseMirror et sur le même contrat Markdown, mathématique, de diagrammes et de widgets que `ResearchDocument`.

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

`initialSource` est intentionnellement une valeur initiale, et non une chaîne contrôlée à chaque frappe. Remplacez la `key` React lors du chargement d'une autre édition ou de la résolution explicite d'un conflit. `onChange` reçoit un `ResearchSnapshot` immuable synchrone (`format`, `blocks`, `getSource()`) ; une opération d'enregistrement n'attend pas une mise à jour différée. Persistez le Markdown renvoyé, et non le JSON interne de ProseMirror. L'hôte gère les révisions, l'autorisation, les requêtes d'enregistrement, les conflits et la collaboration.

| Prop | Rôle |
| ---- | ------- |
| `initialSource` | Markdown initial. La source d'origine est conservée pour les blocs inchangés. |
| `onChange` | Instantané de transaction ; conservez le dernier instantané dans une ref pour éviter de re-rendre toute l'application. |
| `ref` | `getSnapshot()`, `focus()` et `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Verrouille à la fois les contrôles et la surface éditable. |
| `maxSourceLength` | Limite de longueur de la source en unités de code UTF-16, bornée par la limite globale de l'analyseur de recherche. |
| `labels`, `previewLabels` | Contrôles de l'éditeur et libellés partagés de l'aperçu scientifique. |
| `widgets` | Registre `ResearchWidgets` explicite et cloisonné. |
| `insertions` | Recettes de blocs supplémentaires `{ id, label, source, keywords? }` fournies par l'hôte. |
| `blockControls` | Affiche une gouttière contextuelle de bloc (`true` par défaut). Les commandes clavier restent disponibles lorsqu'elle est masquée. |
| `className`, `sx` | Personnalisation de la présentation compatible avec le thème. |

Tapez `/` dans un paragraphe vide pour ouvrir la palette d'insertion. Les titres, listes, listes de tâches, blocs de code, équations en ligne et tableaux GFM simples possèdent une structure éditable. Les équations en bloc, les diagrammes, les widgets enregistrés et la syntaxe non prise en charge conservent leur source sous forme de blocs atomiques dotés d'un aperçu scientifique et d'une boîte de dialogue source. La gouttière contextuelle propose l'insertion et un menu de bloc sur le bloc survolé ou sélectionné. Faites glisser la poignée pour réorganiser ; utilisez le menu sur les appareils tactiles. Ctrl/Commande + Alt + Haut/Bas déplace le bloc courant sans dispositif de pointage. Ces trois voies partagent des transactions ProseMirror basées sur l'identité, rejettent les identités obsolètes et préservent le curseur à l'intérieur d'un paragraphe déplacé. Chaque opération discrète sur un bloc constitue une étape d'annulation indépendante, séparée de la saisie adjacente. Les libellés `blockMenu` et `dragBlock` sont localisables. Une seule gouttière est montée pour le document ; le contenu scientifique n'est pas copié dans un second arbre DOM éditable. Les modifications du document entier et de la source d'un bloc sont des opérations explicites. Le passage à `readOnly` ferme les boîtes de dialogue d'édition ouvertes et verrouille les commandes de transaction. Les fusions de cellules de tableau non prises en charge et les opérations dépassant le budget sont rejetées, et non aplaties ou tronquées silencieusement ; si un filtre ProseMirror rejette une transaction d'édition du document, de la source d'un bloc ou d'un lien, l'éditeur lève `source_rejected` et laisse la boîte de dialogue ouverte en conservant intacte la saisie de l'utilisateur.

Les blocs non modifiés conservent les fins de ligne et la syntaxe d'origine. Les blocs pris en charge modifiés sont sérialisés avec échappement Markdown. Cela ne constitue **pas** une garantie de préservation exacte à l'octet près après chaque modification : un transfert HTML via le presse-papiers peut canoniser le Markdown ordinaire. Les atomes de formule, la source scientifique opaque et la mise en forme prise en charge sont conservés. Les liens de style référence, les tableaux alignés et les constructions inconnues restent des blocs source plutôt que d'être approximés de manière destructrice. Les identifiants de bloc de session ne sont pas des identifiants stables de publication ou de citation ; conservez l'identité immuable de l'édition et les localisateurs de source dans le modèle de l'application.

Les aperçus scientifiques sont activés à proximité de la fenêtre d'affichage. React ne re-rend pas le document parent à chaque transaction ; la sérialisation des blocs inchangés est mise en cache par nœud ProseMirror immuable. La sérialisation et la validation structurelle conservent néanmoins un coût proportionnel à la taille du document, et les vues de nœuds React ont un coût propre. Mesurez la latence de saisie du navigateur séparément de l'analyse ou de la sérialisation ; aucune garantie d'édition en temps constant ni de taille arbitraire de document n'est fournie.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

Une surface React Flow configurable pour des relations de connaissances typées. Le modèle de données est indépendant des coordonnées des nœuds React Flow. Une relation est un nœud de première classe doté d'occurrences d'entrée et de sortie ordonnées et nommées ; elle n'est pas aplatie en arêtes binaires sans lien entre elles.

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

Le composant ne certifie pas la relation. L'hôte détermine si elle représente une citation, une hypothèse, une dérivation ou une autre relation. Les participants répétés dans des rôles différents sont préservés et les cycles sont autorisés. La validation des entrées rejette les identités en double et les références pendantes. Les identifiants d'entités et de relations disposent d'espaces de noms indépendants.

| Prop | Rôle |
| ---- | ------- |
| `data` | `KnowledgeGraphData` contenant des entités et des relations. |
| `visibleBudget` | Nombre maximal de nœuds entité + relation visibles ; 300 par défaut. |
| `labels` | Contrôles, instructions et diagnostics localisés. |
| `onSelect` | Sélection d'une entité ou d'une relation, y compris la désélection. |
| `layout` | Coordonnées fournies par l'hôte pour une `KnowledgeProjection`. |
| `onLayoutChange` | Coordonnées visuelles après un glisser-déposer ; il ne s'agit pas d'une mutation sémantique du graphe. |
| `renderDetails` | Inspecteur de l'hôte pour l'objet sélectionné. |
| `height` | Hauteur de la carte, 560px par défaut. |
| `edgeLabelGap` | Écart minimal dans l'espace du canevas entre les étiquettes de rôle mesurées et les nœuds ; 8 par défaut. |
| `edgeLabelMaxWidth` | Largeur maximale d'une étiquette avant retour à la ligne, en unités du canevas ; 240 par défaut. |
| `className`, `sx` | Style et intégration au thème. |

L'index consultable par recherche et la carte partagent la sélection. Le contrôle d'agrandissement ouvre un espace de travail plein écran accessible dont la boîte de dialogue tire son nom accessible du titre visible du graphe (`aria-labelledby`) tout en conservant la sélection et la disposition ; Échap ou Réduire ferme la boîte de dialogue et rétablit le focus clavier sur le bouton d'agrandissement (`labels.title`, `labels.expand` et `labels.collapse` localisent ces contrôles). Des contrôles d'index accessibles au clavier et une vue en liste offrent des alternatives à la navigation spatiale. Un voisinage borné n'admet une relation qu'accompagnée de toutes ses extrémités. L'interface signale explicitement les relations omises. Un graphe volumineux démarre avec un index à partir duquel l'utilisateur choisit un voisinage ; une arête absente dans cette vue ne signifie pas l'absence de relation. Ne transmettez que des données autorisées : ce budget de présentation ne constitue ni un contrôle d'accès, ni une limite de stockage, ni un substitut à la pagination côté serveur. La grille par défaut est une disposition de départ déterministe, et non un ordre causal. Utilisez `entityNodeId` et `relationNodeId` lorsque vous fournissez des coordonnées.

Les étiquettes de rôle partagent une même couche de placement mesuré. Chaque occurrence ordonnée conserve son texte complet et son identité, y compris pour les participants répétés. Prism mesure la boîte de l'étiquette rendue, passe à la ligne les rôles longs et place les boîtes à l'écart des autres étiquettes et des nœuds. Les étiquettes décalées disposent d'une ligne de rappel en pointillés vers le point médian de leur propre tracé. Le placement est déterministe pour la géométrie mesurée ; il ne prétend pas fournir une disposition globalement minimale ni encoder une priorité sémantique par la position.

Le composant recalcule le placement lorsque les tracés, le texte, les polices ou les dimensions des nœuds changent. Le panoramique et le zoom transforment la même géométrie du monde. Le contrôle d'ajustement à la vue inclut les étiquettes situées en dehors des limites des nœuds ; les modifications ultérieures préservent la fenêtre d'affichage de l'utilisateur. Toutes les arêtes admises restent montées afin que le découpage de la fenêtre d'affichage ne puisse pas écarter silencieusement des rôles ni modifier leur placement. `visibleBudget` limite toujours la projection d'incidence admise. Sélectionnez une ligne pour inspecter sa relation et sa liste complète de ports ordonnés ; l'index consultable par recherche reste une alternative au clavier. Utilisez `useKnowledgeNavigation` depuis `@omnitron-dev/prism/components/knowledge-graph` pour gérer la navigation dans les voisinages imbriqués (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) tout en préservant le focus.

### Choix de moteur et périmètre {#engine-choices-and-scope}

L'éditeur scientifique étend la pile Tiptap/ProseMirror existante, évitant ainsi un second modèle de document incompatible. BlockNote fournit une expérience par blocs prête à l'emploi sur ProseMirror ; Lexical propose un autre système d'état d'éditeur et de plugins ; Slate/Plate, Milkdown, Editor.js et Quill offrent des contrats d'intégration différents. Aucun n'est automatiquement plus rapide pour cette charge de travail. L'approche retenue regroupe le design MUI géré par l'hôte de Prism, la préservation du Markdown et le rendu scientifique sous un même contrat. Les [recommandations de performance](https://tiptap.dev/docs/guides/performance) de Tiptap ont guidé la gestion des abonnements aux transactions et l'isolation du rendu React.

React Flow est utilisé pour les diagrammes de relations interactifs et inspectables. Ses [recommandations de performance](https://reactflow.dev/learn/advanced-use/performance) guident l'implémentation de composants de nœuds stables, de projections mémoïsées et de vues bornées. Les moteurs de rendu Canvas ou WebGL tels que Cytoscape ou Sigma restent des choix possibles au niveau de l'hôte pour les vues d'ensemble agrégées après mesure de l'échelle réelle. Le composant actuel n'est ni un canevas illimité à un million de nœuds ni un moteur de raisonnement sémantique. Les deux composants prennent en charge les libellés, données, politiques et registres d'extensions propres à l'application ; aucun des deux n'exige un backend métier particulier.

L'éditeur de recherche Prism est une interface implémentée indépendamment sur le cœur ouvert Tiptap/ProseMirror. Il n'inclut pas le modèle payant Tiptap Notion. Le style d'interaction par blocs n'est ni un format de stockage ni un modèle de preuve. La collaboration en temps réel, les identités de blocs durables, les brouillons hors ligne, les commandes sémantiques propres à un domaine et la vérification de preuves exigent des protocoles explicites côté hôte et ne sont pas impliqués par les contrôles de blocs. La suite de tests d'acceptation navigateur couvre le glisser-déposer réel, les déplacements au clavier, les mises en page sombres étroites, l'accessibilité et les instantanés exacts des sources sérialisées. Un échantillon distinct de saisie sur 2 000 blocs enregistre les temps beforeinput-to-animation-frame ; il s'agit de mesures de diagnostic locales, et non d'un indicateur INP sur le terrain ni d'une revendication d'éditeur le plus rapide.

### Composants supplémentaires exportés {#additional-exported-components}

| Composant / utilitaire | Point d'entrée | Rôle |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Sélecteur d'émojis avec recherche (jeu de données d'environ 80 ko compressé ; importez-le via son sous-chemin pour le limiter à la route concernée) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Moteur de rendu d'un glyphe d'émoji unique sans le catalogue de recherche du sélecteur |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Moteur de rendu Markdown + HTML assaini sans grammaires de coloration syntaxique (prend en charge `math` pour KaTeX en chargement différé) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Images à ratio d'aspect préservé et boutons d'action accessibles pour avatar/bannière (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Champs de formulaire isolés pour le téléversement de fichiers sans sélecteurs de date/heure ni bundles d'éditeur |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Styles réutilisables de feuille inférieure mobile sous `sm` pour `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Utilitaire de style optionnel pour les puces permettant le retour à la ligne des longs libellés sans espaces tout en évitant la compression des icônes et des contrôles de suppression |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Bloc de diagramme Mermaid autonome avec liste d'autorisation d'organigrammes textuels `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Placement par ordre de priorité d'étiquettes cartographiques sans chevauchement autour des contrôles MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Affichage TipTap structuré en lecture seule sans dépendances d'éditeur |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tableau de comparaison numérique accessible à échelle partagée avec des formes SVG distinctes |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barre de pagination accessible par curseur opaque (`first`, `previous`, `next`, `pending`, `labels`, `status`) avec préservation du focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Utilitaires de formatage exact de décimaux et de montants en jetons, indépendants du serveur (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Fabrique de moniteur de mise à jour indépendante du serveur, sans React ni MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Rail d'éléments horizontal avec ancrage de défilement CSS, `itemWidth` adaptatif et flèches de défilement sensibles au survol |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Puce de compte à rebours sensible à la locale passant par les états `later` → `soon` → `urgent` → `overdue` avec une infobulle `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Emplacement pliable en mode `tile`/`banner`/`compact` avec état de chargement préservant la mise en page |
| `useAccordion` | `@omnitron-dev/prism/components` | Utilitaire de gestion d'état d'accordéon contrôlé ou non contrôlé |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Déclencheur impératif de périmètre d'erreur et utilitaires d'analyse de pile d'appels |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin Markdown pour les spoilers et utilitaires de conversion HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitives et extensions personnalisables de barre d'outils TipTap |

## Imports sélectifs de composants {#opt-in-component-imports}

Console importe ses composants via des points d'entrée de package dédiés. Chaque point d'entrée dispose à la fois du code JavaScript et des déclarations de types dans le build publié, permettant aux applications d'utiliser la navigation, le retour utilisateur et les tableaux de données sans charger de cartes ni d'éditeurs de texte enrichi.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Les groupes de composants suivants peuvent être importés indépendamment :

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ainsi que les sous-chemins de feuilles de style dédiés `*/styles.css` pour `content-renderer`, `knowledge-graph`, `map`, `research` et `research-editor`).

Utilisez `@omnitron-dev/prism/core` (ou `@omnitron-dev/prism/core/ltr` pour les applications uniquement en sens gauche-à-droite sans `stylis-plugin-rtl`) pour `PrismProvider` et ses hooks principaux, `@omnitron-dev/prism/ui` pour les primitives légères MUI v9 et `PrismDatePicker`, `@omnitron-dev/prism/layouts` pour la composition de mises en page, `@omnitron-dev/prism/state` pour les stores, `@omnitron-dev/prism/netron` pour le RPC et les gardes d'authentification, ainsi que les points d'entrée indépendants du serveur `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` lorsque vous souhaitez éviter les dépendances d'interface client. Le point d'entrée racine reste compatible, mais les imports sélectifs offrent aux applications consommatrices un contrôle plus fin sur leur graphe de dépendances.

## Voir aussi {#see-also}

- [Blocs](./blocks.md) — assemblages pleine page construits à partir de composants
- [Mises en page](./layouts.md) — composants de structure globale
- [Formulaires](./forms.md) — `<Field>` + formulaires pilotés par schéma
- [Catalogue des hooks](./hooks-catalog.md) — l'ensemble des 55 hooks React
- [Thème](./theme.md) — couleurs, typographie, mode sombre
