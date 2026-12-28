---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各组件的逐项参考指南。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# 组件目录 {#components-catalog}

选择一个任务，试用示例并打开 **源代码（Source code）** 查看对应的 TypeScript 代码。
即使禁用 JavaScript，本参考文档仍可正常浏览。

| 任务 | 前往 |
| --- | --- |
| 说明错误或展示进度 | [状态与反馈](#status--feedback) |
| 提供不丢失草稿的重新加载提示 | [更新通知](#update-notices) |
| 展示记录数据 | [数据展示](#data-display) |
| 在界面间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面布局 | [布局工具](#layout--utility) 或 [页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或 [研究工作区](./research.md) |

如需完整的界面区块，请使用 [区块（blocks）](./blocks.md)。
集成组件前，请先查阅 [导入方式](#per-component-subpaths) 与 [键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此示例初始处于有效状态。选择 **Show validation error（显示验证错误）** 以查看
`FormAlert` 的效果；该提示消息仅属于此示例。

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

| 属性（Prop） | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制图标与颜色 |
| `title` | `ReactNode` | — | 粗体首行标题 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉样式权重 |
| `icon` | `ReactNode \| false` | （派生） | 自定义图标（设为 `false` 则隐藏） |
| `closable` | `boolean` | `false` | 是否显示关闭按钮 |

**`<FormAlert>`** 是用于展示**行内**表单错误的标准组件——toast/snackbar 仅保留给瞬态后台事件使用。它默认使用 `severity="error"`；请将错误消息作为 **children** 传入（不存在 `error` 属性）。与 `react-hook-form` 搭配使用：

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

当新构建到达时，应保持编辑器处于挂载状态。每个应用创建一个监听器，并将其通知渲染在路由器上方。读取器（reader）归属于你的应用。在此示例中，服务端在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含与之匹配的 `<meta name="build">`。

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

上述读取器仅比较构建 ID。对于维护场景，请使用可信的状态端点来显式授权或结束阻塞保持（hold）。在启用阻塞式响应前，请先确定每种状态的展示方式。

| 快照（Snapshot） | 用户看到的内容 | 变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞式公告 | 可选的 `checkAt`（Unix 毫秒时间戳）会请求再次读取；到达该时间点本身不会触发阻塞保持。 |
| `holding` | 带有必填 `title` 的模态框 | 经过验证的状态，或在经过认证的维护拒绝响应之后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开状态 | 处于阻塞保持期间读取失败或连接中断；此时可提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞通知 | 检测到不同的构建版本或 Vite 预加载错误；仅凭资源错误无法证明存在更新。 |

`useUpdateMonitor` 会随其所属组件一同启动并释放观察器。正常情况下默认轮询间隔为 60 秒，处于阻塞状态时为 5 秒。读取请求在 5 秒后超时。隐藏或离线的标签页会停止轮询，并在恢复可见或重新联网时再次检查。仅凭一次读取失败无法清除阻塞保持。请让表单保持挂载于模态框之后。按 Escape 键或点击遮罩层无法关闭该模态框。监听器绝不会自动重新加载标签页或重试用户操作。参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是一个支持键盘无障碍访问的通知对话框，供 Console 及协作研究工作区使用。打开该对话框绝不会自动将条目标记为已读；宿主应用需提供经授权且分页的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态，以及 `onOpenItem`、`onMarkRead` 和可选的 `onMarkAllRead` 回调。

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

瞬态全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主容器——在调用 `useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹你的应用：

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

| 属性（Prop） | 类型 | 默认值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 还提供了 `success` / `error` / `warning` / `info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置 `defaultDuration`、`defaultPosition`、`maxSnackbars` 与 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件——请传入 `open` / `onClose` / `onConfirm`（没有 `useConfirmDialog` Hook）：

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

`onConfirm` 可以是异步函数——传入 `loading` 即可在其执行完成前显示加载指示器。此外还导出了 `<DeleteDialog>` 预设组件。

对于在滚动查看证据期间标题与决策按钮必须保持可见的长篇运维审核场景，`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当审核无法安全关闭时请省略 `onClose`；退出后焦点会通过 `useOverlayFocusReturn` 返回触发元素。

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

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（不要使用 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载进度条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。此外还导出了 `SplashScreen`（带品牌标识的全屏加载页）与 `Spinner`（行内加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。对于复合占位符，请使用专门导出的 `<CardSkeleton>` 和 `<TableSkeleton>`。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。建议用于所有可能为空的列表。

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

`illustration` 和 `icon` 均接收 `ReactNode`（没有内置的具名插图）。`icon` 会渲染在一个圆形彩色容器内；`illustration` 则按原样渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh" />

`fallback` 接收单个 `FallbackProps` 对象（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）：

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

捕获同步渲染错误，但不捕获异步错误或事件处理函数中的错误——这些错误会交由全局 window 错误处理器处理。省略 `fallback` 可使用内置错误界面（在开发模式下包含堆栈详情）。

请将路由错误边界放置在 outlet 周围，并将持久化的编辑器保留在其外部。如果新的 `resetKeys` 值导致了错误，该边界只会展示一次 fallback；随后 keys 再次发生变化时，才会重置已经显示的 fallback。这可防止在同一次更新期间反复重试失败的路由。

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

提供线形与环形变体，以及确定（determinate）与不确定（indeterminate）模式。（不存在单独的 `<Progress>` 导出——请选用具体的组件。）

`CountdownRing` 会倒计时至指定的**截止时间**（`Date` 或 ISO 字符串），而非按持续时长倒计时：即使发生组件重新挂载或标签页切至后台，它也能准确保持计时，而按时长计时的计时器在这两种情况下都会出现偏差。`totalMs` 仅用作填充比例的分母——省略该属性时，圆环将从满格开始。当剩余时间低于 `warningThresholdMs` 时颜色会切换为 `warningColor`，超过截止时间后则会切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及
`change`（百分比，带方向指示渲染）、`icon`、
`color`、`subtitle` 和 `loading`。它扩展自
`Omit<CardProps, 'children'>`，因此 `title` 也是一个有效属性——
继承自 `Card`——但它表示的是*卡片标题栏*，而非
统计指标。如果给磁贴传入 `title` 和 `total`，渲染出来的会是一个带有标题栏、但
下方统计指标为空的卡片，这也是为什么传入错误的字段组合乍一看并不像
出错的原因。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作行 |
| `disablePadding` | `boolean` | `false` | 移除内容内边距 |

Card 扩展了 MUI 的 `Card`，因此 MUI 属性（`onClick`、`elevation`、
`sx` 等）会直接透传。此外还导出了 `CardSection` 和 `StatCard`。
卡片通常在 `<Grid>` 中排列——`<Card>`
本身不负责布局。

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
| `src` | `string` | — | 图片 URL；缺失或加载失败时回退为首字母缩写 |
| `name` | `string` | — | 用于生成首字母缩写和 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退机制是**确定性的**——相同的名称始终会生成
相同的颜色和首字母缩写，因此即使没有头像照片，用户在视觉上
也是可辨识的。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。
对于计数角标叠加层，使用 `<CountBadge>` 辅助组件（配合 `count` /
`max`）会更加符合直觉；`<StatusDot>` 则渲染一个独立的
状态圆点：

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

`max` 用于限制显示值的上限并追加 `+` 后缀（`99+`）；
`variant="dot"` 显示不带数字的纯色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

基础底层表格。对于大多数应用表格，建议优先使用
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或
`<AdminDataTable>`（从 `components/admin-filters` 重新导出），
它们新增了筛选、排序、分页和行操作功能。

`<Table>` 是配置驱动的——只需传入 `columns` + `data`（它不是
MUI 风格的 `<TableRow>` / `<TableCell>` 组合式写法）：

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

从 Prism 0.4.13 开始，可在用于标识每条记录的列上设置 `rowHeader: true`。其单元格将成为原生的行标题，这样屏幕阅读器在读取其他列的度量数据时也能识别出当前所属的记录。
该组件还支持 `selectable`、`sortable`、`paginated`
和 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用带有可本地化 `scrollLabel` 的有界、可键盘聚焦的 `TableViewport`。
分页控件保持在滚动区域外部，并随容器宽度自适应；
`maxHeight` 用于限制行区域高度。吸顶表头单元格使用不透明的主题表面色。
带有 `onRowClick` 的行在行自身获得焦点时响应 Enter 和 Space 键；
来自嵌套控件的键盘事件会保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 属性以保证列宽清晰可读。
`AdminDataTable` 支持为表格设置 `minWidth`，以及为各个列设置 `ColumnDef.minWidth`。
对于组合式的 MUI 表格，可直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件保持在 `TableViewport` 外部。它仅提供滚动区域，不负责提供行
数据、排序或第二套分页实现。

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

`useChart` 会将你的覆写项合并到 Prism 主题默认配置
（颜色、网格线、提示框、字体）中。请始终通过它进行配置，
而不要传入原始 ApexCharts 选项——以保持主题风格
一致。

独立的 `components/chart` 入口可将图表排除在应用的主
组件桶文件之外。绘图库采用懒加载。数值型高度会在加载期间
预留绘图空间；包装器可在 flex/grid 工作区中收缩。
提示框和图例会继承当前激活的主题，包括自定义的 CSS 变量
前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会禁用动画。

对于运维时间序列图表，请使用折线、明确的单位以及本地/UTC 时间
标签。`{ x, y: null }` 表示缺失采样点；切勿用零值替代，也不要连接
较长的数据缺口。当精确数值很重要时，请提供无障碍名称（`role="img"`、`aria-label`）和表格
替代视图。选择控件应当是位于图像外部的、可通过键盘操作的常规按钮。
`ChartLegends` 会对过长标签自动换行。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、
`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、
`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、
`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片作为 **children** 传入（而不是 `slides` 数组属性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode`（幻灯片） | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number`（毫秒） | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh" />

使用 `useLightbox` 驱动打开状态与当前索引，然后将
`getLightboxProps()` 展开到 `<Lightbox>` 上（它接收一个 `slides`
数组）。没有 `controller` 属性：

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

支持键盘导航（方向键、Esc）、缩放控制、缩略图、
计数器，以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点、平移地图或清除选择。该示例使用打包好的地图 Worker 及其自带数据运行。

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

新增特性：通过 `ratio` 实现宽高比容器（无布局偏移）、
加载失败时的回退（`fallbackSrc` URL 或 `fallback` ReactNode）、
默认懒加载（可通过 `disableLazy` 禁用），以及
可选的加载占位符 `placeholder`。（属性名是 `ratio`——不是
`aspectRatio`。）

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

每个标签为 `{ id, name, slug, postCount, … }`；标签云会
根据 `postCount` 按比例调整标签大小。`variant="list"` 则改为渲染
排序列表。`onTagClick` 会接收完整的标签对象。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 面包屑路径列表 |
| `heading` | `string` | — | 显示在面包屑上方的页面标题 |
| `activeLast` | `boolean` | `false` | 保持最后一项面包屑可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` 组件 |

传入 `linkComponent`（例如 react-router 的 `Link`）可使面包屑链接保持在客户端导航。请为上级路径项提供真实目标地址，而当前页面不设置 `href`。当前页面会通过 `aria-current="page"` 向辅助技术播报。本站包含 Prism 的相关修正，确保在完成水合（hydration）前，两级文本在当前激活主题下均保持清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可搭配 `<IconButton>` 或任意触发器使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并通过 `useMenu` Hook 管理展开状态与锚点状态。无需 `<MenuItem>` / `<MenuDivider>` 子组件：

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

菜单项结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。此外还导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层导航站点的多列下拉菜单。该组件采用配置驱动——传入 `data` 数组即可（无需 `<MegaMenuColumn>` 子组件）。可使用 `MegaMenu`（自动适配），或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑型卡片。`<NavCard>` 通过 `to` + `linkComponent` 进行导航（而非 `href`）；`icon` 类型为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定列数 `columns`）：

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

由 `data` 属性驱动——即一组分区数组，每个分区包含可选的 `subheader` 和一个 `items` 数组（激活状态会自动根据路由推导）：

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

页面顶部加载进度条——在路由切换期间显示。向其传入来自路由的当前 `pathname`（以及可选的 `search`）；当这些值发生变化时进度条会完成加载：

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

默认为水平方向；传入 `orientation="vertical"` 可设置为侧边垂直步骤条。`StepperActions` + `useStepper` 封装了下一步、上一步和重置的联动逻辑。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏，并渲染当前激活的面板。`onChange` 会直接接收新的 `value` 值。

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

当需要在组件外部管理状态时，可以使用 `useTabs` Hook 来为你管理当前激活值状态。

非受控选项卡会自动选中一个已启用的选项。如果所有选项均被禁用，则不存在激活的面板。对于只读预览或正在等待水合的视图，请将选中项保存在受控的 `value` 和 `onChange` 状态中。在 `disabled` 阻止输入的同时，所选内容仍保持可读；随后重新启用选项卡时也会保留该选中项。

如需单独可关闭的选项卡，请在每个选项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该选项卡的一部分，当选项卡获得焦点时按下 **Delete** 键会请求关闭。点击关闭按钮不会选中未激活的选项卡。`closeDisabled` 可在保留选择功能的同时暂停关闭操作；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭操作本质上是一个请求：调用方需自行负责确认与移除逻辑，以及受控模式下的选中项更新。移除选项卡后，焦点会自动移至下一个可用选项卡；如果关闭的是最后一个选项卡，则移至前一个选项卡。当所有选项卡均被移除时，调用方应将焦点移至创建控件或其他符合逻辑的下一步操作上。默认情况下，选项卡仍保持不可关闭状态。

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

使用 `<ScrollSpyProvider>` 包裹内容，用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后通过 `useScrollSpy()` Hook 读取处于视口内的区域（`activeId`），以驱动你自己的导航。该组件不提供一体化的 `<ScrollSpy items={…}>` 导航小部件：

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

通过 `activeId` 追踪当前位于视口内的章节。常用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由变化时将窗口滚动回顶部——只需传入来自路由的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航时重置滚动位置，并非悬浮的“返回顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨浏览器的原生滚动条样式。在精细指针设备上，滚动条滑块在空闲时呈透明状态，当鼠标悬停在容器上或容器内部获得键盘焦点时显示。其显隐不会改变滚动视口的尺寸。触摸输入和高对比度（forced-colors）模式下仍保持原生控件的可发现性。

`autoHide` 默认为 `true`；如需持久显示滑块，请设置 `autoHide={false}`。`hideScrollbar` 仍会显式隐藏滚动条，同时保留滚动功能。共享的 CSS 基础样式也为嵌套溢出区域提供了相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是集成了 react-hook-form 的输入组件**命名空间**——您需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等，而不是单一的多态 `<Field>` 元素。每个字段都会通过 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段均继承自 MUI 的 `TextField` 属性，并额外支持以下属性：

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单个字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当您用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 消息会自动流入各个字段（支持国际化）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

小型状态/分类徽标标签（而非 HTML 表单中的 `<label>`）。可使用 `color` + `variant` 来呈现状态胶囊；`StatusLabel` 和 `BooleanLabel` 为预设组件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。变体包括 `soft`（默认）、`filled`、`outlined` 和 `inverted`。彩色柔和标签（`soft`）会根据其半透明填充色叠加在主题纸张表面后的合成效果来计算对比度，而非仅依据纸张颜色本身。它们会选择对比度至少达到 4.5:1 的色调以适配小号文本，并在需要时使用 Prism 的扩展色调阶梯。这同样适用于带有反转暗色模式色调角色的预设。`inverted` 标签则使用其白色表面进行比较。

颜色始终绑定到主题的 CSS 变量与自定义前缀。对于缺少合适色调的普通 MUI 调色板，或仅能由浏览器解析的品牌颜色，将回退到语义化文本颜色。可以通过 `sx` 覆盖外观表现；修改表面颜色或文本颜色时，请检查最终的对比度。请将书面状态文本与颜色搭配使用，并在缩放的可视化组件中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串）——省去您在每个调用点手动绑定 `useDebounce` 的麻烦。内置清除按钮。`aria-label` 用于独立于占位符命名该输入框；`clearTooltip` 用于命名清除按钮。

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可本地化对话框文本。另外还导出了 `<DateRangeInput>`（双字段内联表单形态）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“时长”类输入（如 TTL、超时时间）。其值表示**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位：秒）。传入 `labels` 可本地化时间单位字符串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗图标和搜索功能的 ISO 3166 国家/地区下拉选择器。它是**无静态资源依赖**的——由使用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析器）；Prism 本身不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值与变更回调均采用小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收**预设**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而不是裸数组：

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

变更会在编辑器事务中同步传递；耗时的持久化或预览操作应在宿主侧进行防抖处理，而非针对权威草稿本身防抖。

存储格式为 TipTap 的 JSON 文档——在编辑与查看之间具有良好的可移植性，便于全文检索索引，且比原始 HTML 更安全。（渲染器导出名为 `TipTapRenderer`——请注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

请使用专用入口点来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码块，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择对应格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入支持路由的 `Link` 组件以使内部链接保持客户端跳转）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它会通过 `triggerKey`（默认为 `'k'` 加上平台 Meta 键）自行管理打开状态——只需传入 `actions` 即可：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。按标题和关键词模糊匹配；支持方向键 + Enter 确认；按 Esc 关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

位于管理表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（类型为 `FilterConfig[]`），维护单一的 `values` 对象，并通过一个 `onChange` 统一更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还为管理表格界面导出了 `AdminDataTable`、`StatusChip` 和 `AmountCell`。（不存在 `<AdminFilters>` 导出，也没有内置的“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选器会伸展以利用剩余空间；选择器和范围控件则会在发生溢出前收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围会存储 `<key>From` 和 `<key>To`；数值范围会存储 `<key>Min` 和 `<key>Max`。更新日期范围会在单次 `onChange` 中同时发出两端值，并保留其他筛选值。部分范围（包括数值 0）也会计为已激活状态并可被重置。`onReset` 允许宿主恢复其自身的默认值。

## 布局与实用工具 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh" />

侧边抽屉面板——支持左、右、上、下四个方向：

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

左/右停靠时请使用 `width`，上/下停靠时请使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性设置变体：
- `temporary`（默认）——覆盖在内容之上，点击遮罩背景可关闭
- `persistent`——推移页面内容
- `permanent`——始终保持可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包装容器（提供一致的区块间距 `gap`，以及可选的 `fill`）。它**不会**渲染标题或面包屑头部——请在它上方自行组合 `<Breadcrumbs>` + 标题，或使用页面布局组件。若需面包屑导航，请使用（上文介绍的）独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面目录，使用 `DocSectionNav` 展示当前页面内的标题导航。请为每个页面分配稳定的 ID 和 `href`，以便能够在其他标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于归类主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局中，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同行为。请将其根节点置于可滚动的 `nav` 或 `aside` **内部**。在服务端和客户端上请使用稳定的标题和首项 ID。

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

Lumen 每个文档仅收集一个初始化器。它会尊重键盘焦点、侧边栏内的锚点片段目标以及读者的手动滚动位置。当没有收集型渲染器或该功能被禁用时，服务端 Hook 会返回一个空对象。即使在禁用脚本的情况下，当前链接仍会保持标记且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入 `items` 数组即可（没有 `<Accordion.Item>` 子组件）。默认仅允许单项展开；传入 `multiple` 可允许同时展开多个面板：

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

条目数据结构为 `{ id, title, subtitle?, content, icon?, disabled? }`。另外还导出了便捷封装组件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）以及 `MotionLazy`（懒加载 framer-motion 特性的 Provider；不存在通用的 `<Animate type="fade-up">` 入场动画包装器）：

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

内联渲染 SVG 并通过 CSS 遮罩（mask）应用颜色（默认使用 `currentColor`——可传入任意 CSS 颜色，例如通过 `sx` 传入主题 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让您无需为每种颜色单独导出多份图标副本即可实现图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（包含主题模式、布局、配色预设）。用 `<SettingsProvider>` 包裹整个应用，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` Hook 打开它——不存在带有 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）管理，并持久化到 localStorage 中。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

用于渲染变更动态列表（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合多个 `<ChangelogEntry>` 子组件）：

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

## 无障碍支持 — 贯穿整个组件目录 {#accessibility--across-the-catalog}

每个交互式组件均具备以下特性：

- **焦点管理** — 在模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** — 为菜单、选项卡、步骤条、命令面板和灯箱提供完整的键盘支持。
- **ARIA 角色** — 正确配置 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 提供 `srOnly` 样式辅助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`），用于纯图标按钮和状态指示器。
- **减弱动态效果** — 动画遵循 `prefers-reduced-motion` 设置。

按钮 / 输入框 / 选择器均继承自 MUI v9 的无障碍基础架构，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref`——**无需嵌套 `forwardRef` 包装器**，调用方也无需使用 `React.forwardRef`。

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

暴露命令式句柄（imperative handle）的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段声明句柄类型——调用方拥有完全一致的使用体验，无需繁琐的 `useImperativeHandle` 样板代码。

## MUI v9 插槽属性（slot props） {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法出于向后兼容性仍可工作，但在 MUI v9 开发模式下会发出弃用警告——请在修改到对应调用方时逐步迁移至 `slotProps={{ input: { … } }}` 等形式。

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

同样的迁移也适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

请使用组件汇总入口（barrel）导入下方的控件。[包索引](../../reference/api-index.mdx)列出了面向大型功能（如地图和研究编辑器）的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出项 {#also-exported}

以下内容均从 `@omnitron-dev/prism/components` 导出，此前在此处没有单独条目。下面列出了它们的真实签名，而非虚构的示例——此前遗漏的正是它们的存在。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。它会在行挂载时进行测量，因此**支持可变高度**，且行展开时不会破坏滚动。`getKey` 必须保持稳定——它是列表重排后仍能保留的标识。当父容器没有高度约束时（例如在 Dialog 中），请设置 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | 带样式的 `div` | 内容渲染器绘制所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带可选紧凑侧栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 内容页面使用的 Markdown 渲染器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 渲染指定表情集中的单个表情符号，无需加载选择器的数据集 |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退为图标的 `<Image>` |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 位于内容流内部而非页面边缘的提示框。关于表单错误，请参阅[表单](./forms.md)中的规范 |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的 Snackbar——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 为 `usePopover()` 构建的弹出框组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出计数显示的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可独立于图表使用的图例行 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是导航 API，已在上文介绍。组装它们所用的部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目在四种预设无法满足时构建自定义导航形态。仅在确有需要时再使用这些内部组件；四个预设已内置了完整的无障碍行为。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 有各自的独立文档页：[地图](./maps.md)。`Field.*` 输入控件位于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 添加了保留源码的 Markdown → 类型化文档 → React 渲染链路。请导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框（admonitions）、选项卡（tabs）、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性会保留源码位置。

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

使用 `$...$` / `$$...$$` 表示数学公式，使用 `mermaid` 代码块表示图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码块表示已注册的小组件（widget）。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 均使用指令语法。自定义小组件是普通的宿主自有 React 组件，并带有显式的版本化属性校验。文档源码无法导入 JavaScript、注册组件或授予访问权限。注册表归属于各个文档，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不受支持的语法结构会保持惰性状态并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用 trust 并限制展开深度与大小的情况下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过净化（sanitize）并以独立的 SVG 图像形式展示，在保留布局样式的同时不会向页面注入受文档控制的 CSS。交互元素和链接会被移除；浏览器图像边界会禁用脚本与外部资源。主题变更会经过序列化处理。图表在自然宽度以内居中显示，在窄屏上缩小至 75% 后再启用水平滚动；自定义渲染器可以复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。当渲染使用了显式 `{#id}` 标题锚点和带命名空间的片段链接的内容时，请传入 `sourceProfile="docusaurus"`。对于不可信或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支持 `embeddedMedia="text"`，在保持普通链接可点击的同时仅显示图片描述文本。源码/AST/块/边数量限制用于约束可接受的输入规模，**而非执行时间**：Mermaid 会在浏览器主线程上运行。宿主自有的小组件必须独立遵守宿主的无障碍、资源、网络和权限策略。该渲染器仅负责展示，不提供证明检查或特定领域的证明语义。宿主负责维护不可变的修订标识、摘要验证、授权和发布。未知或失败的代码块会保留源码，而不会伪装成验证成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个基于 Tiptap/ProseMirror 的块级科学文档编辑器，采用与 `ResearchDocument` 相同的 Markdown、数学公式、图表及小组件契约。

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

`initialSource` 顾名思义仅用于初始化，而非在每次按键时受控更新的字符串。加载其他版本或显式解决冲突时，请替换 React `key`。`onChange` 会接收同步且不可变的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化保存返回的 Markdown，而不是内部的 ProseMirror JSON。宿主负责管理版本、授权、保存请求、冲突和协作。

| 属性（Prop） | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免触发整个应用重新渲染。 |
| `ref` | 提供 `getSnapshot()` 和 `focus()`。 |
| `readOnly` | 锁定所有控件及可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 代码单元计的源码长度限制，受研究文档解析器全局上限约束。 |
| `labels`, `previewLabels` | 编辑器控件及共享科学预览区的文本标签。 |
| `widgets` | 显式的、作用域隔离的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板列表。 |
| `blockControls` | 显示单个上下文块操作槽（默认为 `true`）。隐藏后键盘命令仍可正常使用。 |
| `className`, `sx` | 兼容主题的展示样式自定义。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格均具有可编辑结构。块级公式、图表、已注册小组件和不受支持的语法会作为原子块保留源码，并提供科学预览和源码弹窗。上下文操作槽会在悬停或选中的块处提供插入入口和块菜单。拖动手柄可调整顺序；在触控设备上请使用块菜单。`Ctrl/Command + Alt + Up/Down` 无需指针即可移动当前块。这三种移动方式共用基于标识的 ProseMirror 事务，会拒绝过期的标识，并在段落移动后保留光标位置。每次离散的块操作都是一个独立的撤销步骤，与相邻的键入操作相互分离。`blockMenu` 和 `dragBlock` 标签支持本地化。整篇文档仅挂载一个操作槽；科学内容不会被复制到第二个可编辑 DOM 树中。整篇文档和块级源码的编辑均为显式操作。切换为 `readOnly` 会关闭已打开的编辑弹窗并锁定事务命令。不受支持的表格跨度（span）和超出预算的操作会被直接拒绝，而不会静默扁平化或截断。

未触碰的块会保留原有的行尾换行符和语法。已编辑的受支持块会经过 Markdown 转义后序列化。这**并非**承诺每次编辑后都能做到精确的字节级保留：HTML 剪贴板传输可能会规范化普通 Markdown。公式原子、不透明科学源码以及受支持的格式均会保留。引用式链接（reference-style links）、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 并非稳定的发布或引用 ID；请在应用模型中自行维护不可变的修订版本标识和源码定位信息。

科学预览会在接近视口时激活。React 不会在每次事务时重新渲染父级文档；未更改块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，React 节点视图本身也存在开销。请将浏览器输入延迟与解析或序列化耗时分开衡量；此处不作常数时间编辑或任意文档规模的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个用于表示带类型知识关系的可配置 React Flow 画布组件。其数据模型独立于 React Flow 节点坐标。关系作为一等节点存在，具有有序且具名的输入和输出端点，而不会被扁平化为互不关联的两两连线。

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

该组件不会对关系语义进行认证，由宿主应用决定它表示引用、假设、推导还是其他关系。不同角色下的重复参与者会被保留，且允许存在环路。输入校验会拒绝重复标识和悬空引用。实体 ID 与关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ---- |
| `data` | 包含实体与关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体与关系节点总数；默认为 300。 |
| `labels` | 本地化控件、操作指引与诊断信息文案。 |
| `onSelect` | 实体或关系选择回调，包括取消选择。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标布局。 |
| `onLayoutChange` | 拖拽后的视觉坐标变更；不属于语义图变更。 |
| `renderDetails` | 宿主提供的选中对象检查器渲染函数。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间在画布空间中的最小间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度（画布单位）；默认为 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个无障碍全屏工作区，其对话框通过可见图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前选中状态与布局；按下 Escape 键或点击收起按钮会关闭对话框并将键盘焦点恢复至展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件与列表视图为空间导航提供了替代交互方式。有界邻域仅在关系的所有端点均在范围内时才接纳该关系，界面会明确报告被省略的关系。大型图谱会先展示索引供用户选择邻域；该视图中未显示的边并不代表关系不存在。请仅传入已获授权的数据：此展示预算并非访问控制、存储限制或服务端分页的替代品。默认网格只是确定性的初始布局，不代表因果顺序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个基于实测的布局层。每个有序端点（包括重复参与者）都会保留其完整文本和标识。Prism 会测量渲染后的标签边界框，对较长的角色名称进行换行，并将标签框放置在避开其他标签与节点的位置。发生偏移的标签会通过虚线引导线连接回其对应路径的中点。该布局对于测量得到的几何信息是确定性的，但并不保证全局最优布局，也不通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算标签布局。平移和缩放操作会变换同一套世界几何坐标。自适应视图控件会将节点边界之外的标签纳入范围；后续编辑会保留用户当前的视口。所有被接纳的边都会保持挂载状态，从而避免视口裁剪静默丢弃角色或改变其布局位置。`visibleBudget` 仍用于限制被接纳的关联投影规模。选中一条连线即可查看其所属关系及完整的有序端口列表；可搜索索引仍可作为键盘操作替代方式。可使用 `@omnitron-dev/prism/components/knowledge-graph` 导出的 `useKnowledgeNavigation` 管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点状态。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科研编辑器扩展了现有的 Tiptap/ProseMirror 技术栈，避免了引入第二套不兼容的文档模型。BlockNote 基于 ProseMirror 提供了现成的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自采用不同的集成契约。对于此类工作负载而言，没有任何一种方案天生更快。所选路线将 Prism 由宿主控制的 MUI 设计、Markdown 保留能力以及科研内容渲染统一在同一契约之下。事务订阅和隔离的 React 渲染策略参考了 Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)。

React Flow 用于构建可检查的交互式关系图。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化投影以及有界视图的实现。在评估实际规模后，宿主层仍可选择 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器来绘制聚合概览。当前组件并非无限制的百万级节点画布，也不是语义推理引擎。这两个组件均支持由应用自行定义标签、数据、策略与扩展注册表，且不依赖任何特定的领域后端。

Prism 科研编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久块标识、离线草稿、领域特定语义命令和证明校验均需要由宿主显式定义协议，块级控件本身并不隐含这些能力。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确序列化源码快照。另有一项包含 2000 个块的输入基准样本记录了从 beforeinput 到动画帧的耗时；这些属于本地诊断测量数据，并非真实用户环境 INP 指标，也不代表“最快编辑器”声明。

### 其他导出组件与辅助工具 {#additional-exported-components}

| 组件 / 辅助工具 | 入口路径 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情符号选择器（数据集 gzip 后约 80 kB；建议通过子路径按路由按需导入） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持焦点保留的无障碍不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `<Rail>` | `@omnitron-dev/prism/components` | 支持 CSS 滚动吸附的水平条目轨道，具备响应式 `itemWidth` 与悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 区域感知的倒计时状态标签，状态依次从 `later` → `soon` → `urgent` → `overdue` 过渡，并带有 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 展示位，具备保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴折叠状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透隐藏插件及 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自定义的 TipTap 工具栏基础原语与扩展 |

## 按需组件导入 {#opt-in-component-imports}

Console 通过专用的包入口点导入组件。发布构建中每个入口点都同时包含 JavaScript 代码与类型声明，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈和数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组均支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`（以及供 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 使用的专用 `*/styles.css` 样式表子路径）。

使用 `@omnitron-dev/prism/core` 导入 `PrismProvider` 及其核心 Hook，使用 `@omnitron-dev/prism/ui` 导入轻量级 MUI v9 基础原语和 `PrismDatePicker`，使用 `@omnitron-dev/prism/layouts` 进行布局组合，使用 `@omnitron-dev/prism/state` 导入状态存储，使用 `@omnitron-dev/prism/netron` 导入 RPC 与认证守卫。根入口导出仍保持兼容，但按需导入能让消费方更精细地控制自身依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 基于组件构建的整页组合模块
- [布局](./layouts.md) — 外壳布局组件
- [表单](./forms.md) — `<Field>` 与基于 Schema 驱动的表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题](./theme.md) — 色彩、排版与深色模式
