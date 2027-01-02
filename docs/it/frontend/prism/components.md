---
sidebar_position: 2
id: "it/frontend/prism/components"
slug: "/it/docs/frontend/prism/components"
title: "Catalogo dei componenti"
description: "Riferimento per singolo componente dei widget in Prism."
locale: "it"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Catalogo dei componenti {#components-catalog}

Scegli un'attività, prova l'esempio e apri **Source code** per ispezionare il codice TypeScript.
Il riferimento rimane disponibile anche con JavaScript disabilitato.

| Attività | Vai a |
| --- | --- |
| Spiegare un errore o mostrare l'avanzamento | [Stato e feedback](#status--feedback) |
| Offrire un ricaricamento senza perdere una bozza | [Avvisi di aggiornamento](#update-notices) |
| Presentare record | [Visualizzazione dati](#data-display) |
| Spostarsi tra le schermate | [Navigazione](#navigation) |
| Raccogliere input | [Moduli](#input--form) |
| Organizzare una pagina | [Utilità di layout](#layout--utility) o [layout di pagina](./layouts.md) |
| Assemblare uno spazio di lavoro per documenti | [Layout per documenti](#doclayout) o [spazi di lavoro di ricerca](./research.md) |

Usa i [blocchi](./blocks.md) per intere sezioni di schermata.
Verifica le [importazioni](#per-component-subpaths) e il [comportamento da tastiera](#accessibility--across-the-catalog)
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
| ---- | ---- | ----------- | ---- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Determina icona e colore |
| `title` | `ReactNode` | — | Riga iniziale in grassetto |
| `onClose` | `() => void` | — | Callback di chiusura (mostra il pulsante di chiusura solo quando `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visivo |
| `icon` | `ReactNode \| false` | (derivato) | Sovrascrittura (o `false` per nascondere) |
| `closable` | `boolean` | `false` | Mostra il pulsante di chiusura (necessario affinché `onClose` renderizzi un pulsante) |

**`<FormAlert>`** è il componente canonico per gli errori **inline** dei moduli:
toast e snackbar sono riservati agli eventi transitori in
background. Ha come valore predefinito `severity="error"`; passa il messaggio come
**children** (non esiste una prop `error`). Quando `autoScroll` è abilitato,
rispetta `prefers-reduced-motion: reduce` (usando `behavior: 'instant'` al posto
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

Mantieni montato l'editor quando arriva una nuova build. Crea un monitor per
applicazione e renderizza il relativo avviso sopra il router. Il reader appartiene alla
tua applicazione. In questo esempio il server pubblica `{ "version": "…" }`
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

Il reader sopra confronta solo gli ID delle build. Per la manutenzione, usa un endpoint
di stato attendibile che autorizzi o termini esplicitamente il blocco. Decidi come
visualizzare ogni stato prima di abilitare una risposta bloccante.

| Snapshot | Cosa vede l'utente | Quando cambia |
| --- | --- | --- |
| `current` | Nessun avviso | Anche lo snapshot iniziale del server, prima della prima lettura. |
| `scheduled` | Un annuncio non bloccante | Un valore opzionale `checkAt` in millisecondi epoch richiede un'altra lettura. Raggiungerlo non può avviare un blocco. |
| `holding` | Una modale con `title` obbligatorio | Uno stato verificato oppure `updates.hold(data)` dopo un rifiuto di manutenzione autenticato. |
| `unconfirmed` | L'avviso bloccante rimane aperto | Una lettura non è riuscita o la connettività è andata persa durante il blocco. Offri `updates.refresh()`. |
| `available` / `load-error` | Un avviso non bloccante con l'azione fornita | Una build diversa o un errore di preload di Vite. Un errore di risorsa da solo non può dimostrare un aggiornamento. |

`useUpdateMonitor` avvia e rilascia l'observer insieme al proprio componente.
Gli intervalli predefiniti sono di 60 secondi normalmente e di 5 secondi durante un blocco.
Le letture vanno in timeout dopo 5 secondi. Le schede nascoste o offline interrompono il polling e
ricontrollano al ritorno. Una lettura non riuscita da sola non può rimuovere un blocco. Mantieni il
modulo montato dietro la modale. Il tasto Escape e i clic sullo sfondo non possono chiuderla.
Il monitor non ricarica mai la scheda né riprova un'operazione dell'utente.
Per inizializzare il monitor in un modulo di bootstrap iniziale o in codice indipendente dal server
senza includere React o MUI, importa `createUpdateMonitor` (e i suoi tipi
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
da `@omnitron-dev/prism/update-monitor`: esporta esattamente la stessa factory
di `@omnitron-dev/prism/components/alert` mantenendo `useUpdateMonitor` e
`UpdateNotice` nell'entry point UI.
Vedi come [Console gestisce una rotta fallita](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` esporta anche `<NotificationCenter>`, una
finestra di dialogo per le notifiche accessibile da tastiera, usata da Console e dagli spazi
di lavoro di ricerca collaborativa. L'apertura della finestra non contrassegna mai automaticamente gli elementi come letti;
l'host fornisce gli elementi autorizzati e paginati `items: NotificationCenterItem[]`,
`unreadCount`, lo stato del filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e la
callback opzionale `onMarkAllRead`.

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
host per le snackbar — avvolgi la tua app con `<SnackbarProvider>` (da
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
e `sx` su `<SnackbarProvider>` (`maxSnackbars` è dichiarato nel tipo delle prop
per compatibilità, ma viene ignorato a runtime: viene renderizzata al massimo una snackbar alla
volta e ogni chiamata a `show()` sostituisce quella corrente).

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

`onConfirm` può essere asincrono — passa `loading` per mostrare uno spinner
mentre si risolve. Internamente `<ConfirmDialog>` protegge sia `onConfirm` sia
`onClose` con una ref sincrona `acting`, in modo che doppi clic rapidi o callback rientranti
vengano ignorati prima che React applichi lo stato disabilitato, sopprime le ripetizioni del tasto
`Enter` tenuto premuto (`event.repeat`) su `DialogActions` e sposta il focus su
`[role="dialog"]` in `useLayoutEffect` ogni volta che `open && loading` disabilita un
pulsante di azione con il focus — oppure quando `disabled` revoca la conferma mentre **Confirm**
ha il focus (lasciando il focus su **Cancel** se **Cancel** aveva il focus) — così il focus non cade mai
su `document.body` (mantenendo `Escape` vincolato all'interno della finestra di dialogo anche in caso di
rifiuto immediato o modifiche dei permessi durante la revisione). Viene esportato anche il preset `<DeleteDialog>`. Passa
`mobileSheet` (predefinito `false`) su `<ConfirmDialog>` o `<DeleteDialog>` — oppure
applica l'helper esportato `mobileDialogSheetSx` da
`@omnitron-dev/prism/components/confirm-dialog` a un componente MUI personalizzato
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — per renderizzare un bottom sheet
sotto il breakpoint `sm` (fino a `90dvh`, compatibile con safe-area ed `env(keyboard-inset-height)`,
con contenuto scorrevole e azioni con ritorno a capo), lasciando invariati desktop, `fullScreen`
e `scroll="body"`.

Per revisioni operative lunghe in cui titolo e pulsanti decisionali devono rimanere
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
trigger dopo la chiusura tramite `useOverlayFocusReturn`.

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
singolo elemento figlio (non un frammento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="it" />

Barra di caricamento a schermo intero — l'uso tipico è come fallback per Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passa `portal` per renderizzare tramite un portale, oppure sovrascrivi l'indicatore
di avanzamento tramite `slots.progress` / `slotProps.progress`.
Sono inoltre esportati `SplashScreen` (schermata intera con brand) e `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="it" />

Segnaposto animato durante il caricamento dei dati.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` avvolge il componente Skeleton di MUI (`variant`: `text` /
`circular` / `rectangular`). Per segnaposto composti usa gli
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

`illustration` e `icon` accettano entrambi un `ReactNode` (non ci sono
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

Cattura gli errori sincroni di rendering. Non cattura gli errori asincroni o dei gestori di
eventi — quelli passano attraverso i gestori globali degli errori della finestra.
Ometti `fallback` per usare la schermata di errore integrata (con dettagli dello
stack in modalità sviluppo).

Posiziona un boundary di rotta attorno all'outlet e mantieni gli editor persistenti
al di fuori di esso. Se un nuovo valore di `resetKeys` causa il fallimento, il boundary
mostra il fallback una sola volta. Una successiva modifica delle chiavi reimposta un
fallback già visibile. Questo impedisce di riprovare la rotta fallita durante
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
scheda in background, situazioni che un timer basato sulla durata gestisce in modo errato.
`totalMs` è solo il denominatore per la frazione riempita — omettilo
e l'anello partirà pieno. Passa a `warningColor` sotto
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
statistica. Un riquadro a cui vengono passati `title` e `total` renderizza un'intestazione con una
statistica vuota sottostante, motivo per cui una coppia errata non appare
rotta a prima vista. Sui contenitori stretti, `StatCard` utilizza una
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando viene fornita `icon`): la colonna di testo va a capo in modo pulito (`minWidth: 0`,
`overflowWrap: 'anywhere'`), gli skeleton di caricamento si limitano a `maxWidth: '100%'` e
il wrapper decorativo `icon` (`aria-hidden="true"`) si nasconde automaticamente sotto
`10rem`.

| Prop | Tipo | Predefinito | Note |
| ---- | ---- | ----------- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visivo |
| `title` | `ReactNode` | — | Titolo dell'intestazione della card |
| `subheader` | `ReactNode` | — | Sottotitolo dell'intestazione della card |
| `headerAction` | `ReactNode` | — | Slot nell'angolo in alto a destra dell'intestazione |
| `actions` | `ReactNode` | — | Riga delle azioni nel piè di pagina |
| `disablePadding` | `boolean` | `false` | Rimuove il padding del contenuto |

Card estende `Card` di MUI, quindi le prop di MUI (`onClick`, `elevation`,
`sx`, …) vengono inoltrate. Sono esportati anche `CardSection` e `StatCard`.
Le card vengono tipicamente disposte in una `<Grid>` — `<Card>`
non gestisce il layout da sola.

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
| `name` | `string` | — | Usato per le iniziali + testo alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Puntino indicatore di stato |
| `badge` | `ReactNode` | — | Badge d'angolo (es. conteggio) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Il fallback è **deterministico** — lo stesso nome produce sempre
lo stesso colore e le stesse iniziali, così gli utenti sono visivamente identificabili
anche senza foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="it" />

`<Badge>` incapsula il Badge di MUI (usa `badgeContent` / `variant="dot"`).
Per un indicatore di conteggio sovrapposto, l'helper `<CountBadge>` (con `count` /
`max`) è più ergonomico; `<StatusDot>` renderizza un puntino di stato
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

`max` limita il valore visualizzato con un suffisso `+` (`99+`);
`variant="dot"` mostra un puntino colorato senza alcun numero.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="it" />

La tabella a basso livello. Per la maggior parte delle tabelle applicative, preferisci
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) o
`<AdminDataTable>` (riesportata da `components/admin-filters`),
che aggiungono filtri, ordinamento, paginazione e azioni per riga.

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

A partire da Prism 0.4.13, imposta `rowHeader: true` sulla colonna che identifica ciascun record. Le sue celle diventano intestazioni di riga native, così uno screen reader può identificare il record mentre legge una misurazione in un'altra colonna.
Il componente supporta anche le prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — che renderizza un
`<tbody>` etichettato per ciascun gruppo nella pagina corrente, con righe `data-group-header` non selezionabili
saltate dalla navigazione con i tasti freccia di `TableViewport` ed escluse dai
conteggi della paginazione, preservando gli indici originali della pagina nei callback di riga)
e `loading` (vedi `TableProps`). Sia `Table` che `AdminDataTable` utilizzano un
`TableViewport` delimitato e focalizzabile da tastiera con una `scrollLabel` localizzabile.
La paginazione rimane all'esterno dell'area di scorrimento e si adatta alla larghezza del contenitore
(nascondendo il selettore delle righe per pagina quando `onRowsPerPageChange` è omesso,
deduplicando la dimensione attiva della pagina e reimpostando il roving focus del menu di paginazione
alla riapertura);
`maxHeight` limita le righe. Le celle d'intestazione fisse usano una superficie del tema opaca.
Le righe con `onRowClick` accettano `Enter` e `Space` non ripetuti quando la riga
stessa ha il focus (ignorando `event.repeat` da tasto tenuto premuto); gli eventi da tastiera provenienti da
controlli interattivi annidati (inclusi `[role="combobox"]` e `[role="option"]`)
mantengono il loro comportamento originale.

Usa `TableColumn.minWidth` o `sx` della tabella per ottenere colonne leggibili.
`AdminDataTable` accetta `minWidth` per la tabella e `ColumnDef.minWidth` per
le singole colonne. Per una tabella MUI composta manualmente, riutilizza direttamente lo stesso viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantieni la paginazione all'esterno di `TableViewport`. Fornisce l'area di scorrimento, non i dati delle righe,
l'ordinamento o una seconda implementazione della paginazione.

Per confronti numerici su un intervallo condiviso in cui gli utenti di screen reader e i lettori
vedenti necessitano di valori esatti accanto a marcatori visivi, `@omnitron-dev/prism/components/table`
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

`ComparisonScale` renderizza una `<table>` nativa con intestazioni di riga, una traccia SVG
decorativa a grafico a punti (`aria-hidden="true"`) e valori `<bdi>`. Ogni riga utilizza
una di quattro forme di marcatore distinte (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` viene renderizzato all'inizio dell'intervallo, `null` renderizza `missingLabel` (predefinito
`'—'`) senza alcun marcatore, mentre limiti non validi, ID duplicati, forme non supportate o
valori fuori intervallo lanciano `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (riesportato anche
da `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` e `@omnitron-dev/prism`) fornisce una
tabella amministrativa paginata lato server, ordinabile e selezionabile, basata su
`TableViewport`, con separazione esplicita dello stato di lettura affinché righe obsolete e totali
prematuri non trapelino mai tra cambi di query o di autorizzazione.

| Stato | Prop | Comportamento renderizzato |
| --- | --- | --- |
| Prima lettura o cambio di ambito | `loading={true}` (ha la precedenza su `refreshing`) | Imposta `aria-busy="true"` sulla tabella, renderizza un'etichetta `role="status"` (`loadingLabel`, predefinito `'Loading data…'`) all'esterno della tabella occupata, mostra righe skeleton `aria-hidden` e nasconde righe precedenti, `loadError`, `renderExpanded`, `bulkActions` e `TablePagination` (sopprimendo totali prematuri `0–0 of 0`). |
| Aggiornamento della stessa pagina autorizzata | `refreshing={true}` con `data` confermati (`loading={false}`) | Imposta `aria-busy="true"`, annuncia `refreshingLabel` (predefinito `'Refreshing data…'`, con a capo pulito su viewport stretti) all'esterno della tabella, mantiene visibili in sola lettura le righe e l'intervallo correnti, disabilita ordinamento, selezione, navigazione da tastiera di `TableViewport` e paginazione (chiudendo immediatamente qualsiasi menu aperto delle righe per pagina tramite `<TablePagination key={busy ? 'pending' : 'ready'}>`), nasconde `bulkActions` e `loadError` parziale, imposta `inert` su `<tbody>`, sposta temporaneamente il focus da tastiera da una riga con chiave o da una riga di dettaglio espansa con chiave (`rowKey` o `row.id != null` / `data-keyed`, mantenendo le righe interattive a `tabIndex={-1}` e anteponendo `group:` alle chiavi dei frammenti di gruppo) su `TableViewport` (`[role="region"]`) e ripristina il focus su quell'esatto nodo DOM dopo un aggiornamento pulito (annullando il ripristino in caso di cambi di paginazione/ordinamento, interazione utente o riga mancante), e blocca attivazioni via puntatore, click, change, submit e tastiera provenienti dai **portali React** all'interno di celle o righe espanse (lasciando attivi `Tab` ed `Escape` per lo spostamento del focus e la chiusura). |
| Aggiornamento senza righe utilizzabili | `refreshing={true}` con `data={[]}` | Renderizza solo lo stato `refreshingLabel` e gli skeleton `aria-hidden`; nasconde `emptyMessage`, `loadError`, la paginazione e `Previous page`. |
| Query confermata vuota | `data={[]}`, `total={0}`, `!loading && !refreshing`, nessun `loadError` | Renderizza `<EmptyIcon />` ed `emptyMessage` (`role="status"`), senza intervallo di paginazione e con intestazioni di ordinamento semplici non interattive. |
| Pagina successiva vuota | `data={[]}`, `total > 0`, `!loading && !refreshing`, nessun `loadError` | Annuncia `paginationLabels.emptyPage` (predefinito `'No rows on this page'`) e renderizza un pulsante focalizzabile `Previous page` (`paginationLabels.previousPage`) quando `page > 0` senza un intervallo fuorviante. |
| Lettura fallita | `loadError` non vuoto, `!loading && !refreshing` | Con `data={[]}`: visualizza `loadErrorLabels.empty` (`'Could not load this data'`) + dettaglio dell'errore, sopprime `emptyMessage` e la paginazione e mantiene abilitato `Previous page` quando `page > 0`. Con `data.length > 0`: renderizza un banner di avviso (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) sopra le righe esistenti. |

`AdminDataTable` non mantiene alcuna cache interna delle pagine precedenti. Passa `viewportRef`
(`Ref<HTMLDivElement>`) per fare riferimento all'area di scorrimento persistente `TableViewport`
(esclusa la paginazione) attraverso gli stati di caricamento, aggiornamento, vuoto ed errore —
ad esempio, come `fallbackFocusRef` di un overlay quando la riga di apertura lascia la
tabella mentre un drawer di dettaglio è aperto. All'interno di un
`TableViewport` scorrevole orizzontalmente, i controlli `:focus-visible` (`button`, `a[href]`,
`[role="button"]`) il cui riquadro o anello di focus viene tagliato a uno dei due bordi orizzontali
scorrono orizzontalmente nella vista (`behavior: 'instant'`, sia in LTR che in RTL)
senza far scorrere la pagina né spostare di nuovo il focus (saltato durante il ripristino programmatico
del focus dopo l'aggiornamento). La barra degli strumenti delle azioni collettive usa il flex wrapping con
`marginInlineEnd: 'auto'` sul conteggio selezionato in modo che le azioni collettive vadano a capo in modo pulito in
LTR e RTL a `320px` e al 200% di dimensione del testo senza tagliare gli anelli di focus. Il suo
controllo di paginazione nasconde il selettore della dimensione pagina quando `onPageSizeChange` è omesso,
deduplica il valore `pageSize` attivo, reimposta il focus del menu alla riapertura, chiude i menu della
dimensione pagina aperti se una lettura li interrompe, parcheggia il focus della paginazione avviata da tastiera
su `TableViewport` mentre è in `busy`/`loading` e ripristina il focus sul
pulsante di paginazione corrispondente una volta arrivata la pagina richiesta (oppure sul pulsante
**Previous page** della pagina vuota quando una pagina successiva diventa vuota). Attiva
`refreshing` **solo** quando l'utente autenticato, i permessi, lo spazio di lavoro,
i filtri, l'ordinamento e la pagina sono invariati. Ogni volta che uno di questi cambia, azzera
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

Wrapper ApexCharts con impostazioni predefinite sensibili al tema.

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
invece di fornire opzioni ApexCharts grezze: mantiene il tema
coerente.

L'entry standalone `components/chart` mantiene i grafici fuori dal barrel principale
dei componenti dell'applicazione. La libreria di tracciamento viene caricata in modo lazy. Le altezze numeriche riservano
lo spazio del grafico durante il caricamento; il wrapper può restringersi all'interno di workspace flex/grid.
Tooltip e legende ereditano il tema attivo, inclusi i prefissi personalizzati delle variabili
CSS. `prefers-reduced-motion` disabilita le animazioni anche se il chiamante le abilita.

Per le serie temporali operative, usa linee rette, unità esplicite ed etichette orarie locali/UTC.
`ChartSeries` accetta `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` e
`Array<{ x: string | number; y: [number, number] | null }>` (per gli intervalli `rangeBar` e
`rangeArea`, mentre `number[]` di primo livello rimane numerico per i grafici a torta/ciambella).
Usa `null` (`y: null`) per i campioni mancanti; non sostituirli con zero e non collegare
interruzioni lunghe. Fornisci un nome accessibile (`role="img"`, `aria-label`) e un'alternativa
tabellare quando i valori esatti sono rilevanti. I controlli di selezione devono essere normali
pulsanti azionabili da tastiera all'esterno dell'immagine. `ChartLegends` manda a capo le etichette lunghe.

Valori `type` supportati: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Non esiste un tipo `column`: usa `bar`.)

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

Gestisci lo stato di apertura e dell'indice con `useLightbox`, poi applica tramite spread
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

Aggiunge: contenitore con rapporto d'aspetto tramite `ratio` (nessun layout shift),
fallback in caso di errore (URL `fallbackSrc` o un `ReactNode` `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderizzato anche quando
viene mostrato `fallback` o quando `src`/`srcSet` sono vuoti),
caricamento lazy per impostazione predefinita (disabilitabile con `disableLazy`) e un
`placeholder` di caricamento opzionale. (`ratio` è il nome della prop, non
`aspectRatio`.) Gli aggiornamenti della sorgente (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) fanno avanzare una generazione di rendering interna che rimonta in modo sincrono
l'elemento `<img>` sottostante e ignora le callback `onLoad`/`onError` obsolete
provenienti da richieste superate, evitando sfarfallii di pixel obsoleti durante transizioni rapide
`A → B → A`.

Per superfici interattive di caricamento o modifica di avatar o banner, importa `<ImageAction>`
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
`aria-controls`/`aria-describedby`/`aria-haspopup`); mantieni qualsiasi azione di rimozione
come pulsante fratello anziché annidare elementi interattivi al suo interno.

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
i tag in modo proporzionale a `postCount`. `variant="list"` renderizza invece
un elenco ordinato per rilevanza. `onTagClick` riceve l'oggetto tag completo.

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
| `heading` | `string` | — | Intestazione della pagina sopra il percorso |
| `activeLast` | `boolean` | `false` | Mantiene cliccabile l'ultimo elemento |
| `backHref` | `string` | — | Mostra una freccia indietro prima dell'intestazione |
| `action` | `ReactNode` | — | Slot per azioni sul lato destro |
| `linkComponent` | `ElementType` | — | `Link` del router per la navigazione client-side |

Passa `linkComponent` (ad es. `Link` di react-router) per mantenere
client-side i collegamenti dei breadcrumb. Assegna destinazioni reali agli elementi antenati e lascia la pagina corrente senza `href`. La pagina corrente viene annunciata con `aria-current="page"`. I link Indietro, dei breadcrumb e di overflow compresso garantiscono una dimensione minima dell'area interattiva di `24 × 24` px. Questo sito include la correzione di Prism che mantiene leggibili entrambi i livelli nel tema attivo prima dell'idratazione.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="it" />

Menu a discesa. Si abbina a `<IconButton>` o a qualsiasi trigger:

`<Menu>` è guidato dalla configurazione: passa `items` (un `MenuItemDef[]`) e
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

Struttura degli elementi: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Viene inoltre esportata una variante `<ContextMenu>` per i menu contestuali da tasto destro.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="it" />

Menu a discesa multicolonna per siti con navigazione profonda. È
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

Schede compatte per hub di navigazione. `<NavCard>` naviga tramite
`to` + `linkComponent` (non `href`); `icon` è un `ReactNode`.
`<NavCardGrid>` manda a capo automaticamente in base a `minTileWidth` (non tramite un numero fisso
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

Generatore di navigazione per barra laterale. `<DashboardLayout>` lo utilizza
internamente; puoi usarlo anche in modo standalone:

Guidato da una prop `data`: un array di sezioni, ciascuna con un
`subheader` opzionale e un array `items` (lo stato attivo viene
ricavato automaticamente dal router):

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

Passa direttamente elementi icona React oppure passa chiavi icona stringa insieme a una
mappa `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (senza
`render.navIcon`, le chiavi stringa vengono renderizzate come testo letterale).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sono le varianti di layout esplicite.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="it" />

Barra di caricamento in cima alla pagina: viene mostrata durante le transizioni di rotta. Passale
i valori correnti `pathname` (e opzionalmente `search`) dal
router; si completa quando questi cambiano:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (predefinito 100ms) evita sfarfallii durante le transizioni rapide.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="it" />

`<Stepper>` è guidato dalla configurazione: passa un array `steps` (non esiste
un componente `<Step>` separato):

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
laterale. `StepperActions` + `useStepper` gestiscono il collegamento di
avanti/indietro/ripristina.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="it" />

Non esiste un componente `<Tab>` separato. Passa un array `tabs`
di oggetti `{ value, label, content }` oppure componi dei figli `<TabPanel>`:
`<Tabs>` costruisce la barra delle schede a partire da `value` / `label` di ciascun pannello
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

L'hook `useTabs` gestisce lo stato del valore attivo quando ti serve
all'esterno del componente. Gli override del tema `MuiTab` di Prism applicano un
contorno di focus da tastiera interno (`outlineOffset: -4`) su `:focus-visible` /
`.Mui-focusVisible` in modo che gli anelli di focus rimangano non tagliati all'interno delle barre di schede scorrevoli
(`.MuiTabs-scroller`) su entrambi i bordi senza alterare le aree cliccabili.

Le schede non controllate selezionano un elemento abilitato. Se tutti gli elementi sono disabilitati, non c'è alcun
pannello attivo. Anche le schede controllate il cui `value` è mancante o disabilitato lasciano inattivi tutti
i pannelli inline. Per un'anteprima di sola lettura o una vista in attesa di idratazione,
mantieni la selezione nello stato controllato `value` e `onChange` mentre renderizzi
il contenuto iniziale all'esterno della barra delle schede disabilitata (o tramite un `panelId` esterno);
abilitando le schede verrà attivata quella selezione. Passa `panelId` su un `TabItem` per collegare una scheda a un pannello esterno quando
`content` è omesso e imposta `compactBelow` (`Breakpoint | number`) per misurare
lo slot flex della barra delle schede (esclusa `action`) tramite `ResizeObserver` e passare
a un `NativeSelect` al di sotto della soglia — trasferendo il focus in modo pulito al cambio
di modalità, preservando la selezione senza attivare `onChange` e commutando i ruoli dei pannelli
a `role="region"` (le schede chiudibili restano schede a qualsiasi larghezza).

Per schede chiudibili singolarmente, imposta `closable: true` su ciascun elemento e fornisci
`onClose(value)`. L'icona di chiusura fa parte della scheda stessa e **Canc** richiede
la chiusura quando la scheda ha il focus. Fare clic sull'icona di chiusura non seleziona una scheda inattiva.
`closeDisabled` sospende la chiusura lasciando disponibile la selezione;
`closeLabel` fornisce un nome accessibile localizzato. Le stesse opzioni funzionano sui
figli `TabPanel`. La chiusura è una richiesta: il chiamante gestisce conferma e
rimozione, oltre alla selezione in modalità controllata. Il focus si sposta sulla scheda disponibile
successiva dopo la rimozione, oppure sulla scheda precedente quando si chiude l'ultima — solo se
il focus è rimasto sulla scheda in chiusura o su `document.body`. Spostare il focus altrove
(o annullare una chiusura differita) annulla il ripristino in sospeso del focus della scheda, così che una
rimozione successiva non rubi mai il focus. Quando tutte le schede
vengono rimosse, il chiamante dovrebbe spostare il focus sul controllo di creazione o su un'altra azione
logica successiva. Le schede predefinite rimangono non chiudibili.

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

Racchiudi il contenuto in `<ScrollSpyProvider>`, contrassegna ogni regione tracciata
con `<ScrollSpySection id="…">` e leggi la sezione visibile
tramite l'hook `useScrollSpy()` (`activeId`) per pilotare la tua
barra di navigazione. Non esiste un widget di navigazione tutto-in-uno `<ScrollSpy items={…}>`:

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

Traccia quale sezione è visibile tramite `activeId`. Utilizzato nelle pagine
della documentazione.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="it" />

Riporta la finestra in cima ogni volta che la rotta cambia:
passa il `pathname` corrente dal router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Questo reimposta lo scorrimento alla navigazione — non è un pulsante
flottante «torna su». Per quello, vedi l'hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="it" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Stilizzazione cross-browser dello scorrimento nativo. Con un puntatore di precisione, il cursore della barra è
trasparente a riposo e compare al passaggio del mouse sul contenitore o al focus da tastiera al suo interno.
La visibilità non modifica le dimensioni dello scrollport. L'input touch e la modalità a colori forzati
mantengono individuabili i controlli nativi.

`autoHide` è impostato a `true` per impostazione predefinita; imposta `autoHide={false}` per un cursore persistente.
`hideScrollbar` nasconde comunque esplicitamente la barra preservando lo scorrimento.
La baseline CSS condivisa conferisce lo stesso comportamento alle regioni con overflow annidate.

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
| `name` | `string` | Mappa al campo react-hook-form (obbligatorio) |
| `rules` | `RegisterOptions` | Regole di validazione react-hook-form per singolo campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Ereditate da `TextField` di MUI |

Quando si racchiude il form in [`<SchemaProvider>`](./forms.md), i messaggi
dello schema Zod fluiscono nei campi (con supporto i18n); `rules`
sovrascrive a livello di singolo campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="it" />

Un piccolo chip di stato/categoria (non un `<label>` di form HTML). Usa
`color` + `variant` per le pill di stato; `StatusLabel` e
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
misurano il contrasto rispetto al loro riempimento traslucido composto sopra la
superficie paper del tema, anziché rispetto al solo colore paper. Selezionano un
tono con contrasto di almeno 4.5:1 per il testo piccolo, utilizzando quando
necessario la scala tonale estesa di Prism. Questo gestisce anche i preset con
ruoli tonali invertiti in modalità scura. Le label `inverted` usano la propria
superficie bianca per il confronto.

I colori restano associati alle variabili CSS del tema e al prefisso
personalizzato. Le palette MUI standard prive di un tono adatto, o i colori di
brand risolvibili solo dal browser, ricadono sul testo semantico. `sx` può
sovrascrivere la presentazione; quando si modifica il colore della superficie o
del testo, verificare il contrasto risultante. Mantenere uno stato testuale
accanto al colore e usare dimensioni di testo leggibili all'interno di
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

Quando `debounce > 0`, `onChange` viene invocato dopo quel numero di ms da
quando l'utente smette di digitare (riceve la stringa grezza) — evita di dover
collegare `useDebounce` in ogni punto di utilizzo. Un pulsante di cancellazione
è integrato. `aria-label` assegna un nome all'input indipendentemente dal
placeholder; `clearTooltip` assegna il nome al pulsante di cancellazione.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="it" />

`<DateRangePicker>` è una finestra di dialogo controllata dall'hook
`useDateRangePicker` — applica tramite spread il valore restituito dall'hook sul
componente (le date sono valori Day.js):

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
`translations` per localizzare la finestra di dialogo (inclusi `loading`,
`loadError` e `retry` per il bundle `@mui/x-date-pickers` caricato su richiesta
alla prima apertura della finestra — Escape e Annulla restano abilitati durante
il caricamento, Applica attende il caricamento e la validazione dei campi, e un
errore di caricamento mostra un banner `role="alert"` con un controllo Riprova).
Viene esportato anche `<DateRangeInput>` (il form inline a due campi, che apre la
finestra di dialogo con Invio o Spazio e sincronizza gli aggiornamenti esterni
di `startDate`/`endDate` anche durante il caricamento).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="it" />

Per input di durata (TTL, timeout). Il valore è una durata
**in secondi** (`null` = permanente/indefinita):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` riceve un `number | null` (secondi). Le quantità personalizzate
richiedono un numero intero in `1..9999` (`/^\d+$/`); bozze vuote, uguali a
zero, negative, decimali, in notazione scientifica o fuori intervallo restano
non valide senza emettere `onChange` — né la perdita di focus né la modifica
dell'unità di tempo ripristinano un vecchio valore valido. Le bozze non valide
mostrano un messaggio visibile `role="alert"` collegato tramite
`aria-describedby`, impostano la validità nativa dei vincoli tramite
`setCustomValidity` (bloccando l'invio del form con `Enter`) e notificano
sincronamente `onValidityChange?: (valid: boolean) => void` affinché form e
finestre di dialogo genitori possano disabilitare la conferma quando `false`. Gli
aggiornamenti riflessi dal genitore mantengono modificabile la modalità
personalizzata anche quando i secondi corrispondono a un preset, mentre una
modifica esterna di `value` sostituisce la bozza senza arrotondare valori non
rappresentabili (ad esempio, `1.5` ore visualizza `1.5` e segnala
`onValidityChange(false)` finché non viene corretto o sostituito da un preset).

Il selettore dell'unità utilizza il `Select` con reset del focus di Prism (così
annullare con `Escape` e riaprire reimposta il focus mobile sull'opzione
attiva), il gruppo dei preset porta `aria-label={labels?.title ?? 'Duration'}` e
il wrapping flex basato su `rem` mantiene i controlli non ritagliati a `320px` e
al 200% di dimensione del testo. Passa `labels` (`DurationPickerLabels`) per
localizzare le didascalie dei preset (`presets`), le stringhe delle unità
personalizzate (`hours`, `days`, `weeks`, `months`), i nomi accessibili dei
campi (`amount`, `unit`) e il messaggio di validazione (`invalidAmount`,
predefinito `'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="it" />

Menu a discesa dei paesi ISO 3166 con bandiere e ricerca. È
**privo di asset** — il consumer fornisce l'elenco `options` (e
facoltativamente un resolver `getFlagSrc`); Prism non include dati sui paesi
nel bundle:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Il valore e la modifica corrispondono al codice ISO 3166-1 alpha-2 in minuscolo.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="it" />

Editor rich-text basato su TipTap e renderer in sola lettura. La prop
`toolbar` accetta un **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oppure una configurazione
esplicita `{ items: [...] }` — non un semplice array:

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
Gli elementi disabilitati della toolbar inoltrano `disabled` direttamente a
`ButtonBase` in modo che i comandi non disponibili vengano saltati nella
navigazione con Tab e non possano essere attivati; `useToolbarState` valuta
`canUndo` e `canRedo` in modo indipendente, così uno stack di annullamento vuoto
non disabilita mai il ripristino.

Per bundle più piccoli quando una rotta non necessita di evidenziazione della
sintassi o modifica:

- Importa `Editor` da `@omnitron-dev/prism/components/editor/plain` per gli
  stessi preset della toolbar e blocchi di codice modificabili semplici
  (preservando l'attributo del linguaggio del blocco di codice) senza includere
  nel bundle le grammatiche di lowlight o il selettore del linguaggio.
- Importa `TipTapRenderer` e `registerTipTapNode` da
  `@omnitron-dev/prism/components/tiptap-renderer` per la visualizzazione in
  sola lettura senza trascinare le dipendenze dell'editor.

Il formato di archiviazione è il documento JSON di TipTap — portabile tra
modifica e visualizzazione, indicizzabile per la ricerca full-text, più sicuro
dell'HTML grezzo. (L'export del renderer è `TipTapRenderer` — nota la T
maiuscola.)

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
`Link` compatibile con il router per mantenere client-side i collegamenti
interni).

Quando si esegue il rendering di Markdown e HTML sanitizzato senza grammatiche
di evidenziazione della sintassi, importa `MarkdownView` (con `MarkdownProps`)
da `@omnitron-dev/prism/components/markdown-view` — esegue `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` personalizzati e supporta
`embeddedMedia="text"` e l'opzionale `math` (caricando KaTeX in modo lazy
insieme a `@omnitron-dev/prism/components/research/styles.css` per `$...$`,
`$$...$$`, `\(...\)`, `\[...\]` e blocchi delimitati `math`/`latex`/`tex`,
proteggendo al contempo valori monetari come `\$5` e copiando TeX pulito negli
appunti), omettendo `rehype-highlight` (`Markdown` in `content-renderer`
racchiude `MarkdownView` con l'evidenziazione della sintassi e condivide la
stessa prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="it" />

Command palette in stile `Cmd+K`. Gestisce autonomamente lo stato di apertura
tramite `triggerKey` (predefinito `'k'` + il tasto meta della piattaforma) —
basta passare `actions`:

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
shortcut?, onSelect }`. Esegue la corrispondenza fuzzy su titolo + parole
chiave; tasti freccia + Invio; Esc chiude. Passa `open` / `onOpenChange` per la
modalità controllata.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="it" />

Toolbar dei filtri sopra le tabelle di amministrazione — tipi di filtro
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Lo
stato è centralizzato: dichiara `filters` (un `FilterConfig[]`), mantieni un
unico oggetto `values` e aggiorna tramite un singolo `onChange`:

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

Ogni filtro è `{ key, type, label, options?, … }`. Il modulo esporta anche
`AdminDataTable`, `StatusChip` e `AmountCell` per le superfici delle tabelle di
amministrazione (oppure importa solo `AdminDataTable` da
`@omnitron-dev/prism/components/admin-filters/admin-data-table` e solo
`StatusChip` da `@omnitron-dev/prism/components/admin-filters/status-chip` per
escludere dal chunk di una rotta l'intera toolbar dei filtri e il barrel delle
icone). Passa `selectionLabels` (`selectAllOnPage`, `selectRow`,
`selectedCount`) su `AdminDataTable` per localizzare le caselle di selezione
delle righe e gli annunci di selezione. (Non esiste alcun export `<AdminFilters>`
né una funzionalità integrata di salvataggio come vista.) I controlli vanno a
capo entro la larghezza disponibile. Un filtro `search` si espande per occupare
lo spazio libero; i controlli select e range si restringono prima di poter
andare in overflow. Usa un solo campo di ricerca con debounce per toolbar — le
modifiche in sospeso con debounce sono associate al rispettivo `searchKey`,
quindi cambiare campo di ricerca, ricevere aggiornamenti esterni di `values` o
chiamare il reset annulla immediatamente le modifiche in sospeso obsolete, gli
invii riflessi lasciano intatti i caratteri digitati più di recente e
l'attivazione unisce i valori più recenti dei filtri non di ricerca senza
riavviare il timer di debounce su render di filtri non correlati.

Gli intervalli di date memorizzano `<key>From` e `<key>To`; gli intervalli
numerici memorizzano `<key>Min` e `<key>Max`. L'aggiornamento di un intervallo di
date emette entrambi gli estremi in un unico `onChange`, preservando gli altri
valori dei filtri. Passa `dateRangeTranslations` e
`dateRangePickerTranslations` su `<FilterToolbar>` per localizzare gli input
`date-range` e i popover del calendario; un `placeholder` per singolo filtro su
una voce `date-range` sovrascrive il placeholder condiviso dell'intervallo di
date. I chip toggle `boolean` espongono `aria-pressed` e vanno a capo in modo
pulito tramite `multilineChipSx` (`minHeight: '2rem'`), mentre i filtri
`number-range` eseguono il rendering di un `<fieldset>`/`<legend>` semantico con
una griglia auto-fit di campi `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) che restano leggibili a `320px` e al 200% di dimensione del
testo. Un intervallo parziale, incluso lo zero numerico, conta come attivo e può
essere reimpostato. `onReset` consente all'host di ripristinare i propri valori
predefiniti.

## Layout e utilità {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="it" />

Pannello laterale — sinistra, destra, in alto, in basso:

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

Usa `width` per gli ancoraggi a sinistra/destra e `height` per quelli in alto/in basso
(non esiste una prop `size` predefinita). Varianti tramite la prop `variant`:
- `temporary` (predefinita) — si sovrappone al contenuto, si chiude al clic sul backdrop
- `persistent` — spinge il contenuto
- `permanent` — sempre visibile

I drawer temporanei impostano automaticamente `aria-labelledby` sull'intestazione `title`
visibile, a meno che non vengano forniti `PaperProps['aria-label']` o
`PaperProps['aria-labelledby']`. Passa `closeLabel` (predefinito `'Close drawer'`) per
localizzare il pulsante di chiusura `44×44` nell'intestazione; `transitionDuration={0}` viene
applicato automaticamente quando è attivo `prefers-reduced-motion: reduce`. Passa
`returnFocusRef` e `fallbackFocusRef` (un singolo ref oppure un array ordinato di ref,
come `[viewportRef, searchRef]`) per delegare il ripristino del focus alla chiusura
a `useOverlayFocusReturn`, che verifica la visibilità rispetto a `visualViewport`, agli antenati
con scroll che tagliano il contenuto e agli elementi fratelli sovrapposti prima di scegliere il primo target visibile.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="it" />

Un wrapper per contenuti disposti in pila verticale (`gap` uniforme tra le sezioni,
`fill` opzionale). **Non** renderizza un'intestazione con titolo/breadcrumb —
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

Usa `DocSidebar` per le pagine e `DocSectionNav` per i titoli all'interno della pagina
corrente. Assegna a ogni pagina un ID stabile e un `href` in modo che possa essere aperta in un'altra scheda.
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

Con un layout statico di Lumen, `DocSidebar` registra automaticamente l'inizializzatore per
la pagina corrente. Un indice personalizzato può usare lo stesso comportamento.
Posiziona la sua radice **all'interno** di un elemento `nav` o `aside` scorrevole. Usa un
titolo e un ID del primo elemento stabili sia sul server che sul client.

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
server restituisce un oggetto vuoto in assenza di un renderer che effettua la raccolta o quando è
disabilitato. Con gli script disabilitati, il link corrente rimane contrassegnato e utilizzabile.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="it" />

`<Accordion>` è guidato dalla configurazione — passa un array `items` (non esiste
un componente figlio `<Accordion.Item>`). Per impostazione predefinita apre un solo pannello alla volta; passa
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

Forma dell'elemento: `{ id, title, subtitle?, content, icon?, disabled? }`.
È esportato anche un wrapper di comodità `<SimpleAccordion>`, che assegna
attributi `id` e `aria-controls` deterministici basati su `useId()` su `AccordionSummary`
mantenendo intatto qualsiasi `id` esterno di deep-link tra SSR e idratazione.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="it" />

Il modulo `animate` esporta `AnimateBorder` — un `Box` con un bordo
sfumato animato — e `MotionLazy`, un provider che carica in modo lazy
le funzionalità di framer-motion (non esiste un wrapper generico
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
`currentColor` per impostazione predefinita — passa qualsiasi colore CSS, ad esempio un token
del tema tramite `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Ti permette di colorare le icone senza esportare copie per ciascun colore.

### Cassetto delle impostazioni — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="it" />

Cassetto delle impostazioni in-app (modalità del tema, layout, preset di colori).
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
da `@omnitron-dev/prism/state`) — salvato in localStorage. Passa `labels`
su `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) per localizzare l'intestazione
del cassetto (collegata a `aria-labelledby` del paper), i controlli del pannello e i nomi delle modalità del tema.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="it" />

Renderizza un feed delle modifiche (non esiste un unico componente `<Changelog>`
— componi una `<ChangelogTimeline>` con elementi figli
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

Ogni componente interattivo include:

- **Gestione del focus** — `useFocusTrap` in modali e drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) alla chiusura.
- **Navigazione da tastiera** — supporto completo per menu, schede,
  stepper, palette dei comandi, lightbox.
- **Ruoli ARIA** — attributi `role` / `aria-*` corretti.
- **Testo per screen reader** — helper di stile `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) per pulsanti con sola icona
  e indicatori con stato.
- **Movimento ridotto** — le animazioni rispettano `prefers-reduced-motion`.

Pulsanti, input e select ereditano le basi di accessibilità di MUI v9,
che sono conformi a WCAG 2.1 AA fin da subito.

## Ref (React 19) {#refs-react-19}

Ogni componente Prism espone il proprio elemento DOM sottostante tramite
la prop standard `ref`. React 19 inoltra `ref` direttamente tramite le prop
— **non c'è alcun wrapper `forwardRef`** da attraversare,
e nemmeno i siti di chiamata dei consumer necessitano di `React.forwardRef`.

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
tramite un campo `ref?: Ref<HandleType>` nella propria interfaccia delle prop
— stessa ergonomia sul sito di chiamata, senza cerimonie `useImperativeHandle`
lato consumer.

## Slot prop di MUI v9 {#mui-v9-slot-props}

Per i componenti dotati di slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism riesporta l'API `slotProps` di MUI v9.
Le forme legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
continuano a funzionare per retrocompatibilità, ma emettono un avviso di deprecazione
in modalità dev di MUI v9 — migra a `slotProps={{ input: { … } }}`
e simili man mano che intervieni su ciascun consumer.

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

## Import dei componenti {#per-component-subpaths}

Usa il barrel dei componenti per i controlli qui sotto. L'[indice dei pacchetti](../../reference/api-index.mdx) elenca i punti di ingresso dedicati per funzionalità più estese, come la mappa e l'editor di ricerca.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Altri elementi esportati {#also-exported}

Questi elementi sono esportati da `@omnitron-dev/prism/components` e non avevano una voce
dedicata qui. Sono elencati con le loro firme reali anziché con esempi inventati — ciò che
mancava era la segnalazione della loro esistenza.

### Liste e layout {#lists-and-layout}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista virtualizzata basata su `@tanstack/react-virtual`. Misura le righe man mano che vengono montate, quindi **le altezze variabili funzionano** e una riga può espandersi senza compromettere lo scorrimento. Mantieni `getKey` stabile e passa un nuovo array `items` al riordino affinché le misurazioni memorizzate nella cache sopravvivano allo scorrimento e ai re-render non correlati del genitore. Imposta `maxHeight` quando il genitore non ha un'altezza vincolata, ad es. dentro un Dialog (applica `contain: 'content'` anziché `'strict'` così che i viewport ad altezza automatica restino visibili). `onEndReached` misura la distanza reale di scorrimento rispetto a `loadMoreThreshold` e scatta una volta per ogni superamento della soglia (e di nuovo quando una coda aggiunta rimane entro l'intervallo) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Avvolge ogni figlio diretto in una cella della griglia |
| `ContentRoot` | `div` stilizzato | Il contenitore tipografico in cui il renderer dei contenuti effettua il rendering |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigazione della documentazione](#doclayout) con rail compatto opzionale |

### Contenuto {#content}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` e `content-renderer`) aggiunge l'evidenziazione della sintassi; `MarkdownView` è esportato **solo** da `@omnitron-dev/prism/components/markdown-view` (non da `@omnitron-dev/prism/components`) e renderizza Markdown + HTML sanitizzati senza grammatiche di evidenziazione; entrambi accettano `math` per il caricamento lazy di KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Una singola emoji da un set senza caricare il dataset del selettore (subpath autonomo `@omnitron-dev/prism/components/emoji`; lo stato di errore SVG di Twemoji rimane isolato per ogni glifo `native`) |
| `FlagIcon` | `{ code, … }` | Bandiera di un paese, come usata da `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` che ricorre a un'icona di fallback quando il caricamento della sorgente fallisce |

### Feedback e overlay {#feedback-and-overlays}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Avviso all'interno del flusso anziché al bordo della pagina. Per gli errori dei form consulta le regole in [Forms](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar senza provider — per una superficie priva di un `<PrismProvider>` sovrastante |
| `CustomPopover` | `{ … }` | Il popover per cui è progettato `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar sovrapposti con conteggio degli elementi eccedenti |

### Grafici {#charts}

| Componente | Firma | Descrizione |
| ---------- | ----- | ----------- |
| `ChartLegends` | `{ … }` | Righe della legenda, utilizzabili indipendentemente da un grafico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton a forma di grafico |

### Componenti interni di navigazione {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
costituiscono l'API di navigazione e sono documentati sopra. Le parti con cui sono assemblati
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — sono
esportate affinché un progetto possa costruire una struttura di navigazione non coperta dai
quattro preset. Ricorri a esse solo in quel caso; i preset integrano già il comportamento di
accessibilità.

### Altrove {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` hanno una pagina
dedicata: [Maps](./maps.md). Gli input `Field.*` si trovano in [Forms](./forms.md).

## Documenti di ricerca {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

`@omnitron-dev/prism/components/research` aggiunge un percorso Markdown con preservazione del sorgente → documento tipizzato → React (ed esporta il componente standalone `ResearchDiagram`, che supporta `embeddedMedia?: 'inline' | 'text'` per ammettere diagrammi di flusso rigorosamente solo testo prima di caricare Mermaid, mantenendo i motori non-Mermaid come blocchi sorgente). Importa `@omnitron-dev/prism/components/research/styles.css` una sola volta. Supporta GFM, ancore di intestazione Unicode stabili, avvisi, schede, KaTeX e diagrammi Mermaid rigorosi. `parseResearchMarkdown(source, documentId)` restituisce l'albero del documento, la struttura delle intestazioni e la diagnostica; gli attributi dei nodi conservano le posizioni nel sorgente.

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

Usa `$...$` / `$$...$$` per la matematica, un blocco delimitato `mermaid` per i diagrammi e un blocco delimitato `prism` contenente `{"type":"quantity","version":1,"props":{"value":3}}` per un widget registrato. `:::note`, `:::warning` e `:::tabs` con `:::tab{label="..."}` annidati usano la sintassi delle direttive. I widget personalizzati sono normali componenti React di proprietà dell'host con validazione esplicita e versionata delle prop. Il sorgente non può importare JavaScript, registrare componenti o concedere accessi. I registri appartengono a ciascun documento, non allo stato globale del processo. `TipTapRenderer` espone inoltre `nodeRenderers` e `inheritRegisteredNodes`; le registrazioni globali esistenti restano supportate per impostazione predefinita, mentre `ResearchDocument` disabilita l'ereditarietà.

L'HTML grezzo e i costrutti non supportati restano inerti con diagnostica del sorgente. I motori di diagrammi non supportati conservano il proprio sorgente; Pintora non viene interpretato come Mermaid. TeX viene eseguito con la modalità trust disabilitata e con limiti di espansione e dimensione. Il sorgente Mermaid non può modificare la configurazione del renderer; l'SVG renderizzato viene sanificato e visualizzato come immagine SVG isolata, preservando gli stili di layout senza inserire nella pagina CSS controllati dal documento. Gli elementi attivi e i collegamenti vengono rimossi; il confine dell'immagine nel browser disabilita gli script e le risorse esterne. I cambi di tema vengono serializzati. I diagrammi si centrano fino alla loro larghezza naturale e si ridimensionano al 75% sugli schermi stretti prima di attivare lo scorrimento orizzontale; i renderer personalizzati possono riutilizzare `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`. Passa `sourceProfile="docusaurus"` quando renderizzi contenuti che utilizzano ancore di intestazione `{#id}` esplicite, collegamenti a frammenti con namespace e callout in stile Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati con due punti aggiuntivi, aperture letterali senza chiusura corrispondente, blocchi delimitati intatti all'interno di codice/matematica/HTML grezzo e callout immediatamente successivi a un commento HTML completo o a un semplice `<div>` accoppiato). Per il rendering di messaggi non attendibili o privati, `Markdown` da `@omnitron-dev/prism/components/content-renderer` e `MarkdownView` da `@omnitron-dev/prism/components/markdown-view` supportano `embeddedMedia="text"` per mostrare le descrizioni delle immagini mantenendo cliccabili i collegamenti ordinari. I limiti su sorgente/AST/blocchi/archi vincolano l'input accettato, **non il tempo di esecuzione**: Mermaid viene eseguito sul thread principale del browser. I widget di proprietà dell'host devono rispettare autonomamente le policy di accessibilità, risorse, rete e permessi dell'host. Questo renderer fornisce la presentazione, non la verifica formale né la semantica di dimostrazione specifica del dominio. L'host detiene l'identità immutabile della revisione, la verifica del digest, l'autorizzazione e la pubblicazione. I blocchi sconosciuti o in errore preservano il sorgente anziché mascherarsi da verifiche riuscite.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

Un editor scientifico orientato ai blocchi che utilizza Tiptap/ProseMirror e lo stesso contratto Markdown, matematica, diagrammi e widget di `ResearchDocument`.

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

`initialSource` è intenzionalmente un valore iniziale, non una stringa controllata a ogni pressione di tasto. Sostituisci la `key` React quando carichi un'altra edizione o riconcili esplicitamente un conflitto. `onChange` riceve uno `ResearchSnapshot` sincrono e immutabile (`format`, `blocks`, `getSource()`); un'operazione di salvataggio non attende un aggiornamento con debounce. Persisti il Markdown restituito, non il JSON interno di ProseMirror. L'host gestisce le revisioni, l'autorizzazione, le richieste di salvataggio, i conflitti e la collaborazione.

| Prop | Scopo |
| ---- | ----- |
| `initialSource` | Markdown iniziale. Il sorgente originale viene conservato per i blocchi invariati. |
| `onChange` | Snapshot della transazione; conserva l'ultimo snapshot in una ref per evitare il re-rendering dell'intera applicazione. |
| `ref` | `getSnapshot()`, `focus()` e `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blocca sia i controlli sia la superficie modificabile. |
| `maxSourceLength` | Limite di lunghezza del sorgente in unità di codice UTF-16, vincolato dal limite globale del parser research. |
| `labels`, `previewLabels` | Controlli dell'editor ed etichette condivise dell'anteprima scientifica. |
| `widgets` | Registro `ResearchWidgets` esplicito e con ambito delimitato. |
| `insertions` | Ricette di blocchi aggiuntive `{ id, label, source, keywords? }` fornite dall'host. |
| `blockControls` | Mostra una barra laterale contestuale per i blocchi (predefinito `true`). I comandi da tastiera restano disponibili quando è nascosta. |
| `className`, `sx` | Personalizzazione della presentazione compatibile con il tema. |

Digita `/` in un paragrafo vuoto per aprire la palette di inserimento. Intestazioni, elenchi, elenchi di attività, codice, equazioni inline e tabelle GFM semplici hanno una struttura modificabile. Equazioni a blocco, diagrammi, widget registrati e sintassi non supportata conservano il sorgente come blocchi atomici con un'anteprima scientifica e una finestra di dialogo del sorgente. La barra contestuale laterale offre l'inserimento e un menu del blocco in corrispondenza del blocco puntato o selezionato. Trascina la maniglia per riordinare; usa il menu sui dispositivi touch. Ctrl/Command + Alt + Su/Giù sposta il blocco corrente senza puntatore. Tutti e tre i percorsi condividono transazioni ProseMirror basate sull'identità, rifiutano le identità obsolete e preservano il cursore all'interno di un paragrafo spostato. Ogni operazione discreta sul blocco è un passo di annullamento indipendente, separato dalla digitazione adiacente. Le etichette `blockMenu` e `dragBlock` sono localizzabili. Viene montata una sola barra laterale per il documento; il contenuto scientifico non viene copiato in un secondo albero DOM modificabile. Le modifiche all'intero documento e al sorgente del blocco sono operazioni esplicite. Il passaggio a `readOnly` chiude le finestre di dialogo di modifica aperte e blocca i comandi di transazione. Gli span di tabella non supportati e le operazioni fuori budget vengono rifiutati, non appiattiti o troncati silenziosamente; se un filtro ProseMirror rifiuta una transazione di modifica del documento, del sorgente del blocco o di un collegamento, l'editor solleva `source_rejected` e mantiene la finestra di dialogo aperta con l'input dell'utente intatto.

I blocchi non modificati preservano i terminatori di riga e la sintassi originali. I blocchi supportati modificati vengono serializzati con l'escaping Markdown. Questa **non** è una garanzia di preservazione esatta dei byte dopo ogni modifica: il trasferimento HTML tramite appunti può canonicalizzare il Markdown ordinario. Gli atomi di formula, il sorgente scientifico opaco e la formattazione supportata vengono mantenuti. I collegamenti in stile riferimento, le tabelle allineate e i costrutti sconosciuti rimangono blocchi sorgente anziché essere approssimati in modo distruttivo. Gli ID dei blocchi di sessione non sono ID stabili di pubblicazione o citazione; mantieni l'identità immutabile dell'edizione e i localizzatori del sorgente nel modello dell'applicazione.

Le anteprime scientifiche vengono attivate in prossimità del viewport. React non esegue nuovamente il rendering del documento padre a ogni transazione; la serializzazione dei blocchi invariati è memorizzata nella cache per nodo ProseMirror immutabile. La serializzazione e la validazione strutturale hanno comunque costi proporzionali al documento e le node view React hanno un costo. Misura la latenza di input del browser separatamente dal parsing o dalla serializzazione; non viene fornita alcuna garanzia di modifica in tempo costante o di dimensioni arbitrarie del documento.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

Una superficie React Flow configurabile per relazioni di conoscenza tipizzate. Il modello di dati è indipendente dalle coordinate dei nodi React Flow. Una relazione è un nodo di prima classe con occorrenze di input e output ordinate e nominate; non viene appiattita in archi a coppie non correlati.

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
| ---- | ----- |
| `data` | `KnowledgeGraphData` con entità e relazioni. |
| `visibleBudget` | Numero massimo di nodi entità + relazione visibili; predefinito 300. |
| `labels` | Controlli, istruzioni e diagnostica localizzati. |
| `onSelect` | Selezione di entità o relazione, inclusa la deselezione. |
| `layout` | Coordinate fornite dall'host per una `KnowledgeProjection`. |
| `onLayoutChange` | Coordinate visive dopo un trascinamento; non è una mutazione semantica del grafo. |
| `renderDetails` | Ispettore dell'host per l'oggetto selezionato. |
| `height` | Altezza della mappa, predefinita 560px. |
| `edgeLabelGap` | Spazio minimo nello spazio della canvas tra le etichette dei ruoli misurate e i nodi; predefinito 8. |
| `edgeLabelMaxWidth` | Larghezza massima dell'etichetta prima dell'a capo, in unità della canvas; predefinito 240. |
| `className`, `sx` | Integrazione di stile e tema. |

L'indice ricercabile e la mappa condividono la selezione. Il controllo di espansione apre un'area di lavoro accessibile a schermo intero la cui finestra di dialogo prende il nome accessibile dal titolo visibile del grafo (`aria-labelledby`) mantenendo selezione e layout; Esc o Comprimi chiudono la finestra di dialogo e ripristinano il focus della tastiera sul pulsante di espansione (`labels.title`, `labels.expand` e `labels.collapse` localizzano questi controlli). I controlli dell'indice accessibili da tastiera e una vista a elenco offrono alternative alla navigazione spaziale. Un vicinato delimitato ammette una relazione solo insieme a tutti i suoi estremi. L'interfaccia utente segnala esplicitamente le relazioni omesse. Un grafo di grandi dimensioni inizia con un indice dal quale l'utente sceglie un vicinato; un arco assente in tale vista non significa una relazione assente. Passa solo dati autorizzati: questo budget di presentazione non è un controllo degli accessi, un limite di archiviazione né un sostituto per la paginazione lato server. La griglia predefinita è un layout iniziale deterministico, non un ordinamento causale. Usa `entityNodeId` e `relationNodeId` quando fornisci le coordinate.

Le etichette dei ruoli condividono un unico livello di posizionamento misurato. Ogni occorrenza ordinata mantiene il proprio testo completo e la propria identità, inclusi i partecipanti ripetuti. Prism misura il riquadro dell'etichetta renderizzato, manda a capo i ruoli lunghi e posiziona i riquadri lontano da altre etichette e nodi. Le etichette spostate hanno una linea guida tratteggiata verso il punto medio del proprio percorso. Il posizionamento è deterministico per la geometria misurata; non garantisce un layout globalmente minimo né codifica una priorità semantica tramite la posizione.

Il componente ricalcola il posizionamento quando cambiano percorsi, testo, font o dimensioni dei nodi. Pan e zoom trasformano la stessa geometria globale. Il controllo di adattamento include le etichette al di fuori dei limiti del nodo; le modifiche successive preservano il viewport dell'utente. Tutti gli archi ammessi rimangono montati in modo che il culling del viewport non possa scartare silenziosamente i ruoli o modificarne il posizionamento. `visibleBudget` limita comunque la proiezione di incidenza ammessa. Seleziona una linea per ispezionarne la relazione e il suo elenco completo e ordinato di porte; l'indice ricercabile rimane un'alternativa da tastiera. Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph` per gestire la navigazione annidata del vicinato (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando il focus.

### Scelte del motore e ambito {#engine-choices-and-scope}

L'editor scientifico estende lo stack Tiptap/ProseMirror esistente, evitando
un secondo modello di documento incompatibile. BlockNote offre un'esperienza
a blocchi pronta all'uso su ProseMirror; Lexical fornisce un altro sistema di
stato dell'editor e plugin; Slate/Plate, Milkdown, Editor.js e Quill propongono
contratti di integrazione differenti. Nessuno è automaticamente più veloce per
questo carico di lavoro. L'approccio scelto mantiene sotto un unico contratto
il design MUI gestito dall'host di Prism, la preservazione del Markdown e il
rendering scientifico. Le [linee guida sulle prestazioni](https://tiptap.dev/docs/guides/performance)
di Tiptap hanno guidato la progettazione delle sottoscrizioni alle transazioni
e del rendering React isolato.

React Flow viene utilizzato per i diagrammi relazionali interattivi
ispezionabili. Le sue [linee guida sulle prestazioni](https://reactflow.dev/learn/advanced-use/performance)
ispirano componenti nodo stabili, proiezioni memoizzate e viste delimitate.
Renderer Canvas o WebGL come Cytoscape o Sigma restano scelte possibili a
livello di host per panoramiche aggregate dopo aver misurato la scala effettiva.
Il componente attuale non è un canvas illimitato da milioni di nodi né un motore
di ragionamento semantico. Entrambi i componenti supportano etichette, dati,
policy e registri di estensione gestiti dall'applicazione; nessuno dei due
richiede un backend di dominio specifico.

L'editor di ricerca di Prism è un'interfaccia implementata in modo indipendente
sul core open source di Tiptap/ProseMirror. Non include il template Notion a
pagamento di Tiptap. Lo stile di interazione a blocchi non costituisce un
formato di archiviazione né un modello di dimostrazione. Collaborazione in
tempo reale, identità persistenti dei blocchi, bozze offline, comandi semantici
specifici di dominio e verifica delle dimostrazioni richiedono protocolli host
espliciti e non sono impliciti nei controlli a blocchi. La suite di
accettazione su browser copre il trascinamento effettivo, lo spostamento da
tastiera, i layout scuri stretti, l'accessibilità e gli snapshot esatti del
sorgente serializzato. Un campione separato di digitazione su 2000 blocchi
registra i tempi da beforeinput ad animation-frame; si tratta di misurazioni
diagnostiche locali, non di valori INP sul campo né di una rivendicazione del
primato di editor più veloce.

### Componenti esportati aggiuntivi {#additional-exported-components}

| Componente / helper | Entry point | Scopo |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selettore di emoji ricercabile (dataset di circa 80 kB gz; importare tramite il suo subpath per mantenerlo delimitato alla rotta) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer per un singolo glifo emoji senza il catalogo di ricerca del selettore |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer Markdown + HTML sanitizzato senza grammatiche di evidenziazione della sintassi (supporta `math` per il caricamento lazy di KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Immagini con rapporto d'aspetto controllato e pulsanti di azione accessibili per avatar/banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Campi form isolati per il caricamento di file senza selettori di data/ora o bundle dell'editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Stili riutilizzabili per bottom-sheet mobile sotto `sm` per `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper di stile opzionale per chip che consente l'a capo su etichette lunghe senza spazi mantenendo icone e controlli di eliminazione non compressi |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Blocco diagramma Mermaid autonomo con allowlist per diagrammi di flusso testuali `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Layout ordinato per priorità e senza sovrapposizioni delle etichette mappa attorno ai controlli MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Visualizzazione strutturata TipTap in sola lettura senza dipendenze dall'editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabella accessibile di confronto numerico su intervallo condiviso con forme SVG distinte |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra di paginazione accessibile a cursore opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) con preservazione del focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Helper server-neutral per la formattazione esatta di decimali e importi in valuta (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory server-neutral per il monitoraggio degli aggiornamenti senza React né MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Barra orizzontale di elementi con scroll-snap CSS, `itemWidth` responsivo e frecce di scorrimento sensibili all'hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip di stato con conto alla rovescia sensibile alla locale che transita attraverso `later` → `soon` → `urgent` → `overdue` con un tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot di posizionamento comprimibile `tile`/`banner`/`compact` con stato di caricamento che preserva il layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper per lo stato di accordion controllato/non controllato |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trigger imperativo per error boundary e helper per il parsing degli stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler per Markdown e helper di conversione HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitive ed estensioni personalizzabili per la toolbar di TipTap |

## Importazione selettiva dei componenti {#opt-in-component-imports}

Console importa i suoi componenti attraverso entry point dedicati del pacchetto. Ciascun entry point include sia JavaScript sia le dichiarazioni nella build pubblicata, consentendo alle applicazioni di usare navigazione, feedback e tabelle dati senza caricare mappe o editor rich-text.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

I seguenti gruppi di componenti possono essere importati in modo indipendente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (più i subpath dedicati per i fogli di stile `*/styles.css` per `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Usa `@omnitron-dev/prism/core` (oppure `@omnitron-dev/prism/core/ltr` per app a direzione LTR fissa senza `stylis-plugin-rtl`) per `PrismProvider` e i suoi hook principali, `@omnitron-dev/prism/ui` per primitive leggere di MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` per la composizione dei layout, `@omnitron-dev/prism/state` per gli store, `@omnitron-dev/prism/netron` per RPC e guard di autenticazione, e i moduli server-neutral `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` quando si vogliono evitare dipendenze dalla UI client. Il barrel radice resta compatibile, ma gli import selettivi offrono al consumer un controllo più rigoroso sul proprio grafo delle dipendenze.

## Vedi anche {#see-also}

- [Blocchi](./blocks.md) — composizioni a pagina intera costruite a partire dai componenti
- [Layout](./layouts.md) — componenti della shell
- [Form](./forms.md) — `<Field>` + form guidati da schema
- [Catalogo degli hook](./hooks-catalog.md) — tutti i 55 hook React
- [Tema](./theme.md) — colori, tipografia, modalità scura
