---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Source code**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna także przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacja zwrotna](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Prezentacja danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczenie elementów na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Złożenie przestrzeni roboczej do pracy z dokumentami | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować kompletne sekcje ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacja zwrotna {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład rozpoczyna się w poprawnym stanie. Wybierz **Show validation error**, aby sprawdzić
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
| `onClose` | `() => void` | — | Callback zamknięcia (renderuje przycisk zamykania tylko wtedy, gdy `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Wyświetla przycisk zamykania (wymagane, aby `onClose` wyrenderowało przycisk) |

**`<FormAlert>`** to kanoniczny komponent do **osadzonych** błędów
formularza — powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń
w tle. Domyślnie przyjmuje `severity="error"`; przekaż komunikat jako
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

Pozostaw edytor zamontowany, gdy pojawi się nowa kompilacja. Utwórz jeden monitor
na aplikację i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytująca należy do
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

Powyższa funkcja odczytująca porównuje wyłącznie identyfikatory kompilacji. W przypadku prac serwisowych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy wstrzymanie. Zdecyduj, jak
wyświetlać poszczególne stany przed włączeniem odpowiedzi blokującej.

| Migawka | Co widzi użytkownik | Kiedy ulega zmianie |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to również początkowa migawka serwera przed pierwszym odczytem. |
| `scheduled` | Nieblokujący komunikat | Opcjonalne `checkAt` w milisekundach epoki zleca kolejny odczyt. Jego osiągnięcie nie może rozpocząć wstrzymania. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac serwisowych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie wstrzymania. Zaproponuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi istnienia aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwator razem ze swoim komponentem.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w trakcie blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte karty lub karty w trybie offline zatrzymują odpytywanie i
sprawdzają ponownie po powrocie. Sam nieudany odczyt nie może zdjąć wstrzymania. Pozostaw
formularz zamontowany pod oknem modalnym. Klawisz Escape i kliknięcia w tło nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjować monitor we wczesnym module rozruchowym lub kodzie niezależnym od serwera
bez dołączania bibliotek React lub MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` i
`UpdateNotice` w punkcie wejścia interfejsu użytkownika.
Zobacz, jak [Console obsługuje błędną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>`,
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz zespołowe
przestrzenie badawcze. Otwarcie okna dialogowego nigdy nie oznacza elementów jako przeczytanych automatycznie;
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

Ulotne globalne powiadomienia. `<PrismProvider>` **nie** montuje
hosta snackbarów automatycznie — owiń aplikację komponentem `<SnackbarProvider>` (z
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
    <SnackbarProvider defaultDuration={4_000}>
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

`useSnackbar()` udostępnia także skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`
oraz `sx` na `<SnackbarProvider>` (właściwość `maxSnackbars` jest zadeklarowana w typie propsów
dla zachowania zgodności, ale jest ignorowana w czasie wykonywania: jednocześnie renderowany jest co najwyżej jeden snackbar,
a każde wywołanie `show()` zastępuje bieżący).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` to komponent kontrolowany — przekaż `open` /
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
podczas rozwiązywania obietnicy. Wewnętrznie `<ConfirmDialog>` zabezpiecza zarówno `onConfirm`, jak i
`onClose` synchroniczną referencją `acting`, dzięki czemu szybkie podwójne kliknięcia lub współbieżne
wywołania zwrotne są ignorowane, zanim React zatwierdzi stan wyłączenia, tłumi powtórzenia przytrzymanego
klawisza `Enter` (`event.repeat`) w `DialogActions` oraz przenosi fokus na
`[role="dialog"]` w `useLayoutEffect`, gdy `open && loading` wyłącza
aktywny przycisk akcji, aby fokus nigdy nie spadł na `document.body` (utrzymując `Escape`
uwięziony wewnątrz okna dialogowego nawet przy natychmiastowym odrzuceniu). Eksportowany jest również gotowy wariant `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) do `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj wyeksportowaną funkcję pomocniczą `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na niestandardowym komponencie MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby wyrenderować dolny arkusz
poniżej progu `sm` (do `90dvh`, z obsługą bezpiecznych obszarów i `env(keyboard-inset-height)`,
przewijaną zawartością oraz zawijanymi akcjami), pozostawiając widok desktopowy, `fullScreen`
i `scroll="body"` bez zmian.

W przypadku długich przeglądów operacyjnych, w których tytuł oraz przyciski decyzyjne muszą pozostać
widoczne podczas przewijania dowodów, `@omnitron-dev/prism/components/confirm-dialog`
eksportuje również `<ReviewDialog>`:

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

Pomiń `onClose`, gdy przeglądu nie można bezpiecznie zamknąć; fokus powraca do
elementu wywołującego po zamknięciu za pomocą `useOverlayFocusReturn`.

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

Standardowa podpowiedź MUI z integracją motywu Prism. Owiń
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały obszar roboczy okna (viewport) — typowe zastosowanie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu poprzez `slots.progress` / `slotProps.progress`.
Eksportowane są również komponenty `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (osadzony w wierszu).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany symbol zastępczy na czas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). W przypadku złożonych symboli zastępczych użyj
dedykowanych eksportów `<CardSkeleton>` oraz `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pl" />

Przyjazna karta pustego stanu. Stosuj ją na każdej liście, która może być pusta.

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
okrągłego kolorowego kontenera; `illustration` jest renderowana bezpośrednio.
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani z procedur
obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu
w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` powoduje błąd, granica
wyświetla widok awaryjny (fallback) jednokrotnie. Kolejna zmiana kluczy resetuje
już widoczny fallback. Zapobiega to ponownemu próbowaniu błędnej trasy podczas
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

Warianty liniowe i kołowe; tryby określone (determinate) i nieokreślone (indeterminate).
(Nie istnieje pojedynczy eksport `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub ciąg
ISO), a nie przez określony czas trwania: przetrwa ponowne zamontowanie oraz
przełączenie karty w tło, z czym liczniki czasu trwania sobie nie radzą.
`totalMs` stanowi wyłącznie mianownik dla wypełnionego ułamka — pomiń
go, a pierścień rozpocznie jako pełny. Przełącza się na `warningColor` poniżej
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

`StatCard` przyjmuje właściwości `label` oraz `value` (obie wymagane), a także `change` (wartość procentową renderowaną ze wskazaniem kierunku), `icon`, `color`, `subtitle` i `loading`. Rozszerza `Omit<CardProps, 'children'>`, więc `title` jest poprawnym propsem — dziedziczonym z `Card` — ale stanowi *nagłówek karty*, a nie samą statystykę. Kafelek z podanymi `title` i `total` wyrenderuje nagłówek z pustą statystyką poniżej, dlatego błędna para nie wygląda na zepsutą na pierwszy rzut oka. W wąskich kontenerach `StatCard` wykorzystuje zapytanie kontenerowe inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`, gdy podano `icon`): kolumna tekstowa zawija się czysto (`minWidth: 0`, `overflowWrap: 'anywhere'`), szkielety ładowania ograniczają się do `maxWidth: '100%'`, a dekoracyjny kontener `icon` (`aria-hidden="true"`) ukrywa się automatycznie poniżej `10rem`.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie dopełnienia treści |

`Card` rozszerza komponent `Card` z MUI, więc propsy MUI (`onClick`, `elevation`, `sx`, …) są przekazywane dalej. Eksportowane są również komponenty `CardSection` i `StatCard`. Karty zazwyczaj układa się w `<Grid>` — sam `<Card>` nie zarządza układem.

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
| `src` | `string` | — | URL obrazu; w razie braku wyświetla inicjały |
| `name` | `string` | — | Używane do inicjałów + tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w narożniku (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zapasowy jest **deterministyczny** — ta sama nazwa zawsze daje ten sam kolor i inicjały, dzięki czemu użytkownicy są wizualnie rozpoznawalni nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`). Do nakładki z licznikiem wygodniejszy jest komponent pomocniczy `<CountBadge>` (z `count` / `max`); `<StatusDot>` renderuje samodzielną kropkę statusu:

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` w kolumnie identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania wartości w innej kolumnie.
Komponent obsługuje także propsy `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — renderujący po jednym opisanym elemencie `<tbody>` na grupę na bieżącej stronie z wierszami `data-group-header`, których nie można zaznaczyć, pomijanymi podczas nawigacji strzałkami w `TableViewport` oraz wyłączonymi ze zliczania paginacji przy zachowaniu oryginalnych indeksów strony w callbackach wierszy), a także `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` wykorzystują ograniczony, możliwy do zogniskowania z klawiatury `TableViewport` z lokalizowalną etykietą `scrollLabel`. Paginacja pozostaje poza obszarem przewijania i dopasowuje się do szerokości kontenera (ukrywając selektor liczby wierszy na stronę, gdy pominięto `onRowsPerPageChange`, deduplikując aktywny rozmiar strony i resetując wędrujący fokus menu paginacji po ponownym otwarciu); `maxHeight` ogranicza wysokość wierszy. Przyklejone komórki nagłówka używają nieprzezroczystej powierzchni motywu. Wiersze z `onRowClick` akceptują niepowtarzające się naciśnięcia `Enter` i `Space`, gdy fokus znajduje się na samym wierszu (ignorując przytrzymane klawisze z `event.repeat`); zdarzenia klawiatury z zagnieżdżonych kontrolek interaktywnych (w tym `[role="combobox"]` i `[role="option"]`) zachowują swoje domyślne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zapewnić czytelność kolumn. `AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla poszczególnych kolumn. W przypadku komponowanej tabeli MUI możesz bezpośrednio użyć tego samego komponentu viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Paginację utrzymuj poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane wierszy, sortowanie czy drugą implementację paginacji.

Do porównań liczbowych na współdzielonej skali, gdzie użytkownicy czytników ekranu i osoby widzące potrzebują dokładnych wartości wraz ze znacznikami wizualnymi, `@omnitron-dev/prism/components/table` (reeksportowany także z `@omnitron-dev/prism/components` oraz głównego punktu wejścia) eksportuje `ComparisonScale` (wraz z `ComparisonScaleProps` i `ComparisonScaleRow`):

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

`ComparisonScale` renderuje natywny element `<table>` z nagłówkami wierszy, dekoracyjną ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami w `<bdi>`. Każdy wiersz używa jednego z czterech odrębnych kształtów znaczników (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` renderuje się na początku zakresu, `null` renderuje `missingLabel` (domyślnie `'—'`) bez znacznika, natomiast nieprawidłowe granice zakresu, zduplikowane identyfikatory, nieobsługiwane kształty lub wartości spoza zakresu rzucają `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (reeksportowany także z `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` i `@omnitron-dev/prism`) udostępnia tabelę administracyjną z paginacją po stronie serwera, sortowaniem i zaznaczaniem wierszy, zbudowaną na bazie `TableViewport` z jawnym rozdzieleniem stanów odczytu, dzięki czemu nieaktualne wiersze i przedwczesne sumy nigdy nie wyciekają przy zmianie zapytania lub uprawnień.

| Stan | Propsy | Renderowane zachowanie |
| ---- | ------ | ---------------------- |
| Pierwszy odczyt lub zmiana zakresu | `loading={true}` (ma pierwszeństwo przed `refreshing`) | Ustawia `aria-busy="true"` na tabeli, renderuje etykietę `role="status"` (`loadingLabel`, domyślnie `'Loading data…'`) poza tabelą oznaczoną jako zajęta, wyświetla wiersze szkieletowe z `aria-hidden` oraz ukrywa poprzednie wiersze, `loadError`, `renderExpanded`, `bulkActions` i `TablePagination` (tłumiąc przedwczesne sumy `0–0 of 0`). |
| Odświeżanie tej samej autoryzowanej strony | `refreshing={true}` z potwierdzonym `data` (`loading={false}`) | Ustawia `aria-busy="true"`, ogłasza `refreshingLabel` (domyślnie `'Refreshing data…'`, zawijające się czysto na wąskich ekranach) poza tabelą, utrzymuje bieżące wiersze i zakres jako widoczne w trybie tylko do odczytu, wyłącza sortowanie, zaznaczanie, nawigację klawiaturą w `TableViewport` oraz paginację (natychmiast zamykając dowolne otwarte portalowane menu liczby wierszy na stronę przez `<TablePagination key={busy ? 'pending' : 'ready'}>`), ukrywa `bulkActions` i częściowy `loadError`, ustawia `inert` na `<tbody>`, parkuje fokus klawiatury z wiersza z kluczem lub rozwiniętego wiersza szczegółów z kluczem (`rowKey` lub `row.id != null` / `data-keyed`, utrzymując wiersze interaktywne z `tabIndex={-1}` i poprzedzając klucze fragmentów grup prefiksem `group:`) na `TableViewport` (`[role="region"]`) i przywraca fokus dokładnie do tego samego węzła DOM po czystym odświeżeniu (anulując przywracanie przy zmianie paginacji/sortowania, interakcji użytkownika lub braku wiersza), a także blokuje zdarzenia wskaźnika, kliknięcia, zmiany, wysłania i aktywacji z klawiatury z **portali React** wewnątrz komórek lub rozwiniętych wierszy (pozostawiając aktywne `Tab` i `Escape` do przenoszenia fokusu i zamykania). |
| Odświeżenie bez użytecznych wierszy | `refreshing={true}` z `data={[]}` | Renderuje wyłącznie status `refreshingLabel` oraz szkielety `aria-hidden`; ukrywa `emptyMessage`, `loadError`, paginację i `Previous page`. |
| Potwierdzone puste zapytanie | `data={[]}`, `total={0}`, `!loading && !refreshing`, brak `loadError` | Renderuje `<EmptyIcon />` i `emptyMessage` (`role="status"`), bez zakresu paginacji i z nieinteraktywnymi zwykłymi nagłówkami sortowania. |
| Pusta kolejna strona | `data={[]}`, `total > 0`, `!loading && !refreshing`, brak `loadError` | Ogłasza `paginationLabels.emptyPage` (domyślnie `'No rows on this page'`) i renderuje możliwy do zogniskowania przycisk `Previous page` (`paginationLabels.previousPage`), gdy `page > 0`, bez mylącego zakresu. |
| Odczyt nie powiódł się | Niepusty `loadError`, `!loading && !refreshing` | Gdy `data={[]}`: wyświetla `loadErrorLabels.empty` (`'Could not load this data'`) + szczegóły błędu, tłumi `emptyMessage` i paginację oraz utrzymuje aktywny przycisk `Previous page`, gdy `page > 0`. Gdy `data.length > 0`: renderuje baner ostrzegawczy (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) nad istniejącymi wierszami. |

`AdminDataTable` nie utrzymuje wewnętrznej pamięci podręcznej poprzednich stron. Jego kontrolka paginacji ukrywa selektor rozmiaru strony, gdy pominięto `onPageSizeChange`, deduplikuje aktywny `pageSize`, resetuje fokus menu przy ponownym otwarciu, zamyka otwarte menu rozmiaru strony w razie przerwania przez odczyt, parkuje fokus paginacji zainicjowanej z klawiatury na `TableViewport` w stanie `busy`/`loading`, a po nadejściu żądanej strony przywraca fokus do pasującego przycisku paginacji (lub do przycisku **Previous page** pustej strony, gdy późniejsza strona staje się pusta). Z `refreshing` korzystaj **wyłącznie** wtedy, gdy uwierzytelniony użytkownik, uprawnienia, przestrzeń robocza, filtry, sortowanie i strona pozostają bez zmian. Gdy zmieni się którykolwiek z tych elementów, wyczyść poprzednie `data`, `total`, `selectedKeys`, otwarte menu wierszy oraz `loadError`, ustaw `loading={true}` i odrzucaj spóźnione odpowiedzi z zastąpionych żądań.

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pl" />

Wrapper na ApexCharts z domyślnymi ustawieniami dopasowanymi do motywu.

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

`useChart` łączy Twoje nadpisania z domyślnymi ustawieniami motywu Prism
(kolory, linie siatki, podpowiedzi, czcionki). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
motywu.

Osobny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem barrel komponentów aplikacji. Biblioteka wykresów ładuje się leniwie.
Liczbowe wartości wysokości rezerwują miejsce na wykres podczas ładowania;
wrapper może się kurczyć wewnątrz układów flex/grid. Podpowiedzi i legendy
dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS.
`prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych
jednostek oraz etykiet czasu lokalnego/UTC. `ChartSeries` akceptuje
`Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` oraz
`Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów
`rangeBar` i `rangeArea`, podczas gdy najwyższego poziomu `number[]` pozostaje
liczbowe dla wykresów kołowych i pierścieniowych). Dla brakujących próbek
używaj `null` (`y: null`); nie zastępuj ich zerem ani nie łącz długich przerw.
Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną,
gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami
obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **children** (a nie jako prop tablicowy `slides`):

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
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="pl" />

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie przekaż
`getLightboxProps()` przez spread do `<Lightbox>` (który przyjmuje tablicę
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
licznik oraz opcjonalne przyciski pobierania/udostępniania.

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

Dodaje: kontener o stałych proporcjach przez `ratio` (brak przesunięć układu),
fallback w razie błędu (URL `fallbackSrc` lub `ReactNode` jako `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowany nawet
podczas wyświetlania `fallback` lub gdy `src`/`srcSet` są puste),
domyślne leniwe ładowanie (wyłącz przez `disableLazy`) oraz opcjonalny
`placeholder` podczas ładowania. (Nazwa propa to `ratio` — nie `aspectRatio`.)
Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`)
zwiększają wewnętrzną generację renderowania, która synchronicznie montuje ponownie
element `<img>` i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError`
z zastąpionych żądań, zapobiegając mignięciom nieaktualnych pikseli przy szybkich
przejściach `A → B → A`.

Dla interaktywnych powierzchni do przesyłania lub zmiany awatara albo banera
zaimportuj `<ImageAction>` (obok `Image` i `ImageWithDefault`) z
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

`ImageAction` opakowuje `<Image>` w jeden dostępny przycisk `ButtonBase` z
wyśrodkowaną ikoną `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`,
`fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); akcję usunięcia
umieść jako równorzędny przycisk, zamiast zagnieżdżać w nim elementy interaktywne.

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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura skaluje
rozmiar tagów proporcjonalnie do `postCount`. `variant="list"` renderuje zamiast
tego listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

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
| ---- | --- | --------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Pozostawia ostatni okruszek klikalny |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki okruszków
działały po stronie klienta. Elementom nadrzędnym nadaj rzeczywiste adresy
docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest ogłaszana
przez `aria-current="page"`. Link powrotu, okruszki oraz zwinięte linki
przepełnienia wymuszają co najmniej rozmiar obszaru interaktywnego `24 × 24` px.
Ta strona zawiera poprawkę Prism, która utrzymuje czytelność obu poziomów w aktywnym
motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Łączy się z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (`MenuItemDef[]`)
oraz zarządzaj stanem otwarcia i kotwicy za pomocą hooka `useMenu`. Nie ma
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

Kształt elementu: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych pod prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla serwisów z rozbudowaną nawigacją. Jest
sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego
`<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczne) lub jawnych wariantów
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

Kompaktowe karty do centrów nawigacji. `<NavCard>` nawiguje przez
`to` + `linkComponent` (nie `href`); `icon` ma typ `ReactNode`.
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

Kreator nawigacji paska bocznego. `<DashboardLayout>` używa go
wewnętrznie; możesz też użyć go samodzielnie:

Sterowany propem `data` — tablicą sekcji, z których każda ma opcjonalny
`subheader` oraz tablicę `items` (stan aktywny jest automatycznie wyliczany
na podstawie routera):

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

Przekazuj elementy ikon Reacta bezpośrednio albo przekazuj tekstowe klucze ikon
wraz z mapą `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`
(bez `render.navIcon` klucze tekstowe renderują się jako dosłowny tekst).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania na górze strony — pojawia się podczas przejść między trasami.
Przekaż mu bieżący `pathname` (oraz opcjonalnie `search`) z routera; kończy
działanie, gdy te wartości się zmienią:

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać stepper boczny.
`StepperActions` + `useStepper` obsługują połączenie kroków dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Przekaż tablicę `tabs` obiektów
`{ value, label, content }` albo skomponuj komponenty podrzędne `<TabPanel>` —
`<Tabs>` buduje pasek kart na podstawie `value` / `label` każdego panelu
i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio nową wartość.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy potrzebujesz go poza
komponentem. Nadpisania motywu `MuiTab` w Prism stosują wewnętrzny obrys fokusu
klawiatury (`outlineOffset: -4`) dla `:focus-visible` / `.Mui-focusVisible`,
dzięki czemu obrysy fokusu nie są przycinane na obu krawędziach przewijalnych
pasków kart (`.MuiTabs-scroller`) bez zmiany obszarów trafienia.

Niekontrolowane karty wybierają aktywowany element. Jeśli wszystkie elementy
są wyłączone, żaden panel nie jest aktywny. Kontrolowane karty, których `value`
brakuje lub jest wyłączone, również pozostawiają wszystkie panele osadzone jako
nieaktywne. W przypadku podglądu tylko do odczytu lub widoku oczekującego na
hydrację utrzymuj wybór w kontrolowanym stanie `value` i `onChange`, renderując
początkową zawartość poza wyłączonym paskiem kart (lub przez zewnętrzne
`panelId`); włączenie kart aktywuje wtedy ten wybór. Przekaż `panelId` w `TabItem`,
aby powiązać kartę z zewnętrznym panelem, gdy pominięto `content`, oraz ustaw
`compactBelow` (`Breakpoint | number`), aby mierzyć slot flex paska kart (z
wyłączeniem `action`) przez `ResizeObserver` i przełączać się na `NativeSelect`
poniżej progu — płynnie przenosząc fokus przy zmianie trybu, zachowując wybór
bez wywoływania `onChange` oraz przełączając role paneli na `role="region"`
(karty zamykalne pozostają kartami przy każdej szerokości).

Dla kart zamykalnych indywidualnie ustaw `closable: true` dla każdego elementu
i przekaż `onClose(value)`. Ikona zamykania jest częścią danej karty, a klawisz
**Delete** żąda zamknięcia, gdy karta ma fokus. Kliknięcie zamknięcia nie
wybiera nieaktywnej karty. `closeDisabled` wstrzymuje możliwość zamknięcia,
pozostawiając wybór dostępnym; `closeLabel` dostarcza zlokalizowaną dostępną
nazwę. Te same opcje działają na komponentach podrzędnych `TabPanel`. Zamknięcie
jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie, a także za
wybór w trybie kontrolowanym. Po usunięciu fokus przenosi się na następną
dostępną kartę lub na poprzednią przy zamknięciu ostatniej. Gdy usunięte zostaną
wszystkie karty, wywołujący powinien przenieść fokus na kontrolkę tworzenia lub
inną logiczną następną akcję. Domyślne karty pozostają niezamykalne.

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

Opakuj treść w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar przez
`<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()`
(`activeId`), aby sterować własną nawigacją. Nie ma gotowego widżetu nawigacji
typu `<ScrollSpy items={…}>`:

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

Śledzi za pomocą `activeId`, która sekcja jest w widoku. Używane na stronach
dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy —
przekaż bieżący `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Resetuje przewijanie przy nawigacji — nie jest to pływający przycisk
„przewiń na górę”. Do tego służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Na precyzyjnym urządzeniu
wskazującym suwak jest przezroczysty w spoczynku i pojawia się po najechaniu
na kontener lub po umieszczeniu w nim fokusu klawiatury. Widoczność nie zmienia
rozmiaru obszaru przewijania. Obsługa dotykowa i tryb wymuszonych kolorów
zachowują wykrywalność natywnych kontrolek.

`autoHide` domyślnie ma wartość `true`; ustaw `autoHide={false}`, aby suwak
był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek, zachowując
możliwość przewijania. Wspólny styl bazowy CSS zapewnia takie samo zachowanie
zagnieżdżonym obszarom z przepełnieniem.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** dla pól formularza zintegrowanych z react-hook-form — używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd., a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan z otaczającego komponentu `FormProvider` z react-hook-form na podstawie `name`:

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

Dostępni członkowie to m.in. `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza propsy `TextField` z MUI o następujące właściwości:

| Prop | Typ | Uwagi |
| ---- | --- | ----- |
| `name` | `string` | Mapuje pole w react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla konkretnego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z `TextField` w MUI |

Gdy owiniesz formularz komponentem [`<SchemaProvider>`](./forms.md), komunikaty ze schematu Zod trafiają automatycznie do pól (z obsługą i18n); `rules` nadpisuje je na poziomie pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Mały chip statusu lub kategorii (nie jest to element `<label>` formularza HTML). Użyj `color` + `variant` dla pigułek statusu; `StatusLabel` oraz `BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to `soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety `soft` mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego na powierzchni `paper` motywu, a nie samego koloru `paper`. Dobierają odcień o kontraście co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety `inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety MUI bez odpowiedniego odcienia lub kolory marki, które może rozwiązać dopiero przeglądarka, cofają się do semantycznego koloru tekstu. `sx` może nadpisać prezentację; podczas zmiany koloru powierzchni lub tekstu sprawdź wynikowy kontrast. Zachowuj opis tekstowy stanu obok koloru i używaj czytelnych rozmiarów tekstu wewnątrz skalowanych wizualizacji.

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

Gdy `debounce > 0`, `onChange` wywołuje się po upływie tylu milisekund od momentu, gdy użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to ręcznego podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest wbudowany. `aria-label` nazywa pole niezależnie od jego placeholdera; `clearTooltip` określa etykietę przycisku czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook `useDateRangePicker` — rozłóż wartość zwracaną przez hook bezpośrednio na ten komponent (daty są wartościami Day.js):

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

`variant` przyjmuje wartość `'input'` (domyślnie) lub `'calendar'`; przekaż `translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` i `retry` dla ładowanego na żądanie pakietu `@mui/x-date-pickers`, który wczytuje się przy pierwszym otwarciu okna — klawisz Escape i przycisk Anuluj pozostają aktywne podczas ładowania, przycisk Zastosuj czeka na załadowanie i zwalidowanie pól, a błąd ładowania wyświetla baner z atrybutem `role="alert"` i przyciskiem ponowienia). Eksportowany jest również komponent `<DateRangeInput>` (dwupolowy formularz śródliniowy, otwierający okno dialogowe po naciśnięciu Enter lub Spacji i synchronizujący zewnętrzne aktualizacje `startDate`/`endDate` nawet w trakcie ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania („jak długo”, np. wartości TTL, limity czasu). Wartością jest czas trwania **w sekundach** (`null` = bezterminowo / na stałe):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość `number | null` (w sekundach). Przekaż `labels`, aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166 z flagami i wyszukiwaniem. Jest **pozbawiona wbudowanych zasobów** — kod konsumujący dostarcza listę `options` (oraz opcjonalnie funkcję `getFlagSrc` rozwiązującą adres flagi); Prism nie dołącza do paczki żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i przekazywana zmiana to dwuliterowy kod ISO 3166-1 alpha-2 małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego oparty na TipTap oraz renderer tylko do odczytu. Prop `toolbar` przyjmuje **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację `{ items: [...] }` — nie zwykłą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne zapisywanie lub generowanie podglądów opóźniaj (debounce) po stronie hosta, a nie w autorytatywnym szkicu. Nieaktywne elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie mogą zostać aktywowane; `useToolbarState` ocenia `canUndo` oraz `canRedo` niezależnie, więc pusty stos cofania nigdy nie blokuje ponawiania.

Aby uzyskać mniejsze paczki na trasach, które nie wymagają podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby uzyskać te same presety paska narzędzi i zwykłe edytowalne bloki kodu (z zachowaniem atrybutu języka bloku kodu) bez dołączania gramatyk lowlight ani selektora języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z `@omnitron-dev/prism/components/tiptap-renderer` do wyświetlania tylko do odczytu bez wciągania zależności edytora.

Formatem przechowywania jest dokument JSON TipTap — przenośny między trybem edycji i podglądu, indeksowalny na potrzeby wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML. (Eksportowany renderer nazywa się `TipTapRenderer` — zwróć uwagę na wielkie T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Propsy: `content`, `compact`, `className`, `sx`, `markdownComponents` oraz `routerLinkComponent` (przekaż komponent `Link` zintegrowany z routerem, aby wewnętrzne odnośniki działały po stronie klienta).

Podczas renderowania Markdown i oczyszczonego kodu HTML bez gramatyk podświetlania składni zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z `@omnitron-dev/prism/components/markdown-view` — uruchamia on potok `rehypeRaw` → `rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje `embeddedMedia="text"` oraz opcjonalną właściwość `math` (leniwie ładującą bibliotekę KaTeX wraz z `@omnitron-dev/prism/components/research/styles.css` dla wyrażeń `$...$`, `$$...$$`, `\(...\)`, `\[...\]` oraz bloków `math`/`latex`/`tex`, jednocześnie chroniąc wartości walutowe takie jak `\$5` i kopiując czysty kod TeX przy kopiowaniu do schowka), pomijając przy tym `rehype-highlight` (`Markdown` w `content-renderer` opakowuje `MarkdownView`, dodając podświetlanie składni, i współdzieli ten sam prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą `triggerKey` (domyślnie `'k'` + klawisz meta platformy) — wystarczy przekazać `actions`:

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

Każda akcja ma strukturę `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Obsługuje dopasowanie rozmyte po `title` + `keywords`, nawigację strzałkami + Enter oraz zamykanie klawiszem Esc. Przekaż `open` / `onOpenChange`, aby używać trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`, `multi-select`, `date-range`, `boolean` oraz `number-range`. Stan jest scentralizowany: zadeklaruj `filters` (tablicę `FilterConfig[]`), przechowuj pojedynczy obiekt `values` i aktualizuj go przez jedno wywołanie `onChange`:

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

Każdy filtr ma postać `{ key, type, label, options?, … }`. Moduł eksportuje również komponenty `AdminDataTable`, `StatusChip` oraz `AmountCell` dla widoków tabel administracyjnych (możesz też zaimportować sam `AdminDataTable` z `@omnitron-dev/prism/components/admin-filters/admin-data-table` oraz sam `StatusChip` z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby wykluczyć pełny pasek filtrów i plik barrel z ikonami z chunku danej trasy). Przekaż `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do `AdminDataTable`, aby zlokalizować pola wyboru wierszy i komunikaty o zaznaczeniu. (Nie ma eksportu `<AdminFilters>` ani wbudowanego zapisywania jako widoku). Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search` rozszerza się, aby wykorzystać wolne miejsce; kontrolki wyboru i zakresów kurczą się, zanim mogłyby przepełnić kontener. Używaj jednego pola wyszukiwania z opóźnieniem na pasek narzędzi — oczekujące opóźnione zmiany są powiązane ze swoim `searchKey`, więc przełączenie pól wyszukiwania, otrzymanie zewnętrznej aktualizacji `values` lub wywołanie resetu natychmiast anuluje nieaktualne oczekujące zmiany, odesłane echa wysłanych wartości pozostawiają nowsze naciśnięcia klawiszy nienaruszone, a wywołanie po upływie opóźnienia scala najnowsze wartości filtrów innych niż wyszukiwanie bez restartowania licznika debounce przy niepowiązanych renderowaniach filtrów.

Zakresy dat zapisują pola `<key>From` i `<key>To`; zakresy liczbowe zapisują `<key>Min` i `<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym wywołaniu `onChange`, zachowując pozostałe wartości filtrów. Przekaż `dateRangeTranslations` i `dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola `date-range` i popovery kalendarza; właściwość `placeholder` ustawiona na konkretnym wpisie `date-range` nadpisuje wspólny placeholder zakresu dat. Częściowy zakres, w tym wartość liczbowa zero, liczy się jako aktywny i może zostać zresetowany. `onReset` pozwala hostowi przywrócić własne wartości domyślne.

## Układ i narzędzia pomocnicze {#layout--utility}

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

Użyj `width` dla kotwic lewej/prawej oraz `height` dla górnej/dolnej
(nie ma predefiniowanego propsa `size`). Warianty za pomocą propsa `variant`:
- `temporary` (domyślny) — nakłada się na zawartość, zamyka po kliknięciu w tło
- `persistent` — odsuwa zawartość
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Opakowanie zawartości układające elementy pionowo (spójny `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani nawigacji okruszkowej
— połącz powyżej komponent `<Breadcrumbs>` i nagłówek albo użyj gotowego
układu. Do nawigacji okruszkowej użyj samodzielnego komponentu `<Breadcrumbs>`
(powyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków w ramach bieżącej
strony. Nadaj każdej stronie stabilne ID oraz `href`, aby można ją było otworzyć w nowej karcie.
Przekaż ID bieżącej strony jako `activeId`. Dla rozdziału, który jedynie grupuje tematy,
przekaż jego `children` i pomiń `href`.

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
inicjalizator dla bieżącej strony. Własny indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijalnego `nav` lub `aside`. Użyj stabilnego
tytułu oraz ID pierwszego elementu zarówno na serwerze, jak i po stronie klienta.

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

Lumen zbiera po jednym inicjalizatorze na dokument. Respektuje fokus klawiatury,
docelowe fragmenty w panelu bocznym oraz ręczne przewijanie przez czytelnika. Hook
serwerowy zwraca pusty obiekt bez renderera zbierającego lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i używalny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu podrzędnego `<Accordion.Item>`). Domyślnie otwarty może być tylko jeden panel;
przekaż `multiple`, aby zezwolić na jednoczesne otwarcie kilku paneli:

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
Eksportowany jest również pomocniczy komponent `<SimpleAccordion>`; przypisuje on
deterministyczne `id` oparte na `useId()` oraz `aria-controls` na `AccordionSummary`,
zachowując zewnętrzne `id` głębokich linków bez zmian między SSR a hydracją.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowaną obwódką gradientową — oraz `MotionLazy`, providera, który
leniwie ładuje funkcje framer-motion (nie ma ogólnego
wrappera wejścia typu `<Animate type="fade-up">`):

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

Osadza plik SVG i nakłada kolor za pomocą maski CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowany panel ustawień aplikacji (tryb motywu, układ, zestaw kolorów).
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

Stan jest oparty na magazynie ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) i utrwalany w localStorage. Przekaż `labels`
do `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować nagłówek panelu
(powiązany z `aria-labelledby` elementu paper), kontrolki panelu oraz nazwy trybów motywu.

### Lista zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje kanał zmian (nie ma pojedynczego komponentu `<Changelog>`
— utwórz `<ChangelogTimeline>` złożony z
elementów podrzędnych `<ChangelogEntry>`):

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
  kreatorach kroków, palecie poleceń i podglądzie lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — pomocnik stylów `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków zawierających wyłącznie
  ikonę oraz wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności MUI v9,
który jest domyślnie zgodny ze standardem WCAG 2.1 AA.

## Refy (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardowy props `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy
— nie ma **żadnego wrappera `forwardRef`** do omijania,
a miejsca wywołania po stronie konsumenta również nie potrzebują `React.forwardRef`.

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
— identyczna ergonomia w miejscu wywołania, bez narzutu `useImperativeHandle`
po stronie konsumenta.

## Propsy slotów MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zachowania wstecznej kompatybilności, ale w trybie deweloperskim MUI v9 emitują
ostrzeżenie o wycofaniu — migruj je do `slotProps={{ input: { … } }}`
itp. w miarę modyfikowania poszczególnych miejsc użycia.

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

Dla poniższych kontrolek używaj głównego pliku eksportującego komponenty. [Indeks pakietów](../../reference/api-index.mdx) zawiera listę dedykowanych punktów wejścia dla większych funkcji, takich jak mapa czy edytor badań.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Eksportowane dodatkowo {#also-exported}

Te elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tutaj osobnego
wpisu. Zostały wymienione z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów — jedynym
brakiem było wskazanie, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, dzięki czemu **zmienne wysokości działają poprawnie**, a wiersz może się rozszerzać bez psucia przewijania. Utrzymuj stabilne `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby buforowane pomiary wierszy przetrwały przewijanie oraz niezwiązane renderowania komponentu nadrzędnego. Ustaw `maxHeight`, gdy element nadrzędny nie ma ograniczonej wysokości, np. wewnątrz Dialogu (stosuje `contain: 'content'` zamiast `'strict'`, aby widoki o automatycznej wysokości pozostały widoczne). `onEndReached` mierzy rzeczywisty dystans przewinięcia względem `loadMoreThreshold` i uruchamia się raz na każde osiągnięcie progu (oraz ponownie, gdy dopisana końcówka pozostaje w zakresie) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Owija każdy bezpośredni element podrzędny w komórkę siatki |
| `ContentRoot` | stylizowany `div` | Kontener typograficzny, w którym renderer treści rysuje zawartość |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `@omnitron-dev/prism/components` i `content-renderer`) dodaje podświetlanie składni; `MarkdownView` jest eksportowany **wyłącznie** z `@omnitron-dev/prism/components/markdown-view` (nie z `@omnitron-dev/prism/components`) i renderuje oczyszczony Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` do leniwego ładowania KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu bez ładowania całego zbioru danych selektora (samodzielna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu Twemoji SVG pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który wyświetla ikonę zastępczą, gdy źródło nie załaduje się poprawnie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert osadzony w przepływie treści zamiast na krawędzi strony. Zasady obsługi błędów formularzy opisano w dokumencie [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którymi nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego zaprojektowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych pozycji |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, których można używać niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania o kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i są udokumentowane powyżej. Części, z których są zbudowane
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować kształt nawigacji, którego nie pokrywają
cztery predefiniowane warianty. Sięgaj po nie tylko w takim przypadku; gotowe warianty zawierają pełną obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w dokumencie [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania zachowującą kod źródłowy: Markdown → typowany dokument → React (oraz eksportuje niezależny komponent `ResearchDiagram` obsługujący opcję `embeddedMedia?: 'inline' | 'text'`, która dopuszcza ścisłe diagramy blokowe oparte wyłącznie na tekście przed załadowaniem Mermaid, jednocześnie zachowując silniki inne niż Mermaid jako bloki źródłowe). Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Rozwiązanie obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, karty, KaTeX oraz ścisłe diagramy Mermaid. Funkcja `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety są zwykłymi komponentami React należącymi do hosta, wyposażonymi w jawną, wersjonowaną walidację właściwości. Kod źródłowy nie może importować kodu JavaScript, rejestrować komponentów ani przyznawać uprawnień. Rejestry należą do każdego dokumentu z osobna, a nie do stanu globalnego procesu. `TipTapRenderer` udostępnia również właściwości `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML i nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swój kod źródłowy; składnia Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufania (`trust`) oraz limitami rozwinięć i rozmiaru. Kod źródłowy Mermaid nie może zmieniać konfiguracji renderera; wygenerowany kod SVG podlega sanityzacji i jest wyświetlany jako izolowany obraz SVG, zachowujący style układu bez wstrzykiwania na stronę kodu CSS kontrolowanego przez dokument. Elementy aktywne oraz odnośniki są usuwane; granica obrazu w przeglądarce blokuje wykonywanie skryptów i ładowanie zasobów zewnętrznych. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do swojej naturalnej szerokości, a na wąskich ekranach zmniejszają się do 75% przed pojawieniem się przewijania poziomego; niestandardowe renderery mogą ponownie wykorzystać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używających jawnych kotwic nagłówków `{#id}`, odnośników do fragmentów z przestrzeniami nazw oraz adnotacji w stylu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżonych adnotacji z dodatkowymi dwukropkami, dosłownych niedomkniętych otwarć, nienaruszonych bloków kodu wewnątrz kodu/matematyki/surowego HTML oraz adnotacji bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym `<div>`). W przypadku renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują opcję `embeddedMedia="text"`, wyświetlającą opisy obrazów przy zachowaniu klikalności zwykłych odnośników. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać zasad dostępności, zasobów, sieci i uprawnień hosta. Ten renderer odpowiada za prezentację, a nie za weryfikację dowodów ani dziedzinową semantykę dowodową. Do hosta należy niemodyfikowalna tożsamość rewizji, weryfikacja skrótów (digest), autoryzacja oraz publikacja. Nieznane lub błędne bloki zachowują swój kod źródłowy, zamiast udawać udaną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Edytor naukowy zorientowany blokowo, oparty na Tiptap/ProseMirror i wykorzystujący ten sam kontrakt dla Markdown, matematyki, diagramów oraz widżetów co `ResearchDocument`.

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

`initialSource` jest celowo wartością początkową, a nie ciągiem kontrolowanym przy każdym naciśnięciu klawisza. Zmień `key` w React przy ładowaniu kolejnej edycji lub jawnym rozwiązywaniu konfliktu. Funkcja `onChange` otrzymuje synchroniczny, niemodyfikowalny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie musi czekać na opóźnioną (debounced) aktualizację. Zapisuj zwrócony kod Markdown, a nie wewnętrzny format JSON ProseMirror. Host odpowiada za rewizje, autoryzację, żądania zapisu, konflikty oraz współpracę.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `initialSource` | Początkowy kod Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w `ref`, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()`, `focus()` oraz `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i powierzchnię edytowalną. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodu UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Etykiety elementów sterujących edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, izolowany rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines sterowania blokami (domyślnie `true`). Polecenia klawiaturowe pozostają dostępne także po jego ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują kod źródłowy jako bloki atomowe z podglądem naukowym i oknem dialogowym źródła. Kontekstowy margines oferuje wstawianie oraz menu bloku przy wskazanym lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Skrót Ctrl/Command + Alt + góra/dół przenosi bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory i zachowują pozycję kursora wewnątrz przeniesionego akapitu. Każda pojedyncza operacja na bloku stanowi niezależny krok cofania, oddzielony od sąsiedniego pisania. Etykiety `blockMenu` i `dragBlock` podlegają lokalizacji. Dla całego dokumentu montowany jest tylko jeden margines; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu oraz źródła bloku są jawnymi operacjami. Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy obcinane; jeśli filtr ProseMirror odrzuci transakcję edycji dokumentu, źródła bloku lub odnośnika, edytor zgłasza `source_rejected` i pozostawia okno dialogowe otwarte z nienaruszonymi danymi użytkownika.

Nietknięte bloki zachowują oryginalne znaki końca linii oraz składnię. Edytowane obsługiwane bloki są serializowane z użyciem sekwencji ucieczki Markdown. To **nie** jest gwarancja dokładnego zachowania na poziomie bajtów po każdej edycji: transfer HTML przez schowek może kanonizować zwykły kod Markdown. Atomy wzorów, nieprzezroczysty kod naukowy oraz obsługiwane formatowanie są zachowywane. Odnośniki referencyjne, wyrównane tabele oraz nieznane konstrukcje pozostają blokami źródłowymi zamiast być destrukcyjnie przybliżane. Identyfikatory bloków sesji nie są stabilnymi identyfikatorami publikacji ani cytowań; przechowuj niemodyfikowalną tożsamość edycji oraz lokalizatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niemodyfikowalnego węzła ProseMirror. Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym do rozmiaru dokumentu, a widoki węzłów React również generują narzut. Opóźnienie wprowadzania w przeglądarce należy mierzyć oddzielnie od parsowania lub serializacji; komponent nie gwarantuje stałego czasu edycji ani obsługi dowolnego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow przeznaczona do typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest pełnoprawnym węzłem z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść; nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie poświadcza poprawności relacji. To host określa, czy reprezentuje ona cytowanie, hipotezę, wyprowadzenie czy inny rodzaj zależności. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane identyfikatory oraz wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `data` | Obiekt `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane elementy sterujące, instrukcje oraz komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczone przez hosta dla obiektu `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny pełnoekranowy obszar roboczy, którego okno dialogowe pobiera swoją dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując przy tym zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` oraz `labels.collapse` lokalizują te elementy sterujące). Dostępne z klawiatury elementy sterujące indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie wraz ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie informuje o pominiętych relacjach. Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie stanowi kontroli dostępu, limitu pamięci ani zamiennika stronicowania po stronie serwera. Domyślna siatka jest deterministycznym układem początkowym, a nie porządkiem przyczynowym. Podczas dostarczania współrzędnych użyj `entityNodeId` oraz `relationNodeId`.

Etykiety ról współdzielą jedną zmierzoną warstwę rozmieszczania. Każde uporządkowane wystąpienie zachowuje swój pełny tekst oraz tożsamość, w tym powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i rozmieszcza pola z dala od innych etykiet oraz węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje układu globalnie minimalnego ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie na nowo przy każdej zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię przestrzeni. Przycisk dopasowania widoku uwzględnia etykiety wykraczające poza granice węzłów; kolejne edycje zachowują bieżący obszar widoku użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widoku (viewport culling) nie może po cichu odrzucić ról ani zmienić ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby sprawdzić jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury. Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) przy jednoczesnym zachowaniu fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając
wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe
doświadczenie blokowe oparte na ProseMirror; Lexical udostępnia inny stan edytora
i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill oferują odmienne
kontrakty integracyjne. Żadne z tych rozwiązań nie jest automatycznie szybsze przy
tego typu obciążeniu. Wybrana ścieżka utrzymuje projekt MUI zarządzany przez
aplikację hosta, zachowanie formatu Markdown oraz renderowanie naukowe w ramach
jednego kontraktu. [Wskazówki dotyczące wydajności](https://tiptap.dev/docs/guides/performance)
Tiptap posłużyły jako podstawa dla subskrypcji transakcji oraz odizolowanego
renderowania w React.

Biblioteka React Flow jest używana do inspekcjonowalnych, interaktywnych
diagramów relacji. Jej [wskazówki dotyczące wydajności](https://reactflow.dev/learn/advanced-use/performance)
stanowią podstawę dla stabilnych komponentów węzłów, memoizowanych projekcji oraz
ograniczonych widoków. Renderery oparte na Canvas lub WebGL, takie jak Cytoscape
czy Sigma, pozostają możliwym wyborem na poziomie aplikacji hosta dla zagregowanych
przeglądów po zmierzeniu rzeczywistej skali. Obecny komponent nie jest
nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego.
Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń zarządzane
przez aplikację; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na otwartym
rdzeniu Tiptap/ProseMirror. Nie zawiera on płatnego szablonu Tiptap Notion.
Blokowy styl interakcji nie jest formatem przechowywania ani modelem dowodowym.
Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline,
domenowe polecenia semantyczne oraz weryfikacja dowodów wymagają jawnych
protokołów po stronie aplikacji hosta i nie wynikają z samych kontrolek
blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste
przeciąganie, nawigację klawiaturą, wąskie ciemne układy, dostępność oraz
dokładne zserializowane migawki źródła. Osobna próbka pisania dla 2000 bloków
rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne
pomiary diagnostyczne, a nie metryka INP ze środowiska produkcyjnego ani deklaracja
najszybszego edytora.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwaniem (zbiór danych ~80 kB gz; importuj przez jego podścieżkę, aby ograniczyć go do zakresu trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Zsanityzowany renderer Markdown + HTML bez gramatyk podświetlania składni (obsługuje `math` dla leniwie ładowanego KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy zachowujące proporcje oraz dostępne przyciski akcji dla awatarów i banerów (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Odizolowane pola formularza do przesyłania plików bez selektorów daty/czasu ani paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wielokrotnego użytku style dolnego arkusza mobilnego poniżej progu `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalny helper stylu dla `Chip`, zawijający długie etykiety bez spacji przy zachowaniu niezwężonych ikon i przycisków usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z listą dozwolonych schematów tekstowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Układ nienachodzących na siebie etykiet mapy uporządkowanych według priorytetów wokół kontrolek MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny widok TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównawcza wartości liczbowych o wspólnym zakresie z wyraźnie rozróżnionymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek paginacji z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) zachowujący fokus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od serwera funkcje pomocnicze do dokładnego formatowania liczb dziesiętnych i kwot kryptowalut (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od serwera fabryka monitora aktualizacji bez zależności React i MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z CSS scroll-snap, responsywną właściwością `itemWidth` oraz strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip statusu odliczania uwzględniający ustawienia lokalne, przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot umieszczania wariantów `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ strony |
| `useAccordion` | `@omnitron-dev/prism/components` | Funkcja pomocnicza do obsługi kontrolowanego i niekontrolowanego stanu akordeonu |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywny wyzwalacz granicy błędów oraz funkcje pomocnicze do parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty za pośrednictwem dedykowanych punktów wejścia pakietu. Każdy punkt wejścia zawiera w opublikowanej kompilacji zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień oraz tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Używaj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` dla aplikacji ze stałym kierunkiem LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 i `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC oraz strażników uwierzytelniania, a także niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, aby uniknąć zależności interfejsu klienta. Główny plik barrel pozostaje kompatybilny, jednak importy selektywne dają konsumentowi dokładniejszą kontrolę nad grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletowe
- [Formularze](./forms.md) — `<Field>` i formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
