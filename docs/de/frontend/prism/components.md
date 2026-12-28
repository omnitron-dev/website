---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenreferenz für die Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe aus, probieren Sie das Beispiel aus und öffnen Sie **Source code**, um das TypeScript zu inspizieren.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Weiter zu |
| --- | --- |
| Fehler erklären oder Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Eine Seite anordnen | [Layout-Hilfsprogramme](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Einen Dokument-Arbeitsbereich zusammenstellen | [Dokumentlayout](#doclayout) oder [Recherche-Arbeitsbereiche](./research.md) |

Verwenden Sie [Blöcke](./blocks.md) für vollständige Bildschirmabschnitte.
Prüfen Sie [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog),
bevor Sie eine Komponente integrieren.

## Status & Feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Dieses Beispiel startet in einem gültigen Zustand. Wählen Sie **Show validation error**, um
`FormAlert` zu prüfen; die Meldung gehört zu diesem Beispiel.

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
| ---- | --- | -------- | -------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Steuert Icon + Farbe |
| `title` | `ReactNode` | — | Fette einleitende Zeile |
| `onClose` | `() => void` | — | Rendert eine Schließen-Schaltfläche |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Visuelle Gewichtung |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen |

**`<FormAlert>`** ist die kanonische Komponente für **Inline**-Formularfehler –
Toast/Snackbar ist für vorübergehende Hintergrundereignisse reserviert.
Sie verwendet standardmäßig `severity="error"`; übergeben Sie die Meldung als
**children** (es gibt kein `error`-Prop). Kombinieren Sie sie mit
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

Halten Sie den Editor eingehängt, wenn ein neuer Build eintrifft. Erstellen Sie einen Monitor pro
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
Status-Endpunkt, der die Sperre explizit autorisiert oder beendet. Entscheiden Sie vor dem
Aktivieren einer blockierenden Antwort, wie jeder Zustand dargestellt werden soll.

| Snapshot | Was der Benutzer sieht | Wann er sich ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Auch der anfängliche Server-Snapshot vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht blockierende Ankündigung | Optionales `checkAt` in Epoch-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen dieses Zeitpunkts kann keine Sperre auslösen. |
| `holding` | Ein Modal mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während der Sperre verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein kann kein Update belegen. |

`useUpdateMonitor` startet und gibt den Observer zusammen mit seiner Komponente frei.
Die Standardintervalle betragen normalerweise 60 Sekunden und im blockierten Zustand 5 Sekunden.
Lesevorgänge laufen nach 5 Sekunden ab. Versteckte oder offline geschaltete Tabs pausieren das Polling und
prüfen bei Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann eine Sperre nicht aufheben. Halten Sie das
Formular hinter dem Modal eingehängt. Escape-Taste und Klicks auf den Backdrop können es nicht
schließen. Der Monitor lädt den Tab niemals neu und wiederholt auch keine Benutzeraktion.
Lesen Sie nach, wie [die Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exportiert außerdem `<NotificationCenter>`, einen
tastaturzugänglichen Benachrichtigungsdialog, der von Console und kollaborativen
Recherche-Arbeitsbereichen verwendet wird. Das Öffnen des Dialogs markiert Einträge niemals automatisch als gelesen;
der Host stellt die autorisierten, paginierten `items: NotificationCenterItem[]`,
`unreadCount`, den Filterzustand `unreadOnly` sowie die Callbacks `onOpenItem`, `onMarkRead` und
optional `onMarkAllRead` bereit.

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

Vorübergehende globale Benachrichtigungen. `<PrismProvider>` bindet einen
Snackbar-Host **nicht** automatisch ein – umschließen Sie Ihre App mit `<SnackbarProvider>` (aus
`@omnitron-dev/prism/components/snackbar` oder `@omnitron-dev/prism`), bevor Sie
`useSnackbar()` aufrufen:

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
| ---- | --- | -------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` stellt außerdem die Kurzmethoden `success` / `error` / `warning` /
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

`onConfirm` darf asynchron sein – übergeben Sie `loading`, um während der Ausführung
einen Spinner anzuzeigen. Ein `<DeleteDialog>`-Preset wird ebenfalls exportiert.

Für lange operative Prüfungen, bei denen der Titel und die Entscheidungsschaltflächen beim
Scrollen durch die Nachweise sichtbar bleiben müssen, exportiert `@omnitron-dev/prism/components/confirm-dialog`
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
einzelnes Kind-Element (kein Fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="de" />

Ladeleiste über den gesamten Viewport – typischer Einsatz ist der Suspense-Fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Übergeben Sie `portal`, um über ein Portal zu rendern, oder überschreiben Sie den
Fortschrittsindikator über `slots.progress` / `slotProps.progress`.
`SplashScreen` (gebrandeter Vollbildschirm) und `Spinner` (Inline) werden
ebenfalls exportiert.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="de" />

Animierter Platzhalter während des Ladens von Daten.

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

`illustration` und `icon` akzeptieren beide ein `ReactNode` (es gibt keine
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

Fängt synchrone Render-Fehler ab. Fängt keine asynchronen Fehler oder Fehler in
Event-Handlern ab – diese laufen über globale Window-Fehler-Handler.
Lassen Sie `fallback` weg, um den integrierten Fehlerbildschirm (mit
Stack-Details im Dev-Modus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und halten Sie persistente Editoren
außerhalb davon. Wenn ein neuer `resetKeys`-Wert den Fehler verursacht, zeigt die Boundary
den Fallback einmalig an. Eine nachfolgende Änderung der Keys setzt einen
bereits sichtbaren Fallback zurück. Dies verhindert, dass während desselben Updates erneut versucht wird,
die fehlgeschlagene Route zu laden.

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

Lineare und kreisförmige Varianten; deterministische und indeterministische
Modi. (Es gibt keinen einzelnen `<Progress>`-Export – wählen Sie die
jeweilige Komponente aus.)

`CountdownRing` zählt bis zu einer **Deadline** (`Date` oder ISO-String) herunter,
nicht für eine feste Dauer: Er übersteht ein erneutes Einhängen sowie einen
Tab im Hintergrund, womit ein Dauer-Timer beides falsch handhabt.
`totalMs` ist lediglich der Nenner für den gefüllten Anteil – lassen Sie ihn weg,
beginnt der Ring voll. Unterhalb von `warningThresholdMs` wechselt er zu `warningColor`
und nach Ablauf der Deadline zu `expiredColor`.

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

`StatCard` erwartet `label` und `value` (beide erforderlich) sowie `change` (einen Prozentwert, der mit Richtungsanzeige gerendert wird), `icon`, `color`, `subtitle` und `loading`. Es erweitert `Omit<CardProps, 'children'>`, sodass `title` ein gültiges Prop ist — geerbt von `Card` —, das jedoch für den *Karten-Header* und nicht für die Kennzahl steht. Eine Kachel mit `title` und `total` rendert einen Header mit einer leeren Kennzahl darunter, weshalb die falsche Kombination auf den ersten Blick nicht fehlerhaft aussieht. In schmalen Containern verwendet `StatCard` eine Inline-Container-Query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, wenn `icon` angegeben ist): Die Textspalte bricht sauber um (`minWidth: 0`, `overflowWrap: 'anywhere'`), Lade-Skeletons werden auf `maxWidth: '100%'` begrenzt und der dekorative `icon`-Wrapper (`aria-hidden="true"`) wird unterhalb von `10rem` automatisch ausgeblendet.

| Prop | Typ | Standard | Hinweise |
| ---- | ---- | -------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel des Karten-Headers |
| `subheader` | `ReactNode` | — | Untertitel des Karten-Headers |
| `headerAction` | `ReactNode` | — | Header-Slot oben rechts |
| `actions` | `ReactNode` | — | Aktionszeile im Footer |
| `disablePadding` | `boolean` | `false` | Inhalts-Padding entfernen |

`Card` erweitert MUIs `Card`, sodass MUI-Props (`onClick`, `elevation`, `sx`, …) durchgereicht werden. `CardSection` und `StatCard` werden ebenfalls exportiert. Karten werden typischerweise in einem `<Grid>` angeordnet — `<Card>` selbst übernimmt kein Layout.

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
| ---- | ---- | -------- | -------- |
| `src` | `string` | — | Bild-URL; fällt auf Initialen zurück |
| `name` | `string` | — | Wird für Initialen + Alt-Text verwendet |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikator-Punkt |
| `badge` | `ReactNode` | — | Eck-Badge (z. B. Zähler) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Der Fallback ist **deterministisch** — derselbe Name erzeugt immer dieselbe Farbe und dieselben Initialen, sodass Benutzer auch ohne Fotos visuell erkennbar bleiben.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="de" />

`<Badge>` umschließt das MUI-Badge (verwenden Sie `badgeContent` / `variant="dot"`). Für ein Zähler-Overlay ist die Hilfskomponente `<CountBadge>` (mit `count` / `max`) ergonomischer; `<StatusDot>` rendert einen eigenständigen Statuspunkt:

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

`max` begrenzt den angezeigten Wert mit einem `+`-Suffix (`99+`); `variant="dot"` zeigt einen Farbpunkt ohne Zahl an.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="de" />

Die Low-Level-Tabelle. Für die meisten App-Tabellen sollten Sie [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oder `<AdminDataTable>` (re-exportiert aus `components/admin-filters`) bevorzugen, die Filterung, Sortierung, Paginierung und Zeilenaktionen hinzufügen.

`<Table>` ist konfigurationsgesteuert — übergeben Sie `columns` + `data` (es handelt sich nicht um eine MUI-typische Komposition aus `<TableRow>` / `<TableCell>`):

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

Ab Prism 0.4.13 können Sie `rowHeader: true` für die Spalte festlegen, die jeden Datensatz identifiziert. Ihre Zellen werden zu nativen Zeilenüberschriften, sodass ein Screenreader den Datensatz identifizieren kann, während er einen Messwert in einer anderen Spalte vorliest.
Die Komponente unterstützt außerdem die Props `selectable`, `sortable`, `paginated` und `loading` (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden einen begrenzten, per Tastatur fokussierbaren `TableViewport` mit einem lokalisierbaren `scrollLabel`. Die Paginierung bleibt außerhalb des Scroll-Bereichs und passt sich der Containerbreite an; `maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen verwenden eine opake Theme-Oberfläche. Zeilen mit `onRowClick` akzeptieren Enter und die Leertaste, wenn die Zeile selbst fokussiert ist; Tastaturereignisse von verschachtelten Steuerelementen behalten ihr ursprüngliches Verhalten bei.

Verwenden Sie `TableColumn.minWidth` oder das `sx`-Prop der Tabelle für gut lesbare Spalten. `AdminDataTable` akzeptiert `minWidth` für die Tabelle und `ColumnDef.minWidth` für einzelne Spalten. Für eine komponierte MUI-Tabelle können Sie denselben Viewport direkt wiederverwenden:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Halten Sie die Paginierung außerhalb von `TableViewport`. Dieser stellt den Scroll-Bereich bereit, nicht Zeilendaten, Sortierung oder eine zweite Paginierungsimplementierung.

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

`useChart` führt Ihre Überschreibungen mit den Theme-Standardwerten von Prism zusammen (Farben, Gitternetzlinien, Tooltips, Schriftarten). Gehen Sie immer über diesen Hook, anstatt rohe ApexCharts-Optionen zu übergeben — das hält das Theming konsistent.

Der eigenständige Einstiegspunkt `components/chart` hält Diagramme aus dem Haupt-Component-Barrel einer Anwendung heraus. Die Diagramm-Bibliothek wird verzögert (lazy) geladen. Numerische Höhenangaben reservieren den Platz des Diagramms während des Ladens; der Wrapper kann innerhalb von Flex-/Grid-Arbeitsbereichen schrumpfen. Tooltips und Legenden erben das aktive Theme, einschließlich benutzerdefinierter CSS-Variablenpräfixe. `prefers-reduced-motion` deaktiviert Animationen selbst dann, wenn ein Aufrufer sie aktiviert.

Verwenden Sie für betriebliche Zeitreihen gerade Linien, explizite Einheiten sowie lokale/UTC-Zeitbeschriftungen. `{ x, y: null }` steht für fehlende Messwerte; ersetzen Sie diese nicht durch Null und verbinden Sie keine langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`, `aria-label`) sowie eine tabellarische Alternative bereit, wenn exakte Werte wichtig sind. Auswahlsteuerelemente sollten normale, per Tastatur bedienbare Schaltflächen außerhalb des Bildes sein. `ChartLegends` bricht lange Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Es gibt keinen Typ `column` — verwenden Sie `bar`.)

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
| ---- | ---- | -------- |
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

Steuern Sie den Öffnungs- und Indexzustand mit `useLightbox` und übergeben Sie dann `getLightboxProps()` per Spread an `<Lightbox>` (das ein `slides`-Array erwartet). Es gibt kein `controller`-Prop:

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

Tastaturnavigation (Pfeiltasten, Esc), Zoom-Steuerelemente, Vorschaubilder, Zähler sowie optionale Schaltflächen zum Herunterladen/Teilen.

### Kartenpunktauswahl {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

Wählen Sie einen Punkt auf der lokalen GeoJSON-Ebene aus, verschieben Sie die Karte oder heben Sie die Auswahl auf. Das Beispiel läuft mit dem mitgelieferten Karten-Worker und seinen eigenen Daten.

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

Fügt Folgendes hinzu: Seitenverhältnis-Container über `ratio` (kein Layout-Shift), Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode), standardmäßiges Lazy-Loading (deaktivierbar mit `disableLazy`) sowie einen optionalen Lade-`placeholder`. (`ratio` ist der Prop-Name — nicht `aspectRatio`.)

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

Jeder Tag hat das Format `{ id, name, slug, postCount, … }`; die Cloud skaliert Tags proportional zu `postCount`. `variant="list"` rendert stattdessen eine nach Rang sortierte Liste. `onTagClick` erhält das vollständige Tag-Objekt.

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
| `activeLast` | `boolean` | `false` | Letzten Breadcrumb klickbar lassen |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von react-router), um
Breadcrumb-Links clientseitig zu halten. Geben Sie übergeordneten Elementen echte Ziele und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle Seite wird mit `aria-current="page"` angekündigt. Diese Website enthält die Prism-Korrektur, die beide Ebenen im aktiven Theme vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Lässt sich mit `<IconButton>` oder einem beliebigen Trigger kombinieren:

`<Menu>` ist konfigurationsgesteuert — übergeben Sie `items` (ein `MenuItemDef[]`) und steuern Sie den Öffnungs- und Ankerzustand mit dem Hook `useMenu`. Es gibt keine `<MenuItem>`- oder `<MenuDivider>`-Unterkomponenten:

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

Struktur eines Elements: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Für Rechtsklick-Menüs wird außerdem eine `<ContextMenu>`-Variante exportiert.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="de" />

Mehrspaltiges Dropdown für Websites mit tiefer Navigation. Es ist
konfigurationsgesteuert — übergeben Sie ein `data`-Array (es gibt keine `<MegaMenuColumn>`-Unterkomponente). Verwenden Sie `MegaMenu` (automatisch) oder die expliziten Varianten `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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
`<NavCardGrid>` bricht basierend auf `minTileWidth` automatisch um (keine feste `columns`-Anzahl):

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

Gesteuert über ein `data`-Prop — ein Array von Abschnitten mit jeweils einem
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

Ladeleiste am oberen Seitenrand — wird während Routenübergängen angezeigt. Übergeben Sie ihr das aktuelle `pathname` (und optional `search`) aus dem Router; sie wird abgeschlossen, sobald sich diese Werte ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard 100ms) verhindert ein Aufblitzen bei schnellen Übergängen.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="de" />

`<Stepper>` ist konfigurationsgesteuert — übergeben Sie ein `steps`-Array (es gibt keine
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

Standardmäßig horizontal; übergeben Sie `orientation="vertical"` für einen vertikalen
Stepper. `StepperActions` + `useStepper` übernehmen die Verdrahtung für Weiter/Zurück/Zurücksetzen.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein `tabs`-Array
mit `{ value, label, content }` oder kombinieren Sie `<TabPanel>`-Kinder — `<Tabs>` erstellt die Tab-Leiste aus `value` / `label` jedes Panels und rendert das aktive Panel. `onChange` erhält direkt den neuen Wert.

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

Der Hook `useTabs` verwaltet den Zustand des aktiven Werts für Sie, wenn Sie
ihn außerhalb der Komponente benötigen.

Unkontrollierte Tabs wählen ein aktiviertes Element aus. Wenn jedes Element deaktiviert ist, gibt es kein
aktives Panel. Für eine schreibgeschützte Vorschau oder eine Ansicht, die auf die Hydration wartet, halten Sie die
Auswahl im kontrollierten Zustand über `value` und `onChange`. Der ausgewählte Inhalt bleibt
lesbar, während `disabled` Eingaben verhindert; beim Aktivieren der Tabs bleibt diese
Auswahl anschließend erhalten.

Für einzeln schließbare Tabs setzen Sie `closable: true` für das jeweilige Element und stellen
`onClose(value)` bereit. Das Schließen-Symbol ist Teil dieses Tabs, und **Entf** fordert
das Schließen an, wenn der Tab den Fokus hat. Ein Klick auf Schließen wählt keinen inaktiven Tab aus.
`closeDisabled` setzt das Schließen aus, während die Auswahl weiterhin verfügbar bleibt;
`closeLabel` liefert einen lokalisierten barrierefreien Namen. Dieselben Optionen funktionieren auch bei
`TabPanel`-Kindern. Das Schließen ist eine Anfrage: Der Aufrufer ist für Bestätigung und
Entfernung sowie im kontrollierten Modus für die Auswahl verantwortlich. Nach dem Entfernen wandert der Fokus zum nächsten verfügbaren
Tab oder beim Schließen des letzten Tabs zum vorhergehenden Tab. Wenn alle Tabs
entfernt wurden, sollte der Aufrufer das Steuerelement zum Erstellen oder eine andere logische
nächste Aktion fokussieren. Standard-Tabs bleiben nicht schließbar.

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

Umschließen Sie Inhalte mit `<ScrollSpyProvider>`, markieren Sie jeden verfolgten Bereich
mit `<ScrollSpySection id="…">` und lesen Sie den sichtbaren Abschnitt
über den Hook `useScrollSpy()` (`activeId`) aus, um Ihre eigene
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

Verfolgt über `activeId`, welcher Abschnitt sich im sichtbaren Bereich befindet. Wird von
Dokumentationsseiten verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel wieder nach oben —
übergeben Sie das aktuelle `pathname` aus dem Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt den Scroll-Zustand bei der Navigation zurück — es handelt sich nicht um einen schwebenden
„Nach oben scrollen“-Button. Dafür siehe den Hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem präzisen Zeigegerät ist der Thumb im
Ruhezustand transparent und erscheint beim Überfahren des Containers oder bei Tastaturfokus im Inneren.
Die Sichtbarkeit verändert die Größe des Scrollports nicht. Toucheingaben und der Modus für erzwungene Farben
halten native Steuerelemente auffindbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen dauerhaft sichtbaren Thumb.
`hideScrollbar` blendet die Leiste weiterhin explizit aus, während das Scrollen erhalten bleibt.
Die gemeinsame CSS-Basis verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** von in react-hook-form integrierten
Eingabekomponenten — Sie verwenden `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` usw. und kein einzelnes polymorphes `<Field>`-Element.
Jedes Feld liest anhand von `name` aus dem umschließenden
react-hook-form-`FormProvider`:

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
| ---- | ---- | ----- |
| `name` | `string` | Ordnet das Feld dem react-hook-form-Feld zu (erforderlich) |
| `rules` | `RegisterOptions` | Feldspezifische Validierungsregeln für react-hook-form |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Von MUI `TextField` geerbt |

Wenn Sie das Formular in [`<SchemaProvider>`](./forms.md) einbetten,
fließen die Meldungen des Zod-Schemas direkt in die Felder ein (i18n-fähig);
`rules` überschreibt diese pro Feld.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="de" />

Ein kleiner Status- bzw. Kategorie-Chip (kein HTML-Formular-`<label>`).
Verwenden Sie `color` + `variant` für Status-Pills; `StatusLabel` und
`BooleanLabel` sind Voreinstellungen:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Der isolierte Einstiegspunkt ist `@omnitron-dev/prism/components/label`.
Verfügbare Varianten sind `soft` (Standard), `filled`, `outlined` und
`inverted`. Farbige `soft`-Labels messen den Kontrast gegenüber ihrer
lichtdurchlässigen Füllung im Verbund mit der Paper-Oberfläche des Themes
anstatt nur gegenüber der Paper-Farbe allein. Sie wählen einen Farbton mit
mindestens 4,5:1 Kontrast für kleinen Text und nutzen bei Bedarf die
erweiterte Tonskala von Prism. Dies berücksichtigt auch Voreinstellungen mit
invertierten Tonrollen im Dark Mode. Invertierte Labels verwenden für den
Vergleich ihre weiße Oberfläche.

Farben bleiben an die CSS-Variablen des Themes und das benutzerdefinierte
Präfix gebunden. Einfache MUI-Paletten ohne geeigneten Farbton oder
Markenfarben, die erst vom Browser aufgelöst werden können, fallen auf
semantischen Text zurück. `sx` kann die Darstellung überschreiben; prüfen
Sie beim Ändern der Oberflächen- oder Textfarbe den resultierenden Kontrast.
Führen Sie neben der Farbe stets einen textlichen Zustand mit und verwenden
Sie innerhalb skalierter Visualisierungen gut lesbare Schriftgrößen.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="de" />

Entprelltes (debounced) Sucheingabefeld mit Löschen-Schaltfläche:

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

Wenn `debounce > 0` ist, wird `onChange` die entsprechende Anzahl an ms
nach dem Tippende ausgelöst (und erhält den rohen String) — so sparen Sie
sich das manuelle Einbinden von `useDebounce` an jeder Aufrufstelle. Eine
Löschen-Schaltfläche ist integriert. `aria-label` benennt das Eingabefeld
unabhängig von seinem Platzhalter; `clearTooltip` benennt die
Löschen-Schaltfläche.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der durch den Hook
`useDateRangePicker` gesteuert wird — übergeben Sie den Rückgabewert des
Hooks per Spread-Syntax an die Komponente (Datumswerte sind Day.js-Objekte):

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
`translations`, um den Dialog zu lokalisieren. Eine `<DateRangeInput>`-Komponente
(das zweifeldrige Inline-Formular) wird ebenfalls exportiert.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für Zeitdauer-Eingaben (TTLs, Timeouts). Der Wert ist eine Dauer **in
Sekunden** (`null` = permanent/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` erhält `number | null` (Sekunden). Übergeben Sie `labels`, um
die Einheitenbezeichnungen zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länderauswahl als Dropdown mit Flaggen + Suche. Die Komponente
ist **asset-frei** — der Consumer stellt die `options`-Liste (und optional
einen `getFlagSrc`-Resolver) bereit; Prism bündelt keine Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert und Änderungs-Event sind jeweils der kleingeschriebene
ISO-3166-1-Alpha-2-Code.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Die
Prop `toolbar` akzeptiert ein **Preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oder eine explizite
`{ items: [...] }`-Konfiguration — kein bloßes Array:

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

Änderungen werden synchron bei der Editor-Transaktion übermittelt;
entprellen (debouncen) Sie aufwändige Persistierungen oder Vorschauen im
Host, nicht im maßgeblichen Entwurf.

Das Speicherformat ist das JSON-Dokument von TipTap — portabel zwischen
Bearbeitung und Ansicht, für die Volltextsuche indexierbar und sicherer als
rohes HTML. (Der Export für den Renderer heißt `TipTapRenderer` — beachten
Sie das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte
TipTap-Dokumente, Markdown oder HTML anzuzeigen. Importieren Sie das
Stylesheet einmalig im Anwendungseinstieg, falls der Inhalt hervorgehobenen
Code enthält. Der Renderer wählt das Format anhand des übergebenen Inhalts:

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`, `markdownComponents` und
`routerLinkComponent` (übergeben Sie eine Router-fähige `Link`-Komponente,
damit interne Links clientseitig bleiben).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="de" />

Befehlspalette im `Cmd+K`-Stil. Sie verwaltet ihren geöffneten Zustand über
`triggerKey` (Standard `'k'` + die Meta-Taste der Plattform) selbst —
übergeben Sie einfach `actions`:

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
shortcut?, onSelect }`. Fuzzy-Suche anhand von Titel + Schlüsselwörtern;
Navigation mit Pfeiltasten + Enter; Esc schließt die Palette. Übergeben Sie
`open` / `onOpenChange` für den kontrollierten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filterleiste oberhalb von Admin-Tabellen — Filtertypen `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Der Zustand ist
zentralisiert: Deklarieren Sie `filters` (ein `FilterConfig[]`), halten Sie
ein einzelnes `values`-Objekt vor und aktualisieren Sie es über ein einziges
`onChange`:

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
Admin-Tabellenoberflächen. (Es gibt keinen `<AdminFilters>`-Export und keine
integrierte „Als Ansicht speichern"-Funktion.) Steuerelemente brechen
innerhalb der verfügbaren Breite um. Ein `search`-Filter wächst, um freien
Platz zu nutzen; Auswahl- und Bereichssteuerelemente schrumpfen, bevor sie
überlaufen können. Verwenden Sie ein entprelltes Suchfeld pro Toolbar.

Datumsbereiche speichern `<key>From` und `<key>To`; Zahlenbereiche
speichern `<key>Min` und `<key>Max`. Das Aktualisieren eines Datumsbereichs
sendet beide Enden in einem `onChange` und behält andere Filterwerte bei.
Übergeben Sie `dateRangeTranslations` und `dateRangePickerTranslations` an
`<FilterToolbar>`, um `date-range`-Eingaben und Kalender-Popovers zu
lokalisieren; ein filtereigener `placeholder` in einem `date-range`-Eintrag
überschreibt den gemeinsamen Datumsbereichs-Platzhalter. Ein unvollständiger
Bereich, einschließlich der numerischen Null, zählt als aktiv und kann
zurückgesetzt werden. `onReset` ermöglicht es dem Host, seine eigenen
Standardwerte wiederherzustellen.

## Layout & Hilfsmittel {#layout--utility}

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

Verwenden Sie `width` für Anker links/rechts und `height` für oben/unten
(es gibt keine vordefinierte `size`-Prop). Varianten über die Prop `variant`:
- `temporary` (Standard) — überlagert den Inhalt, schließt bei Klick auf
  den Hintergrund (Backdrop)
- `persistent` — verschiebt den Inhalt
- `permanent` — dauerhaft sichtbar

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein vertikaler Stack-Wrapper für Inhalte (einheitliches Abschnitts-`gap`,
optional `fill`). Er rendert **keinen** Titel- oder Breadcrumb-Header —
setzen Sie darüber `<Breadcrumbs>` + eine Überschrift zusammen oder verwenden
Sie ein Layout. Für Breadcrumbs verwenden Sie die eigenständige Komponente
`<Breadcrumbs>` (siehe oben):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Verwenden Sie `DocSidebar` für Seiten und `DocSectionNav` für Überschriften
innerhalb der aktuellen Seite. Geben Sie jeder Seite eine stabile ID und
ein `href`, damit sie in einem anderen Tab geöffnet werden kann. Übergeben Sie
die aktuelle Seiten-ID als `activeId`. Für ein Kapitel, das nur Themen
gruppiert, geben Sie dessen `children` an und lassen `href` weg.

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

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initialisierer
für die aktuelle Seite automatisch. Ein benutzerdefinierter Index kann
dasselbe Verhalten nutzen. Platzieren Sie dessen Root **innerhalb** eines
scrollbaren `nav` oder `aside`. Verwenden Sie auf Server und Client einen
stabilen Titel und eine stabile ID für das erste Element.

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

Lumen erfasst genau einen Initialisierer pro Dokument. Er respektiert den
Tastaturfokus, Fragment-Ziele innerhalb der Seitenleiste sowie das manuelle
Scrollen der Leserinnen und Leser. Der Server-Hook gibt ohne erfassenden
Renderer oder im deaktivierten Zustand ein leeres Objekt zurück. Bei
deaktivierten Skripten bleibt der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert — übergeben Sie ein `items`-Array
(es gibt keine `<Accordion.Item>`-Kindkomponente). Standardmäßig ist immer
nur ein Panel geöffnet; übergeben Sie `multiple`, um mehrere geöffnete
Panels zuzulassen:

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

Element-Struktur: `{ id, title, subtitle?, content, icon?, disabled? }`.
Ein `<SimpleAccordion>`-Convenience-Wrapper wird ebenfalls exportiert.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das Modul `animate` exportiert `AnimateBorder` — eine `Box` mit einem
animierten Verlaufsrahmen — sowie `MotionLazy`, einen Provider, der
framer-motion-Funktionen per Lazy Loading nachlädt (es gibt keinen
generischen `<Animate type="fade-up">`-Einblend-Wrapper):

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

Bettet ein SVG inline ein und wendet per CSS-Maske eine Farbe an (nutzt
standardmäßig `currentColor` — übergeben Sie eine beliebige CSS-Farbe, z. B.
ein Theme-Token über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Ermöglicht es Ihnen, Icons einzufärben, ohne Kopien pro Farbe exportieren zu
müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

Anwendungsinterner Einstellungs-Drawer (Theme-Modus, Layout, Farbvoreinstellung).
Umschließen Sie die App mit `<SettingsProvider>`, binden Sie
`<SettingsDrawer>` einmalig ein und öffnen Sie ihn über den Hook
`useSettingsDrawer` — es gibt keine einzelne `<Settings>`-Komponente mit
`open`/`onClose`-Props:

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

Der Zustand wird durch den Prism-Settings-Store (`useSettingsStore` aus
`@omnitron-dev/prism/state`) verwaltet — und im `localStorage` persistiert.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed mit Änderungen (es gibt keine einzelne
`<Changelog>`-Komponente — setzen Sie eine `<ChangelogTimeline>` aus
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

Jede interaktive Komponente bietet:

- **Fokusverwaltung** — `useFocusTrap` in Modals/Drawern,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) beim Schließen.
- **Tastaturnavigation** — vollständige Unterstützung für Menüs, Tabs,
  Stepper, Befehlspalette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Text** — `srOnly`-Style-Helper, `SkipLink` und
  `announceToScreenReader` (`@omnitron-dev/prism/core`) für reine
  Icon-Schaltflächen und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen respektieren `prefers-reduced-motion`.

Buttons / Inputs / Selects erben die Barrierefreiheitsgrundlage von MUI v9,
die standardmäßig WCAG 2.1 AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über die
Standard-Prop `ref` bereit. React 19 reicht `ref` direkt über Props
weiter — es gibt **keinen `forwardRef`-Wrapper** mehr, durch den Sie
durchreichen müssten, und auch auf Seiten der Consumer ist kein
`React.forwardRef` nötig.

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

Komponenten, die ein imperatives Handle bereitstellen, fügen den Handle-Typ
über ein `ref?: Ref<HandleType>`-Feld in ihr Props-Interface ein —
identische Aufruf-Ergonomie, ohne `useImperativeHandle`-Aufwand auf
Consumer-Seite.

## MUI-v9-Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …) exportiert Prism die `slotProps`-API von MUI v9 erneut.
Die älteren Formen `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` funktionieren aus Gründen der Abwärtskompatibilität weiterhin, geben jedoch im MUI-v9-Entwicklungsmodus eine Veraltungswarnung aus – migrieren Sie auf `slotProps={{ input: { … } }}` usw., sobald Sie den jeweiligen Consumer bearbeiten.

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

## Komponenten-Importe {#per-component-subpaths}

Verwenden Sie für die nachstehenden Steuerelemente den Komponenten-Barrel. Der [Paketindex](../../reference/api-index.mdx) führt dedizierte Einstiegspunkte für größere Funktionen wie die Kartenansicht und den Research-Editor auf.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ebenfalls exportiert {#also-exported}

Diese Komponenten werden aus `@omnitron-dev/prism/components` exportiert und hatten hier bisher keinen Eintrag. Sie sind mit ihren tatsächlichen Signaturen statt erfundenen Beispielen aufgeführt – gefehlt hat lediglich der Hinweis auf ihre Existenz.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| ---------- | -------- | ------------ |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Virtualisierte Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile sich ausdehnen kann, ohne das Scrollen zu stören. `getKey` muss stabil sein – darüber bleibt die Zuordnung bei einer Neusortierung erhalten. Setzen Sie `maxHeight`, wenn die übergeordnete Komponente keine Höhenbegrenzung hat, z. B. innerhalb eines Dialogs |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Kindelement mit einer Rasterzelle |
| `ContentRoot` | gestyltes `div` | Der typografische Container, in den der Content-Renderer schreibt |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit einer optionalen kompakten Leiste |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| ---------- | -------- | ------------ |
| `Markdown` | `{ children, className, … }` | Markdown-Renderer, der von den Inhaltsseiten verwendet wird |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne den Datensatz des Pickers zu laden |
| `FlagIcon` | `{ code, … }` | Länderflagge, wie sie von `Field.CountrySelect` verwendet wird |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Symbol zurückfällt, wenn die Quelle fehlschlägt |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| ---------- | -------- | ------------ |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Hinweis direkt im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie unter [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider – für Oberflächen, über denen kein `<PrismProvider>` liegt |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` ausgelegt ist |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| ---------- | -------- | ------------ |
| `ChartLegends` | `{ … }` | Legendenzeilen, unabhängig von einem Diagramm verwendbar |
| `ChartLoading` | `{ sx, className, type }` | Platzhalter-Skelett in Diagrammform |

### Interne Navigationsbausteine {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini` bilden die Navigations-API und sind weiter oben dokumentiert. Die Bestandteile, aus denen sie zusammengesetzt sind – `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` –, werden exportiert, damit ein Projekt eine Navigationsform umsetzen kann, die von den vier Voreinstellungen nicht abgedeckt wird. Greifen Sie nur in diesem Fall darauf zurück; die Voreinstellungen bringen das Barrierefreiheitsverhalten bereits mit.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben eine eigene Seite: [Karten](./maps.md). Die `Field.*`-Eingabeelemente finden Sie unter [Formulare](./forms.md).

## Research-Dokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown über ein typisiertes Dokument bis hin zu React. Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Unterstützt werden GFM, stabile Unicode-Überschriftenanker, Hinweise (Admonitions), Tabs, KaTeX und strikte Mermaid-Diagramme. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur sowie Diagnosen zurück; Knotenattribute behalten ihre Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Ausdrücke, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachteltem `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind gewöhnliche, vom Host bereitgestellte React-Komponenten mit expliziter, versionierter Prop-Validierung. Der Quelltext kann kein JavaScript importieren, keine Komponenten registrieren und keinen Zugriff gewähren. Registries gehören jeweils zu einem einzelnen Dokument und nicht zu einem prozessweiten Zustand. `TipTapRenderer` stellt außerdem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen werden standardmäßig weiterhin unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben mit Quelldiagnosen inaktiv. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext bei; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht verändern; gerendertes SVG wird bereinigt (sanitized) und als isoliertes SVG-Bild dargestellt, wobei die Layout-Stile erhalten bleiben, ohne dokumentgesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Bildgrenze des Browsers deaktiviert Scripting und externe Ressourcen. Theme-Änderungen werden serialisiert. Diagramme werden bis zu ihrer natürlichen Breite zentriert und schrumpfen auf schmalen Bildschirmen auf 75 %, bevor horizontal gescrollt wird; eigene Renderer können `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` wiederverwenden. Übergeben Sie `sourceProfile="docusaurus"`, wenn Sie Inhalte rendern, die explizite `{#id}`-Überschriftenanker und Fragment-Links mit Namespace verwenden. Für das Rendering nicht vertrauenswürdiger oder privater Nachrichten unterstützt `Markdown` aus `@omnitron-dev/prism/components/content-renderer` die Option `embeddedMedia="text"`, um Bildbeschreibungen anzuzeigen, während gewöhnliche Links anklickbar bleiben. Quell-, AST-, Block- und Kantenlimits begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft auf dem Main-Thread des Browsers. Vom Host bereitgestellte Widgets müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer übernimmt die Darstellung, keine Beweisprüfung oder domänenspezifische Beweissemantik. Der Host ist für die unveränderliche Revisionsidentität, Digest-Prüfung, Autorisierung und Veröffentlichung verantwortlich. Unbekannte oder fehlerhafte Blöcke bewahren ihren Quelltext, statt eine erfolgreiche Verifizierung vorzutäuschen.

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

`initialSource` ist bewusst nur der Anfangswert und kein bei jedem Tastenanschlag kontrollierter String. Ersetzen Sie den React-`key`, wenn Sie eine andere Ausgabe laden oder einen Konflikt explizit auflösen. `onChange` erhält einen synchronen, unveränderlichen `ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein Speichervorgang wartet nicht auf eine entprellte (debounced) Aktualisierung. Persistieren Sie das zurückgegebene Markdown, nicht das interne ProseMirror-JSON. Der Host verwaltet Revisionen, Autorisierung, Speicheranfragen, Konflikte und Zusammenarbeit.

| Prop | Zweck |
| ---- | ----- |
| `initialSource` | Initiales Markdown. Für unveränderte Blöcke bleibt der ursprüngliche Quelltext erhalten. |
| `onChange` | Transaktions-Snapshot; bewahren Sie den neuesten Snapshot in einer Ref auf, um ein erneutes Rendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()` und `focus()`. |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Oberfläche. |
| `maxSourceLength` | Längenbegrenzung des Quelltexts in UTF-16-Code-Units, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Editor-Steuerelemente und gemeinsam genutzte Labels für die wissenschaftliche Vorschau. |
| `widgets` | Explizite, bereichsbezogene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche vom Host bereitgestellte `{ id, label, source, keywords? }`-Blockvorlagen. |
| `blockControls` | Zeigt eine kontextbezogene Block-Randleiste (Gutter) an (Standard `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften, Listen, Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen verfügen über eine bearbeitbare Struktur. Blockgleichungen, Diagramme, registrierte Widgets und nicht unterstützte Syntax bewahren ihren Quelltext als atomare Blöcke mit einer wissenschaftlichen Vorschau und einem Quelldialog. Die kontextbezogene Randleiste (Gutter) bietet am fokussierten oder überfahrenen Block eine Einfügefunktion sowie ein Blockmenü. Ziehen Sie am Griff, um Blöcke neu anzuordnen; auf Touch-Geräten nutzen Sie das Menü. Strg/Command + Alt + Hoch/Runter verschiebt den aktuellen Block ohne Zeigegerät. Alle drei Wege nutzen identitätsbasierte ProseMirror-Transaktionen, lehnen veraltete Identitäten ab und erhalten den Cursor innerhalb eines verschobenen Absatzes. Jede einzelne Blockoperation bildet einen unabhängigen Rückgängig-Schritt, getrennt von angrenzenden Eingaben. Die Labels `blockMenu` und `dragBlock` sind lokalisierbar. Für das Dokument wird nur ein einziger Gutter gemountet; wissenschaftliche Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert. Bearbeitungen des gesamten Dokuments sowie einzelner Blockquellen sind explizite Operationen. Der Wechsel in den `readOnly`-Modus schließt geöffnete Bearbeitungsdialoge und sperrt Transaktionsbefehle. Nicht unterstützte Tabellen-Spans und Operationen außerhalb des Budgets werden abgelehnt und nicht stillschweigend verflacht oder abgeschnitten.

Unberührte Blöcke behalten ihre ursprünglichen Zeilenenden und ihre Syntax bei. Bearbeitete unterstützte Blöcke werden mit Markdown-Escaping serialisiert. Dies ist **kein** Versprechen einer exakten Byte-Erhaltung nach jeder Bearbeitung: Die Übertragung über die HTML-Zwischenablage kann gewöhnliches Markdown kanonisieren. Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte Formatierungen bleiben erhalten. Referenz-Links, ausgerichtete Tabellen und unbekannte Konstrukte bleiben Quelltextblöcke, statt destruktiv angenähert zu werden. Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; halten Sie die unveränderliche Ausgabenidentität und Quell-Locators im Modell der Anwendung vor.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung unveränderter Blöcke wird pro unveränderlichem ProseMirror-Knoten zwischengespeichert. Serialisierung und strukturelle Validierung verursachen weiterhin Kosten proportional zur Dokumentgröße, und React-Node-Views verursachen ebenfalls Aufwand. Messen Sie die Eingabelatenz des Browsers getrennt von Parsing oder Serialisierung; es wird weder eine Bearbeitung in konstanter Zeit noch eine Garantie für beliebige Dokumentgrößen gegeben.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das
Datenmodell ist unabhängig von den Node-Koordinaten in React Flow. Eine Relation
ist ein eigenständiger Node mit geordneten, benannten Ein- und Ausgabe-Vorkommen;
sie wird nicht in unzusammenhängende paarweise Edges abgeflacht.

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

Die Komponente zertifiziert die Relation nicht. Der Host legt fest, ob sie ein
Zitat, eine Hypothese, eine Herleitung oder eine andere Relation darstellt.
Wiederholte Beteiligte in unterschiedlichen Rollen bleiben erhalten, und Zyklen
sind zulässig. Die Eingabevalidierung weist doppelte Identitäten und hängende
Referenzen zurück. Entity- und Relations-IDs verfügen über unabhängige
Namensräume.

| Prop | Zweck |
| ---- | ------- |
| `data` | `KnowledgeGraphData` mit Entities und Relationen. |
| `visibleBudget` | Maximale Anzahl sichtbarer Entity- und Relations-Nodes; Standardwert 300. |
| `labels` | Lokalisierte Steuerelemente, Hinweise und Diagnosen. |
| `onSelect` | Auswahl einer Entity oder Relation, einschließlich Aufheben der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach einem Ziehen; keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Karte, Standardwert 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Raum zwischen gemessenen Rollenbeschriftungen und Nodes; Standardwert 8. |
| `edgeLabelMaxWidth` | Maximale Beschriftungsbreite vor dem Umbruch in Canvas-Einheiten; Standardwert 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Karte teilen sich dieselbe Auswahl. Das
Erweitern-Steuerelement öffnet einen barrierefreien Vollbild-Arbeitsbereich,
dessen Dialog seinen barrierefreien Namen vom sichtbaren Graphtitel
(`aria-labelledby`) bezieht und dabei Auswahl und Layout beibehält; Escape oder
Einklappen schließt den Dialog und gibt den Tastaturfokus an die
Erweitern-Schaltfläche zurück (`labels.title`, `labels.expand` und
`labels.collapse` lokalisieren diese Steuerelemente). Tastaturbedienbare
Index-Steuerelemente und eine Listenansicht bieten Alternativen zur räumlichen
Navigation. Eine begrenzte Nachbarschaft nimmt eine Relation nur zusammen mit
allen ihren Endpunkten auf. Die UI meldet ausgelassene Relationen explizit. Ein
großer Graph beginnt mit einem Index, aus dem Nutzer eine Nachbarschaft
auswählen; eine in dieser Ansicht fehlende Edge bedeutet nicht, dass keine
Beziehung besteht. Übergeben Sie ausschließlich autorisierte Daten: Dieses
Darstellungsbudget ersetzt weder die Zugriffskontrolle noch stellt es ein
Speicherlimit oder einen Ersatz für serverseitige Paginierung dar. Das
Standardraster ist ein deterministisches Startlayout und keine kausale
Ordnung. Verwenden Sie `entityNodeId` und `relationNodeId`, wenn Sie Koordinaten
bereitstellen.

Rollenbeschriftungen teilen sich eine gemeinsame gemessene Platzierungsebene.
Jedes geordnete Vorkommen behält seinen vollständigen Text und seine Identität,
einschließlich wiederholter Beteiligter. Prism misst die gerenderte
Beschriftungsbox, bricht lange Rollennamen um und platziert Boxen mit Abstand
zu anderen Beschriftungen und Nodes. Verschobene Beschriftungen erhalten eine
gepunktete Führungslinie zur Mitte ihres eigenen Pfads. Die Platzierung ist für
die gemessene Geometrie deterministisch; sie erhebt keinen Anspruch auf ein
global minimales Layout und kodiert keine semantische Priorität über die
Position.

Die Komponente berechnet die Platzierung neu, wenn sich Pfade, Texte,
Schriftarten oder Node-Abmessungen ändern. Schwenken und Zoomen transformieren
dieselbe Weltgeometrie. Das Einpassen-Steuerelement bezieht Beschriftungen
außerhalb der Node-Grenzen mit ein; nachfolgende Bearbeitungen erhalten den
Viewport der Nutzer. Alle aufgenommenen Edges bleiben eingehängt, sodass
Viewport-Culling weder stillschweigend Rollen verwerfen noch deren Platzierung
verändern kann. `visibleBudget` begrenzt weiterhin die aufgenommene
Inzidenzprojektion. Wählen Sie eine Linie aus, um ihre Relation und die
vollständige geordnete Port-Liste zu inspizieren; der durchsuchbare Index bleibt
eine Tastaturalternative. Verwenden Sie `useKnowledgeNavigation` aus
`@omnitron-dev/prism/components/knowledge-graph`, um verschachtelte
Nachbarschaftsnavigation (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) unter Beibehaltung des Fokus zu verwalten.

### Engine-Auswahl und Umfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack
und vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein
fertiges Block-Erlebnis auf ProseMirror; Lexical liefert ein weiteres
Editor-State- und Plugin-System; Slate/Plate, Milkdown, Editor.js und Quill
bieten jeweils andere Integrationsverträge. Keiner davon ist für diese
Arbeitslast automatisch schneller. Der gewählte Weg hält das hosteigene
MUI-Design von Prism, die Markdown-Erhaltung und das wissenschaftliche Rendering
unter einem gemeinsamen Vertrag zusammen. Die
[Performance-Hinweise](https://tiptap.dev/docs/guides/performance) von Tiptap
sind in die Transaktions-Subscriptions und das isolierte React-Rendering
eingeflossen.

React Flow wird für inspizierbare interaktive Relationsdiagramme eingesetzt. Die
dortigen [Performance-Hinweise](https://reactflow.dev/learn/advanced-use/performance)
prägen stabile Node-Komponenten, memoisierte Projektionen und begrenzte
Ansichten. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben mögliche
Host-Entscheidungen für aggregierte Übersichten, nachdem die tatsächliche
Größenordnung gemessen wurde. Die aktuelle Komponente ist weder ein
unbegrenzter Millionen-Node-Canvas noch eine semantische Reasoning-Engine. Beide
Komponenten unterstützen anwendungseigene Beschriftungen, Daten, Richtlinien und
Erweiterungsregister; keine von beiden erfordert ein bestimmtes Domänen-Backend.

Der Prism-Forschungseditor ist eine eigenständig implementierte Oberfläche auf
dem offenen Tiptap/ProseMirror-Kern. Er enthält nicht das kostenpflichtige
Tiptap-Notion-Template. Der Block-Interaktionsstil ist weder ein Speicherformat
noch ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten,
Offline-Entwürfe, domänenspezifische semantische Befehle und Beweisprüfung
erfordern explizite Host-Protokolle und sind durch die Block-Steuerelemente
nicht impliziert. Die Browser-Akzeptanzsuite deckt echtes Ziehen,
Tastaturbewegung, schmale dunkle Layouts, Barrierefreiheit und exakte
serialisierte Quell-Snapshots ab. Eine separate 2000-Block-Tippprobe erfasst
beforeinput-zu-Animation-Frame-Timings; dabei handelt es sich um lokale
Diagnosemessungen, nicht um Feld-INP-Werte oder den Anspruch, der schnellste
Editor zu sein.

### Weitere exportierte Komponenten {#additional-exported-components}

| Komponente / Hilfsfunktion | Einstiegspunkt | Zweck |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Durchsuchbare Emoji-Auswahl (~80 kB gz Datensatz; über den Subpath importieren, um sie auf die jeweilige Route zu begrenzen) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barrierefreie Paginierungsleiste mit opaken Cursorn (`first`, `previous`, `next`, `pending`, `labels`, `status`) und Fokuserhalt |
| `<Rail>` | `@omnitron-dev/prism/components` | Horizontale Element-Leiste mit CSS-Scroll-Snapping, responsiver `itemWidth` und hover-abhängigen Scroll-Pfeilen |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Locale-bewusster Countdown-Status-Chip mit Übergängen über `later` → `soon` → `urgent` → `overdue` und `<time>`-Tooltip |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Einklappbarer `tile`/`banner`/`compact`-Platzierungsslot mit layouterhaltendem Ladezustand |
| `useAccordion` | `@omnitron-dev/prism/components` | Hilfsfunktion für kontrollierten/unkontrollierten Accordion-Zustand |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperativer Boundary-Trigger und Hilfsfunktionen zum Parsen von Stack-Frames |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown-Spoiler-Plugin und Hilfsfunktionen zur HTML↔Markdown-Konvertierung |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Anpassbare TipTap-Toolbar-Bausteine und -Erweiterungen |

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Console importiert seine Komponenten über dedizierte Paket-Einstiegspunkte. Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als auch Typdeklarationen, sodass Anwendungen Navigation, Feedback und Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren laden zu müssen.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen sind unabhängig voneinander importierbar:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (sowie dedizierte `*/styles.css`-Stylesheet-Subpaths für `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` und `research-editor`).

Verwenden Sie `@omnitron-dev/prism/core` für `PrismProvider` und seine Kern-Hooks, `@omnitron-dev/prism/ui` für leichtgewichtige MUI-v9-Bausteine und `PrismDatePicker`, `@omnitron-dev/prism/layouts` für Layout-Kompositionen, `@omnitron-dev/prism/state` für Stores sowie `@omnitron-dev/prism/netron` für RPC- und Auth-Guards. Das Root-Barrel bleibt kompatibel, aber Opt-in-Importe geben Konsumenten eine engere Kontrolle über ihren Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — aus Komponenten zusammengesetzte vollständige Seiten
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — alle 55 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
