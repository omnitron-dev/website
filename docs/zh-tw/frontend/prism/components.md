---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的逐元件參考手冊。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例，並開啟 **Source code**（原始碼）檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可正常閱覽。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料記錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集使用者輸入 | [表單](#input--form) |
| 編排頁面配置 | [版面工具](#layout--utility) 或 [頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout) 或 [研究工作區](./research.md) |

若需要完整的畫面區塊，請使用[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例一開始處於有效狀態。請選取 **Show validation error**（顯示驗證錯誤）以檢視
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
| ---- | ---- | ------ | ---- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與顏色 |
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 關閉回呼（僅在 `closable={true}` 時繪製關閉按鈕） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生值） | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕（必須設定此項，`onClose` 才會繪製按鈕） |

**`<FormAlert>`** 是**行內**表單錯誤的標準顯示介面——toast 與 snackbar
則保留給短暫的背景事件使用。其預設為 `severity="error"`；請將訊息作為
**children** 傳入（沒有 `error` prop）。可搭配 `react-hook-form` 使用：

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

當有新的建置版本送達時，請讓編輯器保持掛載狀態。每個應用程式建立一個監控器，
並將其通知渲染於路由器上方。讀取器由你的應用程式自行提供。在此範例中，伺服器會在
`/build.json` 發佈 `{ "version": "…" }`，而 HTML 則包含相符的 `<meta name="build">` 標籤。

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

上述讀取器僅比對建置 ID。進行維護時，請使用受信任的狀態端點來明確授權或結束暫停。
在啟用阻斷式回應前，請先決定各狀態的顯示方式。

| 快照 | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 同時也是第一次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選填的 `checkAt`（以 epoch 毫秒為單位）會要求再次讀取。抵達該時間點並不會啟動暫停。 |
| `holding` | 包含必填 `title` 的強制回應視窗 | 經確認的維護狀態，或是在經過驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 在暫停期間發生讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 包含你所提供動作的非阻斷式通知 | 偵測到不同的建置版本或 Vite 預載錯誤。僅憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨著所屬元件啟動並釋放觀察者。
預設輪詢間隔在正常情況下為 60 秒，遭阻斷時為 5 秒。
讀取逾時時間為 5 秒。隱藏或離線的分頁會停止輪詢，並在恢復時重新檢查。
僅單純讀取失敗並不會清除暫停狀態。請讓表單繼續掛載於強制回應視窗後方。
按下 Escape 或點擊背景遮罩均無法關閉該視窗。監控器絕不會重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監控器，且不希望引入 React 或 MUI，
請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（及其型別
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——
它匯出與 `@omnitron-dev/prism/components/alert` 完全相同的工廠函式，同時將
`useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點中。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 同時匯出 `<NotificationCenter>`，這是一個支援鍵盤無障礙操作的通知對話框，供 Console 與協作研究工作區使用。開啟對話框絕不會自動將項目標記為已讀；宿主端需提供經授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選填的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主——在呼叫 `useSnackbar()` 之前，請先使用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包覆你的應用程式：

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

| Prop | 類型 | 預設值 |
| ---- | ---- | ------ |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` / `info` / `close` 捷徑方法。
請在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition` 與 `sx`
（`maxSnackbars` 雖為相容性而宣告於 props 型別中，但在執行時期會被忽略：
同一時間最多只會渲染一個 snackbar，每次呼叫 `show()` 都會取代目前顯示的項目）。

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

`onConfirm` 可以是非同步函式——傳入 `loading` 即可在等待完成期間顯示旋轉載入圖示。
在內部，`<ConfirmDialog>` 會透過同步的 `acting` ref 同時保護 `onConfirm` 與 `onClose`，
因此在 React 提交停用狀態前，快速連點或重入呼叫都會被忽略，確保在 `loading` 作用期間鎖定非同步操作。
此外也匯出了 `<DeleteDialog>` 預設元件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上傳入
`mobileSheet`（預設為 `false`）——或將從 `@omnitron-dev/prism/components/confirm-dialog` 匯出的
`mobileDialogSheetSx` 輔助樣式套用至自訂的 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——
即可在 `sm` 斷點以下渲染底部工作表（高度最高 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`，
具備可捲動內容與自動換行的操作按鈕），同時保持桌面版、`fullScreen` 與 `scroll="body"` 的行為不變。

針對在捲動佐證資料時標題與決策按鈕必須維持可見的長篇維運審查，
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

當審查無法安全關閉時，請省略 `onClose`；關閉退出後，焦點會透過 `useOverlayFocusReturn` 返回至觸發元件。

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

整合 Prism 主題的標準 MUI 工具提示。請包覆單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條——典型用途為作為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 進行渲染，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。另外也匯出了 `SplashScreen`（品牌全螢幕載入畫面）與 `Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態骨架佔位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。
針對複合式佔位符，請使用專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建的具名插圖）。
`icon` 會渲染在圓形的彩色容器內；`illustration` 則依原樣渲染。
`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh-tw" />

`fallback` 會接收單一的 `FallbackProps` 物件（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）：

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

用於捕捉同步渲染錯誤。不會捕捉非同步或事件處理函式中的錯誤——這類錯誤會交由全域的
window 錯誤處理常式處理。省略 `fallback` 即可使用內建的錯誤畫面（包含開發模式下的堆疊追蹤詳情）。

請將路由錯誤邊界包覆在 outlet 周圍，並將持續性的編輯器保留在邊界之外。
若新的 `resetKeys` 值導致失敗，錯誤邊界只會顯示一次 fallback。
之後鍵值再度變更時，才會重設已顯示的 fallback。這可防止在同一次更新期間重複嘗試失敗的路由。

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

提供線性與圓形變體，並支援確定（determinate）與不確定（indeterminate）進度模式。
（並沒有單一的 `<Progress>` 匯出元件——請挑選具體的元件。）

`CountdownRing` 是倒數至指定的**截止時間**（`Date` 或 ISO 字串），而非計算一段持續時間：
因此即使經歷重新掛載或分頁移至背景，它依然能維持準確，而一般持續時間計時器在這兩種情況下都會出錯。
`totalMs` 僅作為填滿比例的分母——省略該屬性時，圓環一開始會呈現填滿狀態。
剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，附帶方向圖示渲染）、`icon`、`color`、`subtitle` 和 `loading`。它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 也是有效的屬性——繼承自 `Card`——但它代表的是*卡片標頭*，而非統計數據。如果給定 `title` 和 `total`，磚塊會渲染出一個標頭，但下方的統計數據區卻是空的，這也是為什麼誤用成對屬性時，乍看之下不會顯得破版。在窄容器中，`StatCard` 使用行內容器查詢（`containerType: 'inline-size'`，當提供 `icon` 時設定 `containIntrinsicInlineSize: '12rem'`）：文字欄位會乾淨換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架上限為 `maxWidth: '100%'`，且裝飾性的 `icon` 包裝層（`aria-hidden="true"`）在寬度小於 `10rem` 時會自動隱藏。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 繼承自 MUI 的 `Card`，因此 MUI 屬性（`onClick`、`elevation`、`sx` 等）皆會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會配置在 `<Grid>` 中——`<Card>` 本身不負責排版。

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
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示的樣式是**確定性的（deterministic）**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，使用者也能在視覺上被清楚辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 包裝了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。若要疊加計數顯示，`<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則用於渲染獨立的狀態圓點：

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

`max` 會將顯示數值上限加上 `+` 後綴（`99+`）；`variant="dot"` 則會顯示不帶數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

這是底層的表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（由 `components/admin-filters` 重新匯出），它們額外提供了篩選、排序、分頁與資料列操作功能。

`<Table>` 採用設定驅動——只需傳入 `columns` + `data`（它並非 MUI 風格的 `<TableRow>` / `<TableCell>` 組合模式）：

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

從 Prism 0.4.13 開始，可在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標頭，讓螢幕閱讀器在讀取其他欄位的數值時，能夠同步識別該筆記錄。
該元件亦支援 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` ——為目前頁面上的每個群組渲染一個帶標籤的 `<tbody>`，其中不可選取的 `data-group-header` 列會在 `TableViewport` 方向鍵導覽時跳過，且不計入分頁筆數，同時在列回呼中保留原始的頁面索引），以及 `loading` 屬性（見 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可透過鍵盤聚焦的 `TableViewport`，並提供可本地化的 `scrollLabel`。分頁控制項維持在捲動區域之外，並會依據容器寬度自動調適（在省略 `onRowsPerPageChange` 時隱藏每頁筆數選擇器、去除重複的目前每頁筆數選項，並在重新開啟時重設分頁選單的漫遊焦點）；
`maxHeight` 用於限制列高上限。固定標頭儲存格採用不透明的佈景主題表面背景色。
當具有 `onRowClick` 的資料列本身取得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原有行為。

可使用 `TableColumn.minWidth` 或表格的 `sx` 屬性來維持欄位的易讀性。`AdminDataTable` 支援在表格層級設定 `minWidth`，並在個別欄位設定 `ColumnDef.minWidth`。若使用組合式的 MUI 表格，可直接重複使用相同的檢視區：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項置於 `TableViewport` 之外。它只負責提供捲動區域，不處理資料列、排序或第二套分頁實作。

針對需要螢幕閱讀器使用者與明眼讀者同時在視覺標記旁取得精確數值的共用範圍數值比較場景，`@omnitron-dev/prism/components/table`（亦從 `@omnitron-dev/prism/components` 與根套件重新匯出）匯出了 `ComparisonScale`（以及 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會渲染一個原生 `<table>`，包含列標頭、裝飾性 SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列會使用四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會渲染於範圍起點，`null` 會渲染 `missingLabel`（預設為 `'—'`）且不顯示標記，而無效邊界、重複 ID、不支援的形狀或超出範圍的數值皆會拋出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦從 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供了一個基於 `TableViewport` 建構的伺服器端分頁、可排序、可選取管理表格，並具備明確的讀取狀態分離機制，確保在查詢或授權變更時不會洩漏過期資料列或提早顯示的總數。

| 狀態 | 屬性 | 渲染行為 |
| --- | --- | --- |
| 初次讀取或範圍變更 | `loading={true}`（優先權高於 `refreshing`） | 在表格上設定 `aria-busy="true"`，於忙碌中的表格外部渲染 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架列，並隱藏先前的資料列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（抑制過早出現的 `0–0 of 0` 總計）。 |
| 相同授權頁面重新整理中 | 搭配已確認 `data` 的 `refreshing={true}`（`loading={false}`） | 設定 `aria-busy="true"`，於表格外部播報 `refreshingLabel`（預設為 `'Refreshing data…'`），以唯讀狀態保留目前的資料列與範圍顯示，停用排序、選取、`TableViewport` 鍵盤導覽與分頁，隱藏 `bulkActions` 與部分錯誤的 `loadError`，在 `<tbody>` 上設定 `inert`，將鍵盤焦點從帶鍵值的列（`rowKey` 或 `row.id != null` / `data-keyed`，使互動列保持 `tabIndex={-1}`）暫存至 `TableViewport`（`[role="region"]`），並在乾淨完成重新整理後將焦點還原至該確切的 DOM 節點（若分頁／排序變更、使用者操作或該列消失則取消還原），同時封鎖來自儲存格或展開列內部 **React portals** 的指標、點擊、變更、送出與鍵盤觸發事件（保留 `Tab` 與 `Escape` 供焦點移動與關閉）。 |
| 重新整理但無可用資料列 | `refreshing={true}` 搭配 `data={[]}` | 僅渲染 `refreshingLabel` 狀態與 `aria-hidden` 骨架；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 確認為空的查詢結果 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 渲染 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，並使用不可互動的純文字排序標頭。 |
| 後續頁面為空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 播報 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`），並在 `page > 0` 時渲染可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），不顯示誤導性的範圍資訊。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）加上錯誤詳情，抑制 `emptyMessage` 與分頁，並在 `page > 0` 時保持 `Previous page` 啟用。當 `data.length > 0` 時：在現有資料列上方渲染警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 內部不快取先前的頁面。其分頁控制項會在省略 `onPageSizeChange` 時隱藏每頁筆數選擇器、去除重複的目前 `pageSize`，並在重新開啟時重設選單焦點。**僅**在已驗證使用者、權限、工作區、篩選條件、排序與頁碼皆未變更時，才啟用 `refreshing`。每當上述任一項目變更時，請清除先前的 `data`、`total`、`selectedKeys`、已開啟的列選單與 `loadError`，設定 `loading={true}`，並捨棄來自已被取代請求的延遲回應。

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="zh-tw" />

具備佈景主題感知預設值的 ApexCharts 包裝元件。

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

`useChart` 會將您的覆寫設定合併至 Prism 佈景主題的預設值（顏色、格線、提示工具、字型）。請務必透過它來設定，而非直接傳入原始的 ApexCharts 選項——這能維持佈景主題的一致性。

獨立的 `components/chart` 進入點可避免將圖表程式碼打包進應用程式的主元件匯出桶中。繪圖函式庫會採用延遲載入。數值型高度會在載入期間保留圖表的空間；包裝容器可在 flex／grid 工作區內收縮。提示工具與圖例會繼承啟用中的佈景主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會停用動畫效果。

針對維運時間序列，請使用直線、明確的單位以及本地／UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層的 `number[]` 則維持為圓餅圖／甜甜圈圖使用的數值陣列）。遺漏的取樣點請使用 `null`（`y: null`）；切勿以零替代或直接跨越長間隙連線。當精確數值相當重要時，請提供無障礙名稱（`role="img"`、`aria-label`）與表格替代檢視。選取控制項應為位於圖片外部的一般鍵盤可操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" hydrate="visible" locale="zh-tw" />

投影片是作為 **children** 傳入（而非 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` (投影片) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (毫秒) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（該元件接收 `slides` 陣列）。此元件沒有 `controller` 屬性：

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

提供鍵盤導覽（方向鍵、Esc）、縮放控制項、縮圖、計數器，以及可選的下載／分享按鈕。

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在地圖的本地 GeoJSON 圖層上選擇點位、平移地圖或清除選取。此範例使用封裝好的地圖 worker 與其自有資料執行。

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

新增功能：透過 `ratio` 設定長寬比容器（不會造成版面位移）、
錯誤時的後備內容（`fallbackSrc` URL 或 `fallback` ReactNode）、
`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使顯示
`fallback` 或 `src`/`srcSet` 為空時也會轉譯）、
預設延遲載入（可使用 `disableLazy` 停用），以及
選用的載入 `placeholder`。（prop 名稱為 `ratio` — 而非
`aspectRatio`。）來源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、
`referrerPolicy`）會推進內部的轉譯世代，同步重新掛載底層的 `<img>` 並忽略已被取代請求的過時 `onLoad`/`onError` 回呼，避免在快速的 `A → B → A` 切換過程中閃現過時像素。

針對互動式頭像或橫幅上傳／更換介面，請從
`@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`
（與 `Image` 和 `ImageWithDefault` 一併匯入）：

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

`ImageAction` 將 `<Image>` 包裝在單一無障礙 `ButtonBase` 中，並帶有置中的
`CameraIcon`（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、
`aria-controls`/`aria-describedby`/`aria-haspopup`）；任何移除操作應保留為同層按鈕，而非在其中巢狀嵌入互動式元素。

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依
`postCount` 的比例縮放標籤大小。`variant="list"` 則改為轉譯
排序清單。`onTagClick` 會接收完整的標籤物件。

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

| Prop | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑 |
| `heading` | `string` | — | 麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 讓最後一個麵包屑保持可點擊 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以維持
用戶端麵包屑連結。請為上層項目提供實際的目的地，並讓目前頁面不帶 `href`。目前頁面會以 `aria-current="page"` 宣告。返回、麵包屑與收合的溢位連結皆強制具備至少 `24 × 24` px 的互動目標尺寸。本站已包含 Prism 修正，確保在 hydration 之前兩個層級在目前主題下皆清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發器使用：

`<Menu>` 為設定驅動 — 傳入 `items`（型別為 `MenuItemDef[]`），並透過
`useMenu` hook 驅動開啟／錨點狀態。沒有
`<MenuItem>` / `<MenuDivider>` 子元件：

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
另匯出 `<ContextMenu>` 變體供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄下拉式選單。它同樣為
設定驅動 — 傳入 `data` 陣列（沒有 `<MegaMenuColumn>`
子元件）。可使用 `MegaMenu`（自動），或明確指定
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`
變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過
`to` + `linkComponent`（而非 `href`）進行導覽；`icon` 為 `ReactNode`。
`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定
`columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件；您也可以獨立使用它：

由 `data` prop 驅動 — 為一個區段陣列，每個區段可包含選用的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

可直接傳入 React 圖示元素，或傳入字串圖示鍵並搭配
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 對照表（若未提供
`render.navIcon`，字串鍵將會以純文字形式轉譯）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
為明確的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂部載入進度條 — 於路由切換期間顯示。將路由器的目前
`pathname`（以及選用的 `search`）傳入其中；當這些值變更時即完成載入：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 為設定驅動 — 傳入 `steps` 陣列（沒有獨立的
`<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可切換為側邊
步驟條。`StepperActions` + `useStepper` 負責處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可傳入包含
`{ value, label, content }` 的 `tabs` 陣列，或組合使用 `<TabPanel>`
子元件 — `<Tabs>` 會根據每個面板的
`value` / `label` 建立分頁列並轉譯目前啟用的面板。`onChange`
會直接接收新的值。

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

當您需要在元件外部管理啟用值狀態時，可使用 `useTabs` hook。

非受控分頁會選取一個已啟用的項目。若所有項目皆已停用，則沒有
啟用的面板。當受控分頁的 `value` 遺失或已停用時，所有內嵌面板同樣會保持未啟用狀態。針對唯讀預覽或等待 hydration 的檢視畫面，請將選取狀態維持在受控的 `value` 與 `onChange` 中，同時將初始內容轉譯在已停用的分頁列外部（或透過外部 `panelId`）；待分頁啟用後便會啟用該選取項目。在 `TabItem` 上傳入 `panelId` 可在省略 `content` 時將分頁連結至外部面板，並設定 `compactBelow`（`Breakpoint | number`）透過 `ResizeObserver` 量測分頁列的 flex 插槽（不含 `action`），在低於閾值時切換為 `NativeSelect` — 在模式切換時平順轉移焦點、保留選取狀態而不觸發 `onChange`，並將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下均保持分頁形式）。

若要實作可個別關閉的分頁，請在每個項目上設定 `closable: true` 並提供
`onClose(value)`。關閉圖示為該分頁的一部分，當分頁取得焦點時按下 **Delete** 鍵即可請求關閉。點擊關閉不會選取未啟用的分頁。
`closeDisabled` 會暫停關閉功能，同時維持可選取狀態；
`closeLabel` 提供本地化的無障礙名稱。`TabPanel` 子元件也支援相同選項。關閉動作屬於請求性質：呼叫端負責確認與移除作業，以及受控模式下的選取狀態管理。移除分頁後，焦點會移至下一個可用的分頁，或在關閉最後一個分頁時移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至其建立控制項或其他符合邏輯的下一個操作項目。預設分頁維持不可關閉。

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

將內容包裝在 `<ScrollSpyProvider>` 中，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取可視範圍內的區段
（`activeId`）來驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於可視範圍內的區段。常用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂部 —
從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件會在導覽時重設捲動位置 — 它並非浮動的
「回到頂部」按鈕。如需該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動列樣式設定。在使用精確指標裝置時，捲動軸滑塊在閒置時為透明，並於容器懸停或內部獲得鍵盤焦點時顯示。
顯示與否不會改變 scrollport 的尺寸。觸控輸入與強制色彩模式會保留原生控制項的可探索性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。
`hideScrollbar` 仍會明確隱藏捲動條，同時保留捲動功能。
共用的 CSS 基準樣式會賦予巢狀溢位區域相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是與 react-hook-form 整合之輸入元件的**命名空間**——你會使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位都擴充了 MUI 的 `TextField` props，並額外提供：

| Prop | 型別 | 說明 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 單一欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你使用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod schema 訊息會自動流入各個欄位（支援 i18n）；`rules` 則可針對個別欄位覆寫規則。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

用於顯示狀態或分類的小型標籤晶片（非 HTML 表單的 `<label>`）。透過 `color` + `variant` 來呈現狀態膠囊樣式；`StatusLabel` 與 `BooleanLabel` 為內建預設元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。支援的變體有 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤會以其半透明填色疊合於佈景主題紙張表面（paper surface）後的色彩來計算對比度，而不僅只看紙張底色本身。系統會選取小字體至少達到 4.5:1 對比度的色調，必要時會使用 Prism 擴充的色階尺度。這同時也涵蓋了在深色模式下具有反轉色調角色的預設樣式。反轉標籤（inverted labels）則以其白色表面作為對比度比較基準。

色彩仍會與佈景主題的 CSS 變數及自訂前綴保持綁定。若一般 MUI 調色盤缺乏合適的色調，或是僅能由瀏覽器解析的品牌色彩，則會退回使用語意文字色。`sx` 可用於覆寫外觀呈現；變更表面色或文字色時，請檢查最終的對比度。除了色彩之外也請保留文字狀態標示，並在經過縮放的視覺化圖表中維持清晰可讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

內建清除按鈕的防抖動（debounced）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入經過指定的毫秒數後觸發（並傳入原始字串）——省去在每個呼叫處自行串接 `useDebounce` 的麻煩。元件已內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則用於設定清除按鈕的提示名稱。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——將該 hook 的回傳值展開傳入即可（日期值為 Day.js 物件）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話框本地化（包含首次開啟對話框時隨選載入 `@mui/x-date-pickers` bundle 所需的 `loading`、`loadError` 與 `retry`——載入期間 Escape 與 Cancel 仍保持啟用，Apply 會等待欄位載入並完成驗證後才執行，若載入失敗則會顯示附帶 Retry 控制項的 `role="alert"` 橫幅）。另外也匯出了 `<DateRangeInput>`（雙欄位的行內表單元件，按下 Enter 或空白鍵即可開啟對話框，且即使在載入期間也會同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於輸入「持續時間長度」（例如 TTL、逾時時間）。數值代表**以秒為單位**的持續時間（`null` 表示永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 可本地化時間單位字串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家下拉選單。此元件**不含任何靜態資源（asset-free）**——由使用端提供 `options` 清單（以及選用的 `getFlagSrc` 解析函式）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更事件回傳的皆為小寫的 ISO 3166-1 alpha-2 國家代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀渲染器。`toolbar` prop 接受**預設集（preset）**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——不接受單純的陣列：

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

變更會在編輯器 transaction 發生時同步傳遞；較耗時的持久化儲存或預覽處理應在宿主端進行防抖動，而非放在權威性的草稿狀態中。停用的工具列項目會直接將 `disabled` 轉傳至 `ButtonBase`，使無法使用的指令在 Tab 鍵導覽時被跳過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，因此空的復原堆疊（undo stack）絕不會停用重做（redo）功能。

若某個路由不需要語法突顯或編輯功能，為了縮小 bundle 體積：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可使用相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），而無需打包 lowlight 語法定義檔或語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可進行唯讀顯示，而不會引入編輯器相依套件。

儲存格式為 TipTap 的 JSON 文件——可在編輯與檢視模式間通用、可建立全文檢索索引，且比原始 HTML 更安全。（渲染器匯出名稱為 `TipTapRenderer`——請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

使用專屬進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯程式碼，請在應用程式進入點匯入一次樣式表。渲染器會依據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props 包含：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（傳入具備路由感知能力的 `Link` 元件，即可讓內部連結維持客戶端導覽）。

若要在不含語法突顯語法定義檔的情況下渲染 Markdown 與經過淨化（sanitized）的 HTML，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（連同 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"` 與選用的 `math`（針對 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 以及圍欄式的 `math`/`latex`/`tex` 區塊延遲載入 KaTeX 與 `@omnitron-dev/prism/components/research/styles.css`，同時保護如 `\$5` 之類的貨幣數值，並在複製到剪貼簿時保留乾淨的 TeX 原始碼），同時略過 `rehype-highlight`（`content-renderer` 中的 `Markdown` 元件以語法突顯功能包裹了 `MarkdownView`，並共用相同的 `math` prop）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` + 平台 meta 鍵）自行管理開啟狀態——只需傳入 `actions` 即可：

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依 title + keywords 進行模糊比對（fuzzy-match）；可使用方向鍵 + Enter 操作；按 Esc 關閉。若需受控模式（controlled mode），請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

管理後台表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器設定為 `{ key, type, label, options?, … }`。此模組同時匯出用於管理後台表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或可分別從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 單獨匯入 `AdminDataTable`、從 `@omnitron-dev/prism/components/admin-filters/status-chip` 單獨匯入 `StatusChip`，以避免將完整的篩選工具列與圖示 barrel 引入路由 chunk 中）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可本地化列選取核取方塊與選取狀態朗讀提示。（本模組並未匯出 `<AdminFilters>`，也未內建「儲存為檢視（save-as-view）」功能。）各控制項會在可用寬度內自動換行。`search` 篩選器會延伸填滿剩餘空間；select 與 range 控制項則會在超出寬度前先行縮小。每組工具列請只使用一個防抖動搜尋欄位。

日期範圍會儲存為 `<key>From` 與 `<key>To`；數值範圍則儲存為 `<key>Min` 與 `<key>Max`。更新日期範圍會在單次 `onChange` 中同時發出兩端的值，並保留其他篩選器數值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 即可本地化 `date-range` 輸入框與行事曆彈出視窗；單一 `date-range` 項目上的 `placeholder` 會覆寫共用的日期範圍 placeholder。僅填寫單邊的部分範圍（包含數值 0）仍視為啟用中且可被重設。`onReset` 則可讓宿主端還原其自身的預設值。

## 版面配置與公用元件 {#layout--utility}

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

左右錨點請使用 `width`，上下錨點請使用 `height`（沒有預設的 `size` 屬性）。可透過 `variant` 屬性設定變體：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` — 推開主要內容
- `permanent` — 永遠顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具備一致的區段 `gap`，以及可選的 `fill`）。它**不會**繪製標題／麵包屑頁首 — 請在其上方自行組合 `<Breadcrumbs>` 與標題，或改用版面配置元件。若需麵包屑，請使用上方的獨立 `<Breadcrumbs>` 元件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面清單，並使用 `DocSectionNav` 呈現目前頁面中的標題導覽。請為每個頁面提供穩定的 ID 與 `href`，以便能在新分頁中開啟；並將目前頁面 ID 傳入 `activeId`。對於僅用於分組主題的章節，請提供其 `children` 並省略 `href`。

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

在靜態 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可以使用相同的行為：請將其根元素置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment target）以及讀者的手動捲動。當沒有收集式繪製器或已停用時，伺服器端 Hook 會回傳空物件；即使停用指令碼，目前連結仍會維持標記並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（不提供 `<Accordion.Item>` 子元件）。預設為單一展開；若要允許同時展開多個面板，請傳入 `multiple`：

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

項目結構為 `{ id, title, subtitle?, content, icon?, disabled? }`。另外也匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指定基於 `useId()` 的確定性 `id` 與 `aria-controls`，同時在 SSR 與水合（hydration）期間完整保留外層的深層連結 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（具備動態漸層邊框的 `Box`）以及 `MotionLazy`（用於延遲載入 framer-motion 功能的 Provider；此處不提供通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

內嵌 SVG 並透過 CSS mask 套用顏色（預設使用 `currentColor` — 可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無需為每種顏色匯出圖示複本，即可直接為圖示上色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內設定抽屜（佈景主題模式、版面配置、配色預設集）。請使用 `<SettingsProvider>` 包裹應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` Hook 開啟它 — 本套件並未提供帶有 `open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援，並會持久化儲存至 localStorage。可在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），以在地化抽屜標題（已連結至 paper 的 `aria-labelledby`）、面板控制項與佈景主題模式名稱。

### 變更記錄 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

繪製變更摘要動態（不提供單一 `<Changelog>` 元件 — 請在 `<ChangelogTimeline>` 中組合 `<ChangelogEntry>` 子元件）：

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

## 無障礙支援 — 涵蓋整個元件目錄 {#accessibility--across-the-catalog}

每個互動式元件皆具備以下無障礙能力：

- **焦點管理** — 在對話框／抽屜中使用 `useFocusTrap`，關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 針對選單、分頁、步驟器、命令面板、燈箱提供完整支援。
- **ARIA 角色** — 提供正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`），供純圖示按鈕與狀態指示器使用。
- **減少動態效果** — 所有動畫皆遵循 `prefers-reduced-motion`。

按鈕／輸入框／選擇器皆繼承 MUI v9 的無障礙基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準 `ref` 屬性公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — 不需要額外層層包覆 `forwardRef`，取用端呼叫位置也無需使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會透過其 props 介面上的 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端操作體驗完全一致，取用端無需繁瑣的 `useImperativeHandle` 包裝。

## MUI v9 插槽屬性（slotProps） {#mui-v9-slot-props}

針對帶有插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為維持向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各取用端時逐步遷移至 `slotProps={{ input: { … } }}` 等新格式。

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

## 元件匯入方式 {#per-component-subpaths}

下方控制項請使用元件匯總進入點（barrel）。針對地圖與研究編輯器等較大型功能，[套件索引](../../reference/api-index.mdx)中列出了專屬的進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆由 `@omnitron-dev/prism/components` 匯出，但先前未於此處列舉。以下直接列出其實際簽章而非虛構範例，主要補充說明這些項目的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的虛擬化視窗清單。會在資料列掛載時進行量測，因此**支援可變高度**，單一資料列展開也不會破壞捲動。請保持 `getKey` 穩定並在重新排序時傳入新的 `items` 陣列，使快取的資料列量測結果在捲動與無關的父層重新繪製期間得以保留。當父層未限制高度時（例如在 Dialog 內），請設定 `maxHeight`（會套用 `contain: 'content'` 而非 `'strict'`，讓自動高度的可視區域維持可見）。`onEndReached` 會依據 `loadMoreThreshold` 量測實際捲動距離，每次進入門檻範圍時觸發一次（當附加新資料後尾端仍位於範圍內時會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹於格線儲存格中 |
| `ContentRoot` | styled `div` | 內容繪製器（content renderer）進行繪製時的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [文件導覽](#doclayout)，提供可選的精簡側欄（compact rail） |

### 內容呈現 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `@omnitron-dev/prism/components` 與 `content-renderer`）額外支援語法突顯；`MarkdownView` **僅**從 `@omnitron-dev/prism/components/markdown-view` 匯出（不在 `@omnitron-dev/prism/components` 中），可繪製經過淨化的 Markdown + HTML 而不包含語法突顯剖析器；兩者皆接受 `math` 參數以延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 在不載入選擇器完整資料集的情況下，從指定集合顯示單一 emoji（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 載入失敗狀態會依個別 `native` 字元隔離） |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會回退顯示圖示的 `<Image>` 元件 |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於內容流內部而非頁面邊緣的警示元件。表單錯誤處理原則請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴 Provider 的通知列（Snackbar）— 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出框（Popover）元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 圖例列，可獨立於圖表之外使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面（skeleton） |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 是主要導覽 API，已於上方說明。組裝它們所需的底層組件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 亦有匯出，讓專案能建構四種預設配置未涵蓋的導覽形式。僅在有該需求時才建議使用這些元件；預設元件已內建完整的無障礙行為。

### 其他頁面元件 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面說明：[地圖](./maps.md)。`Field.*` 輸入元件則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 具型別文件 → React 處理路徑（並匯出獨立的 `ResearchDiagram`，支援 `embeddedMedia?: 'inline' | 'text'`，以在載入 Mermaid 之前僅允許嚴格的純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊）。只需匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊、分頁、KaTeX 以及嚴格的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會傳回文件樹狀結構、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

使用 `$...$` / `$$...$$` 撰寫數學式、使用 `mermaid` 程式碼圍欄繪製圖表，並使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄來插入已註冊的小工具。`:::note`、`:::warning` 以及包含巢狀 `:::tab{label="..."}` 的 `:::tabs` 均採用指令語法。自訂小工具是一般由宿主擁有的 React 元件，並具備明確的版本化屬性驗證。原始文件無法匯入 JavaScript、註冊元件或授予權限。註冊表屬於各別文件，而非整個程序層級的狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援現有的全域註冊，而 `ResearchDocument` 則會停用繼承。

未經處理的原始 HTML 與不支援的語法結構會保持惰性，並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解讀為 Mermaid。TeX 在停用信任模式並設有展開與大小限制的情況下執行。Mermaid 原始碼無法更改算繪器組態；算繪後的 SVG 會經過清理並以隔離的 SVG 影像顯示，保留版面樣式而不會將受文件控制的 CSS 插入頁面中。主動式元素與連結都會被移除；瀏覽器的影像邊界會停用指令碼與外部資源。佈景主題變更會被序列化處理。圖表會以其自然寬度置中顯示，並在窄螢幕上先縮小至 75% 後才啟用水平捲動；自訂算繪器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當算繪使用明確 `{#id}` 標題錨點、命名空間片段連結與 Docusaurus 風格標註區塊（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、帶有額外冒號的巢狀標註、未配對的字面起始標記、位於程式碼/數學式/原始 HTML 內的完整圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的標註）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的算繪，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，以顯示圖片說明文字並同時保持一般連結可點擊。原始碼/AST/區塊/邊界限制僅約束可接受的輸入量，**而非執行時間**：Mermaid 是在瀏覽器主執行緒上執行。宿主擁有的小工具必須獨立遵守宿主的無障礙、資源、網路與權限政策。此算繪器僅提供呈現功能，不負責證明檢查或特定領域的證明語意。不可變修訂版本識別、摘要驗證、授權與發佈均由宿主負責管理。未知或失敗的區塊會保留其原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

採用 Tiptap/ProseMirror 的區塊導向科學文件編輯器，並使用與 `ResearchDocument` 相同的 Markdown、數學式、圖表及小工具規範。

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

`initialSource` 刻意設計為僅作為初始值，而非在每次按鍵時受控的字串。載入另一個版本或明確協調衝突時，請更換 React `key`。`onChange` 會同步接收一個不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業不需等待去抖動（debounce）更新。請持久化儲存傳回的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突處理與協作均由宿主負責管理。

| 屬性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照；請將最新快照保留在 ref 中，以避免重新算繪整個應用程式。 |
| `ref` | `getSnapshot()`、`focus()` 與 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，受研究解析器的全域上限約束。 |
| `labels`、`previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主額外提供的 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一情境式區塊側邊控制區（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`、`sx` | 與佈景主題相容的外觀呈現自訂項目。 |

在空白段落中輸入 `/` 可開啟插入面板。標題、清單、待辦清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具與不支援的語法會將原始碼保留為不可分割的原子區塊，並提供科學預覽與原始碼對話框。情境式側邊控制區會在滑鼠懸停或選取的區塊旁提供插入功能與區塊選單。拖曳抓手即可重新排序；在觸控裝置上請使用選單。按下 Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易、會拒絕過時的識別碼，並在移動段落後將游標保留在該段落內。每項獨立的區塊操作皆為獨立的復原步驟，與相鄰的文字輸入動作分開。`blockMenu` 與 `dragBlock` 標籤支援在地化。整份文件只會掛載一個側邊控制區；科學內容不會被複製到第二棵可編輯的 DOM 樹中。整份文件編輯與區塊原始碼編輯皆為明確操作。切換為 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄／跨列與超出上限的操作會遭到拒絕，而不會被靜默扁平化或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected` 並維持對話框開啟，同時完整保留使用者的輸入。

未觸動的區塊會保留原始的行尾符號與語法。已編輯且受支援的區塊會以 Markdown 跳脫字元進行序列化。這**並非**保證在每次編輯後都能精確保留每個位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明科學原始碼與受支援的格式皆會保留。參考式連結、對齊表格與未知語法結構會保留為原始碼區塊，而不會進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發佈或引用 ID；請在應用程式模型中保留不可變的版本識別碼與原始碼定位資訊。

科學預覽會在接近檢視區時啟用。React 不會針對每筆交易重新算繪上層文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵值進行快取。序列化與結構驗證仍具有與文件大小成正比的成本，而 React 節點檢視亦有其運算成本。請將瀏覽器輸入延遲與解析或序列化作業分開量測；本元件不對常數時間編輯或任意文件大小提供保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

可組態的 React Flow 繪圖介面，用於呈現具型別的知識關聯。其資料模型獨立於 React Flow 節點座標之外。關聯本身是一等節點，具有有序且具名的輸入與輸出出現項目；不會被扁平化為互不相關的成對邊線。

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

此元件不對關聯進行認證。由宿主決定它代表引用、假說、推導或其他關聯類型。處於不同角色的重複參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸置參照。實體與關聯的 ID 各自擁有獨立的命名空間。

| 屬性 | 用途 |
| ---- | ---- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的總數上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷資訊。 |
| `onSelect` | 實體或關聯的選取回呼，包含清除選取。 |
| `layout` | 宿主為 `KnowledgeProjection` 提供的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；不屬於語意圖譜的變更。 |
| `renderDetails` | 用於顯示所選物件的宿主檢閱器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間在畫布空間中的最小間距；預設為 8。 |
| `edgeLabelMaxWidth` | 換行前的標籤最大寬度（以畫布單位計算）；預設為 240。 |
| `className`、`sx` | 樣式設定與佈景主題整合。 |

可搜尋的索引與圖譜共用相同的選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留目前的選取狀態與版面配置；按下 Escape 或「收合」按鈕可關閉對話框，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 在地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方式。受限的鄰域僅會在包含關聯的所有端點時才將該關聯納入顯示。UI 會明確回報被省略的關聯。大型圖譜會先從索引開始，讓使用者選擇一個鄰域；該檢視中未顯示的邊線並不代表不存在該關係。請僅傳入經授權的資料：此顯示預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線為決定性的起始版面配置，而非因果順序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經量測的配置圖層。每個有序出現項目皆會保留其完整文字與識別碼，包含重複的參與者。Prism 會量測已算繪的標籤方塊、將過長的角色文字自動換行，並將方塊擺放在避開其他標籤與節點的位置。經位移的標籤會有虛線導引線連接至其所屬路徑的中點。此配置對所量測的幾何形狀而言是決定性的；它並不保證為全域最小化版面，也不透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會轉換同一套世界座標幾何。適應畫面控制項會將節點邊界之外的標籤一併納入計算；後續編輯會保留使用者的檢視區。所有已納入的邊線皆會維持掛載狀態，因此檢視區裁切不會靜默丟棄角色或改變其配置。`visibleBudget` 仍會限制已納入的關聯投影數量。選取連線即可檢閱其關聯與完整的有序連接埠清單；可搜尋的索引則持續作為鍵盤替代操作方式。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），並同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

這個科學編輯器擴充了現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供了現成的區塊操作體驗；Lexical 提供了另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合契約。沒有任何一套方案在這種工作負載下會自動變得更快。所選的路線讓 Prism 由宿主控制的 MUI 設計、Markdown 保留以及科學內容轉譯能統一在同一份契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 轉譯提供了設計依據。

React Flow 用於可檢視的互動式關聯圖表。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)指導了穩定節點元件、記憶化投影與有界檢視的設計。在實際量測規模後，Cytoscape 或 Sigma 等 Canvas 或 WebGL 轉譯器仍是宿主層級用於彙總總覽的可行選項。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件都支援由應用程式自行定義的標籤、資料、策略與擴充功能註冊表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建立在開放 Tiptap/ProseMirror 核心之上的獨立實作介面，並未包含付費的 Tiptap Notion 範本。區塊互動風格並不是一種儲存格式，也不是證明模型。即時協作、持久性區塊識別碼、離線草稿、特定領域的語意指令以及證明檢查，都需要明確的宿主通訊協定，並不包含在區塊控制項的預設涵蓋範圍內。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面配置、無障礙性以及精確的序列化原始碼快照。另一份 2000 個區塊的輸入樣本記錄了 beforeinput 到動畫影格的時間；這些是本機診斷量測結果，並非實地 INP 或「最快編輯器」的宣稱。

### 其他匯出的元件 {#additional-exported-components}

| 元件 / 輔助工具 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入，以將載入範圍限定於對應路由） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 不含選擇器搜尋目錄的單一表情符號字形轉譯器 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 不含語法突顯文法的已清理 Markdown + HTML 轉譯器（支援用於延遲載入 KaTeX 的 `math`） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 長寬比圖片與無障礙頭像／橫幅動作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 不含日期／時間選擇器或編輯器套件的獨立檔案上傳表單欄位 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於 `<Dialog scroll="paper">` 在 `sm` 斷點以下的可重複使用行動端底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選擇性啟用的標籤樣式輔助工具，可讓無空格的長標籤自動換行，同時保持圖示與刪除控制項不被壓縮 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，具備 `embeddedMedia="text"` 文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依優先順序排列且不重疊的地圖標籤配置，可避開 MapLibre 控制項 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 不依賴編輯器套件的唯讀結構化 TipTap 顯示元件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 使用不同 SVG 形狀的無障礙共用範圍數值比較表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具備焦點保留功能的無障礙不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 伺服器中立的精確十進位數與代幣數量格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不含 React 或 MUI 的伺服器中立更新監控器工廠函式 |
| `<Rail>` | `@omnitron-dev/prism/components` | 採用 CSS 捲動對齊的水平項目軌道，支援響應式 `itemWidth` 與懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具備語系感知的倒數狀態標籤，會依 `later` → `soon` → `urgent` → `overdue` 狀態轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可摺疊的 `tile`/`banner`/`compact` 版位槽，具備維持版面配置的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發與堆疊框架解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 劇透遮罩外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基礎元件與擴充功能 |

## 選擇性元件匯入 {#opt-in-component-imports}

Console 會透過專屬的套件進入點匯入元件。每個進入點在發佈的建置產物中都同時包含 JavaScript 與型別宣告，因此應用程式可以只使用導覽、回饋與資料表格元件，而不必載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（另為 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 提供專屬的 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（若為固定由左至右且不需 `stylis-plugin-rtl` 的應用程式，可使用 `@omnitron-dev/prism/core/ltr`）來取得 `PrismProvider` 與其核心 Hooks；使用 `@omnitron-dev/prism/ui` 取得輕量化的 MUI v9 基礎元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面組合；使用 `@omnitron-dev/prism/state` 取得狀態儲存區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；並在需要避免用戶端 UI 相依性時，使用伺服器中立的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根目錄匯出桶仍維持相容，但選擇性匯入能讓使用端更精確地控制其相依關係圖。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件建構而成的整頁複合元件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React Hooks
- [主題](./theme.md) — 色彩、字體排版與深色模式
