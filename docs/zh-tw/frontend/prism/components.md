---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的逐元件參考手冊。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# 元件目錄 {#components-catalog}

選擇一項任務，試用範例並開啟 **原始碼（Source code）** 以檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考手冊仍可正常瀏覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面 | [版面工具](#layout--utility) 或 [頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout) 或 [研究工作區](./research.md) |

若需完整的畫面區塊，請使用 [區塊](./blocks.md)。
在整合元件之前，請先確認 [匯入方式](#per-component-subpaths) 與 [鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例一開始處於有效狀態。選取 **顯示驗證錯誤** 以檢視
`FormAlert`；此訊息僅屬於此範例。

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
| `onClose` | `() => void` | — | 關閉回呼函式（僅在 `closable={true}` 時繪製關閉按鈕） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生值） | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕（必須設為 `true`，`onClose` 才會繪製按鈕） |

**`<FormAlert>`** 是**行內**表單錯誤的標準介面——
toast/snackbar 僅保留給短暫的背景事件使用。它預設為
`severity="error"`；請透過 **children** 傳入訊息（沒有 `error` 屬性）。
可搭配 `react-hook-form` 使用：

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

當新版本建置送達時，保持編輯器處於掛載狀態。每個應用程式建立一個
監控器，並將其通知繪製在路由器上方。讀取器屬於你的應用程式。
在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，
而 HTML 則包含對應的 `<meta name="build">` 標籤。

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

上述讀取器僅比對建置 ID。針對維護作業，請使用受信任的
狀態端點，明確授權或結束暫停（hold）。在啟用阻斷式回應之前，
請先決定各狀態的顯示方式。

| 快照 | 使用者看到的內容 | 何時變更 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選填的 `checkAt`（以紀元毫秒數表示）會請求再次讀取。到達該時間點並不會啟動暫停。 |
| `holding` | 帶有必填 `title` 的對話框 | 經過驗證的狀態，或在已驗證的維護拒絕回應之後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知保持開啟 | 處於暫停狀態時讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有你所提供動作的非阻斷式通知 | 偵測到不同的建置版本或 Vite 預載錯誤。單靠資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨其元件一同啟動並釋放觀察者。
預設輪詢間隔為一般狀態下 60 秒、受阻狀態下 5 秒。
讀取作業會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在返回時
重新檢查。單次讀取失敗無法清除暫停狀態。請讓表單在對話框後方
保持掛載。按下 Escape 與點擊背景遮罩皆無法關閉該對話框。
監控器永遠不會重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監控器，
而不引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor`
匯入 `createUpdateMonitor`（及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、
`UpdateObservation`、`UpdateSnapshot`）——它匯出與
`@omnitron-dev/prism/components/alert` 完全相同的工廠函式，
同時將 `useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點內。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，
這是 Console 與協作研究工作區所使用的支援鍵盤操作通知對話框。
開啟對話框永遠不會自動將項目標記為已讀；宿主端需提供經授權且分頁的
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、
`onOpenItem`、`onMarkRead` 以及選填的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載
snackbar 宿主——在呼叫 `useSnackbar()` 之前，請先使用
`<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar`
或 `@omnitron-dev/prism`）包覆你的應用程式：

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

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` 也公開了 `success` / `error` / `warning` /
`info` / `close` 捷徑方法。請在 `<SnackbarProvider>` 上設定
`defaultDuration`、`defaultPosition` 與 `sx`（`maxSnackbars` 雖為了
相容性而宣告於屬性型別上，但在執行時期會被忽略：一次最多只會繪製一個
snackbar，且每次呼叫 `show()` 都會取代目前的那一個）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控元件——請傳入 `open` /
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

`onConfirm` 可以是非同步函式——傳入 `loading` 以在解析期間顯示
旋轉指示器。`<ConfirmDialog>` 內部會使用同步的 `acting` ref 來同時保護
`onConfirm` 與 `onClose`，使快速的連點兩下或重入回呼在 React 提交
停用狀態前就被忽略；同時會抑制 `DialogActions` 上長按 `Enter` 的
重複觸發（`event.repeat`），並在 `open && loading` 停用了聚焦中的動作按鈕時，
於 `useLayoutEffect` 中將焦點移至 `[role="dialog"]`，使焦點不會落回
`document.body`（即使立即拒絕，也能將 `Escape` 鍵限制在對話框內）。
另外也匯出了 `<DeleteDialog>` 預設元件。在 `<ConfirmDialog>` 或
`<DeleteDialog>` 上傳入 `mobileSheet`（預設為 `false`）——或將從
`@omnitron-dev/prism/components/confirm-dialog` 匯出的
`mobileDialogSheetSx` 輔助函式套用至自訂的 MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——即可在 `sm` 斷點以下
繪製底部工作表（最高 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`，
具備可捲動內容與自動換行的動作列），同時保持桌面版、`fullScreen`
與 `scroll="body"` 的行為不變。

對於需要在捲動佐證資料時讓標題與決策按鈕保持可見的長時間營運審查作業，
`@omnitron-dev/prism/components/confirm-dialog` 也匯出了 `<ReviewDialog>`：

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

當審查尚未能安全關閉時，請省略 `onClose`；關閉後焦點會透過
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

整合 Prism 主題的標準 MUI 工具提示。請包覆單一子元素
（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視窗載入進度條——典型用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 以透過 portal 繪製，或透過
`slots.progress` / `slotProps.progress` 覆寫進度指示器。
另外也匯出了 `SplashScreen`（品牌全螢幕畫面）與 `Spinner`（行內指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入時的動畫預留位置。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。針對複合式預留位置，請使用
專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。建議在每個可能為空的清單上使用。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建的
具名插圖）。`icon` 會繪製在圓形彩色容器內；`illustration` 則會
原樣繪製。`SearchEmptyContent` 與 `LoadingEmptyContent`
為預設變體。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="zh-tw" />

`fallback` 接收單一的 `FallbackProps` 物件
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

捕捉同步繪製錯誤。不會捕捉非同步或事件處理常式錯誤——
這類錯誤會交由全域 window 錯誤處理常式處理。
省略 `fallback` 即可使用內建的錯誤畫面（在開發模式下包含
堆疊詳細資訊）。

請在 outlet 周圍放置路由邊界，並將持續性的編輯器保留在
邊界外部。若新的 `resetKeys` 值導致失敗，邊界只會顯示一次
fallback。後續索引鍵的變更則會重設已顯示的 fallback。
這可防止在同一次更新期間重試失敗的路由。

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

線性與圓形變體；具備確定（determinate）與不確定（indeterminate）
模式。（沒有單一的 `<Progress>` 匯出——請選用特定元件。）

`CountdownRing` 是倒數至**截止時間**（`Date` 或 ISO
字串），而非持續時間：它能承受重新掛載與分頁退至背景的情況，
這兩種情況是一般計時持續時間的計時器容易出錯的地方。
`totalMs` 僅作為填充比例的分母——省略該屬性時，圓環會從全滿狀態
開始。當低於 `warningThresholdMs` 時會切換為 `warningColor`，
超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及
`change`（百分比，會連同方向一併呈現）、`icon`、
`color`、`subtitle` 與 `loading`。它擴充自
`Omit<CardProps, 'children'>`，因此 `title` 是一個有效的 prop——
繼承自 `Card`——但它代表的是*卡片標頭*，而非統計數據。
若給予磚塊元件 `title` 與 `total`，會渲染出一個帶有空白統計區域的標頭，
這也是為何傳錯成對屬性時乍看之下不會像是壞掉的原因。在窄容器中，`StatCard` 會使用行內容器查詢（`containerType: 'inline-size'`，當提供 `icon` 時設定 `containIntrinsicInlineSize: '12rem'`）：文字欄會自然換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架的最大寬度限制為 `maxWidth: '100%'`，而裝飾性的 `icon` 包裝器（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 標頭右上角插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的 props（`onClick`、`elevation`、
`sx` 等）都會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。
卡片通常會在 `<Grid>` 中排列——`<Card>` 本身不負責版面配置。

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
| `src` | `string` | — | 圖片網址；若無則退回顯示姓名縮寫 |
| `name` | `string` | — | 用於產生縮寫與 alt 文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示具有**確定性**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有大頭貼照，也能在視覺上辨識使用者。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 包裝了 MUI Badge（請使用 `badgeContent` / `variant="dot"`）。
若要顯示計數疊加層，使用 `<CountBadge>` 輔助元件（搭配 `count` /
`max`）會更順手；`<StatusDot>` 則會渲染獨立的狀態圓點：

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

`max` 會為超過上限的顯示數值加上 `+` 後綴（`99+`）；
`variant="dot"` 則只顯示彩色圓點而不顯示數字。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

這是底層的表格元件。對於大多數應用程式表格，建議優先使用
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或
`<AdminDataTable>`（從 `components/admin-filters` 重新匯出），
它們額外提供了篩選、排序、分頁與資料列操作功能。

`<Table>` 採用設定驅動——請傳入 `columns` + `data`（它不是 MUI 風格的 `<TableRow>` / `<TableCell>` 組合模式）：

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

從 Prism 0.4.13 起，請在識別每筆紀錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生列標頭，讓螢幕閱讀器在讀取其他欄位的測量值時能識別該筆紀錄。
此元件亦支援 `selectable`、`sortable`、`paginated`、
`rowGroup`（`{ key, label, header, collapsed? }` — 在目前頁面上為每個群組渲染一個已標記的 `<tbody>`，其中不可選取的 `data-group-header` 列會在 `TableViewport` 方向鍵導覽時被略過，且不計入分頁筆數，同時在資料列回呼中保留原始頁面索引）
與 `loading` props（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可透過鍵盤聚焦的 `TableViewport`，並提供可本地化的 `scrollLabel`。
分頁控制項維持在捲動區域之外，並會依據容器寬度自動調適（當省略 `onRowsPerPageChange` 時隱藏每頁筆數選擇器、去除重複的目前每頁筆數選項，並在重新開啟分頁選單時重設游標焦點）；
`maxHeight` 用於限制列高。固定標頭儲存格會使用不透明的主題表面色彩。
帶有 `onRowClick` 的資料列在本身聚焦時會接受非重複按壓的 `Enter` 與 `Space` 鍵（忽略長按產生的 `event.repeat`）；來自巢狀互動控制項（包含 `[role="combobox"]` 與 `[role="option"]`）的鍵盤事件則維持其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 來維持欄位的可讀性。
`AdminDataTable` 支援透過 `minWidth` 設定整個表格，以及透過 `ColumnDef.minWidth` 設定個別欄位。若為自行組合的 MUI 表格，請直接重複使用相同的捲動視區：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項放在 `TableViewport` 之外。它僅提供捲動區域，不負責資料列、排序或第二套分頁實作。

針對共享數值範圍的比較情境，若螢幕閱讀器使用者與一般視覺使用者都需要同時取得精確數值與視覺標記，`@omnitron-dev/prism/components/table`
（亦從 `@omnitron-dev/prism/components` 及套件根目錄重新匯出）匯出了
`ComparisonScale`（連同 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會渲染一個原生的 `<table>`，內含列標頭、裝飾性的 SVG 點狀圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列會使用四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；
`0` 會渲染於範圍起點，`null` 會渲染 `missingLabel`（預設為 `'—'`）且不顯示標記，而無效邊界、重複的 ID、不支援的形狀或超出範圍的數值皆會拋出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦從 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供一個建構於 `TableViewport` 之上的伺服器分頁、可排序且可選取的管理表格，具備明確的讀取狀態分離機制，確保在查詢或授權變更時絕不會洩漏過時的資料列或過早顯示的總數。

| 狀態 | Props | 渲染行為 |
| --- | --- | --- |
| 初次讀取或範圍變更 | `loading={true}`（優先於 `refreshing`） | 在表格上設定 `aria-busy="true"`，於忙碌中的表格外部渲染 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架列，並隱藏先前的資料列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（避免過早顯示 `0–0 of 0` 總數）。 |
| 重新整理同一授權頁面 | `refreshing={true}` 且包含已確認的 `data`（`loading={false}`） | 設定 `aria-busy="true"`，在表格外部播報 `refreshingLabel`（預設為 `'Refreshing data…'`，在窄視區會自然換行），將目前的資料列與範圍保持為唯讀可見狀態，停用排序、選取、`TableViewport` 鍵盤導覽與分頁（透過 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即關閉任何已開啟的 Portal 每頁筆數選單），隱藏 `bulkActions` 與部分 `loadError`，在 `<tbody>` 上設定 `inert`，將來自帶鍵值資料列或展開的帶鍵值明細列（`rowKey` 或 `row.id != null` / `data-keyed`，將互動列保持在 `tabIndex={-1}` 並為群組片段鍵值加上 `group:` 前綴）的鍵盤焦點暫存至 `TableViewport`（`[role="region"]`），並在乾淨的重新整理完成後將焦點還原至該確切的 DOM 節點（若發生分頁/排序變更、使用者互動或資料列遺失則取消還原），同時封鎖來自儲存格或展開列內部 **React portals** 的指標、點擊、變更、送出與鍵盤啟用事件（保留 `Tab` 與 `Escape` 用於焦點移動與關閉）。 |
| 重新整理但無可用資料列 | `refreshing={true}` 且 `data={[]}` | 僅渲染 `refreshingLabel` 狀態與 `aria-hidden` 骨架；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 確認為空的查詢結果 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 渲染 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，並呈現非互動式的純排序標頭。 |
| 後續空白頁面 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 播報 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`），並在 `page > 0` 時渲染可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），不顯示誤導性的範圍資訊。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）加上錯誤詳細資訊，抑制 `emptyMessage` 與分頁，並在 `page > 0` 時保持 `Previous page` 為啟用狀態。當 `data.length > 0` 時：在現有資料列上方渲染警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不會在內部快取先前的頁面。其分頁控制項會在省略 `onPageSizeChange` 時隱藏每頁筆數選擇器、去除重複的目前 `pageSize` 選項、在重新開啟時重設選單焦點、在讀取作業中斷時關閉開啟中的每頁筆數選單、於 `busy`/`loading` 期間將鍵盤觸發的分頁焦點暫存至 `TableViewport`，並在請求的頁面抵達後將焦點還原至對應的分頁按鈕（或當後續頁面變為空白時還原至空白頁面的 **Previous page** 按鈕）。**僅當**已驗證使用者、權限、工作區、篩選條件、排序與頁碼皆未變更時，才啟用 `refreshing`。只要上述任何一項發生變更，請清除先前的 `data`、`total`、`selectedKeys`、已開啟的資料列選單與 `loadError`，設定 `loading={true}`，並捨棄來自已被取代請求的延遲回應。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（色彩、格線、提示工具、字型）。請務必透過它進行設定，而非直接傳入原始 ApexCharts 選項，以維持主題風格的一致性。

獨立的 `components/chart` 進入點可避免將圖表納入應用程式的主要元件匯出桶（barrel）。繪圖函式庫會延遲載入。數值高度會在載入期間保留繪圖空間；封裝容器可在 flex/grid 工作區中收縮。提示工具與圖例會繼承作用中的主題，包含自訂 CSS 變數前綴。即使呼叫端啟用動畫，`prefers-reduced-motion` 仍會停用動畫。

針對維運時間序列，請使用直線、明確的單位以及本地／UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 與 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而圓餅圖／甜甜圈圖的頂層 `number[]` 則保持為數值）。遺漏的取樣點請使用 `null`（`y: null`）；切勿以零取代或將長段空白相連。當精確數值重要時，請提供無障礙名稱（`role="img"`、`aria-label`）及表格替代檢視。選取控制項應為位於圖片外部、可透過鍵盤操作的一般按鈕。`ChartLegends` 會自動折行長標籤。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型，請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是作為 **children** 傳入（而非 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 屬性 | 類型 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode`（投影片） | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟／索引狀態，再將 `getLightboxProps()` 展開傳入 `<Lightbox>`（其接收 `slides` 陣列）。此元件沒有 `controller` 屬性：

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

支援鍵盤導覽（方向鍵、Esc）、縮放控制、縮圖、計數器，以及選用的下載／分享按鈕。

### 地圖點選器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本機 GeoJSON 圖層上選取點位、平移地圖或清除選取。此範例使用隨附的地圖 Worker 與其自有資料執行。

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

新增功能包括：透過 `ratio` 設定長寬比容器（不會造成版面位移）、發生錯誤時的備援顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示 `fallback` 或 `src`/`srcSet` 為空時也會算繪）、預設延遲載入（可使用 `disableLazy` 停用），以及選用的載入 `placeholder`。（屬性名稱為 `ratio`，而非 `aspectRatio`。）來源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）會推進內部算繪世代（render generation），同步重新掛載底層的 `<img>` 並忽略已被取代請求的過時 `onLoad`/`onError` 回呼，避免在快速的 `A → B → A` 切換過程中閃現舊影像。

針對互動式頭像或橫幅的上傳／更換介面，請從 `@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`（以及 `Image` 與 `ImageWithDefault`）：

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

`ImageAction` 會將 `<Image>` 封裝在單一無障礙 `ButtonBase` 內，並帶有置中的 `CameraIcon`（支援 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；請將任何移除動作作為同層按鈕，而非將互動式元素巢狀置於其中。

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

每個標籤格式為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 比例調整標籤大小。`variant="list"` 則改為算繪排序清單。`onTagClick` 會接收完整的標籤物件。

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

| 屬性 | 類型 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]`（`{ name, href?, icon? }`） | — | 麵包屑路徑項目 |
| `heading` | `string` | — | 麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 維持最後一個麵包屑項目為可點擊狀態 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側動作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）可維持麵包屑連結在用戶端導覽。請為上層項目提供真實的目的地連結，並使目前頁面不設定 `href`。目前頁面會以 `aria-current="page"` 進行無障礙宣告。返回按鈕、麵包屑及收合的溢位連結均強制要求至少 `24 × 24` px 的互動目標尺寸。本網站已包含 Prism 修正，可在水合（hydration）前於作用中的主題下保持兩層級皆清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採設定驅動設計 —— 請傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` Hook 驅動開啟／錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。另亦匯出 `<ContextMenu>` 變體供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於具備深層導覽網站的多欄式下拉選單。它採設定驅動設計 —— 請傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中心的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定 `columns` 欄數）：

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

由 `data` 屬性驅動 —— 為區段陣列，每個區段包含選用的 `subheader` 及 `items` 陣列（啟用狀態會自動從路由器推導）：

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

您可以直接傳入 React 圖示元素，或傳入字串圖示鍵值並搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 對應表（若未提供 `render.navIcon`，字串鍵值將會算繪為純文字）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂部的載入進度條 —— 於路由切換期間顯示。請將來自路由器的目前 `pathname`（以及選用的 `search`）傳入此元件；當這些值變更時，進度條便會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採設定驅動設計 —— 請傳入 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可改為側邊步驟條。`StepperActions` 搭配 `useStepper` 可處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件 —— `<Tabs>` 會根據每個面板的 `value` / `label` 建立分頁列並算繪作用中的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理狀態時，`useTabs` Hook 可為您管理作用中分頁值的狀態。Prism 的 `MuiTab` 主題覆寫設定會在 `:focus-visible` / `.Mui-focusVisible` 上套用內縮的鍵盤焦點外框（`outlineOffset: -4`），使焦點環在可捲動分頁列（`.MuiTabs-scroller`）的兩側邊緣不會被裁切，同時不改變點擊目標範圍。

非受控分頁會自動選取一個啟用的項目。若所有項目皆已停用，則不會有作用中的面板。受控分頁若其 `value` 遺漏或處於停用狀態，同樣會讓所有內嵌面板保持未啟用。針對唯讀預覽或等待水合的檢視，請將選取項目保存在受控的 `value` 與 `onChange` 狀態中，同時於已停用的分頁列外部（或透過外部 `panelId`）算繪初始內容；待啟用分頁後便會啟用該選取項目。當省略 `content` 時，可在 `TabItem` 上傳入 `panelId` 以將分頁連結至外部面板；並可設定 `compactBelow`（`Breakpoint | number`）透過 `ResizeObserver` 量測分頁列的 flex 插槽寬度（不含 `action`），在低於門檻時切換為 `NativeSelect` —— 模式切換時會順暢轉移焦點、保留選取狀態且不觸發 `onChange`，並將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下均維持分頁形式）。

若需個別可關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該分頁的一部分，且當分頁取得焦點時，按下 **Delete** 會請求關閉。點擊關閉圖示不會選取未啟用的分頁。`closeDisabled` 會暫停關閉功能但保留選取功能；`closeLabel` 則提供在地化的無障礙名稱。相同選項亦適用於 `TabPanel` 子元件。關閉屬於一種請求：確認與移除操作（以及受控模式下的選取狀態）皆由呼叫端負責管理。移除後焦點會移至下一個可用分頁，若關閉最後一個分頁則移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的下一步動作。預設的分頁維持不可關閉。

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

將內容包覆在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` Hook 讀取目前進入可視區域的區段（`activeId`），以驅動您自訂的導覽列。沒有多合一的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前可視範圍內的區段。常用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂部 —— 請傳入來自路由器的目前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件用於在導覽時重設捲動位置 —— 它並非浮動的「回到頂部」按鈕。若需要該按鈕，請參閱 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲軸樣式設定。在使用精細指標裝置時，捲動軸滑塊在閒置時呈透明，並於滑鼠懸停在容器上或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠（scrollport）的尺寸。觸控輸入與強制色彩模式會保持原生控制項的可見性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍會明確隱藏捲軸並同時保留捲動功能。共用的 CSS 基準樣式會為巢狀溢位區域提供相同行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合 react-hook-form 的輸入元件**命名空間** —
你需要使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，
而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的
react-hook-form `FormProvider` 讀取資料：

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

可用的成員包括 `Field.Text`、`Field.Select`、
`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、
`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、
`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、
`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、
`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位皆擴充 MUI 的 `TextField` props，並額外支援以下屬性：

| Prop | 型別 | 說明 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你使用 [`<SchemaProvider>`](./forms.md) 包裝表單時，Zod
schema 的訊息會傳遞至各欄位（支援 i18n）；`rules`
則可針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／類別標籤晶片（並非 HTML 表單的 `<label>`）。搭配使用
`color` 與 `variant` 來呈現狀態膠囊標籤；`StatusLabel` 與
`BooleanLabel` 為內建預設樣式：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立匯入路徑為 `@omnitron-dev/prism/components/label`。支援的變體包含
`soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤會將半透明填色疊加在佈景主題的
paper 表面後計算對比度，而非僅以 paper 色彩本身計算。系統會為小型文字選擇對比度至少達 4.5:1 的色調，並在必要時使用 Prism 的擴展色階。這同時能妥善處理深色模式下色調角色反轉的預設樣式。Inverted 標籤則使用其白色表面作為對比基準。

色彩仍會綁定至佈景主題的 CSS 變數與自訂前綴。若一般 MUI 調色盤缺少合適色調，或是僅能由瀏覽器解析的品牌色彩，則會退回使用語意文字色。可使用 `sx` 覆寫外觀表現；變更表面或文字色彩時，請務必確認最終對比度。除了色彩外也請保留文字狀態說明，並在縮放的視覺化圖表中使用清晰易讀的文字尺寸。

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入後經過指定的毫秒數才觸發（接收原始字串）——省去在每個呼叫處手動串接 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則用於設定清除按鈕的提示名稱。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——將 hook 的回傳值展開傳入即可使用（日期為 Day.js 值）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話框在地化（包含首次開啟對話框時隨選載入 `@mui/x-date-pickers` 套件所需的 `loading`、`loadError` 與 `retry`——載入期間 Escape 與 Cancel 仍保持啟用，Apply 會等待欄位載入與驗證完成，若載入失敗則會顯示帶有重試控制項的 `role="alert"` 橫幅）。此外亦匯出了 `<DateRangeInput>`（雙欄位的行內表單元件，按下 Enter 或 Space 即可開啟對話框，且即使在載入期間也會同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

適用於「持續時間」類型的輸入（如 TTL、逾時設定）。值為**以秒為單位**的時間長度（`null` 代表永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 即可將單位字串在地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含靜態資源**——由使用端提供 `options` 清單（以及選用的 `getFlagSrc` 解析函式）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更回呼皆採用小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀轉譯器。`toolbar` prop 接受**預設組態**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非純陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；耗時高的持久化儲存或預覽應由宿主端進行防抖動處理，而非套用於權威草稿狀態本身。停用的工具列項目會直接將 `disabled` 轉發至 `ButtonBase`，使無法使用的指令在 Tab 導覽時被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，因此空的復原堆疊絕不會停用重做功能。

當路由不需要語法突顯或編輯功能時，可透過以下方式縮減打包體積：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可獲得相同的工具列預設組態與純文字可編輯程式碼區塊（同時保留程式碼區塊的語言屬性），而不必打包 lowlight 語法定義或語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可進行唯讀顯示，無須引入編輯器相依套件。

儲存格式採用 TipTap 的 JSON 文件——可在編輯與檢視模式間輕鬆攜帶、支援全文檢索索引，且比原始 HTML 更安全。
（轉譯器的匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯的程式碼，請在應用程式進入點匯入一次樣式表。轉譯器會根據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（可傳入支援路由的 `Link` 元件，讓內部連結保持在用戶端切換）。

若要在不載入語法突顯語法定義的情況下轉譯 Markdown 與淨化後的 HTML，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（連同 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"` 與選用的 `math`（搭配 `@omnitron-dev/prism/components/research/styles.css` 延遲載入 KaTeX，支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 與圍欄式 `math`/`latex`/`tex` 區塊，同時保護如 `\$5` 的貨幣數值，並在複製到剪貼簿時保留乾淨的 TeX 原始碼），同時省略 `rehype-highlight`（`content-renderer` 中的 `Markdown` 則是在 `MarkdownView` 外層包覆語法突顯功能，並共用相同的 `math` prop）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 加上平台 meta 鍵）自行管理開啟狀態——只需傳入 `actions` 即可：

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

每個動作物件的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵與 Enter 操作，按 Esc 關閉。若需受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——提供 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`），維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器定義為 `{ key, type, label, options?, … }`。此模組亦匯出適用於管理表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或可分別從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 單獨匯入 `AdminDataTable`，以及從 `@omnitron-dev/prism/components/admin-filters/status-chip` 單獨匯入 `StatusChip`，以避免將完整的篩選工具列與圖示 barrel 檔案打包進路由 chunk）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`），即可在地化列選取核取方塊與選取狀態朗讀提示。（本模組並未匯出 `<AdminFilters>`，也未內建「儲存為檢視」功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿剩餘空間；下拉選單與範圍控制項則會在溢位前先行收縮。每個工具列請使用單一防抖動搜尋欄位——待處理的防抖動編輯會綁定至其 `searchKey`，因此切換搜尋欄位、接收外部 `values` 更新或呼叫重設時，都會立即取消過時的待處理編輯；回傳確認的送出結果不會覆蓋較新的按鍵輸入，且觸發時會合併最新的非搜尋篩選值，而不會在無關的篩選器重新轉譯時重設防抖動計時器。

日期範圍會將值儲存為 `<key>From` 與 `<key>To`；數值範圍則儲存為 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起迄兩端的值，並保留其他篩選值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 即可在地化 `date-range` 輸入框與日曆彈出視窗；針對個別 `date-range` 項目設定的 `placeholder` 會覆寫共用的日期範圍佔位文字。不完整的單邊範圍（包含數值零）亦會視為啟用狀態且可被重設。`onReset` 則讓宿主端還原自訂預設值。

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

左右定位時請使用 `width`，上下定位時請使用 `height`
（沒有預設的 `size` prop）。可透過 `variant` prop 設定變體：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` — 推擠頁面內容
- `permanent` — 始終保持可見

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝器（提供一致的區段 `gap`，以及可選的 `fill`）。
它**不會**渲染標題／麵包屑標頭 — 請在其上方自行組合 `<Breadcrumbs>` + 標題，或使用版面配置元件。
若需麵包屑，請使用上方的獨立 `<Breadcrumbs>` 元件：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面導覽，並使用 `DocSectionNav` 呈現目前頁面內的標題導覽。
請為每個頁面提供穩定的 ID 與 `href`，使其能在新分頁中開啟，並將目前頁面的 ID 傳入 `activeId`。
若章節僅用於群組化主題，請提供其 `children` 並省略 `href`。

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

在靜態的 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式。
自訂索引也可使用相同行為。請將其根節點放置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題及第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標以及讀者的手動捲動位置。
若沒有收集渲染器或功能已停用，伺服器端的 hook 會回傳空物件。即使停用指令碼，目前的連結仍會保持標記並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（不存在 `<Accordion.Item>` 子元件）。
預設僅能單一展開；傳入 `multiple` 即可允許同時展開多個面板：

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
此外也匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派基於 `useId()` 的確定性 `id` 與 `aria-controls`，同時在 SSR 與 hydration 期間保持外層深層連結 `id` 的完整性。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（一個帶有動態漸層邊框的 `Box`）以及 `MotionLazy`（一個延遲載入 framer-motion 功能的 Provider；沒有通用的 `<Animate type="fade-up">` 進場動畫包裝器）：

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

以行內方式嵌入 SVG 並透過 CSS 遮罩套用顏色（預設使用 `currentColor` — 可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須為每種顏色匯出圖示複本即可著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內設定抽屜（包含佈景主題模式、版面配置、預設配色）。
請使用 `<SettingsProvider>` 包覆應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它 — 並不存在具備 `open`/`onClose` props 的單一 `<Settings>` 元件：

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

狀態由 Prism 設定儲存庫（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援，並會持久化儲存至 localStorage。
可在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），以在地化抽屜標題（已連結至 paper 的 `aria-labelledby`）、面板控制項與佈景主題模式名稱。

### 變更日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

渲染變更動態清單（沒有單一的 `<Changelog>` 元件 — 請以 `<ChangelogTimeline>` 搭配 `<ChangelogEntry>` 子元件進行組合）：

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

- **焦點管理** — 在強制回應對話框／抽屜中使用 `useFocusTrap`，並在關閉時透過 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）還原焦點。
- **鍵盤導覽** — 選單、分頁、步驟指示器、命令面板、燈箱皆具備完整鍵盤支援。
- **ARIA 角色** — 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`），用於純圖示按鈕與狀態指示器。
- **減少動態效果** — 動畫會遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／選擇器皆繼承 MUI v9 的無障礙基礎架構，開箱即符合 WCAG 2.1 AA 標準。

## Refs (React 19) {#refs-react-19}

每個 Prism 元件都透過標準的 `ref` prop 公開其底層 DOM 元素。
React 19 會直接透過 props 傳遞 `ref` — 不再需要額外層層包覆 `forwardRef`，呼叫端的消費者也不需要 `React.forwardRef`。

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

公開命令式控制代碼的元件會在其 props 介面中透過 `ref?: Ref<HandleType>` 欄位附加該控制代碼型別 — 呼叫端的使用體驗完全相同，消費者端也無須處理繁瑣的 `useImperativeHandle`。

## MUI v9 slot props {#mui-v9-slot-props}

針對支援插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。
舊式的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各處呼叫端時遷移至 `slotProps={{ input: { … } }}` 等格式。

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

下方控制項請使用元件的統一匯出入口。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

下列項目皆由 `@omnitron-dev/prism/components` 匯出，且未在上方單獨列為條目。此處列出它們的實際簽章而非虛構範例 — 重點在於說明它們的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的虛擬化視窗清單。會在資料列掛載時進行量測，因此**支援可變高度**，且單一資料列展開時不會破壞捲動行為。請保持 `getKey` 穩定並在重新排序時傳入新的 `items` 陣列，使快取的列高度量測結果在捲動與無關的父元件重新渲染期間得以保留。當父容器未限制高度時（例如在 Dialog 內），請設定 `maxHeight`（這會套用 `contain: 'content'` 而非 `'strict'`，使自動高度的可視區域保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 量測實際捲動距離，每次進入門檻範圍時觸發一次（當附加的尾端項目仍在範圍內時也會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元件包覆在格線儲存格中 |
| `ContentRoot` | styled `div` | 內容渲染器繪製內容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 具備可選精簡導覽軌的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `@omnitron-dev/prism/components` 與 `content-renderer`）包含語法突顯功能；`MarkdownView` **僅**從 `@omnitron-dev/prism/components/markdown-view` 匯出（不在 `@omnitron-dev/prism/components` 中），可渲染經過淨化處理的 Markdown + HTML 且不含語法突顯文法；兩者皆支援透過 `math` 延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集中渲染單一表情符號，無須載入選擇器的完整資料集（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 載入失敗狀態會依個別 `native` 字元隔離） |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當來源載入失敗時會退回顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於頁面流程內而非頁面邊緣的警示訊息。表單錯誤處理規範請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不依賴 Provider 的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 圖例列，可獨立於圖表之外使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini`
為主要導覽 API，已於前文說明。組成這些元件的零件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 也一併匯出，讓專案能建構四種預設樣式所未涵蓋的導覽結構。請僅在有此需求時才使用它們；預設元件本身已內建完整的無障礙行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面：[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 具型別文件 → React 路徑（並匯出獨立的 `ResearchDiagram`，支援 `embeddedMedia?: 'inline' | 'text'`，以在載入 Mermaid 前允許嚴格的純文字流程圖，同時將非 Mermaid 引擎維持為原始碼區塊）。請匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊、分頁、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會傳回文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學公式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼圍欄，已註冊的小工具（widget）則使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄。`:::note`、`:::warning` 與巢狀包含 `:::tab{label="..."}` 的 `:::tabs` 皆使用指令（directive）語法。自訂小工具是屬於主應用程式（host）的一般 React 元件，具備明確的版本化屬性驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個程序層級的狀態。`TipTapRenderer` 也公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援現有的全域註冊，而 `ResearchDocument` 則停用了繼承。

原始 HTML 與不支援的語法結構會保持非作用狀態並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式以及展開／大小限制下執行。Mermaid 原始碼無法變更繪製器設定；繪製出來的 SVG 會經過淨化並以隔離的 SVG 影像顯示，保留版面配置樣式而不會將文件控制的 CSS 插入頁面。互動元素與連結會被移除；瀏覽器的影像邊界會停用指令碼與外部資源。佈景主題變更會循序執行。圖表最高會以其原始寬度置中顯示，並在窄螢幕上先縮小至 75% 再進行水平捲動；自訂繪製器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當繪製使用明確 `{#id}` 標題錨點、命名空間片段連結與 Docusaurus 風格標註區塊（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、使用額外冒號的巢狀標註區塊、字面上未配對的起始標記、位於程式碼／數學公式／原始 HTML 內的完整圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的標註區塊）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的繪製，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時顯示圖片描述。原始碼／AST／區塊／邊的限制僅約束接受的輸入規模，**而非執行時間**：Mermaid 會在瀏覽器主執行緒上執行。主應用程式所屬的小工具必須獨立遵守主應用程式的無障礙、資源、網路與權限原則。此繪製器僅負責呈現，不提供證明檢查或特定領域的證明語意。不可變的修訂版本識別、摘要驗證、授權與發布皆由主應用程式負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

以區塊為導向的科學編輯器，採用 Tiptap/ProseMirror，並遵循與 `ResearchDocument` 相同的 Markdown、數學公式、圖表與小工具合約。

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

`initialSource` 刻意僅作為初始值，而非每次按鍵都會同步的受控字串。載入另一個版本或明確調解衝突時，請更換 React `key`。`onChange` 會接收一個同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業無需等待防抖（debounced）更新。請持久化儲存傳回的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突與協作皆由主應用程式負責。

| 屬性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照；請將最新的快照保留在 ref 中，以避免重新繪製整個應用程式。 |
| `ref` | `getSnapshot()`、`focus()` 與 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 程式碼單位計算的原始碼長度限制，受限於研究剖析器的全域上限。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且限定作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由主應用程式提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一上下文區塊邊欄（預設為 `true`）。隱藏時鍵盤指令仍可使用。 |
| `className`, `sx` | 相容於佈景主題的外觀自訂。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯結構。區塊方程式、圖表、已註冊小工具與不支援的語法會保留原始碼作為原子區塊，並附帶科學預覽與原始碼對話方塊。上下文邊欄會在游標停留或選取的區塊旁提供插入功能與區塊選單。拖曳握把即可重新排序；在觸控裝置上請使用選單。Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易，會拒絕過時的識別碼，並在移動段落後將游標保留於段落內。每個離散的區塊操作都是獨立的復原步驟，與相鄰的輸入動作分開記錄。`blockMenu` 與 `dragBlock` 標籤皆可進行在地化。整份文件只會掛載單一邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯皆為明確操作。切換至 `readOnly` 會關閉開啟中的編輯對話方塊並鎖定交易指令。不支援的表格跨欄／跨列與超出預算的操作會遭到拒絕，而非靜默展平或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected` 並保持對話方塊開啟，完整保留使用者的輸入內容。

未變動的區塊會保留原始的行尾符號與語法。已編輯的受支援區塊會使用 Markdown 跳脫字元進行序列化。這**並非**保證每次編輯後皆能精確保留位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明科學原始碼與受支援的格式皆會被保留。參考樣式連結、對齊表格與未知語法結構會保留為原始碼區塊，而不會被破壞性地近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式模型中自行維護不可變的版本識別與原始碼定位器。

科學預覽會在接近可視區域時啟用。React 不會針對每次交易重新繪製父層文件；未變更區塊的序列化結果會依不可變的 ProseMirror 節點進行快取。序列化與結構驗證的成本仍與文件大小成正比，且 React 節點檢視也有其執行成本。請將瀏覽器輸入延遲與剖析或序列化分開量測；本元件不保證常數時間編輯或支援任意大小的文件。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於具型別知識關聯的可設定 React Flow 畫布。資料模型獨立於 React Flow 節點座標。關聯是具備有序、具名輸入與輸出項目（occurrences）的一等節點；它不會被展平為互不相關的兩兩配對邊。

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

此元件不負責認證關聯的正確性。由主應用程式決定該關聯代表引用、假說、推導或其他關係。在不同角色中重複出現的參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參照。實體與關聯 ID 各自擁有獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的總數上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含取消選取。 |
| `layout` | 主應用程式為 `KnowledgeProjection` 提供的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標更新；並非語意圖形變更。 |
| `renderDetails` | 用於顯示所選物件的主應用程式檢閱器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經過量測的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 換行前的最大標籤寬度（以畫布單位計算）；預設為 240。 |
| `className`, `sx` | 樣式與佈景主題整合。 |

可搜尋的索引與圖譜共用選取狀態。展開控制項會開啟符合無障礙規範的全螢幕工作區，其對話方塊會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合會關閉對話方塊，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 進行這些控制項的在地化）。可透過鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方案。有限鄰域僅會在包含關聯的所有端點時才納入該關聯。UI 會明確回報被省略的關聯。大型圖譜會先以索引介面啟動，讓使用者從中選擇鄰域；該檢視中缺少某條邊並不代表該關係不存在。請僅傳入已授權的資料：此呈現預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線僅為決定性的起始版面配置，而非因果排序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經過量測的配置圖層。每個有序項目皆保留其完整文字與識別，包含重複的參與者。Prism 會量測實際繪製的標籤方塊、將過長的角色名稱換行，並將方塊配置於避開其他標籤與節點的位置。偏移的標籤會有虛線引導線連接至其自身路徑的中點。針對已量測的幾何形狀，此配置結果是決定性的；它並不保證全域最小化佈局，也不透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會變換同一套世界座標幾何。適應畫面控制項會將位於節點邊界外的標籤納入考量；後續的編輯會保留使用者的可視區域。所有納入的邊都會維持掛載狀態，因此可視區域剔除不會靜默捨棄角色或改變其配置位置。`visibleBudget` 仍會限制納入的關聯投影數量。選取線段即可檢閱其關聯與完整的有序連接埠清單；可搜尋的索引仍是鍵盤操作的替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器擴充了現有的 Tiptap/ProseMirror 技術堆疊，避免了第二套不相容的文件模型。BlockNote 在 ProseMirror 上提供了現成的區塊體驗；Lexical 提供了另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 和 Quill 則提供不同的整合合約。對於這類工作負載，沒有任何一套會自動更快。所選方案將 Prism 由宿主擁有的 MUI 設計、Markdown 保留與科學算繪維持在單一合約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了參考依據。

React Flow 用於可檢視的互動式關聯圖。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定的節點元件、記憶化投影與受限檢視提供了參考依據。在量測實際規模後，Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器仍然是彙總概覽的可行宿主層選擇。目前的元件並非無限制的百萬節點畫布，也不是語意推論引擎。這兩個元件皆支援由應用程式擁有的標籤、資料、原則與擴充功能登錄檔；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建構於開放原始碼 Tiptap/ProseMirror 核心之上的獨立實作介面，不包含付費的 Tiptap Notion 範本。區塊互動樣式既不是儲存格式，也不是證明模型。即時協作、持久區塊識別、離線草稿、特定領域的語意指令以及證明檢查皆需要明確的宿主協定，並非區塊控制項所預設包含。瀏覽器驗收測試套件涵蓋了實際拖曳、鍵盤移動、窄版深色版面配置、無障礙設計以及精確的序列化原始碼快照。另有一組 2000 個區塊的輸入範例記錄了從 beforeinput 到 animation frame 的耗時；這些僅為本機診斷量測結果，並非實地 INP 指標或「最快編輯器」的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件 / 輔助工具 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入以將其範圍限制於路由層級） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 單一表情符號字形算繪器，不含選擇器搜尋目錄 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經過消毒處理的 Markdown + HTML 算繪器，不含語法醒目提示文法（支援以 `math` 啟用延遲載入的 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 長寬比圖片與無障礙頭像/橫幅動作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 獨立的檔案上傳表單欄位，不含日期/時間選擇器或編輯器套件組合 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於小於 `sm` 斷點且使用 `<Dialog scroll="paper">` 的可重複使用行動版底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選擇性啟用的條狀標籤樣式輔助函式，用於讓無空白長標籤自動換行，同時維持圖示與刪除控制項不被壓縮 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，支援 `embeddedMedia="text"` 文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依優先順序排列且不重疊的地圖標籤配置，避開 MapLibre 控制項 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的結構化 TipTap 顯示元件，不含編輯器相依套件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 無障礙的共用範圍數值比較表格，搭配不同 SVG 形狀區分項目 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 無障礙的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`），並保留焦點位置 |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 與伺服器環境無關的精確十進位與代幣金額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 與伺服器環境無關的更新監視器工廠函式，不依賴 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 採用 CSS 捲動貼齊的水平項目軌道，支援響應式 `itemWidth` 與感應懸停的捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具備語系感知的倒數狀態條狀標籤，會在 `later` → `soon` → `urgent` → `overdue` 之間轉換並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可摺疊的 `tile`/`banner`/`compact` 版位插槽，具備維持版面配置的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控/非受控手風琴元件狀態輔助函式 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發與堆疊框架剖析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 劇透摺疊外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專屬的套件進入點匯入其元件。每個進入點在發佈建置中皆同時包含 JavaScript 與型別宣告，因此應用程式可以使用導覽、回饋與資料表格，而無需載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（以及 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 的專屬 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（對於不使用 `stylis-plugin-rtl` 的固定 LTR 應用程式，則可使用 `@omnitron-dev/prism/core/ltr`）來取得 `PrismProvider` 與其核心 hooks；使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基本元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面組合；使用 `@omnitron-dev/prism/state` 取得狀態儲存區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；並在需要避免用戶端 UI 相依性時使用與伺服器環境無關的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根桶狀匯出檔案（root barrel）仍維持相容，但選擇性匯入能讓使用端更精確地掌控其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件建構的全頁複合組件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` + 結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React hooks
- [佈景主題](./theme.md) — 色彩、排版與深色模式
