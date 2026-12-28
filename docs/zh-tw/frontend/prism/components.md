---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各小工具的逐元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例，並開啟 **Source code** 檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可瀏覽。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面 | [版面配置公用程式](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

若需要完整的畫面區塊，請使用[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例最初處於有效狀態。選取 **Show validation error** 以檢視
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與色彩 |
| `title` | `ReactNode` | — | 粗體開頭標題行 |
| `onClose` | `() => void` | — | 算繪關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生推算） | 覆寫（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是呈現**行內**表單錯誤的標準介面——toast／snackbar 僅保留給短暫的背景事件使用。其預設為 `severity="error"`；請將訊息作為 **children** 傳入（沒有 `error` prop）。與 `react-hook-form` 搭配使用：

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

當新的建置版本抵達時，請維持編輯器的掛載狀態。每個應用程式建立一個監視器，並將其通知算繪於路由器之上。讀取器屬於您的應用程式。在此範例中，伺服器會在 `/build.json` 發佈 `{ "version": "…" }`，且 HTML 中包含對應的 `<meta name="build">`。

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

上述讀取器僅會比對建置 ID。若涉及維護作業，請使用受信任的狀態端點，由其明確授權或結束暫停（hold）。在啟用阻斷式回應之前，請先決定如何顯示每個狀態。

| 快照 | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選用的 `checkAt`（Epoch 毫秒）會要求再次讀取。到達該時間點本身無法啟動暫停。 |
| `holding` | 帶有必填 `title` 的互動視窗 | 經過驗證的狀態，或在經過身分驗證的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知保持開啟 | 處於暫停狀態時讀取失敗或失去連線。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供動作的非阻斷式通知 | 偵測到不同的建置版本或 Vite 預先載入錯誤。單憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨其所屬元件一併啟動與釋放觀察器。預設輪詢間隔在正常情況下為 60 秒，處於阻斷狀態時為 5 秒。讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在恢復可見或連線時重新檢查。單憑讀取失敗本身無法清除暫停狀態。請將表單維持掛載於互動視窗後方。按 Escape 鍵或點擊背景遮罩皆無法關閉該視窗。監視器永遠不會重新載入分頁或重試使用者操作。請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，這是一個可供鍵盤存取的通知對話框，供 Console 與協作研究工作區使用。開啟此對話框永遠不會自動將項目標記為已讀；宿主應用程式須提供經授權且已分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選用的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主——在呼叫 `useSnackbar()` 之前，請先以 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包覆您的應用程式：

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

| Prop | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` / `info` / `close` 捷徑方法。您可以在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 為受控元件——請串接傳遞 `open` / `onClose` / `onConfirm`（沒有 `useConfirmDialog` Hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 以在等待完成時顯示載入旋轉圖示。同時也匯出了 `<DeleteDialog>` 預設變體。

針對在捲動檢視佐證資料時，標題與決策按鈕必須持續保持可見的長篇營運審查流程，`@omnitron-dev/prism/components/confirm-dialog` 亦匯出了 `<ReviewDialog>`：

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

當審查尚無法安全關閉時，請省略 `onClose`；結束後將透過 `useOverlayFocusReturn` 將焦點返回至觸發元素。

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

整合 Prism 主題的標準 MUI 工具提示。請僅包覆單一子元素（不可使用 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條——典型用途是作為 Suspense 的後備畫面（fallback）：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 以透過 Portal 算繪，或透過 `slots.progress` / `slotProps.progress` 覆寫進度指示器。同時亦匯出 `SplashScreen`（品牌全螢幕畫面）與 `Spinner`（行內旋轉圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入時顯示的動態預留位置元件。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。若需要複合式預留位置元件，請使用專屬匯出的 `<CardSkeleton>` 與 `<TableSkeleton>`。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。請於所有可能為空的清單中使用。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建的具名插圖）。`icon` 會算繪於圓形彩色容器內；`illustration` 則會依原樣算繪。`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh-tw" />

`fallback` 會接收單一 `FallbackProps` 物件（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）：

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

用於攔截同步算繪錯誤。無法攔截非同步或事件處理函式中的錯誤——這類錯誤會交由全域 window 錯誤處理函式處理。省略 `fallback` 即可使用內建的錯誤畫面（在開發模式下會包含堆疊詳細資訊）。

請將路由邊界置於 outlet 外圍，並將持續性的編輯器保留在邊界之外。若新的 `resetKeys` 值導致錯誤發生，邊界會顯示一次後備畫面。後續鍵值再度變更時，才會重設已顯示的後備畫面。這可避免在同一次更新期間重複嘗試失敗的路由。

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

提供線性與環形變體，並支援確定（determinate）與不確定（indeterminate）模式。（未匯出單一的 `<Progress>` 元件——請挑選具體所需的元件。）

`CountdownRing` 是針對**截止時間**（`Date` 或 ISO 字串）進行倒數，而非針對一段持續時間：即使元件重新掛載或分頁移至背景執行，它仍能維持正確計時，而一般持續時間計時器在這兩種情況下皆容易出錯。`totalMs` 僅作為填滿比例的分母——省略此屬性時，圓環將從滿格開始倒數。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接收 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同漲跌方向一起呈現）、`icon`、`color`、`subtitle` 和 `loading`。它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 是有效的屬性（繼承自 `Card`）——但它是*卡片標頭*，而非統計數字。如果為方塊傳入 `title` 與 `total`，只會呈現出標頭與下方空白的統計區域，這也是為什麼傳錯屬性組合時乍看之下不會覺得版面壞掉。在窄幅容器中，`StatCard` 會使用行內容器查詢（`containerType: 'inline-size'`，提供 `icon` 時則加上 `containIntrinsicInlineSize: '12rem'`）：文字欄位會乾淨地換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架（loading skeleton）的寬度上限為 `maxWidth: '100%'`，且裝飾性的 `icon` 包裝器（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）皆可透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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
| `src` | `string` | — | 圖片 URL；載入失敗或未提供時改為顯示姓名縮寫 |
| `name` | `string` | — | 用於姓名縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回機制具有**確定性**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，使用者在視覺上依然容易辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。若要在元素上覆蓋計數，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則會呈現獨立的狀態圓點：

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

`max` 會以 `+` 後綴限制顯示上限（`99+`）；`variant="dot"` 則會顯示不帶數字的純色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層的表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（從 `components/admin-filters` 重新匯出），它們額外提供篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動（config-driven）——請傳入 `columns` 與 `data`（它不是 MUI 風格的 `<TableRow>` / `<TableCell>` 組合方式）：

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

自 Prism 0.4.13 起，可在識別每筆記錄的欄位上設定 `rowHeader: true`。其儲存格會成為原生的列標題（row header），讓螢幕閱讀器在朗讀其他欄位的數值時，也能辨識出該筆記錄。此元件也支援 `selectable`、`sortable`、`paginated` 與 `loading` 屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可鍵盤聚焦的 `TableViewport`，並提供可本地化的 `scrollLabel`。分頁控制項維持在捲動區域之外，並會依據容器寬度自動調整；`maxHeight` 則限制資料列的顯示高度。固定標頭（sticky header）儲存格使用不透明的主題表面色彩。帶有 `onRowClick` 的資料列在本身處於聚焦狀態時可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 來維持欄位的可讀性。`AdminDataTable` 接受表格層級的 `minWidth` 以及個別欄位的 `ColumnDef.minWidth`。若要自訂組合 MUI 表格，可直接重複使用相同的檢視區域：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項保留在 `TableViewport` 之外。它僅負責提供捲動區域，而非列資料、排序或第二套分頁實作。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh-tw" />

內建主題感知預設值的 ApexCharts 封裝元件。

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

`useChart` 會將你的覆寫設定合併至 Prism 主題的預設值（色彩、格線、提示框、字型）。請務必透過它來設定，而非直接傳入原始的 ApexCharts 選項——這樣才能維持一致的主題風格。

獨立的 `components/chart` 進入點可將圖表排除在應用程式的主元件彙整檔（barrel）之外。繪圖函式庫會延遲載入。指定數值高度可在載入期間預留圖表空間；此包裝器也能在 flex/grid 工作區中正確縮放。提示框與圖例會繼承作用中的主題，包含自訂的 CSS 變數前綴。當系統啟用 `prefers-reduced-motion` 時，即使呼叫端啟用了動畫，也會一律停用。

對於維運時間序列圖表，請使用直線、明確的單位以及本地／UTC 時間標籤。`{ x, y: null }` 代表遺漏的取樣點；請勿以零取代或將長間隔直接連線。請提供無障礙名稱（`role="img"`、`aria-label`），並在精確數值相當重要時提供表格替代呈現方式。選取控制項應為圖表圖片外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 型別——請改用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是透過 **children** 傳入（而非 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode`（投影片內容） | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟狀態與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（它接收 `slides` 陣列）。此元件沒有 `controller` 屬性：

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

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本地 GeoJSON 圖層上選取點位、平移地圖或清除選取。此範例使用隨附的地圖 worker 與專屬資料運作。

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

額外提供：透過 `ratio` 建立固定長寬比容器（避免版面位移）、發生錯誤時的退回機制（`fallbackSrc` URL 或 `fallback` ReactNode）、預設啟用延遲載入（可透過 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱為 `ratio`——而非 `aspectRatio`。）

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依據 `postCount` 等比例調整標籤大小。設定 `variant="list"` 則會改為呈現排序清單。`onTagClick` 會接收完整的標籤物件。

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
| `activeLast` | `boolean` | `false` | 讓最後一個麵包屑保持可點擊 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）可讓麵包屑連結維持在用戶端導覽。請為上層項目提供實際的目的地路徑，而目前頁面則不設定 `href`。目前頁面會透過 `aria-current="page"` 宣告。本站點已包含 Prism 修正，可在水合完成前確保兩個層級在目前主題下皆清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 控制開啟與錨點狀態。沒有 `<MenuItem>` 或 `<MenuDivider>` 子元件：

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
另亦匯出 `<ContextMenu>` 變體供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於具備深層導覽架構網站的多欄式下拉選單。此元件採用設定驅動——請傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

適用於導覽中樞的精簡卡片元件。`<NavCard>` 透過 `to` + `linkComponent` 進行導覽（而非 `href`）；`icon` 的型別為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非使用固定的 `columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件，您也可以獨立使用它：

由 `data` 屬性驅動——為一個區段陣列，每個區段包含可選的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定版面配置方向的變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端載入進度條——於路由切換期間顯示。請將來自路由器的目前 `pathname`（以及可選的 `search`）傳入；當這些值變更時，進度條即會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動——請傳入 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可切換為側邊垂直步驟條。`StepperActions` + `useStepper` 涵蓋下一步／上一步／重設的狀態串接。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或是組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立分頁列並渲染目前啟用的項目。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理目前啟用值的狀態時，`useTabs` hook 可為您處理狀態管理。

非受控分頁會自動選取一個已啟用的項目。若所有項目皆已停用，則不會有任何啟用中的面板。針對唯讀預覽或等待水合的檢視畫面，請將選取狀態保存在受控的 `value` 與 `onChange` 狀態中。當 `disabled` 阻止輸入時，已選取的內容仍可正常閱讀；之後重新啟用分頁時，該選取狀態也會獲得保留。

若要支援個別可關閉的分頁，請在各項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該分頁的一部分，且當該分頁取得焦點時，按下 **Delete** 鍵會發出關閉請求。點擊關閉按鈕不會選取未啟用的分頁。`closeDisabled` 可暫停關閉功能，同時保留選取功能；`closeLabel` 則用於提供在地化的無障礙名稱。上述選項同樣適用於 `TabPanel` 子元件。關閉僅為一項請求：確認與移除操作，以及受控模式下的選取切換，皆由呼叫端負責管理。移除後焦點會移至下一個可用的分頁；若關閉的是最後一個分頁，則會移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至新增分頁控制項或其他合理的下一個操作項目。預設情況下，分頁仍為不可關閉。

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

請使用 `<ScrollSpyProvider>` 包裹內容，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取可視區域內的區段（`activeId`）來驅動您自己的導覽元件。沒有整合式的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於可視範圍內的區段。此元件用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端——請傳入來自路由器的目前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件用於在導覽時重設捲動位置——它並非浮動的「回到頂端」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動樣式設計。在使用精確指標裝置時，捲軸滑塊在閒置狀態下為透明，並於滑鼠懸停於容器或容器內取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠（scrollport）的尺寸。觸控輸入與強制色彩（forced-colors）模式會保留原生控制項的可見性與可發現性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓捲軸滑塊持續顯示。`hideScrollbar` 仍可明確隱藏捲軸，同時保留捲動功能。共用的 CSS 基準樣式會為巢狀溢位區域提供相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是一個整合 react-hook-form 的輸入元件**命名空間** —
您使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，
而非單一的多型 `<Field>` 元素。每個欄位會依 `name` 從外層的
react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位都擴充了 MUI 的 `TextField` 屬性，並加上以下屬性：

| 屬性 | 型別 | 備註 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您將表單包裹在 [`<SchemaProvider>`](./forms.md) 中時，Zod
結構描述訊息會自動傳入各欄位（支援 i18n）；`rules`
則可針對個別欄位覆寫驗證規則。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（非 HTML 表單的 `<label>`）。可使用
`color` + `variant` 來建立狀態膠囊；`StatusLabel` 與
`BooleanLabel` 為內建預設樣式：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。變體包含
`soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤
會針對其半透明填色疊加在主題紙張表面（paper surface）後的合成色彩來計算對比度，
而非僅以紙張顏色單獨計算。它會選擇小字體對比度至少達 4.5:1 的色階，
必要時使用 Prism 的擴展色階比例。這也能妥善處理具備反轉深色模式色階角色的預設樣式。
Inverted 標籤則以白色表面作為對比基準。

色彩仍繫結至主題的 CSS 變數與自訂前綴。若一般 MUI
調色盤沒有合適的色階，或是僅能由瀏覽器解析的品牌色彩，
則會退回使用語意文字色。可透過 `sx` 覆寫外觀；
更改表面或文字色彩時，請務必檢查最終的對比度。請在色彩之外保留文字狀態說明，
並在縮放的視覺化元件中使用清晰易讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

具備清除按鈕與防抖動（debounce）功能的搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入指定毫秒數後觸發
（接收原始字串）— 省去您在每個呼叫端自行接線 `useDebounce` 的麻煩。
內建清除按鈕。`aria-label` 可獨立於 placeholder 之外命名該輸入框；
`clearTooltip` 則用於命名清除按鈕。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話方塊 —
將該 hook 的回傳值展開傳入即可（日期皆為 Day.js 值）：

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

`variant` 為 `'input'`（預設）或 `'calendar'`；傳入
`translations` 即可在地化對話方塊內容。另外也匯出了 `<DateRangeInput>`
（雙欄位行內表單元件）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於輸入「持續時間」（例如 TTL、逾時時間）。其值為**以秒為單位**的時間長度
（`null` 代表永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels`
即可在地化時間單位字串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

支援國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含內建資源檔** —
由使用端自行提供 `options` 清單（並可選擇性提供 `getFlagSrc` 解析器）；
Prism 不會打包任何國家資料：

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

基於 TipTap 的富文本編輯器與唯讀轉譯器。`toolbar` 屬性接受**預設模式**
（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）
或明確的 `{ items: [...] }` 設定物件 — 而非單純的陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；請在宿主端針對高成本的持久化或預覽作業進行防抖動處理，而非延遲權威性的草稿狀態。

儲存格式為 TipTap 的 JSON 文件 — 可在編輯與檢視模式間攜帶、
可建立全文檢索索引，且比原始 HTML 更安全。
（轉譯器的匯出名稱為 `TipTapRenderer` — 請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。
若內容包含語法高亮的程式碼，請在應用程式進入點匯入一次樣式表。
轉譯器會根據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

屬性：`content`、`compact`、`className`、`sx`、
`markdownComponents` 與 `routerLinkComponent`（傳入具備路由感知能力的
`Link`，即可讓內部連結維持在用戶端導覽）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` + 平台的 meta 鍵）
自行管理開啟狀態 — 只需傳入 `actions` 即可：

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。
支援依 title + keywords 進行模糊比對；可使用方向鍵 + Enter 操作；按 Esc 關閉。
傳入 `open` / `onOpenChange` 即可切換為受控模式。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

管理後台表格上方的篩選工具列 — 支援 `search`、`select`、
`multi-select`、`date-range`、`boolean`、`number-range` 等篩選器類型。
狀態採集中式管理：宣告 `filters`（`FilterConfig[]`），維護單一的 `values` 物件，
並透過單一 `onChange` 更新：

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

每個篩選器的結構為 `{ key, type, label, options?, … }`。此模組同時匯出
`AdminDataTable`、`StatusChip` 與 `AmountCell`，供管理後台表格介面使用。
（並沒有匯出 `<AdminFilters>`，也未內建「儲存為檢視」功能。）
控制項會在可用寬度內自動換行。`search` 篩選器會伸展以填滿剩餘空間；
select 與 range 控制項則會在溢位前縮小。每個工具列請使用一個防抖動搜尋欄位。

日期區間會儲存為 `<key>From` 與 `<key>To`；數值區間會儲存為 `<key>Min` 與
`<key>Max`。更新日期區間會在單一次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選器值。
在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與
`dateRangePickerTranslations` 即可在地化 `date-range` 輸入框與行事曆彈出視窗；
在個別 `date-range` 項目上設定 `placeholder` 會覆寫共用的日期區間 placeholder。
部分填寫的區間（包含數值 0）皆視為有效啟用中，並可重設。
`onReset` 可讓宿主端還原自訂的預設值。

## 版面與公用程式 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板 — 支援左、右、上、下四個方向：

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

左右錨點請使用 `width`，上下錨點請使用 `height`
（沒有預設的 `size` 屬性）。可透過 `variant` 屬性設定變體：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` — 推擠頁面內容
- `permanent` — 永遠顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（一致的區塊 `gap`，以及選用的 `fill`）。
它**不會**轉譯標題／麵包屑頁首 — 請在其上方自行組合 `<Breadcrumbs>` + 標題，
或搭配版面元件使用。麵包屑請使用獨立的 `<Breadcrumbs>` 元件（見上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 顯示頁面導覽，並使用 `DocSectionNav` 顯示目前頁面內的標題導覽。
請為每個頁面提供穩定的 ID 與 `href`，使其能在新分頁中開啟。
將目前頁面 ID 傳入 `activeId`。若某個章節僅用於分組主題，
請提供其 `children` 並省略 `href`。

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

在靜態 Lumen 版面中，`DocSidebar` 會自動註冊目前頁面的初始化程式。
自訂索引也可使用相同的行為。請將其根節點置於可捲動的 `nav` 或 `aside` **內部**。
並在伺服端與用戶端使用穩定的標題及第一個項目 ID。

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

Lumen 每份文件會收集一個初始化程式。它會尊重鍵盤焦點、
側邊欄內的片段目標（fragment targets）以及讀者的手動捲動位置。
當沒有收集轉譯器或功能停用時，伺服端 hook 會回傳空物件。
在停用指令碼的情況下，目前連結仍會維持標記狀態且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（沒有
`<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple`
即可允許同時展開多個面板：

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

項目結構：`{ id, title, subtitle?, content, icon?, disabled? }`。
另外也匯出了 `<SimpleAccordion>` 便利包裝元件。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder` — 一個帶有動態漸層邊框的 `Box` —
以及 `MotionLazy`，一個延遲載入 framer-motion 功能的提供者
（沒有通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

行內載入 SVG 並透過 CSS 遮罩套用色彩（預設使用 `currentColor` —
可傳入任何 CSS 色彩，例如透過 `sx` 傳入主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須為不同顏色匯出多份圖示檔案即可為圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（主題模式、版面配置、色彩預設集）。
將應用程式包裹在 `<SettingsProvider>` 中，掛載一次 `<SettingsDrawer>`，
並透過 `useSettingsDrawer` hook 開啟它 — 沒有提供同時帶有
`open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的
`useSettingsStore`）提供支援，並持久化至 localStorage。

### 變更紀錄 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

轉譯變更項目動態消息（沒有單一的 `<Changelog>` 元件 —
請以 `<ChangelogEntry>` 子元件組合 `<ChangelogTimeline>`）：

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

## 無障礙設計 — 跨元件目錄 {#accessibility--across-the-catalog}

每個互動式元件皆具備：

- **焦點管理** — 在強制回應視窗／抽屜中使用 `useFocusTrap`，
  關閉時則使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 選單、分頁、步驟器、指令面板、燈箱皆具備完整支援。
- **ARIA 角色** — 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 為純圖示按鈕與狀態指示器提供 `srOnly` 樣式輔助工具、
  `SkipLink` 及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **動態效果減量** — 動畫皆會遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／下拉選單繼承了 MUI v9 的無障礙設計基礎，
開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準的 `ref` 屬性公開其底層 DOM 元素。
React 19 會直接透過 props 傳遞 `ref` — **不需要**額外包覆 `forwardRef`，
使用端呼叫處也不需要使用 `React.forwardRef`。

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

會公開命令式控制代碼（imperative handle）的元件，會在它們的 props 介面上透過
`ref?: Ref<HandleType>` 欄位附加控制代碼型別 —
呼叫端的開發體驗完全一致，使用端也無需撰寫繁瑣的 `useImperativeHandle` 樣板程式碼。

## MUI v9 插槽屬性 {#mui-v9-slot-props}

對於支援插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告——請在編輯各個使用處時逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

下列控制項請使用元件整合匯出（barrel）。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目由 `@omnitron-dev/prism/components` 匯出，但先前未在此列出。此處以它們的實際簽章呈現，而非自行編造範例——先前缺少的僅是說明它們確實存在。

### 列表與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基於 `@tanstack/react-virtual` 的視窗化列表。會在資料列掛載時量測高度，因此**支援可變高度**，且單一資料列展開時不會破壞捲動行為。`getKey` 必須保持穩定——它是重新排序時用來維持識別的依據。當父層沒有高度限制時（例如在 Dialog 內部），請設定 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹在網格儲存格中 |
| `ContentRoot` | 樣式化的 `div` | 內容算繪器用來繪製內容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 具備可選精簡側欄的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `Markdown` | `{ children, className, … }` | 內容頁面所使用的 Markdown 算繪器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集中顯示單一表情符號，無需載入選擇器的資料集 |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當來源載入失敗時會退回顯示預設圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於內容流中而非頁面邊緣的提示訊息。關於表單錯誤處理原則，請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴 Provider 的 Snackbar——適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | `usePopover()` 所搭配使用的彈出視窗 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 圖例列，可獨立於圖表之外使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏（Skeleton） |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 為導覽 API，已於上方說明。組成這些元件的基礎組件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——亦一併匯出，以便專案在四種預設樣式無法滿足時建置自訂導覽結構。僅在此情況下才應使用這些組件；預設元件已內建完整的無障礙行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 有各自專屬的頁面：[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 提供了保留原始碼的 Markdown → 強型別文件 → React 處理管線。只需匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊（admonitions）、分頁（tabs）、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學公式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼區塊，已註冊的小工具則使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼區塊。`:::note`、`:::warning` 與嵌套 `:::tab{label="..."}` 的 `:::tabs` 均採用指令語法（directive syntax）。自訂小工具是一般由宿主端持有的 React 元件，並具備明確的版本化屬性驗證。文件原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個處理程序共用的狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設情況下仍支援既有的全域註冊項目，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持靜態（inert），並附上原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用 trust 且具備展開次數與大小限制的環境下執行。Mermaid 原始碼無法更改算繪器設定；算繪出的 SVG 會經過淨化處理並以隔離的 SVG 影像呈現，在保留版面樣式的同時不會將文件控制的 CSS 插入頁面。互動元素與連結皆會被移除；瀏覽器的影像邊界會停用腳本執行與外部資源載入。佈景主題變更會被序列化處理。圖表最多會以其原始寬度置中顯示，並在窄螢幕上先縮小至 75% 後才啟用水平捲動；自訂算繪器可重用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當算繪使用明確 `{#id}` 標題錨點與命名空間片段連結的內容時，請傳入 `sourceProfile="docusaurus"`。若要算繪不受信任或私密訊息，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時僅以文字顯示圖片說明。原始碼／AST／區塊／邊緣的數量限制僅約束可接受的輸入規模，**而非執行時間**：Mermaid 仍在瀏覽器主執行緒上運行。宿主端持有的小工具必須自行遵守宿主端的無障礙、資源、網路與權限政策。此算繪器僅負責呈現內容，不提供證明檢查或特定領域的證明語意。不可變修訂版本識別、摘要驗證、授權與發布均由宿主端負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

這是一個以區塊為導向的科學編輯器，使用 Tiptap/ProseMirror，並遵循與 `ResearchDocument` 相同的 Markdown、數學公式、圖表及小工具契約。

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

`initialSource` 刻意設計為僅作初始值使用，而非隨每次按鍵受控更新的字串。載入其他修訂版本或明確解決衝突時，請替換 React 的 `key`。`onChange` 會同步接收不可變的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；儲存作業無需等待防抖（debounce）更新。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突處理與協作功能均由宿主端負責。

| 屬性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照（Transaction snapshot）；請將最新快照保存在 ref 中，以避免整個應用程式重新算繪。 |
| `ref` | 提供 `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，受研究解析器全域上限約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端額外提供的 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 是否顯示單一上下文區塊邊欄（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 與佈景主題相容的外觀自訂屬性。 |

在空白段落中輸入 `/` 可開啟插入面板。標題、列表、工作清單、程式碼、行內方程式與純 GFM 表格皆具有可編輯的結構。區塊方程式、圖表、已註冊小工具與不支援的語法會保留原始碼作為不可分割的原子區塊，並提供科學預覽與原始碼對話框。上下文邊欄（contextual gutter）會在滑鼠懸停或選取的區塊旁提供插入按鈕與區塊選單。拖曳握把可重新排序；在觸控裝置上則可使用選單操作。Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易，會拒絕過時的識別碼，並在段落移動後保留游標位置。每個獨立的區塊操作都是單獨的復原（undo）步驟，與相鄰的文字輸入分開。`blockMenu` 與 `dragBlock` 標籤可進行在地化。整份文件只會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯均為明確操作。切換至 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄與超出預算的操作會被拒絕，而不會被靜默展平或截斷。

未觸動的區塊會保留原始的行尾符號與語法。已編輯且受支援的區塊會以 Markdown 跳脫規則進行序列化。這**並非**保證每次編輯後都能精確保留每個位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子節點、不透明的科學原始碼與受支援的格式會被保留。參考樣式連結、對齊表格與未知語法結構會保留為原始碼區塊，而不會被破壞性地近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式的模型中保存不可變的版本識別碼與原始碼定位資訊。

科學預覽會在接近可視區域時啟用。React 不會針對每次交易重新算繪父層文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵進行快取。序列化與結構驗證的開銷仍與文件大小成正比，且 React 節點檢視亦會產生一定開銷。請將瀏覽器輸入延遲與解析或序列化分開量測；本元件不保證常數時間的編輯效能，亦不保證支援任意大小的文件。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於具型別知識關聯的可設定 React Flow 畫布。資料模型獨立於 React Flow 節點座標。關聯是一個一級節點，具有有序且具名的輸入與輸出出現項目；它不會被扁平化為互不相關的成對邊線。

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

此元件不會驗證關聯的語意性質。由宿主應用程式決定該關聯代表引用、假設、推導或其他關係。系統會保留在不同角色中重複出現的參與者，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參照。實體與關聯 ID 各自擁有獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體加上關聯節點數量上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標變更；並非語意圖形的變更。 |
| `renderDetails` | 用於顯示所選物件的宿主檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋的索引與圖譜共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 在地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方案。受限鄰域僅在包含所有端點的情況下才會納入關聯。UI 會明確回報被省略的關聯。大型圖譜會從索引開始，讓使用者從中選擇一個鄰域；該檢視中未顯示的邊線並不代表不存在該關聯。請僅傳入已授權的資料：此顯示預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設網格是決定性的初始版面配置，而非因果排序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用同一個量測配置圖層。每個有序出現項目皆會保留其完整文字與識別身分，包含重複出現的參與者。Prism 會量測已算繪的標籤方塊、將過長的角色文字自動換行，並將方塊配置在避開其他標籤與節點的位置。偏移的標籤會有虛線導引線連回其所屬路徑的中點。此配置結果對已量測的幾何形狀而言是決定性的；它並不保證全域最佳的精簡版面，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對同一組世界座標幾何進行變換。縮放至適合畫面控制項會將超出節點邊界的標籤一併納入；後續編輯則會保留使用者的視埠狀態。所有納入的邊線都會維持掛載，因此視埠裁切不會靜默捨棄角色或改變其配置。`visibleBudget` 仍會限制納入的關聯投影數量。選取一條連線即可檢視其關聯與完整的有序連接埠清單；可搜尋的索引依然作為鍵盤操作的替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸自現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供現成的區塊體驗；Lexical 提供另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合介面契約。對於此工作負載而言，沒有任何一套能自動取得效能優勢。我們所選的方案能將 Prism 由宿主擁有的 MUI 設計、Markdown 保留機制與科學算繪整合在單一契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了實作依據。

可檢視的互動式關聯圖採用 React Flow 實作。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)指導了穩定節點元件、記憶化（memoized）投影與受限檢視的設計。在實際量測資料規模後，如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器仍可作為宿主層級的彙總概覽替代選項。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件皆支援由應用程式自行定義的標籤、資料、原則與擴充功能註冊表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建立在開放原始碼 Tiptap/ProseMirror 核心之上的獨立實作介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格並非儲存格式或證明模型。即時協作、持久化的區塊識別碼、離線草稿、特定領域的語意指令與證明檢查皆需要明確的宿主通訊協定，並不因具備區塊控制項而自動隱含。瀏覽器驗收測試套件涵蓋了實際拖曳、鍵盤移動、窄螢幕深色版面、無障礙功能以及精確的序列化原始碼快照。另有一個獨立的 2000 個區塊輸入測試範例記錄了從 beforeinput 到動畫影格的時間；這些僅為本機診斷量測數據，並非實地 INP 指標，也不代表最快編輯器的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件 / 輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入以將載入範圍限制在特定路由內） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具備焦點保留機制的無障礙不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `<Rail>` | `@omnitron-dev/prism/components` | 支援 CSS 捲動貼齊的水平項目軌道，具備響應式 `itemWidth` 與感應懸停的捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具備地區設定感知的倒數狀態標籤，依序於 `later` → `soon` → `urgent` → `overdue` 之間轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可收合的 `tile`/`banner`/`compact` 版位插槽，具備維持版面配置的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助函式 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發器與堆疊框架解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 劇透遮罩外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專屬的套件進入點匯入其元件。已發佈的建置產物中，每個進入點都包含 JavaScript 與型別宣告檔案，因此應用程式可以使用導覽、意見回饋與資料表格功能，而無需載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`（另為 `chart`、`content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 提供專屬的 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core` 來取得 `PrismProvider` 及其核心 hooks、使用 `@omnitron-dev/prism/ui` 來取得輕量級 MUI v9 基本元件與 `PrismDatePicker`、使用 `@omnitron-dev/prism/layouts` 來進行版面組合、使用 `@omnitron-dev/prism/state` 來取得狀態儲存（stores），並使用 `@omnitron-dev/prism/netron` 來取得 RPC 與驗證守衛（auth guards）。根層級的桶狀匯出仍維持相容，但選擇性匯入能讓使用端更精確地控制其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件組成的全頁面複合元件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React hooks
- [佈景主題](./theme.md) — 色彩、字體排版、深色模式
