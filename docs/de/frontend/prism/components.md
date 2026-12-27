---
sidebar_position: 2
id: "de/frontend/prism/components"
slug: "/de/docs/frontend/prism/components"
title: "Komponentenkatalog"
description: "Komponentenweise Referenz für die Widgets in Prism."
locale: "de"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Komponentenkatalog {#components-catalog}

Wählen Sie eine Aufgabe, probieren Sie das Beispiel aus und öffnen Sie **Source code**, um das TypeScript zu inspizieren.
Die Referenz bleibt auch bei deaktiviertem JavaScript verfügbar.

| Aufgabe | Weiter zu |
| --- | --- |
| Einen Fehler erklären oder Fortschritt anzeigen | [Status und Feedback](#status--feedback) |
| Ein Neuladen anbieten, ohne einen Entwurf zu verlieren | [Update-Hinweise](#update-notices) |
| Datensätze darstellen | [Datenanzeige](#data-display) |
| Zwischen Ansichten wechseln | [Navigation](#navigation) |
| Eingaben erfassen | [Formulare](#input--form) |
| Eine Seite anordnen | [Layout-Hilfsprogramme](#layout--utility) oder [Seitenlayouts](./layouts.md) |
| Einen Dokument-Arbeitsbereich zusammenstellen | [Dokumentlayout](#doclayout) oder [Recherche-Arbeitsbereiche](./research.md) |

Verwenden Sie [Blöcke](./blocks.md) für vollständige Bildschirmabschnitte.
Prüfen Sie [Importe](#per-component-subpaths) und das [Tastaturverhalten](#accessibility--across-the-catalog),
bevor Sie eine Komponente integrieren.

## Status und Feedback {#status--feedback}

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
| ---- | ---- | -------- | -------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Steuert Icon + Farbe |
| `title` | `ReactNode` | — | Fette einleitende Zeile |
| `onClose` | `() => void` | — | Rendert Schließen-Schaltfläche |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Visuelle Gewichtung |
| `icon` | `ReactNode \| false` | (abgeleitet) | Überschreiben (oder `false` zum Ausblenden) |
| `closable` | `boolean` | `false` | Schließen-Schaltfläche anzeigen |

**`<FormAlert>`** ist die kanonische Darstellung für **Inline**-Formularfehler —
Toast/Snackbar ist flüchtigen Hintergrundereignissen vorbehalten.
Standardmäßig gilt `severity="error"`; übergeben Sie die Meldung als
**children** (es gibt kein `error`-Prop). Verwendung zusammen mit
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
Status-Endpunkt, der den Hold explizit autorisiert oder beendet. Legen Sie fest, wie
jeder Zustand angezeigt werden soll, bevor Sie eine blockierende Reaktion aktivieren.

| Snapshot | Was der Benutzer sieht | Wann sich der Zustand ändert |
| --- | --- | --- |
| `current` | Kein Hinweis | Zugleich der initiale Server-Snapshot vor dem ersten Lesevorgang. |
| `scheduled` | Eine nicht blockierende Ankündigung | Ein optionales `checkAt` in Epochen-Millisekunden fordert einen weiteren Lesevorgang an. Das Erreichen kann keinen Hold starten. |
| `holding` | Ein Modal mit einem erforderlichen `title` | Ein verifizierter Status oder `updates.hold(data)` nach einer authentifizierten Wartungsablehnung. |
| `unconfirmed` | Der blockierende Hinweis bleibt geöffnet | Ein Lesevorgang ist fehlgeschlagen oder die Verbindung ging während des Holds verloren. Bieten Sie `updates.refresh()` an. |
| `available` / `load-error` | Ein nicht blockierender Hinweis mit der von Ihnen bereitgestellten Aktion | Ein anderer Build oder ein Vite-Preload-Fehler. Ein Ressourcenfehler allein kann kein Update belegen. |

`useUpdateMonitor` startet und gibt den Observer zusammen mit seiner Komponente frei.
Die Standardintervalle betragen im Normalbetrieb 60 Sekunden und im blockierten Zustand 5 Sekunden.
Lesevorgänge laufen nach 5 Sekunden ab (Timeout). Verborgene oder Offline-Tabs beenden das Polling und
prüfen bei der Rückkehr erneut. Ein fehlgeschlagener Lesevorgang allein kann einen Hold nicht aufheben. Halten Sie das
Formular hinter dem Modal gemountet. Escape und Klicks auf den Backdrop können es nicht
schließen. Der Monitor lädt niemals den Tab neu und wiederholt keine Benutzeroperation.
Sehen Sie sich an, wie [Console eine fehlgeschlagene Route behandelt](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="de" />

Flüchtige globale Benachrichtigungen. Einmalig durch `<PrismProvider>` gemountet;
überall auslösbar:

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
| ---- | ---- | -------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` stellt außerdem Kurzaufrufe für `success` / `error` / `warning` /
`info` / `close` bereit. Die maximale Stapelgröße wird auf
Provider-Ebene konfiguriert (`maxSnackbars`).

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

`onConfirm` darf asynchron sein — übergeben Sie `loading`, um während
der Auflösung einen Spinner anzuzeigen. Eine `<DeleteDialog>`-Vorlage wird ebenfalls exportiert.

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

Ladeleiste über den gesamten Viewport — typischer Einsatzzweck ist der Suspense-Fallback:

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

Benutzerfreundliche Leerzustand-Karte. Verwenden Sie sie bei jeder Liste, die leer sein kann.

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
kreisförmigen farbigen Wrapper gerendert; `illustration` wird unverändert gerendert.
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

Fängt synchrone Render-Fehler ab. Fängt keine asynchronen Fehler oder Event-
Handler-Fehler ab — diese laufen über globale Window-Error-Handler.
Lassen Sie `fallback` weg, um den integrierten Fehlerbildschirm (mit Stack-Details
im Dev-Modus) zu verwenden.

Platzieren Sie eine Route-Boundary um das Outlet und halten Sie persistente Editoren
außerhalb davon. Wenn ein neuer `resetKeys`-Wert den Fehler auslöst, zeigt die Boundary
den Fallback einmalig an. Eine nachfolgende Änderung der Keys setzt einen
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

`CountdownRing` zählt bis zu einer **Frist** (`Date` oder ISO-
String) herunter, nicht über eine Zeitdauer: Er übersteht ein erneutes Mounten sowie einen
in den Hintergrund gelegten Tab, was ein Dauer-Timer beides falsch behandelt.
`totalMs` ist lediglich der Nenner für den gefüllten Anteil — lassen Sie es
weg, startet der Ring voll. Er wechselt unterhalb von `warningThresholdMs`
zu `warningColor` und nach Ablauf der Frist zu `expiredColor`.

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

`StatCard` erwartet `label` und `value` (beide erforderlich) sowie
`change` (einen Prozentsatz, der mit Richtung dargestellt wird), `icon`,
`color`, `subtitle` und `loading`. Es erweitert
`Omit<CardProps, 'children'>`, sodass `title` ein gültiges Prop ist —
geerbt von `Card` —, das jedoch den *Karten-Header* und nicht die
Kennzahl darstellt. Eine Kachel mit `title` und `total` rendert einen
Header mit einer leeren Kennzahl darunter, weshalb das falsche Prop-Paar
auf den ersten Blick nicht fehlerhaft aussieht.

| Prop | Typ | Standard | Hinweise |
| ---- | --- | -------- | -------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visuelle Gewichtung |
| `title` | `ReactNode` | — | Titel des Karten-Headers |
| `subheader` | `ReactNode` | — | Untertitel des Karten-Headers |
| `headerAction` | `ReactNode` | — | Header-Slot oben rechts |
| `actions` | `ReactNode` | — | Aktionszeile im Footer |
| `disablePadding` | `boolean` | `false` | Inhalts-Padding entfernen |

`Card` erweitert MUIs `Card`, sodass MUI-Props (`onClick`, `elevation`,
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
| ---- | --- | -------- | -------- |
| `src` | `string` | — | Bild-URL; fällt auf Initialen zurück |
| `name` | `string` | — | Für Initialen + Alt-Text verwendet |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Statusindikator-Punkt |
| `badge` | `ReactNode` | — | Eck-Badge (z. B. Zähler) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Der Fallback ist **deterministisch** — derselbe Name erzeugt immer
dieselbe Farbe und dieselben Initialen, sodass Benutzer auch ohne Fotos
visuell eindeutig erkennbar bleiben.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="de" />

`<Badge>` umschließt MUIs Badge (verwenden Sie `badgeContent` / `variant="dot"`).
Für ein Zähler-Overlay ist die Hilfskomponente `<CountBadge>` (mit `count` /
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

Die Low-Level-Tabelle. Für die meisten App-Tabellen sollten Sie
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) oder
`<AdminDataTable>` (re-exportiert aus `components/admin-filters`) bevorzugen,
die Filterung, Sortierung, Paginierung und Zeilenaktionen hinzufügen.

`<Table>` ist konfigurationsgesteuert — übergeben Sie `columns` + `data` (es ist
keine MUI-typische Komposition aus `<TableRow>` / `<TableCell>`):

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

Ab Prism 0.4.13 können Sie `rowHeader: true` für die Spalte setzen, die den jeweiligen Datensatz identifiziert. Ihre Zellen werden zu nativen Zeilenüberschriften, sodass ein Screenreader den Datensatz identifizieren kann, während er einen Messwert in einer anderen Spalte vorliest.
Die Komponente unterstützt außerdem die Props `selectable`, `sortable`, `paginated`
und `loading` (siehe `TableProps`). Sowohl `Table` als auch `AdminDataTable` verwenden einen
begrenzten, per Tastatur fokussierbaren `TableViewport` mit einem lokalisierbaren `scrollLabel`.
Die Paginierung bleibt außerhalb des Scroll-Bereichs und passt sich an die Container-Breite an;
`maxHeight` begrenzt die Zeilen. Fixierte Header-Zellen verwenden eine opake Theme-Oberfläche.
Zeilen mit `onRowClick` akzeptieren Enter und die Leertaste, wenn die Zeile selbst fokussiert ist;
Tastaturereignisse von verschachtelten Steuerelementen behalten ihr ursprüngliches Verhalten bei.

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

Belassen Sie die Paginierung außerhalb von `TableViewport`. Es stellt den Scroll-Bereich bereit,
nicht jedoch Zeilendaten, Sortierung oder eine zweite Paginierungsimplementierung.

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

`useChart` führt Ihre Überschreibungen mit den auf Prism abgestimmten Standardwerten
(Farben, Gitternetzlinien, Tooltips, Schriftarten) zusammen. Gehen Sie immer diesen Weg,
statt rohe ApexCharts-Optionen zu übergeben — so bleibt das Theming
konsistent.

Der eigenständige Einstiegspunkt `components/chart` hält Diagramme aus dem Haupt-Komponenten-Barrel
einer Anwendung heraus. Die Diagrammbibliothek wird per Lazy Loading geladen. Numerische Höhen
reservieren den Platz des Diagramms während des Ladens; der Wrapper kann innerhalb von Flex-/Grid-Arbeitsbereichen schrumpfen.
Tooltips und Legenden erben das aktive Theme, einschließlich benutzerdefinierter CSS-Variablen-Präfixe.
`prefers-reduced-motion` deaktiviert Animationen selbst dann, wenn ein Aufrufer sie aktiviert.

Verwenden Sie für betriebliche Zeitreihen gerade Linien, explizite Einheiten und lokale/UTC-Zeitbeschriftungen.
`{ x, y: null }` steht für fehlende Messwerte; ersetzen Sie diese nicht durch Null und verbinden Sie keine
langen Lücken. Stellen Sie einen barrierefreien Namen (`role="img"`, `aria-label`) sowie eine tabellarische
Alternative bereit, wenn exakte Werte wichtig sind. Auswahlsteuerelemente sollten normale,
per Tastatur bedienbare Schaltflächen außerhalb der Grafik sein. `ChartLegends` bricht lange Beschriftungen um.

Unterstützte `type`-Werte: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Es gibt keinen `column`-Typ — verwenden Sie `bar`.)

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

Steuern Sie den Öffnungs- und Index-Status mit `useLightbox` und übergeben Sie dann
`getLightboxProps()` per Spread an `<Lightbox>` (das ein `slides`-Array erwartet).
Es gibt kein `controller`-Prop:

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

### Karten-Punktauswahl {#map-point-picker}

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

Ergänzt: Seitenverhältnis-Container über `ratio` (kein Layout-Shift),
Fallback bei Fehlern (`fallbackSrc`-URL oder ein `fallback`-ReactNode),
standardmäßiges Lazy Loading (deaktivierbar mit `disableLazy`) sowie einen
optionalen Lade-`placeholder`. (`ratio` ist der Prop-Name — nicht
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
Tags proportional zu `postCount`. `variant="list"` rendert stattdessen eine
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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Der Breadcrumb-Pfad |
| `heading` | `string` | — | Seitenüberschrift oberhalb der Breadcrumbs |
| `activeLast` | `boolean` | `false` | Letztes Element anklickbar lassen |
| `backHref` | `string` | — | Zeigt einen Zurück-Pfeil vor der Überschrift an |
| `action` | `ReactNode` | — | Aktions-Slot auf der rechten Seite |
| `linkComponent` | `ElementType` | — | Router-`Link` für clientseitige Navigation |

Übergeben Sie `linkComponent` (z. B. `Link` von react-router), um Breadcrumb-Links clientseitig zu halten. Geben Sie übergeordneten Elementen echte Zieladressen und lassen Sie die aktuelle Seite ohne `href`. Die aktuelle Seite wird mit `aria-current="page"` angekündigt. Diese Website enthält die Prism-Korrektur, die beide Ebenen im aktiven Theme vor der Hydration lesbar hält.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="de" />

Dropdown-Menü. Lässt sich mit `<IconButton>` oder einem beliebigen Trigger kombinieren:

`<Menu>` ist konfigurationsgesteuert — übergeben Sie `items` (ein `MenuItemDef[]`) und steuern Sie den Öffnungs- bzw. Anchor-Zustand mit dem `useMenu`-Hook. Es gibt keine `<MenuItem>`- oder `<MenuDivider>`-Kindkomponenten:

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

Elementstruktur: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Für Kontextmenüs (Rechtsklick) wird außerdem eine `<ContextMenu>`-Variante exportiert.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="de" />

Mehrspaltiges Dropdown für Websites mit tiefer Navigation. Es ist konfigurationsgesteuert — übergeben Sie ein `data`-Array (es gibt keine `<MegaMenuColumn>`-Kindkomponente). Verwenden Sie `MegaMenu` (automatisch) oder die expliziten Varianten `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompakte Karten für Navigations-Hubs. `<NavCard>` navigiert über `to` + `linkComponent` (nicht `href`); `icon` ist ein `ReactNode`. `<NavCardGrid>` bricht basierend auf `minTileWidth` automatisch um (keine feste `columns`-Anzahl):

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

Builder für die Seitenleisten-Navigation. `<DashboardLayout>` verwendet diesen intern; Sie können ihn auch eigenständig nutzen:

Gesteuert durch eine `data`-Prop — ein Array von Abschnitten mit jeweils einer optionalen `subheader` und einem `items`-Array (der aktive Zustand wird automatisch aus dem Router abgeleitet):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` sind die expliziten Layout-Varianten.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="de" />

Ladebalken am oberen Seitenrand — wird bei Routenwechseln angezeigt. Übergeben Sie ihm den aktuellen `pathname` (und optional `search`) aus dem Router; er wird abgeschlossen, sobald sich diese ändern:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (Standard: 100 ms) verhindert ein Aufblitzen bei schnellen Übergängen.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="de" />

`<Stepper>` ist konfigurationsgesteuert — übergeben Sie ein `steps`-Array (es gibt keine separate `<Step>`-Komponente):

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

Standardmäßig horizontal; übergeben Sie `orientation="vertical"` für einen seitlichen Stepper. `StepperActions` + `useStepper` decken die Verdrahtung für Weiter/Zurück/Zurücksetzen ab.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="de" />

Es gibt keine separate `<Tab>`-Komponente. Übergeben Sie entweder ein `tabs`-Array mit `{ value, label, content }`-Einträgen oder komponieren Sie `<TabPanel>`-Kindelemente — `<Tabs>` erstellt die Tab-Leiste aus `value` / `label` jedes Panels und rendert das aktive Panel. `onChange` erhält direkt den neuen Wert.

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

Der `useTabs`-Hook verwaltet den aktiven Wert für Sie, wenn Sie ihn außerhalb der Komponente benötigen.

Unkontrollierte Tabs wählen ein aktiviertes Element aus. Wenn jedes Element deaktiviert ist, gibt es kein aktives Panel. Für eine schreibgeschützte Vorschau oder eine Ansicht, die auf Hydration wartet, halten Sie die Auswahl im kontrollierten `value`- und `onChange`-Zustand. Der ausgewählte Inhalt bleibt lesbar, während `disabled` Eingaben verhindert; beim anschließenden Aktivieren der Tabs bleibt diese Auswahl erhalten.

Für einzeln schließbare Tabs setzen Sie `closable: true` bei jedem Element und übergeben `onClose(value)`. Das Schließen-Symbol ist Teil dieses Tabs, und **Entf** fordert das Schließen an, wenn der Tab den Fokus hat. Ein Klick auf Schließen wählt keinen inaktiven Tab aus. `closeDisabled` unterbindet das Schließen, lässt die Auswahl jedoch weiterhin zu; `closeLabel` liefert einen lokalisierten barrierefreien Namen. Dieselben Optionen funktionieren auch bei `TabPanel`-Kindelementen. Das Schließen ist eine Anforderung: Der Aufrufer verantwortet Bestätigung und Entfernung sowie im kontrollierten Modus auch die Auswahl. Nach dem Entfernen wandert der Fokus zum nächsten verfügbaren Tab oder beim Schließen des letzten zum vorhergehenden Tab. Wenn alle Tabs entfernt wurden, sollte der Aufrufer das Steuerelement zum Erstellen neuer Tabs oder eine andere logische nächste Aktion fokussieren. Standard-Tabs bleiben nicht schließbar.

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

Umschließen Sie den Inhalt mit `<ScrollSpyProvider>`, markieren Sie jeden verfolgten Bereich mit `<ScrollSpySection id="…">` und lesen Sie den im Sichtfeld befindlichen Abschnitt über den `useScrollSpy()`-Hook (`activeId`) aus, um Ihre eigene Navigation zu steuern. Es gibt kein Komplett-Navigations-Widget `<ScrollSpy items={…}>`:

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

Verfolgt über `activeId`, welcher Abschnitt sich im Sichtfeld befindet. Wird von Dokumentationsseiten verwendet.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="de" />

Scrollt das Fenster bei jedem Routenwechsel zurück nach oben — übergeben Sie den aktuellen `pathname` aus dem Router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Dies setzt die Scroll-Position bei der Navigation zurück — es ist kein schwebender „Nach oben scrollen“-Button. Dafür dient der `useBackToTop`-Hook.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="de" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Browserübergreifendes Styling für natives Scrollen. Bei einem präzisen Zeigegerät ist der Scrollbalken-Regler im Ruhezustand transparent und erscheint beim Hover über den Container oder bei Tastaturfokus darin. Die Sichtbarkeit verändert nicht die Größe des Scrollports. Bei Touch-Eingaben und im Modus für erzwungene Farben bleiben native Steuerelemente auffindbar.

`autoHide` ist standardmäßig `true`; setzen Sie `autoHide={false}` für einen dauerhaft sichtbaren Regler. `hideScrollbar` blendet die Leiste weiterhin explizit aus, während das Scrollen erhalten bleibt. Die gemeinsame CSS-Basislinie verleiht verschachtelten Overflow-Bereichen dasselbe Verhalten.

## Eingabe & Formulare {#input--form}

### `Field` (Namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="de" />

`Field` ist ein **Namespace** von in react-hook-form integrierten Eingabefeldern —
Sie verwenden `<Field.Text>`, `<Field.Select>`, `<Field.Number>` usw.,
nicht ein einzelnes polymorphes `<Field>`-Element. Jedes Feld liest über `name`
aus dem umgebenden react-hook-form `FormProvider`:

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
| `name` | `string` | Ordnet das Feld dem react-hook-form-Feld zu (erforderlich) |
| `rules` | `RegisterOptions` | Feldspezifische react-hook-form-Validierungsregeln |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Von MUI `TextField` geerbt |

Wenn Sie das Formular in [`<SchemaProvider>`](./forms.md) einbetten, fließen
Meldungen aus dem Zod-Schema (i18n-fähig) in die Felder ein; `rules`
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
`soft` (Standard), `filled`, `outlined` und `inverted`. Farbige Soft-Labels
messen den Kontrast anhand ihrer halbtransparenten Füllung über der Paper-Fläche
des Themes, anstatt nur gegen die Paper-Farbe allein. Sie wählen einen Farbton mit
mindestens 4,5:1 Kontrast für kleinen Text und greifen bei Bedarf auf die erweiterte
Farbskala von Prism zurück. Dies berücksichtigt auch Voreinstellungen mit invertierten
Farbrollen im Dark-Mode. Invertierte Labels verwenden für den Vergleich ihre weiße Fläche.

Farben bleiben an die CSS-Variablen und das benutzerdefinierte Präfix des Themes gebunden.
Einfache MUI-Paletten ohne geeigneten Farbton oder Markenfarben, die erst vom Browser
aufgelöst werden können, fallen auf semantischen Text zurück. `sx` kann die Darstellung
überschreiben; prüfen Sie bei Änderungen an Flächen- oder Textfarbe den resultierenden
Kontrast. Stellen Sie neben der Farbe auch einen ausgeschriebenen Status bereit und verwenden
Sie innerhalb skalierter Visualisierungen gut lesbare Textgrößen.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="de" />

Entprelltes (debounced) Sucheingabefeld mit Lösch-Schaltfläche:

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
Ende der Eingabe ausgelöst (und erhält den unveränderten String) — so müssen Sie
nicht an jeder Aufrufstelle `useDebouncedValue` verdrahten. Eine Lösch-Schaltfläche
ist integriert. `aria-label` benennt das Eingabefeld unabhängig von seinem Platzhalter;
`clearTooltip` benennt die Lösch-Schaltfläche.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="de" />

`<DateRangePicker>` ist ein Dialog, der vom Hook `useDateRangePicker`
gesteuert wird — übergeben Sie den Rückgabewert des Hooks per Spread an die Komponente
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
zweifeldige Inline-Formular) wird ebenfalls exportiert.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="de" />

Für „Wie lange“-Eingaben (TTLs, Timeouts). Der Wert ist eine Dauer
**in Sekunden** (`null` = dauerhaft/unbegrenzt):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` erhält `number | null` (Sekunden). Übergeben Sie `labels`,
um die Einheitenbezeichnungen zu lokalisieren.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="de" />

ISO-3166-Länder-Dropdown mit Flaggen + Suche. Es ist
**asset-frei** — die aufrufende Anwendung liefert die `options`-Liste (und
optional einen `getFlagSrc`-Resolver); Prism bündelt keine Länderdaten:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wert bzw. Änderung entsprechen dem klein geschriebenen ISO-3166-1-Alpha-2-Code.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="de" />

TipTap-basierter Rich-Text-Editor und schreibgeschützter Renderer. Das
Prop `toolbar` akzeptiert ein **Preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) oder eine explizite
`{ items: [...] }`-Konfiguration — kein reines Array:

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

Änderungen werden synchron bei der Editor-Transaktion übergeben; entprellen (debouncen) Sie aufwendige Persistenz- oder Vorschau-Operationen im Host, nicht den maßgeblichen Entwurf.

Das Speicherformat ist das JSON-Dokument von TipTap — portabel zwischen
Bearbeitung und Ansicht, für die Volltextsuche indexierbar und sicherer als reines HTML.
(Der Export des Renderers heißt `TipTapRenderer` — beachten Sie das große T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="de" />

Verwenden Sie den dedizierten Einstiegspunkt, um gespeicherte TipTap-Dokumente, Markdown oder HTML anzuzeigen. Importieren Sie das Stylesheet einmalig am Anwendungseinstiegspunkt, wenn der Inhalt hervorgehobenen Code enthält. Der Renderer wählt das Format anhand des übergebenen Inhalts aus.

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

Befehlspalette im `Cmd+K`-Stil. Sie verwaltet den Öffnungszustand selbst über
`triggerKey` (Standard `'k'` + plattformspezifische Meta-Taste) — übergeben Sie
einfach `actions`:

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
shortcut?, onSelect }`. Fuzzy-Suche über Titel + Schlüsselwörter; Pfeiltasten
+ Enter; Esc schließt die Palette. Übergeben Sie `open` / `onOpenChange` für den
kontrollierten Modus.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="de" />

Filter-Toolbar über Admin-Tabellen — Filtertypen `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Der Zustand ist
zentralisiert: Deklarieren Sie `filters` (ein `FilterConfig[]`), halten Sie ein einzelnes
`values`-Objekt vor und aktualisieren Sie es über ein einziges `onChange`:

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
integriertes Speichern als Ansicht.) Steuerelemente brechen innerhalb der verfügbaren Breite um. Ein `search`-Filter
wächst, um freien Platz zu nutzen; Select- und Range-Steuerelemente schrumpfen, bevor sie
überlaufen können. Verwenden Sie pro Toolbar nur ein entprelltes Suchfeld.

Datumsbereiche speichern `<key>From` und `<key>To`; numerische Bereiche speichern `<key>Min` und
`<key>Max`. Das Aktualisieren eines Datumsbereichs gibt beide Enden in einem einzigen `onChange` aus und behält
andere Filterwerte bei. Ein Teilbereich, einschließlich der numerischen Null, gilt als aktiv
und kann zurückgesetzt werden. Mit `onReset` kann der Host seine eigenen Standardwerte wiederherstellen.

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

Verwenden Sie `width` für linke/rechte Verankerungen und `height` für obere/untere
(es gibt kein voreingestelltes `size`-Prop). Varianten über das `variant`-Prop:
- `temporary` (Standard) — überlagert den Inhalt, schließt bei Klick auf den Hintergrund
- `persistent` — schiebt den Inhalt beiseite
- `permanent` — dauerhaft sichtbar

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="de" />

Ein vertikaler Stack-Content-Wrapper (einheitlicher Abschnitts-`gap`,
optionales `fill`). Er rendert **keinen** Titel-/Breadcrumb-Header —
kombinieren Sie `<Breadcrumbs>` + eine Überschrift darüber oder verwenden Sie ein
Layout. Für Breadcrumbs verwenden Sie die eigenständige `<Breadcrumbs>`-Komponente
(siehe oben):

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

Bei einem statischen Lumen-Layout registriert `DocSidebar` den Initializer für
die aktuelle Seite automatisch. Ein benutzerdefiniertes Inhaltsverzeichnis kann dasselbe Verhalten nutzen.
Platzieren Sie dessen Wurzelelement **innerhalb** eines scrollbaren `nav` oder `aside`. Verwenden Sie auf dem Server
und auf dem Client einen stabilen Titel und eine stabile ID für das erste Element.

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

Lumen erfasst einen Initializer pro Dokument. Es berücksichtigt Tastaturfokus,
Fragment-Ziele innerhalb der Sidebar sowie manuelles Scrollen durch Leser. Der
Server-Hook gibt ohne einen erfassenden Renderer oder im deaktivierten Zustand ein leeres Objekt zurück.
Bei deaktivierten Skripten bleibt der aktuelle Link markiert und nutzbar.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="de" />

`<Accordion>` ist konfigurationsgesteuert — übergeben Sie ein `items`-Array (es gibt
keine `<Accordion.Item>`-Kindkomponente). Standardmäßig ist nur ein Panel geöffnet; übergeben Sie
`multiple`, um mehrere gleichzeitig geöffnete Panels zuzulassen:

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

Form der Einträge: `{ id, title, subtitle?, content, icon?, disabled? }`.
Ein `<SimpleAccordion>`-Convenience-Wrapper wird ebenfalls exportiert.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="de" />

Das `animate`-Modul exportiert `AnimateBorder` — eine `Box` mit einem
animierten Verlaufsrahmen — und `MotionLazy`, einen Provider, der
framer-motion-Funktionen per Lazy Loading nachlädt (es gibt keinen generischen
`<Animate type="fade-up">`-Einblend-Wrapper):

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
standardmäßig `currentColor` — übergeben Sie eine beliebige CSS-Farbe, z. B. ein Theme-Token
über `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Ermöglicht das Einfärben von Icons, ohne Kopien pro Farbe exportieren zu müssen.

### Einstellungs-Drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="de" />

In-App-Einstellungs-Drawer (Theme-Modus, Layout, Farb-Preset).
Betten Sie die Anwendung in `<SettingsProvider>` ein, mounten Sie `<SettingsDrawer>`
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

Der Zustand wird vom Prism-Settings-Store verwaltet (`useSettingsStore`
aus `@omnitron-dev/prism/state`) — und in localStorage persistiert.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="de" />

Rendert einen Feed von Änderungen (es gibt keine einzelne `<Changelog>`-Komponente —
komponieren Sie eine `<ChangelogTimeline>` aus
`<ChangelogEntry>`-Kindkomponenten):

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
  `useReturnFocus` beim Schließen.
- **Tastaturnavigation** — vollständige Unterstützung für Menüs, Tabs,
  Stepper, Befehlspalette und Lightbox.
- **ARIA-Rollen** — korrekte `role`- / `aria-*`-Attribute.
- **Screenreader-Text** — `<VisuallyHidden>` für reine Icon-Schaltflächen
  und zustandsbehaftete Indikatoren.
- **Reduzierte Bewegung** — Animationen berücksichtigen `prefers-reduced-motion`.

Buttons / Inputs / Selects erben die Barrierefreiheits-Grundlage von MUI v9,
die von Haus aus WCAG 2.1 AA-konform ist.

## Refs (React 19) {#refs-react-19}

Jede Prism-Komponente stellt ihr zugrunde liegendes DOM-Element über
das Standard-Prop `ref` bereit. React 19 reicht `ref` direkt über Props
durch — es gibt **keinen `forwardRef`-Wrapper** als Zwischenschicht,
und aufrufende Stellen benötigen ebenfalls kein `React.forwardRef`.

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
— identische Ergonomie an der Aufrufstelle, ohne `useImperativeHandle`-Boilerplate
auf Seiten des Consumers.

## MUI-v9-Slot-Props {#mui-v9-slot-props}

Für Komponenten mit Slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) exportiert Prism die `slotProps`-API von MUI v9 erneut.
Die älteren Formen `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
funktionieren aus Gründen der Abwärtskompatibilität weiterhin, geben im Dev-Modus
von MUI v9 jedoch eine Deprecation-Warnung aus — migrieren Sie auf `slotProps={{ input: { … } }}`
usw., sobald Sie eine aufrufende Stelle anfassen.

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
(`BackdropProps` → `slotProps.backdrop`) sowie Autocomplete
(`componentsProps` → `slotProps`).

## Komponenten-Importe {#per-component-subpaths}

Verwenden Sie für die unten aufgeführten Steuerelemente den Komponenten-Barrel-Export. Der [Paketindex](../../reference/api-index.mdx) listet dedizierte Einstiegspunkte für größere Features auf, wie etwa die Karte und den Research-Editor.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ebenfalls exportiert {#also-exported}

Diese werden aus `@omnitron-dev/prism/components` exportiert und hatten hier
bisher keinen eigenen Eintrag. Sie sind mit ihren echten Signaturen statt erfundener
Beispiele aufgeführt — was bisher fehlte, war der Hinweis auf ihre Existenz.

### Listen und Layout {#lists-and-layout}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Virtualisierte Liste auf Basis von `@tanstack/react-virtual`. Misst Zeilen beim Mounten, sodass **variable Höhen funktionieren** und eine Zeile expandieren kann, ohne das Scrollverhalten zu stören. `getKey` muss stabil sein — dieser Schlüssel bleibt beim Umsortieren erhalten. Setzen Sie `maxHeight`, wenn das übergeordnete Element keine Höhenbegrenzung hat, z. B. innerhalb eines Dialogs |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umschließt jedes direkte Kindelement mit einer Rasterzelle |
| `ContentRoot` | gestyltes `div` | Der typografische Container, in den der Content-Renderer zeichnet |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Dokumentnavigation](#doclayout) mit optionaler kompakter Leiste |

### Inhalte {#content}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Markdown-Renderer, der von den Inhaltsseiten verwendet wird |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Ein einzelnes Emoji aus einem Set, ohne den Datensatz des Pickers zu laden |
| `FlagIcon` | `{ code, … }` | Länderflagge, wie sie von `Field.CountrySelect` verwendet wird |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, das auf ein Icon zurückfällt, wenn die Quelle nicht geladen werden kann |

### Feedback und Overlays {#feedback-and-overlays}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Hinweis direkt im Textfluss statt am Seitenrand. Für Formularfehler siehe die Richtlinie in [Formulare](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar ohne Provider — für Oberflächen, über denen kein `<PrismProvider>` liegt |
| `CustomPopover` | `{ … }` | Das Popover, für das `usePopover()` entwickelt wurde |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Überlappende Avatare mit Überlaufzähler |

### Diagramme {#charts}

| Komponente | Signatur | Beschreibung |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legendenzeilen, die unabhängig von einem Diagramm verwendet werden können |
| `ChartLoading` | `{ sx, className, type }` | Skeleton-Platzhalter in Diagrammform |

### Navigations-Interna {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` und `NavSectionMini`
bilden die Navigations-API und sind oben dokumentiert. Die Bausteine, aus denen sie
zusammengesetzt sind — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — werden
exportiert, damit ein Projekt bei Bedarf eine Navigationsform umsetzen kann, die von
den vier Presets nicht abgedeckt wird. Greifen Sie nur in diesem Fall darauf zurück;
die Presets bringen das Barrierefreiheitsverhalten bereits mit.

### An anderer Stelle {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` und `MapCoverageLayer` haben eine eigene
Seite: [Karten](./maps.md). Die `Field.*`-Eingabekomponenten finden Sie unter [Formulare](./forms.md).

## Forschungsdokumente {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

`@omnitron-dev/prism/components/research` ergänzt einen quellerhaltenden Pfad von Markdown über ein typisiertes Dokument zu React. Importieren Sie `@omnitron-dev/prism/components/research/styles.css` einmalig. Das Modul unterstützt GFM, stabile Unicode-Überschriftenanker, Hinweisboxen (Admonitions), Tabs, KaTeX und strikte Mermaid-Diagramme. `parseResearchMarkdown(source, documentId)` gibt den Dokumentbaum, die Überschriftenstruktur und Diagnosedaten zurück; Knotenattribute behalten ihre Quellpositionen bei.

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

Verwenden Sie `$...$` / `$$...$$` für mathematische Ausdrücke, einen `mermaid`-Codeblock für Diagramme und einen `prism`-Codeblock mit `{"type":"quantity","version":1,"props":{"value":3}}` für ein registriertes Widget. `:::note`, `:::warning` und `:::tabs` mit verschachteltem `:::tab{label="..."}` nutzen die Direktiven-Syntax. Benutzerdefinierte Widgets sind gewöhnliche React-Komponenten im Besitz des Hosts mit expliziter, versionierter Prop-Validierung. Der Quelltext kann weder JavaScript importieren noch Komponenten registrieren oder Berechtigungen erteilen. Registries gehören jeweils zu einem einzelnen Dokument und nicht zu einem prozessweiten Zustand. `TipTapRenderer` stellt zudem `nodeRenderers` und `inheritRegisteredNodes` bereit; bestehende globale Registrierungen bleiben standardmäßig unterstützt, während `ResearchDocument` die Vererbung deaktiviert.

Rohes HTML und nicht unterstützte Konstrukte bleiben inert und erzeugen Quelldiagnosen. Nicht unterstützte Diagramm-Engines behalten ihren Quelltext bei; Pintora wird nicht als Mermaid interpretiert. TeX wird mit deaktiviertem Trust-Modus sowie Expansions- und Größenlimits ausgeführt. Mermaid-Quelltext kann die Renderer-Konfiguration nicht verändern; das gerenderte SVG wird bereinigt und als isoliertes SVG-Bild dargestellt, wobei die Layout-Stile erhalten bleiben, ohne dokumentgesteuertes CSS in die Seite einzufügen. Aktive Elemente und Links werden entfernt; die Bildgrenze des Browsers deaktiviert Scripting und externe Ressourcen. Theme-Wechsel werden serialisiert. Limits für Quelltext, AST, Blöcke und Kanten begrenzen die akzeptierte Eingabe, **nicht die Ausführungszeit**: Mermaid läuft auf dem Main-Thread des Browsers. Widgets im Besitz des Hosts müssen eigenständig die Barrierefreiheits-, Ressourcen-, Netzwerk- und Berechtigungsrichtlinien des Hosts einhalten. Dieser Renderer übernimmt die Darstellung, keine Beweisprüfung und keine Noesis-Semantik. Der Host verwaltet die unveränderliche Revisionsidentität, Digest-Verifizierung, Autorisierung und Veröffentlichung. Unbekannte oder fehlerhafte Blöcke bewahren ihren Quelltext, statt eine erfolgreiche Verifizierung vorzutäuschen.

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

`initialSource` ist bewusst nur ein Anfangswert und kein bei jedem Tastendruck
kontrollierter String. Ersetzen Sie den React-`key`, wenn Sie eine andere Edition
laden oder einen Konflikt explizit auflösen. `onChange` erhält einen synchronen,
unveränderlichen `ResearchSnapshot` (`format`, `blocks`, `getSource()`); ein
Speichervorgang wartet also nicht auf ein verzögertes (debounced) Update.
Persistieren Sie das zurückgegebene Markdown und nicht das interne ProseMirror-JSON.
Der Host ist für Revisionen, Autorisierung, Speicheranfragen, Konflikte und
Kollaboration verantwortlich.

| Prop | Zweck |
| ---- | ----- |
| `initialSource` | Initiales Markdown. Für unveränderte Blöcke bleibt der ursprüngliche Quelltext erhalten. |
| `onChange` | Transaktions-Snapshot; halten Sie den neuesten Snapshot in einer Ref, um ein erneutes Rendern der gesamten Anwendung zu vermeiden. |
| `ref` | `getSnapshot()` und `focus()`. |
| `readOnly` | Sperrt sowohl die Steuerelemente als auch die bearbeitbare Oberfläche. |
| `maxSourceLength` | Längenbegrenzung des Quelltexts in UTF-16-Code-Units, begrenzt durch das globale Limit des Research-Parsers. |
| `labels`, `previewLabels` | Steuerelemente des Editors und gemeinsam genutzte Beschriftungen für die wissenschaftliche Vorschau. |
| `widgets` | Explizite, bereichsgebundene `ResearchWidgets`-Registry. |
| `insertions` | Zusätzliche vom Host bereitgestellte Block-Vorlagen vom Typ `{ id, label, source, keywords? }`. |
| `blockControls` | Zeigt eine kontextuelle Block-Randleiste (Gutter) an (Standardwert `true`). Tastaturbefehle bleiben auch im ausgeblendeten Zustand verfügbar. |
| `className`, `sx` | Theme-kompatible Anpassung der Darstellung. |

Geben Sie `/` in einem leeren Absatz ein, um die Einfügepalette zu öffnen. Überschriften,
Listen, Aufgabenlisten, Code, Inline-Gleichungen und einfache GFM-Tabellen besitzen eine
bearbeitbare Struktur. Blockgleichungen, Diagramme, registrierte Widgets und nicht
unterstützte Syntax bewahren den Quelltext als atomare Blöcke mit einer wissenschaftlichen
Vorschau und einem Quelltext-Dialog. Die kontextuelle Randleiste bietet Einfügeaktionen
sowie ein Blockmenü am jeweils überfahrenen oder ausgewählten Block. Ziehen Sie am Griff,
um Blöcke neu anzuordnen; auf Touch-Geräten verwenden Sie dazu das Menü. Strg/Command +
Alt + Nach-oben/Nach-unten verschiebt den aktuellen Block ohne Zeigergerät. Alle drei
Wege nutzen identitätsbasierte ProseMirror-Transaktionen, weisen veraltete Identitäten
zurück und erhalten die Cursorposition innerhalb eines verschobenen Absatzes. Jede
einzelne Blockoperation bildet einen unabhängigen Rückgängig-Schritt, getrennt von
angrenzenden Texteingaben. Die Beschriftungen `blockMenu` und `dragBlock` sind
lokalisierbar. Für das gesamte Dokument wird nur eine einzige Randleiste gemountet;
wissenschaftliche Inhalte werden nicht in einen zweiten bearbeitbaren DOM-Baum kopiert.
Bearbeitungen des Gesamtdokuments und des Blockquelltexts sind explizite Operationen.
Der Wechsel in den Modus `readOnly` schließt geöffnete Bearbeitungsdialoge und sperrt
Transaktionsbefehle. Nicht unterstützte Tabellen-Spans sowie Operationen, die das Budget
überschreiten, werden abgewiesen und nicht stillschweigend geglättet oder abgeschnitten.

Unberührte Blöcke behalten ihre ursprünglichen Zeilenenden und ihre Syntax bei.
Bearbeitete unterstützte Blöcke werden mit Markdown-Escaping serialisiert. Dies erhebt
**keinen** Anspruch auf exakte Byte-Erhaltung nach jeder Bearbeitung: Eine
HTML-Übertragung über die Zwischenablage kann gewöhnliches Markdown kanonisieren.
Formel-Atome, opaker wissenschaftlicher Quelltext und unterstützte Formatierungen
bleiben erhalten. Referenz-Links, ausgerichtete Tabellen und unbekannte Konstrukte
bleiben als Quelltextblöcke erhalten, anstatt destruktiv angenähert zu werden.
Sitzungs-Block-IDs sind keine stabilen Publikations- oder Zitations-IDs; führen Sie
unveränderliche Editionsidentitäten und Quell-Locators im Datenmodell der Anwendung.

Wissenschaftliche Vorschauen werden in der Nähe des Viewports aktiviert. React rendert
das übergeordnete Dokument nicht bei jeder Transaktion neu; die Serialisierung
unveränderter Blöcke wird pro unveränderlichem ProseMirror-Knoten zwischengespeichert.
Serialisierung und strukturelle Validierung verursachen dennoch Kosten proportional zur
Dokumentgröße, und React-Node-Views sind ebenfalls mit Aufwand verbunden. Messen Sie die
Eingabelatenz im Browser getrennt vom Parsen oder Serialisieren; es wird keine Garantie
für Bearbeitung in konstanter Zeit oder für beliebige Dokumentgrößen gegeben.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

Eine konfigurierbare React-Flow-Oberfläche für typisierte Wissensrelationen. Das
Datenmodell ist unabhängig von den React-Flow-Knotenkoordinaten. Eine Relation ist ein
eigenständiger Knoten mit geordneten, benannten Eingabe- und Ausgabe-Vorkommen; sie
wird nicht in zusammenhanglose paarweise Kanten verflacht.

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

Die Komponente zertifiziert die Relation nicht. Der Host legt fest, ob es sich um eine
Zitation, Hypothese, Herleitung oder eine andere Relation handelt. Mehrfach vorkommende
Beteiligte in unterschiedlichen Rollen bleiben erhalten, und Zyklen sind zulässig. Die
Eingabevalidierung weist doppelte Identitäten und ungültige Referenzen zurück.
Entitäts- und Relations-IDs besitzen unabhängige Namespaces.

| Prop | Zweck |
| ---- | ----- |
| `data` | `KnowledgeGraphData` mit Entitäten und Relationen. |
| `visibleBudget` | Maximale Anzahl sichtbarer Entitäts- und Relationsknoten; Standardwert 300. |
| `labels` | Lokalisierte Steuerelemente, Anleitungen und Diagnosen. |
| `onSelect` | Auswahl einer Entität oder Relation, einschließlich des Aufhebens der Auswahl. |
| `layout` | Vom Host bereitgestellte Koordinaten für eine `KnowledgeProjection`. |
| `onLayoutChange` | Visuelle Koordinaten nach einem Drag-Vorgang; keine semantische Graph-Mutation. |
| `renderDetails` | Host-Inspektor für das ausgewählte Objekt. |
| `height` | Höhe der Karte, Standardwert 560px. |
| `edgeLabelGap` | Minimaler Abstand im Canvas-Koordinatenraum zwischen gemessenen Rollenbeschriftungen und Knoten; Standardwert 8. |
| `edgeLabelMaxWidth` | Maximale Beschriftungsbreite vor dem Zeilenumbruch in Canvas-Einheiten; Standardwert 240. |
| `className`, `sx` | Styling und Theme-Integration. |

Der durchsuchbare Index und die Karte teilen sich die aktuelle Auswahl. Das
Steuerelement zum Erweitern öffnet einen barrierefreien Vollbild-Arbeitsbereich unter
Beibehaltung von Auswahl und Layout; mit Escape wird er geschlossen. Per Tastatur
bedienbare Index-Steuerelemente und eine Listenansicht bieten Alternativen zur
räumlichen Navigation. Eine begrenzte Nachbarschaft nimmt eine Relation nur zusammen mit
allen ihren Endpunkten auf. Die Benutzeroberfläche meldet ausgelassene Relationen
explizit. Ein großer Graph startet mit einem Index, aus dem Sie eine Nachbarschaft
auswählen; eine in dieser Ansicht fehlende Kante bedeutet nicht, dass keine Beziehung
existiert. Übergeben Sie ausschließlich autorisierte Daten: Dieses Darstellungsbudget ist
weder eine Zugriffskontrolle noch ein Speicherlimit oder ein Ersatz für serverseitige
Paginierung. Das Standardraster ist ein deterministisches Startlayout und keine kausale
Ordnung. Verwenden Sie `entityNodeId` und `relationNodeId`, wenn Sie Koordinaten übergeben.

Rollenbeschriftungen teilen sich eine gemeinsame, vermessene Platzierungsebene. Jedes
geordnete Vorkommen behält seinen vollständigen Text und seine Identität, einschließlich
mehrfach beteiligter Entitäten. Prism misst die gerenderte Beschriftungsbox, bricht
lange Rollennamen um und platziert die Boxen frei von anderen Beschriftungen und Knoten.
Verschobene Beschriftungen erhalten eine gepunktete Führungslinie zum Mittelpunkt ihres
eigenen Pfads. Die Platzierung ist für die gemessene Geometrie deterministisch; sie
erhebt keinen Anspruch auf ein global minimales Layout und kodiert keine semantische
Priorität über die Position.

Die Komponente berechnet die Platzierung neu, sobald sich Pfade, Texte, Schriftarten
oder Knotenabmessungen ändern. Verschieben (Pan) und Zoomen transformieren dieselbe
Weltgeometrie. Die Einpassen-Funktion berücksichtigt auch Beschriftungen außerhalb der
Knotengrenzen; nachfolgende Bearbeitungen erhalten den aktuellen Viewport. Alle
zugelassenen Kanten bleiben gemountet, sodass Viewport-Culling weder stillschweigend
Rollen verwerfen noch deren Platzierung verändern kann. `visibleBudget` begrenzt
weiterhin die zugelassene Inzidenzprojektion. Wählen Sie eine Linie aus, um deren
Relation sowie die vollständige geordnete Port-Liste zu inspizieren; der durchsuchbare
Index bleibt als Tastatur-Alternative verfügbar.

### Engine-Auswahl und Funktionsumfang {#engine-choices-and-scope}

Der wissenschaftliche Editor erweitert den bestehenden Tiptap/ProseMirror-Stack und
vermeidet so ein zweites, inkompatibles Dokumentmodell. BlockNote bietet ein
vorgefertigtes Block-Erlebnis auf ProseMirror-Basis; Lexical stellt ein anderes
Editor-State- und Plugin-System bereit; Slate/Plate, Milkdown, Editor.js und Quill
verfolgen jeweils andere Integrationsverträge. Keine dieser Alternativen ist für diesen
Workload automatisch schneller. Der gewählte Weg vereint das hosteigene MUI-Design von
Prism, die Markdown-Erhaltung und das wissenschaftliche Rendering unter einem
einheitlichen Vertrag. Der
[Performance-Leitfaden](https://tiptap.dev/docs/guides/performance) von Tiptap diente als
Grundlage für Transaktions-Subscriptions und isoliertes React-Rendering.

Für inspizierbare, interaktive Relationsdiagramme kommt React Flow zum Einsatz. Dessen
[Performance-Leitfaden](https://reactflow.dev/learn/advanced-use/performance)
bildet die Basis für stabile Knotenkomponenten, memoisierte Projektionen und begrenzte
Ansichten. Canvas- oder WebGL-Renderer wie Cytoscape oder Sigma bleiben nach Messung der
tatsächlichen Skalierung mögliche Optionen auf Host-Ebene für aggregierte Übersichten.
Die aktuelle Komponente ist weder eine unbegrenzte Canvas für Millionen von Knoten noch
eine Engine für semantisches Schließen. Beide Komponenten unterstützen anwendungseigene
Beschriftungen, Daten, Richtlinien und Erweiterungs-Registries; keine von beiden setzt
ein bestimmtes Domänen-Backend voraus.

Der Prism-Research-Editor ist eine eigenständig implementierte Oberfläche auf dem
offenen Tiptap/ProseMirror-Kern. Er enthält nicht die kostenpflichtige
Tiptap-Notion-Vorlage. Der Stil der Blockinteraktion ist weder ein Speicherformat noch
ein Beweismodell. Echtzeit-Kollaboration, dauerhafte Block-Identitäten,
Offline-Entwürfe, semantische Noesis-Befehle und Beweisprüfung erfordern explizite
Host-Protokolle und werden durch die Block-Steuerelemente nicht impliziert. Die
Browser-Abnahmesuite prüft echtes Ziehen, Tastaturnavigation, schmale dunkle Layouts,
Barrierefreiheit und exakte serialisierte Quell-Snapshots. Ein separates Tippmuster mit
2000 Blöcken misst die Laufzeiten von beforeinput bis zum Animation-Frame; dabei handelt
es sich um lokale Diagnosemessungen, nicht um Feld-INP-Werte oder einen Anspruch auf den
schnellsten Editor.

## Opt-in-Komponentenimporte {#opt-in-component-imports}

Console importiert ihre Komponenten über dedizierte Paket-Einstiegspunkte. Jeder Einstiegspunkt enthält im veröffentlichten Build sowohl JavaScript als auch Deklarationen, sodass Anwendungen Navigation, Feedback und Datentabellen nutzen können, ohne Karten oder Rich-Text-Editoren laden zu müssen.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Die folgenden Komponentengruppen lassen sich unabhängig voneinander importieren:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Verwenden Sie `@omnitron-dev/prism/core` für `PrismProvider` und die zugehörigen Core-Hooks, `@omnitron-dev/prism/layouts` für die Layout-Komposition, `@omnitron-dev/prism/state` für Stores und `@omnitron-dev/prism/auth` für Guards. Karten und Editoren behalten ihre bestehenden expliziten Subpfade und können gezielt nur auf den Routen geladen werden, die sie benötigen. Das Root-Barrel bleibt kompatibel, aber Opt-in-Importe geben Konsumenten eine präzisere Kontrolle über ihren Abhängigkeitsgraphen.

## Siehe auch {#see-also}

- [Blöcke](./blocks.md) — ganzseitige Kompositionen aus Komponenten
- [Layouts](./layouts.md) — Shell-Komponenten
- [Formulare](./forms.md) — `<Field>` + schemagesteuerte Formulare
- [Hooks-Katalog](./hooks-catalog.md) — über 25 React-Hooks
- [Theme](./theme.md) — Farben, Typografie, Dark Mode
