---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "フックカタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされる 55 個の React フックです。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "69121b4e447611d9"
---

# フックカタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` には、コンポーネント内部で使用され、アプリケーションのコードからも利用できるように公開されているフックが同梱されています。必要に応じて `useIsomorphicLayoutEffect` を介して、すべて SSR セーフになっています。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動で `setState` を書かずに使えるリアクティブな配列操作です：

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `value` です（`items` ではありません）。戻り値は以下のとおりです：

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置換 |
| `push(item)` | 末尾に追加 |
| `pushMany(items)` | 複数要素を末尾に追加 |
| `remove(itemOrPredicate)` | 値または述語に最初に一致した要素を削除 |
| `removeAt(index)` | 指定インデックスの要素を削除 |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除 |
| `updateAt(index, item)` | 指定インデックスの要素を置換 |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分更新をマージ |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新 |
| `insertAt(index, item)` | 指定インデックスに要素を挿入 |
| `move(from, to)` | 要素を移動して並べ替え |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替え |
| `clear()` | `[]` にリセット |
| `reset()` | 初期値にリセット |
| `reverse()` / `sort(cmp?)` | その場で順序を変更 |

さらに、非破壊のヘルパー（`filter`、`find`、`findIndex`、`includes`）や算出読み取りプロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルセーフな非同期状態管理です。フェッチ中のアンマウントを適切に処理します。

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

`{ data, loading, error, execute, reset, setData, setError }` を返します。オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされた場合、状態は更新されません（メモリリーク警告は発生しません）。データを追跡しないファイア・アンド・フォーゲット形式のバリアントについては、`useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダーをスキップする `useEffect` です。「初回マウント時ではなく、props の変更にのみ反応させたい」場合に便利です：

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

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブセッション内のリロードをまたいで値が保持されます。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、リストではなく単一の Cookie キーを管理します。`@omnitron-dev/prism/hooks` から再エクスポートされている `useLocalStorage` と対になりますが、`useLocalStorage` はオブジェクトではなく `[value, setValue, removeValue]` のタプルを返します。

### `useConfigFromQuery` {#useconfigfromquery}

**テーマ設定**（preset / mode / primary / direction / density / contrast）を URL クエリパラメーターと同期します。共有可能なデモ／プレビューリンク向けであり、汎用的なスキーマ駆動のクエリ状態フックではありません。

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

ブラウザーの「戻る」および「進む」操作によって `configFromUrl` が更新されます。設定パネルで行われた編集を URL に反映するには、`{ syncToUrl: true, values: currentSettings }` を渡します。マウント時は、流入した共有リンクの値が優先されます。変更時にも、他のクエリパラメーター、URL フラグメント、およびルーターの履歴状態は保持されます。

認識されるパラメーターは `preset`、`mode`、`primary`（16 進数）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前を変更できます）。任意の型付きクエリ状態が必要な場合は、`URLSearchParams` を直接パースするか、ルーターのローダーを使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は `Date` インスタンス（デフォルト `placeholder: '- -'`）を受け取り、1 秒ごとにティックして 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP 再送信タイマーに最適です）で、`start()` を呼び出すまで `n` のまま待機します。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を、`ms` ミリ秒あたり最大 1 回の更新にスロットルします（オプションの第 3 引数 `{ leading?: boolean; trailing?: boolean }` はどちらもデフォルト `true`）：

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルは先頭エッジ（leading edge）を出力し、その後はウィンドウあたり最大 1 回出力します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します：

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントをリッスンします（`useSyncExternalStore` により SSR セーフです）。

## レイアウトとサイズ計測 {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形とスクロール寸法を取得します。ref はフック側が提供します：

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

各値のデフォルトは `0`（null にはなりません）で、リサイズおよびスクロール時に更新されます。また、オプションの引数 `(inputRef?, eventType?)` を受け取り、`scrollWidth`、`scrollHeight`、および `update` を返します。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

一貫した SSR／ハイドレーションのスナップショットを保つため `useSyncExternalStore` を基盤としており（`initialWidth` のデフォルトは `1200`、`initialHeight` のデフォルトは `800`）、レンダリングの過度な再実行を防ぐため内部でデバウンス（デフォルト `100` ms）されます。オプションで `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` を受け取り、MUI に準拠したブレークポイントの真偽値（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）を公開します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` はスクロール位置 `x` / `y`（`scrollX` / `scrollY` ではありません）に加え、スクロール方向と端への到達フラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返します。固定のピクセル値ではなく要素のオフセットを追跡したい場合に `elementRef` をアタッチしてください。

### `useBackToTop` {#usebacktotop}

表示状態とトップへのスクロールハンドラー（`{ isVisible, onBackToTop, setIsVisible, value, type }`）を返します。しきい値は位置引数で、`'NN%'` 形式の文字列（スクロール進捗率）またはピクセル数値（下端からの距離）を指定します（デフォルトは `'90%'`）。オプションの第 2 引数として `debounce`（デフォルト `false`）も指定できます：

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

このフックは要素にアタッチするための `ref` コールバックを返します（引数として ref を受け取るわけではありません）：

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` を返します。遅延読み込みパターンの基盤となります。

### `useInfiniteScroll` {#useinfinitescroll}

（`hasMore`/`onLoadMore` 設定ではなく）ページ取得関数を受け取り、ページング状態自体を内部で管理します：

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

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。フックはページを平坦化して `items` にまとめ（あわせて `pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem`、`updateItem` も返します）、`sentinelRef` が交差したタイミングで自動読み込みを行います。ほとんどのアプリケーションでは無限スクロールよりもページネーションのほうが使いやすいため、使用は控えめにしてください。

### `useFocusTrap` {#usefocustrap}

このフックは `{ ref, focusFirst, focusLast }` を返すため、`ref` を分割代入して使用します。有効化オプションは（`active` ではなく）`enabled` です：

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナー内で Tab ナビゲーションをトラップします（オプション：`enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。モーダル、ドロワー、ダイアログの各コンポーネント内部で使用されています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットは `'cmd+k'` のような文字列や配列ではなく、ディスクリプターオブジェクト `{ key, ctrl?, shift?, alt?, meta? }`（1 回の呼び出しにつき 1 つ）で指定します：

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間のショートカット発火を抑止するには `ignoreInputs: true` を設定します（デフォルトはオフ）。`enabled` でリスナー自体の有効・無効を切り替えます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを判別します（ダブルクリック判定ウィンドウの経過後にのみシングルクリックが発火するよう組み込みの遅延があります）。オプションは `click`、`doubleClick`、`timeout` で、フックは単一のクリックハンドラーを返します：

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

マウント時ではなくオンデマンドでクエリを実行します。クエリ関数を渡し、`query(variables)` を呼び出して実行します：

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

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返します。オプションで `cacheTime` / `staleTime` / `retry` を指定できます。

### `useMutation`（Prism 版） {#usemutation-prisms}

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

Prism の `useMutation` は `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返し、`onMutate`、`onSuccess`、`onError`、`onSettled`、`retry`、`retryDelay` を受け取ります。楽観的更新は `onMutate` で行い、ロールバックは `onError` で行ってください（独立した `optimistic`/`rollback` オプションはありません）。

RPC ミューテーションには、キャッシュと統合されている `@omnitron-dev/netron-react` の `useMutation` の使用を推奨します。Prism 版は非 RPC 操作向けです。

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

`{ visible, toggle, show, hide, type }` を返します（ビルド済みのボタンではなく、状態とヘルパーです）。独自のアドーンメントに `type` と `toggle` を接続してください：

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

クライアント側では `useLayoutEffect`、サーバー側では `useEffect` として動作し、SSR の警告を回避します：

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR 環境で、レンダー後の同期的なエフェクト実行が必要な場合にいつでも使用してください。

## コンポーネント内部で使用されるフック {#hooks-used-internally-by-components}

これらは公開されていますが、通常は対応するコンポーネント経由で利用されます：

| フック | コンポーネント／領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` から） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 開閉状態とインデックスのみ。ズーム制御はコンポーネント側が保持 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` から） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` から） |
| `useLayoutContext` | レイアウト（`/layouts` から） |

`useCarousel` は意図的に上記の表から除外されています。このフックは独自にレンダーするスライダー向けにカルーセルの状態（インデックス、境界、自動再生）をエクスポートしますが、`<Carousel>` を駆動するものでは**ありません**。`<Carousel>` コンポーネントは同じ状態の独自のコピーを内部に保持しており、制御用 props を受け取らないため、フック側で何をしてもコンポーネントを動かすことはできません。どちらか一方のみを使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御されます。`useColorMode` フックは存在しません。`<ConfirmDialog>` と `<CommandPalette>` はコンポーネント専用であり、対になる `use*` フックはありません。

## コンポジションパターン {#composition-patterns}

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

`@omnitron-dev/prism/hooks` からエクスポートされているその他のフックとそのシグネチャを以下に示します。エクスポートされているすべてのフックを直接見つけることができます。

### 状態管理 {#state}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 開閉状態などのために `{ value, onTrue, onFalse, onToggle, setValue }` を返します |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのように部分的な更新ができる `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択の状態管理（選択、選択解除、切り替え、全選択）を行います |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダリング時の値を返します |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` を返します。`state` は `resetTimeout` の経過後に `'idle'` にリセットされます |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定期間からのカウントダウンを行います。上記の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | コールバックが変更されても維持され、アンマウント時にクリアされる `setTimeout` で、`{ reset, clear, isActive }` を返します |
| `useDebounce` | `<T>(value: T, delay = 500): T` | リアクティブな値をデバウンスし、`delay` ミリ秒間変化がなかった後にのみ値を反映します |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `{ debouncedCallback, cancel, flush }` を返します |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | スロットルされたコールバック関数を返します（`options`: `{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | コールバックが変更されても維持される `setInterval` です。条件付きフックを使わずに **`null` を渡すことで一時停止できます** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされたリスナーを登録し、アンマウント時に削除します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 中および初回レンダリング時は false、それ以降は true を返すハイドレーションガードです |
| `useMounted` | `(): { isMounted: () => boolean }` | 非同期処理の完了をガードするための `{ isMounted }` コールバックを返します（単なる真偽値ではありません） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダリングをスキップする `useLayoutEffect` です |

### レイアウトとサイズ {#layout-and-sizing}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを 1 つの値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態をまとめて返します。コンポーネントが複数のブレークポイントで分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同等の状態を、分岐に使える真偽値のセットとして返します |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI のメディアクエリフックです |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore` をベースにしており（SSR 中は `false`）、MUI のテーマコンテキストを必要とせずに `window.matchMedia(query)` 経由で直接 `boolean` を返します |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | モーダルなどで必要となる body のスクロールロックを制御します |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 関数と、ボタンを表示すべきかどうかの状態を返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数画像のサイズ（縦横寸法）を一度に取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 機能 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 返された要素（または `providedRef` の要素）の外側がクリックされたときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしでポップオーバーのアンカーと開閉状態を管理します |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をラップした Enter キー用フックです |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をラップした Escape キー用フックです |

他のページで触れられているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`）は、`/hooks` ではなく `/components`、`/core`、`/layouts`、`/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使用するコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得には、こちらのフックではなくそれらを使用してください）
