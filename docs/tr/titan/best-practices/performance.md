---
sidebar_position: 4
id: "tr/titan/best-practices/performance"
slug: "/tr/docs/titan/best-practices/performance"
title: "Performans"
description: "Titan uygulamalarının gecikme ve iş hacmi kazandığı veya kaybettiği noktalar."
locale: "tr"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Performans {#performance}

Titan'ın framework maliyeti düşüktür. Performans sorunlarının büyük çoğunluğu sizin kodunuzda veya bağımlılıklarınızda yer alır. Bu sayfa, framework'ün ne kadar yük getirdiğini ve sizin sorumluluğunuzda olan noktaları ele alır.

## Framework zamanı nerede harcar {#where-the-framework-spends-time}

Netron çağrısı başına framework şunları ekler:

| Adım                             | Tipik maliyet |
| -------------------------------- | ------------- |
| Taşıma alımı + çözümleme (decode) | 5–15 µs      |
| Servis tanımlayıcı araması       | <1 µs         |
| Doğrulama (tipik şema)           | 1–5 µs        |
| Metot yönlendirme                | <1 µs         |
| Sonuç kodlama + taşıma gönderimi | 5–15 µs       |

Çağrı başına toplam framework ek yükü: yaklaşık 15–40 µs.

Tek bir veritabanı sorgusu yapan bir metot için darboğaz veritabanıdır — framework ek yükü görünmez düzeydedir. Hiçbir şey yapmayan bir metot için (örneğin bir sağlık kontrolü) ise framework ek yükü baskın hale gelir. Yanlış katmanı optimize etmeyin.

## Sizin sorumluluğunuzda olanlar {#whats-on-you}

### Veritabanı sorguları {#database-queries}

En yaygın performans sorunu. Kalıplar:

- **N+1.** Bir listeyi yükleyip ardından her öğe için ayrı bir sorgu çalıştırmak. Join veya toplu yükleme (batch load) kullanın.
- **Eksik indeksler.** Büyük tablolarda yavaş çalışan sorgular. Sık kullanılan yolları profilleyip indeks ekleyin.
- **Aşırı veri çekme (Over-fetching).** Yalnızca üç sütuna ihtiyacınız varken geniş bir tabloda SELECT * kullanmak. İhtiyacınız olan alanları açıkça seçin (project).

Framework burada yardımcı olmaz. `titan-database`, Kysely'yi dışa aktarır; verimli sorgular yazın.

### Doğrulama ek yükü {#validation-overhead}

Önceden derlenmiş doğrulayıcılar hızlıdır (1–5 µs) ancak maliyetsiz değildir. Çok sık çağrılan yollar için:

- Şemaları küçük tutun.
- Pahalı iyileştirmelerden (refinement) kaçının (`z.string().refine(asyncCheck)`).
- Güvenilen dahili çağrılar için `@Validate` kullanmayın (TypeScript türü zaten zorunlu kılar).

### Günlükleme (Logging) {#logging}

Her log satırının maliyeti:

- Biçimlendirme için ~1 µs (pino ile).
- Bir taşıma katmanına (transport) yazma için ~5–10 µs.
- Bir işlemci (processor) çalışıyorsa daha fazla.

Sıkı bir döngüde saniyede 1000 log satırı sorun değildir; 1 milyon satır ise sorundur. Döngü içi günlüklemeyi `trace` seviyesine çekin (üretimde kapalıdır) veya örnekleme (sampling) kullanın.

### Önbellek {#cache}

Okuma ağırlıklı servisler için tek başına en büyük kazanç. LRU katmanıyla `titan-cache`:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable`, **milisaniye değil saniye** cinsinden `ttl` ve önbellek anahtarı için bir `keyGenerator` alır. %95'lik bir önbellek isabet oranı, veritabanı yükünüzü 20 kat azaltır. Bu zahmete değer.

## Ölçüm {#measuring}

Ölçmediğiniz şeyi optimize edemezsiniz.

### Metot başına gecikme {#per-method-latency}

`titan-metrics`, varsayılan olarak metot başına bir `rpc_request_duration_seconds` histogramı yayar (`method` ile etiketlenir). p99 / p99.9 değerlerine bakın — ortalamalar kuyruk davranışını gizler.

### Çağrı başına profilleme {#per-call-profiling}

Belirli bir yavaş metot için, izleme bağlamının her birine yayılması amacıyla alt işlemleri alt span'ler içine alın:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` bir alt `TraceContext` döndürür; `withTrace` bunu sarmalanan iş için kurar. Titan'ın izleme katmanı yalnızca yayılım (propagation-only) amaçlıdır — span zamanlaması ve dışa aktarımı, üzerine yerleştirilen bir telemetri katmanından (relay modülü veya bir OTel alıcısı) gelir; zamanın nereye gittiğini gösteren de budur.

### Süreç düzeyinde profilleme {#process-level-profiling}

Node.js yerleşik CPU profilleme özelliğine sahiptir:

```bash
node --prof src/main.js
```

Uygulamanın tamamında yoğun çalışan fonksiyonları bulmak için kullanın. İnsan tarafından okunabilir çıktı için `--prof-process` ile birleştirin.

Üretim ortamında güvenli profilleme için `clinic.js` veya `0x` kullanın.

## Dikey vs yatay ölçeklendirme {#scaling-vertically-vs-horizontally}

Tek bir Titan uygulaması, mütevazı bir sunucuda saniyede birkaç bin çağrıyı rahatlıkla karşılayabilir. Daha fazlasına ihtiyaç duyduğunuzda:

- **Dikey olarak.** Daha büyük makine, `titan-pm` üzerinden daha fazla worker.
- **Yatay olarak.** Bir yük dengeleyici (load balancer) arkasında daha fazla örnek (instance).

Her ikisi de uygundur. Framework varsayılan olarak durumsuzdur (singleton'lar istek durumunu değil, altyapıyı tutar); yatay ölçeklendirme kolay yoldur.

## Anti-kalıplar (Anti-patterns) {#anti-patterns}

- **Erken optimizasyon.** Ölçmediğiniz bir şeyi iyileştirmeye çalışmayın.
- **Her şeyi önbelleğe almak.** Karmaşıklık ve önbellek geçersiz kılma (invalidation) hataları ekler. Yalnızca sık kullanılan yolları önbelleğe alın.
- **Node içinde iş parçacığı (threading) kullanmak.** Gerçek CPU yoğun işler için `titan-pm` üzerinden worker thread'ler kullanın. Servis kodunda ham `Worker` kullanmayın.
- **Tek bir devasa Singleton durumu.** Bir singleton içindeki 1 GB'lık önbellek, 1 GB'lık heap anlamına gelir. Harici önbellek (Redis katmanı) veya sınırlı LRU kullanın.

## Ayrıca okuyun {#read-also}

- [titan-cache](../modules/cache) — önbellekleme stratejileri.
- [titan-pm](../modules/pm) — CPU işleri için worker havuzları.
- [Dayanıklılık / Zaman Aşımı](../resilience/timeout.md) — sınırlı harici çağrılar.

[En iyi uygulamalar](/tr/docs/titan/best-practices) servis yapısı, hatalar, gözlemlenebilirlik ve performans hakkındaki kılavuzları bir araya getirir.
