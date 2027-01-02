---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget di Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Source code** per ispezionare il codice TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare l'avanzamento | [Stato e feedback](#status--feedback) |
| Offrire un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare i record | [Visualizzazione dei dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Moduli](#input--form) |
| Organizzare una pagina | [Utilità di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare un'area di lavoro documentale | [Layout documento](#doclayout) o [aree di lavoro di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per intere sezioni della schermata.
Verifica gli [import](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
prima di integrare un componente.

## Stato e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Questo esempio parte da uno stato valido. Seleziona **Show validation error** per ispezionare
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
| `onClose` | `() => void` | — | Callback di chiusura (mostra il pulsante di chiusura solo quando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Sostituzione (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura (necessario affinché `onClose` renderizzi un pulsante) |

**`<FormAlert>`** è la superficie canonica per gli errori dei moduli **inline**
— toast/snackbar sono riservati agli eventi transitori in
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

Mantieni montato l'editor quando arriva una nuova build. Crea un monitor per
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

Il reader sopra confronta solo gli ID delle build. Per la manutenzione, usa un
endpoint di stato affidabile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ogni stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | È anche lo snapshot iniziale del server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Un `checkAt` opzionale in millisecondi epoch richiede un'altra lettura. Il suo raggiungimento non può avviare un blocco. |
| `holding` | Una modale con `title` obbligatorio | Uno stato verificato oppure `updates.hold(data)` dopo un rifiuto per manutenzione autenticato. |
| `unconfirmed` | L'avviso bloccante rimane aperto | Una lettura non è riuscita o la connettività è andata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione che fornisci | Una build diversa o un errore di preload di Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'observer insieme al proprio componente.
Gli intervalli predefiniti sono 60 secondi normalmente e 5 secondi durante il blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura fallita da sola non può rimuovere un blocco. Mantieni il
modulo montato dietro la modale. Il tasto Escape e i clic sullo sfondo non possono
chiuderla. Il monitor non ricarica mai la scheda né ritenta un'operazione dell'utente.
Per inizializzare il monitor in un modulo di bootstrap iniziale o in codice indipendente dal server
senza importare React o MUI, importa `createUpdateMonitor` (e i suoi tipi
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
da `@omnitron-dev/prism/update-monitor`: esporta esattamente la stessa factory
di `@omnitron-dev/prism/components/alert`, mantenendo `useUpdateMonitor` e
`UpdateNotice` nell'entry UI.
Vedi come [Console gestisce una route fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera usata da Console e dalle aree di lavoro
di ricerca collaborative. L'apertura della finestra non contrassegna mai automaticamente gli elementi come letti;
l'host fornisce gli elementi paginati e autorizzati `items: NotificationCenterItem[]`,
`unreadCount`, lo stato del filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e
il callback opzionale `onMarkAllRead`.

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

Notifiche globali transitorie. `<PrismProvider>` **non** monta automaticamente un
host snackbar — avvolgi la tua app con `<SnackbarProvider>` (da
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
    <SnackbarProvider defaultDuration={4_000}>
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
`info` / `close`. Configura `defaultDuration`, `defaultPosition`
e `sx` su `<SnackbarProvider>` (`maxSnackbars` è dichiarato nel tipo delle props
per compatibilità ma viene ignorato a runtime: viene renderizzato al massimo uno snackbar alla
volta e ogni `show()` sostituisce quello corrente).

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

`onConfirm` può essere asincrono — passa `loading` per mostrare uno spinner
mentre si risolve. Internamente `<ConfirmDialog>` protegge sia `onConfirm` sia
`onClose` con un ref sincrono `acting`, in modo che i doppi clic rapidi o i callback
rientranti vengano ignorati prima che React applichi lo stato disabilitato, mantenendo bloccate
le azioni asincrone mentre `loading` è attivo. Viene inoltre esportato un preset `<DeleteDialog>`. Passa
`mobileSheet` (predefinito `false`) su `<ConfirmDialog>` o `<DeleteDialog>` — oppure
applica l'helper `mobileDialogSheetSx` esportato da
`@omnitron-dev/prism/components/confirm-dialog` su un `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`
MUI personalizzato — per renderizzare un bottom sheet
sotto `sm` (fino a `90dvh`, compatibile con safe-area e `env(keyboard-inset-height)`,
contenuto scorrevole e azioni con a capo automatico) lasciando invariati desktop, `fullScreen`
e `scroll="body"`.

Per le revisioni operative lunghe in cui il titolo e i pulsanti decisionali devono rimanere
visibili durante lo scorrimento delle evidenze, `@omnitron-dev/prism/components/confirm-dialog`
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

Ometti `onClose` quando una revisione non può essere chiusa in sicurezza; il focus ritorna
al trigger dopo la chiusura tramite `useOverlayFocusReturn`.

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

Barra di caricamento a tutto schermo — l'uso tipico è come fallback di Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passa `portal` per renderizzare tramite un portal, oppure sovrascrivi l'indicatore
di avanzamento tramite `slots.progress` / `slotProps.progress`.
Sono inoltre esportati `SplashScreen` (a schermo intero con branding) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato durante il caricamento dei dati.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` avvolge lo Skeleton di MUI (`variant`: `text` /
`circular` / `rectangular`). Per i segnaposto compositi usa gli
export dedicati `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="it" />

Scheda amichevole per stato vuoto. Usala in ogni elenco che può risultare vuoto.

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

Sia `illustration` sia `icon` accettano un `ReactNode` (non ci sono
illustrazioni predefinite con nome). `icon` viene renderizzata dentro un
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

Intercetta gli errori sincroni di rendering. Non intercetta gli errori asincroni o dei gestori di
eventi — quelli passano attraverso i gestori globali degli errori di window.
Ometti `fallback` per usare la schermata di errore predefinita (con dettagli dello
stack in modalità sviluppo).

Posiziona un boundary di route attorno all'outlet e mantieni gli editor persistenti
all'esterno. Se un nuovo valore di `resetKeys` provoca l'errore, il boundary
mostra il fallback una volta. Una successiva modifica alle chiavi ripristina un
fallback già visibile. Questo impedisce di ritentare la route fallita durante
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
ISO), non per una durata: sopravvive a un remount e a una
scheda in background, due situazioni in cui un timer basato sulla durata sbaglia.
`totalMs` è solo il denominatore per la frazione riempita — omettilo
e l'anello parte pieno. Passa a `warningColor` sotto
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
statistica. Un riquadro a cui vengono passati `title` e `total` renderizza un'intestazione con una
statistica vuota sotto, motivo per cui la coppia errata non appare
rotta a prima vista. Sui contenitori stretti, `StatCard` utilizza una
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando viene fornita `icon`): la colonna del testo va a capo in modo pulito (`minWidth: 0`,
`overflowWrap: 'anywhere'`), gli skeleton di caricamento si limitano a `maxWidth: '100%'` e
il wrapper decorativo `icon` (`aria-hidden="true"`) si nasconde automaticamente sotto
`10rem`.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot in alto a destra nell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel footer |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

Card estende `Card` di MUI, quindi le prop MUI (`onClick`, `elevation`,
`sx`, …) vengono passate direttamente. Vengono esportati anche `CardSection` e `StatCard`.
Le card sono solitamente disposte in un `<Grid>` — `<Card>`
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
| `src` | `string` | — | URL dell'immagine; ripiega sulle iniziali |
| `name` | `string` | — | Usato per iniziali e testo alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Pallino indicatore di stato |
| `badge` | `ReactNode` | — | Badge d'angolo (es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico** — lo stesso nome produce sempre
lo stesso colore e le stesse iniziali, così gli utenti sono visivamente identificabili
anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il Badge di MUI (usa `badgeContent` / `variant="dot"`).
Per un overlay con conteggio, l'helper `<CountBadge>` (con `count` /
`max`) è più ergonomico; `<StatusDot>` renderizza un pallino di stato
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

`max` limita il valore visualizzato aggiungendo un suffisso `+` (`99+`);
`variant="dot"` mostra un pallino colorato senza numero.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="it" />

La tabella a basso livello. Per la maggior parte delle tabelle applicative, preferisci
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (riesportato da `components/admin-filters`)
che aggiungono filtraggio, ordinamento, paginazione e azioni per riga.

`<Table>` è guidata dalla configurazione — passa `columns` + `data` (non è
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

Da Prism 0.4.13, imposta `rowHeader: true` sulla colonna che identifica ciascun record. Le sue celle diventano intestazioni di riga native, in modo che uno screen reader possa identificare il record mentre legge una misura in un'altra colonna.
Il componente supporta anche le prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — che renderizza un
`<tbody>` etichettato per ciascun gruppo nella pagina corrente con righe `data-group-header`
non selezionabili saltate dalla navigazione con i tasti freccia di `TableViewport` ed escluse dai
conteggi della paginazione preservando gli indici di pagina originali nelle callback di riga)
e `loading` (vedi `TableProps`). Sia `Table` che `AdminDataTable` usano un
`TableViewport` delimitato e focalizzabile da tastiera con una `scrollLabel` localizzabile.
La paginazione rimane all'esterno dell'area di scorrimento e si adatta alla larghezza del contenitore
(nascondendo il selettore delle righe per pagina quando `onRowsPerPageChange` è omesso,
deduplicando la dimensione attiva della pagina e reimpostando il roving focus del menu di paginazione
alla riapertura);
`maxHeight` limita le righe. Le celle d'intestazione sticky utilizzano una superficie opaca del tema.
Le righe con `onRowClick` accettano Invio e Spazio quando la riga stessa ha il focus;
gli eventi da tastiera dei controlli annidati mantengono il loro comportamento originale.

Usa `TableColumn.minWidth` o la prop `sx` della tabella per avere colonne leggibili.
`AdminDataTable` accetta `minWidth` per la tabella e `ColumnDef.minWidth` per
le singole colonne. Per una tabella MUI composta, riutilizza direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantieni la paginazione all'esterno di `TableViewport`. Fornisce l'area di scorrimento, non i dati delle righe,
l'ordinamento o una seconda implementazione della paginazione.

Per confronti numerici su scala condivisa in cui gli utenti di screen reader e i lettori
vedenti necessitano di valori esatti insieme ai marcatori visivi, `@omnitron-dev/prism/components/table`
(riesportato anche da `@omnitron-dev/prism/components` e dalla radice) esporta
`ComparisonScale` (con `ComparisonScaleProps` e `ComparisonScaleRow`):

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

`ComparisonScale` renderizza un `<table>` nativo con intestazioni di riga, una traccia
dot-plot SVG decorativa (`aria-hidden="true"`) e valori `<bdi>`. Ogni riga utilizza
una di quattro forme distinte di marcatore (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` viene renderizzato all'inizio dell'intervallo, `null` renderizza `missingLabel` (predefinito
`'—'`) senza marcatore, mentre limiti non validi, ID duplicati, forme non supportate o
valori fuori intervallo lanciano `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (riesportato
anche da `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` e `@omnitron-dev/prism`) fornisce una
tabella amministrativa paginata lato server, ordinabile e selezionabile costruita su
`TableViewport` con separazione esplicita dello stato di lettura, così righe obsolete e totali
prematuri non trapelano mai attraverso cambi di query o di autorizzazione.

| Stato | Prop | Comportamento renderizzato |
| --- | --- | --- |
| Prima lettura o cambio di ambito | `loading={true}` (ha la precedenza su `refreshing`) | Imposta `aria-busy="true"` sulla tabella, renderizza un'etichetta `role="status"` (`loadingLabel`, predefinito `'Loading data…'`) fuori dalla tabella occupata, mostra righe skeleton `aria-hidden` e nasconde le righe precedenti, `loadError`, `renderExpanded`, `bulkActions` e `TablePagination` (sopprimendo totali prematuri `0–0 of 0`). |
| Aggiornamento della stessa pagina autorizzata | `refreshing={true}` con `data` confermati (`loading={false}`) | Imposta `aria-busy="true"`, annuncia `refreshingLabel` (predefinito `'Refreshing data…'`) fuori dalla tabella, mantiene visibili in sola lettura le righe e l'intervallo correnti, disabilita ordinamento, selezione, navigazione da tastiera di `TableViewport` e paginazione, nasconde `bulkActions` e `loadError` parziale, imposta `inert` su `<tbody>`, parcheggia il focus da tastiera da una riga dotata di chiave (`rowKey` o `row.id != null` / `data-keyed`, mantenendo le righe interattive con `tabIndex={-1}`) su `TableViewport` (`[role="region"]`) e ripristina il focus su quell'esatto nodo DOM dopo un aggiornamento pulito (annullando il ripristino in caso di cambi di paginazione/ordinamento, interazione dell'utente o riga mancante), e blocca puntatore, clic, modifica, invio e attivazione da tastiera provenienti da **portali React** all'interno delle celle o delle righe espanse (lasciando attivi `Tab` ed `Escape` per spostamento del focus e chiusura). |
| Aggiornamento senza righe utilizzabili | `refreshing={true}` con `data={[]}` | Renderizza solo lo stato `refreshingLabel` e gli skeleton `aria-hidden`; nasconde `emptyMessage`, `loadError`, paginazione e `Previous page`. |
| Query vuota confermata | `data={[]}`, `total={0}`, `!loading && !refreshing`, nessun `loadError` | Renderizza `<EmptyIcon />` ed `emptyMessage` (`role="status"`), senza intervallo di paginazione e con intestazioni di ordinamento semplici non interattive. |
| Pagina successiva vuota | `data={[]}`, `total > 0`, `!loading && !refreshing`, nessun `loadError` | Annuncia `paginationLabels.emptyPage` (predefinito `'No rows on this page'`) e renderizza un pulsante focalizzabile `Previous page` (`paginationLabels.previousPage`) quando `page > 0` senza un intervallo fuorviante. |
| Lettura fallita | `loadError` non vuoto, `!loading && !refreshing` | Con `data={[]}`: visualizza `loadErrorLabels.empty` (`'Could not load this data'`) + dettaglio dell'errore, sopprime `emptyMessage` e paginazione, e mantiene abilitato `Previous page` quando `page > 0`. Con `data.length > 0`: renderizza un banner di avviso (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) sopra le righe esistenti. |

`AdminDataTable` non mantiene alcuna cache interna delle pagine precedenti. Il suo controllo di
paginazione nasconde il selettore della dimensione pagina quando `onPageSizeChange` è omesso,
deduplica il valore attivo di `pageSize` e reimposta il focus del menu alla riapertura. Abilita
`refreshing` **solo** quando utente autenticato, permessi, workspace,
filtri, ordinamento e pagina sono invariati. Ogni volta che uno di questi cambia, azzera
i precedenti `data`, `total`, `selectedKeys`, menu di riga aperti e `loadError`, imposta
`loading={true}` e scarta le risposte tardive provenienti da richieste superate.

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="it" />

Wrapper di ApexCharts con valori predefiniti consapevoli del tema.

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

`useChart` unisce le tue sostituzioni nei valori predefiniti a tema Prism
(colori, linee della griglia, tooltip, font). Passa sempre attraverso di esso
invece di fornire opzioni ApexCharts grezze — mantiene coerente
il theming.

L'entry point autonomo `components/chart` mantiene i grafici fuori dal barrel principale
dei componenti di un'applicazione. La libreria di plotting viene caricata in modo lazy. Le altezze numeriche riservano
lo spazio del grafico durante il caricamento; il wrapper può restringersi all'interno di workspace flex/grid.
Tooltip e legende ereditano il tema attivo, inclusi i prefissi personalizzati delle variabili CSS.
`prefers-reduced-motion` disabilita le animazioni anche se il chiamante le abilita.

Per serie temporali operative, usa linee rette, unità esplicite ed etichette temporali
locali/UTC. `ChartSeries` accetta `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` e
`Array<{ x: string | number; y: [number, number] | null }>` (per gli intervalli `rangeBar` e
`rangeArea`, mentre `number[]` di primo livello rimane numerico per i grafici pie/donut).
Usa `null` (`y: null`) per i campioni mancanti; non sostituire con zero né collegare
lunghi vuoti. Fornisci un nome accessibile (`role="img"`, `aria-label`) e un'alternativa
tabellare quando i valori esatti sono importanti. I controlli di selezione dovrebbero essere normali
pulsanti azionabili da tastiera al di fuori dell'immagine. `ChartLegends` manda a capo le etichette lunghe.

Valori `type` supportati: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Non esiste il tipo `column` — usa `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="it" />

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
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" hydrate="visible" locale="it" />

Gestisci lo stato di apertura/indice con `useLightbox`, poi applica con spread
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

### Selettore di punti su mappa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

Scegli un punto sul livello GeoJSON locale, sposta la mappa o cancella la selezione. L'esempio viene eseguito con il map worker incluso nel pacchetto e i relativi dati.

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

Aggiunge: contenitore con proporzioni fisse tramite `ratio` (nessun layout shift),
fallback in caso di errore (URL `fallbackSrc` o un `ReactNode` `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderizzato anche quando
viene mostrato `fallback` o quando `src`/`srcSet` sono vuoti),
caricamento lazy per impostazione predefinita (disabilitabile con `disableLazy`) e un
`placeholder` opzionale durante il caricamento. (`ratio` è il nome della prop — non
`aspectRatio`.) Gli aggiornamenti della sorgente (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) fanno avanzare una generazione di rendering interna che rimonta in modo sincrono
l'elemento `<img>` sottostante e ignora i callback `onLoad`/`onError` obsoleti
provenienti da richieste superate, evitando sfarfallii di pixel obsoleti durante transizioni rapide `A → B → A`.

Per le superfici interattive di caricamento o modifica di avatar o banner, importa `<ImageAction>`
(insieme a `Image` e `ImageWithDefault`) da
`@omnitron-dev/prism/components/image`:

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

`ImageAction` racchiude `<Image>` in un unico `ButtonBase` accessibile con un'icona
`CameraIcon` centrata (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); mantieni qualsiasi azione di rimozione come
pulsante fratello anziché annidare elementi interattivi al suo interno.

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

Ogni tag ha la forma `{ id, name, slug, postCount, … }`; la cloud dimensiona i
tag in modo proporzionale a `postCount`. `variant="list"` renderizza invece un
elenco ordinato. `onTagClick` riceve l'oggetto tag completo.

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
| `action` | `ReactNode` | — | Slot per l'azione sul lato destro |
| `linkComponent` | `ElementType` | — | `Link` del router per la navigazione client-side |

Passa `linkComponent` (ad es. il `Link` di react-router) per mantenere
client-side i collegamenti dei breadcrumb. Assegna destinazioni reali agli elementi antenati e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. I link Indietro, i breadcrumb e i collegamenti di overflow compressi applicano una dimensione minima dell'area interattiva di `24 × 24` px. Questo sito include la correzione di Prism che mantiene leggibili entrambi i livelli nel tema attivo prima dell'idratazione.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione: passa `items` (un array `MenuItemDef[]`) e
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

Struttura degli elementi: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Viene esportata anche una variante `<ContextMenu>` per i menu contestuali al clic destro.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Menu a discesa multicolonna per siti con navigazione profonda. È
guidato dalla configurazione: passa un array `data` (non esiste alcun componente
figlio `<MegaMenuColumn>`). Usa `MegaMenu` (automatico) oppure le varianti esplicite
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
`<NavCardGrid>` va a capo automaticamente in base a `minTileWidth` (non a un numero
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

Generatore di navigazione per barra laterale. `<DashboardLayout>` lo utilizza
internamente; puoi usarlo anche in modo autonomo:

Guidato da una prop `data`: un array di sezioni, ciascuna con un
`subheader` opzionale e un array `items` (lo stato attivo viene
derivato automaticamente dal router):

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

Passa direttamente elementi icona React, oppure passa chiavi stringa per le icone insieme a una
mappa `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (senza
`render.navIcon`, le chiavi stringa vengono renderizzate come testo letterale).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sono le varianti esplicite di layout.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="it" />

Barra di caricamento nella parte superiore della pagina — viene mostrata durante le transizioni di rotta. Passale
il `pathname` corrente (e facoltativamente `search`) dal
router; si completa quando questi cambiano:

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

Orizzontale per impostazione predefinita; passa `orientation="vertical"` per uno stepper
laterale. `StepperActions` + `useStepper` gestiscono il collegamento di avanti/indietro/ripristina.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Passa un array `tabs`
di `{ value, label, content }`, oppure componi dei figli `<TabPanel>`:
`<Tabs>` costruisce la barra delle schede dal `value` / `label` di ciascun pannello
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

L'hook `useTabs` gestisce lo stato del valore attivo quando ti
serve all'esterno del componente.

Le schede non controllate selezionano un elemento abilitato. Se ogni elemento è disabilitato, non c'è alcun
pannello attivo. Anche le schede controllate il cui `value` è mancante o disabilitato lasciano inattivi tutti
i pannelli inline. Per un'anteprima in sola lettura o una vista in attesa di idratazione,
mantieni la selezione nello stato controllato `value` e `onChange` mentre renderizzi
il contenuto iniziale all'esterno della barra delle schede disabilitata (o tramite un `panelId` esterno);
l'abilitazione delle schede attiverà quindi tale selezione. Passa `panelId` su un `TabItem` per collegare una scheda a un pannello esterno quando
`content` viene omesso, e imposta `compactBelow` (`Breakpoint | number`) per misurare
lo slot flex della barra delle schede (escludendo `action`) tramite `ResizeObserver` e passare
a un `NativeSelect` al di sotto della soglia — trasferendo il focus in modo pulito al cambio di
modalità, preservando la selezione senza attivare `onChange` e commutando i ruoli dei pannelli
su `role="region"` (le schede chiudibili rimangono schede a tutte le larghezze).

Per schede chiudibili singolarmente, imposta `closable: true` su ogni elemento e fornisci
`onClose(value)`. L'icona di chiusura fa parte di quella scheda e **Delete** richiede
la chiusura quando la scheda ha il focus. Il clic su chiudi non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui
figli `TabPanel`. La chiusura è una richiesta: il chiamante è responsabile della conferma e della
rimozione, oltre che della selezione in modalità controllata. Il focus si sposta sulla scheda disponibile successiva
dopo la rimozione, o sulla scheda precedente quando si chiude l'ultima. Quando tutte le schede
vengono rimosse, il chiamante dovrebbe spostare il focus sul proprio controllo di creazione o su un'altra
azione successiva logica. Le schede predefinite rimangono non chiudibili.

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

Avvolgi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni regione monitorata
con `<ScrollSpySection id="…">` e leggi la sezione visibile
dall'hook `useScrollSpy()` (`activeId`) per gestire la tua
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

Tiene traccia della sezione visibile tramite `activeId`. Utilizzato dalle pagine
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

(Questo reimposta lo scorrimento alla navigazione — non è un pulsante mobile
"torna in cima". Per quello, consulta l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stilizzazione cross-browser dello scorrimento nativo. Con un puntatore di precisione, il cursore è
trasparente quando inattivo e appare al passaggio del mouse sul contenitore o al focus da tastiera al suo interno.
La visibilità non modifica le dimensioni dello scrollport. L'input touch e la modalità
forced-colors mantengono visibili e individuabili i controlli nativi.

`autoHide` è impostato su `true` per impostazione predefinita; imposta `autoHide={false}` per avere un cursore persistente.
`hideScrollbar` nasconde comunque esplicitamente la barra preservando lo scorrimento.
La baseline CSS condivisa conferisce lo stesso comportamento alle regioni di overflow annidate.

## Input e form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="it" />

`Field` è un **namespace** di input integrati con react-hook-form:
si utilizzano `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, ecc.,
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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` e altri.

Ogni campo di testo estende le prop di `TextField` di MUI con l'aggiunta di:

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `name` | `string` | Mappa al campo di react-hook-form (obbligatorio) |
| `rules` | `RegisterOptions` | Regole di validazione di react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da `TextField` di MUI |

Quando si avvolge il form in [`<SchemaProvider>`](./forms.md), i messaggi dello
schema Zod fluiscono nei campi (con supporto i18n); `rules` li sovrascrive
per singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato o categoria (non una `<label>` HTML per form). Usa
`color` + `variant` per le pillole di stato; `StatusLabel` e
`BooleanLabel` sono preset predefiniti:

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
paper del tema, anziché sul solo colore paper. Selezionano una tonalità con un
contrasto di almeno 4.5:1 per il testo piccolo, utilizzando la scala tonale estesa di Prism
quando necessario. Questo gestisce anche i preset con ruoli tonali invertiti in dark mode.
Le label inverted utilizzano la loro superficie bianca per il confronto.

I colori restano legati alle variabili CSS del tema e al prefisso personalizzato. Le palette MUI
standard prive di una tonalità adeguata, o i colori del brand risolvibili solo dal
browser, ricadono sul testo semantico. `sx` può sovrascrivere la presentazione;
quando si modifica il colore della superficie o del testo, verificare il contrasto risultante.
Mantenere uno stato scritto accanto al colore e utilizzare dimensioni del testo leggibili
all'interno di visualizzazioni scalate.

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
l'utente smette di digitare (riceve la stringa grezza), evitando di dover
collegare `useDebounce` in ogni punto di chiamata. È integrato un pulsante di cancellazione.
`aria-label` assegna un nome all'input indipendentemente dal placeholder;
`clearTooltip` assegna il nome al pulsante di cancellazione.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo gestita dall'hook
`useDateRangePicker`: applica lo spread del valore restituito dall'hook sul componente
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

`variant` è `'input'` (predefinito) o `'calendar'`; passa
`translations` per localizzare la finestra di dialogo (inclusi `loading`, `loadError` e
`retry` per il bundle `@mui/x-date-pickers` caricato su richiesta alla prima apertura
della finestra — Escape e Annulla restano abilitati durante il caricamento, Applica attende
che i campi siano caricati e validati, e un errore di caricamento mostra un banner `role="alert"`
con un controllo Riprova). Viene esportato anche `<DateRangeInput>` (il form
inline a due campi, che apre la finestra di dialogo con Invio o Spazio e sincronizza gli aggiornamenti esterni di
`startDate`/`endDate` anche durante il caricamento).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per input di durata ("quanto tempo", ad esempio TTL e timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinito):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` riceve un `number | null` (in secondi). Passa `labels`
per localizzare le stringhe delle unità di misura.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="it" />

Menu a discesa dei paesi ISO 3166 con bandiere e ricerca. È
**privo di asset**: il consumer fornisce la lista `options` (e
facoltativamente un resolver `getFlagSrc`); Prism non include dati sui
paesi nel bundle:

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

Editor rich-text basato su TipTap e renderer in sola lettura. La prop
`toolbar` accetta un **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oppure una configurazione esplicita
`{ items: [...] }`, non un semplice array:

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

Le modifiche vengono emesse in modo sincrono sulla transazione dell'editor; gestisci il debounce per la persistenza costosa o le anteprime nell'host, non nella bozza autorevole.
Gli elementi della toolbar disabilitati inoltrano `disabled` direttamente a `ButtonBase`, così
i comandi non disponibili vengono saltati nella navigazione con Tab e non possono essere attivati;
`useToolbarState` valuta `canUndo` e `canRedo` in modo indipendente, affinché uno stack
di annullamento vuoto non disabiliti mai il ripristino.

Per bundle più ridotti quando una route non necessita di evidenziazione della sintassi o modifica:

- Importa `Editor` da `@omnitron-dev/prism/components/editor/plain` per avere gli
  stessi preset della toolbar e blocchi di codice semplici modificabili (preservando
  l'attributo del linguaggio del blocco di codice) senza includere nel bundle le grammatiche
  lowlight o il selettore del linguaggio.
- Importa `TipTapRenderer` e `registerTipTapNode` da
  `@omnitron-dev/prism/components/tiptap-renderer` per la visualizzazione in sola lettura
  senza trascinare le dipendenze dell'editor.

Il formato di archiviazione è il documento JSON di TipTap: portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text, più sicuro dell'HTML grezzo.
(L'export del renderer è `TipTapRenderer`, nota la T maiuscola.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="it" />

Usa l'entry point dedicato per visualizzare documenti TipTap salvati, Markdown o HTML. Importa il foglio di stile una sola volta nell'entry dell'applicazione se il contenuto include codice evidenziato. Il renderer seleziona il formato in base al contenuto ricevuto.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passa un
`Link` integrato con il router per mantenere i link interni lato client).

Quando si esegue il rendering di Markdown e HTML sanitizzato senza grammatiche di evidenziazione della sintassi,
importa `MarkdownView` (con `MarkdownProps`) da
`@omnitron-dev/prism/components/markdown-view`: esegue `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizzati e supporta `embeddedMedia="text"`
e `math` opzionale (caricando in lazy loading KaTeX insieme a
`@omnitron-dev/prism/components/research/styles.css` per `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` e blocchi delimitati `math`/`latex`/`tex`, proteggendo al contempo
valori di valuta come `\$5` e copiando TeX pulito negli appunti),
omettendo `rehype-highlight` (`Markdown` in `content-renderer` avvolge
`MarkdownView` con l'evidenziazione della sintassi e condivide la stessa prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="it" />

Palette di comandi in stile `Cmd+K`. Gestisce autonomamente lo stato di apertura tramite
`triggerKey` (predefinito `'k'` + il tasto meta della piattaforma): è sufficiente passare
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
shortcut?, onSelect }`. Esegue un fuzzy match su titolo e parole chiave; tasti
freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Barra degli strumenti dei filtri sopra le tabelle amministrative, con tipi di filtro `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Lo stato è centralizzato:
dichiara `filters` (un `FilterConfig[]`), mantieni un unico oggetto `values` e aggiorna tramite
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
superfici delle tabelle amministrative (oppure importa il solo `AdminDataTable` da
`@omnitron-dev/prism/components/admin-filters/admin-data-table` e il solo `StatusChip`
da `@omnitron-dev/prism/components/admin-filters/status-chip` per tenere
fuori dal chunk di una route l'intera toolbar dei filtri e il barrel delle icone). Passa
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) su
`AdminDataTable` per localizzare le checkbox di selezione riga e gli annunci di selezione.
(Non esiste alcun export `<AdminFilters>` né una funzionalità
integrata di salvataggio come vista.) I controlli vanno a capo entro la larghezza disponibile. Un filtro `search`
si espande per occupare lo spazio libero; i controlli select e range si restringono prima di
poter andare in overflow. Usa un solo campo di ricerca con debounce per barra degli strumenti.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli numerici memorizzano `<key>Min` e
`<key>Max`. L'aggiornamento di un intervallo di date emette entrambi gli estremi in un unico `onChange`, preservando
gli altri valori di filtro. Passa `dateRangeTranslations` e
`dateRangePickerTranslations` su `<FilterToolbar>` per localizzare gli input `date-range`
e i popover del calendario; un `placeholder` per singolo filtro su una voce `date-range`
sovrascrive il placeholder condiviso dell'intervallo di date. Un intervallo parziale, incluso
lo zero numerico, è considerato attivo e può essere reimpostato. `onReset` consente all'host di ripristinare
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
(non esiste una prop `size` predefinita). Varianti tramite la prop `variant`:
- `temporary` (predefinita) — si sovrappone, si chiude al clic sul backdrop
- `persistent` — sposta il contenuto
- `permanent` — sempre visibile

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Un wrapper di contenuto a impilamento verticale (`gap` coerente tra le sezioni,
opzionale `fill`). **Non** renderizza un'intestazione con titolo o breadcrumb
— componi `<Breadcrumbs>` + un titolo sopra di esso, oppure usa un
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

Usa `DocSidebar` per le pagine e `DocSectionNav` per i titoli all'interno della
pagina corrente. Assegna a ogni pagina un ID stabile e un `href` in modo che possa aprirsi in un'altra scheda.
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

#### Ripristinare la pagina corrente prima dell'attivazione {#sidebar-position}

Con un layout Lumen statico, `DocSidebar` registra automaticamente l'inizializzatore per
la pagina corrente. Un indice personalizzato può usare lo stesso comportamento.
Posiziona la sua radice **all'interno** di un elemento `nav` o `aside` scorrevole. Usa un
titolo e un ID del primo elemento stabili sia sul server sia sul client.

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
i target frammento all'interno della sidebar e lo scorrimento manuale del lettore. L'hook
server restituisce un oggetto vuoto senza un renderer che raccoglie o quando
è disabilitato. Con gli script disabilitati, il link corrente rimane contrassegnato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non
esiste un figlio `<Accordion.Item>`). Aperto uno alla volta per impostazione predefinita; passa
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
È inoltre esportato un wrapper di utilità `<SimpleAccordion>`; assegna
`id` e `aria-controls` deterministici basati su `useId()` su `AccordionSummary`
mantenendo intatto qualsiasi `id` esterno per deep-link tra SSR e idratazione.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con un
bordo sfumato animato — e `MotionLazy`, un provider che
carica in modo lazy le funzionalità di framer-motion (non esiste un wrapper
generico di ingresso `<Animate type="fade-up">`):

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

Consente di colorare le icone senza esportare copie per ogni colore.

### Drawer delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Drawer delle impostazioni in-app (modalità tema, layout, preset di colori).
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
da `@omnitron-dev/prism/state`) — persistito su localStorage. Passa `labels`
su `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) per localizzare l'intestazione
del drawer (collegata ad `aria-labelledby` del paper), i controlli del pannello e i nomi delle modalità del tema.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed di modifiche (non esiste un singolo componente `<Changelog>`
— componi una `<ChangelogTimeline>` con figli `<ChangelogEntry>`):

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
- **Navigazione da tastiera** — completa per menu, schede,
  stepper, command palette e lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — helper di stile `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) per pulsanti con sole icone
  e indicatori con stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti, input e select ereditano la base di accessibilità di MUI v9,
che è conforme a WCAG 2.1 AA fin da subito.

## Ref (React 19) {#refs-react-19}

Ogni componente di Prism espone il proprio elemento DOM sottostante tramite
la prop standard `ref`. React 19 instrada `ref` direttamente tramite le prop
— non c'è **nessun wrapper `forwardRef`** da attraversare,
e nemmeno i punti di chiamata del consumer necessitano di `React.forwardRef`.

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

I componenti che espongono un handle imperativo associano il tipo
dell'handle tramite un campo `ref?: Ref<HandleType>` nella loro interfaccia delle prop
— stessa ergonomia lato chiamante, nessuna cerimonia `useImperativeHandle`
lato consumer.

## Slot props di MUI v9 {#mui-v9-slot-props}

Per i componenti dotati di slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
continuano a funzionare per retrocompatibilità ma emettono un avviso di deprecazione
in modalità dev di MUI v9 — migra a `slotProps={{ input: { … } }}`
ecc. man mano che intervieni su ogni consumer.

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

## Importazioni dei componenti {#per-component-subpaths}

Usa il barrel dei componenti per i controlli qui sotto. L'[indice dei pacchetti](../../reference/api-index.mdx) elenca i punti di ingresso dedicati per le funzionalità più estese, come la mappa e l'editor di ricerca.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Esportazioni aggiuntive {#also-exported}

Questi componenti sono esportati da `@omnitron-dev/prism/components` e non avevano una voce
qui. Sono elencati con le loro firme reali anziché con esempi inventati — ciò che
mancava era indicarne l'esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista virtualizzata basata su `@tanstack/react-virtual`. Misura le righe al montaggio, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. Mantieni `getKey` stabile e passa un nuovo array `items` in caso di riordino affinché le misurazioni memorizzate nella cache sopravvivano agli scorrimenti e ai render non correlati del genitore. Imposta `maxHeight` quando il genitore non ha un'altezza vincolata, ad esempio all'interno di un Dialog (applica `contain: 'content'` invece di `'strict'` così che le viewport ad altezza automatica restino visibili). `onEndReached` misura la distanza effettiva di scorrimento rispetto a `loadMoreThreshold` e si attiva una volta per ogni superamento della soglia (e di nuovo quando una coda accodata rimane entro l'intervallo) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ogni figlio diretto in una cella della griglia |
| `ContentRoot` | `div` stilizzato | Il contenitore tipografico in cui disegna il renderer dei contenuti |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione dei documenti](#doclayout) con una barra compatta opzionale |

### Contenuti {#content}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` e `content-renderer`) aggiunge l'evidenziazione della sintassi; `MarkdownView` è esportato **solo** da `@omnitron-dev/prism/components/markdown-view` (non da `@omnitron-dev/prism/components`) e renderizza Markdown + HTML sanitizzati senza grammatiche di evidenziazione; entrambi accettano `math` per il caricamento lazy di KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set senza caricare il dataset del picker (subpath autonomo `@omnitron-dev/prism/components/emoji`; lo stato di errore dell'SVG di Twemoji rimane isolato per ciascun glifo `native`) |
| `FlagIcon` | `{ code, … }` | Bandiera nazionale, come usata da `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che ripiega su un'icona quando la sorgente fallisce |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso all'interno del flusso anziché al bordo della pagina. Per gli errori dei form consulta la policy in [Form](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza provider — per una superficie che non ha un `<PrismProvider>` sopra di sé |
| `CustomPopover` | `{ … }` | Il popover per cui è progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con contatore di eccedenza |

### Grafici {#charts}

| Componente | Firma | Cos'è |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Righe di legenda, utilizzabili separatamente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton a forma di grafico |

### Componenti interni di navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti da cui sono
assemblati — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate in modo che un progetto possa costruire una struttura di navigazione non coperta
dai quattro preset. Ricorri a essi solo in quel caso; i preset integrano già
il comportamento di accessibilità.

### Altrove {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una propria
pagina: [Mappe](./maps.md). Gli input `Field.*` si trovano in [Form](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge una pipeline Markdown con preservazione del sorgente → documento tipizzato → React (ed esporta il componente standalone `ResearchDiagram` che supporta `embeddedMedia?: 'inline' | 'text'` per ammettere diagrammi di flusso rigorosamente solo testo prima di caricare Mermaid, mantenendo al contempo i motori non-Mermaid come blocchi sorgente). Importa `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore Unicode stabili per le intestazioni, admonition, schede, KaTeX e diagrammi Mermaid in modalità strict. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura delle intestazioni e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usa `$...$` / `$$...$$` per le formule matematiche, un blocco delimitato `mermaid` per i diagrammi e un blocco delimitato `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati utilizzano la sintassi a direttive. I widget personalizzati sono normali componenti React di proprietà dell'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti o concedere accessi. I registri appartengono a ciascun documento, non allo stato globale del processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti restano supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati rimangono inerti con diagnostica sul sorgente. I motori di diagrammi non supportati conservano il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con trust disabilitato e limiti di espansione/dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG generato viene sanitizzato e mostrato come immagine SVG isolata, preservando gli stili di layout senza inserire nella pagina CSS controllato dal documento. Gli elementi attivi e i collegamenti vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema sono serializzati. I diagrammi vengono centrati fino alla loro larghezza naturale e ridotti al 75% su schermi stretti prima dello scorrimento orizzontale; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passa `sourceProfile="docusaurus"` quando renderizzi contenuti che utilizzano ancore esplicite `{#id}` nelle intestazioni, link a frammenti con namespace e callout in stile Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati con due punti aggiuntivi, aperture letterali senza chiusura, blocchi delimitati intatti all'interno di codice/matematica/HTML grezzo e callout immediatamente successivi a un commento HTML completo o a un semplice `<div>` appaiato). Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` da `@omnitron-dev/prism/components/markdown-view` supportano `embeddedMedia="text"` per mostrare le descrizioni delle immagini mantenendo cliccabili i collegamenti ordinari. I limiti su sorgente/AST/blocchi/archi delimitano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget di proprietà dell'host devono rispettare autonomamente le policy di accessibilità, risorse, rete e permessi dell'host. Questo renderer fornisce solo la presentazione, non la verifica delle dimostrazioni né la semantica di prova specifica del dominio. L'host detiene l'identità immutabile della revisione, la verifica del digest, l'autorizzazione e la pubblicazione. I blocchi sconosciuti o non riusciti conservano il sorgente invece di mascherarsi come verifiche riuscite.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi basato su Tiptap/ProseMirror e sullo stesso
contratto Markdown, matematico, di diagrammi e widget di `ResearchDocument`.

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

`initialSource` è intenzionalmente un valore iniziale, non una stringa controllata a ogni
pressione di tasto. Sostituisci la `key` di React quando carichi un'altra edizione o riconcili
esplicitamente un conflitto. `onChange` riceve un `ResearchSnapshot` sincrono e immutabile
(`format`, `blocks`, `getSource()`); un'operazione di salvataggio non attende un aggiornamento
con debounce. Persisti il Markdown restituito, non il JSON interno di ProseMirror. L'host
gestisce revisioni, autorizzazione, richieste di salvataggio, conflitti e collaborazione.

| Prop | Scopo |
| ---- | ----- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene conservato per i blocchi non modificati. |
| `onChange` | Snapshot della transazione; conserva l'ultimo snapshot in un ref per evitare il re-rendering dell'intera applicazione. |
| `ref` | `getSnapshot()`, `focus()` e `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, delimitato dal limite globale del parser di ricerca. |
| `labels`, `previewLabels` | Controlli dell'editor ed etichette condivise per l'anteprima scientifica. |
| `widgets` | Registro esplicito e delimitato `ResearchWidgets`. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra una barra laterale contestuale per il blocco (predefinito `true`). I comandi da tastiera restano disponibili quando è nascosta. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digita `/` in un paragrafo vuoto per aprire la palette di inserimento. Intestazioni, elenchi,
elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una struttura modificabile.
Equazioni a blocco, diagrammi, widget registrati e sintassi non supportata conservano il
sorgente come blocchi atomici con un'anteprima scientifica e una finestra di dialogo del sorgente. La
barra laterale contestuale offre l'inserimento e un menu del blocco in corrispondenza del blocco
puntato o selezionato. Trascina la maniglia per riordinare; usa il menu sui dispositivi touch. Ctrl/Command +
Alt + Su/Giù sposta il blocco corrente senza puntatore. Tutti e tre i percorsi condividono
transazioni ProseMirror basate sull'identità, rifiutano le identità obsolete e preservano
il cursore all'interno di un paragrafo spostato. Ogni operazione discreta sul blocco è un
passaggio di annullamento indipendente, separato dalla digitazione adiacente. Le etichette `blockMenu` e `dragBlock`
sono localizzabili. Viene montata una sola barra laterale per il documento; il contenuto scientifico
non viene copiato in un secondo albero DOM modificabile. Le modifiche all'intero documento e
al sorgente del blocco sono operazioni esplicite. Il passaggio a `readOnly` chiude le finestre di
modifica aperte e blocca i comandi di transazione. Gli span di tabella non supportati e le
operazioni oltre il budget vengono rifiutati,
non appiattiti o troncati silenziosamente; se un filtro ProseMirror rifiuta una transazione di modifica
del documento, del sorgente del blocco o di un collegamento, l'editor solleva `source_rejected` e
mantiene aperta la finestra di dialogo con l'input dell'utente intatto.

I blocchi non toccati conservano le terminazioni di riga e la sintassi originali. I blocchi supportati
modificati vengono serializzati con l'escaping Markdown. Questo **non** garantisce la
preservazione esatta a livello di byte dopo ogni modifica: il trasferimento HTML tramite appunti può canonicalizzare
il Markdown ordinario. Gli atomi delle formule, il sorgente scientifico opaco e la formattazione
supportata vengono mantenuti. I collegamenti in stile riferimento, le tabelle allineate e i costrutti
sconosciuti rimangono blocchi sorgente invece di essere approssimati in modo distruttivo.
Gli ID di blocco di sessione non sono ID stabili di pubblicazione o citazione; mantieni nel modello
dell'applicazione l'identità immutabile dell'edizione e i localizzatori del sorgente.

Le anteprime scientifiche vengono attivate in prossimità del viewport. React non esegue il re-rendering
del documento genitore per ogni transazione; la serializzazione dei blocchi non modificati viene
memorizzata nella cache per nodo ProseMirror immutabile. La serializzazione e la validazione strutturale
hanno comunque costi proporzionali al documento e le node view React hanno un proprio
costo. Misura la latenza di input del browser separatamente dal parsing o dalla serializzazione;
non viene fornita alcuna garanzia di modifica a tempo costante né di dimensione arbitraria del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello
dei dati è indipendente dalle coordinate dei nodi React Flow. Una relazione è un nodo di prima
classe con occorrenze di input e output ordinate e dotate di nome; non viene appiattita in
archi a coppie privi di collegamento reciproco.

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

Il componente non certifica la relazione. L'host stabilisce se essa
rappresenti una citazione, un'ipotesi, una derivazione o un'altra relazione. I partecipanti
ripetuti in ruoli diversi vengono preservati e i cicli sono consentiti. La validazione dell'input
rifiuta le identità duplicate e i riferimenti pendenti. Gli ID di entità e
relazioni hanno namespace indipendenti.

| Prop | Scopo |
| ---- | ----- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi entità + relazione visibili; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di entità o relazione, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non è una mutazione semantica del grafo. |
| `renderDetails` | Ispettore dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinito 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio della tela tra le etichette di ruolo misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima dell'andata a capo, in unità della tela; predefinito 240. |
| `className`, `sx` | Stile e integrazione del tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre un'area di lavoro accessibile a schermo intero la cui finestra di dialogo assume il nome accessibile dal titolo visibile del grafo (`aria-labelledby`), mantenendo selezione e layout; Esc o Comprimi chiude la finestra di dialogo e ripristina il focus da tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). I controlli dell'indice accessibili da tastiera
e una vista elenco offrono alternative alla navigazione spaziale. Un vicinato delimitato
ammette una relazione solo insieme a tutti i suoi endpoint. L'interfaccia utente
segnala esplicitamente le relazioni omesse. Un grafo esteso parte da un indice dal
quale l'utente sceglie un vicinato; un arco assente in quella vista non
significa una relazione assente. Passa solo dati autorizzati: questo budget di presentazione
non è un controllo degli accessi, un limite di archiviazione né un sostituto per la paginazione
lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento
causale. Usa `entityNodeId` e `relationNodeId` quando fornisci le coordinate.

Le etichette di ruolo condividono un unico livello di posizionamento misurato. Ogni occorrenza ordinata conserva
il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il
riquadro dell'etichetta renderizzata, manda a capo i ruoli lunghi e posiziona i riquadri liberi da altre etichette e
nodi. Le etichette spostate presentano una linea guida tratteggiata verso il punto medio del proprio percorso. Il
posizionamento è deterministico per la geometria misurata; non garantisce un layout
globalmente minimale né codifica una priorità semantica tramite la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei
nodi. Panoramica e zoom trasformano la stessa geometria del mondo. Il controllo di adattamento include
le etichette al di fuori dei limiti dei nodi; le modifiche successive preservano il viewport dell'utente.
Tutti gli archi ammessi rimangono montati in modo che il culling del viewport non possa scartare silenziosamente
i ruoli o alterarne il posizionamento. `visibleBudget` continua a limitare la proiezione di incidenza
ammessa. Seleziona una linea per ispezionarne la relazione e l'elenco completo e ordinato
delle porte; l'indice ricercabile rimane un'alternativa da tastiera. Usa
`useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
per gestire la navigazione annidata del vicinato (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte del motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando
un secondo modello di documento incompatibile. BlockNote offre un'esperienza
a blocchi pronta all'uso su ProseMirror; Lexical fornisce un altro sistema di
gestione dello stato dell'editor e dei plugin; Slate/Plate, Milkdown, Editor.js
e Quill offrono contratti di integrazione differenti. Nessuno di questi è
automaticamente più veloce per questo carico di lavoro. La soluzione scelta
mantiene il design MUI gestito dall'host di Prism, la conservazione del Markdown
e il rendering scientifico sotto un unico contratto. Le
[linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance)
di Tiptap hanno orientato la gestione delle sottoscrizioni alle transazioni e
il rendering React isolato.

React Flow viene utilizzato per i diagrammi relazionali interattivi
ispezionabili. Le relative
[linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance)
orientano l'uso di componenti nodo stabili, proiezioni memoizzate e viste
delimitate. Renderer Canvas o WebGL come Cytoscape o Sigma restano scelte
possibili a livello di host per panoramiche aggregate dopo aver misurato la
scala effettiva. Il componente attuale non è un canvas illimitato da milioni di
nodi né un motore di ragionamento semantico. Entrambi i componenti supportano
etichette, dati, policy e registri di estensioni gestiti dall'applicazione;
nessuno dei due richiede uno specifico backend di dominio.

L'editor di ricerca di Prism è un'interfaccia implementata in modo indipendente
sul core open source di Tiptap/ProseMirror. Non include il template a pagamento
Notion di Tiptap. Lo stile di interazione a blocchi non costituisce un formato
di archiviazione né un modello di dimostrazione. La collaborazione in tempo
reale, le identità durevoli dei blocchi, le bozze offline, i comandi semantici
specifici del dominio e la verifica delle dimostrazioni richiedono protocolli
host espliciti e non sono impliciti nei controlli dei blocchi. La suite di
accettazione su browser copre il trascinamento effettivo, lo spostamento da
tastiera, i layout scuri compatti, l'accessibilità e gli snapshot esatti del
sorgente serializzato. Un test separato di digitazione su 2000 blocchi registra
le tempistiche da beforeinput al frame di animazione; si tratta di misurazioni
diagnostiche locali, non dell'INP sul campo né di una dichiarazione di primato
come editor più veloce.

### Componenti esportati aggiuntivi {#additional-exported-components}

| Componente / helper | Punto di ingresso | Scopo |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selettore di emoji con ricerca (dataset da ~80 kB gz; importare tramite il proprio subpath per mantenerlo isolato alla singola rotta) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer di singoli glifi emoji senza il catalogo di ricerca del selettore |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer Markdown + HTML sanitizzato senza grammatiche per l'evidenziazione della sintassi (supporta `math` per il caricamento lazy di KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Immagini con rapporto d'aspetto controllato e pulsanti di azione accessibili per avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campi form isolati per il caricamento di file senza selettori di data/ora o bundle dell'editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Stili riutilizzabili per bottom-sheet mobile sotto il breakpoint `sm` per `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper di stile opzionale per chip che manda a capo etichette lunghe senza spazi mantenendo inalterate le icone e i controlli di eliminazione |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Blocco diagramma Mermaid autonomo con allowlist per diagrammi di flusso testuali `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Disposizione delle etichette sulla mappa ordinata per priorità e priva di sovrapposizioni intorno ai controlli MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Visualizzazione strutturata TipTap in sola lettura senza dipendenze dell'editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabella di confronto numerico accessibile su scala condivisa con forme SVG distinte |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra di paginazione accessibile basata su cursore opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservazione del focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Helper indipendenti dal server per la formattazione esatta di decimali e importi in criptovaluta (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory per il monitoraggio degli aggiornamenti indipendente dal server senza React o MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Barra orizzontale scorrevole con snap CSS, `itemWidth` reattivo e frecce di scorrimento sensibili al passaggio del cursore |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip di stato con conto alla rovescia sensibile alla locale che transita tra `later` → `soon` → `urgent` → `overdue` con tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot di posizionamento comprimibile in formato `tile`/`banner`/`compact` con stato di caricamento che preserva il layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper per la gestione dello stato controllato/non controllato di un accordion |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trigger imperativo per error boundary e helper per il parsing degli stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin Markdown per gli spoiler e helper di conversione bidirezionale HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitive ed estensioni personalizzabili per la toolbar di TipTap |

## Importazione opzionale dei componenti {#opt-in-component-imports}

Console importa i propri componenti tramite punti di ingresso dedicati del pacchetto. Ogni punto di ingresso dispone sia del codice JavaScript sia delle dichiarazioni di tipo nella build pubblicata, consentendo alle applicazioni di usare navigazione, feedback e tabelle dati senza caricare mappe o editor di testo avanzati.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti sono importabili in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oltre ai subpath dedicati per i fogli di stile `*/styles.css` di `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Usa `@omnitron-dev/prism/core` (oppure `@omnitron-dev/prism/core/ltr` per applicazioni esclusivamente LTR senza `stylis-plugin-rtl`) per `PrismProvider` e i relativi hook principali, `@omnitron-dev/prism/ui` per le primitive MUI v9 leggere e `PrismDatePicker`, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store, `@omnitron-dev/prism/netron` per RPC e guardie di autenticazione, e i moduli indipendenti dal server `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` quando si desidera evitare dipendenze dalla UI client. Il barrel principale rimane compatibile, ma le importazioni selettive offrono al consumer un controllo più stretto sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — composizioni a pagina intera costruite a partire dai componenti
- [Layout](./layouts.md) — componenti shell
- [Form](./forms.md) — `<Field>` e form guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — tutti i 55 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
