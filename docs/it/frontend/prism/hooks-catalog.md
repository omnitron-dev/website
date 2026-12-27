---
sidebar_position: 6
id: "it/frontend/prism/hooks-catalog"
slug: "/it/docs/frontend/prism/hooks-catalog"
title: "Catalogo degli hook"
description: "I 48 hook React esportati da @omnitron-dev/prism/hooks."
locale: "it"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Catalogo degli hook {#hooks-catalog}

`@omnitron-dev/prism/hooks` fornisce gli hook utilizzati internamente dai
componenti ed esposti per il tuo codice. Tutti sono compatibili con l'SSR
tramite `useIsomorphicLayoutEffect` dove necessario.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Stato e dati {#state--data}

### `useArray<T>` {#usearrayt}

Operazioni reattive sugli array senza chiamate manuali a setState:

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
| `remove(itemOrPredicate)` | Rimuove il primo valore o predicato corrispondente |
| `removeAt(index)` | Rimuove all'indice specificato |
| `removeWhere(pred)` | Rimuove tutti gli elementi corrispondenti al predicato |
| `updateAt(index, item)` | Sostituisce all'indice specificato |
| `updateAtPartial(index, partial)` | Unisce i campi parziali all'indice specificato |
| `updateWhere(pred, update)` | Aggiorna tutti gli elementi corrispondenti al predicato |
| `insertAt(index, item)` | Inserisce all'indice specificato |
| `move(from, to)` | Riordina spostando un elemento |
| `swap(a, b)` | Scambia due indici |
| `clear()` | Ripristina a `[]` |
| `reset()` | Ripristina al valore iniziale |
| `reverse()` / `sort(cmp?)` | Riordina sul posto |

Inoltre, offre helper che non mutano l'array (`filter`, `find`, `findIndex`,
`includes`) e letture calcolate (`length`, `isEmpty`, `first`, `last`).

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
Opzioni: `{ initialData, immediate, onSuccess, onError }`. Se avviene l'unmount
prima della risoluzione, lo stato non viene mai aggiornato (nessun avviso di memory leak).
Per una variante fire-and-forget senza tracciamento dei dati, consulta `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

Un `useEffect` che salta il primo render — utile per «reagire al
cambio delle prop ma non al mount iniziale»:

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
una singola chiave cookie, non un elenco. Si abbina a `useLocalStorage` (riesportato
da `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Sincronizza la **configurazione del tema** (preset / mode / primary / direction /
density / contrast) con i parametri di query dell'URL — ideale per link
condivisibili di demo o anteprima. Non è un hook generico per lo stato della query guidato da schema.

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

I pulsanti Indietro e Avanti del browser aggiornano `configFromUrl`. Per riflettere le
modifiche effettuate tramite un pannello delle impostazioni, passa `{ syncToUrl: true, values: currentSettings }`.
Un link condiviso in ingresso ha la precedenza al momento del mount. Le modifiche preservano
gli altri parametri di query, il frammento dell'URL e lo stato della cronologia del router.

Parametri riconosciuti: `preset`, `mode`, `primary` (esadecimale), `dir`, `density`,
`contrast` (rinominabili tramite l'opzione `paramNames`). Per uno stato di query tipizzato
arbitrario, esegui il parsing di `URLSearchParams` manualmente oppure usa un loader del router.

## Timer e ciclo di vita {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` esegue il conto alla rovescia fino a un
timestamp specifico, aggiornandosi ogni secondo e restituendo stringhe a due cifre.
`useCountdownSeconds(n)` è un conto alla rovescia avviato manualmente (ideale per
i timer di reinvio OTP) — rimane su `n` finché non chiami `start()`.

### `useThrottle<T>` {#usethrottlet}

Applica il throttling a un valore che cambia rapidamente limitandolo ad al massimo un aggiornamento ogni `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Differisce dal debounce — il throttle emette immediatamente sul fronte di salita
e poi al massimo un valore per finestra temporale.

### `useOnlineStatus` {#useonlinestatus}

Versione reattiva di `navigator.onLine`. Restituisce un oggetto, non un semplice booleano:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Ascolta gli eventi `online` e `offline` (compatibile con l'SSR tramite
`useSyncExternalStore`).

## Layout e dimensionamento {#layout--sizing}

### `useClientRect` {#useclientrect}

Rettangolo di delimitazione (bounding rect) e dimensioni di scorrimento. L'hook fornisce il ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

I valori hanno `0` come impostazione predefinita (mai null) e si aggiornano al ridimensionamento o allo scorrimento.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Esegue il debounce internamente (100 ms per impostazione predefinita) per evitare render superflui ed
espone booleani di breakpoint allineati a MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` restituisce lo scorrimento `x` / `y` (non `scrollX` / `scrollY`)
oltre alla direzione e ai flag dei bordi. `useScrollOffsetTop(defaultValue)` restituisce
`{ offsetTop, elementRef }` — collega `elementRef` per tracciare l'offset di un elemento
anziché un valore fisso in pixel.

### `useBackToTop` {#usebacktotop}

Restituisce lo stato di visibilità e un handler per tornare in cima. La soglia è un
argomento posizionale — una stringa `'NN%'` (avanzamento dello scorrimento) o un numero in pixel
(distanza dal fondo); il valore predefinito è `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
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

Restituisce `{ ref, entry, isIntersecting, disconnect }`. È la base per
i pattern di lazy loading.

### `useInfiniteScroll` {#useinfinitescroll}

Accetta una funzione di recupero pagina (non una configurazione `hasMore`/`onLoadMore`) e
gestisce internamente lo stato della paginazione:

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
l'hook appiattisce le pagine in `items` e carica automaticamente i nuovi elementi quando `sentinelRef`
entra nell'area visibile. Usalo con parsimonia — per la maggior parte delle app la paginazione tradizionale
offre un'esperienza migliore rispetto allo scorrimento infinito.

### `useFocusTrap` {#usefocustrap}

L'hook restituisce `{ ref, focusFirst, focusLast }` — effettua il destructuring di `ref`.
L'opzione di attivazione è `enabled` (non `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Mantiene la navigazione tramite Tab all'interno del contenitore (opzioni: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). I componenti modali, drawer e
dialoghi lo utilizzano internamente.

### `useKeyboardShortcut` {#usekeyboardshortcut}

La scorciatoia è un oggetto descrittore `{ key, ctrl?, shift?, alt?, meta? }`
(uno per chiamata), non una stringa `'cmd+k'` né un array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` corrisponde sia a Ctrl sia a Cmd. Imposta `ignoreInputs: true` per disattivare
la scorciatoia mentre il focus si trova in un elemento input / textarea / contenteditable
(disattivato per impostazione predefinita); `enabled` abilita o disabilita completamente il listener.

## Interazione {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue il clic singolo dal doppio clic (con un ritardo integrato affinché il clic
singolo venga eseguito solo dopo la finestra del doppio clic). Le opzioni sono `click`,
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

Attiva una query su richiesta anziché al momento del mount. Passa una funzione di query;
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
isFetching, isRefetching, query, refetch, reset, setData }` con le opzioni facoltative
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

`useMutation` di Prism restituisce `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — esegui gli aggiornamenti ottimistici in `onMutate` e il rollback
in `onError` (non esistono opzioni `optimistic`/`rollback` separate).

Per le mutation RPC, preferisci `useMutation` di
`@omnitron-dev/netron-react` — si integra con la cache.
La versione di Prism è destinata alle operazioni non RPC.

### `usePopoverHover` {#usepopoverhover}

Stato di apertura del popover gestito tramite hover. Restituisce il ref del trigger, gli handler di
apertura/chiusura e l'elemento ancora (nessun bundle `triggerProps` / `popoverProps`):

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

Restituisce `{ visible, toggle, show, hide, type }` (stato e helper, non un
pulsante predefinito). Collega `type` e `toggle` al tuo adornment personalizzato:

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
gli avvisi in SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Usalo ogni volta che il tuo effetto richiede un'esecuzione sincrona dopo il render
e utilizzi l'SSR.

## Hook utilizzati internamente dai componenti {#hooks-used-internally-by-components}

Questi hook sono esposti ma vengono solitamente utilizzati tramite il componente
corrispondente:

| Hook | Componente / area |
| ---- | --------- |
| `useMenu` | `<Menu>` (da `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — solo apertura e indice; lo zoom è gestito dal componente |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (da `/core`) |
| `useSettingsStore` | impostazioni / modalità tema / densità (da `/state`) |
| `useLayoutContext` | layout (da `/layouts`) |

`useCarousel` è assente di proposito da quella tabella. Esporta lo stato del
carosello — indice, limiti, autoplay — per uno slider renderizzato da te
e **non** controlla `<Carousel>`: quel componente mantiene
una propria copia dello stesso stato e non accetta prop controllate, quindi qualsiasi azione
sull'hook non può spostarlo. Usa l'uno o l'altro.

La modalità scura è gestita tramite `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — non esiste alcun hook `useColorMode`. `<ConfirmDialog>` e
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

## Altri hook esportati {#also-exported}

Altri ventuno hook sono esportati da `@omnitron-dev/prism/hooks` e non avevano
una voce dedicata qui. Sono elencati con le loro firme reali anziché essere
documentati con esempi inventati: lo scopo di questa sezione è renderne nota
l'esistenza e facilitarne la ricerca, proprio ciò che mancava.

### Stato {#state}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Un booleano con `setTrue` / `setFalse` / `toggle`, per lo stato aperto/chiuso di cui ogni dialog ha bisogno |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` con aggiornamenti parziali, come nei componenti a classe |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Stato per selezione multipla — seleziona, deseleziona, inverti, seleziona tutto |
| `usePrevious` | `<T>(value: T): T \| undefined` | Il valore del render precedente |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Copia negli appunti con un flag `copied` che si reimposta automaticamente |

### Timer e ciclo di vita {#timers-and-lifecycle}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Conto alla rovescia a partire da una durata; vedi anche `useCountdownDate` / `useCountdownSeconds` sopra |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` che gestisce il cambio della callback e si annulla all'unmount |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Applica il debounce alla chiamata, mentre `useDebounce` lo applica al valore |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | La controparte basata su callback di `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` che gestisce il cambio della callback; **`null` lo mette in pausa** evitando hook condizionali |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Aggiunge un listener e lo rimuove all'unmount, tipizzato in base al nome dell'evento |
| `useIsClient` | `(): UseIsClientReturn` | Falso durante l'SSR e il primo render, vero successivamente — la guardia per l'hydration |
| `useMounted` | `(): UseMountedReturn` | Indica se il componente è ancora montato — per proteggere i completamenti asincroni |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` che salta il primo render |

### Layout e dimensioni {#layout-and-sizing}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Il breakpoint corrente come singolo valore |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Lo stato di tutti i breakpoint insieme — utile quando un componente si dirama su più breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Lo stesso, sotto forma di un insieme di booleani su cui diramare |
| `useMediaQuery` | `(query: string): boolean` | Una singola media query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Una media query con lo stato di corrispondenza esposto separatamente |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Blocca lo scorrimento del body — ciò di cui ha bisogno una modale |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` più l'indicazione se mostrare il pulsante |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensioni di più immagini contemporaneamente |

### Puntatore e tastiera {#pointer-and-keyboard}

| Hook | Firma | Cosa fa |
| ---- | ----- | ------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Si attiva quando un clic avviene al di fuori del ref restituito |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Ancora + stato di apertura per un popover, senza un componente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Invio, basato su `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Esc, basato su `useKeyboardShortcut` |

Gli hook citati in altre pagine — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — sono esportati da `/components`, `/core`, `/layouts` e
`/state` anziché da `/hooks`, motivo per cui non compaiono in questo elenco.

## Vedi anche {#see-also}

- [Catalogo dei componenti](./components.md) — componenti abbinati
  a questi hook
- [Form](./forms.md) — hook usati nei pattern per i form
- [Hook di netron-react](../netron/react.md) — hook specifici per RPC
  (usa questi, non quelli sopra, per il data fetching da un backend Titan)
