---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的元件參考指南。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例，並開啟 **原始碼（Source code）** 檢視 TypeScript 程式碼。
即使停用 JavaScript，這份參考文件仍然可以瀏覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集使用者輸入 | [表單](#input--form) |
| 安排頁面配置 | [版面配置工具](#layout--utility) 或 [頁面版面配置](./layouts.md) |
| 組合文件工作區 | [文件版面配置](#doclayout) 或 [研究工作區](./research.md) |

使用[區塊](./blocks.md)來建立完整的畫面區段。
在整合元件前，請先查看[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例起始為有效狀態。選取 **顯示驗證錯誤（Show validation error）** 以檢視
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

| Prop | 類型 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與顏色 |
| `title` | `ReactNode` | — | 粗體起始行 |
| `onClose` | `() => void` | — | 顯示關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生決定） | 覆寫（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是用於**行內（inline）**表單錯誤的標準介面——toast/snackbar 僅保留給短暫的背景事件使用。其預設為 `severity="error"`；請將訊息作為
**children** 傳入（沒有 `error` prop）。與
`react-hook-form` 搭配使用：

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

當有新版本建置送達時，請保持編輯器處於掛載狀態。每個應用程式建立一個監控器，並將其通知渲染在路由器上方。讀取器屬於您的應用程式本身。在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，而 HTML 中包含相符的 `<meta name="build">`：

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

上方的讀取器僅比較建置 ID。進行維護時，請使用明確授權或結束暫停的可信狀態端點。在啟用阻斷式回應之前，請先決定每個狀態的顯示方式。

| 快照（Snapshot） | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 同時也是第一次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選用的 `checkAt`（Epoch 毫秒）會要求再次讀取。到達該時間點不會啟動暫停。 |
| `holding` | 包含必填 `title` 的互動視窗 | 已驗證的狀態，或在經過驗證的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 暫停期間讀取失敗或失去連線。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供動作的非阻斷式通知 | 偵測到不同的建置版本或 Vite 預載錯誤。單憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨其元件啟動並釋放觀察者。預設間隔為一般情況 60 秒、受阻斷時 5 秒。讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在返回時再次檢查。單憑讀取失敗無法清除暫停狀態。請將表單保持掛載於互動視窗後方。按下 Escape 或點擊背景遮罩皆無法關閉它。此監控器永遠不會重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監控器，而不引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它匯出與 `@omnitron-dev/prism/components/alert` 完全相同的工廠函式，同時將 `useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點中。
參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，這是 Console 與協作研究工作區所使用的鍵盤無障礙通知對話框。開啟對話框永遠不會自動將項目標記為已讀；宿主應用程式需提供經授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選用的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主——在呼叫 `useSnackbar()` 之前，請先用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包覆您的應用程式：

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

| Prop | 類型 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` 也公開了 `success` / `error` / `warning` / `info` / `close` 捷徑方法。請在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控元件——請傳遞 `open` / `onClose` / `onConfirm`（沒有 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 以在解析期間顯示載入轉圈圖示。同時也匯出了 `<DeleteDialog>` 預設元件。

針對在捲動檢視佐證資料時仍須保持標題與決策按鈕可見的長篇營運審查，`@omnitron-dev/prism/components/confirm-dialog` 亦匯出 `<ReviewDialog>`：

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

當審查無法安全關閉時請省略 `onClose`；關閉後焦點會透過 `useOverlayFocusReturn` 返回至觸發元素。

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

整合 Prism 佈景主題的標準 MUI 工具提示。請包覆單一子元素（而非 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條——典型用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 渲染，或透過 `slots.progress` / `slotProps.progress` 覆寫進度指示器。同時也匯出了 `SplashScreen`（品牌全螢幕）與 `Spinner`（行內）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間的動畫佔位元件。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包覆了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。針對複合式佔位元件，請使用專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建的具名插圖）。`icon` 會渲染在圓形彩色容器內；`illustration` 則會按原樣渲染。`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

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

捕捉同步渲染錯誤。不會捕捉非同步或事件處理函式的錯誤——那些錯誤會經由全域 window 錯誤處理程式處理。省略 `fallback` 即可使用內建的錯誤畫面（包含開發模式堆疊詳細資訊）。

請在路由 outlet 周圍放置路由邊界，並將持續性編輯器保留在其外部。若新的 `resetKeys` 值導致失敗，邊界會顯示一次 fallback。後續索引鍵的變更將會重設已經顯示的 fallback。這能防止在同一次更新期間重試失敗的路由。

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

線性與圓形變體；支援確定進度與不確定進度模式。（沒有單一的 `<Progress>` 匯出——請選擇具體的元件。）

`CountdownRing` 是倒數至特定的**截止時間**（`Date` 或 ISO 字串），而非計算持續時間：它能在重新掛載或分頁切至背景時維持準確，這兩種情況是一般計時器容易出錯的地方。`totalMs` 僅作為填滿比例的分母——省略它時圓環會從全滿開始。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接收 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同漲跌方向一起渲染）、`icon`、`color`、`subtitle` 與 `loading`。它擴充自 `Omit<CardProps, 'children'>`，因此 `title` 是一個合法的屬性（繼承自 `Card`），但它是*卡片標頭*，而非統計數據。若只給定 `title` 與 `total`，圖塊會渲染出一個標頭並在下方留出空白的統計區域，這也是為什麼誤用這組屬性時乍看之下不會顯得版面壞掉。在窄容器中，`StatCard` 會使用行內容器查詢（提供 `icon` 時為 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文字欄會自然換行（`minWidth: 0`、`overflowWrap: 'anywhere'`）、載入骨架的寬度上限為 `maxWidth: '100%'`，且裝飾用的 `icon` 包裝層（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）都會直接透傳。此外也一併匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 圖片 URL；失敗時退回顯示姓名縮寫 |
| `name` | `string` | — | 用於姓名縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

此退回機制具有**確定性**——相同的名稱永遠會產生相同的顏色與姓名縮寫，讓使用者即使沒有頭像照片也能在視覺上被清楚辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。若要顯示計數覆蓋層，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則用來渲染獨立的狀態圓點：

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

`max` 會限制顯示數值的上限並加上 `+` 後綴（`99+`）；`variant="dot"` 則顯示不帶數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層表格元件。對於多數應用程式的表格，建議優先使用
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或
`<AdminDataTable>`（從 `components/admin-filters` 重新匯出），
它們額外提供篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動——只需傳入 `columns` 與 `data`（而非
MUI 風格的 `<TableRow>` / `<TableCell>` 組合方式）：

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

自 Prism 0.4.13 起，請在識別每筆記錄的欄位上設定 `rowHeader: true`。其儲存格會成為原生的列標題，讓螢幕閱讀器在讀取其他欄位的量測值時也能識別該筆記錄。此元件亦支援 `selectable`、`sortable`、`paginated` 與 `loading` 屬性（詳見 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可鍵盤聚焦的 `TableViewport`，並支援可本地化的 `scrollLabel`。分頁元件維持在捲動區域之外，並會依容器寬度自動調適；`maxHeight` 則用來限制資料列的高度。黏性表頭儲存格使用不透明的主題表面底色。帶有 `onRowClick` 的資料列在該列本身取得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 來確保欄位具備良好可讀性。`AdminDataTable` 支援為表格設定 `minWidth`，以及為個別欄位設定 `ColumnDef.minWidth`。若要自組 MUI 表格，可直接重複使用相同的檢視區元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁維持在 `TableViewport` 之外。它僅提供捲動區域，不負責資料列、排序或另一套分頁實作。

對於共用範圍的數值比較——當螢幕閱讀器使用者與一般視覺讀者除了視覺標記外還需要精確數值時——`@omnitron-dev/prism/components/table`（亦從 `@omnitron-dev/prism/components` 與套件根目錄重新匯出）匯出了 `ComparisonScale`（以及 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會渲染一個帶有列標題的原生 `<table>`、裝飾性的 SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列使用四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會渲染於範圍起點，`null` 會渲染 `missingLabel`（預設為 `'—'`）且不顯示標記；無效的上下界、重複的 ID、不支援的形狀或超出範圍的數值皆會拋出 `RangeError`。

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

`useChart` 會將您的覆寫設定合併進 Prism 主題預設值中（顏色、格線、提示框、字體）。請務必透過它來設定，而非直接傳入原始 ApexCharts 選項——這樣才能維持主題一致性。

獨立的 `components/chart` 進入點可避免將圖表打包進應用程式的主元件 barrel 中。繪圖函式庫採延遲載入。數值型高度會在載入期間預留圖表空間；包裝層可在 flex/grid 工作區內縮放。提示框與圖例會繼承作用中的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會將其停用。

對於維運時間序列圖表，請使用直線、明確單位以及本地／UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層的 `number[]` 則保留為圓餅圖／甜甜圈圖的純數值陣列）。遺漏樣本請使用 `null`（`y: null`）；切勿以零替代或將長段空白連線。當精確數值很重要時，請提供無障礙名稱（`role="img"`、`aria-label`）與表格替代方案。選取控制項應為圖表影像外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動換行較長的標籤。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 型別——請使用 `bar`。）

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
| `children` | `ReactNode`（投影片） | — |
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

使用 `useLightbox` 驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（其接收 `slides` 陣列）。此元件沒有 `controller` 屬性：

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

在本機 GeoJSON 圖層上選取點位、平移地圖或清除選取。此範例使用隨附打包的地圖 worker 與其內建資料執行。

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

新增功能包括：透過 `ratio` 提供的長寬比容器（避免版面配置位移）、錯誤時的退回顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、預設延遲載入（可用 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱為 `ratio`，而非 `aspectRatio`。）來源屬性更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）會推進內部的渲染世代，同步重新掛載底層的 `<img>` 並忽略已被取代請求的過時 `onLoad`/`onError` 回呼，避免在快速 `A → B → A` 切換過程中出現殘留舊像素閃爍。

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 的比例縮放標籤大小。`variant="list"` 則改為渲染排序清單。`onTagClick` 會接收完整的標籤物件。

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
| `activeLast` | `boolean` | `false` | 讓最後一項麵包屑維持可點擊 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`），即可讓麵包屑連結維持用戶端導覽。請為上層項目提供實際的目的地，並讓目前頁面不要設定 `href`。目前頁面會透過 `aria-current="page"` 進行無障礙宣告。返回、麵包屑以及收合後的溢位連結皆強制具備至少 `24 × 24` px 的互動目標尺寸。本網站已包含 Prism 修正，確保在 hydration 之前兩個層級在目前主題下皆清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元素使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 管理開啟與錨點狀態。沒有 `<MenuItem>` 或 `<MenuDivider>` 子元件：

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

適用於具有深層導覽架構網站的多欄式下拉選單。採用設定驅動——傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動判斷），或明確使用 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定的 `columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即採用此元件，您也可以獨立使用：

由 `data` 屬性驅動——為一個區段陣列，每個區段可包含選用的 `subheader` 以及 `items` 陣列（啟用狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端載入進度條——於路由切換期間顯示。將來自路由器的目前 `pathname`（以及選用的 `search`）傳入其中，當這些值變更時進度條便會完成：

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

預設為水平方向；傳入 `orientation="vertical"` 可切換為側邊步驟條。`StepperActions` + `useStepper` 涵蓋下一步／上一步／重設的接線邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入 `{ value, label, content }` 構成的 `tabs` 陣列，或是組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立分頁列並轉譯目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理目前啟用值的狀態時，可使用 `useTabs` hook。

非受控分頁會自動選取一個已啟用的項目。若所有項目皆已停用，則不會有任何啟用的面板。對於唯讀預覽或等待 hydration 的檢視，請將選取狀態保留在受控的 `value` 與 `onChange` 狀態中。當 `disabled` 阻止輸入時，已選取的內容仍保持可讀；後續重新啟用分頁時也會保留該選取狀態。

若需要個別可關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示是該分頁的一部分，當分頁取得焦點時按下 **Delete** 鍵也會發出關閉請求。點擊關閉不會選取未啟用的分頁。`closeDisabled` 會暫停關閉功能但維持可選取；`closeLabel` 可提供在地化的無障礙名稱。相同的選項亦適用於 `TabPanel` 子元件。關閉屬於請求性質：由呼叫端負責確認與移除操作，以及在受控模式下的選取狀態更新。移除後焦點會移至下一個可用的分頁；若關閉的是最後一個分頁，則移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的後續操作。預設分頁仍為不可關閉。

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

使用 `<ScrollSpyProvider>` 包裹內容，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取可視區域內的區段（`activeId`）來驅動您自己的導覽列。沒有多合一的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於可視區域內的區段。此元件用於文件頁面。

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

提供跨瀏覽器的原生捲動樣式設定。在精細指標裝置上，捲動軸滑塊在閒置時為透明，並於滑鼠懸停容器或內部取得鍵盤焦點時顯示。顯示狀態不會改變捲動視埠的大小。觸控輸入與強制色彩模式則會保留原生控制項的可發現性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍可明確隱藏捲動條同時保留捲動功能。共用的 CSS 基準樣式會賦予巢狀溢位區域相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合 react-hook-form 的輸入元件**命名空間**——你會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位會依 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

可用成員包含 `Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位都繼承 MUI 的 `TextField` props，並額外提供：

| Prop | 型別 | 說明 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 單一欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你使用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod 結構描述訊息會自動傳入各欄位（支援 i18n）；`rules` 則可在單一欄位層級覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型狀態／分類標籤（並非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 呈現狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為內建預設元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立匯入進入點為 `@omnitron-dev/prism/components/label`。變體包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤會根據其半透明填充色疊加在主題紙張表面後的合成結果來量測對比度，而非僅依據紙張顏色本身。它們會選擇對比度至少達 4.5:1 的色階以確保小字清晰可讀，必要時會使用 Prism 擴充的色調比例。這同時也涵蓋了具備反轉深色模式色調角色的預設樣式。`inverted` 標籤則使用其白色表面作為對比基準。

色彩會維持與主題的 CSS 變數及自訂前綴綁定。對於缺乏合適色階的原生 MUI 調色盤，或僅能在瀏覽器中解析的品牌色，系統會退回使用語意文字色。可透過 `sx` 覆寫外觀樣式；變更表面或文字色彩時，請務必檢查最終對比度。除了顏色之外，也應保留文字狀態說明，並在縮放後的視覺化圖表中維持清晰可讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

具備清除按鈕與防抖（debounce）功能的搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入經過指定的毫秒數後觸發（並接收原始字串）——省去在每個呼叫點重複接線 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則為清除按鈕命名。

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

`variant` 可設為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可在地化對話框文字（包含用於按需載入 `@mui/x-date-pickers` 套件的 `loading`、`loadError` 與 `retry`；該套件會在對話框首次開啟時載入——載入期間 Escape 與 Cancel 仍保持可用，Apply 則會等待欄位載入並完成驗證，若載入失敗則會顯示帶有 Retry 控制項的 `role="alert"` 橫幅）。此外也匯出了 `<DateRangeInput>`（雙欄內嵌表單，按 Enter 或 Space 可開啟對話框，且即使在載入期間也會同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於輸入「持續時間」（例如 TTL、逾時時間）。數值以**秒**為單位（`null` 代表永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒）。傳入 `labels` 即可在地化單位字串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

支援國旗顯示與搜尋的 ISO 3166 國家下拉選單。它**不含任何靜態資源**——由使用端提供 `options` 清單（以及選用的 `getFlagSrc` 解析器）；Prism 本身不內建國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更事件皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀渲染器。`toolbar` prop 接受**預設集**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非單純的陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；請在宿主端針對耗時的持久化儲存或預覽進行防抖，而非對權威草稿本身防抖。已停用的工具列項目會將 `disabled` 直接轉發至 `ButtonBase`，使不可用的指令在 Tab 導覽時被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，因此空的復原堆疊絕不會停用重做功能。

若某個路由不需要語法高亮或編輯功能，可使用更小的套件匯入方式：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，可取得相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），且不會打包 lowlight 語法高亮文法或語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，可在不引入編輯器相依套件的情況下進行唯讀顯示。

儲存格式為 TipTap 的 JSON 文件——在編輯與檢視模式間具備可攜性、可建立全文檢索索引，且比原始 HTML 更安全。（渲染器匯出名稱為 `TipTapRenderer`——請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法高亮的程式碼，請在應用程式進入點匯入一次樣式表。渲染器會依據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（傳入支援路由的 `Link` 以維持內部連結的用戶端導覽）。

當渲染 Markdown 與經消毒的 HTML 而不需要語法高亮文法時，可從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（含 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"`，同時省略 `rehype-highlight`（`content-renderer` 中的 `Markdown` 則是在 `MarkdownView` 外層加上語法高亮）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 加上平台 Meta 鍵）自行管理開啟狀態——只需傳入 `actions` 即可：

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依 title 與 keywords 進行模糊比對；可使用方向鍵 + Enter 操作；按 Esc 關閉。若需受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中式管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 更新：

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

每個篩選項目結構為 `{ key, type, label, options?, … }`。此模組同時匯出用於管理表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或可單獨從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 匯入 `AdminDataTable`，以及從 `@omnitron-dev/prism/components/admin-filters/status-chip` 單獨匯入 `StatusChip`，以避免將完整的篩選工具列與圖示 barrel 打包進路由 chunk）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可在地化列選取核取方塊與選取狀態朗讀提示。（本模組並未匯出 `<AdminFilters>`，也沒有內建儲存為檢視的功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿剩餘空間；下拉選單與範圍控制項則會在發生溢位前先縮小寬度。每個工具列請使用單一個具防抖功能的搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可在地化 `date-range` 輸入框與行事曆彈出視窗；單一 `date-range` 項目上的 `placeholder` 會覆寫共用的日期範圍 placeholder。部分範圍（包含數值為零）皆視為啟用中的篩選條件並可重設。`onReset` 可讓宿主端還原其自身的預設值。

## 版面配置與公用元件 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板 — 支援左側、右側、頂部與底部：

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

左右定位請使用 `width`，上下定位請使用 `height`（無預設的 `size` prop）。可透過 `variant` prop 指定變體：
- `temporary`（預設）— 覆蓋於畫面上，點擊背景遮罩即關閉
- `persistent` — 推擠頁面內容
- `permanent` — 始終保持顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝容器（提供一致的區段 `gap`，並支援選用的 `fill`）。它**不會**算繪標題或麵包屑標頭 — 請在其上方組合 `<Breadcrumbs>` 與標題，或改用版面配置元件。若需使用麵包屑，請使用上方的獨立 `<Breadcrumbs>` 元件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 來顯示頁面清單，並使用 `DocSectionNav` 來顯示目前頁面內的標題。請為每個頁面提供穩定的 ID 與 `href`，以便能在新分頁中開啟，並將目前頁面的 ID 作為 `activeId` 傳入。若某個章節僅用於分組主題，請提供其 `children` 並省略 `href`。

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

在靜態 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可使用相同行為：請將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題及第一個項目 ID。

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

Lumen 會在每份文件中收集一個初始化函式，並兼顧鍵盤焦點、側邊欄內的片段目標以及讀者的手動捲動位置。若沒有收集算繪器或功能已停用，伺服器端的 hook 會回傳空物件。即使停用指令碼，目前的連結仍會保持標記狀態且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 即可允許同時展開多個面板：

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

項目結構為：`{ id, title, subtitle?, content, icon?, disabled? }`。另外也匯出了便利包裝元件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（具有動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的提供者；不存在通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

內嵌 SVG 並透過 CSS 遮罩套用顏色（預設使用 `currentColor` — 可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無需針對每種顏色分別匯出圖示複本即可替圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內設定抽屜（佈景主題模式、版面配置、配色預設）。請將應用程式包裝在 `<SettingsProvider>` 中，掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它 — 沒有具備 `open`/`onClose` props 的單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援，並會持久化儲存至 localStorage。

### 變更記錄 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

算繪變更動態消息（沒有單一的 `<Changelog>` 元件 — 請以 `<ChangelogEntry>` 子元件組合 `<ChangelogTimeline>`）：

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

## 無障礙性 — 涵蓋整個元件目錄 {#accessibility--across-the-catalog}

每個互動式元件皆具備：

- **焦點管理** — 在對話方塊與抽屜中使用 `useFocusTrap`，關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 針對選單、分頁、步驟導引器、命令面板與燈箱提供完整的鍵盤操作支援。
- **ARIA 角色** — 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助函式、`SkipLink` 以及適用於純圖示按鈕與狀態指示器的 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **減少動態效果** — 動畫會遵循 `prefers-reduced-motion` 設定。

按鈕、輸入框與下拉選單均繼承 MUI v9 的無障礙性基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 prism 元件都會透過標準的 `ref` prop 公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — 不需要額外層層包覆 `forwardRef` 包裝函式，呼叫端也不需要使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會在各自的 props 介面中透過 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端具備完全相同的操作體驗，且不需撰寫繁瑣的 `useImperativeHandle`。

## MUI v9 slot props {#mui-v9-slot-props}

對於支援插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），prism 會重新匯出 MUI v9 的 `slotProps` API。舊版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了維持向後相容性仍可使用，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各個呼叫端時逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

相同的遷移方式也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

下方控制項請使用元件匯總（barrel）匯入方式。[套件索引](../../reference/api-index.mdx)中列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出元件 {#also-exported}

以下元件皆由 `@omnitron-dev/prism/components` 匯出，但尚未在此處建立獨立條目。此處僅列出其實際簽章而非憑空編造範例，旨在補齊其存在與用法說明。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時進行量測，因此**支援可變高度**，且單列展開時不會破壞捲動位置。請保持 `getKey` 穩定並在重新排序時傳入新的 `items` 陣列，以確保快取的列量測資料在捲動及無關的父元件重新算繪後仍能保留。當父容器未限制高度時（例如在 Dialog 內），請設定 `maxHeight`（會套用 `contain: 'content'` 而非 `'strict'`，讓自動高度的可視區域維持可見）。`onEndReached` 會依據 `loadMoreThreshold` 量測實際捲動距離，並在每次進入門檻範圍時觸發一次（當附加的尾端項目仍處於範圍內時會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元件包裝在格線儲存格中 |
| `ContentRoot` | styled `div` | 內容算繪器進行排版繪製的容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡側欄模式的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown`（位於 `content-renderer`）包含語法突顯功能；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）則會算繪經過淨化的 Markdown 與 HTML，而不載入語法突顯規則 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 在不載入挑選器資料集的情況下從圖示集中顯示單一表情符號（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 的失敗狀態會依每個 `native` 字元獨立隔離） |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會回退顯示圖示的 `<Image>` 元件 |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於內容流中而非頁面邊緣的警示元件。表單錯誤處理規範請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴提供者的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 是主要導覽 API，並已於上方文件說明。組成它們的基礎零件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 也一併匯出，以便專案在四種預設元件無法涵蓋時建立自訂導覽結構。僅於確有需要時再使用這些內部零件；預設元件已內建完整的無障礙行為。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面說明：[地圖](./maps.md)。`Field.*` 輸入元件則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 型別化文件 → React 路徑。請匯入 `@omnitron-dev/prism/components/research/styles.css` 一次。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊、分頁、KaTeX 以及嚴格的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

使用 `$...$` / `$$...$$` 表示數學公式、使用 `mermaid` 圍欄表示圖表，並使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 圍欄表示已註冊的小工具。`:::note`、`:::warning` 與包含巢狀 `:::tab{label="..."}` 的 `:::tabs` 則使用指令語法。自訂小工具是一般由宿主擁有的 React 元件，並附帶明確的版本化 prop 驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權。登錄表屬於每份文件，而非整個程序層級的狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援現有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持惰性並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 會在停用信任模式並加上展開與大小限制的情況下執行。Mermaid 原始碼無法變更算繪器組態；算繪出的 SVG 會經過清理並顯示為隔離的 SVG 影像，保留版面配置樣式而不會將文件控制的 CSS 插入頁面。主動元素與連結會被移除；瀏覽器的影像邊界會停用腳本執行與外部資源。佈景主題變更會進行序列化。圖表在達到其自然寬度前會置中顯示，並在窄螢幕上先縮放至 75% 再啟用水平捲動；自訂算繪器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當算繪使用明確 `{#id}` 標題錨點、命名空間片段連結與 Docusaurus 風格提示區塊（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、帶有額外冒號的巢狀提示區塊、字面上未配對的起始標記、程式碼/數學/原始 HTML 中完整的圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的提示區塊）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的算繪，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，以顯示圖片說明同時保持一般連結可點擊。原始碼/AST/區塊/邊界限制約束的是可接受的輸入量，**而非執行時間**：Mermaid 會在瀏覽器主執行緒上執行。宿主擁有的小工具必須獨立遵守宿主的無障礙、資源、網路與權限原則。此算繪器僅提供呈現功能，而非證明檢查或特定領域的證明語意。不可變修訂版本識別、摘要驗證、授權與發佈皆由宿主負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

使用 Tiptap/ProseMirror 並採用與 `ResearchDocument` 相同 Markdown、數學公式、圖表與小工具合約的區塊導向科學編輯器。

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

`initialSource` 刻意設計為初始值，而非每次按鍵都受控的字串。載入其他版本或明確協調衝突時，請替換 React `key`。`onChange` 會接收同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業不需等待防抖（debounce）更新。請持久化回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突與協作皆由宿主負責。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照；請將最新快照保留在 ref 中，以避免重新算繪整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 程式碼單位計算的原始碼長度上限，受研究剖析器的全域上限約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 登錄表。 |
| `insertions` | 由宿主提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一上下文區塊側邊欄（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 與佈景主題相容的呈現自訂選項。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具與不支援的語法會保留原始碼作為不可分割的區塊，並提供科學預覽與原始碼對話框。上下文側邊欄會在滑鼠懸停或選取的區塊旁提供插入與區塊選單功能。拖曳把手可重新排序；在觸控裝置上請使用選單。Ctrl/Command + Alt + 上/下方向鍵可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易、拒絕過時的識別碼，並在移動段落時保留游標位置。每個獨立的區塊操作都是獨立的復原步驟，與相鄰的輸入分開。`blockMenu` 與 `dragBlock` 標籤皆可進行本地化。整份文件只會掛載一個側邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯屬於明確操作。切換至 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄與超出預算的操作會遭到拒絕，而不會被靜默展平或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會引發 `source_rejected` 並保持對話框開啟，完整保留使用者的輸入。

未觸及的區塊會保留原始換行符號與語法。已編輯且受支援的區塊會以 Markdown 跳脫方式序列化。這**並非**保證每次編輯後都能精確保留位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明的科學原始碼與受支援的格式皆會保留。參考樣式連結、對齊表格與未知語法結構會維持為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發佈或引用 ID；請在應用程式模型中保留不可變的版本識別與原始碼定位資訊。

科學預覽會在接近可視區域時啟用。React 不會為每筆交易重新算繪父文件；未變更區塊的序列化結果會依不可變的 ProseMirror 節點進行快取。序列化與結構驗證仍具有與文件大小成正比的成本，而 React 節點檢視亦有一定開銷。請將瀏覽器輸入延遲與剖析或序列化分開量測；本元件不對常數時間編輯或任意文件大小提供保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於呈現具型別知識關聯的可組態 React Flow 介面。資料模型獨立於 React Flow 節點座標。關聯是一個具備有序且具名之輸入與輸出出現次數的一級節點，而不會被展平為互不相關的成對邊。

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

此元件不會驗證關聯的有效性。由宿主決定其代表引用、假設、推導或其他關聯。不同角色中的重複參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參考。實體與關聯 ID 擁有各自獨立的命名空間。

| Prop | 用途 |
| ---- | ---- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的上限總數；預設為 300。 |
| `labels` | 本地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；並非語意圖形變更。 |
| `renderDetails` | 用於檢視所選物件的宿主檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間在畫布空間中的最小間距；預設為 8。 |
| `edgeLabelMaxWidth` | 換行前的標籤最大寬度，以畫布單位計算；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋索引與圖譜共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按 Escape 或「收合」可關閉對話框，並將鍵盤焦點還原至展開按鈕（`labels.title`、`labels.expand` 與 `labels.collapse` 用於本地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽以外的替代方式。有限鄰域僅會在包含關聯的所有端點時才納入該關聯。UI 會明確回報被省略的關聯。大型圖譜會先從索引開始，讓使用者選擇一個鄰域；該檢視中缺少某條邊並不代表不存在該關聯。請僅傳入已授權的資料：此呈現預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線是確定性的初始版面配置，而非因果排序。提供座標時，請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經量測的放置圖層。每個有序出現項目都會保留其完整文字與識別資訊，包括重複的參與者。Prism 會量測已算繪的標籤方塊、將過長的角色文字換行，並將方塊放置在避開其他標籤與節點的位置。位移的標籤會有一條虛線引導線連接至其所屬路徑的中點。該放置結果對所量測的幾何形狀而言是確定性的；它並不保證全域最小化的版面配置，也不透過位置編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算放置位置。平移與縮放會轉換相同的世界幾何座標。自動適應控制項會將節點邊界外的標籤納入考量；後續編輯則會保留使用者的檢視區。所有已納入的邊都會維持掛載狀態，因此檢視區裁剪（viewport culling）不會靜默捨棄角色或變更其放置位置。`visibleBudget` 仍會限制已納入的關聯投影（incidence projection）。選取連線即可檢視其關聯與完整的有序連接埠清單；可搜尋索引則持續作為鍵盤替代操作方式。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器擴充了現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 上提供現成的區塊編輯體驗；Lexical 提供另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合合約。針對此工作負載，沒有哪一個方案會自動比較快。我們選擇的路線將 Prism 由宿主端控制的 MUI 設計、Markdown 保留以及科學內容算繪整合在同一個合約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了設計依據。

React Flow 用於可檢視的互動式關聯圖表。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定節點元件、記憶化投影與受限視圖提供了設計依據。在量測實際規模後，諸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器仍然是宿主層級用於彙總概覽的可行選擇。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件都支援由應用程式自行管理的標籤、資料、原則與擴充登錄表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是基於開放的 Tiptap/ProseMirror 核心獨立實作的介面，不包含付費的 Tiptap Notion 範本。區塊互動風格並非儲存格式，也不是證明模型。即時協作、持久區塊識別碼、離線草稿、特定領域的語意指令以及證明檢查都需要明確的宿主端協定，並不隱含於區塊控制項之中。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面、無障礙設計以及精確的序列化原始碼快照。另一項獨立的 2000 區塊輸入測試樣本記錄了 beforeinput 至動畫影格的時間數據；這些屬於本機診斷量測，並非實地 INP 指標，也不代表最快編輯器的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件 / 輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gzipped 資料集；請透過其子路徑匯入以將其範圍限定於特定路由） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 單一表情符號字形算繪器，不含選擇器搜尋目錄 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經淨化處理的 Markdown + HTML 算繪器，不含語法醒目提示文法 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀結構化 TipTap 顯示元件，不含編輯器相依套件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具備無障礙支援的共享範圍數值比較表格，搭配可區別的 SVG 形狀 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具備無障礙支援與焦點保留功能的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 與伺服器無關的精確十進位與代幣金額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 與伺服器無關的更新監視器工廠函式，不相依於 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 支援 CSS 捲動貼齊的水平項目軌道，具備響應式 `itemWidth` 與懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具語系感知能力的倒數狀態標籤，會依序在 `later` → `soon` → `urgent` → `overdue` 之間轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可摺疊的 `tile`/`banner`/`compact` 版位插槽，具備可維持版面配置不跳動的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發與堆疊追蹤影格解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 防雷外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選用式元件匯入 {#opt-in-component-imports}

Console 透過專屬的套件進入點匯入其元件。每個進入點在發佈建置產物中皆同時包含 JavaScript 與型別宣告檔案，因此應用程式可以使用導覽、意見回饋與資料表格等功能，而無需載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（以及針對 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 所提供的專屬 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（若為固定由左至右且不需要 `stylis-plugin-rtl` 的應用程式，則可使用 `@omnitron-dev/prism/core/ltr`）來取得 `PrismProvider` 及其核心 Hooks；使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基礎元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面組合；使用 `@omnitron-dev/prism/state` 取得狀態存放區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；而在需要避免用戶端 UI 相依性時，請使用與伺服器無關的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根目錄的桶式匯出仍維持相容，但選用式匯入能讓使用端更精確地掌控其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件建構而成的全頁複合區塊
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全數 55 個 React Hooks
- [佈景主題](./theme.md) — 色彩、排版與深色模式
