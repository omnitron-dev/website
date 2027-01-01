---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各微件的逐组件参考。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# 组件目录 {#components-catalog}

选择一个任务，试用示例并打开 **Source code** 查看 TypeScript 代码。
即使禁用 JavaScript，该参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 说明错误或展示进度 | [状态与反馈](#status--feedback) |
| 在不丢失草稿的情况下提供刷新提示 | [更新通知](#update-notices) |
| 展示记录 | [数据展示](#data-display) |
| 在页面间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility) 或 [页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或 [研究工作区](./research.md) |

如需完整的页面区块，请使用 [区块](./blocks.md)。
在集成组件之前，请先检查 [导入方式](#per-component-subpaths) 和 [键盘行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此示例初始处于有效状态。选择 **Show validation error** 可查看
`FormAlert`；该消息仅属于此示例。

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
| `title` | `ReactNode` | — | 粗体首行 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （自动推导） | 覆盖图标（或设为 `false` 以隐藏） |
| `closable` | `boolean` | `false` | 显示关闭按钮 |

**`<FormAlert>`** 是用于展示**内联**表单错误的标准表面——toast/snackbar
则保留用于瞬态后台事件。它默认使用 `severity="error"`；请将消息作为
**children** 传入（不存在 `error` 属性）。可与 `react-hook-form` 配合使用：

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

当新构建到达时保持编辑器挂载。为每个应用创建一个监视器，并在路由之上渲染其通知。
读取器属于你的应用。在此示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，
且 HTML 中包含匹配的 `<meta name="build">`。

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

上述读取器仅比较构建 ID。对于维护场景，请使用受信任的状态端点显式授权或结束保持状态。
在启用阻塞式响应之前，请先确定如何展示每个状态。

| 快照 | 用户看到的内容 | 变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同样也是首次读取前的初始服务器快照。 |
| `scheduled` | 非阻塞公告 | 可选的纪元毫秒时间戳 `checkAt` 会请求再次读取。到达该时间点不会触发保持状态。 |
| `holding` | 带有必填 `title` 的模态框 | 在经过身份验证的维护拒绝后，收到已验证状态或调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开 | 保持期间读取失败或连接断开。此时应提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞通知 | 检测到不同的构建或 Vite 预加载错误。仅凭资源错误无法证明存在更新。 |

`useUpdateMonitor` 会随其组件一同启动并释放观察器。
默认轮询间隔在正常情况下为 60 秒，在阻塞状态下为 5 秒。
读取超时时间为 5 秒。隐藏或离线的标签页会停止轮询，并在返回时重新检查。
仅凭一次读取失败无法解除保持状态。请将表单保持挂载在模态框后方。
按 Escape 键和点击遮罩背景无法关闭该模态框。监视器绝不会刷新标签页或重试用户操作。
要在早期引导模块或与服务端无关的代码中初始化监视器而不引入 React 或 MUI，请从
`@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——
它导出与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，同时将
`useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是
Console 和协作研究工作区使用的支持键盘无障碍访问的通知对话框。打开对话框绝不会自动将项目标记为已读；
宿主需提供经过授权且分页的 `items: NotificationCenterItem[]`、`unreadCount`、
`unreadOnly` 过滤状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

瞬态全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主——在调用
`useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自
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
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` 还公开了 `success` / `error` / `warning` /
`info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置 `defaultDuration`、
`defaultPosition`、`maxSnackbars` 和 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件——请传入 `open` /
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

`onConfirm` 可以是异步的——传入 `loading` 即可在解析期间显示加载指示器。
另外还导出了 `<DeleteDialog>` 预设。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上传入
`mobileSheet`（默认 `false`）——或将 `@omnitron-dev/prism/components/confirm-dialog`
导出的 `mobileDialogSheetSx` 辅助样式应用到自定义 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——
即可在 `sm` 断点以下渲染底部抽屉（最高 `90dvh`，适配安全区域与 `env(keyboard-inset-height)`，
支持内容滚动与操作按钮换行），同时保持桌面端、`fullScreen` 和 `scroll="body"` 行为不变。

对于需要在滚动查看证据时保持标题和决策按钮可见的长篇操作评审，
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

当评审无法安全关闭时，请省略 `onClose`；关闭后焦点会通过 `useOverlayFocusReturn` 返回至触发元素。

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

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（不能是 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载条——典型用途是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 portal 渲染，或通过 `slots.progress` / `slotProps.progress`
覆盖进度指示器。另外还导出了 `SplashScreen`（带品牌的全屏界面）和 `Spinner`（内联）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。对于复合占位符，请使用专用的
`<CardSkeleton>` 和 `<TableSkeleton>` 导出组件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。请在每个可能为空的列表中使用。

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

`illustration` 和 `icon` 均接收 `ReactNode`（没有内置的具名插图）。
`icon` 会渲染在带颜色的圆形容器内；`illustration` 则按原样渲染。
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

捕获同步渲染错误。不会捕获异步或事件处理函数错误——这些错误会交给全局 window 错误处理程序。
省略 `fallback` 即可使用内置错误页面（含开发模式堆栈详情）。

请将路由边界放置在 outlet 周围，并将持久化编辑器保留在其外部。如果新的 `resetKeys`
值导致了故障，边界仅会显示一次 fallback。随后键值发生变化时，会重置已显示的 fallback。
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
（不存在单独的 `<Progress>` 导出——请选择具体的组件。）

`CountdownRing` 会倒计时至指定的**截止时间**（`Date` 或 ISO 字符串），而不是按持续时间倒计时：
即使经历重新挂载或标签页切至后台，它依然准确，而持续时间计时器在这两种情况下都会出错。
`totalMs` 仅用作填充比例的分母——省略该参数时圆环将从满格开始。低于 `warningThresholdMs`
时它会切换为 `warningColor`，超过截止时间后切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填项），以及 `change`（带方向指示的百分比）、`icon`、`color`、`subtitle` 和 `loading`。它扩展自 `Omit<CardProps, 'children'>`，因此 `title` 是一个合法属性——继承自 `Card`——但它表示的是*卡片标题栏*，而不是统计项。如果为磁贴传入 `title` 和 `total`，会渲染出一个标题栏并在下方显示空白统计项，因此传入错误的参数对在初看之下并不显得明显出错。在窄容器中，`StatCard` 使用内联容器查询（`containerType: 'inline-size'`，在提供 `icon` 时为 `containIntrinsicInlineSize: '12rem'`）：文本列会整洁地换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏限制在 `maxWidth: '100%'`，装饰性 `icon` 包装器（`aria-hidden="true"`）在宽度低于 `10rem` 时会自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片标题栏标题 |
| `subheader` | `ReactNode` | — | 卡片标题栏副标题 |
| `headerAction` | `ReactNode` | — | 标题栏右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作行 |
| `disablePadding` | `boolean` | `false` | 去除内容内边距 |

Card 扩展自 MUI 的 `Card`，因此 MUI 属性（`onClick`、`elevation`、`sx` 等）均可直接透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中排列——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；未提供或加载失败时回退为姓名首字母 |
| `name` | `string` | — | 用于生成首字母与 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退显示是**确定性的**——相同的姓名始终生成相同的颜色与首字母，因此即使没有照片也能在视觉上区分不同用户。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标，使用 `<CountBadge>` 辅助组件（带 `count` / `max` 属性）更加顺手；`<StatusDot>` 则用于渲染独立的状态点：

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

`max` 会以 `+` 后缀限制显示上限（如 `99+`）；`variant="dot"` 显示不带数字的彩色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

基础底层表格组件。对于大多数应用表格，推荐优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们增加了筛选、排序、分页和行操作功能。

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

从 Prism 0.4.13 开始，可以在标识每条记录的列上设置 `rowHeader: true`。该列的单元格将成为原生行表头，使屏幕阅读器在读取其他列的度量值时能够识别对应的记录。
该组件还支持 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 为当前页上的每个分组渲染一个带标签的 `<tbody>`，其中不可选的 `data-group-header` 行在 `TableViewport` 方向键导航时会被跳过，并且不计入分页计数，同时在行回调中保留原始页内索引）以及 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用有界且支持键盘聚焦的 `TableViewport`，并提供可本地化的 `scrollLabel`。分页控件保留在滚动区域外部，并随容器宽度自适应；`maxHeight` 用于限制行数。粘性表头单元格使用不透明的主题表面色。当带有 `onRowClick` 的行本身获得焦点时，可响应 Enter 键和空格键；来自嵌套控件的键盘事件则保留其原有行为。

可通过 `TableColumn.minWidth` 或表格的 `sx` 确保列宽可读。`AdminDataTable` 支持为表格设置 `minWidth` 以及为各列设置 `ColumnDef.minWidth`。对于组合式 MUI 表格，可以直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页保留在 `TableViewport` 外部。它仅提供滚动区域，不提供行数据、排序或第二套分页实现。

对于需要屏幕阅读器用户和明眼读者在可视化标记之外同时获取精确数值的共享量程数值比较场景，`@omnitron-dev/prism/components/table`（亦从 `@omnitron-dev/prism/components` 及根入口重新导出）导出了 `ComparisonScale`（含 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 渲染一个原生的 `<table>`，包含行表头、装饰性 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值。每一行使用四种不同标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 渲染在量程起点，`null` 渲染 `missingLabel`（默认为 `'—'`）且不显示标记；无效边界、重复 ID、不支持的形状或越界值都会抛出 `RangeError`。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh" />

带有主题感知默认配置的 ApexCharts 封装组件。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题默认值（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传入原始 ApexCharts 选项——这样可以保持主题风格一致。

独立的 `components/chart` 入口可将图表排除在应用的主组件桶文件之外。绘图库按需懒加载。数值类型的高度会在加载期间预留图表空间；该包装器可在 flex/grid 工作区中自适应收缩。提示框和图例会继承当前激活的主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会禁用动画。

对于运维时序图，请使用直线、明确的单位以及本地/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间，而顶层 `number[]` 仍作为数值数组用于饼图/环形图）。缺失采样点请使用 `null`（`y: null`）；不要用零替代或连接过长的断点。请提供无障碍名称（`role="img"`、`aria-label`），并在精确数值很重要的场景下提供表格替代方案。选择控件应作为图表面板外部的常规可键盘操作按钮。`ChartLegends` 会对过长标签自动换行。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

轮播项作为 **children** 传入（而非 `slides` 数组属性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` (slides) | — |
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

使用 `useLightbox` 管理打开/索引状态，然后将 `getLightboxProps()` 展开传入 `<Lightbox>`（该组件接收 `slides` 数组）。没有 `controller` 属性：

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

在本地 GeoJSON 图层上选择点位、平移地图或清除选择。该示例使用打包好的地图 Worker 及其自带数据运行。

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

新增特性：通过 `ratio` 实现宽高比容器（无布局偏移）、出错时回退（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在显示 `fallback` 或 `src`/`srcSet` 为空时也会渲染）、默认懒加载（可通过 `disableLazy` 禁用），以及可选的加载占位符 `placeholder`。（属性名为 `ratio`——而非 `aspectRatio`。）当图像源（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）更新时，会推进内部渲染代次（render generation），同步重新挂载底层 `<img>` 并忽略被取代请求的过期 `onLoad`/`onError` 回调，从而避免在快速 `A → B → A` 切换时出现旧像素闪烁。

对于交互式头像或横幅上传/更换区域，可从 `@omnitron-dev/prism/components/image` 导入 `<ImageAction>`（与 `Image` 和 `ImageWithDefault` 一同导出）：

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

`ImageAction` 将 `<Image>` 封装在单个无障碍 `ButtonBase` 中，并带有居中的 `CameraIcon`（支持 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；请将任何移除操作保留为同级按钮，而不是嵌套在交互元素内部。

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

每个标签对象为 `{ id, name, slug, postCount, … }`；标签云会按 `postCount` 成比例调整标签字号。`variant="list"` 则改为渲染排序列表。`onTagClick` 会接收到完整的标签对象。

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
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` |

传入 `linkComponent`（例如 react-router 的 `Link`）以保持面包屑链接在客户端进行导航。为上级节点提供真实的目标地址，当前页面则留空不传 `href`。当前页面会通过 `aria-current="page"` 进行无障碍播报。返回链接、面包屑项及折叠的溢出链接均强制保证至少 `24 × 24` px 的可交互目标尺寸。本站已包含 Prism 的相关修正，确保在完成水合（hydration）前，两个层级在当前主题下均保持清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器配合使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并通过 `useMenu` hook 控制打开与锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

菜单项结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。同时还导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层导航站点的多列下拉菜单。采用配置驱动——传入 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可使用 `MegaMenu`（自动适配），或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑型卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定列数 `columns`）：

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

侧边栏导航构建器。`<DashboardLayout>` 在内部使用了该组件，你也可以独立使用：

由 `data` 属性驱动——它是一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会自动从路由推导）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 为显式的布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。向其传入来自路由器的当前 `pathname`（以及可选的 `search`）；当这些值发生变化时进度条会完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免在快速切换时产生闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 采用配置驱动——传入 `steps` 数组（没有单独的 `<Step>` 组件）：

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

默认为水平布局；传入 `orientation="vertical"` 可设为侧边垂直步骤条。`StepperActions` + `useStepper` 封装了下一步/上一步/重置的逻辑连接。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入由 `{ value, label, content }` 组成的 `tabs` 数组，也可以组合 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏并渲染当前激活的面板。`onChange` 会直接接收新的值。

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

当需要在组件外部管理激活值状态时，可以使用 `useTabs` hook。

非受控选项卡会选中一个可用项。如果所有项均被禁用，则没有激活的面板。对于受控选项卡，若 `value` 缺失或对应项被禁用，所有内联面板同样会处于未激活状态。对于只读预览或等待水合的视图，请将选中状态保存在受控的 `value` 和 `onChange` 状态中，并在禁用的选项卡栏外部（或通过外部 `panelId`）渲染初始内容；随后启用选项卡时会激活该选中项。当省略 `content` 时，可在 `TabItem` 上传入 `panelId` 将选项卡链接到外部面板；设置 `compactBelow`（`Breakpoint | number`）可通过 `ResizeObserver` 测量选项卡栏的 flex 插槽宽度（不含 `action`），并在低于该阈值时切换为 `NativeSelect`——在模式切换时平滑转移焦点、保留选中状态而不触发 `onChange`，并将面板角色切换为 `role="region"`（可关闭的选项卡在所有宽度下均保持为选项卡）。

如需单独可关闭的选项卡，请在每一项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该选项卡的一部分，当选项卡获得焦点时，按 **Delete** 键可请求关闭。点击关闭按钮不会选中未激活的选项卡。`closeDisabled` 会暂停关闭操作，同时保留选中功能；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭操作仅作为请求：调用方负责确认、移除，以及在受控模式下更新选中状态。移除后，焦点会移动到下一个可用选项卡；当关闭最后一个选项卡时，焦点会移动到前一个选项卡。当所有选项卡都被移除时，调用方应将焦点移至创建控件或其他合理的后续操作上。默认选项卡保持不可关闭。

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

用 `<ScrollSpyProvider>` 包裹内容，使用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后从 `useScrollSpy()` hook 读取当前位于视口内的章节（`activeId`）以驱动你自己的导航。没有一体化的 `<ScrollSpy items={…}>` 导航小部件：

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

通过 `activeId` 追踪当前处于视口内的章节。常用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由发生变化时将窗口滚动回顶部——传入来自路由器的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此组件用于在导航时重置滚动位置——它不是悬浮的“回到顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

原生滚动的跨浏览器样式。在精细指针设备上，滚动条滑块在空闲时呈透明状态，当鼠标悬停在容器上或内部获得键盘焦点时才会显示。可见性的变化不会改变滚动视口的尺寸。触摸输入和强制颜色（forced-colors）模式下会保持原生控件可见。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可使滑块持续显示。`hideScrollbar` 仍可显式隐藏滚动条，同时保留滚动功能。共享 CSS 基线使嵌套的溢出区域具有相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个与 react-hook-form 集成的输入组件**命名空间**——你需要使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都扩展了 MUI 的 `TextField` 属性，并新增以下属性：

| 属性 | 类型 | 说明 |
| ---- | ---- | ---- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验消息会自动传入各个字段（支持 i18n）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

一个用于展示状态/分类的小型标签（非 HTML 表单中的 `<label>`）。通过 `color` + `variant` 来呈现状态药丸标签；内置预设包括 `StatusLabel` 和 `BooleanLabel`：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。支持 `soft`（默认）、`filled`、`outlined` 和 `inverted` 四种变体。带颜色的 `soft` 标签在计算对比度时，会基于其半透明填充叠加在主题 paper 表面后的合成颜色，而非仅基于 paper 本身的颜色。它们会选择小号文本至少达到 4.5:1 对比度的色调，并在必要时使用 Prism 的扩展色调阶梯。这同样适用于在深色模式下色调角色反转的预设。`inverted` 标签则使用其白色表面进行比较。

颜色始终绑定到主题的 CSS 变量及自定义前缀。对于没有合适色调的普通 MUI 调色板，或仅能由浏览器解析的品牌颜色，会回退到语义化文本颜色。可以使用 `sx` 覆盖外观；更改表面颜色或文本颜色时，请检查最终的对比度。除了颜色之外，还应保留文字状态说明，并在缩放的可视化组件中使用清晰可读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串参数）——省去了在每个调用点手动接入 `useDebounce` 的麻烦。组件内置了清除按钮。`aria-label` 用于独立于占位符为输入框命名；`clearTooltip` 用于为清除按钮命名。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是一个由 `useDateRangePicker` hook 驱动的对话框——只需将该 hook 的返回值展开传入即可（日期为 Day.js 值）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可对对话框进行本地化（包括用于首次打开对话框时按需加载 `@mui/x-date-pickers` bundle 的 `loading`、`loadError` 和 `retry`——加载期间 Escape 和取消按钮保持可用，应用按钮会等待字段加载并校验完成后生效，加载失败时会显示带有重试控件的 `role="alert"` 横幅）。此外还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 可打开对话框，且即使在加载过程中也会同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于输入“时长”（如 TTL、超时时间）。其值为**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位为秒）。传入 `labels` 可本地化时间单位字符串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗图标与搜索功能的 ISO 3166 国家/地区下拉选择器。该组件**不附带任何静态资源**——由使用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析函数）；Prism 本身不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

组件的值及变更回调均为小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收一个**预设值**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而不是裸数组：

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

内容变更会在编辑器事务触发时同步传递；对于开销较大的持久化或预览操作，请在宿主侧进行防抖处理，而不是对权威草稿做防抖。禁用的工具栏项会将 `disabled` 直接透传给 `ButtonBase`，因此不可用的命令在 Tab 导航中会被跳过且无法被激活；`useToolbarState` 会独立评估 `canUndo` 和 `canRedo`，因此撤销栈为空时绝不会禁用重做操作。

当路由不需要语法高亮或编辑功能时，可以按以下方式减小打包体积：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，可获得相同的工具栏预设和纯文本可编辑代码块（保留代码块语言属性），而无需打包 lowlight 语法高亮库或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，用于只读展示，无需引入编辑器依赖。

存储格式为 TipTap 的 JSON 文档——在编辑和查看视图间具有良好的可移植性、便于全文检索建索引，且比原始 HTML 更安全。（渲染器导出名称为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入支持路由的 `Link` 组件以保持内部链接在客户端跳转）。

在无需语法高亮语法库的情况下渲染 Markdown 和经过净化的 HTML 时，请从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（附带 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"` 和可选的 `math`（配合 `@omnitron-dev/prism/components/research/styles.css` 懒加载 KaTeX，用于渲染 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 以及围栏 `math`/`latex`/`tex` 代码块，同时会保护诸如 `\$5` 之类的货币金额并在剪贴板复制时保留干净的 TeX 源码），且省略了 `rehype-highlight`（`content-renderer` 中的 `Markdown` 对 `MarkdownView` 进行了封装以支持语法高亮，并共享相同的 `math` 属性）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它会通过 `triggerKey`（默认为 `'k'` + 平台元键）自行管理打开状态——只需传入 `actions` 即可：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按 title + keywords 模糊匹配；支持方向键导航 + Enter 确认；按 Esc 关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

用于管理后台表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（`FilterConfig[]`）、维护单个 `values` 对象，并通过单一的 `onChange` 进行更新：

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

每个筛选器配置为 `{ key, type, label, options?, … }`。该模块还导出了用于管理后台表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`（也可以从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 单独导入 `AdminDataTable`，从 `@omnitron-dev/prism/components/admin-filters/status-chip` 单独导入 `StatusChip`，从而避免将完整的筛选工具栏和图标 barrel 引入路由 chunk）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可对行选择复选框和选中数量播报进行本地化。（不存在 `<AdminFilters>` 导出，也没有内置的“另存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选器会自动扩展以利用多余空间；选择框和范围控件会在发生溢出前优先收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围会存储为 `<key>From` 和 `<key>To`；数值范围会存储为 `<key>Min` 和 `<key>Max`。更新日期范围时会在单次 `onChange` 中同时发出起止两端的值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框与日历弹出层；在单个 `date-range` 条目上设置 `placeholder` 会覆盖共享的日期范围占位符。部分范围（包括数值零）也会被视为处于激活状态并可被重置。`onReset` 允许宿主恢复其自身的默认值。

## 布局与工具 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh" />

侧边栏面板 —— 左侧、右侧、顶部、底部：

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

左/右锚点请使用 `width`，顶/底锚点请使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性指定变体：
- `temporary`（默认）—— 覆盖在内容之上，点击遮罩层关闭
- `persistent` —— 推移内容
- `permanent` —— 始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包装器（提供一致的区块 `gap` 间距以及可选的 `fill`）。它**不会**渲染标题/面包屑头部 —— 请在其上方组合使用 `<Breadcrumbs>` 与标题，或使用布局组件。如需面包屑导航，请使用（前文介绍的）独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面导航，使用 `DocSectionNav` 展示当前页面内的标题导航。为每个页面分配稳定的 ID 和 `href`，以便能在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

在使用静态 Lumen 布局时，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同的行为。将其根节点置于可滚动的 `nav` 或 `aside` **内部**，并在服务端与客户端使用稳定的标题和首项 ID。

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

Lumen 每个文档收集一个初始化器。它会尊重键盘焦点、侧边栏内的锚点目标以及读者的手动滚动。在没有收集渲染器或禁用时，服务端 Hook 会返回空对象。在禁用脚本的情况下，当前链接仍会保持标记状态且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动 —— 请传入 `items` 数组（不存在 `<Accordion.Item>` 子组件）。默认仅允许单个面板展开；传入 `multiple` 可允许同时展开多个面板：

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

条目结构为：`{ id, title, subtitle?, content, icon?, disabled? }`。同时还导出了便捷包装组件 `<SimpleAccordion>`，它会在 `AccordionSummary` 上分配基于 `useId()` 的确定性 `id` 和 `aria-controls`，并在 SSR 与水合（hydration）过程中保持外部深链接 `id` 完整不变。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider，不存在通用的 `<Animate type="fade-up">` 入场动画包装器）：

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

内联 SVG 并通过 CSS 遮罩（mask）应用颜色（默认使用 `currentColor` —— 可传入任意 CSS 颜色，例如通过 `sx` 传入主题 Token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

无需为每种颜色单独导出图标副本即可为图标着色。

### 设置抽屉 —— `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（包含主题模式、布局、配色预设）。将应用包裹在 `<SettingsProvider>` 中，挂载一次 `<SettingsDrawer>`，然后通过 `useSettingsDrawer` Hook 打开它 —— 不存在带有 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）管理，并持久化至 localStorage。在 `<SettingsDrawer>` 上传入 `labels`（包括 `title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），即可本地化抽屉标题（已关联至 paper 的 `aria-labelledby`）、面板控件及主题模式名称。

### 更新日志 —— `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更信息流（不存在单一的 `<Changelog>` 组件 —— 请由 `<ChangelogEntry>` 子组件组合构成 `<ChangelogTimeline>`）：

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

## 无障碍访问 —— 覆盖整个组件目录 {#accessibility--across-the-catalog}

所有交互式组件均具备：

- **焦点管理** —— 模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** —— 菜单、标签页、步骤条、命令面板、灯箱均支持完整的键盘导航。
- **ARIA 角色** —— 提供准确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** —— 为纯图标按钮和状态指示器提供 `srOnly` 样式辅助函数、`SkipLink` 及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果** —— 动画遵循 `prefers-reduced-motion` 系统设置。

按钮、输入框和选择器继承了 MUI v9 的无障碍基础能力，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都通过标准 `ref` 属性暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref` —— 无需经过任何 **`forwardRef` 包装器**，调用方也无需使用 `React.forwardRef`。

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

暴露命令式句柄（imperative handle）的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型 —— 调用方式保持一致，调用方无需繁琐的 `useImperativeHandle` 样板代码。

## MUI v9 插槽属性（slotProps） {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧版 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法为保持向后兼容仍可工作，但在 MUI v9 开发模式下会发出弃用警告 —— 请在修改各调用处时迁移至 `slotProps={{ input: { … } }}` 等新写法。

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

同样的迁移方式适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

下方控件请通过组件聚合入口（barrel）导入。[包索引](../../reference/api-index.mdx)中列出了地图、研究编辑器等大型功能的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其它导出项 {#also-exported}

以下内容由 `@omnitron-dev/prism/components` 导出，但前文未单独列出条目。此处按其真实签名列出，未虚构示例 —— 旨在明确说明它们的存在。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 封装的虚拟化列表。在行挂载时测量高度，因此**支持可变行高**，展开单行也不会破坏滚动。请保持 `getKey` 稳定，并在重新排序时传入新的 `items` 数组，使缓存的行测量结果在滚动及无关父组件重渲染时得以保留。当父容器未限制高度时（例如在 Dialog 内部），请设置 `maxHeight`（应用 `contain: 'content'` 而非 `'strict'`，以确保自适应高度的视口保持可见）。`onEndReached` 根据 `loadMoreThreshold` 测量实际滚动距离，每次达到阈值时触发一次（当追加的尾部内容仍处于阈值范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | 样式化 `div` | 内容渲染器绘制内容所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带有可选紧凑导航栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位于 `content-renderer`）包含语法高亮功能；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）渲染经过净化的 Markdown + HTML，不包含高亮语法库；两者均支持传入 `math` 以懒加载 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 无需加载选择器数据集即可渲染单个指定集合的 Emoji（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态按每个 `native` 字形独立隔离） |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退显示默认图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 内嵌于文档流中的提示框，而非显示在页面边缘。关于表单错误的规范，请参阅[表单](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的消息条（Snackbar）—— 适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专为 `usePopover()` 打造的弹出框（Popover） |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出计数显示的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可脱离图表单独使用的图例行 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是主要的导航 API，前文已做介绍。它们所组装使用的基础部件 —— `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` —— 也已导出，以便项目在四种预设之外构建自定义导航形态。仅在确有需要时再使用这些内部组件；上述预设组件已内置完整的无障碍访问行为。

### 其它页面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立文档页面：[地图](./maps.md)。`Field.*` 表单输入组件请参阅[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 添加了保留源码的 Markdown → 类型化文档 → React 渲染路径（并导出了独立的 `ResearchDiagram`，支持通过 `embeddedMedia?: 'inline' | 'text'` 在加载 Mermaid 之前接收纯文本流程图，同时将非 Mermaid 引擎保留为源码块）。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框、选项卡、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 返回文档树、标题大纲和诊断信息；节点属性保留源码位置。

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

使用 `$...$` / `$$...$$` 表示数学公式，使用 `mermaid` 代码围栏表示图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏表示已注册的微件。`:::note`、`:::warning` 以及嵌套了 `:::tab{label="..."}` 的 `:::tabs` 使用指令语法。自定义微件是普通的宿主自有 React 组件，带有显式的版本化 prop 校验。源码无法导入 JavaScript、注册组件或授予访问权限。注册表归属于每个文档，而非进程级全局状态。`TipTapRenderer` 还公开了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不支持的语法结构会保持惰性，并附带源码诊断信息。不支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式且受展开和大小限制的情况下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过净化处理并作为隔离的 SVG 图像显示，从而在不向页面注入文档控制 CSS 的前提下保留布局样式。活动元素和链接会被移除；浏览器图像边界会禁用脚本和外部资源。主题变更会串行化处理。图表在不超过其固有宽度的范围内居中显示，在窄屏幕上先缩小至 75% 再允许横向滚动；自定义渲染器可以复用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。在渲染包含显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、使用额外冒号的嵌套提示框、按字面量保留的未匹配起始符、位于代码/数学公式/原始 HTML 内部的完整围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框）的内容时，请传入 `sourceProfile="docusaurus"`。对于不可信或私有消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 和来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支持 `embeddedMedia="text"`，用于在保持普通链接可点击的同时仅以文本形式显示图像描述。源码/AST/块/边数量限制约束的是可接受的输入规模，**而非执行时间**：Mermaid 运行在浏览器主线程上。宿主自有的微件必须独立遵守宿主的可访问性、资源、网络和权限策略。该渲染器仅负责展示，不提供证明检查或特定领域的证明语义。不可变修订版本标识、摘要校验、授权和发布均由宿主负责。未知或失败的块会保留源码，而不会伪装成验证成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个基于 Tiptap/ProseMirror 的面向块的科学编辑器，采用与 `ResearchDocument` 相同的 Markdown、数学公式、图表和微件契约。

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

`initialSource` 仅作为初始值，而非随每次按键受控更新的字符串。当加载另一个版本或显式解决冲突时，请替换 React `key`。`onChange` 会同步接收一个不可变的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而不是内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突处理和协同编辑均由宿主负责。

| 属性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免重渲染整个应用。 |
| `ref` | 提供 `getSnapshot()` 和 `focus()`。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 码元计的源码长度上限，受研究解析器全局上限的约束。 |
| `labels`, `previewLabels` | 编辑器控件及共享科学预览的标签文本。 |
| `widgets` | 显式、作用域隔离的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块边栏控件（默认为 `true`）。隐藏时键盘命令依然可用。 |
| `className`, `sx` | 兼容主题的展示层样式自定义。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格具有可编辑结构。块级公式、图表、已注册微件以及不支持的语法会作为原子块保留源码，并提供科学预览和源码对话框。上下文边栏控件会在悬停或选中的块处提供插入入口和块菜单。拖动手柄可重新排序；在触控设备上可使用块菜单。使用 Ctrl/Command + Alt + 上/下方向键无需指针设备即可移动当前块。这三种操作路径共用基于标识的 ProseMirror 事务，会拒绝过期的标识，并在移动段落时保留其中的光标位置。每个离散的块操作都是一个独立的撤销步骤，与相邻的输入操作分开记录。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个边栏控件；科学内容不会被复制到第二个可编辑的 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换到 `readOnly` 会关闭已打开的编辑对话框并锁定事务命令。不支持的表格跨行/跨列和超出预算限制的操作会被拒绝，而不会被静默展平或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会抛出 `source_rejected` 并保持对话框打开，同时完整保留用户输入。

未修改的块会保留原始换行符和语法。经过编辑的受支持块会使用 Markdown 转义规则进行序列化。这**并不**保证每次编辑后都能逐字节完全保留原样：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子、不透明科学源码及受支持的格式均会保留。引用式链接、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 并非稳定的发布或引用 ID；请在应用数据模型中自行维护不可变的版本标识和源码定位器。

科学预览会在接近视口时激活。React 不会在每次事务时重渲染父文档；未变更块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，且 React 节点视图也有一定开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不提供常数时间编辑或任意文档大小的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个用于类型化知识关系的可配置 React Flow 画布。其数据模型独立于 React Flow 节点坐标。关系是一等节点，包含有序且命名的输入和输出出现项，不会被展平为互不关联的成对边。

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

该组件不对关系本身进行认证。关系代表引用、假设、推导还是其他含义，均由宿主决定。担任不同角色的重复参与者会被保留，且允许存在环路。输入校验会拒绝重复的标识和悬空引用。实体 ID 和关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ------- |
| `data` | 包含实体和关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见的实体与关系节点总数；默认为 300。 |
| `labels` | 本地化的控件、操作说明和诊断信息文本。 |
| `onSelect` | 实体或关系的选中回调，包括取消选中。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖动后的视觉坐标变更；不属于语义图变更。 |
| `renderDetails` | 宿主提供的选中对象详情检查器。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 经测量后的角色标签与节点之间的最小画布空间间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度（以画布单位计）；默认为 240。 |
| `className`, `sx` | 样式及主题集成。 |

可搜索索引和图谱视图共享选中状态。展开控件会打开一个符合无障碍标准的全屏工作区，其对话框从可见的图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前选中状态和布局；按 Escape 或点击“收起”会关闭对话框，并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图提供了空间导航之外的替代方式。有界邻域仅当关系的所有端点都包含在内时才会纳入该关系。UI 会显式报告被省略的关系。大型图谱会先展示一个索引供用户选择邻域；该视图中未显示的边并不意味着不存在该关系。请仅传入经过授权的数据：此展示预算并非访问控制、存储限制或服务端分页的替代品。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共用同一个经测量的放置层。每个有序出现项都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框，对过长的角色名称进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会带有一条指向其自身路径中点的虚线引导线。这种放置方式对于测得的几何形状是确定性的；它既不声称实现了全局最小化布局，也不通过位置来编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放变换作用于同一套世界坐标系几何体。自适应视图控件会将超出节点边界的标签也纳入范围；后续编辑会保留用户当前的视口。所有已纳入的边都会保持挂载状态，从而确保视口裁剪不会静默丢弃角色或改变其放置位置。`visibleBudget` 仍然限制已纳入的关联投影规模。选中一条连线可查看其对应的关系以及完整的有序端口列表；可搜索索引仍作为键盘操作替代方案。请使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科研编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免了引入第二套不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。对于此类工作负载而言，没有任何方案是天然更快的。我们选择的路径将 Prism 由宿主控制的 MUI 设计、Markdown 原样保留以及科学渲染统一在同一套契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅与隔离的 React 渲染提供了设计依据。

可检视的交互式关系图采用 React Flow 实现。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化投影以及有界视图的设计。在评估实际规模后，宿主应用仍可选择 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器来呈现聚合概览。当前组件并非无限制的百万级节点画布，也不是语义推理引擎。这两个组件均支持由应用自行定义标签、数据、策略与扩展注册表，且都不依赖特定的领域后端。

Prism 研究编辑器是在开放的 Tiptap/ProseMirror 核心之上独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久化的块标识、离线草稿、领域特定的语义命令以及证明校验均需要显式的宿主协议支持，并不由块级控件本身隐含提供。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另一项 2000 个块的输入采样记录了从 beforeinput 到动画帧的耗时；这些仅作为本地诊断测量指标，并非现网 INP 指标，也不代表“最快编辑器”的声明。

### 其他导出的组件 {#additional-exported-components}

| 组件 / 辅助函数 | 入口点 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的 Emoji 选择器（数据集压缩后约 80 kB；通过该子路径按需导入以将其作用域限制在特定路由内） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 单个 Emoji 字形渲染器，不包含选择器的搜索目录数据 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 Markdown + HTML 渲染器，不包含语法高亮词法规则（支持 `math` 以懒加载 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定宽高比图片以及无障碍头像/横幅操作按钮（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 独立的文件上传表单字段，不引入日期/时间选择器或编辑器构建包 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 适用于 `sm` 断点以下、配合 `<Dialog scroll="paper">` 使用的可复用移动端底部抽屉样式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 按需启用的 Chip 样式辅助函数，用于在长标签无空格时自动换行，同时保持图标和删除按钮不被压缩 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 独立的 Mermaid 图表块，支持 `embeddedMedia="text"` 文本流程图白名单 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 围绕 MapLibre 控件按优先级排列的无重叠地图标注布局函数 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 只读的结构化 TipTap 文档展示组件，无需编辑器依赖 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 带区分度 SVG 形状的无障碍共享刻度数值对比表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具备焦点保持能力的无障碍不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 与服务端无关的精确小数及代币金额格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 与服务端无关的更新监视器工厂函数，不依赖 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 基于 CSS 滚动吸附的横向项目轨道，支持响应式 `itemWidth` 与悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 感知区域设置的倒计时状态标签，按 `later` → `soon` → `urgent` → `overdue` 渐变并附带 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 投放展位组件，加载状态可保持布局稳定 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴状态管理 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透折叠插件与 HTML↔Markdown 双向转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需导入组件 {#opt-in-component-imports}

Console 通过专用的包入口点导入组件。每个入口点在发布构建产物中均同时包含 JavaScript 代码与类型声明文件，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈提示以及数据表格。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（以及针对 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 的专用 `*/styles.css` 样式表子路径）。

使用 `@omnitron-dev/prism/core`（对于无需 `stylis-plugin-rtl` 的固定从左到右布局应用，可使用 `@omnitron-dev/prism/core/ltr`）导入 `PrismProvider` 及其核心 Hooks；使用 `@omnitron-dev/prism/ui` 导入轻量级 MUI v9 原语和 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 进行布局组合；使用 `@omnitron-dev/prism/state` 导入状态存储；使用 `@omnitron-dev/prism/netron` 导入 RPC 与认证守卫；并在需要避免客户端 UI 依赖时使用与服务端无关的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根入口（root barrel）仍然保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块（Blocks）](./blocks.md) — 由组件构建的整页组合模块
- [布局（Layouts）](./layouts.md) — 外壳框架组件
- [表单（Forms）](./forms.md) — `<Field>` 与模式驱动表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hooks
- [主题（Theme）](./theme.md) — 配色、排版与深色模式
