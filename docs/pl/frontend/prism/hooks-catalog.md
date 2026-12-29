---
sidebar_position: 6
id: "pl/frontend/prism/hooks-catalog"
slug: "/pl/docs/frontend/prism/hooks-catalog"
title: "Katalog hooków"
description: "55 hooków Reacta eksportowanych z @omnitron-dev/prism/hooks."
locale: "pl"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Katalog hooków {#hooks-catalog}

`@omnitron-dev/prism/hooks` dostarcza hooki używane wewnętrznie przez komponenty oraz udostępnione dla Twojego kodu. Wszystkie są bezpieczne dla SSR dzięki użyciu `useIsomorphicLayoutEffect` tam, gdzie to potrzebne.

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

Bieżąca tablica to `value` (nie `items`). Zwraca:

| Składowa | Działanie |
| ------ | ------ |
| `value` | Bieżąca tablica |
| `setValue(items)` | Zastępuje całą tablicę |
| `push(item)` | Dodaje element na koniec |
| `pushMany(items)` | Dodaje wiele elementów na koniec |
| `remove(itemOrPredicate)` | Usuwa pierwszą pasującą wartość lub element spełniający predykat |
| `removeAt(index)` | Usuwa element pod wskazanym indeksem |
| `removeWhere(pred)` | Usuwa wszystkie elementy spełniające predykat |
| `updateAt(index, item)` | Zastępuje element pod wskazanym indeksem |
| `updateAtPartial(index, partial)` | Scala częściową aktualizację pod wskazanym indeksem |
| `updateWhere(pred, update)` | Aktualizuje wszystkie elementy spełniające predykat |
| `insertAt(index, item)` | Wstawia element pod wskazanym indeksem |
| `move(from, to)` | Zmienia kolejność |
| `swap(a, b)` | Zamienia miejscami dwa indeksy |
| `clear()` | Resetuje do `[]` |
| `reset()` | Przywraca wartość początkową |
| `reverse()` / `sort(cmp?)` | Zmienia kolejność w miejscu |

Dodatkowo niemutujące funkcje pomocnicze (`filter`, `find`, `findIndex`, `includes`) oraz wyliczane właściwości do odczytu (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Stan asynchroniczny bezpieczny względem cyklu życia — obsługuje odmontowanie komponentu w trakcie pobierania.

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

Zwraca `{ data, loading, error, execute, reset, setData, setError }`. Opcje: `{ initialData, immediate, onSuccess, onError }`. Odmontowanie przed rozwiązaniem obietnicy → stan nigdy się nie aktualizuje (brak ostrzeżeń o wyciekach). Wariant typu fire-and-forget bez śledzenia danych zapewnia `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` pomijający pierwsze renderowanie — przydatny, gdy trzeba „zareagować na zmianę właściwości, ale nie na początkowe zamontowanie”:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktywne odzwierciedlenia pamięci przeglądarki. Oba zwracają obiekt (a nie krotkę `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` zwraca `{ state, setState, remove, hasValue }` i zachowuje dane między przeładowaniami w obrębie sesji karty. `useCookies(key, initialState, options)` zwraca `{ state, setState, setField, resetState }` — zarządza pojedynczym kluczem ciasteczka, a nie listą. Uzupełnia się z `useLocalStorage` (reeksportowanym z `@omnitron-dev/prism/hooks`), który zwraca krotkę `[value, setValue, removeValue]` zamiast obiektu.

### `useConfigFromQuery` {#useconfigfromquery}

Synchronizuje **konfigurację motywu** (preset / tryb / kolor główny / kierunek / gęstość / kontrast) z parametrami zapytania URL — z myślą o udostępnianych linkach demo lub podglądu. Nie jest to ogólny hook do stanu zapytań oparty na schemacie.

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

Przyciski Wstecz i Dalej w przeglądarce aktualizują `configFromUrl`. Aby odzwierciedlać zmiany wprowadzone w panelu ustawień, przekaż `{ syncToUrl: true, values: currentSettings }`. Przychodzący link udostępniony ma pierwszeństwo przy montowaniu. Zmiany zachowują pozostałe parametry zapytania, fragment URL oraz stan historii routera.

Rozpoznawane parametry: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (nazwy można zmienić opcją `paramNames`). Dla dowolnego typowanego stanu zapytania sparsuj `URLSearchParams` samodzielnie lub użyj loadera routera.

## Timery i cykl życia {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` przyjmuje instancję `Date` (domyślnie `placeholder: '- -'`), tyka co sekundę i zwraca dwucyfrowe ciągi znaków. `useCountdownSeconds(n)` to odliczanie uruchamiane ręcznie (idealne do liczników ponownego wysłania kodu OTP) — pozostaje na wartości `n` aż do wywołania `start()`.

### `useThrottle<T>` {#usethrottlet}

Ogranicza szybko zmieniającą się wartość do maksymalnie jednej aktualizacji na `ms` (opcjonalny 3. argument `{ leading?: boolean; trailing?: boolean }`, oba domyślnie `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Różni się od debounce — throttle emituje wartość na początku okna, a następnie co najwyżej raz w każdym oknie.

### `useOnlineStatus` {#useonlinestatus}

Reaktywny `navigator.onLine`. Zwraca obiekt, a nie samą wartość logiczną:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Nasłuchuje zdarzeń `online` oraz `offline` (bezpieczny dla SSR dzięki `useSyncExternalStore`).

## Układ i wymiary {#layout--sizing}

### `useClientRect` {#useclientrect}

Prostokąt ograniczający (bounding rect) oraz wymiary przewijania. Hook sam dostarcza referencję ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Wartości domyślnie wynoszą `0` (nigdy `null`) i aktualizują się przy zmianie rozmiaru lub przewijaniu. Przyjmuje również opcjonalne argumenty `(inputRef?, eventType?)` i zwraca `scrollWidth`, `scrollHeight` oraz `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Wewnętrznie stosuje debounce (domyślnie `100` ms), aby uniknąć nadmiernych ponownych renderowań; przyjmuje opcjonalny obiekt `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` i udostępnia flagi logiczne dla breakpointów zgodnych z MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` zwraca pozycję przewijania `x` / `y` (nie `scrollX` / `scrollY`) oraz kierunek i flagi krawędzi. `useScrollOffsetTop(defaultValue)` zwraca `{ offsetTop, elementRef }` — podepnij `elementRef`, aby śledzić przesunięcie elementu zamiast stałej wartości w pikselach.

### `useBackToTop` {#usebacktotop}

Zwraca stan widoczności oraz funkcję obsługi przewijania na górę (`{ isVisible, onBackToTop, setIsVisible, value, type }`). Próg jest argumentem pozycyjnym — ciągiem `'NN%'` (postęp przewijania) lub liczbą pikseli (odległość od dołu); domyślnie `'90%'`, z opcjonalnym drugim argumentem `debounce` (domyślnie `false`):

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

Hook zwraca funkcję zwrotną `ref` do podpięcia (nie przyjmuje `ref` jako argumentu):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Zwraca `{ ref, entry, isIntersecting, disconnect }`. Podstawa wzorców leniwego ładowania (lazy-loading).

### `useInfiniteScroll` {#useinfinitescroll}

Przyjmuje funkcję pobierającą stronę (a nie konfigurację `hasMore`/`onLoadMore`) i samodzielnie zarządza stanem stronicowania:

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

Funkcja pobierająca zwraca `{ items, pageInfo: { hasNextPage, endCursor } }`; hook spłaszcza strony do `items` (zwracając również `pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem` oraz `updateItem`) i automatycznie ładuje kolejne dane, gdy `sentinelRef` znajdzie się w obszarze widocznym. Stosuj oszczędnie — w większości aplikacji paginacja jest wygodniejsza dla użytkownika niż nieskończone przewijanie.

### `useFocusTrap` {#usefocustrap}

Hook zwraca `{ ref, focusFirst, focusLast }` — zdestrukturyzuj `ref`. Opcja aktywująca to `enabled` (nie `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Zamyka nawigację klawiszem Tab wewnątrz kontenera (opcje: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Komponenty modal, drawer oraz dialog używają tego hooka wewnętrznie.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Skrót to obiekt deskryptora `{ key, ctrl?, shift?, alt?, meta? }` (jeden na wywołanie), a nie ciąg `'cmd+k'` ani tablica:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` dopasowuje Ctrl lub Cmd. Ustaw `ignoreInputs: true`, aby wyłączyć skrót, gdy fokus znajduje się w elemencie input / textarea / contenteditable (domyślnie wyłączone); `enabled` całkowicie włącza lub wyłącza nasłuchiwanie.

## Interakcja {#interaction}

### `useDoubleClick` {#usedoubleclick}

Rozróżnia pojedyncze kliknięcie od podwójnego (wbudowane opóźnienie sprawia, że pojedyncze kliknięcie wywołuje się dopiero po upływie okna na podwójne kliknięcie). Opcje to `click`, `doubleClick`, `timeout`; hook zwraca pojedynczą funkcję obsługi kliknięcia:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Uruchamia zapytanie na żądanie zamiast przy montowaniu komponentu. Przekaż funkcję zapytania i wywołaj `query(variables)`, aby je wykonać:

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

Zwraca `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` z opcjonalnymi parametrami `cacheTime` / `staleTime` / `retry`.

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

Hook `useMutation` z Prism zwraca `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` i przyjmuje `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry` oraz `retryDelay` — optymistyczne aktualizacje wykonuj w `onMutate`, a wycofuj w `onError` (nie ma osobnych opcji `optimistic`/`rollback`).

W przypadku mutacji RPC preferuj `useMutation` z `@omnitron-dev/netron-react` — integruje się z pamięcią podręczną (cache). Wersja z Prism jest przeznaczona do operacji innych niż RPC.

### `usePopoverHover` {#usepopoverhover}

Stan otwarcia dymku (popover) zarządzany najechaniem kursora. Zwraca referencję wyzwalacza, funkcje obsługi otwierania/zamykania oraz element kotwicy (bez paczek `triggerProps` / `popoverProps`):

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

Zwraca `{ visible, toggle, show, hide, type }` (stan i funkcje pomocnicze, a nie gotowy przycisk). Podepnij `type` oraz `toggle` do własnego elementu dekoracyjnego (adornment):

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

Stosuj zawsze, gdy efekt wymaga synchronicznego wykonania po renderowaniu i korzystasz z SSR.

## Hooki używane wewnętrznie przez komponenty {#hooks-used-internally-by-components}

Są one eksportowane, ale zazwyczaj używa się ich za pośrednictwem powiązanego komponentu:

| Hook | Komponent / obszar |
| ---- | --------- |
| `useMenu` | `<Menu>` (z `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — tylko stan otwarcia i indeks; powiększeniem zarządza sam komponent |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (z `/core`) |
| `useSettingsStore` | ustawienia / tryb motywu / gęstość (z `/state`) |
| `useLayoutContext` | układy (layouts) (z `/layouts`) |

`useCarousel` celowo nie znajduje się w tej tabeli. Eksportuje stan karuzeli — indeks, granice, autoodtwarzanie — dla suwaka renderowanego samodzielnie i **nie** steruje komponentem `<Carousel>`: ten komponent utrzymuje własną kopię tego samego stanu i nie przyjmuje kontrolowanych właściwości (props), więc żadne działanie na hooku nie przesunie go. Użyj jednego albo drugiego.

Tryb ciemny jest sterowany przez `useSettingsStore` (`mode`, `setMode`, `toggleMode`) — nie ma hooka `useColorMode`. `<ConfirmDialog>` oraz `<CommandPalette>` występują wyłącznie jako komponenty (bez towarzyszącego hooka `use*`).

## Wzorce kompozycji {#composition-patterns}

Hooki można dowolnie komponować:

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

Pozostałe hooki eksportowane z `@omnitron-dev/prism/hooks` wymieniono poniżej wraz
z ich sygnaturami, aby można było bezpośrednio odnaleźć każdy eksportowany hook.

### Stan {#state}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Zwraca `{ value, onTrue, onFalse, onToggle, setValue }` dla stanu otwarty/zamknięty |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` z częściowymi aktualizacjami, jak w komponentach klasowych |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Stan wielokrotnego wyboru — zaznaczanie, odznaczanie, przełączanie, zaznaczanie wszystkiego |
| `usePrevious` | `<T>(value: T): T \| undefined` | Wartość z poprzedniego renderowania |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Zwraca `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` wraca do `'idle'` po upływie `resetTimeout` |

### Timery i cykl życia {#timers-and-lifecycle}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Odliczanie od zadanego czasu trwania; zobacz też `useCountdownDate` / `useCountdownSeconds` powyżej |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, który przetrwa zmianę callbacka, czyści się przy odmontowaniu i zwraca `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Debouncuje wartość reaktywną i emituje ją dopiero po `delay` ms ciszy |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Zwraca `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Zwraca funkcję callback z throttlingiem (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, który przetrwa zmianę callbacka; **`null` wstrzymuje go**, zamiast wymagać warunkowego wywołania hooka |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Dodaje nasłuchiwacz i usuwa go przy odmontowaniu, typowany według nazwy zdarzenia |
| `useIsClient` | `(): UseIsClientReturn` | `false` podczas SSR i pierwszego renderowania, `true` później — strażnik hydracji |
| `useMounted` | `(): { isMounted: () => boolean }` | Zwraca callback `{ isMounted }` do zabezpieczania asynchronicznych operacji (a nie zwykły boolean) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, który pomija pierwsze renderowanie |

### Układ i wymiary {#layout-and-sizing}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Bieżący breakpoint jako pojedyncza wartość |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Stan wszystkich breakpointów naraz — sięgnij po niego, gdy komponent rozgałęzia się na podstawie kilku z nich |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | To samo, jako zestaw wartości logicznych do rozgałęzień |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook zapytań medialnych MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Zwraca zwykły `boolean` przez `window.matchMedia(query)` bez wymagania kontekstu motywu MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Blokuje przewijanie `body` — to, czego potrzebuje modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` wraz z informacją, czy przycisk powinien być widoczny |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Wymiary kilku obrazów naraz |

### Wskaźnik i klawiatura {#pointer-and-keyboard}

| Hook | Sygnatura | Co robi |
| ---- | --------- | ------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Wywołuje się, gdy kliknięcie nastąpi poza zwróconym (lub przekazanym w `providedRef`) elementem |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Element kotwicy i stan otwarcia dla popovera, bez komponentu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter, nad `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape, nad `useKeyboardShortcut` |

Hooki wymienione na innych stronach — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — są eksportowane z `/components`,
`/core`, `/layouts` i `/state`, a nie z `/hooks`, dlatego nie ma ich na tej liście.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — komponenty współpracujące
  z tymi hookami
- [Formularze](./forms.md) — hooki używane we wzorcach formularzy
- [Hooki netron-react](../netron/react.md) — hooki specyficzne dla RPC
  (do pobierania danych z backendu Titan używaj ich, a nie powyższych)
