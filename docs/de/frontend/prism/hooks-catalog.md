---
sidebar_position: 6
id: "de/frontend/prism/hooks-catalog"
slug: "/de/docs/frontend/prism/hooks-catalog"
title: "Hooks-Katalog"
description: "Die 48 aus @omnitron-dev/prism/hooks exportierten React-Hooks."
locale: "de"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Hooks-Katalog {#hooks-catalog}

`@omnitron-dev/prism/hooks` stellt Hooks bereit, die intern von den Komponenten verwendet und für Ihren eigenen Code exportiert werden. Alle Hooks sind bei Bedarf über `useIsomorphicLayoutEffect` SSR-sicher.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Zustand & Daten {#state--data}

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
| `remove(itemOrPredicate)` | Ersten passenden Wert bzw. erstes zutreffendes Prädikat entfernen |
| `removeAt(index)` | Element am Index entfernen |
| `removeWhere(pred)` | Alle Elemente entfernen, auf die das Prädikat zutrifft |
| `updateAt(index, item)` | Element am Index ersetzen |
| `updateAtPartial(index, partial)` | Partielle Änderungen am Index zusammenführen |
| `updateWhere(pred, update)` | Alle Elemente aktualisieren, auf die das Prädikat zutrifft |
| `insertAt(index, item)` | Am Index einfügen |
| `move(from, to)` | Neu anordnen |
| `swap(a, b)` | Zwei Indizes tauschen |
| `clear()` | Auf `[]` zurücksetzen |
| `reset()` | Auf Ausgangswert zurücksetzen |
| `reverse()` / `sort(cmp?)` | In-Place neu anordnen |

Dazu kommen nicht-mutierende Hilfsfunktionen (`filter`, `find`, `findIndex`, `includes`) sowie berechnete Lese-Properties (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Lifecycle-sicherer asynchroner State – fängt ein Unmount während des Fetch-Vorgangs sicher ab.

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

Gibt `{ data, loading, error, execute, reset, setData, setError }` zurück. Optionen: `{ initialData, immediate, onSuccess, onError }`. Bei einem Unmount vor dem Resolve wird der State nicht mehr aktualisiert (keine Memory-Leak-Warnungen). Für eine Fire-and-Forget-Variante ohne Datenverfolgung siehe `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, der den ersten Render überspringt – nützlich für Fälle wie „auf Prop-Änderungen reagieren, aber nicht beim initialen Mount“:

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

`useSessionStorage` gibt `{ state, setState, remove, hasValue }` zurück und überdauert Seiten-Reloads innerhalb der Tab-Sitzung. `useCookies(key, initialState, options)` gibt `{ state, setState, setField, resetState }` zurück – es verwaltet einen einzelnen Cookie-Key, keine Liste. Ergänzt sich mit `useLocalStorage` (re-exportiert aus `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Synchronisiert die **Theme-Konfiguration** (preset / mode / primary / direction / density / contrast) mit URL-Query-Parametern – ideal für teilbare Demo- oder Vorschau-Links. Es handelt sich dabei nicht um einen generischen, schemagesteuerten Query-State-Hook.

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

Die Vor- und Zurück-Navigation im Browser aktualisiert `configFromUrl`. Um Änderungen aus einem Einstellungs-Panel zu spiegeln, übergeben Sie `{ syncToUrl: true, values: currentSettings }`. Ein eingehender geteilter Link hat beim Mount Vorrang. Änderungen behalten andere Query-Parameter, das URL-Fragment sowie den History-State des Routers bei.

Erkannte Parameter: `preset`, `mode`, `primary` (Hex), `dir`, `density`, `contrast` (umbenennbar über die Option `paramNames`). Für beliebigen typisierten Query-State parsen Sie `URLSearchParams` selbst oder verwenden einen Router-Loader.

## Timer & Lifecycle {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` zählt bis zu einem bestimmten Zeitstempel herunter, tickt jede Sekunde und gibt zweistellige Strings zurück. `useCountdownSeconds(n)` ist ein manuell gestarteter Countdown (ideal für OTP-Resend-Timer) – er bleibt auf `n`, bis Sie `start()` aufrufen.

### `useThrottle<T>` {#usethrottlet}

Drosselt einen sich schnell ändernden Wert auf maximal ein Update pro `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Unterscheidet sich von Debounce – Throttle gibt die führende Flanke aus und anschließend höchstens einen Wert pro Zeitfenster.

### `useOnlineStatus` {#useonlinestatus}

Reaktiver Zugriff auf `navigator.onLine`. Gibt ein Objekt zurück, keinen einfachen Boolean-Wert:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lauscht auf `online`- und `offline`-Events (SSR-sicher über `useSyncExternalStore`).

## Layout & Größe {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding-Rect plus Scroll-Abmessungen. Der Hook stellt die Ref bereit:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Die Werte sind standardmäßig `0` (niemals null) und werden bei Resize / Scroll aktualisiert.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Wird intern gedrosselt (standardmäßig 100 ms Debounce), um unnötige Re-Renders zu vermeiden, und stellt an MUI angelehnte Breakpoint-Booleans bereit.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` gibt die Scroll-Werte `x` / `y` (nicht `scrollX` / `scrollY`) sowie Richtungs- und Rand-Flags zurück. `useScrollOffsetTop(defaultValue)` gibt `{ offsetTop, elementRef }` zurück – hängen Sie `elementRef` an ein Element an, um dessen Offset anstelle eines festen Pixelwerts zu verfolgen.

### `useBackToTop` {#usebacktotop}

Gibt den Sichtbarkeitsstatus sowie einen Scroll-to-Top-Handler zurück. Der Schwellenwert ist ein positionales Argument – ein `'NN%'`-String (Scroll-Fortschritt) oder ein Pixelwert (Abstand vom unteren Rand); Standardwert ist `'90%'`:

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

Der Hook gibt den anzuhängenden `ref`-Callback zurück (er nimmt kein `ref`-Argument entgegen):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Gibt `{ ref, entry, isIntersecting, disconnect }` zurück. Grundlage für Lazy-Loading-Muster.

### `useInfiniteScroll` {#useinfinitescroll}

Akzeptiert eine Funktion zum Abrufen einzelner Seiten (keine `hasMore`/`onLoadMore`-Konfiguration) und verwaltet den Paging-State selbst:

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

Die Fetch-Funktion gibt `{ items, pageInfo: { hasNextPage, endCursor } }` zurück; der Hook führt die Seiten zu `items` zusammen und lädt automatisch nach, sobald `sentinelRef` den Viewport schneidet. Setzen Sie Infinite Scroll sparsam ein – für die meisten Anwendungen ist klassische Paginierung nutzerfreundlicher.

### `useFocusTrap` {#usefocustrap}

Der Hook gibt `{ ref, focusFirst, focusLast }` zurück – destrukturieren Sie `ref`. Die Aktivierungsoption heißt `enabled` (nicht `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Hält die Tab-Navigation innerhalb des Containers gefangen (Optionen: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Die Modal-, Drawer- und Dialog-Komponenten nutzen dies intern.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Das Tastaturkürzel wird als Deskriptor-Objekt `{ key, ctrl?, shift?, alt?, meta? }` übergeben (eins pro Aufruf), nicht als `'cmd+k'`-String oder Array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` erkennt sowohl Strg (Ctrl) als auch Cmd. Setzen Sie `ignoreInputs: true`, um das Kürzel zu unterdrücken, solange der Fokus in einem Input-, Textarea- oder Contenteditable-Element liegt (standardmäßig deaktiviert); `enabled` schaltet den Listener vollständig ein oder aus.

## Interaktion {#interaction}

### `useDoubleClick` {#usedoubleclick}

Unterscheidet Einzel- von Doppelklicks (integrierte Verzögerung, sodass Einzelklicks erst nach Ablauf des Doppelklick-Zeitfensters ausgelöst werden). Die Optionen sind `click`, `doubleClick`, `timeout`; der Hook gibt einen einzelnen Klick-Handler zurück:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Löst eine Query bei Bedarf statt beim Mount aus. Übergeben Sie eine Query-Funktion und rufen Sie `query(variables)` auf, um sie auszuführen:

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

Gibt `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` zurück, mit optionalem `cacheTime` / `staleTime` / `retry`.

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

`useMutation` von Prism gibt `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` zurück – führen Sie optimistische Updates in `onMutate` durch und machen Sie diese in `onError` rückgängig (es gibt keine separaten `optimistic`/`rollback`-Optionen).

Für RPC-Mutationen sollten Sie `useMutation` aus `@omnitron-dev/netron-react` bevorzugen – es ist in den Cache integriert. Die Prism-Variante ist für Nicht-RPC-Operationen gedacht.

### `usePopoverHover` {#usepopoverhover}

Hover-gesteuerter Öffnungszustand für Popover. Gibt die Trigger-Ref sowie Open/Close-Handler und das Anchor-Element zurück (keine `triggerProps`- / `popoverProps`-Bündel):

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

Gibt `{ visible, toggle, show, hide, type }` zurück (Status + Hilfsfunktionen, keinen vorgefertigten Button). Verknüpfen Sie `type` und `toggle` mit Ihrem eigenen Adornment:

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

`useLayoutEffect` auf dem Client; `useEffect` auf dem Server – vermeidet SSR-Warnungen:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Verwenden Sie diesen Hook immer dann, wenn Ihr Effekt synchron nach dem Rendern ausgeführt werden muss und Sie SSR einsetzen.

## Intern von Komponenten genutzte Hooks {#hooks-used-internally-by-components}

Diese Hooks werden exportiert, in der Regel aber über die jeweilige Komponente genutzt:

| Hook | Komponente / Bereich |
| ---- | -------------------- |
| `useMenu` | `<Menu>` (aus `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` – nur Öffnungsstatus und Index; die Komponente verwaltet den Zoom selbst |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (aus `/core`) |
| `useSettingsStore` | Einstellungen / Theme-Modus / Dichte (aus `/state`) |
| `useLayoutContext` | Layouts (aus `/layouts`) |

`useCarousel` fehlt in dieser Tabelle bewusst. Der Hook exportiert den Karussell-State – Index, Grenzen, Autoplay – für einen Slider, den Sie selbst rendern, und steuert **nicht** `<Carousel>`: Diese Komponente verwaltet eine eigene Kopie desselben States und akzeptiert keine Controlled Props, sodass nichts, was Sie über den Hook tun, die Komponente bewegen kann. Verwenden Sie entweder das eine oder das andere.

Der Dark Mode wird über `useSettingsStore` (`mode`, `setMode`, `toggleMode`) gesteuert – es gibt keinen `useColorMode`-Hook. `<ConfirmDialog>` und `<CommandPalette>` sind reine Komponenten (ohne zugehörigen `use*`-Hook).

## Kompositionsmuster {#composition-patterns}

Hooks lassen sich beliebig kombinieren:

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

Einundzwanzig weitere Hooks werden aus `@omnitron-dev/prism/hooks` exportiert und hatten
bisher keinen eigenen Eintrag. Sie sind hier mit ihren tatsächlichen Signaturen aufgeführt,
anstatt mit erfundenen Beispielen beschrieben zu werden — der Zweck dieses Abschnitts besteht darin,
dass sie existieren und gefunden werden können, was bislang fehlte.

### Zustand {#state}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Ein Boolean mit `setTrue` / `setFalse` / `toggle` für den Öffnen-/Schließen-Zustand, den jeder Dialog benötigt |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` mit partiellen Updates, wie bei einer Klassenkomponente |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Zustand für Mehrfachauswahl — Auswählen, Abwählen, Umschalten, Alle auswählen |
| `usePrevious` | `<T>(value: T): T \| undefined` | Der Wert aus dem vorherigen Render |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Kopieren mit einem `copied`-Flag, das sich selbst zurücksetzt |

### Timer und Lifecycle {#timers-and-lifecycle}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Countdown ab einer Dauer; siehe auch `useCountdownDate` / `useCountdownSeconds` weiter oben |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, das ein wechselndes Callback übersteht und beim Unmount bereinigt wird |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Wendet Debouncing auf den Aufruf an, während `useDebounce` dies für den Wert tut |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Das Callback-Gegenstück zu `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, das ein wechselndes Callback übersteht; **`null` pausiert es**, statt einen bedingten Hook zu erfordern |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Fügt einen Listener hinzu und entfernt ihn beim Unmount, typisiert nach Event-Namen |
| `useIsClient` | `(): UseIsClientReturn` | Während SSR und des ersten Renders false, danach true — der Hydration-Guard |
| `useMounted` | `(): UseMountedReturn` | Ob die Komponente noch gemountet ist — zur Absicherung asynchroner Abschlüsse |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, das den ersten Render überspringt |

### Layout und Größenbestimmung {#layout-and-sizing}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Der aktuelle Breakpoint als einzelner Wert |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Der Zustand aller Breakpoints auf einmal — greifen Sie hierauf zurück, wenn eine Komponente nach mehreren verzweigt |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Dasselbe als Satz von Booleans zum Verzweigen |
| `useMediaQuery` | `(query: string): boolean` | Eine einzelne Media Query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Eine Media Query mit aufgeschlüsseltem Match-Zustand |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Sperrt das Scrollen des Body — genau das, was ein Modal benötigt |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` plus die Information, ob die Schaltfläche angezeigt werden soll |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Abmessungen mehrerer Bilder auf einmal |

### Zeiger und Tastatur {#pointer-and-keyboard}

| Hook | Signatur | Funktion |
| ---- | -------- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Wird ausgelöst, wenn ein Klick außerhalb der zurückgegebenen Ref landet |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anker- und Öffnungszustand für ein Popover, ohne Komponente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter, aufbauend auf `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape, aufbauend auf `useKeyboardShortcut` |

Auf anderen Seiten genannte Hooks — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — werden aus `/components`, `/core`, `/layouts` und
`/state` statt aus `/hooks` exportiert, weshalb sie nicht in dieser Liste stehen.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — Komponenten, die mit
  diesen Hooks kombiniert werden
- [Formulare](./forms.md) — Hooks, die in Formular-Patterns verwendet werden
- [netron-react-Hooks](../netron/react.md) — RPC-spezifische Hooks
  (verwenden Sie jene, nicht diese, für das Abrufen von Daten aus einem Titan-Backend)
