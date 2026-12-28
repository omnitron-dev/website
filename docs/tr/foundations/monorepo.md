---
sidebar_position: 3
id: "tr/foundations/monorepo"
slug: "/tr/docs/foundations/monorepo"
title: "Monorepo Yapısı"
description: "Omnitron kaynak deposundaki denetleyiciyi, herkese açık paketleri, derleme görevlerini ve testleri bulun."
locale: "tr"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Monorepo Yapısı {#monorepo-layout}

<https://github.com/omnitron-dev/omni> adresindeki Omnitron kaynak ağacı.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Denetleyici (supervisor), CLI ve kontrol düzlemi
    - `webapp/` — Kendi çalışma alanı olarak kayıtlı Console
- `packages/`
  - `titan/` — Uygulama yaşam döngüsü, bağımlılık enjeksiyonu ve Netron çekirdeği
  - `titan-auth/` — Kimlik doğrulama
  - `titan-cache/` — Önbellekleme
  - `titan-database/` — Kysely entegrasyonu ve veritabanı geçişleri
  - `titan-discovery/` — Servis keşfi
  - `titan-events/` — Olay veri yolu (event bus)
  - `titan-health/` — Sağlık göstergeleri
  - `titan-lock/` — Dağıtık kilitler
  - `titan-lumen/` — Yetkili belge servisleri ve kalıcı içerik üretimi
  - `titan-mailer/` — E-posta gönderimi
  - `titan-metrics/` — Metrik toplama ve kalıcı depolama
  - `titan-notifications/` — Bildirim kanalları
  - `titan-pm/` — Süreç yönetimi
  - `titan-ratelimit/` — Hız sınırlama
  - `titan-redis/` — Redis entegrasyonu
  - `titan-scheduler/` — Zamanlanmış görevler
  - `titan-storage/` — Depolama sözleşmeleri ve bağdaştırıcıları
  - `titan-telemetry-relay/` — Kalıcı telemetri iletimi
  - `prism/` — Paylaşılan React bileşenleri ve tasarım sistemi
  - `lumen/` — Dokümantasyon derlemeleri, CLI ve statik site oluşturma
  - `lumen-ast/` — Belge derleyicisi ve HTML, Markdown ile Typst çıktısı
  - `lumen-ui/` — Dokümantasyon gezinmesi ve etkileşimli bileşenler
  - `lumen-migrate/` — Dokümantasyon taşıma araçları
  - `netron-browser/` — Tarayıcı RPC istemcisi
  - `netron-http-core/` — Paylaşılan HTTP aktarım sözleşmeleri
  - `netron-protocol/` — Paylaşılan iletim protokolü (wire protocol)
  - `netron-react/` — React RPC entegrasyonu
  - `access/` — Paylaşılan erişim kontrolü temelleri
  - `common/` — Paylaşılan yardımcı araçlar
  - `cuid/` — Benzersiz tanımlayıcılar
  - `eventemitter/` — Eşzamanlı ve eşzamansız olaylar
  - `msgpack/` — MessagePack serileştirme
  - `testing/` — Test yardımcıları ve çalışma zamanı bağdaştırıcıları
  - `kb/` — Bilgi tabanı araçları
- `tools/` — Dahili depo araçları (`tools/lint` gibi)
- `.xec/` — Depo ve sürüm komutları
- `pnpm-workspace.yaml` — Çalışma alanı ve bağımlılık politikaları
- `turbo.json` — Görev grafiği ve önbellek yapılandırması
- `package.json` — Depo giriş noktaları
:::

## Çalışma alanı sınırları {#workspace-boundaries}

`pnpm-workspace.yaml` dört çalışma alanı (workspace) glob kalıbı tanımlar:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Web konsolu `omnitron` uygulamasının ağaç yapısı içinde yer alsa da kendi başına bir çalışma alanı olduğu için açıkça kayıtlıdır.

## Derleme orkestrasyonu {#build-orchestration}

Xec, depo doğrulama ve sürüm süreçlerini orkestre eder. Turbo, `turbo.json` içinde tanımlanan paket görev grafiğini ve derleme önbelleğini sağlar. Odaklanmış geliştirme çalışmaları için paket betikleri de kullanılabilir durumdadır:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Paket bağımsızlığı {#package-independence}

`packages/` içindeki her paket bağımsız olarak yayınlanır. Bir tüketici yalnızca ihtiyaç duyduğu paketi projeye dahil eder; `@omnitron-dev/titan` içindeki hiçbir şey `@omnitron-dev/prism` paketini içe aktarmaz veya bunun tersi de geçerli değildir.

Titan modülleri kendi bağımlılıklarını ve eş gereksinimlerini (peer requirements) kendileri tanımlar. Uygulamanın ihtiyaç duyduğu entegrasyonları seçin; örneğin `titan-cache`, `titan-database` paketini gerektirmez. Kesin sözleşmesi için her paketin manifest dosyasına bakın.
