---
sidebar_position: 6
id: "zh/frontend/prism/hooks-catalog"
slug: "/zh/docs/frontend/prism/hooks-catalog"
title: "Hook 目录"
description: "从 @omnitron-dev/prism/hooks 导出的 55 个 React Hook。"
locale: "zh"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Hook 目录 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了供组件内部使用并向业务代码开放的各类 Hook。在需要的地方均通过 `useIsomorphicLayoutEffect` 保证了 SSR 安全性。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状态与数据 {#state--data}

### `useArray<T>` {#usearrayt}

无需手动调用 setState 的响应式数组操作：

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
| `push(item)` | 在末尾追加元素 |
| `pushMany(items)` | 在末尾批量追加元素 |
| `remove(itemOrPredicate)` | 移除第一个匹配值或满足断言的元素 |
| `removeAt(index)` | 移除指定索引处的元素 |
| `removeWhere(pred)` | 移除所有满足断言的元素 |
| `updateAt(index, item)` | 替换指定索引处的元素 |
| `updateAtPartial(index, partial)` | 合并更新指定索引处元素的部分字段 |
| `updateWhere(pred, update)` | 更新所有满足断言的元素 |
| `insertAt(index, item)` | 在指定索引处插入元素 |
| `move(from, to)` | 移动元素位置以重排序 |
| `swap(a, b)` | 交换两个索引处的元素 |
| `clear()` | 重置为 `[]` |
| `reset()` | 重置为初始值 |
| `reverse()` / `sort(cmp?)` | 就地反转或排序 |

此外还提供非变更辅助方法（`filter`、`find`、`findIndex`、`includes`）以及计算属性读取（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命周期安全的异步状态管理——能够处理请求过程中组件卸载的情况。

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

返回 `{ data, loading, error, execute, reset, setData, setError }`。配置项：`{ initialData, immediate, onSuccess, onError }`。如果在 resolve 前组件已卸载，则状态不会更新（避免内存泄漏警告）。如果只需要即发即弃（fire-and-forget）且无需数据追踪的变体，请参见 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳过首次渲染的 `useEffect`——适用于“仅响应 prop 变化而不响应初始挂载”的场景：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

响应式的存储镜像。两者均返回一个对象（而非 `[value, setValue]` 元组）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 返回 `{ state, setState, remove, hasValue }`，可在当前标签页会话内跨页面刷新保留数据。`useCookies(key, initialState, options)` 返回 `{ state, setState, setField, resetState }`——它管理的是单个 cookie 键，而非列表。与之配套的 `useLocalStorage`（由 `@omnitron-dev/prism/hooks` 重新导出）则返回 `[value, setValue, removeValue]` 元组，而不是对象。

### `useConfigFromQuery` {#useconfigfromquery}

将**主题配置**（preset / mode / primary / direction / density / contrast）与 URL 查询参数同步——用于生成可分享的演示/预览链接。它并非通用的 Schema 驱动查询状态 Hook。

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

浏览器的后退和前进操作会更新 `configFromUrl`。若要将设置面板中的修改同步到 URL，请传入 `{ syncToUrl: true, values: currentSettings }`。组件挂载时，传入的分享链接具有更高优先级。变更时会保留其他查询参数、URL 片段以及路由器的历史状态。

可识别的参数包括：`preset`、`mode`、`primary`（十六进制颜色值）、`dir`、`density`、`contrast`（可通过 `paramNames` 选项重命名）。如需任意类型化的查询状态，请自行解析 `URLSearchParams` 或使用路由加载器（router loader）。

## 定时器与生命周期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一个 `Date` 实例（默认 `placeholder: '- -'`），每秒更新一次并返回两位数字符串。`useCountdownSeconds(n)` 是手动启动的倒计时（非常适合短信验证码重发计时器）——在调用 `start()` 之前，它会一直保持在 `n`。

### `useThrottle<T>` {#usethrottlet}

对高频变化的值进行节流，每 `ms` 毫秒最多更新一次（可选第 3 个参数为 `{ leading?: boolean; trailing?: boolean }`，两者默认均为 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

与防抖（debounce）不同，节流（throttle）会在周期开始时立即触发一次，之后每个时间窗口内最多触发一次。

### `useOnlineStatus` {#useonlinestatus}

响应式的 `navigator.onLine`。返回一个对象，而非单纯的布尔值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

监听 `online` 和 `offline` 事件（通过 `useSyncExternalStore` 保证 SSR 安全）。

## 布局与尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

边界矩形与滚动尺寸。该 Hook 会自行提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

所有数值默认为 `0`（永不为 null），并在调整大小或滚动时更新。也支持传入可选的 `(inputRef?, eventType?)` 参数，并返回 `scrollWidth`、`scrollHeight` 和 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

底层基于 `useSyncExternalStore` 实现，以保证 SSR 与水合（hydration）快照的一致性（`initialWidth` 默认为 `1200`，`initialHeight` 默认为 `800`），并在内部进行了防抖处理（默认 `100` ms）以避免频繁重渲染造成的性能抖动；支持传入可选的 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`，并暴露与 MUI 对齐的断点布尔值（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 返回滚动坐标 `x` / `y`（而非 `scrollX` / `scrollY`）以及滚动方向和边界标志。`useScrollOffsetTop(defaultValue)` 返回 `{ offsetTop, elementRef }`——将 `elementRef` 绑定到元素上，即可追踪该元素的偏移量，而无需使用固定的像素值。

### `useBackToTop` {#usebacktotop}

返回可见性状态与回到顶部处理函数（`{ isVisible, onBackToTop, setIsVisible }`）。阈值作为位置参数传入——可以是 `'NN%'` 字符串（滚动进度）或像素数值（距底部的距离）；默认值为 `'90%'`，第 2 个可选参数为 `debounce`（默认 `false`）：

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

该 Hook 返回用于绑定的 `ref` 回调（不接收 ref 参数）：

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

接收一个分页请求函数（而非 `hasMore`/`onLoadMore` 配置），并在内部自行维护分页状态：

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

请求函数返回 `{ items, pageInfo: { hasNextPage, endCursor } }`；该 Hook 会将各页数据扁平化为 `items`（同时返回 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 和 `updateItem`），并在 `sentinelRef` 进入视口时自动加载下一页。请谨慎使用——对于大多数应用而言，分页比无限滚动体验更友好。

### `useFocusTrap` {#usefocustrap}

该 Hook 返回 `{ ref, focusFirst, focusLast }`——请解构获取 `ref`。激活选项名为 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

将 Tab 键焦点导航限制在容器内部（配置项：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal / Drawer / Dialog 等组件内部均使用了此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷键采用描述符对象 `{ key, ctrl?, shift?, alt?, meta? }` 的形式（每次调用定义一个），而非 `'cmd+k'` 字符串或数组：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 同时匹配 Ctrl 或 Cmd。设置 `ignoreInputs: true` 可在焦点位于 input / textarea / contenteditable 元素内时禁用该快捷键（默认关闭）；`enabled` 用于整体开关监听器。

## 交互 {#interaction}

### `useDoubleClick` {#usedoubleclick}

区分单击与双击（内置延迟机制，因此单击回调仅在双击时间窗口结束后触发）。配置项为 `click`、`doubleClick`、`timeout`；该 Hook 返回一个统一的点击处理函数：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

按需触发查询，而非在挂载时自动触发。传入一个查询函数，并调用 `query(variables)` 来执行：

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

### `useMutation`（Prism 版本） {#usemutation-prisms}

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

Prism 的 `useMutation` 返回 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，并接受 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 和 `retryDelay`——可在 `onMutate` 中执行乐观更新，并在 `onError` 中回滚（没有单独的 `optimistic`/`rollback` 选项）。

对于 RPC 变更操作，请优先使用来自 `@omnitron-dev/netron-react` 的 `useMutation`——它已与缓存系统集成。Prism 版本仅用于非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

由悬停控制的弹出层（Popover）打开状态。返回触发器 ref、打开/关闭处理函数以及锚点元素（不提供 `triggerProps` / `popoverProps` 组合属性对象）：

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

返回 `{ visible, toggle, show, hide, type }`（仅包含状态与辅助函数，而非预构建按钮）。请自行将 `type` 和 `toggle` 绑定到输入框装饰元素中：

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

在客户端使用 `useLayoutEffect`，在服务端使用 `useEffect`——避免触发 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

当你的副作用需要在渲染后同步执行且应用启用了 SSR 时，请使用此 Hook。

## 组件内部使用的 Hook {#hooks-used-internally-by-components}

以下 Hook 虽已公开导出，但通常通过对应的组件间接使用：

| Hook | 对应组件 / 所属模块 |
| ---- | --------- |
| `useMenu` | `<Menu>`（来自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>`——仅管理打开状态与索引；缩放状态由组件自身维护 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（来自 `/core`） |
| `useSettingsStore` | 设置 / 主题模式 / 密度（来自 `/state`） |
| `useLayoutContext` | 布局系统（来自 `/layouts`） |

上表有意未列出 `useCarousel`。它导出轮播状态——包括索引、边界与自动播放——供你自行渲染滑块时使用，而**不会**驱动 `<Carousel>` 组件：该组件内部维护着相同状态的独立副本且不接收受控 props，因此你在该 Hook 中进行的任何操作都无法控制 `<Carousel>`。两者请择一使用。

深色模式通过 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驱动——不存在 `useColorMode` Hook。`<ConfirmDialog>` 和 `<CommandPalette>` 仅为纯组件（没有配套的 `use*` Hook）。

## 组合模式 {#composition-patterns}

各 Hook 可自由组合使用：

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

## 其他导出 {#also-exported}

以下列出了 `@omnitron-dev/prism/hooks` 导出的其余 Hook 及其签名，方便直接查找每一个已导出的 Hook。

### 状态 {#state}

| Hook | 签名 | 功能说明 |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 返回 `{ value, onTrue, onFalse, onToggle, setValue }`，用于控制开启/关闭状态 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支持局部更新的 `setState`，类似类组件的 `setState` |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多选状态管理——支持选择、取消选择、切换和全选 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 获取上一次渲染时的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 返回 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 会在 `resetTimeout` 后重置为 `'idle'` |

### 定时器与生命周期 {#timers-and-lifecycle}

| Hook | 签名 | 功能说明 |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | 基于指定时长倒计时；另见上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 能够在回调函数变化时保持有效的 `setTimeout`，组件卸载时自动清理，并返回 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 对响应式值进行防抖处理，仅在静默 `delay` 毫秒后才输出新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 返回 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 返回节流后的回调函数（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 能够在回调函数变化时保持有效的 `setInterval`；**传入 `null` 即可暂停**，无需条件调用 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 按事件名称类型安全地添加事件监听器，并在组件卸载时移除 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 期间及首次渲染时为 false，之后为 true——用于水合（hydration）保护 |
| `useMounted` | `(): { isMounted: () => boolean }` | 返回 `{ isMounted }` 回调以保护异步完成后的状态更新（而非单纯的布尔值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳过首次渲染的 `useLayoutEffect` |

### 布局与尺寸 {#layout-and-sizing}

| Hook | 签名 | 功能说明 |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 将当前断点作为单个值返回 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次性返回所有断点的状态——当组件需要根据多个断点分支渲染时使用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 与上相同，以一组布尔值形式返回以便条件分支 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒体查询 Hook |
| `useResponsiveQuery` | `(query: string): boolean` | 基于 `useSyncExternalStore` 实现（SSR 期间为 `false`），通过 `window.matchMedia(query)` 直接返回 `boolean`，无需依赖 MUI 主题上下文 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 锁定页面主体（body）滚动——模态框所需的行为 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 方法以及是否应显示返回顶部按钮的状态 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 同时获取多张图片的尺寸 |

### 指针与键盘 {#pointer-and-keyboard}

| Hook | 签名 | 功能说明 |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 当点击发生在返回的元素（或 `providedRef` 指向的元素）外部时触发 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 弹出层（popover）的锚点与打开状态，无需依赖具体组件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基于 `useKeyboardShortcut` 封装的 Enter 键监听 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基于 `useKeyboardShortcut` 封装的 Escape 键监听 |

其他页面中提到的 Hook——`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`——分别从 `/components`、`/core`、`/layouts` 和 `/state` 导出，而非从 `/hooks` 导出，因此未列入本表。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 与这些 Hook 配套使用的组件
- [表单](./forms.md) — 表单模式中使用的 Hook
- [netron-react Hook](../netron/react.md) — RPC 专用 Hook（从 Titan 后端获取数据时请使用这些 Hook，而不是本页中的 Hook）
