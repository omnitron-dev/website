---
sidebar_position: 5
id: "tr/titan/netron/streaming"
slug: "/tr/docs/titan/netron/streaming"
title: "Akış"
description: "AsyncIterable metotları, sunucu itmesi (server-push), geri basınç (backpressure)."
locale: "tr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Akış {#streaming}

Netron, sunucu akışı (server-streaming) metotlarını destekler. Sunucu tarafında bir `async *` üreteci (generator) yazarsınız (veya doğrudan bir `NetronReadableStream` döndürürsünüz). Bir metot async üreteç döndürdüğünde ve çağıran taraf uzak (remote) olduğunda, servis saplaması (service stub) üreteci bir `NetronWritableStream` içine sarar, ona yönlendirir (`stream.pipeFrom(generator)`) ve ağ üzerinden bir `StreamReference` döndürür (`ServiceStub.call` içindeki `isAsyncGenerator` dalı). Alıcı eş (peer), diğer yarıyı bir `NetronReadableStream` olarak yeniden oluşturur (`RemotePeer.handlePacket` içindeki `TYPE_STREAM`).

Akış ilkelleri (stream primitives), WHATWG Web Streams API'ı veya yerel async yinelenebilirler (async iterables) üzerine değil, **`readable-stream` paketi** (userland Node.js akış implementasyonu) üzerine kuruludur: `NetronReadableStream extends Readable` ve `NetronWritableStream extends Writable`, her ikisi de `objectMode` modundadır (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` ayrıca `isNetronStream(value)` koruyucusunu da dışa aktarır). Alınan akış bir `Readable` olduğu için onu ister akış olaylarıyla (`.on('data')` / `.on('end')`) ister `for await` ile tüketebilirsiniz — bir `Readable`, async-yinelenebilirdir (async-iterable). Aşağıdaki örnekler kısalık adına `for await` kullanmaktadır.

```mermaid
sequenceDiagram
  participant C as Client
  participant T as Transport (WS/TCP/Unix)
  participant S as Server (async generator)

  C->>T: queryInterface + call watchAll()
  T->>S: open stream
  loop while server yields
    S-->>T: yield event
    T-->>C: chunk
    C->>C: process
  end
  alt client stops reading
    C->>C: destroy received stream (no upstream signal)
    Note over S: server unwinds only when its<br/>next write to the socket fails
    S->>S: finally { release resources }
  else server done
    S-->>T: close
    T-->>C: end of stream
  end
```

Akış için WebSocket, TCP veya Unix aktarımı (transport) gerekir. HTTP aktarımı bir akış kanalı açmaz — bunun yerine yanıtı göndermeden önce **bir `async *` üretecini bir dizi (array) içinde toplar** (`netron/transport/http/server.ts` içindeki `collectAsyncGeneratorValues`). Toplama işlemi `maxAsyncGeneratorItems` ile sınırlandırılmıştır (bir sunucu seçeneğidir, varsayılan `10000`, `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS` sabiti). Üreteç bu sınırı aştığında sunucu `PAYLOAD_TOO_LARGE` kodlu bir `TitanError` fırlatır (aynı metottan); diğer (`TitanError` olmayan) yineleme hataları ise tüm isteği başarısız kılmak yerine o ana kadar toplanan kısmi sonuçları döndürür. Dolayısıyla HTTP üzerinden canlı bir akış değil, sınırlı bir yığın (batch) alırsınız — gerçek akış için WS/TCP/Unix kullanın veya sayfalama (pagination) yapın.

## Akış metodu tanımlama {#defining-a-streaming-method}

```typescript
@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async *watchAll(): AsyncIterable<Order> {
    for await (const event of this.queue.subscribe('orders.*')) {
      yield event.order;
    }
  }
}
```

Metot bir async üreteçtir (`async *`). Her `yield`, istemciye gönderilen bir değere dönüşür.

## Akışı tüketme {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

`for await` döngüsü sunucu `yield` ettiği sürece çalışır. Sunucunun üreteci return ettiğinde döngü sona erer. Sunucu hata fırlatırsa döngü de hata fırlatır.

## Geri basınç (Backpressure) {#backpressure}

Geri basınç (backpressure) gerçektir. Üretici, standart `write()` → `await once('drain')` döngüsünü kullanan bir `NetronWritableStream` içine sarılır; `sendPacket`, akış paketleri için de soket gönderim geri çağrısını (socket-send callback) beklediğinden (T#43'te düzeltildi), üretici gerçek soket tıkanıklığını hisseder ve `async *` üreteci `yield` noktasında etkin biçimde duraklar.

Yine de sınırlı tamponlar *mevcuttur*: okunabilir (readable) taraf bir yeniden sıralama tamponu (`MAX_BUFFER_SIZE`, 10 000 parça) tutar ve taşması halinde **akışı** bir geri basınç hatasıyla **yok eder (destroy)**; ayrıca eş başına akış sayısı sınırları da vardır. Yani taşma imkânsız değildir, yönetilen bir hata durumudur.

Bu durum, yavaş bir istemcinin hızlı bir üreticiyi yavaşlatabileceği anlamına gelir. Üretici tarafında boşaltmaya (draining) ihtiyacınız varsa (örneğin üretici taşacak bir kuyruksa), açık bir düşürme veya bağlantıyı kesme (drop-or-disconnect) mantığı uygulayın:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  for await (const event of this.queue.subscribe('orders.*')) {
    if (this.queue.depth() > 10_000) {
      // Disconnect slow client; let them reconnect with a checkpoint.
      throw Errors.unavailable('client too slow; reconnect with cursor');
    }
    yield event.order;
  }
}
```

## İptal {#cancellation}

İptal **hat üzerinde tek yönlüdür** ve yön önemlidir.

**Üretici → tüketici** yönü bağlıdır. Sunucunun `NetronWritableStream`'i tamamlandığında (`end()`) bir akış sonu (end-of-stream) son parçası gönderir; `destroy()` edildiğinde ise açık bir `TYPE_STREAM_CLOSE` paketi gönderir (`NetronWritableStream.finalizing`) ve tüketicinin okunabilir akışı buna zorla kapanarak tepki verir (`RemotePeer.handlePacket` içindeki `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`). İkisi birbirini dışlar — zarif bir sonlandırma EOS parçasını kullanır, yok etme (destroy) ise kapatma paketini kullanır (`writable-stream.ts` içindeki `finalizing` koruyucusu ikisinin birden yayılmasını engeller).

**Tüketici → üretici** yönü bağlı *değildir*. Alınan akış bir `NetronReadableStream`'dir ve bunun `destroy()` metodu (`NetronReadableStream.destroy`) yalnızca yerel olarak sonlandırma yapar — üreticiye geri **hiçbir** paket göndermez. Bozulmuş/yok edilmiş bir okunabilir akışın yukarı akıştaki yazılabilir akışı bilgilendirdiği bir kod yolu yoktur. Dolayısıyla istemcinin `for await` döngüsünden temiz bir `break` ile çıkması sunucuya sinyal **göndermez**: üreteç, bir sonraki `sendStreamChunk` yazımı ölü sokete çarpıp başarısız olana (veya bağlantı kopana) kadar çekilmeye devam eder; bu noktada `pipeFrom` hatayı yakalar ve yazılabilir akışı yok eder. İstemci `break` işlemi sonrasında anında sunucu taraflı sonlandırmaya güvenmeyin — sonlandırmayı anlık değil, başarısız yazma işleminin tetiklediği nihai bir durum olarak ele alın.

Yazma tarafı başarısız olduğunda (veya bağlantı koptuğunda) üreteç geri sarıldığı için, kaynakları her zaman bir `finally` bloğunda serbest bırakın:

```typescript
@Public()
async *watchAll(): AsyncIterable<Order> {
  const sub = this.queue.subscribe('orders.*');
  try {
    for await (const event of sub) {
      yield event.order;
    }
  } finally {
    await sub.unsubscribe();          // runs when the generator unwinds
  }
}
```

Belirlenimci (deterministic) bir iptal için, yineleyici (iterator) sonlandırmasına güvenmek yerine istemciye servis üzerinde açık bir "unsubscribe"/"stop" metodu sunun.

## Yeniden bağlanma {#reconnection}

WebSocket otomatik olarak yeniden bağlanır (istemci üzerinden yapılandırılabilir). Yeniden bağlandığında **akışlar kaldığı yerden devam etmez** — istemcinin yeniden abone olması gerekir. Bu kasıtlı bir tasarımdır: sunucu, istemcinin neleri kaçırdığını bilemez.

Kaldığı yerden devam edebilen (resumable) akışlar için sözleşmeniz (contract) bir kontrol noktası (checkpoint) kabul etmelidir:

```typescript
@Public()
async *watchAll(since?: string): AsyncIterable<Order> {
  // Replay from `since`, then live-tail.
  if (since) {
    for await (const o of this.repo.findAfter(since)) yield o;
  }
  for await (const event of this.queue.subscribe('orders.*')) {
    yield event.order;
  }
}
```

İstemci, kaldığı yerden devam etmek için en son gördüğü ID'yi iletir:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    for await (const order of orders.watchAll(lastSeen)) {
      lastSeen = order.id;
      handle(order);
    }
  } catch (e) {
    if (isReconnectable(e)) continue;
    throw e;
  }
}
```

## Çift yönlü akış {#bidirectional-streaming}

Tek metotlu bir *duplex* sözdizimi şekeri (sugar) yoktur — bir metot tek bir iki yönlü kanal döndürmez. Ancak tam çift yönlü (full duplex) iletişim için ilkeler mevcuttur: bir `NetronWritableStream` **istemci→sunucu** yönünde akış sağlar ve bir akış (okunabilir veya yazılabilir) **bir metot argümanı olarak iletilebilir** — Netron bunu bir akış referansı olarak serileştirir ve karşı tarafta canlı bir akış olarak yeniden oluşturur.

Dolayısıyla tam çift yönlü protokoller (ortak çalışma düzenleme araçları, çok oyunculu oyunlar) için tek yönlü akışları birleştirirsiniz: bir sunucu→istemci akışı döndürür ve/veya argüman olarak bir istemci→sunucu akışı iletirsiniz.

## Performans {#performance}

Her akış şunlara sahiptir:

- Kalıcı bir bağlantı (WS / TCP / Unix).
- Akış başına bir mesaj korelasyon ID'si.
- Her iki tarafta birer async yineleyici (iterator).

`yield` başına maliyet, tekli (unary) bir çağrıyla aynıdır — msgpack kodlama + yazma. İş hacmi (throughput) aktarım katmanı (transport) ile sınırlıdır.

## Anti-pattern'ler {#anti-patterns}

- **Önemsiz (trivial) değerlerden oluşan bir akış döndürmek.** Her `yield` başına tek bir dize (string) gönderen bir akış savurgandır — mesaj başına düşen ek yük (overhead), asıl veriyi (payload) aşar. Mümkün olduğunda diziler halinde gruplayın (batch).
- **Kaynak serbest bırakma için `finally` kullanmamak.** Her akış iptal edildiğinde temizlik yapmalıdır. Bunu unutmak, yeniden bağlanmalar boyunca biriken sızıntılara yol açar.
- **Sınırsız tamponlar.** Değerleri geri basınç olmadan tamponlamayın. Doğrudan kaynak yineleyiciden `yield` edin ve geri basıncı aktarım katmanının uygulamasına izin verin.
- **Yoklamanın (polling) yeterli olacağı yerde akış kullanmak.** Her 30 saniyede bir `yield` eden bir akış, yalnızca daha fazla durum (state) tutan bir yoklamadır. Zamanlayıcı üzerinde çağrılan tekli (unary) bir metot kullanın.
