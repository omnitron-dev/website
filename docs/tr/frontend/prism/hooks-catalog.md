---
sidebar_position: 6
id: "tr/frontend/prism/hooks-catalog"
slug: "/tr/docs/frontend/prism/hooks-catalog"
title: "Hook kataloğu"
description: "@omnitron-dev/prism/hooks üzerinden dışa aktarılan 55 React hook'u."
locale: "tr"
canonicalId: "frontend/prism/hooks-catalog"
canonicalSha256: "99fae4d7b3473d0f"
---

# Hook kataloğu {#hooks-catalog}

`@omnitron-dev/prism/hooks`, bileşenler tarafından dahili olarak kullanılan ve sizin kodunuz için de dışa açılan hook'ları sunar. Gereken her yerde `useIsomorphicLayoutEffect` aracılığıyla tamamı SSR uyumludur.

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

Mevcut dizi `value` olarak adlandırılır (`items` değil). Döndürdüğü değerler:

| Üye | Etki |
| ------ | ------ |
| `value` | Mevcut dizi |
| `setValue(items)` | Tüm diziyi değiştir |
| `push(item)` | Sona ekle |
| `pushMany(items)` | Birden çok öğeyi sona ekle |
| `remove(itemOrPredicate)` | Eşleşen ilk değeri veya koşulu kaldır |
| `removeAt(index)` | Belirtilen dizindeki öğeyi kaldır |
| `removeWhere(pred)` | Koşula uyan tüm öğeleri kaldır |
| `updateAt(index, item)` | Belirtilen dizindeki öğeyi değiştir |
| `updateAtPartial(index, partial)` | Belirtilen dizinde kısmi nesneyi birleştir |
| `updateWhere(pred, update)` | Koşula uyan tüm öğeleri güncelle |
| `insertAt(index, item)` | Belirtilen dizine ekle |
| `move(from, to)` | Sırayı değiştir |
| `swap(a, b)` | İki dizindeki öğeyi yer değiştir |
| `clear()` | `[]` olarak sıfırla |
| `reset()` | Başlangıç değerine sıfırla |
| `reverse()` / `sort(cmp?)` | Yerinde yeniden sırala |

Ayrıca diziyi değiştirmeyen yardımcılar (`filter`, `find`, `findIndex`, `includes`) ve hesaplanmış okuma değerleri (`length`, `isEmpty`, `first`, `last`) içerir.

### `useAsync<T>` {#useasynct}

Yaşam döngüsü güvenli asenkron durum — veri getirme sırasında unmount durumunu yönetir.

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

`{ data, loading, error, execute, reset, setData, setError }` döndürür. Seçenekler: `{ initialData, immediate, onSuccess, onError }`. İşlem tamamlanmadan önce unmount gerçekleşirse durum asla güncellenmez (bellek sızıntısı uyarısı oluşmaz). Veri takibi olmayan ateşle-ve-unut (fire-and-forget) varyantı için `useAsyncFn` (`{ execute, loading, error }`) hook'una bakın.

### `useUpdateEffect` {#useupdateeffect}

İlk render'ı atlayan `useEffect` — "ilk mount'ta değil, prop değişikliğinde tepki ver" senaryoları için kullanışlıdır:

```tsx
useUpdateEffect(() => {
  track('filter.changed', { filter });
}, [filter]);
```

### `useSessionStorage<T>` / `useCookies` {#usesessionstoraget--usecookies}

Reaktif depolama yansımaları. Her ikisi de (`[value, setValue]` ikilisi değil) bir nesne döndürür:

```tsx
const { state: draft, setState: setDraft, remove } =
  useSessionStorage<Draft | null>('post-draft', null);

// Single key; supports object values with partial/field updates.
const { state, setState, setField } = useCookies('theme', 'dark', {
  maxAge: 365 * 86400,
  path: '/',
});
```

`useSessionStorage`, `{ state, setState, remove, hasValue }` döndürür ve sekme oturumu içindeki sayfa yenilemelerinde kalıcıdır. `useCookies(key, initialState, options)` ise `{ state, setState, setField, resetState }` döndürür — bir liste yerine tek bir çerez anahtarını yönetir. `@omnitron-dev/prism/hooks` tarafından yeniden dışa aktarılan `useLocalStorage` ile birlikte kullanılır.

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

Tarayıcının Geri ve İleri tuşları `configFromUrl` değerini günceller. Bir ayar panelinde yapılan düzenlemeleri yansıtmak için `{ syncToUrl: true, values: currentSettings }` parametresini geçin. Gelen paylaşımlı bir bağlantı, mount sırasında önceliğe sahiptir. Değişiklikler diğer sorgu parametrelerini, URL parçasını (fragment) ve yönlendiricinin (router) geçmiş durumunu korur.

Tanınan parametreler: `preset`, `mode`, `primary` (hex), `dir`, `density`, `contrast` (`paramNames` seçeneğiyle yeniden adlandırılabilir). İsteğe bağlı tiplenmiş sorgu durumu için `URLSearchParams` değerini kendiniz ayrıştırın veya bir yönlendirici yükleyicisi (router loader) kullanın.

## Zamanlayıcılar ve yaşam döngüsü {#timers--lifecycle}

### `useCountdownDate` / `useCountdownSeconds` {#usecountdowndate--usecountdownseconds}

```tsx
// Returns formatted, zero-padded strings (no isExpired flag).
const { days, hours, minutes, seconds } = useCountdownDate(deadline);

// Returns control object; call start() to begin (does not auto-start).
const { value, start, reset, isCounting, setValue } = useCountdownSeconds(60);
```

`useCountdownDate(date, placeholder?)` belirli bir zaman damgasına doğru geriye sayar, her saniye güncellenir ve iki haneli dizeler döndürür. `useCountdownSeconds(n)` manuel olarak başlatılan bir geri sayımdır (OTP yeniden gönderme zamanlayıcıları için idealdir) — siz `start()` çağırana kadar `n` değerinde kalır.

### `useThrottle<T>` {#usethrottlet}

Hızlı değişen bir değeri `ms` başına en fazla bir güncellemeyle sınırlandırın (throttle):

```tsx
const throttled = useThrottle(scrollY, 100);
```

Debounce'dan farklıdır — throttle ilk tetiklemeyi (leading edge) yayar, ardından her zaman penceresinde en fazla bir değer yayar.

### `useOnlineStatus` {#useonlinestatus}

Reaktif `navigator.onLine`. Salt bir boolean değil, bir nesne döndürür:

```tsx
const { isOnline, isOffline, lastChanged } = useOnlineStatus();
if (isOffline) return <OfflineBanner />;
```

`online` ve `offline` olaylarını dinler (`useSyncExternalStore` aracılığıyla SSR uyumludur).

## Yerleşim ve boyutlandırma {#layout--sizing}

### `useClientRect` {#useclientrect}

Sınırlayıcı dikdörtgen (bounding rect) + kaydırma boyutları. Ref değerini hook sağlar:

```tsx
const { elementRef, width, height, top, left } = useClientRect<HTMLDivElement>();

<div ref={elementRef}>Width: {width}px</div>
```

Değerler varsayılan olarak `0` olur (asla null değildir) ve yeniden boyutlandırma / kaydırma sırasında güncellenir.

### `useWindowSize` {#usewindowsize}

```tsx
const { width, height, isMobile, isTablet, isDesktop } = useWindowSize();
```

Gereksiz render yoğunluğunu önlemek için dahili olarak debounce uygulanır (varsayılan 100 ms) ve MUI uyumlu kesme noktası (breakpoint) boolean değerlerini sunar.

### `useScrollPosition` / `useScrollOffsetTop` {#usescrollposition--usescrolloffsettop}

```tsx
const { x, y, directionY, isScrolled, isAtBottom } = useScrollPosition();
const { offsetTop } = useScrollOffsetTop(200);   // offsetTop is the boolean

<TopBar elevation={offsetTop ? 4 : 0} />
```

`useScrollPosition`, kaydırma yönü ve kenar bayraklarına ek olarak (`scrollX` / `scrollY` değil) `x` / `y` değerlerini döndürür. `useScrollOffsetTop(defaultValue)` ise `{ offsetTop, elementRef }` döndürür — sabit bir piksel değeri yerine bir öğenin kaydırma uzaklığını takip etmek için `elementRef` referansını bağlayın.

### `useBackToTop` {#usebacktotop}

Görünürlük durumunu ve başa kaydırma işleyicisini döndürür. Eşik değeri konumsal bir argümandır — bir `'NN%'` dizesi (kaydırma ilerlemesi) veya bir piksel sayısı (alttan uzaklık); varsayılan `'90%'`:

```tsx
const { isVisible, onBackToTop } = useBackToTop('90%');
{isVisible && <Fab onClick={onBackToTop} />}
```

### `useImageDimensions` {#useimagedimensions}

```tsx
const { dimensions, loading, error } = useImageDimensions(src);
// dimensions: { width, height, aspectRatio } | null
```

## Görünürlük ve odaklanma {#visibility--focus}

### `useIntersectionObserver` {#useintersectionobserver}

Hook, bağlanacak `ref` geri çağrısını döndürür (parametre olarak ref almaz):

```tsx
const { ref, isIntersecting } = useIntersectionObserver({
  threshold: 0.5,
  rootMargin: '100px',
  triggerOnce: true,
});

<div ref={ref}>{isIntersecting && <Image src={src} />}</div>
```

`{ ref, entry, isIntersecting, disconnect }` döndürür. Tembel yükleme (lazy-loading) örüntüleri için temel oluşturur.

### `useInfiniteScroll` {#useinfinitescroll}

Sayfa getirme fonksiyonu alır (bir `hasMore`/`onLoadMore` yapılandırması değil) ve sayfalama durumunu kendisi yönetir:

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

Getirme fonksiyonu `{ items, pageInfo: { hasNextPage, endCursor } }` döndürür; hook sayfaları `items` içine düzleştirir ve `sentinelRef` kesiştiğinde otomatik yükler. Ölçülü kullanın — çoğu uygulama için sayfalandırma, sonsuz kaydırmadan daha kullanıcı dostudur.

### `useFocusTrap` {#usefocustrap}

Hook `{ ref, focusFirst, focusLast }` döndürür — `ref` alanını ayrıştırın. Etkinleştirme seçeneği (`active` değil) `enabled` şeklindedir:

```tsx
const { ref } = useFocusTrap<HTMLDivElement>({ enabled: open });

<div ref={ref}>
  <TextField autoFocus />
  <Button>Save</Button>
  <Button>Cancel</Button>
</div>
```

Tab gezinmesini kapsayıcı içinde hapseder (seçenekler: `enabled`, `autoFocus`, `restoreFocus`, `focusableSelector`). Modal / çekmece (drawer) / diyalog bileşenleri bunu dahili olarak kullanır.

### `useKeyboardShortcut` {#usekeyboardshortcut}

Kısayol, `'cmd+k'` dizesi veya bir dizi değil, `{ key, ctrl?, shift?, alt?, meta? }` tanımlayıcı nesnesidir (her çağrı için bir tane):

```tsx
useKeyboardShortcut({ key: 'k', ctrl: true }, () => commandPalette.open(), {
  preventDefault: true,
  ignoreInputs: true,
});

useKeyboardShortcut({ key: '?', shift: true }, () => helpDrawer.open());
```

`ctrl: true` Ctrl veya Cmd tuşlarıyla eşleşir. Odak bir input / textarea / contenteditable öğesindeyken kısayolu bastırmak için `ignoreInputs: true` ayarlayın (varsayılan olarak kapalıdır); `enabled` ise dinleyiciyi tamamen açıp kapatır.

## Etkileşim {#interaction}

### `useDoubleClick` {#usedoubleclick}

Tek tıklamayı çift tıklamadan ayırt edin (tek tıklamaların yalnızca çift tıklama penceresinden sonra tetiklenmesi için yerleşik gecikme içerir). Seçenekler `click`, `doubleClick`, `timeout` şeklindedir; hook tek bir tıklama işleyicisi döndürür:

```tsx
const handleClick = useDoubleClick({
  click:       () => select(item),
  doubleClick: () => navigate(`/items/${item.id}`),
  timeout:     250,
});

<div onClick={handleClick} />
```

### `useLazyQuery` {#uselazyquery}

Bir sorguyu mount anında değil, talep üzerine tetikleyin. Bir sorgu fonksiyonu geçin; çalıştırmak için `query(variables)` çağırın:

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

Prism'in `useMutation` hook'u `{ mutate, isLoading, isSuccess, isError, isIdle, data, error, reset }` döndürür — iyimser (optimistic) güncellemeleri `onMutate` içinde yapın ve geri almayı (rollback) `onError` içinde gerçekleştirin (ayrı `optimistic`/`rollback` seçenekleri yoktur).

RPC mutasyonları için `@omnitron-dev/netron-react` paketindeki `useMutation` hook'unu tercih edin — önbellekle entegre çalışır. Prism sürümü RPC dışı işlemler içindir.

### `usePopoverHover` {#usepopoverhover}

Üzerine gelme (hover) ile yönetilen açılır pencere (popover) açık durumu. Tetikleyici ref + açma/kapama işleyicileri + çapa öğesi döndürür (`triggerProps` / `popoverProps` paketleri yoktur):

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

`{ visible, toggle, show, hide, type }` döndürür (hazır bir düğme değil, durum + yardımcılar). `type` ve `toggle` değerlerini kendi girdi eklentinize (adornment) bağlayın:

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

İstemcide `useLayoutEffect`, sunucuda `useEffect` — SSR uyarılarını önler:

```tsx
useIsomorphicLayoutEffect(() => {
  // DOM measurement / sync state
}, [deps]);
```

Effect'inizin render sonrası senkron çalışması gerektiğinde ve SSR kullandığınızda bunu kullanın.

## Bileşenler tarafından dahili olarak kullanılan hook'lar {#hooks-used-internally-by-components}

Bunlar dışa açılmıştır ancak genellikle eşleşen bileşen üzerinden tüketilir:

| Hook | Bileşen / alan |
| ---- | --------- |
| `useMenu` | `<Menu>` (`@omnitron-dev/prism` üzerinden) |
| `useSnackbar` | `<Snackbar>` |
| `useLightbox` | `<Lightbox>` — yalnızca açık durumu ve dizin; yakınlaştırma bileşene aittir |
| `useChart` | `<Chart>` |
| `usePrismContext` | `<PrismProvider>` (`/core` üzerinden) |
| `useSettingsStore` | ayarlar / tema modu / yoğunluk (`/state` üzerinden) |
| `useLayoutContext` | yerleşimler (`/layouts` üzerinden) |

`useCarousel` bu tabloda bilinçli olarak yer almamaktadır. Kendinizin render ettiği bir kaydırıcı (slider) için carousel durumunu — dizin, sınırlar, otomatik oynatma — dışa aktarır ve `<Carousel>` bileşenini **yönetmez**: o bileşen aynı durumun kendi kopyasını tutar ve kontrollü prop almaz; dolayısıyla hook ile yaptığınız hiçbir şey onu hareket ettiremez. İkisinden birini kullanın.

Karanlık mod `useSettingsStore` (`mode`, `setMode`, `toggleMode`) üzerinden yönetilir — bir `useColorMode` hook'u yoktur. `<ConfirmDialog>` ve `<CommandPalette>` yalnızca bileşendir (eşlik eden bir `use*` hook'u yoktur).

## Bileşim örüntüleri {#composition-patterns}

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

`@omnitron-dev/prism/hooks` paketinden dışa aktarılan diğer hook'lar, dışa aktarılan
her hook'un doğrudan bulunabilmesi için imzalarıyla birlikte aşağıda listelenmiştir.

### Durum {#state}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBoolean` | `(defaultValue = false): UseBooleanReturn` | Her diyaloğun ihtiyaç duyduğu açma-kapama durumu için `setTrue` / `setFalse` / `toggle` işlevlerine sahip bir boolean değer |
| `useSetState` | `<T extends Record<string, unknown>>(initial: T \| (() => T))` | Sınıf bileşenlerindekine benzer şekilde kısmi güncellemeler destekleyen `setState` |
| `useMultiSelect` | `<T>(options?: UseMultiSelectOptions<T>)` | Çoklu seçim durumu — seçme, seçimi kaldırma, değiştirme (toggle), tümünü seçme |
| `usePrevious` | `<T>(value: T): T \| undefined` | Önceki render'dan kalan değer |
| `useCopyToClipboard` | `(options?: UseCopyToClipboardOptions)` | Kendiliğinden sıfırlanan bir `copied` bayrağıyla kopyalama |

### Zamanlayıcılar ve yaşam döngüsü {#timers-and-lifecycle}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useCountdown` | `(options: UseCountdownOptions)` | Belirli bir süreden geri sayım; ayrıca yukarıdaki `useCountdownDate` / `useCountdownSeconds` hook'larına da bakın |
| `useTimeout` | `(callback: () => void, delay: number)` | Değişen bir callback'e karşı dayanıklı olan ve unmount sırasında temizlenen `setTimeout` |
| `useDebounce` | `<T>(value: T, delay = 500): T` | Reaktif bir değeri debounce eder ve yalnızca `delay` ms boyunca değişiklik olmadığında yayar |
| `useDebounceCallback` | `<T extends (...args: never[]) => unknown>(fn: T, delay = 500)` | `useDebounce` değeri debounce ederken, bu hook çağrıyı debounce eder |
| `useThrottleCallback` | `<T extends (...args: unknown[]) => unknown>(fn: T, delay: number)` | `useThrottle` hook'unun callback karşılığı |
| `useInterval` | `(callback: () => void, delay: number \| null)` | Değişen bir callback'e karşı dayanıklı `setInterval`; koşullu hook gerektirmek yerine **`null` ile duraklatılır** |
| `useEventListener` | `<K extends keyof WindowEventMap>(…)` | Olay adına göre tiplenmiş bir dinleyici ekler ve unmount sırasında kaldırır |
| `useIsClient` | `(): UseIsClientReturn` | SSR ve ilk render sırasında false, sonrasında true döner — hydration koruması |
| `useMounted` | `(): UseMountedReturn` | Bileşenin hâlâ mount edilmiş durumda olup olmadığını belirtir — asenkron tamamlanmaları korumak için |
| `useUpdateLayoutEffect` | `(effect: EffectCallback, deps?: DependencyList)` | İlk render'ı atlayan `useLayoutEffect` |

### Yerleşim ve boyutlandırma {#layout-and-sizing}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useBreakpoint` | `(custom?: Partial<Breakpoints>): 'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | Tek bir değer olarak geçerli kırılım noktası (breakpoint) |
| `useBreakpoints` | `(): UseBreakpointsReturn` | Tüm kırılım noktalarının durumunu tek seferde döndürür — bir bileşen birden fazla kırılım noktasına göre dallanıyorsa bunu kullanın |
| `useBreakpointChecks` | `(custom?: Partial<Breakpoints>): BreakpointChecks` | Aynı bilginin dallanma için boolean değerler kümesi hâlindeki karşılığı |
| `useMediaQuery` | `(query: string): boolean` | Tek bir medya sorgusu |
| `useResponsiveQuery` | `(query: string): UseResponsiveQueryReturn` | Eşleşme durumu ayrıştırılmış bir medya sorgusu |
| `useScrollLock` | `(): { lock, unlock, isLocked }` | Gövde (body) kaydırmasını kilitler — bir modal'ın ihtiyaç duyduğu davranış |
| `useScrollToTop` | `(options?: { threshold?: number })` | `scrollToTop` işlevi ve düğmenin gösterilip gösterilmeyeceği bilgisi |
| `useMultipleImageDimensions` | `(urls: (string \| null \| undefined)[], options?)` | Birden fazla görselin boyutlarını tek seferde alır |

### İşaretçi ve klavye {#pointer-and-keyboard}

| Hook | İmza | Ne yapar |
| ---- | ---- | -------- |
| `useClickOutside` | `<T extends HTMLElement>(handler: (e: MouseEvent \| TouchEvent) => void)` | Döndürülen ref'in dışına tıklandığında tetiklenir |
| `usePopover` | `<T extends HTMLElement>(): UsePopoverReturn<T>` | Bileşen olmadan bir popover için konumlayıcı (anchor) + açık/kapalı durumu |
| `useEnterKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerine kurulu Enter tuşu dinleyicisi |
| `useEscapeKey` | `(callback: (e: KeyboardEvent) => void, options?)` | `useKeyboardShortcut` üzerine kurulu Escape tuşu dinleyicisi |

Diğer sayfalarda adı geçen hook'lar — `useSnackbar`, `useLightbox`, `useCarousel`,
`useChart`, `useMenu`, `usePrismContext`, `useOverlayFocusReturn`,
`useLayoutContext`, `useSettingsStore` — `/hooks` yerine `/components`,
`/core`, `/layouts` ve `/state` alt modüllerinden dışa aktarıldığı için
bu listede yer almazlar.

## Ayrıca bkz. {#see-also}

- [Bileşenler kataloğu](./components.md) — bu hook'larla eşleştirilen bileşenler
- [Formlar](./forms.md) — form örüntülerinde kullanılan hook'lar
- [netron-react hook'ları](../netron/react.md) — RPC'ye özgü hook'lar
  (bir Titan arka ucundan veri çekmek için bunları değil, onları kullanın)
