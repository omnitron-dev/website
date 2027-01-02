---
sidebar_position: 6
id: "de/frontend/prism/hooks-catalog"
slug: "/de/docs/frontend/prism/hooks-catalog"
title: "Hooks-Katalog"
description: "Die 55 React-Hooks, die von @omnitron-dev/prism/hooks exportiert werden."
locale: "de"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "2b823334b95f4cc8"
---

# Hooks-Katalog {#hooks-catalog}

`@omnitron-dev/prism/hooks` liefert Hooks, die intern von den
Komponenten verwendet werden und für Ihren Code bereitstehen. Alle sind bei
Bedarf über `useIsomorphicLayoutEffect` SSR-sicher.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## State & Daten {#state--data}

### `useArray<T>` {#usearrayt}

Reaktive Array-Operationen ohne manuelles setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Das aktuelle Array ist `value` (nicht `items`). Rückgabewerte:

| Member | Wirkung |
| ------ | ------- |
| `value` | Aktuelles Array |
| `setValue(items)` | Gesamtes Array ersetzen |
| `push(item)` | Element anhängen |
| `pushMany(items)` | Mehrere Elemente anhängen |
| `remove(itemOrPredicate)` | Ersten passenden Wert oder ersten Treffer des Prädikats entfernen |
| `removeAt(index)` | Element am Index entfernen |
| `removeWhere(pred)` | Alle Elemente entfernen, die dem Prädikat entsprechen |
| `updateAt(index, item)` | Element am Index ersetzen |
| `updateAtPartial(index, partial)` | Teilobjekt am Index zusammenführen |
| `updateWhere(pred, update)` | Alle Elemente aktualisieren, die dem Prädikat entsprechen |
| `insertAt(index, item)` | Element am Index einfügen |
| `move(from, to)` | Neu anordnen |
| `swap(a, b)` | Zwei Indizes tauschen |
| `clear()` | Auf `[]` zurücksetzen |
| `reset()` | Auf den Anfangswert zurücksetzen |
| `reverse()` / `sort(cmp?)` | In-place neu anordnen |

Dazu kommen nicht-mutierende Hilfsfunktionen (`filter`, `find`, `findIndex`, `includes`) sowie
berechnete Lese-Properties (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Lifecycle-sicherer asynchroner State – behandelt ein Unmount während des Abrufs korrekt.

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

Gibt `{ data, loading, error, execute, reset, setData, setError }` zurück.
Optionen: `{ initialData, immediate, onSuccess, onError }`. Bei einem Unmount
vor dem Resolve wird der State niemals aktualisiert (keine Leak-Warnungen). Eine
Fire-and-Forget-Variante ohne Daten-Tracking finden Sie unter `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

Ein `useEffect`, der den ersten Render überspringt – nützlich für „auf eine
Prop-Änderung reagieren, aber nicht auf den initialen Mount“:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktive Storage-Spiegelungen. Beide geben ein Objekt zurück (kein `[value, setValue]`-Tupel):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` gibt `{ state, setState, remove, hasValue }` zurück und
überdauert Seiten-Reloads innerhalb der Tab-Sitzung. `useCookies(key, initialState,
options)` gibt `{ state, setState, setField, resetState }` zurück – es verwaltet
einen einzelnen Cookie-Key, keine Liste. Es ergänzt `useLocalStorage` (re-exportiert
aus `@omnitron-dev/prism/hooks`), das ein `[value, setValue, removeValue]`-Tupel
statt eines Objekts zurückgibt.

### `useConfigFromQuery` {#useconfigfromquery}

Synchronisiert die **Theme-Konfiguration** (preset / mode / primary / direction /
density / contrast) mit URL-Query-Parametern – für teilbare Demo- und
Vorschaulinks. Es handelt sich dabei nicht um einen generischen, schemagesteuerten Query-State-Hook.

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

Zurück- und Vorwärtsnavigation im Browser aktualisiert `configFromUrl`. Um Änderungen
aus einem Einstellungs-Panel zu spiegeln, übergeben Sie `{ syncToUrl: true, values: currentSettings }`. Ein
eingehender geteilter Link hat beim Mounten Vorrang. Änderungen bewahren andere
Query-Parameter, das URL-Fragment sowie den History-State des Routers.

Erkannte Parameter: `preset`, `mode`, `primary` (Hex), `dir`, `density`,
`contrast` (über die Option `paramNames` umbenennbar). Für beliebigen typisierten
Query-State parsen Sie `URLSearchParams` selbst oder verwenden einen Router-Loader.

## Timer & Lifecycle {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` erwartet eine `Date`-Instanz (Standard
`placeholder: '- -'`), tickt jede Sekunde und gibt zweistellige Strings zurück.
`useCountdownSeconds(n)` ist ein manuell gestarteter Countdown (ideal für Timer zum
erneuten Senden von OTPs) – er bleibt bei `n`, bis Sie `start()` aufrufen.

### `useThrottle<T>` {#usethrottlet}

Drosselt einen sich schnell ändernden Wert auf höchstens eine Aktualisierung pro `ms` (optionales
drittes Argument `{ leading?: boolean; trailing?: boolean }`, beide standardmäßig `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Unterscheidet sich von Debounce – Throttle gibt direkt die führende Flanke aus und danach
höchstens einen Wert pro Zeitfenster.

### `useOnlineStatus` {#useonlinestatus}

Reaktiver `navigator.onLine`-Status. Gibt ein Objekt zurück, keinen reinen Boolean:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lauscht auf `online`- und `offline`-Events (SSR-sicher über
`useSyncExternalStore`).

## Layout & Größenbestimmung {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding-Rect + Scroll-Dimensionen. Der Hook stellt die Ref bereit:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Die Werte sind standardmäßig `0` (niemals null) und aktualisieren sich bei Resize / Scroll. Akzeptiert zudem
optionale `(inputRef?, eventType?)`-Argumente und gibt `scrollWidth`,
`scrollHeight` und `update` zurück.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Basiert auf `useSyncExternalStore` für konsistente SSR-/Hydration-Snapshots
(`initialWidth` standardmäßig `1200`, `initialHeight` standardmäßig `800`), intern
mit Debounce (`100` ms als Standardwert), um unnötige Re-Renders zu vermeiden; akzeptiert optional
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` und stellt an MUI ausgerichtete
Breakpoint-Booleans bereit (`isTablet: 600–899px`, `isDesktop: >= 900px`,
`isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` gibt die Scroll-Position `x` / `y` (nicht `scrollX` / `scrollY`)
sowie Richtung und Rand-Flags zurück. `useScrollOffsetTop(defaultValue)` gibt
`{ offsetTop, elementRef }` zurück – hängen Sie `elementRef` an, um den Offset eines Elements
anstelle eines festen Pixelwerts zu verfolgen.

### `useBackToTop` {#usebacktotop}

Gibt den Sichtbarkeits-State sowie einen Scroll-to-Top-Handler zurück (`{ isVisible, onBackToTop,
setIsVisible }`). Der Schwellenwert ist ein Positionsargument – entweder ein `'NN%'`-String
(Scroll-Fortschritt) oder eine Pixelzahl (Abstand vom unteren Rand); Standardwert ist
`'90%'`, mit dem optionalen zweiten Argument `debounce` (Standard `false`):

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

## Sichtbarkeit & Fokus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Der Hook gibt den anzuhängenden `ref`-Callback zurück (er nimmt kein Ref-Argument entgegen):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Gibt `{ ref, entry, isIntersecting, disconnect }` zurück. Grundlage für
Lazy-Loading-Muster.

### `useInfiniteScroll` {#useinfinitescroll}

Erwartet eine Seitenabruf-Funktion (keine `hasMore`/`onLoadMore`-Konfiguration) und
verwaltet den Paging-State selbst:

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

Die Abruffunktion gibt `{ items, pageInfo: { hasNextPage, endCursor } }` zurück;
der Hook flacht die Seiten in `items` ab (und gibt außerdem `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` und `updateItem` zurück) und lädt automatisch nach, sobald `sentinelRef`
in den sichtbaren Bereich eintritt. Sparsam einsetzen – klassische Paginierung ist für die meisten Apps benutzerfreundlicher als Infinite Scroll.

### `useFocusTrap` {#usefocustrap}

Der Hook gibt `{ ref, focusFirst, focusLast }` zurück – destrukturieren Sie `ref`.
Die Aktivierungsoption heißt `enabled` (nicht `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Hält die Tab-Navigation innerhalb des Containers gefangen (Optionen: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Die Modal-, Drawer- und
Dialog-Komponenten verwenden dies intern.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Das Tastaturkürzel ist ein Descriptor-Objekt `{ key, ctrl?, shift?, alt?, meta? }`
(eines pro Aufruf), kein `'cmd+k'`-String und kein Array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` greift sowohl bei Strg/Ctrl als auch bei Cmd. Setzen Sie `ignoreInputs: true`, um
das Kürzel zu unterdrücken, solange der Fokus in einem input-, textarea- oder contenteditable-Element liegt
(standardmäßig deaktiviert); `enabled` schaltet den Listener vollständig ein oder aus.

## Interaktion {#interaction}

### `useDoubleClick` {#usedoubleclick}

Unterscheidet Einzelklicks von Doppelklicks (integrierte Verzögerung, sodass
Einzelklicks erst nach Ablauf des Doppelklick-Zeitfensters ausgelöst werden). Optionen sind `click`,
`doubleClick`, `timeout`; der Hook gibt einen einzelnen Click-Handler zurück:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Löst eine Query bei Bedarf aus statt beim Mounten. Übergeben Sie eine Query-Funktion
und rufen Sie `query(variables)` zur Ausführung auf:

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

Gibt `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` zurück, mit optionalen
Einstellungen für `cacheTime` / `staleTime` / `retry`.

### `useMutation` (von Prism) {#usemutation-prisms}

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

Die `useMutation`-Variante von Prism gibt `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` zurück und akzeptiert `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` und `retryDelay` – führen Sie optimistische
Updates in `onMutate` durch und machen Sie diese in `onError` rückgängig (es gibt keine separaten
Optionen `optimistic`/`rollback`).

Für RPC-Mutationen sollten Sie bevorzugt `useMutation` aus
`@omnitron-dev/netron-react` verwenden – es integriert sich direkt in den Cache.
Die Prism-Version ist für Nicht-RPC-Operationen gedacht.

### `usePopoverHover` {#usepopoverhover}

Über Hover gesteuerter Öffnungs-State für Popover. Gibt die Trigger-Ref, Open-/Close-Handler
sowie das Anchor-Element zurück (keine `triggerProps`- / `popoverProps`-Bündel):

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

Gibt `{ visible, toggle, show, hide, type }` zurück (State und Hilfsfunktionen, keinen
vorgefertigten Button). Verknüpfen Sie `type` und `toggle` mit Ihrem eigenen Input-Adornment:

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

## SSR & Isomorphie {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` auf dem Client, `useEffect` auf dem Server – vermeidet
SSR-Warnungen:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Verwenden Sie diesen Hook immer dann, wenn Ihr Effekt synchron nach dem Rendern ausgeführt werden muss
und Sie SSR einsetzen.

## Intern von Komponenten verwendete Hooks {#hooks-used-internally-by-components}

Diese Hooks werden exportiert, aber typischerweise über die zugehörige
Komponente genutzt:

| Hook | Komponente / Bereich |
| ---- | -------------------- |
| `useMenu` | `<Menu>` (aus `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` – nur Öffnungsstatus und Index; den Zoom verwaltet die Komponente selbst |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (aus `/core`) |
| `useSettingsStore` | Einstellungen / Theme-Modus / Dichte (aus `/state`) |
| `useLayoutContext` | Layouts (aus `/layouts`) |

`useCarousel` fehlt in dieser Tabelle bewusst. Es exportiert den
Carousel-State – Index, Grenzen, Autoplay – für einen Slider, den Sie selbst
rendern, und steuert **nicht** `<Carousel>`: Diese Komponente hält eine
eigene Kopie desselben States und akzeptiert keine Controlled Props, sodass keine
Aktion über den Hook sie bewegen kann. Verwenden Sie entweder das eine oder das andere.

Der Dark Mode wird über `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) gesteuert – es gibt keinen `useColorMode`-Hook. `<ConfirmDialog>` und
`<CommandPalette>` stehen ausschließlich als Komponenten zur Verfügung (ohne zugehörigen `use*`-Hook).

## Kompositionsmuster {#composition-patterns}

Hooks lassen sich frei kombinieren:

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

## Ebenfalls exportiert {#also-exported}

Weitere Hooks, die aus `@omnitron-dev/prism/hooks` exportiert werden, sind
nachfolgend mit ihren Signaturen aufgeführt, damit sich jeder exportierte Hook
direkt finden lässt.

### Zustand {#state}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Gibt `{ value, onTrue, onFalse, onToggle, setValue }` für den Öffnungs-/Schließzustand zurück |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` mit partiellen Aktualisierungen, ähnlich wie bei einer Klassenkomponente |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Mehrfachauswahl-Zustand – auswählen, abwählen, umschalten, alles auswählen |
| `usePrevious` | `<T>(value: T): T \| undefined` | Der Wert aus dem vorherigen Rendervorgang |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Gibt `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` zurück; `state` wird nach `resetTimeout` auf `'idle'` zurückgesetzt |

### Timer und Lifecycle {#timers-and-lifecycle}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Countdown ausgehend von einer Dauer; siehe auch `useCountdownDate` / `useCountdownSeconds` oben |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, das einen wechselnden Callback übersteht, beim Unmounten bereinigt wird und `{ reset, clear, isActive }` zurückgibt |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Entprellt einen reaktiven Wert und gibt ihn erst nach `delay` ms Ruhezeit weiter |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Gibt `{ debouncedCallback, cancel, flush }` zurück |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Gibt eine gedrosselte Callback-Funktion zurück (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, das einen wechselnden Callback übersteht; **`null` pausiert es**, statt einen bedingten Hook zu erfordern |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Fügt einen Listener hinzu und entfernt ihn beim Unmounten, typisiert nach Event-Namen |
| `useIsClient` | `(): UseIsClientReturn` | Während SSR und beim ersten Rendervorgang `false`, danach `true` – der Hydration-Guard |
| `useMounted` | `(): { isMounted: () => boolean }` | Gibt den Callback `{ isMounted }` zurück, um asynchrone Abschlüsse abzusichern (kein einfacher Boolean-Wert) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, das den ersten Rendervorgang überspringt |

### Layout und Dimensionierung {#layout-and-sizing}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Der aktuelle Breakpoint als einzelner Wert |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Der Zustand aller Breakpoints auf einmal – nutzen Sie diesen Hook, wenn eine Komponente nach mehreren Breakpoints verzweigt |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Dasselbe als Satz von Booleans zum Verzweigen |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI-Media-Query-Hook |
| `useResponsiveQuery` | `(query: string): boolean` | Basiert auf `useSyncExternalStore` (`false` während SSR) und gibt einen einfachen `boolean` über `window.matchMedia(query)` zurück, ohne einen MUI-Theme-Kontext zu erfordern |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Sperrt das Scrollen des Body – genau das, was ein Modal benötigt |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` sowie die Information, ob die Schaltfläche angezeigt werden soll |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Abmessungen mehrerer Bilder auf einmal |

### Zeiger und Tastatur {#pointer-and-keyboard}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Löst aus, wenn ein Klick außerhalb des zurückgegebenen (oder `providedRef`) Elements erfolgt |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anchor + Öffnungszustand für ein Popover, ohne eigene Komponente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Eingabetaste, auf Basis von `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape-Taste, auf Basis von `useKeyboardShortcut` |

Auf anderen Seiten genannte Hooks – `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn` (akzeptiert
eine einzelne `fallbackFocusRef` oder eine geordnete Ref-Liste und prüft dabei
die Sichtbarkeit gegenüber `visualViewport`, abschneidenden Scroll-Vorfahren
sowie Sticky-Überlappungen – siehe [`<Drawer>`](./components.md#drawer) und
[Barrierefreiheit](./accessibility.md#compose-accessible-screens)),
`useLayoutContext`, `useSettingsStore` – werden aus `/components`, `/core`,
`/layouts` und `/state` statt aus `/hooks` exportiert und sind daher nicht in
dieser Liste enthalten.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) – Komponenten, die mit
  diesen Hooks kombiniert werden
- [Formulare](./forms.md) – Hooks für Formular-Patterns
- [netron-react-Hooks](../netron/react.md) – RPC-spezifische Hooks
  (verwenden Sie jene und nicht diese für den Datenabruf aus einem Titan-Backend)
