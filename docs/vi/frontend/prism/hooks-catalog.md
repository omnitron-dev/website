---
sidebar_position: 6
id: "vi/frontend/prism/hooks-catalog"
slug: "/vi/docs/frontend/prism/hooks-catalog"
title: "Danh mục hooks"
description: "48 React hook được export từ @omnitron-dev/prism/hooks."
locale: "vi"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "36c23d1e6d1058b1"
---

# Danh mục hooks {#hooks-catalog}

`@omnitron-dev/prism/hooks` cung cấp các hook được dùng nội bộ bởi các
component và được export để dùng trong mã nguồn của bạn. Tất cả đều an toàn
với SSR thông qua `useIsomorphicLayoutEffect` khi cần thiết.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Trạng thái & dữ liệu {#state--data}

### `useArray<T>` {#usearrayt}

Các thao tác mảng phản ứng mà không cần gọi setState thủ công:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Mảng hiện tại là `value` (không phải `items`). Giá trị trả về:

| Thành viên | Tác dụng |
| ------ | ------ |
| `value` | Mảng hiện tại |
| `setValue(items)` | Thay thế toàn bộ mảng |
| `push(item)` | Thêm vào cuối mảng |
| `pushMany(items)` | Thêm nhiều phần tử vào cuối mảng |
| `remove(itemOrPredicate)` | Xóa phần tử đầu tiên khớp với giá trị hoặc predicate |
| `removeAt(index)` | Xóa phần tử tại vị trí index |
| `removeWhere(pred)` | Xóa tất cả phần tử khớp với predicate |
| `updateAt(index, item)` | Thay thế phần tử tại vị trí index |
| `updateAtPartial(index, partial)` | Gộp cập nhật một phần tại vị trí index |
| `updateWhere(pred, update)` | Cập nhật tất cả phần tử khớp với predicate |
| `insertAt(index, item)` | Chèn vào vị trí index |
| `move(from, to)` | Sắp xếp lại vị trí |
| `swap(a, b)` | Hoán đổi hai vị trí index |
| `clear()` | Đặt lại về `[]` |
| `reset()` | Đặt lại về giá trị ban đầu |
| `reverse()` / `sort(cmp?)` | Đảo ngược / sắp xếp tại chỗ |

Cùng với các hàm hỗ trợ không làm biến đổi mảng gốc (`filter`, `find`, `findIndex`, `includes`) và
các thuộc tính đọc được tính toán (`length`, `isEmpty`, `first`, `last`).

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
Các tùy chọn: `{ initialData, immediate, onSuccess, onError }`. Unmount
trước khi resolve → state không bao giờ cập nhật (không có cảnh báo rò rỉ bộ nhớ). Đối với
biến thể fire-and-forget không theo dõi dữ liệu, xem `useAsyncFn`
(`{ execute, loading, error }`).

### `useUpdateEffect` {#useupdateeffect}

`useEffect` bỏ qua lần render đầu tiên — hữu ích khi cần "phản ứng với
thay đổi prop nhưng không chạy ở lần mount ban đầu":

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Bản sao lưu trữ phản ứng (reactive). Cả hai đều trả về một object (không phải tuple `[value, setValue]`):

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
tồn tại qua các lần tải lại trang trong phiên của tab. `useCookies(key, initialState,
options)` trả về `{ state, setState, setField, resetState }` — nó quản lý
một khóa cookie đơn lẻ, không phải một danh sách. Đi kèm với `useLocalStorage` (được re-export
từ `@omnitron-dev/prism/hooks`).

### `useConfigFromQuery` {#useconfigfromquery}

Đồng bộ **cấu hình giao diện (theme)** (preset / mode / primary / direction /
density / contrast) với các tham số truy vấn URL (query params) — dùng cho các liên kết demo/xem trước
có thể chia sẻ. Đây không phải là một hook quản lý trạng thái query tổng quát dựa trên schema.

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

Nút Quay lại (Back) và Tiếp theo (Forward) của trình duyệt sẽ cập nhật `configFromUrl`. Để đồng bộ ngược các chỉnh sửa từ
bảng cài đặt, hãy truyền `{ syncToUrl: true, values: currentSettings }`. Một
liên kết chia sẻ được mở trực tiếp sẽ được ưu tiên khi mount. Các thay đổi vẫn giữ nguyên những tham số truy vấn khác,
URL fragment và history state của router.

Các tham số được nhận diện: `preset`, `mode`, `primary` (hex), `dir`, `density`,
`contrast` (đổi tên thông qua tùy chọn `paramNames`). Đối với trạng thái query có kiểu dữ liệu tùy ý,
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
cụ thể, nhảy mỗi giây và trả về các chuỗi gồm hai chữ số.
`useCountdownSeconds(n)` là bộ đếm ngược được khởi động thủ công (lý tưởng cho bộ đếm thời gian
gửi lại mã OTP) — giá trị sẽ giữ nguyên ở `n` cho đến khi bạn gọi `start()`.

### `useThrottle<T>` {#usethrottlet}

Giới hạn tần suất cập nhật (throttle) cho một giá trị thay đổi nhanh xuống tối đa một lần mỗi `ms`:

```tsx
const throttled = useThrottle(scrollY, 100);
```

Khác với debounce — throttle phát ra giá trị ở cạnh đầu (leading edge) rồi sau đó
tối đa một lần trong mỗi khoảng thời gian cửa sổ.

### `useOnlineStatus` {#useonlinestatus}

Trạng thái `navigator.onLine` phản ứng. Trả về một object, không phải một giá trị boolean thuần túy:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

Lắng nghe các sự kiện `online` + `offline` (an toàn với SSR thông qua
`useSyncExternalStore`).

## Bố cục & kích thước {#layout--sizing}

### `useClientRect` {#useclientrect}

Kích thước khung bao (bounding rect) + kích thước cuộn. Hook này tự cung cấp ref:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Các giá trị mặc định là `0` (không bao giờ là null) và tự động cập nhật khi thay đổi kích thước (resize) / cuộn (scroll).

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Được debounce nội bộ (mặc định 100 ms) để tránh render dư thừa, đồng thời
cung cấp các biến boolean breakpoint tương thích với MUI.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` trả về vị trí cuộn `x` / `y` (không phải `scrollX` / `scrollY`)
cùng với hướng cuộn và các cờ chạm biên. `useScrollOffsetTop(defaultValue)` trả về
`{ offsetTop, elementRef }` — gắn `elementRef` để theo dõi độ lệch (offset) của một phần tử
thay vì dùng một giá trị pixel cố định.

### `useBackToTop` {#usebacktotop}

Trả về trạng thái hiển thị + hàm xử lý cuộn lên đầu trang. Ngưỡng kích hoạt là một
tham số vị trí — có thể là chuỗi `'NN%'` (tiến độ cuộn) hoặc một số pixel
(khoảng cách tính từ đáy); mặc định là `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Hiển thị & tiêu điểm (focus) {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook này trả về một callback `ref` để gắn vào phần tử (nó không nhận ref làm tham số đầu vào):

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

Hàm tải dữ liệu trả về `{ items, pageInfo: { hasNextPage, endCursor } }`;
hook sẽ làm phẳng các trang thành `items` và tự động tải thêm khi `sentinelRef`
đi vào vùng nhìn thấy. Hãy sử dụng có chừng mực — phân trang truyền thống thân thiện hơn cuộn vô hạn
đối với hầu hết các ứng dụng.

### `useFocusTrap` {#usefocustrap}

Hook này trả về `{ ref, focusFirst, focusLast }` — hãy destructure `ref`.
Tùy chọn kích hoạt là `enabled` (không phải `active`):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Giữ điều hướng phím Tab bên trong container (các tùy chọn: `enabled`,
`autoFocus`, `restoreFocus`, `focusableSelector`). Các component modal / drawer /
dialog sử dụng hook này ở bên trong.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Phím tắt là một object mô tả `{ key, ctrl?, shift?, alt?, meta? }`
(mỗi lần gọi một phím tắt), không phải chuỗi `'cmd+k'` hay một mảng:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` khớp với cả phím Ctrl hoặc Cmd. Đặt `ignoreInputs: true` để bỏ qua
phím tắt khi tiêu điểm đang nằm trong input / textarea / contenteditable
(mặc định là tắt); `enabled` bật/tắt hoàn toàn bộ lắng nghe sự kiện.

## Tương tác {#interaction}

### `useDoubleClick` {#usedoubleclick}

Phân biệt nhấp chuột đơn và nhấp đúp (tích hợp sẵn độ trễ để nhấp chuột đơn
chỉ kích hoạt sau khoảng thời gian chờ nhấp đúp). Các tùy chọn gồm `click`,
`doubleClick`, `timeout`; hook trả về một trình xử lý sự kiện click duy nhất:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Kích hoạt truy vấn theo yêu cầu thay vì ngay khi mount. Truyền vào một hàm truy vấn;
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

Hook `useMutation` của Prism trả về `{ mutate, isLoading, isSuccess, isError,
isIdle, data, error, reset }` — hãy thực hiện cập nhật lạc quan (optimistic updates) trong `onMutate` và hoàn tác
trong `onError` (không có tùy chọn `optimistic`/`rollback` riêng biệt).

Đối với các mutation RPC, hãy ưu tiên dùng `useMutation` từ
`@omnitron-dev/netron-react` — nó tích hợp sẵn với bộ nhớ đệm (cache).
Phiên bản của Prism dành cho các thao tác không dùng RPC.

### `usePopoverHover` {#usepopoverhover}

Trạng thái đóng/mở popover được quản lý bằng thao tác di chuột (hover). Trả về ref của phần tử kích hoạt + các hàm xử lý
mở/đóng + phần tử neo (không có các gói `triggerProps` / `popoverProps`):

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

Trả về `{ visible, toggle, show, hide, type }` (trạng thái + các hàm hỗ trợ, không phải một
nút dựng sẵn). Gắn `type` và `toggle` vào phần tử trang trí (adornment) của riêng bạn:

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

## SSR & tính đồng hình (isomorphism) {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

Dùng `useLayoutEffect` ở phía client; dùng `useEffect` ở phía server — tránh
các cảnh báo SSR:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Sử dụng bất cứ khi nào effect của bạn cần thực thi đồng bộ sau khi render
và ứng dụng có dùng SSR.

## Các hook được component sử dụng nội bộ {#hooks-used-internally-by-components}

Các hook này được export nhưng thường được dùng gián tiếp thông qua component
tương ứng:

| Hook | Component / phạm vi |
| ---- | --------- |
| `useMenu` | `<Menu>` (từ `@omnitron-dev/prism`) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — chỉ quản lý trạng thái mở và chỉ số; component tự quản lý mức thu phóng (zoom) |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (từ `/core`) |
| `useSettingsStore` | cài đặt / chế độ giao diện / mật độ hiển thị (từ `/state`) |
| `useLayoutContext` | bố cục (từ `/layouts`) |

`useCarousel` cố tình không có trong bảng trên. Nó export
trạng thái carousel — chỉ số, giới hạn, tự động phát — cho một slider do bạn tự
render, và nó **không** điều khiển `<Carousel>`: component đó giữ
bản sao riêng của cùng trạng thái và không nhận prop điều khiển (controlled props), vì vậy mọi thao tác
với hook đều không thể làm nó dịch chuyển. Hãy chỉ chọn sử dụng một trong hai.

Chế độ tối (Dark mode) được điều khiển thông qua `useSettingsStore` (`mode`, `setMode`,
`toggleMode`) — không có hook `useColorMode`. `<ConfirmDialog>` và
`<CommandPalette>` chỉ có dạng component (không có hook `use*` đi kèm).

## Các mẫu kết hợp (Composition patterns) {#composition-patterns}

Các hook có thể kết hợp tự do với nhau:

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

Có thêm hai mươi mốt hook được export từ `@omnitron-dev/prism/hooks` nhưng chưa
có mục riêng ở đây. Chúng được liệt kê kèm signature thực tế thay vì viết thành
các ví dụ tự chế — mục đích của phần này là cho biết chúng tồn tại và có thể
tìm thấy được, vốn là thông tin còn thiếu trước đây.

### Trạng thái {#state}

| Hook | Signature | Chức năng |
| ---- | --------- | --------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Giá trị boolean kèm `setTrue` / `setFalse` / `toggle`, dành cho trạng thái đóng-mở mà mọi dialog đều cần |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | `setState` hỗ trợ cập nhật từng phần, tương tự như trong class component |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Trạng thái chọn nhiều — chọn, bỏ chọn, bật/tắt, chọn tất cả |
| `usePrevious` | `<T>(value: T): T \| undefined` | Giá trị từ lần render trước đó |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Sao chép vào clipboard kèm cờ `copied` tự động đặt lại |

### Bộ hẹn giờ và vòng đời {#timers-and-lifecycle}

| Hook | Signature | Chức năng |
| ---- | --------- | --------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Đếm ngược từ một khoảng thời gian; xem thêm `useCountdownDate` / `useCountdownSeconds` ở trên |
| `useTimeout` | `(callback: () => void, delay: number)` | `setTimeout` giữ nguyên hoạt động khi callback thay đổi và tự hủy khi unmount |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | Debounce lời gọi hàm, trong khi `useDebounce` debounce giá trị |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | Phiên bản dành cho callback của `useThrottle` |
| `useInterval` | `(callback: () => void, delay: number \| null)` | `setInterval` giữ nguyên hoạt động khi callback thay đổi; **`null` sẽ tạm dừng** thay vì phải dùng hook có điều kiện |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Thêm listener và tự gỡ khi unmount, được định kiểu theo tên sự kiện |
| `useIsClient` | `(): UseIsClientReturn` | Trả về false trong quá trình SSR và lần render đầu tiên, sau đó là true — lớp bảo vệ hydration |
| `useMounted` | `(): UseMountedReturn` | Cho biết component có còn đang mount hay không — dùng để kiểm tra khi hoàn tất các tác vụ bất đồng bộ |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | `useLayoutEffect` bỏ qua lần render đầu tiên |

### Bố cục và kích thước {#layout-and-sizing}

| Hook | Signature | Chức năng |
| ---- | --------- | --------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Breakpoint hiện tại dưới dạng một giá trị đơn |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Trạng thái của mọi breakpoint cùng lúc — dùng khi component rẽ nhánh theo nhiều breakpoint |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Tương tự như trên, dưới dạng tập hợp các giá trị boolean để rẽ nhánh |
| `useMediaQuery` | `(query: string): boolean` | Một media query đơn lẻ |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Một media query kèm trạng thái khớp được tách riêng |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Khóa cuộn trang của body — tính năng cần thiết cho modal |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` kèm cờ cho biết có nên hiển thị nút hay không |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Kích thước của nhiều hình ảnh cùng lúc |

### Con trỏ và bàn phím {#pointer-and-keyboard}

| Hook | Signature | Chức năng |
| ---- | --------- | --------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Kích hoạt khi người dùng nhấp chuột ra bên ngoài ref được trả về |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Trạng thái neo (anchor) và đóng/mở cho popover mà không cần component |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Phím Enter, thay cho `useKeyboardShortcut` |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | Phím Escape, thay cho `useKeyboardShortcut` |

Các hook được nhắc đến ở các trang khác — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useLayoutContext`,
`useSettingsStore` — được export từ `/components`, `/core`, `/layouts` và
`/state` thay vì từ `/hooks`, đó là lý do chúng không có mặt trong danh sách này.

## Xem thêm {#see-also}

- [Danh mục components](./components.md) — các component đi kèm
  với những hook này
- [Biểu mẫu](./forms.md) — các hook dùng trong các mẫu biểu mẫu
- [Các hook của netron-react](../netron/react.md) — các hook dành riêng cho RPC
  (hãy dùng những hook đó, không dùng các hook ở đây, để fetch dữ liệu từ backend Titan)
