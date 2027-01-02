---
sidebar_position: 2
id: "zh/frontend/prism/components"
slug: "/zh/docs/frontend/prism/components"
title: "组件目录"
description: "Prism 中各微件的逐组件参考文档。"
locale: "zh"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# 组件目录 {#components-catalog}

选择一项任务，试用示例并打开 **Source code** 查看 TypeScript 代码。
即使禁用 JavaScript，本参考文档依然可用。

| 任务 | 前往 |
| --- | --- |
| 解释错误或显示进度 | [状态与反馈](#status--feedback) |
| 在不丢失草稿的情况下提供重新加载选项 | [更新通知](#update-notices) |
| 展示记录 | [数据展示](#data-display) |
| 在屏幕间切换 | [导航](#navigation) |
| 收集输入 | [表单](#input--form) |
| 编排页面 | [布局工具](#layout--utility)或[页面布局](./layouts.md) |
| 组装文档工作区 | [文档布局](#doclayout)或[研究工作区](./research.md) |

如需完整的屏幕区块，请使用[区块](./blocks.md)。
在集成组件之前，请先查阅[导入方式](#per-component-subpaths)和[键盘交互行为](#accessibility--across-the-catalog)。

## 状态与反馈 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

该示例初始处于有效状态。选择 **Show validation error** 即可查看 `FormAlert`；其中的提示消息仅属于此示例。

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
| `onClose` | `() => void` | — | 关闭回调（仅在 `closable={true}` 时渲染关闭按钮） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 视觉权重 |
| `icon` | `ReactNode \| false` | （派生值） | 自定义覆盖（或设为 `false` 隐藏） |
| `closable` | `boolean` | `false` | 显示关闭按钮（`onClose` 渲染按钮时必需） |

**`<FormAlert>`** 是用于**内联**表单错误的规范组件——toast/snackbar 仅保留给瞬时后台事件使用。它默认使用 `severity="error"`；请通过 **children** 传入消息（不存在 `error` 属性）。启用 `autoScroll` 时，它会尊重 `prefers-reduced-motion: reduce`（使用 `behavior: 'instant'` 而非 `'smooth'`）。与 `react-hook-form` 配合使用：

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

当新构建到达时，请保持编辑器处于挂载状态。每个应用创建一个监视器，并在路由之上渲染其通知。读取器属于你的应用。在此示例中，服务器在 `/build.json` 发布 `{ "version": "…" }`，且 HTML 中包含匹配的 `<meta name="build">`。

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

上述读取器仅比较构建 ID。对于维护场景，请使用显式授权或结束挂起的受信任状态端点。在启用阻塞式响应之前，请先确定每种状态的显示方式。

| 快照 | 用户看到的内容 | 变更时机 |
| --- | --- | --- |
| `current` | 无通知 | 同样也是首次读取前的初始服务端快照。 |
| `scheduled` | 非阻塞性公告 | 可选的 `checkAt`（以 Unix 纪元毫秒表示）用于请求再次读取。到达该时间点本身无法启动挂起。 |
| `holding` | 带有必填 `title` 的模态框 | 经过验证的状态，或经认证的维护拒绝后调用 `updates.hold(data)`。 |
| `unconfirmed` | 阻塞通知保持打开 | 在挂起期间读取失败或连接中断。此时应提供 `updates.refresh()`。 |
| `available` / `load-error` | 带有你所提供操作的非阻塞性通知 | 存在不同的构建或 Vite 预加载错误。仅资源错误本身无法证明有更新。 |

`useUpdateMonitor` 会随其所属组件一同启动并释放观察器。
正常情况下的默认轮询间隔为 60 秒，阻塞状态下为 5 秒。
读取在 5 秒后超时。隐藏或离线的标签页会停止轮询，并在返回时重新检查。仅靠单次读取失败无法清除挂起状态。请保持模态框背后的表单处于挂载状态。按 Escape 键或点击遮罩层背景均无法关闭该模态框。监视器绝不会自动刷新标签页或重试用户操作。
若要在早期引导模块或与服务端无关的代码中初始化监视器而不引入 React 或 MUI，请从 `@omnitron-dev/prism/update-monitor` 导入 `createUpdateMonitor`（及其类型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它导出了与 `@omnitron-dev/prism/components/alert` 完全相同的工厂函数，同时将 `useUpdateMonitor` 和 `UpdateNotice` 保留在 UI 入口中。
另请参阅 [Console 如何处理失败路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 还导出了 `<NotificationCenter>`，这是 Console 和协作研究工作区使用的支持键盘无障碍访问的通知对话框。打开对话框绝不会自动将条目标记为已读；宿主应用负责提供已授权并分页的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 筛选状态、`onOpenItem`、`onMarkRead` 以及可选的 `onMarkAllRead` 回调。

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

瞬时全局通知。`<PrismProvider>` **不会**自动挂载 snackbar 宿主容器——在调用 `useSnackbar()` 之前，请先用 `<SnackbarProvider>`（来自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹你的应用：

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

`useSnackbar()` 还暴露了 `success` / `error` / `warning` / `info` / `close` 快捷方法。可在 `<SnackbarProvider>` 上配置 `defaultDuration`、`defaultPosition` 和 `sx`（`maxSnackbars` 为兼容性声明在 props 类型中，但运行时会被忽略：同一时间最多只渲染一条 snackbar，每次调用 `show()` 都会替换当前显示的那一条）。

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

`onConfirm` 可以是异步函数——传入 `loading` 可在其解析期间显示加载旋转器。`<ConfirmDialog>` 内部通过同步的 `acting` ref 同时保护 `onConfirm` 和 `onClose`，从而在 React 提交禁用状态之前忽略快速双击或重入回调；在 `DialogActions` 上抑制按住 `Enter` 产生的重复触发（`event.repeat`）；并且每当 `open && loading` 禁用了已获焦的操作按钮时——或者当 `disabled` 在 **Confirm** 拥有焦点时撤销确认操作（如果 **Cancel** 拥有焦点则保留 **Cancel** 的焦点）——在 `useLayoutEffect` 中将焦点移至 `[role="dialog"]`，从而确保焦点绝不会跌落到 `document.body` 上（即使发生立即拒绝或审阅中途权限变更，也能使 `Escape` 保持在对话框内生效）。此外还导出了 `<DeleteDialog>` 预设组件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上传入 `mobileSheet`（默认为 `false`）——或将从 `@omnitron-dev/prism/components/confirm-dialog` 导出的 `mobileDialogSheetSx` 辅助样式应用到自定义的 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` 上——即可在 `sm` 断点以下渲染底部抽屉（最高 `90dvh`，感知安全区域和 `env(keyboard-inset-height)`，支持可滚动内容及自动换行操作栏），同时保持桌面端、`fullScreen` 和 `scroll="body"` 行为不变。

对于需要在滚动查看证据时保持标题和决策按钮始终可见的长篇运营审阅场景，`@omnitron-dev/prism/components/confirm-dialog` 还导出了 `<ReviewDialog>`：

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

当审阅无法安全关闭时请省略 `onClose`；退出后焦点会通过 `useOverlayFocusReturn` 返回至触发元素。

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

集成了 Prism 主题的标准 MUI 工具提示。请包裹单个子元素（而非 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh" />

全视口加载条——典型用法是作为 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

传入 `portal` 可通过 Portal 渲染，或通过 `slots.progress` / `slotProps.progress` 覆盖进度指示器。此外还导出了 `SplashScreen`（带品牌标识的全屏加载页）和 `Spinner`（内联加载旋转器）。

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

友好的空状态卡片。请在所有可能为空的列表中使用它。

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

`illustration` 和 `icon` 均接收 `ReactNode`（不存在内置的具名插图）。`icon` 会在彩色圆形容器中渲染；`illustration` 则按原样渲染。`SearchEmptyContent` 和 `LoadingEmptyContent` 为预设变体。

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

用于捕获同步渲染错误。它不会捕获异步或事件处理程序中的错误——那些错误会交由全局 window 错误处理器处理。省略 `fallback` 将使用内置的错误页面（在开发模式下附带堆栈详情）。

请将路由边界放置在 outlet 周围，并将持久化编辑器保持在其外部。如果新的 `resetKeys` 值导致了失败，边界将显示一次 fallback；随后这些键再次变化时，才会重置已经可见的 fallback。这可防止在同一次更新期间重试失败的路由。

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

提供线性和环形变体，支持确定进度和不确定进度模式。（不存在单一的 `<Progress>` 导出——请选用具体的组件。）

`CountdownRing` 是向一个**截止时间**（`Date` 或 ISO 字符串）倒计时，而非按固定时长计时：它能在组件重新挂载和标签页切入后台后依然准确计时，而普通时长计时器在这两种情况下都会出错。`totalMs` 仅用作填充比例的分母——省略它时圆环将从满格开始。当剩余时间低于 `warningThresholdMs` 时会切换为 `warningColor`，超过截止时间后则切换为 `expiredColor`。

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

`StatCard` 接收 `label` 和 `value`（均为必填），以及 `change`（百分比，带方向指示渲染）、`icon`、`color`、`subtitle` 和 `loading`。它继承自 `Omit<CardProps, 'children'>`，因此从 `Card` 继承的 `title` 是一个有效 prop——但它表示的是*卡片标题*，而非统计指标本身。若为卡片传入 `title` 和 `total`，会渲染出一个带有标题但下方统计值为空的瓷贴，这也是为什么传错属性组合时乍一看并不像出错的原因。在窄容器中，`StatCard` 使用内联容器查询（当提供 `icon` 时设置 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文本列会规整换行（`minWidth: 0`、`overflowWrap: 'anywhere'`），加载骨架屏限制在 `maxWidth: '100%'`，而装饰性 `icon` 包裹容器（`aria-hidden="true"`）在宽度低于 `10rem` 时会自动隐藏。

| 属性 | 类型 | 默认值 | 说明 |
| ---- | ---- | ------ | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 视觉权重 |
| `title` | `ReactNode` | — | 卡片头部标题 |
| `subheader` | `ReactNode` | — | 卡片头部副标题 |
| `headerAction` | `ReactNode` | — | 头部右上角插槽 |
| `actions` | `ReactNode` | — | 底部操作行 |
| `disablePadding` | `boolean` | `false` | 移除内容内边距 |

Card 继承自 MUI 的 `Card`，因此 MUI 的 props（`onClick`、`elevation`、`sx` 等）会直接透传。此外还导出了 `CardSection` 和 `StatCard`。卡片通常在 `<Grid>` 中排列——`<Card>` 本身不负责布局。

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
| `src` | `string` | — | 图片 URL；不可用时回退为姓名首字母 |
| `name` | `string` | — | 用于提取首字母和 alt 文本 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 状态指示圆点 |
| `badge` | `ReactNode` | — | 角标（例如计数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退样式是**确定性的**——相同的名称始终会生成相同的颜色和首字母组合，因此即使没有头像照片，用户在视觉上也是可区分的。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh" />

`<Badge>` 封装了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。对于计数角标叠加，使用 `<CountBadge>` 辅助组件（配合 `count` / `max`）会更顺手；`<StatusDot>` 则用于渲染独立的状态圆点：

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

`max` 用于限制显示数值的上限，超出时附加 `+` 后缀（如 `99+`）；`variant="dot"` 会显示一个不带数字的彩色圆点。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh" />

底层表格组件。对于大多数应用表格，建议优先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（从 `components/admin-filters` 重新导出），它们增加了筛选、排序、分页和行操作功能。

`<Table>` 是配置驱动的——直接传入 `columns` 和 `data`（它不是 MUI 风格的 `<TableRow>` / `<TableCell>` 组合方式）：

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

从 Prism 0.4.13 起，可在用于标识每条记录的列上设置 `rowHeader: true`。该列的单元格将成为原生行表头，从而使屏幕阅读器在读取其他列的度量数据时能够识别对应的记录。
该组件还支持 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }`——为当前页上的每个分组渲染一个带标签的 `<tbody>`，其中不可选中的 `data-group-header` 行会在 `TableViewport` 方向键导航时被跳过，不计入分页计数，同时在行回调中保留原始页内索引）以及 `loading` 等 props（详见 `TableProps`）。`Table` 和 `AdminDataTable` 均使用带有可本地化 `scrollLabel` 的有界且可通过键盘聚焦的 `TableViewport`。分页器保持在滚动区域之外，并能自适应容器宽度（省略 `onRowsPerPageChange` 时隐藏每页行数选择器、对当前页大小去重，并在重新打开时重置分页菜单的漫游焦点）；`maxHeight` 用于限制行区域高度。粘性表头单元格使用不透明的主题表面背景。配置了 `onRowClick` 的行在行本身获得焦点时可响应非连续触发的 `Enter` 和 `Space` 键（忽略长按触发的 `event.repeat`）；来自嵌套交互控件（包括 `[role="combobox"]` 和 `[role="option"]`）的键盘事件则保留其原有行为。

使用 `TableColumn.minWidth` 或表格的 `sx` 以确保列宽清晰可读。`AdminDataTable` 接受用于表格整体的 `minWidth` 以及用于单列的 `ColumnDef.minWidth`。对于组合式的 MUI 表格，可直接复用同一个视口组件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

请将分页器保持在 `TableViewport` 外部。它仅提供滚动区域，不负责行数据、排序或另一套分页实现。

对于需要同时向屏幕阅读器用户和视力正常读者提供精确数值与视觉标记的共享范围数值对比，`@omnitron-dev/prism/components/table`（也从 `@omnitron-dev/prism/components` 和根入口重新导出）导出了 `ComparisonScale`（以及 `ComparisonScaleProps` 和 `ComparisonScaleRow`）：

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

`ComparisonScale` 会渲染一个包含行表头、装饰性 SVG 点图轨道（`aria-hidden="true"`）以及 `<bdi>` 数值的原生 `<table>`。每一行使用四种不同标记形状之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 会渲染在范围起点，`null` 会渲染 `missingLabel`（默认为 `'—'`）且不显示标记，而无效边界、重复 ID、不支持的形状或超出范围的数值会抛出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（也从 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 和 `@omnitron-dev/prism` 重新导出）提供了一个基于 `TableViewport` 构建的服务端分页、可排序、可选择的管理表格，具有显式的读取状态隔离机制，以确保陈旧行数据和过早的总数统计不会在查询或权限变更时泄漏。

| 状态 | Props | 渲染行为 |
| --- | --- | --- |
| 首次读取或作用域变更 | `loading={true}`（优先级高于 `refreshing`） | 在表格上设置 `aria-busy="true"`，在处于忙碌状态的表格外部渲染一个 `role="status"` 标签（`loadingLabel`，默认为 `'Loading data…'`），显示 `aria-hidden` 骨架屏行，并隐藏先前的行、`loadError`、`renderExpanded`、`bulkActions` 和 `TablePagination`（避免过早显示 `0–0 of 0` 总数）。 |
| 同一已授权页面刷新中 | `refreshing={true}` 且包含已确认的 `data`（`loading={false}`） | 设置 `aria-busy="true"`，在表格外部播报 `refreshingLabel`（默认为 `'Refreshing data…'`，在窄视口下可规整换行），保持当前行与数据范围以只读形式可见，禁用排序、选择、`TableViewport` 键盘导航和分页（通过 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即关闭所有已打开的通过传送门挂载的每页行数菜单），隐藏 `bulkActions` 和部分失败提示 `loadError`，在 `<tbody>` 上设置 `inert`，将带键行或已展开的带键详情行（`rowKey` 或 `row.id != null` / `data-keyed`，交互行保持 `tabIndex={-1}`，分组片段键添加 `group:` 前缀）上的键盘焦点暂存至 `TableViewport`（`[role="region"]`），并在顺利刷新后将焦点恢复到该精确的 DOM 节点（在分页/排序变更、用户交互或目标行缺失时取消恢复），同时屏蔽单元格或展开行内 **React portals** 中的指针、点击、变更、提交和键盘激活事件（保留 `Tab` 和 `Escape` 用于焦点移动和关闭操作）。 |
| 无可用行时的刷新 | `refreshing={true}` 且 `data={[]}` | 仅渲染 `refreshingLabel` 状态和 `aria-hidden` 骨架屏；隐藏 `emptyMessage`、`loadError`、分页器以及 `Previous page`。 |
| 确认结果为空的查询 | `data={[]}`、`total={0}`、`!loading && !refreshing`，无 `loadError` | 渲染 `<EmptyIcon />` 和 `emptyMessage`（`role="status"`），不显示分页范围，排序表头呈非交互的普通表头。 |
| 后续页为空 | `data={[]}`、`total > 0`、`!loading && !refreshing`，无 `loadError` | 播报 `paginationLabels.emptyPage`（默认为 `'No rows on this page'`），并在 `page > 0` 时渲染一个可聚焦的 `Previous page` 按钮（`paginationLabels.previousPage`），不显示会产生误导的范围信息。 |
| 读取失败 | 非空 `loadError`，`!loading && !refreshing` | 当 `data={[]}` 时：显示 `loadErrorLabels.empty`（`'Could not load this data'`）及错误详情，隐藏 `emptyMessage` 和分页器，并在 `page > 0` 时保持 `Previous page` 可用。当 `data.length > 0` 时：在现有行上方渲染一条警告横幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不会在内部缓存先前页面的数据。可传入 `viewportRef`（`Ref<HTMLDivElement>`）以在加载、刷新、空状态和错误状态之间持续引用 `TableViewport` 滚动区域（不包含分页器）——例如，当打开详情抽屉期间触发行从表格中移除时，可将其用作浮层的 `fallbackFocusRef`。在可水平滚动的 `TableViewport` 内部，当 `:focus-visible` 控件（`button`、`a[href]`、`[role="button"]`）的边界框或焦点环在任一水平边缘被裁剪时，会自动水平滚动到可见区域（`behavior: 'instant'`，同时支持 LTR 和 RTL），而不会滚动页面或再次移动焦点（在刷新后的程序化焦点恢复期间会跳过此行为）。其批量操作工具栏采用弹性换行布局，并在已选数量上设置 `marginInlineEnd: 'auto'`，从而确保批量操作在 `320px` 宽度和 200% 文本缩放下无论 LTR 还是 RTL 都能规整换行且不裁剪焦点环。其分页控件在省略 `onPageSizeChange` 时会隐藏每页大小选择器，对当前 `pageSize` 去重，在重新打开时重置菜单焦点，在读取中断时关闭已打开的每页大小菜单，在处于 `busy`/`loading` 状态时将由键盘触发的分页焦点暂存到 `TableViewport`，并在所请求的页面到达后将焦点恢复到对应的分页按钮（或在后续页变为空时恢复到空页的 **Previous page** 按钮）。**仅当**已认证用户、权限、工作区、筛选条件、排序和页码均未改变时，才启用 `refreshing`。每当上述任意一项发生变化时，请清除先前的 `data`、`total`、`selectedKeys`、已打开的行菜单和 `loadError`，设置 `loading={true}`，并丢弃已被取代请求的延迟响应。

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

`useChart` 会将你的覆盖配置合并到 Prism 主题的默认配置（颜色、网格线、提示框、字体）中。请始终通过它来配置，而不是直接传入原始的 ApexCharts 选项——这样可以保持主题风格一致。

独立的 `components/chart` 入口可将图表排除在应用的主组件桶（barrel）之外。绘图库采用懒加载。数值型高度会在加载期间预留图表空间；该封装容器可在 flex/grid 工作区中收缩。提示框和图例会继承当前激活的主题，包括自定义 CSS 变量前缀。即使调用方启用了动画，`prefers-reduced-motion` 也会将其禁用。

对于运维时间序列图表，请使用直线、明确的单位以及本地/UTC 时间标签。`ChartSeries` 支持 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用于 `rangeBar` 和 `rangeArea` 区间，而顶层的 `number[]` 仍保持纯数值形式以用于饼图/环形图）。对于缺失样本，请使用 `null`（`y: null`）；不要用零替代，也不要跨越长间隔直接连线。当精确数值很重要时，请提供无障碍名称（`role="img"`、`aria-label`）以及表格形式的替代视图。选择控件应为放置在图像外部的普通键盘可操作按钮。`ChartLegends` 会对较长标签进行换行。

支持的 `type` 值包括：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（没有 `column` 类型——请使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh" />

幻灯片作为 **children** 传入（而非通过 `slides` 数组属性）：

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

使用 `useLightbox` 驱动打开/索引状态，然后将 `getLightboxProps()` 展开传入 `<Lightbox>`（该组件接收 `slides` 数组）。没有 `controller` 属性：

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

在本地 GeoJSON 图层上选择点位、平移地图或清除当前选择。该示例使用打包好的地图 Worker 及其自有数据运行。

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

新增特性：通过 `ratio` 提供宽高比容器（避免布局偏移）、加载出错时的回退显示（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在显示 `fallback` 或 `src`/`srcSet` 为空时也会渲染）、默认懒加载（可通过 `disableLazy` 禁用），以及可选的加载 `placeholder`。（属性名为 `ratio`，而非 `aspectRatio`。）当图像源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）时，会推进内部渲染代数，同步重新挂载底层 `<img>` 并忽略来自已过期请求的旧 `onLoad`/`onError` 回调，从而避免在快速 `A → B → A` 切换期间出现旧像素闪烁。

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

`ImageAction` 将 `<Image>` 封装在单个无障碍 `ButtonBase` 中，并带有居中的 `CameraIcon`（支持 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；请将任何移除操作保留为同级按钮，而不要在其中嵌套交互式元素。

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

每个标签的结构为 `{ id, name, slug, postCount, … }`；标签云会根据 `postCount` 按比例调整标签大小。`variant="list"` 则会改为渲染排序列表。`onTagClick` 会接收完整的标签对象。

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
| `links` | `BreadcrumbLinkProps[]`（`{ name, href?, icon? }`） | — | 面包屑路径 |
| `heading` | `string` | — | 面包屑上方的页面标题 |
| `activeLast` | `boolean` | `false` | 保持最后一项可点击 |
| `backHref` | `string` | — | 在标题前显示返回箭头 |
| `action` | `ReactNode` | — | 右侧操作插槽 |
| `linkComponent` | `ElementType` | — | 用于客户端导航的路由 `Link` |

传入 `linkComponent`（例如 react-router 的 `Link`）以保持面包屑链接采用客户端导航。为祖先条目提供真实的目标地址，并让当前页面不带 `href`。当前页面通过 `aria-current="page"` 宣告。返回按钮、面包屑及折叠后的溢出链接均强制保持至少 `24 × 24` px 的交互目标尺寸。本站已包含 Prism 的相关修正，使水合（hydration）前两级文本在当前主题下均保持清晰可读。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh" />

下拉菜单。可与 `<IconButton>` 或任意触发器配合使用：

`<Menu>` 由配置驱动——传入 `items`（`MenuItemDef[]`），并使用 `useMenu` Hook 驱动打开和锚点状态。没有 `<MenuItem>` / `<MenuDivider>` 子组件：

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

条目结构：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。同时还导出了用于右键菜单的 `<ContextMenu>` 变体。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh" />

适用于深层级导航站点的多列下拉菜单。它同样由配置驱动——传入 `data` 数组（没有 `<MegaMenuColumn>` 子组件）。可使用 `MegaMenu`（自动），或显式使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 变体：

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

用于导航中心的紧凑卡片。`<NavCard>` 通过 `to` + `linkComponent`（而非 `href`）进行导航；`icon` 为 `ReactNode`。`<NavCardGrid>` 会根据 `minTileWidth` 自动换行（而非固定的 `columns` 列数）：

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

侧边栏导航构建器。`<DashboardLayout>` 在内部使用该组件，你也可以独立使用：

由 `data` 属性驱动——它是一个分组数组，每个分组包含可选的 `subheader` 和 `items` 数组（激活状态会自动从路由推导）：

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

可直接传入 React 图标元素，或同时传入字符串图标键与 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 映射（若未提供 `render.navIcon`，字符串键将作为字面文本渲染）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 是显式的布局变体。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh" />

页面顶部加载条——在路由切换期间显示。向其传入路由提供的当前 `pathname`（以及可选的 `search`）；当这些值发生变化时，加载条即完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（默认 100ms）可避免快速切换时出现闪烁。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh" />

`<Stepper>` 由配置驱动——传入 `steps` 数组（没有单独的 `<Step>` 组件）：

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

默认为水平布局；传入 `orientation="vertical"` 可切换为侧边垂直步骤条。`StepperActions` + `useStepper` 涵盖了下一步/上一步/重置的联动逻辑。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh" />

没有单独的 `<Tab>` 组件。既可以传入包含 `{ value, label, content }` 的 `tabs` 数组，也可以组合使用 `<TabPanel>` 子组件——`<Tabs>` 会根据每个面板的 `value` / `label` 构建选项卡栏并渲染当前激活的面板。`onChange` 会直接接收新的 value。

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

当你在组件外部需要管理激活值状态时，可使用 `useTabs` Hook。Prism 的 `MuiTab` 主题覆盖样式在 `:focus-visible` / `.Mui-focusVisible` 上应用了内嵌键盘焦点轮廓（`outlineOffset: -4`），确保焦点环在可滚动选项卡栏（`.MuiTabs-scroller`）两端边缘不会被裁切，同时不改变点击命中区域。

非受控选项卡会选中一个可用的条目。如果所有条目均被禁用，则没有激活的面板。在受控选项卡中，若 `value` 缺失或对应条目被禁用，同样会使所有内联面板处于未激活状态。对于只读预览或等待水合的视图，请将选中项保存在受控的 `value` 和 `onChange` 状态中，同时在已禁用的选项卡栏外部（或通过外部 `panelId`）渲染初始内容；待选项卡启用后，该选中项随即激活。当省略 `content` 时，可在 `TabItem` 上传入 `panelId` 将选项卡链接到外部面板；设置 `compactBelow`（`Breakpoint | number`）则会通过 `ResizeObserver` 测量选项卡栏的 flex 插槽（不含 `action`），并在低于阈值时切换为 `NativeSelect`——在模式切换时平滑转移焦点，保留当前选中项而不触发 `onChange`，并将面板角色切换为 `role="region"`（可关闭的选项卡在所有宽度下均保持为选项卡形态）。

如需单独可关闭的选项卡，请在每个条目上设置 `closable: true` 并提供 `onClose(value)`。关闭图标属于该选项卡的一部分，当选项卡获得焦点时按下 **Delete** 键会请求关闭。点击关闭不会选中未激活的选项卡。`closeDisabled` 会暂停关闭功能同时保留选择能力；`closeLabel` 用于提供本地化的无障碍名称。相同选项同样适用于 `TabPanel` 子组件。关闭行为仅是一次请求：确认、移除以及受控模式下的选中状态更新均由调用方负责。移除后，焦点会移至下一个可用选项卡，或在关闭最后一个选项卡时移至前一个选项卡——但前提是焦点仍停留在正在关闭的选项卡或 `document.body` 上。将焦点移至他处（或取消延迟关闭）会取消待定的选项卡焦点恢复，从而避免后续移除操作抢夺焦点。当所有选项卡都被移除时，调用方应将焦点移至新建控件或另一个符合逻辑的后续操作上。默认选项卡保持不可关闭。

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

将内容包裹在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 标记每个需要追踪的区域，然后从 `useScrollSpy()` Hook 中读取当前视口内的章节（`activeId`）来驱动你自己的导航。没有一体式的 `<ScrollSpy items={…}>` 导航控件：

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

每当路由变化时将窗口滚动回顶部——传入路由提供的当前 `pathname`：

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

跨浏览器的原生滚动条样式封装。在精细指针设备上，滑块在空闲时呈透明状态，并在容器悬停或内部获得键盘焦点时显示。其可见性变化不会改变滚动视口的大小。触控输入和高对比度（forced-colors）模式下会保持原生控件可发现。

`autoHide` 默认为 `true`；设置 `autoHide={false}` 可保持滑块常驻显示。`hideScrollbar` 仍可在保留滚动功能的同时显式隐藏滚动条。共享 CSS 基线会为嵌套的溢出区域赋予相同行为。

## 输入与表单 {#input--form}

### `Field`（命名空间：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh" />

`Field` 是一个集成了 react-hook-form 的输入组件**命名空间**——你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等组件，而不是单个多态的 `<Field>` 元素。每个字段都会根据 `name` 从外层的 react-hook-form `FormProvider` 中读取状态：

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

每个文本字段都会扩展 MUI 的 `TextField` 属性，并额外支持：

| Prop | Type | Notes |
| ---- | ---- | ----- |
| `name` | `string` | 映射到 react-hook-form 字段（必填） |
| `rules` | `RegisterOptions` | 单字段的 react-hook-form 校验规则 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 继承自 MUI `TextField` |

当你使用 [`<SchemaProvider>`](./forms.md) 包裹表单时，Zod schema 的校验消息会自动流入各个字段（支持 i18n）；`rules` 可按单个字段进行覆盖。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh" />

一个小型状态/分类标签（并非 HTML 表单中的 `<label>`）。可使用 `color` + `variant` 来展示状态胶囊；`StatusLabel` 和 `BooleanLabel` 是预设组件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

独立入口为 `@omnitron-dev/prism/components/label`。变体包括 `soft`（默认）、`filled`、`outlined` 和 `inverted`。彩色柔光（soft）标签会基于其半透明填充叠加在主题 paper 表面后的合成颜色来计算对比度，而非仅依赖 paper 颜色本身。它们会选择对比度至少达到 4.5:1 的小号文本色调，并在需要时使用 Prism 的扩展色调阶梯。这同样适用于具有反转暗色模式色调角色的预设。反转（inverted）标签则使用其白色表面进行比较。

颜色仍然绑定到主题的 CSS 变量和自定义前缀。没有合适色调的普通 MUI 调色板，或者只能由浏览器解析的品牌颜色，会回退为语义化文本颜色。`sx` 可以覆盖外观表现；当更改表面颜色或文本颜色时，请检查最终的对比度。除颜色外请同时保留文字状态说明，并在缩放的可视化内容中使用清晰易读的字号。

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

当 `debounce > 0` 时，`onChange` 会在用户停止输入指定毫秒数后触发（接收原始字符串）——省去了在每个调用点手动接入 `useDebounce` 的麻烦。内置清除按钮。`aria-label` 用于独立于占位符命名该输入框；`clearTooltip` 用于命名清除按钮。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh" />

`<DateRangePicker>` 是一个由 `useDateRangePicker` Hook 驱动的对话框——只需将该 Hook 的返回值展开传入即可（日期为 Day.js 值）：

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

`variant` 为 `'input'`（默认）或 `'calendar'`；传入 `translations` 可本地化该对话框（包括 `loading`、`loadError` 和 `retry`，用于对话框首次打开时按需加载的 `@mui/x-date-pickers` bundle——加载期间 Escape 键和取消按钮保持可用，“应用”按钮会等待字段加载并校验完成，加载失败时则会显示带有重试控件的 `role="alert"` 横幅）。此外还导出了 `<DateRangeInput>`（双字段内联表单，按 Enter 或 Space 键可打开对话框，且即使在加载期间也会同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh" />

用于“时长”类输入（TTL、超时时间）。其值为**以秒为单位**的时长（`null` = 永久/无限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` 接收 `number | null`（秒）。自定义数值要求为 `1..9999` 范围内的整数（`/^\d+$/`）；空值、零、负数、小数、科学计数法或超出范围的草稿输入会保持无效状态，且不会触发 `onChange`——无论是失焦还是切换时间单位，都不会重新激活旧的有效值。无效草稿会渲染一个通过 `aria-describedby` 关联的可见 `role="alert"` 消息，通过 `setCustomValidity` 设置原生约束有效性（阻止按 `Enter` 提交表单），并同步通知 `onValidityChange?: (valid: boolean) => void`，以便父表单和对话框在返回 `false` 时禁用确认按钮。即使秒数恰好匹配某个预设，父组件回传的更新仍会保持自定义模式可编辑；而外部 `value` 变更则会直接替换草稿内容，不会对无法精确表示的值进行四舍五入（例如，`1.5` 小时仍会显示为 `1.5`，并报告 `onValidityChange(false)`，直到被修正或被预设值替换）。

单位选择器使用 Prism 带有焦点重置功能的 `Select`（因此按 `Escape` 取消并重新打开时，会将游标焦点重置回当前激活选项）；预设组带有 `aria-label={labels?.title ?? 'Duration'}`，而基于 `rem` 的弹性换行布局可确保控件在 `320px` 宽度和 200% 文本缩放下不被裁剪。传入 `labels`（`DurationPickerLabels`）可本地化预设说明（`presets`）、自定义单位文本（`hours`、`days`、`weeks`、`months`）、字段无障碍名称（`amount`、`unit`）以及校验消息（`invalidAmount`，默认为 `'Enter a whole number from 1 to 9999.'`）。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh" />

带国旗和搜索功能的 ISO 3166 国家/地区下拉选择器。它是**无静态资源的**——由使用方提供 `options` 列表（并可选提供 `getFlagSrc` 解析器）；Prism 本身不打包任何国家/地区数据：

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

基于 TipTap 的富文本编辑器与只读渲染器。`toolbar` 属性接收一个**预设值**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或显式的 `{ items: [...] }` 配置——而不是裸数组：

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

变更会在编辑器事务触发时同步传递；昂贵的持久化或预览防抖应当放在宿主中处理，而不是放在权威草稿状态上。禁用的工具栏项会直接将 `disabled` 透传给 `ButtonBase`，从而在 Tab 导航中跳过不可用命令且无法被激活；`useToolbarState` 会独立评估 `canUndo` 和 `canRedo`，因此撤销栈为空时绝不会禁用重做。

如果路由不需要语法高亮或编辑功能，可使用更小的 bundle：

- 从 `@omnitron-dev/prism/components/editor/plain` 导入 `Editor`，可获得相同的工具栏预设以及纯文本可编辑代码块（保留代码块语言属性），而无需打包 lowlight 语法高亮器或语言选择器。
- 从 `@omnitron-dev/prism/components/tiptap-renderer` 导入 `TipTapRenderer` 和 `registerTipTapNode`，用于只读展示而无需引入编辑器依赖。

存储格式为 TipTap 的 JSON 文档——在编辑与查看之间可移植、可用于全文检索索引，并且比原始 HTML 更安全。（渲染器导出名称为 `TipTapRenderer`——注意大写的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh" />

使用专用入口点来展示已保存的 TipTap 文档、Markdown 或 HTML。如果内容包含高亮代码块，请在应用入口处导入一次样式表。该渲染器会根据接收到的内容自动选择格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

属性包括：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（传入路由感知的 `Link` 可使内部链接保持客户端跳转）。

若要在不包含语法高亮语法库的情况下渲染 Markdown 和经过净化的 HTML，请从 `@omnitron-dev/prism/components/markdown-view` 导入 `MarkdownView`（附带 `MarkdownProps`）——它会依次执行 `rehypeRaw` → `rehypeSanitize` → 自定义 `rehypePlugins`，支持 `embeddedMedia="text"` 和可选的 `math`（按需懒加载 KaTeX 以及 `@omnitron-dev/prism/components/research/styles.css`，以支持 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 和围栏式 `math`/`latex`/`tex` 代码块，同时保护诸如 `\$5` 的货币金额，并在剪贴板复制时复制纯净的 TeX），同时省略了 `rehype-highlight`（`content-renderer` 中的 `Markdown` 对 `MarkdownView` 进行了封装以增加语法高亮，并共享相同的 `math` 属性）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh" />

`Cmd+K` 风格的命令面板。它通过 `triggerKey`（默认为 `'k'` + 平台 Meta 键）自行管理打开状态——只需传入 `actions` 即可：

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

每个 action 的结构为 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支持按标题 + 关键词模糊匹配；方向键 + Enter 确认；Esc 关闭。传入 `open` / `onOpenChange` 即可使用受控模式。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh" />

管理后台表格上方的筛选工具栏——支持 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 筛选类型。状态采用集中式管理：声明 `filters`（`FilterConfig[]`），维护单个 `values` 对象，并通过单一的 `onChange` 更新：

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

每个筛选项的结构为 `{ key, type, label, options?, … }`。该模块还导出了用于管理表格界面的 `AdminDataTable`、`StatusChip` 和 `AmountCell`（或者分别从 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 单独导入 `AdminDataTable`，以及从 `@omnitron-dev/prism/components/admin-filters/status-chip` 单独导入 `StatusChip`，从而避免将完整的筛选工具栏和图标 barrel 引入某个路由 chunk）。在 `AdminDataTable` 上传入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可本地化行选择复选框和选中状态播报。（不存在 `<AdminFilters>` 导出，也不内置“保存为视图”功能。）控件会在可用宽度内自动换行。`search` 筛选项会扩展以利用剩余空间；选择器和范围控件会在溢出前收缩。每个工具栏请仅使用一个防抖搜索字段——待处理的防抖编辑会绑定到其 `searchKey`，因此切换搜索字段、接收外部 `values` 更新或调用重置都会立即取消过期的待处理编辑；回显的提交会保留更新的按键输入；触发更新时会合并最新的非搜索筛选值，且不会因无关筛选器的重新渲染而重启防抖计时器。

日期范围会存储为 `<key>From` 和 `<key>To`；数值范围会存储为 `<key>Min` 和 `<key>Max`。更新日期范围会在单次 `onChange` 中同时发出两端值，并保留其他筛选值。在 `<FilterToolbar>` 上传入 `dateRangeTranslations` 和 `dateRangePickerTranslations` 可本地化 `date-range` 输入框和日历弹出框；`date-range` 条目上的单筛选器 `placeholder` 会覆盖共享的日期范围占位符。`boolean` 切换胶囊暴露 `aria-pressed` 并通过 `multilineChipSx`（`minHeight: '2rem'`）清晰换行；而 `number-range` 筛选器会渲染语义化的 `<fieldset>`/`<legend>`，内含自适应网格布局的 `min`/`max` 字段（`aria-label="<label> min"` / `"<label> max"`），在 `320px` 宽度和 200% 文本缩放下仍清晰可读。部分范围（包括数值零）均视为激活状态且可被重置。`onReset` 允许宿主恢复其自身的默认值。

## 布局与工具 {#layout--utility}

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

左/右停靠时使用 `width`，上/下停靠时使用 `height`（没有预设的 `size` prop）。通过 `variant` prop 指定变体：
- `temporary`（默认）——浮层覆盖，点击遮罩关闭
- `persistent`——推动内容区
- `permanent`——始终可见

临时抽屉会自动将 `aria-labelledby` 绑定到可见的 `title` 标题，除非你额外提供了 `PaperProps['aria-label']` 或 `PaperProps['aria-labelledby']`。传入 `closeLabel`（默认为 `'Close drawer'`）可对 `44×44` 头部关闭按钮进行本地化；当启用 `prefers-reduced-motion: reduce` 时，系统会自动应用 `transitionDuration={0}`。传入 `returnFocusRef` 和 `fallbackFocusRef`（可以是单个 ref，也可以是类似 `[viewportRef, searchRef]` 的有序 ref 数组），即可将关闭时的焦点恢复委托给 `useOverlayFocusReturn`，后者会先对照 `visualViewport`、裁剪滚动祖先容器和重叠兄弟元素检查可见性，再选择第一个可见目标。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh" />

垂直堆叠的内容包装器（提供一致的区块 `gap`，支持可选的 `fill`）。它**不会**渲染标题或面包屑头部——请在上方自行组合 `<Breadcrumbs>` + 标题，或使用布局组件。面包屑请使用上文介绍的独立 `<Breadcrumbs>` 组件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh" />

使用 `DocSidebar` 展示页面列表，使用 `DocSectionNav` 展示当前页面内的标题导航。为每个页面分配稳定的 ID 和 `href`，以便能在新标签页中打开；并将当前页面 ID 作为 `activeId` 传入。对于仅用于分组主题的章节，请提供其 `children` 并省略 `href`。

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

在静态 Lumen 布局下，`DocSidebar` 会自动为当前页面注册初始化器。自定义索引也可以使用相同的行为：请将其根节点放在可滚动的 `nav` 或 `aside` **内部**，并在服务端与客户端保持稳定的标题及首个条目 ID。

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

Lumen 会为每个文档收集一个初始化器。它会尊重键盘焦点、侧边栏内的片段目标（fragment target）以及读者的手动滚动位置。当不存在收集渲染器或被禁用时，服务端 hook 会返回一个空对象。即使禁用了脚本，当前链接仍会保持标记并可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh" />

`<Accordion>` 采用配置驱动——传入一个 `items` 数组（不存在 `<Accordion.Item>` 子组件）。默认仅允许单个面板展开；传入 `multiple` 可允许同时展开多个面板：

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

条目结构：`{ id, title, subtitle?, content, icon?, disabled? }`。同时还导出了一个便捷包装器 `<SimpleAccordion>`；它会在 `AccordionSummary` 上分配基于 `useId()` 的确定性 `id` 和 `aria-controls`，同时在 SSR 和水合（hydration）过程中保持外层深链 `id` 完整不变。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh" />

`animate` 模块导出了 `AnimateBorder`（一个带有动画渐变边框的 `Box`）以及 `MotionLazy`（用于懒加载 framer-motion 特性的 Provider；这里并没有通用的 `<Animate type="fade-up">` 入场包装器）：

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

让你无需为每种颜色单独导出图标副本即可为图标着色。

### 设置抽屉 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh" />

应用内设置抽屉（包含主题模式、布局与色彩预设）。使用 `<SettingsProvider>` 包裹应用，挂载一次 `<SettingsDrawer>`，并通过 `useSettingsDrawer` hook 打开它——不存在带 `open`/`onClose` props 的单一 `<Settings>` 组件：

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

状态由 Prism 设置存储（来自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支持，并持久化到 localStorage。在 `<SettingsDrawer>` 上传入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）即可本地化抽屉标题（绑定到 paper 的 `aria-labelledby`）、面板控件以及主题模式名称。

### 更新日志 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh" />

渲染变更动态流（不存在单一的 `<Changelog>` 组件——请使用 `<ChangelogTimeline>` 组合 `<ChangelogEntry>` 子组件）：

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

## 无障碍支持——贯穿整个组件目录 {#accessibility--across-the-catalog}

每个交互式组件均具备：

- **焦点管理**——模态框/抽屉中使用 `useFocusTrap`，关闭时使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **键盘导航**——菜单、选项卡、步骤条、命令面板、灯箱均提供完整支持。
- **ARIA 角色**——正确的 `role` / `aria-*` 属性。
- **屏幕阅读器文本**——为纯图标按钮和状态指示器提供 `srOnly` 样式辅助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **减弱动态效果**——动画遵循 `prefers-reduced-motion` 设置。

按钮 / 输入框 / 选择器继承了 MUI v9 的无障碍基础架构，开箱即符合 WCAG 2.1 AA 标准。

## Refs（React 19） {#refs-react-19}

每个 Prism 组件都通过标准的 `ref` prop 暴露其底层 DOM 元素。React 19 会直接通过 props 传递 `ref`——**没有需要穿透的 `forwardRef` 包装层**，调用方也无需使用 `React.forwardRef`。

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

暴露命令式句柄（imperative handle）的组件会在其 props 接口上通过 `ref?: Ref<HandleType>` 字段附加句柄类型——调用端用法完全一致，无需在消费侧使用 `useImperativeHandle` 样板代码。

## MUI v9 插槽 props {#mui-v9-slot-props}

对于支持插槽的组件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新导出了 MUI v9 的 `slotProps` API。旧式的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 写法为了向后兼容仍然可用，但在 MUI v9 开发模式下会发出弃用警告——建议在修改各调用方时逐步迁移到 `slotProps={{ input: { … } }}` 等形式。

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

下方控件请通过组件聚合入口导入。[包索引](../../reference/api-index.mdx)中列出了地图和研究编辑器等大型功能的专用入口点。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他导出 {#also-exported}

以下内容同样从 `@omnitron-dev/prism/components` 导出，但此前没有独立条目。这里列出它们的真实签名而非虚构示例——此前遗漏的正是它们的存在本身。

### 列表与布局 {#lists-and-layout}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基于 `@tanstack/react-virtual` 的窗口化虚拟列表。在行挂载时动态测量尺寸，因此**支持可变高度**，单行展开也不会破坏滚动位置。请保持 `getKey` 稳定，并在重排时传入新的 `items` 数组，以便缓存的行测量结果在滚动和无关父组件重渲染期间得以保留。当父容器未限制高度时（例如在 Dialog 中），请设置 `maxHeight`（应用 `contain: 'content'` 而非 `'strict'`，使自动高度视口保持可见）。`onEndReached` 会依据 `loadMoreThreshold` 测量真实滚动距离，每次进入阈值范围触发一次（当追加的新尾部仍在范围内时会再次触发） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 将每个直接子元素包裹在网格单元格中 |
| `ContentRoot` | 样式化 `div` | 内容渲染器绘制目标所用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 带可选紧凑侧栏模式的[文档导航](#doclayout) |

### 内容 {#content}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位于 `@omnitron-dev/prism/components` 与 `content-renderer` 中）支持语法高亮；`MarkdownView` **仅**从 `@omnitron-dev/prism/components/markdown-view` 导出（不在 `@omnitron-dev/prism/components` 中），用于渲染经过净化的 Markdown + HTML，不包含高亮语法规则；两者均接受 `math` 以实现 KaTeX 懒加载 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 无需加载整个选择器数据集即可渲染单个表情符号（独立子路径 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 加载失败状态按每个 `native` 字形独立隔离） |
| `FlagIcon` | `{ code, … }` | 国家/地区旗帜图标，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 图像源加载失败时回退到图标的 `<Image>` |

### 反馈与浮层 {#feedback-and-overlays}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 位于内容流内部而非页面边缘的提示框。表单错误策略请参见[表单](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依赖 Provider 的 Snackbar——适用于上层没有 `<PrismProvider>` 的界面 |
| `CustomPopover` | `{ … }` | 专为 `usePopover()` 构建的弹出框组件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 带溢出计数显示的重叠头像组 |

### 图表 {#charts}

| 组件 | 签名 | 说明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 图例行组件，可脱离图表独立使用 |
| `ChartLoading` | `{ sx, className, type }` | 图表形态的骨架屏 |

### 导航内部组件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 和 `NavSectionMini` 是导航 API，前文已作说明。用于组装它们的底层组件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一并导出，以便项目在四种预设无法覆盖时构建自定义导航形态。仅在此类情况下才需要直接使用它们；各预设已内置完整的无障碍行为。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 和 `MapCoverageLayer` 拥有独立页面：[地图](./maps.md)。`Field.*` 表单输入组件位于[表单](./forms.md)。

## 研究文档 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh" />

`@omnitron-dev/prism/components/research` 提供了一条保留源码的 Markdown → 类型化文档 → React 渲染路径（并导出了独立的 `ResearchDiagram`，支持通过 `embeddedMedia?: 'inline' | 'text'` 在加载 Mermaid 之前仅允许严格的纯文本流程图，同时将非 Mermaid 引擎保留为源码块）。只需导入一次 `@omnitron-dev/prism/components/research/styles.css`。它支持 GFM、稳定的 Unicode 标题锚点、提示框、选项卡、KaTeX 以及严格的 Mermaid 图表。`parseResearchMarkdown(source, documentId)` 会返回文档树、标题大纲和诊断信息；节点属性会保留源码位置。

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

使用 `$...$` / `$$...$$` 表示数学公式，使用 `mermaid` 围栏代码块表示图表，使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 围栏代码块表示已注册的微件。`:::note`、`:::warning` 以及嵌套了 `:::tab{label="..."}` 的 `:::tabs` 使用指令语法。自定义微件是宿主应用拥有的普通 React 组件，带有显式的版本化 prop 校验。源码无法导入 JavaScript、注册组件或授予权限。注册表归属于每篇文档，而非进程级全局状态。`TipTapRenderer` 还公开了 `nodeRenderers` 和 `inheritRegisteredNodes`；默认情况下仍支持现有的全局注册，而 `ResearchDocument` 会禁用继承。

原始 HTML 和不受支持的语法结构会保持惰性状态并附带源码诊断信息。不受支持的图表引擎会保留其源码；Pintora 不会被当作 Mermaid 解析。TeX 在禁用信任模式并限制宏展开与体积的情况下运行。Mermaid 源码无法更改渲染器配置；渲染出的 SVG 会经过净化并作为隔离的 SVG 图像显示，在保留布局样式的同时不会将文档控制的 CSS 插入页面。交互元素和链接会被移除；浏览器图像边界会禁用脚本和外部资源。主题切换会串行化执行。图表会在不超过其固有宽度的前提下居中显示，在窄屏幕上先缩小至 75%，超出后再水平滚动；自定义渲染器可以复用来自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 和 `useDiagramFontRevision(fontFamily)`。当渲染使用显式 `{#id}` 标题锚点、带命名空间的片段链接以及 Docusaurus 风格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、带额外冒号的嵌套提示框、字面量未闭合起始标记、位于代码/数学公式/原始 HTML 内部的完整围栏，以及紧跟在完整 HTML 注释或简单成对 `<div>` 之后的提示框）的内容时，请传入 `sourceProfile="docusaurus"`。对于不可信或私密消息的渲染，来自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 和来自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支持 `embeddedMedia="text"`，用于显示图像描述的同时保持普通链接可点击。源码/AST/块/边数量限制约束的是可接受的输入规模，**而非执行时间**：Mermaid 运行在浏览器主线程上。宿主应用拥有的微件必须独立遵守宿主的可访问性、资源、网络和权限策略。该渲染器仅负责展示，不提供证明检查或特定领域的证明语义。宿主应用负责不可变修订标识、摘要校验、授权与发布。未知或失败的块会保留源码，而不会伪装成已通过校验。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh" />

一个面向块的科学文档编辑器，基于 Tiptap/ProseMirror 构建，并与 `ResearchDocument` 遵循相同的 Markdown、数学公式、图表和微件契约。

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

`initialSource` 故意设计为初始值，而不是随每次按键更新的受控字符串。在加载其他版本或显式解决冲突时，请更换 React 的 `key`。`onChange` 会接收一个同步的不可变 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；保存操作无需等待防抖更新。请持久化返回的 Markdown，而不是内部的 ProseMirror JSON。宿主应用负责修订版本、授权、保存请求、冲突处理与协作。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未修改的块会保留原始源码。 |
| `onChange` | 事务快照；请将最新快照保存在 ref 中，以避免整个应用重新渲染。 |
| `ref` | `getSnapshot()`、`focus()` 和 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同时锁定控件和可编辑区域。 |
| `maxSourceLength` | 源码长度上限（以 UTF-16 代码单元计），受研究解析器全局上限约束。 |
| `labels`, `previewLabels` | 编辑器控件以及共享的科学内容预览标签。 |
| `widgets` | 显式、限定作用域的 `ResearchWidgets` 注册表。 |
| `insertions` | 由宿主应用提供的额外 `{ id, label, source, keywords? }` 块模板。 |
| `blockControls` | 显示单个上下文块侧边操作栏（默认为 `true`）。隐藏时键盘命令仍然可用。 |
| `className`, `sx` | 兼容主题的展示样式自定义。 |

在空段落中输入 `/` 即可打开插入面板。标题、列表、任务列表、代码块、行内公式和普通 GFM 表格具有可编辑结构。块级公式、图表、已注册微件以及不受支持的语法会作为原子块保留源码，并提供科学内容预览和源码编辑对话框。上下文侧边操作栏会在悬停或选中的块旁提供插入入口和块菜单。拖动拖拽手柄可重新排序；在触控设备上可使用块菜单。无需指针设备，使用 Ctrl/Command + Alt + Up/Down 即可移动当前块。这三种方式共用基于标识的 ProseMirror 事务，会拒绝过期的标识，并将光标保留在移动后的段落内。每次离散的块操作都是一个独立的撤销步骤，与相邻的键入操作相互分离。`blockMenu` 和 `dragBlock` 标签支持本地化。整篇文档只挂载一个侧边操作栏；科学内容不会被复制到第二个可编辑的 DOM 树中。整篇文档编辑和块源码编辑均为显式操作。切换到 `readOnly` 会关闭已打开的编辑对话框并锁定事务命令。不受支持的表格跨行/跨列合并以及超出预算的操作会被拒绝，而不会被静默展平或截断；如果 ProseMirror 过滤器拒绝了文档、块源码或链接编辑事务，编辑器会触发 `source_rejected` 并保持对话框打开，完整保留用户的输入。

未修改的块会保留原始换行符和语法。经过编辑的受支持块会使用 Markdown 转义进行序列化。这**并不**承诺每次编辑后都能实现逐字节完全保留：HTML 剪贴板传输可能会将普通 Markdown 规范化。公式原子节点、不透明的科学源码以及受支持的格式都会保留。引用式链接、对齐表格和未知结构会保留为源码块，而不会进行破坏性的近似转换。会话块 ID 不是稳定的发布或引用 ID；请在应用的模型中保存不可变的版本标识和源码定位器。

科学内容预览会在接近视口时激活。React 不会针对每次事务重新渲染父文档；未更改的块序列化结果会按不可变的 ProseMirror 节点进行缓存。序列化和结构校验的开销仍与文档大小成正比，React 节点视图也会产生相应开销。请将浏览器输入延迟与解析或序列化开销分开测量；组件不提供常数时间编辑或任意文档大小的保证。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh" />

一个用于展示类型化知识关系的可配置 React Flow 画布。其数据模型独立于 React Flow 的节点坐标。关系是一等节点，包含有序且具名的输入和输出出现位置，而不会被展平为互不关联的成对边。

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

该组件不对关系进行认证。宿主应用决定它表示引用、假设、推导还是其他关系。不同角色中的重复参与者会被保留，且允许存在环。输入校验会拒绝重复标识和悬空引用。实体 ID 和关系 ID 拥有独立的命名空间。

| Prop | 用途 |
| ---- | ------- |
| `data` | 包含实体和关系的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最大可见实体节点 + 关系节点数量；默认为 300。 |
| `labels` | 本地化的控件、说明与诊断文本。 |
| `onSelect` | 实体或关系选择事件（包括取消选择）。 |
| `layout` | 宿主应用为 `KnowledgeProjection` 提供的坐标。 |
| `onLayoutChange` | 拖动后的可视化坐标；不属于语义图变更。 |
| `renderDetails` | 宿主应用用于展示所选对象的检查器渲染函数。 |
| `height` | 图谱高度，默认为 560px。 |
| `edgeLabelGap` | 测量后的角色标签与节点之间的最小画布空间间距；默认为 8。 |
| `edgeLabelMaxWidth` | 标签换行前的最大宽度（以画布单位计）；默认为 240。 |
| `className`, `sx` | 样式与主题集成。 |

可搜索索引与图谱共享选中状态。展开控件会打开一个无障碍全屏工作区，其对话框通过可见图谱标题获取无障碍名称（`aria-labelledby`），同时保留选中状态和布局；按 Escape 或点击“收起”会关闭对话框并将键盘焦点恢复到展开按钮（`labels.title`、`labels.expand` 和 `labels.collapse` 用于本地化这些控件）。支持键盘访问的索引控件和列表视图为空间导航提供了替代方案。受限邻域仅在包含某条关系的所有端点时才会将其纳入。UI 会显式报告被省略的关系。大型图谱会从一个索引视图启动，用户可从中选择邻域；该视图中缺失某条边并不代表不存在该关系。请仅传入已授权的数据：此展示预算并非访问控制、存储限制或服务端分页的替代品。默认网格是确定性的初始布局，而非因果排序。提供坐标时请使用 `entityNodeId` 和 `relationNodeId`。

角色标签共享同一个经过测量的放置层。每个有序出现位置都会保留其完整文本和标识，包括重复的参与者。Prism 会测量渲染后的标签框，对过长的角色名称进行换行，并将标签框放置在避开其他标签和节点的位置。发生偏移的标签会带有一条指向其所属路径中点的虚线引导线。对于给定的测量几何结构，该放置结果是确定性的；它不保证全局最小布局，也不会通过位置编码语义优先级。

当路径、文本、字体或节点尺寸发生变化时，组件会重新计算放置位置。平移和缩放会对同一世界几何结构进行变换。适配画布控件会将节点边界之外的标签也纳入范围；后续编辑会保留用户当前的视口。所有已纳入的边都会保持挂载状态，从而避免视口裁剪静默丢弃角色或改变其放置位置。`visibleBudget` 仍然会限制纳入的关联投影规模。选中一条连线即可查看其关系以及完整的有序端口列表；可搜索索引仍作为键盘替代方案提供。请使用来自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 来管理嵌套邻域导航（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同时保留焦点。

### 引擎选择与适用范围 {#engine-choices-and-scope}

科学编辑器扩展了现有的 Tiptap/ProseMirror 技术栈，避免引入第二套互不兼容的文档模型。BlockNote 在 ProseMirror 之上提供了开箱即用的块级体验；Lexical 提供了另一套编辑器状态与插件体系；Slate/Plate、Milkdown、Editor.js 和 Quill 则各自提供不同的集成契约。对于此类工作负载，没有哪一个方案能天然更快。所选方案将 Prism 由宿主控制的 MUI 设计、Markdown 保留与科学渲染统一在同一契约之下。Tiptap 的[性能指南](https://tiptap.dev/docs/guides/performance)为事务订阅和隔离的 React 渲染提供了设计依据。

可检视的交互式关系图采用 React Flow 实现。其[性能指南](https://reactflow.dev/learn/advanced-use/performance)为稳定的节点组件、记忆化投影和有界视图提供了设计参考。在测量实际规模之后，诸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器依然可作为聚合概览的宿主级选型。当前组件并非无限制的百万节点画布，也不是语义推理引擎。这两个组件均支持由应用自行管理标签、数据、策略与扩展注册表；两者均不依赖特定的领域后端。

Prism 研究编辑器是基于开源 Tiptap/ProseMirror 核心独立实现的界面，不包含付费的 Tiptap Notion 模板。块级交互风格并非存储格式或证明模型。实时协作、持久块标识、离线草稿、领域特定语义命令和证明检查均需要显式的宿主协议，块级控件本身并不隐含这些能力。浏览器验收测试套件覆盖了实际拖拽、键盘移动、窄屏深色布局、无障碍访问以及精确的序列化源码快照。另有一组包含 2000 个块的输入样本用于记录 beforeinput 到动画帧的耗时；这些属于本地诊断测量结果，并非线上实测 INP，也不代表“最快编辑器”的声明。

### 其他导出组件 {#additional-exported-components}

| 组件 / 辅助函数 | 入口点 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜索的表情选择器（约 80 kB gz 数据集；通过其子路径导入以将其限定在路由作用域内） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 单个表情符号字形渲染器，不包含选择器搜索目录 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 经过安全净化的 Markdown + HTML 渲染器，不包含语法高亮词法（支持 `math` 以按需懒加载 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定宽高比图像及无障碍头像/横幅操作按钮（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 独立的文件上传表单字段，不包含日期/时间选择器或编辑器打包产物 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 适用于 `<Dialog scroll="paper">` 在 `sm` 断点以下的可复用移动端底部抽屉样式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 可选的标签（Chip）样式辅助函数，用于在保持图标/删除控件不被压缩的同时为无空格长标签自动换行 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 独立的 Mermaid 图表块，支持 `embeddedMedia="text"` 文本流程图白名单 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 围绕 MapLibre 控件按优先级排序的非重叠地图标注布局 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 只读的结构化 TipTap 展示组件，无编辑器依赖 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具有可区分 SVG 形状的无障碍共享量程数值对比表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 支持焦点保持的无障碍不透明游标分页栏（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 与服务端无关的精确十进制与代币数量格式化辅助函数（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不依赖 React 或 MUI 的服务端无关更新监视器工厂函数 |
| `<Rail>` | `@omnitron-dev/prism/components` | 基于 CSS 滚动吸附的水平条目轨道，支持响应式 `itemWidth` 和悬停感知滚动箭头 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 本地化感知的倒计时状态标签，状态按 `later` → `soon` → `urgent` → `overdue` 过渡并附带 `<time>` 提示框 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可折叠的 `tile`/`banner`/`compact` 推广位插槽，具备保持布局稳定的加载状态 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手风琴状态辅助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式错误边界触发器及堆栈帧解析辅助函数 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 剧透折叠插件及 HTML↔Markdown 转换辅助函数 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可定制的 TipTap 工具栏原语与扩展 |

## 按需导入组件 {#opt-in-component-imports}

Console 通过专用的包入口点导入其组件。在已发布的构建产物中，每个入口都同时包含 JavaScript 代码和类型声明，因此应用无需加载地图或富文本编辑器即可使用导航、反馈和数据表格组件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下组件组均可独立导入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（以及针对 `content-renderer`、`knowledge-graph`、`map`、`research` 和 `research-editor` 的专用 `*/styles.css` 样式表子路径）。

使用 `@omnitron-dev/prism/core`（对于不使用 `stylis-plugin-rtl` 的固定从左到右（LTR）应用，可使用 `@omnitron-dev/prism/core/ltr`）引入 `PrismProvider` 及其核心 Hook；使用 `@omnitron-dev/prism/ui` 引入轻量级 MUI v9 原语和 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 进行布局组合；使用 `@omnitron-dev/prism/state` 引入状态存储；使用 `@omnitron-dev/prism/netron` 引入 RPC 和认证守卫；在需要避免客户端 UI 依赖时，可使用与服务端无关的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根聚合导出（barrel）仍然保持兼容，但按需导入能让使用方更精细地控制其依赖图。

## 另请参阅 {#see-also}

- [区块](./blocks.md) — 基于组件构建的整页组合模块
- [布局](./layouts.md) — 外壳布局组件
- [表单](./forms.md) — `<Field>` 与基于 Schema 驱动的表单
- [Hooks 目录](./hooks-catalog.md) — 全部 55 个 React Hook
- [主题](./theme.md) — 配色、排版与深色模式
