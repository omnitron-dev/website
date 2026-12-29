---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget in Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Codice sorgente** per ispezionare il TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare un avanzamento | [Stato e feedback](#status--feedback) |
| Proporre un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare record | [Visualizzazione dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Form](#input--form) |
| Organizzare una pagina | [Utilità di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare uno spazio di lavoro per documenti | [Layout per documenti](#doclayout) o [spazi di lavoro di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per intere sezioni di schermata.
Verifica le [importazioni](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
prima di integrare un componente.

## Stato e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Questo esempio parte in uno stato valido. Seleziona **Mostra errore di validazione** per ispezionare
`FormAlert`; il messaggio appartiene a questo esempio.

<PrismExample example="alert" hydrate="visible" locale="it" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Determina icona e colore |
| `title` | `ReactNode` | — | Riga iniziale in grassetto |
| `onClose` | `() => void` | — | Renderizza il pulsante di chiusura |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Sovrascrive (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura |

**`<FormAlert>`** è la superficie canonica per gli errori **inline** dei
form — toast e snackbar sono riservati agli eventi transitori in
background. Il valore predefinito è `severity="error"`; passa il messaggio come
**children** (non esiste una prop `error`). Abbinalo a
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Avvisi di aggiornamento {#update-notices}

Mantieni l'editor montato quando arriva una nuova build. Crea un monitor per
applicazione e renderizza il relativo avviso sopra il router. Il reader appartiene alla
tua applicazione. In questo esempio il server pubblica `{ "version": "…" }`
su `/build.json` e l'HTML contiene un `<meta name="build">` corrispondente.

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

Il reader sopra confronta solo gli ID di build. Per la manutenzione, usa un endpoint di stato
attendibile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ciascuno stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | È anche lo snapshot iniziale del server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Un valore opzionale `checkAt` in millisecondi epoch richiede un'altra lettura. Raggiungerlo non può avviare un blocco. |
| `holding` | Una modale con un `title` obbligatorio | Uno stato verificato o `updates.hold(data)` dopo un rifiuto autenticato per manutenzione. |
| `unconfirmed` | L'avviso bloccante resta aperto | Una lettura è fallita o la connettività è andata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione che fornisci | Una build diversa o un errore di preload di Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'observer insieme al suo componente.
Gli intervalli predefiniti sono 60 secondi normalmente e 5 secondi durante un blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura fallita da sola non può rimuovere un blocco. Mantieni il
form montato dietro la modale. Il tasto Escape e i clic sullo sfondo non possono
chiuderla. Il monitor non ricarica mai la scheda né riprova un'operazione dell'utente.
Per inizializzare il monitor in un modulo di bootstrap iniziale o in codice indipendente dal server
senza importare React o MUI, importa `createUpdateMonitor` (e i relativi tipi
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
da `@omnitron-dev/prism/update-monitor` — esporta esattamente la stessa factory
di `@omnitron-dev/prism/components/alert` mantenendo `useUpdateMonitor` e
`UpdateNotice` nell'entry point dell'interfaccia utente.
Scopri come [Console gestisce una route fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera usata da Console e dagli
spazi di lavoro di ricerca collaborativi. L'apertura della finestra di dialogo non segna mai automaticamente gli elementi come letti;
l'host fornisce l'array autorizzato e paginato `items: NotificationCenterItem[]`,
`unreadCount`, lo stato del filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e le
callback opzionali `onMarkAllRead`.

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

<PrismExample example="snackbar" hydrate="visible" locale="it" />

Notifiche globali transitorie. `<PrismProvider>` **non** monta
automaticamente un host snackbar — avvolgi la tua app con `<SnackbarProvider>` (da
`@omnitron-dev/prism/components/snackbar` o `@omnitron-dev/prism`) prima di
chiamare `useSnackbar()`:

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
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` espone anche le scorciatoie `success` / `error` / `warning` /
`info` / `close`. Configura `defaultDuration`, `defaultPosition`,
`maxSnackbars` e `sx` su `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="it" />

`<ConfirmDialog>` è un componente controllato — passa `open` /
`onClose` / `onConfirm` (non esiste un hook `useConfirmDialog`):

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

`onConfirm` può essere asincrona — passa `loading` per mostrare uno spinner
mentre si risolve. Viene esportato anche un preset `<DeleteDialog>`.

Per le revisioni operative lunghe in cui il titolo e i pulsanti decisionali devono rimanere
visibili mentre si scorrono le evidenze, `@omnitron-dev/prism/components/confirm-dialog`
esporta anche `<ReviewDialog>`:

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

Ometti `onClose` quando una revisione non può essere chiusa in sicurezza; il focus torna al
trigger dopo l'uscita tramite `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="it" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip MUI standard con integrazione del tema Prism. Avvolgi un
singolo elemento figlio (non un fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="it" />

Barra di caricamento a tutto schermo — l'uso tipico è il fallback di Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passa `portal` per renderizzare tramite un portal, oppure sovrascrivi l'indicatore
di avanzamento tramite `slots.progress` / `slotProps.progress`.
Sono esportati anche `SplashScreen` (a schermo intero con brand) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato mentre i dati vengono caricati.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` incapsula lo Skeleton di MUI (`variant`: `text` /
`circular` / `rectangular`). Per i segnaposto compositi usa gli
export dedicati `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="it" />

Scheda intuitiva per stato vuoto. Usala in ogni elenco che può essere vuoto.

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

`illustration` e `icon` accettano entrambi un `ReactNode` (non esistono
illustrazioni predefinite con nome). `icon` viene renderizzata all'interno di un
contenitore circolare colorato; `illustration` viene renderizzata così com'è.
`SearchEmptyContent` e `LoadingEmptyContent` sono varianti
preimpostate.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="it" />

`fallback` riceve un singolo oggetto `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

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

Intercetta gli errori di rendering sincroni. Non intercetta gli errori asincroni o dei
gestori di eventi — questi passano attraverso i gestori globali degli errori di window.
Ometti `fallback` per usare la schermata di errore predefinita (con dettagli
dello stack in modalità dev).

Posiziona un route boundary attorno all'outlet e mantieni gli editor persistenti
al di fuori di esso. Se un nuovo valore di `resetKeys` causa il fallimento, il boundary
mostra il fallback una sola volta. Una modifica successiva alle chiavi reimposta un
fallback già visibile. Questo impedisce di riprovare la route fallita durante
lo stesso aggiornamento.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="it" />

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

Varianti lineari e circolari; modalità determinate e indeterminate.
(Non esiste un singolo export `<Progress>` — scegli il
componente specifico.)

`CountdownRing` esegue il conto alla rovescia fino a una **scadenza** (`Date` o stringa
ISO), non per una durata: sopravvive a un remount e a una scheda
in background, casi in cui un timer basato sulla durata sbaglia.
`totalMs` è solo il denominatore per la frazione riempita — omettilo
e l'anello parte pieno. Passa a `warningColor` sotto
`warningThresholdMs` e a `expiredColor` oltre la scadenza.

## Visualizzazione dati {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="it" />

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

`StatCard` accetta `label` e `value` (entrambi obbligatori), oltre a
`change` (una percentuale, renderizzata con la relativa direzione), `icon`,
`color`, `subtitle` e `loading`. Estende
`Omit<CardProps, 'children'>`, quindi `title` è una prop valida —
ereditata da `Card` — ma rappresenta l'*intestazione della card*, non la
metrica statistica. Un riquadro a cui vengono passati `title` e `total`
renderizza un'intestazione con una statistica vuota sottostante, motivo per cui
la coppia errata non appare subito difettosa a prima vista. Nei contenitori stretti,
`StatCard` utilizza una container query inline (`containerType: 'inline-size'`,
`containIntrinsicInlineSize: '12rem'` quando `icon` è fornito): la colonna di testo
va a capo in modo pulito (`minWidth: 0`, `overflowWrap: 'anywhere'`), gli skeleton
di caricamento si limitano a `maxWidth: '100%'` e il wrapper decorativo `icon`
(`aria-hidden="true"`) viene nascosto automaticamente sotto i `10rem`.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot in alto a destra nell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel piè di pagina |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

`Card` estende il componente `Card` di MUI, quindi le prop di MUI (`onClick`, `elevation`,
`sx`, …) vengono propagate direttamente. Vengono esportati anche `CardSection` e
`StatCard`. Le card sono tipicamente disposte all'interno di un `<Grid>` — `<Card>`
di per sé non gestisce il layout.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="it" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `src` | `string` | — | URL dell'immagine; ripiega sulle iniziali in caso di assenza |
| `name` | `string` | — | Usato per le iniziali e il testo alternativo (`alt`) |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Indicatore di stato a pallino |
| `badge` | `ReactNode` | — | Badge nell'angolo (ad es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico**: lo stesso nome produce sempre
la stessa combinazione di colore e iniziali, così gli utenti risultano
visivamente riconoscibili anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il componente Badge di MUI (usa `badgeContent` / `variant="dot"`).
Per sovrapporre un contatore, l'helper `<CountBadge>` (con `count` /
`max`) risulta più ergonomico; `<StatusDot>` renderizza un indicatore di stato
autonomo:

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

`max` limita il valore visualizzato aggiungendo il suffisso `+` (`99+`);
`variant="dot"` mostra un pallino colorato senza numero.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="it" />

La tabella di basso livello. Per la maggior parte delle tabelle applicative, è preferibile usare
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (riesportato da `components/admin-filters`),
che aggiungono filtri, ordinamento, paginazione e azioni per riga.

`<Table>` è basato sulla configurazione: passa `columns` + `data` (non utilizza
una composizione in stile MUI con `<TableRow>` / `<TableCell>`):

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

A partire da Prism 0.4.13, imposta `rowHeader: true` sulla colonna che identifica ciascun record. Le sue celle diventano intestazioni di riga native, consentendo agli screen reader di identificare il record mentre leggono un valore in un'altra colonna.
Il componente supporta inoltre le prop `selectable`, `sortable`, `paginated`
e `loading` (vedi `TableProps`). Sia `Table` che `AdminDataTable` utilizzano un
`TableViewport` delimitato e attivabile tramite tastiera con una `scrollLabel` localizzabile.
La paginazione rimane all'esterno dell'area di scorrimento e si adatta alla larghezza del contenitore;
`maxHeight` limita l'altezza delle righe. Le celle d'intestazione fisse (`sticky`) utilizzano una superficie opaca del tema.
Le righe con `onRowClick` accettano Invio e Spazio quando la riga stessa ha il focus;
gli eventi da tastiera provenienti da controlli annidati mantengono il loro comportamento originale.

Usa `TableColumn.minWidth` o la prop `sx` della tabella per mantenere le colonne leggibili.
`AdminDataTable` accetta `minWidth` per la tabella e `ColumnDef.minWidth` per
le singole colonne. Per una tabella MUI composta manualmente, riutilizza direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantieni la paginazione all'esterno di `TableViewport`: fornisce esclusivamente l'area di scorrimento, non i dati delle righe, l'ordinamento o una seconda implementazione della paginazione.

Per confronti numerici su un intervallo condiviso in cui sia gli utenti di screen reader sia gli utenti vedenti necessitano dei valori esatti accanto agli indicatori visivi, `@omnitron-dev/prism/components/table`
(riesportato anche da `@omnitron-dev/prism/components` e dalla radice del pacchetto) esporta
`ComparisonScale` (insieme a `ComparisonScaleProps` e `ComparisonScaleRow`):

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

`ComparisonScale` renderizza un elemento `<table>` nativo con intestazioni di riga, una traccia dot-plot SVG decorativa (`aria-hidden="true"`) e valori racchiusi in `<bdi>`. Ogni riga utilizza una delle quattro forme di marcatore distinte (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` viene posizionato all'inizio dell'intervallo, `null` mostra `missingLabel` (predefinito `'—'`) senza marcatore, mentre limiti non validi, ID duplicati, forme non supportate o valori fuori intervallo sollevano un `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="it" />

Wrapper per ApexCharts con valori predefiniti integrati con il tema.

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

`useChart` unisce le tue personalizzazioni ai valori predefiniti del tema Prism
(colori, griglie, tooltip, font). Passa sempre da questo hook
invece di fornire opzioni ApexCharts grezze, così da mantenere coerente
il tema.

L'entry point autonomo `components/chart` mantiene i grafici separati dal barrel principale dei componenti dell'applicazione. La libreria di plotting viene caricata in modo lazy. Le altezze numeriche riservano lo spazio del grafico durante il caricamento; il wrapper può ridimensionarsi all'interno di workspace flex o grid. Tooltip e legende ereditano il tema attivo, inclusi i prefissi personalizzati delle variabili CSS. `prefers-reduced-motion` disabilita le animazioni anche se il chiamante le abilita esplicitamente.

Per le serie temporali operative, utilizza linee spezzate dritte, unità esplicite ed etichette orarie locali o UTC. `ChartSeries` accetta `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` e `Array<{ x: string | number; y: [number, number] | null }>` (per gli intervalli `rangeBar` e `rangeArea`, mentre `number[]` di primo livello rimane numerico per i grafici `pie` e `donut`). Usa `null` (`y: null`) per i campioni mancanti; non sostituirli con zero né collegare lunghi intervalli vuoti. Fornisci un nome accessibile (`role="img"`, `aria-label`) e un'alternativa tabellare quando i valori esatti sono rilevanti. I controlli di selezione dovrebbero essere normali pulsanti azionabili da tastiera collocati all'esterno dell'immagine. `ChartLegends` manda a capo le etichette lunghe.

Valori di `type` supportati: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Non esiste il tipo `column` — usa `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="it" />

Le slide vengono passate come **children** (non tramite una prop array `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `children` | `ReactNode` (slide) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="it" />

Gestisci lo stato di apertura e l'indice corrente con `useLightbox`, quindi applica lo spread di
`getLightboxProps()` su `<Lightbox>` (che accetta un array `slides`).
Non esiste una prop `controller`:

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

Navigazione da tastiera (frecce, Esc), controlli di zoom, miniature,
contatore e pulsanti opzionali per il download e la condivisione.

### Selettore di punti su mappa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

Scegli un punto sul livello GeoJSON locale, sposta la mappa o azzera la selezione. L'esempio viene eseguito con il map worker incluso nel pacchetto e i propri dati.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="it" />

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

Aggiunge: contenitore a proporzioni fisse tramite `ratio` (senza layout shift),
fallback in caso di errore (URL `fallbackSrc` oppure un `ReactNode` in `fallback`),
caricamento lazy predefinito (disattivabile con `disableLazy`) e un
`placeholder` opzionale durante il caricamento. (`ratio` è il nome della prop — non
`aspectRatio`.) Gli aggiornamenti della sorgente (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) incrementano una generazione di rendering interna che rimonta in modo sincrono
l'elemento `<img>` sottostante e ignora le callback `onLoad`/`onError` obsolete
provenienti da richieste superate, evitando sfarfallii di pixel residui durante transizioni rapide
`A → B → A`.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="it" />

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

Ogni tag ha la forma `{ id, name, slug, postCount, … }`; la cloud dimensiona
i tag in modo proporzionale a `postCount`. `variant="list"` renderizza invece un
elenco ordinato per rilevanza. `onTagClick` riceve l'oggetto tag completo.

## Navigazione {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="it" />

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

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Il percorso di navigazione |
| `heading` | `string` | — | Intestazione della pagina sopra i breadcrumb |
| `activeLast` | `boolean` | `false` | Mantiene cliccabile l'ultimo elemento |
| `backHref` | `string` | — | Mostra una freccia indietro prima dell'intestazione |
| `action` | `ReactNode` | — | Slot per azioni sul lato destro |
| `linkComponent` | `ElementType` | — | `Link` del router per la navigazione lato client |

Passa `linkComponent` (es. il `Link` di react-router) per mantenere
i link dei breadcrumb lato client. Assegna destinazioni reali agli elementi antenati e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. I link indietro, dei breadcrumb e di overflow compresso garantiscono un'area interattiva di almeno `24 × 24` px. Questo sito include la correzione di Prism che mantiene entrambi i livelli leggibili nel tema attivo prima dell'idratazione.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione — passa `items` (un array `MenuItemDef[]`) e
gestisci lo stato di apertura e ancoraggio con l'hook `useMenu`. Non esistono
componenti figli `<MenuItem>` / `<MenuDivider>`:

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

Struttura dell'elemento: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
È esportata anche la variante `<ContextMenu>` per i menu contestuali con tasto destro.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Menu a discesa multicolonna per siti con navigazione profonda. È
guidato dalla configurazione — passa un array `data` (non esiste alcun componente figlio
`<MegaMenuColumn>`). Usa `MegaMenu` (automatico), oppure le varianti esplicite
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

<PrismExample example="nav-card" hydrate="visible" locale="it" />

Card compatte per hub di navigazione. `<NavCard>` naviga tramite
`to` + `linkComponent` (non `href`); `icon` è un `ReactNode`.
`<NavCardGrid>` va a capo automaticamente in base a `minTileWidth` (non a un numero fisso
di `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="it" />

Costruttore di navigazione laterale. `<DashboardLayout>` lo utilizza
internamente; puoi usarlo anche in modo autonomo:

Guidato da una prop `data` — un array di sezioni, ciascuna con un
`subheader` opzionale e un array `items` (lo stato attivo viene
derivato automaticamente dal router):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sono le varianti di layout esplicite.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="it" />

Barra di caricamento in cima alla pagina — viene mostrata durante le transizioni di rotta. Passale
il `pathname` corrente (e facoltativamente `search`) dal
router; si completa quando questi valori cambiano:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (predefinito 100ms) evita sfarfallii nelle transizioni rapide.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="it" />

`<Stepper>` è guidato dalla configurazione — passa un array `steps` (non esiste un
componente `<Step>` separato):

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

Orizzontale per impostazione predefinita; passa `orientation="vertical"` per uno
stepper laterale. `StepperActions` + `useStepper` gestiscono il collegamento di avanti/indietro/ripristina.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Puoi passare un array
`tabs` di `{ value, label, content }` oppure comporre figli `<TabPanel>`
— `<Tabs>` costruisce la barra delle schede a partire da `value` / `label` di ciascun pannello
e renderizza quello attivo. `onChange`
riceve direttamente il nuovo valore.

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

L'hook `useTabs` gestisce per te lo stato del valore attivo quando ti
serve al di fuori del componente.

Le schede non controllate selezionano un elemento abilitato. Se tutti gli elementi sono disabilitati, non c'è alcun
pannello attivo. Per un'anteprima di sola lettura o una vista in attesa di idratazione, mantieni la
selezione in uno stato controllato con `value` e `onChange`. Il contenuto selezionato rimane
leggibile mentre `disabled` impedisce l'input; riabilitando le schede tale selezione viene
preservata.

Per rendere le schede chiudibili singolarmente, imposta `closable: true` su ciascun elemento e fornisci
`onClose(value)`. L'icona di chiusura fa parte della scheda stessa e il tasto **Delete** richiede
la chiusura quando la scheda ha il focus. Il clic su chiudi non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui
figli `TabPanel`. La chiusura è una richiesta: il chiamante gestisce conferma e
rimozione, oltre alla selezione in modalità controllata. Il focus si sposta sulla scheda disponibile successiva
dopo la rimozione, oppure su quella precedente quando si chiude l'ultima. Quando tutte le schede
vengono rimosse, il chiamante dovrebbe spostare il focus sul controllo di creazione o su un'altra azione logica
successiva. Per impostazione predefinita le schede restano non chiudibili.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="it" />

Avvolgi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni area tracciata
con `<ScrollSpySection id="…">` e leggi la sezione visibile
dall'hook `useScrollSpy()` (`activeId`) per pilotare la tua
navigazione. Non esiste un widget di navigazione tutto-in-uno `<ScrollSpy items={…}>`:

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

Traccia quale sezione è visibile tramite `activeId`. Usato dalle pagine
di documentazione.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="it" />

Riporta la finestra in cima ogni volta che cambia la rotta —
passa il `pathname` corrente dal router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Questo reimposta lo scorrimento durante la navigazione — non è un pulsante
flottante «torna in cima». Per quello, consulta l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stile cross-browser per lo scorrimento nativo. Con un puntatore preciso, il cursore (thumb) è
trasparente quando inattivo e compare al passaggio del mouse sul contenitore o quando il focus da tastiera è al suo interno.
La visibilità non modifica le dimensioni della scrollport. L'input touch e la modalità forced-colors
mantengono visibili i controlli nativi.

`autoHide` è `true` per impostazione predefinita; imposta `autoHide={false}` per avere un cursore sempre visibile.
`hideScrollbar` continua a nascondere esplicitamente la barra mantenendo lo scorrimento.
La baseline CSS condivisa applica lo stesso comportamento alle aree di overflow annidate.

## Input e form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="it" />

`Field` è un **namespace** di input integrati con react-hook-form —
si usano `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, ecc.,
non un singolo elemento polimorfico `<Field>`. Ogni campo legge dal
`FormProvider` di react-hook-form circostante tramite `name`:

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

I membri disponibili includono `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` e altri ancora.

Ogni campo di testo estende le prop di `TextField` di MUI con l'aggiunta di:

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `name` | `string` | Mappa sul campo di react-hook-form (obbligatorio) |
| `rules` | `RegisterOptions` | Regole di validazione react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da MUI `TextField` |

Quando avvolgi il form in [`<SchemaProvider>`](./forms.md), i messaggi dello
schema Zod confluiscono nei campi (con supporto i18n); `rules`
effettua l'override per singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato o categoria (non un `<label>` di form HTML). Usa
`color` + `variant` per le pillole di stato; `StatusLabel` e
`BooleanLabel` sono preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

L'entry point isolato è `@omnitron-dev/prism/components/label`. Le varianti sono
`soft` (predefinita), `filled`, `outlined` e `inverted`. Le label `soft` colorate
calcolano il contrasto rispetto al loro riempimento traslucido composto sulla superficie
paper del tema, anziché sul solo colore paper. Selezionano un tono con almeno
4.5:1 di contrasto per il testo piccolo, usando la scala tonale estesa di Prism quando
necessario. Questo gestisce anche i preset con ruoli tonali invertiti in dark mode. Le label
`inverted` usano la propria superficie bianca per il confronto.

I colori restano vincolati alle variabili CSS e al prefisso personalizzato del tema. Le palette
MUI standard prive di un tono adeguato, o i colori di brand risolvibili solo dal
browser, ricadono sul testo semantico. `sx` può sovrascrivere la presentazione;
quando modifichi il colore della superficie o del testo, verifica il contrasto risultante. Mantieni
uno stato testuale accanto al colore e utilizza dimensioni di testo leggibili all'interno delle
visualizzazioni ridimensionate.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="it" />

Input di ricerca con debounce e pulsante di cancellazione:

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

Quando `debounce > 0`, `onChange` si attiva dopo quel numero di ms da quando
l'utente smette di digitare (riceve la stringa grezza) — evita di dover
collegare `useDebounce` in ogni punto di utilizzo. È integrato un pulsante di
cancellazione. `aria-label` definisce il nome dell'input indipendentemente dal placeholder;
`clearTooltip` definisce il nome del pulsante di cancellazione.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo gestita dall'hook
`useDateRangePicker` — applica il valore restituito dall'hook tramite spread sul componente
(le date sono valori Day.js):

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

`variant` è `'input'` (predefinito) oppure `'calendar'`; passa
`translations` per localizzare la finestra di dialogo (inclusi `loading`, `loadError` e
`retry` per il bundle on-demand `@mui/x-date-pickers` che viene caricato alla prima
apertura della finestra — Escape e Annulla restano abilitati durante il caricamento, Applica attende
finché i campi non sono caricati e validati, e un errore di caricamento mostra un banner
`role="alert"` con un controllo Riprova). Viene esportato anche `<DateRangeInput>` (il
modulo inline a due campi, che apre la finestra di dialogo con Invio o Spazio e sincronizza gli aggiornamenti esterni di
`startDate`/`endDate` anche durante il caricamento).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per input di durata (TTL, timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinito):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` riceve un valore `number | null` (secondi). Passa `labels`
per localizzare le stringhe delle unità.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="it" />

Menu a discesa dei paesi ISO 3166 con bandiere e ricerca. È
**privo di asset inclusi** — il consumer fornisce l'elenco `options` (e
opzionalmente un resolver `getFlagSrc`); Prism non include nel bundle alcun dato
sui paesi:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Il valore e l'evento di modifica utilizzano il codice ISO 3166-1 alpha-2 in minuscolo.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="it" />

Editor rich-text basato su TipTap e renderer in sola lettura. La
prop `toolbar` accetta un **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oppure una configurazione esplicita
`{ items: [...] }` — non un semplice array:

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

Le modifiche vengono emesse in modo sincrono sulla transazione dell'editor; applica il debounce a persistenza o anteprime costose nell'host, non alla bozza autorevole.
Gli elementi disabilitati della toolbar inoltrano `disabled` direttamente a `ButtonBase` in modo che
i comandi non disponibili vengano saltati nella navigazione con Tab e non possano attivarsi;
`useToolbarState` valuta `canUndo` e `canRedo` in modo indipendente, così che uno stack di
annullamento vuoto non disabiliti mai il ripristino (redo).

Per bundle più leggeri quando una route non necessita di evidenziazione della sintassi o modifica:

- Importa `Editor` da `@omnitron-dev/prism/components/editor/plain` per avere gli
  stessi preset della toolbar e blocchi di codice modificabili semplici (preservando l'attributo
  del linguaggio del blocco di codice) senza includere nel bundle le grammatiche lowlight o il selettore
  del linguaggio.
- Importa `TipTapRenderer` e `registerTipTapNode` da
  `@omnitron-dev/prism/components/tiptap-renderer` per la visualizzazione in sola lettura
  senza trascinare le dipendenze dell'editor.

Il formato di archiviazione è il documento JSON di TipTap — portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text e più sicuro dell'HTML grezzo.
(L'export del renderer è `TipTapRenderer` — nota la T maiuscola.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="it" />

Usa l'entry point dedicato per visualizzare documenti TipTap salvati, Markdown o HTML. Importa il foglio di stile una sola volta nell'entry point dell'applicazione se il contenuto include codice evidenziato. Il renderer seleziona il formato in base al contenuto ricevuto.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passa un componente
`Link` integrato con il router per mantenere i collegamenti interni lato client).

Quando esegui il rendering di Markdown e HTML sanitizzato senza grammatiche di evidenziazione della sintassi,
importa `MarkdownView` (con `MarkdownProps`) da
`@omnitron-dev/prism/components/markdown-view` — esegue `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizzati e supporta `embeddedMedia="text"`
omettendo `rehype-highlight` (`Markdown` in `content-renderer` avvolge
`MarkdownView` aggiungendo l'evidenziazione della sintassi).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="it" />

Command palette in stile `Cmd+K`. Gestisce autonomamente lo stato di apertura tramite
`triggerKey` (predefinito `'k'` + il tasto meta della piattaforma) — è sufficiente passare
`actions`:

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

Ogni azione ha la forma `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Esegue il fuzzy matching per titolo + parole chiave; tasti
freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Toolbar dei filtri posizionata sopra le tabelle admin — tipi di filtro
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Lo stato è centralizzato: dichiara `filters` (un array
`FilterConfig[]`), mantieni un unico oggetto `values` e aggiorna tramite
un singolo `onChange`:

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

Ogni filtro è `{ key, type, label, options?, … }`. Il modulo
esporta anche `AdminDataTable`, `StatusChip` e `AmountCell` per
le superfici delle tabelle admin (oppure importa solo `AdminDataTable` da
`@omnitron-dev/prism/components/admin-filters/admin-data-table` e solo `StatusChip`
da `@omnitron-dev/prism/components/admin-filters/status-chip` per tenere
l'intera toolbar dei filtri e il barrel delle icone fuori dal chunk della route). Passa
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) su
`AdminDataTable` per localizzare le caselle di selezione delle righe e gli annunci di selezione.
(Non esiste alcun export `<AdminFilters>` né una funzionalità
integrata di salvataggio come vista.) I controlli vanno a capo entro la larghezza disponibile. Un filtro `search`
si espande per sfruttare lo spazio libero; i controlli select e range si restringono prima di
poter causare overflow. Usa un solo campo di ricerca con debounce per toolbar.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli numerici memorizzano `<key>Min` e
`<key>Max`. L'aggiornamento di un intervallo di date emette entrambi gli estremi in un unico `onChange`, preservando
gli altri valori dei filtri. Passa `dateRangeTranslations` e
`dateRangePickerTranslations` su `<FilterToolbar>` per localizzare gli input `date-range`
e i popover del calendario; un `placeholder` specifico per filtro su una voce `date-range`
sovrascrive il placeholder condiviso degli intervalli di date. Un intervallo parziale, incluso
lo zero numerico, viene considerato attivo e può essere reimpostato. `onReset` consente all'host di ripristinare
i propri valori predefiniti.

## Layout e utilità {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="it" />

Pannello laterale — sinistra, destra, alto, basso:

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

Usa `width` per gli ancoraggi a sinistra/destra e `height` per alto/basso
(non esiste una prop predefinita `size`). Le varianti tramite la prop `variant` sono:
- `temporary` (predefinita) — in sovrimpressione, si chiude al clic sul backdrop
- `persistent` — spinge il contenuto
- `permanent` — sempre visibile

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Wrapper di contenuto a impilamento verticale (`gap` di sezione uniforme,
`fill` opzionale). **Non** renderizza un'intestazione con titolo o breadcrumb —
componi `<Breadcrumbs>` + un'intestazione sopra di esso, oppure usa un
layout. Per i breadcrumb usa il componente autonomo `<Breadcrumbs>`
(visto sopra):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Usa `DocSidebar` per le pagine e `DocSectionNav` per le intestazioni all'interno della pagina
corrente. Assegna a ogni pagina un ID stabile e un `href` così da poterla aprire in un'altra scheda.
Passa l'ID della pagina corrente come `activeId`. Per un capitolo che raggruppa soltanto argomenti,
fornisci i suoi `children` e ometti `href`.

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

#### Ripristina la pagina corrente prima dell'attivazione {#sidebar-position}

Con un layout Lumen statico, `DocSidebar` registra automaticamente l'inizializzatore per
la pagina corrente. Un indice personalizzato può utilizzare lo stesso comportamento.
Posiziona la sua radice **all'interno** di un elemento `nav` o `aside` scorrevole. Usa un titolo
e un ID del primo elemento stabili sia sul server che sul client.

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

Lumen raccoglie un inizializzatore per documento. Rispetta il focus da tastiera,
i target dei frammenti nella barra laterale e lo scorrimento manuale del lettore. L'hook
server restituisce un oggetto vuoto senza un renderer di raccolta o quando
è disabilitato. Con gli script disabilitati il collegamento corrente rimane contrassegnato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non
esiste un figlio `<Accordion.Item>`). Di default consente una sola apertura alla volta; passa
`multiple` per consentire l'apertura contemporanea di più pannelli:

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

Struttura dell'elemento: `{ id, title, subtitle?, content, icon?, disabled? }`.
Viene esportato anche un wrapper di utilità `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con un
bordo a gradiente animato — e `MotionLazy`, un provider che
carica in modalità lazy le funzionalità di framer-motion (non esiste un wrapper
generico d'ingresso `<Animate type="fade-up">`):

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

<PrismExample example="svg" hydrate="visible" locale="it" />

Incorpora un SVG inline e applica un colore tramite maschera CSS (usa
`currentColor` per impostazione predefinita — passa qualsiasi colore CSS, ad esempio un token
del tema tramite `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Consente di colorare le icone senza esportarne copie per singolo colore.

### Pannello delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Pannello delle impostazioni integrato nell'app (modalità tema, layout, preset colori).
Avvolgi l'app in `<SettingsProvider>`, monta `<SettingsDrawer>`
una sola volta e aprilo tramite l'hook `useSettingsDrawer` — non esiste un
unico componente `<Settings>` con prop `open`/`onClose`:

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

Lo stato è gestito dallo store delle impostazioni di Prism (`useSettingsStore`
da `@omnitron-dev/prism/state`) — persistito in localStorage.

### Registro delle modifiche — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed di modifiche (non esiste un singolo componente `<Changelog>`
— componi un `<ChangelogTimeline>` con figli
`<ChangelogEntry>`):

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

## Accessibilità — nell'intero catalogo {#accessibility--across-the-catalog}

Ogni componente interattivo:

- **Gestione del focus** — `useFocusTrap` in modali e drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) alla chiusura.
- **Navigazione da tastiera** — supporto completo per menu, schede,
  stepper, palette dei comandi, lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — helper di stile `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) per pulsanti con sola icona
  e indicatori di stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti, input e select ereditano la base di accessibilità
di MUI v9, conforme a WCAG 2.1 AA fin da subito.

## Ref (React 19) {#refs-react-19}

Ogni componente Prism espone il proprio elemento DOM sottostante tramite
la prop standard `ref`. React 19 instrada `ref` direttamente attraverso le prop —
non c'è **alcun wrapper `forwardRef`** da attraversare,
e nemmeno i siti chiamanti devono usare `React.forwardRef`.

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

I componenti che espongono un handle imperativo associano il tipo dell'handle
tramite un campo `ref?: Ref<HandleType>` nella propria interfaccia di prop —
ergonomia identica nel sito chiamante, senza alcuna cerimonia `useImperativeHandle`
lato consumatore.

## Slot props di MUI v9 {#mui-v9-slot-props}

Per i componenti dotati di slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funzionano ancora per retrocompatibilità, ma emettono un avviso di deprecazione
in modalità dev di MUI v9 — migra a `slotProps={{ input: { … } }}`
ecc. man mano che intervieni su ciascun consumatore.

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

La stessa migrazione si applica a Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) e Autocomplete
(`componentsProps` → `slotProps`).

## Importazione dei componenti {#per-component-subpaths}

Usa il barrel dei componenti per i controlli qui sotto. L'[indice dei pacchetti](../../reference/api-index.mdx) elenca gli entry point dedicati per le funzionalità più estese, come la mappa e l'editor di ricerca.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Altre esportazioni {#also-exported}

Questi componenti sono esportati da `@omnitron-dev/prism/components` e non avevano una voce dedicata
qui. Sono elencati con le loro firme reali anziché con esempi inventati — ciò che
mancava era indicarne l'esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista virtualizzata su `@tanstack/react-virtual`. Misura le righe al momento del mount, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. Mantieni `getKey` stabile e passa un nuovo array `items` al riordino in modo che le misurazioni memorizzate delle righe sopravvivano agli scorrimenti e ai render non correlati del genitore. Imposta `maxHeight` quando il genitore non ha un'altezza vincolata, ad es. dentro un Dialog (applica `contain: 'content'` invece di `'strict'` affinché le viewport ad altezza automatica restino visibili). `onEndReached` misura la distanza reale di scorrimento rispetto a `loadMoreThreshold` e scatta una volta per ogni superamento della soglia (e di nuovo quando una coda accodata rimane entro l'intervallo) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ogni figlio diretto in una cella della griglia |
| `ContentRoot` | `div` stilizzato | Il contenitore tipografico dentro cui il renderer dei contenuti disegna |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione della documentazione](#doclayout) con una barra compatta opzionale |

### Contenuto {#content}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (in `content-renderer`) aggiunge l'evidenziazione della sintassi; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) renderizza Markdown + HTML sanitizzati senza grammatiche di evidenziazione |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set senza caricare il dataset del selettore (subpath autonomo `@omnitron-dev/prism/components/emoji`; lo stato di errore SVG di Twemoji resta isolato per singolo glifo `native`) |
| `FlagIcon` | `{ code, … }` | Bandiera nazionale, come usata da `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che ripiega su un'icona quando la sorgente non riesce a caricarsi |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso integrato nel flusso anziché al bordo della pagina. Per gli errori nei form consulta la policy in [Form](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza provider — per una superficie che non ha `<PrismProvider>` sopra di sé |
| `CustomPopover` | `{ … }` | Il popover per cui è progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con contatore di eccedenza |

### Grafici {#charts}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `ChartLegends` | `{ … }` | Righe di legenda, utilizzabili indipendentemente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton a forma di grafico |

### Componenti interni di navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti da cui sono
assemblati — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate affinché un progetto possa costruire una struttura di navigazione non coperta
dai quattro preset. Ricorri ad esse solo in quel caso; i preset integrano il comportamento
di accessibilità.

### Altrove {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una pagina
dedicata: [Mappe](./maps.md). Gli input `Field.*` si trovano in [Form](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge una pipeline con preservazione del sorgente da Markdown → documento tipizzato → React. Importa `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore Unicode stabili per i titoli, avvisi, schede, KaTeX e diagrammi Mermaid rigorosi. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura dei titoli e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usa `$...$` / `$$...$$` per le espressioni matematiche, un blocco delimitato `mermaid` per i diagrammi e un blocco delimitato `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati usano la sintassi a direttive. I widget personalizzati sono normali componenti React di proprietà dell'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti né concedere accessi. I registri appartengono a ciascun documento, non allo stato globale del processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti restano supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati restano inerti con diagnostica riferita al sorgente. I motori di diagrammi non supportati conservano il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con trust disabilitato e limiti di espansione/dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG renderizzato viene sanificato e visualizzato come immagine SVG isolata, preservando gli stili di layout senza inserire CSS controllato dal documento nella pagina. Gli elementi attivi e i link vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema vengono serializzati. I diagrammi vengono centrati fino alla loro larghezza naturale e ridotti fino al 75% su schermi stretti prima di attivare lo scorrimento orizzontale; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passa `sourceProfile="docusaurus"` quando renderizzi contenuti che utilizzano ancore esplicite `{#id}` nei titoli, link a frammenti con namespace e callout in stile Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati con due punti aggiuntivi, aperture letterali non chiuse, blocchi delimitati intatti all'interno di codice/matematica/HTML grezzo e callout immediatamente successivi a un commento HTML completo o a un semplice `<div>` accoppiato). Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` da `@omnitron-dev/prism/components/markdown-view` supportano `embeddedMedia="text"` per mostrare le descrizioni delle immagini mantenendo cliccabili i normali link. I limiti su sorgente/AST/blocchi/archi vincolano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget di proprietà dell'host devono rispettare autonomamente le policy dell'host relative ad accessibilità, risorse, rete e permessi. Questo renderer fornisce la presentazione, non la verifica delle dimostrazioni né una semantica di prova specifica del dominio. L'host detiene la responsabilità dell'identità immutabile della revisione, della verifica del digest, dell'autorizzazione e della pubblicazione. I blocchi sconosciuti o non validi preservano il sorgente invece di simulare una verifica riuscita.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi basato su Tiptap/ProseMirror e sullo stesso contratto Markdown, matematico, di diagrammi e widget di `ResearchDocument`.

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

`initialSource` è intenzionalmente un valore iniziale, non una stringa controllata a ogni pressione di tasto. Sostituisci la `key` di React quando carichi un'altra edizione o riconcili esplicitamente un conflitto. `onChange` riceve un `ResearchSnapshot` sincrono e immutabile (`format`, `blocks`, `getSource()`); un'operazione di salvataggio non attende un aggiornamento con debounce. Persisti il Markdown restituito, non il JSON interno di ProseMirror. L'host gestisce revisioni, autorizzazioni, richieste di salvataggio, conflitti e collaborazione.

| Prop | Scopo |
| ---- | ----- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene mantenuto per i blocchi non modificati. |
| `onChange` | Snapshot della transazione; conserva l'ultimo snapshot in un ref per evitare il rerendering dell'intera applicazione. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, vincolato dal limite globale del parser di ricerca. |
| `labels`, `previewLabels` | Controlli dell'editor ed etichette condivise dell'anteprima scientifica. |
| `widgets` | Registro esplicito e delimitato `ResearchWidgets`. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra una barra contestuale dei blocchi (predefinito `true`). I comandi da tastiera restano disponibili quando nascosta. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digita `/` in un paragrafo vuoto per aprire la palette di inserimento. Titoli, elenchi, elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una struttura modificabile. Equazioni a blocco, diagrammi, widget registrati e sintassi non supportata preservano il sorgente come blocchi atomici con un'anteprima scientifica e una finestra di dialogo per il sorgente. La barra contestuale offre l'inserimento e un menu di blocco in corrispondenza del blocco su cui si trova il puntatore o selezionato. Trascina la maniglia per riordinare; usa il menu sui dispositivi touch. Ctrl/Command + Alt + Su/Giù sposta il blocco corrente senza puntatore. Tutti e tre i percorsi condividono transazioni ProseMirror basate sull'identità, rifiutano identità obsolete e preservano il cursore all'interno di un paragrafo spostato. Ogni operazione discreta su un blocco è un passaggio di annullamento indipendente, separato dalla digitazione adiacente. Le etichette `blockMenu` e `dragBlock` sono localizzabili. Viene montata una sola barra contestuale per il documento; il contenuto scientifico non viene copiato in un secondo albero DOM modificabile. Le modifiche all'intero documento e al sorgente del singolo blocco sono operazioni esplicite. Il passaggio a `readOnly` chiude le finestre di dialogo di modifica aperte e blocca i comandi di transazione. Gli span di tabella non supportati e le operazioni oltre il budget vengono rifiutati, non appiattiti né troncati silenziosamente; se un filtro ProseMirror rifiuta una transazione di modifica del documento, del sorgente del blocco o di un link, l'editor genera `source_rejected` e mantiene aperta la finestra di dialogo con l'input dell'utente intatto.

I blocchi non toccati preservano i caratteri di fine riga e la sintassi originali. I blocchi supportati modificati vengono serializzati con l'escaping Markdown. Questo **non** garantisce una conservazione esatta al byte dopo ogni modifica: il trasferimento HTML tramite appunti può canonicalizzare il Markdown ordinario. Atomi di formula, sorgente scientifico opaco e formattazione supportata vengono mantenuti. I link in stile riferimento, le tabelle allineate e i costrutti sconosciuti restano blocchi sorgente anziché essere approssimati in modo distruttivo. Gli ID di blocco della sessione non sono ID stabili di pubblicazione o citazione; mantieni l'identità immutabile dell'edizione e i localizzatori di sorgente nel modello dell'applicazione.

Le anteprime scientifiche vengono attivate in prossimità del viewport. React non esegue il rerendering del documento genitore a ogni transazione; la serializzazione dei blocchi non modificati viene memorizzata nella cache per nodo ProseMirror immutabile. La serializzazione e la validazione strutturale hanno comunque costi proporzionali al documento, e le node view di React hanno un costo. Misura la latenza di input del browser separatamente dal parsing o dalla serializzazione; non viene fornita alcuna garanzia di modifica in tempo costante o di dimensioni arbitrarie del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello dati è indipendente dalle coordinate dei nodi di React Flow. Una relazione è un nodo di prima classe con occorrenze di input e output ordinate e nominate; non viene appiattita in archi a coppie scollegati.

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

Il componente non certifica la relazione. L'host determina se rappresenta una citazione, un'ipotesi, una derivazione o un'altra relazione. I partecipanti ripetuti in ruoli diversi vengono preservati e i cicli sono consentiti. La validazione dell'input rifiuta identità duplicate e riferimenti pendenti. Gli ID delle entità e delle relazioni hanno namespace indipendenti.

| Prop | Scopo |
| ---- | ----- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi visibili tra entità e relazioni; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di un'entità o relazione, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non costituisce una mutazione semantica del grafo. |
| `renderDetails` | Ispettore dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinita 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio del canvas tra le etichette di ruolo misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima del ritorno a capo, in unità del canvas; predefinito 240. |
| `className`, `sx` | Stile e integrazione con il tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre un'area di lavoro a schermo intero accessibile la cui finestra di dialogo assume il nome accessibile dal titolo visibile del grafo (`aria-labelledby`), mantenendo selezione e layout; Escape o Comprimi chiude la finestra di dialogo e ripristina il focus da tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). Controlli dell'indice accessibili da tastiera e una vista elenco forniscono alternative alla navigazione spaziale. Un intorno delimitato ammette una relazione solo insieme a tutti i suoi endpoint. L'interfaccia utente segnala esplicitamente le relazioni omesse. Un grafo di grandi dimensioni inizia con un indice da cui l'utente sceglie un intorno; un arco assente in quella vista non indica una relazione assente. Passa solo dati autorizzati: questo budget di presentazione non è un controllo degli accessi, un limite di archiviazione né un sostituto della paginazione lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento causale. Usa `entityNodeId` e `relationNodeId` quando fornisci le coordinate.

Le etichette di ruolo condividono un unico livello di posizionamento misurato. Ogni occorrenza ordinata mantiene il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il riquadro dell'etichetta renderizzata, manda a capo i ruoli lunghi e posiziona i riquadri lontano da altre etichette e nodi. Le etichette spostate hanno una linea guida tratteggiata verso il punto medio del proprio percorso. Il posizionamento è deterministico rispetto alla geometria misurata; non garantisce un layout globalmente minimale né codifica una priorità semantica attraverso la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei nodi. Pan e zoom trasformano la stessa geometria globale. Il controllo di adattamento alla vista include le etichette fuori dai limiti dei nodi; le modifiche successive preservano il viewport dell'utente. Tutti gli archi ammessi restano montati affinché il culling del viewport non possa scartare silenziosamente i ruoli né alterarne il posizionamento. `visibleBudget` continua a limitare la proiezione di incidenza ammessa. Seleziona una linea per ispezionarne la relazione e l'elenco completo ordinato delle porte; l'indice ricercabile rimane un'alternativa da tastiera. Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph` per gestire la navigazione annidata degli intorni (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte del motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando di introdurre un secondo modello di documento incompatibile. BlockNote offre un'esperienza a blocchi pronta all'uso su ProseMirror; Lexical fornisce un altro sistema di gestione dello stato dell'editor e dei plugin; Slate/Plate, Milkdown, Editor.js e Quill propongono contratti di integrazione differenti. Nessuno è automaticamente più veloce per questo carico di lavoro. L'approccio scelto mantiene sotto un unico contratto il design MUI gestito dall'applicazione host di Prism, la preservazione del Markdown e il rendering scientifico. Le [linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance) di Tiptap hanno guidato la gestione delle sottoscrizioni alle transazioni e il rendering React isolato.

React Flow è utilizzato per i diagrammi relazionali interattivi e ispezionabili. Le sue [linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance) orientano l'uso di componenti nodo stabili, proiezioni memoizzate e viste delimitate. Renderer Canvas o WebGL come Cytoscape o Sigma restano scelte possibili a livello di applicazione host per panoramiche aggregate, previa misurazione della scala effettiva. Il componente attuale non è un canvas illimitato da milioni di nodi né un motore di ragionamento semantico. Entrambi i componenti supportano etichette, dati, policy e registri di estensioni gestiti dall'applicazione; nessuno dei due richiede uno specifico backend di dominio.

L'editor di ricerca di Prism è un'interfaccia implementata in modo indipendente sul core open source di Tiptap/ProseMirror. Non include il template Notion a pagamento di Tiptap. Lo stile di interazione a blocchi non costituisce un formato di archiviazione né un modello di dimostrazione formale. La collaborazione in tempo reale, le identità durevoli dei blocchi, le bozze offline, i comandi semantici specifici di dominio e la verifica delle dimostrazioni richiedono protocolli host espliciti e non sono implicati dai controlli a blocchi. La suite di accettazione su browser copre il trascinamento reale, lo spostamento da tastiera, i layout scuri su schermi stretti, l'accessibilità e gli snapshot esatti del sorgente serializzato. Un test separato di digitazione su 2000 blocchi registra i tempi tra beforeinput e animation-frame; si tratta di misurazioni diagnostiche locali, non di valori INP sul campo né di una rivendicazione di primato velocistico tra gli editor.

### Altri componenti esportati {#additional-exported-components}

| Componente / helper | Entry point | Scopo |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selettore di emoji con ricerca (dataset di ~80 kB gz; da importare tramite il proprio subpath per mantenerlo delimitato alla rotta) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer di un singolo glifo emoji senza il catalogo di ricerca del selettore |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer sanitizzato di Markdown + HTML senza grammatiche per l'evidenziazione della sintassi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Visualizzazione strutturata TipTap in sola lettura senza dipendenze dall'editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabella di confronto numerico accessibile su intervallo condiviso con forme SVG distinte |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra di paginazione accessibile a cursore opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservazione del focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Helper neutrali rispetto al server per la formattazione esatta di decimali e importi in criptovalute (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory per il monitoraggio degli aggiornamenti neutrale rispetto al server, senza React né MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Barra orizzontale di elementi con CSS scroll-snap, `itemWidth` reattivo e frecce di scorrimento sensibili all'hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip di stato con conto alla rovescia sensibile alla locale che transita tra `later` → `soon` → `urgent` → `overdue` con un tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot di posizionamento richiudibile (`tile`/`banner`/`compact`) con stato di caricamento che preserva il layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper per lo stato controllato/non controllato di un accordion |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trigger imperativo dell'error boundary e helper per il parsing degli stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin Markdown per gli spoiler e helper di conversione HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitive ed estensioni personalizzabili per la toolbar di TipTap |

## Importazione selettiva dei componenti {#opt-in-component-imports}

Console importa i propri componenti tramite entry point dedicati del pacchetto. Ciascun entry point include sia il codice JavaScript sia le dichiarazioni di tipo nella build pubblicata, consentendo alle applicazioni di usare navigazione, feedback e tabelle dati senza caricare mappe o editor di testo formattato.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti sono importabili in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oltre ai subpath dedicati `*/styles.css` dei fogli di stile per `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Usa `@omnitron-dev/prism/core` (oppure `@omnitron-dev/prism/core/ltr` per app esclusivamente LTR prive di `stylis-plugin-rtl`) per `PrismProvider` e i suoi hook principali, `@omnitron-dev/prism/ui` per primitive MUI v9 leggere e `PrismDatePicker`, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store, `@omnitron-dev/prism/netron` per RPC e auth guard, e i pacchetti neutrali rispetto al server `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` quando si desidera evitare dipendenze dall'interfaccia client. Il barrel principale rimane compatibile, ma gli import selettivi offrono al consumatore un controllo più stretto sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — componenti compositi a pagina intera costruiti a partire dai componenti
- [Layout](./layouts.md) — componenti per la struttura dell'interfaccia
- [Moduli](./forms.md) — `<Field>` + moduli guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — tutti i 55 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
