---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna również przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczenie elementów na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Złożenie przestrzeni roboczej dla dokumentów | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Użyj [bloków](./blocks.md) dla kompletnych sekcji ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [zachowanie klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład rozpoczyna się w prawidłowym stanie. Wybierz **Pokaż błąd walidacji**, aby sprawdzić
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
| ---- | --- | --------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Określa ikonę i kolor |
| `title` | `ReactNode` | — | Pogrubiony wiersz nagłówkowy |
| `onClose` | `() => void` | — | Renderuje przycisk zamknięcia |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamknięcia |

**`<FormAlert>`** to kanoniczny komponent dla błędów formularza wyświetlanych **w treści (inline)** —
powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń w tle. Domyślnie przyjmuje
`severity="error"`; przekaż treść komunikatu jako **children** (nie ma właściwości `error`). Łącz z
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

Pozostaw edytor zamontowany, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na aplikację
i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytująca należy do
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

Powyższy czytnik porównuje wyłącznie identyfikatory kompilacji. W przypadku prac serwisowych użyj
zaufanego punktu końcowego statusu, który jawnie autoryzuje lub kończy blokadę. Zdecyduj, jak
wyświetlać każdy stan, zanim włączysz odpowiedź blokującą.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to także początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujący komunikat | Opcjonalne pole `checkAt` w milisekundach epoki zleca kolejny odczyt. Samo osiągnięcie tego czasu nie może uruchomić blokady. |
| `holding` | Okno modalne z wymaganym polem `title` | Zweryfikowany status lub wywołanie `updates.hold(data)` po uwierzytelnionej odmowie wynikającej z prac serwisowych. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie blokady. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz z cyklem życia swojego komponentu.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w trakcie blokady.
Limit czasu odczytu wynosi 5 sekund. Ukryte karty lub karty offline wstrzymują odpytywanie i
sprawdzają stan ponownie po powrocie. Sam nieudany odczyt nie może zdjąć blokady. Pozostaw
formularz zamontowany za oknem modalnym. Klawisz Escape ani kliknięcie tła nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjować monitor na wczesnym etapie uruchamiania aplikacji lub w kodzie niezależnym od serwera
bez dołączania Reacta ani MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje on dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` i
`UpdateNotice` w punkcie wejścia warstwy UI.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>`,
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz
przestrzenie robocze do wspólnych badań. Otwarcie okna dialogowego nigdy nie oznacza
elementów jako przeczytanych automatycznie; host dostarcza autoryzowaną, stronicowaną listę
`items: NotificationCenterItem[]`, `unreadCount`, stan filtra `unreadOnly`, wywołania zwrotne
`onOpenItem`, `onMarkRead` oraz opcjonalne `onMarkAllRead`.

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

Ulotne globalne powiadomienia. `<PrismProvider>` **nie** montuje automatycznie
hosta dla powiadomień snackbar — przed wywołaniem `useSnackbar()` owiń swoją aplikację komponentem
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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`,
`maxSnackbars` oraz `sx` w `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` jest komponentem sterowanym — przekaż `open` /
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

`onConfirm` może być asynchroniczne — przekaż `loading`, aby wyświetlić wskaźnik ładowania
podczas wykonywania operacji. Eksportowany jest również gotowy wariant `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) do `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj wyeksportowaną funkcję pomocniczą `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na niestandardowym komponencie MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby poniżej punktu przerwania `sm` wyrenderować
dolny arkusz (do `90dvh`, uwzględniający bezpieczny obszar i `env(keyboard-inset-height)`,
z przewijaną zawartością i zawijanymi przyciskami akcji), pozostawiając widok desktopowy, `fullScreen`
oraz `scroll="body"` bez zmian.

W przypadku długich przeglądów operacyjnych, w których tytuł i przyciski decyzyjne muszą pozostać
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

Pomiń `onClose`, gdy przeglądu nie można bezpiecznie odrzucić; po zamknięciu fokus wraca do
elementu wyzwalającego za pomocą `useOverlayFocusReturn`.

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

Standardowa podpowiedź MUI z integracją motywu Prism. Owiń nią pojedynczy
element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały obszar widoku — typowym zastosowaniem jest fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz wskaźnik
postępu przez `slots.progress` / `slotProps.progress`.
Eksportowane są także `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (wierszowy).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany symbol zastępczy (placeholder) wyświetlany podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych symboli zastępczych użyj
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

Zarówno `illustration`, jak i `icon` przyjmują typ `ReactNode` (nie ma
wbudowanych nazwanych ilustracji). `icon` jest renderowana wewnątrz
okrągłego kolorowego kontenera; `illustration` jest renderowana bezpośrednio.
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów asynchronicznych ani
błędów w procedurach obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` powoduje błąd, granica wyświetla
fallback jednokrotnie. Kolejna zmiana kluczy resetuje już widoczny
fallback. Zapobiega to ponownemu próbowaniu nieudanej trasy podczas tej samej aktualizacji.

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
(Nie istnieje pojedynczy eksport `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub ciąg ISO),
a nie przez określony czas trwania: jest odporny na ponowne zamontowanie oraz przejście karty w tło,
z czym nie radzi sobie zwykły minutnik oparty na czasie trwania.
`totalMs` jest jedynie mianownikiem dla wypełnionej części okręgu — pomiń
go, a pierścień rozpocznie jako pełny. Przełącza się na `warningColor` poniżej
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

`StatCard` przyjmuje `label` i `value` (oba wymagane) oraz
`change` (wartość procentową renderowaną z kierunkiem), `icon`,
`color`, `subtitle` i `loading`. Rozszerza typ
`Omit<CardProps, 'children'>`, więc `title` jest prawidłową właściwością —
odziedziczoną z `Card` — ale stanowi *nagłówek karty*, a nie samą
statystykę. Kafelek, któremu przekazano `title` i `total`, wyrenderuje nagłówek z
pustą statystyką poniżej, dlatego błędna para nie wygląda na pierwszy rzut oka
na zepsutą. W wąskich kontenerach `StatCard` używa zapytania o rozmiar kontenera w linii
(`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
gdy podano `icon`): kolumna tekstowa zawija się czysto (`minWidth: 0`,
`overflowWrap: 'anywhere'`), szkielety ładowania ograniczają szerokość do `maxWidth: '100%'`, a
dekoracyjny kontener `icon` (`aria-hidden="true"`) ukrywa się automatycznie poniżej
`10rem`.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usuwa dopełnienie zawartości |

`Card` rozszerza komponent `Card` z MUI, więc właściwości MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane dalej. Eksportowane są także `CardSection` i `StatCard`.
Karty są zazwyczaj układane wewnątrz `<Grid>` — sam komponent `<Card>`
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

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `src` | `string` | — | Adres URL obrazu; w razie braku wyświetla inicjały |
| `name` | `string` | — | Używane do inicjałów i tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Zastępcza prezentacja jest **deterministyczna** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkownicy są wizualnie rozpoznawalni
nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
Do nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>` (z właściwościami `count` /
`max`); `<StatusDot>` renderuje samodzielną kropkę statusu:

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

`max` ogranicza wyświetlaną wartość przyrostkiem `+` (`99+`);
`variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Tabela niskiego poziomu. W przypadku większości tabel w aplikacjach lepiej użyć
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (reeksportowanego z `components/admin-filters`),
które dodają filtrowanie, sortowanie, stronicowanie oraz akcje wierszy.

`<Table>` jest sterowana konfiguracją — przekaż `columns` + `data` (nie jest to
kompozycja w stylu MUI złożona z `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` dla kolumny identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania pomiaru w innej kolumnie.
Komponent obsługuje także właściwości `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderuje jeden oznaczony etykietą
`<tbody>` na grupę na bieżącej stronie, z niewybieralnymi wierszami `data-group-header`
pomijanymi podczas nawigacji strzałkami w `TableViewport` i wykluczonymi ze
zliczania stronicowania przy zachowaniu oryginalnych indeksów strony w wywołaniach zwrotnych wierszy)
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` używają
ograniczonego, przyjmującego fokus klawiatury `TableViewport` z lokalizowalną właściwością `scrollLabel`.
Stronicowanie pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera;
`maxHeight` ogranicza liczbę wierszy. Przypięte komórki nagłówka używają nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` akceptują klawisze Enter i Spacja, gdy fokus znajduje się na samym wierszu;
zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub właściwości `sx` tabeli, aby kolumny były czytelne.
`AdminDataTable` akceptuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku ręcznie komponowanej tabeli MUI użyj bezpośrednio tego samego obszaru widoku:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Umieść stronicowanie poza `TableViewport`. Dostarcza on wyłącznie obszar przewijania, a nie dane
wierszy, sortowanie czy drugą implementację stronicowania.

Do porównań liczbowych na wspólnym zakresie, gdzie użytkownicy czytników ekranu oraz osoby widzące
potrzebują dokładnych wartości obok znaczników wizualnych, `@omnitron-dev/prism/components/table`
(reeksportowany również z `@omnitron-dev/prism/components` i pakietu głównego) eksportuje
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

`ComparisonScale` renderuje natywny element `<table>` z nagłówkami wierszy, dekoracyjną
ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami `<bdi>`. Każdy wiersz używa
jednego z czterech różnych kształtów znaczników (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` renderuje się na początku zakresu, `null` renderuje `missingLabel` (domyślnie
`'—'`) bez znacznika, a nieprawidłowe granice, zduplikowane identyfikatory, nieobsługiwane kształty lub
wartości spoza zakresu rzucają wyjątek `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (reeksportowany
również z `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` oraz `@omnitron-dev/prism`) udostępnia
stronicowaną po stronie serwera, sortowalną i wybieralną tabelę administracyjną zbudowaną na
`TableViewport` z jawnym rozdzieleniem stanów odczytu, dzięki czemu nieaktualne wiersze i przedwczesne
sumy nigdy nie wyciekają między zmianami zapytania lub autoryzacji.

| Stan | Właściwości | Renderowane zachowanie |
| --- | --- | --- |
| Pierwszy odczyt lub zmiana zakresu | `loading={true}` (ma pierwszeństwo przed `refreshing`) | Ustawia `aria-busy="true"` na tabeli, renderuje etykietę `role="status"` (`loadingLabel`, domyślnie `'Loading data…'`) poza zajętą tabelą, wyświetla wiersze szkieletowe `aria-hidden` oraz ukrywa poprzednie wiersze, `loadError`, `renderExpanded`, `bulkActions` i `TablePagination` (tłumiąc przedwczesne sumy `0–0 of 0`). |
| Odświeżanie tej samej autoryzowanej strony | `refreshing={true}` z potwierdzonymi `data` (`loading={false}`) | Ustawia `aria-busy="true"`, ogłasza `refreshingLabel` (domyślnie `'Refreshing data…'`) poza tabelą, pozostawia bieżące wiersze i zakres widoczne jako tylko do odczytu, wyłącza sortowanie, zaznaczanie, nawigację klawiaturą `TableViewport` oraz stronicowanie, ukrywa `bulkActions` i częściowy `loadError`, ustawia `inert` na `<tbody>` oraz blokuje zdarzenia wskaźnika, kliknięcia, zmiany, wysyłania formularza i aktywacji klawiaturą z **portali Reacta** wewnątrz komórek lub rozwiniętych wierszy (pozostawiając `Tab` i `Escape` aktywne do przenoszenia fokusu i zamykania). |
| Odświeżanie bez użytecznych wierszy | `refreshing={true}` z `data={[]}` | Renderuje wyłącznie status `refreshingLabel` i szkielety `aria-hidden`; ukrywa `emptyMessage`, `loadError`, stronicowanie i przycisk `Previous page`. |
| Potwierdzone puste zapytanie | `data={[]}`, `total={0}`, `!loading && !refreshing`, brak `loadError` | Renderuje `<EmptyIcon />` i `emptyMessage` (`role="status"`), bez zakresu stronicowania oraz ze zwykłymi, nieinteraktywnymi nagłówkami sortowania. |
| Pusta kolejna strona | `data={[]}`, `total > 0`, `!loading && !refreshing`, brak `loadError` | Ogłasza `paginationLabels.emptyPage` (domyślnie `'No rows on this page'`) i renderuje przycisk `Previous page` (`paginationLabels.previousPage`) przyjmujący fokus, gdy `page > 0`, bez mylącego zakresu. |
| Błąd odczytu | Niepusty `loadError`, `!loading && !refreshing` | Przy `data={[]}`: wyświetla `loadErrorLabels.empty` (`'Could not load this data'`) + szczegóły błędu, tłumi `emptyMessage` i stronicowanie oraz utrzymuje przycisk `Previous page` aktywny, gdy `page > 0`. Przy `data.length > 0`: renderuje baner ostrzegawczy (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) nad istniejącymi wierszami. |

`AdminDataTable` nie przechowuje wewnętrznej pamięci podręcznej poprzednich stron. Włączaj
`refreshing` **tylko** wtedy, gdy uwierzytelniony użytkownik, uprawnienia, przestrzeń robocza,
filtry, sortowanie i strona nie uległy zmianie. Ilekroć którykolwiek z tych elementów się zmieni, wyczyść
poprzednie `data`, `total`, `selectedKeys`, otwarte menu wierszy oraz `loadError`, ustaw
`loading={true}` i odrzuć spóźnione odpowiedzi z zastąpionych żądań.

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

Wrapper dla ApexCharts z wartościami domyślnymi uwzględniającymi motyw.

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
(kolorami, liniami siatki, podpowiedziami, czcionkami). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
stylizacji.

Niezależny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem barrel komponentów aplikacji. Biblioteka rysująca ładuje się leniwie. Liczbowe wysokości rezerwują
miejsce dla wykresu podczas ładowania; wrapper może kurczyć się wewnątrz układów flex/grid.
Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych
CSS. `prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet czasu lokalnego/UTC.
`ChartSeries` akceptuje `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` oraz
`Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów `rangeBar` i
`rangeArea`, podczas gdy najwyższego poziomu `number[]` pozostaje liczbowe dla wykresów kołowych/pierścieniowych). Używaj `null` (`y: null`) dla brakujących próbek; nie podstawiaj zera i nie łącz
długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną,
gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami
obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **dzieci** (nie jako właściwość tablicy `slides`):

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

Zarządzaj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie rozpakuj
`getLightboxProps()` do `<Lightbox>` (który przyjmuje tablicę `slides`).
Nie ma właściwości `controller`:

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

Dodaje: kontener proporcji obrazu przez `ratio` (bez przesunięć układu),
obraz zastępczy przy błędzie (adres URL `fallbackSrc` lub węzeł ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowany nawet podczas
wyświetlania `fallback` lub gdy `src`/`srcSet` są puste),
domyślne leniwe ładowanie (wyłączane przez `disableLazy`) oraz
opcjonalny `placeholder` ładowania. (Nazwa właściwości to `ratio` — nie
`aspectRatio`.) Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) zwiększają wewnętrzną generację renderowania, która synchronicznie montuje ponownie
bazowy element `<img>` i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError`
z zastąpionych żądań, zapobiegając mignięciom nieaktualnych pikseli przy szybkich przejściach `A → B → A`.

W przypadku interaktywnych obszarów do przesyłania lub zmiany awatara bądź banera zaimportuj `<ImageAction>`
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
równorzędny przycisk, zamiast zagnieżdżać w środku elementy interaktywne.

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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura skaluje rozmiar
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
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z biblioteki react-router), aby linki w okruszkach działały po stronie klienta. Elementom nadrzędnym przypisz rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest oznaczana za pomocą `aria-current="page"`. Przycisk powrotu, okruszki oraz linki zwiniętego przepełnienia wymuszają minimalny rozmiar obszaru interaktywnego wynoszący `24 × 24` px. Ta witryna zawiera poprawkę Prism, która utrzymuje czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym innym elementem wyzwalającym:

Komponent `<Menu>` jest sterowany konfiguracją — przekaż `items` (tablicę `MenuItemDef[]`) oraz zarządzaj stanem otwarcia i zakotwiczenia za pomocą hooka `useMenu`. Nie ma komponentów podrzędnych `<MenuItem>` ani `<MenuDivider>`:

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
Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych otwieranych prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego `<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczny) lub jednego z jawnych wariantów: `MegaMenuHorizontal`, `MegaMenuVertical` bądź `MegaMenuMobile`:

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

Kompaktowe karty do centrów nawigacyjnych. `<NavCard>` nawiguje przez `to` + `linkComponent` (nie `href`), a `icon` ma typ `ReactNode`. `<NavCardGrid>` automatycznie zawija wiersze na podstawie `minTileWidth` (zamiast stałej liczby `columns`):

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

Narzędzie do budowania nawigacji w panelu bocznym. `<DashboardLayout>` używa go wewnętrznie, ale można z niego korzystać także samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda zawiera opcjonalny `subheader` oraz tablicę `items` (stan aktywności jest automatycznie wyznaczany na podstawie routera):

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

`NavSectionVertical`, `NavSectionHorizontal` i `NavSectionMini` to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami. Przekaż mu bieżące `pathname` (i opcjonalnie `search`) z routera; pasek kończy ładowanie, gdy te wartości się zmienią:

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać pionowy układ kroków. `StepperActions` + `useStepper` obsługują logikę przechodzenia dalej, wstecz i resetowania.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs` z obiektami `{ value, label, content }` albo złożyć dzieci `<TabPanel>` — `<Tabs>` zbuduje pasek zakładek na podstawie `value` / `label` każdego panelu i wyrenderuje aktywny. Funkcja `onChange` otrzymuje nową wartość bezpośrednio.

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

Niesterowane z zewnątrz zakładki wybierają pierwszy aktywny element. Jeśli wszystkie elementy są wyłączone, żaden panel nie jest aktywny. W przypadku zakładek sterowanych z zewnątrz, których `value` brakuje lub jest wyłączone, wszystkie wbudowane panele również pozostają nieaktywne. Aby uzyskać podgląd tylko do odczytu lub widok oczekujący na hydrację, utrzymuj wybór w zewnętrznym stanie `value` i `onChange`, renderując początkową zawartość poza wyłączonym paskiem zakładek (lub poprzez zewnętrzny `panelId`); późniejsze włączenie zakładek aktywuje ten wybór. Przekaż `panelId` w `TabItem`, aby powiązać zakładkę z zewnętrznym panelem, gdy pomijasz `content`, oraz ustaw `compactBelow` (`Breakpoint | number`), aby mierzyć przestrzeń elastyczną paska zakładek (z wyłączeniem `action`) za pomocą `ResizeObserver` i przełączać się na `NativeSelect` poniżej progu — płynnie przenosząc fokus przy zmianie trybu, zachowując wybór bez wywoływania `onChange` oraz zmieniając role paneli na `role="region"` (zakładki z możliwością zamykania pozostają zakładkami na każdej szerokości).

Aby umożliwić indywidualne zamykanie zakładek, ustaw `closable: true` dla każdego elementu i przekaż `onClose(value)`. Ikona zamykania jest częścią danej zakładki, a naciśnięcie **Delete**, gdy zakładka ma fokus, wysyła żądanie jej zamknięcia. Kliknięcie przycisku zamykania nie wybiera nieaktywnej zakładki. `closeDisabled` wstrzymuje możliwość zamykania, pozostawiając wybór dostępnym; `closeLabel` dostarcza zlokalizowaną nazwę dostępną dla czytników ekranu. Te same opcje działają na komponentach podrzędnych `TabPanel`. Zamknięcie jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie elementu, a także za wybór w trybie sterowanym z zewnątrz. Po usunięciu fokus przenosi się na następną dostępną zakładkę lub na poprzednią w przypadku zamknięcia ostatniej. Gdy wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na element tworzenia nowej zakładki lub inną logiczną następną akcję. Domyślnie zakładki pozostają niezamykalne.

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

Owiń zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma gotowego, uniwersalnego widżetu nawigacyjnego `<ScrollSpy items={…}>`:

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

Śledzi, która sekcja znajduje się w widoku, za pomocą `activeId`. Używane na stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy — przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Ten komponent resetuje pozycję przewijania przy nawigacji — nie jest to pływający przycisk powrotu na górę strony. W tym celu zobacz hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym urządzeniu wskazującym uchwyt paska jest przezroczysty w stanie spoczynku i pojawia się po najechaniu na kontener lub uzyskaniu fokusa z klawiatury wewnątrz. Widoczność paska nie zmienia rozmiaru obszaru przewijania. Obsługa dotykowa oraz tryb wymuszonych kolorów zachowują widoczność natywnych elementów sterujących.

`autoHide` domyślnie ma wartość `true`; ustaw `autoHide={false}`, aby uchwyt był widoczny stale. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu możliwości przewijania. Wspólny styl bazowy CSS nadaje zagnieżdżonym obszarom z przepełnieniem to samo zachowanie.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól formularza zintegrowanych z react-hook-form —
używasz komponentów `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje
wartość z otaczającego `FormProvider` z react-hook-form na podstawie `name`:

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

Dostępne elementy obejmują m.in. `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o następujące:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla danego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy owiniesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu
Zod automatycznie trafiają do pól (z obsługą i18n); `rules` pozwala je nadpisać
dla pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielka etykieta statusu lub kategorii (nie jest to element `<label>` formularza HTML). Użyj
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
obliczają kontrast względem półprzezroczystego wypełnienia złożonego z powierzchnią
`paper` motywu, a nie samego koloru powierzchni. Dobierają odcień o kontraście
co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej
Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
`inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety MUI
bez odpowiedniego odcienia lub kolory marki, które może rozwiązać dopiero
przeglądarka, przechodzą na tekst semantyczny. Prop `sx` może nadpisać wygląd;
przy zmianie koloru tła lub tekstu sprawdź uzyskany kontrast. Oprócz koloru zachowaj
opis tekstowy stanu i stosuj czytelne rozmiary tekstu wewnątrz skalowanych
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

Gdy `debounce > 0`, `onChange` wywołuje się po tylu milisekundach od momentu, gdy
użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to
konieczności podpinania `useDebounce` w każdym miejscu użycia. Przycisk czyszczenia jest
wbudowany. `aria-label` nadaje polu etykietę niezależnie od placeholdera;
`clearTooltip` opisuje przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — rozpakuj wartość zwracaną przez ten hook bezpośrednio na komponent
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

`variant` przyjmuje wartość `'input'` (domyślną) lub `'calendar'`; przekaż
`translations`, aby zlokalizować okno dialogowe (w tym klucze `loading`, `loadError` i
`retry` dla paczki `@mui/x-date-pickers` ładowanej na żądanie przy pierwszym
otwarciu okna — klawisz Escape i przycisk Anuluj pozostają aktywne podczas ładowania, przycisk Zastosuj czeka
na załadowanie i zwalidowanie pól, a błąd ładowania wyświetla baner z `role="alert"`
i przyciskiem ponowienia). Eksportowany jest również komponent `<DateRangeInput>` (dwupolowy
formularz w linii, otwierający okno dialogowe po naciśnięciu Enter lub Spacji i synchronizujący zewnętrzne
aktualizacje `startDate`/`endDate` nawet podczas ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (wartości TTL, limity czasu). Wartość oznacza czas trwania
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

Lista rozwijana krajów ISO 3166 z flagami i wyszukiwaniem. Jest
**wolna od zasobów statycznych** — odbiorca dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza do paczki żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość oraz zdarzenie zmiany używają kodu ISO 3166-1 alpha-2 pisanego małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu. Prop
`toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) albo jawną konfigurację
`{ items: [...] }` — nie zwykłą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne operacje zapisu lub podglądy należy opóźniać (debounce) po stronie aplikacji hosta, a nie w głównym szkicu.
Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio do `ButtonBase`, dzięki czemu
niedostępne polecenia są pomijane w nawigacji klawiszem Tab i nie można ich aktywować;
`useToolbarState` ocenia `canUndo` i `canRedo` niezależnie, więc pusty
stos cofania nigdy nie blokuje ponawiania.

Aby zmniejszyć rozmiar paczek na trasach, które nie wymagają podświetlania składni ani edycji:

- Zaimportuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby uzyskać te
  same presety paska narzędzi oraz zwykłe edytowalne bloki kodu (z zachowaniem atrybutu
  języka bloku kodu) bez dołączania gramatyk lowlight ani selektora
  języka.
- Zaimportuj `TipTapRenderer` i `registerTipTapNode` z
  `@omnitron-dev/prism/components/tiptap-renderer`, aby wyświetlać treść tylko do odczytu
  bez wciągania zależności edytora.

Formatem zapisu jest dokument JSON z TipTap — przenośny między
trybem edycji i podglądu, indeksowalny do wyszukiwania pełnotekstowego i bezpieczniejszy niż surowy HTML.
(Eksport renderera nazywa się `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlony kod. Renderer automatycznie dobiera format na podstawie otrzymanej zawartości.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Propy: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` zintegrowany z routerem, aby linki wewnętrzne działały po stronie klienta).

Podczas renderowania Markdownu i oczyszczonego HTML bez gramatyk podświetlania składni,
zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z
`@omnitron-dev/prism/components/markdown-view` — uruchamia on `rehypeRaw` →
`rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje `embeddedMedia="text"`
oraz opcjonalny prop `math` (leniwie ładujący KaTeX wraz z
`@omnitron-dev/prism/components/research/styles.css` dla zapisów `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` i bloków kodu `math`/`latex`/`tex`, jednocześnie chroniąc
wartości walutowe takie jak `\$5` i kopiując czysty TeX do schowka)
z pominięciem `rehype-highlight` (`Markdown` w `content-renderer` opakowuje
`MarkdownView`, dodając podświetlanie składni, i współdzieli ten sam prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
`triggerKey` (domyślnie `'k'` + systemowy klawisz meta) — wystarczy przekazać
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
shortcut?, onSelect }`. Dopasowanie rozmyte (fuzzy) działa po tytule i słowach kluczowych; strzałki
+ Enter wybierają akcję; Esc zamyka okno. Przekaż `open` / `onOpenChange`, aby użyć
trybu sterowanego zewnętrznie.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje filtry typu `search`, `select`,
`multi-select`, `date-range`, `boolean` oraz `number-range`. Stan jest scentralizowany: zadeklaruj `filters` (tablicę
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
tabel administracyjnych (możesz też zaimportować sam `AdminDataTable` z
`@omnitron-dev/prism/components/admin-filters/admin-data-table` oraz sam `StatusChip`
z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby nie dołączać
całego paska filtrów i zbiorczego eksportu ikon do chunku trasy). Przekaż
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do
`AdminDataTable`, aby zlokalizować pola wyboru wierszy i komunikaty o zaznaczeniu.
(Nie ma eksportu `<AdminFilters>` ani
wbudowanej funkcji zapisu jako widoku.) Elementy sterujące zawijają się w ramach dostępnej szerokości. Filtr
`search` rozszerza się, wykorzystując wolną przestrzeń; listy wyboru i pola zakresów kurczą się, zanim
przekroczą dostępny obszar. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi.

Zakresy dat zapisują `<key>From` i `<key>To`; zakresy liczbowe zapisują `<key>Min` i
`<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Przekaż `dateRangeTranslations` i
`dateRangePickerTranslations` do `<FilterToolbar>`, aby zlokalizować pola `date-range`
oraz wyskakujące kalendarze; ustawienie `placeholder` na konkretnym wpisie `date-range`
nadpisuje wspólny placeholder zakresu dat. Częściowy zakres, w tym
zero liczbowe, liczy się jako aktywny i może zostać zresetowany. `onReset` pozwala aplikacji hosta przywrócić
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

Użyj `width` dla zakotwiczenia z lewej/prawej strony oraz `height` dla górnego/dolnego
(nie ma predefiniowanej właściwości `size`). Warianty poprzez właściwość `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu w tło
- `persistent` — odsuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści o układzie pionowym (spójny odstęp `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani ścieżką okruszków —
umieść nad nim `<Breadcrumbs>` + nagłówek lub użyj gotowego układu.
W przypadku okruszków użyj samodzielnego komponentu `<Breadcrumbs>` (powyżej):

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

W przypadku statycznego układu Lumen komponent `DocSidebar` rejestruje inicjalizator dla
bieżącej strony automatycznie. Niestandardowy indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijanego `nav` lub `aside`. Użyj stabilnego
tytułu oraz ID pierwszego elementu po stronie serwera i klienta.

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
cele fragmentów w obrębie paska bocznego oraz ręczne przewijanie przez czytelnika. Hook
serwerowy zwraca pusty obiekt, gdy brak zbierającego renderera lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach bieżący odnośnik pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu potomnego `<Accordion.Item>`). Domyślnie otwarty może być jeden panel; przekaż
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
Eksportowany jest również pomocniczy wrapper `<SimpleAccordion>`; przypisuje on
deterministyczne `id` oparte na `useId()` oraz `aria-controls` na `AccordionSummary`,
zachowując zewnętrzne `id` głębokich linków w stanie nienaruszonym między SSR a hydracją.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym gradientowym obramowaniem — oraz `MotionLazy`, provider, który
leniwie ładuje funkcje framer-motion (nie ma ogólnego
wrappera wejściowego `<Animate type="fade-up">`):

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

Osadza SVG w linii i nakłada kolor za pomocą maski CSS (domyślnie
używa `currentColor` — przekaż dowolny kolor CSS, np. token
motywu przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Szuflada ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Szuflada ustawień w aplikacji (tryb motywu, układ, preset kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>`
raz i otwieraj ją za pomocą hooka `useSettingsDrawer` — nie ma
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

Stan jest utrzymywany przez magazyn ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) — utrwalany w localStorage. Przekaż `labels`
do `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować nagłówek
szuflady (powiązany z `aria-labelledby` elementu paper), elementy sterujące panelu oraz nazwy trybów motywu.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje strumień zmian (nie ma pojedynczego komponentu `<Changelog>` —
zbuduj `<ChangelogTimeline>` z komponentów potomnych `<ChangelogEntry>`):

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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych/szufladach,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamknięciu.
- **Nawigacja klawiaturą** — pełne wsparcie dla menu, kart,
  kroków (steppers), palety poleceń, lightboxa.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — helper stylu `srOnly`, `SkipLink` oraz
  `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków zawierających
  tylko ikony i wskaźników stanowych.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski / pola tekstowe / listy wyboru dziedziczą podstawy dostępności
MUI v9, które są domyślnie zgodne z WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardową właściwość `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy —
**nie ma wrappera `forwardRef`**, przez który trzeba by się przebijać,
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
poprzez pole `ref?: Ref<HandleType>` w swoim interfejsie propsów —
identyczna ergonomia wywołania, bez zbędnej ceremonii z `useImperativeHandle`
po stronie konsumenta.

## Właściwości slotów MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla kompatybilności wstecznej, lecz emitują ostrzeżenie o wycofaniu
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

Dla poniższych elementów sterujących użyj głównego punktu eksportu (barrel) komponentów. [Indeks pakietów](../../reference/api-index.mdx) wymienia dedykowane punkty wejścia dla większych funkcji, takich jak mapa czy edytor badawczy.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Eksportowane również {#also-exported}

Poniższe elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tutaj
osobnego wpisu. Zostały wymienione wraz z ich rzeczywistymi sygnaturami zamiast zmyślonych przykładów —
brakowało jedynie informacji, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Lista okienkowa oparta na `@tanstack/react-virtual`. Mierzy wiersze podczas montowania, więc **zmienne wysokości działają**, a wiersz może się rozszerzać bez psucia przewijania. Utrzymuj stabilność `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby buforowane pomiary wierszy przetrwały przewijanie i niepowiązane renderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz Dialogu (stosuje `contain: 'content'` zamiast `'strict'`, aby widoki o automatycznej wysokości pozostały widoczne). `onEndReached` mierzy rzeczywistą odległość przewijania względem `loadMoreThreshold` i uruchamia się raz na przekroczenie progu (oraz ponownie, gdy dopisany ogon pozostaje w zasięgu) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Owija każdy bezpośredni element potomny w komórkę siatki |
| `ContentRoot` | stylizowany `div` | Kontener typograficzny, do którego renderuje renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `content-renderer`) dodaje podświetlanie składni; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) renderuje oczyszczony Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` dla leniwego KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Jedno emoji z zestawu bez ładowania całego zbioru danych selektora (samodzielna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu SVG Twemoji pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który przełącza się na ikonę zapasową, gdy źródło zawiedzie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert w przepływie treści zamiast na krawędzi strony. W kwestii błędów formularzy zobacz zasady w [Formularzach](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, która nie ma nad sobą `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego zbudowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet w kształcie wykresu |

### Wewnętrzne elementy nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i zostały opisane powyżej. Elementy, z których są złożone —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji, którego nie obejmują
cztery gotowe presety. Sięgaj po nie tylko wtedy; gotowe presety zapewniają właściwe
zachowania z zakresu dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wprowadzania `Field.*` znajdują się w [Formularzach](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania Markdown → dokument typowany → React z zachowaniem źródła (oraz eksportuje samodzielny komponent `ResearchDiagram` obsługujący `embeddedMedia?: 'inline' | 'text'`, aby dopuszczać ścisłe diagramy blokowe oparte wyłącznie na tekście przed załadowaniem Mermaid, przy jednoczesnym zachowaniu silników innych niż Mermaid jako bloków źródłowych). Zaimportuj `@omnitron-dev/prism/components/research/styles.css` raz. Obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje (admonitions), karty (tabs), KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków oraz diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wzorów matematycznych, bloku `mermaid` dla diagramów oraz bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do hosta, z jawną wersjonowaną walidacją propsów. Źródło nie może importować kodu JavaScript, rejestrować komponentów ani przyznawać dostępu. Rejestry należą do każdego dokumentu z osobna, a nie do stanu globalnego procesu. `TipTapRenderer` udostępnia również `nodeRenderers` i `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML oraz nieobsługiwane konstrukcje pozostają nieaktywne i generują diagnostykę źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym oraz limitami rozwinięć i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest oczyszczany (sanityzowany) i wyświetlany jako odizolowany obraz SVG, zachowujący style układu bez wstrzykiwania na stronę CSS kontrolowanego przez dokument. Elementy aktywne oraz linki są usuwane; granica obrazu w przeglądarce wyłącza skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do swojej naturalnej szerokości, a na wąskich ekranach zmniejszają się do 75% przed włączeniem przewijania poziomego; niestandardowe renderery mogą ponownie wykorzystywać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści wykorzystujących jawne kotwice nagłówków `{#id}`, linki do fragmentów z przestrzeniami nazw oraz adnotacje w stylu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżone adnotacje z dodatkowymi dwukropkami, dosłowne niesparowane otwarcia, nienaruszone bloki kodu wewnątrz sekcji code/math/raw HTML oraz adnotacje występujące bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym `<div>`). Na potrzeby renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują `embeddedMedia="text"`, aby wyświetlać opisy obrazów przy zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać zasad dostępności, zasobów, sieci i uprawnień hosta. Ten renderer zapewnia warstwę prezentacji, a nie weryfikację dowodów ani semantykę dowodową specyficzną dla domeny. Host odpowiada za niezmienną tożsamość rewizji, weryfikację skrótu, autoryzację i publikację. Nieznane lub błędne bloki zachowują źródło, zamiast udawać udaną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Edytor naukowy zorientowany blokowo, wykorzystujący Tiptap/ProseMirror oraz ten sam kontrakt Markdown, wzorów matematycznych, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` jest celowo wartością początkową, a nie ciągiem znaków kontrolowanym przy każdym naciśnięciu klawisza. Zastąp `key` w Reakcie podczas ładowania innej edycji lub jawnego uzgadniania konfliktu. `onChange` otrzymuje synchroniczny, niemutowalny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na opóźnioną (debounced) aktualizację. Zapisuj zwrócony kod Markdown, a nie wewnętrzny JSON ProseMirror. Host odpowiada za rewizje, autoryzację, żądania zapisu, konflikty oraz współpracę.

| Prop | Przeznaczenie |
| ---- | ------- |
| `initialSource` | Początkowy kod Markdown. Oryginalne źródło jest zachowywane dla niezmienionych bloków. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w ref, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Elementy sterujące edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines (gutter) bloku (domyślnie `true`). Skróty klawiszowe pozostają dostępne po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy margines (gutter) oferuje wstawianie oraz menu bloku przy wskazanym lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Skrót Ctrl/Command + Alt + Strzałka w górę/w dół przenosi bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne tożsamości i zachowują kursor wewnątrz przeniesionego akapitu. Każda odrębna operacja na bloku stanowi niezależny krok cofania (undo), oddzielony od sąsiadującego pisania. Etykiety `blockMenu` i `dragBlock` podlegają lokalizacji. Dla całego dokumentu montowany jest tylko jeden margines (gutter); treści naukowe nie są kopiowane do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu oraz źródła bloku są jawnymi operacjami. Przełączenie na `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane lub obcinane; jeśli filtr ProseMirror odrzuci transakcję edycji dokumentu, źródła bloku lub linku, edytor zgłasza `source_rejected` i pozostawia okno dialogowe otwarte z nienaruszonymi danymi wprowadzonymi przez użytkownika.

Nietknięte bloki zachowują oryginalne końce linii i składnię. Edytowane obsługiwane bloki są serializowane z eskejpowaniem (ucieczką znaków) Markdown. To **nie** jest gwarancja dokładnego zachowania bajtów po każdej edycji: transfer przez schowek HTML może kanonizować zwykły Markdown. Atomy formuł, nieprzezroczyste źródło naukowe oraz obsługiwane formatowanie są zachowywane. Linki referencyjne, wyrównywane tabele oraz nieznane konstrukcje pozostają blokami źródłowymi zamiast być destrukcyjnie przybliżane. Sesyjne identyfikatory bloków nie są stabilnymi identyfikatorami publikacji ani cytowań; przechowuj niezmienną tożsamość edycji oraz lokatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widoku (viewport). React nie przerenderowuje dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niemutowalnego węzła ProseMirror. Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym do rozmiaru dokumentu, a widoki węzłów React również mają swój koszt. Mierz opóźnienie wprowadzania w przeglądarce niezależnie od parsowania czy serializacji; nie udziela się gwarancji stałego czasu edycji ani obsługi dokumentów dowolnego rozmiaru.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow do obsługi typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest pełnoprawnym węzłem z uporządkowanymi, nazwanymi wystąpieniami wejściowymi i wyjściowymi; nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie certyfikuje relacji. To host określa, czy reprezentuje ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja wejścia odrzuca zduplikowane tożsamości oraz wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------- |
| `data` | `KnowledgeGraphData` zawierające encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane elementy sterujące, instrukcje i diagnostyka. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Dostarczone przez hosta współrzędne dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie jest to semantyczna mutacja grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny pełnoekranowy obszar roboczy, którego okno dialogowe pobiera dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i układ; naciśnięcie Escape lub Zwiń zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` i `labels.collapse` lokalizują te elementy sterujące). Dostępne z klawiatury elementy sterujące indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie wraz ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie informuje o pominiętych relacjach. Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie stanowi kontroli dostępu, limitu przechowywania ani substytutu stronicowania po stronie serwera. Domyślna siatka jest deterministycznym układem początkowym, a nie porządkiem przyczynowym. Podczas dostarczania współrzędnych używaj `entityNodeId` i `relationNodeId`.

Etykiety ról współdzielą jedną zmierzoną warstwę rozmieszczania. Każde uporządkowane wystąpienie zachowuje swój pełny tekst i tożsamość, w tym powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie role i umieszcza pola z dala od innych etykiet i węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie ponownie, gdy zmieniają się ścieżki, tekst, czcionki lub wymiary węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię świata. Element sterujący dopasowaniem widoku uwzględnia etykiety wykraczające poza granice węzłów; kolejne edycje zachowują obszar widoku (viewport) użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widoku (viewport culling) nie może po cichu odrzucić ról ani zmienić ich rozmieszczenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby sprawdzić jej relację oraz kompletną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury. Użyj `useKnowledgeNavigation` z `@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną nawigacją po sąsiedztwach (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) z zachowaniem fokusu.

### Wybór silników i zakres funkcji {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, co pozwala uniknąć wprowadzania drugiego, niezgodnego modelu dokumentu. BlockNote dostarcza gotowy interfejs blokowy oparty na ProseMirror; Lexical oferuje inny model stanu edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill udostępniają odmienne kontrakty integracji. Żadne z tych rozwiązań nie jest automatycznie szybsze przy takim obciążeniu. Wybrane podejście utrzymuje spójny styl MUI zarządzany przez aplikację hostującą Prism, zachowanie składni Markdown oraz renderowanie naukowe w ramach jednego kontraktu. Na podstawie [wskazówek dotyczących wydajności](https://tiptap.dev/docs/guides/performance) z dokumentacji Tiptap zaprojektowano subskrypcje transakcji oraz izolowane renderowanie w React.

Do interaktywnych diagramów relacji z możliwością inspekcji wykorzystywany jest React Flow. Jego [wskazówki dotyczące wydajności](https://reactflow.dev/learn/advanced-use/performance) stanowią podstawę dla stabilnych komponentów węzłów, memoizowanych projekcji i ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają opcjami do wyboru na poziomie aplikacji hostującej dla widoków zagregowanych po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki oraz rejestry rozszerzeń zarządzane przez aplikację i żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism jest niezależnie zaimplementowanym interfejsem opartym na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion. Styl interakcji oparty na blokach nie stanowi formatu zapisu ani modelu dowodzenia. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, wersje robocze offline, domenowe polecenia semantyczne oraz weryfikacja dowodów wymagają jawnych protokołów po stronie aplikacji hostującej i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, nawigację klawiaturą, wąskie ciemne układy, dostępność oraz dokładne migawki zserializowanego źródła. Osobna próbka pisania dla 2000 bloków rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie metryki terenowe INP ani deklaracja najszybszego edytora.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwaniem (zestaw danych ~80 kB po kompresji gzip; importuj przez dedykowaną podścieżkę, aby ładować go tylko dla wybranych tras) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Renderer sanityzowanego Markdown + HTML bez gramatyk podświetlania składni (obsługuje `math` dla leniwie ładowanego KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy zachowujące proporcje oraz dostępne przyciski akcji dla awatara i banera (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Odizolowane pola formularza do przesyłania plików bez selektorów daty/czasu ani paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wielokrotnego użytku style dolnego arkusza mobilnego poniżej progu `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalny pomocnik stylów dla komponentu chip zawijający długie etykiety bez spacji przy zachowaniu niezmniejszonych ikon i przycisków usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z listą dozwolonych schematów tekstowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Układ nienakładających się etykiet mapy według priorytetu wokół kontrolek MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny widok TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównawcza wartości liczbowych o wspólnym zakresie z wyraźnie rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek stronicowania z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) zachowujący fokus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od serwera funkcje pomocnicze do dokładnego formatowania liczb dziesiętnych i kwot kryptowalut (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od serwera fabryka monitora aktualizacji bez React i MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Poziomy pasek elementów z przyciąganiem przewijania CSS, responsywną szerokością `itemWidth` oraz strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Świadomy ustawień regionalnych chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot reklamowy w wariantach `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Hook pomocniczy obsługujący stan akordeonu w trybie sterowanym i niesterowanym |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywne wyzwalanie granicy błędów oraz funkcje pomocnicze do parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze do konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty poprzez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera zarówno kod JavaScript, jak i deklaracje typów w opublikowanej kompilacji, dzięki czemu aplikacje mogą korzystać z nawigacji, komunikatów zwrotnych i tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (oraz dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Używaj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` w aplikacjach ze stałym kierunkiem LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu, `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania, a także niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, gdy chcesz uniknąć zależności interfejsu klienta. Główny plik zbiorczy (root barrel) zachowuje zgodność, jednak selektywne importy dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje budowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletu aplikacji
- [Formularze](./forms.md) — `<Field>` oraz formularze oparte na schematach
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia i tryb ciemny
