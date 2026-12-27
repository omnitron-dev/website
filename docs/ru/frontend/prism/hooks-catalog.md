---
sidebar_position: 6
id: "ru/frontend/prism/hooks-catalog"
slug: "/ru/docs/frontend/prism/hooks-catalog"
title: "Каталог хуков"
description: "48 React-хуков, экспортируемых из @omnitron-dev/prism/hooks."
locale: "ru"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Каталог хуков {#hooks-catalog}

В `@omnitron-dev/prism/hooks` собраны хуки, которые используются компонентами внутри библиотеки и доступны для вашего кода. Все они безопасны для SSR благодаря использованию `useIsomorphicLayoutEffect` там, где это необходимо.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Состояние и данные {#state--data}

### `useArray<T>` {#usearrayt}

Реактивные операции с массивами без ручного вызова setState:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Текущий массив доступен как `value` (не `items`). Возвращает:

| Элемент | Действие |
| ------ | ------ |
| `value` | Текущий массив |
| `setValue(items)` | Заменить весь массив |
| `push(item)` | Добавить элемент в конец |
| `pushMany(items)` | Добавить несколько элементов в конец |
| `remove(itemOrPredicate)` | Удалить первый совпадающий элемент или элемент, удовлетворяющий предикату |
| `removeAt(index)` | Удалить по индексу |
| `removeWhere(pred)` | Удалить все элементы, удовлетворяющие предикату |
| `updateAt(index, item)` | Заменить элемент по индексу |
| `updateAtPartial(index, partial)` | Объединить с частичным объектом по индексу |
| `updateWhere(pred, update)` | Обновить все элементы, удовлетворяющие предикату |
| `insertAt(index, item)` | Вставить по индексу |
| `move(from, to)` | Переместить элемент |
| `swap(a, b)` | Поменять местами два индекса |
| `clear()` | Сбросить в `[]` |
| `reset()` | Сбросить к исходному значению |
| `reverse()` / `sort(cmp?)` | Изменить порядок на месте |

А также немутирующие вспомогательные методы (`filter`, `find`, `findIndex`, `includes`) и вычисляемые свойства (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Асинхронное состояние, безопасное относительно жизненного цикла — корректно обрабатывает размонтирование во время загрузки.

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

Возвращает `{ data, loading, error, execute, reset, setData, setError }`. Опции: `{ initialData, immediate, onSuccess, onError }`. При размонтировании до завершения запроса состояние не обновляется (без предупреждений об утечке памяти). Для варианта «запустил и забыл» без отслеживания данных используйте `useAsyncFn` (`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect`, пропускающий первый рендер — полезно, когда нужно «реагировать на изменение пропа, но не на начальное монтирование»:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Реактивные обёртки над хранилищами. Оба хука возвращают объект (а не кортеж `[value, setValue]`):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` возвращает `{ state, setState, remove, hasValue }` и сохраняет данные при перезагрузке в пределах сессии вкладки. `useCookies(key, initialState, options)` возвращает `{ state, setState, setField, resetState }` — он управляет одним ключом cookie, а не списком. Работает в паре с `useLocalStorage` (реэкспортируется из `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Синхронизирует **конфигурацию темы** (preset / mode / primary / direction / density / contrast) с query-параметрами URL — для ссылок на демо и предпросмотр, которыми можно делиться. Это не универсальный хук состояния query-параметров на основе схемы.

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

Кнопки браузера «Назад» и «Вперёд» обновляют `configFromUrl`. Чтобы отражать изменения из панели настроек в URL, передайте `{ syncToUrl: true, values: currentSettings }`. Входящая ссылка имеет приоритет при монтировании. При изменениях сохраняются остальные query-параметры, фрагмент URL и состояние истории маршрутизатора.

Распознаваемые параметры: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (переименование доступно через опцию `paramNames`). Для произвольного типизированного состояния в query-параметрах разбирайте `URLSearchParams` вручную или используйте загрузчик маршрутизатора.

## Таймеры и жизненный цикл {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` ведёт обратный отсчёт до указанной метки времени, обновляясь каждую секунду и возвращая двузначные строки. `useCountdownSeconds(n)` — это отсчёт с ручным запуском (идеально для таймеров повторной отправки OTP): он остаётся равным `n`, пока вы не вызовете `start()`.

### `useThrottle<T>` {#usethrottlet}

Ограничение частоты обновления быстро меняющегося значения не чаще одного раза за `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Отличается от debounce: throttle сразу выдаёт передний фронт, а затем не более одного значения за интервал.

### `useOnlineStatus` {#useonlinestatus}

Реактивный `navigator.onLine`. Возвращает объект, а не простое булево значение:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Подписывается на события `online` и `offline` (безопасно для SSR благодаря `useSyncExternalStore`).

## Макет и размеры {#layout--sizing}

### `useClientRect` {#useclientrect}

Ограничивающий прямоугольник и размеры прокрутки. Хук сам предоставляет ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

По умолчанию значения равны `0` (никогда не null) и обновляются при изменении размера или прокрутке.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Внутри применяется debounce (по умолчанию 100 мс) для предотвращения лишних перерисовок, а также предоставляются булевы флаги брейкпоинтов, согласованные с MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` возвращает координаты прокрутки `x` / `y` (не `scrollX` / `scrollY`), а также направление и флаги достижения краёв. `useScrollOffsetTop(defaultValue)` возвращает `{ offsetTop, elementRef }` — привяжите `elementRef`, чтобы отслеживать смещение элемента вместо фиксированного значения в пикселях.

### `useBackToTop` {#usebacktotop}

Возвращает состояние видимости и обработчик прокрутки наверх. Порог передаётся позиционным аргументом — в виде строки `'NN%'` (прогресс прокрутки) или числа в пикселях (расстояние от нижней границы); по умолчанию `'90%'`:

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

Хук возвращает колбэк `ref` для привязки к элементу (он не принимает ref в качестве аргумента):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Возвращает `{ ref, entry, isIntersecting, disconnect }`. Основа для паттернов отложенной загрузки.

### `useInfiniteScroll` {#useinfinitescroll}

Принимает функцию загрузки страницы (а не конфигурацию `hasMore`/`onLoadMore`) и самостоятельно управляет состоянием пагинации:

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

Функция загрузки возвращает `{ items, pageInfo: { hasNextPage, endCursor } }`; хук объединяет страницы в плоский список `items` и автоматически подгружает следующую страницу при пересечении `sentinelRef`. Используйте умеренно — для большинства приложений обычная пагинация удобнее бесконечной прокрутки.

### `useFocusTrap` {#usefocustrap}

Хук возвращает `{ ref, focusFirst, focusLast }` — деструктурируйте `ref`. Опция активации называется `enabled` (не `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Удерживает навигацию по клавише Tab внутри контейнера (опции: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Модальные окна, выдвижные панели и диалоги используют его внутри себя.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Сочетание клавиш задаётся объектом-дескриптором `{ key, ctrl?, shift?, alt?, meta? }` (по одному на вызов), а не строкой `'cmd+k'` или массивом:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` соответствует нажатию Ctrl или Cmd. Установите `ignoreInputs: true`, чтобы подавлять срабатывание сочетания клавиш, пока фокус находится в input / textarea / contenteditable (по умолчанию выключено); `enabled` полностью включает или отключает обработчик.

## Взаимодействие {#interaction}

### `useDoubleClick` {#usedoubleclick}

Различает одиночный и двойной клик (встроенная задержка гарантирует, что одиночный клик срабатывает только после истечения окна ожидания двойного клика). Опции: `click`, `doubleClick`, `timeout`; хук возвращает единый обработчик клика:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Выполняет запрос по требованию, а не при монтировании. Передайте функцию запроса; вызовите `query(variables)` для его запуска:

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

Возвращает `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` с опциональными параметрами `cacheTime` / `staleTime` / `retry`.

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

Хук `useMutation` из Prism возвращает `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` — выполняйте оптимистичные обновления в `onMutate` и откатывайте изменения в `onError` (отдельных опций `optimistic`/`rollback` нет).

Для RPC-мутаций предпочтительнее использовать `useMutation` из `@omnitron-dev/netron-react` — он интегрируется с кешем. Версия из Prism предназначена для не-RPC операций.

### `usePopoverHover` {#usepopoverhover}

Состояние открытия всплывающего окна при наведении курсора. Возвращает ref триггера, обработчики открытия/закрытия и якорный элемент (без сгруппированных объектов `triggerProps` / `popoverProps`):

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

Возвращает `{ visible, toggle, show, hide, type }` (состояние и вспомогательные функции, а не готовую кнопку). Подключите `type` и `toggle` к собственному элементу оформления поля ввода:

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

`useLayoutEffect` на клиенте и `useEffect` на сервере — позволяет избежать предупреждений SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Используйте всякий раз, когда вашему эффекту требуется синхронное выполнение после рендера и вы используете SSR.

## Хуки, используемые компонентами внутри {#hooks-used-internally-by-components}

Эти хуки экспортируются наружу, но обычно используются через соответствующий компонент:

| Хук | Компонент / область |
| ---- | --------- |
| `useMenu` | `<Menu>` (из `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — только состояние открытия и индекс; масштабированием управляет сам компонент |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (из `/core`) |
| `useSettingsStore` | настройки / режим темы / плотность (из `/state`) |
| `useLayoutContext` | макеты (из `/layouts`) |

Хук `useCarousel` намеренно отсутствует в этой таблице. Он экспортирует состояние карусели — индекс, границы, автовоспроизведение — для слайдера, который вы рендерите самостоятельно, и **не** управляет компонентом `<Carousel>`: этот компонент хранит собственную копию того же состояния и не принимает управляемых пропов, поэтому никакие действия с хуком не смогут переключить его. Используйте либо одно, либо другое.

Тёмная тема управляется через `useSettingsStore` (`mode`, `setMode`, `toggleMode`) — отдельного хука `useColorMode` нет. Компоненты `<ConfirmDialog>` и `<CommandPalette>` существуют только в виде компонентов (без сопутствующего хука `use*`).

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

Ещё двадцать один хук экспортируется из `@omnitron-dev/prism/hooks` и не был описан здесь отдельно. Они перечислены с их реальными сигнатурами вместо выдуманных примеров — смысл этого раздела в том, чтобы показать их наличие и облегчить поиск, чего раньше не хватало.

### Состояние {#state}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Булево значение с `setTrue` / `setFalse` / `toggle` — для состояния открытия и закрытия, которое нужно каждому диалогу |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` с частичным обновлением, как в классовых компонентах |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Состояние множественного выбора — выбрать, снять выделение, переключить, выбрать всё |
| `usePrevious` | `<T>(value: T): T \| undefined` | Значение с предыдущего рендера |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Копирование с флагом `copied`, который сбрасывается автоматически |

### Таймеры и жизненный цикл {#timers-and-lifecycle}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Обратный отсчёт от заданной длительности; см. также `useCountdownDate` / `useCountdownSeconds` выше |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout`, который переживает смену колбэка и очищается при размонтировании |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Выполняет debounce вызова, тогда как `useDebounce` делает debounce значения |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Аналог `useThrottle` для колбэков |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval`, который переживает смену колбэка; **`null` ставит его на паузу**, избавляя от необходимости условно вызывать хук |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Добавляет слушатель и удаляет его при размонтировании, с типизацией по имени события |
| `useIsClient` | `(): UseIsClientReturn` | `false` во время SSR и при первом рендере, `true` после — защита от проблем гидратации |
| `useMounted` | `(): UseMountedReturn` | Смонтирован ли ещё компонент — для проверки перед завершением асинхронных операций |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect`, пропускающий первый рендер |

### Макет и размеры {#layout-and-sizing}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Текущий брейкпоинт в виде одного значения |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Состояние всех брейкпоинтов сразу — используйте, когда ветвление компонента зависит от нескольких из них |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | То же самое, но в виде набора булевых флагов для ветвления |
| `useMediaQuery` | `(query: string): boolean` | Один медиазапрос |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Медиазапрос с детализированным состоянием совпадения |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Блокирует прокрутку body — то, что нужно для модального окна |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` плюс флаг, должна ли отображаться кнопка |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Размеры нескольких изображений сразу |

### Указатель и клавиатура {#pointer-and-keyboard}

| Хук | Сигнатура | Назначение |
| --- | --------- | ---------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Срабатывает при клике за пределами возвращённого ref |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Якорь и состояние открытия для всплывающего окна (popover) без отдельного компонента |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавиша Enter поверх `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Клавиша Escape поверх `useKeyboardShortcut` |

Хуки, упомянутые на других страницах — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore`, — экспортируются из `/components`, `/core`, `/layouts` и
`/state`, а не из `/hooks`, поэтому их нет в этом списке.

## См. также {#see-also}

- [Каталог компонентов](./components.md) — компоненты, работающие в паре
  с этими хуками
- [Формы](./forms.md) — хуки, используемые в паттернах форм
- [Хуки netron-react](../netron/react.md) — хуки для работы с RPC
  (используйте их, а не эти, для получения данных с бэкенда Titan)
