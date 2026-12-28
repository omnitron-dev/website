---
sidebar_position: 2
id: "ja/frontend/prism/components"
slug: "/ja/docs/frontend/prism/components"
title: "コンポーネントカタログ"
description: "Prism のウィジェットに関するコンポーネント別リファレンス。"
locale: "ja"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# コンポーネントカタログ {#components-catalog}

タスクを選択し、サンプルを試してから **Source code** を開いて TypeScript を確認してください。
このリファレンスは JavaScript が無効な環境でも閲覧できます。

| タスク | 参照先 |
| --- | --- |
| エラーを説明する、または進行状況を表示する | [ステータスとフィードバック](#status--feedback) |
| 下書きを失わずにリロードを提案する | [更新通知](#update-notices) |
| レコードを表示する | [データ表示](#data-display) |
| 画面間を移動する | [ナビゲーション](#navigation) |
| 入力を収集する | [フォーム](#input--form) |
| ページを配置する | [レイアウトユーティリティ](#layout--utility) または [ページレイアウト](./layouts.md) |
| ドキュメントワークスペースを組み立てる | [ドキュメントレイアウト](#doclayout) または [リサーチワークスペース](./research.md) |

画面全体のセクションには [ブロック](./blocks.md) を使用してください。
コンポーネントを統合する前に、[インポート](#per-component-subpaths) と [キーボード操作](#accessibility--across-the-catalog) を確認してください。

## ステータスとフィードバック {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

このサンプルは有効な状態から開始します。**Show validation error** を選択して
`FormAlert` を確認してください。表示されるメッセージはこのサンプル固有のものです。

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
| ---- | -- | ---------- | ---- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | アイコンと色を決定します |
| `title` | `ReactNode` | — | 太字の先頭行 |
| `onClose` | `() => void` | — | 閉じるボタンを描画します |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | 視覚的な強調度 |
| `icon` | `ReactNode \| false` | （自動決定） | 上書き（非表示にする場合は `false`） |
| `closable` | `boolean` | `false` | 閉じるボタンを表示します |

**`<FormAlert>`** は**インライン**のフォームエラー用の標準サーフェスです（toast や snackbar は
一時的なバックグラウンドイベント用です）。デフォルトで `severity="error"` が設定されており、
メッセージは **children** として渡します（`error` prop はありません）。`react-hook-form` と
組み合わせる例は以下のとおりです。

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

新しいビルドが到着してもエディターをマウントしたままにしてください。アプリケーションごとに
1 つのモニターを作成し、その通知をルーターの上に描画します。リーダーはアプリケーション側で
用意します。この例では、サーバーが `/build.json` で `{ "version": "…" }` を公開し、
HTML に一致する `<meta name="build">` が含まれていることを想定しています。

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

上記のリーダーはビルド ID のみを比較します。メンテナンスには、保留（hold）を
明示的に許可または終了する信頼済みステータスエンドポイントを使用してください。
ブロック応答を有効にする前に、各状態の表示方法を決めておいてください。

| スナップショット | ユーザーに表示される内容 | 変化するタイミング |
| --- | --- | --- |
| `current` | 通知なし | 初回読み取り前の初期サーバースナップショットでもあります。 |
| `scheduled` | ブロックしないお知らせ | オプションの `checkAt`（エポックミリ秒）により再読み取りを要求します。この時刻に到達しても保留は開始されません。 |
| `holding` | 必須の `title` を持つモーダル | 検証済みステータス、または認証済みメンテナンス拒否後の `updates.hold(data)`。 |
| `unconfirmed` | ブロック中の通知が開いたままになる | 保留中に読み取りが失敗したか、接続が失われました。`updates.refresh()` を提供してください。 |
| `available` / `load-error` | 提供されたアクションを伴う非ブロック通知 | 異なるビルド、または Vite のプリロードエラー。リソースエラーだけでは更新は証明できません。 |

`useUpdateMonitor` は、コンポーネントのライフサイクルに合わせてオブザーバーを開始および解放します。
デフォルトの間隔は通常時 60 秒、ブロック中 5 秒です。読み取りは 5 秒でタイムアウトします。
非表示タブまたはオフラインタブではポーリングを停止し、復帰時に再確認します。読み取り失敗だけでは
保留は解除されません。フォームはモーダルの背後にマウントしたままにしてください。Escape キーや
バックドロップのクリックでは閉じられません。モニターがタブをリロードしたり、ユーザーの操作を
再試行したりすることはありません。
[Console が失敗したルートをどのように処理するか](../../omnitron/console.md#publishing-console-updates)も参照してください。

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` は `<NotificationCenter>` もエクスポートしています。
これは Console および共同リサーチワークスペースで使用される、キーボード操作に対応した通知ダイアログです。
ダイアログを開いても項目が自動的に既読になることはありません。ホスト側で認可済みかつ
ページネーション済みの `items: NotificationCenterItem[]`、`unreadCount`、`unreadOnly` フィルター状態、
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

一時的なグローバル通知です。`<PrismProvider>` はスナックバーのホストを自動的にマウント**しません**。
`useSnackbar()` を呼び出す前に、アプリを `<SnackbarProvider>`（`@omnitron-dev/prism/components/snackbar`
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
| ---- | -- | ---------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }`（MUI `SnackbarOrigin`） | — |
| `key` | `string \| number` | — |

`useSnackbar()` は `success` / `error` / `warning` / `info` / `close` のショートカットも公開しています。
`<SnackbarProvider>` では `defaultDuration`、`defaultPosition`、`maxSnackbars`、および `sx` を設定できます。

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="ja" />

`<ConfirmDialog>` は制御コンポーネントです。`open` / `onClose` / `onConfirm` を渡してください
（`useConfirmDialog` フックはありません）。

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

`onConfirm` は非同期関数にできます。解決するまでスピナーを表示するには `loading` を
渡してください。プリセットの `<DeleteDialog>` もエクスポートされています。

証拠をスクロールしている間もタイトルと決定ボタンを表示したままにする必要がある長時間の
運用レビュー向けに、`@omnitron-dev/prism/components/confirm-dialog` は `<ReviewDialog>` もエクスポートしています。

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
`useOverlayFocusReturn` によってトリガーへフォーカスが戻ります。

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

Prism テーマが統合された標準の MUI ツールチップです。単一の子要素をラップしてください
（フラグメントは不可）。

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="ja" />

ビューポート全体のローディングバーです。典型的な用途は Suspense のフォールバックです。

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

ポータル経由で描画するには `portal` を渡し、進行状況インジケーターを上書きするには
`slots.progress` / `slotProps.progress` を使用してください。`SplashScreen`（ブランド付きの
フルスクリーン表示）および `Spinner`（インライン表示）もエクスポートされています。

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="ja" />

データの読み込み中に表示するアニメーション付きプレースホルダーです。

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` は MUI の Skeleton（`variant`: `text` / `circular` / `rectangular`）を
ラップしています。複合プレースホルダーには専用の `<CardSkeleton>` および
`<TableSkeleton>` エクスポートを使用してください。

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="ja" />

親しみやすい空状態カードです。空になる可能性のあるすべてのリストで使用してください。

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

`illustration` と `icon` はどちらも `ReactNode` を受け取ります（組み込みの名前付きイラストは
ありません）。`icon` は円形のカラーラッパー内に描画され、`illustration` はそのまま描画されます。
プリセットバリアントとして `SearchEmptyContent` と `LoadingEmptyContent` があります。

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
捕捉しません（それらはグローバルの window エラーハンドラーに渡されます）。`fallback` を
省略すると、組み込みのエラー画面（開発モードではスタック詳細付き）が使用されます。

アウトレットの周囲にルート境界を配置し、永続的なエディターはその外側に保持してください。
新しい `resetKeys` の値が失敗を引き起こした場合、境界はフォールバックを 1 回だけ表示します。
その後にキーが変更されると、すでに表示されているフォールバックがリセットされます。これにより、
同じ更新中に失敗したルートが再試行されるのを防ぎます。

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

リニア型とサーキュラー型のバリアントがあり、確定モード（determinate）と不確定モード（indeterminate）の
両方に対応しています。（単一の `<Progress>` エクスポートはないため、具体的なコンポーネントを選択してください。）

`CountdownRing` は継続時間ではなく**期限**（`Date` または ISO 文字列）に向けて
カウントダウンします。そのため、継続時間タイマーでは正しく扱えない再マウントやバックグラウンドタブでも
正確に動作します。`totalMs` は塗りつぶし割合の分母としてのみ使用され、省略するとリングは
満タンから開始します。`warningThresholdMs` を下回ると `warningColor` に切り替わり、
期限を過ぎると `expiredColor` に切り替わります。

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

`StatCard` は `label` と `value`（どちらも必須）に加えて、`change`（増減の向きとともに描画されるパーセンテージ）、`icon`、`color`、`subtitle`、`loading` を受け取ります。`Omit<CardProps, 'children'>` を継承しているため `title` も有効なプロパティ（`Card` から継承）ですが、これは統計値ではなく*カードヘッダー*を表します。`title` と `total` を渡したタイルではヘッダーの下に空の統計値が表示されるため、誤った組み合わせでも一見して壊れているようには見えません。幅の狭いコンテナでは、`StatCard` はインラインコンテナクエリ（`containerType: 'inline-size'`、`icon` が指定されている場合は `containIntrinsicInlineSize: '12rem'`）を使用します。これによりテキスト列は適切に折り返され（`minWidth: 0`、`overflowWrap: 'anywhere'`）、ローディングスケルトンの最大幅は `maxWidth: '100%'` に制限され、装飾用の `icon` ラッパー（`aria-hidden="true"`）は `10rem` 未満で自動的に非表示になります。

| プロパティ | 型 | デフォルト | 備考 |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | 見た目の強調度 |
| `title` | `ReactNode` | — | カードヘッダーのタイトル |
| `subheader` | `ReactNode` | — | カードヘッダーのサブタイトル |
| `headerAction` | `ReactNode` | — | ヘッダー右上のスロット |
| `actions` | `ReactNode` | — | フッターのアクション行 |
| `disablePadding` | `boolean` | `false` | コンテンツのパディングを無効化 |

`Card` は MUI の `Card` を継承しているため、MUI のプロパティ（`onClick`、`elevation`、`sx` など）はそのまま渡されます。`CardSection` と `StatCard` もエクスポートされています。通常、カードは `<Grid>` 内に配置します。`<Card>` 自体はレイアウトを管理しません。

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
| `src` | `string` | — | 画像 URL。未指定時はイニシャルにフォールバック |
| `name` | `string` | — | イニシャルと alt テキストに使用 |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | ステータスインジケーターのドット |
| `badge` | `ReactNode` | — | 角のバッジ（件数など） |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

フォールバックは**決定的（deterministic）**です。同じ名前からは常に同じ色とイニシャルが生成されるため、写真がなくてもユーザーを視覚的に識別できます。

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="ja" />

`<Badge>` は MUI の Badge をラップしています（`badgeContent` / `variant="dot"` を使用します）。件数オーバーレイを表示する場合は、`count` / `max` を持つ `<CountBadge>` ヘルパーの方が扱いやすく、`<StatusDot>` は単体のステータスドットを描画します。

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

`max` は表示値の上限を設定し、`+` の接尾辞を付けます（`99+`）。`variant="dot"` は数値を表示せず色付きのドットのみを表示します。

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="ja" />

低レベルのテーブルコンポーネントです。ほとんどのアプリケーションのテーブルには、フィルタリング、ソート、ページネーション、行アクションを備えた [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) または `<AdminDataTable>`（`components/admin-filters` から再エクスポート）の使用をおすすめします。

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

Prism 0.4.13 以降では、各レコードを識別する列に `rowHeader: true` を設定してください。そのセルはネイティブの行ヘッダーになるため、スクリーンリーダーが別の列の測定値を読み上げる際にもレコードを識別できます。
また、このコンポーネントは `selectable`、`sortable`、`paginated`、`loading` の各プロパティもサポートしています（`TableProps` を参照してください）。`Table` と `AdminDataTable` はどちらも、ローカライズ可能な `scrollLabel` を備えた境界付きのキーボードフォーカス可能な `TableViewport` を使用します。
ページネーションはスクロール領域の外側に配置され、コンテナ幅に適応します。
`maxHeight` によって行の高さが制限されます。スティッキーヘッダーのセルには不透明なテーマサーフェスが使用されます。
`onRowClick` が設定された行は、行自体にフォーカスがあるときに Enter キーおよび Space キーを受け付けます。
ネストされたコントロールからのキーボードイベントは元の動作を保持します。

見やすい列幅を確保するには、`TableColumn.minWidth` またはテーブルの `sx` を使用してください。
`AdminDataTable` はテーブル全体の `minWidth` と個々の列の `ColumnDef.minWidth` を受け付けます。MUI テーブルを組み合わせて構成する場合は、同じビューポートを直接再利用できます。

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

ページネーションは `TableViewport` の外側に配置してください。`TableViewport` はスクロール領域のみを提供するものであり、行データ、ソート、または二重のページネーション実装を提供するものではありません。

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

`useChart` は指定されたオーバーライドを Prism テーマのデフォルト値（色、グリッド線、ツールチップ、フォント）にマージします。テーマの一貫性を保つため、生の ApexCharts オプションを直接渡すのではなく、必ず `useChart` を経由してください。

スタンドアロンの `components/chart` エントリにより、チャートをアプリケーションのメインコンポーネントバレルから切り離すことができます。プロットライブラリは遅延ロードされます。数値で高さを指定すると、読み込み中もプロット領域が確保されます。ラッパーは flex/grid ワークスペース内で縮小可能です。
ツールチップと凡例は、カスタム CSS 変数プレフィックスを含め、アクティブなテーマを継承します。`prefers-reduced-motion` が有効な場合、呼び出し元がアニメーションを有効にしていてもアニメーションは無効化されます。

運用時の時系列データには、直線、明示的な単位、およびローカル／UTC 時刻ラベルを使用してください。欠損サンプルには `{ x, y: null }` を使用し、ゼロで代用したり長い空白区間を線で結んだりしないでください。アクセシブルな名前（`role="img"`、`aria-label`）を提供し、正確な値が重要な場合は表形式の代替手段も用意してください。選択コントロールは、画像の外側にある通常のキーボード操作可能なボタンにする必要があります。`ChartLegends` は長いラベルを折り返します。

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
| `autoplayInterval` | `number`（ms） | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number`（px） | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="ja" />

`useLightbox` で開閉状態とインデックス状態を管理し、`getLightboxProps()` を `<Lightbox>`（`slides` 配列を受け取ります）にスプレッド展開して渡します。`controller` プロパティはありません。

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

キーボードナビゲーション（矢印キー、Esc）、ズームコントロール、サムネイル、カウンター、オプションのダウンロード／共有ボタンを備えています。

### マップ上の地点ピッカー {#map-point-picker}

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

`ratio` によるアスペクト比コンテナ（レイアウトシフトを防止）、エラー時のフォールバック（`fallbackSrc` URL または `fallback` ReactNode）、デフォルトの遅延読み込み（`disableLazy` で無効化可能）、およびオプションの読み込み中 `placeholder` を追加します。（プロパティ名は `aspectRatio` ではなく `ratio` です。）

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

各タグは `{ id, name, slug, postCount, … }` の形式であり、クラウドは `postCount` に比例してタグのサイズを調整します。`variant="list"` を指定すると、代わりにランキングリストとして描画されます。`onTagClick` には完全なタグオブジェクトが渡されます。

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | パンくずのリンク列 |
| `heading` | `string` | — | パンくずの上部に表示するページ見出し |
| `activeLast` | `boolean` | `false` | 最後のパンくず項目をクリック可能なままにする |
| `backHref` | `string` | — | 見出しの前に戻る矢印を表示する |
| `action` | `ReactNode` | — | 右側のアクションスロット |
| `linkComponent` | `ElementType` | — | クライアントサイド遷移用のルーター `Link` |

パンくずリンクをクライアントサイド遷移に保つには、`linkComponent`（例: react-router の `Link`）を渡してください。上位の項目には実際の遷移先を指定し、現在のページには `href` を設定しないでください。現在のページは `aria-current="page"` で通知されます。このサイトには、ハイドレーション前でもアクティブなテーマで両方の階層を読みやすく保つ Prism の補正が含まれています。

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="ja" />

ドロップダウンメニューです。`<IconButton>` や任意のトリガーと組み合わせて使用します。

`<Menu>` は設定駆動型です。`items`（`MenuItemDef[]`）を渡し、開閉状態やアンカー状態は `useMenu` フックで制御します。`<MenuItem>` や `<MenuDivider>` といった子コンポーネントはありません。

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

各項目の構造は `{ key, label, icon?, onClick?, danger?, shortcut?, type? }` です。右クリックメニュー用の `<ContextMenu>` バリアントもエクスポートされています。

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="ja" />

深い階層のナビゲーションを持つサイト向けの複数列ドロップダウンです。設定駆動型であり、`data` 配列を渡して使用します（`<MegaMenuColumn>` 子コンポーネントはありません）。自動切り替えの `MegaMenu`、または明示的な `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` バリアントを使用してください。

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

ナビゲーションハブ向けのコンパクトなカードです。`<NavCard>` は（`href` ではなく）`to` + `linkComponent` を介して遷移し、`icon` には `ReactNode` を指定します。`<NavCardGrid>` は（固定の `columns` 数ではなく）`minTileWidth` に基づいて自動的に折り返します。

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

サイドバーナビゲーションのビルダーです。`<DashboardLayout>` が内部的にこれを使用していますが、単体でも使用できます。

省略可能な `subheader` と `items` 配列を持つセクションの配列を `data` プロパティとして渡すことで駆動します（アクティブ状態はルーターから自動的に導出されます）。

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

明示的なレイアウトバリアントとして `NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` があります。

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="ja" />

ページ上部のローディングバーで、ルート遷移中に表示されます。ルーターから現在の `pathname`（および任意で `search`）を渡すと、それらが変更されたときに完了します。

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay`（デフォルトは 100ms）により、高速な遷移時のちらつきを防ぎます。

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="ja" />

`<Stepper>` は設定駆動型です。`steps` 配列を渡して使用します（個別の `<Step>` コンポーネントはありません）。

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

デフォルトは水平方向です。サイドステッパーにする場合は `orientation="vertical"` を渡してください。`StepperActions` + `useStepper` で「次へ」「戻る」「リセット」の連携に対応します。

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="ja" />

個別の `<Tab>` コンポーネントはありません。`{ value, label, content }` の `tabs` 配列を渡すか、子要素として `<TabPanel>` を組み合わせてください。`<Tabs>` は各パネルの `value` / `label` からタブストリップを構築し、アクティブなパネルを描画します。`onChange` には新しい値が直接渡されます。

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

コンポーネントの外部でアクティブな値の状態を管理する必要がある場合は、`useTabs` フックを使用できます。

非制御タブでは、有効な項目が選択されます。すべての項目が無効な場合、アクティブなパネルはなくなります。読み取り専用プレビューやハイドレーション待ちのビューでは、選択状態を制御された `value` と `onChange` の状態で保持してください。`disabled` が入力を防いでいる間も選択されたコンテンツは読み取り可能なままとなり、その後タブを有効化するとその選択が維持されます。

個別に閉じられるタブにするには、各項目に `closable: true` を設定し、`onClose(value)` を指定してください。閉じるアイコンはそのタブの一部であり、タブにフォーカスがある状態で **Delete** キーを押すと閉じるリクエストが発生します。閉じるアイコンをクリックしても、非アクティブなタブは選択されません。`closeDisabled` は選択を可能にしたまま閉じる操作を一時停止し、`closeLabel` はローカライズされたアクセシブル名を指定します。同じオプションは子要素の `TabPanel` でも機能します。閉じる操作はあくまでリクエストであり、確認や削除、および制御モードでの選択管理は呼び出し側の責任となります。削除後、フォーカスは次の利用可能なタブに移動し、最後のタブを閉じた場合は前のタブに移動します。すべてのタブが削除された場合、呼び出し側は作成コントロールまたはその他の論理的な次のアクションにフォーカスを移す必要があります。デフォルトのタブは閉じられないままです。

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

コンテンツを `<ScrollSpyProvider>` で囲み、追跡対象の各領域を `<ScrollSpySection id="…">` でマークし、`useScrollSpy()` フックから表示中のセクション（`activeId`）を読み取って独自のナビゲーションを駆動します。オールインワンの `<ScrollSpy items={…}>` ナビゲーションウィジェットはありません。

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

`activeId` を通じてどのセクションが表示中かを追跡します。ドキュメントページで使用されています。

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="ja" />

ルートが変更されるたびにウィンドウを先頭までスクロールバックします。ルーターから現在の `pathname` を渡してください。

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

（これはナビゲーション時にスクロールをリセットするものであり、フローティングの「トップへ戻る」ボタンではありません。そちらについては `useBackToTop` フックを参照してください。）

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="ja" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

ネイティブスクロールのクロスブラウザ対応スタイリングです。高精度ポインターでは、サムは待機中に透明になり、コンテナへのホバーまたは内部へのキーボードフォーカス時に表示されます。表示・非表示によってスクロールポートのサイズが変わることはありません。タッチ入力および強制カラーモードでは、ネイティブコントロールが見つけやすい状態に保たれます。

`autoHide` のデフォルトは `true` です。サムを常に表示するには `autoHide={false}` を設定してください。`hideScrollbar` はスクロール機能を維持したままバーを明示的に非表示にします。共有 CSS ベースラインにより、ネストされたオーバーフロー領域にも同じ動作が適用されます。

## 入力・フォーム {#input--form}

### `Field`（名前空間: `Field.Text`、`Field.Select`、…） {#field}

<PrismExample example="field" hydrate="visible" locale="ja" />

`Field` は react-hook-form と統合された入力コンポーネントの**名前空間**です。
単一のポリモーフィックな `<Field>` 要素ではなく、`<Field.Text>`、`<Field.Select>`、`<Field.Number>` などを使用します。各フィールドは周囲の react-hook-form `FormProvider` から `name` で値を読み取ります。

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

各テキストフィールドは MUI の `TextField` の props に加えて、以下を拡張しています。

| Prop | 型 | 備考 |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form のフィールドにマッピングします（必須） |
| `rules` | `RegisterOptions` | フィールドごとの react-hook-form バリデーションルール |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI の `TextField` から継承されます |

フォームを [`<SchemaProvider>`](./forms.md) でラップすると、Zod スキーマのメッセージがフィールドに伝播します（i18n 対応）。`rules` を指定するとフィールドごとに上書きできます。

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="ja" />

小さなステータス／カテゴリ用チップです（HTML フォームの `<label>` ではありません）。ステータスピルには `color` + `variant` を使用します。プリセットとして `StatusLabel` と `BooleanLabel` が用意されています。

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

分離されたエントリーポイントは `@omnitron-dev/prism/components/label` です。バリアントは `soft`（デフォルト）、`filled`、`outlined`、`inverted` があります。色付きのソフトラベルは、ペーパー色単体ではなく、テーマのペーパーサーフェス上に合成された半透明の塗りを基準にコントラストを測定します。必要に応じて Prism の拡張トーン・スケールを用い、小さいテキストに対して少なくとも 4.5:1 のコントラストを持つトーンを選択します。これにより、ダークモードで反転されたトーンロールを持つプリセットも適切に処理されます。`inverted` ラベルは、比較対象として白のサーフェスを使用します。

色はテーマの CSS 変数とカスタムプレフィックスにバインドされたままになります。適切なトーンを持たないプレーンな MUI パレットや、ブラウザーによってのみ解決できるブランドカラーは、セマンティックテキストにフォールバックします。`sx` で表示を上書きできますが、サーフェスやテキストの色を変更する場合は結果のコントラストを確認してください。色と併せて文字によるステータス表現を維持し、拡大・縮小される可視化要素内では判読しやすいテキストサイズを使用してください。

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="ja" />

クリアボタン付きのデバウンス検索入力コンポーネントです。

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

`debounce > 0` の場合、ユーザーが入力を止めてから指定されたミリ秒後に `onChange` が発火します（生の文字列を受け取ります）。これにより、呼び出し箇所ごとに `useDebounce` を配線する手間が省けます。クリアボタンは組み込まれています。`aria-label` はプレースホルダーとは独立して入力欄に名前を付け、`clearTooltip` はクリアボタンに名前を付けます。

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="ja" />

`<DateRangePicker>` は `useDateRangePicker` フックによって駆動されるダイアログです。フックの戻り値をスプレッドして渡します（日付は Day.js の値です）。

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

`variant` は `'input'`（デフォルト）または `'calendar'` です。ダイアログをローカライズするには `translations` を渡します。2 フィールドのインラインフォームである `<DateRangeInput>` もエクスポートされています。

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="ja" />

「どのくらいの期間か」（TTL やタイムアウトなど）を入力するためのコンポーネントです。値は**秒単位**の期間です（`null` = 永続／無期限）。

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` は `number | null`（秒）を受け取ります。単位文字列をローカライズするには `labels` を渡します。

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="ja" />

国旗表示と検索機能を備えた ISO 3166 国選択ドロップダウンです。**アセットフリー**であり、利用側が `options` リスト（および任意で `getFlagSrc` リゾルバー）を提供します。Prism 自体は国データをバンドルしません。

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

値および変更通知の値は、小文字の ISO 3166-1 alpha-2 コードです。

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

変更はエディターのトランザクション時に同期的に配信されます。高コストな永続化やプレビュー処理は、正規の下書き（authoritative draft）ではなくホスト側でデバウンスしてください。

保存形式は TipTap の JSON ドキュメントであり、編集／表示間での可搬性が高く、全文検索のインデックス化が可能で、生の HTML よりも安全です。（レンダラーのエクスポート名は `TipTapRenderer` です — 大文字の T に注意してください。）

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="ja" />

保存された TipTap ドキュメント、Markdown、または HTML を表示するには、専用のエントリーポイントを使用します。コンテンツにシンタックスハイライトされたコードが含まれる場合は、アプリケーションのエントリーポイントでスタイルシートを一度インポートしてください。レンダラーは受け取ったコンテンツに応じてフォーマットを選択します。

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`、`compact`、`className`、`sx`、`markdownComponents`、および `routerLinkComponent`（内部リンクをクライアントサイド遷移のままにするにはルーター対応の `Link` を渡します）。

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

各アクションは `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` の形式です。タイトルとキーワードによるあいまい検索（fuzzy-match）、矢印キー＋Enter での操作、Esc での終了に対応しています。制御モード（controlled mode）にする場合は `open` / `onOpenChange` を渡してください。

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="ja" />

管理テーブル上部に配置するフィルターツールバーです。`search`、`select`、`multi-select`、`date-range`、`boolean`、`number-range` の各フィルター種別に対応しています。状態は一元化されており、`filters`（`FilterConfig[]`）を宣言して単一の `values` オブジェクトを保持し、1 つの `onChange` で更新します。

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

各フィルターは `{ key, type, label, options?, … }` の形式です。このモジュールからは管理テーブル領域向けに `AdminDataTable`、`StatusChip`、`AmountCell` もエクスポートされています。（`<AdminFilters>` のエクスポートや、組み込みのビュー保存機能はありません。）コントロールは利用可能な幅の中で折り返されます。`search` フィルターは余白に合わせて伸び、セレクトや範囲指定のコントロールはオーバーフローする前に縮小します。ツールバーごとにデバウンスされた検索フィールドを 1 つ使用してください。

日付範囲は `<key>From` と `<key>To`、数値範囲は `<key>Min` と `<key>Max` を格納します。日付範囲を更新すると、他のフィルター値を保持したまま両端の値を 1 回の `onChange` で出力します。`date-range` 入力とカレンダーポップオーバーをローカライズするには、`<FilterToolbar>` に `dateRangeTranslations` と `dateRangePickerTranslations` を渡します。`date-range` エントリー個別の `placeholder` は、共通の日付範囲プレースホルダーを上書きします。数値の 0 を含む部分的な範囲指定もアクティブとみなされ、リセット可能です。`onReset` を使うと、ホスト側で独自のデフォルト値を復元できます。

## レイアウト・ユーティリティ {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="ja" />

左右上下に配置するサイドパネルです。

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

左／右アンカーには `width`、上／下アンカーには `height` を使用します（プリセットの `size` prop はありません）。`variant` prop によるバリアントは以下のとおりです。
- `temporary`（デフォルト） — オーバーレイ表示され、背景クリックで閉じます
- `persistent` — コンテンツを押し出して表示します
- `permanent` — 常に表示されます

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="ja" />

縦方向のスタック用コンテンツラッパーです（一貫したセクション `gap`、任意の `fill` を提供）。タイトルやパンくずヘッダーは**レンダリングしません**。上部に `<Breadcrumbs>` と見出しを組み合わせるか、レイアウトを使用してください。パンくずリストにはスタンドアロンの `<Breadcrumbs>` コンポーネント（前述）を使用します。

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="ja" />

ページ一覧には `DocSidebar` を、現在のページ内の見出し一覧には `DocSectionNav` を使用します。各ページには安定した ID と、別タブで開けるように `href` を指定してください。現在のページ ID は `activeId` として渡します。トピックをグループ化するだけの章には `children` を指定し、`href` を省略します。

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

静的な Lumen レイアウトでは、`DocSidebar` が現在のページ用の初期化処理を自動的に登録します。カスタムインデックスでも同じ動作を利用できます。そのルートをスクロール可能な `nav` または `aside` の**内部**に配置し、サーバーとクライアント間で安定したタイトルおよび最初の項目 ID を使用してください。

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

Lumen はドキュメントごとに 1 つの初期化処理を収集します。これはキーボードフォーカス、サイドバー内のフラグメントターゲット、および読者の手動スクロールを尊重します。収集レンダラーがない場合や無効化されている場合、サーバーフックは空のオブジェクトを返します。スクリプトが無効な状態でも、現在のリンクはマークされたまま利用可能です。

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="ja" />

`<Accordion>` は設定駆動型であり、`items` 配列を渡します（`<Accordion.Item>` 子コンポーネントはありません）。デフォルトでは 1 つのパネルのみ開きますが、`multiple` を渡すと複数のパネルを同時に開けるようになります。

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

項目の形式: `{ id, title, subtitle?, content, icon?, disabled? }`。
簡易ラッパーである `<SimpleAccordion>` もエクスポートされています。

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="ja" />

`animate` モジュールは、アニメーション付きグラデーションボーダーを持つ `Box` である `AnimateBorder` と、framer-motion の機能を遅延読み込みするプロバイダーである `MotionLazy` をエクスポートします（`<Animate type="fade-up">` のような汎用的な登場ラッパーはありません）。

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

SVG をインライン化し、CSS マスクによって色を適用します（デフォルトでは `currentColor` を使用します。`sx` を介してテーマトークンなど任意の CSS カラーを渡せます）。

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

色ごとにコピーを書き出すことなく、アイコンの色味を変更できます。

### 設定ドロワー — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="ja" />

アプリ内の設定ドロワー（テーマモード、レイアウト、カラープリセット）です。アプリを `<SettingsProvider>` でラップし、`<SettingsDrawer>` を 1 度マウントして、`useSettingsDrawer` フック経由で開きます（`open`/`onClose` props を持つ単一の `<Settings>` コンポーネントはありません）。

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

状態は Prism の設定ストア（`@omnitron-dev/prism/state` の `useSettingsStore`）によって管理され、`localStorage` に永続化されます。

### 変更履歴 — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="ja" />

変更のフィードをレンダリングします（単一の `<Changelog>` コンポーネントはなく、`<ChangelogTimeline>` を `<ChangelogEntry>` の子要素で構成します）。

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

## アクセシビリティ — カタログ全体 {#accessibility--across-the-catalog}

すべてのインタラクティブコンポーネントは以下を備えています。

- **フォーカス管理** — モーダルやドロワー内の `useFocusTrap`、閉じた際の `useOverlayFocusReturn`（`@omnitron-dev/prism/core`）。
- **キーボードナビゲーション** — メニュー、タブ、ステッパー、コマンドパレット、ライトボックスにおける完全な対応。
- **ARIA ロール** — 正しい `role` / `aria-*` 属性。
- **スクリーンリーダー用テキスト** — アイコンのみのボタンや状態インジケーター向けの `srOnly` スタイルヘルパー、`SkipLink`、および `announceToScreenReader`（`@omnitron-dev/prism/core`）。
- **モーションの低減** — アニメーションは `prefers-reduced-motion` を尊重します。

ボタン／入力欄／セレクトは MUI v9 のアクセシビリティ基盤を継承しており、そのまま WCAG 2.1 AA に準拠しています。

## Ref（React 19） {#refs-react-19}

すべての Prism コンポーネントは、標準の `ref` prop を通じて基盤となる DOM 要素を公開します。React 19 は `ref` を props 経由で直接ルーティングするため、間に入る **`forwardRef` ラッパーは存在せず**、利用側の呼び出し箇所でも `React.forwardRef` は不要です。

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

命令型ハンドル（imperative handle）を公開するコンポーネントは、props インターフェースの `ref?: Ref<HandleType>` フィールドにハンドル型を付与します。呼び出し側のエルゴノミクスは同一であり、利用側で `useImperativeHandle` の定型コードを書く必要はありません。

## MUI v9 の slot props {#mui-v9-slot-props}

スロットを持つコンポーネント（`<TextField>`、`<Select>`、`<Autocomplete>` など）について、Prism は MUI v9 の `slotProps` API を再エクスポートしています。従来の `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` 形式も後方互換性のために引き続き動作しますが、MUI v9 の開発モードでは非推奨の警告が出力されます。各利用箇所を編集するタイミングで `slotProps={{ input: { … } }}` などへ移行してください。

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

同じ移行手順は Tabs（`TabIndicatorProps` → `slotProps.indicator`）、Modal/Drawer/Popover（`BackdropProps` → `slotProps.backdrop`）、および Autocomplete（`componentsProps` → `slotProps`）にも適用されます。

## コンポーネントのインポート {#per-component-subpaths}

以下のコントロールにはコンポーネントバレルを使用してください。マップやリサーチエディターなどの大規模な機能向けの専用エントリーポイントは、[パッケージインデックス](../../reference/api-index.mdx)に記載されています。

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## その他のエクスポート {#also-exported}

以下は `@omnitron-dev/prism/components` からエクスポートされているものの、これまでこのページに項目がなかったコンポーネントです。架空の例ではなく実際のシグネチャとともに掲載しています。不足していたのは、これらが存在するという情報そのものです。

### リストとレイアウト {#lists-and-layout}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` をベースにしたウィンドウ化リストです。マウント時に各行の高さを計測するため、**可変長の高さをそのまま扱え**、行を展開してもスクロールが崩れません。`getKey` は並び替え後も維持される安定したキーである必要があります。Dialog 内など親要素の高さが制限されていない場合は `maxHeight` を指定してください |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | 各直接の子要素をグリッドセルでラップします |
| `ContentRoot` | styled `div` | コンテンツレンダラーが描画先とするタイポグラフィ用コンテナです |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | オプションのコンパクトレールを備えた[ドキュメントナビゲーション](#doclayout)です |

### コンテンツ {#content}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | コンテンツページで使用される Markdown レンダラーです |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | ピッカーのデータセットを読み込まずに、セットから 1 つの絵文字を表示します |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` で使用される国旗アイコンです |
| `ImageWithDefault` | `(props: ImageProps)` | ソースの読み込みに失敗した際、アイコンへフォールバックする `<Image>` です |

### フィードバックとオーバーレイ {#feedback-and-overlays}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | ページ端ではなくフロー内に配置するアラートです。フォームエラーに関するポリシーは[フォーム](./forms.md)を参照してください |
| `SimpleSnackbar` | `{ … }` | プロバイダーなしで使用できる Snackbar です。上位に `<PrismProvider>` がない画面向けです |
| `CustomPopover` | `{ … }` | `usePopover()` が対象としているポップオーバーです |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | オーバーフロー件数表示付きでアバターを重ねて表示します |

### チャート {#charts}

| コンポーネント | シグネチャ | 概要 |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | チャート本体とは独立して使用できる凡例行です |
| `ChartLoading` | `{ sx, className, type }` | チャート形状のスケルトンです |

### ナビゲーション内部コンポーネント {#navigation-internals}

`NavSection`、`NavSectionVertical`、`NavSectionHorizontal`、および `NavSectionMini` がナビゲーション API であり、上記のセクションで解説しています。これらを構成する部品である `Nav`、`NavList`、`NavSubList`、`NavItem`、`NavItemBase`、`NavUl`、`NavLi`、`NavIcon`、`NavTexts`、`NavInfo`、`NavArrow`、`NavSubheader` もエクスポートされているため、4 つのプリセットでカバーできないナビゲーション形状をプロジェクト側で構築できます。これらを使用するのはその場合に限ってください。アクセシビリティに関する振る舞いはプリセット側に組み込まれています。

### その他 {#elsewhere}

`Map`、`MapMarker`、`MapPointPicker`、`MapCoverageLayer` には専用ページ（[マップ](./maps.md)）があります。`Field.*` 入力コンポーネントは[フォーム](./forms.md)で解説しています。

## リサーチドキュメント {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="ja" />

`@omnitron-dev/prism/components/research` は、ソースを保持したまま Markdown → 型付きドキュメント → React へ変換するパイプラインを提供します。`@omnitron-dev/prism/components/research/styles.css` を一度だけインポートしてください。GFM、安定した Unicode 見出しアンカー、アドモニション、タブ、KaTeX、および厳格な Mermaid ダイアグラムをサポートします。`parseResearchMarkdown(source, documentId)` はドキュメントツリー、見出しアウトライン、および診断情報を返し、ノード属性はソース上の位置を保持します。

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

数式には `$...$` / `$$...$$`、ダイアグラムには `mermaid` フェンス、登録済みウィジェットには `{"type":"quantity","version":1,"props":{"value":3}}` を含む `prism` フェンスを使用します。`:::note`、`:::warning`、およびネストされた `:::tab{label="..."}` を持つ `:::tabs` はディレクティブ構文を使用します。カスタムウィジェットは、明示的なバージョン付き prop バリデーションを備えた通常のホスト所有 React コンポーネントです。ソース側で JavaScript をインポートしたり、コンポーネントを登録したり、アクセス権限を付与したりすることはできません。レジストリはプロセス全体の状態ではなく各ドキュメントに属します。`TipTapRenderer` は `nodeRenderers` と `inheritRegisteredNodes` も公開しており、既存のグローバル登録はデフォルトで引き続きサポートされますが、`ResearchDocument` では継承が無効化されます。

生の HTML や未サポートの構文は、ソース診断情報とともに不活性のまま保持されます。未サポートのダイアグラムエンジンはそのソースを保持し、Pintora が Mermaid として解釈されることはありません。TeX は trust を無効化し、展開およびサイズ制限を設けた状態で実行されます。Mermaid ソースからレンダラー設定を変更することはできません。レンダリングされた SVG はサニタイズされたうえで独立した SVG 画像として表示され、ドキュメント側で制御された CSS をページに挿入することなくレイアウトスタイルを維持します。アクティブな要素とリンクは削除され、ブラウザーの画像境界によってスクリプト実行と外部リソースが遮断されます。テーマ変更は直列化されます。ダイアグラムは本来の幅まで中央揃えで表示され、狭い画面では水平スクロールが発生する前に 75% まで縮小されます。カスタムレンダラーでは、`@omnitron-dev/prism/components/doc-layout` の `diagramMediaStyle(viewBox, fit)` および `useDiagramFontRevision(fontFamily)` を再利用できます。明示的な `{#id}` 見出しアンカーや名前空間付きフラグメントリンクを使用するコンテンツをレンダリングする場合は、`sourceProfile="docusaurus"` を渡してください。信頼できないメッセージやプライベートメッセージのレンダリング向けには、`@omnitron-dev/prism/components/content-renderer` の `Markdown` が `embeddedMedia="text"` をサポートしており、通常のリンクをクリック可能に保ったまま画像の説明文を表示できます。ソース / AST / ブロック / エッジの制限は受け入れる入力量を制限するものであり、**実行時間を制限するものではありません**。Mermaid はブラウザーのメインスレッド上で実行されます。ホスト所有のウィジェットは、ホストのアクセシビリティ、リソース、ネットワーク、および権限ポリシーに独自に従う必要があります。このレンダラーは表示機能を提供するものであり、証明検証やドメイン固有の証明セマンティクスを提供するものではありません。不変のリビジョン ID、ダイジェスト検証、認可、および公開はホストが管理します。未知のブロックや失敗したブロックは、検証成功を装うのではなく元のソースを保持します。

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="ja" />

Tiptap/ProseMirror を使用したブロック指向の科学ドキュメントエディターであり、`ResearchDocument` と同じ Markdown、数式、ダイアグラム、およびウィジェットの仕様に従います。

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

`initialSource` は意図的に初期値として扱われ、キー入力ごとに制御される文字列ではありません。別のエディションを読み込む場合や競合を明示的に解決する場合は、React の `key` を差し替えてください。`onChange` は同期的な不変オブジェクト `ResearchSnapshot`（`format`、`blocks`、`getSource()`）を受け取るため、保存処理でデバウンスされた更新を待つ必要はありません。保存対象には内部の ProseMirror JSON ではなく、返された Markdown を永続化してください。リビジョン、認可、保存リクエスト、競合解決、および共同編集はホストが管理します。

| Prop | 用途 |
| ---- | ------- |
| `initialSource` | 初期 Markdown です。変更されていないブロックについては元のソースが保持されます。 |
| `onChange` | トランザクションスナップショットです。アプリケーション全体の再レンダリングを避けるため、最新のスナップショットは ref に保持してください。 |
| `ref` | `getSnapshot()` および `focus()` を提供します。 |
| `readOnly` | コントロールと編集可能サーフェスの両方をロックします。 |
| `maxSourceLength` | UTF-16 コード単位でのソース長上限です。リサーチパーサーのグローバル上限によって制約されます。 |
| `labels`, `previewLabels` | エディターコントロールおよび共通の科学プレビューラベルです。 |
| `widgets` | 明示的でスコープ付きの `ResearchWidgets` レジストリです。 |
| `insertions` | ホストから提供される追加の `{ id, label, source, keywords? }` ブロックレシピです。 |
| `blockControls` | コンテキストブロックガターを 1 つ表示します（デフォルトは `true`）。非表示時でもキーボードコマンドは利用可能です。 |
| `className`, `sx` | テーマ互換の見た目カスタマイズ用プロパティです。 |

空の段落で `/` を入力すると挿入パレットが開きます。見出し、リスト、タスクリスト、コード、インライン数式、および通常の GFM テーブルは編集可能な構造を持ちます。ブロック数式、ダイアグラム、登録済みウィジェット、および未サポート構文は、科学プレビューとソースダイアログを備えたアトミックブロックとしてソースを保持します。コンテキストガターは、ホバー中または選択中のブロックに対して挿入機能とブロックメニューを提供します。グリップをドラッグして並べ替えができ、タッチデバイスではメニューを使用できます。Ctrl/Command + Alt + Up/Down を押すと、ポインターを使わずに現在のブロックを移動できます。これら 3 つの操作経路はすべて ID ベースの ProseMirror トランザクションを共有し、古い ID を拒否し、移動した段落内のカーソル位置を維持します。個々のブロック操作は隣接する文字入力とは分離された独立のアンドゥステップになります。`blockMenu` および `dragBlock` のラベルはローカライズ可能です。ドキュメントに対してマウントされるガターは 1 つだけであり、科学コンテンツが第 2 の編集可能 DOM ツリーへ複製されることはありません。ドキュメント全体およびブロックソースの編集は明示的な操作として扱われます。`readOnly` へ切り替えると開いている編集ダイアログが閉じ、トランザクションコマンドがロックされます。未サポートのテーブル結合（span）や予算超過の操作は、暗黙に平坦化や切り捨てを行うのではなく拒否されます。

変更されていないブロックは元の改行コードと構文を保持します。編集されたサポート対象ブロックは Markdown エスケープ付きでシリアライズされます。ただし、これはあらゆる編集後に**厳密なバイト一致が保証されるという意味ではありません**。HTML クリップボード転送では通常の Markdown が正規化される場合があります。数式アトム、不透過な科学ソース、およびサポートされる書式は保持されます。参照形式のリンク、整列されたテーブル、および未知の構文は、破壊的な近似変換を行わずソースブロックのまま維持されます。セッションブロック ID は安定した公開 ID や引用 ID ではないため、不変のエディション ID やソースロケーターはアプリケーション側のモデルで保持してください。

科学プレビューはビューポート付近で有効化されます。トランザクションごとに親ドキュメントが React で再レンダリングされることはなく、未変更ブロックのシリアライズ結果は不変の ProseMirror ノード単位でキャッシュされます。それでもシリアライズと構造バリデーションにはドキュメントサイズに比例したコストがかかり、React ノードビューにもコストが発生します。ブラウザーの入力レイテンシはパースやシリアライズとは切り離して計測してください。定数時間での編集や任意のドキュメントサイズへの対応を保証するものではありません。

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="ja" />

型付きの知識リレーションを扱う、設定可能な React Flow サーフェスです。データモデルは React Flow のノード座標から独立しています。リレーションは順序付きかつ名前付きの入出力オカレンスを持つファーストクラスノードとして表現され、無関係なペアワイズエッジへと平坦化されません。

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

このコンポーネントはリレーションの意味を保証しません。引用、仮説、導出、あるいはその他のリレーションのいずれを表すかはホスト側が決定します。異なるロールで重複して登場する参加要素も保持され、循環も許可されます。入力バリデーションでは重複した ID やダングリング参照を拒否します。エンティティ ID とリレーション ID は独立した名前空間を持ちます。

| Prop | 用途 |
| ---- | ------- |
| `data` | エンティティとリレーションを含む `KnowledgeGraphData`。 |
| `visibleBudget` | 表示可能なエンティティノードとリレーションノードの合計上限（デフォルトは 300）。 |
| `labels` | ローカライズされたコントロール、操作説明、および診断メッセージ。 |
| `onSelect` | エンティティまたはリレーションの選択（選択解除を含む）時のコールバック。 |
| `layout` | `KnowledgeProjection` に対してホストから提供される座標。 |
| `onLayoutChange` | ドラッグ後の視覚的な座標。セマンティックなグラフの変更ではありません。 |
| `renderDetails` | 選択されたオブジェクト向けのホスト側インスペクター。 |
| `height` | マップの高さ（デフォルトは 560px）。 |
| `edgeLabelGap` | 計測されたロールラベルとノード間のキャンバス空間における最小間隔（デフォルトは 8）。 |
| `edgeLabelMaxWidth` | 折り返し前の最大ラベル幅（キャンバス単位、デフォルトは 240）。 |
| `className`, `sx` | スタイリングおよびテーマ統合。 |

検索可能なインデックスとマップは選択状態を共有します。展開コントロールは、選択状態とレイアウトを保持したまま、表示中のグラフタイトル（`aria-labelledby`）をアクセシブルネームとして使用する全画面ワークスペースを開きます。Escape キーまたは折りたたみ操作でダイアログを閉じ、キーボードフォーカスを展開ボタンへ戻します（これらのコントロールは `labels.title`、`labels.expand`、および `labels.collapse` でローカライズできます）。キーボード操作に対応したインデックスコントロールとリストビューにより、空間的なナビゲーションの代替手段を提供します。境界付き近傍（bounded neighbourhood）では、すべての端点と揃っている場合にのみリレーションを受け入れます。省略されたリレーションは UI 上で明示的に報告されます。大規模なグラフはインデックス表示から始まり、ユーザーはそこから近傍を選択します。そのビュー上にエッジが表示されていなくても、関係が存在しないことを意味するわけではありません。認可されたデータのみを渡してください。この表示バジェットはアクセス制御、ストレージ制限、またはサーバーサイドページネーションの代替ではありません。デフォルトのグリッドは決定論的な初期レイアウトであり、因果順序を示すものではありません。座標を指定する際は `entityNodeId` と `relationNodeId` を使用してください。

ロールラベルは単一の計測済み配置レイヤーを共有します。重複して登場する参加要素を含め、順序付きのすべてのオカレンスは完全なテキストと ID を保持します。Prism はレンダリングされたラベルボックスのサイズを計測し、長いロールを折り返して、他のラベルやノードと重ならない位置にボックスを配置します。位置がずらされたラベルには、自身のパス中点へ向かう点線の引出線が付きます。この配置は計測されたジオメトリに対して決定論的であり、大域的に最小のレイアウトを主張したり、位置によって意味的な優先度を表現したりするものではありません。

パス、テキスト、フォント、またはノードの寸法が変更されると、コンポーネントは配置を再計算します。パンとズームは同じワールドジオメトリを変換します。全体表示（fit）コントロールはノード境界外のラベルも対象に含め、その後の編集でもユーザーのビューポートは保持されます。受け入れられたすべてのエッジはマウントされたまま維持されるため、ビューポートカリングによってロールが暗黙的に破棄されたり配置が変わったりすることはありません。なお、`visibleBudget` は引き続き受け入れられる接続射影（incidence projection）を制限します。線を選択すると、そのリレーションと順序付きの完全なポート一覧を確認でき、検索可能なインデックスは引き続きキーボードでの代替手段として機能します。フォーカスを保持しながらネストされた近傍ナビゲーション（`KnowledgeLocation`、`KnowledgeNeighborhoodRequest`、`KnowledgeViewport`）を管理するには、`@omnitron-dev/prism/components/knowledge-graph` の `useKnowledgeNavigation` を使用してください。

### エンジンの選定とスコープ {#engine-choices-and-scope}

科学技術向けエディターは既存の Tiptap/ProseMirror スタックを拡張しており、互換性のない第 2 のドキュメントモデルの導入を回避しています。BlockNote は ProseMirror 上で既製のブロック編集体験を提供し、Lexical は別のエディター状態とプラグインシステムを提供し、Slate/Plate、Milkdown、Editor.js、Quill はそれぞれ異なる統合コントラクトを提供します。いずれもこのワークロードにおいて自動的に高速になるわけではありません。選択したアプローチにより、Prism におけるホスト主導の MUI デザイン、Markdown の保持、および科学技術向けレンダリングを単一のコントラクトのもとで維持できます。トランザクションの購読や分離された React レンダリングの設計には、Tiptap の[パフォーマンスガイダンス](https://tiptap.dev/docs/guides/performance)を参考にしています。

検証可能でインタラクティブなリレーション図には React Flow を採用しています。安定したノードコンポーネント、メモ化された射影、および境界付きビューの設計には、React Flow の[パフォーマンスガイダンス](https://reactflow.dev/learn/advanced-use/performance)を参考にしています。実際の規模を計測したうえで、集約された概要表示には Cytoscape や Sigma などの Canvas または WebGL レンダラーをホスト側の選択肢として採用することも可能です。現在のコンポーネントは、無制限の 100 万ノード対応キャンバスやセマンティック推論エンジンではありません。どちらのコンポーネントもアプリケーション側で管理するラベル、データ、ポリシー、および拡張レジストリをサポートしており、特定のドメインバックエンドを必要としません。

Prism のリサーチエディターは、オープンな Tiptap/ProseMirror コア上に独自実装されたインターフェースであり、有料の Tiptap Notion テンプレートは含まれていません。ブロック単位の操作スタイルは、ストレージ形式や証明モデルではありません。リアルタイム共同編集、永続的なブロック ID、オフラインドラフト、ドメイン固有のセマンティックコマンド、および証明検証には明示的なホストプロトコルが必要であり、ブロックコントロールによって暗黙的に提供されるものではありません。ブラウザー受け入れテストスイートでは、実際のドラッグ操作、キーボード移動、狭幅のダークレイアウト、アクセシビリティ、およびシリアライズされたソースの厳密なスナップショットを検証しています。別途用意した 2,000 ブロックの入力サンプルでは beforeinput からアニメーションフレームまでのタイミングを記録していますが、これらはローカルでの診断用計測値であり、実環境での INP や最速エディターであることを主張するものではありません。

### その他のエクスポートコンポーネント {#additional-exported-components}

| コンポーネント / ヘルパー | エントリーポイント | 用途 |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | 検索可能な絵文字セレクター（約 80 kB gz のデータセット。ルート単位にスコープを限定するため、このサブパスからインポートしてください） |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | フォーカスを保持する、アクセシブルな不透明カーソルベースのページネーションバー（`first`、`previous`、`next`、`pending`、`labels`、`status`） |
| `<Rail>` | `@omnitron-dev/prism/components` | レスポンシブな `itemWidth` とホバー対応スクロール矢印を備えた、CSS スクロールスナップ対応の水平アイテムレール |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ツールチップを備え、`later` → `soon` → `urgent` → `overdue` へと遷移するロケール対応カウントダウンステータスチップ |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | レイアウトを保持するローディング状態を備えた、折りたたみ可能な `tile`/`banner`/`compact` 配置スロット |
| `useAccordion` | `@omnitron-dev/prism/components` | 制御型／非制御型アコーディオンの状態管理ヘルパー |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | 命令的なバウンダリートリガーおよびスタックフレーム解析ヘルパー |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown スポイラープラグインおよび HTML↔Markdown 変換ヘルパー |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | カスタマイズ可能な TipTap ツールバープリミティブおよび拡張機能 |

## コンポーネントのオプトインインポート {#opt-in-component-imports}

Console は専用のパッケージエントリーポイントを通じてコンポーネントをインポートします。公開ビルドでは各エントリーポイントに JavaScript と型宣言の両方が含まれているため、アプリケーションはマップやリッチテキストエディターを読み込むことなく、ナビゲーション、フィードバック、データテーブルを利用できます。

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

以下のコンポーネントグループは個別にインポート可能です。

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`（さらに `chart`、`content-renderer`、`knowledge-graph`、`map`、`research`、`research-editor` 向けの専用 `*/styles.css` スタイルシートサブパスもあります）。

`PrismProvider` とコアフックには `@omnitron-dev/prism/core`、軽量の MUI v9 プリミティブと `PrismDatePicker` には `@omnitron-dev/prism/ui`、レイアウト構成には `@omnitron-dev/prism/layouts`、ストアには `@omnitron-dev/prism/state`、RPC と認証ガードには `@omnitron-dev/prism/netron` を使用してください。ルートバレルも引き続き互換性を保ちますが、オプトインインポートを利用することで、利用側が依存関係グラフをより厳密に制御できます。

## 関連項目 {#see-also}

- [ブロック](./blocks.md) — コンポーネントから構築されたフルページ複合 UI
- [レイアウト](./layouts.md) — シェルコンポーネント
- [フォーム](./forms.md) — `<Field>` とスキーマ駆動フォーム
- [フックカタログ](./hooks-catalog.md) — 全 55 種類の React フック
- [テーマ](./theme.md) — カラー、タイポグラフィ、ダークモード
