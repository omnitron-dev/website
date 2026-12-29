---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, przetestuj przykład i otwórz **Source code**, aby przejrzeć kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna również przy wyłączonym języku JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczanie elementów na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Tworzenie przestrzeni roboczej dla dokumentów | [Układ dokumentu](#doclayout) lub [przestrzenie robocze do badań](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować kompletne sekcje ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład startuje w stanie prawidłowym. Wybierz **Show validation error**, aby zobaczyć
`FormAlert`; komunikat należy do tego przykładu.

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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Określa ikonę i kolor |
| `title` | `ReactNode` | — | Pogrubiony wiersz wprowadzający |
| `onClose` | `() => void` | — | Renderuje przycisk zamknięcia |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Wyświetla przycisk zamknięcia |

**`<FormAlert>`** to kanoniczny komponent dla błędów formularza wyświetlanych **w linii** —
toast/snackbar jest zarezerwowany dla ulotnych zdarzeń w tle. Domyślnie używa
`severity="error"`; komunikat należy przekazać jako **children** (nie ma propa `error`).
Użyj w parze z `react-hook-form`:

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

Zachowaj zamontowany edytor, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na
aplikację i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytująca należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod adresem `/build.json`, a kod HTML zawiera pasujący znacznik `<meta name="build">`.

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

Powyższa funkcja odczytująca porównuje jedynie identyfikatory kompilacji. W przypadku prac serwisowych
użyj zaufanego punktu końcowego statusu, który jawnie autoryzuje lub kończy blokadę. Zdecyduj, jak
wyświetlać każdy stan przed włączeniem odpowiedzi blokującej.

| Migawka | Co widzi użytkownik | Kiedy ulega zmianie |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to również początkowa migawka serwera przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalna wartość `checkAt` w milisekundach epoki żąda kolejnego odczytu. Jej osiągnięcie nie może uruchomić blokady. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac serwisowych. |
| `unconfirmed` | Powiadomienie blokujące pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność podczas blokady. Zaoferuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwator wraz ze swoim komponentem.
Domyślne interwały to 60 sekund w trybie normalnym oraz 5 sekund w trakcie blokady.
Przekroczenie czasu oczekiwania na odczyt następuje po 5 sekundach. Ukryte karty lub karty w trybie offline zatrzymują odpytywanie
i sprawdzają stan ponownie po powrocie. Sam nieudany odczyt nie może usunąć blokady. Zachowaj
formularz zamontowany za oknem modalnym. Klawisz Escape ani kliknięcia w tło nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjalizować monitor we wczesnym module startowym lub kodzie niezależnym od serwera
bez wciągania Reacta czy MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje on dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, zachowując `useUpdateMonitor` i
`UpdateNotice` wewnątrz punktu wejścia UI.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz współpracujące
przestrzenie robocze do badań. Otwarcie okna dialogowego nigdy nie oznacza elementów jako przeczytanych automatycznie;
host dostarcza autoryzowane, stronicowane `items: NotificationCenterItem[]`,
`unreadCount`, stan filtra `unreadOnly`, a także wywołania zwrotne `onOpenItem`, `onMarkRead` oraz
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
hosta snackbarów — owiń swoją aplikację w `<SnackbarProvider>` (z
`@omnitron-dev/prism/components/snackbar` lub `@omnitron-dev/prism`) przed
wywołaniem `useSnackbar()`:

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
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` na `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` jest komponentem sterowanym przez props — przekaż `open` /
`onClose` / `onConfirm` (nie istnieje hook `useConfirmDialog`):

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

`onConfirm` może być asynchroniczne — przekaż `loading`, aby wyświetlić spinner
podczas oczekiwania na rozwiązanie. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

Na potrzeby długich przeglądów operacyjnych, w których tytuł i przyciski decyzyjne muszą pozostać
widoczne podczas przewijania materiału dowodowego, `@omnitron-dev/prism/components/confirm-dialog`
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

Pomiń `onClose`, dopóki przeglądu nie można bezpiecznie zamknąć; fokus powraca do
elementu wyzwalającego po wyjściu za pośrednictwem `useOverlayFocusReturn`.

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

Standardowy tooltip MUI z integracją motywu Prism. Owijaj pojedynczy
element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały obszar roboczy — typowe zastosowanie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu poprzez `slots.progress` / `slotProps.progress`.
Eksportowane są także `SplashScreen` (markowy ekran pełnoekranowy) oraz `Spinner` (w linii).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany element zastępczy podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych elementów zastępczych użyj
dedykowanych eksportów `<CardSkeleton>` i `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pl" />

Przyjazna karta pustego stanu. Stosuj na każdej liście, która może być pusta.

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
wbudowanych nazwanych ilustracji). `icon` jest renderowane wewnątrz
okrągłego kolorowego kontenera; `illustration` jest renderowane bezpośrednio w podanej postaci.
`SearchEmptyContent` oraz `LoadingEmptyContent` to gotowe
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani
pochodzących z procedur obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu
w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` wywoła awarię, granica
wyświetli fallback tylko raz. Kolejna zmiana kluczy resetuje
już widoczny fallback. Zapobiega to ponawianiu nieudanej trasy podczas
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

Warianty liniowe i kołowe; tryby określone i nieokreślone.
(Nie ma jednego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza do **terminu końcowego** (`Date` lub ciąg
ISO), a nie przez określony czas trwania: przetrwa ponowne zamontowanie oraz
przełączenie karty w tło — w obu tych przypadkach licznik czasu trwania zawodzi.
`totalMs` stanowi jedynie mianownik dla wypełnionego ułamka — pomiń
go, a pierścień zacznie w pełni wypełniony. Przełącza się na `warningColor` poniżej
`warningThresholdMs` oraz na `expiredColor` po przekroczeniu terminu.

## Wyświetlanie danych {#data-display}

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

`StatCard` przyjmuje `label` i `value` (oba wymagane), a także `change` (wartość procentową renderowaną ze wskazaniem kierunku), `icon`, `color`, `subtitle` oraz `loading`. Rozszerza `Omit<CardProps, 'children'>`, więc `title` jest prawidłową właściwością — dziedziczoną po `Card` — ale stanowi *nagłówek karty*, a nie wartość statystyki. Kafelek z przekazanymi `title` i `total` wyrenderuje nagłówek z pustą statystyką poniżej, dlatego błędna para na pierwszy rzut oka nie wygląda na zepsutą. W wąskich kontenerach `StatCard` używa zapytania kontenerowego w linii (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, gdy podano `icon`): kolumna tekstowa zawija się czysto (`minWidth: 0`, `overflowWrap: 'anywhere'`), szkielety ładowania ograniczają szerokość do `maxWidth: '100%'`, a dekoracyjny kontener `icon` (`aria-hidden="true"`) automatycznie ukrywa się poniżej `10rem`.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Miejsce na akcję w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Wyłączenie dopełnienia treści |

Card rozszerza komponent `Card` z MUI, więc właściwości MUI (`onClick`, `elevation`, `sx`, …) są przekazywane dalej. Eksportowane są również `CardSection` i `StatCard`. Karty są zazwyczaj układane w `<Grid>` — sam komponent `<Card>` nie odpowiada za układ.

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

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL obrazu; w razie braku używane są inicjały |
| `name` | `string` | — | Używane do inicjałów + tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Wartość zastępcza jest **deterministyczna** — ta sama nazwa zawsze daje ten sam kolor i inicjały, dzięki czemu użytkownicy są wizualnie rozpoznawalni nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`). W przypadku nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>` (z `count` / `max`); `<StatusDot>` renderuje samodzielną kropkę statusu:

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

`max` ogranicza wyświetlaną wartość za pomocą przyrostka `+` (`99+`); `variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Niskopoziomowa tabela. W przypadku większości tabel w aplikacji lepiej użyć [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub `<AdminDataTable>` (reeksportowanego z `components/admin-filters`), które dodają filtrowanie, sortowanie, paginację i akcje wiersza.

`<Table>` jest sterowana konfiguracją — przekaż `columns` + `data` (nie jest to kompozycja w stylu MUI z użyciem `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` w kolumnie identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania wartości z innej kolumny.
Komponent obsługuje również właściwości `selectable`, `sortable`, `paginated` oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` korzystają z ograniczonego, obsługującego fokus klawiatury kontenera `TableViewport` z lokalizowalną etykietą `scrollLabel`. Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera; `maxHeight` ogranicza liczbę wierszy. Przypięte komórki nagłówka używają nieprzezroczystego tła motywu. Wiersze z `onRowClick` reagują na klawisze Enter i Spacja, gdy fokus znajduje się na samym wierszu; zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje pierwotne zachowanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zapewnić czytelność kolumn. `AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Paginację utrzymuj poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane wierszy, sortowanie ani drugą implementację paginacji.

Do porównań liczbowych na wspólnym zakresie, gdzie użytkownicy czytników ekranu oraz osoby widzące potrzebują dokładnych wartości wraz ze znacznikami wizualnymi, `@omnitron-dev/prism/components/table` (reeksportowany również z `@omnitron-dev/prism/components` oraz głównego punktu wejścia) eksportuje `ComparisonScale` (wraz z `ComparisonScaleProps` i `ComparisonScaleRow`):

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

`ComparisonScale` renderuje natywny element `<table>` z nagłówkami wierszy, dekoracyjną ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami `<bdi>`. Każdy wiersz używa jednego z czterech rozróżnialnych kształtów znaczników (`'circle' | 'square' | 'diamond' | 'triangle'`); wartość `0` renderuje się na początku zakresu, `null` renderuje `missingLabel` (domyślnie `'—'`) bez znacznika, a nieprawidłowe granice, zduplikowane identyfikatory, nieobsługiwane kształty lub wartości spoza zakresu rzucają `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pl" />

Wrapper dla ApexCharts z wartościami domyślnymi dostosowanymi do motywu.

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

`useChart` łączy Twoje nadpisania z domyślnymi ustawieniami motywu Prism (kolorami, liniami siatki, podpowiedziami, czcionkami). Zawsze korzystaj z niego zamiast przekazywać surowe opcje ApexCharts — pozwala to zachować spójność motywu.

Samodzielny punkt wejścia `components/chart` utrzymuje wykresy poza głównym pakietem zbiorczym komponentów aplikacji. Biblioteka wykresów ładowana jest leniwie. Liczbowe wysokości rezerwują miejsce na wykres podczas ładowania; wrapper może kurczyć się wewnątrz obszarów roboczych flex/grid. Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS. Ustawienie `prefers-reduced-motion` wyłącza animacje nawet wtedy, gdy wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet czasu lokalnego/UTC. `ChartSeries` akceptuje `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` oraz `Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów `rangeBar` i `rangeArea`, podczas gdy najwyższego poziomu `number[]` pozostaje liczbowe dla wykresów kołowych/pierścieniowych). Użyj `null` (`y: null`) dla brakujących próbek; nie zastępuj ich zerem ani nie łącz długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną, gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy są przekazywane jako **children** (a nie właściwość z tablicą `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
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

Steruj stanem otwarcia i indeksem za pomocą `useLightbox`, a następnie rozpakuj `getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`). Nie ma właściwości `controller`:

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

Nawigacja klawiaturą (strzałki, Esc), kontrolki powiększenia, miniatury, licznik, opcjonalne przyciski pobierania/udostępniania.

### Wybór punktu na mapie {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

Wybierz punkt na lokalnej warstwie GeoJSON, przesuń mapę lub wyczyść zaznaczenie. Przykład działa z dołączonym workerem mapy i jego własnymi danymi.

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

Dodaje: kontener proporcji obrazu przez `ratio` (brak przesunięć układu), obraz zastępczy w przypadku błędu (URL `fallbackSrc` lub `ReactNode` w `fallback`), domyślne leniwe ładowanie (wyłącz przez `disableLazy`) oraz opcjonalny `placeholder` ładowania. (`ratio` to nazwa właściwości — nie `aspectRatio`.) Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) zwiększają wewnętrzną generację renderowania, która synchronicznie ponownie montuje bazowy element `<img>` i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError` z zastąpionych żądań, zapobiegając migotaniu nieaktualnych pikseli podczas szybkich przejść `A → B → A`.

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

Każdy tag to `{ id, name, slug, postCount, … }`; chmura skaluje rozmiar tagów proporcjonalnie do `postCount`. `variant="list"` renderuje zamiast tego listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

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

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Pozostawia ostatni okruszek klikalny |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. komponent `Link` z react-router), aby linki okruszków działały po stronie klienta. Elementom nadrzędnym nadaj rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez atrybutu `href`. Bieżąca strona jest ogłaszana przez `aria-current="page"`. Link powrotu, okruszki oraz zwinięte linki przepełnienia wymuszają rozmiar celu interaktywnego co najmniej `24 × 24` px. Ta witryna zawiera poprawkę Prism, która utrzymuje czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

Komponent `<Menu>` jest sterowany konfiguracją — przekaż `items` (tablicę `MenuItemDef[]`), a stanem otwarcia i kotwiczenia steruj za pomocą hooka `useMenu`. Nie ma tu komponentów potomnych `<MenuItem>` ani `<MenuDivider>`:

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

Struktura elementu: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych otwieranych prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn o rozbudowanej strukturze nawigacji. Jest sterowane konfiguracją — przekaż tablicę `data` (nie istnieje komponent potomny `<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczny) lub jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompaktowe karty do centrów nawigacyjnych. `<NavCard>` nawiguje za pomocą `to` + `linkComponent` (zamiast `href`); `icon` ma typ `ReactNode`. `<NavCardGrid>` automatycznie zawija elementy na podstawie `minTileWidth` (zamiast stałej liczby `columns`):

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

Konstruktor nawigacji panelu bocznego. `<DashboardLayout>` używa go wewnętrznie, ale możesz go też stosować samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda ma opcjonalny `subheader` oraz tablicę `items` (stan aktywny jest automatycznie wyliczany na podstawie routera):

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

Jawne warianty układu to `NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania u góry strony — pojawia się podczas przejść między trasami. Przekaż mu bieżące `pathname` (oraz opcjonalnie `search`) z routera; kończy działanie, gdy te wartości ulegną zmianie:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega migotaniu przy szybkich przejściach.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pl" />

Komponent `<Stepper>` jest sterowany konfiguracją — przekaż tablicę `steps` (nie ma osobnego komponentu `<Step>`):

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać pionowy stepper boczny. `StepperActions` + `useStepper` obsługują logikę przejść dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs` obiektów `{ value, label, content }` albo zagnieździć komponenty potomne `<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie `value` / `label` każdego panelu i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio nową wartość.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy potrzebujesz jej poza komponentem.

Niekontrolowane zakładki wybierają dostępny element. Jeśli każdy element jest wyłączony, żaden panel nie jest aktywny. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację utrzymuj wybór w kontrolowanym stanie `value` i `onChange`. Wybrana zawartość pozostaje czytelna, podczas gdy `disabled` blokuje interakcję; ponowne włączenie zakładek zachowuje ten wybór.

Aby poszczególne zakładki można było zamykać, ustaw `closable: true` na każdym elemencie i przekaż `onClose(value)`. Ikona zamykania jest częścią tej zakładki, a klawisz **Delete** zgłasza żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie przycisku zamknięcia nie wybiera nieaktywnej zakładki. `closeDisabled` wstrzymuje możliwość zamknięcia, pozostawiając wybór dostępny; `closeLabel` dostarcza zlokalizowaną nazwę dostępną dla czytników ekranu. Te same opcje działają na komponentach potomnych `TabPanel`. Zamknięcie jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie zakładki, a także za wybór w trybie kontrolowanym. Po usunięciu fokus przenosi się na kolejną dostępną zakładkę lub na poprzednią przy zamykaniu ostatniej. Gdy wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na przycisk tworzenia nowej zakładki lub inną logiczną następną akcję. Domyślnie zakładki pozostają niezamykalne.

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

Otocz treść komponentem `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj aktualnie widoczną sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma gotowego widżetu nawigacji typu `<ScrollSpy items={…}>`:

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

Śledzi aktualnie widoczną sekcję za pomocą `activeId`. Używane na stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na samą górę przy każdej zmianie trasy — przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(To resetuje przewijanie podczas nawigacji — nie jest to pływający przycisk „przewiń do góry”. W tym celu zobacz hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym wskaźniku suwak jest przezroczysty w stanie spoczynku i pojawia się po najechaniu na kontener lub uzyskaniu fokusu klawiatury wewnątrz niego. Jego widoczność nie zmienia rozmiaru obszaru przewijania. Obsługa dotykowa oraz tryb wymuszonych kolorów zachowują widoczność natywnych kontrolek.

`autoHide` ma domyślnie wartość `true`; ustaw `autoHide={false}`, aby suwak był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu przewijania. Wspólny bazowy arkusz CSS zapewnia zagnieżdżonym obszarom przepełnienia takie samo zachowanie.

## Pola wejściowe i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan z
otaczającego komponentu `FormProvider` z react-hook-form po właściwości `name`:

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

Dostępne składowe obejmują między innymi `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect` oraz `Field.Editor`.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o dodatkowe parametry:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole w react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy opakujesz formularz komponentem [`<SchemaProvider>`](./forms.md), komunikaty ze
schematu Zod trafiają bezpośrednio do pól (z obsługą i18n); `rules`
nadpisuje je dla konkretnego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielki znacznik statusu lub kategorii (nie formularzowy element HTML `<label>`). Użyj
`color` + `variant` dla pigułek statusu; `StatusLabel` oraz
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to
`soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety w wariancie `soft`
mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego z powierzchnią
papieru motywu, a nie samego koloru papieru. Dobierają ton o kontraście co najmniej
4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism.
Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
`inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety MUI
bez odpowiedniego tonu lub kolory marki, które może rozwiązać wyłącznie przeglądarka,
używają domyślnie semantycznego koloru tekstu. Właściwość `sx` może nadpisać wygląd;
podczas zmiany koloru powierzchni lub tekstu należy sprawdzić wynikowy kontrast. Zachowuj
tekstowy opis stanu obok koloru i stosuj czytelne rozmiary tekstu wewnątrz skalowanych
wizualizacji.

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

Gdy `debounce > 0`, zdarzenie `onChange` wywołuje się po tylu milisekundach od
zakończenia pisania przez użytkownika (otrzymuje surowy ciąg znaków) — oszczędza to
konieczności podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest
wbudowany. `aria-label` nadaje nazwę polu niezależnie od jego tekstu zastępczego (placeholder),
a `clearTooltip` opisuje przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — przekaż zwracany przez niego obiekt przez operator spread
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

`variant` przyjmuje wartość `'input'` (domyślnie) lub `'calendar'`; przekaż
`translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` oraz
`retry` dla ładowanej na żądanie paczki `@mui/x-date-pickers`, pobieranej przy
pierwszym otwarciu okna — klawisz Escape i przycisk Anuluj pozostają aktywne podczas ładowania, przycisk Zastosuj czeka
na załadowanie i zwalidowanie pól, a błąd ładowania wyświetla baner z `role="alert"`
i przyciskiem ponowienia). Eksportowany jest również komponent `<DateRangeInput>`
(dwupolowy formularz wbudowany, otwierający okno dialogowe po naciśnięciu Enter lub Spacji i synchronizujący zewnętrzne
aktualizacje `startDate`/`endDate` nawet podczas ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do wprowadzania czasu trwania (TTL, limity czasu). Wartość to czas trwania
**w sekundach** (`null` = bezterminowo/bez ograniczeń):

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

Lista rozwijana krajów ISO 3166 z flagami i wyszukiwaniem. Jest
**pozbawiona wbudowanych zasobów** — konsument dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i przekazywana zmiana to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu. Właściwość
`toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną
konfigurację `{ items: [...] }` — nie samą tablicę:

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

Zmiany są dostarczane synchronicznie podczas transakcji edytora; opóźniaj (debounce) kosztowny zapis lub podglądy po stronie aplikacji hostującej, a nie w głównym szkicu.
Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu
niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie mogą zostać aktywowane;
`useToolbarState` wylicza `canUndo` i `canRedo` niezależnie, więc pusty
stos cofania nigdy nie blokuje ponawiania.

Aby zmniejszyć rozmiar paczek na trasach niewymagających podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby uzyskać te
  same presety paska narzędzi i zwykłe edytowalne bloki kodu (z zachowaniem atrybutu
  języka bloku kodu) bez dołączania gramatyk lowlight ani selektora języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z
  `@omnitron-dev/prism/components/tiptap-renderer` do wyświetlania tylko do odczytu
  bez wciągania zależności edytora.

Formatem zapisu jest dokument JSON z TipTap — przenośny między
trybem edycji i podglądu, indeksowalny do wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML.
(Eksport renderera to `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej zawartości.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` zintegrowany z routerem, aby wewnętrzne odnośniki działały po stronie klienta).

Podczas renderowania Markdown i oczyszczonego HTML bez gramatyk podświetlania składni
zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z
`@omnitron-dev/prism/components/markdown-view` — uruchamia on `rehypeRaw` →
`rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje `embeddedMedia="text"`,
pomijając jednocześnie `rehype-highlight` (`Markdown` w `content-renderer` opakowuje
`MarkdownView`, dodając podświetlanie składni).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + klawisz Meta danej platformy) — wystarczy przekazać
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
shortcut?, onSelect }`. Dopasowanie rozmyte działa po tytule i słowach kluczowych; nawigacja
strzałkami + Enter; Esc zamyka okno. Przekaż `open` / `onOpenChange`, aby
użyć trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Stan jest scentralizowany: zadeklaruj `filters`
(typu `FilterConfig[]`), przechowuj pojedynczy obiekt `values` i aktualizuj go przez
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

Każdy filtr to `{ key, type, label, options?, … }`. Moduł
eksportuje również komponenty `AdminDataTable`, `StatusChip` oraz `AmountCell` dla
tabel administracyjnych (możesz też zaimportować sam `AdminDataTable` z
`@omnitron-dev/prism/components/admin-filters/admin-data-table` i sam `StatusChip`
z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby nie wciągać
całego paska filtrów i zbiorczego eksportu ikon do chunku trasy). Przekaż
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do
`AdminDataTable`, aby zlokalizować pola wyboru wierszy i komunikaty o zaznaczeniu.
(Nie ma eksportu `<AdminFilters>` ani
wbudowanego zapisu jako widok.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search`
rozciąga się, aby wykorzystać wolne miejsce; kontrolki wyboru i zakresu kurczą się, zanim
przekroczą dostępną szerokość. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi.

Zakresy dat przechowują pola `<key>From` i `<key>To`, a zakresy liczbowe — `<key>Min` i
`<key>Max`. Aktualizacja zakresu dat emituje oba krańce w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Przekaż `dateRangeTranslations` oraz
`dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola
`date-range` i wyskakujące kalendarze; właściwość `placeholder` ustawiona dla konkretnego wpisu
`date-range` nadpisuje wspólny placeholder zakresu dat. Częściowy zakres, w tym
wartość zero, liczy się jako aktywny i może zostać zresetowany. `onReset` pozwala aplikacji hostującej przywrócić
własne wartości domyślne.

## Układ i narzędzia {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pl" />

Panel boczny — z lewej, prawej, góry lub dołu:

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

Użyj `width` dla krawędzi lewej/prawej oraz `height` dla górnej/dolnej
(nie ma predefiniowanej właściwości `size`). Warianty określane przez właściwość `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu tła
- `persistent` — przesuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści układający elementy w stosie pionowym (spójny `gap` między sekcjami,
opcjonalny `fill`). **Nie** renderuje nagłówka z tytułem ani okruszkami nawigacyjnymi
— dodaj nad nim `<Breadcrumbs>` + nagłówek lub użyj gotowego układu. Do okruszków użyj samodzielnego komponentu `<Breadcrumbs>`
(powyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków na bieżącej
stronie. Każdej stronie nadaj stabilne ID oraz `href`, aby można ją było otworzyć w nowej karcie.
Przekaż ID bieżącej strony jako `activeId`. Dla rozdziału, który jedynie grupuje tematy,
podaj jego `children` i pomiń `href`.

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

W statycznym układzie Lumen `DocSidebar` automatycznie rejestruje inicjalizator dla
bieżącej strony. Niestandardowy indeks może korzystać z tego samego mechanizmu.
Umieść jego element główny **wewnątrz** przewijalnego `nav` lub `aside`. Użyj stabilnego
tytułu oraz ID pierwszego elementu zarówno po stronie serwera, jak i klienta.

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

Lumen zbiera po jednym inicjalizatorze na dokument. Uwzględnia fokus klawiatury,
docelowe fragmenty w panelu bocznym oraz ręczne przewijanie przez czytelnika. Hook
serwerowy zwraca pusty obiekt, gdy brak renderera zbierającego lub gdy mechanizm jest
wyłączony. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

Komponent `<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie
ma podkomponentu `<Accordion.Item>`). Domyślnie otwarty może być tylko jeden panel; przekaż
`multiple`, aby umożliwić otwarcie wielu paneli jednocześnie:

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
Eksportowany jest również wygodny komponent opakowujący `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym obramowaniem gradientowym — oraz `MotionLazy`, providera, który
leniwie ładuje funkcje framer-motion (nie ma ogólnego wrappera
wejścia `<Animate type="fade-up">`):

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

Osadza grafikę SVG i nakłada kolor za pomocą maski CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowany w aplikację panel ustawień (tryb motywu, układ, zestaw kolorów).
Opakuj aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj go przez hook `useSettingsDrawer` — nie ma
pojedynczego komponentu `<Settings>` z właściwościami `open`/`onClose`:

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

Stan jest oparty na magazynie ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) — utrwalanym w localStorage.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje strumień zmian (nie ma pojedynczego komponentu `<Changelog>`
— utwórz `<ChangelogTimeline>` z podkomponentów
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

## Dostępność — w całym katalogu {#accessibility--across-the-catalog}

Każdy komponent interaktywny zapewnia:

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych/panelach bocznych,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamknięciu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach,
  kreatorach krokowych, palecie poleceń i podglądzie lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — pomocniczy styl `srOnly`, komponent `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków zawierających tylko ikonę
  i wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności MUI v9,
który domyślnie spełnia standard WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardową właściwość `ref`. React 19 przekazuje `ref` bezpośrednio przez właściwości
— nie ma **żadnego wrappera `forwardRef`**, przez który trzeba by się przebijać,
a miejsca wywołania również nie wymagają `React.forwardRef`.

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

Komponenty udostępniające interfejs imperatywny dołączają jego typ
poprzez pole `ref?: Ref<HandleType>` w swoim interfejsie właściwości
— identyczna ergonomia w miejscu wywołania, bez konieczności używania `useImperativeHandle`
po stronie odbiorcy.

## Właściwości slotów MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zachowania wstecznej kompatybilności, ale w trybie deweloperskim MUI v9 emitują ostrzeżenie
o wycofaniu — przy każdej zmianie w kodzie migruj je do `slotProps={{ input: { … } }}`
itd.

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
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) oraz Autocomplete
(`componentsProps` → `slotProps`).

## Importy komponentów {#per-component-subpaths}

Dla poniższych komponentów użyj głównego punktu eksportu. [Indeks pakietów](../../reference/api-index.mdx) zawiera dedykowane punkty wejścia dla większych modułów, takich jak mapa i edytor badań.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Eksportowane dodatkowo {#also-exported}

Te elementy są eksportowane z `@omnitron-dev/prism/components`, ale nie miały dotąd
własnych sekcji. Poniżej wymieniono je wraz z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów — brakowało tylko informacji,
że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze podczas montowania, dzięki czemu **zmienne wysokości działają** poprawnie, a wiersz może się rozszerzyć bez psucia przewijania. Utrzymuj stabilność `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby buforowane pomiary wierszy przetrwały przewijanie i niepowiązane przerenderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz `Dialog` (stosuje `contain: 'content'` zamiast `'strict'`, aby obszary widoku o automatycznej wysokości pozostały widoczne). `onEndReached` mierzy rzeczywisty dystans przewijania względem `loadMoreThreshold` i uruchamia się raz na przekroczenie progu (oraz ponownie, gdy dopisana końcówka nadal mieści się w zakresie) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każde bezpośrednie dziecko w komórkę siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, do którego renderuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja po dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (w `content-renderer`) dodaje podświetlanie składni; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) renderuje oczyszczony Markdown + HTML bez gramatyk podświetlania |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu bez ładowania całego zbioru danych selektora (samodzielny punkt eksportu `@omnitron-dev/prism/components/emoji`; stan błędu SVG Twemoji pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który przełącza się na ikonę zastępczą, gdy źródło zawiedzie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert umieszczony w przepływie treści zamiast na krawędzi strony. Zasady obsługi błędów formularzy opisano w sekcji [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którymi nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, z myślą o którym zbudowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Wiersze legendy, których można używać niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i są opisane powyżej. Elementy, z których są
złożone — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji wykraczający poza cztery
gotowe warianty. Sięgaj po nie tylko w takim przypadku; gotowe warianty zawierają pełne wsparcie
dostępności.

### Pozostałe komponenty {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają swoją własną
stronę: [Mapy](./maps.md). Pola `Field.*` znajdują się w sekcji [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania Markdown → typowany dokument → React z zachowaniem źródła. Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Moduł obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje (admonitions), zakładki, KaTeX oraz ścisłe diagramy Mermaid. Funkcja `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. Dyrektywy `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety są zwykłymi komponentami React należącymi do aplikacji hosta, wyposażonymi w jawną, wersjonowaną walidację właściwości. Źródło nie może importować kodu JavaScript, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu osobno, a nie do stanu współdzielonego w całym procesie. `TipTapRenderer` udostępnia również właściwości `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML oraz nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym zaufaniem (`trust`) oraz limitami rozwinięć i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest oczyszczany (sanityzowany) i wyświetlany jako odizolowany obraz SVG, co pozwala zachować style układu bez wstrzykiwania do strony arkuszy CSS pochodzących z dokumentu. Aktywne elementy i odnośniki są usuwane; granica obrazu w przeglądarce blokuje wykonywanie skryptów i ładowanie zasobów zewnętrznych. Zmiany motywu są serializowane. Diagramy są wyśrodkowywane do swojej naturalnej szerokości, a na wąskich ekranach zmniejszają się do 75% przed włączeniem przewijania poziomego; niestandardowe renderery mogą ponownie wykorzystywać funkcje `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używających jawnych kotwic nagłówków `{#id}`, odnośników do fragmentów z przestrzenią nazw oraz bloków wyróżnień w stylu Docusaurusa (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżonych wyróżnień z dodatkowymi dwukropkami, dosłownych niedomkniętych znaczników otwierających, nienaruszonych bloków kodu wewnątrz kodu/wzoru/surowego HTML oraz wyróżnień umieszczonych bezpośrednio po pełnym komentarzu HTML lub prostym sparowanym tagu `<div>`). Na potrzeby renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują właściwość `embeddedMedia="text"`, która wyświetla opisy obrazów, pozostawiając zwykłe odnośniki klikalne. Limity źródła, drzewa AST, bloków i krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać polityk dostępności, zasobów, sieci oraz uprawnień hosta. Ten renderer odpowiada za prezentację, a nie za weryfikację dowodów czy domenową semantykę dowodową. To host zarządza niezmienną tożsamością rewizji, weryfikacją skrótów (digest), autoryzacją i publikacją. Nieznane lub błędne bloki zachowują treść źródłową zamiast udawać udaną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Edytor naukowy zorientowany blokowo, wykorzystujący Tiptap/ProseMirror oraz ten sam kontrakt dla Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

Właściwość `initialSource` ma charakter wyłącznie początkowy — nie jest to ciąg znaków aktualizowany w trybie sterowanym przy każdym naciśnięciu klawisza. Zmień klucz `key` w Reakcie przy wczytywaniu kolejnej edycji lub jawnym rozwiązywaniu konfliktu. Funkcja zwrotna `onChange` otrzymuje synchroniczną, niezmienną migawkę `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie musi czekać na opóźnioną (debounced) aktualizację. Zapisuj zwrócony Markdown, a nie wewnętrzny format JSON z ProseMirror. Host odpowiada za rewizje, autoryzację, żądania zapisu, obsługę konfliktów oraz współpracę wielu użytkowników.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `initialSource` | Początkowy Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w referencji (ref), aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | Metody `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i powierzchnię edytowalną. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Etykiety elementów sterujących edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy pasek boczny bloku (domyślnie `true`). Skróty klawiszowe pozostają dostępne po jego ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy pasek boczny oferuje wstawianie oraz menu bloku przy wskazanym kursorem lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + strzałka w górę/w dół przesuwa bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory oraz zachowują pozycję kursora wewnątrz przenoszonego akapitu. Każda pojedyncza operacja na bloku stanowi niezależny krok cofania (undo), oddzielony od sąsiedniego pisania. Etykiety `blockMenu` oraz `dragBlock` można lokalizować. Dla całego dokumentu montowany jest tylko jeden pasek boczny; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycja całego dokumentu oraz kodu źródłowego bloku są jawnymi operacjami. Przełączenie na `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy przycinane; jeśli filtr ProseMirror odrzuci transakcję edycji dokumentu, źródła bloku lub odnośnika, edytor zgłasza błąd `source_rejected` i pozostawia okno dialogowe otwarte z nienaruszonymi danymi użytkownika.

Nietknięte bloki zachowują oryginalne znaki końca linii oraz składnię. Edytowane obsługiwane bloki są serializowane z użyciem sekwencji ucieczki Markdown. **Nie** oznacza to gwarancji zachowania identyczności co do bajtu po każdej edycji: transfer HTML przez schowek może kanonizować zwykły Markdown. Atomy wzorów, nieprzezroczyste źródło naukowe oraz obsługiwane formatowanie są zachowywane. Odnośniki referencyjne, wyrównane tabele oraz nieznane konstrukcje pozostają blokami źródłowymi zamiast podlegać destrukcyjnemu przybliżaniu. Identyfikatory bloków sesyjnych nie są stabilnymi identyfikatorami publikacji ani cytowań; niezmienną tożsamość edycji oraz lokalizatory źródła należy utrzymywać w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror. Serializacja oraz walidacja strukturalna wciąż wiążą się z kosztem proporcjonalnym do rozmiaru dokumentu, a widoki węzłów Reakta również mają swój narzut. Opóźnienie wprowadzania danych w przeglądarce należy mierzyć oddzielnie od parsowania lub serializacji; nie udziela się gwarancji stałego czasu edycji ani obsługi dowolnego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow do prezentacji typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest pełnoprawnym węzłem posiadającym uporządkowane, nazwane wystąpienia wejściowe oraz wyjściowe; nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie poświadcza prawdziwości relacji. To host określa, czy reprezentuje ona cytowanie, hipotezę, wyprowadzenie czy inny typ powiązania. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane tożsamości oraz wiszące referencje. Identyfikatory encji oraz relacji posiadają niezależne przestrzenie nazw.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `data` | Struktura `KnowledgeGraphData` zawierająca encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane elementy sterujące, instrukcje oraz komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym czyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczane przez hosta dla projekcji `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie jest to semantyczna mutacja grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem wiersza, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie oraz integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny obszar roboczy na pełnym ekranie, którego okno dialogowe pobiera nazwę dostępną z widocznego tytułu grafu (`aria-labelledby`), zachowując przy tym zaznaczenie oraz układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` oraz `labels.collapse` lokalizują te elementy sterujące). Dostępne z klawiatury elementy sterujące indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie raportuje pominięte relacje. Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w takim widoku nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie stanowi mechanizmu kontroli dostępu, limitu przechowywania ani zamiennika stronicowania po stronie serwera. Domyślna siatka jest deterministycznym układem startowym, a nie porządkiem przyczynowym. Użyj `entityNodeId` oraz `relationNodeId` podczas dostarczania współrzędnych.

Etykiety ról współdzielą jedną warstwę rozmieszczania opartą na pomiarach. Każde uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, włącznie z powtarzającymi się uczestnikami. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i rozmieszcza pola z dala od innych etykiet oraz węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego ich własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje układu minimalnego globalnie ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent ponownie oblicza rozmieszczenie po zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię przestrzeni. Przycisk dopasowania widoku uwzględnia etykiety wykraczające poza obrys węzłów; kolejne edycje zachowują bieżący obszar widoku (viewport) użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie obszaru widoku (viewport culling) nie może po cichu odrzucać ról ani zmieniać ich położenia. Właściwość `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną, uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury. Użyj hooka `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) przy jednoczesnym zachowaniu fokusu.

### Wybór silników i zakres funkcji {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, co pozwala uniknąć wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe oparte na ProseMirror; Lexical oferuje odrębny stan edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają inne kontrakty integracji. Żadne z tych rozwiązań nie jest automatycznie szybsze przy tym rodzaju obciążenia. Wybrana ścieżka spaja w jednym kontrakcie projekt MUI po stronie aplikacji hosta z Prism, zachowanie formatu Markdown oraz renderowanie treści naukowych. [Wskazówki wydajnościowe](https://tiptap.dev/docs/guides/performance) Tiptap stanowiły podstawę dla subskrypcji transakcji oraz izolowanego renderowania w React.

Do tworzenia interaktywnych diagramów relacji z możliwością inspekcji wykorzystywany jest React Flow. Jego [wskazówki wydajnościowe](https://reactflow.dev/learn/advanced-use/performance) określają zasady budowania stabilnych komponentów węzłów, memoizowanych projekcji oraz ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie aplikacji hosta w przypadku widoków zagregowanych po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń należące do aplikacji; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera on płatnego szablonu Tiptap Notion. Styl interakcji blokowej nie stanowi formatu przechowywania ani modelu dowodowego. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, wersje robocze offline, komendy semantyczne specyficzne dla domeny oraz weryfikacja dowodów wymagają jawnych protokołów po stronie aplikacji hosta i nie wynikają z samej obecności kontrolek blokowych. Przeglądarkowy zestaw testów akceptacyjnych obejmuje rzeczywiste przeciąganie, nawigację klawiaturą, wąskie ciemne układy, dostępność oraz dokładne migawki zserializowanego kodu źródłowego. Osobna próbka pisania na 2000 blokach rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie metryka INP z warunków rzeczywistych ani deklaracja bycia najszybszym edytorem.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / narzędzie pomocnicze | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwaniem (zbiór danych ~80 kB gz; importuj przez jego ścieżkę podrzędną, aby ograniczyć go do danej trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer oczyszczonego Markdown + HTML bez gramatyk podświetlania składni |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny widok TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównania liczbowego ze wspólnym zakresem i rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) z zachowaniem fokusu |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od serwera funkcje formatujące dokładne liczby dziesiętne i kwoty kryptowalutowe (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od serwera fabryka monitora aktualizacji bez React ani MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS, responsywną właściwością `itemWidth` oraz strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Uwzględniający lokalizację chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot reklamowy w wariancie `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Hook stanu akordeonu (tryb sterowany i niesterowany) |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywne wyzwalanie granicy błędów oraz funkcje parsujące ramki stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów Markdown oraz funkcje konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty poprzez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera zarówno kod JavaScript, jak i deklaracje typów w publikowanej kompilacji, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień oraz tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oraz dedykowane ścieżki podrzędne arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Użyj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` w aplikacjach ze stałym kierunkiem LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania, a także niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, aby uniknąć zależności interfejsu klienta. Główny plik eksportujący (barrel) pozostaje kompatybilny, jednak selektywne importy dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki aplikacji
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
