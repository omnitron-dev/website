---
sidebar_position: 1
id: "tr/reference/packages"
slug: "/tr/docs/reference/packages"
title: "Paket Dizini"
description: "Monorepo'dan dağıtılan her paket, rolüne göre gruplandırılmıştır."
locale: "tr"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Paket Dizini {#package-index}

Bu paketler [özel Omnitron kayıt defterinden](../getting-started/package-registry.md) gelir. Kurulum komutlarını çalıştırmadan önce projenizi yapılandırın ve okuma erişimini doğrulayın.

Geliştirdiğiniz sistem bölümüne göre bir paket seçin. [API dizini](./api-index.mdx), dizine alınmış commit'teki genel giriş noktalarını ve sembol bildirimlerini listeler. Bir kaynak SDK veya karma sürümlü bir uygulama için [uyumluluk kılavuzuna](./compatibility.md) ve [bileşim sınırlarına](../foundations/composition.md) göz atın.

## Sunucu tarafı / Backend {#server-side--backend}

### Çekirdek framework {#core-framework}

| Paket | Ne işe yarar | Zorunlu mu? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend framework'ü — DI, modüller, yaşam döngüsü, **4 aktarım katmanının tümünü (HTTP/WS/TCP/Unix) yerleşik olarak içeren sunucu tarafı Netron**, doğrulama, hatalar | ✓ |

`@omnitron-dev/titan` **kendi kendine yeterlidir**. Tüm aktarım katmanları dahil
sunucu tarafı Netron, alt yol dışa aktarımları (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`) olarak paketin
içinde gelir. Sunucu için ek bir pakete gerek yoktur.

### Backend modülleri (isteğe bağlı) {#backend-modules-opt-in}

Aynı çalışma alanı sürümünden ayrı olarak kurulabilen paketler. Seçilen backend
için bildirilen eş bağımlılıkları (peers) ve isteğe bağlı sürücüleri kurun; paket
sınırından bağımsız sürüm uyumluluğu çıkarımında bulunmayın.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT kimlik doğrulama (HS256 / RS256 / ES256, JWKS, token önbelleği) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU ve isteğe bağlı olarak çağıran tarafından sağlanan L2 bağdaştırıcısı |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrasyonlar + RLS eklentisi |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis destekli servis keşfi + heartbeat'ler |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Geçmiş destekli süreç içi olay veri yolu |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sağlık + hazırlık yoklamaları (k8s uyumlu) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Dağıtık Redis kilitleri (Lua betikleri, UUID sahipliği) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan üzerinde barındırılan belge servisleri, erişim filtreleme, canlı düzenleme ve MCP bağdaştırıcısı |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP servisi, şablonlar ve isteğe bağlı kalıcı SQL outbox worker'ı |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Yerleşik sayaçlar / gauge'lar / histogramlar ve zaman serisi depolama; isteğe bağlı metin dışa aktarımı |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Çok kanallı teslimat + DLQ + rotif mesajlaşma |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Süreç yöneticisi / worker havuzları / otomatik ölçeklendirme |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis istemcisi (küme, sentinel, adlandırılmış örnekler) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Yerel ve S3 nesne bağdaştırıcıları |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Kalıcılık destekli cron / interval / timeout |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Depola ve ilet telemetrisi (WAL destekli) |

## Tarayıcı tarafı / Frontend {#browser-side--frontend}

| Paket | Framework | Ne zaman gerekli |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Framework bağımsız** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Bir Titan backend'ini çağıran bir tarayıcı istemcisi geliştiriyorsanız |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Yalnızca React** — netron-browser üzerinde isteğe bağlı katman | Frontend'iniz React kullanıyorsa |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Yalnızca React** — MUI v9 tasarım sistemi | Frontend'iniz React kullanıyorsa ve hazır bileşenler istiyorsanız |

**Kullanım matrisi:**

| Frontend yığını | Kurulum |
| -------------- | ------- |
| Vanilla JS / TypeScript | Yalnızca `netron-browser` |
| Vue 3 | Yalnızca `netron-browser` (`reactive`/`ref` ile sarmalayın) |
| Svelte | Yalnızca `netron-browser` (store'lar ile sarmalayın) |
| Solid | Yalnızca `netron-browser` (signal'lar ile sarmalayın) |
| Angular | Yalnızca `netron-browser` (servisler / RxJS ile sarmalayın) |
| Lit | Yalnızca `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ isteğe bağlı `prism`) |
| Web Worker | Yalnızca `netron-browser` |

## Dokümantasyon ve yayımlama (Lumen) {#documentation-and-publishing-lumen}

| Paket | Rol |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Statik dokümantasyon derleyicisi, korpus grafı, doğrulama kapıları, Pagefind araması ve CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX ayrıştırıcısı, tipli AST, HTML/Markdown/Typst dönüşümleri, kod vurgulama, diyagramlar ve MCP sözleşmesi |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Dokümantasyon düzenleri, yerelleştirilmiş arama iletişim kutusu ve seçici island hidrasyonu çalışma zamanı |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Docusaurus içerik taşıma ve rota/çapa sözleşmesi karşılaştırması |

## Denetleyici (isteğe bağlı) {#supervisor-opt-in}

| Paket | Ne işe yarar |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Uygulama denetleyicisi + CLI + web konsolu + MCP sunucusu. İsteğe bağlı. Bkz. [Titan ve Omnitron](../foundations/titan-vs-omnitron.md). |

## Paylaşılan yardımcı araçlar (framework bağımsız) {#shared-utilities-framework-agnostic}

Odaklanmış paketler. Yukarıdakilerin tümü tarafından dahili olarak kullanılır;
Omnitron dışındaki projelerde de yeniden kullanılabilir.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Bağımlılıksız roller, izin katalogları ve derlenmiş kontroller |
| [`@omnitron-dev/common`](../utilities/common.md) | Tip yüklemleri, promise yardımcıları, nesne araçları, veri yapıları |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Çakışmaya dayanıklı, URL dostu benzersiz kimlikler |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Paralel/seri/reduce destekli asenkron olay yayıcı |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Yerleşik JS tipleriyle (Date, Map, Set, BigInt, Error) genişletilebilir MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Bilgi tabanı çerçevesi (`omnitron kb mcp` komutuna güç verir) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Çalışma zamanları arası test yardımcı araçları (Node + Bun + Deno) |

### Paylaşılan iç bileşenler {#shared-internals}

İki paket daha mevcuttur ve yayımlanmaktadır, ancak ikisini de doğrudan
kurmazsınız: `titan` ve `netron-browser` her ikisi de bunlara bağımlıdır ve
asıl amaç da budur — her biri, ağın iki yanında birbirinden sapmaya meyilli
bir çift kopya olmaktan çıkıp tek bir tanım haline getirilmiştir.

| Paket | Amaç |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Kablo paketleri, servis tanımları, tanımlayıcılar ve paylaşılan hata hiyerarşisi. Bağımlılıksızdır |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Ortamdan bağımsız HTTP temel bileşenleri — önbellek yöneticisi, yeniden deneme yöneticisi, sorgu oluşturucu, yapılandırılabilir istek vekili |

Sürümleri, kendilerini tüketen paketlerle birlikte ilerler; bunları değil,
tüketen paketleri sabitleyin.

Bu paketler için [Protokol ve HTTP temel bileşenleri](./protocol.md) sayfasına,
bildirilen tüm giriş noktaları için ise [API dizini](./api-index.mdx) sayfasına bakın.

## Lisans {#license}

Tüm paketlerde MIT lisansı geçerlidir.

## Kurulum matrisleri {#install-matrices}

### Yalnızca backend servisi {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + tarayıcı istemcisi (herhangi bir framework) {#backend--browser-client-any-framework}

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
- [Titan ve Omnitron](../foundations/titan-vs-omnitron.md) — Omnitron olmadan nelerin çalıştığı
- [Mimari](../foundations/architecture.md) — katmanların nasıl bir araya geldiği
- [Karşılaştırma](../comparison.md) — alternatif yığınlara kıyasla
