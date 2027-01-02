---
id: "frontend/prism/components"
slug: "/docs/frontend/prism/components"
sidebar_position: 2
title: Components catalog
description: Per-component reference for the widgets in Prism.
---

# Components catalog

Choose a task, try the example and open **Source code** to inspect the TypeScript.
The reference remains available with JavaScript disabled.

| Task | Go to |
| --- | --- |
| Explain an error or show progress | [Status and feedback](#status--feedback) |
| Offer a reload without losing a draft | [Update notices](#update-notices) |
| Present records | [Data display](#data-display) |
| Move between screens | [Navigation](#navigation) |
| Collect input | [Forms](#input--form) |
| Arrange a page | [Layout utilities](#layout--utility) or [page layouts](./layouts.md) |
| Assemble a document workspace | [Document layout](#doclayout) or [research workspaces](./research.md) |

Use [blocks](./blocks.md) for complete screen sections.
Check [imports](#per-component-subpaths) and [keyboard behavior](#accessibility--across-the-catalog)
before integrating a component.

## Status & feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

This sample starts in a valid state. Select **Show validation error** to inspect
`FormAlert`; the message belongs to this example.

<PrismExample example="alert" hydrate="visible" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Drives icon + colour |
| `title` | `ReactNode` | — | Bold leading line |
| `onClose` | `() => void` | — | Dismiss callback (renders the dismiss button only when `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Visual weight |
| `icon` | `ReactNode \| false` | (derived) | Override (or `false` to hide) |
| `closable` | `boolean` | `false` | Show the dismiss button (required for `onClose` to render a button) |

**`<FormAlert>`** is the canonical surface for **inline** form
errors — toast/snackbar is reserved for transient background
events. It defaults to `severity="error"`; pass the message as
**children** (there is no `error` prop). When `autoScroll` is enabled, it
respects `prefers-reduced-motion: reduce` (using `behavior: 'instant'` instead
of `'smooth'`). Pair with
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

### Update notices {#update-notices}

Keep the editor mounted when a new build arrives. Create one monitor per
application and render its notice above the router. The reader belongs to
your application. In this example the server publishes `{ "version": "…" }`
at `/build.json` and the HTML contains a matching `<meta name="build">`.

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

The reader above only compares build IDs. For maintenance, use a trusted
status endpoint that explicitly authorizes or ends the hold. Decide how to
display each state before enabling a blocking response.

| Snapshot | What the user sees | When it changes |
| --- | --- | --- |
| `current` | No notice | Also the initial server snapshot, before the first read. |
| `scheduled` | A nonblocking announcement | Optional `checkAt` in epoch milliseconds asks for another read. Reaching it cannot start a hold. |
| `holding` | A modal with a required `title` | A verified status or `updates.hold(data)` after an authenticated maintenance refusal. |
| `unconfirmed` | The blocking notice stays open | A read failed or connectivity was lost while holding. Offer `updates.refresh()`. |
| `available` / `load-error` | A nonblocking notice with the action you supply | A different build or a Vite preload error. A resource error alone cannot prove an update. |

`useUpdateMonitor` starts and releases the observer with its component.
The default intervals are 60 seconds normally and 5 seconds while blocked.
Reads time out after 5 seconds. Hidden or offline tabs stop polling and
check again on return. A failed read alone cannot clear a hold. Keep the
form mounted behind the modal. Escape and backdrop clicks cannot dismiss
it. The monitor never reloads the tab or retries a user operation.
To initialize the monitor in an early bootstrap module or server-neutral code
without pulling in React or MUI, import `createUpdateMonitor` (and its types
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
from `@omnitron-dev/prism/update-monitor` — it exports the exact same factory
as `@omnitron-dev/prism/components/alert` while keeping `useUpdateMonitor` and
`UpdateNotice` inside the UI entry.
See how [Console handles a failed route](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` also exports `<NotificationCenter>`, a
keyboard-accessible notifications dialog used by Console and collaborative
research workspaces. Opening the dialog never marks items read automatically;
the host supplies the authorized, paginated `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` filter state, `onOpenItem`, `onMarkRead` and
optional `onMarkAllRead` callbacks.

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

<PrismExample example="snackbar" hydrate="visible" />

Transient global notifications. `<PrismProvider>` does **not** mount a
snackbar host automatically — wrap your app with `<SnackbarProvider>` (from
`@omnitron-dev/prism/components/snackbar` or `@omnitron-dev/prism`) before
calling `useSnackbar()`:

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

| Prop | Type | Default |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` also exposes `success` / `error` / `warning` /
`info` / `close` shortcuts. Configure `defaultDuration`, `defaultPosition`
and `sx` on `<SnackbarProvider>` (`maxSnackbars` is declared on the props type
for compatibility but ignored at runtime: at most one snackbar is rendered at a
time, and each `show()` replaces the current one).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" />

`<ConfirmDialog>` is a controlled component — thread `open` /
`onClose` / `onConfirm` (there is no `useConfirmDialog` hook):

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

`onConfirm` may be async — pass `loading` to show a spinner
while it resolves. Internally `<ConfirmDialog>` guards both `onConfirm` and
`onClose` with a synchronous `acting` ref so rapid double-clicks or re-entrant
callbacks are ignored before React commits disabled state, suppresses held
`Enter` repeats (`event.repeat`) on `DialogActions`, and moves focus onto
`[role="dialog"]` in `useLayoutEffect` whenever `open && loading` disables a
focused action button — or when `disabled` revokes confirmation while **Confirm**
has focus (leaving **Cancel** focused if **Cancel** had focus) — so focus never
drops to `document.body` (keeping `Escape` trapped inside the dialog even on
immediate rejection or mid-review permission changes). A `<DeleteDialog>` preset is also exported. Pass
`mobileSheet` (default `false`) on `<ConfirmDialog>` or `<DeleteDialog>` — or
apply the exported `mobileDialogSheetSx` helper from
`@omnitron-dev/prism/components/confirm-dialog` onto a custom MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — to render a bottom sheet
below `sm` (up to `90dvh`, safe-area and `env(keyboard-inset-height)` aware,
scrollable content and wrapping actions) while leaving desktop, `fullScreen`
and `scroll="body"` unchanged.

For long operational reviews where the title and decision buttons must remain
visible while scrolling evidence, `@omnitron-dev/prism/components/confirm-dialog`
also exports `<ReviewDialog>`:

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

Omit `onClose` while a review cannot safely be dismissed; focus returns to the
trigger after exit via `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Standard MUI tooltip with Prism theme integration. Wrap a
single child element (not a fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" />

Full-viewport loading bar — typical use is the Suspense fallback:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Pass `portal` to render through a portal, or override the
progress indicator via `slots.progress` / `slotProps.progress`.
`SplashScreen` (branded full-screen) and `Spinner` (inline) are
also exported.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" />

Animated placeholder while data loads.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` wraps MUI's Skeleton (`variant`: `text` /
`circular` / `rectangular`). For composite placeholders use the
dedicated `<CardSkeleton>` and `<TableSkeleton>` exports.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" />

Friendly empty-state card. Use on every list that may be empty.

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

`illustration` and `icon` both take a `ReactNode` (there are no
built-in named illustrations). `icon` is rendered inside a
circular coloured wrapper; `illustration` is rendered as-is.
`SearchEmptyContent` and `LoadingEmptyContent` are preset
variants.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" />

`fallback` receives a single `FallbackProps` object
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

Catches synchronous render errors. Doesn't catch async / event-
handler errors — those go through global window error handlers.
Omit `fallback` to use the built-in error screen (with dev-mode
stack details).

Place a route boundary around the outlet and keep persistent editors
outside it. If a new `resetKeys` value causes the failure, the boundary
shows the fallback once. A subsequent change to the keys resets an
already visible fallback. This prevents retrying the failed route during
the same update.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" />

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

Linear and circular variants; determinate and indeterminate
modes. (There is no single `<Progress>` export — pick the
specific component.)

`CountdownRing` counts down to a **deadline** (`Date` or ISO
string), not for a duration: it survives a remount and a
backgrounded tab, both of which a duration timer gets wrong.
`totalMs` is only the denominator for the filled fraction — omit
it and the ring starts full. It switches to `warningColor` below
`warningThresholdMs` and to `expiredColor` past the deadline.

## Data display {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" />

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

`StatCard` takes `label` and `value` (both required), plus
`change` (a percentage, rendered with direction), `icon`,
`color`, `subtitle` and `loading`. It extends
`Omit<CardProps, 'children'>`, so `title` is a valid prop —
inherited from `Card` — but it is the *card header*, not the
stat. A tile given `title` and `total` renders a header with an
empty stat below it, which is why the wrong pair does not look
broken at a glance. On narrow containers, `StatCard` uses an inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
when `icon` is provided): the text column wraps cleanly (`minWidth: 0`,
`overflowWrap: 'anywhere'`), loading skeletons cap at `maxWidth: '100%'`, and
the decorative `icon` wrapper (`aria-hidden="true"`) hides automatically below
`10rem`.

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Visual weight |
| `title` | `ReactNode` | — | Card header title |
| `subheader` | `ReactNode` | — | Card header subtitle |
| `headerAction` | `ReactNode` | — | Top-right header slot |
| `actions` | `ReactNode` | — | Footer actions row |
| `disablePadding` | `boolean` | `false` | Drop content padding |

Card extends MUI's `Card`, so MUI props (`onClick`, `elevation`,
`sx`, …) pass through. `CardSection` and `StatCard` are also
exported. Cards are typically arranged in a `<Grid>` — `<Card>`
itself doesn't handle layout.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | Image URL; falls back to initials |
| `name` | `string` | — | Used for initials + alt text |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Status indicator dot |
| `badge` | `ReactNode` | — | Corner badge (e.g. count) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

The fallback is **deterministic** — same name always produces
the same colour + initials, so users are visually identifiable
even without photos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" />

`<Badge>` wraps MUI Badge (use `badgeContent` / `variant="dot"`).
For a count overlay, the `<CountBadge>` helper (with `count` /
`max`) is more ergonomic; `<StatusDot>` renders a standalone
status dot:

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

`max` caps the display value with a `+` suffix (`99+`);
`variant="dot"` shows a colour dot without a number.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" />

The low-level table. For most app tables, prefer
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) or
`<AdminDataTable>` (re-exported from `components/admin-filters`)
which add filtering, sorting, pagination, row actions.

`<Table>` is config-driven — pass `columns` + `data` (it is not
a MUI-style composition of `<TableRow>` / `<TableCell>`):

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

From Prism 0.4.13, set `rowHeader: true` on the column that identifies each record. Its cells become native row headers, so a screen reader can identify the record while reading a measurement in another column.
The component also supports `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — rendering one labelled
`<tbody>` per group on the current page with non-selectable `data-group-header`
rows skipped by `TableViewport` arrow-key navigation and excluded from
pagination counts while preserving original page indices in row callbacks),
and `loading` props (see `TableProps`). Both `Table` and `AdminDataTable` use a
bounded, keyboard-focusable `TableViewport` with a localisable `scrollLabel`.
Pagination remains outside the scroll region and adapts to the container width
(hiding the rows-per-page selector when `onRowsPerPageChange` is omitted,
deduplicating the active page size, and resetting the pagination menu's roving
focus on reopen);
`maxHeight` limits the rows. Sticky header cells use an opaque theme surface.
Rows with `onRowClick` accept non-repeating `Enter` and `Space` when the row
itself is focused (ignoring held-key `event.repeat`); keyboard events from
nested interactive controls (including `[role="combobox"]` and `[role="option"]`)
retain their original behavior.

Use `TableColumn.minWidth` or the table’s `sx` for readable columns.
`AdminDataTable` accepts `minWidth` for the table and `ColumnDef.minWidth` for
individual columns. For a composed MUI table, reuse the same viewport directly:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Keep pagination outside `TableViewport`. It supplies the scroll region, not row
data, sorting or a second pagination implementation.

For shared-range numeric comparisons where screen-reader users and sighted
readers need exact values alongside visual markers, `@omnitron-dev/prism/components/table`
(also re-exported from `@omnitron-dev/prism/components` and the root) exports
`ComparisonScale` (with `ComparisonScaleProps` and `ComparisonScaleRow`):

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

`ComparisonScale` renders a native `<table>` with row headers, a decorative
SVG dot-plot track (`aria-hidden="true"`), and `<bdi>` values. Each row uses
one of four distinct marker shapes (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` renders at the start of the range, `null` renders `missingLabel` (default
`'—'`) with no marker, and invalid bounds, duplicate IDs, unsupported shapes or
out-of-range values throw `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (also
re-exported from `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` and `@omnitron-dev/prism`) provides a
server-paginated, sortable, selectable administrative table built on
`TableViewport` with explicit read-state separation so stale rows and premature
totals never leak across query or authorization changes.

| State | Props | Rendered behavior |
| --- | --- | --- |
| First read or scope change | `loading={true}` (takes precedence over `refreshing`) | Sets `aria-busy="true"` on the table, renders a `role="status"` label (`loadingLabel`, default `'Loading data…'`) outside the busy table, shows `aria-hidden` skeleton rows, and hides previous rows, `loadError`, `renderExpanded`, `bulkActions` and `TablePagination` (suppressing premature `0–0 of 0` totals). |
| Same authorized page refreshing | `refreshing={true}` with confirmed `data` (`loading={false}`) | Sets `aria-busy="true"`, announces `refreshingLabel` (default `'Refreshing data…'`, wrapping cleanly on narrow viewports) outside the table, keeps current rows and range visible read-only, disables sorting, selection, `TableViewport` keyboard navigation and pagination (dismissing any open portalled rows-per-page menu immediately via `<TablePagination key={busy ? 'pending' : 'ready'}>`), hides `bulkActions` and partial `loadError`, sets `inert` on `<tbody>`, renders expanded detail rows as flat sibling `<TableRow key="detail:...">` elements (so expanding, collapsing or sorting rows preserves focused controls and unsaved edits without remounting the primary row), parks keyboard focus from a keyed row, expanded keyed detail row (`rowKey` or `row.id != null` / `data-keyed`, keeping interactive rows at `tabIndex={-1}`), disabled header control (`<StyledTableHead>`), or disappearing bulk action onto `TableViewport` (`[role="region"]`) — while leaving focus restoration to portalled dialogs opened from bulk actions — and restores focus to that exact DOM node after a clean refresh (cancelling restoration on pagination/sort changes, user interaction or a missing row), and blocks pointer, click, change, submit and keyboard activation from **React portals** inside cells or expanded rows (leaving `Tab` and `Escape` active for focus movement and dismissal). |
| Refresh with no usable rows | `refreshing={true}` with `data={[]}` | Renders `refreshingLabel` status and `aria-hidden` skeletons only; hides `emptyMessage`, `loadError`, pagination and `Previous page`. |
| Confirmed empty query | `data={[]}`, `total={0}`, `!loading && !refreshing`, no `loadError` | Renders `<EmptyIcon />` and `emptyMessage` (`role="status"`), with no pagination range and non-interactive plain sort headers. |
| Empty later page | `data={[]}`, `total > 0`, `!loading && !refreshing`, no `loadError` | Announces `paginationLabels.emptyPage` (default `'No rows on this page'`) and renders a focusable `Previous page` button (`paginationLabels.previousPage`) when `page > 0` without a misleading range. |
| Read failed | Non-empty `loadError`, `!loading && !refreshing` | With `data={[]}`: displays `loadErrorLabels.empty` (`'Could not load this data'`) + error detail, suppresses `emptyMessage` and pagination, and keeps `Previous page` enabled when `page > 0`. With `data.length > 0`: renders a warning banner (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) above existing rows. |

`AdminDataTable` holds no internal cache of previous pages. Pass `viewportRef`
(`Ref<HTMLDivElement>`) to reference the persistent `TableViewport` scroll
region (excluding pagination) across loading, refresh, empty and error states —
for example, as an overlay `fallbackFocusRef` when an opening row leaves the
table while a detail drawer is open. Inside a horizontally scrollable
`TableViewport`, `:focus-visible` controls (`button`, `a[href]`,
`[role="button"]`) whose box or focus ring is clipped at either horizontal edge
scroll into view horizontally (`behavior: 'instant'`, in both LTR and RTL)
without scrolling the page or moving focus again (skipped during programmatic
refresh focus restoration). Its bulk-action toolbar uses flex wrapping with
`marginInlineEnd: 'auto'` on the selected count and `scrollMarginBlock: '6px'`
on bulk-bar and pagination controls so bulk actions wrap cleanly in
LTR and RTL at `320px` and 200% text size without clipping focus rings, and
clearing selection, deleting all rows or refreshing returns focus from a removed
bulk button to `TableViewport` unless focus moved elsewhere. Its
pagination control hides the page-size selector when `onPageSizeChange` is omitted,
deduplicates the active `pageSize`, resets menu focus on reopen, dismisses open
page-size menus if a read interrupts them, parks keyboard-initiated pagination
focus onto `TableViewport` while `busy`/`loading`, and restores focus to the
matching pagination button once the requested page arrives (or to the empty-page
**Previous page** button when a later page becomes empty). Opt into
`refreshing` **only** when the authenticated user, permissions, workspace,
filters, sort and page are unchanged. Whenever any of those change, clear
previous `data`, `total`, `selectedKeys`, open row menus and `loadError`, set
`loading={true}`, and discard late replies from superseded requests.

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

<PrismExample example="chart" deferred="true" hydrate="visible" />

ApexCharts wrapper with theme-aware defaults.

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

`useChart` merges your overrides into Prism-themed defaults
(colours, gridlines, tooltips, fonts). Always go through it
rather than passing raw ApexCharts options — keeps theming
consistent.

The standalone `components/chart` entry keeps charts out of an application's main
component barrel. The plotting library loads lazily. Numeric heights reserve the
plot's space during loading; the wrapper can shrink inside flex/grid workspaces.
Tooltips and legends inherit the active theme, including custom CSS-variable
prefixes. `prefers-reduced-motion` disables animations even if a caller enables them.

For operational time series, use straight lines, explicit units and local/UTC time
labels. `ChartSeries` accepts `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` and
`Array<{ x: string | number; y: [number, number] | null }>` (for `rangeBar` and
`rangeArea` intervals, while top-level `number[]` stays numeric for pie/donut
charts). Use `null` (`y: null`) for missing samples; do not substitute zero or connect
long gaps. Provide an accessible name (`role="img"`, `aria-label`) and a tabular
alternative when exact values matter. Selection controls should be ordinary
keyboard-operable buttons outside the image. `ChartLegends` wraps long labels.

Supported `type` values: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (There is no `column` type — use `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" />

Slides are passed as **children** (not a `slides` array prop):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Type | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` (slides) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" />

Drive open/index state with `useLightbox`, then spread
`getLightboxProps()` onto `<Lightbox>` (which takes a `slides`
array). There is no `controller` prop:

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

Keyboard navigation (arrows, Esc), zoom controls, thumbnails,
counter, optional download/share buttons.

### Map point picker {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" />

Choose a point on the local GeoJSON layer, pan the map, or clear the selection. The example runs with the packaged map worker and its own data.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" />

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

Adds: aspect-ratio container via `ratio` (no layout shift),
fallback on error (`fallbackSrc` URL or a `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, rendered even when
showing `fallback` or when `src`/`srcSet` are empty),
lazy-load by default (disable with `disableLazy`), and an
optional loading `placeholder`. (`ratio` is the prop name — not
`aspectRatio`.) Source updates (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) advance an internal render generation that remounts the
underlying `<img>` synchronously and ignores stale `onLoad`/`onError` callbacks
from superseded requests, avoiding stale-pixel flashes across rapid `A → B → A`
transitions.

For interactive avatar or banner upload/change surfaces, import `<ImageAction>`
(alongside `Image` and `ImageWithDefault`) from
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

`ImageAction` wraps `<Image>` in one accessible `ButtonBase` with a centered
`CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); keep any remove action as
a sibling button rather than nesting interactive elements inside it.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" />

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

Each tag is `{ id, name, slug, postCount, … }`; the cloud sizes
tags proportional to `postCount`. `variant="list"` renders a
ranked list instead. `onTagClick` receives the full tag object.

## Navigation {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" />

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

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | The crumb trail |
| `heading` | `string` | — | Page heading above the crumbs |
| `activeLast` | `boolean` | `false` | Keep the last crumb clickable |
| `backHref` | `string` | — | Shows a back arrow before the heading |
| `action` | `ReactNode` | — | Right-side action slot |
| `linkComponent` | `ElementType` | — | Router `Link` for client-side nav |

Pass `linkComponent` (e.g. react-router's `Link`) to keep
breadcrumb links client-side. Give ancestor items real destinations and leave the current page without an `href`. The current page is announced with `aria-current="page"`. Back, breadcrumb and collapsed overflow links enforce at least a `24 × 24` px interactive target size. This site includes the Prism correction that keeps both levels readable in the active theme before hydration.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" />

Dropdown menu. Pairs with `<IconButton>` or any trigger:

`<Menu>` is config-driven — pass `items` (a `MenuItemDef[]`), and
drive open/anchor state with the `useMenu` hook. There are no
`<MenuItem>` / `<MenuDivider>` child components:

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

Item shape: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
A `<ContextMenu>` variant is also exported for right-click menus.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" />

Multi-column dropdown for sites with deep navigation. It is
config-driven — pass a `data` array (there is no `<MegaMenuColumn>`
child component). Use `MegaMenu` (auto), or the explicit
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`
variants:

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

<PrismExample example="nav-card" hydrate="visible" />

Compact cards for navigation hubs. `<NavCard>` navigates via
`to` + `linkComponent` (not `href`); `icon` is a `ReactNode`.
`<NavCardGrid>` auto-wraps based on `minTileWidth` (not a fixed
`columns` count):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" />

Sidebar navigation builder. The `<DashboardLayout>` uses this
internally; you can use it standalone:

Driven by a `data` prop — an array of sections, each with an
optional `subheader` and an `items` array (active state is
derived from the router automatically):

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

Pass React icon elements directly, or pass string icon keys together with a
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` map (without
`render.navIcon`, string keys render as literal text).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
are the explicit layout variants.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" />

Top-of-page loading bar — shows during route transitions. Feed
it the current `pathname` (and optionally `search`) from the
router; it completes when those change:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (default 100ms) avoids flashing on fast transitions.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" />

`<Stepper>` is config-driven — pass a `steps` array (there is no
separate `<Step>` component):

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

Horizontal by default; pass `orientation="vertical"` for a side
stepper. `StepperActions` + `useStepper` cover next/back/reset
wiring.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" />

There is no separate `<Tab>` component. Either pass a `tabs`
array of `{ value, label, content }`, or compose `<TabPanel>`
children — `<Tabs>` builds the tab strip from each panel's
`value` / `label` and renders the active one. `onChange`
receives the new value directly.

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

The `useTabs` hook manages active-value state for you when you
need it outside the component. Prism's `MuiTab` theme overrides apply an inset
keyboard focus outline (`outlineOffset: -4`) on `:focus-visible` /
`.Mui-focusVisible` so focus rings stay unclipped inside scrollable tab strips
(`.MuiTabs-scroller`) at both edges without altering hit targets.

Uncontrolled tabs select an enabled item. If every item is disabled, there is no
active panel. Controlled tabs whose `value` is missing or disabled also leave all
inline panels inactive. For a read-only preview or a view waiting for hydration,
keep the selection in controlled `value` and `onChange` state while rendering
the initial content outside the disabled tab strip (or via an external `panelId`);
enabling the tabs then activates that selection. Pass `panelId` on a `TabItem` to link a tab to an external panel when
`content` is omitted, and set `compactBelow` (`Breakpoint | number`) to measure
the tab strip's flex slot (excluding `action`) via `ResizeObserver` and switch
to a `NativeSelect` below the threshold — transferring focus cleanly on mode
flip, preserving selection without firing `onChange`, and switching panel roles
to `role="region"` (closable tabs remain tabs at all widths).

For individually closable tabs, set `closable: true` on each item and supply
`onClose(value)`. The close icon is part of that tab, and **Delete** requests
closure when the tab has focus. Clicking close does not select an inactive tab.
`closeDisabled` suspends closure while leaving selection available;
`closeLabel` supplies a localized accessible name. The same options work on
`TabPanel` children. Closure is a request: the caller owns confirmation and
removal, plus selection in controlled mode. Focus moves to the next available
tab after removal, or the preceding tab when closing the last one — only if
focus remained on the closing tab or `document.body`. Moving focus elsewhere
(or cancelling a deferred close) cancels pending tab focus restoration so a
later removal never steals focus. When all tabs
are removed, the caller should focus its creation control or another logical
next action. Default tabs remain non-closable.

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

<PrismExample example="scroll-spy" hydrate="visible" />

Wrap content in `<ScrollSpyProvider>`, mark each tracked region
with `<ScrollSpySection id="…">`, and read the in-view section
from the `useScrollSpy()` hook (`activeId`) to drive your own
nav. There is no all-in-one `<ScrollSpy items={…}>` nav widget:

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

Tracks which section is in view via `activeId`. Used by docs
pages.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" />

Scrolls the window back to the top whenever the route changes —
pass the current `pathname` from the router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(This resets scroll on navigation — it is not a floating
"scroll to top" button. For that, see the `useBackToTop` hook.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Cross-browser styling of native scrolling. On a fine pointer, the thumb is
transparent while idle and appears on container hover or keyboard focus inside.
Visibility does not change the scrollport's size. Touch input and forced-colors
mode keep native controls discoverable.

`autoHide` defaults to `true`; set `autoHide={false}` for a persistent thumb.
`hideScrollbar` still explicitly hides the bar while preserving scrolling.
The shared CSS baseline gives nested overflow regions the same behaviour.

## Input & form {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" />

`Field` is a **namespace** of react-hook-form-integrated inputs —
you use `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
not a single polymorphic `<Field>` element. Each field reads from
the surrounding react-hook-form `FormProvider` by `name`:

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

Available members include `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, and more.

Each text field extends MUI's `TextField` props plus:

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `name` | `string` | Maps to the react-hook-form field (required) |
| `rules` | `RegisterOptions` | Per-field react-hook-form validation rules |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Inherited from MUI `TextField` |

When you wrap the form in [`<SchemaProvider>`](./forms.md), Zod
schema messages flow into the fields (i18n-aware); `rules`
overrides per field.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" />

A small status/category chip (not an HTML form `<label>`). Use
`color` + `variant` for status pills; `StatusLabel` and
`BooleanLabel` are presets:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

The isolated entry is `@omnitron-dev/prism/components/label`. Variants are
`soft` (default), `filled`, `outlined` and `inverted`. Colored soft labels
measure contrast against their translucent fill composited over the theme's
paper surface, rather than the paper color alone. They select a tone with at
least 4.5:1 contrast for small text, using Prism's extended tonal scale when
needed. This also handles presets with inverted dark-mode tonal roles. Inverted
labels use their white surface for the comparison.

Colors remain bound to the theme's CSS variables and custom prefix. Plain MUI
palettes without a suitable tone, or brand colors that can only be resolved by
the browser, fall back to semantic text. `sx` can override the presentation;
when changing the surface or text color, check the resulting contrast. Keep a
written state alongside color and use legible text sizes inside scaled
visualizations.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" />

Debounced search input with a clear button:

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

When `debounce > 0`, `onChange` fires that many ms after the
user stops typing (it receives the raw string) — saves you
wiring `useDebounce` per call site. A clear button is
built in. `aria-label` names the input independently of its placeholder;
`clearTooltip` names the clear button.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" />

`<DateRangePicker>` is a dialog driven by the
`useDateRangePicker` hook — spread the hook's return onto it
(dates are Day.js values):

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

`variant` is `'input'` (default) or `'calendar'`; pass
`translations` to localise the dialog (including `loading`, `loadError` and
`retry` for the on-demand `@mui/x-date-pickers` bundle that loads when the
dialog first opens — Escape and Cancel stay enabled while loading, Apply waits
until fields load and validate, and a load failure displays a `role="alert"`
banner with a Retry control). A `<DateRangeInput>` (the
two-field inline form, opening the dialog on Enter or Space and syncing external
`startDate`/`endDate` updates even while loading) is also exported.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" />

For "how long" inputs (TTLs, timeouts). The value is a duration
**in seconds** (`null` = permanent/indefinite):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` receives a `number | null` (seconds). Custom amounts require a whole
number in `1..9999` (`/^\d+$/`); empty, zero, negative, decimal, scientific or
out-of-range drafts stay invalid without emitting `onChange` — neither blurring
nor changing the time unit revives a stale valid value. Invalid drafts render a
visible `role="alert"` message linked via `aria-describedby`, set native
constraint validity via `setCustomValidity` (blocking form submission on
`Enter`), and notify `onValidityChange?: (valid: boolean) => void` synchronously
so parent forms and dialogs can disable confirmation while `false`. Echoed
parent updates keep custom mode editable even when the seconds match a preset,
while an external `value` change replaces the draft without rounding
unrepresentable values (for example, `1.5` hours displays `1.5` and reports
`onValidityChange(false)` until corrected or replaced by a preset).

The unit selector uses Prism's focus-resetting `Select` (so cancelling with
`Escape` and reopening resets roving focus to the active option) with responsive
`min(...)` sizing and `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'` so
long translated unit labels and `role="alert"` validation messages wrap cleanly
at `320px` and 200% text size without horizontal overflow. The preset
group carries `aria-label={labels?.title ?? 'Duration'}`, and `rem`-based flex
wrapping keeps controls unclipped. Pass `labels`
(`DurationPickerLabels`) to localise the preset captions (`presets`), custom
unit strings (`hours`, `days`, `weeks`, `months`), field accessible names
(`amount`, `unit`), and validation message (`invalidAmount`, default
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" />

ISO 3166 country dropdown with flags + search. It is
**asset-free** — the consumer supplies the `options` list (and
optionally a `getFlagSrc` resolver); Prism bundles no country
data:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Value / change are the lowercase ISO 3166-1 alpha-2 code (pass `null` to clear,
and optional `worldwideValue` / `worldwideLabel` for a global option). Inside
the picker, each country name is announced **once** from the field value and
visible option text (flag and globe wrappers carry `aria-hidden="true"` with
`alt=""`), option labels wrap cleanly (`overflowWrap: 'anywhere'`) at `320px`
and 200% text size, and ISO code captions use `text.secondary` contrast.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" />

TipTap-based rich-text editor and read-only renderer. The
`toolbar` prop takes a **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) or an explicit
`{ items: [...] }` config — not a bare array:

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

Changes are delivered synchronously on the editor transaction; debounce expensive persistence or previews in the host, not the authoritative draft.
Disabled toolbar items forward `disabled` directly to `ButtonBase` so
unavailable commands are skipped in Tab navigation and cannot activate;
`useToolbarState` evaluates `canUndo` and `canRedo` independently so an empty
undo stack never disables redo.

For smaller bundles when a route does not need syntax highlighting or editing:

- Import `Editor` from `@omnitron-dev/prism/components/editor/plain` for the
  same toolbar presets and plain editable code blocks (preserving the code
  block language attribute) without bundling lowlight grammars or the language
  picker.
- Import `TipTapRenderer` and `registerTipTapNode` from
  `@omnitron-dev/prism/components/tiptap-renderer` for read-only display
  without pulling in editor dependencies.

Storage format is TipTap's JSON document — portable across
edit/view, indexable for full-text search, safer than raw HTML.
(The renderer export is `TipTapRenderer` — note the capital T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" />

Use the dedicated entry point to display saved TipTap documents, Markdown or HTML. Import the stylesheet once in the application entry if the content includes highlighted code. The renderer selects the format from the content it receives.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents`, and `routerLinkComponent` (pass a
router-aware `Link` to keep internal links client-side).

When rendering Markdown and sanitized HTML without syntax-highlighting grammars,
import `MarkdownView` (with `MarkdownProps`) from
`@omnitron-dev/prism/components/markdown-view` — it runs `rehypeRaw` →
`rehypeSanitize` → custom `rehypePlugins` and supports `embeddedMedia="text"`
and optional `math` (lazy-loading KaTeX alongside
`@omnitron-dev/prism/components/research/styles.css` for `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` and fenced `math`/`latex`/`tex` blocks while guarding
currency values like `\$5` and copying clean TeX on clipboard copy)
while omitting `rehype-highlight` (`Markdown` in `content-renderer` wraps
`MarkdownView` with syntax highlighting and shares the same `math` prop).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" />

`Cmd+K` style command palette. It self-manages open state via
`triggerKey` (default `'k'` + the platform meta key) — just pass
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

Each action is `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Fuzzy-matches by title + keywords; arrow
keys + Enter; Esc closes. Pass `open` / `onOpenChange` for
controlled mode.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" />

Filter toolbar above admin tables — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filter
types. State is centralised: declare `filters` (a
`FilterConfig[]`), hold a single `values` object, and update via
one `onChange`:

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

Each filter is `{ key, type, label, options?, … }`. The module
also exports `AdminDataTable`, `StatusChip`, and `AmountCell` for
admin table surfaces (or import `AdminDataTable` alone from
`@omnitron-dev/prism/components/admin-filters/admin-data-table` and `StatusChip`
alone from `@omnitron-dev/prism/components/admin-filters/status-chip` to keep
the full filter toolbar and icon barrel out of a route chunk). Pass
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) on
`AdminDataTable` to localise row-selection checkboxes and selection announcements.
(There is no `<AdminFilters>` export and no
built-in save-as-view.) Controls wrap within their available width. A `search`
filter grows to use spare space; select and range controls shrink before they
can overflow. Use one debounced search field per toolbar — pending debounced
edits are bound to their `searchKey`, so switching search fields, receiving
external `values` updates, or calling reset cancels stale pending edits
immediately, echoed submissions leave newer keystrokes intact, and firing merges
the latest non-search filter values without restarting the debounce timer on
unrelated filter renders.

Date ranges store `<key>From` and `<key>To`; numeric ranges store `<key>Min` and
`<key>Max`. Updating a date range emits both ends in one `onChange`, preserving
other filter values. Pass `dateRangeTranslations` and
`dateRangePickerTranslations` on `<FilterToolbar>` to localize `date-range`
inputs and calendar popovers; a per-filter `placeholder` on a `date-range`
entry overrides the shared date-range placeholder. `boolean` toggle chips expose
`aria-pressed` and wrap cleanly via `multilineChipSx` (`minHeight: '2rem'`),
while `number-range` filters render a semantic `<fieldset>`/`<legend>` with an
auto-fit grid of `min`/`max` fields (`aria-label="<label> min"` /
`"<label> max"`) that stay legible at `320px` and 200% text size. A partial
range, including numeric zero, counts as active and can be reset. `onReset` lets
the host restore its own defaults.

## Layout & utility {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" />

Side panel — left, right, top, bottom:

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

Use `width` for left/right anchors and `height` for top/bottom
(there is no preset `size` prop). Variants via the `variant` prop:
- `temporary` (default) — overlays, closes on backdrop click
- `persistent` — pushes content
- `permanent` — always visible

Temporary drawers automatically set `aria-labelledby` to the visible `title`
heading unless you supply `PaperProps['aria-label']` or
`PaperProps['aria-labelledby']`. Pass `closeLabel` (default `'Close drawer'`) to
localise the `44×44` header close button, and set `transitionDuration={0}` is
applied automatically when `prefers-reduced-motion: reduce` is active. Pass
`returnFocusRef` and `fallbackFocusRef` (either a single ref or an ordered ref
array such as `[viewportRef, searchRef]`) to delegate close-time focus
restoration to `useOverlayFocusReturn`, which checks visibility against
`visualViewport`, clipping scroll ancestors and overlapping siblings before
choosing the first visible target.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" />

A vertical-stack content wrapper (consistent section `gap`,
optional `fill`). It does **not** render a title/breadcrumb
header — compose `<Breadcrumbs>` + a heading above it, or use a
layout. For breadcrumbs use the standalone `<Breadcrumbs>`
component (above):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" />

Use `DocSidebar` for pages and `DocSectionNav` for headings within the current
page. Give each page a stable ID and an `href` so it can open in another tab.
Pass the current page ID as `activeId`. For a chapter that only groups topics,
supply its `children` and omit `href`.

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

#### Restore the current page before activation {#sidebar-position}

With a static Lumen layout, `DocSidebar` registers the initializer for
the current page automatically. A custom index can use the same behavior.
Place its root **inside** a scrollable `nav` or `aside`. Use a stable
title and first item ID on the server and the client.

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

Lumen collects one initializer per document. It respects keyboard focus,
fragment targets within the sidebar and a reader's manual scroll. The
server hook returns an empty object without a collecting renderer or when
disabled. With scripts disabled the current link remains marked and usable.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" />

`<Accordion>` is config-driven — pass an `items` array (there is
no `<Accordion.Item>` child). Single-open by default; pass
`multiple` to allow several panels open:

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

Item shape: `{ id, title, subtitle?, content, icon?, disabled? }`.
A `<SimpleAccordion>` convenience wrapper is also exported; it assigns
deterministic `useId()`-based `id` and `aria-controls` on `AccordionSummary`
while keeping any outer deep-link `id` intact across SSR and hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" />

The `animate` module exports `AnimateBorder` — a `Box` with an
animated gradient border — and `MotionLazy`, a provider that
lazy-loads framer-motion features (there is no generic
`<Animate type="fade-up">` entrance wrapper):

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

<PrismExample example="svg" hydrate="visible" />

Inlines an SVG and applies a colour via CSS mask (uses
`currentColor` by default — pass any CSS colour, e.g. a theme
token via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Lets you tint icons without exporting per-colour copies.

### Settings drawer — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" />

In-app settings drawer (theme mode, layout, colour preset).
Wrap the app in `<SettingsProvider>`, mount `<SettingsDrawer>`
once, and open it via the `useSettingsDrawer` hook — there is no
single `<Settings>` component with `open`/`onClose` props:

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

State is backed by the Prism settings store (`useSettingsStore`
from `@omnitron-dev/prism/state`) — persisted to localStorage. Pass `labels`
on `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) to localize the drawer
heading (wired to paper `aria-labelledby`), panel controls and theme mode names.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" />

Renders a feed of changes (there is no single `<Changelog>`
component — compose a `<ChangelogTimeline>` of
`<ChangelogEntry>` children):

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

## Accessibility — across the catalog {#accessibility--across-the-catalog}

Every interactive component:

- **Focus management** — `useFocusTrap` in modals/drawers,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) on close.
- **Keyboard navigation** — full-featured for menus, tabs,
  steppers, command palette, lightbox.
- **ARIA roles** — correct `role` / `aria-*` attributes.
- **Screen-reader text** — `srOnly` style helper, `SkipLink` and
  `announceToScreenReader` (`@omnitron-dev/prism/core`) for icon-only
  buttons and stateful indicators.
- **Reduced motion** — animations respect `prefers-reduced-motion`.

Buttons / inputs / selects inherit MUI v9's accessibility
foundation, which is WCAG 2.1 AA-compliant out of the box.

## Refs (React 19) {#refs-react-19}

Every prism component exposes its underlying DOM element through
the standard `ref` prop. React 19 routes `ref` through props
directly — there is **no `forwardRef` wrapper** to layer through,
and consumer call sites do not need `React.forwardRef` either.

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

Components that expose an imperative handle attach the handle
type via a `ref?: Ref<HandleType>` field on their props interface
— identical call-site ergonomics, no `useImperativeHandle`
ceremony on the consumer side.

## MUI v9 slot props {#mui-v9-slot-props}

For slot-bearing components (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) prism re-exports MUI v9's `slotProps` API.
The legacy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
forms still work for backwards compatibility but emit a deprecation
warning in MUI v9 dev mode — migrate to `slotProps={{ input: { … } }}`
etc. as you touch each consumer.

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

The same migration applies to Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`), and Autocomplete
(`componentsProps` → `slotProps`).

## Component imports {#per-component-subpaths}

Use the component barrel for the controls below. The [package index](../../reference/api-index.mdx) lists dedicated entry points for larger features, such as the map and research editor.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Also exported {#also-exported}

These are exported from `@omnitron-dev/prism/components` and had no entry
here. Listed with their real signatures rather than invented examples — what
was missing is that they exist.

### Lists and layout {#lists-and-layout}

| Component | Signature | What it is |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Windowed list over `@tanstack/react-virtual`. Measures rows as they mount, so **variable heights work** and a row may expand without breaking the scroll. Keep `getKey` stable and pass a new `items` array on reorder so cached row measurements survive scrolls and unrelated parent renders. Set `maxHeight` when the parent is not height-bounded, e.g. inside a Dialog (applies `contain: 'content'` rather than `'strict'` so auto-height viewports stay visible). `onEndReached` measures real scroll distance against `loadMoreThreshold` and fires once per threshold visit (and again when an appended tail stays within range) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Wraps each direct child in a grid cell |
| `ContentRoot` | styled `div` | The typographic container the content renderer paints into |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Document navigation](#doclayout) with an optional compact rail |

### Content {#content}

| Component | Signature | What it is |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (in `@omnitron-dev/prism/components` and `content-renderer`) adds syntax highlighting; `MarkdownView` is exported **only** from `@omnitron-dev/prism/components/markdown-view` (not `@omnitron-dev/prism/components`) and renders sanitized Markdown + HTML without highlighting grammars; both accept `math` for lazy KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | One emoji from a set without loading the picker's dataset (standalone subpath `@omnitron-dev/prism/components/emoji`; Twemoji SVG failure state stays isolated per `native` glyph) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Country flag used by `CountrySelect` / `Field.CountrySelect`. For standalone usage, set localized `alt` (omitting it falls back to uppercase `code`, while explicit `alt=""` keeps the icon decorative even with `code`); if `src` is absent or fails to load, a named flag keeps `role="img"` and `aria-label` on the fallback `<span>` with an `aria-hidden="true" focusable="false"` globe SVG, and changing `src` resets error state |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` that falls back to an icon when the source fails |

### Feedback and overlays {#feedback-and-overlays}

| Component | Signature | What it is |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert inside the flow rather than at the page edge. For form errors see the policy in [Forms](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar without the provider — for a surface that has no `<PrismProvider>` above it |
| `CustomPopover` | `{ … }` | The popover `usePopover()` is built for |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Overlapping avatars with an overflow count |

### Charts {#charts}

| Component | Signature | What it is |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Legend rows, usable apart from a chart |
| `ChartLoading` | `{ sx, className, type }` | Chart-shaped skeleton |

### Navigation internals {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` and `NavSectionMini`
are the navigation API and are documented above. The parts they are assembled
from — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — are
exported so a project can build a navigation shape the four presets do not
cover. Reach for them only then; the presets carry the accessibility
behaviour.

### Elsewhere {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` and `MapCoverageLayer` have their own
page: [Maps](./maps.md). The `Field.*` inputs are in [Forms](./forms.md).

## Research documents {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" />

`@omnitron-dev/prism/components/research` adds a source-preserving Markdown → typed document → React path (and exports standalone `ResearchDiagram` supporting `embeddedMedia?: 'inline' | 'text'` to admit strict text-only flowcharts before loading Mermaid while keeping non-Mermaid engines as source blocks). Import `@omnitron-dev/prism/components/research/styles.css` once. It supports GFM, stable Unicode heading anchors, admonitions, tabs, KaTeX and strict Mermaid diagrams. `parseResearchMarkdown(source, documentId)` returns the document tree, heading outline and diagnostics; node attributes retain source positions.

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

Use `$...$` / `$$...$$` for math, a `mermaid` fence for diagrams, and a `prism` fence containing `{"type":"quantity","version":1,"props":{"value":3}}` for a registered widget. `:::note`, `:::warning`, and `:::tabs` with nested `:::tab{label="..."}` use directive syntax. Custom widgets are ordinary host-owned React components with explicit versioned prop validation. The source cannot import JavaScript, register components or grant access. Registries belong to each document, not to process-wide state. `TipTapRenderer` also exposes `nodeRenderers` and `inheritRegisteredNodes`; existing global registrations remain supported by default, while `ResearchDocument` disables inheritance.

Raw HTML and unsupported constructs remain inert with source diagnostics. Unsupported diagram engines retain their source; Pintora is not interpreted as Mermaid. TeX runs with trust disabled and expansion/size limits. Mermaid source cannot change renderer configuration; rendered SVG is sanitized and displayed as an isolated SVG image, preserving the layout styles without inserting document-controlled CSS into the page. Active elements and links are removed; the browser image boundary disables scripting and external resources. Theme changes are serialized. Diagrams center up to their natural width and shrink to 75% on narrow screens before scrolling horizontally; custom renderers can reuse `diagramMediaStyle(viewBox, fit)` and `useDiagramFontRevision(fontFamily)` from `@omnitron-dev/prism/components/doc-layout`. Pass `sourceProfile="docusaurus"` when rendering content that uses explicit `{#id}` heading anchors, namespaced fragment links, and Docusaurus-style callouts (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, nested callouts with extra colons, literal unmatched openers, intact fences inside code/math/raw HTML, and callouts immediately after a complete HTML comment or simple paired `<div>`). For untrusted or private message rendering, `Markdown` from `@omnitron-dev/prism/components/content-renderer` and `MarkdownView` from `@omnitron-dev/prism/components/markdown-view` support `embeddedMedia="text"` to display image descriptions while keeping ordinary links clickable. Source/AST/block/edge limits bound accepted input, **not execution time**: Mermaid runs on the browser main thread. Host-owned widgets must independently obey the host's accessibility, resource, network and permission policies. This renderer provides presentation, not proof checking or domain-specific proof semantics. The host owns immutable revision identity, digest verification, authorization and publication. Unknown or failing blocks preserve source rather than masquerading as successful verification.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" />

A block-oriented scientific editor using Tiptap/ProseMirror and the same
Markdown, math, diagram and widget contract as `ResearchDocument`.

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

`initialSource` is intentionally initial, not a controlled string on every
keystroke. Replace the React `key` when loading another edition or explicitly
reconciling a conflict. `onChange` receives a synchronous immutable
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); a save operation does not
wait for a debounced update. Persist the returned Markdown, not internal
ProseMirror JSON. The host owns revisions, authorization, save requests,
conflicts and collaboration.

| Prop | Purpose |
| ---- | ------- |
| `initialSource` | Initial Markdown. Original source is retained for unchanged blocks. |
| `onChange` | Transaction snapshot; retain the latest snapshot in a ref to avoid rerendering the whole application. |
| `ref` | `getSnapshot()`, `focus()`, and `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Locks both controls and the editable surface. |
| `maxSourceLength` | Source length limit in UTF-16 code units, bounded by the research parser's global limit. |
| `labels`, `previewLabels` | Editor controls and shared scientific preview labels. |
| `widgets` | Explicit, scoped `ResearchWidgets` registry. |
| `insertions` | Additional `{ id, label, source, keywords? }` block recipes supplied by the host. |
| `blockControls` | Show one contextual block gutter (default `true`). Keyboard commands remain available when hidden. |
| `className`, `sx` | Theme-compatible presentation customization. |

Type `/` in an empty paragraph to open the insertion palette. Headings, lists,
task lists, code, inline equations and plain GFM tables have editable structure.
Block equations, diagrams, registered widgets and unsupported syntax preserve
source as atomic blocks with a scientific preview and a source dialog. The
contextual gutter offers insertion and a block menu at the hovered or selected
block. Drag the grip to reorder; use the menu on touch devices. Ctrl/Command +
Alt + Up/Down moves the current block without a pointer. All three paths share
identity-based ProseMirror transactions, reject stale identities, and preserve
the cursor inside a moved paragraph. Each discrete block operation is an
independent undo step, separated from adjacent typing. `blockMenu` and `dragBlock`
labels are localizable. Only one gutter is mounted for the document; scientific
content is not copied into a second editable DOM tree. Whole-document and
block-source edits are explicit operations. Switching to `readOnly` closes open
editing dialogs and locks transaction commands. Unsupported table spans and
over-budget operations are rejected,
not silently flattened or truncated; if a ProseMirror filter rejects a document,
block-source or link edit transaction, the editor raises `source_rejected` and
keeps the dialog open with the user's input intact.

Untouched blocks preserve original line endings and syntax. Edited supported
blocks are serialized with Markdown escaping. This is **not** a claim of exact
byte preservation after every edit: HTML clipboard transfer can canonicalize
ordinary Markdown. Formula atoms, opaque scientific source and supported
formatting are retained. Reference-style links, aligned tables and unknown
constructs remain source blocks rather than being destructively approximated.
Session block IDs are not stable publication or citation IDs; keep immutable
edition identity and source locators in the application's model.

Scientific previews are activated near the viewport. React does not rerender
the parent document for each transaction; unchanged block serialization is
cached by immutable ProseMirror node. Serialization and structural validation
still have costs proportional to the document, and React node views have a
cost. Measure browser input latency separately from parsing or serialization;
no constant-time editing or arbitrary document-size guarantee is made.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" />

A configurable React Flow surface for typed knowledge relations. The data
model is independent of React Flow node coordinates. A relation is a first-class
node with ordered, named input and output occurrences; it is not flattened into
unrelated pairwise edges.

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

The component does not certify the relation. The host determines whether it
represents citation, hypothesis, derivation or another relation. Repeated
participants in different roles are preserved, and cycles are allowed. Input
validation rejects duplicate identities and dangling references. Entity and
relation IDs have independent namespaces.

| Prop | Purpose |
| ---- | ------- |
| `data` | `KnowledgeGraphData` with entities and relations. |
| `visibleBudget` | Maximum visible entity + relation nodes; default 300. |
| `labels` | Localized controls, instructions and diagnostics. |
| `onSelect` | Entity or relation selection, including clearing. |
| `layout` | Host-supplied coordinates for a `KnowledgeProjection`. |
| `onLayoutChange` | Visual coordinates after a drag; not a semantic graph mutation. |
| `renderDetails` | Host inspector for the selected object. |
| `height` | Map height, default 560px. |
| `edgeLabelGap` | Minimum canvas-space gap between measured role labels and nodes; default 8. |
| `edgeLabelMaxWidth` | Maximum label width before wrapping, in canvas units; default 240. |
| `className`, `sx` | Styling and theme integration. |

The searchable index and map share selection. The expand control opens an accessible full-screen workspace whose dialog takes its accessible name from the visible graph title (`aria-labelledby`) while retaining selection and layout; Escape or Collapse closes the dialog and restores keyboard focus to the expand button (`labels.title`, `labels.expand` and `labels.collapse` localize these controls). Keyboard-accessible index
controls and a list view provide alternatives to spatial navigation. A bounded
neighbourhood admits a relation only together with all its endpoints. The UI
reports omitted relations explicitly. A large graph starts with an index from
which the user chooses a neighbourhood; an absent edge on that view does not
mean an absent relationship. Pass only authorized data: this presentation
budget is not access control, a storage limit or a substitute for server-side
pagination. The default grid is a deterministic starting layout, not a causal
ordering. Use `entityNodeId` and `relationNodeId` when supplying coordinates.

Role labels share one measured placement layer. Every ordered occurrence keeps
its full text and identity, including repeated participants. Prism measures the
rendered label box, wraps long roles, and places boxes clear of other labels and
nodes. Shifted labels have a dotted leader to their own path midpoint. The
placement is deterministic for the measured geometry; it does not assert a
globally minimal layout or encode semantic priority through position.

The component recomputes placement when paths, text, fonts or node dimensions
change. Pan and zoom transform the same world geometry. The fit control includes
labels outside the node bounds; subsequent edits preserve the user's viewport.
All admitted edges remain mounted so viewport culling cannot silently discard
roles or change their placement. `visibleBudget` still limits the admitted
incidence projection. Select a line to inspect its relation and its complete
ordered port list; the searchable index remains a keyboard alternative. Use
`useKnowledgeNavigation` from `@omnitron-dev/prism/components/knowledge-graph`
to manage nested neighbourhood navigation (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) while preserving focus.

### Engine choices and scope {#engine-choices-and-scope}

The scientific editor extends the existing Tiptap/ProseMirror stack, avoiding
a second incompatible document model. BlockNote provides a ready-made block
experience on ProseMirror; Lexical provides another editor state and plugin
system; Slate/Plate, Milkdown, Editor.js and Quill offer different integration
contracts. None is automatically faster for this workload. The selected path
keeps Prism's host-owned MUI design, Markdown preservation and scientific
rendering under one contract. Tiptap's
[performance guidance](https://tiptap.dev/docs/guides/performance) informed
transaction subscriptions and isolated React rendering.

React Flow is used for inspectable interactive relation diagrams. Its
[performance guidance](https://reactflow.dev/learn/advanced-use/performance)
informs stable node components, memoized projections and bounded views.
Canvas or WebGL renderers such as Cytoscape or Sigma remain possible host-level
choices for aggregate overviews after measuring actual scale. The current
component is not an unrestricted million-node canvas or a semantic reasoning
engine. Both components support application-owned labels, data, policies and
extension registries; neither requires a particular domain backend.

The Prism research editor is an independently implemented interface on the open
Tiptap/ProseMirror core. It does not include the paid Tiptap Notion template.
Block interaction style is not a storage format or a proof model. Real-time
collaboration, durable block identities, offline drafts, domain-specific semantic commands
and proof checking require explicit host protocols and are not implied by the
block controls. The browser acceptance suite covers actual dragging, keyboard
movement, narrow dark layouts, accessibility and exact serialized source snapshots.
A separate 2000-block typing sample records beforeinput-to-animation-frame timings;
these are local diagnostic measurements, not field INP or a fastest-editor claim.

### Additional exported components {#additional-exported-components}

| Component / helper | Entry point | Purpose |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Searchable emoji selector (~80 kB gz dataset; import via its subpath to keep it route-scoped) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Single emoji glyph renderer without the picker search catalogue |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sanitized Markdown + HTML renderer without syntax-highlighting grammars (supports `math` for lazy KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Aspect-ratio images and accessible avatar/banner action buttons (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Isolated file-upload form fields without date/time pickers or editor bundles |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Reusable mobile bottom-sheet styles below `sm` for `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opt-in chip style helper for wrapping long unspaced labels while keeping icons/delete controls unshrunk |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Standalone Mermaid diagram block with `embeddedMedia="text"` text-flowchart allowlist |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Priority-ordered non-overlapping map label layout around MapLibre controls |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Read-only structured TipTap display without editor dependencies |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Accessible shared-range numeric comparison table with distinct SVG shapes |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Accessible opaque-cursor pagination bar (`first`, `previous`, `next`, `pending`, `labels`, `status`) with focus preservation |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Server-neutral exact decimal and coin-amount formatting helpers (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Server-neutral update monitor factory without React or MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | CSS scroll-snapped horizontal item rail with responsive `itemWidth` and hover-aware scroll arrows |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Locale-aware countdown status chip transitioning across `later` → `soon` → `urgent` → `overdue` with a `<time>` tooltip |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Collapsible `tile`/`banner`/`compact` placement slot with layout-preserving loading state |
| `useAccordion` | `@omnitron-dev/prism/components` | Controlled/uncontrolled accordion state helper |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperative boundary trigger and stack-frame parsing helpers |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler plugin and HTML↔Markdown conversion helpers |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Customizable TipTap toolbar primitives and extensions |

## Opt-in component imports {#opt-in-component-imports}

Console imports its components through dedicated package entry points. Each entry has both JavaScript and declarations in the published build, so applications can use navigation, feedback and data tables without loading maps or rich-text editors.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

The following component groups are independently importable:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (plus dedicated `*/styles.css` stylesheet subpaths for `content-renderer`, `knowledge-graph`, `map`, `research` and `research-editor`).

Use `@omnitron-dev/prism/core` (or `@omnitron-dev/prism/core/ltr` for fixed-LTR apps without `stylis-plugin-rtl`) for `PrismProvider` and its core hooks, `@omnitron-dev/prism/ui` for lightweight MUI v9 primitives and `PrismDatePicker`, `@omnitron-dev/prism/layouts` for layout composition, `@omnitron-dev/prism/state` for stores, `@omnitron-dev/prism/netron` for RPC and auth guards, and server-neutral `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` when avoiding client-UI dependencies. The root barrel remains compatible, but opt-in imports give a consumer tighter control of its dependency graph.

## See also {#see-also}

- [Blocks](./blocks.md) — full-page composites built from components
- [Layouts](./layouts.md) — shell components
- [Forms](./forms.md) — `<Field>` + schema-driven forms
- [Hooks catalog](./hooks-catalog.md) — all 55 React hooks
- [Theme](./theme.md) — colours, typography, dark mode
