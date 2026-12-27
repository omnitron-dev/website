---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中微件的逐组件参考文档。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# 组件目录 {#components-catalog}

选择一个任务、试用示例并打开 **Source code** 查看 TypeScript 代码。
即使禁用 JavaScript，此参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 解释错误或显示进度 | [状态与反馈](#status--feedback) |
| 提供重新加载而不丢失草稿 | [更新通知](#update-notices) |
| 展示记录 | [数据展示](#data-display) |
| 在屏幕间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility) 或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或[研究工作区](./research.md) |

如需完整的屏幕区块，请使用[区块](./blocks.md)。
在集成组件之前，请先查看[导入方式](#per-component-subpaths)和[键盘行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此示例在初始时处于有效状态。选择 **Show validation error** 查看 `FormAlert`；该提示消息仅属于此示例。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 决定图标和颜色 |
| `title` | `ReactNode` | — | 粗体首行标题 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （派生） | 覆盖图标（或设为 `false` 以隐藏） |
| `closable` | `boolean` | `false` | 显示关闭按钮 |

**`<FormAlert>`** 是**内联**表单错误的标准承载组件——toast/snackbar 保留用于瞬态后台事件。它默认使用 `severity="error"`；请将消息作为 **children** 传入（没有 `error` 属性）。可与 `react-hook-form` 配合使用：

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

当新构建到达时保持编辑器处于挂载状态。每个应用创建一个监听器，并将其通知渲染在路由之上。读取器属于您的应用。在此示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含匹配的 `<meta name="build">` 标签。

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

上面的读取器仅比较构建 ID。对于维护场景，请使用明确授权或结束阻塞的可信状态端点。在启用阻塞式响应之前，请先确定每种状态的显示方式。

| 快照 | 用户看到的内容 | 变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务器快照。 |
| `scheduled` | 非阻塞公告 | 可选的 `checkAt`（毫秒级纪元时间戳）会请求再次读取。到达该时间并不会启动阻塞。 |
| `holding` | 带有必填 `title` 的模态框 | 经验证的状态，或在经过身份验证的维护拒绝后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开状态 | 在阻塞期间读取失败或连接断开。此时提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有您所提供操作的非阻塞通知 | 不同的构建版本或 Vite 预加载错误。仅凭资源错误无法证明存在更新。 |

`useUpdateMonitor` 会随其所属组件启动并释放观察器。正常情况下默认轮询间隔为 60 秒，阻塞状态下为 5 秒。读取超时时间为 5 秒。隐藏或离线标签页会停止轮询，并在返回时重新检查。仅凭一次读取失败无法清除阻塞。请保持表单在模态框后方处于挂载状态。按 Escape 键和点击遮罩背景均无法关闭该模态框。监听器绝不会重新加载标签页或重试用户操作。请参阅 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是一个支持键盘无障碍访问的通知对话框，用于 Console 和协作研究工作区。打开该对话框绝不会自动将消息标记为已读；宿主需要提供经过授权的分页 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

瞬态全局通知。由 `<PrismProvider>` 挂载一次，可在任意位置触发：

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

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` 还暴露了 `success` / `error` / `warning` / `info` / `close` 快捷方法。最大堆叠数量在 provider 层级配置（`maxSnackbars`）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件——请传入 `open` / `onClose` / `onConfirm`（不存在 `useConfirmDialog` Hook）：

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

`onConfirm` 可以是异步函数——传入 `loading` 可在其解析期间显示加载旋转器。该模块还导出了预设组件 `<DeleteDialog>`。

对于在滚动查看证据时标题和决策按钮必须保持可见的长耗时运维评审，`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当评审无法安全关闭时，请省略 `onClose`；退出后焦点会通过 `useOverlayFocusReturn` 返回到触发元素。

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

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（不能是 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载进度条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。此外还导出了 `SplashScreen`（带品牌标识的全屏加载页）和 `Spinner`（内联加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载时的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。对于复合占位符，请使用专门导出的 `<CardSkeleton>` 和 `<TableSkeleton>`。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。在所有可能为空的列表中使用。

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

`illustration` 和 `icon` 均接收一个 `ReactNode`（没有内置的具名插图）。`icon` 会渲染在一个圆形彩色容器中；`illustration` 则按原样渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh" />

`fallback` 接收一个 `FallbackProps` 对象（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）：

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

用于捕获同步渲染错误。不会捕获异步或事件处理程序中的错误——那些错误会交由全局 window 错误处理程序处理。省略 `fallback` 将使用内置的错误界面（在开发模式下附带堆栈详情）。

请将路由边界放置在 outlet 周围，并将持久化编辑器保留在其外部。如果新的 `resetKeys` 值导致了失败，边界会显示一次 fallback。后续对 keys 的更改会重置已显示的 fallback。这可以防止在同一次更新期间重试失败的路由。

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

提供线性和环形变体，以及确定模式和不确定模式。（没有单一的 `<Progress>` 导出——请选用具体的组件。）

`CountdownRing` 会倒计时至一个**截止时间**（`Date` 或 ISO 字符串），而不是按持续时长倒计时：它在组件重新挂载和标签页切入后台后依然准确，而持续时长计时器在这两种情况下都会出错。`totalMs` 仅用作已填充比例的分母——省略该属性时，圆环在开始时为满格状态。低于 `warningThresholdMs` 时会切换为 `warningColor`，超过截止时间后则会切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（两者均为必填），以及 `change`（百分比，附带方向渲染）、`icon`、`color`、`subtitle` 和 `loading`。它扩展自 `Omit<CardProps, 'children'>`，因此 `title` 是一个合法的 prop——继承自 `Card`——但它表示的是*卡片标题*，而非统计指标。给一个磁贴传入 `title` 和 `total` 时，会在顶部渲染标题而下方统计指标为空，这就是为什么错误的配对乍看之下并不像坏掉了一样。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片标题 |
| `subheader` | `ReactNode` | — | 卡片副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作行 |
| `disablePadding` | `boolean` | `false` | 去除内容内边距 |

Card 扩展自 MUI 的 `Card`，因此 MUI 的 props（`onClick`、`elevation`、`sx` 等）会直接透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常排列在 `<Grid>` 中——`<Card>` 本身不处理布局。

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
| ---- | ---- | ------ | ---- |
| `src` | `string` | — | 图片 URL；失败时回退为首字母缩写 |
| `name` | `string` | — | 用于首字母缩写与 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退结果是**确定性的**——相同的名称始终生成相同的颜色与首字母缩写，因此即使用户没有头像照片，在视觉上也能保持可辨识性。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标，`<CountBadge>` 辅助组件（配合 `count` / `max`）更符合人体工程学；`<StatusDot>` 用于渲染独立的状态圆点：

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

`max` 会限制显示数值并附加 `+` 后缀（如 `99+`）；`variant="dot"` 显示不带数字的彩色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们增加了筛选、排序、分页和行操作功能。

`<Table>` 是配置驱动的——传入 `columns` + `data`（而不是 MUI 风格的 `<TableRow>` / `<TableCell>` 组合方式）：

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

自 Prism 0.4.13 起，在标识每条记录的列上设置 `rowHeader: true`。其单元格会成为原生行表头，从而使屏幕阅读器在读取其他列中的指标数据时能够识别对应的记录。
该组件还支持 `selectable`、`sortable`、`paginated` 和 `loading` props（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用带有可本地化 `scrollLabel` 的有界、支持键盘聚焦的 `TableViewport`。分页控件保留在滚动区域外部并适应容器宽度；`maxHeight` 用于限制行数。粘性表头单元格使用不透明的主题表面色。带有 `onRowClick` 的行在自身获得聚焦时响应 Enter 键和空格键；来自嵌套控件的键盘事件保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 来保证列宽可读。`AdminDataTable` 接受用于表格的 `minWidth` 以及用于单个列的 `ColumnDef.minWidth`。对于组合式的 MUI 表格，可直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件保持在 `TableViewport` 外部。它提供的是滚动区域，而非行数据、排序或第二套分页实现。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题的默认配置（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传入原始 ApexCharts 选项——这样可以保持主题的一致性。

独立的 `components/chart` 入口可将图表排除在应用的主组件桶文件之外。绘图库会按需懒加载。数值型的高度会在加载期间为绘图预留空间；容器可以在 flex/grid 工作区中收缩。提示框和图例会继承当前激活的主题，包括自定义的 CSS 变量前缀。即使用户代码启用了动画，`prefers-reduced-motion` 也会禁用动画效果。

对于运维时间序列图表，请使用折线（straight lines）、明确的单位以及本地/UTC 时间标签。`{ x, y: null }` 表示缺失的采样点；不要用零替代或跨长间隔直接连线。请提供无障碍名称（`role="img"`、`aria-label`），并在需要精确数值时提供表格替代视图。选择控件应当是位于图像外部的常规可键盘操作按钮。`ChartLegends` 会自动换行处理过长的标签。

支持的 `type` 值包括：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片作为 **children** 传入（而非 `slides` 数组 prop）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------ |
| `children` | `ReactNode`（幻灯片） | — |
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

使用 `useLightbox` 驱动打开/索引状态，然后将 `getLightboxProps()` 展开传入 `<Lightbox>`（它接收 `slides` 数组）。没有 `controller` prop：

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

支持键盘导航（方向键、Esc）、缩放控件、缩略图、计数器以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点、平移地图或清除选择。该示例使用打包自带的地图 worker 及其内置数据运行。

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

新增特性：通过 `ratio` 提供宽高比容器（避免布局偏移）、错误回退（`fallbackSrc` URL 或 `fallback` ReactNode）、默认懒加载（可通过 `disableLazy` 禁用），以及可选的加载占位符 `placeholder`。（prop 名称是 `ratio`——而非 `aspectRatio`。）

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

每个标签为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签大小。`variant="list"` 则改为渲染排序列表。`onTagClick` 会接收完整的标签对象。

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

传入 `linkComponent`（例如 react-router 的 `Link`），即可使面包屑链接保持客户端导航。请为上级导航项提供真实的目标地址，并让当前页面不带 `href`。当前页面会通过 `aria-current="page"` 进行无障碍标识。本站已包含 Prism 的相关样式修正，确保在完成水合（hydration）前，两个层级在当前主题下均清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可搭配 `<IconButton>` 或任意触发器使用：

`<Menu>` 采用配置驱动——只需传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 控制展开状态与锚点位置。组件库不提供 `<MenuItem>` 或 `<MenuDivider>` 子组件：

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
同时还导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层导航站点的多列下拉菜单。该组件同样采用配置驱动——传入 `data` 数组即可（不存在 `<MegaMenuColumn>` 子组件）。可使用自适应的 `MegaMenu`，或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent` 进行导航（而非 `href`）；`icon` 类型为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定 `columns` 列数）：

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

侧边栏导航构建器。`<DashboardLayout>` 内部即基于该组件构建，你也可以单独使用它：

由 `data` 属性驱动——接收一个分组数组，每个分组包含可选的 `subheader` 和一个 `items` 数组（激活状态会自动根据路由推导）：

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

页面顶部加载进度条——在路由切换期间显示。将路由提供的当前 `pathname`（以及可选的 `search`）传入该组件，当这些值发生变化时进度条即会完成加载：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免快速切换时的闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 采用配置驱动——只需传入 `steps` 数组（没有单独的 `<Step>` 组件）：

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

默认为水平方向；传入 `orientation="vertical"` 可渲染为侧边垂直步骤条。`StepperActions` + `useStepper` 封装了下一步/上一步/重置的交互逻辑。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建标签栏并渲染当前激活的面板。`onChange` 会直接接收新的 `value`。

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

当需要在组件外部管理激活值状态时，可以使用 `useTabs` Hook。

非受控标签页默认会选中一个可用的标签项。如果所有标签项均被禁用，则没有激活的面板。对于只读预览或等待水合（hydration）的视图，建议通过受控的 `value` 和 `onChange` 状态来维护选中项。这样在 `disabled` 阻止用户操作时，已选中的内容仍保持可读；之后重新启用标签页时也会保留该选中状态。

如需实现可单独关闭的标签页，请在对应标签项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该标签页的一部分，当标签页获得焦点时按下 **Delete** 键也会请求关闭。点击关闭按钮不会选中未激活的标签页。`closeDisabled` 可在保留标签页可选中状态的同时禁用关闭操作；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭行为仅作为请求触发：确认、移除以及受控模式下的选中状态更新均由调用方自行处理。移除当前标签页后，焦点会移至下一个可用的标签页；若关闭的是最后一个标签页，则移至前一个标签页。当所有标签页均被移除时，调用方应将焦点移至创建控件或其他合理的后续操作元素上。默认情况下标签页不可关闭。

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

使用 `<ScrollSpyProvider>` 包裹内容，用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后通过 `useScrollSpy()` Hook 读取当前视口中的区域（`activeId`），从而驱动你自己的导航组件。本组件库不提供一体化的 `<ScrollSpy items={…}>` 导航控件：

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

通过 `activeId` 追踪当前位于视口中的章节，常用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由发生变化时将窗口滚动回顶部——请从路由传入当前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航切换时重置滚动位置——它不是悬浮的“返回顶部”按钮。如需悬浮返回顶部按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

提供跨浏览器一致样式的原生滚动条。在精细指针设备（fine pointer）上，滑块在空闲时呈透明状态，当鼠标悬停在容器上或容器内部获得键盘焦点时才会显示。显隐状态变化不会改变滚动视口（scrollport）的尺寸。在触控输入设备和强制颜色（forced-colors）模式下，原生控件仍保持可发现性。

`autoHide` 默认为 `true`；若需要滑块常驻显示，可设置 `autoHide={false}`。`hideScrollbar` 仍可用于在保留滚动能力的同时显式隐藏滚动条。共享的 CSS 基础样式会为嵌套的溢出（overflow）区域提供相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个集成了 react-hook-form 的输入组件**命名空间**——你使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都继承了 MUI 的 `TextField` 属性，并额外支持以下属性：

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验消息会自动传入各字段（支持国际化）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

一个用于表示状态/分类的小型标签（而非 HTML 表单中的 `<label>`）。使用 `color` + `variant` 来渲染状态胶囊标签；`StatusLabel` 和 `BooleanLabel` 是内置预设：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。支持的外观变体有 `soft`（默认）、`filled`、`outlined` 和 `inverted`。带颜色的 `soft` 标签在计算对比度时，会基于其半透明填充与主题 `paper` 表面合成后的背景色，而不是仅依据 `paper` 颜色本身。它们会选择满足小号文本至少 4.5:1 对比度的色调，必要时会使用 Prism 的扩展色调阶。这也适用于深色模式下色调角色反转的预设。`inverted` 标签则使用其白色表面进行对比度比较。

颜色仍绑定到主题的 CSS 变量和自定义前缀。对于没有合适色调的普通 MUI 调色板，或者只能由浏览器解析的品牌颜色，会回退使用语义化文本颜色。`sx` 可以覆盖样式表现；修改表面或文本颜色时，请检查最终的对比度。请保留与颜色并行的文字状态说明，并在缩放的可视化图表中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒后触发（接收原始字符串）——省去你在每个调用处手动编写 `useDebouncedValue`。组件内置了清除按钮。`aria-label` 用于独立于占位符命名该输入框；`clearTooltip` 用于命名清除按钮。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是一个由 `useDateRangePicker` Hook 驱动的弹窗——将 Hook 的返回值展开传入即可（日期为 Day.js 值）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可对弹窗文本进行本地化。同时还导出了 `<DateRangeInput>`（双字段行内表单形式）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“时长”类输入（如 TTL、超时时间）。其值是以**秒**为单位的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位为秒）。传入 `labels` 可对单位文本进行本地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗图标和搜索功能的 ISO 3166 国家/地区下拉选择框。该组件**不捆绑任何静态资源**——由调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析函数）；Prism 不打包国家数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值和变更回调参数均为小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器和只读渲染器。`toolbar` 属性接收一个**预设名称**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而不是裸数组：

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

变更会在编辑器事务中同步传递；耗时的持久化或预览操作请在宿主端做防抖处理，而不是在权威草稿状态中防抖。

存储格式为 TipTap 的 JSON 文档——在编辑和查看视图间可移植、支持全文检索索引，并且比原始 HTML 更安全。（渲染器的导出名称为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含代码高亮，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 和 `routerLinkComponent`（传入支持路由的 `Link` 组件，以保持站内链接走客户端路由）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它会通过 `triggerKey`（默认为 `'k'` 加平台元键）自行管理打开状态——只需传入 `actions` 即可：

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

每个操作项的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题和关键词模糊匹配；支持方向键导航 + Enter 确认；按 Esc 关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

用于管理表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（类型为 `FilterConfig[]`），维护单个 `values` 对象，并通过单一的 `onChange` 回调更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还为管理表格界面导出了 `AdminDataTable`、`StatusChip` 和 `AmountCell`。（不存在 `<AdminFilters>` 导出，也没有内置的“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选项会扩展以利用剩余空间；选择器和范围控件在可能溢出之前会收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围将值存储为 `<key>From` 和 `<key>To`；数值范围将值存储为 `<key>Min` 和 `<key>Max`。更新日期范围会在一次 `onChange` 中同时发出起止两端的值，并保留其他筛选值。部分范围（包括数值零）也会被视为已激活状态并可被重置。`onReset` 允许宿主恢复其自身的默认值。

## 布局与工具 {#layout--utility}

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

左右停靠使用 `width`，上下停靠使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性控制变体：
- `temporary`（默认）——浮层覆盖，点击遮罩关闭
- `persistent`——挤压主内容区
- `permanent`——始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容容器（具有统一的区块 `gap`，以及可选的 `fill`）。它**不会**渲染标题或面包屑头部——请在它上方组合 `<Breadcrumbs>` 和标题，或使用页面布局。面包屑请使用上文提到的独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面列表，使用 `DocSectionNav` 展示当前页内的标题导航。为每个页面提供稳定的 ID 和 `href`，以便在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于归类主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局中，`DocSidebar` 会自动注册当前页面的位置初始化器。自定义索引也可以使用相同的行为。请将其根节点置于可滚动的 `nav` 或 `aside` **内部**。在服务端和客户端使用稳定的标题和首项 ID。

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

Lumen 每个文档仅收集一个初始化器。它会尊重键盘焦点、侧边栏内的锚点目标以及读者的手动滚动。在没有收集型渲染器或禁用该功能时，服务端 Hook 返回空对象。在脚本被禁用的情况下，当前链接仍会保持标记并可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入 `items` 数组即可（不存在 `<Accordion.Item>` 子组件）。默认一次仅展开一项；传入 `multiple` 可允许同时展开多个面板：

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

列表项结构为：`{ id, title, subtitle?, content, icon?, disabled? }`。同时还导出了便捷封装组件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（一个带有动态渐变边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；不存在通用的 `<Animate type="fade-up">` 入场动画包装器）：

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

内联 SVG 并通过 CSS mask 应用颜色（默认使用 `currentColor`——也可传入任意 CSS 颜色，例如通过 `sx` 传入主题 Token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为每种颜色单独导出多份图标文件即可为图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（主题模式、布局、配色预设）。用 `<SettingsProvider>` 包裹应用，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` Hook 打开它——不存在带 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支持——并持久化到 localStorage。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更动态列表（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合多个 `<ChangelogEntry>` 子组件）：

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

## 无障碍访问 — 全组件库通用规范 {#accessibility--across-the-catalog}

每个交互式组件都具备以下特性：

- **焦点管理** — 模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useReturnFocus`。
- **键盘导航** — 菜单、标签页、步骤条、命令面板、灯箱均提供完整的键盘导航支持。
- **ARIA 角色** — 正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 为纯图标按钮和状态指示器提供 `<VisuallyHidden>` 文本。
- **减弱动态效果** — 动画遵循 `prefers-reduced-motion` 偏好设置。

按钮、输入框和选择器继承自 MUI v9 的无障碍基础架构，开箱即符合 WCAG 2.1 AA 标准。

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

需要暴露命令式句柄的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型——调用方拥有完全一致的使用体验，无需任何 `useImperativeHandle` 的繁琐模板代码。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。
旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法为了向后兼容仍然可用，但在 MUI v9 开发模式下会输出弃用警告——在修改各个调用方时，请逐步迁移到 `slotProps={{ input: { … } }}` 等写法。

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

对于下方控件，请使用组件桶文件（barrel）导入。[包索引](../../reference/api-index.mdx)列出了地图和研究编辑器等大型功能的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出 {#also-exported}

以下内容均从 `@omnitron-dev/prism/components` 导出，但此前未在本文档中列出。这里附上它们的真实签名，而非虚构示例——此前缺失的只是对它们存在的说明。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。会在行挂载时测量尺寸，因此**支持可变高度**，且行展开时不会破坏滚动。`getKey` 必须保持稳定——它在重新排序时用于维持对应关系。当父容器没有高度限制时（例如在 Dialog 中），请设置 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包装在网格单元格中 |
| `ContentRoot` | styled `div` | 内容渲染器用于绘制的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带有可选紧凑侧栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 内容页面使用的 Markdown 渲染器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 渲染表情集中的单个表情，无需加载选择器数据集 |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退为图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 位于内容流中而非页面边缘的提示框。表单错误请参阅[表单](./forms.md)中的策略 |
| `SimpleSnackbar` | `{ … }` | 无需 Provider 的 Snackbar——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专为 `usePopover()` 构建的弹出框 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带有溢出计数显示的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 图例行，可脱离图表单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是上文已介绍的导航 API。它们所组装使用的基础部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目构建四种预设未能覆盖的导航形态。仅在确有此类需求时才直接使用这些部件；预设组件本身已内置无障碍交互行为。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 有独立页面：[地图](./maps.md)。`Field.*` 输入控件位于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 提供了保留源码的 Markdown → 类型化文档 → React 渲染链路。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框（admonitions）、选项卡（tabs）、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性中保留了源码位置信息。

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

数学公式请使用 `$...$` / `$$...$$`，图表请使用 `mermaid` 代码块，已注册的微件（widget）请使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码块。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 均采用指令语法。自定义微件是宿主应用拥有的普通 React 组件，并带有显式的版本化属性校验。文档源码无法导入 JavaScript、注册组件或授予权限。注册表归属于每个文档实例，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍兼容现有的全局注册机制，而 `ResearchDocument` 则禁用了这种继承行为。

原始 HTML 与不支持的语法结构将保持惰性并附带源码诊断信息。不支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式且启用展开/大小限制的条件下运行。Mermaid 源码无法修改渲染器配置；渲染后的 SVG 会经过净化（sanitized）并作为隔离的 SVG 图像显示，在保留布局样式的同时不会向页面注入受文档控制的 CSS。交互元素与链接会被移除；浏览器的图像边界会禁用脚本执行与外部资源加载。主题变更会按顺序串行处理。图表在不超过其固有宽度的前提下居中显示，在窄屏上会先缩小至 75%，超出后再水平滚动；自定义渲染器可以复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。当渲染使用显式 `{#id}` 标题锚点和带命名空间的片段链接的内容时，请传入 `sourceProfile="docusaurus"`。对于不可信或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支持设置 `embeddedMedia="text"`，以仅显示图片描述文本同时保持普通链接可点击。源码/AST/块/边数量限制约束的是可接受的输入规模，**而非执行时间**：Mermaid 运行在浏览器主线程上。宿主应用拥有的微件必须独立遵守宿主的无障碍、资源、网络及权限策略。该渲染器仅提供展示功能，不负责证明校验或领域特定的证明语义。不可变修订版本标识、摘要校验、授权与发布均由宿主应用负责。未知块或渲染失败的块会保留源码，而不会伪装成校验成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个基于 Tiptap/ProseMirror 构建的面向块的科学文档编辑器，遵循与 `ResearchDocument` 相同的 Markdown、数学公式、图表及微件契约。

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

`initialSource` 刻意设计为仅用于初始化，而非在每次按键时受控更新的字符串。当加载另一版本或显式解决冲突时，请更换 React 的 `key`。`onChange` 会同步接收一个不可变的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新完成。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突处理和协作均由宿主应用负责。

| 属性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown 内容。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免重新渲染整个应用。 |
| `ref` | 提供 `getSnapshot()` 和 `focus()`。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 代码单元计数的源码长度上限，受限于研究解析器的全局限制。 |
| `labels`, `previewLabels` | 编辑器控件以及共享的科学预览标签文案。 |
| `widgets` | 显式、作用域隔离的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块操作槽（默认为 `true`）。隐藏时键盘命令依然可用。 |
| `className`, `sx` | 兼容主题的展示样式自定义。 |

在空段落中输入 `/` 即可打开插入面板。标题、列表、任务列表、代码块、行内公式以及普通 GFM 表格均具有可编辑结构。块级公式、图表、已注册微件以及不支持的语法会作为原子块保留源码，并提供科学预览和源码编辑弹窗。上下文操作槽会在悬停或选中的块旁提供插入入口和块菜单。拖拽手柄可调整块顺序；在触控设备上请使用块菜单。按下 Ctrl/Command + Alt + 上/下方向键无需指针设备即可移动当前块。这三种方式共用基于节点标识的 ProseMirror 事务，会拒绝过期的标识，并在移动段落后保留光标位置。每次独立的块操作都是一个独立的撤销步骤，与相邻的文本输入操作相互隔离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个操作槽；科学内容不会被复制到第二个可编辑的 DOM 树中。整篇文档源码和单块源码编辑均为显式操作。切换至 `readOnly` 会关闭已打开的编辑弹窗并锁定事务命令。不支持的表格跨行/跨列合并以及超出预算限制的操作会被拒绝，而不会被静默展平或截断。

未触动的块会保留原始换行符与语法。已编辑且受支持的块会按 Markdown 转义规则序列化。这**并非**保证每次编辑后都能做到逐字节完全一致：HTML 剪贴板传输可能会对普通 Markdown 进行规范化处理。公式原子节点、不透明科学源码以及受支持的格式均会保留。引用式链接、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 不是稳定的发布或引用 ID；请在应用模型中维护不可变的修订版本标识和源码定位信息。

科学预览会在接近视口时激活。React 不会因每次事务而重新渲染父级文档；未变更块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化与结构校验仍然具有与文档规模成正比的开销，React 节点视图同样存在开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不提供常数时间编辑或任意文档规模的性能保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个面向类型化知识关系的可配置 React Flow 画布组件。其数据模型独立于 React Flow 的节点坐标。关系本身是具有有序、具名输入与输出出现次序（occurrence）的一等节点，而不会被扁平化为互不关联的成对边。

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

该组件不对关系本身的语义进行认证，由宿主应用决定其表示引用、假设、推导还是其他关系。不同角色中的重复参与者会被保留，且允许存在环路。输入校验会拒绝重复标识和悬空引用。实体 ID 与关系 ID 拥有各自独立的命名空间。

| 属性 | 用途 |
| ---- | ------- |
| `data` | 包含实体与关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体与关系节点数；默认 300。 |
| `labels` | 本地化控件文本、操作说明与诊断信息。 |
| `onSelect` | 实体或关系选中回调，包括清除选中状态。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标布局。 |
| `onLayoutChange` | 拖拽后的视觉坐标变化；并非语义层面的图变更。 |
| `renderDetails` | 宿主为选中对象提供的详情检视器。 |
| `height` | 图谱高度，默认 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间在画布空间中的最小间距；默认 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度（以画布单位计）；默认 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个具备无障碍支持的全屏工作区，其对话框从可见的图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前的选中状态与布局；按下 Escape 或点击收起按钮会关闭对话框，并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图为空间导航提供了替代交互方式。有界邻域仅在关系及其全部端点同时满足条件时才予纳入，UI 会显式报告被省略的关系。大型图谱会先呈现一个索引，由用户从中选择要查看的邻域；该视图中未显示的边并不代表关系不存在。请仅传入已获授权的数据：此展示预算并非访问控制、存储限制，也不能替代服务端分页。默认网格是一种确定性的初始布局，而非因果顺序。传入坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个基于尺寸测量的排布层。每个有序出现位都保留完整的文本与身份标识，包括重复出现的参与者。Prism 会测量渲染后的标签边界框、对过长的角色文本进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会带有一条指向自身路径中点的虚线引导线。针对所测量的几何尺寸，该排布是确定性的；它不保证全局最小布局，也不通过位置来编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算标签排布。平移和缩放变换均作用于同一套世界坐标系几何体。自适应视图控件会将超出节点边界的标签也纳入范围；后续编辑操作会保留用户当前的视口。所有已纳入的边都会保持挂载状态，因此视口裁剪不会静默丢弃角色标签或改变其位置。`visibleBudget` 仍会限制纳入的关联投影规模。选中一条连线即可查看对应的关系及完整的有序端口列表；可搜索索引依然可作为键盘操作替代方案。使用 `@omnitron-dev/prism/components/knowledge-graph` 导出的 `useKnowledgeNavigation`，可在保留焦点的同时管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科研编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免引入第二套互不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件体系；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自采用不同的集成契约。对于此类工作负载，没有哪一种方案天生就一定更快。当前选型让 Prism 遵循同一套契约，统一承载宿主可控的 MUI 设计、Markdown 原样保留以及科研内容渲染。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了设计依据。

交互式可检视关系图采用 React Flow 实现。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化投影以及有界视图的设计。在评估实际规模后，宿主应用仍可自行选用 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器来呈现聚合概览。当前组件并非无限制的百万级节点画布，也不是语义推理引擎。这两个组件均支持由应用自主定义标签、数据、策略与扩展注册表，且都不依赖特定的领域后端。

Prism 科研编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久化块标识、离线草稿、领域特定语义命令及证明检查均需要显式的宿主协议支持，并非由块级控件隐式提供。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另一组包含 2000 个块的输入采样记录了从 beforeinput 到动画帧的耗时；这些属于本地诊断测量结果，并非真实用户的现场 INP 数据，也不代表对“最快编辑器”的宣称。

## 按需引入组件 {#opt-in-component-imports}

控制台通过专用的包入口导入组件。发布构建中每个入口都同时包含 JavaScript 代码与类型声明，因此应用可以在不加载图谱或富文本编辑器的情况下使用导航、反馈和数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`。

使用 `@omnitron-dev/prism/core` 导入 `PrismProvider` 及其核心 Hook，使用 `@omnitron-dev/prism/layouts` 进行布局组合，使用 `@omnitron-dev/prism/state` 导入状态存储（store），使用 `@omnitron-dev/prism/auth` 导入路由守卫。图谱与编辑器仍保留现有的显式子路径，可仅在需要的路由上按需加载。根桶文件（root barrel）依然保持兼容，但按需导入能让使用方更精细地控制自身的依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 基于组件构建的整页组合模块
- [布局](./layouts.md) — 外壳组件
- [表单](./forms.md) — `<Field>` 与模式驱动表单
- [Hooks 目录](./hooks-catalog.md) — 25+ 个 React Hook
- [主题](./theme.md) — 配色、排版与深色模式
