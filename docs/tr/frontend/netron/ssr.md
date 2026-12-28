---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı İşleme (SSR)"
description: "Sunucu taraflı işleme — dehydrate / hydrate ve hidrasyon güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Sunucu Taraflı İşleme (SSR) {#ssr}

netron-react, sunucu tarafında QueryCache'i serileştirip istemci tarafında yeniden hidrate ederek sunucu taraflı işlemeyi (SSR) destekler.

## Örüntü — Next.js / Remix yaklaşımı {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Sunucunun `dehydrate()` çağrısı önbelleğin düz nesne (plain-object) biçiminde bir anlık görüntüsünü döndürür (senkron olarak — `await` gerekmez). İstemcinin `hydrate()` metodu ise yeni oluşturulan istemcinin önbelleğini bu anlık görüntüden doldurur.

## Hidrasyon semantiği {#hydration-semantics}

Hidrasyon sonrasında:
- Sunucudan gelen önbelleklenmiş sorgular bileşen bağlandığında (mount) yeniden getirilmez (`staleTime` süresine göre bayatlayana kadar).
- Abonelikler aktarılmaz — istemci tarafında yeniden abone olunur.
- Mutasyon durumu dehydrate edilmez (isteğe özgüdür).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` bir boolean değil, `{ isHydrating, markHydrated }` (`HydrationContextValue`) döndürür. İstemci taraflı işlemenin hidrasyonun tamamlanıp tamamlanmadığına göre **dallanması** gerektiğinde `isHydrating` değerini ayrıştırın:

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

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı tüm arayüzler için kullanışlıdır — SSR/istemci uyuşmazlığını önlemek amacıyla hidrasyon tamamlanana kadar `null` döndürün.

## Akışlı SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akışlı işleme için veriye bağlı bölümlerin etrafında `<Suspense>` sınırlarını tercih edin; `useQuery` çağrısına `{ suspense: true }` geçirdiğinizde sorunsuz biçimde entegre olur.

## Kullanıcı başına dehydrate işlemi {#per-user-dehydration}

Kimlik doğrulaması gerektiren veriler için istek kapsamlı (request-scoped) bir önbellek kullanın. Bearer kimlik bilgilerini kabul eden bir yukarı akış (upstream) servisi için jetonu çağrıyı yapan HTTP istemcisine ekleyin. Yukarı akış temel URL'sini güvenilir sunucu yapılandırmasında tutun.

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

## Sorguları dehydrate işleminden hariç tutma {#excluding-queries-from-dehydration}

`dehydrate()` hiçbir argüman almaz — yalnızca **başarılı** sorguları otomatik olarak dehydrate eder. İstemcinin sıfırdan yeniden deneyebilmesi için hatalı veya devam eden sorgular atlanır; mutasyon durumu ise isteğe özgüdür. Hassas kayıtları anlık görüntünün dışında tutmak için dehydrate etmeden önce bunları önbellekten kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu değerlendirmeleri {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçeneğini belirlemek HTTP yolunu çalıştırır ve sunucuda soket açılmasını önler. Paket boyutu içe aktarmalara ve paketleyici (bundler) çıktısına bağlıdır.

## Dikkat edilmesi gerekenler {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar; devralma işlemini istemci yapar.
- Dehydrate anında devam eden **iyimser mutasyonlar** (optimistic mutations) kaybolur — önce tamamlanmalarını bekleyin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce" ifadeleri) kapsayıcı öğe üzerinde `suppressHydrationWarning` veya `useHydration` ile koşullandırılmış işleme gerektirir.

## En iyi uygulamalar {#best-practices}

- **İlk görünüm alanındaki (above-the-fold) verileri önceden getirin.** Tüm uygulamayı dehydrate etmeyin — yalnızca ilk işlemeyi dolduran sorguları seçin.
- **Kullanıcı başına istemciler kullanın.** Sunucu taraflı bir istemciyi istekler arasında yeniden kullanmayın.
- **Dehydrate edilmiş sorgular için `staleTime > 0` kullanın.** Aksi halde istemci veriyi hemen yeniden getirir ve SSR'ın amacı boşa çıkar.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici, coğrafi konum, özellik bayrakları gibi öğeleri bununla koşullandırın.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Dehydrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı başlatmak.** WS hidrasyon öncesinde çalışmaz; önbellek yeniden hidrate edilir, ancak canlı abonelikler istemci tarafında başlar.
- **Eşleşen bir sunucu ön getirmesi (prefetch) olmadan `client.hydrate()` çağırmak.** Önbellek boştur; gereksiz yere karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbellekleme](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Taşıyıcılar](./transports.md) — Uç (edge) çalışma zamanları için HTTP
