---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja poszczególnych komponentów i widżetów w bibliotece Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby przejrzeć kod TypeScript.
Dokumentacja pozostaje dostępna także przy wyłączonym JavaScripcie.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentowanie rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczanie elementów na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Budowanie obszaru roboczego dokumentów | [Układ dokumentów](#doclayout) lub [obszary badawcze](./research.md) |

Użyj [bloków](./blocks.md) dla kompletnych sekcji ekranów.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład uruchamia się w poprawnym stanie. Wybierz **Pokaż błąd walidacji**, aby zobaczyć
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
| `title` | `ReactNode` | — | Pogrubiona linia nagłówkowa |
| `onClose` | `() => void` | — | Callback zamknięcia (renderuje przycisk zamykania tylko wtedy, gdy `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Ciężar wizualny |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie ikony (lub `false`, aby ją ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamykania (wymagane, aby dla `onClose` został wyrenderowany przycisk) |

**`<FormAlert>`** to kanoniczny sposób wyświetlania błędów formularza **w linii** —
powiadomienia typu toast/snackbar są zarezerwowane dla ulotnych zdarzeń w tle.
Domyślnie używa `severity="error"`; komunikat przekaż jako
**children** (nie ma właściwości `error`). Gdy włączona jest opcja `autoScroll`,
respektuje ona `prefers-reduced-motion: reduce` (używając `behavior: 'instant'` zamiast
`'smooth'`). Używaj w parze z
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
aplikację i wyrenderuj jego powiadomienie powyżej routera. Funkcja odczytu (reader) należy do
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

Powyższa funkcja odczytu porównuje wyłącznie identyfikatory kompilacji. W przypadku prac serwisowych użyj zaufanego
punktu końcowego statusu, który jawnie uruchamia lub kończy wstrzymanie (hold). Zdecyduj, jak
wyświetlać każdy ze stanów przed włączeniem odpowiedzi blokującej.

| Migawka | Co widzi użytkownik | Kiedy następuje zmiana |
| --- | --- | --- |
| `current` | Brak powiadomienia | Również początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne `checkAt` w milisekundach od początku epoki (epoch) zleca kolejny odczyt. Osiągnięcie tego czasu nie może uruchomić wstrzymania. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub wywołanie `updates.hold(data)` po uwierzytelnionej odmowie serwisowej. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie wstrzymania. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite (preload error). Sam błąd zasobu nie dowodzi dostępności aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz z cyklem życia swojego komponentu.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w stanie blokady.
Limit czasu odczytu wynosi 5 sekund. Ukryte karty lub karty w trybie offline wstrzymują odpytywanie (polling) i
sprawdzają stan ponownie po powrocie. Sam nieudany odczyt nie może usunąć wstrzymania. Pozostaw
formularz zamontowany za oknem modalnym. Klawisz Escape ani kliknięcie tła (backdrop) nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Aby zainicjalizować monitor we wczesnym module rozruchowym (bootstrap) lub kodzie niezależnym od środowiska serwerowego
bez dołączania bibliotek React lub MUI, zaimportuj `createUpdateMonitor` (oraz jego typy
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
z `@omnitron-dev/prism/update-monitor` — eksportuje on dokładnie tę samą fabrykę
co `@omnitron-dev/prism/components/alert`, pozostawiając `useUpdateMonitor` oraz
`UpdateNotice` w punkcie wejścia warstwy UI.
Zobacz, jak [Console obsługuje nieudane ładowanie trasy](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>` —
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz współdzielone
obszary badawcze. Otwarcie okna nigdy nie oznacza automatycznie elementów jako przeczytane;
aplikacja hosta dostarcza autoryzowaną, stronicowaną listę `items: NotificationCenterItem[]`,
`unreadCount`, stan filtra `unreadOnly`, a także callbacki `onOpenItem`, `onMarkRead` oraz
opcjonalny `onMarkAllRead`.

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
kontenera na powiadomienia typu snackbar — przed wywołaniem `useSnackbar()`
opakuj aplikację w `<SnackbarProvider>` (z
`@omnitron-dev/prism/components/snackbar` lub `@omnitron-dev/prism`):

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

| Prop | Typ | Domyślnie |
| ---- | --- | --------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Skonfiguruj `defaultDuration`, `defaultPosition`
oraz `sx` na komponencie `<SnackbarProvider>` (właściwość `maxSnackbars` jest zadeklarowana w typie propsów
dla zachowania zgodności, ale jest ignorowana w czasie wykonywania: jednocześnie renderowany jest co najwyżej jeden snackbar,
a każde wywołanie `show()` zastępuje bieżący).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pl" />

`<ConfirmDialog>` to komponent kontrolowany — przekaż mu `open` /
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
podczas wykonywania operacji. Wewnątrz `<ConfirmDialog>` zabezpiecza zarówno `onConfirm`, jak i
`onClose` synchroniczną referencją `acting`, dzięki czemu szybkie podwójne kliknięcia lub ponowne
wywołania (re-entrant callbacks) są ignorowane, zanim React zatwierdzi stan wyłączony. Komponent tłumi także powtórzenia przytrzymanego
klawisza `Enter` (`event.repeat`) na `DialogActions` i przenosi fokus na
`[role="dialog"]` w `useLayoutEffect` zawsze wtedy, gdy `open && loading` wyłącza
przycisk akcji mający fokus — lub gdy `disabled` odbiera możliwość potwierdzenia, gdy fokus ma **Potwierdź**
(pozostawiając fokus na **Anuluj**, jeśli to **Anuluj** miało fokus) — aby fokus nigdy
nie spadał na `document.body` (utrzymując obsługę `Escape` wewnątrz okna dialogowego nawet przy
natychmiastowym odrzuceniu lub zmianie uprawnień w trakcie weryfikacji). Eksportowany jest również gotowy wariant `<DeleteDialog>`. Przekaż
`mobileSheet` (domyślnie `false`) do `<ConfirmDialog>` lub `<DeleteDialog>` — albo
zastosuj wyeksportowany helper `mobileDialogSheetSx` z
`@omnitron-dev/prism/components/confirm-dialog` na własnym komponencie MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — aby poniżej progu `sm` renderować arkusz dolny (bottom sheet)
(do `90dvh`, uwzględniający bezpieczny obszar (safe-area) oraz `env(keyboard-inset-height)`,
z przewijaną treścią i zawijanymi przyciskami akcji), pozostawiając widok desktopowy, `fullScreen`
oraz `scroll="body"` bez zmian.

Dla długich przeglądów operacyjnych, w których tytuł i przyciski decyzji muszą pozostać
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

Standardowa podpowiedź (tooltip) MUI zintegrowana z motywem Prism. Opakowuje
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na całe okno przeglądarki (viewport) — typowym zastosowaniem jest fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu za pomocą `slots.progress` / `slotProps.progress`.
Eksportowane są również `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (w linii).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany symbol zastępczy (placeholder) wyświetlany podczas ładowania danych.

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
okrągłego kolorowego kontenera; `illustration` jest renderowana bez zmian.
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
błędów w procedurach obsługi zdarzeń — te trafiają do globalnych handlerów błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami
stosu w trybie deweloperskim).

Umieść granicę błędu trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` powoduje błąd, granica
wyświetla fallback jednokrotnie. Kolejna zmiana kluczy resetuje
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
(Nie ma pojedynczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do określonego **terminu** (`Date` lub ciąg
ISO), a nie przez zadany czas trwania: dzięki temu przetrwa ponowne zamontowanie oraz
przeniesienie karty do tła, z czym zwykły timer oparty na czasie trwania sobie nie radzi.
`totalMs` służy wyłącznie jako mianownik dla wypełnionej części pierścienia — jeśli go
pominiesz, pierścień zacznie się pełny. Przełącza się na `warningColor` poniżej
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

`StatCard` przyjmuje `label` oraz `value` (oba wymagane), a także
`change` (wartość procentową renderowaną wraz z kierunkiem zmiany), `icon`,
`color`, `subtitle` i `loading`. Komponent rozszerza
`Omit<CardProps, 'children'>`, więc `title` jest poprawnym propsem —
dziedziczonym z `Card` — ale stanowi *nagłówek karty*, a nie wartość
statystyki. Kafelek z przekazanymi `title` i `total` wyrenderuje nagłówek z
pustą statystyką poniżej, przez co błędna para właściwości na pierwszy rzut oka
nie wygląda na zepsutą. W wąskich kontenerach `StatCard` używa zapytania kontenera
w osi inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
po przekazaniu `icon`): kolumna tekstowa poprawnie zawija wiersze (`minWidth: 0`,
`overflowWrap: 'anywhere'`), szkielety ładowania są ograniczane przez `maxWidth: '100%'`, a
dekoracyjny kontener dla `icon` (`aria-hidden="true"`) ukrywa się automatycznie poniżej
`10rem`.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Miejsce na akcję w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie odstępów wewnętrznych treści |

Komponent `Card` rozszerza `Card` z MUI, dzięki czemu propsy MUI (`onClick`, `elevation`,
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

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `src` | `string` | — | Adres URL obrazu; w razie braku wyświetlane są inicjały |
| `name` | `string` | — | Używane do generowania inicjałów i tekstu alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Odznaka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Rozwiązanie zastępcze jest **deterministyczne** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkowników można wizualnie rozróżnić
nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
W przypadku nakładki z licznikiem wygodniejszy jest pomocniczy `<CountBadge>`
(z `count` / `max`); `<StatusDot>` renderuje samodzielną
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

`max` ogranicza wyświetlaną wartość, dodając sufiks `+` (`99+`);
`variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Niskopoziomowa tabela. W przypadku większości tabel w aplikacji lepiej użyć
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (re-eksportowanego z `components/admin-filters`),
które dodają filtrowanie, sortowanie, paginację oraz akcje wierszy.

`<Table>` jest sterowany konfiguracją — przekaż `columns` oraz `data` (nie jest to
kompozycja `<TableRow>` / `<TableCell>` w stylu MUI):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` w kolumnie identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania pomiaru w innej kolumnie.
Komponent obsługuje również propsy `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — renderujący jeden oznaczony etykietą element
`<tbody>` dla każdej grupy na bieżącej stronie, z niewybieralnymi wierszami `data-group-header`
pomijanymi podczas nawigacji strzałkami w `TableViewport` oraz wyłączonymi z
liczników paginacji, przy jednoczesnym zachowaniu oryginalnych indeksów strony w callbackach wierszy)
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` korzystają z
ograniczonego, dostępnego dla fokusu z klawiatury kontenera `TableViewport` z lokalizowalną etykietą `scrollLabel`.
Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera
(ukrywając selektor liczby wierszy na stronę, gdy pominięto `onRowsPerPageChange`,
deduplikując aktywny rozmiar strony oraz resetując wędrujący fokus menu paginacji
przy ponownym otwarciu);
`maxHeight` ogranicza wysokość obszaru wierszy. Przyklejone komórki nagłówka używają nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` akceptują niepowtarzające się naciśnięcia `Enter` i `Space`, gdy fokus
znajduje się na samym wierszu (ignorując zdarzenia `event.repeat` przy przytrzymanym klawiszu); zdarzenia klawiatury z
zagnieżdżonych kontrolek interaktywnych (w tym `[role="combobox"]` i `[role="option"]`)
zachowują swoje pierwotne działanie.

Aby zachować czytelność kolumn, użyj `TableColumn.minWidth` albo `sx` na tabeli.
`AdminDataTable` przyjmuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego obszaru przewijania:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Paginację utrzymuj poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane
wierszy, sortowanie czy drugą implementację paginacji.

Do porównań liczbowych we wspólnym zakresie, gdy zarówno użytkownicy czytników ekranu, jak i widzący
czytelnicy potrzebują dokładnych wartości obok znaczników wizualnych, `@omnitron-dev/prism/components/table`
(re-eksportowany również z `@omnitron-dev/prism/components` oraz głównego punktu wejścia) eksportuje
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
ścieżką wykresu punktowego SVG (`aria-hidden="true"`) oraz wartościami w `<bdi>`. Każdy wiersz używa
jednego z czterech rozróżnialnych kształtów znacznika (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` renderuje się na początku zakresu, `null` renderuje `missingLabel` (domyślnie
`'—'`) bez znacznika, a nieprawidłowe granice zakresu, zduplikowane identyfikatory, nieobsługiwane kształty lub
wartości spoza zakresu rzucają błąd `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (re-eksportowany
również z `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` oraz `@omnitron-dev/prism`) udostępnia
tabelę administracyjną z paginacją serwerową, sortowaniem i zaznaczaniem wierszy, zbudowaną na
bazie `TableViewport` z jawnym rozdzieleniem stanów odczytu, dzięki czemu nieaktualne wiersze i przedwczesne
sumy nigdy nie wyciekają między zmianami zapytania lub uprawnień.

| Stan | Propsy | Renderowane zachowanie |
| --- | --- | --- |
| Pierwszy odczyt lub zmiana zakresu | `loading={true}` (ma pierwszeństwo przed `refreshing`) | Ustawia `aria-busy="true"` na tabeli, renderuje etykietę `role="status"` (`loadingLabel`, domyślnie `'Loading data…'`) poza zajętym elementem tabeli, wyświetla wiersze szkieletu z `aria-hidden` oraz ukrywa poprzednie wiersze, `loadError`, `renderExpanded`, `bulkActions` i `TablePagination` (tłumiąc przedwczesne sumy `0–0 of 0`). |
| Odświeżanie tej samej autoryzowanej strony | `refreshing={true}` z potwierdzonymi `data` (`loading={false}`) | Ustawia `aria-busy="true"`, ogłasza `refreshingLabel` (domyślnie `'Refreshing data…'`, poprawnie zawijane w wąskich viewportach) poza tabelą, pozostawia bieżące wiersze i zakres widoczne w trybie tylko do odczytu, wyłącza sortowanie, zaznaczanie, nawigację klawiaturą w `TableViewport` oraz paginację (natychmiast zamykając otwarte, portalowane menu liczby wierszy na stronę poprzez `<TablePagination key={busy ? 'pending' : 'ready'}>`), ukrywa `bulkActions` i częściowy `loadError`, ustawia `inert` na `<tbody>`, przenosi fokus klawiatury z wiersza z kluczem lub rozwiniętego wiersza szczegółów z kluczem (`rowKey` lub `row.id != null` / `data-keyed`, utrzymując interaktywne wiersze przy `tabIndex={-1}` i dodając prefiks `group:` do kluczy fragmentów grup) na `TableViewport` (`[role="region"]`) oraz przywraca fokus dokładnie do tego węzła DOM po poprawnym odświeżeniu (anulując przywracanie w razie zmiany paginacji/sortowania, interakcji użytkownika lub braku wiersza), a także blokuje zdarzenia wskaźnika, kliknięcia, zmiany, wysyłania formularzy i aktywacji klawiaturą z **portali React** wewnątrz komórek lub rozwiniętych wierszy (pozostawiając aktywne `Tab` i `Escape` do przenoszenia fokusu i zamykania). |
| Odświeżanie bez użytecznych wierszy | `refreshing={true}` przy `data={[]}` | Renderuje wyłącznie status `refreshingLabel` oraz szkielety `aria-hidden`; ukrywa `emptyMessage`, `loadError`, paginację i przycisk `Previous page`. |
| Potwierdzone puste zapytanie | `data={[]}`, `total={0}`, `!loading && !refreshing`, brak `loadError` | Renderuje `<EmptyIcon />` oraz `emptyMessage` (`role="status"`), bez zakresu paginacji i ze zwykłymi, nieinteraktywnymi nagłówkami sortowania. |
| Pusta kolejna strona | `data={[]}`, `total > 0`, `!loading && !refreshing`, brak `loadError` | Ogłasza `paginationLabels.emptyPage` (domyślnie `'No rows on this page'`) i renderuje dostępny dla fokusu przycisk `Previous page` (`paginationLabels.previousPage`), gdy `page > 0`, bez mylącego zakresu. |
| Błąd odczytu | Niepusty `loadError`, `!loading && !refreshing` | Przy `data={[]}`: wyświetla `loadErrorLabels.empty` (`'Could not load this data'`) oraz szczegóły błędu, tłumi `emptyMessage` i paginację, a także pozostawia aktywny przycisk `Previous page`, gdy `page > 0`. Przy `data.length > 0`: renderuje baner ostrzegawczy (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) nad istniejącymi wierszami. |

`AdminDataTable` nie przechowuje wewnętrznej pamięci podręcznej poprzednich stron. Przekaż `viewportRef`
(`Ref<HTMLDivElement>`), aby uzyskać referencję do trwałego obszaru przewijania `TableViewport`
(z wyłączeniem paginacji) pomiędzy stanami ładowania, odświeżania, pustego wyniku i błędu —
na przykład jako `fallbackFocusRef` nakładki, gdy otwierający wiersz znika z
tabeli, podczas gdy otwarta jest szuflada szczegółów. Wewnątrz przewijanego poziomo
`TableViewport` kontrolki `:focus-visible` (`button`, `a[href]`,
`[role="button"]`), których ramka lub pierścień fokusu jest przycięty przy dowolnej poziomej krawędzi,
są przewijane w poziomie do widocznego obszaru (`behavior: 'instant'`, zarówno w LTR, jak i RTL)
bez przewijania całej strony ani ponownego przenoszenia fokusu (pomijane podczas programowego
przywracania fokusu po odświeżeniu). Pasek akcji zbiorczych używa zawijania flex z
`marginInlineEnd: 'auto'` przy liczniku zaznaczonych elementów, dzięki czemu akcje zbiorcze zawijają się poprawnie w
LTR i RTL przy szerokości `320px` i powiększeniu tekstu do 200% bez przycinania pierścieni fokusu. Kontrolka
paginacji ukrywa selektor rozmiaru strony, gdy pominięto `onPageSizeChange`,
deduplikuje aktywny `pageSize`, resetuje fokus menu przy ponownym otwarciu, zamyka otwarte
menu rozmiaru strony, jeśli przerwie je odczyt, przenosi fokus wywołany z klawiatury w paginacji
na `TableViewport` na czas stanu `busy`/`loading` oraz przywraca fokus do
odpowiedniego przycisku paginacji po załadowaniu żądanej strony (lub do przycisku
**Previous page** pustej strony, gdy kolejna strona okaże się pusta). Włączaj
`refreshing` **wyłącznie**, gdy uwierzytelniony użytkownik, uprawnienia, przestrzeń robocza,
filtry, sortowanie i numer strony pozostają bez zmian. Za każdym razem, gdy którykolwiek z tych elementów się zmieni, wyczyść
poprzednie `data`, `total`, `selectedKeys`, otwarte menu wierszy i `loadError`, ustaw
`loading={true}` oraz odrzucaj spóźnione odpowiedzi z nieaktualnych żądań.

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

`useChart` scala Twoje nadpisania z domyślnymi ustawieniami motywu Prism (kolory, linie siatki, tooltipy, czcionki). Zawsze korzystaj z niego zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność stylowania.

Samodzielny punkt wejścia `components/chart` utrzymuje wykresy poza głównym barrelem komponentów aplikacji. Biblioteka wykresów ładuje się leniwie. Liczbowe wartości wysokości rezerwują miejsce na wykres podczas ładowania; wrapper może się zmniejszać wewnątrz układów flex/grid. Tooltipy i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS. `prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączy.

W przypadku operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet czasu lokalnego/UTC. `ChartSeries` akceptuje `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` oraz `Array<{ x: string | number; y: [number, number] | null }>` (dla przedziałów `rangeBar` i `rangeArea`, podczas gdy płaska tablica `number[]` pozostaje liczbowa dla wykresów pie/donut). Używaj `null` (`y: null`) dla brakujących próbek; nie podstawiaj zera ani nie łącz długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę tabelaryczną, gdy istotne są dokładne wartości. Kontrolki wyboru powinny być zwykłymi przyciskami obsługiwanymi z klawiatury umieszczonymi poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazuje się jako **dzieci** (nie jako właściwość tablicową `slides`):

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

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie rozpakuj `getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`). Nie ma właściwości `controller`:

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

Wybierz punkt na lokalnej warstwie GeoJSON, przesuń mapę lub wyczyść zaznaczenie. Przykład działa z dołączonym workerem mapy i własnymi danymi.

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

Dodaje: kontener o stałych proporcjach przez `ratio` (brak przesunięcia układu), fallback w razie błędu (URL w `fallbackSrc` lub `ReactNode` w `fallback`), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, renderowany nawet podczas wyświetlania `fallback` lub gdy `src`/`srcSet` są puste), domyślne leniwe ładowanie (wyłączane przez `disableLazy`) oraz opcjonalny `placeholder` ładowania. (Nazwa właściwości to `ratio` — nie `aspectRatio`.) Aktualizacje źródła (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) zwiększają wewnętrzną generację renderowania, która synchronicznie ponownie montuje bazowy element `<img>` i ignoruje nieaktualne wywołania zwrotne `onLoad`/`onError` z zastąpionych żądań, co zapobiega miganiu przestarzałych pikseli podczas szybkich przejść `A → B → A`.

Dla interaktywnych powierzchni przesyłania lub zmiany awatara albo banera zaimportuj `<ImageAction>` (wraz z `Image` oraz `ImageWithDefault`) z `@omnitron-dev/prism/components/image`:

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

`ImageAction` opakowuje `<Image>` w pojedynczy dostępny element `ButtonBase` z wyśrodkowaną ikoną `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); ewentualną akcję usuwania pozostaw jako sąsiedni przycisk zamiast zagnieżdżać elementy interaktywne wewnątrz niego.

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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura dobiera rozmiar tagów proporcjonalnie do `postCount`. `variant="list"` renderuje zamiast niej listę rankingową. `onTagClick` otrzymuje pełny obiekt tagu.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszkowa |
| `heading` | `string` | — | Nagłówek strony nad ścieżką |
| `activeLast` | `boolean` | `false` | Pozostawia ostatni element klikalnym |
| `backHref` | `string` | — | Wyświetla strzałkę wstecz przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki w ścieżce okruszkowej działały po stronie klienta. Przypisz elementom nadrzędnym rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest ogłaszana przez `aria-current="page"`. Link wstecz, linki ścieżki okruszkowej oraz zwinięte linki przepełnienia wymuszają rozmiar interaktywnego celu co najmniej `24 × 24` px. Ta witryna zawiera poprawkę Prism zapewniającą czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Łączy się z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (tablicę `MenuItemDef[]`), a stanem otwarcia i elementem zakotwiczenia steruj za pomocą hooka `useMenu`. Nie ma komponentów potomnych `<MenuItem>` / `<MenuDivider>`:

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

Struktura elementu: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Do obsługi menu kontekstowego (prawy przycisk myszy) eksportowany jest również wariant `<ContextMenu>`.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu potomnego `<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczny) albo jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompaktowe karty do hubów nawigacyjnych. `<NavCard>` nawiguje za pomocą `to` + `linkComponent` (nie `href`); `icon` jest typu `ReactNode`. `<NavCardGrid>` automatycznie zawija elementy na podstawie `minTileWidth` (nie stałej liczby `columns`):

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

Kreator nawigacji w panelu bocznym. `<DashboardLayout>` korzysta z niego wewnętrznie; możesz go używać samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda zawiera opcjonalne `subheader` i tablicę `items` (stan aktywny jest automatycznie wyznaczany z routera):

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

Przekazuj bezpośrednio elementy ikon React albo przekaż tekstowe klucze ikon wraz z mapą `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (bez `render.navIcon` klucze tekstowe renderują się jako zwykły tekst).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` to jawne warianty układu.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pl" />

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami. Przekaż mu bieżącą wartość `pathname` (oraz opcjonalnie `search`) z routera; pasek kończy ładowanie, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega miganiu przy szybkich przejściach.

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

Domyślnie jest poziomy; przekaż `orientation="vertical"`, aby uzyskać stepper boczny. `StepperActions` + `useStepper` obsługują połączenie akcji dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz albo przekazać tablicę `tabs` obiektów `{ value, label, content }`, albo skomponować dzieci `<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie `value` / `label` każdego panelu i renderuje aktywny. `onChange` otrzymuje nową wartość bezpośrednio.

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

Hook `useTabs` zarządza stanem aktywnej wartości, gdy potrzebujesz go poza komponentem. Nadpisania motywu `MuiTab` w Prism stosują wewnętrzny obrys fokusu klawiatury (`outlineOffset: -4`) na `:focus-visible` / `.Mui-focusVisible`, dzięki czemu pierścienie fokusu nie są przycinane wewnątrz przewijanych pasków zakładek (`.MuiTabs-scroller`) przy obu krawędziach bez zmiany obszarów klikalnych.

Niekontrolowane zakładki wybierają włączony element. Jeśli każdy element jest wyłączony, żaden panel nie jest aktywny. Kontrolowane zakładki, których `value` brakuje lub jest wyłączone, również pozostawiają wszystkie panele wbudowane nieaktywne. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację zachowaj zaznaczenie w kontrolowanym stanie `value` i `onChange`, renderując początkową zawartość poza wyłączonym paskiem zakładek (lub przez zewnętrzny `panelId`); włączenie zakładek aktywuje wtedy to zaznaczenie. Przekaż `panelId` w `TabItem`, aby powiązać zakładkę z zewnętrznym panelem, gdy pominięto `content`, oraz ustaw `compactBelow` (`Breakpoint | number`), aby mierzyć slot flex paska zakładek (z wyłączeniem `action`) przez `ResizeObserver` i przełączać na `NativeSelect` poniżej progu — z płynnym przeniesieniem fokusu przy zmianie trybu, zachowaniem zaznaczenia bez wywoływania `onChange` oraz zmianą ról paneli na `role="region"` (zamykalne zakładki pozostają zakładkami przy każdej szerokości).

Dla indywidualnie zamykalnych zakładek ustaw `closable: true` na każdym elemencie i dostarcz `onClose(value)`. Ikona zamykania jest częścią tej zakładki, a klawisz **Delete** zgłasza żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie przycisku zamykania nie wybiera nieaktywnej zakładki. `closeDisabled` zawiesza możliwość zamknięcia, zachowując możliwość wyboru; `closeLabel` dostarcza zlokalizowaną dostępną nazwę. Te same opcje działają na elementach potomnych `TabPanel`. Zamknięcie jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie, a także za wybór w trybie kontrolowanym. Po usunięciu fokus przenosi się na następną dostępną zakładkę albo na poprzednią przy zamknięciu ostatniej — tylko jeśli fokus pozostał na zamykanej zakładce lub na `document.body`. Przeniesienie fokusu w inne miejsce (lub anulowanie odroczonego zamknięcia) anuluje oczekujące przywrócenie fokusu zakładki, dzięki czemu późniejsze usunięcie nigdy nie przejmie fokusu. Gdy wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na kontrolkę tworzenia lub inną logiczną kolejną akcję. Domyślne zakładki pozostają niezamykalne.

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

Opakuj zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma gotowego widżetu nawigacyjnego typu `<ScrollSpy items={…}>`:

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

Przewija okno z powrotem na górę za każdym razem, gdy zmienia się trasa — przekaż bieżące `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(To resetuje przewijanie podczas nawigacji — nie jest to pływający przycisk „przewiń na górę”. Do tego celu służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Spójne w różnych przeglądarkach stylowanie natywnego przewijania. Przy precyzyjnym wskaźniku uchwyt jest przezroczysty w stanie bezczynności i pojawia się po najechaniu na kontener lub po przeniesieniu do niego fokusu klawiatury. Widoczność nie zmienia rozmiaru obszaru przewijania. Obsługa dotykowa i tryb forced-colors utrzymują widoczność natywnych kontrolek.

`autoHide` jest domyślnie ustawione na `true`; ustaw `autoHide={false}`, aby uchwyt był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przy zachowaniu przewijania. Wspólna baza stylów CSS zapewnia zagnieżdżonym obszarom przepełnienia to samo zachowanie.

## Pola wejściowe i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól formularza zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje
wartość z otaczającego `FormProvider` biblioteki react-hook-form według `name`:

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

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o:

| Prop | Typ | Uwagi |
| ---- | --- | ----- |
| `name` | `string` | Mapuje się na pole w react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy owiniesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu
Zod trafiają do pól (z obsługą i18n); `rules` nadpisuje je dla konkretnego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielka etykieta statusu lub kategorii (nie jest to element HTML `<label>`
formularza). Używaj `color` + `variant` dla plakietek statusu; `StatusLabel` i
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne
warianty to `soft` (domyślny), `filled`, `outlined` i `inverted`. Kolorowe
etykiety typu soft mierzą kontrast względem swojego półprzezroczystego
wypełnienia złożonego na powierzchni paper motywu, a nie względem samego koloru
paper. Dobierają ton o kontraście co najmniej 4,5:1 dla małego tekstu,
korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism. Obsługuje to
również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety w
wariancie inverted używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem.
Zwykłe palety MUI bez odpowiedniego tonu lub kolory marki, które może rozwiązać
dopiero przeglądarka, wracają do koloru tekstu semantycznego. Właściwość `sx`
może nadpisać wygląd; przy zmianie koloru powierzchni lub tekstu sprawdź
uzyskany kontrast. Oprócz koloru podawaj także tekstowy opis stanu i używaj
czytelnych rozmiarów tekstu wewnątrz skalowanych wizualizacji.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="pl" />

Pole wyszukiwania z debounce i przyciskiem czyszczenia:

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

Gdy `debounce > 0`, `onChange` wywołuje się po tylu ms od
zakończenia wpisywania przez użytkownika (otrzymuje surowy ciąg znaków) —
oszczędza to podpinania `useDebounce` w każdym miejscu użycia. Przycisk
czyszczenia jest wbudowany. `aria-label` nadaje nazwę polu niezależnie od jego
placeholdera; `clearTooltip` nadaje nazwę przyciskowi czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane hookiem
`useDateRangePicker` — przekaż do niego wartość zwracaną przez hook za pomocą
operatora spread (daty są wartościami Day.js):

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
`translations`, aby zlokalizować okno dialogowe (w tym `loading`, `loadError` i
`retry` dla ładowanego na żądanie pakietu `@mui/x-date-pickers`, który pobiera
się przy pierwszym otwarciu okna — klawisz Escape i przycisk Anuluj pozostają
aktywne podczas ładowania, Zastosuj czeka na załadowanie i walidację pól, a błąd
ładowania wyświetla baner `role="alert"` z przyciskiem Ponów próbę).
Eksportowany jest również komponent `<DateRangeInput>` (dwupolowy formularz
liniowy otwierający okno dialogowe po naciśnięciu Enter lub Spacji i
synchronizujący zewnętrzne aktualizacje `startDate`/`endDate` nawet w trakcie
ładowania).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do wprowadzania czasu trwania (TTL, limity czasu). Wartością jest czas trwania
**w sekundach** (`null` = bezterminowo / na stałe):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` otrzymuje wartość `number | null` (w sekundach). Niestandardowe
wartości wymagają liczby całkowitej z zakresu `1..9999` (`/^\d+$/`); puste,
zerowe, ujemne, dziesiętne, w notacji naukowej lub wykraczające poza zakres
wersje robocze pozostają nieprawidłowe i nie emitują `onChange` — ani utrata
fokusu, ani zmiana jednostki czasu nie przywraca nieaktualnej poprawnej
wartości. Nieprawidłowe wersje robocze wyświetlają widoczny komunikat
`role="alert"` powiązany przez `aria-describedby`, ustawiają natywną walidację
ograniczeń przez `setCustomValidity` (blokując wysłanie formularza klawiszem
`Enter`) oraz synchronicznie powiadamiają
`onValidityChange?: (valid: boolean) => void`, dzięki czemu nadrzędne formularze
i okna dialogowe mogą wyłączyć potwierdzanie, gdy wartość wynosi `false`.
Odesłane z powrotem aktualizacje rodzica utrzymują tryb niestandardowy w stanie
edytowalnym, nawet gdy liczba sekund odpowiada presetowi, natomiast zewnętrzna
zmiana `value` zastępuje wersję roboczą bez zaokrąglania niereprezentowalnych
wartości (na przykład `1.5` godziny wyświetla `1.5` i zgłasza
`onValidityChange(false)`, dopóki wartość nie zostanie poprawiona lub zastąpiona
presetem).

Selektor jednostki wykorzystuje resetujący fokus komponent `Select` z Prism
(dzięki czemu anulowanie klawiszem `Escape` i ponowne otwarcie przywraca
wędrujący fokus do aktywnej opcji), grupa presetów ma
`aria-label={labels?.title ?? 'Duration'}`, a zawijanie flex oparte na
jednostkach `rem` zapobiega przycinaniu kontrolek przy szerokości `320px` i
powiększeniu tekstu do 200%. Przekaż `labels` (`DurationPickerLabels`), aby
zlokalizować podpisy presetów (`presets`), etykiety jednostek niestandardowych
(`hours`, `days`, `weeks`, `months`), nazwy pól dla czytników ekranu (`amount`,
`unit`) oraz komunikat walidacji (`invalidAmount`, domyślnie
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów ISO 3166 z flagami i wyszukiwarką. Jest
**wolna od zasobów** — konsument dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc` rozwiązującą adres flagi); Prism nie dołącza
żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i zmiana to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do
odczytu. Właściwość `toolbar` przyjmuje **preset** (`'full' | 'standard' |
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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowny zapis
lub podglądy należy opóźniać za pomocą debounce w hoście, a nie w głównym szkicu
dokumentu. Wyłączone elementy paska narzędzi przekazują `disabled` bezpośrednio
do `ButtonBase`, dzięki czemu niedostępne polecenia są pomijane w nawigacji
klawiszem Tab i nie mogą zostać aktywowane; `useToolbarState` wylicza `canUndo`
i `canRedo` niezależnie, więc pusty stos cofania nigdy nie wyłącza ponawiania.

Aby zmniejszyć rozmiar pakietów, gdy trasa nie wymaga kolorowania składni ani
edycji:

- Importuj `Editor` z `@omnitron-dev/prism/components/editor/plain`, aby uzyskać
  te same presety paska narzędzi oraz zwykłe edytowalne bloki kodu (z
  zachowaniem atrybutu języka bloku kodu) bez dołączania gramatyk lowlight ani
  selektora języka.
- Importuj `TipTapRenderer` i `registerTipTapNode` z
  `@omnitron-dev/prism/components/tiptap-renderer` do wyświetlania tylko do
  odczytu bez pobierania zależności edytora.

Formatem zapisu jest dokument JSON TipTap — przenośny między trybem edycji i
podglądu, indeksowalny pod kątem wyszukiwania pełnotekstowego i bezpieczniejszy
niż surowy HTML. (Eksportowany renderer nazywa się `TipTapRenderer` — zwróć
uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia do wyświetlania zapisanych dokumentów TipTap,
Markdown lub HTML. Zaimportuj arkusz stylów jednokrotnie w punkcie wejścia
aplikacji, jeśli treść zawiera kolorowany kod. Renderer wybiera format na
podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent `Link`
świadomy routera, aby linki wewnętrzne były obsługiwane po stronie klienta).

Gdy renderujesz Markdown i sanityzowany HTML bez gramatyk do kolorowania
składni, zaimportuj `MarkdownView` (wraz z `MarkdownProps`) z
`@omnitron-dev/prism/components/markdown-view` — uruchamia on potok `rehypeRaw`
→ `rehypeSanitize` → niestandardowe `rehypePlugins` i obsługuje
`embeddedMedia="text"` oraz opcjonalne `math` (leniwie ładując KaTeX wraz z
`@omnitron-dev/prism/components/research/styles.css` dla `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` i bloków kodu `math`/`latex`/`tex`, chroniąc jednocześnie
wartości walutowe takie jak `\$5` i kopiując czysty TeX do schowka) z
pominięciem `rehype-highlight` (`Markdown` w `content-renderer` opakowuje
`MarkdownView` w kolorowanie składni i współdzieli tę samą właściwość `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia za pomocą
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

Każda akcja ma postać `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Dopasowuje rozmycie (fuzzy) po tytule i słowach
kluczowych; nawigacja strzałkami + Enter; Esc zamyka. Przekaż `open` /
`onOpenChange`, aby użyć trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Stan jest
scentralizowany: deklarujesz `filters` (tablicę `FilterConfig[]`), przechowujesz
pojedynczy obiekt `values` i aktualizujesz go przez jedno `onChange`:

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

Każdy filtr ma postać `{ key, type, label, options?, … }`. Moduł eksportuje
również `AdminDataTable`, `StatusChip` i `AmountCell` dla widoków tabel
administracyjnych (możesz też zaimportować samo `AdminDataTable` z
`@omnitron-dev/prism/components/admin-filters/admin-data-table` oraz samo
`StatusChip` z `@omnitron-dev/prism/components/admin-filters/status-chip`, aby
nie wciągać całego paska filtrów i zbiorczego eksportu ikon do chunka trasy).
Przekaż `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) do
`AdminDataTable`, aby zlokalizować pola wyboru wierszy oraz komunikaty o
zaznaczeniu. (Eksport `<AdminFilters>` nie istnieje, podobnie jak wbudowane
zapisywanie widoku.) Kontrolki zawijają się w obrębie dostępnej szerokości.
Filtr `search` rozciąga się, aby wykorzystać wolne miejsce; kontrolki list
rozwijanych i zakresów kurczą się, zanim mogłyby wyjść poza kontener. Używaj
jednego pola wyszukiwania z debounce na pasek narzędzi — oczekujące edycje z
debounce są powiązane ze swoim `searchKey`, więc przełączenie pola wyszukiwania,
otrzymanie zewnętrznych aktualizacji `values` lub wywołanie resetu natychmiast
anuluje nieaktualne oczekujące edycje, odesłane aktualizacje nie naruszają
nowszych naciśnięć klawiszy, a wywołanie łączy najnowsze wartości filtrów innych
niż wyszukiwanie bez restartowania timera debounce przy niezwiązanych
renderowaniach filtrów.

Zakresy dat przechowują `<key>From` i `<key>To`; zakresy liczbowe przechowują
`<key>Min` i `<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym
wywołaniu `onChange`, zachowując pozostałe wartości filtrów. Przekaż
`dateRangeTranslations` i `dateRangePickerTranslations` do `<FilterToolbar>`,
aby zlokalizować pola `date-range` i wyskakujące okna kalendarza; `placeholder`
ustawiony w konkretnym wpisie `date-range` nadpisuje wspólny placeholder zakresu
dat. Chipy przełączające typu `boolean` udostępniają `aria-pressed` i zawijają
się estetycznie przez `multilineChipSx` (`minHeight: '2rem'`), natomiast filtry
`number-range` renderują semantyczny `<fieldset>`/`<legend>` z automatycznie
dopasowującą się siatką (auto-fit) pól `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`), które pozostają czytelne przy szerokości `320px` i
powiększeniu tekstu do 200%. Częściowy zakres, w tym liczbowe zero, jest
traktowany jako aktywny i można go zresetować. `onReset` pozwala hostowi
przywrócić własne wartości domyślne.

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

Użyj `width` dla kotwic lewej/prawej oraz `height` dla górnej/dolnej
(nie ma predefiniowanej właściwości `size`). Warianty dostępne poprzez właściwość `variant`:
- `temporary` (domyślny) — nakłada się na treść i zamyka po kliknięciu tła
- `persistent` — przesuwa treść
- `permanent` — zawsze widoczny

Tymczasowe panele boczne automatycznie ustawiają `aria-labelledby` na widoczny
nagłówek `title`, chyba że przekażesz `PaperProps['aria-label']` lub
`PaperProps['aria-labelledby']`. Przekaż `closeLabel` (domyślnie `'Close drawer'`), aby
zlokalizować przycisk zamknięcia nagłówka o rozmiarze `44×44`; wartość
`transitionDuration={0}` jest stosowana automatycznie, gdy aktywna jest preferencja
`prefers-reduced-motion: reduce`. Przekaż `returnFocusRef` i `fallbackFocusRef`
(pojedynczą referencję lub uporządkowaną tablicę referencji, np.
`[viewportRef, searchRef]`), aby przekazać przywracanie fokusu przy zamykaniu do
`useOverlayFocusReturn`, który przed wyborem pierwszego widocznego celu sprawdza
widoczność względem `visualViewport`, przycinających przodków z przewijaniem oraz
nakładających się elementów równorzędnych.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Wrapper treści w układzie pionowego stosu (spójny odstęp `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani nawigacją okruszkową —
umieść nad nim `<Breadcrumbs>` i nagłówek lub użyj gotowego układu. Do nawigacji
okruszkowej użyj samodzielnego komponentu `<Breadcrumbs>` (opisanego powyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków w obrębie bieżącej
strony. Nadaj każdej stronie stabilny identyfikator i `href`, aby można ją było
otworzyć w nowej karcie. Przekaż identyfikator bieżącej strony jako `activeId`.
Dla rozdziału, który jedynie grupuje tematy, przekaż `children` i pomiń `href`.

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
inicjalizator dla bieżącej strony. Niestandardowy indeks może korzystać z tego
samego zachowania. Umieść jego element główny **wewnątrz** przewijanego `nav` lub
`aside`. Użyj stabilnego tytułu oraz identyfikatora pierwszego elementu po stronie
serwera i klienta.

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

Lumen zbiera jeden inicjalizator na dokument. Respektuje fokus klawiatury,
cele fragmentów w obrębie panelu bocznego oraz ręczne przewijanie przez czytelnika.
Hook serwerowy zwraca pusty obiekt bez zbierającego renderera lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach link do bieżącej strony pozostaje oznaczony
i działający.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu potomnego `<Accordion.Item>`). Domyślnie otwarty może być jeden panel;
przekaż `multiple`, aby pozwolić na jednoczesne otwarcie kilku paneli:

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
Eksportowany jest również wygodny wrapper `<SimpleAccordion>` — przypisuje on
deterministyczne atrybuty `id` i `aria-controls` oparte na `useId()` do
`AccordionSummary`, zachowując jednocześnie zewnętrzny identyfikator `id` dla
linków bezpośrednich w trakcie SSR i hydracji.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z animowanym
gradientowym obramowaniem — oraz `MotionLazy`, provider, który leniwie ładuje
funkcje framer-motion (nie ma ogólnego wrappera wejściowego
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

Osadza SVG bezpośrednio w dokumencie i nadaje mu kolor za pomocą maski CSS
(domyślnie używa `currentColor` — przekaż dowolny kolor CSS, np. token motywu
poprzez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala to barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowany panel ustawień aplikacji (tryb motywu, układ, zestaw kolorów).
Owiń aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>` raz i otwieraj
go za pomocą hooka `useSettingsDrawer` — nie istnieje pojedynczy komponent
`<Settings>` z właściwościami `open`/`onClose`:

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

Stan jest przechowywany w magazynie ustawień Prism (`useSettingsStore` z
`@omnitron-dev/prism/state`) i utrwalany w localStorage. Przekaż `labels` do
`<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`,
`mode`, `colorMode`, `light`, `dark`, `system`), aby zlokalizować nagłówek panelu
(powiązany z `aria-labelledby` elementu Paper), elementy sterujące oraz nazwy
trybów motywu.

### Lista zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje kanał zmian (nie ma pojedynczego komponentu `<Changelog>` — zbuduj
`<ChangelogTimeline>` z elementów potomnych `<ChangelogEntry>`):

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

- **Obsługę fokusu** — `useFocusTrap` w oknach modalnych i panelach bocznych oraz
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) przy zamykaniu.
- **Nawigację klawiaturą** — pełną obsługę dla menu, kart, stepperów,
  palety poleceń i galerii lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — helper stylów `srOnly`, komponent `SkipLink`
  oraz `announceToScreenReader` (`@omnitron-dev/prism/core`) dla przycisków
  z samą ikoną i wskaźników stanu.
- **Ograniczenie ruchu** — animacje respektują preferencję `prefers-reduced-motion`.

Przyciski, pola wejściowe i listy wyboru dziedziczą podstawy dostępności z MUI v9,
które domyślnie spełniają wymagania WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez standardową
właściwość `ref`. React 19 przekazuje `ref` bezpośrednio przez props — nie ma
**żadnego wrappera `forwardRef`**, a miejsca wywołania po stronie konsumenta
również nie wymagają `React.forwardRef`.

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

Komponenty udostępniające uchwyt imperatywny dołączają typ uchwytu poprzez pole
`ref?: Ref<HandleType>` w swoim interfejsie props — taka sama wygoda wywołania,
bez konieczności stosowania `useImperativeHandle` po stronie konsumenta.

## Właściwości slotów w MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`, `<Autocomplete>`, …)
Prism reeksportuje API `slotProps` z MUI v9. Starsze formy `InputProps={…}` /
`InputLabelProps={…}` / `MenuProps={…}` nadal działają dla wstecznej zgodności,
ale w trybie deweloperskim MUI v9 emitują ostrzeżenie o wycofaniu — podczas
aktualizacji kolejnych miejsc użycia migruj je do `slotProps={{ input: { … } }}` itp.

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

Dla poniższych kontrolek używaj głównego modułu zbiorczego komponentów.
[Indeks pakietu](../../reference/api-index.mdx) wymienia dedykowane punkty wejścia
dla większych funkcji, takich jak mapa i edytor badań.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Te elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały dotąd
własnego wpisu w tym katalogu. Zostały wymienione z rzeczywistymi sygnaturami
zamiast wymyślonych przykładów — brakowało jedynie informacji o ich istnieniu.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, dzięki czemu **obsługuje zmienne wysokości**, a wiersz może się rozwijać bez zaburzania przewijania. Utrzymuj stabilną funkcję `getKey` i przekazuj nową tablicę `items` przy zmianie kolejności, aby zapisane w pamięci podręcznej pomiary wierszy przetrwały przewijanie i niepowiązane ponowne renderowania rodzica. Ustaw `maxHeight`, gdy rodzic nie ma ograniczonej wysokości, np. wewnątrz okna Dialog (stosuje `contain: 'content'` zamiast `'strict'`, dzięki czemu obszary widoku o automatycznej wysokości pozostają widoczne). `onEndReached` mierzy rzeczywistą odległość przewijania względem `loadMoreThreshold` i uruchamia się raz na przekroczenie progu (oraz ponownie, jeśli dopisany koniec listy pozostaje w zasięgu) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Owija każde bezpośrednie dziecko w komórkę siatki |
| `ContentRoot` | stylowany `div` | Kontener typograficzny, w którym renderer treści wyświetla zawartość |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentacji](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (w `@omnitron-dev/prism/components` i `content-renderer`) dodaje podświetlanie składni; `MarkdownView` jest eksportowany **wyłącznie** z `@omnitron-dev/prism/components/markdown-view` (nie z `@omnitron-dev/prism/components`) i renderuje sanityzowany Markdown + HTML bez gramatyk podświetlania; oba akceptują `math` dla leniwego KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu bez ładowania całego zbioru danych selektora (samodzielna podścieżka `@omnitron-dev/prism/components/emoji`; stan błędu ładowania SVG Twemoji pozostaje odizolowany dla każdego glifu `native`) |
| `FlagIcon` | `{ code, … }` | Flaga kraju używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który w razie błędu ładowania źródła wyświetla ikonę zastępczą |

### Komunikaty i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert w strumieniu treści zamiast na krawędzi strony. Zasady dotyczące błędów formularzy opisano w sekcji [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla powierzchni, nad którymi nie ma `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, dla którego zbudowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i są opisane powyżej. Części, z których zostały zbudowane
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`,
`NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są eksportowane,
aby projekt mógł zbudować układ nawigacji nieobjęty przez cztery gotowe presety.
Sięgaj po nie tylko w takiej sytuacji; gotowe presety zapewniają właściwą obsługę
dostępności.

### W innych sekcjach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają własną stronę:
[Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w sekcji
[Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania Markdown → typowany dokument → React z zachowaniem źródła (oraz eksportuje samodzielny komponent `ResearchDiagram` obsługujący opcję `embeddedMedia?: 'inline' | 'text'`, która dopuszcza ścisłe diagramy przepływu oparte wyłącznie na tekście przed załadowaniem Mermaid, pozostawiając silniki inne niż Mermaid jako bloki źródłowe). Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Moduł obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, karty, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków i diagnostykę; atrybuty węzłów zachowują pozycje w źródle.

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

Użyj `$...$` / `$$...$$` dla zapisu matematycznego, bloku kodu `mermaid` dla diagramów oraz bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonym `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do aplikacji hosta, z jawną wersjonowaną walidacją właściwości (props). Źródło nie może importować kodu JavaScript, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu osobno, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia również właściwości `nodeRenderers` i `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, podczas gdy `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML i nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; składnia Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym (trust) oraz limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wygenerowane SVG podlega sanityzacji i jest wyświetlane jako odizolowany obraz SVG, co zachowuje style układu bez wstawiania do strony kodu CSS kontrolowanego przez dokument. Aktywne elementy i linki są usuwane; granica obrazu w przeglądarce wyłącza skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowane do swojej naturalnej szerokości, a na wąskich ekranach zmniejszają się do 75% przed pojawieniem się przewijania poziomego; niestandardowe renderery mogą ponownie użyć funkcji `diagramMediaStyle(viewBox, fit)` i `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"`, renderując treści korzystające z jawnych kotwic nagłówków `{#id}`, linków do fragmentów z przestrzenią nazw oraz bloków uwag w stylu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, zagnieżdżonych bloków uwag z dodatkowymi dwukropkami, dosłownych niesparowanych znaczników otwierających, nienaruszonych ograniczników bloków wewnątrz kodu/matematyki/surowego HTML oraz bloków uwag bezpośrednio po kompletnym komentarzu HTML lub prostym sparowanym tagu `<div>`). W przypadku renderowania niezaufanych lub prywatnych wiadomości komponenty `Markdown` z `@omnitron-dev/prism/components/content-renderer` oraz `MarkdownView` z `@omnitron-dev/prism/components/markdown-view` obsługują parametr `embeddedMedia="text"`, który wyświetla opisy obrazów, pozostawiając zwykłe linki klikalnymi. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do aplikacji hosta muszą niezależnie przestrzegać jej zasad dostępności, zasobów, sieci i uprawnień. Ten renderer odpowiada za warstwę prezentacji, a nie za weryfikację dowodów ani dziedzinową semantykę dowodową. Aplikacja hosta jest właścicielem niezmiennej tożsamości rewizji, weryfikacji skrótów (digest), autoryzacji i publikacji. Nieznane lub błędne bloki zachowują źródło zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Blokowy edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam
kontrakt dla języka Markdown, zapisu matematycznego, diagramów i widżetów co `ResearchDocument`.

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

Właściwość `initialSource` ma charakter wyłącznie początkowy — nie jest ciągiem
kontrolowanym przy każdym naciśnięciu klawisza. Przy wczytywaniu kolejnego wydania
lub jawnym uzgadnianiu konfliktu zastąp wartość React `key`. Wywołanie zwrotne
`onChange` otrzymuje synchroniczny, niezmienny obiekt `ResearchSnapshot` (`format`,
`blocks`, `getSource()`); operacja zapisu nie musi czekać na opóźnioną aktualizację
(debounce). Zapisuj zwrócony kod Markdown, a nie wewnętrzny format JSON ProseMirror.
Aplikacja hosta odpowiada za rewizje, autoryzację, żądania zapisu, obsługę konfliktów
oraz współpracę.

| Prop | Przeznaczenie |
| ---- | ------- |
| `initialSource` | Początkowy Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w referencji (ref), aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | Metody `getSnapshot()`, `focus()` oraz `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i powierzchnię edytowalną. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Etykiety elementów sterujących edytora oraz współdzielonego podglądu naukowego. |
| `widgets` | Jawny, lokalny rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez aplikację hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines sterowania blokiem (domyślnie `true`). Po ukryciu skróty klawiaturowe pozostają dostępne. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy,
listy zadań, kod, równania śródwierszowe oraz zwykłe tabele GFM mają edytowalną
strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana
składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym
źródła. Kontekstowy margines udostępnia opcję wstawiania oraz menu bloku przy bloku
wskazanym kursorem lub zaznaczonym. Przeciągnij uchwyt, aby zmienić kolejność; na
urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + strzałka w górę/w dół
przenosi bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą
transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory
oraz zachowują kursor wewnątrz przeniesionego akapitu. Każda pojedyncza operacja na
bloku stanowi niezależny krok cofania, oddzielony od sąsiedniego wpisywania tekstu.
Etykiety `blockMenu` i `dragBlock` można lokalizować. Dla całego dokumentu montowany
jest tylko jeden margines; treści naukowe nie są kopiowane do drugiego edytowalnego
drzewa DOM. Edycja całego dokumentu oraz źródła bloku to jawne operacje. Przełączenie
w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji.
Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są odrzucane,
a nie po cichu spłaszczane czy obcinane; jeśli filtr ProseMirror odrzuci transakcję
edycji dokumentu, źródła bloku lub linku, edytor zgłasza `source_rejected` i pozostawia
okno dialogowe otwarte z nienaruszonymi danymi użytkownika.

Nienaruszone bloki zachowują oryginalne zakończenia wierszy i składnię. Edytowane
obsługiwane bloki są serializowane z zastosowaniem znaków ucieczki (escaping) Markdown.
**Nie** oznacza to jednak gwarancji dokładnego zachowania bajtów po każdej edycji:
transfer HTML przez schowek może kanonizować zwykły kod Markdown. Atomowe formuły,
nieprzezroczyste źródła naukowe i obsługiwane formatowanie zostają zachowane. Linki
referencyjne, tabele z wyrównaniem i nieznane konstrukcje pozostają blokami źródłowymi
zamiast ulegać destrukcyjnemu przybliżaniu. Sesyjne identyfikatory bloków nie są
stabilnymi identyfikatorami publikacji ani cytowań; niezmienną tożsamość wydania oraz
lokalizatory źródeł przechowuj w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React nie
renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja
niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror.
Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym
do wielkości dokumentu, a widoki węzłów React również generują narzut. Mierz
opóźnienie wprowadzania danych w przeglądarce niezależnie od parsowania i serializacji;
nie ma gwarancji stałego czasu edycji ani obsługi dokumentów o dowolnym rozmiarze.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model
danych jest niezależny od współrzędnych węzłów React Flow. Relacja stanowi
pełnoprawny węzeł z uporządkowanymi, nazwanymi wystąpieniami wejściowymi i
wyjściowymi; nie jest spłaszczana do niepowiązanych krawędzi między parami węzłów.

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

Komponent nie poświadcza prawdziwości relacji. Aplikacja hosta określa, czy
reprezentuje ona cytowanie, hipotezę, wyprowadzenie czy inny rodzaj relacji.
Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są
dozwolone. Walidacja danych wejściowych odrzuca zduplikowane identyfikatory
oraz wiszące referencje. Identyfikatory encji i relacji mają niezależne
przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------- |
| `data` | Obiekt `KnowledgeGraphData` zawierający encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji łącznie; domyślnie 300. |
| `labels` | Zlokalizowane etykiety kontrolek, instrukcji oraz diagnostyki. |
| `onSelect` | Wybór encji lub relacji, w tym czyszczenie zaznaczenia. |
| `layout` | Współrzędne dostarczone przez aplikację hosta dla obiektu `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor aplikacji hosta dla zaznaczonego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Przycisk rozwijania otwiera dostępny pełnoekranowy obszar roboczy, którego okno dialogowe pobiera dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` i `labels.collapse` lokalizują te elementy sterujące). Kontrolki indeksu dostępne z klawiatury oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie informuje o pominiętych relacjach. Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku relacji. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie jest kontrolą dostępu, limitem przechowywania ani zamiennikiem paginacji po stronie serwera. Domyślna siatka to deterministyczny układ początkowy, a nie porządek przyczynowy. Przy dostarczaniu współrzędnych użyj `entityNodeId` i `relationNodeId`.

Etykiety ról współdzielą jedną warstwę rozmieszczania opartą na pomiarach. Każde
uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym w przypadku
powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija
długie nazwy ról i umieszcza pola z dala od innych etykiet oraz węzłów. Przesunięte
etykiety mają wykropkowaną linię odniesienia prowadzącą do środka ich własnej ścieżki.
Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje układu
globalnie minimalnego ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie przy każdej zmianie ścieżek, tekstu, czcionek
lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię
świata. Kontrolka dopasowania uwzględnia etykiety wykraczające poza granice węzłów;
kolejne edycje zachowują widok ustawiony przez użytkownika. Wszystkie dopuszczone
krawędzie pozostają zamontowane, dzięki czemu odrzucanie elementów poza widocznym
obszarem (viewport culling) nie może po cichu usunąć ról ani zmienić ich położenia.
Parametr `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz
linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny
indeks pozostaje alternatywą obsługiwaną z klawiatury. Do obsługi wielopoziomowej
nawigacji po sąsiedztwach (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) z zachowaniem fokusu służy `useKnowledgeNavigation` z
`@omnitron-dev/prism/components/knowledge-graph`.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając
wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote udostępnia
gotowy model pracy blokowej na ProseMirror; Lexical dostarcza inny system
stanu edytora i wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill oferują
odmienne kontrakty integracyjne. Żadne z tych rozwiązań nie jest automatycznie
szybsze przy tym obciążeniu. Wybrane podejście utrzymuje należący do hosta
projekt MUI w Prism, zachowanie Markdown oraz renderowanie naukowe w ramach
jednego kontraktu.
[Wskazówki wydajnościowe](https://tiptap.dev/docs/guides/performance) dla Tiptap
wpłynęły na projekt subskrypcji transakcji oraz izolowanego renderowania w
React.

React Flow służy do tworzenia interaktywnych diagramów relacji umożliwiających
inspekcję. Jego
[wskazówki wydajnościowe](https://reactflow.dev/learn/advanced-use/performance)
wyznaczają podejście do stabilnych komponentów węzłów, zmemoizowanych projekcji
oraz ograniczonych widoków. Renderery oparte na Canvas lub WebGL, takie jak
Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie hosta dla
zagregowanych przeglądów po zmierzeniu rzeczywistej skali. Obecny komponent nie
jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania
semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry
rozszerzeń należące do aplikacji; żaden z nich nie wymaga konkretnego backendu
dziedzinowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs zbudowany na
otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Notion od
Tiptap. Styl interakcji blokowej nie jest formatem przechowywania ani modelem
dowodów. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków,
wersje robocze offline, dziedzinowe polecenia semantyczne oraz weryfikacja
dowodów wymagają jawnych protokołów po stronie hosta i nie wynikają z samych
elementów sterujących blokami. Zestaw testów akceptacyjnych w przeglądarce
obejmuje rzeczywiste przeciąganie, przenoszenie za pomocą klawiatury, wąskie
ciemne układy, dostępność oraz dokładne migawki zserializowanego źródła.
Osobna próbka pisania obejmująca 2000 bloków rejestruje czasy od zdarzenia
beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie
rzeczywiste pomiary INP w środowisku użytkowników ani twierdzenie, że jest to
najszybszy edytor.

### Dodatkowe eksportowane komponenty {#additional-exported-components}

| Komponent / funkcja pomocnicza | Punkt wejścia | Przeznaczenie |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Selektor emoji z wyszukiwaniem (zbiór danych ~80 kB po kompresji gz; importuj przez dedykowaną podścieżkę, aby ograniczyć go do konkretnej trasy) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Renderer pojedynczego glifu emoji bez katalogu wyszukiwania selektora |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sanityzowany renderer Markdown + HTML bez gramatyk kolorowania składni (obsługuje `math` dla leniwie ładowanego KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Obrazy z zachowaniem proporcji oraz dostępne przyciski akcji dla awatarów i banerów (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Wyizolowane pola formularza do przesyłania plików bez selektorów daty/czasu ani paczek edytora |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Wielokrotnego użytku style mobilnego panelu dolnego (bottom sheet) poniżej progu `sm` dla `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Opcjonalny helper stylów dla chipów umożliwiający zawijanie długich etykiet bez spacji przy zachowaniu pełnego rozmiaru ikon i kontrolek usuwania |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Samodzielny blok diagramu Mermaid z listą dozwolonych tekstowych schematów blokowych `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Układ nienachodzących na siebie etykiet mapy według priorytetu wokół elementów sterujących MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Strukturalny widok TipTap tylko do odczytu bez zależności edytora |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Dostępna tabela porównań liczbowych ze wspólnym zakresem i rozróżnialnymi kształtami SVG |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Dostępny pasek paginacji z nieprzezroczystym kursorem (`first`, `previous`, `next`, `pending`, `labels`, `status`) zachowujący fokus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Niezależne od środowiska serwerowego funkcje pomocnicze do dokładnego formatowania liczb dziesiętnych i kwot monet (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Niezależna od środowiska serwerowego fabryka monitora aktualizacji bez zależności React i MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Poziomy pas elementów z przyciąganiem przewijania CSS (scroll-snap), responsywnym `itemWidth` i strzałkami przewijania reagującymi na najechanie kursorem |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Uwzględniający ustawienia regionalne chip statusu odliczania przechodzący przez stany `later` → `soon` → `urgent` → `overdue` z podpowiedzią `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Zwijany slot treści w wariantach `tile`/`banner`/`compact` ze stanem ładowania zachowującym układ |
| `useAccordion` | `@omnitron-dev/prism/components` | Funkcja pomocnicza do obsługi kontrolowanego i niekontrolowanego stanu akordeonu |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Imperatywny wyzwalacz granicy błędów oraz funkcje pomocnicze do parsowania ramek stosu |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Wtyczka spoilerów dla Markdown oraz funkcje pomocnicze konwersji HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Konfigurowalne prymitywy i rozszerzenia paska narzędzi TipTap |

## Importy komponentów opt-in {#opt-in-component-imports}

Console importuje swoje komponenty przez dedykowane punkty wejścia pakietu. Każdy wpis zawiera zarówno kod JavaScript, jak i deklaracje typów w publikowanej kompilacji, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień zwrotnych i tabel danych bez ładowania map ani edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (plus dedykowane podścieżki arkuszy stylów `*/styles.css` dla `content-renderer`, `knowledge-graph`, `map`, `research` i `research-editor`).

Używaj `@omnitron-dev/prism/core` (lub `@omnitron-dev/prism/core/ltr` w aplikacjach o stałym układzie LTR bez `stylis-plugin-rtl`) dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/ui` dla lekkich prymitywów MUI v9 oraz `PrismDatePicker`, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu (stores), `@omnitron-dev/prism/netron` dla RPC i strażników uwierzytelniania (auth guards) oraz niezależnych od serwera `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`, gdy chcesz uniknąć zależności klienckiego UI. Główny plik barrel pozostaje kompatybilny, jednak importy opt-in dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozyty zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki aplikacji
- [Formularze](./forms.md) — `<Field>` i formularze oparte na schematach
- [Katalog hooków](./hooks-catalog.md) — wszystkie 55 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
