---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục thành phần"
description: "Tài liệu tham chiếu từng thành phần cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# Danh mục thành phần {#components-catalog}

Chọn một tác vụ, dùng thử ví dụ và mở **Source code** để kiểm tra mã TypeScript.
Tài liệu tham chiếu vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề nghị tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Lắp ghép không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [blocks](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một thành phần.

## Trạng thái và phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ví dụ này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Độ đậm trực quan |
| `icon` | `ReactNode \| false` | (suy ra) | Ghi đè (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là thành phần chuẩn cho lỗi biểu mẫu **nội tuyến** (inline)
— toast/snackbar được dành riêng cho các sự kiện nền nhất thời. Thành phần này mặc định sử dụng `severity="error"`; hãy truyền thông báo dưới dạng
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

Giữ cho trình soạn thảo vẫn được mount khi có bản dựng mới. Tạo một monitor cho mỗi
ứng dụng và render thông báo của nó phía trên router. Bộ đọc thuộc về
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

Bộ đọc ở trên chỉ so sánh các ID bản dựng. Đối với chế độ bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy có quyền cho phép hoặc kết thúc trạng thái tạm giữ (hold) một cách tường minh. Hãy quyết định cách
hiển thị từng trạng thái trước khi bật phản hồi chặn (blocking response).

| Snapshot | Người dùng nhìn thấy gì | Khi nào thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Thông báo không chặn (nonblocking) | `checkAt` tùy chọn tính theo mili-giây epoch yêu cầu thực hiện một lần đọc khác. Chạm tới mốc này không thể tự kích hoạt trạng thái tạm giữ. |
| `holding` | Hộp thoại modal với `title` bắt buộc | Trạng thái đã xác minh hoặc `updates.hold(data)` sau một từ chối bảo trì đã được xác thực. |
| `unconfirmed` | Thông báo chặn vẫn tiếp tục mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Hãy cung cấp `updates.refresh()`. |
| `available` / `load-error` | Thông báo không chặn kèm hành động do bạn cung cấp | Một bản dựng khác hoặc lỗi tải trước của Vite. Riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer cùng với vòng đời của thành phần chứa nó.
Khoảng thời gian mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc sẽ hết thời gian chờ sau 5 giây. Các tab đang ẩn hoặc ngoại tuyến sẽ ngừng thăm dò và
kiểm tra lại khi quay trở lại. Một lần đọc thất bại đơn lẻ không thể tự xóa trạng thái tạm giữ. Hãy giữ
biểu mẫu được mount phía sau modal. Phím Escape và thao tác nhấp vào nền (backdrop) không thể đóng
thông báo này. Monitor không bao giờ tự tải lại tab hay thử lại thao tác của người dùng.
Để khởi tạo monitor trong một module bootstrap sớm hoặc mã nguồn không phụ thuộc máy chủ (server-neutral)
mà không kéo theo React hay MUI, hãy import `createUpdateMonitor` (và các kiểu
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
từ `@omnitron-dev/prism/update-monitor` — module này export chính xác cùng một factory
như `@omnitron-dev/prism/components/alert` trong khi vẫn giữ `useUpdateMonitor` và
`UpdateNotice` bên trong entry giao diện người dùng.
Xem cách [Console xử lý một route bị lỗi](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo có hỗ trợ điều hướng bằng bàn phím, được Console và các không gian làm việc nghiên cứu cộng tác sử dụng.
Việc mở hộp thoại không bao giờ tự động đánh dấu đã đọc các mục;
ứng dụng chủ cung cấp danh sách đã được phân quyền và phân trang `items: NotificationCenterItem[]`,
`unreadCount`, trạng thái bộ lọc `unreadOnly`, cùng các callback `onOpenItem`, `onMarkRead` và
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
một snackbar host — hãy bọc ứng dụng của bạn bằng `<SnackbarProvider>` (từ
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

`<ConfirmDialog>` là một thành phần có kiểm soát (controlled component) — hãy truyền các prop `open` /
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

`onConfirm` có thể là hàm bất đồng bộ (async) — hãy truyền `loading` để hiển thị vòng xoay chờ
trong khi chờ xử lý. Một preset `<DeleteDialog>` cũng được export sẵn. Truyền
`mobileSheet` (mặc định `false`) trên `<ConfirmDialog>` hoặc `<DeleteDialog>` — hoặc
áp dụng helper `mobileDialogSheetSx` được export từ
`@omnitron-dev/prism/components/confirm-dialog` vào một MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` tùy chỉnh — để render dưới dạng bottom sheet
ở kích thước dưới `sm` (tối đa `90dvh`, nhận biết vùng an toàn safe-area và `env(keyboard-inset-height)`,
nội dung có thể cuộn và các nút hành động tự động xuống dòng) trong khi vẫn giữ nguyên giao diện desktop, `fullScreen`
và `scroll="body"`.

Đối với các bước rà soát vận hành dài, nơi tiêu đề và các nút quyết định phải luôn
hiển thị trong lúc cuộn xem bằng chứng, `@omnitron-dev/prism/components/confirm-dialog`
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

Hãy bỏ qua `onClose` khi chưa thể đóng bước rà soát một cách an toàn; tiêu điểm (focus) sẽ quay trở lại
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

Tooltip chuẩn của MUI được tích hợp với theme của Prism. Hãy bọc bên trong một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn — cách dùng phổ biến nhất là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render thông qua portal, hoặc ghi đè
chỉ báo tiến trình qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (toàn màn hình theo thương hiệu) và `Spinner` (nội tuyến) cũng
được export.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Khung giữ chỗ có hiệu ứng chuyển động trong lúc dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc thành phần Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các khung giữ chỗ tổng hợp, hãy sử dụng
các export chuyên dụng `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Hãy sử dụng trên mọi danh sách có thể bị rỗng.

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

`illustration` và `icon` đều nhận vào một `ReactNode` (không có
hình minh họa đặt tên sẵn nào tích hợp bên trong). `icon` được render bên trong một
vòng bọc tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
được cấu hình sẵn (preset).

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="vi" />

`fallback` nhận vào một đối tượng `FallbackProps` duy nhất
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

Bắt các lỗi render đồng bộ. Không bắt các lỗi bất đồng bộ hoặc lỗi trong trình xử lý
sự kiện — những lỗi đó đi qua các trình xử lý lỗi `window` toàn cục.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết stack
ở chế độ dev).

Đặt một route boundary xung quanh outlet và giữ các trình soạn thảo bền vững (persistent editor)
nằm bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại
fallback đang hiển thị. Điều này giúp tránh việc thử lại route bị lỗi trong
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
(indeterminate). (Không có một export `<Progress>` đơn lẻ — hãy chọn
thành phần cụ thể.)

`CountdownRing` đếm ngược đến một **mốc thời gian kết thúc** (`Date` hoặc chuỗi
ISO), chứ không phải đếm theo một khoảng thời gian (duration): nó duy trì chính xác qua quá trình remount và khi
tab chạy ngầm, cả hai tình huống mà bộ đếm theo khoảng thời gian thường xử lý sai.
`totalMs` chỉ là mẫu số cho phần đã lấp đầy — bỏ qua
prop này thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Thành phần chuyển sang `warningColor` khi thấp hơn
`warningThresholdMs` và sang `expiredColor` khi quá mốc thời hạn.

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
`color`, `subtitle` và `loading`. Nó kế thừa từ
`Omit<CardProps, 'children'>`, vì vậy `title` là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của thẻ*, chứ không phải nhãn
thống kê. Một ô được truyền `title` và `total` sẽ render phần tiêu đề cùng một
chỉ số thống kê trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn trông không có vẻ
bị hỏng. Trên các container hẹp, `StatCard` sử dụng container query nội tuyến
(`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
khi có `icon`): cột văn bản tự động xuống dòng gọn gàng (`minWidth: 0`,
`overflowWrap: 'anywhere'`), các khung xương tải giới hạn ở `maxWidth: '100%'`, và
lớp bọc `icon` trang trí (`aria-hidden="true"`) tự động ẩn khi chiều rộng dưới
`10rem`.

| Prop | Kiểu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ đậm trực quan |
| `title` | `ReactNode` | — | Tiêu đề đầu thẻ |
| `subheader` | `ReactNode` | — | Tiêu đề phụ đầu thẻ |
| `headerAction` | `ReactNode` | — | Vị trí góc trên bên phải đầu thẻ |
| `actions` | `ReactNode` | — | Hàng nút hành động ở chân thẻ |
| `disablePadding` | `boolean` | `false` | Bỏ khoảng đệm nội dung |

Card kế thừa `Card` của MUI, vì vậy các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền thẳng qua. `CardSection` và `StatCard` cũng
được export. Các thẻ thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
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
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL hình ảnh; dự phòng bằng chữ cái đầu |
| `name` | `string` | — | Dùng cho chữ cái đầu + văn bản thay thế |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm chỉ báo trạng thái |
| `badge` | `ReactNode` | — | Huy hiệu ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế dự phòng là **tất định** — cùng một tên luôn tạo ra
cùng một màu sắc + chữ cái đầu, nhờ đó người dùng vẫn dễ dàng nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc thành phần Badge của MUI (dùng `badgeContent` / `variant="dot"`).
Đối với lớp phủ đếm số lượng, helper `<CountBadge>` (với `count` /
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
`variant="dot"` hiển thị một chấm màu mà không có con số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Bảng cấp thấp. Đối với hầu hết bảng trong ứng dụng, hãy ưu tiên sử dụng
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và các hành động trên hàng.

`<Table>` được điều khiển theo cấu hình — truyền `columns` + `data` (nó không phải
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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột định danh cho từng bản ghi. Các ô của cột này sẽ trở thành tiêu đề hàng gốc, giúp trình đọc màn hình có thể xác định được bản ghi khi đang đọc một giá trị đo ở cột khác.
Thành phần này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — render một `<tbody>` có nhãn
cho mỗi nhóm trên trang hiện tại với các hàng `data-group-header` không thể chọn,
được bỏ qua khi điều hướng bằng phím mũi tên trong `TableViewport` và không tính vào
số lượng phân trang nhưng vẫn giữ nguyên chỉ mục trang gốc trong các callback của hàng),
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn vùng cuộn, hỗ trợ focus bằng bàn phím cùng `scrollLabel` có thể bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự điều chỉnh theo chiều rộng vùng chứa;
`maxHeight` giới hạn số hàng hiển thị. Các ô tiêu đề cố định sử dụng bề mặt theme đục.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó đang được focus;
sự kiện bàn phím từ các điều khiển lồng bên trong vẫn giữ nguyên hành vi ban đầu.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để các cột dễ đọc.
`AdminDataTable` chấp nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột. Đối với bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp cùng một viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Thành phần này chỉ cung cấp vùng cuộn, không cung cấp dữ liệu hàng,
sắp xếp hay một bộ phân trang thứ hai.

Đối với các phép so sánh số trên cùng một dải giá trị mà người dùng trình đọc màn hình và người đọc thông thường
đều cần giá trị chính xác bên cạnh các điểm đánh dấu trực quan, `@omnitron-dev/prism/components/table`
(cũng được re-export từ `@omnitron-dev/prism/components` và gói gốc) export
`ComparisonScale` (kèm `ComparisonScaleProps` và `ComparisonScaleRow`):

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

`ComparisonScale` render một thẻ `<table>` gốc với các tiêu đề hàng, một dải
biểu đồ chấm SVG trang trí (`aria-hidden="true"`), và các giá trị `<bdi>`. Mỗi hàng sử dụng
một trong bốn hình dạng đánh dấu riêng biệt (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` được render ở đầu dải giá trị, `null` render `missingLabel` (mặc định
`'—'`) không có điểm đánh dấu, và các giới hạn không hợp lệ, ID trùng lặp, hình dạng không được hỗ trợ hoặc
giá trị ngoài phạm vi sẽ ném ra `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (cũng
được re-export từ `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` và `@omnitron-dev/prism`) cung cấp một
bảng quản trị phân trang phía máy chủ, có thể sắp xếp và chọn hàng, được xây dựng trên
`TableViewport` với sự tách biệt rõ ràng các trạng thái đọc để các hàng cũ và tổng số sớm chưa xác nhận
không bao giờ bị rò rỉ khi truy vấn hoặc quyền hạn thay đổi.

| Trạng thái | Props | Hành vi render |
| --- | --- | --- |
| Lần đọc đầu tiên hoặc thay đổi phạm vi | `loading={true}` (được ưu tiên hơn `refreshing`) | Đặt `aria-busy="true"` trên bảng, render một nhãn `role="status"` (`loadingLabel`, mặc định `'Loading data…'`) bên ngoài bảng đang bận, hiển thị các hàng khung xương `aria-hidden`, đồng thời ẩn các hàng trước đó, `loadError`, `renderExpanded`, `bulkActions` và `TablePagination` (ngăn hiển thị tổng `0–0 of 0` quá sớm). |
| Đang làm mới cùng trang đã được cấp quyền | `refreshing={true}` với `data` đã xác nhận (`loading={false}`) | Đặt `aria-busy="true"`, thông báo `refreshingLabel` (mặc định `'Refreshing data…'`) bên ngoài bảng, giữ các hàng và khoảng phân trang hiện tại ở chế độ chỉ đọc, vô hiệu hóa sắp xếp, chọn hàng, điều hướng bàn phím của `TableViewport` và phân trang, ẩn `bulkActions` và `loadError` cục bộ, đặt `inert` trên `<tbody>`, đồng thời chặn con trỏ, click, change, submit và kích hoạt bằng bàn phím từ các **React portal** bên trong ô hoặc hàng mở rộng (chỉ giữ `Tab` và `Escape` hoạt động để di chuyển focus và đóng). |
| Làm mới khi không có hàng khả dụng | `refreshing={true}` với `data={[]}` | Chỉ render trạng thái `refreshingLabel` và các khung xương `aria-hidden`; ẩn `emptyMessage`, `loadError`, phân trang và `Previous page`. |
| Truy vấn được xác nhận là rỗng | `data={[]}`, `total={0}`, `!loading && !refreshing`, không có `loadError` | Render `<EmptyIcon />` và `emptyMessage` (`role="status"`), không có khoảng phân trang và các tiêu đề sắp xếp thuần không tương tác. |
| Trang sau bị rỗng | `data={[]}`, `total > 0`, `!loading && !refreshing`, không có `loadError` | Thông báo `paginationLabels.emptyPage` (mặc định `'No rows on this page'`) và render nút `Previous page` có thể focus (`paginationLabels.previousPage`) khi `page > 0` mà không hiển thị khoảng trang gây hiểu nhầm. |
| Đọc dữ liệu thất bại | `loadError` khác rỗng, `!loading && !refreshing` | Với `data={[]}`: hiển thị `loadErrorLabels.empty` (`'Could not load this data'`) + chi tiết lỗi, ẩn `emptyMessage` và phân trang, đồng thời giữ `Previous page` hoạt động khi `page > 0`. Với `data.length > 0`: render biểu ngữ cảnh báo (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) phía trên các hàng hiện có. |

`AdminDataTable` không lưu cache nội bộ của các trang trước đó. Chỉ bật
`refreshing` **khi** người dùng đã xác thực, quyền hạn, không gian làm việc,
bộ lọc, sắp xếp và trang hiện tại không thay đổi. Bất cứ khi nào một trong các yếu tố đó thay đổi, hãy xóa
`data`, `total`, `selectedKeys`, các menu hàng đang mở và `loadError` trước đó, đặt
`loading={true}`, và loại bỏ các phản hồi đến muộn từ những yêu cầu đã bị thay thế.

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

Wrapper cho ApexCharts với các giá trị mặc định nhận biết theme.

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

`useChart` hợp nhất các phần ghi đè của bạn vào các giá trị mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Luôn thông qua hook này
thay vì truyền tùy chọn ApexCharts thô — giúp giữ giao diện
nhất quán.

Entry point độc lập `components/chart` giúp tách biểu đồ khỏi barrel thành phần chính của
ứng dụng. Thư viện vẽ biểu đồ được tải lười. Chiều cao dạng số sẽ giữ sẵn
không gian của biểu đồ trong lúc đang tải; wrapper có thể thu nhỏ bên trong các không gian làm việc flex/grid.
Tooltip và chú giải kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` sẽ tắt hiệu ứng chuyển động ngay cả khi bên gọi bật chúng.

Đối với chuỗi thời gian vận hành, hãy sử dụng đường thẳng, đơn vị rõ ràng và nhãn thời gian
cục bộ/UTC. `ChartSeries` chấp nhận `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` và
`Array<{ x: string | number; y: [number, number] | null }>` (cho các khoảng `rangeBar` và
`rangeArea`, trong khi `number[]` ở cấp cao nhất vẫn giữ dạng số cho biểu đồ pie/donut).
Sử dụng `null` (`y: null`) cho các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng
thay thế khi giá trị chính xác là quan trọng. Các điều khiển lựa chọn nên là các nút thông thường
thao tác được bằng bàn phím nằm bên ngoài hình ảnh. `ChartLegends` tự động xuống dòng cho các nhãn dài.

Các giá trị `type` được hỗ trợ: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Không có kiểu `column` — hãy dùng `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="vi" />

Các slide được truyền dưới dạng **children** (không phải prop mảng `slides`):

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
`getLightboxProps()` vào `<Lightbox>` (thành phần này nhận một mảng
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

Điều hướng bàn phím (các phím mũi tên, Esc), điều khiển thu phóng, ảnh thu nhỏ,
bộ đếm, các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo di chuyển bản đồ, hoặc xóa lựa chọn. Ví dụ này chạy cùng map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung: khung chứa theo tỷ lệ khung hình thông qua `ratio` (không gây dịch chuyển bố cục),
dự phòng khi lỗi (`fallbackSrc` URL hoặc một `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, được render ngay cả khi
đang hiển thị `fallback` hoặc khi `src`/`srcSet` rỗng),
tải lười mặc định (tắt bằng `disableLazy`), và một
`placeholder` tùy chọn khi đang tải. (`ratio` là tên prop — không phải
`aspectRatio`.) Các cập nhật nguồn (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) sẽ tăng một thế hệ render nội bộ nhằm remount
thẻ `<img>` bên dưới một cách đồng bộ và bỏ qua các callback `onLoad`/`onError` cũ
từ những yêu cầu đã bị thay thế, tránh hiện tượng chớp nháy pixel cũ khi chuyển đổi nhanh `A → B → A`.

Đối với các bề mặt tải lên/thay đổi ảnh đại diện hoặc banner có tương tác, hãy import `<ImageAction>`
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

`ImageAction` bọc `<Image>` trong một `ButtonBase` hỗ trợ trợ năng với một
`CameraIcon` căn giữa (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); hãy giữ mọi hành động xóa dưới dạng
một nút anh em thay vì lồng các phần tử tương tác vào bên trong nó.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi breadcrumb |
| `heading` | `string` | — | Tiêu đề trang phía trên các breadcrumb |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí cho hành động ở bên phải |
| `linkComponent` | `ElementType` | — | `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các
liên kết breadcrumb hoạt động ở phía client. Gán đích đến thực cho các mục cấp cha và để trang hiện tại không có `href`. Trang hiện tại được công bố bằng `aria-current="page"`. Các liên kết quay lại, breadcrumb và phần tràn thu gọn đảm bảo kích thước vùng tương tác tối thiểu `24 × 24` px. Trang web này bao gồm bản hiệu chỉnh của Prism giúp cả hai cấp luôn dễ đọc trong theme đang kích hoạt trước khi hydration.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ phần tử kích hoạt nào:

`<Menu>` được điều khiển theo cấu hình — truyền `items` (một `MenuItemDef[]`), và
quản lý trạng thái mở/neo bằng hook `useMenu`. Không có các
component con `<MenuItem>` / `<MenuDivider>`:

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
Biến thể `<ContextMenu>` cũng được export cho menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột cho các trang có cấu trúc điều hướng sâu. Component này
được điều khiển theo cấu hình — truyền vào một mảng `data` (không có component con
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

Các thẻ gọn nhẹ dành cho trung tâm điều hướng. `<NavCard>` điều hướng thông qua
`to` + `linkComponent` (không phải `href`); `icon` là một `ReactNode`.
`<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không phải số lượng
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

Trình tạo thanh điều hướng bên. `<DashboardLayout>` sử dụng component này
ở bên trong; bạn cũng có thể dùng độc lập:

Được điều khiển bởi prop `data` — một mảng các phần, mỗi phần có
tùy chọn `subheader` và một mảng `items` (trạng thái active được
suy ra tự động từ router):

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

Thanh tải ở đầu trang — hiển thị trong quá trình chuyển đổi route. Truyền
vào `pathname` hiện tại (và tùy chọn `search`) từ
router; thanh sẽ hoàn tất khi các giá trị này thay đổi:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (mặc định 100ms) giúp tránh nhấp nháy trên các chuyển đổi nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển theo cấu hình — truyền vào một mảng `steps` (không có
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

Mặc định theo chiều ngang; truyền `orientation="vertical"` cho stepper
dọc bên cạnh. `StepperActions` + `useStepper` xử lý việc nối các nút tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng biệt. Bạn có thể truyền vào mảng `tabs`
gồm các `{ value, label, content }`, hoặc kết hợp các phần tử con `<TabPanel>` —
`<Tabs>` sẽ dựng dải tab từ `value` / `label` của từng panel
và render panel đang được chọn. `onChange`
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

Hook `useTabs` quản lý trạng thái giá trị đang kích hoạt giúp bạn khi
cần dùng bên ngoài component.

Tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có
panel nào hoạt động. Các tab có kiểm soát (controlled) mà `value` bị thiếu hoặc bị vô hiệu hóa cũng giữ tất cả
panel nội tuyến ở trạng thái không hoạt động. Đối với bản xem trước chỉ đọc hoặc khung nhìn đang chờ hydration,
hãy giữ lựa chọn trong state `value` và `onChange` có kiểm soát trong khi render
nội dung ban đầu bên ngoài dải tab đang bị vô hiệu hóa (hoặc thông qua `panelId` bên ngoài);
khi bật lại các tab, lựa chọn đó sẽ được kích hoạt. Truyền `panelId` trên `TabItem` để liên kết một tab với panel bên ngoài khi
lược bỏ `content`, và thiết lập `compactBelow` (`Breakpoint | number`) để đo
vùng flex của dải tab (không bao gồm `action`) qua `ResizeObserver` và chuyển
sang `NativeSelect` khi nhỏ hơn ngưỡng — chuyển focus mượt mà khi đổi
chế độ, giữ nguyên lựa chọn mà không kích hoạt `onChange`, và chuyển vai trò của panel
sang `role="region"` (các tab có thể đóng vẫn giữ nguyên dạng tab ở mọi chiều rộng).

Đối với các tab có thể đóng riêng lẻ, đặt `closable: true` trên từng mục và cung cấp
`onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** yêu cầu
đóng khi tab đang có focus. Nhấp vào nút đóng không chọn tab đang không hoạt động.
`closeDisabled` tạm ngừng khả năng đóng trong khi vẫn cho phép chọn tab;
`closeLabel` cung cấp tên trợ năng đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên
các phần tử con `TabPanel`. Việc đóng là một yêu cầu: bên gọi giữ quyền xác nhận và
xóa bỏ, cũng như lựa chọn trong chế độ có kiểm soát. Focus sẽ di chuyển sang tab khả dụng
tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả tab
đã bị xóa, bên gọi nên chuyển focus đến điều khiển tạo mới hoặc hành động
tiếp theo hợp lý khác. Các tab mặc định vẫn không thể đóng.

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
bằng `<ScrollSpySection id="…">`, và đọc phần đang nằm trong khung nhìn
từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn.
Không có widget điều hướng tích hợp tất cả trong một `<ScrollSpy items={…}>`:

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

Theo dõi phần nào đang nằm trong khung nhìn thông qua `activeId`. Được sử dụng bởi các trang
tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang bất cứ khi nào route thay đổi —
truyền vào `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Component này đặt lại vị trí cuộn khi điều hướng — đây không phải là nút nổi
"cuộn lên đầu trang". Với nhu cầu đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Tạo kiểu đồng nhất trên các trình duyệt cho thao tác cuộn gốc. Trên thiết bị trỏ chính xác, thanh kéo
trong suốt khi nhàn rỗi và xuất hiện khi di chuột vào vùng chứa hoặc khi có focus bàn phím bên trong.
Việc hiển thị không làm thay đổi kích thước vùng cuộn. Thao tác cảm ứng và chế độ forced-colors
vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để giữ thanh kéo luôn hiển thị.
`hideScrollbar` vẫn ẩn tường minh thanh cuộn trong khi vẫn giữ khả năng cuộn.
CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng overflow lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **namespace** gồm các input tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không dùng một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc
dữ liệu từ `FormProvider` bao quanh của react-hook-form theo `name`:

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

Mỗi trường văn bản kế thừa toàn bộ props của `TextField` từ MUI và bổ sung thêm:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ----- |
| `name` | `string` | Ánh xạ tới trường trong react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc kiểm tra hợp lệ của react-hook-form cho từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ MUI `TextField` |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), thông báo lỗi từ Zod
schema sẽ tự động truyền vào các trường (có hỗ trợ i18n); `rules`
cho phép ghi đè riêng theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ HTML `<label>` của biểu mẫu). Dùng
`color` + `variant` cho các pill trạng thái; `StatusLabel` và
`BooleanLabel` là các preset dựng sẵn:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entry point tách riêng là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các label dạng `soft` có màu
sẽ đo độ tương phản dựa trên lớp nền bán trong suốt được kết hợp lên bề mặt
paper của theme, thay vì chỉ đo trên màu paper đơn thuần. Chúng tự chọn tông màu
đạt độ tương phản tối thiểu 4.5:1 cho chữ nhỏ, sử dụng thang sắc độ mở rộng của
Prism khi cần. Cơ chế này cũng xử lý các preset có vai trò sắc độ đảo ngược trong
chế độ tối. Các label `inverted` sử dụng nền trắng của chính chúng để so sánh độ tương phản.

Màu sắc vẫn gắn với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu MUI
thuần không có tông màu phù hợp, hoặc màu thương hiệu chỉ có thể phân giải ở phía
trình duyệt, sẽ quay về dùng màu chữ ngữ nghĩa. `sx` có thể ghi đè phần hiển thị;
khi thay đổi màu nền hoặc màu chữ, hãy kiểm tra lại độ tương phản kết quả. Luôn kèm
theo nhãn văn bản biểu thị trạng thái bên cạnh màu sắc và dùng kích thước chữ dễ
đọc trong các trực quan hóa có co giãn tỷ lệ.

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

Khi `debounce > 0`, `onChange` sẽ được gọi sau đúng chừng đó mili-giây kể từ lúc
người dùng ngừng gõ (nhận tham số là chuỗi thô) — giúp bạn không phải
tự gắn `useDebounce` ở từng nơi sử dụng. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập độc lập với `placeholder`;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — chỉ cần spread giá trị trả về của hook vào component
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

`variant` nhận giá trị `'input'` (mặc định) hoặc `'calendar'`; truyền
`translations` để bản địa hóa hộp thoại (bao gồm `loading`, `loadError` và
`retry` cho gói `@mui/x-date-pickers` được tải theo yêu cầu khi hộp thoại mở
lần đầu — phím Escape và nút Cancel vẫn hoạt động trong lúc tải, nút Apply sẽ chờ
cho đến khi các trường tải xong và kiểm tra hợp lệ, và khi tải lỗi sẽ hiển thị banner
`role="alert"` kèm nút Retry). Component `<DateRangeInput>` (dạng biểu mẫu
nội tuyến hai trường, mở hộp thoại khi nhấn Enter hoặc Space và đồng bộ các cập nhật
`startDate`/`endDate` từ bên ngoài ngay cả khi đang tải) cũng được export kèm theo.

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

`onChange` nhận giá trị `number | null` (tính bằng giây). Truyền `labels`
để bản địa hóa tên các đơn vị thời gian.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown chọn quốc gia theo chuẩn ISO 3166 kèm quốc kỳ và ô tìm kiếm. Component này
**không kèm sẵn tài nguyên (asset-free)** — phía sử dụng sẽ cung cấp danh sách `options`
(và tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia nào:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Giá trị đầu vào và giá trị thay đổi là mã ISO 3166-1 alpha-2 viết thường.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo văn bản đa định dạng và trình hiển thị chỉ đọc dựa trên TipTap.
Prop `toolbar` nhận một **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) hoặc một cấu hình tường minh
`{ items: [...] }` — không truyền một mảng trần:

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

Các thay đổi được gửi đồng bộ ngay trong transaction của trình soạn thảo; hãy thực hiện debounce cho các thao tác lưu trữ hoặc xem trước tốn kém ở phía ứng dụng chủ, chứ không áp dụng lên bản nháp gốc.
Các mục thanh công cụ bị vô hiệu hóa sẽ truyền trực tiếp `disabled` xuống `ButtonBase` để
các lệnh không khả dụng được bỏ qua khi điều hướng bằng phím Tab và không thể kích hoạt;
`useToolbarState` đánh giá `canUndo` và `canRedo` độc lập với nhau để ngăn xếp
hoàn tác rỗng không bao giờ làm vô hiệu hóa thao tác làm lại.

Để giảm kích thước bundle khi một route không cần tô sáng cú pháp hoặc chỉnh sửa:

- Import `Editor` từ `@omnitron-dev/prism/components/editor/plain` để dùng
  cùng các preset thanh công cụ và khối mã thuần có thể chỉnh sửa (vẫn giữ nguyên
  thuộc tính ngôn ngữ của khối mã) mà không phải đóng gói các bộ ngữ pháp lowlight hay bộ chọn ngôn ngữ.
- Import `TipTapRenderer` và `registerTipTapNode` từ
  `@omnitron-dev/prism/components/tiptap-renderer` để hiển thị chỉ đọc
  mà không kéo theo các phụ thuộc của trình soạn thảo.

Định dạng lưu trữ là tài liệu JSON của TipTap — dễ dàng chuyển đổi giữa
chế độ chỉnh sửa và xem, lập chỉ mục được cho tìm kiếm toàn văn, và an toàn hơn HTML thô.
(Tên export của trình hiển thị là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng entry point riêng để hiển thị tài liệu TipTap đã lưu, Markdown hoặc HTML. Import stylesheet một lần tại entry của ứng dụng nếu nội dung có chứa mã được tô sáng cú pháp. Trình hiển thị sẽ tự động chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các props: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền một
`Link` nhận biết router để giữ các liên kết nội bộ điều hướng ở phía client).

Khi hiển thị Markdown và HTML đã được làm sạch mà không cần các bộ ngữ pháp tô sáng cú pháp,
hãy import `MarkdownView` (cùng `MarkdownProps`) từ
`@omnitron-dev/prism/components/markdown-view` — thành phần này chạy theo chuỗi `rehypeRaw` →
`rehypeSanitize` → các `rehypePlugins` tùy chỉnh, đồng thời hỗ trợ `embeddedMedia="text"`
và tùy chọn `math` (tải lười KaTeX cùng với
`@omnitron-dev/prism/components/research/styles.css` cho `$...$`, `$$...$$`,
`\(...\)`, `\[...\]` và các khối rào `math`/`latex`/`tex`, trong khi vẫn bảo vệ
các giá trị tiền tệ như `\$5` và sao chép mã TeX sạch vào clipboard)
mà không cần kéo theo `rehype-highlight` (`Markdown` trong `content-renderer` bọc quanh
`MarkdownView` kèm tính năng tô sáng cú pháp và dùng chung prop `math` này).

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

Mỗi action có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Hỗ trợ tìm kiếm mờ theo tiêu đề + từ khóa; điều hướng
bằng phím mũi tên + Enter; nhấn Esc để đóng. Truyền `open` / `onOpenChange` để dùng
ở chế độ có kiểm soát.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Trạng thái được quản lý tập trung: khai báo `filters` (kiểu
`FilterConfig[]`), lưu giữ một đối tượng `values` duy nhất và cập nhật thông qua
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

Mỗi bộ lọc có dạng `{ key, type, label, options?, … }`. Module này
cũng export `AdminDataTable`, `StatusChip` và `AmountCell` cho
các giao diện bảng quản trị (hoặc import riêng `AdminDataTable` từ
`@omnitron-dev/prism/components/admin-filters/admin-data-table` và riêng `StatusChip`
từ `@omnitron-dev/prism/components/admin-filters/status-chip` để không kéo theo
toàn bộ thanh công cụ lọc và tập icon barrel vào chunk của route). Truyền
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) trên
`AdminDataTable` để bản địa hóa các hộp kiểm chọn hàng và thông báo trạng thái đã chọn.
(Không có export `<AdminFilters>` và cũng không có
tính năng lưu thành chế độ xem tích hợp sẵn.) Các điều khiển tự động xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc `search`
tự động mở rộng để tận dụng khoảng trống dư; các điều khiển chọn và khoảng giá trị sẽ co lại trước khi
bị tràn. Chỉ sử dụng một trường tìm kiếm có debounce trên mỗi thanh công cụ.

Khoảng ngày lưu giá trị dưới dạng `<key>From` và `<key>To`; khoảng số lưu dưới dạng `<key>Min` và
`<key>Max`. Khi cập nhật khoảng ngày, cả hai đầu mút đều được phát ra trong một lần gọi `onChange`, đồng thời giữ nguyên
các giá trị bộ lọc khác. Truyền `dateRangeTranslations` và
`dateRangePickerTranslations` trên `<FilterToolbar>` để bản địa hóa các ô nhập `date-range`
và popover lịch; thuộc tính `placeholder` trên từng mục `date-range`
sẽ ghi đè placeholder dùng chung của khoảng ngày. Một khoảng chỉ có một đầu giá trị, bao gồm cả
số 0, vẫn được tính là đang kích hoạt và có thể đặt lại. `onReset` cho phép ứng dụng chủ khôi phục
các giá trị mặc định riêng của mình.

## Bố cục & tiện ích {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="vi" />

Bảng điều khiển cạnh bên — trái, phải, trên, dưới:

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

Sử dụng `width` cho các vị trí neo trái/phải và `height` cho trên/dưới (không có prop `size` định sẵn). Các biến thể thông qua prop `variant`:
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào lớp nền (backdrop)
- `persistent` — đẩy nội dung sang một bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Wrapper nội dung xếp chồng theo chiều dọc (`gap` đồng nhất giữa các phần, tùy chọn `fill`). Thành phần này **không** render phần đầu trang chứa tiêu đề/breadcrumb — hãy kết hợp `<Breadcrumbs>` + tiêu đề phía trên nó, hoặc sử dụng một layout. Đối với breadcrumb, hãy dùng thành phần `<Breadcrumbs>` độc lập (ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Sử dụng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề trong trang hiện tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở ở tab khác. Truyền ID trang hiện tại vào `activeId`. Đối với một chương chỉ dùng để nhóm các chủ đề, hãy cung cấp `children` của nó và bỏ qua `href`.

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

Với layout Lumen tĩnh, `DocSidebar` tự động đăng ký bộ khởi tạo cho trang hiện tại. Một mục lục tùy chỉnh cũng có thể sử dụng hành vi tương tự. Đặt gốc của nó **bên trong** một phần tử `nav` hoặc `aside` có thể cuộn. Sử dụng tiêu đề và ID mục đầu tiên ổn định trên cả server và client.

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

Lumen thu thập một bộ khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm bàn phím (keyboard focus), các fragment target bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook phía server trả về một đối tượng rỗng khi không có trình kết xuất thu thập (collecting renderer) hoặc khi bị vô hiệu hóa. Khi tắt script, liên kết hiện tại vẫn được đánh dấu và sử dụng được.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không có thành phần con `<Accordion.Item>`). Mặc định chỉ mở một bảng tại một thời điểm; truyền `multiple` để cho phép mở nhiều bảng cùng lúc:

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
Một wrapper tiện ích `<SimpleAccordion>` cũng được export; nó gán `id` dựa trên `useId()` có tính xác định và `aria-controls` trên `AccordionSummary` trong khi vẫn giữ nguyên bất kỳ deep-link `id` bên ngoài nào qua SSR và hydration.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` export `AnimateBorder` — một `Box` có đường viền gradient chuyển động — và `MotionLazy`, một provider tải lười (lazy-load) các tính năng framer-motion (không có wrapper hiệu ứng xuất hiện tổng quát kiểu `<Animate type="fade-up">`):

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

Nhúng nội tuyến một SVG và áp dụng màu thông qua CSS mask (mặc định sử dụng `currentColor` — truyền bất kỳ màu CSS nào, ví dụ một theme token qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Giúp bạn đổi màu biểu tượng mà không cần export nhiều bản sao cho từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu định sẵn). Bọc ứng dụng trong `<SettingsProvider>`, mount `<SettingsDrawer>` một lần và mở nó thông qua hook `useSettingsDrawer` — không có thành phần `<Settings>` đơn lẻ nào với các prop `open`/`onClose`:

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

Trạng thái được quản lý bởi Prism settings store (`useSettingsStore` từ `@omnitron-dev/prism/state`) — được lưu bền vững vào localStorage. Truyền `labels` vào `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`) để bản địa hóa tiêu đề ngăn kéo (được gắn vào `aria-labelledby` của paper), các nút điều khiển bảng và tên chế độ giao diện.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Render một dòng thời gian các thay đổi (không có thành phần `<Changelog>` đơn lẻ — hãy kết hợp `<ChangelogTimeline>` gồm các thành phần con `<ChangelogEntry>`):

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

Mọi thành phần tương tác đều có:

- **Quản lý tiêu điểm (Focus management)** — `useFocusTrap` trong modal/drawer, `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab, stepper, command palette, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — trình trợ giúp style `srOnly`, `SkipLink` và `announceToScreenReader` (`@omnitron-dev/prism/core`) cho các nút chỉ có biểu tượng và chỉ báo trạng thái.
- **Giảm chuyển động (Reduced motion)** — các hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Các nút bấm / ô nhập liệu / ô chọn kế thừa nền tảng khả năng tiếp cận của MUI v9, vốn tuân thủ WCAG 2.1 AA ngay từ mặc định.

## Refs (React 19) {#refs-react-19}

Mỗi thành phần của Prism đều để lộ phần tử DOM bên dưới thông qua prop `ref` tiêu chuẩn. React 19 định tuyến `ref` trực tiếp qua props — **không có wrapper `forwardRef`** phải bọc qua, và phía gọi sử dụng cũng không cần `React.forwardRef`.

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

Các thành phần để lộ một imperative handle sẽ gắn kiểu của handle đó thông qua trường `ref?: Ref<HandleType>` trên interface props của chúng — trải nghiệm gọi giống hệt nhau, không cần thủ tục `useImperativeHandle` rườm rà ở phía sử dụng.

## Slot props của MUI v9 {#mui-v9-slot-props}

Đối với các thành phần có hỗ trợ slot (`<TextField>`, `<Select>`, `<Autocomplete>`, …), Prism re-export API `slotProps` của MUI v9. Các dạng cũ như `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời (deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`, v.v. khi bạn chỉnh sửa từng nơi sử dụng.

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

Việc chuyển đổi tương tự cũng áp dụng cho Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) và Autocomplete (`componentsProps` → `slotProps`).

## Import thành phần {#per-component-subpaths}

Sử dụng component barrel cho các điều khiển bên dưới. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm truy cập chuyên biệt cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần được export khác {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` và chưa có mục riêng ở đây. Chúng được liệt kê cùng với chữ ký thực tế thay vì các ví dụ tự đặt — phần bị thiếu trước đây chỉ là việc chúng có tồn tại.

### Danh sách và bố cục {#lists-and-layout}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Danh sách ảo hóa (windowed list) xây dựng trên `@tanstack/react-virtual`. Đo kích thước các hàng khi chúng mount, nhờ đó **hỗ trợ chiều cao biến thiên** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. Giữ `getKey` ổn định và truyền một mảng `items` mới khi sắp xếp lại để các phép đo hàng đã lưu đệm vẫn được giữ nguyên qua các lần cuộn và các lần render lại không liên quan của thành phần cha. Đặt `maxHeight` khi thành phần cha không bị giới hạn chiều cao, ví dụ bên trong Dialog (áp dụng `contain: 'content'` thay vì `'strict'` để các viewport tự động điều chỉnh chiều cao vẫn hiển thị). `onEndReached` đo khoảng cách cuộn thực tế so với `loadMoreThreshold` và kích hoạt một lần cho mỗi lần chạm ngưỡng (và kích hoạt lại khi phần đuôi được nối thêm vẫn nằm trong phạm vi ngưỡng) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi thành phần con trực tiếp vào một ô lưới (grid cell) |
| `ContentRoot` | styled `div` | Container kiểu chữ (typographic container) mà trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) với tùy chọn thanh thu gọn (compact rail) |

### Nội dung {#content}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (trong `content-renderer`) bổ sung tô sáng cú pháp (syntax highlighting); `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) render Markdown + HTML đã làm sạch mà không nạp bộ ngữ pháp tô sáng; cả hai đều chấp nhận `math` để tải lười KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ bộ biểu tượng mà không cần tải toàn bộ tập dữ liệu của trình chọn (đường dẫn con độc lập `@omnitron-dev/prism/components/emoji`; trạng thái lỗi Twemoji SVG được cô lập riêng theo từng ký tự `native`) |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, được sử dụng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển sang một biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm trong luồng nội dung thay vì ở cạnh trang. Đối với lỗi biểu mẫu, xem quy ước trong [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dành cho bề mặt không có `<PrismProvider>` ở phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được thiết kế dành riêng cho nó |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện xếp chồng có hiển thị số lượng tràn |

### Biểu đồ {#charts}

| Thành phần | Chữ ký | Mô tả |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Các hàng chú giải (legend), có thể sử dụng tách rời khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Khung chờ (skeleton) có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini` là API điều hướng chính và đã được tài liệu hóa ở trên. Các phần cấu thành nên chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được export để một dự án có thể xây dựng dạng điều hướng mà bốn preset trên chưa bao phủ. Chỉ sử dụng đến chúng trong trường hợp đó; các preset đã tích hợp sẵn hành vi khả năng tiếp cận.

### Ở các trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang tài liệu riêng: [Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý giữ nguyên mã nguồn từ Markdown → tài liệu có kiểu → React (và export thành phần độc lập `ResearchDiagram` hỗ trợ `embeddedMedia?: 'inline' | 'text'` để chấp nhận các lưu đồ chỉ chứa văn bản nghiêm ngặt trước khi tải Mermaid, đồng thời giữ nguyên các engine không phải Mermaid dưới dạng khối mã nguồn). Import `@omnitron-dev/prism/components/research/styles.css` một lần. Thành phần này hỗ trợ GFM, neo tiêu đề Unicode ổn định, hộp chú thích (admonition), tab, KaTeX và sơ đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và thông tin chẩn đoán; thuộc tính của nút giữ nguyên vị trí trong mã nguồn.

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

Dùng `$...$` / `$$...$$` cho công thức toán học, khối mã rào `mermaid` cho sơ đồ và khối mã rào `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` với `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Widget tùy chỉnh là các React component thông thường thuộc quyền sở hữu của host với cơ chế kiểm tra tính hợp lệ của prop theo phiên bản một cách tường minh. Mã nguồn tài liệu không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Registry thuộc về từng tài liệu riêng lẻ, không phải trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ theo mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ vẫn ở trạng thái trơ (inert) kèm thông tin chẩn đoán mã nguồn. Các engine sơ đồ không được hỗ trợ sẽ giữ nguyên mã nguồn; Pintora không được diễn giải thành Mermaid. TeX chạy với chế độ trust bị tắt cùng các giới hạn về mở rộng macro và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG sau khi kết xuất được làm sạch và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các style bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi giao diện được tuần tự hóa. Sơ đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung sử dụng neo tiêu đề `{#id}` tường minh, liên kết phân mảnh có namespace và hộp chú thích kiểu Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, hộp chú thích lồng nhau với thêm dấu hai chấm, thẻ mở không khớp giữ nguyên nghĩa văn bản, khối rào nguyên vẹn bên trong code/math/HTML thô và hộp chú thích nằm ngay sau một chú thích HTML hoàn chỉnh hoặc thẻ `<div>` có cặp đơn giản). Để kết xuất thông điệp không đáng tin cậy hoặc riêng tư, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` và `MarkdownView` từ `@omnitron-dev/prism/components/markdown-view` hỗ trợ `embeddedMedia="text"` nhằm hiển thị mô tả hình ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp vào. Các giới hạn về mã nguồn/AST/khối/cạnh giới hạn đầu vào được chấp nhận, **không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính (main thread) của trình duyệt. Các widget do host sở hữu phải tự tuân thủ các chính sách về khả năng tiếp cận (accessibility), tài nguyên, mạng và quyền hạn của host. Trình kết xuất này chỉ đảm nhiệm phần trình bày, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù miền. Host nắm giữ danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả mạo như đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror và cùng quy chuẩn Markdown, toán học, sơ đồ và widget với `ResearchDocument`.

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

`initialSource` cố ý chỉ dùng làm giá trị khởi tạo, không phải chuỗi được kiểm soát (controlled) theo từng phím bấm. Hãy thay React `key` khi tải một ấn bản khác hoặc khi đối soát xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu trữ chuỗi Markdown trả về, không lưu JSON nội bộ của ProseMirror. Host nắm giữ các phiên bản, phân quyền, yêu cầu lưu, xử lý xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown khởi tạo. Mã nguồn gốc được giữ nguyên cho các khối không thay đổi. |
| `onChange` | Bản chụp giao dịch (transaction snapshot); lưu bản chụp mới nhất trong một ref để tránh kết xuất lại toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các nút điều khiển lẫn bề mặt soạn thảo. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn tính theo đơn vị mã UTF-16, bị chặn trên bởi giới hạn toàn cục của bộ phân tích research. |
| `labels`, `previewLabels` | Nhãn cho các điều khiển trình soạn thảo và phần xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` tường minh và có phạm vi riêng. |
| `insertions` | Các mẫu khối bổ sung `{ id, label, source, keywords? }` do host cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn hoạt động khi bị ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn khối. Tiêu đề, danh sách, danh sách công việc, mã nguồn, phương trình nội dòng và bảng GFM thuần có cấu trúc cho phép chỉnh sửa trực tiếp. Phương trình khối, sơ đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ giữ nguyên mã nguồn dưới dạng khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề điều khiển theo ngữ cảnh cung cấp thao tác chèn và menu khối tại khối đang trỏ chuột hoặc đang chọn. Kéo tay cầm để sắp xếp lại thứ tự; dùng menu trên thiết bị cảm ứng. Phím Ctrl/Command + Alt + Up/Down di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách đều dùng chung các giao dịch ProseMirror dựa trên danh tính, từ chối danh tính cũ và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ một lề điều khiển được gắn (mount) cho toàn tài liệu; nội dung khoa học không bị sao chép vào cây DOM soạn thảo thứ hai. Chỉnh sửa toàn tài liệu và chỉnh sửa mã nguồn khối là các thao tác tường minh. Chuyển sang `readOnly` sẽ đóng các hộp thoại chỉnh sửa đang mở và khóa các lệnh giao dịch. Các ô bảng gộp (table span) không được hỗ trợ và các thao tác vượt ngưỡng đều bị từ chối chứ không âm thầm làm phẳng hoặc cắt xén; nếu bộ lọc ProseMirror từ chối một giao dịch chỉnh sửa tài liệu, mã nguồn khối hoặc liên kết, trình soạn thảo sẽ phát ra `source_rejected` và giữ hộp thoại mở cùng nguyên vẹn nội dung người dùng đã nhập.

Các khối không bị chạm tới vẫn giữ nguyên ký tự kết thúc dòng và cú pháp ban đầu. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa kèm ký tự thoát (escaping) của Markdown. Điều này **không** đồng nghĩa với việc bảo toàn chính xác từng byte sau mọi chỉnh sửa: việc truyền qua clipboard HTML có thể chuẩn hóa lại Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ (opaque) và các định dạng được hỗ trợ vẫn được giữ lại. Liên kết dạng tham chiếu, bảng căn lề và các cấu trúc không xác định vẫn giữ là khối mã nguồn thay vì bị xấp xỉ gây mất dữ liệu. ID khối theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy lưu giữ danh tính ấn bản bất biến và bộ định vị mã nguồn trong mô hình của ứng dụng.

Bản xem trước khoa học được kích hoạt khi đến gần khung nhìn (viewport). React không kết xuất lại tài liệu cha sau mỗi giao dịch; kết quả tuần tự hóa của các khối không đổi được lưu đệm theo nút ProseMirror bất biến. Việc tuần tự hóa và kiểm tra cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các React node view cũng tiêu tốn tài nguyên nhất định. Hãy đo độ trễ nhập liệu trên trình duyệt tách biệt với quá trình phân tích hoặc tuần tự hóa; không có cam kết về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức có kiểu. Mô hình dữ liệu độc lập với tọa độ nút của React Flow. Một quan hệ là nút hạng nhất (first-class node) với các lần xuất hiện đầu vào và đầu ra có thứ tự và tên gọi; nó không bị làm phẳng thành các cạnh từng cặp rời rạc.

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

Component này không chứng thực quan hệ. Host tự xác định xem quan hệ đó biểu thị trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau vẫn được bảo toàn, và đồ thị có chu trình được phép tồn tại. Kiểm tra đầu vào sẽ từ chối các danh tính trùng lặp và các tham chiếu treo (dangling reference). ID thực thể và ID quan hệ có không gian tên độc lập.

| Prop | Mục đích |
| ---- | -------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số nút thực thể + quan hệ hiển thị tối đa; mặc định 300. |
| `labels` | Nhãn bản địa hóa cho điều khiển, hướng dẫn và thông tin chẩn đoán. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả khi bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau khi kéo; không phải thao tác thay đổi ngữ nghĩa đồ thị. |
| `renderDetails` | Trình kiểm tra (inspector) của host cho đối tượng đang chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các nút; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy biến giao diện và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Nút mở rộng mở ra không gian làm việc toàn màn hình hỗ trợ trợ năng (accessibility), với hộp thoại lấy tên trợ năng từ tiêu đề đồ thị hiển thị (`aria-labelledby`) đồng thời giữ nguyên lựa chọn và bố cục; phím Escape hoặc nút Thu gọn sẽ đóng hộp thoại và trả tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục dùng được bằng bàn phím và chế độ xem danh sách đóng vai trò thay thế cho điều hướng không gian. Một vùng lân cận bị giới hạn chỉ nạp một quan hệ khi có đầy đủ tất cả các đầu mút của nó. Giao diện báo cáo tường minh các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu bằng chỉ mục để người dùng chọn vùng lân cận; việc thiếu một cạnh trên khung nhìn đó không có nghĩa là không tồn tại mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngưỡng hiển thị này không phải là cơ chế kiểm soát truy cập, giới hạn lưu trữ hay sự thay thế cho phân trang phía máy chủ. Lưới mặc định là bố cục khởi đầu tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp bố trí đã đo đạc. Mọi lần xuất hiện theo thứ tự đều giữ nguyên toàn bộ văn bản và danh tính, kể cả các thành phần tham gia lặp lại. Prism đo hộp nhãn đã kết xuất, ngắt dòng các vai trò dài và đặt các hộp tách biệt khỏi nhãn và nút khác. Các nhãn bị dịch chuyển sẽ có đường dẫn chấm chấm nối tới trung điểm đường dẫn của chính nó. Cách bố trí là tất định đối với hình học đã đo; nó không khẳng định một bố cục tối ưu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí khi đường dẫn, văn bản, phông chữ hoặc kích thước nút thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi cùng một hình học thế giới. Điều khiển vừa khung (fit) tính cả các nhãn nằm ngoài ranh giới nút; các chỉnh sửa sau đó vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh đã được nạp vẫn duy trì gắn kết (mounted) để cơ chế cắt tỉa khung nhìn (viewport culling) không âm thầm loại bỏ vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được nạp. Chọn một đường nối để kiểm tra quan hệ và danh sách cổng có thứ tự đầy đủ của nó; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn bảo toàn tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm block dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống plugin và trạng thái trình soạn thảo khác; Slate/Plate, Milkdown, Editor.js và Quill mang lại các contract tích hợp khác nhau. Không có lựa chọn nào mặc nhiên nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do ứng dụng chủ sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một contract. [Hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap là cơ sở cho các subscription giao dịch và kết xuất React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. [Hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của nó là cơ sở cho các component nút ổn định, phép chiếu được memo hóa và khung nhìn giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là các lựa chọn khả thi ở cấp ứng dụng chủ cho chế độ tổng quan gộp sau khi đo lường quy mô thực tế. Component hiện tại không phải là một canvas hàng triệu nút không giới hạn hay một engine suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm mẫu Tiptap Notion trả phí. Kiểu tương tác theo block không phải là một định dạng lưu trữ hay mô hình chứng minh. Cộng tác thời gian thực, định danh block bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù theo miền và kiểm tra chứng minh đòi hỏi các giao thức tường minh từ ứng dụng chủ và không được hàm ý bởi các điều khiển block. Bộ kiểm thử nghiệm thu trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng truy cập và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 block riêng biệt ghi lại thời gian từ beforeinput đến animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải INP thực tế ngoài hiện trường hay tuyên bố là trình soạn thảo nhanh nhất.

### Các component được export bổ sung {#additional-exported-components}

| Component / helper | Điểm truy cập | Mục đích |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Bộ chọn emoji có thể tìm kiếm (tập dữ liệu ~80 kB gz; import qua subpath riêng để giới hạn theo route) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Trình kết xuất ký tự emoji đơn lẻ không kèm danh mục tìm kiếm của bộ chọn |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Trình kết xuất Markdown + HTML đã làm sạch không kèm bộ ngữ pháp tô sáng cú pháp (hỗ trợ `math` cho KaTeX tải lười) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Ảnh giữ tỷ lệ khung hình và nút hành động ảnh đại diện/banner hỗ trợ khả năng truy cập (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Các trường biểu mẫu tải tệp lên cô lập không kèm bộ chọn ngày/giờ hay bundle trình soạn thảo |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Style bottom-sheet dùng lại được trên di động dưới ngưỡng `sm` cho `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper style chip tùy chọn để ngắt dòng các nhãn dài không có khoảng trắng trong khi vẫn giữ nguyên kích thước biểu tượng/nút xóa |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Khối sơ đồ Mermaid độc lập với danh sách cho phép lưu đồ văn bản `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Bố cục nhãn bản đồ không chồng lấn sắp theo độ ưu tiên xung quanh các điều khiển MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Hiển thị TipTap có cấu trúc chỉ đọc không kèm các dependency của trình soạn thảo |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Bảng so sánh số cùng thang đo hỗ trợ khả năng truy cập với các hình dạng SVG phân biệt |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Thanh phân trang con trỏ mờ hỗ trợ khả năng truy cập (`first`, `previous`, `next`, `pending`, `labels`, `status`) có bảo toàn tiêu điểm |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Các helper định dạng số thập phân chính xác và lượng coin trung lập máy chủ (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory bộ giám sát cập nhật trung lập máy chủ không dùng React hoặc MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Thanh cuộn ngang bám điểm dừng bằng CSS với `itemWidth` đáp ứng và mũi tên cuộn nhận biết di chuột |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip trạng thái đếm ngược theo ngôn ngữ địa phương chuyển đổi qua `later` → `soon` → `urgent` → `overdue` kèm tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Vị trí đặt `tile`/`banner`/`compact` có thể thu gọn với trạng thái tải bảo toàn bố cục |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper quản lý trạng thái accordion có kiểm soát/không kiểm soát |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Bộ kích hoạt boundary mệnh lệnh và các helper phân tích stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler cho Markdown và các helper chuyển đổi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Các thành phần cơ bản và extension thanh công cụ TipTap có thể tùy chỉnh |

## Import component tùy chọn {#opt-in-component-imports}

Console import các component của nó thông qua các điểm truy cập gói chuyên dụng. Mỗi điểm truy cập đều có cả JavaScript và tệp khai báo kiểu trong bản build phát hành, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (cùng các subpath stylesheet `*/styles.css` chuyên dụng cho `content-renderer`, `knowledge-graph`, `map`, `research` và `research-editor`).

Sử dụng `@omnitron-dev/prism/core` (hoặc `@omnitron-dev/prism/core/ltr` cho các ứng dụng LTR cố định không dùng `stylis-plugin-rtl`) cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/ui` cho các thành phần cơ bản MUI v9 gọn nhẹ và `PrismDatePicker`, `@omnitron-dev/prism/layouts` cho việc kết hợp bố cục, `@omnitron-dev/prism/state` cho các store, `@omnitron-dev/prism/netron` cho RPC và auth guard, và các gói trung lập máy chủ `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` khi muốn tránh các dependency giao diện phía client. File barrel gốc vẫn tương thích, nhưng việc import tùy chọn giúp bên tiêu thụ kiểm soát chặt chẽ hơn đồ thị dependency của mình.

## Xem thêm {#see-also}

- [Khối giao diện](./blocks.md) — các khối ghép toàn trang được xây dựng từ các component
- [Bố cục](./layouts.md) — các component khung ứng dụng
- [Biểu mẫu](./forms.md) — `<Field>` + biểu mẫu dẫn xuất từ schema
- [Danh mục hook](./hooks-catalog.md) — tất cả 55 React hook
- [Giao diện](./theme.md) — màu sắc, kiểu chữ, chế độ tối
