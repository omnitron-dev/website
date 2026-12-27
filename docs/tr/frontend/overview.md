---
sidebar_position: 1
id: "tr/frontend/overview"
slug: "/tr/docs/frontend/overview"
title: "Frontend genel bakışı"
description: "Bir Titan uygulamasındaki tüm tarayıcı tarafını kapsayan üç paket."
locale: "tr"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Frontend genel bakışı {#frontend-overview}

> **Sunucu tarafındaki** Netron, Titan'ın kendi içinde yer alır
> (`@omnitron-dev/titan/netron`, dört aktarım katmanının tamamı dahil).
> Bu bölüm **tarayıcı tarafını** kapsar.

Tarayıcı tarafı paketleri:

| Paket | Rol | Framework | Boyut |
| ----- | --- | --------- | ----- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC aktarımı (HTTP + WebSocket), ara yazılım, kimlik doğrulama, çoklu arka uç havuzu | **Framework bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React hook'ları, sorgu/mutasyon önbelleği, kimlik doğrulama koruyucuları, geliştirici araçları | **Yalnızca React** — netron-browser üzerine isteğe bağlı katman | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Tasarım sistemi: MUI v9 bileşenleri, bloklar, yerleşimler, formlar, hook'lar | **Yalnızca React** (MUI v9 React tabanlıdır) — isteğe bağlı | Seçilen bileşenlere ve eş bağımlılıklara göre değişir; kullanılmayan modüller atılır |

`netron-browser` her yerde çalışır. `netron-react` + `prism` paketlerini
**yalnızca** React uygulamaları için ekleyin. Vue / Svelte / Solid / Angular / Lit için
`netron-browser` paketini doğrudan kullanın ve çağrıları framework'ünüzün
reaktivite ilkeleriyle sarmalayın.

## Birlikte nasıl çalışırlar {#how-they-compose}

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

Üç paket, tek ekran, kod üretimi yok.

## Uçtan uca tipler {#end-to-end-types}

Şema dosyası yok, kod üretimi adımı yok, elle senkronizasyon yok. Tek doğruluk kaynağı
TypeScript derleyicisidir:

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
tüm çağıran taraflarda derlemeyi başarısız kılar.

## Sıfırdan uygulama bağlama {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Yönlendirici, seçilen sayfayı ağ, kimlik doğrulama ve tema sağlayıcılarının içinde işler. `useService`, bağlı arka uç tarafından yayımlanan servisleri çağırır. Kimlik doğrulama API'si, `<AuthGuard>` / `<GuestGuard>` / `<RoleGuard>` / `<PermissionGuard>` rota koruyucularıyla birlikte (`useAuth()` üzerinden alınan) `login` / `logout` şeklindedir — tam API yüzeyi için
[netron-react / Kimlik Doğrulama](./netron/auth.md) sayfasına bakın.

## Kutudan çıktığı gibi çoklu arka uç {#multi-backend-out-of-the-box}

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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

## Neyin nerede yer aldığı {#what-lives-where}

| İhtiyacınız olan… | Kullanacağınız yer |
| ----------------- | ------------------ |
| Tema, renkler, tipografi | `@omnitron-dev/prism/theme` |
| Pano / kimlik doğrulama / veri tablosu kabuğu | `@omnitron-dev/prism/blocks` |
| Kenar çubuğu + üst çubuk yerleşimi | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Form alanı | `@omnitron-dev/prism` veya `@omnitron-dev/prism/components` |
| Şema duyarlı formlar | `@omnitron-dev/prism/forms` |
| Kalıcı kullanıcı arayüzü durumu (kenar çubuğu açık, karanlık mod) | `@omnitron-dev/prism/state` |
| Sade React hook'ları (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Bir bileşen içinde tip güvenli RPC çağrısı | `@omnitron-dev/netron-react` içinden `useService` |
| WebSocket üzerinden canlı veri | `@omnitron-dev/netron-react` içinden `useSubscription` |
| Oturum açma akışı + rota koruyucuları | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Çoklu arka uç kurulumu | `@omnitron-dev/netron-react` içinden `MultiBackendProvider` |
| Ham RPC istemcisi (React olmadan) | `@omnitron-dev/netron-browser` içinden `createClient` |
| Sekmeler arası kimlik doğrulama senkronizasyonu | `@omnitron-dev/netron-browser` içinden `AuthenticationClient` |
| Önbellek, yeniden deneme, devre kesici | `@omnitron-dev/netron-browser/middleware` |

## Paketleme stratejisi {#bundle-strategy}

| Aşama | Paket hedefi |
| ----- | ------------ |
| İlk çizim (kimlik doğrulama ekranı) | Kimlik doğrulama ekranını ve sağlayıcılarını yükle |
| Kimliği doğrulanmış kabuk | Kimlik doğrulama sonrasında pano yerleşimini ve paylaşılan gezinmeyi ekle |
| Rota başına sayfa | `React.lazy()` ile tembel yükle ve üretilen rota parçalarını ölç |
| Grafikler / düzenleyici / haritalar | Motorları ve stilleri yalnızca onları kullanan rotalarla birlikte yükle |

Kökten ve `@omnitron-dev/prism/components` üzerinden yapılan adlandırılmış içe aktarmalar, kullanılmayan
modülleri dışarıda bırakır. Açık kompozisyon ve tembel yükleme için `components/card`, `components/chart`,
`components/map`, `components/editor` ve `components/emoji-picker` gibi herkese açık alt yollar da
mevcuttur. Yalnızca bildirilen dışa aktarmalar herkese açıktır;
her kaynak dizininden joker karakterli bir eşleme yoktur.

Gerektiğinde her bileşenin belgelenmiş CSS girişini içe aktarın. CSS üretim çıktısında
kalır. Paket arşivi kontrolü, basit bir `Card` tüketicisinin
isteğe bağlı motorları tutmadığını ve seçilen takvim, harita ve
stil sayfası bağımlılıklarının korunduğunu doğrular. Uygulama genelinde bir boyut garantisi vermez:
gerçek üretim derlemesinde ilk istekleri, rota parçalarını ve paylaşılan eş bağımlılıkları ölçün.

## Üretim referansı {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) tamamen
bu üç paketten oluşturulmuştur. ~20 sayfa, çoklu arka uç, tam RBAC,
gerçek zamanlı abonelikler, geliştirici araçları — rota haritası için
[Console](../omnitron/console.md) sayfasına bakın.

## Okumaya devam edin {#read-on}

- [Prism](./prism/index.md) — derinlemesine tasarım sistemi
- [netron-browser](./netron/browser.md) — aktarım istemcisi
- [netron-react](./netron/react.md) — React hook'ları
