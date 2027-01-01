---
sidebar_position: 2
id: "tr/titan/logging/transports"
slug: "/tr/docs/titan/logging/transports"
title: "Log Taşıyıcıları"
description: "Log kayıtlarının nereye gittiği — asenkron stdout, ek hedef akışları ve asenkron ITransport hedefi."
locale: "tr"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Log Taşıyıcıları {#log-transports}

Titan'ın loglayıcısı Pino'dur. Her log satırı stdout'a gider (asenkron olarak veya
ek çıkış noktaları olduğunda `multistream` üzerinden). Bunun üzerine,
kayıtları başka yerlere dağıtmak için **iki** yolunuz vardır:

- **`destinations`** — ham Pino akışları (stream). Her biri serileştirilmiş
  JSON satırını bir `Buffer`/parça (chunk) olarak alır ve doğrudan Pino'nun
  `multistream` yapısına bağlanır.
- **`transports`** (`ITransport`) — `write(log)` metodu, **tam olarak
  serileştirilip tekrar nesneye ayrıştırılmış (parse edilmiş)** her kaydı alan,
  Pino'nun sıcak yolunun (hot path) **dışında** teslim edilen ve `try/catch`
  içinde **izole edilen** nesnelerdir. `flush()` metodu `LoggerService.flush()`
  tarafından `await` ile beklenir.

Her ikisi de tam işlevseldir. Bu sayfada önce yazma yolu, ardından `destinations`,
sonra `transports` ve son olarak hangisinin ne zaman kullanılacağı ele alınmaktadır.

## Gerçek yazma yolu: asenkron Pino akışları {#the-real-write-path-async-pino-streams}

Modül başlatıldığında (`LoggerModule.forRoot(...)`), `LoggerService`
kök Pino loglayıcısını şu biçimlerden birinde oluşturur:

- **`destinations` yok, `transports` yok, JSON çıktısı** — Pino,
  **asenkron bir stdout hedefine** yazar (`pino.destination({ dest: 1, sync:
  false })`). Log çağrıları `write()` sistem çağrısında olay döngüsünü (event
  loop) bloklamaz. Hemen hemen her üretim uygulaması için varsayılan budur.
- **Okunabilir (pretty) çıktı, ek çıkış noktası yok** — Pino, doğrudan stdout'a
  giden bir `pino-pretty` akışı üzerinden yazar (bkz. [Çıktı biçimi](./overview.md)).
- **`destinations` ve/veya `transports` yapılandırılmış** — Pino; stdout akışı
  **artı** her `destinations` akışı **artı** (herhangi bir taşıyıcı kayıtlıysa)
  `ITransport` hedeflerini süren tek bir dağıtım (fan-out) akışı üzerinden
  `multistream` ile yazar. Kullanıcı tarafından sağlanan her `destinations` akışı,
  `delivery?: 'sync' | 'async'` seçeneğini destekleyen, bekleyen arabelleğe alınmış
  veriyi **1 MiB** (`MAX_PENDING_BYTES`) ile sınırlayan, **30 sn** yazma onay
  zaman aşımı uygulayan ve yavaş ya da hatalı bir hedefin sarmalayıcıyı asla
  `Writable`'ın hatalı durumuna sokmamasını veya kardeş akışları tıkamamasını
  sağlamak için akış hatalarını izole eden **`LogSinkGuard`**
  (`packages/titan/src/modules/logger/sink-guard.ts`) ile sarmalanır.

Kaynak: `LoggerService.initialize` içindeki akış seçim dalı
(`packages/titan/src/modules/logger/logger.service.ts`) ve `LogSinkGuard`
(`packages/titan/src/modules/logger/sink-guard.ts`).

### `destinations` ile ek akışlara dağıtma {#fanning-out-to-extra-streams-with-destinations}

`destinations`, aynı JSON log satırlarını stdout dışında bir yere — bir
dosyaya, bir sokete, ikinci bir hedefe — göndermenin ham akış yoludur. Her
girdi ya ham bir `WritableStream` ya da `{ stream, level?, delivery?: 'sync' | 'async' }`
nesnesidir ve Pino biçimli JSON'ı parça (chunk) olarak alır:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Çalışma zamanında her hedefin arabelleğe alma, düşen kayıt (drop) ve hata
durumunu `loggerService.getSinkHealth(): LogSinkHealth[]` üzerinden
inceleyebilirsiniz.

stdout akışı her zaman ilk akış olarak dahil edilir; sizin girdileriniz
bunun yanına eklenir. Dosya hedefleri için `pino.destination()` veya
`fs.createWriteStream()` kullanın. Bu seçenek `ILoggerModuleOptions.destinations`
üzerinde tiplenmiştir (`logger.types.ts` içindeki `ILoggerModuleOptions.destinations`).

### Asenkron stdout ve kapanış {#async-stdout-and-shutdown}

stdout asenkron hedef olduğunda, süreç zorla sonlandırılırsa arabellekteki
satırlar kaybolabilir. Temiz bir çıkışta kurtarabileceği verileri kurtarmak
için `LoggerService`, `beforeExit`, `SIGTERM` ve `SIGINT` olaylarına kayıtlı
tüm asenkron hedeflerde `flushSync()` çağıran süreç genelinde bir boşaltma
(flush) kancası kurar (`LoggerService.installFlushOnExit`). `SIGKILL`
durumunda yine de boşaltılmamış veriler kaybolur — bunun için kullanıcı
alanında (user-space) bir kurtarma yolu yoktur.

Boşaltma kancası **süreç başına bir kez** kurulur ve her `LoggerService`
örneğinin hedefini paylaşılan bir `Set` içinde izler; böylece tekrarlanan
başlatmalar (testler, hot-reload) ne boşaltmayı atlar ne de çift boşaltma yapar.

## `ITransport` arayüzü {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Yalnızca `name` ve `write` zorunludur; `flush` isteğe bağlıdır. `dispose()`
metodu, `filter` kancası veya `bufferSize`/`flushEveryMs` seçenekleri yoktur.
(Tanım: `logger.types.ts` içindeki `ITransport` arayüzü.)

### `write()` nasıl tetiklenir {#how-write-is-driven}

Kayıtlı bir taşıyıcının `write()` metodu, şu garantilerle **her log satırı
için çağrılır** (`LoggerService.createTransportFanout`):

- **Tam olarak serileştirilip tekrar nesneye ayrıştırılmış kaydı alır.**
  Dağıtım (fan-out) akışı Pino'nun `multistream` yapısının içinde yer alır;
  bu yüzden Pino'nun ürettiği çıktıyı — yani JSON'ı — birebir alır ve servis
  `write(record)` çağrısından önce bunu `JSON.parse` ile ayrıştırır. (Bir
  satır bir şekilde geçerli JSON değilse, bunun yerine ham dize geçirilir.)
- **İşlemci sonrası, seviye filtresi sonrasıdır.** Kayıtlar,
  [işlemci hattı](./processors.md) tarafından dönüştürüldükten/düşürüldükten
  sonra ve yalnızca seviye filtresinden geçen loglar için ulaşır.
- **Sıcak yolun (hot path) dışındadır.** Teslimat bir macrotask (`setImmediate`)
  kadar ertelenir; böylece yavaş veya senkron bir `transport.write` çağrısı
  Pino'nun sıcak yolunu asla bloklayamaz (`createTransportFanout` içindeki
  `setImmediate`).
- **Sınırlı ve hata izolasyonludur.** Her taşıyıcı kendi `try/catch` bloğu
  içinde **5 sn** onay zaman aşımıyla `deliverTransport()` üzerinden çalışır
  (sınırsız kuyruklar büyütmek yerine devam eden işlem/geri çekilme
  pencerelerinde yazmaları düşürür); reddedilen promise'ler loglamayı
  çökertmeden veya kardeş taşıyıcıları etkilemeden hedef sağlığına (sink health)
  kaydedilir.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()`, korumalı tüm `destinations` hedeflerini doğrular ve
`flush()` tanımlayan tüm kayıtlı taşıyıcılarda `flush()` çağrısını bekler
(`LoggerService.flush`). Herhangi bir hedefte veya taşıyıcıda onaylanmamış
baytlar, düşürülmüş baytlar veya kaydedilmiş teslimat hataları varsa **`flush()`
sessizce başarılı olmak yerine bir `AggregateError` fırlatır**. Hedef
sayaçlarını istediğiniz zaman `loggerService.getSinkHealth(): LogSinkHealth[]`
üzerinden inceleyebilirsiniz.

### Dikkat: taşıyıcıları `forRoot` aşamasında yapılandırın {#caveat-configure-transports-at-forroot}

Taşıyıcıları süren dağıtım (fan-out) akışı **başlatma (init) sırasında** ve
yalnızca o noktada en az bir taşıyıcı kayıtlıysa oluşturulur — onu devreye
sokan `multistream` dalıdır (`LoggerService.initialize` içindeki multistream dalı).
Sonuçları:

- **Garantili teslimat için taşıyıcıları `forRoot` aşamasında** (veya
  yapıcı aracılığıyla) yapılandırın. Her yazma işleminde canlı `this.transports`
  listesi okunur, dolayısıyla başlatmada eklenen taşıyıcıların tümü kayıtları alır.
- **Başlatma sonrası `addTransport()`**, **yalnızca loglayıcı en az bir
  taşıyıcıyla başlatılmışsa** dikkate alınır (dağıtım akışını oluşturan şey
  budur; okuduğu canlı liste daha sonra yenisini de içerir). Loglayıcı **sıfır**
  taşıyıcıyla başladıysa dağıtım akışı yoktur; bu nedenle sonraki bir
  `addTransport()` çağrısı taşıyıcıyı toplar (ve `flush()` metodu yine çalışır)
  ancak `write()` metodu kayıtları almaz. Emin değilseniz taşıyıcıları en
  baştan kaydedin.

## Yerleşik taşıyıcı {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Paketle birlikte gelen tek örnek taşıyıcıdır. Yapıcısı **isteğe bağlı** bir
`ILogger` alır (konumsal parametredir — seçenekler nesnesi ve
`pretty`/`stderr`/`filter` seçeneği yoktur) ve `write(log)` çağrısını
`logger?.info({ log }, 'Console transport log')` ifadesine yönlendirir.
Loglayıcı verilmezse hiçbir işlem yapmaz (no-op). (Kaynak: `logger.module.ts`
içindeki `ConsoleTransport`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Üretim ortamı hedefinden ziyade bir referans uygulamasıdır — rutin çıktı için
hiçbir taşıyıcıya ihtiyacınız yoktur (varsayılan olarak stdout kullanılır ve
ek ham akışları `destinations` karşılar). Yerleşik bir **`FileTransport`** ve
dahili dosya döndürme (rotation) yoktur: döndürmeli yazma akışıyla birlikte
`destinations` kullanın veya (yaygın üretim tercihi olarak) stdout'a JSON
yazıp dosyaları ve döndürmeyi işletim sistemi düzeyinde bir log toplayıcıya
(shipper) bırakın.

## `destinations` ve `transports`: hangisi kullanılmalı {#destinations-vs-transports-which-to-use}

İkisi de kayıtları dağıtır; aldıkları veri türü ve çalışma biçimleri açısından
farklılaşırlar:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Aldığı veri | ham serileştirilmiş JSON parçası (`Buffer`) | ayrıştırılmış kayıt **nesnesi** |
| Bağlantı yapısı | bir Pino `multistream` dalı | dağıtım (fan-out) akışı → `write(record)` |
| Zamanlama | `LogSinkGuard` ile sarmalanmış Pino multistream (`delivery?: 'sync' \| 'async'`, 1 MiB sınır, 30 sn onay zaman aşımı) | 5 sn onay zaman aşımı ve işlem sırasında/geri çekilmede (backoff) düşürmeli ertelenmiş macrotask |
| Hata yönetimi | `LogSinkGuard` ile izole edilmiş (asla `Writable` hatalı durumuna girmez; `getSinkHealth()` içinde izlenir) | Taşıyıcı başına `try/catch` ile izole edilmiş (`getSinkHealth()` içinde izlenir) |
| Yaşam döngüsü | Çıkışta `flushSync()` (asenkron stdout) + `LoggerService.flush()` tarafından doğrulanır (düşen kayıt/hata durumunda `AggregateError` fırlatır) | `LoggerService.flush()` tarafından `flush()` beklenir (düşen kayıt/hata durumunda `AggregateError` fırlatır) |
| Dinamik ekleme | geçerli değil (`forRoot` aşamasında ayarlanır) | `addTransport()` **ancak ve ancak** başlatmada ≥1 taşıyıcı varsa çalışır |
| En uygun kullanım | yüksek verimli ham bayt hedefleri (dosyalar, soketler) | ayrıştırılmış nesne + hata izolasyonu gerektiren yapısal hedefler |

Genel kural: Bir akış üzerinde ham JSON baytları istediğinizde (dosya
döndürme, soket, işletim sistemi düzeyinde log toplayıcı) **`destinations`**
seçin; ayrıştırılmış kayıt nesnesini istediğinizde, teslimatın sıcak yoldan ve
kardeş hedeflerden izole edilmesini istediğinizde veya bir `flush()` yaşam
döngüsü kancasına ihtiyaç duyduğunuzda **`transports`** kullanın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **İlk taşıyıcıyı başlatma sonrası eklemek.** `forRoot` aşamasında sıfır
  taşıyıcı varsa dağıtım akışı oluşturulmaz; bu nedenle sonradan çağrılan
  `addTransport()` ile `write()` teslimatı yapılmaz. En baştan en az bir
  taşıyıcı kaydedin.
- **`write()` içinde ağır senkron işler yapmak.** Teslimat sıcak yolun
  dışındadır, ancak bloklayan bir taşıyıcı kendi macrotask'ı sırasında olay
  döngüsünü yine de meşgul eder. Kayıtları gruplayın (batch) ve asenkron
  olarak gönderin (bkz. `flush()`).
- **`destinations` akışında senkron dosya yazımları.** Olay döngüsünü
  bloklarlar. Asenkron bir akış ile birlikte işletim sistemi düzeyinde bir
  log toplayıcı tercih edin.
- **Yapısal kayıtları metin olarak yazmak.** `String(log)` yapan bir hedef
  yapısal loglamanın amacını boşa çıkarır. JSON / nesne yapısını koruyun.
- **Yerleşik bir `FileTransport` / döndürme mekanizmasına güvenmek.** Böyle
  bir şey yoktur. Döndürmeli bir akışla `destinations` kullanın veya stdout'tan
  toplayın.
