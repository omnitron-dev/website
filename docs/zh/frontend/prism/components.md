---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各微件的逐组件参考。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# 组件目录 {#components-catalog}

选择一个任务，试运行示例并打开 **Source code** 查看 TypeScript 代码。
在禁用 JavaScript 的情况下，该参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 说明错误或展示进度 | [状态与反馈](#status--feedback) |
| 在不丢失草稿的情况下提示重新加载 | [更新通知](#update-notices) |
| 展示记录数据 | [数据展示](#data-display) |
| 在界面间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility) 或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或[研究工作区](./research.md) |

如需完整的页面区块，请使用[区块](./blocks.md)。
在集成组件前，请先查看[导入](#per-component-subpaths)和[键盘行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

该示例初始处于有效状态。选择 **Show validation error** 可查看 `FormAlert`；提示消息仅属于本示例。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 决定图标与配色 |
| `title` | `ReactNode` | — | 粗体首行标题 |
| `onClose` | `() => void` | — | 渲染关闭按钮 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | (derived) | 自定义覆盖（或传入 `false` 隐藏） |
| `closable` | `boolean` | `false` | 是否显示关闭按钮 |

**`<FormAlert>`** 是用于展示**内联**表单错误的标准组件——toast/snackbar 仅保留用于瞬态后台事件。它默认使用 `severity="error"`；请将错误消息作为 **children** 传入（不存在 `error` 属性）。与 `react-hook-form` 配合使用：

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

当新构建版本到达时，保持编辑器处于挂载状态。为每个应用创建一个监视器，并将其通知渲染在路由之上。读取器由你的应用负责实现。在本示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含匹配的 `<meta name="build">` 标签。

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

上述读取器仅比较构建 ID。对于维护场景，请使用可信的状态端点来显式授权或结束挂起（hold）状态。在启用阻塞式响应之前，请先确定每种状态的展示方式。

| 快照状态 | 用户看到的内容 | 触发变更的时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞式公告 | 可选的 `checkAt`（Unix 纪元毫秒数）用于请求再次读取。到达该时间本身不会触发挂起。 |
| `holding` | 带有必填 `title` 的模态框 | 经验证的状态，或在经过认证的维护拒绝响应后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞式通知保持打开 | 处于挂起状态时读取失败或网络连接断开。可提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞式通知 | 检测到不同的构建版本或 Vite 预加载错误。仅凭资源加载错误无法证明存在更新。 |

`useUpdateMonitor` 会随所属组件启动并释放观察器。
默认轮询间隔在正常情况下为 60 秒，在阻塞状态下为 5 秒。
读取操作在 5 秒后超时。隐藏或离线的标签页会停止轮询，并在恢复可见或在线时重新检查。仅凭一次读取失败不会清除挂起状态。请让表单保持挂载在模态框后方。按下 Escape 键或点击遮罩层无法关闭该模态框。监视器永远不会重新加载标签页或重试用户操作。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="zh" />

瞬态全局通知。由 `<PrismProvider>` 挂载一次即可；可在任意位置触发：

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

`useSnackbar()` 还暴露了 `success` / `error` / `warning` / `info` / `close` 快捷方法。最大堆叠数量在 Provider 层级配置（`maxSnackbars`）。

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

`onConfirm` 可以是异步函数——传入 `loading` 可在其执行期间显示加载指示器。同时还导出了预设组件 `<DeleteDialog>`。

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

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（不要包裹 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。同时还导出了 `SplashScreen`（带品牌标识的全屏加载页）和 `Spinner`（内联加载指示器）。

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

友好的空状态卡片。建议在所有可能为空的列表中使用。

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

`illustration` 和 `icon` 均接收 `ReactNode`（组件不内置具名插图）。`icon` 会渲染在圆形彩色容器内；`illustration` 则按原样渲染。
`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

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

捕获同步渲染错误。不会捕获异步或事件处理程序中的错误——这类错误会交由全局 window 错误处理器处理。
省略 `fallback` 将使用内置错误界面（在开发模式下附带堆栈详情）。

请将路由边界放在 outlet 外层，并将需要持久化的编辑器保持在其外部。如果新的 `resetKeys` 值导致了失败，错误边界只会展示一次 fallback。随后这些键的再次变化会重置已经显示的 fallback。这样可以避免在同一次更新过程中重试失败的路由。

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

包含线性和环形变体，支持确定进度和不确定进度模式。（不存在单一的 `<Progress>` 导出——请按需选用具体组件。）

`CountdownRing` 倒计时面向的是**截止时间**（`Date` 或 ISO 字符串），而非持续时长：它在组件重新挂载或标签页切入后台时依然保持准确，而普通计时器在这两种情况下都会出错。
`totalMs` 仅用作填充比例的分母——省略时圆环将从满格开始。低于 `warningThresholdMs` 时会切换为 `warningColor`，超过截止时间后切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比，带方向指示渲染）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此 `title` 也是一个有效属性（继承自 `Card`），但它代表的是*卡片标题栏*，而非统计数据本身。如果给卡片传入 `title` 和 `total`，它会渲染一个标题栏并在下方显示空白的统计区域——这就是为什么传错属性组合时乍一看并不会显得损坏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作栏 |
| `disablePadding` | `boolean` | `false` | 移除内容内边距 |

Card 继承自 MUI 的 `Card`，因此 MUI 的属性（如 `onClick`、`elevation`、`sx` 等）均可透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常放在 `<Grid>` 中进行排布——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；加载失败或缺失时回退为姓名首字母 |
| `name` | `string` | — | 用于生成首字母缩写及 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 在线/离线状态指示点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退显示是**确定性的**——相同的名称始终生成相同的背景色和首字母缩写，因此即使用户没有头像照片，在视觉上也具有可辨识度。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。如果需要计数角标，使用 `<CountBadge>` 辅助组件（搭配 `count` / `max`）会更顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 用于限制显示的最大数值并附加 `+` 后缀（如 `99+`）；`variant="dot"` 仅显示彩色圆点而不显示数字。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们额外提供了筛选、排序、分页和行操作功能。

`<Table>` 采用配置驱动——传入 `columns` 和 `data` 即可（而非 MUI 风格的 `<TableRow>` / `<TableCell>` 组合方式）：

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

从 Prism 0.4.13 起，可以在标识每条记录的列上设置 `rowHeader: true`。该列的单元格会成为原生行表头，从而让屏幕阅读器在朗读其他列的度量数据时能够识别当前所属的记录。该组件还支持 `selectable`、`sortable`、`paginated` 和 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用带有边界且支持键盘聚焦的 `TableViewport`，并提供可本地化的 `scrollLabel`。分页控件保持在滚动区域之外并自适应容器宽度；`maxHeight` 用于限制行区域的显示高度。吸顶表头单元格使用不透明的主题表面色。当带有 `onRowClick` 的行本身获得焦点时，支持按 Enter 和 Space 键触发点击；来自嵌套控件的键盘事件则保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 来保证列宽的可读性。`AdminDataTable` 接收用于整个表格的 `minWidth` 以及用于单个列的 `ColumnDef.minWidth`。如果是自定义组合的 MUI 表格，可以直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件保持在 `TableViewport` 之外。它只负责提供滚动区域，而不负责管理行数据、排序或提供第二套分页实现。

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

`useChart` 会将你的自定义配置合并到 Prism 主题默认值中（包括颜色、网格线、提示框、字体）。请始终通过它来配置，而不是直接传入原始的 ApexCharts 选项——这样可以保持主题风格一致。

独立的 `components/chart` 入口可避免将图表打包进应用的主组件导出桶中。绘图库采用懒加载方式加载。数值型高度会在加载期间为图表预留空间；外层容器在 flex/grid 工作区中支持收缩。提示框和图例会继承当前激活的主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会禁用动画效果。

对于运维监控类时间序列图表，请使用折线（straight lines）、明确的单位以及本地/UTC 时间标签。使用 `{ x, y: null }` 表示缺失样本；不要用零值替代或将长段缺失数据直接相连。在精确数值很重要的场景下，请提供无障碍名称（`role="img"`、`aria-label`）以及表格形式的替代视图。选择控件应作为常规的可通过键盘操作的按钮放置在图表图像外部。`ChartLegends` 支持长标签自动换行。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片内容通过 **children** 传入（而不是 `slides` 数组属性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 属性 | 类型 | 默认值 |
| ---- | ---- | ------- |
| `children` | `ReactNode`（幻灯片内容） | — |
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

使用 `useLightbox` 驱动打开/索引状态，然后将 `getLightboxProps()` 展开传递给 `<Lightbox>`（该组件接收 `slides` 数组）。没有 `controller` 属性：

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

支持键盘导航（方向键、Esc）、缩放控制、缩略图、计数器和可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点、平移地图或清除选择。该示例使用打包内置的地图 Worker 及其自带数据运行。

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

新增特性：通过 `ratio` 指定宽高比容器（避免布局偏移）、加载出错时的回退显示（`fallbackSrc` URL 或 `fallback` ReactNode）、默认懒加载（可通过 `disableLazy` 禁用），以及可选的加载占位符 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）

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

每个标签对象格式为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签大小。设置 `variant="list"` 则改为渲染按热度排序的列表。`onTagClick` 回调会接收完整的标签对象。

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
| `activeLast` | `boolean` | `false` | 保持最后一个面包屑可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` |

传入 `linkComponent`（例如 react-router 的 `Link`）以保持面包屑链接在客户端进行导航。为上级层级项提供真实的目标地址，并让当前页面不带 `href`。当前页面会通过 `aria-current="page"` 进行无障碍声明。本站点包含了 Prism 修正，可在水合完成前确保两个层级在当前主题下都清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器配合使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 管理打开/锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

适用于深层导航站点的多列下拉菜单。它采用配置驱动——传入 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可以使用 `MegaMenu`（自动适应），或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心页面的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定的 `columns` 列数）：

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

侧边栏导航构建器。`<DashboardLayout>` 内部即使用了该组件；你也可以单独使用：

由 `data` 属性驱动——它是一个分组数组，每个分组包含可选的 `subheader` 和一个 `items` 数组（激活状态会自动从路由推导）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 是显式的布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。将路由当前的 `pathname`（以及可选的 `search`）传递给它；当这些值发生变化时进度条会完成加载：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免在快速切换时出现闪烁。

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

默认为水平方向；传入 `orientation="vertical"` 可渲染为侧边垂直步骤条。`StepperActions` + `useStepper` 提供了“下一步/上一步/重置”的联动控制。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，或者组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏并渲染当前激活的面板。`onChange` 会直接接收新的 `value`。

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

当你在组件外部需要管理激活值状态时，`useTabs` Hook 可以为你管理该状态。

非受控选项卡会选择一个已启用的项。如果所有项都被禁用，则没有激活的面板。对于只读预览或等待水合的视图，可将选中项保存在受控的 `value` 和 `onChange` 状态中。在 `disabled` 阻止输入的同时，所选内容仍然可读；随后启用选项卡时也会保留该选中项。

若需要可单独关闭的选项卡，请在每一项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该选项卡的一部分，当选项卡获得焦点时按 **Delete** 键会请求关闭。点击关闭按钮不会选中未激活的选项卡。`closeDisabled` 会暂停关闭功能，同时保留选择功能；`closeLabel` 用于提供本地化的无障碍名称。相同的选项也适用于 `TabPanel` 子组件。关闭操作是一个请求：调用方负责确认与移除操作，以及在受控模式下更新选中项。移除后，焦点会移动到下一个可用选项卡；如果关闭的是最后一个，则移动到前一个选项卡。当所有选项卡都被移除时，调用方应将焦点移至其创建控件或另一个合乎逻辑的后续操作上。默认选项卡保持不可关闭。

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

用 `<ScrollSpyProvider>` 包裹内容，使用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后从 `useScrollSpy()` Hook 读取当前处于视口内的区域（`activeId`）来驱动你自己的导航。没有一体化的 `<ScrollSpy items={…}>` 导航小组件：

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

通过 `activeId` 追踪当前位于视口中的区域。常用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由变化时将窗口滚动回顶部——只需传入来自路由的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（用于在导航切换时重置滚动位置——它不是悬浮的“返回顶部”按钮。如果需要悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

原生滚动条的跨浏览器样式定制。在使用精细指针设备时，滚动条滑块在空闲状态下保持透明，并在容器悬停或内部获得键盘焦点时显示。显示与否不会改变滚动视口的大小。触摸输入和强制颜色模式会保留原生控件的可发现性。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可使滑块持续显示。`hideScrollbar` 仍会显式隐藏滚动条，同时保留滚动功能。共享的 CSS 基线使嵌套的溢出区域具有相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个集成了 react-hook-form 的输入控件**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等，而不是单一的多态 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都继承了 MUI 的 `TextField` 属性，并额外包含：

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 消息会自动传入各字段（支持国际化）；`rules` 可按字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

用于展示状态/分类的小型标签芯片（并非 HTML 表单的 `<label>`）。可使用 `color` + `variant` 来呈现状态胶囊；`StatusLabel` 和 `BooleanLabel` 为预设组件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。变体包括 `soft`（默认）、`filled`、`outlined` 和 `inverted`。彩色 `soft` 标签在计算对比度时，会基于其半透明填充叠加上主题的 paper 表面后的效果，而非仅参考 paper 颜色本身。它们会选择小号文本至少达到 4.5:1 对比度的色调，必要时会使用 Prism 的扩展色调阶。这也涵盖了具有反转深色模式色调角色的预设。`inverted` 标签则使用其白色表面进行比较。

颜色仍绑定到主题的 CSS 变量和自定义前缀。对于缺乏合适色调的纯 MUI 调色板，或仅能由浏览器解析的品牌色，会回退到语义文本颜色。`sx` 可以覆盖外观表现；更改表面或文本颜色时，请检查最终的对比度。请同时保留文字状态与颜色指示，并在缩放的可视化内容中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定的毫秒数后触发（接收原始字符串）——省去你在每个调用处单独接入 `useDebouncedValue` 的工作。组件内置了清除按钮。`aria-label` 用于独立于占位符为输入框命名；`clearTooltip` 用于命名清除按钮。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是一个由 `useDateRangePicker` Hook 驱动的对话框——只需将该 Hook 的返回值展开传入即可（日期值为 Day.js 对象）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可对对话框进行本地化。此外还导出了 `<DateRangeInput>`（双字段内联表单）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“时长”类输入（TTL、超时时间等）。其值是以**秒**为单位的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收一个 `number | null`（秒）。传入 `labels` 可对单位文本进行本地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗图标和搜索功能的 ISO 3166 国家/地区下拉选择器。它是**无内置资源**的——由调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析器）；Prism 本身不打包国家/地区数据：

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

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收一个**预设**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而不是裸数组：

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

变更会在编辑器事务提交时同步传递；对于耗时的持久化或预览操作，请在宿主侧进行防抖处理，而不是在权威草稿状态上防抖。

存储格式采用 TipTap 的 JSON 文档——在编辑与视图模式之间可无缝移植，支持全文搜索索引，也比原始 HTML 更安全。（渲染器导出名为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口点来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含代码高亮，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入路由感知的 `Link` 可保持站内链接走客户端路由）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它通过 `triggerKey`（默认为 `'k'` + 平台元键）自行管理打开状态——只需传入 `actions`：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按 title + keywords 模糊匹配；支持方向键 + Enter 确认；按 Esc 关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

位于管理表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态是集中管理的：声明 `filters`（一个 `FilterConfig[]`），维护单个 `values` 对象，并通过单一的 `onChange` 更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还导出了用于管理表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`。（不存在 `<AdminFilters>` 导出，也没有内置的“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选项会自动伸展以利用剩余空间；选择框和范围控件会在发生溢出前自动收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围会存储 `<key>From` 和 `<key>To`；数值范围会存储 `<key>Min` 和 `<key>Max`。更新日期范围会在单次 `onChange` 中同时发出两端值，并保留其他筛选值。部分范围（包括数值 0）均视为已激活状态，并且可以被重置。`onReset` 允许宿主恢复其自身的默认值。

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

左右锚点请使用 `width`，上下锚点请使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性指定变体：
- `temporary`（默认）——浮层覆盖，点击遮罩层关闭
- `persistent`——推移页面内容
- `permanent`——始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包装器（提供一致的区块 `gap` 及可选的 `fill`）。它**不会**渲染标题/面包屑头部——请在其上方组合 `<Breadcrumbs>` + 标题，或使用布局组件。面包屑请使用上文介绍的独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面列表，使用 `DocSectionNav` 展示当前页面内的标题导航。为每个页面赋予稳定的 ID 和 `href`，以便可以在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于归类主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局中，`DocSidebar` 会自动注册当前页面的初始化器。自定义索引也可以使用相同的行为。将其根节点放置在可滚动的 `nav` 或 `aside` **内部**。在服务端与客户端使用稳定的标题和首项 ID。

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

Lumen 为每个文档收集一个初始化器。它会尊重键盘焦点、侧边栏内的片段锚点目标以及读者的手动滚动位置。当没有收集渲染器或被禁用时，服务端 Hook 会返回一个空对象。即使禁用脚本，当前链接仍然会保持标记并可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入一个 `items` 数组（没有 `<Accordion.Item>` 子组件）。默认仅允许单项展开；传入 `multiple` 可允许同时展开多个面板：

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

每一项的结构为：`{ id, title, subtitle?, content, icon?, disabled? }`。此外还导出了 `<SimpleAccordion>` 便捷包装组件。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）以及 `MotionLazy`（懒加载 framer-motion 特性的 Provider；不存在通用的 `<Animate type="fade-up">` 入场包装组件）：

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

内联加载 SVG 并通过 CSS mask 应用颜色（默认使用 `currentColor`——可传入任意 CSS 颜色，例如通过 `sx` 传入主题令牌）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为不同颜色分别导出图标副本即可自由着色。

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支持——持久化到 localStorage。

### 变更日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更动态流（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogEntry>` 子组件组合成 `<ChangelogTimeline>`）：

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

每个交互式组件均具备：

- **焦点管理** —— 模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useReturnFocus`。
- **键盘导航** —— 为菜单、选项卡、步骤条、命令面板、灯箱提供完整的键盘支持。
- **ARIA 角色** —— 正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** —— 为纯图标按钮和状态指示器提供 `<VisuallyHidden>`。
- **减弱动态效果** —— 动画会遵循 `prefers-reduced-motion` 设置。

按钮 / 输入框 / 选择框继承了 MUI v9 的无障碍基础能力，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 prism 组件都通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref`——无需额外嵌套 `forwardRef` 包装器，调用方也无需使用 `React.forwardRef`。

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

暴露命令式句柄的组件会在其 props 接口中通过 `ref?: Ref<HandleType>` 字段挂载句柄类型——调用端的使用体验完全一致，且调用方无需编写繁琐的 `useImperativeHandle` 样板代码。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法出于向后兼容考虑仍然可用，但在 MUI v9 开发模式下会输出弃用警告 —— 请在修改对应调用方时逐步迁移到 `slotProps={{ input: { … } }}` 等新写法。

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

同样的迁移方式也适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

对于下方列出的控件，请使用组件桶文件（barrel）统一导入。[包索引](../../reference/api-index.mdx)中列出了地图、研究编辑器等大型功能模块的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出 {#also-exported}

以下内容同样从 `@omnitron-dev/prism/components` 导出，此前未在本文档中单独列出。这里给出它们的实际签名而非虚构示例 —— 之前缺少的只是对它们存在的说明。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。它会在行挂载时动态测量高度，因此**支持可变高度**，单行展开也不会破坏滚动状态。`getKey` 必须保持稳定 —— 它是列表重排时维持状态的关键。当父容器没有高度约束时（例如在 Dialog 中），请设置 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | 样式化 `div` | 内容渲染器用于绘制内容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支持可选紧凑边栏模式的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `Markdown` | `{ children, className, … }` | 内容页面使用的 Markdown 渲染器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 从指定表情集中渲染单个表情，无需加载选择器的完整数据集 |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，与 `Field.CountrySelect` 中使用的是同一组件 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图像源加载失败时自动回退为图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入文档流内部而非停靠在页面边缘的提示框。表单错误提示请参见[表单](./forms.md)中的规范 |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的消息提示条（Snackbar）—— 适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 配合 `usePopover()` 使用的弹出框（Popover）组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出数量角标的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 图例行组件，可独立于图表之外单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是对外提供的导航 API，前文已有详细说明。组成它们的底层部件 —— `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` —— 同样被导出，以便项目在四种预设布局无法满足需求时自行构建导航形态。仅在确有此类需求时再使用这些内部部件；各预设组件已内置完整的无障碍访问行为。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 有各自独立的文档页：[地图](./maps.md)。`Field.*` 系列表单输入组件位于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 增加了保留源码的 Markdown → 类型化文档 → React 渲染路径。请一次性导入 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框、选项卡、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 返回文档树、标题大纲和诊断信息；节点属性会保留源码位置。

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

使用 `$...$` / `$$...$$` 书写数学公式，使用 `mermaid` 代码围栏绘制图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏来渲染已注册的微件。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 采用指令语法。自定义微件是由宿主应用持有的普通 React 组件，并具有显式的版本化属性校验。源文本无法导入 JavaScript、注册组件或授予访问权限。注册表归属于每个文档，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍继续支持现有的全局注册，而 `ResearchDocument` 则禁用了继承。

原始 HTML 和不受支持的语法结构会保持惰性状态并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任（trust）以及开启宏展开和尺寸限制的情况下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过净化处理，并作为隔离的 SVG 图像显示，在保留布局样式的同时不会向页面注入由文档控制的 CSS。活动元素和链接会被移除；浏览器的图像边界会禁用脚本和外部资源。主题切换会进行串行化处理。图表在不超过其固有宽度的范围内居中显示，在窄屏上会缩小至 75% 后再触发水平滚动；自定义渲染器可复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。当渲染使用显式 `{#id}` 标题锚点和带命名空间的片段链接的内容时，请传入 `sourceProfile="docusaurus"`。对于不受信任或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支持 `embeddedMedia="text"`，用于在显示图片描述的同时保持普通链接可点击。源码/AST/块/边限制约束的是可接受的输入规模，**而非执行时间**：Mermaid 在浏览器主线程上运行。宿主持有的微件必须独立遵守宿主的可访问性、资源、网络和权限策略。该渲染器仅提供展示能力，不提供证明校验或特定领域的证明语义。不可变修订版本标识、摘要校验、授权与发布均由宿主负责。未知块或渲染失败的块会保留源码，而不会伪装成验证通过。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

基于 Tiptap/ProseMirror 的块级科学文档编辑器，遵循与 `ResearchDocument` 相同的 Markdown、数学公式、图表及微件契约。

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

`initialSource` 在设计上仅作为初始值，而非随每次击键受控更新的字符串。加载其他版本或显式解决冲突时，请替换 React `key`。`onChange` 会接收同步且不可变的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突和协作均由宿主负责。

| 属性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免重渲染整个应用。 |
| `ref` | `getSnapshot()` 与 `focus()`。 |
| `readOnly` | 同时锁定控件与可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 代码单元计的源码长度限制，受限于研究文档解析器的全局上限。 |
| `labels`, `previewLabels` | 编辑器控件以及共享的科学预览标签。 |
| `widgets` | 显式、作用域隔离的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块插入模板。 |
| `blockControls` | 显示单个上下文块操作栏（默认 `true`）。隐藏时键盘命令依然可用。 |
| `className`, `sx` | 兼容主题的外观定制。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式以及普通 GFM 表格均具有可编辑结构。块级公式、图表、已注册微件以及不受支持的语法会作为原子块保留源码，并提供科学预览和源码编辑对话框。上下文边栏会在悬停或选中的块处提供插入入口与块菜单。拖动拖拽手柄即可重新排序；在触控设备上可使用菜单进行操作。无需指针设备，通过 Ctrl/Command + Alt + 上/下方向键即可移动当前块。这三条路径共用基于标识的 ProseMirror 事务，会拒绝过期的标识，并在段落移动后保留光标位置。每次离散的块操作都是一个独立的撤销步骤，与相邻的键入操作相互分离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个边栏；科学内容不会被复制到第二个可编辑的 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换至 `readOnly` 会关闭已打开的编辑对话框并锁定事务命令。不受支持的表格跨行/跨列及超出预算的操作会被拒绝，而不会静默拍平或截断。

未触及的块会保留原始换行符与语法。经过编辑的受支持块会带 Markdown 转义进行序列化。这**并不**意味着每次编辑后都能实现精确的字节级保留：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子、不透明的科学源码以及受支持的格式均会得到保留。引用式链接、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 并非稳定的发布或引用 ID；请在应用模型中自行维护不可变的版本标识和源码定位器。

科学预览会在接近视口时激活。React 不会针对每笔事务重渲染父文档；未变更块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化与结构校验仍具有与文档规模成正比的开销，且 React 节点视图也存在一定开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不提供常数时间编辑或任意文档规模的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

用于展示类型化知识关系的可配置 React Flow 画布。其数据模型独立于 React Flow 节点坐标。关系本身是具有有序、具名输入与输出出现位置的一等节点，不会被拍平为互不关联的成对边。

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

该组件不对关系本身做背书。关系具体代表引用、假设、推导还是其他含义由宿主决定。同一参与者在不同的角色中重复出现时会被保留，且允许存在环路。输入校验会拒绝重复标识和悬空引用。实体 ID 与关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ---- |
| `data` | 包含实体和关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体与关系节点总数；默认 300。 |
| `labels` | 本地化的控件、说明文字及诊断信息。 |
| `onSelect` | 实体或关系选中事件，包括取消选中。 |
| `layout` | 由宿主提供的 `KnowledgeProjection` 坐标。 |
| `onLayoutChange` | 拖拽后的视觉坐标；并非语义图谱变更。 |
| `renderDetails` | 宿主为当前选中对象提供的详情检查器。 |
| `height` | 视图高度，默认 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间的最小画布空间间距；默认 8。 |
| `edgeLabelMaxWidth` | 换行前的最大标签宽度，单位为画布单位；默认 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个具备无障碍支持的全屏工作区，其对话框会从可见图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前选中项与布局；按下 Escape 键或点击收起按钮会关闭对话框并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图为空间导航提供了替代方案。受限邻域仅在包含关系的所有端点时才准入该关系。界面会明确报告被省略的关系。大型图谱会从索引视图开始，由用户选择某个邻域；该视图中未显示的边并不代表关系不存在。请仅传入经过授权的数据：此展示预算不是访问控制、存储限制，也不能替代服务端分页。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共用同一个经测量的布局放置层。每个有序出现位置都会保留其完整文本与标识，包括重复出现的参与者。Prism 会测量渲染后的标签边框尺寸，对过长的角色名进行换行，并将文本框放置在避开其他标签与节点的位置。发生偏移的标签会带有一条指向其所属路径中点的虚线引导线。该放置结果对于测量后的几何形状是确定性的；它并不宣称实现了全局最小化布局，也不通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移与缩放对同一套世界坐标几何生效。适配视图控件会将节点边界之外的标签纳入范围；后续编辑会保留用户当前的视口。所有准入的边都会保持挂载状态，从而避免视口裁剪静默丢弃角色或改变其放置位置。`visibleBudget` 仍会限制准入的关联投影规模。选中连线即可查看其对应的关系以及完整的有序端口列表；可搜索索引依然可作为键盘替代操作方式。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科学编辑器在现有的 Tiptap/ProseMirror 技术栈之上进行扩展，从而避免引入第二套互不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级体验；Lexical 提供了另一套编辑器状态与插件体系；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。针对此类负载，没有哪一种方案能天然自动更快。所选路线将 Prism 由宿主主导的 MUI 设计、Markdown 保留以及科学内容渲染统一在同一个契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了设计参考。

可检视的交互式关系图采用 React Flow 实现。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化投影和有界视图的设计。在测量实际规模后，诸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作为聚合总览视图的宿主级备选方案。当前组件既不是无限制的百万节点画布，也不是语义推理引擎。两个组件均支持由应用自行管理的标签、数据、策略和扩展注册表；两者都不依赖特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久化块标识、离线草稿、特定领域的语义命令以及证明校验均需要显式的宿主协议，并不隐含于块控件中。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另有一组包含 2000 个块的输入测试样本记录了 beforeinput 至动画帧的耗时；这些属于本地诊断测量数据，并非真实环境下的 INP 指标，也不构成“最快编辑器”的宣称。

## 按需组件导入 {#opt-in-component-imports}

Console 通过专用的包入口点导入其组件。发布构建中的每个入口点都同时包含 JavaScript 代码和类型声明，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈和数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`。

使用 `@omnitron-dev/prism/core` 导入 `PrismProvider` 及其核心 Hook，使用 `@omnitron-dev/prism/layouts` 进行布局组合，使用 `@omnitron-dev/prism/state` 导入状态存储，使用 `@omnitron-dev/prism/auth` 导入守卫。地图和编辑器保留其现有的显式子路径，仅可在需要它们的路由上按需加载。根桶文件（root barrel）仍保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 由组件构建的整页组合
- [布局](./layouts.md) — 外壳组件
- [表单](./forms.md) — `<Field>` 与基于 Schema 驱动的表单
- [Hooks 目录](./hooks-catalog.md) — 25+ 个 React Hook
- [主题](./theme.md) — 配色、排版与深色模式
