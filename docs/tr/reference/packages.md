---
sidebar_position: 1
id: "tr/reference/packages"
slug: "/tr/docs/reference/packages"
title: "Paket Dizini"
description: "Monorepo'dan dağıtılan tüm paketler, rollerine göre gruplandırılmıştır."
locale: "tr"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Paket Dizini {#package-index}

Bu paketler [özel Omnitron kayıt defterinden](../getting-started/package-registry.md) gelir. Kurulum komutlarını çalıştırmadan önce projenizi yapılandırın ve okuma erişimini kontrol edin.

Geliştirdiğiniz sistemin bölümüne göre bir paket seçin. [API dizini](./api-index.mdx), dizine eklenen commit'teki genel giriş noktalarını ve sembol bildirimlerini listeler. Bir kaynak SDK veya karma sürümlü bir uygulama için [uyumluluk kılavuzuna](./compatibility.md) ve [bileşim sınırlarına](../foundations/composition.md) göz atın.

## Sunucu Tarafı / Backend {#server-side--backend}

### Çekirdek Çatı {#core-framework}

| Paket | Ne İşe Yarar | Zorunlu mu? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend çatısı — DI, modüller, yaşam döngüsü, **4 aktarımın tümünü (HTTP/WS/TCP/Unix) yerleşik olarak içeren sunucu tarafı Netron**, doğrulama, hatalar | ✓ |

`@omnitron-dev/titan` **kendi kendine yeterlidir**. Tüm aktarımlar
dahil olmak üzere sunucu tarafı Netron, alt yol dışa aktarımları
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`)
olarak paket içinde gelir. Sunucu için ek bir pakete gerek yoktur.

### Backend Modülleri (İsteğe Bağlı) {#backend-modules-opt-in}

Aynı çalışma alanı sürümünden ayrı olarak kurulabilen paketler. Seçilen
backend için bildirilen eş (peer) bağımlılıkları ve isteğe bağlı sürücüleri
kurun; paket sınırından bağımsız sürüm uyumluluğu çıkarımı yapmayın.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS kimlik doğrulaması (HS256 / RS256 / ES256), shared-session, session-authority ve `service-token` ön tanımları, cookie/bearer token aktarımları ve sahip kurtarma (owner recovery) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU ve isteğe bağlı çağıran tarafından sağlanan L2 adaptörü |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + geçişler (migrations) + RLS eklentisi |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis destekli servis keşfi + yaşam sinyalleri (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Geçmiş destekli süreç içi olay veri yolu (event bus) |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sağlık + hazırlık yoklamaları (k8s biçimli) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Dağıtık Redis kilitleri (Lua betikleri, UUID sahipliği) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan üzerinde barındırılan doküman servisleri, erişim filtreleme, canlı düzenleme ve MCP adaptörü |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP servisi, şablonlar ve isteğe bağlı kalıcı SQL outbox çalışanı (worker) |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Yerleşik sayaçlar (counters) / göstergeler (gauges) / histogramlar ve zaman serisi depolama; isteğe bağlı metin dışa aktarma |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Çok kanallı teslimat + DLQ + rotif mesajlaşma |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Süreç yöneticisi / çalışan havuzları / otomatik ölçeklendirme |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / kayan pencere (sliding-window) / sabit pencere (fixed-window) |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis istemcisi (kümeler, sentinel, adlandırılmış örnekler) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Yerel ve S3 nesne adaptörleri |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Kalıcılık destekli cron / aralık (interval) / zaman aşımı (timeout) |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Depola ve ilet telemetrisi (WAL destekli) |

## Tarayıcı Tarafı / Frontend {#browser-side--frontend}

| Paket | Çatı | Ne Zaman Gereklidir |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Çatıdan bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bir Titan backend'ini çağıran bir tarayıcı istemcisi geliştiriyorsanız |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Yalnızca React** — netron-browser üzerinde isteğe bağlı katman | Frontend'iniz React kullanıyorsa |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Yalnızca React** — MUI v9 tasarım sistemi | Frontend'iniz React kullanıyorsa ve hazır bileşenler istiyorsanız |

**Kullanım matrisi:**

| Frontend yığını | Kurulum |
| -------------- | ------- |
| Vanilla JS / TypeScript | Yalnızca `netron-browser` |
| Vue 3 | Yalnızca `netron-browser` (`reactive`/`ref` içine sarın) |
| Svelte | Yalnızca `netron-browser` (store'lar içine sarın) |
| Solid | Yalnızca `netron-browser` (signal'lar içine sarın) |
| Angular | Yalnızca `netron-browser` (servisler / RxJS içine sarın) |
| Lit | Yalnızca `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ isteğe bağlı `prism`) |
| Web Worker | Yalnızca `netron-browser` |

## Dokümantasyon ve Yayımlama (Lumen) {#documentation-and-publishing-lumen}

| Paket | Rol |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Statik dokümantasyon derleyicisi, derlem grafiği (corpus graph), doğrulama kapıları, Pagefind araması ve CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX ayrıştırıcı, tiplenmiş AST, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, diyagramlar ve MCP sözleşmesi |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Dokümantasyon düzenleri, yerelleştirilmiş arama iletişim kutusu ve seçici ada hidrasyonu (selective island hydration) çalışma zamanı |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus içerik geçişi ve rota/çapa sözleşmesi karşılaştırması |

## Gözetmen (İsteğe Bağlı) {#supervisor-opt-in}

| Paket | Ne İşe Yarar |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Uygulama gözetmeni + CLI + web konsolu + MCP sunucusu. İsteğe bağlı. Bkz. [Titan ve Omnitron](../foundations/titan-vs-omnitron.md). |

## Paylaşılan Yardımcı Araçlar (Çatıdan Bağımsız) {#shared-utilities-framework-agnostic}

Odaklanmış paketler. Yukarıdakilerin tümü tarafından dahili olarak
kullanılır; Omnitron dışı projelerde de yeniden kullanılabilir.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Bağımlılıksız roller, izin katalogları ve derlenmiş kontroller |
| [`@omnitron-dev/common`](../utilities/common.md) | Tür yüklemleri (type predicates), promise yardımcıları, nesne araçları, veri yapıları |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Çakışmaya dayanıklı, URL güvenli benzersiz kimlikler |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Paralel/seri/reduce destekli eşzamansız olay yayıcı (event emitter) |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Yerel JS türleriyle (Date, Map, Set, BigInt, Error) genişletilebilir MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Bilgi tabanı çatısı (`omnitron kb mcp` komutuna temel sağlar) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Çalışma zamanları arası test yardımcı araçları (Node + Bun + Deno) |

### Paylaşılan İç Bileşenler {#shared-internals}

Yayımlanan iki paket daha vardır ancak bunların hiçbirini doğrudan
kurmazsınız: hem `titan` hem de `netron-browser` bunlara bağımlıdır ve
asıl amaç da budur — her biri, eskiden hattın iki yanında birbirinden
uzaklaşan bir çift kopya olan şeyin tek bir tanımıdır.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | İletim paketleri, servis tanımları, tanımlayıcılar ve paylaşılan hata hiyerarşisi. Bağımlılıksız |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Ortamdan bağımsız HTTP ilkelleri — önbellek yöneticisi, yeniden deneme yöneticisi, sorgu oluşturucu, yapılandırılabilir istek vekili (request proxy) |

Sürümleri, kendilerini tüketen paketlerle birlikte ilerler; bunları
değil, tüketen paketleri sabitleyin.

Bu paketler için [Protokol ve HTTP ilkeleri](./protocol.md) sayfasına ve
bildirilen tüm giriş noktaları için [API dizini](./api-index.mdx) sayfasına bakın.

## Lisans {#license}

Tüm paketlerde MIT.

## Kurulum Matrisleri {#install-matrices}

### Yalnızca Backend Servisi {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + Tarayıcı İstemcisi (Herhangi Bir Çatı) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React Frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Tam Omnitron Gözetimli Platform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Ayrıca Bakınız {#see-also}

- [Kurulum](../getting-started/installation.md) — ayrıntılı kurulum yolları + alt yol içe aktarımları
- [Titan ve Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron olmadan nelerin çalıştığı
- [Mimari](../foundations/architecture.md) — katmanların nasıl bir araya geldiği
- [Karşılaştırma](../comparison.md) — alternatif yığınlarla karşılaştırma
