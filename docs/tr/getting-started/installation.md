---
sidebar_position: 1
id: "tr/getting-started/installation"
slug: "/tr/docs/getting-started/installation"
title: "Kurulum"
description: "Yalnızca ihtiyacınız olanı kurun. Sunucu tarafı Netron, Titan içinde gelir; tarayıcı istemcisi ayrı bir pakettir."
locale: "tr"
canonicalId: "getting-started/installation"
canonicalSha256: "14a05e9d7cccf1b4"
---

# Kurulum {#installation}

[Proje kayıt defterini](./package-registry.md#project) `https://registry.omnitron.dev/` olarak ayarlayın. Bu kayıt defteri Omnitron paketlerini sunar ve üçüncü taraf bağımlılıklar için vekil sunucu (proxy) görevi görür. Oturum açmadan kurulum yapabilirsiniz.

Aşağıdan bir paket seçin veya [hızlı başlangıç](./quickstart.md) kılavuzunu çalıştırın.

| Görev | Paket | Ne elde edersiniz |
| --- | --- | --- |
| Bir servis çalıştırma | `@omnitron-dev/titan` | HTTP, WebSocket, TCP ve Unix soketleri üzerinden sunucu tarafı Netron |
| Tarayıcıdan çağırma | `@omnitron-dev/netron-browser` | Herhangi bir arayüz (UI) çerçevesiyle kullanılabilen bir istemci |
| React hook'ları ekleme | `@omnitron-dev/netron-react` | Tarayıcı istemcisi için sağlayıcılar (providers), hook'lar ve önbellek entegrasyonu |
| Süreçleri ve yığınları yönetme | `@omnitron-dev/omnitron` | CLI ve arka plan servisi (daemon) |

## Önkoşullar {#prerequisites}

| Araç | Sürüm | Neden |
| ---- | ------- | --- |
| **Titan için Node.js** | 22+ | Hızlı başlangıçtaki servisi çalıştırır. |
| **Omnitron için Node.js** | 22.x için 22.14+, 23.x için 23.6+ veya 24+ | Arka plan servisi ve CLI, yerel bir Node-API 10 bağlaması aracılığıyla SQLite kullanır. |
| **pnpm** | 12.16.1 | Platform deposunun `packageManager` sabitini (pin) kullanın. Dokümantasyon sitesinin kendi sabiti vardır. Hızlı başlangıç ise npm kullanır. |
| **TypeScript** | 7.x yerel derleyici | Kaynak derlemeleri yerel `tsc` kullanır. Compiler API'yi tüketen kütüphaneler sabitlenmiş TypeScript 6 uyumluluk paketini kullanır. |
| **Bun** (isteğe bağlı) | 1.x | Titan uygulamaları Bun üzerinde çalışabilir; Omnitron arka plan servisi Node gerektirir |
| **Deno** (isteğe bağlı) | 2.x | Titan uygulamaları Deno üzerinde çalışabilir; Omnitron arka plan servisi Node gerektirir |
| **Docker** (isteğe bağlı) | en güncel | `omnitron infra` tedarik (provisioning) işlemleri için gereklidir |

## Arka Uç — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Arka uç çerçevesidir. **Bir Titan servisi oluşturmak için gereken tek paket budur.** Tüm aktarım katmanları dahil olmak üzere sunucu tarafı Netron halihazırda içinde yer alır.

```bash
pnpm add @omnitron-dev/titan
```

Alt yol (subpath) içe aktarmaları (bunlardan herhangi birini kullanın — hepsi tek bir `@omnitron-dev/titan` paketinin parçasıdır):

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

Tarayıcı veya React istemcileriyle paylaşılan bir tanımlayıcı (descriptor) için sözleşme paketine `@omnitron-dev/netron-protocol` ekleyin ve `ServiceDescriptor` öğesini buradan içe aktarın. Tanımlayıcı, kablo (wire) adını ve sürümünü servis arayüzüyle eşleştirir. [Servis sözleşmeleri](../titan/netron/services.md)

Herkese açık Titan giriş noktaları şunları içerir:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` ve `/decorators` altından yeniden dışa aktarılan tam olarak dokuz dekoratör: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. Her şey için kök içe aktarma noktası **değildir** — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` ve geri kalanı yalnızca `/decorators` içindedir |
| `@omnitron-dev/titan/application` | `Application.create` ve `OnInit` / `OnStart` / `OnStop` / `OnDestroy` arayüzleri |
| `@omnitron-dev/titan/lifecycle` | Yaşam döngüsü *mekanizması*: `LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecyclePhase`. Uygulayacağınız arayüzler `/application` içindedir |
| `@omnitron-dev/titan/decorators` | Tüm temel dekoratörler (`@Service`, `@Public`, `@Validate`, `@Memoize`, vb.) |
| `@omnitron-dev/titan/netron` | **Sunucu Netron API** — eşler (peers), servisler, tanımlayıcılar |
| `@omnitron-dev/titan/netron/transport/http` | HTTP sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/unix` | Unix soketi sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP aktarımı ara katmanı (kimlik doğrulama, hız sınırlama, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT doğrulama, RLS bağlam eşleme |
| `@omnitron-dev/titan/netron/multi-backend` | Çoklu arka uç sunucu tarafı yönlendirme |
| `@omnitron-dev/titan/nexus` | DI kapsayıcı (container) temel bileşenleri |
| `@omnitron-dev/titan/validation` | zod yeniden dışa aktarımı (`z`), `Contract` / `contract` / `ContractBuilder`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` ise `/decorators` içindedir |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (yerleşik) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (yerleşik) |
| `@omnitron-dev/titan/module/rls` | RLS dekoratörleri |
| `@omnitron-dev/titan/errors` | `Errors` fabrikaları + `TitanError` |
| `@omnitron-dev/titan/types` | Yalnızca herkese açık tip dışa aktarmaları |
| `@omnitron-dev/titan/utils` | Dahili yardımcı araçlar |
| `@omnitron-dev/titan/tracing` | OpenTelemetry tarzı izleme (tracing) temel bileşenleri |

Tree-shaking her alt yolda çalışır. Üretim paketleri yalnızca ihtiyaç duydukları en küçük kapsamı içe aktarır.

## İsteğe bağlı arka uç modülleri {#backend-modules-optional-14-packages}

Uygulamanızın kullandığı modülleri kurun ve bunları Titan için seçilen sürümde tutun. Örneğin, hazırlık (readiness) yoklamalarını sunan ve zaman serilerini kaydeden bir uygulama, sağlık ve metrik modüllerini birlikte kurabilir.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan modül kataloğu](../titan/modules), yayınlanan paketleri, entegrasyon noktalarını ve gerektirdikleri ek sürücüleri listeler.

## Tarayıcı istemcisi — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Tarayıcı için çerçeveden bağımsız RPC istemcisi.** Herhangi bir ön yüzle çalışır — vanilla JS, React, Vue, Svelte, Solid, Angular, Lit, bir Web Worker içinde düz JS, Electron renderer vb.

```bash
pnpm add @omnitron-dev/netron-browser
```

Doğrudan kullanın (çerçeve olmadan):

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

Şunları içerir:

- Otomatik yeniden bağlanma özellikli HTTP + WebSocket aktarımları.
- Ara katman (middleware) hattı (kimlik doğrulama, yeniden deneme, önbellek, devre kesici, izleme).
- Belirteç (token) yenileme ve sekmeler arası senkronizasyon özellikli `AuthenticationClient`.
- Çoklu arka uç yönlendirmesi için `BackendPool`.
- Stale-while-revalidate destekli LRU önbelleği.
- Sunucudan bozulmadan gidip gelen tipli hatalar.

Alt yollar:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Kök — `createClient`, ayrıca `AuthenticationClient`, belirteç depolama ve aktarımlar |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara katmanlar |
| `@omnitron-dev/netron-browser/errors` | Tipli hata hiyerarşisi |

→ Tam referans: [netron-browser](../frontend/netron/browser.md).

### Bunu ne zaman atlarsınız {#when-youd-skip-this}

- İstemciniz bir tarayıcı değilse. Başka bir Titan uygulamasının içinde (Node / Bun / Deno) doğrudan `@omnitron-dev/titan/netron` kullanın — sunucu ve Node-istemci API'leri aynı şekli paylaşır.

## React bağlamaları — `@omnitron-dev/netron-react` (yalnızca React uygulamaları için) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` üzerinde çalışan React hook'ları, sağlayıcılar ve önbellek entegrasyonu.** **Yalnızca** ön yüzünüz React kullanıyorsa kurun.

```bash
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
```

`netron-react` paketi eş bağımlılık (peer dependency) olarak `netron-browser` paketine bağlıdır — ikisini de kurun.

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

Şunları sağlar:

- `useQuery` / `useMutation` / `useSubscription` / `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth`
- `<NetronDevtools>` (React DevTools tarzı panel)
- Testler için `TestNetronProvider`

→ Tam referans: [netron-react](../frontend/netron/react.md).

### Vue / Svelte / Solid / Angular / Lit için {#for-vue--svelte--solid--angular--lit}

Doğrudan `@omnitron-dev/netron-browser` kullanın. İstemci nesnesi çerçeveden bağımsız olarak aynı metotlara sahiptir — bunları çerçevenizin reaktivite temel bileşenleriyle (ör. Vue'nun `reactive`, Svelte store'ları, Solid sinyalleri) sarmalayın.

Topluluk `netron-vue` / `netron-svelte` paketleri, `netron-react` API'sini birebir yansıtabilir. Bunlar yayınlanana kadar `netron-browser` içindeki doğrudan API her çerçevede çalışır.

## Tasarım sistemi — `@omnitron-dev/prism` (isteğe bağlı, React) {#design-system--omnitron-devprism-optional-react}

50'den fazla MUI v9 bileşeni, şema duyarlı formlar, tema. MUI v9 React tabanlı olduğu için **yalnızca React** içindir.

```bash
pnpm add @omnitron-dev/prism
```

→ Tam referans: [Prism](../frontend/prism).

## Yardımcı araçlar (isteğe bağlı) {#utilities-optional}

Dahili olarak kullanılan ve yeniden kullanılabilen beş adet çerçeveden bağımsız paket:

```bash
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Tam referans: [Yardımcı Araçlar](../utilities).

## Test yardımcı araçları (yalnızca geliştirme ortamı için) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Çalışma zamanları arası test temel bileşenleri — tek bir kaynaktan Node + Bun + Deno. → [Test Etme](../testing).

## Denetleyici (isteğe bağlı) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Uygulama denetleyicisi (supervisor) + CLI + web konsolu + MCP sunucusu. **İsteğe bağlıdır.** Yalnızca tek bir Titan uygulamasının sınırlarını aştığınızda kurun — bkz. [Titan ve Omnitron karşılaştırması](../foundations/titan-vs-omnitron.md).

Projeye yerel bir CLI için paketi yapılandırılmış çalışma alanına kurun. Herhangi bir servisi başlatmadan önce sürümü kontrol edin.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Global bir komut için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tam referans: [Omnitron](../omnitron/overview.md).

## Kurulum matrisleri — yaygın kurulumlar {#install-matrices--common-setups}

### Yalnızca arka uç servisi (RPC sunucusu, ön yüz yok) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix aktarımlarına sahip sunucu tarafı Netron halihazırda `titan` içindedir — ek kuruluma gerek yoktur.

### Arka uç + tarayıcı istemcisi (herhangi bir ön yüz çerçevesi) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Arka uç + React ön yüzü {#backend--react-frontend}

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

İstemci paketine gerek yoktur. Çağıran tarafta doğrudan `@omnitron-dev/titan/netron` kullanın — aynı API geçerlidir:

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
