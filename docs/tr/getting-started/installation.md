---
sidebar_position: 1
id: "tr/getting-started/installation"
slug: "/tr/docs/getting-started/installation"
title: "Kurulum"
description: "Yalnızca ihtiyacınız olanı kurun. Sunucu tarafı Netron, Titan içinde gelir; tarayıcı istemcisi ise ayrı bir pakettir."
locale: "tr"
canonicalId: "getting-started/installation"
canonicalSha256: "9ab10df9e6546e83"
---

# Kurulum {#installation}

[Proje kayıt defterini](./package-registry.md#project) `https://registry.omnitron.dev/` olarak ayarlayın. Omnitron paketlerini sunar ve üçüncü taraf bağımlılıkları proxy üzerinden sağlar. Oturum açmadan kurulum yapabilirsiniz.

Aşağıdan bir paket seçin veya [hızlı başlangıcı](./quickstart.md) çalıştırın.

| Görev | Paket | Ne elde edersiniz |
| --- | --- | --- |
| Servis çalıştırma | `@omnitron-dev/titan` | HTTP, WebSocket, TCP ve Unix soketleri üzerinden sunucu tarafı Netron |
| Tarayıcıdan çağırma | `@omnitron-dev/netron-browser` | Herhangi bir UI framework'ü ile kullanılabilen istemci |
| React hook'ları ekleme | `@omnitron-dev/netron-react` | Tarayıcı istemcisi için provider'lar, hook'lar ve önbellek entegrasyonu |
| Süreçleri ve yığınları yönetme | `@omnitron-dev/omnitron` | CLI ve arka plan servisi (daemon) |

## Ön Koşullar {#prerequisites}

| Araç | Sürüm | Neden |
| ---- | ----- | ----- |
| **Titan için Node.js** | 22+ | Hızlı başlangıçtaki servisi çalıştırır. |
| **Omnitron için Node.js** | 22.x için 22.14+, 23.x için 23.6+ veya 24+ | Daemon ve CLI, yerel bir Node-API 10 bağlaması aracılığıyla SQLite kullanır. |
| **pnpm** | 12.16.1 | Platform deposundaki sabitlenmiş `packageManager` sürümünü kullanın. Dokümantasyon sitesinin kendi sürüm sabitlemesi vardır. Hızlı başlangıç npm kullanır. |
| **TypeScript** | 7.x yerel derleyici | Kaynak derlemeleri yerel `tsc` kullanır. Compiler API'yi tüketen kütüphaneler sabitlenmiş TypeScript 6 uyumluluk paketini kullanır. |
| **Bun** (isteğe bağlı) | 1.x | Titan uygulamaları Bun üzerinde çalışabilir; Omnitron daemon'u Node gerektirir |
| **Deno** (isteğe bağlı) | 2.x | Titan uygulamaları Deno üzerinde çalışabilir; Omnitron daemon'u Node gerektirir |
| **Docker** (isteğe bağlı) | latest | `omnitron infra` sağlaması için gereklidir |

## Arka Uç — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Arka uç framework'ü. **Bir Titan servisi oluşturmak için gereken
tek paket budur.** Tüm aktarım katmanları dahil olmak üzere
sunucu tarafı Netron zaten içinde yer alır.

```bash
pnpm add @omnitron-dev/titan
```

Alt yol (subpath) içe aktarmaları (bunlardan herhangi birini kullanın — hepsi tek bir
`@omnitron-dev/titan` paketinin parçasıdır):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Tarayıcı veya React istemcileriyle paylaşılan bir tanımlayıcı (descriptor) için sözleşme paketine `@omnitron-dev/netron-protocol` ekleyin ve içinden `ServiceDescriptor` öğesini içe aktarın. Tanımlayıcı, kablo adını ve sürümü servis arayüzüyle eşleştirir. [Servis sözleşmeleri](../titan/netron/services.md)

Herkese açık Titan giriş noktaları şunları içerir:

| Alt Yol | İçeriği |
| ------- | ------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` ve `/decorators` alt yolundan yeniden dışa aktarılan tam olarak dokuz dekoratör: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. Her şey için bir kök içe aktarma noktası **değildir** — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` ve diğerleri yalnızca `/decorators` içinde bulunur |
| `@omnitron-dev/titan/application` | `Application.create` ve `OnInit` / `OnStart` / `OnStop` / `OnDestroy` arayüzleri |
| `@omnitron-dev/titan/lifecycle` | Yaşam döngüsü *mekanizması*: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Uygulayacağınız arayüzler `/application` alt yolundadır |
| `@omnitron-dev/titan/decorators` | Tüm çekirdek dekoratörler (`@Service`, `@Public`, `@Validate`, `@Memoize` vb.) |
| `@omnitron-dev/titan/netron` | **Sunucu Netron API'si** — eşler (peer), servisler, tanımlayıcılar |
| `@omnitron-dev/titan/netron/transport/http` | HTTP sunucu aktarım katmanı |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket sunucu aktarım katmanı |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP sunucu aktarım katmanı |
| `@omnitron-dev/titan/netron/transport/unix` | Unix soketi sunucu aktarım katmanı |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP aktarım ara katmanı (kimlik doğrulama, hız sınırlama, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT doğrulaması, RLS bağlam eşlemesi |
| `@omnitron-dev/titan/netron/multi-backend` | Çoklu arka uç sunucu tarafı yönlendirmesi |
| `@omnitron-dev/titan/nexus` | DI konteyner ilkelleri |
| `@omnitron-dev/titan/validation` | zod yeniden dışa aktarımı (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` ise `/decorators` içindedir |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (yerleşik) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (yerleşik) |
| `@omnitron-dev/titan/module/rls` | RLS dekoratörleri |
| `@omnitron-dev/titan/errors` | `Errors` fabrikaları + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Çalışma zamanı tanılama anlık görüntüleri ve inceleme yardımcıları |
| `@omnitron-dev/titan/types` | Yalnızca tip (type-only) herkese açık dışa aktarmalar |
| `@omnitron-dev/titan/utils` | Dahili yardımcı araçlar |
| `@omnitron-dev/titan/tracing` | OpenTelemetry tarzı izleme (tracing) ilkelleri |

Tree-shaking her alt yolda çalışır. Üretim paketleri
yalnızca ihtiyaç duydukları en küçük kapsamı içe aktarır.

## İsteğe bağlı arka uç modülleri {#backend-modules-optional-14-packages}

Uygulamanızın kullandığı modülleri kurun ve bunları Titan için seçilen sürümle uyumlu tutun. Örneğin, hazırlık (readiness) yoklamaları sunan ve zaman serisi kaydeden bir uygulama, sağlık ve metrik modüllerini birlikte kurabilir.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan modül kataloğu](../titan/modules), yayımlanan paketleri, entegrasyon noktalarını ve gerektirdikleri ek sürücüleri listeler.

## Tarayıcı istemcisi — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Tarayıcı için framework'ten bağımsız RPC istemcisi.** Herhangi bir
ön uçla çalışır — vanilla JS, React, Vue, Svelte, Solid, Angular,
Lit, bir Web Worker içindeki düz JS, Electron renderer vb.

```bash
pnpm add @omnitron-dev/netron-browser
```

Doğrudan kullanın (framework olmadan):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket' | 'auto'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

İçerir:

- Otomatik yeniden bağlanmalı HTTP + WebSocket aktarım katmanları.
- Ara katman (middleware) hattı (kimlik doğrulama, yeniden deneme, önbellek, devre kesici, izleme).
- Token yenileme ve sekmeler arası senkronizasyon özellikli `AuthenticationClient`.
- Çoklu arka uç yönlendirmesi için `BackendPool`.
- Stale-while-revalidate destekli LRU önbelleği.
- Sunucudan bozulmadan gidip gelen tipli hatalar.

Alt yollar:

| Alt Yol | İçeriği |
| ------- | ------- |
| `@omnitron-dev/netron-browser` | Kök — `createClient`, `watchAuthScope`, `AuthenticationClient`, token depolama ve aktarım katmanları |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` tek başına HTTP aktarım istemcisi |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` tek başına WebSocket aktarım istemcisi |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara katmanlar ve `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Tipli hata hiyerarşisi (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Kablo paketi kodlayıcıları/kod çözücüleri ve tipleri |
| `@omnitron-dev/netron-browser/types` | İstemci, kimlik doğrulama, aktarım ve çoklu arka uç TypeScript tipleri |
| `@omnitron-dev/netron-browser/utils` | Tarayıcı istemci yardımcıları |

→ Tam referans: [netron-browser](../frontend/netron/browser.md).

### Bunu ne zaman atlarsınız {#when-youd-skip-this}

- İstemciniz bir tarayıcı değilse. Başka bir Titan uygulamasının içinde (Node /
  Bun / Deno) doğrudan `@omnitron-dev/titan/netron` kullanın —
  sunucu ve Node istemci API'leri aynı yapıya sahiptir.

## React bağlamaları — `@omnitron-dev/netron-react` (yalnızca React uygulamaları için) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` üzerine kurulu React hook'ları, provider'lar ve
önbellek entegrasyonu.** Ön ucunuz **yalnızca** React kullanıyorsa
kurun.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

`netron-react` paketi, eş bağımlılık (peer) olarak `netron-browser`
paketine bağlıdır — ikisini de kurun.

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Sağladıkları:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (React DevTools tarzı panel)
- Test için `TestNetronProvider`

→ Tam referans: [netron-react](../frontend/netron/react.md).

### Vue / Svelte / Solid / Angular / Lit için {#for-vue--svelte--solid--angular--lit}

Doğrudan `@omnitron-dev/netron-browser` kullanın. İstemci nesnesi
framework'ten bağımsız olarak aynı metotlara sahiptir — bunları
framework'ünüzün reaktivite ilkelleriyle sarmalayın (ör. Vue'nun
`reactive` yapısı, Svelte store'ları, Solid sinyalleri).

Topluluk tarafından geliştirilecek `netron-vue` / `netron-svelte` paketleri,
`netron-react` API'sini birebir yansıtabilir. Bunlar yayımlanana kadar
`netron-browser` içindeki doğrudan API her framework'te çalışır.

## Tasarım sistemi — `@omnitron-dev/prism` (isteğe bağlı, React) {#design-system--omnitron-devprism-optional-react}

50'den fazla MUI v9 bileşeni, şema duyarlı formlar, tema. MUI v9 React
tabanlı olduğu için **yalnızca React içindir**.

```bash
pnpm add @omnitron-dev/prism
```

→ Tam referans: [Prism](../frontend/prism).

## Yardımcı paketler (isteğe bağlı) {#utilities-optional}

Dahili olarak kullanılan ve yeniden kullanılabilen beş adet framework'ten bağımsız paket:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Tam referans: [Yardımcı Paketler](../utilities).

## Test yardımcı araçları (yalnızca geliştirme için) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Çapraz çalışma zamanı test ilkelleri — tek kaynaktan Node + Bun + Deno.
→ [Test](../testing).

## Süpervizör (isteğe bağlı) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Uygulama süpervizörü + CLI + web konsolu + MCP sunucusu.
**İsteğe bağlıdır.** Yalnızca tek bir Titan uygulamasının sınırlarını
aştığınızda kurun — bkz.
[Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md).

Projeye yerel bir CLI için paketi yapılandırılmış çalışma alanına kurun. Herhangi bir servisi başlatmadan önce sürümü kontrol edin.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Genel (global) bir komut için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tam referans: [Omnitron](../omnitron/overview.md).

## Kurulum matrisleri — yaygın kurulumlar {#install-matrices--common-setups}

### Yalnızca arka uç servisi (RPC sunucusu, ön uç yok) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix aktarım katmanlarıyla sunucu tarafı Netron
zaten `titan` içindedir — ek kuruluma gerek yoktur.

### Arka uç + tarayıcı istemcisi (herhangi bir ön uç framework'ü) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Arka uç + React ön ucu {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Tam operatör denetimli platform {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### Servisten servise (bir Titan uygulamasının diğerini çağırması) {#service-to-service-one-titan-app-calling-another}

İstemci paketine gerek yoktur. Çağıran tarafta doğrudan `@omnitron-dev/titan/netron`
kullanın — aynı API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Doğrulama {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Omnitron için:

```bash
omnitron --version
omnitron ping
```
