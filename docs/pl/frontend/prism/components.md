---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna także przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozplanowanie układu strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Zbudowanie przestrzeni roboczej dokumentu | [Układ dokumentu](#doclayout) lub [przestrzenie robocze analizy](./research.md) |

Użyj [bloków](./blocks.md) dla kompletnych sekcji ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [zachowanie klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład uruchamia się w prawidłowym stanie. Wybierz **Pokaż błąd walidacji**, aby sprawdzić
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

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Określa ikonę i kolor |
| `title` | `ReactNode` | — | Pogrubiony wiersz nagłówkowy |
| `onClose` | `() => void` | — | Renderuje przycisk zamykania |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamykania |

**`<FormAlert>`** to kanoniczny komponent dla **wbudowanych (inline)** błędów
formularza — toast/snackbar jest zarezerwowany dla ulotnych zdarzeń w tle.
Domyślnie przyjmuje `severity="error"`; przekaż komunikat jako
**children** (nie ma właściwości `error`). Połącz z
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

Zachowaj zamontowany edytor, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na
aplikację i wyrenderuj jego powiadomienie nad routerem. Mechanizm odczytu należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod adresem `/build.json`, a HTML zawiera pasujący tag `<meta name="build">`.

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

Powyższy czytnik porównuje jedynie identyfikatory kompilacji. Do prac serwisowych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy blokadę. Zdecyduj, jak
wyświetlać każdy stan, zanim włączysz reakcję blokującą.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Także początkowa migawka serwera przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne `checkAt` w milisekundach epoki prosi o kolejny odczyt. Osiągnięcie tego czasu nie może rozpocząć blokady. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac serwisowych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt się nie powiódł lub utracono łączność w trakcie blokady. Zaoferuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie może dowodzić aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz ze swoim komponentem.
Domyślne interwały to 60 sekund w trybie normalnym oraz 5 sekund podczas blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte lub odłączone od sieci karty przerywają odpytywanie i
sprawdzają ponownie po powrocie. Sam nieudany odczyt nie może usunąć blokady. Zachowaj
formularz zamontowany pod oknem modalnym. Klawisz Escape ani kliknięcia w tło nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz zespołowe
przestrzenie robocze analizy. Samo otwarcie okna nigdy nie oznacza elementów jako przeczytanych automatycznie;
host dostarcza autoryzowane, stronicowane `items: NotificationCenterItem[]`,
`unreadCount`, stan filtra `unreadOnly`, wywołania zwrotne `onOpenItem`, `onMarkRead` oraz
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

Ulotne powiadomienia globalne. `<PrismProvider>` **nie** montuje hosta
snackbarów automatycznie — owiń swoją aplikację komponentem `<SnackbarProvider>` (z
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

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` na komponencie `<SnackbarProvider>`.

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

`onConfirm` może być asynchroniczny — przekaż `loading`, aby wyświetlić wskaźnik ładowania
podczas jego wykonywania. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

Na potrzeby długich przeglądów operacyjnych, w których tytuł oraz przyciski decyzji muszą pozostać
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

Pomiń `onClose`, dopóki przeglądu nie można bezpiecznie zamknąć; fokus wraca do
elementu wyzwalającego po zamknięciu za pomocą `useOverlayFocusReturn`.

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

Standardowy tooltip MUI z integracją motywu Prism. Owiń
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały widok — typowe użycie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu poprzez `slots.progress` / `slotProps.progress`.
Eksportowane są także `SplashScreen` (markowy ekran powitalny na cały ekran) i `Spinner` (wbudowany).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany element zastępczy podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych elementów zastępczych użyj
dedykowanych eksportów `<CardSkeleton>` oraz `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pl" />

Przyjazna karta pustego stanu. Używaj na każdej liście, która może być pusta.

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
okrągłego, kolorowego opakowania; `illustration` jest renderowana bez zmian.
`SearchEmptyContent` i `LoadingEmptyContent` to predefiniowane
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
obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami
stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół outletu i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` powoduje błąd, granica
wyświetla fallback jednokrotnie. Kolejna zmiana kluczy resetuje
widoczny już fallback. Zapobiega to ponownemu próbowaniu błędnej trasy podczas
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

Warianty liniowy i kołowy; tryby określony i nieokreślony.
(Nie ma pojedynczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza do **terminu końcowego** (`Date` lub ciąg
ISO), a nie przez zadany czas trwania: przetrwa ponowne zamontowanie oraz
przeniesienie karty do tła, z czym zwykły timer czasu trwania sobie nie radzi.
`totalMs` jest wyłącznie mianownikiem dla wypełnionej części — pomiń
je, a pierścień zacznie od pełnego stanu. Przełącza się na `warningColor` poniżej
`warningThresholdMs` oraz na `expiredColor` po upływie terminu.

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

`StatCard` przyjmuje właściwości `label` oraz `value` (obie wymagane), a także `change` (wartość procentowa renderowana ze wskaźnikiem kierunku), `icon`, `color`, `subtitle` oraz `loading`. Rozszerza `Omit<CardProps, 'children'>`, więc `title` jest poprawną właściwością — dziedziczoną z `Card` — jednak pełni rolę *nagłówka karty*, a nie samej statystyki. Kafelek z przekazanymi `title` i `total` wyrenderuje nagłówek z pustą statystyką poniżej, dlatego błędna para właściwości na pierwszy rzut oka nie wygląda na uszkodzoną.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot akcji w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie wewnętrznych odstępów zawartości |

`Card` rozszerza komponent `Card` z MUI, dzięki czemu właściwości MUI (`onClick`, `elevation`, `sx`, …) są przekazywane bezpośrednio dalej. Eksportowane są również komponenty `CardSection` i `StatCard`. Karty zazwyczaj układa się wewnątrz komponentu `<Grid>` — sam `<Card>` nie zarządza układem.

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
| `src` | `string` | — | Adres URL obrazu; w razie braku wyświetla inicjały |
| `name` | `string` | — | Używane do wygenerowania inicjałów oraz tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w narożniku (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje ten sam kolor i inicjały, dzięki czemu użytkowników można łatwo rozpoznać wizualnie nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`). Do nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>` (z właściwościami `count` / `max`); natomiast `<StatusDot>` renderuje samodzielną kropkę statusu:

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

Niskopoziomowy komponent tabeli. W przypadku większości tabel w aplikacji lepiej wybrać [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub `<AdminDataTable>` (ponownie eksportowany z `components/admin-filters`), które dodają filtrowanie, sortowanie, paginację oraz akcje wierszy.

`<Table>` jest sterowany konfiguracją — przekaż `columns` + `data` (nie jest to kompozycja w stylu MUI złożona z `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 możesz ustawić `rowHeader: true` w kolumnie identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu potrafi zidentyfikować rekord podczas odczytywania wartości z innej kolumny.
Komponent obsługuje również właściwości `selectable`, `sortable`, `paginated` oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` korzystają z ograniczonego obszaru `TableViewport`, który można aktywować z klawiatury i który ma lokalizowalną właściwość `scrollLabel`. Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera; `maxHeight` ogranicza wysokość wierszy. Przyklejone komórki nagłówka używają nieprzezroczystego tła motywu. Wiersze z `onRowClick` reagują na klawisze Enter i Spacja, gdy fokus znajduje się na samym wierszu; zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zapewnić czytelność kolumn. `AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego obszaru przewijania:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Paginację umieszczaj poza `TableViewport`. Odpowiada on wyłącznie za obszar przewijania, a nie za dane wierszy, sortowanie czy drugą implementację paginacji.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pl" />

Nakładka na ApexCharts z domyślnymi ustawieniami uwzględniającymi motyw.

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

`useChart` scala Twoje nadpisania z domyślnymi ustawieniami motywu Prism (kolory, linie siatki, podpowiedzi, czcionki). Zawsze korzystaj z niego zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność stylowania.

Osobny punkt wejścia `components/chart` utrzymuje wykresy poza głównym plikiem eksportowym komponentów aplikacji. Biblioteka do rysowania wykresów ładowana jest leniwie. Liczbowe wartości wysokości rezerwują miejsce na wykres podczas ładowania; sama nakładka może się zmniejszać wewnątrz układów flex/grid. Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS. Ustawienie `prefers-reduced-motion` wyłącza animacje nawet wtedy, gdy wywołujący je włączył.

W przypadku operacyjnych szeregów czasowych stosuj linie proste, jawne jednostki oraz etykiety czasu lokalnego/UTC. `{ x, y: null }` reprezentuje brakujące próbki; nie zastępuj ich zerem ani nie łącz długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną tam, gdzie liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami obsługiwanymi z klawiatury umieszczonymi poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **children** (a nie jako właściwość tablicową `slides`):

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

Zarządzaj stanem otwarcia oraz indeksu za pomocą `useLightbox`, a następnie rozłóż `getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`). Nie ma właściwości `controller`:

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

Wybierz punkt na lokalnej warstwie GeoJSON, przesuwaj mapę lub wyczyść zaznaczenie. Przykład działa z dołączonym workerem mapy i własnymi danymi.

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

Dodaje: kontener proporcji obrazu przez `ratio` (bez przesunięć układu), zasób zastępczy w przypadku błędu (adres URL `fallbackSrc` lub `ReactNode` jako `fallback`), domyślne leniwe ładowanie (można je wyłączyć przez `disableLazy`) oraz opcjonalny `placeholder` na czas ładowania. (Nazwa właściwości to `ratio` — nie `aspectRatio`.)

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

| Właściwość | Typ | Domyślnie | Uwagi |
| ---------- | --- | --------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka nawigacyjna |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Pozostawia ostatni element klikalnym |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-routera), aby linki w okruszkach działały po stronie klienta. Elementom nadrzędnym nadaj rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest ogłaszana za pomocą `aria-current="page"`. Ta witryna zawiera poprawkę Prism, która utrzymuje czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym elementem wyzwalającym:

Komponent `<Menu>` jest sterowany konfiguracją — przekaż `items` (typu `MenuItemDef[]`), a stanem otwarcia i kotwiczenia zarządzaj za pomocą hooka `useMenu`. Nie ma osobnych komponentów podrzędnych `<MenuItem>` ani `<MenuDivider>`:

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
Eksportowany jest również wariant `<ContextMenu>` do obsługi menu kontekstowego pod prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego `<MegaMenuColumn>`). Użyj `MegaMenu` (tryb automatyczny) albo jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompaktowe karty dla węzłów nawigacyjnych. `<NavCard>` obsługuje nawigację przez `to` + `linkComponent` (nie `href`); `icon` ma typ `ReactNode`. `<NavCardGrid>` automatycznie zawija wiersze na podstawie `minTileWidth` (zamiast stałej liczby `columns`):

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

Komponent budujący nawigację boczną. `<DashboardLayout>` używa go wewnętrznie, ale można z niego korzystać także samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda zawiera opcjonalny `subheader` oraz tablicę `items` (stan aktywny jest wyliczany automatycznie na podstawie routera):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami. Przekaż mu bieżące `pathname` (i opcjonalnie `search`) z routera; pasek kończy działanie, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega migotaniu przy szybkich przejściach.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pl" />

`<Stepper>` jest sterowany konfiguracją — przekaż tablicę `steps` (nie ma osobnego komponentu `<Step>`):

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

Domyślnie ma układ poziomy; przekaż `orientation="vertical"`, aby uzyskać stepper boczny. `StepperActions` wraz z `useStepper` obsługują akcje przejścia dalej, powrotu i resetu.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Przekaż tablicę `tabs` z obiektami `{ value, label, content }` albo złóż komponenty podrzędne `<TabPanel>` — `<Tabs>` zbuduje pasek zakładek na podstawie `value` / `label` każdego panelu i wyrenderuje aktywny. Callback `onChange` otrzymuje bezpośrednio nową wartość.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy potrzebujesz go poza komponentem.

Niekontrolowane zakładki wybierają pierwszy aktywny element. Jeśli wszystkie elementy są wyłączone, żaden panel nie jest aktywny. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację przechowuj zaznaczenie w kontrolowanym stanie `value` i `onChange`. Wybrana zawartość pozostaje czytelna, podczas gdy `disabled` blokuje interakcję; późniejsze włączenie zakładek zachowuje ten wybór.

Aby umożliwić zamykanie pojedynczych zakładek, ustaw `closable: true` na poszczególnych elementach i przekaż `onClose(value)`. Ikona zamknięcia jest częścią danej zakładki, a klawisz **Delete** wysyła żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie przycisku zamknięcia nie wybiera nieaktywnej zakładki. `closeDisabled` blokuje możliwość zamknięcia, pozostawiając wybór aktywny; `closeLabel` dostarcza zlokalizowaną nazwę dla czytników ekranu. Te same opcje działają na komponentach podrzędnych `TabPanel`. Zamknięcie jest jedynie żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie elementu, a w trybie kontrolowanym także za aktualizację wyboru. Po usunięciu fokus przenosi się na następną dostępną zakładkę lub na poprzednią w przypadku zamknięcia ostatniej. Gdy wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na kontrolkę tworzenia nowej zakładki albo inną logiczną następną akcję. Domyślnie zakładek nie można zamykać.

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

Owiń zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj widoczną w danym momencie sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma gotowego widżetu nawigacji typu `<ScrollSpy items={…}>`:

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

Śledzi za pomocą `activeId`, która sekcja znajduje się w obszarze widoku. Wykorzystywane na stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy — przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Resetuje to pozycję przewijania podczas nawigacji — nie jest to pływający przycisk „przewiń na górę”. Do tego celu służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. W przypadku precyzyjnego urządzenia wskazującego suwak pozostaje przezroczysty w stanie spoczynku i pojawia się po najechaniu na kontener lub po przeniesieniu do jego wnętrza fokusu z klawiatury. Zmiana widoczności nie wpływa na rozmiar obszaru przewijania. Obsługa dotyku oraz tryb wymuszonych kolorów zachowują widoczność i dostępność natywnych kontrolek.

`autoHide` przyjmuje domyślnie `true`; ustaw `autoHide={false}`, aby suwak był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu możliwości przewijania. Wspólna baza CSS zapewnia takie samo zachowanie dla zagnieżdżonych obszarów z przepełnieniem.

## Pola wejściowe i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje dane z
otaczającego je `FormProvider` z react-hook-form na podstawie `name`:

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

Dostępne elementy to m.in. `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza propsy `TextField` z MUI o następujące właściwości:

| Prop | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z `TextField` z MUI |

Gdy owiniesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty
ze schematu Zod trafiają bezpośrednio do pól (z obsługą i18n); `rules`
nadpisuje je dla poszczególnych pól.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Mały znacznik statusu lub kategorii (nie formularzowy tag HTML `<label>`). Użyj
`color` + `variant` do pigułek statusu; `StatusLabel` i
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to
`soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety typu `soft`
mierzą kontrast względem swojego półprzezroczystego wypełnienia nałożonego na powierzchnię
`paper` motywu, a nie samego koloru tła `paper`. Dobierają odcień o kontraście co
najmniej 4,5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej
Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
`inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety
MUI bez odpowiedniego odcienia lub kolory marki, które mogą zostać rozwiązane wyłącznie przez
przeglądarkę, przechodzą awaryjnie na semantyczny kolor tekstu. Prop `sx` może nadpisać wygląd;
przy zmianie koloru powierzchni lub tekstu sprawdź wynikowy kontrast. Obok koloru zachowuj
opis słowny stanu i używaj czytelnych rozmiarów tekstu wewnątrz skalowanych wizualizacji.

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

Gdy `debounce > 0`, `onChange` wywołuje się po tylu ms od momentu, gdy
użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to
konieczności podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia
jest wbudowany. `aria-label` nazywa pole niezależnie od jego placeholdera;
`clearTooltip` nazywa przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — rozpakuj (spread) wartość zwracaną przez hook do komponentu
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
`translations`, aby zlokalizować okno dialogowe. Eksportowany jest również komponent
`<DateRangeInput>` (dwupolowa forma śródliniowa).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (wartości TTL, limity czasu). Wartość to czas trwania
**w sekundach** (`null` = na stałe / bezterminowo):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość `number | null` (w sekundach). Przekaż `labels`,
aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166 z flagami i wyszukiwaniem. Komponent jest
**pozbawiony wbudowanych zasobów** — kod wywołujący dostarcza listę `options` (oraz
opcjonalnie funkcję rozwiązującą `getFlagSrc`); Prism nie dołącza do paczki żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość oraz argument zmiany to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu.
Prop `toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) albo jawną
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

Zmiany są dostarczane synchronicznie podczas transakcji edytora; kosztowne zapisywanie lub podglądy należy opóźniać (debounce) po stronie hosta, a nie w głównym szkicu.

Formatem przechowywania danych jest dokument JSON TipTap — przenośny między
trybem edycji i podglądu, możliwy do indeksowania dla wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML.
(Eksport renderera nazywa się `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer wybiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Propsy: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` zintegrowany z routerem, aby wewnętrzne odnośniki działały po stronie klienta).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Sama zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + klawisz meta platformy) — wystarczy przekazać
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

Każda akcja ma strukturę `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Wyszukiwanie rozmyte dopasowuje po polach `title` i `keywords`;
strzałki + Enter zatwierdzają; Esc zamyka. Przekaż `open` / `onOpenChange`, aby
użyć trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje filtry typów `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Stan jest scentralizowany:
zadeklaruj `filters` (typu `FilterConfig[]`), przechowuj pojedynczy obiekt `values` i aktualizuj go przez
jedno `onChange`:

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
eksportuje również `AdminDataTable`, `StatusChip` oraz `AmountCell` dla
widoków tabel administracyjnych. (Nie ma eksportu `<AdminFilters>` ani
wbudowanej funkcji zapisu jako widok). Kontrolki zawijają się w ramach dostępnej szerokości. Filtr
`search` rozszerza się, aby wykorzystać wolną przestrzeń; kontrolki wyboru i zakresów kurczą się, zanim
mogłyby wyjść poza obszar. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi.

Zakresy dat przechowują pola `<key>From` i `<key>To`; zakresy liczbowe przechowują `<key>Min` i
`<key>Max`. Aktualizacja zakresu dat emituje oba krańce w jednym `onChange`, zachowując
pozostałe wartości filtrów. Częściowy zakres, w tym wartość liczbowa zero, liczy się jako aktywny
i może zostać zresetowany. `onReset` pozwala hostowi przywrócić własne wartości domyślne.

## Układ i narzędzia pomocnicze {#layout--utility}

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

Użyj `width` dla zakotwiczeń po lewej/prawej stronie oraz `height` dla góry/dołu
(nie ma predefiniowanego propa `size`). Warianty ustawiane przez prop `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu tła
- `persistent` — przesuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści w układzie pionowym (spójne odstępy `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani okruszków
(breadcrumbs) — umieść nad nim `<Breadcrumbs>` + nagłówek albo użyj
układu strony. Do okruszków użyj samodzielnego komponentu `<Breadcrumbs>`
(opisanego wyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków w obrębie bieżącej
strony. Nadaj każdej stronie stabilne ID oraz `href`, aby można ją było otworzyć w innej karcie.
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

W statycznym układzie Lumen komponent `DocSidebar` automatycznie rejestruje
inicjalizator dla bieżącej strony. Niestandardowy indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijanego elementu `nav` lub `aside`. Użyj stabilnego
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

Lumen zbiera jeden inicjalizator na dokument. Uwzględnia fokus klawiatury,
fragmenty URL w obrębie paska bocznego oraz ręczne przewijanie przez czytelnika.
Hook serwerowy zwraca pusty obiekt bez zbierającego renderera lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
potomka `<Accordion.Item>`). Domyślnie otwarty może być jeden panel naraz; przekaż
`multiple`, aby pozwolić na jednoczesne otwarcie kilku paneli:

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
Eksportowany jest także wygodny wrapper `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym obramowaniem gradientowym — oraz `MotionLazy`, czyli providera, który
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

Osadza kod SVG w linii i nakłada kolor za pomocą maski CSS (domyślnie używa
`currentColor` — możesz przekazać dowolny kolor CSS, np. token motywu
poprzez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Panel boczny ustawień w aplikacji (tryb motywu, układ, preset kolorystyczny).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj go za pomocą hooka `useSettingsDrawer` — nie ma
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

Stan jest przechowywany w magazynie ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) — utrwalanym w localStorage.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje oś czasu zmian (nie ma pojedynczego komponentu `<Changelog>`
— utwórz `<ChangelogTimeline>` złożony z potomków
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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i panelach bocznych,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach,
  kreatorach krokowych (steppers), palecie poleceń i podglądzie lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — helper stylów `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków wyłącznie z ikoną
  oraz wskaźników stanowych.
- **Ograniczony ruch** — animacje respektują ustawienie `prefers-reduced-motion`.

Przyciski, pola wejściowe i listy wyboru dziedziczą fundament dostępności MUI v9,
który domyślnie spełnia wymagania standardu WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardowy prop `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy
— nie ma **żadnego wrappera `forwardRef`**, przez który trzeba by się przebijać,
a miejsca wywołania po stronie odbiorcy również nie wymagają `React.forwardRef`.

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

Komponenty udostępniające uchwyt imperatywny (imperative handle) dołączają jego
typ za pomocą pola `ref?: Ref<HandleType>` w swoim interfejsie propsów
— taka sama ergonomia wywołania, bez dodatkowego narzutu `useImperativeHandle`
po stronie konsumenta.

## Propsy slotów w MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zachowania wstecznej kompatybilności, ale emitują ostrzeżenie
o wycofaniu (deprecation warning) w trybie deweloperskim MUI v9 — podczas pracy
nad kolejnymi miejscami użycia zmigruj je do `slotProps={{ input: { … } }}` itd.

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

## Importowanie komponentów {#per-component-subpaths}

Dla poniższych kontrolek używaj głównego modułu zbiorczego komponentów (barrel). [Indeks pakietu](../../reference/api-index.mdx) zawiera dedykowane punkty wejścia dla większych funkcji, takich jak mapa czy edytor badawczy.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Eksportowane dodatkowo {#also-exported}

Poniższe elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tu wcześniej osobnych wpisów. Wymieniono je wraz z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów — brakowało jedynie informacji o tym, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Okienkowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, dzięki czemu **obsługuje zmienne wysokości**, a wiersz może się rozszerzać bez psucia przewijania. `getKey` musi być stabilny — to on przetrwa zmianę kolejności. Ustaw `maxHeight`, gdy element nadrzędny nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każdy bezpośredni element potomny w komórkę siatki |
| `ContentRoot` | stylowany `div` | Kontener typograficzny, do którego renderuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentu](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown używany przez strony treści |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu, bez ładowania całego zbioru danych selektora |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Komponent `<Image>`, który w razie błędu źródła wyświetla ikonę zastępczą |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert osadzony w przepływie treści zamiast na krawędzi strony. Informacje o błędach formularzy znajdują się w zasadach opisanych w [Formularzach](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którymi nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, z myślą o którym zbudowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, których można używać niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` i `NavSectionMini`
stanowią publiczne API nawigacji i zostały opisane powyżej. Części, z których
są złożone — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji, którego nie
pokrywają cztery gotowe presety. Sięgaj po nie wyłącznie w takich przypadkach;
to presety zapewniają pełną obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` oraz `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w sekcji [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` udostępnia ścieżkę Markdown → typowany dokument → React z zachowaniem oryginalnego źródła. Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Moduł obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, zakładki, KaTeX oraz ścisłe diagramy Mermaid. Funkcja `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` wykorzystują składnię dyrektyw. Własne widżety to zwykłe komponenty React należące do aplikacji hostującej, wyposażone w jawną, wersjonowaną walidację propsów. Źródło dokumentu nie może importować kodu JavaScript, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu osobno, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia również `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML i nieobsługiwane konstrukcje pozostają nieaktywne i generują diagnostykę źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym (trust disabled) oraz limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest oczyszczany (sanityzowany) i wyświetlany jako odizolowany obraz SVG, zachowując style układu bez wstrzykiwania na stronę arkuszy CSS kontrolowanych przez dokument. Aktywne elementy i odnośniki są usuwane; granica obrazu w przeglądarce blokuje wykonywanie skryptów i ładowanie zasobów zewnętrznych. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do ich naturalnej szerokości i na wąskich ekranach zmniejszają się do 75% przed włączeniem przewijania poziomego; własne renderery mogą ponownie wykorzystywać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używających jawnych kotwic nagłówków `{#id}` i odnośników do fragmentów z przestrzeniami nazw. Do renderowania niezaufanych lub prywatnych wiadomości komponent `Markdown` z `@omnitron-dev/prism/components/content-renderer` obsługuje opcję `embeddedMedia="text"`, która wyświetla opisy obrazów, jednocześnie utrzymując zwykłe linki jako klikalne. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do aplikacji hostującej muszą niezależnie przestrzegać jej polityk dostępności, zasobów, sieci i uprawnień. Ten renderer odpowiada wyłącznie za warstwę prezentacji, a nie za weryfikację dowodów ani dziedzinową semantykę dowodową. Aplikacja hostująca odpowiada za niezmienną tożsamość rewizji, weryfikację skrótów (digest), autoryzację i publikację. Nieznane lub błędne bloki zachowują oryginalne źródło, zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Blokowy edytor naukowy oparty na Tiptap/ProseMirror, korzystający z tego
samego kontraktu Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` ma charakter wyłącznie początkowy, a nie ciągu znaków kontrolowanego przy każdym naciśnięciu klawisza. Zmień Reactowy `key` podczas ładowania innej wersji dokumentu lub jawnego rozwiązywania konfliktu. Funkcja `onChange` otrzymuje synchroniczny, niemutowalny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na opóźnioną (debounced) aktualizację. Zapisuj zwrócony kod Markdown, a nie wewnętrzny format JSON ProseMirror. Aplikacja hostująca odpowiada za rewizje, autoryzację, żądania zapisu, konflikty i współpracę.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `initialSource` | Początkowy kod Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka (snapshot) transakcji; przechowuj najnowszą migawkę w referencji (`ref`), aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodu UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Etykiety kontrolek edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez aplikację hostującą. |
| `blockControls` | Wyświetla jeden kontekstowy margines sterowania blokiem (gutter, domyślnie `true`). Skróty klawiszowe pozostają dostępne nawet po jego ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy,
listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną strukturę.
Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują
źródło jako bloki atomowe z podglądem naukowym i oknem dialogowym źródła.
Kontekstowy pasek przy krawędzi bloku (gutter) udostępnia opcję wstawiania oraz menu bloku
dla wskazanego kursorem lub zaznaczonego bloku. Przeciągnij uchwyt, aby zmienić kolejność;
na urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + Strzałka w górę/w dół
przesuwa bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą oparte na
tożsamości transakcje ProseMirror, odrzucają nieaktualne identyfikatory i zachowują pozycję
kursora wewnątrz przesuniętego akapitu. Każda odrębna operacja na bloku stanowi niezależny
krok cofania (undo), oddzielony od sąsiedniego wpisywania tekstu. Etykiety `blockMenu` i
`dragBlock` można lokalizować. Dla całego dokumentu montowany jest tylko jeden pasek sterowania;
treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu
oraz źródła pojedynczego bloku są jawnymi operacjami. Przełączenie w tryb `readOnly` zamyka
otwarte okna edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek w tabelach
oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy ucinane.

Nietknięte bloki zachowują oryginalne znaki końca linii oraz składnię. Edytowane
obsługiwane bloki są serializowane z eskejpowaniem Markdown. **Nie** oznacza to
gwarancji zachowania identyczności co do bajtu po każdej edycji: transfer przez schowek
HTML może kanonizować zwykły kod Markdown. Atomy wzorów, nieprzezroczyste źródło naukowe
oraz obsługiwane formatowanie są zachowywane. Linki referencyjne, wyrównane tabele oraz
nieznane konstrukcje pozostają blokami źródłowymi zamiast podlegać destrukcyjnemu przybliżaniu.
Sesyjne identyfikatory bloków nie są stabilnymi identyfikatorami publikacji ani cytowań;
przechowuj niezmienną tożsamość edycji oraz lokalizatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React nie renderuje
ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest
buforowana na podstawie niemutowalnego węzła ProseMirror. Serializacja i walidacja strukturalna
nadal mają koszt proporcjonalny do rozmiaru dokumentu, a widoki węzłów React (node views)
wiążą się z narzutem. Mierz opóźnienie wprowadzania danych w przeglądarce niezależnie od
parsowania czy serializacji; nie udziela się gwarancji stałego czasu edycji ani obsługi
dowolnie dużego dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest pełnoprawnym węzłem z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść; nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie certyfikuje relacji. Host określa, czy reprezentuje ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja wejścia odrzuca zduplikowane tożsamości i wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `data` | `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji + relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym czyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczane przez hosta dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni kanwy między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach kanwy; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Kontrolka rozwijania otwiera dostępną przestrzeń roboczą na pełnym ekranie, której okno dialogowe pobiera swoją nazwę dostępową z widocznego tytułu grafu (`aria-labelledby`), zachowując przy tym zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` i `labels.collapse` lokalizują te kontrolki). Dostępne z klawiatury kontrolki indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie raportuje pominięte relacje. Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Należy przekazywać wyłącznie autoryzowane dane: ten budżet prezentacji nie jest kontrolą dostępu, limitem przechowywania ani zamiennikiem stronicowania po stronie serwera. Domyślna siatka to deterministyczny układ początkowy, a nie porządek przyczynowy. Przy dostarczaniu współrzędnych należy używać `entityNodeId` i `relationNodeId`.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym w przypadku powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i umieszcza pola z dala od innych etykiet i węzłów. Przesunięte etykiety mają kropkowaną linię prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje globalnie minimalnego układu ani nie koduje priorytetu semantycznego przez pozycję.

Komponent przelicza rozmieszczenie po zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię świata. Kontrolka dopasowania uwzględnia etykiety poza granicami węzłów; kolejne edycje zachowują obszar roboczy użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, więc przycinanie do widoku nie może po cichu odrzucić ról ani zmienić ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą dla klawiatury. Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) z zachowaniem fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe na ProseMirror; Lexical dostarcza inny stan edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill oferują odmienne kontrakty integracyjne. Żaden z nich nie jest automatycznie szybszy w tym zastosowaniu. Wybrana ścieżka utrzymuje projekt MUI zarządzany przez hosta w Prism, zachowanie składni Markdown oraz renderowanie naukowe w ramach jednego kontraktu. [Wytyczne wydajnościowe](https://tiptap.dev/docs/guides/performance) Tiptapa wpłynęły na projekt subskrypcji transakcji oraz odizolowanego renderowania w React.

React Flow jest używany do interaktywnych diagramów relacji umożliwiających inspekcję. Jego [wytyczne wydajnościowe](https://reactflow.dev/learn/advanced-use/performance) stanowią podstawę dla stabilnych komponentów węzłów, memoizowanych projekcji oraz ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem po stronie hosta dla zbiorczych przeglądów po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń należące do aplikacji; żaden nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism jest niezależnie zaimplementowanym interfejsem opartym na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion. Blokowy styl interakcji nie jest formatem przechowywania ani modelem dowodzenia. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline, domenowe polecenia semantyczne oraz weryfikacja dowodów wymagają jawnych protokołów hosta i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, nawigację klawiaturą, wąskie ciemne układy, dostępność oraz dokładne zserializowane migawki źródła. Osobna próbka pisania dla 2000 bloków rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie metryki terenowe INP ani deklaracja najszybszego edytora.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Przeszukiwalny selektor emoji (zbiór danych ~80 kB gz; importuj przez jego podścieżkę, aby ograniczyć go do danej trasy) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania opartego na nieprzezroczystym kursorze (`first`, `previous`, `next`, `pending`, `labels`, `status`) z zachowaniem fokusu |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS, responsywnym `itemWidth` oraz strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Świadoma ustawień regionalnych etykieta statusu odliczania przechodząca przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot rozmieszczenia `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Pomocnik stanu kontrolowanego/niekontrolowanego akordeonu |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywny wyzwalacz granicy błędów oraz funkcje pomocnicze do parsowania śladu stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze do konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Opcjonalne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty poprzez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera zarówno kod JavaScript, jak i deklaracje typów w opublikowanej kompilacji, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień i tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Użyj `@omnitron-dev/prism/core` dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu oraz `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania. Główny plik beczkowy (root barrel) zachowuje kompatybilność, ale opcjonalne importy dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozyty zbudowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletowe (shell)
- [Formularze](./forms.md) — `<Field>` + formularze oparte na schematach
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
