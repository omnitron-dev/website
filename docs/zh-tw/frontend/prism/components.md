---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各小工具的個別元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# 元件目錄 {#components-catalog}

選擇一項任務、試用範例並開啟 **Source code**（原始碼）以檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可正常閱讀。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入選項且不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集使用者輸入 | [表單](#input--form) |
| 編排頁面配置 | [版面配置公用程式](#layout--utility) 或[頁面版面配置](./layouts.md) |
| 組合文件工作區 | [文件版面配置](#doclayout) 或[研究工作區](./research.md) |

若需要完整的畫面區塊，請使用[區塊（blocks）](./blocks.md)。
整合元件前，請先確認[匯入方式](#per-component-subpaths)與[鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例最初處於有效狀態。選取 **Show validation error**（顯示驗證錯誤）即可檢視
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

| 屬性（Prop） | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 控制圖示與色彩 |
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 渲染關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | (自動推導) | 覆寫圖示（或設為 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是顯示**行內（inline）**表單錯誤的標準介面——
toast／snackbar 僅保留給短暫的背景事件使用。其預設值為
`severity="error"`；請將錯誤訊息作為
**children** 傳入（此元件沒有 `error` 屬性）。可搭配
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

當新組建（build）發佈時，保持編輯器處於掛載狀態。每個應用程式建立一個監視器，
並將其通知渲染在路由器上方。讀取器由你的應用程式負責實作。
在此範例中，伺服器會在 `/build.json` 發佈 `{ "version": "…" }`，
且 HTML 中包含對應的 `<meta name="build">`。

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

上述讀取器僅會比對組建 ID。若需進行維護作業，請使用受信任的狀態端點，
以明確授權或結束暫止（hold）狀態。在啟用阻斷式回應前，
請先決定各狀態的顯示方式。

| 快照（Snapshot） | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 亦為首次讀取前的初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 可選的 `checkAt`（以 epoch 毫秒表示）會要求再次讀取。到達該時間點本身無法啟動暫止狀態。 |
| `holding` | 帶有必填 `title` 的強制回應視窗（modal） | 經驗證的狀態，或在經身分驗證的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知維持開啟 | 處於暫止狀態時讀取失敗或連線中斷。請提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有你所提供操作的非阻斷式通知 | 偵測到不同的組建版本，或發生 Vite 預先載入錯誤。單憑資源錯誤無法證明有新版本更新。 |

`useUpdateMonitor` 會隨著所屬元件的生命週期啟動並釋放觀察者。
預設的輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時為 5 秒。
讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，
並在恢復時重新檢查。單憑讀取失敗無法清除暫止狀態。請將
表單保持掛載於強制回應視窗後方。按下 Escape 鍵與點擊背景遮罩皆無法關閉
該視窗。監視器永遠不會重新載入分頁或重試使用者操作。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="zh-tw" />

短暫的全域通知。由 `<PrismProvider>` 掛載一次即可從任何地方觸發：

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

| 屬性（Prop） | 型別 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` /
`info` / `close` 捷徑方法。最大堆疊數量可於
Provider 層級設定（`maxSnackbars`）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控（controlled）元件——請傳入 `open` /
`onClose` / `onConfirm`（沒有提供 `useConfirmDialog` hook）：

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

`onConfirm` 可以是非同步函式——傳入 `loading` 即可在等待完成期間
顯示載入轉圈圖示（spinner）。此外亦匯出了 `<DeleteDialog>` 預設元件。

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

整合 Prism 主題的標準 MUI 工具提示（tooltip）。請包裹單一子元素
（不可使用 Fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

滿版檢視區（full-viewport）的載入進度條——典型用途為 Suspense 的 fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 Portal 渲染，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。此外亦匯出了 `SplashScreen`（品牌全螢幕載入畫面）與 `Spinner`（行內載入圖示）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態佔位元件。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。若需要複合式佔位元件，請使用專屬匯出的
`<CardSkeleton>` 與 `<TableSkeleton>`。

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

`illustration` 與 `icon` 皆接收 `ReactNode`（沒有內建的具名插圖）。
`icon` 會渲染於圓形彩色外框內；`illustration` 則依原樣渲染。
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

捕捉同步渲染錯誤。不會捕捉非同步或事件處理函式中的錯誤——
這類錯誤會由全域 window 錯誤處理程式接手。
省略 `fallback` 即可使用內建的錯誤畫面（在開發模式下會包含堆疊追蹤詳細資訊）。

請在 outlet 周圍放置路由邊界，並將持久性編輯器保留在其外部。
若新的 `resetKeys` 值導致錯誤發生，邊界只會顯示一次 fallback。
後續索引鍵的變更則會重設已顯示的 fallback。這可避免在同一次更新期間重試失敗的路由。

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

提供線性與圓形變體，並支援確定（determinate）與不確定（indeterminate）模式。
（沒有單一的 `<Progress>` 匯出——請選用具體對應的元件。）

`CountdownRing` 是倒數至指定的**截止時間（deadline）**（`Date` 或 ISO 字串），
而非計算持續時間：即使發生元件重新掛載或分頁切至背景，它仍能準確計時，
而一般持續時間計時器在這兩種情況下都會出錯。
`totalMs` 僅作為填滿比例的分母——省略時環形進度條會以全滿狀態開始。
當剩餘時間低於 `warningThresholdMs` 時會切換為 `warningColor`，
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

`StatCard` 接受 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同方向一併呈現）、`icon`、`color`、`subtitle` 與 `loading`。它擴充自 `Omit<CardProps, 'children'>`，因此 `title` 也是有效的 prop（繼承自 `Card`），但它代表的是*卡片標頭*，而非統計數值。如果傳入 `title` 與 `total`，畫面會呈現出標頭與下方空白的統計數值，這也是為什麼誤用這組屬性時，乍看之下不會覺得版面壞掉的原因。

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 標頭右上角插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的 props（如 `onClick`、`elevation`、`sx` 等）皆會直接透傳。同時也匯出了 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身不負責版面配置。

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
| `src` | `string` | — | 圖片 URL；載入失敗時退回顯示姓名縮寫 |
| `name` | `string` | — | 用於姓名縮寫與替代文字（alt text） |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示圓點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示機制是**具決定性的**——相同的名稱永遠會產生相同的顏色與縮寫，因此即使沒有大頭貼照片，使用者在視覺上仍具備可辨識度。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若需要疊加計數標記，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則會呈現獨立的狀態圓點：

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

`max` 會設定顯示數值的上限並加上 `+` 後綴（例如 `99+`）；`variant="dot"` 則會顯示不帶數字的彩色圓點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

這是底層的表格元件。對於大多數應用程式表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（自 `components/admin-filters` 重新匯出），它們額外提供了篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動——傳入 `columns` 與 `data`（而非 MUI 風格的 `<TableRow>` / `<TableCell>` 組合方式）：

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

從 Prism 0.4.13 開始，可在識別每筆記錄的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標頭（row header），讓螢幕閱讀器在讀取其他欄位的量測值時，也能辨識出所屬記錄。
此元件亦支援 `selectable`、`sortable`、`paginated` 與 `loading` 等 props（詳見 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且支援鍵盤聚焦的 `TableViewport`，並搭配可本地化的 `scrollLabel`。分頁控制項維持在捲動區域之外，並會依據容器寬度自動調整；`maxHeight` 用於限制資料列區域高度。黏性標頭儲存格（sticky header cells）使用不透明的主題表面色彩。帶有 `onRowClick` 的資料列在本身處於聚焦狀態時，可接受 Enter 與 Space 鍵觸發；來自巢狀控制項的鍵盤事件則保留其原始行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 來維持欄位的可讀性。`AdminDataTable` 支援透過 `minWidth` 設定整個表格的最小寬度，並透過 `ColumnDef.minWidth` 設定個別欄位。若需自行組合 MUI 表格，可直接複用同一個 viewport：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁維持在 `TableViewport` 之外。它僅負責提供捲動區域，不負責資料列、排序或另一套分頁實作。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題預設值（包含色彩、格線、工具提示與字型）。請務必透過它來設定，而非直接傳入原始的 ApexCharts 選項，以確保主題風格一致。

獨立的 `components/chart` 進入點可避免將圖表程式碼打包進應用程式的主要元件 barrel 匯出中。繪圖函式庫會進行延遲載入。數值型高度會在載入期間預留圖表空間；此封裝元件可在 flex/grid 工作區中自動縮放。工具提示與圖例會繼承目前啟用的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會停用動畫效果。

針對維運時間序列圖表，請使用直線、明確的單位以及本地／UTC 時間標籤。`{ x, y: null }` 代表缺失的取樣點；請勿以零值替代或直接連線跨越長段空白。當精確數值相當重要時，請提供無障礙名稱（`role="img"`、`aria-label`）以及表格形式的替代方案。選取控制項應為位於圖片外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 類型——請改用 `bar`。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="zh-tw" />

投影片是透過 **children** 傳入（而非 `slides` 陣列 prop）：

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | 型別 | 預設值 |
| ---- | ---- | ------- |
| `children` | `ReactNode` (投影片) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (毫秒) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (像素) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="zh-tw" />

使用 `useLightbox` 驅動開啟與索引狀態，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（該元件接收 `slides` 陣列）。此元件沒有 `controller` prop：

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

在本地 GeoJSON 圖層上選擇點位、平移地圖或清除選取狀態。此範例會使用隨附封裝的地圖 worker 及其內建資料來執行。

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

額外提供：透過 `ratio` 建立長寬比容器（避免版面位移）、發生錯誤時的退回顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、預設延遲載入（可用 `disableLazy` 停用），以及選用的載入 `placeholder`。（prop 名稱為 `ratio`——而非 `aspectRatio`。）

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

每個標籤的結構為 `{ id, name, slug, postCount, … }`；標籤雲會依據 `postCount` 的比例決定標籤大小。設定 `variant="list"` 則會改為呈現排序清單。`onTagClick` 會接收完整的標籤物件。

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

| Prop | 型別 | 預設值 | 說明 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | 麵包屑路徑項目 |
| `heading` | `string` | — | 顯示於麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 讓最後一個麵包屑項目保持可點擊 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` 元件 |

傳入 `linkComponent`（例如 react-router 的 `Link`）可讓麵包屑連結維持在用戶端導覽。為上層項目提供實際的目的地路徑，並讓目前頁面不設定 `href`。目前頁面會以 `aria-current="page"` 宣告。本網站包含 Prism 修正，可確保兩層項目在 hydration 完成前於使用中的主題下皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動（config-driven）— 傳入 `items`（型別為 `MenuItemDef[]`），並透過 `useMenu` hook 控制開啟與錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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

項目結構：`{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。同時也匯出了 `<ContextMenu>` 變體，供右鍵選單使用。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於具有深層導覽架構網站的多欄式下拉選單。此元件採用設定驅動 — 請傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用自動切換的 `MegaMenu`，或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

用於導覽中樞的精簡卡片。`<NavCard>` 透過 `to` 與 `linkComponent` 進行導覽（而非 `href`）；`icon` 為 `ReactNode`。`<NavCardGrid>` 會依據 `minTileWidth` 自動換行（而非固定的 `columns` 欄數）：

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

透過 `data` prop 驅動 — 此陣列包含多個區段，每個區段可包含選用的 `subheader` 以及 `items` 陣列（啟用狀態會自動從路由器推導）：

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

頁面頂部載入進度條 — 在路由切換期間顯示。請將來自路由器的目前 `pathname`（以及選用的 `search`）傳入其中；當這些值變更時進度條便會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設為 100ms）可避免在快速切換時產生閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動 — 請傳入 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平方向；若要使用側邊步驟條請傳入 `orientation="vertical"`。`StepperActions` 搭配 `useStepper` 可處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或組合 `<TabPanel>` 子元件 — `<Tabs>` 會根據每個面板的 `value` / `label` 建立分頁列並轉譯目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理目前啟用的值時，可使用 `useTabs` hook。

非受控分頁會自動選取一個已啟用的項目。若所有項目皆已停用，則不會有任何啟用的面板。針對唯讀預覽或等待 hydration 的檢視畫面，請透過受控的 `value` 與 `onChange` 狀態維持選取狀態。在 `disabled` 阻止輸入期間，已選取的內容仍可閱讀；隨後重新啟用分頁時也會保留該選取狀態。

若需要個別可關閉的分頁，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示為該分頁的一部分，當分頁取得焦點時，按下 **Delete** 鍵也會觸發關閉請求。點擊關閉按鈕不會選取未啟用的分頁。`closeDisabled` 可暫停關閉功能但仍允許選取；`closeLabel` 則可提供在地化的無障礙名稱。這些選項同樣適用於 `TabPanel` 子元件。關閉僅為一項請求：呼叫端負責確認與移除作業，在受控模式下也包含選取狀態的更新。移除後焦點會移至下一個可用的分頁；若關閉的是最後一個分頁，焦點則會移至前一個分頁。當所有分頁皆被移除時，呼叫端應將焦點移至新增控制項或其他合理的後續操作。預設的分頁維持不可關閉。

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

將內容包覆在 `<ScrollSpyProvider>` 中，以 `<ScrollSpySection id="…">` 標記每個追蹤區域，並透過 `useScrollSpy()` hook 讀取目前可視區段（`activeId`）來驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

每當路由變更時將視窗捲動回頂部 — 請從路由器傳入目前的 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件會在導覽時重設捲動位置 — 它並非浮動式的「回到頂部」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

提供跨瀏覽器的原生捲動條樣式。在精確指標裝置上，捲動軸滑塊於閒置時為透明，並在滑鼠懸停於容器上方或內部取得鍵盤焦點時顯示。顯示狀態的改變不會影響捲動視口（scrollport）的大小。觸控輸入與強制色彩模式下仍會保留原生控制項的可見性與可操作性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可持續顯示滑塊。`hideScrollbar` 仍可明確隱藏捲動條並保留捲動功能。共用的 CSS 基準樣式會讓巢狀溢出區域具備相同行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合了 react-hook-form 的輸入元件**命名空間** — 你會使用 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位會依 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位皆繼承 MUI 的 `TextField` 屬性，並額外提供：

| 屬性 | 型別 | 說明 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 的欄位名稱（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當你使用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod 結構描述的訊息會自動傳遞至各欄位（支援 i18n 多語系）；個別欄位也可透過 `rules` 進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型狀態／分類標籤元件（非 HTML 表單的 `<label>`）。可搭配 `color` 與 `variant` 呈現狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為內建預設樣式：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。變體樣式包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色 `soft` 標籤在計算對比度時，會以其半透明填色疊加於佈景主題紙張表面（paper surface）後的合成色彩為基準，而非僅依賴紙張底色本身；必要時會採用 Prism 的擴展色階，確保小型文字至少達到 4.5:1 的對比度，同時也能妥善處理深色模式下具有反轉色調角色的預設樣式。`inverted` 標籤則以其白色表面作為對比度基準。

色彩仍會綁定至佈景主題的 CSS 變數與自訂前綴。若純 MUI 調色盤缺少合適色調，或品牌色彩只能由瀏覽器在執行時期解析，則會退回使用語意文字色彩。`sx` 可用於覆寫外觀呈現；修改背景表面或文字色彩時，請確認最終對比度是否足夠。除了以色彩區分外，請同時保留文字狀態說明，並在縮放後的視覺化圖表中維持清晰可讀的文字大小。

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

當 `debounce > 0` 時，`onChange` 會在停止輸入後的指定毫秒數觸發（並傳入原始字串），省去在每個呼叫點自行串接 `useDebouncedValue` 的麻煩。元件內建清除按鈕；`aria-label` 可獨立於 placeholder 為輸入框命名，`clearTooltip` 則用於設定清除按鈕的提示名稱。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` Hook 驅動的對話框元件 — 直接將該 Hook 的回傳值展開傳入即可（日期皆為 Day.js 物件值）：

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

`variant` 可設為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 即可將對話框內容在地化。套件亦匯出 `<DateRangeInput>`（雙欄位行內輸入形式）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於「持續時間」類型的輸入（如 TTL、逾時時間）。其數值為**以秒為單位**的持續時間（`null` 代表永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒數）。傳入 `labels` 可將時間單位字串在地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

具備國旗圖示與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件為**無靜態資源（asset-free）**設計 — 由使用端提供 `options` 清單（以及可選的 `getFlagSrc` 解析函式）；Prism 本身不打包任何國家資料：

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

元件的值與變更回傳值皆為小寫的 ISO 3166-1 alpha-2 代碼。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="zh-tw" />

基於 TipTap 的富文本編輯器與唯讀算繪器。`toolbar` 屬性接受**預設組合**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件 — 而非單純陣列：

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

內容變更會在編輯器交易（transaction）發生時同步傳遞；若涉及高成本的資料持久化或預覽作業，請在宿主端進行防抖處理，而非於權威草稿層進行延遲。

儲存格式採用 TipTap 的 JSON 文件 — 可在編輯與檢視模式間通用、便於建立全文檢索索引，且比原始 HTML 更安全。（算繪器的匯出名稱為 `TipTapRenderer` — 請留意大寫 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專用進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML 內容。若內容包含程式碼語法突顯，請在應用程式進入點匯入一次樣式表。算繪器會依據接收到的內容自動選擇對應格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

屬性：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（傳入具備路由感知能力的 `Link` 元件，即可讓內部連結維持用戶端導覽）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="zh-tw" />

`Cmd+K` 風格的指令面板。它會透過 `triggerKey`（預設為 `'k'` 搭配平台 Meta 鍵）自行管理開啟狀態 — 只需傳入 `actions` 即可：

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

每個動作物件結構為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵與 Enter 操作，並以 Esc 關閉。若需受控模式，請傳入 `open` 與 `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列 — 支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 等篩選類型。狀態採集中管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過單一 `onChange` 進行更新：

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

每個篩選器結構為 `{ key, type, label, options?, … }`。該模組亦為管理表格介面匯出了 `AdminDataTable`、`StatusChip` 與 `AmountCell`。（沒有 `<AdminFilters>` 匯出項，也未內建另存檢視功能。）控制項會在可用寬度內自動換行。`search` 篩選器會延伸填滿剩餘空間；選擇器與範圍控制項則會在溢位前自動縮減寬度。每個工具列請僅使用一個防抖搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍則會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起訖兩端值，並保留其他篩選值。部分填寫的範圍（包含數值 `0`）均視為啟用中且可被重設。透過 `onReset` 可讓宿主元件還原其自訂預設值。

## 版面配置與公用元件 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊抽屜面板 — 支援左、右、上、下四個方向：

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

左右側停靠時請使用 `width`，上下側停靠時請使用 `height`（沒有預設的 `size` 屬性）。可透過 `variant` 屬性指定變體模式：
- `temporary`（預設）— 覆蓋於內容上方，點擊背景遮罩即關閉
- `persistent` — 推開頁面內容
- `permanent` — 永遠保持顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容容器（具備一致的區塊 `gap`，以及可選的 `fill` 屬性）。它**不會**算繪標題或麵包屑標頭 — 請在其上方自行組合 `<Breadcrumbs>` 與標題元件，或搭配版面配置元件使用。麵包屑請使用獨立的 `<Breadcrumbs>` 元件（見上方說明）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面導覽，並使用 `DocSectionNav` 呈現目前頁面內的標題導覽。請為每個頁面指定穩定的 ID 與 `href`，以便使用者能在新分頁開啟。將目前頁面 ID 傳入 `activeId`。若是僅用於分組主題的章節，請提供 `children` 並省略 `href`。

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

在靜態 Lumen 版面配置下，`DocSidebar` 會自動為目前頁面註冊初始化函式。自訂索引也可採用相同行為：將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與首個項目 ID。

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

Lumen 每份文件會收集一個初始化函式。該機制會尊重鍵盤焦點、側邊欄內的錨點目標以及讀者的手動捲動操作。若缺少收集算繪器或功能已停用時，伺服器端 Hook 會回傳空物件。即使停用腳本，目前頁面的連結仍會維持標記狀態且可正常點擊使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採用設定驅動設計 — 傳入 `items` 陣列即可（不提供 `<Accordion.Item>` 子元件）。預設僅允許展開單一面板；傳入 `multiple` 即可同時展開多個面板：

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

項目結構為 `{ id, title, subtitle?, content, icon?, disabled? }`。套件亦匯出便利封裝元件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（具備動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的 Provider；沒有通用的 `<Animate type="fade-up">` 進場動畫封裝元件）：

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

內嵌 SVG 並透過 CSS mask 套用色彩（預設使用 `currentColor` — 可傳入任意 CSS 色彩，例如透過 `sx` 傳入佈景主題權杖）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓你能直接為圖示著色，無須為每種顏色額外匯出圖檔副本。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（佈景主題模式、版面配置、預設配色）。將應用程式包裹於 `<SettingsProvider>` 中，掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` Hook 開啟抽屜 — 沒有同時具備 `open`/`onClose` 屬性的單一 `<Settings>` 元件：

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

狀態由 Prism 設定儲存庫（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援 — 並會持久化儲存至 localStorage。

### 變更日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

算繪變更記錄動態列表（沒有單一 `<Changelog>` 元件 — 請在 `<ChangelogTimeline>` 中組合 `<ChangelogEntry>` 子元件）：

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

每個互動式元件皆具備：

- **焦點管理** — 在強制回應視窗與抽屜中內建 `useFocusTrap`，關閉時自動觸發 `useReturnFocus`。
- **鍵盤導覽** — 完整支援選單、分頁、步驟引導器、指令面板與燈箱的鍵盤操作。
- **ARIA 角色** — 提供正確的 `role` 與 `aria-*` 屬性。
- **螢幕閱讀器文字** — 純圖示按鈕與狀態指示器皆搭配 `<VisuallyHidden>` 提供輔助文字。
- **減少動態效果** — 所有動畫皆遵循 `prefers-reduced-motion` 系統設定。

按鈕、輸入框與選擇器皆繼承自 MUI v9 的無障礙基礎架構，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 Prism 元件都透過標準 `ref` 屬性公開其底層 DOM 元素。React 19 會直接經由 props 傳遞 `ref` — 沒有多餘的 `forwardRef` 封裝層需要穿透，使用端在呼叫時也無須使用 `React.forwardRef`。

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

提供命令式控制代碼的元件，會在其 props 介面中透過 `ref?: Ref<HandleType>` 欄位附加控制代碼型別 — 維持一致的呼叫端使用體驗，且使用端無須進行繁瑣的 `useImperativeHandle` 封裝。

## MUI v9 插槽屬性（slot props） {#mui-v9-slot-props}

對於支援插槽的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 會重新匯出 MUI v9 的 `slotProps` API。舊有的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向下相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告——建議在修改各個使用端時一併遷移至 `slotProps={{ input: { … } }}` 等新寫法。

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

同樣的遷移方式也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

以下控制項請透過元件 barrel 匯入。[套件索引](../../reference/api-index.mdx)列出了地圖與研究編輯器等較大型功能的專屬進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目皆自 `@omnitron-dev/prism/components` 匯出，但先前並未收錄於此。此處列出它們的實際簽章而非虛構範例——先前遺漏的正是這些匯出項目的存在說明。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基於 `@tanstack/react-virtual` 的視窗化清單。會在列掛載時量測高度，因此**支援可變高度**，展開單列也不會破壞捲動行為。`getKey` 必須保持穩定，才能在重新排序後維持狀態。當父層未限制高度時（例如在 Dialog 內），請設定 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹於格線儲存格中 |
| `ContentRoot` | styled `div` | 內容算繪器用來繪製內容的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡導覽軌的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 內容頁面所使用的 Markdown 算繪器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 顯示圖組中的單一表情符號，無須載入選擇器的完整資料集 |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時，會退回顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 位於內容流中而非頁面邊緣的提示訊息。表單錯誤處理請參閱[表單](./forms.md)中的規範 |
| `SimpleSnackbar` | `{ … }` | 不依賴 Provider 的 Snackbar——適用於上方沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 搭配 `usePopover()` 使用的彈出視窗 |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 具重疊效果與超出數量計數的頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 可獨立於圖表之外使用的圖例列 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架屏 |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 是主要的導覽 API，且已於上方說明。用來組裝它們的零件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也有匯出，以便專案建構四種預設樣式所未涵蓋的導覽結構。僅在有此需求時再使用這些零件；四種預設樣式已內建完整的無障礙存取行為。

### 其他位置 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面說明：[地圖](./maps.md)。`Field.*` 輸入控制項則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 強型別文件 → React 處理路徑。只需匯入 `@omnitron-dev/prism/components/research/styles.css` 一次即可。它支援 GFM、穩定的 Unicode 標題錨點、提示區塊（admonitions）、分頁（tabs）、KaTeX 以及嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性會保留原始碼位置。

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

數學公式請使用 `$...$` / `$$...$$`，圖表使用 `mermaid` 程式碼圍欄（fence），而包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼圍欄則用於已註冊的小工具（widget）。`:::note`、`:::warning` 以及內含巢狀 `:::tab{label="..."}` 的 `:::tabs` 均採用指令語法。自訂小工具是一般的宿主端 React 元件，並附帶明確的版本化屬性驗證。原始碼無法匯入 JavaScript、註冊元件或授予存取權限。註冊表屬於個別文件，而非整個程序層級的共用狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設仍支援現有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持靜態不執行，並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 在停用信任模式以及套用展開與大小限制的情況下執行。Mermaid 原始碼無法變更算繪器設定；算繪產出的 SVG 會經過清理，並以隔離的 SVG 影像顯示，在保留版面配置樣式的同時，不會將由文件控制的 CSS 插入頁面中。作用中元素與連結都會被移除；瀏覽器的影像邊界會停用指令碼與外部資源。佈景主題變更會被序列化處理。圖表會置中顯示（最大至其原始寬度），並在窄螢幕上先縮放至 75% 後才啟用水平捲動；自訂算繪器可重複使用來自 `@omnitron-dev/prism/components/doc-layout` 的 `diagramMediaStyle(viewBox, fit)` 與 `useDiagramFontRevision(fontFamily)`。當算繪使用明確 `{#id}` 標題錨點與具命名空間片段連結的內容時，請傳入 `sourceProfile="docusaurus"`。針對不受信任或私人訊息的算繪，來自 `@omnitron-dev/prism/components/content-renderer` 的 `Markdown` 支援 `embeddedMedia="text"`，可在保持一般連結可點擊的同時顯示圖片描述文字。原始碼、AST、區塊與邊線的上限是為了限制可接受的輸入規模，**而非執行時間**：Mermaid 會在瀏覽器主執行緒上運行。宿主端擁有的小工具必須獨立遵循宿主的無障礙、資源、網路與權限原則。此算繪器僅負責畫面呈現，不提供證明檢查（proof checking）或領域特定的證明語意。不可變的修訂版本識別、摘要驗證、授權與發佈皆由宿主端負責。未知或失敗的區塊會保留原始碼，而不會偽裝成驗證成功。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

一個以區塊為導向的科學編輯器，使用 Tiptap/ProseMirror，並採用與 `ResearchDocument` 相同的 Markdown、數學公式、圖表與小工具規範。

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

`initialSource` 刻意設計為僅用於初始值，而非隨每次按鍵同步受控的字串。載入其他修訂版本或明確解決衝突時，請替換 React 的 `key`。`onChange` 會接收同步且不可變的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；儲存作業不需等待防抖（debounced）更新。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突處理與協作功能皆由宿主端負責。

| 屬性 | 用途 |
| ---- | ---- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始的原始碼。 |
| `onChange` | 交易快照；請將最新快照保存於 ref 中，以避免整個應用程式重新算繪。 |
| `ref` | 提供 `getSnapshot()` 與 `focus()`。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，並受研究解析器的全域上限所約束。 |
| `labels`, `previewLabels` | 編輯器控制項標籤與共用的科學預覽標籤。 |
| `widgets` | 明確且具作用域限制的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由宿主端提供的額外 `{ id, label, source, keywords? }` 區塊範本。 |
| `blockControls` | 顯示單一情境式區塊側邊欄（預設為 `true`）。隱藏時鍵盤指令仍可正常使用。 |
| `className`, `sx` | 相容於佈景主題的外觀呈現自訂項目。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、工作清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯結構。區塊方程式、圖表、已註冊小工具與不支援的語法會作為不可分割的原子區塊保留原始碼，並提供科學預覽與原始碼對話框。情境式側邊欄（gutter）會在滑鼠懸停或選取的區塊旁提供插入功能與區塊選單。拖曳把手即可重新排序；在觸控裝置上則可使用選單。Ctrl/Command + Alt + 上/下方向鍵可在不使用指標裝置的情況下移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 交易，會拒絕過期的識別碼，並在移動段落後保留游標位置。每個獨立的區塊操作都是單獨的復原（undo）步驟，與相鄰的輸入動作分開記錄。`blockMenu` 與 `dragBlock` 標籤皆支援在地化。整份文件只會掛載一個側邊欄；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件編輯與區塊原始碼編輯皆屬於明確操作。切換至 `readOnly` 時，會關閉已開啟的編輯對話框並鎖定交易指令。不支援的表格合併（spans）與超出預算上限的操作會被拒絕，而不會被默默攤平或截斷。

未經觸動的區塊會保留原始的行尾符號與語法。已編輯且受支援的區塊則會以 Markdown 跳脫處理進行序列化。這**並非**保證每次編輯後都能精確保留每一個位元組：HTML 剪貼簿傳輸可能會對一般 Markdown 進行正規化。公式原子節點、不透明科學原始碼與受支援的格式皆會被保留。參考式連結、對齊表格與未知語法結構會保留為原始碼區塊，而非進行破壞性的近似轉換。工作階段區塊 ID 並非穩定的發佈或引用識別碼；請在應用程式模型中維護不可變的修訂版本識別碼與原始碼定位器。

科學預覽會在接近視埠時啟用。React 不會在每次交易時都重新算繪上層文件；未變更區塊的序列化結果會以不可變的 ProseMirror 節點為鍵值進行快取。序列化與結構驗證的開銷仍與文件大小成正比，且 React 節點檢視（node views）亦具有成本。請將瀏覽器輸入延遲與解析或序列化時間分開量測；本元件不對常數時間編輯或任意文件大小提供保證。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

一個可設定的 React Flow 畫布介面，用於呈現強型別的知識關聯。資料模型獨立於 React Flow 節點座標之外。關聯本身是一等節點（first-class node），包含有序且具名的輸入與輸出項目；它不會被攤平為彼此無關的成對邊線。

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

此元件不負責認證關聯的真實性。該關聯代表引用、假說、推導或其他關係，均由宿主端決定。相同參與者在不同角色下的重複出現會被保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參照（dangling references）。實體 ID 與關聯 ID 擁有各自獨立的命名空間。

| 屬性 | 用途 |
| ---- | ---- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體與關聯節點數量上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 由宿主端提供給 `KnowledgeProjection` 的座標資料。 |
| `onLayoutChange` | 拖曳後的視覺座標更新；並非語意圖譜的變更。 |
| `renderDetails` | 針對所選物件的宿主端詳細資訊檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經量測的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計）；預設為 240。 |
| `className`, `sx` | 樣式與佈景主題整合設定。 |

可搜尋的索引與圖譜介面共用同一份選取狀態。展開控制項會開啟一個無障礙的全螢幕工作區，其對話框會從可見的圖譜標題取得無障礙名稱（`aria-labelledby`），同時保留選取狀態與版面配置；按下 Escape 或收合按鈕會關閉對話框，並將鍵盤焦點還原至展開按鈕（透過 `labels.title`、`labels.expand` 與 `labels.collapse` 進行這些控制項的在地化）。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽以外的替代方案。受限鄰域只有在納入關聯及其所有端點時才會納進該關聯。UI 會明確回報被省略的關聯。大型圖譜在起始時會先顯示索引，讓使用者從中選擇要檢視的鄰域；該檢視中未顯示的邊線並不代表關聯不存在。請僅傳入經過授權的資料：此顯示預算並非存取控制、儲存限制或伺服器端分頁的替代品。預設格線為確定性的起始版面配置，而非因果排序。提供座標時，請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用同一層經量測的配置圖層。每一個有序出現的項目都會保留其完整文字與識別碼，包含重複參與者。Prism 會量測算繪後的標籤邊界框、將過長的角色名稱換行，並將方框配置於避開其他標籤與節點的位置。位置被推移的標籤會有虛線導引線連接至其自身路徑的中點。配置結果對量測到的幾何形狀而言是確定性的；這並不宣稱達到全域最小化版面，也不透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算配置。平移與縮放會對同一套世界幾何進行轉換。配合視窗大小（fit）控制項會將位於節點邊界外的標籤也納入範圍；後續的編輯會保留使用者目前的視埠。所有已納入的邊線都會保持掛載，因此視埠裁切（viewport culling）不會默默丟棄角色或改變其配置位置。`visibleBudget` 仍會限制納入的關聯投影（incidence projection）數量。選取一條線段即可檢視其關聯與完整的有序連接埠清單；可搜尋的索引則持續作為鍵盤替代操作方式。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

科學編輯器延伸了現有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供了現成的區塊編輯體驗；Lexical 提供了另一套編輯器狀態與外掛系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合規範。對於此工作負載而言，沒有任何一套方案會自動表現得更快。所選擇的路徑將 Prism 由宿主端擁有的 MUI 設計、Markdown 保留機制與科學算繪整合在單一規範之下。Tiptap 的[效能指南](https://tiptap.dev/docs/guides/performance)為交易訂閱與隔離式 React 算繪提供了參考依據。

React Flow 用於可檢視的互動式關聯圖表。其[效能指南](https://reactflow.dev/learn/advanced-use/performance)為穩定節點元件、記憶化（memoized）投影與受限檢視提供了設計依據。在量測實際規模後，像是 Cytoscape 或 Sigma 這類 Canvas 或 WebGL 算繪器仍然是宿主層級針對彙總概覽的可行選擇。目前的元件並非無限制的百萬節點畫布，也不是語意推論引擎。這兩個元件皆支援由應用程式擁有的標籤、資料、原則與擴充註冊表；兩者皆不依賴特定的領域後端。

Prism 研究編輯器是在開放的 Tiptap/ProseMirror 核心上獨立實作的介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格並非儲存格式，也不是證明模型。即時協作、持久的區塊識別碼、離線草稿、領域特定的語意指令以及證明檢查都需要明確的宿主端協定，並不隱含於區塊控制項之中。瀏覽器驗收測試套件涵蓋了實際拖曳、鍵盤移動、窄版深色版面、無障礙性以及精確的序列化原始碼快照。另一項獨立的 2000 區塊輸入測試樣本會記錄從 beforeinput 到動畫影格（animation frame）的耗時；這些屬於本機診斷量測數據，並非實地（field）INP 指標，也不代表最快編輯器的宣稱。

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專用的套件進入點匯入其元件。每個進入點在發佈的建置產物中都同時包含 JavaScript 與型別宣告，因此應用程式無須載入地圖或富文本編輯器，即可使用導覽、回饋與資料表格元件。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

下列元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

請使用 `@omnitron-dev/prism/core` 取得 `PrismProvider` 及其核心 Hook，使用 `@omnitron-dev/prism/layouts` 進行版面配置組合，使用 `@omnitron-dev/prism/state` 存取狀態存放區（store），並使用 `@omnitron-dev/prism/auth` 取得權限守衛。地圖與編輯器仍保留現有的明確子路徑，僅需在對應路由需要時才載入。根匯出桶（root barrel）仍維持相容性，但選擇性匯入可讓取用端更精確地控制相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊（Blocks）](./blocks.md) — 由元件組建而成的完整頁面複合體
- [版面配置（Layouts）](./layouts.md) — 外框結構元件
- [表單（Forms）](./forms.md) — `<Field>` 與結構描述驅動的表單
- [Hooks 目錄](./hooks-catalog.md) — 超過 25 個 React Hook
- [佈景主題（Theme）](./theme.md) — 色彩、排版與深色模式
