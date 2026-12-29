---
sidebar_position: 6
id: "zh/frontend/prism/hooks-catalog"
slug: "/zh/docs/frontend/prism/hooks-catalog"
title: "Hooks 目录"
description: "从 @omnitron-dev/prism/hooks 导出的 55 个 React Hook。"
locale: "zh"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# Hooks 目录 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了组件内部使用的 Hook，同时也开放给您的业务代码使用。所有 Hook 均在需要时通过 `useIsomorphicLayoutEffect` 保证 SSR 安全。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状态与数据 {#state--data}

### `useArray<T>` {#usearrayt}

无需手动调用 `setState` 的响应式数组操作：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

当前数组为 `value`（而非 `items`）。返回值：

| 成员 | 作用 |
| ------ | ------ |
| `value` | 当前数组 |
| `setValue(items)` | 替换整个数组 |
| `push(item)` | 追加元素 |
| `pushMany(items)` | 批量追加元素 |
| `remove(itemOrPredicate)` | 移除首个匹配的值或满足断言的元素 |
| `removeAt(index)` | 移除指定索引的元素 |
| `removeWhere(pred)` | 移除所有满足断言的元素 |
| `updateAt(index, item)` | 替换指定索引的元素 |
| `updateAtPartial(index, partial)` | 局部合并更新指定索引的元素 |
| `updateWhere(pred, update)` | 更新所有满足断言的元素 |
| `insertAt(index, item)` | 在指定索引处插入元素 |
| `move(from, to)` | 调整元素顺序 |
| `swap(a, b)` | 交换两个索引的元素 |
| `clear()` | 重置为 `[]` |
| `reset()` | 重置为初始值 |
| `reverse()` / `sort(cmp?)` | 原地重新排序 |

此外还提供非变更辅助方法（`filter`、`find`、`findIndex`、`includes`）以及计算属性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命周期安全的异步状态管理——妥善处理请求期间组件卸载的场景。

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

返回 `{ data, loading, error, execute, reset, setData, setError }`。
选项：`{ initialData, immediate, onSuccess, onError }`。如果在 resolve 前组件卸载，状态将不会更新（避免内存泄漏警告）。如果只需要触发即忘（fire-and-forget）而不追踪数据，请参阅 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳过首次渲染的 `useEffect`——适用于“仅响应 prop 变化，而不触发于初始挂载”的场景：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

响应式存储镜像。两者均返回一个对象（而非 `[value, setValue]` 元组）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 返回 `{ state, setState, remove, hasValue }`，并在同一标签页会话的页面重载之间保持状态。`useCookies(key, initialState, options)` 返回 `{ state, setState, setField, resetState }`——它管理单个 cookie 键，而非列表。与之配套的 `useLocalStorage`（从 `@omnitron-dev/prism/hooks` 重新导出）则返回 `[value, setValue, removeValue]` 元组，而不是对象。

### `useConfigFromQuery` {#useconfigfromquery}

将**主题配置**（preset / mode / primary / direction / density / contrast）与 URL 查询参数同步——用于生成可分享的演示/预览链接。它并不是一个通用的基于 schema 驱动的查询状态 Hook。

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

浏览器的后退和前进操作会更新 `configFromUrl`。如需同步设置面板中进行的修改，请传入 `{ syncToUrl: true, values: currentSettings }`。组件挂载时，传入的分享链接会优先生效。变更时会保留其他查询参数、URL 片段（fragment）以及路由器的历史记录状态。

可识别的参数：`preset`、`mode`、`primary`（十六进制颜色）、`dir`、`density`、`contrast`（可通过 `paramNames` 选项重命名）。对于任意类型的查询状态，请自行解析 `URLSearchParams` 或使用路由器 loader。

## 定时器与生命周期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一个 `Date` 实例（默认 `placeholder: '- -'`），每秒更新一次并返回两位数字符串。`useCountdownSeconds(n)` 是一个需要手动启动的倒计时（非常适合验证码重发倒计时）——在调用 `start()` 之前，它会一直保持在 `n`。

### `useThrottle<T>` {#usethrottlet}

对快速变化的值进行节流，每 `ms` 最多更新一次（可选的第 3 个参数为 `{ leading?: boolean; trailing?: boolean }`，两者默认均为 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

与防抖（debounce）不同——节流会在时间窗口开始时立即触发（leading edge），然后在每个窗口内最多触发一次。

### `useOnlineStatus` {#useonlinestatus}

响应式的 `navigator.onLine`。返回一个对象，而非裸布尔值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

监听 `online` 与 `offline` 事件（通过 `useSyncExternalStore` 保证 SSR 安全）。

## 布局与尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

获取边界矩形与滚动尺寸。该 Hook 会自行提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

各数值默认为 `0`（永不为 null），并在 resize / scroll 时自动更新。也支持可选参数 `(inputRef?, eventType?)`，并返回 `scrollWidth`、`scrollHeight` 与 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

内部已做防抖处理（默认 `100` ms）以避免频繁重渲染；支持可选配置 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`，并暴露与 MUI 对齐的断点布尔值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 返回滚动坐标 `x` / `y`（而非 `scrollX` / `scrollY`），以及滚动方向和边界标志。`useScrollOffsetTop(defaultValue)` 返回 `{ offsetTop, elementRef }`——挂载 `elementRef` 即可追踪元素的偏移量，而不局限于固定像素值。

### `useBackToTop` {#usebacktotop}

返回可见性状态和返回顶部处理函数（`{ isVisible, onBackToTop, setIsVisible, value, type }`）。阈值为位置参数——可以是 `'NN%'` 字符串（滚动进度）或像素数值（距底部的距离）；默认为 `'90%'`，可选第 2 个参数 `debounce`（默认 `false`）：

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

## 可见性与焦点 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

该 Hook 返回需要挂载的 `ref` 回调（它不接收 ref 参数）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

返回 `{ ref, entry, isIntersecting, disconnect }`。是实现懒加载模式的基础。

### `useInfiniteScroll` {#useinfinitescroll}

接收一个分页拉取函数（而非 `hasMore`/`onLoadMore` 配置），并自行管理分页状态：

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

拉取函数返回 `{ items, pageInfo: { hasNextPage, endCursor } }`；该 Hook 会将各页扁平化为 `items`（同时返回 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 和 `updateItem`），并在 `sentinelRef` 进入视口时自动加载下一页。请谨慎使用——对于大多数应用而言，传统分页比无限滚动体验更友好。

### `useFocusTrap` {#usefocustrap}

该 Hook 返回 `{ ref, focusFirst, focusLast }`——请解构使用 `ref`。启用选项为 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

将 Tab 键导航限制在容器内部（选项包括：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal / Drawer / Dialog 等组件内部均使用该 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷键通过描述符对象 `{ key, ctrl?, shift?, alt?, meta? }` 定义（每次调用注册一个），而非 `'cmd+k'` 字符串或数组：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 会同时匹配 Ctrl 或 Cmd。设置 `ignoreInputs: true` 可在焦点位于 input / textarea / contenteditable 元素内时屏蔽快捷键（默认关闭）；`enabled` 用于整体开关监听器。

## 交互 {#interaction}

### `useDoubleClick` {#usedoubleclick}

区分单击与双击（内置延迟机制，使单击仅在双击时间窗口结束后触发）。选项为 `click`、`doubleClick`、`timeout`；该 Hook 返回单个点击处理函数：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

按需触发查询，而非在挂载时自动执行。传入一个查询函数，并在需要时调用 `query(variables)` 执行：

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

返回 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，并支持可选的 `cacheTime` / `staleTime` / `retry` 配置。

### `useMutation` (Prism 版本) {#usemutation-prisms}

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

Prism 的 `useMutation` 返回 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，并支持 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 与 `retryDelay`——请在 `onMutate` 中执行乐观更新，并在 `onError` 中进行回滚（没有独立的 `optimistic`/`rollback` 选项）。

对于 RPC 变更操作，建议优先使用 `@omnitron-dev/netron-react` 提供的 `useMutation`——它与缓存系统深度集成。Prism 版本主要用于非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

基于悬停（hover）管理的弹出框展开状态。返回触发器 ref、打开/关闭处理函数以及锚点元素（不提供 `triggerProps` / `popoverProps` 组合包）：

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

返回 `{ visible, toggle, show, hide, type }`（状态与辅助方法，而非预置按钮）。请将 `type` 和 `toggle` 绑定到您自己的输入框装饰（adornment）中：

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

## SSR 与同构 {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

在客户端使用 `useLayoutEffect`，在服务端使用 `useEffect`——避免产生 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

只要您的 effect 需要在渲染后同步执行且应用启用了 SSR，就应使用该 Hook。

## 组件内部使用的 Hook {#hooks-used-internally-by-components}

这些 Hook 虽对外暴露，但通常通过对应的组件间接使用：

| Hook | 组件 / 领域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（来自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>`——仅管理开关状态与索引；缩放状态由组件自身维护 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（来自 `/core`） |
| `useSettingsStore` | 设置 / 主题模式 / 密度（来自 `/state`） |
| `useLayoutContext` | 布局（来自 `/layouts`） |

`useCarousel` 刻意未列入该表。它导出了轮播状态——索引、边界、自动播放——供您自行渲染轮播器使用，但它**不会**驱动 `<Carousel>`：该组件自身维护着同一份状态且不接受受控 props，因此您对该 Hook 的任何操作都无法控制 `<Carousel>`。请二选一使用。

暗色模式通过 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驱动——并不存在 `useColorMode` Hook。`<ConfirmDialog>` 与 `<CommandPalette>` 为纯组件（没有配套的 `use*` Hook）。

## 组合模式 {#composition-patterns}

各个 Hook 可以自由组合使用：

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

## 其他导出内容 {#also-exported}

`@omnitron-dev/prism/hooks` 导出的其余 Hook 及其签名如下所列，以便直接查阅每个已导出的 Hook。

### 状态 {#state}

| Hook | 签名 | 功能 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 返回 `{ value, onTrue, onFalse, onToggle, setValue }`，用于控制打开/关闭状态 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支持部分更新的 `setState`，行为类似类组件 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多选状态管理——支持选中、取消选中、切换及全选 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 获取上一次渲染时的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 返回 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 会在 `resetTimeout` 后重置为 `'idle'` |

### 定时器与生命周期 {#timers-and-lifecycle}

| Hook | 签名 | 功能 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 基于时长倒计时；另见上文的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 在回调函数变化时依然保持稳定、组件卸载时自动清理的 `setTimeout`，返回 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 对响应式值进行防抖处理，仅在静默 `delay` 毫秒后才发出更新 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 返回 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 返回经过节流处理的回调函数（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 在回调函数变化时依然保持稳定的 `setInterval`；**传入 `null` 即可暂停**，无需条件调用 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 添加事件监听器并在组件卸载时移除，按事件名称提供类型约束 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 期间和首次渲染时为 false，之后为 true——用于水合守卫 |
| `useMounted` | `(): { isMounted: () => boolean }` | 返回 `{ isMounted }` 回调以保护异步回调完成时的状态检查（而非直接返回布尔值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳过首次渲染的 `useLayoutEffect` |

### 布局与尺寸 {#layout-and-sizing}

| Hook | 签名 | 功能 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以单个值的形式返回当前断点 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次性返回所有断点的状态——当组件需要根据多个断点分支时使用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 与上述功能相同，但以一组布尔值的形式返回以便条件分支 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒体查询 Hook |
| `useResponsiveQuery` | `(query: string): boolean` | 通过 `window.matchMedia(query)` 直接返回 `boolean`，无需依赖 MUI 主题上下文 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 锁定 body 滚动——弹窗组件所需的能力 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 返回 `scrollToTop` 以及是否应显示按钮的状态 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次性获取多张图片的尺寸 |

### 指针与键盘 {#pointer-and-keyboard}

| Hook | 签名 | 功能 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 当点击发生在返回的（或 `providedRef` 指向的）元素外部时触发 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 为弹出框提供锚点与打开状态，无需额外封装组件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Enter 键，基于 `useKeyboardShortcut` 封装 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Escape 键，基于 `useKeyboardShortcut` 封装 |

其他页面中提到的 Hook——`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`——是从 `/components`、`/core`、`/layouts` 和 `/state` 导出的，而非来自 `/hooks`，因此未包含在本列表中。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 与这些 Hook 配套使用的组件
- [表单](./forms.md) — 表单模式中使用的 Hook
- [netron-react Hook](../netron/react.md) — RPC 专用 Hook（从 Titan 后端获取数据时请使用这些 Hook，而非本页的 Hook）
