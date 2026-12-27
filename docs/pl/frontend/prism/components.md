---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby podejrzeć kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna również przy wyłączonej obsłudze JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Prezentacja danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozplanowanie strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Złożenie przestrzeni roboczej dokumentu | [Układ dokumentu](#doclayout) lub [przestrzenie robocze analizy](./research.md) |

Użyj [bloków](./blocks.md), aby zbudować kompletne sekcje ekranu.
Przed integracją komponentu sprawdź [importy](#per-component-subpaths) oraz
[obsługę klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład uruchamia się w poprawnym stanie. Wybierz **Pokaż błąd walidacji**, aby sprawdzić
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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Określa ikonę i kolor |
| `title` | `ReactNode` | — | Pogrubiony wiersz nagłówkowy |
| `onClose` | `() => void` | — | Renderuje przycisk zamykania |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczane) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamykania |

**`<FormAlert>`** to kanoniczna powierzchnia dla błędów formularzy wyświetlanych
**w linii** — powiadomienia typu toast/snackbar są zarezerwowane dla ulotnych zdarzeń
w tle. Domyślnie używa `severity="error"`; komunikat przekazuje się jako
**children** (nie ma propa `error`). Połącz z `react-hook-form`:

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

Utrzymuj edytor zamontowany, gdy pojawia się nowa kompilacja. Utwórz jeden monitor na
aplikację i renderuj jego powiadomienie nad routerem. Funkcja odczytu należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod `/build.json`, a kod HTML zawiera pasujący tag `<meta name="build">`.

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

Powyższa funkcja odczytu porównuje jedynie identyfikatory kompilacji. W przypadku prac serwisowych
użyj zaufanego punktu końcowego statusu, który jawnie autoryzuje lub kończy wstrzymanie (hold).
Zdecyduj, jak wyświetlać każdy stan, zanim włączysz odpowiedź blokującą.

| Migawka stanu | Co widzi użytkownik | Kiedy ulega zmianie |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to także początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne pole `checkAt` w milisekundach epoki żąda kolejnego odczytu. Osiągnięcie tego czasu nie może rozpocząć wstrzymania. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub wywołanie `updates.hold(data)` po uwierzytelnionej odmowie serwisowej. |
| `unconfirmed` | Blokujące powiadomienie pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność podczas wstrzymania. Zaproponuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie może dowodzić aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz ze swoim komponentem.
Domyślne interwały to 60 sekund w normalnym trybie oraz 5 sekund w stanie blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte lub będące w trybie offline karty
wstrzymują odpytywanie i sprawdzają ponownie po powrocie. Sam nieudany odczyt nie może
zakończyć wstrzymania. Utrzymuj formularz zamontowany za oknem modalnym. Klawisz Escape
ani kliknięcia tła nie mogą go zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia
operacji użytkownika.
Zobacz, jak [Console obsługuje nieudane przejście trasy](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` eksportuje również `<NotificationCenter>`,
dostępne z klawiatury okno dialogowe powiadomień używane przez Console oraz zespołowe
przestrzenie robocze analizy. Otwarcie okna dialogowego nigdy nie oznacza elementów jako
przeczytanych automatycznie; host dostarcza autoryzowane, stronicowane
`items: NotificationCenterItem[]`, `unreadCount`, stan filtra `unreadOnly`, callbacki
`onOpenItem`, `onMarkRead` oraz opcjonalny `onMarkAllRead`.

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

Ulotne powiadomienia globalne. Montowane jednorazowo przez `<PrismProvider>`;
wywoływane z dowolnego miejsca:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
`info` / `close`. Maksymalna liczba jednocześnie wyświetlanych powiadomień jest
konfigurowana na poziomie providera (`maxSnackbars`).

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

`onConfirm` może być funkcją asynchroniczną — przekaż `loading`, aby wyświetlić
spinner podczas jej wykonywania. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

W przypadku długich przeglądów operacyjnych, w których tytuł i przyciski decyzji muszą
pozostać widoczne podczas przewijania materiału dowodowego,
`@omnitron-dev/prism/components/confirm-dialog` eksportuje także `<ReviewDialog>`:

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

Pomiń `onClose`, gdy przeglądu nie można bezpiecznie odrzucić; po wyjściu fokus wraca
do elementu wyzwalającego za pomocą `useOverlayFocusReturn`.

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

Standardowy tooltip MUI z integracją motywu Prism. Opakuj nim
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pasek ładowania na cały obszar widoku — typowe zastosowanie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu przez `slots.progress` / `slotProps.progress`.
Eksportowane są również `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (w linii).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany symbol zastępczy (placeholder) podczas ładowania danych.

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

`illustration` i `icon` przyjmują wartość typu `ReactNode` (nie ma
wbudowanych nazwanych ilustracji). `icon` jest renderowana wewnątrz
okrągłego, kolorowego kontenera; `illustration` jest renderowana bez zmian.
`SearchEmptyContent` oraz `LoadingEmptyContent` to predefiniowane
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

Przechwytuje synchroniczne błędy renderowania. Nie przechwytuje błędów
asynchronicznych ani błędów w handlerach zdarzeń — te trafiają do globalnych
handlerów błędów obiektu `window`. Pomiń `fallback`, aby użyć wbudowanego
ekranu błędu (ze szczegółami stosu w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet, a trwałe edytory
utrzymuj poza nią. Jeśli nowa wartość `resetKeys` spowoduje awarię, granica
wyświetli fallback jednokrotnie. Kolejna zmiana kluczy resetuje już
widoczny fallback. Zapobiega to ponownemu próbowaniu nieudanej trasy podczas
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

Warianty liniowe i kołowe; tryby określony (determinate) i nieokreślony
(indeterminate). (Nie ma jednego zbiorczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub ciąg
ISO), a nie przez zadany czas trwania: przetrwa ponowne zamontowanie oraz
przełączenie karty w tło, z czym zwykły licznik czasu trwania sobie nie radzi.
`totalMs` jest jedynie mianownikiem dla wypełnionego ułamka — pomiń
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

`StatCard` przyjmuje `label` oraz `value` (oba wymagane), a także
`change` (wartość procentową renderowaną ze wskazaniem kierunku), `icon`,
`color`, `subtitle` i `loading`. Rozszerza `Omit<CardProps, 'children'>`,
więc `title` jest poprawnym propsem — dziedziczonym z `Card` — lecz
stanowi *nagłówek karty*, a nie wartość statystyki. Kafelek z podanymi
`title` i `total` wyrenderuje nagłówek z pustą statystyką poniżej, przez
co błędna para nie wygląda na zepsutą na pierwszy rzut oka.

| Props | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot akcji w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Pominięcie dopełnienia treści |

`Card` rozszerza komponent `Card` z MUI, więc propsy MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane bezpośrednio. Eksportowane są także `CardSection` oraz
`StatCard`. Karty zazwyczaj rozmieszcza się wewnątrz `<Grid>` — sam komponent
`<Card>` nie zarządza układem.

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

| Props | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL obrazu; w razie braku używane są inicjały |
| `name` | `string` | — | Używane do inicjałów i tekstu alternatywnego |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje
ten sam kolor oraz inicjały, dzięki czemu użytkowników można łatwo rozpoznać
wizualnie nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
W przypadku nakładki z licznikiem wygodniejszy jest pomocniczy komponent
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

Niskopoziomowa tabela. W przypadku większości tabel w aplikacjach lepiej użyć
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (re-eksportowanej z `components/admin-filters`),
które dodają filtrowanie, sortowanie, stronicowanie oraz akcje wierszy.

`<Table>` jest sterowana konfiguracją — przekaż `columns` + `data` (nie jest
to kompozycja w stylu MUI złożona z `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` dla kolumny identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytu wartości z innej kolumny.
Komponent obsługuje również propsy `selectable`, `sortable`, `paginated`
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable`
korzystają z ograniczonego obszaru `TableViewport`, który może przyjmować fokus
klawiatury i udostępnia lokalizowalny prop `scrollLabel`.
Stronicowanie pozostaje poza obszarem przewijania i dopasowuje się do szerokości kontenera;
`maxHeight` ogranicza liczbę widocznych wierszy. Przyklejone komórki nagłówka korzystają z nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` akceptują klawisze Enter oraz Spacja, gdy fokus znajduje się na samym wierszu;
zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje pierwotne działanie.

Dla zachowania czytelności kolumn użyj `TableColumn.minWidth` lub `sx` tabeli.
`AdminDataTable` przyjmuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Stronicowanie trzymaj poza `TableViewport`. Dostarcza on wyłącznie obszar przewijania,
a nie dane wierszy, sortowanie czy drugą implementację stronicowania.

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

`useChart` scala Twoje nadpisania z domyślnymi ustawieniami motywu Prism
(kolory, linie siatki, podpowiedzi, fonty). Zawsze korzystaj z niego
zamiast przekazywać surowe opcje ApexCharts — pozwala to zachować spójność
motywów.

Osobny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem eksportowym komponentów aplikacji. Biblioteka do rysowania wykresów ładowana jest leniwie. Liczbowe wysokości rezerwują
miejsce wykresu na czas ładowania; wrapper może zmniejszać się wewnątrz przestrzeni roboczych flex/grid.
Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych
CSS. `prefers-reduced-motion` wyłącza animacje, nawet jeśli wywołujący je włączył.

Dla operacyjnych szeregów czasowych używaj linii prostych, jawnych jednostek oraz etykiet
czasu lokalnego/UTC. `{ x, y: null }` reprezentuje brakujące próbki; nie zastępuj ich zerem ani nie łącz
długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę
tabelaryczną, gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi
przyciskami obsługiwanymi z klawiatury umieszczonymi poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Typ `column` nie istnieje — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy przekazywane są jako **children** (a nie jako prop tablicowy `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Props | Typ | Domyślnie |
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
`getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`).
Nie ma tu propsa `controller`:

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

Wybierz punkt na lokalnej warstwie GeoJSON, przesuwaj mapę lub wyczyść zaznaczenie. Przykład działa z dołączonym workerem mapy oraz własnymi danymi.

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
rezerwowy widok w razie błędu (adres URL `fallbackSrc` lub `ReactNode` w `fallback`),
domyślne leniwe ładowanie (wyłącz przez `disableLazy`) oraz opcjonalny
`placeholder` na czas ładowania. (Nazwa propsa to `ratio` — nie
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

Każdy tag ma postać `{ id, name, slug, postCount, … }`; chmura dobiera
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
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Zachowuje klikalność ostatniego elementu |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki okruszków działały po stronie klienta. Elementom nadrzędnym podaj rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest ogłaszana przez `aria-current="page"`. Ta witryna zawiera poprawkę Prism, która utrzymuje oba poziomy czytelne w aktywnym motywie przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (typu `MenuItemDef[]`), a stan otwarcia i zakotwiczenia kontroluj za pomocą hooka `useMenu`. Nie ma komponentów podrzędnych `<MenuItem>` ani `<MenuDivider>`:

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
Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych wywoływanych prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego `<MegaMenuColumn>`). Użyj `MegaMenu` (automatycznego) albo jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompaktowe karty dla hubów nawigacyjnych. `<NavCard>` nawiguje poprzez `to` + `linkComponent` (nie `href`); `icon` ma typ `ReactNode`. `<NavCardGrid>` automatycznie zawija elementy na podstawie `minTileWidth` (nie ma stałej liczby kolumn `columns`):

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

Kreator nawigacji paska bocznego. `<DashboardLayout>` używa go wewnętrznie; możesz też użyć go samodzielnie:

Jest sterowany właściwością `data` — tablicą sekcji, z których każda ma opcjonalny `subheader` oraz tablicę `items` (stan aktywny jest wyliczany automatycznie na podstawie routera):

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

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami. Przekaż mu bieżący `pathname` (oraz opcjonalnie `search`) z routera; pasek kończy działanie, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100ms) zapobiega migotaniu przy szybkich przejściach.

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać stepper boczny. `StepperActions` + `useStepper` obsługują przejścia dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs` obiektów `{ value, label, content }` albo złożyć komponent z podrzędnych `<TabPanel>` — `<Tabs>` buduje pasek zakładek z `value` / `label` każdego panelu i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio nową wartość.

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

Niekontrolowane zakładki wybierają dostępny (włączony) element. Jeśli wszystkie elementy są wyłączone, żaden panel nie jest aktywny. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację utrzymuj wybór w kontrolowanym stanie `value` i `onChange`. Wybrana treść pozostaje czytelna, podczas gdy `disabled` blokuje interakcję; ponowne włączenie zakładek zachowuje ten wybór.

Aby umożliwić zamykanie pojedynczych zakładek, ustaw `closable: true` dla wybranego elementu i dostarcz `onClose(value)`. Ikona zamykania jest częścią tej zakładki, a klawisz **Delete** wysyła żądanie zamknięcia, gdy zakładka ma fokus. Kliknięcie przycisku zamykania nie aktywuje nieaktywnej zakładki. `closeDisabled` wstrzymuje możliwość zamknięcia, pozostawiając wybór dostępnym; `closeLabel` dostarcza zlokalizowaną nazwę dostępną dla technologii asystujących. Te same opcje działają na elementach podrzędnych `TabPanel`. Zamknięcie jest żądaniem: wywołujący odpowiada za potwierdzenie i usunięcie, a w trybie kontrolowanym także za wybór nowej zakładki. Po usunięciu fokus przenosi się na następną dostępną zakładkę lub poprzednią w przypadku zamknięcia ostatniej. Gdy wszystkie zakładki zostaną usunięte, wywołujący powinien przenieść fokus na kontrolkę tworzenia nowej zakładki lub inną logiczną następną akcję. Domyślne zakładki pozostają niezamykalne.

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

Owiń treść w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma gotowego, zbiorczego widżetu nawigacji `<ScrollSpy items={…}>`:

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

Przewija okno z powrotem na górę przy każdej zmianie trasy — przekaż bieżący `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Ten komponent resetuje pozycję przewijania przy nawigacji — nie jest to pływający przycisk „przewiń na górę”. Do tego służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Na urządzeniach z precyzyjnym wskaźnikiem suwak jest przezroczysty w stanie bezczynności i pojawia się po najechaniu kursorem na kontener lub uzyskaniu fokusu klawiatury wewnątrz niego. Zmiana widoczności nie wpływa na rozmiar obszaru przewijania (scrollport). Obsługa dotykowa oraz tryb wymuszonych kolorów (forced-colors) zachowują widoczność natywnych kontrolek.

`autoHide` ma domyślną wartość `true`; ustaw `autoHide={false}`, aby suwak był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek przewijania, zachowując możliwość przewijania. Wspólny bazowy CSS zapewnia zagnieżdżonym obszarom przepełnienia (overflow) takie samo zachowanie.

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z `react-hook-form` —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan
z otaczającego kontekstu `FormProvider` z `react-hook-form` na podstawie `name`:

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

Dostępne składowe obejmują m.in. `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o następujące pola:

| Właściwość | Typ | Uwagi |
| ---------- | --- | ----- |
| `name` | `string` | Mapuje na pole w `react-hook-form` (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji `react-hook-form` dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z `TextField` w MUI |

Gdy opakujesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu
Zod trafiają automatycznie do pól (z obsługą i18n); `rules`
nadpisuje je dla konkretnego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielki znacznik (chip) statusu lub kategorii (nie jest to formularzowy element HTML `<label>`). Użyj
`color` + `variant`, aby uzyskać etykiety statusu; `StatusLabel` oraz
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
`paper` motywu, a nie samego koloru `paper`. Dobierają odcień o kontraście
co najmniej 4.5:1 dla małego tekstu, wykorzystując w razie potrzeby rozszerzoną skalę tonalną
Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
`inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety
MUI bez odpowiedniego odcienia lub kolory marki, które może rozwiązać dopiero
przeglądarka, przechodzą awaryjnie na kolor tekstu semantycznego. Właściwość `sx` pozwala nadpisać wygląd;
przy zmianie koloru powierzchni lub tekstu należy sprawdzić wynikowy kontrast. Obok koloru zachowuj
tekstową informację o stanie i stosuj czytelne rozmiary tekstu wewnątrz skalowanych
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

Gdy `debounce > 0`, `onChange` wywołuje się po podanej liczbie milisekund od momentu, gdy
użytkownik przestanie pisać (otrzymuje surowy ciąg znaków) — oszczędza to ręcznego podpinania
`useDebouncedValue` w każdym miejscu użycia. Przycisk czyszczenia jest wbudowany. `aria-label` nazywa pole niezależnie od jego placeholdera;
`clearTooltip` określa opis przycisku czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook
`useDateRangePicker` — rozłóż wartość zwracaną przez hook bezpośrednio na komponencie
(daty są obiektami Day.js):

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
`translations`, aby zlokalizować okno dialogowe. Eksportowany jest również komponent `<DateRangeInput>`
(dwupolowy formularz w linii).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (TTL, limity czasu). Wartość jest czasem trwania
**w sekundach** (`null` = bezterminowo/na stałe):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość typu `number | null` (sekundy). Przekaż `labels`,
aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166, wyposażona we flagi i wyszukiwanie. Jest
**pozbawiona zasobów (asset-free)** — konsument dostarcza listę `options` (oraz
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

Wartość oraz przekazywana zmiana to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego oparty na TipTap oraz renderer tylko do odczytu. Właściwość
`toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) albo jawną
konfigurację `{ items: [...] }` — nie przyjmuje gołej tablicy:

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

Zmiany są dostarczane synchronicznie w transakcji edytora; opóźniaj (debounce) kosztowny zapis lub podglądy po stronie aplikacji hosta, a nie w ramach autorytatywnej wersji roboczej.

Formatem zapisu jest dokument JSON z TipTap — przenośny między
edycją a podglądem, możliwy do indeksowania w wyszukiwaniu pełnotekstowym i bezpieczniejszy niż surowy HTML.
(Eksport renderera nazywa się `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów jednorazowo w punkcie wejścia aplikacji, jeśli treść zawiera podświetlanie składni kodu. Renderer dobiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż
komponent `Link` zintegrowany z routerem, aby wewnętrzne odnośniki działały po stronie klienta).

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
shortcut?, onSelect }`. Dopasowuje rozmycie po polach `title` + `keywords`; obsługuje strzałki
+ Enter; Esc zamyka paletę. Przekaż `open` / `onOpenChange`, aby używać
trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek narzędzi filtrów nad tabelami administracyjnymi — obsługuje typy filtrów
`search`, `select`, `multi-select`, `date-range`, `boolean` oraz `number-range`.
Stan jest scentralizowany: zadeklaruj `filters` (tablicę
`FilterConfig[]`), utrzymuj pojedynczy obiekt `values` i aktualizuj go przez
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
eksportuje również `AdminDataTable`, `StatusChip` oraz `AmountCell` dla
widoków tabel administracyjnych. (Nie istnieje eksport `<AdminFilters>` ani
wbudowane zapisywanie jako widok.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search`
rozciąga się, aby wykorzystać wolną przestrzeń; kontrolki wyboru i zakresów kurczą się, zanim
przekroczą dostępną szerokość. Na jednym pasku narzędzi używaj jednego pola wyszukiwania z debounce.

Zakresy dat zapisują wartości jako `<key>From` i `<key>To`; zakresy liczbowe zapisują `<key>Min` oraz
`<key>Max`. Aktualizacja zakresu dat emituje oba końce przedziału w jednym wywołaniu `onChange`, zachowując
pozostałe wartości filtrów. Częściowy zakres, w tym wartość liczbowa zero, liczy się jako aktywny
i może zostać zresetowany. `onReset` pozwala aplikacji hosta przywrócić własne wartości domyślne.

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

Użyj `width` dla zakotwiczenia po lewej/prawej stronie oraz `height` dla góry/dołu
(nie ma predefiniowanej właściwości `size`). Warianty określane przez właściwość `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu tła
- `persistent` — przesuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści w układzie stosu pionowego (spójny odstęp `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani okruszkami
nawigacyjnymi — nad nim skomponuj `<Breadcrumbs>` + nagłówek lub użyj gotowego
układu strony. Do okruszków nawigacyjnych użyj samodzielnego komponentu `<Breadcrumbs>`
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

W statycznym układzie Lumen komponent `DocSidebar` rejestruje inicjalizator dla
bieżącej strony automatycznie. Niestandardowy indeks może korzystać z tego samego zachowania.
Umieść jego element główny **wewnątrz** przewijanego `nav` lub `aside`. Użyj stabilnego
tytułu i identyfikatora pierwszego elementu po stronie serwera oraz klienta.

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
docelowe fragmenty w obrębie paska bocznego oraz ręczne przewijanie czytelnika. Hook
serwerowy zwraca pusty obiekt, gdy brak zbierającego renderera lub gdy funkcja jest
wyłączona. Przy wyłączonych skryptach bieżący link pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
komponentu podrzędnego `<Accordion.Item>`). Domyślnie otwarty może być jeden panel; przekaż
`multiple`, aby zezwolić na otwarcie wielu paneli naraz:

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
Eksportowany jest również wygodny wrapper `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — element `Box` z
animowanym gradientowym obramowaniem — oraz `MotionLazy`, provider, który
leniwie ładuje funkcje `framer-motion` (nie ma ogólnego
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

Wstawia SVG w linii i nakłada kolor za pomocą maski CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez konieczności eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Panel ustawień w aplikacji (tryb motywu, układ, preset kolorystyczny).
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
z `@omnitron-dev/prism/state`) i zapisywany w `localStorage`.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje kanał zmian (nie istnieje pojedynczy komponent `<Changelog>`
— utwórz `<ChangelogTimeline>` złożony z dzieci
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

Każdy komponent interaktywny:

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i panelach bocznych,
  `useReturnFocus` przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach,
  kreatorach kroków, palecie poleceń i galerii lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — `<VisuallyHidden>` dla przycisków
  zawierających wyłącznie ikonę oraz wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola wprowadzania i listy wyboru dziedziczą fundament dostępności MUI v9,
który domyślnie spełnia wymogi WCAG 2.1 na poziomie AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardową właściwość `ref`. React 19 przekazuje `ref` bezpośrednio
we właściwościach — nie ma żadnego wrappera `forwardRef`, przez który trzeba by się przebijać,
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
przez pole `ref?: Ref<HandleType>` w swoim interfejsie właściwości
— identyczna ergonomia w miejscu wywołania, bez zbędnego kodu `useImperativeHandle`
po stronie konsumenta.

## Właściwości slotów MUI v9 {#mui-v9-slot-props}

W przypadku komponentów obsługujących sloty (`<TextField>`, `<Select>`, `<Autocomplete>`, …) prism ponownie eksportuje API `slotProps` z MUI v9. Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` nadal działają ze względu na wsteczną kompatybilność, ale w trybie deweloperskim MUI v9 emitują ostrzeżenie o wycofaniu — przy okazji modyfikacji każdego komponentu używającego tych właściwości zmigruj je do postaci `slotProps={{ input: { … } }}` itp.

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

Ta sama migracja dotyczy komponentów Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) oraz Autocomplete (`componentsProps` → `slotProps`).

## Importy komponentów {#per-component-subpaths}

Dla poniższych kontrolek używaj pliku barrel komponentów. [Indeks pakietów](../../reference/api-index.mdx) zawiera listę dedykowanych punktów wejścia dla większych funkcji, takich jak mapa i edytor badawczy.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Te elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tu dotąd własnego wpisu. Zostały wymienione wraz z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów — brakowało jedynie informacji, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista okienkowana oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, więc **zmienne wysokości działają** poprawnie, a wiersz może się rozwijać bez psucia przewijania. Funkcja `getKey` musi być stabilna — to ona przetrwa zmianę kolejności. Ustaw `maxHeight`, gdy element nadrzędny nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każdy bezpośredni element potomny w komórkę siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, w którym renderuje się renderer treści |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentu](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown używany przez strony z treścią |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu, bez ładowania całego zbioru danych selektora |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który przełącza się na ikonę awaryjną, gdy źródło zawiedzie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert umieszczony w przepływie treści zamiast na krawędzi strony. Zasady dotyczące błędów formularzy opisano w sekcji [Formularze](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez dostawcy — dla obszarów, nad którymi nie ma komponentu `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, z myślą o którym powstał hook `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Czym jest |
| --------- | --------- | --------- |
| `ChartLegends` | `{ … }` | Wiersze legendy, których można używać niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet w kształcie wykresu |

### Wewnętrzne elementy nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` i `NavSectionMini` stanowią API nawigacji i są opisane powyżej. Części, z których są złożone — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są eksportowane po to, by projekt mógł zbudować układ nawigacji nieobjęty przez cztery gotowe warianty. Sięgaj po nie wyłącznie w takich przypadkach; gotowe warianty zapewniają obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` oraz `MapCoverageLayer` mają własną stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w dokumencie [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania zachowującą źródło: Markdown → dokument typowany → React. Zaimportuj raz `@omnitron-dev/prism/components/research/styles.css`. Obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, karty, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków i diagnostykę; atrybuty węzłów zachowują pozycje w źródle.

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

Użyj `$...$` / `$$...$$` do zapisu matematycznego, bloku kodu `mermaid` do diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi dyrektywami `:::tab{label="..."}` korzystają ze składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do aplikacji hostującej z jawną, wersjonowaną walidacją właściwości. Źródło nie może importować JavaScriptu, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu z osobna, a nie do stanu globalnego procesu. `TipTapRenderer` udostępnia również właściwości `nodeRenderers` i `inheritRegisteredNodes`; dotychczasowe globalne rejestracje pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML oraz nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; składnia Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączoną opcją zaufania (`trust`) oraz limitami rozwinięć i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest sanityzowany i wyświetlany jako izolowany obraz SVG, zachowując style układu bez wstrzykiwania CSS kontrolowanego przez dokument do strony. Aktywne elementy i linki są usuwane; granica obrazu w przeglądarce wyłącza skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowywane do ich naturalnej szerokości i na wąskich ekranach zmniejszają się do 75%, zanim pojawi się przewijanie poziome; niestandardowe renderery mogą ponownie używać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści używających jawnych kotwic nagłówków `{#id}` i linków do fragmentów z przestrzenią nazw. W przypadku renderowania niezaufanych lub prywatnych wiadomości komponent `Markdown` z `@omnitron-dev/prism/components/content-renderer` obsługuje właściwość `embeddedMedia="text"`, aby wyświetlać opisy obrazów przy jednoczesnym zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do aplikacji hostującej muszą niezależnie przestrzegać jej zasad dostępności, zasobów, sieci i uprawnień. Ten renderer odpowiada za prezentację, a nie za weryfikację dowodów czy domenową semantykę dowodową. Aplikacja hostująca odpowiada za niezmienną tożsamość rewizji, weryfikację skrótów, autoryzację i publikację. Nieznane lub błędne bloki zachowują kod źródłowy zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Zorientowany blokowo edytor naukowy wykorzystujący Tiptap/ProseMirror oraz ten sam kontrakt Markdown, zapisu matematycznego, diagramów i widżetów co `ResearchDocument`.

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

Właściwość `initialSource` jest celowo wartością początkową, a nie kontrolowanym ciągiem znaków aktualizowanym przy każdym naciśnięciu klawisza. Podmień reactowy `key` podczas ładowania innej edycji lub jawnego rozwiązywania konfliktu. Funkcja `onChange` otrzymuje synchroniczną, niezmienną migawkę `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na aktualizację z opóźnieniem (debounce). Zapisuj zwrócony Markdown, a nie wewnętrzny format JSON ProseMirror. Aplikacja hostująca odpowiada za rewizje, autoryzację, żądania zapisu, konflikty oraz współpracę.

| Właściwość | Przeznaczenie |
| ---- | ------- |
| `initialSource` | Początkowy Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w refie, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno kontrolki, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodu UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Kontrolki edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny rejestr `ResearchWidgets` o ograniczonym zakresie. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez aplikację hostującą. |
| `blockControls` | Wyświetla jeden kontekstowy margines boczny (gutter) bloków (domyślnie `true`). Skróty klawiszowe pozostają dostępne po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródliniowe oraz zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy gutter oferuje wstawianie oraz menu bloku przy wskazanym lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Skrót Ctrl/Command + Alt + strzałka w górę/w dół przesuwa bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory i zachowują kursor wewnątrz przenoszonego akapitu. Każda pojedyncza operacja na bloku stanowi niezależny krok cofania, oddzielony od sąsiadującego wpisywania tekstu. Etykiety `blockMenu` oraz `dragBlock` można lokalizować. Dla dokumentu montowany jest tylko jeden gutter; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu i źródła bloku są jawnymi operacjami. Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane scalenia komórek tabeli oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy przycinane.

Nietknięte bloki zachowują oryginalne końce linii oraz składnię. Edytowane obsługiwane bloki są serializowane z escapowaniem znaków Markdown. Nie jest to jednak gwarancja dokładnego zachowania każdego bajtu po każdej edycji: transfer przez schowek HTML może kanonizować zwykły Markdown. Atomy formuł, nieprzezroczyste źródło naukowe oraz obsługiwane formatowanie są zachowywane. Linki referencyjne, wyrównane tabele i nieznane konstrukcje pozostają blokami źródłowymi zamiast być destrukcyjnie przybliżane. Sesyjne identyfikatory bloków nie są stabilnymi identyfikatorami publikacji ani cytowań; niezmienną tożsamość edycji oraz lokalizatory źródła utrzymuj w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widocznego (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror. Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym do rozmiaru dokumentu, a widoki węzłów React również mają swój koszt. Opóźnienie wprowadzania danych w przeglądarce mierz niezależnie od parsowania lub serializacji; nie gwarantuje się stałego czasu edycji ani obsługi dowolnego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow do obsługi typowanych relacji wiedzy. Model
danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest węzłem
pierwszej klasy z uporządkowanymi, nazwanymi wystąpieniami wejścia i wyjścia;
nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie weryfikuje semantyki relacji. Aplikacja hostująca decyduje, czy
oznacza ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się
uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja
wejścia odrzuca zduplikowane identyfikatory i wiszące referencje. Identyfikatory
encji i relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------- |
| `data` | `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i komunikaty diagnostyczne. |
| `onSelect` | Wybór encji lub relacji, w tym czyszczenie zaznaczenia. |
| `layout` | Dostarczone przez hosta współrzędne dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Indeks z wyszukiwarką i mapa współdzielą zaznaczenie. Kontrolka rozwijania otwiera
dostępny obszar roboczy na cały ekran, którego okno dialogowe pobiera nazwę
dostępną z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i
układ; klawisz Escape lub przycisk zwijania zamyka okno dialogowe i przywraca
fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` i
`labels.collapse` lokalizują te kontrolki). Dostępne z klawiatury kontrolki
indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej.
Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej
punktami końcowymi. Interfejs użytkownika jawnie raportuje pominięte relacje.
Duży graf uruchamia się z indeksem, z którego użytkownik wybiera sąsiedztwo; brak
krawędzi w tym widoku nie oznacza braku relacji. Przekazuj wyłącznie
autoryzowane dane: ten budżet prezentacji nie jest kontrolą dostępu, limitem
pamięci masowej ani zamiennikiem stronicowania po stronie serwera. Domyślna
siatka jest deterministycznym układem początkowym, a nie uporządkowaniem
przyczynowym. Przekazując współrzędne, używaj `entityNodeId` i `relationNodeId`.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde
uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym powtarzający
się uczestnicy. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy
ról i umieszcza pola z dala od innych etykiet oraz węzłów. Przesunięte etykiety
mają kropkowaną linię odniesienia do punktu środkowego własnej ścieżki.
Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje
globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez
położenie.

Komponent przelicza rozmieszczenie po zmianie ścieżek, tekstu, czcionek lub
wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię
świata. Kontrolka dopasowania widoku uwzględnia etykiety poza granicami węzłów;
kolejne edycje zachowują bieżący obszar widoku użytkownika. Wszystkie dopuszczone
krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widoku nie
może po cichu odrzucać ról ani zmieniać ich rozmieszczenia. `visibleBudget` nadal
ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej
relację oraz pełną uporządkowaną listę portów; indeks z wyszukiwarką pozostaje
alternatywą obsługiwaną z klawiatury. Użyj `useKnowledgeNavigation` z
`@omnitron-dev/prism/components/knowledge-graph`, aby zarządzać zagnieżdżoną
nawigacją po sąsiedztwie (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) z zachowaniem fokusu.

### Wybór silnika i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając
wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia
gotowe środowisko blokowe na bazie ProseMirror; Lexical oferuje odmienny stan
edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill
udostępniają inne kontrakty integracji. Żaden z nich nie jest automatycznie
szybszy w tym obciążeniu. Wybrana ścieżka utrzymuje pod jednym kontraktem
projekt MUI należący do hosta w Prism, zachowywanie składni Markdown oraz
renderowanie naukowe. [Zalecenia wydajnościowe](https://tiptap.dev/docs/guides/performance)
Tiptap wpłynęły na projekt subskrypcji transakcji oraz odizolowanego renderowania
w React.

React Flow jest używany do interaktywnych diagramów relacji z możliwością
inspekcji. Jego [zalecenia wydajnościowe](https://reactflow.dev/learn/advanced-use/performance)
determinują stosowanie stabilnych komponentów węzłów, memoizowanych projekcji
oraz ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy
Sigma, pozostają możliwym wyborem na poziomie hosta dla zagregowanych przeglądów
po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym
płótnem na miliony węzłów ani silnikiem wnioskowania semantycznego. Oba
komponenty obsługują należące do aplikacji etykiety, dane, polityki i rejestry
rozszerzeń; żaden z nich nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na
otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion.
Blokowy styl interakcji nie stanowi formatu zapisu ani modelu dowodzenia.
Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline,
polecenia semantyczne specyficzne dla domeny oraz weryfikacja dowodów wymagają
jawnych protokołów po stronie hosta i nie wynikają z samych kontrolek blokowych.
Przeglądarkowy zestaw testów akceptacyjnych obejmuje rzeczywiste przeciąganie,
poruszanie się klawiaturą, wąskie ciemne układy, dostępność oraz dokładne
migawki zserializowanego źródła. Osobny przykład pisania na 2000 blokach
rejestruje czasy od beforeinput do ramki animacji; są to lokalne pomiary
diagnostyczne, a nie metryki terenowe INP ani deklaracja najszybszego edytora.

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty przez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera w opublikowanej kompilacji zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, powiadomień i tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Użyj `@omnitron-dev/prism/core` dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu oraz `@omnitron-dev/prism/auth` dla strażników. Mapy i edytory zachowują swoje dotychczasowe jawne podścieżki i mogą być ładowane wyłącznie na trasach, które ich wymagają. Główny plik zbiorczy pozostaje kompatybilny, ale selektywne importy dają konsumentowi ściślejszą kontrolę nad grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — ponad 25 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
