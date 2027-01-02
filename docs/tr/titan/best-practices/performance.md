---
sidebar_position: 4
id: "tr/titan/best-practices/performance"
slug: "/tr/docs/titan/best-practices/performance"
title: "Performans"
description: "Titan uygulamalarının gecikme ve iş hacmi kazandığı veya kaybettiği noktalar."
locale: "tr"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Performans {#performance}

Titan'ın framework maliyeti düşüktür. Performans sorunlarının çoğu
kendi kodunuzda veya bağımlılıklarınızda yer alır. Bu sayfa, framework'ün
katkısını ve sizin sorumluluğunuzda olan kısımları ele alır.

## Framework'ün zaman harcadığı yerler {#where-the-framework-spends-time}

Her Netron çağrısı için framework şunları ekler:

| Adım                                 | Tipik maliyet     |
| ------------------------------------ | ----------------- |
| Transport alımı + çözme              | 5–15 µs           |
| Servis tanımlayıcı araması           | <1 µs             |
| Doğrulama (tipik şema)               | 1–5 µs            |
| Metot yönlendirme                    | <1 µs             |
| Sonuç kodlama + transport gönderimi  | 5–15 µs           |

Çağrı başına toplam framework ek yükü: yaklaşık 15–40 µs.

Tek bir veritabanı sorgusu yapan bir metot için darboğaz veritabanıdır —
framework ek yükü görünmez. Hiçbir şey yapmayan bir metot için (bir
health check) framework ek yükü baskındır. Yanlış katmanı optimize
etmeyin.

## Sizin sorumluluğunuzda olanlar {#whats-on-you}

### Veritabanı sorguları {#database-queries}

En yaygın tekil performans sorunu. Örüntüler:

- **N+1.** Bir liste yükleyip ardından her öğe için bir sorgu çalıştırmak.
  Join veya toplu yükleme (batch load) kullanın.
- **Eksik indeksler.** Büyük tablolarda yavaş sorgular. Profilleme yapın
  ve sıcak yollar için indeksler ekleyin.
- **Gereğinden fazla veri çekme.** Yalnızca üç sütuna ihtiyacınız varken
  geniş bir tabloda SELECT * çalıştırmak. İhtiyacınız olan sütunları açıkça seçin.

Framework bu konuda yardımcı olmaz. `titan-database` Kysely'yi dışa
aktarır; verimli sorgular yazın.

### Doğrulama ek yükü {#validation-overhead}

Önceden derlenmiş doğrulayıcılar hızlıdır (1–5 µs) ancak ücretsiz
değildir. Çok sıcak yollar için:

- Şemaları küçük tutun.
- Maliyetli iyileştirmelerden (`z.string().refine(asyncCheck)`) kaçının.
- Güvenilir dahili çağrılar için `@Validate` dekoratörünü atlayın
  (TypeScript türü zaten zorunlu kılar).

### Günlükleme {#logging}

Her log satırının maliyeti:

- Biçimlendirmek için ~1 µs (pino ile).
- Bir transport'a yazmak için ~5–10 µs.
- Bir işlemci (processor) çalışıyorsa daha fazla.

Sıkı bir döngüde saniyede 1000 log satırı sorun değildir; 1 milyon
satır ise sorundur. Döngü içi loglamayı `trace` seviyesine çekin
(production ortamında kapalıdır) veya örnekleme yapın.

### Önbellek {#cache}

Okuma yoğunluklu servisler için tek başına en büyük kazanç. LRU
katmanıyla `titan-cache`:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable`, **saniye** (milisaniye değil) cinsinden `ttl` ve önbellek
anahtarı için bir `keyGenerator` alır. %95'lik bir önbellek isabet
oranı veritabanı yükünüzü 20× azaltır. Bu zahmete değer.

## Ölçümleme {#measuring}

Ölçmediğiniz şeyi optimize edemezsiniz.

### Metot başına gecikme {#per-method-latency}

Bir servis metodu `@omnitron-dev/titan-metrics` paketinden `@TrackMetrics`
ile işaretlendiğinde, `titan-metrics` `rpc_requests_total` ile birlikte
`rpc_request_duration_seconds` histogramını (`method` etiketiyle) üretir.
p99 / p99.9 değerlerine bakın — ortalamalar kuyruk davranışını gizler.

### Çağrı başına profilleme {#per-call-profiling}

Belirli bir yavaş metot için, izleme bağlamının her birine yayılması
amacıyla alt işlemleri alt span'lerle sarmalayın:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` bir alt `TraceContext` döndürür; `withTrace` bunu
sarmalanan iş için yükler. Titan'ın izleme katmanı yalnızca yayılım
amaçlıdır — span zamanlaması ve dışa aktarım, zamanın nereye gittiğini
gösteren ve üste eklenen bir telemetri katmanından (relay modülü veya
bir OTel sink) gelir.

### Süreç düzeyinde profilleme {#process-level-profiling}

Node.js yerleşik CPU profilleme özelliğine sahiptir:

```bash
node --prof src/main.js
```

Tüm uygulama genelinde sıcak fonksiyonları bulmak için kullanın. İnsan
tarafından okunabilir çıktı için `--prof-process` ile birleştirin.

Production ortamı için güvenli profilleme adına `clinic.js` veya `0x`
kullanın.

## Dikey ve yatay ölçeklendirme {#scaling-vertically-vs-horizontally}

Tek bir Titan uygulaması, mütevazı bir makinede saniyede birkaç bin
çağrıyı rahatlıkla karşılayabilir. Daha fazlasına ihtiyacınız olduğunda:

- **Dikey olarak.** Daha büyük makine, `titan-pm` aracılığıyla daha fazla worker.
- **Yatay olarak.** Bir yük dengeleyici arkasında daha fazla örnek (instance).

Her ikisi de uygundur. Framework varsayılan olarak durumsuzdur
(singleton'lar istek durumunu değil altyapıyı tutar); yatay
ölçeklendirme kolay yoldur.

## Anti-pattern'ler {#anti-patterns}

- **Erken optimizasyon.** Ölçmediğiniz şeyi ayarlamaya çalışmayın.
- **Her şeyi önbelleğe alma.** Karmaşıklık ve önbellek geçersiz kılma
  hataları ekler. Yalnızca sıcak yolları önbelleğe alın.
- **Node içinde iş parçacığı kullanımı.** Gerçek CPU yoğunluklu işler
  için `titan-pm` üzerinden worker thread'leri kullanın. Servis kodunda
  doğrudan ham `Worker` kullanmayın.
- **Tek bir devasa Singleton durumu.** Bir singleton içindeki 1 GB'lık
  önbellek, 1 GB'lık heap anlamına gelir. Harici önbellek (Redis
  katmanı) veya sınırlandırılmış LRU kullanın.

## Ayrıca okuyun {#read-also}

- [titan-cache](../modules/cache) — önbellekleme stratejileri.
- [titan-pm](../modules/pm) — CPU işleri için worker havuzları.
- [Dayanıklılık / Zaman Aşımı](../resilience/timeout.md) — sınırlandırılmış
  dış çağrılar.

[En iyi uygulamalar](/tr/docs/titan/best-practices) servis yapısı, hatalar, gözlemlenebilirlik ve performans hakkındaki kılavuzları bir araya getirir.
