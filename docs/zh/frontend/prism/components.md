---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各微件的逐组件参考文档。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# 组件目录 {#components-catalog}

选择一个任务，试运行示例，并打开 **Source code**（源代码）查看 TypeScript 代码。
即使禁用 JavaScript，该参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 说明错误或展示进度 | [状态与反馈](#status--feedback) |
| 提供重新加载而不丢失草稿 | [更新通知](#update-notices) |
| 展示记录数据 | [数据展示](#data-display) |
| 在页面间切换 | [导航](#navigation) |
| 收集用户输入 | [表单](#input--form) |
| 编排页面结构 | [布局工具](#layout--utility) 或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout) 或[研究工作区](./research.md) |

使用[区块](./blocks.md)构建完整的屏幕区域。
在集成组件之前，请查看[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此示例初始处于有效状态。选择 **Show validation error**（显示校验错误）以查看
`FormAlert`；该消息仅属于当前示例。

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
| `title` | `ReactNode` | — | 加粗的首行标题 |
| `onClose` | `() => void` | — | 关闭回调（仅在 `closable={true}` 时渲染关闭按钮） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （派生值） | 自定义图标（或设为 `false` 隐藏图标） |
| `closable` | `boolean` | `false` | 显示关闭按钮（`onClose` 渲染按钮的必要条件） |

**`<FormAlert>`** 是**内联**表单错误的标准展示组件——toast/snackbar
仅保留用于瞬态后台事件。它默认使用 `severity="error"`；请将消息作为
**children** 传入（不存在 `error` 属性）。与 `react-hook-form` 配合使用：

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

当新构建到达时保持编辑器处于挂载状态。每个应用创建一个监视器，
并将其通知渲染在路由器的上方。读取器归属于你的应用。在此示例中，
服务端在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含匹配的 `<meta name="build">`。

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

上方的读取器仅对比构建 ID。对于维护场景，请使用能够显式授权或结束
维护挂起的可信状态端点。在启用阻塞式响应之前，请先确定如何展示每种状态。

| 快照 | 用户看到的内容 | 变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞式公告 | 可选的 `checkAt`（Unix 毫秒时间戳）会请求再次读取。到达该时间并不会触发挂起。 |
| `holding` | 带有必填 `title` 的模态框 | 经过验证的状态，或在收到已认证的维护拒绝响应后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞式通知保持打开 | 处于挂起状态期间读取失败或连接中断。可提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞式通知 | 检测到不同的构建版本或 Vite 预加载错误。仅凭资源加载错误本身无法证明存在更新。 |

`useUpdateMonitor` 会随所属组件一同启动并释放观察器。
默认轮询间隔在正常情况下为 60 秒，处于阻塞状态时为 5 秒。
读取操作在 5 秒后超时。标签页隐藏或离线时会停止轮询，并在恢复后
重新检查。仅靠一次失败的读取无法清除挂起状态。请将表单保持挂载在
模态框后方。按 Escape 键和点击遮罩层均无法关闭该模态框。监视器绝不会
重新加载标签页或重试用户操作。
如需在早期引导模块或服务端无关代码中初始化监视器而不引入 React 或 MUI，
请从 `@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）
——它导出了与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，
同时将 `useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，
这是 Console 和协同研究工作区使用的支持键盘无障碍访问的通知对话框。
打开对话框绝不会自动将条目标记为已读；宿主需要提供经过授权和分页的
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 过滤状态、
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

瞬态全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主——
在调用 `useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自
`@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）
包裹你的应用：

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

`useSnackbar()` 还提供了 `success` / `error` / `warning` /
`info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置
`defaultDuration`、`defaultPosition` 和 `sx`（`maxSnackbars` 为兼容性
声明在属性类型中，但运行时会被忽略：同一时间最多渲染一个 snackbar，
每次调用 `show()` 都会替换当前正在显示的通知）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh" />

`<ConfirmDialog>` 是一个受控组件——请传入 `open` /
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

`onConfirm` 可以是异步函数——传入 `loading` 可在其解析期间显示
加载指示器。在内部，`<ConfirmDialog>` 使用同步的 `acting` ref 同时保护
`onConfirm` 和 `onClose`，从而在 React 提交禁用状态之前忽略快速双击或
重入回调；同时在 `DialogActions` 上抑制长按 `Enter` 触发的重复事件（`event.repeat`）；
并且每当 `open && loading` 禁用了当前聚焦的操作按钮时，在 `useLayoutEffect` 中
将焦点移至 `[role="dialog"]`，使焦点不会丢失到 `document.body`（即使在立即
拒绝时也能将 `Escape` 键捕获在对话框内部）。此外还导出了 `<DeleteDialog>` 预设组件。
在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上传入 `mobileSheet`（默认为 `false`）——
或者将 `@omnitron-dev/prism/components/confirm-dialog` 导出的
`mobileDialogSheetSx` 辅助样式应用到自定义 MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` 上——即可在 `sm` 断点以下
将其渲染为底部抽屉（最高 `90dvh`，支持安全区域与 `env(keyboard-inset-height)` 适配，
内容可滚动且操作按钮自动换行），同时保持桌面端、`fullScreen` 和 `scroll="body"` 的表现不变。

对于需要在滚动查看依据内容时保持标题和决策按钮始终可见的长篇操作评审场景，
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

当评审无法安全关闭时请省略 `onClose`；对话框退出后，焦点会通过
`useOverlayFocusReturn` 返回到触发元素。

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

全视口加载进度条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 进行渲染，或通过 `slots.progress` / `slotProps.progress`
覆盖进度指示器。此外还导出了 `SplashScreen`（带品牌标识的全屏启动页）和
`Spinner`（内联加载旋转器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动画占位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。对于复合占位符，请使用专门导出的
`<CardSkeleton>` 和 `<TableSkeleton>`。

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

`illustration` 和 `icon` 均接收 `ReactNode`（没有内置的命名插图）。
`icon` 会渲染在带色彩的圆形容器内；`illustration` 则按原样渲染。
`SearchEmptyContent` 和 `LoadingEmptyContent` 是预设变体。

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

用于捕获同步渲染错误。它不会捕获异步错误或事件处理函数中的错误——
这些错误会交给全局 window 错误处理程序。省略 `fallback` 将使用内置的
错误界面（在开发模式下包含堆栈详情）。

请将路由错误边界放置在 outlet 周围，并将持久化的编辑器保留在其外部。
如果新的 `resetKeys` 值导致了失败，错误边界会显示一次 fallback。
随后当 keys 再次发生变化时，才会重置已经显示的 fallback。这可以防止在
同一次更新期间重复重试失败的路由。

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

提供线性与环形两种形态，以及确定进度和不确定进度两种模式。（没有单一的
`<Progress>` 导出——请选用具体的组件。）

`CountdownRing` 是针对某个**截止时间**（`Date` 或 ISO 字符串）进行倒计时，
而不是按持续时长计时：即使组件重新挂载或标签页切到后台，它也能保持准确，
而按持续时长计时的定时器在这两种情况下都会出错。`totalMs` 仅用作填充比例的分母
——如果省略，圆环将从满格开始倒数。当剩余时间低于 `warningThresholdMs` 时
会切换为 `warningColor`，超过截止时间后则会切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比，带方向指示渲染）、`icon`、`color`、`subtitle` 和 `loading`。它扩展自 `Omit<CardProps, 'children'>`，因此 `title` 也是一个有效属性——继承自 `Card`——但它是**卡片标题栏**，而不是统计指标。如果向磁贴传入 `title` 和 `total`，会渲染出一个带有标题栏、下方统计区域却为空的卡片，这也是为什么传错属性组合时乍一看并不像出错的原因。在窄容器中，`StatCard` 会使用内联容器查询（提供 `icon` 时为 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文本列会整洁换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏的最大宽度限制为 `maxWidth: '100%'`，装饰性的 `icon` 容器（`aria-hidden="true"`）会在宽度小于 `10rem` 时自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片标题栏标题 |
| `subheader` | `ReactNode` | — | 卡片标题栏副标题 |
| `headerAction` | `ReactNode` | — | 标题栏右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作行 |
| `disablePadding` | `boolean` | `false` | 移除内容区内边距 |

Card 扩展自 MUI 的 `Card`，因此 MUI 属性（`onClick`、`elevation`、`sx` 等）均可透传。同时还导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中排列——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；失败或未提供时回退为姓名首字母 |
| `name` | `string` | — | 用于生成首字母缩写与 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退显示是**确定性的**——相同的姓名始终生成相同的颜色与首字母缩写，因此即使没有头像照片，用户在视觉上也能保持稳定可辨识。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标，使用 `<CountBadge>` 辅助组件（带有 `count` / `max`）会更顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 会为超过上限的显示值加上 `+` 后缀（如 `99+`）；`variant="dot"` 则显示不带数字的彩色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用中的表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们在此基础上增加了筛选、排序、分页和行操作。

`<Table>` 采用配置驱动——只需传入 `columns` + `data`（而不是像 MUI 那样手动组合 `<TableRow>` / `<TableCell>`）：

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

自 Prism 0.4.13 起，在用于标识每条记录的列上设置 `rowHeader: true` 后，其单元格会成为原生行标题，从而使屏幕阅读器在朗读其他列的度量数据时能够同时识别该记录。该组件还支持 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }`——在当前页按分组各渲染一个带标签的 `<tbody>`，不可选中的 `data-group-header` 行会在 `TableViewport` 方向键导航时被跳过，不计入分页行统计，同时在行回调中保留原始页内索引）以及 `loading` 等属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用有边界且可键盘聚焦的 `TableViewport`，并配有可本地化的 `scrollLabel`。分页控件位于滚动区域之外，并会根据容器宽度自适应（省略 `onRowsPerPageChange` 时隐藏每页行数选择器、对当前页大小去重，并在重新打开分页菜单时重置菜单的漫游焦点）；`maxHeight` 用于限制行区域高度。吸顶表头单元格使用不透明的主题表面色。带有 `onRowClick` 的行在行自身获得焦点时接受非连按的 `Enter` 和 `Space` 键（忽略长按触发的 `event.repeat`）；来自嵌套交互控件（包括 `[role="combobox"]` 和 `[role="option"]`）的键盘事件则会保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 来保证列宽可读。`AdminDataTable` 支持为整个表格设置 `minWidth`，并为单个列设置 `ColumnDef.minWidth`。对于手动组合的 MUI 表格，可以直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件保持在 `TableViewport` 外部。它只提供滚动区域，不负责行数据、排序或第二套分页实现。

对于需要让屏幕阅读器用户与视力正常用户同时查看精确数值及可视化标记的共享量程数值对比场景，`@omnitron-dev/prism/components/table`（也从 `@omnitron-dev/prism/components` 和根入口重新导出）导出了 `ComparisonScale`（以及 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 会渲染一个原生的 `<table>`，包含行标题、装饰性 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值。每行使用四种不同标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 渲染在量程起点，`null` 渲染 `missingLabel`（默认为 `'—'`）且不显示标记；若边界无效、ID 重复、形状不受支持或数值超出量程范围，则会抛出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（也从 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 和 `@omnitron-dev/prism` 重新导出）提供了一个基于 `TableViewport` 构建的服务端分页、可排序、可选中管理表格，并具备明确的读取状态隔离，确保陈旧行数据和过早出现的汇总总数绝不会跨越查询或授权变更而泄漏。

| 状态 | 属性 | 渲染行为 |
| --- | --- | --- |
| 首次读取或作用域变更 | `loading={true}`（优先级高于 `refreshing`） | 在表格上设置 `aria-busy="true"`，在忙碌的表格外部渲染一个 `role="status"` 标签（`loadingLabel`，默认为 `'Loading data…'`），显示带有 `aria-hidden` 的骨架屏行，并隐藏先前的行数据、`loadError`、`renderExpanded`、`bulkActions` 和 `TablePagination`（抑制过早显示的 `0–0 of 0` 总数）。 |
| 同一授权页面刷新 | `refreshing={true}` 且已有确认的 `data`（`loading={false}`） | 设置 `aria-busy="true"`，在表格外部播报 `refreshingLabel`（默认为 `'Refreshing data…'`，在窄视口下可整洁换行），以只读方式保留当前行与范围可见，禁用排序、行选择、`TableViewport` 键盘导航和分页（通过 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即关闭任何已打开的传送门式每页行数菜单），隐藏 `bulkActions` 和部分 `loadError`，在 `<tbody>` 上设置 `inert`，将来自带键行或带键展开详情行（`rowKey` 或 `row.id != null` / `data-keyed`，同时保持交互行 `tabIndex={-1}`，并为分组片段键加上 `group:` 前缀）的键盘焦点暂存到 `TableViewport`（`[role="region"]`），并在一次干净的刷新结束后将焦点恢复到该精确的 DOM 节点（若发生分页/排序变更、用户交互或对应行已缺失，则取消恢复），同时阻止单元格或展开行内 **React 传送门（portals）** 触发的指针、点击、变更、提交和键盘激活事件（保留 `Tab` 和 `Escape` 可用，以便移动焦点和关闭弹层）。 |
| 无可用行时的刷新 | `refreshing={true}` 且 `data={[]}` | 仅渲染 `refreshingLabel` 状态提示和 `aria-hidden` 骨架屏；隐藏 `emptyMessage`、`loadError`、分页控件以及 `Previous page`。 |
| 确认查询结果为空 | `data={[]}`、`total={0}`、`!loading && !refreshing` 且无 `loadError` | 渲染 `<EmptyIcon />` 和 `emptyMessage`（`role="status"`），不显示分页范围，并使用不可交互的普通排序表头。 |
| 后续页为空 | `data={[]}`、`total > 0`、`!loading && !refreshing` 且无 `loadError` | 播报 `paginationLabels.emptyPage`（默认为 `'No rows on this page'`），并在 `page > 0` 时渲染一个可聚焦的 `Previous page` 按钮（`paginationLabels.previousPage`），不显示具有误导性的页码范围。 |
| 读取失败 | 非空 `loadError` 且 `!loading && !refreshing` | 当 `data={[]}` 时：显示 `loadErrorLabels.empty`（`'Could not load this data'`）+ 错误详情，隐藏 `emptyMessage` 和分页控件，并在 `page > 0` 时保持 `Previous page` 可用。当 `data.length > 0` 时：在现有行上方渲染一条警告横幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不会在内部缓存历史页面。当省略 `onPageSizeChange` 时，其分页控件会隐藏每页大小选择器，对当前激活的 `pageSize` 进行去重，在重新打开菜单时重置菜单焦点，并在读取操作打断时关闭已打开的每页大小菜单；在 `busy`/`loading` 期间将由键盘触发的分页焦点暂存到 `TableViewport` 上，待所请求的页面到达后，再将焦点恢复到对应的分页按钮（或在后续页变为空时恢复到空页的 **Previous page** 按钮）。**仅当**已认证用户、权限、工作区、筛选条件、排序和页码均未改变时，才应启用 `refreshing`。每当上述任意一项发生变化时，都请清空先前的 `data`、`total`、`selectedKeys`、已打开的行菜单以及 `loadError`，设置 `loading={true}`，并丢弃来自已被取代请求的延迟响应。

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

支持主题感知默认配置的 ApexCharts 封装组件。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题的默认配置（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传入原始 ApexCharts 选项，这样可以保持主题一致性。

独立的 `components/chart` 入口可避免将图表打包进应用的主组件导出入口中。绘图库采用延迟加载。数值型高度会在加载期间预留图表空间；容器可在 flex/grid 工作区中收缩。提示框和图例会继承当前激活的主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会将其禁用。

对于运维时间序列，请使用直线、明确单位以及本地/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 和 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间，而顶层 `number[]` 保持纯数值以供饼图/环形图使用）。对于缺失的采样点，请使用 `null`（`y: null`）；不要用零替代或跨长间隙连线。当精确数值很重要时，请提供无障碍名称（`role="img"`、`aria-label`）以及表格形式的替代视图。选择控件应为图像外部可通过键盘操作的普通按钮。`ChartLegends` 会对过长标签自动换行。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片通过 **children** 传入（而非 `slides` 数组属性）：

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
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh" />

使用 `useLightbox` 控制开关和索引状态，然后将 `getLightboxProps()` 展开传入 `<Lightbox>`（该组件接收 `slides` 数组）。不存在 `controller` 属性：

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

支持键盘导航（方向键、`Esc`）、缩放控制、缩略图、计数器以及可选的下载/分享按钮。

### 地图选点器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh" />

在本地 GeoJSON 图层上选择一个点、平移地图或清除选择。该示例使用内置的地图 Worker 及其自有数据运行。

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

新增特性：通过 `ratio` 实现的宽高比容器（无布局偏移）、出错时的回退机制（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在显示 `fallback` 或 `src`/`srcSet` 为空时也会渲染）、默认懒加载（可通过 `disableLazy` 禁用），以及可选的加载占位符 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）图像源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）会推进内部渲染代次，从而同步重新挂载底层 `<img>` 并忽略已被取代请求的过期 `onLoad`/`onError` 回调，避免在快速 `A → B → A` 切换过程中出现旧像素闪烁。

对于交互式头像或横幅上传/更改界面，请从 `@omnitron-dev/prism/components/image` 导入 `<ImageAction>`（与 `Image` 和 `ImageWithDefault` 一同导出）：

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

`ImageAction` 将 `<Image>` 封装在一个带有居中 `CameraIcon` 的无障碍 `ButtonBase` 中（支持 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；请将任何移除操作保留为同级按钮，而不要将交互元素嵌套在其中。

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

每个标签的格式为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签大小。`variant="list"` 则渲染为排名列表。`onTagClick` 会接收完整的标签对象。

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
| `activeLast` | `boolean` | `false` | 保持最后一项可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` |

传入 `linkComponent`（例如 react-router 的 `Link`）可使面包屑链接保持客户端路由跳转。为上级项提供真实的目标地址，并让当前页不设置 `href`。当前页会通过 `aria-current="page"` 进行无障碍播报。返回链接、面包屑链接以及折叠溢出链接强制要求至少 `24 × 24` px 的交互目标尺寸。本站已包含 Prism 的修正逻辑，确保在水合完成前两级内容在当前主题下均清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可搭配 `<IconButton>` 或任意触发器使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 控制展开和锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

菜单项结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。同时导出了用于右键菜单的 `<ContextMenu>` 变体。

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

用于导航中心的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode`。`<NavCardGrid>` 根据 `minTileWidth` 自动换行（而非固定 `columns` 数量）：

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

侧边栏导航构建器。`<DashboardLayout>` 内部使用了该组件，你也可以独立使用：

由 `data` 属性驱动——一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会自动根据路由推导）：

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

可直接传入 React 图标元素，或传入字符串图标键名并配合 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 映射表（若未提供 `render.navIcon`，字符串键名将渲染为字面文本）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 为显式布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。从路由器传入当前的 `pathname`（以及可选的 `search`），当这些值发生变化时进度条即完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免在快速切换时闪烁。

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

默认为水平方向；传入 `orientation="vertical"` 可设置为侧边垂直步骤条。`StepperActions` + `useStepper` 负责处理下一步/上一步/重置的联动逻辑。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，或者组合 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏并渲染当前激活的面板。`onChange` 会直接接收新值。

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

当需要在组件外部管理当前激活值状态时，可使用 `useTabs` Hook。Prism 的 `MuiTab` 主题覆盖会在 `:focus-visible` / `.Mui-focusVisible` 上应用内缩键盘焦点轮廓（`outlineOffset: -4`），从而在不改变命中区域的情况下，确保焦点环在可滚动选项卡栏（`.MuiTabs-scroller`）两端边缘不被裁剪。

非受控选项卡会自动选择一个可用项。如果所有项都被禁用，则没有激活的面板。若受控选项卡的 `value` 缺失或对应项被禁用，所有内联面板同样处于非激活状态。对于只读预览或等待水合的视图，请将选择状态保存在受控的 `value` 和 `onChange` 中，同时在已禁用的选项卡栏外部（或通过外部 `panelId`）渲染初始内容；启用选项卡后即可激活该选中项。在省略 `content` 时，可在 `TabItem` 上传入 `panelId` 将选项卡链接到外部面板；设置 `compactBelow`（`Breakpoint | number`）后，组件会通过 `ResizeObserver` 测量选项卡栏的弹性槽位宽度（不含 `action`），并在低于阈值时切换为 `NativeSelect`——在模式切换时平滑转移焦点、在不触发 `onChange` 的前提下保留当前选择，并将面板角色切换为 `role="region"`（可关闭选项卡在所有宽度下均保持选项卡形态）。

对于可单独关闭的选项卡，请为每一项设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该选项卡的一部分，当选项卡获得焦点时，按 **Delete** 键也会请求关闭。点击关闭不会选中未激活的选项卡。`closeDisabled` 会暂停关闭功能同时保留选择功能；`closeLabel` 用于提供本地化的无障碍名称。这些选项同样适用于 `TabPanel` 子组件。关闭行为本身仅作为一个请求：调用方负责确认和移除操作，以及受控模式下的选中状态管理。移除后，焦点会自动移至下一个可用选项卡；如果关闭的是最后一个，则移至前一个选项卡。当所有选项卡都被移除时，调用方应将焦点移至新建控件或另一个符合逻辑的后续操作上。默认选项卡仍为不可关闭。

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

使用 `<ScrollSpyProvider>` 包裹内容，用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后从 `useScrollSpy()` Hook 中读取当前视口内的区块（`activeId`）来驱动你自己的导航。没有一体化的 `<ScrollSpy items={…}>` 导航控件：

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

通过 `activeId` 追踪当前视口内的区块。供文档页面使用。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由变化时将窗口滚动回顶部——从路由器传入当前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航时重置滚动位置——它不是悬浮的“回到顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

提供跨浏览器的原生滚动条样式。在精确指针设备（如鼠标）上，滚动条滑块在空闲时呈透明状态，在容器悬停或内部元素获得键盘焦点时显示。可见性变化不会改变滚动视口的尺寸。触摸输入和强制颜色（forced-colors）模式下会保持原生控件可见。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可使滑块常驻显示。`hideScrollbar` 仍会显式隐藏滚动条同时保留滚动能力。共享的 CSS 基准样式会使嵌套的溢出区域具有相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个与 react-hook-form 集成的输入组件**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等具体组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

当你使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验提示信息会自动传入各个字段（支持国际化）；单个字段的 `rules` 会覆盖默认规则。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

一种小型的状态/分类标签（并非 HTML 表单的 `<label>`）。可通过 `color` + `variant` 配置状态徽标；`StatusLabel` 和 `BooleanLabel` 为内置预设组件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

其独立入口为 `@omnitron-dev/prism/components/label`。支持 `soft`（默认）、`filled`、`outlined` 和 `inverted` 四种变体。带颜色的 `soft` 标签在计算对比度时，会基于半透明填充色与主题 paper 表面合成后的背景色，而不是仅依据 paper 本身的颜色。它们会选择小号文本对比度至少达到 4.5:1 的色调，必要时会使用 Prism 的扩展色调阶。这同样适用于深色模式下具有反转色调角色的预设。`inverted` 标签则使用其白色表面进行对比度计算。

颜色始终绑定到主题的 CSS 变量与自定义前缀。对于缺乏合适色调的普通 MUI 调色板，或仅能在浏览器中解析的品牌色，系统会回退至语义化文本颜色。可通过 `sx` 覆盖外观样式；更改表面或文本颜色时，请检查最终对比度。请同时保留文字状态说明与颜色标识，并在缩放可视化组件中使用清晰易读的字号。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh" />

带有清除按钮的防抖搜索输入框：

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定的毫秒数后触发（接收原始字符串）——省去了在每个调用处手动接入 `useDebounce` 的麻烦。组件内置清除按钮。`aria-label` 用于独立于占位文本为输入框命名；`clearTooltip` 用于为清除按钮提供提示文本。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是一个由 `useDateRangePicker` Hook 驱动的对话框——只需将该 Hook 的返回值展开传入即可（日期值均为 Day.js 对象）：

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

`variant` 可选 `'input'`（默认）或 `'calendar'`；可通过 `translations` 本地化对话框文本（包括用于首次打开对话框时按需加载 `@mui/x-date-pickers` 资源的 `loading`、`loadError` 和 `retry`——加载期间 Escape 键与 Cancel 按钮保持可用，Apply 按钮会等待字段加载并校验完成，加载失败时则会显示带有 Retry 控件的 `role="alert"` 横幅）。此外，该模块还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 键可打开对话框，且在加载过程中也能同步外部传入的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于输入时长（如 TTL、超时时间等）。其值为**以秒为单位**的持续时间（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 接收 `number | null`（单位为秒）。传入 `labels` 可本地化时间单位文本。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

支持国旗图标与搜索的 ISO 3166 国家/地区下拉选择框。该组件**不包含静态资源**——需由调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析器）；Prism 本身不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

组件值与变更回调值均为小写的 ISO 3166-1 alpha-2 国家/地区代码。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接受**预设值**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——不能直接传入裸数组：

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

内容变更会在编辑器事务发生时同步派发；开销较大的持久化保存或预览更新应在宿主侧做防抖处理，而不是对权威草稿做防抖。已禁用的工具栏项会直接将 `disabled` 传递给 `ButtonBase`，从而使不可用命令在 Tab 键导航中被跳过且无法触发；`useToolbarState` 会独立评估 `canUndo` 和 `canRedo`，因此空的撤销栈绝不会导致重做被禁用。

当某个路由不需要语法高亮或编辑功能时，可按以下方式减小打包体积：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，即可使用相同的工具栏预设和纯文本可编辑代码块（保留代码块语言属性），而无需打包 lowlight 语法解析器或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，即可实现只读展示，而无需引入编辑器依赖。

存储格式采用 TipTap 的 JSON 文档——可在编辑与预览视图之间无缝复用，便于全文检索索引，且比原始 HTML 更安全。（渲染器导出名为 `TipTapRenderer`——请注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用独立入口渲染已保存的 TipTap 文档、Markdown 或 HTML 内容。如果内容包含高亮代码块，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择对应的格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

支持的属性：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入路由感知的 `Link` 组件，以保持站内链接使用客户端路由跳转）。

若仅需渲染 Markdown 和经过净化的 HTML 而不需要语法高亮词法规则，可从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（及 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"` 以及可选的 `math`（配合 `@omnitron-dev/prism/components/research/styles.css` 按需懒加载 KaTeX，以支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 和 `math`/`latex`/`tex` 代码围栏块，同时避免误解析 `\$5` 等货币金额并在剪贴板复制时输出干净的 TeX 源码），且不包含 `rehype-highlight`（`content-renderer` 中的 `Markdown` 在 `MarkdownView` 的基础上封装了语法高亮，并共享相同的 `math` 属性）。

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

每个操作项的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题和关键词进行模糊匹配；支持方向键选择 + Enter 确认；按 Esc 键关闭。如需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

用于管理后台表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等筛选类型。状态采用集中式管理：声明 `filters`（类型为 `FilterConfig[]`），维护单个 `values` 对象，并通过单一 `onChange` 回调完成更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还为管理后台表格场景导出了 `AdminDataTable`、`StatusChip` 和 `AmountCell`（也可以单独从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 导入 `AdminDataTable`，以及单独从 `@omnitron-dev/prism/components/admin-filters/status-chip` 导入 `StatusChip`，从而避免将完整的筛选工具栏和图标 barrel 模块打入路由 chunk）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可本地化行选择复选框及选中状态播报。（该模块不导出 `<AdminFilters>`，也不内置“另存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选器会扩展以充分利用剩余空间；下拉选择与范围筛选控件会在溢出前自动收缩。每个工具栏只应使用一个防抖搜索字段——待触发的防抖编辑会绑定到其 `searchKey`，因此切换搜索字段、收到外部 `values` 更新或调用重置时，都会立即取消过时的待触发编辑；已提交的回显内容不会覆盖用户后续的新输入，且防抖触发时会合并最新的非搜索筛选值，而不会在无关筛选项重新渲染时重置防抖计时器。

日期范围会存储为 `<key>From` 和 `<key>To`；数值范围会存储为 `<key>Min` 和 `<key>Max`。更新日期范围会在单次 `onChange` 中同时输出起止值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框及日历弹出层；在单个 `date-range` 筛选项上配置的 `placeholder` 会覆盖共享的日期范围占位符。仅设置一端的部分范围（包括数值 0）也会被视为有效筛选条件并支持重置。`onReset` 允许宿主组件恢复其自身的默认筛选值。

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

左/右停靠时使用 `width`，上/下停靠时使用 `height`（没有预设的 `size` 属性）。通过 `variant` 属性配置变体：
- `temporary`（默认）——浮层覆盖，点击遮罩层关闭
- `persistent`——推移页面内容
- `permanent`——始终可见

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

一个垂直堆叠的内容容器（保持一致的区块 `gap`，可选 `fill`）。它**不会**渲染标题/面包屑头部——请在上方自行组合 `<Breadcrumbs>` + 标题，或使用布局组件。面包屑请使用独立的 `<Breadcrumbs>` 组件（见上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面列表，使用 `DocSectionNav` 展示当前页面内的标题导航。为每个页面提供稳定的 ID 和 `href`，以便在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

在使用静态 Lumen 布局时，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同的行为。请将其根节点置于可滚动的 `nav` 或 `aside` **内部**，并在服务端和客户端使用稳定的标题与首项 ID。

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

Lumen 会为每个文档收集一个初始化器。它会尊重键盘焦点、侧边栏内的片段目标以及读者的手动滚动。在没有收集渲染器或禁用该功能时，服务端 hook 会返回一个空对象。禁用脚本后，当前链接仍会保持标记并可正常使用。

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

条目结构：`{ id, title, subtitle?, content, icon?, disabled? }`。同时导出了便捷封装组件 `<SimpleAccordion>`；它会在 `AccordionSummary` 上分配基于 `useId()` 的确定性 `id` 和 `aria-controls`，同时在 SSR 与水合（hydration）过程中保留任何外层深链接 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出 `AnimateBorder`（带有渐变动画边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；没有通用的 `<Animate type="fade-up">` 入场动画包装器）：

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

内联渲染 SVG 并通过 CSS 遮罩（mask）应用颜色（默认使用 `currentColor`——可传入任意 CSS 颜色，例如通过 `sx` 传入主题令牌）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为每种颜色单独导出副本即可为图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（主题模式、布局、配色预设）。使用 `<SettingsProvider>` 包裹应用，全局挂载一次 `<SettingsDrawer>`，然后通过 `useSettingsDrawer` hook 打开它——没有带 `open`/`onClose` 属性的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支持，并持久化到 localStorage。在 `<SettingsDrawer>` 上传入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）即可本地化抽屉标题（已关联至 paper 的 `aria-labelledby`）、面板控件及主题模式名称。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更信息流（没有单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合 `<ChangelogEntry>` 子组件）：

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

## 无障碍支持 — 覆盖整个组件目录 {#accessibility--across-the-catalog}

每个交互式组件均具备以下特性：

- **焦点管理** — 模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航** — 为菜单、选项卡、步骤条、命令面板和灯箱提供完整的键盘支持。
- **ARIA 角色** — 正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本** — 为纯图标按钮和状态指示器提供 `srOnly` 样式辅助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果** — 动画遵循 `prefers-reduced-motion`。

按钮、输入框和选择器继承了 MUI v9 的无障碍基础设施，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都通过标准的 `ref` 属性暴露其底层 DOM 元素。React 19 会直接通过 props 传递 `ref`——**无需经过 `forwardRef` 包装层**，调用方也不再需要使用 `React.forwardRef`。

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

暴露命令式句柄的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型——调用方拥有完全一致的使用体验，无需在调用侧编写繁琐的 `useImperativeHandle`。

## MUI v9 插槽属性 {#mui-v9-slot-props}

对于支持插槽（slot）的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法出于向后兼容仍可工作，但在 MUI v9 开发模式下会发出弃用警告——请在修改各调用方时逐步迁移至 `slotProps={{ input: { … } }}` 等新写法。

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

以下控件请使用组件桶文件（barrel）导入。[包索引](../../reference/api-index.mdx)列出了用于较大型功能（例如地图和研究编辑器）的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出组件 {#also-exported}

以下组件从 `@omnitron-dev/prism/components` 导出，但在上文中未单列条目。此处列出了它们的真实签名而非虚构示例——补充说明它们的存在与用途。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --- | --- | --- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 的窗口化虚拟列表。会在行挂载时测量高度，因此**支持可变高度**，且单行展开时不会破坏滚动。请保持 `getKey` 稳定并在重新排序时传入新的 `items` 数组，以便在滚动和无关父组件重渲染时保留缓存的行高测量结果。当父容器没有高度约束时（例如在 Dialog 内）请设置 `maxHeight`（此时会应用 `contain: 'content'` 而非 `'strict'`，确保自适应高度的视口保持可见）。`onEndReached` 会根据 `loadMoreThreshold` 测量实际滚动距离，并在每次进入阈值范围时触发一次（当追加的尾部内容仍处于范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | styled `div` | 内容渲染器绘制所用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带有可选紧凑导航栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --- | --- | --- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位于 `@omnitron-dev/prism/components` 和 `content-renderer`）带有语法高亮；`MarkdownView` **仅**从 `@omnitron-dev/prism/components/markdown-view` 导出（而非 `@omnitron-dev/prism/components`），用于渲染经过净化处理的 Markdown + HTML 且不包含高亮语法解析；两者均接受 `math` 参数以支持懒加载 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 从指定表情集中渲染单个表情，无需加载整个选择器的完整数据集（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态按每个 `native` 字形独立隔离） |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，`Field.CountrySelect` 内部即使用此组件 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退显示图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --- | --- | --- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入内容流而非页面边缘的提示条。有关表单错误请参阅[表单](./forms.md)中的规范 |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的 Snackbar——适用于上方没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专供 `usePopover()` 使用的弹出框组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出计数显示的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --- | --- | --- |
| `ChartLegends` | `{ … }` | 图例行，可脱离图表单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是对外提供的导航 API，已在上文介绍。组装它们所用的底层部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目构建上述四个预设未涵盖的导航形态。仅在确有此类需求时再使用它们；四个预设组件本身已内置完整的无障碍行为。

### 其他页面组件 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立页面：[地图](./maps.md)。`Field.*` 输入控件请参阅[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 添加了一条保留源码的 Markdown → 类型化文档 → React 渲染路径（并导出独立的 `ResearchDiagram`，支持 `embeddedMedia?: 'inline' | 'text'`，以允许在加载 Mermaid 之前使用严格纯文本的流程图，同时将非 Mermaid 引擎保留为源码块）。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框（admonitions）、选项卡（tabs）、KaTeX 以及严格模式的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 返回文档树、标题大纲和诊断信息；节点属性保留源码位置信息。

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

使用 `$...$` / `$$...$$` 表示数学公式，使用 `mermaid` 代码围栏表示图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏表示已注册的小组件（widget）。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 采用指令语法。自定义小组件是普通的宿主自有 React 组件，并带有显式的版本化属性校验。源码不能导入 JavaScript、注册组件或授予访问权限。注册表属于各个文档，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不受支持的结构会保持惰性状态并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式以及启用展开/大小限制的条件下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过净化（sanitized）并作为隔离的 SVG 图像显示，在保留布局样式的同时不会向页面注入受文档控制的 CSS。活动元素和链接会被移除；浏览器图像边界会禁用脚本和外部资源。主题更改会被序列化处理。图表会居中显示直至其固有宽度，在窄屏上会先缩小至 75% 再启用水平滚动；自定义渲染器可复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。在渲染使用显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、使用额外冒号的嵌套提示框、按字面量保留的未闭合起始标记、位于代码/数学公式/原始 HTML 内部的完整代码围栏，以及紧接在完整 HTML 注释或简单成对 `<div>` 之后的提示框）的内容时，请传入 `sourceProfile="docusaurus"`。对于不可信或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 和来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 均支持 `embeddedMedia="text"`，以显示图像描述同时保持普通链接可点击。源码/AST/块/边数量限制的是可接受的输入规模，**而非执行时间**：Mermaid 在浏览器主线程上运行。宿主自有的小组件必须独立遵守宿主的可访问性、资源、网络和权限策略。此渲染器仅提供展示功能，不提供证明检查或特定领域的证明语义。不可变修订标识、摘要验证、授权和发布由宿主负责。未知或失败的块会保留源码，而不是伪装成验证成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

基于 Tiptap/ProseMirror 构建的面向块的科研编辑器，采用与 `ResearchDocument` 相同的 Markdown、数学公式、图表和小组件契约。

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

`initialSource` 故意设计为仅作初始值，而非在每次击键时受控的字符串。在加载其他版本或显式协调冲突时，请替换 React `key`。`onChange` 接收一个同步的不可变 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。版本修订、授权、保存请求、冲突和协作均由宿主负责。

| 属性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未更改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免重新渲染整个应用。 |
| `ref` | `getSnapshot()`、`focus()` 和 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 以 UTF-16 代码单元计的源码长度限制，受科研解析器全局限制约束。 |
| `labels`、`previewLabels` | 编辑器控件以及共享的科研预览标签。 |
| `widgets` | 显式且限定作用域的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块操作槽（默认为 `true`）。隐藏时键盘命令仍然可用。 |
| `className`、`sx` | 兼容主题的展示层样式定制。 |

在空段落中输入 `/` 可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格具有可编辑结构。块级公式、图表、已注册小组件和不受支持的语法会保留源码作为原子块，并提供科研预览和源码对话框。上下文操作槽会在悬停或选中的块处提供插入入口和块菜单。拖动拖拽手柄可重新排序；在触控设备上可使用菜单。Ctrl/Command + Alt + Up/Down 无需指针设备即可移动当前块。这三条路径共享基于标识的 ProseMirror 事务，拒绝过时的标识，并保留移动段落内的光标位置。每个离散的块操作都是独立的撤销步骤，与相邻的输入操作分离。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个操作槽；科研内容不会被复制到第二个可编辑 DOM 树中。整篇文档和块级源码的编辑均为显式操作。切换到 `readOnly` 会关闭打开的编辑对话框并锁定事务命令。不受支持的表格跨行/跨列合并以及超出预算的操作会被拒绝，而不会静默展平或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected` 并保持对话框打开且保留用户的输入。

未触及的块会保留原始换行符和语法。已编辑的受支持块会经过 Markdown 转义后序列化。这并**不**意味着每次编辑后都能做到逐字节精确保留：HTML 剪贴板传输可能会规范化普通的 Markdown。公式原子节点、不透明的科研源码和受支持的格式都会被保留。引用式链接、对齐表格和未知结构会保留为源码块，而不会被破坏性地近似转换。会话块 ID 并非稳定的出版或引用 ID；请在应用模型中维护不可变的版本标识和源码定位器。

科研预览会在接近视口时激活。React 不会针对每次事务重新渲染父文档；未更改块的序列化结果按不可变 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，且 React 节点视图也有其开销。请将浏览器输入延迟与解析或序列化耗时分开度量；本组件不作恒定时间编辑或任意文档大小的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

用于类型化知识关系的可配置 React Flow 交互界面。数据模型独立于 React Flow 节点坐标。关系是一等节点，具有有序且命名的输入与输出出现项（occurrences），而不会被展平为互不关联的成对边。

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

该组件不对关系本身进行权威认证。由宿主决定其代表引文、假设、推导还是其他关系。重复出现在不同角色中的参与者会被保留，且允许存在环。输入校验会拒绝重复标识和悬空引用。实体 ID 和关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ---- |
| `data` | 包含实体和关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见的实体 + 关系节点数量；默认为 300。 |
| `labels` | 本地化的控件、操作说明和诊断信息。 |
| `onSelect` | 实体或关系的选择回调，包括清空选择。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖拽后的视觉坐标；并非语义图变更。 |
| `renderDetails` | 宿主提供的选中对象详情检查器。 |
| `height` | 图谱高度，默认 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间的最小画布空间间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度，以画布单位计；默认为 240。 |
| `className`、`sx` | 样式和主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个无障碍全屏工作区，其对话框从可见图谱标题获取无障碍名称（`aria-labelledby`），同时保留选中状态和布局；按 Escape 或“收起”可关闭对话框，并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图提供了空间导航之外的替代方式。有界邻域仅在包含某条关系的所有端点时才会接纳该关系。UI 会显式报告被省略的关系。大型图谱最初会显示一个索引供用户选择邻域；该视图中缺失的边并不代表不存在关系。请仅传入已授权的数据：此展示预算并非访问控制、存储限制，也不能替代服务端分页。默认网格是一种确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个经过测量的放置层。每个有序出现项都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框，对长角色名进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会带有一条指向其自身路径中点的虚线引导线。放置结果对于所测量的几何结构是确定性的；它并不保证全局最小布局，也不通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放变换的是同一套世界坐标几何。自适应视图（fit）控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户的视口。所有已接纳的边都会保持挂载状态，因此视口裁剪不会静默丢弃角色或改变其放置位置。`visibleBudget` 仍然限制被接纳的关联投影规模。选择一条连线可检查其关系及完整的有序端口列表；可搜索索引仍作为键盘替代方案提供。可使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点状态。

### 引擎选型与适用范围 {#engine-choices-and-scope}

科学编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免了引入第二套不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。对于此类工作负载，没有哪一种方案天生就更快。所选技术路线使 Prism 由宿主控制的 MUI 设计、Markdown 保留能力与科学渲染保持在同一套契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务（transaction）订阅和隔离式 React 渲染提供了参考。

可检查的交互式关系图采用 React Flow 实现。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)指导了稳定节点组件、记忆化（memoized）投影以及有界视图的设计。在测量实际规模之后，Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作为聚合概览视图的宿主级备选方案。当前组件并非无限制的百万节点画布，也不是语义推理引擎。这两个组件均支持由应用自行管理标签、数据、策略与扩展注册表，且均不依赖于特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久块标识、离线草稿、特定领域的语义命令以及证明检查都需要显式的宿主协议，块级控件本身并不隐含这些能力。浏览器验收测试套件覆盖了真实拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另有一项 2000 块的输入采样记录了从 beforeinput 到动画帧（animation frame）的耗时；这些数据属于本地诊断测量结果，而非外场真实 INP 指标，也不构成“最快编辑器”的声明。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助工具 | 入口路径 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的 emoji 选择器（数据集压缩后约 80 kB；通过子路径导入以将其作用域限制在特定路由内） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 单个 emoji 字形渲染器，不包含选择器搜索目录 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 Markdown + HTML 渲染器，不含语法高亮词法（支持通过 `math` 按需懒加载 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定宽高比图片与无障碍头像/横幅操作按钮（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 独立的文件上传表单字段，不包含日期/时间选择器或编辑器打包体积 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 适用于 `sm` 断点以下移动端 `<Dialog scroll="paper">` 的可复用底部抽屉（bottom-sheet）样式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 可选的 Chip 样式辅助工具，用于使无空格长文本标签换行，同时防止图标/删除控件被压缩 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 独立的 Mermaid 图表块，支持 `embeddedMedia="text"` 文本流程图白名单 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 围绕 MapLibre 控件按优先级排序的非重叠地图标注布局 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 只读的结构化 TipTap 内容展示组件，不依赖编辑器包 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 带有不同 SVG 形状标记的无障碍共享范围数值对比表格 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持保持焦点的无障碍不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 服务端无关的精确十进制数与代币金额格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 服务端无关的更新监控工厂函数，不依赖 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 基于 CSS 滚动吸附（scroll-snap）的水平列表轨道，支持响应式 `itemWidth` 和悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 区域感知的倒计时状态标签，按 `later` → `soon` → `urgent` → `overdue` 渐变状态，并带有 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 展示位插槽，具备保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴（accordion）状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器与堆栈帧解析辅助工具 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透（spoiler）插件与 HTML↔Markdown 转换辅助工具 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需组件导入 {#opt-in-component-imports}

Console 通过专用的包入口点导入组件。已发布的构建产物中每个入口都同时包含 JavaScript 代码与类型声明，因此应用可以在不加载地图或富文本编辑器的情况下使用导航、反馈与数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组均支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（以及针对 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 的专用 `*/styles.css` 样式表子路径）。

请使用 `@omnitron-dev/prism/core`（对于无需 `stylis-plugin-rtl` 的固定 LTR 应用，可使用 `@omnitron-dev/prism/core/ltr`）来导入 `PrismProvider` 及其核心 Hook；使用 `@omnitron-dev/prism/ui` 导入轻量级 MUI v9 原语和 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 进行布局组合；使用 `@omnitron-dev/prism/state` 导入状态存储；使用 `@omnitron-dev/prism/netron` 导入 RPC 与鉴权守卫；并在需要避免客户端 UI 依赖时使用服务端无关的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根入口导出仍保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 由组件构建的全页复合模块
- [布局](./layouts.md) — 外壳组件
- [表单](./forms.md) — `<Field>` 与 Schema 驱动表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题](./theme.md) — 色彩、排版与深色模式
