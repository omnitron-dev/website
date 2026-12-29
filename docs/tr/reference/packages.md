---
sidebar_position: 1
id: "tr/reference/packages"
slug: "/tr/docs/reference/packages"
title: "Paket Dizini"
description: "Monorepo'dan dağıtılan tüm paketler, rollerine göre gruplandırılmıştır."
locale: "tr"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# Paket Dizini {#package-index}

Bu paketler [özel Omnitron kayıt defterinden](../getting-started/package-registry.md) gelir. Kurulum komutlarını çalıştırmadan önce projenizi yapılandırın ve okuma erişimini doğrulayın.

Paket seçiminizi sistemin geliştirdiğiniz bölümüne göre yapın. [API dizini](./api-index.mdx), dizine eklenen commit'teki herkese açık giriş noktalarını ve sembol bildirimlerini listeler. Kaynak SDK veya karma sürümlü bir uygulama için [uyumluluk kılavuzuna](./compatibility.md) ve [bileşim sınırlarına](../foundations/composition.md) göz atın.

## Sunucu Tarafı / Backend {#server-side--backend}

### Çekirdek çatı {#core-framework}

| Paket | Ne işe yarar | Zorunlu mu? |
| ------- | ------------ | :---------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend çatısı — DI, modüller, yaşam döngüsü, **4 aktarım katmanının tümü (HTTP/WS/TCP/Unix) yerleşik sunucu tarafı Netron**, doğrulama, hatalar | ✓ |

`@omnitron-dev/titan` **kendi kendine yeterlidir**. Tüm aktarım katmanları dahil olmak üzere sunucu tarafı Netron, alt yol dışa aktarımları (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`) olarak doğrudan içinde gelir. Sunucu için ek bir paket gerekmez.

### Backend modülleri (isteğe bağlı) {#backend-modules-opt-in}

Aynı çalışma alanı sürümünden ayrı ayrı kurulabilen paketlerdir. Seçilen backend için bildirilen eş (peer) bağımlılıkları ve isteğe bağlı sürücüleri kurun; paket sınırına bakarak bağımsız sürüm uyumluluğu çıkarımında bulunmayın.

| Paket | Amaç |
| ------- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS kimlik doğrulama (HS256 / RS256 / ES256), paylaşılan oturum ve oturum otoritesi ön ayarları, çerez/bearer token aktarımları ve sahip kurtarma |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU ve isteğe bağlı olarak çağıran tarafından sağlanan L2 bağdaştırıcısı |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migration'lar + RLS eklentisi |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis destekli servis keşfi + yaşam sinyalleri (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Geçmiş kayıtlı süreç içi olay veri yolu |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sağlık + hazırlık yoklamaları (k8s uyumlu) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Dağıtık Redis kilitleri (Lua betikleri, UUID sahipliği) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan üzerinde barındırılan doküman servisleri, erişim filtreleme, canlı düzenleme ve MCP bağdaştırıcısı |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP servisi, şablonlar ve isteğe bağlı kalıcı SQL giden kutusu (outbox) çalışanı |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Yerleşik sayaçlar / göstergeler (gauges) / histogramlar ve zaman serisi depolama; isteğe bağlı metin dışa aktarımı |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Çok kanallı teslimat + DLQ + rotif mesajlaşma |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Süreç yöneticisi / çalışan havuzları / otomatik ölçeklendirme |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / kayan pencere / sabit pencere hız sınırlaması |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis istemcisi (kümeler, sentinel, adlandırılmış örnekler) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Yerel ve S3 nesne depolama bağdaştırıcıları |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Kalıcılık destekli cron / aralık / zaman aşımı zamanlayıcısı |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Depola ve ilet (store-and-forward) telemetrisi (WAL destekli) |

## Tarayıcı Tarafı / Frontend {#browser-side--frontend}

| Paket | Çatı | Ne zaman gerekli |
| ------- | ---- | ---------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Çatıdan bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bir Titan backend'ini çağıran bir tarayıcı istemcisi geliştirirken |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Yalnızca React** — netron-browser üzerinde isteğe bağlı katman | Frontend'iniz React kullanıyorsa |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Yalnızca React** — MUI v9 tasarım sistemi | Frontend'iniz React kullanıyor ve hazır bileşenler istiyorsanız |

**Kullanım matrisi:**

| Frontend yığını | Kurulum |
| --------------- | ------- |
| Vanilla JS / TypeScript | Yalnızca `netron-browser` |
| Vue 3 | Yalnızca `netron-browser` (`reactive`/`ref` ile sarmalayın) |
| Svelte | Yalnızca `netron-browser` (store'lar ile sarmalayın) |
| Solid | Yalnızca `netron-browser` (signal'lar ile sarmalayın) |
| Angular | Yalnızca `netron-browser` (servisler / RxJS ile sarmalayın) |
| Lit | Yalnızca `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ isteğe bağlı `prism`) |
| Web Worker | Yalnızca `netron-browser` |

## Dokümantasyon ve yayınlama (Lumen) {#documentation-and-publishing-lumen}

| Paket | Rol |
| ------- | --- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Statik dokümantasyon derleyicisi, derlem (corpus) grafiği, doğrulama kapıları, Pagefind araması ve CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX ayrıştırıcısı, tipli AST, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, diyagramlar ve MCP sözleşmesi |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Dokümantasyon yerleşimleri, yerelleştirilmiş arama iletişim kutusu ve seçici ada hidrasyonu (island hydration) çalışma zamanı |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus içerik geçişi ve rota/çapa sözleşmesi karşılaştırması |

## Denetleyici (isteğe bağlı) {#supervisor-opt-in}

| Paket | Ne işe yarar |
| ------- | ------------ |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Uygulama denetleyicisi + CLI + web konsolu + MCP sunucusu. İsteğe bağlıdır. Bkz. [Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md). |

## Paylaşılan yardımcı araçlar (çatıdan bağımsız) {#shared-utilities-framework-agnostic}

Odaklı paketlerdir. Yukarıdakilerin tümü tarafından dahili olarak kullanılır; Omnitron dışındaki projelerde de yeniden kullanılabilir.

| Paket | Amaç |
| ------- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Bağımlılıksız roller, izin katalogları ve derlenmiş kontroller |
| [`@omnitron-dev/common`](../utilities/common.md) | Tip yüklemleri, promise yardımcıları, nesne araçları, veri yapıları |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Çakışmaya dayanıklı, URL güvenli benzersiz kimlikler |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Paralel/seri/reduce destekli asenkron olay yayıcı |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Yerel JS tiplerini (Date, Map, Set, BigInt, Error) destekleyen genişletilebilir MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Bilgi tabanı çatısı (`omnitron kb mcp` komutunun temelini oluşturur) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Çapraz çalışma zamanı test araçları (Node + Bun + Deno) |

### Paylaşılan iç bileşenler {#shared-internals}

İki paket daha mevcuttur ve yayınlanır, ancak ikisini de doğrudan kurmazsınız: hem `titan` hem de `netron-browser` bunlara bağımlıdır ve amaç da budur — her biri, önceden kablonun iki yanında birbirinden farklılaşan bir çift kopya iken artık tek bir tanımdır.

| Paket | Amaç |
| ------- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Kablo paketleri, servis tanımları, tanımlayıcılar ve paylaşılan hata hiyerarşisi. Bağımlılıksızdır |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Ortamdan bağımsız HTTP ilkelleri — önbellek yöneticisi, yeniden deneme yöneticisi, sorgu oluşturucu, yapılandırılabilir istek vekili |

Sürümleri, kendilerini tüketen paketlerle birlikte ilerler; bunları değil, tüketen paketleri sabitleyin.

Bu paketler için [Protokol ve HTTP ilkeleri](./protocol.md) sayfasına ve bildirilen tüm giriş noktaları için [API dizinine](./api-index.mdx) bakın.

## Lisans {#license}

Tüm paketlerde MIT lisansı geçerlidir.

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

### Tam Omnitron denetimli platform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Ayrıca bkz. {#see-also}

- [Kurulum](../getting-started/installation.md) — ayrıntılı kurulum yolları + alt yol içe aktarımları
- [Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md) — Omnitron olmadan nelerin çalıştığı
- [Mimari](../foundations/architecture.md) — katmanların nasıl bir araya geldiği
- [Karşılaştırma](../comparison.md) — alternatif yığınlarla karşılaştırma
