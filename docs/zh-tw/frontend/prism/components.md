---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的逐元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# 元件目錄 {#components-catalog}

選擇任務、試用範例並開啟 **Source code** 檢視 TypeScript 程式碼。
即使停用 JavaScript，本參考文件仍可正常閱覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與意見回饋](#status--feedback) |
| 在不遺失草稿的情況下提供重新載入 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面 | [版面配置公用程式](#layout--utility) 或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout) 或[研究工作區](./research.md) |

如需完整的畫面區段，請參閱[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤行為](#accessibility--across-the-catalog)。

## 狀態與意見回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例最初處於有效狀態。選取 **Show validation error** 即可檢視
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
| `title` | `ReactNode` | — | 粗體開頭行 |
| `onClose` | `() => void` | — | 關閉回呼（僅在 `closable={true}` 時才會轉譯關閉按鈕） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （推導產生） | 覆寫圖示（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕（必須設為 `true`，`onClose` 才會轉譯按鈕） |

**`<FormAlert>`** 是呈現**行內**表單錯誤的標準介面 —
toast / snackbar 則保留給短暫的背景事件使用。
其預設為 `severity="error"`；請將訊息作為
**children** 傳入（沒有 `error` prop）。當啟用 `autoScroll` 時，它會遵循
`prefers-reduced-motion: reduce`（使用 `behavior: 'instant'` 而非
`'smooth'`）。搭配 `react-hook-form` 使用：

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

當新的建置版本抵達時，請保持編輯器掛載。每個應用程式建立一個監視器，
並將其通知轉譯在路由器上方。讀取器屬於您的應用程式。在此範例中，伺服器會在
`/build.json` 發佈 `{ "version": "…" }`，且 HTML 中包含相符的 `<meta name="build">`。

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

上方的讀取器僅會比對建置 ID。進行維護時，請使用明確授權或結束暫停狀態的
受信任狀態端點。在啟用阻擋式回應前，請先決定各狀態的顯示方式。

| 快照 | 使用者看到的畫面 | 何時變更 |
| --- | --- | --- |
| `current` | 無通知 | 在首次讀取前的初始伺服器快照亦為此狀態。 |
| `scheduled` | 非阻擋式公告 | 選填的 `checkAt`（Epoch 毫秒）會要求再次讀取。到達該時間點並不會啟動暫停狀態。 |
| `holding` | 帶有必填 `title` 的互動視窗 | 經過驗證的狀態，或在已驗證身分的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻擋式通知維持開啟 | 在暫停狀態期間讀取失敗或失去連線。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 附帶您所提供動作的非阻擋式通知 | 偵測到不同的建置版本或 Vite preload 錯誤。單靠資源錯誤無法證明有更新可用。 |

`useUpdateMonitor` 會隨其所屬元件啟動並釋放觀察者。
一般情況下的預設輪詢間隔為 60 秒，遭阻擋時則為 5 秒。
讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在返回時再次檢查。
單靠讀取失敗無法清除暫停狀態。請將表單保持掛載於互動視窗後方。
按下 Escape 或點擊背景遮罩皆無法關閉該視窗。監視器絕不會重新載入分頁或重試使用者操作。
若要在早期啟動模組或伺服器無關（server-neutral）的程式碼中初始化監視器而不想引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（以及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它匯出與 `@omnitron-dev/prism/components/alert` 完全相同的工廠函式，同時將 `useUpdateMonitor` 與 `UpdateNotice` 保留在 UI 進入點內。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，這是一個可供鍵盤操作、由 Console 與協作研究工作區使用的通知對話框。開啟對話框時絕不會自動將項目設為已讀；宿主端需提供經授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead`，以及選填的 `onMarkAllRead` 回呼函式。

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

短暫的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主容器 — 在呼叫 `useSnackbar()` 之前，請先使用（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism` 的）`<SnackbarProvider>` 包覆您的應用程式：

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

| Prop | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦公開了 `success` / `error` / `warning` / `info` / `close` 捷徑方法。您可以在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition` 與 `sx`（props 型別中為了相容性而宣告了 `maxSnackbars`，但在執行時期會被忽略：同一時間最多只會轉譯一個 snackbar，且每次呼叫 `show()` 都會取代目前顯示的通知）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 為受控元件 — 請傳遞 `open` / `onClose` / `onConfirm`（沒有 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式 — 傳入 `loading` 即可在等待完成期間顯示載入旋轉圖示。`<ConfirmDialog>` 內部使用同步的 `acting` ref 來保護 `onConfirm` 與 `onClose`，因此在 React 提交停用狀態前，快速連點兩次或重入回呼都會被忽略；同時會抑制 `DialogActions` 上長按 `Enter` 產生的重複觸發（`event.repeat`），並在 `open && loading` 停用了當前取得焦點的動作按鈕時，或當 `disabled` 在 **Confirm** 具有焦點時撤銷確認權限時（若 **Cancel** 具有焦點則保留其焦點），於 `useLayoutEffect` 中將焦點移至 `[role="dialog"]` — 使焦點絕不會落回 `document.body`（即使發生立即拒絕或審核中途權限變更，也能確保 `Escape` 鍵維持在對話框內運作）。此外也匯出了 `<DeleteDialog>` 預設變體。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上傳入 `mobileSheet`（預設 `false`）— 或將從 `@omnitron-dev/prism/components/confirm-dialog` 匯出的 `mobileDialogSheetSx` 輔助樣式套用至自訂 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — 即可在 `sm` 斷點以下轉譯為底部工作表（最高 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`，具備可捲動內容與自動換行的動作按鈕），同時維持桌面版、`fullScreen` 與 `scroll="body"` 的原有行為。

對於需要在捲動檢視佐證資料時保持標題與決策按鈕可見的長篇營運審核流程，`@omnitron-dev/prism/components/confirm-dialog` 也匯出了 `<ReviewDialog>`：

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

當審核尚無法安全地關閉時，請省略 `onClose`；關閉後會透過 `useOverlayFocusReturn` 將焦點歸還給觸發元素。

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

整合了 Prism 主題的標準 MUI 工具提示。請包覆單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入進度條 — 典型用途是作為 Suspense 的後備畫面：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 轉譯，或使用 `slots.progress` / `slotProps.progress` 覆寫進度指示器。另外亦匯出 `SplashScreen`（具品牌樣式的全螢幕畫面）與 `Spinner`（行內旋轉圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動畫預留位置。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。如需複合式預留位置，請使用專屬匯出的 `<CardSkeleton>` 與 `<TableSkeleton>`。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（無內建具名插圖）。`icon` 會轉譯於圓形著色容器內；`illustration` 則按原樣轉譯。`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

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

捕捉同步轉譯錯誤。不會捕捉非同步或事件處理函式的錯誤 — 這類錯誤會交由全域 window 錯誤處理常式處理。省略 `fallback` 可使用內建的錯誤畫面（在開發模式下會包含堆疊詳細資訊）。

請將路由邊界置於 outlet 外圍，並將持續保留的編輯器放在其外側。如果新的 `resetKeys` 值導致失敗，邊界只會顯示一次後備畫面；隨後鍵值再次變更時，才會重設已顯示的後備畫面。這可防止在同一次更新期間重試失敗的路由。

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

線性與圓形變體；具備確定（determinate）與不確定（indeterminate）模式。（沒有單一的 `<Progress>` 匯出 — 請選用具體的元件。）

`CountdownRing` 會倒數至指定的**截止時間**（`Date` 或 ISO 字串），而非計算持續時間：即使發生重新掛載或分頁移至背景，它仍能準確維持計時，而這兩者正是持續時間計時器容易出錯的情境。`totalMs` 僅作為填滿比例的分母 — 若省略，圓環將從滿格開始。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同方向一併呈現）、`icon`、`color`、`subtitle` 和 `loading`。它擴充了 `Omit<CardProps, 'children'>`，因此 `title` 是一個有效的 prop（繼承自 `Card`），但它代表的是*卡片標頭*，而非統計數值。若給圖塊傳入 `title` 和 `total`，只會呈現出一個標頭加上下方空白的統計區，這也是為何傳錯配對乍看之下不會顯得壞掉的原因。在窄容器中，`StatCard` 使用行內容器查詢（`containerType: 'inline-size'`，當提供 `icon` 時為 `containIntrinsicInlineSize: '12rem'`）：文字欄會妥善換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架上限為 `maxWidth: '100%'`，而裝飾性的 `icon` 包裝容器（`aria-hidden="true"`）會在寬度小於 `10rem` 時自動隱藏。

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 標頭右上角插槽 |
| `actions` | `ReactNode` | — | 頁尾動作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充了 MUI 的 `Card`，因此 MUI 的 props（`onClick`、`elevation`、`sx` 等）皆會直接透傳。此外也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 圖片 URL；無法載入時退回顯示姓名縮寫 |
| `name` | `string` | — | 用於產生縮寫與替代文字（alt text） |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示機制是**具決定性的**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，也能從視覺上辨識使用者。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若要顯示計數疊加層，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則用來呈現獨立的狀態圓點：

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

底層表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（自 `components/admin-filters` 重新匯出），它們額外提供篩選、排序、分頁與資料列動作等功能。

`<Table>` 採用設定驅動——只需傳入 `columns` + `data`（它不是 MUI 風格的 `<TableRow>` / `<TableCell>` 組合模式）：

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

自 Prism 0.4.13 起，請在識別每筆記錄的欄位上設定 `rowHeader: true`。其儲存格會成為原生的列標頭（row header），讓螢幕報讀器在朗讀其他欄位的量測數值時能夠辨識該筆記錄。
此元件亦支援 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` ——會在目前頁面的每個群組各自呈現一個帶標籤的 `<tbody>`，其中不可選取的 `data-group-header` 列會在 `TableViewport` 的方向鍵導覽中被跳過，且不計入分頁總數，同時在列回呼中保留原始頁面索引），以及 `loading` 等 props（詳見 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可透過鍵盤聚焦的 `TableViewport`，並支援可本地化的 `scrollLabel`。分頁控制項維持在捲動區域之外，並會依容器寬度自動調適（在省略 `onRowsPerPageChange` 時隱藏每頁筆數選擇器、去除重複的目前每頁筆數選項，並在重新開啟分頁選單時重設游標焦點〔roving focus〕）；`maxHeight` 可限制資料列的顯示高度。固定標頭（sticky header）儲存格使用不透明的主題表面色彩。帶有 `onRowClick` 的資料列在資料列本身取得焦點時，會接受非連發的 `Enter` 與 `Space` 鍵（忽略按住不放觸發的 `event.repeat`）；來自巢狀互動式控制項（包含 `[role="combobox"]` 與 `[role="option"]`）的鍵盤事件則維持其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 以確保欄位具備良好可讀性。`AdminDataTable` 接受設定整個表格的 `minWidth` 以及個別欄位的 `ColumnDef.minWidth`。若要使用組合式的 MUI 表格，可直接重用相同的視埠元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁控制項置於 `TableViewport` 外部。它僅提供捲動區域，並不負責列資料、排序或另一套分頁實作。

針對需要讓螢幕報讀器使用者與明眼讀者同時取得精確數值及視覺標記的共用範圍數值比較場景，`@omnitron-dev/prism/components/table`（亦自 `@omnitron-dev/prism/components` 與套件根目錄重新匯出）匯出了 `ComparisonScale`（包含 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會呈現帶有列標頭的原生 `<table>`、裝飾性的 SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列使用四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會呈現於範圍起點，`null` 會呈現 `missingLabel`（預設為 `'—'`）且不顯示標記；無效邊界、重複的 ID、不支援的形狀或超出範圍的數值皆會擲出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦自 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供建立於 `TableViewport` 之上的伺服器端分頁、可排序、可選取管理表格，並具備明確的讀取狀態分離機制，確保過時的資料列與過早出現的總計數絕不會在查詢或授權變更時外洩。

| 狀態 | Props | 呈現行為 |
| --- | --- | --- |
| 初次讀取或範圍變更 | `loading={true}`（優先權高於 `refreshing`） | 在表格上設定 `aria-busy="true"`，於忙碌中的表格外部呈現 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架列，並隱藏先前的資料列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（抑制過早顯示的 `0–0 of 0` 總計）。 |
| 相同授權頁面重新整理 | `refreshing={true}` 且包含已確認的 `data`（`loading={false}`） | 設定 `aria-busy="true"`，在表格外部播報 `refreshingLabel`（預設為 `'Refreshing data…'`，在窄視埠上會妥善換行），將目前的資料列與範圍保持唯讀可見，停用排序、選取、`TableViewport` 鍵盤導覽與分頁（透過 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即關閉任何已開啟的 Portal 化每頁筆數選單），隱藏 `bulkActions` 與部分 `loadError`，在 `<tbody>` 上設定 `inert`，將來自具鍵值資料列或展開的具鍵值詳細資料列（`rowKey` 或 `row.id != null` / `data-keyed`，將互動列維持在 `tabIndex={-1}` 並為群組片段鍵加上 `group:` 前綴）之鍵盤焦點暫存至 `TableViewport`（`[role="region"]`），並在乾淨的重新整理完成後將焦點還原至該確切的 DOM 節點（若發生分頁/排序變更、使用者互動或找不到該資料列則取消還原），同時阻擋來自儲存格或展開列內部 **React portal** 的指標、點擊、變更、送出與鍵盤啟用事件（保留 `Tab` 與 `Escape` 供焦點移動與關閉之用）。 |
| 重新整理且無可用資料列 | `refreshing={true}` 且 `data={[]}` | 僅呈現 `refreshingLabel` 狀態與 `aria-hidden` 骨架；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 確認為空的查詢 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 呈現 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，且排序標頭為非互動式的純文字。 |
| 後續頁面為空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 播報 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`），並在 `page > 0` 時呈現可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），不顯示易生誤導的筆數範圍。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）加上錯誤詳情，抑制 `emptyMessage` 與分頁，並在 `page > 0` 時維持 `Previous page` 啟用。當 `data.length > 0` 時：在現有資料列上方呈現警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不會在內部快取先前的頁面。請傳入 `viewportRef`（`Ref<HTMLDivElement>`），以便在載入中、重新整理、空狀態與錯誤狀態之間持續參照持久的 `TableViewport` 捲動區域（不含分頁）——例如當詳細資料抽屜開啟期間觸發該抽屜的資料列離開表格時，可作為覆蓋層的 `fallbackFocusRef`。在可水平捲動的 `TableViewport` 內部，若 `:focus-visible` 控制項（`button`、`a[href]`、`[role="button"]`）的方框或焦點外框在任一水平邊緣遭到裁切，會水平捲動至可視範圍內（`behavior: 'instant'`，同時支援 LTR 與 RTL），而不捲動整個頁面或再次移動焦點（於程式化重新整理的焦點還原期間會跳過此行為）。其批次動作工具列使用 flex 換行並在已選取計數上設定 `marginInlineEnd: 'auto'`，確保批次動作在 `320px` 寬度及 200% 文字縮放比例下的 LTR 與 RTL 版面中都能妥善換行而不裁切焦點外框。其分頁控制項會在省略 `onPageSizeChange` 時隱藏每頁筆數選擇器、去除重複的目前 `pageSize`、於重新開啟時重設選單焦點、在讀取中斷時關閉開啟中的每頁筆數選單、於 `busy`/`loading` 期間將鍵盤觸發的分頁焦點暫存至 `TableViewport`，並在請求的頁面抵達後將焦點還原至對應的分頁按鈕（或當後續頁面變為空白時，還原至空白頁面的 **Previous page** 按鈕）。**僅有**在已驗證使用者、權限、工作區、篩選條件、排序與頁碼皆未變更時，才應啟用 `refreshing`。只要上述任一項目發生變更，請清除先前的 `data`、`total`、`selectedKeys`、已開啟的資料列選單與 `loadError`，設定 `loading={true}`，並捨棄來自已取代請求的延遲回應。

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

`useChart` 會將你的覆寫設定合併至 Prism 主題的預設值（色彩、格線、工具提示、字型）。請務必透過它來設定，而非直接傳入原始的 ApexCharts 選項——這樣能維持主題的一致性。

獨立的 `components/chart` 進入點可將圖表排除在應用程式的主元件 barrel 之外。繪圖函式庫會延遲載入。數值高度會在載入期間為繪圖區保留空間；封裝容器可在 flex/grid 工作區內收縮。工具提示與圖例會繼承目前啟用的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用動畫，`prefers-reduced-motion` 仍會停用動畫。

針對維運時間序列，請使用直線、明確的單位以及本地／UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層 `number[]` 則維持為圓餅圖／甜甜圈圖的數值格式）。遺失的取樣點請使用 `null`（`y: null`）；切勿以零取代或直接連接長段缺口。在精確數值相當重要時，請提供無障礙名稱（`role="img"`、`aria-label`）以及表格替代方案。選取控制項應為圖片外部的一般鍵盤可操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 型別——請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是以 **children** 傳入（而非 `slides` 陣列屬性）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| 屬性 | 型別 | 預設值 |
| ---- | ---- | ------ |
| `children` | `ReactNode`（投影片） | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number`（毫秒） | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟／索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（其接收一個 `slides` 陣列）。沒有 `controller` 屬性：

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

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本地 GeoJSON 圖層上選擇點位、平移地圖或清除選取。此範例使用隨附的地圖 Worker 與其自有資料執行。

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

新增功能：透過 `ratio` 提供長寬比容器（無版面位移）、發生錯誤時的備援機制（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示 `fallback` 或 `src`/`srcSet` 為空時也會轉譯）、預設延遲載入（可使用 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱為 `ratio`，而非 `aspectRatio`。）來源更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）會推進內部的轉譯世代，同步重新掛載底層的 `<img>` 並忽略已被取代請求的過時 `onLoad`/`onError` 回呼，避免在快速的 `A → B → A` 切換過程中閃現過時像素。

針對互動式頭像或橫幅的上傳／更換介面，請從 `@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`（連同 `Image` 與 `ImageWithDefault`）：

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

`ImageAction` 將 `<Image>` 封裝在單一無障礙 `ButtonBase` 中，並附帶置中的 `CameraIcon`（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup`）；請將任何移除動作保留為同層按鈕，而非將互動元素巢狀包在其中。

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

每個標籤皆為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 等比例調整標籤大小。`variant="list"` 則改為轉譯排序清單。`onTagClick` 會接收完整的標籤物件。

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
| ---- | ---- | ------ | ---- |
| `links` | `BreadcrumbLinkProps[]`（`{ name, href?, icon? }`） | — | 導覽路徑項目 |
| `heading` | `string` | — | 位於路徑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 讓最後一個路徑項目保持可點擊 |
| `backHref` | `string` | — | 在標題前方顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側動作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）可讓麵包屑連結保持為用戶端導覽。請為上層項目提供實際的目的地，並讓目前頁面不設定 `href`。目前頁面會透過 `aria-current="page"` 進行無障礙朗讀。返回、麵包屑以及收合的溢位連結皆強制維持至少 `24 × 24` px 的互動目標尺寸。本網站包含 Prism 修正，可確保在 hydration 之前兩個層級在目前主題下皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` Hook 驅動開啟／錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。同時亦匯出用於右鍵選單的 `<ContextMenu>` 變體。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於多層級導覽網站的多欄式下拉選單。採用設定驅動——傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

側邊欄導覽建構元件。`<DashboardLayout>` 內部即使用此元件；你也可以單獨使用：

由 `data` 屬性驅動——這是一個區段陣列，每個區段皆包含選用的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

直接傳入 React 圖示元素，或傳入字串圖示鍵搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 對應表（若未提供 `render.navIcon`，字串鍵將會以純文字轉譯）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定版面配置的變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端載入進度條——在路由切換期間顯示。從路由器傳入目前的 `pathname`（以及選用的 `search`）；當這些值變更時即完成載入：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設 100ms）可避免在快速切換時閃爍。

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

預設為水平方向；傳入 `orientation="vertical"` 可改為側邊步驟條。`StepperActions` 搭配 `useStepper` 即可處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。你可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件——`<Tabs>` 會從每個面板的 `value` / `label` 建立分頁列，並轉譯目前啟用的面板。`onChange` 會直接接收新的值。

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

當你需要在元件外部管理啟用值狀態時，`useTabs` Hook 可為你處理。Prism 的 `MuiTab` 主題覆寫會在 `:focus-visible` / `.Mui-focusVisible` 上套用內縮的鍵盤焦點外框（`outlineOffset: -4`），使焦點外框在可捲動分頁列（`.MuiTabs-scroller`）的兩側邊緣都不會被裁切，且不影響點擊目標區域。

非受控分頁會選取一個未停用的項目。若所有項目皆已停用，則不會有任何啟用的面板。若受控分頁的 `value` 遺失或已停用，同樣會讓所有行內面板保持非啟用狀態。針對唯讀預覽或等待 hydration 的檢視畫面，請將選取項目維持在受控的 `value` 與 `onChange` 狀態中，同時將初始內容轉譯於已停用的分頁列外部（或透過外部 `panelId`）；啟用分頁後便會啟動該選取項目。在省略 `content` 時，可於 `TabItem` 傳入 `panelId` 將分頁連結至外部面板，並設定 `compactBelow`（`Breakpoint | number`）透過 `ResizeObserver` 量測分頁列的 flex 插槽（不含 `action`），並在低於門檻值時切換為 `NativeSelect`——在模式切換時平順轉移焦點、保留選取狀態且不觸發 `onChange`，同時將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下皆維持為分頁）。

若要讓分頁可個別關閉，請在各項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示為該分頁的一部分，當分頁取得焦點時，按下 **Delete** 鍵即會請求關閉。點擊關閉不會選取非啟用狀態的分頁。`closeDisabled` 會在保留選取功能的同時暫停關閉功能；`closeLabel` 則提供在地化的無障礙名稱。相同的選項亦適用於 `TabPanel` 子元件。關閉僅為一項請求：呼叫端負責確認與移除，以及受控模式下的選取狀態。移除後，焦點會移至下一個可用的分頁，或在關閉最後一個分頁時移至前一個分頁——僅限焦點仍停留在正在關閉的分頁或 `document.body` 時才會如此。將焦點移往他處（或取消延遲關閉）會取消待處理的分頁焦點還原，使後續的移除動作絕不會搶走焦點。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或另一個邏輯上的後續動作。預設情況下，分頁維持不可關閉。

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

將內容包在 `<ScrollSpyProvider>` 中，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` Hook 讀取可視區段（`activeId`）來驅動你自己的導覽列。沒有一體式的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於檢視範圍內的區段。常用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端——請從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（這會在導覽時重設捲動位置——它並非浮動的「回到頂端」按鈕。若需要該功能，請參閱 `useBackToTop` Hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

原生捲動軸的跨瀏覽器樣式設定。在精細指標裝置上，捲動滑塊於閒置時為透明，並於滑鼠懸停於容器或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠的大小。觸控輸入與強制色彩模式（forced-colors mode）會讓原生控制項保持可探索狀態。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍可明確隱藏捲動軸並保留捲動功能。共用的 CSS 基準樣式會為巢狀溢位區域提供相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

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

可用的成員包括 `Field.Text`、`Field.Select`、
`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、
`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、
`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、
`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、
`Field.Phone`、`Field.CountrySelect`、`Field.Editor` 等。

每個文字欄位皆擴充 MUI 的 `TextField` 屬性，並加上以下屬性：

| 屬性 | 型別 | 備註 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你將表單包在 [`<SchemaProvider>`](./forms.md) 中時，Zod 結構描述訊息會自動傳入各欄位（支援 i18n）；`rules` 則可針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（並非 HTML 表單的 `<label>`）。使用 `color` 搭配 `variant` 來呈現狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為預設組合：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。樣式變體包含
`soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色柔色標籤會將其半透明填色與佈景主題的紙張表面（paper surface）合成後再量測對比度，而非僅依據紙張色彩本身計算。它們會選取對小字至少具備 4.5:1 對比度的色調，必要時使用 Prism 的擴展色調階梯。這也能處理具備反轉深色模式色調角色的預設樣式。反轉標籤則使用其白色表面作為比較基準。

色彩仍會繫結至佈景主題的 CSS 變數與自訂前綴。若一般 MUI 調色盤缺乏合適色調，或品牌色彩僅能由瀏覽器解析，則會退回使用語意文字色彩。可透過 `sx` 覆寫外觀呈現；變更表面或文字色彩時，請檢查最終的對比度。請在色彩旁保留文字狀態說明，並在縮放的視覺化圖表中使用清晰易讀的字級。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

具備清除按鈕的防抖（debounced）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入經過該毫秒數後觸發（接收原始字串）——省去你在每個呼叫端手動接線 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於預留文字（placeholder）之外為輸入框命名；`clearTooltip` 則用於命名清除按鈕。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——只要將該 hook 的回傳值展開傳入即可（日期為 Day.js 值）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話框在地化（包含用於首次開啟對話框時隨選載入 `@mui/x-date-pickers` 套件的 `loading`、`loadError` 與 `retry`——載入期間 Escape 與 Cancel 仍保持可用，Apply 會等到欄位載入並驗證完成後才執行，而載入失敗時會顯示帶有 Retry 控制項的 `role="alert"` 橫幅）。另外也匯出了 `<DateRangeInput>`（雙欄位的行內表單，按下 Enter 或 Space 時開啟對話框，且即使在載入期間也會同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於「持續時間」類型的輸入（如 TTL、逾時時間）。其值為**以秒為單位**的持續時間（`null` 代表永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` 會接收 `number | null`（秒數）。自訂數值必須為 `1..9999` 之間的整數（`/^\d+$/`）；空白、零、負數、小數、科學記號或超出範圍的草稿值會保持無效狀態且不會觸發 `onChange`——無論失焦或切換時間單位，都不會重新啟用先前過時的有效值。無效的草稿會透過 `aria-describedby` 關聯顯示可見的 `role="alert"` 訊息，並透過 `setCustomValidity` 設定原生約束驗證（阻擋按 `Enter` 送出表單），同時同步通知 `onValidityChange?: (valid: boolean) => void`，讓上層表單與對話框在值為 `false` 時能停用確認按鈕。即使秒數剛好符合某個預設值，來自上層的回傳更新仍會保持自訂模式的可編輯狀態；而外部 `value` 變更則會替換草稿，且不會將無法精確表示的數值四捨五入（例如 `1.5` 小時會顯示 `1.5` 並回報 `onValidityChange(false)`，直到使用者修正或改選預設值為止）。

單位選擇器採用 Prism 可重設焦點的 `Select`（因此按 `Escape` 取消並重新開啟時，會將漫遊焦點重設至目前啟用的選項），預設值群組帶有 `aria-label={labels?.title ?? 'Duration'}`，而基於 `rem` 的彈性換行版面可確保控制項在 `320px` 寬度與 200% 文字大小下不會被裁切。傳入 `labels`（`DurationPickerLabels`）即可在地化預設值標題（`presets`）、自訂單位字串（`hours`、`days`、`weeks`、`months`）、欄位無障礙名稱（`amount`、`unit`）以及驗證訊息（`invalidAmount`，預設為 `'Enter a whole number from 1 to 9999.'`）。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**無內建資源（asset-free）**——由使用端提供 `options` 清單（以及選用的 `getFlagSrc` 解析函式）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更事件回傳的皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀轉譯器。`toolbar` 屬性接受一個**預設組合**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定——而非單純的陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；請在宿主端對高成本的持久化儲存或預覽進行防抖處理，而非延遲權威草稿本身。
已停用的工具列項目會直接將 `disabled` 轉發至 `ButtonBase`，讓不可用的指令在 Tab 導覽中被跳過且無法觸發；
`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，因此空的復原堆疊永遠不會停用重做功能。

若某個路由不需要語法突顯或編輯功能，可採用更精簡的打包方式：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可在不打包 lowlight 語法庫與語言選擇器的情況下，取得相同的工具列預設組合與純文字可編輯程式碼區塊（並保留程式碼區塊的語言屬性）。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可在不引入編輯器相依套件的情況下進行唯讀顯示。

儲存格式為 TipTap 的 JSON 文件——可於編輯與檢視間攜帶共用、可建立全文搜尋索引，且比原始 HTML 更安全。
（轉譯器匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含突顯顯示的程式碼，請在應用程式進入點匯入一次樣式表。轉譯器會根據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

屬性包含：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（傳入支援路由的 `Link` 以維持內部連結的用戶端導覽）。

若要在不引入語法突顯語法庫的情況下轉譯 Markdown 與經淨化處理的 HTML，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（連同 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"` 與選用的 `math`（搭配 `@omnitron-dev/prism/components/research/styles.css` 延遲載入 KaTeX，支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 以及圍欄式 `math`/`latex`/`tex` 區塊，同時保護如 `\$5` 的貨幣數值並在剪貼簿複製時輸出乾淨的 TeX），同時省略 `rehype-highlight`（`content-renderer` 中的 `Markdown` 即是將 `MarkdownView` 包裝並加上語法突顯，且共用相同的 `math` 屬性）。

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依 title 與 keywords 進行模糊比對（fuzzy-match）；可使用方向鍵與 Enter 操作，按 Esc 關閉。若需受控模式，請傳入 `open`／`onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

用於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採用集中式管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 更新：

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

每個篩選條件的結構為 `{ key, type, label, options?, … }`。此模組亦匯出用於管理表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或可單獨從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 匯入 `AdminDataTable`，以及從 `@omnitron-dev/prism/components/admin-filters/status-chip` 匯入 `StatusChip`，以避免將完整的篩選工具列與圖示彙整模組打包進路由區塊中）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可在地化列選取核取方塊與選取狀態播報。（模組並未匯出 `<AdminFilters>`，也未內建另存為檢視表功能。）控制項會在可用寬度內自動換行。`search` 篩選器會伸展以填滿剩餘空間；select 與範圍控制項則會在溢位前優先縮減寬度。每個工具列請使用一個防抖搜尋欄位——待處理的防抖編輯會繫結至其 `searchKey`，因此切換搜尋欄位、接收外部 `values` 更新或呼叫重設時，都會立即取消過時的待處理編輯；回傳的送出結果會保留較新的按鍵輸入，且觸發時會合併最新的非搜尋篩選值，而不會在無關的篩選器重新轉譯時重設防抖計時器。

日期範圍會儲存為 `<key>From` 與 `<key>To`；數值範圍則儲存為 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出兩端值，並保留其他篩選值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可在地化 `date-range` 輸入框與行事曆彈出視窗；單一 `date-range` 項目上的 `placeholder` 會覆寫共用的日期範圍預留文字。`boolean` 切換標籤會公開 `aria-pressed` 並透過 `multilineChipSx`（`minHeight: '2rem'`）整齊換行，而 `number-range` 篩選器則會轉譯語意化的 `<fieldset>`／`<legend>`，並以自動適應網格呈現 `min`／`max` 欄位（`aria-label="<label> min"`／`"<label> max"`），確保在 `320px` 寬度與 200% 文字大小下仍清晰可讀。部分填入的範圍（包含數值零）亦視為啟用中且可被重設。`onReset` 則可讓宿主端還原其自身的預設值。

## 版面與公用工具 {#layout--utility}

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

左／右錨點請使用 `width`，上／下錨點請使用 `height`（沒有預設的 `size` 屬性）。透過 `variant` 屬性設定變體：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` — 推移內容區域
- `permanent` — 始終保持顯示

除非您自行提供 `PaperProps['aria-label']` 或 `PaperProps['aria-labelledby']`，否則臨時抽屜會自動將 `aria-labelledby` 設為可見的 `title` 標題。傳入 `closeLabel`（預設為 `'Close drawer'`）即可在地化 `44×44` 標頭關閉按鈕；當 `prefers-reduced-motion: reduce` 啟用時，系統會自動套用 `transitionDuration={0}`。傳入 `returnFocusRef` 與 `fallbackFocusRef`（可為單一 ref 或排序後的 ref 陣列，例如 `[viewportRef, searchRef]`），即可將關閉時的焦點還原交給 `useOverlayFocusReturn` 處理；它會依據 `visualViewport`、裁切捲動祖先元素與重疊同層元素檢查可見性，再選擇第一個可見的目標。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝器（提供一致的區段 `gap`，以及選用的 `fill`）。它**不會**繪製標題／麵包屑標頭 — 請在其上方組合 `<Breadcrumbs>` 與標題，或使用版面配置元件。麵包屑請使用獨立的 `<Breadcrumbs>` 元件（見上方）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面目錄，並使用 `DocSectionNav` 呈現目前頁面內的標題導覽。請為每個頁面指派穩定的 ID 與 `href`，讓使用者能在新分頁開啟。將目前頁面的 ID 傳入 `activeId`。若是僅用來分組主題的章節，請提供 `children` 並省略 `href`。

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

搭配靜態 Lumen 版面配置時，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可採用相同行為。請將其根元素置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

Lumen 每份文件會收集一個初始化函式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment target）以及讀者的手動捲動。若沒有收集的繪製器或停用該功能時，伺服器端 hook 會回傳空物件。即使停用指令碼，目前連結仍會維持標記狀態並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 可允許同時展開多個面板：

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

項目結構為：`{ id, title, subtitle?, content, icon?, disabled? }`。套件亦匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派基於 `useId()` 的決定性 `id` 與 `aria-controls`，同時在 SSR 與水合（hydration）期間完整保留任何外部深層連結 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（帶有動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的提供者；沒有通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

將 SVG 內嵌並透過 CSS mask 套用顏色（預設使用 `currentColor` — 可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須針對每種顏色匯出圖示副本即可為圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內設定抽屜（佈景主題模式、版面配置、色彩預設）。請將應用程式包裝在 `<SettingsProvider>` 中，掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它 — 沒有具備 `open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援，並會持久化保存至 localStorage。在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），即可在地化抽屜標題（已連結至 paper 的 `aria-labelledby`）、面板控制項與佈景主題模式名稱。

### 變更日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

繪製變更動態（沒有單一 `<Changelog>` 元件 — 請以 `<ChangelogTimeline>` 組合 `<ChangelogEntry>` 子元件）：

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

- **焦點管理** — 對話框／抽屜中使用 `useFocusTrap`，關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 選單、分頁、步驟引導器、指令面板與燈箱均支援完整鍵盤操作。
- **ARIA 角色** — 正確的 `role`／`aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助函式、`SkipLink` 與 `announceToScreenReader`（`@omnitron-dev/prism/core`），供純圖示按鈕與狀態指示器使用。
- **減少動態效果** — 動畫會遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／選擇器皆繼承 MUI v9 的無障礙基礎架構，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準 `ref` 屬性公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — **不需要**額外包覆 `forwardRef`，取用端的呼叫處也不需要使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會在自身的 props 介面上透過 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端的使用體驗完全一致，且取用端無須繁瑣的 `useImperativeHandle` 樣板程式碼。

## MUI v9 插槽屬性 {#mui-v9-slot-props}

針對支援插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}`／`InputLabelProps={…}`／`MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各取用端時逐步遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

相同的遷移方式也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal／Drawer／Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

下列控制項請使用元件整合匯出（barrel）。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專屬進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆從 `@omnitron-dev/prism/components` 匯出，先前未在本頁列出。此處以它們的實際簽章而非虛構範例呈現 — 補齊它們確實存在的事實。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在資料列掛載時測量高度，因此**支援可變高度**，且單一資料列展開時不會破壞捲動位置。請保持 `getKey` 穩定，並在重新排序時傳入新的 `items` 陣列，使快取的列高度測量結果能在捲動與無關的父層重新繪製期間保留。當父層未受高度限制時（例如在 Dialog 內），請設定 `maxHeight`（會套用 `contain: 'content'` 而非 `'strict'`，使自動高度的檢視區保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 測量實際捲動距離，並在每次進入門檻範圍時觸發一次（當附加的尾端資料仍在範圍內時會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裝至網格儲存格中 |
| `ContentRoot` | 樣式化 `div` | 內容繪製器寫入內容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡側欄的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `@omnitron-dev/prism/components` 與 `content-renderer`）額外提供語法醒目提示；`MarkdownView` **僅**從 `@omnitron-dev/prism/components/markdown-view` 匯出（不在 `@omnitron-dev/prism/components` 中），可繪製經過淨化的 Markdown + HTML 且不載入語法醒目提示規則；兩者皆支援 `math` 以延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 繪製來自指定圖示集的單一表情符號，無須載入選擇器的完整資料集（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 載入失敗狀態會依每個 `native` 字形獨立隔離） |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會退回顯示預設圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 置於內容流中而非頁面邊緣的警示元件。表單錯誤處理原則請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 不需提供者的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --- | --- | --- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 為導覽 API，已於上方說明。組裝出這些元件的基礎組件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 亦有匯出，讓專案能建構四種預設樣式所未涵蓋的導覽結構。僅在有該需求時再使用這些底層組件；預設元件已內建完整的無障礙行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有獨立文件頁面：[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了保留原始碼的「Markdown → 具型別文件 → React」處理路徑（並匯出獨立的 `ResearchDiagram`，支援 `embeddedMedia?: 'inline' | 'text'`，可在載入 Mermaid 之前允許嚴格的純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊）。請匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示框（admonitions）、分頁（tabs）、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷訊息；節點屬性會保留原始碼位置。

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

數學式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼圍欄，而已註冊的小工具（widget）請使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄。`:::note`、`:::warning` 以及搭配巢狀 `:::tab{label="..."}` 的 `:::tabs` 則使用指令語法。自訂小工具為一般的宿主端 React 元件，並具有明確的版本化 prop 驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。登錄表屬於每份文件各自擁有，而非行程層級的全域狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；現有的全域註冊預設仍受支援，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會維持惰性狀態，並附帶原始碼診斷訊息。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 會在停用信任模式（trust）以及套用展開／大小限制的情況下執行。Mermaid 原始碼無法變更轉譯器設定；轉譯出的 SVG 會經過淨化（sanitized）並顯示為隔離的 SVG 影像，在保留版面配置樣式的同時，不會將文件控制的 CSS 插入頁面中。主動式元素與連結會被移除；瀏覽器的影像邊界會停用指令碼與外部資源。主題變更會經過序列化處理。圖表會以其自然寬度為上限置中顯示，並在窄螢幕上先縮放至 75% 後才啟用水平捲動；自訂轉譯器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當轉譯使用明確 `{#id}` 標題錨點、命名空間片段連結與 Docusaurus 風格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、含額外冒號的巢狀提示框、未配對的字面開啟標記、程式碼／數學式／原始 HTML 內完整的圍欄區塊，以及緊接在完整 HTML 註解或簡單成對 `<div>` 後方的提示框）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的轉譯，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時僅顯示圖片描述文字。原始碼／AST／區塊／邊線限制只會約束可接受的輸入規模，**而非執行時間**：Mermaid 仍在瀏覽器的主執行緒上執行。宿主端擁有的小工具必須獨立遵守宿主在無障礙、資源、網路與權限上的政策。此轉譯器僅提供視覺呈現，不提供證明檢查或特定領域的證明語意。不可變修訂版本識別、摘要驗證、授權與發布均由宿主端負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

以 Tiptap/ProseMirror 實作的區塊導向科學編輯器，與 `ResearchDocument` 共用相同的 Markdown、數學式、圖表與小工具契約。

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

`initialSource` 在設計上僅作為初始值，而非每次按鍵都會同步的受控字串。載入另一個版本或明確協調衝突時，請更換 React 的 `key`。`onChange` 會接收一個同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業不需等待防抖（debounced）更新。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突與協作均由宿主端負責。

| Prop | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | Transaction 快照；請將最新快照保留在 ref 中，以避免重新轉譯整個應用程式。 |
| `ref` | `getSnapshot()`、`focus()` 與 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同時鎖定控制項與可編輯表面。 |
| `maxSourceLength` | 原始碼長度限制（以 UTF-16 碼元為單位），受研究文件解析器的全域限制約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 登錄表。 |
| `insertions` | 由宿主提供的額外 `{ id, label, source, keywords? }` 區塊配方。 |
| `blockControls` | 顯示單一上下文區塊邊欄（預設為 `true`）。隱藏時仍可使用鍵盤命令。 |
| `className`, `sx` | 相容於主題的外觀呈現自訂項目。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊小工具與不支援的語法會將原始碼保留為不可分割的原子區塊，並附帶科學預覽與原始碼對話框。上下文邊欄會在滑鼠懸停或選取的區塊旁提供插入功能與區塊選單。拖曳握把即可重新排序；在觸控裝置上請使用選單。不需滑鼠指標，使用 Ctrl/Command + Alt + 上／下方向鍵即可移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror transaction，會拒絕過期的識別碼，並在移動段落後保留遊標位置。每一項離散的區塊操作都是獨立的復原（undo）步驟，與相鄰的文字輸入分開記錄。`blockMenu` 與 `dragBlock` 標籤皆支援當地語系化。整份文件只會掛載單一一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯皆為明確操作。切換為 `readOnly` 會關閉開啟中的編輯對話框並鎖定 transaction 命令。不支援的表格跨欄／跨列（spans）與超出預算的操作都會被拒絕，而不會被靜默扁平化或截斷；若 ProseMirror 過濾器拒絕了文件、區塊原始碼或連結編輯的 transaction，編輯器會引發 `source_rejected` 並保持對話框開啟，同時完整保留使用者的輸入內容。

未更動的區塊會保留原始的換行符號與語法。經過編輯的受支援區塊則會以 Markdown 跳脫字元進行序列化。這**並非**保證每次編輯後都能精確保留每個位元組：HTML 剪貼簿傳輸可能會對一般 Markdown 進行正規化。公式原子、不透明科學原始碼與受支援的格式都會被保留。參考樣式連結（reference-style links）、對齊表格與未知語法結構會維持為原始碼區塊，而不會被破壞性地近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式的模型中保留不可變的版本識別與原始碼定位資訊。

科學預覽會在接近檢視區時才啟用。每次 transaction 時，React 不會重新轉譯父層文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵進行快取。不過，序列化與結構驗證的成本仍與文件大小成正比，且 React 節點檢視（node views）本身亦具有開銷。請將瀏覽器輸入延遲與解析或序列化分開量測；本元件不對編輯時間常數化或任意文件大小提供保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於呈現具型別知識關聯的可設定 React Flow 介面。資料模型獨立於 React Flow 節點座標之外。關聯本身是一級節點，具有有序且具名的輸入與輸出出現項（occurrences），而不會被扁平化為互不相關的成對邊線。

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

本元件不負責驗證或背書該關聯。由宿主端決定它代表引用、假說、推導或其他關聯。在不同角色中重複出現的參與者會被保留，且允許存在環路（cycles）。輸入驗證會拒絕重複的識別碼與懸空參照（dangling references）。實體 ID 與關聯 ID 擁有各自獨立的命名空間。

| Prop | 用途 |
| ---- | ---- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 最多可顯示的實體與關聯節點數量；預設為 300。 |
| `labels` | 當地語系化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取狀態，包含清除選取。 |
| `layout` | 由宿主提供給 `KnowledgeProjection` 的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；並非語意圖譜的變更。 |
| `renderDetails` | 供宿主檢視所選物件的詳細資訊面板。 |
| `height` | 圖表高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式設定與主題整合。 |

可搜尋的索引與圖表會共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖表標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合（Collapse）按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（`labels.title`、`labels.expand` 與 `labels.collapse` 可用於當地語系化這些控制項）。具備鍵盤無障礙支援的索引控制項與清單檢視提供了空間導覽之外的替代方式。有界鄰域（bounded neighbourhood）僅在關聯的所有端點皆包含在內時才會納入該關聯。UI 會明確回報被省略的關聯。大型圖表會先從索引開始，讓使用者自行選擇要檢視的鄰域；該檢視中未出現的邊線並不代表不存在關聯。請僅傳入經授權的資料：此顯示預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線僅作為決定性的起始版面配置，並不代表因果順序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用同一層經過量測的擺放圖層。每一個有序出現項皆會保留其完整文字與識別碼，包含重複的參與者。Prism 會量測實際轉譯出的標籤框尺寸、對過長的角色名稱進行換行，並將標籤框置於不與其他標籤及節點重疊的位置。被偏移的標籤會附帶一條指向自身路徑中點的虛線導引線。在已量測的幾何結構下，擺放結果具有決定性；但這並不代表其為全域最小化版面配置，亦不透過位置編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算擺放位置。平移與縮放會對同一套世界幾何座標進行轉換。符合視窗（fit）控制項會將超出節點邊界的標籤納入計算；後續的編輯操作會保留使用者的檢視區狀態。所有已納入的邊線皆會維持掛載狀態，使檢視區裁剪（viewport culling）不會靜默丟棄角色或改變其擺放位置。`visibleBudget` 仍會限制可納入關聯投影（incidence projection）的規模。選取一條連線即可檢視其關聯與完整的有序連接埠（port）清單；可搜尋的索引依然作為鍵盤操作替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation`，在保留焦點的同時管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸既有的 Tiptap/ProseMirror 堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供現成的區塊體驗；Lexical 提供另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合契約。對於這類工作負載，沒有哪一套會自動變得更快。所選方案讓 Prism 由宿主端主導的 MUI 設計、Markdown 保留以及科學內容渲染維持在單一契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 渲染提供了設計依據。

可檢視的互動式關聯圖表採用 React Flow 實作，並依據其[效能指南](https://reactflow.dev/learn/advanced-use/performance)設計穩定的節點元件、記憶化投影與有界檢視。在測量實際規模後，諸如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作為彙總概覽的宿主層選項。目前元件並非無限制的百萬節點畫布，也不是語意推理引擎。兩項元件皆支援由應用程式主導的標籤、資料、策略與擴充登錄表，且皆不要求特定的領域後端。

Prism 研究編輯器是基於開放的 Tiptap/ProseMirror 核心獨立實作的介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格既非儲存格式，也不是證明模型。即時協作、持久區塊識別、離線草稿、特定領域的語意指令以及證明檢查皆需要明確的宿主端協定，並不因區塊控制項而隱含支援。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面配置、無障礙性以及精確的序列化原始碼快照。另有一組 2000 個區塊的輸入樣本記錄了 beforeinput 至動畫影格的耗時；這些屬於本機診斷量測結果，並非實地 INP 指標，也不代表最快編輯器的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件 / 輔助工具 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；建議透過此子路徑匯入以限定於路由範圍內） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 單一表情符號字形渲染器，不包含選擇器搜尋目錄 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經過清理消毒的 Markdown + HTML 渲染器，不含語法醒目提示文法（支援 `math` 以延遲載入 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定長寬比圖片與無障礙頭像／橫幅操作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 獨立的檔案上傳表單欄位，不包含日期／時間選擇器或編輯器套件包 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於 `<Dialog scroll="paper">`、在 `sm` 斷點以下可重複使用的行動端底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選用式晶片樣式輔助工具，可在保持圖示／刪除控制項不縮小的前提下換行顯示無空白的長標籤 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，具備 `embeddedMedia="text"` 純文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依優先順序排列、避開 MapLibre 控制項且互不重疊的地圖標籤配置 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 唯讀的結構化 TipTap 顯示元件，不含編輯器相依套件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具無障礙支援的共用範圍數值比較表格，並以不同 SVG 形狀區分項目 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具無障礙支援的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`），並可保留焦點位置 |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 與伺服器無關的精確十進位小數與幣別金額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 與伺服器無關的更新監視器工廠函式，不相依於 React 或 MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | 採用 CSS 捲動貼齊的水平項目軌道，支援響應式 `itemWidth` 與懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具語系感知的倒數計時狀態晶片，依序轉換 `later` → `soon` → `urgent` → `overdue` 並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可收合的 `tile`／`banner`／`compact` 版位插槽，具備可維持版面配置的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 指令式錯誤邊界觸發與堆疊訊框解析輔助工具 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 劇透遮罩外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選用式元件匯入 {#opt-in-component-imports}

Console 透過專用的套件進入點匯入其元件。已發佈建置中的每個進入點皆同時包含 JavaScript 與型別宣告檔，因此應用程式無須載入地圖或富文字編輯器，即可使用導覽、回饋與資料表格功能。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（外加專供 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 使用的 `*/styles.css` 樣式表子路徑）。

使用 `@omnitron-dev/prism/core`（對於不使用 `stylis-plugin-rtl` 的固定由左至右版面應用程式，則可使用 `@omnitron-dev/prism/core/ltr`）取得 `PrismProvider` 與其核心 Hooks；使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基本元件與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面組合；使用 `@omnitron-dev/prism/state` 取得狀態存放區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；而在需要避免用戶端 UI 相依性時，則可使用與伺服器無關的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根目錄匯出桶仍維持相容，但選用式匯入能讓取用端更精確地控制其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件組建而成的整頁複合區塊
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動表單
- [Hooks 目錄](./hooks-catalog.md) — 全部 55 個 React Hooks
- [佈景主題](./theme.md) — 色彩、字體排版、深色模式
