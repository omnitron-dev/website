---
sidebar_position: 6
id: "ja/frontend/prism/hooks-catalog"
slug: "/ja/docs/frontend/prism/hooks-catalog"
title: "フックカタログ"
description: "@omnitron-dev/prism/hooks からエクスポートされる 55 種類の React フック。"
locale: "ja"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# フックカタログ {#hooks-catalog}

`@omnitron-dev/prism/hooks` は、コンポーネント内部で使用され、アプリケーションのコード向けにも公開されているフックを提供します。必要な箇所では `useIsomorphicLayoutEffect` を使用しており、すべて SSR セーフです。

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 状態とデータ {#state--data}

### `useArray<T>` {#usearrayt}

手動の setState を使わないリアクティブな配列操作:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

現在の配列は `value`（`items` ではありません）です。戻り値は以下のとおりです。

| メンバー | 効果 |
| ------ | ------ |
| `value` | 現在の配列 |
| `setValue(items)` | 配列全体を置換 |
| `push(item)` | 末尾に追加 |
| `pushMany(items)` | 複数要素を末尾に追加 |
| `remove(itemOrPredicate)` | 一致する最初の値または述語に一致する要素を削除 |
| `removeAt(index)` | 指定インデックスの要素を削除 |
| `removeWhere(pred)` | 述語に一致するすべての要素を削除 |
| `updateAt(index, item)` | 指定インデックスの要素を置換 |
| `updateAtPartial(index, partial)` | 指定インデックスの要素に部分オブジェクトをマージ |
| `updateWhere(pred, update)` | 述語に一致するすべての要素を更新 |
| `insertAt(index, item)` | 指定インデックスに挿入 |
| `move(from, to)` | 並び替え（移動） |
| `swap(a, b)` | 2 つのインデックスの要素を入れ替え |
| `clear()` | `[]` にリセット |
| `reset()` | 初期値にリセット |
| `reverse()` / `sort(cmp?)` | インプレースで並び替え |

さらに、非破壊ヘルパー（`filter`、`find`、`findIndex`、`includes`）と算出プロパティ（`length`、`isEmpty`、`first`、`last`）も備えています。

### `useAsync<T>` {#useasynct}

ライフサイクルセーフな非同期状態 — フェッチ中のアンマウントを適切に処理します。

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

`{ data, loading, error, execute, reset, setData, setError }` を返します。オプションは `{ initialData, immediate, onSuccess, onError }` です。解決前にアンマウントされた場合、状態は更新されません（メモリリークの警告も出ません）。データ追跡なしの fire-and-forget 版については、`useAsyncFn`（`{ execute, loading, error }`）を参照してください。

### `useUpdateEffect` {#useupdateeffect}

初回レンダーをスキップする `useEffect` です。「初期マウント時ではなくプロップスの変更に反応したい」場合に便利です。

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

リアクティブなストレージミラーです。どちらも（`[value, setValue]` タプルではなく）オブジェクトを返します。

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage` は `{ state, setState, remove, hasValue }` を返し、タブセッション内のリロードをまたいで保持されます。`useCookies(key, initialState, options)` は `{ state, setState, setField, resetState }` を返し、リストではなく単一の Cookie キーを管理します。オブジェクトではなく `[value, setValue, removeValue]` タプルを返す `useLocalStorage`（`@omnitron-dev/prism/hooks` から再エクスポート）と対になります。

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

ブラウザーの「戻る」および「進む」で `configFromUrl` が更新されます。設定パネルでの編集内容を反映させるには `{ syncToUrl: true, values: currentSettings }` を渡します。マウント時は、流入した共有リンクが優先されます。変更時にも他のクエリパラメーター、URL フラグメント、およびルーターの履歴状態は保持されます。

認識されるパラメーターは `preset`、`mode`、`primary`（16進数）、`dir`、`density`、`contrast` です（`paramNames` オプションで名前を変更できます）。任意の型付きクエリ状態については、ご自身で `URLSearchParams` をパースするか、ルーターのローダーを使用してください。

## タイマーとライフサイクル {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` は `Date` インスタンス（デフォルトの `placeholder: '- -'`）を受け取り、1 秒ごとにティックして 2 桁の文字列を返します。`useCountdownSeconds(n)` は手動で開始するカウントダウン（OTP 再送信タイマーに最適）で、`start()` を呼び出すまで `n` のまま待機します。

### `useThrottle<T>` {#usethrottlet}

高速に変化する値を `ms` ミリ秒あたり最大 1 回の更新にスロットリングします（省略可能な第 3 引数 `{ leading?: boolean; trailing?: boolean }` のデフォルトはいずれも `true` です）。

```tsx
const throttled = useThrottle(scrollY, 100);
```

デバウンスとは異なり、スロットルはリーディングエッジを出力した後、ウィンドウごとに最大 1 回のみ出力します。

### `useOnlineStatus` {#useonlinestatus}

リアクティブな `navigator.onLine` です。単なる真偽値ではなくオブジェクトを返します。

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` および `offline` イベントを監視します（`useSyncExternalStore` により SSR セーフです）。

## レイアウトとサイジング {#layout--sizing}

### `useClientRect` {#useclientrect}

バウンディング矩形とスクロール寸法を取得します。フックが ref を提供します。

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

値のデフォルトは `0`（null にはなりません）で、リサイズやスクロール時に更新されます。省略可能な引数 `(inputRef?, eventType?)` も受け取り、`scrollWidth`、`scrollHeight`、`update` も返します。

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

一貫した SSR / ハイドレーションスナップショットのために `useSyncExternalStore` を基盤としており（`initialWidth` のデフォルトは `1200`、`initialHeight` のデフォルトは `800`）、レンダリングのスラッシングを防ぐため内部でデバウンス（デフォルト `100` ms）されます。省略可能な `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` を受け取り、MUI に準拠したブレークポイントの真偽値（`isTablet: 600–899px`、`isDesktop: >= 900px`、`isLargeDesktop: >= 1200px`）を公開します。

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition` はスクロール位置 `x` / `y`（`scrollX` / `scrollY` ではありません）に加え、方向と端のフラグを返します。`useScrollOffsetTop(defaultValue)` は `{ offsetTop, elementRef }` を返し、固定ピクセル値の代わりに要素のオフセットを追跡するために `elementRef` をアタッチします。

### `useBackToTop` {#usebacktotop}

表示状態とトップへのスクロールハンドラー（`{ isVisible, onBackToTop, setIsVisible }`）を返します。しきい値は位置引数として指定し、`'NN%'` 文字列（スクロール進捗率）またはピクセル数値（下端からの距離）をとります（デフォルト `'90%'`）。第 2 引数には省略可能な `debounce`（デフォルト `false`）を指定できます。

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

このフックはアタッチするための `ref` コールバックを返します（ref 引数は受け取りません）。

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

（`hasMore`/`onLoadMore` 設定ではなく）ページ取得関数を受け取り、ページング状態自体を管理します。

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

取得関数は `{ items, pageInfo: { hasNextPage, endCursor } }` を返します。フックはページを `items` にフラット化し（`pages`、`error`、`isLoading`、`isEmpty`、`totalCount`、`refresh`、`reset`、`prependItems`、`appendItems`、`removeItem`、`updateItem` も返します）、`sentinelRef` が交差したときに自動読み込みを行います。ほとんどのアプリケーションでは無限スクロールよりもページネーションの方が使いやすいため、使用は控えめにすることをお勧めします。

### `useFocusTrap` {#usefocustrap}

このフックは `{ ref, focusFirst, focusLast }` を返しますので、`ref` を分割代入してください。有効化オプションは（`active` ではなく）`enabled` です。

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

コンテナー内に Tab ナビゲーションを閉じ込めます（オプション: `enabled`、`autoFocus`、`restoreFocus`、`focusableSelector`）。モーダル／ドロワー／ダイアログの各コンポーネントが内部的にこれを使用しています。

### `useKeyboardShortcut` {#usekeyboardshortcut}

ショートカットは `'cmd+k'` のような文字列や配列ではなく、記述子オブジェクト `{ key, ctrl?, shift?, alt?, meta? }`（1 回の呼び出しにつき 1 つ）で指定します。

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` は Ctrl または Cmd に一致します。input / textarea / contenteditable にフォーカスがある間ショートカットを抑制するには `ignoreInputs: true` を設定してください（デフォルトはオフ）。`enabled` はリスナー全体の有効／無効を切り替えます。

## インタラクション {#interaction}

### `useDoubleClick` {#usedoubleclick}

シングルクリックとダブルクリックを区別します（ダブルクリック判定ウィンドウの経過後にのみシングルクリックが発火するよう遅延が組み込まれています）。オプションは `click`、`doubleClick`、`timeout` で、フックは単一のクリックハンドラーを返します。

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

マウント時ではなくオンデマンドでクエリを実行します。クエリ関数を渡し、`query(variables)` を呼び出して実行します。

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

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` を返し、オプションで `cacheTime` / `staleTime` / `retry` を指定できます。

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

Prism の `useMutation` は `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` を返し、`onMutate`、`onSuccess`、`onError`、`onSettled`、`retry`、`retryDelay` を受け取ります。楽観的更新は `onMutate` で行い、ロールバックは `onError` で行ってください（個別の `optimistic`/`rollback` オプションはありません）。

RPC ミューテーションには、`@omnitron-dev/netron-react` の `useMutation` の使用を推奨します（キャッシュと統合されています）。Prism 版は非 RPC 操作向けです。

### `usePopoverHover` {#usepopoverhover}

ホバーで管理されるポップオーバーの開閉状態です。トリガー ref、開閉ハンドラー、およびアンカー要素を返します（`triggerProps` / `popoverProps` のバンドルはありません）。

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

`{ visible, toggle, show, hide, type }`（ビルド済みボタンではなく状態とヘルパー）を返します。独自のアドーンメントに `type` と `toggle` を組み込んでください。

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

クライアントでは `useLayoutEffect`、サーバーでは `useEffect` として動作し、SSR の警告を回避します。

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR を行う環境で、レンダー後の同期的な実行がエフェクトに必要な場合にいつでも使用してください。

## コンポーネント内部で使用されるフック {#hooks-used-internally-by-components}

これらは公開されていますが、通常は対応するコンポーネント経由で利用されます。

| フック | コンポーネント / 領域 |
| ---- | --------- |
| `useMenu` | `<Menu>`（`@omnitron-dev/prism` より） |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 開閉状態とインデックスのみ。ズームはコンポーネント側が管理します |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>`（`/core` より） |
| `useSettingsStore` | 設定 / テーマモード / 密度（`/state` より） |
| `useLayoutContext` | レイアウト（`/layouts` より） |

上の表に `useCarousel` がないのは意図的です。このフックは独自に描画するスライダー向けのカルーセル状態（インデックス、境界、自動再生）をエクスポートしますが、`<Carousel>` を制御するものでは**ありません**。`<Carousel>` コンポーネントは同じ状態の独自のコピーを保持しており、制御用プロップスを受け取らないため、このフックで何をしても動かすことはできません。どちらか一方のみを使用してください。

ダークモードは `useSettingsStore`（`mode`、`setMode`、`toggleMode`）を通じて制御され、`useColorMode` フックはありません。`<ConfirmDialog>` と `<CommandPalette>` はコンポーネント専用です（対応する `use*` フックはありません）。

## コンポジションパターン {#composition-patterns}

フックは自由に組み合わせることができます。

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

`@omnitron-dev/prism/hooks` からエクスポートされているその他のフックとそのシグネチャを以下に一覧表示します。エクスポートされているすべてのフックを直接確認できます。

### 状態管理 {#state}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 開閉状態などのために `{ value, onTrue, onFalse, onToggle, setValue }` を返します |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | クラスコンポーネントのように部分的な更新ができる `setState` です |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 複数選択の状態（選択、選択解除、切り替え、すべて選択）を管理します |
| `usePrevious` | `<T>(value: T): T \| undefined` | 前回のレンダー時の値を返します |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` を返します。`state` は `resetTimeout` 経過後に `'idle'` へリセットされます |

### タイマーとライフサイクル {#timers-and-lifecycle}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 指定した期間からのカウントダウンを行います。上記の `useCountdownDate` / `useCountdownSeconds` も参照してください |
| `useTimeout` | `(callback: () => void, delay: number)` | コールバックの変更に追従し、アンマウント時にクリアされる `setTimeout` です。`{ reset, clear, isActive }` を返します |
| `useDebounce` | `<T>(value: T, delay = 500): T` | リアクティブな値をデバウンスし、`delay` ミリ秒間変化がない場合にのみ値を出力します |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay: 500)` | `{ debouncedCallback, cancel, flush }` を返します |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | スロットルされたコールバック関数を返します（`options`: `{ leading?, trailing? }`） |
| `useInterval` | `(callback: () => void, delay: number \| null)` | コールバックの変更に追従する `setInterval` です。条件付きフックを使う代わりに **`null` を渡すことで一時停止**できます |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | イベント名で型付けされたリスナーを登録し、アンマウント時に削除します |
| `useIsClient` | `(): UseIsClientReturn` | SSR 中および初回レンダー時は `false`、それ以降は `true` となるハイドレーションガードです |
| `useMounted` | `(): { isMounted: () => boolean }` | 非同期処理の完了時をガードするための `{ isMounted }` コールバックを返します（生の真偽値ではありません） |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 初回レンダーをスキップする `useLayoutEffect` です |

### レイアウトとサイジング {#layout-and-sizing}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 現在のブレークポイントを単一の値として返します |
| `useBreakpoints` | `(): UseBreakpointsReturn` | すべてのブレークポイントの状態を一度に返します。コンポーネントが複数の条件で分岐する場合に使用します |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 同様に、分岐用の真偽値セットとして返します |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI のメディアクエリフックです |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore` を基盤とし（SSR 中は `false`）、MUI テーマコンテキストを必要とせずに `window.matchMedia(query)` 経由で生の `boolean` を返します |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | body のスクロールをロックします（モーダルなどに必要です） |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 関数と、ボタンを表示すべきかどうかの状態を返します |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 複数の画像の寸法を同時に取得します |

### ポインターとキーボード {#pointer-and-keyboard}

| フック | シグネチャ | 概要 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 返された要素（または `providedRef`）の外側がクリックされたときに発火します |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | コンポーネントなしでポップオーバーのアンカーと開閉状態を管理します |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をベースにした Enter キー用フックです |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` をベースにした Escape キー用フックです |

他のページで紹介されているフック（`useSnackbar`、`useLightbox`、`useCarousel`、`useChart`、`useMenu`、`usePrismContext`、`useOverlayFocusReturn`、`useLayoutContext`、`useSettingsStore`）は、`/hooks` ではなく `/components`、`/core`、`/layouts`、`/state` からエクスポートされているため、この一覧には含まれていません。

## 関連項目 {#see-also}

- [コンポーネントカタログ](./components.md) — これらのフックと組み合わせて使用するコンポーネント
- [フォーム](./forms.md) — フォームパターンで使用されるフック
- [netron-react フック](../netron/react.md) — RPC 固有のフック（Titan バックエンドからのデータ取得にはこれらではなく、あちらを使用してください）
