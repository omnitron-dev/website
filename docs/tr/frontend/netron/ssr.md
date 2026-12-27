---
sidebar_position: 11
id: "tr/frontend/netron/ssr"
slug: "/tr/docs/frontend/netron/ssr"
title: "Sunucu Taraflı İşleme (SSR)"
description: "Sunucu taraflı işleme — dehydrate / hydrate ve hidrasyon güvenliği."
locale: "tr"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Sunucu Taraflı İşleme (SSR) {#ssr}

netron-react, QueryCache'i sunucuda serileştirip istemcide yeniden hidrate ederek sunucu taraflı işlemeyi destekler.

## Örüntü — Next.js / Remix tarzı {#pattern--nextjs--remix-style}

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

Sunucunun `dehydrate()` yöntemi önbelleğin düz nesne (plain-object) anlık görüntüsünü (senkron olarak — `await` olmadan) döndürür. İstemcinin `hydrate()` yöntemi ise yeni istemcinin önbelleğini bu anlık görüntüden doldurur.

## Hidrasyon semantiği {#hydration-semantics}

Hidrasyon sonrasında:
- Sunucudan gelen önbelleğe alınmış sorgular, bağlama (mount) sırasında yeniden getirilmez (`staleTime` süresine göre bayatlayana kadar).
- Abonelikler aktarılmaz — istemci tarafında yeniden abone olunur.
- Mutasyon durumu dehidrate edilmez (isteğe özeldir).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

İstemci taraflı işlemenin hidrasyonun tamamlanıp tamamlanmadığına göre **dallanması** gerektiğinde:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Yalnızca tarayıcıya özgü duruma (localStorage, `window.matchMedia` vb.) bağlı tüm kullanıcı arayüzleri için kullanışlıdır — SSR/istemci uyuşmazlığını önlemek amacıyla hidrasyon tamamlanana kadar `null` döndürün.

## Akışlı SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Akış (streaming) için veriye bağlı bölümlerin etrafında `<Suspense>` sınırlarını tercih edin; `useQuery` çağrısına `{ suspense: true }` geçirin, sorunsuz biçimde entegre olur.

## Kullanıcı başına dehidrasyon {#per-user-dehydration}

Kimliği doğrulanmış veriler için istek kapsamlı (request-scoped) bir önbellek kullanın. Bearer kimlik bilgilerini kabul eden bir yukarı akış (upstream) servisi için token'ı çağrıyı yapan HTTP istemcisine ekleyin. Yukarı akış temel URL'sini güvenilir sunucu yapılandırmasında tutun.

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

Sayfaya yalnızca isteği yapan kullanıcının alma yetkisine sahip olduğu verileri dahil edin.

## Sorguları dehidrasyon dışında bırakma {#excluding-queries-from-dehydration}

`dehydrate()` hiçbir argüman almaz — otomatik olarak yalnızca **başarılı** sorguları dehidrate eder. Hatalı veya devam eden sorgular istemcinin baştan yeniden denemesi için atlanır ve mutasyon durumu isteğe özeldir. Hassas kayıtları anlık görüntünün dışında tutmak için dehidrasyon öncesinde bunları önbellekten kaldırın:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Paket boyutu hususları {#bundle-size-considerations}

Tarayıcı ve SSR aynı paket giriş noktasını kullanır. `transport: 'http'` seçeneğinin belirlenmesi HTTP yolunu çalıştırır ve sunucuda soket açılmasını önler. Paket boyutu içe aktarmalara ve paketleyici (bundler) çıktısına bağlıdır.

## Dikkat edilmesi gerekenler {#caveats}

- **Abonelikler kalıcı değildir.** Sunucu tarafında başlatılmazlar; istemci tarafı devralır.
- Dehidrasyon anında devam eden **iyimser mutasyonlar** kaybolur — önce tamamlanmalarını bekleyin.
- **Zamana duyarlı veriler** (saatler, "X dakika önce" gibi ifadeler) için sarmalayıcı öğede `suppressHydrationWarning` veya `useHydration` ile korunan işleme gerekir.

## En iyi uygulamalar {#best-practices}

- **İlk ekranda görünen (above-the-fold) verileri önceden getirin.** Uygulamanın tamamını dehidrate etmeyin — ilk işlemeyi dolduran sorguları seçin.
- **Kullanıcı başına istemciler kullanın.** Sunucu taraflı bir istemciyi istekler arasında yeniden kullanmayın.
- **Dehidrate edilen sorgular için `staleTime > 0` ayarlayın.** Aksi halde istemci anında yeniden veri getirir ve SSR'nin amacını boşa çıkarır.
- **Yalnızca tarayıcıya özgü arayüzler için `useHydration` kullanın.** Tema değiştirici, coğrafi konum, özellik bayrakları gibi öğeleri bununla kontrol edin.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Dehidrate edilmiş bir önbelleği kullanıcılar arasında paylaşmak.** Veri sızıntısına yol açar.
- **Sunucuda WebSocket akışı yapmak.** WS hidrasyon öncesinde çalışmaz; önbellek yeniden hidrate edilir ancak canlı abonelikler istemcide başlar.
- **Eşleşen bir sunucu ön getirmesi olmadan `client.hydrate()` çağırmak.** Önbellek boştur; boşuna karmaşıklık eklemiş olursunuz.

## Ayrıca bakınız {#see-also}

- [Önbelleğe Alma](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — `useQuery` SSR semantiği
- [Aktarım Katmanları](./transports.md) — Uç (edge) çalışma zamanları için HTTP
