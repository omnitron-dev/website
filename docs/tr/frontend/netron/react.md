---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "React için netron-react"
description: "Netron RPC için üretim düzeyinde React bağlamaları — tip güvenli hook'lar, çoklu arka uç, kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "3cd6cc73797288ad"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerine kurulu **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlamalarını sağlar: sorgular, mutasyonlar, abonelikler ve sonsuz sorgular için tip güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu arka uç desteği; rota korumaları içeren bir kimlik doğrulama sistemi ve geliştirici araçları (devtools) iskeleti.

> **Yalnızca ön yüzünüz React kullanıyorsa yükleyin.** Vue / Svelte
> / Solid / Angular / Lit / saf JS için doğrudan [`netron-browser`](./browser.md)
> kullanın ve çağrıları kendi çerçevenizin reaktivite ilkelleriyle sarmalayın.
>
> **Sunucu tarafındaki Netron ile karıştırmayın:** `@omnitron-dev/titan/netron`,
> Titan çerçevesinin bir parçasıdır. Bu paket ise sunucuyu `netron-browser`
> üzerinden tüketir.

Bir React Server Component uygulamasında Netron istemcisini, sağlayıcıyı (provider)
render eden istemci bileşeninin içinde oluşturun. Kök, hook'lar, kimlik doğrulama
ve React test giriş noktaları, yayınlanan pakette istemci yönergesini (client directive)
korur. Sunucu tarafındaki kod `@omnitron-dev/netron-react/cache` modülünü doğrudan
içe aktarabilir ve CommonJS tüketicileri de ESM tüketicileriyle aynı
`@omnitron-dev/netron-protocol` dışa aktarımlarını (`TitanError`, `ErrorCode`,
`isRetryableError`) çözümler.

`packages/netron-react/src/` üzerinde doğrulanmıştır (üç sorgu hook'unun
tamamında veri katmanı eşdeğerdir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` bir eş bağımlılıktır (peer dependency) — her ikisini de yükleyin.

## Sağlayıcı {#provider}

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

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrikası aynı
React istemcisini döndürür. Netron WebSocket dinleyicisine sahip bir uç nokta
için `'websocket'` kullanın. Yalnızca React'a özgü `'auto'` varsayılanı,
sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce WebSocket
el sıkışmasını tamamlaması gerekir. Bkz. [taşıma katmanı seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebir aynıdır: `gcTime` değil `cacheTime`
> kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi
> (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) kabul
> eder — `maxAttempts` alanı yoktur. `defaults`, `{ queryOptions: … }` şeklinde
> değil, düz bir nesnedir.

## Hook'lara genel bakış {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ----- | ---- |
| `useQuery` | tekil veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useSensitiveQuery` | tekil | `pagehide`/gizleme/odak kaybında geri çekilen, SSR/dehydration dışında tutulan ve geri yüklemeyi tekilleştiren ziyaret kapsamlı gizli okuma |
| `useMutation` | tekil veya proxy | Geçersiz kılma (invalidation) + iyimser güncellemelerle mutasyon çağrısı |
| `useInfiniteQuery` | tekil | Sayfalanmış / imleç (cursor) tabanlı sorgular |
| `useQueries` | tekil | Paralel sorgular — aynı anda birden fazla, isteğe bağlı `combine` ile |
| `useSubscription` | tekil | React durumuyla senkronize canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` sunan tipli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla kısmi uygulanmış (curried) `useService` |

Ayrıca bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon (hydration) durumu |

> **Proxy ve tekil kullanım.** `useService` proxy'si her metot için
> `.call`, `.useQuery` ve `.useMutation` sunar. `useInfiniteQuery`,
> `useQueries` ve `useSubscription` **tekil (standalone) hook'lardır** —
> proxy üzerinde metot olarak bulunmazlar. Bunları doğrudan çağırın ve
> `queryKey` / `queryFn` (veya `event`) değerlerini kendiniz oluşturun.

## `useQuery` — temel iş yükü {#usequery--the-workhorse}

Tipli proxy üzerinden (önerilen — konumsal bir argüman dizisi geçin;
`queryKey`/`queryFn` proxy tarafından sağlandığı için seçeneklerde yer almaz):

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

Tekil biçim — `queryKey` + `queryFn` değerlerini kendiniz sağlayın:

```tsx
import { useQuery, useNetronClient } from '@omnitron-dev/netron-react';

const client = useNetronClient();
const { data } = useQuery<User>({
  queryKey: ['users', 'getUser', userId],
  queryFn: ({ signal }) => client.invoke('users', 'getUser', [userId], { signal }),
});
```

Geri dönen sonuç (`QueryResult<T>`):

```typescript
interface QueryResult<TData, TError = NetronError> {
  data:           TData | undefined;
  error:          TError | null;
  status:         'idle' | 'loading' | 'success' | 'error';
  isLoading:      boolean;
  isError:        boolean;
  isSuccess:      boolean;
  isIdle:         boolean;
  isFetching:     boolean;   // true also when refetching cached data
  isRefetching:   boolean;   // fetching while not in the initial load
  isStale:        boolean;
  isPreviousData: boolean;   // true while keepPreviousData carries a prior key over
  dataUpdatedAt:  number;
  errorUpdatedAt: number;
  refetch:        () => Promise<QueryResult<TData, TError>>;
  remove:         () => void; // drop this query from the cache
}
```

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

Yeniden denemeler varsayılan olarak 3 denemedir ve kesin üst sınır
`MAX_RETRIES = 10` ile sınırlıdır. Yeniden deneme; yeniden denenemeyen hatalarda
(`retryable === false`, `QueryCapacityError` dahil), iptal/durdurma hatalarında,
kimlik doğrulama hatalarında veya yeniden denenemeyen HTTP durumlarında
(`ErrorCode.TOO_EARLY` ve yeniden denenebilir kodlar hariç) derhal durur.
Sunucu bir yeniden deneme penceresi (`retryAfterMs` veya `details.retryAfter`)
döndürdüğünde `fetchWithRetry`, geri çekilme (backoff) gecikmesi ile sunucu
penceresinden büyük olanı uygulamak için `@omnitron-dev/netron-protocol`
paketinden `retryDelayFloorMs(err)` işlevini kullanır ve gereken bekleme süresi
`maxDelay` değerini veya zamanlayıcı sınırını (`2_147_483_647` ms) aşarsa derhal
reddeder. Aralık bazlı yoklama (interval polling), bağlı gözlemciler arasında
`(cache, delay, queryKey)` başına tek bir `setInterval` paylaşır,
`fetchStatus === 'fetching'` iken (kuyruktaki okumalar ve yeniden deneme
beklemeleri dahil) adımları atlar ve `refetchIntervalInBackground: true`
ayarlanmadıkça gizli sekmelerde duraklatılır.

### Önbellek anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı sorguyu
çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma her ikisini de
yeniler. Tekil biçimde `queryKey` değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçimi değiştirme), yeni
anahtar yüklenirken yükleme durumuna geçip ekranı boşaltmak yerine önceki
anahtarın verisini göstermeye devam eder. Taşınan bu render `isPreviousData: true`
ile işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` olur.
`useQuery`, `useInfiniteQuery` ve `useQueries` içinde sorgu bazında desteklenir.
Hesap veya yetki sınırlarını geçerken `keepPreviousData` özelliğini devre dışı
bırakın; böylece yetkisiz bir görünüm yüklenirken önceki kullanıcının anlık
görüntüsü gösterilmez (bkz. [Önbellekleme — hesap ve yetki sınırları](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — ziyaret kapsamlı gizli okumalar {#usesensitivequery}

Gizli sekmeler, gezinme veya erişim değişiklikleri boyunca bellekte kalmaması
gereken kimlik bilgilerini, kurtarma kodlarını, cüzdan bakiyelerini veya diğer
hassas kayıtları görüntülerken `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)`
kullanın (`@omnitron-dev/netron-react` ve `@omnitron-dev/netron-react/hooks`
modüllerinden dışa aktarılır ve `@omnitron-dev/prism/netron` üzerinden
`useNetronSensitiveQuery` olarak yeniden dışa aktarılır):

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

`SensitiveQueryOptions`; `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'`
alanlarının yanı sıra `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean`
(varsayılan `false`) ve `visitKey?: string | number` seçeneklerini kabul eder.
Otomatik yeniden denemeler (`retry: false`), yoklama, `placeholderData`,
`initialData`, `keepPreviousData`, `refetchOnWindowFocus` ve `refetchOnReconnect`
bilinçli olarak hariç tutulmuştur:

- **SSR ve görünürlük bariyerleri:** SSR sırasında, devre dışıyken veya
  gizli/odak dışı durumdayken boşta (idle) döner (`QueryCache.dehydrate()`
  çıktısından otomatik olarak hariç tutulur). `pagehide`, gizli
  `visibilitychange` veya `blur` olaylarında (`clearOnWindowBlur: true` iken,
  `document.hasFocus()` üzerinden kaçırılmış odak kaybı zorlaması dahil)
  `flushSync` aracılığıyla eşzamanlı olarak geri çekilir, özel önbellek
  girdilerini siler ve bekleyen okumaları iptal eder. Bir `pagehide` bariyeri,
  `pageshow` gelene kadar gözlemci kaldırmaları (unmount) ve yeni ziyaretler
  boyunca devam eder.
- **Ziyaret ve önbellek yalıtımı:** Girdileri ilke, nesil (generation) ve
  `visitKey` ile anahtarlanmış özel önbellek ad alanlarında saklar; aynı genel
  `queryKey` değerine sahip sıradan `useQuery` girdilerinden yalıtılmıştır ve
  bağlanma (mount) sırasında ayrılan bir okuyucudan asla beslenmez. Genel
  `remove`, `invalidate`, `cancelAll` ve 401/403 iptalleri yine de o genel
  `queryKey` ile eşleşen tüm etkin hassas varyantlara ulaşır.
- **Tekilleştirilmiş geri yükleme ve `refetch()`:** `pageshow` / görünür /
  odaklanma yoluyla geri dönüldüğünde `staleTime` değerinden bağımsız olarak
  önbellek, ilke, ziyaret ve anahtar başına tek bir paylaşılan taze okuma
  tetiklenir. `refetch()` çağrısı, paylaşan gözlemciler genelinde mevcut özel
  sonucu eşzamanlı olarak geri çeker ve yeniden çekmeden önce önceki tüm
  okumaları iptal eder (başarısız bir yenileme `data` değerini `undefined`
  olarak temizler). Son kaldırma (last unmount) sırasında tamamlanan sonuçlar
  anında sona ererken, devam eden okumalar React StrictMode yeniden bağlantısı
  için bir mikro görev (microtask) boyunca korunur.

## `useMutation` — yazma işlemleri için {#usemutation--for-writes}

Proxy üzerinden (`mutationFn` otomatik olarak sağlanır; `mutate` argümanı
metodun argümanıdır):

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
      invite.mutate(new FormData(e.currentTarget).get('email') as string);
    }}>
      <input name="email" />
      <Button disabled={invite.isLoading}>Invite</Button>
    </form>
  );
}
```

`MutationResult` alanları:

| Alan | Amaç |
| ---- | ---- |
| `mutate(variables)` | Ateşle-ve-unut (fire-and-forget) mutasyon |
| `mutateAsync(variables)` | Sonucun `Promise` nesnesini döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değil**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate` işlevinden dönen değer |
| `reset()` | Durumu tekrar boşta (idle) durumuna sıfırlar |

Seçenekler: `mutationFn` (yalnızca tekil kullanımda), `mutationKey`, `onMutate`,
`onSuccess(data, variables, context)`, `onError(error, variables, context)`,
`onSettled(data, error, variables, context)`, `retry`, `retryDelay` ve
`invalidateQueries: QueryKey[]` (başarı durumunda geçersiz kılınır).

### İyimser güncellemeler {#optimistic-updates}

Doğrudan okumalar/yazmalar (`get` / `set`) için önbelleğe
`client.getQueryCache()` üzerinden erişilir ve istemcinin kendisi
`*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

```tsx
const client = useNetronClient();
const cache  = client.getQueryCache();
const key    = ['users', 'getUser', userId];

const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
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

`useSubscription`, **tekil, olay tabanlı** bir hook'tur (servis proxy'si
üzerinde bir metot değildir). WebSocket üzerinden iletilen adlandırılmış bir
sunucu olayına abone olun:

```tsx
import { useSubscription } from '@omnitron-dev/netron-react';

function LiveOrders() {
  const { data, history, isConnected, isSubscribed, error } =
    useSubscription<Order>({
      event:  'orders.updated',
      filter: (o) => o.tier === 'pro',
      onData: (o) => console.log('new order', o.id),
    });

  return (
    <div>
      <Status connected={isConnected} />
      <OrderStream items={history} latest={data} />
    </div>
  );
}
```

`SubscriptionResult`: `data` (en son öğe), `history` (alınan öğeler, en fazla
100 ile sınırlı), `isConnected`, `isSubscribed`, `error`, `unsubscribe()`,
`resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `filter`,
`transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`,
`onError`, `onConnect`, `onDisconnect`. React abonelik yöneticisi, WebSocket
yeniden bağlandıktan sonra olayları yeniden kaydeder. Kaçırılan olayları
servisin imlecinden veya taze bir anlık görüntüden kurtarın.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Tekil hook'tur. `queryKey`, tipli `pageParam` alan bir `queryFn`,
`getNextPageParam` ve `initialPageParam` değerlerini sağlayın:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`),
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`,
`isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`,
`isLoading` / `isError` / `isSuccess`, `isPreviousData`, `refetch()`.
Seçenekler ayrıca `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError` ile `suspense`, `useErrorBoundary` ve
`keepPreviousData` (`useQuery` ile aynı anlambilime sahip) alanlarını da kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`, `InfiniteQueryResult`,
> `InfiniteData`, `InfiniteQueryFunctionContext`) paket kökünden dışa aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Tekil hook'tur. Her girdi bir `{ service, method, args }` biçimi değil, **tam
bir sorgu yapılandırmasıdır** (`queryKey` + `queryFn` ve sorgu bazlı
seçenekler). İsteğe bağlı `combine` sonuçları özel bir değere indirger:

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

Her girdi bir `QueryObserverResult<T>` nesnesidir (`isPreviousData` dahil
`QueryResult` ile aynı biçimde); tüm sorgular paralel olarak ateşlenir.
`suspense`, `useErrorBoundary` ve `keepPreviousData` **sorgu başına** uygulanır.

## Suspense + hata sınırları {#suspense--error-boundaries}

`useSuspenseQuery` diye bir hook **yoktur**. Suspense mevcut hook'larda bir
**seçenektir** — `suspense: true` ayarlandığında hook devam eden veri çekme
işlemini fırlatır (throw), böylece en yakın `<Suspense>` sınırı veri
çözümlenene kadar yedek (fallback) arayüzünü gösterir:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın
React hata sınırına yeniden fırlatır. Seçici yönlendirme için bir boolean veya
bir doğrulama işlevi `(error) => boolean` alır:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`, `useQuery`, `useInfiniteQuery` ve
`useQueries` içinde sorgu bazında desteklenir. (`suspense` açık olduğunda sorgu
hataları otomatik olarak hata sınırına iletilir.)

## `useService` — tiplenmiş proxy {#useservice--typed-proxy}

Önerilen giriş noktasıdır. Her metodun `.call`, `.useQuery` ve `.useMutation` sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler doğrudan içe aktarılan arayüzden akar — şema senkronizasyonu, kod üretimi (codegen) veya yapı kayması (shape drift) yoktur. (`useInfiniteQuery`, `useQueries` ve `useSubscription` bağımsızdır — ilgili bölümlerine bakın.)

### Özel servis hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla curry'lenmiş `useService` fonksiyonudur — birçok bileşen aynı servise istek attığında kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth` bir kimlik doğrulama bağlamı (auth context) ve rota koruyucuları (route guards) sağlar. Sağlayıcıyı bir `config` bloğu ve gerçek oturum açma işlemini gerçekleştiren (ör. Netron kimlik doğrulama core-task'ınızı çalıştırarak) ve bir `AuthResult` döndüren bir `onLogin` işleyicisi ile yapılandırın:

```tsx
import { AuthProvider, AuthGuard, GuestGuard, useAuth }
  from '@omnitron-dev/netron-react/auth';

function App() {
  return (
    <NetronProvider client={client}>
      <AuthProvider
        config={{
          refreshEndpoint:  '/auth/refresh',  // HTTP endpoint passed to AuthenticationClient
          logoutEndpoint:   '/auth/logout',   // HTTP endpoint passed to AuthenticationClient
          storage:          'local',          // 'local' | 'session' | 'memory'
          autoRefresh:      true,
          refreshThreshold: 5 * 60_000,
        }}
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

`useAuth()`, `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` döndürür. (`useUser`, `useIsAuthenticated` ve `useAuthRequired` kolaylık seçicileridir.) `AuthProvider`, `AuthenticationClient`'tan gelen `cross-tab-sync` olaylarını dinler ve `user.roles` ile `user.permissions` değerlerini doğrudan `AuthContext.roles` / `permissions` içinden çıkarır.

### Koruyucular (Guards) {#guards}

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

Dışa aktarılan koruyucular: `AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`.

## Çoklu arka uç (multi-backend) desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin biri kimlik, biri medya, biri analitik için — `createMultiBackendClient` (**netron-browser**'dan) + `MultiBackendProvider` kullanın:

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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve tüm arka uçlara uygulanan bir `shared` bloğu (zaman aşımı / başlıklar / kimlik doğrulama) kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Arka uç farkında hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tiplenmiş arka uç istemcisini al |
| `useBackendConnectionState(name)` | Arka uç başına bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tiplenmiş servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca yönelik sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca yönelik mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true |
| `useAnyBackendConnected()` | En az biri bağlıysa true |

### Arka uç farkında bileşenler {#backend-aware-components}

Tek bir adlandırılmış arka uç, bir grup zorunlu arka uç ve bir yük devretme (failover) çifti içeren çalışan bir örnek için [bağlantı farkında render](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantı farkında render (tek arka uç) {#connection-aware-rendering-single-backend}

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

**İstemci** genel önbellek işlemlerini sunar; `QueryCache` (`client.getQueryCache()` aracılığıyla) ise anahtar bazlı okuma/yazma işlemlerini sunar.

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
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (stale) olarak işaretler; abone bileşenler yeniden çeker |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten düşürür |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Render etmeden önbelleği ısıtır (devam edenlerle tekilleştirir; okuma kuyruğu dolduğunda atlar) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Sorgu + mutasyon önbelleklerini temizler ve kapsam revizyonunu artırarak `<NetronProvider>` bileşeninin yeniden bağlanmadan gözlemcileri yeniden bağlamasını (remount) sağlar |
| `clear()` | Her şeyi siler |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler (`getQueryCache().getReadStats()` toplu okuma kabul sayaçlarını döndürür) |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okuma/yazma için):

| Metot | Etki |
| ----- | ---- |
| `get(queryKey)` | Abone olmadan önbelleğe alınmış veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı siler |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler bir `QueryFilters` nesnesidir — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }` — yalın bir anahtar dizisi **değildir**. Varsayılan olarak kısmi anahtar eşleştirme kullanılır:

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

SSR modu için istemci yapılandırmasında `ssr: { enabled: true, dehydrateTimeout? }` ayarlayın. `useHydration()`, ilk render'da hidrasyon uyumsuzluğundan kaçınması gereken bileşenler için hidrasyon bayrağını dışa açar. `<NetronProvider>` ayrıca ilk render ile efekt çalıştırılması arasında meydana gelen sorgu kapsamı (query-scope) değişikliklerine karşı `dehydratedState` hidrasyonunu korur; böylece kimlik doğrulama veya kapsam sıfırlaması sonrasında bayat SSR verisi uygulanmaz.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum (state) kütüphanesi **içermez**. (Daha önceki dışa aktarılmayan `state/` atom modülü kaldırılmıştır — `@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel arayüz durumu için React'ın kendi temel yapılarını kullanın; uygulama seviyesindeki store'lar için `@omnitron-dev/prism/state` içindeki Prism'in `createPrismStore` / `createPersistedStore` (sürüm farkında kalıcılık) araçlarını tercih edin. Sunucu durumu ayrı bir store'a değil, sorgu önbelleğine aittir.

## Geliştirici araçları (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti hazır, henüz render etmiyor.** `NetronDevtools` şu anda `null` render eden bir yer tutucudur (tam panel implementasyonu beklemektedir). `/devtools` alt yolu ayrıca günlükleme (logging) yardımcılarını (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig` tipini dışa aktarır. Henüz görsel bir geliştirici araçları paneline güvenmeyin.

## Test {#testing}

`@omnitron-dev/netron-react/test` bellek içi bir test sağlayıcısı ve mock yardımcıları sunar (gerçek WebSocket / fetch yoktur):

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

`TestNetronProvider`, `testConfig` (bundan bir istemci oluşturur) veya `createTestClient` ile kendinizin oluşturduğu bir `client` alır — `services` prop'u yoktur. Mock'lar `service.method` çifti üzerinden eşleştirilir ve **statik** bir `response` veya fırlatılan bir `error` ile yanıt verir; `delay` mock başına, `defaultDelay` ise geri dönüş (fallback) değeridir. Çağrı başına fonksiyon biçimi yoktur; bu nedenle yanıtı argümanlara bağlı olması gereken bir mock buraya değil, elle oluşturulmuş bir istemciye aittir.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir argüman alır — dinamik olabilen metot implementasyonları nesnesi. Bir servis örneğinin beklendiği yere enjekte edilmek üzere düz bir stub nesnesi döndürür; sağlayıcıya herhangi bir şey kaydetmez.

Hook'lar için `createWrapper(client?, testConfig?)` aynı sağlayıcıyı saran bir `renderHook` sarmalayıcısı döndürür.

Ayrıca dışa aktarılanlar: `createTestClient`, sorgu yardımcıları `waitForQuery` / `createQueryKey`, doğrulama yardımcıları `expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı araçları `advanceTimersAndFlush` / `nextTick`.

## Alt yollar {#subpaths}

Paket tam olarak şu giriş noktalarını dışa açar:

| Alt yol | İçerik |
| ------- | ------ |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar (`useSensitiveQuery`, `SensitiveQueryOptions`), önbellek sınıfları (`QueryCapacityError`, `QueryLimits`), çoklu arka uç, bağlam hook'ları |
| `@omnitron-dev/netron-react/hooks` | İzole edilmiş hook'lar (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, anahtar araçları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, koruyucular (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test araçları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç hook'ları ve `useService` tümüyle **kök** giriş noktasındadır — `/core`, `/service`, `/multi-backend` veya `/state` alt yolu yoktur.

## En iyi uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler arayüzden akar; yeniden düzenlemeler (refactor) güvenlidir.
- **Arka uç başına tek istemci.** Uzun ömürlü singleton'lar olarak ele alın — render sırasında yeniden oluşturmak önbelleği ve bağlantıyı yok eder.
- **Makul en geniş filtre ile geçersiz kılın (invalidate).** Birden fazla görünümü etkileyen mutasyonlar, en geniş ortak önekte `invalidateQueries({ queryKey })` çağırmalıdır.
- **Dilim çıkarmak için `select` kullanın.** `data` içeriğinin yalnızca bir bölümü değiştiğinde yeniden render sayısını azaltır.
- Sayfalama/filtreleme sırasında arayüzün anahtarlar arasında boş yanıp sönmemesi için **`keepPreviousData`** kullanın.
- Hızlı geri bildirim için **iyimser güncellemeler (optimistic updates)** kullanın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- Koşullu sorgular için **`enabled: false`** kullanın — bileşenden erken dönmekten daha iyidir (önbelleği ve hook sırasını korur).

## Kaçınılması gerekenler {#anti-patterns}

- **Döngülerin/koşulların içinde `useQuery` çağırmak.** React hook kuralları — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (state) saklamak.** Önbellek paylaşımını boşa çıkarır; bunun yerine önbellekten okuyun.
- **`useSuspenseQuery` hook'u aramak.** Böyle bir hook yoktur — `useQuery` içine `suspense: true` geçirin.
- **`invalidateQueries` metoduna yalın bir anahtar dizisi geçirmek.** Bir `QueryFilters` nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesinin üzerine özel yeniden deneme eklemek.** Çift yeniden deneme hata yükünü büyütür.
- **`<MultiBackendProvider>` bileşenini rota başına bağlamak (mount).** Uygulama seviyesinde bir durumdur — kökte bir kez bağlayın.
- Sunucu olayı yayarken **`useSubscription` yerine yoklama (polling) yapmak.** Abonelikler daha ucuz ve daha duyarlıdır.

## Ayrıca bakınız {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı + geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı render + hidrasyon
- [Test](./testing.md) — test sağlayıcısı + mock'lar
- [Çoklu arka uç](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla eşleşen arayüz bileşenleri
- [Ön yüz genel bakış](../overview.md) — üç paketli genel yapı
