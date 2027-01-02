---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenreferenz für die einzelnen Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe, probieren Sie das Beispiel aus und öffnen Sie **Quellcode**, um den TypeScript-Code zu prüfen.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Siehe |
| --- | --- |
| Einen Fehler erklären oder einen Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Ein Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Eine Seite anordnen | [Layout-Hilfsprogramme](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Einen Dokument-Workspace zusammenstellen | [Dokumentlayout](#doclayout) oder [Research-Workspaces](./research.md) |

Verwenden Sie [Blöcke](./blocks.md) für vollständige Bildschirmabschnitte.
Prüfen Sie vor der Integration einer Komponente die [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog).

## Status & Feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Dieses Beispiel startet in einem gültigen Zustand. Wählen Sie **Validierungsfehler anzeigen**, um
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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Steuert Icon + Farbe |
| `title` | `ReactNode` | — | Fettgedruckte Einleitungszeile |
| `onClose` | `() => void` | — | Callback zum Schließen (rendert die Schließen-Schaltfläche nur, wenn `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Visuelles Gewicht |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen (erforderlich, damit `onClose` eine Schaltfläche rendert) |

**`<FormAlert>`** ist die kanonische Oberfläche für **Inline**-Formularfehler —
Toast/Snackbar sind transienten Hintergrundereignissen vorbehalten.
Standardmäßig gilt `severity="error"`; übergeben Sie die Meldung als **children**
(es gibt kein `error`-Prop). Wenn `autoScroll` aktiviert ist, berücksichtigt es
`prefers-reduced-motion: reduce` (mit `behavior: 'instant'` statt `'smooth'`).
Kombination mit `react-hook-form`:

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

Der obige Reader vergleicht nur Build-IDs. Verwenden Sie für Wartungsarbeiten einen vertrauenswürdigen
Status-Endpunkt, der das Zurückhalten (Hold) explizit autorisiert oder beendet. Legen Sie vor dem Aktivieren einer
blockierenden Antwort fest, wie jeder Zustand angezeigt werden soll.

| Snapshot | Was der Benutzer sieht | Wann er sich ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Auch der initiale Server-Snapshot, vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht-blockierende Ankündigung | Optionales `checkAt` in Epoch-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen dieses Zeitpunkts kann keinen Hold auslösen. |
| `holding` | Ein Modal mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während des Holds verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht-blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein beweist kein Update. |

`useUpdateMonitor` startet und gibt den Observer zusammen mit seiner Komponente frei.
Die Standardintervalle betragen normalerweise 60 Sekunden und im blockierten Zustand 5 Sekunden.
Lesevorgänge laufen nach 5 Sekunden ab (Timeout). Versteckte oder Offline-Tabs stoppen das Polling und
prüfen bei Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann einen Hold nicht aufheben. Lassen Sie das
Formular hinter dem Modal eingehängt. Escape-Taste und Klicks auf den Hintergrund können es nicht schließen.
Der Monitor lädt den Tab niemals neu und wiederholt keine Benutzeroperation.
Um den Monitor in einem frühen Bootstrap-Modul oder in Server-neutralem Code zu initialisieren,
ohne React oder MUI einzubinden, importieren Sie `createUpdateMonitor` (sowie die Typen
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
aus `@omnitron-dev/prism/update-monitor` — es exportiert exakt dieselbe Factory
wie `@omnitron-dev/prism/components/alert`, während `useUpdateMonitor` und
`UpdateNotice` im UI-Einstiegspunkt verbleiben.
Siehe, wie [Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` exportiert außerdem `<NotificationCenter>`, einen
per Tastatur bedienbaren Benachrichtigungsdialog, der von Console und kollaborativen
Research-Workspaces verwendet wird. Das Öffnen des Dialogs markiert Einträge niemals automatisch als gelesen;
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

Transiente globale Benachrichtigungen. `<PrismProvider>` bindet einen
Snackbar-Host **nicht** automatisch ein — umschließen Sie Ihre App vor dem Aufruf
von `useSnackbar()` mit `<SnackbarProvider>` (aus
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
und `sx` auf `<SnackbarProvider>` (`maxSnackbars` ist aus Kompatibilitätsgründen
im Props-Typ deklariert, wird zur Runtime aber ignoriert: Es wird maximal eine Snackbar
gleichzeitig gerendert, und jedes `show()` ersetzt die aktuelle).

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

`onConfirm` kann asynchron sein — übergeben Sie `loading`, um einen Spinner anzuzeigen,
während das Promise aufgelöst wird. Intern schützt `<ConfirmDialog>` sowohl `onConfirm` als auch
`onClose` mit einem synchronen `acting`-Ref, sodass schnelle Doppelklicks oder wiedereintretende
Callbacks ignoriert werden, bevor React den deaktivierten Zustand übernimmt, unterdrückt gehaltene
`Enter`-Wiederholungen (`event.repeat`) auf `DialogActions` und verschiebt den Fokus in
`useLayoutEffect` auf `[role="dialog"]`, wann immer `open && loading` eine fokussierte
Aktionsschaltfläche deaktiviert — oder wenn `disabled` die Bestätigung entzieht, während **Bestätigen**
den Fokus hat (wobei **Abbrechen** fokussiert bleibt, falls **Abbrechen** den Fokus hatte) —, sodass
der Fokus niemals auf `document.body` abfällt (und `Escape` selbst bei sofortiger Ablehnung oder
Berechtigungsänderungen während der Prüfung im Dialog gefangen bleibt). Eine `<DeleteDialog>`-Voreinstellung
wird ebenfalls exportiert. Übergeben Sie `mobileSheet` (Standard `false`) an `<ConfirmDialog>` oder
`<DeleteDialog>` — oder wenden Sie den exportierten Helper `mobileDialogSheetSx` aus
`@omnitron-dev/prism/components/confirm-dialog` auf ein benutzerdefiniertes MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` an —, um unterhalb von `sm` ein Bottom-Sheet
zu rendern (bis zu `90dvh`, mit Unterstützung für Safe-Area und `env(keyboard-inset-height)`,
scrollbarem Inhalt und umbrechenden Aktionen), während Desktop, `fullScreen`
und `scroll="body"` unverändert bleiben.

Für lange operative Prüfungen, bei denen Titel und Entscheidungsschaltflächen beim Scrollen
der Nachweise sichtbar bleiben müssen, exportiert `@omnitron-dev/prism/components/confirm-dialog`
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

Lassen Sie `onClose` weg, solange eine Prüfung nicht sicher verworfen werden kann; nach dem Schließen
kehrt der Fokus über `useOverlayFocusReturn` zum Auslöser zurück.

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

Standard-MUI-Tooltip mit Integration des Prism-Themes. Umschließen Sie ein
einzelnes Kindelement (kein Fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="de" />

Ladebalken über den gesamten Viewport — typischer Einsatz ist das Suspense-Fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Übergeben Sie `portal`, um über ein Portal zu rendern, oder überschreiben Sie den
Fortschrittsindikator über `slots.progress` / `slotProps.progress`.
`SplashScreen` (Vollbild mit Branding) und `Spinner` (inline) werden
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

Freundliche Empty-State-Karte. Verwenden Sie sie bei jeder Liste, die leer sein kann.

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
eingebauten benannten Illustrationen). `icon` wird in einem runden, farbigen
Wrapper gerendert; `illustration` wird unverändert gerendert.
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
Event-Handlern ab — diese laufen über globale Window-Error-Handler.
Lassen Sie `fallback` weg, um den eingebauten Fehlerbildschirm (mit Stack-Details
im Dev-Modus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und halten Sie persistente Editoren
außerhalb davon. Wenn ein neuer `resetKeys`-Wert den Fehler verursacht, zeigt die Boundary
das Fallback einmalig an. Eine anschließende Änderung der Keys setzt ein bereits sichtbares
Fallback zurück. Dies verhindert, dass die fehlgeschlagene Route während desselben Updates
erneut versucht wird.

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

Lineare und zirkuläre Varianten; determinierte und indeterminierte
Modi. (Es gibt keinen einzelnen `<Progress>`-Export — wählen Sie die
spezifische Komponente.)

`CountdownRing` zählt bis zu einer **Deadline** (`Date` oder ISO-String)
herunter, nicht über eine Dauer: Er übersteht ein erneutes Einhängen (Remount)
und einen in den Hintergrund verschobenen Tab — beides Situationen, bei denen ein
Dauer-Timer falsch liegt. `totalMs` ist nur der Nenner für den gefüllten Anteil — lassen Sie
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

`StatCard` akzeptiert `label` und `value` (beide erforderlich) sowie
`change` (einen Prozentwert, der mit Richtungsindikator dargestellt wird), `icon`,
`color`, `subtitle` und `loading`. Die Komponente erweitert
`Omit<CardProps, 'children'>`, sodass `title` zwar eine gültige Prop ist —
geerbt von `Card` —, jedoch den *Karten-Header* und nicht die
Kennzahl darstellt. Eine Kachel mit `title` und `total` rendert einen Header mit einer
leeren Kennzahl darunter, weshalb das falsche Prop-Paar auf den ersten Blick nicht
fehlerhaft aussieht. In schmalen Containern verwendet `StatCard` eine
Inline-Container-Query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
wenn `icon` angegeben ist): Die Textspalte bricht sauber um (`minWidth: 0`,
`overflowWrap: 'anywhere'`), Lade-Skeletons werden auf `maxWidth: '100%'` begrenzt und
der dekorative `icon`-Wrapper (`aria-hidden="true"`) wird unterhalb von
`10rem` automatisch ausgeblendet.

| Prop | Typ | Standard | Hinweise |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel im Karten-Header |
| `subheader` | `ReactNode` | — | Untertitel im Karten-Header |
| `headerAction` | `ReactNode` | — | Slot oben rechts im Header |
| `actions` | `ReactNode` | — | Aktionsleiste im Footer |
| `disablePadding` | `boolean` | `false` | Innenabstand des Inhalts entfernen |

Card erweitert `Card` von MUI, sodass MUI-Props (`onClick`, `elevation`,
`sx`, …) durchgereicht werden. `CardSection` und `StatCard` werden ebenfalls
exportiert. Karten werden typischerweise in einem `<Grid>` angeordnet — `<Card>`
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
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | Bild-URL; Fallback auf Initialen |
| `name` | `string` | — | Verwendet für Initialen + Alternativtext |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikator-Punkt |
| `badge` | `ReactNode` | — | Ecken-Badge (z. B. Zähler) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Der Fallback ist **deterministisch** — derselbe Name erzeugt immer
dieselbe Farbe und dieselben Initialen, sodass Benutzer auch ohne Fotos
visuell unterscheidbar sind.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="de" />

`<Badge>` kapselt MUI Badge (verwenden Sie `badgeContent` / `variant="dot"`).
Für ein Zähler-Overlay ist der `<CountBadge>`-Helfer (mit `count` /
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

Die Low-Level-Tabelle. Für die meisten Anwendungstabellen empfiehlt sich
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oder
`<AdminDataTable>` (re-exportiert aus `components/admin-filters`),
die Filterung, Sortierung, Paginierung und Zeilenaktionen hinzufügen.

`<Table>` ist konfigurationsgesteuert — übergeben Sie `columns` + `data` (es handelt sich nicht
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

Ab Prism 0.4.13 setzen Sie `rowHeader: true` in der Spalte, die den jeweiligen Datensatz identifiziert. Deren Zellen werden zu nativen Zeilen-Headern, sodass ein Screenreader den Datensatz identifizieren kann, während ein Messwert in einer anderen Spalte vorgelesen wird.
Die Komponente unterstützt außerdem die Props `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — rendert ein beschriftetes
`<tbody>` pro Gruppe auf der aktuellen Seite mit nicht auswählbaren `data-group-header`-Zeilen,
die bei der Pfeiltasten-Navigation von `TableViewport` übersprungen und bei der
Seitenanzahl-Berechnung ausgeschlossen werden, während die ursprünglichen Seitenindizes in Zeilen-Callbacks erhalten bleiben)
sowie `loading` (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden ein
begrenztes, per Tastatur fokussierbares `TableViewport` mit einem lokalisierbaren `scrollLabel`.
Die Paginierung bleibt außerhalb des Scrollbereichs und passt sich der Containerbreite an
(blendet die Auswahl für Zeilen pro Seite aus, wenn `onRowsPerPageChange` weggelassen wird,
dedupliziert die aktive Seitengröße und setzt den Roving-Focus des Paginierungsmenüs
beim erneuten Öffnen zurück);
`maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen (`sticky`) verwenden eine opake Theme-Oberfläche.
Zeilen mit `onRowClick` akzeptieren nicht-wiederholtes `Enter` und `Space`, wenn die Zeile
selbst fokussiert ist (wobei gedrückt gehaltene Tasten mit `event.repeat` ignoriert werden); Tastaturereignisse von
verschachtelten interaktiven Steuerelementen (einschließlich `[role="combobox"]` und `[role="option"]`)
behalten ihr ursprüngliches Verhalten bei.

Verwenden Sie `TableColumn.minWidth` oder das `sx` der Tabelle für gut lesbare Spalten.
`AdminDataTable` akzeptiert `minWidth` für die Tabelle und `ColumnDef.minWidth` für
einzelne Spalten. Für eine zusammengesetzte MUI-Tabelle können Sie denselben Viewport direkt wiederverwenden:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Belassen Sie die Paginierung außerhalb von `TableViewport`. Es stellt lediglich den Scrollbereich bereit, nicht aber Zeilendaten,
Sortierung oder eine zweite Paginierungsimplementierung.

Für numerische Vergleiche über einen gemeinsamen Wertebereich, bei denen sowohl Screenreader-Nutzer als auch sehende
Leser exakte Werte neben visuellen Markierungen benötigen, exportiert `@omnitron-dev/prism/components/table`
(ebenfalls re-exportiert aus `@omnitron-dev/prism/components` und dem Root-Einstiegspunkt)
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

`ComparisonScale` rendert ein natives `<table>` mit Zeilen-Headern, einer dekorativen
SVG-Dot-Plot-Spur (`aria-hidden="true"`) und `<bdi>`-Werten. Jede Zeile verwendet
eine von vier unterscheidbaren Markierungsformen (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` wird am Anfang des Bereichs gerendert, `null` rendert `missingLabel` (Standard
`'—'`) ohne Markierung, und ungültige Grenzen, doppelte IDs, nicht unterstützte Formen oder
Werte außerhalb des Bereichs lösen einen `RangeError` aus.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ebenfalls
re-exportiert aus `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` und `@omnitron-dev/prism`) stellt eine
serverseitig paginierte, sortierbare und auswählbare Verwaltungstabelle auf Basis von
`TableViewport` bereit, mit expliziter Trennung der Lesezustände, sodass veraltete Zeilen und vorzeitige
Gesamtwerte niemals über Abfrage- oder Autorisierungsänderungen hinweg durchsickern.

| Zustand | Props | Gerendertes Verhalten |
| --- | --- | --- |
| Erster Lesevorgang oder Scope-Wechsel | `loading={true}` (hat Vorrang vor `refreshing`) | Setzt `aria-busy="true"` auf der Tabelle, rendert ein `role="status"`-Label (`loadingLabel`, Standard `'Loading data…'`) außerhalb der beschäftigten Tabelle, zeigt `aria-hidden`-Skeleton-Zeilen und blendet vorherige Zeilen, `loadError`, `renderExpanded`, `bulkActions` und `TablePagination` aus (unterdrückt vorzeitige `0–0 of 0`-Gesamtwerte). |
| Aktualisierung derselben autorisierten Seite | `refreshing={true}` mit bestätigten `data` (`loading={false}`) | Setzt `aria-busy="true"`, kündigt `refreshingLabel` (Standard `'Refreshing data…'`, bricht auf schmalen Viewports sauber um) außerhalb der Tabelle an, hält aktuelle Zeilen und Bereich schreibgeschützt sichtbar, deaktiviert Sortierung, Auswahl, Tastaturnavigation von `TableViewport` sowie Paginierung (schließt ein eventuell geöffnetes, per Portal gerendertes Zeilen-pro-Seite-Menü sofort über `<TablePagination key={busy ? 'pending' : 'ready'}>`), blendet `bulkActions` und partielle `loadError` aus, setzt `inert` auf `<tbody>`, rendert erweiterte Detailzeilen als flache Geschwisterelemente `<TableRow key="detail:...">` (sodass beim Erweitern, Einklappen oder Sortieren von Zeilen fokussierte Steuerelemente und ungespeicherte Änderungen erhalten bleiben, ohne die Primärzeile neu zu mounten), parkt den Tastaturfokus von einer mit Key versehenen Zeile, einer erweiterten Detailzeile mit Key (`rowKey` oder `row.id != null` / `data-keyed`, wobei interaktive Zeilen auf `tabIndex={-1}` bleiben), einem deaktivierten Header-Steuerelement (`<StyledTableHead>`) oder einer verschwindenden Massenaktion auf `TableViewport` (`[role="region"]`) — überlässt die Fokuswiederherstellung jedoch per Portal geöffneten Dialogen aus Massenaktionen — und stellt den Fokus nach einer sauberen Aktualisierung exakt auf diesen DOM-Knoten wieder her (bricht die Wiederherstellung bei Paginierungs-/Sortieränderungen, Benutzerinteraktion oder einer fehlenden Zeile ab) und blockiert Zeiger-, Klick-, Änderungs-, Submit- und Tastaturaktivierungen aus **React-Portalen** innerhalb von Zellen oder erweiterten Zeilen (wobei `Tab` und `Escape` für Fokusbewegung und Schließen aktiv bleiben). |
| Aktualisierung ohne verwertbare Zeilen | `refreshing={true}` mit `data={[]}` | Rendert ausschließlich den `refreshingLabel`-Status und `aria-hidden`-Skeletons; blendet `emptyMessage`, `loadError`, Paginierung und `Previous page` aus. |
| Bestätigte leere Abfrage | `data={[]}`, `total={0}`, `!loading && !refreshing`, kein `loadError` | Rendert `<EmptyIcon />` und `emptyMessage` (`role="status"`), ohne Paginierungsbereich und mit nicht-interaktiven einfachen Sortier-Headern. |
| Leere spätere Seite | `data={[]}`, `total > 0`, `!loading && !refreshing`, kein `loadError` | Kündigt `paginationLabels.emptyPage` (Standard `'No rows on this page'`) an und rendert eine fokussierbare Schaltfläche `Previous page` (`paginationLabels.previousPage`), wenn `page > 0`, ohne irreführende Bereichsangabe. |
| Lesevorgang fehlgeschlagen | Nicht-leerer `loadError`, `!loading && !refreshing` | Bei `data={[]}`: zeigt `loadErrorLabels.empty` (`'Could not load this data'`) + Fehlerdetail an, unterdrückt `emptyMessage` und Paginierung und lässt `Previous page` aktiviert, wenn `page > 0`. Bei `data.length > 0`: rendert ein Warnbanner (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) oberhalb der bestehenden Zeilen. |

`AdminDataTable` hält keinen internen Cache vorheriger Seiten vor. Übergeben Sie `viewportRef`
(`Ref<HTMLDivElement>`), um den persistenten Scrollbereich von `TableViewport`
(ohne Paginierung) über Lade-, Aktualisierungs-, Leer- und Fehlerzustände hinweg zu referenzieren —
beispielsweise als Overlay-`fallbackFocusRef`, wenn eine öffnende Zeile die
Tabelle verlässt, während ein Detail-Drawer geöffnet ist. Innerhalb eines horizontal scrollbaren
`TableViewport` werden `:focus-visible`-Steuerelemente (`button`, `a[href]`,
`[role="button"]`), deren Box oder Fokusring an einer der horizontalen Kanten abgeschnitten ist,
horizontal in den sichtbaren Bereich gescrollt (`behavior: 'instant'`, sowohl in LTR als auch in RTL),
ohne die Seite zu scrollen oder den Fokus erneut zu verschieben (dies wird während der programmatischen
Fokuswiederherstellung nach einer Aktualisierung übersprungen). Die Toolbar für Massenaktionen nutzt Flex-Umbruch mit
`marginInlineEnd: 'auto'` für den Auswahlzähler und `scrollMarginBlock: '6px'`
für die Steuerelemente der Massenaktionsleiste und Paginierung, sodass Massenaktionen in
LTR und RTL bei `320px` und 200 % Textgröße sauber umbrechen, ohne Fokusringe abzuschneiden; das
Aufheben der Auswahl, das Löschen aller Zeilen oder eine Aktualisierung gibt den Fokus von einer entfernten
Massenaktions-Schaltfläche an `TableViewport` zurück, sofern der Fokus nicht woandershin gewandert ist. Das
Paginierungs-Steuerelement blendet die Seitengrößen-Auswahl aus, wenn `onPageSizeChange` weggelassen wird,
dedupliziert die aktive `pageSize`, setzt den Menüfokus beim erneuten Öffnen zurück, schließt geöffnete
Seitengrößen-Menüs, falls ein Lesevorgang sie unterbricht, parkt einen per Tastatur ausgelösten Paginierungsfokus
auf `TableViewport`, während `busy`/`loading` aktiv ist, und stellt den Fokus auf die
passende Paginierungs-Schaltfläche wieder her, sobald die angeforderte Seite eintrifft (oder auf die Schaltfläche
**Previous page** der leeren Seite, wenn eine spätere Seite leer wird). Aktivieren Sie
`refreshing` **nur** dann, wenn der authentifizierte Benutzer, die Berechtigungen, der Workspace,
die Filter, die Sortierung und die Seite unverändert sind. Sobald sich einer dieser Werte ändert, leeren Sie
vorherige `data`, `total`, `selectedKeys`, geöffnete Zeilenmenüs und `loadError`, setzen Sie
`loading={true}` und verwerfen Sie verspätete Antworten aus überholten Anfragen.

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

ApexCharts-Wrapper mit Theme-konformen Standardwerten.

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

`useChart` führt Ihre Überschreibungen mit den Standardwerten des Prism-Themes
(Farben, Gitternetzlinien, Tooltips, Schriftarten) zusammen. Gehen Sie immer
über diesen Hook, anstatt rohe ApexCharts-Optionen zu übergeben – so bleibt
das Theming konsistent.

Der eigenständige Einstiegspunkt `components/chart` hält Diagramme aus dem
Haupt-Komponenten-Barrel einer Anwendung heraus. Die Diagrammbibliothek wird
verzögert (lazy) geladen. Numerische Höhenangaben reservieren den Platz des
Diagramms bereits während des Ladens; der Wrapper kann sich innerhalb von
Flex-/Grid-Arbeitsbereichen verkleinern. Tooltips und Legenden übernehmen das
aktive Theme, einschließlich benutzerdefinierter CSS-Variablen-Präfixe.
`prefers-reduced-motion` deaktiviert Animationen selbst dann, wenn ein Aufrufer
sie aktiviert.

Verwenden Sie für operative Zeitreihen gerade Linien, explizite Einheiten
sowie lokale oder UTC-Zeitbeschriftungen. `ChartSeries` akzeptiert
`Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` sowie
`Array<{ x: string | number; y: [number, number] | null }>` (für `rangeBar`- und
`rangeArea`-Intervalle, während `number[]` auf oberster Ebene für
Kreis-/Ringdiagramme numerisch bleibt). Verwenden Sie `null` (`y: null`) für
fehlende Messwerte; ersetzen Sie diese nicht durch Null und verbinden Sie keine
langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`,
`aria-label`) sowie eine tabellarische Alternative bereit, wenn exakte Werte
wichtig sind. Auswahlsteuerelemente sollten gewöhnliche, per Tastatur bedienbare
Schaltflächen außerhalb der Grafik sein. `ChartLegends` bricht lange
Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Es gibt keinen Typ `column` – verwenden Sie `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="de" />

Folien werden als **children** übergeben (nicht über ein `slides`-Array-Prop):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Typ | Standard |
| ---- | --- | -------- |
| `children` | `ReactNode` (Folien) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="de" />

Steuern Sie den Öffnungs- und Index-Zustand mit `useLightbox` und übergeben Sie
anschließend `getLightboxProps()` per Spread an `<Lightbox>` (das ein
`slides`-Array entgegennimmt). Es gibt kein `controller`-Prop:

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

Tastaturnavigation (Pfeiltasten, Esc), Zoom-Steuerung, Vorschaubilder,
Zähler sowie optionale Download-/Teilen-Schaltflächen.

### Punkt-Auswahl auf der Karte {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="de" />

Wählen Sie einen Punkt auf der lokalen GeoJSON-Ebene aus, verschieben Sie die Karte oder heben Sie die Auswahl auf. Das Beispiel läuft mit dem gebündelten Map-Worker und eigenen Daten.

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

Bietet zusätzlich: Seitenverhältnis-Container über `ratio` (kein Layout-Shift),
Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, wird auch gerendert,
wenn `fallback` angezeigt wird oder `src`/`srcSet` leer sind),
standardmäßiges Lazy-Loading (deaktivierbar über `disableLazy`) sowie einen
optionalen Lade-`placeholder`. (`ratio` ist der Prop-Name – nicht
`aspectRatio`.) Aktualisierungen der Quelle (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) erhöhen eine interne Render-Generation, die das zugrunde
liegende `<img>` synchron neu mountet und veraltete `onLoad`/`onError`-Callbacks
abgelöster Anfragen ignoriert, wodurch ein Aufblitzen alter Pixel bei schnellen
`A → B → A`-Wechseln vermieden wird.

Für interaktive Oberflächen zum Hochladen oder Ändern von Avataren oder Bannern
importieren Sie `<ImageAction>` (neben `Image` und `ImageWithDefault`) aus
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

`ImageAction` umschließt `<Image>` in einer einzelnen barrierefreien `ButtonBase`
mit einem zentrierten `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`,
`fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); platzieren Sie
eine etwaige Entfernen-Aktion als Geschwister-Button, anstatt interaktive
Elemente darin zu verschachteln.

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

Jedes Tag hat die Form `{ id, name, slug, postCount, … }`; die Cloud skaliert
die Tags proportional zu `postCount`. `variant="list"` rendert stattdessen eine
sortierte Liste. `onTagClick` erhält das vollständige Tag-Objekt.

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
| `activeLast` | `boolean` | `false` | Letztes Element anklickbar lassen |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von react-router), um
Breadcrumb-Links clientseitig zu halten. Versehen Sie übergeordnete Elemente mit
echten Zielen und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle
Seite wird mit `aria-current="page"` angekündigt. Zurück-, Breadcrumb- und
eingeklappte Überlauf-Links erzwingen eine interaktive Zielgröße von mindestens
`24 × 24` px. Diese Website enthält die Prism-Korrektur, die beide Ebenen im
aktiven Theme bereits vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Wird mit `<IconButton>` oder einem beliebigen Trigger kombiniert:

`<Menu>` ist konfigurationsgesteuert – übergeben Sie `items` (ein `MenuItemDef[]`)
und steuern Sie den Öffnungs- und Ankerzustand mit dem Hook `useMenu`. Es gibt
keine Kindkomponenten `<MenuItem>` / `<MenuDivider>`:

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

Element-Struktur: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Für Rechtsklick-Menüs wird außerdem eine `<ContextMenu>`-Variante exportiert.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="de" />

Mehrspaltiges Dropdown für Websites mit tiefer Navigation. Es ist
konfigurationsgesteuert – übergeben Sie ein `data`-Array (es gibt keine
Kindkomponente `<MegaMenuColumn>`). Verwenden Sie `MegaMenu` (automatisch) oder
die expliziten Varianten `MegaMenuHorizontal` / `MegaMenuVertical` /
`MegaMenuMobile`:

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

Kompakte Karten für Navigations-Hubs. `<NavCard>` navigiert über `to` +
`linkComponent` (nicht `href`); `icon` ist ein `ReactNode`. `<NavCardGrid>`
bricht basierend auf `minTileWidth` automatisch um (ohne feste `columns`-Anzahl):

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

Builder für die Seitenleisten-Navigation. `<DashboardLayout>` nutzt ihn intern;
Sie können ihn auch eigenständig verwenden:

Gesteuert über ein `data`-Prop – ein Array von Abschnitten mit jeweils einem
optionalen `subheader` und einem `items`-Array (der aktive Zustand wird
automatisch vom Router abgeleitet):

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

Übergeben Sie React-Icon-Elemente direkt oder übergeben Sie String-Icon-Schlüssel
zusammen mit einer Zuordnung
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (ohne
`render.navIcon` werden String-Schlüssel als reiner Text gerendert).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` sind die
expliziten Layout-Varianten.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="de" />

Ladebalken am oberen Seitenrand – wird bei Routenwechseln angezeigt. Übergeben
Sie den aktuellen `pathname` (und optional `search`) aus dem Router; der Balken
schließt ab, sobald sich diese Werte ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard: 100 ms) verhindert ein Aufblitzen bei schnellen Übergängen.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="de" />

`<Stepper>` ist konfigurationsgesteuert – übergeben Sie ein `steps`-Array (es
gibt keine separate `<Step>`-Komponente):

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

Standardmäßig horizontal; übergeben Sie `orientation="vertical"` für einen
seitlichen Stepper. `StepperActions` + `useStepper` decken die Verdrahtung von
Weiter/Zurück/Zurücksetzen ab.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein
`tabs`-Array mit `{ value, label, content }` oder kombinieren Sie
`<TabPanel>`-Kindelemente – `<Tabs>` baut die Tab-Leiste aus `value` / `label`
jedes Panels auf und rendert das aktive Panel. `onChange` erhält den neuen Wert
direkt.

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

Der Hook `useTabs` verwaltet den Zustand des aktiven Werts für Sie, wenn Sie ihn
außerhalb der Komponente benötigen. Die `MuiTab`-Theme-Überschreibungen von
Prism wenden einen nach innen versetzten Tastatur-Fokusrahmen (`outlineOffset: -4`)
auf `:focus-visible` / `.Mui-focusVisible` an, sodass Fokusringe innerhalb
scrollbarer Tab-Leisten (`.MuiTabs-scroller`) an beiden Rändern unbeschnitten
bleiben, ohne die Trefferflächen zu verändern.

Unkontrollierte Tabs wählen ein aktiviertes Element aus. Wenn jedes Element
deaktiviert ist, gibt es kein aktives Panel. Kontrollierte Tabs, deren `value`
fehlt oder deaktiviert ist, lassen ebenfalls alle Inline-Panels inaktiv. Für eine
schreibgeschützte Vorschau oder eine Ansicht, die auf die Hydration wartet,
halten Sie die Auswahl im kontrollierten `value`- und `onChange`-Zustand,
während Sie den initialen Inhalt außerhalb der deaktivierten Tab-Leiste (oder
über eine externe `panelId`) rendern; beim Aktivieren der Tabs wird diese
Auswahl dann aktiv. Übergeben Sie `panelId` an einem `TabItem`, um einen Tab
mit einem externen Panel zu verknüpfen, wenn `content` weggelassen wird, und
setzen Sie `compactBelow` (`Breakpoint | number`), um den Flex-Slot der
Tab-Leiste (ohne `action`) per `ResizeObserver` zu messen und unterhalb des
Schwellenwerts auf ein `NativeSelect` umzuschalten – dabei wird der Fokus beim
Moduswechsel sauber übertragen, die Auswahl ohne Auslösen von `onChange`
beibehalten und die Panel-Rolle auf `role="region"` umgestellt (schließbare
Tabs bleiben bei allen Breiten als Tabs erhalten).

Für einzeln schließbare Tabs setzen Sie `closable: true` bei jedem Element und
stellen `onClose(value)` bereit. Das Schließen-Symbol ist Teil des jeweiligen
Tabs, und **Entf** fordert das Schließen an, wenn der Tab den Fokus hat. Ein
Klick auf Schließen wählt keinen inaktiven Tab aus. `closeDisabled` sperrt das
Schließen, lässt die Auswahl jedoch weiterhin zu; `closeLabel` stellt einen
lokalisierten barrierefreien Namen bereit. Dieselben Optionen funktionieren auch
bei `<TabPanel>`-Kindelementen. Das Schließen ist eine Anfrage: Der Aufrufer
ist für Bestätigung und Entfernen sowie im kontrollierten Modus auch für die
Auswahl zuständig. Nach dem Entfernen wandert der Fokus zum nächsten verfügbaren
Tab – bzw. zum vorherigen Tab, wenn der letzte geschlossen wurde –, jedoch nur,
wenn der Fokus auf dem schließenden Tab oder auf `document.body` geblieben ist.
Das Verschieben des Fokus an eine andere Stelle (oder das Abbrechen eines
verzögerten Schließens) bricht die ausstehende Fokus-Wiederherstellung ab, sodass
ein späteres Entfernen niemals den Fokus stiehlt. Wenn alle Tabs entfernt wurden,
sollte der Aufrufer das Steuerelement zum Erstellen neuer Tabs oder eine andere
logische Folgeaktion fokussieren. Standard-Tabs bleiben nicht schließbar.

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

Umschließen Sie den Inhalt mit `<ScrollSpyProvider>`, markieren Sie jeden
verfolgten Bereich mit `<ScrollSpySection id="…">` und lesen Sie den aktuell
sichtbaren Abschnitt über den Hook `useScrollSpy()` (`activeId`) aus, um Ihre
eigene Navigation zu steuern. Es gibt kein All-in-One-Navigations-Widget
`<ScrollSpy items={…}>`:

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

Verfolgt über `activeId`, welcher Abschnitt sich im sichtbaren Bereich befindet.
Wird auf Dokumentationsseiten verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel wieder nach oben – übergeben Sie
den aktuellen `pathname` aus dem Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt die Scroll-Position bei der Navigation zurück – es handelt sich nicht
um einen schwebenden „Nach oben“-Button. Dafür steht der Hook `useBackToTop`
zur Verfügung.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem präzisen Zeigegerät
ist der Scrollbar-Daumen im Ruhezustand transparent und erscheint beim Hover über
den Container oder bei Tastaturfokus innerhalb des Containers. Die Sichtbarkeit
verändert die Größe des Scrollports nicht. Toucheingaben und der
Forced-Colors-Modus halten die nativen Steuerelemente erkennbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen
dauerhaft sichtbaren Scrollbar-Daumen. `hideScrollbar` blendet die Leiste
weiterhin explizit aus, während das Scrollen erhalten bleibt. Die gemeinsame
CSS-Baseline verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** von in react-hook-form integrierten Eingabekomponenten –
Sie verwenden `<Field.Text>`, `<Field.Select>`, `<Field.Number>` usw.,
nicht ein einzelnes polymorphes `<Field>`-Element. Jedes Feld liest anhand von
`name` aus dem umgebenden `FormProvider` von react-hook-form:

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

Verfügbare Komponenten sind unter anderem `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` und weitere.

Jedes Textfeld erweitert die `TextField`-Props von MUI um:

| Prop | Typ | Hinweise |
| ---- | --- | -------- |
| `name` | `string` | Verweist auf das Feld in react-hook-form (erforderlich) |
| `rules` | `RegisterOptions` | Feldspezifische Validierungsregeln für react-hook-form |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Von MUI `TextField` geerbt |

Wenn Sie das Formular mit [`<SchemaProvider>`](./forms.md) umschließen, fließen
Meldungen aus dem Zod-Schema automatisch in die Felder ein (i18n-fähig); `rules`
überschreibt die Regeln pro Feld.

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

Der isolierte Einstiegspunkt ist `@omnitron-dev/prism/components/label`. Die Varianten sind
`soft` (Standard), `filled`, `outlined` und `inverted`. Farbige `soft`-Labels
messen den Kontrast gegen ihre halbtransparente Füllung über der Paper-Oberfläche
des Themes statt gegen die Paper-Farbe allein. Sie wählen einen Farbton mit mindestens
4,5:1 Kontrast für kleinen Text und nutzen bei Bedarf die erweiterte Tonskala von Prism.
Dies deckt auch Voreinstellungen mit invertierten Tonrollen im Dark Mode ab. Invertierte
Labels verwenden ihre weiße Oberfläche für den Vergleich.

Farben bleiben an die CSS-Variablen und das benutzerdefinierte Präfix des Themes gebunden.
Einfache MUI-Paletten ohne passenden Farbton oder Markenfarben, die erst vom Browser
aufgelöst werden können, fallen auf semantischen Text zurück. `sx` kann die Darstellung
überschreiben; prüfen Sie bei Änderungen an der Oberflächen- oder Textfarbe den
resultierenden Kontrast. Stellen Sie zusätzlich zur Farbe einen ausgeschriebenen Status
bereit und verwenden Sie innerhalb skalierter Visualisierungen gut lesbare Schriftgrößen.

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

Wenn `debounce > 0` gesetzt ist, wird `onChange` genau so viele Millisekunden nach
dem Ende der Eingabe ausgelöst (und erhält den unverarbeiteten String) – dadurch
sparen Sie sich die manuelle Einbindung von `useDebounce` an jeder Aufrufstelle. Eine
Löschen-Schaltfläche ist bereits integriert. `aria-label` benennt das Eingabefeld unabhängig
von seinem Platzhalter; `clearTooltip` benennt die Löschen-Schaltfläche.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der über den Hook `useDateRangePicker`
gesteuert wird – übergeben Sie den Rückgabewert des Hooks per Spread-Operator an die Komponente
(Datumsangaben sind Day.js-Werte):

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
`translations`, um den Dialog zu lokalisieren (einschließlich `loading`, `loadError` und
`retry` für das On-Demand-Bundle `@mui/x-date-pickers`, das beim ersten Öffnen des
Dialogs geladen wird – Escape und Abbrechen bleiben während des Ladens aktiv, Übernehmen wartet,
bis die Felder geladen und validiert sind, und ein Ladefehler zeigt ein Banner mit `role="alert"`
samt Schaltfläche zum erneuten Versuch an). Eine `<DateRangeInput>`-Komponente (das
Inline-Formular mit zwei Feldern, das den Dialog per Eingabetaste oder Leertaste öffnet und
externe Aktualisierungen von `startDate`/`endDate` auch während des Ladens synchronisiert) wird
ebenfalls exportiert.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für Zeitdauer-Eingaben („wie lange“, z. B. TTLs, Timeouts). Der Wert ist eine Dauer
**in Sekunden** (`null` = dauerhaft/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` erhält `number | null` (Sekunden). Benutzerdefinierte Beträge erfordern eine ganze
Zahl im Bereich `1..9999` (`/^\d+$/`); leere, nullwertige, negative, dezimale, wissenschaftliche
oder außerhalb des Bereichs liegende Entwürfe bleiben ungültig, ohne `onChange` auszulösen –
weder das Verlassen des Fokus noch ein Wechsel der Zeiteinheit stellt einen veralteten gültigen
Wert wieder her. Ungültige Entwürfe rendern eine sichtbare Meldung mit `role="alert"`, die über
`aria-describedby` verknüpft ist, setzen die native Constraint-Validität per `setCustomValidity`
(was das Absenden des Formulars per `Enter` blockiert) und benachrichtigen
`onValidityChange?: (valid: boolean) => void` synchron, sodass übergeordnete Formulare und
Dialoge die Bestätigung deaktivieren können, solange der Wert `false` ist. Zurückgespiegelte
Aktualisierungen vom Parent halten den benutzerdefinierten Modus editierbar, selbst wenn die
Sekundenanzahl einer Voreinstellung entspricht, während eine externe Änderung von `value` den
Entwurf ersetzt, ohne nicht darstellbare Werte zu runden (so zeigt beispielsweise `1.5` Stunden
`1.5` an und meldet `onValidityChange(false)`, bis der Wert korrigiert oder durch eine
Voreinstellung ersetzt wird).

Die Einheitenauswahl verwendet das `Select` von Prism mit Fokus-Zurücksetzung (sodass das
Abbrechen mit `Escape` und erneute Öffnen den wandernden Fokus auf die aktive Option zurücksetzt)
mit responsiver `min(...)`-Größenanpassung sowie `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`,
damit lange übersetzte Einheitenbezeichnungen und Validierungsmeldungen mit `role="alert"` bei
`320px` Breite und 200 % Textgröße sauber ohne horizontalen Überlauf umbrechen. Die Preset-Gruppe
trägt `aria-label={labels?.title ?? 'Duration'}`, und ein `rem`-basierter Flex-Umbruch hält
alle Steuerelemente unbeschnitten. Übergeben Sie `labels` (`DurationPickerLabels`), um die
Preset-Beschriftungen (`presets`), Bezeichnungen für benutzerdefinierte Einheiten (`hours`,
`days`, `weeks`, `months`), barrierefreie Feldnamen (`amount`, `unit`) und die Validierungsmeldung
(`invalidAmount`, Standard `'Enter a whole number from 1 to 9999.'`) zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länderauswahl als Dropdown mit Flaggen + Suche. Sie ist
**asset-frei** – die aufrufende Anwendung stellt die `options`-Liste (und
optional einen `getFlagSrc`-Resolver) bereit; Prism bündelt keine
Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert und Änderung verwenden den kleingeschriebenen ISO-3166-1-Alpha-2-Code (übergeben Sie `null`
zum Zurücksetzen sowie optional `worldwideValue` / `worldwideLabel` für eine globale Option).
Innerhalb des Pickers wird jeder Ländername **genau einmal** anhand des Feldwerts und des
sichtbaren Optionstexts vorgelesen (Flaggen- und Globus-Wrapper tragen `aria-hidden="true"` mit
`alt=""`), Optionsbezeichnungen brechen bei `320px` Breite und 200 % Textgröße sauber um
(`overflowWrap: 'anywhere'`), und ISO-Code-Beschriftungen nutzen den Kontrast von `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Das
`toolbar`-Prop akzeptiert ein **Preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oder ein explizites
`{ items: [...] }`-Konfigurationsobjekt – kein bloßes Array:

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

Änderungen werden synchron bei der Editor-Transaktion ausgeliefert; entprellen (debouncen) Sie
aufwendige Persistenzvorgänge oder Vorschauen im Host, nicht den maßgeblichen Entwurf.
Deaktivierte Toolbar-Elemente leiten `disabled` direkt an `ButtonBase` weiter, sodass nicht
verfügbare Befehle bei der Tab-Navigation übersprungen werden und nicht aktiviert werden können;
`useToolbarState` wertet `canUndo` und `canRedo` unabhängig voneinander aus, sodass ein leerer
Undo-Stack niemals Redo deaktiviert.

Für kleinere Bundles auf Routen, die keine Syntaxhervorhebung oder Bearbeitung benötigen:

- Importieren Sie `Editor` aus `@omnitron-dev/prism/components/editor/plain` für dieselben
  Toolbar-Presets und einfache editierbare Codeblöcke (unter Beibehaltung des Sprachattributs
  des Codeblocks), ohne lowlight-Grammatiken oder die Sprachauswahl zu bündeln.
- Importieren Sie `TipTapRenderer` und `registerTipTapNode` aus
  `@omnitron-dev/prism/components/tiptap-renderer` für eine schreibgeschützte Anzeige, ohne
  Editor-Abhängigkeiten einzubinden.

Das Speicherformat ist das JSON-Dokumentformat von TipTap – portabel zwischen
Bearbeitung und Ansicht, für die Volltextsuche indexierbar und sicherer als rohes HTML.
(Der Renderer-Export heißt `TipTapRenderer` – beachten Sie das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte TipTap-Dokumente, Markdown oder HTML
anzuzeigen. Importieren Sie das Stylesheet einmalig im Einstiegspunkt der Anwendung, sofern die
Inhalte hervorgehobenen Code enthalten. Der Renderer wählt das Format anhand des übergebenen Inhalts aus.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` und `routerLinkComponent` (übergeben Sie eine
router-fähige `Link`-Komponente, um interne Links clientseitig zu halten).

Wenn Sie Markdown und bereinigtes HTML ohne Syntax-Highlighting-Grammatiken rendern möchten,
importieren Sie `MarkdownView` (mit `MarkdownProps`) aus
`@omnitron-dev/prism/components/markdown-view` – diese Komponente durchläuft `rehypeRaw` →
`rehypeSanitize` → benutzerdefinierte `rehypePlugins` und unterstützt `embeddedMedia="text"`
sowie optional `math` (lädt KaTeX zusammen mit `@omnitron-dev/prism/components/research/styles.css`
bei Bedarf nach für `$...$`, `$$...$$`, `\(...\)`, `\[...\]` und umzäunte `math`-/`latex`-/`tex`-Blöcke,
schützt dabei Währungsangaben wie `\$5` und kopiert beim Kopieren in die Zwischenablage sauberes TeX),
lässt jedoch `rehype-highlight` weg (`Markdown` in `content-renderer` umschließt `MarkdownView`
mit Syntaxhervorhebung und teilt sich dasselbe `math`-Prop).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="de" />

Befehlspalette im Stil von `Cmd+K`. Sie verwaltet den geöffneten Zustand selbst über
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
shortcut?, onSelect }`. Fuzzy-Suche anhand von Titel + Schlüsselwörtern; Pfeiltasten +
Eingabetaste; Esc schließt die Palette. Übergeben Sie `open` / `onOpenChange` für den
kontrollierten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filter-Toolbar oberhalb von Admin-Tabellen – mit den Filtertypen `search`, `select`,
`multi-select`, `date-range`, `boolean` und `number-range`. Der Zustand ist zentralisiert:
Deklarieren Sie `filters` (ein `FilterConfig[]`), halten Sie ein einzelnes `values`-Objekt
vor und aktualisieren Sie über ein einziges `onChange`:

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
Admin-Tabellenoberflächen (oder importieren Sie `AdminDataTable` einzeln aus
`@omnitron-dev/prism/components/admin-filters/admin-data-table` und `StatusChip`
einzeln aus `@omnitron-dev/prism/components/admin-filters/status-chip`, um die gesamte
Filter-Toolbar und das Icon-Barrel aus einem Route-Chunk herauszuhalten). Übergeben Sie
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) an
`AdminDataTable`, um Kontrollkästchen für die Zeilenauswahl und Auswahlansagen zu lokalisieren.
(Es gibt keinen `<AdminFilters>`-Export und kein integriertes Speichern als Ansicht.)
Steuerelemente brechen innerhalb der verfügbaren Breite um. Ein `search`-Filter wächst, um
freien Platz zu nutzen; Auswahl- und Bereichssteuerelemente schrumpfen, bevor sie überlaufen
können. Verwenden Sie ein entprelltes Suchfeld pro Toolbar – ausstehende entprellte
Bearbeitungen sind an ihren `searchKey` gebunden, sodass ein Wechsel des Suchfelds, externe
Aktualisierungen von `values` oder ein Reset veraltete ausstehende Bearbeitungen sofort
verwerfen; zurückgespiegelte Übermittlungen lassen neuere Tastatureingaben unberührt, und beim
Auslösen werden die neuesten Nicht-Such-Filterwerte zusammengeführt, ohne den Debounce-Timer
bei unzusammenhängenden Filter-Renders neu zu starten.

Datumsbereiche speichern `<key>From` und `<key>To`; Zahlenbereiche speichern `<key>Min` und
`<key>Max`. Das Aktualisieren eines Datumsbereichs gibt beide Enden in einem einzigen `onChange`
aus und behält andere Filterwerte bei. Übergeben Sie `dateRangeTranslations` und
`dateRangePickerTranslations` an `<FilterToolbar>`, um `date-range`-Eingaben und
Kalender-Popovers zu lokalisieren; ein feldspezifischer `placeholder` in einem `date-range`-Eintrag
überschreibt den gemeinsamen Datumsbereichs-Platzhalter. `boolean`-Umschalt-Chips legen
`aria-pressed` offen und brechen über `multilineChipSx` (`minHeight: '2rem'`) sauber um,
während `number-range`-Filter ein semantisches `<fieldset>`/`<legend>` mit einem Auto-Fit-Grid
aus `min`-/`max`-Feldern (`aria-label="<label> min"` / `"<label> max"`) rendern, die bei
`320px` Breite und 200 % Textgröße lesbar bleiben. Ein Teilbereich, einschließlich der numerischen
Null, gilt als aktiv und kann zurückgesetzt werden. Mit `onReset` kann der Host seine eigenen
Standardwerte wiederherstellen.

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

Verwenden Sie `width` für linke/rechte Verankerungen und `height` für obere/untere
(es gibt keine vordefinierte `size`-Prop). Varianten über die `variant`-Prop:
- `temporary` (Standard) — überlagert den Inhalt, schließt bei Klick auf den Backdrop
- `persistent` — schiebt den Inhalt beiseite
- `permanent` — immer sichtbar

Temporäre Drawer setzen `aria-labelledby` automatisch auf die sichtbare `title`-Überschrift,
sofern Sie nicht `PaperProps['aria-label']` oder `PaperProps['aria-labelledby']` übergeben.
Übergeben Sie `closeLabel` (Standard `'Close drawer'`), um den `44×44`-Schließen-Button im
Header zu lokalisieren; `transitionDuration={0}` wird automatisch angewendet, wenn
`prefers-reduced-motion: reduce` aktiv ist. Übergeben Sie `returnFocusRef` und
`fallbackFocusRef` (entweder eine einzelne Ref oder ein geordnetes Ref-Array wie
`[viewportRef, searchRef]`), um die Fokuswiederherstellung beim Schließen an
`useOverlayFocusReturn` zu delegieren, das die Sichtbarkeit gegenüber `visualViewport`,
beschneidenden Scroll-Vorfahren und überlappenden Geschwisterelementen prüft, bevor es das
erste sichtbare Ziel auswählt.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein vertikaler Stack-Wrapper für Inhalte (konsistenter `gap` zwischen Abschnitten,
optionales `fill`). Er rendert **keinen** Titel-/Breadcrumb-Header — kombinieren Sie
darüber `<Breadcrumbs>` + eine Überschrift oder verwenden Sie ein Layout. Für Breadcrumbs
verwenden Sie die eigenständige `<Breadcrumbs>`-Komponente (siehe oben):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Verwenden Sie `DocSidebar` für Seiten und `DocSectionNav` für Überschriften innerhalb der
aktuellen Seite. Geben Sie jeder Seite eine stabile ID und ein `href`, damit sie in einem
anderen Tab geöffnet werden kann. Übergeben Sie die aktuelle Seiten-ID als `activeId`. Für
ein Kapitel, das nur Themen gruppiert, geben Sie `children` an und lassen `href` weg.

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

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initializer für die
aktuelle Seite automatisch. Ein benutzerdefiniertes Inhaltsverzeichnis kann dasselbe
Verhalten nutzen. Platzieren Sie dessen Root **innerhalb** eines scrollbaren `nav` oder
`aside`. Verwenden Sie auf dem Server und dem Client einen stabilen Titel und eine stabile
ID für das erste Element.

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

Lumen sammelt einen Initializer pro Dokument. Es berücksichtigt den Tastaturfokus,
Fragment-Ziele innerhalb der Seitenleiste sowie das manuelle Scrollen der Lesenden. Der
Server-Hook gibt ohne einen sammelnden Renderer oder im deaktivierten Zustand ein leeres
Objekt zurück. Bei deaktivierten Skripten bleibt der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert — übergeben Sie ein `items`-Array (es gibt
keine `<Accordion.Item>`-Kindkomponente). Standardmäßig ist immer nur ein Panel geöffnet;
übergeben Sie `multiple`, um mehrere gleichzeitig geöffnete Panels zu erlauben:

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
Ein `<SimpleAccordion>`-Komfort-Wrapper wird ebenfalls exportiert; er weist
`AccordionSummary` deterministische, auf `useId()` basierende `id`- und
`aria-controls`-Attribute zu und belässt jede äußere Deep-Link-`id` über SSR und
Hydration hinweg unverändert.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das `animate`-Modul exportiert `AnimateBorder` — eine `Box` mit einem animierten
Verlaufsrahmen — sowie `MotionLazy`, einen Provider, der Framer-Motion-Features per Lazy
Loading lädt (es gibt keinen generischen `<Animate type="fade-up">`-Eingangs-Wrapper):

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

Bindet ein SVG inline ein und wendet eine Farbe per CSS-Maske an (verwendet standardmäßig
`currentColor` — übergeben Sie eine beliebige CSS-Farbe, z. B. ein Theme-Token über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Damit können Sie Icons einfärben, ohne Kopien pro Farbe exportieren zu müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

In-App-Einstellungs-Drawer (Theme-Modus, Layout, Farb-Preset).
Umschließen Sie die App mit `<SettingsProvider>`, binden Sie `<SettingsDrawer>` einmalig
ein und öffnen Sie ihn über den `useSettingsDrawer`-Hook — es gibt keine einzelne
`<Settings>`-Komponente mit `open`/`onClose`-Props:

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

Der Zustand wird durch den Prism-Einstellungs-Store (`useSettingsStore` aus
`@omnitron-dev/prism/state`) verwaltet und in `localStorage` persistiert. Übergeben Sie
`labels` an `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`,
`mode`, `colorMode`, `light`, `dark`, `system`), um die Drawer-Überschrift (verknüpft mit
`aria-labelledby` des Papers), die Panel-Steuerelemente und die Namen der Theme-Modi zu
lokalisieren.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed von Änderungen (es gibt keine einzelne `<Changelog>`-Komponente —
setzen Sie eine `<ChangelogTimeline>` aus `<ChangelogEntry>`-Kindelementen zusammen):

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

- **Fokusverwaltung** — `useFocusTrap` in Modalen/Drawern,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) beim Schließen.
- **Tastaturnavigation** — vollständig unterstützt für Menüs, Tabs,
  Stepper, Befehlspalette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Texte** — der Style-Helper `srOnly`, `SkipLink` und
  `announceToScreenReader` (`@omnitron-dev/prism/core`) für reine Icon-Buttons
  und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen berücksichtigen `prefers-reduced-motion`.

Buttons / Eingabefelder / Selects erben die Barrierefreiheitsgrundlage von MUI v9, die
standardmäßig WCAG 2.1 AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über die Standard-`ref`-Prop
bereit. React 19 reicht `ref` direkt über Props durch — es gibt **keinen
`forwardRef`-Wrapper**, durch den man hindurchgreifen müsste, und auch aufrufende Stellen
benötigen kein `React.forwardRef`.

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

Komponenten, die ein imperatives Handle bereitstellen, hängen den Handle-Typ über ein Feld
`ref?: Ref<HandleType>` an ihr Props-Interface an — identische Ergonomie am Aufrufort, ohne
`useImperativeHandle`-Zeremonie auf Konsumentenseite.

## MUI v9 Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …) re-exportiert
Prism die `slotProps`-API von MUI v9. Die älteren Formen `InputProps={…}` /
`InputLabelProps={…}` / `MenuProps={…}` funktionieren aus Gründen der Abwärtskompatibilität
weiterhin, geben im Entwicklungsmodus von MUI v9 jedoch eine Veraltungswarnung aus —
migrieren Sie schrittweise auf `slotProps={{ input: { … } }}` usw., sobald Sie die
jeweilige Stelle anpassen.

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

Dieselbe Migration gilt für Tabs (`TabIndicatorProps` → `slotProps.indicator`),
Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) und Autocomplete
(`componentsProps` → `slotProps`).

## Komponenten-Importe {#per-component-subpaths}

Verwenden Sie den Komponenten-Barrel für die unten aufgeführten Steuerelemente. Der
[Paketindex](../../reference/api-index.mdx) listet dedizierte Einstiegspunkte für größere
Features auf, etwa für die Karte und den Research-Editor.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Weitere Exporte {#also-exported}

Diese werden aus `@omnitron-dev/prism/components` exportiert und hatten hier noch keinen
eigenen Eintrag. Sie sind mit ihren tatsächlichen Signaturen statt erfundener Beispiele
aufgeführt — wichtig ist vor allem, dass sie existieren.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Windowed-Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile expandieren kann, ohne das Scrollen zu stören. Halten Sie `getKey` stabil und übergeben Sie beim Umsortieren ein neues `items`-Array, damit zwischengespeicherte Zeilenmessungen Scrollvorgänge und unabhängige Parent-Renders überstehen. Setzen Sie `maxHeight`, wenn das Elternelement keine Höhenbegrenzung hat, z. B. in einem Dialog (wendet `contain: 'content'` statt `'strict'` an, damit Viewports mit automatischer Höhe sichtbar bleiben). `onEndReached` misst die tatsächliche Scroll-Distanz gegen `loadMoreThreshold` und feuert einmal pro Schwellenwert-Besuch (sowie erneut, wenn ein angehängter Rest im Bereich bleibt) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Kindelement mit einer Grid-Zelle |
| `ContentRoot` | styled `div` | Der typografische Container, in den der Content-Renderer zeichnet |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit einer optionalen kompakten Leiste |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` und `content-renderer`) fügt Syntax-Highlighting hinzu; `MarkdownView` wird **ausschließlich** aus `@omnitron-dev/prism/components/markdown-view` (nicht `@omnitron-dev/prism/components`) exportiert und rendert bereinigtes Markdown + HTML ohne Highlighting-Grammatiken; beide akzeptieren `math` für Lazy-KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne das Dataset des Pickers zu laden (eigenständiger Subpath `@omnitron-dev/prism/components/emoji`; der Fehlerzustand von Twemoji-SVGs bleibt pro `native`-Glyphe isoliert) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Länderflagge, die von `CountrySelect` / `Field.CountrySelect` verwendet wird. Setzen Sie bei eigenständiger Nutzung ein lokalisiertes `alt` (ohne Angabe wird auf das großgeschriebene `code` zurückgegriffen, während ein explizites `alt=""` das Icon auch mit `code` dekorativ hält); wenn `src` fehlt oder nicht geladen werden kann, behält eine benannte Flagge `role="img"` und `aria-label` auf dem Fallback-`<span>` mit einem `aria-hidden="true" focusable="false"`-Globus-SVG bei, und das Ändern von `src` setzt den Fehlerzustand zurück |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Icon zurückfällt, wenn die Quelle fehlschlägt |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie unter [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider — für Oberflächen, über denen kein `<PrismProvider>` liegt |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` ausgelegt ist |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legendenzeilen, unabhängig von einem Diagramm verwendbar |
| `ChartLoading` | `{ sx, className, type }` | Skeleton in Diagrammform |

### Navigations-Interna {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini` bilden die
Navigations-API und sind oben dokumentiert. Die Bausteine, aus denen sie zusammengesetzt
sind — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`,
`NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — werden exportiert, damit ein
Projekt bei Bedarf eine Navigationsform bauen kann, die die vier Presets nicht abdecken.
Greifen Sie nur dann darauf zurück; die Presets bringen das Barrierefreiheitsverhalten
bereits mit.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben eine eigene Seite:
[Karten](./maps.md). Die `Field.*`-Eingabefelder finden Sie unter [Formulare](./forms.md).

## Forschungsdokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown → typisiertem Dokument → React (und exportiert eigenständiges `ResearchDiagram`, das `embeddedMedia?: 'inline' | 'text'` unterstützt, um strikte reine Text-Flussdiagramme vor dem Laden von Mermaid zuzulassen und Nicht-Mermaid-Engines als Quellblöcke beizubehalten). Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Es unterstützt GFM, stabile Unicode-Überschriftsanker, Hinweise (Admonitions), Tabs, KaTeX und strikte Mermaid-Diagramme. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur und Diagnosen zurück; Knotenattribute behalten ihre Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Formeln, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachteltem `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind gewöhnliche, vom Host bereitgestellte React-Komponenten mit expliziter versionierter Prop-Validierung. Der Quelltext kann kein JavaScript importieren, keine Komponenten registrieren und keinen Zugriff gewähren. Registries gehören jeweils zu einem einzelnen Dokument und nicht zu einem prozessweiten Zustand. `TipTapRenderer` stellt außerdem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen bleiben standardmäßig unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben inaktiv und liefern Quelldiagnosen. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext bei; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht ändern; gerendertes SVG wird bereinigt (sanitized) und als isoliertes SVG-Bild angezeigt, wobei Layout-Styles erhalten bleiben, ohne dokumentgesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Browser-Bildgrenze deaktiviert Scripting und externe Ressourcen. Theme-Änderungen werden serialisiert. Diagramme werden bis zu ihrer natürlichen Breite zentriert und schrumpfen auf schmalen Bildschirmen auf bis zu 75 %, bevor horizontal gescrollt wird; benutzerdefinierte Renderer können `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` wiederverwenden. Übergeben Sie `sourceProfile="docusaurus"`, wenn Sie Inhalte rendern, die explizite `{#id}`-Überschriftsanker, Fragment-Links mit Namespace und Callouts im Docusaurus-Stil verwenden (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts mit zusätzlichen Doppelpunkten, wörtliche ungepaarte Öffner, intakte Codeblöcke innerhalb von Code/Mathematik/rohem HTML sowie Callouts unmittelbar nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`). Für das Rendern nicht vertrauenswürdiger oder privater Nachrichten unterstützen `Markdown` aus `@omnitron-dev/prism/components/content-renderer` und `MarkdownView` aus `@omnitron-dev/prism/components/markdown-view` die Option `embeddedMedia="text"`, um Bildbeschreibungen anzuzeigen und gleichzeitig normale Links klickbar zu halten. Quell-, AST-, Block- und Kantenlimits begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft auf dem Main-Thread des Browsers. Vom Host bereitgestellte Widgets müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer übernimmt die Darstellung, keine Beweisprüfung oder domänenspezifische Beweissemantik. Der Host ist verantwortlich für die unveränderliche Revisionsidentität, Digest-Prüfung, Autorisierung und Veröffentlichung. Unbekannte oder fehlschlagende Blöcke bewahren ihren Quelltext, statt eine erfolgreiche Prüfung vorzutäuschen.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Ein blockorientierter wissenschaftlicher Editor auf Basis von Tiptap/ProseMirror mit demselben
Markdown-, Mathematik-, Diagramm- und Widget-Vertrag wie `ResearchDocument`.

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

`initialSource` dient bewusst nur zur Initialisierung und ist kein kontrollierter String bei jedem
Tastenanschlag. Ersetzen Sie den React-`key`, wenn Sie eine andere Edition laden oder einen Konflikt explizit
bereinigen. `onChange` erhält einen synchronen, unveränderlichen
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein Speichervorgang wartet nicht
auf eine entprellte Aktualisierung (Debounce). Persistieren Sie das zurückgegebene Markdown, nicht das interne
ProseMirror-JSON. Der Host ist für Revisionen, Autorisierung, Speicheranfragen,
Konflikte und Zusammenarbeit zuständig.

| Prop | Zweck |
| ---- | ----- |
| `initialSource` | Initiales Markdown. Für unveränderte Blöcke bleibt der ursprüngliche Quelltext erhalten. |
| `onChange` | Transaktions-Snapshot; halten Sie den neuesten Snapshot in einem Ref vor, um ein erneutes Rendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()`, `focus()` und `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Oberfläche. |
| `maxSourceLength` | Längenbegrenzung des Quelltexts in UTF-16-Code-Units, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Editor-Steuerelemente und gemeinsame Beschriftungen der wissenschaftlichen Vorschau. |
| `widgets` | Explizite, bereichsgebundene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche vom Host bereitgestellte Block-Vorlagen im Format `{ id, label, source, keywords? }`. |
| `blockControls` | Zeigt eine kontextbezogene Block-Randleiste (Gutter) an (Standard `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften, Listen,
Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen besitzen eine bearbeitbare Struktur.
Blockgleichungen, Diagramme, registrierte Widgets und nicht unterstützte Syntax bewahren ihren
Quelltext als atomare Blöcke mit wissenschaftlicher Vorschau und einem Quelldialog. Die
kontextbezogene Randleiste (Gutter) bietet eine Einfügeoption und ein Blockmenü am fokussierten oder ausgewählten
Block. Ziehen Sie am Griff, um Blöcke neu anzuordnen; verwenden Sie auf Touch-Geräten das Menü. Strg/Command +
Alt + Auf/Ab verschiebt den aktuellen Block ohne Zeigegerät. Alle drei Wege nutzen gemeinsam
identitätsbasierte ProseMirror-Transaktionen, lehnen veraltete Identitäten ab und erhalten
den Cursor innerhalb eines verschobenen Absatzes. Jede einzelne Blockoperation bildet einen
eigenständigen Rückgängig-Schritt, getrennt von angrenzenden Eingaben. Die Beschriftungen `blockMenu` und `dragBlock`
sind lokalisierbar. Für das gesamte Dokument wird nur eine einzige Randleiste gemountet; wissenschaftliche
Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert. Bearbeitungen des gesamten Dokuments und
des Block-Quelltexts sind explizite Operationen. Der Wechsel in den Zustand `readOnly` schließt geöffnete
Bearbeitungsdialoge und sperrt Transaktionsbefehle. Nicht unterstützte verbundene Tabellenzellen (Spans) sowie
Operationen oberhalb des Budgets werden abgelehnt und
nicht stillschweigend abgeflacht oder abgeschnitten; lehnt ein ProseMirror-Filter eine Transaktion zur Dokument-,
Blockquelltext- oder Linkbearbeitung ab, löst der Editor `source_rejected` aus und
lässt den Dialog mit der unveränderten Benutzereingabe geöffnet.

Unberührte Blöcke behalten ihre ursprünglichen Zeilenenden und ihre Syntax bei. Bearbeitete unterstützte
Blöcke werden mit Markdown-Maskierung serialisiert. Dies ist **keine** Zusage einer exakten
Byte-Erhaltung nach jeder Bearbeitung: Die Übertragung über die HTML-Zwischenablage kann
gewöhnliches Markdown kanonisieren. Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte
Formatierungen bleiben erhalten. Referenz-Links, ausgerichtete Tabellen und unbekannte
Konstrukte bleiben Quellblöcke, statt destruktiv angenähert zu werden.
Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; führen Sie eine unveränderliche
Editionsidentität und Quell-Lokalisierer im Modell Ihrer Anwendung.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert
das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung unveränderter Blöcke wird
pro unveränderlichem ProseMirror-Knoten zwischengespeichert. Serialisierung und strukturelle Validierung
verursachen dennoch Kosten proportional zur Dokumentgröße, und auch React-Node-Views haben einen
Aufwand. Messen Sie die Eingabelatenz im Browser getrennt vom Parsen oder Serialisieren;
es wird keine Garantie für Bearbeitung in konstanter Zeit oder beliebige Dokumentgrößen gegeben.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das Datenmodell
ist unabhängig von den React-Flow-Knotenkoordinaten. Eine Relation ist ein eigenständiger
Knoten mit geordneten, benannten Eingabe- und Ausgabevorkommen; sie wird nicht in
unzusammenhängende paarweise Kanten abgeflacht.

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

Die Komponente zertifiziert die Relation nicht. Der Host legt fest, ob sie
ein Zitat, eine Hypothese, eine Herleitung oder eine andere Relation darstellt. Mehrfach vorkommende
Teilnehmer in unterschiedlichen Rollen bleiben erhalten, und Zyklen sind zulässig. Die Eingabevalidierung
lehnt doppelte Identitäten und hängende Referenzen (Dangling References) ab. Entitäts- und
Relations-IDs besitzen unabhängige Namespaces.

| Prop | Zweck |
| ---- | ----- |
| `data` | `KnowledgeGraphData` mit Entitäten und Relationen. |
| `visibleBudget` | Maximale Anzahl sichtbarer Entitäts- und Relationsknoten; Standard ist 300. |
| `labels` | Lokalisierte Steuerelemente, Anleitungen und Diagnosen. |
| `onSelect` | Auswahl einer Entität oder Relation, einschließlich Aufhebung der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach dem Ziehen (Drag); keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Karte, Standard 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Raum zwischen gemessenen Rollenbeschriftungen und Knoten; Standard 8. |
| `edgeLabelMaxWidth` | Maximale Breite von Beschriftungen vor dem Umbruch, in Canvas-Einheiten; Standard 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Karte teilen sich die Auswahl. Das Steuerelement zum Vergrößern öffnet einen barrierefreien Vollbild-Arbeitsbereich, dessen Dialog seinen barrierefreien Namen vom sichtbaren Graphtitel (`aria-labelledby`) übernimmt und dabei Auswahl sowie Layout beibehält; Escape oder Einklappen schließt den Dialog und setzt den Tastaturfokus wieder auf die Vergrößern-Schaltfläche (`labels.title`, `labels.expand` und `labels.collapse` lokalisieren diese Steuerelemente). Tastaturzugängliche Index-Steuerelemente
und eine Listenansicht bieten Alternativen zur räumlichen Navigation. Eine begrenzte
Nachbarschaft nimmt eine Relation nur zusammen mit allen ihren Endpunkten auf. Die Benutzeroberfläche
meldet ausgelassene Relationen explizit. Ein großer Graph startet mit einem Index, aus
dem Benutzer eine Nachbarschaft auswählen; eine fehlende Kante in dieser Ansicht bedeutet
nicht, dass keine Beziehung existiert. Übergeben Sie ausschließlich autorisierte Daten: Dieses Darstellungsbudget
ist weder eine Zugriffskontrolle noch ein Speicherlimit oder ein Ersatz für serverseitige
Paginierung. Das Standardraster ist ein deterministisches Start-Layout, keine kausale
Reihenfolge. Verwenden Sie `entityNodeId` und `relationNodeId`, wenn Sie Koordinaten angeben.

Rollenbeschriftungen teilen sich eine gemeinsame, vermessene Platzierungsebene. Jedes geordnete Vorkommen behält
seinen vollständigen Text und seine Identität, einschließlich wiederholter Teilnehmer. Prism misst die
gerenderte Beschriftungsbox, bricht lange Rollennamen um und platziert Boxen frei von anderen Beschriftungen und
Knoten. Verschobene Beschriftungen erhalten eine gepunktete Führungslinie zu ihrem eigenen Pfadmittelpunkt. Die
Platzierung ist für die gemessene Geometrie deterministisch; sie beansprucht kein
global minimales Layout und kodiert keine semantische Priorität durch die Position.

Die Komponente berechnet die Platzierung neu, wenn sich Pfade, Text, Schriftarten oder Knotenabmessungen
ändern. Schwenken (Pan) und Zoomen transformieren dieselbe Weltgeometrie. Das Einpassen-Steuerelement (Fit) berücksichtigt
Beschriftungen außerhalb der Knotengrenzen; nachfolgende Bearbeitungen bewahren den Viewport des Benutzers.
Alle aufgenommenen Kanten bleiben gemountet, sodass Viewport-Culling Rollen nicht stillschweigend verwerfen
oder deren Platzierung verändern kann. `visibleBudget` begrenzt weiterhin die aufgenommene
Inzidenzprojektion. Wählen Sie eine Linie aus, um deren Relation und ihre vollständige
geordnete Port-Liste zu inspizieren; der durchsuchbare Index bleibt als Tastaturalternative erhalten. Verwenden Sie
`useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`,
um verschachtelte Nachbarschaftsnavigation (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) unter Beibehaltung des Fokus zu verwalten.

### Engine-Auswahl und Funktionsumfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack und vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein vorgefertigtes Block-Erlebnis auf Basis von ProseMirror; Lexical stellt ein anderes Editor-State- und Plugin-System bereit; Slate/Plate, Milkdown, Editor.js und Quill bieten unterschiedliche Integrationsverträge. Keine dieser Alternativen ist für diesen Workload automatisch schneller. Der gewählte Ansatz hält das vom Host gesteuerte MUI-Design von Prism, die Beibehaltung von Markdown und das wissenschaftliche Rendering unter einem gemeinsamen Vertrag. Die [Performance-Richtlinien](https://tiptap.dev/docs/guides/performance) von Tiptap sind in die Transaktions-Subscriptions und das isolierte React-Rendering eingeflossen.

React Flow wird für inspizierbare interaktive Beziehungsdiagramme verwendet. Dessen [Performance-Richtlinien](https://reactflow.dev/learn/advanced-use/performance) bestimmen stabile Node-Komponenten, memoisierte Projektionen und begrenzte Ansichten. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben nach Messung der tatsächlichen Skalierung mögliche Optionen auf Host-Ebene für aggregierte Übersichten. Die aktuelle Komponente ist weder ein unbegrenzter Canvas für Millionen von Nodes noch eine semantische Reasoning-Engine. Beide Komponenten unterstützen anwendungseigene Labels, Daten, Richtlinien und Erweiterungs-Registries; keine der beiden erfordert ein bestimmtes Domain-Backend.

Der Prism-Forschungseditor ist eine eigenständig implementierte Oberfläche auf dem offenen Tiptap/ProseMirror-Kern. Er enthält nicht das kostenpflichtige Tiptap-Notion-Template. Der Stil der Block-Interaktion ist weder ein Speicherformat noch ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten, Offline-Entwürfe, domänenspezifische semantische Befehle und Beweisprüfungen erfordern explizite Host-Protokolle und sind in den Block-Steuerelementen nicht implizit enthalten. Die Browser-Akzeptanzsuite deckt echtes Ziehen (Dragging), Tastaturnavigation, schmale dunkle Layouts, Barrierefreiheit und exakte serialisierte Quell-Snapshots ab. Eine separate Eingabe-Stichprobe mit 2000 Blöcken erfasst beforeinput-zu-Animation-Frame-Timings; dabei handelt es sich um lokale Diagnosemessungen, nicht um Feld-INP-Werte oder die Behauptung, der schnellste Editor zu sein.

### Weitere exportierte Komponenten {#additional-exported-components}

| Komponente / Hilfsfunktion | Einstiegspunkt | Zweck |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Durchsuchbare Emoji-Auswahl (~80 kB gz Datensatz; über seinen Subpath importieren, um sie auf die Route zu beschränken) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer für einzelne Emoji-Glyphen ohne den Suchkatalog des Pickers |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Bereinigter Markdown- + HTML-Renderer ohne Grammatiken für Syntax-Highlighting (unterstützt `math` für Lazy-KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Bilder mit festem Seitenverhältnis und barrierefreie Avatar-/Banner-Aktionsschaltflächen (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Isolierte Formularfelder für den Datei-Upload ohne Datums-/Zeitauswahl oder Editor-Bundles |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wiederverwendbare mobile Bottom-Sheet-Styles unterhalb von `sm` für `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opt-in-Chip-Style-Hilfsfunktion zum Umbrechen langer Labels ohne Leerzeichen, wobei Icons/Lösch-Steuerelemente nicht verkleinert werden |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Eigenständiger Mermaid-Diagrammblock mit `embeddedMedia="text"`-Allowlist für Text-Flussdiagramme |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Nach Priorität geordnetes, überlappungsfreies Layout für Kartenbeschriftungen rund um MapLibre-Steuerelemente |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Schreibgeschützte strukturierte TipTap-Anzeige ohne Editor-Abhängigkeiten |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Barrierefreie numerische Vergleichstabelle mit gemeinsamem Wertebereich und unterscheidbaren SVG-Formen |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barrierefreie Paginierungsleiste mit opakem Cursor (`first`, `previous`, `next`, `pending`, `labels`, `status`) und Fokus-Erhaltung |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Serverneutrale Hilfsfunktionen zur exakten Formatierung von Dezimalzahlen und Coin-Beträgen (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Serverneutrale Update-Monitor-Factory ohne React oder MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Horizontale Elementleiste mit CSS-Scroll-Snap, responsiver `itemWidth` und hover-sensitiven Scroll-Pfeilen |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Gebietsschema-abhängiger Countdown-Status-Chip mit Übergängen über `later` → `soon` → `urgent` → `overdue` und einem `<time>`-Tooltip |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Einklappbarer `tile`/`banner`/`compact`-Platzierungsslot mit layout-erhaltendem Ladezustand |
| `useAccordion` | `@omnitron-dev/prism/components` | Hilfsfunktion für kontrollierten/unkontrollierten Accordion-Zustand |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperativer Boundary-Auslöser und Hilfsfunktionen zum Parsen von Stack-Frames |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown-Spoiler-Plugin und Hilfsfunktionen für die HTML↔Markdown-Konvertierung |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Anpassbare TipTap-Toolbar-Primitiven und -Erweiterungen |

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Console importiert seine Komponenten über dedizierte Paket-Einstiegspunkte. Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als auch Typdeklarationen, sodass Anwendungen Navigation, Feedback und Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren laden zu müssen.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen lassen sich unabhängig voneinander importieren:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (sowie dedizierte `*/styles.css`-Stylesheet-Subpaths für `content-renderer`, `knowledge-graph`, `map`, `research` und `research-editor`).

Verwenden Sie `@omnitron-dev/prism/core` (oder `@omnitron-dev/prism/core/ltr` für feste LTR-Apps ohne `stylis-plugin-rtl`) für `PrismProvider` und seine Kern-Hooks, `@omnitron-dev/prism/ui` für leichtgewichtige MUI-v9-Primitiven und `PrismDatePicker`, `@omnitron-dev/prism/layouts` für die Layout-Komposition, `@omnitron-dev/prism/state` für Stores, `@omnitron-dev/prism/netron` für RPC- und Auth-Guards sowie das serverneutrale `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, wenn Sie Client-UI-Abhängigkeiten vermeiden möchten. Das Root-Barrel bleibt kompatibel, aber Opt-in-Importe geben Konsumenten eine präzisere Kontrolle über ihren Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — ganzseitige Kompositionen aus Komponenten
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — alle 55 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
