---
sidebar_position: 6
id: "vi/frontend/prism/hooks-catalog"
slug: "/vi/docs/frontend/prism/hooks-catalog"
title: "Danh mục hooks"
description: "55 React hook được export từ @omnitron-dev/prism/hooks."
locale: "vi"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Danh mục hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` cung cấp các hook được sử dụng nội bộ bởi các
component và được export để bạn dùng trong mã nguồn của mình. Tất cả đều an toàn với SSR thông qua
`useIsomorphicLayoutEffect` khi cần thiết.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Trạng thái & dữ liệu {#state--data}

### `useArray<T>` {#usearrayt}

Các thao tác mảng reactive mà không cần gọi setState thủ công:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Mảng hiện tại là `value` (không phải `items`). Giá trị trả về:

| Thành phần | Tác dụng |
| ------ | ------ |
| `value` | Mảng hiện tại |
| `setValue(items)` | Thay thế toàn bộ mảng |
| `push(item)` | Thêm vào cuối mảng |
| `pushMany(items)` | Thêm nhiều phần tử vào cuối mảng |
| `remove(itemOrPredicate)` | Xóa phần tử đầu tiên khớp với giá trị hoặc predicate |
| `removeAt(index)` | Xóa tại vị trí index |
| `removeWhere(pred)` | Xóa tất cả phần tử khớp với predicate |
| `updateAt(index, item)` | Thay thế phần tử tại vị trí index |
| `updateAtPartial(index, partial)` | Gộp cập nhật từng phần tại vị trí index |
| `updateWhere(pred, update)` | Cập nhật tất cả phần tử khớp với predicate |
| `insertAt(index, item)` | Chèn phần tử tại vị trí index |
| `move(from, to)` | Sắp xếp lại vị trí |
| `swap(a, b)` | Hoán đổi hai vị trí index |
| `clear()` | Đặt lại thành `[]` |
| `reset()` | Đặt lại về giá trị ban đầu |
| `reverse()` / `sort(cmp?)` | Sắp xếp lại trực tiếp trên mảng |

Cùng với các hàm trợ giúp không làm biến đổi mảng (`filter`, `find`, `findIndex`, `includes`) và
các thuộc tính đọc được tính toán sẵn (`length`, `isEmpty`, `first`, `last`).

### `useAsync<T>` {#useasynct}

Trạng thái bất đồng bộ an toàn theo vòng đời — xử lý trường hợp unmount trong khi đang fetch.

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

Trả về `{ data, loading, error, execute, reset, setData, setError }`.
Tùy chọn: `{ initialData, immediate, onSuccess, onError }`. Nếu unmount
trước khi resolve → state sẽ không bao giờ cập nhật (không có cảnh báo rò rỉ bộ nhớ). Đối với
biến thể fire-and-forget không theo dõi dữ liệu, hãy xem `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` bỏ qua lần render đầu tiên — hữu ích cho trường hợp "phản ứng khi
prop thay đổi nhưng không chạy ở lần mount ban đầu":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Bản sao lưu trữ reactive. Cả hai đều trả về một object (không phải tuple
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

`useSessionStorage` trả về `{ state, setState, remove, hasValue }` và
giữ nguyên dữ liệu qua các lần tải lại trong phiên tab. `useCookies(key, initialState,
options)` trả về `{ state, setState, setField, resetState }` — hook này quản lý
một key cookie duy nhất, không phải một danh sách. Dùng kết hợp với `useLocalStorage` (được re-export
từ `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Đồng bộ **cấu hình theme** (preset / mode / primary / direction /
density / contrast) với các tham số truy vấn URL — phục vụ cho các liên kết demo/xem trước
có thể chia sẻ. Đây không phải là một hook quản lý query-state tổng quát dựa trên schema.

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

Nút Back và Forward của trình duyệt sẽ cập nhật `configFromUrl`. Để đồng bộ ngược các chỉnh sửa từ
bảng cài đặt, hãy truyền `{ syncToUrl: true, values: currentSettings }`. Liên kết
được chia sẻ truyền vào sẽ được ưu tiên khi mount. Các thay đổi vẫn giữ nguyên các
tham số truy vấn khác, URL fragment và history state của router.

Các tham số được nhận diện: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (đổi tên thông qua tùy chọn `paramNames`). Đối với query-state có kiểu dữ liệu tùy ý,
hãy tự phân tích `URLSearchParams` hoặc sử dụng router loader.

## Bộ đếm thời gian & vòng đời {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` đếm ngược đến một mốc thời gian
cụ thể, nhảy mỗi giây và trả về các chuỗi hai chữ số.
`useCountdownSeconds(n)` là bộ đếm ngược khởi động thủ công (lý tưởng cho bộ đếm
gửi lại OTP) — nó giữ nguyên ở mức `n` cho đến khi bạn gọi `start()`.

### `useThrottle<T>` {#usethrottlet}

Giới hạn tần suất (throttle) một giá trị thay đổi nhanh xuống tối đa một lần cập nhật mỗi `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Khác với debounce — throttle phát ra giá trị ở đầu chu kỳ (leading edge), sau đó
tối đa một lần trong mỗi khoảng thời gian.

### `useOnlineStatus` {#useonlinestatus}

`navigator.onLine` dạng reactive. Trả về một object chứ không phải giá trị boolean thuần túy:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lắng nghe các sự kiện `online` + `offline` (an toàn với SSR thông qua
`useSyncExternalStore`).

## Bố cục & kích thước {#layout--sizing}

### `useClientRect` {#useclientrect}

Bounding rect + kích thước cuộn. Hook này tự cung cấp ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Các giá trị mặc định là `0` (không bao giờ là null) và cập nhật khi thay đổi kích thước / cuộn trang.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Được debounce nội bộ (mặc định 100 ms) để tránh render dư thừa liên tục, và
cung cấp các giá trị boolean breakpoint tương thích với MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` trả về vị trí cuộn `x` / `y` (không phải `scrollX` / `scrollY`)
kèm theo hướng cuộn + các cờ chạm mép. `useScrollOffsetTop(defaultValue)` trả về
`{ offsetTop, elementRef }` — gắn `elementRef` để theo dõi offset của một phần tử
thay vì dùng giá trị pixel cố định.

### `useBackToTop` {#usebacktotop}

Trả về trạng thái hiển thị + hàm xử lý cuộn lên đầu trang. Ngưỡng kích hoạt là
một đối số theo vị trí — một chuỗi `'NN%'` (tiến độ cuộn) hoặc một số pixel
(khoảng cách từ cuối trang); mặc định `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Hiển thị & tiêu điểm {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook trả về callback `ref` để gắn vào phần tử (nó không nhận ref làm đối số):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

Trả về `{ ref, entry, isIntersecting, disconnect }`. Nền tảng cho
các mẫu tải lười (lazy-loading).

### `useInfiniteScroll` {#useinfinitescroll}

Nhận vào một hàm tải trang (không phải cấu hình `hasMore`/`onLoadMore`) và
tự quản lý trạng thái phân trang:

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

Hàm fetch trả về `{ items, pageInfo: { hasNextPage, endCursor } }`;
hook sẽ làm phẳng các trang thành `items` và tự động tải thêm khi `sentinelRef`
đi vào vùng giao cắt. Hãy sử dụng có chừng mực — phân trang truyền thống thân thiện hơn cuộn
vô hạn đối với hầu hết các ứng dụng.

### `useFocusTrap` {#usefocustrap}

Hook trả về `{ ref, focusFirst, focusLast }` — hãy destructure lấy `ref`.
Tùy chọn kích hoạt là `enabled` (không phải `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Giữ điều hướng phím Tab nằm gọn bên trong container (các tùy chọn: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Các component modal / drawer /
dialog sử dụng hook này ở bên trong.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Phím tắt là một object mô tả `{ key, ctrl?, shift?, alt?, meta? }`
(một phím tắt cho mỗi lần gọi), không phải chuỗi `'cmd+k'` hay một mảng:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` khớp với cả phím Ctrl hoặc Cmd. Đặt `ignoreInputs: true` để tắt
phím tắt khi con trỏ đang focus trong input / textarea / contenteditable
(mặc định là tắt); `enabled` bật/tắt hoàn toàn bộ lắng nghe sự kiện.

## Tương tác {#interaction}

### `useDoubleClick` {#usedoubleclick}

Phân biệt nhấp đơn và nhấp đúp (có độ trễ tích hợp sẵn để sự kiện nhấp đơn
chỉ kích hoạt sau khoảng thời gian chờ nhấp đúp). Các tùy chọn gồm `click`,
`doubleClick`, `timeout`; hook trả về một hàm xử lý click duy nhất:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Kích hoạt truy vấn theo yêu cầu thay vì tự động chạy khi mount. Truyền vào một hàm truy vấn;
gọi `query(variables)` để thực thi:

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

Trả về `{ data, error, isLoading, isSuccess, isError, isCalled,
isFetching, isRefetching, query, refetch, reset, setData }` cùng các tùy chọn
`cacheTime` / `staleTime` / `retry`.

### `useMutation` (của Prism) {#usemutation-prisms}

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

`useMutation` của Prism trả về `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — thực hiện cập nhật lạc quan (optimistic updates) trong `onMutate` và hoàn
tác trong `onError` (không có tùy chọn `optimistic`/`rollback` riêng biệt).

Đối với các mutation RPC, hãy ưu tiên sử dụng `useMutation` từ
`@omnitron-dev/netron-react` — hook đó tích hợp sẵn với cache.
Phiên bản của Prism dành cho các thao tác không phải RPC.

### `usePopoverHover` {#usepopoverhover}

Trạng thái đóng/mở popover được quản lý theo thao tác hover. Trả về trigger ref + các hàm xử lý
mở/đóng + phần tử neo (không gộp sẵn thành `triggerProps` / `popoverProps`):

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

Trả về `{ visible, toggle, show, hide, type }` (trạng thái + các hàm trợ giúp, không phải
nút dựng sẵn). Gắn `type` và `toggle` vào thành phần trang trí (adornment) của riêng bạn:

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

## SSR & tính đẳng cấu {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

Là `useLayoutEffect` ở phía client; `useEffect` ở phía server — giúp tránh
các cảnh báo SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Sử dụng bất cứ khi nào effect của bạn cần thực thi đồng bộ ngay sau khi render
và ứng dụng có chạy SSR.

## Các hook được dùng nội bộ bởi component {#hooks-used-internally-by-components}

Các hook này được export ra ngoài nhưng thường được sử dụng thông qua
component tương ứng:

| Hook | Component / phạm vi |
| ---- | --------- |
| `useMenu` | `<Menu>` (từ `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — chỉ quản lý trạng thái mở và index; component tự quản lý thao tác thu phóng |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (từ `/core`) |
| `useSettingsStore` | cài đặt / chế độ theme / mật độ hiển thị (từ `/state`) |
| `useLayoutContext` | bố cục (từ `/layouts`) |

`useCarousel` cố ý không có mặt trong bảng trên. Hook này xuất ra
trạng thái của carousel — index, giới hạn, tự động phát — cho một slider mà bạn tự
render, và nó **không** điều khiển `<Carousel>`: component đó tự giữ
một bản sao riêng của cùng trạng thái và không nhận controlled props, vì vậy không có thao tác nào
bạn làm với hook này có thể điều khiển được nó. Hãy chỉ chọn dùng một trong hai.

Chế độ tối (dark mode) được điều khiển thông qua `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — không có hook `useColorMode`. `<ConfirmDialog>` và
`<CommandPalette>` chỉ có ở dạng component (không có hook `use*` đi kèm).

## Các mẫu kết hợp {#composition-patterns}

Các hook có thể kết hợp tự do:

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

## Các hook khác được export {#also-exported}

Các hook khác được export từ `@omnitron-dev/prism/hooks` được liệt kê dưới đây cùng với chữ ký của chúng để bạn có thể tra cứu trực tiếp mọi hook được export.

### Trạng thái {#state}

| Hook | Chữ ký | Công dụng |
| ---- | ------ | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Giá trị boolean với `setTrue` / `setFalse` / `toggle`, dành cho trạng thái đóng/mở mà mọi hộp thoại đều cần |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` với cập nhật từng phần, tương tự như trong class component |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Trạng thái chọn nhiều mục — chọn, bỏ chọn, bật/tắt, chọn tất cả |
| `usePrevious` | `<T>(value: T): T \| undefined` | Giá trị từ lần render trước |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Sao chép kèm theo cờ `copied` tự động đặt lại |

### Bộ đếm thời gian và vòng đời {#timers-and-lifecycle}

| Hook | Chữ ký | Công dụng |
| ---- | ------ | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Đếm ngược từ một khoảng thời gian; xem thêm `useCountdownDate` / `useCountdownSeconds` ở trên |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` giữ nguyên hiệu lực khi callback thay đổi và tự xóa khi unmount |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Debounce một giá trị reactive và chỉ phát ra sau `delay` ms không có thay đổi |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | Debounce lời gọi hàm, trong khi `useDebounce` debounce giá trị |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Phiên bản dành cho callback của `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` giữ nguyên hiệu lực khi callback thay đổi; **`null` sẽ tạm dừng bộ đếm** thay vì yêu cầu hook có điều kiện |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Thêm listener và gỡ bỏ khi unmount, được định kiểu theo tên sự kiện |
| `useIsClient` | `(): UseIsClientReturn` | Trả về false trong quá trình SSR và lần render đầu tiên, sau đó là true — dùng để kiểm soát quá trình hydration |
| `useMounted` | `(): UseMountedReturn` | Cho biết component có còn đang mount hay không — dùng để kiểm tra an toàn khi hoàn tất tác vụ bất đồng bộ |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` bỏ qua lần render đầu tiên |

### Bố cục và kích thước {#layout-and-sizing}

| Hook | Chữ ký | Công dụng |
| ---- | ------ | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Breakpoint hiện tại dưới dạng một giá trị đơn |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Trạng thái của mọi breakpoint cùng lúc — hãy dùng hook này khi component cần rẽ nhánh theo nhiều breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Tương tự như trên, dưới dạng một tập các giá trị boolean để rẽ nhánh |
| `useMediaQuery` | `(query: string): boolean` | Một truy vấn media query |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Một truy vấn media query với trạng thái khớp được tách riêng |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Khóa cuộn của body — thứ mà modal cần |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` kèm theo trạng thái có nên hiển thị nút hay không |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Lấy kích thước của nhiều ảnh cùng lúc |

### Con trỏ và bàn phím {#pointer-and-keyboard}

| Hook | Chữ ký | Công dụng |
| ---- | ------ | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Kích hoạt khi người dùng nhấp chuột ra ngoài ref trả về |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Trạng thái neo (anchor) + đóng/mở cho popover mà không cần component riêng |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Bắt phím Enter, xây dựng trên `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Bắt phím Escape, xây dựng trên `useKeyboardShortcut` |

Các hook được nhắc đến ở các trang khác — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — được export từ `/components`,
`/core`, `/layouts` và `/state` thay vì từ `/hooks`, đó là lý do chúng
không nằm trong danh sách này.

## Xem thêm {#see-also}

- [Danh mục component](./components.md) — các component đi kèm
  với những hook này
- [Biểu mẫu](./forms.md) — các hook dùng trong các mẫu biểu mẫu (form)
- [Hook của netron-react](../netron/react.md) — các hook đặc thù cho RPC
  (hãy dùng các hook đó, thay vì các hook ở đây, để lấy dữ liệu từ backend Titan)
