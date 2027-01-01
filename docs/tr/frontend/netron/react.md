---
sidebar_position: 4
id: "tr/frontend/netron/react"
slug: "/tr/docs/frontend/netron/react"
title: "netron-react — React Bağlayıcıları"
description: "Netron RPC için üretim seviyesinde React bağlayıcıları — tip güvenli hook'lar, çoklu arka uç ve kimlik doğrulama."
locale: "tr"
canonicalId: "frontend/netron/react"
canonicalSha256: "155383d1bb91806d"
---

# netron-react — React Bağlayıcıları {#netron-react}

`@omnitron-dev/netron-react`, [netron-browser](./browser.md) üzerine kurulu **isteğe bağlı React katmanıdır**. React 18+ / 19 bağlayıcıları sunar: sorgular, mutasyonlar, abonelikler ve sonsuz sorgular için tip güvenli hook'lar; bir sorgu + mutasyon önbelleği; çoklu arka uç (multi-backend) desteği; rota korumaları içeren bir kimlik doğrulama sistemi ve devtools altyapısı.

> **Yalnızca önyüzünüz React kullanıyorsa kurun.** Vue / Svelte / Solid / Angular / Lit / saf JS için doğrudan [`netron-browser`](./browser.md) paketini kullanın ve çağrıları kendi framework'ünüzün reaktivite temel bileşenleriyle sarmalayın.
>
> **`@omnitron-dev/titan/netron` adresindeki sunucu tarafı Netron ile karıştırmayın** — o, Titan framework'ünün bir parçasıdır. Bu paket sunucuyla `netron-browser` üzerinden haberleşir.

Bir React Server Component uygulamasında Netron istemcisini, sağlayıcıyı (provider) render eden istemci bileşeninin içinde oluşturun. Kök, hook'lar, kimlik doğrulama ve React test giriş noktaları, yayınlanan pakette istemci yönergesini korur. Sunucu tarafındaki kodlar `@omnitron-dev/netron-react/cache` alt yolunu doğrudan içe aktarabilir ve CommonJS tüketicileri de ESM tüketicileriyle aynı `@omnitron-dev/netron-protocol` dışa aktarımlarını (`TitanError`, `ErrorCode`, `isRetryableError`) çözümler.

`packages/netron-react/src/` kaynağından doğrulanmıştır (veri katmanı üç sorgu hook'unun tamamında eşdeğer özelliktedir; harici bir veri çekme bağımlılığı yoktur).

```bash
pnpm add @omnitron-dev/netron-react @omnitron-dev/netron-browser
```

`netron-browser`, `netron-react` paketinin doğrudan bağımlılığıdır (`AuthenticationClient` veya aktarım yardımcılarını doğrudan içe aktardığınızda her ikisini de açıkça kurmanız önerilir).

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

`new NetronReactClient(config)` ve `createNetronClient(config)` fabrika fonksiyonu aynı React istemcisini döndürür. Netron WebSocket dinleyicisine sahip bir uç nokta için `'websocket'` kullanın. Yalnızca React'a özgü `'auto'` varsayılanı sunucuda HTTP'yi başlatır. Tarayıcıda ise HTTP'yi başlatmadan önce WebSocket el sıkışmasını (handshake) tamamlaması gerekir. Bkz. [aktarım seçimi](./transports.md#react-transport-selection).

> Yapılandırma alan adları birebirdir: `gcTime` değil `cacheTime` kullanılır ve `retry` düz bir sayı **veya** bir `RetryConfig` nesnesi (`{ attempts, initialDelay?, maxDelay?, backoff?, retryCondition? }`) kabul eder — `maxAttempts` alanı yoktur. `defaults` ise `{ queryOptions: … }` şeklinde değil, düz bir nesnedir.

## Bir Bakışta Hook'lar {#hooks-at-a-glance}

| Hook | Biçim | Amaç |
| ---- | ---- | ---- |
| `useQuery` | bağımsız veya proxy | Bir servis metodundan önbellekli veri çekme |
| `useSensitiveQuery` | bağımsız | `pagehide`/gizleme/odak kaybı anında geri çekilen, SSR ve dehidrasyondan hariç tutulan ve geri yüklemeyi tekilleştiren ziyaret kapsamlı özel okuma |
| `useMutation` | bağımsız veya proxy | Önbellek geçersiz kılma + iyimser güncellemeler içeren mutasyon çağrısı |
| `useInfiniteQuery` | bağımsız | Sayfalandırılmış / imleç tabanlı sorgular |
| `useQueries` | bağımsız | Paralel sorgular — aynı anda birden fazla sorgu, isteğe bağlı `combine` |
| `useSubscription` | bağımsız | React durumuyla senkronize canlı olay aboneliği |
| `useService` | — | Metot başına `.call` / `.useQuery` / `.useMutation` sunan tipli servis proxy'si |
| `createServiceHook` | — | Bir servis adıyla önceden bağlanmış `useService` |

Ayrıca bağlam (context) hook'ları:

| Hook | Amaç |
| ---- | ---- |
| `useNetronClient` / `useNetronClientSafe` | Bağlamdan ham istemciye erişim |
| `useNetronConnection` | Reaktif bağlantı durumu |
| `useDefaults` | Sağlayıcı düzeyindeki varsayılanları okuma |
| `useHydration` | SSR hidrasyon durumu |

> **Proxy ve bağımsız kullanım.** `useService` proxy'si metot başına `.call`, `.useQuery` ve `.useMutation` sunar. `useInfiniteQuery`, `useQueries` ve `useSubscription` ise **bağımsız hook'lardır** — proxy üzerinde metot olarak bulunmazlar. Bunları doğrudan çağırın ve `queryKey` / `queryFn` (veya `event`) değerlerini kendiniz oluşturun.

## `useQuery` — Temel Veri Çekme Hook'u {#usequery--the-workhorse}

Tipli proxy üzerinden (önerilen — konumsal argümanlar dizisi geçin; seçeneklerde `queryKey`/`queryFn` belirtilmez çünkü bunları proxy sağlar):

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

Dönen sonuç (`QueryResult<T>`):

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

### Kabul Edilen Bir Okumayı Gözlemleme (`QueryRead`) {#observing-an-accepted-read}

`useQuery`, `useQueries`, `useInfiniteQuery` ve `useSensitiveQuery`, `QueryRead` (`{ lastReadRevision, isReadConfirmed }`) arayüzünü genişletir:

- `lastReadRevision`, `0` ile başlar ve tüm gözlemciler genelinde kabul edilen her önbellek okuması başına monotonik olarak bir kez artar (yükler veya zaman damgaları eşit olsa bile).
- `isReadConfirmed` yalnızca görüntülenen değer geçerli anahtar için kabul edilmiş bir okumadan geldiğinde `true` olur: arka plan yenilemesi sırasında ilk hataya kadar `true` kalır ve yeniden deneme geri çekilmesinde (`onBackoff`), yerel önbellek yazımlarında (`set`/`update`), `invalidate` çağrısında, hatalarda, seçim hatalarında, `initialData`/`placeholderData`/`keepPreviousData` kullanımında, hidrate edilmiş SSR anlık görüntülerinde veya geçersiz kılınmış bir sonsuz sorguya sayfa eklendiğinde anında temizlenir.
- **Pasif devre dışı gözlemciler (`QueryObserverOptions`):** `useQuery` ve `useQueries`, RPC işi göndermeden ortak bir anahtarı gözlemlemek için `queryFn` **olmadan** `{ queryKey, enabled: false }` kullanımına izin verir (`queryFn` olmadan yapılan `refetch()` çağrısı o anki işlenmiş anlık görüntüyü döndürür).

### Sorgu Seçenekleri {#query-options}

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

Yeniden denemeler varsayılan olarak 3 denemedir ve kesin üst sınır `MAX_RETRIES = 10` ile kısıtlanmıştır. Yeniden deneme şu durumlarda hemen durur: yeniden denenemez hatalarda (`QueryCapacityError` dahil `retryable === false`), iptal/durdurma hatalarında, kimlik doğrulama hatalarında veya yeniden denenemez HTTP durumlarında (`ErrorCode.TOO_EARLY` ve yeniden denenebilir kodlar hariç). Sunucu bir yeniden deneme penceresi (`retryAfterMs` veya `details.retryAfter`) döndürdüğünde `fetchWithRetry`, geri çekilme gecikmesi ile sunucu penceresinden büyük olanına uymak için `@omnitron-dev/netron-protocol` paketinden `retryDelayFloorMs(err)` fonksiyonunu kullanır ve gereken bekleme süresi `maxDelay` veya zamanlayıcı sınırını (`2_147_483_647` ms) aşarsa isteği hemen reddeder. Aralıklı yoklama, bağlanmış gözlemciler arasında `(cache, delay, queryKey)` başına tek bir `setInterval` paylaşır, `fetchStatus === 'fetching'` iken (kuyruğa alınmış okumalar ve yeniden deneme geri çekilme beklemeleri dahil) döngüleri atlar ve `refetchIntervalInBackground: true` ayarlanmadığı sürece gizli sekmelerde duraklatılır.

### Önbellek Anahtarı {#cache-key}

Proxy biçiminde anahtar `[service, method, ...args]` şeklindedir. Aynı sorguyu çağıran iki bileşen veriyi paylaşır; tek bir geçersiz kılma ikisini de yeniler. Bağımsız biçimde ise `queryKey` değerini doğrudan siz sağlarsınız.

### `keepPreviousData` {#keeppreviousdata}

`queryKey` değiştiğinde (sayfalama, filtreleme, seçim değiştirme), yükleme durumuna düşüp ekranı boşaltmak yerine yenisi yüklenirken önceki anahtarın verisini göstermeye devam eder. Taşınan bu render `isPreviousData: true` ile işaretlenir:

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

Yeni anahtar çözümlendiğinde `isPreviousData` tekrar `false` olur ve `previousDataRef`, `{ key, data, dataUpdatedAt }` üçlüsünü birbirine bağlayarak anahtar hatası, istemci değişikliği veya önbellekten silme durumunda bayat verinin hemen geri alınmasını sağlar. `useQuery`, `useInfiniteQuery` ve `useQueries` içinde sorgu bazında desteklenir. Hesap veya yetki sınırları geçilirken, yetkisiz bir görünüm yüklenirken önceki kimliğin anlık görüntüsünün gösterilmemesi için `keepPreviousData` seçeneğini devre dışı bırakın (bkz. [Önbellekleme — hesap ve yetki sınırları](./caching.md#account-and-permission-boundaries)).

## `useSensitiveQuery` — Ziyaret Kapsamlı Özel Okumalar {#usesensitivequery}

Gizli sekmeler, sayfa geçişleri veya erişim değişiklikleri boyunca bellekte kalmaması gereken kimlik bilgilerini, kurtarma kodlarını, cüzdan bakiyelerini veya diğer hassas kayıtları görüntülerken `useSensitiveQuery<TData, TError>(options: SensitiveQueryOptions<TData, TError>)` (`@omnitron-dev/netron-react` ve `@omnitron-dev/netron-react/hooks` üzerinden dışa aktarılır ve `@omnitron-dev/prism/netron` üzerinden `useNetronSensitiveQuery` olarak yeniden dışa aktarılır) kullanın:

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

`SensitiveQueryOptions`; `'queryKey' | 'queryFn' | 'enabled' | 'staleTime' | 'select' | 'onSuccess' | 'onError' | 'onSettled'` seçeneklerinin yanı sıra `isSessionActive?: () => boolean`, `clearOnWindowBlur?: boolean` (varsayılan `false`) ve `visitKey?: string | number` alanlarını kabul eder. Otomatik yeniden denemeler (`retry: false`), yoklama, `placeholderData`, `initialData`, `keepPreviousData`, `refetchOnWindowFocus` ve `refetchOnReconnect` kasıtlı olarak kapsam dışı bırakılmıştır:

- **SSR ve görünürlük bariyerleri:** SSR sırasında, devre dışıyken veya sekme gizli/odak dışındayken boşta (idle) durumunu döndürür (`QueryCache.dehydrate()` çıktısından otomatik olarak hariç tutulur). `pagehide`, gizli `visibilitychange` veya `blur` (`clearOnWindowBlur: true` olduğunda, `document.hasFocus()` üzerinden kaçırılan blur durumlarının zorunlu denetimi dahil) olaylarında `flushSync` aracılığıyla eşzamanlı olarak geri çekilir, özel önbellek girdilerini siler ve bekleyen okumaları durdurur. Bir `pagehide` bariyeri, `pageshow` gelene kadar gözlemcinin unmount edilmesi ve yeni ziyaretler boyunca kalıcı olur.
- **Ziyaret ve önbellek izolasyonu:** Girdileri ilke, nesil ve `visitKey` ile anahtarlanmış özel önbellek ad alanlarında saklar; aynı herkese açık `queryKey` değerine sahip sıradan `useQuery` girdilerinden izole edilir ve ayrılan bir okuyucudan bağlanma sırasında asla beslenmez. Herkese açık `remove`, `invalidate`, `cancelAll` ve 401/403 iptalleri, söz konusu herkese açık `queryKey` ile eşleşen tüm etkin hassas varyantlara yine de ulaşır.
- **Tekilleştirilmiş geri yükleme ve `refetch()`:** `pageshow` / görünür / odak yoluyla geri dönüldüğünde `staleTime` değerinden bağımsız olarak önbellek, ilke, ziyaret ve anahtar başına tek bir paylaşımlı yeni okuma tetiklenir. `refetch()` çağrısı, paylaşan tüm gözlemcilerde mevcut özel sonucu eşzamanlı olarak geri çeker ve yeniden çekmeden önce önceki tüm okumaları durdurur (başarısız bir yenileme `data` değerini `undefined` olarak temizler). Son unmount işleminde tamamlanmış sonuçların süresi hemen dolar; devam eden okumalar ise React StrictMode yeniden bağlantısı için bir microtask boyunca tutulur.

## `useMutation` — Yazma İşlemleri İçin {#usemutation--for-writes}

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
| `mutate(variables)` | Ateşle-ve-unut mutasyon |
| `mutateAsync(variables)` | Sonucu içeren bir `Promise` döndürür |
| `isLoading` | Şu anda çalışıyor (**`isPending` değil**) |
| `isIdle` / `isSuccess` / `isError` | Durum bayrakları |
| `status` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `data` / `error` / `variables` | Sonuç, hata, son değişkenler |
| `context` | `onMutate` tarafından döndürülen değer |
| `reset()` | Durumu tekrar boşta (idle) haline sıfırlar |

Seçenekler: `mutationFn` (yalnızca bağımsız kullanımda), `mutationKey`, `onMutate`, `onSuccess(data, variables, context)`, `onError(error, variables, context)`, `onSettled(data, error, variables, context)`, `retry`, `retryDelay` ve `invalidateQueries: QueryKey[]` (başarı durumunda geçersiz kılınır).

### İyimser Güncellemeler (Optimistic Updates) {#optimistic-updates}

Önbelleğe doğrudan okumalar/yazımlar (`get` / `set`) için `client.getQueryCache()` üzerinden ulaşılır ve istemcinin kendisi `*Queries` yardımcılarını (`cancelQueries`, `invalidateQueries`) sunar:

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

`useSubscription`, **bağımsız, olay tabanlı (event-based)** bir hook'tur (servis proxy'si üzerindeki bir metot değildir). İlk bağlantıda ve yeniden bağlanmada yerel Netron iletişim görevlerini (`CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, gelen `CORE_TASK_EMIT`) kullanır; hem `<NetronProvider>` (`backend` parametresini geçmeyin) hem de `<MultiBackendProvider>` (bir WebSocket backend adını belirten `backend` parametresini geçin) altında çalışır ve sunucu `emit` argümanlarını bir tuple olarak iletir:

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

`SubscriptionResult`: `data` (en son öğe), `history` (alınan öğeler, en fazla 100 ile sınırlı), `isConnected`, `isSubscribed`, `status` (`SubscriptionStatus`: `'idle' | 'disconnected' | 'pending' | 'accepted' | 'refused' | 'unconfirmed'`), `generation` (bağlantı başına monoton artan sayaç), `gap` (kaçırılan olay sayacı), `error`, `unsubscribe()`, `resubscribe()`, `clearHistory()`. Seçenekler: `event` (zorunlu), `backend` (`MultiBackendProvider` altında zorunlu, `NetronProvider` altında yasak), `filter`, `transform`, `buffer` (`{ size, timeout, strategy }`), `enabled`, `onData`, `onGap(reason: SubscriptionGap)`, `onError`, `onConnect`, `onDisconnect`.

`isSubscribed` ve `onConnect`, **yalnızca `accepted` bir sunucu yanıtından sonra** (`null`/`undefined` veya `{ success: true }`) tetiklenir: uzak taraftan gelen olumsuz bir yanıt `status: 'refused'` değerini ayarlarken, bir taşıma/zaman aşımı hatası veya geçersiz yük (payload) `'unconfirmed'` değerini ayarlar. `resubscribe()` çağrısı, reddedilmiş (`refused`) veya doğrulanmamış (`unconfirmed`) bir aboneliği isteğe bağlı olarak yeniden dener; abonelikten çıkmak ise arabelleğe alınmış hook güncellemelerini iptal eder. Yedek HTTP yoklamasını (polling) askıya almadan önce geçerli backend, olay, erişim kapsamı, `generation` ve `gap` için yetkili (authoritative) bir okuma işlemini tamamlayın.

## `useInfiniteQuery` — sayfalama {#useinfinitequery--pagination}

Bağımsız hook. `queryKey`, tiplenmiş `pageParam` parametresini alan bir `queryFn`, `getNextPageParam` ve `initialPageParam` değerlerini sağlayın:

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

`InfiniteQueryResult`: `data` (`{ pages, pageParams }`), `fetchNextPage()` / `fetchPreviousPage()`, `hasNextPage` / `hasPreviousPage`, `isFetching` / `isFetchingNextPage` / `isFetchingPreviousPage`, `status`, `isLoading` / `isError` / `isSuccess`, `isPreviousData`, `lastReadRevision`, `isReadConfirmed`, `refetch()`. Seçenekler ayrıca `getPreviousPageParam`, `staleTime`, `cacheTime`, `enabled`, `retry`, `onSuccess(data)` / `onError` ile birlikte `suspense`, `useErrorBoundary` ve `keepPreviousData` (`useQuery` ile aynı anlambilime sahip) parametrelerini de kabul eder.

> Sonsuz sorgu tipleri (`InfiniteQueryOptions`, `InfiniteQueryResult`, `InfiniteData`, `InfiniteQueryFunctionContext`) paket kökünden dışa aktarılır.

## `useQueries` — paralel okumalar {#usequeries--parallel-reads}

Bağımsız hook. Her girdi bir `{ service, method, args }` biçimi değil, **tam bir sorgu yapılandırmasıdır** (`queryKey` + `queryFn` ve sorgu başına tüm seçenekler). İsteğe bağlı `combine` fonksiyonu sonuçları özel bir değere indirger:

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

Her girdi bir `QueryObserverResult<T>` nesnesidir (`isPreviousData`, `lastReadRevision` ve `isReadConfirmed` dahil olmak üzere `QueryResult` ile aynı yapıdadır ve `queryFn` olmadan pasif `{ queryKey, enabled: false }` girdilerini kabul eder); tüm sorgular paralel olarak tetiklenir. `suspense`, `useErrorBoundary` ve `keepPreviousData` seçenekleri **sorgu başına** uygulanır.

## Suspense + hata sınırları {#suspense--error-boundaries}

Ayrı bir `useSuspenseQuery` hook'u **yoktur**. Suspense, mevcut hook'lar üzerinde bir **seçenektir** — `suspense: true` ayarı, veri çözümlenene kadar en yakın `<Suspense>` sınırının yedek arayüzünü (fallback) göstermesi için devam eden getirme işlemini (fetch) fırlatır:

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

`useErrorBoundary`, bir sorgu hatasını `error` içinde döndürmek yerine en yakın React hata sınırına (error boundary) yeniden fırlatır. Seçici yükseltme için bir boolean veya `(error) => boolean` biçiminde bir doğrulama fonksiyonu (predicate) alır:

```tsx
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

useQuery({
  queryKey: ['report', id],
  queryFn:  () => client.invoke('reports', 'get', [id]),
  useErrorBoundary: (err) => (errorStatus(err) ?? err.httpStatus ?? 0) >= 500, // escalate only server errors
});
```

Hem `suspense` hem de `useErrorBoundary`; `useQuery`, `useInfiniteQuery` üzerinde ve `useQueries` içinde sorgu başına desteklenir. (`suspense` açık olduğunda, sorgu hataları otomatik olarak hata sınırına yükseltilir.)

## `useService` — tiplenmiş proxy {#useservice--typed-proxy}

Önerilen giriş noktasıdır. Her metodun `.call`, `.useQuery` ve `.useMutation` özelliklerini sunduğu bir proxy döndürür:

```tsx
const users = useService<UserService>('users');

await users.getUser.call(id);                 // direct promise
users.getUser.useQuery([id]);                 // cached query hook
users.invite.useMutation({ onSuccess: ... }); // mutation hook
```

Tipler içe aktarılan arayüzden (interface) akar — şema senkronizasyonu, kod üretimi (codegen) veya veri yapısı kayması yoktur. (`useInfiniteQuery`, `useQueries` ve `useSubscription` bağımsızdır — ilgili bölümlere bakın.)

### Özel servis hook'u {#custom-service-hook}

```tsx
import { createServiceHook } from '@omnitron-dev/netron-react';

export const useUsers = createServiceHook<UserService>('users');

function Component() {
  const users = useUsers();
  const { data } = users.getUser.useQuery([id]);
}
```

`createServiceHook(name, defaultOptions?)`, `useService` hook'unun bir servis adıyla körilenmiş (curried) halidir — birçok bileşen aynı servisi çağırdığında kullanışlıdır.

## Kimlik doğrulama {#authentication}

`@omnitron-dev/netron-react/auth`, bir kimlik doğrulama bağlamı (auth context) ve rota koruyucuları (route guards) sağlar. Giden RPC çağrılarının oturum belirtecini (session token) taşıması ve `NetronReactClient` istemcisinin oturum açma, oturum kapatma veya hesap değişimlerinde önbelleğe alınmış sorguları temizlemesi için **tek** bir paylaşılan `AuthenticationClient` oluşturun ve bunu hem `NetronReactClient({ auth: { client: auth } })` içine hem de `<AuthProvider client={auth} ...>` bileşenine geçirin (paylaşılan bir `client` olmadan `config={...}` geçmek `AuthProvider` bileşenini `NetronReactClient` istemcisinden izole eder):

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

`useAuth()`, `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` nesnesini döndürür. (`useUser`, `useIsAuthenticated` ve `useAuthRequired` kolaylık seçicileridir.) `AuthProvider`, `AuthenticationClient` tarafından yayılan `cross-tab-sync` olaylarını dinler ve `user.roles` ile `user.permissions` alanlarını doğrudan `AuthContext.roles` / `permissions` üzerinden çıkarır.

### Koruyucular {#guards}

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

## Çoklu backend desteği {#multi-backend-support}

Uygulama birden fazla Netron sunucusuyla konuştuğunda — örneğin biri kimlik, biri medya, biri analitik için — `createMultiBackendClient` (**netron-browser** paketinden) + `MultiBackendProvider` kullanın:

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

`MultiBackendClientOptions` ayrıca `defaultBackend` ve tüm backend'lere uygulanan bir `shared` bloğu (zaman aşımı / üstbilgiler / kimlik doğrulama) kabul eder; `routing` ise `patterns` ve açık `services` eşlemelerini destekler.

### Backend farkındalıklı hook'lar {#backend-aware-hooks}

| Hook | Amaç |
| ---- | ---- |
| `useBackend(name)` | Ada göre tiplenmiş backend istemcisini alır |
| `useBackendConnectionState(name)` | Backend başına bağlantı durumu |
| `useBackendService(backend, service)` | Belirli bir backend'den tiplenmiş servis alır |
| `useBackendQuery(backend, query)` | Belirli bir backend'e karşı sorgu çalıştırır |
| `useBackendMutation(backend, mutation)` | Belirli bir backend'e karşı mutasyon çalıştırır |
| `useAllBackendsConnected()` | Yalnızca tüm backend'ler bağlıysa `true` döner |
| `useAnyBackendConnected()` | En az biri bağlıysa `true` döner |

### Backend farkındalıklı bileşenler {#backend-aware-components}

Tek bir adlandırılmış backend, zorunlu backend grubu ve yük devretme (failover) çifti içeren çalışan bir örnek için [bağlantı farkındalıklı işleme (connection-aware rendering)](./multi-backend.md#connection-aware-rendering) bölümüne bakın.

## Bağlantı farkındalıklı işleme (tek backend) {#connection-aware-rendering-single-backend}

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

**İstemci**, genel kapsamlı önbellek işlemlerini sunar; `QueryCache` ise (`client.getQueryCache()` üzerinden) anahtar bazlı okuma/yazma işlemlerini sunar.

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
| `invalidateQueries(filters?)` | Eşleşen sorguları bayat (stale) olarak işaretler; abone olan bileşenler yeniden getirir |
| `removeQueries(filters?)` | Eşleşen sorguları önbellekten siler |
| `cancelQueries(filters?)` | Devam eden eşleşen sorguları iptal eder |
| `prefetchQuery(queryKey, (signal) => ..., { staleTime? })` | Render etmeden önbelleği ısıtır (devam edenlerle tekilleştirir; okuma kuyruğu doluysa atlar) |
| `resetQueryScope()` / `getQueryScopeRevision()` | Sorgu ve mutasyon önbelleklerini temizler ve kapsam revizyonunu artırır; böylece `<NetronProvider>` yeniden bağlantı kurmadan gözlemcileri yeniden bağlar |
| `clear()` | Her şeyi temizler |
| `getQueryCache()` / `getMutationCache()` | Altta yatan önbellekler (`getQueryCache().getReadStats()` toplu okuma kabul sayaçlarını döndürür) |
| `getQueryData(queryKey)` / `setQueryData(queryKey, updater)` | Önbellekteki veriyi doğrudan okur veya işlevsel olarak günceller (`'queryUpdated'` yayar) |
| `getQueryState(queryKey)` | Bir sorgunun tam durumunu okur |
| `dehydrate()` / `hydrate(state)` | SSR (aşağıya bakın) |

`QueryCache` metotları (`onMutate` içinde doğrudan okumalar/yazmalar için):

| Metot | Etki |
| ----- | ---- |
| `get(queryKey)` | Abone olmadan önbellekteki veriyi okur |
| `set(queryKey, data, staleTime?)` | Önbelleğe yazar |
| `invalidate(queryKey)` | Tek bir anahtarı bayat olarak işaretler |
| `remove(queryKey)` | Tek bir anahtarı siler |
| `findAll(filters?)` | Eşleşen sorguları listeler |
| `cancelAll(filters?)` | Eşleşen devam eden sorguları iptal eder |
| `subscribe(queryKey, observer, cacheTime?)` | Düşük seviyeli değişiklik aboneliği |

Filtreler bir `QueryFilters` nesnesidir (`{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`) — yalın bir anahtar dizisi **değildir**. Kısmi anahtar eşleştirmesi varsayılandır:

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

SSR modu için istemci yapılandırmasında `ssr: { enabled: true, dehydrateTimeout? }` ayarını yapın. `useHydration()`, ilk render sırasında hidrasyon uyuşmazlığından kaçınması gereken bileşenler için hidrasyon bayrağını sunar. `<NetronProvider>` ayrıca, bir kimlik doğrulama veya kapsam sıfırlamasından sonra bayat SSR verilerinin uygulanmaması için `dehydratedState` hidrasyonunu ilk render ile effect çalıştırılması arasında meydana gelen sorgu kapsamı değişikliklerine karşı korur.

## Durum yönetimi {#state-management}

`netron-react` genel amaçlı bir durum kütüphanesi **sunmaz**. (Daha önceki dışa aktarılmamış `state/` atom modülü kaldırılmıştır — artık `@omnitron-dev/netron-react/state` alt yolu yoktur.) Yerel UI durumu için React'ın kendi ilkellerini kullanın; uygulama düzeyindeki depolar (stores) için `@omnitron-dev/prism/state` altındaki Prism'in `createPrismStore` / `createPersistedStore` araçlarını tercih edin (sürüm farkındalıklı kalıcılık). Sunucu durumu ayrı bir depoya değil, sorgu önbelleğine aittir.

## Geliştirici araçları {#devtools}

```tsx
import { NetronDevtools } from '@omnitron-dev/netron-react/devtools';
```

> **İskeleti oluşturuldu, henüz arayüz çizmiyor.** `NetronDevtools` şu anda `null` döndüren bir yer tutucudur (tam panel uygulaması beklemededir). `/devtools` alt yolu ayrıca günlükleme (logging) yardımcılarını (`setLogger`, `getLogger`, `setLogLevel`, `log`) ve `DevToolsConfig` tipini dışa aktarır. Henüz görsel bir geliştirici araçları paneline güvenmeyin.

## Test etme {#testing}

`@omnitron-dev/netron-react/test` bellek içi bir test sağlayıcısı + mock yardımcıları sunar (gerçek WebSocket / fetch olmadan):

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

`TestNetronProvider`, `testConfig` (bununla bir istemci oluşturur) veya `createTestClient` ile kendinizin oluşturduğu bir `client` alır — bir `services` prop'u yoktur. Mock'lar `service.method` çiftine göre eşleştirilir ve **statik** bir `response` ya da fırlatılan bir `error` ile yanıt verir; `delay` mock başına ayarlanır, `defaultDelay` ise varsayılan değerdir. Çağrı başına fonksiyon biçimi yoktur; dolayısıyla yanıtı argümanlara bağlı olması gereken bir mock buraya değil, elle oluşturulmuş bir istemciye aittir.

`createMockService<T>(implementations)` ayrı bir araçtır ve **tek** bir argüman alır — dinamik olabilen metot uygulamalarını içeren nesne. Bir servis örneğinin beklendiği yere enjekte edilmek üzere düz bir stub nesnesi döndürür; sağlayıcıya herhangi bir şey kaydetmez.

Hook'lar için `createWrapper(client?, testConfig?)`, aynı sağlayıcıyı saran bir `renderHook` sarmalayıcısı (wrapper) döndürür.

Ayrıca dışa aktarılanlar: `createTestClient`, sorgu yardımcıları `waitForQuery` / `createQueryKey`, doğrulama (assertion) yardımcıları `expectLoading` / `expectSuccess` / `expectError` ve zamanlayıcı yardımcıları `advanceTimersAndFlush` / `nextTick`.

## Alt Yollar {#subpaths}

Paket tam olarak şu giriş noktalarını dışa aktarır:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-react` | Kök — istemci, sağlayıcı, tüm hook'lar (`useSensitiveQuery`, `SensitiveQueryOptions`), `QueryRead`, `QueryObserverOptions`, `SubscriptionStatus`, `SubscriptionGap`, `SubscriptionObserver`, `SubscriptionReading`, önbellek sınıfları (`QueryCapacityError`, `QueryLimits`), çoklu backend, bağlam (context) hook'ları |
| `@omnitron-dev/netron-react/hooks` | Tek başına hook'lar (`useQuery`, `useSensitiveQuery`, `useMutation`, …) |
| `@omnitron-dev/netron-react/cache` | `QueryCache`, `MutationCache`, `SubscriptionManager`, `QueryCapacityError`, `QueryLimits`, anahtar yardımcı araçları |
| `@omnitron-dev/netron-react/auth` | `AuthProvider`, `useAuth`, korumalar (`AuthGuard`, `GuestGuard`, `RoleGuard`, `PermissionGuard`, `Show`, `Hide`) |
| `@omnitron-dev/netron-react/devtools` | `NetronDevtools` (yer tutucu) + günlükleme yardımcıları |
| `@omnitron-dev/netron-react/test` | `TestNetronProvider`, `createMockService`, test yardımcı araçları |

`NetronReactClient`, `MultiBackendProvider`, çoklu backend
hook'ları ve `useService` tümüyle **kök** giriş noktasında yer alır —
`/core`, `/service`, `/multi-backend` veya `/state` alt yolu yoktur.

## En İyi Uygulamalar {#best-practices}

- **Ham `useQuery` yerine `useService` tercih edin.** Tipler
  arayüzden akar; yeniden düzenlemeler (refactor) güvenlidir.
- **Backend başına bir istemci kullanın.** Uzun ömürlü tekil nesneler
  (singleton) olarak ele alın — render sırasında yeniden oluşturmak
  önbelleğin sıfırlanmasına ve bağlantının kesilmesine yol açar.
- **Mümkün olan en geniş anlamlı filtreyle geçersiz kılın.** Birden fazla
  görünümü etkileyen mutasyonlar, en geniş ortak önekte
  `invalidateQueries({ queryKey })` çağırmalıdır.
- **Alt dilimleri ayıklamak için `select` kullanın.** `data` içeriğinin
  yalnızca bir bölümü değiştiğinde yeniden render sayısını azaltır.
- **Sayfalama/filtreleme için `keepPreviousData`** kullanın; böylece
  anahtarlar arasında geçiş yapılırken arayüz bir anlığına boş görünmez.
- **Hızlı geri bildirim için iyimser güncellemeler (optimistic updates)**
  uygulayın; `onError` içinde geri alın; `onSettled` içinde geçersiz kılın.
- **Koşullu sorgular için `enabled: false`** kullanın — bileşenden erken
  dönüş yapmaktan daha iyidir (önbelleği ve hook sırasını korur).

## Kaçınılması Gereken Kalıplar {#anti-patterns}

- **`useQuery` çağrısını döngü veya koşullu blokların içinde yapmak.**
  React hook kurallarına aykırıdır — dinamik bir küme için `useQueries` kullanın.
- **Sorgu sonuçlarını bileşen durumunda (state) saklamak.** Önbellek
  paylaşımını boşa çıkarır; bunun yerine önbellekten okuyun.
- **`useSuspenseQuery` hook'u aramak.** Böyle bir hook yoktur —
  `useQuery` çağrısına `suspense: true` geçirin.
- **`invalidateQueries` metoduna doğrudan anahtar dizisi geçirmek.** Bir
  `QueryFilters` nesnesi bekler: `{ queryKey: [...] }`.
- **Sağlayıcı yeniden denemesi üzerine özel yeniden deneme eklemek.**
  Çift katmanlı yeniden denemeler hata yükünü artırır.
- **`<MultiBackendProvider>` bileşenini her rota (route) için ayrı ayrı
  bağlamak.** Uygulama düzeyinde bir durumdur — kök bileşende bir kez bağlayın.
- **Sunucu olay yayınlarken `useSubscription` yerine yoklama (polling)
  kullanmak.** Abonelikler daha az maliyetli ve daha hızlı tepki verir.

## Ayrıca Bakınız {#see-also}

- [netron-browser](./browser.md) — altta yatan aktarım katmanı
- [Önbellekleme](./caching.md) — önbellek iç yapısı ve geçersiz kılma
- [SSR](./ssr.md) — sunucu tarafı render ve hydration
- [Test](./testing.md) — test sağlayıcısı ve mock nesneleri
- [Çoklu Backend](./multi-backend.md) — çoklu sunucu yönlendirmesi
- [Prism](../prism/index.md) — bu hook'larla birlikte çalışan arayüz bileşenleri
- [Frontend genel bakışı](../overview.md) — üç paketli mimari görünüm
