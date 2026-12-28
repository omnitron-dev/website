---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各组件的逐项参考文档。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# 组件目录 {#components-catalog}

选择一项任务，试用示例并打开 **Source code** 查看 TypeScript 源码。
即使禁用 JavaScript，该参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 说明错误或显示进度 | [状态与反馈](#status--feedback) |
| 在不丢失草稿的情况下提示重新加载 | [更新通知](#update-notices) |
| 展示记录 | [数据展示](#data-display) |
| 在界面之间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility) 或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或[研究工作区](./research.md) |

如需完整的屏幕区块，请使用[区块](./blocks.md)。
在集成组件之前，请先查看[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

该示例初始处于有效状态。选择 **Show validation error** 可查看
`FormAlert` 的效果；其中的提示消息属于该示例本身。

<PrismExample example="alert" hydrate="visible" locale="zh" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制图标与颜色 |
| `title` | `ReactNode` | — | 加粗的首行标题 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （自动推导） | 覆盖图标（或传 `false` 隐藏） |
| `closable` | `boolean` | `false` | 显示关闭按钮 |

**`<FormAlert>`** 是用于**内联**表单错误的标准呈现组件 —— toast/snackbar 仅保留给瞬态后台事件使用。它默认使用 `severity="error"`；请将消息作为 **children** 传入（该组件没有 `error` 属性）。可与 `react-hook-form` 配合使用：

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### 更新通知 {#update-notices}

当新构建到达时，应保持编辑器处于挂载状态。请为每个应用创建一个监听器，并将其通知渲染在路由器之上。读取器（reader）由你的应用负责实现。在此示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，而 HTML 中包含相匹配的 `<meta name="build">`。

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

上面的读取器仅对比构建 ID。对于维护场景，请使用可信的状态端点来显式授权或结束阻塞（hold）。在启用阻塞式响应之前，请先确定每种状态的展示方式。

| 快照状态 | 用户看到的内容 | 何时发生变化 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 一条非阻塞公告 | 可选的毫秒级时间戳 `checkAt` 会请求再次读取。到达该时间点本身不能启动阻塞。 |
| `holding` | 带有必填 `title` 的模态框 | 经验证的状态，或在经过认证的维护拒绝响应后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开状态 | 在阻塞期间读取失败或网络连接中断。应提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞通知 | 出现不同构建版本或 Vite 预加载错误。仅凭资源错误无法证明存在更新。 |

`useUpdateMonitor` 会随其所属组件启动并释放观察器。
默认轮询间隔在正常情况下为 60 秒，在处于阻塞状态时为 5 秒。
读取操作在 5 秒后超时。隐藏或离线状态的标签页会停止轮询，并在恢复后重新检查。仅凭单次读取失败不能解除阻塞。请将表单保持挂载在模态框后方。按 Escape 键和点击遮罩层都无法关闭该模态框。监听器绝不会主动重新加载标签页或重试用户操作。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是一个支持键盘无障碍访问的通知对话框，用于 Console 和协作研究工作区。打开对话框绝不会自动将条目标记为已读；宿主需要提供经过授权并分页的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 过滤状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

<PrismExample example="snackbar" hydrate="visible" locale="zh" />

瞬态全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主 —— 在调用 `useSnackbar()` 之前，请先使用 `<SnackbarProvider>`（来自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹你的应用：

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

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 还暴露了 `success` / `error` / `warning` /
`info` / `close` 快捷方法。可以在 `<SnackbarProvider>` 上配置 `defaultDuration`、`defaultPosition`、`maxSnackbars` 和 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件 —— 请传入 `open` /
`onClose` / `onConfirm`（不存在 `useConfirmDialog` hook）：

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

`onConfirm` 可以是异步函数 —— 传入 `loading` 可在其完成前显示加载旋转指示器。另外还导出了 `<DeleteDialog>` 预设组件。

对于在滚动查看证据期间标题和决策按钮必须保持可见的长时间运维审查场景，`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当某项审查尚不能安全关闭时，请省略 `onClose`；弹窗退出后，焦点会通过 `useOverlayFocusReturn` 返回至触发元素。

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="zh" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（不要使用 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载条 —— 典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。另外还导出了 `SplashScreen`（带品牌标识的全屏加载界面）和 `Spinner`（内联加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间展示的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。对于复合占位符，请使用专用的 `<CardSkeleton>` 和 `<TableSkeleton>` 导出组件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。请在每个可能为空的列表中使用它。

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

`illustration` 和 `icon` 都接收 `ReactNode`（没有内置的具名插画）。`icon` 会渲染在一个圆形彩色容器内；`illustration` 则按原样渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh" />

`fallback` 会接收单个 `FallbackProps` 对象
（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）：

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

用于捕获同步渲染错误。不会捕获异步或事件处理程序中的错误 —— 这些错误会交由全局 window 错误处理器处理。省略 `fallback` 将使用内置的错误界面（在开发模式下包含堆栈详情）。

请在 outlet 周围放置路由边界，并将持久化编辑器保留在边界之外。如果新的 `resetKeys` 值导致了失败，该边界只会展示一次 fallback。随后这些键的再次变化会重置已显示的 fallback。这样可以防止在同一次更新期间重试失败的路由。

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="zh" />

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

提供线性与环形变体，以及确定进度和不确定进度模式。（不存在单一的 `<Progress>` 导出 —— 请选用具体的组件。）

`CountdownRing` 针对的是一个**截止时间**（`Date` 或 ISO 字符串）进行倒计时，而不是针对一段持续时间：即使发生重新挂载或标签页切至后台，它依然保持准确，而按持续时间计时的定时器在这两种情况下都会出错。`totalMs` 仅作为已填充比例的分母 —— 若省略该属性，圆环将从满格开始。当剩余时间低于 `warningThresholdMs` 时，它会切换为 `warningColor`；超过截止时间后，则会切换为 `expiredColor`。

## 数据展示 {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="zh" />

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比数值，渲染时带有涨跌方向）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此 `title` 也是一个合法的 prop——继承自 `Card`——但它表示的是*卡片标题栏*，而非统计数值。如果传入 `title` 和 `total`，卡片会渲染出标题栏并在下方留出一片空白的统计区，这就是为什么传错属性组合时表面上看起来并不像出错了。在窄容器中，`StatCard` 会使用内联容器查询（在提供 `icon` 时设置 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文本列会整洁换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏限制在 `maxWidth: '100%'` 以内，而装饰性的 `icon` 容器（`aria-hidden="true"`）在宽度低于 `10rem` 时会自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉层次样式 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作栏 |
| `disablePadding` | `boolean` | `false` | 移除内容区内边距 |

`Card` 继承自 MUI 的 `Card`，因此各类 MUI 属性（`onClick`、`elevation`、`sx` 等）均可直接透传。此外还一并导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中进行排布——`<Card>` 本身不负责布局。

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="zh" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 图片 URL；加载失败或未提供时回退为姓名首字母 |
| `name` | `string` | — | 用于生成首字母缩写及 `alt` 替代文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如数量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退样式是**确定性的**——相同的姓名始终会生成相同的颜色和首字母组合，因此即使没有头像照片，用户在视觉上也依然具有可辨识性。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。若用于显示计数角标，使用 `<CountBadge>` 辅助组件（搭配 `count` / `max`）会更加顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 用于限制显示的最大数值，超出时会附带 `+` 后缀（如 `99+`）；`variant="dot"` 则显示不带数字的纯色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用表格场景，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（由 `components/admin-filters` 重新导出），它们内置了筛选、排序、分页和行操作等功能。

`<Table>` 采用配置驱动——直接传入 `columns` 和 `data` 即可（而非像 MUI 那样组合使用 `<TableRow>` / `<TableCell>`）：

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

从 Prism 0.4.13 起，可在用于标识每条记录的列上设置 `rowHeader: true`。该列的单元格将作为原生行表头，从而让屏幕阅读器在读取其他列的数据指标时能够识别出当前所属的记录。
该组件还支持 `selectable`、`sortable`、`paginated` 和 `loading` 等属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用了边界受限、可通过键盘聚焦的 `TableViewport`，并支持可本地化的 `scrollLabel`。
分页控件位于滚动区域之外，并能自适应容器宽度；`maxHeight` 用于限制行区域的显示高度。粘性吸顶表头单元格采用不透明的主题表面色。
当带有 `onRowClick` 的行本身获得焦点时，支持通过 Enter 键和 Space 键触发点击；嵌套控件内部的键盘事件则会保留其原有行为。

可通过 `TableColumn.minWidth` 或表格的 `sx` 属性来保证各列内容的可读性。`AdminDataTable` 支持为整个表格设置 `minWidth`，以及为单个列设置 `ColumnDef.minWidth`。对于自行组合的 MUI 表格，可以直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件放在 `TableViewport` 外部。它只负责提供滚动区域，不提供行数据、排序功能或第二套分页实现。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh" />

基于 ApexCharts 封装的图表组件，内置主题感知的默认配置。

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

`useChart` 会将你的自定义配置合并到 Prism 主题的默认配置中（包括颜色、网格线、提示框、字体等）。请始终通过它来生成配置，而不要直接传入原始的 ApexCharts 选项，以保证主题风格的一致性。

独立的 `components/chart` 入口可将图表库排除在应用的主组件汇总导出（barrel）之外，绘图库本身也会按需懒加载。传入数值型高度可在加载期间为图表预留占位空间；外层容器支持在 flex/grid 工作区中收缩自适应。提示框和图例会继承当前激活的主题，包括自定义的 CSS 变量前缀。当系统开启 `prefers-reduced-motion` 时，即使调用方显式启用了动画，动画也会被禁用。

对于运维时序数据图表，建议使用直线连接、标注明确单位并展示本地时间或 UTC 时间标签。使用 `{ x, y: null }` 表示缺失的采样点，切勿用零值替代或直接跨越长间隔连线。请提供无障碍名称（`role="img"`、`aria-label`），并在需要查看精确数值时提供表格形式的替代视图。筛选或切换控件应使用位于图表图像外部、可通过键盘操作的常规按钮。`ChartLegends` 会自动对过长的图例标签进行换行。

支持的 `type` 取值包括：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——柱状图请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

轮播项通过 **children** 传入（而非通过 `slides` 数组属性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode`（轮播项） | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number`（毫秒） | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（像素） | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh" />

使用 `useLightbox` 控制打开状态与当前索引，然后将 `getLightboxProps()` 展开传入 `<Lightbox>`（该组件接收 `slides` 数组）。注意组件并没有 `controller` 属性：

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

支持键盘导航（方向键、Esc）、缩放控制、缩略图预览、页码计数器以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择点位、平移地图或清除当前选择。该示例使用内置打包的地图 Worker 及其自带数据运行。

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="zh" />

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

扩展功能包括：通过 `ratio` 创建固定宽高比容器（避免布局偏移）、加载出错时回退（`fallbackSrc` URL 或 `fallback` ReactNode）、默认启用懒加载（可通过 `disableLazy` 禁用），以及可选的加载占位符 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="zh" />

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

每个标签对象的结构为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签字号。设置 `variant="list"` 则改为渲染按热度排序的列表。`onTagClick` 回调会接收完整的标签对象。

## 导航 {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="zh" />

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

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 面包屑路径 |
| `heading` | `string` | — | 显示在面包屑上方的页面标题 |
| `activeLast` | `boolean` | `false` | 保持最后一个面包屑项可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` |

传入 `linkComponent`（例如 react-router 的 `Link`）可使面包屑链接保持客户端导航。请为上级导航项提供真实的目标路径，并将当前页面项的 `href` 留空。当前页面会通过 `aria-current="page"` 进行无障碍标识。本站点已包含 Prism 的样式修正，以确保在 hydration 完成前两级内容在当前主题下均清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可搭配 `<IconButton>` 或任意触发器使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 控制展开状态与锚点位置。组件不提供 `<MenuItem>` 或 `<MenuDivider>` 子组件：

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

菜单项结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。
同时导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层级导航站点的多列下拉菜单。该组件同样采用配置驱动——直接传入 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可使用自动适配的 `MegaMenu`，或显式使用 `MegaMenuHorizontal`、`MegaMenuVertical`、`MegaMenuMobile` 变体：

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

<PrismExample example="nav-card" hydrate="visible" locale="zh" />

用于导航中心页的紧凑型卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode` 类型。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定 `columns` 列数）：

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="zh" />

侧边栏导航构建器。`<DashboardLayout>` 内部使用了该组件，你也可以独立使用它：

由 `data` 属性驱动——接收一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会自动根据路由推导）：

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

`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 为显式的布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。向其传入来自路由器的当前 `pathname`（以及可选的 `search`）；当这些值发生变化时进度条会自动完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免在快速切换时出现闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 采用配置驱动——传入 `steps` 数组即可（没有单独的 `<Step>` 组件）：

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

默认采用水平方向；传入 `orientation="vertical"` 可切换为侧边垂直步骤条。`StepperActions` 与 `useStepper` 负责封装上一步、下一步和重置逻辑。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

组件不提供单独的 `<Tab>` 子组件。你可以直接传入包含 `{ value, label, content }` 的 `tabs` 数组，或者组合使用 `<TabPanel>` 子元素——`<Tabs>` 会根据每个面板的 `value` 和 `label` 自动构建标签栏并渲染当前激活的面板。`onChange` 会直接接收新的选中值。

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

当你需要在组件外部管理激活状态时，`useTabs` Hook 会代为维护当前选中值状态。

非受控标签页会自动选中一个可用项。如果所有标签项都被禁用，则不会有激活的面板。对于只读预览或等待 hydration 完成的视图，请将选中状态保存在受控的 `value` 和 `onChange` 状态中。在 `disabled` 阻止用户输入的同时，已选中的内容仍保持可读；重新启用标签页时会保留该选中状态。

如需支持可单独关闭的标签页，请为对应项设置 `closable: true` 并提供 `onClose(value)` 回调。关闭图标属于该标签页的一部分，当标签页获得焦点时按下 **Delete** 键也会触发关闭请求。点击关闭按钮不会选中未激活的标签页。`closeDisabled` 可在保留选中功能的同时禁用关闭操作；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭行为本质上是一次请求：确认、移除以及受控模式下的选中状态更新均由调用方负责。移除后焦点会移至下一个可用标签页；若关闭的是最后一个标签页，焦点则移至前一个标签页。当所有标签页都被移除时，调用方应将焦点转移到创建控件或其他合理的后续操作上。默认情况下标签页不可关闭。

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

<PrismExample example="scroll-spy" hydrate="visible" locale="zh" />

使用 `<ScrollSpyProvider>` 包裹内容区域，通过 `<ScrollSpySection id="…">` 标记每个需要追踪的区块，然后从 `useScrollSpy()` Hook 中读取当前视口内的区块标识（`activeId`）来驱动自定义导航。没有一体化的 `<ScrollSpy items={…}>` 导航组件：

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

通过 `activeId` 追踪当前位于视口中的区块，适用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

在路由发生变化时自动将窗口滚动回顶部——只需传入来自路由器的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航切换时重置滚动位置，并非悬浮的“返回顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨浏览器的原生滚动条样式封装。在精准指针设备上，滚动条滑块在空闲时呈透明状态，并在容器悬停或内部获得键盘焦点时显现。显隐切换不会改变滚动视口（scrollport）的尺寸。触摸输入和强制配色模式（forced-colors）会保持原生控件的可见性。

`autoHide` 默认值为 `true`；设置 `autoHide={false}` 可使滑块持续显示。`hideScrollbar` 仍可显式隐藏滚动条同时保留滚动功能。共享的 CSS 基准样式会使嵌套的溢出滚动区域具有相同的行为表现。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个集成了 react-hook-form 的表单输入**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都通过 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

可用成员包括 `Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每个文本字段均继承 MUI 的 `TextField` 属性，并额外支持以下属性：

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 针对单个字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验消息会自动传入各字段（支持国际化）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

用于展示状态或分类的小型标签（并非 HTML 表单的 `<label>` 元素）。可通过 `color` + `variant` 组合使用状态胶囊标签；另提供 `StatusLabel` 和 `BooleanLabel` 预设：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。支持 `soft`（默认）、`filled`、`outlined` 和 `inverted` 四种变体。彩色 `soft` 标签在计算对比度时，会基于其半透明填充色与主题 paper 背景表面叠加后的实际合成色，而非仅依据 paper 底色本身；它们会选用至少满足 4.5:1 小字号文本对比度的色调，并在必要时使用 Prism 的扩展色调阶。这一机制同样适用于深色模式下色调角色反转的预设。`inverted` 标签则使用其白色表面来进行对比度计算。

颜色始终与主题的 CSS 变量及自定义前缀保持绑定。对于缺少合适色调的普通 MUI 调色板，或仅能在浏览器中解析的品牌色，将回退至语义文本颜色。可通过 `sx` 覆盖显示样式；修改表面色或文本颜色时，请检查最终的对比度。请配合颜色保留文字状态说明，并在经过缩放的可视化图表中使用清晰易读的字号。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh" />

带清除按钮的防抖搜索输入框：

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒后触发（接收原始字符串）——无需在每个调用点手动接入 `useDebounce`。内置清除按钮。`aria-label` 用于独立于占位符命名输入框；`clearTooltip` 用于命名清除按钮。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是由 `useDateRangePicker` Hook 驱动的对话框——只需将该 Hook 的返回值展开传入即可（日期均为 Day.js 值）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可对对话框进行本地化。同时还导出了 `<DateRangeInput>`（双字段内联表单）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“时长”输入（如 TTL、超时时间）。其值为**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位：秒）。传入 `labels` 可对单位文案进行本地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

支持国旗图标与搜索功能的 ISO 3166 国家/地区下拉选择器。该组件**不内置任何资源文件**——由调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析函数）；Prism 本身不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值与变更回调参数均为小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收**预设名称**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而不是裸数组：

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

编辑器的事务变更会同步触发回调；对于开销较高的持久化或预览逻辑，请在宿主侧进行防抖处理，而不是对权威草稿状态做防抖。

存储格式为 TipTap 的 JSON 文档——可在编辑态与查看态之间通用、支持全文检索索引，且比原始 HTML 更安全。（渲染器导出名为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含代码高亮，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择对应的渲染格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入支持路由的 `Link` 组件，使内部链接保持客户端跳转）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它会通过 `triggerKey`（默认为 `'k'` 加上当前平台的修饰键）自行管理打开状态——只需传入 `actions`：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题和关键词模糊匹配；支持方向键选择 + Enter 确认；按 Esc 关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

位于管理后台表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（`FilterConfig[]` 数组），维护单个 `values` 对象，并通过一个 `onChange` 统一更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还为管理表格界面导出了 `AdminDataTable`、`StatusChip` 和 `AmountCell`。（不存在 `<AdminFilters>` 导出，也没有内置的“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选框会伸展以利用剩余空间；选择器和范围控件会在溢出前收缩。每个工具栏请只使用一个防抖搜索字段。

日期范围将状态存储为 `<key>From` 和 `<key>To`；数值范围存储为 `<key>Min` 和 `<key>Max`。更新日期范围时会在单次 `onChange` 中同时发出起止两端的值，并保留其他筛选条件的值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可对 `date-range` 输入框和日历弹出层进行本地化；在单个 `date-range` 条目上设置 `placeholder` 可覆盖共享的日期范围占位符。部分填写的范围（包括数值 `0`）也会被视为处于激活状态并支持重置。`onReset` 允许宿主恢复其自身的默认值。

## 布局与实用工具 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh" />

侧边面板——支持左、右、上、下四个方向：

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

左右停靠时使用 `width`，上下停靠时使用 `height`（不提供预设的 `size` 属性）。通过 `variant` 属性设置变体：
- `temporary`（默认）—— 浮层覆盖，点击遮罩关闭
- `persistent` —— 推移页面内容
- `permanent` —— 始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

纵向堆叠的内容容器（提供统一的区块间距 `gap` 以及可选的 `fill`）。它**不会**渲染标题或面包屑头部——请在其上方自行组合 `<Breadcrumbs>` 与标题，或配合布局组件使用。面包屑请使用独立的 `<Breadcrumbs>` 组件（见上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 导航页面，使用 `DocSectionNav` 导航当前页内的标题。为每个页面提供稳定的 ID 和 `href`，以便在新标签页中打开。通过 `activeId` 传入当前页面 ID。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

#### 在激活前恢复当前页面 {#sidebar-position}

在静态 Lumen 布局中，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同的行为：将其根节点放置在可滚动的 `nav` 或 `aside` **内部**，并在服务端与客户端使用稳定的标题和首项 ID。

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

Lumen 会为每个文档收集一个初始化器，并尊重键盘焦点、侧边栏内的锚点片段目标以及读者的手动滚动。当没有收集渲染器或禁用该功能时，服务端 Hook 返回空对象。即使禁用脚本，当前链接仍会保持标记状态且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入 `items` 数组（没有 `<Accordion.Item>` 子组件）。默认每次仅展开一项；传入 `multiple` 可允许同时展开多个面板：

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

条目结构：`{ id, title, subtitle?, content, icon?, disabled? }`。同时还导出了便捷封装组件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；不存在通用的 `<Animate type="fade-up">` 入场动画包装组件）：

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

<PrismExample example="svg" hydrate="visible" locale="zh" />

内联 SVG 并通过 CSS 遮罩（mask）应用颜色（默认使用 `currentColor`——可传入任意 CSS 颜色，例如通过 `sx` 传入主题 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

无需为不同颜色导出多份图标副本即可直接着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（主题模式、布局、配色预设）。使用 `<SettingsProvider>` 包裹应用，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` Hook 打开它——不存在带 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置 store（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）管理，并持久化到 localStorage。

### 变更日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更记录时间线（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogEntry>` 子组件组合成 `<ChangelogTimeline>`）：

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

## 无障碍支持 — 涵盖整个组件目录 {#accessibility--across-the-catalog}

每个交互式组件均具备：

- **焦点管理** — 模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** — 为菜单、选项卡、步骤条、命令面板、灯箱等提供完整的键盘导航支持。
- **ARIA 角色** — 正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 提供 `srOnly` 样式辅助工具、针对纯图标按钮和状态指示器的 `SkipLink` 与 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果** — 动画会尊重 `prefers-reduced-motion` 设置。

按钮、输入框和选择器均继承 MUI v9 的无障碍基础能力，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都会通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref`——无需嵌套 **`forwardRef` 包装器**，调用方也无需使用 `React.forwardRef`。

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

需要暴露命令式句柄的组件会在其 props 接口上附加 `ref?: Ref<HandleType>` 字段——调用方的使用体验完全一致，且无需在调用侧编写繁琐的 `useImperativeHandle`。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法为了向后兼容仍然可用，但在 MUI v9 开发模式下会输出弃用警告——在修改各调用方时，请逐步迁移到 `slotProps={{ input: { … } }}` 等形式。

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

同样的迁移规则也适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

以下控件均从组件聚合入口（barrel）导入。[包索引](../../reference/api-index.mdx)列出了地图、研究文档编辑器等大型功能的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出项 {#also-exported}

以下组件均由 `@omnitron-dev/prism/components` 导出，但前文未单独列出条目。此处直接给出其真实签名而非虚构示例——此前缺失的只是对它们存在性的说明。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。它会在行挂载时动态测量高度，因此**支持可变高度**，单行展开时也不会破坏滚动位置。`getKey` 必须保持稳定——这是重排序后仍能保持状态的关键。当父容器没有固定高度限制时（例如在 Dialog 中），请设置 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | styled `div` | 内容渲染器绘制所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [文档导航](#doclayout)，支持可选的紧凑侧边栏模式 |

### 内容展示 {#content}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `Markdown` | `{ children, className, … }` | 内容页面所使用的 Markdown 渲染器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 从指定表情集中渲染单个表情符号，无需加载选择器的完整数据集 |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退显示默认图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入文档流内部而非页面边缘的提示框。关于表单错误提示，请参见[表单](./forms.md)中的规范 |
| `SimpleSnackbar` | `{ … }` | 无需 Provider 即可使用的消息提示条——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 配合 `usePopover()` 使用的弹出层组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出数量显示的堆叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 图例行组件，可脱离图表单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是上文已介绍的标准导航 API。用于拼装它们的底层部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目在四个预设无法覆盖时构建自定义导航形态。仅在确有此类需求时再使用它们；四个预设组件本身已内置了完整的无障碍交互行为。

### 其他页面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立文档页面：[地图](./maps.md)。`Field.*` 输入控件则收录于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 提供了保留源码的 Markdown → 类型化文档 → React 渲染管线。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示块（admonitions）、选项卡、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性中保留了源码位置。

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

使用 `$...$` / `$$...$$` 编写数学公式，使用 `mermaid` 代码围栏绘制图表，并使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏嵌入已注册的小部件。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 均使用指令语法。自定义小部件是由宿主应用持有的普通 React 组件，并带有显式的带版本属性校验。文档源码无法导入 JavaScript、注册组件或授予权限。注册表归属于每个文档实例，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 则禁用了继承。

原始 HTML 和不受支持的语法结构会保持惰性状态并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式（trust）并限制宏展开次数与大小的条件下运行。Mermaid 源码无法更改渲染器配置；渲染出的 SVG 会经过清理净化，并作为隔离的 SVG 图像显示，在保留布局样式的同时不会将文档控制的 CSS 注入页面。交互式元素和链接会被移除；浏览器的图像边界会禁用脚本和外部资源。主题切换会按顺序串行执行。图表居中显示，最大不超过其原始宽度，在窄屏上会先缩小至 75% 再启用水平滚动；自定义渲染器可以复用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。渲染使用显式 `{#id}` 标题锚点和带命名空间片段链接的内容时，请传入 `sourceProfile="docusaurus"`。对于不受信任或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支持 `embeddedMedia="text"`，用于在显示图片描述文本的同时保持普通链接可点击。源码/AST/块/边数量限制仅约束所接受的输入规模，**并不限制执行时间**：Mermaid 运行在浏览器主线程上。宿主应用持有的小部件必须独立遵守宿主的无障碍、资源、网络和权限策略。该渲染器仅提供展示层，不负责证明校验或特定领域的证明语义。不可变修订版本标识、摘要校验、鉴权与发布均由宿主应用负责。未知或解析失败的块会保留源码，而不会伪装成校验成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

基于 Tiptap/ProseMirror 的块级科研文档编辑器，遵循与 `ResearchDocument` 相同的 Markdown、数学公式、图表及小部件契约。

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

`initialSource` 在设计上仅作为初始值，而非随每次按键受控更新的字符串。加载其他版本或显式解决冲突时，请更换 React 的 `key`。`onChange` 会同步接收一个不可变的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。修订版本、权限控制、保存请求、冲突处理与协同编辑均由宿主应用负责。

| 属性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，避免触发整个应用重渲染。 |
| `ref` | 提供 `getSnapshot()` 和 `focus()`。 |
| `readOnly` | 同时锁定工具栏控件与可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 码元计量的源码长度上限，受研究文档解析器全局上限的约束。 |
| `labels`, `previewLabels` | 编辑器控件及共享科研预览区域的文案标签。 |
| `widgets` | 显式且作用域受限的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块侧边操作栏（默认为 `true`）。隐藏后键盘快捷键仍保持可用。 |
| `className`, `sx` | 与主题兼容的外观自定义选项。 |

在空段落中输入 `/` 即可打开插入面板。标题、列表、任务列表、代码块、行内公式及普通 GFM 表格均具备可编辑结构。块级公式、图表、已注册小部件以及不受支持的语法会作为原子块保留源码，并提供科研预览与源码编辑弹窗。上下文侧边操作栏（gutter）会在悬停或选中的块旁提供插入入口和块操作菜单。拖动抓手即可重新排序；在触控设备上可通过菜单操作。按下 Ctrl/Command + Alt + Up/Down 无需指针即可上下移动当前块。这三种路径共用基于身份标识的 ProseMirror 事务，会拒绝过期的标识，并在移动段落时保持光标位置不变。每次独立的块操作都会成为一个单独的撤销步骤，与相邻的文本输入彼此隔离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个侧边操作栏；科研内容不会被复制到第二个可编辑 DOM 树中。全文档源码编辑和单块源码编辑均为显式操作。切换为 `readOnly` 时会关闭已打开的编辑弹窗并锁定事务命令。不受支持的表格合并单元格（span）及超出预算限制的操作会被直接拒绝，而不会静默拍平或截断。

未修改的块会保留原始换行符和语法。经过编辑的受支持块会使用 Markdown 转义进行序列化。这**并不**意味着每次编辑后都能实现逐字节完全保留：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子节点、不透明科研源码以及受支持的格式都会被保留。引用式链接、对齐表格和未知语法结构会保持为源码块，而不会进行破坏性的近似转换。会话块 ID 并非稳定的发布或引用 ID；请在应用模型中维护不可变的版本标识和源码定位器。

科研预览仅在接近视口时才会激活。React 不会因每次事务而重渲染父文档；未更改块的序列化结果会按不可变 ProseMirror 节点进行缓存。序列化和结构校验仍具有与文档规模成正比的开销，React 节点视图（node views）同样存在一定开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本编辑器不提供常数时间编辑或任意文档大小的性能保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个用于类型化知识关系的可配置 React Flow 画布。其数据模型独立于 React Flow 节点坐标。关系是具有有序、具名输入与输出出现（occurrence）的一等节点，不会被扁平化为互不关联的两两连边。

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

该组件不对关系进行认证。宿主决定它代表引用、假设、推导还是其他关系。处于不同角色的重复参与者会被保留，且允许存在环路。输入校验会拒绝重复标识和悬空引用。实体 ID 与关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ------- |
| `data` | 包含实体与关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体与关系节点数；默认为 300。 |
| `labels` | 本地化控件、操作指引与诊断信息。 |
| `onSelect` | 实体或关系选择回调，包括清除选择。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖拽后的视觉坐标变更；不属于语义图变更。 |
| `renderDetails` | 宿主用于展示所选对象的详情检查器。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 经测量的角色标签与节点之间在画布空间中的最小间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度（画布单位）；默认为 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱共享选择状态。展开控件会打开一个无障碍全屏工作区，其对话框通过可见图谱标题（`aria-labelledby`）获取无障碍名称，同时保留当前选择状态与布局；按 Escape 或点击收起可关闭对话框，并将键盘焦点恢复至展开按钮（`labels.title`、`labels.expand` 与 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图提供了空间导航之外的替代方式。有界邻域仅在关系的所有端点都同时包含在内时才接纳该关系。UI 会显式报告被省略的关系。大型图谱会先展示一个索引供用户选择邻域；该视图中缺失某条连边并不意味着关系不存在。请仅传入经过授权的数据：此展示配额并非访问控制、存储限制或服务端分页的替代品。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个基于尺寸测量的排布层。每个有序出现都会保留其完整文本与标识，包括重复的参与者。Prism 会测量渲染后的标签边界框，对较长的角色文本进行换行，并将标签框放置在避开其他标签与节点的位置。发生偏移的标签会带有一条指向其自身路径中点的虚线引导线。排布结果相对于测量到的几何结构是确定性的；它不保证全局最优最小布局，也不通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算排布。平移与缩放操作变换的是同一套世界坐标系几何结构。适应视图控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户当前的视口状态。所有被接纳的连边都会保持挂载，因此视口裁剪不会静默丢弃角色或改变其排布位置。`visibleBudget` 仍会限制被接纳的关联投影规模。选择一条连线即可检查其关系及完整的有序端口列表；可搜索索引依然可作为键盘操作替代方案。可使用 `@omnitron-dev/prism/components/knowledge-graph` 中的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点状态。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科研编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免了引入第二套不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。对于此类工作负载而言，没有任何一种方案天生就更快。所选技术路线使 Prism 由宿主掌控的 MUI 设计、Markdown 原样保留以及科研内容渲染统一在同一个契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了参考依据。

React Flow 用于构建可检查的交互式关系图。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)为稳定的节点组件、记忆化投影和有界视图提供了设计参考。在评估实际规模后，Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器依然可作为宿主级选项用于聚合概览场景。当前组件并非无限制的百万节点画布，也不是语义推理引擎。这两个组件均支持由应用方掌控的标签、数据、策略与扩展注册表；二者均不依赖特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久化块标识、离线草稿、特定领域的语义命令以及证明校验均需要显式的宿主协议支持，并不由块控件隐含提供。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍性以及精确的序列化源码快照。另一项 2000 块的输入采样记录了从 beforeinput 到动画帧的耗时；这些数据仅为本地诊断测量结果，并非线上真实 INP，也不代表“最快编辑器”的宣称。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助函数 | 入口路径 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情符号选择器（约 80 kB gz 数据集；通过其子路径导入可将其作用域限定在对应路由内） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持无障碍与焦点保留的不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `<Rail>` | `@omnitron-dev/prism/components` | 基于 CSS 滚动吸附的横向条目轨道，支持响应式 `itemWidth` 与悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 本地化感知的倒计时状态标签，按 `later` → `soon` → `urgent` → `overdue` 切换状态并配有 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 推广展示位，具备保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴状态辅助函数 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透隐藏插件与 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需组件导入 {#opt-in-component-imports}

Console 通过专用的包入口点导入所需组件。已发布的构建产物中每个入口都同时包含 JavaScript 与类型声明，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈和数据表格。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`（以及供 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 使用的专用 `*/styles.css` 样式表子路径）。

使用 `@omnitron-dev/prism/core` 获取 `PrismProvider` 及其核心 Hooks，使用 `@omnitron-dev/prism/ui` 获取轻量级 MUI v9 原语和 `PrismDatePicker`，使用 `@omnitron-dev/prism/layouts` 进行布局组合，使用 `@omnitron-dev/prism/state` 获取状态存储，以及使用 `@omnitron-dev/prism/netron` 获取 RPC 与鉴权守卫。根桶文件仍然保持兼容，但按需导入能让使用方更精细地控制自身的依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 由组件构建的整页组合模块
- [布局](./layouts.md) — 外壳组件
- [表单](./forms.md) — `<Field>` 与模式驱动表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hooks
- [主题](./theme.md) — 配色、排版与深色模式
