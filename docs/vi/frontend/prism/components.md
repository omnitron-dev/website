---
sidebar_position: 2
id: "vi/frontend/prism/components"
slug: "/vi/docs/frontend/prism/components"
title: "Danh mục component"
description: "Tài liệu tham khảo theo từng component cho các widget trong Prism."
locale: "vi"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Danh mục component {#components-catalog}

Chọn một tác vụ, thử nghiệm ví dụ và mở **Source code** để kiểm tra mã TypeScript.
Tài liệu tham khảo vẫn khả dụng ngay cả khi tắt JavaScript.

| Tác vụ | Đi tới |
| --- | --- |
| Giải thích lỗi hoặc hiển thị tiến trình | [Trạng thái và phản hồi](#status--feedback) |
| Đề xuất tải lại trang mà không làm mất bản nháp | [Thông báo cập nhật](#update-notices) |
| Trình bày bản ghi dữ liệu | [Hiển thị dữ liệu](#data-display) |
| Di chuyển giữa các màn hình | [Điều hướng](#navigation) |
| Thu thập dữ liệu đầu vào | [Biểu mẫu](#input--form) |
| Sắp xếp bố cục trang | [Tiện ích bố cục](#layout--utility) hoặc [bố cục trang](./layouts.md) |
| Xây dựng không gian làm việc tài liệu | [Bố cục tài liệu](#doclayout) hoặc [không gian làm việc nghiên cứu](./research.md) |

Sử dụng [blocks](./blocks.md) cho các phần màn hình hoàn chỉnh.
Kiểm tra [cách import](#per-component-subpaths) và [hành vi bàn phím](#accessibility--across-the-catalog)
trước khi tích hợp một component.

## Trạng thái và phản hồi {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Ví dụ này bắt đầu ở trạng thái hợp lệ. Chọn **Show validation error** để kiểm tra
`FormAlert`; thông báo chỉ thuộc về ví dụ này.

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

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Quyết định biểu tượng + màu sắc |
| `title` | `ReactNode` | — | Dòng tiêu đề in đậm ở đầu |
| `onClose` | `() => void` | — | Hiển thị nút đóng |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Mức độ nhấn mạnh trực quan |
| `icon` | `ReactNode \| false` | (tự suy ra) | Ghi đè biểu tượng (hoặc `false` để ẩn) |
| `closable` | `boolean` | `false` | Hiển thị nút đóng |

**`<FormAlert>`** là thành phần chuẩn cho các lỗi biểu mẫu **nội tuyến**
— toast/snackbar được dành riêng cho các sự kiện nền tạm thời. Mặc định
nó sử dụng `severity="error"`; truyền nội dung thông báo qua
**children** (không có prop `error`). Kết hợp cùng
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

Giữ trình soạn thảo tiếp tục được mount khi có bản build mới. Tạo một
monitor cho mỗi ứng dụng và render thông báo của nó phía trên router. Hàm reader
thuộc về ứng dụng của bạn. Trong ví dụ này, máy chủ xuất bản `{ "version": "…" }`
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

Hàm reader ở trên chỉ so sánh các build ID. Đối với trường hợp bảo trì, hãy sử dụng một
endpoint trạng thái đáng tin cậy cho phép cấp quyền hoặc kết thúc trạng thái tạm giữ một cách tường minh.
Hãy quyết định cách hiển thị từng trạng thái trước khi bật phản hồi chặn.

| Snapshot | Người dùng nhìn thấy gì | Khi nào trạng thái thay đổi |
| --- | --- | --- |
| `current` | Không có thông báo | Đây cũng là snapshot ban đầu từ máy chủ, trước lần đọc đầu tiên. |
| `scheduled` | Một thông báo không chặn | Tùy chọn `checkAt` tính bằng mili-giây epoch yêu cầu thực hiện một lần đọc khác. Việc chạm mốc này không thể tự kích hoạt trạng thái tạm giữ. |
| `holding` | Một modal với `title` bắt buộc | Một trạng thái đã xác minh hoặc `updates.hold(data)` sau khi nhận từ chối bảo trì đã xác thực. |
| `unconfirmed` | Thông báo chặn vẫn tiếp tục mở | Lần đọc thất bại hoặc mất kết nối trong khi đang tạm giữ. Cung cấp `updates.refresh()`. |
| `available` / `load-error` | Một thông báo không chặn kèm hành động do bạn cung cấp | Bản build khác hoặc lỗi Vite preload. Chỉ riêng lỗi tài nguyên không thể chứng minh có bản cập nhật. |

`useUpdateMonitor` khởi chạy và giải phóng observer theo vòng đời component của nó.
Chu kỳ mặc định là 60 giây ở trạng thái bình thường và 5 giây khi đang bị chặn.
Các lần đọc sẽ hết thời gian chờ sau 5 giây. Tab bị ẩn hoặc ngoại tuyến sẽ ngừng polling và
kiểm tra lại khi quay trở lại. Chỉ riêng một lần đọc thất bại không thể xóa bỏ trạng thái tạm giữ. Hãy giữ
biểu mẫu được mount phía sau modal. Phím Escape và thao tác nhấp vào nền không thể đóng
modal này. Monitor không bao giờ tự tải lại tab hay thử lại thao tác của người dùng.
Xem cách [Console xử lý route thất bại](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` cũng export `<NotificationCenter>`, một
hộp thoại thông báo hỗ trợ truy cập bằng bàn phím được dùng bởi Console và các không gian
làm việc nghiên cứu cộng tác. Việc mở hộp thoại không bao giờ tự động đánh dấu các mục là đã đọc;
ứng dụng chủ cung cấp danh sách `items: NotificationCenterItem[]` đã được phân quyền và phân trang,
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

Thông báo toàn cục tạm thời. Được mount một lần bởi `<PrismProvider>`;
có thể kích hoạt từ bất kỳ đâu:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
```

| Prop | Kiểu dữ liệu | Mặc định |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` cũng cung cấp các phương thức rút gọn `success` / `error` / `warning` /
`info` / `close`. Số lượng hiển thị chồng tối đa được cấu hình ở cấp độ
provider (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="vi" />

`<ConfirmDialog>` là một controlled component — truyền các prop `open` /
`onClose` / `onConfirm` vào (không có hook `useConfirmDialog`):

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

`onConfirm` có thể là hàm bất đồng bộ — truyền `loading` để hiển thị spinner
trong khi chờ hoàn tất. Một preset `<DeleteDialog>` cũng được export sẵn.

Đối với các phiên rà soát vận hành dài, nơi tiêu đề và các nút quyết định phải luôn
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

Bỏ qua `onClose` khi phiên rà soát chưa thể đóng một cách an toàn; focus sẽ tự động quay lại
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

Tooltip chuẩn của MUI được tích hợp theme của Prism. Hãy bọc bên trong một
phần tử con duy nhất (không dùng fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="vi" />

Thanh tải toàn khung nhìn — trường hợp sử dụng phổ biến là làm fallback cho Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Truyền `portal` để render qua portal, hoặc ghi đè chỉ báo tiến trình
thông qua `slots.progress` / `slotProps.progress`.
`SplashScreen` (màn hình chờ toàn màn hình theo thương hiệu) và `Spinner` (nội tuyến)
cũng được export sẵn.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="vi" />

Placeholder có hiệu ứng chuyển động trong khi dữ liệu đang tải.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` bọc quanh Skeleton của MUI (`variant`: `text` /
`circular` / `rectangular`). Đối với các placeholder kết hợp, hãy sử dụng
các export chuyên biệt `<CardSkeleton>` và `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="vi" />

Thẻ trạng thái trống thân thiện. Hãy dùng cho mọi danh sách có thể không có dữ liệu.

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

Cả `illustration` và `icon` đều nhận một `ReactNode` (không có sẵn
hình minh họa đặt tên nào được tích hợp). `icon` được render bên trong một
khung bọc hình tròn có màu; `illustration` được render nguyên trạng.
`SearchEmptyContent` và `LoadingEmptyContent` là các biến thể
preset dựng sẵn.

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

Bắt các lỗi render đồng bộ. Không bắt lỗi bất đồng bộ hoặc lỗi trong event
handler — những lỗi đó đi qua các trình xử lý lỗi toàn cục của window.
Bỏ qua `fallback` để sử dụng màn hình lỗi tích hợp sẵn (kèm chi tiết
stack ở chế độ dev).

Đặt một route boundary bao quanh outlet và giữ các trình soạn thảo bền vững
ở bên ngoài nó. Nếu một giá trị `resetKeys` mới gây ra lỗi, boundary sẽ
hiển thị fallback một lần. Một thay đổi tiếp theo đối với các key sẽ đặt lại fallback
đang hiển thị. Điều này giúp ngăn việc thử lại route bị lỗi trong
cùng một đợt cập nhật.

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

Các biến thể dạng thanh ngang và hình tròn; hỗ trợ cả chế độ xác định và không xác định.
(Không có export `<Progress>` chung duy nhất — hãy chọn
component cụ thể.)

`CountdownRing` đếm ngược đến một **mốc thời hạn** (`Date` hoặc chuỗi
ISO), chứ không phải theo một khoảng thời lượng: nó vẫn chính xác sau khi remount hay
khi tab chạy ngầm, hai tình huống mà bộ đếm theo thời lượng thường xử lý sai.
`totalMs` chỉ là mẫu số để tính tỷ lệ phần được tô đầy — bỏ qua
prop này thì vòng tròn sẽ bắt đầu ở trạng thái đầy. Nó chuyển sang `warningColor` khi thấp hơn
`warningThresholdMs` và sang `expiredColor` khi đã quá thời hạn.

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
`change` (tỷ lệ phần trăm, hiển thị kèm chiều tăng/giảm), `icon`,
`color`, `subtitle` và `loading`. Component này kế thừa
`Omit<CardProps, 'children'>`, nên `title` vẫn là một prop hợp lệ —
được kế thừa từ `Card` — nhưng đó là *tiêu đề của card*, không phải
chỉ số thống kê. Một ô được truyền `title` và `total` sẽ hiển thị phần header với
chỉ số trống bên dưới, đó là lý do cặp prop sai này thoạt nhìn không có vẻ
bị lỗi.

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Độ nổi bật trực quan |
| `title` | `ReactNode` | — | Tiêu đề phần header của card |
| `subheader` | `ReactNode` | — | Tiêu đề phụ phần header của card |
| `headerAction` | `ReactNode` | — | Vị trí action ở góc trên bên phải header |
| `actions` | `ReactNode` | — | Hàng action ở phần footer |
| `disablePadding` | `boolean` | `false` | Bỏ padding của phần nội dung |

`Card` kế thừa `Card` của MUI, nên các prop của MUI (`onClick`, `elevation`,
`sx`, …) đều được truyền thẳng xuống. `CardSection` và `StatCard` cũng được
export kèm theo. Các card thường được sắp xếp trong một `<Grid>` — bản thân `<Card>`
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

| Prop | Kiểu dữ liệu | Mặc định | Ghi chú |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL hình ảnh; fallback về chữ cái viết tắt nếu thiếu/lỗi |
| `name` | `string` | — | Dùng để tạo chữ cái viết tắt + alt text |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Chấm hiển thị trạng thái |
| `badge` | `ReactNode` | — | Badge ở góc (ví dụ: số lượng) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Cơ chế fallback mang tính **tất định (deterministic)** — cùng một tên luôn tạo ra
cùng một màu sắc + chữ cái viết tắt, giúp người dùng dễ dàng được nhận diện trực quan
ngay cả khi không có ảnh đại diện.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="vi" />

`<Badge>` bọc ngoài Badge của MUI (dùng `badgeContent` / `variant="dot"`).
Với lớp phủ đếm số lượng, helper `<CountBadge>` (với `count` /
`max`) sẽ tiện dụng hơn; `<StatusDot>` hiển thị một chấm trạng thái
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

`max` giới hạn giá trị hiển thị với hậu tố `+` (`99+`);
`variant="dot"` hiển thị một chấm màu mà không có chữ số.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="vi" />

Component bảng cấp thấp. Với hầu hết các bảng trong ứng dụng, hãy ưu tiên
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) hoặc
`<AdminDataTable>` (được re-export từ `components/admin-filters`)
vì chúng bổ sung sẵn tính năng lọc, sắp xếp, phân trang và thao tác trên từng dòng.

`<Table>` hoạt động theo cấu hình (config-driven) — hãy truyền `columns` + `data` (không phải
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

Từ Prism 0.4.13, hãy đặt `rowHeader: true` trên cột dùng để định danh mỗi bản ghi. Các ô của cột đó sẽ trở thành row header gốc (native row header), giúp trình đọc màn hình có thể xác định được bản ghi khi đang đọc một giá trị đo lường ở cột khác.
Component này cũng hỗ trợ các prop `selectable`, `sortable`, `paginated`
và `loading` (xem `TableProps`). Cả `Table` và `AdminDataTable` đều sử dụng
`TableViewport` có giới hạn kích thước, hỗ trợ focus bằng bàn phím cùng `scrollLabel` có thể bản địa hóa.
Phần phân trang nằm ngoài vùng cuộn và tự thích ứng theo chiều rộng của container;
`maxHeight` giới hạn số hàng hiển thị. Các ô tiêu đề cố định (sticky header) sử dụng bề mặt theme không trong suốt.
Các hàng có `onRowClick` chấp nhận phím Enter và Space khi chính hàng đó đang được focus;
các sự kiện bàn phím từ những control lồng bên trong vẫn giữ nguyên hành vi ban đầu.

Sử dụng `TableColumn.minWidth` hoặc `sx` của bảng để giữ cho các cột dễ đọc.
`AdminDataTable` nhận `minWidth` cho bảng và `ColumnDef.minWidth` cho
từng cột riêng lẻ. Với một bảng MUI tự kết hợp, hãy tái sử dụng trực tiếp chính viewport này:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Giữ phần phân trang bên ngoài `TableViewport`. Component này chỉ cung cấp vùng cuộn, chứ không quản lý
dữ liệu hàng, sắp xếp hay một triển khai phân trang thứ hai.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="vi" />

Wrapper cho ApexCharts với các thiết lập mặc định nhận biết theme.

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

`useChart` gộp các cấu hình ghi đè của bạn vào bộ mặc định theo theme của Prism
(màu sắc, đường lưới, tooltip, phông chữ). Hãy luôn dùng hook này
thay vì truyền trực tiếp các tùy chọn ApexCharts thô — để giữ cho giao diện
đồng nhất.

Entry độc lập `components/chart` giúp tách phần biểu đồ ra khỏi barrel component chính của ứng dụng.
Thư viện vẽ biểu đồ được tải lười (lazy load). Giá trị chiều cao dạng số giúp giữ chỗ cho
không gian biểu đồ trong lúc đang tải; wrapper có thể thu nhỏ bên trong các không gian làm việc flex/grid.
Tooltip và chú giải (legend) kế thừa theme đang hoạt động, bao gồm cả các tiền tố biến CSS
tùy chỉnh. `prefers-reduced-motion` sẽ tắt các hiệu ứng chuyển động ngay cả khi nơi gọi có bật chúng.

Đối với chuỗi thời gian vận hành (operational time series), hãy dùng đường thẳng, đơn vị rõ ràng và nhãn thời gian
theo giờ địa phương/UTC. `{ x, y: null }` biểu diễn các mẫu bị thiếu; không thay thế bằng số 0 hoặc nối liền
các khoảng trống dài. Cung cấp tên trợ năng (`role="img"`, `aria-label`) và một bảng dữ liệu thay thế
khi giá trị chính xác là yếu tố quan trọng. Các nút điều khiển lựa chọn nên là những nút bấm
thông thường thao tác được bằng bàn phím nằm bên ngoài phần hình ảnh. `ChartLegends` tự động xuống dòng đối với các nhãn dài.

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

| Prop | Kiểu dữ liệu | Mặc định |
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

Hỗ trợ điều hướng bằng bàn phím (các phím mũi tên, Esc), nút thu phóng, ảnh thu nhỏ (thumbnail),
bộ đếm, và các nút tải xuống/chia sẻ tùy chọn.

### Bộ chọn điểm trên bản đồ {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="vi" />

Chọn một điểm trên lớp GeoJSON cục bộ, kéo dịch chuyển bản đồ, hoặc xóa lựa chọn hiện tại. Ví dụ này chạy cùng map worker được đóng gói sẵn và dữ liệu riêng của nó.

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

Bổ sung thêm: container giữ tỷ lệ khung hình thông qua `ratio` (tránh xô lệch bố cục),
xử lý dự phòng khi lỗi (`fallbackSrc` URL hoặc `fallback` là `ReactNode`),
tải lười mặc định (tắt bằng `disableLazy`), và
`placeholder` tùy chọn khi đang tải. (Tên prop là `ratio` — không phải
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

Mỗi thẻ (tag) có dạng `{ id, name, slug, postCount, … }`; đám mây thẻ hiển thị kích thước
thẻ tỷ lệ thuận với `postCount`. `variant="list"` sẽ render dưới dạng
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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Chuỗi đường dẫn điều hướng |
| `heading` | `string` | — | Tiêu đề trang phía trên chuỗi đường dẫn |
| `activeLast` | `boolean` | `false` | Giữ mục cuối cùng có thể nhấp được |
| `backHref` | `string` | — | Hiển thị mũi tên quay lại trước tiêu đề |
| `action` | `ReactNode` | — | Vị trí cho hành động ở phía bên phải |
| `linkComponent` | `ElementType` | — | Thành phần `Link` của router cho điều hướng phía client |

Truyền `linkComponent` (ví dụ `Link` của react-router) để giữ các liên kết breadcrumb hoạt động ở phía client. Hãy gán đích đến thực cho các mục cấp cha và để trang hiện tại không có `href`. Trang hiện tại được công bố bằng `aria-current="page"`. Trang web này có sẵn phần tinh chỉnh của Prism giúp giữ cả hai cấp đều dễ đọc trong giao diện đang hoạt động trước khi hydrate.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="vi" />

Menu thả xuống. Kết hợp với `<IconButton>` hoặc bất kỳ nút kích hoạt nào:

`<Menu>` được điều khiển bằng cấu hình — truyền `items` (một mảng `MenuItemDef[]`) và quản lý trạng thái mở/neo bằng hook `useMenu`. Không có các component con `<MenuItem>` / `<MenuDivider>`:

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
Biến thể `<ContextMenu>` cũng được export cho các menu chuột phải.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="vi" />

Menu thả xuống nhiều cột cho các trang web có cấu trúc điều hướng sâu. Component này được điều khiển bằng cấu hình — truyền một mảng `data` (không có component con `<MegaMenuColumn>`). Sử dụng `MegaMenu` (tự động), hoặc các biến thể tường minh `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Các thẻ nhỏ gọn cho các trung tâm điều hướng. `<NavCard>` điều hướng thông qua `to` + `linkComponent` (không dùng `href`); `icon` là một `ReactNode`. `<NavCardGrid>` tự động xuống dòng dựa trên `minTileWidth` (không dùng số lượng `columns` cố định):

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

Trình tạo điều hướng thanh bên (sidebar). `<DashboardLayout>` sử dụng thành phần này ở bên trong; bạn cũng có thể dùng độc lập:

Được điều khiển bởi prop `data` — một mảng các phần, mỗi phần có `subheader` tùy chọn và một mảng `items` (trạng thái đang hoạt động được suy ra tự động từ router):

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

`delay` (mặc định 100ms) giúp tránh nhấp nháy trong các lần chuyển trang nhanh.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="vi" />

`<Stepper>` được điều khiển bằng cấu hình — truyền một mảng `steps` (không có component `<Step>` riêng lẻ):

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

Mặc định nằm ngang; truyền `orientation="vertical"` cho stepper đặt bên cạnh. `StepperActions` + `useStepper` xử lý việc kết nối các thao tác tiếp theo/quay lại/đặt lại.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="vi" />

Không có component `<Tab>` riêng lẻ. Bạn có thể truyền một mảng `tabs` gồm các mục `{ value, label, content }`, hoặc kết hợp các thành phần con `<TabPanel>` — `<Tabs>` xây dựng thanh tab từ `value` / `label` của từng panel và hiển thị panel đang được chọn. `onChange` nhận trực tiếp giá trị mới.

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

Hook `useTabs` quản lý trạng thái giá trị đang hoạt động cho bạn khi cần dùng bên ngoài component.

Tab không kiểm soát (uncontrolled) sẽ chọn một mục đang được bật. Nếu mọi mục đều bị vô hiệu hóa, sẽ không có panel nào hoạt động. Đối với bản xem trước chỉ đọc hoặc giao diện đang chờ hydrate, hãy giữ lựa chọn trong trạng thái được kiểm soát bởi `value` và `onChange`. Nội dung đã chọn vẫn có thể đọc được trong khi `disabled` ngăn tương tác nhập liệu; khi bật lại các tab thì lựa chọn đó vẫn được giữ nguyên.

Đối với các tab có thể đóng riêng lẻ, hãy đặt `closable: true` trên từng mục và cung cấp `onClose(value)`. Biểu tượng đóng là một phần của tab đó, và phím **Delete** sẽ yêu cầu đóng khi tab đang được focus. Nhấp vào nút đóng sẽ không chọn một tab đang không hoạt động. `closeDisabled` tạm ngừng khả năng đóng trong khi vẫn cho phép chọn tab; `closeLabel` cung cấp tên trợ năng đã bản địa hóa. Các tùy chọn tương tự cũng hoạt động trên các thành phần con `TabPanel`. Việc đóng chỉ là một yêu cầu: bên gọi chịu trách nhiệm xác nhận và xóa bỏ, cũng như cập nhật lựa chọn trong chế độ kiểm soát (controlled). Focus sẽ chuyển sang tab khả dụng tiếp theo sau khi xóa, hoặc tab liền trước khi đóng tab cuối cùng. Khi tất cả các tab bị xóa, bên gọi nên chuyển focus đến nút tạo tab hoặc một hành động tiếp theo hợp lý khác. Mặc định, các tab vẫn không thể đóng.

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

Bọc nội dung trong `<ScrollSpyProvider>`, đánh dấu từng vùng cần theo dõi bằng `<ScrollSpySection id="…">`, và đọc phần đang hiển thị trong khung nhìn từ hook `useScrollSpy()` (`activeId`) để điều khiển thanh điều hướng của riêng bạn. Không có widget điều hướng gộp sẵn `<ScrollSpy items={…}>`:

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

Theo dõi phần nào đang nằm trong khung nhìn thông qua `activeId`. Được dùng trong các trang tài liệu.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="vi" />

Cuộn cửa sổ trở lại đầu trang mỗi khi route thay đổi — truyền `pathname` hiện tại từ router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Thành phần này đặt lại vị trí cuộn khi điều hướng — đây không phải là nút nổi "cuộn lên đầu trang". Để làm điều đó, hãy xem hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="vi" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Định kiểu thanh cuộn gốc (native scrolling) nhất quán trên các trình duyệt. Với con trỏ chính xác, thanh kéo sẽ trong suốt khi nghỉ và xuất hiện khi di chuột vào vùng chứa hoặc có focus bàn phím bên trong. Việc hiển thị này không làm thay đổi kích thước vùng cuộn (scrollport). Đầu vào cảm ứng và chế độ màu bắt buộc (forced-colors) vẫn giữ các điều khiển gốc dễ nhận biết.

`autoHide` mặc định là `true`; đặt `autoHide={false}` để luôn hiển thị thanh kéo. `hideScrollbar` vẫn ẩn thanh cuộn một cách tường minh trong khi vẫn giữ khả năng cuộn. CSS nền tảng dùng chung mang lại hành vi tương tự cho các vùng tràn (overflow) lồng nhau.

## Nhập liệu & biểu mẫu {#input--form}

### `Field` (không gian tên: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="vi" />

`Field` là một **không gian tên (namespace)** gồm các input tích hợp react-hook-form —
bạn sử dụng `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, v.v.,
chứ không phải một phần tử `<Field>` đa hình duy nhất. Mỗi trường đọc từ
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

Các thành viên khả dụng bao gồm `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, và nhiều thành viên khác.

Mỗi trường văn bản mở rộng các prop `TextField` của MUI cùng với:

| Prop | Kiểu | Ghi chú |
| ---- | ---- | ------- |
| `name` | `string` | Ánh xạ tới trường của react-hook-form (bắt buộc) |
| `rules` | `RegisterOptions` | Quy tắc xác thực react-hook-form theo từng trường |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Kế thừa từ `TextField` của MUI |

Khi bạn bọc biểu mẫu trong [`<SchemaProvider>`](./forms.md), các thông báo
lược đồ Zod sẽ truyền vào các trường (có hỗ trợ i18n); `rules`
ghi đè theo từng trường.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="vi" />

Một chip trạng thái/danh mục nhỏ (không phải thẻ `<label>` của biểu mẫu HTML). Dùng
`color` + `variant` cho các thẻ trạng thái; `StatusLabel` và
`BooleanLabel` là các preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Điểm nhập tách biệt là `@omnitron-dev/prism/components/label`. Các biến thể gồm
`soft` (mặc định), `filled`, `outlined` và `inverted`. Các nhãn `soft` có màu
đo độ tương phản dựa trên nền bán trong suốt được tổng hợp trên bề mặt
paper của theme, thay vì chỉ dựa vào màu paper đơn thuần. Chúng chọn một tông màu có
độ tương phản tối thiểu 4.5:1 cho chữ nhỏ, sử dụng thang tông màu mở rộng của Prism khi
cần. Điều này cũng xử lý các preset có vai trò tông màu đảo ngược ở chế độ tối. Các nhãn
`inverted` sử dụng bề mặt trắng của chúng để so sánh.

Màu sắc vẫn gắn với các biến CSS của theme và tiền tố tùy chỉnh. Các bảng màu MUI
thông thường không có tông phù hợp, hoặc màu thương hiệu chỉ có thể được phân giải bởi
trình duyệt, sẽ dự phòng về văn bản ngữ nghĩa. `sx` có thể ghi đè phần trình bày;
khi thay đổi màu bề mặt hoặc màu chữ, hãy kiểm tra độ tương phản kết quả. Hãy giữ
trạng thái bằng chữ đi kèm với màu sắc và sử dụng kích thước chữ dễ đọc bên trong các
hình ảnh trực quan hóa có tỷ lệ thu phóng.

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

Khi `debounce > 0`, `onChange` kích hoạt sau chừng đó mili-giây kể từ khi
người dùng ngừng gõ (nhận vào chuỗi thô) — giúp bạn không phải tự gắn
`useDebouncedValue` ở mọi nơi gọi. Nút xóa được tích hợp sẵn.
`aria-label` đặt tên cho ô nhập độc lập với placeholder của nó;
`clearTooltip` đặt tên cho nút xóa.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="vi" />

`<DateRangePicker>` là một hộp thoại được điều khiển bởi hook
`useDateRangePicker` — trải (spread) giá trị trả về của hook lên nó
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
`translations` để bản địa hóa hộp thoại. `<DateRangeInput>` (biểu mẫu
hai trường nội tuyến) cũng được xuất kèm.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="vi" />

Dùng cho các input nhập "bao lâu" (TTL, thời gian chờ). Giá trị là khoảng thời gian
**tính bằng giây** (`null` = vĩnh viễn/không xác định):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` nhận một giá trị `number | null` (giây). Truyền `labels`
để bản địa hóa các chuỗi đơn vị.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="vi" />

Dropdown quốc gia chuẩn ISO 3166 kèm quốc kỳ + tìm kiếm. Thành phần này
**không kèm tài nguyên (asset-free)** — bên sử dụng cung cấp danh sách `options` (và
tùy chọn hàm phân giải `getFlagSrc`); Prism không đóng gói dữ liệu quốc gia nào:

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

Trình soạn thảo văn bản đa định dạng dựa trên TipTap và trình kết xuất chỉ đọc. Prop
`toolbar` nhận một **preset** (`'full' | 'standard' |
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

Các thay đổi được truyền đồng bộ theo transaction của trình soạn thảo; hãy debounce các thao tác lưu trữ hoặc xem trước tốn kém ở phía host, chứ không phải trên bản nháp gốc.

Định dạng lưu trữ là tài liệu JSON của TipTap — linh hoạt giữa
chỉnh sửa/xem, lập chỉ mục được cho tìm kiếm toàn văn, an toàn hơn HTML thô.
(Tên export của trình kết xuất là `TipTapRenderer` — lưu ý chữ T viết hoa.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="vi" />

Sử dụng điểm nhập chuyên biệt để hiển thị tài liệu TipTap đã lưu, Markdown hoặc HTML. Nhập stylesheet một lần ở điểm nhập ứng dụng nếu nội dung có chứa mã nguồn được tô sáng cú pháp. Trình kết xuất tự chọn định dạng dựa trên nội dung nhận được.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Các prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, và `routerLinkComponent` (truyền vào một `Link`
nhận biết router để giữ các liên kết nội bộ ở phía client).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="vi" />

Bảng lệnh kiểu `Cmd+K`. Thành phần tự quản lý trạng thái mở thông qua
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

Mỗi hành động có dạng `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Khớp mờ (fuzzy-match) theo tiêu đề + từ khóa; dùng phím mũi tên
+ Enter để chọn; Esc để đóng. Truyền `open` / `onOpenChange` cho
chế độ có kiểm soát (controlled mode).

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="vi" />

Thanh công cụ bộ lọc phía trên các bảng quản trị — hỗ trợ các loại bộ lọc
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
Trạng thái được tập trung hóa: khai báo `filters` (một mảng
`FilterConfig[]`), giữ một đối tượng `values` duy nhất và cập nhật qua
một hàm `onChange`:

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

Mỗi bộ lọc là `{ key, type, label, options?, … }`. Mô-đun
cũng xuất `AdminDataTable`, `StatusChip` và `AmountCell` cho
các bề mặt bảng quản trị. (Không có export `<AdminFilters>` và không có
tính năng lưu thành chế độ xem tích hợp sẵn.) Các điều khiển tự xuống dòng trong phạm vi chiều rộng khả dụng. Bộ lọc
`search` giãn ra để tận dụng khoảng trống dư; các điều khiển select và range thu hẹp lại trước khi
bị tràn. Chỉ dùng một trường tìm kiếm có debounce cho mỗi thanh công cụ.

Khoảng ngày lưu `<key>From` và `<key>To`; khoảng số lưu `<key>Min` và
`<key>Max`. Khi cập nhật một khoảng ngày, cả hai đầu mút được phát ra trong cùng một lần `onChange`, bảo toàn
các giá trị bộ lọc khác. Một khoảng bán phần, kể cả số không, vẫn được tính là đang hoạt động
và có thể đặt lại. `onReset` cho phép host khôi phục các giá trị mặc định của riêng mình.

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
- `temporary` (mặc định) — phủ lên trên, đóng khi nhấp vào nền mờ
- `persistent` — đẩy nội dung sang bên
- `permanent` — luôn hiển thị

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="vi" />

Vỏ bọc nội dung xếp dọc (khoảng cách `gap` nhất quán giữa các phần,
tùy chọn `fill`). Thành phần này **không** kết xuất phần đầu tiêu đề/breadcrumb
— hãy kết hợp `<Breadcrumbs>` + tiêu đề phía trên nó, hoặc dùng một
layout. Với breadcrumb, hãy sử dụng thành phần `<Breadcrumbs>` độc lập
(ở trên):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Sử dụng `DocSidebar` cho các trang và `DocSectionNav` cho các tiêu đề bên trong trang hiện
tại. Gán cho mỗi trang một ID ổn định và một `href` để có thể mở trong tab khác.
Truyền ID trang hiện tại qua `activeId`. Với một chương chỉ dùng để nhóm chủ đề,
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

Với bố cục Lumen tĩnh, `DocSidebar` tự động đăng ký hàm khởi tạo cho
trang hiện tại. Một chỉ mục tùy chỉnh cũng có thể dùng hành vi tương tự.
Đặt phần gốc của nó **bên trong** một thẻ `nav` hoặc `aside` có thể cuộn. Sử dụng
tiêu đề và ID mục đầu tiên ổn định trên cả server và client.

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

Lumen thu thập một hàm khởi tạo cho mỗi tài liệu. Nó tôn trọng tiêu điểm bàn phím,
đích fragment bên trong thanh bên và thao tác cuộn thủ công của người đọc. Hook
phía server trả về một đối tượng rỗng khi không có trình kết xuất thu thập hoặc khi
bị vô hiệu hóa. Khi kịch bản bị tắt, liên kết hiện tại vẫn được đánh dấu và sử dụng được bình thường.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="vi" />

`<Accordion>` được điều khiển bằng cấu hình — truyền vào một mảng `items` (không
có phần tử con `<Accordion.Item>`). Mặc định chỉ mở một mục; truyền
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
Vỏ bọc tiện lợi `<SimpleAccordion>` cũng được xuất kèm.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="vi" />

Mô-đun `animate` xuất `AnimateBorder` — một `Box` với đường viền
gradient chuyển động — và `MotionLazy`, một provider tải lười
các tính năng của framer-motion (không có vỏ bọc hiệu ứng vào tổng quát
`<Animate type="fade-up">` nào):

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

Nhúng nội tuyến một SVG và áp dụng màu sắc thông qua CSS mask (mặc định dùng
`currentColor` — truyền bất kỳ màu CSS nào, ví dụ một token của theme
thông qua `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Cho phép bạn nhuộm màu các biểu tượng mà không cần xuất nhiều bản sao theo từng màu.

### Ngăn kéo cài đặt — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="vi" />

Ngăn kéo cài đặt trong ứng dụng (chế độ giao diện, bố cục, bộ màu sắc).
Bọc ứng dụng trong `<SettingsProvider>`, gắn `<SettingsDrawer>`
một lần, và mở nó thông qua hook `useSettingsDrawer` — không có
thành phần `<Settings>` đơn lẻ nào có prop `open`/`onClose`:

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

Trạng thái được hậu thuẫn bởi store cài đặt của Prism (`useSettingsStore`
từ `@omnitron-dev/prism/state`) — lưu bền vững vào localStorage.

### Nhật ký thay đổi — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="vi" />

Kết xuất một dòng thời gian các thay đổi (không có thành phần `<Changelog>`
đơn lẻ — hãy kết hợp `<ChangelogTimeline>` gồm các phần tử con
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

- **Quản lý tiêu điểm (Focus management)** — `useFocusTrap` trong các modal/drawer,
  `useReturnFocus` khi đóng.
- **Điều hướng bằng bàn phím** — hỗ trợ đầy đủ cho menu, tab,
  stepper, command palette, lightbox.
- **Vai trò ARIA** — các thuộc tính `role` / `aria-*` chính xác.
- **Văn bản cho trình đọc màn hình** — `<VisuallyHidden>` cho các nút chỉ có
  biểu tượng và các chỉ báo theo trạng thái.
- **Giảm chuyển động (Reduced motion)** — hiệu ứng chuyển động tôn trọng `prefers-reduced-motion`.

Các nút / ô nhập / hộp chọn kế thừa nền tảng khả năng truy cập của MUI v9,
vốn tuân thủ sẵn chuẩn WCAG 2.1 AA.

## Refs (React 19) {#refs-react-19}

Mọi thành phần của prism đều phơi bày phần tử DOM bên dưới thông qua
prop `ref` tiêu chuẩn. React 19 định tuyến `ref` trực tiếp qua props
— **không cần lớp bọc `forwardRef`** trung gian,
và phía nơi gọi cũng không cần dùng `React.forwardRef`.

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

Các thành phần phơi bày imperative handle sẽ gắn kiểu handle đó
thông qua trường `ref?: Ref<HandleType>` trên giao diện props của chúng
— trải nghiệm tại nơi gọi giống hệt nhau, không cần thủ tục `useImperativeHandle`
rườm rà ở phía sử dụng.

## Các slot prop trong MUI v9 {#mui-v9-slot-props}

Đối với các component hỗ trợ slot (`<TextField>`, `<Select>`, `<Autocomplete>`, …), prism xuất lại (re-export) API `slotProps` của MUI v9. Các dạng cũ `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` vẫn hoạt động để tương thích ngược nhưng sẽ phát ra cảnh báo lỗi thời (deprecation warning) trong chế độ dev của MUI v9 — hãy chuyển sang `slotProps={{ input: { … } }}`, v.v. khi bạn chỉnh sửa từng nơi sử dụng.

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

Quá trình chuyển đổi tương tự áp dụng cho Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) và Autocomplete (`componentsProps` → `slotProps`).

## Import component {#per-component-subpaths}

Sử dụng barrel của component cho các điều khiển bên dưới. [Chỉ mục gói](../../reference/api-index.mdx) liệt kê các điểm vào (entry point) chuyên biệt cho những tính năng lớn hơn, chẳng hạn như bản đồ và trình soạn thảo nghiên cứu.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Các thành phần được export khác {#also-exported}

Những thành phần này được export từ `@omnitron-dev/prism/components` nhưng chưa có mục riêng ở đây. Chúng được liệt kê kèm chữ ký thực tế thay vì các ví dụ bịa đặt — điều còn thiếu chỉ là việc thông báo rằng chúng tồn tại.

### Danh sách và bố cục {#lists-and-layout}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Danh sách dạng cửa sổ (windowed list) trên `@tanstack/react-virtual`. Đo kích thước các hàng khi chúng mount, nên **chiều cao thay đổi linh hoạt vẫn hoạt động** và một hàng có thể mở rộng mà không làm hỏng thanh cuộn. `getKey` phải ổn định — đó là thứ được giữ lại khi sắp xếp lại thứ tự. Đặt `maxHeight` khi phần tử cha không bị giới hạn chiều cao, ví dụ bên trong Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Bọc mỗi phần tử con trực tiếp trong một ô lưới |
| `ContentRoot` | `div` đã tạo kiểu | Container kiểu chữ nơi trình kết xuất nội dung vẽ vào |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Điều hướng tài liệu](#doclayout) kèm thanh bên thu gọn tùy chọn |

### Nội dung {#content}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `Markdown` | `{ children, className, … }` | Trình kết xuất Markdown được các trang nội dung sử dụng |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Một emoji từ một bộ biểu tượng mà không cần tải tập dữ liệu của bộ chọn |
| `FlagIcon` | `{ code, … }` | Quốc kỳ, như được dùng bởi `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` tự động chuyển về một biểu tượng dự phòng khi nguồn ảnh bị lỗi |

### Phản hồi và lớp phủ {#feedback-and-overlays}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Cảnh báo nằm ngay trong luồng nội dung thay vì ở mép trang. Đối với lỗi biểu mẫu, hãy xem quy tắc tại [Biểu mẫu](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar không cần provider — dùng cho bề mặt không có `<PrismProvider>` phía trên |
| `CustomPopover` | `{ … }` | Popover mà `usePopover()` được xây dựng để điều khiển |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Nhóm ảnh đại diện chồng lên nhau kèm số lượng phần dư |

### Biểu đồ {#charts}

| Component | Chữ ký | Mô tả |
| --------- | ------ | ----- |
| `ChartLegends` | `{ … }` | Các hàng chú giải, có thể sử dụng tách biệt khỏi biểu đồ |
| `ChartLoading` | `{ sx, className, type }` | Skeleton có hình dạng biểu đồ |

### Thành phần nội bộ của điều hướng {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` và `NavSectionMini` là API điều hướng và đã được tài liệu hóa ở trên. Các thành phần cấu thành nên chúng — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — được export để một dự án có thể xây dựng cấu trúc điều hướng mà bốn preset trên chưa đáp ứng. Chỉ tìm đến chúng khi thực sự cần; các preset đã tích hợp sẵn hành vi trợ năng (accessibility).

### Ở trang khác {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` và `MapCoverageLayer` có trang tài liệu riêng: [Bản đồ](./maps.md). Các ô nhập liệu `Field.*` nằm trong [Biểu mẫu](./forms.md).

## Tài liệu nghiên cứu {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="vi" />

`@omnitron-dev/prism/components/research` bổ sung luồng xử lý bảo toàn mã nguồn từ Markdown → tài liệu định kiểu → React. Hãy import `@omnitron-dev/prism/components/research/styles.css` một lần. Gói này hỗ trợ GFM, các neo tiêu đề Unicode ổn định, khối chú thích (admonition), tab, KaTeX và biểu đồ Mermaid nghiêm ngặt. `parseResearchMarkdown(source, documentId)` trả về cây tài liệu, dàn ý tiêu đề và các chẩn đoán; thuộc tính của nút giữ lại vị trí trong mã nguồn.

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

Dùng `$...$` / `$$...$$` cho công thức toán học, khối mã `mermaid` cho biểu đồ và khối mã `prism` chứa `{"type":"quantity","version":1,"props":{"value":3}}` cho widget đã đăng ký. `:::note`, `:::warning` và `:::tabs` kèm các `:::tab{label="..."}` lồng bên trong sử dụng cú pháp directive. Widget tùy chỉnh là các React component thông thường thuộc quyền sở hữu của ứng dụng chủ (host) với bước kiểm tra hợp lệ prop có phiên bản rõ ràng. Mã nguồn tài liệu không thể import JavaScript, đăng ký component hay cấp quyền truy cập. Các registry thuộc về từng tài liệu riêng lẻ, không nằm trong trạng thái toàn tiến trình. `TipTapRenderer` cũng cung cấp `nodeRenderers` và `inheritRegisteredNodes`; các đăng ký toàn cục hiện có vẫn được hỗ trợ mặc định, trong khi `ResearchDocument` tắt tính năng kế thừa này.

HTML thô và các cấu trúc không được hỗ trợ sẽ giữ nguyên ở trạng thái trơ (inert) kèm chẩn đoán mã nguồn. Các công cụ vẽ biểu đồ không được hỗ trợ sẽ giữ nguyên mã nguồn; Pintora không được diễn giải như Mermaid. TeX chạy với chế độ trust bị tắt cùng các giới hạn về mở rộng và kích thước. Mã nguồn Mermaid không thể thay đổi cấu hình trình kết xuất; SVG được kết xuất sẽ được làm sạch (sanitize) và hiển thị dưới dạng ảnh SVG cô lập, bảo toàn các kiểu bố cục mà không chèn CSS do tài liệu kiểm soát vào trang. Các phần tử tương tác và liên kết bị loại bỏ; ranh giới ảnh của trình duyệt vô hiệu hóa script và tài nguyên bên ngoài. Các thay đổi về theme được tuần tự hóa. Biểu đồ được căn giữa tối đa theo chiều rộng tự nhiên và thu nhỏ xuống 75% trên màn hình hẹp trước khi cuộn ngang; các trình kết xuất tùy chỉnh có thể tái sử dụng `diagramMediaStyle(viewBox, fit)` và `useDiagramFontRevision(fontFamily)` từ `@omnitron-dev/prism/components/doc-layout`. Truyền `sourceProfile="docusaurus"` khi kết xuất nội dung sử dụng các neo tiêu đề `{#id}` tường minh và liên kết phân mảnh có namespace. Để kết xuất tin nhắn riêng tư hoặc không đáng tin cậy, `Markdown` từ `@omnitron-dev/prism/components/content-renderer` hỗ trợ `embeddedMedia="text"` nhằm hiển thị mô tả ảnh trong khi vẫn giữ các liên kết thông thường có thể nhấp được. Các giới hạn về nguồn/AST/khối/cạnh giới hạn đầu vào được chấp nhận, **chứ không giới hạn thời gian thực thi**: Mermaid chạy trên luồng chính của trình duyệt. Các widget do ứng dụng chủ sở hữu phải tự tuân thủ độc lập các chính sách về trợ năng, tài nguyên, mạng và quyền hạn của ứng dụng chủ. Trình kết xuất này chỉ đảm nhận phần hiển thị, không thực hiện kiểm tra chứng minh (proof checking) hay ngữ nghĩa chứng minh đặc thù theo miền. Ứng dụng chủ sở hữu danh tính phiên bản bất biến, xác minh digest, phân quyền và xuất bản. Các khối không xác định hoặc bị lỗi sẽ giữ nguyên mã nguồn thay vì giả dạng là đã xác minh thành công.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="vi" />

Một trình soạn thảo khoa học hướng khối sử dụng Tiptap/ProseMirror với cùng hợp đồng về Markdown, toán học, biểu đồ và widget như `ResearchDocument`.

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

`initialSource` được thiết kế có chủ đích là giá trị khởi tạo ban đầu, không phải là chuỗi được kiểm soát (controlled string) trên mỗi lần gõ phím. Hãy thay đổi React `key` khi tải một ấn bản khác hoặc khi hòa giải xung đột một cách tường minh. `onChange` nhận một `ResearchSnapshot` bất biến đồng bộ (`format`, `blocks`, `getSource()`); thao tác lưu không cần chờ cập nhật debounce. Hãy lưu bền vững chuỗi Markdown trả về, không lưu JSON nội bộ của ProseMirror. Ứng dụng chủ chịu trách nhiệm về phiên bản, phân quyền, yêu cầu lưu, xung đột và cộng tác.

| Prop | Mục đích |
| ---- | -------- |
| `initialSource` | Markdown ban đầu. Mã nguồn gốc được giữ lại cho các khối không thay đổi. |
| `onChange` | Snapshot của transaction; hãy giữ snapshot mới nhất trong một ref để tránh rerender toàn bộ ứng dụng. |
| `ref` | `getSnapshot()` và `focus()`. |
| `readOnly` | Khóa cả các nút điều khiển và bề mặt có thể chỉnh sửa. |
| `maxSourceLength` | Giới hạn độ dài mã nguồn theo đơn vị mã UTF-16, bị chặn trên bởi giới hạn toàn cục của trình phân tích cú pháp nghiên cứu. |
| `labels`, `previewLabels` | Nhãn điều khiển trình soạn thảo và nhãn xem trước khoa học dùng chung. |
| `widgets` | Registry `ResearchWidgets` rõ ràng, có phạm vi cục bộ. |
| `insertions` | Các mẫu khối `{ id, label, source, keywords? }` bổ sung do ứng dụng chủ cung cấp. |
| `blockControls` | Hiển thị một lề điều khiển khối theo ngữ cảnh (mặc định `true`). Các lệnh bàn phím vẫn khả dụng khi ẩn. |
| `className`, `sx` | Tùy chỉnh trình bày tương thích với theme. |

Gõ `/` trong một đoạn văn trống để mở bảng chèn khối. Tiêu đề, danh sách, danh sách tác vụ, mã nguồn, công thức nội tuyến và bảng GFM thuần túy có cấu trúc chỉnh sửa được. Công thức dạng khối, biểu đồ, widget đã đăng ký và cú pháp không được hỗ trợ sẽ bảo toàn mã nguồn dưới dạng các khối nguyên tử kèm bản xem trước khoa học và hộp thoại mã nguồn. Lề điều khiển theo ngữ cảnh cung cấp tính năng chèn và menu khối tại khối đang được trỏ hoặc chọn. Kéo tay nắm để sắp xếp lại thứ tự; sử dụng menu trên các thiết bị cảm ứng. Tổ hợp Ctrl/Command + Alt + Lên/Xuống di chuyển khối hiện tại mà không cần con trỏ chuột. Cả ba cách đều dùng chung các transaction ProseMirror dựa trên danh tính, từ chối danh tính cũ và giữ nguyên con trỏ bên trong đoạn văn được di chuyển. Mỗi thao tác khối rời rạc là một bước hoàn tác (undo) độc lập, tách biệt với thao tác gõ liền kề. Các nhãn `blockMenu` và `dragBlock` có thể bản địa hóa. Chỉ có duy nhất một lề điều khiển được mount cho tài liệu; nội dung khoa học không bị sao chép vào một cây DOM có thể chỉnh sửa thứ hai. Các thao tác chỉnh sửa toàn tài liệu và mã nguồn khối là những thao tác tường minh. Khi chuyển sang `readOnly`, các hộp thoại chỉnh sửa đang mở sẽ đóng lại và các lệnh transaction bị khóa. Các nhịp bảng (table span) không được hỗ trợ và các thao tác vượt ngân sách sẽ bị từ chối chứ không bị làm phẳng hay cắt xén một cách âm thầm.

Các khối không bị chạm tới sẽ bảo toàn ký tự xuống dòng và cú pháp gốc. Các khối được hỗ trợ sau khi chỉnh sửa sẽ được tuần tự hóa với cơ chế escape của Markdown. Đây **không** phải là cam kết bảo toàn chính xác từng byte sau mọi lần chỉnh sửa: việc truyền dữ liệu qua clipboard HTML có thể chuẩn hóa Markdown thông thường. Các nguyên tử công thức, mã nguồn khoa học mờ đục (opaque) và định dạng được hỗ trợ đều được giữ lại. Liên kết kiểu tham chiếu, bảng có căn lề và các cấu trúc không xác định vẫn là các khối mã nguồn thay vì bị xấp xỉ hóa gây mất dữ liệu. ID khối theo phiên không phải là ID xuất bản hay trích dẫn ổn định; hãy giữ danh tính ấn bản bất biến và bộ định vị nguồn trong mô hình của ứng dụng.

Các bản xem trước khoa học được kích hoạt khi ở gần khung nhìn (viewport). React không rerender tài liệu cha cho mỗi transaction; quá trình tuần tự hóa các khối không đổi được lưu đệm (cache) theo nút ProseMirror bất biến. Quá trình tuần tự hóa và kiểm tra hợp lệ cấu trúc vẫn có chi phí tỷ lệ thuận với kích thước tài liệu, và các node view của React cũng có chi phí riêng. Hãy đo lường độ trễ nhập liệu của trình duyệt tách biệt khỏi quá trình phân tích cú pháp hay tuần tự hóa; không có cam kết nào về thời gian chỉnh sửa hằng số hay kích thước tài liệu tùy ý.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="vi" />

Một bề mặt React Flow có thể cấu hình cho các quan hệ tri thức có định kiểu. Mô hình dữ liệu độc lập với tọa độ node của React Flow. Một quan hệ là một node hạng nhất (first-class node) với các lần xuất hiện đầu vào và đầu ra có thứ tự, có tên; nó không bị làm phẳng thành các cạnh theo cặp không liên quan.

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

Component không chứng thực quan hệ. Host quyết định liệu nó biểu diễn trích dẫn, giả thuyết, suy dẫn hay một quan hệ khác. Các thành phần tham gia lặp lại ở các vai trò khác nhau được giữ nguyên, và chu trình được cho phép. Kiểm tra tính hợp lệ đầu vào sẽ từ chối các danh tính trùng lặp và tham chiếu treo. ID của thực thể và quan hệ có không gian tên độc lập.

| Prop | Mục đích |
| ---- | ------- |
| `data` | `KnowledgeGraphData` chứa các thực thể và quan hệ. |
| `visibleBudget` | Số lượng tối đa các node thực thể + quan hệ hiển thị; mặc định là 300. |
| `labels` | Các điều khiển, hướng dẫn và chẩn đoán đã được bản địa hóa. |
| `onSelect` | Sự kiện chọn thực thể hoặc quan hệ, bao gồm cả việc bỏ chọn. |
| `layout` | Tọa độ do host cung cấp cho một `KnowledgeProjection`. |
| `onLayoutChange` | Tọa độ trực quan sau thao tác kéo; không phải là thay đổi ngữ nghĩa của đồ thị. |
| `renderDetails` | Trình kiểm tra của host cho đối tượng được chọn. |
| `height` | Chiều cao bản đồ, mặc định 560px. |
| `edgeLabelGap` | Khoảng cách tối thiểu trong không gian canvas giữa nhãn vai trò đã đo và các node; mặc định 8. |
| `edgeLabelMaxWidth` | Chiều rộng tối đa của nhãn trước khi xuống dòng, tính theo đơn vị canvas; mặc định 240. |
| `className`, `sx` | Tùy chỉnh style và tích hợp theme. |

Chỉ mục có thể tìm kiếm và bản đồ dùng chung trạng thái chọn. Điều khiển mở rộng mở ra một không gian làm việc toàn màn hình dễ tiếp cận, trong đó hộp thoại lấy tên trợ năng từ tiêu đề đồ thị hiển thị (`aria-labelledby`) trong khi vẫn giữ nguyên lựa chọn và bố cục; phím Escape hoặc Collapse sẽ đóng hộp thoại và khôi phục tiêu điểm bàn phím về nút mở rộng (`labels.title`, `labels.expand` và `labels.collapse` bản địa hóa các điều khiển này). Các điều khiển chỉ mục có thể thao tác bằng bàn phím và chế độ xem danh sách cung cấp giải pháp thay thế cho điều hướng không gian. Một vùng lân cận có giới hạn chỉ tiếp nhận một quan hệ khi có đầy đủ tất cả các điểm đầu cuối của nó. Giao diện người dùng báo cáo rõ ràng các quan hệ bị lược bỏ. Một đồ thị lớn bắt đầu với một chỉ mục để người dùng chọn một vùng lân cận; việc thiếu một cạnh trên chế độ xem đó không có nghĩa là thiếu mối quan hệ. Chỉ truyền dữ liệu đã được cấp quyền: ngân sách hiển thị này không phải là kiểm soát truy cập, giới hạn lưu trữ hay sự thay thế cho phân trang phía máy chủ. Lưới mặc định là bố cục khởi tạo tất định, không phải thứ tự nhân quả. Sử dụng `entityNodeId` và `relationNodeId` khi cung cấp tọa độ.

Các nhãn vai trò dùng chung một lớp bố trí đã đo lường. Mọi lần xuất hiện có thứ tự đều giữ nguyên toàn bộ văn bản và danh tính của nó, bao gồm cả các thành phần tham gia lặp lại. Prism đo khung nhãn đã render, ngắt dòng các vai trò dài và đặt các khung tránh đè lên các nhãn và node khác. Các nhãn bị dịch chuyển sẽ có đường dẫn nét đứt nối tới trung điểm đường dẫn của chính nó. Vị trí đặt là tất định đối với hình học đã đo; nó không khẳng định bố cục tối thiểu toàn cục hay mã hóa mức độ ưu tiên ngữ nghĩa thông qua vị trí.

Component tính toán lại vị trí đặt khi đường dẫn, văn bản, phông chữ hoặc kích thước node thay đổi. Thao tác kéo (pan) và thu phóng (zoom) biến đổi cùng một hình học thế giới. Điều khiển vừa khung (fit) bao gồm cả các nhãn nằm ngoài biên node; các chỉnh sửa sau đó vẫn giữ nguyên khung nhìn của người dùng. Tất cả các cạnh đã tiếp nhận đều được giữ trạng thái mount để việc cắt tỉa khung nhìn (viewport culling) không âm thầm loại bỏ các vai trò hoặc làm thay đổi vị trí của chúng. `visibleBudget` vẫn giới hạn phép chiếu liên thuộc được tiếp nhận. Chọn một đường nối để kiểm tra quan hệ của nó và danh sách cổng có thứ tự đầy đủ; chỉ mục có thể tìm kiếm vẫn là lựa chọn thay thế bằng bàn phím. Sử dụng `useKnowledgeNavigation` từ `@omnitron-dev/prism/components/knowledge-graph` để quản lý điều hướng vùng lân cận lồng nhau (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) mà vẫn giữ nguyên tiêu điểm.

### Lựa chọn engine và phạm vi {#engine-choices-and-scope}

Trình soạn thảo khoa học mở rộng stack Tiptap/ProseMirror hiện có, tránh tạo ra một mô hình tài liệu thứ hai không tương thích. BlockNote cung cấp trải nghiệm dạng khối dựng sẵn trên ProseMirror; Lexical cung cấp một hệ thống trạng thái trình soạn thảo và plugin khác; Slate/Plate, Milkdown, Editor.js và Quill đưa ra các giao ước tích hợp khác nhau. Không có lựa chọn nào tự động nhanh hơn cho khối lượng công việc này. Hướng đi được chọn giữ thiết kế MUI do host sở hữu của Prism, khả năng bảo toàn Markdown và kết xuất khoa học dưới cùng một giao ước. Tài liệu [hướng dẫn hiệu năng](https://tiptap.dev/docs/guides/performance) của Tiptap đã định hướng cho các đăng ký transaction và quá trình render React cô lập.

React Flow được sử dụng cho các sơ đồ quan hệ tương tác có thể kiểm tra. Tài liệu [hướng dẫn hiệu năng](https://reactflow.dev/learn/advanced-use/performance) của nó định hướng cho các node component ổn định, các phép chiếu được ghi nhớ (memoized) và các chế độ xem có giới hạn. Các trình kết xuất Canvas hoặc WebGL như Cytoscape hoặc Sigma vẫn là các lựa chọn khả thi ở cấp độ host cho các góc nhìn tổng hợp sau khi đo lường quy mô thực tế. Component hiện tại không phải là một canvas triệu node không giới hạn hay một công cụ suy luận ngữ nghĩa. Cả hai component đều hỗ trợ nhãn, dữ liệu, chính sách và registry mở rộng do ứng dụng sở hữu; không component nào yêu cầu một backend miền cụ thể.

Trình soạn thảo nghiên cứu Prism là một giao diện được triển khai độc lập trên lõi mở Tiptap/ProseMirror. Nó không bao gồm template Tiptap Notion trả phí. Kiểu tương tác theo khối không phải là một định dạng lưu trữ hay một mô hình chứng minh. Cộng tác thời gian thực, danh tính khối bền vững, bản nháp ngoại tuyến, các lệnh ngữ nghĩa đặc thù miền và kiểm tra chứng minh yêu cầu các giao thức host tường minh và không được ngầm định bởi các điều khiển khối. Bộ kiểm thử chấp nhận trên trình duyệt bao phủ thao tác kéo thực tế, di chuyển bằng bàn phím, bố cục tối hẹp, khả năng tiếp cận và snapshot mã nguồn tuần tự hóa chính xác. Một mẫu gõ 2000 khối riêng biệt ghi lại thời gian từ beforeinput đến animation-frame; đây là các phép đo chẩn đoán cục bộ, không phải chỉ số INP thực địa hay tuyên bố trình soạn thảo nhanh nhất.

## Import component theo nhu cầu {#opt-in-component-imports}

Console import các component của mình thông qua các entry point gói chuyên biệt. Mỗi entry đều có cả JavaScript và file khai báo kiểu trong bản build được phát hành, nhờ đó các ứng dụng có thể sử dụng điều hướng, phản hồi và bảng dữ liệu mà không cần tải bản đồ hay trình soạn thảo văn bản đa dạng thức.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Các nhóm component sau đây có thể được import độc lập:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Sử dụng `@omnitron-dev/prism/core` cho `PrismProvider` và các hook cốt lõi của nó, `@omnitron-dev/prism/layouts` để cấu thành bố cục, `@omnitron-dev/prism/state` cho các store và `@omnitron-dev/prism/auth` cho các guard. Bản đồ và trình soạn thảo giữ nguyên các subpath tường minh hiện có và có thể chỉ được tải trên các route cần đến chúng. Root barrel vẫn giữ tính tương thích, nhưng các import theo nhu cầu giúp bên sử dụng kiểm soát chặt chẽ hơn đồ thị phụ thuộc của mình.

## Xem thêm {#see-also}

- [Blocks](./blocks.md) — các thành phần tổng hợp toàn trang được xây dựng từ các component
- [Layouts](./layouts.md) — các component khung vỏ (shell)
- [Forms](./forms.md) — `<Field>` + biểu mẫu điều khiển bởi schema
- [Danh mục Hooks](./hooks-catalog.md) — hơn 25 React hook
- [Theme](./theme.md) — màu sắc, kiểu chữ, chế độ tối
