---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism のウィジェットに関するコンポーネント別のリファレンスです。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試したうえで **Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript を無効にした状態でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずに再読み込みを案内する | [更新通知](#update-notices) |
| レコードを提示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを構成する | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを組み込む前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。**Show validation error** を選択して `FormAlert` を確認してください。表示されるメッセージはこのサンプル専用のものです。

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

| Prop | Type | Default | Notes |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを描画します |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強さ |
| `icon` | `ReactNode \| false` | (派生値) | 上書き用（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は、**インライン**のフォームエラー用の標準サーフェスです（toast や snackbar は一時的なバックグラウンドイベント専用です）。デフォルトは `severity="error"` で、メッセージは **children** として渡します（`error` prop はありません）。`react-hook-form` と組み合わせて使用します:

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

新しいビルドが配信された際も、エディターはマウントしたまま維持してください。モニターはアプリケーションごとに 1 つ作成し、その通知をルーターより上に描画します。リーダーはアプリケーション側で実装します。この例では、サーバーが `/build.json` に `{ "version": "…" }` を公開し、HTML に一致する `<meta name="build">` が含まれています。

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

上記のリーダーはビルド ID のみを比較します。メンテナンスには、保留（hold）を明示的に承認または終了する信頼できるステータスエンドポイントを使用してください。ブロッキング応答を有効にする前に、各状態をどのように表示するか決めておきます。

| Snapshot | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前のサーバー初期スナップショットでもあります。 |
| `scheduled` | 非ブロッキングのお知らせ | オプションの `checkAt`（エポックミリ秒）が再度の読み取りを要求します。その時刻に達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みのステータス、または認証されたメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロッキング通知が開いたまま維持される | 保留中に読み取りが失敗したか、接続が失われました。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 提供されたアクション付きの非ブロッキング通知 | 異なるビルド、または Vite のプリロードエラー。リソースエラーだけでは更新を証明できません。 |

`useUpdateMonitor` はコンポーネントとともにオブザーバーを開始および解放します。
デフォルトのポーリング間隔は通常時が 60 秒、ブロック中が 5 秒です。
読み取りは 5 秒でタイムアウトします。非表示またはオフラインのタブはポーリングを停止し、復帰時に再確認します。読み取りの失敗だけでは保留は解除されません。フォームはモーダルの背後にマウントしたままにしてください。Escape キーやバックドロップのクリックでモーダルを閉じることはできません。モニターがタブを再読み込みしたりユーザー操作をリトライしたりすることはありません。
React や MUI を読み込まずに、初期のブートストラップモジュールやサーバー非依存のコードでモニターを初期化するには、`@omnitron-dev/prism/update-monitor` から `createUpdateMonitor`（およびその型 `UpdateMonitor`、`UpdateMonitorOptions`、`UpdateObservation`、`UpdateSnapshot`）をインポートしてください。これは `@omnitron-dev/prism/components/alert` とまったく同じファクトリーをエクスポートしつつ、`useUpdateMonitor` と `UpdateNotice` を UI エントリ内に留めます。
[Console で失敗したルートを処理する方法](../../omnitron/console.md#publishing-console-updates)もご覧ください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。これは Console や共同リサーチワークスペースで使用される、キーボード操作に対応した通知ダイアログです。ダイアログを開いても項目が自動的に既読になることはありません。ホスト側で認可・ページネーション済みの `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、`onOpenItem`、`onMarkRead`、および任意の `onMarkAllRead` コールバックを渡します。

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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーのホストを**自動的にマウントしない**ため、`useSnackbar()` を呼び出す前に、アプリを（`@omnitron-dev/prism/components/snackbar` または `@omnitron-dev/prism` の）`<SnackbarProvider>` でラップしてください:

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

| Prop | Type | Default |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` のショートカットも公開しています。`<SnackbarProvider>` では `defaultDuration`、`defaultPosition`、`maxSnackbars`、`sx` を設定できます。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡してください（`useConfirmDialog` フックはありません）:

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

`onConfirm` には非同期関数を指定できます。解決中にスピナーを表示するには `loading` を渡してください。`<DeleteDialog>` プリセットもエクスポートされています。`<ConfirmDialog>` または `<DeleteDialog>` に `mobileSheet`（デフォルト `false`）を渡すか、`@omnitron-dev/prism/components/confirm-dialog` からエクスポートされる `mobileDialogSheetSx` ヘルパーをカスタムの MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>` に適用すると、`sm` 未満の幅でボトムシート（最大 `90dvh`、セーフエリアおよび `env(keyboard-inset-height)` 対応、スクロール可能なコンテンツと折り返し可能なアクション）として描画され、デスクトップ、`fullScreen`、`scroll="body"` の挙動はそのまま維持されます。

証拠資料をスクロールしている間もタイトルと判断ボタンを常に表示しておく必要がある長時間の運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています:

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

安全に閉じられないレビューの間は `onClose` を省略してください。終了後は `useOverlayFocusReturn` によってトリガー要素へフォーカスが戻ります。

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

Prism のテーマが統合された標準の MUI ツールチップです。単一の子要素をラップしてください（フラグメントは不可）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。主な用途は Suspense のフォールバックです:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、プログレスインジケーターを上書きするには `slots.progress` / `slotProps.progress` を使用します。`SplashScreen`（ブランド付きフルスクリーン）と `Spinner`（インライン）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）をラップしています。複合プレースホルダーには専用の `<CardSkeleton>` および `<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態のカードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストはありません）。`icon` は円形の色付きラッパー内に描画され、`illustration` はそのまま描画されます。プリセットバリアントとして `SearchEmptyContent` と `LoadingEmptyContent` があります。

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="ja" />

`fallback` は単一の `FallbackProps` オブジェクト（`{ error, errorInfo, parsedStack, resetErrorBoundary }`）を受け取ります:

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

同期的なレンダーエラーを捕捉します。非同期エラーやイベントハンドラーのエラーは捕捉しません（これらはグローバルの window エラーハンドラーに渡されます）。`fallback` を省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

ルートバウンダリーはアウトレットの周囲に配置し、永続的なエディターはその外側に保ってください。新しい `resetKeys` の値が失敗を引き起こした場合、バウンダリーはフォールバックを 1 回表示します。その後キーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア（直線）とサーキュラー（円形）のバリアント、および確定（determinate）モードと不確定（indeterminate）モードがあります。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は経過時間ではなく**期限（deadline）**（`Date` または ISO 文字列）までカウントダウンするため、リマウントやタブのバックグラウンド化をまたいでも正しく動作します（経過時間タイマーではこれらでずれが生じます）。`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは満タンから開始します。残り時間が `warningThresholdMs` を下回ると `warningColor` に切り替わり、期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加え、`change`（増減方向付きで描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を拡張しているため、`Card` から継承された `title` も有効なプロパティですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を指定したタイルは、ヘッダーの下に空の統計欄が描画されるため、誤った組み合わせでも一見すると壊れているようには見えません。幅の狭いコンテナーでは、`StatCard` はインラインコンテナー クエリ（`containerType: 'inline-size'`、`icon` が指定されている場合は `containIntrinsicInlineSize: '12rem'`）を使用します。これにより、テキスト列がきれいに折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、読み込みスケルトンは `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 視覚的な重み付け |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を拡張しているため、MUI のプロパティ（`onClick`、`elevation`、`sx` など）はそのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。カードは通常 `<Grid>` 内に配置します。`<Card>` 自体はレイアウトを制御しません。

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

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | 画像 URL（未指定・エラー時はイニシャルにフォールバック） |
| `name` | `string` | — | イニシャルと alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケータードット |
| `badge` | `ReactNode` | — | 角のバッジ（例: カウント） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**であり、同じ名前からは常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップします（`badgeContent` / `variant="dot"` を使用します）。カウント表示のオーバーレイには `<CountBadge>` ヘルパー（`count` / `max` を指定）の方が扱いやすく、`<StatusDot>` は独立したステータスドットを描画します。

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

`max` は表示値の上限を設定し、超えた場合は `+` サフィックス付きで表示します（`99+`）。`variant="dot"` は数値なしのカラードットを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルです。ほとんどのアプリケーションテーブルでは、フィルタリング、ソート、ページネーション、行アクションを追加する [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

`<Table>` は設定駆動型（config-driven）であり、`columns` と `data` を渡して使用します（`<TableRow>` / `<TableCell>` を組み合わせる MUI スタイルの構成ではありません）。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルがネイティブの行ヘッダーになるため、スクリーンリーダーが別の列の計測値を読み上げる際にもレコードを識別できるようになります。
このコンポーネントは `selectable`、`sortable`、`paginated`、`rowGroup`（`{ key, label, header, collapsed? }` — 現在のページ上のグループごとにラベル付き `<tbody>` を 1 つずつ描画し、`TableViewport` の矢印キー操作では選択不可の `data-group-header` 行をスキップし、行コールバック内の元のページインデックスを保持したままページネーション件数から除外します）、および `loading` プロパティもサポートしています（`TableProps` を参照）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付き・キーボードフォーカス可能な `TableViewport` を使用します。ページネーションはスクロール領域の外側に配置されたままコンテナー幅に適応し、`maxHeight` で行の高さを制限します。スティッキーヘッダーセルには不透明なテーマサーフェスが使用されます。`onRowClick` を持つ行は、行自体にフォーカスがあるときに Enter キーと Space キーを受け付けますが、ネストされたコントロールからのキーボードイベントは元の動作を維持します。

列を読みやすくするには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。`AdminDataTable` はテーブル全体に `minWidth` を、個別の列に `ColumnDef.minWidth` を指定できます。MUI テーブルを構成して使用する場合は、同じビューポートを直接再利用します。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` はスクロール領域を提供するものであり、行データやソート、あるいは 2 つ目のページネーション実装を提供するものではありません。

スクリーンリーダーのユーザーと視覚的な閲覧者の双方が、視覚マーカーと併せて正確な数値を把握する必要がある共通範囲の数値比較向けに、`@omnitron-dev/prism/components/table`（`@omnitron-dev/prism/components` およびルートからも再エクスポート）は `ComparisonScale`（`ComparisonScaleProps` および `ComparisonScaleRow` と共に）をエクスポートしています。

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

`ComparisonScale` は、行ヘッダー、装飾用の SVG ドットプロットトラック（`aria-hidden="true"`）、および `<bdi>` 値を含むネイティブの `<table>` を描画します。各行は 4 種類の異なるマーカー形状（`'circle' | 'square' | 'diamond' | 'triangle'`）のいずれかを使用します。`0` は範囲の先頭に描画され、`null` はマーカーなしで `missingLabel`（デフォルトは `'—'`）を描画します。無効な境界値、重複した ID、未サポートの形状、または範囲外の値を指定すると `RangeError` がスローされます。

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="ja" />

テーマに対応したデフォルト設定を備えた ApexCharts ラッパーです。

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

`useChart` は指定した上書き設定を Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。生の ApexCharts オプションを直接渡すのではなく、常にこのフックを経由することでテーマの一貫性を維持できます。

独立した `components/chart` エントリーポイントにより、チャートをアプリケーションのメインコンポーネントバレルから分離できます。描画ライブラリは遅延読み込みされます。数値で高さを指定すると読み込み中にプロット領域が確保され、ラッパーは flex や grid のワークスペース内で縮小できます。ツールチップと凡例は、カスタム CSS 変数プレフィックスを含めてアクティブなテーマを継承します。呼び出し側でアニメーションを有効にしていても、`prefers-reduced-motion` が有効な場合はアニメーションが無効化されます。

運用用の時系列データでは、直線、明示的な単位、およびローカルまたは UTC の時刻ラベルを使用してください。`ChartSeries` は `Array<number | null>`、`number[][]`、`Array<{ x: string | number; y: number | null }>`、および `Array<{ x: string | number; y: [number, number] | null }>`（`rangeBar` や `rangeArea` の区間用。一方、円グラフ・ドーナツグラフ向けのトップレベル `number[]` は数値配列のままです）を受け付けます。欠損サンプルには `null`（`y: null`）を使用し、ゼロで代用したり長い空白区間を線で繋いだりしないでください。正確な値が重要な場合は、アクセシブルな名前（`role="img"`、`aria-label`）と表形式の代替手段を提供してください。選択コントロールは、画像の外側に通常のキーボード操作可能なボタンとして配置する必要があります。`ChartLegends` は長いラベルを折り返します。

サポートされている `type` の値は、`line`、`area`、`bar`、`pie`、`donut`、`radialBar`、`scatter`、`bubble`、`heatmap`、`candlestick`、`boxPlot`、`radar`、`polarArea`、`rangeBar`、`rangeArea`、`treemap` です。（`column` タイプはないため、`bar` を使用してください。）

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
| `children` | `ReactNode` (スライド) | — |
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

`useLightbox` で開閉状態とインデックス状態を管理し、その `getLightboxProps()` を（`slides` 配列を受け取る）`<Lightbox>` にスプレッドして渡します。`controller` プロパティはありません。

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

キーボードナビゲーション（矢印キー、Esc キー）、ズーム操作、サムネイル、カウンター、およびオプションのダウンロード・共有ボタンを備えています。

### マップポイントピッカー {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

ローカルの GeoJSON レイヤー上で地点を選択したり、マップをパンしたり、選択を解除したりできます。この例はパッケージ化されたマップワーカーと独自のデータで動作します。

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

`ratio` によるアスペクト比コンテナー（レイアウトシフトなし）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、`overlay`（`ReactNode | ((loaded: boolean) => ReactNode)`。`fallback` の表示時や `src`/`srcSet` が空の場合でも描画されます）、デフォルトでの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を追加します（プロパティ名は `aspectRatio` ではなく `ratio` です）。ソース属性（`src`、`srcSet`、`sizes`、`crossOrigin`、`referrerPolicy`）が更新されると内部の描画世代が進み、内部の `<img>` を同期的に再マウントして、置き換えられた古いリクエストからの `onLoad`/`onError` コールバックを無視します。これにより、高速な `A → B → A` 遷移時に古いピクセルが一瞬表示されるのを防ぎます。

インタラクティブなアバターやバナーのアップロード・変更サーフェスには、`@omnitron-dev/prism/components/image` から（`Image` や `ImageWithDefault` と共に）`<ImageAction>` をインポートしてください。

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

`ImageAction` は、中央に `CameraIcon` を配置した 1 つのアクセシブルな `ButtonBase` で `<Image>` をラップします（`dimEmpty`、`open`、`dragging`、`disabled`、`fallback`、`aria-controls`/`aria-describedby`/`aria-haspopup` に対応）。削除アクションを設ける場合は、内部にインタラクティブ要素をネストせず、兄弟ボタンとして配置してください。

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、タグクラウドは `postCount` に比例したサイズでタグを表示します。`variant="list"` を指定すると、代わりに順位付きリストとして描画されます。`onTagClick` はタグオブジェクト全体を受け取ります。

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

| Prop | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずの経路 |
| `heading` | `string` | — | パンくずの上に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくずをクリック可能なままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイドナビゲーション用のルーター `Link` |

パンくずリンクをクライアントサイド遷移のままにするには、`linkComponent`（例: react-router の `Link`）を渡します。上位の項目には実際の遷移先を指定し、現在のページには `href` を指定しないでください。現在のページは `aria-current="page"` として読み上げられます。戻るリンク、パンくずリンク、および折りたたまれたオーバーフローリンクでは、少なくとも `24 × 24` px のインタラクティブターゲットサイズが強制されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方のレベルを読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します:

`<Menu>` は設定駆動です。`items`（`MenuItemDef[]`）を渡し、開閉状態やアンカー状態は `useMenu` フックで制御します。`<MenuItem>` や `<MenuDivider>` といった子コンポーネントはありません:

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

項目の形状: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

階層が深いサイト向けの複数列ドロップダウンです。設定駆動であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。自動判定の `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください:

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は `href` ではなく `to` + `linkComponent` を通じて遷移します。`icon` は `ReactNode` です。`<NavCardGrid>` は固定の `columns` 数ではなく `minTileWidth` に基づいて自動折り返しを行います:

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

サイドバーナビゲーションビルダーです。`<DashboardLayout>` が内部的に使用していますが、単体でも使用できます:

`data` prop（それぞれ省略可能な `subheader` と `items` 配列を持つセクションの配列）によって駆動され、アクティブ状態はルーターから自動的に導出されます:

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

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および必要に応じて `search`）を渡すと、それらが変化したときに完了します:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルト 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動です。`steps` 配列を渡して使用します（独立した `<Step>` コンポーネントはありません）:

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡します。`StepperActions` と `useStepper` で次へ・戻る・リセットの連携をカバーできます。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

独立した `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、`<TabPanel>` 子要素を組み合わせて使用します。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルをレンダリングします。`onChange` は新しい値を直接受け取ります。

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

コンポーネント外で状態管理が必要な場合は、`useTabs` フックがアクティブな値の状態を管理します。

非制御タブでは有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはありません。制御タブで `value` が欠落しているか無効な場合も、すべてのインラインパネルが非アクティブになります。読み取り専用プレビューやハイドレーション待ちのビューでは、選択状態を制御された `value` と `onChange` の状態として保持しつつ、初期コンテンツを無効なタブストリップの外側（または外部の `panelId` 経由）にレンダリングしてください。タブを有効化すると、その選択がアクティブになります。`content` を省略してタブを外部パネルにリンクするには `TabItem` に `panelId` を渡し、`compactBelow`（`Breakpoint | number`）を設定すると `ResizeObserver` を使って（`action` を除く）タブストリップのフレックススロットを測定し、しきい値未満で `NativeSelect` に切り替わります。モード切り替え時にはフォーカスをスムーズに引き継ぎ、`onChange` を発火させずに選択状態を維持し、パネルのロールを `role="region"` に切り替えます（閉じられるタブはすべての幅でタブのまま維持されます）。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定します。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが行われます。閉じるアイコンをクリックしても非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を一時停止します。`closeLabel` はローカライズされたアクセシブル名を提供します。同じオプションは `TabPanel` 子要素でも機能します。閉じる操作はあくまでリクエストであり、確認と削除、および制御モードでの選択管理は呼び出し側の責任となります。削除後、フォーカスは次の利用可能なタブに移動し、最後のタブを閉じた場合は直前のタブに移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールまたは別の論理的な次のアクションにフォーカスを移す必要があります。デフォルトのタブは引き続き閉じられないままです。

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

コンテンツを `<ScrollSpyProvider>` でラップし、追跡対象の各領域を `<ScrollSpySection id="…">` でマークして、`useScrollSpy()` フック（`activeId`）から表示領域内のセクションを読み取り、独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません:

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

`activeId` を通じて表示領域内にあるセクションを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールバックします。ルーターから現在の `pathname` を渡してください:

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

ネイティブスクロールのクロスブラウザスタイリングを提供します。精密ポインター環境では、アイドル状態のつまみは透明で、コンテナへのホバーまたは内部でのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズは変わりません。タッチ入力や forced-colors モードでは、ネイティブコントロールが見つかりやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。つまみを常時表示するには `autoHide={false}` を設定してください。`hideScrollbar` を指定すると、スクロール機能を維持したままバーを明示的に非表示にできます。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力とフォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは `name` を通じて周囲の react-hook-form `FormProvider` から値を読み取ります。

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

利用可能なメンバーには `Field.Text`、`Field.Select`、`Field.Checkbox`、`Field.Switch`、`Field.Number`、`Field.Radio`、`Field.Autocomplete`、`Field.MultiSelect`、`Field.Rating`、`Field.Slider`、`Field.DatePicker`、`Field.TimePicker`、`Field.DateTimePicker`、`Field.Code`、`Field.Upload`、`Field.Phone`、`Field.CountrySelect`、`Field.Editor` などがあります。

各テキストフィールドは MUI の `TextField` プロパティに加えて以下を拡張します。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングされます（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` から継承 |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに伝播します（i18n 対応）。`rules` を指定するとフィールドごとに上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータスバッジには `color` + `variant` を使用します。`StatusLabel` と `BooleanLabel` がプリセットとして用意されています。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

分離エントリポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。カラー付きの `soft` ラベルは、テーマの paper 色単体ではなく、テーマの paper サーフェス上に合成された半透明の塗りを基準にコントラストを測定します。必要に応じて Prism の拡張トーナルスケールを使用し、小さいテキストに対して少なくとも 4.5:1 のコントラストを持つトーンを選択します。これはダークモードで反転したトーナルロールを持つプリセットにも対応します。`inverted` ラベルは白いサーフェスを比較対象として使用します。

カラーはテーマの CSS 変数およびカスタムプレフィックスにバインドされたまま維持されます。適切なトーンを持たないプレーンな MUI パレットや、ブラウザでしか解決できないブランドカラーの場合は、セマンティックテキストにフォールバックします。`sx` で表示を上書きできますが、サーフェスやテキストの色を変更する際は、結果として得られるコントラストを確認してください。色とあわせて文字での状態表記を保持し、拡大・縮小されるビジュアライゼーション内では読みやすいテキストサイズを使用してください。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定したミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。これにより呼び出し箇所ごとに `useDebounce` を組み込む手間を省けます。クリアボタンが組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックで駆動されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します（ダイアログを最初に開いたときにオンデマンドで読み込まれる `@mui/x-date-pickers` バンドル用の `loading`、`loadError`、`retry` を含みます。読み込み中も Escape と Cancel は有効のまま維持され、Apply はフィールドの読み込みと検証が完了するまで待機し、読み込みに失敗した場合は Retry コントロール付きの `role="alert"` バナーが表示されます）。`<DateRangeInput>`（2 フィールドのインラインフォームで、Enter または Space でダイアログを開き、読み込み中でも外部の `startDate`/`endDate` 更新を同期します）もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どのくらいの期間か」を入力するためのコンポーネントです（TTL やタイムアウトなど）。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位の文字列をローカライズするには `labels` を渡してください。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗と検索機能を備えた ISO 3166 の国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism には国データはバンドルされていません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値と変更イベントの値は、小文字の ISO 3166-1 alpha-2 コードです。

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="ja" />

TipTap ベースのリッチテキストエディターおよび読み取り専用レンダラーです。`toolbar` プロパティには**プリセット**（`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`）または明示的な `{ items: [...] }` 設定を渡します（生の配列ではありません）。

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

変更はエディターのトランザクション時に同期的に通知されます。負荷の高い永続化処理やプレビューは、信頼できる下書き側ではなくホスト側でデバウンスしてください。無効化されたツールバー項目は `disabled` を `ButtonBase` に直接転送するため、利用できないコマンドは Tab ナビゲーションでスキップされ、アクティブ化できなくなります。`useToolbarState` は `canUndo` と `canRedo` を個別に評価するため、空の undo スタックによって redo が無効化されることはありません。

ルートでシンタックスハイライトや編集機能が不要な場合にバンドルサイズを小さく抑えるには、次のようにします。

- `@omnitron-dev/prism/components/editor/plain` から `Editor` をインポートすると、lowlight の文法定義や言語ピッカーをバンドルせずに、同じツールバープリセットと編集可能なプレーンなコードブロック（コードブロックの言語属性を保持）を利用できます。
- `@omnitron-dev/prism/components/tiptap-renderer` から `TipTapRenderer` と `registerTipTapNode` をインポートすると、エディターの依存関係を取り込まずに読み取り専用の表示が行えます。

保存形式は TipTap の JSON ドキュメントです。編集と表示の間でポータブルであり、全文検索のインデックス化が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です。大文字の T にご注意ください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには専用のエントリポイントを使用します。コンテンツにハイライトされたコードが含まれる場合は、アプリケーションのエントリポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツから形式を自動選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

プロパティ: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイドで処理し続けるためにルーター対応の `Link` を渡します）。

シンタックスハイライトの文法定義なしで Markdown とサニタイズ済み HTML をレンダリングする場合は、`@omnitron-dev/prism/components/markdown-view` から `MarkdownView`（および `MarkdownProps`）をインポートしてください。これは `rehypeRaw` → `rehypeSanitize` → カスタム `rehypePlugins` を実行し、`embeddedMedia="text"` とオプションの `math`（`$...$`、`$$...$$`、`\(...\)`、`\[...\]`、およびフェンス付き `math`/`latex`/`tex` ブロック向けに `@omnitron-dev/prism/components/research/styles.css` とともに KaTeX を遅延読み込みしつつ、`\$5` のような通貨表記を保護し、クリップボードコピー時にはクリーンな TeX をコピーします）をサポートし、`rehype-highlight` を除外します（`content-renderer` 内の `Markdown` は `MarkdownView` をシンタックスハイライトでラップしたもので、同じ `math` プロパティを共有します）。

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="ja" />

`Cmd+K` スタイルのコマンドパレットです。`triggerKey`（デフォルトは `'k'` + プラットフォームのメタキー）を通じて開閉状態を自己管理するため、`actions` を渡すだけで使用できます。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードでファジーマッチし、矢印キーと Enter で選択、Esc で閉じます。制御モードにする場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理画面テーブルの上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` のフィルタータイプに対応しています。状態は一元管理されており、`filters`（`FilterConfig[]`）を宣言し、単一の `values` オブジェクトを保持して、1  つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールでは、管理テーブルサーフェス用に `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートしています（また、ルートチャンクにフィルターツールバー全体やアイコンのバレルを含めないようにするには、`@omnitron-dev/prism/components/admin-filters/admin-data-table` から `AdminDataTable` 単体を、`@omnitron-dev/prism/components/admin-filters/status-chip` から `StatusChip` 単体をインポートできます）。行選択チェックボックスと選択状態の通知をローカライズするには、`AdminDataTable` に `selectionLabels`（`selectAllOnPage`、`selectRow`、`selectedCount`）を渡してください。（`<AdminFilters>` のエクスポートや、組み込みの「ビューとして保存」機能はありません。）コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余剰スペースを使うように拡大し、select および range コントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To`、数値範囲は `<key>Min` と `<key>Max` として保存されます。日付範囲を更新すると、他のフィルター値を保持したまま両端が 1 回の `onChange` で出力されます。`date-range` 入力とカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡します。`date-range` エントリに個別の `placeholder` を指定すると、共有の date-range プレースホルダーが上書きされます。数値のゼロを含め、片側のみが指定された範囲もアクティブとみなされ、リセットできます。`onReset` を使用すると、ホスト側で独自のデフォルト値を復元できます。

## レイアウトとユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

サイドパネル（左、右、上、下）です。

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

左右のアンカーには `width`、上下のアンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop でバリアントを指定できます。
- `temporary`（デフォルト）— オーバーレイ表示になり、バックドロップのクリックで閉じます
- `persistent` — コンテンツを押し出します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦方向に要素を積み上げるコンテンツラッパーです（一貫したセクションの `gap` と、オプションの `fill` を持ちます）。タイトルやパンくずリストのヘッダーはレンダリング**しません**。その上に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストには（前述の）スタンドアロンの `<Breadcrumbs>` コンポーネントを使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar`、現在のページ内の見出しには `DocSectionNav` を使用します。各ページを別タブで開けるように、安定した ID と `href` を指定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけのチャプターには `children` を指定し、`href` を省略します。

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

#### アクティベーション前に現在のページを復元する {#sidebar-position}

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用のイニシャライザを自動的に登録します。カスタムインデックスでも同じ動作を利用できます。ルート要素はスクロール可能な `nav` または `aside` の**内側**に配置し、サーバーとクライアントで安定したタイトルおよび先頭アイテム ID を使用してください。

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

Lumen はドキュメントごとに 1 つのイニシャライザを収集します。キーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集用レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型であり、`items` 配列を渡して使用します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、複数のパネルを同時に開けるようにするには `multiple` を渡します。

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

アイテムの形状は `{ id, title, subtitle?, content, icon?, disabled? }` です。利便性ラッパーの `<SimpleAccordion>` もエクスポートされており、外側のディープリンク用 `id` を SSR とハイドレーションの間でそのまま維持しつつ、`AccordionSummary` に決定論的な `useId()` ベースの `id` と `aria-controls` を割り当てます。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（汎用的な `<Animate type="fade-up">` エントランスラッパーはありません）。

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

SVG をインライン化し、CSS マスク経由で色を適用します（デフォルトでは `currentColor` を使用します。`sx` 経由でテーマトークンなどの任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとにアイコンを複製して書き出すことなく、アイコンに色味を付けることができます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 回マウントして、`useSettingsDrawer` フック経由で開きます（`open`/`onClose` prop を持つ単一の `<Settings>` コンポーネントはありません）。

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

状態は Prism 設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、localStorage に永続化されます。`<SettingsDrawer>` に `labels`（`title`、`reset`、`resetSettings`、`closeSettings`、`close`、`mode`、`colorMode`、`light`、`dark`、`system`）を渡すと、ドロワー見出し（paper の `aria-labelledby` に接続済み）、パネルコントロール、およびテーマモード名をローカライズできます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更履歴のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` の子として `<ChangelogEntry>` を構成します）。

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

すべてのインタラクティブコンポーネントで以下に対応しています。

- **フォーカス管理** — モーダルやドロワーでは `useFocusTrap`、閉じる際には `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）を使用します。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスでフル機能の操作が可能です。
- **ARIA ロール** — 適切な `role` / `aria-*` 属性を備えています。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けに、`srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）を提供しています。
- **モーションの軽減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン、入力フィールド、セレクトは MUI v9 のアクセシビリティ基盤を継承しており、標準で WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 では `ref` が props を通じて直接渡されるため、経由すべき **`forwardRef` ラッパーはなく**、呼び出し側のコードでも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントでは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側の使い勝手は同じであり、利用側で `useImperativeHandle` の定型処理を書く必要はありません。

## MUI v9 の slotProps {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）では、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。利用箇所を編集するタイミングで `slotProps={{ input: { … } }}` などへ移行してください。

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

以下のコントロールにはコンポーネントのバレルエクスポートを使用してください。マップやリサーチエディターなどの大規模な機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされているものの、ここまでに個別エントリがなかったコンポーネントです。架空の例ではなく実際のシグネチャとともに一覧化しています（重要なのはこれらが存在するという点です）。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` 上のウィンドウ化リスト。マウント時に行を計測するため**可変高さに対応**しており、行が展開してもスクロールが崩れません。スクロールや無関係な親の再レンダリングを跨いで行の計測キャッシュを維持するため、`getKey` を安定させ、並べ替え時には新しい `items` 配列を渡してください。Dialog 内など親に高さの上限がない場合は `maxHeight` を指定します（自動高さのビューポートが表示されたままになるよう、`'strict'` ではなく `contain: 'content'` を適用します）。`onEndReached` は `loadMoreThreshold` に対する実際のスクロール距離を計測し、しきい値到達ごとに 1 回発火します（末尾への追加後も範囲内に留まる場合は再度発火します） |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィ用コンテナ |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout) |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown`（`content-renderer` 内）はシンタックスハイライトを追加し、`MarkdownView`（`@omnitron-dev/prism/components/markdown-view`）はハイライト文法なしでサニタイズ済みの Markdown + HTML をレンダリングします。どちらも遅延 KaTeX 用の `math` を受け取ります |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずにセットから 1 つの絵文字を表示します（スタンドアロンサブパス `@omnitron-dev/prism/components/emoji`、Twemoji SVG の失敗状態は `native` グリフごとに分離されます） |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコン |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際にアイコンへフォールバックする `<Image>` |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に配置するアラート。フォームエラーのポリシーは[フォーム](./forms.md)を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダー不要のスナックバー（上位に `<PrismProvider>` がない画面向け） |
| `CustomPopover` | `{ … }` | `usePopover()` が対象とするポップオーバー |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数表示付きの重なり合うアバター |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャートとは独立して使用できる凡例行 |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトン |

### ナビゲーションの内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` がナビゲーション API であり、上記で説明しています。これらを構成するパーツ（`Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader`）もエクスポートされており、4 つのプリセットでカバーされないナビゲーション形状を構築できます。これらを使用するのはその場合のみにしてください。アクセシビリティ動作はプリセット側に組み込まれています。

### その他の関連ページ {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、および `MapCoverageLayer` には専用ページがあります（[マップ](./maps.md)）。`Field.*` 入力コンポーネントは[フォーム](./forms.md)で説明しています。

## 研究ドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持する Markdown → 型付きドキュメント → React の変換パスを追加します（また、非 Mermaid エンジンをソースブロックとして維持しつつ、Mermaid を読み込む前に厳格なテキストのみのフローチャートを受け入れる `embeddedMedia?: 'inline' | 'text'` をサポートしたスタンドアロン `ResearchDiagram` もエクスポートします）。`@omnitron-dev/prism/components/research/styles.css` を 1 回インポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートしています。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、診断情報を返します。ノード属性にはソース位置が保持されます。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` にはディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョニング付き prop バリデーションを備えた通常のホスト所有 React コンポーネントです。ソースから JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権を付与したりすることはできません。レジストリはプロセス全体の状態ではなく、各ドキュメントに属します。`TipTapRenderer` も `nodeRenderers` と `inheritRegisteredNodes` を公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効になります。

生の HTML やサポートされていない構文は、ソース診断情報とともに不活性のまま維持されます。サポートされていないダイアグラムエンジンはソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効化し、展開回数・サイズ制限のもとで実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされ、独立した SVG 画像として表示されるため、ドキュメント側が制御する CSS をページに挿入することなくレイアウトスタイルを保持できます。アクティブな要素やリンクは削除され、ブラウザの画像境界によってスクリプト実行や外部リソースの読み込みが無効化されます。テーマの変更はシリアライズされます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールする前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` と `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカー、名前空間付きフラグメントリンク、および Docusaurus スタイルのコールアウト（`:::tip[Title]`、`:::tip "Title"`、`:::tip{title="Title"}`、余分なコロンを用いたネストされたコールアウト、対応しないリテラルの開始記号、コード・数式・生 HTML 内の無傷のフェンス、完全な HTML コメントや単純な対になった `<div>` の直後にあるコールアウト）を使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリングでは、`@omnitron-dev/prism/components/content-renderer` の `Markdown` および `@omnitron-dev/prism/components/markdown-view` の `MarkdownView` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能に保ちつつ画像の説明を表示できます。ソース / AST / ブロック / エッジの制限は受け入れる入力量を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホスト側のアクセシビリティ、リソース、ネットワーク、および権限ポリシーを独自に遵守する必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが管理します。不明なブロックや失敗したブロックは、検証成功を装うのではなくソースをそのまま保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用し、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットのコントラクトを備えたブロック指向の科学エディターです。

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

`initialSource` は意図的に初期値として扱われており、キー入力ごとに制御される文字列ではありません。別の版を読み込む場合や競合を明示的に調整する場合は、React の `key` を差し替えてください。`onChange` は同期的なイミュータブル `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンスされた更新を待つ必要はありません。内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合管理、およびコラボレーションはホストが管理します。

| プロパティ | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショット。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()`。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限。研究パーサーのグローバル上限によって制限されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビューラベル。 |
| `widgets` | 明示的かつスコープ指定された `ResearchWidgets` レジストリ。 |
| `insertions` | ホストから追加で供給される `{ id, label, source, keywords? }` ブロックレシピ。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルト `true`）。非表示時でもキーボードコマンドは利用可能です。 |
| `className`, `sx` | テーマ互換の表示カスタマイズ。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、および未対応の構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターでは、ホバー中または選択中のブロックに対して挿入やブロックメニューを利用できます。グリップをドラッグして並べ替えを行うか、タッチデバイスではメニューを使用してください。Ctrl/Command + Alt + Up/Down を押すと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否して、移動された段落内のカーソル位置を保持します。個別のブロック操作はそれぞれ独立したアンドゥステップとなり、前後の文字入力とは分離されます。`blockMenu` と `dragBlock` のラベルはローカライズ可能です。ドキュメント全体に対してマウントされるガターは 1 つだけであり、科学コンテンツが 2 つ目の編集可能 DOM ツリーにコピーされることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作として扱われます。`readOnly` に切り替えると、開いている編集ダイアログが閉じられ、トランザクションコマンドがロックされます。未対応のテーブル結合（span）や予算超過の操作は、暗黙的に平坦化や切り詰めを行わずに拒否されます。ProseMirror フィルターがドキュメント編集、ブロックソース編集、またはリンク編集のトランザクションを拒否した場合、エディターは `source_rejected` を発生させ、ユーザーの入力を保持したままダイアログを開いた状態にします。

変更されていないブロックは、元の改行コードと構文をそのまま保持します。編集された対応ブロックは、Markdown エスケープを伴ってシリアライズされます。これは、あらゆる編集後に厳密なバイト単位の保存を保証するものでは**ありません**。HTML クリップボード転送によって通常の Markdown が正規化される場合があります。数式アトム、不透明な科学ソース、および対応する書式は保持されます。参照スタイルリンク、列揃えテーブル、および未知の構文は、破壊的な近似変換を行わずにソースブロックのまま残ります。セッションのブロック ID は安定した公開 ID や引用 ID ではないため、不変の版 ID とソースロケーターはアプリケーションのモデル側で保持してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントを React が再レンダリングすることはなく、未変更ブロックのシリアライズ結果はイミュータブルな ProseMirror ノードごとにキャッシュされます。シリアライズと構造検証にはドキュメント規模に比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザの入力遅延はパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズに対する保証はありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きの知識関係を扱うための設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。関係（relation）は順序付きかつ名前付きの入出力オカレンスを持つファーストクラスノードとして表現され、無関係なペアごとのエッジに平坦化されることはありません。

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

コンポーネントは関係の妥当性を保証しません。引用、仮説、導出、その他の関係のどれを表すかはホスト側で決定します。異なるロールで同一の参加者が複数回登場する場合も保持され、循環（サイクル）も許容されます。入力バリデーションでは重複した ID と未解決参照（ダングリング参照）を拒否します。エンティティ ID と関係 ID は独立した名前空間を持ちます。

| プロパティ | 用途 |
| ---- | ------- |
| `data` | エンティティと関係を含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティノードと関係ノードの合計上限。デフォルトは 300。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージ。 |
| `onSelect` | 選択解除を含むエンティティまたは関係の選択イベント。 |
| `layout` | `KnowledgeProjection` に対してホストが指定する座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標変更。セマンティックなグラフ変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト用のホストインスペクター。 |
| `height` | マップの高さ。デフォルトは 560px。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間における最小間隔。デフォルトは 8。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位）。デフォルトは 240。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールを押すとアクセシブルなフルスクリーンワークスペースが開き、選択状態とレイアウトを維持したまま、ダイアログのアクセシブル名は表示されているグラフタイトル（`aria-labelledby`）から取得されます。Escape キーまたは折りたたみ操作でダイアログを閉じると、キーボードフォーカスが展開ボタンに戻ります（これらのコントロールは `labels.title`、`labels.expand`、`labels.collapse` でローカライズできます）。キーボード操作可能なインデックスコントロールとリストビューにより、空間ナビゲーションの代替手段が提供されます。境界付きの近傍（neighbourhood）では、すべての端点と揃っている場合にのみ関係が取り込まれ、省略された関係は UI 上で明示的に報告されます。大規模なグラフはユーザーが近傍を選択するためのインデックスから開始されますが、そのビュー上でエッジが表示されていなくても関係が存在しないことを意味するわけではありません。認可済みのデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を表すものではありません。座標を指定する場合は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは 1 つの計測済み配置レイヤーを共有します。重複する参加者を含め、すべての順序付きオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスを計測し、長いロール名を折り返して、他のラベルやノードと重ならない位置にボックスを配置します。位置をずらしたラベルには、自身のパス中点へ向かう点線の引き出し線が付きます。配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを保証したり、位置によって意味的な優先度を表現したりするものではありません。

パス、テキスト、フォント、またはノードの寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同じワールドジオメトリを変換します。全体表示（fit）コントロールはノード境界外のラベルも含めて収め、その後の編集ではユーザーのビューポートを維持します。取り込まれたすべてのエッジはマウントされたままになるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。ただし、`visibleBudget` による取り込み済み接続投影の制限は引き続き適用されます。線を選択すると、その関係と完全な順序付きポートリストを確認できます。検索可能なインデックスもキーボード操作用の代替手段として引き続き利用可能です。フォーカスを維持しながらネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジン選定とスコープ {#engine-choices-and-scope}

科学エディタは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルを導入しない設計になっています。BlockNote は ProseMirror 上に既製のブロック操作体験を提供し、Lexical は別のエディタ状態とプラグインシステムを備え、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。このワークロードにおいて、いずれも自動的に高速になるわけではありません。採用したアプローチでは、Prism のホスト側が管理する MUI デザイン、Markdown の保持、および科学向けレンダリングを単一のコントラクトに統合しています。トランザクション購読と分離された React レンダリングの設計には、Tiptap の[パフォーマンスガイド](https://tiptap.dev/docs/guides/performance)を参考にしています。

インスペクト可能なインタラクティブ関連図には React Flow を使用しています。安定したノードコンポーネント、メモ化されたプロジェクション、および境界付きビューの設計には、その[パフォーマンスガイド](https://reactflow.dev/learn/advanced-use/performance)を参考にしています。Cytoscape や Sigma などの Canvas または WebGL レンダラーも、実際の規模を計測したうえで集約ビュー向けのホストレベルの選択肢として引き続き採用可能です。現在のコンポーネントは、無制限の数百万ノード向けキャンバスでも意味推論エンジンでもありません。どちらのコンポーネントもアプリケーション側が管理するラベル、データ、ポリシー、拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism リサーチエディタは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースです。有償の Tiptap Notion テンプレートは含まれていません。ブロック操作のスタイルは、ストレージ形式や証明モデルではありません。リアルタイムコラボレーション、永続的なブロック識別子、オフライン下書き、ドメイン固有のセマンティックコマンド、および証明チェックには明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザ受け入れテストスイートは、実際のドラッグ操作、キーボード移動、狭幅のダークレイアウト、アクセシビリティ、および正確なシリアライズ済みソーススナップショットを網羅しています。別の 2000 ブロック入力サンプルでは、beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルの診断計測値であり、実環境での INP や最速エディタであることを主張するものではありません。

### その他のエクスポート済みコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gzip 圧縮済みデータセット。ルート単位のスコープに保つため、このサブパスからインポートしてください） |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | ピッカーの検索カタログを含まない単一絵文字グリフレンダラー |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | シンタックスハイライト用文法を含まないサニタイズ済み Markdown + HTML レンダラー（遅延読み込み KaTeX 用の `math` をサポート） |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | アスペクト比対応画像およびアクセシブルなアバター／バナー操作ボタン（`CameraIcon`、`dimEmpty`、`dragging`） |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | 日付／時刻ピッカーやエディタバンドルを含まない独立したファイルアップロード用フォームフィールド |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` 向けの、`sm` 未満で利用できる再利用可能なモバイルボトムシートスタイル |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | アイコンや削除コントロールを縮小させずにスペースなしの長いラベルを折り返す、オプトインのチップスタイルヘルパー |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` テキストフローチャート許可リストを備えたスタンドアロンの Mermaid 図ブロック |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre コントロール周辺で優先順位付き・重複なしの地図ラベル配置 |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | エディタ依存関係なしの読み取り専用構造化 TipTap 表示 |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | 区別可能な SVG シェイプを備えた、アクセシブルな共有範囲の数値比較テーブル |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカスを保持する、アクセシブルな不透明カーソルページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | サーバー中立で正確な 10 進数・通貨数量フォーマットヘルパー（`COIN_DISPLAY_DECIMALS`、`COIN_WIRE_DECIMALS`、`getCoinDecimals`、`getCoinWireDecimals`、`sumDecimalStrings`、`subtractDecimalStrings`、`formatCoinAmountList`） |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React や MUI に依存しないサーバー中立のアップデートモニターファクトリ |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応のスクロール矢印を備えた CSS スクロールスナップ水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `later` → `soon` → `urgent` → `overdue` と遷移し、`<time>` ツールチップを備えたロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを維持するローディング状態を備えた折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御／非制御アコーディオン状態ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令的エラーバウンダリトリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## オプトインのコンポーネントインポート {#opt-in-component-imports}

Console は専用のパッケージエントリポイント経由でコンポーネントをインポートします。公開ビルドでは各エントリに JavaScript と型宣言の両方が含まれているため、アプリケーションは地図やリッチテキストエディタを読み込むことなく、ナビゲーション、フィードバック、データテーブルを使用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer`（さらに `content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの専用 `*/styles.css` スタイルシートサブパスも含みます）。

`PrismProvider` とそのコアフックには `@omnitron-dev/prism/core`（または `stylis-plugin-rtl` を使わない固定 LTR アプリ向けの `@omnitron-dev/prism/core/ltr`）、軽量な MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用してください。また、クライアント UI の依存関係を避ける場合は、サーバー中立の `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` を使用してください。ルートバレルも引き続き互換性を保ちますが、オプトインインポートを利用することで、コンシューマーは依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されるページ全体のコンポジット
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` + スキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 個の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
