---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham khảo từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử nghiệm ví dụ và mở **Source code** để kiểm tra mã TypeScript.
Tài liệu tham khảo vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày các bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [blocks](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái và phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Mẫu này khởi đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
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
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Điều khiển biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm |
| `onClose` | `() => void` | — | Render nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ đậm trực quan |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt chuẩn cho các lỗi biểu mẫu **nội tuyến (inline)**
— toast/snackbar được dành riêng cho các sự kiện nền nhất thời.
Component này mặc định dùng `severity="error"`; hãy truyền nội dung thông báo dưới dạng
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

Giữ cho trình soạn thảo vẫn được mount khi có bản build mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, máy chủ công bố `{ "version": "…" }`
tại `/build.json` và mã HTML chứa thẻ `<meta name="build">` tương ứng.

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

Bộ đọc ở trên chỉ so sánh các ID bản build. Đối với việc bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy cho phép cấp quyền hoặc kết thúc trạng thái tạm dừng (hold) một cách tường minh. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn (blocking response).

| Snapshot | Những gì người dùng thấy | Khi nào trạng thái thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Đây cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Một thông báo không chặn | `checkAt` tùy chọn (tính bằng mili-giây epoch) yêu cầu thực hiện một lần đọc khác. Việc chạm tới mốc này không thể bắt đầu trạng thái tạm dừng. |
| `holding` | Một hộp thoại modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau khi có từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn giữ nguyên trạng thái mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm dừng. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Một thông báo không chặn kèm hành động do bạn cung cấp | Một bản build khác hoặc lỗi Vite preload. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc sẽ hết thời gian chờ (timeout) sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ ngừng thăm dò (polling) và
kiểm tra lại khi quay trở lại. Chỉ riêng một lần đọc thất bại không thể xóa trạng thái tạm dừng. Hãy giữ
biểu mẫu vẫn được mount phía sau hộp thoại modal. Phím Escape và thao tác nhấp vào nền (backdrop) không thể đóng
hộp thoại này. Monitor không bao giờ tải lại tab hoặc thử lại thao tác của người dùng.
Xem cách [Console xử lý một route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo có thể truy cập bằng bàn phím được sử dụng bởi Console và các không gian làm việc
nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
ứng dụng chủ cung cấp `items: NotificationCenterItem[]` đã được phân quyền và phân trang,
`unreadCount`, trạng thái lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
`onMarkAllRead` (tùy chọn).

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

Thông báo toàn cục nhất thời. `<PrismProvider>` **không** tự động mount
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

`useSnackbar()` cũng cung cấp các phương thức rút gọn `success` / `error` / `warning` /
`info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`,
`maxSnackbars` và `sx` trên `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một component được kiểm soát (controlled component) — hãy truyền vào `open` /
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

`onConfirm` có thể là hàm bất đồng bộ (async) — hãy truyền `loading` để hiển thị vòng xoay tải
trong khi chờ hoàn tất. Một preset `<DeleteDialog>` cũng được export sẵn.

Đối với các phiên rà soát vận hành kéo dài nơi tiêu đề và các nút quyết định phải luôn
hiển thị trong khi cuộn qua các bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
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

Bỏ qua `onClose` khi chưa thể đóng phiên rà soát một cách an toàn; tiêu điểm (focus) sẽ quay lại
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

Tooltip tiêu chuẩn của MUI được tích hợp với giao diện (theme) Prism. Hãy bọc bên trong một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn (full-viewport) — trường hợp sử dụng phổ biến là fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render thông qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình có nhận diện thương hiệu) và `Spinner` (nội tuyến)
cũng được export sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Khung giữ chỗ có hiệu ứng chuyển động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc thành phần Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các khung giữ chỗ kết hợp, hãy sử dụng các export
chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng trên mọi danh sách có thể bị trống.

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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có sẵn các
hình minh họa đặt tên trước). `icon` được render bên trong một
vùng bọc tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
cấu hình sẵn (preset).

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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ hoặc lỗi trong
event-handler — các lỗi đó sẽ đi qua bộ xử lý lỗi toàn cục của `window`.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết stack
ở chế độ dev).

Đặt một boundary ở cấp route xung quanh outlet và giữ các trình soạn thảo bền vững
nằm bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại (reset) một
fallback đang hiển thị. Điều này giúp ngăn việc thử lại route bị lỗi trong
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

Các biến thể dạng thanh ngang và hình tròn; ở cả hai chế độ xác định (determinate) và không xác định (indeterminate).
(Không có một export `<Progress>` chung duy nhất — hãy chọn đúng
component cụ thể.)

`CountdownRing` đếm ngược tới một **mốc thời hạn (deadline)** (`Date` hoặc chuỗi
ISO), chứ không phải theo một khoảng thời gian: nó vẫn giữ đúng tiến độ sau khi remount và khi
tab chạy nền, cả hai tình huống mà bộ đếm theo khoảng thời gian thường tính sai.
`totalMs` chỉ đóng vai trò mẫu số để tính phần được lấp đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Vòng tròn sẽ chuyển sang `warningColor` khi xuống dưới
`warningThresholdMs` và sang `expiredColor` khi quá hạn.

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
`change` (giá trị phần trăm, được render kèm chiều biến động), `icon`,
`color`, `subtitle` và `loading`. Component này kế thừa
`Omit<CardProps, 'children'>`, nên `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề thẻ*, không phải
giá trị thống kê. Một ô được truyền `title` và `total` sẽ render phần tiêu đề với vùng thống kê
trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ
bị lỗi.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi thị giác |
| `title` | `ReactNode` | — | Tiêu đề phần đầu thẻ |
| `subheader` | `ReactNode` | — | Phụ đề phần đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí góc trên bên phải của phần đầu |
| `actions` | `ReactNode` | — | Hàng thao tác ở phần chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

Card kế thừa `Card` của MUI, vì vậy các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng
được export. Các thẻ thường được bố trí trong `<Grid>` — bản thân `<Card>`
không xử lý layout.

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
| `src` | `string` | — | URL ảnh; tự động chuyển sang chữ cái viết tắt nếu không có |
| `name` | `string` | — | Dùng cho chữ cái viết tắt + alt text |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback mang tính **tất định (deterministic)** — cùng một tên luôn tạo ra
cùng màu sắc + chữ cái viết tắt, giúp nhận diện người dùng trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc MUI Badge (sử dụng `badgeContent` / `variant="dot"`).
Để hiển thị số đếm đè lên trên, helper `<CountBadge>` (với `count` /
`max`) tiện dụng hơn; `<StatusDot>` render một chấm trạng thái
độc lập:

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
`variant="dot"` hiển thị một chấm màu không có chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng ở mức thấp (low-level). Với hầu hết các bảng trong ứng dụng, nên ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn lọc, sắp xếp, phân trang và các thao tác trên hàng.

`<Table>` hoạt động dựa trên cấu hình (config-driven) — truyền `columns` + `data` (không phải
kiểu kết hợp `<TableRow>` / `<TableCell>` như MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh mỗi bản ghi. Các ô của cột đó trở thành row header gốc (native), giúp trình đọc màn hình nhận diện được bản ghi khi đang đọc số liệu ở cột khác.
Component cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, có thể focus bằng bàn phím cùng `scrollLabel` hỗ trợ bản địa hóa.
Phần phân trang nằm bên ngoài vùng cuộn và tự điều chỉnh theo chiều rộng container;
`maxHeight` giới hạn số hàng hiển thị. Các ô tiêu đề cố định (sticky header) dùng bề mặt theme không trong suốt.
Các hàng có `onRowClick` nhận phím Enter và Space khi chính hàng đó đang được focus;
sự kiện bàn phím từ các control lồng bên trong vẫn giữ nguyên hành vi ban đầu.

Dùng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Với bảng MUI được tự kết hợp (composed), hãy tái sử dụng trực tiếp cùng viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Nó chỉ cung cấp vùng cuộn, không xử lý
dữ liệu hàng, sắp xếp hay một cơ chế phân trang thứ hai.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Lớp bọc ApexCharts với các giá trị mặc định tương thích theo theme.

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
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — giúp giữ cho theming
nhất quán.

Entry point độc lập `components/chart` giúp tách biểu đồ khỏi barrel component
chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười (lazy load). Giá trị chiều cao dạng số giữ sẵn
không gian cho biểu đồ trong khi đang tải; lớp bọc có thể co lại bên trong không gian làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang kích hoạt, bao gồm cả các tiền tố
biến CSS tùy chỉnh. `prefers-reduced-motion` sẽ tắt animation ngay cả khi nơi gọi bật chúng.

Với chuỗi thời gian vận hành (operational time series), hãy dùng đường thẳng, đơn vị rõ ràng và nhãn thời gian giờ địa phương/UTC.
`{ x, y: null }` biểu diễn mẫu dữ liệu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Hãy cung cấp tên hỗ trợ tiếp cận (`role="img"`, `aria-label`) và một phương án thay thế dạng bảng
khi các giá trị chính xác có ý nghĩa quan trọng. Các control chọn lọc nên là nút bấm thông thường
có thể thao tác bằng bàn phím nằm bên ngoài vùng ảnh. `ChartLegends` hỗ trợ xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền vào dưới dạng **children** (không phải một prop mảng `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Kiểu | Mặc định |
| ---- | ---- | ------- |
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

Điều hướng bằng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ (thumbnail),
bộ đếm, các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch bản đồ hoặc xóa lựa chọn. Ví dụ này chạy cùng map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung: container giữ tỷ lệ khung hình qua `ratio` (không gây dịch chuyển layout),
fallback khi lỗi (URL `fallbackSrc` hoặc `fallback` dạng ReactNode),
mặc định tải lười (tắt bằng `disableLazy`), và
`placeholder` tùy chọn khi đang tải. (`ratio` là tên prop đúng — không phải
`aspectRatio`.)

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

Mỗi thẻ là `{ id, name, slug, postCount, … }`; đám mây thẻ định kích thước
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ render thành
danh sách xếp hạng thay thế. `onTagClick` nhận toàn bộ đối tượng thẻ.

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
| `heading` | `string` | — | Tiêu đề trang phía trên các mục breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí cho action bên phải |
| `linkComponent` | `ElementType` | — | Component `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ
các liên kết breadcrumb hoạt động ở phía client. Hãy gán đích đến thực tế cho các mục cấp trên và để trang hiện tại không có `href`. Trang hiện tại được công bố với `aria-current="page"`. Trang này bao gồm bản hiệu chỉnh của Prism giúp cả hai cấp đều dễ đọc trong theme đang dùng trước khi hydration.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` hoạt động dựa trên cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và
điều khiển trạng thái mở/neo (open/anchor) bằng hook `useMenu`. Không có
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

Cấu trúc phần tử: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột cho các trang có cấu trúc điều hướng sâu. Component này
hoạt động dựa trên cấu hình — truyền một mảng `data` (không có component con
`<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh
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

Các thẻ gọn nhẹ cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua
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

Trình tạo điều hướng thanh bên (sidebar). `<DashboardLayout>` sử dụng component này
ở bên trong; bạn cũng có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các section, mỗi section có một
`subheader` tùy chọn và một mảng `items` (trạng thái active được
tự động suy ra từ router):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
là các biến thể bố cục tường minh.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="vi" />

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển route. Truyền
cho nó `pathname` hiện tại (và tùy chọn `search`) từ
router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy khi chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` hoạt động dựa trên cấu hình — truyền một mảng `steps` (không có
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

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper
dọc bên cạnh. `StepperActions` + `useStepper` xử lý việc nối các thao tác tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs`
gồm `{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>`
— `<Tabs>` sẽ dựng thanh tab từ `value` / `label` của từng panel
và render panel đang active. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang active giúp bạn khi
cần dùng bên ngoài component.

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được kích hoạt. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có
panel nào active. Đối với bản xem trước chỉ đọc hoặc giao diện đang chờ hydration, hãy giữ
lựa chọn trong state được kiểm soát qua `value` và `onChange`. Nội dung đang chọn vẫn
đọc được trong khi `disabled` ngăn thao tác nhập; khi kích hoạt lại các tab thì lựa chọn đó vẫn được giữ nguyên.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp
`onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** yêu cầu
đóng khi tab đang được focus. Nhấp vào nút đóng sẽ không chọn tab không active.
`closeDisabled` tạm ngưng việc đóng trong khi vẫn cho phép chọn tab;
`closeLabel` cung cấp tên truy cập (accessible name) đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên
các component con `TabPanel`. Việc đóng là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và
xóa tab, cũng như quản lý lựa chọn ở chế độ controlled. Focus sẽ chuyển sang tab khả dụng
tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab
bị xóa, bên gọi nên chuyển focus tới nút tạo mới hoặc hành động hợp lý tiếp theo.
Mặc định các tab vẫn không thể đóng.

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
bằng `<ScrollSpySection id="…">`, và đọc section đang trong khung nhìn
từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng
của riêng bạn. Không có widget điều hướng tích hợp sẵn dạng `<ScrollSpy items={…}>`:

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

Theo dõi section nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang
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
"cuộn lên đầu trang". Để làm nút đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu nhất quán trên các trình duyệt cho thanh cuộn gốc. Trên thiết bị trỏ chính xác (fine pointer), thanh kéo sẽ
trong suốt khi không thao tác và xuất hiện khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong.
Việc hiển thị này không làm thay đổi kích thước của khung cuộn (scrollport). Thao tác chạm và chế độ forced-colors
vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để thanh kéo luôn hiển thị.
`hideScrollbar` vẫn ẩn tường minh thanh cuộn trong khi vẫn giữ khả năng cuộn.
CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng tràn (overflow) lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** chứa các input tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
thay vì một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc dữ liệu từ
`FormProvider` của react-hook-form bao quanh nó thông qua `name`:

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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều hơn nữa.

Mỗi trường văn bản kế thừa các prop từ `TextField` của MUI kèm theo:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
từ schema Zod sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
sẽ ghi đè cho từng trường riêng lẻ.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` trong biểu mẫu HTML).
Dùng `color` + `variant` cho các nhãn trạng thái dạng pill; `StatusLabel` và
`BooleanLabel` là các preset có sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm truy cập độc lập là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản dựa trên lớp nền bán trong suốt được hòa trộn lên bề mặt `paper`
của theme, thay vì chỉ dựa trên màu `paper` đơn thuần. Chúng chọn tông màu có
độ tương phản tối thiểu 4.5:1 cho văn bản nhỏ, sử dụng thang tông màu mở rộng của
Prism khi cần. Điều này cũng xử lý các preset có vai trò tông màu đảo ngược ở
chế độ tối. Các nhãn `inverted` sử dụng bề mặt trắng của chúng để so sánh.

Màu sắc vẫn được gắn với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng
màu MUI thông thường không có tông màu phù hợp, hoặc các màu thương hiệu chỉ
có thể được trình duyệt phân giải, sẽ lùi về màu chữ ngữ nghĩa. `sx` có thể ghi
đè cách hiển thị; khi thay đổi màu nền hoặc màu chữ, hãy kiểm tra lại độ tương
phản thu được. Luôn giữ trạng thái bằng chữ bên cạnh màu sắc và sử dụng cỡ chữ
dễ đọc trong các biểu đồ/trực quan hóa có thu phóng.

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

Khi `debounce > 0`, `onChange` sẽ kích hoạt sau từng đó mili-giây kể từ lúc
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không phải tự gắn
`useDebounce` ở mọi nơi gọi. Nút xóa được tích hợp sẵn. `aria-label` đặt tên
cho ô nhập độc lập với placeholder; `clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy trải (spread) giá trị trả về của hook lên component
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

`variant` là `'input'` (mặc định) hoặc `'calendar'`; truyền `translations`
để bản địa hóa hộp thoại. `<DateRangeInput>` (dạng biểu mẫu nội tuyến hai
trường) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các ô nhập khoảng thời gian (TTL, timeout). Giá trị là thời lượng
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels` để bản địa hóa
các chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown chọn quốc gia chuẩn ISO 3166 có cờ và tìm kiếm. Component này
**không kèm tài nguyên (asset-free)** — phía sử dụng sẽ cung cấp danh sách
`options` (và tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ
liệu quốc gia:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / dữ liệu thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng dựa trên TipTap và trình hiển thị chỉ đọc.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' | 'compact' |
'minimal' | 'chat' | 'inline'`) hoặc cấu hình tường minh `{ items: [...] }` —
không truyền trực tiếp một mảng trần:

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

Các thay đổi được truyền đồng bộ theo transaction của trình soạn thảo; hãy
debounce các tác vụ lưu trữ hoặc xem trước tốn tài nguyên ở phía host, không
debounce trên bản nháp chính thức.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dàng dùng chung giữa chế độ
sửa/xem, lập chỉ mục cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng điểm truy cập chuyên dụng để hiển thị các tài liệu TipTap đã lưu,
Markdown hoặc HTML. Import stylesheet một lần ở điểm khởi đầu ứng dụng nếu nội
dung có chứa mã nguồn tô sáng cú pháp. Trình hiển thị tự chọn định dạng dựa
trên nội dung mà nó nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`, `markdownComponents`, và
`routerLinkComponent` (truyền một component `Link` có nhận biết router để giữ
các liên kết nội bộ điều hướng phía client).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Component tự quản lý trạng thái mở thông qua `triggerKey`
(mặc định là `'k'` + phím meta của nền tảng) — chỉ cần truyền `actions`:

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
shortcut?, onSelect }`. Hỗ trợ tìm kiếm mờ (fuzzy-match) theo `title` +
`keywords`; phím mũi tên + Enter; Esc để đóng. Truyền `open` / `onOpenChange`
để dùng ở chế độ được kiểm soát (controlled).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Trạng thái được quản lý tập trung: khai báo `filters` (một mảng
`FilterConfig[]`), giữ một object `values` duy nhất, và cập nhật thông qua một
hàm `onChange` duy nhất:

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

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Module này cũng export
`AdminDataTable`, `StatusChip`, và `AmountCell` cho các giao diện bảng quản
trị. (Không có export `<AdminFilters>` và không có tính năng lưu thành chế độ
xem tích hợp sẵn.) Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả
dụng. Bộ lọc `search` sẽ giãn ra để tận dụng khoảng trống dư; các điều khiển
`select` và `range` co lại trước khi có thể bị tràn. Chỉ dùng một trường tìm
kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu dưới dạng `<key>From` và `<key>To`; khoảng số lưu dưới dạng
`<key>Min` và `<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu mút được phát
ra trong một lần gọi `onChange`, đồng thời giữ nguyên các giá trị lọc khác.
Một khoảng giá trị chỉ có một đầu (kể cả số 0) vẫn được tính là đang kích hoạt
và có thể đặt lại. `onReset` cho phép phía host khôi phục các giá trị mặc định
của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển trượt cạnh — trái, phải, trên, dưới:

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

Dùng `width` cho vị trí neo trái/phải và `height` cho trên/dưới (không có prop
`size` dạng preset). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào nền mờ
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Wrapper nội dung xếp dọc (`gap` nhất quán giữa các phần, tùy chọn `fill`).
Component này **không** render tiêu đề trang hay breadcrumb — hãy kết hợp
`<Breadcrumbs>` + tiêu đề phía trên nó, hoặc dùng một layout. Đối với
breadcrumb, hãy dùng component `<Breadcrumbs>` độc lập (ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho danh sách trang và `DocSectionNav` cho các tiêu đề trong
trang hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở
tab khác. Truyền ID của trang hiện tại vào `activeId`. Đối với chương chỉ dùng
để nhóm các chủ đề, hãy cung cấp `children` và bỏ qua `href`.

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

Với layout Lumen tĩnh, `DocSidebar` tự động đăng ký trình khởi tạo cho trang
hiện tại. Một mục lục tùy chỉnh có thể sử dụng hành vi tương tự. Đặt phần tử
gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Dùng tiêu đề
và ID mục đầu tiên ổn định trên cả server lẫn client.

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

Lumen thu thập một trình khởi tạo cho mỗi tài liệu. Cơ chế này tôn trọng tiêu
điểm bàn phím (keyboard focus), đích phân mảnh (fragment target) bên trong
thanh bên và thao tác cuộn thủ công của người đọc. Hook trên server trả về một
object rỗng khi không có trình render thu thập hoặc khi bị tắt. Khi script bị
tắt, liên kết hiện tại vẫn được đánh dấu và sử dụng bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được cấu hình qua dữ liệu — truyền vào một mảng `items` (không
có component con `<Accordion.Item>`). Mặc định chỉ mở một mục tại một thời
điểm; truyền `multiple` để cho phép mở nhiều mục cùng lúc:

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

Cấu trúc của item: `{ id, title, subtitle?, content, icon?, disabled? }`.
Wrapper tiện ích `<SimpleAccordion>` cũng được export.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Module `animate` export `AnimateBorder` — một `Box` với đường viền gradient
chuyển động — và `MotionLazy`, một provider tải lười (lazy-load) các tính năng
của framer-motion (không có wrapper hiệu ứng xuất hiện tổng quát kiểu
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

Nhúng SVG và áp dụng màu sắc thông qua CSS mask (mặc định dùng `currentColor` —
có thể truyền bất kỳ màu CSS nào, ví dụ một token của theme qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn đổi màu icon mà không cần xuất nhiều bản sao cho từng màu.

### Ngăn cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn cài đặt trong ứng dụng (chế độ giao diện, bố cục, bảng màu preset).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>` một lần, và mở
nó thông qua hook `useSettingsDrawer` — không có component `<Settings>` đơn lẻ
với các prop `open`/`onClose`:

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

Trạng thái được quản lý bởi store cài đặt của Prism (`useSettingsStore` từ
`@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render một dòng thời gian các thay đổi (không có component `<Changelog>` đơn
lẻ — hãy kết hợp `<ChangelogTimeline>` với các component con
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

## Khả năng truy cập — trên toàn danh mục {#accessibility--across-the-catalog}

Mọi component tương tác đều có:

- **Quản lý tiêu điểm (Focus management)** — `useFocusTrap` trong các
  modal/drawer, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab, stepper,
  command palette, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — helper kiểu dáng `srOnly`, `SkipLink` và
  `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có icon
  và các chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng tuân thủ `prefers-reduced-motion`.

Các nút bấm / ô nhập / ô chọn kế thừa nền tảng khả năng truy cập của MUI v9,
vốn đạt chuẩn WCAG 2.1 AA ngay từ mặc định.

## Refs (React 19) {#refs-react-19}

Mọi component của Prism đều để lộ phần tử DOM bên dưới thông qua prop `ref`
tiêu chuẩn. React 19 truyền thẳng `ref` qua props — **không có wrapper
`forwardRef`** nào xen giữa, và phía sử dụng cũng không cần dùng
`React.forwardRef`.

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

Các component để lộ imperative handle sẽ gắn kiểu dữ liệu của handle đó thông
qua trường `ref?: Ref<HandleType>` trên interface props của chúng — trải nghiệm
gọi hàm hoàn toàn đồng nhất, không cần thủ tục `useImperativeHandle` ở phía
người dùng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các component có hỗ trợ slot (`<TextField>`, `<Select>`, `<Autocomplete>`, …), Prism export lại API `slotProps` của MUI v9. Các dạng cũ như `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`, v.v. mỗi khi bạn chỉnh sửa từng thành phần sử dụng.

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

Việc chuyển đổi tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`), và Autocomplete (`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Sử dụng component barrel cho các điều khiển bên dưới. Trang [chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm truy cập riêng cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo tài liệu nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần được export khác {#also-exported}

Các thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng tại đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ tự tạo — thông tin trước đây còn thiếu chính là sự tồn tại của chúng.

### Danh sách và bố cục {#lists-and-layout}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Danh sách dạng cửa sổ (windowed list) trên nền tảng `@tanstack/react-virtual`. Đo chiều cao hàng khi mount, nên **hỗ trợ chiều cao thay đổi** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. `getKey` phải ổn định — đó là thứ được giữ nguyên khi sắp xếp lại thứ tự. Đặt `maxHeight` khi phần tử cha không giới hạn chiều cao, ví dụ như bên trong Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bao bọc từng phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Container định kiểu chữ mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh rail thu gọn tùy chọn |

### Nội dung {#content}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `Markdown` | `{ children, className, … }` | Trình kết xuất Markdown được các trang nội dung sử dụng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ có sẵn mà không cần tải tập dữ liệu của bộ chọn |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển về biểu tượng mặc định khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo hiển thị ngay trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy tắc trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng để sử dụng |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện xếp chồng lên nhau kèm số lượng phần tử bị tràn |

### Biểu đồ {#charts}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể sử dụng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng của biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini` là API điều hướng và đã được tài liệu hóa ở trên. Các thành phần cấu thành nên chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được export để dự án có thể tự xây dựng một cấu trúc điều hướng mà bốn preset có sẵn chưa đáp ứng. Chỉ nên dùng đến chúng khi thực sự cần; các preset đã tích hợp đầy đủ hành vi hỗ trợ khả năng truy cập (accessibility).

### Các mục khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang riêng: [Bản đồ](./maps.md). Các trường nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý giữ nguyên mã nguồn từ Markdown → tài liệu định kiểu → React. Import `@omnitron-dev/prism/components/research/styles.css` một lần. Thành phần này hỗ trợ GFM, các anchor tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và các thông báo chẩn đoán; thuộc tính của node vẫn giữ nguyên vị trí trong mã nguồn.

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

Dùng `$...$` / `$$...$$` cho công thức toán, khối mã `mermaid` cho sơ đồ, và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning`, và `:::tabs` kèm các `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Widget tùy chỉnh là các React component thông thường thuộc quyền sở hữu của host với kiểm tra prop theo phiên bản rõ ràng. Mã nguồn tài liệu không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không phải trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

Mã HTML thô và các cấu trúc không được hỗ trợ vẫn giữ trạng thái vô hiệu kèm chẩn đoán mã nguồn. Các trình vẽ sơ đồ không được hỗ trợ sẽ giữ nguyên mã nguồn; Pintora không bị diễn giải thành Mermaid. TeX chạy ở chế độ tắt `trust` và có giới hạn mở rộng/kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất ra sẽ được làm sạch (sanitize) và hiển thị như một ảnh SVG cô lập, bảo toàn các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi giao diện (theme) được tuần tự hóa. Sơ đồ được căn giữa tối đa theo kích thước tự nhiên và thu nhỏ còn 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung sử dụng anchor tiêu đề `{#id}` tường minh và liên kết phân mảnh theo namespace. Đối với việc kết xuất tin nhắn riêng tư hoặc chưa được tin cậy, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả ảnh mà vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về mã nguồn/AST/khối/cạnh giới hạn đầu vào được chấp nhận, **không phải thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do host sở hữu phải độc lập tuân thủ các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Trình kết xuất này chỉ đảm nhiệm việc trình bày, không thực hiện kiểm tra chứng minh hay ngữ nghĩa chứng minh đặc thù theo miền. Host chịu trách nhiệm về danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học theo hướng khối sử dụng Tiptap/ProseMirror và cùng hợp đồng Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích làm giá trị khởi tạo, không phải chuỗi được kiểm soát trên mỗi lần gõ phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc xử lý xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không phải chờ cập nhật theo debounce. Hãy lưu trữ chuỗi Markdown trả về, không lưu JSON nội bộ của ProseMirror. Host chịu trách nhiệm về các phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Snapshot của giao dịch (transaction); giữ snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn bởi giới hạn toàn cục của trình phân tích nghiên cứu. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh, có phạm vi cục bộ. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi ẩn. |
| `className`, `sx` | Tùy chỉnh giao diện tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn nhanh. Tiêu đề, danh sách, danh sách công việc, mã nguồn, công thức nội tuyến và bảng GFM thuần có cấu trúc cho phép chỉnh sửa. Công thức dạng khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ giữ nguyên mã nguồn dưới dạng các khối nguyên tử (atomic block) kèm bản xem trước khoa học và hộp thoại xem mã nguồn. Lề ngữ cảnh cung cấp tính năng chèn và menu khối tại khối đang được di chuột qua hoặc chọn. Kéo tay cầm (grip) để sắp xếp lại; sử dụng menu trên thiết bị cảm ứng. Nhấn Ctrl/Command + Alt + Up/Down để di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách đều dùng chung các giao dịch ProseMirror dựa trên danh tính, từ chối các danh tính đã cũ và giữ nguyên con trỏ bên trong đoạn văn vừa di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác độc lập, tách biệt với thao tác gõ liền kề. Nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ một lề điều khiển được mount cho toàn tài liệu; nội dung khoa học không bị sao chép sang một cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn bộ tài liệu và mã nguồn khối là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh giao dịch. Các ô gộp bảng (table span) không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối chứ không bị làm phẳng hay cắt bớt một cách âm thầm.

Các khối không bị chạm tới vẫn giữ nguyên ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế thoát ký tự (escaping) của Markdown. Đây **không phải** là cam kết bảo toàn chính xác từng byte sau mọi chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa Markdown thông thường. Các phần tử nguyên tử công thức, mã nguồn khoa học mờ đục và định dạng được hỗ trợ đều được giữ nguyên. Liên kết kiểu tham chiếu, bảng căn lề và các cấu trúc chưa biết vẫn giữ dạng khối mã nguồn thay vì bị xấp xỉ gây mất dữ liệu. ID khối theo phiên không phải là ID xuất bản hoặc trích dẫn ổn định; hãy lưu danh tính ấn bản bất biến và bộ định vị mã nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn (viewport). React không render lại tài liệu cha sau mỗi giao dịch; quá trình tuần tự hóa của các khối không đổi được lưu vào bộ nhớ đệm theo node ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo lường độ trễ đầu vào của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có cam kết nào về việc chỉnh sửa với thời gian hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức có kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất với các lần xuất hiện đầu vào và đầu ra có thứ tự, có tên; nó không bị làm phẳng thành các cạnh từng cặp không liên quan.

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

Component này không chứng thực quan hệ. Ứng dụng chủ xác định liệu nó biểu diễn trích dẫn, giả thuyết, dẫn xuất hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau được bảo toàn, và chu trình được phép tồn tại. Kiểm tra đầu vào từ chối các danh tính trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có không gian tên độc lập.

| Prop | Mục đích |
| ---- | -------- |
| `data` | `KnowledgeGraphData` với các thực thể và quan hệ. |
| `visibleBudget` | Số node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các nhãn điều khiển, hướng dẫn và chẩn đoán đã được bản địa hóa. |
| `onSelect` | Chọn thực thể hoặc quan hệ, bao gồm cả bỏ chọn. |
| `layout` | Tọa độ do ứng dụng chủ cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ hiển thị sau khi kéo thả; không phải là một biến đổi ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra của ứng dụng chủ cho đối tượng đang được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa các nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng nhãn tối đa trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tạo kiểu và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình hỗ trợ trợ năng, với hộp thoại lấy tên trợ năng từ tiêu đề đồ thị đang hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; nhấn Escape hoặc Thu gọn sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi đi kèm đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng một chỉ mục để người dùng chọn vùng lân cận; một cạnh vắng mặt trên khung nhìn đó không có nghĩa là không có mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngưỡng hiển thị này không phải là kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp bố trí có đo đạc. Mọi lần xuất hiện có thứ tự đều giữ nguyên toàn bộ văn bản và danh tính, bao gồm cả các thành phần tham gia lặp lại. Prism đo hộp nhãn được kết xuất, xuống dòng cho các vai trò dài và đặt các hộp tách biệt khỏi các nhãn và node khác. Các nhãn bị dịch chuyển sẽ có đường dẫn chấm nối tới trung điểm đường dẫn của chính nó. Vị trí đặt mang tính tất định đối với hình học đã đo; nó không khẳng định một bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo và thu phóng biến đổi trên cùng một hình học thế giới. Điều khiển vừa khung hình bao gồm cả các nhãn nằm ngoài giới hạn node; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh được tiếp nhận vẫn được mount để việc cắt tỉa khung nhìn không âm thầm loại bỏ vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn là phương án thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng ngăn xếp Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm khối làm sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không có giải pháp nào mặc nhiên nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI thuộc quyền sở hữu của ứng dụng chủ trong Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một hợp đồng. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho cơ chế đăng ký transaction và kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra chi tiết. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các node component ổn định, các phép chiếu được memoize và các khung nhìn có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là những lựa chọn khả thi ở cấp ứng dụng chủ cho cái nhìn tổng quan gộp sau khi đo đạc quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu node không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và sổ đăng ký mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác theo khối không phải là một định dạng lưu trữ hay một mô hình chứng minh. Cộng tác thời gian thực, danh tính khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh đều đòi hỏi các giao thức tường minh từ ứng dụng chủ và không được ngầm hiểu từ các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao quát thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, trợ năng và ảnh chụp nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Điểm truy cập | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; import qua subpath riêng để giới hạn phạm vi theo route) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang dùng con trỏ mờ hỗ trợ trợ năng (`first`, `previous`, `next`, `pending`, `labels`, `status`) với khả năng bảo toàn tiêu điểm |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang các mục dạng scroll-snap bằng CSS với `itemWidth` đáp ứng và mũi tên cuộn nhận biết di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược nhận biết locale, chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Vị trí đặt `tile`/`banner`/`compact` có thể thu gọn với trạng thái tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper trạng thái accordion có kiểm soát / không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt boundary mệnh lệnh và các helper phân tích khung ngăn xếp |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần cơ bản và phần mở rộng thanh công cụ TipTap có thể tùy chỉnh |

## Import component chọn lọc {#opt-in-component-imports}

Console import các component của mình thông qua các điểm truy cập gói chuyên biệt. Mỗi điểm truy cập đều có cả mã JavaScript và tệp khai báo kiểu trong bản dựng đã xuất bản, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (cùng các subpath stylesheet `*/styles.css` chuyên biệt cho `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần cơ bản MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc kết hợp bố cục, `@omnitron-dev/prism/state` cho các store và `@omnitron-dev/prism/netron` cho RPC và auth guard. Barrel gốc vẫn tương thích, nhưng việc import chọn lọc giúp bên tiêu thụ kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Các khối](./blocks.md) — các tổ hợp toàn trang được xây dựng từ component
- [Bố cục](./layouts.md) — các component khung vỏ
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu điều khiển bởi schema
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Chủ đề](./theme.md) — màu sắc, kiểu chữ, chế độ tối
