---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna poszczególnych komponentów dla widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Kod źródłowy**, aby sprawdzić kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna również przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i informacje zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Wyświetlanie danych](#data-display) |
| Przechodzenie między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczanie elementów na stronie | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Tworzenie przestrzeni roboczej dla dokumentów | [Układ dokumentu](#doclayout) lub [przestrzenie robocze do badań](./research.md) |

Użyj [bloków](./blocks.md) dla kompletnych sekcji ekranu.
Przed zintegrowaniem komponentu sprawdź [importy](#per-component-subpaths) oraz [zachowanie klawiatury](#accessibility--across-the-catalog).

## Status i informacje zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład zaczyna się w prawidłowym stanie. Wybierz **Pokaż błąd walidacji**, aby sprawdzić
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
| `title` | `ReactNode` | — | Pogrubiony wiersz początkowy |
| `onClose` | `() => void` | — | Renderuje przycisk zamykania |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Waga wizualna |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie (lub `false`, aby ukryć) |
| `closable` | `boolean` | `false` | Wyświetla przycisk zamykania |

**`<FormAlert>`** jest kanonicznym komponentem dla błędów formularza **w treści (inline)**
— powiadomienia toast/snackbar są zarezerwowane dla ulotnych zdarzeń
w tle. Domyślnie używa `severity="error"`; przekaż treść komunikatu jako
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

Utrzymuj edytor zamontowany, gdy pojawi się nowa kompilacja. Utwórz jeden monitor na
aplikację i wyrenderuj jego komunikat nad routerem. Czytnik należy do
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

Powyższy czytnik porównuje jedynie identyfikatory kompilacji. W przypadku prac konserwacyjnych użyj zaufanego
punktu końcowego statusu, który jawnie autoryzuje lub kończy wstrzymanie. Zdecyduj, jak
wyświetlać każdy stan, zanim włączysz odpowiedź blokującą.

| Migawka | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak komunikatu | Także początkowa migawka serwera przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne `checkAt` w milisekundach epoki prosi o kolejny odczyt. Osiągnięcie tej chwili nie może rozpocząć wstrzymania. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac konserwacyjnych. |
| `unconfirmed` | Blokujący komunikat pozostaje otwarty | Odczyt nie powiódł się lub utracono połączenie podczas wstrzymania. Zaoferuj `updates.refresh()`. |
| `available` / `load-error` | Nieblokujący komunikat z dostarczoną przez Ciebie akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi istnienia aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwatora wraz ze swoim komponentem.
Domyślne interwały to 60 sekund w trybie normalnym oraz 5 sekund podczas blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte lub odłączone od sieci karty przerywają odpytywanie i
sprawdzają ponownie po powrocie. Sam nieudany odczyt nie może wyczyścić wstrzymania. Utrzymuj
formularz zamontowany za oknem modalnym. Klawisz Escape i kliknięcia w tło nie mogą go
zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="pl" />

Ulotne powiadomienia globalne. Montowane raz przez `<PrismProvider>`;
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

| Właściwość | Typ | Domyślnie |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` udostępnia również skróty `success` / `error` / `warning` /
`info` / `close`. Maksymalny stos jest konfigurowany na poziomie
dostawcy (`maxSnackbars`).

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

`onConfirm` może być asynchroniczne — przekaż `loading`, aby wyświetlić wskaźnik ładowania
podczas oczekiwania na rozwiązanie. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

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

Standardowa podpowiedź MUI z integracją motywu Prism. Opakowuj
pojedynczy element potomny (nie fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pl" />

Pełnoekranowy pasek ładowania — typowym zastosowaniem jest fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu przez `slots.progress` / `slotProps.progress`.
Eksportowane są również komponenty `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (liniowy).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany symbol zastępczy podczas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Dla złożonych symboli zastępczych użyj
dedykowanych eksportów `<CardSkeleton>` i `<TableSkeleton>`.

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
okrągłego kolorowego kontenera; `illustration` jest renderowana bezpośrednio.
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
błędów procedur obsługi zdarzeń — te trafiają do globalnych procedur obsługi błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu
w trybie deweloperskim).

Umieść granicę błędów trasy wokół komponentu outlet i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` spowoduje awarię, granica
wyświetli fallback tylko raz. Kolejna zmiana kluczy resetuje
już widoczny fallback. Zapobiega to ponownym próbom wyrenderowania wadliwej trasy podczas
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
(Nie ma pojedynczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza czas do **terminu końcowego** (`Date` lub ciąg znaków
ISO), a nie przez określony czas trwania: przetrwa ponowne zamontowanie oraz
przeniesienie karty w tło, z którymi timer czasu trwania sobie nie radzi.
`totalMs` stanowi wyłącznie mianownik dla wypełnionego ułamka — pomiń
go, a pierścień zacznie jako pełny. Przełącza się na `warningColor` poniżej
`warningThresholdMs` oraz na `expiredColor` po upływie terminu końcowego.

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
`change` (procent renderowany wraz z kierunkiem zmiany), `icon`,
`color`, `subtitle` i `loading`. Rozszerza
`Omit<CardProps, 'children'>`, więc `title` jest prawidłowym propsem —
odziedziczonym z `Card` — ale stanowi on *nagłówek karty*, a nie wartość
statystyki. Kafelek z przekazanymi `title` i `total` wyrenderuje nagłówek
z pustą statystyką poniżej, przez co błędna para na pierwszy rzut oka nie
wygląda na uszkodzoną.

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Waga wizualna |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot akcji w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie wewnętrznych odstępów zawartości |

Komponent `Card` rozszerza `Card` z MUI, więc propsy MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane bezpośrednio. Eksportowane są również `CardSection` i `StatCard`.
Karty układa się zazwyczaj wewnątrz komponentu `<Grid>` — sam `<Card>`
nie obsługuje układu.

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
| `src` | `string` | — | Adres URL obrazu; w razie braku używa inicjałów |
| `name` | `string` | — | Używane do inicjałów i tekstu alternatywnego (`alt`) |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Odznaka w rogu (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze daje
ten sam kolor i inicjały, dzięki czemu użytkowników można łatwo rozpoznać
wizualnie nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
W przypadku nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>`
(z `count` / `max`); `<StatusDot>` renderuje samodzielną kropkę statusu:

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

Niskopoziomowa tabela. W przypadku większości tabel w aplikacji lepiej użyć
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (reeksportowanego z `components/admin-filters`),
które dodają filtrowanie, sortowanie, paginację i akcje wierszy.

`<Table>` jest sterowana konfiguracją — przekaż `columns` + `data` (nie jest
to kompozycja w stylu MUI z użyciem `<TableRow>` / `<TableCell>`):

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

Od wersji Prism 0.4.13 ustaw `rowHeader: true` na kolumnie identyfikującej każdy rekord. Jej komórki stają się natywnymi nagłówkami wierszy, dzięki czemu czytnik ekranu może zidentyfikować rekord podczas odczytywania pomiaru z innej kolumny.
Komponent obsługuje także propsy `selectable`, `sortable`, `paginated`
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable` używają
ograniczonego, dostępnego z klawiatury kontenera `TableViewport` z lokalizowalnym `scrollLabel`.
Paginacja pozostaje poza obszarem przewijania i dostosowuje się do szerokości kontenera;
`maxHeight` ogranicza wiersze. Przyklejone komórki nagłówka korzystają z nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` reagują na klawisze Enter i Space, gdy fokus znajduje się na samym wierszu;
zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub `sx` tabeli, aby zapewnić czytelność kolumn.
`AdminDataTable` akceptuje `minWidth` dla całej tabeli oraz `ColumnDef.minWidth` dla
poszczególnych kolumn. W przypadku komponowanej tabeli MUI użyj bezpośrednio tego samego viewportu:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Utrzymuj paginację poza `TableViewport`. Zapewnia on obszar przewijania, a nie dane
wierszy, sortowanie czy drugą implementację paginacji.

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
zamiast przekazywać surowe opcje ApexCharts — zapewnia to spójność
stylowania.

Niezależny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem barrel komponentów aplikacji. Biblioteka do rysowania wykresów ładuje się leniwie. Liczbowe wartości wysokości rezerwują
miejsce na wykres podczas ładowania; wrapper może kurczyć się wewnątrz przestrzeni roboczych opartych na flex/grid.
Podpowiedzi i legendy dziedziczą aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS.
`prefers-reduced-motion` wyłącza animacje nawet wtedy, gdy wywołujący je włączy.

Dla operacyjnych szeregów czasowych stosuj linie proste, jawne jednostki oraz etykiety czasu lokalnego/UTC.
`{ x, y: null }` reprezentuje brakujące próbki; nie zastępuj ich zerem i nie łącz
długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`) oraz alternatywę
tabelaryczną, gdy liczą się dokładne wartości. Kontrolki wyboru powinny być zwykłymi
przyciskami obsługiwanymi z klawiatury umieszczonymi poza obrazem. `ChartLegends` zawija długie etykiety.

Obsługiwane wartości `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Nie ma typu `column` — użyj `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pl" />

Slajdy są przekazywane jako **children** (a nie jako prop tablicowy `slides`):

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

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie rozłóż
`getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`).
Nie ma propsa `controller`:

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

Dodaje: kontener o stałych proporcjach przez `ratio` (brak przesunięć układu),
obraz zastępczy przy błędzie (adres URL `fallbackSrc` lub `fallback` jako `ReactNode`),
domyślne leniwe ładowanie (wyłączane przez `disableLazy`) oraz opcjonalny
`placeholder` na czas ładowania. (Nazwa propsa to `ratio` — a nie `aspectRatio`.)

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

| Prop | Typ | Domyślnie | Uwagi |
| ---- | --- | --------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Ścieżka okruszków |
| `heading` | `string` | — | Nagłówek strony nad okruszkami |
| `activeLast` | `boolean` | `false` | Pozostawia ostatni okruszek klikalny |
| `backHref` | `string` | — | Wyświetla strzałkę wstecz przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-router), aby linki w okruszkach działały po stronie klienta. Przypisz elementom nadrzędnym rzeczywiste adresy docelowe, a bieżącą stronę pozostaw bez atrybutu `href`. Bieżąca strona jest ogłaszana przez `aria-current="page"`. Ta witryna zawiera poprawkę Prism, która utrzymuje czytelność obu poziomów w aktywnym motywie jeszcze przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym elementem wyzwalającym:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (typu `MenuItemDef[]`), a stanem otwarcia i kotwiczenia steruj za pomocą hooka `useMenu`. Nie ma tu komponentów podrzędnych `<MenuItem>` ani `<MenuDivider>`:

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

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego `<MegaMenuColumn>`). Użyj `MegaMenu` (automatyczny) lub jawnych wariantów `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kompaktowe karty dla centrów nawigacji. `<NavCard>` nawiguje za pomocą `to` + `linkComponent` (nie `href`); `icon` ma typ `ReactNode`. `<NavCardGrid>` automatycznie zawija elementy na podstawie `minTileWidth` (zamiast stałej liczby `columns`):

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

Kreator nawigacji w panelu bocznym. `<DashboardLayout>` używa go wewnętrznie, ale możesz z niego korzystać również samodzielnie:

Sterowany właściwością `data` — tablicą sekcji, z których każda ma opcjonalny `subheader` i tablicę `items` (stan aktywności jest wyznaczany automatycznie na podstawie routera):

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

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami. Przekaż mu bieżący `pathname` (oraz opcjonalnie `search`) z routera; pasek kończy ładowanie, gdy te wartości się zmienią:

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać układ pionowy z boku. `StepperActions` + `useStepper` obsługują przejścia dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Przekaż tablicę `tabs` obiektów `{ value, label, content }` albo złóż komponenty podrzędne `<TabPanel>` — `<Tabs>` buduje pasek zakładek na podstawie właściwości `value` / `label` każdego panelu i renderuje aktywny z nich. `onChange` otrzymuje bezpośrednio nową wartość.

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

Niekontrolowane zakładki wybierają pierwszy dostępny element. Jeśli każdy element jest wyłączony, żaden panel nie jest aktywny. W przypadku podglądu tylko do odczytu lub widoku oczekującego na hydrację utrzymuj zaznaczenie w kontrolowanym stanie `value` i `onChange`. Wybrana zawartość pozostaje czytelna, podczas gdy `disabled` blokuje interakcję; ponowne włączenie zakładek zachowuje ten wybór.

Aby umożliwić indywidualne zamykanie zakładek, ustaw `closable: true` dla wybranego elementu i przekaż `onClose(value)`. Ikona zamykania jest częścią tej zakładki, a naciśnięcie **Delete**, gdy zakładka ma fokus, zgłasza żądanie zamknięcia. Kliknięcie przycisku zamknięcia nie wybiera nieaktywnej zakładki. `closeDisabled` blokuje zamykanie, pozostawiając możliwość wyboru; `closeLabel` dostarcza zlokalizowaną nazwę dla technologii wspomagających. Te same opcje działają na elementach podrzędnych `TabPanel`. Zamknięcie jest żądaniem: strona wywołująca odpowiada za potwierdzenie i usunięcie elementu, a w trybie kontrolowanym także za wybór aktywnej zakładki. Po usunięciu fokus przenosi się na kolejną dostępną zakładkę lub na poprzednią, jeśli zamknięto ostatnią. Po usunięciu wszystkich zakładek strona wywołująca powinna przenieść fokus na kontrolkę tworzenia nowej zakładki lub inną logiczną następną akcję. Domyślnie zakładek nie można zamykać.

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

Owiń zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą `<ScrollSpySection id="…">` i odczytuj aktualnie widoczną sekcję z hooka `useScrollSpy()` (`activeId`), aby sterować własną nawigacją. Nie ma uniwersalnego widżetu nawigacyjnego `<ScrollSpy items={…}>`:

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

Śledzi widoczną sekcję za pomocą `activeId`. Używane na stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na górę przy każdej zmianie trasy — przekaż bieżący `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(To resetuje pozycję przewijania przy nawigacji — nie jest to pływający przycisk „wróć na górę”. Do tego celu służy hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym urządzeniu wskazującym uchwyt paska jest przezroczysty w stanie spoczynku i pojawia się po najechaniu na kontener lub po przeniesieniu fokusu klawiatury do jego wnętrza. Zmiana widoczności nie wpływa na rozmiar obszaru przewijania. Urządzenia dotykowe oraz tryb wymuszonych kolorów zachowują widoczność natywnych kontrolek.

`autoHide` ma domyślnie wartość `true`; ustaw `autoHide={false}`, aby uchwyt był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek, zachowując możliwość przewijania. Współdzielona baza CSS zapewnia takie samo zachowanie dla zagnieżdżonych obszarów z przepełnieniem.

## Pola wejściowe i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** dla pól formularza zintegrowanych z react-hook-form — używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd., a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje stan z otaczającego `FormProvider` z biblioteki react-hook-form na podstawie właściwości `name`:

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

Dostępne komponenty to m.in. `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza właściwości `TextField` z MUI o:

| Właściwość | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla danego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy opakujesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu Zod trafiają bezpośrednio do pól (z obsługą i18n); `rules` pozwala je nadpisać dla poszczególnych pól.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielki znacznik statusu lub kategorii (nie jest to element formularza HTML `<label>`). Użyj `color` + `variant` do pigułek statusów; `StatusLabel` i `BooleanLabel` to gotowe warianty:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Dostępne warianty to `soft` (domyślny), `filled`, `outlined` oraz `inverted`. Kolorowe etykiety typu `soft` mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego na powierzchni papieru motywu, a nie względem samego koloru papieru. Dobierają odcień o kontraście co najmniej 4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism. Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety `inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe palety MUI bez odpowiedniego tonu lub kolory marki możliwe do rozwiązania dopiero przez przeglądarkę wykorzystują w zamian semantyczny kolor tekstu. Za pomocą `sx` można nadpisać wygląd; przy zmianie koloru powierzchni lub tekstu należy sprawdzić uzyskany kontrast. Oprócz koloru zawsze zachowuj informację tekstową o stanie i stosuj czytelne rozmiary tekstu wewnątrz skalowanych wizualizacji.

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

Gdy `debounce > 0`, funkcja `onChange` wywołuje się po upływie określonej liczby ms od zakończenia wpisywania przez użytkownika (otrzymuje czysty ciąg znaków) — dzięki czemu nie musisz ręcznie podpinać `useDebouncedValue` w każdym miejscu użycia. Przycisk czyszczenia jest wbudowany. `aria-label` nadaje polu nazwę niezależną od jego tekstu zastępczego; `clearTooltip` opisuje przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez hook `useDateRangePicker` — przekaż zwracany przez niego obiekt bezpośrednio do komponentu przez operator spread (daty są wartościami Day.js):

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

`variant` przyjmuje wartość `'input'` (domyślna) lub `'calendar'`; przekaż `translations`, aby zlokalizować okno dialogowe. Eksportowany jest również komponent `<DateRangeInput>` (dwupolowa forma śródliniowa).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Przeznaczony do pól określających czas trwania (TTL, limity czasu). Wartością jest czas trwania **w sekundach** (`null` = na stałe/bezterminowo):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość typu `number | null` (w sekundach). Przekaż `labels`, aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów według ISO 3166 z flagami i wyszukiwaniem. Jest **pozbawiona zasobów (asset-free)** — konsument dostarcza listę `options` (oraz opcjonalnie funkcję rozwiązującą `getFlagSrc`); Prism nie dołącza do paczki żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość i zmiana przekazywane są jako dwuliterowy kod ISO 3166-1 alfa-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu. Właściwość `toolbar` przyjmuje **preset** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację `{ items: [...] }` — nigdy gołą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowne operacje zapisu lub podglądy należy opóźniać (debounce) po stronie hosta, a nie w głównym szkicu roboczym.

Formatem zapisu jest dokument JSON TipTap — przenośny między trybem edycji i podglądu, indeksowalny do wyszukiwania pełnotekstowego oraz bezpieczniejszy niż surowy HTML. (Eksportowany renderer nazywa się `TipTapRenderer` — zwróć uwagę na wielką literę T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Właściwości: `content`, `compact`, `className`, `sx`, `markdownComponents` oraz `routerLinkComponent` (przekaż komponent `Link` zintegrowany z routerem, aby linki wewnętrzne działały po stronie klienta).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Sama zarządza stanem otwarcia za pomocą `triggerKey` (domyślnie `'k'` + klawisz meta danej platformy) — wystarczy przekazać `actions`:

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

Każda akcja ma strukturę `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`. Obsługuje rozmyte dopasowanie po tytule i słowach kluczowych; nawigacja strzałkami i Enter; Esc zamyka okno. Przekaż `open` / `onOpenChange`, aby używać trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek filtrów nad tabelami administracyjnymi — obsługuje typy filtrów `search`, `select`, `multi-select`, `date-range`, `boolean` oraz `number-range`. Stan jest scentralizowany: zadeklaruj `filters` (typu `FilterConfig[]`), utrzymuj pojedynczy obiekt `values` i aktualizuj go przez jedno wywołanie `onChange`:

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

Każdy filtr ma postać `{ key, type, label, options?, … }`. Moduł eksportuje również komponenty `AdminDataTable`, `StatusChip` i `AmountCell` dla widoków tabel administracyjnych. (Nie ma eksportu `<AdminFilters>` ani wbudowanej funkcji zapisu jako widoku.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search` rozciąga się, aby wykorzystać wolną przestrzeń; kontrolki wyboru i zakresów kurczą się, zanim przekroczą kontener. Używaj jednego pola wyszukiwania z opóźnieniem (debounce) na pasek narzędzi.

Zakresy dat zapisują `<key>From` i `<key>To`; zakresy liczbowe zapisują `<key>Min` i `<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym wywołaniu `onChange`, zachowując wartości pozostałych filtrów. Częściowy zakres, w tym wartość liczbowa zero, liczy się jako aktywny i można go zresetować. `onReset` pozwala hostowi przywrócić własne wartości domyślne.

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

Użyj `width` dla zakotwiczeń po lewej/prawej stronie oraz `height` dla góry/dołu (nie ma predefiniowanej właściwości `size`). Warianty określane przez właściwość `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu tła
- `persistent` — odsuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener układu pionowego dla treści (spójny `gap` między sekcjami, opcjonalne `fill`). **Nie** renderuje nagłówka z tytułem ani okruszkami nawigacyjnymi — skomponuj nad nim `<Breadcrumbs>` + nagłówek lub użyj układu strony. Dla okruszków nawigacyjnych użyj samodzielnego komponentu `<Breadcrumbs>` (opisanego wyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` dla stron oraz `DocSectionNav` dla nagłówków w obrębie bieżącej strony. Nadaj każdej stronie stabilne ID oraz `href`, aby można było otworzyć ją w innej karcie. Przekaż ID bieżącej strony jako `activeId`. Dla rozdziału, który jedynie grupuje tematy, podaj `children` i pomiń `href`.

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

W statycznym układzie Lumen komponent `DocSidebar` automatycznie rejestruje inicjalizator dla bieżącej strony. Niestandardowy indeks może korzystać z tego samego zachowania. Umieść jego element główny **wewnątrz** przewijalnego kontenera `nav` lub `aside`. Użyj stabilnego tytułu oraz ID pierwszego elementu zarówno na serwerze, jak i po stronie klienta.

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

Lumen zbiera po jednym inicjalizatorze na dokument. Respektuje fokus klawiatury, odnośniki do fragmentów w pasku bocznym oraz ręczne przewinięcie przez czytelnika. Hook serwerowy zwraca pusty obiekt, gdy brakuje zbierającego renderera lub gdy funkcja jest wyłączona. Przy wyłączonych skryptach bieżący odnośnik pozostaje oznaczony i w pełni użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma komponentu podrzędnego `<Accordion.Item>`). Domyślnie otwarty może być tylko jeden panel; przekaż `multiple`, aby umożliwić otwarcie wielu paneli naraz:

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

Struktura elementu: `{ id, title, subtitle?, content, icon?, disabled? }`. Eksportowany jest również pomocniczy komponent opakowujący `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z animowanym obramowaniem gradientowym — oraz `MotionLazy`, czyli provider ładujący z opóźnieniem (lazy-load) funkcje biblioteki framer-motion (nie ma ogólnego wrappera wejścia `<Animate type="fade-up">`):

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

Osadza kod SVG i nakłada kolor za pomocą maski CSS (domyślnie używa `currentColor` — możesz przekazać dowolny kolor CSS, np. token motywu przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez konieczności eksportowania oddzielnych kopii dla każdego koloru.

### Szuflada ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Wbudowana w aplikację szuflada ustawień (tryb motywu, układ, zestaw kolorów). Opakuj aplikację w `<SettingsProvider>`, zamontuj `<SettingsDrawer>` jednokrotnie i otwieraj go za pomocą hooka `useSettingsDrawer` — nie ma pojedynczego komponentu `<Settings>` z właściwościami `open`/`onClose`:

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

Stan jest przechowywany w magazynie ustawień Prism (`useSettingsStore` z `@omnitron-dev/prism/state`) i utrwalany w localStorage.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje listę zmian (nie ma pojedynczego komponentu `<Changelog>` — komponuj `<ChangelogTimeline>` z elementów podrzędnych `<ChangelogEntry>`):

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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych i szufladach, `useReturnFocus` przy zamykaniu.
- **Nawigacja klawiaturą** — pełne wsparcie w menu, kartach, kreatorach kroków, palecie poleceń i przeglądarce obrazów (lightbox).
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — `<VisuallyHidden>` dla przycisków z samymi ikonami oraz wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności MUI v9, który domyślnie spełnia wymagania WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez standardową właściwość `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy — nie ma **żadnego wrappera `forwardRef`**, przez który trzeba by się przebijać, a w kodzie wywołującym również nie jest potrzebne `React.forwardRef`.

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

Komponenty udostępniające interfejs imperatywny dołączają jego typ poprzez pole `ref?: Ref<HandleType>` w swoim interfejsie właściwości — identyczna ergonomia w miejscu wywołania, bez konieczności stosowania `useImperativeHandle` po stronie konsumenta.

## Właściwości slotów w MUI v9 {#mui-v9-slot-props}

W przypadku komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) prism reeksportuje interfejs API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają dla zachowania kompatybilności wstecznej, ale w trybie deweloperskim MUI v9 emitują ostrzeżenie o wycofaniu — podczas modyfikowania kolejnych miejsc użycia migruj je na `slotProps={{ input: { … } }}` itd.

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

Do poniższych kontrolek użyj głównego pliku zbiorczego komponentów. [Indeks pakietu](../../reference/api-index.mdx) zawiera dedykowane punkty wejścia dla większych funkcji, takich jak mapa czy edytor badań.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Eksportowane dodatkowo {#also-exported}

Poniższe elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tu dotychczas własnego opisu. Zestawiono je z ich rzeczywistymi sygnaturami zamiast zmyślonych przykładów — brakowało jedynie informacji o samym ich istnieniu.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w trakcie montowania, dzięki czemu **obsługuje zmienną wysokość**, a wiersz może się rozwijać bez zakłócania przewijania. Funkcja `getKey` musi być stabilna — to ona przetrwa zmianę kolejności. Ustaw `maxHeight`, gdy kontener nadrzędny nie ma ograniczonej wysokości, np. wewnątrz okna Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Otacza każdy bezpośredni element potomny komórką siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, w którym renderer treści rysuje zawartość |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentu](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown używany przez strony treści |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu, bez ładowania zbioru danych selektora |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | Komponent `<Image>`, który wyświetla ikonę zastępczą w przypadku błędu ładowania źródła |

### Komunikaty i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert osadzony bezpośrednio w treści zamiast na krawędzi strony. Zasady obsługi błędów formularzy opisano w [Formularzach](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Komponent Snackbar bez dostawcy — dla obszarów, które nie mają nad sobą `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover zaprojektowany do współpracy z hookiem `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych pozycji |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i zostały opisane powyżej. Elementy składowe,
z których są zbudowane — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji, którego nie
obejmują te cztery gotowe warianty. Sięgaj po nie tylko w takich przypadkach;
gotowe warianty zapewniają obsługę dostępności.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` oraz `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w sekcji [Formularze](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę przetwarzania Markdown → dokument typowany → React z zachowaniem źródła. Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednokrotnie. Obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje, karty, KaTeX oraz ścisłe diagramy Mermaid. Funkcja `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków i diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Do zapisu matematycznego użyj `$...$` / `$$...$$`, do diagramów bloku `mermaid`, a dla zarejestrowanego widżetu bloku `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}`. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonym `:::tab{label="..."}` wykorzystują składnię dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do aplikacji hosta z jawną, wersjonowaną walidacją właściwości. Źródło nie może importować kodu JavaScript, rejestrować komponentów ani nadawać uprawnień. Rejestry należą do każdego dokumentu z osobna, a nie do globalnego stanu procesu. `TipTapRenderer` udostępnia także `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy kod HTML i nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swój kod źródłowy; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufania (trust) oraz limitami rozwijania makr i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG podlega sanityzacji i jest wyświetlany jako izolowany obraz SVG, zachowując style układu bez wstrzykiwania na stronę CSS kontrolowanego przez dokument. Elementy aktywne oraz linki są usuwane; granica obrazu w przeglądarce blokuje wykonywanie skryptów i ładowanie zasobów zewnętrznych. Zmiany motywu są serializowane. Limity kodu źródłowego, AST, bloków i krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do aplikacji hosta muszą samodzielnie przestrzegać jej polityk dostępności, zasobów, sieci i uprawnień. Ten renderer odpowiada za warstwę prezentacji, a nie za weryfikację dowodów czy semantykę Noesis. To aplikacja hosta odpowiada za niezmienną tożsamość rewizji, weryfikację skrótów, autoryzację oraz publikację. Nieznane lub błędne bloki zachowują swój kod źródłowy zamiast udawać poprawną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Zorientowany blokowo edytor naukowy oparty na Tiptap/ProseMirror, wykorzystujący ten sam kontrakt Markdown, zapisu matematycznego, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` jest celowo wartością początkową, a nie kontrolowanym ciągiem aktualizowanym przy każdym naciśnięciu klawisza. Zmień React `key` podczas wczytywania innej edycji lub jawnego rozwiązywania konfliktu. Callback `onChange` otrzymuje synchroniczny, niemutowalny obiekt `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na opóźnioną (debounce) aktualizację. Zapisuj zwrócony kod Markdown, a nie wewnętrzny JSON ProseMirror. Aplikacja hosta odpowiada za rewizje, autoryzację, żądania zapisu, konflikty i współpracę.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `initialSource` | Początkowy kod Markdown. Dla niezmienionych bloków zachowywane jest oryginalne źródło. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w ref, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i powierzchnię edycji. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodowych UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Kontrolki edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, izolowany zakresowo rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez aplikację hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines operacji bloku (domyślnie `true`). Skróty klawiszowe pozostają dostępne po jego ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródwierszowe i zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety oraz nieobsługiwana składnia zachowują kod źródłowy jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy margines oferuje wstawianie oraz menu bloku przy wskazanym lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + Strzałka w górę/w dół przesuwa bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne identyfikatory i zachowują kursor wewnątrz przenoszonego akapitu. Każda pojedyncza operacja na bloku stanowi niezależny krok cofania, oddzielony od sąsiedniego wpisywania tekstu. Etykiety `blockMenu` i `dragBlock` podlegają lokalizacji. Dla dokumentu montowany jest tylko jeden margines kontrolny; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycja całego dokumentu oraz źródła bloku to jawne operacje. Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane łączenia komórek w tabelach oraz operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy obcinane.

Nienaruszone bloki zachowują oryginalne końce linii oraz składnię. Edytowane obsługiwane bloki są serializowane z użyciem sekwencji ucieczki Markdown. Nie jest to **jednak** gwarancja zachowania dokładnego układu bajtów po każdej edycji: transfer przez schowek HTML może kanonizować zwykły Markdown. Atomy formuł, nieprzezroczyste źródła naukowe i obsługiwane formatowanie są zachowywane. Linki referencyjne, wyrównane tabele oraz nieznane konstrukcje pozostają blokami źródłowymi zamiast podlegać destrukcyjnemu przybliżaniu. Sesyjne identyfikatory bloków nie są trwałymi identyfikatorami publikacji ani cytowań; przechowuj niezmienną tożsamość edycji oraz lokalizatory źródłowe w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu obszaru widoczności (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niemutowalnego węzła ProseMirror. Serializacja i walidacja strukturalna nadal wiążą się z kosztem proporcjonalnym do rozmiaru dokumentu, a widoki węzłów React również generują narzut. Opóźnienie wejścia w przeglądarce należy mierzyć oddzielnie od parsowania czy serializacji; nie udziela się gwarancji stałego czasu edycji ani obsługi dowolnie dużych dokumentów.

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

Komponent nie certyfikuje relacji. Aplikacja hosta decyduje, czy reprezentuje ona cytowanie, hipotezę, derywację czy inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane identyfikatory i wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Prop | Przeznaczenie |
| ---- | ------------- |
| `data` | `KnowledgeGraphData` z encjami i relacjami. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji i relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i diagnostyka. |
| `onSelect` | Wybór encji lub relacji, w tym wyczyszczenie zaznaczenia. |
| `layout` | Współrzędne dla `KnowledgeProjection` dostarczone przez aplikację hosta. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor aplikacji hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem tekstu, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Kontrolka rozwijania otwiera dostępny pełnoekranowy obszar roboczy z zachowaniem zaznaczenia i układu; klawisz Escape zamyka ten widok. Kontrolki indeksu dostępne z klawiatury oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie razem ze wszystkimi jej punktami końcowymi. Interfejs jawnie informuje o pominiętych relacjach. Duży graf uruchamia się od indeksu, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie jest mechanizmem kontroli dostępu, limitem przechowywania ani zamiennikiem stronicowania po stronie serwera. Domyślna siatka to deterministyczny układ startowy, a nie porządek przyczynowo-skutkowy. Podczas przekazywania współrzędnych użyj `entityNodeId` oraz `relationNodeId`.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde uporządkowane wystąpienie zachowuje pełny tekst i tożsamość, w tym dla powtarzających się uczestników. Prism mierzy wyrenderowane pole etykiety, zawija długie nazwy ról i rozmieszcza pola z dala od innych etykiet oraz węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez położenie.

Komponent przelicza rozmieszczenie przy zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształcają tę samą geometrię przestrzeni roboczej. Kontrolka dopasowania widoku uwzględnia etykiety wykraczające poza granice węzłów; późniejsze edycje zachowują bieżący obszar widoku użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, dzięki czemu przycinanie do obszaru widoczności nie może po cichu odrzucać ról ani zmieniać ich położenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury.

### Wybór silnika i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając wprowadzania drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe na bazie ProseMirror; Lexical oferuje inny model stanu edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js i Quill udostępniają odmienne kontrakty integracji. Żaden z nich nie jest automatycznie szybszy w przypadku tego obciążenia. Wybrana ścieżka utrzymuje projekt MUI należący do aplikacji hosta w Prism, zachowywanie składni Markdown oraz renderowanie naukowe w ramach jednego kontraktu. Subskrypcje transakcji i izolowane renderowanie React oparto na [wskazówkach dotyczących wydajności](https://tiptap.dev/docs/guides/performance) dokumentacji Tiptap.

Do inspekcjonowalnych, interaktywnych diagramów relacji wykorzystywany jest React Flow. Jego [wskazówki dotyczące wydajności](https://reactflow.dev/learn/advanced-use/performance) leżą u podstaw stabilnych komponentów węzłów, zapamiętywanych (memoizowanych) projekcji i ograniczonych widoków. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie aplikacji hosta dla zagregowanych przeglądów po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki oraz rejestry rozszerzeń zarządzane przez aplikację; żaden nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism to niezależnie zaimplementowany interfejs oparty na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion. Blokowy styl interakcji nie jest formatem zapisu ani modelem dowodowym. Współpraca w czasie rzeczywistym, trwałe identyfikatory bloków, szkice offline, polecenia semantyczne Noesis oraz weryfikacja dowodów wymagają jawnych protokołów po stronie hosta i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, przenoszenie klawiaturą, wąskie ciemne układy, dostępność oraz dokładne zserializowane migawki źródła. Osobna próbka pisania dla 2000 bloków rejestruje czasy od zdarzenia beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie pomiary INP z rzeczywistych wdrożeń (field INP) ani twierdzenie o najszybszym edytorze.

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty przez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera w opublikowanej kompilacji zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, elementów informacji zwrotnej oraz tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Następujące grupy komponentów można importować niezależnie:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Użyj `@omnitron-dev/prism/core` dla `PrismProvider` i jego podstawowych hooków, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu oraz `@omnitron-dev/prism/auth` dla strażników dostępu. Mapy i edytory zachowują swoje dotychczasowe jawne podścieżki i mogą być ładowane wyłącznie na trasach, które ich wymagają. Główny plik eksportujący (root barrel) zachowuje kompatybilność, jednak importy opt-in dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz także {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozyty zbudowane z komponentów
- [Układy](./layouts.md) — komponenty szkieletu aplikacji
- [Formularze](./forms.md) — `<Field>` + formularze sterowane schematem
- [Katalog hooków](./hooks-catalog.md) — ponad 25 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
