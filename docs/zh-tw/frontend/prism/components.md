---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的逐元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code**（原始碼）來檢視 TypeScript 實作。
即使停用 JavaScript，此參考文件仍可正常瀏覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入選項而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入資料 | [表單](#input--form) |
| 編排頁面配置 | [版面工具](#layout--utility) 或 [頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout) 或 [研究工作區](./research.md) |

如需完整的畫面區塊，請使用 [區塊](./blocks.md)。
在整合元件之前，請先查看[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例預設為有效狀態。選取 **Show validation error**（顯示驗證錯誤）即可檢視 `FormAlert`；該訊息僅屬於此範例。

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與色彩 |
| `title` | `ReactNode` | — | 粗體首行標題 |
| `onClose` | `() => void` | — | 顯示關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （依類型推導） | 自訂覆寫（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是顯示**行內**表單錯誤的標準元件——toast 或 snackbar 則保留給短暫的背景事件使用。其預設為 `severity="error"`；請透過 **children** 傳遞訊息（沒有 `error` 屬性）。可搭配 `react-hook-form` 使用：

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

當新版本建置送達時，應保持編輯器處於掛載狀態。每個應用程式只需建立一個監視器，並將其通知渲染在路由器之上。讀取函式由應用程式自行提供。在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，而 HTML 則包含對應的 `<meta name="build">` 標籤。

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

上述讀取函式僅比較建置 ID。若涉及維護作業，請使用明確授權或結束暫停狀態的可信任狀態端點。在啟用阻斷式回應之前，請先決定各狀態的顯示方式。

| 快照狀態 | 使用者看到的畫面 | 狀態變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的伺服器初始快照狀態。 |
| `scheduled` | 非阻斷式公告 | 選填的 `checkAt`（Epoch 毫秒）可要求再次讀取。到達該時間點不會自動啟動暫停。 |
| `holding` | 包含必填 `title` 的強制視窗 | 經過驗證的狀態，或在經過身分驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 暫停期間讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 附帶自訂操作按鈕的非阻斷式通知 | 偵測到不同的建置版本或發生 Vite 預載錯誤。僅靠資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨元件生命週期啟動並釋放觀察者。預設輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時為 5 秒。讀取逾時時間為 5 秒。當分頁隱藏或離線時會停止輪詢，並在恢復時重新檢查。單純的讀取失敗無法清除暫停狀態。請讓表單繼續掛載於強制視窗後方；按 Escape 鍵或點擊背景皆無法關閉該視窗。監視器絕不會自動重新載入分頁或重試使用者操作。若要在早期啟動模組或伺服器無關的程式碼中初始化監視器，而不引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它匯出與 `@omnitron-dev/prism/components/alert` 完全相同的工廠函式，同時將 `useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點中。請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，這是一個支援鍵盤無障礙操作的通知對話框，供 Console 與協作研究工作區使用。開啟對話框絕不會自動將項目標記為已讀；宿主端需提供經授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead` 以及選填的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 容器——在呼叫 `useSnackbar()` 之前，請先使用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包裹您的應用程式：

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
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 同時提供 `success` / `error` / `warning` / `info` / `close` 等快捷方法。您可以在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 為受控元件——請傳入 `open` / `onClose` / `onConfirm`（沒有 `useConfirmDialog` hook）：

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

`onConfirm` 可為非同步函式——傳入 `loading` 即可在等待完成期間顯示旋轉載入圖示。此外也匯出了預設的 `<DeleteDialog>` 元件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上傳入 `mobileSheet`（預設為 `false`）——或將 `@omnitron-dev/prism/components/confirm-dialog` 匯出的 `mobileDialogSheetSx` 輔助樣式套用至自訂 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——即可在 `sm` 斷點以下渲染底部工作表（最高 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`，內容可捲動且操作按鈕可自動換行），同時維持桌面版、`fullScreen` 與 `scroll="body"` 的行為不變。

針對需要在捲動佐證資料時仍保持標題與決策按鈕可見的長篇維運審查場景，`@omnitron-dev/prism/components/confirm-dialog` 亦匯出了 `<ReviewDialog>`：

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

當審查尚無法安全關閉時，請省略 `onClose`；對話框關閉後，焦點會透過 `useOverlayFocusReturn` 返回至觸發元素。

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

整合 Prism 主題的標準 MUI 工具提示。請包裹單一子元素（不可為 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條——典型用途為 Suspense 的 fallback 畫面：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 Portal 進行渲染，或透過 `slots.progress` / `slotProps.progress` 覆寫進度指示器。另外亦匯出 `SplashScreen`（品牌全螢幕載入畫面）與 `Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態佔位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。若是複合型佔位符，請使用專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。建議用於所有可能為空的清單。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（無內建具名插圖）。`icon` 會渲染於圓形彩色外框內；`illustration` 則會依原樣渲染。另有提供 `SearchEmptyContent` 與 `LoadingEmptyContent` 等預設變體。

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

用於捕捉同步渲染錯誤。不會捕捉非同步或事件處理函式的錯誤——這些錯誤會交由全域視窗錯誤處理器處理。省略 `fallback` 即可使用內建的錯誤畫面（在開發模式下會包含堆疊追蹤詳細資訊）。

請在 outlet 外層配置路由邊界，並將持久性編輯器保留在其外部。若新的 `resetKeys` 值導致錯誤發生，邊界只會顯示一次 fallback 畫面；後續當 keys 再次變更時，才會重設已顯示的 fallback。這可避免在同一次更新期間重複嘗試載入失敗的路由。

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

提供線性與環形變體，並支援確定（determinate）與不確定（indeterminate）進度模式。（未匯出單一的 `<Progress>` 元件——請依需求選擇特定元件。）

`CountdownRing` 是倒數至指定的**截止時間**（`Date` 或 ISO 字串），而非計算持續時間：即使發生元件重新掛載或分頁切換至背景，倒數仍能維持準確，這兩者都是傳統持續時間計時器容易出錯的情境。`totalMs` 僅作為計算填滿比例的分母——省略時圓環會從全滿狀態開始。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，渲染時附帶漲跌方向）、`icon`、`color`、`subtitle` 與 `loading`。它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 也是有效屬性（繼承自 `Card`），但它是*卡片標頭*而非統計數值。若誤傳入 `title` 與 `total`，卡片雖會顯示標頭但在下方呈現空白統計區域，這正是為何錯誤的屬性配對乍看之下不易察覺的原因。在窄版容器中，`StatCard` 會使用行內容器查詢（`containerType: 'inline-size'`，當提供 `icon` 時設定 `containIntrinsicInlineSize: '12rem'`）：文字欄位可乾淨換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架會限制在 `maxWidth: '100%'` 以內，且裝飾性的 `icon` 外框（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

`Card` 繼承自 MUI 的 `Card`，因此可直接傳入 MUI 屬性（`onClick`、`elevation`、`sx` 等）。另外亦匯出 `CardSection` 與 `StatCard`。卡片通常搭配 `<Grid>` 排列——`<Card>` 本身不負責版面配置。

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
| `src` | `string` | — | 圖片 URL；載入失敗或未提供時改顯示姓名縮寫 |
| `name` | `string` | — | 用於產生縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

縮寫備援顯示具有**確定性**——相同的名稱永遠會產生相同的背景色彩與縮寫，讓使用者即使沒有大頭貼也能在視覺上被清楚辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（使用 `badgeContent` / `variant="dot"`）。若要顯示數量疊加徽章，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則用於渲染獨立的狀態圓點：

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

`max` 會限制顯示數值上限並加上 `+` 後綴（例如 `99+`）；`variant="dot"` 則會顯示不含數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（自 `components/admin-filters` 重新匯出），它們會額外提供篩選、排序、分頁與資料列操作功能。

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

自 Prism 0.4.13 起，請在識別每筆記錄的欄位上設定 `rowHeader: true`。其儲存格會成為原生列標頭，讓螢幕閱讀器在讀取其他欄位的量測值時也能識別該筆記錄。此元件亦支援 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }`——會在目前頁面為每個群組算繪一個帶有標籤的 `<tbody>`，其中不可選取的 `data-group-header` 資料列會被 `TableViewport` 的方向鍵導覽略過並排除在分頁計數之外，同時在資料列回呼函式中保留原始的頁面索引）以及 `loading` props（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可由鍵盤聚焦的 `TableViewport`，並提供可本地化的 `scrollLabel`。分頁元件保留在捲動區域之外，並會自動適應容器寬度；`maxHeight` 用於限制資料列區域的高度。黏性標頭儲存格使用不透明的主題表面樣式。帶有 `onRowClick` 的資料列在資料列本身獲得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原有行為。

使用 `TableColumn.minWidth` 或表格的 `sx` 來確保欄位內容易於閱讀。`AdminDataTable` 支援為表格整體設定 `minWidth`，並支援為個別欄位設定 `ColumnDef.minWidth`。若要自行組合 MUI 表格，可直接重複使用相同的檢視區元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁元件保持在 `TableViewport` 之外。它僅提供捲動區域，不負責資料列資料、排序或第二套分頁實作。

針對共用範圍的數值比較（螢幕閱讀器使用者與視力正常之讀者皆需在視覺標記旁檢視精確數值），`@omnitron-dev/prism/components/table`（亦從 `@omnitron-dev/prism/components` 與根進入點重新匯出）匯出了 `ComparisonScale`（以及 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會算繪原生的 `<table>`，包含列標頭、裝飾性 SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列會使用四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會算繪在範圍起點，`null` 會算繪 `missingLabel`（預設為 `'—'`）且不顯示標記，而無效的邊界、重複的 ID、不支援的形狀或超出範圍的數值都會擲出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦從 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供一個建置於 `TableViewport` 之上的管理用表格，支援伺服器端分頁、排序與選取，並具備明確的讀取狀態分離機制，確保過時的資料列與過早出現的總計數量不會在查詢或授權變更時外洩。

| 狀態 | Props | 算繪行為 |
| --- | --- | --- |
| 首次讀取或範圍變更 | `loading={true}`（優先於 `refreshing`） | 在表格上設定 `aria-busy="true"`，於忙碌中的表格外部算繪 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架列，並隱藏先前的資料列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（抑制過早顯示的 `0–0 of 0` 總數）。 |
| 同一已授權頁面重新整理 | `refreshing={true}` 且包含已確認的 `data`（`loading={false}`） | 設定 `aria-busy="true"`，在表格外部播報 `refreshingLabel`（預設為 `'Refreshing data…'`），將目前資料列與範圍保持為唯讀可見狀態，停用排序、選取、`TableViewport` 鍵盤導覽與分頁，隱藏 `bulkActions` 與部分 `loadError`，在 `<tbody>` 上設定 `inert`，並封鎖儲存格或展開列內 **React portals** 觸發的指標、點擊、變更、送出與鍵盤啟用事件（保留 `Tab` 與 `Escape` 用於焦點移動與關閉操作）。 |
| 重新整理但無可用資料列 | `refreshing={true}` 且 `data={[]}` | 僅算繪 `refreshingLabel` 狀態與 `aria-hidden` 骨架畫面；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 已確認為空的查詢 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 算繪 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，並使用不可互動的純文字排序標頭。 |
| 後續頁面為空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 當 `page > 0` 時，播報 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`）並算繪可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），不顯示誤導性的筆數範圍。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）加上錯誤詳情，隱藏 `emptyMessage` 與分頁，並在 `page > 0` 時維持 `Previous page` 為啟用狀態。當 `data.length > 0` 時：在現有資料列上方算繪警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不會在內部快取先前的頁面。**僅在**已驗證使用者、權限、工作區、篩選條件、排序與頁碼皆未變更時，才啟用 `refreshing`。只要上述任何一項發生變更，請清除先前的 `data`、`total`、`selectedKeys`、已開啟的資料列選單與 `loadError`，設定 `loading={true}`，並捨棄已被取代請求的延遲回應。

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

具備主題感知預設值的 ApexCharts 包裝元件。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（色彩、格線、工具提示、字型）。請務必透過它進行設定，而非直接傳入原始的 ApexCharts 選項——這能維持主題樣式的一致性。

獨立的 `components/chart` 進入點可避免將圖表打包進應用程式的主要元件桶（barrel）中。繪圖函式庫會採用延遲載入。數值高度會在載入期間保留圖表空間；包裝容器可在 flex/grid 工作區內縮小。工具提示與圖例會繼承使用中的主題，包括自訂 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會停用動畫效果。

對於維運時間序列圖表，請使用直線、明確的單位以及本地/UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層的 `number[]` 則維持純數值以供圓餅圖/環圈圖使用）。針對遺失的取樣點請使用 `null`（`y: null`）；切勿以零代替或直接連線跨越長段空白。當精確數值很重要時，請提供無障礙名稱（`role="img"`、`aria-label`）以及替代的表格檢視方式。選取控制項應為圖片外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動對過長的標籤進行換行。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片以 **children** 形式傳入（而非 `slides` 陣列 prop）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 類型 | 預設值 |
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

使用 `useLightbox` 驅動開啟/索引狀態，然後將 `getLightboxProps()` 展開傳遞給 `<Lightbox>`（其接收一個 `slides` 陣列）。沒有 `controller` prop：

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

支援鍵盤導覽（方向鍵、Esc）、縮放控制項、縮圖、計數器，以及選用的下載/分享按鈕。

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本機 GeoJSON 圖層上選擇一個點位、平移地圖或清除選取。此範例使用隨附打包的地圖 worker 與其專屬資料執行。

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

新增功能：透過 `ratio` 提供長寬比容器（避免版面配置偏移）、錯誤時的備援顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示 `fallback` 或 `src`/`srcSet` 為空時也會算繪）、預設延遲載入（可使用 `disableLazy` 停用），以及選用的載入中 `placeholder`。（prop 名稱為 `ratio`——而非 `aspectRatio`。）來源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）會推進內部的算繪世代，同步重新掛載底層的 `<img>` 並忽略來自已被取代請求的過時 `onLoad`/`onError` 回呼，藉此避免在快速的 `A → B → A` 切換過程中閃現過時像素。

對於互動式頭像或橫幅上傳/變更介面，請從 `@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`（與 `Image` 及 `ImageWithDefault` 一同匯出）：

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

`ImageAction` 會將 `<Image>` 包裝在單一無障礙 `ButtonBase` 中，並帶有置中的 `CameraIcon`（支援 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；請將任何移除操作保留為同層按鈕，而非將互動式元素巢狀放置於其內部。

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

每個標籤皆為 `{ id, name, slug, postCount, … }`；標籤雲會依據 `postCount` 的比例決定標籤大小。`variant="list"` 則會改為算繪排序清單。`onTagClick` 會接收完整的標籤物件。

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

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑項目 |
| `heading` | `string` | — | 顯示於麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 讓最後一個麵包屑保持可點擊狀態 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）可讓麵包屑連結維持在用戶端導覽。請為上層項目提供實際的目標位置，並讓目前頁面不設定 `href`。目前頁面會以 `aria-current="page"` 進行無障礙宣告。返回、麵包屑與收合的溢位連結皆強制維持至少 `24 × 24` px 的互動目標尺寸。本網站已包含 Prism 的修正機制，能在水合（hydration）完成前確保兩個層級在目前使用的佈景主題下都清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 控制開啟與錨點狀態。此元件沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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

項目結構為 `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。另外也匯出了用於右鍵選單的 `<ContextMenu>` 變體。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄式下拉選單。它採用設定驅動——請傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動切換），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽入口的精簡卡片。`<NavCard>` 透過 `to` 與 `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行排列（而非固定的 `columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件，您也可以單獨使用：

由 `data` 屬性驅動——為一個區段陣列，每個區段包含選用的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定版面配置的變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端的載入進度條——會在路由切換期間顯示。請將來自路由器的目前 `pathname`（以及選用的 `search`）傳入；當這些值變更時進度條即會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動——傳入 `steps` 陣列即可（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；若需側邊垂直步驟條，請傳入 `orientation="vertical"`。`StepperActions` 與 `useStepper` 涵蓋了下一步／上一步／重設的狀態串接。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或直接組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立分頁列並渲染目前啟用的面板。`onChange` 會直接收到新的值。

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

當您需要在元件外部管理目前啟用的分頁值狀態時，可使用 `useTabs` hook。

非受控分頁會自動選取一個未停用的項目；若所有項目皆已停用，則不會有任何啟用中的面板。受控分頁若指定的 `value` 缺失或已停用，同樣會使所有內嵌面板保持未啟用狀態。針對唯讀預覽或等待水合（hydration）的檢視，請將選取項目維持在受控的 `value` 與 `onChange` 狀態中，同時在已停用的分頁列外部（或透過外部 `panelId`）渲染初始內容；之後啟用分頁時便會啟用該選取項目。當省略 `content` 時，可在 `TabItem` 上傳入 `panelId` 以將分頁連結至外部面板；設定 `compactBelow`（`Breakpoint | number`）則會透過 `ResizeObserver` 量測分頁列的 flex 插槽寬度（不含 `action`），並在低於門檻時切換為 `NativeSelect`——在模式切換時平順轉移焦點、在不觸發 `onChange` 的情況下保留選取項目，並將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下都會維持分頁形式）。

若需個別可關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示為該分頁的一部分，且當分頁取得焦點時，按下 **Delete** 鍵會發出關閉請求。點擊關閉按鈕不會選取未啟用的分頁。`closeDisabled` 可暫停關閉功能但仍允許選取；`closeLabel` 可提供在地化的無障礙名稱。相同的選項也適用於 `TabPanel` 子元件。關閉僅為一項請求：由呼叫端負責確認與移除作業，以及在受控模式下處理選取狀態。移除後焦點會移至下一個可用分頁，若關閉的是最後一個分頁則會移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或另一個符合邏輯的下一個操作。預設情況下分頁仍為不可關閉。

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

將內容包裹在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取目前進入可視範圍的區段（`activeId`）來驅動您自己的導覽列。目前沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

每當路由變更時將視窗捲動回頂端——請從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件僅於導覽時重設捲動位置——它並非浮動的「回到頂端」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

原生捲動的跨瀏覽器樣式設定。在使用精確指標裝置時，捲軸滑塊在閒置時為透明，並於滑鼠懸停在容器上方或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠（scrollport）的尺寸。觸控輸入與強制色彩（forced-colors）模式會保留原生控制項的可見性與可探索性。

`autoHide` 預設為 `true`；若要讓捲軸滑塊持續顯示，請設定 `autoHide={false}`。`hideScrollbar` 仍可在保留捲動功能的同時明確隱藏捲軸。共用的 CSS 基準樣式會讓巢狀溢位區域具有相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是一個與 react-hook-form 整合的輸入元件**命名空間**——您會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

可用成員包括 `Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位皆擴充 MUI 的 `TextField` props，並額外支援以下屬性：

| Prop | 型別 | 備註 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您將表單包裹在 [`<SchemaProvider>`](./forms.md) 中時，Zod schema 的錯誤訊息會自動傳遞至各欄位（支援 i18n）；若設定 `rules`，則會針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（並非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 來呈現狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為內建預設樣式：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。支援的變體包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色的 soft 標籤會將半透明填色疊加於佈景主題的紙張背景表面（paper surface）上後，再計算對比度，而非僅依據紙張背景色本身。它們會挑選小字體至少具備 4.5:1 對比度的色調，並在必要時使用 Prism 的延伸色調色階；這也同時涵蓋在深色模式下具有反轉色調角色的預設樣式。`inverted` 標籤則會使用其白色表面作為對比度比較的基準。

色彩仍會綁定至佈景主題的 CSS 變數與自訂前綴。若一般 MUI 調色盤缺少合適的色調，或屬於僅能由瀏覽器解析的品牌色彩，則會退回使用語意文字色。可使用 `sx` 覆寫呈現樣式；變更表面或文字色彩時，請務必確認最終的對比度。請在色彩之外一併保留文字狀態說明，並在縮放後的視覺化圖表中維持清晰易讀的字體大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

具備防抖（debounce）機制與清除按鈕的搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在停止輸入後的指定毫秒數後觸發（並接收原始字串），省去在每個呼叫端手動串接 `useDebounce` 的麻煩。元件已內建清除按鈕。`aria-label` 可獨立於 placeholder 之外為輸入框命名；`clearTooltip` 則用於指定清除按鈕的提示文字。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——將該 hook 的回傳值展開傳入即可（日期皆為 Day.js 物件值）：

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

`variant` 可設為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話框在地化（包含首次開啟對話框時隨需載入 `@mui/x-date-pickers` 套件所需的 `loading`、`loadError` 與 `retry`——載入期間 Escape 鍵與取消按鈕仍保持可用，套用按鈕會等到欄位載入並驗證完成後才生效，且載入失敗時會顯示帶有重試控制項的 `role="alert"` 橫幅）。此外亦匯出 `<DateRangeInput>`（雙欄位的行內表單元件，按下 Enter 或 Space 會開啟對話框，且即使在載入期間也能同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於輸入持續時間（如 TTL、逾時時間）。其值為**以秒為單位**的持續時間（`null` 表示永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收一個 `number | null` 值（單位為秒）。傳入 `labels` 即可將單位字串在地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

支援國旗圖示與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含任何靜態資源**——需由使用端提供 `options` 清單（以及可選的 `getFlagSrc` 解析函式）；Prism 本身不會打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更事件傳遞的皆為小寫 ISO 3166-1 alpha-2 國家代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀檢視渲染器。`toolbar` prop 接受**預設集**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非單純的陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；若需針對耗時的持久化儲存或預覽進行防抖處理，請在宿主端實作，而非對權威草稿本身進行防抖。停用的工具列項目會直接將 `disabled` 轉發至 `ButtonBase`，因此無法使用的指令會在 Tab 鍵導覽時被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，確保空的復原堆疊絕不會停用重做功能。

當特定路由不需要語法高亮或編輯功能以縮小打包體積時：

- 可從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，以取得相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），而無需打包 lowlight 語法定義或語言選擇器。
- 可從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，以進行唯讀顯示而不引入編輯器相依套件。

儲存格式為 TipTap 的 JSON 文件——可在編輯與檢視模式之間無縫攜帶、支援全文檢索索引，且比原始 HTML 更安全。（渲染器的匯出名稱為 `TipTapRenderer`——請注意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用的進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法高亮的程式碼，請在應用程式進入點匯入一次樣式表。渲染器會依據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props 包含：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（傳入具備路由感知能力的 `Link` 元件，可讓內部連結維持在用戶端進行導覽）。

若需渲染 Markdown 與經過淨化處理的 HTML 且不需要語法高亮定義，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（連同 `MarkdownProps`）——其執行流程為 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"` 以及可選的 `math`（會延遲載入 KaTeX 並搭配 `@omnitron-dev/prism/components/research/styles.css`，以支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 與圍欄式 `math`/`latex`/`tex` 區塊，同時避開如 `\$5` 這類貨幣金額格式，並在複製到剪貼簿時保留乾淨的 TeX 語法），同時略過 `rehype-highlight`（`content-renderer` 中的 `Markdown` 是在 `MarkdownView` 外層加上語法高亮功能，並共用相同的 `math` prop）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 搭配平台的 meta 鍵）自行管理開啟狀態——您只需傳入 `actions`：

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

每個操作項目的格式為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵搭配 Enter 選取，按 Esc 關閉。若需受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選條件的格式為 `{ key, type, label, options?, … }`。此模組亦匯出 `AdminDataTable`、`StatusChip` 與 `AmountCell` 供管理表格介面使用（您也可以單獨從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 匯入 `AdminDataTable`，以及從 `@omnitron-dev/prism/components/admin-filters/status-chip` 匯入 `StatusChip`，以避免將完整的篩選工具列與圖示彙整模組打包進路由區塊中）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可將列選取核取方塊與選取狀態朗讀提示在地化。（元件並未匯出 `<AdminFilters>`，也沒有內建另存檢視功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸填滿剩餘空間；選取與範圍控制項則會在溢位前自動收縮。每個工具列請只使用一個防抖搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍則會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時，會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可將 `date-range` 輸入框與行事曆彈出視窗在地化；個別 `date-range` 篩選項目上的 `placeholder` 會覆寫共用的日期範圍佔位文字。僅填寫單邊的部分範圍（包含數值 0）亦視為啟用狀態並可予以重設。`onReset` 則可讓宿主端還原為自訂的預設值。

## 版面配置與公用元件 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板 —— 支援左、右、上、下四個方向：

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

左/右錨點請使用 `width`，上/下錨點請使用 `height`
（沒有預設的 `size` 屬性）。透過 `variant` 屬性設定變體：
- `temporary`（預設）—— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` —— 推移頁面內容
- `permanent` —— 始終保持可見

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具備一致的區段 `gap`，
以及選用的 `fill`）。它**不會**渲染標題或麵包屑
頁首 —— 請在其上方組合 `<Breadcrumbs>` 與標題，或使用版面配置元件。
若需麵包屑，請使用獨立的 `<Breadcrumbs>` 元件（見上方）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 來導覽頁面，並使用 `DocSectionNav` 來導覽目前頁面中的標題。
為每個頁面指定一個穩定的 ID 和 `href`，使其可以在另一個分頁中開啟。
將目前頁面 ID 傳入作為 `activeId`。對於僅用於分組主題的章節，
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

在使用靜態 Lumen 版面配置時，`DocSidebar` 會自動為目前頁面註冊
初始化程式。自訂索引也可以使用相同的行為。
請將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的
標題與第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化程式。它會尊重鍵盤焦點、
側邊欄內的片段目標以及讀者的手動捲動位置。在沒有收集式渲染器或停用時，
伺服器 Hook 會回傳空物件。當停用指令碼時，目前的連結仍會保持標記且可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 —— 請傳入 `items` 陣列（沒有
`<Accordion.Item>` 子元件）。預設為單一展開；傳入
`multiple` 即可允許同時展開多個面板：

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
另外也匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派
基於 `useId()` 的確定性 `id` 與 `aria-controls`，
同時在 SSR 與水合（hydration）期間保留任何外部深層連結 `id` 的完整性。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder` —— 一個帶有
動畫漸層邊框的 `Box` —— 以及 `MotionLazy`，一個延遲載入
framer-motion 功能的提供者（沒有通用的
`<Animate type="fade-up">` 進場包裝元件）：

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

內嵌 SVG 並透過 CSS 遮罩套用色彩（預設使用
`currentColor` —— 可傳入任何 CSS 色彩，例如透過 `sx` 傳入主題
權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須為每種顏色匯出個別副本，即可為圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（主題模式、版面配置、色彩預設組）。
使用 `<SettingsProvider>` 包裹應用程式、掛載一次 `<SettingsDrawer>`，
並透過 `useSettingsDrawer` Hook 開啟它 —— 沒有帶有 `open`/`onClose` 屬性的
單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）
支援，並持久化至 localStorage。在 `<SettingsDrawer>` 上傳入 `labels`
（`title`、`reset`、`resetSettings`、`closeSettings`、
`close`、`mode`、`colorMode`、`light`、`dark`、`system`）即可將抽屜標題
（綁定至 paper `aria-labelledby`）、面板控制項與主題模式名稱在地化。

### 變更日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

渲染變更動態消息（沒有單一的 `<Changelog>`
元件 —— 請以 `<ChangelogEntry>` 子元件組合
`<ChangelogTimeline>`）：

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

## 無障礙設計 — 涵蓋整個目錄 {#accessibility--across-the-catalog}

每個互動式元件皆具備：

- **焦點管理** —— 對話框與抽屜中的 `useFocusTrap`，
  以及關閉時的 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** —— 針對選單、分頁、步驟器、
  命令面板與燈箱提供完整支援。
- **ARIA 角色** —— 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** —— 為純圖示按鈕與狀態指示器提供 `srOnly` 樣式輔助函式、
  `SkipLink` 與 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **減少動態效果** —— 動畫會尊重 `prefers-reduced-motion` 設定。

按鈕 / 輸入框 / 下拉選單繼承了 MUI v9 的無障礙基礎，
開箱即符合 WCAG 2.1 AA 標準。

## Refs (React 19) {#refs-react-19}

每個 Prism 元件都會透過標準的 `ref` 屬性公開其底層 DOM 元素。
React 19 直接透過 props 傳遞 `ref` —— **不需要額外的 `forwardRef` 包裝層**，
呼叫端也不需要使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會透過 props 介面上的
`ref?: Ref<HandleType>` 欄位附加控制代碼型別 ——
呼叫端具備完全相同的使用體驗，且無需繁瑣的 `useImperativeHandle` 儀式。

## MUI v9 slot props {#mui-v9-slot-props}

對於支援插槽的元件（`<TextField>`、`<Select>`、
`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。
舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 ——
建議在修改各呼叫端時逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

相同的遷移也適用於 Tabs（`TabIndicatorProps` →
`slotProps.indicator`）、Modal/Drawer/Popover
（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete
（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

以下控制項請使用元件匯總檔（barrel）。[套件索引](../../reference/api-index.mdx)列出了大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下元件匯出自 `@omnitron-dev/prism/components`，但在上方並無獨立章節。
此處列出其實際簽章而非虛構範例 —— 只是補充說明它們確實存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時進行測量，因此**支援可變高度**，且列展開時不會破壞捲動位置。請保持 `getKey` 穩定並在重新排序時傳入新的 `items` 陣列，使快取的列測量結果在捲動與無關的父層重新渲染期間得以保留。當父層沒有高度限制時（例如在 Dialog 內），請設定 `maxHeight`（會套用 `contain: 'content'` 而非 `'strict'`，使自動高度的檢視區保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 測量實際捲動距離，並在每次進入閾值範圍時觸發一次（當附加的尾端項目仍在範圍內時也會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹在格線儲存格中 |
| `ContentRoot` | styled `div` | 內容渲染器繪製目標的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡側欄軌的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `content-renderer`）額外提供語法醒目提示；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）在不載入語法高亮規則的情況下渲染經淨化的 Markdown 與 HTML；兩者皆支援以 `math` 延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 在不載入選擇器資料集的情況下顯示來自指定圖示集的單一表情符號（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 失敗狀態會依據每個 `native` 字元獨立隔離） |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會退回顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入於文件流中而非頁面邊緣的警示訊息。表單錯誤處理規範請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不需提供者的通知列 —— 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini`
屬於導覽 API，已於上方說明。構成它們的基礎零件 —— `Nav`、`NavList`、`NavSubList`、
`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、
`NavArrow`、`NavSubheader` —— 皆有匯出，讓專案能建構四種預設樣式所未涵蓋的導覽結構。
僅在有該需求時再使用這些零件；預設元件已內建完整的無障礙行為。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 擁有專屬文件頁面：
[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 型別化文件 → React 路徑（並匯出獨立的 `ResearchDiagram`，支援 `embeddedMedia?: 'inline' | 'text'`，以在載入 Mermaid 之前允許嚴格的純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊）。匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊、分頁、KaTeX 與嚴格的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

使用 `$...$` / `$$...$$` 表示數學式、使用 `mermaid` 圍欄表示圖表，並使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 圍欄表示已註冊的小工具。`:::note`、`:::warning` 以及帶有巢狀 `:::tab{label="..."}` 的 `:::tabs` 使用指令語法。自訂小工具為一般由宿主擁有的 React 元件，並具備明確的版本化屬性驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個處理程序的共用狀態。`TipTapRenderer` 亦公開 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援現有的全域註冊，而 `ResearchDocument` 會停用繼承。

原始 HTML 與不支援的語法結構會保持靜態並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式與設有展開/大小限制的情況下執行。Mermaid 原始碼無法變更渲染器組態；渲染後的 SVG 會經過清理並顯示為隔離的 SVG 影像，在保留版面配置樣式的同時，不會將文件控制的 CSS 插入頁面中。主動式元素與連結會被移除；瀏覽器影像邊界會停用指令碼與外部資源。佈景主題變更會序列處理。圖表會置中顯示至其自然寬度，並在窄螢幕上先縮放至 75% 後才水平捲動；自訂渲染器可重複使用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當渲染使用明確 `{#id}` 標題錨點、命名空間片段連結以及 Docusaurus 風格標註區塊（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、帶有額外冒號的巢狀標註區塊、未配對的字面起始符號、位於程式碼/數學式/原始 HTML 內的完整圍欄，以及緊接在完整 HTML 註解或簡單配對 `<div>` 之後的標註區塊）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的渲染，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，以顯示影像描述同時維持一般連結可點擊。原始碼/AST/區塊/邊界限制僅約束可接受的輸入量，**並不限制執行時間**：Mermaid 在瀏覽器主執行緒上執行。由宿主擁有的小工具必須獨立遵守宿主的無障礙性、資源、網路與權限政策。此渲染器僅提供呈現功能，而非證明檢查或特定領域的證明語意。宿主負責不可變的修訂版身分、摘要驗證、授權與發布。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

使用 Tiptap/ProseMirror 的區塊導向科學編輯器，並採用與 `ResearchDocument` 相同的 Markdown、數學式、圖表與小工具合約。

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

`initialSource` 刻意設計為初始值，而非每次按鍵時受控的字串。載入另一個版本或明確協調衝突時，請替換 React `key`。`onChange` 會接收一個同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存操作不需要等待防抖（debounce）更新。請保存回傳的 Markdown，而非內部的 ProseMirror JSON。宿主負責修訂版、授權、儲存請求、衝突處理與協作。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照；請將最新快照保存在 ref 中，以避免重新渲染整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 程式碼單位計算的原始碼長度上限，受限於研究解析器的全域上限。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具備作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主額外提供的 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一內容關聯的區塊邊欄（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 與佈景主題相容的外觀自訂。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具與不支援的語法會將原始碼保留為不可分割的原子區塊，並附帶科學預覽與原始碼對話框。內容關聯邊欄會在游標停留或選取的區塊處提供插入功能與區塊選單。拖曳握把即可重新排序；在觸控裝置上請使用選單。Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於身分的 ProseMirror 交易、會拒絕過時身分，並在移動段落後保留其中的游標位置。每個獨立的區塊操作都是獨立的復原步驟，與相鄰的打字輸入分開。`blockMenu` 與 `dragBlock` 標籤皆可本地化。整份文件只會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼編輯皆為明確操作。切換至 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄與超出預算的操作會被拒絕，而非靜默壓平或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected` 並保持對話框開啟，完整保留使用者的輸入。

未觸動的區塊會保留原始的換行符號與語法。已編輯的支援區塊則會以 Markdown 跳脫字元序列化。這**並非**保證每次編輯後都維持完全一致的位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明的科學原始碼與支援的格式會被保留。參考樣式連結、對齊表格與未知語法結構會維持為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式模型中保留不可變的版本身分與原始碼定位器。

科學預覽會在接近可視區域時啟用。React 不會針對每筆交易重新渲染父層文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵進行快取。序列化與結構驗證仍具有與文件大小成正比的成本，而 React 節點檢視亦有所開銷。請將瀏覽器輸入延遲與解析或序列化分開量測；本元件不保證常數時間編輯或任意大小的文件效能。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於呈現型別化知識關聯的可組態 React Flow 畫布。其資料模型獨立於 React Flow 節點座標。關聯是具備有序且具名之輸入與輸出出現項的第一級節點；它不會被壓平為彼此無關的成對邊線。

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

此元件不會認證該關聯的性質。由宿主決定它代表引用、假說、推導或其他關聯。不同角色中的重複參與者會被保留，且允許存在循環。輸入驗證會拒絕重複身分與懸空參照。實體與關聯 ID 擁有獨立的命名空間。

| Prop | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體加上關聯節點上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；並非語意圖形異動。 |
| `renderDetails` | 用於所選物件的宿主檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 量測後的角色標籤與節點之間在畫布空間中的最小間距；預設為 8。 |
| `edgeLabelMaxWidth` | 換行前的最大標籤寬度，以畫布單位計算；預設為 240。 |
| `className`, `sx` | 樣式與佈景主題整合。 |

可搜尋索引與圖譜共用選取狀態。展開控制項會開啟無障礙的全螢幕工作區，其對話框會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按 Escape 或「收合」會關閉對話框並將鍵盤焦點還原至展開按鈕（`labels.title`、`labels.expand` 與 `labels.collapse` 用於在地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽以外的替代方案。有界鄰域僅會在關聯的所有端點都納入時才接納該關聯。UI 會明確回報被省略的關聯。大型圖譜會先以索引起始，讓使用者從中選擇鄰域；該檢視中缺少邊線並不代表不存在關聯。請僅傳入經授權的資料：此呈現預算並非存取控制、儲存限制或伺服器端分頁的替代品。預設格線為確定性的起始版面配置，而非因果排序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經過量測的配置圖層。每個有序出現項都會保留其完整文字與身分，包含重複的參與者。Prism 會量測渲染後的標籤方框、將過長的角色名稱換行，並將方框配置於避開其他標籤與節點的位置。位移的標籤會有一條虛線導引至其所屬路徑的中點。此配置對於量測所得的幾何形狀具有確定性；它並不保證全域最小化版面配置，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會變換同一套世界幾何座標。自動適應控制項會將節點邊界外的標籤納入考量；後續編輯會保留使用者的檢視區域。所有獲接納的邊線都會維持掛載狀態，因此可視區域剔除不會靜默丟棄角色或改變其配置。`visibleBudget` 仍會限制獲接納的關聯投影。選取一條線段即可檢視其關聯與完整的有序連接埠清單；可搜尋索引仍可作為鍵盤替代方案。使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器擴充自既有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 上提供了現成的區塊體驗；Lexical 提供另一套編輯器狀態與外掛程式系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則各自提供不同的整合契約。對於此類工作負載，沒有任何一套會自動比較快。我們選定的方案將 Prism 由宿主應用程式掌控的 MUI 設計、Markdown 保留機制以及科學內容算繪整合在單一契約之下。交易訂閱（transaction subscriptions）與隔離的 React 算繪設計均參考了 Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)。

可檢視的互動式關聯圖採用 React Flow 實作，並依據其[效能指南](https://reactflow.dev/learn/advanced-use/performance)來設計穩定的節點元件、記憶化（memoized）投影與受限檢視範圍。在實際量測資料規模後，如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪引擎，仍可作為宿主應用程式層級針對彙總概覽畫面的選擇。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。兩項元件皆支援由應用程式自行掌控的標籤、資料、原則與擴充登錄表；兩者皆不綁定特定的領域後端。

Prism 研究編輯器是建立在開放原始碼 Tiptap/ProseMirror 核心之上的獨立實作介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格本身既不是儲存格式，也不是證明模型。即時協作、持久性區塊識別碼、離線草稿、領域專屬語意指令以及證明檢查等能力，皆須仰賴明確的宿主協定，並非區塊控制項所預設包含的功能。瀏覽器驗收測試套件涵蓋實際拖曳操作、鍵盤移動、窄版深色版面配置、無障礙性，以及精確序列化原始碼快照的驗證。另有獨立的 2000 個區塊輸入測試樣本用於記錄從 beforeinput 到 animation frame 的耗時；這些僅為本機診斷量測數據，而非實地 INP 指標，亦不代表「最快編輯器」的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件／輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入，使其維持在路由範圍內載入） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 單一表情符號字形算繪器，不含選擇器的搜尋目錄 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經過淨化處理的 Markdown + HTML 算繪器，不含語法醒目提示文法（支援 `math` 以延遲載入 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 維持長寬比的圖片元件與具備無障礙支援的頭像／橫幅操作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 獨立的檔案上傳表單欄位，不包含日期／時間選擇器或編輯器套件 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 可重複使用的行動裝置底部工作表樣式，適用於小於 `sm` 斷點的 `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選用的條狀標籤（chip）樣式輔助工具，可在保持圖示／刪除控制項不被壓縮的前提下，讓無空白的長標籤自動換行 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，具備 `embeddedMedia="text"` 文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依據優先順序排列、避開 MapLibre 控制項且不重疊的地圖標籤版面配置函式 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的結構化 TipTap 顯示元件，不含編輯器相依套件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具備無障礙支援的共用範圍數值比較表格，搭配不同形狀的 SVG 標記 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具備無障礙支援且可保留焦點的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 與伺服器環境無關的精確十進位數值與代幣數量格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 與伺服器環境無關的更新監視器工廠函式，不相依於 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 具備 CSS 捲動貼齊（scroll-snapped）效果的水平項目軌道元件，支援響應式 `itemWidth` 與滑鼠懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具備語系感知能力的倒數狀態條狀標籤，可依 `later` → `soon` → `urgent` → `overdue` 狀態轉換並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可收合的 `tile`／`banner`／`compact` 版位插槽，具備可保留版面配置的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴（accordion）狀態輔助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發器與堆疊框架解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 防雷遮罩外掛程式與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基礎元件與擴充功能 |

## 選用元件匯入方式 {#opt-in-component-imports}

Console 會透過專屬的套件進入點匯入所需的元件。在發佈的建置產物中，每個進入點都同時包含 JavaScript 程式碼與型別宣告，因此應用程式只需載入導覽列、意見回饋元件與資料表格，而不必一併載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆支援獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（另針對 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 提供專屬的 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（若是不需 `stylis-plugin-rtl` 的固定由左至右 LTR 應用程式，則可使用 `@omnitron-dev/prism/core/ltr`）來匯入 `PrismProvider` 與其核心 Hooks；使用 `@omnitron-dev/prism/ui` 來取得輕量級 MUI v9 基礎元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面配置組合；使用 `@omnitron-dev/prism/state` 取得狀態儲存區（stores）；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；當需要避免引入用戶端 UI 相依性時，則可使用與伺服器環境無關的 `@omnitron-dev/prism/update-monitor`、`@omnitron-dev/prism/utils/format-crypto` 與 `@omnitron-dev/prism/http`。根目錄匯出檔（root barrel）仍保持相容，但選用匯入方式能讓使用端更精準地控制其相依關係圖。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件組成的整頁複合版面
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React Hooks
- [佈景主題](./theme.md) — 色彩、排版與深色模式
