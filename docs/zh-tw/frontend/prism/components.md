---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 小工具的個別元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code**（原始碼）來檢視 TypeScript。
即使停用 JavaScript，此參考文件仍可正常閱覽。

| 任務 | 前往 |
| --- | --- |
| 解釋錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入且不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面 | [版面配置公用工具](#layout--utility)或[頁面版面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout)或[研究工作區](./research.md) |

使用[區塊](./blocks.md)來建立完整的畫面區段。
在整合元件之前，請先查看[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例起始於有效狀態。選取 **Show validation error**（顯示驗證錯誤）以檢視
`FormAlert`；該訊息屬於此範例。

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
| `onClose` | `() => void` | — | 轉譯關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生決定） | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是用於**行內**表單錯誤的標準介面 —
toast／snackbar 則保留給暫時性的背景事件。它預設為 `severity="error"`；
請將訊息作為 **children** 傳入（沒有 `error` 屬性）。搭配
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

當新的建置版本送達時，請保持編輯器處於掛載狀態。每個應用程式建立一個
監視器，並將其通知轉譯在路由器上方。讀取器屬於您的應用程式。
在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，
且 HTML 包含相符的 `<meta name="build">`。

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

上述讀取器僅會比較建置 ID。進行維護時，請使用受信任的
狀態端點來明確授權或結束暫停狀態。在啟用阻斷式回應之前，
請先決定每個狀態的顯示方式。

| 快照狀態 | 使用者看到的內容 | 何時變更 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 選用的 `checkAt`（Epoch 毫秒）會要求再次讀取。到達該時間點並不會啟動暫停狀態。 |
| `holding` | 帶有必填 `title` 的互動視窗 | 經過驗證的狀態，或在經過驗證的維護拒絕回應後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知保持開啟 | 在暫停狀態期間讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供動作的非阻斷式通知 | 偵測到不同的建置版本或 Vite 預載錯誤。單憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨其元件啟動並釋放觀察者。
預設間隔在一般情況下為 60 秒，在阻斷狀態下為 5 秒。
讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在返回時
重新檢查。單憑讀取失敗無法清除暫停狀態。請讓表單在互動視窗後方
保持掛載。按下 Escape 鍵或點擊背景遮罩無法關閉該視窗。
監視器永遠不會自動重新載入分頁或重試使用者操作。
若要在早期啟動模組或與伺服器無關的程式碼中初始化監視器，
而不引入 React 或 MUI，請從 `@omnitron-dev/prism/update-monitor`
匯入 `createUpdateMonitor`（及其型別 `UpdateMonitor`、`UpdateMonitorOptions`、
`UpdateObservation`、`UpdateSnapshot`）— 它匯出與 `@omnitron-dev/prism/components/alert`
完全相同的工廠函式，同時將 `useUpdateMonitor` 與 `UpdateNotice`
保留在 UI 進入點中。
參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` 亦匯出 `<NotificationCenter>`，
這是一個支援鍵盤無障礙操作的通知對話方塊，供 Console 與協作
研究工作區使用。開啟對話方塊永遠不會自動將項目標記為已讀；
宿主應用程式需提供已授權且分頁的 `items: NotificationCenterItem[]`、
`unreadCount`、`unreadOnly` 篩選狀態、`onOpenItem`、`onMarkRead` 與
選用的 `onMarkAllRead` 回呼。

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

暫時性的全域通知。`<PrismProvider>` **不會**自動掛載
snackbar 宿主 — 在呼叫 `useSnackbar()` 之前，請先使用 `<SnackbarProvider>`
（來自 `@omnitron-dev/prism/components/snackbar` 或 `@omnitron-dev/prism`）
包覆您的應用程式：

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

`useSnackbar()` 也公開了 `success` / `error` / `warning` /
`info` / `close` 捷徑方法。可在 `<SnackbarProvider>` 上設定
`defaultDuration`、`defaultPosition`、`maxSnackbars` 與 `sx`。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控元件 — 請串接 `open` /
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

`onConfirm` 可以是非同步函式 — 傳入 `loading` 以在等待完成期間
顯示旋轉載入圖示。另匯出了 `<DeleteDialog>` 預設元件。在 `<ConfirmDialog>`
或 `<DeleteDialog>` 上傳入 `mobileSheet`（預設為 `false`）— 或將
`@omnitron-dev/prism/components/confirm-dialog` 匯出的 `mobileDialogSheetSx`
輔助樣式套用至自訂的 MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` —
即可在 `sm` 斷點以下轉譯為底部工作表（最高 `90dvh`，支援安全區域與
`env(keyboard-inset-height)`，具備可捲動內容與可換行動作按鈕），同時維持
桌面版、`fullScreen` 與 `scroll="body"` 的行為不變。

針對需要長時間操作檢閱、且標題與決策按鈕必須在捲動佐證資料時保持可見的場景，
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

當檢閱無法安全關閉時，請省略 `onClose`；關閉後焦點會透過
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

整合了 Prism 主題的標準 MUI 工具提示。請包覆單一子元素
（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入列 — 典型用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 轉譯，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。另外也匯出了 `SplashScreen`（品牌化全螢幕）與
`Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入時的動畫佔位元件。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 包裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。若需要複合式佔位元件，請使用
專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出。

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

`illustration` 與 `icon` 皆接受 `ReactNode`（沒有內建具名插圖）。
`icon` 會轉譯在圓形彩色外框內；`illustration` 則會依原樣轉譯。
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

捕捉同步轉譯錯誤。不會捕捉非同步或事件處理常式錯誤 —
這類錯誤會交由全域 window 錯誤處理常式處理。省略 `fallback`
即可使用內建的錯誤畫面（在開發模式下會顯示堆疊詳細資訊）。

請將路由邊界置於 outlet 周圍，並將持續存在的編輯器保留在其外部。
若新的 `resetKeys` 值導致錯誤發生，邊界會顯示一次 fallback。
後續索引鍵的變更則會重設已顯示的 fallback。這可防止在同一次更新期間
重試失敗的路由。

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

提供線性與圓形變體，以及確定與不確定模式。（沒有單一的
`<Progress>` 匯出 — 請選用對應的特定元件。）

`CountdownRing` 會倒數至一個**截止時間**（`Date` 或 ISO 字串），
而非持續時間：它在元件重新掛載與分頁退居背景時依然準確，這兩者都是
計時持續時間的計時器容易出錯的情境。`totalMs` 僅作為已填滿比例的分母 —
省略它時圓環會從全滿開始。低於 `warningThresholdMs` 時會切換為
`warningColor`，超過截止時間則切換為 `expiredColor`。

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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），加上 `change`
（百分比，會連同方向一併轉譯）、`icon`、`color`、`subtitle` 與 `loading`。
它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 是有效屬性 —
繼承自 `Card` — 但它是*卡片標頭*，而非統計指標。若給定 `title` 與
`total`，圖塊會轉譯出帶有標頭但下方統計值為空的畫面，這也是為什麼
錯誤的屬性配對在乍看之下不會顯得破版。在狹窄容器中，`StatCard`
會使用行內容器查詢（提供 `icon` 時為 `containerType: 'inline-size'`、
`containIntrinsicInlineSize: '12rem'`）：文字欄會自然換行（`minWidth: 0`、
`overflowWrap: 'anywhere'`），載入骨架上限為 `maxWidth: '100%'`，且
裝飾性 `icon` 包裝器（`aria-hidden="true"`）會在寬度低於 `10rem` 時自動隱藏。

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾動作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 繼承自 MUI 的 `Card`，因此 MUI 屬性（`onClick`、`elevation`、
`sx` 等）皆會透傳。另外也匯出了 `CardSection` 與 `StatCard`。
卡片通常會排列在 `<Grid>` 中 — `<Card>` 本身不負責版面配置。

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
| `online` / `offline` | `boolean` | — | 狀態指示點 |
| `badge` | `ReactNode` | — | 角落徽章（例如計數） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示是**確定性的** — 相同的名稱永遠會產生相同的色彩與縮寫，
因此即使沒有照片，使用者在視覺上仍具辨識度。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 包裝了 MUI Badge（使用 `badgeContent` / `variant="dot"`）。
若需要計數覆疊顯示，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）
會更順手；`<StatusDot>` 則用來轉譯獨立的狀態點：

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

`max` 會將顯示值上限加上 `+` 後綴（`99+`）；
`variant="dot"` 則會顯示不帶數字的色點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層表格元件。對於大多數應用程式表格，建議優先使用
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或
`<AdminDataTable>`（從 `components/admin-filters` 重新匯出），
它們會加上篩選、排序、分頁與資料列操作功能。

`<Table>` 採用組態驅動設計——傳入 `columns` + `data` 即可（並非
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

自 Prism 0.4.13 起，可在識別每筆記錄的欄位上設定 `rowHeader: true`。其儲存格會成為原生的列標頭，讓螢幕閱讀器在讀取其他欄位的數值時，能夠辨識對應的記錄。
此元件亦支援 `selectable`、`sortable`、`paginated`、
`rowGroup`（`{ key, label, header, collapsed? }`——會在目前頁面上為每個群組渲染一個帶標籤的
`<tbody>`，其中不可選取的 `data-group-header`
列會被 `TableViewport` 方向鍵導覽略過，且不計入分頁總數，
同時在資料列回呼函式中保留原始頁面索引）
與 `loading` 等屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用
設有邊界且可鍵盤聚焦的 `TableViewport`，並搭配可本地化的 `scrollLabel`。
分頁控制項維持在捲動區域之外，並會依容器寬度自動調適；
`maxHeight` 則用來限制顯示的列數。固定表頭儲存格會使用不透明的主題背景表面。
設有 `onRowClick` 的資料列在列本身獲得焦點時可接受 Enter 與空白鍵觸發；
來自巢狀控制項的鍵盤事件則保留其原有行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 確保欄位維持易讀寬度。
`AdminDataTable` 可接受表格層級的 `minWidth` 以及個別欄位的 `ColumnDef.minWidth`。
若需自行組合 MUI 表格，可直接重複使用相同的檢視區：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁維持在 `TableViewport` 之外。它僅提供捲動區域，而非資料列、
排序或另一套分頁實作。

針對共享數值範圍的比較情境（螢幕閱讀器使用者與一般視覺使用者
都需要同時取得精確數值與視覺標記），`@omnitron-dev/prism/components/table`
（亦從 `@omnitron-dev/prism/components` 與套件根目錄重新匯出）匯出了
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

`ComparisonScale` 會渲染一個原生的 `<table>`，包含列標頭、裝飾性的
SVG 點圖軌道（`aria-hidden="true"`）以及 `<bdi>` 數值。每一列會使用
四種不同標記形狀之一（`'circle' | 'square' | 'diamond' | 'triangle'`）；
`0` 會渲染於範圍起點，`null` 會渲染 `missingLabel`（預設為
`'—'`）且不顯示標記，而無效邊界、重複 ID、不支援的形狀或
超出範圍的數值則會擲出 `RangeError`。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（亦從
`@omnitron-dev/prism/components/admin-filters`、
`@omnitron-dev/prism/components` 與 `@omnitron-dev/prism` 重新匯出）提供一個
建構於 `TableViewport` 之上的伺服器端分頁、可排序且可選取的管理表格，
並具備明確的讀取狀態隔離機制，確保過時資料列與過早出現的總數
絕不會在查詢或授權變更時洩漏。

| 狀態 | 屬性 | 渲染行為 |
| --- | --- | --- |
| 初次讀取或範圍變更 | `loading={true}`（優先權高於 `refreshing`） | 在表格上設定 `aria-busy="true"`，於忙碌中的表格外渲染 `role="status"` 標籤（`loadingLabel`，預設為 `'Loading data…'`），顯示 `aria-hidden` 骨架屏資料列，並隱藏先前資料列、`loadError`、`renderExpanded`、`bulkActions` 與 `TablePagination`（抑制過早顯示的 `0–0 of 0` 總數）。 |
| 同一已授權頁面重新整理中 | `refreshing={true}` 搭配已確認的 `data`（`loading={false}`） | 設定 `aria-busy="true"`，在表格外宣告 `refreshingLabel`（預設為 `'Refreshing data…'`），以唯讀方式保留目前資料列與範圍顯示，停用排序、選取、`TableViewport` 鍵盤導覽與分頁，隱藏 `bulkActions` 與部分 `loadError`，在 `<tbody>` 上設定 `inert`，並阻擋來自儲存格或展開列內 **React portals** 的指標、點擊、變更、送出與鍵盤啟用事件（保留 `Tab` 與 `Escape` 供焦點移動與關閉之用）。 |
| 重新整理且無可用資料列 | `refreshing={true}` 搭配 `data={[]}` | 僅渲染 `refreshingLabel` 狀態與 `aria-hidden` 骨架屏；隱藏 `emptyMessage`、`loadError`、分頁與 `Previous page`。 |
| 確認為空的查詢 | `data={[]}`、`total={0}`、`!loading && !refreshing`、無 `loadError` | 渲染 `<EmptyIcon />` 與 `emptyMessage`（`role="status"`），不顯示分頁範圍，並使用不可互動的純文字排序標頭。 |
| 後續頁面為空 | `data={[]}`、`total > 0`、`!loading && !refreshing`、無 `loadError` | 宣告 `paginationLabels.emptyPage`（預設為 `'No rows on this page'`），並在 `page > 0` 時渲染可聚焦的 `Previous page` 按鈕（`paginationLabels.previousPage`），不顯示具誤導性的頁碼範圍。 |
| 讀取失敗 | 非空的 `loadError`、`!loading && !refreshing` | 當 `data={[]}` 時：顯示 `loadErrorLabels.empty`（`'Could not load this data'`）+ 錯誤詳情，抑制 `emptyMessage` 與分頁，並在 `page > 0` 時維持 `Previous page` 啟用。當 `data.length > 0` 時：在現有資料列上方渲染警告橫幅（`loadErrorLabels.partial`，`'Some of this data could not be loaded'`）。 |

`AdminDataTable` 不會保留先前頁面的內部快取。**僅在**已驗證使用者、
權限、工作區、篩選條件、排序與頁碼皆未變更時，才啟用 `refreshing`。
只要上述任一項目發生變更，請清除先前的 `data`、`total`、`selectedKeys`、
開啟的資料列選單與 `loadError`，設定 `loading={true}`，並捨棄已被取代請求的延遲回應。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值
（色彩、格線、提示框、字型）。請一律透過它進行設定，
而非直接傳入原始的 ApexCharts 選項——如此可維持主題一致性。

獨立的 `components/chart` 進入點可避免將圖表帶入應用程式的主元件彙整檔（barrel）。
繪圖函式庫會採延遲載入。數值型高度會在載入期間為圖表預留空間；
封裝容器在 flex/grid 工作區中可自動收縮。
提示框與圖例會繼承目前啟用的主題，包含自訂 CSS 變數前綴。
即使呼叫端啟用動畫，`prefers-reduced-motion` 仍會停用動畫效果。

對於維運時間序列資料，請使用直線、明確單位與本地／UTC 時間標籤。
`ChartSeries` 接受 `Array<number | null>`、`number[][]`、
`Array<{ x: string | number; y: number | null }>` 與
`Array<{ x: string | number; y: [number, number] | null }>`（適用於 `rangeBar` 與
`rangeArea` 區間，而頂層的 `number[]` 則維持為圓餅圖／環圈圖所需的純數值陣列）。
遺漏樣本請使用 `null`（`y: null`）；切勿以零取代或直接連線跨越長段空白。
請提供無障礙名稱（`role="img"`、`aria-label`），並在精確數值相當重要時提供表格替代方案。
選取控制項應為位於影像外部、可透過鍵盤操作的一般按鈕。`ChartLegends` 會將過長的標籤自動換行。

支援的 `type` 值：`line`、`area`、`bar`、`pie`、`donut`、
`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、
`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、
`treemap`。（沒有 `column` 類型——請改用 `bar`。）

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
| `autoplayInterval` | `number`（ms） | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟與索引狀態，接著將
`getLightboxProps()` 展開傳入 `<Lightbox>`（其接收 `slides`
陣列）。此元件沒有 `controller` 屬性：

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

支援鍵盤導覽（方向鍵、Esc）、縮放控制、縮圖、
計數器，以及選用的下載／分享按鈕。

### 地圖點位選擇器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

可在本地 GeoJSON 圖層上選取點位、平移地圖或清除選取。此範例使用隨附的地圖 Worker 與自有資料執行。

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

新增功能包含：透過 `ratio` 設定長寬比容器（避免版面位移）、
發生錯誤時的備援顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、
`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`，即使在顯示
`fallback` 或 `src`/`srcSet` 為空時仍會渲染）、
預設啟用延遲載入（可透過 `disableLazy` 停用），以及
選用的載入中 `placeholder`。（屬性名稱為 `ratio`——而非
`aspectRatio`。）來源屬性更新時（`src`、`srcSet`、`sizes`、`crossOrigin`、
`referrerPolicy`）會遞增內部的渲染世代，同步重新掛載底層 `<img>`
並忽略已被取代請求的過時 `onLoad`/`onError` 回呼，避免在快速 `A → B → A`
切換過程中閃現舊影像殘影。

針對互動式頭像或橫幅上傳／變更介面，請從
`@omnitron-dev/prism/components/image` 匯入 `<ImageAction>`
（與 `Image` 及 `ImageWithDefault` 一同匯出）：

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

`ImageAction` 會將 `<Image>` 封裝於單一無障礙 `ButtonBase` 中，並附帶置中的
`CameraIcon`（支援 `dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、
`aria-controls`/`aria-describedby`/`aria-haspopup`）；若有移除操作，
請將其保留為同層按鈕，切勿將互動元素巢狀置入其中。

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
`postCount` 的比例調整標籤大小。設定 `variant="list"` 則改為渲染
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

| 屬性 | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑項目 |
| `heading` | `string` | — | 顯示於麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 維持最後一個麵包屑項目可點擊 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以讓麵包屑連結維持在用戶端進行導覽。請為上層項目提供實際的目的地，並讓目前頁面不帶 `href`。目前頁面會以 `aria-current="page"` 宣告。返回、麵包屑與摺疊溢位連結皆會強制確保至少 `24 × 24` px 的互動目標尺寸。本網站包含 Prism 的修正機制，可在水合（hydration）完成前，讓兩個層級在目前主題下皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動——傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 控制開啟與錨點狀態。沒有 `<MenuItem>` 或 `<MenuDivider>` 這類子元件：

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
同時亦匯出 `<ContextMenu>` 變體供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於深層導覽網站的多欄式下拉選單。它採用設定驅動——傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` + `linkComponent`（而非 `href`）進行導覽；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非使用固定的 `columns` 欄數）：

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

您可以直接傳入 React 圖示元素，或是傳入字串圖示鍵名並搭配 `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` 對應表（若未提供 `render.navIcon`，字串鍵名將會以純文字直接顯示）。

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` 為明確指定的版面配置變體。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="zh-tw" />

頁面頂端的載入進度條——於路由切換期間顯示。將路由器目前的 `pathname`（以及選用的 `search`）傳入其中；當這些值變更時進度條便會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時閃爍。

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

預設為水平排列；傳入 `orientation="vertical"` 可改為側邊垂直步驟條。`StepperActions` + `useStepper` 涵蓋下一步／上一步／重設的接線邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入由 `{ value, label, content }` 組成的 `tabs` 陣列，或是組合 `<TabPanel>` 子元件——`<Tabs>` 會依據每個面板的 `value` / `label` 建立分頁列並渲染目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理啟用值狀態時，`useTabs` hook 可為您代勞。

非受控分頁會自動選取一個可用的項目。若所有項目皆為停用狀態，則不會有啟用的面板。受控分頁若其 `value` 遺失或處於停用狀態，同樣會使所有內嵌面板保持未啟用。若為唯讀預覽或正在等待水合的檢視畫面，請將選取項目維持在受控的 `value` 與 `onChange` 狀態中，同時在已停用的分頁列外部（或透過外部的 `panelId`）渲染初始內容；之後啟用分頁時，便會立即啟用該選取項目。當省略 `content` 時，可在 `TabItem` 上傳入 `panelId` 將分頁連結至外部面板；並可設定 `compactBelow`（`Breakpoint | number`），透過 `ResizeObserver` 量測分頁列的 flex 插槽寬度（不含 `action`），在低於門檻時切換為 `NativeSelect`——於模式切換時乾淨地轉移焦點、保留選取狀態而不觸發 `onChange`，並將面板角色切換為 `role="region"`（可關閉的分頁在所有寬度下皆會維持為分頁形式）。

針對可個別關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示屬於該分頁的一部分，且當分頁取得焦點時按下 **Delete** 鍵會請求關閉。點擊關閉不會選取未啟用的分頁。`closeDisabled` 可暫停關閉功能同時保留選取操作；`closeLabel` 則提供在地化的無障礙名稱。相同的選項亦適用於 `TabPanel` 子元件。關閉僅是一項請求：呼叫端負責確認與移除操作，以及受控模式下的選取狀態。移除後焦點會移至下一個可用的分頁；若關閉最後一個分頁，則移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至建立控制項或另一個符合邏輯的下一步動作。預設的分頁維持不可關閉。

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

將內容包在 `<ScrollSpyProvider>` 中，以 `<ScrollSpySection id="…">` 標記每個要追蹤的區域，並從 `useScrollSpy()` hook 讀取目前進入可視範圍的區段（`activeId`）來驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前可視範圍中的區段。用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端——傳入來自路由器目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件用於在導覽切換時重設捲動位置——它並非浮動的「回到頂端」按鈕。若需要該按鈕，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

提供跨瀏覽器的原生捲動列樣式。在精確指標裝置（如滑鼠）上，捲動滑塊於閒置時呈透明狀態，並在滑鼠懸停於容器上方或內部取得鍵盤焦點時顯示。顯示與否不會改變捲動視埠的尺寸。觸控輸入與強制色彩（forced-colors）模式會維持原生控制項的可發現性。

`autoHide` 預設為 `true`；若要持續顯示捲動滑塊，請設定 `autoHide={false}`。`hideScrollbar` 仍可明確隱藏捲動列同時保留捲動功能。共用的 CSS 基準樣式會讓巢狀溢位區域具備相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select` 等） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合 `react-hook-form` 的輸入元件**命名空間**——你會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位都會透過 `name` 從外層的 `react-hook-form` `FormProvider` 讀取狀態：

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

每個文字欄位都繼承了 MUI 的 `TextField` props，並額外提供：

| Prop | 型別 | 說明 |
| ---- | ---- | ---- |
| `name` | `string` | 對應到 `react-hook-form` 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 `react-hook-form` 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod schema 的驗證訊息會自動傳遞至各個欄位（支援 i18n）；`rules` 則可針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態／分類標籤（非 HTML 表單的 `<label>`）。可使用 `color` + `variant` 呈現狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為預設組合元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立匯入進入點為 `@omnitron-dev/prism/components/label`。變體（variant）包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。帶有色彩的 `soft` 標籤會以半透明填色疊加在佈景主題的 `paper` 表面後的複合色彩來計算對比度，而非僅看 `paper` 本身的顏色。它們會選取對小型文字至少具備 4.5:1 對比度的色調，並在必要時使用 Prism 的擴展色調階（tonal scale）。這也能妥善處理深色模式下色調角色反轉的預設樣式。`inverted` 標籤則使用其白色表面作為對比度基準。

色彩會持續綁定至佈景主題的 CSS 變數與自訂前綴。若一般 MUI 調色盤缺少合適的色調，或品牌色彩僅能由瀏覽器解析，則會退回使用語意化文字色彩。`sx` 可以覆寫外觀呈現；變更表面或文字色彩時，請務必檢查最終的對比度。除了色彩之外也請保留文字狀態說明，並在縮放的視覺化圖表中使用清晰易讀的文字尺寸。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="zh-tw" />

內建清除按鈕的防抖（debounced）搜尋輸入框：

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入經過對應的毫秒數後觸發（接收原始字串）——省去在每個呼叫處手動接線 `useDebounce` 的麻煩。元件已內建清除按鈕。`aria-label` 用於獨立於佔位符之外命名輸入框；`clearTooltip` 用於命名清除按鈕。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話框——將 hook 的回傳值展開傳入即可（日期皆為 Day.js 值）：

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

`variant` 為 `'input'`（預設）或 `'calendar'`；可傳入 `translations` 將對話框在地化（包含用於首次開啟對話框時隨需載入 `@mui/x-date-pickers` bundle 的 `loading`、`loadError` 與 `retry`——載入期間 Escape 與 Cancel 仍保持可用，Apply 會等待欄位載入並完成驗證，且載入失敗時會顯示帶有 Retry 控制項的 `role="alert"` 橫幅）。此外亦匯出 `<DateRangeInput>`（雙欄位的行內表單，按下 Enter 或 Space 時開啟對話框，並在載入期間仍會同步外部 `startDate`/`endDate` 的更新）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

適用於「時間長度」輸入（如 TTL、逾時設定）。其值為**以秒為單位**的時間長度（`null` 代表永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 可將單位字串在地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不內建靜態資源（asset-free）**——由使用端提供 `options` 清單（以及可選的 `getFlagSrc` 解析器）；Prism 本身不打包任何國家／地區資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

值與變更事件皆採用小寫的 ISO 3166-1 alpha-2 代碼。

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

變更會在編輯器 transaction 發生時同步傳遞；耗時的持久化儲存或預覽請在宿主端進行防抖處理，而非延遲權威草稿（authoritative draft）。
停用的工具列項目會直接將 `disabled` 轉發至 `ButtonBase`，使不可用的指令在 Tab 鍵導覽時被略過且無法觸發；`useToolbarState` 會獨立評估 `canUndo` 與 `canRedo`，確保空的復原堆疊不會停用重做功能。

若特定路由不需要語法高亮或編輯功能，可採用更精簡的 bundle：

- 從 `@omnitron-dev/prism/components/editor/plain` 匯入 `Editor`，即可取得相同的工具列預設集與純文字可編輯程式碼區塊（保留程式碼區塊的語言屬性），同時不打包 lowlight 語法與語言選擇器。
- 從 `@omnitron-dev/prism/components/tiptap-renderer` 匯入 `TipTapRenderer` 與 `registerTipTapNode`，即可進行唯讀顯示而不引入編輯器相依套件。

儲存格式為 TipTap 的 JSON 文件——可在編輯與檢視間順暢切換、易於建立全文檢索索引，且比原始 HTML 更安全。（渲染器的匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

使用專用的進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法高亮的程式碼，請在應用程式進入點匯入一次樣式表。渲染器會依據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props：`content`、`compact`、`className`、`sx`、`markdownComponents` 以及 `routerLinkComponent`（傳入可感知路由的 `Link` 以維持內部連結的用戶端導覽）。

若只需渲染 Markdown 與經過淨化的 HTML 且不需語法高亮模組，請從 `@omnitron-dev/prism/components/markdown-view` 匯入 `MarkdownView`（搭配 `MarkdownProps`）——它會依序執行 `rehypeRaw` → `rehypeSanitize` → 自訂 `rehypePlugins`，支援 `embeddedMedia="text"` 與可選的 `math`（延遲載入 KaTeX 與 `@omnitron-dev/prism/components/research/styles.css` 以支援 `$...$`、`$$...$$`、`\(...\)`、`\[...\]` 及圍欄式 `math`/`latex`/`tex` 區塊，同時避開如 `\$5` 等貨幣數值並在剪貼簿複製時輸出乾淨的 TeX），並省略 `rehype-highlight`（`content-renderer` 中的 `Markdown` 是以語法高亮功能包裹 `MarkdownView`，且共用相同的 `math` prop）。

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

每個 action 的結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依 title + keywords 進行模糊比對；可使用方向鍵 + Enter 選擇；按 Esc 關閉。若需受控模式（controlled mode），請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理後台表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 篩選類型。狀態為集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一的 `values` 物件，並透過單一的 `onChange` 更新：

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

每個篩選器設定為 `{ key, type, label, options?, … }`。該模組亦匯出用於管理後台表格介面的 `AdminDataTable`、`StatusChip` 與 `AmountCell`（或可單獨從 `@omnitron-dev/prism/components/admin-filters/admin-data-table` 匯入 `AdminDataTable`、從 `@omnitron-dev/prism/components/admin-filters/status-chip` 匯入 `StatusChip`，以避免將完整的篩選工具列與圖示 barrel 引入特定路由 chunk）。在 `AdminDataTable` 上傳入 `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）可將列選取核取方塊與選取播報訊息在地化。（本模組不匯出 `<AdminFilters>`，亦無內建的另存為檢視功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸以填滿剩餘空間；`select` 與範圍控制項則會在溢位前先收縮。每個工具列請只使用一個防抖搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單一 `onChange` 中同時發出兩端的值，並保留其他篩選器的值。在 `<FilterToolbar>` 上傳入 `dateRangeTranslations` 與 `dateRangePickerTranslations` 可將 `date-range` 輸入框與行事曆彈出視窗在地化；在 `date-range` 項目上設定個別篩選器的 `placeholder` 會覆寫共用的日期範圍佔位符。部分填寫的範圍（包含數值零）皆視為啟用中且可被重設。`onReset` 可讓宿主端還原其自訂的預設值。

## 版面配置與工具 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板 — 左、右、上、下：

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

左／右錨點請使用 `width`，上／下錨點請使用 `height`（沒有預設的 `size` prop）。透過 `variant` prop 指定變體：
- `temporary`（預設）— 覆蓋於內容之上，點擊背景遮罩即關閉
- `persistent` — 推動內容區塊
- `permanent` — 始終顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具備一致的區段 `gap`，並提供選用的 `fill`）。它**不會**繪製標題／麵包屑標頭 — 請在其上方組合 `<Breadcrumbs>` 與標題，或使用版面配置。若需麵包屑導覽，請使用獨立的 `<Breadcrumbs>` 元件（見上方說明）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 顯示頁面導覽，並使用 `DocSectionNav` 顯示目前頁面內的標題導覽。請為每個頁面設定穩定的 ID 與 `href`，使其能在新分頁中開啟。將目前頁面的 ID 傳入 `activeId`。對於僅用於分組主題的章節，請提供 `children` 並省略 `href`。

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

#### 在啟用前還原目前頁面捲動位置 {#sidebar-position}

在靜態 Lumen 版面配置中，`DocSidebar` 會自動為目前頁面註冊初始化器。自訂索引也可以使用相同的行為。請將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器與用戶端之間使用穩定的標題與第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化器。它會尊重鍵盤焦點、側邊欄內的片段目標以及讀者的手動捲動位置。在沒有收集繪製器或停用時，伺服器端 Hook 會傳回空物件。即使停用指令碼，目前頁面的連結仍會維持標記狀態並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動 — 請傳入 `items` 陣列（沒有 `<Accordion.Item>` 子元件）。預設僅能開啟單一面板；傳入 `multiple` 可允許同時開啟多個面板：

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

項目結構為：`{ id, title, subtitle?, content, icon?, disabled? }`。套件同時匯出了便捷包裝元件 `<SimpleAccordion>`；它會在 `AccordionSummary` 上指派基於 `useId()` 的確定性 `id` 與 `aria-controls`，同時在 SSR 與 Hydration 期間完整保留外層深層連結的 `id`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（帶有動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的 Provider；沒有通用的 `<Animate type="fade-up">` 進場動畫包裝元件）：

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

內嵌 SVG 並透過 CSS 遮罩套用顏色（預設使用 `currentColor` — 可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題 Token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無需針對每種顏色匯出多份圖示複本即可直接著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建的設定抽屜（佈景主題模式、版面配置、色彩預設組）。請以 `<SettingsProvider>` 包裹應用程式，掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` Hook 開啟它 — 沒有提供 `open`／`onClose` props 的單一 `<Settings>` 元件：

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

狀態由 Prism 設定儲存區（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）支援並持久化至 localStorage。可在 `<SettingsDrawer>` 上傳入 `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`），以在地化抽屜標題（已連結至 Paper 的 `aria-labelledby`）、面板控制項及佈景主題模式名稱。

### 變更紀錄 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

繪製變更動態串流（沒有單一的 `<Changelog>` 元件 — 請以 `<ChangelogTimeline>` 搭配 `<ChangelogEntry>` 子元件進行組合）：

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

- **焦點管理** — 對話方塊與抽屜內建 `useFocusTrap`，關閉時使用 `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **鍵盤導覽** — 為選單、分頁、步驟器、命令面板與燈箱提供完整鍵盤操作支援。
- **ARIA 角色** — 正確的 `role` 與 `aria-*` 屬性。
- **螢幕閱讀器文字** — 提供 `srOnly` 樣式輔助工具、`SkipLink` 以及 `announceToScreenReader`（`@omnitron-dev/prism/core`），支援純圖示按鈕與狀態指示器。
- **減少動態效果** — 動畫皆遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／下拉選單皆繼承自 MUI v9 的無障礙設計基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件皆透過標準的 `ref` prop 公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref` — **沒有需要層層穿透的 `forwardRef` 包裝器**，使用端呼叫處也無需使用 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件，會透過 props 介面上的 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 呼叫端具備一致的使用體驗，且使用端無需額外處理 `useImperativeHandle` 的繁瑣樣板程式碼。

## MUI v9 slot props {#mui-v9-slot-props}

對於支援插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 會重新匯出 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向下相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告 — 請在修改各個使用端時順便遷移至 `slotProps={{ input: { … } }}` 等新寫法。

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

## 元件匯入方式 {#per-component-subpaths}

以下控制項請使用元件集合匯出（barrel）。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆從 `@omnitron-dev/prism/components` 匯出，但先前未於此處獨立列出。以下呈現其真實的型別簽章而非虛構範例 — 僅補充說明這些元件的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時進行量測，因此**支援可變高度**，且列展開時不會破壞捲動位置。請保持 `getKey` 穩定，並在重新排序時傳入新的 `items` 陣列，以確保快取的列量測結果在捲動與無關的父元件重新繪製期間得以保留。當父容器未限制高度時（例如在 Dialog 內部），請設定 `maxHeight`（套用 `contain: 'content'` 而非 `'strict'`，以確保自動高度檢視區保持可見）。`onEndReached` 會依據 `loadMoreThreshold` 量測實際捲動距離，並在每次進入閾值範圍時觸發一次（當附加的尾端項目仍處於範圍內時會再次觸發） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元件包裝進格線儲存格中 |
| `ContentRoot` | styled `div` | 內容繪製器進行排版繪製的容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 具備選用精簡側欄模式的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（位於 `content-renderer`）具備語法突顯功能；`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）則繪製經過淨化處理的 Markdown 與 HTML 而不載入語法突顯規則；兩者皆接受 `math` 以延遲載入 KaTeX |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集中渲染單一表情符號而無需載入選擇器資料集（獨立子路徑 `@omnitron-dev/prism/components/emoji`；Twemoji SVG 的失敗狀態會針對每個 `native` 字形獨立隔離） |
| `FlagIcon` | `{ code, … }` | 國家國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時回退顯示預設圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 嵌入於內容流中而非頁面邊緣的警示元件。表單錯誤的處理原則請參閱[表單](./forms.md) |
| `SimpleSnackbar` | `{ … }` | 無需 Provider 的 Snackbar — 適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 打造的彈出視窗元件 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 是導覽 API 的核心，並已於上方說明。組裝它們的基礎零件 — `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` — 亦已匯出，讓專案能在四種預設樣式無法滿足需求時建構自訂導覽結構。僅在此情況下再選用這些內部元件；預設組合已內建完整的無障礙行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 有專屬的說明頁面：[地圖](./maps.md)。`Field.*` 輸入元件則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了保留原始碼的 Markdown → 強型別文件 → React 處理路徑（並匯出獨立的 `ResearchDiagram`，其支援 `embeddedMedia?: 'inline' | 'text'`，可在載入 Mermaid 之前允許嚴格的純文字流程圖，同時將非 Mermaid 引擎保留為原始碼區塊）。只需匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊、分頁、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會傳回文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學式請使用 `$...$` / `$$...$$`，圖表請使用 `mermaid` 程式碼圍欄，已註冊的小工具（widget）請使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 圍欄。`:::note`、`:::warning` 與巢狀包含 `:::tab{label="..."}` 的 `:::tabs` 採用指令語法。自訂小工具是普通且由宿主（host）擁有的 React 元件，並附帶明確的版本化屬性驗證。原始內容無法匯入 JavaScript、註冊元件或授予權限。註冊表屬於各份文件本身，而非整個程序層級的狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設情況下仍支援既有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會維持惰性（inert）並附上原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 會在停用信任模式以及展開／大小限制下執行。Mermaid 原始碼無法變更轉譯器組態；轉譯後的 SVG 會經過淨化並作為隔離的 SVG 影像顯示，在不將文件控制的 CSS 插入頁面的情況下保留版面樣式。作用中元素與連結會被移除；瀏覽器的影像邊界會停用指令碼與外部資源。佈景主題變更會循序處理。圖表會置中顯示至其自然寬度，在窄螢幕上則會先縮放至 75%，之後才啟用水平捲動；自訂轉譯器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當轉譯使用明確 `{#id}` 標題錨點、具命名空間的片段連結，以及 Docusaurus 風格提示框（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、帶有額外冒號的巢狀提示框、未配對的字面起始標記、程式碼／數學式／原始 HTML 內完整的圍欄，以及緊接在完整 HTML 註解或簡單成對 `<div>` 之後的提示框）的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的轉譯，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 與來自 `@omnitron-dev/prism/components/markdown-view` 的 `MarkdownView` 均支援 `embeddedMedia="text"`，可顯示圖片描述同時保持一般連結可點擊。原始碼／AST／區塊／邊界限制僅約束可接受的輸入，**而非執行時間**：Mermaid 會在瀏覽器主執行緒上運行。宿主擁有的小工具必須獨立遵守宿主的無障礙性、資源、網路與權限原則。此轉譯器僅提供呈現功能，不提供證明檢查或特定領域的證明語意。不可變修訂版本識別碼、摘要驗證、授權與發佈均由宿主負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

以區塊為導向的科學編輯器，採用 Tiptap/ProseMirror，並遵循與 `ResearchDocument` 相同的 Markdown、數學式、圖表及小工具契約。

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

`initialSource` 刻意設計為初始值，而非每次按鍵都會更新的受控字串。載入另一個版本或明確協調衝突時，請替換 React 的 `key`。`onChange` 會接收同步且不可變的 `ResearchSnapshot`（`format`、`blocks`、`getSource()`）；儲存作業無須等待防抖（debounce）更新。請持久化儲存傳回的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突處理與協作均由宿主負責。

| 屬性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始碼。 |
| `onChange` | Transaction 快照；請將最新的快照保存在 ref 中，以避免重新轉譯整個應用程式。 |
| `ref` | `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯介面。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，受研究剖析器的全域上限約束。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一上下文區塊邊欄（預設為 `true`）。隱藏時仍可使用鍵盤命令。 |
| `className`, `sx` | 與佈景主題相容的外觀自訂選項。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具以及不支援的語法會將原始碼保留為不可分割的原子區塊，並附帶科學預覽與原始碼對話方塊。上下文邊欄（gutter）會在滑鼠懸停或選取的區塊處提供插入與區塊選單功能。拖曳把手即可重新排序；在觸控裝置上則可使用選單。Ctrl/Command + Alt + Up/Down 可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror transaction、會拒絕過時的識別碼，並在移動段落時保留游標位置。每個獨立的區塊操作都是單獨的復原（undo）步驟，與相鄰的打字輸入分開。`blockMenu` 與 `dragBlock` 標籤支援在地化。整份文件只會掛載一個邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯均為明確的操作。切換為 `readOnly` 會關閉開啟中的編輯對話方塊並鎖定 transaction 命令。不支援的表格跨欄／跨列與超出預算的操作都會遭到拒絕，而不會默默地扁平化或截斷；若 ProseMirror 篩選器拒絕了文件、區塊原始碼或連結編輯的 transaction，編輯器會引發 `source_rejected` 並保持對話方塊開啟，完整保留使用者的輸入內容。

未觸動的區塊會保留原始的換行符號與語法。已編輯且受支援的區塊會以 Markdown 跳脫（escaping）序列化。這**並非**保證每次編輯後都能精確保留位元組：HTML 剪貼簿傳輸可能會將一般 Markdown 正規化。公式原子、不透明的科學原始碼以及受支援的格式都會被保留。參考樣式連結、對齊表格與未知的語法結構會維持為原始碼區塊，而非以破壞性的方式近似轉換。工作階段區塊 ID 並非穩定的發佈或引用 ID；請在應用程式模型中保留不可變的版本識別碼與原始碼定位器。

科學預覽會在接近可視區域時啟用。React 不會針對每個 transaction 重新轉譯父層文件；未變更的區塊序列化會透過不可變的 ProseMirror 節點進行快取。序列化與結構驗證的成本仍與文件大小成正比，且 React 節點檢視亦有其開銷。請將瀏覽器輸入延遲與剖析或序列化分開測量；本元件不對常數時間編輯或任意文件大小提供保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

適用於強型別知識關聯的可設定 React Flow 繪圖介面。其資料模型獨立於 React Flow 節點座標之外。關聯（relation）是一等節點，具備有序且具名的輸入與輸出出現次數；它不會被扁平化為互不相關的成對邊線。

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

此元件不會驗證關聯的語意真實性。由宿主決定其代表引用、假設、推導或其他關聯。在不同角色中重複出現的參與者會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參考。實體 ID 與關聯 ID 各自擁有獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見實體與關聯節點的數量上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷資訊。 |
| `onSelect` | 實體或關聯的選取回呼，包含清除選取。 |
| `layout` | 由宿主提供的 `KnowledgeProjection` 座標。 |
| `onLayoutChange` | 拖曳後的視覺座標更新；並非語意圖譜的變更。 |
| `renderDetails` | 用於檢視所選物件的宿主檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 測量後的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式設定與佈景主題整合。 |

可搜尋的索引與圖譜共用選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話方塊會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合按鈕會關閉對話方塊，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 在地化這些控制項）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代方式。有界鄰域（bounded neighbourhood）僅會在包含所有端點的情況下才納入關聯。UI 會明確回報被省略的關聯。大型圖譜在起始時會顯示一個索引，讓使用者從中選擇鄰域；該檢視中未顯示的邊線並不代表不存在關聯。請僅傳入經授權的資料：此呈現預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設格線是具決定性的起始版面配置，而非因果排序。提供座標時，請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用單一經過測量的配置圖層。每個有序的出現項目皆保留其完整文字與識別碼，包含重複的參與者。Prism 會測量轉譯後的標籤方塊、將過長的角色名稱換行，並將方塊配置在避開其他標籤與節點的位置。偏移的標籤會有虛線引導線連接至其各自路徑的中點。此配置對測量的幾何形狀而言是具決定性的；它並不保證全域最小化的版面配置，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對相同的世界幾何座標進行變換。適合視窗（fit）控制項會將節點邊界外的標籤納入範圍；後續的編輯會保留使用者的檢視區域。所有納入的邊線皆會保持掛載狀態，使可視區域裁剪不會默默捨棄角色或改變其配置。`visibleBudget` 仍會限制納入的關聯投影（incidence projection）。選取一條線即可檢視其關聯與完整的有序連接埠清單；可搜尋的索引仍可作為鍵盤替代操作方式。請使用來自 `@omnitron-dev/prism/components/knowledge-graph` 的 `useKnowledgeNavigation` 來管理巢狀鄰域導覽（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`），同時保留焦點狀態。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器擴展了現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二個不相容的文件模型。BlockNote 在 ProseMirror 之上提供開箱即用的區塊體驗；Lexical 提供另一套編輯器狀態與外掛程式系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則各自提供不同的整合契約。對於這類工作負載而言，沒有哪一個方案會自動比較快。所選路徑將 Prism 由宿主控制的 MUI 設計、Markdown 保留以及科學渲染維持在同一套契約之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離的 React 渲染提供了設計依據。

React Flow 用於可檢視的互動式關聯圖表。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定的節點元件、記憶化投影與受限檢視提供了設計依據。在實際量測規模之後，Canvas 或 WebGL 渲染器（例如 Cytoscape 或 Sigma）仍可作為彙總概覽的宿主層級選擇。目前的元件並不是無限制的百萬節點畫布，也不是語意推理引擎。兩個元件皆支援由應用程式擁有的標籤、資料、原則與擴展註冊表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是建構在開放式 Tiptap/ProseMirror 核心之上的獨立實作介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格不是儲存格式，也不是證明模型。即時協作、持久區塊識別、離線草稿、特定領域的語意指令以及證明檢查都需要明確的宿主協定，並非由區塊控制項隱含提供。瀏覽器驗收測試套件涵蓋實際拖曳、鍵盤移動、窄版深色版面、無障礙存取與精確的序列化原始碼快照。另有一個 2000 個區塊的輸入取樣用來記錄 beforeinput 到 animation-frame 的耗時；這些屬於本機診斷量測數據，並非實地 INP 或「最快編輯器」的宣稱。

### 其他匯出元件 {#additional-exported-components}

| 元件 / 輔助函式 | 進入點 | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 可搜尋的繪文字選擇器（約 80 kB gz 資料集；透過其子路徑匯入以限制在路由範圍內） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | 不含選擇器搜尋目錄的單一繪文字字形渲染器 |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | 不含語法突顯文法的淨化 Markdown + HTML 渲染器（支援延遲載入 KaTeX 的 `math`） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | 等比例圖片與具無障礙存取支援的頭像／橫幅操作按鈕（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 不含日期／時間選擇器或編輯器套件的獨立檔案上傳表單欄位 |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | 適用於 `<Dialog scroll="paper">` 在 `sm` 斷點以下的可重複使用行動裝置底部工作表樣式 |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | 選擇性啟用的 Chip 樣式輔助函式，用於為無空格的長標籤自動換行，同時維持圖示／刪除控制項不縮小 |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | 具備 `embeddedMedia="text"` 文字流程圖允許清單的獨立 Mermaid 圖表區塊 |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | 圍繞 MapLibre 控制項、依優先順序排列且不重疊的地圖標籤版面配置 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | 不含編輯器相依套件的唯讀結構化 TipTap 顯示元件 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 具明確 SVG 形狀與無障礙存取支援的共享範圍數值比較表 |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | 具備焦點保留與無障礙存取支援的不透明游標分頁列（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | 與伺服器無關的精確十進位數與代幣金額格式化輔助函式（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | 不含 React 或 MUI、與伺服器無關的更新監視器工廠函式 |
| `<Rail>` | `@omnitron-dev/prism/components` | 具備響應式 `itemWidth` 與懸停感知捲動箭頭的 CSS 捲動貼齊水平項目軌道 |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | 具備語系感知的倒數計時狀態 Chip，於 `later` → `soon` → `urgent` → `overdue` 間轉換，並附帶 `<time>` 工具提示 |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | 具備保留版面載入狀態的可摺疊 `tile`／`banner`／`compact` 版位插槽 |
| `useAccordion` | `@omnitron-dev/prism/components` | 受控／非受控手風琴狀態輔助函式 |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令式邊界觸發器與堆疊追蹤框架解析輔助函式 |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown 防雷外掛程式與 HTML↔Markdown 轉換輔助函式 |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | 可自訂的 TipTap 工具列基本元件與擴充功能 |

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專用的套件進入點匯入其元件。每個進入點在發佈建置中皆同時包含 JavaScript 與型別宣告，因此應用程式可以在不載入地圖或富文字編輯器的情況下使用導覽、回饋與資料表。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（另附專用於 `content-renderer`、`knowledge-graph`、`map`、`research` 與 `research-editor` 的 `*/styles.css` 樣式表子路徑）。

使用 `@omnitron-dev/prism/core`（或針對固定 LTR、不含 `stylis-plugin-rtl` 的應用程式使用 `@omnitron-dev/prism/core/ltr`）取得 `PrismProvider` 與其核心 Hook、`@omnitron-dev/prism/ui` 取得輕量級 MUI v9 基本元件與 `PrismDatePicker`、`@omnitron-dev/prism/layouts` 進行版面組合、`@omnitron-dev/prism/state` 取得狀態存放區、`@omnitron-dev/prism/netron` 取得 RPC 與驗證防護，並在避免用戶端 UI 相依性時使用與伺服器無關的 `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http`。根目錄聚合匯出仍維持相容，但選擇性匯入能讓取用端更嚴密地控制其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件建構的全頁複合元件
- [版面配置](./layouts.md) — 外殼元件
- [表單](./forms.md) — `<Field>` + 結構描述驅動的表單
- [Hook 目錄](./hooks-catalog.md) — 全部 55 個 React Hook
- [佈景主題](./theme.md) — 色彩、排版、深色模式
