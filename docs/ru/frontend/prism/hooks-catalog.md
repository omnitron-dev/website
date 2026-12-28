---
sidebar_position: 6
id: "ru/frontend/prism/hooks-catalog"
slug: "/ru/docs/frontend/prism/hooks-catalog"
title: "Каталог хуков"
description: "55 React-хуков, экспортируемых из @omnitron-dev/prism/hooks."
locale: "ru"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Каталог хуков {#hooks-catalog}

`@omnitron-dev/prism/hooks` поставляет хуки, используемые компонентами
внутри и открытые для вашего кода. Все они безопасны для SSR благодаря
`useIsomorphicLayoutEffect` там, где это необходимо.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Состояние и данные {#state--data}

### `useArray<T>` {#usearrayt}

Реактивные операции с массивом без ручного вызова `setState`:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Текущий массив находится в `value` (а не в `items`). Возвращает:

| Элемент | Эффект |
| ------ | ------ |
| `value` | Текущий массив |
| `setValue(items)` | Полностью заменяет массив |
| `push(item)` | Добавляет элемент в конец |
| `pushMany(items)` | Добавляет несколько элементов в конец |
| `remove(itemOrPredicate)` | Удаляет первый совпадающий элемент или элемент по предикату |
| `removeAt(index)` | Удаляет элемент по индексу |
| `removeWhere(pred)` | Удаляет все элементы, соответствующие предикату |
| `updateAt(index, item)` | Заменяет элемент по индексу |
| `updateAtPartial(index, partial)` | Объединяет частичное обновление по индексу |
| `updateWhere(pred, update)` | Обновляет все элементы, соответствующие предикату |
| `insertAt(index, item)` | Вставляет элемент по индексу |
| `move(from, to)` | Меняет порядок перемещением |
| `swap(a, b)` | Меняет местами два индекса |
| `clear()` | Сбрасывает в `[]` |
| `reset()` | Сбрасывает к начальному значению |
| `reverse()` / `sort(cmp?)` | Изменяет порядок на месте |

Плюс немутирующие вспомогательные методы (`filter`, `find`, `findIndex`, `includes`)
и вычисляемые свойства (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Безопасное по жизненному циклу асинхронное состояние — корректно обрабатывает размонтирование во время запроса.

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
Опции: `{ initialData, immediate, onSuccess, onError }`. При размонтировании
до завершения запроса состояние никогда не обновляется (без предупреждений об утечке).
Для варианта без отслеживания данных («запустил и забыл») см. `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, пропускающий первый рендер — полезно для сценария «реагировать на
изменение пропсов, но не на первоначальное монтирование»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивные зеркала хранилища. Оба возвращают объект (а не кортеж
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

`useSessionStorage` возвращает `{ state, setState, remove, hasValue }` и
сохраняется при перезагрузках в пределах сессии вкладки. `useCookies(key, initialState,
options)` возвращает `{ state, setState, setField, resetState }` — он управляет
одним ключом cookie, а не списком. Работает в паре с `useLocalStorage` (реэкспортируется
из `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Синхронизирует **конфигурацию темы** (preset / mode / primary / direction /
density / contrast) с query-параметрами URL — для демо- и превью-ссылок,
которыми можно делиться. Это не универсальный хук для управления произвольным состоянием в query по схеме.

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

Кнопки браузера «Назад» и «Вперёд» обновляют `configFromUrl`. Чтобы отражать изменения,
сделанные на панели настроек, передайте `{ syncToUrl: true, values: currentSettings }`.
Входящая общая ссылка имеет приоритет при монтировании. Изменения сохраняют остальные
query-параметры, фрагмент URL и состояние истории маршрутизатора.

Распознаваемые параметры: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (переименовываются через опцию `paramNames`). Для произвольного типизированного
состояния в query-параметрах разбирайте `URLSearchParams` самостоятельно или используйте загрузчик маршрутизатора.

## Таймеры и жизненный цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` отсчитывает время до указанной
временной метки, обновляясь каждую секунду и возвращая двузначные строки.
`useCountdownSeconds(n)` — это таймер обратного отсчёта с ручным запуском (идеально для
таймеров повторной отправки OTP): он остаётся на `n`, пока вы не вызовете `start()`.

### `useThrottle<T>` {#usethrottlet}

Ограничивает частоту обновления быстро меняющегося значения до не более одного раза за `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Отличается от debounce — throttle выдаёт значение по переднему фронту, а затем
не чаще одного раза за временное окно.

### `useOnlineStatus` {#useonlinestatus}

Реактивный `navigator.onLine`. Возвращает объект, а не просто булево значение:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Слушает события `online` и `offline` (безопасно для SSR благодаря
`useSyncExternalStore`).

## Макет и размеры {#layout--sizing}

### `useClientRect` {#useclientrect}

Ограничивающий прямоугольник + размеры прокрутки. Хук сам предоставляет `ref`:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Значения по умолчанию равны `0` (никогда не `null`) и обновляются при изменении размера / прокрутке.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Внутри применяется debounce (по умолчанию 100 мс), чтобы избежать лишних перерендеров,
а также предоставляются булевы флаги брейкпоинтов, согласованные с MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` возвращает координаты прокрутки `x` / `y` (не `scrollX` / `scrollY`),
а также направление и флаги краёв. `useScrollOffsetTop(defaultValue)` возвращает
`{ offsetTop, elementRef }` — привяжите `elementRef`, чтобы отслеживать смещение элемента
вместо фиксированного значения в пикселях.

### `useBackToTop` {#usebacktotop}

Возвращает состояние видимости + обработчик прокрутки наверх. Порог передаётся
позиционным аргументом — строкой `'NN%'` (прогресс прокрутки) или числом в пикселях
(расстояние от низа); по умолчанию `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Видимость и фокус {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Хук возвращает колбэк `ref` для привязки (он не принимает `ref` в качестве аргумента):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Возвращает `{ ref, entry, isIntersecting, disconnect }`. Основа для
паттернов ленивой загрузки.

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
хук объединяет страницы в плоский массив `items` и автоматически подгружает данные, когда
`sentinelRef` пересекает область видимости. Используйте умеренно — для большинства приложений
обычная пагинация удобнее бесконечной прокрутки.

### `useFocusTrap` {#usefocustrap}

Хук возвращает `{ ref, focusFirst, focusLast }` — деструктурируйте `ref`.
Опция активации называется `enabled` (не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Удерживает навигацию по Tab внутри контейнера (опции: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Компоненты modal / drawer /
dialog используют этот хук внутри.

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

`ctrl: true` срабатывает как на Ctrl, так и на Cmd. Установите `ignoreInputs: true`, чтобы
подавлять срабатывание, пока фокус находится в input / textarea / contenteditable
(по умолчанию выключено); `enabled` включает или отключает слушатель целиком.

## Взаимодействие {#interaction}

### `useDoubleClick` {#usedoubleclick}

Различает одиночный и двойной клик (встроенная задержка, благодаря которой одиночный
клик срабатывает только по истечении окна двойного клика). Опции — `click`,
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

Запускает запрос по требованию, а не при монтировании. Передайте функцию запроса;
вызовите `query(variables)`, чтобы выполнить его:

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
isFetching, isRefetching, query, refetch, reset, setData }` с опциональными
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (в Prism) {#usemutation-prisms}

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

`useMutation` из Prism возвращает `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — выполняйте оптимистичные обновления в `onMutate` и
откатывайте их в `onError` (отдельных опций `optimistic`/`rollback` нет).

Для RPC-мутаций предпочтительнее использовать `useMutation` из
`@omnitron-dev/netron-react` — он интегрируется с кешем.
Версия из Prism предназначена для не-RPC-операций.

### `usePopoverHover` {#usepopoverhover}

Состояние открытия поповера, управляемое наведением курсора. Возвращает `ref` триггера +
обработчики открытия/закрытия + элемент якоря (без наборов `triggerProps` / `popoverProps`):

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

Возвращает `{ visible, toggle, show, hide, type }` (состояние и хелперы, а не
готовую кнопку). Подключите `type` и `toggle` к собственному элементу управления:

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

Используйте всякий раз, когда вашему эффекту требуется синхронное выполнение после рендера
при наличии SSR.

## Хуки, используемые компонентами внутри {#hooks-used-internally-by-components}

Эти хуки экспортируются, но обычно используются через соответствующий
компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (из `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — только открытие и индекс; масштабом управляет сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (из `/core`) |
| `useSettingsStore` | настройки / режим темы / плотность (из `/state`) |
| `useLayoutContext` | макеты (из `/layouts`) |

`useCarousel` намеренно отсутствует в этой таблице. Он экспортирует
состояние карусели — индекс, границы, автопрокрутку — для слайдера, который вы рендерите
самостоятельно, и **не** управляет `<Carousel>`: этот компонент хранит
собственную копию того же состояния и не принимает контролируемых пропсов, поэтому ничто
из того, что вы делаете с хуком, не сможет сдвинуть его. Используйте либо одно, либо другое.

Тёмный режим управляется через `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — хука `useColorMode` не существует. `<ConfirmDialog>` и
`<CommandPalette>` представлены только компонентами (без парного `use*`-хука).

## Паттерны композиции {#composition-patterns}

Хуки свободно комбинируются между собой:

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

Ниже перечислены остальные хуки, экспортируемые из `@omnitron-dev/prism/hooks`, с
их сигнатурами, чтобы вы могли напрямую найти любой экспортируемый хук.

### Состояние {#state}

| Хук | Сигнатура | Что делает |
| --- | --------- | ---------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Логическое значение с методами `setTrue` / `setFalse` / `toggle` — для состояния «открыто/закрыто», которое нужно каждому диалогу |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` с частичным обновлением, как в классовых компонентах |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Состояние множественного выбора — выбор, снятие выбора, переключение, выбор всех элементов |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значение из предыдущего рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Копирование с флагом `copied`, который сбрасывается автоматически |

### Таймеры и жизненный цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Что делает |
| --- | --------- | ---------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Обратный отсчёт от заданной длительности; см. также `useCountdownDate` / `useCountdownSeconds` выше |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, который сохраняет работу при смене колбэка и очищается при размонтировании |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Выполняет debounce реактивного значения и обновляет его только после `delay` мс затишья |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Выполняет debounce вызова функции, тогда как `useDebounce` работает со значением |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Аналог `useThrottle` для колбэков |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, который сохраняет работу при смене колбэка; **`null` ставит его на паузу**, избавляя от необходимости вызывать хук по условию |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Добавляет обработчик события и удаляет его при размонтировании, с типизацией по имени события |
| `useIsClient` | `(): UseIsClientReturn` | Возвращает false при SSR и первом рендере, а затем true — защита при гидратации |
| `useMounted` | `(): UseMountedReturn` | Показывает, смонтирован ли ещё компонент — для защиты при завершении асинхронных операций |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, который пропускает первый рендер |

### Макет и размеры {#layout-and-sizing}

| Хук | Сигнатура | Что делает |
| --- | --------- | ---------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Текущая контрольная точка (breakpoint) в виде одного значения |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Состояние всех контрольных точек сразу — используйте, когда логика компонента зависит от нескольких из них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | То же самое в виде набора логических флагов для ветвления |
| `useMediaQuery` | `(query: string): boolean` | Один медиа-запрос |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Медиа-запрос с развёрнутым состоянием совпадения |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокирует прокрутку body — то, что нужно для модального окна |
| `useScrollToTop` | `(options?: { threshold?: number })` | Функция `scrollToTop` и флаг, нужно ли показывать кнопку |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Размеры сразу нескольких изображений |

### Указатель и клавиатура {#pointer-and-keyboard}

| Хук | Сигнатура | Что делает |
| --- | --------- | ---------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Срабатывает при клике за пределами возвращаемого ref |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Привязка к элементу-якорю и состояние открытия для всплывающего окна (popover) без отдельного компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Нажатие Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Нажатие Escape поверх `useKeyboardShortcut` |

Хуки, упоминаемые на других страницах — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — экспортируются из `/components`,
`/core`, `/layouts` и `/state`, а не из `/hooks`, поэтому они
отсутствуют в этом списке.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, работающие в паре
  с этими хуками
- [Формы](./forms.md) — хуки, используемые в паттернах работы с формами
- [Хуки netron-react](../netron/react.md) — хуки для работы с RPC
  (для получения данных с бэкенда Titan используйте их, а не эти)
