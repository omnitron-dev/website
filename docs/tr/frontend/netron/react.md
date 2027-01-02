---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "netron-react — React Bağlamaları"
description: "Netron RPC için üretim düzeyinde React bağlamaları — tür güvenli hook'lar, çoklu arka uç desteği ve kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "e114239e381a9887"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerine kurulu **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlamalarını sunar: sorgular (`query`), mutasyonlar (`mutation`), abonelikler (`subscription`) ve sonsuz sorgular (`infinite query`) için tür güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu arka uç desteği; rota korumalı bir kimlik doğrulama sistemi ve geliştirici araçları (devtools) altyapısı içerir.

> **Yalnızca ön yüzünüz React kullanıyorsa yükleyin.** Vue / Svelte
> / Solid / Angular / Lit / vanilla JS için doğrudan
> [`netron-browser`](./browser.md) kullanın ve çağrıları kendi
> framework'ünüzün reaktivite ilkelleriyle sarmalayın.
>
> **`@omnitron-dev/titan/netron` içindeki sunucu tarafı Netron ile karıştırmayın** —
> o, Titan framework'ünün bir parçasıdır. Bu paket sunucuyu
> `netron-browser` üzerinden tüketir.

Bir React Server Component uygulamasında, Netron istemcisini sağlayıcıyı (provider) render eden istemci bileşeni içinde oluşturun. Kök, hook'lar, kimlik doğrulama ve React test giriş noktaları yayımlanan pakette istemci yönergesini korur. Sunucu tarafı kodu doğrudan `@omnitron-dev/netron-react/cache` içe aktarabilir ve CommonJS tüketicileri ESM tüketicileriyle aynı `@omnitron-dev/netron-protocol` dışa aktarımlarını (`TitanError`, `ErrorCode`, `isRetryableError`) çözümler.

`packages/netron-react/src/` üzerinde doğrulanmıştır (üç sorgu hook'unun tamamında veri katmanı eşdeğerdir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser`, `netron-react`'ın doğrudan bağımlılığıdır (`AuthenticationClient` veya aktarım yardımcılarını doğrudan içe aktardığınızda her ikisini de açıkça yüklemeniz önerilir).

## Sağlayıcı (Provider) {#provider}

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',                 // matches this HTTP RPC endpoint
  timeout:   30_000,
  cache: {
    maxEntries: 1000,
    maxConcurrent: 16,               // QueryLimits default: 16 concurrent distinct reads
    maxQueued:     256,              // QueryLimits default: 256 queued reads before QueryCapacityError
  },
  defaults: {                        // applied to every query unless overridden
    staleTime:            30_000,
    cacheTime:            5 * 60_000,
    retry:                3,         // number | RetryConfig
    refetchOnWindowFocus: true,
    refetchOnReconnect:   true,
  },
  devTools: process.env.NODE_ENV === 'development',
});

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrika fonksiyonu aynı React istemcisini döndürür. Netron WebSocket dinleyicisine sahip bir uç nokta için `'websocket'` kullanın. Yalnızca React'a özgü `'auto'` varsayılanı sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce WebSocket el sıkışmasını (handshake) tamamlamalıdır. Bkz. [aktarım seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebir aynıdır: `gcTime` değil `cacheTime`
> kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`)
> kabul eder — `maxAttempts` alanı yoktur. `defaults`, `{ queryOptions: … }`
> şeklinde değil, düz bir nesnedir.

## Bir bakışta hook'lar {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ---- | ------- |
| `useQuery` | tekil veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useSensitiveQuery` | tekil | `pagehide`/gizleme/odak kaybında geri çekilen, SSR/dehydration dışında tutulan ve geri yüklemeyi tekilleştiren ziyaret kapsamlı gizli okuma |
| `useMutation` | tekil veya proxy | Geçersiz kılma (invalidation) + iyimser güncellemeler içeren değiştirici çağrı |
| `useInfiniteQuery` | tekil | Sayfalanmış / imleç (cursor) tabanlı sorgular |
| `useQueries` | tekil | Paralel sorgular — aynı anda birden fazla sorgu, isteğe bağlı `combine` |
| `useSubscription` | tekil | React durumuyla senkronize canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` sunan tür güvenli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla önceden bağlanmış (curried) `useService` |

Ek olarak bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ------- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy ve tekil (standalone) kullanım.** `useService` proxy'si her metot
> için `.call`, `.useQuery` ve `.useMutation` sunar.
> `useInfiniteQuery`, `useQueries` ve `useSubscription` **tekil hook'lardır** —
> proxy üzerinde metot olarak bulunmazlar. Bunları doğrudan çağırın ve
> `queryKey` / `queryFn` (veya `event`) değerlerini kendiniz oluşturun.

## `useQuery` — temel veri çekme aracı {#usequery--the-workhorse}

Tür güvenli proxy üzerinden (önerilen — konumsal argüman dizisi geçin; `queryKey`/`queryFn` proxy tarafından sağlandığı için seçeneklerde yer almaz):

```tsx
import { useService } from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
  list(filter: UserFilter): Promise<User[]>;
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading, error, refetch } = users.getUser.useQuery([userId]);

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorCard error={error} onRetry={refetch} />;
  return <div>{data!.email}</div>;
}
```

Tekil (standalone) biçim — `queryKey` + `queryFn` değerlerini kendiniz sağlayın:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Geri dönen değer (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:             TData | undefined;
  error:            TError | null;
  status:           'idle' | 'loading' | 'success' | 'error';
  isLoading:        boolean;
  isError:          boolean;
  isSuccess:        boolean;
  isIdle:           boolean;
  isFetching:       boolean;   // true also when refetching cached data
  isRefetching:     boolean;   // fetching while not in the initial load
  isStale:          boolean;
  isPreviousData:   boolean;   // true while keepPreviousData carries a prior key over
  lastReadRevision: number;    // monotonic revision advancing once per accepted cache read
  isReadConfirmed:  boolean;   // true only when displayed value comes from an accepted read for this key
  dataUpdatedAt:    number;
  errorUpdatedAt:   number;
  refetch:          () => Promise<QueryResult<TData, TError>>;
  remove:           () => void; // drop this query from the cache
}
```

### Kabul edilen bir okumayı gözlemleme (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` ve `useSensitiveQuery`, `QueryRead` (`{ lastReadRevision, isReadConfirmed }`) arayüzünü genişletir:

- `lastReadRevision` `0` ile başlar ve tüm gözlemciler genelinde kabul edilen her önbellek okumasında (yük verileri veya zaman damgaları eşit olsa bile) monotonik olarak bir kez artar.
- `isReadConfirmed`, yalnızca görüntülenen değer geçerli anahtar için kabul edilmiş bir okumadan geldiğinde `true` olur: arka plan yenilemesi sırasında ilk hataya kadar `true` kalır; yeniden deneme geri çekilmesinde (`onBackoff`), yerel önbellek yazımlarında (`set`/`update`), `invalidate` çağrısında, hatalarda, seçim hatalarında, `initialData`/`placeholderData`/`keepPreviousData` durumlarında, hidrate edilmiş SSR anlık görüntülerinde veya geçersiz kılınmış bir sonsuz sorguya sayfa eklenmesinde hemen temizlenir.
- **Pasif devre dışı gözlemciler (`QueryObserverOptions`):** `useQuery` ve `useQueries`, RPC işi göndermeden paylaşılan bir anahtarı gözlemlemek için `queryFn` **olmadan** `{ queryKey, enabled: false }` kullanımına izin verir (`queryFn` olmadan çağrılan `refetch()` mevcut kesinleşmiş anlık görüntüyü döndürür).

### Sorgu seçenekleri {#query-options}

```tsx
users.getUser.useQuery([userId], {
  enabled:              userId != null,
  staleTime:            30_000,
  cacheTime:            5 * 60_000,
  refetchOnWindowFocus:        true,
  refetchOnReconnect:          true,
  refetchInterval:             60_000,   // number | false
  refetchIntervalInBackground: false,    // default false — skips hidden tabs
  retry:                       3,        // number | boolean | RetryConfig (capped at 10)
  retryDelay:           (attempt) => 2 ** attempt * 1000,
  select:               (user) => user.email,   // project/transform
  placeholderData:      previousData,
  initialData:          () => seedUser,
  keepPreviousData:     true,            // see below
  suspense:             false,           // see "Suspense + error boundaries"
  useErrorBoundary:     false,           // see "Suspense + error boundaries"
  onSuccess:            (user) => track('user.loaded'),
  onError:              (err)  => report(err),
  onSettled:            (user, err) => {},
});
```

`RetryConfig` (`retry` bir nesne olduğunda):

```typescript
interface RetryConfig {
  attempts:        number;
  initialDelay?:   number;
  maxDelay?:       number;
  backoff?:        'exponential' | 'linear' | 'constant';
  retryCondition?: (error: Error, attempt: number) => boolean;
}
```

Yeniden denemeler varsayılan olarak 3 denemedir ve üst sınırı `MAX_RETRIES = 10` ile sabitlenmiştir. Yeniden denenemeyen hatalarda (`QueryCapacityError` dahil `retryable === false`), iptal/durdurma hatalarında, kimlik doğrulama hatalarında veya yeniden denenemeyen HTTP durum kodlarında (`ErrorCode.TOO_EARLY` ve yeniden denenebilir kodlar hariç) yeniden deneme derhal durur. Bir sunucu yeniden deneme penceresi (`retryAfterMs` veya `details.retryAfter`) döndürdüğünde `fetchWithRetry`, geri çekilme (backoff) gecikmesi ile sunucu penceresinden büyük olanı uygulamak için `@omnitron-dev/netron-protocol` içindeki `retryDelayFloorMs(err)` fonksiyonunu kullanır ve gereken bekleme süresi `maxDelay` değerini veya zamanlayıcı sınırını (`2_147_483_647` ms) aşarsa derhal reddeder. Aralıklı yoklama (interval polling), bağlı gözlemciler arasında `(cache, delay, queryKey)` başına tek bir `setInterval` paylaşır, `fetchStatus === 'fetching'` iken (kuyruğa alınmış okumalar ve yeniden deneme geri çekilme beklemeleri dahil) tick'leri atlar ve `refetchIntervalInBackground: true` ayarlanmadıkça gizli sekmelerde duraklar.

### Önbellek anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma (invalidation) her ikisini de yeniler. Tekil biçimde ise `queryKey` değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçim değiştirme), yeni anahtar yüklenirken yükleme durumuna geçip ekranı boşaltmak yerine önceki anahtarın verisini göstermeye devam edin. Aktarılan render işlemi `isPreviousData: true` ile işaretlenir:

```tsx
function UserPager({ id }: { id: string }) {
  const users = useService<UserService>('users');
  const { data, isPreviousData, isFetching } =
    users.getUser.useQuery([id], { keepPreviousData: true });

  return (
    <div style={{ opacity: isPreviousData ? 0.5 : 1 }}>
      {data?.email}
      {isFetching && <Spinner />}
    </div>
  );
}
```

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` olur ve `previousDataRef`, `{ key, data, dataUpdatedAt }` bilgilerini birbirine bağlayarak anahtar hatasında, istemci değişikliğinde veya önbellek silinmesinde eski verinin derhal iptal edilmesini sağlar. `useQuery`, `useInfiniteQuery` ve `useQueries` içinde sorgu bazında desteklenir. Hesap veya izin sınırlarını aşarken önceki bir yetkiliye ait anlık görüntünün yetkisiz bir görünüm yüklenirken gösterilmemesi için `keepPreviousData` özelliğini devre dışı bırakın (bkz. [Önbellekleme — hesap ve izin sınırları](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — ziyaret kapsamlı gizli okumalar {#usesensitivequery}

Gizli sekmeler, gezinme veya erişim değişiklikleri boyunca bellekte kalmaması gereken kimlik bilgilerini, kurtarma kodlarını, cüzdan bakiyelerini veya diğer hassas kayıtları görüntülerken `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` hook'unu kullanın (`@omnitron-dev/netron-react` ve `@omnitron-dev/netron-react/hooks` içinden dışa aktarılır ve `@omnitron-dev/prism/netron` içinden `useNetronSensitiveQuery` olarak yeniden dışa aktarılır):

```tsx
import {
  useSensitiveQuery,
  useNetronClient,
  type SensitiveQueryOptions,
} from '@omnitron-dev/netron-react';

function RecoveryCodes({ visitId, sessionActive }: { visitId: string; sessionActive: () => boolean }) {
  const client = useNetronClient();
  const options: SensitiveQueryOptions<string[]> = {
    queryKey: ['account', 'recovery-codes'],
    queryFn: ({ signal }) => client.invoke('account', 'listRecoveryCodes', [], { signal }),
    visitKey: visitId,           // isolates this visit from earlier pending reads
    isSessionActive: sessionActive,
    clearOnWindowBlur: true,     // also withdraw on blur / missing document.hasFocus()
  };
  const { data, isLoading, refetch } = useSensitiveQuery(options);

  if (isLoading) return <Skeleton />;
  return <CodesList codes={data ?? []} onRefresh={() => void refetch()} />;
}
```

`SensitiveQueryOptions`, `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` alanlarının yanı sıra `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (varsayılan `false`) ve `visitKey?: string | number` seçeneklerini kabul eder. Otomatik yeniden denemeler (`retry: false`), yoklama (polling), `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` ve `refetchOnReconnect` bilinçli olarak hariç tutulmuştur:

- **SSR ve görünürlük bariyerleri:** SSR sırasında, devre dışıyken veya gizli/odak dışı (`hidden`/`blurred`) durumdayken boşta döner (`QueryCache.dehydrate()` dışındadır). `pagehide`, gizli `visibilitychange` veya `blur` (`clearOnWindowBlur: true` olduğunda, `document.hasFocus()` üzerinden kaçırılan blur kontrolü dahil) olaylarında `flushSync` ile senkron şekilde geri çekilir, özel önbellek girdilerini siler ve bekleyen okumaları iptal eder. Bir `pagehide` bariyeri, `pageshow` gelene kadar gözlemci unmount işlemleri ve yeni ziyaretler boyunca devam eder.
- **Ziyaret ve önbellek izolasyonu:** Girdileri ilke, nesil ve `visitKey` ile anahtarlanmış özel önbellek ad alanlarında saklar; aynı genel `queryKey` değerine sahip sıradan `useQuery` girdilerinden izole edilir ve ayrılan bir okuyucudan mount sırasında asla beslenmez. Genel `remove`, `invalidate`, `cancelAll` ve 401/403 iptalleri ise söz konusu genel `queryKey` ile eşleşen tüm etkin hassas varyantlara yine de ulaşır.
- **Tekilleştirilmiş geri yükleme ve `refetch()`:** `pageshow` / görünür / odaklanma yoluyla geri dönüldüğünde `staleTime` değerinden bağımsız olarak önbellek, ilke, ziyaret ve anahtar başına tek bir paylaşılan taze okuma tetiklenir. `refetch()` çağrısı, mevcut özel sonucu paylaşan tüm gözlemcilerde senkron olarak geri çeker ve yeniden çekmeden önce önceki tüm okumaları iptal eder (başarısız bir yenileme `data` değerini `undefined` olarak temizler). Son unmount işleminde tamamlanan sonuçların süresi derhal dolar; devam eden okumalar ise React StrictMode yeniden bağlantısı için bir mikro görev (microtask) süresi boyunca tutulur.

## `useMutation` — yazma işlemleri için {#usemutation--for-writes}

Proxy üzerinden (`mutationFn` otomatik olarak sağlanır; `mutate` argümanı metodun `TArgs` argüman demetidir):

```tsx
function InviteForm() {
  const users  = useService<UserService>('users');
  const invite = users.invite.useMutation({
    onSuccess:         (newUser) => toast.success(`Invited ${newUser.email}`),
    invalidateQueries: [['users', 'list']],   // exact option name
  });

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      invite.mutate([new FormData(e.currentTarget).get('email') as string]);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` alanları:

| Alan | Amaç |
| ----- | ------- |
| `mutate(variables)` | Başlat ve unut (fire-and-forget) mutasyon |
| `mutateAsync(variables)` | Sonucu içeren bir `Promise` döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değildir**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate` tarafından döndürülen değer |
| `reset()` | Durumu tekrar boşa (`idle`) sıfırlar |

Seçenekler: `mutationFn` (yalnızca tekil kullanım), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` ve `invalidateQueries: QueryKey[]` (başarı durumunda geçersiz kılınır).

### İyimser güncellemeler {#optimistic-updates}

Önbelleğe doğrudan okuma/yazma (`get` / `set`) için `client.getQueryCache()` üzerinden erişilir; istemcinin kendisi ise `*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async ([newProfile]) => {
    client.cancelQueries({ queryKey: key });   // QueryFilters, not a bare key
    const previous = cache.get<User>(key);
    if (previous) cache.set(key, { ...previous, ...newProfile });
    return { previous };
  },
  onError: (_err, _newProfile, context) => {
    if (context?.previous) cache.set(key, context.previous); // rollback
  },
  onSettled: () => {
    client.invalidateQueries({ queryKey: key });
  },
});
```

## `useSubscription` — canlı veri {#usesubscription--live-data}

`useSubscription`, **bağımsız, olay tabanlı** bir hook'tur (servis proxy'si üzerinde bir metot değildir). İlk bağlantıda ve yeniden bağlanmada yerel Netron iletim görevlerini (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, gelen `CORE_TASK_EMIT`) kullanır, hem `<NetronProvider>` (`backend` belirtmeyin) hem de `<MultiBackendProvider>` (bir WebSocket backend'ini adlandıran `backend` geçin) altında çalışır ve sunucu `emit` argümanlarını bir tuple olarak iletir:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, status, generation, gap, error } =
    useSubscription<[Order]>({
      event:  'orders.updated',
      // Under MultiBackendProvider, select the WebSocket backend: backend: 'streams',
      filter: ([o]) => o.tier === 'pro',
      onData: ([o]) => console.log('new order', o.id),
      onGap:  (reason) => console.warn('reconcile missed events:', reason), // 'disconnect' | 'buffer' | 'unconfirmed'
    });

  return (
    <div>
      <Status connected={isConnected} status={status} generation={generation} gap={gap} />
      <OrderStream items={history} latest={data?.[0]} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (son öğe), `history` (alınan öğeler, en fazla 100 ile sınırlı), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (bağlantı başına monotonik sayaç), `gap` (kaçırılan olay sayacı), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `backend` (`MultiBackendProvider` altında zorunlu, `NetronProvider` altında yasaklı), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` ve `onConnect`, **yalnızca sunucudan `accepted` yanıtı geldikten sonra** (`null`/`undefined` veya `{ success: true }`) tetiklenir: uzak sunucudan gelen olumsuz bir yanıt `status: 'refused'` değerini ayarlarken, bir aktarım/zaman aşımı hatası veya geçersiz yük (payload) `'unconfirmed'` değerini ayarlar. `resubscribe()` çağrısı reddedilmiş veya doğrulanmamış bir aboneliği isteğe bağlı olarak yeniden dener; abonelikten çıkmak ise arabelleğe alınmış hook güncellemelerini iptal eder. Yedek HTTP yoklamasını (fallback HTTP polling) askıya almadan önce geçerli backend, olay, erişim kapsamı, `generation` ve `gap` için yetkili bir okumayı tamamlayın.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Bağımsız hook'tur. `queryKey`, tipli `pageParam` parametresini alan bir `queryFn`, `getNextPageParam` ve `initialPageParam` sağlayın:

```tsx
import { useInfiniteQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  isPreviousData,
} = useInfiniteQuery<Page, NetronError, string | null>({
  queryKey:         ['feed', category],
  queryFn:          ({ pageParam, signal }) =>
                      client.invoke('feed', 'page', [category, pageParam], { signal }),
  initialPageParam: null,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  maxPages:         10,            // optional cap; oldest pages drop out
  keepPreviousData: true,          // keep prior category's pages while switching
});

return (
  <>
    {data?.pages.flatMap(p => p.items).map(item => <Row key={item.id} {...item} />)}
    {hasNextPage && (
      <Button onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
        Load more
      </Button>
    )}
  </>
);
```

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Seçenekler ayrıca `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError` ile birlikte `suspense`, `useErrorBoundary` ve `keepPreviousData` seçeneklerini de kabul eder (`useQuery` ile aynı anlama sahiptir).

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) paket kökünden dışa
> aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Bağımsız hook'tur. Her girdi **tam bir sorgu yapılandırmasıdır** (`queryKey` + `queryFn` ve sorguya özel tüm seçenekler) — `{ service, method, args }` biçiminde değildir. İsteğe bağlı `combine`, sonuçları özel bir değere indirger:

```tsx
import { useQueries, useNetronClient } from '@omnitron-dev/netron-react';

const client  = useNetronClient();
const results = useQueries({
  queries: userIds.map(id => ({
    queryKey:         ['users', 'getUser', id],
    queryFn:          ({ signal }) => client.invoke('users', 'getUser', [id], { signal }),
    keepPreviousData: true,
  })),
});

const users = results.map(r => r.data).filter(Boolean);
```

`combine` ile:

```tsx
const { users, posts } = useQueries({
  queries: [
    { queryKey: ['users', 'list'], queryFn: () => client.invoke('users', 'list', []) },
    { queryKey: ['posts', 'list'], queryFn: () => client.invoke('posts', 'list', []) },
  ],
  combine: ([u, p]) => ({ users: u.data ?? [], posts: p.data ?? [] }),
});
```

Her girdi bir `QueryObserverResult<T>` nesnesidir (`isPreviousData`, `lastReadRevision` ve `isReadConfirmed` dahil olmak üzere `QueryResult` ile aynı yapıdadır ve `queryFn` olmadan pasif `{ queryKey, enabled: false }` girdilerini kabul eder); tüm sorgular paralel olarak tetiklenir. `suspense`, `useErrorBoundary` ve `keepPreviousData` **sorgu bazında** dikkate alınır.

## Suspense + hata sınırları {#suspense--error-boundaries}

`useSuspenseQuery` diye bir hook **yoktur**. Suspense, mevcut hook'larda bir **seçenektir** — `suspense: true`, hook'un devam eden getirme işlemini (in-flight fetch) fırlatmasını sağlar; böylece en yakın `<Suspense>` sınırı veri çözümlenene kadar yedek (fallback) arayüzünü gösterir:

```tsx
function UserName({ id }: { id: string }) {
  const users = useService<UserService>('users');
  // With suspense, data is guaranteed defined past this line.
  const { data } = users.getUser.useQuery([id], { suspense: true });
  return <span>{data!.name}</span>;
}

<Suspense fallback={<Skeleton />}>
  <UserName id={id} />
</Suspense>
```

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın React hata sınırına (error boundary) yeniden fırlatır. Seçici yönlendirme için bir boolean veya `(error) => boolean` koşul fonksiyonu (predicate) alır:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`; `useQuery`, `useInfiniteQuery` üzerinde ve `useQueries` içinde sorgu bazında desteklenir. (`suspense` açık olduğunda sorgu hataları otomatik olarak hata sınırına iletilir.)

## `useService` — tipli proxy {#useservice--typed-proxy}

Önerilen giriş noktasıdır. Her metodun `.call`, `.useQuery` ve `.useMutation` sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler içe aktarılan arayüzden akar — şema senkronizasyonu yok, kod üretimi yok, yapı kayması yok. (`useInfiniteQuery`, `useQueries` ve `useSubscription` bağımsızdır — kendi bölümlerine bakın.)

### Özel servis hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla köri edilmiş (curried) `useService` sürümüdür — birçok bileşen aynı servise eriştiğinde kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth`, bir kimlik doğrulama bağlamı ve rota korumaları sağlar. Giden RPC çağrılarının oturum belirtecini (token) taşıması ve `NetronReactClient`'ın giriş, çıkış veya hesap değişimlerinde önbelleğe alınmış sorguları temizlemesi için **tek** bir paylaşılan `AuthenticationClient` oluşturun ve bunu hem `NetronReactClient({ auth: { client: auth } })` hem de `<AuthProvider client={auth} ...>` içine geçin (paylaşılan bir `client` olmadan `config={...}` geçmek `AuthProvider`'ı `NetronReactClient`'tan izole eder):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

const auth = new AuthenticationClient({
  refreshConfig:    { endpoint: '/auth/refresh' },
  logoutConfig:     { endpoint: '/auth/logout' },
  storage:          new LocalTokenStorage(), // or SessionTokenStorage / MemoryTokenStorage / NoopTokenStorage
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,
});

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
  auth:      { client: auth },
});

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        client={auth}
        onLogin={async (credentials) =>
          client.invoke('OmnitronAuth', 'signIn', [credentials])
        }
        onAuthenticated={(user) => track('auth.login', { id: user.id })}
      >
        <Routes />
      </AuthProvider>
    </NetronProvider>
  );
}

// In components — note login/logout (not signIn/signOut):
function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();
  if (!isAuthenticated) return <Button onClick={() => login({ /* creds */ })}>Sign in</Button>;
  return (
    <Menu>
      <MenuItem disabled>{user?.name ?? user?.id}</MenuItem>
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()`, `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` döndürür. (`useUser`, `useIsAuthenticated` ve `useAuthRequired` kolaylık sağlayan seçicilerdir.) `AuthProvider`, `AuthenticationClient`'tan gelen `cross-tab-sync` olaylarını dinler ve `user.roles` ile `user.permissions` değerlerini doğrudan `AuthContext.roles` / `permissions` içinden çıkarır.

### Korumalar {#guards}

```tsx
// Render children only when authenticated; otherwise show `fallback`
// (and optionally redirect via `redirectTo`):
<AuthGuard fallback={<SignInPrompt />} redirectTo="/sign-in">
  <DashboardLayout />
</AuthGuard>

// Inverse — only for unauthenticated visitors:
<GuestGuard redirectTo="/">
  <SignInPage />
</GuestGuard>

// Role / permission gates:
<RoleGuard role="admin" fallback={<NotAllowed />}>
  <AdminPanel />
</RoleGuard>
<PermissionGuard permission="billing.write">
  <BillingControls />
</PermissionGuard>

// Lightweight conditional rendering:
<Show when={isAuthenticated}><AccountMenu /></Show>
<Hide when={isAuthenticated}><SignInButton /></Hide>
```

Dışa aktarılan korumalar: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Çoklu backend desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla (ör. biri kimlik, biri medya, biri analitik için) konuştuğunda `createMultiBackendClient` (**netron-browser**'dan) + `MultiBackendProvider` kullanın:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

// `backends` keys → path prefixes under `baseUrl`; `routing`
// maps service-name patterns to a specific backend.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

function App() {
  return (
    <MultiBackendProvider client={client}>
      <Routes />
    </MultiBackendProvider>
  );
}

// Use a specific backend:
function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

`MultiBackendClientOptions` ayrıca `defaultBackend` ve bir `shared` bloğu (tüm backend'lere uygulanan zaman aşımı / üstbilgiler / kimlik doğrulama) kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Backend farkındalıklı hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tipli backend istemcisini alır |
| `useBackendConnectionState(name)` | Backend bazlı bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir backend'den tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir backend'e karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir backend'e karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm backend'ler bağlıysa true |
| `useAnyBackendConnected()` | En az biri bağlıysa true |

### Backend farkındalıklı bileşenler {#backend-aware-components}

Tek bir adlandırılmış backend, gerekli backend grubu ve bir yük devretme (failover) çifti içeren çalışan bir örnek için [bağlantı farkındalıklı render](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantı farkındalıklı render (tek backend) {#connection-aware-rendering-single-backend}

```tsx
import { ConnectionAware, RequireConnection } from '@omnitron-dev/netron-react';

function Dashboard() {
  return (
    <ConnectionAware connecting={<Spinner />} disconnected={<OfflineBanner />}
      error={(cause, reconnect) => <Disconnected error={cause} onReconnect={reconnect} />}>
      <RequireConnection fallback={<OfflineBanner />}>
        <SensitivePage />
      </RequireConnection>
    </ConnectionAware>
  );
}
```

## Önbellek yönetimi {#cache-management}

**İstemci**, genel önbellek işlemlerini sunar; `QueryCache` (`client.getQueryCache()` üzerinden) ise anahtar bazlı okuma/yazma işlemlerini sunar.

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function AdminControls() {
  const client = useNetronClient();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh users
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users'] })}>
        Clear users cache
      </Button>
      <Button onClick={() => client.clear()}>
        Clear ALL cache
      </Button>
    </>
  );
}
```

İstemci metotları:

| Metot | Etki |
| ----- | ---- |
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (stale) olarak işaretler; abone bileşenler yeniden getirir |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten kaldırır |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Render etmeden önbelleği ısıtır (devam eden isteklerle tekilleştirme yapar; okuma kuyruğu dolduğunda atlar) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Sorgu + mutasyon önbelleklerini temizler ve kapsam revizyonunu artırır; böylece `<NetronProvider>` yeniden bağlanmadan gözlemcileri (observers) yeniden bağlar (remount) |
| `clear()` | Her şeyi temizler |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler (`getQueryCache().getReadStats()` toplu okuma kabul sayaçlarını döndürür) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Önbellekteki veriyi doğrudan okur veya fonksiyonel olarak günceller (`'queryUpdated'` olayını yayar) |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okuma/yazma için):

| Metot | Etki |
| ----- | ---- |
| `get(queryKey)` | Abone olmadan önbellekteki veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat (stale) olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı kaldırır |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler, yalın bir anahtar dizisi **değil**, bir `QueryFilters` nesnesidir — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Kısmi anahtar eşleştirme varsayılandır:

```tsx
client.invalidateQueries({ queryKey: ['users'] });                       // every users query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });            // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', id], exact: true }); // one
client.invalidateQueries({ stale: true });                               // every stale query
```

## SSR desteği {#ssr-support}

```tsx
// On the server, after running your queries:
const dehydratedState = client.dehydrate();   // synchronous; returns DehydratedState

// Serialize `dehydratedState` into the HTML, then on the client:
const client = createNetronClient({ url });
client.hydrate(dehydratedState);               // a method call, not a config field
```

`client.dehydrate()` ve `client.hydrate(dehydratedState)` ek SSR bayrakları olmadan doğrudan çalışır (`ssr.enabled` şu anda kullanılmamaktadır ve `ssr.dehydrateTimeout` henüz uygulanmamıştır). İlk render'da hydration uyuşmazlığından kaçınması gereken bileşenler için `useHydration()` hook'unun hydration bayrağını sunabilmesi adına `dehydratedState` prop'unu `<NetronProvider>` bileşenine geçin. `<NetronProvider>`, kimlik doğrulama veya kapsam sıfırlaması sonrasında bayat SSR verilerinin uygulanmaması için `dehydratedState` hydration işlemini ilk render ile effect yürütmesi arasında gerçekleşen sorgu kapsamı değişikliklerine karşı da korur.

## Durum yönetimi {#state-management}

`netron-react`, genel amaçlı bir durum (state) kütüphanesi **içermez**. (Önceden dışa aktarılmayan `state/` atom modülü kaldırılmıştır — `@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel arayüz durumu için React'ın kendi temel yapılarını kullanın; uygulama düzeyindeki depolar (stores) için `@omnitron-dev/prism/state` içinden Prism'in `createPrismStore` / `createPersistedStore` (sürüm farkındalıklı kalıcılık) araçlarını tercih edin. Sunucu durumu ayrı bir depoya değil, sorgu önbelleğine aittir.

## Geliştirici araçları {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz render etmiyor.** `NetronDevtools` şu anda
> `null` döndüren bir yer tutucudur (tam panel uygulaması henüz
> tamamlanmamıştır). `/devtools` alt yolu ayrıca günlükleme yardımcılarını
> (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig`
> tipini dışa aktarır. Henüz görsel bir geliştirici araçları paneline
> güvenmeyin.

## Test {#testing}

`@omnitron-dev/netron-react/test`, bellek içi bir test sağlayıcısı + mock yardımcıları sunar (gerçek WebSocket / fetch kullanmaz):

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'deleteUser', error: new Error('forbidden') },
      ],
      defaultDelay: 0,
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

`TestNetronProvider`, `testConfig` (bundan bir istemci oluşturur) veya `createTestClient` ile kendinizin oluşturduğu bir `client` alır — `services` prop'u yoktur. Mock'lar `service.method` çifti üzerinden eşleştirilir ve **statik** bir `response` ya da fırlatılan bir `error` ile yanıt verir; `delay` mock bazlıdır, `defaultDelay` ise yedek değerdir. Çağrı bazlı bir fonksiyon biçimi yoktur; dolayısıyla yanıtı argümanlara bağlı olması gereken bir mock, burası yerine elle oluşturulmuş bir istemciye aittir.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir argüman alır — dinamik olabilen metot uygulamalarını içeren nesne. Bir servis örneğinin beklendiği yere enjekte edilmek üzere sade bir stub nesnesi döndürür; sağlayıcıya herhangi bir şey kaydetmez.

Hook'lar için `createWrapper(client?, testConfig?)`, aynı sağlayıcı etrafında bir `renderHook` sarmalayıcısı döndürür.

Ayrıca dışa aktarılanlar: `createTestClient`, sorgu yardımcıları `waitForQuery` / `createQueryKey`, doğrulama yardımcıları `expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı araçları `advanceTimersAndFlush` / `nextTick`.

## Alt Yollar {#subpaths}

Paket tam olarak şu giriş noktalarını dışa aktarır:

| Alt Yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, önbellek sınıfları (`QueryCapacityError`, `QueryLimits`), çoklu arka uç, bağlam hook'ları |
| `@omnitron-dev/netron-react/hooks` | İzole edilmiş hook'lar (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, anahtar yardımcıları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test yardımcıları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç
hook'ları ve `useService` tümü **kök** girişinde yer alır — `/core`,
`/service`, `/multi-backend` veya `/state` alt yolu yoktur.

## En İyi Uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler
  arayüzden akar; yeniden düzenlemeler güvenlidir.
- **Her arka uç için tek istemci.** Bunları uzun ömürlü singleton'lar
  olarak ele alın — render sırasında yeniden oluşturmak önbelleği ve
  bağlantıyı yok eder.
- **Mantıklı en geniş filtreyle geçersiz kılın.** Birden fazla görünümü
  etkileyen mutasyonlar, paylaşılan en geniş önekte
  `invalidateQueries({ queryKey })` çağırmalıdır.
- **Dilimleri ayıklamak için `select` kullanın.** `data`'nın yalnızca
  bir kısmı değiştiğinde yeniden render sayısını azaltır.
- Sayfalama/filtreleme sırasında kullanıcı arayüzünün anahtarlar arasında
  boş görünmesini önlemek için **`keepPreviousData`** kullanın.
- Hızlı geri bildirim için **iyimser güncellemeler (optimistic updates)**
  kullanın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- Koşullu sorgular için **`enabled: false`** kullanın — bileşenden erken
  dönüş yapmaktan daha iyidir (önbelleği ve hook sırasını korur).

## Kaçınılması Gereken Pratikler {#anti-patterns}

- **Döngü veya koşullu ifadelerin içinde `useQuery` çağırmak.** React
  hook kuralları — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (state) saklamak.** Önbellek
  paylaşımını boşa çıkarır; bunun yerine önbellekten okuyun.
- **`useSuspenseQuery` hook'u aramak.** Böyle bir hook yoktur —
  `useQuery`'ye `suspense: true` geçirin.
- **`invalidateQueries`'e yalın bir anahtar dizisi geçirmek.** Bir
  `QueryFilters` nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesinin üzerine özel yeniden deneme eklemek.**
  İkiye katlanan denemeler hata yükünü artırır.
- **Her rota için `<MultiBackendProvider>` bağlamak.** Bu uygulama
  düzeyinde bir durumdur — kökte bir kez bağlayın.
- Sunucu olayı yaydığında **`useSubscription` yerine yoklama (polling) kullanmak.**
  Abonelikler daha az maliyetli ve daha hızlı tepki verir.

## Ayrıca Bakınız {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı + geçersiz kılma
- [SSR](./ssr.md) — sunucu taraflı render + hidrasyon
- [Test](./testing.md) — test sağlayıcısı + sahte (mock) yapılar
- [Çoklu arka uç](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla eşleşen kullanıcı arayüzü bileşenleri
- [Frontend genel bakışı](../overview.md) — üç paketli genel görünüm
