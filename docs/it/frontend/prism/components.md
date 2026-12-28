---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget in Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Source code** per ispezionare il TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare l'avanzamento | [Stato e feedback](#status--feedback) |
| Offrire un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare record | [Visualizzazione dei dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Form](#input--form) |
| Organizzare una pagina | [Utility di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare un workspace documentale | [Layout documento](#doclayout) o [workspace di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per sezioni complete di schermata.
Verifica gli [import](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
prima di integrare un componente.

## Stato e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Questo esempio parte in uno stato valido. Seleziona **Show validation error** per ispezionare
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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Determina icona e colore |
| `title` | `ReactNode` | — | Riga iniziale in grassetto |
| `onClose` | `() => void` | — | Renderizza il pulsante di chiusura |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Sostituzione (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura |

**`<FormAlert>`** è la superficie canonica per gli errori **inline** dei
form — toast e snackbar sono riservati agli eventi transitori in
background. Usa `severity="error"` come impostazione predefinita; passa il messaggio come
**children** (non esiste alcuna prop `error`). Abbinalo a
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
applicazione e renderizza il relativo avviso sopra il router. Il reader appartiene
alla tua applicazione. In questo esempio il server pubblica `{ "version": "…" }`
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

Il reader sopra confronta solo gli ID di build. Per la manutenzione, usa un endpoint di
stato attendibile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ciascuno stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | Anche lo snapshot iniziale del server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Un `checkAt` opzionale in millisecondi epoch richiede un'altra lettura. Raggiungerlo non può avviare un blocco. |
| `holding` | Un modale con un `title` obbligatorio | Uno stato verificato o `updates.hold(data)` dopo un rifiuto per manutenzione autenticato. |
| `unconfirmed` | L'avviso bloccante rimane aperto | Una lettura è fallita o la connettività è stata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione fornita | Una build diversa o un errore di preload di Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'observer insieme al suo component.
Gli intervalli predefiniti sono di 60 secondi in condizioni normali e 5 secondi durante un blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura fallita da sola non può rimuovere un blocco. Mantieni il
form montato dietro il modale. Il tasto Escape e i clic sullo sfondo non possono chiuderlo.
Il monitor non ricarica mai la scheda né ritenta un'operazione dell'utente.
Vedi come [Console gestisce una route fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera, utilizzata da Console e dai
workspace di ricerca collaborativi. L'apertura del dialogo non contrassegna mai automaticamente gli elementi come letti;
l'host fornisce `items: NotificationCenterItem[]` autorizzati e impaginati,
`unreadCount`, lo stato del filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e
i callback opzionali `onMarkAllRead`.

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
automaticamente un host per gli snackbar — avvolgi la tua app con `<SnackbarProvider>` (da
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
| ---- | ---- | ------- |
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
`onClose` / `onConfirm` (non esiste alcun hook `useConfirmDialog`):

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
mentre viene risolta. È esportato anche un preset `<DeleteDialog>`.

Per revisioni operative lunghe in cui il titolo e i pulsanti decisionali devono rimanere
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

Ometti `onClose` finché una revisione non può essere chiusa in sicurezza; il focus ritorna al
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
singolo elemento figlio (non un frammento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="it" />

Barra di caricamento a tutto schermo — l'uso tipico è come fallback per Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passa `portal` per renderizzare tramite un portale, oppure sostituisci
l'indicatore di avanzamento tramite `slots.progress` / `slotProps.progress`.
Sono esportati anche `SplashScreen` (schermata intera personalizzata con il brand) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato durante il caricamento dei dati.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` incapsula Skeleton di MUI (`variant`: `text` /
`circular` / `rectangular`). Per segnaposto composti usa gli export
dedicati `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="it" />

Scheda amichevole per gli stati vuoti. Usala in ogni elenco che può risultare vuoto.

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

Sia `illustration` che `icon` accettano un `ReactNode` (non ci sono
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

Intercetta gli errori sincroni di rendering. Non intercetta gli errori asincroni o degli event
handler — quelli passano attraverso i gestori globali degli errori di window.
Ometti `fallback` per usare la schermata di errore integrata (con i dettagli
dello stack in modalità sviluppo).

Posiziona un boundary di route attorno all'outlet e mantieni gli editor persistenti
al di fuori di esso. Se un nuovo valore di `resetKeys` causa il fallimento, il boundary
mostra il fallback una sola volta. Una successiva modifica delle chiavi reimposta un
fallback già visibile. Ciò impedisce di ritentare la route fallita durante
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

Varianti lineari e circolari; modalità determinata e indeterminata.
(Non esiste un singolo export `<Progress>` — scegli il
componente specifico.)

`CountdownRing` effettua il conto alla rovescia fino a una **scadenza** (`Date` o stringa
ISO), non per una durata: sopravvive a un remount e a una scheda
in background, situazioni in cui un timer basato sulla durata sbaglia.
`totalMs` è solo il denominatore per la frazione riempita — omettilo
e l'anello parte pieno. Passa a `warningColor` sotto
`warningThresholdMs` e a `expiredColor` oltre la scadenza.

## Visualizzazione dei dati {#data-display}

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
`change` (una percentuale, renderizzata con la direzione), `icon`,
`color`, `subtitle` e `loading`. Estende
`Omit<CardProps, 'children'>`, quindi `title` è una prop valida —
ereditata da `Card` — ma rappresenta l'*intestazione della card*, non la
statistica. Un riquadro a cui vengono passati `title` e `total` renderizza
un'intestazione con una statistica vuota sottostante, motivo per cui la coppia
errata non appare subito difettosa a colpo d'occhio. Sui contenitori stretti,
`StatCard` utilizza una container query inline (`containerType: 'inline-size'`,
`containIntrinsicInlineSize: '12rem'` quando viene fornita `icon`): la colonna
del testo va a capo in modo pulito (`minWidth: 0`, `overflowWrap: 'anywhere'`),
gli skeleton di caricamento si fermano al massimo a `maxWidth: '100%'` e il
wrapper decorativo `icon` (`aria-hidden="true"`) si nasconde automaticamente
sotto `10rem`.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot in alto a destra nell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel piè di pagina |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

Card estende `Card` di MUI, quindi le prop MUI (`onClick`, `elevation`,
`sx`, …) vengono inoltrate. Sono esportati anche `CardSection` e `StatCard`.
Le card sono in genere disposte in un `<Grid>` — `<Card>` di per sé non
gestisce il layout.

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
| `src` | `string` | — | URL dell'immagine; ripiega sulle iniziali |
| `name` | `string` | — | Usato per iniziali e testo alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Pallino indicatore di stato |
| `badge` | `ReactNode` | — | Badge nell'angolo (es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico** — lo stesso nome produce sempre
lo stesso colore e le stesse iniziali, così gli utenti sono visivamente
identificabili anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il componente Badge di MUI (usare `badgeContent` /
`variant="dot"`). Per un overlay con conteggio, l'helper `<CountBadge>`
(con `count` / `max`) è più ergonomico; `<StatusDot>` renderizza un
pallino di stato autonomo:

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

`max` limita il valore mostrato con un suffisso `+` (`99+`);
`variant="dot"` mostra un pallino colorato senza numero.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="it" />

La tabella di basso livello. Per la maggior parte delle tabelle applicative,
è preferibile usare [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table)
o `<AdminDataTable>` (riesportato da `components/admin-filters`),
che aggiungono filtri, ordinamento, paginazione e azioni sulle righe.

`<Table>` è guidata dalla configurazione — passare `columns` + `data` (non è
una composizione in stile MUI di `<TableRow>` / `<TableCell>`):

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

A partire da Prism 0.4.13, impostare `rowHeader: true` sulla colonna che identifica ciascun record. Le sue celle diventano intestazioni di riga native, consentendo a uno screen reader di identificare il record durante la lettura di una misurazione in un'altra colonna.
Il componente supporta inoltre le prop `selectable`, `sortable`, `paginated`
e `loading` (vedere `TableProps`). Sia `Table` sia `AdminDataTable` utilizzano un
`TableViewport` delimitato e navigabile da tastiera con una prop localizzabile
`scrollLabel`. La paginazione rimane all'esterno dell'area di scorrimento e si
adatta alla larghezza del contenitore; `maxHeight` limita le righe. Le celle
dell'intestazione fisse utilizzano una superficie opaca del tema.
Le righe con `onRowClick` accettano Invio e Spazio quando la riga stessa ha il focus;
gli eventi da tastiera provenienti dai controlli annidati mantengono il comportamento originale.

Utilizzare `TableColumn.minWidth` oppure la prop `sx` della tabella per ottenere
colonne leggibili. `AdminDataTable` accetta `minWidth` per la tabella e
`ColumnDef.minWidth` per le singole colonne. Per una tabella MUI composta
manualmente, riutilizzare direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenere la paginazione all'esterno di `TableViewport`. Questo fornisce solo
l'area di scorrimento, non i dati delle righe, l'ordinamento o una seconda
implementazione della paginazione.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="it" />

Wrapper di ApexCharts con impostazioni predefinite consapevoli del tema.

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

`useChart` unisce le tue personalizzazioni alle impostazioni predefinite del
tema Prism (colori, linee della griglia, tooltip, font). Passare sempre da questo
hook invece di passare opzioni ApexCharts grezze — mantiene coerente la
tematizzazione.

L'entry point autonomo `components/chart` mantiene i grafici fuori dal barrel
principale dei componenti di un'applicazione. La libreria di plotting viene
caricata in modo lazy. Le altezze numeriche riservano lo spazio del grafico durante
il caricamento; il wrapper può ridursi all'interno di workspace flex/grid.
Tooltip e legende ereditano il tema attivo, inclusi i prefissi di variabili CSS
personalizzati. `prefers-reduced-motion` disabilita le animazioni anche se il
chiamante le abilita.

Per le serie temporali operative, usare linee rette, unità esplicite ed etichette
temporali locali/UTC. `{ x, y: null }` rappresenta i campioni mancanti; non
sostituire con zero né collegare interruzioni prolungate. Fornire un nome
accessibile (`role="img"`, `aria-label`) e un'alternativa tabellare quando
contano i valori esatti. I controlli di selezione dovrebbero essere normali
pulsanti azionabili da tastiera all'esterno dell'immagine. `ChartLegends` manda
a capo le etichette lunghe.

Valori di `type` supportati: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Non esiste un tipo `column` — usare `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="it" />

Le slide vengono passate come **children** (non come prop array `slides`):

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

Gestire lo stato di apertura/indice con `useLightbox`, poi applicare con spread
`getLightboxProps()` su `<Lightbox>` (che accetta un array `slides`). Non
esiste alcuna prop `controller`:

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
contatore, pulsanti opzionali di download/condivisione.

### Selettore di punti su mappa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

Scegliere un punto sul livello GeoJSON locale, spostare la mappa o cancellare la selezione. L'esempio viene eseguito con il map worker integrato nel pacchetto e i propri dati.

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

Aggiunge: contenitore con rapporto d'aspetto tramite `ratio` (nessuno shift del
layout), fallback in caso di errore (URL `fallbackSrc` oppure un `ReactNode`
`fallback`), caricamento lazy predefinito (disattivabile con `disableLazy`) e un
`placeholder` opzionale durante il caricamento. (`ratio` è il nome della prop —
non `aspectRatio`.)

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

Ciascun tag è `{ id, name, slug, postCount, … }`; il cloud dimensiona
i tag in proporzione a `postCount`. `variant="list"` renderizza invece un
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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | La sequenza dei breadcrumb |
| `heading` | `string` | — | Intestazione della pagina sopra i breadcrumb |
| `activeLast` | `boolean` | `false` | Mantiene cliccabile l'ultimo elemento |
| `backHref` | `string` | — | Mostra una freccia indietro prima dell'intestazione |
| `action` | `ReactNode` | — | Slot per azione sul lato destro |
| `linkComponent` | `ElementType` | — | Componente `Link` del router per la navigazione client-side |

Passa `linkComponent` (ad es. `Link` di react-router) per mantenere
i collegamenti dei breadcrumb lato client. Assegna destinazioni reali agli elementi predecessori e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. Questo sito include la correzione di Prism che mantiene leggibili entrambi i livelli nel tema attivo prima dell'idratazione.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione: passa `items` (un array `MenuItemDef[]`) e
gestisci lo stato di apertura e ancoraggio con l'hook `useMenu`. Non esistono componenti figli
`<MenuItem>` / `<MenuDivider>`:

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
È inoltre esportata una variante `<ContextMenu>` per i menu contestuali (clic con il tasto destro).

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Menu a discesa multicolonna per siti con una navigazione articolata. È
guidato dalla configurazione: passa un array `data` (non esiste alcun componente figlio
`<MegaMenuColumn>`). Usa `MegaMenu` (automatico) oppure le varianti esplicite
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
`<NavCardGrid>` dispone gli elementi su più righe automaticamente in base a `minTileWidth` (non un numero
fisso di `columns`):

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

Generatore di navigazione per sidebar. `<DashboardLayout>` lo utilizza
internamente; puoi usarlo anche in modo autonomo:

È guidato dalla prop `data`: un array di sezioni, ciascuna con un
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

Barra di caricamento in cima alla pagina: viene mostrata durante le transizioni di rotta. Passale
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

`<Stepper>` è guidato dalla configurazione: passa un array `steps` (non esiste un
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
stepper laterale. `StepperActions` + `useStepper` gestiscono il collegamento per avanti/indietro/ripristino.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Puoi passare un array `tabs`
di oggetti `{ value, label, content }`, oppure comporre figli `<TabPanel>`:
`<Tabs>` costruisce la barra delle schede a partire da
`value` / `label` di ogni pannello e renderizza quello attivo. `onChange`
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

L'hook `useTabs` gestisce lo stato del valore attivo quando ti
serve al di fuori del componente.

Le schede non controllate selezionano una voce abilitata. Se tutte le voci sono disabilitate, non c'è alcun
pannello attivo. Per un'anteprima in sola lettura o una vista in attesa di idratazione, mantieni la
selezione nello stato controllato `value` e `onChange`. Il contenuto selezionato rimane
leggibile mentre `disabled` impedisce l'input; riabilitando le schede la selezione viene
preservata.

Per schede chiudibili singolarmente, imposta `closable: true` su ciascuna voce e fornisci
`onClose(value)`. L'icona di chiusura fa parte della scheda stessa e **Delete** (Canc) richiede
la chiusura quando la scheda ha il focus. Il clic su chiusura non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui figli
`TabPanel`. La chiusura è una richiesta: il chiamante gestisce la conferma e la
rimozione, oltre alla selezione in modalità controllata. Dopo la rimozione il focus si sposta sulla scheda disponibile
successiva, oppure su quella precedente quando si chiude l'ultima. Quando tutte le schede vengono
rimosse, il chiamante dovrebbe spostare il focus sul controllo di creazione o su un'altra azione logica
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

Racchiudi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni area tracciata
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

Traccia quale sezione è visibile tramite `activeId`. Utilizzato dalle pagine
della documentazione.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="it" />

Riporta la finestra in cima ogni volta che cambia la rotta:
passa il `pathname` corrente dal router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Questo reimposta lo scorrimento alla navigazione: non è un pulsante flottante
"torna su". Per quello, consulta l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stilizzazione cross-browser dello scorrimento nativo. Con un puntatore di precisione, il cursore (thumb) è
trasparente quando inattivo e compare al passaggio del mouse sul contenitore o quando il focus da tastiera è al suo interno.
La visibilità non altera le dimensioni dell'area di scorrimento. L'input touch e la modalità a colori forzati
mantengono visibili i controlli nativi.

`autoHide` è `true` per impostazione predefinita; imposta `autoHide={false}` per avere un cursore sempre visibile.
`hideScrollbar` nasconde comunque esplicitamente la barra preservando lo scorrimento.
La baseline CSS condivisa conferisce lo stesso comportamento alle aree annidate con overflow.

## Input e form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="it" />

`Field` è un **namespace** di input integrati con react-hook-form:
si usano `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, ecc.,
e non un singolo elemento polimorfico `<Field>`. Ogni campo legge dal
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

Ogni campo di testo estende le prop di `TextField` di MUI più:

| Prop | Tipo | Note |
| ---- | ---- | ----- |
| `name` | `string` | Mappa al campo di react-hook-form (obbligatoria) |
| `rules` | `RegisterOptions` | Regole di validazione di react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da `TextField` di MUI |

Quando racchiudi il form in [`<SchemaProvider>`](./forms.md), i messaggi
dello schema Zod confluiscono nei campi (con supporto i18n); `rules`
effettua l'override per singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato/categoria (non un elemento HTML `<label>` per form). Usa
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
`soft` (predefinita), `filled`, `outlined` e `inverted`. Le label soft colorate
misurano il contrasto rispetto al loro riempimento traslucido composto sulla superficie
paper del tema, anziché sul solo colore paper. Selezionano una tonalità con
un contrasto di almeno 4.5:1 per il testo piccolo, utilizzando la scala tonale estesa di Prism quando
necessario. Questo gestisce anche i preset con ruoli tonali invertiti in modalità scura. Le label
inverted utilizzano la propria superficie bianca per il confronto.

I colori restano legati alle variabili CSS del tema e al prefisso personalizzato. Le palette MUI standard
prive di una tonalità adatta, oppure i colori di brand che possono essere risolti solo dal
browser, ricadono sul testo semantico. `sx` può sovrascrivere la presentazione;
quando modifichi il colore della superficie o del testo, verifica il contrasto risultante. Mantieni uno
stato testuale accanto al colore e usa dimensioni di testo leggibili all'interno delle
visualizzazioni scalate.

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

Quando `debounce > 0`, `onChange` viene invocato dopo quel numero di ms da quando
l'utente smette di digitare (riceve la stringa grezza) — risparmiandoti di
collegare `useDebounce` in ogni punto di utilizzo. È integrato un pulsante di
cancellazione. `aria-label` assegna un nome all'input indipendentemente dal suo placeholder;
`clearTooltip` assegna un nome al pulsante di cancellazione.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo controllata dall'hook
`useDateRangePicker` — applica tramite spread il valore restituito dall'hook su di essa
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

`variant` è `'input'` (predefinita) o `'calendar'`; passa
`translations` per localizzare la finestra di dialogo. È esportato anche un `<DateRangeInput>` (il
modulo inline a due campi).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per gli input di tipo "quanto tempo" (TTL, timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinita):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` riceve un `number | null` (secondi). Passa `labels`
per localizzare le stringhe delle unità.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="it" />

Menu a tendina dei paesi ISO 3166 con bandiere + ricerca. È
**privo di asset** — il consumer fornisce l'elenco `options` (e
opzionalmente un resolver `getFlagSrc`); Prism non include nel bundle alcun dato sui
paesi:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Il valore e il cambiamento corrispondono al codice ISO 3166-1 alpha-2 in minuscolo.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="it" />

Editor rich-text basato su TipTap e renderer di sola lettura. La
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

Le modifiche vengono consegnate in modo sincrono alla transazione dell'editor; applica il debounce a salvataggi o anteprime costosi nell'host, non alla bozza autorevole.

Il formato di archiviazione è il documento JSON di TipTap — portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text, più sicuro dell'HTML grezzo.
(L'export del renderer è `TipTapRenderer` — nota la T maiuscola.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="it" />

Usa l'entry point dedicato per visualizzare documenti TipTap salvati, Markdown o HTML. Importa il foglio di stile una sola volta nell'entry dell'applicazione se il contenuto include codice con evidenziazione della sintassi. Il renderer seleziona il formato in base al contenuto che riceve.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passa un
`Link` integrato con il router per mantenere lato client i link interni).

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

Ogni azione è `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Esegue un fuzzy-match su titolo + parole chiave; tasti
freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Barra degli strumenti dei filtri sopra le tabelle di amministrazione — tipi di filtro `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Lo stato è centralizzato: dichiara `filters` (un
`FilterConfig[]`), mantieni un unico oggetto `values` e aggiorna tramite
un solo `onChange`:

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
esporta anche `AdminDataTable`, `StatusChip` e `AmountCell` per le
superfici delle tabelle di amministrazione. (Non esiste alcun export `<AdminFilters>` né una funzione
integrata di salvataggio come vista.) I controlli vanno a capo entro la larghezza disponibile. Un filtro `search`
si espande per occupare lo spazio libero; i controlli select e range si restringono prima di poter
causare overflow. Usa un solo campo di ricerca con debounce per barra degli strumenti.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli numerici memorizzano `<key>Min` e
`<key>Max`. L'aggiornamento di un intervallo di date emette entrambe le estremità in un unico `onChange`, preservando
gli altri valori dei filtri. Passa `dateRangeTranslations` e
`dateRangePickerTranslations` su `<FilterToolbar>` per localizzare gli input `date-range`
e i popover del calendario; una `placeholder` per singolo filtro su una voce `date-range`
sostituisce la placeholder condivisa dell'intervallo di date. Un intervallo parziale, incluso
lo zero numerico, conta come attivo e può essere azzerato. `onReset` consente all'host di ripristinare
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
(non esiste una prop `size` preimpostata). Varianti tramite la prop `variant`:
- `temporary` (predefinita) — si sovrappone, si chiude al clic sul backdrop
- `persistent` — spinge il contenuto
- `permanent` — sempre visibile

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Un wrapper di contenuto a stack verticale (`gap` coerente tra le sezioni,
`fill` opzionale). **Non** renderizza un'intestazione con titolo/breadcrumb
— componi `<Breadcrumbs>` + un'intestazione sopra di esso, oppure usa un
layout. Per i breadcrumb usa il componente autonomo `<Breadcrumbs>`
(sopra):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Usa `DocSidebar` per le pagine e `DocSectionNav` per le intestazioni all'interno della pagina
corrente. Assegna a ogni pagina un ID stabile e un `href` in modo che possa aprirsi in un'altra scheda.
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
Posiziona la sua radice **all'interno** di un `nav` o `aside` scorrevole. Usa un titolo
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
i target di frammento all'interno della barra laterale e lo scorrimento manuale del lettore. L'hook
server restituisce un oggetto vuoto senza un renderer che raccoglie o quando è
disabilitato. Con gli script disabilitati il link corrente rimane contrassegnato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non
esiste un figlio `<Accordion.Item>`). Apertura singola per impostazione predefinita; passa
`multiple` per consentire l'apertura di più pannelli:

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
È esportato anche un wrapper di utilità `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con un
bordo gradiente animato — e `MotionLazy`, un provider che
carica in modalità lazy le funzionalità di framer-motion (non esiste un wrapper generico
d'ingresso `<Animate type="fade-up">`):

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
`currentColor` per impostazione predefinita — passa qualsiasi colore CSS, es. un token
del tema tramite `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permette di colorare le icone senza esportare copie per ogni colore.

### Drawer delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Drawer delle impostazioni in-app (modalità tema, layout, preset di colore).
Avvolgi l'app in `<SettingsProvider>`, monta `<SettingsDrawer>`
una sola volta e aprilo tramite l'hook `useSettingsDrawer` — non esiste un
singolo componente `<Settings>` con prop `open`/`onClose`:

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
da `@omnitron-dev/prism/state`) — salvato in modo persistente su localStorage.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed di modifiche (non esiste un singolo componente `<Changelog>`
— componi un `<ChangelogTimeline>` formato da figli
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

## Accessibilità — in tutto il catalogo {#accessibility--across-the-catalog}

Ogni componente interattivo:

- **Gestione del focus** — `useFocusTrap` in modali/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) alla chiusura.
- **Navigazione da tastiera** — supporto completo per menu, schede,
  stepper, command palette, lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — helper di stile `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) per pulsanti con
  sola icona e indicatori di stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti / input / select ereditano la base di accessibilità di MUI v9,
che è conforme a WCAG 2.1 AA in modo predefinito.

## Ref (React 19) {#refs-react-19}

Ogni componente Prism espone il proprio elemento DOM sottostante attraverso
la prop standard `ref`. React 19 instrada `ref` direttamente attraverso le prop
— **non c'è alcun wrapper `forwardRef`** da attraversare,
e nemmeno i siti di chiamata del consumer necessitano di `React.forwardRef`.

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

I componenti che espongono un handle imperativo collegano il tipo
dell'handle tramite un campo `ref?: Ref<HandleType>` nella propria interfaccia delle prop
— ergonomia identica nei punti di chiamata, nessuna cerimonia `useImperativeHandle`
lato consumer.

## Slot props di MUI v9 {#mui-v9-slot-props}

Per i componenti con slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funzionano ancora per retrocompatibilità, ma emettono un avviso di deprecazione
nella modalità di sviluppo di MUI v9 — migra a `slotProps={{ input: { … } }}`
e così via man mano che intervieni sui singoli consumer.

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

Usa il barrel dei componenti per i controlli riportati di seguito. L'[indice dei pacchetti](../../reference/api-index.mdx) elenca i punti di ingresso dedicati per le funzionalità più estese, come la mappa e l'editor di ricerca.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Altre esportazioni {#also-exported}

Questi elementi sono esportati da `@omnitron-dev/prism/components` e non avevano una voce dedicata
qui. Sono elencati con le loro firme reali anziché con esempi inventati — ciò che
mancava era l'indicazione della loro esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista a finestra basata su `@tanstack/react-virtual`. Misura le righe al momento del mount, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. `getKey` deve essere stabile: è ciò che sopravvive a un riordinamento. Imposta `maxHeight` quando il contenitore padre non ha un'altezza vincolata, ad esempio all'interno di un Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ogni figlio diretto in una cella della griglia |
| `ContentRoot` | styled `div` | Il contenitore tipografico in cui il renderer dei contenuti disegna il layout |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione dei documenti](#doclayout) con una barra laterale compatta opzionale |

### Contenuti {#content}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown utilizzato dalle pagine di contenuto |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set, senza caricare il dataset del picker |
| `FlagIcon` | `{ code, … }` | Bandiera nazionale, come utilizzata da `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che ripiega su un'icona quando il caricamento della sorgente fallisce |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso integrato nel flusso anziché al margine della pagina. Per gli errori dei form consulta le linee guida in [Form](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza provider — per una superficie che non ha un `<PrismProvider>` sopra di sé |
| `CustomPopover` | `{ … }` | Il popover per cui è stato progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con conteggio degli elementi eccedenti |

### Grafici {#charts}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Righe di legenda, utilizzabili indipendentemente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton a forma di grafico |

### Componenti interni di navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti da cui sono composti
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate affinché un progetto possa costruire una struttura di navigazione non coperta
dai quattro preset. Ricorri a essi solo in quel caso; i preset integrano già il
comportamento di accessibilità.

### Altrove {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una pagina
dedicata: [Mappe](./maps.md). Gli input `Field.*` si trovano in [Form](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge una pipeline che preserva il sorgente: Markdown → documento tipizzato → React. Importa `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore Unicode stabili per le intestazioni, admonition, schede, KaTeX e diagrammi Mermaid in modalità strict. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura delle intestazioni e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usa `$...$` / `$$...$$` per la matematica, un blocco delimitato `mermaid` per i diagrammi e un blocco delimitato `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati usano la sintassi delle direttive. I widget personalizzati sono normali componenti React di proprietà dell'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti o concedere accessi. I registri appartengono a ciascun documento, non a uno stato globale di processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti rimangono supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati rimangono inerti con relativa diagnostica del sorgente. I motori di diagrammi non supportati conservano il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con la modalità trust disabilitata e con limiti di espansione e dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG generato viene sanificato e mostrato come un'immagine SVG isolata, preservando gli stili di layout senza inserire CSS controllato dal documento nella pagina. Gli elementi attivi e i collegamenti vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema sono serializzati. I diagrammi vengono centrati fino alla loro larghezza naturale e si riducono al 75% sugli schermi stretti prima di attivare lo scorrimento orizzontale; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passa `sourceProfile="docusaurus"` durante il rendering di contenuti che utilizzano ancore esplicite `{#id}` nelle intestazioni e collegamenti a frammenti con namespace. Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` supporta `embeddedMedia="text"` per mostrare le descrizioni delle immagini mantenendo cliccabili i collegamenti ordinari. I limiti su sorgente, AST, blocchi e archi vincolano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget di proprietà dell'host devono rispettare autonomamente le policy di accessibilità, risorse, rete e permessi dell'host. Questo renderer fornisce solo la presentazione, non la verifica formale né la semantica di dimostrazione specifica di dominio. L'host è responsabile dell'identità immutabile della revisione, della verifica del digest, dell'autorizzazione e della pubblicazione. I blocchi sconosciuti o che generano errori conservano il sorgente anziché mascherarsi da verifica riuscita.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi basato su Tiptap/ProseMirror e sullo stesso
contratto Markdown, matematico, di diagrammi e di widget di `ResearchDocument`.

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

`initialSource` è intenzionalmente iniziale, non una stringa controllata a ogni
pressione di tasto. Sostituisci la `key` di React quando carichi un'altra edizione o quando
riconcili esplicitamente un conflitto. `onChange` riceve un oggetto `ResearchSnapshot`
sincrono e immutabile (`format`, `blocks`, `getSource()`); un'operazione di salvataggio non
attende un aggiornamento con debounce. Persisti il Markdown restituito, non il JSON
interno di ProseMirror. L'host è responsabile delle revisioni, dell'autorizzazione, delle richieste
di salvataggio, dei conflitti e della collaborazione.

| Prop | Scopo |
| ---- | ------- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene conservato per i blocchi non modificati. |
| `onChange` | Snapshot della transazione; conserva l'ultimo snapshot in un ref per evitare di rieseguire il rendering dell'intera applicazione. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, vincolato al limite globale del parser di ricerca. |
| `labels`, `previewLabels` | Etichette dei controlli dell'editor e dell'anteprima scientifica condivisa. |
| `widgets` | Registro `ResearchWidgets` esplicito e delimitato allo scope. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra un gutter contestuale per il blocco (predefinito `true`). I comandi da tastiera restano disponibili quando è nascosto. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digita `/` in un paragrafo vuoto per aprire la palette di inserimento. Intestazioni, elenchi,
elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una struttura modificabile.
Le equazioni a blocco, i diagrammi, i widget registrati e la sintassi non supportata preservano
il sorgente come blocchi atomici con un'anteprima scientifica e una finestra di dialogo del sorgente. Il
gutter contestuale offre l'inserimento e un menu di blocco sul blocco puntato o selezionato.
Trascina la maniglia per riordinare; usa il menu sui dispositivi touch. Ctrl/Command +
Alt + Up/Down sposta il blocco corrente senza puntatore. Tutti e tre i percorsi condividono
transazioni ProseMirror basate sull'identità, rifiutano le identità obsolete e preservano
il cursore all'interno di un paragrafo spostato. Ogni singola operazione su blocco costituisce un
passaggio di annullamento indipendente, separato dalla digitazione adiacente. Le etichette `blockMenu` e `dragBlock`
sono localizzabili. Per il documento viene montato un solo gutter; il contenuto scientifico
non viene copiato in un secondo albero DOM modificabile. Le modifiche all'intero documento e
al sorgente del singolo blocco sono operazioni esplicite. Il passaggio a `readOnly` chiude le finestre
di dialogo di modifica aperte e blocca i comandi di transazione. Gli span di tabella non supportati e
le operazioni oltre il budget consentito vengono rifiutati,
non appiattiti o troncati silenziosamente.

I blocchi non toccati preservano i caratteri di fine riga e la sintassi originali. I blocchi supportati
modificati vengono serializzati con l'escaping Markdown. Questo **non** garantisce la conservazione esatta
dei byte dopo ogni modifica: il trasferimento tramite appunti HTML può canonicalizzare
il Markdown ordinario. Gli atomi delle formule, il sorgente scientifico opaco e la formattazione supportata
vengono mantenuti. I collegamenti in stile riferimento, le tabelle allineate e i costrutti sconosciuti
rimangono blocchi sorgente anziché essere approssimati in modo distruttivo.
Gli ID di blocco della sessione non sono ID stabili di pubblicazione o citazione; conserva l'identità
immutabile dell'edizione e i localizzatori del sorgente nel modello dell'applicazione.

Le anteprime scientifiche vengono attivate in prossimità del viewport. React non riesegue il rendering
del documento padre a ogni transazione; la serializzazione dei blocchi non modificati viene
memorizzata nella cache per nodo ProseMirror immutabile. La serializzazione e la validazione strutturale
hanno comunque costi proporzionali al documento e le node view di React hanno un
costo. Misura la latenza di input del browser separatamente dal parsing o dalla serializzazione;
non viene fornita alcuna garanzia di modifica a tempo costante né di supporto a dimensioni arbitrarie del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello di
dati è indipendente dalle coordinate dei nodi di React Flow. Una relazione è un nodo di prima
classe con occorrenze di input e output ordinate e denominate; non viene appiattita in
archi a coppie scollegati.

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

Il componente non certifica la relazione. È l'host a stabilire se
rappresenta una citazione, un'ipotesi, una derivazione o un altro tipo di relazione. I partecipanti
ripetuti in ruoli diversi vengono preservati e i cicli sono ammessi. La validazione
dell'input rifiuta identità duplicate e riferimenti pendenti. Gli ID di entità e
relazioni hanno namespace indipendenti.

| Prop | Scopo |
| ---- | ----- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi entità + relazione visibili; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di entità o relazioni, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non costituisce una mutazione semantica del grafo. |
| `renderDetails` | Inspector dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinita 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio canvas tra le etichette di ruolo misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima dell'andata a capo, in unità canvas; predefinito 240. |
| `className`, `sx` | Stile e integrazione con il tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre uno spazio di lavoro accessibile a schermo intero il cui dialog trae il proprio nome accessibile dal titolo visibile del grafo (`aria-labelledby`), mantenendo selezione e layout; Escape o il controllo di chiusura chiudono il dialog e ripristinano il focus da tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). I controlli dell'indice accessibili da tastiera
e una vista elenco offrono alternative alla navigazione spaziale. Un vicinato
delimitato ammette una relazione solo insieme a tutti i suoi endpoint. La UI
segnala esplicitamente le relazioni omesse. Un grafo di grandi dimensioni parte da un indice da
cui l'utente sceglie un vicinato; un arco assente in quella vista non significa
che la relazione non esista. Passare solo dati autorizzati: questo budget di
presentazione non è un controllo degli accessi, un limite di archiviazione né un sostituto della
paginazione lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento
causale. Usare `entityNodeId` e `relationNodeId` quando si forniscono le coordinate.

Le etichette di ruolo condividono un unico layer di posizionamento misurato. Ogni occorrenza ordinata mantiene
il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il
riquadro dell'etichetta renderizzata, manda a capo i ruoli lunghi e posiziona i riquadri lontano da altre etichette e
nodi. Le etichette spostate presentano una linea guida tratteggiata verso il punto medio del proprio percorso. Il
posizionamento è deterministico rispetto alla geometria misurata; non garantisce un
layout globalmente minimale né codifica alcuna priorità semantica tramite la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei nodi.
Pan e zoom trasformano la stessa geometria globale. Il controllo di adattamento alla vista include
le etichette esterne ai limiti dei nodi; le modifiche successive preservano la viewport dell'utente.
Tutti gli archi ammessi rimangono montati in modo che il viewport culling non possa scartare silenziosamente
i ruoli o alterarne il posizionamento. `visibleBudget` limita comunque la proiezione di incidenza
ammessa. Selezionare una linea per ispezionarne la relazione e l'elenco completo e ordinato delle
porte; l'indice ricercabile resta un'alternativa utilizzabile da tastiera. Usare
`useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
per gestire la navigazione annidata nei vicinati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte di motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando
un secondo modello di documento incompatibile. BlockNote offre un'esperienza a blocchi
pronta all'uso su ProseMirror; Lexical fornisce un altro sistema di stato e plugin
per l'editor; Slate/Plate, Milkdown, Editor.js e Quill propongono contratti di integrazione
differenti. Nessuno è automaticamente più veloce per questo carico di lavoro. Il percorso scelto
mantiene sotto un unico contratto il design MUI gestito dall'host di Prism, la preservazione del Markdown e il rendering
scientifico. Le [linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance) di Tiptap
hanno guidato le sottoscrizioni alle transazioni e il rendering React isolato.

React Flow viene utilizzato per diagrammi di relazioni interattivi e ispezionabili. Le relative
[linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance)
orientano l'uso di componenti nodo stabili, proiezioni memoizzate e viste delimitate.
Renderer Canvas o WebGL come Cytoscape o Sigma restano scelte possibili a livello di host
per panoramiche aggregate dopo aver misurato la scala effettiva. Il componente attuale
non è un canvas illimitato da milioni di nodi né un motore di ragionamento
semantico. Entrambi i componenti supportano etichette, dati, policy e
registri di estensioni gestiti dall'applicazione; nessuno dei due richiede uno specifico backend di dominio.

Il research editor di Prism è un'interfaccia implementata in modo indipendente sul core open source
di Tiptap/ProseMirror. Non include il template a pagamento Tiptap Notion.
Lo stile di interazione a blocchi non è un formato di archiviazione né un modello di dimostrazione formale. Collaborazione
in tempo reale, identità durevoli dei blocchi, bozze offline, comandi semantici specifici di dominio
e verifica formale richiedono protocolli espliciti dell'host e non sono implicati dai
controlli a blocchi. La suite di accettazione browser copre il trascinamento reale, lo spostamento da tastiera,
i layout stretti in tema scuro, l'accessibilità e gli snapshot esatti dei sorgenti serializzati.
Un campione separato di digitazione su 2000 blocchi registra i tempi tra beforeinput e animation-frame;
si tratta di misurazioni diagnostiche locali, non di metriche INP sul campo né di una pretesa di essere l'editor più veloce.

### Componenti aggiuntivi esportati {#additional-exported-components}

| Componente / helper | Entry point | Scopo |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selettore di emoji ricercabile (dataset ~80 kB gz; importare tramite il proprio subpath per mantenerlo delimitato alla rotta) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra di paginazione accessibile a cursore opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservazione del focus |
| `<Rail>` | `@omnitron-dev/prism/components` | Barra orizzontale di elementi con scroll-snap CSS, `itemWidth` responsivo e frecce di scorrimento sensibili all'hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip di stato con conto alla rovescia sensibile alla locale che transita attraverso `later` → `soon` → `urgent` → `overdue` con tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot di posizionamento comprimibile `tile`/`banner`/`compact` con stato di caricamento che preserva il layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper per lo stato controllato/non controllato di un accordion |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trigger imperativo del boundary e helper per il parsing degli stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler per Markdown e helper di conversione HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitive ed estensioni personalizzabili per la toolbar di TipTap |

## Importazioni opt-in dei componenti {#opt-in-component-imports}

Console importa i propri componenti tramite entry point dedicati del pacchetto. Ogni entry dispone sia di JavaScript sia delle dichiarazioni di tipo nella build pubblicata, in modo che le applicazioni possano utilizzare navigazione, feedback e tabelle dati senza caricare mappe o editor di testo avanzati.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti sono importabili in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (più i subpath dedicati ai fogli di stile `*/styles.css` per `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Usare `@omnitron-dev/prism/core` per `PrismProvider` e i suoi hook principali, `@omnitron-dev/prism/ui` per le primitive leggere di MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store e `@omnitron-dev/prism/netron` per RPC e guardie di autenticazione. Il barrel principale rimane compatibile, ma le importazioni opt-in offrono al consumer un controllo più stretto sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — compositi a pagina intera costruiti dai componenti
- [Layout](./layouts.md) — componenti shell
- [Moduli](./forms.md) — `<Field>` + moduli guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — tutti i 55 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
