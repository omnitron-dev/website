---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham chiếu theo từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Điều hướng giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Bố trí trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian nghiên cứu](./research.md) |

Sử dụng [các block](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo thuộc về ví dụ này.

<PrismExample example="alert" hydrate="visible" locale="vi" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm |
| `onClose` | `() => void` | — | Callback đóng (chỉ render nút đóng khi `closable={true}`) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ nổi bật về mặt thị giác |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng (bắt buộc để `onClose` render ra nút) |

**`<FormAlert>`** là bề mặt chuẩn cho các lỗi biểu mẫu **nội tuyến (inline)** — toast/snackbar được dành riêng cho các sự kiện nền nhất thời. Mặc định prop là `severity="error"`; truyền nội dung thông báo qua **children** (không có prop `error`). Khi bật `autoScroll`, component tôn trọng `prefers-reduced-motion: reduce` (sử dụng `behavior: 'instant'` thay vì `'smooth'`). Kết hợp với `react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Thông báo cập nhật {#update-notices}

Giữ trình soạn thảo luôn được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ công bố `{ "version": "…" }`
tại `/build.json` và HTML chứa thẻ `<meta name="build">` tương ứng.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

Bộ đọc ở trên chỉ so sánh các build ID. Đối với trạng thái bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy có quyền xác nhận hoặc kết thúc việc tạm giữ (hold) một cách rõ ràng. Quyết định cách hiển thị từng trạng thái trước khi bật phản hồi chặn (blocking response).

| Snapshot | Những gì người dùng thấy | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn (nonblocking) | `checkAt` tùy chọn (tính bằng epoch mili-giây) yêu cầu thực hiện một lần đọc khác. Chạm mốc thời gian này không thể tự động bắt đầu trạng thái hold. |
| `holding` | Một modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau khi nhận từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang hold. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer theo vòng đời component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc sẽ hết thời gian chờ (timeout) sau 5 giây. Các tab bị ẩn hoặc ngoại tuyến sẽ ngừng polling và kiểm tra lại khi quay trở lại. Một lần đọc thất bại đơn lẻ không thể xóa trạng thái hold. Hãy giữ biểu mẫu được mount phía sau modal. Phím Escape và việc nhấp vào backdrop không thể đóng modal này. Monitor không bao giờ tự tải lại tab hoặc thử lại thao tác của người dùng.
Để khởi tạo monitor trong module bootstrap sớm hoặc mã trung lập với máy chủ
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (cùng các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — subpath này export cùng một factory
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` bên trong entry UI.
Xem cách [Console xử lý route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ điều hướng bàn phím được sử dụng bởi Console và các không gian
nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
host cung cấp danh sách đã phân quyền và phân trang `items: NotificationCenterItem[]`,
`unreadCount`, trạng thái lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
tùy chọn `onMarkAllRead`.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="vi" />

Các thông báo toàn cục nhất thời. `<PrismProvider>` **không** tự động mount
snackbar host — hãy bọc ứng dụng của bạn bằng `<SnackbarProvider>` (từ
`@omnitron-dev/prism/components/snackbar` hoặc `@omnitron-dev/prism`) trước khi
gọi `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các phương thức rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`
và `sx` trên `<SnackbarProvider>` (`maxSnackbars` được khai báo trong kiểu props
để tương thích nhưng bị bỏ qua lúc chạy: tối đa một snackbar được render tại một thời điểm,
và mỗi lần gọi `show()` sẽ thay thế snackbar hiện tại).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một component được kiểm soát (controlled component) — hãy truyền `open` /
`onClose` / `onConfirm` (không có hook `useConfirmDialog`):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` có thể là hàm bất đồng bộ (async) — truyền `loading` để hiển thị spinner
trong khi chờ xử lý xong. Bên trong, `<ConfirmDialog>` bảo vệ cả `onConfirm` và
`onClose` bằng một ref đồng bộ `acting` để các lần nhấp đúp nhanh hoặc callback gọi lại lồng nhau
bị bỏ qua trước khi React commit trạng thái disabled, chặn lặp phím `Enter` khi giữ phím
(`event.repeat`) trên `DialogActions`, và chuyển tiêu điểm (focus) lên
`[role="dialog"]` trong `useLayoutEffect` bất cứ khi nào `open && loading` vô hiệu hóa một
nút hành động đang được focus — hoặc khi `disabled` thu hồi quyền xác nhận trong lúc nút **Confirm**
đang có focus (giữ nguyên focus trên **Cancel** nếu **Cancel** đang được focus) — để focus không bao giờ
rơi về `document.body` (giữ phím `Escape` được bẫy bên trong hộp thoại ngay cả khi
từ chối tức thì hoặc thay đổi quyền giữa chừng). Preset `<DeleteDialog>` cũng được export. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` vào một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để render dưới dạng bottom sheet
dưới ngưỡng `sm` (tối đa `90dvh`, hỗ trợ safe-area và `env(keyboard-inset-height)`,
nội dung cuộn được và các nút hành động tự xuống dòng) trong khi giữ nguyên hành vi trên desktop, `fullScreen`
và `scroll="body"`.

Đối với các phiên rà soát vận hành dài mà tiêu đề và các nút quyết định phải luôn
hiển thị trong khi cuộn xem bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
cũng export `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; focus sẽ tự động quay lại
phần tử kích hoạt sau khi thoát thông qua `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="vi" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip chuẩn của MUI được tích hợp theme Prism. Bọc bên ngoài một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn (full-viewport) — trường hợp sử dụng điển hình là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render thông qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có nhận diện thương hiệu) và `Spinner` (nội tuyến)
cũng được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng chuyển động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder dạng tổ hợp, hãy sử dụng
các export chuyên biệt `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng cho mọi danh sách có thể bị rỗng.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

Cả `illustration` và `icon` đều nhận `ReactNode` (không có
hình minh họa đặt tên sẵn tích hợp). `icon` được render bên trong một
khung tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
được cấu hình sẵn.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="vi" />

`fallback` nhận một đối tượng `FallbackProps` duy nhất
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ / trình xử lý sự kiện — những lỗi đó đi qua các trình xử lý lỗi toàn cục của `window`.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết stack trong chế độ dev).

Đặt một boundary cấp route xung quanh outlet và giữ các trình soạn thảo bền vững
nằm ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Lần thay đổi tiếp theo đối với các key sẽ đặt lại fallback
đang hiển thị. Điều này giúp ngăn việc thử lại route bị lỗi trong
cùng một lần cập nhật.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="vi" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Các biến thể dạng đường thẳng và hình tròn; chế độ xác định (determinate) và không xác định (indeterminate). (Không có export `<Progress>` chung duy nhất — hãy chọn component cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn (deadline)** (`Date` hoặc chuỗi
ISO), chứ không phải theo một khoảng thời lượng: nó hoạt động chính xác ngay cả khi remount và khi tab chạy nền, hai tình huống mà bộ đếm theo thời lượng dễ bị sai lệch.
`totalMs` chỉ đóng vai trò mẫu số cho phần tỷ lệ đã lấp đầy — bỏ qua
nó thì vòng đếm sẽ bắt đầu ở trạng thái đầy. Vòng đếm chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và sang `expiredColor` khi quá thời hạn.

## Hiển thị dữ liệu {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="vi" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` nhận `label` và `value` (cả hai đều bắt buộc), cùng với `change` (giá trị phần trăm, được render kèm hướng tăng/giảm), `icon`, `color`, `subtitle` và `loading`. Component này kế thừa `Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ — được kế thừa từ `Card` — nhưng nó là *tiêu đề của card*, không phải giá trị thống kê. Một ô được truyền `title` và `total` sẽ render phần header kèm khoảng trống thống kê bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ bị lỗi. Trên các container hẹp, `StatCard` sử dụng inline container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'` khi truyền `icon`): cột văn bản xuống dòng gọn gàng (`minWidth: 0`, `overflowWrap: 'anywhere'`), các skeleton đang tải được giới hạn ở `maxWidth: '100%'`, và phần bọc `icon` trang trí (`aria-hidden="true"`) sẽ tự động ẩn khi chiều rộng nhỏ hơn `10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi trực quan |
| `title` | `ReactNode` | — | Tiêu đề header của card |
| `subheader` | `ReactNode` | — | Phụ đề header của card |
| `headerAction` | `ReactNode` | — | Vị trí (slot) góc trên bên phải của header |
| `actions` | `ReactNode` | — | Hàng nút hành động ở footer |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm (padding) nội dung |

Card kế thừa `Card` của MUI, vì vậy các prop của MUI (`onClick`, `elevation`, `sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng được export. Các card thường được sắp xếp bên trong một `<Grid>` — bản thân `<Card>` không tự xử lý bố cục.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="vi" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL hình ảnh; fallback sang chữ cái đầu của tên |
| `name` | `string` | — | Dùng cho chữ cái đầu + văn bản alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback mang tính **tất định (deterministic)** — cùng một tên luôn tạo ra cùng màu sắc + các chữ cái đầu, nhờ đó người dùng vẫn dễ dàng nhận diện trực quan ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc ngoài MUI Badge (dùng `badgeContent` / `variant="dot"`). Để hiển thị số đếm dạng lớp phủ, helper `<CountBadge>` (với `count` / `max`) sẽ tiện dụng hơn; `<StatusDot>` render một chấm trạng thái độc lập:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` giới hạn giá trị hiển thị kèm hậu tố `+` (`99+`); `variant="dot"` hiển thị một chấm màu không kèm số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng cấp thấp. Đối với hầu hết các bảng trong ứng dụng, hãy ưu tiên [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc `<AdminDataTable>` (được re-export từ `components/admin-filters`), vốn bổ sung sẵn tính năng lọc, sắp xếp, phân trang và hành động trên từng hàng.

`<Table>` hoạt động dựa trên cấu hình (config-driven) — hãy truyền `columns` + `data` (đây không phải kiểu kết hợp component `<TableRow>` / `<TableCell>` như của MUI):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột dùng để định danh từng bản ghi. Các ô của cột đó sẽ trở thành row header gốc, giúp trình đọc màn hình có thể nhận diện bản ghi khi đang đọc một giá trị đo lường ở cột khác. Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — render một `<tbody>` có nhãn cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header` không thể chọn được, bị bỏ qua khi điều hướng bằng phím mũi tên trong `TableViewport` và không tính vào số lượng phân trang nhưng vẫn giữ nguyên chỉ số trang gốc trong các callback của hàng), và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng `TableViewport` có giới hạn kích thước, hỗ trợ focus bằng bàn phím với `scrollLabel` có thể bản địa hóa. Phần phân trang nằm ngoài vùng cuộn và tự thích ứng với chiều rộng container (ẩn bộ chọn số hàng mỗi trang khi bỏ qua `onRowsPerPageChange`, loại bỏ trùng lặp kích thước trang đang hoạt động và đặt lại roving focus của menu phân trang khi mở lại); `maxHeight` giới hạn chiều cao hiển thị của các hàng. Các ô header ghim (sticky) sử dụng màu nền bề mặt đặc (opaque) từ theme. Các hàng có `onRowClick` chấp nhận phím `Enter` và `Space` không lặp lại khi chính hàng đó đang được focus (bỏ qua sự kiện giữ phím `event.repeat`); các sự kiện bàn phím từ các phần tử tương tác lồng bên trong (bao gồm `[role="combobox"]` và `[role="option"]`) vẫn giữ nguyên hành vi gốc.

Sử dụng `TableColumn.minWidth` hoặc prop `sx` của bảng để các cột luôn dễ đọc. `AdminDataTable` nhận `minWidth` cho toàn bảng và `ColumnDef.minWidth` cho từng cột riêng lẻ. Đối với bảng MUI tự lắp ghép, hãy tái sử dụng trực tiếp cùng viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Hãy đặt phần phân trang bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn, không xử lý dữ liệu hàng, sắp xếp hay một bản triển khai phân trang thứ hai.

Đối với các phép so sánh số trên cùng một dải giá trị nơi cả người dùng trình đọc màn hình lẫn người dùng thông thường đều cần giá trị chính xác bên cạnh các điểm đánh dấu trực quan, `@omnitron-dev/prism/components/table` (cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export `ComparisonScale` (kèm `ComparisonScaleProps` và `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` render một `<table>` gốc với các row header, một thanh biểu đồ chấm SVG trang trí (`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng một trong bốn hình dạng đánh dấu riêng biệt (`'circle' | 'square' | 'diamond' | 'triangle'`); `0` được render ở điểm bắt đầu của dải giá trị, `null` render `missingLabel` (mặc định `'—'`) không có dấu đánh dấu, còn các cận không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc giá trị ngoài dải sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng được re-export từ `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một bảng quản trị hỗ trợ phân trang phía máy chủ, sắp xếp và chọn hàng, được xây dựng trên `TableViewport` với sự tách biệt rõ ràng các trạng thái đọc dữ liệu để các hàng cũ (stale) và tổng số liệu chưa xác nhận không bao giờ bị rò rỉ khi truy vấn hoặc quyền hạn thay đổi.

| Trạng thái | Props | Hành vi render |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (được ưu tiên hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, render một nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng skeleton `aria-hidden`, đồng thời ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` và `TablePagination` (chặn hiển thị nhầm tổng `0–0 of 0`). |
| Làm mới cùng một trang đã được cấp quyền | `refreshing={true}` kèm `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`, tự xuống dòng gọn trên viewport hẹp) bên ngoài bảng, giữ nguyên các hàng hiện tại và dải phân trang ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang (đóng ngay mọi menu chọn số hàng mỗi trang đang mở qua portal bằng `<TablePagination key={busy ? 'pending' : 'ready'}>`), ẩn `bulkActions` và `loadError` từng phần, đặt `inert` lên `<tbody>`, tạm chuyển focus bàn phím từ một hàng có key hoặc hàng chi tiết mở rộng có key (`rowKey` hoặc `row.id != null` / `data-keyed`, giữ các hàng tương tác ở `tabIndex={-1}` và thêm tiền tố `group:` cho các key fragment của nhóm) sang `TableViewport` (`[role="region"]`) và khôi phục focus về đúng nút DOM đó sau khi làm mới hoàn tất (hủy khôi phục nếu có thay đổi phân trang/sắp xếp, người dùng tương tác hoặc hàng không còn tồn tại), đồng thời chặn thao tác con trỏ, click, change, submit và kích hoạt bằng bàn phím từ các **React portal** bên trong ô hoặc hàng mở rộng (nhưng vẫn giữ `Tab` và `Escape` hoạt động để di chuyển focus và đóng). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ render trạng thái `refreshingLabel` và các skeleton `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn trống đã xác nhận | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Render `<EmptyIcon />` và `emptyMessage` (`role="status"`), không có dải phân trang và các tiêu đề cột sắp xếp dạng văn bản thường không tương tác. |
| Trang sau bị trống | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và render nút `Previous page` có thể focus (`paginationLabels.previousPage`) khi `page > 0` mà không hiển thị dải số lượng gây hiểu nhầm. |
| Đọc dữ liệu thất bại | `loadError` khác rỗng, `!loading && !refreshing` | Với `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ nút `Previous page` khả dụng khi `page > 0`. Với `data.length > 0`: render một banner cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu bộ nhớ đệm (cache) nội bộ cho các trang trước đó. Hãy truyền `viewportRef` (`Ref<HTMLDivElement>`) để tham chiếu đến vùng cuộn `TableViewport` bền vững (không bao gồm phần phân trang) xuyên suốt các trạng thái loading, làm mới, trống và lỗi — ví dụ, làm `fallbackFocusRef` cho lớp phủ (overlay) khi hàng đã mở drawer chi tiết bị rời khỏi bảng trong lúc drawer vẫn đang mở. Bên trong một `TableViewport` có thanh cuộn ngang, các điều khiển `:focus-visible` (`button`, `a[href]`, `[role="button"]`) có hộp bao hoặc vòng focus bị cắt ở một trong hai mép ngang sẽ tự động cuộn ngang vào vùng nhìn thấy (`behavior: 'instant'`, hỗ trợ cả LTR và RTL) mà không làm cuộn cả trang hay di chuyển focus lại lần nữa (được bỏ qua trong quá trình khôi phục focus tự động sau khi làm mới). Thanh công cụ hành động hàng loạt sử dụng flex wrapping với `marginInlineEnd: 'auto'` trên phần đếm số mục đã chọn để các nút hành động hàng loạt xuống dòng gọn gàng trong cả LTR và RTL ở chiều rộng `320px` và kích thước chữ 200% mà không làm cắt vòng focus. Bộ điều khiển phân trang của bảng sẽ ẩn bộ chọn kích thước trang khi bỏ qua `onPageSizeChange`, loại bỏ trùng lặp `pageSize` đang hoạt động, đặt lại focus menu khi mở lại, tự động đóng menu chọn kích thước trang đang mở nếu có lượt đọc dữ liệu mới xen ngang, tạm chuyển focus phân trang được kích hoạt bằng bàn phím sang `TableViewport` trong khi `busy`/`loading`, và khôi phục focus về nút phân trang tương ứng ngay khi trang được yêu cầu tải xong (hoặc về nút **Previous page** của trang trống khi một trang sau trở nên trống). **Chỉ** bật `refreshing` khi người dùng đã xác thực, quyền hạn, workspace, bộ lọc, thứ tự sắp xếp và trang hiện tại không thay đổi. Bất cứ khi nào một trong các yếu tố đó thay đổi, hãy xóa `data`, `total`, `selectedKeys`, các menu hàng đang mở và `loadError` trước đó, đặt `loading={true}`, và loại bỏ các phản hồi đến muộn từ những yêu cầu đã bị thay thế.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Lớp bao ApexCharts với các giá trị mặc định nhận biết theme.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` gộp các tùy chỉnh ghi đè của bạn vào cấu hình mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn đi qua hook này
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — giúp giữ cho giao diện
nhất quán.

Điểm vào độc lập `components/chart` giúp tách biểu đồ khỏi barrel
component chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy load). Chiều cao dạng số sẽ giữ chỗ
trước không gian của biểu đồ trong khi tải; lớp bao có thể co lại bên trong các không gian làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang hoạt động, bao gồm cả các tiền tố
biến CSS tùy chỉnh. `prefers-reduced-motion` vô hiệu hóa hoạt ảnh ngay cả khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian
địa phương/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng của `rangeBar` và
`rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ pie/donut).
Dùng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng
dữ liệu thay thế khi giá trị chính xác mang tính quan trọng. Các điều khiển chọn lựa phải là các nút thông thường
có thể thao tác bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền vào dưới dạng **children** (không phải qua prop mảng `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Kiểu dữ liệu | Mặc định |
| ---- | ------------ | -------- |
| `children` | `ReactNode` (các slide) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="vi" />

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó spread
`getLightboxProps()` vào `<Lightbox>` (component nhận vào mảng
`slides`). Không có prop `controller`:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Điều hướng bằng bàn phím (phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ,
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo xoay bản đồ, hoặc xóa lựa chọn. Ví dụ này chạy với worker bản đồ được đóng gói sẵn và dữ liệu riêng của nó.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="vi" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Bổ sung các tính năng: khung giữ tỷ lệ khung hình qua `ratio` (không gây dịch chuyển bố cục),
ảnh dự phòng khi lỗi (URL `fallbackSrc` hoặc một ReactNode `fallback`),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được hiển thị ngay cả khi
đang hiện `fallback` hoặc khi `src`/`srcSet` trống),
tải lười (lazy-load) theo mặc định (tắt bằng `disableLazy`), và
`placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải
`aspectRatio`.) Các cập nhật nguồn ảnh (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) sẽ tăng thế hệ render nội bộ để gắn lại (remount) thẻ
`<img>` bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ
từ những yêu cầu đã bị thay thế, tránh hiện tượng nháy điểm ảnh cũ khi chuyển đổi nhanh `A → B → A`.

Đối với các bề mặt tải lên/thay đổi ảnh đại diện hoặc banner có tính tương tác, hãy import `<ImageAction>`
(cùng với `Image` và `ImageWithDefault`) từ
`@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với
`CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); hãy giữ bất kỳ hành động xóa nào dưới dạng
một nút anh em (sibling) thay vì lồng các phần tử tương tác vào bên trong nó.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="vi" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ định kích thước
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ hiển thị dưới dạng
danh sách xếp hạng thay thế. `onTagClick` nhận vào toàn bộ đối tượng thẻ.

## Điều hướng {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="vi" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ------------ | -------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi breadcrumb |
| `heading` | `string` | — | Tiêu đề trang phía trên các breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ cho mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí hành động ở phía bên phải |
| `linkComponent` | `ElementType` | — | Component `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ
các liên kết breadcrumb điều hướng phía client. Cấp đích đến thực sự cho các mục cha và để trang hiện tại không có `href`. Trang hiện tại được thông báo qua `aria-current="page"`. Các liên kết quay lại, breadcrumb và mục tràn được thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang này bao gồm phần hiệu chỉnh của Prism giúp giữ cho cả hai cấp đều dễ đọc trong theme đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp cùng `<IconButton>` hoặc bất kỳ phần tử kích hoạt (trigger) nào:

`<Menu>` hoạt động theo cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và
điều khiển trạng thái mở/neo (anchor) bằng hook `useMenu`. Không có
các component con `<MenuItem>` / `<MenuDivider>`:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Cấu trúc mục: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Một biến thể `<ContextMenu>` cũng được export cho các menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này
hoạt động theo cấu hình — truyền một mảng `data` (không có component con
`<MegaMenuColumn>`). Dùng `MegaMenu` (tự động), hoặc các biến thể tường minh
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="vi" />

Các thẻ gọn nhẹ dành cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua
`to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`.
`<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng
`columns` cố định):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="vi" />

Trình dựng thanh điều hướng bên (sidebar). `<DashboardLayout>` sử dụng component này
ở bên trong; bạn cũng có thể dùng nó độc lập:

Hoạt động dựa trên prop `data` — một mảng các phân đoạn, mỗi phân đoạn gồm
`subheader` tùy chọn và mảng `items` (trạng thái đang hoạt động được
suy ra tự động từ router):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

Truyền trực tiếp các phần tử icon React, hoặc truyền khóa icon dạng chuỗi kèm theo
bản đồ `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (nếu không có
`render.navIcon`, các khóa chuỗi sẽ được hiển thị dưới dạng văn bản thuần túy).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi route. Cung cấp
cho nó `pathname` hiện tại (và `search` tùy chọn) từ
router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh bị nháy trên các chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` hoạt động theo cấu hình — truyền một mảng `steps` (không có
component `<Step>` riêng biệt):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper đặt bên cạnh.
`StepperActions` + `useStepper` xử lý việc nối kết các nút tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs`
gồm `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>`
— `<Tabs>` sẽ tạo dải tab từ `value` / `label` của từng panel
và hiển thị panel đang hoạt động. `onChange`
nhận trực tiếp giá trị mới.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động cho bạn khi bạn
cần dùng nó bên ngoài component. Phần ghi đè theme `MuiTab` của Prism áp dụng đường viền focus bàn phím nằm bên trong
(`outlineOffset: -4`) trên `:focus-visible` /
`.Mui-focusVisible` để vòng focus không bị cắt xén bên trong các dải tab có thể cuộn
(`.MuiTabs-scroller`) ở cả hai cạnh mà không làm thay đổi vùng bấm.

Tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có
panel nào hoạt động. Tab có kiểm soát (controlled) có `value` bị thiếu hoặc bị vô hiệu hóa cũng để tất cả
các panel nội tuyến ở trạng thái không hoạt động. Đối với bản xem trước chỉ đọc hoặc khung nhìn đang chờ hydrate,
hãy giữ lựa chọn trong state `value` và `onChange` có kiểm soát trong khi hiển thị
nội dung ban đầu bên ngoài dải tab bị vô hiệu hóa (hoặc thông qua `panelId` bên ngoài);
khi bật lại các tab thì lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên một `TabItem` để liên kết tab với một panel bên ngoài khi
bỏ qua `content`, và đặt `compactBelow` (`Breakpoint | number`) để đo
vùng flex của dải tab (không tính `action`) qua `ResizeObserver` và chuyển sang
`NativeSelect` dưới ngưỡng đó — chuyển giao focus mượt mà khi đổi chế độ,
giữ nguyên lựa chọn mà không kích hoạt `onChange`, và chuyển role của panel
sang `role="region"` (các tab có thể đóng vẫn giữ nguyên dạng tab ở mọi chiều rộng).

Đối với các tab có thể đóng riêng lẻ, đặt `closable: true` trên từng mục và cung cấp
`onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu
đóng khi tab đang có focus. Nhấp vào nút đóng sẽ không chọn một tab đang không hoạt động.
`closeDisabled` tạm ngưng thao tác đóng trong khi vẫn cho phép chọn tab;
`closeLabel` cung cấp tên trợ năng đã bản địa hóa. Các tùy chọn tương tự hoạt động trên
các phần tử con `TabPanel`. Việc đóng là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và
gỡ bỏ, cũng như chọn tab trong chế độ có kiểm soát. Focus sẽ di chuyển sang tab khả dụng tiếp theo
sau khi gỡ bỏ, hoặc tab liền trước khi đóng tab cuối cùng — chỉ khi
focus vẫn nằm trên tab đang đóng hoặc `document.body`. Việc di chuyển focus đi nơi khác
(hoặc hủy thao tác đóng bị trì hoãn) sẽ hủy bỏ việc khôi phục focus tab đang chờ để một
lần gỡ bỏ sau đó không bao giờ cướp mất focus. Khi tất cả các tab
đã bị gỡ bỏ, bên gọi nên đưa focus về nút điều khiển tạo mới hoặc một hành động logic
tiếp theo khác. Các tab mặc định vẫn không thể đóng.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="vi" />

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng được theo dõi
bằng `<ScrollSpySection id="…">`, và đọc phân đoạn đang nằm trong khung nhìn
từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn.
Không có widget điều hướng trọn gói `<ScrollSpy items={…}>`:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Theo dõi phân đoạn nào đang hiển thị trong khung nhìn qua `activeId`. Được sử dụng bởi các trang
tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào route thay đổi —
truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — nó không phải là nút nổi
"cuộn lên đầu trang". Để dùng nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu đa trình duyệt cho thanh cuộn gốc. Trên con trỏ chính xác (chuột), con trượt (thumb) sẽ
trong suốt khi rảnh và xuất hiện khi di chuột vào vùng chứa hoặc focus bàn phím bên trong.
Khả năng hiển thị không làm thay đổi kích thước của vùng cuộn (scrollport). Thao tác chạm và chế độ
forced-colors vẫn giữ nguyên các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để con trượt luôn hiển thị.
`hideScrollbar` vẫn ẩn tường minh thanh cuộn trong khi vẫn giữ nguyên khả năng cuộn.
CSS cơ sở dùng chung mang lại hành vi tương tự cho các vùng tràn (overflow) lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (không gian tên: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các input tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc
từ `FormProvider` của react-hook-form bao quanh thông qua `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Các thành phần khả dụng bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop của `TextField` từ MUI cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc xác thực react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông
báo của Zod schema sẽ tự động truyền vào các trường (có hỗ trợ i18n);
`rules` sẽ ghi đè cho từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ gọn (không phải thẻ `<label>` của biểu
mẫu HTML). Dùng `color` + `variant` cho các pill trạng thái; `StatusLabel`
và `BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point độc lập là `@omnitron-dev/prism/components/label`. Các biến thể
gồm `soft` (mặc định), `filled`, `outlined` và `inverted`. Nhãn `soft` có
màu đo độ tương phản dựa trên lớp nền bán trong suốt được kết hợp lên bề mặt
paper của theme, thay vì chỉ đo trên màu paper đơn thuần. Chúng chọn một sắc
độ có độ tương phản ít nhất 4.5:1 cho chữ nhỏ, sử dụng thang sắc độ mở rộng
của Prism khi cần. Điều này cũng xử lý các preset có vai trò sắc độ đảo
ngược ở chế độ tối. Nhãn `inverted` sử dụng bề mặt màu trắng của chúng cho
phép so sánh.

Màu sắc vẫn gắn với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng
màu MUI thuần không có sắc độ phù hợp, hoặc màu thương hiệu chỉ trình duyệt
mới phân giải được, sẽ quay về văn bản ngữ nghĩa. `sx` có thể ghi đè cách
trình bày; khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản
kết quả. Luôn giữ trạng thái bằng chữ đi kèm với màu sắc và sử dụng kích
thước chữ dễ đọc bên trong các hình ảnh trực quan được thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Ô nhập tìm kiếm có debounce kèm nút xóa:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau từng ấy mili-giây kể từ
khi người dùng ngừng gõ (hàm nhận vào chuỗi thô) — giúp bạn không phải
tự gắn `useDebounce` ở từng nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — spread giá trị trả về của hook vào component này
(các ngày là giá trị Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` là `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và
`retry` cho bundle `@mui/x-date-pickers` tải theo yêu cầu khi hộp thoại mở
lần đầu — phím Escape và nút Cancel vẫn hoạt động trong lúc đang tải, nút
Apply đợi cho đến khi các trường tải xong và xác thực, còn lỗi tải sẽ hiển
thị banner `role="alert"` kèm điều khiển Retry). Một component
`<DateRangeInput>` (biểu mẫu nội tuyến hai trường, mở hộp thoại khi nhấn
Enter hoặc Space và đồng bộ các cập nhật `startDate`/`endDate` từ bên ngoài
ngay cả khi đang tải) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các input nhập "trong bao lâu" (TTL, timeout). Giá trị là
khoảng thời gian **tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` nhận giá trị `number | null` (giây). Số lượng tùy chỉnh yêu cầu
một số nguyên trong khoảng `1..9999` (`/^\d+$/`); các bản nháp rỗng, bằng 0,
số âm, số thập phân, ký hiệu khoa học hoặc ngoài phạm vi sẽ giữ nguyên trạng
thái không hợp lệ mà không phát `onChange` — cả việc blur lẫn đổi đơn vị
thời gian đều không khôi phục giá trị hợp lệ cũ. Bản nháp không hợp lệ sẽ
render thông báo `role="alert"` hiển thị rõ ràng được liên kết qua
`aria-describedby`, thiết lập tính hợp lệ ràng buộc gốc qua
`setCustomValidity` (chặn gửi biểu mẫu khi nhấn `Enter`), và thông báo đồng
bộ qua `onValidityChange?: (valid: boolean) => void` để biểu mẫu và hộp
thoại cha có thể vô hiệu hóa nút xác nhận khi giá trị là `false`. Các cập
nhật phản hồi từ component cha vẫn giữ chế độ tùy chỉnh ở trạng thái có thể
chỉnh sửa ngay cả khi số giây khớp với một preset, trong khi thay đổi `value`
từ bên ngoài sẽ thay thế bản nháp mà không làm tròn các giá trị không biểu
diễn được (ví dụ, `1.5` giờ hiển thị `1.5` và báo `onValidityChange(false)`
cho đến khi được sửa hoặc thay thế bằng một preset).

Bộ chọn đơn vị sử dụng `Select` có cơ chế đặt lại tiêu điểm của Prism (nên
khi hủy bằng `Escape` và mở lại, tiêu điểm di chuyển sẽ đặt lại về tùy chọn
đang hoạt động), nhóm preset mang `aria-label={labels?.title ?? 'Duration'}`,
và cơ chế xuống dòng flex dựa trên `rem` giữ các điều khiển không bị cắt xén
ở chiều rộng `320px` và cỡ chữ 200%. Truyền `labels` (`DurationPickerLabels`)
để bản địa hóa chú thích của các preset (`presets`), chuỗi đơn vị tùy chỉnh
(`hours`, `days`, `weeks`, `months`), tên trợ năng của trường (`amount`,
`unit`), và thông báo xác thực (`invalidAmount`, mặc định
`'Enter a whole number from 1 to 9999.'`).

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Danh sách thả xuống chọn quốc gia theo chuẩn ISO 3166 kèm cờ + tìm kiếm.
Component này **không kèm tài nguyên tĩnh** — bên sử dụng tự cung cấp danh
sách `options` (và tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng
gói dữ liệu quốc gia:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng dựa trên TipTap và trình kết xuất chỉ
đọc. Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình
`{ items: [...] }` tường minh — không phải một mảng trần:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Các thay đổi được gửi đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce việc lưu trữ hoặc xem trước tốn kém ở phía host, không debounce bản nháp gốc.
Các mục thanh công cụ bị vô hiệu hóa chuyển tiếp `disabled` trực tiếp tới
`ButtonBase` để các lệnh không khả dụng được bỏ qua khi điều hướng bằng Tab
và không thể kích hoạt; `useToolbarState` đánh giá `canUndo` và `canRedo`
độc lập để ngăn xếp hoàn tác rỗng không bao giờ vô hiệu hóa làm lại.

Để giảm kích thước bundle khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để dùng
  cùng các preset thanh công cụ và khối mã thuần có thể chỉnh sửa (giữ
  nguyên thuộc tính ngôn ngữ của khối mã) mà không đóng gói các bộ ngữ pháp
  lowlight hoặc bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc mà
  không kéo theo các dependency của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — di động giữa chế độ
sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Tên export của trình kết xuất là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point riêng để hiển thị các tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần ở entry của ứng dụng nếu nội dung có chứa mã được tô sáng cú pháp. Trình kết xuất tự chọn định dạng từ nội dung mà nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền một `Link` nhận biết
router để giữ các liên kết nội bộ ở phía client).

Khi kết xuất Markdown và HTML đã làm sạch mà không cần các bộ ngữ pháp tô
sáng cú pháp, hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — nó chạy qua `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh, đồng thời hỗ trợ
`embeddedMedia="text"` và tùy chọn `math` (tải lười KaTeX cùng
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối fenced `math`/`latex`/`tex` trong khi vẫn
bảo vệ các giá trị tiền tệ như `\$5` và sao chép TeX sạch vào clipboard)
mà không bao gồm `rehype-highlight` (`Markdown` trong `content-renderer` bọc
`MarkdownView` kèm tô sáng cú pháp và dùng chung prop `math`).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh theo phong cách `Cmd+K`. Nó tự quản lý trạng thái mở thông qua
`triggerKey` (mặc định `'k'` + phím meta của nền tảng) — chỉ cần truyền
`actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Mỗi action là `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Khớp mờ theo tiêu đề + từ khóa; dùng các phím mũi
tên + Enter; Esc để đóng. Truyền `open` / `onOpenChange` cho chế độ có
kiểm soát.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — các kiểu bộ lọc
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Trạng thái được tập trung: khai báo `filters` (một mảng `FilterConfig[]`),
giữ một đối tượng `values` duy nhất, và cập nhật qua một hàm `onChange`
duy nhất:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Mỗi bộ lọc là `{ key, type, label, options?, … }`. Module này cũng export
`AdminDataTable`, `StatusChip`, và `AmountCell` cho các giao diện bảng quản
trị (hoặc chỉ import `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và chỉ
`StatusChip` từ `@omnitron-dev/prism/components/admin-filters/status-chip`
để giữ toàn bộ thanh công cụ bộ lọc và barrel icon nằm ngoài chunk của một
route). Truyền `selectionLabels` (`selectAllOnPage`, `selectRow`,
`selectedCount`) trên `AdminDataTable` để bản địa hóa các hộp kiểm chọn
hàng và thông báo lựa chọn. (Không có export `<AdminFilters>` và không tích
hợp sẵn tính năng lưu thành view.) Các điều khiển tự xuống dòng trong phạm
vi chiều rộng khả dụng. Bộ lọc `search` tự giãn ra để tận dụng khoảng trống
dư; các điều khiển `select` và `range` tự co lại trước khi có thể bị tràn.
Chỉ dùng một trường tìm kiếm có debounce trên mỗi thanh công cụ — các chỉnh
sửa đang chờ debounce được gắn với `searchKey` của chúng, nên việc chuyển
trường tìm kiếm, nhận cập nhật `values` từ bên ngoài hoặc gọi đặt lại sẽ hủy
ngay các chỉnh sửa đang chờ cũ, các lần gửi phản hồi giữ nguyên những lần gõ
mới hơn, và khi kích hoạt sẽ gộp các giá trị bộ lọc không phải tìm kiếm mới
nhất mà không khởi động lại bộ đếm debounce khi các bộ lọc khác render lại.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu sẽ được phát ra trong một
lần gọi `onChange`, bảo toàn các giá trị bộ lọc khác. Truyền
`dateRangeTranslations` và `dateRangePickerTranslations` trên `<FilterToolbar>`
để bản địa hóa các ô nhập `date-range` và popover lịch; một `placeholder`
riêng trên một mục `date-range` sẽ ghi đè placeholder dùng chung của khoảng
ngày. Các chip bật/tắt `boolean` hiển thị `aria-pressed` và xuống dòng gọn
gàng thông qua `multilineChipSx` (`minHeight: '2rem'`), trong khi các bộ lọc
`number-range` render một cặp thẻ ngữ nghĩa `<fieldset>`/`<legend>` với lưới
auto-fit gồm các trường `min`/`max` (`aria-label="<label> min"` /
`"<label> max"`) vẫn dễ đọc ở chiều rộng `320px` và cỡ chữ 200%. Một khoảng
bán phần, kể cả giá trị số 0, vẫn được tính là đang hoạt động và có thể đặt
lại. `onReset` cho phép host khôi phục các giá trị mặc định của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển bên — trái, phải, trên, dưới:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Dùng `width` cho neo trái/phải và `height` cho neo trên/dưới
(không có prop `size` đặt sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào nền mờ (backdrop)
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

Các drawer tạm thời tự động gán `aria-labelledby` tới tiêu đề `title`
đang hiển thị trừ khi bạn truyền `PaperProps['aria-label']` hoặc
`PaperProps['aria-labelledby']`. Truyền `closeLabel` (mặc định `'Close drawer'`) để
bản địa hóa nút đóng `44×44` ở phần đầu, và `transitionDuration={0}` được
áp dụng tự động khi `prefers-reduced-motion: reduce` đang bật. Truyền
`returnFocusRef` và `fallbackFocusRef` (một ref đơn hoặc một mảng ref có thứ tự
như `[viewportRef, searchRef]`) để ủy quyền việc khôi phục tiêu điểm (focus) lúc đóng
cho `useOverlayFocusReturn`, vốn kiểm tra khả năng hiển thị theo
`visualViewport`, các phần tử cha có cuộn bị cắt (clipping scroll ancestors) và các phần tử anh em chồng lấn trước khi
chọn mục tiêu hiển thị đầu tiên.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Trình bao bọc nội dung xếp dọc (khoảng cách `gap` nhất quán giữa các phần,
tùy chọn `fill`). Thành phần này **không** kết xuất phần đầu tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + tiêu đề phía trên nó, hoặc dùng một
layout. Đối với breadcrumb, hãy dùng thành phần `<Breadcrumbs>` độc lập
(ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề trong trang hiện
tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở tab khác.
Truyền ID trang hiện tại qua `activeId`. Đối với chương chỉ dùng để nhóm các chủ đề,
hãy cung cấp `children` của nó và bỏ qua `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Khôi phục trang hiện tại trước khi kích hoạt {#sidebar-position}

Với layout Lumen tĩnh, `DocSidebar` tự động đăng ký trình khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh cũng có thể dùng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một `nav` hoặc `aside` có thể cuộn. Dùng tiêu đề
và ID mục đầu tiên ổn định trên cả server và client.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen thu thập một trình khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm bàn phím,
các đích fragment bên trong sidebar và thao tác cuộn thủ công của người đọc. Hook
phía server trả về một object rỗng khi không có trình kết xuất thu thập hoặc khi
bị vô hiệu hóa. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` hoạt động theo cấu hình — truyền mảng `items` (không có
thành phần con `<Accordion.Item>`). Mặc định chỉ mở một mục; truyền
`multiple` để cho phép mở nhiều bảng cùng lúc:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Cấu trúc mục: `{ id, title, subtitle?, content, icon?, disabled? }`.
Một trình bao bọc tiện lợi `<SimpleAccordion>` cũng được export; nó gán
`id` và `aria-controls` xác định dựa trên `useId()` lên `AccordionSummary`
trong khi vẫn giữ nguyên mọi `id` liên kết sâu (deep-link) bên ngoài qua quá trình SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` có
viền gradient chuyển động — và `MotionLazy`, một provider
tải lười (lazy-load) các tính năng của framer-motion (không có trình bao bọc hiệu ứng xuất hiện chung
như `<Animate type="fade-up">`):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="vi" />

Nhúng nội tuyến một SVG và áp dụng màu thông qua CSS mask (mặc định dùng
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một token giao diện
thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn nhuộm màu biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu cài sẵn).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần, và mở nó qua hook `useSettingsDrawer` — không có
một thành phần `<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

Trạng thái được lưu bởi store cài đặt của Prism (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage. Truyền `labels`
trên `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề ngăn kéo
(được nối với `aria-labelledby` của paper), các nút điều khiển bảng và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Kết xuất một dòng thời gian các thay đổi (không có thành phần `<Changelog>` đơn lẻ —
hãy kết hợp một `<ChangelogTimeline>` gồm các phần tử con
`<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Khả năng truy cập — trên toàn bộ danh mục {#accessibility--across-the-catalog}

Mọi thành phần tương tác đều có:

- **Quản lý tiêu điểm (Focus)** — `useFocusTrap` trong modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bàn phím** — đầy đủ tính năng cho menu, tab,
  stepper, bảng lệnh (command palette), lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — hàm hỗ trợ style `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có biểu tượng
  và các chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Các nút / ô nhập / select kế thừa nền tảng khả năng truy cập của MUI v9,
vốn tuân thủ WCAG 2.1 AA ngay từ mặc định.

## Refs (React 19) {#refs-react-19}

Mọi thành phần Prism đều phơi bày phần tử DOM bên dưới thông qua
prop `ref` chuẩn. React 19 định tuyến `ref` trực tiếp qua props
— **không có lớp bọc `forwardRef`** cần đi qua,
và phía gọi tiêu thụ cũng không cần `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Các thành phần phơi bày imperative handle sẽ gắn kiểu handle
qua trường `ref?: Ref<HandleType>` trên interface props của chúng
— cách dùng ở phía gọi hoàn toàn giống nhau, không cần thủ tục `useImperativeHandle` rườm rà
ở phía người dùng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các thành phần có slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism tái export API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát cảnh báo lỗi thời (deprecation warning)
trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
v.v. khi bạn chỉnh sửa từng nơi sử dụng.

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

Việc chuyển đổi tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`), và Autocomplete
(`componentsProps` → `slotProps`).

## Import thành phần {#per-component-subpaths}

Dùng barrel thành phần cho các điều khiển dưới đây. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm nhập chuyên biệt cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được export {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng
ở đây. Chúng được liệt kê kèm chữ ký thật thay vì các ví dụ tự đặt — phần
còn thiếu trước đây chỉ là ghi nhận sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách cửa sổ hóa (windowed list) xây trên `@tanstack/react-virtual`. Đo kích thước hàng khi mount, nên **chiều cao thay đổi linh hoạt vẫn hoạt động** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các phép đo hàng đã lưu đệm được giữ nguyên qua các lần cuộn và render lại không liên quan của thành phần cha. Đặt `maxHeight` khi thành phần cha không bị giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để viewport tự động chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi được nối thêm vẫn nằm trong phạm vi) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp vào một ô lưới |
| `ContentRoot` | styled `div` | Container kiểu chữ mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `@omnitron-dev/prism/components` và `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` chỉ được export **duy nhất** từ `@omnitron-dev/prism/components/markdown-view` (không có trong `@omnitron-dev/prism/components`) và kết xuất Markdown + HTML đã làm sạch mà không kèm ngữ pháp tô sáng; cả hai đều nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải tập dữ liệu của trình chọn (subpath độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập theo từng glyph `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo đặt trong luồng nội dung thay vì ở mép trang. Đối với lỗi biểu mẫu, xem quy định trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dùng cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng để phục vụ |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện chồng lấn kèm số lượng phần dư |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng chính và đã được tài liệu hóa ở trên. Các phần cấu thành nên chúng —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể xây dựng một hình thái điều hướng mà bốn preset không
bao phủ. Chỉ tìm đến chúng trong trường hợp đó; các preset đã tích hợp sẵn hành vi
hỗ trợ khả năng truy cập.

### Ở nơi khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang
riêng: [Bản đồ](./maps.md). Các ô nhập `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý bảo toàn mã nguồn theo chuỗi Markdown → tài liệu định kiểu → React (đồng thời export `ResearchDiagram` độc lập hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ chỉ chứa văn bản nghiêm ngặt trước khi tải Mermaid, trong khi vẫn giữ nguyên các engine không phải Mermaid dưới dạng khối mã nguồn). Hãy import `@omnitron-dev/prism/components/research/styles.css` một lần. Gói này hỗ trợ GFM, các anchor tiêu đề Unicode ổn định, admonition, tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; các thuộc tính của node giữ lại vị trí trong mã nguồn.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Sử dụng `$...$` / `$$...$$` cho công thức toán học, khối fence `mermaid` cho sơ đồ, và khối fence `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` với `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Widget tùy chỉnh là các component React thông thường thuộc quyền sở hữu của ứng dụng host, đi kèm cơ chế kiểm tra tính hợp lệ của prop theo phiên bản một cách tường minh. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Registry thuộc về từng tài liệu riêng lẻ, không thuộc về trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ sẽ giữ nguyên trạng thái vô hiệu kèm thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ sẽ giữ lại mã nguồn của chúng; Pintora không được diễn giải thành Mermaid. TeX chạy với tùy chọn trust bị tắt và các giới hạn về mở rộng/kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình của trình kết xuất; SVG sau khi kết xuất được làm sạch và hiển thị dưới dạng ảnh SVG cô lập, giữ nguyên các style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử chủ động và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi về chủ đề (theme) được tuần tự hóa. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng anchor tiêu đề `{#id}` tường minh, liên kết phân mảnh theo namespace và các callout kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, các callout lồng nhau với nhiều dấu hai chấm hơn, thẻ mở không khớp theo nghĩa đen, khối fence nguyên vẹn bên trong code/math/HTML thô, và các callout nằm ngay sau một chú thích HTML hoàn chỉnh hoặc cặp thẻ `<div>` đơn giản). Đối với việc kết xuất tin nhắn không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả ảnh trong khi vẫn cho phép nhấp vào các liên kết thông thường. Các giới hạn về mã nguồn/AST/khối/cạnh giới hạn dữ liệu đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính (main thread) của trình duyệt. Các widget do host sở hữu phải tự tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Trình kết xuất này chỉ đảm nhận phần trình bày, không thực hiện kiểm tra chứng minh hay ngữ nghĩa chứng minh đặc thù miền. Host nắm giữ định danh phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror với cùng giao ước Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` được thiết kế có chủ đích là giá trị khởi tạo, không phải chuỗi được kiểm soát (controlled) trên từng lần gõ phím. Hãy thay đổi React `key` khi tải một ấn bản khác hoặc khi xử lý xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ chuỗi Markdown trả về, không lưu JSON nội bộ của ProseMirror. Ứng dụng host sở hữu các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Snapshot của giao dịch; lưu snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()`, `focus()`, và `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Khóa cả các nút điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị ràng buộc bởi giới hạn toàn cục của trình phân tích cú pháp nghiên cứu. |
| `labels`, `previewLabels` | Nhãn cho các điều khiển trình soạn thảo và bản xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` có phạm vi rõ ràng và tường minh. |
| `insertions` | Các công thức chèn khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một rãnh điều khiển khối (gutter) theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn khối. Tiêu đề, danh sách, danh sách công việc, mã nguồn, phương trình nội dòng và bảng GFM đơn giản đều có cấu trúc chỉnh sửa được. Phương trình dạng khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Rãnh điều khiển theo ngữ cảnh cung cấp tính năng chèn và menu khối tại khối đang di chuột qua hoặc đang chọn. Kéo tay nắm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Tổ hợp phím Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách thức đều dùng chung các giao dịch ProseMirror dựa trên định danh, từ chối các định danh cũ lỗi thời và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ có một rãnh điều khiển duy nhất được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép sang cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn tài liệu và chỉnh sửa mã nguồn của khối là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh giao dịch. Các ô bảng gộp (table span) không được hỗ trợ và các thao tác vượt quá ngân sách cho phép sẽ bị từ chối, không bị làm phẳng hay cắt bớt âm thầm; nếu bộ lọc ProseMirror từ chối giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát ra lỗi `source_rejected` và giữ hộp thoại mở với dữ liệu người dùng đã nhập còn nguyên vẹn.

Các khối không bị chạm tới sẽ giữ nguyên ký tự kết thúc dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa kèm theo escape Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền dữ liệu qua clipboard HTML có thể chuẩn hóa Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục và định dạng được hỗ trợ vẫn được giữ lại. Liên kết dạng tham chiếu, bảng căn lề và các cấu trúc không xác định vẫn giữ nguyên là khối mã nguồn thay vì bị xấp xỉ một cách phá hủy cấu trúc. ID khối theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu định danh ấn bản bất biến và bộ định vị mã nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi nằm gần khung nhìn (viewport). React không render lại tài liệu cha sau mỗi giao dịch; kết quả tuần tự hóa của các khối không thay đổi được lưu đệm theo node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các React node view cũng tốn chi phí thực thi. Hãy đo độ trễ nhập liệu của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; thành phần này không đưa ra cam kết thời gian chỉnh sửa hằng số hay hỗ trợ kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Bề mặt React Flow có thể cấu hình cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất (first-class node) với các lần xuất hiện đầu vào và đầu ra có tên và thứ tự; nó không bị làm phẳng thành các cạnh cặp rời rạc không liên quan.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

Component này không chứng thực quan hệ. Ứng dụng host quyết định liệu quan hệ đó đại diện cho trích dẫn, giả thuyết, suy diễn hay một loại quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau vẫn được bảo toàn, và các chu trình được phép tồn tại. Bước kiểm tra đầu vào từ chối các định danh trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có không gian tên độc lập nhau.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số lượng node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và thông tin chẩn đoán đã được bản địa hóa. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả khi bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo thả; không phải là thay đổi ngữ nghĩa đồ thị. |
| `renderDetails` | Trình kiểm tra (inspector) của host cho đối tượng đang chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa các nhãn vai trò đã đo đạc và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy chỉnh giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái lựa chọn. Nút điều khiển mở rộng sẽ mở một không gian làm việc toàn màn hình hỗ trợ khả năng truy cập, với hộp thoại lấy tên truy cập từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` dùng để bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp giải pháp thay thế cho điều hướng không gian. Một vùng lân cận giới hạn chỉ tiếp nhận một quan hệ khi có đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo rõ ràng các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận; việc thiếu vắng một cạnh trên chế độ xem đó không có nghĩa là mối quan hệ không tồn tại. Chỉ truyền dữ liệu đã được cấp phép: ngân sách hiển thị này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay sự thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp sắp đặt vị trí đã được đo đạc. Mọi lần xuất hiện theo thứ tự đều giữ nguyên toàn bộ văn bản và định danh của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo kích thước khung nhãn đã kết xuất, ngắt dòng các vai trò dài và đặt các khung này tách biệt khỏi các nhãn và node khác. Các nhãn bị dịch chuyển sẽ có đường dẫn chấm bi nối tới trung điểm đường nối của chính nó. Cách sắp đặt này mang tính tất định đối với hình học đã đo; nó không khẳng định một bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component này tính toán lại vị trí khi đường nối, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi trên cùng một hình học không gian. Nút điều khiển căn vừa (fit) bao gồm cả các nhãn nằm ngoài biên node; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh được tiếp nhận đều duy trì trạng thái gắn kết (mounted) để cơ chế cắt tỉa theo khung nhìn (viewport culling) không thể âm thầm loại bỏ vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng đầy đủ theo thứ tự của nó; chỉ mục có thể tìm kiếm vẫn đóng vai trò là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các giao ước tích hợp khác nhau. Không có lựa chọn nào mặc nhiên nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và việc kết xuất khoa học dưới một giao ước thống nhất. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho các đăng ký transaction và cơ chế kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra trực tiếp. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này là cơ sở cho các component nút ổn định, các phép chiếu được memo hóa và các khung nhìn có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là những lựa chọn khả thi ở cấp ứng dụng chủ cho chế độ xem tổng quan gộp sau khi đo lường quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu nút không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry phần mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm template Tiptap Notion trả phí. Kiểu tương tác theo khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, lệnh ngữ nghĩa đặc thù theo miền và kiểm tra chứng minh đều đòi hỏi các giao thức tường minh từ ứng dụng chủ và không được ngầm định bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu nhập liệu 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực tế hay tuyên bố là trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Entry point | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; hãy import qua subpath riêng để giữ nó giới hạn theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ mà không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm grammar tô sáng cú pháp (hỗ trợ `math` để tải lười KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Ảnh giữ tỷ lệ khung hình và các nút thao tác avatar/banner có hỗ trợ khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp lên được cô lập, không kèm bộ chọn ngày/giờ hoặc bundle trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet trên di động tái sử dụng được cho breakpoint dưới `sm` với `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để ngắt dòng các nhãn dài không có khoảng trắng trong khi vẫn giữ nguyên kích thước biểu tượng/nút xóa |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố trí nhãn bản đồ không chồng lấn theo thứ tự ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Trình hiển thị TipTap có cấu trúc chỉ đọc không phụ thuộc vào trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số liệu dùng chung dải giá trị có hỗ trợ khả năng truy cập với các hình khối SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ (`first`, `previous`, `next`, `pending`, `labels`, `status`) có hỗ trợ khả năng truy cập và bảo toàn focus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và số lượng coin trung lập với máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory tạo bộ giám sát cập nhật trung lập với máy chủ, không dùng React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang các mục dạng CSS scroll-snap với `itemWidth` thích ứng và mũi tên cuộn nhận biết trạng thái trỏ chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược theo ngôn ngữ địa phương, chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Khe đặt nội dung tài trợ `tile`/`banner`/`compact` có thể thu gọn với trạng thái đang tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper quản lý trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt boundary dạng mệnh lệnh và các helper phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các helper chuyển đổi qua lại HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần cơ bản và phần mở rộng thanh công cụ TipTap có thể tùy chỉnh |

## Import component tùy chọn {#opt-in-component-imports}

Console import các component của mình thông qua các entry point chuyên biệt của gói. Mỗi entry đều có cả JavaScript lẫn file khai báo kiểu trong bản build được phát hành, nhờ đó ứng dụng có thể dùng điều hướng, phản hồi người dùng và bảng dữ liệu mà không phải tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng cố định hướng trái sang phải không cần `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần cơ bản MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` để kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các gói trung lập với máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh phụ thuộc vào UI phía client. Root barrel vẫn tương thích, nhưng các lệnh import tùy chọn giúp ứng dụng tiêu thụ kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối giao diện (Blocks)](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các component
- [Bố cục (Layouts)](./layouts.md) — các component khung vỏ (shell)
- [Biểu mẫu (Forms)](./forms.md) — `<Field>` + biểu mẫu điều khiển theo schema
- [Danh mục Hooks](./hooks-catalog.md) — toàn bộ 55 React hook
- [Giao diện (Theme)](./theme.md) — màu sắc, kiểu chữ, chế độ tối
