---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı İşleme (SSR)"
description: "Sunucu taraflı işleme — dehydrate / hydrate, hidrasyon güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Sunucu Taraflı İşleme (SSR) {#ssr}

netron-react, sunucu tarafında QueryCache'i serileştirip istemci tarafında yeniden hidrate ederek sunucu taraflı işlemeyi destekler.

## Örüntü — Next.js / Remix stili {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

Sunucudaki `dehydrate()`, önbelleğin düz nesne (plain-object) anlık görüntüsünü döndürür (senkron olarak — `await` olmadan). `client.hydrate(dehydratedState)` çağrısı ilk işlemeden (render) önce önbelleği doldururken, `dehydratedState`'i `<NetronProvider>` bileşenine prop olarak geçmek `useHydration().isHydrating` değerini yönetir ve hidrasyonu sorgu kapsamı (query-scope) sıfırlamalarına karşı korur (bu prop verilmezse `useHydration().isHydrating`, `false` olarak kalır).

## Hidrasyon semantiği {#hydration-semantics}

Hidrasyondan sonra:
- Sunucudan gelen önbelleklenmiş sorgular bileşen bağlandığında (mount) **yeniden getirilmez** (`staleTime` süresine göre bayatlayana kadar). `DehydratedState`, `QueryRead` bilgisini hariç tutar ve `hydrate()` her kaydı `lastReadRevision: 0` ile `isReadConfirmed: false` değerleriyle başlatır — hidrate edilmiş SSR anlık görüntüleri asla istemci taraflı okuma onayı iddiasında bulunmaz.
- Abonelikler taşınmaz — istemci tarafında yeniden abone olunur.
- Mutasyon durumu dehidrate edilmez (isteğe özeldir).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()`, bir boolean değil `{ isHydrating, markHydrated }` (`HydrationContextValue`) döndürür. İstemci taraflı işlemenin, hidrasyonun tamamlanıp tamamlanmadığına göre **dallanması** gerektiğinde `isHydrating` alanını ayrıştırın:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı her türlü kullanıcı arayüzü için kullanışlıdır — SSR/istemci uyuşmazlığını önlemek için hidrasyon tamamlanana kadar `null` döndürün.

## Akışlı (Streaming) SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akışlı işleme için veriye bağlı bölümlerin etrafında `<Suspense>` sınırlarını tercih edin; `useQuery` çağrısına `{ suspense: true }` geçtiğinizde sorunsuz şekilde entegre olur.

## Kullanıcı bazlı dehidrasyon {#per-user-dehydration}

Kimliği doğrulanmış veriler için istek kapsamlı (request-scoped) bir önbellek kullanın. Bearer kimlik bilgilerini kabul eden bir yukarı akış (upstream) servisi için jetonu (token) çağrıyı yapan HTTP istemcisine ekleyin. Yukarı akış temel URL'sini güvenilir sunucu yapılandırmasında saklayın.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Sayfaya yalnızca isteği yapan kullanıcının almaya yetkili olduğu verileri dahil edin.

## Sorguları dehidrasyon dışında tutma {#excluding-queries-from-dehydration}

`dehydrate()` argüman almaz — yalnızca **başarılı** normal sorguları otomatik olarak dehidrate eder. Hatalı / devam eden sorgular ve tüm [`useSensitiveQuery`](./react.md#usesensitivequery) kayıtları (SSR sırasında boşta/idle durumuna döner ve özel önbellek ad alanlarında tutulur) otomatik olarak hariç tutulur; mutasyon durumu ise isteğe özeldir. Ek normal önbellek kayıtlarını anlık görüntünün dışında tutmak için dehidrate etmeden önce bunları kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu hususları {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçimi HTTP yolunu çalıştırır ve sunucuda soket açılmasını önler. Paket boyutu, içe aktarımlara ve paketleyici (bundler) çıktısına bağlıdır.

## Dikkat edilmesi gerekenler {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar; istemci devralır.
- Dehidrasyon sırasında devam eden **iyimser mutasyonlar** kaybolur — önce tamamlanmalarını bekleyin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce" gibi ifadeler), sarmalayıcı öğe üzerinde `suppressHydrationWarning` kullanımını veya `useHydration` ile koşullandırılmış işlemeyi gerektirir.

## En iyi uygulamalar {#best-practices}

- **Ekranın ilk görünen kısmındaki (above-the-fold) verileri önceden getirin.** Tüm uygulamayı dehidrate etmeyin — yalnızca ilk işlemeyi dolduran sorguları seçin.
- **Kullanıcı bazlı istemciler kullanın.** Sunucu taraflı bir istemciyi istekler arasında yeniden kullanmayın.
- **Dehidrate edilmiş sorgular için `staleTime > 0` kullanın.** Aksi takdirde istemci hemen yeniden veri çeker ve SSR'nin amacını boşa çıkarır.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici, coğrafi konum, özellik bayrakları — bunları `useHydration` ile koruyun.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Dehidrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı başlatmak.** WS hidrasyon öncesinde çalışmaz; önbellek yeniden hidrate edilir, ancak canlı abonelikler istemcide başlar.
- **Eşleşen bir sunucu ön getirmesi (prefetch) olmadan `client.hydrate()` çağırmak.** Önbellek boştur; boşuna karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbellekleme](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Aktarım Katmanları (Transports)](./transports.md) — Uç (edge) çalışma zamanları için HTTP
