---
sidebar_position: 6
id: "ru/frontend/prism/hooks-catalog"
slug: "/ru/docs/frontend/prism/hooks-catalog"
title: "Каталог хуков"
description: "55 React-хуков, экспортируемых из @omnitron-dev/prism/hooks."
locale: "ru"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# Каталог хуков {#hooks-catalog}

`@omnitron-dev/prism/hooks` содержит хуки, которые используются компонентами
внутри библиотеки и доступны для вашего кода. Все они безопасны для SSR
благодаря `useIsomorphicLayoutEffect` там, где это необходимо.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Состояние и данные {#state--data}

### `useArray<T>` {#usearrayt}

Реактивные операции над массивом без ручного вызова setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Текущий массив хранится в `value` (а не в `items`). Возвращаемые поля и методы:

| Поле / метод | Действие |
| ------ | ------ |
| `value` | Текущий массив |
| `setValue(items)` | Заменить весь массив целиком |
| `push(item)` | Добавить элемент в конец |
| `pushMany(items)` | Добавить несколько элементов в конец |
| `remove(itemOrPredicate)` | Удалить первый элемент, совпадающий со значением или предикатом |
| `removeAt(index)` | Удалить элемент по индексу |
| `removeWhere(pred)` | Удалить все элементы, удовлетворяющие предикату |
| `updateAt(index, item)` | Заменить элемент по индексу |
| `updateAtPartial(index, partial)` | Объединить частичное обновление по индексу |
| `updateWhere(pred, update)` | Обновить все элементы, удовлетворяющие предикату |
| `insertAt(index, item)` | Вставить элемент по индексу |
| `move(from, to)` | Переместить элемент |
| `swap(a, b)` | Поменять местами два индекса |
| `clear()` | Сбросить в `[]` |
| `reset()` | Сбросить к исходному значению |
| `reverse()` / `sort(cmp?)` | Изменить порядок на месте |

Кроме того, доступны немутирующие вспомогательные методы (`filter`, `find`, `findIndex`, `includes`) и вычисляемые свойства (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Асинхронное состояние с учётом жизненного цикла — корректно обрабатывает размонтирование во время запроса.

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

Возвращает `{ data, loading, error, execute, reset, setData, setError }`.
Параметры: `{ initialData, immediate, onSuccess, onError }`. При размонтировании
до завершения промиса состояние не обновляется (предупреждений об утечках памяти нет).
Для варианта без отслеживания данных (в стиле «запустил и забыл») используйте `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, пропускающий первый рендер — удобно, когда нужно «реагировать
на изменение пропсов, но не на первичное монтирование»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивные обёртки над хранилищем. Оба хука возвращают объект (а не кортеж `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` возвращает `{ state, setState, remove, hasValue }` и
сохраняет данные при перезагрузке страницы в рамках сессии вкладки. `useCookies(key, initialState,
options)` возвращает `{ state, setState, setField, resetState }` — этот хук управляет
одним ключом cookie, а не списком. Он дополняет `useLocalStorage` (реэкспортируется
из `@omnitron-dev/prism/hooks`), который возвращает кортеж `[value, setValue, removeValue]`,
а не объект.

### `useConfigFromQuery` {#useconfigfromquery}

Синхронизирует **конфигурацию темы** (preset / mode / primary / direction /
density / contrast) с query-параметрами URL — это удобно для ссылок на демо
и предпросмотр, которыми можно делиться. Это не универсальный хук для работы со
схемой состояния в query-параметрах.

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

Кнопки браузера «Назад» и «Вперёд» обновляют `configFromUrl`. Чтобы отражать
изменения, сделанные в панели настроек, передайте `{ syncToUrl: true, values: currentSettings }`.
Входящая ссылка при монтировании имеет приоритет. При изменениях сохраняются
остальные query-параметры, фрагмент URL и состояние истории маршрутизатора.

Распознаваемые параметры: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (переименовать их можно с помощью параметра `paramNames`). Для произвольного
типизированного состояния в query-параметрах разбирайте `URLSearchParams` вручную
или используйте загрузчик маршрутизатора.

## Таймеры и жизненный цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` принимает экземпляр `Date` (по умолчанию
`placeholder: '- -'`), обновляется каждую секунду и возвращает двузначные строки.
`useCountdownSeconds(n)` — это обратный отсчёт с ручным запуском (отлично подходит для
таймеров повторной отправки одноразового кода): значение остаётся равным `n`, пока вы не вызовете `start()`.

### `useThrottle<T>` {#usethrottlet}

Ограничивает частоту обновления быстро меняющегося значения не более чем до одного раза за `ms` мс (необязательный 3-й аргумент `{ leading?: boolean; trailing?: boolean }`, по умолчанию оба значения равны `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Отличается от debounce тем, что throttle сначала срабатывает на переднем фронте, а затем не чаще одного раза за временное окно.

### `useOnlineStatus` {#useonlinestatus}

Реактивное свойство `navigator.onLine`. Возвращает объект, а не простое булево значение:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Отслеживает события `online` и `offline` (безопасно для SSR благодаря `useSyncExternalStore`).

## Макет и размеры {#layout--sizing}

### `useClientRect` {#useclientrect}

Ограничивающий прямоугольник и размеры прокрутки. Хук сам возвращает ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значения по умолчанию равны `0` (никогда не null) и обновляются при изменении размера окна или прокрутке. Также принимает
необязательные аргументы `(inputRef?, eventType?)` и возвращает `scrollWidth`,
`scrollHeight` и `update`.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Основан на `useSyncExternalStore` для согласованных снимков при SSR и гидратации
(по умолчанию `initialWidth` равен `1200`, `initialHeight` равен `800`), с внутренним
debounce (`100` мс по умолчанию) для защиты от лишних перерисовок; принимает необязательный объект
`{ breakpoints?, debounce?, initialWidth?, initialHeight? }` и предоставляет
булевы флаги брейкпоинтов в стиле MUI (`isTablet: 600–899px`, `isDesktop: >= 900px`,
`isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` возвращает координаты прокрутки `x` / `y` (а не `scrollX` / `scrollY`),
а также направление и флаги достижения краёв. `useScrollOffsetTop(defaultValue)` возвращает
`{ offsetTop, elementRef }` — привяжите `elementRef`, чтобы отслеживать смещение элемента
вместо фиксированного значения в пикселях.

### `useBackToTop` {#usebacktotop}

Возвращает состояние видимости и обработчик прокрутки наверх (`{ isVisible, onBackToTop,
setIsVisible, value, type }`). Порог передаётся позиционным аргументом — в виде строки
`'NN%'` (прогресс прокрутки) или числа пикселей (расстояние от нижнего края); по умолчанию
`'90%'`, а необязательный 2-й аргумент `debounce` по умолчанию равен `false`:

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

## Видимость и фокус {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Хук возвращает колбэк `ref` для привязки к элементу (он не принимает ref аргументом):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Возвращает `{ ref, entry, isIntersecting, disconnect }`. Базовый примитив для
паттернов отложенной загрузки.

### `useInfiniteScroll` {#useinfinitescroll}

Принимает функцию загрузки страницы (а не конфигурацию `hasMore`/`onLoadMore`) и
сам управляет состоянием пагинации:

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

Функция загрузки возвращает `{ items, pageInfo: { hasNextPage, endCursor } }`;
хук объединяет страницы в плоский список `items` (а также возвращает `pages`, `error`,
`isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`,
`appendItems`, `removeItem` и `updateItem`) и автоматически загружает следующую порцию при
появлении `sentinelRef` в области видимости. Используйте умеренно — для большинства приложений
классическая пагинация удобнее бесконечной прокрутки.

### `useFocusTrap` {#usefocustrap}

Хук возвращает `{ ref, focusFirst, focusLast }` — извлеките `ref` деструктуризацией.
Параметр активации называется `enabled` (а не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Удерживает навигацию клавишей Tab внутри контейнера (параметры: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненты модальных окон,
выдвижных панелей и диалогов используют этот хук внутри себя.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Сочетание клавиш задаётся объектом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }`
(по одному на вызов), а не строкой `'cmd+k'` или массивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` соответствует нажатию Ctrl или Cmd. Укажите `ignoreInputs: true`, чтобы
подавлять сочетание клавиш, пока фокус находится в input / textarea / contenteditable
(по умолчанию отключено); `enabled` полностью включает или отключает обработчик.

## Взаимодействие {#interaction}

### `useDoubleClick` {#usedoubleclick}

Разделяет одиночный и двойной клик (встроенная задержка гарантирует, что одиночный клик
сработает только по истечении окна ожидания двойного клика). Параметры: `click`,
`doubleClick`, `timeout`; хук возвращает единый обработчик клика:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Запускает запрос по требованию, а не при монтировании. Передайте функцию запроса
и вызовите `query(variables)` для его выполнения:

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

Возвращает `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` с необязательными параметрами
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (из Prism) {#usemutation-prisms}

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

Хук `useMutation` из Prism возвращает `{ mutate, mutateAsync, status, isLoading,
isSuccess, isError, isIdle, data, error, reset }` и принимает `onMutate`,
`onSuccess`, `onError`, `onSettled`, `retry` и `retryDelay` — выполняйте оптимистичные
обновления в `onMutate`, а откат в `onError` (отдельных параметров `optimistic`/`rollback` нет).

Для RPC-мутаций предпочтительнее использовать `useMutation` из
`@omnitron-dev/netron-react` — он интегрируется с кэшем.
Версия из Prism предназначена для операций, не связанных с RPC.

### `usePopoverHover` {#usepopoverhover}

Управление состоянием открытия всплывающего блока при наведении курсора. Возвращает ref триггера,
обработчики открытия/закрытия и элемент-якорь (без готовых наборов пропсов `triggerProps` / `popoverProps`):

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

Возвращает `{ visible, toggle, show, hide, type }` (состояние и вспомогательные функции,
а не готовую кнопку). Передайте `type` и `toggle` в собственный элемент поля ввода:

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

## SSR и изоморфизм {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

`useLayoutEffect` на клиенте и `useEffect` на сервере — позволяет избежать
предупреждений SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Используйте этот хук всякий раз, когда вашему эффекту требуется синхронное выполнение
после рендера при использовании SSR.

## Хуки, используемые компонентами внутри {#hooks-used-internally-by-components}

Эти хуки экспортируются наружу, но обычно используются через соответствующий
компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (из `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — только состояние открытия и индекс; масштабированием управляет сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (из `/core`) |
| `useSettingsStore` | настройки / режим темы / плотность (из `/state`) |
| `useLayoutContext` | макеты (из `/layouts`) |

Хук `useCarousel` намеренно отсутствует в этой таблице. Он экспортирует
состояние карусели — индекс, границы, автопрокрутку — для слайдера, который вы
рендерите самостоятельно, и **не** управляет компонентом `<Carousel>`: этот компонент хранит
собственную копию того же состояния и не принимает управляемых пропсов, поэтому никакие
действия с хуком на него не повлияют. Используйте либо одно, либо другое.

Тёмная тема управляется через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — отдельного хука `useColorMode` нет. `<ConfirmDialog>` и
`<CommandPalette>` существуют только в виде компонентов (без сопутствующего хука `use*`).

## Паттерны композиции {#composition-patterns}

Хуки свободно комбинируются:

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

## Также экспортируются {#also-exported}

Ниже приведены остальные хуки, экспортируемые из `@omnitron-dev/prism/hooks`,
вместе с их сигнатурами, чтобы вы могли найти любой экспортируемый хук напрямую.

### Состояние {#state}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Возвращает `{ value, onTrue, onFalse, onToggle, setValue }` для состояния открытия/закрытия |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` с частичными обновлениями, как в классовых компонентах |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Состояние множественного выбора — выбрать, снять выбор, переключить, выбрать всё |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значение с предыдущего рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Возвращает `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`; `state` сбрасывается в `'idle'` по истечении `resetTimeout` |

### Таймеры и жизненный цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Обратный отсчёт от заданной длительности; см. также `useCountdownDate` / `useCountdownSeconds` выше |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, устойчивый к изменению колбэка, очищающийся при размонтировании и возвращающий `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Применяет debounce к реактивному значению и обновляет его только после `delay` мс тишины |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Возвращает `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Возвращает функцию обратного вызова с троттлингом (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, устойчивый к изменению колбэка; **`null` ставит его на паузу**, избавляя от необходимости использовать условный хук |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Добавляет обработчик события и удаляет его при размонтировании, с типизацией по имени события |
| `useIsClient` | `(): UseIsClientReturn` | `false` во время SSR и первого рендера, `true` после — защита для гидратации |
| `useMounted` | `(): { isMounted: () => boolean }` | Возвращает колбэк `{ isMounted }` для проверки завершения асинхронных операций (не просто логическое значение) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, пропускающий первый рендер |

### Макет и размеры {#layout-and-sizing}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Текущий брейкпоинт в виде одного значения |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Состояние всех брейкпоинтов сразу — используйте, когда ветвление компонента зависит от нескольких брейкпоинтов |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | То же самое, в виде набора логических флагов для ветвления |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | Хук медиа-запросов MUI |
| `useResponsiveQuery` | `(query: string): boolean` | Построен на базе `useSyncExternalStore` (`false` во время SSR), возвращает чистое значение `boolean` через `window.matchMedia(query)` и не требует контекста темы MUI |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокирует прокрутку `body` — то, что нужно для модального окна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop`, а также флаг отображения кнопки |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Размеры сразу нескольких изображений |

### Указатель и клавиатура {#pointer-and-keyboard}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Срабатывает при клике вне возвращаемого (или переданного в `providedRef`) элемента |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Привязка и состояние открытия для всплывающего окна без готового компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавиша Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавиша Escape поверх `useKeyboardShortcut` |

Хуки, упомянутые на других страницах — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore`, — экспортируются из `/components`,
`/core`, `/layouts` и `/state`, а не из `/hooks`, поэтому они не включены
в этот список.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, работающие
  в паре с этими хуками
- [Формы](./forms.md) — хуки, используемые в паттернах форм
- [Хуки netron-react](../netron/react.md) — специфичные для RPC хуки
  (для получения данных с бэкенда Titan используйте именно их, а не хуки из этого раздела)
