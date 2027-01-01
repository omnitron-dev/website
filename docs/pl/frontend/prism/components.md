---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna również przy wyłączonej obsłudze JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozplanowanie strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Złożenie przestrzeni roboczej dokumentu | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować kompletne sekcje ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład uruchamia się w stanie poprawnym. Wybierz **Show validation error**, aby sprawdzić
działanie `FormAlert`; komunikat należy do tego przykładu.

<PrismExample example="alert" hydrate="visible" locale="pl" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Określa ikonę i kolor |
| `title` | `ReactNode` | — | Pogrubiona linia otwierająca |
| `onClose` | `() => void` | — | Renderuje przycisk zamknięcia |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczane) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamknięcia |

**`<FormAlert>`** to kanoniczny komponent dla błędów formularza wyświetlanych
**w treści (inline)** — toast/snackbar jest zarezerwowany dla ulotnych zdarzeń w tle.
Domyślnie przyjmuje `severity="error"`; treść komunikatu przekazuje się jako
**children** (nie ma propa `error`). W połączeniu z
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

### Powiadomienia o aktualizacjach {#update-notices}

Utrzymuj edytor zamontowany, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na
aplikację i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytująca należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod adresem `/build.json`, a kod HTML zawiera pasujący tag `<meta name="build">`.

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

Powyższa funkcja odczytująca porównuje wyłącznie identyfikatory kompilacji. W przypadku prac konserwacyjnych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy blokadę. Zanim włączysz
reakcję blokującą, zdecyduj, jak wyświetlać poszczególne stany.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Także początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne `checkAt` w milisekundach epoki żąda kolejnego odczytu. Osiągnięcie tego czasu nie może uruchomić blokady. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac konserwacyjnych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie blokady. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi istnienia aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz ze swoim komponentem.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w trakcie blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte lub będące w trybie offline karty wstrzymują odpytywanie i
sprawdzają ponownie po powrocie. Sam nieudany odczyt nie może zdjąć blokady. Utrzymuj
formularz zamontowany za oknem modalnym. Klawisz Escape i kliknięcia tła nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjalizować monitor we wczesnym module rozruchowym lub w kodzie niezależnym od serwera
bez wciągania Reacta ani MUI, zaimportuj `createUpdateMonitor` (oraz powiązane typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje on dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` i
`UpdateNotice` w punkcie wejścia UI.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>`,
dostępne z klawiatury okno dialogowe powiadomień używane przez Console i zespołowe
przestrzenie badawcze. Otwarcie okna nigdy nie oznacza elementów jako przeczytanych automatycznie;
host dostarcza autoryzowaną, stronicowaną listę `items: NotificationCenterItem[]`,
`unreadCount`, stan filtra `unreadOnly` oraz wywołania zwrotne `onOpenItem`, `onMarkRead` i
opcjonalne `onMarkAllRead`.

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

<PrismExample example="snackbar" hydrate="visible" locale="pl" />

Ulotne powiadomienia globalne. `<PrismProvider>` **nie** montuje automatycznie
hosta powiadomień snackbar — przed wywołaniem `useSnackbar()` owiń swoją aplikację
w `<SnackbarProvider>` (z `@omnitron-dev/prism/components/snackbar` lub `@omnitron-dev/prism`):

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Parametry `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` konfiguruje się na `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` jest komponentem kontrolowanym — przekaż `open` /
`onClose` / `onConfirm` (nie ma hooka `useConfirmDialog`):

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

`onConfirm` może być asynchroniczny — przekaż `loading`, aby wyświetlić spinner
podczas jego wykonywania. Eksportowany jest również gotowy wariant `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) do `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj wyeksportowany helper `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na niestandardowym MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby poniżej progu `sm` renderować dolny arkusz
(do `90dvh`, z obsługą safe-area i `env(keyboard-inset-height)`,
przewijaną treścią oraz zawijanymi akcjami), pozostawiając widok desktopowy, `fullScreen`
i `scroll="body"` bez zmian.

W przypadku długich przeglądów operacyjnych, gdzie tytuł i przyciski decyzyjne muszą pozostać
widoczne podczas przewijania dowodów, `@omnitron-dev/prism/components/confirm-dialog`
eksportuje także `<ReviewDialog>`:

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

Pomiń `onClose`, gdy przeglądu nie można bezpiecznie zamknąć; po zamknięciu fokus wraca do
elementu wyzwalającego za pośrednictwem `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="pl" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Standardowy tooltip MUI z integracją motywu Prism. Owiń nim
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały viewport — typowe użycie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu za pomocą `slots.progress` / `slotProps.progress`.
Eksportowane są również komponenty `SplashScreen` (pełnoekranowy z brandingiem) i `Spinner` (liniowy).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany placeholder na czas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych placeholderów użyj
dedykowanych eksportów `<CardSkeleton>` i `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pl" />

Przyjazna karta pustego stanu. Używaj jej na każdej liście, która może być pusta.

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

Zarówno `illustration`, jak i `icon` przyjmują `ReactNode` (nie ma
wbudowanych nazwanych ilustracji). `icon` jest renderowany wewnątrz
okrągłego kolorowego kontenera; `illustration` jest renderowana bezpośrednio w przekazanej postaci.
`SearchEmptyContent` i `LoadingEmptyContent` to gotowe
warianty.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="pl" />

`fallback` otrzymuje pojedynczy obiekt `FallbackProps`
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani błędów
procedur obsługi zdarzeń — te trafiają do globalnych handlerów błędów `window`.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami
stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół outletu i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` spowoduje błąd, granica
wyświetli fallback jednokrotnie. Kolejna zmiana kluczy zresetuje
widoczny już fallback. Zapobiega to ponownym próbom renderowania uszkodzonej trasy podczas
tej samej aktualizacji.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="pl" />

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

Warianty liniowe i kołowe; tryby określony (determinate) i nieokreślony (indeterminate).
(Nie ma pojedynczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego (deadline)** (`Date` lub ciąg znaków ISO),
a nie przez zadany czas trwania: przetrwa ponowne zamontowanie oraz
przeniesienie karty w tło — w obu tych sytuacjach zwykły timer czasu trwania zawodzi.
`totalMs` stanowi jedynie mianownik dla wypełnionej części — pomiń
go, a pierścień zacznie jako pełny. Przełącza się na `warningColor` poniżej
`warningThresholdMs` oraz na `expiredColor` po przekroczeniu terminu.

## Prezentacja danych {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="pl" />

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

`StatCard` przyjmuje właściwości `label` oraz `value` (obie wymagane), a także `change` (wartość procentową, renderowaną z oznaczeniem kierunku), `icon`, `color`, `subtitle` i `loading`. Rozszerza typ `Omit<CardProps, 'children'>`, więc `title` jest poprawnym propem — dziedziczonym z `Card` — ale stanowi *nagłówek karty*, a nie samą statystykę. Kafelek z przekazanymi `title` i `total` wyrenderuje nagłówek z pustą statystyką poniżej, dlatego błędna para nie wygląda na pierwszy rzut oka na uszkodzoną. W wąskich kontenerach `StatCard` korzysta z zapytania o rozmiar kontenera w osi inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'` po podaniu `icon`): kolumna tekstowa zawija się estetycznie (`minWidth: 0`, `overflowWrap: 'anywhere'`), szkielety ładowania są ograniczone przez `maxWidth: '100%'`, a dekoracyjny kontener `icon` (`aria-hidden="true"`) ukrywa się automatycznie poniżej `10rem`.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie dopełnienia zawartości |

`Card` rozszerza komponent `Card` z MUI, więc właściwości MUI (`onClick`, `elevation`, `sx`, …) są przekazywane dalej. Eksportowane są również `CardSection` i `StatCard`. Karty są zazwyczaj układane wewnątrz `<Grid>` — sam komponent `<Card>` nie zarządza układem.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="pl" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `src` | `string` | — | Adres URL obrazu; w razie braku przechodzi na inicjały |
| `name` | `string` | — | Używane do generowania inicjałów oraz tekstu alternatywnego `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Zastępczy wygląd jest **deterministyczny** — ta sama nazwa zawsze generuje ten sam kolor i inicjały, dzięki czemu użytkowników można wizualnie rozróżnić nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`). W przypadku nakładki z licznikiem wygodniejszy jest helper `<CountBadge>` (z `count` / `max`); `<StatusDot>` renderuje samodzielną kropkę statusu:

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

`max` ogranicza wyświetlaną wartość, dodając przyrostek `+` (`99+`); `variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Tabela niskopoziomowa. W przypadku większości tabel w aplikacji lepiej użyć [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub `<AdminDataTable>` (reeksportowanego z `components/admin-filters`), które dodają filtrowanie, sortowanie, paginację i akcje dla wierszy.

`<Table>` jest sterowany konfiguracją — przekaż `columns` + `data` (nie jest to kompozycja w stylu MUI z `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` dla kolumny identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania wartości w innej kolumnie. Komponent obsługuje także właściwości `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — renderując jeden oznaczony element `<tbody>` na grupę na bieżącej stronie, z niewybieralnymi wierszami `data-group-header` pomijanymi przez nawigację strzałkami w `TableViewport` i wykluczonymi ze zliczania paginacji, przy zachowaniu oryginalnych indeksów strony w callbackach wierszy) oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` wykorzystują ograniczony, możliwy do sfokusowania klawiaturą `TableViewport` z lokalizowalną właściwością `scrollLabel`. Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera; `maxHeight` ogranicza wysokość wierszy. Przyklejone komórki nagłówka korzystają z nieprzezroczystej powierzchni motywu. Wiersze z `onRowClick` akceptują klawisze Enter i Space, gdy sam wiersz ma fokus; zdarzenia klawiatury pochodzące z zagnieżdżonych kontrolek zachowują swoje pierwotne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zachować czytelność kolumn. `AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla poszczególnych kolumn. W przypadku ręcznie komponowanej tabeli MUI możesz bezpośrednio użyć tego samego komponentu viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Paginację utrzymuj poza `TableViewport`. Dostarcza on wyłącznie obszar przewijania, a nie dane wierszy, sortowanie czy drugą implementację paginacji.

Do porównań liczbowych na wspólnym zakresie, w których zarówno użytkownicy czytników ekranu, jak i osoby widzące potrzebują dokładnych wartości obok wizualnych znaczników, moduł `@omnitron-dev/prism/components/table` (reeksportowany również z `@omnitron-dev/prism/components` oraz z głównego punktu wejścia) eksportuje `ComparisonScale` (wraz z typami `ComparisonScaleProps` i `ComparisonScaleRow`):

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

`ComparisonScale` renderuje natywny element `<table>` z nagłówkami wierszy, dekoracyjną ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami w tagach `<bdi>`. Każdy wiersz używa jednego z czterech różnych kształtów znacznika (`'circle' | 'square' | 'diamond' | 'triangle'`); wartość `0` jest renderowana na początku zakresu, `null` renderuje `missingLabel` (domyślnie `'—'`) bez znacznika, a nieprawidłowe granice zakresu, zduplikowane identyfikatory, nieobsługiwane kształty lub wartości spoza zakresu rzucają wyjątek `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pl" />

Wrapper dla biblioteki ApexCharts z domyślnymi ustawieniami dopasowanymi do motywu.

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

`useChart` scala Twoje nadpisania z domyślnym motywem Prism (kolory, linie siatki, podpowiedzi, fonty). Zawsze korzystaj z niego zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność wyglądu.

Osobny punkt wejścia `components/chart` utrzymuje wykresy poza głównym plikiem eksportów (barrel) komponentów aplikacji. Biblioteka do rysowania wykresów ładuje się leniwie. Liczbowe wartości wysokości rezerwują miejsce na wykres podczas ładowania; wrapper może kurczyć się wewnątrz układów flex/grid. Podpowiedzi (tooltips) i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS. Ustawienie `prefers-reduced-motion` wyłącza animacje nawet wtedy, gdy kod wywołujący je włącza.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet czasu lokalnego/UTC. `ChartSeries` akceptuje `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` oraz `Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów `rangeBar` i `rangeArea`, podczas gdy najwyższego poziomu `number[]` pozostaje tablicą liczb dla wykresów kołowych i pierścieniowych). Dla brakujących próbek używaj `null` (`y: null`); nie zastępuj ich zerem ani nie łącz długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną, gdy dokładne wartości mają znaczenie. Kontrolki wyboru powinny być zwykłymi przyciskami obsługiwanymi z klawiatury poza obszarem grafiki. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **children** (a nie przez właściwość tablicową `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `children` | `ReactNode` (slajdy) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="pl" />

Steruj stanem otwarcia i bieżącym indeksem za pomocą `useLightbox`, a następnie rozpakuj `getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`). Nie ma właściwości `controller`:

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

Nawigacja klawiaturą (strzałki, Esc), kontrolki powiększenia, miniatury, licznik oraz opcjonalne przyciski pobierania i udostępniania.

### Wybór punktu na mapie {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

Wybierz punkt na lokalnej warstwie GeoJSON, przesuwaj mapę lub wyczyść wybór. Przykład działa z dołączonym workerem mapy i własnymi danymi.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="pl" />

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

Dodaje: kontener proporcji obrazu przez `ratio` (bez przesunięć układu), obsługę błędu ładowania (adres URL `fallbackSrc` lub `fallback` jako `ReactNode`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowane nawet podczas wyświetlania `fallback` lub gdy `src`/`srcSet` są puste), domyślne leniwe ładowanie (można wyłączyć przez `disableLazy`) oraz opcjonalny `placeholder` ładowania. (Nazwa właściwości to `ratio` — nie `aspectRatio`.) Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) zwiększają wewnętrzny licznik generacji renderowania, który synchronicznie ponownie montuje bazowy element `<img>` i ignoruje nieaktualne callbacki `onLoad`/`onError` z zastąpionych żądań, co eliminuje mignięcia nieaktualnych pikseli przy szybkich przejściach `A → B → A`.

Dla interaktywnych obszarów przesyłania lub zmiany awatara czy banera zaimportuj `<ImageAction>` (obok `Image` i `ImageWithDefault`) z `@omnitron-dev/prism/components/image`:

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

`ImageAction` opakowuje `<Image>` w jeden dostępny element `ButtonBase` z wyśrodkowaną ikoną `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); ewentualną akcję usuwania umieść jako sąsiedni przycisk zamiast zagnieżdżać w środku elementy interaktywne.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="pl" />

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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura skaluje rozmiar tagów proporcjonalnie do `postCount`. `variant="list"` renderuje zamiast tego listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

## Nawigacja {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="pl" />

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

| Prop | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Zachowuje klikalność ostatniego elementu |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. komponent `Link` z react-routera), aby obsłużyć
linki ścieżki nawigacyjnej po stronie klienta. Elementom nadrzędnym przypisz
rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca
strona jest ogłaszana przez `aria-current="page"`. Przycisk powrotu, linki
okruszków oraz zwinięte linki przepełnienia wymuszają minimalny rozmiar
obszaru interaktywnego `24 × 24` px. Ta witryna zawiera poprawkę Prism, która
utrzymuje czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (tablicę
`MenuItemDef[]`), a stanem otwarcia i kotwiczeniem zarządzaj za pomocą hooka
`useMenu`. Nie ma tu komponentów podrzędnych `<MenuItem>` / `<MenuDivider>`:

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

Struktura elementu: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych
otwieranych prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną strukturą nawigacji.
Jest ono sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu
podrzędnego `<MegaMenuColumn>`). Użyj `MegaMenu` (tryb automatyczny) albo
jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` /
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

<PrismExample example="nav-card" hydrate="visible" locale="pl" />

Kompaktowe karty dla centrów nawigacyjnych. `<NavCard>` nawiguje za pomocą
`to` + `linkComponent` (a nie `href`); `icon` ma typ `ReactNode`.
`<NavCardGrid>` automatycznie zawija elementy na podstawie `minTileWidth`
(zamiast stałej liczby `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="pl" />

Kreator nawigacji paska bocznego. `<DashboardLayout>` używa go wewnętrznie;
możesz go również stosować samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda może zawierać
opcjonalny `subheader` oraz tablicę `items` (stan aktywny jest wyznaczany
automatycznie na podstawie routera):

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
to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania na górze strony — pojawia się podczas przejść między trasami.
Przekaż mu bieżący `pathname` (oraz opcjonalnie `search`) z routera; pasek
kończy ładowanie, gdy wartości te ulegną zmianie:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega migotaniu przy szybkich przejściach.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pl" />

`<Stepper>` jest sterowany konfiguracją — przekaż tablicę `steps` (nie ma
osobnego komponentu `<Step>`):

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać pionowy
stepper boczny. `StepperActions` + `useStepper` obsługują logikę przejść
dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs` z obiektami
`{ value, label, content }` albo skomponować komponenty podrzędne
`<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie `value` / `label`
każdego panelu i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio
nową wartość.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy potrzebujesz do niego
dostępu poza komponentem.

Niekontrolowane zakładki wybierają pierwszy aktywny element. Jeśli wszystkie
elementy są wyłączone, żaden panel nie jest aktywny. Kontrolowane zakładki, których `value` brakuje lub jest wyłączone, również pozostawiają wszystkie wbudowane panele nieaktywne. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację utrzymuj wybór w kontrolowanym stanie `value` i `onChange`, renderując początkową zawartość poza wyłączonym paskiem zakładek (lub przez zewnętrzny `panelId`); włączenie zakładek aktywuje następnie ten wybór. Przekaż `panelId` w
`TabItem`, aby powiązać zakładkę z zewnętrznym panelem przy pominięciu
`content`, oraz ustaw `compactBelow` (`Breakpoint | number`), aby mierzyć slot
flex paska zakładek (z wyłączeniem `action`) za pomocą `ResizeObserver` i
przełączać się na `NativeSelect` poniżej progu — z płynnym przeniesieniem
fokusu przy zmianie trybu, zachowaniem wyboru bez wywoływania `onChange` oraz
zmianą roli paneli na `role="region"` (zamykalne zakładki pozostają zakładkami
przy każdej szerokości).

Aby umożliwić indywidualne zamykanie zakładek, ustaw `closable: true` dla
wybranego elementu i przekaż `onClose(value)`. Ikona zamykania jest częścią
tej zakładki, a klawisz **Delete** zgłasza żądanie zamknięcia, gdy zakładka
ma fokus. Kliknięcie przycisku zamykania nie wybiera nieaktywnej zakładki.
`closeDisabled` zawiesza możliwość zamknięcia, pozostawiając wybór dostępnym;
`closeLabel` dostarcza zlokalizowaną nazwę dla technologii wspomagających.
Te same opcje działają na elementach podrzędnych `TabPanel`. Zamknięcie ma
charakter żądania: wywołujący odpowiada za potwierdzenie i usunięcie elementu,
a w trybie kontrolowanym także za aktualizację wyboru. Po usunięciu fokus
przenosi się na kolejną dostępną zakładkę lub na poprzednią w przypadku
zamknięcia ostatniej. Gdy wszystkie zakładki zostaną usunięte, wywołujący
powinien przenieść fokus na kontrolkę tworzenia nowej zakładki lub inną
logiczną następną akcję. Domyślnie zakładki nie są zamykalne.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="pl" />

Owiń zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za
pomocą `<ScrollSpySection id="…">` i odczytuj aktualnie widoczną sekcję z
hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma
gotowego widżetu nawigacyjnego typu „wszystko w jednym” `<ScrollSpy items={…}>`:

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

Śledzi, która sekcja znajduje się w widoku, za pomocą `activeId`. Używane na
stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na samą górę przy każdej zmianie trasy — przekaż
bieżący `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Resetuje to przewinięcie przy nawigacji — nie jest to pływający przycisk
„wróć na górę”. W tym celu zobacz hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym
urządzeniu wskazującym suwak jest przezroczysty w stanie bezczynności i
pojawia się po najechaniu na kontener lub uzyskaniu fokusu klawiatury
wewnątrz niego. Zmiana widoczności nie wpływa na rozmiar obszaru przewijania
(scrollportu). Obsługa dotykowa i tryb wymuszonych kolorów zachowują
widoczność natywnych kontrolek.

`autoHide` przyjmuje domyślnie `true`; ustaw `autoHide={false}`, aby suwak był
stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu
możliwości przewijania. Wspólny bazowy arkusz CSS zapewnia takie samo
zachowanie zagnieżdżonym obszarom z przepełnieniem.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól formularza zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan
z otaczającego komponentu `FormProvider` z react-hook-form na podstawie `name`:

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

Dostępne komponenty to m.in. `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o następujące właściwości:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy opakujesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu
Zod są przekazywane do pól (z obsługą i18n); właściwość `rules`
nadpisuje reguły dla pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielka etykieta (chip) statusu lub kategorii (nie jest to element `<label>` formularza HTML).
Użyj `color` + `variant` dla pigułek statusu; `StatusLabel` oraz
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to
`soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety `soft`
mierzą kontrast względem swojego półprzezroczystego wypełnienia nałożonego na powierzchnię
`paper` motywu, a nie względem samego koloru `paper`. Dobierają one odcień o
kontraście co najmniej 4,5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej
skali tonalnej Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym.
Etykiety `inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe
palety MUI bez odpowiedniego odcienia lub kolory marki, które mogą zostać rozwiązane
wyłącznie przez przeglądarkę, przechodzą awaryjnie na tekst semantyczny. Właściwość `sx` może
nadpisywać prezentację; podczas zmiany koloru powierzchni lub tekstu należy sprawdzić wynikowy
kontrast. Oprócz koloru zachowuj opis słowny stanu i stosuj czytelne rozmiary tekstu wewnątrz
skalowanych wizualizacji.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="pl" />

Pole wyszukiwania z opóźnieniem (debounce) i przyciskiem czyszczenia:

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

Gdy `debounce > 0`, wywołanie zwrotne `onChange` uruchamia się po tylu ms od momentu,
gdy użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to ręcznego
podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest
wbudowany. `aria-label` nazywa pole niezależnie od jego tekstu zastępczego (`placeholder`);
`clearTooltip` nazywa przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — rozłóż wartość zwracaną przez hook bezpośrednio na komponencie
(daty są wartościami Day.js):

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

Właściwość `variant` przyjmuje wartość `'input'` (domyślnie) lub `'calendar'`; przekaż
`translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` oraz
`retry` dla pakietu `@mui/x-date-pickers` ładowanego na żądanie przy pierwszym otwarciu
okna — Escape i Anuluj pozostają aktywne podczas ładowania, Zastosuj czeka
na załadowanie i walidację pól, a błąd ładowania wyświetla baner z `role="alert"`
i przyciskiem ponowienia próby). Eksportowany jest również komponent `<DateRangeInput>`
(dwupolowy formularz liniowy, otwierający okno dialogowe po naciśnięciu Enter lub Spacji
i synchronizujący zewnętrzne aktualizacje `startDate`/`endDate` nawet w trakcie ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (wartości TTL, limity czasu). Wartością jest czas trwania
**w sekundach** (`null` = bezterminowo/na stałe):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość `number | null` (w sekundach). Przekaż `labels`,
aby zlokalizować etykiety jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166 z flagami i wyszukiwaniem. Komponent jest
**pozbawiony wbudowanych zasobów** — to konsument dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza żadnych danych o
krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i zdarzenie zmiany używają kodu ISO 3166-1 alpha-2 pisanego małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu.
Właściwość `toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację
`{ items: [...] }` — nie samą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne operacje zapisu lub podglądu należy opóźniać (debounce) po stronie hosta, a nie w głównym szkicu.
Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu
niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie można ich aktywować;
`useToolbarState` ocenia `canUndo` i `canRedo` niezależnie, więc pusty
stos cofania nigdy nie blokuje ponawiania.

Aby uzyskać mniejsze pakiety, gdy dana trasa nie wymaga podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby otrzymać
  te same presety paska narzędzi oraz zwykłe edytowalne bloki kodu (z zachowaniem atrybutu
  języka bloku kodu) bez dołączania gramatyk `lowlight` ani selektora
  języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z
  `@omnitron-dev/prism/components/tiptap-renderer`, aby wyświetlać treść tylko do odczytu
  bez wciągania zależności edytora.

Formatem zapisu jest dokument JSON biblioteki TipTap — przenośny między
trybem edycji i podglądu, indeksowalny pod kątem wyszukiwania pełnotekstowego oraz bezpieczniejszy niż surowy HTML.
(Eksportowany renderer nosi nazwę `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer wybiera format na podstawie otrzymanej zawartości.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` zintegrowany z routerem, aby linki wewnętrzne działały po stronie klienta).

Podczas renderowania Markdown i oczyszczonego HTML bez gramatyk podświetlania składni
zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z
`@omnitron-dev/prism/components/markdown-view` — uruchamia on `rehypeRaw` →
`rehypeSanitize` → niestandardowe `rehypePlugins` oraz obsługuje `embeddedMedia="text"`
i opcjonalne `math` (ładując leniwie KaTeX wraz z
`@omnitron-dev/prism/components/research/styles.css` dla `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` oraz bloków `math`/`latex`/`tex`, chroniąc jednocześnie
wartości walutowe takie jak `\$5` i kopiując czysty kod TeX do schowka)
z pominięciem `rehype-highlight` (`Markdown` w `content-renderer` opakowuje
`MarkdownView` w podświetlanie składni i współdzieli tę samą właściwość `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + klawisz meta danej platformy) — wystarczy przekazać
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

Każda akcja ma postać `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Dopasowanie rozmyte działa na podstawie tytułu i słów kluczowych;
klawisze strzałek + Enter; Esc zamyka paletę. Przekaż `open` / `onOpenChange`, aby
używać trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean` oraz `number-range`.
Stan jest scentralizowany: zadeklaruj `filters` (typu
`FilterConfig[]`), przechowuj pojedynczy obiekt `values` i aktualizuj go przez
jedno wywołanie `onChange`:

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

Każdy filtr ma postać `{ key, type, label, options?, … }`. Moduł
eksportuje także komponenty `AdminDataTable`, `StatusChip` i `AmountCell` dla
widoków tabel administracyjnych (możesz też zaimportować sam komponent `AdminDataTable` z
`@omnitron-dev/prism/components/admin-filters/admin-data-table` oraz sam `StatusChip`
z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby wykluczyć
pełny pasek filtrów i plik barrel ikon z chunka danej trasy). Przekaż
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do
`AdminDataTable`, aby zlokalizować pola wyboru zaznaczania wierszy i komunikaty o zaznaczeniu.
(Komponent `<AdminFilters>` nie jest eksportowany i nie ma
wbudowanej funkcji zapisu jako widoku.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search`
rozszerza się, aby wykorzystać wolną przestrzeń; kontrolki wyboru i zakresu kurczą się, zanim
przekroczą dostępną szerokość. Na jednym pasku narzędzi używaj jednego pola wyszukiwania z opóźnieniem (debounce).

Zakresy dat przechowują `<key>From` oraz `<key>To`; zakresy liczbowe przechowują `<key>Min` oraz
`<key>Max`. Aktualizacja zakresu dat emituje oba końce zakresu w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Przekaż `dateRangeTranslations` oraz
`dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola `date-range`
i wyskakujące kalendarze; właściwość `placeholder` ustawiona dla konkretnego wpisu `date-range`
nadpisuje wspólny tekst zastępczy dla zakresów dat. Częściowy zakres, w tym
numeryczne zero, liczy się jako aktywny i można go zresetować. `onReset` pozwala hostowi przywrócić
własne wartości domyślne.

## Układ i narzędzia {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pl" />

Panel boczny — lewy, prawy, górny, dolny:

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

Użyj `width` dla zakotwiczenia z lewej/prawej strony oraz `height` dla góry/dołu
(nie ma predefiniowanego propa `size`). Warianty określane przez prop `variant`:
- `temporary` (domyślnie) — nakładka, zamyka się po kliknięciu w tło
- `persistent` — przesuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści układający elementy w pionowym stosie (spójny odstęp `gap` między
sekcjami, opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani nawigacji
okruszkowej — umieść nad nim `<Breadcrumbs>` + nagłówek lub użyj gotowego układu.
Dla nawigacji okruszkowej użyj niezależnego komponentu `<Breadcrumbs>` (powyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków na bieżącej
stronie. Każdej stronie przypisz stabilne ID oraz `href`, aby można ją było
otworzyć w innej karcie. Przekaż ID bieżącej strony jako `activeId`. Dla
rozdziału, który jedynie grupuje tematy, podaj `children` i pomiń `href`.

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

#### Przywracanie bieżącej strony przed aktywacją {#sidebar-position}

W statycznym układzie Lumen `DocSidebar` automatycznie rejestruje inicjalizator
dla bieżącej strony. Niestandardowy indeks może korzystać z tego samego
mechanizmu. Umieść jego element główny **wewnątrz** przewijanego `nav` lub
`aside`. Użyj stabilnego tytułu oraz ID pierwszego elementu zarówno po stronie
serwera, jak i klienta.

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

Lumen zbiera jeden inicjalizator na dokument. Uwzględnia fokus klawiatury,
docelowe fragmenty w obrębie paska bocznego oraz ręczne przewijanie czytelnika.
Hook serwerowy zwraca pusty obiekt bez renderera zbierającego lub gdy mechanizm
jest wyłączony. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i
zdatny do użycia.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu podrzędnego `<Accordion.Item>`). Domyślnie otwarty może być tylko
jeden panel; przekaż `multiple`, aby pozwolić na otwarcie wielu paneli
jednocześnie:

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

Kształt elementu: `{ id, title, subtitle?, content, icon?, disabled? }`.
Eksportowany jest również wygodny wrapper `<SimpleAccordion>`; przypisuje on
deterministyczne `id` oparte na `useId()` oraz `aria-controls` w
`AccordionSummary`, zachowując w stanie nienaruszonym dowolne zewnętrzne `id`
głębokich linków między SSR a hydracją.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z animowanym
gradientowym obramowaniem — oraz `MotionLazy`, providera leniwie ładującego
funkcje framer-motion (nie ma ogólnego wrappera wejścia `<Animate type="fade-up">`):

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

<PrismExample example="svg" hydrate="visible" locale="pl" />

Osadza SVG i nadaje kolor za pomocą maski CSS (domyślnie używa `currentColor` —
przekaż dowolny kolor CSS, np. token motywu przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez konieczności eksportowania oddzielnych kopii dla
każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowany w aplikację panel ustawień (tryb motywu, układ, zestaw kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>` raz i
otwieraj go przez hook `useSettingsDrawer` — nie ma pojedynczego komponentu
`<Settings>` z propami `open`/`onClose`:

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

Stan jest oparty na magazynie ustawień Prism (`useSettingsStore` z
`@omnitron-dev/prism/state`) — utrwalanym w localStorage. Przekaż `labels` do
`<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować
nagłówek panelu (powiązany z `aria-labelledby` elementu paper), kontrolki
panelu oraz nazwy trybów motywu.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje kanał zmian (nie ma pojedynczego komponentu `<Changelog>` — złóż
`<ChangelogTimeline>` z elementów podrzędnych `<ChangelogEntry>`):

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

## Dostępność — w całym katalogu {#accessibility--across-the-catalog}

Każdy interaktywny komponent:

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych/panelach wysuwanych,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach, kreatorach krok po kroku,
  palecie poleceń i galerii lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — helper stylów `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków z samą
  ikoną i wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski / pola wprowadzania / listy wyboru dziedziczą fundament dostępności
MUI v9, który jest domyślnie zgodny z WCAG 2.1 AA.

## Refy (React 19) {#refs-react-19}

Każdy komponent prism udostępnia swój bazowy element DOM poprzez standardowy
prop `ref`. React 19 przekazuje `ref` bezpośrednio przez propy — nie ma
**żadnego wrappera `forwardRef`**, przez który trzeba by przechodzić, a miejsca
wywołania po stronie konsumenta również nie wymagają `React.forwardRef`.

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

Komponenty udostępniające uchwyt imperatywny dołączają jego typ przez pole
`ref?: Ref<HandleType>` w swoim interfejsie propów — identyczna ergonomia w
miejscu wywołania, bez zbędnego kodu `useImperativeHandle` po stronie konsumenta.

## Propy slotów MUI v9 {#mui-v9-slot-props}

Dla komponentów ze slotami (`<TextField>`, `<Select>`, `<Autocomplete>`, …)
prism reeksportuje API `slotProps` z MUI v9. Starsze formy `InputProps={…}` /
`InputLabelProps={…}` / `MenuProps={…}` nadal działają dla zachowania
kompatybilności wstecznej, ale w trybie deweloperskim MUI v9 emitują ostrzeżenie
o wycofaniu — migruj do `slotProps={{ input: { … } }}` itd. przy każdej
modyfikacji danego miejsca użycia.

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

Ta sama migracja dotyczy komponentów Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` →
`slotProps.backdrop`) oraz Autocomplete (`componentsProps` → `slotProps`).

## Importy komponentów {#per-component-subpaths}

Dla poniższych kontrolek użyj głównego punktu eksportowego komponentów.
[Indeks pakietów](../../reference/api-index.mdx) zawiera dedykowane punkty
wejścia dla większych funkcji, takich jak mapa i edytor badań.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Te komponenty są eksportowane z `@omnitron-dev/prism/components` i nie miały
tutaj osobnego wpisu. Wymieniono je z ich rzeczywistymi sygnaturami zamiast
wymyślonych przykładów — brakowało jedynie informacji o ich istnieniu.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze podczas montowania, więc **zmienne wysokości działają poprawnie**, a wiersz może się rozszerzać bez psucia przewijania. Utrzymuj stabilność `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby buforowane pomiary wierszy przetrwały przewijanie oraz niepowiązane ponowne renderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz okna Dialog (stosuje `contain: 'content'` zamiast `'strict'`, dzięki czemu widoki o automatycznej wysokości pozostają widoczne). `onEndReached` mierzy rzeczywistą odległość przewijania względem `loadMoreThreshold` i wyzwala się raz na przekroczenie progu (oraz ponownie, gdy dopisany koniec listy nadal mieści się w zakresie) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Owija każdy bezpośredni element podrzędny w komórkę siatki |
| `ContentRoot` | stylowany `div` | Kontener typograficzny, do którego rysuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `content-renderer`) dodaje podświetlanie składni; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) renderuje oczyszczony Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` dla leniwego KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu bez ładowania całego zbioru danych selektora (niezależna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu ładowania SVG Twemoji pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który wyświetla ikonę zastępczą w przypadku błędu źródła |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert w treści strony zamiast przy jej krawędzi. Dla błędów formularza sprawdź zasady w [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którą nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Dymek popover, dla którego zaprojektowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i zostały opisane powyżej. Części, z których są
złożone — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji nieobjęty czterema
gotowymi wariantami. Sięgaj po nie tylko w takim przypadku; gotowe warianty
zapewniają obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` oraz `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

Pakiet `@omnitron-dev/prism/components/research` dodaje ścieżkę zachowującą źródło: Markdown → typowany dokument → React (oraz eksportuje samodzielny komponent `ResearchDiagram` obsługujący `embeddedMedia?: 'inline' | 'text'`, co pozwala dopuszczać ścisłe diagramy blokowe złożone wyłącznie z tekstu przed załadowaniem Mermaid, jednocześnie utrzymując silniki inne niż Mermaid jako bloki źródłowe). Zaimportuj raz `@omnitron-dev/prism/components/research/styles.css`. Rozwiązanie obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, karty, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje źródłowe.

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

Użyj `$...$` / `$$...$$` dla zapisu matematycznego, bloku kodu `mermaid` dla diagramów oraz bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonym `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do hosta z jawną, wersjonowaną walidacją propsów. Kod źródłowy nie może importować JavaScriptu, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu z osobna, a nie do stanu o zasięgu całego procesu. `TipTapRenderer` udostępnia również `nodeRenderers` oraz `inheritRegisteredNodes`; dotychczasowe rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML i nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swój kod źródłowy; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym oraz z limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest poddawany sanityzacji i wyświetlany jako odizolowany obraz SVG, co zachowuje style układu bez wstrzykiwania do strony kodu CSS kontrolowanego przez dokument. Aktywne elementy i linki są usuwane; granica obrazu w przeglądarce blokuje wykonywanie skryptów i ładowanie zasobów zewnętrznych. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do swojej naturalnej szerokości i na wąskich ekranach zmniejszają się do 75% przed włączeniem przewijania poziomego; niestandardowe renderery mogą ponownie wykorzystywać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"`, gdy renderujesz treść wykorzystującą jawne kotwice nagłówków `{#id}`, linki fragmentowe z przestrzenią nazw oraz wyróżnienia w stylu Docusaurusa (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone wyróżnienia z dodatkowymi dwukropkami, dosłowne niedomknięte znaczniki otwierające, nienaruszone bloki kodu wewnątrz kodu/matematyki/surowego HTML oraz wyróżnienia występujące bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym tagu `<div>`). Na potrzeby renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują `embeddedMedia="text"`, wyświetlając opisy obrazów przy zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają przyjmowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać zasad dostępności, zasobów, sieci i uprawnień hosta. Ten renderer zapewnia wyłącznie warstwę prezentacji, a nie weryfikację dowodów ani domenową semantykę dowodową. To host odpowiada za niezmienną tożsamość rewizji, weryfikację skrótów, autoryzację i publikację. Nieznane lub błędne bloki zachowują kod źródłowy zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Blokowy edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam
kontrakt dla języka Markdown, zapisu matematycznego, diagramów i widżetów co
`ResearchDocument`.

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

`initialSource` jest celowo wartością początkową, a nie ciągiem znaków
kontrolowanym przy każdym naciśnięciu klawisza. Zmień `key` w Reakcie podczas
ładowania innej edycji lub jawnego uzgadniania konfliktu. `onChange` otrzymuje
synchroniczny, niezmienny obiekt `ResearchSnapshot` (`format`, `blocks`,
`getSource()`); operacja zapisu nie czeka na aktualizację z mechanizmem
debounce. Zapisuj zwrócony kod Markdown, a nie wewnętrzny JSON ProseMirror. To
host odpowiada za rewizje, autoryzację, żądania zapisu, konflikty i współpracę.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `initialSource` | Początkowy kod Markdown. Oryginalne źródło jest zachowywane dla niezmienionych bloków. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w referencji (`ref`), aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno kontrolki, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodu UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Kontrolki edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, izolowany zakresowo rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines operacji blokowych (domyślnie `true`). Polecenia klawiaturowe pozostają dostępne także po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy,
listy zadań, kod, równania śródliniowe oraz proste tabele GFM mają edytowalną
strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana
składnia zachowują kod źródłowy jako bloki atomowe z podglądem naukowym i oknem
dialogowym źródła. Kontekstowy margines oferuje wstawianie oraz menu bloku przy
wskazanym lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na
urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + strzałka w
górę/w dół przesuwa bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki
współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne
tożsamości i zachowują kursor wewnątrz przeniesionego akapitu. Każda pojedyncza
operacja na bloku stanowi niezależny krok cofania (undo), oddzielony od
sąsiedniego wpisywania tekstu. Etykiety `blockMenu` i `dragBlock` podlegają
lokalizacji. Dla dokumentu montowany jest tylko jeden margines operacji; treść
naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego
dokumentu oraz źródła bloku są operacjami jawnymi. Przełączenie na `readOnly`
zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji.
Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są
odrzucane, a nie po cichu spłaszczane czy obcinane; jeśli filtr ProseMirror
odrzuci transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza
`source_rejected` i pozostawia okno dialogowe otwarte z nienaruszonymi danymi
wprowadzonymi przez użytkownika.

Nienaruszone bloki zachowują oryginalne końce linii i składnię. Edytowane
obsługiwane bloki są serializowane z użyciem znaków ucieczki Markdown. **Nie**
stanowi to gwarancji dokładnego zachowania na poziomie bajtów po każdej edycji:
transfer przez schowek HTML może kanonizować zwykły kod Markdown. Atomy formuł,
nieprzezroczyste źródło naukowe i obsługiwane formatowanie są zachowywane.
Linki referencyjne, tabele wyrównane oraz nieznane konstrukcje pozostają blokami
źródłowymi, zamiast być destrukcyjnie aproksymowane. Sesyjne identyfikatory
bloków nie są stabilnymi identyfikatorami publikacji ani cytowań; niezmienną
tożsamość edycji oraz lokalizatory źródła należy utrzymywać w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React
nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji;
serializacja niezmienionych bloków jest buforowana według niezmiennego węzła
ProseMirror. Serializacja oraz walidacja strukturalna nadal wiążą się z kosztem
proporcjonalnym do wielkości dokumentu, a widoki węzłów w Reakcie również
generują koszt. Opóźnienie wprowadzania danych w przeglądarce należy mierzyć
niezależnie od parsowania i serializacji; nie udziela się gwarancji edycji w
czasie stałym ani obsługi dowolnie dużego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model
danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest węzłem
pierwszej kategorii z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść;
nie jest spłaszczana do niepowiązanych krawędzi między parami węzłów.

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

Komponent nie certyfikuje relacji. Host określa, czy reprezentuje ona
cytowanie, hipotezę, wyprowadzenie czy inną relację. Powtarzający się uczestnicy
w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych
wejściowych odrzuca zduplikowane tożsamości i wiszące referencje.
Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `data` | Obiekt `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji + relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje oraz komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczane przez hosta dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylizacja i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Kontrolka rozwijania
otwiera dostępną pełnoekranową przestrzeń roboczą, której okno dialogowe
pobiera swoją dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`),
zachowując przy tym zaznaczenie i układ; klawisz Escape lub przycisk Zwiń
zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania
(`labels.title`, `labels.expand` oraz `labels.collapse` lokalizują te
kontrolki). Dostępne z klawiatury kontrolki indeksu oraz widok listy stanowią
alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza
relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs
użytkownika jawnie informuje o pominiętych relacjach. Duży graf uruchamia się
z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku
nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet
prezentacji nie jest kontrolą dostępu, limitem przechowywania ani zamiennikiem
stronicowania po stronie serwera. Domyślna siatka to deterministyczny układ
startowy, a nie porządek przyczynowy. Użyj `entityNodeId` oraz `relationNodeId`
podczas dostarczania współrzędnych.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde
uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym
powtarzający się uczestnicy. Prism mierzy wyrenderowane pole etykiety, zawija
długie nazwy ról i umieszcza pola z dala od innych etykiet i węzłów.
Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu
środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla
zmierzonej geometrii; nie gwarantuje globalnie minimalnego układu ani nie koduje
priorytetu semantycznego poprzez pozycję.

Komponent ponownie oblicza rozmieszczenie, gdy zmieniają się ścieżki, tekst,
czcionki lub wymiary węzłów. Przesuwanie i powiększanie przekształcają tę samą
geometrię świata. Kontrolka dopasowania widoku uwzględnia etykiety znajdujące
się poza granicami węzłów; kolejne edycje zachowują bieżący obszar widoczny
użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki
czemu przycinanie do obszaru widocznego nie może po cichu odrzucać ról ani
zmieniać ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną
projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną
uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą
klawiaturową. Użyj `useKnowledgeNavigation` z
`@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną
nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) przy jednoczesnym zachowaniu fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, co pozwala uniknąć wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote dostarcza gotowe środowisko blokowe oparte na ProseMirror; Lexical oferuje inny model stanu edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają odmienne kontrakty integracji. Żadne z tych rozwiązań nie jest automatycznie szybsze przy takim obciążeniu. Wybrana ścieżka utrzymuje kontrolowany przez aplikację hosta design MUI z biblioteki Prism, zachowanie składni Markdown oraz renderowanie treści naukowych w ramach jednego kontraktu. Wskazówki dotyczące [wydajności Tiptap](https://tiptap.dev/docs/guides/performance) posłużyły jako podstawa projektowa dla subskrypcji transakcji oraz odizolowanego renderowania w Reactcie.

Do tworzenia interaktywnych diagramów relacji z możliwością inspekcji wykorzystywany jest React Flow. Jego wskazówki dotyczące [wydajności](https://reactflow.dev/learn/advanced-use/performance) określają sposób tworzenia stabilnych komponentów węzłów, memoizowanych projekcji oraz ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie aplikacji hosta dla zagregowanych widoków przeglądowych po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń należące do aplikacji; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera on płatnego szablonu Tiptap Notion. Blokowy styl interakcji nie jest formatem zapisu ani modelem dowodowym. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, wersje robocze offline, domenowe polecenia semantyczne oraz weryfikacja dowodów wymagają jawnych protokołów po stronie aplikacji hosta i nie wynikają z samej obecności kontrolek blokowych. Przeglądarkowy zestaw testów akceptacyjnych obejmuje rzeczywiste przeciąganie, nawigację klawiaturą, wąskie ciemne układy, dostępność oraz dokładne migawki zserializowanego źródła. Osobny test pisania na 2000 blokach rejestruje czasy beforeinput-to-animation-frame; są to lokalne pomiary diagnostyczne, a nie metryka INP ze środowiska produkcyjnego ani deklaracja bycia najszybszym edytorem.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Przeszukiwalny selektor emoji (zbiór danych ~80 kB po gzipie; importuj przez jego podścieżkę, aby ograniczyć jego zakres do konkretnej trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Oczyszczony (sanitized) renderer Markdown + HTML bez gramatyk podświetlania składni (obsługuje `math` dla leniwie ładowanego KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy zachowujące proporcje oraz dostępne przyciski akcji dla awatara/banera (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Odizolowane pola formularza do przesyłania plików bez selektorów daty/czasu ani paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wielokrotnego użytku style dolnego arkusza (bottom-sheet) dla urządzeń mobilnych poniżej `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalna funkcja pomocnicza stylów chipa do zawijania długich etykiet bez spacji przy zachowaniu niezmniejszonych ikon i kontrolek usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z białą listą tekstowych schematów blokowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Rozmieszczanie nienachodzących na siebie etykiet mapy według priorytetów wokół kontrolek MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny widok TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównań liczbowych ze wspólną skalą i rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) z zachowaniem fokusu |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od serwera funkcje pomocnicze do dokładnego formatowania liczb dziesiętnych i kwot kryptowalut (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od serwera fabryka monitora aktualizacji bez zależności od Reacta ani MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS, responsywnym `itemWidth` oraz strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Zlokalizowany chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią zawierającą znacznik `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot reklamowy w wariantach `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ strony |
| `useAccordion` | `@omnitron-dev/prism/components` | Funkcja pomocnicza do obsługi kontrolowanego/niekontrolowanego stanu akordeonu |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywny wyzwalacz granicy błędów oraz funkcje pomocnicze do parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze do konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Opcjonalne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty poprzez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera w opublikowanej kompilacji zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień oraz tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (plus dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` oraz `research-editor`).

Użyj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` dla aplikacji o stałym kierunku LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania, a także niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, gdy chcesz uniknąć zależności od interfejsu klienta. Główny plik eksportowy (root barrel) zachowuje kompatybilność, jednak opcjonalne importy zapewniają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki aplikacji
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków Reacta
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
