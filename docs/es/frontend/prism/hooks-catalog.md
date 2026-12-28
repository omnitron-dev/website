---
sidebar_position: 6
id: "es/frontend/prism/hooks-catalog"
slug: "/es/docs/frontend/prism/hooks-catalog"
title: "Catálogo de hooks"
description: "Los 55 hooks de React exportados desde @omnitron-dev/prism/hooks."
locale: "es"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Catálogo de hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` incluye los hooks utilizados internamente por los
componentes y expuestos para su uso en tu código. Todos son seguros para SSR mediante
`useIsomorphicLayoutEffect` cuando es necesario.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Estado y datos {#state--data}

### `useArray<T>` {#usearrayt}

Operaciones reactivas sobre arreglos sin necesidad de usar `setState` manualmente:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

El arreglo actual es `value` (no `items`). Devuelve:

| Miembro | Efecto |
| ------- | ------ |
| `value` | Arreglo actual |
| `setValue(items)` | Reemplazar todo el arreglo |
| `push(item)` | Añadir al final |
| `pushMany(items)` | Añadir varios elementos al final |
| `remove(itemOrPredicate)` | Eliminar la primera coincidencia por valor o predicado |
| `removeAt(index)` | Eliminar en el índice indicado |
| `removeWhere(pred)` | Eliminar todos los elementos que cumplan el predicado |
| `updateAt(index, item)` | Reemplazar en el índice indicado |
| `updateAtPartial(index, partial)` | Fusionar actualización parcial en el índice indicado |
| `updateWhere(pred, update)` | Actualizar todos los elementos que cumplan el predicado |
| `insertAt(index, item)` | Insertar en el índice indicado |
| `move(from, to)` | Reordenar |
| `swap(a, b)` | Intercambiar dos índices |
| `clear()` | Restablecer a `[]` |
| `reset()` | Restablecer al valor inicial |
| `reverse()` / `sort(cmp?)` | Reordenar en su lugar |

Además de utilidades no mutables (`filter`, `find`, `findIndex`, `includes`) y
lecturas calculadas (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Estado asíncrono seguro respecto al ciclo de vida — gestiona el desmontaje durante la petición.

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

Devuelve `{ data, loading, error, execute, reset, setData, setError }`.
Opciones: `{ initialData, immediate, onSuccess, onError }`. Si se desmonta
antes de resolverse → el estado nunca se actualiza (sin advertencias de fugas de memoria). Para una
variante de disparo y olvido (*fire-and-forget*) sin seguimiento de datos, consulta `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

Un `useEffect` que omite el primer renderizado — útil para «reaccionar al
cambio de una prop pero no al montaje inicial»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Espejos reactivos de almacenamiento. Ambos devuelven un objeto (no una tupla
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

`useSessionStorage` devuelve `{ state, setState, remove, hasValue }` y
sobrevive a recargas dentro de la sesión de la pestaña. `useCookies(key, initialState,
options)` devuelve `{ state, setState, setField, resetState }` — gestiona
una única clave de cookie, no una lista. Se complementa con `useLocalStorage` (reexportado
desde `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Sincroniza la **configuración del tema** (`preset` / `mode` / `primary` / `direction` /
`density` / `contrast`) con los parámetros de consulta de la URL — pensado para enlaces
de demostración o vista previa compartibles. No es un hook genérico de estado en URL basado en esquemas.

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

Los botones Atrás y Adelante del navegador actualizan `configFromUrl`. Para reflejar los cambios realizados desde un
panel de ajustes, pasa `{ syncToUrl: true, values: currentSettings }`. Un
enlace compartido entrante tiene prioridad al montarse. Los cambios conservan otros
parámetros de consulta, el fragmento de la URL y el estado del historial del enrutador.

Parámetros reconocidos: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (renombrables mediante la opción `paramNames`). Para un estado de consulta tipado arbitrario,
analiza `URLSearchParams` por tu cuenta o utiliza un cargador (*loader*) del enrutador.

## Temporizadores y ciclo de vida {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` realiza una cuenta regresiva hasta una marca de tiempo
específica, actualizándose cada segundo y devolviendo cadenas de dos dígitos.
`useCountdownSeconds(n)` es una cuenta regresiva iniciada manualmente (ideal para temporizadores de
reenvío de códigos OTP) — permanece en `n` hasta que llamas a `start()`.

### `useThrottle<T>` {#usethrottlet}

Limita (*throttle*) un valor que cambia rápidamente a como máximo una actualización cada `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Difiere de *debounce* — *throttle* emite el flanco inicial y luego como
máximo una vez por ventana temporal.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` reactivo. Devuelve un objeto, no un booleano simple:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Escucha los eventos `online` y `offline` (seguro para SSR mediante
`useSyncExternalStore`).

## Disposición y dimensiones {#layout--sizing}

### `useClientRect` {#useclientrect}

Rectángulo delimitador y dimensiones de desplazamiento. El hook proporciona la referencia (`ref`):

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Los valores toman `0` por defecto (nunca `null`) y se actualizan al redimensionar o hacer scroll.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Con *debounce* interno (100 ms por defecto) para evitar renderizados excesivos, y
expone booleanos de puntos de quiebre (*breakpoints*) alineados con MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` devuelve las coordenadas de desplazamiento `x` / `y` (no `scrollX` / `scrollY`)
además de la dirección e indicadores de borde. `useScrollOffsetTop(defaultValue)` devuelve
`{ offsetTop, elementRef }` — adjunta `elementRef` para rastrear el desplazamiento de un elemento
en lugar de un valor fijo en píxeles.

### `useBackToTop` {#usebacktotop}

Devuelve el estado de visibilidad y un manejador para desplazarse hacia arriba. El umbral es un
argumento posicional — una cadena `'NN%'` (progreso del desplazamiento) o un número en píxeles
(distancia desde la parte inferior); por defecto `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Visibilidad y foco {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

El hook devuelve el callback `ref` para adjuntar (no recibe una `ref` como argumento):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Devuelve `{ ref, entry, isIntersecting, disconnect }`. Base para
patrones de carga diferida (*lazy-loading*).

### `useInfiniteScroll` {#useinfinitescroll}

Recibe una función de obtención de páginas (no una configuración `hasMore`/`onLoadMore`) y
gestiona por sí mismo el estado de la paginación:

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

La función de obtención devuelve `{ items, pageInfo: { hasNextPage, endCursor } }`;
el hook aplana las páginas en `items` y carga automáticamente cuando `sentinelRef`
entra en intersección. Úsalo con moderación — la paginación resulta más amigable que el desplazamiento
infinito en la mayoría de las aplicaciones.

### `useFocusTrap` {#usefocustrap}

El hook devuelve `{ ref, focusFirst, focusLast }` — desestructura `ref`.
La opción de activación es `enabled` (no `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Atrapa la navegación con Tab dentro del contenedor (opciones: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Los componentes modal, cajón (*drawer*) y
diálogo usan esto internamente.

### `useKeyboardShortcut` {#usekeyboardshortcut}

El atajo es un objeto descriptor `{ key, ctrl?, shift?, alt?, meta? }`
(uno por llamada), no una cadena `'cmd+k'` ni un arreglo:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` coincide con Ctrl o Cmd. Establece `ignoreInputs: true` para suprimir
el atajo mientras el foco esté en un `input` / `textarea` / `contenteditable`
(desactivado por defecto); `enabled` activa o desactiva el listener por completo.

## Interacción {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue el clic simple del doble clic (con retardo integrado para que el clic
simple se dispare solo después de la ventana de doble clic). Las opciones son `click`,
`doubleClick` y `timeout`; el hook devuelve un único manejador de clic:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Dispara una consulta bajo demanda en lugar de hacerlo al montarse. Pasa una función de consulta;
llama a `query(variables)` para ejecutarla:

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

Devuelve `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` con opciones opcionales
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (de Prism) {#usemutation-prisms}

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

El `useMutation` de Prism devuelve `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — realiza las actualizaciones optimistas en `onMutate` y reviértelas
en `onError` (no existen opciones separadas `optimistic`/`rollback`).

Para mutaciones RPC, prefiere `useMutation` de
`@omnitron-dev/netron-react` — se integra con la caché.
La versión de Prism es para operaciones que no son RPC.

### `usePopoverHover` {#usepopoverhover}

Estado de apertura de popover gestionado por el paso del cursor (*hover*). Devuelve la ref del disparador, los manejadores
de apertura/cierre y el elemento ancla (sin paquetes `triggerProps` / `popoverProps`):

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

Devuelve `{ visible, toggle, show, hide, type }` (estado y utilidades, no un
botón preconstruido). Conecta `type` y `toggle` a tu propio adorno (*adornment*) de entrada:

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

`useLayoutEffect` en el cliente; `useEffect` en el servidor — evita
advertencias de SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Úsalo siempre que tu efecto necesite ejecución síncrona posterior al renderizado
y utilices SSR.

## Hooks usados internamente por los componentes {#hooks-used-internally-by-components}

Están expuestos, pero normalmente se consumen a través del componente
correspondiente:

| Hook | Componente / área |
| ---- | ----------------- |
| `useMenu` | `<Menu>` (desde `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — solo apertura e índice; el componente gestiona su propio zoom |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (desde `/core`) |
| `useSettingsStore` | configuración / modo de tema / densidad (desde `/state`) |
| `useLayoutContext` | diseños / *layouts* (desde `/layouts`) |

`useCarousel` está deliberadamente ausente de esa tabla. Exporta el
estado del carrusel — índice, límites, reproducción automática — para un deslizador que renderizas
por tu cuenta, y **no** controla a `<Carousel>`: ese componente mantiene
su propia copia del mismo estado y no acepta props controladas, por lo que nada de lo que
hagas con el hook puede moverlo. Usa uno u otro.

El modo oscuro se gestiona mediante `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — no existe un hook `useColorMode`. `<ConfirmDialog>` y
`<CommandPalette>` son solo componentes (no tienen un hook `use*` complementario).

## Patrones de composición {#composition-patterns}

Los hooks se componen libremente:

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

## También exportados {#also-exported}

A continuación se enumeran otros hooks exportados desde `@omnitron-dev/prism/hooks`
junto con sus firmas para poder encontrar directamente cada hook exportado.

### Estado {#state}

| Hook | Firma | Qué hace |
| ---- | ----- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Un booleano con `setTrue` / `setFalse` / `toggle`, para el estado de apertura y cierre que todo diálogo necesita |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` con actualizaciones parciales, como el de un componente de clase |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Estado de selección múltiple: seleccionar, deseleccionar, alternar, seleccionar todo |
| `usePrevious` | `<T>(value: T): T \| undefined` | El valor del renderizado anterior |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Copiar con un indicador `copied` que se restablece automáticamente |

### Temporizadores y ciclo de vida {#timers-and-lifecycle}

| Hook | Firma | Qué hace |
| ---- | ----- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Cuenta regresiva a partir de una duración; véase también `useCountdownDate` / `useCountdownSeconds` más arriba |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` que sobrevive a un callback cambiante y se limpia al desmontar |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Aplica debounce a un valor reactivo y lo emite solo tras `delay` ms de inactividad |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Aplica debounce a la llamada, mientras que `useDebounce` lo aplica al valor |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | La contraparte de callback de `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` que sobrevive a un callback cambiante; **`null` lo pausa** en lugar de requerir un hook condicional |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Añade un listener y lo elimina al desmontar, tipado por el nombre del evento |
| `useIsClient` | `(): UseIsClientReturn` | Falso durante SSR y el primer renderizado, verdadero después — la protección de hidratación |
| `useMounted` | `(): UseMountedReturn` | Indica si el componente sigue montado — para proteger finalizaciones asíncronas |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` que omite el primer renderizado |

### Diseño y dimensiones {#layout-and-sizing}

| Hook | Firma | Qué hace |
| ---- | ----- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | El breakpoint actual como un único valor |
| `useBreakpoints` | `(): UseBreakpointsReturn` | El estado de todos los breakpoints a la vez — ideal cuando un componente se ramifica según varios |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Lo mismo, como un conjunto de booleanos sobre los cuales ramificar |
| `useMediaQuery` | `(query: string): boolean` | Una media query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Una media query con su estado de coincidencia desglosado |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Bloquea el desplazamiento del body — lo que necesita un modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` más si debe mostrarse el botón |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensiones de varias imágenes a la vez |

### Puntero y teclado {#pointer-and-keyboard}

| Hook | Firma | Qué hace |
| ---- | ----- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Se dispara cuando un clic cae fuera de la ref devuelta |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Anclaje + estado abierto para un popover, sin un componente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter, sobre `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape, sobre `useKeyboardShortcut` |

Los hooks mencionados en otras páginas — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — se exportan desde `/components`,
`/core`, `/layouts` y `/state` en lugar de `/hooks`, por lo que no
figuran en esta lista.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — componentes emparejados
  con estos hooks
- [Formularios](./forms.md) — hooks utilizados en patrones de formularios
- [Hooks de netron-react](../netron/react.md) — hooks específicos de RPC
  (utiliza esos, no estos, para obtener datos desde un backend Titan)
