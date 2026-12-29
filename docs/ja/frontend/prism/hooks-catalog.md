---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "フックカタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされる 55 個の React フック。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "7c7b746d24ff859a"
---

# フックカタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` では、コンポーネント内部で使用されるフックを提供しており、アプリケーションコードからも利用できます。必要な箇所では `useIsomorphicLayoutEffect` を使用して、すべて SSR セーフになっています。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動の setState を使わないリアクティブな配列操作を提供します：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `value`（`items` ではありません）です。戻り値は以下のとおりです：

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置換 |
| `push(item)` | 末尾に要素を追加 |
| `pushMany(items)` | 複数要素を末尾に追加 |
| `remove(itemOrPredicate)` | 一致する最初の値または述語に合う要素を削除 |
| `removeAt(index)` | 指定インデックスの要素を削除 |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除 |
| `updateAt(index, item)` | 指定インデックスの要素を置換 |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分オブジェクトをマージ |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新 |
| `insertAt(index, item)` | 指定インデックスに挿入 |
| `move(from, to)` | 要素を移動して並び替え |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替え |
| `clear()` | `[]` にリセット |
| `reset()` | 初期値にリセット |
| `reverse()` / `sort(cmp?)` | 配列をインプレースで並び替え |

さらに、非破壊的なヘルパー（`filter`、`find`、`findIndex`、`includes`）や計算プロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルに安全な非同期状態管理であり、フェッチ中のアンマウントを適切に処理します。

```tsx
const { data, loading, error, execute, reset } = useAsync(
  async (id: string) => fetchUser(id),
  { immediate: false },
);

useEffect(() => { execute(userId); }, [userId]);

if (loading)        return <Spinner />;
if (error)          return <ErrorCard error={error} />;
return <UserCard user={data!} />;
```

`{ data, loading, error, execute, reset, setData, setError }` を返します。
オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされても状態は更新されないため、メモリリークの警告が発生しません。データ追跡を行わないファイア・アンド・フォーゲット型には `useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダリングをスキップする `useEffect` です。「初回マウント時ではなく props の変更に反応する」用途に便利です：

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

リアクティブなストレージミラーです。どちらも（`[value, setValue]` のタプルではなく）オブジェクトを返します：

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブセッション内のリロードをまたいで値が保持されます。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、リストではなく単一の Cookie キーを管理します。`useLocalStorage`（`@omnitron-dev/prism/hooks` から再エクスポート）と対になりますが、こちらはオブジェクトではなく `[value, setValue, removeValue]` のタプルを返します。

### `useConfigFromQuery` {#useconfigfromquery}

共有可能なデモ／プレビューリンクのために、**テーマ設定**（preset / mode / primary / direction / density / contrast）を URL クエリパラメーターと同期します。汎用的なスキーマ駆動のクエリ状態フックではありません。

```tsx
const {
  configFromUrl,   // parsed UrlConfigValues from the current URL
  updateUrl,       // (partial) => void — writes via history.replaceState
  clearUrl,        // () => void — strips all recognised params
  generateUrl,     // (partial, baseUrl?) => string — build a share link
  hasUrlConfig,    // boolean
} = useConfigFromQuery({
  onConfigChange: (cfg) => {
    if (cfg.preset) setPreset(cfg.preset);
    if (cfg.mode)   setMode(cfg.mode);
  },
});

const shareUrl = generateUrl({ preset: 'luxury', mode: 'dark' });
```

ブラウザーの「戻る」および「進む」操作で `configFromUrl` が更新されます。設定パネルで行われた編集をミラーリングするには、`{ syncToUrl: true, values: currentSettings }` を渡します。マウント時には受信した共有リンクが優先されます。変更時も他のクエリパラメーター、URL フラグメント、およびルーターの履歴状態は保持されます。

認識されるパラメーターは `preset`、`mode`、`primary`（hex）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前を変更できます）。任意の型付きクエリ状態を扱う場合は、ご自身で `URLSearchParams` をパースするか、ルーターのローダーを使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は `Date` インスタンスを受け取り（デフォルトは `placeholder: '- -'`）、1 秒ごとにカウントダウンして 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP 再送信タイマーに最適）であり、`start()` を呼び出すまで `n` のまま待機します。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を `ms` あたり最大 1 回の更新にスロットリングします（第 3 引数としてオプションの `{ leading?: boolean; trailing?: boolean }` を指定でき、どちらもデフォルトは `true` です）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルは先頭エッジ（leading edge）で即時出力した後、ウィンドウごとに最大 1 回まで出力します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントをリッスンします（`useSyncExternalStore` により SSR セーフです）。

## レイアウトとサイズ {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形（bounding rect）とスクロール寸法を取得します。フックが ref を提供します：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

各値はデフォルトで `0`（null にはなりません）になり、リサイズやスクロール時に更新されます。また、オプションの引数 `(inputRef?, eventType?)` を受け取り、`scrollWidth`、`scrollHeight`、`update` も返します。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

再レンダリングの頻発を防ぐため内部でデバウンス（デフォルト `100` ms）されます。オプションの `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` を受け取り、MUI に準拠したブレークポイントの真偽値を提供します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` はスクロール位置 `x` / `y`（`scrollX` / `scrollY` ではありません）に加え、スクロール方向と端判定フラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返します。固定のピクセル値の代わりに特定要素のオフセットを追跡するには `elementRef` をアタッチしてください。

### `useBackToTop` {#usebacktotop}

表示状態とトップへスクロールするハンドラー（`{ isVisible, onBackToTop, setIsVisible, value, type }`）を返します。しきい値は位置引数として指定し、`'NN%'` の文字列（スクロール進捗率）またはピクセル数値（末尾からの距離）を取ります（デフォルトは `'90%'`）。オプションの第 2 引数として `debounce`（デフォルトは `false`）を指定できます：

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error, retry } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
// optional 2nd arg: { crossOrigin?, timeout?, immediate? }
```

## 可視性とフォーカス {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

このフックはアタッチ用の `ref` コールバックを返します（引数として ref を受け取るわけではありません）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` を返します。遅延読み込みパターンの基盤として利用できます。

### `useInfiniteScroll` {#useinfinitescroll}

（`hasMore`/`onLoadMore` の設定オブジェクトではなく）ページ取得関数を受け取り、ページング状態自体をフック内で管理します：

```tsx
const { items, isFetchingMore, hasNextPage, fetchNextPage, sentinelRef } =
  useInfiniteScroll<Row>(
    async ({ cursor, pageSize }) => {
      const res = await api.list({ cursor, limit: pageSize });
      return { items: res.rows, pageInfo: { hasNextPage: res.hasMore, endCursor: res.next } };
    },
    { pageSize: 20 },
  );

<>
  {items.map(i => <Row key={i.id} {...i} />)}
  <div ref={sentinelRef}>{isFetchingMore && <Spinner />}</div>
</>
```

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。このフックは各ページを `items` にフラット化し（`pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem`、`updateItem` も返します）、`sentinelRef` が交差したときに自動で次ページを読み込みます。ほとんどのアプリケーションでは無限スクロールよりもページネーションの方が使いやすいため、使用は控えめにしてください。

### `useFocusTrap` {#usefocustrap}

このフックは `{ ref, focusFirst, focusLast }` を返しますので、`ref` を分割代入して使用してください。
有効化オプションは（`active` ではなく）`enabled` です：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナ内に Tab キーによるフォーカス移動を閉じ込めます（オプション：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。モーダル／ドロワー／ダイアログコンポーネントが内部でこれを使用しています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットは `'cmd+k'` のような文字列や配列ではなく、（1 回の呼び出しにつき 1 つの）記述子オブジェクト `{ key, ctrl?, shift?, alt?, meta? }` で指定します：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間ショートカットを抑制するには `ignoreInputs: true` を設定してください（デフォルトはオフ）。`enabled` でリスナー全体の有効／無効を切り替えます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを区別します（ダブルクリック判定ウィンドウの後にのみシングルクリックが発火するよう遅延が組み込まれています）。オプションは `click`、`doubleClick`、`timeout` で、フックは単一のクリックハンドラーを返します：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

マウント時ではなく任意のタイミングでクエリを実行します。クエリ関数を渡し、実行したいときに `query(variables)` を呼び出します：

```tsx
const { query, data, isLoading, isSuccess } = useLazyQuery(
  (q: string) => searchApi(q),
  { cacheTime: 60_000 },
);

<>
  <SearchInput value={q} onChange={setQ} debounce={300} />
  <Button onClick={() => query(q)}>Search</Button>
  {isSuccess && <Results items={data!.items} />}
</>
```

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返し、オプションとして `cacheTime` / `staleTime` / `retry` を指定できます。

### `useMutation` (Prism 版) {#usemutation-prisms}

```tsx
// useMutation(mutationFn, options) — mutationFn is the first positional arg.
const save = useMutation(
  (data) => api.save(data),
  {
    onMutate:  (data) => { setLocal(data); toast.info('Saving…'); },      // optimistic update
    onSuccess: () => toast.success('Saved'),
    onError:   (e) => { setLocal(previous); toast.error(`Save failed: ${e.message}`); }, // rollback
  },
);

<Button onClick={() => save.mutate(values)} disabled={save.isLoading}>
  Save
</Button>
```

Prism の `useMutation` は `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返し、`onMutate`、`onSuccess`、`onError`、`onSettled`、`retry`、`retryDelay` を受け付けます。楽観的更新は `onMutate` で行い、ロールバックは `onError` で実装してください（専用の `optimistic`/`rollback` オプションはありません）。

RPC ミューテーションには、キャッシュと統合されている `@omnitron-dev/netron-react` の `useMutation` の使用を推奨します。
Prism 版は非 RPC 操作向けです。

### `usePopoverHover` {#usepopoverhover}

ホバーで管理されるポップオーバーの開閉状態です。トリガーの ref、開閉ハンドラー、およびアンカー要素を返します（`triggerProps` / `popoverProps` のようなバンドルはありません）：

```tsx
const { open, anchorEl, onOpen, onClose, elementRef } =
  usePopoverHover<HTMLDivElement>();

<Box ref={elementRef} onMouseEnter={onOpen} onMouseLeave={onClose}>
  <Avatar />
</Box>
<Popover open={open} anchorEl={anchorEl} onClose={onClose}>
  <UserCard />
</Popover>
```

### `usePasswordVisibility` {#usepasswordvisibility}

`{ visible, toggle, show, hide, type }` を返します（既製のボタンではなく状態とヘルパーです）。ご自身の装飾要素（adornment）に `type` と `toggle` を接続してください：

```tsx
const { type, visible, toggle } = usePasswordVisibility();

<TextField
  type={type}
  slotProps={{
    input: {
      endAdornment: (
        <IconButton onClick={toggle} aria-label="Toggle password visibility">
          {visible ? <VisibilityOff /> : <Visibility />}
        </IconButton>
      ),
    },
  }}
/>
```

## SSR とアイソモーフィズム {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

クライアントでは `useLayoutEffect`、サーバーでは `useEffect` として動作し、SSR 時の警告を回避します：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR 環境でレンダリング後の同期的な処理実行がエフェクトに必要な場合は、常にこちらを使用してください。

## コンポーネント内部で使用されるフック {#hooks-used-internally-by-components}

これらは公開されていますが、通常は対応するコンポーネント経由で利用されます：

| フック | コンポーネント / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` より） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 開閉状態とインデックスのみ。ズーム状態はコンポーネント自身が管理します |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` より） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` より） |
| `useLayoutContext` | レイアウト（`/layouts` より） |

`useCarousel` は上記の表から意図的に除外しています。これはご自身でスライダーを描画する際に使用するカルーセル状態（インデックス、境界、自動再生）をエクスポートするものであり、`<Carousel>` を駆動するものでは**ありません**。`<Carousel>` コンポーネントは同じ状態の独自のコピーを保持しており、制御用 props を一切受け取らないため、このフックで何を操作してもコンポーネント側は動きません。どちらか一方のみを使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御します。`useColorMode` フックは存在しません。`<ConfirmDialog>` および `<CommandPalette>` はコンポーネント専用です（対になる `use*` フックはありません）。

## 合成パターン {#composition-patterns}

フックは自由に組み合わせることができます：

```tsx
function ProductGrid({ filters }: { filters: ProductFilters }) {
  const { items, isFetchingMore, fetchNextPage, sentinelRef } =
    useInfiniteScroll<Product>(
      async ({ cursor, pageSize }) => {
        const res = await api.list({ ...filters, cursor, limit: pageSize });
        return { items: res.items, pageInfo: { hasNextPage: res.hasMore, endCursor: res.nextCursor } };
      },
      { pageSize: 24 },
    );

  return (
    <Stack>
      <Grid>
        {items.map(p => <ProductCard key={p.id} {...p} />)}
      </Grid>
      <div ref={sentinelRef}>
        {isFetchingMore && <Spinner />}
      </div>
    </Stack>
  );
}
```

## その他のエクスポート {#also-exported}

`@omnitron-dev/prism/hooks` からエクスポートされているその他のフックとそのシグネチャを以下に一覧で示します。エクスポートされているすべてのフックを直接確認できます。

### 状態管理 {#state}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 開閉状態用の `{ value, onTrue, onFalse, onToggle, setValue }` を返します |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのように部分更新を行う `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択状態（選択、選択解除、トグル、全選択）を管理します |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダー時の値を返します |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` を返します。`state` は `resetTimeout` 経過後に `'idle'` にリセットされます |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定期間からのカウントダウンを行います。前述の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | コールバックの変更に対応し、アンマウント時にクリアされる `setTimeout` です。`{ reset, clear, isActive }` を返します |
| `useDebounce` | `<T>(value: T, delay = 500): T` | リアクティブな値をデバウンスし、`delay` ミリ秒間変化がない場合にのみ値を出力します |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `{ debouncedCallback, cancel, flush }` を返します |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | スロットル処理されたコールバック関数を返します（`options`: `{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | コールバックの変更に対応する `setInterval` です。条件付きフックを使わずに **`null` を渡すことで一時停止** できます |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされたリスナーを追加し、アンマウント時に削除します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 中および初回レンダー時は false、それ以降は true となるハイドレーションガードです |
| `useMounted` | `(): { isMounted: () => boolean }` | 非同期処理の完了をガードするための `{ isMounted }` コールバックを返します（単なる真偽値ではありません） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダーをスキップする `useLayoutEffect` です |

### レイアウトとサイズ {#layout-and-sizing}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを単一の値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態を一度に返します。コンポーネントが複数のブレークポイントで分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同様にすべてのブレークポイントを、条件分岐用の真偽値セットとして返します |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI のメディアクエリフックです |
| `useResponsiveQuery` | `(query: string): boolean` | MUI テーマコンテキストを必要とせず、`window.matchMedia(query)` 経由で直接 `boolean` を返します |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | モーダルなどで必要となる body のスクロールロックを行います |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 関数とボタンを表示すべきかどうかの状態を返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数の画像のサイズ（幅・高さ）を一度に取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 返された要素（または `providedRef` の要素）の外側がクリックされたときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしでポップオーバーのアンカーと開閉状態を管理します |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をラップした Enter キー用フックです |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をラップした Escape キー用フックです |

他のページで言及されているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`）は `/hooks` ではなく `/components`、`/core`、`/layouts`、`/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使用するコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得にはこちらではなくそれらを使用してください）
