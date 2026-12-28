---
sidebar_position: 6
id: "de/frontend/prism/hooks-catalog"
slug: "/de/docs/frontend/prism/hooks-catalog"
title: "Hooks-Katalog"
description: "Die 55 aus @omnitron-dev/prism/hooks exportierten React-Hooks."
locale: "de"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Hooks-Katalog {#hooks-catalog}

`@omnitron-dev/prism/hooks` liefert Hooks, die intern von den
Komponenten verwendet und für Ihren Code bereitgestellt werden. Alle sind bei Bedarf über
`useIsomorphicLayoutEffect` SSR-sicher.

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

| Member | Effekt |
| ------ | ------ |
| `value` | Aktuelles Array |
| `setValue(items)` | Gesamtes Array ersetzen |
| `push(item)` | Anhängen |
| `pushMany(items)` | Mehrere anhängen |
| `remove(itemOrPredicate)` | Ersten passenden Wert oder erstes passendes Prädikat entfernen |
| `removeAt(index)` | An Index entfernen |
| `removeWhere(pred)` | Alle passenden Prädikate entfernen |
| `updateAt(index, item)` | An Index ersetzen |
| `updateAtPartial(index, partial)` | Partial an Index zusammenführen |
| `updateWhere(pred, update)` | Alle passenden Prädikate aktualisieren |
| `insertAt(index, item)` | An Index einfügen |
| `move(from, to)` | Neu anordnen |
| `swap(a, b)` | Zwei Indizes tauschen |
| `clear()` | Auf `[]` zurücksetzen |
| `reset()` | Auf Initialwert zurücksetzen |
| `reverse()` / `sort(cmp?)` | In-place neu anordnen |

Hinzu kommen nicht-mutierende Hilfsfunktionen (`filter`, `find`, `findIndex`, `includes`) sowie
berechnete Lesezugriffe (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Lifecycle-sicherer Async-State — behandelt Unmounts während laufender Fetch-Vorgänge.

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
Optionen: `{ initialData, immediate, onSuccess, onError }`. Ein Unmount
vor dem Resolve → der State wird niemals aktualisiert (keine Leak-Warnungen). Für eine
Fire-and-Forget-Variante ohne Daten-Tracking siehe `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, der den ersten Render überspringt — nützlich für „auf
Prop-Änderung reagieren, aber nicht beim initialen Mount“:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktive Storage-Spiegel. Beide geben ein Objekt zurück (kein `[value, setValue]`-Tupel):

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
überdauert Reloads innerhalb der Tab-Sitzung. `useCookies(key, initialState,
options)` gibt `{ state, setState, setField, resetState }` zurück — es verwaltet
einen einzelnen Cookie-Key, keine Liste. Ergänzt `useLocalStorage` (re-exportiert
aus `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Synchronisiert die **Theme-Konfiguration** (preset / mode / primary / direction /
density / contrast) mit URL-Query-Parametern — für teilbare Demo-/Vorschau-Links.
Es handelt sich nicht um einen generischen Schema-gesteuerten Query-State-Hook.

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

„Zurück“ und „Vorwärts“ im Browser aktualisieren `configFromUrl`. Um Änderungen eines
Einstellungspanels zu spiegeln, übergeben Sie `{ syncToUrl: true, values: currentSettings }`. Ein
eingehender geteilter Link hat beim Mount Vorrang. Änderungen bewahren andere
Query-Parameter, das URL-Fragment sowie den History-State des Routers.

Erkannte Parameter: `preset`, `mode`, `primary` (Hex), `dir`, `density`,
`contrast` (Umbenennung über die Option `paramNames`). Für beliebigen typisierten
Query-State parsen Sie `URLSearchParams` selbst oder verwenden einen Router-Loader.

## Timer & Lifecycle {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` zählt bis zu einem bestimmten
Zeitstempel herunter, tickt jede Sekunde und gibt zweistellige Strings zurück.
`useCountdownSeconds(n)` ist ein manuell gestarteter Countdown (ideal für OTP-Resend-Timer) — er bleibt bei `n`, bis Sie `start()` aufrufen.

### `useThrottle<T>` {#usethrottlet}

Drosselt einen sich schnell ändernden Wert auf höchstens ein Update pro `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Unterscheidet sich von Debounce — Throttle gibt die Leading Edge aus und danach
höchstens einen Wert pro Zeitfenster.

### `useOnlineStatus` {#useonlinestatus}

Reaktives `navigator.onLine`. Gibt ein Objekt zurück, keinen einfachen Boolean:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lauscht auf `online`- und `offline`-Events (SSR-sicher über
`useSyncExternalStore`).

## Layout & Größenbestimmung {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding-Rect + Scroll-Abmessungen. Der Hook stellt die Ref bereit:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Die Werte sind standardmäßig `0` (niemals null) und aktualisieren sich bei Resize / Scroll.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Intern gedebounced (standardmäßig 100 ms), um unnötiges Re-Rendering zu vermeiden, und
stellt MUI-ausgerichtete Breakpoint-Booleans bereit.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` gibt Scroll-`x` / `y` (nicht `scrollX` / `scrollY`)
sowie Richtungs- und Rand-Flags zurück. `useScrollOffsetTop(defaultValue)` gibt
`{ offsetTop, elementRef }` zurück — hängen Sie `elementRef` an ein Element an, um dessen
Offset anstelle eines festen Pixelwerts zu verfolgen.

### `useBackToTop` {#usebacktotop}

Gibt den Sichtbarkeits-State sowie einen Scroll-to-Top-Handler zurück. Der Schwellenwert ist ein
Positionsargument — ein `'NN%'`-String (Scroll-Fortschritt) oder eine Pixelzahl
(Abstand vom unteren Rand); Standard `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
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

Nimmt eine Page-Fetch-Funktion entgegen (keine `hasMore`/`onLoadMore`-Konfiguration) und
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

Die Fetch-Funktion gibt `{ items, pageInfo: { hasNextPage, endCursor } }` zurück;
der Hook flacht die Seiten in `items` ab und lädt automatisch nach, wenn sich `sentinelRef`
überschneidet. Sparsam einsetzen — für die meisten Anwendungen ist Paginierung nutzerfreundlicher als
Infinite Scroll.

### `useFocusTrap` {#usefocustrap}

Der Hook gibt `{ ref, focusFirst, focusLast }` zurück — destrukturieren Sie `ref`.
Die Aktivierungsoption heißt `enabled` (nicht `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Hält die Tab-Navigation innerhalb des Containers (Optionen: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Die Modal-, Drawer- und
Dialog-Komponenten verwenden diesen Hook intern.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Das Tastenkürzel ist ein Descriptor-Objekt `{ key, ctrl?, shift?, alt?, meta? }`
(eines pro Aufruf), kein `'cmd+k'`-String und kein Array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` reagiert auf Strg bzw. Cmd. Setzen Sie `ignoreInputs: true`, um
das Tastenkürzel zu unterdrücken, während der Fokus in einem Input-, Textarea- oder Contenteditable-Element liegt
(standardmäßig deaktiviert); `enabled` schaltet den Listener vollständig ein oder aus.

## Interaktion {#interaction}

### `useDoubleClick` {#usedoubleclick}

Unterscheidet Einzel- von Doppelklicks (integrierte Verzögerung, sodass Einzelklicks
erst nach dem Doppelklick-Zeitfenster ausgelöst werden). Optionen sind `click`,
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

Löst eine Query bei Bedarf statt beim Mount aus. Übergeben Sie eine Query-Funktion;
rufen Sie `query(variables)` auf, um sie auszuführen:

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
isFetching, isRefetching, query, refetch, reset, setData }` mit optionalem
`cacheTime` / `staleTime` / `retry` zurück.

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

Das `useMutation` von Prism gibt `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` zurück — führen Sie optimistische Updates in `onMutate` durch und machen Sie sie
in `onError` rückgängig (es gibt keine separaten `optimistic`/`rollback`-Optionen).

Für RPC-Mutationen sollten Sie `useMutation` aus
`@omnitron-dev/netron-react` bevorzugen — es integriert sich in den Cache.
Die Prism-Version ist für Nicht-RPC-Operationen gedacht.

### `usePopoverHover` {#usepopoverhover}

Hover-gesteuerter Öffnungszustand eines Popovers. Gibt die Trigger-Ref, Open-/Close-Handler
sowie das Anchor-Element zurück (keine `triggerProps`-/`popoverProps`-Bündel):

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

Gibt `{ visible, toggle, show, hide, type }` zurück (State + Hilfsfunktionen, keinen
vorgefertigten Button). Verdrahten Sie `type` und `toggle` in Ihrem eigenen Adornment:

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

`useLayoutEffect` auf dem Client; `useEffect` auf dem Server — vermeidet
SSR-Warnungen:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Verwenden Sie dies immer dann, wenn Ihr Effekt eine synchrone Ausführung nach dem Render benötigt
und Sie SSR nutzen.

## Intern von Komponenten verwendete Hooks {#hooks-used-internally-by-components}

Diese sind exponiert, werden aber typischerweise über die zugehörige
Komponente genutzt:

| Hook | Komponente / Bereich |
| ---- | --------- |
| `useMenu` | `<Menu>` (aus `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — nur Open und Index; die Komponente verwaltet ihren Zoom selbst |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (aus `/core`) |
| `useSettingsStore` | Einstellungen / Theme-Modus / Dichte (aus `/state`) |
| `useLayoutContext` | Layouts (aus `/layouts`) |

`useCarousel` fehlt in dieser Tabelle bewusst. Es exportiert den
Carousel-State — Index, Grenzen, Autoplay — für einen Slider, den Sie selbst
rendern, und es steuert `<Carousel>` **nicht**: Diese Komponente verwaltet
eine eigene Kopie desselben States und akzeptiert keine Controlled Props, sodass nichts,
was Sie mit dem Hook tun, sie bewegen kann. Verwenden Sie entweder das eine oder das andere.

Der Dark Mode wird über `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) gesteuert — es gibt keinen `useColorMode`-Hook. `<ConfirmDialog>` und
`<CommandPalette>` sind reine Komponenten (kein zugehöriger `use*`-Hook).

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
nachfolgend mit ihren Signaturen aufgeführt, damit jeder exportierte Hook
direkt gefunden werden kann.

### Zustand {#state}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Ein Boolean mit `setTrue` / `setFalse` / `toggle` für den Öffnen-/Schließen-Zustand, den jeder Dialog benötigt |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` mit partiellen Aktualisierungen, wie bei einer Klassenkomponente |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Mehrfachauswahl-Zustand — Auswählen, Abwählen, Umschalten, Alle auswählen |
| `usePrevious` | `<T>(value: T): T \| undefined` | Der Wert aus dem vorherigen Render-Durchlauf |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Kopieren mit einem `copied`-Flag, das sich selbst zurücksetzt |

### Timer und Lebenszyklus {#timers-and-lifecycle}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Countdown ab einer Zeitspanne; siehe auch `useCountdownDate` / `useCountdownSeconds` oben |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, das einen wechselnden Callback überdauert und beim Unmount bereinigt wird |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Entprellt einen reaktiven Wert und gibt ihn erst nach `delay` ms Inaktivität aus |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Entprellt den Aufruf, während `useDebounce` den Wert entprellt |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Das Callback-Gegenstück zu `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, das einen wechselnden Callback überdauert; **`null` pausiert es**, statt einen bedingten Hook zu erfordern |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Fügt einen Listener hinzu und entfernt ihn beim Unmount, typisiert nach Event-Namen |
| `useIsClient` | `(): UseIsClientReturn` | Während SSR und beim ersten Render `false`, danach `true` — der Hydration-Guard |
| `useMounted` | `(): UseMountedReturn` | Ob die Komponente noch gemountet ist — zur Absicherung asynchroner Abschlüsse |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, das den ersten Render überspringt |

### Layout und Abmessungen {#layout-and-sizing}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Der aktuelle Breakpoint als einzelner Wert |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Der Zustand aller Breakpoints auf einmal — verwenden Sie diesen Hook, wenn sich eine Komponente anhand mehrerer Breakpoints verzweigt |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Dasselbe als Menge von Booleans zum Verzweigen |
| `useMediaQuery` | `(query: string): boolean` | Eine einzelne Media Query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Eine Media Query mit aufgeschlüsseltem Match-Zustand |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Sperrt das Scrollen des Body — genau das, was ein Modal benötigt |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` sowie die Angabe, ob die Schaltfläche angezeigt werden soll |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Abmessungen mehrerer Bilder auf einmal |

### Pointer und Tastatur {#pointer-and-keyboard}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Wird ausgelöst, wenn ein Klick außerhalb der zurückgegebenen Ref landet |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anker- und Öffnungszustand für ein Popover, ohne eigene Komponente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter-Taste, auf Basis von `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape-Taste, auf Basis von `useKeyboardShortcut` |

Hooks, die auf anderen Seiten genannt werden — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — werden aus `/components`,
`/core`, `/layouts` und `/state` statt aus `/hooks` exportiert, weshalb sie
nicht in dieser Liste enthalten sind.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — Komponenten, die mit
  diesen Hooks kombiniert werden
- [Formulare](./forms.md) — Hooks für Formularmuster
- [netron-react Hooks](../netron/react.md) — RPC-spezifische Hooks
  (verwenden Sie diese – und nicht die hier aufgeführten – für den Datenabruf von einem Titan-Backend)
