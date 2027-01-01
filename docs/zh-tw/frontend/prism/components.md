---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各小工具的個別元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例，並開啟 **Source code** 檢視 TypeScript 程式碼。
即使停用 JavaScript，這份參考文件仍可正常瀏覽。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與意見回饋](#status--feedback) |
| 在不遺失草稿的情況下提供重新載入提示 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集使用者輸入 | [表單](#input--form) |
| 編排頁面配置 | [版面配置公用程式](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

若需要完整的畫面區塊，請使用[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與意見回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例起始為有效狀態。選取 **Show validation error** 即可檢視 `FormAlert`；該訊息僅屬於此範例。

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

| Prop | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制圖示與色彩 |
| `title` | `ReactNode` | — | 粗體開頭行 |
| `onClose` | `() => void` | — | 顯示關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺份量 |
| `icon` | `ReactNode \| false` | （自動推導） | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是用於**行內（inline）**表單錯誤的標準介面——toast／snackbar 僅保留給暫時性的背景事件。它預設為 `severity="error"`；請將訊息作為 **children** 傳入（沒有 `error` prop）。搭配 `react-hook-form` 使用：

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

當新版本建置送達時，保持編輯器處於掛載狀態。每個應用程式建立一個監控器，並將其通知渲染在路由器上方。讀取器屬於您的應用程式。在此範例中，伺服器會在 `/build.json` 發佈 `{ "version": "…" }`，而 HTML 則包含對應的 `<meta name="build">` 標籤。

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

上述讀取器僅比對建置 ID。進行維護時，請使用受信任的狀態端點來明確授權或結束暫停狀態（hold）。在啟用阻斷式回應前，請先決定各狀態的顯示方式。

| 快照狀態 | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 這也是首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選用的 `checkAt`（以 epoch 毫秒為單位）會請求再次讀取。到達該時間點並不會觸發暫停狀態。 |
| `holding` | 帶有必填 `title` 的強制回應視窗（modal） | 經驗證的狀態，或在經過身分驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 在暫停期間讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供操作的非阻斷式通知 | 偵測到不同建置版本或 Vite 預先載入錯誤。單憑資源錯誤本身無法證明有版本更新。 |

`useUpdateMonitor` 會隨其元件一同啟動與釋放觀察器。預設輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時為 5 秒。讀取逾時為 5 秒。隱藏或離線的分頁會停止輪詢，並在返回時重新檢查。單次讀取失敗無法解除暫停狀態。請讓表單在強制回應視窗後方保持掛載。使用者無法透過 Escape 鍵或點擊背景遮罩來關閉該視窗。監控器絕不會重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監控器，而不引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它匯出的工廠函式與 `@omnitron-dev/prism/components/alert` 完全相同，同時將 `useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點內。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 同時匯出 `<NotificationCenter>`，這是 Console 與協作研究工作區使用的無障礙鍵盤操作通知對話框。開啟對話框絕不會自動將項目標記為已讀；宿主端需提供經授權且已分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選用的 `onMarkAllRead` 回呼函式。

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

暫時性的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主——在呼叫 `useSnackbar()` 之前，請先用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包覆您的應用程式：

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
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` / `info` / `close` 捷徑方法。您可以在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控元件（controlled component）——請傳遞 `open` / `onClose` / `onConfirm`（此元件沒有 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 即可在等待解析期間顯示載入旋轉圖示。此外也匯出了 `<DeleteDialog>` 預設元件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上傳入 `mobileSheet`（預設為 `false`）——或將 `@omnitron-dev/prism/components/confirm-dialog` 匯出的 `mobileDialogSheetSx` 輔助函式套用到自訂 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——即可在 `sm` 斷點以下渲染底部工作表（最高 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`、可捲動內容與自動換行的操作按鈕），同時保持桌面版、`fullScreen` 與 `scroll="body"` 的行為不變。

針對需要在捲動佐證資料時讓標題與決策按鈕保持可見的長篇營運審查情境，`@omnitron-dev/prism/components/confirm-dialog` 也匯出了 `<ReviewDialog>`：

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

當審查尚未能安全關閉時，請省略 `onClose`；對話框關閉後，焦點會透過 `useOverlayFocusReturn` 返回觸發元素。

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

整合 Prism 佈景主題的標準 MUI 工具提示。請包覆單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠（full-viewport）載入進度條——典型用法是作為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 渲染，或透過 `slots.progress` / `slotProps.progress` 覆寫進度指示器。此外亦匯出 `SplashScreen`（品牌全螢幕畫面）與 `Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態骨架佔位元素。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。若需複合式佔位元素，請使用專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建具名插圖）。`icon` 會渲染於圓形彩色容器內；`illustration` 則依原樣渲染。`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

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

會攔截同步渲染錯誤，但不會攔截非同步或事件處理常式錯誤——這類錯誤會交由全域 window 錯誤處理常式處理。省略 `fallback` 即可使用內建錯誤畫面（含開發模式堆疊詳細資訊）。

請將路由邊界置於 outlet 外圍，並讓持續性的編輯器保持在其外部。若新的 `resetKeys` 值導致錯誤發生，邊界會顯示 fallback 一次；後續鍵值再次變更時，才會重設已顯示的 fallback。這可避免在同一次更新期間重試失敗的路由。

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

提供線性與圓形變體，並支援確定（determinate）與不確定（indeterminate）模式。（沒有單一的 `<Progress>` 匯出元件——請選用具體的元件。）

`CountdownRing` 是倒數至**截止時間**（`Date` 或 ISO 字串），而非計算持續時間：即使元件重新掛載或分頁切至背景，倒數仍能維持準確，這兩者都是持續時間計時器容易出錯的情境。`totalMs` 僅作為已填滿比例的分母——若省略該參數，圓環起始時會是滿格狀態。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比數值，會連同方向一併呈現）、`icon`、`color`、`subtitle` 與 `loading`。它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 雖然是繼承自 `Card` 的有效屬性，但它代表的是*卡片標頭*，而非統計數值。若圖磚同時傳入 `title` 與 `total`，則會渲染出一個帶有空白統計區塊的標頭，這也是為何錯用的屬性組合乍看之下不會顯得異常。在狹窄的容器中，`StatCard` 會使用行內容器查詢（`containerType: 'inline-size'`，當提供 `icon` 時設定 `containIntrinsicInlineSize: '12rem'`）：文字欄會自動整齊換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架屏上限為 `maxWidth: '100%'`，而裝飾性的 `icon` 包裝容器（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 繼承自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）皆可直接傳遞。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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
| `src` | `string` | — | 圖片網址；若無法載入則回退顯示姓名縮寫 |
| `name` | `string` | — | 用於產生縮寫與 alt 替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

回退顯示具有**確定性**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，使用者也能在視覺上被清楚辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若需要疊加計數，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則會渲染獨立的狀態圓點：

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

低階表格元件。對於大多數應用程式中的表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（自 `components/admin-filters` 重新匯出），兩者皆提供篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動（config-driven）設計——只需傳入 `columns` 與 `data`（它並非像 MUI 那樣由 `<TableRow>` / `<TableCell>` 組合而成）：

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

自 Prism 0.4.13 起，可在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標題（row header），讓螢幕閱讀器在讀取其他欄位的量測數值時能夠識別該筆記錄。
此元件亦支援 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }`——會在目前頁面上為每個群組渲染一個帶標籤的 `<tbody>`，其中不可選取的 `data-group-header` 列會在 `TableViewport` 的方向鍵導覽時被跳過，且不計入分頁筆數，同時在列回呼函式中保留原始頁面索引）以及 `loading` 屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用有界且可透過鍵盤聚焦的 `TableViewport`，並支援可本地化的 `scrollLabel`。分頁控制項維持在捲動區域之外並會隨容器寬度自適應調整；`maxHeight` 用於限制列區的顯示高度。固定標頭儲存格會使用不透明的主題表面樣式。當設有 `onRowClick` 的列本身獲得焦點時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 來確保欄位易於閱讀。`AdminDataTable` 支援為表格設定 `minWidth` 並為個別欄位設定 `ColumnDef.minWidth`。若使用自行組合的 MUI 表格，可直接複用同一個 viewport：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項保留在 `TableViewport` 之外。它僅提供捲動區域，並不負責列資料、排序或額外的分頁實作。

針對共享範圍的數值比較情境，當螢幕閱讀器使用者與一般視覺讀者都需要同時取得精確數值與視覺標記時，`@omnitron-dev/prism/components/table`（亦從 `@omnitron-dev/prism/components` 與根模組重新匯出）匯出了 `ComparisonScale`（以及 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會渲染一個原生的 `<table>`，包含列標題、裝飾性的 SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列會使用四種不同形狀的標記之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會渲染於範圍起點，`null` 會渲染 `missingLabel`（預設為 `'—'`）且不顯示標記，而無效的邊界、重複的 ID、不支援的形狀或超出範圍的數值則會擲出 `RangeError`。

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

`useChart` 會將你的覆寫設定合併至 Prism 主題預設值（包含顏色、格線、提示框、字型）。請務必透過它來設定，而非直接傳入原始 ApexCharts 選項——這能確保主題風格一致。

獨立的 `components/chart` 進入點能避免將圖表包含在應用程式的主要元件匯出集合（barrel）中。繪圖函式庫會採用延遲載入。設定數值型高度可在載入期間預留圖表空間；封裝容器在 flex/grid 工作區中亦能正常收縮。提示框與圖例會繼承目前作用中的主題，包含自訂 CSS 變數前綴。即使呼叫端啟用動畫，若使用者設定了 `prefers-reduced-motion`，動畫仍會被停用。

對於維運時間序列圖表，請使用直線、明確的單位以及本地或 UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 與 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層 `number[]` 則維持為圓餅圖／甜甜圈圖專用的純數值陣列）。遺漏的取樣點請使用 `null`（`y: null`）；切勿以零替代或直接連線跨越長段缺漏區間。請提供無障礙名稱（`role="img"`、`aria-label`），並在需要精確數值時提供表格替代呈現。選取控制項應為置於圖片外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片以 **children** 形式傳入（而非透過 `slides` 陣列屬性）：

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

支援鍵盤導覽（方向鍵、Esc）、縮放控制項、縮圖列、計數器以及選用的下載／分享按鈕。

### 地圖選點器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在地圖本地 GeoJSON 圖層上選取點位、平移地圖或清除選取。此範例使用隨附打包的地圖 worker 與內建資料執行。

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

新增功能包括：透過 `ratio` 維持長寬比容器（避免版面位移）、載入失敗時的回退機制（`fallbackSrc` 網址或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示 `fallback` 或 `src`/`srcSet` 為空時也會渲染）、預設啟用的延遲載入（可透過 `disableLazy` 停用），以及選用的載入 `placeholder`。（屬性名稱為 `ratio`——而非 `aspectRatio`。）當圖片來源屬性更新時（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`），內部渲染世代（render generation）會遞增並同步重新掛載底層的 `<img>`，同時忽略已被取代請求的過時 `onLoad`/`onError` 回呼，藉此避免在快速的 `A → B → A` 切換過程中閃現舊像素。

針對互動式頭像或橫幅上傳／更換介面，請從 `@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`（與 `Image` 及 `ImageWithDefault` 一同匯出）：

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

`ImageAction` 將 `<Image>` 封裝於單一無障礙 `ButtonBase` 中，並附帶置中的 `CameraIcon`（支援 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；若有任何移除操作，請將其保留為同層級的兄弟按鈕，而不要將互動元素巢狀包覆於其中。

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 比例調整標籤大小。設定 `variant="list"` 則會改為渲染排序清單。`onTagClick` 會接收完整的標籤物件。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑 |
| `heading` | `string` | — | 麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 保留最後一個麵包屑可點擊 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側動作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以維持麵包屑連結在用戶端導覽。為上層項目提供實際的目的地，並讓目前頁面不帶 `href`。目前頁面會以 `aria-current="page"` 宣告。返回、麵包屑以及收合的溢位連結至少維持 `24 × 24` px 的互動目標大小。本網站包含 Prism 修正，可在水合前於作用中佈景主題保持兩個層級的可讀性。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發器使用：

`<Menu>` 採用設定驅動——傳入 `items`（一個 `MenuItemDef[]`），並使用 `useMenu` hook 驅動開啟／錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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
另也匯出了 `<ContextMenu>` 變體用於右鍵選單。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄下拉式選單。它採用設定驅動——傳入一個 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定 `columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件；您也可以獨立使用：

由 `data` prop 驅動——一個區段陣列，每個區段包含選用的 `subheader` 與 `items` 陣列（作用中狀態會自動從路由器推導）：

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確的版面變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端載入列——於路由轉換期間顯示。從路由器提供目前的 `pathname`（以及選用的 `search`）；當這些值變更時便會完成載入：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速轉換時發生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動——傳入一個 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可切換為側邊步驟條。`StepperActions` + `useStepper` 涵蓋了下一步／上一步／重設的連接邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立頁籤列，並繪製目前作用中的面板。`onChange` 會直接接收新的值。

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

`useTabs` hook 可在您需要於元件外部管理作用中值的狀態時使用。

非受控頁籤會選取一個已啟用的項目。如果每個項目都已停用，則不會有作用中面板。對於受控頁籤，若其 `value` 遺失或已停用，所有內嵌面板同樣會維持非作用中狀態。若需要唯讀預覽或等待水合的檢視畫面，請將選取狀態保存在受控的 `value` 與 `onChange` 狀態中，並在已停用的頁籤列之外（或透過外部 `panelId`）算繪初始內容；之後啟用頁籤時便會啟用該選取項目。當省略 `content` 時，可在 `TabItem` 上傳入 `panelId` 將頁籤連結至外部面板；並設定 `compactBelow`（`Breakpoint | number`），透過 `ResizeObserver` 量測頁籤列的 flex 插槽（不含 `action`），在低於門檻時切換為 `NativeSelect`——在模式切換時平順轉移焦點、保留選取狀態而不觸發 `onChange`，並將面板角色切換為 `role="region"`（可關閉的頁籤在所有寬度下都會維持為頁籤）。

針對可個別關閉的頁籤，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該頁籤的一部分，且當頁籤取得焦點時按下 **Delete** 鍵會請求關閉。點擊關閉不會選取非作用中的頁籤。`closeDisabled` 會暫停關閉功能，同時保留選取功能；`closeLabel` 則提供在地化的無障礙名稱。相同選項也適用於 `TabPanel` 子元件。關閉屬於請求動作：呼叫端負責確認與移除，以及在受控模式下的選取狀態管理。移除後焦點會移至下一個可用的頁籤，若關閉最後一個頁籤則移至前一個頁籤。當所有頁籤都被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的後續動作。預設頁籤維持不可關閉。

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

將內容包裹在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤的區域，並從 `useScrollSpy()` hook 讀取可視區域中的區段（`activeId`）以驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於檢視範圍內的區段。供文件頁面使用。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端——從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（這會在導覽時重設捲動位置——它並非浮動的「回到頂端」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動列樣式設定。在精細指標裝置上，捲軸滑塊在閒置時呈透明狀態，並在游標懸停於容器上或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠的大小。觸控輸入與強制色彩模式會保持原生控制項的可發現性。

`autoHide` 預設為 `true`；若要持續顯示捲軸滑塊，請設定 `autoHide={false}`。`hideScrollbar` 仍可明確隱藏捲動列，同時保留捲動功能。共用的 CSS 基準會賦予巢狀溢位區域相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合 react-hook-form 的輸入元件**命名空間**——您會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位皆擴充 MUI 的 `TextField` props，並額外包含：

| Prop | 型別 | 說明 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您使用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod schema 訊息會自動流入各欄位（支援 i18n）；`rules` 則可針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型狀態／分類標籤（非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 搭配呈現狀態膠囊；`StatusLabel` 與 `BooleanLabel` 為內建預設元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立匯入路徑為 `@omnitron-dev/prism/components/label`。變體樣式包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 `soft` 標籤在計算對比度時，會以其半透明填色疊加在主題紙張表面（paper surface）後的合成結果為基準，而非僅以紙張底色計算。系統會為小字體選用至少達 4.5:1 對比度的色調，必要時會採用 Prism 的擴充色階（tonal scale）。這同時也涵蓋在深色模式下具有反轉色調角色的預設樣式。`inverted` 標籤則會以其白色表面作為對比度基準。

色彩仍會綁定至主題的 CSS 變數與自訂前綴。若純 MUI 調色盤缺少合適色調，或屬於僅能由瀏覽器解析的品牌色，則會退回使用語意文字色。可透過 `sx` 覆寫外觀樣式；變更表面或文字色彩時，請確認最終對比度是否足夠。請在色彩之外保留文字狀態標示，並在縮放後的視覺化圖表中維持清晰可讀的文字大小。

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入經過該毫秒數後觸發（並傳入原始字串）——省去在每個呼叫點手動串接 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 之外命名該輸入框；`clearTooltip` 則用來命名清除按鈕。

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

`variant` 可設為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 即可本地化對話框文字（包含 `loading`、`loadError` 與 `retry`，用於對話框首次開啟時隨選載入的 `@mui/x-date-pickers` 套件——載入期間 Escape 與「取消」仍保持可用，「套用」則會等到欄位載入並驗證完成後才啟用，若載入失敗則會顯示帶有「重試」控制項的 `role="alert"` 橫幅）。此外也匯出了 `<DateRangeInput>`（雙欄位的行內表單，按下 Enter 或空白鍵即可開啟對話框，且即使在載入期間也能同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

適用於輸入「持續時間」（如 TTL、逾時設定）。其值為**以秒為單位**的時間長度（`null` 表示永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 即可本地化時間單位字串。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不包含任何靜態資源（asset-free）**——使用端需自行提供 `options` 清單（以及選用的 `getFlagSrc` 解析函式）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

欄位值與變更事件回傳值皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀算繪器。`toolbar` prop 接受**預設集（preset）**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非單純的陣列：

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

變更會在編輯器交易（transaction）時同步傳遞；請在宿主端針對耗時的持久化儲存或預覽進行防抖處理，而非針對權威草稿本身。停用的工具列項目會將 `disabled` 直接轉傳至 `ButtonBase`，讓不可用的指令在 Tab 導覽時被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，因此空的復原堆疊絕不會停用重做功能。

若某個路由不需要語法突顯或編輯功能，可透過以下方式縮減打包體積：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可獲得相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），同時避免打包 lowlight 語法定義或語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可進行唯讀顯示而不必引入編輯器相依套件。

儲存格式為 TipTap 的 JSON 文件——可在編輯與檢視模式間通用、便於建立全文檢索索引，且比原始 HTML 更安全。（算繪器的匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯的程式碼，請在應用程式進入點匯入一次樣式表。算繪器會依據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（可傳入支援路由的 `Link` 元件，讓內部連結維持在用戶端進行跳轉）。

若要在不含語法突顯定義的情況下算繪 Markdown 與經過淨化的 HTML，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（及 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，支援 `embeddedMedia="text"` 與選用的 `math`（搭配 `@omnitron-dev/prism/components/research/styles.css` 延遲載入 KaTeX，支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 及圍欄式 `math`/`latex`/`tex` 區塊，同時能避開如 `\$5` 等貨幣金額並在複製到剪貼簿時保留乾淨的 TeX 原始碼），並省略了 `rehype-highlight`（`content-renderer` 中的 `Markdown` 會以語法突顯包裝 `MarkdownView`，並共用相同的 `math` prop）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 加上平台 Meta 鍵）自行管理開啟狀態——您只需傳入 `actions`：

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

每個 action 物件結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵與 Enter 鍵操作，按 Esc 關閉。若需使用受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中管理：宣告 `filters`（`FilterConfig[]` 型別）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器物件結構為 `{ key, type, label, options?, … }`。此模組同時匯出 `AdminDataTable`、`StatusChip` 與 `AmountCell` 供管理表格介面使用（或者也可從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 單獨匯入 `AdminDataTable`，並從 `@omnitron-dev/prism/components/admin-filters/status-chip` 單獨匯入 `StatusChip`，以避免將完整的篩選工具列與圖示集中匯出檔打包進路由 chunk）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可本地化列選取核取方塊與選取狀態公告文字。（模組中沒有 `<AdminFilters>` 匯出，也沒有內建的儲存檢視功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿剩餘空間；下拉選單與範圍控制項則會在溢位前自動收縮。每個工具列請只使用一個防抖搜尋欄位。

日期範圍會儲存為 `<key>From` 與 `<key>To`；數值範圍則會儲存為 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選條件。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可本地化 `date-range` 輸入框與行事曆彈出視窗；針對 `date-range` 項目設定的個別 `placeholder` 會覆寫共用的日期範圍預留位置文字。部分填寫的範圍（包含數值零）亦視為有效啟用條件且可被重設。`onReset` 可讓宿主端自行還原其預設值。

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

左右側錨點請使用 `width`，頂部與底部則使用 `height`（沒有預設的 `size` 屬性）。可透過 `variant` 屬性設定變體：
- `temporary`（預設）— 覆蓋於畫面上，點擊背景遮罩即關閉
- `persistent` — 推擠頁面內容
- `permanent` — 永遠保持顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具一致的區段 `gap`，並可選用 `fill`）。它**不會**渲染標題／麵包屑標頭 — 請在其上方自行組合 `<Breadcrumbs>` + 標題，或改用版面配置元件。如需麵包屑導覽，請使用獨立的 `<Breadcrumbs>` 元件（見上方說明）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面目錄，並以 `DocSectionNav` 呈現目前頁面內的標題導覽。請為每個頁面提供穩定的 ID 與 `href`，讓使用者能在新分頁中開啟。將目前頁面的 ID 傳入 `activeId`。若某個章節僅用於分組主題，請提供其 `children` 並省略 `href`。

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

在靜態 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可以使用相同的行為：將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題及第一個項目 ID。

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

Lumen 會在每份文件中收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment target）以及讀者的手動捲動位置。若沒有收集用的渲染器或功能已停用，伺服器端的 hook 會回傳空物件。即使在停用指令碼的情況下，目前頁面的連結仍會保持標記狀態並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動（config-driven）— 請傳入 `items` 陣列（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；若要允許同時展開多個面板，請傳入 `multiple`：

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
此外也匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派基於 `useId()` 的確定性 `id` 與 `aria-controls`，同時在 SSR 與水合（hydration）期間完整保留任何外部深層連結的 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（一個帶有動態漸層邊框的 `Box`）以及 `MotionLazy`（一個延遲載入 framer-motion 功能的提供者元件；沒有通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

將 SVG 內嵌並透過 CSS mask 套用顏色（預設使用 `currentColor` — 也可傳入任何 CSS 顏色，例如透過 `sx` 傳入主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須針對不同顏色分別匯出圖示檔案，即可為圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（包含主題模式、版面配置與配色預設集）。請以 `<SettingsProvider>` 包覆應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它 — 沒有單一包含 `open`/`onClose` 屬性的 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）管理，並持久化儲存於 localStorage。在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），即可將抽屜標題（會連結至 paper 的 `aria-labelledby`）、面板控制項與主題模式名稱進行在地化。

### 更新日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

渲染變更紀錄動態（沒有單一的 `<Changelog>` 元件 — 請以 `<ChangelogEntry>` 子元件組合成 `<ChangelogTimeline>`）：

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

## 無障礙設計 — 涵蓋所有元件 {#accessibility--across-the-catalog}

每個互動式元件皆具備：

- **焦點管理** — 在對話框與抽屜中使用 `useFocusTrap`，並在關閉時透過 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）還原焦點。
- **鍵盤導覽** — 為選單、分頁、步驟引導器、指令面板與燈箱提供完整的鍵盤操作支援。
- **ARIA 角色** — 正確的 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助函式、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`），用於純圖示按鈕與狀態指示器。
- **減少動態效果** — 動畫會尊重 `prefers-reduced-motion` 設定。

按鈕、輸入框與選單皆繼承自 MUI v9 的無障礙設計基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準的 `ref` 屬性公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — 不需要額外層層包覆 `forwardRef`，消費端呼叫處也無須使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件，會在其 props 介面上透過 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端的使用體驗完全一致，消費端也無需撰寫繁瑣的 `useImperativeHandle`。

## MUI v9 插槽屬性（slotProps） {#mui-v9-slot-props}

針對支援插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各個消費端元件時逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

## 元件匯入路徑 {#per-component-subpaths}

以下控制項請使用元件的統一匯出入口（barrel）。[套件索引](../../reference/api-index.mdx) 列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆由 `@omnitron-dev/prism/components` 匯出，但上方未單獨列舉。此處列出它們的真實介面簽章而非虛構範例，以補齊匯出清單的說明。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。它會在列項目掛載時進行量測，因此**支援可變高度**，且單列展開時不會破壞捲動行為。請保持 `getKey` 穩定並在重新排序時傳入新的 `items` 陣列，以確保快取的列高度量測值在捲動或無關的父層重新渲染後仍可保留。當父容器沒有高度限制時（例如在 Dialog 內部），請設定 `maxHeight`（此時會套用 `contain: 'content'` 而非 `'strict'`，使自動高度的檢視區保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 量測實際捲動距離，並在每次進入門檻範圍時觸發一次（當附加新項目後尾端仍處於範圍內時亦會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裝至格線儲存格中 |
| `ContentRoot` | styled `div` | 內容渲染器繪製內容所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡側欄模式的[文件導覽](#doclayout) |

### 內容顯示 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `content-renderer` 中）提供語法突顯；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）渲染經過淨化的 Markdown + HTML 而不載入語法突顯文法；兩者皆可接受 `math` 屬性以延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集顯示單一表情符號，無須載入選擇器的完整資料集（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 載入失敗狀態會依個別 `native` 字元隔離） |
| `FlagIcon` | `{ code, … }` | 國家國旗圖示，亦為 `Field.CountrySelect` 所使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時，會退回顯示預設圖示的 `<Image>` 元件 |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 顯示於內容流中而非頁面邊緣的提示訊息。關於表單錯誤處理規範，請參閱[表單](./forms.md)中的策略 |
| `SimpleSnackbar` | `{ … }` | 不依賴提供者的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為搭配 `usePopover()` 使用而設計的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 重疊排列的頭像群組，並顯示超出數量計數 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 圖例列元件，可獨立於圖表之外單獨使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini`
為導覽 API 的主要元件，並已於上方詳細說明。構成它們的基礎零件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 亦有匯出，讓專案在四種預設版型無法滿足需求時能自行組裝導覽結構。僅於此類情況下才需使用這些內部零件；四種預設元件已內建完整的無障礙設計行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 擁有獨立的專屬頁面：[地圖](./maps.md)。`Field.*` 輸入元件則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 具型別文件 → React 路徑（並匯出獨立的 `ResearchDiagram`，支援透過 `embeddedMedia?: 'inline' | 'text'` 在載入 Mermaid 之前僅允許嚴格的純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊）。請匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊（admonition）、分頁（tab）、KaTeX 與嚴格的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學公式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼圍欄（fence），已註冊的小工具則使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄。`:::note`、`:::warning` 以及搭配巢狀 `:::tab{label="..."}` 的 `:::tabs` 採用指令（directive）語法。自訂小工具為宿主端擁有的一般 React 元件，並具有明確的版本化屬性驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個行程的全域狀態。`TipTapRenderer` 亦提供 `nodeRenderers` 與 `inheritRegisteredNodes`；現有的全域註冊預設仍受支援，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持惰性（inert）並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式（trust）並套用展開與大小限制的情況下執行。Mermaid 原始碼無法更改轉譯器設定；轉譯後的 SVG 會經過淨化（sanitize），並以隔離的 SVG 影像呈現，在保留版面樣式的同時不會將文件控制的 CSS 插入頁面。主動式元素（active element）與連結會被移除；瀏覽器的影像邊界會停用腳本與外部資源。佈景主題變更會序列化處理。圖表會置中顯示至其原始寬度，並在窄螢幕上縮小至 75% 後才啟用水平捲動；自訂轉譯器可重複使用 `@omnitron-dev/prism/components/doc-layout` 中的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當轉譯內容使用明確的 `{#id}` 標題錨點、具命名空間的片段連結，以及 Docusaurus 風格的提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、使用額外冒號的巢狀提示框、字面上的未配對起始標籤、程式碼／數學公式／原始 HTML 內保持完整的圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的提示框）時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的轉譯，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，以顯示影像描述並同時保持一般連結可點擊。原始碼／AST／區塊／邊線限制僅約束可接受的輸入量，**並不限制執行時間**：Mermaid 會在瀏覽器主執行緒上執行。宿主端擁有的小工具必須獨立遵守宿主端的無障礙存取、資源、網路與權限政策。此轉譯器僅提供呈現功能，不負責證明檢查或特定領域的證明語意。宿主端擁有不可變的修訂版本識別、摘要驗證、授權與發布權限。未知或失敗的區塊會保留原始碼，而不會偽裝成已成功驗證。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

一個以區塊為導向的科學編輯器，使用 Tiptap/ProseMirror，並採用與 `ResearchDocument` 相同的 Markdown、數學公式、圖表與小工具合約。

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

`initialSource` 刻意設計為初始值，而非在每次按鍵時受控的字串。載入其他版本或明確解決衝突時，請替換 React 的 `key`。`onChange` 會接收同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存操作不需要等待防抖（debounce）更新。請持久化回傳的 Markdown，而非內部的 ProseMirror JSON。宿主端擁有修訂版本、授權、儲存請求、衝突處理與協作控制權。

| 屬性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照（snapshot）；請將最新快照保留在 ref 中，以避免重新轉譯整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯表面。 |
| `maxSourceLength` | 以 UTF-16 程式碼單元計算的原始碼長度限制，受限於研究解析器的全域上限。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域限制的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一情境式區塊邊欄（gutter，預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 相容於佈景主題的外觀自訂。 |

在空段落中輸入 `/` 即可開啟插入面板。標題、清單、待辦清單、程式碼、行內公式與純 GFM 表格皆具備可編輯結構。區塊公式、圖表、已註冊的小工具與不支援的語法會作為不可分割的區塊保留原始碼，並提供科學預覽與原始碼對話框。情境式邊欄會在游標懸停或選取的區塊旁提供插入功能與區塊選單。拖曳把手即可重新排序；在觸控裝置上請使用選單。按下 Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種途徑共用基於識別碼的 ProseMirror 交易、拒絕過時的識別碼，並在移動後的段落中保留游標位置。每項離散的區塊操作都是獨立的復原（undo）步驟，與相鄰的輸入作業分開記錄。`blockMenu` 與 `dragBlock` 標籤皆可進行在地化。整份文件只會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯屬於明確操作。切換至 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄與超出預算的操作會被拒絕，而不會被無聲地展平或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected` 並保持對話框開啟，同時完整保留使用者的輸入。

未觸動的區塊會保留原始的行尾符號與語法。經過編輯的受支援區塊則會以 Markdown 跳脫字元進行序列化。這**並非**保證每次編輯後都能精確保留位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子（atom）、不透明的科學原始碼與受支援的格式皆會保留。參考式連結（reference-style link）、對齊表格與未知語法結構會保留為原始碼區塊，而非被破壞性地近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式模型中保存不可變的版本識別碼與原始碼定位器。

科學預覽會在接近可視區域（viewport）時啟用。React 不會在每次交易時重新轉譯父文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵進行快取。序列化與結構驗證的成本仍與文件大小成正比，且 React 節點檢視亦存在成本。請將瀏覽器輸入延遲與解析或序列化分開測量；本元件不保證常數時間的編輯效能或任意大小的文件。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

一個可組態的 React Flow 介面，用於呈現具型別的知識關聯。其資料模型獨立於 React Flow 的節點座標。關聯（relation）是一等（first-class）節點，具有有序且具名的輸入與輸出出現項（occurrence）；它不會被展平為彼此無關的成對邊線。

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

此元件不負責驗證關聯的真實性。由宿主端決定該關聯代表引用、假說、推導或其他關聯類型。不同角色中重複出現的參與者會被保留，且允許存在迴圈。輸入驗證會拒絕重複的識別碼與懸空參考（dangling reference）。實體與關聯 ID 擁有各自獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體與關聯節點數量上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 宿主端為 `KnowledgeProjection` 提供的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；並非語意圖譜的變更。 |
| `renderDetails` | 用於檢視所選物件的宿主端檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經測量之角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋的索引與圖譜會共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖譜標題（`aria-labelledby`）取得無障礙名稱，同時保留選取狀態與版面配置；按下 Escape 或「收合」會關閉對話框並將鍵盤焦點還原至展開按鈕（`labels.title`、`labels.expand` 與 `labels.collapse` 用於在地化這些控制項）。具備鍵盤無障礙支援的索引控制項與清單檢視提供了空間導覽之外的替代方案。有界鄰域（bounded neighbourhood）僅在關聯的所有端點皆納入時才會接受該關聯。UI 會明確回報被省略的關聯。大型圖譜在啟動時會先顯示索引，讓使用者從中選擇一個鄰域；該檢視中未出現的邊線並不代表不存在關聯。請僅傳入已授權的資料：此呈現預算並非存取控制、儲存限制或伺服器端分頁的替代品。預設網格屬於決定性的起始版面配置，而非因果排序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一的測量配置層。每一個有序出現項都會保留其完整文字與識別碼，包含重複的參與者。Prism 會測量轉譯後的標籤方塊、將過長的角色文字換行，並將方塊配置於不與其他標籤及節點重疊的位置。被移動位置的標籤會有一條虛線導引線連回其自身路徑的中點。該配置對於所測量的幾何形狀而言是決定性的；它不主張全域最佳配置，也不透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，此元件會重新計算配置。平移與縮放會對同一套世界幾何進行變換。適配檢視（fit）控制項會將超出節點邊界的標籤也納入範圍；後續的編輯會保留使用者的檢視區。所有已納入的邊線皆會保持掛載，以避免檢視區裁切（culling）無聲地丟棄角色或改變其配置。`visibleBudget` 仍會限制可納入的關聯投影（incidence projection）。選取一條線即可檢視其關聯與完整的有序連接埠清單；可搜尋的索引仍是鍵盤操作的替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸自現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供現成的區塊體驗；Lexical 則提供另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 各自提供不同的整合契約。對於此工作負載而言，沒有任何一套會天然更快。所選路徑將 Prism 由宿主端擁有的 MUI 設計、Markdown 保留與科學算繪統一納入同一份契約之中。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了參考依據。

React Flow 用於可檢視的互動式關聯圖。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定的節點元件、記憶化投影與受限視圖提供了設計依據。在實際量測規模後，諸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器仍然是宿主層級在聚合總覽情境下的可行選項。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件皆支援由應用程式自行定義的標籤、資料、原則與擴充功能登錄表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建構於開放原始碼 Tiptap/ProseMirror 核心之上、獨立實作的介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格並非儲存格式，也不是證明模型。即時協作、持久區塊識別碼、離線草稿、特定領域的語意指令以及證明檢查，皆需要明確的宿主協定，並不由區塊控制項隱含提供。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面配置、無障礙設計以及精確的序列化原始碼快照。另有一個獨立的 2000 區塊打字取樣會記錄 beforeinput 到動畫影格的耗時；這些屬於本機診斷量測數據，而非實地 INP 或「最快編輯器」的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件／輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gzip 壓縮後資料集；請透過其子路徑匯入，以將範圍限定於路由內） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 單一表情符號字形算繪器，不含選擇器搜尋目錄 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經過淨化的 Markdown + HTML 算繪器，不含語法突顯文法（支援 `math` 以延遲載入 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 維持長寬比的圖片與無障礙大頭貼／橫幅動作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 獨立的檔案上傳表單欄位，不含日期／時間選擇器或編輯器套件組合 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於 `<Dialog scroll="paper">`、在 `sm` 以下斷點使用的可重用行動裝置底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選用式晶片樣式輔助函式，用於讓不含空白的長標籤自動換行，同時維持圖示／刪除控制項不被壓縮 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，具備 `embeddedMedia="text"` 文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依優先順序排列、不重疊的地圖標籤配置，避開 MapLibre 控制項 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的結構化 TipTap 顯示元件，不含編輯器相依套件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具無障礙設計的共用範圍數值比較表，搭配可區別的 SVG 形狀 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具無障礙設計且保留焦點的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 不依賴伺服器的精確十進位與代幣金額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不依賴伺服器的更新監控器工廠函式，不含 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 具備 CSS 捲動貼齊的水平項目軌道，支援響應式 `itemWidth` 與懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具語系感知的倒數狀態晶片，會在 `later` → `soon` → `urgent` → `overdue` 之間轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可收合的 `tile`/`banner`/`compact` 版位配置槽，具備保留版面配置空間的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助函式 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發器與堆疊框架解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 暴雷遮罩外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選用式元件匯入 {#opt-in-component-imports}

Console 透過專用的套件進入點來匯入其元件。每個進入點在發佈建置中皆同時包含 JavaScript 與型別宣告，因此應用程式能夠使用導覽、回饋與資料表功能，而無須載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

下列元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（外加專供 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 使用的 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（對於固定由左至右書寫且不需要 `stylis-plugin-rtl` 的應用程式，則可使用 `@omnitron-dev/prism/core/ltr`）來取得 `PrismProvider` 及其核心 hooks；使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基本元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面組合；使用 `@omnitron-dev/prism/state` 取得狀態儲存區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；並在需要避免用戶端 UI 相依性時，使用不依賴伺服器的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根目錄匯出檔仍維持相容，但選用式匯入可讓取用端更嚴格地掌控其相依關係圖。

## 另請參閱 {#see-also}

- [區塊](./blocks.md) — 由元件建構而成的完整頁面複合元件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` + 結構描述驅動表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React hooks
- [佈景主題](./theme.md) — 色彩、排版與深色模式
