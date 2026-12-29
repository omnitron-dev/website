---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenreferenz für die Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe, probieren Sie das Beispiel aus und öffnen Sie **Source code**, um das TypeScript zu inspizieren.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Weiter zu |
| --- | --- |
| Fehler erklären oder Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Seite strukturieren | [Layout-Hilfsmittel](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Dokument-Workspace zusammenstellen | [Dokument-Layout](#doclayout) oder [Research-Workspaces](./research.md) |

Verwenden Sie [Blocks](./blocks.md) für vollständige Bildschirmabschnitte.
Prüfen Sie [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog),
bevor Sie eine Komponente integrieren.

## Status & Feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Dieses Beispiel startet in einem gültigen Zustand. Wählen Sie **Show validation error**, um
`FormAlert` zu inspizieren; die Meldung gehört zu diesem Beispiel.

<PrismExample example="alert" hydrate="visible" locale="de" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Typ | Standard | Hinweise |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Steuert Icon + Farbe |
| `title` | `ReactNode` | — | Fette einleitende Zeile |
| `onClose` | `() => void` | — | Rendert die Schließen-Schaltfläche |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Visuelle Gewichtung |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen |

**`<FormAlert>`** ist die kanonische Oberfläche für **Inline**-Formularfehler –
Toast/Snackbar bleibt flüchtigen Hintergrundereignissen vorbehalten.
Standardmäßig gilt `severity="error"`; übergeben Sie die Meldung als
**children** (es gibt kein `error`-Prop). Kombination mit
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

### Update-Hinweise {#update-notices}

Lassen Sie den Editor gemountet, wenn ein neuer Build eintrifft. Erstellen Sie einen Monitor pro
Anwendung und rendern Sie dessen Hinweis oberhalb des Routers. Der Reader gehört zu
Ihrer Anwendung. In diesem Beispiel veröffentlicht der Server `{ "version": "…" }`
unter `/build.json` und das HTML enthält ein passendes `<meta name="build">`.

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

Der obige Reader vergleicht lediglich Build-IDs. Verwenden Sie für Wartungsarbeiten einen vertrauenswürdigen
Status-Endpunkt, der den Hold explizit autorisiert oder beendet. Legen Sie vor dem Aktivieren einer
blockierenden Reaktion fest, wie die einzelnen Zustände dargestellt werden sollen.

| Snapshot | Was Benutzer sehen | Wann er sich ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Auch der initiale Server-Snapshot vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht blockierende Ankündigung | Optionales `checkAt` in Epoch-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen kann keinen Hold starten. |
| `holding` | Ein Modal mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während eines Holds verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein kann kein Update belegen. |

`useUpdateMonitor` startet und beendet den Observer zusammen mit seiner Komponente.
Die Standardintervalle betragen regulär 60 Sekunden und im blockierten Zustand 5 Sekunden.
Lesevorgänge laufen nach 5 Sekunden in ein Timeout. Ausgeblendete oder Offline-Tabs beenden das Polling und
prüfen bei Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann einen Hold nicht aufheben. Lassen Sie das
Formular hinter dem Modal gemountet. Escape und Klicks auf den Backdrop können es nicht
schließen. Der Monitor lädt den Tab niemals neu und wiederholt auch keine Benutzeraktion.
Um den Monitor in einem frühen Bootstrap-Modul oder in serverneutralem Code zu initialisieren,
ohne React oder MUI einzubinden, importieren Sie `createUpdateMonitor` (und dessen Typen
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
aus `@omnitron-dev/prism/update-monitor` – es exportiert exakt dieselbe Factory
wie `@omnitron-dev/prism/components/alert`, während `useUpdateMonitor` und
`UpdateNotice` im UI-Einstiegspunkt verbleiben.
Lesen Sie, wie [Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exportiert außerdem `<NotificationCenter>`, einen
per Tastatur zugänglichen Benachrichtigungsdialog, der von Console und kollaborativen
Research-Workspaces verwendet wird. Das Öffnen des Dialogs markiert Einträge niemals automatisch als gelesen;
der Host stellt die autorisierten, paginierten `items: NotificationCenterItem[]`,
`unreadCount`, den Filterzustand `unreadOnly`, `onOpenItem`, `onMarkRead` sowie
optionale `onMarkAllRead`-Callbacks bereit.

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

<PrismExample example="snackbar" hydrate="visible" locale="de" />

Flüchtige globale Benachrichtigungen. `<PrismProvider>` mountet **keinen**
Snackbar-Host automatisch – umschließen Sie Ihre App mit `<SnackbarProvider>` (aus
`@omnitron-dev/prism/components/snackbar` oder `@omnitron-dev/prism`), bevor
Sie `useSnackbar()` aufrufen:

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

| Prop | Typ | Standard |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` stellt außerdem die Kurzformen `success` / `error` / `warning` /
`info` / `close` bereit. Konfigurieren Sie `defaultDuration`, `defaultPosition`,
`maxSnackbars` und `sx` auf `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="de" />

`<ConfirmDialog>` ist eine kontrollierte Komponente – reichen Sie `open` /
`onClose` / `onConfirm` durch (es gibt keinen `useConfirmDialog`-Hook):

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

`onConfirm` darf asynchron sein – übergeben Sie `loading`, um einen Spinner anzuzeigen,
während das Promise aufgelöst wird. Ein `<DeleteDialog>`-Preset wird ebenfalls exportiert.

Für umfangreiche betriebliche Prüfungen, bei denen Titel und Entscheidungsschaltflächen beim
Scrollen der Nachweise sichtbar bleiben müssen, exportiert `@omnitron-dev/prism/components/confirm-dialog`
außerdem `<ReviewDialog>`:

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

Lassen Sie `onClose` weg, solange eine Prüfung nicht sicher geschlossen werden kann; nach dem Schließen kehrt der Fokus
über `useOverlayFocusReturn` zum Auslöser zurück.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="de" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Standard-MUI-Tooltip mit Prism-Theme-Integration. Umschließen Sie ein
einzelnes Kindelement (kein Fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="de" />

Ladeleiste über den gesamten Viewport – der typische Einsatzzweck ist der Suspense-Fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Übergeben Sie `portal`, um über ein Portal zu rendern, oder überschreiben Sie den
Fortschrittsindikator über `slots.progress` / `slotProps.progress`.
`SplashScreen` (gebrandeter Vollbildschirm) und `Spinner` (inline) werden
ebenfalls exportiert.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="de" />

Animierter Platzhalter, während Daten geladen werden.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` umschließt das Skeleton von MUI (`variant`: `text` /
`circular` / `rectangular`). Verwenden Sie für zusammengesetzte Platzhalter die
dedizierten Exporte `<CardSkeleton>` und `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="de" />

Freundliche Karte für leere Zustände. Verwenden Sie sie bei jeder Liste, die leer sein kann.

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

`illustration` und `icon` akzeptieren beide einen `ReactNode` (es gibt keine
integrierten benannten Illustrationen). `icon` wird in einem
kreisförmigen, farbigen Wrapper gerendert; `illustration` wird unverändert gerendert.
`SearchEmptyContent` und `LoadingEmptyContent` sind vordefinierte
Varianten.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="de" />

`fallback` erhält ein einzelnes `FallbackProps`-Objekt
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

Fängt synchrone Render-Fehler ab. Fängt keine asynchronen Fehler oder Fehler in
Event-Handlern ab – diese laufen über globale Window-Error-Handler.
Lassen Sie `fallback` weg, um den integrierten Fehlerbildschirm (mit Stack-Details
im Dev-Modus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und halten Sie persistente Editoren
außerhalb davon. Wenn ein neuer `resetKeys`-Wert den Fehler auslöst, zeigt die Boundary
den Fallback einmalig an. Eine nachfolgende Änderung der Keys setzt einen
bereits sichtbaren Fallback zurück. Dies verhindert, dass die fehlgeschlagene Route während
desselben Updates erneut versucht wird.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="de" />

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

Lineare und kreisförmige Varianten; determinierte und indeterminierte
Modi. (Es gibt keinen einzelnen `<Progress>`-Export – wählen Sie die
jeweilige Komponente.)

`CountdownRing` zählt bis zu einer **Deadline** (`Date` oder ISO-String)
herunter, nicht für eine feste Dauer: Er übersteht ein erneutes Mounten und einen
im Hintergrund laufenden Tab, bei denen ein Dauer-Timer versagt.
`totalMs` ist nur der Nenner für den gefüllten Anteil – lassen Sie
ihn weg, startet der Ring voll. Unterhalb von `warningThresholdMs` wechselt er auf `warningColor`
und nach Ablauf der Deadline auf `expiredColor`.

## Datenanzeige {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="de" />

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

`StatCard` akzeptiert `label` und `value` (beide erforderlich) sowie
`change` (einen Prozentsatz, der mit Richtung dargestellt wird), `icon`,
`color`, `subtitle` und `loading`. Es erweitert
`Omit<CardProps, 'children'>`, sodass `title` ein gültiges Prop ist –
geerbt von `Card` –, aber es handelt sich dabei um den *Card-Header*, nicht um den
Statistikwert. Eine Kachel mit `title` und `total` rendert einen Header mit einem
leeren Statistikbereich darunter, weshalb die falsche Kombination auf den ersten Blick nicht
fehlerhaft aussieht. Bei schmalen Containern verwendet `StatCard` eine Inline-Container-Query
(`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
wenn `icon` angegeben ist): Die Textspalte bricht sauber um (`minWidth: 0`,
`overflowWrap: 'anywhere'`), Lade-Skeletons werden auf `maxWidth: '100%'` begrenzt und
der dekorative `icon`-Wrapper (`aria-hidden="true"`) wird unterhalb von
`10rem` automatisch ausgeblendet.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel des Card-Headers |
| `subheader` | `ReactNode` | — | Untertitel des Card-Headers |
| `headerAction` | `ReactNode` | — | Slot oben rechts im Header |
| `actions` | `ReactNode` | — | Aktionszeile im Footer |
| `disablePadding` | `boolean` | `false` | Inhalts-Padding entfernen |

`Card` erweitert MUIs `Card`, sodass MUI-Props (`onClick`, `elevation`,
`sx`, …) durchgereicht werden. `CardSection` und `StatCard` werden ebenfalls
exportiert. Cards werden typischerweise in einem `<Grid>` angeordnet – `<Card>`
selbst übernimmt kein Layout.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="de" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `src` | `string` | — | Bild-URL; Fallback auf Initialen |
| `name` | `string` | — | Verwendet für Initialen + Alternativtext |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikatorpunkt |
| `badge` | `ReactNode` | — | Eck-Badge (z. B. Zähler) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Der Fallback ist **deterministisch** – derselbe Name erzeugt immer
dieselbe Farbe und dieselben Initialen, sodass Benutzer auch ohne Fotos
visuell eindeutig erkennbar sind.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="de" />

`<Badge>` umschließt MUI Badge (verwenden Sie `badgeContent` / `variant="dot"`).
Für ein Zähler-Overlay ist der `<CountBadge>`-Helper (mit `count` /
`max`) ergonomischer; `<StatusDot>` rendert einen eigenständigen
Statuspunkt:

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

`max` begrenzt den angezeigten Wert mit einem `+`-Suffix (`99+`);
`variant="dot"` zeigt einen Farbpunkt ohne Zahl an.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="de" />

Die Low-Level-Tabelle. Bevorzugen Sie für die meisten Anwendungstabellen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oder
`<AdminDataTable>` (re-exportiert aus `components/admin-filters`),
die Filterung, Sortierung, Paginierung und Zeilenaktionen hinzufügen.

`<Table>` ist konfigurationsgesteuert – übergeben Sie `columns` + `data` (es handelt sich nicht
um eine MUI-artige Komposition aus `<TableRow>` / `<TableCell>`):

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

Ab Prism 0.4.13 setzen Sie `rowHeader: true` auf die Spalte, die jeden Datensatz identifiziert. Ihre Zellen werden zu nativen Zeilenüberschriften, sodass ein Screenreader den Datensatz identifizieren kann, während er einen Messwert in einer anderen Spalte vorliest.
Die Komponente unterstützt außerdem die Props `selectable`, `sortable`, `paginated`
und `loading` (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden einen
begrenzten, per Tastatur fokussierbaren `TableViewport` mit einem lokalisierbaren `scrollLabel`.
Die Paginierung bleibt außerhalb des Scroll-Bereichs und passt sich an die Containerbreite an;
`maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen verwenden eine opake Theme-Oberfläche.
Zeilen mit `onRowClick` akzeptieren Enter und die Leertaste, wenn die Zeile selbst fokussiert ist;
Tastaturereignisse von verschachtelten Steuerelementen behalten ihr ursprüngliches Verhalten bei.

Verwenden Sie `TableColumn.minWidth` oder das `sx` der Tabelle für gut lesbare Spalten.
`AdminDataTable` akzeptiert `minWidth` für die Tabelle und `ColumnDef.minWidth` für
einzelne Spalten. Für eine zusammengesetzte MUI-Tabelle verwenden Sie denselben Viewport direkt wieder:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Belassen Sie die Paginierung außerhalb von `TableViewport`. Dieser stellt den Scroll-Bereich bereit, nicht jedoch Zeilendaten,
Sortierung oder eine zweite Paginierungsimplementierung.

Für numerische Vergleiche über einen gemeinsamen Bereich, bei denen Screenreader-Nutzer und sehende
Leser exakte Werte neben visuellen Markierungen benötigen, exportiert `@omnitron-dev/prism/components/table`
(ebenfalls re-exportiert aus `@omnitron-dev/prism/components` und dem Root)
`ComparisonScale` (zusammen mit `ComparisonScaleProps` und `ComparisonScaleRow`):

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

`ComparisonScale` rendert eine native `<table>` mit Zeilenüberschriften, einer dekorativen
SVG-Dot-Plot-Spur (`aria-hidden="true"`) und `<bdi>`-Werten. Jede Zeile verwendet
eine von vier unterscheidbaren Markierungsformen (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` wird am Anfang des Bereichs gerendert, `null` rendert `missingLabel` (Standard
`'—'`) ohne Markierung, und ungültige Grenzen, doppelte IDs, nicht unterstützte Formen oder
Werte außerhalb des Bereichs lösen einen `RangeError` aus.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="de" />

ApexCharts-Wrapper mit Theme-bewussten Standardwerten.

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

`useChart` führt Ihre Überschreibungen mit den Prism-Theme-Standardwerten
(Farben, Gitternetzlinien, Tooltips, Schriftarten) zusammen. Gehen Sie immer diesen Weg,
anstatt rohe ApexCharts-Optionen zu übergeben – so bleibt das Theming
konsistent.

Der eigenständige Entry Point `components/chart` hält Diagramme aus dem Haupt-Komponenten-Barrel einer Anwendung
heraus. Die Plotting-Bibliothek wird verzögert (lazy) geladen. Numerische Höhen reservieren den
Platz des Diagramms während des Ladens; der Wrapper kann innerhalb von Flex-/Grid-Workspaces schrumpfen.
Tooltips und Legenden erben das aktive Theme, einschließlich benutzerdefinierter CSS-Variablen-Präfixe.
`prefers-reduced-motion` deaktiviert Animationen, selbst wenn ein Aufrufer sie aktiviert.

Verwenden Sie für betriebliche Zeitreihen gerade Linien, explizite Einheiten und lokale/UTC-Zeitbeschriftungen.
`ChartSeries` akzeptiert `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` und
`Array<{ x: string | number; y: [number, number] | null }>` (für `rangeBar`- und
`rangeArea`-Intervalle, während `number[]` auf oberster Ebene für Kreis-/Ringdiagramme
numerisch bleibt). Verwenden Sie `null` (`y: null`) für fehlende Messwerte; ersetzen Sie sie nicht durch Null und verbinden Sie keine
langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`, `aria-label`) sowie eine tabellarische
Alternative bereit, wenn exakte Werte wichtig sind. Auswahlsteuerelemente sollten normale,
per Tastatur bedienbare Schaltflächen außerhalb des Bildes sein. `ChartLegends` bricht lange Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Es gibt keinen `column`-Typ – verwenden Sie `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="de" />

Slides werden als **children** übergeben (nicht als `slides`-Array-Prop):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` (Slides) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="de" />

Steuern Sie den Open-/Index-Zustand mit `useLightbox` und verteilen Sie anschließend
`getLightboxProps()` per Spread auf `<Lightbox>` (das ein `slides`-Array
entgegennimmt). Es gibt kein `controller`-Prop:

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

Tastaturnavigation (Pfeiltasten, Esc), Zoom-Steuerelemente, Vorschaubilder,
Zähler, optionale Download-/Teilen-Schaltflächen.

### Kartenpunkt-Auswahl {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

Wählen Sie einen Punkt auf der lokalen GeoJSON-Ebene aus, verschieben Sie die Karte oder heben Sie die Auswahl auf. Das Beispiel läuft mit dem mitgelieferten Map-Worker und seinen eigenen Daten.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="de" />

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

Fügt hinzu: Seitenverhältnis-Container über `ratio` (kein Layout-Shift),
Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode),
standardmäßiges Lazy-Loading (deaktivierbar mit `disableLazy`) sowie einen
optionalen Lade-`placeholder`. (`ratio` ist der Prop-Name – nicht
`aspectRatio`.) Aktualisierungen der Quelle (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) erhöhen eine interne Render-Generation, die das
zugrunde liegende `<img>` synchron neu mountet und veraltete `onLoad`/`onError`-Callbacks
von abgelösten Anfragen ignoriert, wodurch veraltete Pixel-Flashes bei schnellen `A → B → A`-Übergängen
vermieden werden.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="de" />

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

Jeder Tag hat die Form `{ id, name, slug, postCount, … }`; die Cloud skaliert
Tags proportional zu `postCount`. `variant="list"` rendert stattdessen eine
sortierte Rangliste. `onTagClick` erhält das vollständige Tag-Objekt.

## Navigation {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="de" />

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

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Der Breadcrumb-Pfad |
| `heading` | `string` | — | Seitenüberschrift oberhalb der Breadcrumbs |
| `activeLast` | `boolean` | `false` | Letzten Eintrag anklickbar halten |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift an |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von react-router), um
Breadcrumb-Links clientseitig zu halten. Geben Sie übergeordneten Einträgen echte Ziele und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle Seite wird mit `aria-current="page"` angekündigt. Zurück-, Breadcrumb- und eingeklappte Überlauf-Links erzwingen eine interaktive Zielgröße von mindestens `24 × 24` px. Diese Website enthält die Prism-Korrektur, die beide Ebenen im aktiven Theme vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Lässt sich mit `<IconButton>` oder einem beliebigen Trigger kombinieren:

`<Menu>` ist konfigurationsgesteuert – übergeben Sie `items` (ein `MenuItemDef[]`) und
steuern Sie den Open-/Anchor-Zustand mit dem `useMenu`-Hook. Es gibt keine
`<MenuItem>`- / `<MenuDivider>`-Kindkomponenten:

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

Elementstruktur: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Für Rechtsklick-Menüs wird außerdem eine `<ContextMenu>`-Variante exportiert.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="de" />

Mehrspaltiges Dropdown für Websites mit tiefer Navigation. Es ist
konfigurationsgesteuert – übergeben Sie ein `data`-Array (es gibt keine `<MegaMenuColumn>`-Kindkomponente).
Verwenden Sie `MegaMenu` (automatisch) oder die expliziten Varianten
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

<PrismExample example="nav-card" hydrate="visible" locale="de" />

Kompakte Karten für Navigations-Hubs. `<NavCard>` navigiert über
`to` + `linkComponent` (nicht `href`); `icon` ist ein `ReactNode`.
`<NavCardGrid>` bricht basierend auf `minTileWidth` automatisch um (keine feste
`columns`-Anzahl):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="de" />

Builder für die Seitenleisten-Navigation. `<DashboardLayout>` verwendet dies
intern; Sie können es auch eigenständig einsetzen:

Gesteuert über ein `data`-Prop – ein Array von Abschnitten, jeweils mit einem
optionalen `subheader` und einem `items`-Array (der aktive Zustand wird
automatisch aus dem Router abgeleitet):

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
sind die expliziten Layout-Varianten.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="de" />

Ladeleiste am oberen Seitenrand – wird bei Routenwechseln angezeigt. Übergeben
Sie ihr den aktuellen `pathname` (und optional `search`) vom
Router; sie wird abgeschlossen, sobald sich diese Werte ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard 100 ms) verhindert ein Aufblitzen bei schnellen Übergängen.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="de" />

`<Stepper>` ist konfigurationsgesteuert – übergeben Sie ein `steps`-Array (es gibt keine
separate `<Step>`-Komponente):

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

Standardmäßig horizontal; übergeben Sie `orientation="vertical"` für einen seitlichen
Stepper. `StepperActions` + `useStepper` übernehmen die Verdrahtung von Weiter/Zurück/Zurücksetzen.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein `tabs`-Array
aus `{ value, label, content }` oder kombinieren Sie `<TabPanel>`-Kindkomponenten
– `<Tabs>` erstellt die Tab-Leiste aus `value` / `label` jedes Panels
und rendert das aktive Panel. `onChange`
erhält den neuen Wert direkt.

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

Der `useTabs`-Hook verwaltet den aktiven Wert für Sie, wenn Sie ihn
außerhalb der Komponente benötigen.

Unkontrollierte Tabs wählen ein aktiviertes Element aus. Wenn jedes Element deaktiviert ist, gibt es kein
aktives Panel. Für eine schreibgeschützte Vorschau oder eine Ansicht, die auf Hydration wartet, halten Sie die
Auswahl im kontrollierten `value`- und `onChange`-Zustand. Der ausgewählte Inhalt bleibt
lesbar, während `disabled` Eingaben verhindert; das anschließende Aktivieren der Tabs behält diese
Auswahl bei.

Für einzeln schließbare Tabs setzen Sie `closable: true` für das jeweilige Element und übergeben
`onClose(value)`. Das Schließen-Symbol ist Teil dieses Tabs, und **Entf** fordert das
Schließen an, wenn der Tab den Fokus hat. Ein Klick auf Schließen wählt keinen inaktiven Tab aus.
`closeDisabled` setzt das Schließen aus, während die Auswahl verfügbar bleibt;
`closeLabel` liefert einen lokalisierten barrierefreien Namen. Dieselben Optionen funktionieren auch bei
`TabPanel`-Kindkomponenten. Das Schließen ist eine Anfrage: Der Aufrufer verantwortet Bestätigung und
Entfernen sowie im kontrollierten Modus die Auswahl. Der Fokus wandert nach dem Entfernen zum nächsten verfügbaren
Tab oder zum vorherigen Tab, wenn der letzte geschlossen wird. Wenn alle Tabs
entfernt wurden, sollte der Aufrufer das Steuerelement zum Erstellen oder eine andere logische
nächste Aktion fokussieren. Standardmäßig bleiben Tabs nicht schließbar.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="de" />

Umschließen Sie den Inhalt mit `<ScrollSpyProvider>`, markieren Sie jeden verfolgten Bereich
mit `<ScrollSpySection id="…">` und lesen Sie den sichtbaren Abschnitt
aus dem `useScrollSpy()`-Hook (`activeId`) aus, um Ihre eigene
Navigation zu steuern. Es gibt kein All-in-One-Navigations-Widget `<ScrollSpy items={…}>`:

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

Verfolgt über `activeId`, welcher Abschnitt gerade sichtbar ist. Wird von Dokumentationsseiten
verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel zurück nach oben –
übergeben Sie den aktuellen `pathname` vom Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt den Scroll-Stand bei der Navigation zurück – es ist kein schwebender
„Nach oben scrollen“-Button. Siehe dafür den `useBackToTop`-Hook.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem präzisen Zeigegerät ist der Thumb im
Ruhezustand transparent und erscheint beim Hover über den Container oder bei Tastaturfokus im Inneren.
Die Sichtbarkeit verändert die Größe des Scrollports nicht. Touch-Eingaben und der Modus für erzwungene Farben
halten native Steuerelemente auffindbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen dauerhaft sichtbaren Thumb.
`hideScrollbar` blendet die Leiste weiterhin explizit aus, während das Scrollen erhalten bleibt.
Die gemeinsame CSS-Basis verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** aus Eingabeelementen, die in react-hook-form integriert sind – Sie verwenden `<Field.Text>`, `<Field.Select>`, `<Field.Number>` usw. und kein einzelnes polymorphes `<Field>`-Element. Jedes Feld liest über `name` aus dem umschließenden react-hook-form-`FormProvider`:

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

Zu den verfügbaren Mitgliedern gehören `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` und weitere.

Jedes Textfeld erweitert die `TextField`-Props von MUI um Folgendes:

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `name` | `string` | Verweist auf das react-hook-form-Feld (erforderlich) |
| `rules` | `RegisterOptions` | Feldspezifische react-hook-form-Validierungsregeln |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Geerbt von MUI `TextField` |

Wenn Sie das Formular mit [`<SchemaProvider>`](./forms.md) umschließen, fließen Zod-Schema-Meldungen in die Felder ein (i18n-fähig); `rules` überschreibt dies pro Feld.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="de" />

Ein kleiner Status-/Kategorie-Chip (kein HTML-Formular-`<label>`). Verwenden Sie `color` + `variant` für Status-Pills; `StatusLabel` und `BooleanLabel` sind Voreinstellungen:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Der isolierte Einstiegspunkt ist `@omnitron-dev/prism/components/label`. Als Varianten stehen `soft` (Standard), `filled`, `outlined` und `inverted` zur Verfügung. Farbige Soft-Labels messen den Kontrast gegen ihre transluzente Füllung, die über die Paper-Oberfläche des Themes gelegt wird, anstatt nur gegen die Paper-Farbe allein. Sie wählen einen Farbton mit mindestens 4,5:1 Kontrast für kleinen Text und greifen bei Bedarf auf die erweiterte Tonskala von Prism zurück. Dies berücksichtigt auch Voreinstellungen mit invertierten Tonrollen im Dark Mode. Invertierte Labels verwenden ihre weiße Oberfläche als Vergleichsgrundlage.

Farben bleiben an die CSS-Variablen und das benutzerdefinierte Präfix des Themes gebunden. Reine MUI-Paletten ohne geeigneten Farbton oder Markenfarben, die erst vom Browser aufgelöst werden können, fallen auf semantischen Text zurück. `sx` kann die Darstellung überschreiben; prüfen Sie bei einer Änderung der Oberflächen- oder Textfarbe den resultierenden Kontrast. Stellen Sie zusätzlich zur Farbe immer einen ausgeschriebenen Status bereit und verwenden Sie in skalierten Visualisierungen gut lesbare Schriftgrößen.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="de" />

Entprelltes (debounced) Sucheingabefeld mit einer Schaltfläche zum Leeren:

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

Bei `debounce > 0` wird `onChange` entsprechend viele Millisekunden nach dem Ende der Eingabe ausgelöst (und erhält den unverarbeiteten String) – das erspart Ihnen das Einbinden von `useDebounce` an jeder Aufrufstelle. Eine Schaltfläche zum Leeren ist integriert. `aria-label` benennt das Eingabefeld unabhängig von seinem Platzhalter; `clearTooltip` benennt die Schaltfläche zum Leeren.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der vom Hook `useDateRangePicker` gesteuert wird – übergeben Sie den Rückgabewert des Hooks per Spread-Operator an die Komponente (Datumsangaben sind Day.js-Werte):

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

`variant` ist `'input'` (Standard) oder `'calendar'`; übergeben Sie `translations`, um den Dialog zu lokalisieren (einschließlich `loading`, `loadError` und `retry` für das On-Demand-Bundle `@mui/x-date-pickers`, das beim ersten Öffnen des Dialogs geladen wird – Escape und Abbrechen bleiben während des Ladens aktiv, Übernehmen wartet, bis die Felder geladen und validiert sind, und bei einem Ladefehler erscheint ein Banner mit `role="alert"` und einer Schaltfläche zum erneuten Versuchen). Zudem wird `<DateRangeInput>` exportiert (das zweifeldrige Inline-Formular, das den Dialog über Enter oder die Leertaste öffnet und externe `startDate`/`endDate`-Aktualisierungen selbst während des Ladens synchronisiert).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für Zeitdauer-Eingaben (TTLs, Timeouts). Der Wert ist eine Dauer **in Sekunden** (`null` = dauerhaft/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` erhält `number | null` (Sekunden). Übergeben Sie `labels`, um die Einheitenbezeichnungen zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länderauswahlmenü mit Flaggen und Suche. Es ist **asset-frei** – der Consumer stellt die `options`-Liste (und optional einen `getFlagSrc`-Resolver) bereit; Prism bündelt keine Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert und Änderungsereignis verwenden den klein geschriebenen ISO-3166-1-Alpha-2-Code.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Die Prop `toolbar` akzeptiert ein **Preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) oder eine explizite `{ items: [...] }`-Konfiguration – kein reines Array:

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

Änderungen werden synchron bei der Editor-Transaktion übermittelt; entprellen (debouncen) Sie aufwendige Persistenzvorgänge oder Vorschauen im Host, nicht den maßgeblichen Entwurf. Deaktivierte Toolbar-Elemente leiten `disabled` direkt an `ButtonBase` weiter, sodass nicht verfügbare Befehle bei der Tab-Navigation übersprungen werden und nicht ausgelöst werden können; `useToolbarState` wertet `canUndo` und `canRedo` unabhängig voneinander aus, sodass ein leerer Undo-Stack niemals das Redo deaktiviert.

Für kleinere Bundles, wenn eine Route keine Syntaxhervorhebung oder Bearbeitung benötigt:

- Importieren Sie `Editor` aus `@omnitron-dev/prism/components/editor/plain`, um dieselben Toolbar-Presets und einfache bearbeitbare Codeblöcke (unter Beibehaltung des Sprachattributs des Codeblocks) zu erhalten, ohne lowlight-Grammatiken oder die Sprachauswahl mitzubündeln.
- Importieren Sie `TipTapRenderer` und `registerTipTapNode` aus `@omnitron-dev/prism/components/tiptap-renderer` für eine schreibgeschützte Anzeige, ohne Editor-Abhängigkeiten einzubinden.

Das Speicherformat ist das JSON-Dokument von TipTap – portabel zwischen Bearbeitung und Ansicht, indexierbar für die Volltextsuche und sicherer als rohes HTML. (Der Renderer-Export heißt `TipTapRenderer` – achten Sie auf das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte TipTap-Dokumente, Markdown oder HTML anzuzeigen. Importieren Sie das Stylesheet einmalig am Einstiegspunkt der Anwendung, wenn der Inhalt hervorgehobenen Code enthält. Der Renderer wählt das Format anhand des übergebenen Inhalts aus.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`, `markdownComponents` und `routerLinkComponent` (übergeben Sie eine Router-fähige `Link`-Komponente, damit interne Links clientseitig bleiben).

Wenn Sie Markdown und bereinigtes HTML ohne Grammatiken für Syntaxhervorhebung rendern möchten, importieren Sie `MarkdownView` (mit `MarkdownProps`) aus `@omnitron-dev/prism/components/markdown-view` – diese Komponente durchläuft `rehypeRaw` → `rehypeSanitize` → benutzerdefinierte `rehypePlugins`, unterstützt `embeddedMedia="text"` und lässt `rehype-highlight` weg (`Markdown` in `content-renderer` umschließt `MarkdownView` mit Syntaxhervorhebung).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="de" />

Eine Befehlspalette im Stil von `Cmd+K`. Sie verwaltet ihren Öffnungszustand selbstständig über `triggerKey` (Standard `'k'` + Meta-Taste der jeweiligen Plattform) – übergeben Sie einfach `actions`:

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

Jede Aktion hat die Form `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Unscharfe Suche (Fuzzy-Matching) über Titel und Schlüsselwörter; Pfeiltasten + Enter; Esc schließt die Palette. Übergeben Sie `open` / `onOpenChange` für den kontrollierten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filter-Toolbar oberhalb von Admin-Tabellen – Filtertypen `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Der Zustand ist zentralisiert: Deklarieren Sie `filters` (ein `FilterConfig[]`), verwalten Sie ein einzelnes `values`-Objekt und aktualisieren Sie es über ein einziges `onChange`:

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

Jeder Filter hat die Struktur `{ key, type, label, options?, … }`. Das Modul exportiert außerdem `AdminDataTable`, `StatusChip` und `AmountCell` für Admin-Tabellenoberflächen (alternativ können Sie `AdminDataTable` einzeln aus `@omnitron-dev/prism/components/admin-filters/admin-data-table` und `StatusChip` einzeln aus `@omnitron-dev/prism/components/admin-filters/status-chip` importieren, um die vollständige Filter-Toolbar und das Icon-Barrel aus einem Route-Chunk herauszuhalten). Übergeben Sie `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) an `AdminDataTable`, um Kontrollkästchen für die Zeilenauswahl und Auswahlansagen zu lokalisieren. (Es gibt keinen `<AdminFilters>`-Export und keine integrierte Funktion zum Speichern als Ansicht.) Steuerelemente brechen innerhalb der verfügbaren Breite um. Ein `search`-Filter wächst, um freien Platz zu nutzen; Auswahl- und Bereichssteuerelemente schrumpfen, bevor sie überlaufen können. Verwenden Sie ein entprelltes Suchfeld pro Toolbar.

Datumsbereiche speichern `<key>From` und `<key>To`; numerische Bereiche speichern `<key>Min` und `<key>Max`. Das Aktualisieren eines Datumsbereichs gibt beide Grenzen in einem einzigen `onChange` aus und behält andere Filterwerte bei. Übergeben Sie `dateRangeTranslations` und `dateRangePickerTranslations` an `<FilterToolbar>`, um `date-range`-Eingaben und Kalender-Popovers zu lokalisieren; ein filterspezifischer `placeholder` bei einem `date-range`-Eintrag überschreibt den gemeinsamen Datumsbereich-Platzhalter. Ein Teilbereich – einschließlich der Zahl Null – gilt als aktiv und kann zurückgesetzt werden. `onReset` ermöglicht es dem Host, seine eigenen Standardwerte wiederherzustellen.

## Layout und Hilfskomponenten {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="de" />

Seitenpanel — links, rechts, oben, unten:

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

Verwenden Sie `width` für linke/rechte Anker und `height` für obere/untere
(es gibt kein voreingestelltes `size`-Prop). Varianten über das Prop `variant`:
- `temporary` (Standard) — überlagert den Inhalt und schließt beim Klick auf den Backdrop
- `persistent` — schiebt den Inhalt beiseite
- `permanent` — immer sichtbar

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein vertikaler Content-Wrapper (konsistenter Abschnitts-`gap`,
optionales `fill`). Er rendert **keinen** Titel-/Breadcrumb-Header
— setzen Sie `<Breadcrumbs>` + eine Überschrift darüber zusammen oder
verwenden Sie ein Layout. Für Breadcrumbs verwenden Sie die eigenständige
`<Breadcrumbs>`-Komponente (siehe oben):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Verwenden Sie `DocSidebar` für Seiten und `DocSectionNav` für Überschriften
innerhalb der aktuellen Seite. Geben Sie jeder Seite eine stabile ID und ein
`href`, damit sie in einem anderen Tab geöffnet werden kann. Übergeben Sie die
aktuelle Seiten-ID als `activeId`. Für ein Kapitel, das nur Themen gruppiert,
geben Sie `children` an und lassen `href` weg.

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

#### Aktuelle Seite vor der Aktivierung wiederherstellen {#sidebar-position}

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initializer
für die aktuelle Seite automatisch. Ein benutzerdefinierter Index kann dasselbe
Verhalten nutzen. Platzieren Sie sein Root-Element **innerhalb** eines scrollbaren
`nav` oder `aside`. Verwenden Sie auf dem Server und dem Client einen stabilen
Titel und eine stabile ID für das erste Element.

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

Lumen erfasst einen Initializer pro Dokument. Er berücksichtigt den Tastaturfokus,
Fragment-Ziele innerhalb der Sidebar sowie das manuelle Scrollen eines Lesers.
Der Server-Hook gibt ein leeres Objekt zurück, wenn kein sammelnder Renderer
vorhanden ist oder wenn er deaktiviert ist. Bei deaktivierten Skripten bleibt
der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert — übergeben Sie ein `items`-Array
(es gibt kein `<Accordion.Item>`-Kindelement). Standardmäßig ist nur ein Panel
geöffnet; übergeben Sie `multiple`, um mehrere geöffnete Panels zuzulassen:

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

Struktur eines Elements: `{ id, title, subtitle?, content, icon?, disabled? }`.
Ein `<SimpleAccordion>`-Convenience-Wrapper wird ebenfalls exportiert.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das Modul `animate` exportiert `AnimateBorder` — eine `Box` mit einem
animierten Verlaufsrahmen — sowie `MotionLazy`, einen Provider, der
framer-motion-Features per Lazy Loading nachlädt (es gibt keinen generischen
`<Animate type="fade-up">`-Entrance-Wrapper):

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

<PrismExample example="svg" hydrate="visible" locale="de" />

Bindet ein SVG inline ein und wendet eine Farbe per CSS-Maske an (nutzt
standardmäßig `currentColor` — übergeben Sie eine beliebige CSS-Farbe, z. B.
ein Theme-Token über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

So können Sie Icons einfärben, ohne für jede Farbe eine eigene Kopie exportieren zu müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

In-App-Einstellungs-Drawer (Theme-Modus, Layout, Farb-Preset).
Umschließen Sie die App mit `<SettingsProvider>`, binden Sie `<SettingsDrawer>`
einmalig ein und öffnen Sie ihn über den Hook `useSettingsDrawer` — es gibt
keine einzelne `<Settings>`-Komponente mit `open`/`onClose`-Props:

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

Der Zustand wird durch den Prism-Einstellungs-Store (`useSettingsStore`
aus `@omnitron-dev/prism/state`) verwaltet und in localStorage persistiert.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed von Änderungen (es gibt keine einzelne `<Changelog>`-Komponente
— setzen Sie eine `<ChangelogTimeline>` aus `<ChangelogEntry>`-Kindelementen
zusammen):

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

## Barrierefreiheit — im gesamten Katalog {#accessibility--across-the-catalog}

Jede interaktive Komponente bietet:

- **Fokus-Management** — `useFocusTrap` in Modals/Drawers,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) beim Schließen.
- **Tastaturnavigation** — vollständige Unterstützung für Menüs, Tabs,
  Stepper, Command Palette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Texte** — `srOnly`-Style-Helper, `SkipLink` und
  `announceToScreenReader` (`@omnitron-dev/prism/core`) für reine Icon-Buttons
  und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen berücksichtigen `prefers-reduced-motion`.

Buttons / Inputs / Selects erben die Barrierefreiheits-Basis von MUI v9,
die standardmäßig WCAG 2.1 AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über
das Standard-Prop `ref` bereit. React 19 leitet `ref` direkt über die Props
weiter — es gibt **keinen `forwardRef`-Wrapper**, durch den man hindurchreichen
müsste, und auch Aufrufstellen benötigen kein `React.forwardRef`.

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

Komponenten, die ein imperatives Handle bereitstellen, hängen den Handle-Typ
über ein Feld `ref?: Ref<HandleType>` an ihr Props-Interface an — identische
Ergonomie an der Aufrufstelle, ohne `useImperativeHandle`-Boilerplate auf
Konsumentenseite.

## MUI v9 Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) re-exportiert Prism die `slotProps`-API von MUI v9.
Die älteren Formen `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funktionieren aus Gründen der Abwärtskompatibilität weiterhin, geben im
MUI-v9-Dev-Modus jedoch eine Deprecation-Warnung aus — migrieren Sie bei
jeder Änderung einer Aufrufstelle auf `slotProps={{ input: { … } }}` usw.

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

Dieselbe Migration gilt für Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) und Autocomplete
(`componentsProps` → `slotProps`).

## Komponenten-Imports {#per-component-subpaths}

Verwenden Sie das Komponenten-Barrel für die unten aufgeführten Steuerelemente. Der [Paketindex](../../reference/api-index.mdx) listet dedizierte Einstiegspunkte für größere Features auf, wie etwa die Karte und den Research-Editor.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Weitere Exporte {#also-exported}

Diese Komponenten werden aus `@omnitron-dev/prism/components` exportiert und hatten
hier bislang keinen eigenen Eintrag. Sie sind mit ihren echten Signaturen statt
erfundener Beispiele aufgeführt — was fehlte, war der Hinweis auf ihre Existenz.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Windowed-Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile expandieren kann, ohne das Scrollen zu stören. Halten Sie `getKey` stabil und übergeben Sie beim Umsortieren ein neues `items`-Array, damit zwischengespeicherte Zeilenmessungen über Scrollvorgänge und unabhängige Parent-Renders hinweg erhalten bleiben. Setzen Sie `maxHeight`, wenn der Parent in der Höhe nicht begrenzt ist, z. B. innerhalb eines Dialogs (wendet `contain: 'content'` statt `'strict'` an, sodass Viewports mit automatischer Höhe sichtbar bleiben). `onEndReached` misst die tatsächliche Scroll-Distanz gegen `loadMoreThreshold` und feuert einmal pro Erreichen des Schwellenwerts (und erneut, wenn ein angehängter Tail im Bereich bleibt) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Kindelement mit einer Grid-Zelle |
| `ContentRoot` | styled `div` | Der typografische Container, in den der Content-Renderer zeichnet |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit optionaler kompakter Rail |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (in `content-renderer`) fügt Syntax-Highlighting hinzu; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) rendert bereinigtes Markdown + HTML ohne Highlighting-Grammatiken |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne das Dataset des Pickers zu laden (eigenständiger Subpath `@omnitron-dev/prism/components/emoji`; der Fehlerzustand von Twemoji-SVGs bleibt pro `native`-Glyphe isoliert) |
| `FlagIcon` | `{ code, … }` | Landesflagge, wie sie von `Field.CountrySelect` verwendet wird |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Icon zurückfällt, wenn die Quelle fehlschlägt |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert direkt im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie unter [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider — für eine Oberfläche ohne übergeordneten `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` entwickelt wurde |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legendenzeilen, unabhängig von einem Diagramm verwendbar |
| `ChartLoading` | `{ sx, className, type }` | Skeleton in Diagrammform |

### Navigation-Interna {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini`
bilden die Navigations-API und sind weiter oben dokumentiert. Die Bausteine, aus
denen sie zusammengesetzt sind — `Nav`, `NavList`, `NavSubList`, `NavItem`,
`NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`,
`NavSubheader` — werden exportiert, damit ein Projekt eine Navigationsform bauen
kann, die von den vier Presets nicht abgedeckt wird. Greifen Sie nur dann auf sie
zurück; die Presets bringen das Barrierefreiheitsverhalten bereits mit.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben eine eigene
Seite: [Karten](./maps.md). Die `Field.*`-Eingabefelder finden Sie unter [Formulare](./forms.md).

## Forschungsdokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown → typisiertem Dokument → React. Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Es unterstützt GFM, stabile Unicode-Überschriftenanker, Hinweise (Admonitions), Tabs, KaTeX und strikte Mermaid-Diagramme. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur und Diagnosemeldungen zurück; Knotenattribute behalten ihre Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Ausdrücke, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachteltem `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind reguläre, vom Host verwaltete React-Komponenten mit expliziter versionierter Prop-Validierung. Der Quelltext kann weder JavaScript importieren noch Komponenten registrieren oder Zugriff gewähren. Registries gehören jeweils zu einem einzelnen Dokument und nicht zu einem prozessweiten Zustand. `TipTapRenderer` stellt außerdem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen bleiben standardmäßig unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben mit Quelldiagnosen inaktiv. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext bei; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht verändern; das gerenderte SVG wird bereinigt und als isoliertes SVG-Bild dargestellt, wobei die Layout-Stile erhalten bleiben, ohne vom Dokument gesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Bildgrenze des Browsers deaktiviert Scripting und externe Ressourcen. Theme-Wechsel werden serialisiert. Diagramme werden bis zu ihrer natürlichen Breite zentriert und schrumpfen auf schmalen Bildschirmen auf 75 %, bevor horizontal gescrollt wird; benutzerdefinierte Renderer können `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` wiederverwenden. Übergeben Sie `sourceProfile="docusaurus"`, wenn Sie Inhalte rendern, die explizite `{#id}`-Überschriftenanker, Fragment-Links mit Namespace und Callouts im Docusaurus-Stil verwenden (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts mit zusätzlichen Doppelpunkten, wörtliche nicht gepaarte Öffner, intakte Code-Fences innerhalb von Code/Mathematik/rohem HTML sowie Callouts unmittelbar nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`). Für das Rendern nicht vertrauenswürdiger oder privater Nachrichten unterstützen `Markdown` aus `@omnitron-dev/prism/components/content-renderer` und `MarkdownView` aus `@omnitron-dev/prism/components/markdown-view` `embeddedMedia="text"`, um Bildbeschreibungen anzuzeigen und gleichzeitig normale Links anklickbar zu halten. Limits für Quelle, AST, Blöcke und Kanten begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft im Main-Thread des Browsers. Vom Host verwaltete Widgets müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer übernimmt die Darstellung, keine Beweisprüfung oder domänenspezifische Beweissemantik. Der Host ist verantwortlich für unveränderliche Revisionsidentität, Digest-Verifizierung, Autorisierung und Veröffentlichung. Unbekannte oder fehlschlagende Blöcke bewahren ihren Quelltext, anstatt eine erfolgreiche Verifizierung vorzutäuschen.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Ein blockorientierter wissenschaftlicher Editor auf Basis von Tiptap/ProseMirror mit demselben Vertrag für Markdown, Mathematik, Diagramme und Widgets wie `ResearchDocument`.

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

`initialSource` ist bewusst nur als Anfangswert gedacht und kein bei jedem Tastenanschlag kontrollierter String. Ersetzen Sie den React-`key`, wenn Sie eine andere Version laden oder einen Konflikt explizit auflösen. `onChange` erhält einen synchronen, unveränderlichen `ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein Speichervorgang wartet nicht auf eine entprellte (debounced) Aktualisierung. Persistieren Sie das zurückgegebene Markdown und nicht das interne ProseMirror-JSON. Der Host ist verantwortlich für Revisionen, Autorisierung, Speicheranfragen, Konflikte und Zusammenarbeit.

| Prop | Zweck |
| ---- | ----- |
| `initialSource` | Initiales Markdown. Der Originalquelltext bleibt für unveränderte Blöcke erhalten. |
| `onChange` | Transaktions-Snapshot; halten Sie den neuesten Snapshot in einem Ref vor, um ein erneutes Rendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()` und `focus()`. |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Oberfläche. |
| `maxSourceLength` | Längenbegrenzung des Quelltexts in UTF-16-Codeeinheiten, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Editor-Steuerelemente und gemeinsame Labels für die wissenschaftliche Vorschau. |
| `widgets` | Explizite, bereichsgebundene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche `{ id, label, source, keywords? }`-Blockvorlagen, die vom Host bereitgestellt werden. |
| `blockControls` | Zeigt eine kontextbezogene Block-Randleiste an (Standard `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften, Listen, Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen besitzen eine bearbeitbare Struktur. Blockgleichungen, Diagramme, registrierte Widgets und nicht unterstützte Syntax bewahren ihren Quelltext als atomare Blöcke mit einer wissenschaftlichen Vorschau und einem Quelldialog. Die kontextbezogene Randleiste bietet Einfügefunktionen sowie ein Blockmenü am fokussierten oder mit dem Mauszeiger überfahrenen Block. Ziehen Sie am Griff, um Blöcke neu anzuordnen; auf Touch-Geräten verwenden Sie das Menü. Mit Strg/Command + Alt + Auf/Ab verschieben Sie den aktuellen Block ohne Zeigegerät. Alle drei Wege nutzen identitätsbasierte ProseMirror-Transaktionen, weisen veraltete Identitäten ab und erhalten den Cursor innerhalb eines verschobenen Absatzes. Jede einzelne Blockoperation bildet einen unabhängigen Rückgängig-Schritt, getrennt von angrenzenden Eingaben. Die Labels `blockMenu` und `dragBlock` sind lokalisierbar. Für das Dokument wird nur eine einzige Randleiste gemountet; wissenschaftliche Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert. Bearbeitungen des gesamten Dokuments oder einzelner Blockquelltexte sind explizite Operationen. Der Wechsel in `readOnly` schließt geöffnete Bearbeitungsdialoge und sperrt Transaktionsbefehle. Nicht unterstützte Tabellenspannen und Operationen über dem Budget werden abgewiesen und nicht stillschweigend verflacht oder abgeschnitten; weist ein ProseMirror-Filter eine Transaktion für das Dokument, den Blockquelltext oder die Link-Bearbeitung ab, löst der Editor `source_rejected` aus und lässt den Dialog mit der unveränderten Benutzereingabe geöffnet.

Unberührte Blöcke behalten ihre ursprünglichen Zeilenenden und ihre Syntax bei. Bearbeitete unterstützte Blöcke werden mit Markdown-Escaping serialisiert. Dies stellt **keine** Garantie für exakte Byte-Erhaltung nach jeder Bearbeitung dar: Die Übertragung über die HTML-Zwischenablage kann gewöhnliches Markdown kanonisieren. Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte Formatierungen bleiben erhalten. Links im Referenzstil, ausgerichtete Tabellen und unbekannte Konstrukte bleiben Quelltextblöcke, statt destruktiv angenähert zu werden. Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; halten Sie unveränderliche Editionsidentitäten und Quelllokalisatoren im Modell Ihrer Anwendung vor.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung unveränderter Blöcke wird pro unveränderlichem ProseMirror-Knoten zwischengespeichert. Serialisierung und strukturelle Validierung verursachen weiterhin Kosten proportional zur Dokumentgröße, und auch React-Node-Views sind mit Aufwand verbunden. Messen Sie die Browser-Eingabelatenz getrennt vom Parsing oder der Serialisierung; es wird keine Garantie für konstante Bearbeitungszeiten oder beliebige Dokumentgrößen gegeben.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das Datenmodell ist unabhängig von den React-Flow-Knotenkoordinaten. Eine Relation ist ein eigenständiger Knoten (First-Class Node) mit geordneten, benannten Eingabe- und Ausgabevorkommen; sie wird nicht zu unverbundenen paarweisen Kanten abgeflacht.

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

Die Komponente zertifiziert die Relation nicht. Der Host bestimmt, ob sie ein Zitat, eine Hypothese, eine Ableitung oder eine andere Relation darstellt. Mehrfach vorkommende Beteiligte in unterschiedlichen Rollen bleiben erhalten, und Zyklen sind zulässig. Die Eingabevalidierung weist doppelte Identitäten und verwaiste Referenzen ab. Entitäts- und Relations-IDs besitzen unabhängige Namespaces.

| Prop | Zweck |
| ---- | ----- |
| `data` | `KnowledgeGraphData` mit Entitäten und Relationen. |
| `visibleBudget` | Maximal sichtbare Entitäts- und Relationsknoten; Standard ist 300. |
| `labels` | Lokalisierte Steuerelemente, Anweisungen und Diagnosemeldungen. |
| `onSelect` | Auswahl von Entitäten oder Relationen einschließlich Aufhebung der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach einem Ziehvorgang; keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Karte, Standard ist 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Raum zwischen gemessenen Rollen-Labels und Knoten; Standard ist 8. |
| `edgeLabelMaxWidth` | Maximale Label-Breite vor dem Umbruch in Canvas-Einheiten; Standard ist 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Karte teilen sich dieselbe Auswahl. Das Erweitern-Steuerelement öffnet einen barrierefreien Vollbild-Arbeitsbereich, dessen Dialog seinen barrierefreien Namen vom sichtbaren Graphtitel (`aria-labelledby`) bezieht und dabei Auswahl sowie Layout beibehält; Escape oder Einklappen schließt den Dialog und setzt den Tastaturfokus zurück auf die Erweitern-Schaltfläche (`labels.title`, `labels.expand` und `labels.collapse` lokalisieren diese Steuerelemente). Tastaturzugängliche Index-Steuerelemente und eine Listenansicht bieten Alternativen zur räumlichen Navigation. Eine begrenzte Nachbarschaft nimmt eine Relation nur zusammen mit all ihren Endpunkten auf. Die Benutzeroberfläche meldet ausgelassene Relationen explizit. Ein großer Graph beginnt mit einem Index, aus dem der Benutzer eine Nachbarschaft auswählt; eine fehlende Kante in dieser Ansicht bedeutet nicht, dass keine Beziehung existiert. Übergeben Sie ausschließlich autorisierte Daten: Dieses Darstellungsbudget ist keine Zugriffskontrolle, kein Speicherlimit und kein Ersatz für serverseitige Paginierung. Das Standardraster ist ein deterministisches Start-Layout, keine kausale Reihenfolge. Verwenden Sie `entityNodeId` und `relationNodeId`, wenn Sie Koordinaten bereitstellen.

Rollen-Labels teilen sich eine gemeinsame vermessene Platzierungsebene. Jedes geordnete Vorkommen behält seinen vollständigen Text und seine Identität, einschließlich mehrfach vorkommender Beteiligter. Prism misst die gerenderte Label-Box, bricht lange Rollen um und platziert Boxen mit Abstand zu anderen Labels und Knoten. Verschobene Labels erhalten eine gepunktete Führungslinie zu ihrem eigenen Pfadmittelpunkt. Die Platzierung ist für die gemessene Geometrie deterministisch; sie beansprucht kein global minimales Layout und kodiert keine semantische Priorität über die Position.

Die Komponente berechnet die Platzierung neu, wenn sich Pfade, Text, Schriftarten oder Knotenabmessungen ändern. Verschieben und Zoomen transformieren dieselbe Weltgeometrie. Das Einpassen-Steuerelement schließt Labels außerhalb der Knotengrenzen mit ein; nachfolgende Bearbeitungen behalten den Viewport des Benutzers bei. Alle aufgenommenen Kanten bleiben gemountet, sodass Viewport-Culling keine Rollen stillschweigend verwerfen oder deren Platzierung verändern kann. `visibleBudget` begrenzt weiterhin die aufgenommene Inzidenzprojektion. Wählen Sie eine Linie aus, um deren Relation und ihre vollständige geordnete Port-Liste zu inspizieren; der durchsuchbare Index bleibt eine Tastaturalternative. Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, um verschachtelte Nachbarschaftsnavigation (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) unter Beibehaltung des Fokus zu verwalten.

### Engine-Auswahl und Funktionsumfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack und vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein vorgefertigtes Block-Erlebnis auf Basis von ProseMirror; Lexical bietet ein eigenes Editor-State- und Plugin-System; Slate/Plate, Milkdown, Editor.js und Quill bieten andere Integrationsverträge. Keine dieser Alternativen ist für diesen Workload automatisch schneller. Der gewählte Ansatz hält das vom Host gesteuerte MUI-Design von Prism, die Beibehaltung von Markdown und das wissenschaftliche Rendering unter einem gemeinsamen Vertrag zusammen. Die [Performance-Richtlinien](https://tiptap.dev/docs/guides/performance) von Tiptap sind in die Transaktions-Subscriptions und das isolierte React-Rendering eingeflossen.

Für inspizierbare, interaktive Beziehungsdiagramme kommt React Flow zum Einsatz. Dessen [Performance-Richtlinien](https://reactflow.dev/learn/advanced-use/performance) fließen in stabile Node-Komponenten, memoisierte Projektionen und begrenzte Ansichten ein. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben nach Messung der tatsächlichen Skalierung mögliche Optionen auf Host-Ebene für aggregierte Übersichten. Die aktuelle Komponente ist weder ein unbegrenzter Canvas für Millionen von Knoten noch eine semantische Reasoning-Engine. Beide Komponenten unterstützen anwendungseigene Labels, Daten, Richtlinien und Extension-Registries; keine der beiden setzt ein bestimmtes Domänen-Backend voraus.

Der Prism-Research-Editor ist eine eigenständig implementierte Oberfläche auf Basis des offenen Tiptap/ProseMirror-Kerns. Er enthält nicht das kostenpflichtige Tiptap-Notion-Template. Der Block-Interaktionsstil ist weder ein Speicherformat noch ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten, Offline-Entwürfe, domänenspezifische semantische Befehle und Beweisprüfungen erfordern explizite Host-Protokolle und werden durch die Block-Steuerelemente nicht impliziert. Die Browser-Akzeptanzsuite deckt echtes Drag-and-Drop, Tastaturnavigation, schmale dunkle Layouts, Barrierefreiheit und exakte serialisierte Source-Snapshots ab. Eine separate 2000-Block-Tippstichprobe erfasst beforeinput-zu-Animation-Frame-Timings; dabei handelt es sich um lokale Diagnosemessungen und nicht um reale INP-Feldwerte oder die Behauptung, der schnellste Editor zu sein.

### Weitere exportierte Komponenten {#additional-exported-components}

| Komponente / Hilfsfunktion | Einstiegspunkt | Zweck |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Durchsuchbare Emoji-Auswahl (~80 kB gz Datensatz; über den Subpath importieren, um sie auf die jeweilige Route zu begrenzen) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer für einzelne Emoji-Glyphen ohne den Suchkatalog des Pickers |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Bereinigter Markdown- und HTML-Renderer ohne Grammatiken für Syntax-Highlighting |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Schreibgeschützte, strukturierte TipTap-Darstellung ohne Editor-Abhängigkeiten |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Barrierefreie numerische Vergleichstabelle mit gemeinsamem Wertebereich und unterscheidbaren SVG-Formen |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barrierefreie Paginierungsleiste mit opakem Cursor (`first`, `previous`, `next`, `pending`, `labels`, `status`) und Fokus-Erhalt |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Serverneutrale Hilfsfunktionen für exakte Dezimal- und Coin-Betragsformatierung (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Serverneutrale Factory für Update-Monitore ohne React oder MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Horizontale Elementleiste mit CSS-Scroll-Snap, responsivem `itemWidth` und hover-sensitiven Scroll-Pfeilen |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Locale-bewusster Countdown-Status-Chip mit Übergängen über `later` → `soon` → `urgent` → `overdue` und einem `<time>`-Tooltip |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Einklappbarer `tile`/`banner`/`compact`-Platzierungs-Slot mit layout-erhaltendem Ladezustand |
| `useAccordion` | `@omnitron-dev/prism/components` | Hilfsfunktion für kontrollierten/unkontrollierten Akkordeon-Status |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperativer Boundary-Auslöser und Hilfsfunktionen zum Parsen von Stack-Frames |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown-Spoiler-Plugin und Hilfsfunktionen für die HTML↔Markdown-Konvertierung |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Anpassbare TipTap-Toolbar-Primitive und -Erweiterungen |

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Console importiert seine Komponenten über dedizierte Paket-Einstiegspunkte. Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als auch Typdeklarationen, sodass Anwendungen Navigation, Feedback und Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren zu laden.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen können unabhängig voneinander importiert werden:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (sowie dedizierte `*/styles.css`-Stylesheet-Subpaths für `content-renderer`, `knowledge-graph`, `map`, `research` und `research-editor`).

Verwenden Sie `@omnitron-dev/prism/core` (oder `@omnitron-dev/prism/core/ltr` für feste LTR-Anwendungen ohne `stylis-plugin-rtl`) für `PrismProvider` und die zugehörigen Core-Hooks, `@omnitron-dev/prism/ui` für leichtgewichtige MUI-v9-Primitive und `PrismDatePicker`, `@omnitron-dev/prism/layouts` für die Layout-Komposition, `@omnitron-dev/prism/state` für Stores, `@omnitron-dev/prism/netron` für RPC und Auth-Guards sowie die serverneutralen Einstiegspunkte `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, wenn Client-UI-Abhängigkeiten vermieden werden sollen. Der Root-Barrel-Export bleibt kompatibel, aber Opt-in-Importe geben Konsumenten eine präzisere Kontrolle über ihren Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — ganzseitige Kompositionen aus Komponenten
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — alle 55 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
