---
sidebar_position: 6
id: "zh/frontend/prism/hooks-catalog"
slug: "/zh/docs/frontend/prism/hooks-catalog"
title: "Hooks 目录"
description: "从 @omnitron-dev/prism/hooks 导出的 55 个 React Hooks。"
locale: "zh"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Hooks 目录 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了组件内部使用并对外暴露给业务代码的各类 Hook。在需要时，所有 Hook 均通过 `useIsomorphicLayoutEffect` 保证 SSR 安全。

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

当前数组通过 `value` 访问（而非 `items`）。返回值包括：

| 成员 | 作用 |
| ------ | ------ |
| `value` | 当前数组 |
| `setValue(items)` | 替换整个数组 |
| `push(item)` | 在末尾追加元素 |
| `pushMany(items)` | 在末尾批量追加元素 |
| `remove(itemOrPredicate)` | 移除第一个匹配的值或断言 |
| `removeAt(index)` | 移除指定索引处的元素 |
| `removeWhere(pred)` | 移除所有满足断言的元素 |
| `updateAt(index, item)` | 替换指定索引处的元素 |
| `updateAtPartial(index, partial)` | 局部合并更新指定索引处的元素 |
| `updateWhere(pred, update)` | 更新所有满足断言的元素 |
| `insertAt(index, item)` | 在指定索引处插入元素 |
| `move(from, to)` | 重新排序（移动元素位置） |
| `swap(a, b)` | 交换两个索引处的元素 |
| `clear()` | 重置为 `[]` |
| `reset()` | 重置为初始值 |
| `reverse()` / `sort(cmp?)` | 原地重排 |

此外还提供非变更辅助方法（`filter`、`find`、`findIndex`、`includes`）和计算属性（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命周期安全的异步状态管理——能够妥善处理请求期间组件卸载的场景。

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
配置项：`{ initialData, immediate, onSuccess, onError }`。如果在 resolve 前组件已卸载，状态将不会更新（不会产生内存泄漏警告）。如果只需要触发执行而无需追踪数据的“即发即忘”变体，请参见 `useAsyncFn`（返回 `{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳过首次渲染的 `useEffect`——适用于“仅响应 prop 变化而不响应初始挂载”的场景：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

响应式存储镜像。两者均返回对象（而非 `[value, setValue]` 元组）：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` 返回 `{ state, setState, remove, hasValue }`，并在同一标签页会话的刷新操作中保持数据。`useCookies(key, initialState, options)` 返回 `{ state, setState, setField, resetState }`——它管理单个 cookie 键，而非列表。可与 `useLocalStorage`（从 `@omnitron-dev/prism/hooks` 重新导出）配合使用。

### `useConfigFromQuery` {#useconfigfromquery}

将**主题配置**（preset / mode / primary / direction / density / contrast）与 URL 查询参数同步——适用于可分享的演示或预览链接。它并非通用的、由 schema 驱动的查询状态 Hook。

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

浏览器的后退和前进操作会更新 `configFromUrl`。若要将设置面板中的修改同步回 URL，请传入 `{ syncToUrl: true, values: currentSettings }`。挂载时，传入的分享链接具有最高优先级。变更操作会保留其他查询参数、URL 片段以及路由的 history 状态。

可识别的参数包括：`preset`、`mode`、`primary`（十六进制颜色值）、`dir`、`density`、`contrast`（可通过 `paramNames` 选项重命名）。若需处理任意类型的查询状态，请自行解析 `URLSearchParams` 或使用路由 loader。

## 定时器与生命周期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 用于倒计时至指定时间戳，每秒更新一次并返回两位数字格式的字符串。`useCountdownSeconds(n)` 为手动启动的倒计时（非常适合验证码重发倒计时）——在调用 `start()` 之前，数值会一直保持为 `n`。

### `useThrottle<T>` {#usethrottlet}

对快速变化的值进行节流，每 `ms` 毫秒最多触发一次更新：

```tsx
const throttled = useThrottle(scrollY, 100);
```

与防抖（debounce）不同——节流（throttle）会在周期开始时立即触发一次前沿更新，之后在每个时间窗口内最多更新一次。

### `useOnlineStatus` {#useonlinestatus}

响应式的 `navigator.onLine`。返回一个对象，而非单纯的布尔值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

监听 `online` 和 `offline` 事件（通过 `useSyncExternalStore` 保证 SSR 安全）。

## 布局与尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

边界矩形与滚动尺寸。该 Hook 会提供对应的 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

各数值默认均为 `0`（永不为 null），并会在窗口缩放（resize）或滚动（scroll）时更新。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

内部默认进行了防抖处理（100 ms）以避免频繁重渲染，并暴露了与 MUI 对齐的断点布尔值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 返回滚动坐标 `x` / `y`（而非 `scrollX` / `scrollY`）以及滚动方向和边缘状态标志。`useScrollOffsetTop(defaultValue)` 返回 `{ offsetTop, elementRef }`——挂载 `elementRef` 即可追踪特定元素的偏移量，而无需使用固定的像素阈值。

### `useBackToTop` {#usebacktotop}

返回显示状态及回到顶部处理函数。阈值为位置参数——可传入 `'NN%'` 字符串（滚动进度百分比）或像素数值（距底部的距离）；默认值为 `'90%'`：

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## 可见性与焦点 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

该 Hook 返回用于挂载的 `ref` 回调函数（不接收外部传入的 ref 参数）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

返回 `{ ref, entry, isIntersecting, disconnect }`，是实现懒加载模式的基础。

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

拉取函数需返回 `{ items, pageInfo: { hasNextPage, endCursor } }`；该 Hook 会将各页数据扁平化合并到 `items` 中，并在 `sentinelRef` 进入视口交叉区域时自动加载下一页。请谨慎使用——对于大多数应用而言，常规分页比无限滚动体验更佳。

### `useFocusTrap` {#usefocustrap}

该 Hook 返回 `{ ref, focusFirst, focusLast }`——请从中解构 `ref`。启用选项名称为 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

将 Tab 键焦点导航限制在容器内部（支持选项：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。Modal、Drawer、Dialog 等组件内部均使用了该 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷键以描述对象 `{ key, ctrl?, shift?, alt?, meta? }` 的形式传入（每次调用对应一个快捷键），而非 `'cmd+k'` 字符串或数组：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 会同时匹配 Ctrl 或 Cmd 键。设置 `ignoreInputs: true` 可在焦点位于 input / textarea / contenteditable 元素内时屏蔽快捷键（默认关闭）；`enabled` 用于整体开关监听器。

## 交互 {#interaction}

### `useDoubleClick` {#usedoubleclick}

区分单击与双击事件（内置延迟窗口，确保仅在双击判定窗口期结束后才触发单击回调）。配置选项包括 `click`、`doubleClick`、`timeout`；该 Hook 返回一个统一的点击处理函数：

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

### `useMutation`（Prism 版） {#usemutation-prisms}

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

Prism 的 `useMutation` 返回 `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }`——如需乐观更新，请在 `onMutate` 中执行，并在 `onError` 中回滚（不提供单独的 `optimistic` 或 `rollback` 选项）。

对于 RPC 变更操作，建议优先使用 `@omnitron-dev/netron-react` 中的 `useMutation`——它已与缓存系统集成。Prism 中的版本适用于非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

基于悬停（hover）管理的弹出框（popover）开启状态。返回触发器 ref、打开/关闭处理函数以及锚点元素（不提供封装好的 `triggerProps` / `popoverProps` 对象）：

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

返回 `{ visible, toggle, show, hide, type }`（仅提供状态与辅助方法，而非预构建的按钮组件）。将 `type` 和 `toggle` 接入你自己的输入框修饰组件即可：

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

在客户端使用 `useLayoutEffect`，在服务端回退为 `useEffect`——以此避免 SSR 警告：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

在需要进行 SSR 且副作用必须于渲染后同步执行时，请使用该 Hook。

## 组件内部使用的 Hooks {#hooks-used-internally-by-components}

这些 Hook 虽已对外导出，但通常通过对应的组件间接使用：

| Hook | 所属组件 / 领域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（来自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>`——仅管理打开状态与当前索引；缩放状态由组件自身维护 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（来自 `/core`） |
| `useSettingsStore` | 设置 / 主题模式 / 布局密度（来自 `/state`） |
| `useLayoutContext` | 布局（来自 `/layouts`） |

`useCarousel` 被有意排除在上述表格之外。它导出了轮播状态——索引、边界、自动播放——供你自行渲染滑块组件使用，但它**不会**驱动 `<Carousel>`：该组件内部维护了同一份状态的独立副本且不接收受控 props，因此你通过该 Hook 所做的任何操作都无法控制 `<Carousel>` 的切换。请二者择一使用。

深色模式通过 `useSettingsStore`（`mode`、`setMode`、`toggleMode`）驱动——系统不提供 `useColorMode` Hook。`<ConfirmDialog>` 和 `<CommandPalette>` 仅为纯组件（没有配套的 `use*` Hook）。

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

## 其他导出 {#also-exported}

下面列出了 `@omnitron-dev/prism/hooks` 导出的其余 Hook 及其签名，方便直接查找所有导出的 Hook。

### 状态 {#state}

| Hook | 签名 | 功能说明 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 带 `setTrue` / `setFalse` / `toggle` 方法的布尔值，适用于每个对话框都需要的开关状态 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支持部分更新的 `setState`，用法类似类组件 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多选状态管理 —— 支持选中、取消选中、切换及全选 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 获取上一次渲染时的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 剪贴板复制，附带可自动重置的 `copied` 状态标志 |

### 定时器与生命周期 {#timers-and-lifecycle}

| Hook | 签名 | 功能说明 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 按时长倒计时；另见前文的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 可在回调变化时保持稳定并在卸载时自动清除的 `setTimeout` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 对响应式值进行防抖处理，仅在静默 `delay` 毫秒后输出最新值 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | 对函数调用进行防抖，与对值进行防抖的 `useDebounce` 相对应 |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` 对应的回调函数版本 |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 可在回调变化时保持稳定的 `setInterval`；**传入 `null` 即可暂停**，无需条件式调用 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 添加事件监听器并在组件卸载时移除，按事件名称提供完整类型推断 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 期间及首次渲染时返回 false，之后返回 true —— 用于水合防护 |
| `useMounted` | `(): UseMountedReturn` | 判断组件是否仍处于挂载状态 —— 用于保护异步完成后的回调 |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳过首次渲染的 `useLayoutEffect` |

### 布局与尺寸 {#layout-and-sizing}

| Hook | 签名 | 功能说明 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以单个值的形式返回当前断点 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次返回所有断点的状态 —— 当组件需要根据多个断点分支时适用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，但以一组布尔值返回以便条件判断 |
| `useMediaQuery` | `(query: string): boolean` | 单个媒体查询 |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 带有细粒度匹配状态的媒体查询 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 锁定页面 body 滚动 —— 模态框常用功能 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 提供 `scrollToTop` 方法及是否应显示返回顶部按钮的状态 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 同时获取多张图片的尺寸 |

### 指针与键盘 {#pointer-and-keyboard}

| Hook | 签名 | 功能说明 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 当点击发生在返回 ref 指向元素的外部时触发 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 管理弹出框的锚点与开关状态，无需绑定特定组件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Enter 键，底层基于 `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 监听 Escape 键，底层基于 `useKeyboardShortcut` |

其他页面中提到的 Hook —— 如 `useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext` 和 `useSettingsStore` —— 均从 `/components`、`/core`、`/layouts` 和 `/state` 导出，而非 `/hooks`，因此未包含在此列表中。

## 另请参阅 {#see-also}

- [组件目录](./components.md) — 与这些 Hook 配套使用的组件
- [表单](./forms.md) — 表单模式中使用的 Hook
- [netron-react Hook](../netron/react.md) — RPC 专用 Hook（从 Titan 后端获取数据时请使用这些 Hook，而非本页的 Hook）
