---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "netron-react — React Bağlamaları"
description: "Netron RPC için üretim seviyesinde React bağlamaları — tip güvenli hook'lar, çoklu backend, kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "93eed083fb133c35"
---

# netron-react {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerinde yer alan **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlamalarını sağlar: sorgular, mutasyonlar, abonelikler ve sonsuz sorgular için tip güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu backend desteği; rota korumalı (route guard) bir kimlik doğrulama sistemi; ve geliştirici araçları (devtools) iskelesi sunar.

> **Yalnızca önyüzünüz (frontend) React kullanıyorsa kurun.** Vue / Svelte / Solid / Angular / Lit / yalın (vanilla) JS için doğrudan [`netron-browser`](./browser.md) paketini kullanın ve çağrıları kendi çatınızın (framework) reaktivite ilkelleri içine sarın.
>
> **`@omnitron-dev/titan/netron` altındaki sunucu taraflı Netron ile karıştırmayın** — o, Titan çatısının bir parçasıdır. Bu paket sunucuyu `netron-browser` aracılığıyla tüketir.

Bir React Server Component uygulamasında, Netron istemcisini provider'ı render eden istemci bileşeninin (client component) içinde oluşturun. Kök, hook'lar, kimlik doğrulama ve React test giriş noktaları, yayınlanan pakette istemci yönergesini (client directive) korur. Sunucu taraflı kod doğrudan `@omnitron-dev/netron-react/cache` alt yolunu içe aktarabilir ve CommonJS tüketicileri de ESM tüketicileriyle aynı `@omnitron-dev/netron-protocol` dışa aktarımlarını (`TitanError`, `ErrorCode`, `isRetryableError`) çözümler.

`packages/netron-react/src/` koduna göre doğrulanmıştır (veri katmanı üç sorgu hook'unun tümünde eşdeğerdir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser` bir eş bağımlılıktır (peer dependency) — ikisini birden kurun.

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

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrika fonksiyonu aynı React istemcisini döndürür. Netron WebSocket dinleyicisine sahip bir uç nokta için `'websocket'` kullanın. Yalnızca React'e özgü `'auto'` varsayılanı, sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce WebSocket el sıkışmasını (handshake) tamamlaması gerekir. Bkz. [aktarım seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları kesindir: `gcTime` değil `cacheTime` kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) kabul eder — `maxAttempts` diye bir alan yoktur. `defaults`, `{ queryOptions: … }` şeklinde iç içe değil, düz bir nesnedir.

## Bir bakışta hook'lar {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ----- | ---- |
| `useQuery` | bağımsız veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useSensitiveQuery` | bağımsız | `pagehide`/hidden/blur olaylarında geri çekilen, SSR/dehidrasyon dışında tutulan ve geri yüklemeyi tekilleştiren ziyaret kapsamlı özel okuma |
| `useMutation` | bağımsız veya proxy | Geçersiz kılma (invalidation) + iyimser (optimistic) güncellemelerle değişiklik çağrısı |
| `useInfiniteQuery` | bağımsız | Sayfalı / imleç (cursor) tabanlı sorgular |
| `useQueries` | bağımsız | Paralel sorgular — aynı anda çoklu sorgu, isteğe bağlı `combine` |
| `useSubscription` | bağımsız | React durumuna senkronize edilen canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` sunan tipli servis proxy'si |
| `createServiceHook` | — | Servis adıyla önceden bağlanmış (curried) `useService` |

Ayrıca bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan (context) ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı (provider) düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy ve bağımsız kullanım farkı.** `useService` proxy'si her metot için `.call`, `.useQuery` ve `.useMutation` sunar. `useInfiniteQuery`, `useQueries` ve `useSubscription` ise **bağımsız (standalone) hook'lardır** — proxy üzerinde metot olarak bulunmazlar. Bunları doğrudan çağırın ve `queryKey` / `queryFn` (veya `event`) değerlerini kendiniz oluşturun.

## `useQuery` — temel iş yükü {#usequery--the-workhorse}

Tipli proxy üzerinden (önerilen — konumsal argüman dizisi geçin; seçeneklerde `queryKey`/`queryFn` alanlarını belirtmeyin çünkü proxy bunları otomatik sağlar):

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

Bağımsız biçim — `queryKey` + `queryFn` değerlerini kendiniz sağlayın:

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

### Kabul edilmiş bir okumayı gözlemleme (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` ve `useSensitiveQuery`, `QueryRead` arayüzünü (`{ lastReadRevision, isReadConfirmed }`) genişletir:

- `lastReadRevision` `0` ile başlar ve tüm gözlemciler genelinde kabul edilen her önbellek okuması için bir kez monoton olarak artar (yükler veya zaman damgaları eşit olsa bile).
- `isReadConfirmed`, yalnızca görüntülenen değer geçerli anahtar için kabul edilmiş bir okumadan geldiğinde `true` olur: arka planda yenileme sırasında ilk hataya kadar `true` kalır; yeniden deneme beklemesinde (`onBackoff`), yerel önbellek yazımlarında (`set`/`update`), `invalidate` işleminde, hatalarda, seçim (selection) hatalarında, `initialData`/`placeholderData`/`keepPreviousData` durumlarında, hidrate edilmiş SSR anlık görüntülerinde veya geçersiz kılınmış bir sonsuz sorguya sayfa eklendiğinde hemen temizlenir.
- **Pasif devre dışı gözlemciler (`QueryObserverOptions`):** `useQuery` ve `useQueries`, RPC işi tetiklemeden paylaşılan bir anahtarı gözlemlemek için `queryFn` **olmadan** `{ queryKey, enabled: false }` kullanımına izin verir (`queryFn` olmadan çağrılan `refetch()` mevcut onaylanmış anlık görüntüyü döndürür).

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

Yeniden denemeler varsayılan olarak 3 denemedir ve kesin üst sınır `MAX_RETRIES = 10` olarak sabitlenmiştir. Yeniden deneme; yeniden denenemeyen hatalarda (`QueryCapacityError` dahil `retryable === false`), durdurma/iptal hatalarında, kimlik doğrulama başarısızlıklarında veya yeniden denenemeyen HTTP durum kodlarında (`ErrorCode.TOO_EARLY` ve yeniden denenebilir kodlar hariç) derhal durur. Bir sunucu yeniden deneme penceresi (`retryAfterMs` veya `details.retryAfter`) döndürdüğünde, `fetchWithRetry` `@omnitron-dev/netron-protocol` paketindeki `retryDelayFloorMs(err)` fonksiyonunu kullanarak geri çekilme (backoff) gecikmesi ile sunucu penceresinden büyük olanı uygular ve gereken bekleme süresi `maxDelay` değerini veya zamanlayıcı sınırını (`2_147_483_647` ms) aşarsa derhal reddeder. Aralıklı yoklama (interval polling), bağlanmış (mounted) gözlemciler arasında `(cache, delay, queryKey)` başına tek bir `setInterval` paylaşır, `fetchStatus === 'fetching'` iken (kuyruğa alınmış okumalar ve yeniden deneme bekleme süreleri dahil) tikleri atlar ve `refetchIntervalInBackground: true` ayarlanmadıkça gizli sekmelerde duraklar.

### Önbellek anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma (invalidation) ikisini de yeniler. Bağımsız biçimde `queryKey` değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçimi değiştirme), yükleme durumuna düşüp ekranı boşaltmak yerine yenisi yüklenirken önceki anahtarın verilerini göstermeye devam eder. Taşınan bu render `isPreviousData: true` ile işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` değerine döner ve `previousDataRef`, `{ key, data, dataUpdatedAt }` alanlarını birbirine bağlar; böylece anahtar hatası, istemci değişikliği veya önbellekten silinme durumunda bayat veri derhal iptal edilir. `useQuery`, `useInfiniteQuery` içinde ve `useQueries` içinde sorgu bazında desteklenir. Yetkisiz bir görünüm yüklenirken önceki bir kimliğin (principal) anlık görüntüsünün gösterilmemesi için hesap veya izin sınırlarını geçerken `keepPreviousData` seçeneğini devre dışı bırakın (bkz. [Önbellekleme — hesap ve izin sınırları](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — ziyaret kapsamlı özel okumalar {#usesensitivequery}

Gizli sekmeler, gezinme veya erişim değişiklikleri boyunca bellekte kalmaması gereken kimlik bilgilerini, kurtarma kodlarını, cüzdan bakiyelerini veya diğer hassas kayıtları görüntülerken `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (`@omnitron-dev/netron-react` ve `@omnitron-dev/netron-react/hooks` içinden dışa aktarılır ve `@omnitron-dev/prism/netron` üzerinden `useNetronSensitiveQuery` olarak yeniden dışa aktarılır) kullanın:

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

`SensitiveQueryOptions`, `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` seçeneklerinin yanı sıra `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (varsayılan `false`) ve `visitKey?: string | number` alanlarını kabul eder. Otomatik yeniden denemeler (`retry: false`), yoklama (polling), `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` ve `refetchOnReconnect` kasıtlı olarak dışarıda bırakılmıştır:

- **SSR ve görünürlük bariyerleri:** SSR sırasında, devre dışıyken veya gizli/odak dışı (hidden/blurred) durumdayken boşta (idle) döner (`QueryCache.dehydrate()` dışına otomatik olarak çıkarılır). `pagehide`, gizli `visibilitychange` veya `blur` olaylarında (`clearOnWindowBlur: true` olduğunda, `document.hasFocus()` üzerinden kaçırılan blur zorlaması dahil), `flushSync` aracılığıyla eşzamanlı olarak geri çekilir, özel önbellek girdilerini siler ve bekleyen okumaları durdurur. Bir `pagehide` bariyeri, `pageshow` gelene kadar gözlemcinin ayrılması (unmount) ve yeni ziyaretler boyunca kalıcı olur.
- **Ziyaret ve önbellek izolasyonu:** Girdileri ilke, nesil (generation) ve `visitKey` ile anahtarlanan özel önbellek ad alanlarında saklar; aynı genel `queryKey` değerine sahip sıradan `useQuery` girdilerinden yalıtılmıştır ve ayrılan bir okuyucudan bağlanma (mount) sırasında asla beslenmez. Genel `remove`, `invalidate`, `cancelAll` ve 401/403 iptalleri yine de o genel `queryKey` ile eşleşen her etkin hassas varyanta ulaşır.
- **Tekilleştirilmiş geri yükleme ve `refetch()`:** `pageshow` / görünür / odaklanma üzerinden geri dönmek, `staleTime` değerinden bağımsız olarak önbellek, ilke, ziyaret ve anahtar başına tek bir paylaşılan taze okuma tetikler. `refetch()` çağrısı, paylaşan gözlemciler genelinde geçerli özel sonucu eşzamanlı olarak geri çeker ve yeniden çekmeden önce önceki tüm okumaları durdurur (başarısız bir yenileme `data` değerini `undefined` olarak temizler). Son ayrılmada (unmount), tamamlanmış sonuçlar derhal geçerliliğini yitirirken devam eden okumalar React StrictMode yeniden bağlantısı için bir mikro görev (microtask) süresince korunur.

## `useMutation` — yazma işlemleri için {#usemutation--for-writes}

Proxy üzerinden (`mutationFn` otomatik olarak sağlanır; `mutate` argümanı metodun argümanıdır):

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
| `mutate(variables)` | Ateşle ve unut (fire-and-forget) mutasyonu |
| `mutateAsync(variables)` | Sonucun bir `Promise` değerini döndürür |
| `isLoading` | Şu anda çalışıyor (`isPending` **değildir**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate` tarafından döndürülen değer |
| `reset()` | Durumu tekrar boşta (idle) haline temizler |

Seçenekler: `mutationFn` (yalnızca bağımsız kullanımda), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` ve `invalidateQueries: QueryKey[]` (başarı durumunda geçersiz kılınır).

### İyimser güncellemeler {#optimistic-updates}

Doğrudan okuma/yazma (`get` / `set`) için önbelleğe `client.getQueryCache()` üzerinden ulaşılır ve istemcinin kendisi `*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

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

`useSubscription`, **bağımsız, olay tabanlı** bir hook'tur (servis proxy'si üzerinde bir metot değildir). İlk bağlantıda ve yeniden bağlantıda yerel Netron hat görevlerini (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, gelen `CORE_TASK_EMIT`) kullanır; hem `<NetronProvider>` (`backend` belirtilmez) hem de `<MultiBackendProvider>` (bir WebSocket backend adını belirten `backend` geçilir) altında çalışır ve sunucu `emit` argümanlarını bir demet (tuple) olarak iletir:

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

`SubscriptionResult`: `data` (en son öğe), `history` (alınan öğeler, 100 ile sınırlıdır), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (bağlantı başına monoton sayaç), `gap` (kaçırılan olay sayacı), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `backend` (`MultiBackendProvider` altında zorunlu, `NetronProvider` altında yasak), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` ve `onConnect`, **yalnızca `accepted` bir sunucu yanıtından sonra** (`null`/`undefined` veya `{ success: true }`) tetiklenir: uzak olumsuz yanıt `status: 'refused'` durumunu ayarlar; aktarım/zaman aşımı hatası veya geçersiz yük ise `'unconfirmed'` durumunu ayarlar. `resubscribe()` çağrısı, reddedilmiş veya doğrulanmamış bir aboneliği isteğe bağlı olarak yeniden dener; abonelikten çıkma ise arabelleğe alınmış hook güncellemelerini iptal eder. Yedek (fallback) HTTP yoklamasını askıya almadan önce geçerli backend, olay, erişim kapsamı, `generation` ve `gap` için yetkili bir okumayı tamamlayın.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Bağımsız kanca. `queryKey`, tipli `pageParam` parametresini alan bir `queryFn`, `getNextPageParam` ve `initialPageParam` sağlayın:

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
`fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` /
`hasPreviousPage`, `isFetching` / `isFetchingNextPage` /
`isFetchingPreviousPage`, `status`, `isLoading` / `isError` /
`isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Seçenekler ayrıca
`getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`,
`retry`, `onSuccess(data)` / `onError`, artı `suspense`,
`useErrorBoundary` ve `keepPreviousData` (`useQuery` ile aynı anlambilime sahip) değerlerini de kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`,
> `InfiniteQueryResult`, `InfiniteData`,
> `InfiniteQueryFunctionContext`) paket kökünden dışa aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Bağımsız kanca. Her girdi bir `{ service, method, args }` biçimi değil, **tam bir sorgu yapılandırmasıdır** (`queryKey` + `queryFn` ve sorguya özel tüm seçenekler). İsteğe bağlı bir `combine`, sonuçları özel bir değere indirger:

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

Her girdi bir `QueryObserverResult<T>`'dir (`isPreviousData`, `lastReadRevision` ve `isReadConfirmed` dahil olmak üzere `QueryResult` ile aynı biçime sahiptir ve `queryFn` olmadan pasif `{ queryKey, enabled: false }` girdilerini kabul eder); tüm sorgular paralel olarak tetiklenir. `suspense`, `useErrorBoundary` ve `keepPreviousData` **sorgu başına** uygulanır.

## Suspense + hata sınırları {#suspense--error-boundaries}

`useSuspenseQuery` diye bir kanca **yoktur**. Suspense, mevcut kancalarda bir **seçenektir** — `suspense: true` kancanın devam eden getirme işlemini fırlatmasını sağlar, böylece en yakın `<Suspense>` sınırı veri çözümlenene kadar yedek içeriğini gösterir:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın React hata sınırına yeniden fırlatır. Seçici yükseltme için bir boolean veya `(error) => boolean` yüklemi alır:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`, `useQuery`, `useInfiniteQuery` üzerinde ve `useQueries` içinde sorgu başına desteklenir. (`suspense` açık olduğunda sorgu hataları otomatik olarak hata sınırına yükseltilir.)

## `useService` — tipli vekil (proxy) {#useservice--typed-proxy}

Önerilen giriş noktası. Her metodun `.call`, `.useQuery` ve `.useMutation` sunduğu bir vekil (proxy) döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler doğrudan içe aktarılan arayüzden akar — şema senkronizasyonu yok, kod üretimi yok, biçim kayması yok. (`useInfiniteQuery`, `useQueries` ve `useSubscription` bağımsızdır — kendi bölümlerine bakın.)

### Özel servis kancası {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, bir servis adıyla köreltilmiş (curried) `useService` fonksiyonudur — birçok bileşen aynı servise eriştiğinde kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth` bir kimlik doğrulama bağlamı + rota korumaları sağlar. Sağlayıcıyı bir `config` bloğu ve gerçek oturum açma işlemini gerçekleştiren (örneğin Netron auth core-task'inizi çalıştırarak) ve bir `AuthResult` döndüren bir `onLogin` işleyicisi ile yapılandırın:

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

`useAuth()`, `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }` döndürür. (`useUser`, `useIsAuthenticated` ve
`useAuthRequired` kullanışlı seçicilerdir.) `AuthProvider`, `AuthenticationClient`'tan gelen
`cross-tab-sync` olaylarını dinler ve `user.roles` ile
`user.permissions` değerlerini doğrudan `AuthContext.roles` / `permissions` üzerinden çıkarır.

### Korumalar (Guards) {#guards}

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

Dışa aktarılan korumalar: `AuthGuard`, `GuestGuard`, `RoleGuard`,
`PermissionGuard`, `Show`, `Hide`.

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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve bir `shared` bloğu (tüm arka uçlara uygulanan zaman aşımı / üstbilgiler / kimlik doğrulama) kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Arka uca duyarlı kancalar {#backend-aware-hooks}

| Kanca | Amaç |
| ---- | ------- |
| `useBackend(name)` | Ada göre tipli arka uç istemcisini al |
| `useBackendConnectionState(name)` | Arka uç başına bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir arka uçtan tipli servis |
| `useBackendQuery(backend, query)` | Belirli bir arka uca karşı sorgu |
| `useBackendMutation(backend, mutation)` | Belirli bir arka uca karşı mutasyon |
| `useAllBackendsConnected()` | Yalnızca tüm arka uçlar bağlıysa true |
| `useAnyBackendConnected()` | En az biri bağlıysa true |

### Arka uca duyarlı bileşenler {#backend-aware-components}

Tek bir adlandırılmış arka uç, bir zorunlu arka uç grubu ve bir yük devretme (failover) çifti ile çalışan bir örnek için [bağlantıya duyarlı işleme](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantıya duyarlı işleme (tek arka uç) {#connection-aware-rendering-single-backend}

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

**İstemci** genel önbellek işlemlerini sunar; `QueryCache` (`client.getQueryCache()` üzerinden) anahtar bazlı okuma/yazma işlemlerini sunar.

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
| ------ | ------ |
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat olarak işaretle; abone bileşenler yeniden getirir |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten düşür |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal et |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Render etmeden önbelleği ısıt (devam edenlerle tekilleştirir; okuma kuyruğu dolduğunda atlar) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Sorgu + mutasyon önbelleklerini temizle ve kapsam revizyonunu artır, böylece `<NetronProvider>` yeniden bağlanmadan gözlemcileri yeniden bağlar |
| `clear()` | Her şeyi düşür |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler (`getQueryCache().getReadStats()` toplu okuma kabul sayaçlarını döndürür) |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu oku |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okumalar/yazmalar için):

| Metot | Etki |
| ------ | ------ |
| `get(queryKey)` | Abone olmadan önbelleğe alınmış veriyi oku |
| `set(queryKey, data, staleTime?)` | Önbelleğe yaz |
| `invalidate(queryKey)` | Bir anahtarı bayat olarak işaretle |
| `remove(queryKey)` | Bir anahtarı düşür |
| `findAll(filters?)` | Eşleşen sorguları listele |
| `cancelAll(filters?)` | Eşleşen devam eden sorguları iptal et |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler çıplak bir anahtar dizisi **değil**, bir `QueryFilters` nesnesidir — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. Kısmi anahtar eşleştirme varsayılandır:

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

SSR modu için istemci yapılandırmasında `ssr: { enabled: true, dehydrateTimeout? }` ayarlayın. `useHydration()`, ilk render sırasında hidrasyon uyuşmazlığından kaçınması gereken bileşenler için hidrasyon bayrağını açığa çıkarır. `<NetronProvider>` ayrıca `dehydratedState` hidrasyonunu ilk render ile etki yürütmesi arasında oluşan sorgu kapsamı değişikliklerine karşı korur, böylece bir kimlik doğrulama veya kapsam sıfırlamasından sonra bayat SSR verileri uygulanmaz.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum kütüphanesi **içermez**. (Daha önce dışa aktarılmayan bir `state/` atom modülü kaldırıldı — `@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel UI durumu için React'ın kendi ilkellerini kullanın; uygulama düzeyindeki depolar için `@omnitron-dev/prism/state` içinden Prism'in `createPrismStore` / `createPersistedStore` (sürüme duyarlı kalıcılık) yapılarını tercih edin. Sunucu durumu ayrı bir depoya değil, sorgu önbelleğine aittir.

## Geliştirici araçları (Devtools) {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz render edilmiyor.** `NetronDevtools` şu anda `null` render eden bir yer tutucudur (tam panel uygulaması beklemektedir). `/devtools` alt yolu ayrıca günlükleme yardımcılarını (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig` tipini dışa aktarır. Henüz görsel bir geliştirici araçları paneline güvenmeyin.

## Test etme {#testing}

`@omnitron-dev/netron-react/test` bellek içi bir test sağlayıcısı + sahte yardımcıları sunar (gerçek WebSocket / fetch yoktur):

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

`TestNetronProvider`, `testConfig` (bununla bir istemci oluşturur) veya `createTestClient` ile kendinizin oluşturduğu bir `client` alır — `services` prop'u yoktur. Sahte yanıtlar `service.method` çiftine göre eşleştirilir ve **statik** bir `response` veya fırlatılan bir `error` ile yanıt verir; `delay` sahte yanıt başınadır, `defaultDelay` ise yedek değerdir. Çağrı başına fonksiyon biçimi yoktur; bu nedenle yanıtı argümanlara bağlı olması gereken bir sahte yanıt burası yerine elle oluşturulmuş bir istemciye aittir.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir argüman alır — dinamik olabilen metot uygulamalarının nesnesi. Bir servis örneğinin beklendiği yere enjekte edilecek düz bir taslak (stub) nesne döndürür; sağlayıcıya herhangi bir şey kaydetmez.

Kancalar için `createWrapper(client?, testConfig?)`, aynı sağlayıcı etrafında bir `renderHook` sarmalayıcısı döndürür.

Ayrıca dışa aktarılanlar: `createTestClient`, sorgu yardımcıları `waitForQuery` / `createQueryKey`, doğrulama yardımcıları `expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı yardımcıları `advanceTimersAndFlush` / `nextTick`.

## Alt yollar (Subpaths) {#subpaths}

Paket tam olarak şu giriş noktalarını dışa aktarır:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm kancalar (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, önbellek sınıfları (`QueryCapacityError`, `QueryLimits`), çoklu arka uç, bağlam kancaları |
| `@omnitron-dev/netron-react/hooks` | Yalnızca kancalar (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, anahtar yardımcıları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test yardımcıları |

`NetronReactClient`, `MultiBackendProvider`, çoklu arka uç kancaları ve `useService` **kök** giriş noktasındadır — `/core`, `/service`, `/multi-backend` veya `/state` alt yolu yoktur.

## En iyi uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler arayüzden akar; yeniden düzenlemeler güvenlidir.
- **Arka uç başına bir istemci.** Bunları uzun ömürlü tekil örnekler olarak ele alın — render sırasında yeniden oluşturmak önbelleği ve bağlantıyı yok eder.
- **Mantıklı olan en geniş filtre ile geçersiz kılın.** Birden fazla görünümü etkileyen mutasyonlar, en geniş paylaşılan önekte `invalidateQueries({ queryKey })` çağırmalıdır.
- **Dilimleri çıkarmak için `select` kullanın.** `data`'nın yalnızca bir kısmı değiştiğinde yeniden render edilmeleri azaltır.
- **Sayfalama/filtreleme için `keepPreviousData`** kullanın, böylece UI anahtarlar arasında boş yanıp sönmez.
- **Hızlı geri bildirim için iyimser güncellemeler** yapın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- **Koşullu sorgular için `enabled: false`** kullanın — bileşenden erken dönüş yapmaktan daha iyidir (önbelleği ve kanca sırasını korur).

## Kaçınılması gereken kalıplar (Anti-patterns) {#anti-patterns}

- **Döngüler veya koşullar içinde `useQuery` çağırmak.** React kanca kuralları — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda saklamak.** Önbellek paylaşımını boşa çıkarır; bunun yerine önbellekten okuyun.
- **`useSuspenseQuery` kancası aramak.** Böyle bir kanca yoktur — `useQuery` içine `suspense: true` geçin.
- **`invalidateQueries`'e çıplak bir anahtar dizisi geçmek.** Bir `QueryFilters` nesnesi alır: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesinin üzerine özel yeniden deneme eklemek.** İkiye katlanan yeniden denemeler hata yükünü artırır.
- **Her rota için `<MultiBackendProvider>` bağlamak.** Uygulama düzeyinde bir durumdur — kökte bir kez bağlayın.
- **Sunucu olayı yayarken `useSubscription` yerine yoklama (polling) yapmak.** Abonelikler daha ucuz ve daha duyarlıdır.

## Ayrıca bkz. {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı + geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı işleme + hidrasyon
- [Test](./testing.md) — test sağlayıcısı + mock'lar
- [Çoklu Backend](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla eşleşen UI bileşenleri
- [Frontend genel bakışı](../overview.md) — üç paketli genel yapı
