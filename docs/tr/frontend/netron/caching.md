---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate ve etiket tabanlı geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "a9a7d139dab3f450"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı HTTP arayüzü** (`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise bunun üzerine React uyumlu aboneliklerle bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışı HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket tabanlı geçersiz kılma semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden edinilen bir serviste çağrı başına isteğe bağlıdır (`.cache(...)`). Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** — `http.caching` / `http.cacheTTL` seçenekleri şu anda etkisizdir.

## netron-react QueryCache {#netron-react-querycache}

Her `useQuery` / `useService(...).x.useQuery` tarafından otomatik olarak kullanılır:

```tsx
const { data, isLoading, isStale } = users.getUser.useQuery([userId], {
  staleTime:    30_000,
  cacheTime:    5 * 60_000,
  refetchOnWindowFocus:  true,
  refetchOnReconnect:    true,
  refetchInterval:       60_000,
});
```

| Seçenek | Varsayılan | Anlamı |
| ------- | ---------- | ------ |
| `staleTime` | `0` | Veri N ms boyunca taze kalır; tazeyken abonelikte yeniden getirme yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan N ms sonra önbellekten silinir |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen bağlandığında yeniden getirir |
| `refetchOnWindowFocus` | `true` | Sekme yeniden odaklandığında yeniden getirir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getirir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme |
| `enabled` | `true` | `false` olduğunda sorguyu atlar |
| `placeholderData` | — | İlk getirmeden önceki başlangıç değeri |
| `select` | — | Abonelik başına `data` değerini dönüştürür |

### Önbellek anahtarı {#cache-key}

`[service, method, args]` dizisinden üretilir:

```typescript
// All these are the same cache key:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_42']);

// These are different keys:
users.getUser.useQuery(['u_42']);
users.getUser.useQuery(['u_43']);
```

Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}` eşleşir. Düşük seviyeli anahtar eşleştirme ve toplu güncelleme yardımcıları (`hashQueryKey`, `matchQueryKey`, `matchQueryFilters`, `batchUpdates`, `deepEqual`, `calculateRetryDelay`, `createAbortSignal`) doğrudan `@omnitron-dev/netron-react/cache` üzerinden de içe aktarılabilir.

### Programatik önbellek erişimi {#programmatic-cache-access}

```tsx
import { useNetronClient } from '@omnitron-dev/netron-react';

function CacheManager() {
  const client = useNetronClient();
  const cache  = client.getQueryCache();

  return (
    <>
      <Button onClick={() => client.invalidateQueries({ queryKey: ['users'] })}>
        Refresh all users queries
      </Button>
      <Button onClick={() => client.removeQueries({ queryKey: ['users', 'getUser', 'u_42'] })}>
        Drop one specific
      </Button>
      <Button onClick={() => cache.set(['users', 'getUser', 'u_42'], updatedUser)}>
        Patch cached value
      </Button>
      <Button onClick={() => client.clear()}>
        Nuke everything
      </Button>
    </>
  );
}
```

TanStack tarzı filtre yöntemleri **istemci** üzerinde; düşük seviyeli okuma/yazma yöntemleri ise **QueryCache** (`client.getQueryCache()`) üzerinde yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi okur |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yazar ve bu anahtar için devam eden okumaları geçersiz kılar |
| `getQueryCache().setError(key, error)` | önbellek | Sorgu girdisine açık bir hata durumu kaydeder |
| `invalidateQueries(filters)` | istemci | Önbellekteki değerleri görünür tutarken eşleşen normal ve sonsuz (infinite) sorguları bayat (stale) olarak işaretler; aktif aboneler yeniden getirir (sonsuz sorgular tutulan sayfaları sırayla yeniler ve birlikte işler) |
| `removeQueries(filters)` | istemci | Önbellekten kaldırır |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal eder |
| `prefetchQuery(key, fetcher)` | istemci | Render etmeden önbelleği ısıtır |
| `clear()` | istemci | Her şeyi temizler |

Doğrudan yazma işlemleri (`set`) ve geçersiz kılma işlemleri, devam eden okumaları geçersiz kılar ve iptal sinyali gönderir; böylece önceki bir isteğe ait geç gelen bir yanıt daha yeni durumu ezemez. Normal sorgular ve sonsuz sorgular ayrı önbellek girdileri tutar, ancak istemci filtre yöntemleri (`invalidateQueries`, `removeQueries`, `cancelQueries`) her ikisini de aynı `QueryFilters` ile eşleştirir.

### Hesap ve izin sınırları {#account-and-permission-boundaries}

Aktarım katmanı (transport) tüm belirteç yenileme işlemlerini tamamladıktan sonra nihai bir `401` veya `403` yanıtı, tam olarak o sorgu anahtarı için hem normal hem de sonsuz girdileri (tutulan sayfalar ve imleçler dahil) temizler ve `keepPreviousData` aracılığıyla gösterilen kopyaları kaldırır. Geçici bir kesinti son başarılı yanıtı görünür bırakabilirken, erişim bir kez reddedildikten sonra sonraki bir kesinti sonucu boş tutar.

Sunucu bir sonraki okumadan önce erişimin iptal edildiğine dair bir olay gönderdiğinde, etkilenen anahtarı hemen işaretleyin:

```typescript
const key = ['documents', workspaceId, documentId] as const;
client.getQueryCache().setError(key, Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
```

`setError`, geç gelen bir yanıtın önbelleği yeniden doldurmaması için bu anahtara ait bekleyen okumaları iptal eder ve gözlemciler (observers), sonraki bir başarılı okuma veya açık yazma işlemine kadar ret durumu önbellekteyken `initialData` ve `placeholderData` değerlerini yok sayar.

Mevcut bir aktarım katmanında kimlik doğrulama bilgilerini değiştirmek yine de `QueryCache`'i otomatik olarak bölümlemez. Kullanıcı değiştirildikten veya erişim iptal edildikten sonra bir hesaba ya da role ait önbellekteki okumaların görünmesini önlemek için:

- Önbelleğe alınmış görünümler bir kimlik değişikliğini atlatabiliyorsa, sorgu anahtarına etkin hesabı veya izin kapsamını dahil edin.
- Çalışma alanı veya yetkilendirme sınırları arasında `keepPreviousData` seçeneğini devre dışı bırakın.
- Oturum kapatma veya hesap değiştirme sırasında `client.clear()` çağırın, yeni bir `NetronReactClient` oluşturun ya da `NetronProvider` / `MultiBackendProvider` bileşenini yeni bir React `key` değeriyle yeniden bağlayın.

Önbelleğe alınmış bir değeri fonksiyonel olarak yamamak için okuyup ardından yazın:

```tsx
const prev = cache.get(['users', 'getUser', 'u_42']);
cache.set(['users', 'getUser', 'u_42'], { ...prev, ...patch });
```

### Filtre kalıpları {#filter-patterns}

İstemcinin filtre yöntemleri bir `QueryFilters` nesnesi alır — `{ queryKey?, exact?, status?, stale?, fetching?, predicate? }`. `queryKey` varsayılan olarak önek (prefix) eşleşmesi yapar; tam eşleşme için `exact: true` ekleyin.

```tsx
client.invalidateQueries({ queryKey: ['users'] });                  // every users.* query
client.invalidateQueries({ queryKey: ['users', 'getUser'] });       // every getUser
client.invalidateQueries({ queryKey: ['users', 'getUser', 'u_42'], exact: true }); // one specific
client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'users' && q.state.dataUpdatedAt < Date.now() - 60_000 });
```

Fonksiyonel `predicate` biçimi; yaşa, duruma veya herhangi bir özel koşula göre geçersiz kılma yapmanızı sağlar.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Bileşen bağlandığındaki akış:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Sonuç nesnesinde `isStale` dışa aktarılır — bileşenler stale-while-revalidate çalışırken ince bir "yenileniyor" göstergesi gösterebilir.

## İyimser güncellemeler {#optimistic-updates}

```tsx
const updateProfile = users.updateProfile.useMutation({
  onMutate: async (newProfile) => {
    // 1. Cancel any in-flight queries that would clobber the optimistic update
    client.cancelQueries({ queryKey: ['users', 'getUser', userId] });

    // 2. Snapshot the previous value
    const previous = cache.get(['users', 'getUser', userId]);

    // 3. Optimistically update
    cache.set(['users', 'getUser', userId], {
      ...previous,
      ...newProfile,
    });

    // 4. Return context for rollback
    return { previous };
  },
  onError: (err, _newProfile, context) => {
    // Rollback to snapshot
    if (context?.previous) {
      cache.set(['users', 'getUser', userId], context.previous);
    }
  },
  onSettled: () => {
    // Always re-fetch authoritative state
    client.invalidateQueries({ queryKey: ['users', 'getUser', userId] });
  },
});
```

Kalıp:
1. Devam eden getirmelerle yarış durumunu önlemek için **iptal edin (Cancel)**.
2. Geri alma için **anlık görüntü alın (Snapshot)**.
3. Anında arayüz geri bildirimi için **iyimser yazma yapın (Optimistic write)**.
4. **Hata durumunda geri alın (Rollback on error)** — anlık görüntüyü geri yükleyin.
5. **Tamamlandığında geçersiz kılın (Invalidate on settled)** — sunucu gerçeğiyle yeniden senkronize olun.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışı HTTP istemcileri için peer'a bir `HttpCacheManager` bağlayın ve çağrıları akıcı `.cache({ tags })` üzerinden etiketleyin:

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Tag a cached call with arbitrary labels:
await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.getUser('u_42');

// Later, when user u_42 changes — invalidate by tag.
// (The array form of invalidate() matches tags; a bare string
// matches cache keys, so pass tags as an array.)
cache.invalidate(['user:u_42']);

// Or all pro-tier cached data:
cache.invalidate(['tier:pro']);
```

Etiketler isteğe bağlı dizelerdir — tipik kalıplar:

- `user:<id>` — tek bir kullanıcının sorgularını geçersiz kılar
- `tenant:<id>` — tek bir kiracının (tenant) sorgularını geçersiz kılar
- `entity:<type>` — tek bir koleksiyonu geçersiz kılar
- `feature:<flag>` — bir özellik bayrağı değiştiğinde geçersiz kılar

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; bunlardan herhangi birini geçersiz kılmak girdiyi siler. `cache.invalidate()` ayrıca kalıp tabanlı geçersiz kılma için bir anahtar `RegExp` ifadesi veya `'prefix*'` dizesi de kabul eder.

## Ön yükleme {#prefetching}

```tsx
import { useNetronClient, useService } from '@omnitron-dev/netron-react';

function ProjectLink({ id }: { id: string }) {
  const client   = useNetronClient();
  const projects = useService<ProjectService>('projects');
  return (
    <Link
      to={`/projects/${id}`}
      onMouseEnter={() => {
        client.prefetchQuery(
          ['projects', 'getProject', id],
          () => projects.getProject.call(id),
        );
      }}
    >
      {name}
    </Link>
  );
}
```

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verilerini önceden getirerek gidilecek sayfanın anında render edilmesini sağlayın.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager` isabet/iskalama (hit/miss) istatistiklerini sunar:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'in QueryCache API'si üst düzeyde bilinçli olarak TanStack Query ile uyumludur — React Query kullandıysanız zihinsel model doğrudan aktarılır. Farklar şunlardır:

- Önbellek anahtarı serbest biçimli değil `[service, method, args]` şeklindedir.
- Ham `fetch` yerine netron-browser tarafından desteklenir.
- `useService` / `useQuery` hook'ları üzerinden abone olur; aynı biçime sahiptir.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 sn** kullanın — gereksiz yeniden getirmeleri önler.
- Panolar ve yönetim arayüzleri için **`refetchOnWindowFocus: true`** kullanın — sekmeye dönüldükten sonra veriyi taze tutar.
- Hızlı geri bildirim gerektiren mutasyonlar için **iyimser güncellemeler** kullanın — ancak sunucu gerçeğiyle yakınsamak için tamamlandığında her zaman geçersiz kılın.
- Mutasyonlardan sonra **anlamlı en geniş anahtarla geçersiz kılın** — bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` + `count` + `getUser` çağrılarını da kapsar.
- **React dışı istemciler için etiketleri kullanın** — anahtar kalıplarına göre akıl yürütmesi daha kolaydır.
- **Değişiklik yapan çağrıları önbelleğe almayın.** `delete` / `update` çağrıları hiçbir zaman önbellekten okumamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `staleTime: 0`.** Önbelleklemenin amacını boşa çıkarır; her bağlanmada yeniden getirir.
- **`cacheTime: Infinity`.** Önbellek sınırsız büyür; sayfa yenilendikten sonraki ilk çağrı zaten soğuktur.
- **Birden fazla bileşenden manuel önbellek yazmaları.** Geçersiz kılma kullanın; manuel yazmalar zamanla tutarsızlaşır.
- **Sayfaya duyarlı anahtarlar olmadan sayfalanmış listeleri önbelleğe alma.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılma.** Debounce uygulayın veya `onBlur` olayına taşıyın.

## Ayrıca bkz. {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
