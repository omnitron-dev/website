---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code**（原始碼）檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可瀏覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入選項而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入資料 | [表單](#input--form) |
| 編排頁面配置 | [版面配置公用程式](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

若需要完整的畫面區塊，請使用[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例預設為有效狀態。請選擇 **Show validation error**（顯示驗證錯誤）以檢視
`FormAlert`；該訊息僅屬於此範例。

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

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制圖示與色彩 |
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 顯示關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 視覺呈現樣式 |
| `icon` | `ReactNode \| false` | （依狀態推導） | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 是否顯示關閉按鈕 |

**`<FormAlert>`** 是用於呈現**行內**表單錯誤的標準元件——toast 與 snackbar
僅保留給暫時性的背景事件。其預設為 `severity="error"`；請將訊息作為
**children** 傳入（沒有 `error` 屬性）。搭配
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

當有新的建置版本發布時，請保持編輯器處於掛載狀態。每個應用程式應建立一個監視器，
並將其通知渲染在路由器上方。讀取器（reader）由您的應用程式自行實作。在此範例中，
伺服器會在 `/build.json` 發布 `{ "version": "…" }`，而 HTML 中包含對應的 `<meta name="build">` 標籤。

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

上述讀取器僅比對建置 ID。若涉及系統維護，請使用可信任的狀態端點，由其明確授權
或結束暫停狀態（hold）。在啟用阻斷式回應之前，請先決定各狀態的顯示方式。

| 快照狀態 | 使用者看到的畫面 | 狀態變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 亦為第一次讀取前的初始伺服器快照狀態。 |
| `scheduled` | 非阻斷式公告 | 選填的 `checkAt`（以 epoch 毫秒為單位）會要求再次讀取。抵達該時間點並不會觸發暫停狀態。 |
| `holding` | 必須包含 `title` 的互動視窗（modal） | 已驗證的狀態，或在經過身分驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 處於暫停狀態期間讀取失敗或連線中斷。請提供 `updates.refresh()` 供使用者重試。 |
| `available` / `load-error` | 附帶您所提供操作按鈕的非阻斷式通知 | 偵測到不同的建置版本或發生 Vite 預載錯誤。單純的資源載入錯誤並無法證明有版本更新。 |

`useUpdateMonitor` 會隨其所屬元件的生命週期啟動並釋放觀察者。
預設輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時則為 5 秒。
讀取逾時時間為 5 秒。隱藏或離線的分頁會停止輪詢，並在恢復顯示或連線時再次檢查。
單純的讀取失敗無法清除暫停狀態。請保持表單掛載於互動視窗後方；
按下 Escape 鍵或點擊背景遮罩皆無法關閉該視窗。監視器絕對不會自行重新載入分頁或重試使用者操作。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出了 `<NotificationCenter>`，這是
Console 與協作研究工作區所使用的無障礙鍵盤操作通知對話方塊。開啟對話方塊
不會自動將項目標記為已讀；宿主應用程式需提供已授權且經分頁的 `items: NotificationCenterItem[]`、
`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選填的
`onMarkAllRead` 回呼函式。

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

暫時性的全域通知。由 `<PrismProvider>` 統一掛載一次，即可在應用程式任何地方觸發：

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

| Prop | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` /
`info` / `close` 快捷方法。最大堆疊數量則於
provider 層級進行設定（`maxSnackbars`）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 為受控元件——請傳入 `open` /
`onClose` / `onConfirm`（不提供 `useConfirmDialog` hook）：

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

`onConfirm` 支援非同步函式——傳入 `loading` 可在等待執行完成期間
顯示載入旋轉圖示。此外亦匯出了預設的 `<DeleteDialog>` 元件。

針對在捲動檢視佐證資料時仍須維持標題與決策按鈕可見的長篇營運審查流程，
`@omnitron-dev/prism/components/confirm-dialog` 亦匯出了 `<ReviewDialog>`：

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

當審查尚無法安全關閉時請省略 `onClose`；對話方塊關閉後，焦點會透過
`useOverlayFocusReturn` 返回至觸發元素。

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

整合了 Prism 主題的標準 MUI 工具提示元件。請包裹單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條——典型用途為作為 Suspense 的後備（fallback）畫面：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 渲染，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。另外亦匯出 `SplashScreen`（品牌全螢幕啟動畫面）與
`Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態骨架佔位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。若需要複合式佔位符，請使用專用的
`<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。建議在每個可能為空的清單中使用。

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

`illustration` 與 `icon` 皆接收 `ReactNode`（未內建具名插圖）。
`icon` 會渲染於帶有色彩的圓形外框內；`illustration` 則會依原樣渲染。
`SearchEmptyContent` 與 `LoadingEmptyContent` 為內建的預設變體。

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

用於攔截同步渲染錯誤。不會攔截非同步或事件處理常式錯誤——這類錯誤會交由全域
window 錯誤處理常式處理。省略 `fallback` 即可使用內建的錯誤畫面（於開發模式下
會顯示堆疊追蹤詳細資訊）。

請將路由錯誤邊界包覆在 outlet 外層，並將持續性的編輯器保留在邊界之外。若新的
`resetKeys` 值導致錯誤發生，邊界只會顯示一次後備畫面；隨後金鑰再次變更時，
才會重設已顯示的後備畫面。這可防止在同一次更新期間重複重試失敗的路由。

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

提供線性與圓形樣式，並支援確定（determinate）與不確定（indeterminate）進度模式。
（未匯出單一的 `<Progress>` 元件——請挑選具體需要的元件。）

`CountdownRing` 會針對**截止時間**（`Date` 或 ISO 字串）進行倒數，
而非固定持續時間：即使發生元件重新掛載或分頁切至背景，倒數仍能維持準確，
這兩點皆是純持續時間計時器容易出錯的情況。`totalMs` 僅作為計算填滿比例的分母——
若省略該屬性，圓環最初會從滿格開始。當剩餘時間低於 `warningThresholdMs` 時會切換為
`warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），外加 `change`（百分比，會附帶漲跌方向一同算繪）、`icon`、`color`、`subtitle` 與 `loading`。它擴充自 `Omit<CardProps, 'children'>`，因此 `title` 也是有效的屬性——繼承自 `Card`——但它代表的是*卡片標頭*，而非統計數值。若給定 `title` 與 `total`，圖塊只會算繪出一個標頭以及下方空白的統計區，這也是為何傳錯屬性配對時乍看之下不會顯得明顯異常。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺份量 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）皆會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會配置在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 圖片 URL；載入失敗或未提供時退回顯示姓名縮寫 |
| `name` | `string` | — | 用於產生姓名縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

備援樣式具有**確定性**——相同的名稱永遠會產生相同的色彩與縮寫，因此即使沒有照片，使用者在視覺上依然容易辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI Badge（請使用 `badgeContent` / `variant="dot"`）。若需要疊加計數標記，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則可算繪獨立的狀態圓點：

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

`max` 會為超過上限的顯示數值加上 `+` 後綴（`99+`）；`variant="dot"` 則會顯示不含數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層資料表元件。針對大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（自 `components/admin-filters` 重新匯出），兩者皆額外提供篩選、排序、分頁與資料列操作功能。

`<Table>` 採用設定驅動——請傳入 `columns` + `data`（它不是 MUI 風格那種由 `<TableRow>` / `<TableCell>` 組合而成的寫法）：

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

自 Prism 0.4.13 起，可在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標題，讓螢幕閱讀器在讀取其他欄位的量測數值時，能夠識別出對應的記錄。
此元件亦支援 `selectable`、`sortable`、`paginated` 與 `loading` 屬性（詳見 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可由鍵盤聚焦的 `TableViewport`，並附帶可本地化的 `scrollLabel`。
分頁控制項會保持在捲動區域之外，並依據容器寬度自動調適；`maxHeight` 則限制顯示的資料列高度。固定表頭儲存格會使用不透明的主題表面色彩。
帶有 `onRowClick` 的資料列在自身取得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則維持其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 屬性以確保欄位寬度清晰易讀。`AdminDataTable` 接受設定於整體表格的 `minWidth` 以及個別欄位的 `ColumnDef.minWidth`。若為自行組合的 MUI 表格，可直接重複使用相同的捲動視區元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項置於 `TableViewport` 之外。它僅負責提供捲動區域，不處理資料列內容、排序或第二套分頁實作。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（色彩、格線、工具提示、字型）中。請務必透過它進行設定，而非直接傳入原始的 ApexCharts 選項——如此可維持主題風格的一致性。

獨立的 `components/chart` 進入點可避免將圖表套件納入應用程式的主要元件 barrel 檔案中。繪圖函式庫會延遲載入。指定數值高度可在載入期間預留圖表空間；其外層容器在 flex/grid 工作區中也可自由收縮。工具提示與圖例會繼承目前啟用的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用動畫，`prefers-reduced-motion` 仍會停用動畫效果。

針對維運監控的時間序列資料，請使用直線段、明確的單位標示以及本地／UTC 時間標籤。以 `{ x, y: null }` 表示遺漏的取樣點；切勿以零值替代，或跨越長段空白進行連線。當精確數值相當重要時，請提供無障礙名稱（`role="img"`、`aria-label`）以及替代的表格檢視方式。選取控制項應為置於圖表影像外部的一般鍵盤可操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值包括：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（並沒有 `column` 類型——請改用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是作為 **children** 傳入（而非透過 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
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

使用 `useLightbox` 驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（此元件接受 `slides` 陣列）。此處沒有 `controller` 屬性：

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

支援鍵盤導覽（方向鍵、Esc 鍵）、縮放控制、縮圖預覽、計數器，以及選用的下載／分享按鈕。

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本機 GeoJSON 圖層上選取點位、平移地圖或清除選取狀態。此範例使用封裝好的地圖 worker 與其內建資料執行。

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

額外提供：透過 `ratio` 建立長寬比容器（避免版面配置偏移）、錯誤時的備援處理（`fallbackSrc` URL 或 `fallback` ReactNode）、預設啟用延遲載入（可用 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱是 `ratio`——而非 `aspectRatio`。）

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 比例調整各標籤的大小。設定 `variant="list"` 則改為算繪排序清單。`onTagClick` 會接收到完整的標籤物件。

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
| `activeLast` | `boolean` | `false` | 讓最後一項麵包屑維持可點擊狀態 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` 元件 |

傳入 `linkComponent`（例如 react-router 的 `Link`）可讓麵包屑連結維持在用戶端導覽。請為上層項目提供實際的目的地路徑，並讓目前頁面不設定 `href`。目前頁面會透過 `aria-current="page"` 進行無障礙宣告。本站已包含 Prism 修正，確保兩層文字在 hydration 完成前於目前佈景主題中皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` Hook 控制開啟與錨點狀態。此元件沒有 `<MenuItem>` 或 `<MenuDivider>` 子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。另外也匯出了 `<ContextMenu>` 變體，供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄式下拉選單。此元件採用設定驅動——傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動切換），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` 與 `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定 `columns` 欄數）：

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

側邊欄導覽建構元件。`<DashboardLayout>` 內部即使用此元件，您也可以獨立使用：

由 `data` 屬性驅動——傳入區段陣列，每個區段包含選填的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端載入進度條——在路由切換期間顯示。將路由器目前的 `pathname`（以及選填的 `search`）傳入即可；當這些值變更時會自動完成進度：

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

預設為水平排列；傳入 `orientation="vertical"` 可改為側邊垂直步驟條。`StepperActions` 搭配 `useStepper` 涵蓋了下一步、上一步與重設的串接邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件——`<Tabs>` 會根據每個面板的 `value` / `label` 建立分頁列並渲染目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理目前選中值的狀態時，可使用 `useTabs` Hook。

非受控分頁會自動選取一個已啟用的項目。如果所有項目皆已停用，則不會有任何啟用的面板。針對唯讀預覽或等待 hydration 的檢視畫面，請將選取項目保存在受控的 `value` 與 `onChange` 狀態中。當 `disabled` 阻止操作輸入時，已選取的內容仍保持可讀；之後重新啟用分頁時，該選取狀態也會保留。

若要讓個別分頁可關閉，請在各項目設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該分頁的一部分，當分頁取得焦點時按下 **Delete** 鍵也會觸發關閉請求。點擊關閉按鈕不會選取未啟用的分頁。`closeDisabled` 可暫時停用關閉功能但保留選取功能；`closeLabel` 則用於提供在地化的無障礙名稱。這些選項同樣適用於 `TabPanel` 子元件。關閉僅為一項請求：呼叫端負責處理確認、移除，以及受控模式下的選取切換。移除後焦點會移至下一個可用分頁；若關閉的是最後一個分頁，則移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的下一個操作。預設的分頁維持不可關閉。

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

使用 `<ScrollSpyProvider>` 包裹內容，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並透過 `useScrollSpy()` Hook 讀取目前進入檢視區的區段（`activeId`）來驅動自訂導覽列。此元件並未提供整合式的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於檢視區中的區段。常用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端——只需從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件用於在導覽時重設捲動位置，並非浮動的「回到頂端」按鈕。若需要該按鈕功能，請參閱 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動列樣式設定。在精細指標裝置（如滑鼠）上，捲動軸滑塊在閒置時為透明，並於滑鼠懸停在容器上或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠（scrollport）的尺寸。觸控輸入與強制色彩（forced-colors）模式會維持原生控制項的可見性與可發現性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍可明確隱藏捲動列並同時保留捲動功能。共用 CSS 基準樣式會為巢狀溢出（overflow）區域提供相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合了 react-hook-form 的輸入欄位**命名空間**——您使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

可用的成員包含 `Field.Text`、`Field.Select`、
`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、
`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、
`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、
`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、
`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位都繼承了 MUI 的 `TextField` 屬性，並額外包含：

| 屬性 | 型別 | 備註 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 針對單一欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您將表單包裝在 [`<SchemaProvider>`](./forms.md) 中時，Zod
結構描述（schema）訊息會自動傳入各欄位（支援 i18n）；`rules`
則可針對個別欄位覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（非 HTML 表單的 `<label>`）。搭配使用
`color` + `variant` 來顯示狀態膠囊標籤；另有 `StatusLabel` 與
`BooleanLabel` 預設元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立的匯入進入點為 `@omnitron-dev/prism/components/label`。變體包含
`soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色柔和（soft）標籤會根據其半透明填色與佈景主題紙張（paper）表面疊合後的結果來計算對比度，而非僅依據紙張底色本身。系統會選取小字體至少達到 4.5:1 對比度的色階，並在必要時使用 Prism 的擴展色階比例。這同時也涵蓋了在深色模式下具有反轉色階角色的預設設定。反轉（inverted）標籤則使用其白色表面作為對比計算基準。

色彩仍繫結於佈景主題的 CSS 變數與自訂前綴。若為缺少合適色階的一般 MUI 調色盤，或僅能由瀏覽器解析的品牌色彩，則會退回使用語意化文字色彩。`sx` 可覆寫外觀呈現；變更表面或文字色彩時，請務必確認最終對比度。請在色彩旁保留文字狀態說明，並在縮放的視覺化圖表中維持清晰易讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

附帶清除按鈕的防抖（debounced）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入指定毫秒數後觸發（並接收原始字串）——省去您在每個呼叫端手動串接 `useDebouncedValue` 的麻煩。元件內建清除按鈕。`aria-label` 用於獨立於 placeholder 之外為輸入框命名；`clearTooltip` 則用於為清除按鈕命名。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——將該 hook 的回傳值展開傳入即可（日期皆為 Day.js 值）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入
`translations` 即可將對話框本地化。另有匯出 `<DateRangeInput>`（雙欄位的行內表單元件）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於輸入「持續時間」（例如 TTL、逾時設定）。其值為**以秒為單位**的時間長度（`null` 代表永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（單位為秒）。傳入 `labels`
可將單位字串本地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含內建資源（asset-free）**——由使用端提供 `options` 清單（並可選擇性提供 `getFlagSrc` 解析函式）；Prism 本身不會打包任何國家／地區資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

元件的值與變更事件回傳值皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀檢視器。
`toolbar` 屬性接受**預設組合**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非單純的陣列：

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

編輯器的每次 transaction 都會同步傳遞變更；昂貴的持久化儲存或預覽處理應在宿主端進行防抖，而非對權威草稿資料做防抖。

儲存格式為 TipTap 的 JSON 文件——可跨編輯／檢視模式通用、可為全文檢索建立索引，且比原始 HTML 更安全。（檢視器的匯出名稱為 `TipTapRenderer`——請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專屬的匯入進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯的程式碼，請在應用程式進入點匯入一次樣式表。此檢視器會根據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

屬性包含：`content`、`compact`、`className`、`sx`、
`markdownComponents` 與 `routerLinkComponent`（傳入支援路由的 `Link` 元件，即可讓內部連結維持在用戶端切換）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 搭配平台的 meta 鍵）自行管理開啟狀態——只需傳入 `actions` 即可：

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字模糊比對；可使用方向鍵與 Enter 操作，按 Esc 關閉。若需受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於後台管理表格上方的篩選工具列——支援 `search`、`select`、
`multi-select`、`date-range`、`boolean`、`number-range` 篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器定義為 `{ key, type, label, options?, … }`。此模組同時也匯出了 `AdminDataTable`、`StatusChip` 與 `AmountCell`，供後台管理表格介面使用。（系統並未匯出 `<AdminFilters>`，亦無內建的「儲存為檢視」功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿多餘空間；選單與範圍控制項則會在溢位前自動收縮。每個工具列建議僅使用一個防抖搜尋欄位。

日期範圍會儲存為 `<key>From` 與 `<key>To`；數值範圍則儲存為 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選值。不完整的範圍（包含數值零）亦視為啟用狀態且可被重設。`onReset` 可讓宿主端還原其自訂預設值。

## 版面配置與公用程式 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊抽屜面板——支援左、右、上、下四個方向：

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

左右停靠請使用 `width`，上下停靠請使用 `height`（並無預設的 `size` 屬性）。可透過 `variant` 屬性設定變體：
- `temporary`（預設）——覆蓋於內容上方，點擊背景遮罩即關閉
- `persistent` — 推開主要內容區域
- `permanent` — 永遠保持顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝容器（提供一致的區塊 `gap`，以及可選的 `fill`）。它**不會**算繪標題或麵包屑頁首——請在其上方自行組合 `<Breadcrumbs>` 與標題，或改用版面配置元件。若需麵包屑導覽，請使用獨立的 `<Breadcrumbs>` 元件（見上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 來呈現頁面列表，並使用 `DocSectionNav` 來呈現目前頁面內的標題大綱。請為每個頁面指定穩定的 ID 與 `href`，讓讀者能以新分頁開啟。將目前頁面 ID 傳入 `activeId`。若章節僅用於群組化主題，請提供其 `children` 並省略 `href`。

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

#### 在啟用前還原目前頁面位置 {#sidebar-position}

在靜態的 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式（initializer）。自訂的索引元件也可使用相同行為：將其根元素放置在可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

Lumen 每份文件只會收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment targets），以及讀者的手動捲動位置。若沒有收集用的算繪器或已停用該功能，伺服器端 hook 會回傳空物件。即使停用腳本，目前頁面的連結仍會保持標記狀態並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採設定驅動——傳入 `items` 陣列即可（不存在 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 即可允許同時展開多個面板：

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

項目結構為：`{ id, title, subtitle?, content, icon?, disabled? }`。
另有匯出便利包裝元件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（具有動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的 provider）；系統並無通用的 `<Animate type="fade-up">` 進場動畫包裝元件：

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

內嵌 SVG 並透過 CSS mask 套用色彩（預設使用 `currentColor`——可傳入任意 CSS 色彩，例如透過 `sx` 傳入佈景主題 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無需為不同顏色匯出多份圖示檔案即可自由著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內設定抽屜（佈景主題模式、版面配置、色彩預設組）。
使用 `<SettingsProvider>` 包裝應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟——系統並無提供具備 `open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定儲存區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）管理，並持久化儲存至 localStorage。

### 變更紀錄 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

算繪變更動態消息（系統並無單一 `<Changelog>` 元件——請將多個 `<ChangelogEntry>` 子元件組合於 `<ChangelogTimeline>` 之中）：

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

## 無障礙設計 — 涵蓋整個元件目錄 {#accessibility--across-the-catalog}

每個互動式元件皆具備：

- **焦點管理** — 在對話框／抽屜中使用 `useFocusTrap`，關閉時使用 `useReturnFocus`。
- **鍵盤導覽** — 為選單、分頁標籤、步驟條、指令面板、燈箱提供完整鍵盤支援。
- **ARIA 角色** — 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 為純圖示按鈕與狀態指示器提供 `<VisuallyHidden>`。
- **減少動態效果** — 動畫會遵守 `prefers-reduced-motion` 設定。

按鈕／輸入框／下拉選單皆繼承自 MUI v9 的無障礙基礎架構，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準的 `ref` 屬性公開其底層的 DOM 元素。React 19 直接透過 props 傳遞 `ref`——**不需要多一層 `forwardRef` 包裝器**，且使用端呼叫位置也不需要 `React.forwardRef`。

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

會公開命令式操作介面（imperative handle）的元件，會在其 props 介面上透過 `ref?: Ref<HandleType>` 欄位附加 handle 型別——呼叫端的使用體驗完全一致，且無需在使用端撰寫繁瑣的 `useImperativeHandle`。

## MUI v9 slot 屬性 {#mui-v9-slot-props}

對於支援插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告——請在修改到各個使用端時，逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

相同的遷移規則也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

下方控制項請使用元件統一匯出進入點（barrel）。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆自 `@omnitron-dev/prism/components` 匯出，且此前並未列於本文件中。這裡列出它們的實際簽章而非虛構範例——先前遺漏的正是說明它們的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時進行量測，因此**支援可變高度**，且列展開時不會破壞捲動行為。`getKey` 必須保持穩定——這是項目重新排序時得以維持狀態的關鍵。當父層未受高度限制時（例如位於 Dialog 內部），請設定 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹於格線儲存格中 |
| `ContentRoot` | 樣式化 `div` | 內容轉譯器繪製時所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 具備選用精簡側欄的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 內容頁面所使用的 Markdown 轉譯器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從圖示集中取得單一表情符號，無須載入選擇器的完整資料集 |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時，會退回顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於頁面流程中而非頁面邊緣的警示訊息。表單錯誤處理規範請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴 Provider 的 Snackbar——適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 設計的彈出氣泡框 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 具備溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 為主要的導覽 API，已於上方說明。構成它們的基礎零件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——亦已匯出，讓專案能在四種預設配置無法涵蓋時，自行組裝所需的導覽結構。僅在此情況下才應使用這些零件；預設配置已內建無障礙行為。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有獨立頁面說明：[地圖](./maps.md)。`Field.*` 輸入控制項則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 具型別文件 → React 處理管線。只需匯入 `@omnitron-dev/prism/components/research/styles.css` 一次即可。它支援 GFM、穩定的 Unicode 標題錨點、提示框（admonitions）、分頁（tabs）、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性則會保留原始碼位置。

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

數學公式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼區塊，已註冊的小工具（widget）則請使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼區塊。`:::note`、`:::warning` 以及內嵌 `:::tab{label="..."}` 的 `:::tabs` 皆採用指令（directive）語法。自訂小工具是一般由宿主端擁有、且具備明確版本化屬性驗證的 React 元件。文件原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表（registry）屬於個別文件，而非整個程序的全域狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；既有的全域註冊預設仍受支援，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會維持惰性（inert）並附上原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 會在停用信任模式（trust disabled）以及具備展開與大小限制的條件下執行。Mermaid 原始碼無法變更轉譯器設定；轉譯後的 SVG 會經過淨化處理，並顯示為隔離的 SVG 圖片，藉此保留版面樣式而不會將受文件控制的 CSS 插入頁面中。互動式元素與連結都會被移除；瀏覽器的圖片邊界會停用腳本執行與外部資源載入。佈景主題切換會經序列化處理。圖表最大置中顯示至其自然寬度，並在窄螢幕上先縮放至 75% 後才改為水平捲動；自訂轉譯器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。若轉譯的內容使用了明確的 `{#id}` 標題錨點與命名空間片段連結，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的轉譯，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時僅顯示圖片描述文字。原始碼／AST／區塊／邊界限制僅約束可接受的輸入規模，**並不限制執行時間**：Mermaid 會在瀏覽器主執行緒上運行。宿主端擁有的小工具必須各自遵守宿主端的無障礙規範、資源、網路與權限原則。此轉譯器僅負責呈現畫面，不提供證明檢查（proof checking）或領域特定的證明語意。不可變修訂版本識別、摘要驗證、授權與發布皆由宿主端負責。未知或執行失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

一款以區塊為導向的科學文件編輯器，採用 Tiptap/ProseMirror 建構，並使用與 `ResearchDocument` 相同的 Markdown、數學公式、圖表與小工具規範。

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

`initialSource` 刻意設計為僅作初始值使用，而非每次按鍵都同步受控的字串。載入其他版本或明確調解衝突時，請替換 React 的 `key`。`onChange` 會收到同步且不可變的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；儲存作業無需等待防抖動（debounce）更新。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突與協作功能皆由宿主端負責管理。

| 屬性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊將保留原始碼。 |
| `onChange` | 交易快照；請將最新快照保留於 ref 中，以避免重新轉譯整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 碼元為單位的原始碼長度上限，受限於研究文件剖析器的全域上限。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域限制的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端額外提供的 `{ id, label, source, keywords? }` 區塊範本項目。 |
| `blockControls` | 顯示單一情境式區塊邊欄（預設為 `true`）。即使隱藏時，鍵盤指令仍可使用。 |
| `className`, `sx` | 與佈景主題相容的外觀自訂屬性。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、待辦清單、程式碼、行內方程式與純 GFM 表格皆具有可編輯的結構。區塊方程式、圖表、已註冊小工具以及不支援的語法，則會將原始碼保留為原子區塊（atomic blocks），並附帶科學預覽與原始碼對話框。情境式邊欄會在游標停留或選取的區塊旁提供插入功能與區塊選單。拖曳握把即可重新排序；在觸控裝置上則可使用選單操作。無須指標裝置，透過 Ctrl/Command + Alt + Up/Down 即可移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易，會拒絕過期的識別碼，並在段落移動時保留游標位置。每個獨立的區塊操作皆為單獨的復原（undo）步驟，與相鄰的打字輸入彼此分離。`blockMenu` 與 `dragBlock` 標籤支援在地化。整份文件僅會掛載單一邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯均為明確操作。切換為 `readOnly` 時，會關閉已開啟的編輯對話框並鎖定交易指令。不支援的表格跨欄與跨列（spans）以及超出預算限制的操作會直接被拒絕，而不會遭到靜默扁平化或截斷。

未經修改的區塊會保留原始的行尾符號與語法。已編輯且受支援的區塊在序列化時會進行 Markdown 跳脫處理。這**並非**保證每次編輯後皆能精確保留每個位元組：HTML 剪貼簿傳輸可能會對一般 Markdown 進行正規化。公式原子節點、不透明的科學原始碼與受支援的格式皆會予以保留。參考樣式連結、對齊表格與未知語法結構會維持為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式的資料模型中保留不可變的版本識別碼與原始碼定位資訊。

科學預覽僅會在接近可視區域（viewport）時啟用。React 不會針對每筆交易重新轉譯父層文件；未變更區塊的序列化結果會依據不可變的 ProseMirror 節點進行快取。序列化與結構驗證的開銷仍與文件大小成正比，且 React 節點檢視（node views）亦具有其效能成本。請將瀏覽器輸入延遲與剖析或序列化分開量測；本元件不保證常數時間編輯或任意文件大小皆可流暢處理。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

一個可設定的 React Flow 介面，用於呈現具型別的知識關聯。資料模型獨立於 React Flow 節點座標之外。關聯本身是一級節點，具有有序且具名的輸入與輸出項目；它不會被扁平化為互不相關的成對邊線。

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

此元件不會驗證關聯的語意真實性，而是由宿主應用程式決定它代表引用、假設、推導或其他關聯。不同角色中重複出現的參與者會被保留，且允許循環結構。輸入驗證會拒絕重複的識別碼與懸空參照（dangling references）。實體與關聯 ID 擁有各自獨立的命名空間。

| Prop | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標更新；並非語意圖形的變更。 |
| `renderDetails` | 針對所選物件的宿主檢視器。 |
| `height` | 圖表高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間在畫布空間中的最小間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式與佈景主題整合。 |

可搜尋索引與圖表會共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖表標題（`aria-labelledby`）取得無障礙名稱，同時保留選取狀態與版面配置；按下 Escape 或收合按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 在地化這些控制項）。可透過鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方式。受限的鄰域（neighbourhood）僅會在包含所有端點的情況下才會納入該關聯，介面亦會明確回報被省略的關聯。大型圖表會從索引開始，讓使用者從中選擇一個鄰域；該檢視中未顯示的邊線並不代表關聯不存在。請僅傳入經授權的資料：此顯示預算並非存取控制、儲存限制，也不是伺服器端分頁的替代方案。預設網格是一種具決定性的起始版面配置，而非因果排序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經量測的配置圖層。每一個有序出現的項目都會保留其完整文字與識別身分，包含重複的參與者。Prism 會量測轉譯後的標籤方框、將過長的角色文字自動換行，並將方框配置於避開其他標籤與節點的位置。被位移的標籤會有一條虛線導線連回其所屬路徑的中點。此配置結果對於經量測的幾何結構而言是具決定性的；它並不保證全域最小化佈局，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對同一組世界幾何座標進行變換。縮放至合適大小（fit）控制項會將節點邊界外的標籤也納入計算；後續的編輯則會保留使用者的檢視區。所有已納入的邊線都會維持掛載狀態，使檢視區裁切（viewport culling）不會在無聲無息中丟棄角色或改變其配置。`visibleBudget` 仍會限制納入關聯投影的數量。選取一條線段即可檢視其關聯與完整的有序連接埠清單；可搜尋索引依然作為鍵盤操作的替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸自既有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供了現成的區塊體驗；Lexical 提供了另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則各自具備不同的整合介面契約。對於此工作負載而言，沒有任何一套能自動更快。我們所選定的路線讓 Prism 由宿主主導的 MUI 設計、Markdown 保留機制與科學算繪統一於同一套契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為我們的交易訂閱與隔離式 React 轉譯實作提供了參考依據。

可檢視的互動式關聯圖表採用 React Flow 實作。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)引導了穩定節點元件、記憶化（memoized）投影與有界檢視的設計。在實際量測規模後，諸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 轉譯器仍可作為彙總概覽的宿主層級選項。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件皆支援由應用程式主導的標籤、資料、原則與擴充功能註冊表；兩者皆不綁定特定的領域後端。

Prism 研究編輯器是建立在開放式 Tiptap/ProseMirror 核心之上的獨立實作介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格並非儲存格式或證明模型。即時協作、持久性區塊識別碼、離線草稿、領域專屬語意指令以及證明檢查皆需要明確的宿主通訊協定，並不因具備區塊控制項而自動隱含這些功能。瀏覽器驗收測試套件涵蓋了實際拖曳、鍵盤移動、窄版深色版面、無障礙存取與精確的序列化原始碼快照。另有一個獨立的 2,000 個區塊輸入樣本記錄了從 beforeinput 到動畫影格（animation frame）的耗時；這些屬於本機診斷量測結果，並非實地 INP 指標或「最快編輯器」的宣稱。

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專屬的套件進入點來匯入其元件。每個進入點在發佈的建置產物中皆同時包含 JavaScript 與型別宣告檔案，因此應用程式無須載入地圖或富文本編輯器，即可使用導覽、回饋提示與資料表格。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`。

請使用 `@omnitron-dev/prism/core` 取得 `PrismProvider` 與其核心 hooks，使用 `@omnitron-dev/prism/layouts` 進行版面組合，使用 `@omnitron-dev/prism/state` 取得狀態儲存（stores），並使用 `@omnitron-dev/prism/auth` 取得路由守衛（guards）。地圖與編輯器保留其既有的明確子路徑，並可僅於需要的路由上載入。根目錄的統整匯出檔（root barrel）仍維持相容，但選擇性匯入能讓使用端更精準地控制其相依性圖表。

## 延伸閱讀 {#see-also}

- [區塊（Blocks）](./blocks.md) — 由元件組建而成的完整頁面複合組件
- [版面配置（Layouts）](./layouts.md) — 外殼元件
- [表單（Forms）](./forms.md) — `<Field>` 與結構定義（schema）驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 超過 25 個 React hooks
- [佈景主題（Theme）](./theme.md) — 色彩、字體排版、深色模式
