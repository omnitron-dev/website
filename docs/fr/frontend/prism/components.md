---
sidebar_position: 2
id: "fr/frontend/prism/components"
slug: "/fr/docs/frontend/prism/components"
title: "Catalogue des composants"
description: "Référence par composant pour les widgets de Prism."
locale: "fr"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Catalogue des composants {#components-catalog}

Choisissez une tâche, testez l'exemple et ouvrez **Source code** pour inspecter le TypeScript.
La référence reste accessible même lorsque JavaScript est désactivé.

| Tâche | Aller à |
| --- | --- |
| Expliquer une erreur ou afficher une progression | [État et retours utilisateur](#status--feedback) |
| Proposer un rechargement sans perdre un brouillon | [Notifications de mise à jour](#update-notices) |
| Présenter des enregistrements | [Affichage des données](#data-display) |
| Naviguer entre les écrans | [Navigation](#navigation) |
| Recueillir des saisies | [Formulaires](#input--form) |
| Organiser une page | [Utilitaires de mise en page](#layout--utility) ou [mises en page](./layouts.md) |
| Assembler un espace de travail documentaire | [Mise en page de document](#doclayout) ou [espaces de travail de recherche](./research.md) |

Utilisez les [blocs](./blocks.md) pour des sections d'écran complètes.
Consultez [les importations](#per-component-subpaths) et [le comportement au clavier](#accessibility--across-the-catalog)
avant d'intégrer un composant.

## État et retours utilisateur {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Cet exemple démarre dans un état valide. Sélectionnez **Show validation error** pour inspecter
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

| Prop | Type | Par défaut | Notes |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Détermine l'icône et la couleur |
| `title` | `ReactNode` | — | Ligne d'en-tête en gras |
| `onClose` | `() => void` | — | Affiche le bouton de fermeture |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Poids visuel |
| `icon` | `ReactNode \| false` | (dérivé) | Surcharge (ou `false` pour masquer) |
| `closable` | `boolean` | `false` | Affiche le bouton de fermeture |

**`<FormAlert>`** est la surface canonique pour les erreurs de formulaire **en ligne** —
les composants toast/snackbar sont réservés aux événements transitoires en arrière-plan.
Sa valeur par défaut est `severity="error"` ; passez le message en tant que
**children** (il n'y a pas de prop `error`). Associez-le à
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

### Notifications de mise à jour {#update-notices}

Gardez l'éditeur monté lorsqu'un nouveau build arrive. Créez un seul moniteur par
application et affichez sa notification au-dessus du routeur. Le lecteur appartient à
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
de terminaison d'état de confiance qui autorise ou met explicitement fin au blocage. Décidez comment
afficher chaque état avant d'activer une réponse bloquante.

| Instantané | Ce que l'utilisateur voit | Quand cela change |
| --- | --- | --- |
| `current` | Aucune notification | Également l'instantané initial du serveur, avant la première lecture. |
| `scheduled` | Une annonce non bloquante | Le paramètre optionnel `checkAt` en millisecondes epoch demande une autre lecture. L'atteindre ne peut pas déclencher un blocage. |
| `holding` | Une fenêtre modale avec un `title` obligatoire | Un état vérifié ou `updates.hold(data)` après un refus de maintenance authentifié. |
| `unconfirmed` | La notification bloquante reste ouverte | Une lecture a échoué ou la connectivité a été perdue pendant le blocage. Proposez `updates.refresh()`. |
| `available` / `load-error` | Une notification non bloquante avec l'action que vous fournissez | Un build différent ou une erreur de préchargement Vite. Une erreur de ressource seule ne peut pas prouver une mise à jour. |

`useUpdateMonitor` démarre et libère l'observateur avec son composant.
Les intervalles par défaut sont de 60 secondes en fonctionnement normal et de 5 secondes en cas de blocage.
Les lectures expirent au bout de 5 secondes. Les onglets masqués ou hors ligne arrêtent l'interrogation et
revérifient au retour. Une lecture échouée seule ne peut pas lever un blocage. Gardez le
formulaire monté derrière la fenêtre modale. La touche Échap et les clics sur l'arrière-plan ne peuvent pas la
fermer. Le moniteur ne recharge jamais l'onglet et ne réessaie jamais une opération utilisateur.
Découvrez comment [Console gère une route en échec](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="fr" />

Notifications globales transitoires. Monté une seule fois par `<PrismProvider>` ;
déclenchez-le depuis n'importe où :

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
```

| Prop | Type | Par défaut |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` expose également les raccourcis `success` / `error` / `warning` /
`info` / `close`. Le nombre maximal empilé est configuré au niveau du
fournisseur (`maxSnackbars`).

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
pendant sa résolution. Un préréglage `<DeleteDialog>` est également exporté.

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

Barre de chargement sur toute la zone d'affichage — l'usage typique est le fallback de Suspense :

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passez `portal` pour effectuer le rendu via un portail, ou surchargez l'indicateur
de progression via `slots.progress` / `slotProps.progress`.
`SplashScreen` (plein écran avec marque) et `Spinner` (en ligne) sont
également exportés.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="fr" />

Espace réservé animé pendant le chargement des données.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` encapsule le composant Skeleton de MUI (`variant` : `text` /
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

Intercepte les erreurs de rendu synchrones. N'intercepte pas les erreurs asynchrones ni celles
des gestionnaires d'événements — celles-ci passent par les gestionnaires d'erreurs globaux de `window`.
Omettez `fallback` pour utiliser l'écran d'erreur intégré (avec les détails de pile
en mode développement).

Placez une limite d'erreur de route autour de l'outlet et conservez les éditeurs persistants
à l'extérieur. Si une nouvelle valeur de `resetKeys` provoque l'échec, la limite
affiche le fallback une fois. Une modification ultérieure des clés réinitialise un
fallback déjà visible. Cela évite de réessayer la route en échec pendant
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

Variantes linéaire et circulaire ; modes déterminé et indéterminé.
(Il n'existe pas d'export unique `<Progress>` — choisissez le
composant spécifique.)

`CountdownRing` effectue un compte à rebours jusqu'à une **échéance** (`Date` ou chaîne
ISO), et non pendant une durée : il survit à un remontage et à un
onglet mis en arrière-plan, deux cas qu'un minuteur basé sur une durée gère mal.
`totalMs` sert uniquement de dénominateur pour la fraction remplie — omettez-le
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

`StatCard` prend `label` et `value` (tous deux obligatoires), ainsi que
`change` (un pourcentage, affiché avec sa direction), `icon`,
`color`, `subtitle` et `loading`. Il étend
`Omit<CardProps, 'children'>`, donc `title` est une prop valide —
héritée de `Card` — mais elle correspond à l'*en-tête de la carte*, et non à la
statistique. Une tuile recevant `title` et `total` affiche un en-tête avec une
statistique vide en dessous, ce qui explique pourquoi une mauvaise paire ne semble pas
cassée au premier coup d'œil.

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------ | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Poids visuel |
| `title` | `ReactNode` | — | Titre de l'en-tête de la carte |
| `subheader` | `ReactNode` | — | Sous-titre de l'en-tête de la carte |
| `headerAction` | `ReactNode` | — | Emplacement d'en-tête en haut à droite |
| `actions` | `ReactNode` | — | Ligne d'actions en pied de carte |
| `disablePadding` | `boolean` | `false` | Supprime le rembourrage du contenu |

Card étend le composant `Card` de MUI ; les props MUI (`onClick`, `elevation`,
`sx`, …) sont donc transmises directement. `CardSection` et `StatCard` sont également
exportés. Les cartes sont généralement disposées dans un `<Grid>` — `<Card>`
lui-même ne gère pas la mise en page.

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
| `src` | `string` | — | URL de l'image ; bascule sur les initiales en cas de repli |
| `name` | `string` | — | Utilisé pour les initiales et le texte alternatif |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Point indicateur de statut |
| `badge` | `ReactNode` | — | Badge d'angle (par ex. un compteur) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Le repli est **déterministe** — un même nom produit toujours
la même couleur et les mêmes initiales, afin que les utilisateurs soient visuellement identifiables
même sans photo.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="fr" />

`<Badge>` encapsule le composant Badge de MUI (utilisez `badgeContent` / `variant="dot"`).
Pour afficher un compteur superposé, l'assistant `<CountBadge>` (avec `count` /
`max`) est plus ergonomique ; `<StatusDot>` affiche un point de statut
autonome :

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

Le tableau de bas niveau. Pour la plupart des tableaux applicatifs, préférez
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (réexporté depuis `components/admin-filters`),
qui ajoutent le filtrage, le tri, la pagination et les actions sur les lignes.

`<Table>` est piloté par configuration — passez `columns` + `data` (il ne s'agit pas
d'une composition à la MUI de `<TableRow>` / `<TableCell>`) :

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
Le composant prend également en charge les props `selectable`, `sortable`, `paginated`
et `loading` (voir `TableProps`). `Table` et `AdminDataTable` utilisent tous deux un
`TableViewport` borné et focalisable au clavier, doté d'un `scrollLabel` localisable.
La pagination reste en dehors de la zone de défilement et s'adapte à la largeur du conteneur ;
`maxHeight` limite les lignes. Les cellules d'en-tête fixes utilisent une surface de thème opaque.
Les lignes dotées de `onRowClick` acceptent les touches Entrée et Espace lorsque la ligne elle-même a le focus ;
les événements clavier provenant des contrôles imbriqués conservent leur comportement d'origine.

Utilisez `TableColumn.minWidth` ou la prop `sx` du tableau pour conserver des colonnes lisibles.
`AdminDataTable` accepte `minWidth` pour le tableau et `ColumnDef.minWidth` pour
chaque colonne. Pour un tableau MUI composé, réutilisez directement le même viewport :

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Gardez la pagination en dehors de `TableViewport`. Il fournit la zone de défilement, et non les données
de lignes, le tri ou une seconde implémentation de pagination.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="fr" />

Encapsuleur ApexCharts avec valeurs par défaut adaptées au thème.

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
(couleurs, quadrillage, infobulles, polices). Passez toujours par lui
plutôt que de transmettre des options ApexCharts brutes — cela garantit
la cohérence du thème.

Le point d'entrée autonome `components/chart` maintient les graphiques hors du fichier barrel
principal des composants d'une application. La bibliothèque de tracé se charge de manière différée. Les hauteurs numériques réservent
l'espace du graphique pendant le chargement ; l'encapsuleur peut se réduire à l'intérieur d'espaces de travail flex/grid.
Les infobulles et les légendes héritent du thème actif, y compris des préfixes de variables CSS
personnalisés. `prefers-reduced-motion` désactive les animations même si un appelant les active.

Pour les séries temporelles opérationnelles, utilisez des lignes droites, des unités explicites et des étiquettes d'heure
locale/UTC. `{ x, y: null }` représente les échantillons manquants ; ne les remplacez pas par zéro et ne reliez pas
les longues interruptions. Fournissez un nom accessible (`role="img"`, `aria-label`) ainsi qu'une alternative
tabulaire lorsque les valeurs exactes comptent. Les contrôles de sélection doivent être des boutons ordinaires
utilisables au clavier, placés en dehors de l'image. `ChartLegends` renvoie à la ligne les étiquettes longues.

Valeurs `type` prises en charge : `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Il n'y a pas de type `column` — utilisez `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="fr" />

Les diapositives sont passées en tant qu'**enfants** (et non via une prop tableau `slides`) :

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Type | Défaut |
| ---- | ---- | ------ |
| `children` | `ReactNode` (diapositives) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="fr" />

Pilotez l'état d'ouverture et l'index avec `useLightbox`, puis déstructurez
`getLightboxProps()` sur `<Lightbox>` (qui accepte un tableau
`slides`). Il n'y a pas de prop `controller` :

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

Ajoute : un conteneur à ratio d'aspect via `ratio` (aucun décalage de mise en page),
un repli en cas d'erreur (URL `fallbackSrc` ou un `ReactNode` `fallback`),
le chargement différé par défaut (à désactiver avec `disableLazy`), et un
`placeholder` de chargement optionnel. (Le nom de la prop est `ratio` — et non
`aspectRatio`.)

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

| Prop | Type | Défaut | Notes |
| ---- | ---- | ------ | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Le fil d'Ariane |
| `heading` | `string` | — | Titre de page au-dessus du fil d'Ariane |
| `activeLast` | `boolean` | `false` | Garde le dernier élément cliquable |
| `backHref` | `string` | — | Affiche une flèche de retour avant le titre |
| `action` | `ReactNode` | — | Emplacement d'action à droite |
| `linkComponent` | `ElementType` | — | `Link` du routeur pour la navigation côté client |

Passez `linkComponent` (par exemple `Link` de react-router) pour conserver la navigation côté client sur les liens du fil d'Ariane. Donnez de vraies destinations aux éléments ancêtres et laissez la page courante sans `href`. La page courante est annoncée via `aria-current="page"`. Ce site inclut le correctif Prism qui maintient les deux niveaux lisibles dans le thème actif avant l'hydratation.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="fr" />

Menu déroulant. S'associe à `<IconButton>` ou à n'importe quel déclencheur :

`<Menu>` est piloté par la configuration — passez `items` (un `MenuItemDef[]`) et gérez l'état d'ouverture et d'ancrage avec le hook `useMenu`. Il n'y a pas de composants enfants `<MenuItem>` / `<MenuDivider>` :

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
Une variante `<ContextMenu>` est également exportée pour les menus contextuels au clic droit.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="fr" />

Menu déroulant multi-colonnes pour les sites à navigation profonde. Il est piloté par la configuration — passez un tableau `data` (il n'y a pas de composant enfant `<MegaMenuColumn>`). Utilisez `MegaMenu` (automatique), ou les variantes explicites `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` :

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

Cartes compactes pour les hubs de navigation. `<NavCard>` navigue via `to` + `linkComponent` (et non `href`) ; `icon` est un `ReactNode`. `<NavCardGrid>` passe automatiquement à la ligne selon `minTileWidth` (et non un nombre fixe de `columns`) :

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

Constructeur de navigation latérale. `<DashboardLayout>` l'utilise en interne ; vous pouvez l'utiliser de façon autonome :

Piloté par une prop `data` — un tableau de sections, chacune comportant un `subheader` optionnel et un tableau `items` (l'état actif est déduit automatiquement du routeur) :

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` sont les variantes de mise en page explicites.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="fr" />

Barre de chargement en haut de page — s'affiche lors des transitions de route. Fournissez-lui le `pathname` courant (et éventuellement `search`) depuis le routeur ; elle se termine lorsqu'ils changent :

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (100 ms par défaut) évite un clignotement lors des transitions rapides.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="fr" />

`<Stepper>` est piloté par la configuration — passez un tableau `steps` (il n'y a pas de composant `<Step>` distinct) :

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

Horizontal par défaut ; passez `orientation="vertical"` pour un stepper latéral. `StepperActions` + `useStepper` couvrent le câblage suivant/précédent/réinitialisation.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="fr" />

Il n'y a pas de composant `<Tab>` distinct. Passez soit un tableau `tabs` composé d'objets `{ value, label, content }`, soit des enfants `<TabPanel>` — `<Tabs>` construit la barre d'onglets à partir de `value` / `label` de chaque panneau et affiche le panneau actif. `onChange` reçoit directement la nouvelle valeur.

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

Le hook `useTabs` gère l'état de la valeur active pour vous lorsque vous en avez besoin en dehors du composant.

En mode non contrôlé, les onglets sélectionnent un élément activé. Si tous les éléments sont désactivés, aucun panneau n'est actif. Pour un aperçu en lecture seule ou une vue en attente d'hydratation, conservez la sélection dans un état contrôlé `value` et `onChange`. Le contenu sélectionné reste lisible tandis que `disabled` bloque la saisie ; réactiver les onglets préserve ensuite cette sélection.

Pour rendre des onglets individuellement fermables, définissez `closable: true` sur chaque élément et fournissez `onClose(value)`. L'icône de fermeture fait partie de l'onglet, et la touche **Suppr** demande la fermeture lorsque l'onglet a le focus. Cliquer sur fermer ne sélectionne pas un onglet inactif. `closeDisabled` suspend la fermeture tout en laissant la sélection disponible ; `closeLabel` fournit un nom accessible localisé. Les mêmes options fonctionnent sur les enfants `TabPanel`. La fermeture est une demande : l'appelant gère la confirmation et la suppression, ainsi que la sélection en mode contrôlé. Le focus se déplace vers l'onglet disponible suivant après suppression, ou vers l'onglet précédent lors de la fermeture du dernier onglet. Lorsque tous les onglets sont supprimés, l'appelant doit placer le focus sur son contrôle de création ou sur une autre action logique suivante. Par défaut, les onglets restent non fermables.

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

Enveloppez le contenu dans `<ScrollSpyProvider>`, marquez chaque zone suivie avec `<ScrollSpySection id="…">`, et lisez la section visible depuis le hook `useScrollSpy()` (`activeId`) pour piloter votre propre navigation. Il n'existe pas de composant de navigation tout-en-un `<ScrollSpy items={…}>` :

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

Suit la section actuellement visible via `activeId`. Utilisé par les pages de documentation.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="fr" />

Fait défiler la fenêtre tout en haut à chaque changement de route — passez le `pathname` courant depuis le routeur :

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Cela réinitialise le défilement lors de la navigation — ce n'est pas un bouton flottant « retour en haut ». Pour cela, consultez le hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="fr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Personnalisation multi-navigateurs du défilement natif. Avec un pointeur précis, le curseur reste transparent au repos et apparaît au survol du conteneur ou lors d'un focus clavier à l'intérieur. Sa visibilité ne modifie pas la taille de la zone de défilement. Les entrées tactiles et le mode à couleurs forcées conservent la découvrabilité des contrôles natifs.

`autoHide` vaut `true` par défaut ; définissez `autoHide={false}` pour un curseur persistant. `hideScrollbar` masque toujours explicitement la barre tout en préservant le défilement. La base CSS partagée confère le même comportement aux zones de débordement imbriquées.

## Saisie et formulaires {#input--form}

### `Field` (espace de noms : `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="fr" />

`Field` est un **espace de noms** d'entrées intégrées à react-hook-form —
vous utilisez `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
et non un unique élément polymorphe `<Field>`. Chaque champ lit les
données depuis le `FormProvider` de react-hook-form englobant via `name` :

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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, et bien d'autres.

Chaque champ texte étend les props `TextField` de MUI ainsi que :

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `name` | `string` | Correspond au champ react-hook-form (requis) |
| `rules` | `RegisterOptions` | Règles de validation react-hook-form par champ |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Hérités de `TextField` de MUI |

Lorsque vous enveloppez le formulaire dans [`<SchemaProvider>`](./forms.md),
les messages du schéma Zod sont transmis aux champs (avec prise en charge de l'i18n) ;
`rules` les surcharge par champ.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="fr" />

Une petite puce de statut/catégorie (et non un `<label>` de formulaire HTML). Utilisez
`color` + `variant` pour les pastilles de statut ; `StatusLabel` et
`BooleanLabel` sont des préréglages :

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Le point d'entrée isolé est `@omnitron-dev/prism/components/label`. Les variantes sont
`soft` (par défaut), `filled`, `outlined` et `inverted`. Les étiquettes colorées `soft`
mesurent le contraste par rapport à leur remplissage translucide composé sur la surface
`paper` du thème, plutôt que sur la couleur `paper` seule. Elles sélectionnent un ton avec un
contraste d'au moins 4,5:1 pour le texte de petite taille, en utilisant l'échelle tonale étendue
de Prism si nécessaire. Cela gère également les préréglages ayant des rôles tonaux inversés en
mode sombre. Les étiquettes `inverted` utilisent leur surface blanche pour la comparaison.

Les couleurs restent liées aux variables CSS du thème et au préfixe personnalisé. Les palettes
MUI standard sans ton adapté, ou les couleurs de marque qui ne peuvent être résolues que par
le navigateur, se rabattent sur un texte sémantique. `sx` peut surcharger la présentation ;
lorsque vous modifiez la couleur de surface ou de texte, vérifiez le contraste résultant.
Conservez un libellé d'état explicite en plus de la couleur et utilisez des tailles de texte
lisibles à l'intérieur des visualisations mises à l'échelle.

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

Lorsque `debounce > 0`, `onChange` se déclenche autant de ms après que
l'utilisateur arrête de taper (il reçoit la chaîne brute) — vous évitant
d'avoir à câbler `useDebouncedValue` à chaque appel. Un bouton d'effacement
est intégré. `aria-label` nomme le champ indépendamment de son `placeholder` ;
`clearTooltip` nomme le bouton d'effacement.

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
`translations` pour localiser la boîte de dialogue. Un composant `<DateRangeInput>`
(le formulaire en ligne à deux champs) est également exporté.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="fr" />

Pour les saisies de durée (TTL, délais d'expiration). La valeur est une durée
**en secondes** (`null` = permanent/indéfini) :

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` reçoit un `number | null` (secondes). Passez `labels`
pour localiser les chaînes d'unités.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="fr" />

Liste déroulante de pays ISO 3166 avec drapeaux et recherche. Elle est
**sans ressources intégrées** — le consommateur fournit la liste `options` (et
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

La valeur et le changement correspondent au code ISO 3166-1 alpha-2 en minuscules.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="fr" />

Éditeur de texte enrichi basé sur TipTap et moteur de rendu en lecture seule. La
prop `toolbar` accepte un **préréglage** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou une configuration explicite
`{ items: [...] }` — pas un tableau nu :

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

Les modifications sont transmises de manière synchrone lors de la transaction de l'éditeur ;
appliquez un anti-rebond à la persistance ou aux aperçus coûteux dans l'hôte, et non sur
le brouillon de référence.

Le format de stockage est le document JSON de TipTap — portable entre
l'édition et l'affichage, indexable pour la recherche plein texte, et plus sûr que le HTML brut.
(L'export du moteur de rendu est `TipTapRenderer` — notez le T majuscule.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="fr" />

Utilisez le point d'entrée dédié pour afficher des documents TipTap enregistrés, du Markdown ou du HTML. Importez la feuille de style une fois dans le point d'entrée de l'application si le contenu inclut du code avec coloration syntaxique. Le moteur de rendu sélectionne le format à partir du contenu qu'il reçoit.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props : `content`, `compact`, `className`, `sx`,
`markdownComponents` et `routerLinkComponent` (passez un `Link`
compatible avec votre routeur pour garder la navigation interne côté client).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="fr" />

Palette de commandes de type `Cmd+K`. Elle gère elle-même son état d'ouverture via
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

Chaque action suit la forme `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Correspondance floue sur `title` + `keywords` ; touches
fléchées + Entrée ; Échap ferme la palette. Passez `open` / `onOpenChange` pour
le mode contrôlé.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="fr" />

Barre d'outils de filtres au-dessus des tableaux d'administration — types de filtres
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
L'état est centralisé : déclarez `filters` (un tableau `FilterConfig[]`),
conservez un unique objet `values` et mettez à jour via un seul `onChange` :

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

Chaque filtre est `{ key, type, label, options?, … }`. Le module
exporte également `AdminDataTable`, `StatusChip` et `AmountCell` pour
les interfaces de tableaux d'administration. (Il n'y a pas d'export `<AdminFilters>`
ni d'enregistrement de vue intégré.) Les contrôles passent à la ligne dans leur largeur
disponible. Un filtre `search` s'étend pour occuper l'espace libre ; les contrôles de
sélection et de plage rétrécissent avant de pouvoir déborder. Utilisez un seul champ de
recherche avec anti-rebond par barre d'outils.

Les plages de dates stockent `<key>From` et `<key>To` ; les plages numériques stockent
`<key>Min` et `<key>Max`. La mise à jour d'une plage de dates émet les deux bornes dans un
seul `onChange`, en préservant les autres valeurs de filtre. Une plage partielle, y compris
le zéro numérique, compte comme active et peut être réinitialisée. `onReset` permet à
l'hôte de restaurer ses propres valeurs par défaut.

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

Utilisez `width` pour les ancrages à gauche/droite et `height` pour haut/bas
(il n'y a pas de prop `size` prédéfinie). Variantes via la prop `variant` :
- `temporary` (par défaut) — s'affiche en superposition, se ferme au clic sur l'arrière-plan
- `persistent` — décale le contenu
- `permanent` — toujours visible

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="fr" />

Un conteneur de contenu en pile verticale (`gap` de section cohérent,
`fill` optionnel). Il n'affiche **pas** d'en-tête de titre ou de fil d'Ariane —
composez `<Breadcrumbs>` + un titre au-dessus, ou utilisez une mise en page.
Pour le fil d'Ariane, utilisez le composant autonome `<Breadcrumbs>` (ci-dessus) :

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Utilisez `DocSidebar` pour les pages et `DocSectionNav` pour les titres de la page
courante. Donnez à chaque page un identifiant stable et un `href` afin qu'elle puisse
s'ouvrir dans un autre onglet. Passez l'identifiant de la page courante à `activeId`.
Pour un chapitre qui ne fait que regrouper des sujets, fournissez ses `children` et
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

#### Restaurer la page courante avant l'activation {#sidebar-position}

Avec une mise en page Lumen statique, `DocSidebar` enregistre automatiquement l'initialiseur
pour la page courante. Un index personnalisé peut utiliser le même comportement.
Placez sa racine **à l'intérieur** d'un élément `nav` ou `aside` défilant. Utilisez un titre
et un identifiant du premier élément stables côté serveur et côté client.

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

Lumen collecte un initialiseur par document. Il respecte la navigation clavier,
les cibles de fragment dans la barre latérale et le défilement manuel du lecteur.
Le hook serveur renvoie un objet vide sans moteur de rendu collecteur ou lorsqu'il est
désactivé. Lorsque les scripts sont désactivés, le lien courant reste marqué et utilisable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="fr" />

`<Accordion>` est piloté par configuration — passez un tableau `items` (il n'y a
pas de composant enfant `<Accordion.Item>`). Ouverture unique par défaut ; passez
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

Forme d'un élément : `{ id, title, subtitle?, content, icon?, disabled? }`.
Un wrapper pratique `<SimpleAccordion>` est également exporté.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="fr" />

Le module `animate` exporte `AnimateBorder` — une `Box` dotée d'une
bordure dégradée animée — et `MotionLazy`, un fournisseur qui charge
à la demande les fonctionnalités de framer-motion (il n'y a pas de wrapper
d'entrée générique `<Animate type="fade-up">`) :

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

Intègre un SVG en ligne et applique une couleur via un masque CSS (utilise
`currentColor` par défaut — passez n'importe quelle couleur CSS, par exemple un
jeton de thème via `sx`) :

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Vous permet de teinter les icônes sans exporter une copie par couleur.

### Tiroir de paramètres — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="fr" />

Tiroir de paramètres intégré à l'application (mode du thème, mise en page, préréglage de couleurs).
Enveloppez l'application dans `<SettingsProvider>`, montez `<SettingsDrawer>`
une seule fois et ouvrez-le via le hook `useSettingsDrawer` — il n'existe pas
de composant unique `<Settings>` avec des props `open`/`onClose` :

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
depuis `@omnitron-dev/prism/state`) — persisté dans `localStorage`.

### Journal des modifications — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="fr" />

Affiche un fil de modifications (il n'y a pas de composant unique `<Changelog>` —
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

## Accessibilité — dans tout le catalogue {#accessibility--across-the-catalog}

Chaque composant interactif :

- **Gestion du focus** — `useFocusTrap` dans les fenêtres modales/tiroirs,
  `useReturnFocus` à la fermeture.
- **Navigation clavier** — complète pour les menus, onglets,
  assistants par étapes, la palette de commandes et la visionneuse.
- **Rôles ARIA** — attributs `role` / `aria-*` conformes.
- **Texte pour lecteur d'écran** — `<VisuallyHidden>` pour les boutons
  à icône seule et les indicateurs d'état.
- **Mouvement réduit** — les animations respectent `prefers-reduced-motion`.

Les boutons / champs / sélecteurs héritent de la base d'accessibilité de MUI v9,
qui est conforme WCAG 2.1 AA par défaut.

## Refs (React 19) {#refs-react-19}

Chaque composant Prism expose son élément DOM sous-jacent via
la prop standard `ref`. React 19 transmet `ref` directement dans les props —
il n'y a **aucun wrapper `forwardRef`** à traverser,
et les sites d'appel consommateurs n'ont pas non plus besoin de `React.forwardRef`.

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

Les composants qui exposent un handle impératif attachent le type
de ce handle via un champ `ref?: Ref<HandleType>` sur leur interface de props —
ergonomie identique au site d'appel, sans le cérémonial de `useImperativeHandle`
côté consommateur.

## Props de slot MUI v9 {#mui-v9-slot-props}

Pour les composants dotés de slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism réexporte l'API `slotProps` de MUI v9.
Les anciennes formes `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
fonctionnent toujours par souci de rétrocompatibilité, mais émettent un avertissement
d'obsolescence en mode développement MUI v9 — migrez vers `slotProps={{ input: { … } }}`,
etc., au fur et à mesure que vous intervenez sur chaque consommateur.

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

## Imports de composants {#per-component-subpaths}

Utilisez le barrel des composants pour les contrôles ci-dessous. L'[index des packages](../../reference/api-index.mdx) répertorie les points d'entrée dédiés aux fonctionnalités plus volumineuses, telles que la carte et l'éditeur de recherche.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Également exportés {#also-exported}

Ces composants sont exportés depuis `@omnitron-dev/prism/components` et n'avaient
pas encore d'entrée ici. Ils sont répertoriés avec leurs signatures réelles plutôt
qu'avec des exemples inventés — l'information manquante était simplement leur existence.

### Listes et mise en page {#lists-and-layout}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Liste virtualisée reposant sur `@tanstack/react-virtual`. Elle mesure les lignes lors de leur montage, ce qui permet de **gérer les hauteurs variables** et d'agrandir une ligne sans casser le défilement. `getKey` doit être stable — c'est ce qui survit à un réordonnancement. Définissez `maxHeight` lorsque le parent n'a pas de hauteur contrainte, par exemple dans un Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Enveloppe chaque enfant direct dans une cellule de grille |
| `ContentRoot` | `div` stylisé | Le conteneur typographique dans lequel le moteur de rendu de contenu dessine |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigation de document](#doclayout) avec un rail compact optionnel |

### Contenu {#content}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `Markdown` | `{ children, className, … }` | Moteur de rendu Markdown utilisé par les pages de contenu |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Un emoji issu d'un jeu donné, sans charger l'ensemble de données du sélecteur |
| `FlagIcon` | `{ code, … }` | Drapeau de pays, tel qu'utilisé par `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` qui se rabat sur une icône lorsque la source échoue |

### Retours et superpositions {#feedback-and-overlays}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerte intégrée dans le flux plutôt qu'en bordure de page. Pour les erreurs de formulaire, consultez la politique dans [Formulaires](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sans le fournisseur — pour une surface qui n'a pas de `<PrismProvider>` au-dessus d'elle |
| `CustomPopover` | `{ … }` | Le popover pour lequel `usePopover()` est conçu |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatars superposés avec un compteur de débordement |

### Graphiques {#charts}

| Composant | Signature | Description |
| --------- | --------- | ----------- |
| `ChartLegends` | `{ … }` | Lignes de légende, utilisables indépendamment d'un graphique |
| `ChartLoading` | `{ sx, className, type }` | Squelette en forme de graphique |

### Éléments internes de navigation {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` et `NavSectionMini`
constituent l'API de navigation et sont documentés ci-dessus. Les briques à partir
desquelles ils sont assemblés — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sont
exportées afin qu'un projet puisse construire une forme de navigation que les quatre
préréglages ne couvrent pas. N'y faites appel que dans ce cas ; les préréglages
intègrent déjà le comportement d'accessibilité.

### Ailleurs {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` et `MapCoverageLayer` disposent de leur propre
page : [Cartes](./maps.md). Les champs `Field.*` se trouvent dans [Formulaires](./forms.md).

## Documents de recherche {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="fr" />

`@omnitron-dev/prism/components/research` ajoute une chaîne Markdown préservant la source → document typé → React. Importez `@omnitron-dev/prism/components/research/styles.css` une seule fois. Il prend en charge GFM, les ancres de titre Unicode stables, les admonitions, les onglets, KaTeX et les diagrammes Mermaid stricts. `parseResearchMarkdown(source, documentId)` renvoie l'arbre du document, le plan des titres et les diagnostics ; les attributs de nœud conservent les positions dans la source.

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

Utilisez `$...$` / `$$...$$` pour les formules mathématiques, un bloc délimité `mermaid` pour les diagrammes et un bloc délimité `prism` contenant `{"type":"quantity","version":1,"props":{"value":3}}` pour un widget enregistré. `:::note`, `:::warning` et `:::tabs` avec des `:::tab{label="..."}` imbriqués utilisent la syntaxe des directives. Les widgets personnalisés sont des composants React ordinaires appartenant à l'hôte, dotés d'une validation explicite et versionnée des props. La source ne peut pas importer de JavaScript, enregistrer de composants ni accorder d'accès. Les registres appartiennent à chaque document, et non à l'état global du processus. `TipTapRenderer` expose également `nodeRenderers` et `inheritRegisteredNodes` ; les enregistrements globaux existants restent pris en charge par défaut, tandis que `ResearchDocument` désactive l'héritage.

Le HTML brut et les constructions non prises en charge restent inertes avec des diagnostics de source. Les moteurs de diagrammes non pris en charge conservent leur source ; Pintora n'est pas interprété comme du Mermaid. TeX s'exécute avec la confiance désactivée et des limites d'expansion et de taille. La source Mermaid ne peut pas modifier la configuration du moteur de rendu ; le SVG généré est assaini et affiché sous forme d'image SVG isolée, ce qui préserve les styles de mise en page sans insérer dans la page de CSS contrôlé par le document. Les éléments actifs et les liens sont supprimés ; la frontière d'image du navigateur désactive l'exécution de scripts et les ressources externes. Les changements de thème sont sérialisés. Les limites de source, d'AST, de blocs et d'arêtes bornent les entrées acceptées, **pas le temps d'exécution** : Mermaid s'exécute sur le thread principal du navigateur. Les widgets appartenant à l'hôte doivent respecter indépendamment les politiques d'accessibilité, de ressources, de réseau et d'autorisations de l'hôte. Ce moteur de rendu assure la présentation, et non la vérification de preuves ni la sémantique Noesis. L'hôte détient l'identité de révision immuable, la vérification d'empreinte, l'autorisation et la publication. Les blocs inconnus ou défaillants conservent leur source plutôt que de se faire passer pour une vérification réussie.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="fr" />

Un éditeur scientifique orienté blocs utilisant Tiptap/ProseMirror et le même contrat Markdown, mathématique, de diagrammes et de widgets que `ResearchDocument`.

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

`initialSource` est intentionnellement initial, et non une chaîne contrôlée à chaque frappe. Remplacez la `key` React lors du chargement d'une autre édition ou lors de la réconciliation explicite d'un conflit. `onChange` reçoit un `ResearchSnapshot` immuable et synchrone (`format`, `blocks`, `getSource()`) ; une opération d'enregistrement n'attend pas de mise à jour différée. Persistez le Markdown renvoyé, et non le JSON interne de ProseMirror. L'hôte gère les révisions, les autorisations, les requêtes d'enregistrement, les conflits et la collaboration.

| Prop | Rôle |
| ---- | ------- |
| `initialSource` | Markdown initial. La source d'origine est conservée pour les blocs inchangés. |
| `onChange` | Instantané de transaction ; conservez le dernier instantané dans une ref afin d'éviter de réafficher toute l'application. |
| `ref` | `getSnapshot()` et `focus()`. |
| `readOnly` | Verrouille à la fois les contrôles et la surface éditable. |
| `maxSourceLength` | Limite de longueur de la source en unités de code UTF-16, bornée par la limite globale de l'analyseur de recherche. |
| `labels`, `previewLabels` | Contrôles de l'éditeur et libellés d'aperçu scientifique partagés. |
| `widgets` | Registre `ResearchWidgets` explicite et cloisonné. |
| `insertions` | Recettes de blocs supplémentaires `{ id, label, source, keywords? }` fournies par l'hôte. |
| `blockControls` | Affiche une gouttière de bloc contextuelle (`true` par défaut). Les commandes clavier restent disponibles lorsqu'elle est masquée. |
| `className`, `sx` | Personnalisation de la présentation compatible avec le thème. |

Saisissez `/` dans un paragraphe vide pour ouvrir la palette d'insertion. Les titres, listes, listes de tâches, blocs de code, équations en ligne et tableaux GFM simples disposent d'une structure éditable. Les équations en bloc, diagrammes, widgets enregistrés et syntaxes non prises en charge conservent leur source sous forme de blocs atomiques dotés d'un aperçu scientifique et d'une boîte de dialogue de source. La gouttière contextuelle propose l'insertion et un menu de bloc sur le bloc survolé ou sélectionné. Faites glisser la poignée pour réorganiser ; utilisez le menu sur les appareils tactiles. Ctrl/Command + Alt + Haut/Bas déplace le bloc courant sans pointeur. Ces trois voies partagent des transactions ProseMirror basées sur l'identité, rejettent les identités obsolètes et préservent le curseur à l'intérieur d'un paragraphe déplacé. Chaque opération discrète sur un bloc constitue une étape d'annulation indépendante, séparée de la saisie adjacente. Les libellés `blockMenu` et `dragBlock` sont localisables. Une seule gouttière est montée pour le document ; le contenu scientifique n'est pas copié dans un second arbre DOM éditable. Les modifications du document entier et de la source d'un bloc sont des opérations explicites. Le passage à `readOnly` ferme les boîtes de dialogue d'édition ouvertes et verrouille les commandes de transaction. Les fusions de cellules de tableau non prises en charge et les opérations dépassant le budget sont rejetées, et non aplaties ou tronquées silencieusement.

Les blocs non modifiés conservent leurs fins de ligne et leur syntaxe d'origine. Les blocs pris en charge qui ont été modifiés sont sérialisés avec échappement Markdown. Il ne s'agit **pas** d'une garantie de préservation exacte octet par octet après chaque modification : le transfert par presse-papiers HTML peut canoniser le Markdown ordinaire. Les atomes de formule, la source scientifique opaque et la mise en forme prise en charge sont conservés. Les liens de style référence, les tableaux alignés et les constructions inconnues restent des blocs source plutôt que d'être approximés de manière destructive. Les identifiants de bloc de session ne sont pas des identifiants stables de publication ou de citation ; conservez l'identité immuable de l'édition et les localisateurs de source dans le modèle de l'application.

Les aperçus scientifiques sont activés à proximité de la fenêtre d'affichage. React ne réaffiche pas le document parent à chaque transaction ; la sérialisation des blocs inchangés est mise en cache par nœud ProseMirror immuable. La sérialisation et la validation structurelle conservent toutefois un coût proportionnel au document, et les vues de nœud React ont un coût. Mesurez la latence d'entrée du navigateur séparément de l'analyse ou de la sérialisation ; aucune garantie d'édition en temps constant ni de taille de document arbitraire n'est fournie.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="fr" />

Une surface React Flow configurable pour les relations de connaissances typées. Le modèle de données est indépendant des coordonnées des nœuds React Flow. Une relation est un nœud de premier ordre doté d'occurrences d'entrée et de sortie ordonnées et nommées ; elle n'est pas aplatie en arêtes deux à deux sans lien entre elles.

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

Le composant ne certifie pas la relation. L'hôte détermine si elle représente une citation, une hypothèse, une dérivation ou une autre relation. Les participants répétés dans des rôles différents sont conservés et les cycles sont autorisés. La validation des entrées rejette les identités en double et les références pendantes. Les identifiants d'entités et de relations disposent d'espaces de noms indépendants.

| Prop | Rôle |
| ---- | ------- |
| `data` | `KnowledgeGraphData` contenant les entités et les relations. |
| `visibleBudget` | Nombre maximal de nœuds d'entités + relations visibles ; 300 par défaut. |
| `labels` | Contrôles, instructions et diagnostics localisés. |
| `onSelect` | Sélection d'une entité ou d'une relation, y compris la désélection. |
| `layout` | Coordonnées fournies par l'hôte pour une `KnowledgeProjection`. |
| `onLayoutChange` | Coordonnées visuelles après un glisser-déposer ; il ne s'agit pas d'une mutation sémantique du graphe. |
| `renderDetails` | Inspecteur fourni par l'hôte pour l'objet sélectionné. |
| `height` | Hauteur de la carte, 560px par défaut. |
| `edgeLabelGap` | Écart minimal dans l'espace du canevas entre les étiquettes de rôle mesurées et les nœuds ; 8 par défaut. |
| `edgeLabelMaxWidth` | Largeur maximale d'étiquette avant retour à la ligne, en unités du canevas ; 240 par défaut. |
| `className`, `sx` | Intégration du style et du thème. |

L'index interrogeable et la carte partagent la sélection. Le contrôle d'agrandissement ouvre un espace de travail plein écran accessible tout en conservant la sélection et la disposition ; Échap le ferme. Des contrôles d'index accessibles au clavier et une vue en liste offrent des alternatives à la navigation spatiale. Un voisinage borné n'admet une relation qu'avec l'ensemble de ses extrémités. L'interface signale explicitement les relations omises. Un grand graphe démarre avec un index à partir duquel l'utilisateur choisit un voisinage ; l'absence d'une arête dans cette vue ne signifie pas l'absence d'une relation. Ne transmettez que des données autorisées : ce budget de présentation ne constitue ni un contrôle d'accès, ni une limite de stockage, ni un substitut à la pagination côté serveur. La grille par défaut est une disposition de départ déterministe, et non un ordre causal. Utilisez `entityNodeId` et `relationNodeId` lorsque vous fournissez des coordonnées.

Les étiquettes de rôle partagent une seule couche de placement mesurée. Chaque occurrence ordonnée conserve son texte complet et son identité, y compris les participants répétés. Prism mesure la boîte de l'étiquette affichée, passe à la ligne les rôles longs et place les boîtes à l'écart des autres étiquettes et nœuds. Les étiquettes décalées comportent une ligne directrice en pointillés vers le point médian de leur propre tracé. Le placement est déterministe pour la géométrie mesurée ; il ne prétend pas offrir une disposition globalement minimale ni encoder de priorité sémantique par la position.

Le composant recalcule le placement lorsque les tracés, le texte, les polices ou les dimensions des nœuds changent. Le panoramique et le zoom transforment la même géométrie du monde. Le contrôle d'ajustement inclut les étiquettes situées hors des limites des nœuds ; les modifications ultérieures préservent la fenêtre d'affichage de l'utilisateur. Toutes les arêtes admises restent montées afin que l'élagage de la fenêtre d'affichage ne puisse pas écarter silencieusement des rôles ni modifier leur placement. `visibleBudget` continue de limiter la projection d'incidence admise. Sélectionnez une ligne pour inspecter sa relation et sa liste complète de ports ordonnés ; l'index interrogeable reste une alternative au clavier.

### Choix de moteurs et périmètre {#engine-choices-and-scope}

L'éditeur scientifique étend la pile Tiptap/ProseMirror existante, évitant ainsi un second modèle de document incompatible. BlockNote fournit une expérience par blocs prête à l'emploi sur ProseMirror ; Lexical propose un autre état d'éditeur et système de plugins ; Slate/Plate, Milkdown, Editor.js et Quill offrent différents contrats d'intégration. Aucun n'est automatiquement plus rapide pour cette charge de travail. La voie retenue conserve sous un même contrat le design MUI géré par l'hôte de Prism, la préservation du Markdown et le rendu scientifique. Les [recommandations de performance](https://tiptap.dev/docs/guides/performance) de Tiptap ont guidé les abonnements aux transactions et le rendu React isolé.

React Flow est utilisé pour les diagrammes de relations interactifs et inspectables. Ses [recommandations de performance](https://reactflow.dev/learn/advanced-use/performance) guident les composants de nœuds stables, les projections mémoïsées et les vues bornées. Des moteurs de rendu Canvas ou WebGL tels que Cytoscape ou Sigma restent des choix possibles au niveau de l'hôte pour des vues d'ensemble agrégées après mesure de l'échelle réelle. Le composant actuel n'est ni un canevas illimité à un million de nœuds ni un moteur de raisonnement sémantique. Les deux composants prennent en charge les libellés, données, politiques et registres d'extensions gérés par l'application ; aucun ne requiert un backend de domaine particulier.

L'éditeur de recherche Prism est une interface implémentée de manière indépendante sur le cœur open source Tiptap/ProseMirror. Il n'inclut pas le modèle payant Tiptap Notion. Le style d'interaction par blocs n'est ni un format de stockage ni un modèle de preuve. La collaboration en temps réel, les identités durables de blocs, les brouillons hors ligne, les commandes sémantiques Noesis et la vérification de preuves nécessitent des protocoles explicites côté hôte et ne sont pas impliqués par les contrôles de blocs. La suite d'acceptation navigateur couvre le glisser-déposer réel, le déplacement au clavier, les mises en page sombres étroites, l'accessibilité et les instantanés de source sérialisés exacts. Un échantillon de saisie distinct de 2 000 blocs enregistre les temps entre beforeinput et la frame d'animation ; il s'agit de mesures de diagnostic locales, et non de métriques INP sur le terrain ni d'une revendication d'éditeur le plus rapide.

## Importations sélectives de composants {#opt-in-component-imports}

Console importe ses composants via des points d'entrée dédiés du paquet. Chaque entrée inclut à la fois le JavaScript et les déclarations dans le build publié, afin que les applications puissent utiliser la navigation, les retours d'information et les tableaux de données sans charger de cartes ni d'éditeurs de texte enrichi.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Les groupes de composants suivants peuvent être importés indépendamment :

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Utilisez `@omnitron-dev/prism/core` pour `PrismProvider` et ses hooks principaux, `@omnitron-dev/prism/layouts` pour la composition des mises en page, `@omnitron-dev/prism/state` pour les stores et `@omnitron-dev/prism/auth` pour les gardes. Les cartes et les éditeurs conservent leurs sous-chemins explicites existants et peuvent n'être chargés que sur les routes qui en ont besoin. Le point d'entrée racine reste compatible, mais les importations sélectives offrent au consommateur un contrôle plus fin sur son graphe de dépendances.

## Voir aussi {#see-also}

- [Blocs](./blocks.md) — composites pleine page construits à partir de composants
- [Mises en page](./layouts.md) — composants de structure
- [Formulaires](./forms.md) — `<Field>` + formulaires pilotés par schéma
- [Catalogue des hooks](./hooks-catalog.md) — plus de 25 hooks React
- [Thème](./theme.md) — couleurs, typographie, mode sombre
