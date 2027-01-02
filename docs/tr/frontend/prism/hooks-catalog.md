---
sidebar_position: 6
id: "tr/frontend/prism/hooks-catalog"
slug: "/tr/docs/frontend/prism/hooks-catalog"
title: "Hook kataloğu"
description: "@omnitron-dev/prism/hooks paketinden dışa aktarılan 55 React hook'u."
locale: "tr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "deb65e64719e63bb"
---

# Hook kataloğu {#hooks-catalog}

`@omnitron-dev/prism/hooks`, bileşenler tarafından dahili olarak kullanılan ve kendi kodunuzda kullanmanız için dışa aktarılan hook'ları sunar. Gereken yerlerde `useIsomorphicLayoutEffect` aracılığıyla tümü SSR uyumludur.

```tsx
import { useArray, useAsync, useKeyboardShortcut } from '@omnitron-dev/prism/hooks';
```

## Durum ve veri {#state--data}

### `useArray<T>` {#usearrayt}

Manuel setState olmadan reaktif dizi işlemleri:

```tsx
const { value, push, removeAt, updateAt, clear } = useArray<Todo>([]);

<Button onClick={() => push({ id: '1', text: 'Buy milk' })}>Add</Button>
<Button onClick={() => removeAt(0)}>Remove first</Button>
<Button onClick={() => updateAt(0, { id: '1', text: 'Buy oat milk' })}>Update</Button>
<Button onClick={clear}>Clear</Button>
```

Mevcut dizi `value` olarak adlandırılır (`items` değil). Döndürülen üyeler:

| Üye | Etki |
| --- | ---- |
| `value` | Mevcut dizi |
| `setValue(items)` | Tüm diziyi değiştir |
| `push(item)` | Sona ekle |
| `pushMany(items)` | Birden fazla öğeyi sona ekle |
| `remove(itemOrPredicate)` | Eşleşen ilk değeri veya koşulu (predicate) kaldır |
| `removeAt(index)` | Belirtilen dizindeki öğeyi kaldır |
| `removeWhere(pred)` | Koşula uyan tüm öğeleri kaldır |
| `updateAt(index, item)` | Belirtilen dizindeki öğeyi değiştir |
| `updateAtPartial(index, partial)` | Belirtilen dizindeki öğeyi kısmi güncellemeyle birleştir |
| `updateWhere(pred, update)` | Koşula uyan tüm öğeleri güncelle |
| `insertAt(index, item)` | Belirtilen dizine öğe ekle |
| `move(from, to)` | Yeniden sırala |
| `swap(a, b)` | İki dizinin yerini değiştir |
| `clear()` | `[]` olarak sıfırla |
| `reset()` | Başlangıç değerine sıfırla |
| `reverse()` / `sort(cmp?)` | Yerinde yeniden sırala |

Ayrıca mutasyona uğratmayan yardımcılar (`filter`, `find`, `findIndex`, `includes`) ve hesaplanmış okuma değerleri (`length`, `isEmpty`, `first`, `last`) içerir.

### `useAsync<T>` {#useasynct}

Yaşam döngüsü güvenli asenkron durum yönetimi — veri çekme sırasındaki unmount durumlarını yönetir.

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

`{ data, loading, error, execute, reset, setData, setError }` döndürür. Seçenekler: `{ initialData, immediate, onSuccess, onError }`. Sonuçlanmadan önce unmount edilirse → durum asla güncellenmez (bellek sızıntısı uyarısı vermez). Veri takibi olmayan fire-and-forget (ateşle ve unut) varyantı için `useAsyncFn` (`{ execute, loading, error }`) hook'una bakın.

### `useUpdateEffect` {#useupdateeffect}

İlk render'ı atlayan `useEffect` — "ilk mount'ta değil, prop değişikliğinde tepki ver" senaryoları için kullanışlıdır:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktif depolama yansımaları. İkisi de bir nesne döndürür (`[value, setValue]` demeti değil):

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`, `{ state, setState, remove, hasValue }` döndürür ve sekme oturumu içindeki sayfa yenilemelerinde kalıcıdır. `useCookies(key, initialState, options)`, `{ state, setState, setField, resetState }` döndürür — bir liste değil, tek bir çerez anahtarını yönetir. Bir nesne yerine `[value, setValue, removeValue]` demeti döndüren `useLocalStorage` (`@omnitron-dev/prism/hooks` paketinden yeniden dışa aktarılır) ile eşleşir.

### `useConfigFromQuery` {#useconfigfromquery}

Paylaşılabilir demo/önizleme bağlantıları için **tema yapılandırmasını** (preset / mode / primary / direction / density / contrast) URL sorgu parametreleriyle senkronize eder. Genel amaçlı, şema güdümlü bir sorgu durumu hook'u değildir.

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

Tarayıcının Geri ve İleri tuşları `configFromUrl` değerini günceller. Bir ayarlar panelinde yapılan düzenlemeleri yansıtmak için `{ syncToUrl: true, values: currentSettings }` geçirin. Gelen paylaşılmış bir bağlantı mount sırasında öncelik kazanır. Değişiklikler diğer sorgu parametrelerini, URL parçasını (fragment) ve yönlendiricinin geçmiş durumunu korur.

Tanınan parametreler: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (`paramNames` seçeneğiyle yeniden adlandırılabilir). İsteğe bağlı tiplenmiş sorgu durumları için `URLSearchParams` yapısını kendiniz ayrıştırın veya bir yönlendirici (router) loader'ı kullanın.

## Zamanlayıcılar ve yaşam döngüsü {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` bir `Date` örneği alır (varsayılan `placeholder: '- -'`), her saniye güncellenir ve iki basamaklı dizeler döndürür. `useCountdownSeconds(n)` manuel olarak başlatılan bir geri sayımdır (OTP yeniden gönderim zamanlayıcıları için idealdir) — siz `start()` çağırana kadar `n` değerinde kalır.

### `useThrottle<T>` {#usethrottlet}

Hızlı değişen bir değeri `ms` başına en fazla bir güncellemeyle sınırlar (throttle) (isteğe bağlı 3. argüman `{ leading?: boolean; trailing?: boolean }`, ikisi de varsayılan olarak `true`):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Debounce işleminden farklıdır — throttle ilk tetiklemeyi (leading edge) yayar, ardından pencere başına en fazla bir kez yayın yapar.

### `useOnlineStatus` {#useonlinestatus}

Reaktif `navigator.onLine`. Yalın bir boolean değil, bir nesne döndürür:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` + `offline` olaylarını dinler (`useSyncExternalStore` aracılığıyla SSR uyumludur).

## Yerleşim ve boyutlandırma {#layout--sizing}

### `useClientRect` {#useclientrect}

Sınırlayıcı dikdörtgen (bounding rect) + kaydırma boyutları. Ref'i hook sağlar:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Değerler varsayılan olarak `0`'dır (asla null olmaz) ve yeniden boyutlandırma / kaydırma sırasında güncellenir. Ayrıca isteğe bağlı `(inputRef?, eventType?)` argümanlarını kabul eder ve `scrollWidth`, `scrollHeight` ile `update` döndürür.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop, isLargeDesktop } = useWindowSize();
```

Tutarlı SSR/hidrasyon anlık görüntüleri için `useSyncExternalStore` ile desteklenir (`initialWidth` varsayılanı `1200`, `initialHeight` varsayılanı `800`), gereksiz yeniden render'ları önlemek için dahili olarak debounce uygulanır (varsayılan `100` ms); isteğe bağlı `{ breakpoints?, debounce?, initialWidth?, initialHeight? }` alır ve MUI ile uyumlu kesme noktası (breakpoint) boolean'ları sunar (`isTablet: 600–899px`, `isDesktop: >= 900px`, `isLargeDesktop: >= 1200px`).

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition`, yön ve kenar bayraklarının yanı sıra kaydırma `x` / `y` değerlerini döndürür (`scrollX` / `scrollY` değil). `useScrollOffsetTop(defaultValue)` ise `{ offsetTop, elementRef }` döndürür — sabit bir piksel değeri yerine bir öğenin ofsetini izlemek için `elementRef` bağlayın.

### `useBackToTop` {#usebacktotop}

Görünürlük durumunu + başa dönme işleyicisini döndürür (`{ isVisible, onBackToTop, setIsVisible }`). Eşik değeri konumsal bir argümandır — bir `'NN%'` dizesi (kaydırma ilerlemesi) veya bir piksel sayısı (alttan uzaklık); varsayılan `'90%'`, isteğe bağlı 2. argüman `debounce` (varsayılan `false`):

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

## Görünürlük ve odak {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook, bağlanacak `ref` geri çağırımını (callback) döndürür (bir ref argümanı almaz):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` döndürür. Tembel yükleme (lazy-loading) kalıpları için temel oluşturur.

### `useInfiniteScroll` {#useinfinitescroll}

Bir sayfa getirme fonksiyonu alır (bir `hasMore`/`onLoadMore` yapılandırması değil) ve sayfalama durumunu kendisi yönetir:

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

Getirme fonksiyonu `{ items, pageInfo: { hasNextPage, endCursor } }` döndürür; hook sayfaları `items` içinde düzleştirir (ayrıca `pages`, `error`, `isLoading`, `isEmpty`, `totalCount`, `refresh`, `reset`, `prependItems`, `appendItems`, `removeItem` ve `updateItem` değerlerini döndürür) ve `sentinelRef` kesiştiğinde otomatik yükleme yapar. İhtiyatlı kullanın — çoğu uygulama için sayfalama (pagination), sonsuz kaydırmadan (infinite scroll) daha kullanıcı dostudur.

### `useFocusTrap` {#usefocustrap}

Hook `{ ref, focusFirst, focusLast }` döndürür — `ref` öğesini ayrıştırın (destructure). Etkinleştirme seçeneği `enabled` şeklindedir (`active` değil):

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Tab gezintisini kapsayıcı içinde hapseder (seçenekler: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Modal / drawer / dialog bileşenleri bunu dahili olarak kullanır.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Kısayol bir `'cmd+k'` dizesi veya dizi değil, bir tanımlayıcı nesnedir `{ key, ctrl?, shift?, alt?, meta? }` (her çağrı için bir tane):

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true`, Ctrl veya Cmd tuşuyla eşleşir. Odak bir input / textarea / contenteditable içindeyken kısayolu bastırmak için `ignoreInputs: true` ayarlayın (varsayılan olarak kapalıdır); `enabled` dinleyiciyi tamamen açıp kapatır.

## Etkileşim {#interaction}

### `useDoubleClick` {#usedoubleclick}

Tek tıklamayı çift tıklamadan ayırt eder (tek tıklamaların yalnızca çift tıklama penceresinden sonra tetiklenmesi için yerleşik gecikmeye sahiptir). Seçenekler `click`, `doubleClick`, `timeout` şeklindedir; hook tek bir tıklama işleyicisi döndürür:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Sorguyu mount sırasında değil, isteğe bağlı olarak tetikleyin. Bir sorgu fonksiyonu geçirin; çalıştırmak için `query(variables)` çağırın:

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

İsteğe bağlı `cacheTime` / `staleTime` / `retry` seçenekleriyle `{ data, error, isLoading, isSuccess, isError, isCalled, isFetching, isRefetching, query, refetch, reset, setData }` döndürür.

### `useMutation` (Prism'in) {#usemutation-prisms}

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

Prism'in `useMutation` hook'u `{ mutate, mutateAsync, status, isLoading, isSuccess, isError, isIdle, data, error, reset }` döndürür ve `onMutate`, `onSuccess`, `onError`, `onSettled`, `retry` ile `retryDelay` seçeneklerini kabul eder — iyimser (optimistic) güncellemeleri `onMutate` içinde yapın ve `onError` içinde geri alın (ayrı `optimistic`/`rollback` seçenekleri yoktur).

RPC mutasyonları için `@omnitron-dev/netron-react` paketindeki `useMutation` hook'unu tercih edin — önbellekle entegre çalışır. Prism sürümü RPC dışı işlemler içindir.

### `usePopoverHover` {#usepopoverhover}

Üzerine gelme (hover) ile yönetilen açılır pencere (popover) açık durumu. Tetikleyici ref'ini + açma/kapama işleyicilerini + çapa öğesini (anchor element) döndürür (`triggerProps` / `popoverProps` paketleri yoktur):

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

`{ visible, toggle, show, hide, type }` döndürür (önceden oluşturulmuş bir düğme değil, durum + yardımcılar). `type` ve `toggle` değerlerini kendi giriş eklentinize (adornment) bağlayın:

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

## SSR ve izomorfizm {#ssr--isomorphism}

### `useIsomorphicLayoutEffect` {#useisomorphiclayouteffect}

İstemcide `useLayoutEffect`; sunucuda `useEffect` — SSR uyarılarını önler:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Efektiniz render sonrası senkron çalışmaya ihtiyaç duyuyorsa ve SSR kullanıyorsanız her zaman bunu kullanın.

## Bileşenler tarafından dahili olarak kullanılan hook'lar {#hooks-used-internally-by-components}

Bunlar dışa aktarılmıştır ancak genellikle eşleşen bileşen üzerinden tüketilir:

| Hook | Bileşen / alan |
| ---- | -------------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism` paketinden) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — yalnızca açma ve dizin; yakınlaştırmayı bileşen yönetir |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core` alt yolundan) |
| `useSettingsStore` | ayarlar / tema modu / yoğunluk (`/state` alt yolundan) |
| `useLayoutContext` | yerleşimler (`/layouts` alt yolundan) |

`useCarousel` bu tabloda kasıtlı olarak yer almamaktadır. Kendiniz render ettiğiniz bir kaydırıcı (slider) için döngü (carousel) durumunu — dizin, sınırlar, otomatik oynatma — dışa aktarır ve `<Carousel>` bileşenini **yönetmez**: bu bileşen aynı durumun kendi kopyasını tutar ve kontrollü prop almaz; bu nedenle hook ile yaptığınız hiçbir şey onu hareket ettiremez. İkisinden birini kullanın.

Karanlık mod `useSettingsStore` (`mode`, `setMode`, `toggleMode`) üzerinden yönetilir — bir `useColorMode` hook'u yoktur. `<ConfirmDialog>` ve `<CommandPalette>` yalnızca bileşen olarak sunulur (eşlik eden bir `use*` hook'u yoktur).

## Bileşim kalıpları {#composition-patterns}

Hook'lar serbestçe birleştirilebilir:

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

## Ayrıca dışa aktarılanlar {#also-exported}

`@omnitron-dev/prism/hooks` üzerinden dışa aktarılan diğer hook'lar,
imzalarıyla birlikte aşağıda listelenmiştir; böylece dışa aktarılan her hook
doğrudan bulunabilir.

### Durum {#state}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Açma/kapama durumu için `{ value, onTrue, onFalse, onToggle, setValue }` döndürür |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | Sınıf bileşenlerindeki gibi kısmi güncellemelerle `setState` sağlar |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Çoklu seçim durumu — seçme, seçimi kaldırma, tersine çevirme ve tümünü seçme |
| `usePrevious` | `<T>(value: T): T \| undefined` | Önceki render'daki değer |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | `{ state: 'idle' \| 'success' \| 'error', copiedText, copy, reset }` döndürür; `state`, `resetTimeout` sonrasında `'idle'` durumuna sıfırlanır |

### Zamanlayıcılar ve yaşam döngüsü {#timers-and-lifecycle}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Belirli bir süreden geriye sayım; ayrıca yukarıdaki `useCountdownDate` / `useCountdownSeconds` hook'larına bakın |
| `useTimeout` | `(callback: () => void, delay: number)` | Değişen bir callback'i koruyan, unmount sırasında temizlenen ve `{ reset, clear, isActive }` döndüren `setTimeout` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Reaktif bir değeri debounce eder ve yalnızca `delay` ms sessizlikten sonra yayınlar |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `{ debouncedCallback, cancel, flush }` döndürür |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number, options?)` | Throttle edilmiş bir callback fonksiyonu döndürür (`options`: `{ leading?, trailing? }`) |
| `useInterval` | `(callback: () => void, delay: number \| null)` | Değişen bir callback'i koruyan `setInterval`; koşullu bir hook gerektirmek yerine **`null` değeri onu duraklatır** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Bir dinleyici ekler ve unmount sırasında kaldırır; olay adına göre tiplendirilmiştir |
| `useIsClient` | `(): UseIsClientReturn` | SSR sırasında ve ilk render'da false, sonrasında true — hydration koruması |
| `useMounted` | `(): { isMounted: () => boolean }` | Asenkron tamamlanmaları korumak için `{ isMounted }` callback'ini döndürür (yalın bir boolean değil) |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | İlk render'ı atlayan `useLayoutEffect` |

### Yerleşim ve boyutlandırma {#layout-and-sizing}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Tek bir değer olarak geçerli kırılma noktası (breakpoint) |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Tüm kırılma noktalarının durumunu tek seferde verir — bir bileşen birden fazla kırılma noktasına göre dallanıyorsa bunu kullanın |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Aynı durumun, dallanma için bir boolean kümesi hâlindeki karşılığı |
| `useMediaQuery` | `(query: string \| ((theme: Theme) => string), options?): boolean` | MUI media query hook'u |
| `useResponsiveQuery` | `(query: string): boolean` | `useSyncExternalStore` ile desteklenir (SSR sırasında `false`) ve MUI tema bağlamı gerektirmeden `window.matchMedia(query)` üzerinden yalın bir `boolean` döndürür |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Gövde (body) kaydırmasını kilitler — bir modalın ihtiyaç duyduğu davranış |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` ve düğmenin gösterilip gösterilmeyeceği bilgisi |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Birden fazla görselin boyutlarını tek seferde alır |

### İşaretçi ve klavye {#pointer-and-keyboard}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void, providedRef?)` | Döndürülen (veya `providedRef`) öğenin dışına tıklandığında tetiklenir |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Bir popover için bileşen olmadan bağlama noktası (anchor) + açık/kapalı durumu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde çalışan Enter kısayolu |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerinde çalışan Escape kısayolu |

Diğer sayfalarda adı geçen hook'lar — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — `/hooks` yerine `/components`,
`/core`, `/layouts` ve `/state` üzerinden dışa aktarılır; bu nedenle bu listede
yer almazlar.

## Ayrıca bakınız {#see-also}

- [Bileşenler kataloğu](./components.md) — bu hook'larla eşleştirilen
  bileşenler
- [Formlar](./forms.md) — form örüntülerinde kullanılan hook'lar
- [netron-react hook'ları](../netron/react.md) — RPC'ye özgü hook'lar
  (bir Titan arka ucundan veri çekmek için bunları değil, onları kullanın)
