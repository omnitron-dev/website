---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 微件的逐组件参考指南。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# 组件目录 {#components-catalog}

选择一个任务，试用示例并打开 **Source code** 查看 TypeScript 代码。即使禁用了 JavaScript，本参考文档仍可正常浏览。

| 任务 | 前往 |
| --- | --- |
| 解释错误或显示进度 | [状态与反馈](#status--feedback) |
| 提供不丢失草稿的刷新提示 | [更新通知](#update-notices) |
| 展示数据记录 | [数据展示](#data-display) |
| 在界面之间切换 | [导航](#navigation) |
| 收集用户输入 | [表单](#input--form) |
| 编排页面结构 | [布局工具](#layout--utility)或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout)或[研究工作区](./research.md) |

如需完整的页面区块，请使用[区块](./blocks.md)。在集成组件前，请先查看[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

该示例初始处于有效状态。选择 **Show validation error** 即可查看 `FormAlert` 的效果；其中的提示信息仅归属本示例。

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
| `title` | `ReactNode` | — | 加粗显示的首行标题 |
| `onClose` | `() => void` | — | 关闭回调（仅当 `closable={true}` 时渲染关闭按钮） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重变体 |
| `icon` | `ReactNode \| false` | （自动推导） | 覆盖图标（设为 `false` 则隐藏） |
| `closable` | `boolean` | `false` | 是否显示关闭按钮（必须设为 `true`，`onClose` 才会渲染按钮） |

**`<FormAlert>`** 是**行内**表单错误的标准展示容器——toast/snackbar 仅保留用于瞬态后台事件。它默认设置 `severity="error"`；请通过 **children** 传入错误消息（该组件没有 `error` 属性）。可与 `react-hook-form` 配合使用：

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

当新构建版本发布时，请保持编辑器处于挂载状态。为每个应用创建一个监听器，并将其通知渲染在路由之上。读取器由你的应用自行提供。在本例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含与之匹配的 `<meta name="build">` 标签。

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

上述读取器仅比对构建 ID。对于维护期控制，请使用受信任的状态端点来显式授权或结束保持状态（hold）。在启用阻塞式响应之前，请先确定每种状态的展示方式。

| 快照状态 | 用户看到的内容 | 状态变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞公告 | 可选的 `checkAt`（Unix 毫秒时间戳）用于请求再次读取。到达该时间本身不会触发保持状态。 |
| `holding` | 带有必填 `title` 的模态框 | 经验证的维护状态，或在经过身份验证的维护拒绝响应后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞式通知保持打开 | 在保持期间读取失败或网络连接中断。应提供 `updates.refresh()` 供用户刷新。 |
| `available` / `load-error` | 带有你所提供操作按钮的非阻塞通知 | 检测到不同的构建版本或 Vite 预加载错误。仅凭资源加载错误本身无法证明存在新版本更新。 |

`useUpdateMonitor` 会随组件挂载和卸载自动启动与释放观察器。默认轮询间隔在正常情况下为 60 秒，在阻塞状态下为 5 秒。读取请求超时时间为 5 秒。隐藏或离线的标签页会停止轮询，并在恢复可见或在线时重新检查。单次读取失败不会清除保持状态。请将表单保持挂载在模态框背后。按 Escape 键或点击遮罩层均无法关闭该模态框。监听器绝不会自动刷新标签页或重试用户操作。
如需在早期引导模块或与服务端无关的代码中初始化监听器，而不引入 React 或 MUI，请从 `@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它导出与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，同时将 `useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是 Console 与协作研究工作区所使用的无障碍键盘通知对话框。打开对话框绝不会自动将消息标为已读；宿主需要提供经过鉴权和分页的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

瞬态全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主——在调用 `useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹你的应用：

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
    <SnackbarProvider defaultDuration={4_000}>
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

`useSnackbar()` 还暴露了 `success` / `error` / `warning` / `info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置 `defaultDuration`、`defaultPosition` 与 `sx`（`maxSnackbars` 为兼容性保留在属性类型定义中，但在运行时会被忽略：同一时刻最多只渲染一个 snackbar，每次调用 `show()` 都会替换当前显示的内容）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件——请传入 `open` / `onClose` / `onConfirm`（不提供 `useConfirmDialog` Hook）：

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

`onConfirm` 可以是异步函数——传入 `loading` 可在异步完成前显示加载旋转指示器。`<ConfirmDialog>` 内部通过同步的 `acting` ref 同时保护 `onConfirm` 和 `onClose`，从而在 React 提交禁用状态之前就能忽略快速双击或重入回调，并在 `loading` 处于激活状态时持续锁定异步操作。模块还导出了 `<DeleteDialog>` 预设组件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上传入 `mobileSheet`（默认为 `false`）——或者将 `@omnitron-dev/prism/components/confirm-dialog` 导出的 `mobileDialogSheetSx` 辅助样式应用到自定义 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——即可在 `sm` 断点以下将其渲染为底部抽屉（最高 `90dvh`，支持安全区与 `env(keyboard-inset-height)`，内容可滚动且操作按钮自动换行），同时保持桌面端、`fullScreen` 与 `scroll="body"` 行为不变。

对于需要长时间操作的评审场景（在滚动查看证据时标题和决策按钮必须始终保持可见），`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当评审流程无法安全关闭时，请省略 `onClose`；对话框退出后，焦点会通过 `useOverlayFocusReturn` 返回至触发元素。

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

集成了 Prism 主题的标准 MUI 工具提示。请用它包裹单个子元素（不要使用 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载进度条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。该模块还导出了 `SplashScreen`（带品牌标识的全屏加载页）与 `Spinner`（行内加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。对于复合占位符，请使用专用的 `<CardSkeleton>` 和 `<TableSkeleton>` 导出组件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh" />

友好的空状态卡片。建议在每个可能为空的列表中使用。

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

`illustration` 和 `icon` 均接收 `ReactNode`（组件不内置命名插画）。`icon` 会渲染在一个圆形彩色容器中；`illustration` 则按原样直接渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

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

用于捕获同步渲染错误。无法捕获异步或事件处理器中的错误——这类错误会交由全局 window 错误处理器处理。省略 `fallback` 将使用内置的错误页面（在开发模式下附带堆栈详情）。

请将路由边界放置在 outlet 周围，并将持久化的编辑器保留在边界外部。如果新的 `resetKeys` 值引发了错误，错误边界会显示一次 fallback。后续 key 的再次变更会重置已经显示的 fallback。这可以防止在同一次更新期间重试失败的路由。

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

提供线性与环形变体，支持确定进度与不确定进度模式。（没有单一的 `<Progress>` 导出——请选用具体的进度组件。）

`CountdownRing` 按**截止时间**（`Date` 或 ISO 字符串）倒计时，而非按持续时间：它在组件重新挂载及标签页切至后台后依然保持准确，而持续时间计时器在这两种场景下都会出错。`totalMs` 仅作为填充比例的分母——若省略该属性，圆环将从满格开始倒数。当剩余时间低于 `warningThresholdMs` 时会切换为 `warningColor`，超过截止时间后切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比，附带增减方向渲染）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此从 `Card` 继承的 `title` 也是一个有效属性——但它表示的是**卡片标题**，而非统计指标。若向卡片同时传入 `title` 和 `total`，则会渲染出带有标题但下方统计数值为空的界面，这也是错误配对在初看之下不容易显得破损的原因。在窄容器中，`StatCard` 会使用行内容器查询（提供 `icon` 时设置 `containerType: 'inline-size'` 与 `containIntrinsicInlineSize: '12rem'`）：文本列能够正常换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏限制在 `maxWidth: '100%'` 以内，且装饰性的 `icon` 容器（`aria-hidden="true"`）在宽度小于 `10rem` 时会自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作栏 |
| `disablePadding` | `boolean` | `false` | 移除内容区域内边距 |

Card 扩展自 MUI 的 `Card`，因此所有 MUI 属性（`onClick`、`elevation`、`sx` 等）均可直接透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中排列——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；加载失败或未提供时回退显示首字母缩写 |
| `name` | `string` | — | 用于生成首字母缩写与 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 在线/离线状态指示点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退结果是**确定性的**——相同的名称始终生成相同的颜色与首字母缩写，因此即使没有头像照片，也能在视觉上稳定区分不同用户。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标叠加层，使用 `<CountBadge>` 辅助组件（搭配 `count` / `max`）会更加顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 用于限制显示数值的上限并附加 `+` 后缀（如 `99+`）；`variant="dot"` 则显示不带数字的彩色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用中的表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们内置了筛选、排序、分页以及行操作功能。

`<Table>` 采用配置驱动——直接传入 `columns` + `data`（而不是像 MUI 那样组合使用 `<TableRow>` / `<TableCell>`）：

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

从 Prism 0.4.13 开始，可以在用于标识每条记录的列上设置 `rowHeader: true`。其单元格会成为原生行表头，这样屏幕阅读器在读取其他列的度量值时也能同时识别对应的记录。
该组件还支持 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` —— 为当前页的每个分组渲染一个带标签的 `<tbody>`，其中不可选的 `data-group-header` 行会被 `TableViewport` 方向键导航跳过且不计入分页数量，同时在行回调中保留原始页内索引）以及 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用有界且支持键盘聚焦的 `TableViewport`，并提供可本地化的 `scrollLabel`。分页栏位于滚动区域之外，并会根据容器宽度自适应调整（省略 `onRowsPerPageChange` 时隐藏每页行数选择器、对当前页大小去重，并在重新打开分页菜单时重置流动焦点）；`maxHeight` 用于限制行数展示高度。吸顶表头单元格使用不透明的主题表面背景。当带有 `onRowClick` 的行本身获得焦点时，可响应 Enter 和 Space 键；来自嵌套控件的键盘事件则保留其原有行为。

使用 `TableColumn.minWidth` 或表格自身的 `sx` 来保证列宽的可读性。`AdminDataTable` 接收用于整个表格的 `minWidth` 以及用于单个列的 `ColumnDef.minWidth`。对于组合式 MUI 表格，可直接复用同一个视口容器：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页栏保持在 `TableViewport` 之外。它仅负责提供滚动区域，不处理行数据、排序或第二套分页实现。

对于需要在同一数值区间内进行对比的场景，当屏幕阅读器用户与视力正常的用户都需要结合视觉标记查看精确数值时，`@omnitron-dev/prism/components/table`（也从 `@omnitron-dev/prism/components` 和根入口重新导出）导出了 `ComparisonScale`（以及 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 会渲染一个原生的 `<table>`，包含行表头、装饰性的 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值。每行使用四种可区分的标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 渲染在区间起点，`null` 渲染 `missingLabel`（默认为 `'—'`）且不显示标记；非法的区间边界、重复的 ID、不支持的形状或超出范围的值都会抛出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（同时也从 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 和 `@omnitron-dev/prism` 重新导出）提供了一个基于 `TableViewport` 构建的服务端分页、排序、可选择管理表格，通过显式分离读取状态来确保在查询或权限变更时绝不会泄漏陈旧的行数据或过早显示的统计总数。

| 状态 | 属性 | 渲染行为 |
| --- | --- | --- |
| 首次读取或作用域变更 | `loading={true}`（优先级高于 `refreshing`） | 在表格上设置 `aria-busy="true"`，在繁忙表格外部渲染一个 `role="status"` 标签（`loadingLabel`，默认为 `'Loading data…'`），显示 `aria-hidden` 骨架屏行，并隐藏先前的行数据、`loadError`、`renderExpanded`、`bulkActions` 和 `TablePagination`（避免过早出现 `0–0 of 0` 统计）。 |
| 同一已授权页面正在刷新 | `refreshing={true}` 且已确认存在 `data`（`loading={false}`） | 设置 `aria-busy="true"`，在表格外部播报 `refreshingLabel`（默认为 `'Refreshing data…'`），以只读方式保持当前行和分页范围可见，禁用排序、选择、`TableViewport` 键盘导航和分页，隐藏 `bulkActions` 和部分 `loadError`，在 `<tbody>` 上设置 `inert`，将键盘焦点从带键的行（`rowKey` 或 `row.id != null` / `data-keyed`，同时保持交互式行的 `tabIndex={-1}`）停靠到 `TableViewport`（`[role="region"]`），并在干净刷新完成后将焦点恢复到该精确的 DOM 节点（若发生分页/排序变更、用户交互或该行丢失则取消恢复），同时阻止单元格或展开行内部 **React portals** 的指针、点击、变更、提交和键盘激活事件（保留 `Tab` 和 `Escape` 用于焦点移动和关闭）。 |
| 无可用行时的刷新 | `refreshing={true}` 且 `data={[]}` | 仅渲染 `refreshingLabel` 状态与 `aria-hidden` 骨架屏；隐藏 `emptyMessage`、`loadError`、分页和 `Previous page`。 |
| 确认查询结果为空 | `data={[]}`, `total={0}`, `!loading && !refreshing`, 无 `loadError` | 渲染 `<EmptyIcon />` 和 `emptyMessage`（`role="status"`），不显示分页范围，并将排序表头渲染为不可交互的普通文本。 |
| 后续分页为空 | `data={[]}`, `total > 0`, `!loading && !refreshing`, 无 `loadError` | 播报 `paginationLabels.emptyPage`（默认为 `'No rows on this page'`），并在 `page > 0` 时渲染一个可聚焦的 `Previous page` 按钮（`paginationLabels.previousPage`），而不显示误导性的分页范围。 |
| 读取失败 | 非空的 `loadError`, `!loading && !refreshing` | 当 `data={[]}` 时：显示 `loadErrorLabels.empty`（`'Could not load this data'`）及错误详情，抑制 `emptyMessage` 和分页，并在 `page > 0` 时保持 `Previous page` 可用。当 `data.length > 0` 时：在现有行上方渲染一个警告横幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不会在内部缓存历史分页数据。当省略 `onPageSizeChange` 时，其分页控件会隐藏每页数量选择器、对当前 `pageSize` 去重，并在重新打开菜单时重置菜单焦点。**仅当**已认证用户、权限、工作区、筛选条件、排序和页码均未改变时，才应启用 `refreshing`。只要其中任何一项发生变化，都请清空先前的 `data`、`total`、`selectedKeys`、已打开的行菜单以及 `loadError`，设置 `loading={true}`，并丢弃来自过期请求的延迟响应。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题默认值中（颜色、网格线、提示框、字体）。请始终通过它来配置，而不是直接传递原始 ApexCharts 选项——这能保持整体主题的一致性。

独立的 `components/chart` 入口可避免将图表代码打包进应用的主组件导出桶中。绘图库采用懒加载。指定数字高度可在加载期间预留图表空间；在 flex/grid 工作区中，外层容器支持收缩。提示框和图例会自动继承当前激活的主题，包括自定义 CSS 变量前缀。当系统启用 `prefers-reduced-motion` 时，即使调用方开启了动画也会被禁用。

对于运维时序数据，请使用直线连接、明确标注单位以及本地/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间，而饼图/环形图的顶层 `number[]` 仍保持纯数值类型）。缺失采样点请使用 `null`（`y: null`）；切勿用零替代或跨长间隔直接连线。请提供无障碍名称（`role="img"`、`aria-label`），并在需要精确数值时提供表格形式的替代视图。选择控件应当是放置在图像外部的普通键盘可操作按钮。`ChartLegends` 会自动换行处理过长的标签。

支持的 `type` 取值包括：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片作为 **children** 传入（而不是通过 `slides` 数组属性）：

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
| `autoplayInterval` | `number`（毫秒） | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（像素） | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh" />

使用 `useLightbox` 管理开关与当前索引状态，然后将 `getLightboxProps()` 展开传递给 `<Lightbox>`（接收 `slides` 数组）。不存在 `controller` 属性：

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

支持键盘导航（方向键、Esc）、缩放控制、缩略图、计数指示器以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点、平移地图或清除选择。该示例使用打包的地图 Worker 及其自带数据运行。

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

新增特性：通过 `ratio` 设置宽高比容器（无布局偏移）、加载失败时回退（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在显示 `fallback` 或 `src`/`srcSet` 为空时也会渲染）、默认懒加载（可通过 `disableLazy` 禁用）以及可选的加载中 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）当源属性更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）时，会推进内部渲染代数，同步重新挂载底层 `<img>` 并忽略来自被取代请求的过期 `onLoad`/`onError` 回调，从而避免在快速的 `A → B → A` 切换过程中出现旧像素闪烁。

对于交互式头像或横幅上传/更换界面，可从 `@omnitron-dev/prism/components/image` 导入 `<ImageAction>`（与 `Image` 和 `ImageWithDefault` 一同导出）：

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

`ImageAction` 将 `<Image>` 包装在一个带有居中 `CameraIcon` 的无障碍 `ButtonBase` 中（支持 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；请将任何移除操作保留为同级按钮，而不要在其中嵌套交互式元素。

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

每个标签对象的结构为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签大小。设置 `variant="list"` 则会改为渲染排序列表。`onTagClick` 会接收完整的标签对象。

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
| `links` | `BreadcrumbLinkProps[]`（`{ name, href?, icon? }`） | — | 面包屑路径列表 |
| `heading` | `string` | — | 显示在面包屑上方的页面标题 |
| `activeLast` | `boolean` | `false` | 保持最后一个面包屑可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` 组件 |

传入 `linkComponent`（例如 react-router 的 `Link`）以保持面包屑链接在客户端跳转。为上级项提供真实的目标地址，并让当前页面不带 `href`。当前页面会通过 `aria-current="page"` 进行无障碍播报。返回链接、面包屑链接以及折叠溢出链接均强制要求至少 `24 × 24` px 的交互目标尺寸。本站已包含 Prism 修正，可在水合（hydration）完成前让两级内容在当前主题下均保持清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器配合使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 管理展开与锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

菜单项结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。另外还导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层导航站点的多列下拉菜单。它采用配置驱动——传入一个 `data` 数组即可（没有 `<MegaMenuColumn>` 子组件）。可使用自动适配的 `MegaMenu`，或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent` 进行导航（而非 `href`）；`icon` 为 `ReactNode`。`<NavCardGrid>` 基于 `minTileWidth` 自动换行（而非固定 `columns` 列数）：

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

由 `data` 属性驱动——一个包含分组对象的数组，每个分组带有可选的 `subheader` 和 `items` 数组（激活状态会自动从路由推导）：

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

可直接传入 React 图标元素，或者传入字符串图标键并搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 映射（若未提供 `render.navIcon`，字符串键将按字面文本渲染）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 为显式布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载条——在路由切换期间显示。将路由当前的 `pathname`（以及可选的 `search`）传给它；当这些值发生变化时，加载条即会完成：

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

默认为水平方向；传入 `orientation="vertical"` 可切换为侧边垂直步骤条。`StepperActions` + `useStepper` 封装了下一步/上一步/重置的状态联动。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏并渲染当前激活的面板。`onChange` 会直接接收新的选中值。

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

当你需要在组件外部管理激活值状态时，可以使用 `useTabs` Hook。

非受控选项卡会自动选择一个未禁用的项。如果所有项都被禁用，则没有激活的面板。在受控模式下，如果 `value` 缺失或对应的项被禁用，所有内联面板同样处于非激活状态。对于只读预览或等待水合的视图，可以在禁用选项卡栏的同时，将选中状态保存在受控的 `value` 和 `onChange` 状态中，并在禁用选项卡栏外部（或通过外部 `panelId`）渲染初始内容；随后启用选项卡时即可激活该选中项。当省略 `content` 时，可在 `TabItem` 上传入 `panelId` 将选项卡关联到外部面板；设置 `compactBelow`（`Breakpoint | number`）可通过 `ResizeObserver` 测量选项卡栏的弹性槽位宽度（不包含 `action`），并在低于阈值时切换为 `NativeSelect`——在模式切换时平滑转移焦点、保持选中项而不触发 `onChange`，并将面板角色切换为 `role="region"`（可关闭选项卡在所有宽度下均保持选项卡形态）。

若需支持单个选项卡关闭，请在每一项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该选项卡的一部分，当选项卡获得焦点时，按 **Delete** 键也会请求关闭。点击关闭不会选中非激活的选项卡。`closeDisabled` 可暂停关闭功能同时保留选择能力；`closeLabel` 用于提供本地化的无障碍名称。同样的选项也适用于 `TabPanel` 子组件。关闭行为仅作为请求发出：调用方负责确认逻辑和移除操作，并在受控模式下负责更新选中项。移除后，焦点会自动移至下一个可用选项卡；如果关闭的是最后一个选项卡，则移至前一个选项卡。当所有选项卡都被移除时，调用方应将焦点移至新建控件或其他合理的下一步操作元素。默认情况下选项卡仍为不可关闭。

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

用 `<ScrollSpyProvider>` 包裹内容，使用 `<ScrollSpySection id="…">` 标记每个需要跟踪的区域，并通过 `useScrollSpy()` Hook 读取当前视口中的区域（`activeId`）来驱动你自己的导航。没有一体化的 `<ScrollSpy items={…}>` 导航小部件：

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

通过 `activeId` 跟踪当前处于视口中的章节，常用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由变化时将窗口滚动回顶部——只需传入路由当前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航时重置滚动位置，而不是浮动式“返回顶部”按钮。如需实现后者，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨浏览器的原生滚动条样式定制。在使用精细指针设备时，滑块在空闲状态下保持透明，并在容器悬停或内部获得键盘焦点时显示。显示或隐藏不会改变滚动视口（scrollport）的尺寸。触摸输入和强制颜色模式（forced-colors）会保持原生控件的可发现性。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可使滑块持续显示。`hideScrollbar` 仍然可以显式隐藏滚动条同时保留滚动功能。共享的 CSS 基线使嵌套溢出区域也具备相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是集成了 react-hook-form 的输入组件**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等具体组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都会扩展 MUI 的 `TextField` 属性，并额外提供：

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 针对单个字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 消息会自动传入各字段（支持 i18n）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

用于展示状态或分类的小型标签芯片（并非 HTML 表单 `<label>`）。通过 `color` + `variant` 来呈现状态徽标；内置 `StatusLabel` 和 `BooleanLabel` 预设：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。变体支持 `soft`（默认）、`filled`、`outlined` 和 `inverted`。带颜色的 soft 标签会基于半透明填充叠加主题纸面背景（paper surface）后的合成颜色来计算对比度，而非仅与纸面背景色对比。它们会在需要时借助 Prism 的扩展色调色阶，选择小号文本对比度至少达到 4.5:1 的色调。这同样适用于在深色模式下带有反转色调角色的预设。inverted 标签则使用其白色表面进行对比度比较。

颜色仍绑定到主题的 CSS 变量与自定义前缀。对于没有合适色调的普通 MUI 调色板，或只能由浏览器解析的品牌色，将回退至语义化文本色。`sx` 可用于覆盖外观表现；更改表面色或文本色时，请注意检查最终的对比度。请配合文字状态使用颜色，并在缩放的可视化图表中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串）——省去你在每个调用点手动接入 `useDebounce` 的麻烦。组件内置清除按钮。`aria-label` 用于独立于占位符命名输入框；`clearTooltip` 用于命名清除按钮。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驱动的对话框组件——将 hook 的返回值展开传入即可（日期为 Day.js 值）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；传入 `translations` 可本地化该对话框（包括用于首次打开对话框时按需加载 `@mui/x-date-pickers` bundle 的 `loading`、`loadError` 和 `retry`——加载期间 Escape 与取消按钮保持可用，应用按钮会等待字段加载并完成校验，若加载失败则会显示带有重试控件的 `role="alert"` 横幅）。此外还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 可打开对话框，且即使在加载期间也会同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“持续多久”的输入场景（如 TTL、超时时间）。其值为**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（秒）。传入 `labels` 可本地化时间单位文本。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

支持国旗图标与搜索的 ISO 3166 国家/地区下拉选择器。该组件**不内置任何资源**——调用方需自行提供 `options` 列表（以及可选的 `getFlagSrc` 解析器）；Prism 不会打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值与变更回调均为小写的 ISO 3166-1 alpha-2 代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收**预设值**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——而非裸数组：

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

变更会在编辑器事务中同步派发；请在宿主侧对开销较大的持久化或预览操作进行防抖处理，而非在权威草稿上防抖。
禁用的工具栏项会将 `disabled` 直接透传给 `ButtonBase`，从而使不可用命令在 Tab 导航中被跳过且无法被激活；`useToolbarState` 会独立评估 `canUndo` 和 `canRedo`，因此空的撤销栈绝不会禁用重做操作。

若路由不需要语法高亮或编辑功能，为获得更小的打包体积：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，即可获得相同的工具栏预设与普通可编辑代码块（保留代码块语言属性），而无需打包 lowlight 语法高亮库或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，用于只读展示而不引入编辑器依赖。

存储格式为 TipTap 的 JSON 文档——在编辑与查看视图间可移植、支持全文检索索引，且比原始 HTML 更安全。（渲染器的导出名称为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码，请在应用入口处导入一次样式表。该渲染器会根据接收到的内容自动选择格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 和 `routerLinkComponent`（传入路由感知的 `Link` 以保持内部链接为客户端跳转）。

若需在不引入语法高亮语言包的情况下渲染 Markdown 和经过净化的 HTML，请从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（以及 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"` 和可选的 `math`（同时懒加载 KaTeX 与 `@omnitron-dev/prism/components/research/styles.css`，支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 以及围栏 `math`/`latex`/`tex` 代码块，同时避免误匹配诸如 `\$5` 的货币数值，并在剪贴板复制时复制纯净的 TeX），并且不包含 `rehype-highlight`（`content-renderer` 中的 `Markdown` 在 `MarkdownView` 基础上封装了语法高亮，并共享相同的 `math` 属性）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它通过 `triggerKey`（默认为 `'k'` + 平台 Meta 键）自主管理打开状态——只需传入 `actions` 即可：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题与关键词模糊匹配；支持方向键与 Enter 选择；按 Esc 关闭。传入 `open` / `onOpenChange` 可切换为受控模式。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

位于管理表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中管理：声明 `filters`（类型为 `FilterConfig[]`），维护单个 `values` 对象，并通过一个 `onChange` 统一更新：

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

每个筛选器配置为 `{ key, type, label, options?, … }`。该模块还导出用于管理表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`（也可以单独从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 导入 `AdminDataTable` 以及从 `@omnitron-dev/prism/components/admin-filters/status-chip` 导入 `StatusChip`，从而避免将完整筛选工具栏和图标汇总导出打包进路由分块）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可本地化行选择复选框与选中状态提示。（不存在 `<AdminFilters>` 导出，也不内置另存为视图功能。）控件会在可用宽度内自动换行。`search` 筛选器会扩展以利用剩余空间；选择框和范围控件会在即将溢出前自动收缩。每个工具栏请仅使用一个防抖搜索字段。

日期范围使用 `<key>From` 和 `<key>To` 存储；数值范围使用 `<key>Min` 和 `<key>Max` 存储。更新日期范围时会在单次 `onChange` 中同时发出两端值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框和日历弹出层；在单个 `date-range` 项上设置 `placeholder` 会覆盖共享的日期范围占位符。部分填写的范围（包括数字零）也会被视为激活状态并可被重置。`onReset` 允许宿主恢复其自身的默认值。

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

左右锚点请使用 `width`，上下锚点请使用 `height`（没有预设的 `size` 属性）。可通过 `variant` 属性切换变体：
- `temporary`（默认）——浮层覆盖，点击遮罩背景时关闭
- `persistent`——推移页面内容
- `permanent`——始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包裹容器（提供一致的区块 `gap`，以及可选的 `fill`）。它**不会**渲染标题或面包屑头部——请在其上方自行组合 `<Breadcrumbs>` + 标题，或使用页面布局组件。面包屑请使用独立的 `<Breadcrumbs>` 组件（见上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面列表，使用 `DocSectionNav` 展示当前页面内的标题目录。请为每个页面提供稳定的 ID 和 `href`，以便支持在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局中，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同行为：将其根节点放置在可滚动的 `nav` 或 `aside` **内部**，并在服务端与客户端保持稳定的标题和首项 ID。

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

Lumen 会为每个文档收集一个初始化器，并兼容键盘焦点、侧边栏内的锚点片段目标以及读者的手动滚动操作。在没有收集型渲染器或被禁用时，该服务端 Hook 会返回一个空对象。即使禁用脚本，当前链接仍会保持标记状态且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入 `items` 数组即可（没有 `<Accordion.Item>` 子组件）。默认仅允许展开单个面板；传入 `multiple` 可允许同时展开多个面板：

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

条目数据结构：`{ id, title, subtitle?, content, icon?, disabled? }`。同时还导出了便捷封装组件 `<SimpleAccordion>`；它会在 `AccordionSummary` 上基于 `useId()` 分配确定性的 `id` 和 `aria-controls`，同时在 SSR 和水合期间完整保留外层的深层链接 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；这里没有通用的 `<Animate type="fade-up">` 入场包装组件）：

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

内联 SVG 并通过 CSS 遮罩应用颜色（默认使用 `currentColor`——也可传入任意 CSS 颜色，例如通过 `sx` 传入主题令牌）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为每种颜色单独导出图标副本即可为图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（支持主题模式、布局和配色预设）。使用 `<SettingsProvider>` 包裹应用，挂载一次 `<SettingsDrawer>`，然后通过 `useSettingsDrawer` Hook 打开它——没有带 `open`/`onClose` 属性的单个 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）托管，并持久化到 localStorage。在 `<SettingsDrawer>` 上传入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）即可本地化抽屉标题（已关联至 paper 的 `aria-labelledby`）、面板控件及主题模式名称。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更动态流（没有单个 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合 `<ChangelogEntry>` 子组件）：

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

## 无障碍访问 — 覆盖全目录组件 {#accessibility--across-the-catalog}

每个交互式组件均具备：

- **焦点管理** — 模态框和抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** — 菜单、选项卡、步骤条、命令面板和灯箱均提供完整键盘操作支持。
- **ARIA 角色** — 正确配置 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 为纯图标按钮和状态指示器提供 `srOnly` 样式辅助函数、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果** — 动画遵循 `prefers-reduced-motion`。

按钮 / 输入框 / 选择框继承了 MUI v9 的无障碍基础能力，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都直接通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 会直接通过 props 传递 `ref`——无需额外套一层 **`forwardRef` 包装器**，调用方也无需使用 `React.forwardRef`。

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

需要暴露命令式句柄的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型——调用方拥有完全一致的编码体验，无需在消费端编写 `useImperativeHandle` 样板代码。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于带插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧式的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法为保持向后兼容仍可使用，但在 MUI v9 开发模式下会发出弃用警告——请在修改相关调用点时逐步迁移至 `slotProps={{ input: { … } }}` 等形式。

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

以下控件请通过组件聚合入口导入。[包索引](../../reference/api-index.mdx) 中列出了地图和研究编辑器等大型功能模块的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出组件 {#also-exported}

以下组件也由 `@omnitron-dev/prism/components` 导出，但此前未在此目录中单独收录。此处列出它们的真实类型签名而非凭空编写示例——主要目的是补全它们的存在说明。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 的虚拟滚动列表。会在行挂载时动态测量高度，因此**支持可变行高**，展开单行也不会破坏滚动。请保持 `getKey` 稳定并在重新排序时传入新的 `items` 数组，以便缓存的行高测量值在滚动和无关父组件重渲染时得以保留。当父容器未限制高度时（例如在 Dialog 内部），请设置 `maxHeight`（此时会应用 `contain: 'content'` 而非 `'strict'`，使自适应高度的视口保持可见）。`onEndReached` 会依据 `loadMoreThreshold` 测量实际滚动距离，并在每次触达阈值时触发一次（当追加的尾部内容仍在阈值范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | styled `div` | 内容渲染器绘制内容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带有可选紧凑导航栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位于 `@omnitron-dev/prism/components` 和 `content-renderer`）包含语法高亮功能；`MarkdownView` **仅**从 `@omnitron-dev/prism/components/markdown-view` 导出（不在 `@omnitron-dev/prism/components` 中），用于渲染经过净化的 Markdown + HTML 且不包含高亮语法解析器；两者均支持通过 `math` 按需懒加载 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 从指定图标集中渲染单个表情符号，无需加载选择器的完整数据集（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态按单个 `native` 字形隔离） |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时自动回退到图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入文档流内部而非页面边缘的提示框。表单错误提示策略请参阅[表单](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 无需 Provider 的消息提示条——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专为 `usePopover()` 配套构建的弹出框组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出数量统计的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 图例行组件，可脱离图表独立使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏加载占位符 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是上文介绍的导航公开 API。组装这些预设的底层部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目在四种预设无法满足需求时构建自定义导航形态。请仅在确有需要时使用这些底层组件；上述预设组件已内置完整的无障碍行为支持。

### 其他页面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立文档页面：[地图](./maps.md)。`Field.*` 表单输入组件位于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 新增了一条保留源码的 Markdown → 类型化文档 → React 渲染路径（并导出独立的 `ResearchDiagram`，支持通过 `embeddedMedia?: 'inline' | 'text'` 在加载 Mermaid 之前仅允许纯文本流程图，同时将非 Mermaid 引擎保留为源码块）。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框（admonition）、选项卡（tab）、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性中保留了源码位置。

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

使用 `$...$` / `$$...$$` 编写数学公式，使用 `mermaid` 代码围栏绘制图表，并使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏插入已注册的小组件（widget）。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 使用指令语法。自定义小组件是普通的宿主自有 React 组件，带有显式的版本化属性（prop）校验。文档源码无法导入 JavaScript、注册组件或授予权限。注册表归属于各个文档，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍继续支持现有的全局注册，而 `ResearchDocument` 则禁用了继承。

原始 HTML 和不受支持的语法结构会保持惰性并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式（trust）并限制宏展开与体积的条件下运行。Mermaid 源码无法修改渲染器配置；渲染出的 SVG 会经过净化处理并以隔离的 SVG 图像形式展示，在保留布局样式的同时不会将受文档控制的 CSS 注入页面。活动元素和链接会被移除；浏览器图像边界会禁用脚本和外部资源。主题变更会按顺序串行处理。图表在不超过其固有宽度时居中显示，在窄屏幕上先缩放至 75%，然后再触发横向滚动；自定义渲染器可复用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。当渲染使用显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、带额外冒号的嵌套提示框、按字面量处理的未匹配起始标记、位于代码/数学公式/原始 HTML 内部的完整围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框）的内容时，请传入 `sourceProfile="docusaurus"`。对于不受信任或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 和来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 均支持 `embeddedMedia="text"`，用于在显示图像描述的同时保持普通链接可点击。源码/AST/块/边数量限制仅约束可接受的输入规模，**而非执行时间**：Mermaid 在浏览器主线程上运行。宿主自有的小组件必须独立遵守宿主的无障碍访问、资源、网络与权限策略。该渲染器仅负责展示，不提供证明校验或特定领域的证明语义。宿主负责维护不可变的修订版本标识、摘要校验、授权与发布。未知或失败的块会保留源码，而不会伪装成已通过校验。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一款面向块的科技文档编辑器，底层使用 Tiptap/ProseMirror，并遵循与 `ResearchDocument` 相同的 Markdown、数学公式、图表和小组件契约。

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

`initialSource` 刻意设计为仅用于初始化，而非在每次击键时受控同步的字符串。在加载其他版本或显式解决冲突时，请替换 React 的 `key`。`onChange` 会同步接收一个不可变的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而不是内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突处理与协同编辑均由宿主负责。

| 属性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未修改的块将保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免整个应用重新渲染。 |
| `ref` | `getSnapshot()`、`focus()` 以及 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 源码长度限制（以 UTF-16 代码单元计），受限于研究文档解析器的全局上限。 |
| `labels`, `previewLabels` | 编辑器控件与共享科技预览区域的文本标签。 |
| `widgets` | 显式的、作用域受限的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主额外提供的 `{ id, label, source, keywords? }` 块插入模板。 |
| `blockControls` | 显示单个上下文块边栏（默认为 `true`）。隐藏时键盘命令仍然可用。 |
| `className`, `sx` | 兼容主题的展示样式自定义。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格均具备可编辑结构。块级公式、图表、已注册小组件以及不受支持的语法会作为原子块保留源码，并提供科技内容预览与源码编辑对话框。上下文边栏会在悬停或选中的块旁提供插入入口和块菜单。拖动拖拽手柄可重新排序；在触控设备上可使用菜单操作。按 Ctrl/Command + Alt + Up/Down 无需指针设备即可移动当前块。这三种操作路径共用基于标识的 ProseMirror 事务，会拒绝过期的标识，并在移动段落时保留光标位置。每次独立的块操作都是一个独立的撤销步骤，与相邻的键入操作相互隔离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个边栏；科技内容不会被复制到第二个可编辑的 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换至 `readOnly` 会关闭已打开的编辑对话框并锁定事务命令。不受支持的表格跨行/跨列合并以及超出预算的操作会被拒绝，而不会静默扁平化或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected` 并保持对话框打开，完整保留用户的输入。

未修改的块会保留原始换行符与语法。经过编辑的受支持块会使用 Markdown 转义进行序列化。这**并不**意味着每次编辑后都能实现逐字节完全保留：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子节点、不透明的科技源码以及受支持的格式均会保留。引用式链接、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 并非稳定的发布或引用 ID；请在应用模型中自行维护不可变的版本标识和源码定位器。

科技预览仅在接近视口时激活。React 不会在每次事务时重新渲染父级文档；未更改块的序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，React 节点视图同样存在开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不对常数时间编辑或任意文档规模做出保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个用于展示类型化知识关系的可配置 React Flow 画布。数据模型独立于 React Flow 节点坐标。关系本身是一等节点，包含有序且具名的输入和输出出现位置（occurrence），而不会被扁平化为互不关联的成对边。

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

该组件不对关系进行认证。关系代表引用、假设、推导还是其他含义，均由宿主决定。担任不同角色的重复参与者会被保留，且允许存在环。输入校验会拒绝重复标识和悬空引用。实体 ID 与关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ---- |
| `data` | 包含实体与关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体与关系节点总数；默认为 300。 |
| `labels` | 本地化的控件、操作说明与诊断信息文本。 |
| `onSelect` | 实体或关系选择回调，包括清空选择。 |
| `layout` | 由宿主提供的 `KnowledgeProjection` 坐标。 |
| `onLayoutChange` | 拖动后的视觉坐标变更；不属于语义图变更。 |
| `renderDetails` | 宿主提供的选中对象详情检查器。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间在画布空间中的最小间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签自动换行前的最大宽度（画布单位）；默认为 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱画布共享选中状态。展开控件会打开一个支持无障碍访问的全屏工作区，其对话框会从可见的图谱标题获取无障碍名称（`aria-labelledby`），同时保留当前选择和布局；按 Escape 键或点击收起按钮会关闭对话框，并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图为空间导航提供了替代方式。有界邻域仅在包含某条关系的所有端点时才将其纳入。UI 会显式报告被省略的关系。大型图谱初始会展示一个索引，由用户从中选择某个邻域；该视图中缺少某条边并不代表关系不存在。请仅传入已授权的数据：此展示预算并非访问控制、存储限制，也不能替代服务端分页。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个经过尺寸测量的放置层。每个有序出现位置都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框尺寸，对较长的角色名称进行换行，并将标签框放置在避开其他标签与节点的位置。发生偏移的标签会通过一条虚线引导线连接到各自路径的中点。对于测量得到的几何结构而言，标签放置是确定性的；它并不保证全局最小布局，也不通过位置来编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放操作变换的是同一套世界坐标几何体。自适应视图（fit）控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户当前的视口。所有已纳入的边都会保持挂载，因此视口裁剪不会静默丢弃角色或改变其位置。`visibleBudget` 仍然会限制纳入的关联投影规模。选中一条连线可检查其所属关系以及完整的有序端口列表；可搜索索引依然可作为键盘操作的替代方式。使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点。

### 引擎选择与适用范围 {#engine-choices-and-scope}

科学编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免引入第二套互不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件体系；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自采用不同的集成契约。对于此类工作负载而言，没有任何一种方案天生就更快。当前选型将 Prism 由宿主掌控的 MUI 设计、Markdown 保留以及科学渲染统一在同一契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅与隔离的 React 渲染提供了设计依据。

可检查的交互式关系图采用 React Flow 构建。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化投影以及有界视图的实现。在实测具体规模后，诸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作为宿主层的聚合概览可选方案。当前组件并非无限制的百万节点画布，也不是语义推理引擎。这两个组件均支持由应用自行掌控的标签、数据、策略与扩展注册表；两者均不依赖特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 内核独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互样式既不是存储格式，也不是证明模型。实时协作、持久块标识、离线草稿、特定领域的语义命令以及证明校验均需要显式的宿主协议，并非块级控件所隐含的能力。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另有一组包含 2000 个块的输入采样用于记录从 beforeinput 到动画帧的耗时；这些属于本地诊断性测量数据，而非现场 INP 指标或“最快编辑器”声明。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助工具 | 入口路径 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情符号选择器（约 80 kB gzip 压缩数据集；建议通过其子路径导入以限制在路由作用域内） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 不含选择器搜索目录的单个表情符号字形渲染器 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 不含语法高亮规则的安全净化 Markdown + HTML 渲染器（支持 `math` 以按需懒加载 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定宽高比图片及支持无障碍访问的头像/横幅操作按钮（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 独立的文件上传表单字段，不包含日期/时间选择器或编辑器打包产物 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 适用于 `<Dialog scroll="paper">` 在 `sm` 断点以下的可复用移动端底部抽屉样式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 可选的纸片（Chip）样式辅助工具，用于对无空格长标签进行换行同时保持图标/删除控件不被压缩 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 独立的 Mermaid 图表块，支持 `embeddedMedia="text"` 文本流程图白名单 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 围绕 MapLibre 控件按优先级排序的非重叠地图标注布局 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 无编辑器依赖的只读结构化 TipTap 内容展示组件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 支持无障碍访问的共享范围数值对比表，使用不同 SVG 形状区分 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持无障碍访问且保留焦点的不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 服务端中立的精确十进制与币种金额格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不依赖 React 或 MUI 的服务端中立更新监控工厂函数 |
| `<Rail>` | `@omnitron-dev/prism/components` | 支持 CSS 滚动吸附的水平条目轨道，具备响应式 `itemWidth` 与悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具备区域感知的倒计时状态纸片（Chip），按 `later` → `soon` → `urgent` → `overdue` 状态流转并附带 `<time>` 提示框 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 展示位，带有保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴折叠面板状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助工具 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透折叠插件及 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需导入组件 {#opt-in-component-imports}

Console 通过专用的包入口导入其组件。在发布的构建产物中，每个入口都同时包含 JavaScript 代码与类型声明，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈和数据表格等组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（另为 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 提供了专用的 `*/styles.css` 样式表子路径）。

对于 `PrismProvider` 及其核心 Hook，请使用 `@omnitron-dev/prism/core`（对于无需 `stylis-plugin-rtl` 的固定从左到右布局应用，可使用 `@omnitron-dev/prism/core/ltr`）；对于轻量级 MUI v9 原语和 `PrismDatePicker`，请使用 `@omnitron-dev/prism/ui`；对于布局组合，请使用 `@omnitron-dev/prism/layouts`；对于状态存储，请使用 `@omnitron-dev/prism/state`；对于 RPC 与鉴权守卫，请使用 `@omnitron-dev/prism/netron`；而在需要避免客户端 UI 依赖时，则可使用服务端中立的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根汇总入口（barrel）仍保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 基于组件构建的整页组合模块
- [布局](./layouts.md) — 壳层框架组件
- [表单](./forms.md) — `<Field>` 与模式驱动表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题](./theme.md) — 色彩、排版与深色模式
