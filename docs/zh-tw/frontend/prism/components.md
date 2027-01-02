---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具與元件的參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code** 檢視 TypeScript 程式碼。
即使停用 JavaScript，這份參考文件仍可正常閱讀。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入選項而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入資料 | [表單](#input--form) |
| 編排頁面配置 | [版面配置工具](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

如需完整的畫面區塊，請參閱[區塊](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例起始於有效狀態。選取 **Show validation error** 以檢視 `FormAlert`；該訊息僅屬於此範例。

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
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 關閉回呼函式（僅在 `closable={true}` 時轉譯關閉按鈕） |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺呈現權重 |
| `icon` | `ReactNode \| false` | （衍生推斷） | 自訂圖示覆寫（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕（必須設為 `true`，`onClose` 才會轉譯按鈕） |

**`<FormAlert>`** 是呈現**行內**表單錯誤的標準元件——toast/snackbar 僅保留給暫時性的背景事件使用。其預設為 `severity="error"`；請透過 **children** 傳入訊息（沒有 `error` 屬性）。當啟用 `autoScroll` 時，元件會遵循 `prefers-reduced-motion: reduce`（改用 `behavior: 'instant'` 而非 `'smooth'`）。與 `react-hook-form` 搭配使用：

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

當新的建置版本發布時，保持編輯器維持掛載狀態。每個應用程式建立一個監視器，並將其通知轉譯在路由器之上。讀取器由您的應用程式自行實作。在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，而 HTML 則包含對應的 `<meta name="build">` 標籤。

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

上述讀取器僅會比對建置 ID。若涉及系統維護作業，請使用受信任的狀態端點來明確授權或結束暫停狀態。在啟用阻斷式回應前，請先決定各狀態的顯示方式。

| 快照狀態 | 使用者看到的畫面 | 狀態變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 同時也是首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 可選的 `checkAt`（以 epoch 毫秒表示）會要求再次讀取。到達該時間點並不會觸發暫停。 |
| `holding` | 帶有必要 `title` 的互動視窗 | 經驗證的狀態，或在收到已驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 處於暫停狀態時讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供操作的非阻斷式通知 | 偵測到不同的建置版本或發生 Vite 預載錯誤。單憑資源載入錯誤無法證明有新版本更新。 |

`useUpdateMonitor` 會隨其所屬元件的生命週期啟動並釋放觀察者。
預設輪詢間隔為一般狀態下每 60 秒一次、阻斷狀態下每 5 秒一次。
讀取操作會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在恢復時再次檢查。
單憑讀取失敗無法解除暫停狀態。請將表單保持掛載在互動視窗後方。
按下 Escape 鍵與點擊背景遮罩均無法關閉該視窗。監視器永遠不會自動重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監視器，而不引入 React 或 MUI，
請從 `@omnitron-dev/prism/update-monitor` 匯入 `createUpdateMonitor`（及其型別
`UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）——它匯出的工廠函式
與 `@omnitron-dev/prism/components/alert` 完全相同，同時將 `useUpdateMonitor` 與
`UpdateNotice` 保留在 UI 進入點中。
參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出了 `<NotificationCenter>`，這是一個支援鍵盤無障礙操作的通知對話方塊，用於 Console 與協作研究工作區。開啟對話方塊不會自動將項目標記為已讀；宿主端需負責提供經授權且分頁的 `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead` 以及可選的 `onMarkAllRead` 回呼函式。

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

暫時性的全域通知。`<PrismProvider>` **不會**自動掛載 snackbar 宿主元件——在呼叫 `useSnackbar()` 之前，請先使用 `<SnackbarProvider>`（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）包覆您的應用程式：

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

`useSnackbar()` 也提供了 `success` / `error` / `warning` / `info` / `close` 捷徑方法。可在 `<SnackbarProvider>` 上設定 `defaultDuration`、`defaultPosition` 與 `sx`（`maxSnackbars` 雖為了相容性而宣告在屬性型別中，但在執行時期會被忽略：同一時間最多只會轉譯一個 snackbar，每次呼叫 `show()` 都會取代目前顯示的項目）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是一個受控元件——請串接 `open` / `onClose` / `onConfirm`（沒有提供 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 可在解析期間顯示旋轉載入指示器。在內部實作上，`<ConfirmDialog>` 會使用同步的 `acting` ref 來保護 `onConfirm` 與 `onClose`，因此在 React 提交停用狀態之前，快速的雙擊或重入回呼都會被忽略；同時會抑制 `DialogActions` 上長按 `Enter` 所產生的重複觸發（`event.repeat`），並且每當 `open && loading` 停用了已取得焦點的操作按鈕，或是當 `disabled` 在 **Confirm** 取得焦點時撤銷確認權限（若 **Cancel** 原本有焦點，則保留 **Cancel** 的焦點），都會在 `useLayoutEffect` 中將焦點移至 `[role="dialog"]`，使焦點永遠不會掉回 `document.body`（即使立即遭拒或審查中途發生權限變更，也能將 `Escape` 鍵盤事件保留在對話方塊內）。此外也匯出了 `<DeleteDialog>` 預設元件。在 `<ConfirmDialog>` 或 `<DeleteDialog>` 上傳入 `mobileSheet`（預設為 `false`）——或將從 `@omnitron-dev/prism/components/confirm-dialog` 匯出的 `mobileDialogSheetSx` 輔助樣式套用至自訂的 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`——即可在 `sm` 斷點以下轉譯為底部工作表（最高達 `90dvh`，支援安全區域與 `env(keyboard-inset-height)`，具備可捲動內容與可換行操作按鈕），同時維持桌面版、`fullScreen` 與 `scroll="body"` 的行為不變。

對於在捲動檢視佐證資料時仍須保持標題與決策按鈕可見的長時間維運審查流程，`@omnitron-dev/prism/components/confirm-dialog` 亦匯出了 `<ReviewDialog>`：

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

當審查流程尚無法安全關閉時，請省略 `onClose`；關閉退出後，焦點會透過 `useOverlayFocusReturn` 返回至觸發元素。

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

整合了 Prism 主題的標準 MUI 工具提示元件。請用它包覆單一子元素（不可為 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

佔滿整個視埠的載入進度條——常見用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 進行轉譯，或透過 `slots.progress` / `slotProps.progress` 覆寫進度指示器。另外也匯出了 `SplashScreen`（品牌全螢幕啟動畫面）與 `Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動畫預留位置元件。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包裝了 MUI 的 Skeleton（`variant`：`text` / `circular` / `rectangular`）。若需複合式預留位置，請使用專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建的具名插圖）。`icon` 會轉譯在圓形彩色容器內；`illustration` 則會依原樣轉譯。`SearchEmptyContent` 與 `LoadingEmptyContent` 為預設變體。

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

可捕捉同步轉譯錯誤。無法捕捉非同步或事件處理常式中的錯誤——這類錯誤會交由全域 window 錯誤處理常式處理。若省略 `fallback`，則會使用內建的錯誤畫面（在開發模式下會顯示堆疊詳細資訊）。

請在路由出口周圍放置路由邊界，並將需要持續保留狀態的編輯器置於邊界之外。若新的 `resetKeys` 值導致錯誤發生，邊界只會顯示一次 fallback；之後鍵值再次變更時，才會重設已顯示的 fallback。這可防止在同一次更新期間重試失敗的路由。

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

包含線性與圓形變體，支援確定進度與不確定進度模式。（沒有匯出單一的 `<Progress>` 元件——請挑選對應的特定元件使用。）

`CountdownRing` 是倒數至指定的**截止時間**（`Date` 或 ISO 字串），而非計算持續時間：即使發生元件重新掛載或分頁切至背景執行，它依然能準確計時，而持續時間計時器在這兩種情況下都會產生誤差。`totalMs` 僅作為計算已填滿比例的分母——省略該屬性時，圓環會從全滿狀態開始倒數。當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接收 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同方向一併算繪）、`icon`、`color`、`subtitle` 與 `loading`。它擴充自 `Omit<CardProps, 'children'>`，因此 `title` 也是有效的 prop（繼承自 `Card`），但它是**卡片標頭**，而不是統計數值。如果為一個方塊傳入 `title` 與 `total`，會算繪出一個只有標頭而下方統計區為空的卡片，這也是為什麼錯誤的屬性配對乍看之下不會顯得壞掉。在窄容器中，`StatCard` 會使用行內容器查詢（當提供 `icon` 時設定 `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）：文字欄會正常換行（`minWidth: 0`、`overflowWrap: 'anywhere'`），載入骨架的上限為 `maxWidth: '100%'`，且裝飾性的 `icon` 包裝層（`aria-hidden="true"`）會在寬度低於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ---- | ---- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 標頭右上角插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

`Card` 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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
| ---- | ---- | ---- | ---- |
| `src` | `string` | — | 圖片 URL；失敗時退回顯示姓名縮寫 |
| `name` | `string` | — | 用於產生姓名縮寫與替代文字 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示機制是**具決定性的**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有照片，使用者在視覺上仍然可以辨識。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 包裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若要顯示計數覆蓋層，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則會算繪獨立的狀態圓點：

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

`max` 會以 `+` 後綴限制顯示數值的上限（`99+`）；`variant="dot"` 則會顯示不帶數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

低階表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（從 `components/admin-filters` 重新匯出），兩者皆額外提供篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動——請傳入 `columns` + `data`（它不是 MUI 風格的 `<TableRow>` / `<TableCell>` 組合方式）：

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

從 Prism 0.4.13 起，請在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標頭，讓螢幕閱讀器在讀取其他欄位數值時能辨識該筆記錄。此元件也支援 `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }`——在目前頁面上為每個群組算繪一個帶標籤的 `<tbody>`，其中不可選取的 `data-group-header` 列會在 `TableViewport` 方向鍵導覽時被略過，且不計入分頁筆數，同時在列回呼函式中保留原始頁面索引）與 `loading` 等屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用有邊界、可透過鍵盤聚焦的 `TableViewport`，並支援可本地化的 `scrollLabel`。分頁元件保留在捲動區域之外，並會依容器寬度自動調適（在省略 `onRowsPerPageChange` 時隱藏每頁筆數選擇器、去除重複的作用中頁面大小，並在重新開啟時重設分頁選單的輪巡焦點）；`maxHeight` 用於限制列區的顯示高度。固定標頭儲存格使用不透明的主題表面色彩。帶有 `onRowClick` 的列在列本身獲得焦點時，可接受非長按重複的 `Enter` 與 `Space` 鍵（忽略按住按鍵產生的 `event.repeat`）；來自巢狀互動控制項（包含 `[role="combobox"]` 與 `[role="option"]`）的鍵盤事件則保留其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 讓欄位保持易讀。`AdminDataTable` 可接受表格層級的 `minWidth` 以及個別欄位的 `ColumnDef.minWidth`。若要建構組合式的 MUI 表格，請直接重複使用相同的視埠元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁元件放在 `TableViewport` 之外。它提供的是捲動區域，而非列資料、排序或第二套分頁實作。

若需要在共用範圍內進行數值比較，讓螢幕閱讀器使用者與明眼讀者都能同時取得精確數值與視覺標記，`@omnitron-dev/prism/components/table`（亦從 `@omnitron-dev/prism/components` 與套件根目錄重新匯出）匯出了 `ComparisonScale`（以及 `ComparisonScaleProps` 與 `ComparisonScaleRow`）：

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

`ComparisonScale` 會算繪原生 `<table>`，包含列標頭、裝飾性的 SVG 點狀圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列使用四種可區分的標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；`0` 會算繪在範圍起點，`null` 會算繪 `missingLabel`（預設為 `'—'`）且不顯示標記，而無效的邊界、重複的 ID、不支援的形狀或超出範圍的數值則會擲出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦從 `@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供建置於 `TableViewport` 之上的伺服器分頁、可排序、可選取的管理表格，並具備明確的讀取狀態分離機制，確保過時的列資料與過早顯示的總計絕不會在查詢或授權變更之間洩漏。

| 狀態 | 屬性 | 算繪行為 |
| --- | --- | --- |
| 首次讀取或範圍變更 | `loading={true}`（優先於 `refreshing`） | 在表格上設定 `aria-busy="true"`，在忙碌中的表格外部算繪 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架列，並隱藏先前的列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（抑制過早出現的 `0–0 of 0` 總計）。 |
| 同一已授權頁面重新整理 | `refreshing={true}` 且具有已確認的 `data`（`loading={false}`） | 設定 `aria-busy="true"`，在表格外部播報 `refreshingLabel`（預設為 `'Refreshing data…'`，在窄視埠上會正常換行），以唯讀方式保留目前的列與筆數範圍可見，停用排序、選取、`TableViewport` 鍵盤導覽與分頁（透過 `<TablePagination key={busy ? 'pending' : 'ready'}>` 立即關閉任何開啟中的傳送門式每頁筆數選單），隱藏 `bulkActions` 與部分 `loadError`，在 `<tbody>` 上設定 `inert`，將展開的詳細資料列算繪為扁平的同層 `<TableRow key="detail:...">` 元素（使展開、收合或排序列時可保留已聚焦的控制項與未儲存的編輯而不重新掛載主列），將鍵盤焦點從具鍵值的列、展開的具鍵值詳細資料列（`rowKey` 或 `row.id != null` / `data-keyed`，並使互動列保持 `tabIndex={-1}`）、停用的標頭控制項（`<StyledTableHead>`）或消失的批次操作暫時停駐到 `TableViewport`（`[role="region"]`）上——同時將由批次操作開啟的傳送門式對話框的焦點還原保留給對話框本身——並在乾淨重新整理後將焦點還原回該確切的 DOM 節點（若發生分頁/排序變更、使用者互動或找不到該列則取消還原），並阻擋來自儲存格或展開列內部 **React portals** 的指標、點擊、變更、送出與鍵盤啟動事件（保留 `Tab` 與 `Escape` 用於焦點移動與關閉）。 |
| 重新整理但無可用列 | `refreshing={true}` 且 `data={[]}` | 僅算繪 `refreshingLabel` 狀態與 `aria-hidden` 骨架；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 已確認的空查詢結果 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 算繪 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，且排序標頭為純文字不可互動。 |
| 空白的後續頁面 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 播報 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`），並在 `page > 0` 時算繪可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），而不顯示誤導性的筆數範圍。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）+ 錯誤詳細資訊，抑制 `emptyMessage` 與分頁，並在 `page > 0` 時保持 `Previous page` 啟用。當 `data.length > 0` 時：在現有列上方算繪警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不會在內部快取先前的頁面。傳入 `viewportRef`（`Ref<HTMLDivElement>`）即可在載入、重新整理、空狀態與錯誤狀態之間持續參照 `TableViewport` 捲動區域（不含分頁）——例如在詳細資料抽屜開啟期間若原本開啟該抽屜的列離開表格時，可作為覆蓋層的 `fallbackFocusRef`。在可水平捲動的 `TableViewport` 內，若 `:focus-visible` 控制項（`button`、`a[href]`、`[role="button"]`）的方框或焦點外框在任一水平邊緣遭到裁切，它會水平捲動至可視範圍內（`behavior: 'instant'`，同時支援 LTR 與 RTL），而不會捲動整個頁面或再次移動焦點（程式化重新整理焦點還原期間會略過此行為）。其批次操作工具列採用 flex 換行設計，在已選取計數上設定 `marginInlineEnd: 'auto'`，並在批次操作列與分頁控制項上設定 `scrollMarginBlock: '6px'`，使批次操作在 LTR 與 RTL、寬度 `320px` 以及 200% 文字大小下都能整齊換行且不裁切焦點外框；此外，清除選取、刪除所有列或重新整理時，除非焦點已移往別處，否則焦點會從已移除的批次按鈕返回 `TableViewport`。其分頁控制項會在省略 `onPageSizeChange` 時隱藏頁面大小選擇器、去除重複的作用中 `pageSize`、在重新開啟時重設選單焦點、在讀取中斷時關閉開啟中的頁面大小選單、在 `busy`/`loading` 期間將鍵盤觸發的分頁焦點暫時停駐於 `TableViewport`，並在請求的頁面抵達後將焦點還原至對應的分頁按鈕（或在後續頁面變為空白時還原至空白頁面的 **Previous page** 按鈕）。**僅**在已驗證使用者、權限、工作區、篩選條件、排序與頁碼皆未變更時，才啟用 `refreshing`。只要其中任何一項發生變更，請清除先前的 `data`、`total`、`selectedKeys`、開啟的列選單與 `loadError`，設定 `loading={true}`，並捨棄已被取代之請求的遲來回應。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（色彩、格線、工具提示、字型）。請務必透過它來設定，而非直接傳遞原始 ApexCharts 選項——這樣能確保主題風格一致。

獨立的 `components/chart` 進入點可將圖表排除在應用程式的主元件匯出桶（barrel）之外。繪圖函式庫採延遲載入。數值型高度會在載入期間預留圖表空間；包裝容器可在 flex/grid 工作區內縮小。工具提示與圖例會繼承作用中的主題，包含自訂 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會停用動畫。

針對維運時間序列，請使用直線、明確單位與本地/UTC 時間標籤。`ChartSeries` 接受 `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>` 以及 `Array<{ x: string | number; y: [number, number] | null }>`（用於 `rangeBar` 與 `rangeArea` 區間，而頂層 `number[]` 在 pie/donut 圖表中則維持純數值）。遺漏的取樣點請使用 `null`（`y: null`）；請勿以零替代或連接過長的斷層。當精確數值重要時，請提供無障礙名稱（`role="img"`、`aria-label`）與表格替代方案。選取控制項應為位於影像外部的一般鍵盤可操作按鈕。`ChartLegends` 會將過長的標籤自動換行。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請使用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是以 **children** 的形式傳入（而非 `slides` 陣列 prop）：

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

使用 `useLightbox` 驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開至 `<Lightbox>`（其接收 `slides` 陣列）。此元件沒有 `controller` prop：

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

在本機 GeoJSON 圖層上選取一個點、平移地圖或清除選取。此範例使用隨附的地圖 worker 與其自有資料執行。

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

額外提供：透過 `ratio` 建立的長寬比容器（無版面偏移）、錯誤時的備援機制（`fallbackSrc` URL 或 `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示 `fallback` 或 `src`／`srcSet` 為空時仍會渲染）、預設延遲載入（可用 `disableLazy` 停用），以及選用的載入 `placeholder`。（prop 名稱為 `ratio`——而非 `aspectRatio`。）來源屬性更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）會推進內部的渲染世代（render generation），同步重新掛載底層的 `<img>` 並忽略來自已淘汰請求的過時 `onLoad`／`onError` 回呼，避免在快速的 `A → B → A` 切換過程中出現過時像素閃爍。

針對互動式頭像或橫幅上傳／變更介面，請從 `@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`（與 `Image` 及 `ImageWithDefault` 一同提供）：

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

`ImageAction` 將 `<Image>` 包裝在單一個無障礙 `ButtonBase` 中，並附帶置中的 `CameraIcon`（支援 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`／`aria-describedby`／`aria-haspopup`）；若有任何移除操作，請將其保留為同層（sibling）按鈕，而不要將互動式元素巢狀嵌入其中。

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

每個標籤的格式為 `{ id, name, slug, postCount, … }`；標籤雲會依 `postCount` 的比例調整標籤大小。`variant="list"` 則改為渲染排序清單。`onTagClick` 會接收完整的標籤物件。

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

| Prop | 類型 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]`（`{ name, href?, icon? }`） | — | 麵包屑路徑 |
| `heading` | `string` | — | 麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 保留最後一項麵包屑的可點擊狀態 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以維持麵包屑連結在用戶端進行導覽。請為上層項目提供實際的目的地路徑，並讓目前頁面不帶 `href`。目前頁面會透過 `aria-current="page"` 進行無障礙宣告。返回按鈕、麵包屑與收合的溢位連結皆強制要求至少 `24 × 24` px 的互動目標尺寸。本網站已包含 Prism 修正，確保兩層內容在 hydration 完成前於作用中主題下皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發器使用：

`<Menu>` 採設定驅動（config-driven）——傳入 `items`（`MenuItemDef[]` 型別），並使用 `useMenu` hook 驅動開啟與錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。另亦匯出了 `<ContextMenu>` 變體供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄式下拉選單。採設定驅動——傳入 `data` 陣列即可（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

適用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent`（而非 `href`）進行導覽；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非使用固定的 `columns` 欄數）：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件；您也可獨立使用：

由 `data` prop 驅動——為一個區段陣列，每個區段包含選用的 `subheader` 與 `items` 陣列（作用中狀態會自動從路由器推導）：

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

可直接傳入 React 圖示元素，或傳入字串圖示鍵值並搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 對照表（若未提供 `render.navIcon`，字串鍵值會直接渲染為純文字）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂部的載入進度條——會在路由切換期間顯示。將路由器目前的 `pathname`（以及選用的 `search`）傳入；當這些值變更時即完成進度：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設 100ms）可避免在快速切換時出現閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採設定驅動——傳入 `steps` 陣列即可（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；傳入 `orientation="vertical"` 可改為側邊步驟條。`StepperActions` 與 `useStepper` 涵蓋了下一步／上一步／重設的接線邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件——`<Tabs>` 會根據每個面板的 `value` / `label` 建立分頁列並渲染作用中的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理作用中分頁值狀態時，可使用 `useTabs` hook。Prism 的 `MuiTab` 主題覆寫會在 `:focus-visible` / `.Mui-focusVisible` 上套用內縮的鍵盤焦點外框（`outlineOffset: -4`），使焦點環在可捲動分頁列（`.MuiTabs-scroller`）的兩側邊緣皆不會被裁切，同時不改變點擊感應區域。

非受控（uncontrolled）分頁會自動選取一個已啟用的項目。若所有項目皆為停用狀態，則不會有作用中的面板。受控（controlled）分頁若其 `value` 缺失或為停用狀態，亦會使所有內嵌面板保持非作用中。針對唯讀預覽或等待 hydration 的檢視，請將選取狀態維持於受控的 `value` 與 `onChange` 狀態中，同時將初始內容渲染在已停用的分頁列外部（或透過外部 `panelId`）；啟用分頁後即可啟動該選取項目。當省略 `content` 時，可在 `TabItem` 上傳入 `panelId` 以將分頁連結至外部面板；並設定 `compactBelow`（`Breakpoint | number`），透過 `ResizeObserver` 量測分頁列的 flex 插槽寬度（不含 `action`），在低於臨界值時切換為 `NativeSelect`——在模式切換時平順轉移焦點、保留選取狀態且不觸發 `onChange`，並將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下仍維持為分頁形式）。

若要讓個別分頁可關閉，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該分頁的一部分，且當分頁取得焦點時按下 **Delete** 鍵可觸發關閉請求。點擊關閉按鈕不會選取非作用中的分頁。`closeDisabled` 會暫停關閉功能，同時保留選取操作；`closeLabel` 則提供在地化的無障礙名稱。上述選項同樣適用於 `TabPanel` 子元件。關閉僅為一項請求：呼叫端負責確認與移除操作，並在受控模式下管理選取狀態。移除後焦點會移至下一個可用的分頁，或在關閉最後一個分頁時移至前一個分頁——僅限於焦點仍停留在正在關閉的分頁或 `document.body` 時。若焦點已移至他處（或取消了延遲關閉），則會取消待處理的分頁焦點還原，確保後續的移除操作絕不會搶奪焦點。當所有分頁皆被移除時，呼叫端應將焦點移至建立分頁的控制項或其他符合邏輯的下一步動作。預設情況下，分頁維持不可關閉。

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

將內容包裝在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取目前進入檢視範圍的區段（`activeId`）以驅動您自己的導覽列。沒有一體式的 `<ScrollSpy items={…}>` 導覽小工具：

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

每當路由變更時將視窗捲動回頂部——請從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件會在導覽時重設捲動位置——它並非浮動的「回到頂部」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

原生捲軸的跨瀏覽器樣式設定。在使用精細指標（fine pointer）時，捲軸滑塊在閒置期間呈透明狀態，並在滑鼠懸停於容器上方或內部取得鍵盤焦點時顯示。顯示狀態不會改變捲動視埠（scrollport）的尺寸。觸控輸入與強制色彩模式（forced-colors）會保持原生控制項的可發現性。

`autoHide` 預設為 `true`；設為 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍可明確隱藏捲軸列同時保留捲動功能。共用的 CSS 基準樣式會為巢狀溢位區域提供相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合 react-hook-form 的輸入元件**命名空間**——您會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一多型的 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位都繼承自 MUI 的 `TextField` props，並額外提供：

| Prop | 型別 | 備註 |
| ---- | ---- | ---- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 每個欄位專屬的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您以 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod schema 的驗證訊息會自動傳遞至各欄位（支援 i18n）；若設定 `rules`，則可針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤晶片（並非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 呈現狀態膠囊；`StatusLabel` 與 `BooleanLabel` 為預設變體：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立匯入進入點為 `@omnitron-dev/prism/components/label`。變體（variant）包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 soft 標籤會將其半透明填色疊加於佈景主題的紙張背景表面後再計算對比度，而非僅依據單純的紙張底色計算。它們會選取對小字體具備至少 4.5:1 對比度的色調，並在需要時使用 Prism 的延伸色階（tonal scale）。這同樣適用於在深色模式下具有反轉色調角色的預設變體。反轉（inverted）標籤則使用其白色表面作為對比度計算基準。

顏色仍會維持與佈景主題的 CSS 變數及自訂前綴繫結。缺乏合適色調的一般 MUI 調色盤，或僅能在瀏覽器中解析的品牌色，將會退回使用語意化文字色。`sx` 可覆寫外觀樣式；變更表面色或文字色時，請確認最終的對比度是否足夠。請在顏色的同時保留文字狀態說明，並在縮放的視覺化圖表中維持清晰可讀的文字大小。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

具備清除按鈕的防抖動（debounced）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入指定毫秒後觸發（並傳入原始字串），省去在每個呼叫端手動串接 `useDebounce` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則用於設定清除按鈕的提示名稱。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——直接將 hook 的回傳值展開傳入即可（日期採用 Day.js 值）：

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

`variant` 可為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話框在地化（包含首次開啟對話框時隨需載入 `@mui/x-date-pickers` bundle 所用的 `loading`、`loadError` 與 `retry`——載入期間 Escape 與 Cancel 仍保持可用，Apply 則會等待欄位載入並驗證完成，而載入失敗時會顯示帶有 Retry 控制項的 `role="alert"` 橫幅）。此外也匯出了 `<DateRangeInput>`（雙欄位的行內表單，可透過 Enter 或 Space 開啟對話框，且即使在載入期間也能同步外部的 `startDate`/`endDate` 更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於「持續時間」類型的輸入（如 TTL、逾時設定）。值代表**以秒為單位**的時長（`null` 表示永久／無限期）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` 會接收 `number | null`（秒數）。自訂數值必須為 `1..9999` 之間的整數（`/^\d+$/`）；空白、零、負數、小數、科學記號或超出範圍的草稿輸入會保持無效狀態且不會觸發 `onChange`——無論失焦或切換時間單位，都不會重新觸發過時的合法值。無效的草稿輸入會透過 `aria-describedby` 連結並顯示可見的 `role="alert"` 訊息，透過 `setCustomValidity` 設定原生表單約束驗證（防止按下 `Enter` 送出表單），並同步通知 `onValidityChange?: (valid: boolean) => void`，讓父層表單與對話框能在值為 `false` 時停用確認按鈕。由父層回傳的相同更新會保留自訂模式的可編輯狀態，即使秒數剛好吻合預設選項亦然；而外部 `value` 變更時則會替換草稿且不對無法精確表示的數值進行四捨五入（例如 `1.5` 小時會顯示 `1.5` 並回報 `onValidityChange(false)`，直到修正或改選預設選項為止）。

單位選擇器採用 Prism 具焦點重設功能的 `Select`（因此按 `Escape` 取消並重新開啟時，會將移動焦點重設回目前作用中的選項），搭配響應式的 `min(...)` 尺寸設定與 `whiteSpace: 'normal'`／`overflowWrap: 'anywhere'`，確保較長的翻譯單位標籤與 `role="alert"` 驗證訊息在 `320px` 寬度及 200% 文字放大倍率下仍能正常換行而不致產生水平溢位。預設選項群組帶有 `aria-label={labels?.title ?? 'Duration'}`，並透過基於 `rem` 的 flex 換行機制確保控制項不會被裁切。傳入 `labels`（`DurationPickerLabels`）即可在地化預設選項說明（`presets`）、自訂單位字串（`hours`、`days`、`weeks`、`months`）、欄位無障礙名稱（`amount`、`unit`）以及驗證訊息（`invalidAmount`，預設為 `'Enter a whole number from 1 to 9999.'`）。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家下拉選單。此元件為**無靜態資源（asset-free）**設計——由呼叫端提供 `options` 清單（並可選擇性提供 `getFlagSrc` 解析器）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

數值與變更事件使用小寫的 ISO 3166-1 alpha-2 代碼（傳入 `null` 可清除選取，並可選擇性設定 `worldwideValue`／`worldwideLabel` 以提供全球選項）。在選擇器內部，每個國家名稱只會由欄位值與可見的選項文字**播報一次**（國旗與地球圖示外層容器皆帶有 `aria-hidden="true"` 與 `alt=""`），選項標籤在 `320px` 寬度及 200% 文字放大倍率下會正常換行（`overflowWrap: 'anywhere'`），而 ISO 代碼副標題則使用 `text.secondary` 對比度。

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

變更會在編輯器交易（transaction）時同步傳遞；耗時的持久化儲存或預覽應在宿主端進行防抖動處理，而非針對權威草稿本身進行防抖動。已停用的工具列項目會將 `disabled` 直接轉傳至 `ButtonBase`，讓無法使用的指令在 Tab 導覽中被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，確保空的復原堆疊絕不會停用重做功能。

若某個路由不需要語法高亮或編輯功能，可採取下列方式縮減 bundle 體積：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可使用相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），而無需打包 lowlight 語法規則或語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可進行唯讀顯示而不引入編輯器相關相依套件。

儲存格式為 TipTap 的 JSON 文件——在編輯與檢視模式間具備可攜性、可供全文搜尋建立索引，也比原始 HTML 更安全。（渲染器匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法高亮的程式碼，請在應用程式進入點匯入一次樣式表。渲染器會依據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props 包含：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（傳入具備路由感知能力的 `Link` 可讓內部連結維持在用戶端導覽）。

當需要渲染 Markdown 與淨化後的 HTML 且不需要語法高亮語法規則時，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（連同 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，並支援 `embeddedMedia="text"` 與可選的 `math`（搭配 `@omnitron-dev/prism/components/research/styles.css` 延遲載入 KaTeX，支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 以及圍欄式 `math`/`latex`/`tex` 區塊，同時避開如 `\$5` 的貨幣數值，並在複製到剪貼簿時複製乾淨的 TeX），同時省略 `rehype-highlight`（`content-renderer` 中的 `Markdown` 則是在 `MarkdownView` 之外包覆了語法高亮功能並共用相同的 `math` prop）。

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對（fuzzy-match）；方向鍵搭配 Enter 選取；Esc 關閉。傳入 `open`／`onOpenChange` 即可切換為受控模式。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理後台表格上方的篩選工具列——提供 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中式管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器定義為 `{ key, type, label, options?, … }`。此模組同時也匯出了用於管理表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或者您也可以從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 單獨匯入 `AdminDataTable`，以及從 `@omnitron-dev/prism/components/admin-filters/status-chip` 單獨匯入 `StatusChip`，以避免將完整的篩選工具列與圖示 barrel 打包進路由 chunk 中）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）即可在地化列選取核取方塊與選取狀態播報。（模組並未匯出 `<AdminFilters>`，也未內建儲存為檢視的功能。）控制項會在可用寬度內自動換行。`search` 篩選器會伸展以填滿剩餘空間；select 與範圍控制項則會在超出容器前縮小。每條工具列請使用一個防抖動搜尋欄位——待處理的防抖動編輯會繫結至其 `searchKey`，因此切換搜尋欄位、接收外部 `values` 更新或呼叫重設時，都會立即取消過時的待處理編輯；回傳的相同提交結果會完整保留較新的按鍵輸入，且觸發時會合併最新的非搜尋篩選值，而不會在無關的篩選器重新渲染時重啟防抖動計時器。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍則會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可在地化 `date-range` 輸入框與行事曆彈出視窗；在 `date-range` 項目上設定個別篩選器的 `placeholder` 會覆寫共用的日期範圍 placeholder。`boolean` 切換晶片會公開 `aria-pressed` 並透過 `multilineChipSx`（`minHeight: '2rem'`）流暢換行；`number-range` 篩選器則會渲染語意化的 `<fieldset>`／`<legend>`，搭配自適應（auto-fit）格線排列 `min`/`max` 欄位（`aria-label="<label> min"`／`"<label> max"`），確保在 `320px` 寬度與 200% 文字放大倍率下仍維持清晰可讀。部分填寫的範圍（包含數值 0）亦視為作用中狀態且可被重設。`onReset` 可讓宿主端還原自身的預設值。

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

左／右錨點請使用 `width`，上／下錨點請使用 `height`（沒有預設的 `size` 屬性）。透過 `variant` 屬性可設定以下變體：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩時關閉
- `persistent` — 推移內容區域
- `permanent` — 永遠顯示

除非您提供 `PaperProps['aria-label']` 或
`PaperProps['aria-labelledby']`，否則暫時性抽屜會自動將 `aria-labelledby`
設為可見的 `title` 標題。傳入 `closeLabel`（預設為 `'Close drawer'`）可將
`44×44` 標頭關閉按鈕在地化；當系統啟用 `prefers-reduced-motion: reduce` 時，
系統會自動套用 `transitionDuration={0}`。傳入 `returnFocusRef` 與
`fallbackFocusRef`（可為單一 ref 或有序 ref 陣列，例如
`[viewportRef, searchRef]`），即可將關閉時的焦點還原委派給
`useOverlayFocusReturn`，它會先依據 `visualViewport`、裁剪的捲動祖先元素與重疊的同層元素檢查可見性，再選擇第一個可見的目標。

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具一致的區段 `gap`，以及可選的 `fill`）。它**不會**渲染標題／麵包屑標頭 — 請在其上方組合 `<Breadcrumbs>` 與標題，或使用版面配置元件。如需麵包屑導覽，請使用獨立的 `<Breadcrumbs>` 元件（見上方說明）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 顯示頁面導覽，並使用 `DocSectionNav` 顯示目前頁面內的標題導覽。請為每個頁面指定穩定的 ID 與 `href`，以便能在其他分頁開啟。將目前頁面的 ID 傳入作為 `activeId`。若某個章節僅用於分組主題，請提供其 `children` 並省略 `href`。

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

在使用靜態 Lumen 版面配置時，`DocSidebar` 會自動註冊目前頁面的初始化程式。自訂索引也可使用相同的行為：請將其根元素置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化程式，並同時尊重鍵盤焦點、側邊欄內的片段目標以及讀者的手動捲動位置。若沒有正在收集的渲染器或功能已停用，伺服器端的 hook 會回傳空物件；在停用指令碼的情況下，目前頁面的連結仍會保持標記並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動（config-driven）— 請傳入 `items` 陣列（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 即可允許同時展開多個面板：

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

項目結構：`{ id, title, subtitle?, content, icon?, disabled? }`。另外也匯出了便利包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派基於 `useId()` 的確定性 `id` 與 `aria-controls`，同時在 SSR 與 hydration 期間完整保留任何外部深層連結 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（具有動畫漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的 Provider；沒有通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

將 SVG 內嵌並透過 CSS 遮罩套用色彩（預設使用 `currentColor` — 可傳入任何 CSS 色彩，例如透過 `sx` 傳入佈景主題 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無須針對不同色彩各自匯出圖示複本，即可為圖示著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（佈景主題模式、版面配置、色彩預設組）。請以 `<SettingsProvider>` 包裹應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它 — 沒有包含 `open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定存放區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援 — 並持久化至 localStorage。在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），即可將抽屜標題（已連結至 paper 的 `aria-labelledby`）、面板控制項與佈景主題模式名稱在地化。

### 更新日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

渲染變更動態（沒有單一的 `<Changelog>` 元件 — 請以 `<ChangelogEntry>` 子元件組合 `<ChangelogTimeline>`）：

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

## 無障礙設計 — 橫跨目錄元件 {#accessibility--across-the-catalog}

每個互動式元件都具備：

- **焦點管理** — 在對話框／抽屜中使用 `useFocusTrap`，在關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 針對選單、分頁、步驟引導器、命令面板與燈箱提供完整功能。
- **ARIA 角色** — 正確的 `role`／`aria-*` 屬性。
- **螢幕閱讀器文字** — 為純圖示按鈕與狀態指示器提供 `srOnly` 樣式輔助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **減少動態效果** — 動畫會遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／選擇器皆繼承 MUI v9 的無障礙基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都會透過標準的 `ref` 屬性公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — 不需要多層包裹 `forwardRef`，呼叫端也不再需要使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會在其 props 介面上透過 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端使用體驗完全一致，也不需要在消費端撰寫繁瑣的 `useImperativeHandle`。

## MUI v9 slot 屬性 {#mui-v9-slot-props}

對於支援插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。舊版的 `InputProps={…}`／`InputLabelProps={…}`／`MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各個呼叫端時一併遷移至 `slotProps={{ input: { … } }}` 等新寫法。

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

相同的遷移原則也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

以下控制項請使用元件 barrel 匯入。[套件索引](../../reference/api-index.mdx)列出了地圖與研究編輯器等大型功能的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下元件皆由 `@omnitron-dev/prism/components` 匯出，但在此目錄中未有獨立章節。此處列出它們的真實簽章而非虛構範例 — 原本遺漏的僅是它們存在的紀錄。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在資料列掛載時測量高度，因此**支援可變高度**，且單一資料列展開時不會破壞捲動位置。請保持 `getKey` 穩定，並在重新排序時傳入新的 `items` 陣列，使快取的資料列測量結果能在捲動與無關的父層重新渲染後保留。當父層未限制高度時（例如在 Dialog 內），請設定 `maxHeight`（會套用 `contain: 'content'` 而非 `'strict'`，使自動高度檢視區保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 測量實際捲動距離，並在每次進入閾值範圍時觸發一次（當附加於尾端的項目仍落在範圍內時也會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元件包裹在格線儲存格中 |
| `ContentRoot` | styled `div` | 內容渲染器繪製內容所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 具備可選精簡導覽欄（compact rail）的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `@omnitron-dev/prism/components` 與 `content-renderer`）支援語法突顯；`MarkdownView` **僅**由 `@omnitron-dev/prism/components/markdown-view` 匯出（不包含於 `@omnitron-dev/prism/components`），可在不載入語法突顯文法的情況下渲染經過淨化的 Markdown + HTML；兩者皆接受 `math` 參數以延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 無須載入選擇器資料集即可從圖示集顯示單一表情符號（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 失敗狀態會依各個 `native` 字形獨立隔離） |
| `FlagIcon` | `{ code?, src?, alt?, … }` | `CountrySelect` / `Field.CountrySelect` 所使用的國旗圖示。若獨立使用，請設定在地化的 `alt`（省略時會退回大寫 `code`，而明確傳入 `alt=""` 即使有 `code` 也會維持圖示的裝飾性）；若 `src` 缺失或載入失敗，具名國旗會在備援 `<span>` 上保留 `role="img"` 與 `aria-label`，並搭配 `aria-hidden="true" focusable="false"` 的地球 SVG，且變更 `src` 會重設錯誤狀態 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會退回顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 置於內容流中而非頁面邊緣的警示訊息。表單錯誤處理原則請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 無需 Provider 的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| ---- | ---- | ---- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini`
是主要的導覽 API，已於上方說明。它們是由 `Nav`、`NavList`、`NavSubList`、
`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、
`NavArrow` 與 `NavSubheader` 這些元件組合而成；將這些內部元件匯出，是為了讓專案能建構四種預設樣式所未涵蓋的導覽結構。僅在有該需求時才使用它們；預設元件本身已內建完整的無障礙行為。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面：[地圖](./maps.md)。`Field.*` 輸入元件則位於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 具型別文件 → React 處理路徑（並匯出獨立的 `ResearchDiagram`，支援 `embeddedMedia?: 'inline' | 'text'`，以在載入 Mermaid 之前僅允許嚴格的純文字流程圖，同時將非 Mermaid 引擎維持為原始碼區塊）。請匯入 `@omnitron-dev/prism/components/research/styles.css` 一次。它支援 GFM、穩定的 Unicode 標題錨點、提示框、分頁、KaTeX 與嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼圍欄，而已註冊的小工具則使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄。`:::note`、`:::warning` 以及內嵌 `:::tab{label="..."}` 的 `:::tabs` 使用指令語法。自訂小工具是一般的宿主端 React 元件，並附帶明確的版本化 prop 驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個程序層級的狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設情況下仍支援現有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持惰性，並附上原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式並受展開與大小限制的情況下執行。Mermaid 原始碼無法變更轉譯器組態；轉譯出的 SVG 會經過清理並顯示為隔離的 SVG 影像，在不將文件控制的 CSS 插入頁面的前提下保留版面樣式。作用中元素與連結會被移除；瀏覽器的影像邊界會停用腳本執行與外部資源。佈景主題變更會被序列化處理。圖表會以其自然寬度為上限置中顯示，並在窄螢幕上先縮放至 75% 後才提供水平捲動；自訂轉譯器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當轉譯內容使用了明確的 `{#id}` 標題錨點、具命名空間的片段連結與 Docusaurus 風格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、帶有額外冒號的巢狀提示框、未成對的字面起始標記、程式碼/數學式/原始 HTML 內保持完整的圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的提示框）時，請傳入 `sourceProfile="docusaurus"`。對於不受信任或私人訊息的轉譯，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 均支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時顯示圖片說明文字。原始碼/AST/區塊/邊數限制僅約束所接受的輸入，**而非執行時間**：Mermaid 會在瀏覽器主執行緒上運行。宿主端擁有的小工具必須各自獨立遵守宿主的無障礙存取、資源、網路與權限原則。此轉譯器僅提供呈現層功能，不提供證明檢查或特定領域的證明語意。不可變的修訂版識別、摘要驗證、授權與發佈皆由宿主端負責。未知或失敗的區塊會保留原始碼，而非偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

採用 Tiptap/ProseMirror 實作的區塊導向科學文件編輯器，並遵循與 `ResearchDocument` 相同的 Markdown、數學式、圖表與小工具規範。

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

`initialSource` 刻意僅作為初始值，而非隨每次按鍵受控更新的字串。載入另一個版本或明確協調衝突時，請更換 React `key`。`onChange` 會接收同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業不需等待防抖（debounce）更新。請持久化保存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版、授權、儲存請求、衝突與協作均由宿主端負責。

| 屬性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | 交易快照；請將最新快照保存在 ref 中，以避免重新轉譯整個應用程式。 |
| `ref` | `getSnapshot()`、`focus()` 與 `getCaretOffset()`（`number \| undefined`）。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，受研究解析器全域上限約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一情境式區塊邊欄控制項（預設為 `true`）。隱藏時仍可使用鍵盤指令。 |
| `className`, `sx` | 與佈景主題相容的外觀自訂。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具與不支援的語法會保留原始碼，作為附帶科學預覽與原始碼對話框的不可分割（atomic）區塊。情境式邊欄會在游標懸停或選取的區塊旁提供插入功能與區塊選單。拖曳抓手即可重新排序；在觸控裝置上請使用選單操作。按下 Ctrl/Command + Alt + Up/Down 無需指標即可移動目前區塊。這三種操作路徑皆共用基於識別碼的 ProseMirror 交易，會拒絕過時的識別碼，並在移動段落時保留游標位置。每個獨立的區塊操作都是單獨的復原（undo）步驟，與相鄰的打字輸入分開記錄。`blockMenu` 與 `dragBlock` 標籤皆可本地化。整份文件只會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件編輯與區塊原始碼編輯皆為明確的操作。切換至 `readOnly` 會關閉開啟中的編輯對話框並鎖定交易指令。不支援的表格跨欄與超出預算的操作會被拒絕，而非默默壓平或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯交易，編輯器會觸發 `source_rejected`，並保持對話框開啟且完整保留使用者的輸入。

未更動的區塊會保留原始的換行符號與語法。經過編輯的受支援區塊則會以 Markdown 跳脫字元進行序列化。這**並非**保證每次編輯後都能精確保留每個位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式不可分割節點、不透明的科學原始碼與受支援的格式皆會保留。參考樣式連結、對齊表格與未知語法結構會維持為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發佈或引用 ID；請在應用程式模型中維護不可變的版本識別與原始碼定位資訊。

科學預覽會在接近可視區域時啟用。React 不會針對每筆交易重新轉譯父層文件；未變更區塊的序列化結果會依據不可變的 ProseMirror 節點進行快取。序列化與結構驗證仍會產生與文件大小成正比的開銷，且 React 節點檢視亦有其成本。請將瀏覽器輸入延遲與解析或序列化時間分開量測；本元件不對編輯操作提供常數時間或任意文件大小的效能保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

用於具型別知識關聯的可組態 React Flow 畫布介面。其資料模型獨立於 React Flow 節點座標之外。關聯本身是第一級節點（first-class node），包含具順序且具名稱的輸入與輸出出現項目（occurrences），而不會被壓平為互不相關的成對邊（pairwise edges）。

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

此元件不會驗證關聯的真實性或語意資格。關聯究竟代表引用、假說、推導或其他關係，均由宿主端決定。在不同角色中重複出現的參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參照（dangling references）。實體 ID 與關聯 ID 擁有各自獨立的命名空間。

| 屬性 | 用途 |
| ---- | ---- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的數量上限；預設為 300。 |
| `labels` | 本地化的控制項、操作說明與診斷資訊。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 由宿主端為 `KnowledgeProjection` 提供的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標；並非語意圖譜的變更。 |
| `renderDetails` | 用於檢視所選物件的宿主端檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 已量測的角色標籤與節點之間在畫布空間中的最小間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度，單位為畫布單位；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋索引與圖譜介面會共用選取狀態。展開控制項會開啟具備無障礙支援的全螢幕工作區，其對話框會透過 `aria-labelledby` 從可見的圖譜標題取得無障礙名稱，同時保留目前的選取項目與版面配置；按下 Escape 或收合按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（`labels.title`、`labels.expand` 與 `labels.collapse` 可用於本地化這些控制項）。具備鍵盤無障礙支援的索引控制項與清單檢視提供了空間導覽之外的替代方式。有界鄰域（bounded neighbourhood）僅在關聯及其所有端點同時在範圍內時才會納入該關聯。UI 會明確回報被省略的關聯。大型圖譜在啟動時會先顯示索引供使用者選擇鄰域；該檢視中未顯示的邊並不代表關係不存在。請僅傳入經過授權的資料：此呈現層預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線僅為具決定性的起始版面配置，並不代表因果順序。提供座標時請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經過量測的配置圖層。每個有序出現項目都會保留其完整文字與識別碼，包含重複出現的參與者。Prism 會量測轉譯後的標籤方框、對過長的角色名稱進行換行，並將標籤方框配置於避開其他標籤與節點的位置。遭到偏移的標籤會附有一條虛線導引線連接至其自身路徑的中點。此配置對於所量測的幾何形狀而言具有決定性；它並不保證全域最小化佈局，也不透過位置編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對同一組世界座標幾何進行轉換。自動適應（fit）控制項會將節點邊界外的標籤也納入範圍；後續的編輯作業會保留使用者的檢視區狀態。所有已納入的邊都會保持掛載狀態，因此可視區域剔除（viewport culling）不會默默捨棄角色或改變其配置位置。`visibleBudget` 仍會限制已納入的關聯投影（incidence projection）。選取一條連線即可檢視其關聯與完整的有序連接埠清單；可搜尋索引則持續作為鍵盤操作替代方案。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與範圍 {#engine-choices-and-scope}

科學編輯器擴充自既有的 Tiptap/ProseMirror 技術堆疊，藉此避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供現成的區塊體驗；Lexical 提供另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合合約。對於此類工作負載而言，沒有哪一個會自動比較快。所選方案能讓 Prism 由宿主端擁有的 MUI 設計、Markdown 保留以及科學內容渲染維持在單一合約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱（transaction subscriptions）與隔離式 React 渲染提供了設計依據。

互動式可檢視關聯圖表採用 React Flow。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定的節點元件、記憶化投影（memoized projections）與受限檢視提供了設計原則。在實測實際規模後，如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 渲染器仍可作為總覽彙總層級的宿主端選項。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。兩個元件皆支援由應用程式擁有的標籤、資料、原則與擴充登錄表，且皆不綁定特定的領域後端。

Prism 研究編輯器是建構於開放原始碼 Tiptap/ProseMirror 核心之上的獨立實作介面，未包含付費的 Tiptap Notion 範本。區塊互動風格既非儲存格式，也非證明模型。即時協作、持久區塊識別碼、離線草稿、領域特定語意指令以及證明檢查都需要明確的宿主端協定，無法僅由區塊控制項隱含提供。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面配置、無障礙性以及精確的序列化原始碼快照。另有一組 2000 個區塊的輸入測試樣本負責記錄 `beforeinput` 至動畫影格（animation frame）的耗時；這些僅為本機診斷量測數據，並非實地 INP 指標，亦不代表「最快編輯器」之宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件／輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的表情符號選擇器（約 80 kB gz 資料集；請透過其子路徑匯入以限制在路由範圍內） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 不含選擇器搜尋目錄的單一表情符號字形渲染器 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 經過消毒處理的 Markdown + HTML 渲染器，不含語法醒目提示文法（支援 `math` 以延遲載入 KaTeX） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 固定長寬比圖片與無障礙頭像／橫幅動作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 獨立的檔案上傳表單欄位，不含日期／時間選擇器或編輯器套件包 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於 `<Dialog scroll="paper">`、在 `sm` 斷點以下可重複使用的行動裝置底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選擇性啟用的 Chip 樣式輔助函式，可讓無空白的長標籤自動換行，同時保持圖示／刪除控制項不被壓縮 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 獨立的 Mermaid 圖表區塊，具備 `embeddedMedia="text"` 純文字流程圖允許清單 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 依優先權排序且互不重疊的地圖標籤配置，可避開 MapLibre 控制項 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 不含編輯器相依套件的唯讀結構化 TipTap 顯示元件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具無障礙性、採用共用數值範圍並以不同 SVG 形狀區分的數值比較表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具無障礙性且保留焦點狀態的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 伺服器中立的精確十進位與幣額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不相依於 React 或 MUI 的伺服器中立更新監視器工廠函式 |
| `<Rail>` | `@omnitron-dev/prism/components` | 具備 CSS 捲動貼齊（scroll-snapped）的水平項目軌道，支援響應式 `itemWidth` 與懸停感知捲動箭頭 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具語系感知的倒數狀態標籤，會依 `later` → `soon` → `urgent` → `overdue` 狀態轉換並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 可摺疊的 `tile`/`banner`/`compact` 版位插槽，具備可維持版面配置穩定的載入狀態 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴元件（accordion）狀態輔助 Hook |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式錯誤邊界觸發器與堆疊影格剖析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 劇透（spoiler）外掛與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基礎原語與擴充功能 |

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專屬的套件進入點匯入其元件。每個進入點在發佈建置中皆同時提供 JavaScript 與型別宣告檔案，因此應用程式可以使用導覽、回饋與資料表元件，而無須載入地圖或富文字編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

下列元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components/admin-filters/admin-data-table`、`@omnitron-dev/prism/components/admin-filters/status-chip`、`@omnitron-dev/prism/components/alert`、`@omnitron-dev/prism/components/animate`、`@omnitron-dev/prism/components/breadcrumbs`、`@omnitron-dev/prism/components/card`、`@omnitron-dev/prism/components/chart`、`@omnitron-dev/prism/components/command-palette`、`@omnitron-dev/prism/components/confirm-dialog`、`@omnitron-dev/prism/components/content-renderer`、`@omnitron-dev/prism/components/doc-layout`、`@omnitron-dev/prism/components/editor`、`@omnitron-dev/prism/components/editor/plain`、`@omnitron-dev/prism/components/emoji`、`@omnitron-dev/prism/components/emoji-picker`、`@omnitron-dev/prism/components/empty-content`、`@omnitron-dev/prism/components/error-boundary`、`@omnitron-dev/prism/components/field/upload`、`@omnitron-dev/prism/components/image`、`@omnitron-dev/prism/components/knowledge-graph`、`@omnitron-dev/prism/components/label`、`@omnitron-dev/prism/components/loading-screen`、`@omnitron-dev/prism/components/map`、`@omnitron-dev/prism/components/markdown-view`、`@omnitron-dev/prism/components/navigation-progress`、`@omnitron-dev/prism/components/page-content`、`@omnitron-dev/prism/components/popover`、`@omnitron-dev/prism/components/research`、`@omnitron-dev/prism/components/research-editor`、`@omnitron-dev/prism/components/search-input`、`@omnitron-dev/prism/components/scroll-to-top`、`@omnitron-dev/prism/components/skeleton`、`@omnitron-dev/prism/components/snackbar`、`@omnitron-dev/prism/components/stepper`、`@omnitron-dev/prism/components/table`、`@omnitron-dev/prism/components/tabs`、`@omnitron-dev/prism/components/tiptap-renderer`（另為 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 提供專屬的 `*/styles.css` 樣式表子路徑）。

請使用 `@omnitron-dev/prism/core`（或為不含 `stylis-plugin-rtl` 的固定 LTR 應用程式使用 `@omnitron-dev/prism/core/ltr`）取得 `PrismProvider` 與其核心 Hooks；使用 `@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基礎原語與 `PrismDatePicker`；使用 `@omnitron-dev/prism/layouts` 進行版面配置組合；使用 `@omnitron-dev/prism/state` 取得狀態存放區；使用 `@omnitron-dev/prism/netron` 取得 RPC 與驗證守衛；並在需要避免用戶端 UI 相依性時使用伺服器中立的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根匯出桶（root barrel）仍維持相容性，但選擇性匯入能讓取用端更嚴格地掌控其相依關係圖。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件組成的完整頁面複合體
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` 與結構描述驅動表單
- [Hooks 目錄](./hooks-catalog.md) — 全數 55 個 React Hooks
- [佈景主題](./theme.md) — 色彩、字體排印與深色模式
