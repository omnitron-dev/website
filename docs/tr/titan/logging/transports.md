---
sidebar_position: 2
id: "tr/titan/logging/transports"
slug: "/tr/docs/titan/logging/transports"
title: "Log Taşıyıcıları"
description: "Log kayıtlarının gittiği yerler — asenkron stdout, ek hedef akışları ve asenkron ITransport alıcısı."
locale: "tr"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Log Taşıyıcıları {#log-transports}

Titan'ın logger'ı Pino'dur. Her log satırı stdout'a gider (asenkron olarak veya ek alıcılar bulunduğunda `multistream` aracılığıyla). Bunun üzerine kayıtları başka yerlere dağıtmak için **iki** yolunuz vardır:

- **`destinations`** — ham Pino akışları. Her biri serileştirilmiş JSON satırını bir `Buffer`/chunk olarak alır ve doğrudan Pino'nun `multistream` yapısına bağlanır.
- **`transports`** (`ITransport`) — `write(log)` metodu **tamamen serileştirilmiş ve yeniden nesneye ayrıştırılmış** her kaydı alan nesnelerdir; teslimat Pino'nun sıcak yolunun (hot path) **dışında** ve try/catch içinde **izole edilmiş** şekilde gerçekleşir. `flush()`, `LoggerService.flush()` tarafından beklenir.

Her ikisi de işlevseldir. Bu sayfada önce yazma yolu, ardından `destinations`, sonra `transports` ve son olarak hangisinin ne zaman kullanılacağı ele alınmaktadır.

## Gerçek yazma yolu: asenkron Pino akışları {#the-real-write-path-async-pino-streams}

Modül başladığında (`LoggerModule.forRoot(...)`), `LoggerService` kök Pino logger'ını şu biçimlerden birinde oluşturur:

- **`destinations` yok, `transports` yok, JSON çıktısı** — Pino, **asenkron bir stdout hedefine** (`pino.destination({ dest: 1, sync: false })`) yazar. Log çağrıları `write()` sistem çağrısında olay döngüsünü (event loop) bloklamaz. Neredeyse tüm üretim uygulamaları için varsayılan budur.
- **Okunabilir (pretty) çıktı, ek alıcı yok** — Pino, bir `pino-pretty` akışı üzerinden doğrudan stdout'a yazar (bkz. [Çıktı biçimi](./overview.md)).
- **`destinations` ve/veya `transports` yapılandırılmış** — Pino, stdout akışı **artı** her bir `destinations` akışı **artı** (herhangi bir transport kayıtlıysa) `ITransport` alıcılarını besleyen tek bir dağıtım (fan-out) akışı üzerinden `multistream` ile yazar. Kullanıcı tarafından sağlanan her `destinations` akışı, yavaş veya tamamen senkron bir tüketicinin Pino'nun sıcak yolunu ya da kardeş akışları kilitlememesi için asenkron bir iletici (forwarder) ile sarmalanır.

Kaynak: `LoggerService.initialize` içindeki akış seçim dalı (`packages/titan/src/modules/logger/logger.service.ts`) ve aynı dosyadaki `wrapAsyncStream` ileticisi.

### `destinations` ile ek akışlara dağıtma {#fanning-out-to-extra-streams-with-destinations}

`destinations`, aynı JSON log satırlarını stdout dışında bir yere — bir dosyaya, bir sokete, ikinci bir alıcıya — göndermenin ham akış yoludur. Her girdi ya ham bir `WritableStream` ya da `{ stream, level }` şeklindedir ve Pino tarafından biçimlendirilmiş JSON'u bir chunk olarak alır:

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Stdout akışı her zaman ilk akış olarak dahil edilir; sizin girdileriniz bunun yanına eklenir. Dosya hedefleri için `pino.destination()` veya `fs.createWriteStream()` kullanın. Bu seçenek `ILoggerModuleOptions.destinations` üzerinde tiplenmiştir (`logger.types.ts` içindeki `ILoggerModuleOptions.destinations`).

### Asenkron stdout ve kapanma {#async-stdout-and-shutdown}

Stdout asenkron hedef olduğunda, süreç zorla sonlandırılırsa arabellekteki (buffered) satırlar kaybolabilir. Temiz bir çıkışta kurtarılabilenleri kurtarmak için `LoggerService`, `beforeExit`, `SIGTERM` ve `SIGINT` üzerine süreç genelinde bir boşaltma kancası (flush hook) kurar ve kayıtlı her asenkron hedefte `flushSync()` çağırır (`LoggerService.installFlushOnExit`). `SIGKILL` yine de boşaltılmamış veriyi kaybeder — bunun için kullanıcı alanında (user-space) bir kurtarma yolu yoktur.

Boşaltma kancası **süreç başına bir kez** kurulur ve her `LoggerService` örneğinin hedefini paylaşılan bir `Set` içinde izler; böylece tekrarlanan başlatmalar (testler, hot-reload) ne boşaltmayı atlar ne de çift boşaltma yapar.

## `ITransport` arayüzü {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Yalnızca `name` ve `write` zorunludur; `flush` isteğe bağlıdır. `dispose()` metodu, `filter` kancası ve `bufferSize`/`flushEveryMs` seçenekleri yoktur. (Tanım: `logger.types.ts` içindeki `ITransport` arayüzü.)

### `write()` nasıl çalıştırılır {#how-write-is-driven}

Kayıtlı bir transport'un `write()` metodu **her log satırı için** şu garantilerle çağrılır (`LoggerService.createTransportFanout`):

- **Tamamen serileştirilmiş ve yeniden nesneye ayrıştırılmış kaydı alır.** Dağıtım akışı Pino'nun `multistream` yapısında yer aldığından tam olarak Pino'nun ürettiği çıktıyı — yani JSON'u — alır ve servis `write(record)` çağrısını yapmadan önce bunu `JSON.parse` ile ayrıştırır. (Bir satır bir şekilde geçerli JSON değilse, bunun yerine ham dize iletilir.)
- **İşlemci sonrası, seviye filtresi sonrası.** Kayıtlar [işlemci hattı](./processors.md) onları dönüştürdükten/eledikten sonra ve yalnızca seviye filtresinden geçen loglar için ulaşır.
- **Sıcak yolun dışında.** Teslimat bir makro görev (`setImmediate`) sonrasına ertelenir; bu nedenle yavaş veya senkron bir `transport.write` hiçbir zaman Pino'nun sıcak yolunu bloklayamaz (`createTransportFanout` içindeki `setImmediate`).
- **Hata izolasyonlu.** Her transport kendi try/catch bloğu içinde çalışır ve reddedilen (rejected) promise'lar yutulur — hata fırlatan veya reddeden bir transport hiçbir zaman loglamayı bozamaz veya kardeş transport'ları etkileyemez (`createTransportFanout` içindeki transport başına try/catch).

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

`LoggerService.flush()`, `flush()` tanımlayan tüm kayıtlı transport'larda `flush()` çağrısını bekler (`LoggerService.flush`). Bir transport'un arabellekte tuttuklarını boşaltmak için kapanışta çağırın.

### Uyarı: transport'ları `forRoot` aşamasında yapılandırın {#caveat-configure-transports-at-forroot}

Transport'ları besleyen dağıtım akışı **başlatma (init) sırasında** ve yalnızca o noktada en az bir transport kayıtlıysa oluşturulur — onu devreye bağlayan şey multistream dalıdır (`LoggerService.initialize` içindeki multistream dalı). Sonuçları:

- **Garantili teslimat için transport'ları `forRoot` aşamasında** (veya constructor üzerinden) yapılandırın. Canlı `this.transports` listesi her yazmada okunur, dolayısıyla başlatmada eklenen transport'ların tümü kayıtları alır.
- **Başlatmadan sonra `addTransport()`** çağrısı **yalnızca logger en az bir transport ile başlatıldıysa** dikkate alınır (dağıtım akışını oluşturan şey budur; okuduğu canlı liste o zaman yenisini de içerir). Logger **sıfır** transport ile başladıysa dağıtım akışı yoktur; bu yüzden sonradan yapılan bir `addTransport()` transport'u listeye ekler (ve `flush()` metodu yine çalışır) ancak `write()` kayıtları almaz. Emin değilseniz transport'ları baştan kaydedin.

## Yerleşik transport {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

Paketle birlikte gelen tek örnek transport. Constructor'ı **isteğe bağlı** bir `ILogger` alır (konumsal parametre — seçenek nesnesi ve `pretty`/`stderr`/`filter` seçeneği yoktur) ve `write(log)` çağrılarını `logger?.info({ log }, 'Console transport log')` biçiminde iletir. Logger verilmezse hiçbir işlem yapmaz (no-op). (Kaynak: `logger.module.ts` içindeki `ConsoleTransport`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Bir üretim alıcısından çok bir referans uygulamasıdır — rutin çıktı için bir transport'a hiç ihtiyacınız yoktur (varsayılan stdout'tur ve ek ham akışlar için `destinations` yeterlidir). Yerleşik bir **`FileTransport`** veya yerleşik döndürme (rotation) **yoktur**: döndürmeli bir yazma akışı ile `destinations` kullanın veya (yaygın üretim tercihi olarak) stdout'a JSON yazıp dosya ve döndürme işini işletim sistemi düzeyindeki bir log aktarıcısına (shipper) bırakın.

## `destinations` vs `transports`: hangisi kullanılmalı {#destinations-vs-transports-which-to-use}

Her ikisi de kayıtları dağıtır; ne aldıkları ve nasıl çalıştıkları açısından farklılık gösterirler:

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Aldığı veri | ham serileştirilmiş JSON chunk (`Buffer`) | ayrıştırılmış kayıt **nesnesi** |
| Bağlantı | bir Pino `multistream` dalı | bir dağıtım akışı → `write(record)` |
| Zamanlama | Pino'nun multistream'i (kullanıcı akışları asenkron sarmalanmış) | her zaman bir makro görev ertelenir |
| Hata yönetimi | hata fırlatan bir `_write`, akış hatası olarak yüzeye çıkar | transport başına izole try/catch |
| Yaşam döngüsü | çıkışta `flushSync()` (yalnızca asenkron stdout) | `LoggerService.flush()` tarafından beklenen `flush()` |
| Dinamik ekleme | geçerli değil (`forRoot` aşamasında ayarlanır) | `addTransport()` **ancak ve ancak** başlatmada ≥1 transport varsa çalışır |
| En uygun kullanım | yüksek verimli ham bayt alıcıları (dosyalar, soketler) | ayrıştırılmış nesne + hata izolasyonu gerektiren yapısal alıcılar |

Pratik kural: Bir akış üzerinde ham JSON baytları istediğinizde (dosya döndürme, soket, işletim sistemi aktarıcısı) **`destinations`** seçin; ayrıştırılmış kayıt nesnesini istediğinizde, teslimatın sıcak yoldan ve kardeş alıcılardan izole edilmesini istediğinizde veya bir `flush()` yaşam döngüsü kancasına ihtiyaç duyduğunuzda **`transports`** seçin.

## Anti-pattern'ler {#anti-patterns}

- **İlk transport'u başlatmadan sonra eklemek.** `forRoot` aşamasında sıfır transport varsa dağıtım akışı oluşturulmaz; bu nedenle sonraki `addTransport()` çağrısı `write()` teslimatı yapmaz. Baştan en az bir transport kaydedin.
- **`write()` içinde ağır senkron iş yapmak.** Teslimat sıcak yolun dışındadır, ancak bloklayan bir transport kendi makro görevi sırasında olay döngüsünü yine de meşgul eder. Toplu işleyin ve asenkron olarak gönderin (bkz. `flush()`).
- **Bir `destinations` akışında senkron dosya yazımları.** Olay döngüsünü bloklarlar. Bunun yerine asenkron bir akış ve işletim sistemi düzeyinde bir log aktarıcısı tercih edin.
- **Yapısal kayıtları düz metin olarak yazmak.** `String(log)` yapan bir alıcı yapısal loglamanın amacını boşa çıkarır. JSON'u / nesneyi olduğu gibi koruyun.
- **Yerleşik bir `FileTransport` / döndürmeye güvenmek.** Böyle bir şey yoktur. Döndürmeli bir akışla `destinations` kullanın veya stdout'u aktarın.
