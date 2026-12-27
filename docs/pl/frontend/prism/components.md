---
sidebar_position: 2
id: "pl/frontend/prism/components"
slug: "/pl/docs/frontend/prism/components"
title: "Katalog komponentów"
description: "Dokumentacja referencyjna dla poszczególnych widżetów w Prism."
locale: "pl"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# Katalog komponentów {#components-catalog}

Wybierz zadanie, wypróbuj przykład i otwórz **Source code**, aby przejrzeć kod TypeScript.
Dokumentacja referencyjna pozostaje dostępna również przy wyłączonym JavaScript.

| Zadanie | Przejdź do |
| --- | --- |
| Wyjaśnienie błędu lub pokazanie postępu | [Status i komunikaty zwrotne](#status--feedback) |
| Zaproponowanie przeładowania bez utraty wersji roboczej | [Powiadomienia o aktualizacjach](#update-notices) |
| Prezentacja rekordów | [Prezentacja danych](#data-display) |
| Nawigacja między ekranami | [Nawigacja](#navigation) |
| Zbieranie danych wejściowych | [Formularze](#input--form) |
| Rozmieszczenie elementów strony | [Narzędzia układu](#layout--utility) lub [układy stron](./layouts.md) |
| Złożenie przestrzeni roboczej dokumentów | [Układ dokumentu](#doclayout) lub [przestrzenie badawcze](./research.md) |

Do kompletnych sekcji ekranu użyj [bloków](./blocks.md).
Przed zintegrowaniem komponentu sprawdź [importy](#per-component-subpaths) oraz [obsługę klawiatury](#accessibility--across-the-catalog).

## Status i komunikaty zwrotne {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ten przykład uruchamia się w poprawnym stanie. Wybierz **Show validation error**, aby zobaczyć działanie
`FormAlert`; komunikat jest częścią tego przykładu.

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
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Wariant wizualny |
| `icon` | `ReactNode \| false` | (wyliczana) | Nadpisanie ikony (lub `false`, aby ją ukryć) |
| `closable` | `boolean` | `false` | Pokazuje przycisk zamykania |

**`<FormAlert>`** to kanoniczny komponent do wyświetlania błędów formularza **w linii** —
toast/snackbar jest zarezerwowany dla ulotnych zdarzeń w tle. Domyślnie przyjmuje
`severity="error"`; treść komunikatu przekazuje się jako **children** (nie ma propa `error`).
Połączenie z `react-hook-form`:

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
aplikację i wyrenderuj jego powiadomienie nad routerem. Funkcja odczytu należy do
Twojej aplikacji. W tym przykładzie serwer publikuje `{ "version": "…" }`
pod ścieżką `/build.json`, a HTML zawiera pasujący tag `<meta name="build">`.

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
użyj zaufanego punktu końcowego statusu, który jawnie autoryzuje lub kończy blokadę. Zanim włączysz
odpowiedź blokującą, zdecyduj, jak wyświetlać każdy ze stanów.

| Migawka stanu | Co widzi użytkownik | Kiedy się zmienia |
| --- | --- | --- |
| `current` | Brak powiadomienia | Jest to również początkowa migawka po stronie serwera, przed pierwszym odczytem. |
| `scheduled` | Nieblokujące ogłoszenie | Opcjonalne `checkAt` w milisekundach epoki żąda kolejnego odczytu. Osiągnięcie tego czasu samo w sobie nie rozpoczyna blokady. |
| `holding` | Okno modalne z wymaganym `title` | Zweryfikowany status lub `updates.hold(data)` po uwierzytelnionej odmowie z powodu prac serwisowych. |
| `unconfirmed` | Powiadomienie blokujące pozostaje otwarte | Odczyt nie powiódł się lub utracono łączność w trakcie blokady. Udostępnij `updates.refresh()`. |
| `available` / `load-error` | Nieblokujące powiadomienie z dostarczoną akcją | Inna kompilacja lub błąd wstępnego ładowania Vite. Sam błąd zasobu nie dowodzi aktualizacji. |

`useUpdateMonitor` uruchamia i zwalnia obserwator wraz z cyklem życia swojego komponentu.
Domyślne interwały to 60 sekund w trybie normalnym oraz 5 sekund podczas blokady.
Odczyty przekraczają limit czasu po 5 sekundach. Ukryte karty lub karty offline wstrzymują
odpytywanie i sprawdzają stan ponownie po powrocie. Sam nieudany odczyt nie może zdjąć blokady.
Zachowaj formularz zamontowany pod oknem modalnym. Klawisz Escape ani kliknięcie tła nie mogą
go zamknąć. Monitor nigdy nie przeładowuje karty ani nie ponawia operacji użytkownika.
Zobacz, jak [Console obsługuje nieudaną trasę](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="pl" />

Ulotne powiadomienia globalne. Montowane raz przez `<PrismProvider>`;
możesz je wywołać z dowolnego miejsca:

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

`useSnackbar()` udostępnia także skróty `success` / `error` / `warning` /
`info` / `close`. Maksymalną liczbę jednocześnie wyświetlanych powiadomień konfiguruje się na poziomie
providera (`maxSnackbars`).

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

`onConfirm` może być funkcją asynchroniczną — przekaż `loading`, aby wyświetlić spinner
podczas oczekiwania na zakończenie operacji. Eksportowany jest również gotowy wariant `<DeleteDialog>`.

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

Pełnoekranowy pasek ładowania — typowe zastosowanie to fallback dla Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Przekaż `portal`, aby renderować przez portal, lub nadpisz
wskaźnik postępu za pomocą `slots.progress` / `slotProps.progress`.
Eksportowane są również komponenty `SplashScreen` (pełnoekranowy z brandingiem) oraz `Spinner` (w linii).

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pl" />

Animowany element zastępczy na czas ładowania danych.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` opakowuje komponent Skeleton z MUI (`variant`: `text` /
`circular` / `rectangular`). Do złożonych placeholderów użyj dedykowanych
eksportów `<CardSkeleton>` i `<TableSkeleton>`.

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
kolorowego okrągłego kontenera; `illustration` jest renderowana bez zmian.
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
błędów z procedur obsługi zdarzeń — te trafiają do globalnych handlerów błędów okna.
Pomiń `fallback`, aby użyć wbudowanego ekranu błędu (ze szczegółami stosu
w trybie deweloperskim).

Umieść granicę błędów trasy wokół outletu i utrzymuj trwałe edytory
poza nią. Jeśli nowa wartość `resetKeys` spowoduje błąd, granica
wyświetli fallback tylko raz. Kolejna zmiana kluczy zresetuje
widoczny już fallback. Zapobiega to ponawianiu błędnej trasy podczas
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

Warianty liniowe i kołowe; tryby zdeterminowany i niezdeterminowany.
(Nie ma pojedynczego eksportu `<Progress>` — wybierz
konkretny komponent.)

`CountdownRing` odlicza do **terminu końcowego** (`Date` lub ciąg znaków
ISO), a nie przez zadany czas trwania: dzięki temu poprawnie przetrwa ponowne zamontowanie oraz
przeniesienie karty w tło, z czym zwykły timer czasu trwania sobie nie radzi.
`totalMs` służy wyłącznie jako mianownik dla wypełnionej części — pomiń
ten parametr, a pierścień zacznie w pełni wypełniony. Przełącza się na `warningColor` poniżej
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
`Omit<CardProps, 'children'>`, więc `title` jest poprawnym propem —
dziedziczonym z `Card` — ale oznacza *nagłówek karty*, a nie samą
statystykę. Kafelek z przekazanymi `title` i `total` wyrenderuje
nagłówek z pustą statystyką poniżej, przez co błędna para na pierwszy
rzut oka nie wygląda na uszkodzoną.

| Właściwość | Typ | Domyślnie | Uwagi |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Wyróżnienie wizualne |
| `title` | `ReactNode` | — | Tytuł nagłówka karty |
| `subheader` | `ReactNode` | — | Podtytuł nagłówka karty |
| `headerAction` | `ReactNode` | — | Slot akcji w prawym górnym rogu nagłówka |
| `actions` | `ReactNode` | — | Wiersz akcji w stopce |
| `disablePadding` | `boolean` | `false` | Usunięcie dopełnienia zawartości |

Card rozszerza komponent `Card` z MUI, więc propsy MUI (`onClick`, `elevation`,
`sx`, …) są przekazywane dalej. Eksportowane są również `CardSection` i `StatCard`.
Karty są zazwyczaj układane w komponencie `<Grid>` — sam komponent `<Card>`
nie odpowiada za układ.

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
| `src` | `string` | — | Adres URL obrazu; w razie braku używane są inicjały |
| `name` | `string` | — | Używane do generowania inicjałów oraz tekstu alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Kropka wskaźnika statusu |
| `badge` | `ReactNode` | — | Plakietka narożna (np. licznik) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Mechanizm zastępczy jest **deterministyczny** — ta sama nazwa zawsze
daje ten sam kolor i te same inicjały, dzięki czemu użytkownicy są
wizualnie rozpoznawalni nawet bez zdjęć.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pl" />

`<Badge>` opakowuje komponent Badge z MUI (użyj `badgeContent` / `variant="dot"`).
Do nakładki z licznikiem wygodniejszy jest pomocniczy komponent `<CountBadge>`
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

`max` ogranicza wyświetlaną wartość za pomocą sufiksu `+` (`99+`);
`variant="dot"` wyświetla kolorową kropkę bez liczby.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pl" />

Niskopoziomowa tabela. W większości tabel w aplikacji lepiej użyć
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) lub
`<AdminDataTable>` (re-eksportowanego z `components/admin-filters`),
które dodają filtrowanie, sortowanie, paginację oraz akcje wierszy.

`<Table>` jest sterowany konfiguracją — przekaż `columns` + `data` (nie jest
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
oraz `loading` (zobacz `TableProps`). Zarówno `Table`, jak i `AdminDataTable`
korzystają z ograniczonego, dostępnego z klawiatury obszaru `TableViewport`
z lokalizowalnym `scrollLabel`. Paginacja pozostaje poza obszarem przewijania
i dostosowuje się do szerokości kontenera; `maxHeight` ogranicza wysokość wierszy.
Przyklejone komórki nagłówka używają nieprzezroczystej powierzchni motywu.
Wiersze z `onRowClick` reagują na klawisze Enter i Spacja, gdy fokus znajduje się
na samym wierszu; zdarzenia klawiatury z zagnieżdżonych kontrolek zachowują swoje oryginalne działanie.

Użyj `TableColumn.minWidth` lub `sx` tabeli, aby zachować czytelność kolumn.
`AdminDataTable` przyjmuje `minWidth` dla tabeli oraz `ColumnDef.minWidth` dla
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

Nakładka na ApexCharts z domyślnymi ustawieniami dopasowanymi do motywu.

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

Samodzielny punkt wejścia `components/chart` utrzymuje wykresy poza głównym
plikiem barrel komponentów aplikacji. Biblioteka wykresów jest ładowana leniwie.
Liczbowe wysokości rezerwują przestrzeń na wykres na czas ładowania; wrapper może
kurczyć się wewnątrz obszarów roboczych flex/grid. Podpowiedzi i legendy dziedziczą
aktywny motyw, w tym niestandardowe prefiksy zmiennych CSS.
`prefers-reduced-motion` wyłącza animacje nawet wtedy, gdy wywołujący je włączy.

Dla operacyjnych szeregów czasowych stosuj linie proste, jawne jednostki oraz etykiety
czasu lokalnego/UTC. `{ x, y: null }` reprezentuje brakujące próbki; nie zastępuj ich
zerem ani nie łącz długich przerw. Zapewnij dostępną nazwę (`role="img"`, `aria-label`)
oraz alternatywę tabelaryczną, gdy liczą się dokładne wartości. Kontrolki wyboru powinny
być zwykłymi przyciskami obsługiwanymi z klawiatury poza obrazem. `ChartLegends` zawija długie etykiety.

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

Steruj stanem otwarcia i indeksu za pomocą `useLightbox`, a następnie rozłóż
`getLightboxProps()` na `<Lightbox>` (który przyjmuje tablicę `slides`).
Nie ma tu propa `controller`:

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
fallback przy błędzie (adres URL `fallbackSrc` lub `fallback` jako `ReactNode`),
domyślne leniwe ładowanie (wyłączane przez `disableLazy`) oraz opcjonalny
`placeholder` ładowania. (Nazwa propa to `ratio` — nie `aspectRatio`.)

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
| `activeLast` | `boolean` | `false` | Utrzymuje klikalność ostatniego okruszka |
| `backHref` | `string` | — | Wyświetla strzałkę powrotu przed nagłówkiem |
| `action` | `ReactNode` | — | Slot akcji po prawej stronie |
| `linkComponent` | `ElementType` | — | Komponent `Link` routera do nawigacji po stronie klienta |

Przekaż `linkComponent` (np. `Link` z react-routera), aby linki okruszków
działały po stronie klienta. Przypisz elementom nadrzędnym rzeczywiste adresy
docelowe, a bieżącą stronę pozostaw bez `href`. Bieżąca strona jest ogłaszana
przez `aria-current="page"`. Ta witryna zawiera poprawkę Prism, która utrzymuje
czytelność obu poziomów w aktywnym motywie przed hydracją.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pl" />

Menu rozwijane. Współpracuje z `<IconButton>` lub dowolnym wyzwalaczem:

`<Menu>` jest sterowane konfiguracją — przekaż `items` (typu `MenuItemDef[]`)
i steruj stanem otwarcia/kotwicy za pomocą hooka `useMenu`. Nie ma komponentów
podrzędnych `<MenuItem>` ani `<MenuDivider>`:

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
Eksportowany jest również wariant `<ContextMenu>` dla menu kontekstowych
wywoływanych prawym przyciskiem myszy.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pl" />

Wielokolumnowe menu rozwijane dla witryn z rozbudowaną nawigacją. Jest
sterowane konfiguracją — przekaż tablicę `data` (nie ma komponentu podrzędnego
`<MegaMenuColumn>`). Użyj `MegaMenu` (auto) lub jawnych wariantów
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

Kompaktowe karty dla węzłów nawigacyjnych. `<NavCard>` nawiguje przez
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

Kreator nawigacji paska bocznego. `<DashboardLayout>` korzysta z niego
wewnętrznie; możesz też używać go samodzielnie:

Sterowany przez prop `data` — tablicę sekcji, z których każda ma opcjonalny
`subheader` oraz tablicę `items` (stan aktywny jest wyliczany automatycznie
na podstawie routera):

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

Pasek ładowania u góry strony — wyświetla się podczas przejść między trasami.
Przekaż mu bieżący `pathname` (oraz opcjonalnie `search`) z routera; pasek
kończy działanie, gdy te wartości się zmienią:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (domyślnie 100 ms) zapobiega migotaniu przy szybkich przejściach.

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

Domyślnie poziomy; przekaż `orientation="vertical"`, aby uzyskać boczny
stepper. `StepperActions` + `useStepper` obsługują połączenie akcji
dalej/wstecz/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pl" />

Nie ma osobnego komponentu `<Tab>`. Możesz przekazać tablicę `tabs` z obiektami
`{ value, label, content }` albo złożyć komponenty podrzędne `<TabPanel>` —
`<Tabs>` buduje pasek kart na podstawie `value` / `label` każdego panelu i
renderuje aktywny. `onChange` otrzymuje bezpośrednio nową wartość.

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
komponentem.

Niekontrolowane karty wybierają aktywny element, który nie jest wyłączony. Jeśli
każdy element jest wyłączony, żaden panel nie jest aktywny. W przypadku podglądu
tylko do odczytu lub widoku oczekującego na hydrację utrzymuj wybór w
kontrolowanym stanie `value` i `onChange`. Wybrana zawartość pozostaje czytelna,
podczas gdy `disabled` blokuje wprowadzanie danych; późniejsze włączenie kart
zachowuje ten wybór.

Aby umożliwić zamykanie poszczególnych kart, ustaw `closable: true` na każdym
elemencie i przekaż `onClose(value)`. Ikona zamykania jest częścią tej karty, a
klawisz **Delete** wysyła żądanie zamknięcia, gdy karta ma fokus. Kliknięcie
przycisku zamykania nie wybiera nieaktywnej karty. `closeDisabled` wstrzymuje
zamykanie, pozostawiając możliwość wyboru; `closeLabel` dostarcza zlokalizowaną
nazwę dostępną dla czytników ekranu. Te same opcje działają na komponentach
podrzędnych `TabPanel`. Zamknięcie jest żądaniem: wywołujący odpowiada za
potwierdzenie i usunięcie, a w trybie kontrolowanym także za wybór. Po usunięciu
fokus przechodzi na następną dostępną kartę lub na poprzednią przy zamykaniu
ostatniej. Gdy wszystkie karty zostaną usunięte, wywołujący powinien przenieść
fokus na kontrolkę tworzenia nowej karty lub inną logiczną następną akcję.
Domyślne karty pozostają niezamykalne.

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

Opakuj zawartość w `<ScrollSpyProvider>`, oznacz każdy śledzony obszar za pomocą
`<ScrollSpySection id="…">` i odczytuj widoczną sekcję z hooka `useScrollSpy()`
(`activeId`), aby sterować własną nawigacją. Nie ma uniwersalnego widżetu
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

Śledzi, która sekcja znajduje się w widoku, za pomocą `activeId`. Używane na
stronach dokumentacji.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pl" />

Przewija okno z powrotem na samą górę przy każdej zmianie trasy — przekaż
bieżący `pathname` z routera:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Resetuje to przewijanie podczas nawigacji — nie jest to pływający przycisk
„przewiń do góry”. W tym celu zobacz hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pl" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Międzyprzeglądarkowe stylowanie natywnego przewijania. Przy precyzyjnym urządzeniu
wskazującym suwak jest przezroczysty w stanie spoczynku i pojawia się po
najechaniu kursorem na kontener lub uzyskaniu fokusu klawiatury wewnątrz niego.
Widoczność nie zmienia rozmiaru obszaru przewijania (scrollport). Obsługa
dotykowa i tryb wymuszonych kolorów zachowują widoczność natywnych kontrolek.

`autoHide` przyjmuje domyślnie wartość `true`; ustaw `autoHide={false}`, aby
suwak był stale widoczny. `hideScrollbar` nadal jawnie ukrywa pasek, zachowując
możliwość przewijania. Wspólny bazowy styl CSS zapewnia takie samo zachowanie
zagnieżdżonym obszarom przepełnienia (overflow).

## Pola wprowadzania i formularze {#input--form}

### `Field` (przestrzeń nazw: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pl" />

`Field` to **przestrzeń nazw** pól wejściowych zintegrowanych z react-hook-form —
używasz `<Field.Text>`, `<Field.Select>`, `<Field.Number>` itd.,
a nie pojedynczego polimorficznego elementu `<Field>`. Każde pole odczytuje
stan z otaczającego `FormProvider` z react-hook-form na podstawie `name`:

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

Dostępne komponenty obejmują m.in. `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` i inne.

Każde pole tekstowe rozszerza propsy komponentu `TextField` z MUI o:

| Prop | Typ | Uwagi |
| ---- | ---- | ----- |
| `name` | `string` | Mapuje na pole react-hook-form (wymagane) |
| `rules` | `RegisterOptions` | Reguły walidacji react-hook-form dla pojedynczego pola |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Dziedziczone z MUI `TextField` |

Gdy owiniesz formularz w [`<SchemaProvider>`](./forms.md), komunikaty ze schematu Zod
trafiają bezpośrednio do pól (z obsługą i18n); `rules`
nadpisuje reguły dla pojedynczego pola.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pl" />

Niewielki chip statusu/kategorii (nie jest to znacznik `<label>` formularza HTML). Użyj
`color` + `variant` dla pigułek statusu; `StatusLabel` oraz
`BooleanLabel` to gotowe presety:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Izolowany punkt wejścia to `@omnitron-dev/prism/components/label`. Warianty to
`soft` (domyślny), `filled`, `outlined` i `inverted`. Kolorowe etykiety `soft`
mierzą kontrast względem swojego półprzezroczystego wypełnienia złożonego na powierzchni
`paper` motywu, a nie samego koloru `paper`. Dobierają odcień o kontraście co najmniej
4.5:1 dla małego tekstu, korzystając w razie potrzeby z rozszerzonej skali tonalnej Prism.
Obsługuje to również presety z odwróconymi rolami tonalnymi w trybie ciemnym. Etykiety
`inverted` używają do porównania swojej białej powierzchni.

Kolory pozostają powiązane ze zmiennymi CSS motywu i niestandardowym prefiksem. Zwykłe
palety MUI bez odpowiedniego odcienia lub kolory marki, które mogą zostać rozwiązane wyłącznie
przez przeglądarkę, przechodzą na semantyczny tekst. `sx` może nadpisać prezentację;
przy zmianie koloru powierzchni lub tekstu sprawdź wynikowy kontrast. Zachowuj
opis tekstowy stanu obok koloru i używaj czytelnych rozmiarów tekstu wewnątrz skalowanych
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

Gdy `debounce > 0`, `onChange` wywołuje się po upływie tylu ms od momentu, gdy
użytkownik przestanie pisać (otrzymuje czysty ciąg znaków) — oszczędza to ręcznego
podpinania `useDebouncedValue` w każdym miejscu użycia. Przycisk czyszczenia jest wbudowany.
`aria-label` nazywa pole niezależnie od jego placeholdera;
`clearTooltip` nazywa przycisk czyszczenia.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pl" />

`<DateRangePicker>` to okno dialogowe sterowane przez
hook `useDateRangePicker` — przekaż do niego wartość zwracaną przez hook za pomocą operatora spread
(daty to wartości Day.js):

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

`variant` to `'input'` (domyślny) lub `'calendar'`; przekaż
`translations`, aby zlokalizować okno dialogowe. Eksportowany jest również
`<DateRangeInput>` (dwupolowy formularz wbudowany w linię).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pl" />

Do pól określających czas trwania (TTL, limity czasu). Wartość to czas trwania
**w sekundach** (`null` = bezterminowo/bez limitu):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` otrzymuje wartość `number | null` (sekundy). Przekaż `labels`,
aby zlokalizować nazwy jednostek.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pl" />

Lista rozwijana krajów zgodna z ISO 3166 z flagami i wyszukiwaniem. Jest
**wolna od wbudowanych zasobów** — kod konsumujący dostarcza listę `options` (oraz
opcjonalnie funkcję `getFlagSrc`); Prism nie dołącza żadnych danych o krajach:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Wartość / zmiana to kod ISO 3166-1 alpha-2 zapisany małymi literami.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pl" />

Edytor tekstu sformatowanego (rich-text) oparty na TipTap oraz renderer tylko do odczytu. Prop
`toolbar` przyjmuje **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) lub jawną konfigurację
`{ items: [...] }` — a nie zwykłą tablicę:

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

Zmiany są dostarczane synchronicznie w ramach transakcji edytora; kosztowny zapis lub podglądy opóźniaj (debounce) po stronie hosta, a nie w głównym szkicu.

Formatem zapisu jest dokument JSON TipTap — przenośny między trybem
edycji i podglądu, możliwy do indeksowania na potrzeby wyszukiwania pełnotekstowego, bezpieczniejszy niż surowy HTML.
(Eksport renderera to `TipTapRenderer` — zwróć uwagę na wielkie T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pl" />

Użyj dedykowanego punktu wejścia, aby wyświetlać zapisane dokumenty TipTap, Markdown lub HTML. Zaimportuj arkusz stylów raz w punkcie wejścia aplikacji, jeśli treść zawiera podświetlany kod. Renderer dobiera format na podstawie otrzymanej treści.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Propsy: `content`, `compact`, `className`, `sx`,
`markdownComponents` oraz `routerLinkComponent` (przekaż komponent
`Link` zintegrowany z routerem, aby zachować linki wewnętrzne po stronie klienta).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pl" />

Paleta poleceń w stylu `Cmd+K`. Samodzielnie zarządza stanem otwarcia poprzez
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
shortcut?, onSelect }`. Dopasowuje rozmycie po tytule i słowach kluczowych; strzałki +
Enter; Esc zamyka paletę. Przekaż `open` / `onOpenChange`, aby użyć
trybu kontrolowanego.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pl" />

Pasek narzędzi filtrowania nad tabelami administracyjnymi — typy filtrów `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Stan jest scentralizowany:
zadeklaruj `filters` (`FilterConfig[]`), utrzymuj jeden obiekt `values` i aktualizuj przez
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
eksportuje również `AdminDataTable`, `StatusChip` oraz `AmountCell` na potrzeby
widoków tabel administracyjnych. (Nie ma eksportu `<AdminFilters>` ani
wbudowanej funkcji zapisu widoku.) Kontrolki zawijają się w ramach dostępnej szerokości. Filtr `search`
rozszerza się, aby wykorzystać wolną przestrzeń; kontrolki wyboru i zakresów kurczą się, zanim
mogłyby wyjść poza obszar. Używaj jednego pola wyszukiwania z opóźnieniem na pasek narzędzi.

Zakresy dat przechowują `<key>From` i `<key>To`; zakresy liczbowe przechowują `<key>Min` i
`<key>Max`. Aktualizacja zakresu dat emituje oba końce w jednym `onChange`, zachowując
pozostałe wartości filtrów. Częściowy zakres, w tym wartość liczbowa zero, liczy się jako aktywny
i można go zresetować. `onReset` pozwala hostowi przywrócić własne wartości domyślne.

## Układ i komponenty pomocnicze {#layout--utility}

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

Użyj `width` dla zakotwiczenia z lewej/prawej strony oraz `height` dla góry/dołu
(nie ma predefiniowanego propsa `size`). Warianty przez prop `variant`:
- `temporary` (domyślny) — nakłada się na treść, zamyka po kliknięciu w tło
- `persistent` — odsuwa treść
- `permanent` — zawsze widoczny

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pl" />

Kontener treści układający elementy w stosie pionowym (spójny odstęp `gap` między sekcjami,
opcjonalne `fill`). **Nie** renderuje on nagłówka z tytułem/okruszkami —
złóż powyżej niego `<Breadcrumbs>` + nagłówek lub użyj układu strony.
Do okruszków użyj samodzielnego komponentu `<Breadcrumbs>`
(opisanego wyżej):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pl" />

Użyj `DocSidebar` do nawigacji po stronach oraz `DocSectionNav` do nagłówków na bieżącej
stronie. Nadaj każdej stronie stabilne ID oraz `href`, aby można ją było otworzyć w nowej karcie.
Przekaż ID bieżącej strony jako `activeId`. W przypadku rozdziału, który jedynie grupuje tematy,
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
bieżącej strony. Niestandardowy indeks może korzystać z tego samego zachowania.
Umieść jego korzeń **wewnątrz** przewijanego elementu `nav` lub `aside`. Użyj stabilnego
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

Lumen zbiera jeden inicjalizator na dokument. Respektuje fokus klawiatury,
odnośniki do fragmentów w pasku bocznym oraz ręczne przewijanie przez czytelnika.
Hook serwerowy zwraca pusty obiekt bez zbierającego renderera lub gdy jest
wyłączony. Gdy skrypty są wyłączone, bieżący link pozostaje oznaczony i użyteczny.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pl" />

`<Accordion>` jest sterowany konfiguracją — przekaż tablicę `items` (nie ma
elementu podrzędnego `<Accordion.Item>`). Domyślnie otwarty jest jeden panel; przekaż
`multiple`, aby umożliwić otwarcie wielu paneli naraz:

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
Eksportowany jest również pomocniczy wrapper `<SimpleAccordion>`.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pl" />

Moduł `animate` eksportuje `AnimateBorder` — komponent `Box` z
animowanym obramowaniem gradientowym — oraz `MotionLazy`, provider, który
ładuje z opóźnieniem funkcje biblioteki framer-motion (nie ma ogólnego
wrappera wejścia `<Animate type="fade-up">`):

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

Osadza SVG i nakłada kolor za pomocą maski CSS (domyślnie używa
`currentColor` — przekaż dowolny kolor CSS, np. token motywu
przez `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Pozwala barwić ikony bez eksportowania osobnych kopii dla każdego koloru.

### Panel ustawień — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pl" />

Panel ustawień w aplikacji (tryb motywu, układ, preset kolorystyczny).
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

Stan jest obsługiwany przez magazyn ustawień Prism (`useSettingsStore`
z `@omnitron-dev/prism/state`) — zapisywany trwale w localStorage.

### Dziennik zmian — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pl" />

Renderuje oś zmian (nie ma pojedynczego komponentu `<Changelog>` —
zbuduj `<ChangelogTimeline>` z elementów podrzędnych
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

- **Zarządzanie fokusem** — `useFocusTrap` w oknach modalnych/panelach wysuwanych,
  `useReturnFocus` przy zamykaniu.
- **Nawigacja klawiaturą** — pełna obsługa w menu, kartach,
  stepperach, palecie poleceń i podglądzie lightbox.
- **Role ARIA** — poprawne atrybuty `role` / `aria-*`.
- **Tekst dla czytników ekranu** — `<VisuallyHidden>` dla przycisków zawierających wyłącznie
  ikony oraz wskaźników stanu.
- **Ograniczony ruch** — animacje respektują `prefers-reduced-motion`.

Przyciski, pola tekstowe i listy wyboru dziedziczą fundament dostępności MUI v9,
który domyślnie spełnia wymagania WCAG 2.1 AA.

## Referencje (React 19) {#refs-react-19}

Każdy komponent Prism udostępnia swój bazowy element DOM poprzez
standardowy prop `ref`. React 19 przekazuje `ref` bezpośrednio przez propsy —
nie ma **żadnego wrappera `forwardRef`** do przekazywania w głąb,
a miejsca użycia po stronie konsumenta również nie potrzebują `React.forwardRef`.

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
przez pole `ref?: Ref<HandleType>` w swoim interfejsie propsów —
identyczna ergonomia w miejscu wywołania, bez zbędnego kodu wokół `useImperativeHandle`
po stronie konsumenta.

## Propsy slotów w MUI v9 {#mui-v9-slot-props}

Dla komponentów obsługujących sloty (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism reeksportuje API `slotProps` z MUI v9.
Starsze formy `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
nadal działają w ramach kompatybilności wstecznej, ale w trybie deweloperskim MUI v9 emitują
ostrzeżenie o wycofaniu — zmigruj do `slotProps={{ input: { … } }}`
itd., gdy będziesz modyfikować kolejne miejsca użycia.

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

Dla poniższych kontrolek użyj głównego pliku eksportującego komponenty (barrel file). [Indeks pakietów](../../reference/api-index.mdx) wymienia dedykowane punkty wejścia dla większych funkcji, takich jak mapa czy edytor badawczy.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Pozostałe eksporty {#also-exported}

Poniższe elementy są eksportowane z `@omnitron-dev/prism/components` i nie miały tu
wcześniej własnej sekcji. Zostały wymienione z ich rzeczywistymi sygnaturami zamiast wymyślonych przykładów — brakowało przede wszystkim samej informacji o tym, że istnieją.

### Listy i układ {#lists-and-layout}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Wirtualizowana lista oparta na `@tanstack/react-virtual`. Mierzy wiersze w momencie montowania, dzięki czemu **obsługuje zmienne wysokości**, a wiersz może się rozszerzać bez psucia przewijania. Funkcja `getKey` musi być stabilna — to ona utrzymuje identyfikację elementów przy zmianie kolejności. Ustaw `maxHeight`, gdy komponent nadrzędny nie ma ograniczonej wysokości, np. wewnątrz komponentu Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Opakowuje każdy bezpośredni element podrzędny w komórkę siatki |
| `ContentRoot` | ostylowany `div` | Kontener typograficzny, do którego renderuje silnik renderujący treść |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Nawigacja dokumentu](#doclayout) z opcjonalnym kompaktowym paskiem bocznym |

### Treść {#content}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `Markdown` | `{ children, className, … }` | Renderer Markdown używany przez strony z treścią |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Pojedyncze emoji z zestawu, bez ładowania całego zbioru danych selektora |
| `FlagIcon` | `{ code, … }` | Flaga kraju, używana przez `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>`, który wyświetla ikonę zastępczą, gdy źródło zawiedzie |

### Informacje zwrotne i nakładki {#feedback-and-overlays}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alert umieszczony w przepływie treści zamiast na krawędzi strony. W przypadku błędów formularza zapoznaj się z zasadami w [Formularzach](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar bez providera — dla obszarów, które nie mają nad sobą `<PrismProvider>` |
| `CustomPopover` | `{ … }` | Popover, z myślą o którym zbudowano `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nakładające się awatary z licznikiem nadmiarowych elementów |

### Wykresy {#charts}

| Komponent | Sygnatura | Opis |
| --------- | --------- | ---- |
| `ChartLegends` | `{ … }` | Wiersze legendy, możliwe do użycia niezależnie od wykresu |
| `ChartLoading` | `{ sx, className, type }` | Szkielet ładowania w kształcie wykresu |

### Elementy wewnętrzne nawigacji {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` oraz `NavSectionMini`
stanowią API nawigacji i zostały opisane powyżej. Elementy, z których są
złożone — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — są
eksportowane po to, aby projekt mógł zbudować układ nawigacji, którego nie obejmują
cztery gotowe warianty. Sięgaj po nie tylko w takich sytuacjach; gotowe warianty zawierają już
obsługę zachowań związanych z dostępnością.

### W innych miejscach {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` i `MapCoverageLayer` mają własną
stronę: [Mapy](./maps.md). Pola wejściowe `Field.*` znajdują się w [Formularzach](./forms.md).

## Dokumenty badawcze {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pl" />

`@omnitron-dev/prism/components/research` dodaje ścieżkę Markdown z zachowaniem źródła → dokument typowany → React. Zaimportuj `@omnitron-dev/prism/components/research/styles.css` jednorazowo. Obsługuje GFM, stabilne kotwice nagłówków Unicode, adnotacje (admonitions), karty, KaTeX oraz ścisłe diagramy Mermaid. `parseResearchMarkdown(source, documentId)` zwraca drzewo dokumentu, konspekt nagłówków i diagnostykę; atrybuty węzłów zachowują pozycje w kodzie źródłowym.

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

Użyj `$...$` / `$$...$$` dla wyrażeń matematycznych, bloku kodu `mermaid` dla diagramów oraz bloku kodu `prism` zawierającego `{"type":"quantity","version":1,"props":{"value":3}}` dla zarejestrowanego widżetu. `:::note`, `:::warning` oraz `:::tabs` z zagnieżdżonymi `:::tab{label="..."}` używają składni dyrektyw. Niestandardowe widżety to zwykłe komponenty React należące do hosta z jawną, wersjonowaną walidacją właściwości (props). Źródło nie może importować JavaScriptu, rejestrować komponentów ani przyznawać uprawnień. Rejestry należą do każdego dokumentu z osobna, a nie do stanu globalnego procesu. `TipTapRenderer` udostępnia także `nodeRenderers` oraz `inheritRegisteredNodes`; istniejące rejestracje globalne pozostają domyślnie obsługiwane, natomiast `ResearchDocument` wyłącza dziedziczenie.

Surowy HTML i nieobsługiwane konstrukcje pozostają nieaktywne wraz z diagnostyką źródła. Nieobsługiwane silniki diagramów zachowują swoje źródło; Pintora nie jest interpretowana jako Mermaid. TeX działa z wyłączonym trybem zaufanym oraz limitami rozwijania i rozmiaru. Źródło Mermaid nie może zmieniać konfiguracji renderera; wyrenderowany kod SVG jest sanityzowany i wyświetlany jako izolowany obraz SVG, zachowując style układu bez wstrzykiwania CSS kontrolowanego przez dokument na stronę. Aktywne elementy i linki są usuwane; granica obrazu w przeglądarce wyłącza skrypty i zasoby zewnętrzne. Zmiany motywu są serializowane. Diagramy są wyśrodkowywane do ich naturalnej szerokości i kurczą się do 75% na wąskich ekranach przed włączeniem przewijania poziomego; niestandardowe renderery mogą ponownie wykorzystać `diagramMediaStyle(viewBox, fit)` oraz `useDiagramFontRevision(fontFamily)` z `@omnitron-dev/prism/components/doc-layout`. Przekaż `sourceProfile="docusaurus"` podczas renderowania treści korzystających z jawnych kotwic nagłówków `{#id}` i linków do fragmentów z przestrzenią nazw. Do renderowania niezaufanych lub prywatnych wiadomości `Markdown` z `@omnitron-dev/prism/components/content-renderer` obsługuje `embeddedMedia="text"`, aby wyświetlać opisy obrazów przy zachowaniu klikalności zwykłych linków. Limity źródła/AST/bloków/krawędzi ograniczają akceptowane dane wejściowe, **a nie czas wykonania**: Mermaid działa w głównym wątku przeglądarki. Widżety należące do hosta muszą niezależnie przestrzegać polityk dostępności, zasobów, sieci i uprawnień hosta. Ten renderer zapewnia prezentację, a nie weryfikację dowodów ani domenową semantykę dowodową. To host zarządza niezmienną tożsamością rewizji, weryfikacją skrótów (digest), autoryzacją i publikacją. Nieznane lub błędne bloki zachowują kod źródłowy, zamiast udawać pomyślną weryfikację.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pl" />

Zorientowany na bloki edytor naukowy wykorzystujący Tiptap/ProseMirror oraz ten sam kontrakt Markdown, matematyki, diagramów i widżetów co `ResearchDocument`.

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

`initialSource` jest celowo wartością początkową, a nie kontrolowanym ciągiem znaków przy każdym naciśnięciu klawisza. Zmień Reactowe `key` podczas ładowania kolejnej edycji lub jawnego uzgadniania konfliktu. `onChange` otrzymuje synchroniczną, niezmienną migawkę `ResearchSnapshot` (`format`, `blocks`, `getSource()`); operacja zapisu nie czeka na aktualizację z opóźnieniem (debounce). Zapisuj zwrócony Markdown, a nie wewnętrzny JSON ProseMirror. To host zarządza rewizjami, autoryzacją, żądaniami zapisu, konfliktami i współpracą.

| Prop | Zastosowanie |
| ---- | ------------ |
| `initialSource` | Początkowy kod Markdown. Oryginalne źródło jest zachowywane dla niezmienionych bloków. |
| `onChange` | Migawka transakcji; przechowuj najnowszą migawkę w refie, aby uniknąć ponownego renderowania całej aplikacji. |
| `ref` | `getSnapshot()` oraz `focus()`. |
| `readOnly` | Blokuje zarówno elementy sterujące, jak i edytowalną powierzchnię. |
| `maxSourceLength` | Limit długości źródła w jednostkach kodu UTF-16, ograniczony globalnym limitem parsera badawczego. |
| `labels`, `previewLabels` | Elementy sterujące edytora oraz współdzielone etykiety podglądu naukowego. |
| `widgets` | Jawny, ograniczony zakresem rejestr `ResearchWidgets`. |
| `insertions` | Dodatkowe szablony bloków `{ id, label, source, keywords? }` dostarczane przez hosta. |
| `blockControls` | Wyświetla jeden kontekstowy margines bloków (domyślnie `true`). Skróty klawiszowe pozostają dostępne po ukryciu. |
| `className`, `sx` | Dostosowanie prezentacji zgodne z motywem. |

Wpisz `/` w pustym akapicie, aby otworzyć paletę wstawiania. Nagłówki, listy, listy zadań, kod, równania śródliniowe i zwykłe tabele GFM mają edytowalną strukturę. Równania blokowe, diagramy, zarejestrowane widżety i nieobsługiwana składnia zachowują źródło jako atomowe bloki z podglądem naukowym i oknem dialogowym źródła. Kontekstowy margines oferuje wstawianie oraz menu bloku przy wskazanym kursorem lub zaznaczonym bloku. Przeciągnij uchwyt, aby zmienić kolejność; na urządzeniach dotykowych użyj menu. Kombinacja Ctrl/Command + Alt + Strzałka w górę/w dół przenosi bieżący blok bez użycia wskaźnika. Wszystkie trzy ścieżki współdzielą transakcje ProseMirror oparte na tożsamości, odrzucają nieaktualne tożsamości i zachowują kursor wewnątrz przenoszonego akapitu. Każda dyskretna operacja na bloku stanowi niezależny krok cofania, oddzielony od sąsiedniego pisania. Etykiety `blockMenu` i `dragBlock` można lokalizować. Dla całego dokumentu montowany jest tylko jeden margines; treść naukowa nie jest kopiowana do drugiego edytowalnego drzewa DOM. Edycje całego dokumentu i źródła bloku są operacjami jawnymi. Przełączenie w tryb `readOnly` zamyka otwarte okna dialogowe edycji i blokuje polecenia transakcji. Nieobsługiwane łączenia komórek tabeli i operacje przekraczające budżet są odrzucane, a nie po cichu spłaszczane czy obcinane.

Nienaruszone bloki zachowują oryginalne końce linii i składnię. Edytowane obsługiwane bloki są serializowane z eskejpowaniem Markdown. Nie jest to gwarancja zachowania identycznych bajtów po każdej edycji: transfer HTML ze schowka może kanonizować zwykły Markdown. Atomy formuł, nieprzezroczyste źródła naukowe i obsługiwane formatowanie są zachowywane. Linki w stylu referencyjnym, wyrównane tabele i nieznane konstrukcje pozostają blokami źródłowymi, zamiast być destrukcyjnie przybliżane. Identyfikatory bloków sesji nie są stabilnymi identyfikatorami publikacji ani cytowań; przechowuj niezmienną tożsamość edycji i lokalizatory źródła w modelu aplikacji.

Podglądy naukowe są aktywowane w pobliżu widocznego obszaru (viewport). React nie renderuje ponownie dokumentu nadrzędnego przy każdej transakcji; serializacja niezmienionych bloków jest buforowana według niezmiennego węzła ProseMirror. Serializacja i walidacja strukturalna wciąż mają koszt proporcjonalny do dokumentu, a widoki węzłów React również mają swój koszt. Opóźnienie wprowadzania w przeglądarce mierz oddzielnie od parsowania lub serializacji; nie gwarantuje się stałego czasu edycji ani obsługi dowolnego rozmiaru dokumentu.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pl" />

Konfigurowalna powierzchnia React Flow dla typowanych relacji wiedzy. Model danych jest niezależny od współrzędnych węzłów React Flow. Relacja jest węzłem pierwszej kategorii z uporządkowanymi, nazwanymi wystąpieniami wejść i wyjść; nie jest spłaszczana do niepowiązanych krawędzi parami.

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

Komponent nie certyfikuje relacji. Host określa, czy reprezentuje ona cytowanie, hipotezę, wyprowadzenie czy inną relację. Powtarzający się uczestnicy w różnych rolach są zachowywani, a cykle są dozwolone. Walidacja danych wejściowych odrzuca zduplikowane tożsamości i wiszące referencje. Identyfikatory encji i relacji mają niezależne przestrzenie nazw.

| Prop | Zastosowanie |
| ---- | ------------ |
| `data` | `KnowledgeGraphData` zawierający encje i relacje. |
| `visibleBudget` | Maksymalna liczba widocznych węzłów encji + relacji; domyślnie 300. |
| `labels` | Zlokalizowane kontrolki, instrukcje i diagnostyka. |
| `onSelect` | Wybór encji lub relacji, włącznie z wyczyszczeniem zaznaczenia. |
| `layout` | Współrzędne dostarczone przez hosta dla `KnowledgeProjection`. |
| `onLayoutChange` | Współrzędne wizualne po przeciągnięciu; nie stanowi semantycznej mutacji grafu. |
| `renderDetails` | Inspektor hosta dla wybranego obiektu. |
| `height` | Wysokość mapy, domyślnie 560px. |
| `edgeLabelGap` | Minimalny odstęp w przestrzeni płótna między zmierzonymi etykietami ról a węzłami; domyślnie 8. |
| `edgeLabelMaxWidth` | Maksymalna szerokość etykiety przed zawinięciem, w jednostkach płótna; domyślnie 240. |
| `className`, `sx` | Stylowanie i integracja z motywem. |

Przeszukiwalny indeks i mapa współdzielą zaznaczenie. Kontrolka rozwijania otwiera dostępny obszar roboczy na pełny ekran, którego okno dialogowe pobiera swoją dostępną nazwę z widocznego tytułu grafu (`aria-labelledby`), zachowując zaznaczenie i układ; klawisz Escape lub Zwiń zamyka okno dialogowe i przywraca fokus klawiatury na przycisk rozwijania (`labels.title`, `labels.expand` oraz `labels.collapse` lokalizują te kontrolki). Dostępne z klawiatury kontrolki indeksu oraz widok listy stanowią alternatywę dla nawigacji przestrzennej. Ograniczone sąsiedztwo dopuszcza relację wyłącznie wraz ze wszystkimi jej punktami końcowymi. Interfejs użytkownika jawnie raportuje pominięte relacje. Duży graf zaczyna się od indeksu, z którego użytkownik wybiera sąsiedztwo; brak krawędzi w tym widoku nie oznacza braku powiązania. Przekazuj wyłącznie autoryzowane dane: ten budżet prezentacji nie jest kontrolą dostępu, limitem przechowywania ani zamiennikiem stronicowania po stronie serwera. Domyślna siatka jest deterministycznym układem startowym, a nie uporządkowaniem przyczynowym. Używaj `entityNodeId` i `relationNodeId` podczas dostarczania współrzędnych.

Etykiety ról współdzielą jedną warstwę mierzonego rozmieszczania. Każde uporządkowane wystąpienie zachowuje swój pełny tekst i tożsamość, włącznie z powtarzającymi się uczestnikami. Prism mierzy wyrenderowane pole etykiety, zawija długie role i umieszcza pola z dala od innych etykiet i węzłów. Przesunięte etykiety mają kropkowaną linię odniesienia prowadzącą do punktu środkowego własnej ścieżki. Rozmieszczenie jest deterministyczne dla zmierzonej geometrii; nie gwarantuje globalnie minimalnego układu ani nie koduje priorytetu semantycznego poprzez pozycję.

Komponent przelicza rozmieszczenie przy zmianie ścieżek, tekstu, czcionek lub wymiarów węzłów. Przesuwanie i powiększanie przekształca tę samą geometrię świata. Kontrolka dopasowania do widoku uwzględnia etykiety poza granicami węzłów; kolejne edycje zachowują obszar widoczny użytkownika. Wszystkie dopuszczone krawędzie pozostają zamontowane, więc przycinanie do obszaru widocznego (viewport culling) nie może po cichu odrzucić ról ani zmienić ich położenia. `visibleBudget` nadal ogranicza dopuszczoną projekcję incydencji. Wybierz linię, aby zbadać jej relację oraz pełną uporządkowaną listę portów; przeszukiwalny indeks pozostaje alternatywą obsługiwaną z klawiatury.

### Wybór silników i zakres {#engine-choices-and-scope}

Edytor naukowy rozszerza istniejący stos Tiptap/ProseMirror, unikając drugiego, niekompatybilnego modelu dokumentu. BlockNote zapewnia gotowe środowisko blokowe na bazie ProseMirror; Lexical dostarcza inny stan edytora i system wtyczek; Slate/Plate, Milkdown, Editor.js oraz Quill oferują odmienne kontrakty integracji. Żaden z nich nie jest automatycznie szybszy dla tego obciążenia. Wybrana ścieżka utrzymuje należący do hosta projekt MUI w Prism, zachowywanie Markdown oraz renderowanie naukowe w ramach jednego kontraktu. Wskazówki Tiptap dotyczące [wydajności](https://tiptap.dev/docs/guides/performance) posłużyły przy projektowaniu subskrypcji transakcji i izolowanego renderowania React.

React Flow służy do inspekcjonowalnych, interaktywnych diagramów relacji. Jego wskazówki dotyczące [wydajności](https://reactflow.dev/learn/advanced-use/performance) kształtują stabilne komponenty węzłów, memoizowane projekcje oraz ograniczone widoki. Renderery Canvas lub WebGL, takie jak Cytoscape czy Sigma, pozostają możliwym wyborem na poziomie hosta dla zagregowanych przeglądów po zmierzeniu rzeczywistej skali. Obecny komponent nie jest nieograniczonym płótnem na milion węzłów ani silnikiem wnioskowania semantycznego. Oba komponenty obsługują etykiety, dane, polityki i rejestry rozszerzeń należące do aplikacji; żaden nie wymaga konkretnego backendu domenowego.

Edytor badawczy Prism jest niezależnie zaimplementowanym interfejsem opartym na otwartym rdzeniu Tiptap/ProseMirror. Nie zawiera płatnego szablonu Tiptap Notion. Styl interakcji blokowej nie jest formatem przechowywania ani modelem dowodu. Współpraca w czasie rzeczywistym, trwałe tożsamości bloków, wersje robocze offline, polecenia semantyczne specyficzne dla domeny oraz weryfikacja dowodów wymagają jawnych protokołów hosta i nie wynikają z samych kontrolek blokowych. Zestaw testów akceptacyjnych w przeglądarce obejmuje rzeczywiste przeciąganie, poruszanie się klawiaturą, wąskie ciemne układy, dostępność oraz dokładne zserializowane migawki źródła. Osobna próbka pisania na 2000 blokach rejestruje czasy od beforeinput do klatki animacji; są to lokalne pomiary diagnostyczne, a nie terenowe INP ani deklaracja najszybszego edytora.

## Selektywne importy komponentów {#opt-in-component-imports}

Console importuje swoje komponenty przez dedykowane punkty wejścia pakietu. Każdy punkt wejścia zawiera w opublikowanej kompilacji zarówno kod JavaScript, jak i deklaracje typów, dzięki czemu aplikacje mogą korzystać z nawigacji, informacji zwrotnej i tabel danych bez ładowania map czy edytorów tekstu sformatowanego.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Niezależnie można importować następujące grupy komponentów:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Użyj `@omnitron-dev/prism/core` dla `PrismProvider` i jego głównych hooków, `@omnitron-dev/prism/layouts` do kompozycji układów, `@omnitron-dev/prism/state` dla magazynów stanu oraz `@omnitron-dev/prism/auth` dla strażników dostępu. Mapy i edytory zachowują swoje dotychczasowe jawne podścieżki i mogą być ładowane wyłącznie na trasach, które ich wymagają. Główny plik barrel pozostaje kompatybilny, ale selektywne importy dają odbiorcy ściślejszą kontrolę nad grafem zależności.

## Zobacz też {#see-also}

- [Bloki](./blocks.md) — pełnostronicowe kompozycje zbudowane z komponentów
- [Układy](./layouts.md) — komponenty powłoki
- [Formularze](./forms.md) — `<Field>` + formularze oparte na schematach
- [Katalog hooków](./hooks-catalog.md) — ponad 25 hooków React
- [Motyw](./theme.md) — kolory, typografia, tryb ciemny
