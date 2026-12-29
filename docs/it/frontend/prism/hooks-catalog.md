---
sidebar_position: 6
id: "it/frontend/prism/hooks-catalog"
slug: "/it/docs/frontend/prism/hooks-catalog"
title: "Catalogo degli hook"
description: "I 55 hook React esportati da @omnitron-dev/prism/hooks."
locale: "it"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Catalogo degli hook {#hooks-catalog}

`@omnitron-dev/prism/hooks` espone gli hook utilizzati internamente dai
componenti e resi disponibili per il tuo codice. Tutti sono compatibili
con l'SSR tramite `useIsomorphicLayoutEffect` dove necessario.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Stato e dati {#state--data}

### `useArray<T>` {#usearrayt}

Operazioni reattive sugli array senza setState manuale:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

L'array corrente è `value` (non `items`). Restituisce:

| Membro | Effetto |
| ------ | ------ |
| `value` | Array corrente |
| `setValue(items)` | Sostituisce l'intero array |
| `push(item)` | Aggiunge in coda |
| `pushMany(items)` | Aggiunge più elementi in coda |
| `remove(itemOrPredicate)` | Rimuove il primo valore corrispondente o che soddisfa il predicato |
| `removeAt(index)` | Rimuove all'indice specificato |
| `removeWhere(pred)` | Rimuove tutti gli elementi che soddisfano il predicato |
| `updateAt(index, item)` | Sostituisce all'indice specificato |
| `updateAtPartial(index, partial)` | Unisce un oggetto parziale all'indice specificato |
| `updateWhere(pred, update)` | Aggiorna tutti gli elementi che soddisfano il predicato |
| `insertAt(index, item)` | Inserisce all'indice specificato |
| `move(from, to)` | Riordina |
| `swap(a, b)` | Scambia due indici |
| `clear()` | Ripristina a `[]` |
| `reset()` | Ripristina al valore iniziale |
| `reverse()` / `sort(cmp?)` | Riordina sul posto |

Include inoltre helper non mutanti (`filter`, `find`, `findIndex`, `includes`) e
proprietà di lettura calcolate (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Stato asincrono sicuro rispetto al ciclo di vita — gestisce l'unmount durante il fetch.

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

Restituisce `{ data, loading, error, execute, reset, setData, setError }`.
Opzioni: `{ initialData, immediate, onSuccess, onError }`. Unmount
prima della risoluzione → lo stato non viene mai aggiornato (nessun warning di leak). Per una
variante fire-and-forget senza tracciamento dei dati, vedi `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` che salta il primo render — utile per "reagire al
cambio delle prop ma non al mount iniziale":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Mirror reattivi dello storage. Entrambi restituiscono un oggetto (non una tupla
`[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` restituisce `{ state, setState, remove, hasValue }` e
sopravvive ai ricaricamenti all'interno della sessione della scheda. `useCookies(key, initialState,
options)` restituisce `{ state, setState, setField, resetState }` — gestisce
una singola chiave cookie, non una lista. Si affianca a `useLocalStorage` (riesportato
da `@omnitron-dev/prism/hooks`), che restituisce una tupla `[value, setValue, removeValue]`
anziché un oggetto.

### `useConfigFromQuery` {#useconfigfromquery}

Sincronizza la **configurazione del tema** (preset / modalità / colore primario / direzione /
densità / contrasto) con i query param dell'URL — per link di demo o anteprima
condivisibili. Non è un hook generico per lo stato della query guidato da schema.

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

I pulsanti Indietro e Avanti del browser aggiornano `configFromUrl`. Per rispecchiare le modifiche effettuate da un
pannello delle impostazioni, passa `{ syncToUrl: true, values: currentSettings }`. Un
link condiviso in ingresso ha la precedenza al momento del mount. Le modifiche preservano gli altri
parametri di query, il frammento dell'URL e lo stato della history del router.

Parametri riconosciuti: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (rinominabili tramite l'opzione `paramNames`). Per uno stato della query tipizzato
arbitrario, analizza `URLSearchParams` manualmente oppure utilizza un loader del router.

## Timer e ciclo di vita {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` accetta un'istanza di `Date` (valore predefinito
`placeholder: '- -'`), aggiornandosi ogni secondo e restituendo stringhe a due cifre.
`useCountdownSeconds(n)` è un conto alla rovescia avviato manualmente (ideale per i timer
di reinvio OTP) — rimane a `n` finché non chiami `start()`.

### `useThrottle<T>` {#usethrottlet}

Applica il throttle a un valore che cambia rapidamente limitandolo a un massimo di un aggiornamento per `ms` (terzo argomento
opzionale `{ leading?: boolean; trailing?: boolean }`, entrambi impostati a `true` per default):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Differisce dal debounce — il throttle emette sul fronte di salita e poi al
massimo una volta per finestra temporale.

### `useOnlineStatus` {#useonlinestatus}

Valore reattivo di `navigator.onLine`. Restituisce un oggetto, non un semplice booleano:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Ascolta gli eventi `online` + `offline` (compatibile con l'SSR tramite
`useSyncExternalStore`).

## Layout e dimensionamento {#layout--sizing}

### `useClientRect` {#useclientrect}

Rettangolo di ingombro + dimensioni di scorrimento. L'hook fornisce il ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

I valori hanno `0` come default (mai null) e si aggiornano al ridimensionamento / scorrimento. Accetta inoltre
gli argomenti opzionali `(inputRef?, eventType?)` e restituisce `scrollWidth`,
`scrollHeight` e `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Applicato internamente con debounce (`100` ms per default) per evitare render superflui; accetta
l'opzione `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` ed
espone booleani per i breakpoint allineati a MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` restituisce le coordinate di scorrimento `x` / `y` (non `scrollX` / `scrollY`)
oltre alla direzione + flag dei bordi. `useScrollOffsetTop(defaultValue)` restituisce
`{ offsetTop, elementRef }` — collega `elementRef` per tracciare l'offset di un elemento
anziché un valore fisso in pixel.

### `useBackToTop` {#usebacktotop}

Restituisce lo stato di visibilità + un handler per tornare in cima (`{ isVisible, onBackToTop,
setIsVisible, value, type }`). La soglia è un argomento posizionale — una stringa `'NN%'`
(progresso dello scorrimento) o un numero in pixel (distanza dal fondo); il default è
`'90%'`, con un secondo argomento opzionale `debounce` (default `false`):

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

## Visibilità e focus {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

L'hook restituisce la callback `ref` da collegare (non accetta un ref come argomento):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Restituisce `{ ref, entry, isIntersecting, disconnect }`. Base per i
pattern di lazy-loading.

### `useInfiniteScroll` {#useinfinitescroll}

Accetta una funzione di fetch della pagina (non una configurazione `hasMore`/`onLoadMore`) e
gestisce autonomamente lo stato della paginazione:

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

La funzione di fetch restituisce `{ items, pageInfo: { hasNextPage, endCursor } }`;
l'hook appiattisce le pagine in `items` (restituendo anche `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` e `updateItem`) e carica automaticamente quando `sentinelRef`
interseca. Usalo con parsimonia — per la maggior parte delle app la paginazione
è più comoda rispetto allo scorrimento infinito.

### `useFocusTrap` {#usefocustrap}

L'hook restituisce `{ ref, focusFirst, focusLast }` — destruttura `ref`.
L'opzione di attivazione è `enabled` (non `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Intrappola la navigazione tramite Tab all'interno del contenitore (opzioni: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). I componenti modal / drawer /
dialog lo utilizzano internamente.

### `useKeyboardShortcut` {#usekeyboardshortcut}

La scorciatoia è un oggetto descrittore `{ key, ctrl?, shift?, alt?, meta? }`
(uno per chiamata), non una stringa `'cmd+k'` o un array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` corrisponde a Ctrl o Cmd. Imposta `ignoreInputs: true` per sopprimere
la scorciatoia mentre il focus è in un input / textarea / contenteditable
(disattivato per default); `enabled` abilita o disabilita completamente il listener.

## Interazione {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue il clic singolo dal doppio clic (ritardo integrato così che i clic
singoli si attivino solo dopo la finestra temporale del doppio clic). Le opzioni sono `click`,
`doubleClick`, `timeout`; l'hook restituisce un singolo handler di clic:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Attiva una query su richiesta anziché al mount. Passa una funzione di query;
chiama `query(variables)` per eseguirla:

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

Restituisce `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` con opzioni facoltative
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (di Prism) {#usemutation-prisms}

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

Il `useMutation` di Prism restituisce `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` e accetta `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` e `retryDelay` — esegui gli aggiornamenti
ottimistici in `onMutate` e il rollback in `onError` (non ci sono opzioni
`optimistic`/`rollback` separate).

Per le mutazioni RPC, preferisci `useMutation` da
`@omnitron-dev/netron-react` — si integra con la cache.
La versione di Prism è pensata per operazioni non RPC.

### `usePopoverHover` {#usepopoverhover}

Stato di apertura del popover gestito tramite hover. Restituisce il ref del trigger + handler
di apertura/chiusura + elemento anchor (nessun bundle `triggerProps` / `popoverProps`):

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

Restituisce `{ visible, toggle, show, hide, type }` (stato + helper, non un
pulsante predefinito). Collega `type` e `toggle` al tuo elemento accessorio personalizzato:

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

## SSR e isomorfismo {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` sul client; `useEffect` sul server — evita
i warning SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Usalo ogni volta che il tuo effetto richiede un'esecuzione sincrona post-render
e usi l'SSR.

## Hook usati internamente dai componenti {#hooks-used-internally-by-components}

Questi sono esposti ma vengono solitamente utilizzati tramite il componente
corrispondente:

| Hook | Componente / area |
| ---- | --------- |
| `useMenu` | `<Menu>` (da `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — solo apertura e indice; il componente gestisce lo zoom |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (da `/core`) |
| `useSettingsStore` | impostazioni / modalità tema / densità (da `/state`) |
| `useLayoutContext` | layout (da `/layouts`) |

`useCarousel` è volutamente assente da quella tabella. Esporta lo stato
del carosello — indice, limiti, autoplay — per uno slider che renderizzi
autonomamente, e **non** controlla `<Carousel>`: quel componente mantiene
la propria copia dello stesso stato e non accetta prop controllate, quindi nulla
di ciò che fai con l'hook può spostarlo. Usa l'uno o l'altro.

La modalità scura è gestita tramite `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — non esiste un hook `useColorMode`. `<ConfirmDialog>` e
`<CommandPalette>` sono solo componenti (nessun hook `use*` associato).

## Pattern di composizione {#composition-patterns}

Gli hook si compongono liberamente:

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

## Esportati anche {#also-exported}

Ulteriori hook esportati da `@omnitron-dev/prism/hooks` sono elencati di seguito con
le rispettive firme, così da poter trovare direttamente ogni hook esportato.

### Stato {#state}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Restituisce `{ value, onTrue, onFalse, onToggle, setValue }` per lo stato aperto/chiuso |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` con aggiornamenti parziali, come quello di un componente a classi |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Stato di selezione multipla — seleziona, deseleziona, attiva/disattiva, seleziona tutto |
| `usePrevious` | `<T>(value: T): T \| undefined` | Il valore del render precedente |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Restituisce `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` torna a `'idle'` dopo `resetTimeout` |

### Timer e ciclo di vita {#timers-and-lifecycle}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Conto alla rovescia a partire da una durata; vedi anche `useCountdownDate` / `useCountdownSeconds` sopra |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` che sopravvive a un cambio di callback, si cancella allo smontaggio e restituisce `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Applica il debounce a un valore reattivo ed emette solo dopo `delay` ms di inattività |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Restituisce `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Restituisce una funzione di callback con throttle (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` che sopravvive a un cambio di callback; **`null` lo mette in pausa** invece di richiedere un hook condizionale |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Aggiunge un listener e lo rimuove allo smontaggio, tipizzato per nome dell'evento |
| `useIsClient` | `(): UseIsClientReturn` | Falso durante SSR e al primo render, vero in seguito — la guardia per l'idratazione |
| `useMounted` | `(): { isMounted: () => boolean }` | Restituisce la callback `{ isMounted }` per proteggere i completamenti asincroni (non un semplice booleano) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` che salta il primo render |

### Layout e dimensionamento {#layout-and-sizing}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Il breakpoint corrente come valore singolo |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Lo stato di tutti i breakpoint insieme — usalo quando un componente dirama su più breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Lo stesso, come insieme di booleani su cui diramare |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Hook MUI per le media query |
| `useResponsiveQuery` | `(query: string): boolean` | Restituisce un semplice `boolean` tramite `window.matchMedia(query)` senza richiedere il contesto del tema MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Blocca lo scorrimento del body — ciò di cui ha bisogno una modale |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` più l'indicazione se il pulsante debba essere mostrato |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensioni di più immagini contemporaneamente |

### Puntatore e tastiera {#pointer-and-keyboard}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Si attiva quando un clic cade al di fuori dell'elemento restituito (o `providedRef`) |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Ancoraggio + stato aperto per un popover, senza un componente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Tasto Invio, basato su `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Tasto Escape, basato su `useKeyboardShortcut` |

Gli hook citati in altre pagine — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — sono esportati da `/components`,
`/core`, `/layouts` e `/state` anziché da `/hooks`, motivo per cui non compaiono
in questo elenco.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti abbinati
  a questi hook
- [Moduli](./forms.md) — hook usati nei pattern per i moduli
- [Hook di netron-react](../netron/react.md) — hook specifici per RPC
  (usa quelli, non questi, per il recupero dati da un backend Titan)
