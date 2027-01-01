---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism の各ウィジェットに関するコンポーネント別リファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択してサンプルを試し、**Source code** を開いて TypeScript を確認してください。
JavaScript が無効な環境でもリファレンスは参照できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを案内する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構成する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から始まります。**Show validation error** を選択すると
`FormAlert` を確認できます。表示されるメッセージはこのサンプル固有のものです。

<PrismExample example="alert" hydrate="visible" locale="ja" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを表示します |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | （自動決定） | アイコンの上書き（`false` で非表示） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は**インライン**のフォームエラー表示用の標準コンポーネントです
（トーストやスナックバーは一時的なバックグラウンドイベント専用です）。デフォルトは
`severity="error"` で、メッセージは **children** として渡します（`error` prop はありません）。
`react-hook-form` と組み合わせて次のように使用します。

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

新しいビルドが配信されても、エディターはマウントしたままにします。アプリケーションごとに
モニターを 1 つ作成し、ルーターの上位に通知をレンダリングしてください。リーダー（reader）は
アプリケーション側で用意します。この例では、サーバーが `/build.json` に `{ "version": "…" }` を
公開しており、HTML には対応する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID を比較するだけです。メンテナンス対応には、
保留を明示的に許可または終了する信頼できるステータスエンドポイントを使用してください。
ブロッキング応答を有効にする前に、各状態の表示方法を決定しておきましょう。

| スナップショット | ユーザーへの表示 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 最初の読み取り前の、初期サーバースナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | エポックミリ秒単位のオプション `checkAt` により再読み取りを要求します。この時刻に到達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証されたメンテナンス拒否後の `updates.hold(data)` による遷移。 |
| `unconfirmed` | ブロッキング通知が開いたままになる | 保留中に読み取りが失敗したか接続が失われた場合。`updates.refresh()` を提示してください。 |
| `available` / `load-error` | 指定したアクションを伴う非ブロッキング通知 | 異なるビルドまたは Vite のプリロードエラー。リソースエラーだけでは更新は証明できません。 |

`useUpdateMonitor` はコンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック時が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブではポーリングを停止し、
復帰時に再チェックします。読み取り失敗だけでは保留は解除されません。モーダルの背後では
フォームをマウントしたままにしてください。Escape キーやバックドロップのクリックでモーダルを閉じることは
できません。モニターがタブをリロードしたりユーザー操作を再試行したりすることはありません。
React や MUI を読み込まずに初期ブートストラップモジュールやサーバー中立なコードで
モニターを初期化するには、`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`
（およびその型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）を
インポートしてください。これは `@omnitron-dev/prism/components/alert` とまったく同じファクトリーを
エクスポートしつつ、`useUpdateMonitor` と `UpdateNotice` を UI エントリー側に留めます。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates)も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は、Console や共同リサーチワークスペースで使用される
キーボード操作可能な通知ダイアログ `<NotificationCenter>` もエクスポートしています。
ダイアログを開いても項目は自動的に既読になりません。ホスト側で認可・ページネーション済みの
`items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、
`onOpenItem`、`onMarkRead`、およびオプションの `onMarkAllRead` コールバックを提供します。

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

<PrismExample example="snackbar" hydrate="visible" locale="ja" />

一時的なグローバル通知です。`<PrismProvider>` はスナックバーホストを自動的にマウント**しません**。
`useSnackbar()` を呼び出す前に、アプリケーションを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar`
または `@omnitron-dev/prism` からインポート）でラップしてください。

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

| Prop | 型 | デフォルト |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` の
ショートカットも公開しています。`<SnackbarProvider>` で `defaultDuration`、`defaultPosition`、
`maxSnackbars`、および `sx` を設定できます。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を
渡して制御してください（`useConfirmDialog` フックはありません）。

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

`onConfirm` には非同期関数を指定できます。解決中にスピナーを表示するには `loading` を渡してください。
`<DeleteDialog>` プリセットもエクスポートされています。`<ConfirmDialog>` または `<DeleteDialog>` に
`mobileSheet`（デフォルトは `false`）を渡すか、`@omnitron-dev/prism/components/confirm-dialog` から
エクスポートされている `mobileDialogSheetSx` ヘルパーをカスタムの MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に適用すると、`sm` 未満の画面幅で
ボトムシート（最大 `90dvh`、セーフエリアおよび `env(keyboard-inset-height)` 対応、
スクロール可能なコンテンツと折り返し可能なアクション）としてレンダリングされます。
デスクトップ表示、`fullScreen`、および `scroll="body"` には影響しません。

根拠資料をスクロールしながらタイトルと決定ボタンを表示し続ける必要がある長時間の運用レビュー向けに、
`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています。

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

レビューを安全に閉じられない間は `onClose` を省略してください。終了後は
`useOverlayFocusReturn` によってトリガー要素にフォーカスが戻ります。

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="ja" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Prism テーマが統合された標準的な MUI ツールチップです。
単一の子要素をラップしてください（フラグメントは不可）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体を対象とするローディングバーです。典型的な用途は Suspense のフォールバックです。

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由でレンダリングするには `portal` を渡し、プログレスインジケーターを
上書きするには `slots.progress` / `slotProps.progress` を指定します。
`SplashScreen`（ブランドロゴ付きの全画面表示）と `Spinner`（インライン表示）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。
複合的なプレースホルダーには、専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

空の状態をわかりやすく伝えるカードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの
名前付きイラストはありません）。`icon` は円形の色付きラッパー内にレンダリングされ、
`illustration` はそのままレンダリングされます。
`SearchEmptyContent` と `LoadingEmptyContent` はプリセットのバリアントです。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト
（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります。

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

同期的なレンダリングエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは
捕捉しません（それらはグローバルな window エラーハンドラーで処理されます）。
`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

ルートのアウトレットを囲むようにルート境界を配置し、永続的なエディターはその外側に
保持してください。新しい `resetKeys` の値によって障害が発生した場合、境界はフォールバックを
1 回表示します。その後にキーが変更されると、すでに表示されているフォールバックがリセットされます。
これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="ja" />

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

リニア型およびサーキュラー型のバリアントがあり、確定（determinate）モードと不確定（indeterminate）モードに
対応しています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は期間ではなく**期限**（`Date` または ISO 文字列）に向けてカウントダウンします。
これにより、期間タイマーでは誤動作する再マウントやバックグラウンドタブへの切り替えにも耐えられます。
`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンの状態から始まります。
`warningThresholdMs` を下回ると `warningColor` に、期限を過ぎると `expiredColor` に切り替わります。

## データ表示 {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="ja" />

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減方向付きで表示されるパーセンテージ）、
`icon`、`color`、`subtitle`、および `loading` を受け取ります。
`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承される `title` も有効な prop ですが、
これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を指定したタイルは、
ヘッダーの下に空の統計欄がレンダリングされるため、誤った組み合わせでも一見すると
壊れているようには見えません。狭いコンテナーでは、`StatCard` はインラインコンテナークエリ
（`icon` 指定時は `containerType: 'inline-size'`、`containIntrinsicInlineSize: '12rem'`）を
使用します。テキスト列はきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、
読み込みスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は
`10rem` 未満で自動的に非表示になります。

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な強調度 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

Card は MUI の `Card` を拡張しているため、MUI の prop（`onClick`、`elevation`、`sx` など）は
そのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。
カードは通常 `<Grid>` 内に配置します — `<Card>` 自体はレイアウトを処理しません。

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="ja" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 画像 URL。ない場合はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | 角のバッジ（例: 件数） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**です — 同じ名前からは常に同じ色とイニシャルが
生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。
件数オーバーレイには `<CountBadge>` ヘルパー（`count` / `max` 指定）のほうが扱いやすく、
`<StatusDot>` は単独のステータスドットをレンダリングします。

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

`max` は `+` 接尾辞（`99+`）を付けて表示値の上限を設定し、
`variant="dot"` は数字なしの色の付いたドットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。ほとんどのアプリケーションのテーブルでは、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型（config-driven）であり、`columns` と `data` を渡して使用します（MUI スタイルの `<TableRow>` / `<TableCell>` を組み合わせる形式ではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。その列のセルがネイティブの行見出しになるため、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページでグループごとにラベル付きの `<tbody>` を 1 つレンダリングし、選択不可の `data-group-header` 行は `TableViewport` の矢印キーナビゲーションでスキップされ、ページネーションの件数からも除外されますが、行コールバック内の元のページインデックスは保持されます）、および `loading` プロパティもサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付きでキーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置され、コンテナ幅に合わせて適応します。`maxHeight` は表示行の高さを制限します。固定（sticky）ヘッダーセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けますが、ネストされたコントロールからのキーボードイベントは元の動作を維持します。

読みやすい列幅を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体の `minWidth` と個々の列の `ColumnDef.minWidth` を受け付けます。合成された MUI テーブルでは、同じビューポートをそのまま再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` が提供するのはスクロール領域であり、行データやソート、あるいは 2 つ目のページネーション実装ではありません。

スクリーンリーダーのユーザーと視覚的な閲覧者の双方が視覚的マーカーと併せて正確な数値を確認する必要がある共通範囲の数値比較には、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）が `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` とともに）をエクスポートしています。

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

`ComparisonScale` は、行見出し、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` をレンダリングします。各行は 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の開始位置にレンダリングされ、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）をレンダリングします。無効な境界値、重複した ID、サポートされていない形状、または範囲外の値は `RangeError` をスローします。

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table`（`@omnitron-dev/prism/components/admin-filters`、`@omnitron-dev/prism/components`、および `@omnitron-dev/prism` からも再エクスポート）は、`TableViewport` 上に構築されたサーバーページネーション・ソート・選択対応の管理用テーブルを提供します。読み取り状態が明示的に分離されているため、クエリや認可の変更をまたいで古い行や不完全な合計件数が漏洩することはありません。

| 状態 | プロパティ | レンダリング時の動作 |
| --- | --- | --- |
| 初回読み取りまたはスコープ変更 | `loading={true}`（`refreshing` より優先） | テーブルに `aria-busy="true"` を設定し、ビジー状態のテーブルの外側に `role="status"` のラベル（`loadingLabel`、デフォルトは `'Loading data…'`）をレンダリングし、`aria-hidden` のスケルトン行を表示します。また、以前の行、`loadError`、`renderExpanded`、`bulkActions`、および `TablePagination` を非表示にします（早計な `0–0 of 0` 合計表示を抑制します）。 |
| 同一認可ページの再読み込み中 | 確定済み `data` を伴う `refreshing={true}`（`loading={false}`） | `aria-busy="true"` を設定し、テーブルの外側で `refreshingLabel`（デフォルトは `'Refreshing data…'`）を通知し、現在の行と範囲を読み取り専用で表示したままにします。ソート、選択、`TableViewport` のキーボードナビゲーション、ページネーションを無効化し、`bulkActions` と部分的な `loadError` を非表示にします。`<tbody>` に `inert` を設定し、セル内または展開行内の **React ポータル** からのポインター、クリック、変更、送信、およびキーボードのアクティベーションをブロックします（フォーカス移動と閉じる操作のため `Tab` と `Escape` は有効のまま残します）。 |
| 利用可能な行がない再読み込み | `data={[]}` を伴う `refreshing={true}` | `refreshingLabel` のステータスと `aria-hidden` のスケルトンのみをレンダリングし、`emptyMessage`、`loadError`、ページネーション、および `Previous page` を非表示にします。 |
| 確定済みの空クエリ | `data={[]}`、`total={0}`、`!loading && !refreshing`、`loadError` なし | `<EmptyIcon />` と `emptyMessage`（`role="status"`）をレンダリングし、ページネーション範囲は表示せず、ソートヘッダーは非インタラクティブなプレーン表示になります。 |
| 空の後続ページ | `data={[]}`、`total > 0`、`!loading && !refreshing`、`loadError` なし | `paginationLabels.emptyPage`（デフォルトは `'No rows on this page'`）を通知し、`page > 0` の場合は誤解を招く範囲を表示せずにフォーカス可能な `Previous page` ボタン（`paginationLabels.previousPage`）をレンダリングします。 |
| 読み取り失敗 | 空でない `loadError`、`!loading && !refreshing` | `data={[]}` の場合：`loadErrorLabels.empty`（`'Could not load this data'`）とエラー詳細を表示し、`emptyMessage` とページネーションを抑制して、`page > 0` のときは `Previous page` を有効なまま維持します。`data.length > 0` の場合：既存の行の上部に警告バナー（`loadErrorLabels.partial`、`'Some of this data could not be loaded'`）をレンダリングします。 |

`AdminDataTable` は以前のページの内部キャッシュを保持しません。認証済みユーザー、権限、ワークスペース、フィルター、ソート、およびページがいずれも変更されていない場合**のみ**、`refreshing` を使用してください。これらのいずれかが変更された場合は、以前の `data`、`total`、`selectedKeys`、開いている行メニュー、および `loadError` をクリアして `loading={true}` を設定し、置き換えられた古いリクエストからの遅延応答を破棄してください。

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ja" />

テーマに対応したデフォルト設定を持つ ApexCharts ラッパーです。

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

`useChart` は、指定したオーバーライド設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

独立した `components/chart` エントリーにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中にプロット領域のスペースが確保され、ラッパーは flex/grid ワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合は、呼び出し元がアニメーションを有効にしていても無効化されます。

運用用の時系列データには、直線、明示的な単位、およびローカル／UTC の時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` および `rangeArea` の区間用。なお、トップレベルの `number[]` は円グラフ／ドーナツグラフ用の数値配列のままです）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、ゼロで代用したり長い空白区間を線で繋いだりしないでください。正確な数値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替手段を提供してください。選択コントロールは、画像の外側にある通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値：`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap`。（`column` タイプはありません。代わりに `bar` を使用してください。）

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="ja" />

スライドは（`slides` 配列プロパティではなく）**children** として渡します。

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| プロパティ | 型 | デフォルト |
| ---- | ---- | ------- |
| `children` | `ReactNode`（スライド） | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉状態とインデックス状態を制御し、その結果の `getLightboxProps()` を（`slides` 配列を受け取る）`<Lightbox>` にスプレッド構文で渡します。`controller` プロパティはありません。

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、およびオプションのダウンロード／共有ボタンを備えています。

### マップ地点ピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップを移動したり、選択を解除したりできます。このサンプルはパッケージに同梱されたマップワーカーと独自データを使用して動作します。

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="ja" />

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトなし）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`。`fallback` 表示時や `src`/`srcSet` が空の場合でもレンダリングされます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を備えています（プロパティ名は `aspectRatio` ではなく `ratio` です）。ソースの更新（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）を行うと内部のレンダー世代が進み、基盤となる `<img>` が同期的に再マウントされ、置き換えられた古いリクエストからの `onLoad`/`onError` コールバックが無視されるため、高速な `A → B → A` の切り替え時に古いピクセルが一瞬表示されるのを防ぎます。

インタラクティブなアバターやバナーのアップロード／変更用サーフェスには、`@omnitron-dev/prism/components/image` から（`Image` や `ImageWithDefault` とともに）`<ImageAction>` をインポートしてください。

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

`ImageAction` は、中央に `CameraIcon` を配置した 1 つのアクセシブルな `ButtonBase` 内に `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup` に対応）。削除アクションを設ける場合は、内部にインタラクティブ要素をネストせず、兄弟要素のボタンとして配置してください。

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="ja" />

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりにランキング形式のリストとしてレンダリングされます。`onTagClick` は完全なタグオブジェクトを受け取ります。

## ナビゲーション {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="ja" />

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

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずリストの項目 |
| `heading` | `string` | — | パンくずリストの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後の項目をクリック可能のままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリストのリンクをクライアントサイドで遷移させるには、`linkComponent`（例: react-router の `Link`）を渡します。上位階層の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` として通知されます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが強制されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、`useMenu` フックで開閉状態とアンカー状態を制御します。`<MenuItem>` や `<MenuDivider>` のような子コンポーネントはありません。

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

項目の形式は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深い階層のナビゲーションを持つサイト向けのマルチカラムドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。自動判定の `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

<PrismExample example="nav-card" hydrate="visible" locale="ja" />

ナビゲーションハブ用のコンパクトなカードです。`<NavCard>` は `href` ではなく `to` + `linkComponent` で遷移し、`icon` は `ReactNode` です。`<NavCardGrid>` は固定の `columns` 数ではなく `minTileWidth` に基づいて自動的に折り返します。

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="ja" />

サイドバーナビゲーションビルダーです。`<DashboardLayout>` の内部で使用されており、単体でも利用できます。

`data` プロパティによって駆動されます。`data` はセクションの配列であり、各セクションは任意の `subheader` と `items` 配列を持ちます（アクティブ状態はルーターから自動的に導出されます）。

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` は明示的なレイアウトバリアントです。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変化したときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルトは 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡して使用します（独立した `<Step>` コンポーネントはありません）。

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` と `useStepper` により、「次へ / 戻る / リセット」の連携をカバーできます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、子要素として `<TabPanel>` を組み合わせます。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` は新しい値を直接受け取ります。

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

コンポーネントの外部でアクティブ値の状態を管理する必要がある場合は、`useTabs` フックを使用できます。

非制御タブでは有効な項目が選択されます。すべての項目が無効化されている場合、アクティブなパネルはありません。制御タブで `value` が存在しないか無効化されている場合も、すべてのインラインパネルは非アクティブのままになります。読み取り専用プレビューやハイドレーション待機中のビューでは、無効化されたタブストリップの外側（または外部の `panelId` 経由）で初期コンテンツをレンダリングしつつ、選択状態を制御された `value` と `onChange` のステートに保持しておくと、タブが有効になったときにその選択がアクティブになります。`content` を省略したときにタブを外部パネルへ関連付けるには、`TabItem` に `panelId` を渡します。また、`compactBelow`（`Breakpoint | number`）を設定すると、`ResizeObserver` によってタブストリップのフレックススロット（`action` を除く）が計測され、しきい値を下回った場合に `NativeSelect` に切り替わります。モード切り替え時にはフォーカスが適切に移行され、`onChange` を発火させることなく選択状態が維持され、パネルのロールは `role="region"` に切り替わります（閉じるボタン付きのタブはどの幅でもタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが発行されます。閉じるアイコンをクリックしても非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を一時停止し、`closeLabel` はローカライズされたアクセシブルネームを提供します。これらの同じオプションは `<TabPanel>` 子要素でも機能します。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードにおける選択状態の管理は呼び出し元が担います。削除後は次に利用可能なタブへフォーカスが移動し、最後のタブを閉じた場合は前のタブへ移動します。すべてのタブが削除された場合は、呼び出し元が作成コントロールやその他の論理的な次のアクションへフォーカスを移動させる必要があります。デフォルトのタブは閉じられないままです。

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

<PrismExample example="scroll-spy" hydrate="visible" locale="ja" />

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークしたうえで、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を通じてどのセクションが表示領域にあるかを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールして戻します。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロールをリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。その用途については `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ対応スタイリングです。精密なポインター環境では、アイドル状態のつまみ（thumb）は透明で、コンテナへのホバー時または内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変わりません。タッチ入力や forced-colors モードでは、ネイティブコントロールが見つけやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。つまみを常に表示するには `autoHide={false}` を設定してください。`hideScrollbar` はスクロール機能を維持したままバーを明示的に非表示にします。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select` など） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは周囲の react-hook-form の `FormProvider` から `name` によって値を読み取ります。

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

利用可能なメンバーには、`Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` などがあります。

各テキストフィールドは MUI の `TextField` の props を継承し、さらに以下を追加します。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドに対応付けます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージが各フィールドに流れます（i18n 対応）。`rules` はフィールド単位でそれを上書きします。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` がプリセットとして用意されています。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

分離されたエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きの soft ラベルは、paper の色単体ではなく、テーマの paper サーフェス上に半透明の塗りを合成した状態でコントラストを測定します。小さいテキストに対して少なくとも 4.5:1 のコントラストを持つトーンを選択し、必要に応じて Prism の拡張トーンスケールを使用します。これはダークモードでトーンロールが反転したプリセットにも対応します。inverted ラベルは比較に白のサーフェスを使用します。

色はテーマの CSS 変数とカスタムプレフィックスにバインドされたままになります。適切なトーンを持たないプレーンな MUI パレットや、ブラウザーによってのみ解決できるブランドカラーは、セマンティックテキストにフォールバックします。`sx` で表示を上書きできますが、サーフェスやテキストの色を変更する際は、結果のコントラストを確認してください。色と併せて文字による状態表記を残し、拡大・縮小されるビジュアライゼーション内でも判読可能なテキストサイズを使用してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス検索入力です。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定されたミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。呼び出し箇所ごとに `useDebounce` を配線する手間を省けます。クリアボタンが組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄の名前を指定し、`clearTooltip` はクリアボタンの名前を指定します。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで制御されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します（ダイアログを初めて開くときにオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル用の `loading`、`loadError`、`retry` も含まれます。読み込み中も Escape とキャンセルは有効なままで、適用はフィールドの読み込みとバリデーションが完了するまで待機します。読み込み失敗時には Retry コントロール付きの `role="alert"` バナーが表示されます）。`<DateRangeInput>`（2 フィールドのインラインフォームで、Enter または Space でダイアログを開き、読み込み中でも外部からの `startDate`/`endDate` の更新を同期します）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

期間（TTL やタイムアウトなど）の入力用コンポーネントです。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡してください。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism には国データがバンドルされていません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更通知は小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターおよび読み取り専用レンダラーです。`toolbar` prop には**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を指定します（単なる配列ではありません）。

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

変更はエディターのトランザクション時に同期的に通知されます。コストの高い永続化やプレビュー処理は、信頼できる下書き（authoritative draft）側ではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を直接 `ButtonBase` に転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できなくなります。`useToolbarState` は `canUndo` と `canRedo` を個別に評価するため、空の undo スタックによって redo が無効化されることはありません。

シンタックスハイライトや編集機能を必要としないルートでバンドルサイズを小さく抑える場合は、以下を使用してください。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンコードブロック（コードブロックの言語属性は保持されます）を利用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディターの依存関係を取り込まずに読み取り専用表示を行えます。

保存形式は TipTap の JSON ドキュメントです。編集と表示の間でポータブルであり、全文検索のインデックス化が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の T に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用のエントリーポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを 1 回インポートしてください。レンダラーは受け取ったコンテンツから形式を自動判別します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、`routerLinkComponent`（内部リンクをクライアント側遷移に保つにはルーター対応の `Link` を渡してください）。

シンタックスハイライトの文法定義なしで Markdown とサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。これは `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` を実行し、`embeddedMedia="text"` およびオプションの `math`（`@omnitron-dev/prism/components/research/styles.css` とともに KaTeX を遅延読み込みし、`\$5` のような通貨表記を保護しながら `$...$`、`$$...$$`、`\(...\)`、`\[...\]`、およびフェンス付き `math`/`latex`/`tex` ブロックを処理し、クリップボードへのコピー時にはクリーンな TeX をコピーします）をサポートしつつ、`rehype-highlight` を除外します（`content-renderer` の `Markdown` はシンタックスハイライト付きで `MarkdownView` をラップしており、同じ `math` prop を共有しています）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）を通じて開閉状態を自己管理するため、`actions` を渡すだけで利用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索、矢印キー + Enter での操作、Esc でのクローズに対応しています。制御モードにする場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーで、`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルタータイプを備えています。状態は一元管理されます。`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールは管理テーブル画面向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（または、ルートチャンクにフィルターツールバー全体やアイコンバレルを含めないように、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` のみを、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` のみをインポートすることもできます）。`AdminDataTable` で行選択チェックボックスや選択件数の読み上げをローカライズするには、`selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡してください。（`<AdminFilters>` というエクスポートや組み込みの「ビューとして保存」機能はありません。）コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白に合わせて伸び、select や range コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドは 1 つにしてください。

日付範囲は `<key>From` と `<key>To` を格納し、数値範囲は `<key>Min` と `<key>Max` を格納します。日付範囲を更新すると、他のフィルター値を保持したまま、1 回の `onChange` で両端の値が送出されます。`date-range` の入力欄やカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡してください。`date-range` エントリー個別の `placeholder` は共有の日付範囲プレースホルダーを上書きします。数値のゼロを含む片側のみの範囲指定も有効なフィルターとしてカウントされ、リセット可能です。`onReset` を使うと、ホスト側が独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル（左、右、上、下）:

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

左／右アンカーには `width` を、上／下アンカーには `height` を指定します（プリセットの `size` prop はありません）。`variant` prop でバリエーションを指定できます：
- `temporary`（デフォルト）— オーバーレイ表示になり、背景（backdrop）のクリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦積みレイアウト用のコンテンツラッパーです（統一されたセクション間の `gap` と、任意の `fill` を備えています）。タイトルやパンくずリストのヘッダーは描画**しません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトコンポーネントを使用してください。パンくずリストには、上述のスタンドアロンコンポーネント `<Breadcrumbs>` を使用します：

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出しナビゲーションには `DocSectionNav` を使用します。別タブで開けるように、各ページには安定した ID と `href` を設定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には `children` を指定し、`href` は省略します。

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

#### アクティベーション前に現在のページ位置を復元する {#sidebar-position}

静的な Lumen レイアウトでは、`DocSidebar` が現在のページの初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素をスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な環境でも、現在のリンクはマークされた状態を維持し、引き続き利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型（config-driven）です。`items` 配列を渡してください（子コンポーネント `<Accordion.Item>` はありません）。デフォルトでは 1 つのパネルのみ開きますが、`multiple` を渡すと複数のパネルを同時に開けます：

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

項目の型構成：`{ id, title, subtitle?, content, icon?, disabled? }`。利便性向上のためのラッパーである `<SimpleAccordion>` もエクスポートされており、外側のディープリンク用 `id` を SSR とハイドレーション間で維持したまま、`AccordionSummary` に決定的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを備えた `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートしています（汎用的な `<Animate type="fade-up">` のようなエントランス用ラッパーはありません）：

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

<PrismExample example="svg" hydrate="visible" locale="ja" />

SVG をインライン化し、CSS マスクを使って色を適用します（デフォルトでは `currentColor` を使用しますが、`sx` 経由でテーマトークンなどの任意の CSS カラーを渡せます）：

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとに別々のアイコンファイルを書き出すことなく、アイコンに色味を付けることができます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワーです（テーマモード、レイアウト、カラープリセット）。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を一度だけマウントして、`useSettingsDrawer` フックから開きます（`open` / `onClose` prop を持つ単一の `<Settings>` コンポーネントはありません）：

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

状態は Prism 設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すと、ドロワーの見出し（paper の `aria-labelledby` に紐付けられます）、パネルコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードを描画します（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` の子要素として `<ChangelogEntry>` を組み合わせて構成します）：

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

## アクセシビリティ — カタログ全体での対応 {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下に対応しています：

- **フォーカス管理** — モーダル／ドロワーでの `useFocusTrap`、クローズ時の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスにおけるフル機能サポート。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン／入力フィールド／セレクトは、標準で WCAG 2.1 AA に準拠した MUI v9 のアクセシビリティ基盤を継承しています。

## Refs（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props 経由で直接渡されるため、経由すべき **`forwardRef` ラッパーはなく**、利用側の呼び出し箇所でも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側の使い勝手は同一で、利用側で `useImperativeHandle` 向けの定型記述を行う必要はありません。

## MUI v9 の slotProps {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）について、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を更新するタイミングで、順次 `slotProps={{ input: { … } }}` などへ移行してください。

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

同じ移行は Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなどの大きな機能向けの専用エントリーポイントについては、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

これらは `@omnitron-dev/prism/components` からエクスポートされていますが、本ページに個別項目がなかったものです。架空の使用例ではなく実際のシグネチャとともに記載しています（これまでのドキュメントで不足していたのは、これらの存在自体の記載でした）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` をベースにしたウィンドウ化リストです。マウント時に行の高さを計測するため、**可変長の高さを扱え**、スクロールを崩さずに行を展開できます。スクロールや無関係な親の再レンダリングを跨いでもキャッシュされた行の計測結果を維持できるよう、`getKey` を安定させ、並び替え時には新しい `items` 配列を渡してください。Dialog 内など、親要素の高さが制限されていない場合は `maxHeight` を指定してください（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` が適用されます）。`onEndReached` は `loadMoreThreshold` に対する実際のスクロール距離を計測し、しきい値に到達するたびに 1 回発火します（末尾に追加した要素が範囲内に留まる場合は再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするスタイル付き `div` コンテナーです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`content-renderer` 内）はシンタックスハイライトを追加します。`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）はハイライト用グラマーなしでサニタイズ済みの Markdown + HTML を描画します。どちらも KaTeX の遅延読み込み用の `math` を受け取ります |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセット全体を読み込まずに、セットから 1 つの絵文字を描画します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`。Twemoji SVG の読み込み失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページの端ではなく、コンテンツの流れの中に配置するアラートです。フォームエラーについては[フォーム](./forms.md)のポリシーを参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダー不要のスナックバーです（上位に `<PrismProvider>` がないサーフェス向け） |
| `CustomPopover` | `{ … }` | `usePopover()` 向けに設計されたポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー数表示付きでアバターを重ねて表示します |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは独立して利用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーションの内部パーツ {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、`NavSectionMini` がナビゲーションの公開 API であり、上記のセクションで解説しています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）もエクスポートされており、4 つのプリセットでカバーできないナビゲーション形状をプロジェクト側で構築できるようになっています。これらはそのような場合にのみ使用してください。アクセシビリティに関する振る舞いはプリセット側に組み込まれています。

### その他のドキュメント {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` については専用ページ [Maps](./maps.md) を参照してください。`Field.*` 入力コンポーネントについては [Forms](./forms.md) に記載されています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React のパスを追加します（また、非 Mermaid エンジンをソースブロックとして維持しつつ、Mermaid を読み込む前に厳格なテキストのみのフローチャートを許可するための `embeddedMedia?: 'inline' | 'text'` をサポートするスタンドアロン `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を一度インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートします。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$` を、ダイアグラムには `mermaid` フェンスを、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` はディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き prop 検証を備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しています。既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効になります。

生の HTML およびサポートされていない構文は、ソース診断情報とともに不活性なまま保持されます。サポートされていないダイアグラムエンジンはそのソースを保持します。Pintora は Mermaid として解釈されません。TeX は trust を無効にし、展開およびサイズの上限を設けて実行されます。Mermaid ソースはレンダラーの設定を変更できません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント制御の CSS をページに挿入することなくレイアウトスタイルが維持されます。アクティブな要素やリンクは削除され、ブラウザーの画像境界によってスクリプトおよび外部リソースが無効化されます。テーマの変更は直列化されます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを持つネストされたコールアウト、対応する閉じ記号のないリテラルの開始記号、コード／数式／生 HTML 内のそのままのフェンス、および完全な HTML コメントや単純なペアの `<div>` の直後にあるコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` と `@omnitron-dev/prism/components/markdown-view` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能なまま画像の説明を表示できます。ソース／AST／ブロック／エッジの上限は受け入れる入力量を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザーのメインスレッドで実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独自に遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが管理します。未知のブロックや失敗したブロックは、検証成功を装うのではなく、ソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror と、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットのコントラクトを使用したブロック指向の科学ドキュメントエディターです。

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

`initialSource` は意図的に初期値として扱われ、キー入力ごとに制御される文字列ではありません。別のエディションを読み込む場合や競合を明示的に調整する場合は、React の `key` を置き換えてください。`onChange` は同期的な不変の `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存操作でデバウンスされた更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合、およびコラボレーションはホストが管理します。

| Prop | 目的 |
| ---- | ---- |
| `initialSource` | 初期 Markdown です。変更されていないブロックには元のソースが保持されます。 |
| `onChange` | トランザクションスナップショットです。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットを ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()` を提供します。 |
| `readOnly` | コントロールと編集可能領域の両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限であり、リサーチパーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共有される科学プレビューのラベルです。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリです。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピです。 |
| `blockControls` | コンテキストに応じた単一のブロックガターを表示します（デフォルトは `true`）。非表示の場合でもキーボードコマンドは引き続き利用できます。 |
| `className`, `sx` | テーマ互換の表示カスタマイズです。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および単純な GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、およびサポートされていない構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバーまたは選択されたブロックで挿入操作とブロックメニューを提供します。並べ替えるにはグリップをドラッグし、タッチデバイスではメニューを使用してください。Ctrl/Command + Alt + Up/Down を押すと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を保持します。個別の各ブロック操作は独立した取り消し（Undo）ステップとなり、隣接するテキスト入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが別の編集可能な DOM ツリーに複製されることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作です。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。サポートされていないテーブルのスパンや上限を超える操作は、暗黙的に平坦化または切り捨てられることなく拒否されます。ProseMirror フィルターがドキュメント、ブロックソース、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力をそのまま残してダイアログを開いたままにします。

変更されていないブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは Markdown エスケープを伴ってシリアライズされます。これはすべての編集後に厳密なバイト単位での保持を保証するものでは**ありません**。HTML クリップボード転送によって通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、およびサポートされている書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的に近似されるのではなくソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変のエディション ID とソースロケーターはアプリケーション側のモデルで管理してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントを React が再レンダリングすることはありません。変更されていないブロックのシリアライズは不変の ProseMirror ノードごとにキャッシュされます。シリアライズと構造検証にはドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザーの入力遅延はパースやシリアライズとは別に計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付き知識リレーションのための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは、順序付けられた名前付きの入力および出力オカレンスを持つファーストクラスノードであり、無関係なペアごとのエッジに平坦化されません。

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

このコンポーネントはリレーションの正当性を保証しません。それが引用、仮説、導出、または別のリレーションのいずれを表すかはホストが決定します。異なるロールで重複して登場する参加者も保持され、循環（サイクル）も許可されます。入力検証では、重複した ID と未解決の参照（ダングリング参照）が拒否されます。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 目的 |
| ---- | ---- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData` です。 |
| `visibleBudget` | 表示されるエンティティ + リレーションノードの最大数です。デフォルトは 300 です。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージです。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）です。 |
| `layout` | `KnowledgeProjection` 用にホストから提供される座標です。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標です。意味的なグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクトに対するホストインスペクターです。 |
| `height` | マップの高さです。デフォルトは 560px です。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間上の最小ギャップです。デフォルトは 8 です。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）です。デフォルトは 240 です。 |
| `className`, `sx` | スタイリングおよびテーマ統合です。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールを押すとアクセシブルなフルスクリーンワークスペースが開き、そのダイアログは選択状態とレイアウトを保持したまま、表示されているグラフタイトル（`aria-labelledby`）からアクセシブル名を取得します。Escape キーまたは折りたたみボタンを押すとダイアログが閉じ、展開ボタンにキーボードフォーカスが戻ります（`labels.title`、`labels.expand`、および `labels.collapse` でこれらのコントロールをローカライズします）。キーボードで操作可能なインデックスコントロールとリストビューは、空間ナビゲーションの代替手段を提供します。制限された近傍表示では、リレーションはそのすべての端点とセットでのみ受け入れられます。UI は省略されたリレーションを明示的に報告します。大規模なグラフはインデックスから開始され、ユーザーはそこから近傍を選択します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する場合は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。順序付けられた各オカレンスは、重複する参加者を含め、完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロールを折り返して、他のラベルやノードと重ならないようにボックスを配置します。位置をずらしたラベルには、自身のパス中点へ向かう点線の引き出し線が付きます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを主張したり、位置によって意味的優先度を表現したりするものではありません。

パス、テキスト、フォント、またはノードの寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同じワールドジオメトリを変換します。フィットコントロールはノード境界外のラベルも対象に含め、その後の編集でもユーザーのビューポートが保持されます。ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりしないよう、受け入れられたすべてのエッジはマウントされたままになります。受け入れられる接続投影（incidence projection）は引き続き `visibleBudget` によって制限されます。線を選択すると、そのリレーションと順序付けられた完全なポート一覧を確認できます。検索可能なインデックスはキーボードによる代替手段として引き続き利用可能です。フォーカスを保持しながらネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選択とスコープ {#engine-choices-and-scope}

科学向けエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを持ち込まないようにしています。BlockNote は ProseMirror 上に既製のブロック体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供します。また、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを備えています。このワークロードに対して自動的に高速になるものは一つもありません。採用したアプローチでは、Prism のホスト所有型 MUI デザイン、Markdown の保持、および科学コンテンツのレンダリングを単一のコントラクトに統合しています。トランザクション購読と分離された React レンダリングには、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考にしています。

検査可能なインタラクティブ関係図には React Flow を使用しています。その[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)に基づき、安定したノードコンポーネント、メモ化されたプロジェクション、境界のあるビューを実現しています。Cytoscape や Sigma などの Canvas または WebGL レンダラーは、実際の規模を測定したうえで、集約された全体図を表示するためのホストレベルの選択肢として残されています。現在のコンポーネントは、無制限の 100 万ノードキャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーション所有のラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースであり、有償の Tiptap Notion テンプレートは含まれていません。ブロックの操作スタイルは、ストレージ形式や証明モデルではありません。リアルタイムの共同編集、永続的なブロック ID、オフラインドラフト、ドメイン固有のセマンティックコマンド、および証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールだけでは実現されません。ブラウザー受け入れスイートでは、実際のドラッグ操作、キーボード移動、狭いダークレイアウト、アクセシビリティ、およびシリアライズされたソースの正確なスナップショットを網羅しています。また、2000 ブロックの入力サンプルでは beforeinput からアニメーションフレームまでのタイミングを別途記録していますが、これらはローカルでの診断測定値であり、実環境での INP や最速のエディターであることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 目的 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gzip 圧縮データセット。ルートスコープに保つためサブパスからインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカー検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター・バナー操作ボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付・時刻ピッカーやエディターバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの `sm` 未満で再利用可能なモバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずにスペースのない長いラベルを折り返すオプトインのチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` テキストフローチャート許可リストを備えたスタンドアロンの Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺での優先度順・重複なしの地図ラベル配置 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディター依存関係のない読み取り専用の構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 異なる SVG 形状を用いたアクセシブルな共通範囲の数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカス保持機能を備えたアクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー非依存の正確な 10 進数およびコイン金額フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI を必要としないサーバー非依存のアップデートモニターファクトリー |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー連動のスクロール矢印を備えた CSS スクロールスナップ対応水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `later` → `soon` → `urgent` → `overdue` へと遷移し、`<time>` ツールチップを備えたロケール対応のカウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持する読み込み状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御・非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令型バウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインによるコンポーネントのインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーに JavaScript と型宣言の両方が含まれているため、アプリケーションは地図やリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けに専用の `*/styles.css` スタイルシートサブパスも用意されています）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（`stylis-plugin-rtl` を使用しない固定 LTR アプリの場合は `@omnitron-dev/prism/core/ltr`）、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用してください。また、クライアント UI への依存を避ける場合は、サーバー非依存の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性を保っていますが、オプトインインポートを使用することで利用側は依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
