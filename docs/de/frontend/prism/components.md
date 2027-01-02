---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenreferenz für die Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe, probieren Sie das Beispiel aus und öffnen Sie **Source code**, um das TypeScript zu inspizieren.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Gehe zu |
| --- | --- |
| Einen Fehler erklären oder Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Ein Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Eine Seite anordnen | [Layout-Hilfsprogramme](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Einen Dokument-Workspace zusammenstellen | [Dokument-Layout](#doclayout) oder [Research-Workspaces](./research.md) |

Verwenden Sie [Blöcke](./blocks.md) für vollständige Bildschirmbereiche.
Prüfen Sie vor der Integration einer Komponente die [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog).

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Steuert Icon und Farbe |
| `title` | `ReactNode` | — | Fette Einleitungszeile |
| `onClose` | `() => void` | — | Callback zum Schließen (rendert die Schließen-Schaltfläche nur, wenn `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Visuelles Gewicht |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen (erforderlich, damit `onClose` eine Schaltfläche rendert) |

**`<FormAlert>`** ist die kanonische Oberfläche für **Inline**-Formularfehler —
Toast/Snackbar ist flüchtigen Hintergrundereignissen vorbehalten.
Standardmäßig ist `severity="error"` gesetzt; übergeben Sie die Meldung als
**children** (es gibt kein `error`-Prop). In Kombination mit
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

Halten Sie den Editor eingehängt (mounted), wenn ein neuer Build eintrifft. Erstellen Sie einen Monitor pro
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
Status-Endpunkt, der die Sperre (Hold) explizit autorisiert oder beendet. Entscheiden Sie vor der Aktivierung
einer blockierenden Reaktion, wie jeder Zustand dargestellt werden soll.

| Snapshot | Was Benutzer sehen | Wann er sich ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Auch der initiale Server-Snapshot, vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht-blockierende Ankündigung | Optionales `checkAt` in Epoch-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen kann keine Sperre starten. |
| `holding` | Ein Modal mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während der Sperre verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht-blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein kann kein Update belegen. |

`useUpdateMonitor` startet und gibt den Observer zusammen mit seiner Komponente frei.
Die Standardintervalle betragen normalerweise 60 Sekunden und 5 Sekunden im blockierten Zustand.
Lesevorgänge laufen nach 5 Sekunden in ein Timeout. Ausgeblendete oder Offline-Tabs beenden das Polling und
prüfen bei Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann keine Sperre aufheben. Lassen Sie das
Formular hinter dem Modal eingehängt. Escape-Taste und Klicks auf den Hintergrund (Backdrop) können es nicht schließen.
Der Monitor lädt den Tab niemals neu und wiederholt keine Benutzeroperation.
Um den Monitor in einem frühen Bootstrap-Modul oder in serverneutralem Code zu initialisieren,
ohne React oder MUI einzubinden, importieren Sie `createUpdateMonitor` (sowie die Typen
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
aus `@omnitron-dev/prism/update-monitor` — es exportiert exakt dieselbe Factory
wie `@omnitron-dev/prism/components/alert`, belässt aber `useUpdateMonitor` und
`UpdateNotice` im UI-Einstiegspunkt.
Sehen Sie, wie [Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exportiert außerdem `<NotificationCenter>`, einen
tastaturzugänglichen Benachrichtigungsdialog, der von Console und kollaborativen
Research-Workspaces verwendet wird. Das Öffnen des Dialogs markiert Elemente niemals automatisch als gelesen;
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

Flüchtige globale Benachrichtigungen. `<PrismProvider>` bindet einen
Snackbar-Host **nicht** automatisch ein — umschließen Sie Ihre App vor dem Aufruf von `useSnackbar()` mit `<SnackbarProvider>` (aus
`@omnitron-dev/prism/components/snackbar` oder `@omnitron-dev/prism`):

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

| Prop | Typ | Standard |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` stellt außerdem die Kurzformen `success` / `error` / `warning` /
`info` / `close` bereit. Konfigurieren Sie `defaultDuration`, `defaultPosition`
und `sx` auf `<SnackbarProvider>` (`maxSnackbars` ist aus Kompatibilitätsgründen im Props-Typ
deklariert, wird aber zur Runtime ignoriert: Es wird maximal eine Snackbar gleichzeitig
gerendert, und jedes `show()` ersetzt die aktuelle).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="de" />

`<ConfirmDialog>` ist eine kontrollierte Komponente — reichen Sie `open` /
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

`onConfirm` kann asynchron sein — übergeben Sie `loading`, um einen Spinner
anzuzeigen, während es aufgelöst wird. Intern schützt `<ConfirmDialog>` sowohl `onConfirm` als auch
`onClose` mit einer synchronen `acting`-Ref, sodass schnelle Doppelklicks oder wiedereintretende
Callbacks ignoriert werden, bevor React den deaktivierten Zustand übernimmt, und asynchrone Aktionen
gesperrt bleiben, solange `loading` aktiv ist. Ein `<DeleteDialog>`-Preset wird ebenfalls exportiert. Übergeben Sie
`mobileSheet` (Standard `false`) an `<ConfirmDialog>` oder `<DeleteDialog>` — oder
wenden Sie den aus `@omnitron-dev/prism/components/confirm-dialog` exportierten `mobileDialogSheetSx`-Helper
auf einen benutzerdefinierten MUI-`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` an —, um unterhalb von `sm`
ein Bottom-Sheet zu rendern (bis zu `90dvh`, Safe-Area- und `env(keyboard-inset-height)`-fähig,
mit scrollbarem Inhalt und umbrechenden Aktionen), während Desktop, `fullScreen`
und `scroll="body"` unverändert bleiben.

Für lange operative Prüfungen, bei denen Titel und Entscheidungsschaltflächen beim
Scrollen durch Nachweise sichtbar bleiben müssen, exportiert `@omnitron-dev/prism/components/confirm-dialog`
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

Lassen Sie `onClose` weg, solange eine Prüfung nicht sicher verworfen werden kann; der Fokus kehrt nach dem
Schließen über `useOverlayFocusReturn` zum Auslöser zurück.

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
einzelnes Kind-Element (kein Fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="de" />

Ladebalken über den gesamten Viewport — typischer Einsatz ist der Suspense-Fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Übergeben Sie `portal`, um über ein Portal zu rendern, oder überschreiben Sie den
Fortschrittsindikator über `slots.progress` / `slotProps.progress`.
`SplashScreen` (Vollbild mit Branding) und `Spinner` (Inline) werden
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

Freundliche Empty-State-Karte. Auf jeder Liste verwenden, die leer sein kann.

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

`illustration` und `icon` nehmen beide ein `ReactNode` entgegen (es gibt keine
integrierten benannten Illustrationen). `icon` wird in einem
runden farbigen Wrapper gerendert; `illustration` wird unverändert gerendert.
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

Fängt synchrone Render-Fehler ab. Fängt keine asynchronen Fehler oder Event-Handler-Fehler
ab — diese laufen über globale Window-Error-Handler.
Lassen Sie `fallback` weg, um den integrierten Fehlerbildschirm (mit Stack-Details
im Dev-Modus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und halten Sie persistente Editoren
außerhalb davon. Wenn ein neuer `resetKeys`-Wert den Fehler verursacht, zeigt die Boundary
den Fallback einmalig an. Eine nachfolgende Änderung der Keys setzt einen bereits
sichtbaren Fallback zurück. Dies verhindert das erneute Versuchen der fehlgeschlagenen Route während
desselben Updates.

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
Modi. (Es gibt keinen einzelnen `<Progress>`-Export — wählen Sie die
jeweilige Komponente.)

`CountdownRing` zählt bis zu einer **Deadline** (`Date` oder ISO-String) herunter,
nicht für eine Zeitspanne: Er übersteht ein erneutes Mounten und einen
Tab im Hintergrund, womit ein Dauer-Timer beides falsch machen würde.
`totalMs` ist lediglich der Nenner für den gefüllten Anteil — lassen Sie
es weg, beginnt der Ring voll. Unterhalb von `warningThresholdMs` wechselt er zu
`warningColor` und nach Ablauf der Deadline zu `expiredColor`.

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

`StatCard` nimmt `label` und `value` (beide erforderlich) sowie
`change` (einen Prozentsatz, mit Richtung dargestellt), `icon`,
`color`, `subtitle` und `loading` entgegen. Sie erweitert
`Omit<CardProps, 'children'>`, sodass `title` ein gültiges Prop ist –
geerbt von `Card` –, aber es handelt sich um den *Karten-Header*, nicht um
die Statistikkennzahl. Eine Kachel mit `title` und `total` rendert einen Header
mit einer leeren Statistik darunter, weshalb das falsche Prop-Paar auf den
ersten Blick nicht defekt aussieht. In schmalen Containern verwendet `StatCard` eine
Inline-Container-Query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
wenn `icon` angegeben ist): Die Textspalte bricht sauber um (`minWidth: 0`,
`overflowWrap: 'anywhere'`), Lade-Skeletons werden auf `maxWidth: '100%'` begrenzt und
der dekorative `icon`-Wrapper (`aria-hidden="true"`) wird unterhalb von
`10rem` automatisch ausgeblendet.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel im Karten-Header |
| `subheader` | `ReactNode` | — | Untertitel im Karten-Header |
| `headerAction` | `ReactNode` | — | Header-Slot oben rechts |
| `actions` | `ReactNode` | — | Aktionszeile im Footer |
| `disablePadding` | `boolean` | `false` | Innenabstand des Inhalts entfernen |

Card erweitert `Card` von MUI, sodass MUI-Props (`onClick`, `elevation`,
`sx`, …) durchgereicht werden. `CardSection` und `StatCard` werden ebenfalls
exportiert. Karten werden typischerweise in einem `<Grid>` angeordnet – `<Card>`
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
| `src` | `string` | — | Bild-URL; fällt auf Initialen zurück |
| `name` | `string` | — | Verwendet für Initialen + Alt-Text |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikator-Punkt |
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

Die Low-Level-Tabelle. Für die meisten App-Tabellen sollten Sie
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oder
`<AdminDataTable>` (re-exportiert aus `components/admin-filters`)
bevorzugen, die Filterung, Sortierung, Paginierung und Zeilenaktionen hinzufügen.

`<Table>` ist konfigurationsgesteuert – übergeben Sie `columns` + `data` (es ist keine
Komposition im MUI-Stil aus `<TableRow>` / `<TableCell>`):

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

Ab Prism 0.4.13 setzen Sie `rowHeader: true` auf die Spalte, die den jeweiligen Datensatz identifiziert. Ihre Zellen werden zu nativen Zeilenüberschriften, sodass ein Screenreader den Datensatz identifizieren kann, während er einen Messwert in einer anderen Spalte vorliest.
Die Komponente unterstützt außerdem `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` – rendert ein beschriftetes
`<tbody>` pro Gruppe auf der aktuellen Seite, wobei nicht-auswählbare `data-group-header`-Zeilen
bei der Pfeiltasten-Navigation von `TableViewport` übersprungen und von
Paginierungszählungen ausgeschlossen werden, während die ursprünglichen Seitenindizes in Zeilen-Callbacks erhalten bleiben)
und `loading`-Props (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden ein
begrenztes, per Tastatur fokussierbares `TableViewport` mit einem lokalisierbaren `scrollLabel`.
Die Paginierung bleibt außerhalb des Scroll-Bereichs und passt sich der Container-Breite an
(der Selektor für Zeilen pro Seite wird ausgeblendet, wenn `onRowsPerPageChange` weggelassen wird,
die aktive Seitengröße wird dedupliziert und der Roving Focus des Paginierungsmenüs
wird beim erneuten Öffnen zurückgesetzt);
`maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen verwenden eine opake Theme-Oberfläche.
Zeilen mit `onRowClick` akzeptieren Enter und Leertaste, wenn die Zeile selbst fokussiert ist;
Tastaturereignisse verschachtelter Steuerelemente behalten ihr ursprüngliches Verhalten bei.

Verwenden Sie `TableColumn.minWidth` oder das `sx`-Prop der Tabelle für gut lesbare Spalten.
`AdminDataTable` akzeptiert `minWidth` für die Tabelle und `ColumnDef.minWidth` für
einzelne Spalten. Für eine zusammengesetzte MUI-Tabelle können Sie denselben Viewport direkt wiederverwenden:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Belassen Sie die Paginierung außerhalb von `TableViewport`. Dieser stellt den Scroll-Bereich bereit, nicht jedoch
Zeilendaten, Sortierung oder eine zweite Paginierungsimplementierung.

Für numerische Vergleiche mit gemeinsamem Wertebereich, bei denen Screenreader-Nutzende und sehende
Lesende exakte Werte neben visuellen Markierungen benötigen, exportiert `@omnitron-dev/prism/components/table`
(ebenfalls re-exportiert aus `@omnitron-dev/prism/components` und dem Root-Paket)
`ComparisonScale` (mit `ComparisonScaleProps` und `ComparisonScaleRow`):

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

`ComparisonScale` rendert ein natives `<table>` mit Zeilenüberschriften, einer dekorativen
SVG-Dot-Plot-Spur (`aria-hidden="true"`) und `<bdi>`-Werten. Jede Zeile verwendet
eine von vier unterschiedlichen Markierungsformen (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` wird am Anfang des Bereichs gerendert, `null` rendert `missingLabel` (Standard
`'—'`) ohne Markierung, und ungültige Grenzen, doppelte IDs, nicht unterstützte Formen oder
Werte außerhalb des Bereichs lösen einen `RangeError` aus.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ebenfalls
re-exportiert aus `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` und `@omnitron-dev/prism`) bietet eine
serverseitig paginierte, sortierbare und auswählbare Verwaltungstabelle auf Basis von
`TableViewport` mit expliziter Trennung der Lesezustände, sodass veraltete Zeilen und vorzeitige
Gesamtsummen niemals über Abfrage- oder Autorisierungsänderungen hinweg durchsickern.

| Zustand | Props | Gerendertes Verhalten |
| --- | --- | --- |
| Erstes Laden oder Scope-Änderung | `loading={true}` (hat Vorrang vor `refreshing`) | Setzt `aria-busy="true"` auf der Tabelle, rendert ein `role="status"`-Label (`loadingLabel`, Standard `'Loading data…'`) außerhalb der beschäftigten Tabelle, zeigt `aria-hidden`-Skeleton-Zeilen an und blendet vorherige Zeilen, `loadError`, `renderExpanded`, `bulkActions` und `TablePagination` aus (wodurch vorzeitige `0–0 of 0`-Summen unterdrückt werden). |
| Aktualisierung derselben autorisierten Seite | `refreshing={true}` mit bestätigten `data` (`loading={false}`) | Setzt `aria-busy="true"`, kündigt `refreshingLabel` (Standard `'Refreshing data…'`) außerhalb der Tabelle an, hält aktuelle Zeilen und den Bereich schreibgeschützt sichtbar, deaktiviert Sortierung, Auswahl, `TableViewport`-Tastaturnavigation und Paginierung, blendet `bulkActions` und partielle `loadError` aus, setzt `inert` auf `<tbody>`, parkt den Tastaturfokus von einer mit Key versehenen Zeile (`rowKey` oder `row.id != null` / `data-keyed`, wobei interaktive Zeilen auf `tabIndex={-1}` bleiben) auf `TableViewport` (`[role="region"]`) und stellt den Fokus nach einer sauberen Aktualisierung auf genau diesem DOM-Knoten wieder her (Wiederherstellung wird bei Paginierungs-/Sortieränderungen, Benutzerinteraktion oder fehlender Zeile abgebrochen) und blockiert Zeiger-, Klick-, Änderungs-, Submit- und Tastaturaktivierungen aus **React-Portalen** innerhalb von Zellen oder erweiterten Zeilen (wobei `Tab` und `Escape` für Fokusbewegung und Schließen aktiv bleiben). |
| Aktualisierung ohne verwertbare Zeilen | `refreshing={true}` mit `data={[]}` | Rendert nur den `refreshingLabel`-Status und `aria-hidden`-Skeletons; blendet `emptyMessage`, `loadError`, Paginierung und `Previous page` aus. |
| Bestätigte leere Abfrage | `data={[]}`, `total={0}`, `!loading && !refreshing`, kein `loadError` | Rendert `<EmptyIcon />` und `emptyMessage` (`role="status"`), ohne Paginierungsbereich und mit nicht-interaktiven, einfachen Sortier-Headern. |
| Leere Folgeseite | `data={[]}`, `total > 0`, `!loading && !refreshing`, kein `loadError` | Kündigt `paginationLabels.emptyPage` (Standard `'No rows on this page'`) an und rendert bei `page > 0` eine fokussierbare Schaltfläche `Previous page` (`paginationLabels.previousPage`) ohne irreführenden Bereich. |
| Lesevorgang fehlgeschlagen | Nicht-leeres `loadError`, `!loading && !refreshing` | Bei `data={[]}`: Zeigt `loadErrorLabels.empty` (`'Could not load this data'`) + Fehlerdetail an, unterdrückt `emptyMessage` und Paginierung und lässt `Previous page` aktiviert, wenn `page > 0`. Bei `data.length > 0`: Rendert ein Warnbanner (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) oberhalb der vorhandenen Zeilen. |

`AdminDataTable` hält keinen internen Cache vorheriger Seiten vor. Die Paginierungssteuerung
blendet den Seitengrößen-Selektor aus, wenn `onPageSizeChange` weggelassen wird,
dedupliziert die aktive `pageSize` und setzt den Menüfokus beim erneuten Öffnen zurück. Verwenden Sie
`refreshing` **nur** dann, wenn der authentifizierte Benutzer, die Berechtigungen, der Workspace,
die Filter, die Sortierung und die Seite unverändert sind. Sobald sich eines davon ändert, leeren Sie
vorherige `data`, `total`, `selectedKeys`, geöffnete Zeilenmenüs und `loadError`, setzen Sie
`loading={true}` und verwerfen Sie verspätete Antworten aus überholten Requests.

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

`useChart` führt Ihre Überschreibungen mit den Prism-Standardwerten für das Theme zusammen
(Farben, Gitternetzlinien, Tooltips, Schriftarten). Gehen Sie immer über diesen Hook,
statt rohe ApexCharts-Optionen zu übergeben – das hält das Theming
konsistent.

Der eigenständige Einstiegspunkt `components/chart` hält Charts aus dem Haupt-Komponenten-Barrel einer Anwendung
heraus. Die Plotting-Bibliothek wird verzögert (lazy) geladen. Numerische Höhen reservieren den
Platz des Diagramms während des Ladens; der Wrapper kann innerhalb von Flex-/Grid-Workspaces schrumpfen.
Tooltips und Legenden erben das aktive Theme, einschließlich benutzerdefinierter CSS-Variablenpräfixe.
`prefers-reduced-motion` deaktiviert Animationen, selbst wenn ein Aufrufer sie aktiviert.

Verwenden Sie für operative Zeitreihen gerade Linien, explizite Einheiten sowie lokale/UTC-Zeitbeschriftungen.
`ChartSeries` akzeptiert `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` sowie
`Array<{ x: string | number; y: [number, number] | null }>` (für `rangeBar`- und
`rangeArea`-Intervalle, während `number[]` auf oberster Ebene für Tortendiagramme/Donuts
numerisch bleibt). Verwenden Sie `null` (`y: null`) für fehlende Messwerte; ersetzen Sie diese nicht durch Nullen und verbinden Sie keine
langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`, `aria-label`) sowie eine tabellarische
Alternative bereit, wenn exakte Werte wichtig sind. Auswahlsteuerelemente sollten gewöhnliche,
per Tastatur bedienbare Schaltflächen außerhalb der Grafik sein. `ChartLegends` bricht lange Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Es gibt keinen Typ `column` – verwenden Sie `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="de" />

Slides werden als **Children** übergeben (nicht als `slides`-Array-Prop):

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
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" hydrate="visible" locale="de" />

Steuern Sie den Öffnungs- und Index-Zustand mit `useLightbox` und übergeben Sie dann
`getLightboxProps()` per Spread an `<Lightbox>` (das ein `slides`-Array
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

Tastaturnavigation (Pfeiltasten, Esc), Zoom-Steuerelemente, Vorschaubilder (Thumbnails),
Zähler sowie optionale Download-/Teilen-Schaltflächen.

### Kartenpunktauswahl {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

Wählen Sie einen Punkt auf der lokalen GeoJSON-Ebene aus, verschieben Sie die Karte oder heben Sie die Auswahl auf. Das Beispiel läuft mit dem mitgelieferten Karten-Worker und eigenen Daten.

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

Fügt Folgendes hinzu: einen Seitenverhältnis-Container über `ratio` (kein Layout-Shift),
ein Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, wird auch gerendert, wenn
`fallback` angezeigt wird oder `src`/`srcSet` leer sind),
standardmäßiges Lazy-Loading (deaktivierbar mit `disableLazy`) sowie einen
optionalen Lade-`placeholder`. (`ratio` ist der Name der Prop – nicht
`aspectRatio`.) Aktualisierungen der Quelle (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) erhöhen eine interne Render-Generation, die das zugrunde liegende
`<img>`-Element synchron neu einhängt und veraltete `onLoad`/`onError`-Callbacks
aus überholten Anfragen ignoriert – so werden veraltete Pixel-Flashes bei schnellen
`A → B → A`-Übergängen vermieden.

Für interaktive Flächen zum Hochladen oder Ändern von Avataren oder Bannern importieren Sie `<ImageAction>`
(neben `Image` und `ImageWithDefault`) aus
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

`ImageAction` umschließt `<Image>` in einer barrierefreien `ButtonBase` mit einem zentrierten
`CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); belassen Sie eine eventuelle Entfernen-Aktion als
Geschwister-Button, anstatt interaktive Elemente darin zu verschachteln.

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

Jeder Tag hat die Form `{ id, name, slug, postCount, … }`; die Wolke skaliert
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
| `heading` | `string` | — | Seitenüberschrift über den Breadcrumbs |
| `activeLast` | `boolean` | `false` | Letzten Breadcrumb anklickbar lassen |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift an |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von React Router), um
Breadcrumb-Links clientseitig zu halten. Geben Sie übergeordneten Elementen echte Ziele und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle Seite wird mit `aria-current="page"` angekündigt. Zurück-, Breadcrumb- und eingeklappte Überlauf-Links erzwingen eine interaktive Zielgröße von mindestens `24 × 24` px. Diese Website enthält die Prism-Korrektur, die beide Ebenen im aktiven Theme bereits vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Lässt sich mit `<IconButton>` oder einem beliebigen Auslöser kombinieren:

`<Menu>` ist konfigurationsgesteuert – übergeben Sie `items` (ein `MenuItemDef[]`) und
steuern Sie den Öffnungs- und Ankerzustand mit dem `useMenu`-Hook. Es gibt keine
untergeordneten `<MenuItem>`- / `<MenuDivider>`-Komponenten:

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

Struktur eines Eintrags: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Für Rechtsklick-Menüs wird außerdem eine `<ContextMenu>`-Variante exportiert.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="de" />

Mehrspaltiges Dropdown-Menü für Websites mit tiefer Navigation. Es ist
konfigurationsgesteuert – übergeben Sie ein `data`-Array (es gibt keine untergeordnete `<MegaMenuColumn>`-Komponente). Verwenden Sie `MegaMenu` (automatisch) oder die expliziten Varianten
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
`<NavCardGrid>` bricht automatisch anhand von `minTileWidth` um (keine feste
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

Builder für Seitenleisten-Navigation. Das `<DashboardLayout>` verwendet ihn
intern; Sie können ihn auch eigenständig nutzen:

Gesteuert über eine `data`-Prop – ein Array aus Abschnitten mit jeweils einer
optionalen `subheader`-Eigenschaft und einem `items`-Array (der aktive Zustand wird
automatisch aus dem Router abgeleitet):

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

Übergeben Sie React-Icon-Elemente direkt oder übergeben Sie String-Icon-Schlüssel zusammen mit einer
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`-Map (ohne
`render.navIcon` werden String-Schlüssel als reiner Text gerendert).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
sind die expliziten Layout-Varianten.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="de" />

Ladebalken am oberen Seitenrand – wird während Routenübergängen angezeigt. Übergeben Sie
ihm den aktuellen `pathname` (und optional `search`) aus dem
Router; der Vorgang wird abgeschlossen, sobald sich diese Werte ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard: 100 ms) verhindert ein Aufblitzen bei schnellen Übergängen.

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
Stepper. `StepperActions` + `useStepper` decken die Verdrahtung für Weiter, Zurück und Zurücksetzen ab.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein `tabs`-Array
aus `{ value, label, content }`-Objekten oder stellen Sie untergeordnete `<TabPanel>`-Elemente
zusammen – `<Tabs>` erzeugt die Tab-Leiste aus `value` / `label` jedes Panels
und rendert das aktive Panel. `onChange`
erhält direkt den neuen Wert.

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

Der `useTabs`-Hook verwaltet den Zustand des aktiven Werts für Sie, wenn Sie
ihn außerhalb der Komponente benötigen.

Unkontrollierte Tabs wählen ein aktiviertes Element aus. Wenn jedes Element deaktiviert ist, gibt es kein
aktives Panel. Kontrollierte Tabs, deren `value` fehlt oder deaktiviert ist, lassen ebenfalls alle
Inline-Panels inaktiv. Für eine schreibgeschützte Vorschau oder eine Ansicht, die auf Hydration wartet,
halten Sie die Auswahl im kontrollierten `value`- und `onChange`-Zustand, während Sie
den initialen Inhalt außerhalb der deaktivierten Tab-Leiste (oder über eine externe `panelId`) rendern;
das Aktivieren der Tabs aktiviert dann diese Auswahl. Übergeben Sie `panelId` an ein `TabItem`, um einen Tab mit einem externen Panel zu verknüpfen, wenn
`content` weggelassen wird, und setzen Sie `compactBelow` (`Breakpoint | number`), um
den Flex-Slot der Tab-Leiste (ohne `action`) per `ResizeObserver` zu messen und unterhalb
des Schwellenwerts auf ein `NativeSelect` umzuschalten – dabei wird der Fokus beim Moduswechsel sauber
übertragen, die Auswahl bleibt erhalten, ohne `onChange` auszulösen, und Panel-Rollen wechseln
zu `role="region"` (schließbare Tabs bleiben bei jeder Breite Tabs).

Für einzeln schließbare Tabs setzen Sie `closable: true` bei jedem Element und stellen Sie
`onClose(value)` bereit. Das Schließen-Symbol ist Teil dieses Tabs, und die Taste **Entf** fordert
das Schließen an, wenn der Tab den Fokus hat. Ein Klick auf Schließen wählt keinen inaktiven Tab aus.
`closeDisabled` setzt das Schließen aus, während die Auswahl verfügbar bleibt;
`closeLabel` liefert einen lokalisierten barrierefreien Namen. Dieselben Optionen funktionieren auch bei
untergeordneten `TabPanel`-Elementen. Das Schließen ist eine Anfrage: Der Aufrufer ist für Bestätigung und
Entfernung sowie im kontrollierten Modus für die Auswahl verantwortlich. Nach dem Entfernen wandert der Fokus zum nächsten verfügbaren
Tab oder beim Schließen des letzten Tabs zum vorherigen Tab. Wenn alle Tabs
entfernt wurden, sollte der Aufrufer den Fokus auf sein Erstellungs-Steuerelement oder eine andere logische
nächste Aktion setzen. Standard-Tabs bleiben nicht schließbar.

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

Umschließen Sie den Inhalt mit `<ScrollSpyProvider>`, markieren Sie jeden überwachten Bereich
mit `<ScrollSpySection id="…">` und lesen Sie den aktuell sichtbaren Abschnitt
über den `useScrollSpy()`-Hook (`activeId`) aus, um Ihre eigene
Navigation zu steuern. Es gibt kein All-in-one-Navigations-Widget `<ScrollSpy items={…}>`:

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

Verfolgt über `activeId`, welcher Abschnitt sich im Sichtfeld befindet. Wird auf Dokumentationsseiten
verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel wieder nach oben –
übergeben Sie den aktuellen `pathname` aus dem Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt die Scroll-Position bei der Navigation zurück – es handelt sich nicht um einen schwebenden
„Nach oben scrollen“-Button. Siehe dazu den `useBackToTop`-Hook.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem präzisen Zeigegerät ist der Scroll-Thumb
im Ruhezustand transparent und erscheint beim Hover über den Container oder bei Tastaturfokus darin.
Die Sichtbarkeit verändert nicht die Größe des Scrollports. Touch-Eingaben und der Forced-Colors-Modus
halten native Steuerelemente auffindbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen dauerhaft sichtbaren Scroll-Thumb.
`hideScrollbar` blendet die Leiste weiterhin explizit aus, während das Scrollen erhalten bleibt.
Die gemeinsame CSS-Basislinie verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** für in react-hook-form integrierte Eingabefelder – Sie verwenden `<Field.Text>`, `<Field.Select>`, `<Field.Number>` usw. und kein einzelnes polymorphes `<Field>`-Element. Jedes Feld liest über `name` aus dem umschließenden `FormProvider` von react-hook-form:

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

Zu den verfügbaren Membern gehören `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` und weitere.

Jedes Textfeld erweitert die `TextField`-Props von MUI um:

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `name` | `string` | Verknüpft mit dem Feld in react-hook-form (erforderlich) |
| `rules` | `RegisterOptions` | Validierungsregeln von react-hook-form pro Feld |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Von MUI `TextField` geerbt |

Wenn Sie das Formular mit [`<SchemaProvider>`](./forms.md) umschließen, fließen Zod-Schemameldungen in die Felder ein (i18n-fähig); `rules` überschreibt dies pro Feld.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="de" />

Ein kleiner Status-/Kategorie-Chip (kein HTML-Formular-`<label>`). Verwenden Sie `color` + `variant` für Status-Badges; `StatusLabel` und `BooleanLabel` sind Voreinstellungen:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Der isolierte Einstiegspunkt ist `@omnitron-dev/prism/components/label`. Verfügbare Varianten sind `soft` (Standard), `filled`, `outlined` und `inverted`. Farbige `soft`-Labels messen den Kontrast gegen ihre transluzente Füllung, die über die Paper-Fläche des Themes gelegt wird, statt nur gegen die Paper-Farbe allein. Sie wählen einen Farbton mit mindestens 4,5:1 Kontrast für kleinen Text und nutzen bei Bedarf die erweiterte Farbskala von Prism. Dies berücksichtigt auch Voreinstellungen mit invertierten Dark-Mode-Farbrollen. `inverted`-Labels verwenden für den Vergleich ihre weiße Fläche.

Farben bleiben an die CSS-Variablen und das benutzerdefinierte Präfix des Themes gebunden. Einfache MUI-Paletten ohne passenden Farbton oder Markenfarben, die erst vom Browser aufgelöst werden können, greifen auf semantischen Text zurück. `sx` kann die Darstellung überschreiben; prüfen Sie bei Änderungen an der Flächen- oder Textfarbe den resultierenden Kontrast. Geben Sie Statuswerte zusätzlich zur Farbe auch als Text an und verwenden Sie in skalierten Visualisierungen gut lesbare Textgrößen.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="de" />

Entprelltes Sucheingabefeld mit Löschen-Schaltfläche:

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

Wenn `debounce > 0` gesetzt ist, wird `onChange` nach Ablauf dieser Millisekunden ausgelöst, nachdem die Eingabe gestoppt wurde (es erhält den Rohstring) – so müssen Sie `useDebounce` nicht an jeder Aufrufstelle selbst verdrahten. Eine Löschen-Schaltfläche ist integriert. `aria-label` benennt das Eingabefeld unabhängig von seinem Platzhalter; `clearTooltip` benennt die Löschen-Schaltfläche.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der vom Hook `useDateRangePicker` gesteuert wird – übergeben Sie den Rückgabewert des Hooks per Spread an die Komponente (Datumswerte sind Day.js-Werte):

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

`variant` ist `'input'` (Standard) oder `'calendar'`; übergeben Sie `translations`, um den Dialog zu lokalisieren (einschließlich `loading`, `loadError` und `retry` für das bei Bedarf geladene `@mui/x-date-pickers`-Bundle, das beim ersten Öffnen des Dialogs geladen wird – Escape und Abbrechen bleiben während des Ladens aktiv, Übernehmen wartet, bis die Felder geladen und validiert sind, und bei einem Ladefehler wird ein Banner mit `role="alert"` und einer Schaltfläche für einen erneuten Versuch angezeigt). Außerdem wird `<DateRangeInput>` exportiert (das zweifeldrige Inline-Formular, das den Dialog mit Eingabe- oder Leertaste öffnet und externe Aktualisierungen von `startDate`/`endDate` auch während des Ladens synchronisiert).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für Zeitdauer-Eingaben (TTLs, Timeouts). Der Wert ist eine Dauer **in Sekunden** (`null` = dauerhaft/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` erhält `number | null` (Sekunden). Übergeben Sie `labels`, um die Bezeichnungen der Einheiten zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länderauswahl mit Flaggen und Suche. Sie ist **asset-frei** – der Aufrufer stellt die `options`-Liste (und optional einen `getFlagSrc`-Resolver) bereit; Prism bündelt keine Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert und Änderungsereignis verwenden den kleingeschriebenen ISO-3166-1-Alpha-2-Code.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Das Prop `toolbar` akzeptiert ein **Preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) oder eine explizite `{ items: [...] }`-Konfiguration – kein reines Array:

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

Änderungen werden synchron bei der Editor-Transaktion übermittelt; entprellen Sie aufwendige Persistenz oder Vorschauen im Host und nicht beim maßgeblichen Entwurf.
Deaktivierte Toolbar-Elemente leiten `disabled` direkt an `ButtonBase` weiter, sodass nicht verfügbare Befehle in der Tab-Navigation übersprungen werden und sich nicht aktivieren lassen; `useToolbarState` wertet `canUndo` und `canRedo` unabhängig voneinander aus, sodass ein leerer Undo-Stack niemals Redo deaktiviert.

Für kleinere Bundles, wenn eine Route keine Syntaxhervorhebung oder Bearbeitung benötigt:

- Importieren Sie `Editor` aus `@omnitron-dev/prism/components/editor/plain`, um dieselben Toolbar-Presets und einfache bearbeitbare Codeblöcke (unter Beibehaltung des Sprachattributs des Codeblocks) zu erhalten, ohne lowlight-Grammatiken oder die Sprachauswahl mitzubündeln.
- Importieren Sie `TipTapRenderer` und `registerTipTapNode` aus `@omnitron-dev/prism/components/tiptap-renderer` für die schreibgeschützte Anzeige, ohne Editor-Abhängigkeiten einzubinden.

Das Speicherformat ist das JSON-Dokument von TipTap – portabel zwischen Bearbeitung und Ansicht, für die Volltextsuche indexierbar und sicherer als rohes HTML. (Der Export des Renderers heißt `TipTapRenderer` – beachten Sie das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte TipTap-Dokumente, Markdown oder HTML anzuzeigen. Importieren Sie das Stylesheet einmalig am Einstiegspunkt der Anwendung, wenn der Inhalt hervorgehobenen Code enthält. Der Renderer wählt das Format anhand des übergebenen Inhalts aus.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`, `markdownComponents` und `routerLinkComponent` (übergeben Sie eine Router-fähige `Link`-Komponente, damit interne Links clientseitig bleiben).

Wenn Sie Markdown und bereinigtes HTML ohne Grammatiken zur Syntaxhervorhebung rendern möchten, importieren Sie `MarkdownView` (mit `MarkdownProps`) aus `@omnitron-dev/prism/components/markdown-view` – es durchläuft `rehypeRaw` → `rehypeSanitize` → benutzerdefinierte `rehypePlugins` und unterstützt `embeddedMedia="text"` sowie optional `math` (lädt KaTeX gemeinsam mit `@omnitron-dev/prism/components/research/styles.css` per Lazy Loading für `$...$`, `$$...$$`, `\(...\)`, `\[...\]` und umzäunte `math`/`latex`/`tex`-Blöcke, schützt dabei Währungsangaben wie `\$5` und kopiert beim Kopieren in die Zwischenablage sauberes TeX), lässt jedoch `rehype-highlight` weg (`Markdown` in `content-renderer` umschließt `MarkdownView` mit Syntaxhervorhebung und teilt sich dasselbe `math`-Prop).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="de" />

Befehlspalette im `Cmd+K`-Stil. Sie verwaltet ihren Öffnungszustand selbstständig über `triggerKey` (Standard `'k'` + plattformspezifische Meta-Taste) – übergeben Sie einfach `actions`:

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

Jede Aktion hat die Form `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Unscharfe Suche über Titel und Schlüsselwörter; Navigation mit Pfeiltasten + Eingabetaste; Esc schließt die Palette. Übergeben Sie `open` / `onOpenChange` für den kontrollierten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filterleiste oberhalb von Admin-Tabellen – Filtertypen `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`. Der Zustand ist zentralisiert: Deklarieren Sie `filters` (ein `FilterConfig[]`), halten Sie ein einzelnes `values`-Objekt vor und aktualisieren Sie es über ein einziges `onChange`:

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

Jeder Filter hat die Struktur `{ key, type, label, options?, … }`. Das Modul exportiert außerdem `AdminDataTable`, `StatusChip` und `AmountCell` für Admin-Tabellenoberflächen (oder importieren Sie `AdminDataTable` separat aus `@omnitron-dev/prism/components/admin-filters/admin-data-table` und `StatusChip` separat aus `@omnitron-dev/prism/components/admin-filters/status-chip`, um die vollständige Filterleiste und das Icon-Barrel aus einem Route-Chunk herauszuhalten). Übergeben Sie `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) an `AdminDataTable`, um Kontrollkästchen zur Zeilenauswahl und Auswahlansagen zu lokalisieren. (Es gibt keinen `<AdminFilters>`-Export und keine integrierte Funktion zum Speichern als Ansicht.) Steuerelemente brechen innerhalb der verfügbaren Breite um. Ein `search`-Filter wächst, um freien Platz zu nutzen; Auswahl- und Bereichssteuerelemente schrumpfen, bevor sie überlaufen können. Verwenden Sie ein entprelltes Suchfeld pro Toolbar.

Datumsbereiche speichern `<key>From` und `<key>To`; numerische Bereiche speichern `<key>Min` und `<key>Max`. Das Aktualisieren eines Datumsbereichs gibt beide Grenzen in einem `onChange`-Aufruf aus, wobei andere Filterwerte erhalten bleiben. Übergeben Sie `dateRangeTranslations` und `dateRangePickerTranslations` an `<FilterToolbar>`, um `date-range`-Eingaben und Kalender-Popovers zu lokalisieren; ein filtereigener `placeholder` in einem `date-range`-Eintrag überschreibt den gemeinsamen Datumsbereichs-Platzhalter. Ein Teilbereich, einschließlich der numerischen Null, zählt als aktiv und kann zurückgesetzt werden. `onReset` ermöglicht es dem Host, seine eigenen Standardwerte wiederherzustellen.

## Layout & Hilfskomponenten {#layout--utility}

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
(es gibt keine vordefinierte `size`-Prop). Varianten über die Prop `variant`:
- `temporary` (Standard) — überlagert den Inhalt und schließt beim Klick auf den Backdrop
- `persistent` — verschiebt den Inhalt
- `permanent` — immer sichtbar

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein Content-Wrapper mit vertikalem Stack (konsistenter Abschnitts-`gap`,
optionales `fill`). Er rendert **keinen** Titel-/Breadcrumb-Header —
kombinieren Sie darüber `<Breadcrumbs>` + eine Überschrift oder verwenden Sie ein
Layout. Für Breadcrumbs nutzen Sie die eigenständige Komponente `<Breadcrumbs>`
(oben):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Verwenden Sie `DocSidebar` für Seiten und `DocSectionNav` für Überschriften innerhalb der aktuellen
Seite. Geben Sie jeder Seite eine stabile ID und ein `href`, damit sie in einem anderen Tab geöffnet werden kann.
Übergeben Sie die aktuelle Seiten-ID als `activeId`. Für ein Kapitel, das nur Themen gruppiert,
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

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initializer für
die aktuelle Seite automatisch. Ein benutzerdefinierter Index kann dasselbe Verhalten nutzen.
Platzieren Sie dessen Root **innerhalb** eines scrollbaren `nav`- oder `aside`-Elements. Verwenden Sie auf
dem Server und dem Client einen stabilen Titel und eine stabile ID für das erste Element.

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

Lumen sammelt einen Initializer pro Dokument. Er berücksichtigt Tastaturfokus,
Fragment-Ziele innerhalb der Seitenleiste sowie das manuelle Scrollen der Leserinnen und Leser. Der
Server-Hook gibt ein leeres Objekt zurück, wenn kein sammelnder Renderer vorhanden ist oder wenn
er deaktiviert ist. Bei deaktivierten Skripten bleibt der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert — übergeben Sie ein `items`-Array (es gibt
kein `<Accordion.Item>`-Child). Standardmäßig kann nur ein Bereich geöffnet sein; übergeben Sie
`multiple`, um mehrere geöffnete Panels gleichzeitig zuzulassen:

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

Elementstruktur: `{ id, title, subtitle?, content, icon?, disabled? }`.
Zusätzlich wird ein `<SimpleAccordion>`-Convenience-Wrapper exportiert; dieser weist
`AccordionSummary` deterministische, auf `useId()` basierende `id`- und `aria-controls`-Attribute zu
und behält dabei jede äußere Deep-Link-`id` über SSR und Hydration hinweg bei.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das Modul `animate` exportiert `AnimateBorder` — eine `Box` mit einem
animierten Verlaufsrahmen — sowie `MotionLazy`, einen Provider, der
Framer-Motion-Funktionen per Lazy Loading lädt (es gibt keinen generischen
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

Bettet ein SVG inline ein und weist ihm per CSS-Maske eine Farbe zu (verwendet
standardmäßig `currentColor` — übergeben Sie eine beliebige CSS-Farbe, z. B. ein
Theme-Token über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Damit können Sie Icons einfärben, ohne separate Kopien pro Farbe exportieren zu müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

In-App-Einstellungs-Drawer (Theme-Modus, Layout, Farb-Preset).
Umschließen Sie die App mit `<SettingsProvider>`, mounten Sie `<SettingsDrawer>`
einmalig und öffnen Sie ihn über den Hook `useSettingsDrawer` — es gibt keine
einzelne `<Settings>`-Komponente mit `open`/`onClose`-Props:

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

Der Zustand wird vom Prism-Einstellungs-Store (`useSettingsStore`
aus `@omnitron-dev/prism/state`) verwaltet — persistiert im `localStorage`. Übergeben Sie `labels`
an `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), um die Überschrift des Drawers
(verknüpft mit `aria-labelledby` des Paper-Elements), die Panel-Steuerelemente und die Namen der Theme-Modi zu lokalisieren.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed von Änderungen (es gibt keine einzelne `<Changelog>`-Komponente —
setzen Sie eine `<ChangelogTimeline>` aus
`<ChangelogEntry>`-Kindern zusammen):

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

Jede interaktive Komponente:

- **Fokusverwaltung** — `useFocusTrap` in Modals/Drawers,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) beim Schließen.
- **Tastaturnavigation** — vollständig unterstützt für Menüs, Tabs,
  Stepper, Command Palette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Texte** — `srOnly`-Style-Helper, `SkipLink` und
  `announceToScreenReader` (`@omnitron-dev/prism/core`) für reine Icon-Buttons
  und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen berücksichtigen `prefers-reduced-motion`.

Buttons, Inputs und Selects erben das Accessibility-Fundament von MUI v9,
das von Haus aus WCAG-2.1-AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über
die Standard-Prop `ref` bereit. React 19 reicht `ref` direkt über Props
weiter — es gibt **keinen `forwardRef`-Wrapper**, durch den Sie durchreichen müssten,
und auch Aufrufstellen in Consumer-Code benötigen kein `React.forwardRef`.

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
über ein Feld `ref?: Ref<HandleType>` an ihr Props-Interface an
— identische Ergonomie an der Aufrufstelle, ohne `useImperativeHandle`-Zeremonie
auf Consumer-Seite.

## MUI-v9-Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) re-exportiert Prism die `slotProps`-API von MUI v9.
Die älteren Formen `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funktionieren aus Gründen der Abwärtskompatibilität weiterhin, geben im MUI-v9-Entwicklungsmodus
jedoch eine Deprecation-Warnung aus — migrieren Sie auf `slotProps={{ input: { … } }}`
usw., sobald Sie eine Consumer-Stelle bearbeiten.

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

## Komponenten-Importe {#per-component-subpaths}

Verwenden Sie den Komponenten-Barrel-Export für die unten aufgeführten Steuerelemente. Der [Paketindex](../../reference/api-index.mdx) listet dedizierte Einstiegspunkte für größere Features wie die Karte und den Research-Editor auf.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ebenfalls exportiert {#also-exported}

Diese Komponenten werden von `@omnitron-dev/prism/components` exportiert und hatten hier bisher keinen
Eintrag. Sie sind mit ihren tatsächlichen Signaturen statt mit erfundenen Beispielen aufgeführt — was
fehlte, war der Hinweis darauf, dass sie existieren.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Windowed-Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile expandieren kann, ohne das Scrollen zu stören. Halten Sie `getKey` stabil und übergeben Sie beim Umsortieren ein neues `items`-Array, damit zwischengespeicherte Zeilenmessungen über Scrollvorgänge und unabhängige Parent-Renders hinweg erhalten bleiben. Setzen Sie `maxHeight`, wenn die übergeordnete Komponente nicht in der Höhe begrenzt ist, z. B. innerhalb eines Dialogs (wendet `contain: 'content'` statt `'strict'` an, damit Viewports mit automatischer Höhe sichtbar bleiben). `onEndReached` misst die tatsächliche Scroll-Distanz gegen `loadMoreThreshold` und feuert einmal pro Schwellenwert-Erreichen (sowie erneut, wenn ein angehängtes Ende innerhalb des Bereichs bleibt) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Child mit einer Grid-Zelle |
| `ContentRoot` | gestyltes `div` | Der typografische Container, in den der Content-Renderer rendert |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit optionaler kompakter Leiste |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` und `content-renderer`) ergänzt Syntax-Highlighting; `MarkdownView` wird **ausschließlich** aus `@omnitron-dev/prism/components/markdown-view` exportiert (nicht aus `@omnitron-dev/prism/components`) und rendert bereinigtes Markdown + HTML ohne Highlighting-Grammatiken; beide akzeptieren `math` für Lazy-KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne den Datensatz des Pickers zu laden (eigenständiger Subpfad `@omnitron-dev/prism/components/emoji`; der Twemoji-SVG-Fehlerzustand bleibt pro `native`-Glyphe isoliert) |
| `FlagIcon` | `{ code, … }` | Länderflagge, wie sie von `Field.CountrySelect` verwendet wird |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Icon zurückfällt, wenn die Quelle fehlschlägt |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Hinweis (Alert) im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie unter [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider — für eine Oberfläche, über der kein `<PrismProvider>` liegt |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` entwickelt wurde |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legendenzeilen, auch unabhängig von einem Diagramm verwendbar |
| `ChartLoading` | `{ sx, className, type }` | Skeleton in Diagrammform |

### Navigations-Interna {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini`
bilden die Navigations-API und sind oben dokumentiert. Die Bausteine, aus denen sie
zusammengesetzt sind — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — werden
exportiert, damit ein Projekt eine Navigationsform bauen kann, die keines der vier Presets
abdeckt. Greifen Sie nur dann darauf zurück; die Presets bringen das Barrierefreiheitsverhalten
bereits mit.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben ihre eigene
Seite: [Karten](./maps.md). Die `Field.*`-Eingabekomponenten finden Sie unter [Formulare](./forms.md).

## Forschungsdokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown → typisiertem Dokument → React (und exportiert die eigenständige Komponente `ResearchDiagram`, die `embeddedMedia?: 'inline' | 'text'` unterstützt, um strenge reine Text-Flussdiagramme vor dem Laden von Mermaid zuzulassen, während Nicht-Mermaid-Engines als Quellblöcke erhalten bleiben). Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Es werden GFM, stabile Unicode-Überschriftenanker, Hinweise, Tabs, KaTeX und strenge Mermaid-Diagramme unterstützt. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur und Diagnosedaten zurück; Knotenattribute behalten ihre Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Formeln, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachtelten `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind gewöhnliche, vom Host bereitgestellte React-Komponenten mit expliziter versionierter Prop-Validierung. Der Quelltext kann weder JavaScript importieren noch Komponenten registrieren oder Berechtigungen erteilen. Registries gehören jeweils zu einem einzelnen Dokument, nicht zum prozessweiten Zustand. `TipTapRenderer` stellt außerdem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen bleiben standardmäßig unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben mit Quelldiagnosen inaktiv. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht verändern; das gerenderte SVG wird bereinigt und als isoliertes SVG-Bild dargestellt, wobei die Layout-Stile erhalten bleiben, ohne dokumentgesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Bildgrenze des Browsers deaktiviert Scripting und externe Ressourcen. Theme-Wechsel werden serialisiert. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % skaliert, bevor horizontal gescrollt wird; benutzerdefinierte Renderer können `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` wiederverwenden. Übergeben Sie `sourceProfile="docusaurus"`, wenn Sie Inhalte rendern, die explizite `{#id}`-Überschriftenanker, Fragment-Links mit Namespace und Callouts im Docusaurus-Stil verwenden (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts mit zusätzlichen Doppelpunkten, wörtliche nicht geschlossene Öffner, intakte Codeblöcke innerhalb von Code/Mathematik/rohem HTML sowie Callouts direkt nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`). Für das Rendern nicht vertrauenswürdiger oder privater Nachrichten unterstützen `Markdown` aus `@omnitron-dev/prism/components/content-renderer` und `MarkdownView` aus `@omnitron-dev/prism/components/markdown-view` die Option `embeddedMedia="text"`, um Bildbeschreibungen anzuzeigen, während gewöhnliche Links anklickbar bleiben. Quell-, AST-, Block- und Kantenlimits begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft auf dem Main-Thread des Browsers. Vom Host bereitgestellte Widgets müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer dient ausschließlich der Darstellung, nicht der Beweisprüfung oder domänenspezifischen Beweissemantik. Der Host besitzt die Hoheit über unveränderliche Revisionsidentitäten, Digest-Prüfungen, Autorisierung und Veröffentlichung. Unbekannte oder fehlerhafte Blöcke bewahren den Quelltext, anstatt eine erfolgreiche Verifizierung vorzutäuschen.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Ein blockorientierter wissenschaftlicher Editor auf Basis von Tiptap/ProseMirror mit demselben Markdown-, Mathematik-, Diagramm- und Widget-Vertrag wie `ResearchDocument`.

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

`initialSource` ist bewusst nur ein Initialwert und kein bei jedem Tastenanschlag gesteuerter String. Ersetzen Sie den React-`key`, wenn Sie eine andere Ausgabe laden oder einen Konflikt explizit auflösen. `onChange` erhält einen synchronen, unveränderlichen `ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein Speichervorgang wartet nicht auf eine entprellte Aktualisierung. Persistieren Sie das zurückgegebene Markdown, nicht das interne ProseMirror-JSON. Der Host verwaltet Revisionen, Autorisierung, Speicheranfragen, Konflikte und Zusammenarbeit.

| Prop | Zweck |
| ---- | ------- |
| `initialSource` | Initiales Markdown. Für unveränderte Blöcke bleibt der ursprüngliche Quelltext erhalten. |
| `onChange` | Transaktions-Snapshot; halten Sie den neuesten Snapshot in einer Ref vor, um ein Neurendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()`, `focus()` und `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Fläche. |
| `maxSourceLength` | Längenlimit des Quelltextes in UTF-16-Code-Units, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Steuerelemente des Editors und gemeinsame Beschriftungen für die wissenschaftliche Vorschau. |
| `widgets` | Explizite, bereichsbezogene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche vom Host bereitgestellte Blockvorlagen im Format `{ id, label, source, keywords? }`. |
| `blockControls` | Zeigt eine kontextbezogene Block-Randleiste an (Standard: `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften, Listen, Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen besitzen eine bearbeitbare Struktur. Blockgleichungen, Diagramme, registrierte Widgets und nicht unterstützte Syntax bewahren ihren Quelltext als atomare Blöcke mit einer wissenschaftlichen Vorschau und einem Quelldialog. Die kontextbezogene Randleiste bietet Einfügeaktionen sowie ein Blockmenü am fokussierten oder überfahrenen Block. Ziehen Sie am Griff, um die Reihenfolge zu ändern; verwenden Sie auf Touch-Geräten das Menü. Mit Strg/Befehl + Alt + Auf/Ab verschieben Sie den aktuellen Block ohne Zeigegerät. Alle drei Wege nutzen gemeinsam identitätsbasierte ProseMirror-Transaktionen, lehnen veraltete Identitäten ab und erhalten den Cursor innerhalb eines verschobenen Absatzes. Jede diskrete Blockoperation ist ein eigener Rückgängig-Schritt, getrennt von angrenzenden Eingaben. Die Labels `blockMenu` und `dragBlock` sind lokalisierbar. Für das Dokument wird nur eine einzige Randleiste gemountet; wissenschaftliche Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert. Bearbeitungen des gesamten Dokuments oder eines Blockquelltexts sind explizite Operationen. Der Wechsel zu `readOnly` schließt geöffnete Bearbeitungsdialoge und sperrt Transaktionsbefehle. Nicht unterstützte Tabellenspannen und Operationen über dem Budget werden abgelehnt und nicht stillschweigend abgeflacht oder abgeschnitten; lehnt ein ProseMirror-Filter ein Dokument, eine Blockquelltext- oder eine Link-Bearbeitungstransaktion ab, löst der Editor `source_rejected` aus und lässt den Dialog mit der Benutzereingabe geöffnet.

Unberührte Blöcke behalten ursprüngliche Zeilenenden und Syntax bei. Bearbeitete unterstützte Blöcke werden mit Markdown-Escaping serialisiert. Dies ist **kein** Anspruch auf exakte Byte-Erhaltung nach jeder Bearbeitung: Die HTML-Zwischenablage kann gewöhnliches Markdown kanonisieren. Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte Formatierungen bleiben erhalten. Referenz-Links, ausgerichtete Tabellen und unbekannte Konstrukte bleiben Quellblöcke, statt destruktiv angenähert zu werden. Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; halten Sie unveränderliche Ausgabenidentitäten und Quelllokalisierer im Modell der Anwendung vor.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung unveränderter Blöcke wird anhand des unveränderlichen ProseMirror-Knotens zwischengespeichert. Serialisierung und strukturelle Validierung verursachen weiterhin Kosten proportional zur Dokumentgröße, und React-Node-Views haben ebenfalls einen Kostenfaktor. Messen Sie die Eingabelatenz im Browser getrennt vom Parsen oder Serialisieren; es wird keine konstante Bearbeitungszeit oder Unterstützung beliebiger Dokumentgrößen garantiert.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das Datenmodell ist unabhängig von den Node-Koordinaten in React Flow. Eine Relation ist ein vollwertiger Knoten mit geordneten, benannten Eingabe- und Ausgabevorkommen; sie wird nicht in zusammenhanglose paarweise Kanten abgeflacht.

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

Die Komponente zertifiziert die Relation nicht. Der Host bestimmt, ob sie eine Zitation, Hypothese, Ableitung oder eine andere Relation darstellt. Wiederholte Beteiligte in unterschiedlichen Rollen bleiben erhalten, und Zyklen sind zulässig. Die Eingabevalidierung lehnt doppelte Identitäten und verwaiste Referenzen ab. Entity- und Relations-IDs besitzen unabhängige Namespaces.

| Prop | Zweck |
| ---- | ------- |
| `data` | `KnowledgeGraphData` mit Entitäten und Relationen. |
| `visibleBudget` | Maximal sichtbare Entitäts- und Relationsknoten; Standard ist 300. |
| `labels` | Lokalisierte Steuerelemente, Anleitungen und Diagnosen. |
| `onSelect` | Auswahl einer Entität oder Relation, einschließlich Aufhebung der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach einem Drag-Vorgang; keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Karte, Standard ist 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Raum zwischen gemessenen Rollen-Labels und Knoten; Standard ist 8. |
| `edgeLabelMaxWidth` | Maximale Label-Breite vor dem Umbruch, in Canvas-Einheiten; Standard ist 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Karte teilen sich dieselbe Auswahl. Das Erweitern-Steuerelement öffnet einen barrierefreien Vollbild-Arbeitsbereich, dessen Dialog seinen barrierefreien Namen vom sichtbaren Graphtitel (`aria-labelledby`) bezieht und dabei Auswahl und Layout beibehält; Escape oder Einklappen schließt den Dialog und setzt den Tastaturfokus wieder auf die Erweitern-Schaltfläche (`labels.title`, `labels.expand` und `labels.collapse` lokalisieren diese Steuerelemente). Tastaturzugängliche Index-Steuerelemente und eine Listenansicht bieten Alternativen zur räumlichen Navigation. Eine begrenzte Nachbarschaft nimmt eine Relation nur zusammen mit all ihren Endpunkten auf. Die UI weist ausdrücklich auf ausgelassene Relationen hin. Ein großer Graph beginnt mit einem Index, aus dem Sie eine Nachbarschaft auswählen; eine fehlende Kante in dieser Ansicht bedeutet nicht, dass keine Beziehung existiert. Übergeben Sie ausschließlich autorisierte Daten: Dieses Darstellungsbudget ist keine Zugriffskontrolle, kein Speicherlimit und kein Ersatz für serverseitige Paginierung. Das Standardraster ist ein deterministisches Startlayout, keine kausale Reihenfolge. Verwenden Sie `entityNodeId` und `relationNodeId`, wenn Sie Koordinaten bereitstellen.

Rollen-Labels teilen sich eine gemeinsame gemessene Platzierungsebene. Jedes geordnete Vorkommen behält seinen vollständigen Text und seine Identität, einschließlich wiederholter Beteiligter. Prism misst die gerenderte Label-Box, bricht lange Rollen um und platziert Boxen mit Abstand zu anderen Labels und Knoten. Verschobene Labels erhalten eine gepunktete Führungslinie zum Mittelpunkt ihres eigenen Pfads. Die Platzierung ist für die gemessene Geometrie deterministisch; sie erhebt keinen Anspruch auf ein global minimales Layout und kodiert keine semantische Priorität durch die Position.

Die Komponente berechnet die Platzierung neu, wenn sich Pfade, Text, Schriftarten oder Knotenabmessungen ändern. Schwenken und Zoomen transformieren dieselbe Weltgeometrie. Das Einpassen-Steuerelement berücksichtigt Labels außerhalb der Knotengrenzen; nachfolgende Bearbeitungen bewahren den Benutzer-Viewport. Alle aufgenommenen Kanten bleiben gemountet, sodass Viewport-Culling Rollen nicht stillschweigend verwerfen oder ihre Platzierung verändern kann. `visibleBudget` begrenzt weiterhin die aufgenommene Inzidenzprojektion. Wählen Sie eine Linie aus, um deren Relation und vollständige geordnete Port-Liste zu inspizieren; der durchsuchbare Index bleibt als Tastaturalternative erhalten. Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, um verschachtelte Nachbarschaftsnavigation (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) unter Beibehaltung des Fokus zu verwalten.

### Engine-Auswahl und Funktionsumfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack und vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein vorgefertigtes Block-Erlebnis auf ProseMirror; Lexical liefert ein weiteres Editor-State- und Plugin-System; Slate/Plate, Milkdown, Editor.js und Quill bieten andere Integrationsverträge. Keine dieser Alternativen ist für diesen Anwendungsfall automatisch schneller. Der gewählte Ansatz hält das vom Host bereitgestellte MUI-Design von Prism, die Beibehaltung von Markdown und das wissenschaftliche Rendering unter einem gemeinsamen Vertrag zusammen. Die [Performance-Richtlinien von Tiptap](https://tiptap.dev/docs/guides/performance) dienten als Grundlage für Transaction-Subscriptions und isoliertes React-Rendering.

Für inspizierbare interaktive Beziehungsdiagramme wird React Flow verwendet. Dessen [Performance-Richtlinien](https://reactflow.dev/learn/advanced-use/performance) bestimmen die Umsetzung stabiler Node-Komponenten, memoizierter Projektionen und begrenzter Ansichten. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben nach Messung der tatsächlichen Größenordnung mögliche Host-seitige Optionen für aggregierte Übersichten. Die aktuelle Komponente ist weder eine unbegrenzte Canvas für Millionen von Knoten noch eine Engine für semantisches Reasoning. Beide Komponenten unterstützen anwendungseigene Labels, Daten, Richtlinien und Extension-Registries; keine der beiden setzt ein bestimmtes Domain-Backend voraus.

Der Prism-Research-Editor ist eine eigenständig implementierte Oberfläche auf dem offenen Tiptap/ProseMirror-Kern. Er enthält nicht die kostenpflichtige Tiptap-Notion-Vorlage. Der Stil der Block-Interaktion ist weder ein Speicherformat noch ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten, Offline-Entwürfe, domänenspezifische semantische Befehle und Beweisprüfungen erfordern explizite Host-Protokolle und werden durch die Block-Steuerelemente nicht impliziert. Die Browser-Akzeptanzsuite deckt echtes Drag-and-Drop, Tastaturnavigation, schmale dunkle Layouts, Barrierefreiheit und exakte serialisierte Quell-Snapshots ab. Eine separate Eingabe-Stichprobe mit 2000 Blöcken erfasst beforeinput-zu-Animation-Frame-Timings; dabei handelt es sich um lokale Diagnosemessungen, nicht um Feld-INP-Werte oder die Behauptung, den schnellsten Editor bereitzustellen.

### Weitere exportierte Komponenten {#additional-exported-components}

| Komponente / Hilfsfunktion | Einstiegspunkt | Zweck |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Durchsuchbare Emoji-Auswahl (~80 kB gz Datensatz; über den eigenen Subpath importieren, um sie auf die jeweilige Route zu begrenzen) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer für einzelne Emoji-Glyphen ohne den Suchkatalog der Auswahlkomponente |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Bereinigter Markdown- + HTML-Renderer ohne Syntax-Highlighting-Grammatiken (unterstützt `math` für verzögert geladenes KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Bilder mit festem Seitenverhältnis sowie barrierefreie Aktionsschaltflächen für Avatare und Banner (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Isolierte Formularfelder für den Datei-Upload ohne Datums-/Zeitauswahl oder Editor-Bundles |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wiederverwendbare mobile Bottom-Sheet-Styles unterhalb von `sm` für `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opt-in-Chip-Style-Hilfsfunktion zum Umbrechen langer Labels ohne Leerzeichen, während Icons und Lösch-Schaltflächen ungeschrumpft bleiben |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Eigenständiger Mermaid-Diagrammblock mit `embeddedMedia="text"`-Allowlist für Text-Flussdiagramme |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Prioritätsgeordnetes, überlappungsfreies Kartenlabel-Layout rund um MapLibre-Steuerelemente |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Schreibgeschützte strukturierte TipTap-Darstellung ohne Editor-Abhängigkeiten |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Barrierefreie numerische Vergleichstabelle mit gemeinsamem Wertebereich und unterscheidbaren SVG-Formen |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barrierefreie Paginierungsleiste für opake Cursor (`first`, `previous`, `next`, `pending`, `labels`, `status`) mit Fokus-Erhaltung |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Serverneutrale Hilfsfunktionen zur exakten Formatierung von Dezimalzahlen und Coin-Beträgen (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Serverneutrale Factory für Update-Monitore ohne React oder MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Horizontale Elementleiste mit CSS-Scroll-Snapping, responsiver `itemWidth` und hover-sensitiven Scroll-Pfeilen |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Sprachraumabhängiger Countdown-Status-Chip mit Übergängen über `later` → `soon` → `urgent` → `overdue` und einem `<time>`-Tooltip |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Einklappbarer `tile`/`banner`/`compact`-Platzierungsslot mit layout-erhaltendem Ladezustand |
| `useAccordion` | `@omnitron-dev/prism/components` | State-Hilfsfunktion für kontrollierte und unkontrollierte Akkordeons |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperativer Auslöser für Error Boundaries sowie Hilfsfunktionen zum Parsen von Stack-Frames |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown-Spoiler-Plugin und Hilfsfunktionen für die HTML↔Markdown-Konvertierung |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Anpassbare TipTap-Toolbar-Grundbausteine und -Erweiterungen |

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Console importiert seine Komponenten über dedizierte Paket-Einstiegspunkte. Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als auch Typdeklarationen, sodass Anwendungen Navigation, Feedback und Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren zu laden.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen lassen sich unabhängig voneinander importieren:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (sowie dedizierte `*/styles.css`-Stylesheet-Subpaths für `content-renderer`, `knowledge-graph`, `map`, `research` und `research-editor`).

Verwenden Sie `@omnitron-dev/prism/core` (oder `@omnitron-dev/prism/core/ltr` für feste LTR-Anwendungen ohne `stylis-plugin-rtl`) für `PrismProvider` und die zugehörigen Core-Hooks, `@omnitron-dev/prism/ui` für schlanke MUI-v9-Grundbausteine und `PrismDatePicker`, `@omnitron-dev/prism/layouts` für die Layout-Komposition, `@omnitron-dev/prism/state` für Stores, `@omnitron-dev/prism/netron` für RPC und Auth-Guards sowie die serverneutralen Einstiegspunkte `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, wenn Client-UI-Abhängigkeiten vermieden werden sollen. Das Root-Barrel bleibt kompatibel, aber Opt-in-Importe geben einem Consumer eine genauere Kontrolle über seinen Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — aus Komponenten aufgebaute Ganzseiten-Komposite
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — alle 55 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
