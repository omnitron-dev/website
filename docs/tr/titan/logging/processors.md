---
sidebar_position: 3
id: "tr/titan/logging/processors"
slug: "/tr/docs/titan/logging/processors"
title: "Log İşleyicileri"
description: "ILogProcessor ardışık düzeni (dönüştürme / düşürme, alt logger'lar tarafından devralınan) ve bunun Pino'nun yerleşik redact seçeneğiyle ilişkisi."
locale: "tr"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Log İşleyicileri {#log-processors}

Önce bunu okuyun: **işleyiciler işlevsel bir sıcak yol (hot-path) ardışık düzenidir.** Kayıtlı her `ILogProcessor`, kök logger **ve** tüm alt logger'lar tarafından devralınan Pino'nun `logMethod` kancası aracılığıyla her log satırında çalışır. Her işleyici ya kaydı **dönüştürür** (değiştirilmiş nesneyi döndürür) ya da logu tamamen **düşürür** (`null`/`undefined` döndürür). Gizleme (redaction) için iki çalışan yol vardır: Pino'nun yerleşik `redact` seçeneği (basit yol gizlemesi için önerilir) ve `RedactionProcessor` (keyfi dönüştürme/düşürme mantığı için).

## Ardışık düzen nasıl çalışır {#how-the-pipeline-runs}

`LoggerService`, kök logger'ı oluştururken ardışık düzeni Pino'nun `logMethod` kancası olarak kurar (`packages/titan/src/modules/logger/logger.service.ts` içindeki `LoggerService.initialize` yöntemindeki `logMethod` kancası). Kanca kök logger üzerinde bulunduğu için **her alt logger onu devralır** — işleyiciler yalnızca kökte değil, her yerde uygulanır.

Servis, her log çağrısı için işleyicilerin gördüğü kaydı oluşturur, her işleyiciyi sırayla çalıştırır ve ardından ya logu düşürür ya da (muhtemelen dönüştürülmüş) alanları Pino'ya geri iletir (`LoggerService.runProcessors`). Kayıt yapısı şöyledir:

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

Ardışık düzenden sonra `level`/`time`/`msg` alanları çağrıdan önce çıkarılır çünkü bunlar **pino tarafından yönetilir** — pino kendi değerlerini yeniden yayar (`runProcessors` içinde). Üst düzey bir `Error` ise orijinal nesne olarak korunur, böylece Pino'nun yerleşik hata serileştiricisi uygulanmaya devam eder (yine `runProcessors` içinde).

**Hızlı yol.** Kayıtlı hiçbir işleyici yoksa kanca yalnızca tek bir uzunluk kontrolü ve doğrudan geçişten ibarettir (kancadaki `processors.length === 0` erken dönüşü), bu nedenle yaygın senaryoda Pino'nun yerleşik ek yükü korunur — sıfır ek maliyet.

**Dinamik kayıt.** İşleyici listesi **her logda referans üzerinden** okunur, bu nedenle başlatma sonrası çağrılan `LoggerService.addProcessor()` bir sonraki log satırında hemen etkisini gösterir (`LoggerService.addProcessor`, liste `runProcessors` içinde tüketilir). Ayrıca başlangıçta `LoggerModule.forRoot({ processors })` aracılığıyla da kayıt yapabilirsiniz.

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

Bir işleyici, dönüştürülmüş bir log nesnesi veya kaydı düşürmek için `null`/`undefined` döndüren tek bir `process(log)` yönteminden oluşur (`logger.types.ts` içindeki `ILogProcessor` arayüzü). İşleyiciler kayıt sırasına göre çalışır; `null`/`undefined` döndüren ilk işleyici geri kalanları kısa devre yaptırır ve hiçbir şey yayımlamaz (`runProcessors`).

## Gizleme (Redaction) {#redaction}

Gizlemenin iki çalışan yolu vardır — ihtiyacınıza göre seçin:

- **`redact` seçeneği (basit yol gizlemesi için önerilir).** Modül seçeneğinde yapılandırılan Pino'nun kendi gizleme mekanizması, sıcak yol üzerindeki Pino serileştirmesinin içinde çalışır. Pino için optimize edilmiştir ve `*` joker karakterlerini ile köşeli parantez gösterimini destekler. Aşağıya bakın.
- **Bir işleyici (keyfi dönüştürme/düşürme mantığı için).** Koşullu gizleme, alanlar arası mantık, hesaplanan değerler veya log düşürme gerektiğinde `ILogProcessor` ardışık düzenini kullanın. Dahili olarak sunulan `RedactionProcessor` (aşağıda) bunun basit bir örneğidir.

### `redact` (Pino yerleşik) {#redact-pino-native}

`redact` modül seçeneğini ayarlayın. `LoggerService`, kök logger'ı oluştururken bunu doğrudan Pino'ya iletir (`LoggerService.initialize` içindeki `redact`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Bu, Pino'nun kendi gizleme mekanizmasıdır; dolayısıyla:

- `*` joker karakterleri ve köşeli parantez gösterimi (`headers["x-api-key"]`) dahil olmak üzere **Pino yol sözdizimini** kullanır.
- Eşleşen değerler varsayılan olarak `[Redacted]` ile değiştirilir. `ILoggerModuleOptions` içinde `redact`, `string[]` olarak tiplenmiştir — özel sansürleme veya anahtar kaldırma gerekiyorsa özel bir `ILogProcessor` kullanın (Pino'nun `{ paths, censor, remove }` nesne biçimini geçirmek açık bir tür dönüşümü gerektirir).
- Alt logger'lar da dahil olmak üzere her log satırı için gerçek sıcak yol üzerinde, Pino serileştirmesinin içinde çalışır.

Listeyi ayrıca `ConfigService` üzerinden `logger.redact` anahtarı altında da sağlayabilirsiniz; `LoggerService` bunu başlangıçta okur (`LoggerService.getConfiguration` içinde). **Listeyi uygulama başına belirleyin** — Titan varsayılan olarak hiçbir şeyi gizlemez (`LoggerService.initialize` içinde `redact: config.redact || []`), çünkü neyin hassas sayılacağı projeye özgüdür.

> **Gizleme, birincil bir kontrol değil, derinlemesine savunma (defence-in-depth) önlemidir.** Gözden kaçan bir alanı yakalar; gizli bilgileri loglamak için bir ruhsat değildir. Kimlik bilgilerini en başından log çağrısına koymayın.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` dışa aktarılır ve `ILogProcessor` arayüzünü uygular. Yapıcısı, bir seçenekler nesnesi yerine noktalı yollardan oluşan **konumsal** bir `string[]` alır ve `process()` her yolu dolaşarak eşleşen yaprak değeri düz `'[REDACTED]'` dizesiyle değiştirir. Yollar yalnızca birebir noktalı segmentlerdir — bu sınıfta **`*` joker karakter desteği yoktur** (kaynak: `logger.module.ts` içindeki `RedactionProcessor`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

`forRoot({ processors })` aracılığıyla kaydedildiğinde loglarınızı **gerçekten** gizler — her işleyici gibi sıcak yol üzerinde çalışır. Düz yol gizlemesi için Pino'nun `redact` seçeneğini tercih edin (Pino için optimize edilmiştir ve joker karakterleri / özel sansürü destekler); işleyici ardışık düzeninin ekstra gücüne (koşullu mantık, düşürme) ihtiyaç duyduğunuzda ise işleyiciyi kullanın.

## Diğer şekillendirme mekanizmaları {#other-shaping-mechanisms}

- Her satırı statik alanlarla **zenginleştirmek için** `base` (`forRoot({ base: { region, version } })`) veya `setContext(...)` de kullanabilirsiniz; her ikisi de Pino'nun bağlamlarına akar ve alan sabit olduğunda bir işleyiciye göre daha az zahmetlidir.
- **İstek başına bağlam eklemek için** (izleme kimliği, kullanıcı kimliği) bir **alt logger** bağlayın — bkz. [Alt Logger'lar](./child-loggers.md). Kapsam bazlı alanlar eklemenin deyimsel yolu budur.
- **Düzeye göre filtrelemek için** düzeyi ayarlayın (`forRoot({ level })` veya `setLevel`); Pino eşik altındaki kayıtları serileştirmeden önce düşürür — saf bir düzey kesmesi için düşüren bir işleyiciden daha ucuzdur.

## Okunaklı çıktı (Pretty output) {#pretty-output}

İnsan tarafından okunabilir geliştirme çıktısı bir işleyici değil, Pino konusudur. Modülün okunaklı yazdırma (pino-pretty aracılığıyla) işleyişi ve JSON ile okunaklı çıktı arasındaki seçimin nasıl yapıldığı için [Loglamaya Genel Bakış](./overview.md) sayfasına bakın.

## Karşıt kalıplar (Anti-patterns) {#anti-patterns}

- **Düzey kesmesinin yeterli olacağı yerde düşüren bir işleyici kullanmak.** Tüm bir düzeyi bastırmak için `level` ayarlayın — Pino eşik altındaki kayıtları serileştirmeden önce düşürür; bu, `null` döndüren bir işleyici çalıştırmaktan daha ucuzdur.
- **`process()` içinde ağır işler yapmak.** Bu yöntem her log satırında (düzey filtresinden sonra) çalışır. Hafif tutun; maliyetli gönderim işlerini sıcak yolun dışında çalışan bir [taşıyıcıya (transport)](./transports.md) aktarın.
- **Tek gizlilik koruması olarak gizlemeye güvenmek.** Gizleme derinlemesine savunma önlemidir. Gizli bilgileri en başından loglamayın.
- **Sabit bir alan için işleyici kullanmak.** Statik bir değer `base` veya `setContext` üzerinde yer almalıdır; kapsam bazlı bir değer ise küresel bir dönüştürmeye değil, bir alt logger'a aittir.
