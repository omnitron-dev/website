---
sidebar_position: 6
id: "ko/frontend/prism/hooks-catalog"
slug: "/ko/docs/frontend/prism/hooks-catalog"
title: "훅 카탈로그"
description: "@omnitron-dev/prism/hooks에서 내보내는 55개의 React 훅입니다."
locale: "ko"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# 훅 카탈로그 {#hooks-catalog}

`@omnitron-dev/prism/hooks`는 컴포넌트 내부에서 사용되며 사용자 코드에서도 활용할 수 있도록 노출된 훅들을 제공합니다. 필요한 곳에 `useIsomorphicLayoutEffect`를 사용하여 모든 훅이 SSR 안전(SSR-safe)하게 동작합니다.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 상태 및 데이터 {#state--data}

### `useArray<T>` {#usearrayt}

수동으로 setState를 호출하지 않고 반응형 배열 연산을 수행합니다:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

현재 배열은 `items`가 아니라 `value`입니다. 반환값은 다음과 같습니다:

| 멤버 | 동작 |
| ------ | ------ |
| `value` | 현재 배열 |
| `setValue(items)` | 전체 배열 교체 |
| `push(item)` | 끝에 추가 |
| `pushMany(items)` | 여러 항목 끝에 추가 |
| `remove(itemOrPredicate)` | 일치하는 첫 번째 값 또는 조건식(predicate)에 해당하는 항목 제거 |
| `removeAt(index)` | 지정한 인덱스의 항목 제거 |
| `removeWhere(pred)` | 조건식과 일치하는 모든 항목 제거 |
| `updateAt(index, item)` | 지정한 인덱스의 항목 교체 |
| `updateAtPartial(index, partial)` | 지정한 인덱스의 항목에 부분 객체 병합 |
| `updateWhere(pred, update)` | 조건식과 일치하는 모든 항목 업데이트 |
| `insertAt(index, item)` | 지정한 인덱스에 항목 삽입 |
| `move(from, to)` | 순서 이동 |
| `swap(a, b)` | 두 인덱스의 항목 맞교환 |
| `clear()` | `[]`로 초기화 |
| `reset()` | 초기값으로 재설정 |
| `reverse()` / `sort(cmp?)` | 제자리(in-place) 순서 변경 |

또한 원본을 변경하지 않는 헬퍼(`filter`, `find`, `findIndex`, `includes`)와 계산된 읽기 속성(`length`, `isEmpty`, `first`, `last`)도 함께 제공합니다.

### `useAsync<T>` {#useasynct}

생명주기에 안전한 비동기 상태 훅으로, 데이터를 가져오는 도중 언마운트되는 상황을 안전하게 처리합니다.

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

`{ data, loading, error, execute, reset, setData, setError }`를 반환합니다. 옵션은 `{ initialData, immediate, onSuccess, onError }`입니다. Promise가 완료되기 전에 언마운트되면 상태를 업데이트하지 않으므로 메모리 누수 경고가 발생하지 않습니다. 데이터 추적 없이 실행만 수행하는(fire-and-forget) 변형 훅은 `useAsyncFn` (`{ execute, loading, error }`)을 참고하시기 바랍니다.

### `useUpdateEffect` {#useupdateeffect}

첫 번째 렌더링을 건너뛰는 `useEffect`로, "초기 마운트 시에는 실행하지 않고 prop 변경에만 반응"해야 할 때 유용합니다:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

반응형 스토리지 미러 훅입니다. 두 훅 모두 `[value, setValue]` 튜플이 아닌 객체를 반환합니다:

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`는 `{ state, setState, remove, hasValue }`를 반환하며 탭 세션 내에서 새로고침 이후에도 값이 유지됩니다. `useCookies(key, initialState, options)`는 `{ state, setState, setField, resetState }`를 반환하며 목록이 아닌 단일 쿠키 키를 관리합니다. `@omnitron-dev/prism/hooks`에서 다시 내보내는 `useLocalStorage`와 함께 사용할 수 있습니다.

### `useConfigFromQuery` {#useconfigfromquery}

공유 가능한 데모/미리보기 링크를 위해 **테마 구성**(preset / mode / primary / direction / density / contrast)을 URL 쿼리 매개변수와 동기화합니다. 범용 스키마 기반 쿼리 상태 훅은 아닙니다.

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

브라우저의 뒤로 가기 및 앞으로 가기 동작 시 `configFromUrl`이 업데이트됩니다. 설정 패널에서 변경한 내용을 URL에 반영하려면 `{ syncToUrl: true, values: currentSettings }`를 전달하시기 바랍니다. 마운트 시점에는 전달된 공유 링크의 값이 우선 적용됩니다. 변경 시 다른 쿼리 매개변수, URL 프래그먼트, 라우터의 히스토리 상태는 그대로 유지됩니다.

인식되는 매개변수는 `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast`입니다(`paramNames` 옵션을 통해 이름을 변경할 수 있습니다). 임의의 타입이 지정된 쿼리 상태가 필요하다면 `URLSearchParams`를 직접 파싱하거나 라우터 로더를 사용하시기 바랍니다.

## 타이머 및 생명주기 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)`는 특정 타임스탬프까지 카운트다운하며 매초 갱신되고 두 자리 문자열을 반환합니다. `useCountdownSeconds(n)`은 수동으로 시작하는 카운트다운으로(OTP 재전송 타이머에 적합함), `start()`를 호출하기 전까지는 `n` 값을 유지합니다.

### `useThrottle<T>` {#usethrottlet}

빠르게 변하는 값을 `ms`당 최대 한 번만 업데이트되도록 스로틀링합니다:

```tsx
const throttled = useThrottle(scrollY, 100);
```

디바운스(debounce)와 달리, 스로틀(throttle)은 선두 에지(leading edge)에서 먼저 방출한 뒤 각 시간 창(window)당 최대 한 번씩만 값을 내보냅니다.

### `useOnlineStatus` {#useonlinestatus}

반응형 `navigator.onLine` 훅입니다. 단순 불리언이 아니라 객체를 반환합니다:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` 및 `offline` 이벤트를 수신합니다(`useSyncExternalStore`를 통해 SSR 안전하게 동작합니다).

## 레이아웃 및 크기 측정 {#layout--sizing}

### `useClientRect` {#useclientrect}

경계 사각형(bounding rect)과 스크롤 크기를 반환합니다. ref는 훅에서 제공합니다:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

기본값은 `0`이며(`null`이 되지 않음) 리사이즈 및 스크롤 시 업데이트됩니다.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

렌더링 과부하를 방지하기 위해 내부적으로 디바운스 처리되며(기본값 100ms), MUI 기준에 맞춘 브레이크포인트 불리언 값을 노출합니다.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition`은 (`scrollX` / `scrollY`가 아닌) 스크롤 `x` / `y`와 방향 및 끝(edge) 플래그를 반환합니다. `useScrollOffsetTop(defaultValue)`는 `{ offsetTop, elementRef }`를 반환하며, 고정된 픽셀 값 대신 요소의 오프셋을 추적하려면 `elementRef`를 연결하시기 바랍니다.

### `useBackToTop` {#usebacktotop}

표시 여부 상태와 맨 위로 스크롤 핸들러를 반환합니다. 임계값(threshold)은 위치 인자(positional arg)로 전달하며, `'NN%'` 형식의 문자열(스크롤 진행률) 또는 픽셀 숫자(하단으로부터의 거리)를 지정할 수 있습니다(기본값 `'90%'`):

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## 가시성 및 포커스 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

이 훅은 연결할 `ref` 콜백을 반환합니다(ref를 인자로 받지 않습니다):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }`를 반환합니다. 지연 로딩(lazy-loading) 패턴의 기반이 됩니다.

### `useInfiniteScroll` {#useinfinitescroll}

(`hasMore`/`onLoadMore` 설정 객체가 아니라) 페이지 조회 함수를 인자로 받으며 페이징 상태를 자체적으로 관리합니다:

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

조회 함수는 `{ items, pageInfo: { hasNextPage, endCursor } }`를 반환해야 하며, 훅은 페이지들을 `items`로 평탄화하고 `sentinelRef`가 교차할 때 자동으로 다음 데이터를 불러옵니다. 대부분의 애플리케이션에서는 무한 스크롤보다 페이지네이션이 더 사용자 친화적이므로 꼭 필요한 경우에만 사용하시기 바랍니다.

### `useFocusTrap` {#usefocustrap}

이 훅은 `{ ref, focusFirst, focusLast }`를 반환하므로 `ref`를 구조 분해하여 사용하시기 바랍니다. 활성화 옵션은 (`active`가 아닌) `enabled`입니다:

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

컨테이너 내부에 Tab 키 탐색을 가둡니다(옵션: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). 모달 / 드로어 / 다이얼로그 컴포넌트가 내부적으로 이 훅을 사용합니다.

### `useKeyboardShortcut` {#usekeyboardshortcut}

단축키는 `'cmd+k'` 문자열이나 배열이 아니라 `{ key, ctrl?, shift?, alt?, meta? }` 형식의 디스크립터 객체(호출당 하나)로 전달합니다:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true`는 Ctrl 또는 Cmd 키와 일치합니다. 포커스가 input / textarea / contenteditable 요소에 있을 때 단축키 동작을 억제하려면 `ignoreInputs: true`를 설정하시기 바랍니다(기본값은 비활성). `enabled`는 리스너 전체를 켜고 끕니다.

## 상호작용 {#interaction}

### `useDoubleClick` {#usedoubleclick}

단일 클릭과 더블 클릭을 구분합니다(더블 클릭 판정 시간 창이 지난 후에만 단일 클릭이 실행되도록 지연이 내장되어 있습니다). 옵션은 `click`, `doubleClick`, `timeout`이며, 훅은 단일 클릭 핸들러를 반환합니다:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

마운트 시점이 아니라 필요할 때 쿼리를 실행합니다. 쿼리 함수를 전달한 뒤 `query(variables)`를 호출하여 실행하시기 바랍니다:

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

`{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }`를 반환하며 선택적으로 `cacheTime` / `staleTime` / `retry` 옵션을 지원합니다.

### `useMutation` (Prism 버전) {#usemutation-prisms}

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

Prism의 `useMutation`은 `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }`을 반환합니다. 낙관적 업데이트(optimistic update)는 `onMutate`에서 수행하고 롤백은 `onError`에서 처리하시기 바랍니다(별도의 `optimistic`/`rollback` 옵션은 없습니다).

RPC 뮤테이션에는 캐시와 통합되는 `@omnitron-dev/netron-react`의 `useMutation`을 사용하는 것이 좋습니다. Prism 버전은 비-RPC 작업용입니다.

### `usePopoverHover` {#usepopoverhover}

호버로 제어되는 팝오버 열림 상태를 관리합니다. 트리거 ref + 열기/닫기 핸들러 + 앵커 요소를 반환합니다(`triggerProps` / `popoverProps` 묶음 객체는 제공하지 않습니다):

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

`{ visible, toggle, show, hide, type }`를 반환합니다(미리 만들어진 버튼이 아니라 상태와 헬퍼입니다). 직접 구성한 입력 장식(adornment)에 `type`과 `toggle`을 연결하시기 바랍니다:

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

## SSR 및 동형성(Isomorphism) {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

클라이언트에서는 `useLayoutEffect`로, 서버에서는 `useEffect`로 동작하여 SSR 경고를 방지합니다:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

SSR 환경에서 렌더링 직후 동기적으로 실행되어야 하는 이펙트가 있을 때 사용하시기 바랍니다.

## 컴포넌트 내부에서 사용되는 훅 {#hooks-used-internally-by-components}

다음 훅들은 외부로 노출되어 있지만, 일반적으로는 대응하는 컴포넌트를 통해 사용합니다:

| 훅 | 컴포넌트 / 영역 |
| ---- | --------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism`에서 제공) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 열림 상태 및 인덱스만 관리하며, 확대/축소는 컴포넌트가 자체 관리함 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core`에서 제공) |
| `useSettingsStore` | 설정 / 테마 모드 / 밀도 (`/state`에서 제공) |
| `useLayoutContext` | 레이아웃 (`/layouts`에서 제공) |

위 표에서 `useCarousel`은 의도적으로 제외되어 있습니다. 이 훅은 직접 렌더링하는 슬라이더를 위해 인덱스, 경계값, 자동 재생과 같은 캐러셀 상태를 내보낼 뿐이며, `<Carousel>`을 제어하지는 **않습니다**. `<Carousel>` 컴포넌트는 동일한 상태의 자체 사본을 유지하며 제어(controlled) prop을 받지 않으므로, 이 훅으로 무엇을 하든 `<Carousel>`을 움직일 수 없습니다. 둘 중 하나만 선택하여 사용하시기 바랍니다.

다크 모드는 `useSettingsStore` (`mode`, `setMode`, `toggleMode`)를 통해 제어하며, `useColorMode` 훅은 존재하지 않습니다. `<ConfirmDialog>`와 `<CommandPalette>`는 컴포넌트 전용으로 제공됩니다(짝을 이루는 `use*` 훅이 없음).

## 조합 패턴 {#composition-patterns}

훅들은 자유롭게 조합하여 사용할 수 있습니다:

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

## 추가 내보내기 {#also-exported}

`@omnitron-dev/prism/hooks`에서 추가로 내보내는 모든 훅을 바로 찾을 수 있도록
시그니처와 함께 아래에 정리했습니다.

### 상태 {#state}

| 훅 | 시그니처 | 역할 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 모든 다이얼로그에 필요한 열림/닫힘 상태를 위해 `setTrue` / `setFalse` / `toggle`을 제공하는 불리언 상태입니다 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 클래스 컴포넌트처럼 부분 업데이트를 지원하는 `setState`입니다 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 다중 선택 상태를 관리합니다 — 선택, 선택 해제, 토글, 전체 선택을 지원합니다 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 이전 렌더링의 값을 반환합니다 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | 자동으로 초기화되는 `copied` 플래그와 함께 클립보드 복사를 처리합니다 |

### 타이머 및 라이프사이클 {#timers-and-lifecycle}

| 훅 | 시그니처 | 역할 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 지정한 기간에서 카운트다운합니다. 위의 `useCountdownDate` / `useCountdownSeconds`도 함께 참고하세요 |
| `useTimeout` | `(callback: () => void, delay: number)` | 콜백이 변경되어도 유지되며 언마운트 시 정리되는 `setTimeout`입니다 |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 반응형 값을 디바운스하여 `delay` ms 동안 변경이 없을 때만 값을 방출합니다 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | 값을 디바운스하는 `useDebounce`와 달리 함수 호출을 디바운스합니다 |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle`의 콜백 버전입니다 |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 콜백이 변경되어도 유지되는 `setInterval`입니다. 조건부 훅을 사용하는 대신 **`null`을 전달하면 일시 정지**됩니다 |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 이벤트 이름으로 타입이 지정된 리스너를 추가하고 언마운트 시 제거합니다 |
| `useIsClient` | `(): UseIsClientReturn` | SSR 및 첫 렌더링에서는 false, 이후에는 true를 반환하는 하이드레이션 가드입니다 |
| `useMounted` | `(): UseMountedReturn` | 비동기 작업 완료 시 가드로 사용할 수 있도록 컴포넌트의 마운트 유지 여부를 반환합니다 |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 첫 렌더링을 건너뛰는 `useLayoutEffect`입니다 |

### 레이아웃 및 크기 {#layout-and-sizing}

| 훅 | 시그니처 | 역할 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 현재 브레이크포인트를 단일 값으로 반환합니다 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 모든 브레이크포인트의 상태를 한 번에 반환합니다 — 컴포넌트가 여러 브레이크포인트에 따라 분기할 때 사용하세요 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 동일한 정보를 분기 처리하기 쉬운 불리언 집합 형태로 반환합니다 |
| `useMediaQuery` | `(query: string): boolean` | 단일 미디어 쿼리 일치 여부를 확인합니다 |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | 일치 상태가 세부적으로 분리된 미디어 쿼리 훅입니다 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | body 스크롤을 잠급니다 — 모달에 필요한 기능입니다 |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 함수와 버튼 표시 여부를 함께 반환합니다 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 여러 이미지의 크기 정보를 한 번에 조회합니다 |

### 포인터 및 키보드 {#pointer-and-keyboard}

| 훅 | 시그니처 | 역할 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | 반환된 ref 바깥쪽을 클릭했을 때 실행됩니다 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 별도 컴포넌트 없이 팝오버에 필요한 앵커와 열림 상태를 제공합니다 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut`을 기반으로 Enter 키 입력을 처리합니다 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut`을 기반으로 Escape 키 입력을 처리합니다 |

다른 페이지에서 언급된 훅(`useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore`)은 `/hooks`가 아니라 `/components`,
`/core`, `/layouts`, `/state`에서 내보내므로 이 목록에는 포함되어 있지 않습니다.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 이 훅들과 함께 사용하는 컴포넌트
- [폼](./forms.md) — 폼 패턴에서 사용하는 훅
- [netron-react 훅](../netron/react.md) — RPC 전용 훅
  (Titan 백엔드에서 데이터를 가져올 때는 이 페이지의 훅이 아니라 해당 훅을 사용하세요)
