---
sidebar_position: 6
id: "zh/frontend/prism/hooks-catalog"
slug: "/zh/docs/frontend/prism/hooks-catalog"
title: "Hooks 目录"
description: "由 @omnitron-dev/prism/hooks 导出的 55 个 React Hook。"
locale: "zh"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# Hooks 目录 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了组件内部使用的 Hook，同时也暴露给你的代码使用。所有 Hook 在需要时均通过 `useIsomorphicLayoutEffect` 保证 SSR 安全。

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

当前数组通过 `value` 访问（而非 `items`）。返回值包括：

| 成员 | 作用 |
| ------ | ------ |
| `value` | 当前数组 |
| `setValue(items)` | 替换整个数组 |
| `push(item)` | 在末尾追加元素 |
| `pushMany(items)` | 在末尾追加多个元素 |
| `remove(itemOrPredicate)` | 移除首个匹配值或满足谓词的元素 |
| `removeAt(index)` | 移除指定索引处的元素 |
| `removeWhere(pred)` | 移除所有满足谓词的元素 |
| `updateAt(index, item)` | 替换指定索引处的元素 |
| `updateAtPartial(index, partial)` | 合并更新指定索引处元素的部分字段 |
| `updateWhere(pred, update)` | 更新所有满足谓词的元素 |
| `insertAt(index, item)` | 在指定索引处插入元素 |
| `move(from, to)` | 重新排序 |
| `swap(a, b)` | 交换两个索引处的元素 |
| `clear()` | 重置为 `[]` |
| `reset()` | 重置为初始值 |
| `reverse()` / `sort(cmp?)` | 就地重新排序 |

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
选项：`{ initialData, immediate, onSuccess, onError }`。如果在 resolve 前组件已卸载，状态将不会更新（不会出现内存泄漏警告）。如需无需跟踪数据的“即发即忘”（fire-and-forget）变体，请参阅 `useAsyncFn`（返回 `{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳过首次渲染的 `useEffect`——适用于“仅在 prop 变化时响应，而不在初始挂载时执行”的场景：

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

`useSessionStorage` 返回 `{ state, setState, remove, hasValue }`，并在同一标签页会话的页面刷新后保持状态。`useCookies(key, initialState, options)` 返回 `{ state, setState, setField, resetState }`——它管理单个 cookie 键，而非列表。可与 `useLocalStorage`（从 `@omnitron-dev/prism/hooks` 重新导出）配合使用，后者返回 `[value, setValue, removeValue]` 元组而非对象。

### `useConfigFromQuery` {#useconfigfromquery}

将**主题配置**（preset / mode / primary / direction / density / contrast）与 URL 查询参数同步——适用于可分享的演示/预览链接。它不是通用的基于 schema 驱动的查询状态 Hook。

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

浏览器的前进和后退操作会更新 `configFromUrl`。如需同步设置面板中的修改，请传入 `{ syncToUrl: true, values: currentSettings }`。挂载时，传入的分享链接参数具有更高优先级。更改会保留其他查询参数、URL 片段（fragment）以及路由器的 history 状态。

可识别的参数包括：`preset`、`mode`、`primary`（十六进制颜色值）、`dir`、`density`、`contrast`（可通过 `paramNames` 选项重命名）。如需任意强类型的查询状态，请自行解析 `URLSearchParams` 或使用路由 loader。

## 定时器与生命周期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 接收一个 `Date` 实例（默认 `placeholder: '- -'`），每秒触发一次并返回两位数字字符串。`useCountdownSeconds(n)` 是手动启动的倒计时（非常适合用于验证码重发计时器）——在调用 `start()` 之前，数值会一直保持为 `n`。

### `useThrottle<T>` {#usethrottlet}

对快速变化的值进行节流，限制为每 `ms` 毫秒最多更新一次（可选的第 3 个参数 `{ leading?: boolean; trailing?: boolean }`，两者默认均为 `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

与防抖（debounce）不同——节流（throttle）会立即触发前沿（leading edge），之后在每个时间窗口内最多触发一次。

### `useOnlineStatus` {#useonlinestatus}

响应式的 `navigator.onLine`。返回一个对象，而非裸布尔值：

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

默认值均为 `0`（永不为 null），并在 resize / scroll 时更新。还支持传入可选的 `(inputRef?, eventType?)` 参数，并返回 `scrollWidth`、`scrollHeight` 和 `update`。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

底层基于 `useSyncExternalStore` 实现，以保证 SSR 与水合（hydration）快照的一致性（`initialWidth` 默认为 `1200`，`initialHeight` 默认为 `800`），内部默认采用 `100` ms 防抖以避免频繁渲染抖动；接收可选参数 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`，并暴露与 MUI 对齐的断点布尔值（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 返回滚动坐标 `x` / `y`（而非 `scrollX` / `scrollY`）以及滚动方向和边缘标志。`useScrollOffsetTop(defaultValue)` 返回 `{ offsetTop, elementRef }`——挂载 `elementRef` 即可跟踪元素的偏移量，而无需使用固定的像素值。

### `useBackToTop` {#usebacktotop}

返回可见状态以及回到顶部处理函数（`{ isVisible, onBackToTop, setIsVisible, value, type }`）。阈值作为位置参数传入——可以是 `'NN%'` 字符串（滚动进度）或像素数值（距底部的距离）；默认为 `'90%'`，可选的第 2 个参数为 `debounce`（默认 `false`）：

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

返回 `{ ref, entry, isIntersecting, disconnect }`。懒加载模式的底层基础。

### `useInfiniteScroll` {#useinfinitescroll}

接收一个分页请求函数（而非 `hasMore`/`onLoadMore` 配置），并自行管理分页状态：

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

该请求函数返回 `{ items, pageInfo: { hasNextPage, endCursor } }`；Hook 会将各页扁平化合并为 `items`（同时返回 `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem` 和 `updateItem`），并在 `sentinelRef` 进入视口交叉区域时自动加载下一页。请谨慎使用——对于大多数应用而言，传统分页比无限滚动体验更好。

### `useFocusTrap` {#usefocustrap}

该 Hook 返回 `{ ref, focusFirst, focusLast }`——请解构获取 `ref`。激活选项为 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

将 Tab 键导航限制在容器内部（选项：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。模态框 / 抽屉 / 对话框组件内部均使用了该 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷键以描述符对象 `{ key, ctrl?, shift?, alt?, meta? }` 的形式传入（每次调用对应一个快捷键），而非 `'cmd+k'` 字符串或数组：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 会同时匹配 Ctrl 或 Cmd 键。设置 `ignoreInputs: true` 可在焦点位于 input / textarea / contenteditable 元素内时抑制快捷键触发（默认关闭）；`enabled` 用于完全启用或禁用监听器。

## 交互 {#interaction}

### `useDoubleClick` {#usedoubleclick}

区分单击与双击（内置延迟，因此单击仅在双击时间窗口结束后才触发）。选项包括 `click`、`doubleClick`、`timeout`；该 Hook 返回单个点击处理函数：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

按需触发查询，而非在挂载时自动执行。传入一个查询函数，并调用 `query(variables)` 来运行查询：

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

返回 `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`，并支持可选的 `cacheTime` / `staleTime` / `retry` 选项。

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

Prism 的 `useMutation` 返回 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`，并支持 `onMutate`、`onSuccess`、`onError`、`onSettled`、`retry` 和 `retryDelay`——请在 `onMutate` 中执行乐观更新，并在 `onError` 中进行回滚（不提供单独的 `optimistic`/`rollback` 选项）。

对于 RPC 变更操作，建议优先使用 `@omnitron-dev/netron-react` 提供的 `useMutation`——它与缓存深度集成。Prism 版本仅用于非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

由悬停（hover）管理的弹出框（popover）打开状态。返回触发器 ref、打开/关闭处理函数以及锚点元素（不提供 `triggerProps` / `popoverProps` 打包对象）：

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

返回 `{ visible, toggle, show, hide, type }`（仅包含状态与辅助函数，而非预构建按钮）。请将 `type` 和 `toggle` 绑定到你自己的输入框装饰图标（adornment）中：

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

在客户端使用 `useLayoutEffect`，在服务端使用 `useEffect`——避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

每当你的副作用需要在渲染后同步执行且应用启用了 SSR 时，都应使用该 Hook。

## 组件内部使用的 Hook {#hooks-used-internally-by-components}

这些 Hook 虽已对外暴露，但通常通过对应的组件间接消费：

| Hook | 组件 / 领域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（来自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` —— 仅控制打开状态和索引；缩放状态由组件自身维护 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（来自 `/core`） |
| `useSettingsStore` | 设置 / 主题模式 / 密度（来自 `/state`） |
| `useLayoutContext` | 布局（来自 `/layouts`） |

`useCarousel` 被有意排除在上述表格之外。它导出的轮播状态——索引、边界、自动播放——是供你自己渲染滑块时使用的，它**不会**驱动 `<Carousel>`：该组件维护着自己的一份相同状态副本，且不接收受控 props，因此你通过该 Hook 所做的任何操作都无法驱动组件移动。请择一使用。

深色模式通过 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驱动——并不存在 `useColorMode` Hook。`<ConfirmDialog>` 和 `<CommandPalette>` 仅为纯组件（没有配套的 `use*` Hook）。

## 组合模式 {#composition-patterns}

Hook 可以自由组合：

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

以下列出了从 `@omnitron-dev/prism/hooks` 导出的其他 Hook 及其签名，方便直接查找每一个导出的 Hook。

### 状态 {#state}

| Hook | 签名 | 功能 |
| ---- | ---- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 返回 `{ value, onTrue, onFalse, onToggle, setValue }`，用于控制打开/关闭状态 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支持局部更新的 `setState`，用法类似于类组件 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多选状态——支持选中、取消选中、切换及全选 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 上一次渲染时的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 返回 `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`；`state` 会在 `resetTimeout` 后重置为 `'idle'` |

### 定时器与生命周期 {#timers-and-lifecycle}

| Hook | 签名 | 功能 |
| ---- | ---- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | 按指定时长倒计时；另见上方的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 支持回调变更的 `setTimeout`，在组件卸载时自动清除，并返回 `{ reset, clear, isActive }` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 对响应式值进行防抖，仅在静默 `delay` 毫秒后才发出最新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 返回 `{ debouncedCallback, cancel, flush }` |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 返回经过节流处理的回调函数（`options`：`{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 支持回调变更的 `setInterval`；传入 **`null` 即可暂停**，无需条件调用 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 添加事件监听器并在组件卸载时移除，按事件名称提供类型推导 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 和首次渲染期间为 false，之后为 true——用于水合（hydration）保护 |
| `useMounted` | `(): { isMounted: () => boolean }` | 返回 `{ isMounted }` 回调函数，用于保护异步完成后的操作（而非直接返回布尔值） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳过首次渲染的 `useLayoutEffect` |

### 布局与尺寸 {#layout-and-sizing}

| Hook | 签名 | 功能 |
| ---- | ---- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以单个值的形式返回当前断点 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次性返回所有断点的状态——当组件需要根据多个断点分支时使用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，但以一组布尔值的形式返回以便条件分支 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 媒体查询 Hook |
| `useResponsiveQuery` | `(query: string): boolean` | 基于 `useSyncExternalStore` 实现（SSR 期间为 `false`），通过 `window.matchMedia(query)` 直接返回 `boolean`，无需 MUI 主题上下文 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 锁定页面主体滚动——模态框常用功能 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 方法以及是否应显示返回顶部按钮的状态 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 同时获取多张图片的尺寸 |

### 指针与键盘 {#pointer-and-keyboard}

| Hook | 签名 | 功能 |
| ---- | ---- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 当点击发生在返回元素（或 `providedRef` 指定元素）外部时触发 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 为弹出框提供锚点与打开状态，无需绑定特定组件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Enter 键（基于 `useKeyboardShortcut` 封装） |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Escape 键（基于 `useKeyboardShortcut` 封装） |

在其他页面中提到的 Hook——`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`——均从 `/components`、`/core`、`/layouts` 和 `/state` 导出，而非从 `/hooks` 导出，因此未列入此表。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 与这些 Hook 配套使用的组件
- [表单](./forms.md) — 表单模式中使用的 Hook
- [netron-react Hooks](../netron/react.md) — RPC 专用 Hook（从 Titan 后端获取数据时请使用这些 Hook，而非本页的 Hook）
