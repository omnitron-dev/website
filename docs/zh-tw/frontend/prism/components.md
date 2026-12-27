---
sidebar_position: 2
id: "zh-tw/frontend/prism/components"
slug: "/zh-tw/docs/frontend/prism/components"
title: "元件目錄"
description: "Prism 中各個小工具的逐元件參考文件。"
locale: "zh-tw"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# 元件目錄 {#components-catalog}

選擇一個任務、試用範例並開啟 **Source code** 來檢視 TypeScript 程式碼。
即使停用 JavaScript，此參考文件仍可存取。

| 任務 | 前往 |
| --- | --- |
| 說明錯誤或顯示進度 | [狀態與回饋](#status--feedback) |
| 提供重新載入而不遺失草稿 | [更新通知](#update-notices) |
| 呈現資料紀錄 | [資料顯示](#data-display) |
| 在畫面之間切換 | [導覽](#navigation) |
| 收集輸入 | [表單](#input--form) |
| 編排頁面配置 | [版面配置工具](#layout--utility) 或 [頁面配置](./layouts.md) |
| 組裝文件工作區 | [文件版面配置](#doclayout) 或 [研究工作區](./research.md) |

若需要完整的畫面區塊，請使用 [區塊](./blocks.md)。
整合元件前，請先確認 [匯入方式](#per-component-subpaths) 與 [鍵盤操作行為](#accessibility--across-the-catalog)。

## 狀態與回饋 {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

此範例最初處於有效狀態。選取 **Show validation error** 來檢視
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

| 屬性 | 類型 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | 決定圖示與顏色 |
| `title` | `ReactNode` | — | 粗體開頭標題列 |
| `onClose` | `() => void` | — | 繪製關閉按鈕 |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | 視覺權重 |
| `icon` | `ReactNode \| false` | （衍生決定） | 覆寫圖示（或傳入 `false` 以隱藏） |
| `closable` | `boolean` | `false` | 顯示關閉按鈕 |

**`<FormAlert>`** 是呈現**行內**表單錯誤的標準介面——toast／snackbar 僅保留給暫時性的背景事件使用。它預設為 `severity="error"`；請將訊息作為 **children** 傳入（沒有 `error` 屬性）。可搭配 `react-hook-form` 使用：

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

當新的建置版本送達時，保持編輯器處於掛載狀態。每個應用程式建立一個監視器，並將其通知繪製在路由器上方。讀取器由您的應用程式提供。在此範例中，伺服器會在 `/build.json` 發布 `{ "version": "…" }`，且 HTML 包含對應的 `<meta name="build">`。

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

上述讀取器僅比對建置 ID。進行維護時，請使用受信任的狀態端點來明確授權或結束暫停（hold）。在啟用阻斷式回應前，請先決定如何顯示每個狀態。

| 快照（Snapshot） | 使用者看到的內容 | 變更時機 |
| --- | --- | --- |
| `current` | 無通知 | 在第一次讀取前，同時也是初始伺服器快照。 |
| `scheduled` | 非阻斷式公告 | 可選的 `checkAt`（以 epoch 毫秒表示）會要求再次讀取。到達該時間點並不會啟動暫停。 |
| `holding` | 帶有必填 `title` 的互動視窗 | 經過驗證的狀態，或在經過驗證的維護拒絕後呼叫 `updates.hold(data)`。 |
| `unconfirmed` | 阻斷式通知保持開啟 | 在暫停期間讀取失敗或失去連線。應提供 `updates.refresh()`。 |
| `available` / `load-error` | 帶有您所提供操作的非阻斷式通知 | 偵測到不同的建置版本或發生 Vite 預載錯誤。單憑資源錯誤無法證明有更新。 |

`useUpdateMonitor` 會隨著其元件啟動並釋放觀察者。預設輪詢間隔在一般情況下為 60 秒，處於阻斷狀態時為 5 秒。讀取會在 5 秒後逾時。隱藏或離線的分頁會停止輪詢，並在恢復時重新檢查。單憑讀取失敗無法清除暫停狀態。請讓表單在互動視窗後方保持掛載。按下 Escape 鍵或點擊背景遮罩無法關閉該視窗。監視器絕不會重新載入分頁或重試使用者操作。
請參閱 [Console 如何處理失敗的路由](../../omnitron/console.md#publishing-console-updates)。

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="zh-tw" />

暫時性的全域通知。由 `<PrismProvider>` 單次掛載；可從任何地方觸發：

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

| 屬性 | 類型 | 預設值 |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number`（毫秒） | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` 亦提供 `success` / `error` / `warning` /
`info` / `close` 捷徑方法。最大堆疊數量可在
provider 層級進行設定（`maxSnackbars`）。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="zh-tw" />

`<ConfirmDialog>` 是受控元件——請傳遞 `open` /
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

`onConfirm` 可以是非同步函式——傳入 `loading` 可在解析期間
顯示旋轉載入指示器。此外亦匯出了 `<DeleteDialog>` 預設變體。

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

整合 Prism 主題的標準 MUI 工具提示。請包裹
單一子元素（不可為 fragment）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="zh-tw" />

全視埠載入條——典型用途為作為 Suspense fallback：

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

傳入 `portal` 可透過 portal 繪製，或透過 `slots.progress` / `slotProps.progress`
覆寫進度指示器。另外亦匯出了 `SplashScreen`（品牌全螢幕載入畫面）與
`Spinner`（行內載入指示器）。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="zh-tw" />

資料載入期間顯示的動態骨架佔位符。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` 封裝了 MUI 的 Skeleton（`variant`：`text` /
`circular` / `rectangular`）。若需要複合式佔位符，請使用
專用的 `<CardSkeleton>` 與 `<TableSkeleton>` 匯出元件。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="zh-tw" />

友善的空狀態卡片。請在每個可能為空的清單中使用。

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
具名插圖）。`icon` 會繪製在圓形彩色外框中；
`illustration` 則會原樣繪製。`SearchEmptyContent` 與
`LoadingEmptyContent` 為預設變體。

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

用於捕捉同步繪製錯誤。無法捕捉非同步或事件處理常式的
錯誤——這類錯誤會交由全域 window 錯誤處理常式處理。
省略 `fallback` 即可使用內建的錯誤畫面（在開發模式下會包含
堆疊詳細資訊）。

請將路由邊界放置在 outlet 周圍，並將需要持續保留的編輯器
放在邊界之外。若新的 `resetKeys` 值導致失敗，邊界會
顯示一次 fallback。之後鍵值再度變更時，則會重設已顯示的
fallback。這可避免在同一次更新期間重試失敗的路由。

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

提供線性與圓形變體，並支援確定（determinate）與不確定（indeterminate）
模式。（沒有單一的 `<Progress>` 匯出——請選用
對應的特定元件。）

`CountdownRing` 會倒數至一個**截止時間**（`Date` 或 ISO
字串），而非計算持續時間：它能在元件重新掛載與分頁退至背景後
維持準確，而單純的持續時間計時器在這兩種情況下都會出錯。
`totalMs` 僅作為已填滿比例的分母——省略該屬性時，圓環會從
全滿狀態開始。當剩餘時間低於 `warningThresholdMs` 時會切換為
`warningColor`，超過截止時間後則切換為 `expiredColor`。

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

`StatCard` 接收 `label` 與 `value`（兩者皆為必填），以及 `change`（百分比，會連同方向一併呈現）、`icon`、`color`、`subtitle` 和 `loading`。它繼承自 `Omit<CardProps, 'children'>`，因此 `title` 雖然也是繼承自 `Card` 的有效屬性，但它代表的是*卡片標頭（card header）*，而非統計數據。若只對區塊傳入 `title` 和 `total`，畫面會呈現一個標頭加上下方空白的統計數值，這也是為什麼誤用這組屬性時乍看之下不會顯得完全壞掉的原因。

| 屬性 | 型別 | 預設值 | 備註 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覺權重 |
| `title` | `ReactNode` | — | 卡片標頭標題 |
| `subheader` | `ReactNode` | — | 卡片標頭副標題 |
| `headerAction` | `ReactNode` | — | 右上角標頭插槽 |
| `actions` | `ReactNode` | — | 頁尾操作列 |
| `disablePadding` | `boolean` | `false` | 移除內容內距 |

Card 擴充自 MUI 的 `Card`，因此 MUI 的屬性（`onClick`、`elevation`、`sx` 等）皆可直接透傳。同時也有匯出 `CardSection` 與 `StatCard`。卡片通常會排列在 `<Grid>` 中——`<Card>` 本身並不負責版面配置。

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
| `src` | `string` | — | 圖片 URL；若無則退回顯示姓名縮寫 |
| `name` | `string` | — | 用於姓名縮寫與替代文字（alt text） |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | 狀態指示點 |
| `badge` | `ReactNode` | — | 角落徽章（例如數量） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

退回顯示的樣式是**具決定性的**——相同的名稱永遠會產生相同的顏色與姓名縮寫，因此即使沒有大頭照，也能從視覺上辨識使用者。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="zh-tw" />

`<Badge>` 封裝了 MUI 的 Badge（請使用 `badgeContent` / `variant="dot"`）。若要顯示計數疊加層，使用 `<CountBadge>` 輔助元件（搭配 `count` / `max`）會更順手；`<StatusDot>` 則可呈現獨立的狀態點：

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

`max` 會設定顯示數值的上限並加上 `+` 後綴（`99+`）；`variant="dot"` 則會顯示不帶數字的色點。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="zh-tw" />

底層表格元件。對於大多數應用程式中的表格，建議優先使用 [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) 或 `<AdminDataTable>`（由 `components/admin-filters` 重新匯出），它們額外提供篩選、排序、分頁與列操作功能。

`<Table>` 採用設定驅動（config-driven）設計——只需傳入 `columns` + `data`（它不是 MUI 風格的 `<TableRow>` / `<TableCell>` 組合寫法）：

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

從 Prism 0.4.13 開始，請在用於識別每筆資料的欄位上設定 `rowHeader: true`。該欄位的儲存格會成為原生的列標題（row header），讓螢幕閱讀器在朗讀其他欄位的數值時，也能辨識對應的資料筆數。
此元件亦支援 `selectable`、`sortable`、`paginated` 與 `loading` 屬性（請參閱 `TableProps`）。`Table` 與 `AdminDataTable` 皆使用具備邊界且可透過鍵盤聚焦的 `TableViewport`，並搭配可進行在地化翻譯的 `scrollLabel`。分頁控制項會保留在捲動區域之外，並依據容器寬度自動調整；`maxHeight` 則用來限制資料列的顯示高度。固定標頭（sticky header）的儲存格會使用不透明的主題表面背景。設定了 `onRowClick` 的資料列，在該列本身獲得焦點時可透過 Enter 與空白鍵（Space）觸發；而來自巢狀控制項的鍵盤事件則會保留其原始行為。

請使用 `TableColumn.minWidth` 或表格的 `sx` 屬性來確保欄位寬度易於閱讀。`AdminDataTable` 支援為整個表格設定 `minWidth`，以及為個別欄位設定 `ColumnDef.minWidth`。若使用自行組合的 MUI 表格，可直接重複使用相同的檢視區域元件：

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

請將分頁元件置於 `TableViewport` 外部。它僅提供捲動區域，不負責列資料、排序或第二套分頁實作。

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

`useChart` 會將您的覆寫設定合併至 Prism 主題的預設值（包含色彩、格線、工具提示、字型）。請務必透過它來設定，而非直接傳入原始 ApexCharts 選項——這樣才能維持主題的一致性。

獨立的 `components/chart` 進入點可避免將圖表套件打包進應用程式的主元件 barrel 檔案中。繪圖函式庫會採用延遲載入（lazy loading）。設定數值高度可在載入期間預留圖表空間；該封裝容器亦可在 flex/grid 工作區中彈性縮小。工具提示（tooltips）與圖例（legends）會繼承目前啟用的主題，包含自訂的 CSS 變數前綴。即使呼叫端啟用了動畫，`prefers-reduced-motion` 仍會停用所有動畫效果。

針對維運類型的時間序列圖表，請使用直線、明確標示單位以及本地/UTC 時間標籤。使用 `{ x, y: null }` 代表缺失的取樣點；切勿以零值替代或將長段空白直接連線。請提供無障礙名稱（`role="img"`、`aria-label`），並在精確數值相當重要時提供表格形式的替代方案。選取控制項應為置於圖表圖片外部的一般可鍵盤操作按鈕。`ChartLegends` 會自動將過長的標籤換行。

支援的 `type` 值包含：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（沒有 `column` 型別——請改用 `bar`。）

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

請透過 `useLightbox` 來驅動開啟狀態與索引位置，接著將 `getLightboxProps()` 展開傳入 `<Lightbox>`（它接收一個 `slides` 陣列）。此元件沒有 `controller` 屬性：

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

支援鍵盤導覽（方向鍵、Esc 鍵）、縮放控制、縮圖、計數器，以及選用的下載／分享按鈕。

### 地圖選點器 {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="zh-tw" />

在本機 GeoJSON 圖層上選取一個點位、平移地圖或清除選取。此範例會搭配內建打包的地圖 worker 與其專屬資料一同執行。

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

額外提供：透過 `ratio` 建立長寬比容器（避免版面配置位移）、錯誤時的備援顯示（`fallbackSrc` URL 或 `fallback` ReactNode）、預設啟用延遲載入（可透過 `disableLazy` 停用），以及選用的載入中 `placeholder`。（屬性名稱為 `ratio`——而非 `aspectRatio`。）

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

每個標籤皆為 `{ id, name, slug, postCount, … }` 結構；標籤雲會依據 `postCount` 的比例調整標籤大小。設定 `variant="list"` 則會改為呈現排序清單。`onTagClick` 會接收到完整的標籤物件。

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
| `heading` | `string` | — | 顯示在麵包屑上方的頁面標題 |
| `activeLast` | `boolean` | `false` | 保持最後一個麵包屑項目可點擊 |
| `backHref` | `string` | — | 在標題前顯示返回箭頭 |
| `action` | `ReactNode` | — | 右側操作插槽 |
| `linkComponent` | `ElementType` | — | 用於用戶端導覽的路由器 `Link` |

傳入 `linkComponent`（例如 react-router 的 `Link`）以維持麵包屑連結的用戶端導覽。為上層項目提供實際的目的地，並讓目前頁面不帶 `href`。目前頁面會透過 `aria-current="page"` 宣告。本網站已包含 Prism 修正，可在水合完成前讓兩個層級在目前主題下皆保持清晰可讀。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="zh-tw" />

下拉式選單。可搭配 `<IconButton>` 或任何觸發元件使用：

`<Menu>` 採用設定驅動設計 — 傳入 `items`（`MenuItemDef[]`），並透過 `useMenu` hook 控制開啟與錨點狀態。沒有 `<MenuItem>` / `<MenuDivider>` 子元件：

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
另外也匯出了用於右鍵選單的 `<ContextMenu>` 變體。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="zh-tw" />

適用於多層級深層導覽網站的多欄式下拉選單。它採用設定驅動設計 — 傳入 `data` 陣列（沒有 `<MegaMenuColumn>` 子元件）。可使用 `MegaMenu`（自動），或明確指定 `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` 變體：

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

側邊欄導覽建構器。`<DashboardLayout>` 內部即使用此元件；您也可以獨立使用它：

由 `data` 屬性驅動 — 一個區段陣列，每個區段包含選填的 `subheader` 與 `items` 陣列（啟用狀態會自動從路由器推導）：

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

頁面頂端的載入進度條 — 在路由切換期間顯示。將來自路由器的目前 `pathname`（以及選填的 `search`）傳入；當這些值變更時進度條即會完成：

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（預設 100ms）可避免在快速切換時閃爍。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="zh-tw" />

`<Stepper>` 採用設定驅動設計 — 傳入 `steps` 陣列（沒有獨立的 `<Step>` 元件）：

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

預設為水平排列；若要使用側邊步驟條，請傳入 `orientation="vertical"`。`StepperActions` + `useStepper` 負責處理下一步／上一步／重設的連動邏輯。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="zh-tw" />

沒有獨立的 `<Tab>` 元件。您可以傳入包含 `{ value, label, content }` 的 `tabs` 陣列，或是組合 `<TabPanel>` 子元件 — `<Tabs>` 會根據每個面板的 `value` / `label` 建立分頁列並算繪目前啟用的面板。`onChange` 會直接接收新的值。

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

當您需要在元件外部管理目前選取的值時，`useTabs` hook 可代為處理狀態。

非受控分頁會選取一個已啟用的項目。如果所有項目皆已停用，則不會有作用中的面板。對於唯讀預覽或等待水合的檢視，請將選取項目維持在受控的 `value` 與 `onChange` 狀態中。當 `disabled` 阻止輸入時，已選取的內容仍可閱讀；之後重新啟用分頁時也會保留該選取狀態。

若要讓個別分頁可關閉，請在每個項目上設定 `closable: true` 並提供 `onClose(value)`。關閉圖示是該分頁的一部分，當分頁取得焦點時按下 **Delete** 鍵也會要求關閉。點擊關閉不會選取未啟用的分頁。`closeDisabled` 會暫停關閉功能，同時保留選取功能；`closeLabel` 則提供本地化的無障礙名稱。相同的選項也適用於 `TabPanel` 子元件。關閉僅為一項請求：呼叫端需自行負責確認與移除作業，以及在受控模式下管理選取狀態。移除後焦點會移至下一個可用分頁；若關閉的是最後一個分頁，則移至前一個分頁。當所有分頁都被移除時，呼叫端應將焦點移至建立控制項或其他符合邏輯的下一步操作。預設的分頁仍維持不可關閉。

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

將內容包裹在 `<ScrollSpyProvider>` 中，使用 `<ScrollSpySection id="…">` 標記每個追蹤區域，並從 `useScrollSpy()` hook 讀取可視區域內的區段（`activeId`）來驅動您自己的導覽列。沒有一體成型的 `<ScrollSpy items={…}>` 導覽小工具：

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

透過 `activeId` 追蹤目前位於可視區域中的區段。用於文件頁面。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="zh-tw" />

每當路由變更時將視窗捲動回頂端 — 傳入來自路由器的目前 `pathname`：

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（此元件會在導覽時重設捲動位置 — 它並非浮動的「回到頂端」按鈕。若需要該功能，請參閱 `useBackToTop` hook。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="zh-tw" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

跨瀏覽器的原生捲動列樣式設定。在精確指標裝置上，捲動軸滑塊在閒置時為透明，並在容器懸停或內部獲得鍵盤焦點時顯示。顯示與否不會改變捲動視埠的大小。觸控輸入與強制色彩模式會保留原生控制項的可發現性。

`autoHide` 預設為 `true`；設定 `autoHide={false}` 可讓滑塊持續顯示。`hideScrollbar` 仍會明確隱藏捲動列，同時保留捲動功能。共用的 CSS 基準樣式會為巢狀溢出區域提供相同的行為。

## 輸入與表單 {#input--form}

### `Field`（命名空間：`Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="zh-tw" />

`Field` 是整合了 react-hook-form 的輸入元件**命名空間**——您使用的是 `<Field.Text>`、`<Field.Select>`、`<Field.Number>` 等元件，而非單一的多型 `<Field>` 元素。每個欄位會依 `name` 從外層的 react-hook-form `FormProvider` 讀取狀態：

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

每個文字欄位皆擴充自 MUI 的 `TextField` props，並額外包含：

| Prop | 型別 | 備註 |
| ---- | ---- | ----- |
| `name` | `string` | 對應至 react-hook-form 欄位（必填） |
| `rules` | `RegisterOptions` | 個別欄位的 react-hook-form 驗證規則 |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | 繼承自 MUI `TextField` |

當您使用 [`<SchemaProvider>`](./forms.md) 包裹表單時，Zod schema 訊息會自動傳遞至各欄位（支援 i18n）；可透過 `rules` 針對個別欄位進行覆寫。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="zh-tw" />

小型的狀態或分類標籤元件（並非 HTML 表單的 `<label>`）。搭配 `color` 與 `variant` 用於狀態膠囊標籤；`StatusLabel` 與 `BooleanLabel` 為內建預設元件：

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

獨立進入點為 `@omnitron-dev/prism/components/label`。樣式變體包含 `soft`（預設）、`filled`、`outlined` 與 `inverted`。彩色的 soft 標籤會將其半透明填色與佈景主題的 paper 表面合成後再計算對比度，而非僅與 paper 顏色本身比較。系統會選取對比度至少達 4.5:1 的色調以確保小字可讀性，必要時會使用 Prism 的延伸色階。這同時也處理了深色模式下反轉色調角色的預設樣式。`inverted` 標籤則以其白色表面進行對比計算。

顏色仍綁定至佈景主題的 CSS 變數與自訂前綴。若純 MUI 調色盤沒有合適的色調，或是僅能由瀏覽器解析的品牌色，則會退回使用語意文字色。可透過 `sx` 覆寫外觀呈現；變更表面色或文字顏色時，請確認最終的對比度。除了顏色外請同時保留文字狀態標示，並在縮放的視覺化圖表中維持清晰可讀的文字大小。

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

當 `debounce > 0` 時，`onChange` 會在使用者停止輸入後的指定毫秒數觸發（接收原始字串）——省去在每個呼叫處手動串接 `useDebouncedValue` 的麻煩。元件內建清除按鈕。`aria-label` 可獨立於 placeholder 為輸入框命名；`clearTooltip` 則為清除按鈕設定提示名稱。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="zh-tw" />

`<DateRangePicker>` 是由 `useDateRangePicker` hook 驅動的對話方塊——將該 hook 的回傳值展開傳入即可（日期為 Day.js 值）：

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

`variant` 可設為 `'input'`（預設）或 `'calendar'`；傳入 `translations` 可將對話方塊本地化。模組亦匯出了 `<DateRangeInput>`（雙欄位的行內輸入形式）。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="zh-tw" />

用於「時間長度」輸入（如 TTL、逾時設定）。其值為**以秒為單位**的持續時間（`null` 代表永久／無期限）：

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` 會接收 `number | null`（秒）。傳入 `labels` 可將時間單位字串本地化。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="zh-tw" />

附帶國旗與搜尋功能的 ISO 3166 國家／地區下拉選單。此元件**不含任何靜態資源**——使用端需自行提供 `options` 清單（並可選擇性提供 `getFlagSrc` 解析函式）；Prism 不會打包任何國家資料：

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

基於 TipTap 的富文本編輯器與唯讀轉譯器。`toolbar` prop 接受**預設組態**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）或明確的 `{ items: [...] }` 設定物件——而非單純的陣列：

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

變更會在編輯器交易（transaction）發生時同步傳遞；請在宿主端針對耗時的持久化儲存或預覽進行防抖處理，而非針對權威草稿本身。

儲存格式為 TipTap 的 JSON 文件——可在編輯與檢視模式間攜帶、易於建立全文檢索索引，且比原始 HTML 更安全。（轉譯器的匯出名稱為 `TipTapRenderer`——請注意大寫的 T。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="zh-tw" />

請使用專屬的進入點來顯示已儲存的 TipTap 文件、Markdown 或 HTML。若內容包含語法突顯的程式碼，請在應用程式進入點匯入一次樣式表。轉譯器會根據接收到的內容自動選擇格式。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props：`content`、`compact`、`className`、`sx`、`markdownComponents` 與 `routerLinkComponent`（傳入整合路由器的 `Link`，即可讓內部連結維持在用戶端導覽）。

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

每個動作物件格式為 `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`。支援依標題與關鍵字進行模糊比對；可使用方向鍵與 Enter 操作，按 Esc 關閉。若需受控模式，請傳入 `open` / `onOpenChange`。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="zh-tw" />

位於管理表格上方的篩選工具列——支援 `search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` 篩選類型。狀態採集中式管理：宣告 `filters`（型別為 `FilterConfig[]`）、維護單一 `values` 物件，並透過一個 `onChange` 統一更新：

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

每個篩選項目格式為 `{ key, type, label, options?, … }`。此模組亦為管理表格介面匯出了 `AdminDataTable`、`StatusChip` 與 `AmountCell`。（並未匯出 `<AdminFilters>`，亦無內建另存為檢視功能。）控制項會在可用寬度內自動換行。`search` 篩選器會自動伸展以利用剩餘空間；選擇與範圍控制項則會在溢位前先行收縮。每個工具列請只使用一個防抖搜尋欄位。

日期範圍會儲存 `<key>From` 與 `<key>To`；數值範圍則會儲存 `<key>Min` 與 `<key>Max`。更新日期範圍時會在單次 `onChange` 中同時發出起訖兩端的值，並保留其他篩選值。部分填寫的範圍（包含數值 0）亦視為已啟用狀態並可重設。`onReset` 可讓宿主端還原其自訂預設值。

## 佈局與公用元件 {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="zh-tw" />

側邊面板——支援左、右、上、下四個方向：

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

左右停靠時請使用 `width`，上下停靠時請使用 `height`（無預設的 `size` prop）。可透過 `variant` prop 設定變體：
- `temporary`（預設）——覆蓋於內容上方，點擊背景遮罩即關閉
- `persistent`——推動內容區域
- `permanent`——永遠顯示

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="zh-tw" />

垂直堆疊的內容包裝元件（具備一致的區段 `gap`，並支援選用的 `fill`）。它**不會**轉譯標題／麵包屑頁首——請自行在其上方組合 `<Breadcrumbs>` 與標題，或搭配佈局元件使用。麵包屑請使用獨立的 `<Breadcrumbs>` 元件（見上文）：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="zh-tw" />

使用 `DocSidebar` 呈現頁面目錄，並使用 `DocSectionNav` 呈現目前頁面內的標題導覽。請為每個頁面指定穩定的 ID 與 `href`，以便在新分頁中開啟。將目前頁面的 ID 傳入 `activeId`。若某個章節僅用於將主題分組，請提供其 `children` 並省略 `href`。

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

#### 在啟用前還原目前頁面的捲動位置 {#sidebar-position}

在靜態 Lumen 佈局中，`DocSidebar` 會自動註冊目前頁面的初始化程式。自訂索引也可使用相同的行為。請將其根節點置於可捲動的 `nav` 或 `aside` **內部**，並在伺服器端與用戶端使用穩定的標題與第一個項目 ID。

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

Lumen 會為每份文件收集一個初始化程式。它會尊重鍵盤焦點、側邊欄內的片段目標（fragment targets）以及讀者的手動捲動位置。若無收集轉譯器或功能停用時，伺服器 hook 會回傳空物件。即使停用指令碼，目前連結仍會維持標記並可正常使用。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="zh-tw" />

`<Accordion>` 採設定驅動——傳入 `items` 陣列即可（沒有 `<Accordion.Item>` 子元件）。預設為單一展開；傳入 `multiple` 可允許同時展開多個面板：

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

項目格式為 `{ id, title, subtitle?, content, icon?, disabled? }`。模組亦匯出了便捷包裝元件 `<SimpleAccordion>`。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="zh-tw" />

`animate` 模組匯出了 `AnimateBorder`（帶有動態漸層邊框的 `Box`）以及 `MotionLazy`（延遲載入 framer-motion 功能的提供者；並無通用的 `<Animate type="fade-up">` 進場包裝元件）：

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

內嵌 SVG 並透過 CSS 遮罩（mask）套用顏色（預設使用 `currentColor`——可傳入任何 CSS 顏色，例如透過 `sx` 傳入佈景主題 token）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

讓您無需為每種顏色匯出獨立圖示複本，即可輕鬆著色。

### 設定抽屜 — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="zh-tw" />

應用程式內建設定抽屜（佈景主題模式、佈局、色彩預設組）。請以 `<SettingsProvider>` 包裹應用程式、掛載一次 `<SettingsDrawer>`，並透過 `useSettingsDrawer` hook 開啟它——並無具備 `open`/`onClose` props 的單一 `<Settings>` 元件：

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

狀態由 Prism 設定 store（來自 `@omnitron-dev/prism/state` 的 `useSettingsStore`）提供支援——並持久化儲存至 localStorage。

### 更新日誌 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="zh-tw" />

轉譯變更動態消息（並無單一 `<Changelog>` 元件——請在 `<ChangelogTimeline>` 中組合 `<ChangelogEntry>` 子元件）：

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

- **焦點管理** — 在強制回應視窗／抽屜中使用 `useFocusTrap`，關閉時使用 `useReturnFocus`。
- **鍵盤導覽** — 針對選單、分頁、步驟器、指令面板與燈箱提供完整的鍵盤支援。
- **ARIA 角色** — 正確設定 `role` / `aria-*` 屬性。
- **螢幕閱讀器文字** — 針對純圖示按鈕與狀態指示器使用 `<VisuallyHidden>`。
- **減少動態效果** — 動畫皆遵循 `prefers-reduced-motion` 設定。

按鈕／輸入框／選擇器皆繼承 MUI v9 的無障礙基礎，開箱即符合 WCAG 2.1 AA 標準。

## Refs（React 19） {#refs-react-19}

每個 prism 元件皆透過標準 `ref` prop 公開其底層 DOM 元素。React 19 會直接透過 props 傳遞 `ref`——**沒有需要穿透的 `forwardRef` 包裝層**，使用端的呼叫處也不需要 `React.forwardRef`。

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

公開命令式控制代碼（imperative handle）的元件會在其 props 介面上透過 `ref?: Ref<HandleType>` 欄位附加該控制代碼型別——呼叫端的使用體驗完全一致，且使用端無需繁瑣的 `useImperativeHandle` 樣板程式碼。

## MUI v9 插槽屬性 {#mui-v9-slot-props}

針對帶有插槽（slot）的元件（`<TextField>`、`<Select>`、`<Autocomplete>` 等），Prism 重新匯出了 MUI v9 的 `slotProps` API。
舊版的 `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 寫法為了向後相容仍可運作，但在 MUI v9 開發模式下會發出棄用警告——請在修改到各個使用端時，遷移至 `slotProps={{ input: { … } }}` 等寫法。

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

相同的遷移也適用於 Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`），以及 Autocomplete（`componentsProps` → `slotProps`）。

## 元件匯入 {#per-component-subpaths}

以下控制項請使用元件統一匯出入口（barrel）。[套件索引](../../reference/api-index.mdx)列出了較大型功能（例如地圖與研究編輯器）的專用進入點。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## 其他匯出項目 {#also-exported}

以下項目從 `@omnitron-dev/prism/components` 匯出，但先前尚未在此處收錄。此處直接列出其真實簽章而非虛構範例——先前缺少的僅是說明它們的存在。

### 清單與版面配置 {#lists-and-layout}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | 基於 `@tanstack/react-virtual` 的視窗化（windowed）清單。會在資料列掛載時進行量測，因此**支援可變高度**，且單一資料列展開時不會破壞捲動行為。`getKey` 必須保持穩定——它是重新排序時仍能保留狀態的關鍵。當父層未限制高度時（例如在 Dialog 內），請設定 `maxHeight` |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 將每個直接子元素包裹在格線（grid）儲存格中 |
| `ContentRoot` | styled `div` | 內容轉譯器繪製內容時所使用的排版容器 |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | 支援選用精簡側邊欄（compact rail）的[文件導覽](#doclayout) |

### 內容 {#content}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | 內容頁面所使用的 Markdown 轉譯器 |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | 從表情符號集中取出單一 emoji，無須載入選擇器的完整資料集 |
| `FlagIcon` | `{ code, … }` | 國旗圖示，供 `Field.CountrySelect` 使用 |
| `ImageWithDefault` | `(props: ImageProps)` | 當圖片來源載入失敗時會回退顯示圖示的 `<Image>` |

### 回饋與覆蓋層 {#feedback-and-overlays}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | 置於內容流中而非頁面邊緣的提示訊息。關於表單錯誤處理，請參閱[表單](./forms.md)中的原則 |
| `SimpleSnackbar` | `{ … }` | 不依賴 provider 的 Snackbar——適用於上層沒有 `<PrismProvider>` 的介面 |
| `CustomPopover` | `{ … }` | 專為 `usePopover()` 設計的彈出視窗（popover） |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | 帶有溢出數量顯示的重疊頭像群組 |

### 圖表 {#charts}

| 元件 | 簽章 | 說明 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | 圖例列，可獨立於圖表之外使用 |
| `ChartLoading` | `{ sx, className, type }` | 圖表形狀的骨架載入畫面（skeleton） |

### 導覽內部元件 {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal` 與 `NavSectionMini` 是主要的導覽 API，已於上方說明。組裝出這些元件的基礎組件——`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`——也一併匯出，讓專案能建構四種預設樣式所未涵蓋的導覽結構。僅在有此需求時才使用這些底層組件；預設元件已內建完整的無障礙存取行為。

### 其他頁面 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker` 與 `MapCoverageLayer` 另有專屬頁面說明：[地圖](./maps.md)。`Field.*` 輸入元件則收錄於[表單](./forms.md)。

## 研究文件 {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="zh-tw" />

`@omnitron-dev/prism/components/research` 新增了一條保留原始碼的 Markdown → 強型別文件 → React 處理路徑。請匯入一次 `@omnitron-dev/prism/components/research/styles.css`。它支援 GFM、穩定的 Unicode 標題錨點、提示框（admonitions）、分頁標籤、KaTeX 與嚴格模式的 Mermaid 圖表。`parseResearchMarkdown(source, documentId)` 會回傳文件樹、標題大綱與診斷資訊；節點屬性則保留了原始碼位置。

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

使用 `$...$` / `$$...$$` 表示數學式，使用 `mermaid` 程式碼區塊表示圖表，並使用包含 `{"type":"quantity","version":1,"props":{"value":3}}` 的 `prism` 程式碼區塊來表示已註冊的小工具。`:::note`、`:::warning` 以及內含巢狀 `:::tab{label="..."}` 的 `:::tabs` 均採用指令語法。自訂小工具是屬於主應用程式（host）的一般 React 元件，並附有明確的版本化屬性驗證。原始文件無法匯入 JavaScript、註冊元件或授予權限。註冊表隸屬於每份個別文件，而非整個程序層級的全域狀態。`TipTapRenderer` 亦公開了 `nodeRenderers` 與 `inheritRegisteredNodes`；預設情況下仍支援既有的全域註冊，而 `ResearchDocument` 則會停用繼承。

原始 HTML 與不支援的語法結構會保持靜態不執行，並附帶原始碼診斷資訊。不支援的圖表引擎會保留其原始碼；Pintora 不會被解譯為 Mermaid。TeX 會在停用信任模式（trust）並套用展開與大小限制的情況下執行。Mermaid 原始碼無法變更算繪器組態；算繪後的 SVG 會經過淨化處理並顯示為獨立的 SVG 圖片，在保留版面配置樣式的同時，不會將文件控制的 CSS 插入頁面中。互動元素與連結會被移除；瀏覽器的圖片邊界會停用腳本執行與外部資源載入。佈景主題變更會循序處理。原始碼、AST、區塊與邊線的上限只會限制可接受的輸入規模，**而非執行時間**：Mermaid 會在瀏覽器的主執行緒上執行。由主應用程式擁有的小工具必須各自遵守主應用程式的無障礙、資源、網路與權限政策。此算繪器僅提供畫面呈現功能，不負責證明檢查或 Noesis 語意處理。不可變的版本識別、摘要驗證、授權與發布均由主應用程式負責管理。未知或失敗的區塊會保留原始碼，而不會偽裝成已通過驗證。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="zh-tw" />

一個以區塊為導向的科學編輯器，使用 Tiptap/ProseMirror 實作，並採用與 `ResearchDocument` 相同的 Markdown、數學式、圖表與小工具契約。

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

`initialSource` 的設計本意僅作為初始值，而非每次按鍵都會同步的受控字串。當載入另一個修訂版本或明確解決衝突時，請替換 React 的 `key`。`onChange` 會同步接收不可變的 `ResearchSnapshot`（包含 `format`、`blocks`、`getSource()`）；儲存作業不需等待防抖（debounce）更新完成。請持久化儲存回傳的 Markdown，而非內部的 ProseMirror JSON。修訂版本、授權、儲存請求、衝突處理與協作功能均由主應用程式負責。

| 屬性 | 用途 |
| ---- | ------- |
| `initialSource` | 初始 Markdown。未變更的區塊會保留原始的原始碼。 |
| `onChange` | 異動快照；請將最新的快照保存在 ref 中，以避免重新算繪整個應用程式。 |
| `ref` | 提供 `getSnapshot()` 與 `focus()` 方法。 |
| `readOnly` | 同時鎖定控制項與可編輯區域。 |
| `maxSourceLength` | 以 UTF-16 編碼單元計算的原始碼長度上限，受限於研究文件剖析器的全域上限。 |
| `labels`, `previewLabels` | 編輯器控制項與共用的科學預覽標籤文字。 |
| `widgets` | 明確且限定作用域的 `ResearchWidgets` 註冊表。 |
| `insertions` | 由主應用程式額外提供的 `{ id, label, source, keywords? }` 區塊範本配方。 |
| `blockControls` | 顯示單一情境式區塊側邊操作列（預設為 `true`）。隱藏時仍可使用鍵盤快捷鍵。 |
| `className`, `sx` | 相容於佈景主題的外觀呈現自訂項目。 |

在空白段落中輸入 `/` 即可開啟插入面板。標題、清單、待辦清單、程式碼、行內方程式與純 GFM 表格皆具備可編輯的結構。區塊方程式、圖表、已註冊的小工具與不支援的語法，則會以不可分割的原子區塊保留原始碼，並提供科學預覽與原始碼對話框。情境式側邊操作列會在滑鼠游標停留或選取的區塊旁提供插入功能與區塊選單。拖曳握把即可重新排序；在觸控裝置上則可使用選單操作。不需使用指標裝置，透過 Ctrl/Command + Alt + 上/下方向鍵即可移動目前區塊。這三種操作路徑共用基於識別碼的 ProseMirror 異動（transactions），會拒絕過期的識別碼，並在移動段落後保留其中的游標位置。每個獨立的區塊操作都是獨立的復原（undo）步驟，與相鄰的輸入打字記錄分開。`blockMenu` 與 `dragBlock` 標籤皆可進行在地化設定。整份文件只會掛載一個側邊操作列；科學內容不會被複製到第二個可編輯的 DOM 樹中。整份文件與區塊原始碼的編輯皆為明確的操作。切換為 `readOnly` 時會關閉開啟中的編輯對話框，並鎖定異動指令。不支援的表格跨欄與超出預算上限的操作會被拒絕，而不會默默地被攤平或截斷。

未觸動的區塊會保留原本的換行符號與語法。經過編輯且受支援的區塊則會以 Markdown 跳脫字元進行序列化。這**並不**保證每次編輯後都能精確保留每一個位元組：透過 HTML 剪貼簿貼上可能會將一般的 Markdown 正規化。公式原子節點、不透明科學原始碼與受支援的格式設定都會被保留。參考樣式連結、對齊表格與未知語法結構會維持為原始碼區塊，而不會以具破壞性的方式近似轉換。工作階段區塊 ID 並非穩定的發布或引用 ID；請在應用程式的資料模型中維護不可變的版本識別與原始碼定位資訊。

科學預覽會在靠近可視區域（viewport）時才啟用。React 不會針對每次異動重新算繪父層文件；未變更區塊的序列化結果會依據不可變的 ProseMirror 節點進行快取。序列化與結構驗證仍會產生與文件大小成正比的運算成本，且 React 節點檢視（node views）也存在開銷。請將瀏覽器的輸入延遲與剖析或序列化分開測量；本元件不保證常數時間編輯效能，亦不保證支援任意大小的文件。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="zh-tw" />

一個可組態的 React Flow 畫布介面，用於呈現強型別的知識關聯。其資料模型獨立於 React Flow 的節點座標之外。關聯在模型中是一等（first-class）節點，帶有有序且具名的輸入與輸出出現項（occurrences），而不會被攤平成彼此無關的兩兩成對邊線。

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

此元件不會驗證關聯的正確性或權威性。該關聯代表引用、假說、推導或其他關係，完全由主應用程式決定。以不同角色重複出現的參與者會獲得保留，且允許存在循環。輸入驗證會拒絕重複的識別碼與懸空參照（dangling references）。實體與關聯 ID 擁有各自獨立的命名空間。

| 屬性 | 用途 |
| ---- | ------- |
| `data` | 包含實體與關聯的 `KnowledgeGraphData`。 |
| `visibleBudget` | 可見的實體與關聯節點上限；預設為 300。 |
| `labels` | 在地化的控制項、操作說明與診斷訊息。 |
| `onSelect` | 實體或關聯的選取事件，包含清除選取。 |
| `layout` | 主應用程式為 `KnowledgeProjection` 提供的座標。 |
| `onLayoutChange` | 拖曳後的視覺座標變更；並非語意圖形的異動。 |
| `renderDetails` | 主應用程式針對已選取物件的檢視器。 |
| `height` | 圖譜高度，預設為 560px。 |
| `edgeLabelGap` | 經測量後的角色標籤與節點之間的最小畫布空間間距；預設為 8。 |
| `edgeLabelMaxWidth` | 標籤換行前的最大寬度（以畫布單位計算）；預設為 240。 |
| `className`, `sx` | 樣式與佈景主題整合設定。 |

可搜尋索引與圖譜會共用選取狀態。展開控制項會開啟具備無障礙支援的全螢幕工作區，同時保留目前的選取狀態與版面配置；按下 Escape 鍵即可關閉。支援鍵盤操作的索引控制項與清單檢視提供了空間導覽之外的替代操作方式。有限範圍的鄰域（bounded neighbourhood）僅會在包含其所有端點的情況下才納入該關聯。使用者介面會明確回報被省略的關聯。大型圖譜在初始時會先顯示索引，讓使用者從中選擇要檢視的鄰域；該檢視中未顯示的邊線並不代表該關係不存在。請僅傳入經過授權的資料：此畫面呈現預算並非存取控制、儲存限制或伺服器端分頁的替代方案。預設的格線是一種具決定性的起始版面配置，並不代表因果順序。提供座標時，請使用 `entityNodeId` 與 `relationNodeId`。

角色標籤共用同一個經測量計算的放置圖層。每一個有序出現項都會保留完整的文字與識別碼，包含重複出現的參與者。Prism 會測量實際算繪的標籤方框大小、為過長的角色名稱換行，並將標籤方框放置在避開其他標籤與節點的位置。位置經過偏移的標籤會有一條虛線引導線連接到其所屬路徑的中點。此放置演算法針對所測量的幾何形狀具有決定性；它不宣稱達到全域最佳化（minimal）的版面配置，也不會透過位置來編碼語意優先順序。

當路徑、文字、字型或節點尺寸變更時，元件會重新計算標籤位置。平移與縮放會對同一套世界座標幾何進行轉換。適應視窗（fit）控制項會將超出節點邊界外的標籤也納入計算；後續的編輯則會保留使用者目前的可視區域。所有納入顯示的邊線都會保持掛載狀態，因此可視區域裁切（viewport culling）不會默默捨棄角色或改變其位置。`visibleBudget` 仍會限制納入的關聯投影數量。選取一條線段即可檢視其關聯與完整的有序連接埠（port）清單；可搜尋索引則維持作為鍵盤操作的替代方案。

### 引擎選擇與適用範圍 {#engine-choices-and-scope}

此科學編輯器擴充了既有的 Tiptap/ProseMirror 技術堆疊，避免引入第二套不相容的文件模型。BlockNote 在 ProseMirror 之上提供了現成的區塊體驗；Lexical 提供了另一套編輯器狀態與外掛程式系統；Slate/Plate、Milkdown、Editor.js 與 Quill 則提供不同的整合契約。對於這類工作負載而言，沒有哪一套會自動變得更快。目前採用的方案能將 Prism 由主應用程式主導的 MUI 設計、Markdown 保留機制與科學算繪統一在同一個契約之下。Tiptap 的[效能指引](https://tiptap.dev/docs/guides/performance)為異動訂閱與隔離式 React 算繪提供了實作依據。

React Flow 用於建構可檢視的互動式關聯圖表。其[效能指引](https://reactflow.dev/learn/advanced-use/performance)為穩定節點元件、記憶化（memoized）投影與有限範圍檢視的設計提供了參考依據。在實測實際規模後，主應用程式層級仍可選擇如 Cytoscape 或 Sigma 等 Canvas 或 WebGL 算繪器來呈現彙總總覽。目前的元件並非無限制的百萬節點畫布，也不是語意推理引擎。這兩個元件皆支援由應用程式主導的標籤文字、資料、政策與擴充功能註冊表；兩者皆不綁定特定的領域後端。

Prism 研究編輯器是建立在開放原始碼 Tiptap/ProseMirror 核心之上的獨立實作介面，並不包含付費的 Tiptap Notion 範本。區塊互動風格並不是儲存格式，也不是證明模型。即時協作、持久性區塊識別碼、離線草稿、Noesis 語意指令與證明檢查都需要明確的主應用程式通訊協定，區塊控制項本身並不隱含這些功能。瀏覽器驗收測試套件涵蓋了實際拖曳、鍵盤移動、窄版深色版面配置、無障礙支援以及精確的序列化原始碼快照。另有一個包含 2,000 個區塊的打字測試樣本，負責記錄 beforeinput 到動畫影格（animation frame）的耗時；這些僅為本機診斷測量數據，並非實地 INP（Interaction to Next Paint）指標，亦非宣稱為效能最快的編輯器。

## 選擇性元件匯入 {#opt-in-component-imports}

Console 透過專用的套件進入點匯入其元件。每個進入點在發佈的建置產物中都同時包含 JavaScript 與型別宣告，因此應用程式可以使用導覽、回饋與資料表格等功能，而無須載入地圖或富文本編輯器。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下元件群組皆可獨立匯入：

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`。

請使用 `@omnitron-dev/prism/core` 來匯入 `PrismProvider` 與其核心 hooks，使用 `@omnitron-dev/prism/layouts` 進行版面配置組合，使用 `@omnitron-dev/prism/state` 取得狀態儲存區，並使用 `@omnitron-dev/prism/auth` 取得守衛元件。地圖與編輯器仍保留原有的明確子路徑，並可僅在需要的路由上載入。根目錄的 barrel 匯出仍然保持相容，但選擇性匯入能讓使用端更精確地掌控其相依性圖譜。

## 延伸閱讀 {#see-also}

- [區塊](./blocks.md) — 由元件組合而成的全頁式複合模組
- [版面配置](./layouts.md) — 外殼架構元件
- [表單](./forms.md) — `<Field>` 與 schema 驅動表單
- [Hooks 目錄](./hooks-catalog.md) — 超過 25 個 React hooks
- [佈景主題](./theme.md) — 色彩、字體排版、深色模式
