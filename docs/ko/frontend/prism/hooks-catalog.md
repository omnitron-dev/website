---
sidebar_position: 6
id: "ko/frontend/prism/hooks-catalog"
slug: "/ko/docs/frontend/prism/hooks-catalog"
title: "훅 카탈로그"
description: "@omnitron-dev/prism/hooks에서 내보내는 55개의 React 훅입니다."
locale: "ko"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "2b823334b95f4cc8"
---

# 훅 카탈로그 {#hooks-catalog}

`@omnitron-dev/prism/hooks`는 컴포넌트 내부에서 사용되며 개발자 코드에서도 활용할 수 있도록 공개된 훅들을 제공합니다. 필요한 모든 곳에 `useIsomorphicLayoutEffect`가 적용되어 SSR 환경에서도 안전하게 동작합니다.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## 상태 및 데이터 {#state--data}

### `useArray<T>` {#usearrayt}

수동 setState 없이 반응형 배열 연산을 수행합니다:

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
| `remove(itemOrPredicate)` | 값 또는 조건자와 일치하는 첫 번째 항목 제거 |
| `removeAt(index)` | 지정한 인덱스의 항목 제거 |
| `removeWhere(pred)` | 조건자와 일치하는 모든 항목 제거 |
| `updateAt(index, item)` | 지정한 인덱스의 항목 교체 |
| `updateAtPartial(index, partial)` | 지정한 인덱스의 항목에 부분 속성 병합 |
| `updateWhere(pred, update)` | 조건자와 일치하는 모든 항목 업데이트 |
| `insertAt(index, item)` | 지정한 인덱스에 삽입 |
| `move(from, to)` | 순서 이동 |
| `swap(a, b)` | 두 인덱스의 항목 맞바꾸기 |
| `clear()` | `[]`로 초기화 |
| `reset()` | 초기값으로 재설정 |
| `reverse()` / `sort(cmp?)` | 제자리(in-place) 순서 반전 / 정렬 |

또한 비변이(non-mutating) 헬퍼(`filter`, `find`, `findIndex`, `includes`)와 계산된 읽기 속성(`length`, `isEmpty`, `first`, `last`)을 추가로 제공합니다.

### `useAsync<T>` {#useasynct}

생명주기에 안전한 비동기 상태로, 데이터 가져오기(fetch) 중 발생하는 언마운트를 처리합니다.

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

`{ data, loading, error, execute, reset, setData, setError }`를 반환합니다. 옵션은 `{ initialData, immediate, onSuccess, onError }`입니다. Promise가 완료(resolve)되기 전에 언마운트되면 상태를 업데이트하지 않으므로 메모리 누수 경고가 발생하지 않습니다. 데이터를 추적하지 않고 실행만 하는(fire-and-forget) 변형이 필요하다면 `useAsyncFn`(`{ execute, loading, error }`)을 참고하시기 바랍니다.

### `useUpdateEffect` {#useupdateeffect}

첫 번째 렌더링을 건너뛰는 `useEffect`로, "초기 마운트가 아닌 prop 변경에만 반응"해야 할 때 유용합니다:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

반응형 스토리지 미러입니다. 두 훅 모두(`[value, setValue]` 튜플이 아닌) 객체를 반환합니다:

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`는 `{ state, setState, remove, hasValue }`를 반환하며 탭 세션 내 새로고침 이후에도 값이 유지됩니다. `useCookies(key, initialState, options)`는 `{ state, setState, setField, resetState }`를 반환하며 목록이 아니라 단일 쿠키 키를 관리합니다. `@omnitron-dev/prism/hooks`에서 다시 내보내는 `useLocalStorage`와 짝을 이루며, `useLocalStorage`는 객체가 아니라 `[value, setValue, removeValue]` 튜플을 반환합니다.

### `useConfigFromQuery` {#useconfigfromquery}

공유 가능한 데모/미리보기 링크를 위해 **테마 설정**(preset / mode / primary / direction / density / contrast)을 URL 쿼리 파라미터와 동기화합니다. 범용 스키마 기반 쿼리 상태 훅은 아닙니다.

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

브라우저의 뒤로 가기 및 앞으로 가기 동작 시 `configFromUrl`이 업데이트됩니다. 설정 패널에서 수행한 편집 내용을 미러링하려면 `{ syncToUrl: true, values: currentSettings }`를 전달하십시오. 마운트 시에는 전달된 공유 링크의 값이 우선 적용됩니다. 변경 시 다른 쿼리 파라미터, URL 프래그먼트 및 라우터의 히스토리 상태는 그대로 보존됩니다.

인식되는 파라미터는 `preset`, `mode`, `primary`(hex), `dir`, `density`, `contrast`입니다(`paramNames` 옵션으로 이름을 변경할 수 있습니다). 임의의 타입이 지정된 쿼리 상태를 다루려면 직접 `URLSearchParams`를 파싱하거나 라우터 로더(loader)를 사용하십시오.

## 타이머 및 생명주기 {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)`는 `Date` 인스턴스를 인수로 받아(기본 `placeholder: '- -'`) 매초 카운트다운하며 두 자리 문자열을 반환합니다. `useCountdownSeconds(n)`는 수동으로 시작하는 카운트다운으로(OTP 재전송 타이머에 적합) `start()`를 호출하기 전까지는 `n`을 유지합니다.

### `useThrottle<T>` {#usethrottlet}

빠르게 변경되는 값을 `ms`당 최대 한 번의 업데이트로 제한(throttle)합니다(선택적 세 번째 인수 `{ leading?: boolean; trailing?: boolean }`, 기본값은 모두 `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

디바운스(debounce)와 달리 스로틀(throttle)은 선행 에지(leading edge)를 즉시 방출한 뒤 윈도우당 최대 한 번씩 값을 방출합니다.

### `useOnlineStatus` {#useonlinestatus}

반응형 `navigator.onLine` 상태입니다. 단순 불리언이 아니라 객체를 반환합니다:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` 및 `offline` 이벤트를 수신 대기합니다(`useSyncExternalStore`를 통해 SSR 환경에서도 안전합니다).

## 레이아웃 및 크기 측정 {#layout--sizing}

### `useClientRect` {#useclientrect}

경계 사각형(bounding rect)과 스크롤 크기를 제공합니다. 이 훅은 `ref`를 직접 반환합니다:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

값의 기본값은 `0`이며(절대 null이 아님) 리사이즈 또는 스크롤 시 업데이트됩니다. 또한 선택적 인수 `(inputRef?, eventType?)`를 받을 수 있으며 `scrollWidth`, `scrollHeight`, `update`를 반환합니다.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

일관된 SSR/하이드레이션 스냅샷을 위해 `useSyncExternalStore`를 기반으로 구현되었으며(`initialWidth` 기본값 `1200`, `initialHeight` 기본값 `800`), 과도한 렌더링을 방지하기 위해 내부적으로 디바운스가 적용되어 있습니다(기본 `100` ms). 선택적 옵션 `{ breakpoints?, debounce?, initialWidth?, initialHeight? }`를 받으며 MUI 기준에 맞춘 브레이크포인트 불리언 값(`isTablet: 600–899px`, `isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`)을 노출합니다.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition`은 (`scrollX` / `scrollY`가 아닌) 스크롤 `x` / `y` 값과 함께 방향 및 가장자리 플래그를 반환합니다. `useScrollOffsetTop(defaultValue)`는 `{ offsetTop, elementRef }`를 반환하며, 고정 픽셀 값 대신 특정 요소의 오프셋을 추적하려면 해당 요소에 `elementRef`를 연결하십시오.

### `useBackToTop` {#usebacktotop}

표시 여부 상태와 맨 위로 스크롤하는 핸들러(`{ isVisible, onBackToTop, setIsVisible }`)를 반환합니다. 임계값(threshold)은 위치 인수로 전달하며 `'NN%'` 문자열(스크롤 진행률) 또는 픽셀 숫자(하단에서의 거리)를 사용할 수 있습니다. 기본값은 `'90%'`이며 선택적 두 번째 인수로 `debounce`(기본값 `false`)를 받습니다:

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

## 가시성 및 포커스 {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

이 훅은 (ref 인수를 받는 대신) 연결할 `ref` 콜백을 반환합니다:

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

(`hasMore`/`onLoadMore` 설정 대신) 페이지 페치(fetch) 함수를 인수로 받으며 페이징 상태를 자체적으로 관리합니다:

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

페치 함수는 `{ items, pageInfo: { hasNextPage, endCursor } }`를 반환하며, 이 훅은 페이지들을 `items`로 평탄화(flatten)하고(`pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem`, `updateItem`도 함께 반환) `sentinelRef`가 교차할 때 자동으로 다음 페이지를 불러옵니다. 대부분의 앱에서는 무한 스크롤보다 페이지네이션이 사용자에게 더 친숙하므로 꼭 필요한 경우에만 사용하시기 바랍니다.

### `useFocusTrap` {#usefocustrap}

이 훅은 `{ ref, focusFirst, focusLast }`를 반환하므로 `ref`를 구조 분해하여 사용하십시오. 활성화 옵션은 (`active`가 아니라) `enabled`입니다:

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

컨테이너 내부에 Tab 키 탐색을 가둡니다(옵션: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). 모달, 드로어, 다이얼로그 컴포넌트들이 내부적으로 이 훅을 사용합니다.

### `useKeyboardShortcut` {#usekeyboardshortcut}

단축키는 `'cmd+k'` 문자열이나 배열이 아니라 `{ key, ctrl?, shift?, alt?, meta? }` 형태의 디스크립터 객체(호출당 하나)입니다:

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true`는 Ctrl 또는 Cmd 키와 일치합니다. 입력 필드(`input` / `textarea` / `contenteditable`)에 포커스가 있을 때 단축키를 비활성화하려면 `ignoreInputs: true`를 설정하십시오(기본값은 비활성화). `enabled`는 리스너 자체를 켜거나 끕니다.

## 상호작용 {#interaction}

### `useDoubleClick` {#usedoubleclick}

단일 클릭과 더블 클릭을 구분합니다(더블 클릭 대기 시간 이후에만 단일 클릭이 실행되도록 내장 지연 시간이 적용됨). 옵션은 `click`, `doubleClick`, `timeout`이며, 단일 클릭 핸들러를 반환합니다:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

마운트 시점이 아니라 필요할 때 쿼리를 실행합니다. 쿼리 함수를 전달하고 `query(variables)`를 호출하여 실행하십시오:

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

### `useMutation` (Prism 전용) {#usemutation-prisms}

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

Prism의 `useMutation`은 `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }`을 반환하며 `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry`, `retryDelay` 옵션을 받습니다. 낙관적 업데이트(optimistic update)는 `onMutate`에서 수행하고 롤백은 `onError`에서 처리하십시오(별도의 `optimistic`/`rollback` 옵션은 없습니다).

RPC 뮤테이션의 경우 캐시와 통합되는 `@omnitron-dev/netron-react`의 `useMutation`을 사용하는 것이 좋습니다. Prism 버전은 비(non)-RPC 작업용입니다.

### `usePopoverHover` {#usepopoverhover}

호버로 제어되는 팝오버 열림 상태를 관리합니다. (`triggerProps` / `popoverProps` 번들이 아닌) 트리거 ref, 열기/닫기 핸들러 및 앵커 요소를 반환합니다:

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

(미리 만들어진 버튼이 아닌 상태와 헬퍼인) `{ visible, toggle, show, hide, type }`을 반환합니다. 직접 구성한 장식(adornment) 요소에 `type`과 `toggle`을 연결하십시오:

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

클라이언트에서는 `useLayoutEffect`, 서버에서는 `useEffect`로 동작하여 SSR 경고를 방지합니다:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

렌더링 직후 동기적으로 실행해야 하는 이펙트가 있고 SSR을 사용하는 환경이라면 언제든지 이 훅을 사용하십시오.

## 컴포넌트 내부에서 사용되는 훅 {#hooks-used-internally-by-components}

아래 훅들은 외부로 공개되어 있으나 일반적으로는 대응하는 컴포넌트를 통해 사용됩니다:

| 훅 | 컴포넌트 / 영역 |
| ---- | --------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism`에서 제공) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — 열림 상태와 인덱스만 관리하며, 확대/축소(zoom)는 컴포넌트가 직접 소유 |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core`에서 제공) |
| `useSettingsStore` | 설정 / 테마 모드 / 밀도(density) (`/state`에서 제공) |
| `useLayoutContext` | 레이아웃 (`/layouts`에서 제공) |

`useCarousel`은 위 표에서 의도적으로 제외되어 있습니다. 이 훅은 사용자가 직접 렌더링하는 슬라이더를 위해 인덱스, 경계값, 자동 재생 등의 캐러셀 상태를 내보내지만, `<Carousel>` 컴포넌트를 제어하지는 **않습니다**. 해당 컴포넌트는 동일한 상태의 자체 복사본을 유지하며 제어용 props를 받지 않으므로, 이 훅으로 무엇을 하든 컴포넌트를 움직일 수 없습니다. 둘 중 하나만 선택하여 사용하십시오.

다크 모드는 `useSettingsStore`(`mode`, `setMode`, `toggleMode`)를 통해 제어하며 `useColorMode` 훅은 존재하지 않습니다. `<ConfirmDialog>`와 `<CommandPalette>`는 컴포넌트 전용으로 제공됩니다(짝을 이루는 `use*` 훅이 없음).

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

## 추가로 내보내지는 훅 {#also-exported}

`@omnitron-dev/prism/hooks`에서 내보내는 추가 훅들과 시그니처 목록은 아래와 같으며, 내보내진 모든 훅을 바로 찾을 수 있습니다.

### 상태 {#state}

| 훅 | 시그니처 | 설명 |
| ---- | --------- | ------------ |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | 열기/닫기 상태에 사용할 `{ value, onTrue, onFalse, onToggle, setValue }`를 반환합니다 |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | 클래스 컴포넌트의 `setState`처럼 부분 업데이트를 수행합니다 |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | 다중 선택 상태를 관리합니다 — 선택, 선택 해제, 토글, 전체 선택을 제공합니다 |
| `usePrevious` | `<T>(value: T): T \| undefined` | 이전 렌더링의 값을 반환합니다 |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }`를 반환하며, `resetTimeout`이 지나면 `state`가 `'idle'`로 초기화됩니다 |

### 타이머 및 생명주기 {#timers-and-lifecycle}

| 훅 | 시그니처 | 설명 |
| ---- | --------- | ------------ |
| `useCountdown` | `(options: UseCountdownOptions)` | 지정한 기간 기준으로 카운트다운합니다. 위의 `useCountdownDate` / `useCountdownSeconds`도 함께 참고하세요 |
| `useTimeout` | `(callback: () => void, delay: number)` | 콜백이 변경되어도 유지되고 언마운트 시 정리되는 `setTimeout`이며, `{ reset, clear, isActive }`를 반환합니다 |
| `useDebounce` | `<T>(value: T, delay = 500): T` | 반응형 값을 디바운스하여 `delay` ms 동안 변경이 없을 때만 값을 내보냅니다 |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `{ debouncedCallback, cancel, flush }`를 반환합니다 |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | 스로틀된 콜백 함수를 반환합니다(`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | 콜백이 변경되어도 유지되는 `setInterval`입니다. 조건부 훅을 쓰는 대신 **`null`을 전달하면 일시 중지됩니다** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | 이벤트 이름 기준으로 타입이 지정된 리스너를 등록하고 언마운트 시 제거합니다 |
| `useIsClient` | `(): UseIsClientReturn` | SSR과 첫 번째 렌더링에서는 `false`, 이후에는 `true`를 반환하는 하이드레이션 가드입니다 |
| `useMounted` | `(): { isMounted: () => boolean }` | 비동기 작업 완료 시점을 방어하기 위한 `{ isMounted }` 콜백을 반환합니다(단순 불리언이 아닙니다) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | 첫 번째 렌더링을 건너뛰는 `useLayoutEffect`입니다 |

### 레이아웃 및 크기 {#layout-and-sizing}

| 훅 | 시그니처 | 설명 |
| ---- | --------- | ------------ |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | 현재 브레이크포인트를 단일 값으로 반환합니다 |
| `useBreakpoints` | `(): UseBreakpointsReturn` | 모든 브레이크포인트의 상태를 한 번에 반환합니다 — 컴포넌트가 여러 브레이크포인트에 따라 분기할 때 사용하세요 |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | 동일한 정보를 분기하기 쉬운 불리언 집합 형태로 반환합니다 |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI 미디어 쿼리 훅입니다 |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore`를 기반으로 하며(SSR 중에는 `false`), MUI 테마 컨텍스트 없이도 `window.matchMedia(query)`를 통해 단순 `boolean`을 반환합니다 |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | `body` 스크롤을 잠급니다 — 모달에 필요한 기능입니다 |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` 함수와 버튼 표시 여부를 반환합니다 |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | 여러 이미지의 크기를 한 번에 가져옵니다 |

### 포인터 및 키보드 {#pointer-and-keyboard}

| 훅 | 시그니처 | 설명 |
| ---- | --------- | ------------ |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | 반환된 ref(또는 `providedRef`) 요소 바깥을 클릭하면 실행됩니다 |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | 별도 컴포넌트 없이 팝오버의 앵커와 열림 상태를 관리합니다 |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` 대신 Enter 키를 간편하게 처리합니다 |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` 대신 Escape 키를 간편하게 처리합니다 |

다른 페이지에서 언급된 훅들—`useSnackbar`, `useLightbox`, `useCarousel`, `useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`(단일 `fallbackFocusRef` 또는 순서가 지정된 ref 목록을 받으며 `visualViewport`, 잘림을 유발하는 스크롤 상위 요소, sticky 요소 겹침을 기준으로 가시성을 검증합니다 — [`<Drawer>`](./components.md#drawer) 및 [접근성](./accessibility.md#compose-accessible-screens)을 참고하세요), `useLayoutContext`, `useSettingsStore`—은 `/hooks`가 아니라 `/components`, `/core`, `/layouts`, `/state`에서 내보내지므로 이 목록에는 포함되지 않습니다.

## 관련 문서 {#see-also}

- [컴포넌트 카탈로그](./components.md) — 이 훅들과 함께 사용하는 컴포넌트
- [폼](./forms.md) — 폼 패턴에서 사용되는 훅
- [netron-react 훅](../netron/react.md) — RPC 전용 훅(Titan 백엔드에서 데이터를 가져올 때는 이 페이지의 훅이 아니라 해당 훅을 사용하세요)
