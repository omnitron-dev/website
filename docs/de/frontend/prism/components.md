---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenreferenz für die Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe, probieren Sie das Beispiel aus und öffnen Sie **Quellcode**, um das TypeScript zu inspizieren.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Weiter zu |
| --- | --- |
| Einen Fehler erklären oder einen Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Ein Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Eine Seite anordnen | [Layout-Hilfsmittel](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Einen Dokument-Workspace zusammenstellen | [Dokumentlayout](#doclayout) oder [Research-Workspaces](./research.md) |

Verwenden Sie [Blöcke](./blocks.md) für vollständige Bildschirmabschnitte.
Prüfen Sie [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog),
bevor Sie eine Komponente integrieren.

## Status & Feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Dieses Beispiel startet in einem gültigen Zustand. Wählen Sie **Validierungsfehler anzeigen**, um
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
| `title` | `ReactNode` | — | Fette Einleitungszeile |
| `onClose` | `() => void` | — | Rendert die Schließen-Schaltfläche |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Visuelles Gewicht |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen |

**`<FormAlert>`** ist die kanonische Komponente für **Inline**-Formularfehler
— Toast/Snackbar bleibt flüchtigen Hintergrundereignissen vorbehalten.
Standardmäßig ist `severity="error"` gesetzt; übergeben Sie die Meldung als
**children** (es gibt keinen `error`-Prop). Kombination mit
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

Halten Sie den Editor gemountet, wenn ein neuer Build eintrifft. Erstellen Sie einen Monitor pro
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
Status-Endpunkt, der den Hold explizit autorisiert oder beendet. Entscheiden Sie, wie
jeder Zustand dargestellt wird, bevor Sie eine blockierende Reaktion aktivieren.

| Snapshot | Was die Nutzenden sehen | Wann er sich ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Auch der initiale Server-Snapshot vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht blockierende Ankündigung | Optionales `checkAt` in Epoch-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen dieses Zeitpunkts kann keinen Hold starten. |
| `holding` | Ein modaler Dialog mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während des Holds verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein kann kein Update belegen. |

`useUpdateMonitor` startet und gibt den Observer zusammen mit seiner Komponente wieder frei.
Die Standardintervalle betragen normalerweise 60 Sekunden und 5 Sekunden im blockierten Zustand.
Lesevorgänge laufen nach 5 Sekunden in ein Timeout. Ausgeblendete oder Offline-Tabs stoppen das Polling und
prüfen bei Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann einen Hold nicht aufheben. Halten Sie das
Formular hinter dem modalen Dialog gemountet. Escape und Klicks auf den Backdrop können ihn nicht
schließen. Der Monitor lädt den Tab niemals neu und wiederholt auch keine Benutzeraktion.
Lesen Sie, wie [Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exportiert außerdem `<NotificationCenter>`, einen
per Tastatur bedienbaren Benachrichtigungsdialog, der von Console und kollaborativen
Research-Workspaces verwendet wird. Das Öffnen des Dialogs markiert Einträge niemals automatisch als gelesen;
der Host stellt die autorisierten, paginierten `items: NotificationCenterItem[]`,
`unreadCount`, den Filterstatus `unreadOnly`, `onOpenItem`, `onMarkRead` sowie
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

Flüchtige globale Benachrichtigungen. Einmalig von `<PrismProvider>` gemountet;
von überall auslösbar:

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

| Prop | Typ | Standard |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` stellt außerdem die Kurzformen `success` / `error` / `warning` /
`info` / `close` bereit. Die maximale Stapelgröße wird auf
Provider-Ebene konfiguriert (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="de" />

`<ConfirmDialog>` ist eine gesteuerte Komponente — reichen Sie `open` /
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

`onConfirm` kann asynchron sein — übergeben Sie `loading`, um einen Spinner anzuzeigen,
während das Promise aufgelöst wird. Ein `<DeleteDialog>`-Preset wird ebenfalls exportiert.

Für lange betriebliche Prüfungen, bei denen Titel und Entscheidungsschaltflächen beim
Scrollen durch Belege sichtbar bleiben müssen, exportiert `@omnitron-dev/prism/components/confirm-dialog`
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

Lassen Sie `onClose` weg, solange eine Prüfung nicht sicher verworfen werden kann; nach dem Schließen kehrt der Fokus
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

Ladebalken über den gesamten Viewport — typischer Einsatz ist der Suspense-Fallback:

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

`<Skeleton>` kapselt das Skeleton von MUI (`variant`: `text` /
`circular` / `rectangular`). Für zusammengesetzte Platzhalter verwenden Sie die
dedizierten Exporte `<CardSkeleton>` und `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="de" />

Freundliche Karte für den Leerzustand. Verwenden Sie sie bei jeder Liste, die leer sein kann.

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

`illustration` und `icon` akzeptieren beide ein `ReactNode` (es gibt keine
integrierten benannten Illustrationen). `icon` wird innerhalb eines
kreisförmigen farbigen Wrappers gerendert; `illustration` wird unverändert gerendert.
`SearchEmptyContent` und `LoadingEmptyContent` sind vorkonfigurierte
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
im Entwicklungsmodus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und belassen Sie persistente Editoren
außerhalb davon. Verursacht ein neuer `resetKeys`-Wert den Fehler, zeigt die Boundary
den Fallback einmalig an. Eine anschließende Änderung der Keys setzt einen
bereits sichtbaren Fallback zurück. Dies verhindert ein erneutes Versuchen der fehlgeschlagenen Route während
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
jeweilige spezifische Komponente.)

`CountdownRing` zählt bis zu einer **Deadline** (`Date` oder ISO-String) herunter,
nicht für eine feste Dauer: Er übersteht ein erneutes Mounten und einen
im Hintergrund laufenden Tab, woran ein Dauer-Timer scheitert.
`totalMs` ist lediglich der Nenner für den gefüllten Anteil — lassen Sie ihn
weg, startet der Ring voll. Unterhalb von `warningThresholdMs` wechselt er zu `warningColor`
und nach Überschreiten der Deadline zu `expiredColor`.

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
`change` (einen Prozentsatz, dargestellt mit Richtungsanzeige), `icon`,
`color`, `subtitle` und `loading`. Sie erweitert
`Omit<CardProps, 'children'>`, sodass `title` ein gültiges Prop ist –
geerbt von `Card` –, das jedoch die *Kartenüberschrift* und nicht den
Kennzahlwert darstellt. Eine Kachel mit `title` und `total` rendert eine
Kopfzeile mit einer leeren Kennzahl darunter, weshalb das falsche Prop-Paar
auf den ersten Blick nicht defekt aussieht.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel der Kartenkopfzeile |
| `subheader` | `ReactNode` | — | Untertitel der Kartenkopfzeile |
| `headerAction` | `ReactNode` | — | Header-Slot oben rechts |
| `actions` | `ReactNode` | — | Aktionsleiste in der Fußzeile |
| `disablePadding` | `boolean` | `false` | Innenabstand des Inhalts entfernen |

Card erweitert die MUI-Komponente `Card`, sodass MUI-Props (`onClick`, `elevation`,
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
| `src` | `string` | — | Bild-URL; Fallback auf Initialen |
| `name` | `string` | — | Verwendet für Initialen + Alt-Text |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikatorpunkt |
| `badge` | `ReactNode` | — | Eck-Badge (z. B. Zähler) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Der Fallback ist **deterministisch** – derselbe Name erzeugt immer
dieselbe Farbe und dieselben Initialen, sodass Benutzer auch ohne Fotos
visuell eindeutig erkennbar bleiben.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="de" />

`<Badge>` umschließt die MUI-Komponente `Badge` (verwenden Sie `badgeContent` / `variant="dot"`).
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
`variant="dot"` zeigt einen farbigen Punkt ohne Zahl an.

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

Ab Prism 0.4.13 setzen Sie `rowHeader: true` für die Spalte, die jeden Datensatz identifiziert. Ihre Zellen werden zu nativen Zeilenüberschriften, sodass ein Screenreader den Datensatz identifizieren kann, während er einen Messwert in einer anderen Spalte vorliest.
Die Komponente unterstützt außerdem die Props `selectable`, `sortable`, `paginated`
und `loading` (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden einen
begrenzten, per Tastatur fokussierbaren `TableViewport` mit einem lokalisierbaren `scrollLabel`.
Die Paginierung bleibt außerhalb des Scrollbereichs und passt sich der Container-Breite an;
`maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen verwenden eine opake Theme-Oberfläche.
Zeilen mit `onRowClick` akzeptieren Enter und die Leertaste, wenn die Zeile selbst fokussiert ist;
Tastaturereignisse von verschachtelten Steuerelementen behalten ihr ursprüngliches Verhalten.

Verwenden Sie `TableColumn.minWidth` oder das `sx`-Prop der Tabelle für gut lesbare Spalten.
`AdminDataTable` akzeptiert `minWidth` für die Tabelle und `ColumnDef.minWidth` für
einzelne Spalten. Für eine komponierte MUI-Tabelle können Sie denselben Viewport direkt wiederverwenden:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Belassen Sie die Paginierung außerhalb von `TableViewport`. Dieser stellt den Scrollbereich bereit, nicht jedoch Zeilendaten,
Sortierung oder eine zweite Paginierungs-Implementierung.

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

`useChart` führt Ihre Überschreibungen mit den Prism-Theme-Standards
(Farben, Gitternetzlinien, Tooltips, Schriftarten) zusammen. Gehen Sie immer diesen Weg,
anstatt rohe ApexCharts-Optionen zu übergeben – so bleibt das Theming
konsistent.

Der eigenständige Einstiegspunkt `components/chart` hält Diagramme aus dem Haupt-Komponenten-Barrel
einer Anwendung heraus. Die Diagramm-Bibliothek wird verzögert (lazy) geladen. Numerische Höhenangaben reservieren den
Platz für das Diagramm während des Ladens; der Wrapper kann sich innerhalb von Flex-/Grid-Workspaces verkleinern.
Tooltips und Legenden erben das aktive Theme, einschließlich benutzerdefinierter CSS-Variablen-Präfixe.
`prefers-reduced-motion` deaktiviert Animationen, selbst wenn ein Aufrufer sie aktiviert.

Verwenden Sie für betriebliche Zeitreihen gerade Linien, explizite Einheiten sowie lokale/UTC-Zeitbeschriftungen.
`{ x, y: null }` steht für fehlende Messwerte; ersetzen Sie diese nicht durch Null und verbinden Sie keine
langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`, `aria-label`) sowie eine tabellarische
Alternative bereit, wenn exakte Werte wichtig sind. Auswahlsteuerelemente sollten gewöhnliche,
per Tastatur bedienbare Schaltflächen außerhalb des Bildes sein. `ChartLegends` bricht lange Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Es gibt keinen Typ `column` – verwenden Sie `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="de" />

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

Tastaturnavigation (Pfeiltasten, Esc), Zoom-Steuerelemente, Vorschaubilder,
Zähler sowie optionale Download-/Teilen-Schaltflächen.

### Kartenpunktauswahl {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

Wählen Sie einen Punkt auf der lokalen GeoJSON-Ebene aus, verschieben Sie den Kartenausschnitt oder heben Sie die Auswahl auf. Das Beispiel läuft mit dem mitgelieferten Map-Worker und eigenen Daten.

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

Ergänzt Folgendes: Seitenverhältnis-Container über `ratio` (kein Layout-Shift),
Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode),
standardmäßiges Lazy-Loading (deaktivierbar mit `disableLazy`) sowie ein
optionaler Lade-`placeholder`. (`ratio` ist der Name des Props – nicht
`aspectRatio`.)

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

Jedes Tag hat die Struktur `{ id, name, slug, postCount, … }`; die Wolke skaliert
die Tags proportional zu `postCount`. `variant="list"` rendert stattdessen eine
nach Rang sortierte Liste. `onTagClick` erhält das vollständige Tag-Objekt.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Der Brotkrümelpfad |
| `heading` | `string` | — | Seitenüberschrift über den Breadcrumbs |
| `activeLast` | `boolean` | `false` | Letzten Eintrag anklickbar lassen |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von react-router), um
Breadcrumb-Links clientseitig zu halten. Versehen Sie übergeordnete Einträge mit echten Zielen und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle Seite wird mit `aria-current="page"` angekündigt. Diese Website enthält die Prism-Korrektur, die beide Ebenen im aktiven Theme bereits vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Lässt sich mit `<IconButton>` oder einem beliebigen Trigger kombinieren:

`<Menu>` ist konfigurationsgesteuert – übergeben Sie `items` (ein `MenuItemDef[]`) und
steuern Sie den Öffnungs- und Anker-Zustand mit dem `useMenu`-Hook. Es gibt keine
`<MenuItem>`- oder `<MenuDivider>`-Kindkomponenten:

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

Eintragsstruktur: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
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
`<NavCardGrid>` bricht automatisch basierend auf `minTileWidth` um (keine feste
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

Builder für die Seitenleisten-Navigation. Das `<DashboardLayout>` nutzt ihn
intern; Sie können ihn auch eigenständig verwenden:

Gesteuert über ein `data`-Prop – ein Array von Abschnitten, jeweils mit einem
optionalen `subheader` und einem `items`-Array (der aktive Zustand wird
automatisch vom Router abgeleitet):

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

Ladeleiste am oberen Seitenrand – erscheint bei Routenwechseln. Übergeben
Sie ihr das aktuelle `pathname` (und optional `search`) vom
Router; sie schließt ab, sobald sich diese ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard 100ms) verhindert ein kurzes Aufblitzen bei schnellen Übergängen.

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
Stepper. `StepperActions` + `useStepper` übernehmen die Verkabelung von Weiter/Zurück/Zurücksetzen.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein `tabs`-Array
aus `{ value, label, content }` oder setzen Sie `<TabPanel>`-Kindkomponenten ein –
`<Tabs>` erstellt die Tab-Leiste aus `value` / `label` jedes Panels und rendert das aktive Panel.
`onChange` erhält direkt den neuen Wert.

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
aktives Panel. Für eine schreibgeschützte Vorschau oder eine Ansicht, die auf die Hydration wartet, halten Sie die
Auswahl im kontrollierten Zustand über `value` und `onChange`. Der ausgewählte Inhalt bleibt
lesbar, während `disabled` Eingaben verhindert; das Aktivieren der Tabs behält diese Auswahl dann bei.

Für einzeln schließbare Tabs setzen Sie `closable: true` bei jedem Element und übergeben
`onClose(value)`. Das Schließen-Symbol ist Teil dieses Tabs, und **Entf** fordert das
Schließen an, wenn der Tab den Fokus hat. Ein Klick auf Schließen wählt keinen inaktiven Tab aus.
`closeDisabled` setzt das Schließen aus, während die Auswahl weiterhin verfügbar bleibt;
`closeLabel` liefert einen lokalisierten barrierefreien Namen. Dieselben Optionen funktionieren auch bei
`TabPanel`-Kindkomponenten. Das Schließen ist eine Anforderung: Der Aufrufer übernimmt Bestätigung und
Entfernung sowie die Auswahl im kontrollierten Modus. Nach dem Entfernen wandert der Fokus zum nächsten verfügbaren
Tab oder zum vorherigen Tab, wenn der letzte geschlossen wird. Wenn alle Tabs entfernt wurden,
sollte der Aufrufer das Steuerelement zum Erstellen oder eine andere logische Folgeaktion fokussieren.
Standard-Tabs bleiben nicht schließbar.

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
über den `useScrollSpy()`-Hook (`activeId`) aus, um Ihre eigene Navigation zu steuern.
Es gibt kein All-in-One-Navigations-Widget `<ScrollSpy items={…}>`:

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

Verfolgt über `activeId`, welcher Abschnitt sich im sichtbaren Bereich befindet. Wird auf
Dokumentationsseiten verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel wieder nach oben –
übergeben Sie das aktuelle `pathname` vom Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt den Scroll-Stand bei der Navigation zurück – es handelt sich nicht um eine schwebende
„Nach oben scrollen“-Schaltfläche. Sehen Sie sich dafür den `useBackToTop`-Hook an.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem feinen Zeigegerät ist der Scrollbalken-Griff
im Ruhezustand transparent und erscheint beim Überfahren des Containers oder bei Tastaturfokus im Inneren.
Die Sichtbarkeit verändert die Größe des Scrollports nicht. Touch-Eingaben und der Modus für erzwungene Farben
halten native Steuerelemente auffindbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen dauerhaft sichtbaren Griff.
`hideScrollbar` blendet die Leiste weiterhin explizit aus, während das Scrollen erhalten bleibt.
Die gemeinsame CSS-Basislinie verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** von in react-hook-form integrierten Eingabefeldern –
Sie verwenden `<Field.Text>`, `<Field.Select>`, `<Field.Number>` usw.,
und kein einzelnes polymorphes `<Field>`-Element. Jedes Feld liest über
`name` aus dem umschließenden react-hook-form-`FormProvider`:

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

Zu den verfügbaren Komponenten gehören `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` und weitere.

Jedes Textfeld erweitert die `TextField`-Props von MUI um:

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `name` | `string` | Verknüpfung mit dem react-hook-form-Feld (erforderlich) |
| `rules` | `RegisterOptions` | Validierungsregeln pro Feld für react-hook-form |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Geerbt von MUI `TextField` |

Wenn Sie das Formular in [`<SchemaProvider>`](./forms.md) einbetten, fließen
Meldungen aus dem Zod-Schema (i18n-fähig) in die Felder ein; `rules`
überschreibt die Einstellungen pro Feld.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="de" />

Ein kleiner Status-/Kategorie-Chip (kein HTML-Formular-`<label>`). Verwenden Sie
`color` + `variant` für Status-Pills; `StatusLabel` und
`BooleanLabel` sind Voreinstellungen:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Der isolierte Einstiegspunkt ist `@omnitron-dev/prism/components/label`. Varianten sind
`soft` (Standard), `filled`, `outlined` und `inverted`. Farbige Soft-Labels
messen den Kontrast gegen ihre transluzente Füllung, die über die Paper-Oberfläche des
Themes gelegt wird, anstatt nur gegen die Paper-Farbe allein. Sie wählen einen Farbton mit
mindestens 4,5:1 Kontrast für kleinen Text und nutzen bei Bedarf die erweiterte
Farbtonskala von Prism. Dies deckt auch Voreinstellungen mit invertierten Farbtonrollen im
Dark Mode ab. Invertierte Labels verwenden für den Vergleich ihre weiße Oberfläche.

Farben bleiben an die CSS-Variablen und das benutzerdefinierte Präfix des Themes gebunden. Reine MUI-Paletten
ohne passenden Farbton oder Markenfarben, die erst vom Browser aufgelöst werden können,
greifen auf semantischen Text zurück. `sx` kann die Darstellung überschreiben;
prüfen Sie beim Ändern der Oberflächen- oder Textfarbe den resultierenden Kontrast. Halten Sie neben der
Farbe einen ausgeschriebenen Status bereit und verwenden Sie in skalierten Visualisierungen gut lesbare Schriftgrößen.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="de" />

Entprelltes (Debounced) Sucheingabefeld mit Lösch-Schaltfläche:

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

Wenn `debounce > 0` ist, wird `onChange` so viele Millisekunden nach dem
Ende der Eingabe ausgelöst (es erhält den Roh-String) – das erspart Ihnen
die manuelle Verdrahtung von `useDebouncedValue` an jeder Aufrufstelle. Eine Lösch-Schaltfläche ist
integriert. `aria-label` benennt das Eingabefeld unabhängig von seinem Platzhalter;
`clearTooltip` benennt die Lösch-Schaltfläche.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der vom
`useDateRangePicker`-Hook gesteuert wird – übergeben Sie den Rückgabewert des Hooks per Spread-Operator darauf
(Daten sind Day.js-Werte):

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

`variant` ist `'input'` (Standard) oder `'calendar'`; übergeben Sie
`translations`, um den Dialog zu lokalisieren. Ein `<DateRangeInput>` (das
zweiteilige Inline-Formular) wird ebenfalls exportiert.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für Zeitdauer-Eingaben („Wie lange“, z. B. TTLs, Timeouts). Der Wert ist eine Dauer
**in Sekunden** (`null` = permanent/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` erhält `number | null` (Sekunden). Übergeben Sie `labels`,
um die Einheitentexte zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länderauswahl-Dropdown mit Flaggen + Suche. Es ist
**asset-frei** – der Aufrufer stellt die `options`-Liste bereit (und
optional einen `getFlagSrc`-Resolver); Prism bündelt keine
Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert / Änderung sind jeweils der ISO-3166-1-Alpha-2-Code in Kleinbuchstaben.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Die
`toolbar`-Prop erwartet ein **Preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oder eine explizite
`{ items: [...] }`-Konfiguration – kein bloßes Array:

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

Änderungen werden synchron bei der Editor-Transaktion übermittelt; entprellen Sie aufwendige Persistenzvorgänge oder Vorschauen im Host und nicht im maßgeblichen Entwurf.

Das Speicherformat ist das JSON-Dokument von TipTap – portabel zwischen
Bearbeitung und Ansicht, indizierbar für die Volltextsuche und sicherer als rohes HTML.
(Der Export des Renderers heißt `TipTapRenderer` – achten Sie auf das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte TipTap-Dokumente, Markdown oder HTML darzustellen. Importieren Sie das Stylesheet einmalig im Einstiegspunkt der Anwendung, falls der Inhalt hervorgehobenen Code enthält. Der Renderer wählt das Format anhand des erhaltenen Inhalts aus.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` und `routerLinkComponent` (übergeben Sie eine
Router-fähige `Link`-Komponente, um interne Links clientseitig zu halten).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="de" />

Befehlspalette im `Cmd+K`-Stil. Sie verwaltet ihren Öffnungszustand selbst über
`triggerKey` (Standard `'k'` + plattformspezifische Meta-Taste) – übergeben Sie einfach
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

Jede Aktion hat die Form `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Fuzzy-Suche nach Titel + Schlüsselwörtern; Pfeiltasten
+ Enter; Esc schließt die Palette. Übergeben Sie `open` / `onOpenChange` für den
gesteuerten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filter-Symbolleiste oberhalb von Admin-Tabellen – Filtertypen `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Der Zustand wird zentral verwaltet: Deklarieren Sie `filters` (ein
`FilterConfig[]`), halten Sie ein einzelnes `values`-Objekt vor und aktualisieren Sie über
ein einziges `onChange`:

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

Jeder Filter hat die Form `{ key, type, label, options?, … }`. Das Modul
exportiert außerdem `AdminDataTable`, `StatusChip` und `AmountCell` für
Admin-Tabellenoberflächen. (Es gibt keinen `<AdminFilters>`-Export und kein
integriertes Speichern als Ansicht.) Steuerelemente brechen innerhalb ihrer verfügbaren Breite um. Ein `search`-Filter
wächst, um freien Platz zu nutzen; Select- und Bereichssteuerelemente schrumpfen, bevor sie
überlaufen können. Verwenden Sie pro Symbolleiste ein entprelltes Suchfeld.

Datumsbereiche speichern `<key>From` und `<key>To`; Zahlenbereiche speichern `<key>Min` und
`<key>Max`. Das Aktualisieren eines Datumsbereichs gibt beide Enden in einem einzigen `onChange` aus, wobei
andere Filterwerte erhalten bleiben. Ein unvollständiger Bereich, einschließlich der Zahl Null, zählt als aktiv
und kann zurückgesetzt werden. Mit `onReset` kann der Host seine eigenen Standardwerte wiederherstellen.

## Layout & Hilfsmittel {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="de" />

Seitenpanel – links, rechts, oben, unten:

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

Verwenden Sie `width` für linke/rechte Verankerungen und `height` für obere/untere
(es gibt keine vordefinierte `size`-Prop). Varianten über die `variant`-Prop:
- `temporary` (Standard) — überlagert Inhalte, schließt beim Klick auf das Backdrop
- `persistent` — schiebt Inhalte beiseite
- `permanent` — immer sichtbar

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein vertikaler Stack-Inhaltswrapper (konsistenter Abschnittsabstand `gap`,
optionales `fill`). Er rendert **keinen** Titel-/Breadcrumb-Header
– kombinieren Sie `<Breadcrumbs>` + eine Überschrift darüber oder verwenden Sie ein
Layout. Verwenden Sie für Breadcrumbs die eigenständige `<Breadcrumbs>`-Komponente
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
Übergeben Sie die aktuelle Seiten-ID als `activeId`. Bei einem Kapitel, das nur Themen gruppiert,
geben Sie dessen `children` an und lassen `href` weg.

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

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initialisierer für
die aktuelle Seite automatisch. Ein benutzerdefinierter Index kann dasselbe Verhalten nutzen.
Platzieren Sie dessen Wurzel **innerhalb** eines scrollbaren `nav` oder `aside`. Verwenden Sie auf Server und Client einen stabilen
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

Lumen sammelt einen Initialisierer pro Dokument. Er berücksichtigt Tastaturfokus,
Fragment-Ziele innerhalb der Seitenleiste sowie das manuelle Scrollen von Lesenden. Der
Server-Hook gibt ohne sammelnden Renderer oder im deaktivierten Zustand ein leeres Objekt zurück.
Bei deaktivierten Skripten bleibt der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert – übergeben Sie ein `items`-Array (es gibt
kein `<Accordion.Item>`-Kindelement). Standardmäßig ist immer nur ein Panel geöffnet; übergeben Sie
`multiple`, um mehrere geöffnete Panels zuzulassen:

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
Ein `<SimpleAccordion>`-Komfort-Wrapper wird ebenfalls exportiert.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das `animate`-Modul exportiert `AnimateBorder` – eine `Box` mit einem
animierten Verlaufsrahmen – und `MotionLazy`, einen Provider, der
Framer-Motion-Funktionen per Lazy Loading nachlädt (es gibt keinen generischen
`<Animate type="fade-up">`-Einblendungs-Wrapper):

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

Bindet ein SVG inline ein und wendet über eine CSS-Maske eine Farbe an (verwendet
standardmäßig `currentColor` – übergeben Sie eine beliebige CSS-Farbe, z. B. ein Theme-Token
über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Damit lassen sich Icons einfärben, ohne Kopien pro Farbe exportieren zu müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

In-App-Einstellungs-Drawer (Theme-Modus, Layout, Farb-Preset).
Betten Sie die App in `<SettingsProvider>` ein, mounten Sie `<SettingsDrawer>`
einmalig und öffnen Sie ihn über den `useSettingsDrawer`-Hook – es gibt keine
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

Der Zustand wird durch den Prism-Settings-Store (`useSettingsStore`
aus `@omnitron-dev/prism/state`) gesichert – persistiert im localStorage.

### Änderungsprotokoll — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed von Änderungen (es gibt keine einzelne `<Changelog>`-Komponente
– setzen Sie eine `<ChangelogTimeline>` aus
`<ChangelogEntry>`-Kindelementen zusammen):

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

- **Fokusverwaltung** — `useFocusTrap` in Modals/Drawern,
  `useReturnFocus` beim Schließen.
- **Tastaturnavigation** — vollständig unterstützt für Menüs, Tabs,
  Stepper, Befehlspalette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Texte** — `<VisuallyHidden>` für reine Icon-Schaltflächen
  und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen berücksichtigen `prefers-reduced-motion`.

Buttons / Eingabefelder / Selects erben die Barrierefreiheits-Grundlage von MUI v9,
die standardmäßig WCAG 2.1 AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über
die Standard-`ref`-Prop bereit. React 19 reicht `ref` direkt über Props
durch – es gibt **keinen `forwardRef`-Wrapper**, durch den man durchreichen müsste,
und auch aufrufende Stellen benötigen kein `React.forwardRef`.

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
– identische Ergonomie an der Aufrufstelle, kein `useImperativeHandle`-Boilerplate
auf Seiten des Aufrufers.

## MUI-v9-Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …) re-exportiert Prism die `slotProps`-API von MUI v9. Die älteren Formen `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` funktionieren aus Gründen der Abwärtskompatibilität weiterhin, geben im MUI-v9-Dev-Modus jedoch eine Deprecation-Warnung aus — migrieren Sie auf `slotProps={{ input: { … } }}` usw., sobald Sie den jeweiligen Consumer bearbeiten.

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

Dieselbe Migration gilt für Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) und Autocomplete (`componentsProps` → `slotProps`).

## Komponentenimporte {#per-component-subpaths}

Verwenden Sie für die unten aufgeführten Steuerelemente den Komponenten-Barrel. Der [Paketindex](../../reference/api-index.mdx) listet dedizierte Einstiegspunkte für größere Features wie die Karte und den Research-Editor auf.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ebenfalls exportiert {#also-exported}

Diese werden aus `@omnitron-dev/prism/components` exportiert und hatten hier noch keinen Eintrag. Sie sind mit ihren tatsächlichen Signaturen statt mit erfundenen Beispielen aufgeführt — was bisher fehlte, war der Hinweis auf ihre Existenz.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Virtualisierte Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile expandieren kann, ohne das Scrollen zu unterbrechen. `getKey` muss stabil sein — dieser Schlüssel bleibt bei einer Neusortierung erhalten. Setzen Sie `maxHeight`, wenn das übergeordnete Element nicht höhenbegrenzt ist, z. B. innerhalb eines Dialogs |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Kindelement mit einer Grid-Zelle |
| `ContentRoot` | gestyltes `div` | Der typografische Container, in den der Content-Renderer rendert |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit optionaler kompakter Leiste |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Markdown-Renderer, der von den Inhaltsseiten verwendet wird |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne den Datensatz des Pickers zu laden |
| `FlagIcon` | `{ code, … }` | Landesflagge, wie sie von `Field.CountrySelect` verwendet wird |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Icon zurückfällt, wenn die Quelle fehlschlägt |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Hinweis (Alert) im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie unter [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider — für Oberflächen ohne übergeordneten `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` entwickelt wurde |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legendenzeilen, die unabhängig von einem Diagramm verwendet werden können |
| `ChartLoading` | `{ sx, className, type }` | Skeleton-Platzhalter in Diagrammform |

### Navigations-Interna {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini` bilden die Navigations-API und sind oben dokumentiert. Die Bestandteile, aus denen sie zusammengesetzt sind — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — werden exportiert, damit ein Projekt eine Navigationsform umsetzen kann, die von den vier Voreinstellungen nicht abgedeckt wird. Greifen Sie nur in diesem Fall darauf zurück; die Voreinstellungen enthalten bereits das vollständige Barrierefreiheitsverhalten.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben eine eigene Seite: [Karten](./maps.md). Die `Field.*`-Eingabefelder finden Sie unter [Formulare](./forms.md).

## Forschungsdokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown → typisiertem Dokument → React. Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Unterstützt werden GFM, stabile Unicode-Überschriftenanker, Admonitions, Tabs, KaTeX und strikte Mermaid-Diagramme. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur (Outline) und Diagnosen zurück; Knotenattribute behalten die Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Ausdrücke, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachteltem `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind gewöhnliche, vom Host bereitgestellte React-Komponenten mit expliziter versionierter Prop-Validierung. Der Quelltext kann kein JavaScript importieren, keine Komponenten registrieren und keine Berechtigungen erteilen. Registries gehören zum jeweiligen Dokument und nicht zu einem prozessweiten Zustand. `TipTapRenderer` stellt zudem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen werden standardmäßig weiterhin unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben inaktiv und erzeugen Quelldiagnosen. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext bei; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht verändern; das gerenderte SVG wird bereinigt (sanitized) und als isoliertes SVG-Bild angezeigt, wobei die Layout-Stile erhalten bleiben, ohne vom Dokument gesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Bildgrenze des Browsers deaktiviert Scripting und externe Ressourcen. Theme-Änderungen werden serialisiert. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; benutzerdefinierte Renderer können `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` wiederverwenden. Übergeben Sie `sourceProfile="docusaurus"`, wenn Sie Inhalte mit expliziten `{#id}`-Überschriftenankern und Namespace-Fragment-Links rendern. Für das Rendern nicht vertrauenswürdiger oder privater Nachrichten unterstützt `Markdown` aus `@omnitron-dev/prism/components/content-renderer` die Option `embeddedMedia="text"`, um Bildbeschreibungen anzuzeigen und gleichzeitig normale Links klickbar zu halten. Quell-, AST-, Block- und Kantenlimits begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft auf dem Main-Thread des Browsers. Vom Host bereitgestellte Widgets müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer übernimmt die Darstellung, keine Beweisprüfung und keine domänenspezifische Beweissemantik. Der Host verantwortet die unveränderliche Revisionsidentität, Digest-Verifizierung, Autorisierung und Veröffentlichung. Unbekannte oder fehlerhafte Blöcke bewahren ihren Quelltext, statt eine erfolgreiche Verifizierung vorzutäuschen.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Ein blockorientierter wissenschaftlicher Editor auf Basis von Tiptap/ProseMirror, der denselben Markdown-, Mathematik-, Diagramm- und Widget-Vertrag wie `ResearchDocument` verwendet.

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

`initialSource` ist bewusst nur ein Initialwert und kein kontrollierter String bei jedem Tastenanschlag. Ersetzen Sie den React-`key`, wenn Sie eine andere Ausgabe laden oder einen Konflikt explizit auflösen. `onChange` erhält einen synchronen, unveränderlichen `ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein Speichervorgang wartet nicht auf ein entprelltes (debounced) Update. Persistieren Sie das zurückgegebene Markdown, nicht das interne ProseMirror-JSON. Der Host verantwortet Revisionen, Autorisierung, Speicheranfragen, Konflikte und Kollaboration.

| Prop | Zweck |
| ---- | ------- |
| `initialSource` | Initiales Markdown. Für unveränderte Blöcke bleibt der Originalquelltext erhalten. |
| `onChange` | Transaktions-Snapshot; halten Sie den neuesten Snapshot in einer Ref, um ein erneutes Rendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()` und `focus()`. |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Fläche. |
| `maxSourceLength` | Maximale Quelltextlänge in UTF-16-Code-Units, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Beschriftungen für Editor-Steuerelemente und gemeinsame wissenschaftliche Vorschauen. |
| `widgets` | Explizite, bereichsbezogene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche `{ id, label, source, keywords? }`-Blockvorlagen, die vom Host bereitgestellt werden. |
| `blockControls` | Zeigt einen kontextabhängigen Block-Gutter an (Standard: `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften, Listen, Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen verfügen über eine bearbeitbare Struktur. Blockgleichungen, Diagramme, registrierte Widgets und nicht unterstützte Syntax bewahren den Quelltext als atomare Blöcke mit einer wissenschaftlichen Vorschau und einem Quelldialog. Der kontextabhängige Gutter bietet eine Einfügefunktion und ein Blockmenü am fokussierten oder ausgewählten Block. Ziehen Sie am Griff, um Blöcke neu anzuordnen; auf Touch-Geräten nutzen Sie das Menü. Strg/Command + Alt + Auf/Ab verschiebt den aktuellen Block ohne Zeigegerät. Alle drei Wege nutzen identitätsbasierte ProseMirror-Transaktionen, weisen veraltete Identitäten ab und erhalten den Cursor innerhalb eines verschobenen Absatzes. Jede einzelne Blockoperation ist ein eigenständiger Rückgängig-Schritt, getrennt von angrenzenden Tastatureingaben. Die Beschriftungen `blockMenu` und `dragBlock` sind lokalisierbar. Für das Dokument wird nur ein einziger Gutter gemountet; wissenschaftliche Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert. Bearbeitungen des gesamten Dokuments und des Block-Quelltexts sind explizite Operationen. Der Wechsel auf `readOnly` schließt geöffnete Bearbeitungsdialoge und sperrt Transaktionsbefehle. Nicht unterstützte Tabellen-Spans und Operationen über dem Budget werden abgewiesen, nicht stillschweigend abgeflacht oder abgeschnitten.

Unberührte Blöcke bewahren die ursprünglichen Zeilenenden und die Syntax. Bearbeitete unterstützte Blöcke werden mit Markdown-Escaping serialisiert. Dies stellt **keine** Zusicherung einer exakten Byte-Erhaltung nach jeder Bearbeitung dar: Eine HTML-Übertragung über die Zwischenablage kann gewöhnliches Markdown kanonisieren. Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte Formatierungen bleiben erhalten. Links im Referenzstil, ausgerichtete Tabellen und unbekannte Konstrukte bleiben Quelltextblöcke, statt destruktiv angenähert zu werden. Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; halten Sie unveränderliche Ausgabenidentitäten und Quell-Lokalisatoren im Datenmodell der Anwendung vor.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung unveränderter Blöcke wird pro unveränderlichem ProseMirror-Knoten zwischengespeichert. Serialisierung und strukturelle Validierung verursachen dennoch Kosten proportional zur Dokumentgröße, und React-Node-Views haben ebenfalls eigene Kosten. Messen Sie die Eingabelatenz im Browser getrennt vom Parsing oder der Serialisierung; es wird keine Garantie für eine Bearbeitung in konstanter Zeit oder für beliebige Dokumentgrößen gegeben.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das
Datenmodell ist unabhängig von React-Flow-Node-Koordinaten. Eine Relation ist ein
vollwertiger Node mit geordneten, benannten Eingabe- und Ausgabe-Vorkommen; sie
wird nicht auf unzusammenhängende paarweise Kanten reduziert.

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

Die Komponente zertifiziert die Relation nicht. Der Host bestimmt, ob sie ein
Zitat, eine Hypothese, eine Herleitung oder eine andere Relation darstellt.
Wiederholte Beteiligte in unterschiedlichen Rollen bleiben erhalten, und Zyklen
sind zulässig. Die Eingabevalidierung weist doppelte Identitäten und hängende
Referenzen zurück. Entity- und Relation-IDs besitzen unabhängige Namespaces.

| Prop | Zweck |
| ---- | ----- |
| `data` | `KnowledgeGraphData` mit Entities und Relationen. |
| `visibleBudget` | Maximale Anzahl sichtbarer Entity- und Relation-Nodes; Standardwert 300. |
| `labels` | Lokalisierte Steuerelemente, Anweisungen und Diagnosemeldungen. |
| `onSelect` | Auswahl von Entities oder Relationen, einschließlich Aufheben der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach dem Ziehen; keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Ansicht, Standardwert 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Koordinatensystem zwischen gemessenen Rollen-Labels und Nodes; Standardwert 8. |
| `edgeLabelMaxWidth` | Maximale Label-Breite vor dem Umbruch in Canvas-Einheiten; Standardwert 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Kartenansicht teilen sich die Auswahl. Das
Steuerelement zum Erweitern öffnet einen barrierefreien Vollbild-Arbeitsbereich,
dessen Dialog seinen barrierefreien Namen vom sichtbaren Graphtitel
(`aria-labelledby`) übernimmt und dabei Auswahl sowie Layout beibehält; Escape
oder das Steuerelement zum Einklappen schließt den Dialog und setzt den
Tastaturfokus wieder auf die Erweitern-Schaltfläche (`labels.title`,
`labels.expand` und `labels.collapse` lokalisieren diese Steuerelemente).
Tastaturbedienbare Index-Steuerelemente und eine Listenansicht bieten
Alternativen zur räumlichen Navigation. Eine begrenzte Nachbarschaft nimmt eine
Relation nur zusammen mit allen ihren Endpunkten auf. Die UI weist ausgelassene
Relationen explizit aus. Ein großer Graph startet mit einem Index, aus dem
Nutzende eine Nachbarschaft wählen; eine in dieser Ansicht fehlende Kante
bedeutet keine fehlende Beziehung. Übergeben Sie ausschließlich autorisierte
Daten: Dieses Darstellungsbudget ist weder eine Zugriffskontrolle noch ein
Speicherlimit oder ein Ersatz für serverseitige Paginierung. Das Standardraster
ist ein deterministisches Startlayout, keine kausale Reihenfolge. Verwenden Sie
`entityNodeId` und `relationNodeId`, wenn Sie Koordinaten angeben.

Rollen-Labels teilen sich eine gemeinsame, vermessene Platzierungsebene. Jedes
geordnete Vorkommen behält seinen vollständigen Text und seine Identität,
einschließlich wiederholter Beteiligter. Prism misst die gerenderte Label-Box,
bricht lange Rollennamen um und platziert Boxen frei von anderen Labels und
Nodes. Verschobene Labels erhalten eine gepunktete Führungslinie zu ihrem
eigenen Pfadmittelpunkt. Die Platzierung ist für die gemessene Geometrie
deterministisch; sie erhebt keinen Anspruch auf ein global minimales Layout und
kodiert keine semantische Priorität über die Position.

Die Komponente berechnet die Platzierung neu, wenn sich Pfade, Texte,
Schriftarten oder Node-Abmessungen ändern. Schwenken und Zoomen transformieren
dieselbe Weltgeometrie. Die Einpassen-Funktion berücksichtigt Labels außerhalb
der Node-Grenzen; nachfolgende Bearbeitungen behalten den aktuellen Viewport
bei. Alle aufgenommenen Kanten bleiben gemountet, sodass Viewport-Culling Rollen
nicht stillschweigend verwerfen oder deren Platzierung verändern kann.
`visibleBudget` begrenzt weiterhin die aufgenommene Inzidenzprojektion. Wählen
Sie eine Linie aus, um die zugehörige Relation und ihre vollständige geordnete
Port-Liste zu inspizieren; der durchsuchbare Index bleibt als
Tastaturalternative verfügbar. Verwenden Sie `useKnowledgeNavigation` aus
`@omnitron-dev/prism/components/knowledge-graph`, um verschachtelte
Nachbarschaftsnavigation (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) unter Beibehaltung des Fokus zu verwalten.

### Engine-Auswahl und Funktionsumfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack
und vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein
fertiges Block-Erlebnis auf ProseMirror-Basis; Lexical stellt ein anderes
Editor-State- und Plugin-System bereit; Slate/Plate, Milkdown, Editor.js und
Quill bieten andere Integrationsverträge. Keine dieser Alternativen ist für
diese Arbeitslast automatisch schneller. Der gewählte Ansatz hält das vom Host
gesteuerte MUI-Design von Prism, die Markdown-Erhaltung und das wissenschaftliche
Rendering unter einem gemeinsamen Vertrag zusammen. Die
[Performance-Hinweise](https://tiptap.dev/docs/guides/performance) von Tiptap sind
in die Transaction-Subscriptions und das isolierte React-Rendering eingeflossen.

Für inspizierbare, interaktive Relationsdiagramme wird React Flow eingesetzt.
Dessen
[Performance-Hinweise](https://reactflow.dev/learn/advanced-use/performance)
prägen stabile Node-Komponenten, memoisierte Projektionen und begrenzte
Ansichten. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben nach
Messung der tatsächlichen Skalierung mögliche Optionen auf Host-Ebene für
aggregierte Übersichten. Die aktuelle Komponente ist weder eine unbegrenzte
Canvas für Millionen von Nodes noch eine semantische Reasoning-Engine. Beide
Komponenten unterstützen anwendungseigene Labels, Daten, Richtlinien und
Extension-Registries; keine der beiden setzt ein bestimmtes Domain-Backend
voraus.

Der Prism-Forschungseditor ist eine eigenständig implementierte Oberfläche auf
dem offenen Tiptap/ProseMirror-Kern. Er enthält nicht das kostenpflichtige
Tiptap-Notion-Template. Die Block-Interaktionsweise ist weder ein Speicherformat
noch ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten,
Offline-Entwürfe, domänenspezifische semantische Befehle und Beweisprüfungen
erfordern explizite Host-Protokolle und werden durch die Block-Steuerelemente
nicht impliziert. Die Browser-Akzeptanzsuite deckt echtes Drag-and-Drop,
Tastatursteuerung, schmale dunkle Layouts, Barrierefreiheit und exakte
serialisierte Quell-Snapshots ab. Eine separate Tipp-Stichprobe mit 2000 Blöcken
erfasst beforeinput-to-animation-frame-Latenzen; dabei handelt es sich um lokale
Diagnosemessungen, nicht um Feld-INP-Werte oder die Behauptung, der schnellste
Editor zu sein.

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Die Console importiert ihre Komponenten über dedizierte Paket-Einstiegspunkte.
Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als
auch Typdeklarationen, sodass Anwendungen Navigation, Feedback-Elemente und
Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren laden zu
müssen.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen lassen sich unabhängig importieren:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Verwenden Sie `@omnitron-dev/prism/core` für `PrismProvider` und seine
Core-Hooks, `@omnitron-dev/prism/layouts` für die Layout-Komposition,
`@omnitron-dev/prism/state` für Stores und `@omnitron-dev/prism/auth` für
Guards. Karten und Editoren behalten ihre bestehenden expliziten Subpaths und
können gezielt nur auf den Routen geladen werden, die sie benötigen. Der
Root-Barrel-Export bleibt kompatibel, aber Opt-in-Importe geben Konsumenten
eine präzisere Kontrolle über ihren Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — aus Komponenten aufgebaute Ganzseiten-Kompositionen
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — über 25 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
