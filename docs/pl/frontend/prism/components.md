---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych komponentów i widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Source code**, aby przejrzeć kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna także przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnij błąd lub pokaż postęp | [Stan i komunikaty zwrotne](#status--feedback) |
| Zaproponuj przeładowanie bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Zaprezentuj rekordy | [Prezentacja danych](#data-display) |
| Przechodź między ekranami | [Nawigacja](#navigation) |
| Zbieraj dane wejściowe | [Formularze](#input--form) |
| Rozmieść elementy na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Zbuduj przestrzeń roboczą dokumentu | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować gotowe sekcje ekranów.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Stan i komunikaty zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład startuje w poprawnym stanie. Wybierz **Show validation error**, aby obejrzeć
`FormAlert`; wyświetlany komunikat należy wyłącznie do tego przykładu.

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
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisuje ikonę (lub `false`, aby ją ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamykania |

**`<FormAlert>`** to kanoniczny element do wyświetlania błędów formularza **w treści**
(inline) — powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń w tle.
Domyślnie ustawia `severity="error"`; treść komunikatu przekazuj jako
**children** (nie ma właściwości `error`). Łącz go z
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
aplikację i wyrenderuj jego powiadomienie ponad routerem. Funkcja odczytu należy do
twojej aplikacji. W tym przykładzie serwer udostępnia `{ "version": "…" }`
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

Powyższa funkcja odczytu porównuje jedynie identyfikatory kompilacji. W przypadku prac konserwacyjnych użyj zaufanego
endpointu statusu, który jawnie autoryzuje lub kończy blokadę. Zanim włączysz odpowiedź blokującą,
zdecyduj, jak wyświetlać każdy ze stanów.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Także początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujący komunikat | Opcjonalne `checkAt` w milisekundach epoki wymusza kolejny odczyt. Osiągnięcie tego czasu nie może uruchomić blokady. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac konserwacyjnych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie blokady. Zaproponuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z akcją dostarczoną przez ciebie | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie stanowi dowodu aktualizacji. |

`useUpdateMonitor` uruchamia obserwator wraz ze swoim komponentem i zwalnia go przy odmontowaniu.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w trakcie blokady.
Limit czasu odczytu wynosi 5 sekund. Ukryte karty i karty offline zatrzymują odpytywanie i
ponawiają sprawdzenie po powrocie. Samo niepowodzenie odczytu nie może zdjąć blokady. Utrzymuj
formularz zamontowany za oknem modalnym. Escape ani kliknięcie tła nie mogą go zamknąć.
Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjować monitor we wczesnym module rozruchowym lub w kodzie niezależnym od serwera
bez dołączania React ani MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje on dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` i
`UpdateNotice` w punkcie wejścia UI.
Zobacz, jak [Console obsługuje błąd trasy](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane w Console i środowiskach
współpracy badawczej. Otwarcie okna dialogowego nigdy nie oznacza elementów jako przeczytanych automatycznie;
host przekazuje autoryzowaną, stronicowaną listę `items: NotificationCenterItem[]`,
`unreadCount`, stan filtra `unreadOnly` oraz wywołania zwrotne `onOpenItem`, `onMarkRead` i
opcjonalnie `onMarkAllRead`.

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
hosta snackbara — przed wywołaniem `useSnackbar()` owiń aplikację komponentem
`<SnackbarProvider>` (z `@omnitron-dev/prism/components/snackbar` lub `@omnitron-dev/prism`):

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

`useSnackbar()` udostępnia też skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` w komponencie `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` jest komponentem kontrolowanym — przekaż `open` /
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

`onConfirm` może być asynchroniczny — przekaż `loading`, aby wyświetlić spinner
podczas jego wykonywania. Eksportowany jest również gotowy preset `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) w `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj eksportowany helper `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na własnym komponencie MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby poniżej progu `sm`
renderować arkusz dolny (do `90dvh`, z uwzględnieniem safe-area oraz
`env(keyboard-inset-height)`, z przewijaną treścią i przyciskami akcji z zawijaniem), pozostawiając
wersję desktopową, `fullScreen` oraz `scroll="body"` bez zmian.

W przypadku długich przeglądów operacyjnych, w których tytuł i przyciski decyzji muszą pozostać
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

Pomiń `onClose`, gdy nie można bezpiecznie odrzucić przeglądu; fokus wraca do
elementu wyzwalającego po zamknięciu dzięki `useOverlayFocusReturn`.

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

Standardowa podpowiedź MUI zintegrowana z motywem Prism. Owiń
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały ekran — typowe zastosowanie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu przez `slots.progress` / `slotProps.progress`.
Eksportowane są również `SplashScreen` (markowy ekran powitalny na pełny ekran)
oraz `Spinner` (wskaźnik wbudowany, inline).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany placeholder wyświetlany podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych placeholderów użyj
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
wbudowanych nazwanych ilustracji). `icon` renderuje się wewnątrz
okrągłego kolorowego kontenera; `illustration` renderuje się bez zmian.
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani
błędów w procedurach obsługi zdarzeń — te trafiają do globalnych handlerów błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami
stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół outletu, a trwałe edytory utrzymuj
poza nią. Jeśli nowa wartość `resetKeys` wywoła błąd, granica
pokaże fallback raz. Kolejna zmiana kluczy zresetuje
już widoczny fallback. Zapobiega to ponownym próbom renderowania błędnej trasy podczas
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

Warianty liniowe i kołowe; tryby z określonym i nieokreślonym
postępem. (Nie ma jednego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza do **terminu końcowego** (`Date` lub ciąg
ISO), a nie przez określony czas trwania: dzięki temu przetrwa ponowne zamontowanie oraz
przejście karty w tło, z czym zwykły minutnik sobie nie radzi.
`totalMs` jest jedynie mianownikiem dla wypełnionej części okręgu — pomiń
go, a pierścień zacznie jako w pełni zapełniony. Zmienia kolor na `warningColor` poniżej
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

`StatCard` przyjmuje `label` i `value` (oba wymagane) oraz
`change` (procent, wyświetlany z kierunkiem zmiany), `icon`,
`color`, `subtitle` i `loading`. Rozszerza
`Omit<CardProps, 'children'>`, więc `title` jest poprawną właściwością —
dziedziczoną z `Card` — ale stanowi *nagłówek karty*, a nie
samą statystykę. Kafelek, który otrzyma `title` i `total`, wyrenderuje nagłówek z
pustą statystyką poniżej, dlatego błędna para nie wygląda od razu
na zepsutą. W wąskich kontenerach `StatCard` używa zapytania kontenera
w linii (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
gdy podano `icon`): kolumna tekstowa poprawnie zawija treść (`minWidth: 0`,
`overflowWrap: 'anywhere'`), szkielety ładowania ograniczają się do `maxWidth: '100%'`, a
dekoracyjny kontener `icon` (`aria-hidden="true"`) automatycznie znika poniżej
`10rem`.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł w nagłówku karty |
| `subheader` | `ReactNode` | — | Podtytuł w nagłówku karty |
| `headerAction` | `ReactNode` | — | Slot akcji w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usuwa padding treści |

Card rozszerza `Card` z MUI, więc właściwości MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane dalej. Eksportowane są także `CardSection` i `StatCard`.
Karty zwykle układa się wewnątrz `<Grid>` — sam `<Card>`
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
| `src` | `string` | — | Adres URL obrazu; zastępowany inicjałami w razie braku |
| `name` | `string` | — | Używany do inicjałów oraz tekstu alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika stanu |
| `badge` | `ReactNode` | — | Odznaka narożna (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkownicy są wizualnie rozpoznawalni
nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje Badge z MUI (użyj `badgeContent` / `variant="dot"`).
Dla nakładki z licznikiem wygodniejszy jest helper `<CountBadge>` (z `count` /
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

`max` ogranicza wyświetlaną wartość za pomocą sufiksu `+` (`99+`);
`variant="dot"` pokazuje kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Niskopoziomowa tabela. W większości tabel aplikacyjnych lepiej wybrać
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (reeksportowany z `components/admin-filters`),
które dodają filtrowanie, sortowanie, paginację oraz akcje wierszy.

`<Table>` działa w oparciu o konfigurację — przekaż `columns` + `data` (nie jest to
kompozycja w stylu MUI z `<TableRow>` / `<TableCell>`):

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
Komponent obsługuje również właściwości `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderuje po jednym opisanym elemencie
`<tbody>` na grupę na bieżącej stronie z niepodlegającymi zaznaczeniu wierszami `data-group-header`,
które nawigacja strzałkami w `TableViewport` pomija i które są wykluczane ze
zliczania paginacji przy zachowaniu oryginalnych indeksów strony w wywołaniach zwrotnych wierszy)
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` korzystają z
ograniczonego, dostępnego z klawiatury `TableViewport` z lokalizowalną właściwością `scrollLabel`.
Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera;
`maxHeight` ogranicza wysokość obszaru wierszy. Przyklejone komórki nagłówka używają nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` akceptują klawisze Enter i Space, gdy fokus znajduje się na samym wierszu;
zdarzenia klawiatury z zagnieżdżonych elementów sterujących zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby zapewnić czytelne kolumny.
`AdminDataTable` akceptuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku ręcznie złożonej tabeli MUI wykorzystaj bezpośrednio ten sam obszar przewijania:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Trzymaj paginację poza `TableViewport`. Komponent ten zapewnia obszar przewijania, a nie dane
wierszy, sortowanie ani drugą implementację paginacji.

Dla porównań liczbowych na wspólnej skali, w których użytkownicy czytników ekranu oraz osoby
widzące potrzebują dokładnych wartości obok znaczników wizualnych, `@omnitron-dev/prism/components/table`
(reeksportowany również z `@omnitron-dev/prism/components` oraz z głównego punktu wejścia) eksportuje
`ComparisonScale` (wraz z `ComparisonScaleProps` i `ComparisonScaleRow`):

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

`ComparisonScale` renderuje natywną tabelę `<table>` z nagłówkami wierszy, dekoracyjną
ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami `<bdi>`. Każdy wiersz używa
jednego z czterech odrębnych kształtów znacznika (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` jest renderowane na początku zakresu, `null` renderuje `missingLabel` (domyślnie
`'—'`) bez znacznika, a nieprawidłowe granice zakresu, zduplikowane identyfikatory, nieobsługiwane kształty lub
wartości spoza zakresu zgłaszają `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (reeksportowany
również z `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` oraz `@omnitron-dev/prism`) udostępnia
tabelę administracyjną z paginacją po stronie serwera, sortowaniem i zaznaczaniem wierszy, zbudowaną na
`TableViewport` z jawnym rozdzieleniem stanów odczytu, aby nieaktualne wiersze i przedwczesne
sumy nigdy nie przenikały między zmianami zapytania lub uprawnień.

| Stan | Właściwości | Zachowanie podczas renderowania |
| --- | --- | --- |
| Pierwszy odczyt lub zmiana zakresu | `loading={true}` (ma pierwszeństwo przed `refreshing`) | Ustawia `aria-busy="true"` na tabeli, renderuje etykietę `role="status"` (`loadingLabel`, domyślnie `'Loading data…'`) poza zajętą tabelą, wyświetla wiersze szkieletu `aria-hidden` oraz ukrywa poprzednie wiersze, `loadError`, `renderExpanded`, `bulkActions` i `TablePagination` (tłumiąc przedwczesne sumy `0–0 of 0`). |
| Odświeżanie tej samej autoryzowanej strony | `refreshing={true}` z potwierdzonymi `data` (`loading={false}`) | Ustawia `aria-busy="true"`, ogłasza `refreshingLabel` (domyślnie `'Refreshing data…'`) poza tabelą, zachowuje widoczność bieżących wierszy i zakresu w trybie tylko do odczytu, wyłącza sortowanie, zaznaczanie, nawigację klawiaturą w `TableViewport` oraz paginację, ukrywa `bulkActions` i częściowy `loadError`, ustawia `inert` na `<tbody>` oraz blokuje zdarzenia wskaźnika, kliknięcia, zmiany, wysyłania formularza i aktywacji klawiaturą pochodzące z **portali Reacta** wewnątrz komórek lub rozwiniętych wierszy (pozostawiając aktywne klawisze `Tab` i `Escape` do przenoszenia fokusu i zamykania). |
| Odświeżanie bez użytecznych wierszy | `refreshing={true}` z `data={[]}` | Renderuje wyłącznie status `refreshingLabel` oraz szkielety `aria-hidden`; ukrywa `emptyMessage`, `loadError`, paginację i `Previous page`. |
| Potwierdzone puste zapytanie | `data={[]}`, `total={0}`, `!loading && !refreshing`, brak `loadError` | Renderuje `<EmptyIcon />` oraz `emptyMessage` (`role="status"`), bez zakresu paginacji i ze zwykłymi, nieinteraktywnymi nagłówkami sortowania. |
| Pusta późniejsza strona | `data={[]}`, `total > 0`, `!loading && !refreshing`, brak `loadError` | Ogłasza `paginationLabels.emptyPage` (domyślnie `'No rows on this page'`) i renderuje dostępny dla fokusu przycisk `Previous page` (`paginationLabels.previousPage`), gdy `page > 0`, bez mylącego zakresu. |
| Błąd odczytu | Niepusty `loadError`, `!loading && !refreshing` | Gdy `data={[]}`: wyświetla `loadErrorLabels.empty` (`'Could not load this data'`) oraz szczegóły błędu, pomija `emptyMessage` i paginację, a także pozostawia aktywny przycisk `Previous page`, gdy `page > 0`. Gdy `data.length > 0`: renderuje baner ostrzegawczy (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) nad istniejącymi wierszami. |

`AdminDataTable` nie przechowuje wewnętrznej pamięci podręcznej poprzednich stron. Włączaj
`refreshing` **wyłącznie**, gdy uwierzytelniony użytkownik, uprawnienia, przestrzeń robocza,
filtry, sortowanie i strona pozostają bez zmian. Zawsze, gdy którykolwiek z tych elementów ulegnie zmianie, wyczyść
poprzednie `data`, `total`, `selectedKeys`, otwarte menu wierszy oraz `loadError`, ustaw
`loading={true}` i odrzucaj spóźnione odpowiedzi z zastąpionych żądań.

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

Wrapper na ApexCharts z domyślnymi ustawieniami dostosowanymi do motywu.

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
(kolory, linie siatki, dymki podpowiedzi, czcionki). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
motywu.

Niezależny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem zbiorczym (barrel) komponentów aplikacji. Biblioteka wykresów ładuje się leniwie. Wysokości liczbowe rezerwują
miejsce na wykres podczas ładowania; wrapper może się kurczyć wewnątrz układów flex/grid.
Dymki podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych
CSS. `prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj prostych linii, jawnych jednostek oraz etykiet
czasu lokalnego/UTC. `ChartSeries` akceptuje `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` oraz
`Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów `rangeBar` i
`rangeArea`, podczas gdy `number[]` na najwyższym poziomie pozostaje typem liczbowym dla wykresów
kołowych i pierścieniowych). Dla brakujących próbek używaj `null` (`y: null`); nie podstawiaj zera ani nie łącz
długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną,
gdy dokładne wartości mają znaczenie. Elementy sterujące wyborem powinny być zwykłymi
przyciskami obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **elementy potomne (children)** (nie jako właściwość tablicową `slides`):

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

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie przekaż przez spread
`getLightboxProps()` do `<Lightbox>` (który przyjmuje tablicę
`slides`). Nie ma właściwości `controller`:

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

Nawigacja klawiaturą (strzałki, Esc), przyciski powiększania, miniatury,
licznik oraz opcjonalne przyciski pobierania i udostępniania.

### Wybór punktu na mapie {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pl" />

Wybierz punkt na lokalnej warstwie GeoJSON, przesuwaj mapę lub wyczyść wybór. Przykład działa z dołączonym workerem mapy oraz własnymi danymi.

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

Dodaje: kontener o stałych proporcjach przez `ratio` (brak przesunięcia układu),
element zastępczy przy błędzie (adres URL `fallbackSrc` lub `ReactNode` jako `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowany nawet podczas
wyświetlania `fallback` lub gdy `src`/`srcSet` są puste),
domyślne leniwe ładowanie (można wyłączyć przez `disableLazy`) oraz
opcjonalny `placeholder` ładowania. (Nazwa właściwości to `ratio` — nie
`aspectRatio`.) Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) zwiększają wewnętrzną generację renderowania, która synchronicznie ponownie montuje
element `<img>` i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError`
z zastąpionych żądań, unikając migotania starych pikseli podczas szybkich przejść `A → B → A`.

Dla interaktywnych powierzchni przesyłania lub zmiany awatara albo banera zaimportuj `<ImageAction>`
(obok `Image` i `ImageWithDefault`) z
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

`ImageAction` opakowuje `<Image>` w jeden dostępny element `ButtonBase` z wyśrodkowaną
ikoną `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); wszelkie akcje usuwania umieszczaj jako
równorzędny przycisk obok, zamiast zagnieżdżać elementy interaktywne w środku.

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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura dobiera rozmiar
tagów proporcjonalnie do `postCount`. `variant="list"` renderuje zamiast tego
listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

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
| `activeLast` | `boolean` | `false` | Zachowuje klikalność ostatniego okruszka |
| `backHref` | `string` | — | Wyświetla strzałkę wstecz przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki w okruszkach
pozostały po stronie klienta. Elementom nadrzędnym nadaj rzeczywiste adresy
docelowe, a bieżącą stronę pozostaw bez atrybutu `href`. Bieżąca strona jest
ogłaszana za pomocą `aria-current="page"`. Linki powrotu, okruszków oraz
zwiniętego przepełnienia wymuszają rozmiar interaktywnego celu wynoszący co
najmniej `24 × 24` px. Ta witryna zawiera poprawkę Prism, która zapewnia
czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (`MenuItemDef[]`)
i obsługuj stan otwarcia i zakotwiczenia za pomocą hooka `useMenu`.
Nie ma komponentów potomnych `<MenuItem>` / `<MenuDivider>`:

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

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest
sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu
potomnego `<MegaMenuColumn>`). Użyj `MegaMenu` (tryb automatyczny) lub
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

Kompaktowe karty dla centrów nawigacji. `<NavCard>` nawiguje za pomocą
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

Konstruktor nawigacji w panelu bocznym. `<DashboardLayout>` używa go
wewnętrznie; możesz też korzystać z niego samodzielnie:

Oparty na właściwości `data` — tablicy sekcji, z których każda zawiera
opcjonalny `subheader` i tablicę `items` (stan aktywności jest
wyznaczany automatycznie na podstawie routera):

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

Przekazuj elementy ikon React bezpośrednio albo przekaż tekstowe klucze ikon
razem z mapą `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`
(bez `render.navIcon` klucze tekstowe są renderowane jako dosłowny tekst).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania na górze strony — wyświetla się podczas przejść między
trasami. Przekaż mu bieżące `pathname` (oraz opcjonalnie `search`) z routera;
pasek kończy ładowanie, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega migotaniu podczas szybkich przejść.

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
stepper boczny. `StepperActions` + `useStepper` zapewniają obsługę
akcji dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Przekaż tablicę `tabs`
z elementami `{ value, label, content }` albo złóż komponenty potomne
`<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie `value` / `label`
każdego panelu i renderuje aktywny panel. `onChange` otrzymuje nową wartość
bezpośrednio.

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

Hook `useTabs` obsługuje stan aktywnej wartości, gdy potrzebujesz go
poza komponentem.

Zakładki niesterowane wybierają włączony element. Jeśli każdy element jest
wyłączony, żaden panel nie jest aktywny. Zakładki sterowane, których `value`
nie istnieje lub jest wyłączone, również pozostawiają wszystkie panele
wewnętrzne nieaktywne. W przypadku podglądu tylko do odczytu lub widoku
oczekującego na hydrację przechowuj wybór w zewnętrznym stanie `value` i
`onChange`, renderując początkową treść poza wyłączonym paskiem zakładek
(lub przez zewnętrzny `panelId`); włączenie zakładek aktywuje wówczas ten
wybór. Przekaż `panelId` w `TabItem`, aby powiązać zakładkę z panelem
zewnętrznym, gdy `content` zostanie pominięte, i ustaw `compactBelow`
(`Breakpoint | number`), aby mierzyć slot flex paska zakładek (z wyłączeniem
`action`) za pomocą `ResizeObserver` i przełączać widok na `NativeSelect`
poniżej progu — płynnie przenosząc fokus przy zmianie trybu, zachowując wybór
bez wywoływania `onChange` oraz przełączając role paneli na `role="region"`
(zamykalne zakładki pozostają zakładkami przy każdej szerokości).

Aby umożliwić indywidualne zamykanie zakładek, ustaw `closable: true` dla
każdego elementu i przekaż `onClose(value)`. Ikona zamykania jest częścią
danej zakładki, a klawisz **Delete** wysyła żądanie zamknięcia, gdy zakładka
ma fokus. Kliknięcie ikony zamykania nie wybiera nieaktywnej zakładki.
`closeDisabled` wstrzymuje możliwość zamykania, pozostawiając wybór
dostępnym; `closeLabel` udostępnia zlokalizowaną nazwę dla technologii
asystujących. Te same opcje działają na komponentach potomnych `TabPanel`.
Zamknięcie jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie,
a w trybie sterowanym także za wybór. Po usunięciu fokus przechodzi na kolejną
dostępną zakładkę albo na poprzednią w przypadku zamknięcia ostatniej. Gdy
wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na
kontrolkę tworzenia lub inną logiczną następną akcję. Domyślne zakładki
pozostają niezamykalne.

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
`<ScrollSpySection id="…">` i odczytuj aktualnie widoczną sekcję z hooka
`useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma
gotowego widżetu nawigacyjnego `<ScrollSpy items={…}>` typu „wszystko w jednym”:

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

Śledzi, która sekcja znajduje się w widoku, za pomocą `activeId`. Używany na
stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy —
przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Ten komponent resetuje pozycję przewijania podczas nawigacji — nie jest
pływającym przyciskiem „przewiń na górę”. Do tego służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. W przypadku precyzyjnego
urządzenia wskazującego suwak jest przezroczysty w stanie spoczynku i pojawia
się po najechaniu kursorem na kontener lub po przeniesieniu do niego fokusu
klawiatury. Widoczność suwaka nie zmienia rozmiaru obszaru przewijania. Obsługa
dotykowa oraz tryb wymuszonych kolorów pozostawiają natywne kontrolki widocznymi.

`autoHide` domyślnie przyjmuje wartość `true`; ustaw `autoHide={false}`, aby
suwak był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy
zachowaniu możliwości przewijania. Wspólna baza CSS zapewnia zagnieżdżonym
obszarom z przepełnieniem takie samo zachowanie.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje
dane z otaczającego `FormProvider` biblioteki react-hook-form na podstawie `name`:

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

Dostępne składowe obejmują `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza właściwości komponentu `TextField` z MUI o:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy opakujesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty
ze schematu Zod trafiają do pól (z obsługą i18n); `rules`
nadpisuje ustawienia dla pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Mała etykieta statusu lub kategorii (nie jest to formularzowy znacznik HTML `<label>`). Używaj
`color` + `variant` dla pigułek statusu; `StatusLabel` i
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to
`soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety typu soft
mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego z powierzchnią
paper motywu, zamiast względem samego koloru paper. Wybierają odcień zapewniający kontrast
co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej
Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
typu inverted używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety
MUI bez odpowiedniego odcienia lub kolory marki, które potrafi rozstrzygnąć wyłącznie
przeglądarka, przechodzą na kolor tekstu semantycznego. `sx` może nadpisać prezentację;
zmieniając kolor powierzchni lub tekstu, sprawdź wynikowy kontrast. Obok koloru zachowuj
tekstowy opis stanu i używaj czytelnych rozmiarów tekstu wewnątrz skalowanych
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

Gdy `debounce > 0`, `onChange` uruchamia się po tylu milisekundach od momentu, gdy
użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — dzięki temu nie musisz
podpinać `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest
wbudowany. `aria-label` nadaje polu nazwę niezależnie od placeholdera;
`clearTooltip` nazywa przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — rozpakuj na nie wartość zwracaną przez hook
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
`translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` i
`retry` dla ładowanego na żądanie pakietu `@mui/x-date-pickers`, który wczytuje się przy
pierwszym otwarciu okna — klawisz Escape i przycisk Anuluj pozostają aktywne podczas ładowania,
przycisk Zastosuj czeka, aż pola się wczytają i przejdą walidację, a błąd ładowania wyświetla
baner `role="alert"` z przyciskiem ponowienia próby). Eksportowany jest również komponent
`<DateRangeInput>` (dwupolowy formularz liniowy otwierający okno po naciśnięciu Enter lub Spacji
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

`onChange` otrzymuje `number | null` (sekundy). Przekaż `labels`,
aby zlokalizować etykiety jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Rozwijana lista krajów ISO 3166 z flagami i wyszukiwarką. Komponent
**nie zawiera wbudowanych zasobów** — konsument dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc` do rozwiązywania adresów flag); Prism nie dołącza
żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość oraz przekazywana zmiana to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego oparty na TipTap oraz renderer tylko do odczytu. Właściwość
`toolbar` przyjmuje **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`)
albo jawną konfigurację `{ items: [...] }` — nie samą tablicę:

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

Zmiany są dostarczane synchronicznie podczas transakcji edytora; kosztowne operacje zapisu lub podglądy należy opóźniać (debounce) po stronie hosta, a nie w źródłowym szkicu.
Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu
niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie można ich aktywować;
`useToolbarState` wylicza `canUndo` oraz `canRedo` niezależnie, więc pusty
stos cofania nigdy nie blokuje ponawiania.

Aby uzyskać mniejsze pakiety, gdy dana trasa nie wymaga podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby otrzymać te
  same presety paska narzędzi i zwykłe edytowalne bloki kodu (z zachowaniem atrybutu
  języka bloku kodu) bez dołączania gramatyk lowlight ani selektora
  języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z
  `@omnitron-dev/prism/components/tiptap-renderer`, aby wyświetlać treść tylko do odczytu
  bez pobierania zależności edytora.

Formatem przechowywania jest dokument JSON biblioteki TipTap — przenośny między
trybem edycji i podglądu, indeksowalny do wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML.
(Eksportowany renderer nazywa się `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer wybiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż
komponent `Link` świadomy routera, aby linki wewnętrzne były obsługiwane po stronie klienta).

Podczas renderowania Markdown i oczyszczonego HTML bez gramatyk podświetlania składni
zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z
`@omnitron-dev/prism/components/markdown-view` — uruchamia on `rehypeRaw` →
`rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje `embeddedMedia="text"`
oraz opcjonalne `math` (leniwe ładowanie KaTeX razem z
`@omnitron-dev/prism/components/research/styles.css` dla `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` oraz wydzielonych bloków `math`/`latex`/`tex`, jednocześnie chroniąc
wartości walutowe takie jak `\$5` i kopiując czysty TeX do schowka),
pomijając `rehype-highlight` (`Markdown` w `content-renderer` opakowuje
`MarkdownView` w podświetlanie składni i współdzieli tę samą właściwość `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + systemowy klawisz modyfikatora meta) — wystarczy przekazać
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
shortcut?, onSelect }`. Obsługuje wyszukiwanie rozmyte po tytule i słowach kluczowych; nawigację
strzałkami i zatwierdzanie klawiszem Enter; Esc zamyka okno. Przekaż `open` / `onOpenChange`, aby
samodzielnie sterować stanem otwarcia.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean` oraz `number-range`. Stan jest scentralizowany:
zadeklaruj `filters` (tablicę `FilterConfig[]`), przechowuj jeden obiekt `values` i aktualizuj go przez
pojedyncze `onChange`:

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
eksportuje również `AdminDataTable`, `StatusChip` oraz `AmountCell` dla
tabel administracyjnych (możesz też zaimportować sam `AdminDataTable` z
`@omnitron-dev/prism/components/admin-filters/admin-data-table` i sam `StatusChip`
z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby nie dołączać
całego paska filtrów i zbiorczego eksportu ikon do paczki danej trasy). Przekaż
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do
`AdminDataTable`, aby zlokalizować pola wyboru wierszy i komunikaty o zaznaczeniu.
(Nie ma eksportu `<AdminFilters>` ani wbudowanej funkcji zapisywania widoków.)
Elementy sterujące zawijają się w ramach dostępnej szerokości. Filtr `search`
rozciąga się, wykorzystując wolną przestrzeń; pola wyboru i zakresów kurczą się, zanim
przekroczą dostępną szerokość. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi.

Zakresy dat zapisują `<key>From` i `<key>To`; zakresy liczbowe zapisują `<key>Min` i
`<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Przekaż `dateRangeTranslations` i
`dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola
`date-range` i wyskakujące kalendarze; właściwość `placeholder` dla konkretnego filtra `date-range`
nadpisuje wspólny placeholder zakresu dat. Zakres częściowy, w tym
zero liczbowe, liczy się jako aktywny i można go zresetować. `onReset` pozwala hostowi przywrócić
własne wartości domyślne.

## Układ i narzędzia {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pl" />

Panel boczny — z lewej, z prawej, u góry lub na dole:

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

Użyj `width` dla zakotwiczenia po lewej/prawej stronie oraz `height` dla góry/dołu
(nie ma gotowej właściwości `size`). Warianty ustawisz przez właściwość `variant`:
- `temporary` (domyślny) — nakładka, zamyka się po kliknięciu w tło
- `persistent` — odsuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener układający treść w pionowy stos (spójny `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani nawigacji
okruszkowej — złóż `<Breadcrumbs>` z nagłówkiem nad nim albo użyj układu.
Do nawigacji okruszkowej użyj samodzielnego komponentu `<Breadcrumbs>`
(opisanego powyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` do listy stron oraz `DocSectionNav` do nagłówków w obrębie
bieżącej strony. Nadaj każdej stronie stabilne ID oraz `href`, aby można ją było
otworzyć w innej karcie. Przekaż ID bieżącej strony jako `activeId`. Dla rozdziału,
który służy wyłącznie do grupowania tematów, przekaż `children` i pomiń `href`.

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
inicjalizator dla bieżącej strony. Własny spis treści może działać tak samo.
Umieść jego element główny **wewnątrz** przewijanego elementu `nav` lub `aside`.
Zachowaj stabilny tytuł oraz ID pierwszego elementu zarówno po stronie serwera,
jak i klienta.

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
cele fragmentów URL w panelu bocznym oraz ręczne przewijanie przez czytelnika.
Hook serwerowy zwraca pusty obiekt, gdy brakuje renderera zbierającego
inicjalizatory lub gdy funkcja jest wyłączona. Przy wyłączonych skryptach
bieżący link pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu potomnego `<Accordion.Item>`). Domyślnie otwarty jest tylko jeden
panel; przekaż `multiple`, aby pozwolić na otwarcie kilku naraz:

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
Eksportowany jest również wygodny wrapper `<SimpleAccordion>`; przypisuje on
deterministyczne `id` i `aria-controls` oparte na `useId()` do `AccordionSummary`,
zachowując przy tym ewentualne zewnętrzne `id` do linków bezpośrednich pomiędzy
SSR a hydracją.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — `Box` z animowanym
obramowaniem gradientowym — oraz `MotionLazy`, provider do leniwego ładowania
funkcji biblioteki framer-motion (nie ma ogólnego wrappera animacji wejścia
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

Osadza SVG i nadaje mu kolor za pomocą maski CSS (domyślnie używa
`currentColor` — możesz przekazać dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Panel ustawień w aplikacji (tryb motywu, układ, zestaw kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj go przez hook `useSettingsDrawer` — nie ma pojedynczego
komponentu `<Settings>` przyjmującego `open`/`onClose`:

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
z `@omnitron-dev/prism/state`) i utrwalany w localStorage. Przekaż `labels`
do `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować
nagłówek panelu (powiązany z `aria-labelledby` elementu paper), kontrolki
panelu oraz nazwy trybów motywu.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje listę zmian (nie ma pojedynczego komponentu `<Changelog>` —
złóż `<ChangelogTimeline>` z elementów potomnych `<ChangelogEntry>`):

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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i panelach bocznych,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa menu, zakładek,
  stepperów, palety poleceń oraz widoku lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — funkcja pomocnicza stylów `srOnly`, `SkipLink`
  oraz `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków
  z samą ikoną i wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności MUI v9,
który domyślnie spełnia wymagania WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM przez
standardową właściwość `ref`. React 19 przekazuje `ref` bezpośrednio przez
właściwości (`props`) — nie ma **żadnego wrappera `forwardRef`**, przez który
trzeba by przechodzić, a kod konsumenta również nie potrzebuje `React.forwardRef`.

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

Komponenty udostępniające uchwyt imperatywny dołączają jego typ
przez pole `ref?: Ref<HandleType>` w swoim interfejsie właściwości —
identyczna wygoda wywołania, bez dodatkowego kodu `useImperativeHandle`
po stronie konsumenta.

## Właściwości slotów MUI v9 {#mui-v9-slot-props}

Dla komponentów ze slotami (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zgodności wstecznej, ale w trybie deweloperskim MUI v9
emitują ostrzeżenie o wycofaniu — przy modyfikowaniu kolejnych miejsc użycia
przenieś je na `slotProps={{ input: { … } }}` itd.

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

Dla poniższych kontrolek użyj głównego punktu eksportu komponentów. W [indeksie pakietów](../../reference/api-index.mdx) znajdziesz dedykowane punkty wejścia dla większych funkcji, takich jak mapa i edytor analiz.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Również eksportowane {#also-exported}

Poniższe komponenty są eksportowane z `@omnitron-dev/prism/components`, ale nie miały
tutaj własnej sekcji. Wymieniamy je z rzeczywistymi sygnaturami zamiast wymyślonych
przykładów — brakowało przede wszystkim informacji o ich istnieniu.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze podczas montowania, dzięki czemu **zmienne wysokości działają**, a wiersz może się rozszerzać bez zaburzania przewijania. Utrzymuj stabilne `getKey` i przekazuj nową tablicę `items` po zmianie kolejności, aby zapisane pomiary wierszy przetrwały przewijanie oraz niepowiązane ponowne renderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog (stosuje `contain: 'content'` zamiast `'strict'`, aby widoki o automatycznej wysokości pozostały widoczne). `onEndReached` mierzy rzeczywistą odległość przewijania względem `loadMoreThreshold` i uruchamia się raz przy każdym osiągnięciu progu (oraz ponownie, gdy dopisana końcówka pozostaje w zakresie) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Umieszcza każde bezpośrednie dziecko w komórce siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, do którego renderuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja po dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `content-renderer`) dodaje podświetlanie składni; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) renderuje oczyszczony Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` do leniwego ładowania KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z wybranego zestawu bez ładowania zestawu danych selektora (samodzielna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu ładowania SVG Twemoji pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana również przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który wraca do ikony zastępczej, gdy źródło zawiedzie |

### Komunikaty zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert wewnątrz przepływu treści zamiast na krawędzi strony. Zasady obsługi błędów formularzy znajdziesz w dokumencie [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którą nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego zaprojektowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` i `NavSectionMini`
stanowią API nawigacji i są opisane powyżej. Części, z których są złożone —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji nieobjęty przez
cztery gotowe warianty. Sięgaj po nie wyłącznie w takiej sytuacji; gotowe
warianty zapewniają obsługę dostępności.

### W innych dokumentach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają osobną stronę:
[Mapy](./maps.md). Pola wejściowe `Field.*` znajdziesz w dokumencie [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje potok zachowujący źródło: Markdown → typowany dokument → React (oraz eksportuje samodzielny komponent `ResearchDiagram` obsługujący `embeddedMedia?: 'inline' | 'text'`, który przed załadowaniem Mermaid dopuszcza wyłącznie ścisłe schematy blokowe oparte na tekście, a silniki inne niż Mermaid pozostawia jako bloki źródłowe). Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Moduł obsługuje GFM, stabilne kotwice nagłówków Unicode, bloki uwag, zakładki, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków i diagnostykę; atrybuty węzłów zachowują pozycje w źródle.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. Dyrektywy `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` wykorzystują składnię dyrektyw. Własne widżety to zwykłe komponenty React należące do aplikacji hostującej z jawną, wersjonowaną walidacją właściwości. Źródło nie może importować JavaScriptu, rejestrować komponentów ani nadawać uprawnień dostępu. Rejestry są przypisane do każdego dokumentu osobno, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia również `nodeRenderers` i `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML i nieobsługiwane konstrukcje pozostają nieaktywne i generują diagnostykę źródłową. Nieobsługiwane silniki diagramów zachowują swoje źródło; składnia Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym oraz z limitami ekspansji i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wygenerowane SVG podlega sanityzacji i jest wyświetlane jako odizolowany obraz SVG, co zachowuje style układu bez wstrzykiwania na stronę arkuszy CSS pochodzących z dokumentu. Aktywne elementy i linki są usuwane, a granica obrazu przeglądarki wyłącza skrypty oraz zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do swojej naturalnej szerokości i na wąskich ekranach zmniejszają się do 75% przed włączeniem przewijania poziomego; własne renderery mogą ponownie wykorzystać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"`, gdy renderujesz treść używającą jawnych kotwic nagłówków `{#id}`, linków do fragmentów z przestrzenią nazw oraz bloków wyróżnionych w stylu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżonych bloków z dodatkowymi dwukropkami, dosłownych niesparowanych znaczników otwierających, nienaruszonych bloków ogrodzonych wewnątrz kodu/wzorów/surowego HTML oraz bloków bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym `<div>`). W przypadku renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują `embeddedMedia="text"`, wyświetlając opisy obrazów przy zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać zasad dostępności, zasobów, sieci i uprawnień aplikacji hostującej. Ten renderer odpowiada wyłącznie za prezentację, a nie za sprawdzanie dowodów ani dziedzinową semantykę dowodową. Aplikacja hostująca odpowiada za niezmienną tożsamość rewizji, weryfikację skrótu, autoryzację i publikację. Nieznane lub błędne bloki zachowują źródło zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Blokowy edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam kontrakt Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` jest celowo wyłącznie wartością początkową, a nie ciągiem znaków sterowanym przy każdym naciśnięciu klawisza. Podmień atrybut `key` w React podczas ładowania innego wydania lub jawnego uzgadniania konfliktu. `onChange` otrzymuje synchroniczny, niezmienny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na opóźnioną aktualizację (debounce). Utrwalaj zwrócony Markdown, a nie wewnętrzny format JSON z ProseMirror. Aplikacja hostująca odpowiada za rewizje, autoryzację, żądania zapisu, obsługę konfliktów i współpracę.

| Właściwość | Przeznaczenie |
| ---------- | ------------- |
| `initialSource` | Początkowy kod Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w referencji (ref), aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i powierzchnię edycyjną. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera dokumentów badawczych. |
| `labels`, `previewLabels` | Etykiety elementów sterujących edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez aplikację hostującą. |
| `blockControls` | Wyświetla jeden kontekstowy margines blokowy (domyślnie `true`). Polecenia klawiaturowe pozostają dostępne również po jego ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródtekstowe oraz zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy margines oferuje wstawianie oraz menu bloku przy wskazanym kursorem lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Skrót Ctrl/Command + Alt + strzałka w górę/w dół przenosi bieżący blok bez użycia urządzenia wskazującego. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory i zachowują kursor wewnątrz przenoszonego akapitu. Każda odrębna operacja na bloku stanowi niezależny krok cofania, oddzielony od sąsiedniego wpisywania tekstu. Etykiety `blockMenu` oraz `dragBlock` można lokalizować. Dla całego dokumentu montowany jest tylko jeden margines; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycja całego dokumentu oraz źródła pojedynczego bloku to jawne operacje. Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcyjne. Nieobsługiwane scalanie komórek w tabelach oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy obcinane; jeśli filtr ProseMirror odrzuci transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza `source_rejected` i pozostawia okno dialogowe otwarte z nienaruszonymi danymi wprowadzonymi przez użytkownika.

Nienaruszone bloki zachowują oryginalne zakończenia linii oraz składnię. Edytowane obsługiwane bloki są serializowane z użyciem znaków ucieczki Markdown. **Nie** oznacza to gwarancji zachowania identycznej reprezentacji bajtowej po każdej edycji: transfer przez schowek HTML może kanonizować zwykły Markdown. Atomy wzorów, nieprzezroczyste źródło naukowe i obsługiwane formatowanie zostają zachowane. Linki referencyjne, tabele z wyrównaniem kolumn oraz nieznane konstrukcje pozostają blokami źródłowymi zamiast być destrukcyjnie przybliżane. Identyfikatory bloków z sesji nie są stabilnymi identyfikatorami publikacji ani cytowań; niezmienną tożsamość wydania oraz lokalizatory źródłowe przechowuj w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widocznego (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror. Serializacja i walidacja strukturalna nadal mają koszt proporcjonalny do rozmiaru dokumentu, podobnie jak widoki węzłów React. Mierz opóźnienie wprowadzania danych w przeglądarce niezależnie od parsowania i serializacji; komponent nie gwarantuje edycji w stałym czasie ani obsługi dowolnie dużych dokumentów.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow do prezentacji typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest pełnoprawnym węzłem z uporządkowanymi, nazwanymi wystąpieniami wejściowymi i wyjściowymi; nie jest spłaszczana do niepowiązanych krawędzi między parami węzłów.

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

Komponent nie poświadcza relacji. Aplikacja hostująca określa, czy reprezentuje ona cytowanie, hipotezę, wyprowadzenie lub inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane identyfikatory i wiszące odwołania. Identyfikatory encji oraz relacji mają niezależne przestrzenie nazw.

| Właściwość | Przeznaczenie |
| ---------- | ------------- |
| `data` | Obiekt `KnowledgeGraphData` zawierający encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane elementy sterujące, instrukcje i komunikaty diagnostyczne. |
| `onSelect` | Zaznaczenie encji lub relacji, w tym jego wyczyszczenie. |
| `layout` | Współrzędne dostarczone przez hosta dla projekcji `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie jest to semantyczna mutacja grafu. |
| `renderDetails` | Inspektor dostarczony przez hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem wierszy, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny obszar roboczy na pełnym ekranie, którego okno dialogowe pobiera swoją dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (właściwości `labels.title`, `labels.expand` oraz `labels.collapse` służą do lokalizacji tych elementów sterujących). Elementy sterujące indeksu dostępne z klawiatury oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie zgłasza pominięte relacje. Duży graf otwiera się na indeksie, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku relacji. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie jest mechanizmem kontroli dostępu, limitem pamięci ani zamiennikiem stronicowania po stronie serwera. Domyślna siatka to deterministyczny układ początkowy, a nie porządek przyczynowy. Podając współrzędne, używaj `entityNodeId` oraz `relationNodeId`.

Etykiety ról współdzielą jedną warstwę rozmieszczania opartą na pomiarach. Każde uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym dla powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i rozmieszcza pola tak, aby nie nachodziły na inne etykiety ani węzły. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do środka własnej ścieżki. Rozmieszczenie jest deterministyczne względem zmierzonej geometrii; nie zapewnia globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie po zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię świata. Przycisk dopasowania widoku uwzględnia etykiety wystające poza obrys węzłów; kolejne edycje zachowują bieżący obszar widoczny użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu odrzucanie elementów spoza obszaru widocznego nie może po cichu pominąć ról ani zmienić ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury. Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph` do obsługi zagnieżdżonej nawigacji po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) z zachowaniem fokusu.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, dzięki czemu unika
wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia
gotowy interfejs blokowy oparty na ProseMirror; Lexical oferuje inny model stanu
edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają
odmienne kontrakty integracji. Żadne z tych rozwiązań nie jest automatycznie
szybsze przy tym obciążeniu. Wybrane podejście łączy w ramach jednego kontraktu
należący do aplikacji hosta wygląd MUI w Prism, zachowywanie składni Markdown
oraz renderowanie treści naukowych. Na sposób obsługi subskrypcji transakcji
i izolowanego renderowania w React wpłynęły
[wskazówki dotyczące wydajności](https://tiptap.dev/docs/guides/performance)
z dokumentacji Tiptap.

Do interaktywnych diagramów relacji z możliwością inspekcji wykorzystywany jest
React Flow. Jego
[wskazówki dotyczące wydajności](https://reactflow.dev/learn/advanced-use/performance)
ukształtowały użycie stabilnych komponentów węzłów, memoizowanych projekcji oraz
ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma,
pozostają możliwymi wyborami na poziomie aplikacji hosta do widoków zbiorczych po
zmierzeniu rzeczywistej skali danych. Obecny komponent nie jest nieograniczonym
płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty
obsługują etykiety, dane, polityki oraz rejestry rozszerzeń należące do
aplikacji; żaden z nich nie wymaga określonego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na otwartym
rdzeniu Tiptap/ProseMirror. Nie zawiera on płatnego szablonu Notion dla Tiptap.
Blokowy styl interakcji nie jest formatem zapisu ani modelem dowodów. Współpraca
w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline, domenowe
polecenia semantyczne oraz sprawdzanie dowodów wymagają jawnych protokołów po
stronie aplikacji hosta i nie wynikają z samych mechanizmów sterowania blokami.
Przeglądarkowy zestaw testów akceptacyjnych obejmuje rzeczywiste przeciąganie,
przenoszenie z użyciem klawiatury, wąskie ciemne układy, dostępność oraz dokładne
migawki zserializowanego źródła. Osobna próbka pisania obejmująca 2000 bloków
rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne
pomiary diagnostyczne, a nie pomiary INP w warunkach rzeczywistych ani
deklaracja najszybszego edytora.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwarką (zestaw danych ~80 kB gz; importuj przez tę podścieżkę, aby ograniczyć go do wybranej trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer sanityzowanego Markdown + HTML bez gramatyk podświetlania składni (obsługuje `math` dla leniwego ładowania KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy z zachowaniem proporcji oraz dostępne przyciski akcji dla awatarów i banerów (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Odizolowane pola formularza do przesyłania plików bez selektorów daty/godziny i paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style mobilnego panelu dolnego (bottom sheet) do ponownego użycia poniżej progu `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalna funkcja stylu chipa umożliwiająca zawijanie długich etykiet bez spacji przy zachowaniu niepomniejszonych ikon i przycisków usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z białą listą tekstowych schematów blokowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Układ nienakładających się etykiet mapy uporządkowany według priorytetów wokół kontrolek MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Wyświetlanie ustrukturyzowanej treści TipTap w trybie tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównawcza wartości liczbowych na wspólnym zakresie z rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek paginacji z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) i zachowaniem fokusu |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Neutralne dla serwera funkcje dokładnego formatowania liczb dziesiętnych i kwot kryptowalut (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Neutralna dla serwera fabryka monitora aktualizacji bez zależności React i MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Pozioma szyna elementów z przyciąganiem przewijania CSS (scroll snap), responsywnym `itemWidth` i strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Uwzględniający lokalizację chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot ekspozycyjny w wariancie `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Hook obsługujący stan akordeonu (sterowany/niesterowany) |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywne wyzwalanie granicy błędów i funkcje parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów Markdown oraz funkcje konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty przez dedykowane punkty wejścia pakietu. Każdy z nich zawiera w opublikowanym wydaniu zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, komunikatów zwrotnych oraz tabel danych bez ładowania map ani edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Użyj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` dla aplikacji z wymuszonym układem LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania, a także neutralnych dla serwera modułów `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, gdy chcesz uniknąć zależności klienckiego UI. Główny plik eksportowy (root barrel) zachowuje zgodność, jednak selektywne importy dają aplikacji odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletowe (shell)
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
