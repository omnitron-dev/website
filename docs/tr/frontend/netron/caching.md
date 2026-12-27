---
sidebar_position: 6
id: "tr/frontend/netron/caching"
slug: "/tr/docs/frontend/netron/caching"
title: "Önbellekleme"
description: "LRU önbelleği, stale-while-revalidate ve etiket tabanlı geçersiz kılma."
locale: "tr"
canonicalId: "frontend/netron/caching"
canonicalSha256: "f693e04b7bcd3f4d"
---

# Önbellekleme {#caching}

netron-browser, HTTP yanıtlarını **akıcı (fluent) HTTP arayüzü** (`HttpCacheManager`) üzerinden önbelleğe alır; netron-react ise bunun üzerine React farkındalığına sahip aboneliklerle bir sorgu önbelleği katmanı ekler.

## İki önbellek katmanı {#two-cache-layers}

| Katman | Ne zaman kullanılır |
| ------ | ------------------- |
| **netron-browser akıcı önbelleği** (`HttpCacheManager`) | Vanilla JS / web worker'lar / React dışındaki HTTP istemcileri |
| **netron-react QueryCache** | React uygulamaları — `useQuery` tarafından kullanılır |

Her ikisi de aynı TTL / stale-while-revalidate / etiket geçersiz kılma (tag invalidation) semantiğini paylaşır. Birini seçin — çift önbellekleme yapmayın.

> Akıcı önbellek, `peer.queryFluentInterface(...)` üzerinden edinilen bir serviste çağrı bazında isteğe bağlıdır (`.cache(...)`). Temel `createClient()` / `HttpClient` yolu önbellekleme **yapmaz** — `http.caching` / `http.cacheTTL` seçenekleri şu anda etkisizdir.

## netron-react QueryCache {#netron-react-querycache}

Her `useQuery` / `useService(...).x.useQuery` çağrısı tarafından otomatik olarak kullanılır:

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
| `staleTime` | `0` | Veri N ms boyunca taze kalır; tazeyken abonelikte yeniden getirme (refetch) yapılmaz |
| `cacheTime` | `5 * 60_000` | Son abone ayrıldıktan (unmount) N ms sonra önbellekten düşürülür |
| `refetchOnMount` | `true` | Bu anahtara abone olan bir bileşen bağlandığında (mount) yeniden getirir |
| `refetchOnWindowFocus` | `false` | Sekme yeniden odak kazandığında yeniden getirir |
| `refetchOnReconnect` | `true` | WS / ağ yeniden bağlandığında yeniden getirir |
| `refetchInterval` | `false` | ms cinsinden periyodik yeniden getirme |
| `enabled` | `true` | `false` olduğunda sorguyu atlar |
| `placeholderData` | — | İlk getirme öncesindeki başlangıç değeri |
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

Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır — `{a:1, b:2}` ve `{b:2, a:1}` eşleşir.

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

TanStack tarzı filtre yöntemleri **istemcide**; düşük seviyeli okuma/yazma yöntemleri ise **QueryCache** üzerinde (`client.getQueryCache()`) yer alır:

| Yöntem | Bulunduğu yer | Etkisi |
| ------ | ------------- | ------ |
| `getQueryCache().get(key)` | önbellek | Abone olmadan önbellekteki veriyi okur |
| `getQueryCache().set(key, data)` | önbellek | Doğrudan önbelleğe yazar |
| `invalidateQueries(filters)` | istemci | Bayat (stale) olarak işaretler → aboneler yeniden getirir |
| `removeQueries(filters)` | istemci | Önbellekten kaldırır |
| `cancelQueries(filters)` | istemci | Filtreyle eşleşen devam eden sorguları iptal eder |
| `prefetchQuery(key, fetcher)` | istemci | Render etmeden önbelleği ısıtır |
| `clear()` | istemci | Her şeyi temizler |

Önbelleğe alınmış bir değeri fonksiyonel olarak yamamak için önce okuyup sonra yazın:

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

Fonksiyonel `predicate` biçimi; yaşa, duruma veya herhangi bir özel koşula göre geçersiz kılmanıza olanak tanır.

## Stale-while-revalidate {#stale-while-revalidate}

```tsx
users.getUser.useQuery([userId], {
  staleTime: 30_000,
  cacheTime: 5 * 60_000,
});
```

Bileşen bağlandığındaki (mount) akış:

```mermaid
flowchart LR
  Mount[Component mounts]
  Mount --> Check{In cache?}
  Check -- no --> Fetch[fetch + return]
  Check -- fresh --> Return[return cached]
  Check -- stale --> Revalidate[return stale + fetch in background]
  Revalidate --> UpdateCache[on success: cache update + re-render]
```

Sonuçta `isStale` alanı sunulur — bileşenler, stale-while-revalidate çalışırken zarif bir "yenileniyor" göstergesi gösterebilir.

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
1. Devam eden getirmelerle yarış durumunu önlemek için **iptal edin (cancel)**.
2. Geri alma için **anlık görüntü (snapshot)** alın.
3. Anında arayüz geri bildirimi için **iyimser yazma** yapın.
4. **Hatada geri alın** — anlık görüntüyü geri yükleyin.
5. **Tamamlandığında geçersiz kılın (settled)** — sunucu gerçeğiyle yeniden senkronize olun.

## Etiket tabanlı geçersiz kılma {#tag-based-invalidation}

React dışındaki HTTP istemcileri için peer'a bir `HttpCacheManager` ekleyin ve akıcı `.cache({ tags })` aracılığıyla çağrıları etiketleyin:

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

Etiketler keyfi dizelerdir — tipik kalıplar:

- `user:<id>` — tek bir kullanıcının sorgularını geçersiz kılar
- `tenant:<id>` — tek bir kiracının (tenant) sorgularını geçersiz kılar
- `entity:<type>` — tek bir koleksiyonu geçersiz kılar
- `feature:<flag>` — bir özellik bayrağı değiştiğinde geçersiz kılar

Tek bir önbellek girdisi birden fazla etiket taşıyabilir; bunlardan herhangi birinin geçersiz kılınması girdiyi düşürür. `cache.invalidate()`, kalıp tabanlı geçersiz kılma için bir anahtar `RegExp`'i veya `'prefix*'` dizesi de kabul eder.

## Önceden getirme {#prefetching}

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

Kullanıcı bir bağlantının üzerine geldiğinde hedefin verisini önceden getirerek gidilecek sayfanın anında render edilmesini sağlayın.

## Önbellek istatistikleri {#cache-stats}

Akıcı `HttpCacheManager`, isabet/kaçırma (hit/miss) istatistiklerini sunar:

```typescript
const stats = cache.getStats();
// CacheStats:
//   { entries, hits, misses, hitRate, sizeBytes, activeRevalidations }
```

Bunları geliştirici araçlarında veya bir metrik panosunda görüntüleyin.

## React Query uyumluluğu {#react-query-parity}

netron-react'ın QueryCache API'si üst düzeyde kasıtlı olarak TanStack Query ile uyumludur — React Query kullandıysanız zihinsel model doğrudan taşınır. Farklılıklar şunlardır:

- Önbellek anahtarı serbest biçimli değil, `[service, method, args]` biçimindedir.
- Ham `fetch` yerine netron-browser ile desteklenir.
- `useService` / `useQuery` hook'ları üzerinden abone olur; aynı yapıdadır.

## En iyi uygulamalar {#best-practices}

- Çoğu okuma sorgusu için **`staleTime` ≥ 30 s** kullanın — gereksiz yeniden getirmelerden tasarruf sağlar.
- Panolar ve yönetim ekranları için **`refetchOnWindowFocus: true`** kullanın — sekmeye geri dönüldüğünde veriyi taze tutar.
- Hızlı geri bildirim veren mutasyonlar için **iyimser güncellemeler** kullanın — ancak sunucu gerçeğiyle uyuşmak için işlem tamamlandığında her zaman geçersiz kılın.
- Mutasyonlardan sonra **mantıklı en geniş anahtarla geçersiz kılın** — bir kullanıcı oluşturduktan sonra `['users']` anahtarını geçersiz kılmak `list` + `count` + `getUser` çağrılarını kapsar.
- **React dışındaki istemciler için etiketleri kullanın** — anahtar kalıplarına kıyasla akıl yürütmesi daha kolaydır.
- **Mutasyon çağrılarını önbelleğe almayın.** `delete` / `update` işlemleri asla önbellekten okumamalıdır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Her yerde `staleTime: 0`.** Önbellek kullanımını boşa çıkarır; her bileşen bağlanışında (mount) veri yeniden getirilir.
- **`cacheTime: Infinity`.** Önbellek sınırsız büyür; sayfa yeniden yüklendikten sonraki ilk çağrı zaten soğuktur.
- **Birden çok bileşenden elle önbellek yazmaları.** Geçersiz kılmayı kullanın; elle yazmalar zamanla tutarsızlaşır.
- **Sayfa bilincine sahip anahtarlar olmadan sayfalanmış listeleri önbelleğe almak.** `[users, list, {page: 1}]` ve `[users, list, {page: 2}]` ayrı anahtarlar olmalıdır.
- **Her tuş vuruşundan sonra geçersiz kılmak.** Debounce uygulayın veya `onBlur` olayına taşıyın.

## Ayrıca bakınız {#see-also}

- [Tarayıcı istemcisi](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — akıcı `HttpCacheManager` / `.cache()`
- [netron-react](./react.md) — `useQuery` / `useMutation`
- [Çoklu arka uç](./multi-backend.md) — arka uçlar arasında paylaşılan önbellek
