---
sidebar_position: 6
id: "pl/frontend/prism/hooks-catalog"
slug: "/pl/docs/frontend/prism/hooks-catalog"
title: "Katalog hooków"
description: "48 hooków React eksportowanych z @omnitron-dev/prism/hooks."
locale: "pl"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Katalog hooków {#hooks-catalog}

`@omnitron-dev/prism/hooks` dostarcza hooki używane wewnętrznie przez
komponenty i udostępnione do wykorzystania w Twoim kodzie. Wszystkie są
bezpieczne w środowisku SSR dzięki `useIsomorphicLayoutEffect` tam,
gdzie jest to potrzebne.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Stan i dane {#state--data}

### `useArray<T>` {#usearrayt}

Reaktywne operacje na tablicach bez ręcznego wywoływania setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Bieżąca tablica jest dostępna pod `value` (a nie `items`). Zwraca:

| Składowa | Działanie |
| ------ | ------ |
| `value` | Bieżąca tablica |
| `setValue(items)` | Zastępuje całą tablicę |
| `push(item)` | Dopisuje element na końcu |
| `pushMany(items)` | Dopisuje wiele elementów na końcu |
| `remove(itemOrPredicate)` | Usuwa pierwszą pasującą wartość lub element spełniający predykat |
| `removeAt(index)` | Usuwa element pod wskazanym indeksem |
| `removeWhere(pred)` | Usuwa wszystkie elementy spełniające predykat |
| `updateAt(index, item)` | Zastępuje element pod wskazanym indeksem |
| `updateAtPartial(index, partial)` | Scala częściowy obiekt pod wskazanym indeksem |
| `updateWhere(pred, update)` | Aktualizuje wszystkie elementy spełniające predykat |
| `insertAt(index, item)` | Wstawia element pod wskazanym indeksem |
| `move(from, to)` | Zmienia kolejność, przenosząc element |
| `swap(a, b)` | Zamienia miejscami dwa indeksy |
| `clear()` | Resetuje do `[]` |
| `reset()` | Resetuje do wartości początkowej |
| `reverse()` / `sort(cmp?)` | Zmienia kolejność w miejscu |

Oraz niemutujące funkcje pomocnicze (`filter`, `find`, `findIndex`,
`includes`) i wyliczane odczyty (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Stan asynchroniczny bezpieczny względem cyklu życia — obsługuje
odmontowanie komponentu w trakcie pobierania danych.

```tsx
const { data, loading, error, execute, reset } = useAsync(
  async (id: string) => fetchUser(id),
  { immediate: false },
);

useEffect(() => { execute(userId); }, [userId]);

if (loading)        return <Spinner />;
if (error)          return <ErrorCard error={error} />;
return <UserCard user={data!} />;
```

Zwraca `{ data, loading, error, execute, reset, setData, setError }`.
Opcje: `{ initialData, immediate, onSuccess, onError }`. Odmontowanie
przed rozwiązaniem obietnicy → stan nie zostanie zaktualizowany (brak
ostrzeżeń o wyciekach pamięci). Dla wariantu typu fire-and-forget bez
śledzenia danych zobacz `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, który pomija pierwsze renderowanie — przydatny, gdy chcesz
„reagować na zmianę propsu, ale nie na początkowe montowanie”:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktywne odzwierciedlenia magazynu danych. Oba hooki zwracają obiekt
(a nie krotkę `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` zwraca `{ state, setState, remove, hasValue }` i
zachowuje dane po przeładowaniu strony w ramach sesji karty.
`useCookies(key, initialState, options)` zwraca
`{ state, setState, setField, resetState }` — obsługuje pojedynczy klucz
ciasteczka, a nie listę. Dobrze uzupełnia się z `useLocalStorage`
(reeksportowanym z `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Synchronizuje **konfigurację motywu** (preset / mode / primary / direction /
density / contrast) z parametrami zapytania URL — na potrzeby
udostępnianych linków do wersji demo i podglądu. Nie pełni roli
uniwersalnego hooka opartego na schemacie dla stanu parametrów zapytania.

```tsx
const {
  configFromUrl,   // parsed UrlConfigValues from the current URL
  updateUrl,       // (partial) => void — writes via history.replaceState
  clearUrl,        // () => void — strips all recognised params
  generateUrl,     // (partial, baseUrl?) => string — build a share link
  hasUrlConfig,    // boolean
} = useConfigFromQuery({
  onConfigChange: (cfg) => {
    if (cfg.preset) setPreset(cfg.preset);
    if (cfg.mode)   setMode(cfg.mode);
  },
});

const shareUrl = generateUrl({ preset: 'luxury', mode: 'dark' });
```

Przyciski Wstecz i Dalej w przeglądarce aktualizują `configFromUrl`. Aby
odzwierciedlać zmiany wprowadzone w panelu ustawień, przekaż
`{ syncToUrl: true, values: currentSettings }`. Podczas montowania
pierwszeństwo ma przychodzący udostępniony link. Zmiany zachowują
pozostałe parametry zapytania, fragment URL oraz stan historii routera.

Rozpoznawane parametry: `preset`, `mode`, `primary` (hex), `dir`,
`density`, `contrast` (nazwy można zmienić opcją `paramNames`). W
przypadku dowolnego typowanego stanu parametrów zapytania samodzielnie
parsuj `URLSearchParams` lub użyj loadera routera.

## Timery i cykl życia {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` odlicza czas do określonego
znacznika czasu, tykając co sekundę i zwracając dwucyfrowe ciągi
znaków. `useCountdownSeconds(n)` to odliczanie uruchamiane ręcznie
(idealne dla liczników ponownego wysłania kodu OTP) — pozostaje przy
wartości `n`, dopóki nie wywołasz `start()`.

### `useThrottle<T>` {#usethrottlet}

Ogranicza szybko zmieniającą się wartość (throttle) do co najwyżej
jednej aktualizacji na `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Różni się od mechanizmu debounce — throttle emituje wartość na początku
okna (leading edge), a następnie co najwyżej raz na okno czasowe.

### `useOnlineStatus` {#useonlinestatus}

Reaktywny `navigator.onLine`. Zwraca obiekt, a nie samą wartość logiczną:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Nasłuchuje zdarzeń `online` i `offline` (bezpieczny w środowisku SSR
dzięki `useSyncExternalStore`).

## Układ i wymiary {#layout--sizing}

### `useClientRect` {#useclientrect}

Prostokąt ograniczający (bounding rect) i wymiary przewijania. Hook sam
dostarcza ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Wartości domyślnie wynoszą `0` (nigdy null) i aktualizują się przy
zmianie rozmiaru lub przewijaniu.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Wewnętrznie stosuje debounce (domyślnie 100 ms), aby uniknąć nadmiernych
ponownych renderowań, i udostępnia flagi logiczne breakpointów zgodne z
MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` zwraca pozycję przewijania `x` / `y` (a nie
`scrollX` / `scrollY`) oraz kierunek i flagi krawędzi.
`useScrollOffsetTop(defaultValue)` zwraca `{ offsetTop, elementRef }` —
podepnij `elementRef`, aby śledzić przesunięcie elementu zamiast stałej
wartości w pikselach.

### `useBackToTop` {#usebacktotop}

Zwraca stan widoczności oraz funkcję obsługującą przewijanie na górę.
Próg jest argumentem pozycyjnym — ciągiem `'NN%'` (postęp przewijania)
lub liczbą pikseli (odległość od dołu); domyślnie `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Widoczność i fokus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook zwraca funkcję zwrotną `ref` do podpięcia (nie przyjmuje argumentu
ref):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Zwraca `{ ref, entry, isIntersecting, disconnect }`. Stanowi podstawę
wzorców leniwego ładowania (lazy loading).

### `useInfiniteScroll` {#useinfinitescroll}

Przyjmuje funkcję pobierającą stronę (a nie konfigurację
`hasMore`/`onLoadMore`) i samodzielnie utrzymuje stan stronicowania:

```tsx
const { items, isFetchingMore, hasNextPage, fetchNextPage, sentinelRef } =
  useInfiniteScroll<Row>(
    async ({ cursor, pageSize }) => {
      const res = await api.list({ cursor, limit: pageSize });
      return { items: res.rows, pageInfo: { hasNextPage: res.hasMore, endCursor: res.next } };
    },
    { pageSize: 20 },
  );

<>
  {items.map(i => <Row key={i.id} {...i} />)}
  <div ref={sentinelRef}>{isFetchingMore && <Spinner />}</div>
</>
```

Funkcja pobierająca zwraca `{ items, pageInfo: { hasNextPage, endCursor } }`;
hook spłaszcza strony do `items` i automatycznie doładowuje kolejne dane,
gdy `sentinelRef` znajdzie się w obszarze przecięcia. Stosuj ostrożnie —
dla większości aplikacji klasyczna paginacja jest przyjaźniejsza niż
nieskończone przewijanie.

### `useFocusTrap` {#usefocustrap}

Hook zwraca `{ ref, focusFirst, focusLast }` — zdestrukturyzuj `ref`.
Opcja aktywacji to `enabled` (a nie `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Zatrzymuje nawigację klawiszem Tab wewnątrz kontenera (opcje: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Komponenty modal /
drawer / dialog używają tego hooka wewnętrznie.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Skrót ma postać obiektu opisującego `{ key, ctrl?, shift?, alt?, meta? }`
(jeden na wywołanie), a nie ciągu `'cmd+k'` ani tablicy:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` pasuje zarówno do klawisza Ctrl, jak i Cmd. Ustaw
`ignoreInputs: true`, aby wyciszyć skrót, gdy fokus znajduje się w polu
input / textarea / contenteditable (domyślnie wyłączone); `enabled`
całkowicie włącza lub wyłącza nasłuchiwanie.

## Interakcja {#interaction}

### `useDoubleClick` {#usedoubleclick}

Rozróżnia pojedyncze i podwójne kliknięcie (wbudowane opóźnienie sprawia,
że pojedyncze kliknięcie wywołuje się dopiero po upływie okna podwójnego
kliknięcia). Dostępne opcje to `click`, `doubleClick` i `timeout`; hook
zwraca pojedynczą funkcję obsługującą kliknięcie:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Uruchamia zapytanie na żądanie zamiast przy montowaniu komponentu. Przekaż
funkcję zapytania; wywołaj `query(variables)`, aby ją wykonać:

```tsx
const { query, data, isLoading, isSuccess } = useLazyQuery(
  (q: string) => searchApi(q),
  { cacheTime: 60_000 },
);

<>
  <SearchInput value={q} onChange={setQ} debounce={300} />
  <Button onClick={() => query(q)}>Search</Button>
  {isSuccess && <Results items={data!.items} />}
</>
```

Zwraca `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` z opcjonalnymi
ustawieniami `cacheTime` / `staleTime` / `retry`.

### `useMutation` (z Prism) {#usemutation-prisms}

```tsx
// useMutation(mutationFn, options) — mutationFn is the first positional arg.
const save = useMutation(
  (data) => api.save(data),
  {
    onMutate:  (data) => { setLocal(data); toast.info('Saving…'); },      // optimistic update
    onSuccess: () => toast.success('Saved'),
    onError:   (e) => { setLocal(previous); toast.error(`Save failed: ${e.message}`); }, // rollback
  },
);

<Button onClick={() => save.mutate(values)} disabled={save.isLoading}>
  Save
</Button>
```

Hook `useMutation` z Prism zwraca `{ mutate, isLoading, isSuccess,
isError, isIdle, data, error, reset }` — optymistyczne aktualizacje
wykonuj w `onMutate`, a wycofywanie zmian w `onError` (nie ma osobnych
opcji `optimistic`/`rollback`).

W przypadku mutacji RPC wybieraj `useMutation` z
`@omnitron-dev/netron-react` — integruje się on z pamięcią podręczną.
Wersja z Prism służy do operacji innych niż RPC.

### `usePopoverHover` {#usepopoverhover}

Stan otwarcia popovera obsługiwany przez najechanie kursorem. Zwraca
referencję wyzwalacza, funkcje otwierania/zamykania oraz element
kotwicy (bez pakietów `triggerProps` / `popoverProps`):

```tsx
const { open, anchorEl, onOpen, onClose, elementRef } =
  usePopoverHover<HTMLDivElement>();

<Box ref={elementRef} onMouseEnter={onOpen} onMouseLeave={onClose}>
  <Avatar />
</Box>
<Popover open={open} anchorEl={anchorEl} onClose={onClose}>
  <UserCard />
</Popover>
```

### `usePasswordVisibility` {#usepasswordvisibility}

Zwraca `{ visible, toggle, show, hide, type }` (stan i funkcje
pomocnicze, a nie gotowy przycisk). Podłącz `type` i `toggle` do
własnego elementu ozdobnego (adornment):

```tsx
const { type, visible, toggle } = usePasswordVisibility();

<TextField
  type={type}
  slotProps={{
    input: {
      endAdornment: (
        <IconButton onClick={toggle} aria-label="Toggle password visibility">
          {visible ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      ),
    },
  }}
/>
```

## SSR i izomorfizm {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` po stronie klienta; `useEffect` po stronie serwera —
zapobiega ostrzeżeniom SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Stosuj zawsze wtedy, gdy efekt wymaga synchronicznego wykonania po
renderowaniu i korzystasz z SSR.

## Hooki używane wewnętrznie przez komponenty {#hooks-used-internally-by-components}

Poniższe hooki są eksportowane, ale zazwyczaj używa się ich za
pośrednictwem odpowiadającego komponentu:

| Hook | Komponent / obszar |
| ---- | --------- |
| `useMenu` | `<Menu>` (z `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — wyłącznie otwarcie i indeks; komponent sam odpowiada za powiększenie |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (z `/core`) |
| `useSettingsStore` | ustawienia / tryb motywu / gęstość (z `/state`) |
| `useLayoutContext` | układy (z `/layouts`) |

`useCarousel` celowo nie znajduje się w tej tabeli. Eksportuje stan
karuzeli — indeks, granice, autoodtwarzanie — na potrzeby suwaka
renderowanego samodzielnie i **nie** steruje komponentem `<Carousel>`:
komponent ten utrzymuje własną kopię tego samego stanu i nie przyjmuje
kontrolowanych propsów, więc żadna operacja na tym hooku nie może go
przesunąć. Używaj albo jednego, albo drugiego.

Trybem ciemnym steruje się poprzez `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — nie ma hooka `useColorMode`. `<ConfirmDialog>` i
`<CommandPalette>` występują wyłącznie jako komponenty (bez
towarzyszącego hooka `use*`).

## Wzorce kompozycji {#composition-patterns}

Hooki można swobodnie komponować:

```tsx
function ProductGrid({ filters }: { filters: ProductFilters }) {
  const { items, isFetchingMore, fetchNextPage, sentinelRef } =
    useInfiniteScroll<Product>(
      async ({ cursor, pageSize }) => {
        const res = await api.list({ ...filters, cursor, limit: pageSize });
        return { items: res.items, pageInfo: { hasNextPage: res.hasMore, endCursor: res.nextCursor } };
      },
      { pageSize: 24 },
    );

  return (
    <Stack>
      <Grid>
        {items.map(p => <ProductCard key={p.id} {...p} />)}
      </Grid>
      <div ref={sentinelRef}>
        {isFetchingMore && <Spinner />}
      </div>
    </Stack>
  );
}
```

## Również eksportowane {#also-exported}

Dwadzieścia jeden kolejnych hooków jest eksportowanych z `@omnitron-dev/prism/hooks` i nie miało
tu wcześniej wpisu. Zostały wymienione wraz z rzeczywistymi sygnaturami zamiast opisywania ich
wymyślonymi przykładami — celem tej sekcji jest poinformowanie o ich istnieniu i ułatwienie ich
znalezienia, czego dotąd brakowało.

### Stan {#state}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Wartość logiczna z `setTrue` / `setFalse` / `toggle`, do obsługi stanu otwarcia i zamknięcia wymaganego w każdym oknie dialogowym |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` z częściowymi aktualizacjami, tak jak w komponencie klasowym |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Stan wielokrotnego wyboru — zaznaczanie, odznaczanie, przełączanie, zaznaczanie wszystkiego |
| `usePrevious` | `<T>(value: T): T \| undefined` | Wartość z poprzedniego renderowania |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Kopiowanie z flagą `copied`, która resetuje się automatycznie |

### Timery i cykl życia {#timers-and-lifecycle}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | Odliczanie od podanego czasu trwania; zobacz też `useCountdownDate` / `useCountdownSeconds` powyżej |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, który przetrwa zmianę funkcji zwrotnej i jest czyszczony przy odmontowaniu komponentu |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Opóźnia (debounce) wywołanie, podczas gdy `useDebounce` opóźnia zmianę wartości |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Odpowiednik `useThrottle` dla funkcji zwrotnej |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, który przetrwa zmianę funkcji zwrotnej; **`null` wstrzymuje go** bez konieczności warunkowego wywoływania hooka |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Dodaje nasłuchiwanie zdarzenia i usuwa je przy odmontowaniu, typowane według nazwy zdarzenia |
| `useIsClient` | `(): UseIsClientReturn` | Wartość false podczas SSR i pierwszego renderowania, później true — strażnik hydracji |
| `useMounted` | `(): UseMountedReturn` | Czy komponent jest nadal zamontowany — do zabezpieczania zakończeń operacji asynchronicznych |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, który pomija pierwsze renderowanie |

### Układ i wymiary {#layout-and-sizing}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Bieżący punkt przerwania (breakpoint) jako pojedyncza wartość |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Stan wszystkich punktów przerwania naraz — sięgnij po niego, gdy komponent rozgałęzia się względem kilku z nich |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | To samo w postaci zestawu wartości logicznych do rozgałęzień warunkowych |
| `useMediaQuery` | `(query: string): boolean` | Pojedyncze zapytanie o media (media query) |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Zapytanie o media z rozbitym stanem dopasowania |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Blokuje przewijanie elementu body — dokładnie to, czego potrzebuje okno modalne |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` oraz informacja, czy przycisk powinien być widoczny |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Wymiary kilku obrazów naraz |

### Wskaźnik i klawiatura {#pointer-and-keyboard}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Uruchamia się po kliknięciu poza zwróconym refem |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Kotwica i stan otwarcia dla dymka (popovera), bez komponentu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Klawisz Enter, oparty na `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Klawisz Escape, oparty na `useKeyboardShortcut` |

Hooki wymienione na innych stronach — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — są eksportowane z `/components`, `/core`, `/layouts` i
`/state`, a nie z `/hooks`, dlatego nie ma ich na tej liście.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — komponenty używane razem
  z tymi hookami
- [Formularze](./forms.md) — hooki wykorzystywane we wzorcach formularzy
- [Hooki netron-react](../netron/react.md) — hooki specyficzne dla RPC
  (używaj ich, a nie powyższych, do pobierania danych z backendu Titan)
