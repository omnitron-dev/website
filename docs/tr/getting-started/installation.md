---
sidebar_position: 1
id: "tr/getting-started/installation"
slug: "/tr/docs/getting-started/installation"
title: "Kurulum"
description: "Yalnızca ihtiyacınız olanı kurun. Sunucu taraflı Netron, Titan ile birlikte gelir; tarayıcı istemcisi ayrı bir pakettir."
locale: "tr"
canonicalId: "getting-started/installation"
canonicalSha256: "0a8bfef38c948282"
---

# Kurulum {#installation}

[Proje kayıt defterini](./package-registry.md#project) `https://registry.omnitron.dev/` olarak ayarlayın. Omnitron paketlerini sunar ve üçüncü taraf bağımlılıklar için vekil (proxy) görevi görür. Oturum açmadan kurulum yapabilirsiniz.

Aşağıdan bir paket seçin veya [hızlı başlangıç](./quickstart.md) rehberini çalıştırın.

| Görev | Paket | Ne elde edersiniz |
| --- | --- | --- |
| Bir servis çalıştırma | `@omnitron-dev/titan` | HTTP, WebSocket, TCP ve Unix soketleri üzerinden sunucu taraflı Netron |
| Tarayıcıdan çağırma | `@omnitron-dev/netron-browser` | Herhangi bir UI çatısıyla kullanılabilen bir istemci |
| React hook'ları ekleme | `@omnitron-dev/netron-react` | Tarayıcı istemcisi için sağlayıcılar (providers), hook'lar ve önbellek entegrasyonu |
| Süreçleri ve yığınları (stacks) yönetme | `@omnitron-dev/omnitron` | CLI ve arka plan servisi (daemon) |

## Ön Koşullar {#prerequisites}

| Araç | Sürüm | Neden |
| ---- | ------- | --- |
| **Titan için Node.js** | 22+ | Hızlı başlangıçta çekirdek Titan servislerini çalıştırır. |
| **Lumen, `netron-react` ve `testing` için Node.js** | 22.12+ | Lumen paketleri, `titan-lumen`, `netron-react` ve `@omnitron-dev/testing` üzerinde tanımlı `engines.node: ">=22.12.0"` gereksinimi. |
| **Omnitron için Node.js** | 22.x için 22.14+, 23.x için 23.6+ veya 24+ | Arka plan servisi (daemon) ve CLI, yerel bir Node-API 10 bağlaması aracılığıyla SQLite kullanır. |
| **pnpm** | 12.31.0 | Platform deposunun `packageManager` sabit sürümünü kullanın. Dokümantasyon sitesinin kendi sabit sürümü vardır. Hızlı başlangıç npm kullanır. |
| **TypeScript** | 7.x yerel derleyici | Kaynak derlemeleri yerel `tsc` kullanır. Compiler API kullanan kütüphaneler sabitlenmiş TypeScript 6 uyumluluk paketini kullanır. |
| **Bun** (isteğe bağlı) | 1.2+ | Titan uygulamaları (`engines.bun: ">=1.2.0"`) Bun üzerinde çalışabilir; Omnitron daemon'ı Node gerektirir |
| **Deno** (isteğe bağlı) | 2.x | Titan uygulamaları Deno üzerinde çalışabilir; Omnitron daemon'ı Node gerektirir |
| **Docker** (isteğe bağlı) | latest | `omnitron infra` altyapı sağlama (provisioning) işlemleri için gereklidir |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

Backend çatısı. **Bir Titan servisi oluşturmak için gereken tek paket budur.** Tüm aktarım katmanları dahil olmak üzere sunucu taraflı Netron halihazırda paketin içindedir.

```bash
pnpm add @omnitron-dev/titan
```

Alt yol (subpath) içe aktarmaları (bunların hepsini kullanabilirsiniz — tümü tek `@omnitron-dev/titan` paketinin parçasıdır):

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

Tarayıcı veya React istemcileriyle paylaşılan bir tanımlayıcı (descriptor) için sözleşme paketine `@omnitron-dev/netron-protocol` ekleyin ve `ServiceDescriptor` öğesini buradan içe aktarın. Tanımlayıcı, kablo (wire) adını ve sürümü servis arayüzüyle eşleştirir. [Servis sözleşmeleri](../titan/netron/services.md)

Genel Titan giriş noktaları şunları içerir:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken` ve `/decorators` içinden yeniden dışa aktarılan tam olarak dokuz dekoratör: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. Her şey için bir kök içe aktarma **değildir** — `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` ve diğerleri yalnızca `/decorators` içindedir |
| `@omnitron-dev/titan/application` | `Application.create` ve `OnInit` / `OnStart` / `OnStop` / `OnDestroy` arayüzleri |
| `@omnitron-dev/titan/lifecycle` | Yaşam döngüsü *mekanizması*: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Uygulayacağınız arayüzler `/application` içindedir |
| `@omnitron-dev/titan/decorators` | Tüm çekirdek dekoratörler (`@Service`, `@Public`, `@Validate`, `@Memoize` vb.) |
| `@omnitron-dev/titan/netron` | **Sunucu Netron API'si** — eşler (peers), servisler, tanımlayıcılar |
| `@omnitron-dev/titan/netron/transport/http` | HTTP sunucu aktarımı (transport) |
| `@omnitron-dev/titan/netron/transport/websocket` | WebSocket sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/tcp` | TCP sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/unix` | Unix soket sunucu aktarımı |
| `@omnitron-dev/titan/netron/transport/http/middleware` | HTTP aktarım ara katmanı (kimlik doğrulama, hız sınırlama, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, JWT doğrulama, RLS bağlam eşleme |
| `@omnitron-dev/titan/netron/multi-backend` | Çoklu backend sunucu taraflı yönlendirme |
| `@omnitron-dev/titan/nexus` | DI konteyneri temel bileşenleri |
| `@omnitron-dev/titan/validation` | zod yeniden dışa aktarımı (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` ise `/decorators` içindedir |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (yerleşik) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (yerleşik) |
| `@omnitron-dev/titan/module/rls` | RLS dekoratörleri |
| `@omnitron-dev/titan/errors` | `Errors` fabrikaları + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Çalışma zamanı tanılama anlık görüntüleri ve inceleme yardımcıları |
| `@omnitron-dev/titan/types` | Yalnızca genel tür dışa aktarımları |
| `@omnitron-dev/titan/utils` | Dahili yardımcı araçlar |
| `@omnitron-dev/titan/tracing` | OpenTelemetry tarzı izleme temel bileşenleri |

Tree-shaking her alt yolda çalışır. Üretim paketleri (bundles) yalnızca ihtiyaç duydukları en küçük kapsamı içe aktarır.

## İsteğe bağlı backend modülleri {#backend-modules-optional-14-packages}

Uygulamanızın kullandığı modülleri kurun ve Titan için seçilen sürümde tutun. Örneğin, hazırlık yoklamaları (readiness probes) sunan ve zaman serisi kaydeden bir uygulama, sağlık ve metrik modüllerini birlikte kurabilir.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

[Titan modül kataloğu](../titan/modules), yayınlanan paketleri, entegrasyon noktalarını ve gerektirdikleri ek sürücüleri listeler.

## Tarayıcı istemcisi — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Tarayıcı için çatıdan bağımsız (framework-agnostic) RPC istemcisi.** Vanilla JS, React, Vue, Svelte, Solid, Angular, Lit, Web Worker içinde düz JS, Electron renderer vb. dahil her türlü frontend ile çalışır.

```bash
pnpm add @omnitron-dev/netron-browser
```

Doğrudan kullanın (çatı olmadan):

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

- Otomatik yeniden bağlanmalı HTTP + WebSocket aktarımları.
- Ara katman (middleware) hattı (kimlik doğrulama, yeniden deneme, önbellek, devre kesici, izleme).
- Token yenileme ve sekmeler arası senkronizasyona sahip `AuthenticationClient`.
- Çoklu backend yönlendirmesi için `BackendPool`.
- Stale-while-revalidate destekli LRU önbelleği.
- Sunucudan bozulmadan gidip gelen tiplenmiş (typed) hatalar.

Alt yollar:

| Alt yol | İçerik |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Kök — `createClient`, `watchAuthScope`, `AuthenticationClient`, token depolama ve aktarımlar |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | Aktarım başına tembel yüklemeli (lazy loading) `BackendClient` |
| `@omnitron-dev/netron-browser/client/multi-backend` | Aktarım başına tembel yüklemeli `MultiBackendClient` ve `createMultiBackendClient` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` bağımsız HTTP aktarım istemcisi |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` bağımsız WebSocket aktarım istemcisi |
| `@omnitron-dev/netron-browser/middleware` | Tüm yerleşik ara katmanlar ve `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Tiplenmiş hata hiyerarşisi (`RefusalError`, `NetronError`, `TitanError`, `ErrorCode`) |
| `@omnitron-dev/netron-browser/packet` | Kablo paketi kodlayıcıları/kod çözücüleri ve türler |
| `@omnitron-dev/netron-browser/types` | İstemci, kimlik doğrulama, aktarım ve çoklu backend TypeScript türleri |
| `@omnitron-dev/netron-browser/utils` | Tarayıcı istemcisi yardımcıları |

→ Tam başvuru dokümantasyonu: [netron-browser](../frontend/netron/browser.md).

### Ne zaman atlamalısınız {#when-youd-skip-this}

- İstemciniz bir tarayıcı değilse. Başka bir Titan uygulamasının içinde (Node / Bun / Deno) doğrudan `@omnitron-dev/titan/netron` kullanın — sunucu ve Node istemcisi API'leri aynı yapıya sahiptir.

## React bağlayıcıları — `@omnitron-dev/netron-react` (yalnızca React uygulamaları için) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**`netron-browser` üzerinde React hook'ları, sağlayıcılar (providers) ve önbellek entegrasyonu.** Yalnızca frontend'iniz React kullanıyorsa **kurun**.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react`, `@omnitron-dev/netron-browser` paketini doğrudan bağımlılık olarak (ve `react` / `react-dom` `>=18.0.0 || >=19.0.0` paketlerini eş bağımlılık olarak) bildirir. Uygulamanız doğrudan buradan içe aktarma yaptığında (örneğin `AuthenticationClient` veya aktarım alt yolları), `@omnitron-dev/netron-browser` paketini kendi `package.json` dosyanıza da ekleyin.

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
- `<NetronDevtools>` (şu anda `@omnitron-dev/netron-react/devtools` içinden dışa aktarılan ve `null` döndüren bir yer tutucu)
- Testler için `TestNetronProvider`

→ Tam başvuru dokümantasyonu: [netron-react](../frontend/netron/react.md).

### Vue / Svelte / Solid / Angular / Lit için {#for-vue--svelte--solid--angular--lit}

Doğrudan `@omnitron-dev/netron-browser` kullanın. İstemci nesnesi çatıdan bağımsız olarak aynı metotlara sahiptir — bunları çatınızın reaktivite temel bileşenleriyle (örneğin Vue'nun `reactive` yapısı, Svelte store'ları, Solid sinyalleri) sarmalayın.

Topluluk paketleri olan `netron-vue` / `netron-svelte`, `netron-react`'ın API'sini birebir yansıtabilir. Bunlar yayınlanana kadar `netron-browser`'ın doğrudan API'si tüm çatılarda çalışır.

## Tasarım sistemi — `@omnitron-dev/prism` (isteğe bağlı, React) {#design-system--omnitron-devprism-optional-react}

50'den fazla MUI v9 bileşeni, şema duyarlı formlar, tema. MUI v9 React tabanlı olduğu için **yalnızca React** içindir.

```bash
pnpm add @omnitron-dev/prism
```

→ Tam başvuru dokümantasyonu: [Prism](../frontend/prism).

## Dokümantasyon yayınlama — Lumen (isteğe bağlı) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Tam başvuru dokümantasyonu: [Lumen genel bakış](../lumen/overview.md).

## Yardımcı araçlar (isteğe bağlı) {#utilities-optional}

Dahili olarak kullanılan ve yeniden kullanılabilen çatıdan bağımsız altı paket:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Tam başvuru dokümantasyonu: [Yardımcı araçlar](../utilities).

## Test yardımcı araçları (yalnızca geliştirme) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Çalışma zamanları arası test temel bileşenleri — tek kaynaktan Node + Bun + Deno. → [Test](../testing).

## Süpervizör (isteğe bağlı) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

Uygulama süpervizörü + CLI + web konsolu + MCP sunucusu. **İsteğe bağlıdır.** Yalnızca tek bir Titan uygulamasının sınırlarını aştığınızda kurun — bkz. [Titan ve Omnitron karşılaştırması](../foundations/titan-vs-omnitron.md).

Proje yerelinde bir CLI için paketi yapılandırılmış çalışma alanına kurun. Herhangi bir servisi başlatmadan önce sürümü kontrol edin.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Global bir komut için kayıt defterini açıkça belirtin.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Tam başvuru dokümantasyonu: [Omnitron](../omnitron/overview.md).

## Kurulum matrisleri — yaygın kurulumlar {#install-matrices--common-setups}

### Yalnızca backend servisi (RPC sunucusu, frontend yok) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

HTTP + WS + TCP + Unix aktarımlarına sahip sunucu taraflı Netron halihazırda `titan` içindedir — ek kurulum gerekmez.

### Backend + tarayıcı istemcisi (herhangi bir frontend çatısı) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React frontend {#backend--react-frontend}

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

İstemci paketi gerekmez. Çağırıcıda doğrudan `@omnitron-dev/titan/netron` kullanın — aynı API:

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
