---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham khảo chi tiết từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử chạy ví dụ và mở **Source code** để xem mã TypeScript.
Tài liệu tham khảo này vẫn hoạt động ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề nghị tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Xây dựng không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [blocks](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái & phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ví dụ này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo lỗi thuộc riêng về ví dụ này.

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ nổi bật trực quan |
| `icon` | `ReactNode \| false` | (được suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là bề mặt hiển thị chuẩn cho lỗi biểu mẫu **nội tuyến (inline)**
— toast/snackbar chỉ dành cho các sự kiện nền nhất thời. Component này mặc định
dùng `severity="error"`; truyền nội dung thông báo qua **children** (không có
prop `error`). Kết hợp cùng `react-hook-form`:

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

Giữ nguyên trình soạn thảo được mount khi có bản dựng mới. Tạo một monitor cho
mỗi ứng dụng và render thông báo của nó phía trên router. Bộ đọc (reader) thuộc về
ứng dụng của bạn. Trong ví dụ này, server xuất bản `{ "version": "…" }` tại
`/build.json` và HTML chứa thẻ `<meta name="build">` tương ứng.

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

Bộ đọc ở trên chỉ so sánh các ID bản dựng. Đối với chế độ bảo trì, hãy sử dụng
một endpoint trạng thái đáng tin cậy cho phép ủy quyền hoặc kết thúc trạng thái
giữ (hold) một cách tường minh. Hãy quyết định cách hiển thị từng trạng thái
trước khi bật phản hồi chặn.

| Snapshot | Những gì người dùng thấy | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu phía server, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn | Trường `checkAt` tùy chọn (tính bằng epoch milliseconds) yêu cầu thực hiện một lần đọc khác. Việc chạm mốc thời gian này không thể tự khởi tạo trạng thái giữ. |
| `holding` | Hộp thoại modal với `title` bắt buộc | Trạng thái đã được xác minh hoặc `updates.hold(data)` sau khi nhận phản hồi từ chối do bảo trì đã được xác thực. |
| `unconfirmed` | Thông báo chặn vẫn tiếp tục mở | Lần đọc thất bại hoặc mất kết nối trong lúc đang ở trạng thái giữ. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Bản dựng khác hoặc lỗi preload của Vite. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer gắn liền với vòng đời của
component. Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang
bị chặn. Các lần đọc sẽ hết thời gian chờ sau 5 giây. Các tab bị ẩn hoặc ngoại
tuyến sẽ ngừng thăm dò (polling) và kiểm tra lại khi quay trở lại. Chỉ riêng một
lần đọc thất bại không thể xóa bỏ trạng thái giữ. Hãy giữ biểu mẫu được mount phía
sau modal. Phím Escape và thao tác nhấp vào nền (backdrop) không thể đóng modal
này. Monitor không bao giờ tự tải lại tab hay tự thử lại thao tác của người dùng.
Để khởi tạo monitor trong một module bootstrap sớm hoặc mã độc lập với server mà
không kéo theo React hay MUI, hãy import `createUpdateMonitor` (cùng các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — điểm truy cập này export chính xác cùng
một factory như `@omnitron-dev/prism/components/alert`, đồng thời giữ
`useUpdateMonitor` và `UpdateNotice` nằm trong entry phía UI.
Xem cách [Console xử lý route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ điều hướng bằng bàn phím được sử dụng bởi Console và
các không gian làm việc nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự
động đánh dấu các mục là đã đọc; ứng dụng chủ cung cấp danh sách đã được phân
quyền và phân trang `items: NotificationCenterItem[]`, `unreadCount`, trạng thái
bộ lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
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

Thông báo toàn cục nhất thời. `<PrismProvider>` **không** tự động mount một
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

`useSnackbar()` cũng cung cấp các phương thức rút gọn `success` / `error` /
`warning` / `info` / `close`. Cấu hình `defaultDuration`, `defaultPosition`,
`maxSnackbars` và `sx` trên `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — hãy truyền xuyên suốt `open` /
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

`onConfirm` có thể là hàm async — truyền `loading` để hiển thị vòng xoay tải
trong khi chờ xử lý. Một preset `<DeleteDialog>` cũng được export sẵn.

Đối với các lượt rà soát vận hành dài mà tiêu đề và các nút quyết định cần luôn
hiển thị trong khi cuộn xem bằng chứng,
`@omnitron-dev/prism/components/confirm-dialog` còn export thêm `<ReviewDialog>`:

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

Hãy bỏ qua `onClose` khi lượt rà soát chưa thể đóng một cách an toàn; focus sẽ
quay về phần tử kích hoạt sau khi thoát thông qua `useOverlayFocusReturn`.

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

Tooltip tiêu chuẩn của MUI được tích hợp theme của Prism. Hãy bọc một phần tử
con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn màn hình — cách dùng phổ biến nhất là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render thông qua một portal, hoặc ghi đè chỉ báo tiến trình
bằng `slots.progress` / `slotProps.progress`. `SplashScreen` (màn hình chờ có
nhận diện thương hiệu toàn màn hình) và `Spinner` (nội tuyến) cũng được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Phần giữ chỗ có hiệu ứng động trong lúc dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc Skeleton của MUI (`variant`: `text` / `circular` /
`rectangular`). Đối với các phần giữ chỗ dạng tổ hợp, hãy sử dụng các export
chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Sử dụng cho mọi danh sách có khả năng bị trống.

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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có minh họa đặt
tên sẵn tích hợp). `icon` được render bên trong một khung tròn có màu;
`illustration` được render nguyên trạng. `SearchEmptyContent` và
`LoadingEmptyContent` là các biến thể cấu hình sẵn.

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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ / lỗi trong event
handler — những lỗi đó đi qua các global window error handler. Bỏ qua `fallback`
để sử dụng màn hình lỗi tích hợp sẵn (có chi tiết stack ở chế độ dev).

Đặt một route boundary bao quanh outlet và giữ các trình soạn thảo bền vững ở
bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ chỉ hiển
thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ reset lại
fallback đang hiển thị. Điều này giúp ngăn việc thử lại route bị lỗi trong cùng
một lần cập nhật.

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

Các biến thể dạng tuyến tính và hình tròn; hỗ trợ chế độ xác định (determinate)
và không xác định (indeterminate). (Không có một export `<Progress>` duy nhất —
hãy chọn component cụ thể.)

`CountdownRing` đếm ngược đến một **mốc thời hạn (deadline)** (`Date` hoặc chuỗi
ISO), chứ không đếm theo một khoảng thời lượng: nó giữ nguyên độ chính xác qua
lần remount và khi tab chạy nền, hai trường hợp mà bộ đếm theo thời lượng thường
tính sai. `totalMs` chỉ đóng vai trò mẫu số cho tỷ lệ phần đã lấp đầy — bỏ qua
nó thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Component chuyển sang `warningColor`
khi thấp hơn `warningThresholdMs` và sang `expiredColor` khi quá hạn.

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
`change` (tỷ lệ phần trăm, được hiển thị kèm mũi tên hướng), `icon`,
`color`, `subtitle` và `loading`. Component này mở rộng từ
`Omit<CardProps, 'children'>`, vì vậy `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của thẻ*, chứ không phải
chỉ số thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần tiêu đề
với một chỉ số trống ở bên dưới, đó là lý do cặp prop sai này thoạt nhìn
không có vẻ bị lỗi. Trên các container hẹp, `StatCard` sử dụng container query
nội tuyến (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có truyền `icon`): cột văn bản xuống dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các khung loading skeleton bị giới hạn ở `maxWidth: '100%'`, và
phần bọc `icon` trang trí (`aria-hidden="true"`) sẽ tự động ẩn khi chiều rộng nhỏ hơn
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | -------- | ------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi bật trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần đầu thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần đầu thẻ |
| `headerAction` | `ReactNode` | — | Khe hành động góc trên bên phải phần đầu thẻ |
| `actions` | `ReactNode` | — | Hàng nút hành động ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ phần đệm nội dung |

Card kế thừa từ `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
export kèm theo. Các thẻ thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
không tự xử lý bố cục.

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
| `src` | `string` | — | URL hình ảnh; dự phòng bằng chữ cái đầu tên |
| `name` | `string` | — | Dùng để lấy chữ cái đầu và văn bản alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số đếm) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Giá trị dự phòng mang tính **tất định** — cùng một tên luôn tạo ra
cùng một màu sắc và chữ cái đầu, giúp người dùng dễ dàng nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc quanh MUI Badge (sử dụng `badgeContent` / `variant="dot"`).
Để hiển thị lớp phủ đếm số lượng, helper `<CountBadge>` (với `count` /
`max`) tiện dụng hơn; `<StatusDot>` hiển thị một chấm trạng thái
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
`variant="dot"` hiển thị một chấm màu không kèm chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Đây là bảng dữ liệu cấp thấp. Đối với hầu hết các bảng trong ứng dụng, hãy ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
để có sẵn tính năng lọc, sắp xếp, phân trang và các hành động trên từng hàng.

`<Table>` hoạt động theo cấu hình — hãy truyền `columns` + `data` (đây không phải
kiểu ghép thành phần `<TableRow>` / `<TableCell>` như MUI):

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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh cho từng bản ghi. Các ô của cột này trở thành tiêu đề hàng gốc, giúp trình đọc màn hình có thể nhận biết bản ghi khi đang đọc giá trị đo lường ở một cột khác.
Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, hỗ trợ focus bằng bàn phím với `scrollLabel` có thể bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự động thích ứng với chiều rộng của container;
`maxHeight` giới hạn chiều cao vùng hiển thị các hàng. Các ô tiêu đề cố định sử dụng bề mặt nền đục theo theme.
Các hàng có `onRowClick` nhận phím Enter và Space khi bản thân hàng đó được focus;
các sự kiện bàn phím từ các phần tử điều khiển lồng bên trong vẫn giữ nguyên hành vi gốc.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc hơn.
`AdminDataTable` nhận `minWidth` cho toàn bộ bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Đối với bảng MUI được ghép thủ công, hãy tái sử dụng trực tiếp cùng một viewport đó:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang nằm bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn, không cung cấp dữ liệu
hàng, tính năng sắp xếp hay một bản cài đặt phân trang thứ hai.

Đối với các phép so sánh số học trên cùng một dải giá trị, nơi người dùng trình đọc màn hình và người đọc
thông thường đều cần giá trị chính xác đi kèm với các điểm đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export
`ComparisonScale` (cùng với `ComparisonScaleProps` và `ComparisonScaleRow`):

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

`ComparisonScale` render một thẻ `<table>` gốc với các tiêu đề hàng, một dải biểu đồ chấm
SVG trang trí (`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng đánh dấu riêng biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` được hiển thị ở đầu dải giá trị, `null` hiển thị `missingLabel` (mặc định là
`'—'`) không kèm điểm đánh dấu, còn các giới hạn không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc
giá trị nằm ngoài phạm vi sẽ ném ra lỗi `RangeError`.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Wrapper cho ApexCharts với các cấu hình mặc định nhận biết theme.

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

`useChart` hợp nhất các tùy chỉnh ghi đè của bạn vào cấu hình mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Hãy luôn đi qua hook này
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — để giữ cho giao diện theme
được nhất quán.

Điểm truy cập độc lập `components/chart` giúp tách phần biểu đồ ra khỏi file barrel component
chính của ứng dụng. Thư viện vẽ biểu đồ được tải lười. Chiều cao dạng số sẽ giữ chỗ trước
cho vùng biểu đồ trong lúc đang tải; lớp bọc có thể thu gọn bên trong các không gian làm việc flex/grid.
Tooltip và chú giải kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` sẽ vô hiệu hóa hoạt ảnh ngay cả khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian giờ địa phương/UTC.
`ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng `rangeBar` và
`rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ tròn/donut).
Hãy dùng `null` (`y: null`) cho các mẫu dữ liệu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng dữ liệu
thay thế khi giá trị chính xác đóng vai trò quan trọng. Các nút chọn phải là các nút bấm thông thường
có thể thao tác bằng bàn phím và đặt bên ngoài hình ảnh biểu đồ. `ChartLegends` tự động xuống dòng đối với các nhãn dài.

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

Hỗ trợ điều hướng bằng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ,
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Trình chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo di chuyển bản đồ, hoặc xóa lựa chọn. Ví dụ này chạy với map worker được đóng gói sẵn cùng dữ liệu riêng của nó.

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

Bổ sung các tính năng: khung chứa tỷ lệ khung hình thông qua `ratio` (không gây dịch chuyển bố cục),
hiển thị dự phòng khi lỗi (URL `fallbackSrc` hoặc một ReactNode `fallback`),
mặc định tải lười (tắt bằng `disableLazy`), và một
`placeholder` tùy chọn khi đang tải. (`ratio` mới là tên prop — không phải
`aspectRatio`.) Khi nguồn ảnh thay đổi (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`), một thế hệ render nội bộ sẽ được tăng lên để gắn lại đồng bộ
thẻ `<img>` bên dưới và bỏ qua các callback `onLoad`/`onError` lỗi thời
từ những request đã bị thay thế, tránh hiện tượng chớp điểm ảnh cũ khi chuyển đổi nhanh qua lại `A → B → A`.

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

Mỗi thẻ có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ sẽ định cỡ
các thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ render dưới dạng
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
| `heading` | `string` | — | Tiêu đề trang phía trên breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Slot action bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb hoạt động ở phía client. Hãy gán đích đến thực sự cho các mục cấp cha và để trống `href` cho trang hiện tại. Trang hiện tại được công bố bằng `aria-current="page"`. Các liên kết quay lại, breadcrumb và phần mở rộng khi thu gọn đều đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang web này bao gồm bản hiệu chỉnh của Prism giúp giữ cho cả hai cấp luôn dễ đọc trong theme đang hoạt động trước khi hydration.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ trigger nào:

`<Menu>` được điều khiển theo cấu hình — truyền `items` (một mảng `MenuItemDef[]`), và điều khiển trạng thái mở/anchor bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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

Cấu trúc item: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Biến thể `<ContextMenu>` cũng được export để dùng cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Dropdown nhiều cột dành cho các trang có cấu trúc điều hướng sâu. Component này được điều khiển theo cấu hình — truyền một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ gọn nhẹ cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không phải `href`); `icon` có kiểu `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình dựng thanh điều hướng bên (sidebar). `<DashboardLayout>` sử dụng component này ở bên trong; bạn có thể dùng nó độc lập:

Được điều khiển bởi prop `data` — một mảng các section, mỗi section gồm `subheader` tùy chọn và một mảng `items` (trạng thái active được tự động suy ra từ router):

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

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển route. Truyền cho nó `pathname` hiện tại (và tùy chọn `search`) từ router; thanh sẽ hoàn tất khi các giá trị đó thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh hiện tượng nhấp nháy ở các lần chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển theo cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng biệt):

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

Mặc định nằm ngang; truyền `orientation="vertical"` để hiển thị stepper dọc ở cạnh bên. `StepperActions` + `useStepper` xử lý việc kết nối các thao tác tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền một mảng `tabs` gồm `{ value, label, content }`, hoặc kết hợp các component con `<TabPanel>` — `<Tabs>` sẽ xây dựng dải tab từ `value` / `label` của mỗi panel và render tab đang active. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị active giúp bạn khi cần dùng bên ngoài component.

Các tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào active. Đối với chế độ xem trước chỉ đọc hoặc giao diện đang chờ hydration, hãy giữ lựa chọn trong state có kiểm soát `value` và `onChange`. Nội dung đã chọn vẫn có thể đọc được trong khi `disabled` ngăn người dùng nhập liệu; sau đó khi bật lại các tab, lựa chọn đó vẫn được bảo toàn.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ gửi yêu cầu đóng khi tab đang được focus. Nhấp vào nút đóng không chọn một tab đang không active. `closeDisabled` tạm ngưng khả năng đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng (accessible name) đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các component con `TabPanel`. Việc đóng chỉ là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như cập nhật lựa chọn ở chế độ có kiểm soát. Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab đứng trước khi đóng tab cuối cùng. Khi tất cả các tab đã bị xóa, bên gọi nên đưa focus về nút tạo mới hoặc một hành động hợp lý tiếp theo. Mặc định các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu mỗi vùng được theo dõi bằng `<ScrollSpySection id="…">`, và đọc section đang nằm trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng tích hợp sẵn `<ScrollSpy items={…}>`:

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

Theo dõi section nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — đây không phải là nút "cuộn lên đầu trang" dạng nổi. Với nhu cầu đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu đa trình duyệt cho thanh cuộn gốc (native scrolling). Trên thiết bị trỏ chính xác (fine pointer), thanh trượt (thumb) sẽ trong suốt khi ở trạng thái nghỉ và hiện lên khi di chuột vào vùng chứa hoặc có focus bàn phím bên trong. Việc hiển thị không làm thay đổi kích thước của vùng cuộn (scrollport). Thao tác chạm và chế độ forced-colors vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để thanh trượt luôn hiển thị. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi giữ nguyên khả năng cuộn. CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng tràn (overflow) lồng nhau.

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

Các thành phần khả dụng bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành phần khác.

Mỗi trường văn bản kế thừa các prop của `TextField` trong MUI và bổ sung:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường trong react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo từ
lược đồ Zod sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
sẽ ghi đè trên từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các nhãn trạng thái; `StatusLabel` và
`BooleanLabel` là các mẫu dựng sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm nhập tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn soft có màu
đo độ tương phản dựa trên nền bán trong suốt được phối lên bề mặt giấy của chủ đề,
thay vì chỉ so với màu giấy. Chúng chọn một tông màu có độ tương phản tối thiểu 4.5:1
cho văn bản nhỏ, sử dụng thang tông màu mở rộng của Prism khi cần. Điều này cũng xử lý
các mẫu dựng sẵn có vai trò tông màu đảo ngược ở chế độ tối. Các nhãn inverted sử dụng
bề mặt trắng của chúng để đối chiếu.

Màu sắc vẫn gắn với các biến CSS và tiền tố tùy chỉnh của chủ đề. Các bảng màu MUI
thuần túy không có tông màu phù hợp, hoặc màu thương hiệu chỉ có thể phân giải bởi
trình duyệt, sẽ lùi về văn bản ngữ nghĩa. `sx` có thể ghi đè cách hiển thị;
khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Luôn giữ
nhãn trạng thái bằng chữ đi kèm màu sắc và dùng cỡ chữ dễ đọc bên trong các biểu đồ/hình ảnh được thu phóng.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="vi" />

Trường nhập tìm kiếm có debounce kèm nút xóa:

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
`useDebounce` ở từng nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho trường nhập độc lập với placeholder;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — hãy spread giá trị trả về của hook vào component này
(các giá trị ngày tháng là đối tượng Day.js):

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
`retry` cho gói `@mui/x-date-pickers` được tải theo yêu cầu khi hộp thoại mở lần đầu —
phím Escape và nút Hủy vẫn khả dụng trong lúc tải, nút Áp dụng chờ cho đến khi
các trường tải xong và được kiểm tra hợp lệ, và khi tải thất bại sẽ hiển thị biểu ngữ `role="alert"`
kèm nút Thử lại). `<DateRangeInput>` (biểu mẫu nội tuyến gồm hai trường, mở hộp thoại
khi nhấn Enter hoặc Space và đồng bộ các cập nhật `startDate`/`endDate` từ bên ngoài
ngay cả khi đang tải) cũng được export.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dành cho các trường nhập khoảng thời gian (TTL, timeout). Giá trị là thời lượng
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa các chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Menu thả xuống chọn quốc gia theo chuẩn ISO 3166 kèm quốc kỳ và tìm kiếm. Component này
**không kèm tài nguyên tĩnh** — bên sử dụng tự cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia nào:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị / sự kiện thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa dạng thức (rich-text) dựa trên TipTap và trình hiển thị chỉ đọc.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình tường minh
`{ items: [...] }` — không phải một mảng trần:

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

Các thay đổi được gửi đồng bộ ngay trên transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn tài nguyên ở phía host, không phải trên bản nháp chính.
Các mục thanh công cụ bị vô hiệu hóa chuyển tiếp trực tiếp `disabled` tới `ButtonBase` để
các lệnh không khả dụng được bỏ qua khi điều hướng bằng Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập nên ngăn xếp hoàn tác trống
sẽ không bao giờ vô hiệu hóa làm lại.

Để giảm kích thước bundle khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để có cùng
  các preset thanh công cụ và khối mã thuần có thể chỉnh sửa (giữ nguyên thuộc tính
  ngôn ngữ của khối mã) mà không phải đóng gói bộ ngữ pháp lowlight hay bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các phụ thuộc của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dàng chuyển đổi giữa
chế độ sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng điểm nhập chuyên biệt để hiển thị các tài liệu TipTap, Markdown hoặc HTML đã lưu. Hãy import stylesheet một lần tại điểm khởi chạy ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình hiển thị sẽ tự chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền một component
`Link` nhận biết router để giữ các liên kết nội bộ xử lý phía client).

Khi kết xuất Markdown và HTML đã được làm sạch mà không cần bộ ngữ pháp tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — nó chạy qua `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh và hỗ trợ `embeddedMedia="text"`
trong khi bỏ qua `rehype-highlight` (`Markdown` trong `content-renderer` bọc quanh
`MarkdownView` cùng tính năng tô sáng cú pháp).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Component tự quản lý trạng thái đóng/mở thông qua
`triggerKey` (mặc định `'k'` + phím meta của nền tảng) — bạn chỉ cần truyền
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

Mỗi hành động có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Khớp mờ theo tiêu đề + từ khóa; dùng các phím mũi tên
+ Enter để chọn; Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát (controlled mode).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. Trạng thái được quản lý tập trung:
khai báo `filters` (kiểu `FilterConfig[]`), giữ một đối tượng `values` duy nhất,
và cập nhật qua một hàm `onChange`:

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

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Mô-đun này
cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho
các giao diện bảng quản trị (hoặc chỉ import riêng `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và riêng `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để không kéo
toàn bộ thanh công cụ lọc và tập biểu tượng vào chunk của một route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo lựa chọn.
(Không có export `<AdminFilters>` và không có tính năng lưu thành chế độ xem tích hợp sẵn.)
Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc `search`
sẽ giãn ra để tận dụng khoảng trống dư; các điều khiển chọn và khoảng giá trị sẽ co lại
trước khi bị tràn. Chỉ sử dụng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Các bộ lọc khoảng ngày lưu `<key>From` và `<key>To`; các bộ lọc khoảng số lưu `<key>Min` và
`<key>Max`. Khi cập nhật một khoảng ngày, cả hai đầu mút được phát ra trong một lần gọi `onChange`,
giữ nguyên các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các trường nhập `date-range`
và cửa sổ lịch bật lên; một `placeholder` riêng trên mục `date-range`
sẽ ghi đè placeholder dùng chung của khoảng ngày. Một khoảng không đầy đủ, bao gồm
cả giá trị số 0, vẫn được tính là đang hoạt động và có thể đặt lại. `onReset` cho phép phía host khôi phục
các giá trị mặc định của riêng mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển cạnh — trái, phải, trên, dưới:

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
(không có prop `size` đặt sẵn). Các biến thể qua prop `variant`:
- `temporary` (mặc định) — phủ lên nội dung, đóng khi nhấp vào lớp nền (backdrop)
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Trình bao bọc nội dung xếp dọc (`gap` nhất quán giữa các phần,
tùy chọn `fill`). Thành phần này **không** kết xuất phần đầu
tiêu đề/breadcrumb — hãy kết hợp `<Breadcrumbs>` + tiêu đề phía trên nó,
hoặc dùng một layout. Đối với breadcrumbs, hãy dùng thành phần `<Breadcrumbs>`
độc lập (ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Dùng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề bên trong trang
hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để trang có thể mở trong
tab khác. Truyền ID trang hiện tại dưới dạng `activeId`. Đối với chương chỉ dùng
để nhóm các chủ đề, hãy cung cấp `children` của nó và bỏ qua `href`.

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

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký trình khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh cũng có thể dùng hành vi tương tự.
Đặt phần tử gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn.
Sử dụng tiêu đề và ID mục đầu tiên ổn định trên cả server và client.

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

Lumen thu thập một trình khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm
bàn phím, các mục tiêu phân đoạn (fragment) bên trong thanh bên và thao tác cuộn
thủ công của người đọc. Hook phía server trả về một đối tượng rỗng khi không có
trình kết xuất thu thập hoặc khi bị tắt. Khi tắt tập lệnh, liên kết hiện tại
vẫn được đánh dấu và có thể sử dụng bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển theo cấu hình — truyền vào một mảng `items`
(không có thành phần con `<Accordion.Item>`). Mặc định chỉ mở một mục
tại một thời điểm; truyền `multiple` để cho phép mở nhiều bảng cùng lúc:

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
Thành phần bao bọc tiện lợi `<SimpleAccordion>` cũng được xuất.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` xuất `AnimateBorder` — một `Box` có viền gradient
chuyển động — và `MotionLazy`, một provider tải lười (lazy-load)
các tính năng của framer-motion (không có trình bao bọc hiệu ứng vào
tổng quát `<Animate type="fade-up">`):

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

Nhúng trực tiếp (inline) một SVG và áp dụng màu thông qua CSS mask
(mặc định dùng `currentColor` — có thể truyền bất kỳ màu CSS nào,
ví dụ một theme token qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn tô màu biểu tượng mà không cần xuất nhiều bản sao cho từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu đặt sẵn).
Bao bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần và mở nó qua hook `useSettingsDrawer` — không có một thành phần
`<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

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

Trạng thái được quản lý bởi store cài đặt của Prism (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Kết xuất dòng thời gian các thay đổi (không có thành phần `<Changelog>`
đơn lẻ — hãy kết hợp một `<ChangelogTimeline>` gồm các thành phần con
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

Mọi thành phần tương tác đều hỗ trợ:

- **Quản lý tiêu điểm (focus)** — `useFocusTrap` trong modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — đầy đủ tính năng cho menu, tab,
  stepper, bảng lệnh (command palette), lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — trình trợ giúp kiểu `srOnly`, `SkipLink`
  và `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có
  biểu tượng và chỉ báo trạng thái.
- **Giảm chuyển động** — hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Các nút / ô nhập liệu / danh sách chọn kế thừa nền tảng khả năng truy cập
của MUI v9, vốn tuân thủ sẵn WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Mọi thành phần của prism đều phơi bày phần tử DOM bên dưới của nó
thông qua prop `ref` chuẩn. React 19 định tuyến `ref` trực tiếp qua props
— **không có lớp bọc `forwardRef`** nào để đi xuyên qua, và phía gọi
sử dụng cũng không cần `React.forwardRef`.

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

Các thành phần phơi bày imperative handle sẽ gắn kiểu handle qua
trường `ref?: Ref<HandleType>` trên interface props của chúng — giữ
nguyên sự tiện lợi tại điểm gọi, không cần thủ tục `useImperativeHandle`
ở phía người dùng.

## Slot props trong MUI v9 {#mui-v9-slot-props}

Đối với các thành phần có slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), prism tái xuất API `slotProps` của MUI v9.
Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
vẫn hoạt động để tương thích ngược nhưng sẽ phát cảnh báo ngừng sử dụng
(deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang
`slotProps={{ input: { … } }}`, v.v. khi bạn chỉnh sửa từng nơi sử dụng.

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

Việc di chuyển tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) và Autocomplete
(`componentsProps` → `slotProps`).

## Nhập thành phần {#per-component-subpaths}

Sử dụng barrel thành phần cho các điều khiển bên dưới. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm nhập riêng biệt cho các tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần khác được xuất {#also-exported}

Các thành phần này được xuất từ `@omnitron-dev/prism/components` nhưng chưa có mục
riêng ở đây. Chúng được liệt kê kèm theo chữ ký thực tế thay vì các ví dụ tự tạo —
điều còn thiếu chỉ là sự hiện diện của chúng trong tài liệu.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách cửa sổ hóa (windowed list) xây dựng trên `@tanstack/react-virtual`. Đo lường các hàng khi chúng được gắn kết (mount), vì vậy **hỗ trợ chiều cao thay đổi** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các số đo hàng đã lưu đệm được giữ nguyên qua các lần cuộn và các lần render lại không liên quan của thành phần cha. Đặt `maxHeight` khi thành phần cha không bị giới hạn chiều cao, ví dụ bên trong một Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để các vùng nhìn có chiều cao tự động vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần mỗi khi chạm ngưỡng (và kích hoạt lại khi phần đuôi vừa nối thêm vẫn nằm trong phạm vi ngưỡng) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bao bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | styled `div` | Vùng chứa kiểu chữ (typographic container) mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với thanh thu gọn (compact rail) tùy chọn |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (trong `content-renderer`) bổ sung tô sáng cú pháp; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) kết xuất Markdown + HTML đã làm sạch mà không dùng các bộ ngữ pháp tô sáng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ một bộ mà không cần tải tập dữ liệu của trình chọn (đường dẫn con độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập riêng theo từng ký tự `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển về biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy tắc trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover được thiết kế để sử dụng cùng `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Các ảnh đại diện xếp chồng lên nhau kèm bộ đếm phần tràn |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| ---------- | ------ | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể sử dụng tách rời khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung xương (skeleton) có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini`
là API điều hướng và đã được tài liệu hóa ở trên. Các phần tử cấu thành nên
chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được
xuất để dự án có thể xây dựng dạng điều hướng mà bốn mẫu dựng sẵn không đáp ứng
được. Chỉ dùng đến chúng trong trường hợp đó; các mẫu dựng sẵn đã tích hợp sẵn
hành vi hỗ trợ khả năng truy cập.

### Nơi khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang riêng:
[Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung một luồng chuyển đổi bảo toàn mã nguồn từ Markdown → tài liệu có kiểu → React. Import `@omnitron-dev/prism/components/research/styles.css` một lần. Gói này hỗ trợ GFM, các anchor tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và các chẩn đoán; các thuộc tính của node giữ nguyên vị trí trong mã nguồn.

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

Sử dụng `$...$` / `$$...$$` cho biểu thức toán học, khối rào `mermaid` cho sơ đồ và khối rào `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` với các `:::tab{label="..."}` lồng nhau sử dụng cú pháp directive. Widget tùy chỉnh là các component React thông thường do host sở hữu với cơ chế kiểm tra prop theo phiên bản rõ ràng. Mã nguồn không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng biệt, không thuộc trạng thái dùng chung toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ vẫn giữ trạng thái bất hoạt kèm theo chẩn đoán nguồn. Các engine sơ đồ không được hỗ trợ sẽ giữ nguyên mã nguồn của chúng; Pintora không được diễn giải thành Mermaid. TeX chạy với chế độ tin cậy bị vô hiệu hóa cùng các giới hạn về kích thước và mức độ mở rộng. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất sẽ được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi về theme được tuần tự hóa. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung có sử dụng anchor tiêu đề `{#id}` tường minh, liên kết phân đoạn theo namespace và các callout kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, các callout lồng nhau có thêm dấu hai chấm, thẻ mở chưa đóng nguyên văn, các khối rào nguyên vẹn bên trong code/math/HTML thô, và các callout nằm ngay sau một chú thích HTML hoàn chỉnh hoặc cặp thẻ `<div>` đơn giản). Đối với việc kết xuất tin nhắn không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` để hiển thị mô tả hình ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về nguồn/AST/block/cạnh giới hạn dữ liệu đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do host sở hữu phải tuân thủ độc lập các chính sách về khả năng truy cập, tài nguyên, mạng và quyền hạn của host. Trình kết xuất này cung cấp phần hiển thị, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù theo miền. Host sở hữu danh tính bản sửa đổi bất biến, xác minh digest, phân quyền và xuất bản. Các block không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo thành xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng block sử dụng Tiptap/ProseMirror và cùng hợp đồng Markdown, toán học, sơ đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích là giá trị khởi tạo, không phải chuỗi được kiểm soát trên từng lần nhấn phím. Hãy thay thế React `key` khi tải một ấn bản khác hoặc khi đối soát xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ Markdown được trả về, không lưu JSON nội bộ của ProseMirror. Host sở hữu các bản sửa đổi, phân quyền, yêu cầu lưu, xử lý xung đột và cộng tác.

| Prop | Mục đích |
| ---- | ------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ lại cho các block không thay đổi. |
| `onChange` | Snapshot của transaction; hãy lưu snapshot mới nhất trong một ref để tránh render lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các điều khiển lẫn bề mặt chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn bởi giới hạn toàn cục của bộ phân tích nghiên cứu. |
| `labels`, `previewLabels` | Các nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh và có phạm vi riêng. |
| `insertions` | Các công thức chèn block `{ id, label, source, keywords? }` bổ sung do host cung cấp. |
| `blockControls` | Hiển thị một thanh lề điều khiển block theo ngữ cảnh (mặc định `true`). Các phím tắt vẫn hoạt động khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh giao diện tương thích với theme. |

Gõ `/` trong một đoạn trống để mở bảng chọn chèn nội dung. Tiêu đề, danh sách, danh sách công việc, mã nguồn, phương trình nội dòng và bảng GFM thuần có cấu trúc chỉnh sửa được. Phương trình dạng block, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ giữ nguyên mã nguồn dưới dạng các block nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Thanh lề theo ngữ cảnh cung cấp thao tác chèn và menu block tại block đang được di chuột qua hoặc đang chọn. Kéo tay cầm để sắp xếp lại thứ tự; sử dụng menu trên thiết bị cảm ứng. Tổ hợp Ctrl/Command + Alt + Up/Down di chuyển block hiện tại mà không cần trỏ chuột. Cả ba cách này đều dùng chung các transaction ProseMirror dựa trên danh tính, từ chối các danh tính đã lỗi thời và giữ nguyên con trỏ bên trong đoạn văn bản vừa di chuyển. Mỗi thao tác block rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể được bản địa hóa. Chỉ một thanh lề được gắn cho toàn bộ tài liệu; nội dung khoa học không bị sao chép sang một cây DOM chỉnh sửa thứ hai. Các chỉnh sửa toàn tài liệu và mã nguồn block là những thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh transaction. Các ô bảng gộp (table span) không được hỗ trợ và các thao tác vượt quá ngân sách sẽ bị từ chối chứ không bị làm phẳng hay cắt bớt âm thầm; nếu một bộ lọc ProseMirror từ chối transaction chỉnh sửa tài liệu, mã nguồn block hoặc liên kết, trình soạn thảo sẽ phát sinh `source_rejected` và giữ hộp thoại mở với dữ liệu người dùng nhập vẫn còn nguyên vẹn.

Các block chưa chạm tới sẽ giữ nguyên ký tự xuống dòng và cú pháp gốc. Các block được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế escape Markdown. Đây **không** phải cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các đơn vị công thức (formula atom), mã nguồn khoa học mờ đục (opaque) và định dạng được hỗ trợ đều được giữ lại. Liên kết kiểu tham chiếu, bảng được căn chỉnh và các cấu trúc chưa biết vẫn giữ nguyên dạng block mã nguồn thay vì bị xấp xỉ gây mất dữ liệu. ID block theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu giữ danh tính ấn bản bất biến và các bộ định vị nguồn trong mô hình dữ liệu của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn (viewport). React không render lại tài liệu cha sau mỗi transaction; quá trình tuần tự hóa của các block không đổi được lưu vào bộ nhớ đệm theo node ProseMirror bất biến. Việc tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với tài liệu, và các node view React cũng có chi phí riêng. Hãy đo độ trễ nhập liệu của trình duyệt tách biệt với quá trình phân tích cú pháp hoặc tuần tự hóa; không có đảm bảo nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức có kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất (first-class node) với các lần xuất hiện đầu vào và đầu ra có thứ tự và có tên; nó không bị làm phẳng thành các cạnh nối từng cặp không liên quan.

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

Component này không chứng thực quan hệ. Host quyết định xem quan hệ đó đại diện cho trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thực thể tham gia lặp lại ở các vai trò khác nhau vẫn được giữ nguyên và cho phép tồn tại chu trình. Kiểm tra đầu vào sẽ từ chối các danh tính trùng lặp và tham chiếu treo. ID thực thể và ID quan hệ có các namespace độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Tổng số node thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Các điều khiển, hướng dẫn và chẩn đoán đã được bản địa hóa. |
| `onSelect` | Lựa chọn thực thể hoặc quan hệ, bao gồm cả thao tác bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo thả; không phải là một biến đổi ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra của host cho đối tượng đang được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trên không gian canvas giữa nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy biến giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Điều khiển mở rộng sẽ mở một không gian làm việc toàn màn hình có hỗ trợ trợ năng, với hộp thoại lấy tên trợ năng từ tiêu đề đồ thị hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; phím Escape hoặc nút Thu gọn (Collapse) sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục hỗ trợ bàn phím và chế độ xem danh sách cung cấp phương án thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi đi kèm đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu với chỉ mục để người dùng chọn một vùng lân cận; một cạnh vắng mặt trong khung nhìn đó không đồng nghĩa với việc không tồn tại quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách hiển thị này không phải cơ chế kiểm soát truy cập, giới hạn lưu trữ hay giải pháp thay thế cho phân trang phía máy chủ. Lưới mặc định là một bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp đặt vị trí đã được đo lường. Mọi lần xuất hiện theo thứ tự đều giữ nguyên đầy đủ văn bản và danh tính của nó, bao gồm cả các thực thể tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, xuống dòng các vai trò dài và đặt các hộp tránh chồng lấn lên nhãn và node khác. Các nhãn bị dịch chuyển sẽ có một đường dẫn nét đứt nối tới trung điểm đường dẫn của chính chúng. Vị trí đặt nhãn mang tính tất định đối với hình học đã đo; nó không khẳng định một bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi trên cùng một hình học thế giới. Điều khiển vừa khung (fit) bao gồm cả các nhãn nằm ngoài biên node; các chỉnh sửa tiếp theo vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh đã được tiếp nhận đều được giữ gắn kết (mounted) để kỹ thuật cắt theo khung nhìn (viewport culling) không âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên kết (incidence projection) được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn là phương án thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng ngăn xếp Tiptap/ProseMirror hiện có, tránh tạo thêm một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm theo khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống plugin và trạng thái trình soạn thảo khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các hợp đồng tích hợp khác nhau. Không giải pháp nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới một hợp đồng thống nhất. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho việc đăng ký transaction và cô lập kết xuất React.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của thư viện này định hướng cho các thành phần nút ổn định, các phép chiếu được ghi nhớ (memoized) và khung nhìn giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là lựa chọn khả thi ở cấp ứng dụng chủ cho chế độ tổng quan gộp sau khi đo đạc quy mô thực tế. Thành phần hiện tại không phải là một canvas không giới hạn hàng triệu nút hay một engine suy luận ngữ nghĩa. Cả hai thành phần đều hỗ trợ nhãn, dữ liệu, chính sách và sổ đăng ký phần mở rộng do ứng dụng sở hữu; không thành phần nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu của Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác theo khối không phải là định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù theo miền và kiểm tra chứng minh đều đòi hỏi các giao thức rõ ràng từ ứng dụng chủ và không được ngầm định bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao quát thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng tiếp cận và ảnh chụp nguồn đã tuần tự hóa chính xác. Một mẫu nhập liệu 2000 khối riêng biệt ghi lại thời gian `beforeinput`-đến-animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải INP thực tế ngoài hiện trường hay tuyên bố về trình soạn thảo nhanh nhất.

### Các thành phần xuất bổ sung {#additional-exported-components}

| Thành phần / hàm trợ giúp | Điểm nhập | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có khả năng tìm kiếm (tập dữ liệu nén ~80 kB; nhập qua subpath riêng để giới hạn phạm vi theo tuyến) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm bộ ngữ pháp tô sáng cú pháp |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Trình hiển thị TipTap có cấu trúc ở chế độ chỉ đọc không cần các phụ thuộc trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số liệu có chung thang đo, hỗ trợ khả năng tiếp cận với các hình SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang theo con trỏ mờ hỗ trợ khả năng tiếp cận (`first`, `previous`, `next`, `pending`, `labels`, `status`) và giữ nguyên tiêu điểm |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các hàm trợ giúp định dạng số thập phân chính xác và lượng tiền mã hóa độc lập với máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Hàm khởi tạo bộ giám sát cập nhật độc lập với máy chủ, không phụ thuộc React hay MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang bám điểm dừng bằng CSS với `itemWidth` đáp ứng và mũi tên cuộn nhận biết di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Thẻ trạng thái đếm ngược theo ngôn ngữ địa phương chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Khe đặt nội dung tài trợ dạng `tile`/`banner`/`compact` có thể thu gọn với trạng thái tải giữ nguyên bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Trình trợ giúp trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt ranh giới lỗi chủ động và các hàm trợ giúp phân tích stack frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các hàm trợ giúp chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần nguyên thủy và phần mở rộng thanh công cụ TipTap có thể tùy biến |

## Nhập thành phần theo nhu cầu {#opt-in-component-imports}

Console nhập các thành phần của mình thông qua các điểm nhập gói chuyên biệt. Mỗi điểm nhập đều có cả JavaScript và tệp khai báo kiểu trong bản dựng được phát hành, nhờ đó ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm thành phần sau có thể được nhập độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath bảng định kiểu `*/styles.css` chuyên biệt cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không cần `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi, `@omnitron-dev/prism/ui` cho các thành phần nguyên thủy MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc tổ hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, cùng các gói độc lập với máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh các phụ thuộc UI phía client. Barrel gốc vẫn giữ tính tương thích, nhưng việc nhập theo nhu cầu giúp ứng dụng sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Khối](./blocks.md) — các tổ hợp toàn trang được xây dựng từ các thành phần
- [Bố cục](./layouts.md) — các thành phần khung vỏ
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu theo lược đồ
- [Danh mục hook](./hooks-catalog.md) — toàn bộ 55 React hook
- [Chủ đề](./theme.md) — màu sắc, kiểu chữ, chế độ tối
