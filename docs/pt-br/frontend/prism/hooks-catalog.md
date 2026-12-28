---
sidebar_position: 6
id: "pt-br/frontend/prism/hooks-catalog"
slug: "/pt-br/docs/frontend/prism/hooks-catalog"
title: "Catálogo de hooks"
description: "Os 55 hooks React exportados de @omnitron-dev/prism/hooks."
locale: "pt-br"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Catálogo de hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` fornece hooks usados internamente pelos
componentes e expostos para o seu código. Todos são seguros para SSR via
`useIsomorphicLayoutEffect` quando necessário.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Estado e dados {#state--data}

### `useArray<T>` {#usearrayt}

Operações reativas em arrays sem setState manual:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

O array atual é `value` (não `items`). Retorna:

| Membro | Efeito |
| ------ | ------ |
| `value` | Array atual |
| `setValue(items)` | Substitui todo o array |
| `push(item)` | Adiciona ao final |
| `pushMany(items)` | Adiciona vários itens ao final |
| `remove(itemOrPredicate)` | Remove o primeiro valor ou predicado correspondente |
| `removeAt(index)` | Remove no índice |
| `removeWhere(pred)` | Remove todos que correspondem ao predicado |
| `updateAt(index, item)` | Substitui no índice |
| `updateAtPartial(index, partial)` | Mescla objeto parcial no índice |
| `updateWhere(pred, update)` | Atualiza todos que correspondem ao predicado |
| `insertAt(index, item)` | Insere no índice |
| `move(from, to)` | Reordena |
| `swap(a, b)` | Troca dois índices |
| `clear()` | Redefine para `[]` |
| `reset()` | Redefine para o valor inicial |
| `reverse()` / `sort(cmp?)` | Reordena no local |

Além disso, inclui auxiliares sem mutação (`filter`, `find`, `findIndex`, `includes`) e
leituras computadas (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Estado assíncrono seguro quanto ao ciclo de vida — lida com desmontagem durante a busca.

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

Retorna `{ data, loading, error, execute, reset, setData, setError }`.
Opções: `{ initialData, immediate, onSuccess, onError }`. Se o componente
for desmontado antes da resolução, o estado nunca é atualizado (sem avisos de vazamento). Para uma
variante fire-and-forget sem rastreamento de dados, consulte `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` que ignora a primeira renderização — útil para "reagir à
mudança de prop, mas não à montagem inicial":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Espelhos reativos de armazenamento. Ambos retornam um objeto (não uma tupla `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` retorna `{ state, setState, remove, hasValue }` e
sobrevive a recarregamentos dentro da sessão da aba. `useCookies(key, initialState,
options)` retorna `{ state, setState, setField, resetState }` — ele gerencia
uma única chave de cookie, não uma lista. Faz par com `useLocalStorage` (reexportado
de `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Sincroniza a **configuração de tema** (preset / modo / cor primária / direção /
densidade / contraste) com parâmetros de consulta da URL — para links compartilháveis de demonstração/pré-visualização. Não é um hook genérico de estado de consulta orientado por esquema.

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

Os botões Voltar e Avançar do navegador atualizam `configFromUrl`. Para espelhar edições feitas por um
painel de configurações, passe `{ syncToUrl: true, values: currentSettings }`. Um
link compartilhado recebido tem precedência na montagem. As alterações preservam outros
parâmetros de consulta, o fragmento da URL e o estado do histórico do roteador.

Parâmetros reconhecidos: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (renomeie via opção `paramNames`). Para estado de consulta tipado
arbitrário, faça o parse de `URLSearchParams` manualmente ou use um loader do roteador.

## Temporizadores e ciclo de vida {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` faz a contagem regressiva até um
timestamp específico, atualizando a cada segundo e retornando strings de dois dígitos.
`useCountdownSeconds(n)` é uma contagem regressiva iniciada manualmente (ideal para temporizadores de
reenvio de OTP) — ele permanece em `n` até você chamar `start()`.

### `useThrottle<T>` {#usethrottlet}

Limita a taxa de atualização de um valor que muda rapidamente para no máximo uma atualização por `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Difere de debounce — o throttle emite a borda inicial e, em seguida, no
máximo uma atualização por janela.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` reativo. Retorna um objeto, não um booleano simples:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Escuta os eventos `online` + `offline` (seguro para SSR via
`useSyncExternalStore`).

## Layout e dimensionamento {#layout--sizing}

### `useClientRect` {#useclientrect}

Retângulo delimitador e dimensões de rolagem. O hook fornece a ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Os valores têm padrão `0` (nunca nulos) e são atualizados ao redimensionar ou rolar.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Com debounce interno (100 ms por padrão) para evitar excesso de renderizações e
expõe booleanos de breakpoint alinhados ao MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` retorna a rolagem `x` / `y` (não `scrollX` / `scrollY`)
mais direção e flags de borda. `useScrollOffsetTop(defaultValue)` retorna
`{ offsetTop, elementRef }` — anexe `elementRef` para rastrear o deslocamento de um elemento
em vez de um valor fixo em pixels.

### `useBackToTop` {#usebacktotop}

Retorna o estado de visibilidade mais um manipulador de rolagem para o topo. O limite é um
argumento posicional — uma string `'NN%'` (progresso da rolagem) ou um número em pixels
(distância a partir do final); o padrão é `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Visibilidade e foco {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

O hook retorna o callback `ref` para anexar (ele não recebe uma ref como argumento):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Retorna `{ ref, entry, isIntersecting, disconnect }`. Base para
padrões de carregamento preguiçoso (lazy loading).

### `useInfiniteScroll` {#useinfinitescroll}

Recebe uma função de busca de página (não uma configuração `hasMore`/`onLoadMore`) e
gerencia o estado de paginação por conta própria:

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

A função de busca retorna `{ items, pageInfo: { hasNextPage, endCursor } }`;
o hook achata as páginas em `items` e carrega automaticamente quando `sentinelRef`
entra em interseção. Use com moderação — a paginação é mais amigável do que a rolagem
infinita para a maioria das aplicações.

### `useFocusTrap` {#usefocustrap}

O hook retorna `{ ref, focusFirst, focusLast }` — desestruture `ref`.
A opção de ativação é `enabled` (não `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Mantém a navegação por Tab presa dentro do contêiner (opções: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Os componentes de modal / drawer /
dialog usam isso internamente.

### `useKeyboardShortcut` {#usekeyboardshortcut}

O atalho é um objeto descritor `{ key, ctrl?, shift?, alt?, meta? }`
(um por chamada), não uma string `'cmd+k'` ou um array:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` corresponde a Ctrl ou Cmd. Defina `ignoreInputs: true` para suprimir
o atalho enquanto o foco estiver em um input / textarea / contenteditable
(desativado por padrão); `enabled` alterna o listener completamente.

## Interação {#interaction}

### `useDoubleClick` {#usedoubleclick}

Distingue clique simples de clique duplo (atraso integrado para que cliques
simples só disparem após a janela de clique duplo). As opções são `click`,
`doubleClick`, `timeout`; o hook retorna um único manipulador de clique:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Dispara uma consulta sob demanda em vez de na montagem. Passe uma função de consulta;
chame `query(variables)` para executá-la:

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

Retorna `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` com opções de
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (do Prism) {#usemutation-prisms}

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

O `useMutation` do Prism retorna `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — faça atualizações otimistas em `onMutate` e reverta
em `onError` (não há opções separadas de `optimistic`/`rollback`).

Para mutações RPC, prefira o `useMutation` de
`@omnitron-dev/netron-react` — ele se integra ao cache.
A versão do Prism é para operações não RPC.

### `usePopoverHover` {#usepopoverhover}

Estado de abertura de popover gerenciado por hover. Retorna a ref do gatilho + manipuladores de abertura/fechamento
+ elemento âncora (sem pacotes `triggerProps` / `popoverProps`):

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

Retorna `{ visible, toggle, show, hide, type }` (estado + auxiliares, não um
botão pronto). Conecte `type` e `toggle` ao seu próprio adorno:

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

`useLayoutEffect` no cliente; `useEffect` no servidor — evita
avisos de SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Use sempre que seu efeito precisar de execução síncrona pós-renderização
e você utilizar SSR.

## Hooks usados internamente por componentes {#hooks-used-internally-by-components}

Estes são expostos, mas normalmente consumidos por meio do componente
correspondente:

| Hook | Componente / área |
| ---- | --------- |
| `useMenu` | `<Menu>` (de `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — apenas abertura e índice; o componente controla seu próprio zoom |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (de `/core`) |
| `useSettingsStore` | configurações / modo de tema / densidade (de `/state`) |
| `useLayoutContext` | layouts (de `/layouts`) |

`useCarousel` está deliberadamente ausente dessa tabela. Ele exporta
o estado do carrossel — índice, limites, reprodução automática — para um slider que você mesmo
renderiza, e **não** controla `<Carousel>`: esse componente mantém
sua própria cópia do mesmo estado e não aceita props controladas, portanto nada
que você faça com o hook pode movê-lo. Use um ou outro.

O modo escuro é controlado por meio de `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — não há um hook `useColorMode`. `<ConfirmDialog>` e
`<CommandPalette>` existem apenas como componentes (sem hook `use*` complementar).

## Padrões de composição {#composition-patterns}

Os hooks se compõem livremente:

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

## Também exportados {#also-exported}

Outros hooks exportados de `@omnitron-dev/prism/hooks` estão listados abaixo com
suas assinaturas para que cada hook exportado possa ser encontrado diretamente.

### Estado {#state}

| Hook | Assinatura | O que faz |
| ---- | ---------- | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Um booleano com `setTrue` / `setFalse` / `toggle`, para o estado de abrir e fechar que todo diálogo precisa |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` com atualizações parciais, como o de um componente de classe |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Estado de seleção múltipla — selecionar, desmarcar, alternar, selecionar tudo |
| `usePrevious` | `<T>(value: T): T \| undefined` | O valor da renderização anterior |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Copia com uma flag `copied` que é redefinida automaticamente |

### Temporizadores e ciclo de vida {#timers-and-lifecycle}

| Hook | Assinatura | O que faz |
| ---- | ---------- | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Contagem regressiva a partir de uma duração; veja também `useCountdownDate` / `useCountdownSeconds` acima |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` que sobrevive a um callback em mudança e é limpo na desmontagem |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Aplica debounce a um valor reativo e emite somente após `delay` ms sem alterações |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Aplica debounce à chamada, enquanto `useDebounce` aplica ao valor |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | A contraparte de callback do `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` que sobrevive a um callback em mudança; **`null` o pausa** em vez de exigir um hook condicional |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Adiciona um listener e o remove na desmontagem, tipado pelo nome do evento |
| `useIsClient` | `(): UseIsClientReturn` | Falso durante SSR e na primeira renderização, verdadeiro depois — a proteção de hidratação |
| `useMounted` | `(): UseMountedReturn` | Se o componente ainda está montado — para proteger conclusões assíncronas |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` que ignora a primeira renderização |

### Layout e dimensionamento {#layout-and-sizing}

| Hook | Assinatura | O que faz |
| ---- | ---------- | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | O breakpoint atual como um único valor |
| `useBreakpoints` | `(): UseBreakpointsReturn` | O estado de todos os breakpoints de uma vez — use quando um componente ramificar em vários |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | O mesmo, como um conjunto de booleanos para ramificação |
| `useMediaQuery` | `(query: string): boolean` | Uma media query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Uma media query com seu estado de correspondência detalhado |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Bloqueia a rolagem do body — o que um modal precisa |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` mais a indicação de se o botão deve ser exibido |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Dimensões de várias imagens de uma só vez |

### Ponteiro e teclado {#pointer-and-keyboard}

| Hook | Assinatura | O que faz |
| ---- | ---------- | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Dispara quando um clique ocorre fora da ref retornada |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Âncora + estado aberto para um popover, sem um componente |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Enter, sobre `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Escape, sobre `useKeyboardShortcut` |

Os hooks citados em outras páginas — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — são exportados de `/components`,
`/core`, `/layouts` e `/state` em vez de `/hooks`, motivo pelo qual não
constam nesta lista.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — componentes pareados
  com esses hooks
- [Formulários](./forms.md) — hooks usados em padrões de formulário
- [Hooks de netron-react](../netron/react.md) — hooks específicos de RPC
  (use esses, e não os desta página, para buscar dados de um backend Titan)
