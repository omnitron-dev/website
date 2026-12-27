---
sidebar_position: 3
id: "tr/titan/logging/processors"
slug: "/tr/docs/titan/logging/processors"
title: "Log İşlemcileri"
description: "ILogProcessor işlem hattı (dönüştürme / eleme, alt logger'lara aktarım) ve Pino'nun yerleşik redact özelliği ile ilişkisi."
locale: "tr"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Log İşlemcileri {#log-processors}

Önce şunu bilin: **işlemciler işlevsel, kritik yol (hot-path) üzerinde çalışan bir işlem hattıdır.**
Kayıtlı her `ILogProcessor`, her log satırında çalışır — kök logger **ve**
tüm alt logger'lar tarafından devralınan Pino'nun `logMethod` kancası üzerinden.
Her işlemci ya kaydı **dönüştürür** (değiştirilmiş nesneyi döndürür) ya da logu tamamen **eler**
(`null`/`undefined` döndürür). Sansürleme için çalışan iki yol vardır: Pino'nun yerleşik
`redact` seçeneği (basit yol sansürleme için önerilir) ve bir
`RedactionProcessor` (keyfi dönüştürme/eleme mantığı için).

## İşlem hattı nasıl çalışır {#how-the-pipeline-runs}

`LoggerService`, kök logger'ı oluştururken işlem hattını Pino'nun `logMethod` kancası olarak
kurar (`packages/titan/src/modules/logger/logger.service.ts` içindeki
`LoggerService.initialize` metodundaki `logMethod` kancası). Kanca
kök logger üzerinde yer aldığı için **her alt logger bunu devralır** —
işlemciler yalnızca kökte değil, her yerde uygulanır.

Her log çağrısında servis, işlemcilerin gördüğü kaydı oluşturur,
her işlemciyi sırayla çalıştırır ve ardından logu ya eler ya da
(muhtemelen dönüştürülmüş) alanları Pino'ya geri iletir
(`LoggerService.runProcessors`). Kaydın yapısı şu şekildedir:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

İşlem hattından sonra, çağrıdan önce `level`/`time`/`msg` alanları çıkarılır
çünkü bunlar **pino tarafından yönetilir** — pino kendi değerlerini yeniden yayar
(`runProcessors` içinde). Üst düzey bir `Error`, Pino'nun yerleşik hata serileştiricisinin
hâlâ uygulanabilmesi için özgün nesne olarak korunur
(yine `runProcessors` içinde).

**Hızlı yol.** Kayıtlı işlemci olmadığında kanca tek bir
uzunluk kontrolü ve doğrudan geçiştir (kancadaki `processors.length === 0` erken dönüşü), bu nedenle
yaygın durumda Pino'nun yerel ek yükü korunur — sıfır ek maliyet.

**Dinamik kayıt.** İşlemci listesi **her logda referans üzerinden** okunur,
bu nedenle başlatma sonrası `LoggerService.addProcessor()` çağrısı bir sonraki
log satırında hemen etkili olur (`LoggerService.addProcessor`, liste `runProcessors` içinde
tüketilir). Ayrıca başlangıçta `LoggerModule.forRoot({ processors })` aracılığıyla da kayıt yapabilirsiniz.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## `ILogProcessor` arayüzü {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Bir işlemci, dönüştürülmüş bir log nesnesi ya da kaydı elemek için `null`/`undefined`
döndüren tek bir `process(log)` metodundan ibarettir (`logger.types.ts` içindeki `ILogProcessor` arayüzü).
İşlemciler kayıt sırasına göre çalışır; `null`/`undefined` döndüren ilk işlemci
kalanları kısa devre yapar ve hiçbir şey yaymaz (`runProcessors`).

## Sansürleme {#redaction}

Sansürleme için çalışan iki yol vardır — ihtiyaca göre seçin:

- **`redact` seçeneği (basit yol sansürleme için önerilir).** Modül seçeneğinde
  yapılandırılan Pino'nun kendi sansürlemesi, kritik yol üzerinde Pino'nun serileştirme
  aşaması içinde çalışır. Pino için optimize edilmiştir ve `*` joker karakterleri ile
  köşeli parantez gösterimini destekler. Aşağıya bakın.
- **Bir işlemci (keyfi dönüştürme/eleme mantığı için).** Koşullu sansürleme,
  alanlar arası mantık, hesaplanan değerler veya eleme gerektiğinde `ILogProcessor`
  işlem hattını kullanın. Paketle birlikte gelen `RedactionProcessor` (aşağıda)
  bunun basit bir örneğidir.

### `redact` (Pino yerleşik) {#redact-pino-native}

`redact` modül seçeneğini ayarlayın. `LoggerService`, kök logger'ı oluştururken bunu doğrudan
Pino'ya iletir (`LoggerService.initialize` içindeki `redact`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Bu, Pino'nun kendi sansürlemesidir; dolayısıyla:

- `*` joker karakterleri ve köşeli parantez gösterimi (`headers["x-api-key"]`) dahil olmak üzere
  **Pino yol sözdizimini** kullanır.
- Eşleşen değerler varsayılan olarak `[Redacted]` ile değiştirilir; Pino ayrıca
  nesne biçimi (`{ paths, censor, remove }`) aracılığıyla özel bir değerle sansürlemeyi veya
  anahtarları tamamen kaldırmayı da destekler.
- Alt logger'lar dahil her log satırı için gerçek kritik yol üzerinde, Pino'nun
  serileştirmesi içinde çalışır.

Listeyi ayrıca `ConfigService` üzerinden `logger.redact` anahtarı altında da sağlayabilirsiniz;
`LoggerService` bunu başlangıçta okur (`LoggerService.getConfiguration` içinde).
**Listeyi her uygulama için ayrı ayarlayın** — Titan varsayılan olarak hiçbir şeyi
sansürlemez (`LoggerService.initialize` içindeki `redact: config.redact || []`), çünkü
neyin hassas sayılacağı projeye özgüdür.

> **Sansürleme birincil bir kontrol değil, derinlemesine savunma mekanizmasıdır.**
> Gözden kaçan bir alanı yakalar; gizli bilgileri loglamak için bir izin belgesi değildir.
> Kimlik bilgilerini en baştan bir log çağrısına koymayın.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` dışa aktarılır ve `ILogProcessor` arayüzünü uygular.
Yapıcısı, bir seçenek nesnesi değil, noktalı yollardan oluşan **konumsal** bir
`string[]` alır ve `process()` her yolu dolaşarak eşleşen yaprak değeri `'[REDACTED]'`
sabit dizesiyle değiştirir. Yollar yalnızca birebir noktalı segmentlerdir — bu sınıfta
**`*` joker karakter desteği yoktur** (kaynak: `logger.module.ts` içindeki `RedactionProcessor`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

`forRoot({ processors })` aracılığıyla kaydedildiğinde loglarınızı **gerçekten** sansürler —
herhangi bir işlemci gibi kritik yol üzerinde çalışır. Düz yol sansürlemesi için
Pino'nun `redact` seçeneğini tercih edin (Pino için optimize edilmiştir ve joker karakterleri / özel sansürü destekler);
işlemci hattının ekstra gücüne (koşullu mantık, eleme) ihtiyaç duyduğunuzda işlemciye başvurun.

## Diğer biçimlendirme mekanizmaları {#other-shaping-mechanisms}

- Her satırı statik alanlarla **zenginleştirmek için**, alan sabit olduğunda bir işlemciye kıyasla
  daha az zahmetli olan ve her ikisi de Pino'nun bağlamlarına akan `base`
  (`forRoot({ base: { region, version } })`) veya `setContext(...)` yöntemlerini de kullanabilirsiniz.
- **İstek başına bağlam eklemek için** (izleme kimliği, kullanıcı kimliği), bir **alt logger**
  bağlayın — bkz. [Alt Logger'lar](./child-loggers.md). Kapsam başına alan eklemenin
  deyimsel yolu budur.
- **Seviyeye göre filtrelemek için**, seviyeyi ayarlayın (`forRoot({ level })` veya `setLevel`);
  Pino eşik altı kayıtları serileştirmeden önce eler — salt bir seviye kesintisi için
  eleme yapan bir işlemciden daha ucuzdur.

## Okunaklı çıktı {#pretty-output}

İnsan tarafından okunabilir geliştirme çıktısı bir işlemci meselesi değil, Pino'ya ait bir konudur.
Modülün okunaklı yazdırma işleyişi (pino-pretty aracılığıyla) ve JSON ile okunaklı çıktı arasında
nasıl seçim yapıldığı hakkında bilgi için [Loglamaya Genel Bakış](./overview.md) sayfasına bakın.

## Anti-pattern'ler {#anti-patterns}

- **Seviye kesintisinin yeterli olacağı yerde eleme yapan bir işlemci kullanmak.** Bütün bir seviyeyi
  bastırmak için `level` ayarlayın — Pino eşik altı kayıtları serileştirmeden önce eler, bu da
  `null` döndüren bir işlemci çalıştırmaktan daha ucuzdur.
- **`process()` içinde ağır iş yapmak.** Her log satırında (seviye filtresinden sonra) çalışır.
  Bunu hafif tutun; maliyetli gönderim işlerini kritik yolun dışında çalışan bir
  [taşıyıcıya](./transports.md) devredin.
- **Tek gizlilik koruması olarak sansürlemeye güvenmek.** Bu derinlemesine bir savunmadır.
  Gizli bilgileri en baştan loglamayın.
- **Sabit bir alan için işlemci kullanmak.** Statik bir değer `base` veya `setContext` üzerinde yer almalıdır;
  kapsama özgü bir değer ise küresel bir dönüşüme değil, bir alt logger'a aittir.
