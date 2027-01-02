---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget in Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Codice sorgente** per ispezionare il TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare l'avanzamento | [Stato e feedback](#status--feedback) |
| Proporre un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare record | [Visualizzazione dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Moduli](#input--form) |
| Organizzare una pagina | [Utilità di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare un'area di lavoro documentale | [Layout documentale](#doclayout) o [aree di lavoro di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per intere sezioni di schermata.
Controlla le [importazioni](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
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
| `onClose` | `() => void` | — | Callback di chiusura (renderizza il pulsante di chiusura solo quando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Sostituzione (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura (necessario affinché `onClose` renderizzi un pulsante) |

**`<FormAlert>`** è la superficie canonica per gli errori di modulo **inline** —
toast e snackbar sono riservati agli eventi temporanei in
background. Il valore predefinito è `severity="error"`; passa il messaggio come
**children** (non esiste una prop `error`). Quando `autoScroll` è abilitato,
rispetta `prefers-reduced-motion: reduce` (usando `behavior: 'instant'` invece
di `'smooth'`). Abbinalo a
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

Il reader sopra confronta soltanto gli ID di build. Per la manutenzione, usa un
endpoint di stato affidabile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ciascuno stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | Anche lo snapshot iniziale sul server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Un `checkAt` opzionale in millisecondi epoch richiede un'altra lettura. Raggiungerlo non può avviare un blocco. |
| `holding` | Una modale con `title` obbligatorio | Uno stato verificato o `updates.hold(data)` dopo un rifiuto per manutenzione autenticato. |
| `unconfirmed` | L'avviso bloccante rimane aperto | Una lettura è fallita o la connettività è andata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione fornita da te | Una build diversa o un errore di preload Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'observer insieme al proprio componente.
Gli intervalli predefiniti sono 60 secondi normalmente e 5 secondi durante un blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura fallita da sola non può rimuovere un blocco. Mantieni il
modulo montato dietro la modale. Il tasto Escape e i clic sullo sfondo non possono
chiuderla. Il monitor non ricarica mai la scheda né ripete un'operazione dell'utente.
Per inizializzare il monitor in un modulo di bootstrap iniziale o in codice indipendente dal server
senza includere React o MUI, importa `createUpdateMonitor` (e i relativi tipi
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
da `@omnitron-dev/prism/update-monitor` — esporta esattamente la stessa factory
di `@omnitron-dev/prism/components/alert`, mantenendo `useUpdateMonitor` e
`UpdateNotice` nell'entry point UI.
Vedi come [Console gestisce una route fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera, usata da Console e dalle aree di lavoro
collaborative di ricerca. L'apertura della finestra non contrassegna mai automaticamente gli elementi come letti;
l'host fornisce gli elementi autorizzati e paginati `items: NotificationCenterItem[]`,
`unreadCount`, lo stato del filtro `unreadOnly`, le callback `onOpenItem`, `onMarkRead` e
l'opzionale `onMarkAllRead`.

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

Notifiche globali temporanee. `<PrismProvider>` **non** monta automaticamente un
host per snackbar — avvolgi la tua app con `<SnackbarProvider>` (da
`@omnitron-dev/prism/components/snackbar` o `@omnitron-dev/prism`) prima
di chiamare `useSnackbar()`:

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
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` di MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` espone anche le scorciatoie `success` / `error` / `warning` /
`info` / `close`. Configura `defaultDuration`, `defaultPosition`
e `sx` su `<SnackbarProvider>` (`maxSnackbars` è dichiarato nel tipo delle prop
per compatibilità, ma viene ignorato a runtime: viene renderizzato al massimo uno snackbar alla
volta e ogni chiamata a `show()` sostituisce quello corrente).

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
`onClose` con un ref sincrono `acting`, così i doppi clic rapidi o le callback rientranti
vengono ignorati prima che React applichi lo stato disabilitato, sopprime le ripetizioni
di `Enter` tenuto premuto (`event.repeat`) su `DialogActions` e sposta il focus su
`[role="dialog"]` in `useLayoutEffect` ogni volta che `open && loading` disabilita un
pulsante di azione focalizzato — oppure quando `disabled` revoca la conferma mentre **Conferma**
ha il focus (lasciando il focus su **Annulla** se era lì) — in modo che il focus non
cada mai su `document.body` (mantenendo `Escape` intrappolato nella finestra di dialogo anche in caso
di rifiuto immediato o cambio dei permessi durante la revisione). Viene esportato anche un preset `<DeleteDialog>`. Passa
`mobileSheet` (predefinito `false`) su `<ConfirmDialog>` o `<DeleteDialog>` — oppure
applica l'helper esportato `mobileDialogSheetSx` da
`@omnitron-dev/prism/components/confirm-dialog` a un `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` MUI personalizzato — per renderizzare un bottom sheet
sotto `sm` (fino a `90dvh`, compatibile con safe-area e `env(keyboard-inset-height)`,
contenuto scorrevole e azioni con a capo automatico) lasciando invariati desktop, `fullScreen`
e `scroll="body"`.

Per le revisioni operative lunghe in cui titolo e pulsanti decisionali devono rimanere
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

Ometti `onClose` mentre una revisione non può essere chiusa in sicurezza; il focus torna al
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

Tooltip MUI standard integrato con il tema Prism. Avvolgi un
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

Passa `portal` per renderizzare tramite un portal, oppure sostituisci
l'indicatore di avanzamento tramite `slots.progress` / `slotProps.progress`.
Vengono esportati anche `SplashScreen` (schermata intera con brand) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato durante il caricamento dei dati.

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

Sia `illustration` sia `icon` accettano un `ReactNode` (non esistono
illustrazioni predefinite con nome). `icon` viene renderizzata dentro un
contenitore circolare colorato; `illustration` viene renderizzata così com'è.
`SearchEmptyContent` e `LoadingEmptyContent` sono varianti
preconfigurate.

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

Intercetta gli errori di rendering sincroni. Non intercetta gli errori asincroni o
dei gestori di eventi — quelli passano attraverso i gestori di errori globali di window.
Ometti `fallback` per usare la schermata di errore integrata (con i dettagli dello
stack in modalità sviluppo).

Posiziona un error boundary di route attorno all'outlet e mantieni gli editor persistenti
al di fuori di esso. Se un nuovo valore di `resetKeys` causa il fallimento, il boundary
mostra il fallback una sola volta. Una modifica successiva delle chiavi reimposta un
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

Varianti lineari e circolari; modalità determinata e indeterminata.
(Non esiste un unico export `<Progress>` — scegli il
componente specifico.)

`CountdownRing` esegue il conto alla rovescia fino a una **scadenza** (`Date` o stringa
ISO), non per una durata: sopravvive a un remount e a una
scheda messa in background, due casi che un timer a durata gestisce male.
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
`change` (una percentuale, renderizzata con indicatore di direzione), `icon`,
`color`, `subtitle` e `loading`. Estende
`Omit<CardProps, 'children'>`, quindi `title` è una prop valida —
ereditata da `Card` — ma rappresenta l'*intestazione della card*, non la
statistica. Un riquadro a cui vengono passati `title` e `total` renderizza un'intestazione con una
statistica vuota sottostante, motivo per cui una coppia errata non appare
subito difettosa a prima vista. Nei contenitori stretti, `StatCard` utilizza una
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando viene fornito `icon`): la colonna del testo va a capo in modo pulito (`minWidth: 0`,
`overflowWrap: 'anywhere'`), gli skeleton di caricamento si limitano a `maxWidth: '100%'` e
il wrapper decorativo di `icon` (`aria-hidden="true"`) si nasconde automaticamente sotto
`10rem`.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot in alto a destra nell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel piè di pagina |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

Card estende `Card` di MUI, quindi le prop di MUI (`onClick`, `elevation`,
`sx`, …) vengono inoltrate. Sono esportati anche `CardSection` e `StatCard`.
Le card vengono solitamente disposte in una `<Grid>` — `<Card>`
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
| `src` | `string` | — | URL dell'immagine; in alternativa usa le iniziali |
| `name` | `string` | — | Usato per iniziali + testo alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Indicatore di stato a pallino |
| `badge` | `ReactNode` | — | Badge d'angolo (es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico** — lo stesso nome produce sempre
lo stesso colore e le stesse iniziali, così gli utenti risultano visivamente identificabili
anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il componente Badge di MUI (usare `badgeContent` / `variant="dot"`).
Per un indicatore numerico sovrapposto, l'helper `<CountBadge>` (con `count` /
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

`max` limita il valore visualizzato aggiungendo il suffisso `+` (`99+`);
`variant="dot"` mostra un pallino colorato senza numero.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="it" />

La tabella di basso livello. Per la maggior parte delle tabelle applicative, è preferibile usare
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (riesportato da `components/admin-filters`),
che aggiungono filtraggio, ordinamento, paginazione e azioni per riga.

`<Table>` è basata sulla configurazione — passare `columns` + `data` (non segue
la composizione in stile MUI con `<TableRow>` / `<TableCell>`):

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

A partire da Prism 0.4.13, imposta `rowHeader: true` sulla colonna che identifica ciascun record. Le sue celle diventano intestazioni di riga native, consentendo a uno screen reader di identificare il record mentre legge una misura in un'altra colonna.
Il componente supporta anche le prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — che renderizza un elemento
`<tbody>` etichettato per ciascun gruppo nella pagina corrente, con righe `data-group-header`
non selezionabili saltate dalla navigazione con i tasti freccia di `TableViewport` ed escluse dai
conteggi della paginazione mantenendo gli indici di pagina originali nei callback di riga)
e `loading` (vedere `TableProps`). Sia `Table` sia `AdminDataTable` utilizzano un
`TableViewport` delimitato e focalizzabile da tastiera con una `scrollLabel` localizzabile.
La paginazione rimane all'esterno della regione di scorrimento e si adatta alla larghezza del contenitore
(nascondendo il selettore delle righe per pagina quando `onRowsPerPageChange` viene omesso,
deduplicando la dimensione attiva della pagina e reimpostando il roving focus del menu di paginazione
alla riapertura);
`maxHeight` limita le righe. Le celle d'intestazione sticky utilizzano una superficie del tema opaca.
Le righe con `onRowClick` accettano `Enter` e `Space` non ripetuti quando la riga
stessa ha il focus (ignorando `event.repeat` dovuto alla pressione prolungata); gli eventi da tastiera provenienti da
controlli interattivi annidati (incluso `[role="combobox"]` e `[role="option"]`)
mantengono il loro comportamento originale.

Usa `TableColumn.minWidth` oppure la prop `sx` della tabella per ottenere colonne leggibili.
`AdminDataTable` accetta `minWidth` per la tabella e `ColumnDef.minWidth` per le
singole colonne. Per una tabella MUI composta manualmente, riutilizza direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantieni la paginazione all'esterno di `TableViewport`. Questo fornisce la regione di scorrimento, non i dati
delle righe, l'ordinamento o una seconda implementazione della paginazione.

Per confronti numerici su un intervallo condiviso in cui gli utenti di screen reader e i lettori
vedenti necessitano di valori esatti accanto agli indicatori visivi, `@omnitron-dev/prism/components/table`
(riesportato anche da `@omnitron-dev/prism/components` e dalla root) esporta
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

`ComparisonScale` renderizza una `<table>` nativa con intestazioni di riga, una traccia
SVG decorativa a dot-plot (`aria-hidden="true"`) e valori `<bdi>`. Ogni riga utilizza
una di quattro forme distintive per l'indicatore (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` viene posizionato all'inizio dell'intervallo, `null` renderizza `missingLabel` (predefinito
`'—'`) senza indicatore, mentre limiti non validi, ID duplicati, forme non supportate o
valori fuori intervallo sollevano un `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (riesportato anche
da `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` e `@omnitron-dev/prism`) fornisce una
tabella amministrativa con paginazione lato server, ordinamento e selezione basata su
`TableViewport`, con separazione esplicita dello stato di lettura in modo che righe obsolete e totali
prematuri non filtrino mai tra cambi di query o di autorizzazione.

| Stato | Prop | Comportamento renderizzato |
| --- | --- | --- |
| Prima lettura o cambio di ambito | `loading={true}` (ha precedenza su `refreshing`) | Imposta `aria-busy="true"` sulla tabella, renderizza un'etichetta `role="status"` (`loadingLabel`, predefinito `'Loading data…'`) all'esterno della tabella occupata, mostra righe skeleton con `aria-hidden` e nasconde le righe precedenti, `loadError`, `renderExpanded`, `bulkActions` e `TablePagination` (sopprimendo totali prematuri `0–0 of 0`). |
| Aggiornamento della stessa pagina autorizzata | `refreshing={true}` con `data` confermato (`loading={false}`) | Imposta `aria-busy="true"`, annuncia `refreshingLabel` (predefinito `'Refreshing data…'`, che va a capo in modo pulito su viewport stretti) all'esterno della tabella, mantiene visibili in sola lettura le righe correnti e l'intervallo, disabilita ordinamento, selezione, navigazione da tastiera di `TableViewport` e paginazione (chiudendo immediatamente qualsiasi menu di righe per pagina aperto in un portal tramite `<TablePagination key={busy ? 'pending' : 'ready'}>`), nasconde `bulkActions` e `loadError` parziale, imposta `inert` su `<tbody>`, renderizza le righe di dettaglio espanse come elementi fratelli piatti `<TableRow key="detail:...">` (così l'espansione, la compressione o l'ordinamento delle righe preservano i controlli con focus e le modifiche non salvate senza rimontare la riga principale), parcheggia il focus da tastiera da una riga con chiave, da una riga di dettaglio espansa con chiave (`rowKey` o `row.id != null` / `data-keyed`, mantenendo le righe interattive a `tabIndex={-1}`), da un controllo d'intestazione disabilitato (`<StyledTableHead>`) o da un'azione massiva in scomparsa su `TableViewport` (`[role="region"]`) — lasciando invece il ripristino del focus ai dialoghi in portal aperti dalle azioni massive — e ripristina il focus su quell'esatto nodo DOM dopo un aggiornamento completato correttamente (annullando il ripristino in caso di cambi di paginazione/ordinamento, interazione dell'utente o riga mancante), e blocca gli eventi di puntatore, click, modifica, invio e attivazione da tastiera provenienti dai **portal React** all'interno delle celle o delle righe espanse (lasciando attivi `Tab` ed `Escape` per lo spostamento del focus e la chiusura). |
| Aggiornamento senza righe utilizzabili | `refreshing={true}` con `data={[]}` | Renderizza solo lo stato `refreshingLabel` e gli skeleton con `aria-hidden`; nasconde `emptyMessage`, `loadError`, paginazione e `Previous page`. |
| Query confermata vuota | `data={[]}`, `total={0}`, `!loading && !refreshing`, nessun `loadError` | Renderizza `<EmptyIcon />` e `emptyMessage` (`role="status"`), senza intervallo di paginazione e con intestazioni di ordinamento semplici non interattive. |
| Pagina successiva vuota | `data={[]}`, `total > 0`, `!loading && !refreshing`, nessun `loadError` | Annuncia `paginationLabels.emptyPage` (predefinito `'No rows on this page'`) e renderizza un pulsante focalizzabile `Previous page` (`paginationLabels.previousPage`) quando `page > 0` senza un intervallo fuorviante. |
| Lettura non riuscita | `loadError` non vuoto, `!loading && !refreshing` | Con `data={[]}`: mostra `loadErrorLabels.empty` (`'Could not load this data'`) + dettaglio dell'errore, sopprime `emptyMessage` e paginazione, e mantiene abilitato `Previous page` quando `page > 0`. Con `data.length > 0`: renderizza un banner di avviso (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) sopra le righe esistenti. |

`AdminDataTable` non mantiene alcuna cache interna delle pagine precedenti. Passa `viewportRef`
(`Ref<HTMLDivElement>`) per fare riferimento alla regione di scorrimento persistente `TableViewport`
(esclusa la paginazione) attraverso gli stati di caricamento, aggiornamento, vuoto ed errore —
ad esempio, come `fallbackFocusRef` di un overlay quando la riga di apertura lascia la
tabella mentre un drawer di dettaglio è aperto. All'interno di un `TableViewport` scorrevole
orizzontalmente, i controlli `:focus-visible` (`button`, `a[href]`,
`[role="button"]`) il cui riquadro o anello di focus viene tagliato su uno dei due bordi orizzontali
scorrono orizzontalmente nella vista (`behavior: 'instant'`, sia in LTR sia in RTL)
senza far scorrere la pagina o spostare nuovamente il focus (saltato durante il ripristino
programmatico del focus post-aggiornamento). La sua barra degli strumenti per le azioni massive usa il wrapping flessibile con
`marginInlineEnd: 'auto'` sul conteggio selezionato e `scrollMarginBlock: '6px'`
sui controlli della barra delle azioni massive e della paginazione, in modo che le azioni massive vadano a capo in modo pulito in
LTR e RTL a `320px` e al 200% di dimensione del testo senza tagliare gli anelli di focus; inoltre,
azzerare la selezione, eliminare tutte le righe o aggiornare restituisce il focus da un pulsante
di azione massiva rimosso a `TableViewport`, a meno che il focus non si sia spostato altrove. Il
controllo di paginazione nasconde il selettore della dimensione pagina quando `onPageSizeChange` viene omesso,
deduplica il `pageSize` attivo, reimposta il focus del menu alla riapertura, chiude i menu
della dimensione pagina aperti se una lettura li interrompe, parcheggia su `TableViewport`
il focus della paginazione avviata da tastiera mentre `busy`/`loading` è attivo, e ripristina il focus sul
pulsante di paginazione corrispondente una volta arrivata la pagina richiesta (oppure sul pulsante
**Previous page** della pagina vuota quando una pagina successiva diventa vuota). Abilita
`refreshing` **solo** quando utente autenticato, permessi, workspace,
filtri, ordinamento e pagina restano invariati. Ogni volta che uno qualsiasi di questi cambia, azzera
i precedenti `data`, `total`, `selectedKeys`, i menu di riga aperti e `loadError`, imposta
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

Wrapper per ApexCharts con impostazioni predefinite sensibili al tema.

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

`useChart` fonde i tuoi override nelle impostazioni predefinite a tema Prism
(colori, griglie, tooltip, font). Passa sempre attraverso questo hook
invece di passare opzioni ApexCharts grezze — mantiene il theming
coerente.

Il punto di ingresso autonomo `components/chart` mantiene i grafici fuori dal
barrel principale dei componenti di un'applicazione. La libreria di plotting viene caricata in modo lazy. Le altezze numeriche riservano lo spazio
del grafico durante il caricamento; il wrapper può restringersi all'interno di workspace flex/grid.
Tooltip e legende ereditano il tema attivo, inclusi i prefissi di variabili CSS
personalizzati. `prefers-reduced-motion` disabilita le animazioni anche se il chiamante le abilita.

Per le serie temporali operative, usa linee rette, unità esplicite ed etichette temporali locali/UTC.
`ChartSeries` accetta `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` e
`Array<{ x: string | number; y: [number, number] | null }>` (per gli intervalli `rangeBar` e
`rangeArea`, mentre `number[]` di primo livello rimane numerico per i grafici pie/donut).
Usa `null` (`y: null`) per i campioni mancanti; non sostituire con zero né collegare
interruzioni lunghe. Fornisci un nome accessibile (`role="img"`, `aria-label`) e un'alternativa
tabellare quando i valori esatti contano. I controlli di selezione devono essere normali
pulsanti azionabili da tastiera all'esterno dell'immagine. `ChartLegends` manda a capo le etichette lunghe.

Valori `type` supportati: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Non esiste il tipo `column` — usa `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="it" />

Le slide vengono passate come **children** (non tramite una prop `slides` di tipo array):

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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="it" />

Gestisci lo stato di apertura e indice con `useLightbox`, poi espandi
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
contatore, pulsanti opzionali di download e condivisione.

### Selettore di punti su mappa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="it" />

Scegli un punto sul layer GeoJSON locale, sposta la mappa o azzera la selezione. L'esempio viene eseguito con il map worker incluso nel pacchetto e i propri dati.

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

Aggiunge: contenitore con rapporto d'aspetto tramite `ratio` (nessun layout shift),
fallback in caso di errore (URL `fallbackSrc` oppure un ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderizzato anche quando
viene mostrato `fallback` o quando `src`/`srcSet` sono vuoti),
lazy-load per impostazione predefinita (disabilitabile con `disableLazy`) e un
`placeholder` opzionale durante il caricamento. (`ratio` è il nome della prop — non
`aspectRatio`.) Gli aggiornamenti della sorgente (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) fanno avanzare una generazione di render interna che rimonta in modo sincrono
l'`<img>` sottostante e ignora le callback `onLoad`/`onError` obsolete provenienti da
richieste superate, evitando flash di pixel obsoleti durante transizioni rapide `A → B → A`.

Per superfici interattive di caricamento/modifica di avatar o banner, importa `<ImageAction>`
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

`ImageAction` racchiude `<Image>` in un unico `ButtonBase` accessibile con una
`CameraIcon` centrata (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); mantieni eventuali azioni di rimozione come
pulsanti fratelli anziché annidare elementi interattivi al suo interno.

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
i tag in modo proporzionale a `postCount`. `variant="list"` renderizza invece
una lista ordinata per rango. `onTagClick` riceve l'oggetto tag completo.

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
| `heading` | `string` | — | Intestazione della pagina sopra le breadcrumb |
| `activeLast` | `boolean` | `false` | Mantiene cliccabile l'ultimo elemento |
| `backHref` | `string` | — | Mostra una freccia indietro prima dell'intestazione |
| `action` | `ReactNode` | — | Slot per azioni sul lato destro |
| `linkComponent` | `ElementType` | — | `Link` del router per la navigazione client-side |

Passa `linkComponent` (es. `Link` di react-router) per mantenere
i link delle breadcrumb lato client. Assegna destinazioni reali agli elementi antenati e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. I link Indietro, breadcrumb e di overflow compattato impongono una dimensione minima dell'area interattiva di `24 × 24` px. Questo sito include la correzione di Prism che mantiene leggibili entrambi i livelli nel tema attivo prima dell'hydration.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione — passa `items` (un array `MenuItemDef[]`) e
gestisci lo stato di apertura/ancoraggio con l'hook `useMenu`. Non esistono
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

Forma degli elementi: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
È esportata anche una variante `<ContextMenu>` per i menu contestuali con tasto destro.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Dropdown multi-colonna per siti con navigazione profonda. È
guidato dalla configurazione — passa un array `data` (non esiste un componente figlio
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

Schede compatte per hub di navigazione. `<NavCard>` naviga tramite
`to` + `linkComponent` (non `href`); `icon` è un `ReactNode`.
`<NavCardGrid>` manda a capo automaticamente in base a `minTileWidth` (non a un conteggio
fisso `columns`):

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

Guidato da una prop `data` — un array di sezioni, ciascuna con un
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

Passa direttamente elementi icona React, oppure passa chiavi icona di tipo stringa insieme a una mappa
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (senza
`render.navIcon`, le chiavi stringa vengono renderizzate come testo letterale).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sono le varianti di layout esplicite.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="it" />

Barra di caricamento in cima alla pagina — visibile durante le transizioni di rotta. Forniscile
il `pathname` corrente (e opzionalmente `search`) dal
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

Orizzontale per impostazione predefinita; passa `orientation="vertical"` per uno stepper
laterale. `StepperActions` + `useStepper` gestiscono il collegamento di avanti/indietro/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Puoi passare un array `tabs`
di `{ value, label, content }`, oppure comporre figli `<TabPanel>`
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
serve all'esterno del componente. Gli override del tema `MuiTab` di Prism applicano un contorno
di focus da tastiera interno (`outlineOffset: -4`) su `:focus-visible` /
`.Mui-focusVisible` affinché gli anelli di focus restino visibili senza tagli all'interno delle barre delle schede scorrevoli
(`.MuiTabs-scroller`) su entrambi i bordi senza alterare le aree cliccabili.

Le schede non controllate selezionano un elemento abilitato. Se ogni elemento è disabilitato, non c'è alcun
pannello attivo. Anche le schede controllate il cui `value` è mancante o disabilitato lasciano inattivi tutti
i pannelli inline. Per un'anteprima in sola lettura o una vista in attesa di hydration,
mantieni la selezione nello stato controllato `value` e `onChange` renderizzando
il contenuto iniziale all'esterno della barra delle schede disabilitata (oppure tramite un `panelId` esterno);
l'abilitazione delle schede attiverà poi tale selezione. Passa `panelId` su un `TabItem` per collegare una scheda a un pannello esterno quando
`content` è omesso, e imposta `compactBelow` (`Breakpoint | number`) per misurare
lo slot flex della barra delle schede (escluso `action`) tramite `ResizeObserver` e passare
a un `NativeSelect` sotto la soglia — trasferendo il focus in modo pulito al cambio di modalità,
preservando la selezione senza emettere `onChange` e impostando il ruolo dei pannelli
su `role="region"` (le schede chiudibili restano schede a qualsiasi larghezza).

Per schede chiudibili singolarmente, imposta `closable: true` su ciascun elemento e fornisci
`onClose(value)`. L'icona di chiusura fa parte della scheda e **Canc** (Delete) richiede
la chiusura quando la scheda ha il focus. Il clic su chiudi non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui
figli `TabPanel`. La chiusura è una richiesta: il chiamante gestisce conferma e
rimozione, oltre alla selezione in modalità controllata. Il focus si sposta sulla scheda disponibile
successiva dopo la rimozione, o sulla scheda precedente quando si chiude l'ultima — solo se
il focus è rimasto sulla scheda in chiusura o su `document.body`. Spostare il focus altrove
(o annullare una chiusura differita) annulla il ripristino del focus in sospeso così che una
rimozione successiva non sottragga mai il focus. Quando tutte le schede
vengono rimosse, il chiamante deve spostare il focus sul controllo di creazione o su un'altra azione
logica successiva. Per impostazione predefinita, le schede restano non chiudibili.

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

Avvolgi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni regione tracciata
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

(Questo reimposta lo scorrimento alla navigazione — non è un pulsante flottante
"torna su". Per quello, vedi l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stile cross-browser dello scorrimento nativo. Con un puntatore preciso, il cursore (thumb) è
trasparente a riposo e compare al passaggio del mouse sul contenitore o al focus da tastiera al suo interno.
La visibilità non modifica le dimensioni dello scrollport. L'input touch e la modalità forced-colors
mantengono visibili e utilizzabili i controlli nativi.

`autoHide` è impostato a `true` per default; imposta `autoHide={false}` per un cursore persistente.
`hideScrollbar` continua a nascondere esplicitamente la barra preservando lo scorrimento.
La baseline CSS condivisa applica lo stesso comportamento alle regioni con overflow annidate.

## Input e form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="it" />

`Field` è un **namespace** di input integrati con react-hook-form —
si utilizza `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, ecc.,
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

Ogni campo di testo estende le prop di `TextField` di MUI con in più:

| Prop | Tipo | Note |
| ---- | ---- | ---- |
| `name` | `string` | Associa al campo di react-hook-form (obbligatorio) |
| `rules` | `RegisterOptions` | Regole di validazione react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da `TextField` di MUI |

Quando si racchiude il form in [`<SchemaProvider>`](./forms.md), i messaggi dello schema Zod fluiscono nei campi (con supporto i18n); `rules` sovrascrive le regole per singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato o categoria (non un `<label>` di form HTML). Usa `color` + `variant` per le pillole di stato; `StatusLabel` e `BooleanLabel` sono preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

L'entry point isolato è `@omnitron-dev/prism/components/label`. Le varianti sono
`soft` (predefinita), `filled`, `outlined` e `inverted`. Le etichette `soft` colorate
misurano il contrasto rispetto al loro riempimento traslucido composto sulla superficie
`paper` del tema, anziché sul solo colore `paper`. Selezionano un tono con un
contrasto di almeno 4.5:1 per il testo piccolo, utilizzando la scala tonale estesa di Prism quando
necessario. Questo gestisce anche i preset con ruoli tonali invertiti in dark mode. Le etichette
`inverted` usano la propria superficie bianca per il confronto.

I colori restano vincolati alle variabili CSS del tema e al prefisso personalizzato. Le palette MUI
semplici prive di un tono adatto, o i colori di brand che possono essere risolti solo dal
browser, ripiegano sul testo semantico. `sx` può sovrascrivere la presentazione;
quando si modifica il colore della superficie o del testo, verificare il contrasto risultante. Mantenere uno
stato scritto accanto al colore e usare dimensioni di testo leggibili all'interno delle
visualizzazioni scalate.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="it" />

Input di ricerca con debounce e pulsante per svuotare il campo:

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

Quando `debounce > 0`, `onChange` viene attivato dopo il numero specificato di ms da quando
l'utente smette di digitare (riceve la stringa grezza) — evita di dover collegare
`useDebounce` in ogni punto di chiamata. È integrato un pulsante per svuotare il campo.
`aria-label` assegna un nome all'input indipendentemente dal suo placeholder;
`clearTooltip` assegna un nome al pulsante di pulizia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo gestita dall'hook
`useDateRangePicker` — passa le proprietà restituite dall'hook tramite spread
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
`translations` per localizzare la finestra di dialogo (inclusi `loading`, `loadError` e
`retry` per il bundle `@mui/x-date-pickers` caricato su richiesta alla prima apertura
della finestra — Escape e Annulla restano abilitati durante il caricamento, Applica attende
il caricamento e la validazione dei campi, e un errore di caricamento mostra un banner
`role="alert"` con un controllo Riprova). È esportato anche un `<DateRangeInput>` (il
form inline a due campi, che apre la finestra di dialogo con Invio o Spazio e sincronizza gli aggiornamenti esterni di
`startDate`/`endDate` anche durante il caricamento).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per input di tipo "quanto tempo" (TTL, timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinito):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` riceve un `number | null` (secondi). Le quantità personalizzate richiedono un numero
intero compreso tra `1..9999` (`/^\d+$/`); bozze vuote, zero, negative, decimali, in notazione scientifica o
fuori intervallo restano non valide senza emettere `onChange` — né la perdita del focus
né il cambio dell'unità di tempo ripristinano un vecchio valore valido. Le bozze non valide mostrano un
messaggio visibile `role="alert"` collegato tramite `aria-describedby`, impostano la validità dei vincoli
nativa tramite `setCustomValidity` (bloccando l'invio del form su
`Enter`) e notificano `onValidityChange?: (valid: boolean) => void` in modo sincrono
così che i form e le finestre di dialogo genitori possano disabilitare la conferma quando è `false`. Gli aggiornamenti
restituiti dal genitore mantengono modificabile la modalità personalizzata anche quando i secondi corrispondono a un preset,
mentre una modifica esterna di `value` sostituisce la bozza senza arrotondare i
valori non rappresentabili (ad esempio, `1.5` ore mostra `1.5` e segnala
`onValidityChange(false)` finché non viene corretto o sostituito da un preset).

Il selettore dell'unità utilizza il componente `Select` con ripristino del focus di Prism (così annullare con
`Escape` e riaprire ripristina il roving focus sull'opzione attiva) con dimensionamento reattivo
`min(...)` e `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'` affinché
le etichette delle unità tradotte lunghe e i messaggi di validazione `role="alert"` vadano a capo in modo pulito
a `320px` e al 200% della dimensione del testo senza overflow orizzontale. Il gruppo dei
preset porta `aria-label={labels?.title ?? 'Duration'}`, e il wrapping flex basato su `rem`
mantiene i controlli non troncati. Passa `labels`
(`DurationPickerLabels`) per localizzare le didascalie dei preset (`presets`), le stringhe delle unità
personalizzate (`hours`, `days`, `weeks`, `months`), i nomi accessibili dei campi
(`amount`, `unit`) e il messaggio di validazione (`invalidAmount`, predefinito
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="it" />

Dropdown dei paesi ISO 3166 con bandiere + ricerca. È
**privo di asset** — il consumer fornisce l'elenco `options` (e
opzionalmente un resolver `getFlagSrc`); Prism non include alcun dato
sui paesi:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Valore e modifica sono il codice ISO 3166-1 alpha-2 in minuscolo (passa `null` per svuotare,
e opzionalmente `worldwideValue` / `worldwideLabel` per un'opzione globale). All'interno
del selettore, ogni nome di paese viene annunciato **una sola volta** dal valore del campo e dal
testo visibile dell'opzione (i wrapper di bandiera e globo hanno `aria-hidden="true"` con
`alt=""`), le etichette delle opzioni vanno a capo in modo pulito (`overflowWrap: 'anywhere'`) a `320px`
e al 200% della dimensione del testo, e le didascalie dei codici ISO usano il contrasto `text.secondary`.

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

Le modifiche vengono consegnate in modo sincrono sulla transazione dell'editor; applica il debounce a salvataggi costosi o anteprime nell'host, non alla bozza autorevole.
Gli elementi della toolbar disabilitati inoltrano `disabled` direttamente a `ButtonBase` così che
i comandi non disponibili vengano saltati nella navigazione con Tab e non possano attivarsi;
`useToolbarState` valuta `canUndo` e `canRedo` in modo indipendente affinché uno stack di
annullamento vuoto non disabiliti mai la ripetizione (redo).

Per bundle più piccoli quando una route non necessita di syntax highlighting o modifica:

- Importa `Editor` da `@omnitron-dev/prism/components/editor/plain` per avere gli
  stessi preset della toolbar e blocchi di codice semplici modificabili (preservando l'attributo
  del linguaggio del blocco di codice) senza includere le grammatiche lowlight o il selettore
  del linguaggio.
- Importa `TipTapRenderer` e `registerTipTapNode` da
  `@omnitron-dev/prism/components/tiptap-renderer` per la visualizzazione in sola lettura
  senza includere le dipendenze dell'editor.

Il formato di archiviazione è il documento JSON di TipTap — portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text, più sicuro dell'HTML grezzo.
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
`markdownComponents` e `routerLinkComponent` (passa un
`Link` compatibile con il router per mantenere client-side i collegamenti interni).

Quando si renderizzano Markdown e HTML sanitizzato senza grammatiche di syntax highlighting,
importa `MarkdownView` (con `MarkdownProps`) da
`@omnitron-dev/prism/components/markdown-view` — esegue `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizzati e supporta `embeddedMedia="text"`
e il flag opzionale `math` (caricando KaTeX in modo lazy insieme a
`@omnitron-dev/prism/components/research/styles.css` per `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` e blocchi delimitati `math`/`latex`/`tex`, proteggendo al contempo
valori monetari come `\$5` e copiando TeX pulito negli appunti),
omettendo `rehype-highlight` (`Markdown` in `content-renderer` avvolge
`MarkdownView` con il syntax highlighting e condivide la stessa prop `math`).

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
shortcut?, onSelect }`. Effettua una ricerca fuzzy su title + keywords; tasti
freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Barra degli strumenti per filtri sopra le tabelle admin — tipi di filtro `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Lo stato è centralizzato: dichiara `filters` (un
`FilterConfig[]`), mantieni un singolo oggetto `values` e aggiorna tramite
un'unica `onChange`:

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
da `@omnitron-dev/prism/components/admin-filters/status-chip` per mantenere
l'intera barra dei filtri e il barrel delle icone fuori dal chunk di una route). Passa
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) su
`AdminDataTable` per localizzare le checkbox di selezione riga e gli annunci di selezione.
(Non esiste un export `<AdminFilters>` né una funzione
integrata per salvare come vista.) I controlli vanno a capo entro la larghezza disponibile. Un filtro `search`
si espande per utilizzare lo spazio libero; i controlli `select` e di intervallo si riducono prima di poter
causare overflow. Usa un solo campo di ricerca con debounce per toolbar — le modifiche in sospeso con debounce
sono associate al rispettivo `searchKey`, quindi cambiare campo di ricerca, ricevere
aggiornamenti esterni di `values` o chiamare reset annulla immediatamente le modifiche in sospeso obsolete,
gli invii restituiti lasciano intatti i caratteri digitati più di recente, e l'attivazione unisce
i valori più recenti dei filtri non di ricerca senza riavviare il timer di debounce su
render dei filtri non correlati.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli numerici memorizzano `<key>Min` e
`<key>Max`. L'aggiornamento di un intervallo di date emette entrambi gli estremi in un'unica `onChange`, preservando
gli altri valori dei filtri. Passa `dateRangeTranslations` e
`dateRangePickerTranslations` su `<FilterToolbar>` per localizzare gli input `date-range`
e i popover del calendario; un `placeholder` per singolo filtro su una voce `date-range`
sovrascrive il placeholder condiviso dell'intervallo di date. I chip di attivazione `boolean` espongono
`aria-pressed` e vanno a capo in modo pulito tramite `multilineChipSx` (`minHeight: '2rem'`),
mentre i filtri `number-range` renderizzano un `<fieldset>`/`<legend>` semantico con una
griglia auto-fit di campi `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) che restano leggibili a `320px` e al 200% della dimensione del testo. Un intervallo parziale,
incluso lo zero numerico, conta come attivo e può essere reimpostato. `onReset` consente
all'host di ripristinare i propri valori predefiniti.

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
- `temporary` (predefinito) — si sovrappone al contenuto, si chiude al clic sul backdrop
- `persistent` — spinge il contenuto
- `permanent` — sempre visibile

I drawer temporanei impostano automaticamente `aria-labelledby` sull'intestazione `title`
visibile, a meno che non vengano forniti `PaperProps['aria-label']` o
`PaperProps['aria-labelledby']`. Passa `closeLabel` (predefinito `'Close drawer'`) per
localizzare il pulsante di chiusura `44×44` nell'intestazione; `transitionDuration={0}` viene
applicato automaticamente quando `prefers-reduced-motion: reduce` è attivo. Passa
`returnFocusRef` e `fallbackFocusRef` (un singolo ref oppure un array ordinato di ref
come `[viewportRef, searchRef]`) per delegare il ripristino del focus alla chiusura
a `useOverlayFocusReturn`, che verifica la visibilità rispetto a
`visualViewport`, agli antenati con scorrimento con clipping e agli elementi fratelli sovrapposti prima di
scegliere il primo target visibile.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Un contenitore di contenuti a impilamento verticale (`gap` coerente tra le sezioni,
`fill` opzionale). **Non** renderizza un'intestazione con titolo o
breadcrumb — componi `<Breadcrumbs>` + un'intestazione sopra di esso oppure usa un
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
corrente. Assegna a ogni pagina un ID stabile e un `href` in modo che possa essere aperta in un'altra scheda.
Passa l'ID della pagina corrente come `activeId`. Per un capitolo che si limita a raggruppare argomenti,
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

Con un layout statico Lumen, `DocSidebar` registra automaticamente l'inizializzatore per
la pagina corrente. Un indice personalizzato può adottare lo stesso comportamento.
Posiziona la sua radice **all'interno** di un `nav` o `aside` scorrevole. Usa un
titolo stabile e un ID stabile per il primo elemento sia sul server sia sul client.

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

Lumen raccoglie un solo inizializzatore per documento. Rispetta il focus da tastiera,
i target di frammento nella barra laterale e lo scorrimento manuale del lettore. L'hook
lato server restituisce un oggetto vuoto in assenza di un renderer che raccoglie gli inizializzatori o quando
è disabilitato. Con gli script disabilitati, il collegamento corrente rimane evidenziato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non
esiste un figlio `<Accordion.Item>`). Consente l'apertura di un solo pannello per impostazione predefinita; passa
`multiple` per consentire l'apertura simultanea di più pannelli:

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
Viene esportato anche un wrapper di utilità `<SimpleAccordion>`, che assegna
`id` deterministici basati su `useId()` e `aria-controls` su `AccordionSummary`,
mantenendo intatto qualsiasi `id` esterno per il deep-linking tra SSR e hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con
bordo a gradiente animato — e `MotionLazy`, un provider che
carica in modo lazy le funzionalità di framer-motion (non esiste un wrapper di ingresso
generico `<Animate type="fade-up">`):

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
`currentColor` per impostazione predefinita — passa qualsiasi colore CSS, ad es. un token
del tema tramite `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Ti permette di colorare le icone senza dover esportare copie separate per ogni colore.

### Drawer delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Drawer delle impostazioni in-app (modalità del tema, layout, preset di colore).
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
da `@omnitron-dev/prism/state`) — persistito in localStorage. Passa `labels`
su `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) per localizzare l'intestazione
del drawer (collegata a `aria-labelledby` del paper), i controlli del pannello e i nomi delle modalità del tema.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed di modifiche (non esiste un singolo componente `<Changelog>` —
componi un `<ChangelogTimeline>` con figli `<ChangelogEntry>`):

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

## Accessibilità — trasversale al catalogo {#accessibility--across-the-catalog}

Ogni componente interattivo:

- **Gestione del focus** — `useFocusTrap` in modali/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) alla chiusura.
- **Navigazione da tastiera** — supporto completo per menu, schede,
  stepper, command palette e lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — helper di stile `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) per pulsanti con sole icone
  e indicatori con stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti / input / select ereditano la base di accessibilità
di MUI v9, conforme a WCAG 2.1 AA in modo predefinito.

## Ref (React 19) {#refs-react-19}

Ogni componente Prism espone il proprio elemento DOM sottostante tramite
la prop standard `ref`. React 19 instrada `ref` direttamente attraverso
le prop — non c'è **alcun wrapper `forwardRef`** da attraversare
e nemmeno i punti di chiamata lato consumer necessitano di `React.forwardRef`.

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
dell'handle tramite un campo `ref?: Ref<HandleType>` nella propria interfaccia delle prop
— stessa ergonomia lato chiamata, senza alcun boilerplate `useImperativeHandle`
lato consumer.

## Slot prop di MUI v9 {#mui-v9-slot-props}

Per i componenti dotati di slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funzionano ancora per retrocompatibilità, ma emettono un avviso di deprecazione
in modalità sviluppo di MUI v9 — migra a `slotProps={{ input: { … } }}`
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

Usa il barrel dei componenti per i controlli elencati di seguito. L'[indice dei pacchetti](../../reference/api-index.mdx) elenca gli entry point dedicati per funzionalità più estese, come la mappa e l'editor di ricerca.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Altri elementi esportati {#also-exported}

Questi componenti sono esportati da `@omnitron-dev/prism/components` e non avevano una voce
dedicata qui. Sono elencati con le loro firme reali anziché con esempi inventati — ciò
che mancava era semplicemente segnalarne l'esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Che cos'è |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista con finestra virtuale su `@tanstack/react-virtual`. Misura le righe man mano che vengono montate, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. Mantieni `getKey` stabile e passa un nuovo array `items` al riordino in modo che le misurazioni memorizzate nella cache delle righe sopravvivano agli scorrimenti e ai render del padre non correlati. Imposta `maxHeight` quando il padre non ha un'altezza vincolata, ad es. all'interno di un Dialog (applica `contain: 'content'` anziché `'strict'` in modo che le viewport con altezza automatica restino visibili). `onEndReached` misura la distanza effettiva di scorrimento rispetto a `loadMoreThreshold` e si attiva una volta per visita alla soglia (e di nuovo quando una coda accodata rimane nell'intervallo) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ogni figlio diretto in una cella della griglia |
| `ContentRoot` | `div` stilizzato | Il contenitore tipografico in cui il renderer di contenuti effettua il rendering |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione dei documenti](#doclayout) con una barra compatta opzionale |

### Contenuti {#content}

| Componente | Firma | Che cos'è |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` e `content-renderer`) aggiunge l'evidenziazione della sintassi; `MarkdownView` è esportato **solo** da `@omnitron-dev/prism/components/markdown-view` (non da `@omnitron-dev/prism/components`) e renderizza Markdown + HTML sanificati senza grammatiche di evidenziazione; entrambi accettano `math` per KaTeX caricato in modo lazy |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set senza caricare il dataset del picker (sottopercorso autonomo `@omnitron-dev/prism/components/emoji`; lo stato di errore dell'SVG Twemoji resta isolato per singolo glifo `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Bandiera di un paese usata da `CountrySelect` / `Field.CountrySelect`. Per l'uso autonomo, imposta un `alt` localizzato (omettendolo si ricade su `code` in maiuscolo, mentre `alt=""` esplicito mantiene l'icona decorativa anche in presenza di `code`); se `src` è assente o non riesce a caricarsi, una bandiera con nome mantiene `role="img"` e `aria-label` sullo `<span>` di fallback con un SVG a globo `aria-hidden="true" focusable="false"`, e la modifica di `src` reimposta lo stato di errore |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che ripiega su un'icona quando la sorgente non si carica |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Che cos'è |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso inserito nel flusso della pagina anziché al bordo della pagina. Per gli errori dei form consulta le regole in [Form](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza provider — per una superficie che non ha un `<PrismProvider>` al di sopra |
| `CustomPopover` | `{ … }` | Il popover per cui è progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con contatore degli elementi eccedenti |

### Grafici {#charts}

| Componente | Firma | Che cos'è |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Righe della legenda, utilizzabili separatamente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton con la forma di un grafico |

### Componenti interni di navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti da cui sono
assemblati — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate affinché un progetto possa costruire una struttura di navigazione non coperta dai quattro
preset. Ricorri a esse solo in quel caso; i preset integrano già il comportamento di
accessibilità.

### Altro {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una pagina
dedicata: [Mappe](./maps.md). Gli input `Field.*` si trovano in [Form](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge una pipeline Markdown → documento tipizzato → React che preserva il sorgente (ed esporta il componente standalone `ResearchDiagram` con supporto a `embeddedMedia?: 'inline' | 'text'` per ammettere diagrammi di flusso rigorosamente solo testuali prima di caricare Mermaid, mantenendo i motori non-Mermaid come blocchi sorgente). Importare `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore Unicode stabili per le intestazioni, admonition, schede, KaTeX e diagrammi Mermaid in modalità strict. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura delle intestazioni e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usare `$...$` / `$$...$$` per le espressioni matematiche, un blocco delimitato `mermaid` per i diagrammi e un blocco delimitato `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati usano la sintassi delle direttive. I widget personalizzati sono normali componenti React di proprietà dell'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti o concedere accessi. I registri appartengono a ciascun documento, non a uno stato globale di processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti restano supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati rimangono inerti con diagnostica riferita al sorgente. I motori di diagrammi non supportati mantengono il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con trust disabilitato e con limiti di espansione e dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG renderizzato viene sanificato e visualizzato come immagine SVG isolata, preservando gli stili di layout senza inserire CSS controllato dal documento nella pagina. Gli elementi attivi e i link vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema vengono serializzati. I diagrammi si centrano fino alla loro larghezza naturale e si riducono al 75% sugli schermi stretti prima di scorrere orizzontalmente; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passare `sourceProfile="docusaurus"` quando si renderizzano contenuti che usano ancore esplicite `{#id}` per le intestazioni, link a frammenti con namespace e callout in stile Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati con due punti aggiuntivi, delimitatori di apertura letterali non abbinati, blocchi delimitati intatti dentro codice/matematica/HTML grezzo e callout immediatamente successivi a un commento HTML completo o a un semplice `<div>` appaiato). Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` da `@omnitron-dev/prism/components/markdown-view` supportano `embeddedMedia="text"` per mostrare le descrizioni delle immagini mantenendo cliccabili i link ordinari. I limiti su sorgente/AST/blocchi/archi vincolano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget di proprietà dell'host devono rispettare autonomamente le policy dell'host relative ad accessibilità, risorse, rete e permessi. Questo renderer fornisce la presentazione, non la verifica formale né la semantica delle dimostrazioni specifica del dominio. L'host detiene l'identità immutabile della revisione, la verifica del digest, l'autorizzazione e la pubblicazione. I blocchi sconosciuti o non riusciti preservano il sorgente invece di presentarsi come una verifica andata a buon fine.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi che utilizza Tiptap/ProseMirror e lo stesso contratto Markdown, matematico, di diagrammi e widget di `ResearchDocument`.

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

`initialSource` è intenzionalmente iniziale, non una stringa controllata a ogni pressione di tasto. Sostituire la `key` di React quando si carica un'altra edizione o si riconcilia esplicitamente un conflitto. `onChange` riceve uno `ResearchSnapshot` sincrono e immutabile (`format`, `blocks`, `getSource()`); un'operazione di salvataggio non attende un aggiornamento con debounce. Persistere il Markdown restituito, non il JSON interno di ProseMirror. L'host gestisce revisioni, autorizzazioni, richieste di salvataggio, conflitti e collaborazione.

| Prop | Scopo |
| ---- | ------- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene mantenuto per i blocchi non modificati. |
| `onChange` | Snapshot della transazione; conservare l'ultimo snapshot in un ref per evitare il rerendering dell'intera applicazione. |
| `ref` | `getSnapshot()`, `focus()` e `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, vincolato dal limite globale del parser di ricerca. |
| `labels`, `previewLabels` | Controlli dell'editor ed etichette condivise dell'anteprima scientifica. |
| `widgets` | Registro `ResearchWidgets` esplicito e con ambito delimitato. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra una barra laterale contestuale per il blocco (predefinito `true`). I comandi da tastiera restano disponibili anche quando è nascosta. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digitare `/` in un paragrafo vuoto per aprire la palette di inserimento. Intestazioni, elenchi, elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una struttura modificabile. Equazioni a blocco, diagrammi, widget registrati e sintassi non supportata preservano il sorgente come blocchi atomici con un'anteprima scientifica e una finestra di dialogo per il sorgente. La barra laterale contestuale offre l'inserimento e un menu del blocco sul blocco su cui si trova il cursore o selezionato. Trascinare l'impugnatura per riordinare; usare il menu sui dispositivi touch. Ctrl/Command + Alt + Su/Giù sposta il blocco corrente senza puntatore. Tutti e tre i percorsi condividono transazioni ProseMirror basate sull'identità, rifiutano identità obsolete e preservano il cursore all'interno di un paragrafo spostato. Ogni singola operazione sul blocco è un passaggio di annullamento indipendente, separato dalla digitazione adiacente. Le etichette `blockMenu` e `dragBlock` sono localizzabili. Per l'intero documento viene montata una sola barra laterale; il contenuto scientifico non viene copiato in un secondo albero DOM modificabile. Le modifiche all'intero documento e al sorgente del blocco sono operazioni esplicite. Il passaggio a `readOnly` chiude le finestre di dialogo di modifica aperte e blocca i comandi di transazione. Gli span di tabella non supportati e le operazioni oltre il budget vengono rifiutati, non appiattiti o troncati silenziosamente; se un filtro ProseMirror rifiuta una transazione di modifica del documento, del sorgente del blocco o di un link, l'editor solleva `source_rejected` e mantiene aperta la finestra di dialogo con l'input dell'utente intatto.

I blocchi non modificati preservano le interruzioni di riga e la sintassi originali. I blocchi supportati modificati vengono serializzati con l'escaping Markdown. Questa **non** è una garanzia di conservazione esatta al byte dopo ogni modifica: il trasferimento tramite appunti HTML può canonicalizzare il Markdown ordinario. Gli atomi delle formule, il sorgente scientifico opaco e la formattazione supportata vengono mantenuti. I link in stile riferimento, le tabelle allineate e i costrutti sconosciuti rimangono blocchi sorgente invece di essere approssimati in modo distruttivo. Gli ID dei blocchi di sessione non sono ID stabili di pubblicazione o citazione; mantenere l'identità immutabile dell'edizione e i localizzatori del sorgente nel modello dell'applicazione.

Le anteprime scientifiche vengono attivate in prossimità della viewport. React non esegue il rerendering del documento padre a ogni transazione; la serializzazione dei blocchi non modificati viene memorizzata nella cache per nodo ProseMirror immutabile. La serializzazione e la validazione strutturale hanno comunque costi proporzionali al documento, e le node view di React hanno un costo. Misurare la latenza di input del browser separatamente dal parsing o dalla serializzazione; non viene fornita alcuna garanzia di modifica a tempo costante o per dimensioni arbitrarie del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello dati è indipendente dalle coordinate dei nodi di React Flow. Una relazione è un nodo di prima classe con occorrenze di input e output ordinate e nominate; non viene appiattita in archi a coppie non correlati.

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

Il componente non certifica la relazione. È l'host a stabilire se rappresenti una citazione, un'ipotesi, una derivazione o un'altra relazione. I partecipanti ripetuti in ruoli diversi vengono preservati e i cicli sono consentiti. La validazione dell'input rifiuta identità duplicate e riferimenti pendenti. Gli ID di entità e relazioni hanno namespace indipendenti.

| Prop | Scopo |
| ---- | ------- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi visibili tra entità e relazioni; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di entità o relazioni, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non è una mutazione semantica del grafo. |
| `renderDetails` | Ispettore dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinita 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio della canvas tra le etichette di ruolo misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima del ritorno a capo, in unità canvas; predefinita 240. |
| `className`, `sx` | Stile e integrazione con il tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre uno spazio di lavoro accessibile a schermo intero la cui finestra di dialogo prende il proprio nome accessibile dal titolo visibile del grafo (`aria-labelledby`), mantenendo al contempo selezione e layout; Escape o Comprimi chiude la finestra di dialogo e ripristina il focus da tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). I controlli dell'indice accessibili da tastiera e una vista a elenco offrono alternative alla navigazione spaziale. Un intorno delimitato ammette una relazione solo insieme a tutti i suoi estremi. L'interfaccia utente segnala esplicitamente le relazioni omesse. Un grafo di grandi dimensioni inizia con un indice dal quale l'utente sceglie un intorno; l'assenza di un arco in quella vista non indica l'assenza di una relazione. Passare solo dati autorizzati: questo budget di presentazione non costituisce controllo degli accessi, limite di archiviazione né sostituto della paginazione lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento causale. Usare `entityNodeId` e `relationNodeId` quando si forniscono le coordinate.

Le etichette di ruolo condividono un unico livello di posizionamento misurato. Ogni occorrenza ordinata mantiene il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il riquadro renderizzato dell'etichetta, manda a capo i ruoli lunghi e posiziona i riquadri lontano da altre etichette e nodi. Le etichette spostate hanno una linea guida tratteggiata verso il punto medio del proprio percorso. Il posizionamento è deterministico rispetto alla geometria misurata; non garantisce un layout globalmente minimale né codifica alcuna priorità semantica tramite la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei nodi. Pan e zoom trasformano la stessa geometria del mondo. Il controllo di adattamento include le etichette al di fuori dei limiti dei nodi; le modifiche successive preservano la viewport dell'utente. Tutti gli archi ammessi rimangono montati in modo che il culling della viewport non possa scartare silenziosamente i ruoli o modificarne il posizionamento. `visibleBudget` limita comunque la proiezione di incidenza ammessa. Selezionare una linea per ispezionare la relativa relazione e l'elenco completo e ordinato delle sue porte; l'indice ricercabile rimane un'alternativa da tastiera. Usare `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph` per gestire la navigazione annidata degli intorni (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte del motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando
un secondo modello di documento incompatibile. BlockNote offre un'esperienza
a blocchi pronta all'uso su ProseMirror; Lexical fornisce un altro sistema di
stato dell'editor e di plugin; Slate/Plate, Milkdown, Editor.js e Quill offrono
contratti di integrazione differenti. Nessuno è automaticamente più veloce
per questo carico di lavoro. L'approccio scelto mantiene sotto un unico
contratto il design MUI gestito dall'host di Prism, la preservazione del Markdown
e il rendering scientifico. Le
[linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance)
di Tiptap hanno guidato le sottoscrizioni alle transazioni e il rendering React isolato.

React Flow è utilizzato per diagrammi di relazioni interattivi e ispezionabili.
Le sue [linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance)
orientano l'uso di componenti nodo stabili, proiezioni memoizzate e viste
delimitate. Renderer Canvas o WebGL come Cytoscape o Sigma restano scelte
possibili a livello di host per panoramiche aggregate dopo aver misurato la
scala effettiva. Il componente attuale non è un canvas illimitato da milioni di
nodi né un motore di ragionamento semantico. Entrambi i componenti supportano
etichette, dati, policy e registri di estensioni gestiti dall'applicazione;
nessuno dei due richiede uno specifico backend di dominio.

L'editor di ricerca di Prism è un'interfaccia implementata in modo indipendente
sul core open source Tiptap/ProseMirror. Non include il template Notion a
pagamento di Tiptap. Lo stile di interazione a blocchi non è un formato di
archiviazione né un modello di dimostrazione. Collaborazione in tempo reale,
identità persistenti dei blocchi, bozze offline, comandi semantici specifici
di dominio e verifica delle dimostrazioni richiedono protocolli host espliciti
e non sono implicati dai controlli dei blocchi. La suite di accettazione su
browser copre il trascinamento effettivo, lo spostamento da tastiera, i layout
scuri su schermi stretti, l'accessibilità e gli snapshot esatti del sorgente
serializzato. Un campione separato di digitazione su 2000 blocchi registra i
tempi da beforeinput al frame di animazione; si tratta di misurazioni
diagnostiche locali, non di valori INP sul campo né di una rivendicazione di
essere l'editor più veloce.

### Componenti esportati aggiuntivi {#additional-exported-components}

| Componente / helper | Entry point | Scopo |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selettore di emoji con ricerca (dataset da ~80 kB gz; importare tramite il relativo subpath per mantenerlo limitato alla route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer per singolo glifo emoji senza il catalogo di ricerca del selettore |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer Markdown + HTML sanitizzato senza grammatiche di syntax highlighting (supporta `math` per KaTeX con caricamento lazy) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Immagini con rapporto d'aspetto controllato e pulsanti di azione accessibili per avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campi modulo isolati per il caricamento di file senza selettori di data/ora o bundle dell'editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Stili riutilizzabili per bottom-sheet mobile sotto `sm` per `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper di stile opt-in per chip che permette l'a capo su etichette lunghe senza spazi mantenendo icone e controlli di eliminazione non compressi |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Blocco diagramma Mermaid autonomo con allowlist per diagrammi di flusso testuali `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Disposizione ordinata per priorità e senza sovrapposizioni delle etichette mappa attorno ai controlli MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Visualizzazione strutturata TipTap in sola lettura senza dipendenze dall'editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabella di confronto numerico accessibile su intervallo condiviso con forme SVG distinte |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra di paginazione accessibile a cursore opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservazione del focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Helper indipendenti dal server per la formattazione esatta di decimali e importi in criptovaluta (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory per monitoraggio aggiornamenti indipendente dal server, senza React né MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Barra orizzontale di elementi con scroll-snap CSS, `itemWidth` reattivo e frecce di scorrimento sensibili all'hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip di stato con conto alla rovescia sensibile alla locale che transita tra `later` → `soon` → `urgent` → `overdue` con un tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot di posizionamento comprimibile `tile`/`banner`/`compact` con stato di caricamento che preserva il layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper di stato per accordion controllato/non controllato |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trigger imperativo per error boundary e helper di parsing degli stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin Markdown per spoiler e helper di conversione HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitive ed estensioni personalizzabili per la toolbar di TipTap |

## Importazioni opt-in dei componenti {#opt-in-component-imports}

Console importa i propri componenti tramite entry point dedicati del pacchetto. Ogni entry dispone sia di JavaScript sia delle dichiarazioni nella build pubblicata, così le applicazioni possono utilizzare navigazione, feedback e tabelle dati senza caricare mappe o editor di testo avanzati.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti sono importabili in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oltre ai subpath dedicati per i fogli di stile `*/styles.css` per `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Usa `@omnitron-dev/prism/core` (o `@omnitron-dev/prism/core/ltr` per app esclusivamente LTR senza `stylis-plugin-rtl`) per `PrismProvider` e i suoi hook principali, `@omnitron-dev/prism/ui` per primitive leggere MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store, `@omnitron-dev/prism/netron` per RPC e guardie di autenticazione, e i moduli indipendenti dal server `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` quando si vogliono evitare dipendenze dall'interfaccia client. Il barrel radice rimane compatibile, ma le importazioni opt-in offrono a chi consuma il pacchetto un controllo più preciso sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — compositi a pagina intera costruiti dai componenti
- [Layout](./layouts.md) — componenti shell
- [Moduli](./forms.md) — `<Field>` + moduli guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — tutti i 55 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
