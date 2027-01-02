---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各组件的逐项参考指南。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# 组件目录 {#components-catalog}

选择一项任务，试用示例并打开 **Source code** 查看 TypeScript 代码。即使禁用 JavaScript，该参考文档也依然可用。

| 任务 | 前往 |
| --- | --- |
| 解释错误或显示进度 | [状态与反馈](#status--feedback) |
| 提供不丢失草稿的页面重新加载提示 | [更新通知](#update-notices) |
| 展示数据记录 | [数据展示](#data-display) |
| 在页面之间切换 | [导航](#navigation) |
| 收集用户输入 | [表单](#input--form) |
| 编排页面布局 | [布局工具](#layout--utility)或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout)或[研究工作区](./research.md) |

如需完整的页面区块，请使用[区块](./blocks.md)。在集成组件前，请先查阅[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

该示例初始处于有效状态。选择 **Show validation error** 即可查看 `FormAlert` 的效果；其中的提示消息属于该示例。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制图标与配色 |
| `title` | `ReactNode` | — | 加粗的首行标题 |
| `onClose` | `() => void` | — | 关闭回调（仅在 `closable={true}` 时渲染关闭按钮） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重样式 |
| `icon` | `ReactNode \| false` | （自动推导） | 自定义图标（设为 `false` 可隐藏） |
| `closable` | `boolean` | `false` | 是否显示关闭按钮（必须设为 `true` 才能让 `onClose` 渲染按钮） |

**`<FormAlert>`** 是用于**内联**表单错误的标准展示界面——toast/snackbar 仅保留给瞬态后台事件使用。它默认使用 `severity="error"`；请通过 **children** 传入错误消息（不存在 `error` 属性）。启用 `autoScroll` 时，它会遵循 `prefers-reduced-motion: reduce`（使用 `behavior: 'instant'` 替代 `'smooth'`）。可与 `react-hook-form` 搭配使用：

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

当新构建版本发布时，请保持编辑器处于挂载状态。每个应用创建一个监视器，并在路由层上方渲染其通知。读取器归属于你的应用。在此示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含相匹配的 `<meta name="build">`。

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

上述读取器仅比较构建 ID。对于维护状态，请使用可信的状态端点来显式授权或结束暂停状态。在启用阻塞式响应前，请先确定每种状态的展示方式。

| 快照状态 | 用户看到的内容 | 触发变更的时机 |
| --- | --- | --- |
| `current` | 无通知 | 同时也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞式公告 | 可选的 `checkAt`（Unix 毫秒时间戳）用于请求再次读取。到达该时间点不会启动暂停状态。 |
| `holding` | 带有必填 `title` 的模态框 | 经过验证的状态，或在经过身份验证的维护拒绝后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞式通知保持打开 | 处于暂停状态期间读取失败或网络连接断开。请提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞式通知 | 检测到不同的构建版本或 Vite 预加载错误。仅凭资源错误本身无法证明存在更新。 |

`useUpdateMonitor` 会随组件生命周期启动并释放观察器。默认轮询间隔在正常情况下为 60 秒，在阻塞状态下为 5 秒。读取操作在 5 秒后超时。隐藏或离线的标签页会停止轮询，并在恢复可见或在线时重新检查。单次读取失败不会清除暂停状态。请将表单保持挂载在模态框后方。按 Escape 键和点击遮罩层都无法关闭该模态框。监视器永远不会主动重新加载标签页或重试用户操作。
如需在早期引导模块或与服务端无关的代码中初始化监视器而不引入 React 或 MUI，请从 `@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它导出与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，同时将 `useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
参见 [Console 如何处理失败的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是一个支持键盘无障碍访问的通知对话框，用于 Console 和协作研究工作区。打开对话框绝不会自动将通知标记为已读；宿主应用负责提供经过授权且已分页的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

`useSnackbar()` 还提供了 `success` / `error` / `warning` / `info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置 `defaultDuration`、`defaultPosition` 和 `sx`（`maxSnackbars` 为兼容旧代码而保留在 props 类型声明中，但在运行时会被忽略：同一时间最多只渲染一条 snackbar，每次调用 `show()` 都会替换当前正在显示的通知）。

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

`onConfirm` 可以是异步函数——传入 `loading` 即可在其执行期间显示加载指示器。`<ConfirmDialog>` 内部通过同步的 `acting` ref 同时保护 `onConfirm` 和 `onClose`，从而在 React 提交禁用状态之前忽略快速双击或重入回调；同时在 `DialogActions` 上抑制长按 `Enter` 触发的重复按键事件（`event.repeat`）；并在 `open && loading` 禁用了当前聚焦的操作按钮时——或者在 **Confirm** 获得焦点期间因 `disabled` 撤销确认权限时（如果 **Cancel** 原本有焦点，则保留 **Cancel** 的焦点）——于 `useLayoutEffect` 中将焦点移至 `[role="dialog"]`，确保焦点永远不会落回 `document.body`（即使在立即拒绝或审查中途权限变更时也能将 `Escape` 捕获在对话框内部）。此外还导出了 `<DeleteDialog>` 预设组件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上传入 `mobileSheet`（默认为 `false`）——或者将 `@omnitron-dev/prism/components/confirm-dialog` 导出的 `mobileDialogSheetSx` 辅助样式应用到自定义 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` 上——即可在 `sm` 断点以下渲染为底部抽屉表单（最高 `90dvh`，支持安全区域与 `env(keyboard-inset-height)`，内容可滚动且操作按钮自动换行），同时保持桌面端、`fullScreen` 和 `scroll="body"` 的原有行为不变。

对于需要在滚动查看佐证材料时始终保持标题和决策按钮可见的长篇运维审查场景，`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当审查流程不能安全关闭时请省略 `onClose`；对话框退出后，焦点会通过 `useOverlayFocusReturn` 返回到触发元素。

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

全视口加载进度条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。此外还导出了 `SplashScreen`（带品牌标识的全屏启动页）和 `Spinner`（内联加载指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh" />

数据加载期间的动态占位骨架。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封装了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。对于复合占位结构，请使用专用的 `<CardSkeleton>` 和 `<TableSkeleton>` 导出组件。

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

`illustration` 和 `icon` 均接收 `ReactNode`（没有内置的具名插画）。`icon` 会在圆形彩色容器中渲染；`illustration` 则按原样渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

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

用于捕获同步渲染错误。不会捕获异步错误或事件处理程序错误——这些错误会交由全局 window 错误处理器处理。省略 `fallback` 即可使用内置的错误界面（在开发模式下附带堆栈详情）。

请将路由错误边界放置在 outlet 周围，并将持久化编辑器保留在其外部。如果新的 `resetKeys` 值触发了失败，边界组件会显示一次 fallback；随后键值再次变化时，才会重置已经显示的 fallback。这样可以避免在同一次更新期间反复重试失败的路由。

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

提供线性和环形变体，支持确定进度和不确定进度两种模式。（没有单一的 `<Progress>` 导出——请选用具体的组件。）

`CountdownRing` 针对**截止时间**（`Date` 对象或 ISO 字符串）进行倒计时，而非固定时长：因此它在组件重新挂载和标签页切入后台后依然准确，而基于时长的计时器在这两种情况下都会出现偏差。`totalMs` 仅用作填充比例的分母——省略该属性时，圆环初始为满格状态。低于 `warningThresholdMs` 时它会切换为 `warningColor`，超过截止时间后切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比，会随涨跌方向渲染）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此 `title` 也是一个合法的 prop——继承自 `Card`——但它表示的是*卡片标题栏*，而非统计数值。如果给卡片传入 `title` 和 `total`，会渲染出一个带有标题栏、但下方统计数值为空的卡片，这也是为什么传错这组属性时，乍一看并不会显得布局损坏。在窄容器中，`StatCard` 会使用内联容器查询（在提供 `icon` 时设置 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文本列能够自然换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏限制为 `maxWidth: '100%'`，而装饰性的 `icon` 容器（`aria-hidden="true"`）会在宽度小于 `10rem` 时自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉层级样式 |
| `title` | `ReactNode` | — | 卡片标题栏主标题 |
| `subheader` | `ReactNode` | — | 卡片标题栏副标题 |
| `headerAction` | `ReactNode` | — | 标题栏右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作栏 |
| `disablePadding` | `boolean` | `false` | 移除内容区域内边距 |

`Card` 扩展自 MUI 的 `Card`，因此 MUI 的原生属性（`onClick`、`elevation`、`sx` 等）均可直接透传。同时该模块也导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中进行排布——`<Card>` 本身不负责布局。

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
| `name` | `string` | — | 用于生成首字母缩写及 `alt` 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 在线/离线状态指示点 |
| `badge` | `ReactNode` | — | 角标（例如数量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

该回退机制是**确定性的**——相同的名称始终会生成相同的颜色和首字母缩写，因此即使没有头像照片，也能在视觉上轻松区分不同用户。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。如果需要用于展示计数角标，使用 `<CountBadge>` 辅助组件（搭配 `count` / `max`）会更加顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 用于设置显示上限，超出时会附加 `+` 后缀（`99+`）；`variant="dot"` 则显示不带数字的纯色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用内的表格场景，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们内置了筛选、排序、分页和行操作等能力。

`<Table>` 采用配置驱动方式——传入 `columns` + `data` 即可（而非 MUI 风格的 `<TableRow>` / `<TableCell>` 组合写法）：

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

从 Prism 0.4.13 开始，可以在用于标识每条记录的列上设置 `rowHeader: true`。该列的单元格将变为原生行表头，从而使屏幕阅读器在朗读其他列的度量数据时能够同时识别当前所属记录。
该组件还支持 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` —— 为当前页中的每个分组渲染一个带标签的 `<tbody>`，其中不可选择的 `data-group-header` 行会在 `TableViewport` 方向键导航中被跳过，且不计入分页条目统计，同时在行回调中保留原始页内索引）以及 `loading` 属性（参见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用有边界、可通过键盘聚焦的 `TableViewport`，并支持可本地化的 `scrollLabel`。
分页控件位于滚动区域外部，并会根据容器宽度自适应（在省略 `onRowsPerPageChange` 时隐藏每页条数选择器，对当前激活的每页条数进行去重，并在重新打开分页菜单时重置菜单的移动焦点）；`maxHeight` 用于限制行展示区域高度。吸顶表头单元格使用不透明的主题表面色。
带有 `onRowClick` 的行在自身获得焦点时可响应非长按触发的 `Enter` 和 `Space` 键（忽略长按产生的 `event.repeat`）；来自嵌套交互控件（包括 `[role="combobox"]` 和 `[role="option"]`）的键盘事件则保留其原有行为。

可通过 `TableColumn.minWidth` 或表格的 `sx` 确保列宽清晰可读。`AdminDataTable` 支持为表格设置 `minWidth`，并通过 `ColumnDef.minWidth` 为单个列设置最小宽度。对于组合式的 MUI 表格，可直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页控件放在 `TableViewport` 外部。该组件仅提供滚动区域，不负责管理行数据、排序或提供另一套分页实现。

在共享数值范围的对比场景中，如果屏幕阅读器用户和明眼用户都需要同时获取精确数值与可视化标记，`@omnitron-dev/prism/components/table`（同时从 `@omnitron-dev/prism/components` 和包根路径重新导出）导出了 `ComparisonScale`（以及 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 会渲染带有行表头的原生 `<table>`、装饰性 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值。每一行可使用四种不同标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 会渲染在范围起点，`null` 会渲染 `missingLabel`（默认为 `'—'`）且不显示标记；若边界无效、存在重复 ID、形状不受支持或数值越界，则会抛出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（同时从 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 和 `@omnitron-dev/prism` 重新导出）提供了一个基于 `TableViewport` 构建的管理表格组件，支持服务端分页、排序和行选择，并具备显式的读取状态隔离机制，以确保在查询条件或权限范围变化时不会泄露过期行数据或过早显示的总计数字。

| 状态 | 属性 | 渲染行为 |
| --- | --- | --- |
| 首次读取或作用域变更 | `loading={true}`（优先级高于 `refreshing`） | 在表格上设置 `aria-busy="true"`，在处于忙碌状态的表格外部渲染带有 `role="status"` 的标签（`loadingLabel`，默认为 `'Loading data…'`），显示 `aria-hidden` 骨架屏行，并隐藏先前的行数据、`loadError`、`renderExpanded`、`bulkActions` 和 `TablePagination`（避免过早显示 `0–0 of 0` 总计）。 |
| 同一已授权页面刷新 | `refreshing={true}` 且存在已确认的 `data`（`loading={false}`） | 设置 `aria-busy="true"`，在表格外部播报 `refreshingLabel`（默认为 `'Refreshing data…'`，在窄视口下可自然换行），以只读方式保持当前行与范围可见，禁用排序、选择、`TableViewport` 键盘导航和分页（通过 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即关闭所有已打开的 Portal 每页条数菜单），隐藏 `bulkActions` 和部分 `loadError`，在 `<tbody>` 上设置 `inert`，将展开的详情行渲染为扁平的同级 `<TableRow key="detail:...">` 元素（从而在展开、收起或排序行时保留已聚焦的控件和未保存的编辑内容，而不会重新挂载主行），将来自带键行、已展开的带键详情行（`rowKey` 或 `row.id != null` / `data-keyed`，使可交互行保持 `tabIndex={-1}`）、已禁用的表头控件（`<StyledTableHead>`）或即将消失的批量操作按钮的键盘焦点暂存到 `TableViewport`（`[role="region"]`）上——同时将焦点恢复交由通过批量操作打开的 Portal 对话框自行处理——并在一次完整无误的刷新完成后将焦点恢复到原先那个精确的 DOM 节点（若发生分页/排序变更、用户交互或目标行已不存在，则取消焦点恢复），同时拦截来自单元格或展开行内部 **React portals** 的指针、点击、变更、提交及键盘激活事件（保留 `Tab` 和 `Escape` 用于焦点移动和关闭）。 |
| 无可用行时的刷新 | `refreshing={true}` 且 `data={[]}` | 仅渲染 `refreshingLabel` 状态提示与 `aria-hidden` 骨架屏；隐藏 `emptyMessage`、`loadError`、分页控件以及 `Previous page`。 |
| 已确认结果为空的查询 | `data={[]}`、`total={0}`、`!loading && !refreshing`、无 `loadError` | 渲染 `<EmptyIcon />` 和 `emptyMessage`（`role="status"`），不显示分页范围，且排序表头为不可交互的纯文本表头。 |
| 后续页为空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、无 `loadError` | 播报 `paginationLabels.emptyPage`（默认为 `'No rows on this page'`），并在 `page > 0` 时渲染一个可聚焦的 `Previous page` 按钮（`paginationLabels.previousPage`），而不显示误导性的范围文本。 |
| 读取失败 | 非空的 `loadError`、`!loading && !refreshing` | 当 `data={[]}` 时：显示 `loadErrorLabels.empty`（`'Could not load this data'`）+ 错误详情，隐藏 `emptyMessage` 和分页控件，并在 `page > 0` 时保持 `Previous page` 可用。当 `data.length > 0` 时：在现有行上方渲染一条警告横幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不在内部缓存先前页面。可以传入 `viewportRef`（`Ref<HTMLDivElement>`），以便在加载、刷新、空状态和错误状态之间持续引用持久存在的 `TableViewport` 滚动区域（不包含分页控件）——例如，当详情抽屉处于打开状态且触发它的行从表格中移除时，将其作为浮层的 `fallbackFocusRef`。在可水平滚动的 `TableViewport` 内部，如果 `:focus-visible` 控件（`button`、`a[href]`、`[role="button"]`）的边框盒或焦点环在任一水平边缘被裁剪，该控件会自动水平滚动进入视野（`behavior: 'instant'`，同时支持 LTR 和 RTL），而不会滚动整个页面或再次移动焦点（在程序化刷新恢复焦点期间会跳过此行为）。其批量操作工具栏采用弹性换行布局，在已选计数上设置 `marginInlineEnd: 'auto'`，并在批量操作栏和分页控件上设置 `scrollMarginBlock: '6px'`，从而确保批量操作在 `320px` 宽度和 200% 字号下的 LTR 与 RTL 布局中均能优雅换行且不会裁剪焦点环；此外，清空选择、删除全部行或刷新时，若焦点原本位于被移除的批量操作按钮上，除非焦点已移至别处，否则会将焦点归还给 `TableViewport`。其分页控件会在省略 `onPageSizeChange` 时隐藏每页条数选择器，对当前激活的 `pageSize` 进行去重，在重新打开时重置菜单焦点，在读取操作中断菜单时关闭已打开的每页条数菜单，在 `busy`/`loading` 期间将由键盘触发的分页焦点暂存至 `TableViewport`，并在请求页面到达后将焦点恢复到对应的分页按钮（或在后续页变为空时恢复到空页的 **Previous page** 按钮）。**仅当**已认证用户、权限、工作区、筛选条件、排序和页码均未发生变化时，才应启用 `refreshing`。只要上述任一条件发生变更，就必须清空先前的 `data`、`total`、`selectedKeys`、已打开的行菜单以及 `loadError`，设置 `loading={true}`，并丢弃来自过期请求的延迟响应。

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

具有主题感知默认配置的 ApexCharts 封装组件。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题默认设置（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传递原始 ApexCharts 选项——这样可以保持主题风格一致。

独立的 `components/chart` 入口可将图表排除在应用的主组件桶（barrel）文件之外。绘图库会按需懒加载。设置数值高度可在加载期间预留图表空间；在 flex/grid 工作区中，该封装组件可自动收缩。提示框与图例会继承当前活动主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会将其禁用。

对于运维类时间序列数据，请使用直线连接、明确标注单位以及本地/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间图表，而顶层 `number[]` 在饼图/环形图中仍保持为数值数组）。对于缺失的采样点请使用 `null`（`y: null`），不要用零替代，也不要跨越长间隔连线。当精确数值很重要时，请提供无障碍名称（`role="img"`、`aria-label`）以及表格形式的替代视图。选择控件应当是位于图形外部、可通过键盘操作的普通按钮。`ChartLegends` 会自动对长标签进行换行。

支持的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片作为 **children** 传入（而非 `slides` 数组属性）：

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

使用 `useLightbox` 管理打开状态和当前索引，然后将 `getLightboxProps()` 展开传递给 `<Lightbox>`（该组件接收 `slides` 数组）。没有 `controller` 属性：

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

在本地 GeoJSON 图层上选择点位、平移地图或清除所选内容。该示例使用打包的地图 Worker 及其自有数据运行。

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

额外特性包括：通过 `ratio` 提供宽高比容器（无布局偏移）、加载出错时的回退方案（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在显示 `fallback` 或 `src`/`srcSet` 为空时也会渲染）、默认懒加载（可通过 `disableLazy` 禁用）以及可选的加载占位符 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）当源属性（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）更新时，会推进内部渲染代次，同步重新挂载底层的 `<img>` 并忽略被取代请求的过期 `onLoad`/`onError` 回调，从而避免在快速 `A → B → A` 切换过程中出现旧像素闪烁。

对于交互式头像或横幅上传/更换界面，请从 `@omnitron-dev/prism/components/image` 导入 `<ImageAction>`（与 `Image` 和 `ImageWithDefault` 一同导出）：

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

`ImageAction` 将 `<Image>` 封装在一个具有无障碍支持的 `ButtonBase` 中，并在居中位置提供 `CameraIcon`（支持 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；请将任何移除操作保留为同级按钮，而不要将交互元素嵌套在其中。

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

每个标签对象的结构为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签字号。`variant="list"` 则会渲染为排序列表。`onTagClick` 会接收完整的标签对象。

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
| `activeLast` | `boolean` | `false` | 保持最后一项面包屑可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` 组件 |

传入 `linkComponent`（例如 react-router 的 `Link`）可使面包屑链接保持客户端导航。请为祖先节点提供真实的目标地址，并让当前页面不带 `href`。当前页面会通过 `aria-current="page"` 进行无障碍播报。返回链接、面包屑链接和折叠溢出链接强制要求至少 `24 × 24` px 的交互目标尺寸。本站已包含 Prism 修正，可在水合（hydration）前确保两个层级在当前主题下均清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器配合使用：

`<Menu>` 采用配置驱动——传入 `items`（类型为 `MenuItemDef[]`），并使用 `useMenu` Hook 驱动打开与锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

适用于深层级导航站点的多栏下拉菜单。它采用配置驱动——传入一个 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可使用 `MegaMenu`（自动适配），或显式指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定 `columns` 列数）：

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

侧边栏导航构建器。`<DashboardLayout>` 在内部使用该组件；你也可以独立使用：

由 `data` 属性驱动——这是一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会根据路由自动推导）：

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

你可以直接传入 React 图标元素，或者传入字符串图标键并搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 映射表（若未提供 `render.navIcon`，字符串键将按字面文本渲染）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 为显式的布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载进度条——在路由切换期间显示。向其传入来自路由器的当前 `pathname`（以及可选的 `search`）；当它们发生变化时进度条会完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免在快速切换时出现闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 采用配置驱动——传入一个 `steps` 数组（没有独立的 `<Step>` 组件）：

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

默认为水平方向；传入 `orientation="vertical"` 可呈现为侧边垂直步骤条。`StepperActions` + `useStepper` 涵盖了“下一步/上一步/重置”的逻辑接线。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有独立的 `<Tab>` 组件。你可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建标签栏并渲染当前激活的面板。`onChange` 会直接接收新的值。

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

当需要在组件外部管理状态时，`useTabs` Hook 可以为你管理激活值状态。Prism 的 `MuiTab` 主题覆盖样式在 `:focus-visible` / `.Mui-focusVisible` 上应用了内嵌键盘焦点轮廓（`outlineOffset: -4`），使焦点环在可滚动标签栏（`.MuiTabs-scroller`）两端边缘保持不被裁剪，同时不改变点击命中区域。

非受控标签页会选中一个启用的项。如果所有项都被禁用，则没有激活的面板。当受控标签页的 `value` 缺失或被禁用时，所有内联面板同样处于非激活状态。对于只读预览或等待水合的视图，请将选中状态保留在受控的 `value` 和 `onChange` 状态中，同时在禁用的标签栏外部（或通过外部 `panelId`）渲染初始内容；随后启用标签页即可激活该选中项。在 `TabItem` 上传入 `panelId`，可在省略 `content` 时将标签关联到外部面板；设置 `compactBelow`（`Breakpoint | number`）则会通过 `ResizeObserver` 测量标签栏的 flex 插槽宽度（不包含 `action`），并在低于阈值时切换为 `NativeSelect`——在模式切换时平滑转移焦点、保留选中项而不触发 `onChange`，并将面板角色切换为 `role="region"`（可关闭标签页在所有宽度下均保持为标签页形态）。

对于可单独关闭的标签页，请在每项上设置 `closable: true` 并提供 `onClose(value)`。关闭图标是该标签页的一部分，当标签页获得焦点时按 **Delete** 键也会请求关闭。点击关闭按钮不会选中未激活的标签页。`closeDisabled` 会在保持可选中状态的同时禁用关闭操作；`closeLabel` 提供本地化的无障碍名称。相同选项也适用于 `TabPanel` 子组件。关闭操作仅代表发起请求：调用方负责确认与移除逻辑，以及受控模式下的选中状态管理。移除后，仅当焦点仍停留在正在关闭的标签页或 `document.body` 上时，焦点才会移动到下一个可用标签页（或在关闭最后一个标签页时移动到前一个标签页）。将焦点移到其他位置（或取消延迟关闭）会取消待执行的标签页焦点恢复，从而确保后续的移除操作永远不会抢夺焦点。当所有标签页都被移除后，调用方应将焦点移至创建控件或其他符合逻辑的下一步操作。默认情况下标签页仍为不可关闭。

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

使用 `<ScrollSpyProvider>` 包裹内容，用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，并从 `useScrollSpy()` Hook 中读取视口内当前区块（`activeId`）来驱动你自己的导航。没有一体式的 `<ScrollSpy items={…}>` 导航小部件：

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

通过 `activeId` 追踪当前位于视口中的区块。用于文档页面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh" />

每当路由变化时将窗口滚动回顶部——只需传入来自路由器的当前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（该组件用于在导航时重置滚动位置——它不是悬浮的“返回顶部”按钮。如需悬浮按钮，请参阅 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨浏览器的原生滚动样式封装。在精细指针设备上，滚动条滑块在空闲时呈透明状态，并在容器悬停或内部获得键盘焦点时显示。其可见性变化不会改变滚动视口的大小。触控输入和强制色彩（forced-colors）模式下会保持原生控件可发现。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可保持滑块始终可见。`hideScrollbar` 仍可在保留滚动功能的同时显式隐藏滚动条。共享 CSS 基线使嵌套的溢出区域具有相同的行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是集成了 react-hook-form 的输入控件**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都继承自 MUI 的 `TextField` 属性，并额外包含：

| 属性 | 类型 | 说明 |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的提示消息会自动流入各个字段（支持国际化）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

小型状态/分类标签（并非 HTML 表单的 `<label>`）。通过 `color` + `variant` 组合实现状态胶囊标签；`StatusLabel` 和 `BooleanLabel` 是内置预设：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。变体支持 `soft`（默认）、`filled`、`outlined` 和 `inverted`。彩色柔和（soft）标签会将半透明填充色与主题纸面（paper）背景叠加合成后，再与文字对比度进行比较，而不是仅依据纸面颜色本身。它们会选择小号文本对比度至少达到 4.5:1 的色调，必要时使用 Prism 的扩展色调色阶。这同样适用于在深色模式下反转色调角色的预设。反色（inverted）标签则使用其白色表面进行对比度计算。

颜色始终与主题的 CSS 变量和自定义前缀保持绑定。对于没有合适色调的普通 MUI 调色板，或只能由浏览器解析的品牌色，将回退至语义文本色。可以通过 `sx` 覆盖外观样式；修改背景或文本颜色时，请务必检查最终的对比度。除了颜色之外，请同时保留文字状态说明，并在缩放后的可视化图表中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串）——省去了在每个调用处手动接入 `useDebounce` 的麻烦。组件内置了清除按钮。`aria-label` 用于独立于占位符为输入框提供无障碍名称；`clearTooltip` 用于设置清除按钮的提示名称。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是由 `useDateRangePicker` Hook 驱动的对话框——将 Hook 的返回值展开传入即可（日期均为 Day.js 值）：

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

`variant` 支持 `'input'`（默认）或 `'calendar'`；传入 `translations` 可对对话框进行本地化（包括 `loading`、`loadError` 和 `retry`，用于首次打开对话框时按需加载的 `@mui/x-date-pickers` 包——加载期间 Escape 和 Cancel 保持可用，Apply 会等待字段加载并完成校验，加载失败时则会显示带 Retry 按钮的 `role="alert"` 横幅）。此外还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 即可打开对话框，且即使在加载过程中也会同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于输入“持续时间”（如 TTL、超时时间）。其值为**以秒为单位**的时长（`null` 表示永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` 接收 `number | null`（秒）。自定义数值要求为 `1..9999` 范围内的整数（`/^\d+$/`）；空值、零、负数、小数、科学计数法或超出范围的草稿输入都会保持无效状态且不触发 `onChange`——无论是失焦还是切换时间单位，都不会恢复旧的有效值。无效草稿会渲染一个通过 `aria-describedby` 关联的可见 `role="alert"` 提示信息，通过 `setCustomValidity` 设置原生约束校验状态（阻止按 `Enter` 提交表单），并同步通知 `onValidityChange?: (valid: boolean) => void`，以便父级表单和对话框在值为 `false` 时禁用确认操作。父级回传的更新即使秒数与某个预设匹配，也会保持自定义模式可编辑；而外部 `value` 变更则会直接替换草稿且不对无法精确表示的值进行四舍五入（例如，`1.5` 小时将显示为 `1.5`，并报告 `onValidityChange(false)`，直到用户修正或改选预设值）。

单位选择器使用了 Prism 支持焦点重置的 `Select`（因此按 `Escape` 取消并重新打开时，漫游焦点会重置到当前选中的选项），结合响应式 `min(...)` 尺寸控制以及 `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`，确保较长的翻译后单位标签和 `role="alert"` 校验提示在 `320px` 视口和 200% 文字缩放下都能整洁换行而不会产生水平溢出。预设选项组带有 `aria-label={labels?.title ?? 'Duration'}`，基于 `rem` 的弹性换行布局可避免控件被裁剪。传入 `labels`（`DurationPickerLabels`）可本地化预设标题（`presets`）、自定义单位文本（`hours`、`days`、`weeks`、`months`）、字段无障碍名称（`amount`、`unit`）以及校验提示信息（`invalidAmount`，默认为 `'Enter a whole number from 1 to 9999.'`）。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗图标和搜索功能的 ISO 3166 国家/地区下拉选择器。它是**无内置静态资源**的——调用方提供 `options` 列表（以及可选的 `getFlagSrc` 解析函数）；Prism 不打包任何国家/地区数据：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值及变更回调均采用小写的 ISO 3166-1 alpha-2 代码（传入 `null` 可清空，另可通过可选的 `worldwideValue` / `worldwideLabel` 提供全球选项）。在选择器内部，每个国家/地区名称仅通过字段值和可见选项文本播报**一次**（国旗和地球图标容器均带有 `aria-hidden="true"` 且 `alt=""`），选项标签在 `320px` 视口和 200% 文字缩放下可整洁换行（`overflowWrap: 'anywhere'`），且 ISO 代码说明文字采用 `text.secondary` 对比度。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh" />

基于 TipTap 的富文本编辑器和只读渲染器。`toolbar` 属性接收一个**预设值**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置对象——不能直接传入裸数组：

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

变更会在编辑器事务中同步触发；昂贵的持久化或预览防抖逻辑应放在宿主侧处理，而不是放在权威草稿数据上。禁用的工具栏项会将 `disabled` 直接透传给 `ButtonBase`，确保不可用命令在 Tab 键导航中被跳过且无法激活；`useToolbarState` 会独立计算 `canUndo` 和 `canRedo`，因此撤销栈为空时绝不会连带禁用重做功能。

当路由不需要语法高亮或编辑功能时，可按以下方式减小打包体积：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，即可使用相同的工具栏预设和纯文本可编辑代码块（保留代码块语言属性），而无需打包 lowlight 语法解析器或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，用于只读展示，避免引入编辑器相关依赖。

存储格式采用 TipTap 的 JSON 文档——可在编辑与查看模式间无缝复用、便于建立全文检索索引，且比原始 HTML 更安全。（渲染器导出名为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码，请在应用入口处导入一次样式表。渲染器会根据接收到的内容自动选择渲染格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入路由感知的 `Link` 组件以保持站内链接在客户端跳转）。

如果只需渲染 Markdown 和净化后的 HTML 且不需要语法高亮规则，可以从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（及 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"` 以及可选的 `math` 属性（按需懒加载 KaTeX 及 `@omnitron-dev/prism/components/research/styles.css`，以渲染 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 和围栏式 `math`/`latex`/`tex` 代码块，同时避免误伤如 `\$5` 这类货币金额，并在复制到剪贴板时保留干净的 TeX 源码），且不包含 `rehype-highlight`（`content-renderer` 中的 `Markdown` 在 `MarkdownView` 基础上封装了语法高亮并共享相同的 `math` 属性）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它会通过 `triggerKey`（默认为 `'k'` 加平台元键）自行管理打开状态——只需传入 `actions`：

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

每个操作项的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题和关键词进行模糊匹配；使用方向键与 Enter 选择；按 Esc 关闭。若需受控模式，可传入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

管理后台表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（`FilterConfig[]`）、维护单个 `values` 对象，并通过统一的 `onChange` 进行更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还导出了用于管理表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`（也可分别从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 单独导入 `AdminDataTable`，以及从 `@omnitron-dev/prism/components/admin-filters/status-chip` 单独导入 `StatusChip`，从而避免将完整筛选工具栏和图标聚合模块打入路由分包）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可本地化行选择复选框及选中状态播报文本。（组件库中没有导出 `<AdminFilters>`，也没有内置“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选项会自动伸展以利用剩余空间；选择器和范围控件则会在溢出前自动收缩。每个工具栏请仅使用一个防抖搜索字段——待触发的防抖编辑与其 `searchKey` 绑定，因此切换搜索字段、接收外部 `values` 更新或调用重置都会立即取消过期的待触发编辑；回显的提交结果不会覆盖更新的按键输入；触发回调时会合并最新的非搜索筛选值，且无关筛选项的重渲染不会重置防抖计时器。

日期范围会存储为 `<key>From` 和 `<key>To`；数值范围会存储为 `<key>Min` 和 `<key>Max`。更新日期范围时会在单次 `onChange` 中同时提交起止两端的值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框和日历弹出层；在单个 `date-range` 筛选项上配置的 `placeholder` 会覆盖共享的日期范围占位符。`boolean` 切换标签会暴露 `aria-pressed` 属性，并通过 `multilineChipSx`（`minHeight: '2rem'`）整洁换行；而 `number-range` 筛选项会渲染语义化的 `<fieldset>`/`<legend>`，内部包含自适应网格布局的 `min`/`max` 输入框（`aria-label="<label> min"` / `"<label> max"`），在 `320px` 视口和 200% 文字缩放下依然清晰可读。部分范围（包括数值 0）也会被视为处于激活状态并可被重置。`onReset` 允许宿主恢复其自定义的默认值。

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

左/右停靠时使用 `width`，上/下停靠时使用 `height`（没有预设的 `size` prop）。通过 `variant` prop 设置变体：
- `temporary`（默认）——覆盖在内容之上，点击背景遮罩关闭
- `persistent`——推动页面内容
- `permanent`——始终可见

临时抽屉会自动将 `aria-labelledby` 设为可见的 `title` 标题，除非你提供了 `PaperProps['aria-label']` 或 `PaperProps['aria-labelledby']`。传入 `closeLabel`（默认为 `'Close drawer'`）可本地化 `44×44` 顶部关闭按钮；当启用 `prefers-reduced-motion: reduce` 时会自动应用 `transitionDuration={0}`。传入 `returnFocusRef` 和 `fallbackFocusRef`（可以是单个 ref，也可以是例如 `[viewportRef, searchRef]` 的有序 ref 数组），即可将关闭时的焦点恢复委托给 `useOverlayFocusReturn`——它会在选择首个可见目标之前，针对 `visualViewport`、裁剪的滚动祖先节点以及重叠的同级元素检查可见性。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包装器（提供一致的区块 `gap` 与可选的 `fill`）。它**不会**渲染标题或面包屑头部——你可以在其上方组合使用 `<Breadcrumbs>` 与标题，或直接使用页面布局。如需面包屑，请使用上文介绍的独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 导航页面，使用 `DocSectionNav` 导航当前页面内的标题。为每个页面提供稳定的 ID 和 `href`，以便在新标签页中打开。将当前页面 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局中，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同的行为。将其根节点置于可滚动的 `nav` 或 `aside` **内部**，并在服务端和客户端使用稳定的标题及首个条目 ID。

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

Lumen 会为每个文档收集一个初始化器。它会尊重键盘焦点、侧边栏内的片段目标以及读者的手动滚动位置。在没有收集渲染器或功能被禁用时，服务端 hook 会返回一个空对象。即使禁用脚本，当前链接仍会保持标记并可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 由配置驱动——直接传入 `items` 数组即可（不存在 `<Accordion.Item>` 子组件）。默认每次仅展开一项；传入 `multiple` 可允许同时展开多个面板：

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

条目结构为：`{ id, title, subtitle?, content, icon?, disabled? }`。另外还导出了便捷包装组件 `<SimpleAccordion>`；它会在 `AccordionSummary` 上分配基于 `useId()` 的确定性 `id` 和 `aria-controls`，同时在 SSR 与水合期间保持外部深层链接 `id` 完整不变。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（带有动态渐变边框的 `Box`）和 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；不存在通用的 `<Animate type="fade-up">` 入场动画包装器）：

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

内联 SVG 并通过 CSS mask 应用颜色（默认使用 `currentColor`——也可传入任意 CSS 颜色，例如通过 `sx` 传入主题令牌）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

让你无需为每种颜色单独导出图标副本即可着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（支持主题模式、布局、配色预设）。使用 `<SettingsProvider>` 包裹应用，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` hook 打开它——不存在带有 `open`/`onClose` props 的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）支持，并持久化至 localStorage。在 `<SettingsDrawer>` 上传入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）即可本地化抽屉标题（已关联至 paper 的 `aria-labelledby`）、面板控件及主题模式名称。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更信息流（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合 `<ChangelogEntry>` 子组件）：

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

## 无障碍访问 — 贯穿全组件库 {#accessibility--across-the-catalog}

每个交互式组件都具备：

- **焦点管理**——模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航**——菜单、选项卡、步骤条、命令面板和灯箱均支持完整的键盘操作。
- **ARIA 角色**——提供正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本**——为纯图标按钮和状态指示器提供 `srOnly` 样式辅助函数、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果**——动画会遵循 `prefers-reduced-motion` 设置。

按钮、输入框和选择器继承了 MUI v9 的无障碍基础，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都通过标准的 `ref` prop 暴露其底层 DOM 元素。React 19 直接通过 props 传递 `ref`——无需额外套用 **`forwardRef` 包装器**，调用方也不再需要 `React.forwardRef`。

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

暴露命令式句柄的组件会在其 props 接口中通过 `ref?: Ref<HandleType>` 字段声明句柄类型——调用体验完全一致，调用方无需繁琐地使用 `useImperativeHandle`。

## MUI v9 插槽属性（slot props） {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式为了向后兼容仍可工作，但在 MUI v9 开发模式下会发出弃用警告——建议在修改相关调用方时迁移至 `slotProps={{ input: { … } }}` 等新写法。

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

相同的迁移也适用于 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 组件导入 {#per-component-subpaths}

下方控件请通过组件聚合入口（barrel）导入。[包索引](../../reference/api-index.mdx)中列出了地图、研究编辑器等大型功能的专用入口。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出 {#also-exported}

以下组件均由 `@omnitron-dev/prism/components` 导出，但前文尚未为其单独设立条目。此处列出它们的真实签名而非虚构示例——仅补全其存在说明。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 的虚拟化列表。行在挂载时测量高度，因此**支持可变高度**，单行展开也不会破坏滚动位置。请保持 `getKey` 稳定并在重新排序时传入新的 `items` 数组，以便在滚动和无关的父组件重渲染期间保留缓存的行测量结果。当父容器没有高度限制时（例如在 Dialog 内部），请设置 `maxHeight`（应用 `contain: 'content'` 而非 `'strict'`，从而使自动高度的视口保持可见）。`onEndReached` 会根据 `loadMoreThreshold` 测量实际滚动距离，每次进入阈值范围时触发一次（当追加的尾部内容仍处于范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包装在网格单元中 |
| `ContentRoot` | styled `div` | 内容渲染器绘制所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支持可选紧凑边栏的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位于 `@omnitron-dev/prism/components` 和 `content-renderer` 中）提供语法高亮；`MarkdownView` **仅**从 `@omnitron-dev/prism/components/markdown-view` 导出（而非 `@omnitron-dev/prism/components`），渲染经过净化处理的 Markdown + HTML 且不包含高亮语法；两者均支持通过 `math` 参数懒加载 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 从表情集中渲染单个表情而无需加载选择器的完整数据集（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态会按 `native` 字形相互隔离） |
| `FlagIcon` | `{ code?, src?, alt?, … }` | 供 `CountrySelect` / `Field.CountrySelect` 使用的国家/地区旗帜图标。独立使用时，请设置本地化的 `alt`（省略时会回退为大写的 `code`，而显式传入 `alt=""` 则即使存在 `code` 也会将其保留为装饰性图标）；如果 `src` 缺失或加载失败，带有名称的旗帜会在回退的 `<span>` 上保留 `role="img"` 和 `aria-label`，并包含一个带有 `aria-hidden="true" focusable="false"` 的地球 SVG，且变更 `src` 会重置错误状态 |
| `ImageWithDefault` | `(props: ImageProps)` | 当图片源加载失败时回退显示图标的 `<Image>` 组件 |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入内容流中的提示框，而非显示在页面边缘。表单错误的处理规范请参阅[表单](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 无需 Provider 的消息提示条——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | `usePopover()` 所适配的弹出框组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出数量显示的叠放头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 图例行组件，可脱离图表单独使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形状的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是上文已介绍的导航 API。它们所组合使用的基础部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也均已导出，以便项目构建四种预设未能覆盖的导航形态。仅在确有此类需求时再使用这些底层组件；上述预设已内置完整的无障碍访问行为。

### 其他页面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立文档页面：[地图](./maps.md)。`Field.*` 表单输入组件请参阅[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 添加了保留源码的 Markdown → 类型化文档 → React 路径（并导出了支持 `embeddedMedia?: 'inline' | 'text'` 的独立 `ResearchDiagram`，用于在加载 Mermaid 之前仅允许严格的纯文本流程图，同时将非 Mermaid 引擎保留为源码块）。导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框、选项卡、KaTeX 和严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 返回文档树、标题大纲和诊断信息；节点属性会保留源码位置。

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

数学公式使用 `$...$` / `$$...$$`，图表使用 `mermaid` 代码围栏，已注册的微件使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 代码围栏。`:::note`、`:::warning` 以及嵌套 `:::tab{label="..."}` 的 `:::tabs` 使用指令语法。自定义微件是带有显式版本化 prop 校验的普通宿主自有 React 组件。源码无法导入 JavaScript、注册组件或授予访问权限。注册表属于各个文档，而非进程级全局状态。`TipTapRenderer` 还暴露了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不受支持的语法结构保持惰性，并附带源码诊断信息。不受支持的图表引擎保留其源码；Pintora 不会被解释为 Mermaid。TeX 在禁用信任模式以及启用展开与大小限制的情况下运行。Mermaid 源码无法更改渲染器配置；渲染后的 SVG 会经过清理并作为隔离的 SVG 图像显示，在保留布局样式的同时不会将文档控制的 CSS 插入页面中。活动元素和链接会被移除；浏览器图像边界会禁用脚本和外部资源。主题更改会串行执行。图表在其自然宽度范围内居中显示，在窄屏上会先缩小至 75% 再出现水平滚动；自定义渲染器可以复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。渲染使用了显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、带额外冒号的嵌套提示框、字面未匹配的起始标记、代码/数学/原始 HTML 内的完整代码围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框）的内容时，请传入 `sourceProfile="docusaurus"`。对于不受信任或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 和来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支持 `embeddedMedia="text"`，用于在保持普通链接可点击的同时显示图像描述。源码/AST/块/边限制约束的是所接受的输入，**而非执行时间**：Mermaid 运行在浏览器主线程上。宿主自有的微件必须独立遵守宿主的无障碍、资源、网络和权限策略。此渲染器仅提供展示能力，不提供证明检查或特定领域的证明语义。不可变修订标识、摘要验证、授权和发布均由宿主负责。未知或失败的块会保留源码，而不会伪装成验证成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个基于 Tiptap/ProseMirror 的面向块的科学编辑器，与 `ResearchDocument` 采用相同的 Markdown、数学公式、图表和微件契约。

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

`initialSource` 刻意设计为仅作初始值使用，而非随每次按键受控更新的字符串。加载其他版本或显式解决冲突时，请替换 React `key`。`onChange` 会接收同步且不可变的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而非内部的 ProseMirror JSON。修订版本、授权、保存请求、冲突处理和协作均由宿主负责。

| 属性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未更改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免整个应用重新渲染。 |
| `ref` | `getSnapshot()`、`focus()` 和 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同时锁定控件和可编辑表面。 |
| `maxSourceLength` | 以 UTF-16 代码单元计量的源码长度限制，受研究文档解析器全局限制的约束。 |
| `labels`, `previewLabels` | 编辑器控件和共享的科学预览标签。 |
| `widgets` | 显式且作用域受限的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块边栏（默认为 `true`）。隐藏时键盘命令仍然可用。 |
| `className`, `sx` | 兼容主题的展示层定制。 |

在空段落中输入 `/` 即可打开插入面板。标题、列表、任务列表、代码、行内公式和普通 GFM 表格具有可编辑结构。块级公式、图表、已注册微件和不受支持的语法会作为原子块保留源码，并提供科学预览和源码对话框。上下文边栏在悬停或选中的块处提供插入功能和块菜单。拖动手柄可重新排序；在触控设备上请使用菜单。Ctrl/Command + Alt + 上/下方向键无需指针设备即可移动当前块。这三种方式共享基于标识的 ProseMirror 事务，会拒绝过期的标识，并在移动后的段落内保留光标位置。每次独立的块操作都是一个独立的撤销步骤，与相邻的输入操作分开。`blockMenu` 和 `dragBlock` 标签支持本地化。整个文档仅挂载一个边栏；科学内容不会被复制到第二个可编辑 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换至 `readOnly` 会关闭打开的编辑对话框并锁定事务命令。不受支持的表格合并单元格和超出预算的操作会被拒绝，而不会静默扁平化或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected`，并保持对话框打开且完整保留用户的输入。

未触及的块会保留原始换行符和语法。已编辑的受支持块会使用 Markdown 转义进行序列化。这**并不**意味着每次编辑后都能实现精确的字节级保留：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子、不透明科学源码以及受支持的格式均会保留。引用式链接、对齐表格和未知语法结构会保留为源码块，而不会进行破坏性近似转换。会话块 ID 不是稳定的发布或引用 ID；请在应用模型中保留不可变的版本标识和源码定位器。

科学预览会在靠近视口时激活。React 不会针对每个事务重新渲染父文档；未更改的块序列化结果会按不可变 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，且 React 节点视图也存在自身开销。请将浏览器输入延迟与解析或序列化分开度量；不提供常数时间编辑或任意文档大小的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

用于类型化知识关系的可配置 React Flow 画布。数据模型独立于 React Flow 节点坐标。关系是具有有序、具名输入和输出出现位置的一等节点，不会被扁平化为互不相关的成对边。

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

该组件不对关系进行认证。宿主决定它代表引用、假设、推导还是其他关系。不同角色中的重复参与者会被保留，且允许存在环。输入校验会拒绝重复标识和悬空引用。实体 ID 和关系 ID 拥有独立的命名空间。

| 属性 | 用途 |
| ---- | ------- |
| `data` | 包含实体和关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可见实体 + 关系节点的最大数量；默认为 300。 |
| `labels` | 本地化的控件、说明和诊断信息。 |
| `onSelect` | 实体或关系选择，包括清除选择。 |
| `layout` | 宿主为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖动后的视觉坐标；并非语义图变更。 |
| `renderDetails` | 宿主提供的所选对象检查器。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间的最小画布空间间距；默认为 8。 |
| `edgeLabelMaxWidth` | 换行前的最大标签宽度，以画布单位计；默认为 240。 |
| `className`, `sx` | 样式和主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个无障碍全屏工作区，其对话框通过可见图谱标题获取无障碍名称（`aria-labelledby`），同时保留选中状态和布局；按 Escape 或点击“收起”可关闭对话框并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图提供了空间导航之外的替代方案。有界邻域仅当关系及其所有端点均在范围内时才会纳入该关系。UI 会显式报告被省略的关系。大型图谱初始显示一个索引，用户可从中选择邻域；该视图中缺少某条边并不意味着该关系不存在。请仅传入已授权的数据：此展示预算不是访问控制、存储限制或服务端分页的替代品。默认网格是一种确定性的初始布局，而非因果顺序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个测量放置层。每个有序出现位置都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框，对较长的角色文本进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会带有一条指向其自身路径中点的虚线引导线。放置结果对于所测量的几何尺寸是确定性的；它并不宣称实现了全局最小布局，也不通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放变换作用于同一套世界几何坐标。自适应视图控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户的视口状态。所有已纳入的边都会保持挂载状态，因此视口裁剪不会静默丢弃角色或更改其放置位置。`visibleBudget` 仍会限制所纳入的关联投影。选中一条连线即可查看其关系及完整的有序端口列表；可搜索索引仍可作为键盘替代方式。请使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点状态。

### 引擎选择与适用范围 {#engine-choices-and-scope}

科学编辑器基于现有的 Tiptap/ProseMirror 技术栈进行扩展，避免了引入第二个互不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级编辑体验；Lexical 提供了另一套编辑器状态与插件系统；Slate/Plate、Milkdown、Editor.js 和 Quill 则提供了不同的集成契约。对于此类工作负载而言，没有任何一种方案天生更快。所选方案将 Prism 由宿主控制的 MUI 设计、Markdown 保留能力以及科学渲染整合在同一套契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了设计参考。

React Flow 用于构建可检查的交互式关系图。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)为稳定的节点组件、记忆化投影和有界视图提供了设计参考。在测量实际规模后，诸如 Cytoscape 或 Sigma 之类的 Canvas 或 WebGL 渲染器仍可作为聚合概览图表的宿主级选择。当前组件并非无限制的百万级节点画布，也不是语义推理引擎。这两个组件均支持由应用程序控制的标签、数据、策略与扩展注册表；二者均不依赖特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格既不是存储格式，也不是证明模型。实时协作、持久块标识、离线草稿、领域特定语义命令以及证明检查都需要显式的宿主协议，块级控件本身并不意味着具备这些能力。浏览器验收测试套件覆盖实际拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。一个独立的 2000 块输入测试样本记录了从 beforeinput 到动画帧（animation-frame）的耗时；这些属于本地诊断测量数据，并非现网 INP 指标，也不代表“最快编辑器”的声明。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助函数 | 入口点 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情符号选择器（约 80 kB gzip 压缩数据集；请通过其子路径导入，以将其限制在路由作用域内） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 单个表情符号字形渲染器，不包含选择器的搜索目录 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 Markdown + HTML 渲染器，不包含语法高亮词法规则（支持 `math` 以按需懒加载 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定宽高比图片以及无障碍的头像/横幅操作按钮（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 独立的文件上传表单字段，不包含日期/时间选择器或编辑器打包体积 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 适用于 `sm` 断点以下 `<Dialog scroll="paper">` 的可复用移动端底部抽屉样式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 可选的纸片（Chip）样式辅助函数，用于在长无空格标签换行时保持图标与删除控件不被压缩 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 独立的 Mermaid 图表块，支持 `embeddedMedia="text"` 文本流程图白名单 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 围绕 MapLibre 控件按优先级排序的非重叠地图标签布局工具 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 只读的结构化 TipTap 内容展示组件，无编辑器依赖 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 支持无障碍访问的共享范围数值对比表格，使用不同 SVG 形状区分数据 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持无障碍访问且可保持焦点的不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 服务端中立的精确小数与币种金额格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不依赖 React 或 MUI 的服务端中立更新监视器工厂函数 |
| `<Rail>` | `@omnitron-dev/prism/components` | 基于 CSS 滚动吸附（scroll-snap）的横向条目轨道，支持响应式 `itemWidth` 和悬停感知的滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 区域设置感知的倒计时状态标签，按 `later` → `soon` → `urgent` → `overdue` 状态流转，并附带 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 推广展示位，具备保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴折叠面板状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器及堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透（spoiler）折叠插件及 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏基础原语与扩展 |

## 按需导入组件 {#opt-in-component-imports}

Console 通过专用的包入口点导入其组件。在已发布的构建产物中，每个入口都同时包含 JavaScript 代码与类型声明，因此应用程序可以在不加载地图或富文本编辑器的情况下使用导航、反馈和数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件分组支持独立导入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（以及分别针对 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 的专用 `*/styles.css` 样式表子路径）。

请使用 `@omnitron-dev/prism/core`（对于无需 `stylis-plugin-rtl` 的固定从左到右（LTR）布局应用，可使用 `@omnitron-dev/prism/core/ltr`）来导入 `PrismProvider` 及其核心 Hook；使用 `@omnitron-dev/prism/ui` 导入轻量级 MUI v9 基础原语和 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 进行布局组合；使用 `@omnitron-dev/prism/state` 导入状态存储（stores）；使用 `@omnitron-dev/prism/netron` 导入 RPC 与鉴权守卫；若需避免引入客户端 UI 依赖，请使用服务端中立的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根入口（root barrel）仍保持兼容，但按需导入能让使用方更精细地控制自身的依赖图。

## 延伸阅读 {#see-also}

- [区块（Blocks）](./blocks.md) — 由组件构建的全页复合模块
- [布局（Layouts）](./layouts.md) — 外壳组件
- [表单（Forms）](./forms.md) — `<Field>` 与基于 Schema 驱动的表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题（Theme）](./theme.md) — 配色、排版与深色模式
