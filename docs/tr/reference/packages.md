---
sidebar_position: 1
id: "tr/reference/packages"
slug: "/tr/docs/reference/packages"
title: "Paket Dizini"
description: "Monorepodan yayınlanan her paket, görevine göre gruplandırılmıştır."
locale: "tr"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Paket Dizini {#package-index}

Bu paketler [özel Omnitron kayıt defterinden](../getting-started/package-registry.md) gelir. Kurulum komutlarını çalıştırmadan önce projenizi yapılandırın ve okuma erişimini doğrulayın.

Geliştirdiğiniz sistem bölümüne göre bir paket seçin. [API dizini](./api-index.mdx), dizine eklenen commit itibarıyla genel giriş noktalarını ve sembol bildirimlerini listeler. Bir kaynak SDK veya karma sürümlü bir uygulama için [uyumluluk kılavuzuna](./compatibility.md) ve [bileşim sınırlarına](../foundations/composition.md) göz atın.

## Sunucu Tarafı / Backend {#server-side--backend}

### Çekirdek çatı {#core-framework}

| Paket | Açıklama | Gerekli mi? |
| ----- | -------- | :---------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend çatısı — DI, modüller, yaşam döngüsü, **yerleşik 4 aktarım katmanının tümüyle (HTTP/WS/TCP/Unix) sunucu tarafı Netron**, doğrulama, hatalar | ✓ |

`@omnitron-dev/titan` **kendi kendine yeterlidir**. Tüm aktarım katmanları
dahil sunucu tarafı Netron, alt yol dışa aktarımları
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`)
olarak içinde gelir. Sunucu için ek bir pakete gerek yoktur.

### Backend modülleri (isteğe bağlı) {#backend-modules-opt-in}

Aynı çalışma alanı sürümünden ayrı ayrı kurulabilen paketler. Seçilen backend
için bildirilen eş bağımlılıkları (peer dependencies) ve isteğe bağlı sürücüleri
kurun; paket sınırından bağımsız sürüm uyumluluğu çıkarımı yapmayın.

| Paket | Amaç |
| ----- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT kimlik doğrulaması (HS256 / RS256 / ES256, JWKS, belirteç önbelleği) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU ve isteğe bağlı çağıran tarafından sağlanan L2 bağdaştırıcısı |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migration'lar + RLS eklentisi |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis tabanlı servis keşfi + nabız (heartbeat) sinyalleri |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Geçmiş kayıtlı süreç içi olay veri yolu |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sağlık + hazırlık yoklamaları (k8s uyumlu) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Dağıtık Redis kilitleri (Lua betikleri, UUID sahipliği) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Titan üzerinde barındırılan belge servisleri, erişim filtreleme, canlı düzenleme ve MCP bağdaştırıcısı |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP servisi, şablonlar ve isteğe bağlı kalıcı SQL giden kutusu (outbox) çalışanı |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Yerel sayaçlar / göstergeler / histogramlar ve zaman serisi depolama; isteğe bağlı metin dışa aktarımı |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Çok kanallı teslimat + DLQ + rotif mesajlaşma |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Süreç yöneticisi / çalışan havuzları / otomatik ölçekleme |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window hız sınırlama |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis istemcisi (kümeler, sentinel, adlandırılmış örnekler) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Yerel ve S3 nesne depolama bağdaştırıcıları |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Kalıcılığa sahip cron / aralık / zaman aşımı zamanlayıcısı |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Depola ve ilet telemetrisi (WAL tabanlı) |

## Tarayıcı Tarafı / Frontend {#browser-side--frontend}

| Paket | Çatı | Ne zaman gerekli |
| ----- | ---- | ---------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Çatıdan bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bir Titan backend'ini çağıran tarayıcı istemcisi geliştiriyorsanız |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Yalnızca React** — netron-browser üzerinde isteğe bağlı katman | Frontend'iniz React kullanıyorsa |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Yalnızca React** — MUI v9 tasarım sistemi | Frontend'iniz React kullanıyorsa ve hazır bileşenler istiyorsanız |

**Kullanım matrisi:**

| Frontend yığını | Kurulacak paketler |
| --------------- | ------------------ |
| Vanilla JS / TypeScript | Yalnızca `netron-browser` |
| Vue 3 | Yalnızca `netron-browser` (`reactive`/`ref` ile sarmalayın) |
| Svelte | Yalnızca `netron-browser` (store'lar ile sarmalayın) |
| Solid | Yalnızca `netron-browser` (signal'lar ile sarmalayın) |
| Angular | Yalnızca `netron-browser` (servisler / RxJS ile sarmalayın) |
| Lit | Yalnızca `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ isteğe bağlı `prism`) |
| Web Worker | Yalnızca `netron-browser` |

## Gözetmen (isteğe bağlı) {#supervisor-opt-in}

| Paket | Açıklama |
| ----- | -------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Uygulama gözetmeni + CLI + web konsolu + MCP sunucusu. İsteğe bağlıdır. Bkz. [Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md). |

## Paylaşılan yardımcı araçlar (çatıdan bağımsız) {#shared-utilities-framework-agnostic}

Odaklanmış paketler. Yukarıdaki tüm bileşenler tarafından dahili
olarak kullanılır; Omnitron dışı projelerde de yeniden kullanılabilir.

| Paket | Amaç |
| ----- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Bağımlılıksız roller, izin katalogları ve derlenmiş kontroller |
| [`@omnitron-dev/common`](../utilities/common.md) | Tür yüklemleri (type predicates), promise yardımcıları, nesne araçları, veri yapıları |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Çakışmaya dayanıklı, URL uyumlu benzersiz kimlikler |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Paralel/seri/indirgeme destekli asenkron olay yayıcı |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Yerel JS türleriyle (Date, Map, Set, BigInt, Error) genişletilebilir MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Bilgi tabanı çatısı (`omnitron kb mcp` komutunun temelini oluşturur) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Çalışma zamanları arası test araçları (Node + Bun + Deno) |

### Paylaşılan dahili paketler {#shared-internals}

Yayınlanmış iki paket daha vardır, ancak bunların ikisini de
doğrudan kurmazsınız: hem `titan` hem de `netron-browser` bunlara
bağımlıdır ve asıl amaç da budur — her biri, eskiden iletişim
hattının iki tarafında birbirinden uzaklaşan bir kopya çifti olan
yapıların tekil birer tanımıdır.

| Paket | Amaç |
| ----- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Aktarım paketleri, servis tanımları, tanımlayıcılar ve paylaşılan hata hiyerarşisi. Bağımlılıksızdır |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Ortamdan bağımsız HTTP temel yapı taşları — önbellek yöneticisi, yeniden deneme yöneticisi, sorgu oluşturucu, yapılandırılabilir istek vekili |

Sürümleri, kendilerini tüketen paketlerle birlikte ilerler;
bu paketleri değil, tüketen paketlerin sürümlerini sabitleyin.

Bu paketler için [Protokol ve HTTP temel yapı taşları](./protocol.md) sayfasına ve
bildirilen tüm giriş noktaları için [API dizini](./api-index.mdx) sayfasına bakın.

## Lisans {#license}

Tüm paketlerde MIT.

## Kurulum matrisleri {#install-matrices}

### Yalnızca backend servisi {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + tarayıcı istemcisi (herhangi bir çatı) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Tam Omnitron gözetimli platform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Ayrıca bkz. {#see-also}

- [Kurulum](../getting-started/installation.md) — ayrıntılı kurulum yolları + alt yol içe aktarımları
- [Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md) — Omnitron olmadan neler çalışır
- [Mimari](../foundations/architecture.md) — katmanların nasıl bir araya geldiği
- [Karşılaştırma](../comparison.md) — alternatif yığınlara kıyasla
