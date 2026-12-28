---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna również przy wyłączonym JavaScripcie.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacja zwrotna](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Prezentacja danych](#data-display) |
| Nawigacja między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczenie układu strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Zbudowanie przestrzeni roboczej dokumentu | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować kompletne sekcje ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacja zwrotna {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład zaczyna się w poprawnym stanie. Wybierz **Pokaż błąd walidacji**, aby sprawdzić działanie
`FormAlert`; komunikat należy wyłącznie do tego przykładu.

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
| `title` | `ReactNode` | — | Pogrubiony wiersz nagłówkowy |
| `onClose` | `() => void` | — | Renderuje przycisk zamykania |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Akcent wizualny |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Wyświetla przycisk zamykania |

**`<FormAlert>`** to kanoniczny komponent dla **wbudowanych (inline)** błędów
formularza — powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń
w tle. Domyślnie używa `severity="error"`; treść komunikatu przekaż jako
**children** (nie ma właściwości `error`). Połącz go z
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

Pozostaw edytor zamontowany, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na
aplikację i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytująca (reader) należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod adresem `/build.json`, a dokument HTML zawiera pasujący tag `<meta name="build">`.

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

Powyższy reader porównuje jedynie identyfikatory kompilacji. W przypadku prac serwisowych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy wstrzymanie (hold). Zdecyduj, jak
wyświetlać każdy ze stanów przed włączeniem odpowiedzi blokującej.

| Migawka | Co widzi użytkownik | Kiedy ulega zmianie |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to również początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujący komunikat | Opcjonalne pole `checkAt` w milisekundach epoki żąda kolejnego odczytu. Osiągnięcie tego czasu nie może rozpocząć wstrzymania. |
| `holding` | Okno modalne z wymaganym polem `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac serwisowych. |
| `unconfirmed` | Komunikat blokujący pozostaje otwarty | Odczyt nie powiódł się lub utracono połączenie podczas wstrzymania. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite (preload error). Sam błąd zasobu nie dowodzi istnienia aktualizacji. |

Hook `useUpdateMonitor` uruchamia i zwalnia obserwator wraz z cyklem życia swojego komponentu.
Domyślne interwały to 60 sekund w trybie zwykłym oraz 5 sekund w stanie blokady.
Limit czasu odczytu wynosi 5 sekund. Ukryte karty lub karty w trybie offline wstrzymują odpytywanie i
ponawiają sprawdzenie po powrocie. Sam nieudany odczyt nie może zdjąć wstrzymania. Pozostaw
formularz zamontowany pod oknem modalnym. Klawisz Escape i kliknięcie tła nie zamykają
go. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz wspólne
przestrzenie badawcze. Samo otwarcie okna nigdy nie oznacza automatycznie elementów jako przeczytanych;
host dostarcza autoryzowaną, stronicowaną listę `items: NotificationCenterItem[]`,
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
kontenera snackbar — owiń swoją aplikację komponentem `<SnackbarProvider>` (z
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
| ---- | --- | --------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Opcje `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` skonfiguruj bezpośrednio na `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` to komponent kontrolowany — przekaż właściwości `open` /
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

Funkcja `onConfirm` może być asynchroniczna — przekaż `loading`, aby wyświetlić spinner
podczas jej wykonywania. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

W przypadku długich przeglądów operacyjnych, w których tytuł oraz przyciski decyzji muszą pozostać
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

Standardowa podpowiedź (tooltip) MUI z integracją motywu Prism. Owiń nią
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały ekran — typowym zastosowaniem jest fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu za pomocą `slots.progress` / `slotProps.progress`.
Eksportowane są również komponenty `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany element zastępczy (placeholder) wyświetlany podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). W przypadku złożonych placeholderów użyj
dedykowanych eksportów `<CardSkeleton>` oraz `<TableSkeleton>`.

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
wbudowanych nazwanych ilustracji). `icon` jest renderowana wewnątrz
okrągłego kolorowego kontenera; `illustration` jest renderowana w niezmienionej postaci.
`SearchEmptyContent` oraz `LoadingEmptyContent` to gotowe warianty.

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
w procedurach obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów obiektu window.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami
stosu wywołań w trybie deweloperskim).

Umieść granicę błędów (boundary) trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` spowoduje błąd, granica
wyświetli fallback jeden raz. Kolejna zmiana kluczy resetuje
już widoczny fallback. Zapobiega to ponownemu próbowaniu nieudanej trasy podczas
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
(Nie ma jednego zbiorczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub ciąg znaków
ISO), a nie przez określony czas trwania: przetrwa ponowne zamontowanie oraz
przełączenie karty w tło — w obu tych sytuacjach zwykły licznik czasu trwania zawodzi.
`totalMs` jest jedynie mianownikiem dla wypełnionej części okręgu — pomiń
go, a pierścień zacznie jako pełny. Przełącza się na `warningColor` poniżej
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

`StatCard` przyjmuje `label` i `value` (oba wymagane), a także
`change` (wartość procentową renderowaną ze wskazaniem kierunku), `icon`,
`color`, `subtitle` oraz `loading`. Rozszerza
`Omit<CardProps, 'children'>`, więc `title` jest prawidłowym propem —
dziedziczonym z `Card` — ale odpowiada za *nagłówek karty*, a nie za
samą statystykę. Kafel z przekazanymi `title` i `total` renderuje nagłówek z
pustą statystyką poniżej, dlatego błędna para propów na pierwszy rzut oka nie wygląda na
zepsutą. W wąskich kontenerach `StatCard` używa inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
po przekazaniu `icon`): kolumna tekstowa zawija się czysto (`minWidth: 0`,
`overflowWrap: 'anywhere'`), szkielety ładowania ograniczają szerokość do `maxWidth: '100%'`, a
dekoracyjny wrapper `icon` (`aria-hidden="true"`) chowa się automatycznie poniżej
`10rem`.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł w nagłówku karty |
| `subheader` | `ReactNode` | — | Podtytuł w nagłówku karty |
| `headerAction` | `ReactNode` | — | Slot w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie paddingu zawartości |

Komponent Card rozszerza `Card` z MUI, więc propsy MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane dalej. Eksportowane są również `CardSection` oraz `StatCard`.
Karty zazwyczaj układa się w komponencie `<Grid>` — sam `<Card>`
nie zarządza układem.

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
| `src` | `string` | — | URL obrazu; w razie braku używa inicjałów |
| `name` | `string` | — | Do generowania inicjałów i tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Wariant zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkownicy są wizualnie rozpoznawalni
nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
Do nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>` (z propami `count` /
`max`); `<StatusDot>` renderuje samodzielną
kropkę statusu:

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

`max` ogranicza wyświetlaną wartość, dodając przyrostek `+` (`99+`);
`variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Niskopoziomowa tabela. W większości tabel aplikacyjnych lepiej wybrać
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (reeksportowany z `components/admin-filters`),
które dodają filtrowanie, sortowanie, stronicowanie oraz akcje wiersza.

`<Table>` jest sterowana konfiguracją — przekaż `columns` + `data` (nie jest
to kompozycja w stylu MUI z `<TableRow>` / `<TableCell>`):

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
Komponent obsługuje również propsy `selectable`, `sortable`, `paginated`
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` korzystają z
ograniczonego, dostępnego z klawiatury komponentu `TableViewport` z lokalizowalną etykietą `scrollLabel`.
Stronicowanie pozostaje poza obszarem przewijania i dopasowuje się do szerokości kontenera;
`maxHeight` ogranicza wysokość wierszy. Przyklejone komórki nagłówka używają nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` akceptują klawisze Enter i Spacja, gdy fokus znajduje się bezpośrednio na wierszu;
zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub propa `sx` tabeli, aby zachować czytelność kolumn.
`AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Trzymaj stronicowanie poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane
wierszy, sortowanie ani drugą implementację stronicowania.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pl" />

Wrapper na ApexCharts z domyślnymi ustawieniami uwzględniającymi motyw.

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

`useChart` scala Twoje nadpisania z domyślnymi ustawieniami motywu Prism
(kolory, linie siatki, podpowiedzi, czcionki). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
stylowania.

Osobny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem barrel komponentów aplikacji. Biblioteka do rysowania wykresów ładowana jest leniwie. Liczbowe wartości wysokości rezerwują
miejsce na wykres podczas ładowania; wrapper może zmniejszać się wewnątrz obszarów roboczych flex/grid.
Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS.
Ustawienie `prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

Dla operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet czasu
lokalnego/UTC. `{ x, y: null }` reprezentuje brakujące próbki; nie zastępuj ich zerami ani nie łącz
długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę
tabelaryczną, gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi
przyciskami obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **children** (a nie jako prop z tablicą `slides`):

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

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie rozpakuj
`getLightboxProps()` na komponencie `<Lightbox>` (który przyjmuje tablicę
`slides`). Nie ma propa `controller`:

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

Nawigacja klawiaturą (strzałki, Esc), kontrolki powiększenia, miniatury,
licznik, opcjonalne przyciski pobierania/udostępniania.

### Wybór punktu na mapie {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

Wybierz punkt na lokalnej warstwie GeoJSON, przesuwaj mapę lub wyczyść wybór. Przykład działa z wbudowanym workerem mapy i własnymi danymi.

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

Dodaje: kontener o stałych proporcjach przez `ratio` (brak przesunięć układu),
obsługę błędu ładowania (URL `fallbackSrc` lub `fallback` jako ReactNode),
domyślne leniwe ładowanie (wyłączane przez `disableLazy`) oraz
opcjonalny `placeholder` na czas ładowania. (Nazwa propa to `ratio` — nie
`aspectRatio`.)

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

Każdy tag to `{ id, name, slug, postCount, … }`; chmura skaluje
rozmiar tagów proporcjonalnie do `postCount`. `variant="list"` renderuje
zamiast tego listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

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
| ---------- | --- | --------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Zachowuje ostatni okruszek jako klikalny |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot na akcję po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki w
nawigacji okruszkowej działały po stronie klienta. Elementom nadrzędnym nadaj rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez właściwości `href`. Bieżąca strona jest ogłaszana przez `aria-current="page"`. Ta witryna zawiera poprawkę Prism, która zapewnia czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Dobrze współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (typu `MenuItemDef[]`) i
zarządzaj stanem otwarcia oraz zakotwiczenia za pomocą hooka `useMenu`. Nie ma
komponentów podrzędnych `<MenuItem>` / `<MenuDivider>`:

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
Eksportowany jest również wariant `<ContextMenu>` do menu kontekstowych pod prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest
sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego
`<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczny dobór) lub jawnych wariantów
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

<PrismExample example="nav-card" hydrate="visible" locale="pl" />

Kompaktowe karty do centrów nawigacyjnych. `<NavCard>` nawiguje przez
`to` + `linkComponent` (a nie `href`); `icon` ma typ `ReactNode`.
`<NavCardGrid>` automatycznie zawija kafelki na podstawie `minTileWidth` (bez stałej
liczby `columns`):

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

Konstruktor nawigacji w panelu bocznym. `<DashboardLayout>` używa go
wewnętrznie; możesz też korzystać z niego samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda ma
opcjonalny `subheader` oraz tablicę `items` (stan aktywny jest
wyznaczany automatycznie na podstawie routera):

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

Pasek ładowania na górze strony — wyświetla się podczas przejść między trasami. Przekazuj
mu bieżące `pathname` (oraz opcjonalnie `search`) z
routera; kończy animację, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100ms) zapobiega migotaniu przy szybkich przejściach.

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać stepper
boczny. `StepperActions` + `useStepper` obsługują połączenie akcji dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs`
z elementami `{ value, label, content }` albo złożyć komponent z podrzędnych
`<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie `value` / `label`
każdego panelu i renderuje aktywny. `onChange`
otrzymuje bezpośrednio nową wartość.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy
potrzebujesz go poza komponentem.

Niekontrolowane zakładki wybierają pierwszy dostępny element. Jeśli wszystkie elementy są wyłączone, nie ma
aktywnego panelu. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację utrzymuj
wybór w kontrolowanym stanie `value` i `onChange`. Wybrana zawartość pozostaje
czytelna, podczas gdy `disabled` blokuje interakcję; ponowne włączenie zakładek zachowuje ten
wybór.

Aby umożliwić indywidualne zamykanie zakładek, ustaw `closable: true` dla każdego elementu i przekaż
`onClose(value)`. Ikona zamknięcia stanowi część danej zakładki, a klawisz **Delete** zgłasza
żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie zamknięcia nie zaznacza nieaktywnej zakładki.
`closeDisabled` wstrzymuje możliwość zamknięcia przy zachowaniu możliwości wyboru;
`closeLabel` dostarcza zlokalizowaną nazwę dla technologii asystujących. Te same opcje działają na
elementach podrzędnych `TabPanel`. Zamknięcie jest żądaniem: kod wywołujący odpowiada za potwierdzenie i
usunięcie, a w trybie kontrolowanym także za wybór nowej zakładki. Po usunięciu fokus przechodzi na kolejną dostępną
zakładkę lub na poprzednią przy zamknięciu ostatniej. Po usunięciu wszystkich zakładek
kod wywołujący powinien przenieść fokus na kontrolkę tworzenia nowej zakładki lub inną logiczną
następną akcję. Domyślnie zakładki pozostają niezamykalne.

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

Owiń zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar
za pomocą `<ScrollSpySection id="…">` i odczytuj widoczną w kadrze sekcję
z hooka `useScrollSpy()` (`activeId`), aby sterować własną
nawigacją. Nie ma gotowego, zbiorczego widżetu nawigacji `<ScrollSpy items={…}>`:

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

Śledzi, która sekcja znajduje się w widoku, za pomocą `activeId`. Używane na stronach
dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę za każdym razem, gdy zmienia się trasa —
przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Ten komponent resetuje pozycję przewijania przy nawigacji — nie jest to pływający
przycisk „przewiń na górę”. Do tego służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Spójne między przeglądarkami stylowanie natywnego przewijania. Przy precyzyjnym wskaźniku uchwyt paska jest
przezroczysty w stanie spoczynku i pojawia się po najechaniu na kontener lub po przeniesieniu fokusu klawiaturą do jego wnętrza.
Zmiana widoczności nie zmienia rozmiaru obszaru przewijania. Obsługa dotykowa oraz tryb wymuszonych kolorów
zachowują widoczność i dostępność natywnych kontrolek.

`autoHide` domyślnie ma wartość `true`; ustaw `autoHide={false}`, aby uchwyt był widoczny na stałe.
`hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu możliwości przewijania.
Wspólny CSS bazowy nadaje zagnieżdżonym obszarom z przepełnieniem takie samo zachowanie.

## Pola wejściowe i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** grupująca pola formularza zintegrowane z `react-hook-form` —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole pobiera dane
z otaczającego `FormProvider` z biblioteki `react-hook-form` po kluczu `name`:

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

Dostępne elementy obejmują `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` oraz inne.

Każde pole tekstowe rozszerza propsy komponentu `TextField` z MUI o następujące właściwości:

| Prop | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole formularza react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z komponentu `TextField` w MUI |

Po owinięciu formularza w [`<SchemaProvider>`](./forms.md) komunikaty ze schematu Zod
automatycznie trafiają do pól (z obsługą i18n); `rules`
nadpisuje ustawienia dla wybranego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielki znacznik statusu lub kategorii (nie jest to element `<label>` formularza HTML). Użyj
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
`soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety `soft`
mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego z powierzchnią
typu `paper` z motywu, a nie względem samego koloru `paper`. Wybierają odcień o kontraście
co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism.
Obsługuje to także presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
odwrócone (`inverted`) używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu oraz niestandardowym prefiksem. Zwykłe
palety MUI bez odpowiedniego odcienia lub kolory marki, które można rozwiązać dopiero po stronie
przeglądarki, przechodzą na semantyczny kolor tekstu. Prop `sx` może nadpisać wygląd;
przy zmianie powierzchni lub koloru tekstu należy sprawdzić uzyskany kontrast. Oprócz koloru
warto zachować opis słowny stanu i stosować czytelne rozmiary tekstu wewnątrz skalowanych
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

Gdy `debounce > 0`, funkcja `onChange` wywołuje się po tylu milisekundach od chwili, gdy
użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to ręcznego podpinania
`useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest
wbudowany. `aria-label` nadaje nazwę polu niezależnie od jego placeholdera;
`clearTooltip` opisuje przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane hookiem
`useDateRangePicker` — rozłóż wartość zwracaną przez hooka na jego propsach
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

`variant` przyjmuje `'input'` (domyślnie) lub `'calendar'`; przekaż
`translations`, aby zlokalizować okno dialogowe. Eksportowany jest również komponent `<DateRangeInput>`
(dwupolowy formularz w jednej linii).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do wprowadzania czasu trwania (TTL, limity czasu). Wartość to czas trwania
**w sekundach** (`null` = bezterminowo/na stałe):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość typu `number | null` (w sekundach). Przekaż `labels`,
aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166 z flagami i wyszukiwaniem. Jest
**pozbawiona wbudowanych zasobów** — konsument dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza żadnych danych
o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i zmiana mają postać kodu ISO 3166-1 alpha-2 pisanego małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego oparty na TipTap oraz renderer tylko do odczytu. Prop
`toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację
`{ items: [...] }` — nie przyjmuje zwykłej tablicy:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne operacje zapisu lub podglądy należy opóźniać (debounce) po stronie hosta, a nie w głównym szkicu dokumentu.

Formatem przechowywania jest dokument JSON z TipTap — przenośny między
trybem edycji i podglądu, indeksowalny do wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML.
(Eksportowany renderer to `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej zawartości.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Propsy: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` świadomy routera, aby linki wewnętrzne działały po stronie klienta).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + klawisz meta systemu) — wystarczy przekazać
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
shortcut?, onSelect }`. Obsługuje rozmyte dopasowanie po tytule i słowach kluczowych;
strzałki + Enter zatwierdzają wybór, Esc zamyka paletę. Przekaż `open` / `onOpenChange`, aby przejść
w tryb kontrolowany.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek narzędzi filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Stan jest scentralizowany: zadeklaruj `filters`
(tablicę `FilterConfig[]`), utrzymuj pojedynczy obiekt `values` i aktualizuj go przez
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
eksportuje również komponenty `AdminDataTable`, `StatusChip` i `AmountCell` dla
widoków tabel administracyjnych. (Nie ma eksportu `<AdminFilters>` ani
wbudowanej funkcji zapisu widoku.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search`
rozciąga się, aby wykorzystać wolną przestrzeń; listy wyboru i zakresy zwężają się, zanim mogłyby
wyjść poza kontener. Użyj jednego pola wyszukiwania z debounce na pasek narzędzi.

Zakresy dat zapisują pola `<key>From` oraz `<key>To`; zakresy liczbowe zapisują `<key>Min` oraz
`<key>Max`. Aktualizacja zakresu dat emituje oba krańce w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Przekaż `dateRangeTranslations` i
`dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola `date-range`
oraz wyskakujące kalendarze; prop `placeholder` na pojedynczym wpisie `date-range`
nadpisuje wspólny placeholder zakresu dat. Częściowy zakres, w tym
liczbowe zero, jest traktowany jako aktywny i można go zresetować. `onReset` pozwala hostowi przywrócić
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

Użyj `width` dla krawędzi lewej/prawej oraz `height` dla krawędzi górnej/dolnej
(nie ma gotowego propa `size`). Warianty określane przez prop `variant`:
- `temporary` (domyślnie) — nakładka, zamyka się po kliknięciu tła
- `persistent` — przesuwa treść strony
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener układu treści w pionowym stosie (spójny odstęp `gap` między sekcjami,
opcjonalnie `fill`). **Nie** renderuje nagłówka z tytułem ani ścieżką okruszków —
złożenie `<Breadcrumbs>` + nagłówka umieść nad nim albo użyj gotowego układu.
Dla okruszków użyj samodzielnego komponentu `<Breadcrumbs>`
(opisanego wyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków na bieżącej
stronie. Nadaj każdej stronie stabilne ID oraz `href`, aby można ją było otworzyć w nowej karcie.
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

W statycznym układzie Lumen komponent `DocSidebar` automatycznie rejestruje inicjalizator dla
bieżącej strony. Własny indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijalnego elementu `nav` lub `aside`. Użyj stabilnego
tytułu oraz identyfikatora pierwszego elementu po stronie serwera i klienta.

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
docelowe kotwice fragmentów na pasku bocznym oraz ręczne przewijanie przez czytelnika. Hook
serwerowy zwraca pusty obiekt, gdy brakuje renderera zbierającego lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i w pełni użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu potomnego `<Accordion.Item>`). Domyślnie otwarty jest jeden panel; przekaż
`multiple`, aby umożliwić otwarcie kilku paneli naraz:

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

Struktura elementu: `{ id, title, subtitle?, content, icon?, disabled? }`.
Eksportowany jest również uproszczony wrapper `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym obramowaniem gradientowym — oraz `MotionLazy`, dostawcę, który
leniwie ładuje funkcje `framer-motion` (nie ma ogólnego wrappera wejścia
`<Animate type="fade-up">`):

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

Osadza SVG liniowo i nakłada kolor przez maskę CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala kolorować ikony bez eksportowania osobnych kopii dla każdego wariantu kolorystycznego.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowany w aplikację panel ustawień (tryb motywu, układ, zestaw kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj go przez hook `useSettingsDrawer` — nie ma
pojedynczego komponentu `<Settings>` z propsami `open`/`onClose`:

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
z `@omnitron-dev/prism/state`) — utrwalanym w `localStorage`.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje strumień zmian (nie ma pojedynczego komponentu `<Changelog>`
— utwórz `<ChangelogTimeline>` złożony z elementów potomnych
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

Każdy interaktywny komponent zapewnia:

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i szufladach,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach,
  kreatorach krokowych, palecie poleceń i galerii lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — helper stylów `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków z samą ikoną
  i wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski / pola wejściowe / listy wyboru dziedziczą fundament dostępności
z MUI v9, który jest domyślnie zgodny z WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardowy prop `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy
— **nie ma wrappera `forwardRef`** do omijania,
a miejsca użycia po stronie konsumenta również nie wymagają `React.forwardRef`.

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

Komponenty udostępniające uchwyt imperatywny dołączają typ uchwytu
przez pole `ref?: Ref<HandleType>` w swoim interfejsie propsów
— identyczna ergonomia w miejscu wywołania, bez konieczności stosowania `useImperativeHandle`
po stronie konsumenta.

## Propsy slotów w MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zachowania kompatybilności wstecznej, ale w trybie
deweloperskim MUI v9 emitują ostrzeżenie o wycofaniu — migruj do
`slotProps={{ input: { … } }}` itd. przy każdej modyfikacji kodu
korzystającego z tych komponentów.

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

Dla poniższych kontrolek użyj głównego punktu eksportu (barrel) komponentów. [Indeks pakietów](../../reference/api-index.mdx) zawiera dedykowane punkty wejścia dla większych modułów, takich jak mapa i edytor dokumentów naukowych.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Poniższe elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tu
wcześniej osobnego opisu. Zostały wymienione z ich rzeczywistymi sygnaturami
zamiast wymyślonych przykładów — brakowało jedynie informacji o ich istnieniu.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Okienkowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, więc **zmienne wysokości działają poprawnie**, a wiersz może się rozszerzać bez psucia przewijania. `getKey` musi być stabilne — to ono przetrwa zmianę kolejności. Ustaw `maxHeight`, gdy element nadrzędny nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każde bezpośrednie dziecko w komórkę siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, w którym renderer treści wyświetla zawartość |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym panelem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown używany przez strony treści |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu, bez ładowania pełnego zbioru danych selektora |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Komponent `<Image>`, który wyświetla ikonę zastępczą, gdy źródło nie załaduje się poprawnie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert osadzony w przepływie treści, a nie na krawędzi strony. Informacje o błędach formularzy znajdują się w zasadach opisanych w [Formularzach](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla widoków, które nie mają nad sobą `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego został zaprojektowany hook `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` i `NavSectionMini`
stanowią API nawigacji i zostały opisane powyżej. Części, z których są zbudowane
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane, aby projekt mógł zbudować strukturę nawigacji nieobjętą czterema
gotowymi presetami. Sięgaj po nie tylko w takich przypadkach; gotowe presety
zawierają już wbudowaną obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w [Formularzach](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje potok przetwarzania zachowujący źródło: Markdown → typowany dokument → React. Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Moduł obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, zakładki, KaTeX oraz ścisłe diagramy Mermaid. Funkcja `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do aplikacji hosta, z jawną wersjonowaną walidacją propsów. Źródło nie może importować kodu JavaScript, rejestrować komponentów ani nadawać uprawnień. Rejestry są przypisane do każdego dokumentu z osobna, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia także `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne są domyślnie obsługiwane, podczas gdy `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML i nieobsługiwane konstrukcje pozostają nieaktywne i generują komunikaty diagnostyczne z odniesieniem do źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufania oraz z limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest oczyszczany i wyświetlany jako odizolowany obraz SVG, zachowując style układu bez wstrzykiwania na stronę arkuszy CSS kontrolowanych przez dokument. Aktywne elementy i linki są usuwane; granica obrazu w przeglądarce wyłącza skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowywane do swojej naturalnej szerokości i zmniejszane do 75% na wąskich ekranach przed włączeniem przewijania poziomego; niestandardowe renderery mogą ponownie używać `diagramMediaStyle(viewBox, fit)` i `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używającej jawnych kotwic nagłówków `{#id}` oraz linków do fragmentów z przestrzeniami nazw. W przypadku renderowania niezaufanych lub prywatnych wiadomości komponent `Markdown` z `@omnitron-dev/prism/components/content-renderer` obsługuje opcję `embeddedMedia="text"`, która wyświetla opisy obrazów, zachowując klikalność zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać polityk hosta dotyczących dostępności, zasobów, sieci i uprawnień. Ten renderer odpowiada za warstwę prezentacji, a nie za weryfikację dowodów ani domenową semantykę dowodową. Host odpowiada za niezmienną tożsamość rewizji, weryfikację skrótu, autoryzację i publikację. Nieznane lub błędne bloki zachowują treść źródłową zamiast udawać poprawną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Zorientowany blokowo edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam
kontrakt Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

Prop `initialSource` jest celowo wartością początkową, a nie kontrolowanym
ciągiem znaków aktualizowanym przy każdym naciśnięciu klawisza. Podmień Reactowy
`key` podczas ładowania innej wersji lub jawnego rozwiązywania konfliktu.
Callback `onChange` otrzymuje synchroniczny, niezmienny obiekt
`ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie
czeka na aktualizację z opóźnieniem (debounce). Zapisuj zwrócony Markdown,
a nie wewnętrzny format JSON ProseMirror. Host odpowiada za rewizje,
autoryzację, żądania zapisu, konflikty i współpracę.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `initialSource` | Początkowy Markdown. Oryginalne źródło jest zachowywane dla niezmienionych bloków. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w ref, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno kontrolki, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Etykiety kontrolek edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, izolowany zakresowo rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy pasek narzędzi bloku (domyślnie `true`). Skróty klawiszowe pozostają dostępne także po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy,
listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną
strukturę. Równania blokowe, diagramy, zarejestrowane widżety i nieobsługiwana
składnia zachowują źródło jako atomowe bloki z podglądem naukowym oraz oknem
dialogowym źródła. Kontekstowy margines (gutter) oferuje wstawianie oraz menu
bloku przy wskazanym kursorem lub zaznaczonym bloku. Przeciągnij uchwyt, aby
zmienić kolejność; na urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command +
Alt + strzałka w górę/w dół przenosi bieżący blok bez użycia wskaźnika. Wszystkie
trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości bloków,
odrzucają nieaktualne identyfikatory i zachowują kursor wewnątrz przeniesionego
akapitu. Każda pojedyncza operacja na bloku stanowi niezależny krok cofania,
oddzielony od sąsiadującego wpisywania tekstu. Etykiety `blockMenu` i `dragBlock`
podlegają lokalizacji. Dla dokumentu montowany jest tylko jeden margines
kontekstowy; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa
DOM. Edycje całego dokumentu i źródła pojedynczego bloku są jawnymi operacjami.
Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje
polecenia transakcji. Nieobsługiwane scalenia komórek tabeli oraz operacje
przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy obcinane.

Nietknięte bloki zachowują oryginalne znaki końca linii i składnię. Edytowane
obsługiwane bloki są serializowane z eskejpowaniem Markdown. **Nie** oznacza to
gwarancji zachowania identyczności co do bajtu po każdej edycji: transfer przez
schowek HTML może kanonizować zwykły Markdown. Atomy formuł, nieprzezroczyste
źródło naukowe i obsługiwane formatowanie są zachowywane. Linki referencyjne,
wyrównane tabele oraz nieznane konstrukcje pozostają blokami źródłowymi,
zamiast ulegać destrukcyjnemu przybliżeniu. Sesyjne identyfikatory bloków nie są
stabilnymi identyfikatorami publikacji ani cytowań; przechowuj niezmienną
tożsamość edycji oraz lokalizatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widocznego. React nie
renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja
niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror.
Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym
do rozmiaru dokumentu, a widoki węzłów React mają własny narzut. Mierz
opóźnienie wprowadzania w przeglądarce niezależnie od parsowania i serializacji;
nie udziela się gwarancji edycji w czasie stałym ani obsługi dokumentów o
dowolnym rozmiarze.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest węzłem pierwszej klasy z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść; nie jest spłaszczana do niepowiązanych krawędzi między parami węzłów.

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

Komponent nie poświadcza relacji. Host decyduje, czy reprezentuje ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane identyfikatory oraz wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `data` | `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczone przez hosta dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem tekstu, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Kontrolka rozwijania otwiera dostępną przestrzeń roboczą na pełnym ekranie, której okno dialogowe pobiera dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` i `labels.collapse` lokalizują te kontrolki). Dostępne z klawiatury kontrolki indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie wraz ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie informuje o pominiętych relacjach. Duży graf uruchamia się od indeksu, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Należy przekazywać wyłącznie autoryzowane dane: ten budżet prezentacji nie jest kontrolą dostępu, limitem przechowywania ani substytutem stronicowania po stronie serwera. Domyślna siatka stanowi deterministyczny układ początkowy, a nie porządek przyczynowy. Podczas dostarczania współrzędnych należy używać `entityNodeId` i `relationNodeId`.

Etykiety ról współdzielą jedną warstwę rozmieszczania opartą na pomiarach. Każde uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym w przypadku powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i umieszcza pola z dala od innych etykiet i węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie zakłada globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie po zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię świata. Kontrolka dopasowania widoku uwzględnia etykiety znajdujące się poza granicami węzłów; kolejne edycje zachowują bieżący obszar widoczny użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widocznego nie może po cichu odrzucić ról ani zmienić ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury. Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) przy zachowaniu fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe oparte na ProseMirror; Lexical oferuje inny stan edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają odmienne kontrakty integracji. Żadne z tych rozwiązań nie jest automatycznie szybsze dla tego obciążenia. Wybrana ścieżka utrzymuje projekt MUI należący do hosta w Prism, zachowywanie Markdown oraz renderowanie naukowe w ramach jednego kontraktu. Wskazówki dotyczące subskrypcji transakcji oraz izolowanego renderowania React zaczerpnięto z [wytycznych wydajnościowych](https://tiptap.dev/docs/guides/performance) Tiptap.

React Flow służy do obsługi inspekcjonowalnych, interaktywnych diagramów relacji. Jego [wytyczne wydajnościowe](https://reactflow.dev/learn/advanced-use/performance) kształtują stabilne komponenty węzłów, zapamiętywane projekcje oraz ograniczone widoki. Renderery oparte na Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie hosta dla widoków zbiorczych po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń należące do aplikacji; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism jest niezależnie zaimplementowanym interfejsem opartym na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion. Blokowy styl interakcji nie jest formatem przechowywania ani modelem dowodzenia. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, wersje robocze offline, domenowe polecenia semantyczne oraz weryfikacja dowodów wymagają jawnych protokołów hosta i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, poruszanie za pomocą klawiatury, wąskie ciemne układy, dostępność oraz dokładne serializowane migawki źródeł. Osobna próbka pisania na 2000 blokach rejestruje czasy od beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie metryka INP ze środowiska produkcyjnego ani deklaracja najszybszego edytora.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Przeszukiwalny selektor emoji (zestaw danych ~80 kB gz; importuj przez jego podścieżkę, aby ograniczyć jego zakres do konkretnej trasy) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) z zachowaniem fokusu |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS, responsywnym `itemWidth` i strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Świadomy ustawień regionalnych chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijane miejsce docelowe w wariancie `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Funkcja pomocnicza stanu akordeonu w trybie kontrolowanym i niekontrolowanym |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywne wyzwalanie granicy błędów oraz funkcje pomocnicze do parsowania śladu stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty za pośrednictwem dedykowanych punktów wejścia pakietu. Każdy punkt wejścia zawiera zarówno kod JavaScript, jak i deklaracje typów w opublikowanej kompilacji, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień oraz tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów mogą być importowane niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Użyj `@omnitron-dev/prism/core` dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` dla kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu oraz `@omnitron-dev/prism/netron` dla wywołań RPC i strażników uwierzytelniania. Główny plik barrel pozostaje kompatybilny, jednak selektywne importy zapewniają konsumentowi ściślejszą kontrolę nad grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozyty zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki aplikacji
- [Formularze](./forms.md) — `<Field>` i formularze oparte na schematach
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
