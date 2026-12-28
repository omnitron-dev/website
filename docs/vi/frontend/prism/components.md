---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham chiếu từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử chạy ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái & phản hồi](#status--feedback) |
| Đề xuất tải lại mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi | [Hiển thị dữ liệu](#data-display) |
| Điều hướng giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu nhập | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian nghiên cứu](./research.md) |

Sử dụng [các block](./blocks.md) cho những phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này khởi đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo lỗi là dữ liệu minh họa của ví dụ này.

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
| ---- | ---- | ------- | ------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định icon + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ nổi bật trực quan |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là thành phần chuẩn cho các lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar chỉ dành cho các sự kiện nền thoáng qua. Thành phần này mặc định có `severity="error"`; truyền thông báo qua
**children** (không có prop `error`). Kết hợp với
`react-hook-form`:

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

Giữ nguyên trình soạn thảo được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Hàm đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ công bố `{ "version": "…" }`
tại `/build.json` và tệp HTML chứa thẻ `<meta name="build">` tương ứng.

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

Hàm reader ở trên chỉ so sánh ID bản build. Đối với bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy cho phép cấp quyền hoặc kết thúc trạng thái tạm giữ (hold) một cách tường minh. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn thao tác.

| Snapshot | Nội dung người dùng thấy | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Đây cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Một thông báo không chặn thao tác | Tham số tùy chọn `checkAt` theo mili-giây epoch yêu cầu thực hiện một lần đọc khác. Khi chạm mốc này cũng không thể bắt đầu trạng thái tạm giữ. |
| `holding` | Một modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc gọi `updates.hold(data)` sau một từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Một thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer theo vòng đời của component chứa nó.
Khoảng thời gian mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc sẽ hết thời gian chờ (timeout) sau 5 giây. Các tab bị ẩn hoặc ngoại tuyến sẽ dừng polling và
kiểm tra lại khi quay lại. Chỉ riêng một lần đọc thất bại không thể xóa bỏ trạng thái tạm giữ. Hãy giữ
biểu mẫu được mount phía sau modal. Phím Escape và việc nhấp vào nền (backdrop) không thể đóng
modal đó. Monitor không bao giờ tự tải lại tab hay thử lại thao tác của người dùng.
Xem cách [Console xử lý một route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ điều hướng bàn phím được dùng bởi Console và các không gian
nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu mục là đã đọc;
host cung cấp danh sách `items: NotificationCenterItem[]` đã phân quyền và phân trang,
`unreadCount`, trạng thái bộ lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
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

Các thông báo toàn cục thoáng qua. `<PrismProvider>` **không** tự động mount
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
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các hàm rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`,
`maxSnackbars` và `sx` trên `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — hãy truyền `open` /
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
trong khi chờ xử lý hoàn tất. Preset `<DeleteDialog>` cũng được export sẵn.

Đối với các quy trình rà soát vận hành dài, nơi tiêu đề và các nút quyết định cần giữ nguyên
hiển thị khi cuộn xem bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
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

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; tiêu điểm (focus) sẽ tự động quay về phần tử kích hoạt sau khi thoát thông qua `useOverlayFocusReturn`.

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

Tooltip tiêu chuẩn của MUI được tích hợp theme của Prism. Bọc bên ngoài
một phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn (full-viewport) — cách dùng điển hình là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè
chỉ báo tiến trình thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (màn hình chờ toàn màn hình theo thương hiệu) và `Spinner` (nội tuyến)
cũng được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hoạt ảnh trong lúc dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc quanh Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder kết hợp nhiều thành phần, hãy sử dụng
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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có
hình minh họa đặt tên sẵn). `icon` được render bên trong một
khung bọc hình tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
được dựng sẵn.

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

Bắt các lỗi render đồng bộ. Không bắt lỗi bất đồng bộ hoặc lỗi trong
trình xử lý sự kiện — các lỗi đó đi qua trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (có chi tiết
stack ở chế độ dev).

Đặt một route boundary xung quanh outlet và giữ các trình soạn thảo bền vững
(persistent editors) ở bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary
chỉ hiển thị fallback một lần. Một thay đổi tiếp theo của các key sẽ đặt lại
fallback đang hiển thị. Điều này ngăn việc thử lại route bị lỗi trong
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

Các biến thể dạng thanh ngang và hình tròn; chế độ xác định (determinate) và không xác định
(indeterminate). (Không có một export `<Progress>` duy nhất — hãy chọn
component cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn (deadline)** (`Date` hoặc chuỗi
ISO), chứ không đếm theo một khoảng thời lượng: nó hoạt động chính xác kể cả khi remount và khi
tab chạy nền, những trường hợp mà bộ đếm theo thời lượng thường xử lý sai.
`totalMs` chỉ là mẫu số cho phần tỷ lệ được tô đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và chuyển sang `expiredColor` khi quá hạn.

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

`StatCard` nhận `label` và `value` (cả hai đều bắt buộc), cùng với
`change` (tỷ lệ phần trăm, hiển thị kèm hướng tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Nó kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được thừa hưởng từ `Card` — nhưng đó là *tiêu đề thẻ (card header)*,
không phải giá trị thống kê. Một ô được truyền `title` và `total` sẽ
hiển thị tiêu đề ở trên với phần thống kê trống bên dưới, đó là lý do
cặp prop sai này thoạt nhìn không có vẻ bị lỗi. Trên các container hẹp,
`StatCard` sử dụng inline container query (`containerType: 'inline-size'`,
`containIntrinsicInlineSize: '12rem'` khi có `icon`): cột văn bản xuống
dòng gọn gàng (`minWidth: 0`, `overflowWrap: 'anywhere'`), loading
skeleton được giới hạn ở `maxWidth: '100%'`, và phần bọc `icon` trang
trí (`aria-hidden="true"`) sẽ tự động ẩn khi chiều rộng nhỏ hơn `10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi bật trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần header của thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần header của thẻ |
| `headerAction` | `ReactNode` | — | Vị trí tác vụ ở góc trên bên phải header |
| `actions` | `ReactNode` | — | Hàng tác vụ ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm (padding) nội dung |

Card kế thừa `Card` của MUI, vì vậy các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền qua. `CardSection` và `StatCard` cũng được
export kèm theo. Các thẻ thường được sắp xếp trong một `<Grid>` — bản
thân `<Card>` không xử lý bố cục.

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
| ---- | ---- | -------- | ------- |
| `src` | `string` | — | URL hình ảnh; fallback về chữ cái đầu nếu lỗi |
| `name` | `string` | — | Dùng để tạo chữ cái đầu + văn bản `alt` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm hiển thị trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback mang tính **tất định (deterministic)** — cùng một tên
sẽ luôn tạo ra cùng một màu sắc và các chữ cái đầu, giúp người dùng dễ
dàng nhận diện trực quan ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc thành phần Badge của MUI (sử dụng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ đếm số lượng, helper `<CountBadge>` (với `count` /
`max`) sẽ tiện dụng hơn; `<StatusDot>` hiển thị một chấm trạng thái độc lập:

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

`max` giới hạn giá trị hiển thị kèm hậu tố `+` (`99+`);
`variant="dot"` hiển thị một chấm màu không kèm số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng dữ liệu cấp thấp. Đối với hầu hết các bảng trong ứng dụng, hãy ưu tiên sử dụng
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và tác vụ theo hàng.

`<Table>` hoạt động theo cấu hình — hãy truyền `columns` + `data` (nó không
phải là kiểu kết hợp các thẻ `<TableRow>` / `<TableCell>` như MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh cho từng bản ghi. Các ô của cột này sẽ trở thành row header gốc, giúp trình đọc màn hình có thể xác định được bản ghi khi đang đọc một giá trị đo lường ở cột khác.
Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
một `TableViewport` có giới hạn kích thước, hỗ trợ focus bằng bàn phím với `scrollLabel` có thể bản địa hóa.
Phần phân trang vẫn nằm ngoài vùng cuộn và tự động thích ứng với chiều rộng của container;
`maxHeight` giới hạn số hàng hiển thị. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt theme không trong suốt.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó đang được focus;
các sự kiện bàn phím từ các phần tử điều khiển lồng bên trong vẫn giữ nguyên hành vi gốc.

Hãy sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để các cột hiển thị dễ đọc.
`AdminDataTable` nhận `minWidth` cho toàn bộ bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI được tự kết hợp (composed), hãy tái sử dụng trực tiếp cùng một viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Hãy giữ phần phân trang bên ngoài `TableViewport`. Nó chỉ cung cấp vùng cuộn
chứ không xử lý dữ liệu hàng, sắp xếp hay cung cấp một cơ chế phân trang thứ hai.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Lớp bọc ApexCharts với các cấu hình mặc định nhận biết theme.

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

`useChart` hợp nhất các tùy chỉnh ghi đè của bạn vào các giá trị mặc định
theo theme của Prism (màu sắc, đường lưới, tooltip, phông chữ). Luôn đi qua
hook này thay vì truyền trực tiếp các tùy chọn ApexCharts thô — giúp giữ cho
giao diện đồng nhất.

Entry độc lập `components/chart` giúp tách phần biểu đồ ra khỏi barrel
component chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy-load).
Các giá trị chiều cao dạng số sẽ giữ trước không gian của biểu đồ trong lúc
đang tải; lớp bọc có thể co lại bên trong các workspace dùng flex/grid.
Tooltip và chú thích (legend) kế thừa theme đang hoạt động, bao gồm cả các
tiền tố biến CSS tùy chỉnh. `prefers-reduced-motion` sẽ tắt hoạt ảnh ngay cả
khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành (operational time series), hãy sử dụng đường
thẳng, đơn vị rõ ràng và nhãn thời gian cục bộ/UTC. `{ x, y: null }` đại
diện cho các mẫu dữ liệu bị thiếu; không thay thế bằng số 0 hoặc nối liền các
khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và bảng
thay thế khi giá trị chính xác đóng vai trò quan trọng. Các nút điều khiển lựa
chọn nên là các nút bấm thông thường có thể thao tác bằng bàn phím nằm bên
ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền vào dưới dạng **children** (không phải prop mảng `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | -------- |
| `children` | `ReactNode` (các slide) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="vi" />

Điều khiển trạng thái mở/chỉ mục bằng `useLightbox`, sau đó spread
`getLightboxProps()` vào `<Lightbox>` (component này nhận một mảng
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

Hỗ trợ điều hướng bằng bàn phím (phím mũi tên, Esc), điều khiển thu phóng,
ảnh thu nhỏ (thumbnails), bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Trình chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch bản đồ hoặc xóa lựa chọn. Ví dụ này chạy với map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung: container theo tỷ lệ khung hình thông qua `ratio` (không gây xô lệch
bố cục), fallback khi lỗi (URL `fallbackSrc` hoặc một `fallback` ReactNode),
tải lười mặc định (tắt bằng `disableLazy`), và `placeholder` tùy chọn khi
đang tải. (Tên prop là `ratio` — không phải `aspectRatio`.)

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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; dạng đám mây sẽ định cỡ
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ hiển thị dưới dạng
danh sách xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng tag.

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

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi breadcrumb |
| `heading` | `string` | — | Tiêu đề trang phía trên breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Khe hành động bên phải |
| `linkComponent` | `ElementType` | — | Thành phần `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb hoạt động ở phía client. Cung cấp đích đến thực tế cho các mục cấp trên và để trang hiện tại không có `href`. Trang hiện tại được khai báo bằng `aria-current="page"`. Trang tài liệu này tích hợp phần điều chỉnh của Prism giúp cả hai cấp đều dễ đọc trong giao diện đang kích hoạt trước khi quá trình hydration diễn ra.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` được điều khiển bằng cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và điều khiển trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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
Một biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này được điều khiển bằng cấu hình — truyền một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ gọn nhẹ cho các trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không phải số lượng `columns` cố định):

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

Trình tạo điều hướng thanh bên. `<DashboardLayout>` sử dụng component này ở bên trong; bạn cũng có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các phần, mỗi phần có một `subheader` tùy chọn và một mảng `items` (trạng thái đang hoạt động được suy ra tự động từ router):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi route. Truyền vào `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy trong các lần chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển bằng cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng biệt):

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

Mặc định theo chiều ngang; truyền `orientation="vertical"` cho stepper dọc ở cạnh bên. `StepperActions` + `useStepper` xử lý việc kết nối chuyển tiếp/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>` — `<Tabs>` sẽ dựng dải tab từ `value` / `label` của từng panel và render panel đang hoạt động. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động cho bạn khi bạn cần dùng nó bên ngoài component.

Các tab không kiểm soát sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Đối với bản xem trước chỉ đọc hoặc một khung nhìn đang chờ hydration, hãy giữ lựa chọn trong trạng thái được kiểm soát bằng `value` và `onChange`. Nội dung đang chọn vẫn có thể đọc được trong khi `disabled` ngăn thao tác nhập; việc bật lại các tab sau đó sẽ giữ nguyên lựa chọn đó.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ gửi yêu cầu đóng khi tab đang được focus. Nhấp vào nút đóng không chọn một tab đang không hoạt động. `closeDisabled` tạm ngừng khả năng đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên hỗ trợ tiếp cận đã được bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các component con `TabPanel`. Hành động đóng là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như xử lý lựa chọn trong chế độ kiểm soát. Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc sang tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab đã bị xóa, bên gọi nên chuyển focus sang nút điều khiển tạo mới hoặc một hành động tiếp theo hợp lý khác. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng được theo dõi bằng `<ScrollSpySection id="…">`, và đọc phần đang nằm trong vùng nhìn thấy từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tích hợp sẵn dạng `<ScrollSpy items={…}>`:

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

Theo dõi phần nào đang nằm trong vùng nhìn thấy thông qua `activeId`. Được sử dụng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — nó không phải là nút "cuộn lên đầu trang" nổi. Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Định kiểu đa trình duyệt cho thanh cuộn gốc. Trên thiết bị trỏ chính xác, con trượt sẽ trong suốt khi đứng yên và xuất hiện khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong. Việc hiển thị không làm thay đổi kích thước của vùng cuộn. Thao tác chạm và chế độ tương phản cưỡng bức vẫn giữ cho các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để con trượt luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ nguyên khả năng cuộn. CSS nền tảng dùng chung cũng mang lại hành vi tương tự cho các vùng tràn lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các trường nhập liệu tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
`FormProvider` của react-hook-form bao quanh thông qua `name`:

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

Các thành phần có sẵn bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` và nhiều thành phần khác.

Mỗi trường văn bản kế thừa các props của `TextField` từ MUI cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường của react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ MUI `TextField` |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
từ Zod schema sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
sẽ ghi đè trên từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái dạng pill; `StatusLabel` và
`BooleanLabel` là các preset sẵn có:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point tách riêng là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản dựa trên lớp nền bán trong suốt được hòa trộn lên bề mặt `paper` của theme,
thay vì chỉ so với màu `paper` đơn thuần. Chúng tự chọn tông màu có độ tương phản
tối thiểu 4.5:1 cho chữ nhỏ, sử dụng thang tông mở rộng của Prism khi
cần thiết. Cơ chế này cũng xử lý các preset có vai trò tông màu đảo ngược ở dark-mode. Các nhãn `inverted`
sử dụng bề mặt màu trắng của chính chúng để so sánh.

Màu sắc vẫn gắn liền với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu MUI thuần túy
không có tông màu phù hợp, hoặc màu thương hiệu chỉ trình duyệt mới phân giải được,
sẽ dự phòng về màu chữ ngữ nghĩa. `sx` có thể ghi đè cách hiển thị;
khi thay đổi màu nền hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Luôn giữ một
trạng thái dạng chữ đi kèm với màu sắc và dùng kích thước chữ dễ đọc bên trong các biểu đồ/trực quan hóa có thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Ô nhập tìm kiếm có debounce kèm nút xóa nhanh:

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

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau bấy nhiêu mili-giây kể từ lúc
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không phải tự gắn
`useDebounce` ở từng nơi gọi. Nút xóa được tích hợp sẵn. `aria-label` đặt tên cho ô nhập liệu độc lập với `placeholder` của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy spread giá trị trả về của hook vào component
(các giá trị ngày là đối tượng Day.js):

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

`variant` nhận `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại. `<DateRangeInput>` (dạng
biểu mẫu nội tuyến hai trường) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các trường nhập thời lượng (TTL, timeout). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không giới hạn):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa chuỗi đơn vị thời gian.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown chọn quốc gia theo chuẩn ISO 3166 có quốc kỳ + tìm kiếm. Component này
**không kèm tài nguyên tĩnh (asset-free)** — phía sử dụng tự cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia:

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

Trình soạn thảo văn bản đa định dạng (rich-text) dựa trên TipTap và trình kết xuất chỉ đọc.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc cấu hình
`{ items: [...] }` tường minh — không nhận mảng trần:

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

Các thay đổi được gửi đồng bộ theo transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn chi phí ở phía host, không làm điều đó với bản nháp gốc.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ chuyển đổi giữa
chế độ sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, an toàn hơn HTML thô.
(Thành phần export của trình kết xuất là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point chuyên biệt để hiển thị tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần ở entry của ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình kết xuất tự chọn định dạng từ nội dung mà nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các props: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền vào một component `Link`
nhận biết router để giữ các liên kết nội bộ ở phía client).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh theo phong cách `Cmd+K`. Component tự quản lý trạng thái đóng/mở thông qua
`triggerKey` (mặc định là `'k'` + phím meta của hệ điều hành) — chỉ cần truyền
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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Khớp mờ (fuzzy-match) theo tiêu đề + từ khóa; điều hướng bằng phím mũi tên
+ Enter; phím Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ controlled.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được quản lý tập trung: khai báo `filters` (một mảng
`FilterConfig[]`), giữ một đối tượng `values` duy nhất, và cập nhật qua
một hàm `onChange` duy nhất:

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

Mỗi bộ lọc là `{ key, type, label, options?, … }`. Module này
cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho
các giao diện bảng quản trị. (Không có export `<AdminFilters>` và không có sẵn
tính năng lưu thành view.) Các điều khiển tự động xuống dòng trong độ rộng khả dụng. Bộ lọc `search`
giãn ra để tận dụng khoảng trống dư; các điều khiển select và range co lại trước khi bị
tràn. Chỉ sử dụng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu dưới dạng `<key>From` và `<key>To`; khoảng số lưu dưới dạng `<key>Min` và
`<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu mút được phát ra trong một lần `onChange`, đồng thời giữ nguyên
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; `placeholder` riêng trên từng mục `date-range`
sẽ ghi đè placeholder chung của bộ lọc khoảng ngày. Một khoảng nhập một phần, bao gồm cả
giá trị số 0, vẫn được tính là đang kích hoạt và có thể đặt lại. `onReset` cho phép host khôi phục
các giá trị mặc định của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng trượt cạnh — trái, phải, trên, dưới:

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
(không có prop preset `size`). Các biến thể qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào lớp nền (backdrop)
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Một wrapper nội dung xếp dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Component này **không** render tiêu đề hay breadcrumb
— hãy kết hợp `<Breadcrumbs>` + tiêu đề phía trên nó, hoặc dùng một
layout. Đối với breadcrumbs, sử dụng component `<Breadcrumbs>` độc lập
(ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Sử dụng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề mục trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở trong tab khác.
Truyền ID trang hiện tại vào `activeId`. Đối với một chương chỉ dùng để nhóm các chủ đề,
hãy cung cấp `children` và bỏ qua `href`.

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

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký bộ khởi tạo cho
trang hiện tại. Một mục lục tùy chỉnh có thể dùng cùng hành vi này.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Dùng `title`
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

Lumen thu thập một bộ khởi tạo cho mỗi tài liệu. Nó tôn trọng focus từ bàn phím,
các đích fragment bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook trên
server trả về một đối tượng rỗng khi không có trình kết xuất thu thập hoặc khi
bị tắt. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được cấu hình qua dữ liệu — truyền vào mảng `items` (không có
component con `<Accordion.Item>`). Mặc định chỉ mở một mục; truyền
`multiple` để cho phép mở nhiều mục cùng lúc:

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

Cấu trúc mỗi mục: `{ id, title, subtitle?, content, icon?, disabled? }`.
Wrapper tiện ích `<SimpleAccordion>` cũng được export kèm theo.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` có
viền gradient chuyển động — và `MotionLazy`, một provider giúp
lazy-load các tính năng của framer-motion (không có wrapper hiệu ứng xuất hiện tổng quát kiểu
`<Animate type="fade-up">`):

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

Nhúng SVG và áp dụng màu sắc thông qua CSS mask (mặc định dùng
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một theme
token qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn đổi màu icon mà không cần xuất nhiều bản sao cho từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần, và mở nó thông qua hook `useSettingsDrawer` — không có
component `<Settings>` đơn lẻ nào nhận props `open`/`onClose`:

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
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Hiển thị dòng thời gian các thay đổi (không có component `<Changelog>`
đơn lẻ — hãy kết hợp một `<ChangelogTimeline>` với các phần tử con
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

## Khả năng tiếp cận — trên toàn bộ danh mục {#accessibility--across-the-catalog}

Mỗi component tương tác đều có:

- **Quản lý focus** — `useFocusTrap` trong các modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bàn phím** — hỗ trợ đầy đủ cho menu, tab,
  stepper, command palette, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — helper style `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có icon
  và các chỉ báo trạng thái.
- **Giảm chuyển động** — các hoạt ảnh tôn trọng `prefers-reduced-motion`.

Các nút / ô nhập / hộp chọn kế thừa nền tảng khả năng tiếp cận của MUI v9,
vốn tuân thủ mặc định chuẩn WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Mỗi component của Prism đều cung cấp phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 truyền thẳng `ref` qua props
— **không có wrapper `forwardRef`** lồng thêm lớp,
và phía sử dụng cũng không cần dùng `React.forwardRef`.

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

Các component cung cấp imperative handle sẽ gắn kiểu dữ liệu của handle
thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng
— trải nghiệm sử dụng đồng nhất, không cần thủ tục rườm rà với `useImperativeHandle`
ở phía sử dụng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism export lại API `slotProps` của MUI v9.
Các dạng cũ như `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để đảm bảo tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời
(deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`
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

Quá trình chuyển đổi tương tự áp dụng cho Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) và Autocomplete
(`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Sử dụng barrel component cho các control bên dưới. [Mục lục package](../../reference/api-index.mdx) liệt kê các entry point chuyên biệt cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các export khác {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng
tại đây. Chúng được liệt kê kèm theo signature thực tế thay vì các ví dụ tự tạo — điều
còn thiếu trước đây chỉ là ghi nhận sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Danh sách dạng cửa sổ (windowed list) xây dựng trên `@tanstack/react-virtual`. Đo kích thước từng hàng khi mount, nên **chiều cao thay đổi linh hoạt** và một hàng có thể mở rộng mà không làm hỏng thao tác cuộn. `getKey` phải ổn định — đây là giá trị được giữ lại khi sắp xếp lại thứ tự. Thiết lập `maxHeight` khi phần tử cha không bị giới hạn chiều cao, ví dụ bên trong Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp vào một ô lưới |
| `ContentRoot` | styled `div` | Container kiểu chữ nơi trình kết xuất nội dung hiển thị vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `Markdown` | `{ children, className, … }` | Trình kết xuất Markdown được các trang nội dung sử dụng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải toàn bộ tập dữ liệu của bộ chọn |
| `FlagIcon` | `{ code, … }` | Cờ quốc gia, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang icon dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Thông báo cảnh báo đặt trực tiếp trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy ước trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` bao phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được thiết kế để sử dụng cùng |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện xếp chồng kèm bộ đếm phần tử vượt ngưỡng |

### Biểu đồ {#charts}

| Component | Signature | Mô tả |
| --------- | --------- | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể dùng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng biểu đồ |

### Thành phần điều hướng nội bộ {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng chính thức và đã được trình bày ở trên. Các phần cấu thành nên
chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
export để dự án có thể xây dựng cấu trúc điều hướng mà bốn preset trên chưa
bao phủ. Chỉ dùng đến chúng trong trường hợp đó; các preset mặc định đã tích hợp sẵn
hành vi hỗ trợ khả năng tiếp cận (accessibility).

### Ở các trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang tài liệu
riêng: [Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng chuyển đổi bảo toàn mã nguồn từ Markdown → tài liệu có kiểu dữ liệu → React. Hãy import `@omnitron-dev/prism/components/research/styles.css` một lần. Gói này hỗ trợ GFM, anchor tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và sơ đồ Mermaid chuẩn nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, mục lục tiêu đề và thông tin chẩn đoán; thuộc tính của node vẫn giữ nguyên vị trí trong mã nguồn.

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

Dùng `$...$` / `$$...$$` cho công thức toán học, khối mã `mermaid` cho sơ đồ, và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` lồng `:::tab{label="..."}` bên trong sử dụng cú pháp directive. Widget tùy chỉnh là các React component thông thường thuộc quyền sở hữu của host với cơ chế kiểm tra prop theo phiên bản rõ ràng. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Registry thuộc về từng tài liệu riêng lẻ, không phải trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ sẽ ở trạng thái vô hiệu kèm theo chẩn đoán mã nguồn. Các công cụ vẽ sơ đồ không được hỗ trợ sẽ giữ nguyên mã nguồn gốc; Pintora không bị diễn giải thành Mermaid. TeX chạy với chế độ tắt trust và có giới hạn mở rộng/kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình của trình kết xuất; SVG được kết xuất ra sẽ được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết đều bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa việc chạy script và tải tài nguyên bên ngoài. Các thay đổi giao diện (theme) được tuần tự hóa. Sơ đồ được căn giữa tối đa bằng kích thước tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng anchor tiêu đề `{#id}` tường minh và các liên kết phân mảnh có namespace. Để kết xuất thông điệp không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả hình ảnh mà vẫn giữ cho các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/block/cạnh chỉ giới hạn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính (main thread) của trình duyệt. Các widget do host sở hữu phải tự tuân thủ các chính sách về khả năng tiếp cận, tài nguyên, mạng và phân quyền của host. Trình kết xuất này chỉ phục vụ việc trình bày, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù theo miền. Host nắm quyền quản lý định danh phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối (block-oriented) sử dụng Tiptap/ProseMirror và tuân theo cùng
hợp đồng Markdown, công thức toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế chỉ là giá trị khởi tạo ban đầu, không phải chuỗi được kiểm soát (controlled string) sau mỗi lần gõ phím. Hãy thay thế `key` của React khi tải một phiên bản khác hoặc khi đối chiếu xung đột một cách tường minh. `onChange` nhận vào một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ chuỗi Markdown được trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm quản lý các phiên bản (revision), phân quyền, yêu cầu lưu, xử lý xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ lại cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; hãy giữ snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn trên bởi giới hạn toàn cục của bộ phân tích nghiên cứu. |
| `labels`, `previewLabels` | Nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh và có phạm vi cục bộ. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một thanh rãnh (gutter) ngữ cảnh cho khối (mặc định `true`). Các phím tắt vẫn khả dụng khi bị ẩn. |
| `className`, `sx` | Tùy biến giao diện tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chọn chèn khối. Tiêu đề, danh sách,
danh sách tác vụ, khối mã, phương trình nội dòng và bảng GFM đơn giản có cấu trúc chỉnh sửa được.
Phương trình dạng khối, sơ đồ, widget đã đăng ký và các cú pháp không được hỗ trợ sẽ giữ nguyên
mã nguồn dưới dạng khối nguyên tử (atomic block) kèm bản xem trước khoa học và hộp thoại mã nguồn.
Thanh rãnh ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang được trỏ chuột hoặc chọn.
Kéo tay nắm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Phím tắt Ctrl/Command +
Alt + Lên/Xuống giúp di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách này đều dùng chung
các transaction ProseMirror dựa trên định danh, từ chối các định danh đã cũ, và bảo toàn
vị trí con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một
bước hoàn tác (undo) độc lập, tách biệt với việc gõ phím liền kề. Nhãn `blockMenu` và `dragBlock`
có thể bản địa hóa. Chỉ một thanh rãnh duy nhất được mount cho toàn tài liệu; nội dung khoa học
không bị sao chép vào một cây DOM có thể chỉnh sửa thứ hai. Việc chỉnh sửa toàn bộ tài liệu và mã nguồn khối
là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại đang mở
và khóa các lệnh transaction. Các ô bảng gộp (table span) không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối,
không bị làm phẳng hay cắt xén âm thầm.

Các khối không bị chạm tới sẽ giữ nguyên ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ
sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế thoát ký tự (escaping) của Markdown. Đây **không** phải là cam kết bảo toàn
chính xác từng byte sau mọi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại
Markdown thông thường. Các nguyên tử công thức (formula atom), mã nguồn khoa học mờ đục và định dạng được hỗ trợ
vẫn được giữ lại. Liên kết kiểu tham chiếu, bảng căn lề và các cấu trúc chưa biết
vẫn giữ nguyên là khối mã nguồn thay vì bị xấp xỉ hóa một cách phá hủy cấu trúc.
ID khối theo phiên làm việc không phải là ID xuất bản hoặc trích dẫn ổn định; hãy lưu trữ
định danh phiên bản bất biến và bộ định vị nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần vùng nhìn thấy (viewport). React không render lại
tài liệu cha cho mỗi transaction; việc tuần tự hóa các khối không thay đổi
được lưu cache theo node ProseMirror bất biến. Tuy nhiên, quá trình tuần tự hóa và kiểm tra cấu trúc
vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các React node view cũng tiêu tốn
chi phí nhất định. Hãy đo độ trễ nhập liệu của trình duyệt tách biệt với quá trình phân tích cú pháp hay tuần tự hóa;
không có đảm bảo nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Bề mặt React Flow có thể cấu hình cho các quan hệ tri thức định kiểu. Mô hình dữ liệu độc lập với tọa độ nút của React Flow. Một quan hệ là một nút hạng nhất với các lần xuất hiện đầu vào và đầu ra có thứ tự, có tên; nó không bị làm phẳng thành các cạnh theo cặp không liên quan.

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

Thành phần này không chứng thực quan hệ. Thành phần chủ xác định xem nó đại diện cho trích dẫn, giả thuyết, suy diễn hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau được giữ nguyên, và chu trình được phép tồn tại. Kiểm tra đầu vào từ chối các danh tính trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có không gian tên độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số nút thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và chẩn đoán đã được bản địa hóa. |
| `onSelect` | Lựa chọn thực thể hoặc quan hệ, bao gồm cả xóa lựa chọn. |
| `layout` | Tọa độ do thành phần chủ cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo; không phải là thay đổi đồ thị ngữ nghĩa. |
| `renderDetails` | Trình kiểm tra của thành phần chủ cho đối tượng đã chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các nút; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng nhãn tối đa trước khi xuống dòng, tính bằng đơn vị canvas; mặc định 240. |
| `className`, `sx` | Định kiểu và tích hợp giao diện. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung lựa chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình hỗ trợ trợ năng, trong đó hộp thoại lấy tên trợ năng từ tiêu đề đồ thị hiển thị (`aria-labelledby`) đồng thời giữ nguyên lựa chọn và bố cục; phím Escape hoặc Thu gọn đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ điều hướng bằng bàn phím và chế độ xem danh sách cung cấp lựa chọn thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ nạp một quan hệ cùng với tất cả các điểm đầu cuối của nó. Giao diện báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn một vùng lân cận; việc thiếu một cạnh trên chế độ xem đó không đồng nghĩa với việc không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách hiển thị này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp bố trí đã đo đạc. Mọi lần xuất hiện có thứ tự đều giữ nguyên toàn bộ văn bản và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo khung nhãn đã kết xuất, xuống dòng cho các vai trò dài và đặt các khung tránh chồng lấn với các nhãn và nút khác. Các nhãn bị dịch chuyển có đường dẫn chấm nối tới trung điểm đường đi của chính chúng. Việc bố trí mang tính tất định đối với hình học đã đo; nó không khẳng định bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Thành phần tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước nút thay đổi. Thao tác kéo và thu phóng biến đổi trên cùng một hình học không gian tổng thể. Điều khiển vừa khung hình bao gồm cả các nhãn nằm ngoài ranh giới nút; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Mọi cạnh được nạp đều được giữ gắn kết để việc cắt tỉa theo khung nhìn không âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được nạp. Chọn một đường để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng ngăn xếp Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không có giải pháp nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI thuộc sở hữu của thành phần chủ trong Prism, việc bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho cơ chế đăng ký transaction và kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của nó định hướng cho các thành phần nút ổn định, các phép chiếu được ghi nhớ (memoized) và các chế độ xem có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là các lựa chọn khả thi ở cấp ứng dụng chủ cho chế độ xem tổng hợp sau khi đo đạc quy mô thực tế. Thành phần hiện tại không phải là một canvas triệu nút không giới hạn hay một bộ máy suy luận ngữ nghĩa. Cả hai thành phần đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng thuộc sở hữu của ứng dụng; không thành phần nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, danh tính khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh đều yêu cầu các giao thức tường minh của ứng dụng chủ và không được ngầm định bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao quát thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, trợ năng và các ảnh chụp nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian beforeinput-to-animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

### Các thành phần xuất bổ sung {#additional-exported-components}

| Thành phần / trình trợ giúp | Điểm vào | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; nhập qua đường dẫn con riêng để giới hạn theo tuyến) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ hỗ trợ trợ năng (`first`, `previous`, `next`, `pending`, `labels`, `status`) có bảo toàn tiêu điểm |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn mục ngang bám cuộn CSS với `itemWidth` đáp ứng và các mũi tên cuộn nhận biết di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược nhận biết ngôn ngữ chuyển tiếp qua `later` → `soon` → `urgent` → `overdue` kèm chú giải công cụ `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Vị trí đặt `tile`/`banner`/`compact` có thể thu gọn với trạng thái tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Trình trợ giúp trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Trình kích hoạt ranh giới lỗi mệnh lệnh và các trình trợ giúp phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown và các trình trợ giúp chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần gốc và tiện ích mở rộng thanh công cụ TipTap có thể tùy chỉnh |

## Nhập thành phần theo lựa chọn {#opt-in-component-imports}

Console nhập các thành phần của mình thông qua các điểm vào gói chuyên biệt. Mỗi điểm vào đều có cả mã JavaScript và tệp khai báo trong bản dựng đã phát hành, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm thành phần sau đây có thể được nhập độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (cùng các đường dẫn con stylesheet `*/styles.css` chuyên dụng cho `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần gốc MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` để kết hợp bố cục, `@omnitron-dev/prism/state` cho các store và `@omnitron-dev/prism/netron` cho RPC và auth guard. Điểm xuất gốc (root barrel) vẫn giữ tính tương thích, nhưng việc nhập theo lựa chọn giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối giao diện](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các thành phần
- [Bố cục](./layouts.md) — các thành phần khung vỏ
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu điều khiển theo schema
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Giao diện](./theme.md) — màu sắc, kiểu chữ, chế độ tối
