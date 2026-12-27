---
sidebar_position: 6
id: "zh/frontend/prism/hooks-catalog"
slug: "/zh/docs/frontend/prism/hooks-catalog"
title: "Hooks 目录"
description: "从 @omnitron-dev/prism/hooks 导出的 48 个 React Hook。"
locale: "zh"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Hooks 目录 {#hooks-catalog}

`@omnitron-dev/prism/hooks` 提供了组件内部使用的 Hook，同时也向你的代码开放。所有 Hook 在需要时均通过 `useIsomorphicLayoutEffect` 保证 SSR 安全。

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
| `push(item)` | 追加元素 |
| `pushMany(items)` | 批量追加元素 |
| `remove(itemOrPredicate)` | 移除第一个匹配值或满足谓词的元素 |
| `removeAt(index)` | 按索引移除元素 |
| `removeWhere(pred)` | 移除所有满足谓词的元素 |
| `updateAt(index, item)` | 按索引替换元素 |
| `updateAtPartial(index, partial)` | 按索引合并局部更新 |
| `updateWhere(pred, update)` | 更新所有满足谓词的元素 |
| `insertAt(index, item)` | 按索引插入元素 |
| `move(from, to)` | 调整元素顺序 |
| `swap(a, b)` | 交换两个索引位置的元素 |
| `clear()` | 重置为 `[]` |
| `reset()` | 重置为初始值 |
| `reverse()` / `sort(cmp?)` | 就地重排 |

此外还提供非变更辅助方法（`filter`、`find`、`findIndex`、`includes`）以及计算属性读取（`length`、`isEmpty`、`first`、`last`）。

### `useAsync<T>` {#useasynct}

生命周期安全的异步状态——可妥善处理请求期间组件卸载的情况。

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

返回 `{ data, loading, error, execute, reset, setData, setError }`。配置项为 `{ initialData, immediate, onSuccess, onError }`。若在 Promise resolve 前组件卸载，状态不会更新（无内存泄漏警告）。如果需要不跟踪数据的即发即弃（fire-and-forget）变体，请使用 `useAsyncFn`（`{ execute, loading, error }`）。

### `useUpdateEffect` {#useupdateeffect}

跳过首次渲染的 `useEffect`——适用于“仅响应 prop 变化，而不在初始挂载时执行”的场景：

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

`useSessionStorage` 返回 `{ state, setState, remove, hasValue }`，并在同一标签页会话的页面重载后保留状态。`useCookies(key, initialState, options)` 返回 `{ state, setState, setField, resetState }`——它管理单个 cookie 键，而非列表。可与 `useLocalStorage`（从 `@omnitron-dev/prism/hooks` 重新导出）搭配使用。

### `useConfigFromQuery` {#useconfigfromquery}

将**主题配置**（preset / mode / primary / direction / density / contrast）与 URL 查询参数同步，适用于可分享的演示/预览链接。它并非通用的基于 schema 的查询状态 Hook。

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

浏览器的后退和前进操作会更新 `configFromUrl`。若要同步设置面板中的修改，请传入 `{ syncToUrl: true, values: currentSettings }`。组件挂载时，传入的分享链接参数具有最高优先级。变更时会保留其他查询参数、URL 片段以及路由器的历史状态。

可识别的参数包括：`preset`、`mode`、`primary`（十六进制颜色值）、`dir`、`density`、`contrast`（可通过 `paramNames` 选项重命名）。如需任意类型的查询状态，请自行解析 `URLSearchParams` 或使用路由加载器（router loader）。

## 定时器与生命周期 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` 倒计时至指定时间戳，每秒更新一次并返回两位数的字符串。`useCountdownSeconds(n)` 是手动启动的倒计时（非常适合验证码重发计时器）——在调用 `start()` 之前，它会一直保持在 `n`。

### `useThrottle<T>` {#usethrottlet}

对快速变化的值进行节流，每 `ms` 毫秒最多触发一次更新：

```tsx
const throttled = useThrottle(scrollY, 100);
```

与防抖（debounce）不同——节流（throttle）会在窗口期开始时立即触发一次，之后每个窗口期内最多再触发一次。

### `useOnlineStatus` {#useonlinestatus}

响应式的 `navigator.onLine`。返回一个对象，而非单纯的布尔值：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

监听 `online` 和 `offline` 事件（通过 `useSyncExternalStore` 保证 SSR 安全）。

## 布局与尺寸 {#layout--sizing}

### `useClientRect` {#useclientrect}

边界矩形与滚动尺寸信息。该 Hook 会直接提供 ref：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

默认值均为 `0`（永不为 null），并在窗口调整大小或滚动时更新。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

内部带有防抖处理（默认 100 ms）以避免频繁重渲染导致的抖动，并暴露了与 MUI 对齐的断点布尔值。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` 返回滚动位置 `x` / `y`（而非 `scrollX` / `scrollY`），以及滚动方向和边缘状态标志。`useScrollOffsetTop(defaultValue)` 返回 `{ offsetTop, elementRef }`——挂载 `elementRef` 即可跟踪元素的偏移量，而无需使用固定像素值。

### `useBackToTop` {#usebacktotop}

返回显示状态以及回到顶部处理函数。阈值为位置参数——可以是表示滚动进度的 `'NN%'` 字符串，也可以是表示距底部距离的像素数值；默认为 `'90%'`：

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

该 Hook 返回用于挂载的 `ref` 回调（它不接受 ref 参数）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

返回 `{ ref, entry, isIntersecting, disconnect }`。这是实现懒加载模式的基础。

### `useInfiniteScroll` {#useinfinitescroll}

接收一个分页请求函数（而非 `hasMore`/`onLoadMore` 配置），并由其自身管理分页状态：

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

请求函数返回 `{ items, pageInfo: { hasNextPage, endCursor } }`；该 Hook 会将各页数据展平到 `items` 中，并在 `sentinelRef` 进入视口时自动加载下一页。请谨慎使用——对于大多数应用而言，传统分页比无限滚动体验更友好。

### `useFocusTrap` {#usefocustrap}

该 Hook 返回 `{ ref, focusFirst, focusLast }`——请从中解构出 `ref`。启用选项为 `enabled`（而非 `active`）：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

将 Tab 键焦点导航限制在容器内部（配置项：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。模态框、抽屉和对话框组件内部均使用了此 Hook。

### `useKeyboardShortcut` {#usekeyboardshortcut}

快捷键是一个描述对象 `{ key, ctrl?, shift?, alt?, meta? }`（每次调用对应一个快捷键），而非 `'cmd+k'` 字符串或数组：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` 会同时匹配 Ctrl 或 Cmd 键。设置 `ignoreInputs: true` 可在焦点位于 input / textarea / contenteditable 元素内时禁用快捷键（默认关闭）；`enabled` 用于整体开关监听器。

## 交互 {#interaction}

### `useDoubleClick` {#usedoubleclick}

区分单击与双击（内置延迟机制，使单击仅在双击时间窗口结束后触发）。配置项包括 `click`、`doubleClick`、`timeout`；该 Hook 返回一个统一的点击事件处理函数：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

按需触发查询，而非在组件挂载时自动执行。传入查询函数，随后调用 `query(variables)` 即可执行：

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

Prism 的 `useMutation` 返回 `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }`——请在 `onMutate` 中执行乐观更新，并在 `onError` 中进行回滚（没有单独的 `optimistic`/`rollback` 配置项）。

对于 RPC 变更操作，建议优先使用 `@omnitron-dev/netron-react` 中的 `useMutation`——它与缓存系统集成。Prism 的版本适用于非 RPC 操作。

### `usePopoverHover` {#usepopoverhover}

由悬停事件管理的弹出框（Popover）打开状态。返回触发器 ref、打开/关闭处理函数以及锚点元素（不提供打包的 `triggerProps` / `popoverProps` 对象）：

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

返回 `{ visible, toggle, show, hide, type }`（仅包含状态与辅助方法，并非预构建按钮）。请将 `type` 和 `toggle` 绑定到你自己的输入框装饰元素上：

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

每当你的副作用需要在渲染后同步执行且应用启用了 SSR 时，都应使用此 Hook。

## 组件内部使用的 Hook {#hooks-used-internally-by-components}

以下 Hook 虽然对外导出，但通常通过对应的组件间接使用：

| Hook | 组件 / 所属模块 |
| ---- | --------- |
| `useMenu` | `<Menu>`（来自 `@omnitron-dev/prism`） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 仅提供打开状态与索引；缩放逻辑由组件内部管理 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（来自 `/core`） |
| `useSettingsStore` | 设置 / 主题模式 / 密度（来自 `/state`） |
| `useLayoutContext` | 布局（来自 `/layouts`） |

`useCarousel` 刻意未包含在该表格中。它导出轮播状态（索引、边界、自动播放）供你自行渲染滑块组件使用，而**不会**驱动 `<Carousel>`：该组件内部维护着自己的同款状态副本且不接受受控属性，因此通过该 Hook 所做的任何操作都无法控制 `<Carousel>` 的切换。两者请择一使用。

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

## 其他导出项 {#also-exported}

`@omnitron-dev/prism/hooks` 还导出了另外 21 个未在正文中单独列举的 Hook。这里直接列出它们的真实签名，而不编造示例——本节的目的在于表明它们确实存在且易于检索，这正是此前文档所欠缺的。

### 状态 {#state}

| Hook | 签名 | 作用 |
| ---- | ---- | ---- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 带有 `setTrue` / `setFalse` / `toggle` 的布尔值，适用于每个对话框都需要的开关状态 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 支持部分更新的 `setState`，类似类组件的用法 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 多选状态——支持选择、取消选择、切换与全选 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 上一次渲染时的值 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 复制文本并提供会自动重置的 `copied` 标志 |

### 定时器与生命周期 {#timers-and-lifecycle}

| Hook | 签名 | 作用 |
| ---- | ---- | ---- |
| `useCountdown` | `(options: UseCountdownOptions)` | 从指定时长开始倒计时；另见上文的 `useCountdownDate` / `useCountdownSeconds` |
| `useTimeout` | `(callback: () => void, delay: number)` | 在回调函数变化时保持有效并在卸载时自动清除的 `setTimeout` |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 对调用进行防抖，而 `useDebounce` 是对值进行防抖 |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | 与 `useThrottle` 对应的回调节流版本 |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 在回调函数变化时保持有效的 `setInterval`；**传入 `null` 即可暂停**，无需条件调用 Hook |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 添加事件监听器并在卸载时移除，按事件名称提供类型约束 |
| `useIsClient` | `(): UseIsClientReturn` | 在 SSR 阶段和首次渲染时为 `false`，之后为 `true`——用于水合（hydration）保护 |
| `useMounted` | `(): UseMountedReturn` | 判断组件是否仍处于挂载状态——用于保护异步操作完成后的回调 |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 跳过首次渲染的 `useLayoutEffect` |

### 布局与尺寸 {#layout-and-sizing}

| Hook | 签名 | 作用 |
| ---- | ---- | ---- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 以单一值形式返回当前断点 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 一次返回所有断点的状态——当组件需要根据多个断点进行分支判断时使用 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同上，但以一组布尔值的形式返回以便分支判断 |
| `useMediaQuery` | `(query: string): boolean` | 单个媒体查询 |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 返回带有拆分匹配状态的媒体查询结果 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | 锁定 `body` 滚动——模态框所需的行为 |
| `useScrollToTop` | `(options?: { threshold?: number })` | 返回 `scrollToTop` 函数以及是否应显示返回顶部按钮的状态 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 一次获取多张图片的尺寸 |

### 指针与键盘 {#pointer-and-keyboard}

| Hook | 签名 | 作用 |
| ---- | ---- | ---- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 当点击发生在所返回 `ref` 元素的外部时触发 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 提供弹出层（popover）的锚点与打开状态，无需依赖特定组件 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基于 `useKeyboardShortcut` 封装的 Enter 键监听 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | 基于 `useKeyboardShortcut` 封装的 Escape 键监听 |

其他页面中提到的 Hook——`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useLayoutContext`、`useSettingsStore`——是从 `/components`、`/core`、`/layouts` 和 `/state` 导出的，而非来自 `/hooks`，因此未包含在此列表中。

## 另请参阅 {#see-also}

- [组件目录](./components.md) —— 与这些 Hook 配套使用的组件
- [表单](./forms.md) —— 用于表单模式中的 Hook
- [netron-react Hook](../netron/react.md) —— RPC 专用 Hook（从 Titan 后端获取数据时应使用这些 Hook，而非本页的 Hook）
