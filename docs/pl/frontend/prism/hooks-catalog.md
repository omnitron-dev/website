---
sidebar_position: 6
id: "pl/frontend/prism/hooks-catalog"
slug: "/pl/docs/frontend/prism/hooks-catalog"
title: "Katalog hooków"
description: "55 hooków Reacta eksportowanych z @omnitron-dev/prism/hooks."
locale: "pl"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Katalog hooków {#hooks-catalog}

Pakiet `@omnitron-dev/prism/hooks` dostarcza hooki wykorzystywane wewnętrznie przez komponenty i udostępniane na potrzeby Twojego kodu. Wszystkie są bezpieczne dla SSR dzięki użyciu `useIsomorphicLayoutEffect` tam, gdzie jest to potrzebne.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Stan i dane {#state--data}

### `useArray<T>` {#usearrayt}

Reaktywne operacje na tablicy bez ręcznego setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Bieżąca tablica jest dostępna jako `value` (nie `items`). Zwraca:

| Element | Działanie |
| ------ | ------ |
| `value` | Bieżąca tablica |
| `setValue(items)` | Zastępuje całą tablicę |
| `push(item)` | Dodaje element na końcu |
| `pushMany(items)` | Dodaje wiele elementów na końcu |
| `remove(itemOrPredicate)` | Usuwa pierwszy pasujący element lub element spełniający predykat |
| `removeAt(index)` | Usuwa element pod wskazanym indeksem |
| `removeWhere(pred)` | Usuwa wszystkie elementy spełniające predykat |
| `updateAt(index, item)` | Zastępuje element pod wskazanym indeksem |
| `updateAtPartial(index, partial)` | Scala częściowy obiekt pod wskazanym indeksem |
| `updateWhere(pred, update)` | Aktualizuje wszystkie elementy spełniające predykat |
| `insertAt(index, item)` | Wstawia element pod wskazanym indeksem |
| `move(from, to)` | Zmienia kolejność |
| `swap(a, b)` | Zamienia miejscami dwa indeksy |
| `clear()` | Resetuje do `[]` |
| `reset()` | Przywraca wartość początkową |
| `reverse()` / `sort(cmp?)` | Zmienia kolejność w miejscu |

Ponadto dostępne są niemutujące funkcje pomocnicze (`filter`, `find`, `findIndex`, `includes`) oraz odczyty wyliczane (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Stan asynchroniczny bezpieczny względem cyklu życia — obsługuje odmontowanie w trakcie pobierania.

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

Zwraca `{ data, loading, error, execute, reset, setData, setError }`. Opcje: `{ initialData, immediate, onSuccess, onError }`. Odmontowanie przed rozwiązaniem obietnicy → stan nigdy nie jest aktualizowany (brak ostrzeżeń o wyciekach). Wariant typu fire-and-forget bez śledzenia danych zapewnia `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` pomijający pierwsze renderowanie — przydatny, gdy chcesz zareagować na zmianę propsa, ale nie na początkowe zamontowanie:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktywne odpowiedniki pamięci przeglądarki. Oba zwracają obiekt (a nie krotkę `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` zwraca `{ state, setState, remove, hasValue }` i zachowuje dane między przeładowaniami w ramach sesji karty. `useCookies(key, initialState, options)` zwraca `{ state, setState, setField, resetState }` — zarządza pojedynczym kluczem ciasteczka, a nie listą. Łączy się w parę z `useLocalStorage` (ponownie eksportowanym z `@omnitron-dev/prism/hooks`), który zwraca krotkę `[value, setValue, removeValue]` zamiast obiektu.

### `useConfigFromQuery` {#useconfigfromquery}

Synchronizuje **konfigurację motywu** (preset / tryb / kolor główny / kierunek / gęstość / kontrast) z parametrami zapytania URL — na potrzeby udostępnianych linków demonstracyjnych i podglądów. Nie jest to uniwersalny hook do obsługi parametrów URL opartych na schemacie.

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

Przyciski Wstecz i Dalej w przeglądarce aktualizują `configFromUrl`. Aby odzwierciedlać zmiany wprowadzane w panelu ustawień, przekaż `{ syncToUrl: true, values: currentSettings }`. Przychodzący link udostępniony ma pierwszeństwo przy zamontowaniu komponentu. Zmiany zachowują pozostałe parametry zapytania, fragment URL oraz stan historii routera.

Rozpoznawane parametry: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (nazwy można zmienić opcją `paramNames`). Aby obsługiwać dowolny typowany stan w parametrach zapytania, parsuj `URLSearchParams` samodzielnie lub użyj loadera routera.

## Timery i cykl życia {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` przyjmuje instancję `Date` (domyślnie `placeholder: '- -'`), odliczając co sekundę i zwracając dwucyfrowe ciągi znaków. `useCountdownSeconds(n)` to odliczanie uruchamiane ręcznie (idealne do timerów ponownego wysłania kodu OTP) — utrzymuje wartość `n` aż do wywołania `start()`.

### `useThrottle<T>` {#usethrottlet}

Ogranicza częstotliwość zmian szybko aktualizowanej wartości do najwyżej jednej aktualizacji na `ms` (opcjonalny trzeci argument `{ leading?: boolean; trailing?: boolean }`, oba domyślnie `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Różni się od debounce tym, że throttle emituje zbocze narastające, a następnie najwyżej jedną wartość na okno czasowe.

### `useOnlineStatus` {#useonlinestatus}

Reaktywny `navigator.onLine`. Zwraca obiekt, a nie samą wartość logiczną:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Nasłuchuje zdarzeń `online` + `offline` (bezpieczne dla SSR dzięki `useSyncExternalStore`).

## Układ i wymiary {#layout--sizing}

### `useClientRect` {#useclientrect}

Prostokąt ograniczający + wymiary przewijania. Hook sam dostarcza referencję:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Wartości przyjmują domyślnie `0` (nigdy null) i aktualizują się przy zmianie rozmiaru / przewijaniu. Akceptuje też opcjonalne argumenty `(inputRef?, eventType?)` i zwraca `scrollWidth`, `scrollHeight` oraz `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Oparty na `useSyncExternalStore` w celu zapewnienia spójnych migawek podczas SSR/hydracji (`initialWidth` domyślnie `1200`, `initialHeight` domyślnie `800`), wewnętrznie opóźniany przez debounce (domyślnie `100` ms), aby uniknąć zbędnych ponownych renderowań; przyjmuje opcjonalny obiekt `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` i udostępnia flagi breakpointów zgodne z MUI (`isTablet: 600–899px`, `isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` zwraca pozycję przewijania `x` / `y` (nie `scrollX` / `scrollY`) oraz kierunek + flagi krawędzi. `useScrollOffsetTop(defaultValue)` zwraca `{ offsetTop, elementRef }` — przypnij `elementRef`, aby śledzić przesunięcie konkretnego elementu zamiast stałej wartości w pikselach.

### `useBackToTop` {#usebacktotop}

Zwraca stan widoczności + funkcję obsługującą przewinięcie na górę (`{ isVisible, onBackToTop, setIsVisible }`). Próg jest argumentem pozycyjnym — ciągiem `'NN%'` (postęp przewijania) albo liczbą w pikselach (odległość od dołu); domyślnie `'90%'`, z opcjonalnym drugim argumentem `debounce` (domyślnie `false`):

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error, retry } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
// optional 2nd arg: { crossOrigin?, timeout?, immediate? }
```

## Widoczność i fokus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook zwraca funkcję zwrotną `ref` do podpięcia (nie przyjmuje referencji jako argumentu):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Zwraca `{ ref, entry, isIntersecting, disconnect }`. Podstawa wzorców leniwego ładowania.

### `useInfiniteScroll` {#useinfinitescroll}

Przyjmuje funkcję pobierającą stronę (nie konfigurację `hasMore`/`onLoadMore`) i samodzielnie zarządza stanem stronicowania:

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

Funkcja pobierająca zwraca `{ items, pageInfo: { hasNextPage, endCursor } }`; hook spłaszcza strony do `items` (zwracając także `pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem` oraz `updateItem`) i automatycznie ładuje kolejne dane, gdy `sentinelRef` znajdzie się w obszarze widoczności. Używaj z umiarem — w większości aplikacji klasyczne stronicowanie jest przyjaźniejsze niż nieskończone przewijanie.

### `useFocusTrap` {#usefocustrap}

Hook zwraca `{ ref, focusFirst, focusLast }` — zdestrukturyzuj `ref`. Opcja aktywacji to `enabled` (nie `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Zamyka nawigację klawiszem Tab wewnątrz kontenera (opcje: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Komponenty modal / drawer / dialog korzystają z niego wewnętrznie.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Skrót przekazywany jest jako obiekt deskryptora `{ key, ctrl?, shift?, alt?, meta? }` (jeden na wywołanie), a nie ciąg `'cmd+k'` czy tablica:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` dopasowuje Ctrl lub Cmd. Ustaw `ignoreInputs: true`, aby tłumić skrót, gdy fokus znajduje się w polu input / textarea / contenteditable (domyślnie wyłączone); `enabled` włącza lub wyłącza nasłuchiwanie całkowicie.

## Interakcja {#interaction}

### `useDoubleClick` {#usedoubleclick}

Rozróżnia pojedyncze kliknięcie od podwójnego (wbudowane opóźnienie sprawia, że pojedyncze kliknięcie wywołuje się dopiero po oknie czasowym podwójnego kliknięcia). Opcje to `click`, `doubleClick`, `timeout`; hook zwraca pojedynczą funkcję obsługi kliknięcia:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Uruchamia zapytanie na żądanie zamiast przy zamontowaniu. Przekaż funkcję zapytania; wywołaj `query(variables)`, aby je wykonać:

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

Zwraca `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` z opcjonalnymi ustawieniami `cacheTime` / `staleTime` / `retry`.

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

`useMutation` z Prism zwraca `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` i przyjmuje `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry` oraz `retryDelay` — optymistyczne aktualizacje wykonuj w `onMutate`, a wycofywanie zmian w `onError` (nie ma osobnych opcji `optimistic`/`rollback`).

W przypadku mutacji RPC preferuj `useMutation` z `@omnitron-dev/netron-react` — integruje się on z pamięcią podręczną. Wersja z Prism służy do operacji innych niż RPC.

### `usePopoverHover` {#usepopoverhover}

Stan otwarcia dymka zarządzany najechaniem kursora. Zwraca referencję elementu wyzwalającego + funkcje otwierania/zamykania + element kotwicy (bez pakietów `triggerProps` / `popoverProps`):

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

Zwraca `{ visible, toggle, show, hide, type }` (stan + funkcje pomocnicze, nie gotowy przycisk). Podepnij `type` i `toggle` do własnego elementu dodatkowego pola:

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

`useLayoutEffect` po stronie klienta; `useEffect` po stronie serwera — zapobiega ostrzeżeniom SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Używaj zawsze wtedy, gdy efekt wymaga synchronicznego wykonania po renderowaniu i korzystasz z SSR.

## Hooki używane wewnętrznie przez komponenty {#hooks-used-internally-by-components}

Są one eksportowane, ale zazwyczaj używa się ich za pośrednictwem odpowiadającego komponentu:

| Hook | Komponent / obszar |
| ---- | --------- |
| `useMenu` | `<Menu>` (z `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — tylko otwarcie i indeks; powiększeniem zarządza sam komponent |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (z `/core`) |
| `useSettingsStore` | ustawienia / tryb motywu / gęstość (z `/state`) |
| `useLayoutContext` | układy (z `/layouts`) |

`useCarousel` celowo nie znajduje się w tej tabeli. Eksportuje on stan karuzeli — indeks, granice, autoodtwarzanie — dla slidera renderowanego samodzielnie i **nie** steruje komponentem `<Carousel>`: ten komponent przechowuje własną kopię tego samego stanu i nie przyjmuje kontrolowanych propsów, więc żadne działanie na hooku go nie przesunie. Używaj jednego albo drugiego.

Trybem ciemnym steruje się poprzez `useSettingsStore` (`mode`, `setMode`, `toggleMode`) — nie ma hooka `useColorMode`. `<ConfirmDialog>` i `<CommandPalette>` występują wyłącznie jako komponenty (bez towarzyszącego hooka `use*`).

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

## Eksportowane również {#also-exported}

Pozostałe hooki eksportowane z `@omnitron-dev/prism/hooks` wymieniono poniżej wraz
z ich sygnaturami, aby każdy eksportowany hook można było znaleźć bezpośrednio.

### Stan {#state}

| Hook | Sygnatura | Działanie |
| ---- | --------- | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Zwraca `{ value, onTrue, onFalse, onToggle, setValue }` dla stanu otwarcia/zamknięcia |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` z częściowymi aktualizacjami, jak w komponencie klasowym |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Stan wielokrotnego wyboru — zaznaczanie, odznaczanie, przełączanie, zaznaczanie wszystkiego |
| `usePrevious` | `<T>(value: T): T \| undefined` | Wartość z poprzedniego renderowania |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Zwraca `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` resetuje się do `'idle'` po upływie `resetTimeout` |

### Timery i cykl życia {#timers-and-lifecycle}

| Hook | Sygnatura | Działanie |
| ---- | --------- | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Odliczanie od zadanego czasu trwania; zob. też `useCountdownDate` / `useCountdownSeconds` powyżej |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, który przetrwa zmianę callbacka, czyści się przy odmontowaniu i zwraca `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Wykonuje debounce wartości reaktywnej i emituje ją dopiero po `delay` ms spokoju |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Zwraca `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Zwraca funkcję callback z throttlingiem (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, który przetrwa zmianę callbacka; **`null` wstrzymuje jego działanie** zamiast wymagać warunkowego hooka |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Dodaje nasłuchiwacz i usuwa go przy odmontowaniu, z typowaniem po nazwie zdarzenia |
| `useIsClient` | `(): UseIsClientReturn` | `false` podczas SSR i pierwszego renderowania, `true` później — strażnik hydracji |
| `useMounted` | `(): { isMounted: () => boolean }` | Zwraca funkcję zwrotną `{ isMounted }` do zabezpieczania operacji asynchronicznych (nie samą wartość logiczną) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` pomijający pierwsze renderowanie |

### Układ i wymiary {#layout-and-sizing}

| Hook | Sygnatura | Działanie |
| ---- | --------- | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Bieżący breakpoint jako pojedyncza wartość |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Stan wszystkich breakpointów naraz — sięgnij po niego, gdy komponent rozgałęzia się na podstawie kilku |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | To samo, jako zestaw wartości logicznych do rozgałęzień |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook zapytań o media z MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Oparty na `useSyncExternalStore` (`false` podczas SSR), zwraca czysty `boolean` przez `window.matchMedia(query)` bez wymagania kontekstu motywu MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Blokuje przewijanie body — to, czego potrzebuje modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` oraz informacja, czy przycisk powinien być widoczny |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Wymiary wielu obrazów naraz |

### Wskaźnik i klawiatura {#pointer-and-keyboard}

| Hook | Sygnatura | Działanie |
| ---- | --------- | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Wywołuje się, gdy kliknięcie nastąpi poza zwróconym (lub przekazanym w `providedRef`) elementem |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Kotwica i stan otwarcia dla popovera, bez komponentu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Klawisz Enter, oparty na `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Klawisz Escape, oparty na `useKeyboardShortcut` |

Hooki wymienione na innych stronach — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — są eksportowane z `/components`,
`/core`, `/layouts` i `/state` zamiast z `/hooks`, dlatego nie ma ich
na tej liście.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — komponenty współpracujące
  z tymi hookami
- [Formularze](./forms.md) — hooki stosowane we wzorcach formularzy
- [Hooki netron-react](../netron/react.md) — hooki specyficzne dla RPC
  (używaj ich, a nie tych powyżej, do pobierania danych z backendu Titan)
