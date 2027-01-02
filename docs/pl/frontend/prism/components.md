---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, przetestuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna również przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i komunikaty zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Nawigacja między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczenie elementów strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Zbudowanie przestrzeni roboczej do pracy z dokumentami | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md), aby tworzyć kompletne sekcje ekranów.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i komunikaty zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład zaczyna się w stanie poprawnym. Wybierz **Pokaż błąd walidacji**, aby przyjrzeć się
komponentowi `FormAlert`; komunikat należy wyłącznie do tego przykładu.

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
| `title` | `ReactNode` | — | Pogrubiony wiersz początkowy |
| `onClose` | `() => void` | — | Callback zamknięcia (renderuje przycisk zamknięcia tylko wtedy, gdy `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana automatycznie) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamknięcia (wymagane, aby `onClose` wyrenderowało przycisk) |

**`<FormAlert>`** to kanoniczny komponent dla błędów formularza wyświetlanych **w treści formularza** — powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń w tle. Domyślnie ma ustawione `severity="error"`; komunikat należy przekazać jako **children** (nie ma właściwości `error`). Gdy `autoScroll` jest włączone, respektuje ustawienie `prefers-reduced-motion: reduce` (używając `behavior: 'instant'` zamiast `'smooth'`). Przykład użycia z `react-hook-form`:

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

Utrzymuj edytor zamontowany, gdy pojawi się nowy build. Utwórz jeden monitor na
aplikację i wyrenderuj jego powiadomienie nad routerem. Mechanizm odczytu należy do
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

Powyższy mechanizm odczytu porównuje jedynie identyfikatory buildów. Na potrzeby prac serwisowych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy wstrzymanie (hold). Zdecyduj, jak
wyświetlać każdy stan, zanim włączysz odpowiedź blokującą.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to również początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujący komunikat | Opcjonalne `checkAt` w milisekundach czasu uniksowego (epoch) zleca kolejny odczyt. Osiągnięcie tego czasu samo nie może rozpocząć wstrzymania. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub wywołanie `updates.hold(data)` po uwierzytelnionej odmowie wynikającej z prac serwisowych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie wstrzymania. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inny build lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie stanowi dowodu aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz z cyklem życia swojego komponentu.
Domyślne interwały to 60 sekund w trybie normalnym oraz 5 sekund podczas blokady.
Limit czasu odczytu wynosi 5 sekund. Ukryte karty oraz karty w trybie offline wstrzymują odpytywanie i
sprawdzają stan ponownie po powrocie. Sam nieudany odczyt nie może zdjąć wstrzymania. Utrzymuj
formularz zamontowany za oknem modalnym. Naciśnięcie klawisza Escape ani kliknięcie tła nie zamyka
okna. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjalizować monitor we wczesnym module rozruchowym lub kodzie niezależnym od serwera
bez wciągania Reacta ani MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje ono dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` i
`UpdateNotice` w punkcie wejścia UI.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz
przestrzenie badawcze do pracy zespołowej. Otwarcie okna dialogowego nigdy nie oznacza elementów jako przeczytanych automatycznie;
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
hosta dla snackbarów — owiń swoją aplikację w `<SnackbarProvider>` (z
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

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`
oraz `sx` w `<SnackbarProvider>` (właściwość `maxSnackbars` jest zadeklarowana w typie propsów
dla kompatybilności, ale ignorowana w czasie wykonywania: jednocześnie renderowany jest co najwyżej jeden snackbar,
a każde wywołanie `show()` zastępuje bieżący).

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

`onConfirm` może być asynchroniczne — przekaż `loading`, aby wyświetlić spinner
podczas jego wykonywania. Wewnętrznie `<ConfirmDialog>` zabezpiecza zarówno `onConfirm`, jak i
`onClose` synchronicznym refem `acting`, dzięki czemu szybkie podwójne kliknięcia lub ponowne
wywołania zwrotne są ignorowane, zanim React zatwierdzi stan wyłączenia, tłumi powtórzenia przytrzymanego
klawisza `Enter` (`event.repeat`) w `DialogActions` oraz przenosi fokus na
`[role="dialog"]` w `useLayoutEffect`, ilekroć `open && loading` wyłącza
sfokusowany przycisk akcji — lub gdy `disabled` cofa możliwość potwierdzenia, gdy fokus ma przycisk **Potwierdź**
(pozostawiając fokus na przycisku **Anuluj**, jeśli to on go miał) — dzięki czemu fokus nigdy
nie spada na `document.body` (utrzymując obsługę `Escape` wewnątrz okna dialogowego nawet przy
natychmiastowym odrzuceniu lub zmianie uprawnień w trakcie przeglądu). Eksportowany jest również preset `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) do `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj eksportowany helper `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na niestandardowym komponencie MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby poniżej progu `sm` renderować dolny arkusz
(do `90dvh`, z obsługą safe-area i `env(keyboard-inset-height)`,
przewijaną treścią oraz zawijanymi akcjami), pozostawiając widok desktopowy, `fullScreen`
oraz `scroll="body"` bez zmian.

W przypadku długich przeglądów operacyjnych, gdzie tytuł i przyciski decyzji muszą pozostać
widoczne podczas przewijania materiału dowodowego, `@omnitron-dev/prism/components/confirm-dialog`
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

Standardowy tooltip MUI z integracją motywu Prism. Owijaj nim
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały ekran (viewport) — typowe użycie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu za pomocą `slots.progress` / `slotProps.progress`.
Eksportowane są również `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (wbudowany).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany element zastępczy (placeholder) wyświetlany podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych placeholderów użyj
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
wbudowanych nazwanych ilustracji). `icon` jest renderowane wewnątrz
okrągłego kolorowego kontenera; `illustration` jest renderowane tak, jak zostało przekazane.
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani błędów
w procedurach obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet, a trwałe edytory utrzymuj
poza nią. Jeśli nowa wartość `resetKeys` wywoła błąd, granica
wyświetli fallback jednorazowo. Kolejna zmiana kluczy resetuje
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

Warianty liniowe i kołowe; tryby określony (determinate) i nieokreślony (indeterminate).
(Nie ma jednego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub łańcuch
ISO), a nie przez określony czas trwania: przetrwa ponowne zamontowanie oraz przejście
karty do tła — oba te przypadki sprawiają problem zwykłemu licznikowi czasu trwania.
`totalMs` służy wyłącznie jako mianownik dla wypełnionego ułamka — pomiń
je, a pierścień zacznie w pełni wypełniony. Przełącza się na `warningColor` poniżej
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

`StatCard` przyjmuje `label` oraz `value` (oba wymagane), a ponadto
`change` (wartość procentową renderowaną ze wskazaniem kierunku), `icon`,
`color`, `subtitle` i `loading`. Komponent rozszerza
`Omit<CardProps, 'children'>`, więc `title` jest prawidłowym propsem —
odziedziczonym po `Card` — ale stanowi *nagłówek karty*, a nie samą
statystykę. Kafelek otrzymujący `title` i `total` wyrenderuje nagłówek z pustą
statystyką poniżej, dlatego błędna para propsów nie wygląda na uszkodzoną
na pierwszy rzut oka. W wąskich kontenerach `StatCard` używa zapytania
kontenerowego w osi liniowej (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`,
gdy podano `icon`): kolumna tekstowa zawija się poprawnie (`minWidth: 0`,
`overflowWrap: 'anywhere'`), szkielety ładowania są ograniczone przez `maxWidth: '100%'`,
a dekoracyjny wrapper ikony `icon` (`aria-hidden="true"`) ukrywa się automatycznie
poniżej `10rem`.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Miejsce na akcję w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie dopełnienia zawartości |

`Card` rozszerza komponent `Card` z MUI, więc propsy MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane dalej. Eksportowane są również `CardSection` oraz `StatCard`.
Karty są zazwyczaj układane w komponencie `<Grid>` — sam `<Card>` nie obsługuje układu.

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
| `name` | `string` | — | Używane do inicjałów + tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkowników można wizualnie rozpoznać
nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
W przypadku nakładki z licznikiem bardziej ergonomiczny jest komponent pomocniczy
`<CountBadge>` (z `count` / `max`); `<StatusDot>` renderuje samodzielną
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

Niskopoziomowa tabela. W większości tabel aplikacyjnych lepiej używać
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (reeksportowanego z `components/admin-filters`),
które dodają filtrowanie, sortowanie, stronicowanie oraz akcje wierszy.

`<Table>` jest sterowany konfiguracją — przekaż `columns` + `data` (nie jest to
kompozycja w stylu MUI z użyciem `<TableRow>` / `<TableCell>`):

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
Komponent obsługuje również propsy `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderujący po jednym opisanym
elemencie `<tbody>` dla każdej grupy na bieżącej stronie, z niemożliwymi do zaznaczenia
wierszami `data-group-header`, które są pomijane przez nawigację klawiszami strzałek
w `TableViewport` oraz wykluczane ze zliczania stronicowania przy zachowaniu oryginalnych
indeksów strony w wywołaniach zwrotnych wierszy), a także `loading` (zobacz `TableProps`).
Zarówno `Table`, jak i `AdminDataTable` używają ograniczonego, przyjmującego fokus klawiatury
komponentu `TableViewport` z możliwością lokalizacji `scrollLabel`.
Stronicowanie pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera
(ukrywając selektor liczby wierszy na stronę, gdy pominięto `onRowsPerPageChange`,
deduplikując aktywny rozmiar strony oraz resetując wędrujący fokus menu stronicowania przy
ponownym otwarciu);
`maxHeight` ogranicza wysokość obszaru wierszy. Przyklejone komórki nagłówka korzystają
z nieprzezroczystej powierzchni motywu. Wiersze z `onRowClick` akceptują niepowtarzające
się naciśnięcia klawiszy `Enter` i `Space`, gdy fokus znajduje się na samym wierszu
(ignorując przytrzymane klawisze z `event.repeat`); zdarzenia klawiatury z zagnieżdżonych
kontrolek interaktywnych (w tym `[role="combobox"]` i `[role="option"]`) zachowują swoje
pierwotne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zapewnić czytelność kolumn.
`AdminDataTable` przyjmuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Trzymaj stronicowanie poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane
wierszy, sortowanie czy drugą implementację stronicowania.

Do porównań liczbowych we wspólnym zakresie, gdzie zarówno użytkownicy czytników ekranu,
jak i osoby widzące potrzebują dokładnych wartości obok znaczników wizualnych, moduł
`@omnitron-dev/prism/components/table` (reeksportowany również z `@omnitron-dev/prism/components`
oraz z punktu głównego pakietu) eksportuje `ComparisonScale` (wraz z `ComparisonScaleProps`
i `ComparisonScaleRow`):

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

`ComparisonScale` renderuje natywny element `<table>` z nagłówkami wierszy, dekoracyjną
ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami `<bdi>`. Każdy wiersz
używa jednego z czterech odrębnych kształtów znaczników (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` jest renderowane na początku zakresu, `null` renderuje `missingLabel` (domyślnie `'—'`)
bez znacznika, a nieprawidłowe granice zakresu, zduplikowane identyfikatory, nieobsługiwane
kształty lub wartości spoza zakresu rzucają wyjątek `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (reeksportowany również z
`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` oraz
`@omnitron-dev/prism`) dostarcza tabelę administracyjną ze stronicowaniem po stronie serwera,
sortowaniem i zaznaczaniem wierszy, zbudowaną na bazie `TableViewport` z jawną separacją
stanów odczytu, dzięki czemu nieaktualne wiersze ani przedwczesne sumy nigdy nie wyciekają
między zmianami zapytań lub uprawnień.

| Stan | Propsy | Renderowane zachowanie |
| --- | --- | --- |
| Pierwszy odczyt lub zmiana zakresu | `loading={true}` (ma pierwszeństwo przed `refreshing`) | Ustawia `aria-busy="true"` na tabeli, renderuje etykietę `role="status"` (`loadingLabel`, domyślnie `'Loading data…'`) poza zajętą tabelą, wyświetla wiersze szkieletu z `aria-hidden` oraz ukrywa poprzednie wiersze, `loadError`, `renderExpanded`, `bulkActions` i `TablePagination` (tłumiąc przedwczesne sumy `0–0 of 0`). |
| Odświeżanie tej samej autoryzowanej strony | `refreshing={true}` z potwierdzonymi `data` (`loading={false}`) | Ustawia `aria-busy="true"`, ogłasza `refreshingLabel` (domyślnie `'Refreshing data…'`, zawijające się poprawnie na wąskich ekranach) poza tabelą, zachowuje bieżące wiersze i zakres jako widoczne w trybie tylko do odczytu, wyłącza sortowanie, zaznaczanie, nawigację klawiaturą w `TableViewport` oraz stronicowanie (natychmiast zamykając otwarte przez portal menu wyboru liczby wierszy na stronę poprzez `<TablePagination key={busy ? 'pending' : 'ready'}>`), ukrywa `bulkActions` i częściowe `loadError`, ustawia `inert` na `<tbody>`, renderuje rozwinięte wiersze szczegółów jako płaskie sąsiednie elementy `<TableRow key="detail:...">` (dzięki czemu rozwijanie, zwijanie lub sortowanie wierszy zachowuje sfokusowane kontrolki i niezapisane zmiany bez ponownego montowania głównego wiersza), parkuje fokus klawiatury z wiersza z kluczem, rozwiniętego wiersza szczegółów z kluczem (`rowKey` lub `row.id != null` / `data-keyed`, utrzymując interaktywne wiersze z `tabIndex={-1}`), wyłączonej kontrolki nagłówka (`<StyledTableHead>`) lub znikającej akcji zbiorczej na `TableViewport` (`[role="region"]`) — pozostawiając przywracanie fokusu oknom dialogowym otwartym przez portal z akcji zbiorczych — i przywraca fokus dokładnie do tego samego węzła DOM po czystym odświeżeniu (anulując przywracanie przy zmianach stronicowania/sortowania, interakcji użytkownika lub braku wiersza), a także blokuje zdarzenia wskaźnika, kliknięcia, zmiany, wysyłania formularza oraz aktywacji klawiaturą z **portali React** wewnątrz komórek lub rozwiniętych wierszy (pozostawiając aktywne klawisze `Tab` i `Escape` do przenoszenia fokusu i zamykania). |
| Odświeżanie bez użytecznych wierszy | `refreshing={true}` z `data={[]}` | Renderuje wyłącznie status `refreshingLabel` i szkielety `aria-hidden`; ukrywa `emptyMessage`, `loadError`, stronicowanie oraz `Previous page`. |
| Potwierdzone puste zapytanie | `data={[]}`, `total={0}`, `!loading && !refreshing`, brak `loadError` | Renderuje `<EmptyIcon />` oraz `emptyMessage` (`role="status"`), bez zakresu stronicowania i z nieinteraktywnymi zwykłymi nagłówkami sortowania. |
| Pusta kolejna strona | `data={[]}`, `total > 0`, `!loading && !refreshing`, brak `loadError` | Ogłasza `paginationLabels.emptyPage` (domyślnie `'No rows on this page'`) i renderuje możliwy do sfokusowania przycisk `Previous page` (`paginationLabels.previousPage`), gdy `page > 0`, bez mylącego zakresu. |
| Błąd odczytu | Niepusty `loadError`, `!loading && !refreshing` | Gdy `data={[]}`: wyświetla `loadErrorLabels.empty` (`'Could not load this data'`) + szczegóły błędu, tłumi `emptyMessage` i stronicowanie oraz utrzymuje aktywny przycisk `Previous page`, gdy `page > 0`. Gdy `data.length > 0`: renderuje baner ostrzegawczy (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) nad istniejącymi wierszami. |

`AdminDataTable` nie przechowuje wewnętrznej pamięci podręcznej poprzednich stron. Przekaż `viewportRef`
(`Ref<HTMLDivElement>`), aby odwoływać się do trwałego obszaru przewijania `TableViewport`
(z wyłączeniem stronicowania) w stanach ładowania, odświeżania, pustych wyników i błędów —
na przykład jako `fallbackFocusRef` nakładki, gdy otwierający wiersz znika z tabeli,
podczas gdy szuflada szczegółów jest otwarta. Wewnątrz przewijanego w poziomie
`TableViewport` kontrolki `:focus-visible` (`button`, `a[href]`, `[role="button"]`),
których ramka lub obrys fokusu jest przycięty przy którejkolwiek poziomej krawędzi,
przewijają się w poziomie do widoku (`behavior: 'instant'`, zarówno w LTR, jak i RTL)
bez przewijania strony ani ponownego przenoszenia fokusu (pomijane podczas programowego
przywracania fokusu po odświeżeniu). Pasek narzędzi akcji zbiorczych korzysta z zawijania
flex z `marginInlineEnd: 'auto'` przy liczniku zaznaczonych elementów oraz `scrollMarginBlock: '6px'`
na kontrolkach paska akcji zbiorczych i stronicowania, dzięki czemu akcje zbiorcze zawijają się
czysto w LTR i RTL przy szerokości `320px` oraz 200% powiększeniu tekstu bez przycinania obrysów
fokusu, a wyczyszczenie zaznaczenia, usunięcie wszystkich wierszy lub odświeżenie zwraca fokus
z usuniętego przycisku akcji zbiorczej do `TableViewport`, chyba że fokus przeniósł się w inne
miejsce. Kontrolka stronicowania ukrywa selektor rozmiaru strony, gdy pominięto `onPageSizeChange`,
deduplikuje aktywny `pageSize`, resetuje fokus menu przy ponownym otwarciu, zamyka otwarte menu
rozmiaru strony, jeśli przerwie je odczyt, parkuje fokus stronicowania zainicjowany klawiaturą
na `TableViewport` na czas `busy`/`loading`, oraz przywraca fokus do odpowiedniego przycisku
stronicowania po nadejściu żądanej strony (lub do przycisku **Previous page** pustej strony,
gdy kolejna strona staje się pusta). Włączaj `refreshing` **wyłącznie** wtedy, gdy
uwierzytelniony użytkownik, uprawnienia, przestrzeń robocza, filtry, sortowanie i strona
pozostają niezmienione. Gdy którekolwiek z nich ulegnie zmianie, wyczyść poprzednie `data`,
`total`, `selectedKeys`, otwarte menu wierszy i `loadError`, ustaw `loading={true}` oraz
odrzuć spóźnione odpowiedzi z zastąpionych żądań.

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

Wrapper na ApexCharts z wartościami domyślnymi uwzględniającymi motyw.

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
(kolory, linie siatki, podpowiedzi, fonty). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
motywu.

Samodzielny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem eksportowym komponentów aplikacji. Biblioteka wykresów ładuje się leniwie.
Liczbowe wartości wysokości rezerwują miejsce na wykres podczas ładowania; wrapper
może się kurczyć wewnątrz przestrzeni roboczych flex/grid. Podpowiedzi i legendy
dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS.
`prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych
jednostek oraz etykiet czasu lokalnego/UTC. `ChartSeries` akceptuje
`Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>`
oraz `Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów
`rangeBar` i `rangeArea`, podczas gdy najwyższego poziomu `number[]` pozostaje
numeryczne dla wykresów kołowych i pierścieniowych). Dla brakujących próbek używaj
`null` (`y: null`); nie podstawiaj zera ani nie łącz długich przerw. Zapewnij
dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną, gdy
liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami
obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Typ `column` nie istnieje — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **children** (nie jako właściwość tablicową `slides`):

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

Stan otwarcia i indeksu kontroluj za pomocą `useLightbox`, a następnie rozpakuj
`getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`).
Właściwość `controller` nie istnieje:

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
licznik oraz opcjonalne przyciski pobierania i udostępniania.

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

Dodaje: kontener proporcji obrazu przez `ratio` (brak przesunięć układu),
awaryjny obraz w razie błędu (adres URL `fallbackSrc` lub `ReactNode` jako `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowane nawet podczas
wyświetlania `fallback` lub gdy `src`/`srcSet` są puste), domyślne leniwe ładowanie
(wyłączane przez `disableLazy`) oraz opcjonalny `placeholder` ładowania.
(Nazwa właściwości to `ratio` — nie `aspectRatio`.) Aktualizacje źródła
(`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) zwiększają wewnętrzną
generację renderowania, która synchronicznie ponownie montuje bazowy element `<img>`
i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError` z zastąpionych żądań,
zapobiegając mignięciom nieaktualnych pikseli przy szybkich przejściach `A → B → A`.

Dla interaktywnych obszarów przesyłania lub zmiany awatara albo banera zaimportuj
`<ImageAction>` (obok `Image` i `ImageWithDefault`) z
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

`ImageAction` opakowuje `<Image>` w pojedynczy dostępny element `ButtonBase` z
wyśrodkowaną ikoną `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`,
`fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); ewentualną
akcję usuwania umieszczaj jako sąsiedni przycisk zamiast zagnieżdżać elementy
interaktywne wewnątrz niego.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad ścieżką okruszków |
| `activeLast` | `boolean` | `false` | Zachowuje klikalność ostatniego elementu |
| `backHref` | `string` | — | Wyświetla strzałkę wstecz przed nagłówkiem |
| `action` | `ReactNode` | — | Slot na akcję po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby zachować nawigację po
stronie klienta dla linków w ścieżce okruszków. Elementom nadrzędnym nadaj
rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca
strona jest ogłaszana przez `aria-current="page"`. Linki wstecz, ścieżki
okruszków oraz zwiniętego przepełnienia wymuszają rozmiar interaktywnego celu
co najmniej `24 × 24` px. Ta witryna zawiera poprawkę Prism zapewniającą
czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (typu `MenuItemDef[]`),
a stanem otwarcia i kotwiczenia zarządzaj za pomocą hooka `useMenu`. Nie ma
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
Eksportowany jest również wariant `<ContextMenu>` do menu kontekstowych pod prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z głęboką nawigacją. Jest sterowane
konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego
`<MegaMenuColumn>`). Użyj `MegaMenu` (automatycznego) albo jawnych wariantów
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

Kompaktowe karty dla centrów nawigacji. `<NavCard>` nawiguje przez `to` +
`linkComponent` (nie `href`); `icon` ma typ `ReactNode`. `<NavCardGrid>`
automatycznie zawija kafelki na podstawie `minTileWidth` (nie stałej liczby
`columns`):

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
wewnętrznie; możesz go też stosować samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda zawiera
opcjonalny `subheader` i tablicę `items` (stan aktywności jest wyliczany
automatycznie z routera):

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

Przekaż bezpośrednio elementy ikon Reacta albo przekaż tekstowe klucze ikon wraz
z mapą `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`
(bez `render.navIcon` tekstowe klucze renderują się jako zwykły tekst).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami.
Przekaż mu bieżące `pathname` (oraz opcjonalnie `search`) z routera; pasek
kończy działanie, gdy te wartości się zmienią:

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać pionowy
stepper boczny. `StepperActions` + `useStepper` obsługują połączenie akcji
dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz albo przekazać tablicę `tabs`
z elementami `{ value, label, content }`, albo skomponować komponenty podrzędne
`<TabPanel>` — `<Tabs>` buduje pasek zakładek z `value` / `label` każdego
panelu i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio nową
wartość.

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
komponentem. Nadpisania motywu `MuiTab` w Prism stosują wewnętrzny kontur
fokusu klawiatury (`outlineOffset: -4`) dla `:focus-visible` / `.Mui-focusVisible`,
dzięki czemu pierścienie fokusu nie są przycinane na obu krawędziach przewijalnych
pasków zakładek (`.MuiTabs-scroller`) bez zmiany obszarów trafienia.

Niekontrolowane zakładki wybierają aktywny (niezablokowany) element. Jeśli
wszystkie elementy są zablokowane, żaden panel nie jest aktywny. Kontrolowane
zakładki, których `value` brakuje lub jest zablokowane, również pozostawiają
wszystkie osadzone panele nieaktywne. W przypadku podglądu tylko do odczytu
lub widoku oczekującego na hydrację zachowaj wybór w kontrolowanym stanie `value`
i `onChange`, renderując początkową zawartość poza zablokowanym paskiem zakładek
(lub przez zewnętrzne `panelId`); odblokowanie zakładek uaktywni wówczas ten
wybór. Przekaż `panelId` w `TabItem`, aby powiązać zakładkę z zewnętrznym
panelem przy pominiętym `content`, oraz ustaw `compactBelow` (`Breakpoint | number`),
aby mierzyć elastyczny slot paska zakładek (z wyłączeniem `action`) przez
`ResizeObserver` i przełączać go na `NativeSelect` poniżej progu — płynnie
przenosząc fokus przy zmianie trybu, zachowując wybór bez wywoływania `onChange`
oraz przełączając role paneli na `role="region"` (zamykalne zakładki pozostają
zakładkami przy każdej szerokości).

Dla zakładak zamykanych indywidualnie ustaw `closable: true` dla każdego elementu
i podaj `onClose(value)`. Ikona zamykania jest częścią danej zakładki, a klawisz
**Delete** zgłasza żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie przycisku
zamykania nie wybiera nieaktywnej zakładki. `closeDisabled` wstrzymuje zamykanie,
pozostawiając możliwość wyboru; `closeLabel` dostarcza zlokalizowaną nazwę
dostępną. Te same opcje działają na komponentach podrzędnych `TabPanel`. Zamknięcie
jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie elementu, a także
za wybór w trybie kontrolowanym. Fokus przechodzi na następną dostępną zakładkę
po usunięciu albo na poprzednią przy zamknięciu ostatniej — wyłącznie wtedy, gdy
fokus pozostał na zamykanej zakładce lub na `document.body`. Przeniesienie fokusu
w inne miejsce (lub anulowanie odroczonego zamknięcia) anuluje oczekujące
przywrócenie fokusu zakładki, dzięki czemu późniejsze usunięcie nigdy nie przejmie
fokusu. Po usunięciu wszystkich zakładek wywołujący powinien przenieść fokus na
kontrolkę tworzenia lub inną logiczną następną akcję. Domyślne zakładki pozostają
niezamykalne.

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

Opakuj treść w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą
`<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()`
(`activeId`), aby sterować własną nawigacją. Nie ma gotowego uniwersalnego widżetu
nawigacyjnego `<ScrollSpy items={…}>`:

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

Śledzi za pomocą `activeId`, która sekcja znajduje się w widoku. Używane na
stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy — przekaż bieżące
`pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Komponent resetuje przewijanie przy nawigacji — nie jest to pływający przycisk
„wróć na górę”. Do tego służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym wskaźniku
suwak jest przezroczysty w stanie bezczynności i pojawia się po najechaniu na
kontener lub po przeniesieniu do niego fokusu klawiatury. Widoczność nie zmienia
rozmiaru obszaru przewijania. Obsługa dotykowa i tryb wymuszonych kolorów
zachowują widoczność natywnych kontrolek.

`autoHide` ma domyślnie wartość `true`; ustaw `autoHide={false}`, aby suwak był
zawsze widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu
przewijania. Wspólny reset CSS zapewnia zagnieżdżonym obszarom z przepełnieniem
takie samo zachowanie.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z react-hook-form — używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd., a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan z otaczającego komponentu `FormProvider` biblioteki react-hook-form na podstawie właściwości `name`:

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

Dostępni członkowie to między innymi `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` oraz inne.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o następujące:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy opakujesz formularz komponentem [`<SchemaProvider>`](./forms.md), komunikaty ze schematu Zod trafiają bezpośrednio do pól (z obsługą i18n); `rules` nadpisuje reguły na poziomie pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Mały znacznik statusu lub kategorii (nie formularzowy tag HTML `<label>`). Użyj `color` + `variant` dla pigułek statusu; `StatusLabel` i `BooleanLabel` to gotowe warianty:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to `soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety `soft` mierzą kontrast względem ich półprzezroczystego wypełnienia złożonego na powierzchni papieru motywu, a nie samego koloru papieru. Wybierają odcień zapewniający kontrast co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety `inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety MUI bez odpowiedniego odcienia lub kolory marki, które może rozwiązać dopiero przeglądarka, korzystają z zastępczego koloru tekstu semantycznego. Właściwość `sx` może nadpisać prezentację; przy zmianie koloru tła lub tekstu należy zweryfikować wynikowy kontrast. Obok koloru warto zachować opis tekstowy stanu oraz stosować czytelne rozmiary tekstu wewnątrz skalowanych wizualizacji.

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

Gdy `debounce > 0`, funkcja `onChange` wywołuje się po tylu milisekundach od momentu, gdy użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to ręcznego podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest wbudowany. `aria-label` nadaje polu dostępną nazwę niezależnie od placeholdera; `clearTooltip` nazywa przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook `useDateRangePicker` — przekaż zwracany przez hook obiekt za pomocą operatora spread (daty to wartości Day.js):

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

`variant` przyjmuje wartość `'input'` (domyślnie) lub `'calendar'`; przekaż `translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` oraz `retry` dla paczki `@mui/x-date-pickers` ładowanej na żądanie przy pierwszym otwarciu okna — klawisz Escape i przycisk Anuluj pozostają aktywne podczas ładowania, Zastosuj czeka do załadowania i zwalidowania pól, a błąd ładowania wyświetla baner `role="alert"` z przyciskiem ponowienia próby). Eksportowany jest również komponent `<DateRangeInput>` (dwupolowy formularz w linii, który otwiera okno dialogowe po naciśnięciu Enter lub Spacji i synchronizuje zewnętrzne aktualizacje `startDate`/`endDate` nawet w trakcie ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (TTL, limity czasu). Wartością jest czas trwania **w sekundach** (`null` = na stałe / bezterminowo):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` otrzymuje wartość `number | null` (w sekundach). Niestandardowe wartości wymagają liczby całkowitej z zakresu `1..9999` (`/^\d+$/`); puste, zerowe, ujemne, dziesiętne, zapisane w notacji naukowej lub wykraczające poza zakres wersje robocze pozostają nieprawidłowe i nie wywołują `onChange` — ani utrata fokusu, ani zmiana jednostki czasu nie przywraca poprzedniej poprawnej wartości. Nieprawidłowe wpisy renderują widoczny komunikat `role="alert"` powiązany przez `aria-describedby`, ustawiają natywną walidację ograniczeń przez `setCustomValidity` (blokując wysłanie formularza klawiszem `Enter`) oraz synchronicznie powiadamiają `onValidityChange?: (valid: boolean) => void`, dzięki czemu nadrzędne formularze i okna dialogowe mogą wyłączyć potwierdzenie, dopóki wartość wynosi `false`. Zwrócone aktualizacje od komponentu nadrzędnego utrzymują tryb niestandardowy w stanie edytowalnym nawet wtedy, gdy liczba sekund odpowiada jednemu z presetów, natomiast zewnętrzna zmiana `value` zastępuje wersję roboczą bez zaokrąglania niereprezentowalnych wartości (na przykład `1.5` godziny wyświetla `1.5` i zgłasza `onValidityChange(false)`, dopóki nie zostanie poprawione lub zastąpione przez preset).

Selektor jednostek korzysta z komponentu `Select` z Prism resetującego fokus (dzięki czemu anulowanie klawiszem `Escape` i ponowne otwarcie przywraca ruchomy fokus do aktywnej opcji) z responsywnym rozmiarem `min(...)` oraz właściwościami `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`, tak aby długie przetłumaczone etykiety jednostek i komunikaty walidacji `role="alert"` zawijały się estetycznie przy szerokości `320px` i powiększeniu tekstu do 200% bez poziomego przepełnienia. Grupa presetów posiada `aria-label={labels?.title ?? 'Duration'}`, a zawijanie flex oparte na jednostkach `rem` zapobiega przycinaniu kontrolek. Przekaż `labels` (`DurationPickerLabels`), aby zlokalizować podpisy presetów (`presets`), ciągi jednostek niestandardowych (`hours`, `days`, `weeks`, `months`), dostępne nazwy pól (`amount`, `unit`) oraz komunikat walidacji (`invalidAmount`, domyślnie `'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów według standardu ISO 3166 z flagami i wyszukiwaniem. Komponent jest **pozbawiony zasobów (asset-free)** — konsument dostarcza listę `options` (oraz opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość oraz zmiana mają postać kodu ISO 3166-1 alpha-2 pisanego małymi literami (przekaż `null`, aby wyczyścić, oraz opcjonalnie `worldwideValue` / `worldwideLabel` dla opcji globalnej). Wewnątrz selektora nazwa każdego kraju jest ogłaszana przez czytnik ekranu **raz** na podstawie wartości pola i widocznego tekstu opcji (kontenery flagi i ikony globu mają `aria-hidden="true"` z `alt=""`), etykiety opcji zawijają się czysto (`overflowWrap: 'anywhere'`) przy szerokości `320px` i powiększeniu tekstu do 200%, a podpisy kodów ISO wykorzystują kontrast `text.secondary`.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu. Właściwość `toolbar` przyjmuje **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację `{ items: [...] }` — a nie samą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne operacje zapisu lub podglądu należy opóźniać (debounce) po stronie hosta, a nie w nadrzędnej wersji roboczej. Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie mogą zostać aktywowane; `useToolbarState` ocenia `canUndo` i `canRedo` niezależnie, więc pusty stos cofania nigdy nie wyłącza ponawiania.

Aby uzyskać mniejsze paczki na trasach niewymagających podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby otrzymać te same presety paska narzędzi i zwykłe edytowalne bloki kodu (z zachowaniem atrybutu języka bloku kodu) bez dołączania gramatyk lowlight ani selektora języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z `@omnitron-dev/prism/components/tiptap-renderer` do wyświetlania tylko do odczytu bez wciągania zależności edytora.

Formatem przechowywania jest dokument JSON z TipTap — przenośny między trybem edycji i podglądu, indeksowalny pod kątem wyszukiwania pełnotekstowego oraz bezpieczniejszy niż surowy kod HTML. (Nazwa eksportu renderera to `TipTapRenderer` — zwróć uwagę na wielkie T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej zawartości.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`, `markdownComponents` oraz `routerLinkComponent` (przekaż `Link` zintegrowany z routerem, aby linki wewnętrzne działały po stronie klienta).

Gdy renderujesz Markdown i sanityzowany HTML bez gramatyk podświetlania składni, zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z `@omnitron-dev/prism/components/markdown-view` — uruchamia on potok `rehypeRaw` → `rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje `embeddedMedia="text"` oraz opcjonalne `math` (leniwie ładując KaTeX wraz z `@omnitron-dev/prism/components/research/styles.css` dla bloków `$...$`, `$$...$$`, `\(...\)`, `\[...\]` oraz bloków oznaczonych jako `math`/`latex`/`tex`, jednocześnie chroniąc wartości walutowe takie jak `\$5` i kopiując czysty kod TeX do schowka) z pominięciem `rehype-highlight` (`Markdown` w `content-renderer` opakowuje `MarkdownView` o podświetlanie składni i współdzieli tę samą właściwość `math`).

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

Każda akcja ma postać `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Dopasowanie rozmyte (fuzzy) działa po tytule i słowach kluczowych; nawigacja strzałkami + Enter; Esc zamyka paletę. Przekaż `open` / `onOpenChange`, aby używać trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje filtry typu `search`, `select`, `multi-select`, `date-range`, `boolean` oraz `number-range`. Stan jest scentralizowany: zadeklaruj `filters` (tablicę `FilterConfig[]`), utrzymuj pojedynczy obiekt `values` i aktualizuj go przez jedno wywołanie `onChange`:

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

Każdy filtr ma strukturę `{ key, type, label, options?, … }`. Moduł eksportuje również komponenty `AdminDataTable`, `StatusChip` oraz `AmountCell` dla widoków tabel administracyjnych (możesz też zaimportować sam `AdminDataTable` z `@omnitron-dev/prism/components/admin-filters/admin-data-table` i sam `StatusChip` z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby wykluczyć pełny pasek filtrów i zbiorczy eksport ikon z chunka danej trasy). Przekaż `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do `AdminDataTable`, aby zlokalizować pola wyboru wierszy oraz komunikaty o zaznaczeniu. (Nie istnieje eksport `<AdminFilters>` ani wbudowana funkcja zapisywania jako widok.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search` rozciąga się, wykorzystując wolne miejsce; kontrolki wyboru i zakresu kurczą się, zanim mogłyby wywołać przepełnienie. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi — oczekujące zmiany są powiązane z ich kluczem `searchKey`, więc przełączenie pól wyszukiwania, otrzymanie zewnętrznej aktualizacji `values` lub wywołanie resetu natychmiast anuluje nieaktualne oczekujące zmiany, zwrócone wysłania pozostawiają nowsze naciśnięcia klawiszy nietknięte, a wykonanie łączy najnowsze wartości filtrów innych niż wyszukiwanie bez restartowania licznika debounce przy niepowiązanych renderowaniach filtrów.

Zakresy dat przechowują `<key>From` oraz `<key>To`; zakresy liczbowe przechowują `<key>Min` oraz `<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym wywołaniu `onChange`, zachowując wartości pozostałych filtrów. Przekaż `dateRangeTranslations` oraz `dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola `date-range` i wyskakujące kalendarze; właściwość `placeholder` ustawiona na pojedynczym wpisie `date-range` nadpisuje wspólny placeholder zakresu dat. Przełączalne znaczniki `boolean` udostępniają atrybut `aria-pressed` i zawijają się czysto dzięki `multilineChipSx` (`minHeight: '2rem'`), natomiast filtry `number-range` renderują semantyczny element `<fieldset>`/`<legend>` z automatycznie dopasowującą się siatką pól `min`/`max` (`aria-label="<label> min"` / `"<label> max"`), które pozostają czytelne przy szerokości `320px` i powiększeniu tekstu do 200%. Częściowy zakres, w tym wartość liczbową zero, uznaje się za aktywny i można go zresetować. `onReset` pozwala hostowi przywrócić własne wartości domyślne.

## Układ i narzędzia {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pl" />

Panel boczny — z lewej, z prawej, od góry lub od dołu:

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
(nie ma predefiniowanego propsa `size`). Warianty przekazywane przez prop `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu w tło (backdrop)
- `persistent` — odsuwa treść
- `permanent` — zawsze widoczny

Tymczasowe szuflady automatycznie ustawiają `aria-labelledby` na widoczny nagłówek
`title`, chyba że podasz `PaperProps['aria-label']` lub
`PaperProps['aria-labelledby']`. Przekaż `closeLabel` (domyślnie `'Close drawer'`), aby
zlokalizować przycisk zamykania `44×44` w nagłówku; ustawienie `transitionDuration={0}` jest
stosowane automatycznie, gdy aktywna jest preferencja `prefers-reduced-motion: reduce`. Przekaż
`returnFocusRef` i `fallbackFocusRef` (pojedynczą referencję lub uporządkowaną tablicę
referencji, np. `[viewportRef, searchRef]`), aby delegować przywracanie fokusu przy zamykaniu
do `useOverlayFocusReturn`, które sprawdza widoczność względem `visualViewport`,
przycinających przodków przewijania i nakładających się elementów równorzędnych przed
wyborem pierwszego widocznego celu.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Wrapper treści układający elementy w pionowym stosie (spójny odstęp `gap` między
sekcjami, opcjonalny `fill`). **Nie** renderuje nagłówka z tytułem ani
okruszkami — skomponuj `<Breadcrumbs>` + nagłówek powyżej niego lub użyj
layoutu. Dla nawigacji okruszkowej użyj samodzielnego komponentu `<Breadcrumbs>`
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
Przekaż ID bieżącej strony jako `activeId`. W przypadku rozdziału, który jedynie grupuje tematy,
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

W statycznym layoucie Lumen komponent `DocSidebar` automatycznie rejestruje
inicjalizator dla bieżącej strony. Własny indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijalnego kontenera `nav` lub `aside`. Użyj
stabilnego tytułu oraz ID pierwszego elementu zarówno po stronie serwera, jak i klienta.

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

Lumen zbiera jeden inicjalizator na dokument. Szanuje fokus klawiatury,
cele fragmentów w obrębie paska bocznego oraz ręczne przewijanie przez czytelnika.
Hook serwerowy zwraca pusty obiekt bez renderera zbierającego lub gdy jest
wyłączony. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i używalny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
potomnego elementu `<Accordion.Item>`). Domyślnie otwarty może być tylko jeden panel; przekaż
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

Struktura elementu: `{ id, title, subtitle?, content, icon?, disabled? }`.
Eksportowany jest również pomocniczy wrapper `<SimpleAccordion>`; przypisuje on
deterministyczne `id` oparte na `useId()` oraz `aria-controls` na `AccordionSummary`,
zachowując jednocześnie nienaruszone zewnętrzne `id` do bezpośredniego linkowania (deep-link) między SSR a hydracją.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym gradientowym obramowaniem — oraz `MotionLazy`, provider, który
leniwie ładuje funkcje framer-motion (nie ma ogólnego wrappera
wejściowego `<Animate type="fade-up">`):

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

Osadza SVG i nadaje kolor za pomocą maski CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala zabarwiać ikony bez eksportowania oddzielnych kopii dla każdego koloru.

### Szuflada ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowana w aplikację szuflada ustawień (tryb motywu, układ, zestaw kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj ją za pomocą hooka `useSettingsDrawer` — nie ma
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

Stan jest obsługiwany przez magazyn ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) — utrwalany w localStorage. Przekaż `labels`
do `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować nagłówek
szuflady (powiązany z `aria-labelledby` elementu paper), kontrolki panelu oraz nazwy trybów motywu.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje strumień zmian (nie ma pojedynczego komponentu `<Changelog>`
— komponuj `<ChangelogTimeline>` z komponentów potomnych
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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i szufladach,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigacja klawiaturą** — pełne wsparcie dla menu, kart,
  stepperów, palety poleceń oraz lightboxa.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — pomocnik stylów `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków z samymi
  ikonami i wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności
MUI v9, który jest domyślnie zgodny ze standardem WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardowy prop `ref`. React 19 przekazuje `ref` bezpośrednio przez
propsy — nie ma **żadnego wrappera `forwardRef`**, przez który trzeba by się przebijać,
a miejsca wywołania po stronie konsumenta również nie wymagają `React.forwardRef`.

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
poprzez pole `ref?: Ref<HandleType>` w swoim interfejsie propsów
— identyczna ergonomia w miejscu wywołania, bez zbędnego kodu
`useImperativeHandle` po stronie konsumenta.

## Propsy slotów w MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla kompatybilności wstecznej, ale emitują ostrzeżenie o wycofaniu
w trybie deweloperskim MUI v9 — migruj do `slotProps={{ input: { … } }}`
itd., gdy modyfikujesz kolejne miejsca użycia.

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

Dla poniższych kontrolek używaj głównego modułu zbiorczego komponentów. W [indeksie pakietów](../../reference/api-index.mdx) wymieniono dedykowane punkty wejścia dla większych funkcji, takich jak mapa czy edytor badawczy.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Poniższe komponenty są eksportowane z `@omnitron-dev/prism/components` i nie miały dotąd
własnych sekcji. Zestawiono je z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów —
brakowało jedynie informacji, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Okienkowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, dzięki czemu **obsługuje zmienne wysokości**, a wiersz może się rozszerzyć bez psucia przewijania. Utrzymuj stabilne `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby zapisane pomiary wierszy przetrwały przewijanie i niezwiązane renderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog (stosuje `contain: 'content'` zamiast `'strict'`, aby widoki o automatycznej wysokości pozostały widoczne). `onEndReached` mierzy rzeczywisty dystans przewijania względem `loadMoreThreshold` i uruchamia się raz na przekroczenie progu (oraz ponownie, gdy dopisany koniec listy nadal mieści się w zakresie) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każdy bezpośredni element potomny w komórkę siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, do którego renderuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `@omnitron-dev/prism/components` oraz `content-renderer`) dodaje podświetlanie składni; `MarkdownView` jest eksportowany **wyłącznie** z `@omnitron-dev/prism/components/markdown-view` (nie z `@omnitron-dev/prism/components`) i renderuje oczyszczony kod Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` do leniwego ładowania KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Jedno emoji z zestawu bez ładowania zbioru danych selektora (samodzielna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu ładowania SVG Twemoji pozostaje odizolowany dla każdego znaku `native`) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | Flaga kraju używana przez `CountrySelect` / `Field.CountrySelect`. Przy samodzielnym użyciu ustaw zlokalizowany `alt` (jego pominięcie powoduje użycie `code` pisanego wielkimi literami, natomiast jawne `alt=""` zachowuje dekoracyjny charakter ikony nawet przy podanym `code`); jeśli brak `src` lub ładowanie się nie powiedzie, nazwana flaga zachowuje `role="img"` oraz `aria-label` na zastępczym elemencie `<span>` z ikoną SVG globusu mającą `aria-hidden="true" focusable="false"`, a zmiana `src` resetuje stan błędu |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który przełącza się na ikonę zastępczą, gdy źródło zawiedzie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert osadzony w przepływie treści zamiast na krawędzi strony. Zasady obsługi błędów formularzy opisano w dokumencie [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla warstwy interfejsu, która nie ma nad sobą `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego zaprojektowano hook `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, których można używać niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią publiczne API nawigacji i zostały opisane powyżej. Elementy, z których są złożone
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować strukturę nawigacji nieobjętą przez cztery
gotowe warianty. Sięgaj po nie tylko w takich przypadkach; gotowe warianty zawierają pełną
obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` oraz `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wprowadzania `Field.*` znajdują się w dokumencie [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę zachowującą kod źródłowy: Markdown → dokument typowany → React (oraz eksportuje samodzielny komponent `ResearchDiagram` obsługujący `embeddedMedia?: 'inline' | 'text'`, aby dopuszczać ścisłe diagramy przepływu zawierające wyłącznie tekst przed załadowaniem Mermaid, zachowując silniki inne niż Mermaid jako bloki źródłowe). Zaimportuj raz `@omnitron-dev/prism/components/research/styles.css`. Obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, zakładki, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w źródle.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonym `:::tab{label="..."}` wykorzystują składnię dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do hosta z jawną, wersjonowaną walidacją właściwości. Źródło nie może importować kodu JavaScript, rejestrować komponentów ani przyznawać dostępu. Rejestry należą do każdego dokumentu z osobna, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia również `nodeRenderers` i `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML oraz nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swój kod źródłowy; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufania oraz z limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest oczyszczany i wyświetlany jako izolowany obraz SVG, zachowując style układu bez wstrzykiwania do strony CSS kontrolowanego przez dokument. Aktywne elementy oraz linki są usuwane; granica obrazu w przeglądarce blokuje skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowywane do ich naturalnej szerokości i kurczą się do 75% na wąskich ekranach, zanim pojawi się przewijanie poziome; niestandardowe renderery mogą ponownie wykorzystać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używających jawnych kotwic nagłówków `{#id}`, linków do fragmentów z przestrzeniami nazw oraz wyróżnień w stylu Docusaurusa (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżonych wyróżnień z dodatkowymi dwukropkami, dosłownych niedopasowanych znaczników otwierających, nienaruszonych bloków kodu wewnątrz kodu/matematyki/surowego HTML oraz wyróżnień występujących bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym `<div>`). W przypadku renderowania niezaufanych lub prywatnych wiadomości `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują `embeddedMedia="text"`, aby wyświetlać opisy obrazów przy jednoczesnym zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać zasad dostępności, zasobów, sieci i uprawnień hosta. Ten renderer odpowiada za warstwę prezentacji, a nie za sprawdzanie dowodów czy domenową semantykę dowodową. Host jest właścicielem niezmiennej tożsamości rewizji, weryfikacji skrótów, autoryzacji i publikacji. Nieznane lub błędne bloki zachowują kod źródłowy, zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Zorientowany blokowo edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam kontrakt Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` ma celowo charakter początkowy, a nie kontrolowanego ciągu znaków aktualizowanego przy każdym naciśnięciu klawisza. Zastąp `key` w Reakcie podczas ładowania innej edycji lub jawnego uzgadniania konfliktu. `onChange` otrzymuje synchroniczny, niezmienny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na opóźnioną aktualizację. Zapisuj zwrócony Markdown, a nie wewnętrzny JSON ProseMirror. Host odpowiada za rewizje, autoryzację, żądania zapisu, konflikty oraz współpracę wielu użytkowników.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `initialSource` | Początkowy Markdown. Dla niezmienionych bloków zachowywany jest oryginalny kod źródłowy. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w referencji, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()`, `focus()` oraz `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blokuje zarówno kontrolki, jak i powierzchnię edytowalną. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Kontrolki edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines bloku (domyślnie `true`). Polecenia klawiaturowe pozostają dostępne po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy,
listy zadań, kod, równania śródliniowe oraz proste tabele GFM mają edytowalną strukturę.
Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują
kod źródłowy jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła.
Kontekstowy margines oferuje wstawianie oraz menu bloku przy wskazanym lub zaznaczonym
bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Skrót Ctrl/Command +
Alt + Up/Down przenosi bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą
transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne tożsamości i zachowują
kursor wewnątrz przenoszonego akapitu. Każda pojedyncza operacja na bloku stanowi
niezależny krok cofania, oddzielony od sąsiedniego wpisywania tekstu. Etykiety `blockMenu` oraz `dragBlock`
podlegają lokalizacji. Dla całego dokumentu montowany jest tylko jeden margines; treść naukowa
nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu oraz
źródła bloku są jawnymi operacjami. Przełączenie na `readOnly` zamyka otwarte
okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek w tabelach oraz
operacje przekraczające budżet są odrzucane,
a nie po cichu spłaszczane czy ucinane; jeśli filtr ProseMirror odrzuci transakcję edycji dokumentu,
źródła bloku lub linku, edytor zgłasza `source_rejected` i
pozostawia okno dialogowe otwarte z nienaruszonymi danymi wejściowymi użytkownika.

Nietknięte bloki zachowują oryginalne zakończenia linii oraz składnię. Edytowane obsługiwane
bloki są serializowane z eskejpowaniem Markdown. **Nie** stanowi to gwarancji dokładnego
zachowania bajtów po każdej edycji: transfer przez schowek HTML może kanonizować
zwykły Markdown. Atomy formuł, nieprzejrzysty kod naukowy oraz obsługiwane
formatowanie są zachowywane. Linki referencyjne, tabele z wyrównaniem oraz nieznane
konstrukcje pozostają blokami źródłowymi zamiast podlegać destrukcyjnemu przybliżaniu.
Sesyjne identyfikatory bloków nie są stabilnymi identyfikatorami publikacji ani cytowań; przechowuj niezmienną
tożsamość edycji oraz lokalizatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widocznego. React nie renderuje ponownie
dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest
buforowana według niezmiennego węzła ProseMirror. Serializacja i walidacja strukturalna
nadal mają koszt proporcjonalny do rozmiaru dokumentu, a widoki węzłów React generują narzut.
Mierz opóźnienie wprowadzania w przeglądarce oddzielnie od parsowania lub serializacji;
nie gwarantuje się stałego czasu edycji ani obsługi dowolnego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model danych
jest niezależny od współrzędnych węzłów React Flow. Relacja jest węzłem pierwszej klasy
z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść; nie jest spłaszczana do
niepowiązanych krawędzi między parami węzłów.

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

Komponent nie poświadcza samej relacji. Host określa, czy
reprezentuje ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się
uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja wejścia
odrzuca zduplikowane tożsamości i wiszące referencje. Identyfikatory encji oraz
relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `data` | Obiekt `KnowledgeGraphData` zawierający encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji + relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczone przez hosta dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie jest to semantyczna mutacja grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny pełnoekranowy obszar roboczy, którego okno dialogowe pobiera nazwę dostępną z widocznego tytułu grafu (`aria-labelledby`), zachowując przy tym zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` oraz `labels.collapse` lokalizują te kontrolki). Dostępne z klawiatury kontrolki indeksu
oraz widok listy zapewniają alternatywę dla nawigacji przestrzennej. Ograniczone
sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs użytkownika
jawnie raportuje pominięte relacje. Duży graf uruchamia się od indeksu, z którego
użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza
braku relacji. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji
nie stanowi kontroli dostępu, limitu przechowywania ani substytutu paginacji po stronie
serwera. Domyślna siatka jest deterministycznym układem początkowym, a nie porządkiem
przyczynowym. Użyj `entityNodeId` oraz `relationNodeId` podczas dostarczania współrzędnych.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde uporządkowane wystąpienie zachowuje
swój pełny tekst oraz tożsamość, w tym dla powtarzających się uczestników. Prism mierzy
wyrenderowane pole etykiety, zawija długie role i rozmieszcza pola z zachowaniem odstępu od innych etykiet oraz
węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia do punktu środkowego własnej ścieżki. To
rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje układu
globalnie minimalnego ani nie koduje priorytetu semantycznego poprzez położenie.

Komponent przelicza rozmieszczenie ponownie, gdy zmieniają się ścieżki, tekst, czcionki lub wymiary
węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię świata. Kontrolka dopasowania widoku uwzględnia
etykiety poza granicami węzłów; kolejne edycje zachowują obszar widoczny użytkownika.
Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widocznego nie może po cichu odrzucać
ról ani zmieniać ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną
projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz kompletną,
uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą klawiaturową. Użyj
`useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`,
aby zarządzać zagnieżdżoną nawigacją po sąsiedztwie (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) z zachowaniem fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe na ProseMirror; Lexical oferuje inny system stanu edytora i wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają odmienne kontrakty integracyjne. Żadne z tych rozwiązań nie jest automatycznie szybsze przy tym obciążeniu. Wybrana ścieżka utrzymuje kontrolowany przez aplikację hostującą wygląd MUI w Prism, zachowanie składni Markdown oraz renderowanie naukowe w ramach jednego kontraktu. [Wskazówki dotyczące wydajności](https://tiptap.dev/docs/guides/performance) Tiptap posłużyły przy projektowaniu subskrypcji transakcji oraz odizolowanego renderowania Reacta.

Do inspekcjonowalnych, interaktywnych diagramów relacji wykorzystywany jest React Flow. Jego [wskazówki dotyczące wydajności](https://reactflow.dev/learn/advanced-use/performance) stanowią podstawę dla stabilnych komponentów węzłów, memoizowanych projekcji i ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie aplikacji hostującej dla przeglądów zagregowanych po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem dla miliona węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki oraz rejestry rozszerzeń należące do aplikacji; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism jest niezależnie zaimplementowanym interfejsem opartym na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Notion od Tiptap. Blokowy styl interakcji nie jest formatem zapisu ani modelem dowodzenia. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline, polecenia semantyczne specyficzne dla domeny oraz weryfikacja dowodów wymagają jawnych protokołów po stronie aplikacji hostującej i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, przenoszenie za pomocą klawiatury, wąskie ciemne układy, dostępność oraz dokładne migawki zserializowanego źródła. Osobna próbka pisania na 2000 blokach rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie metryka INP ze środowiska produkcyjnego ani deklaracja bycia najszybszym edytorem.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwaniem (zbiór danych ~80 kB gz; importuj przez jego podścieżkę, aby pozostał ograniczony do danej trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Oczyszczony renderer Markdown + HTML bez gramatyk podświetlania składni (obsługuje `math` dla leniwie ładowanego KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy zachowujące proporcje oraz dostępne przyciski akcji dla awatarów i banerów (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Odizolowane pola formularza do przesyłania plików bez selektorów daty/czasu ani paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wielokrotnego użytku style dolnego arkusza dla urządzeń mobilnych poniżej `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalna funkcja pomocnicza stylu dla chipów, zawijająca długie etykiety bez spacji przy zachowaniu niezmniejszonych ikon i przycisków usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z listą dozwolonych tekstowych schematów blokowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Rozmieszczanie nienachodzących na siebie etykiet mapy według priorytetów wokół kontrolek MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny renderer TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównań liczbowych o wspólnym zakresie z wyraźnie rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania opartego na nieprzezroczystym kursorze (`first`, `previous`, `next`, `pending`, `labels`, `status`) z zachowaniem fokusu |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od serwera funkcje pomocnicze do dokładnego formatowania liczb dziesiętnych i kwot kryptowalut (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od serwera fabryka monitora aktualizacji bez Reacta i MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS, responsywnym `itemWidth` i strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Zależny od ustawień regionalnych chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot w wariancie `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Funkcja pomocnicza stanu akordeonu (kontrolowanego i niekontrolowanego) |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywny wyzwalacz granicy błędów oraz funkcje pomocnicze do parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów Markdown oraz funkcje pomocnicze konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty poprzez dedykowane punkty wejścia pakietu. Każdy punkt wejścia ma w opublikowanym pakiecie zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień i tabel danych bez ładowania map czy rozbudowanych edytorów tekstu.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Użyj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` dla aplikacji o stałym kierunku LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` dla kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania, a także niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, gdy chcesz uniknąć zależności klienckiego UI. Główny punkt eksportu (barrel) pozostaje kompatybilny, ale selektywne importy zapewniają odbiorcy ściślejszą kontrolę nad jego grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozyty zbudowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletu aplikacji
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków Reacta
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
