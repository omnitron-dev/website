---
sidebar_position: 1
id: "tr/frontend/overview"
slug: "/tr/docs/frontend/overview"
title: "Frontend genel bakışı"
description: "Bir Titan uygulamasındaki tarayıcı tarafı her şeyi kapsayan üç paket."
locale: "tr"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Frontend genel bakışı {#frontend-overview}

> **Sunucu tarafı** Netron, Titan'ın kendi içinde yaşar
> (`@omnitron-dev/titan/netron`, dört aktarımın tamamı dahil).
> Bu bölüm **tarayıcı tarafını** kapsar.

Tarayıcı tarafı paketleri:

| Paket | Görev | Framework | Boyut |
| ----- | ----- | --------- | ----- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC aktarımı (HTTP + WebSocket), ara yazılım, kimlik doğrulama, çoklu arka uç havuzu | **Framework'ten bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hook'ları, sorgu/mutasyon önbelleği, kimlik doğrulama korumaları, geliştirici araçları | **Yalnızca React** — netron-browser üzerinde isteğe bağlı katman | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Tasarım sistemi: MUI v9 bileşenleri, bloklar, düzenler, formlar, hook'lar | **Yalnızca React** (MUI v9 React tabanlıdır) — isteğe bağlı | Seçilen bileşenlere ve eş bağımlılıklara bağlıdır; kullanılmayan modüller elenir |

`netron-browser` her yerde çalışır. `netron-react` + `prism` paketlerini
**yalnızca** React uygulamaları için ekleyin. Vue / Svelte / Solid / Angular / Lit
için doğrudan `netron-browser` kullanın ve çağrıları framework'ünüzün
reaktivite ilkelleriyle sarmalayın.

## Nasıl bir araya gelirler {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Tipik bir ekran:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Üç paket, tek ekran, kod üretimi (codegen) yok.

## Uçtan uca tipler {#end-to-end-types}

Şema dosyası yok, kod üretimi adımı yok, manuel senkronizasyon yok.
Tek doğruluk kaynağı TypeScript derleyicisidir:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Sunucudaki bir metot imzası değişikliği, aynı `tsc` geçişinde
her çağıranda derlemenin başarısız olmasına neden olur.

## Sıfırdan bir uygulama bağlama {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Yönlendirici (router), seçilen sayfayı ağ, kimlik doğrulama ve tema sağlayıcılarının içinde işler. `useService`, bağlı arka uç tarafından yayımlanan servisleri çağırır. Kimlik doğrulama API'si,
`<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>`
rota korumalarıyla birlikte `login` / `logout` (`useAuth()` üzerinden) şeklindedir —
tam yüzey için [netron-react / Kimlik Doğrulama](./netron/auth.md) sayfasına bakın.

## Kutudan çıktığı haliyle çoklu arka uç {#multi-backend-out-of-the-box}

Birden fazla Netron sunucusuyla mı konuşuyorsunuz? `NetronProvider` yerine
`MultiBackendProvider` kullanın:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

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

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Çoklu arka uç](./netron/react.md#multi-backend-support).

## Ne nerede bulunur {#what-lives-where}

| İhtiyacınız olan… | Kullanacağınız |
| ----------------- | -------------- |
| Tema, renkler, tipografi | `@omnitron-dev/prism/theme` |
| Gösterge paneli / kimlik doğrulama / veri tablosu kabuğu | `@omnitron-dev/prism/blocks` |
| Kenar çubuğu + üst çubuk düzeni | `@omnitron-dev/prism/layouts` |
| Kart / Tablo / Çekmece / Form alanı | `@omnitron-dev/prism` veya `@omnitron-dev/prism/components` |
| Şema farkında formlar | `@omnitron-dev/prism/forms` |
| Kalıcı arayüz durumu (kenar çubuğu açık, karanlık mod) | `@omnitron-dev/prism/state` |
| Düz React hook'ları (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Bileşen içinde tip güvenli RPC çağrısı | `@omnitron-dev/netron-react` içinden `useService` |
| WebSocket üzerinden canlı veri | `@omnitron-dev/netron-react` içinden `useSubscription` |
| Oturum açma akışı + rota korumaları | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Çoklu arka uç kurulumu | `@omnitron-dev/netron-react` içinden `MultiBackendProvider` |
| Ham RPC istemcisi (React olmadan) | `@omnitron-dev/netron-browser` içinden `createClient` |
| Sekmeler arası kimlik doğrulama senkronizasyonu | `@omnitron-dev/netron-browser` içinden `AuthenticationClient` |
| Önbellek, yeniden deneme, devre kesici | `@omnitron-dev/netron-browser` (akıcı HTTP arayüzü) / `@omnitron-dev/netron-http-core` |

## Bundle stratejisi {#bundle-strategy}

| Aşama | Bundle hedefi |
| ----- | ------------- |
| İlk boyama (kimlik doğrulama ekranı) | Kimlik doğrulama ekranını ve sağlayıcılarını yükle |
| Kimliği doğrulanmış kabuk | Kimlik doğrulamadan sonra gösterge paneli düzenini ve paylaşılan gezinmeyi ekle |
| Rota başına sayfa | `React.lazy()` ile tembel yükleme yap ve üretilen rota parçalarını ölç |
| Grafikler / düzenleyici / haritalar | Motorları ve stilleri yalnızca onları kullanan rotalarla birlikte yükle |

Kök modülden ve `@omnitron-dev/prism/components` yolundan yapılan adlandırılmış
içe aktarmalar, kullanılmayan modülleri eler. `components/card`, `components/chart`,
`components/map`, `components/editor` ve `components/emoji-picker` gibi herkese açık
alt yollar da açık bileşim ve tembel yükleme için kullanılabilir. Yalnızca bildirilen
dışa aktarmalar herkese açıktır; her kaynak dizininden joker karakterli (wildcard) bir eşleme yapılmaz.

Gerekli olduğunda her bileşenin belgelenmiş CSS girişini içe aktarın. CSS,
üretim çıktısında kalır. Paket arşivi kontrolü, basit bir `Card` tüketicisinin
isteğe bağlı motorları tutmadığını ve seçilen takvim, harita ve stil sayfası
bağımlılıklarının korunduğunu doğrular. Uygulama genelinde bir boyut vaadinde
bulunmaz: gerçek üretim derlemesinde ilk istekleri, rota parçalarını ve paylaşılan
eş bağımlılıkları ölçün.

## Üretim referansı {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) tamamen bu üç paketten
oluşturulmuştur. ~20 sayfa, çoklu arka uç, tam RBAC,
gerçek zamanlı abonelikler, geliştirici araçları — rota haritası için
[Console](../omnitron/console.md) sayfasına bakın.

## Okumaya devam edin {#read-on}

- [Prism](./prism/index.md) — derinlemesine tasarım sistemi
- [netron-browser](./netron/browser.md) — aktarım istemcisi
- [netron-react](./netron/react.md) — React hook'ları
