---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的個別元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code** 以檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可正常瀏覽。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料記錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面配置 | [版面配置公用程式](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

如需完整的畫面區段，請參閱[區塊](./blocks.md)。
整合元件之前，請先查看[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例一開始處於有效狀態。選取 **Show validation error** 以檢視
`FormAlert`；此訊息僅屬於本範例。

<PrismExample example="alert" hydrate="visible" locale="zh-tw" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與顏色 |
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 算繪關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （推導而得） | 自訂覆寫（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是用於**行內（inline）**表單錯誤的標準元件——toast 與 snackbar
則保留給暫時性的背景事件使用。其預設為 `severity="error"`；請透過
**children** 傳入訊息（沒有 `error` 屬性）。可搭配
`react-hook-form` 使用：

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

當新的建置版本（build）發佈時，保持編輯器處於掛載狀態。為每個應用程式建立一個監視器，
並將其通知算繪在路由器（router）之上。讀取器（reader）由您的應用程式負責提供。
在此範例中，伺服器會在 `/build.json` 發佈 `{ "version": "…" }`，而 HTML 則包含相符的 `<meta name="build">` 標籤。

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

上述讀取器僅比較建置 ID。針對維護作業，請使用受信任的狀態端點，明確授權或結束暫停（hold）。
在啟用阻斷式回應之前，請先決定各個狀態的顯示方式。

| 快照狀態 | 使用者看到的畫面 | 狀態變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的初始伺服器快照狀態。 |
| `scheduled` | 非阻斷式公告 | 選填的 `checkAt`（Epoch 毫秒）會要求再次讀取。到達該時間點並不會啟動暫停。 |
| `holding` | 帶有必填 `title` 的互動視窗（modal） | 已驗證的狀態，或在經過驗證的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知保持開啟 | 處於暫停狀態時讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供動作的非阻斷式通知 | 偵測到不同的建置版本，或發生 Vite 預載入錯誤。單憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨其所屬元件一併啟動與釋放觀察器（observer）。
預設輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時為 5 秒。
讀取逾時時間為 5 秒。隱藏或離線的分頁會停止輪詢，並在恢復時再次檢查。
單憑讀取失敗無法解除暫停狀態。請讓表單維持掛載於互動視窗後方。
按下 Escape 鍵或點擊背景遮罩均無法關閉該互動視窗。監視器絕不會重新載入分頁或重試使用者操作。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，這是
Console 與協作研究工作區所使用的鍵盤無障礙通知對話方塊。開啟對話方塊絕不會自動將項目標記為已讀；
主機端需提供已授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、
`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead` 以及選填的 `onMarkAllRead` 回呼函式。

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

<PrismExample example="snackbar" hydrate="visible" locale="zh-tw" />

暫時性的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 主機——在呼叫 `useSnackbar()`
之前，請先使用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar`
或 `@omnitron-dev/prism`）包覆您的應用程式：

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

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（ms） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` /
`info` / `close` 捷徑方法。可在 `<SnackbarProvider>` 上設定
`defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 為受控元件——請傳遞 `open` /
`onClose` / `onConfirm`（沒有 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 以在等待解析期間顯示旋轉載入圖示。
套件亦匯出 `<DeleteDialog>` 預設元件。

對於在捲動檢視佐證資料時仍須保持標題與決策按鈕可見的長篇營運審查，
`@omnitron-dev/prism/components/confirm-dialog` 亦匯出 `<ReviewDialog>`：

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

當審查無法安全關閉時，請省略 `onClose`；對話方塊關閉後，焦點會透過
`useOverlayFocusReturn` 返回觸發元素。

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="zh-tw" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

整合 Prism 主題的標準 MUI 工具提示元件。請包覆單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠（full-viewport）載入列——常見用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 算繪，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。另外亦匯出 `SplashScreen`（品牌全螢幕）與 `Spinner`（行內）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態佔位符（placeholder）。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。如需複合式佔位符，請使用專用的
`<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。建議用於每個可能為空的清單。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（無內建的具名插圖）。
`icon` 會算繪於圓形彩色容器內；`illustration` 則依原樣算繪。
`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh-tw" />

`fallback` 會接收單一 `FallbackProps` 物件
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

捕捉同步算繪錯誤。不會捕捉非同步或事件處理常式中的錯誤——這些錯誤會交由全域
window 錯誤處理常式處理。省略 `fallback` 即可使用內建的錯誤畫面
（開發模式下會顯示堆疊追蹤詳細資訊）。

請在 outlet 周圍放置路由邊界，並將持久性編輯器保留於其外部。若新的 `resetKeys`
值導致失敗，邊界只會顯示一次 fallback。之後該鍵值的變更會重設已顯示的
fallback。這可防止在同一次更新期間重試失敗的路由。

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="zh-tw" />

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

提供線性與圓形變體，以及確定（determinate）與不確定（indeterminate）模式。
（沒有單一的 `<Progress>` 匯出元件——請選用具體的元件。）

`CountdownRing` 會倒數至一個**截止時間點**（`Date` 或 ISO 字串），而非持續時間：
即使元件重新掛載或分頁切至背景執行，它仍能維持準確，這兩者都是持續時間計時器容易出錯的情境。
`totalMs` 僅作為填充比例的分母——若省略則圓環一開始會呈現填滿狀態。當低於
`warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

## 資料顯示 {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="zh-tw" />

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

`StatCard` 接收 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會隨方向渲染）、`icon`、`color`、`subtitle` 和 `loading`。它擴充自 `Omit<CardProps, 'children'>`，因此 `title` 是一個有效的 prop——繼承自 `Card`——但它是*卡片標頭*，而非統計數值。如果傳入 `title` 與 `total`，圖塊會渲染出一個標頭並在下方顯示空的統計區域，這就是為什麼這組錯誤的配對在乍看之下不會顯得壞掉。

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------ | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾動作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）都會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="zh-tw" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------ | ---- |
| `src` | `string` | — | 圖片 URL；若無則退回顯示姓名縮寫 |
| `name` | `string` | — | 用於姓名縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回機制是**具決定性的**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，使用者在視覺上依然可被辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若要顯示計數疊加層，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更符合人體工學；`<StatusDot>` 則會渲染獨立的狀態點：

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

`max` 會限制顯示數值的上限並加上 `+` 後綴（`99+`）；`variant="dot"` 則會顯示不帶數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（從 `components/admin-filters` 重新匯出），它們增加了篩選、排序、分頁與資料列操作功能。

`<Table>` 採用設定驅動——傳入 `columns` 與 `data`（它並非像 MUI 那樣由 `<TableRow>` / `<TableCell>` 組合而成）：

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

從 Prism 0.4.13 開始，可在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標頭，讓螢幕閱讀器在讀取其他欄位的量測數值時，能夠識別所屬的記錄。
該元件也支援 `selectable`、`sortable`、`paginated` 與 `loading` 屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界限制、可透過鍵盤聚焦的 `TableViewport`，並提供可本地化的 `scrollLabel`。分頁元件保留在捲動區域之外，並會自動適應容器寬度；`maxHeight` 用於限制顯示列數。固定標頭儲存格會使用不透明的主題表面色彩。當具有 `onRowClick` 的資料列本身取得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原本的行為。

使用 `TableColumn.minWidth` 或表格的 `sx` 來維持欄位的易讀性。`AdminDataTable` 支援為整個表格設定 `minWidth`，以及為個別欄位設定 `ColumnDef.minWidth`。若要自行組合 MUI 表格，可直接重複使用相同的檢視區元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁保持在 `TableViewport` 之外。它僅提供捲動區域，不負責列資料、排序或第二套分頁實作。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh-tw" />

具備主題感知預設值的 ApexCharts 封裝元件。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（顏色、格線、提示框、字型）。請務必透過它來設定，而非直接傳入原始的 ApexCharts 選項——這樣才能維持主題的一致性。

獨立的 `components/chart` 進入點能將圖表排除在應用程式的主元件匯出檔之外。繪圖函式庫會進行延遲載入。數值型高度會在載入期間為圖表預留空間；此封裝容器可在 flex/grid 工作區內縮放。提示框與圖例會繼承目前啟用的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會將其停用。

對於維運時間序列，請使用直線、明確的單位以及本地／UTC 時間標籤。使用 `{ x, y: null }` 表示遺漏的取樣點；請勿以零替代或將長段缺口直接連線。當精確數值相當重要時，請提供無障礙名稱（`role="img"`、`aria-label`）以及表格替代方案。選取控制項應為位於圖片外部、可透過鍵盤操作的一般按鈕。`ChartLegends` 會自動換行過長的標籤。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請改用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是作為 **children** 傳入（而非透過 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 型別 | 預設值 |
| ---- | ---- | ------ |
| `children` | `ReactNode`（投影片） | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 來驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（該元件接收 `slides` 陣列）。沒有 `controller` 屬性：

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

支援鍵盤導覽（方向鍵、Esc）、縮放控制項、縮圖、計數器，以及選用的下載／分享按鈕。

### 地圖選點器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本地 GeoJSON 圖層上選擇一個點、平移地圖或清除選取。此範例會使用隨附的地圖 worker 與其內建資料來執行。

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="zh-tw" />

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

新增功能：透過 `ratio` 提供長寬比容器（避免版面偏移）、錯誤時的備援機制（`fallbackSrc` URL 或 `fallback` ReactNode）、預設延遲載入（可用 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱為 `ratio`——而非 `aspectRatio`。）

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="zh-tw" />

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

每個標籤皆為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 的比例調整標籤大小。`variant="list"` 則改為渲染排序清單。`onTagClick` 會收到完整的標籤物件。

## 導覽 {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="zh-tw" />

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

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑項目 |
| `heading` | `string` | — | 顯示於麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 讓最後一個麵包屑項目保持可點擊 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以維持用戶端的麵包屑連結導覽。為上層項目提供實際的目的地，並讓目前頁面不設定 `href`。目前頁面會以 `aria-current="page"` 宣告。此網站包含 Prism 修正，確保在 hydration 之前兩個層級在目前使用的佈景主題中都保持清楚可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元素使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 驅動開啟與錨點狀態。沒有 `<MenuItem>` 或 `<MenuDivider>` 這類子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。
另外也匯出了用於右鍵選單的 `<ContextMenu>` 變體。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄式下拉選單。同樣採用設定驅動——傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動模式），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

<PrismExample example="nav-card" hydrate="visible" locale="zh-tw" />

適用於導覽中心的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定的 `columns` 欄數）：

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="zh-tw" />

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件，您也可以獨立使用：

由 `data` 屬性驅動——為區段組成的陣列，每個區段可包含選填的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定佈局的變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂部的載入進度條——在路由切換期間顯示。將來自路由器的目前 `pathname`（以及選填的 `search`）傳入其中，當這些值變更時便會完成進度：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動——傳入 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可切換為側邊垂直步驟指示器。`StepperActions` 搭配 `useStepper` 可處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或是組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立分頁列並渲染目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理啟用值狀態時，`useTabs` hook 可協助處理相關狀態。

非受控（uncontrolled）分頁會自動選取一個可用的項目。如果所有項目皆為停用狀態，則不會有啟用的面板。針對唯讀預覽或等待 hydration 的檢視，請透過受控的 `value` 與 `onChange` 狀態來保存選取項目。當 `disabled` 阻止輸入時，已選取的內容仍保持可讀；後續重新啟用分頁時也會保留該選取狀態。

若要設定可個別關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示是該分頁的一部分，當分頁取得焦點時按下 **Delete** 鍵也會請求關閉。點擊關閉並不會選取未啟用的分頁。`closeDisabled` 會在保留分頁可選取性的同時暫停關閉功能；`closeLabel` 則提供在地化的無障礙名稱。相同的選項也適用於 `TabPanel` 子元件。關閉動作屬於一種請求：呼叫端負責處理確認與移除邏輯，以及受控模式下的選取切換。移除後焦點會移至下一個可用的分頁；若關閉最後一個分頁，則移至前一個分頁。當所有分頁都被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的下一個操作。預設分頁仍為不可關閉。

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

<PrismExample example="scroll-spy" hydrate="visible" locale="zh-tw" />

將內容包裹在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤區域，並透過 `useScrollSpy()` hook 讀取可視區域內的區段（`activeId`），藉此驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於可視區域內的區段，廣泛用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂部——請傳入來自路由器的目前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（這會在導覽時重設捲動位置——它並非浮動的「回到頂部」按鈕。若需要浮動按鈕，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動列樣式設定。在精確指標（fine pointer）裝置上，捲軸滑塊在閒置時為透明，當游標懸停於容器上方或內部取得鍵盤焦點時才會顯示。顯示與否不會改變捲動視口（scrollport）的尺寸。觸控輸入與強制色彩（forced-colors）模式會保留原生控制項的可發現性。

`autoHide` 預設為 `true`；若要持續顯示滑塊，請設定 `autoHide={false}`。`hideScrollbar` 仍會在保留捲動功能的同時明確隱藏捲軸。共用的 CSS 基準樣式讓巢狀溢出區域也具備相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合了 react-hook-form 的輸入元件**命名空間**——你會使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位會依 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

可用的成員包含 `Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位都擴充了 MUI `TextField` 的屬性，外加以下項目：

| 屬性 | 型別 | 備註 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你將表單包裝在 [`<SchemaProvider>`](./forms.md) 中時，Zod 結構描述訊息會自動傳遞至各欄位（支援 i18n 多語系）；`rules` 則可針對個別欄位覆寫設定。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（並非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 呈現狀態膠囊；`StatusLabel` 與 `BooleanLabel` 為內建預設樣式：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。樣式變體包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤會以其半透明填滿疊加在佈景主題 paper 表面後的合成色彩來計算對比度，而非僅以 paper 背景色計算。系統會於必要時使用 Prism 的延伸色階，選取對小型文字至少具備 4.5:1 對比度的色調。這同樣適用於深色模式下反轉色調角色的預設樣式。`inverted` 標籤則會使用其白色表面作為比較基準。

色彩會持續綁定至佈景主題的 CSS 變數與自訂前綴。若純 MUI 調色盤缺少合適色調，或品牌色彩僅能由瀏覽器解析，系統會退回使用語意文字色彩。`sx` 可覆寫顯示樣式；變更表面或文字色彩時，請確認最終的對比度。請在色彩之外保留文字狀態標示，並在縮放的視覺化圖表中維持清晰可讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

附帶清除按鈕的防抖動（debounce）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入指定毫秒數後觸發（接收原始字串），省去在每個呼叫點自行串接 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則用於命名清除按鈕。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——只需將該 hook 的回傳值展開傳入即可（日期為 Day.js 值）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 即可進行對話框在地化。此外也匯出了 `<DateRangeInput>`（雙欄位的行內表單版本）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

適用於「持續時間」輸入（如 TTL、逾時設定）。數值為**以秒為單位**的期間（`null` 表示永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 即可在地化單位字串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

支援國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含靜態資源**——使用端需自行提供 `options` 清單（以及選用的 `getFlagSrc` 解析器）；Prism 不會內建任何國家／地區資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

數值與變更事件皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀轉譯器。`toolbar` 屬性接受**預設模式**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——不接受純陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；若需對昂貴的持久化儲存或預覽進行防抖動處理，請在主機端進行，而非處理權威草稿本身。

儲存格式為 TipTap 的 JSON 文件——可在編輯／檢視之間可攜共用、可建立全文檢索索引，且比原始 HTML 更安全。（轉譯器匯出名稱為 `TipTapRenderer`——請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯程式碼，請在應用程式進入點匯入一次樣式表。轉譯器會根據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

屬性包含：`content`、`compact`、`className`、`sx`、`markdownComponents`，以及 `routerLinkComponent`（傳入具備路由感知的 `Link` 以維持內部連結的用戶端導覽）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` + 平台 Meta 鍵）自行管理開啟狀態——只需傳入 `actions` 即可：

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

每個動作的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵與 Enter 操作，按 Esc 關閉。若需受控模式，請傳入 `open`／`onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 更新：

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

每個篩選器定義為 `{ key, type, label, options?, … }`。此模組同時也匯出用於管理表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`。（沒有 `<AdminFilters>` 匯出，也沒有內建的「另存為檢視」功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿剩餘空間；選擇與範圍控制項則會在溢位前縮小。每個工具列請只使用一個防抖動搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單一次 `onChange` 中同時發出起訖端點，並保留其他篩選值。部分範圍（包含數值 0）皆視為啟用中且可重設。`onReset` 可讓主機端還原其自訂的預設值。

## 版面配置與公用程式 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板——支援左、右、上、下四個方向：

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

左右停靠時請使用 `width`，上下停靠時請使用 `height`（沒有預設的 `size` 屬性）。可透過 `variant` 屬性設定變體：
- `temporary`（預設）——覆蓋於內容上方，點擊背景遮罩即關閉
- `persistent`——推擠頁面內容
- `permanent`——固定顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝容器（提供一致的區塊 `gap`，以及選用的 `fill`）。此元件**不會**轉譯標題／麵包屑標頭——請在其上方組合 `<Breadcrumbs>` + 標題，或使用版面配置元件。麵包屑導覽請使用獨立的 `<Breadcrumbs>` 元件（見上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面清單，並使用 `DocSectionNav` 呈現目前頁面內的標題導覽。請為每個頁面指定穩定的 ID 與 `href`，以便使用者能在新分頁中開啟。將目前頁面的 ID 傳入 `activeId`。若某個章節僅用於分組主題，請提供其 `children` 並省略 `href`。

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

#### 在啟用前還原目前頁面 {#sidebar-position}

在靜態 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可採用相同行為。請將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

每份文件 Lumen 僅會收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment targets）以及讀者的手動捲動位置。若無收集轉譯器或功能已停用，伺服器 hook 會回傳空物件。即使停用腳本，目前頁面的連結仍會保持標記並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採設定驅動——傳入 `items` 陣列即可（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 可允許同時展開多個面板：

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

項目結構：`{ id, title, subtitle?, content, icon?, disabled? }`。另外也匯出了便利包裝元件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出 `AnimateBorder`（具備動態漸層邊框的 `Box`）與 `MotionLazy`（延遲載入 framer-motion 功能的 Provider；沒有通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

<PrismExample example="svg" hydrate="visible" locale="zh-tw" />

內嵌 SVG 並透過 CSS mask 套用色彩（預設使用 `currentColor`——可傳入任何 CSS 色彩，例如透過 `sx` 傳入佈景主題 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓你能直接為圖示著色，無須為每種顏色匯出獨立檔案。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建的設定抽屜（包含佈景主題模式、版面配置、色彩預設組）。請以 `<SettingsProvider>` 包裝應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它——不存在具有 `open`／`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定儲存區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援——並持久化儲存於 localStorage。

### 變更日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

轉譯變更動態消息（沒有單一的 `<Changelog>` 元件——請以 `<ChangelogTimeline>` 組合多個 `<ChangelogEntry>` 子元件）：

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

## 無障礙設計 — 適用於所有元件 {#accessibility--across-the-catalog}

每個互動式元件皆具備以下特性：

- **焦點管理**——對話框／抽屜內建 `useFocusTrap`，關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽**——為選單、分頁、步驟導引、指令面板與燈箱提供完整的鍵盤支援。
- **ARIA 角色**——正確的 `role`／`aria-*` 屬性。
- **螢幕閱讀器文字**——提供 `srOnly` 樣式輔助函式、`SkipLink` 與 `announceToScreenReader`（`@omnitron-dev/prism/core`），適用於純圖示按鈕與狀態指示器。
- **動態減量**——動畫效果會尊重 `prefers-reduced-motion` 設定。

按鈕／輸入框／下拉選單皆繼承 MUI v9 的無障礙設計基礎，預設即符合 WCAG 2.1 AA 標準。

## Ref 參考（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準 `ref` 屬性公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref`——**不需要經過 `forwardRef` 包裝層**，使用端呼叫處也不需要 `React.forwardRef`。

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

會公開命令式操作介面（imperative handle）的元件，會在其屬性介面上透過 `ref?: Ref<HandleType>` 欄位附加 handle 型別——呼叫端享有完全一致的開發體驗，無須撰寫繁瑣的 `useImperativeHandle` 樣板程式碼。

## MUI v9 插槽屬性 {#mui-v9-slot-props}

對於支援插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告——在修改各個使用端時，請遷移至 `slotProps={{ input: { … } }}` 等新寫法。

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

相同的遷移方式也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`），以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

請使用元件集中匯出檔（barrel）來匯入以下控制項。[套件索引](../../reference/api-index.mdx)列出了較大型功能的專用進入點，例如地圖與研究編輯器。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆由 `@omnitron-dev/prism/components` 匯出，但先前未列於本頁中。此處列出它們的實際簽章而非自行編造的範例——主要是補充說明它們的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時測量高度，因此**支援可變高度**，且展開單列時不會破壞捲動行為。`getKey` 必須保持穩定——這是項目重新排序時仍能維持狀態的依據。當父層沒有高度限制時（例如在 Dialog 內），請設定 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹在網格儲存格中 |
| `ContentRoot` | styled `div` | 內容算繪器（content renderer）進行繪製的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 附帶選用精簡側欄的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `Markdown` | `{ children, className, … }` | 內容頁面所使用的 Markdown 算繪器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集中取用單一表情符號，無須載入選擇器的完整資料集 |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會回退顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 置於內容流中而非頁面邊緣的警示訊息。表單錯誤的處理原則請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴提供者（provider）的 Snackbar——適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `ChartLegends` | `{ … }` | 圖例列，可獨立於圖表之外使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面（skeleton） |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 為導覽 API，已於上方說明。組裝出這些元件的底層部件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——亦有匯出，以便專案在四種預設樣式無法涵蓋需求時自行建構導覽結構。僅在此情況下才使用這些底層元件；預設元件已內建完整的無障礙行為。

### 其他頁面元件 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 擁有專屬頁面：[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 提供了保留原始碼的 Markdown → 型別化文件 → React 處理流程。只需匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊（admonition）、分頁（tabs）、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

請使用 `$...$` / `$$...$$` 撰寫數學公式，使用 `mermaid` 程式碼區塊繪製圖表，並使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼區塊插入已註冊的小工具（widget）。`:::note`、`:::warning` 以及內嵌 `:::tab{label="..."}` 的 `:::tabs` 採用指令（directive）語法。自訂小工具為宿主端所擁有的標準 React 元件，並搭配明確的版本化屬性驗證。文件原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表隸屬於各別文件，而非整個處理程序的全域狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援既有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持惰性（inert）並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式（trust disabled）且設有展開與大小限制的情況下執行。Mermaid 原始碼無法變更算繪器設定；算繪出的 SVG 會經過淨化處理並以隔離的 SVG 影像顯示，藉此保留版面樣式而不會將受文件控制的 CSS 插入頁面中。互動元素與連結皆會被移除；瀏覽器的影像邊界會停用腳本執行與外部資源載入。佈景主題變更會進行序列化處理。圖表在達到其原始寬度前會置中顯示，在窄螢幕上則會縮小至 75% 之後再啟用水平捲動；自訂算繪器可重複使用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當算繪使用明確 `{#id}` 標題錨點與命名空間片段連結的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的算繪，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時將圖片顯示為文字描述。原始碼／AST／區塊／邊界限制僅約束可接受的輸入量，**而非執行時間**：Mermaid 仍在瀏覽器主執行緒上運行。宿主端擁有的小工具必須獨立遵守宿主端的無障礙、資源、網路與權限原則。此算繪器僅負責呈現，不提供證明檢查或特定領域的證明語意。不可變的修訂版本識別碼、摘要驗證、授權與發布均由宿主端負責管理。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

採用 Tiptap/ProseMirror 的區塊導向科學文件編輯器，並遵循與 `ResearchDocument` 相同的 Markdown、數學公式、圖表與小工具規範。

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

`initialSource` 刻意設計為僅用於初始值，而非隨每次按鍵受控更新的字串。當載入另一個版本或明確解決衝突時，請替換 React 的 `key`。`onChange` 會同步接收不可變的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；儲存操作不需要等待防抖（debounce）更新。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突與協作皆由宿主端負責管理。

| 屬性 | 用途 |
| --- | --- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留其原始碼。 |
| `onChange` | 交易快照（transaction snapshot）；請將最新快照保存於 ref 中，以避免重新算繪整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度限制，受研究解析器的全域限制約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一上下文區塊邊欄（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 相容於佈景主題的外觀自訂。 |

在空白段落中輸入 `/` 即可開啟插入選單。標題、清單、待辦清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯結構。區塊方程式、圖表、已註冊小工具與不支援的語法會作為不可分割的原子區塊保留原始碼，並提供科學預覽與原始碼對話框。上下文邊欄（contextual gutter）會在游標懸停或選取的區塊旁提供插入功能與區塊選單。拖曳把手即可重新排序；在觸控裝置上請使用選單操作。按下 Ctrl/Command + Alt + Up/Down 不需使用指標裝置即可移動目前區塊。這三種路徑皆共用基於識別碼的 ProseMirror 交易（transaction），會拒絕過期的識別碼，並在移動段落後將游標保留於該段落內。每個獨立的區塊操作皆為獨立的復原步驟，與相鄰的輸入內容分開記錄。`blockMenu` 與 `dragBlock` 標籤皆支援在地化。整份文件僅會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯皆為明確操作。切換為 `readOnly` 時會關閉已開啟的編輯對話框並鎖定交易指令。不支援的表格跨欄／跨列與超出限額的操作會被拒絕，而不會默默扁平化或截斷。

未修改的區塊會保留原始的行尾符號與語法。已編輯且受支援的區塊會以 Markdown 跳脫規則進行序列化。這**並非**保證每次編輯後都能精確保留每一個位元組：透過 HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明科學原始碼與受支援的格式皆會保留。參考式連結、對齊表格與未知語法結構會維持為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式的模型中保存不可變的版本識別碼與原始碼定位資訊。

科學預覽會在靠近視埠時才啟用。React 不會針對每筆交易重新算繪父層文件；未變更區塊的序列化結果會依不可變的 ProseMirror 節點進行快取。序列化與結構驗證的開銷仍與文件大小成正比，且 React 節點檢視（node view）亦有一定成本。請將瀏覽器輸入延遲與解析或序列化分開量測；本元件不保證常數時間編輯效能，亦不保證支援任意大小的文件。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於呈現具型別知識關聯的可設定 React Flow 介面。資料模型獨立於 React Flow 節點座標之外。關聯本身是一級節點，具備有序且具名的輸入與輸出出現項目，而不會被扁平化為互不相關的兩兩配對邊。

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

此元件不會驗證關聯的語意真確性。由宿主決定其代表引用、假設、推導或其他關聯。不同角色中重複出現的參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參考（dangling references）。實體 ID 與關聯 ID 擁有各自獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體加上關聯節點上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標變更；不會造成語意圖形突變。 |
| `renderDetails` | 用於檢視所選物件的宿主檢視器。 |
| `height` | 圖表高度，預設為 560px。 |
| `edgeLabelGap` | 經過量測的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計算）；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋的索引與圖表共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖表標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 在地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方案。有界鄰域僅會在包含關聯的所有端點時才納入該關聯。UI 會明確回報被省略的關聯。大型圖表會從索引開始，讓使用者從中選擇鄰域；該檢視中缺少某條邊並不代表該關聯不存在。請僅傳入已獲授權的資料：此顯示預算並非存取控制、儲存限制，也不能替代伺服器端分頁。預設格線是具決定性的起始版面配置，而非因果排序。提供座標時，請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經過量測的配置圖層。每個有序出現項目都會保留其完整文字與識別身分，包含重複的參與者。Prism 會量測算繪後的標籤方框、對過長的角色進行換行，並將方框配置在避開其他標籤與節點的位置。被位移的標籤會有一條虛線引導線連接至其所屬路徑的中點。該配置對於已量測的幾何形狀具有決定性；它並不保證全域最小化版面配置，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對同一套世界幾何進行變換。縮放至適合大小的控制項會將節點邊界外的標籤納入考量；後續的編輯則會保留使用者的檢視區。所有已納入的邊都會維持掛載狀態，因此檢視區裁剪（viewport culling）不會靜默丟棄角色或改變其配置。`visibleBudget` 仍會限制納入的關聯投影（incidence projection）。選取一條線即可檢視其關聯與完整的有序連接埠清單；可搜尋的索引則持續作為鍵盤替代操作方式。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，在保留焦點的同時管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸了既有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供了現成的區塊體驗；Lexical 提供了另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合契約。對於這類工作負載而言，沒有任何一套會自動比較快。我們選擇的路線將 Prism 由宿主掌控的 MUI 設計、Markdown 保留機制以及科學內容算繪整合在單一契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了參考依據。

React Flow 用於可檢視的互動式關聯圖表。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定的節點元件、記憶化（memoized）投影以及有界檢視提供了設計參考。在實際量測規模後，諸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器仍然是宿主層級用於彙總總覽的可行選擇。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件都支援由應用程式掌控的標籤、資料、原則與擴充登錄機制；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建構在開放的 Tiptap/ProseMirror 核心之上、獨立實作的介面。它不包含付費的 Tiptap Notion 範本。區塊互動風格既不是儲存格式，也不是證明模型。即時協作、持久區塊識別碼、離線草稿、特定領域的語意指令以及證明檢查都需要明確的宿主協定，並非區塊控制項所預設包含的功能。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面配置、無障礙性以及精確的序列化原始碼快照。另一項獨立的 2000 區塊輸入測試樣本記錄了從 beforeinput 到動畫影格的耗時；這些僅為本機診斷量測結果，並非實地 INP 指標，亦不代表最速編輯器的宣稱。

### 其他匯出的元件 {#additional-exported-components}

| 元件／輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入，使其作用域限定於該路由） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具無障礙支援的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`），並可保留焦點 |
| `<Rail>` | `@omnitron-dev/prism/components` | 採用 CSS 捲動貼齊（scroll-snapped）的水平項目軌道，具備響應式 `itemWidth` 與懸停感知的捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具語系感知能力的倒數狀態晶片，會在 `later` → `soon` → `urgent` → `overdue` 之間轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可收合的 `tile`／`banner`／`compact` 版位插槽，具備可維持版面配置不跳動的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控摺疊面板狀態輔助函式 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發器與堆疊影格剖析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 暴雷隱藏（spoiler）外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充套件 |

## 選擇性匯入元件 {#opt-in-component-imports}

Console 透過專屬的套件進入點匯入其元件。每個進入點在發佈的建置產物中都同時包含 JavaScript 與型別宣告檔案，因此應用程式可以在不載入地圖或豐富文字編輯器的情況下，使用導覽、意見回饋與資料表格等功能。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`（另包含針對 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 的專屬 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core` 取得 `PrismProvider` 及其核心 Hooks，使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基礎元件與 `PrismDatePicker`，使用 `@omnitron-dev/prism/layouts` 進行版面配置組合，使用 `@omnitron-dev/prism/state` 取得狀態儲存區，並使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證防護。根目錄的匯出集合（root barrel）仍維持相容性，但選擇性匯入能讓取用端更嚴格地掌控其相依性圖表。

## 另請參閱 {#see-also}

- [區塊](./blocks.md) — 由元件建構而成的整頁組合元件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React Hooks
- [佈景主題](./theme.md) — 色彩、排版與深色模式
