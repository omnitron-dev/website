---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各微件的逐组件参考文档。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# 组件目录 {#components-catalog}

选择一项任务，试运行示例，并打开 **Source code** 查看 TypeScript 代码。
即使禁用 JavaScript，该参考文档也依然可用。

| 任务 | 前往 |
| --- | --- |
| 说明错误或显示进度 | [状态与反馈](#status--feedback) |
| 在不丢失草稿的情况下提示重新加载 | [更新通知](#update-notices) |
| 展示记录 | [数据展示](#data-display) |
| 在页面间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility) 或[页面布局](./layouts.md) |
| 搭建文档工作区 | [文档布局](#doclayout) 或[研究工作区](./research.md) |

完整页面区块请使用[区块](./blocks.md)。
集成组件前，请先查阅[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此示例初始处于有效状态。选择 **Show validation error** 可查看
`FormAlert`；其中的提示信息仅用于本示例。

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
| `title` | `ReactNode` | — | 粗体首行标题 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （自动派生） | 自定义图标（或设为 `false` 以隐藏） |
| `closable` | `boolean` | `false` | 显示关闭按钮 |

**`<FormAlert>`** 是用于**行内**表单错误的标准组件——
toast/snackbar 专用于瞬时后台事件。它默认使用 `severity="error"`；
请将错误消息作为 **children** 传入（不存在 `error` 属性）。
与 `react-hook-form` 配合使用：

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

当新构建发布时，保持编辑器处于挂载状态。每个应用创建一个监视器，
并在路由上方渲染其通知。读取器由你的应用自行实现。在本示例中，
服务端在 `/build.json` 发布 `{ "version": "…" }`，HTML 中包含匹配的 `<meta name="build">`。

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

上述读取器仅比较构建 ID。对于维护场景，请使用可信的状态接口来明确授权
或结束保持状态（hold）。在启用阻塞式响应前，请先确定每种状态的展示方式。

| 快照 | 用户看到的内容 | 何时变更 |
| --- | --- | --- |
| `current` | 无通知 | 也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞公告 | 可选的 `checkAt`（Unix 毫秒时间戳）会请求再次读取。到达该时间点不会启动保持状态。 |
| `holding` | 带有必填 `title` 的模态框 | 经验证的状态，或在经过身份验证的维护拒绝响应后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开 | 在保持期间读取失败或连接中断。可提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞通知 | 检测到不同构建或 Vite 预加载错误。仅凭资源错误无法证明存在更新。 |

`useUpdateMonitor` 会随其所属组件启动并释放观察器。
正常情况下默认轮询间隔为 60 秒，阻塞状态下为 5 秒。
读取操作在 5 秒后超时。隐藏或离线的标签页会停止轮询，并在恢复可见或在线时重新检查。
单次读取失败不会解除保持状态。请将表单保持挂载在模态框后方。
按 Escape 键或点击遮罩层均无法关闭该模态框。监视器绝不会自动刷新标签页或重试用户操作。
若要在早期引导模块或与服务端无关的代码中初始化监视器，而不引入 React 或 MUI，
请从 `@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——
它导出与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，
同时将 `useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，
这是 Console 和协作研究工作区使用的支持键盘无障碍访问的通知对话框。
打开对话框绝不会自动将通知项标记为已读；宿主应用需提供已授权且分页的
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态、
`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

瞬时全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主容器——
在调用 `useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自
`@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹你的应用：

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

`useSnackbar()` 还提供了 `success` / `error` / `warning` /
`info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置
`defaultDuration`、`defaultPosition`、`maxSnackbars` 和 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是受控组件——请传入 `open` /
`onClose` / `onConfirm`（不存在 `useConfirmDialog` Hook）：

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

`onConfirm` 可以是异步函数——传入 `loading` 可在其执行完成前
显示加载指示器。同时还导出了预设组件 `<DeleteDialog>`。

对于在滚动查看佐证信息时需要始终保持标题和决策按钮可见的较长操作审核流程，
`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当审核处于无法安全关闭的状态时，请省略 `onClose`；对话框退出后，
焦点会通过 `useOverlayFocusReturn` 返回至触发元素。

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

集成了 Prism 主题的标准 MUI 文字提示组件。请包裹单个子元素（不能使用 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

占满整个视口的加载条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress`
覆盖进度指示器。同时还导出了 `SplashScreen`（带品牌标识的全屏加载页）
和 `Spinner`（行内加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。对于组合占位符，请使用专门导出的
`<CardSkeleton>` 和 `<TableSkeleton>`。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。建议用于每一个可能为空的列表。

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

`illustration` 和 `icon` 均接收 `ReactNode`（没有内置的具名插画）。
`icon` 会渲染在一个圆形彩色包裹容器中；`illustration` 则按原样渲染。
`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh" />

`fallback` 接收单个 `FallbackProps` 对象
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

捕获同步渲染错误。不会捕获异步错误或事件处理器中的错误——
这些错误会交由全局 window 错误处理器处理。省略 `fallback`
可使用内置错误页面（开发模式下包含堆栈详情）。

请将路由边界放置在 outlet 周围，并将持久化编辑器保留在其外部。
如果新的 `resetKeys` 值导致了失败，错误边界会显示一次 fallback。
后续对这些键值的更改会重置已显示的 fallback。
这可防止在同一次更新期间重试失败的路由。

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

提供线性和环形变体，以及确定（determinate）和不确定（indeterminate）模式。
（没有单独导出的 `<Progress>`——请选择具体组件。）

`CountdownRing` 针对**截止时间**（`Date` 或 ISO 字符串）进行倒计时，
而非固定时长：它在组件重新挂载以及标签页切入后台时仍能准确计时，
而这两种情况正是持续时间计时器容易出错的场景。
`totalMs` 仅作为填充比例的分母——省略该属性时，进度环将从满格开始。
剩余时间低于 `warningThresholdMs` 时会切换为 `warningColor`，
超过截止时间后会切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必选属性），以及 `change`（百分比，带涨跌方向渲染）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此 `title` 是一个合法属性——继承自 `Card`——但它是*卡片标题*，而非统计指标本身。如果向磁贴传入 `title` 和 `total`，只会渲染出标题以及下方为空的统计区，这也是为什么传错属性组合时表面上看起来并不像出错的原因。在窄容器中，`StatCard` 使用内联容器查询（当提供 `icon` 时设置 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文本列会整齐换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏的最大宽度限制为 `maxWidth: '100%'`，装饰性的 `icon` 容器（`aria-hidden="true"`）会在宽度小于 `10rem` 时自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作栏 |
| `disablePadding` | `boolean` | `false` | 移除内容内边距 |

Card 扩展自 MUI 的 `Card`，因此 MUI 属性（`onClick`、`elevation`、`sx` 等）均可透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常排列在 `<Grid>` 中——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；失败时回退为首字母缩写 |
| `name` | `string` | — | 用于首字母缩写和 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退效果是**确定性的**——相同的名称总是会生成相同的颜色和首字母缩写，因此即使没有照片，用户也具备视觉可辨识度。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标，使用 `<CountBadge>` 辅助组件（配合 `count` / `max`）会更顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 会用 `+` 后缀限制显示上限（如 `99+`）；`variant="dot"` 则显示不带数字的纯色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（由 `components/admin-filters` 重新导出），它们增加了筛选、排序、分页和行操作能力。

`<Table>` 是配置驱动的——传入 `columns` + `data`（它不是 MUI 风格的 `<TableRow>` / `<TableCell>` 组合方式）：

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

从 Prism 0.4.13 起，可以在标识每条记录的列上设置 `rowHeader: true`。该列的单元格会成为原生行表头，从而使屏幕阅读器在读取其他列的度量值时也能识别对应记录。该组件还支持 `selectable`、`sortable`、`paginated` 和 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用带有本地化 `scrollLabel` 的有界、支持键盘聚焦的 `TableViewport`。分页控件保持在滚动区域之外并自适应容器宽度；`maxHeight` 用于限制行区域高度。吸顶表头单元格使用不透明的主题表面色。带有 `onRowClick` 的行在自身获得焦点时响应 Enter 和 Space 键；来自嵌套控件的键盘事件则保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 属性来保证列宽可读。`AdminDataTable` 支持为表格设置 `minWidth`，并为单个列设置 `ColumnDef.minWidth`。对于组合式的 MUI 表格，可直接复用同一个视口容器：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页保持在 `TableViewport` 之外。它仅提供滚动区域，不负责行数据、排序或第二套分页实现。

对于屏幕阅读器用户和明眼读者都需要同时查看精确数值与视觉标记的共享量程数值对比场景，`@omnitron-dev/prism/components/table`（也从 `@omnitron-dev/prism/components` 及根入口重新导出）导出了 `ComparisonScale`（以及 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 会渲染原生的 `<table>`，包含行表头、装饰性的 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值。每行使用四种可区分的标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 渲染在量程起点，`null` 渲染为不带标记的 `missingLabel`（默认为 `'—'`），而无效边界、重复 ID、不支持的形状或超出范围的值会抛出 `RangeError`。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh" />

带有主题感知默认配置的 ApexCharts 封装。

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

`useChart` 会将你的自定义覆写合并到 Prism 主题默认值（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传入原始 ApexCharts 选项——这样可以保持主题一致。

独立的 `components/chart` 入口可将图表排除在应用主组件聚合包之外。绘图库会按需延迟加载。数值型高度会在加载期间预留图表空间；容器支持在 flex/grid 工作区中收缩。提示框和图例会继承当前激活的主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会将其禁用。

对于运维时间序列图表，请使用折线、明确的单位以及本地时间/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 和 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间，而顶层 `number[]` 仍保留纯数值数组以供饼图/环形图使用）。请对缺失采样点使用 `null`（`y: null`）；不要用零替代或直接跨过长空白间隔连线。当精确数值很重要时，请提供无障碍名称（`role="img"`、`aria-label`）和表格替代方案。选择控件应当是位于图像外部、支持键盘操作的普通按钮。`ChartLegends` 会自动换行处理长标签。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

轮播项作为 **children** 传入（而不是 `slides` 数组属性）：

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
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh" />

使用 `useLightbox` 驱动打开/索引状态，然后将 `getLightboxProps()` 展开到 `<Lightbox>` 上（它接收一个 `slides` 数组）。不存在 `controller` 属性：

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

支持键盘导航（方向键、Esc）、缩放控制、缩略图、计数器以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点位、平移地图或清除选择。该示例使用内置的地图 Worker 及其自带数据进行运行。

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

新增能力：通过 `ratio` 实现宽高比容器（避免布局偏移）、出错回退（`fallbackSrc` URL 或 `fallback` ReactNode）、默认懒加载（可通过 `disableLazy` 禁用）以及可选的加载中 `placeholder`。（属性名是 `ratio`——不是 `aspectRatio`。）当图像源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）时，内部渲染代次会递增并同步重新挂载底层 `<img>`，同时忽略已被取代请求的过期 `onLoad`/`onError` 回调，从而避免在快速的 `A → B → A` 切换过程中出现旧像素闪烁。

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

每个标签的结构为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签字号。`variant="list"` 则会渲染为排序列表。`onTagClick` 会接收到完整的标签对象。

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
| `heading` | `string` | — | 面包屑上方的页面标题 |
| `activeLast` | `boolean` | `false` | 保持最后一项面包屑可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` 组件 |

传入 `linkComponent`（例如 react-router 的 `Link`）以保持面包屑链接在客户端跳转。为上级项提供实际的目标路径，不要为当前页面设置 `href`。当前页面会通过 `aria-current="page"` 向辅助技术播报。返回链接、面包屑链接以及折叠后的溢出链接均强制要求至少 `24 × 24` 像素的可交互目标尺寸。本站已包含 Prism 的相关修正，确保两级内容在水合（hydration）前也能在当前激活主题下保持清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器搭配使用：

`<Menu>` 采用配置驱动方式——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 控制展开和锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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
同时导出了 `<ContextMenu>` 变体用于右键菜单。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于多层级导航站点的多列下拉菜单。该组件采用配置驱动方式——传入一个 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可使用 `MegaMenu`（自动适配），或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑型卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode` 类型。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定 `columns` 列数）：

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

由 `data` 属性驱动——它是一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会自动从路由中派生）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 为显式布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。将路由中的当前 `pathname`（以及可选的 `search`）传给它，当这些值发生变化时进度条即完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免快速切换时出现闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 采用配置驱动方式——传入一个 `steps` 数组（没有单独的 `<Step>` 组件）：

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

默认为水平方向；传入 `orientation="vertical"` 可设为侧边垂直步骤条。`StepperActions` + `useStepper` 负责处理下一步/上一步/重置的逻辑连接。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建标签栏并渲染当前激活的面板。`onChange` 会直接接收新的值。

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

当你需要在组件外部管理当前激活值状态时，可以使用 `useTabs` Hook。

非受控标签页会默认选中一个可用项。如果所有项均被禁用，则没有激活的面板。对于只读预览或等待水合的视图，请使用受控的 `value` 和 `onChange` 状态来维持选中项。即使设置 `disabled` 阻止输入，已选中的内容仍保持可读；随后重新启用标签页时会保留该选中项。

如需为单个标签页启用可关闭功能，请在对应项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该标签页的一部分，且当标签页获得焦点时按下 **Delete** 键也会请求关闭。点击关闭按钮不会选中未激活的标签页。`closeDisabled` 可暂停关闭操作，同时保留选择功能；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭行为仅作为请求触发：调用方负责确认和移除逻辑，并在受控模式下负责更新选中项。移除后，焦点会自动移至下一个可用标签页；若关闭的是最后一个标签页，则移至前一个标签页。当所有标签页都被移除后，调用方应将焦点移至新建控件或其他符合逻辑的后续操作。默认情况下，标签页保持不可关闭。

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

使用 `<ScrollSpyProvider>` 包裹内容，用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后通过 `useScrollSpy()` Hook 读取视口中的区块（`activeId`）来驱动你自己的导航。没有一体化封装的 `<ScrollSpy items={…}>` 导航控件：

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

通过 `activeId` 追踪当前处于视口中的区块。用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由发生变化时将窗口滚动回顶部——只需传入路由中的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航切换时重置滚动位置——它不是悬浮的“返回顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨浏览器的原生滚动条样式封装。在精细指针设备上，滚动条滑块在空闲时保持透明，当鼠标悬停在容器上或内部获得键盘焦点时才会显示。显隐状态变化不会改变滚动视口的尺寸。触摸输入和强制颜色（forced-colors）模式下会保留原生控件的可发现性。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可使滑块持续显示。`hideScrollbar` 仍可显式隐藏滚动条同时保留滚动功能。共享的 CSS 基线使嵌套的溢出区域也能具备相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个集成了 react-hook-form 的输入组件**命名空间**——你使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都会通过 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都扩展了 MUI 的 `TextField` 属性，并额外支持：

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验消息会自动流入各个字段（支持 i18n 国际化）；`rules` 可按单个字段覆盖校验规则。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

小型状态/分类标签徽章（并非 HTML 表单的 `<label>`）。可通过 `color` + `variant` 组合实现状态胶囊标签；`StatusLabel` 和 `BooleanLabel` 是内置预设：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立导入入口为 `@omnitron-dev/prism/components/label`。变体支持 `soft`（默认）、`filled`、`outlined` 和 `inverted`。彩色柔和（`soft`）标签在计算对比度时，会基于其半透明填充色与主题 paper 背景表面叠加合成后的颜色进行衡量，而不仅仅针对 paper 背景色本身。它们会选择满足小号文本至少 4.5:1 对比度的色调，必要时使用 Prism 的扩展色调阶梯。这同样适用于具有反转暗色模式色调角色的预设。反转（`inverted`）标签则使用其白色表面进行对比度计算。

颜色始终与主题的 CSS 变量和自定义前缀保持绑定。对于缺少合适色调的普通 MUI 调色板，或仅能在浏览器中解析的品牌色，将回退至语义化文本颜色。可以通过 `sx` 覆盖外观样式；更改表面或文本颜色时，请检查最终的对比度。请配合文字状态使用颜色标识，并在缩放的可视化图表中保持清晰可读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串）——省去你在每个调用处手动接入 `useDebounce` 的麻烦。组件内置清除按钮。`aria-label` 用于独立于占位符为输入框命名；`clearTooltip` 用于设置清除按钮的提示名称。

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

`variant` 支持 `'input'`（默认）或 `'calendar'`；可传入 `translations` 对对话框进行本地化（包括 `loading`、`loadError` 和 `retry`，用于首次打开对话框时按需加载 `@mui/x-date-pickers` 代码包——加载期间 Escape 键和取消按钮保持可用，“应用”按钮会等待字段加载并完成校验，若加载失败则会显示带有重试控件的 `role="alert"` 横幅）。此外还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 键可打开对话框，并在加载期间也能同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于表示“时长”的输入（如 TTL、超时时间）。其值为**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位为秒）。可通过 `labels` 本地化单位字符串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

支持国旗显示与搜索的 ISO 3166 国家/地区下拉选择框。该组件**无内置资源**——由调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析函数）；Prism 不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

其值及变更回调参数均为小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收**预设名称**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而非裸数组：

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

变更会在编辑器事务（transaction）发生时同步派发；应在宿主侧对高开销的持久化或预览操作进行防抖处理，而不是在权威草稿状态中防抖。被禁用的工具栏项会将 `disabled` 直接透传给 `ButtonBase`，从而使不可用命令在 Tab 键导航中被跳过且无法激活；`useToolbarState` 会独立计算 `canUndo` 和 `canRedo`，确保空的撤销栈绝不会禁用重做功能。

当路由不需要语法高亮或编辑功能时，为减小打包体积：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，可获得相同的工具栏预设和纯文本可编辑代码块（保留代码块的语言属性），同时避免打包 lowlight 语法库或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，用于只读展示，无需引入编辑器依赖。

存储格式为 TipTap 的 JSON 文档——在编辑和查看模式之间具有良好的可移植性，便于建立全文搜索索引，且比原始 HTML 更安全。（渲染器的导出名称为 `TipTapRenderer`——注意其中的大写 `T`。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择渲染格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

支持属性：`content`、`compact`、`className`、`sx`、`markdownComponents` 和 `routerLinkComponent`（传入支持路由的 `Link` 组件，可使内部链接保持客户端跳转）。

如果在渲染 Markdown 和经过净化的 HTML 时不需要语法高亮词法规则，请从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（及 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"`，同时省去了 `rehype-highlight`（`content-renderer` 中的 `Markdown` 即在 `MarkdownView` 外层封装了语法高亮功能）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它通过 `triggerKey`（默认为 `'k'` 加上平台 Meta 键）自行管理打开状态——只需传入 `actions` 即可：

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

每个操作项的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题与关键词进行模糊匹配；使用方向键与 Enter 键选择；按 Esc 键关闭。传入 `open` / `onOpenChange` 可切换为受控模式。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

位于管理表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（类型为 `FilterConfig[]`），维护单一的 `values` 对象，并通过一个 `onChange` 回调统一更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还导出用于管理表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`（也可以从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 单独导入 `AdminDataTable`，从 `@omnitron-dev/prism/components/admin-filters/status-chip` 单独导入 `StatusChip`，从而避免将完整的筛选工具栏和图标 barrel 模块打入路由分块）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可本地化行选择复选框及选中状态的无障碍播报。（该模块不导出 `<AdminFilters>`，也没有内置的“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选项会自动伸展以利用剩余空间；下拉选择和范围控件则会在溢出前自动收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围会存储为 `<key>From` 和 `<key>To`；数值范围会存储为 `<key>Min` 和 `<key>Max`。更新日期范围时会在单次 `onChange` 中同时输出起止两端的值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框与日历弹窗；单个 `date-range` 筛选项上的 `placeholder` 会覆盖共享的日期范围占位符。部分填写的范围（包括数值零）均视为已激活状态且支持重置。`onReset` 允许宿主应用恢复其自身的默认值。

## 布局与实用工具 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh" />

侧边面板 — 左侧、右侧、顶部、底部：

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

左侧/右侧停靠时使用 `width`，顶部/底部停靠时使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性支持以下变体：
- `temporary`（默认）— 浮层覆盖显示，点击遮罩层关闭
- `persistent` — 推开页面内容
- `permanent` — 始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容容器（提供一致的区块 `gap` 间距，可选 `fill` 填充）。它**不会**渲染标题/面包屑头部——请在上方组合使用 `<Breadcrumbs>` 与标题，或直接使用布局组件。如需面包屑导航，请使用上文介绍的独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面导航，使用 `DocSectionNav` 展示当前页面内的章节标题导航。为每个页面提供稳定的 ID 和 `href`，使其能够在其他标签页中打开。将当前页面的 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

#### 在激活前恢复当前页面位置 {#sidebar-position}

在静态 Lumen 布局中，`DocSidebar` 会自动为当前页面注册初始化程序。自定义目录索引也可以使用相同的行为。请将其根节点置于可滚动的 `nav` 或 `aside` **内部**，并在服务端与客户端使用稳定的标题和首项 ID。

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

Lumen 为每个文档收集一个初始化程序。它会尊重键盘焦点、侧边栏内的锚点目标以及读者的手动滚动位置。在没有收集型渲染器或被禁用时，服务端 Hook 会返回一个空对象。在禁用脚本的情况下，当前链接仍会保持标记并可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——直接传入 `items` 数组（不存在 `<Accordion.Item>` 子组件）。默认情况下同时仅展开一个面板；传入 `multiple` 可允许同时展开多个面板：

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

条目结构：`{ id, title, subtitle?, content, icon?, disabled? }`。模块同时导出了便捷封装组件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）和 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；没有通用的 `<Animate type="fade-up">` 入场动画封装组件）：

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

内联 SVG 并通过 CSS 遮罩（mask）应用颜色（默认使用 `currentColor`——可传入任意 CSS 颜色，例如通过 `sx` 传入主题令牌）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为每种颜色单独导出副本即可为图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（包含主题模式、布局、配色预设）。将应用包裹在 `<SettingsProvider>` 中，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` Hook 打开它——不存在带有 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支持，并持久化至 localStorage。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更记录时间线（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合多个 `<ChangelogEntry>` 子组件）：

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

## 无障碍访问 — 覆盖整个组件目录 {#accessibility--across-the-catalog}

每个交互式组件均具备：

- **焦点管理** — 在模态框/抽屉中使用 `useFocusTrap`，在关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** — 为菜单、标签页、步骤条、命令面板和灯箱提供完整的键盘导航支持。
- **ARIA 角色** — 提供正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 为纯图标按钮和状态指示器提供 `srOnly` 样式辅助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减少动态效果** — 动画遵循 `prefers-reduced-motion` 系统偏好设置。

按钮 / 输入框 / 选择框继承了 MUI v9 的无障碍基础架构，开箱即符合 WCAG 2.1 AA 标准。

## Refs (React 19) {#refs-react-19}

每个 Prism 组件都通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref`——无需嵌套 **`forwardRef` 包装器**，调用方也无需使用 `React.forwardRef`。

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

暴露命令式句柄的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型——调用端的使用体验完全一致，消费侧无需额外的 `useImperativeHandle` 样板代码。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法仍可向后兼容工作，但在 MUI v9 开发模式下会触发弃用警告——请在维护各个调用方时逐步迁移至 `slotProps={{ input: { … } }}` 等新写法。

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

相同的迁移方式也适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

下方控件请使用组件汇总入口导入。[包索引](../../reference/api-index.mdx)列出了地图与研究编辑器等大型功能的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出组件 {#also-exported}

以下组件从 `@omnitron-dev/prism/components` 导出，但前文未设单独章节。此处列出它们的真实签名而非虚构示例，以说明这些组件的存在。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。在行挂载时测量高度，因此**支持动态行高**，行展开也不会破坏滚动位置。请保持 `getKey` 稳定，并在重新排序时传入新的 `items` 数组，以便缓存的行测量结果在滚动和无关的父组件重渲染中得以保留。当父容器没有固定高度限制时（例如在 Dialog 内），请设置 `maxHeight`（它会应用 `contain: 'content'` 而非 `'strict'`，从而确保自适应高度的视口保持可见）。`onEndReached` 会根据 `loadMoreThreshold` 测量真实滚动距离，每次进入阈值范围时触发一次（当追加的尾部内容仍在阈值范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | styled `div` | 内容渲染器绘制内容的排版根容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [文档导航](#doclayout)，支持可选的紧凑模式侧边栏 |

### 内容展示 {#content}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown`（位于 `content-renderer`）包含语法高亮；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）渲染经过净化的 Markdown + HTML，不加载高亮语法规则 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 无需加载选择器数据集即可从集合中渲染单个表情符号（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态按每个 `native` 字形独立隔离） |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退显示默认图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 置于内容流中而非页面边缘的提示条。表单错误请参阅[表单](./forms.md)中的规范 |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的 Snackbar——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专为 `usePopover()` 构建的弹出层组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出计数的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 图例行组件，可脱离图表单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是主要导航 API，已在上文介绍。组装它们所用的基础部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目能够构建四种预设未涵盖的导航形态。仅在确有此类需求时再使用它们；上述预设已内置完整的无障碍行为支持。

### 其他文档 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立文档页面：[地图](./maps.md)。`Field.*` 输入控件请参阅[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 新增了一条保留源码的 Markdown → 类型化文档 → React 渲染路径。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框（admonitions）、选项卡（tabs）、KaTeX 以及严格模式的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性会保留源码位置。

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

使用 `$...$` / `$$...$$` 编写数学公式，使用 `mermaid` 代码围栏编写图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏引用已注册的微件。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 均采用指令语法。自定义微件是宿主拥有的普通 React 组件，具有显式的版本化 prop 校验。文档源码无法导入 JavaScript、注册组件或授予访问权限。注册表归属于各个文档，而非进程级全局状态。`TipTapRenderer` 还公开了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不受支持的语法结构会保持惰性状态，并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被解释为 Mermaid。TeX 在禁用信任（trust）且带有展开/大小限制的模式下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过净化并作为隔离的 SVG 图像显示，在保留布局样式的同时不会向页面注入由文档控制的 CSS。主动元素和链接会被移除；浏览器的图像边界会禁用脚本和外部资源。主题变更会按顺序串行执行。图表最高居中显示至其自然宽度，在窄屏幕上先缩小至 75% 再出现水平滚动；自定义渲染器可以复用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。在渲染使用显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格标注块（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、带额外冒号的嵌套标注块、字面未匹配的起始标记、位于代码/数学公式/原始 HTML 内部的完整围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的标注块）的内容时，请传入 `sourceProfile="docusaurus"`。对于不受信任或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 以及来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支持 `embeddedMedia="text"`，用于在显示图片描述的同时保持普通链接可点击。源码/AST/块/边限制约束的是可接受的输入规模，**而非执行时间**：Mermaid 会在浏览器主线程上运行。宿主拥有的微件必须独立遵守宿主的无障碍、资源、网络和权限策略。该渲染器仅负责展示，不提供证明检查或特定领域的证明语义。不可变修订版本标识、摘要验证、授权和发布均由宿主负责。未知或失败的块会保留源码，而不会伪装成验证成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个基于 Tiptap/ProseMirror 的面向块的科研文档编辑器，遵循与 `ResearchDocument` 相同的 Markdown、数学公式、图表和微件契约。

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

`initialSource` 按设计仅作初始值使用，而非随每次按键同步的受控字符串。在加载另一个版本或显式解决冲突时，请替换 React 的 `key`。`onChange` 会接收一个同步的不可变 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突和协作均由宿主负责。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免重新渲染整个应用。 |
| `ref` | `getSnapshot()` 与 `focus()`。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 码元为单位的源码长度上限，受研究文档解析器全局限制约束。 |
| `labels`, `previewLabels` | 编辑器控件及共享科研预览的标签。 |
| `widgets` | 显式、作用域受限的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块边栏（默认 `true`）。隐藏时键盘命令仍然可用。 |
| `className`, `sx` | 与主题兼容的外观自定义。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格具有可编辑结构。块级公式、图表、已注册微件以及不受支持的语法会作为原子块保留源码，并带有科研预览和源码对话框。上下文边栏会在悬停或选中的块旁提供插入入口和块菜单。拖动抓手可重新排序；在触控设备上请使用菜单。无需指针设备，按 Ctrl/Command + Alt + Up/Down 即可移动当前块。这三种方式共用基于标识的 ProseMirror 事务，会拒绝过时标识，并在移动段落时保留光标位置。每次离散的块操作都是一个独立的撤销步骤，与相邻的输入操作相互隔离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个边栏；科研内容不会被复制到第二个可编辑的 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换为 `readOnly` 会关闭已打开的编辑对话框并锁定事务命令。不受支持的表格合并单元格以及超出预算的操作会被直接拒绝，而不会静默展平或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected`，并保持对话框打开且保留用户的输入内容。

未触动的块会保留原有的行尾符和语法。经过编辑的受支持块在序列化时会进行 Markdown 转义。这并**不**保证每次编辑后都能实现精确的逐字节保留：HTML 剪贴板传输可能会规范化普通 Markdown。公式原子节点、不透明科研源码以及受支持的格式会被保留。引用式链接、对齐表格和未知结构会保留为源码块，而不会以破坏性的方式近似转换。会话块 ID 不是稳定的发布 ID 或引用 ID；请在应用模型中维护不可变的版本标识和源码定位器。

科研预览会在接近视口时激活。React 不会针对每次事务重新渲染父文档；未变更块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化和结构校验仍具有与文档规模成正比的开销，React 节点视图同样存在开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不作常数时间编辑或任意文档大小保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个面向类型化知识关系的可配置 React Flow 画布。其数据模型独立于 React Flow 节点坐标。关系是一等节点，具有有序、命名的输入和输出出现位置；它不会被展平为互不关联的成对边。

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

该组件不会对关系本身进行认证。由宿主决定它表示引用、假设、推导还是其他关系。在不同角色中重复出现的参与者会被保留，且允许存在环路。输入校验会拒绝重复标识和悬空引用。实体 ID 和关系 ID 拥有独立的命名空间。

| Prop | 用途 |
| ---- | ---- |
| `data` | 包含实体与关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可见实体与关系节点的最大数量；默认为 300。 |
| `labels` | 本地化的控件、提示说明与诊断信息。 |
| `onSelect` | 实体或关系选择事件，包括清除选择。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖动后的视觉坐标变更；不属于语义图变更。 |
| `renderDetails` | 用于展示所选对象的宿主检查器。 |
| `height` | 图谱高度，默认 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间的最小画布空间间距；默认为 8。 |
| `edgeLabelMaxWidth` | 换行前的最大标签宽度，以画布单位计；默认为 240。 |
| `className`, `sx` | 样式定制与主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个符合无障碍标准的全屏工作区，其对话框从可见的图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前选中状态和布局；按 Escape 或点击“收起”可关闭对话框并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图为空间导航提供了替代方式。有界邻域仅在关系及其所有端点同时满足条件时才纳入该关系。UI 会显式报告被省略的关系。大型图谱会先展示一个索引供用户选择邻域；该视图中缺少某条边并不代表不存在该关系。请仅传入已授权的数据：此展示预算并非访问控制、存储限制，也不能替代服务端分页。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个经过测量的放置层。每个有序出现位置都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框，对过长的角色名称进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会有一条虚线引线指向其所属路径的中点。对于测得的几何结构而言，放置结果是确定性的；它并不宣称实现了全局最小布局，也不通过位置来编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放变换的是同一套世界几何坐标。自适应视图控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户当前的视口。所有已纳入的边都会保持挂载状态，从而避免视口裁剪静默丢弃角色或改变其放置位置。`visibleBudget` 仍会限制所纳入的关联投影规模。选择一条连线即可查看其关系以及完整的有序端口列表；可搜索索引依然可作为键盘替代操作方式。使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点位置。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科研编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免了引入第二套不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。对于此类工作负载而言，它们中的任何一个都不会自动更快。所选方案将 Prism 由宿主掌控的 MUI 设计、Markdown 保留以及科学内容渲染统一在同一个契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了设计参考。

React Flow 用于构建可检视的交互式关系图。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)为稳定的节点组件、记忆化投影以及有界视图提供了设计参考。在测量实际规模后，Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作为宿主层级的聚合概览备选方案。当前组件并非不受限制的百万节点画布，也不是语义推理引擎。这两个组件均支持由应用自行管理的标签、数据、策略和扩展注册表；两者都不依赖于特定的领域后端。

Prism 科研编辑器是在开源 Tiptap/ProseMirror 核心之上独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互样式既不是存储格式，也不是证明模型。实时协作、持久块标识、离线草稿、领域特定语义命令和证明检查需要显式的宿主协议，并不隐含于块级控件之中。浏览器验收测试套件涵盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另有独立的 2000 块输入示例用于记录从 beforeinput 到动画帧的耗时；这些数据仅作为本地诊断测量结果，并非线上 INP 指标，也不代表“最快编辑器”的声明。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助函数 | 入口点 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情符号选择器（数据集约 80 kB gz；建议通过其子路径导入以将其作用域限定在特定路由） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 不包含选择器搜索目录的单个表情符号字形渲染器 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 不包含语法高亮规则的已净化 Markdown + HTML 渲染器 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 不含编辑器依赖的只读结构化 TipTap 展示组件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 带有可区分 SVG 形状的无障碍共享范围数值对比表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持焦点保留的无障碍不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 服务端中立的精确十进制与代币金额格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不依赖 React 或 MUI 的服务端中立更新监视器工厂函数 |
| `<Rail>` | `@omnitron-dev/prism/components` | 支持响应式 `itemWidth` 与悬停感知滚动箭头的 CSS 滚动吸附水平项目导轨 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具备区域设置感知的倒计时状态标签，按 `later` → `soon` → `urgent` → `overdue` 过渡并附带 `<time>` 提示框 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 带有保持布局稳定的加载状态的可折叠 `tile`/`banner`/`compact` 广告位插槽 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透隐藏插件与 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需导入组件 {#opt-in-component-imports}

Console 通过专用的包入口点导入其组件。在发布的构建产物中，每个入口都同时包含 JavaScript 代码和类型声明，因此应用无需加载地图或富文本编辑器即可使用导航、反馈和数据表格功能。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件组均可独立导入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（此外还为 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 提供了专用的 `*/styles.css` 样式表子路径）。

使用 `@omnitron-dev/prism/core`（对于无需 `stylis-plugin-rtl` 的固定 LTR 应用，可使用 `@omnitron-dev/prism/core/ltr`）导入 `PrismProvider` 及其核心 Hook；使用 `@omnitron-dev/prism/ui` 导入轻量级 MUI v9 原语和 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 进行布局组合；使用 `@omnitron-dev/prism/state` 管理状态存储；使用 `@omnitron-dev/prism/netron` 处理 RPC 和鉴权守卫；在需要避免客户端 UI 依赖时，可使用服务端中立的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根桶文件（barrel）导出仍然保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 基于组件构建的整页复合组件
- [布局](./layouts.md) — 外壳组件
- [表单](./forms.md) — `<Field>` + 模式驱动的表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题](./theme.md) — 色彩、排版与深色模式
