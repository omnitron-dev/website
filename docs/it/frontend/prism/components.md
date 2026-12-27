---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget in Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Codice sorgente** per ispezionare il codice TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare l'avanzamento | [Stato e feedback](#status--feedback) |
| Offrire un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare record | [Visualizzazione dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Moduli](#input--form) |
| Organizzare una pagina | [Utilità di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare un'area di lavoro per documenti | [Layout dei documenti](#doclayout) o [aree di lavoro di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per sezioni complete della schermata.
Controlla gli [import](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
prima di integrare un componente.

## Stato e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Questo esempio parte in uno stato valido. Seleziona **Mostra errore di validazione** per esaminare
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
| `onClose` | `() => void` | — | Mostra il pulsante di chiusura |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Personalizza (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura |

**`<FormAlert>`** è la superficie canonica per gli errori dei moduli
**inline** — toast e snackbar sono riservati agli eventi transitori
in background. Il valore predefinito è `severity="error"`; passa il messaggio come
**children** (non esiste alcuna prop `error`). Da abbinare a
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
applicazione ed esegui il rendering del relativo avviso sopra il router. Il reader appartiene
alla tua applicazione. In questo esempio il server pubblica `{ "version": "…" }`
su `/build.json` e l'HTML contiene un tag `<meta name="build">` corrispondente.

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

Il reader sopra confronta soltanto gli ID delle build. Per la manutenzione, utilizza un endpoint
di stato affidabile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ciascuno stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | È anche lo snapshot iniziale del server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Il campo opzionale `checkAt` in millisecondi epoch richiede un'altra lettura. Raggiungerlo non può avviare un blocco. |
| `holding` | Una modale con un `title` obbligatorio | Uno stato verificato o `updates.hold(data)` dopo un rifiuto autenticato per manutenzione. |
| `unconfirmed` | L'avviso bloccante resta aperto | Una lettura è fallita o la connettività è andata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione fornita da te | Una build diversa o un errore di preload Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'osservatore insieme al proprio componente.
Gli intervalli predefiniti sono normalmente di 60 secondi e di 5 secondi durante il blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura fallita da sola non può rimuovere un blocco. Mantieni il
modulo montato dietro la modale. Il tasto Escape e i clic sullo sfondo non possono
chiuderla. Il monitor non ricarica mai la scheda né riprova un'operazione dell'utente.
Vedi come [Console gestisce una rotta fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera utilizzata da Console e dalle aree di lavoro
di ricerca collaborative. L'apertura della finestra di dialogo non contrassegna mai automaticamente gli elementi come letti;
l'host fornisce `items: NotificationCenterItem[]` autorizzati e paginati,
`unreadCount`, lo stato del filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e
la callback opzionale `onMarkAllRead`.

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

Notifiche globali transitorie. Montate una sola volta da `<PrismProvider>`;
attivabili da qualsiasi punto:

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

| Prop | Tipo | Predefinito |
| ---- | ---- | ----------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` di MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` espone anche le scorciatoie `success` / `error` / `warning` /
`info` / `close`. Il numero massimo nello stack viene configurato a livello di
provider (`maxSnackbars`).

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
mentre viene risolta. Viene esportato anche un preset `<DeleteDialog>`.

Per revisioni operative estese in cui il titolo e i pulsanti decisionali devono restare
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

Ometti `onClose` quando una revisione non può essere chiusa in sicurezza; alla chiusura il focus
ritorna all'elemento attivatore tramite `useOverlayFocusReturn`.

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

Tooltip MUI standard integrato con il tema di Prism. Avvolgi un
singolo elemento figlio (non un frammento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="it" />

Barra di caricamento a schermo intero — l'utilizzo tipico è come fallback di Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passa `portal` per eseguire il rendering tramite un portal, oppure sovrascrivi
l'indicatore di avanzamento tramite `slots.progress` / `slotProps.progress`.
Sono esportati anche `SplashScreen` (schermata intera con branding) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato durante il caricamento dei dati.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` incapsula il componente Skeleton di MUI (`variant`: `text` /
`circular` / `rectangular`). Per segnaposto composti usa gli
export dedicati `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="it" />

Scheda intuitiva per stato vuoto. Usala in ogni elenco che può risultare vuoto.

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
illustrazioni predefinite con nome). `icon` viene renderizzato all'interno di un
contenitore circolare colorato; `illustration` viene renderizzato così com'è.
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

Intercetta gli errori sincroni di rendering. Non intercetta gli errori asincroni o dei gestori
di eventi — questi passano attraverso i gestori globali degli errori di window.
Ometti `fallback` per utilizzare la schermata di errore integrata (con i dettagli dello
stack in modalità di sviluppo).

Posiziona un boundary di rotta attorno all'outlet e mantieni gli editor persistenti
al di fuori di esso. Se un nuovo valore di `resetKeys` causa l'errore, il boundary
mostra il fallback una sola volta. Una successiva modifica delle chiavi reimposta un
fallback già visibile. Ciò impedisce di ritentare la rotta fallita durante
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
ISO), non per una durata: sopravvive a un rimontaggio e a una
scheda messa in background, situazioni in cui un timer basato sulla durata sbaglia.
`totalMs` è soltanto il denominatore per la frazione riempita — omettilo
e l'anello partirà pieno. Passa a `warningColor` al di sotto di
`warningThresholdMs` e a `expiredColor` superata la scadenza.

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
statistica. Una tile a cui vengono passati `title` e `total` renderizza un'intestazione con una
statistica vuota sottostante, motivo per cui la coppia errata non appare
rotta a prima vista.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot in alto a destra nell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel piè di pagina |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

`Card` estende il componente `Card` di MUI, quindi le prop di MUI (`onClick`, `elevation`,
`sx`, …) vengono inoltrate direttamente. Vengono esportati anche `CardSection` e `StatCard`.
Le card vengono solitamente disposte all'interno di un `<Grid>` — `<Card>`
non gestisce il layout autonomamente.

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
| `name` | `string` | — | Usato per iniziali e testo `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Indicatore di stato a pallino |
| `badge` | `ReactNode` | — | Badge nell'angolo (es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico** — lo stesso nome produce sempre
lo stesso colore e le stesse iniziali, così gli utenti risultano visivamente identificabili
anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il componente Badge di MUI (usa `badgeContent` / `variant="dot"`).
Per un overlay con conteggio, l'helper `<CountBadge>` (con `count` /
`max`) è più ergonomico; `<StatusDot>` renderizza un indicatore di stato
a pallino autonomo:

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

La tabella di basso livello. Per la maggior parte delle tabelle applicative, preferisci
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oppure
`<AdminDataTable>` (riesportato da `components/admin-filters`),
che aggiungono filtri, ordinamento, paginazione e azioni sulle righe.

`<Table>` è guidato dalla configurazione — passa `columns` + `data` (non è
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

A partire da Prism 0.4.13, imposta `rowHeader: true` sulla colonna che identifica ciascun record. Le relative celle diventano intestazioni di riga native, permettendo a uno screen reader di identificare il record mentre legge una misura in un'altra colonna.
Il componente supporta anche le prop `selectable`, `sortable`, `paginated`
e `loading` (vedi `TableProps`). Sia `Table` che `AdminDataTable` utilizzano un
`TableViewport` delimitato e focalizzabile da tastiera con una prop `scrollLabel` localizzabile.
La paginazione rimane all'esterno dell'area di scorrimento e si adatta alla larghezza del contenitore;
`maxHeight` limita le righe visualizzate. Le celle di intestazione sticky utilizzano una superficie opaca del tema.
Le righe con `onRowClick` accettano i tasti Invio e Spazio quando la riga stessa ha il focus;
gli eventi da tastiera provenienti da controlli annidati mantengono il loro comportamento originale.

Usa `TableColumn.minWidth` oppure la prop `sx` della tabella per mantenere leggibili le colonne.
`AdminDataTable` accetta `minWidth` per la tabella e `ColumnDef.minWidth` per
le singole colonne. Per una tabella MUI composta manualmente, riutilizza direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantieni la paginazione all'esterno di `TableViewport`. Fornisce esclusivamente l'area di scorrimento, non i dati
delle righe, l'ordinamento o una seconda implementazione della paginazione.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="it" />

Wrapper per ApexCharts con impostazioni predefinite coerenti con il tema.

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

`useChart` unisce le tue personalizzazioni alle impostazioni predefinite del tema Prism
(colori, griglie, tooltip, font). Passa sempre attraverso questo hook
anziché passare opzioni ApexCharts grezze — mantiene il theming
coerente.

L'entry point autonomo `components/chart` mantiene i grafici fuori dal barrel
principale dei componenti di un'applicazione. La libreria di plotting viene caricata in modo lazy. Le altezze numeriche riservano
lo spazio del grafico durante il caricamento; il wrapper può ridimensionarsi all'interno di workspace flex/grid.
I tooltip e le legende ereditano il tema attivo, inclusi eventuali prefissi personalizzati
delle variabili CSS. `prefers-reduced-motion` disabilita le animazioni anche se il chiamante le abilita.

Per serie temporali operative, usa linee spezzate dritte, unità esplicite ed etichette temporali locali/UTC.
`{ x, y: null }` rappresenta campioni mancanti; non sostituirli con zero né collegare
lunghi intervalli vuoti. Fornisci un nome accessibile (`role="img"`, `aria-label`) e un'alternativa
tabellare quando i valori esatti sono rilevanti. I controlli di selezione dovrebbero essere normali
pulsanti azionabili da tastiera esterni all'immagine. `ChartLegends` manda a capo le etichette lunghe.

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

Gestisci lo stato di apertura/indice con `useLightbox`, quindi applica con spread
`getLightboxProps()` su `<Lightbox>` (che accetta un array `slides`).
Non esiste alcuna prop `controller`:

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
contatore e pulsanti opzionali di download/condivisione.

### Selettore di punti sulla mappa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

Seleziona un punto sul layer GeoJSON locale, sposta la mappa oppure cancella la selezione. L'esempio viene eseguito con il map worker incluso nel pacchetto e i propri dati.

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

Aggiunge: contenitore con rapporto d'aspetto tramite `ratio` (nessuno spostamento del layout),
fallback in caso di errore (URL `fallbackSrc` oppure un ReactNode `fallback`),
caricamento lazy predefinito (disabilitabile con `disableLazy`) e un
`placeholder` opzionale durante il caricamento. (`ratio` è il nome della prop — non
`aspectRatio`.)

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

Ogni tag ha la forma `{ id, name, slug, postCount, … }`; la nuvola dimensiona
i tag in proporzione a `postCount`. `variant="list"` renderizza invece
una lista ordinata per rilevanza. `onTagClick` riceve l'oggetto tag completo.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Il percorso dei breadcrumb |
| `heading` | `string` | — | Intestazione della pagina sopra i breadcrumb |
| `activeLast` | `boolean` | `false` | Mantiene cliccabile l'ultimo breadcrumb |
| `backHref` | `string` | — | Mostra una freccia indietro prima dell'intestazione |
| `action` | `ReactNode` | — | Slot per azioni sul lato destro |
| `linkComponent` | `ElementType` | — | Componente `Link` del router per la navigazione client-side |

Passa `linkComponent` (ad es. `Link` di react-router) per mantenere
i link dei breadcrumb lato client. Assegna destinazioni reali agli elementi antenati e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. Questo sito include la correzione di Prism che mantiene entrambi i livelli leggibili nel tema attivo prima dell'idratazione.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione: passa `items` (un `MenuItemDef[]`) e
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
È inoltre esportata una variante `<ContextMenu>` per i menu contestuali (tasto destro).

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Menu a discesa multicolonna per siti con navigazione profonda. È
guidato dalla configurazione: passa un array `data` (non esiste un componente
figlio `<MegaMenuColumn>`). Usa `MegaMenu` (automatico) oppure le varianti
esplicite `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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
`<NavCardGrid>` dispone automaticamente le righe a capo in base a `minTileWidth` (non tramite un
numero fisso di `columns`):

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

Costruttore per la navigazione nella barra laterale. `<DashboardLayout>` lo utilizza
internamente; puoi usarlo anche in modo autonomo:

È guidato dalla prop `data` — un array di sezioni, ciascuna con un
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
sono le varianti esplicite di layout.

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

`delay` (predefinito 100ms) evita sfarfallii sulle transizioni rapide.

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

Orizzontale per impostazione predefinita; passa `orientation="vertical"` per uno stepper
laterale. `StepperActions` + `useStepper` gestiscono il collegamento per avanti/indietro/ripristino.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Puoi passare un array `tabs`
di `{ value, label, content }`, oppure comporre figli `<TabPanel>`
— `<Tabs>` costruisce la barra delle schede a partire da `value` / `label` di ciascun
pannello e renderizza quello attivo. `onChange`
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

L'hook `useTabs` gestisce al posto tuo lo stato del valore attivo quando ti
serve al di fuori del componente.

Le schede non controllate selezionano un elemento abilitato. Se tutti gli elementi sono disabilitati, non c'è alcun
pannello attivo. Per un'anteprima di sola lettura o una vista in attesa di idratazione, mantieni la
selezione nello stato controllato tramite `value` e `onChange`. Il contenuto selezionato rimane
leggibile mentre `disabled` impedisce l'input; la successiva riabilitazione delle schede preserva tale
selezione.

Per schede chiudibili singolarmente, imposta `closable: true` su ciascun elemento e fornisci
`onClose(value)`. L'icona di chiusura fa parte della scheda stessa e il tasto **Delete** richiede la
chiusura quando la scheda ha il focus. Il clic su chiusura non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui
figli `TabPanel`. La chiusura è una richiesta: chi chiama gestisce la conferma e la
rimozione, oltre alla selezione in modalità controllata. Dopo la rimozione, il focus si sposta sulla scheda disponibile
successiva, oppure su quella precedente quando si chiude l'ultima. Quando tutte le schede
vengono rimosse, chi chiama dovrebbe spostare il focus sul controllo di creazione o su un'altra azione logica
successiva. Le schede predefinite rimangono non chiudibili.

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

Avvolgi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni area monitorata
con `<ScrollSpySection id="…">` e leggi la sezione attualmente visibile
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

Traccia quale sezione è visibile tramite `activeId`. Utilizzato nelle pagine della
documentazione.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="it" />

Riporta la finestra in cima ogni volta che cambia la rotta —
passa il `pathname` corrente dal router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Questo reimposta lo scorrimento alla navigazione — non è un pulsante mobile
"torna su". Per quello, consulta l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stile cross-browser dello scorrimento nativo. Con un puntatore preciso, il cursore (thumb) è
trasparente quando inattivo e compare al passaggio del mouse sul contenitore o quando il focus da tastiera è al suo interno.
La visibilità non modifica le dimensioni dello scrollport. L'input touch e la modalità
forced-colors mantengono visibili e accessibili i controlli nativi.

`autoHide` è impostato a `true` per impostazione predefinita; imposta `autoHide={false}` per avere un cursore persistente.
`hideScrollbar` nasconde comunque esplicitamente la barra mantenendo lo scorrimento.
La baseline CSS condivisa conferisce lo stesso comportamento alle regioni con overflow annidate.

## Input e form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="it" />

`Field` è un **namespace** di input integrati con react-hook-form:
si utilizzano `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, ecc.,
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
| `rules` | `RegisterOptions` | Regole di validazione react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da `TextField` di MUI |

Quando avvolgi il form in [`<SchemaProvider>`](./forms.md), i messaggi
dello schema Zod confluiscono nei campi (con supporto i18n); `rules`
li sovrascrive per singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato/categoria (non un `<label>` HTML da form). Usa
`color` + `variant` per le pill di stato; `StatusLabel` e
`BooleanLabel` sono preset pronti all'uso:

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
paper del tema, anziché sul solo colore paper. Selezionano un tono con un
contrasto di almeno 4.5:1 per il testo piccolo, utilizzando la scala tonale estesa di Prism quando
necessario. Questo gestisce anche i preset con ruoli tonali invertiti in modalità scura. Le label
inverted utilizzano la propria superficie bianca per il confronto.

I colori restano legati alle variabili CSS del tema e al prefisso personalizzato. Le palette MUI
semplici prive di un tono adatto, o i colori di brand risolvibili solo dal
browser, ripiegano sul testo semantico. `sx` può sovrascrivere la presentazione;
quando si modifica la superficie o il colore del testo, verificare il contrasto risultante. Mantenere uno
stato testuale accanto al colore e usare dimensioni di testo leggibili all'interno di visualizzazioni
scalate.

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
l'utente smette di digitare (riceve la stringa grezza) — risparmiandoti di dover
collegare `useDebouncedValue` in ogni punto di utilizzo. È integrato un pulsante di
cancellazione. `aria-label` assegna un nome all'input indipendentemente dal placeholder;
`clearTooltip` assegna un nome al pulsante di cancellazione.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo guidata dall'hook
`useDateRangePicker` — applica tramite spread il valore restituito dall'hook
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
`translations` per localizzare la finestra di dialogo. È esportato anche
un `<DateRangeInput>` (il form inline a due campi).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per input che esprimono una durata (TTL, timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinito):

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

Menu a discesa dei paesi ISO 3166 con bandiere + ricerca. È
**privo di asset integrati** — il consumer fornisce la lista `options` (e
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

Valore e callback di modifica usano il codice ISO 3166-1 alpha-2 in minuscolo.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="it" />

Editor rich-text basato su TipTap e renderer in sola lettura. La
prop `toolbar` accetta un **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oppure una configurazione esplicita
`{ items: [...] }` — non un array semplice:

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

Le modifiche vengono consegnate in modo sincrono sulla transazione dell'editor; esegui il debounce della persistenza costosa o delle anteprime nell'host, non sulla bozza autorevole.

Il formato di archiviazione è il documento JSON di TipTap — portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text, più sicuro dell'HTML grezzo.
(L'export del renderer è `TipTapRenderer` — nota la T maiuscola.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="it" />

Usa l'entry point dedicato per visualizzare documenti TipTap salvati, Markdown o HTML. Importa il foglio di stile una sola volta nell'entry dell'applicazione se il contenuto include codice con evidenziazione della sintassi. Il renderer seleziona il formato in base al contenuto ricevuto.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passa un componente
`Link` integrato con il router per mantenere lato client i collegamenti interni).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="it" />

Command palette in stile `Cmd+K`. Gestisce autonomamente lo stato di apertura tramite
`triggerKey` (predefinito `'k'` + il tasto meta della piattaforma) — basta passare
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
shortcut?, onSelect }`. Esegue il fuzzy-matching per titolo + parole chiave; tasti
freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Barra degli strumenti per i filtri sopra le tabelle di amministrazione — tipi di filtro
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Lo stato è centralizzato: dichiara `filters` (un `FilterConfig[]`), mantieni un
singolo oggetto `values` e aggiorna tramite un'unica `onChange`:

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
integrata per salvare come vista.) I controlli vanno a capo entro la larghezza disponibile. Un filtro
`search` si espande per utilizzare lo spazio libero; i controlli select e range si restringono prima di
poter traboccare. Usa un solo campo di ricerca con debounce per toolbar.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli numerici memorizzano `<key>Min` e
`<key>Max`. L'aggiornamento di un intervallo di date emette entrambi gli estremi in un'unica `onChange`, preservando
gli altri valori dei filtri. Un intervallo parziale, incluso lo zero numerico, conta come attivo
e può essere reimpostato. `onReset` consente all'host di ripristinare i propri valori predefiniti.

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

Usa `width` per gli anchor a sinistra/destra e `height` per alto/basso
(non esiste una prop `size` preimpostata). Varianti tramite la prop `variant`:
- `temporary` (predefinita) — si sovrappone, si chiude facendo clic sul backdrop
- `persistent` — spinge il contenuto
- `permanent` — sempre visibile

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Un wrapper di contenuto a stack verticale (`gap` coerente tra le sezioni,
`fill` opzionale). Non renderizza **alcuna** intestazione con titolo/breadcrumb —
componi `<Breadcrumbs>` + un'intestazione sopra di esso, oppure usa un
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
Passa l'ID della pagina corrente come `activeId`. Per un capitolo che raggruppa solo argomenti,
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

#### Ripristinare la pagina corrente prima dell'attivazione {#sidebar-position}

Con un layout Lumen statico, `DocSidebar` registra automaticamente l'inizializzatore per
la pagina corrente. Un indice personalizzato può utilizzare lo stesso comportamento.
Posiziona la sua root **all'interno** di un elemento `nav` o `aside` scorrevole. Usa un titolo
stabile e un primo ID elemento sia sul server sia sul client.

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
i target di frammento all'interno della sidebar e lo scorrimento manuale del lettore. L'hook
server restituisce un oggetto vuoto in assenza di un renderer di raccolta o quando è
disabilitato. Con gli script disabilitati il collegamento corrente rimane contrassegnato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non esiste
un figlio `<Accordion.Item>`). Apertura singola per impostazione predefinita; passa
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
È esportato anche un wrapper di comodità `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con un
bordo animato a gradiente — e `MotionLazy`, un provider che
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

Inserisce un SVG inline e applica un colore tramite maschera CSS (usa
`currentColor` per impostazione predefinita — passa qualsiasi colore CSS, ad esempio un token
del tema tramite `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Ti permette di colorare le icone senza esportare copie per ciascun colore.

### Drawer delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Drawer delle impostazioni in-app (modalità del tema, layout, preset di colori).
Avvolgi l'app in `<SettingsProvider>`, monta `<SettingsDrawer>`
una volta e aprilo tramite l'hook `useSettingsDrawer` — non esiste un singolo
componente `<Settings>` con prop `open`/`onClose`:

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

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed di modifiche (non esiste un singolo componente `<Changelog>` —
componi una `<ChangelogTimeline>` di figli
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
  `useReturnFocus` alla chiusura.
- **Navigazione da tastiera** — supporto completo per menu, schede,
  stepper, command palette, lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — `<VisuallyHidden>` per pulsanti con sole
  icone e indicatori di stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti / input / select ereditano le basi di accessibilità di
MUI v9, conformi a WCAG 2.1 AA in modo nativo.

## Ref (React 19) {#refs-react-19}

Ogni componente Prism espone il proprio elemento DOM sottostante tramite
la prop standard `ref`. React 19 instrada `ref` direttamente attraverso le prop —
non c'è **nessun wrapper `forwardRef`** da attraversare,
e neppure i punti di chiamata del consumer necessitano di `React.forwardRef`.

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

I componenti che espongono un handle imperativo allegano il tipo
dell'handle tramite un campo `ref?: Ref<HandleType>` nella propria interfaccia di prop —
ergonomia identica nel punto di chiamata, senza cerimonie `useImperativeHandle`
lato consumer.

## Slot props di MUI v9 {#mui-v9-slot-props}

Per i componenti dotati di slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
continuano a funzionare per retrocompatibilità ma emettono un avviso di
deprecazione in modalità sviluppo di MUI v9 — migra a `slotProps={{ input: { … } }}`
ecc. man mano che intervieni su ciascun consumer.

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

Questi componenti sono esportati da `@omnitron-dev/prism/components` e non avevano
una voce dedicata qui. Sono elencati con le loro firme reali anziché con esempi
inventati — ciò che mancava era documentarne l'esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista con windowing basata su `@tanstack/react-virtual`. Misura le righe man mano che vengono montate, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. `getKey` deve essere stabile — è ciò che sopravvive a un riordinamento. Imposta `maxHeight` quando il genitore non ha un'altezza vincolata, ad es. all'interno di un Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ciascun figlio diretto in una cella della griglia |
| `ContentRoot` | `div` stilizzato | Il contenitore tipografico in cui il renderer dei contenuti effettua il rendering |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione dei documenti](#doclayout) con una barra laterale compatta opzionale |

### Contenuto {#content}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown utilizzato dalle pagine di contenuto |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set, senza caricare il dataset del selettore |
| `FlagIcon` | `{ code, … }` | Bandiera nazionale, come utilizzata da `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che mostra un'icona di fallback quando il caricamento della sorgente fallisce |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso inserito nel flusso anziché ai margini della pagina. Per gli errori dei moduli consulta le linee guida in [Form](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza il provider — per una superficie priva di un `<PrismProvider>` sopra di essa |
| `CustomPopover` | `{ … }` | Il popover per cui è stato progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con un contatore per gli elementi in eccesso |

### Grafici {#charts}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Righe di legenda, utilizzabili separatamente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton a forma di grafico |

### Componenti interni della navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti da cui sono
composti — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate affinché un progetto possa costruire una struttura di navigazione non
coperta dai quattro preset. Ricorri ad essi solo in quel caso; i preset integrano
già il comportamento di accessibilità.

### Altrove {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una propria
pagina dedicata: [Mappe](./maps.md). Gli input `Field.*` si trovano in [Form](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge una pipeline Markdown con preservazione del sorgente → documento tipizzato → React. Importa `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore di intestazione Unicode stabili, admonition, schede, KaTeX e diagrammi Mermaid in modalità strict. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura delle intestazioni e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usa `$...$` / `$$...$$` per la matematica, un blocco fence `mermaid` per i diagrammi e un blocco fence `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati usano la sintassi delle direttive. I widget personalizzati sono normali componenti React gestiti dall'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti né concedere accessi. I registri appartengono a ciascun documento, non allo stato globale del processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti rimangono supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati rimangono inerti con relativa diagnostica del sorgente. I motori di diagrammi non supportati mantengono il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con `trust` disabilitato e con limiti di espansione e dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG generato viene sanitizzato e visualizzato come immagine SVG isolata, preservando gli stili di layout senza inserire nella pagina CSS controllati dal documento. Gli elementi attivi e i link vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema sono serializzati. I diagrammi vengono centrati fino alla loro larghezza naturale e ridotti al 75% su schermi stretti prima di scorrere orizzontalmente; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passa `sourceProfile="docusaurus"` quando esegui il rendering di contenuti che usano ancore di intestazione esplicite `{#id}` e link a frammenti con namespace. Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` supporta `embeddedMedia="text"` per visualizzare le descrizioni delle immagini mantenendo cliccabili i link ordinari. I limiti su sorgente, AST, blocchi e archi delimitano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget gestiti dall'host devono rispettare autonomamente le policy di accessibilità, risorse, rete e permessi dell'host. Questo renderer fornisce la presentazione, non la verifica delle prove né la semantica delle prove specifica del dominio. L'host detiene l'identità immutabile della revisione, la verifica del digest, l'autorizzazione e la pubblicazione. I blocchi sconosciuti o non riusciti preservano il sorgente invece di mascherarsi da verifica riuscita.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi basato su Tiptap/ProseMirror che utilizza lo stesso
contratto Markdown, matematico, per diagrammi e widget di `ResearchDocument`.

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
pressione di tasto. Sostituisci la `key` React quando carichi un'altra edizione o
riconcili esplicitamente un conflitto. `onChange` riceve un `ResearchSnapshot`
sincrono e immutabile (`format`, `blocks`, `getSource()`); un'operazione di
salvataggio non attende un aggiornamento con debounce. Persisti il Markdown
restituito, non il JSON interno di ProseMirror. L'host gestisce le revisioni,
l'autorizzazione, le richieste di salvataggio, i conflitti e la collaborazione.

| Prop | Scopo |
| ---- | ----- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene mantenuto per i blocchi non modificati. |
| `onChange` | Snapshot della transazione; conserva l'ultimo snapshot in un ref per evitare di rieseguire il rendering dell'intera applicazione. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, delimitato dal limite globale del parser di ricerca. |
| `labels`, `previewLabels` | Controlli dell'editor ed etichette condivise dell'anteprima scientifica. |
| `widgets` | Registro esplicito e con scope `ResearchWidgets`. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra una barra laterale contestuale dei blocchi (predefinito `true`). I comandi da tastiera restano disponibili anche quando è nascosta. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digita `/` in un paragrafo vuoto per aprire la tavolozza di inserimento. Intestazioni,
elenchi, elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una
struttura modificabile. Equazioni a blocco, diagrammi, widget registrati e sintassi non
supportata preservano il sorgente come blocchi atomici con un'anteprima scientifica e una
finestra di dialogo per il sorgente. Il gutter contestuale offre l'inserimento e un menu
di blocco sul blocco evidenziato o selezionato. Trascina la maniglia per riordinare; usa
il menu sui dispositivi touch. Ctrl/Command + Alt + Su/Giù sposta il blocco corrente
senza puntatore. Tutti e tre i percorsi condividono transazioni ProseMirror basate
sull'identità, rifiutano identità obsolete e preservano il cursore all'interno del
paragrafo spostato. Ogni singola operazione su un blocco costituisce un passo di
annullamento indipendente, separato dalla digitazione adiacente. Le etichette
`blockMenu` e `dragBlock` sono localizzabili. Viene montato un solo gutter per il
documento; il contenuto scientifico non viene copiato in un secondo albero DOM
modificabile. Le modifiche all'intero documento e al sorgente del blocco sono operazioni
esplicite. Il passaggio a `readOnly` chiude le finestre di dialogo di modifica aperte e
blocca i comandi di transazione. Le estensioni di tabella non supportate e le operazioni
oltre il budget vengono rifiutate, non appiattite o troncate silenziosamente.

I blocchi non modificati preservano i caratteri di fine riga e la sintassi originali.
I blocchi supportati modificati vengono serializzati con l'escaping Markdown. Questa
**non** è una garanzia di conservazione esatta byte per byte dopo ogni modifica: il
trasferimento HTML tramite appunti può canonicalizzare il Markdown ordinario. Gli atomi
delle formule, il sorgente scientifico opaco e la formattazione supportata vengono
mantenuti. I link in stile riferimento, le tabelle allineate e i costrutti sconosciuti
rimangono blocchi sorgente anziché essere approssimati in modo distruttivo. Gli ID dei
blocchi di sessione non sono ID stabili di pubblicazione o citazione; mantieni
l'identità immutabile dell'edizione e i localizzatori di sorgente nel modello
dell'applicazione.

Le anteprime scientifiche vengono attivate in prossimità del viewport. React non riesegue
il rendering del documento padre a ogni transazione; la serializzazione dei blocchi non
modificati viene memorizzata nella cache per nodo ProseMirror immutabile. La
serializzazione e la validazione strutturale hanno comunque costi proporzionali al
documento e le node view React hanno un costo. Misura la latenza di input del browser
separatamente dal parsing o dalla serializzazione; non viene fornita alcuna garanzia di
modifica a tempo costante né di supporto a documenti di dimensioni arbitrarie.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello dei dati è indipendente dalle coordinate dei nodi di React Flow. Una relazione è un nodo di prima classe con occorrenze di input e output ordinate e denominate; non viene appiattita in archi a coppie non correlati.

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

Il componente non certifica la relazione. L'host determina se rappresenta una citazione, un'ipotesi, una derivazione o un'altra relazione. I partecipanti ripetuti in ruoli diversi vengono preservati e i cicli sono consentiti. La validazione dell'input rifiuta identità duplicate e riferimenti pendenti. Gli ID di entità e relazione hanno namespace indipendenti.

| Prop | Scopo |
| ---- | ------- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi entità + relazione visibili; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di entità o relazione, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non è una mutazione semantica del grafo. |
| `renderDetails` | Inspector dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinita 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio del canvas tra le etichette dei ruoli misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima dell'andata a capo, in unità del canvas; predefinito 240. |
| `className`, `sx` | Stile e integrazione con il tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre uno spazio di lavoro accessibile a schermo intero il cui dialog assume il proprio nome accessibile dal titolo visibile del grafo (`aria-labelledby`), mantenendo selezione e layout; Escape o Comprimi chiudono il dialog e ripristinano il focus da tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). I controlli dell'indice accessibili da tastiera e una vista a elenco offrono alternative alla navigazione spaziale. Un intorno limitato ammette una relazione solo insieme a tutti i suoi estremi. L'interfaccia segnala esplicitamente le relazioni omesse. Un grafo di grandi dimensioni inizia con un indice da cui l'utente sceglie un intorno; un arco assente in quella vista non significa una relazione assente. Passare solo dati autorizzati: questo budget di presentazione non è controllo degli accessi, limite di archiviazione o sostituto della paginazione lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento causale. Utilizzare `entityNodeId` e `relationNodeId` quando si forniscono le coordinate.

Le etichette dei ruoli condividono un unico livello di posizionamento misurato. Ogni occorrenza ordinata mantiene il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il riquadro dell'etichetta renderizzata, manda a capo i ruoli lunghi e posiziona i riquadri lontano da altre etichette e nodi. Le etichette spostate hanno una linea guida tratteggiata verso il punto medio del proprio percorso. Il posizionamento è deterministico per la geometria misurata; non garantisce un layout globalmente minimale né codifica una priorità semantica attraverso la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei nodi. Pan e zoom trasformano la stessa geometria del mondo. Il controllo di adattamento alla vista include le etichette al di fuori dei limiti dei nodi; le modifiche successive preservano il viewport dell'utente. Tutti gli archi ammessi rimangono montati in modo che il culling del viewport non possa scartare silenziosamente i ruoli o modificarne il posizionamento. `visibleBudget` continua a limitare la proiezione di incidenza ammessa. Selezionare una linea per ispezionare la relativa relazione e l'elenco completo e ordinato delle porte; l'indice ricercabile rimane un'alternativa da tastiera. Utilizzare `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph` per gestire la navigazione annidata degli intorni (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte del motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando un secondo modello di documento incompatibile. BlockNote offre un'esperienza a blocchi pronta all'uso su ProseMirror; Lexical fornisce un altro stato dell'editor e un diverso sistema di plugin; Slate/Plate, Milkdown, Editor.js e Quill offrono contratti di integrazione differenti. Nessuno è automaticamente più veloce per questo carico di lavoro. Il percorso scelto mantiene sotto un unico contratto il design MUI di proprietà dell'host di Prism, la preservazione del Markdown e il rendering scientifico. Le [linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance) di Tiptap hanno orientato le sottoscrizioni alle transazioni e il rendering React isolato.

React Flow viene utilizzato per diagrammi di relazioni interattivi e ispezionabili. Le sue [linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance) orientano componenti di nodo stabili, proiezioni memoizzate e viste limitate. Renderer Canvas o WebGL come Cytoscape o Sigma restano possibili scelte a livello di host per viste aggregate complessive dopo aver misurato la scala effettiva. Il componente attuale non è un canvas illimitato da milioni di nodi né un motore di ragionamento semantico. Entrambi i componenti supportano etichette, dati, policy e registri di estensioni di proprietà dell'applicazione; nessuno dei due richiede uno specifico backend di dominio.

L'editor di ricerca di Prism è un'interfaccia implementata in modo indipendente sul core open source Tiptap/ProseMirror. Non include il template a pagamento Tiptap Notion. Lo stile di interazione a blocchi non è un formato di archiviazione né un modello di dimostrazione. Collaborazione in tempo reale, identità durevoli dei blocchi, bozze offline, comandi semantici specifici di dominio e verifica delle dimostrazioni richiedono protocolli espliciti dell'host e non sono impliciti nei controlli dei blocchi. La suite di accettazione su browser copre trascinamento reale, spostamento da tastiera, layout scuri stretti, accessibilità e snapshot esatti del sorgente serializzato. Un campione separato di digitazione da 2000 blocchi registra i tempi da beforeinput ad animation-frame; si tratta di misurazioni diagnostiche locali, non di INP sul campo né di un'affermazione di essere l'editor più veloce.

## Importazioni opt-in dei componenti {#opt-in-component-imports}

Console importa i propri componenti attraverso entry point di pacchetto dedicati. Ogni entry include sia JavaScript sia le dichiarazioni nella build pubblicata, in modo che le applicazioni possano utilizzare navigazione, feedback e tabelle dati senza caricare mappe o editor di testo formattato.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti sono importabili in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Utilizzare `@omnitron-dev/prism/core` per `PrismProvider` e i suoi hook principali, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store e `@omnitron-dev/prism/auth` per le guardie. Mappe ed editor mantengono i propri sottopercorsi espliciti esistenti e possono essere caricati solo sulle route che li richiedono. Il barrel root rimane compatibile, ma le importazioni opt-in offrono al consumer un controllo più stretto sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — composizioni a pagina intera costruite a partire dai componenti
- [Layout](./layouts.md) — componenti shell
- [Moduli](./forms.md) — `<Field>` + moduli guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — oltre 25 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
