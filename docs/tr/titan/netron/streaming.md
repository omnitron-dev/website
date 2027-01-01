---
sidebar_position: 5
id: "tr/titan/netron/streaming"
slug: "/tr/docs/titan/netron/streaming"
title: "Akış"
description: "AsyncIterable yöntemleri, sunucu itmesi, geri basınç."
locale: "tr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Akış {#streaming}

Netron, sunucu akış (server-streaming) yöntemlerini destekler. Sunucu tarafında bir
`async *` üreteci (generator) yazarsınız (veya doğrudan bir `NetronReadableStream`
döndürürsünüz). Bir yöntem async üreteç döndürdüğünde ve çağıran uzak olduğunda,
servis saplaması (service stub) üreteci bir `NetronWritableStream` içine sarar,
yönlendirir (`stream.pipeFrom(generator)`) ve ağ üzerinden bir `StreamReference`
döndürür (`ServiceStub.call` içindeki `isAsyncGenerator` dalı). Alıcı eş (peer),
diğer yarıyı bir `NetronReadableStream` olarak yeniden oluşturur
(`RemotePeer.handlePacket` içindeki `TYPE_STREAM`).

Akış temel birimleri (primitives), WHATWG Web Streams API veya yerel async yinelenebilirler
(async iterables) üzerine değil, **`readable-stream` paketi** (kullanıcı alanı Node.js
akış uygulaması) üzerine kuruludur: `NetronReadableStream extends Readable` ve
`NetronWritableStream extends Writable` sınıflarının her ikisi de `objectMode`
modundadır (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` ayrıca
`isNetronStream(value)` koruyucusunu dışa aktarır). Alınan akış bir `Readable`
olduğundan, bunu akış olaylarıyla (`.on('data')` / `.on('end')`) veya `for await`
ile tüketebilirsiniz — bir `Readable` aynı zamanda async-yinelenebilirdir
(async-iterable). Aşağıdaki örneklerde kısalık açısından `for await` kullanılmıştır.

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

Akış için WebSocket, TCP veya Unix aktarımı (transport) gerekir. HTTP
aktarımı bir akış kanalı açmaz — bunun yerine yanıtı göndermeden önce bir
**`async *` üretecini bir diziye toplar**
(`netron/transport/http/server.ts` içindeki `collectAsyncGeneratorValues`).
Toplama işlemi `maxAsyncGeneratorItems` ile sınırlandırılmıştır (bir sunucu
seçeneği; varsayılan `10000`, `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS` sabiti). Üreteç bu
sınırı aştığında sunucu `PAYLOAD_TOO_LARGE` koduna sahip bir `TitanError` fırlatır
(aynı yöntemden); diğer (`TitanError` olmayan) yineleme hataları ise tüm isteği
başarısız kılmak yerine o ana kadar toplanan kısmi sonuçları döndürür. Dolayısıyla HTTP
üzerinden canlı bir akış değil, sınırlı bir toplu sonuç (batch) alırsınız — gerçek
akış için WS/TCP/Unix kullanın veya sayfalama (pagination) yapın.

## Akış yöntemi tanımlama {#defining-a-streaming-method}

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

Yöntem bir async üreteçtir (`async *`). Her `yield`, istemciye gönderilen
bir değere dönüşür.

## Bir akışı tüketme {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

`for await` döngüsü sunucu değer ürettiği (`yield`) sürece çalışır.
Sunucunun üreteci sonlandığında (`return`) döngü biter. Sunucu hata
fırlatırsa döngü de hata fırlatır.

## Geri basınç {#backpressure}

Geri basınç (backpressure) gerçektir. Üretici, standart `write()` → `await once('drain')`
döngüsünü kullanan bir `NetronWritableStream` içine sarılır; `sendPacket`
akış paketleri için de soket gönderim geri çağrısını (socket-send callback)
beklediğinden (T#43 içinde düzeltildi), üretici gerçek soket tıkanıklığını
hisseder ve `async *` üreteci `yield` noktasında etkin bir şekilde duraklar.

Yine de sınırlı tamponlar *mevcuttur*: okunabilir taraftaki yeniden sıralama
ve duraklatılmış okuyucu kuyruğu **hem** `10,000` paket (`MAX_BUFFER_SIZE`)
hem de `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`) ile sınırlandırılmıştır; bu sınırların
herhangi biri aşılırsa **akış geri basınç hatasıyla imha edilir** ve okuyucu
talebi geri döndüğünde `_read()` içinde boşaltma (draining) yeniden başlar.
Yinelenen veya yeniden iletilen paketler son teslim sürelerini sıfırlamadan
yok sayılır; geçersiz indeksler, son olmayan null yükler (payloads) veya
tutarsız sonlandırmalar reddedilir. `streamTimeout`, `isLive: true` akışları
için bile eksik çerçeve (frame) boşluklarında uygulanır (kesintisiz canlı
akışlar yine süresiz olarak boşta bekleyebilir ve sonraki paketler daha
önceki bir eksik çerçeve son teslim süresini uzatamaz). Hâlâ eksik veya
teslim edilmemiş çerçeveler varsa `close()` ve `forceClose()` akışı bir
`streamClosed` hatasıyla imha eder ve parçalar (chunks) RPC sonucundan önce
ulaştığında `StreamReference.to` mevcut bir istekli (eager) alıcıyı yeniden
kullanır. Ayrıca eş başına akış sayısı üst sınırları da vardır; bu nedenle
taşma, imkânsız bir durum değil, yönetilen bir hata modudur.

Bu, yavaş bir istemcinin hızlı bir üreticiyi yavaşlatabileceği anlamına gelir.
Üretici tarafında boşaltmaya ihtiyacınız varsa (örneğin, üretici taşabilecek
bir kuyruksa), açık bir düşürme veya bağlantıyı kesme mantığı uygulayın:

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

İptal, **ağ üzerinde tek yönlüdür** ve yön önemlidir.

**Üretici → tüketici** yönü kablolanmıştır (desteklenir). Hem `NetronReadableStreamOptions`
hem de `NetronWritableStreamOptions` isteğe bağlı bir `signal?: AbortSignal`
kabul eder (zaten iptal edilmişse hata fırlatır). Sunucunun `NetronWritableStream`
nesnesi tamamlandığında (`end()`) bir akış sonu (end-of-stream) son parçası
gönderir; `destroy()` ile imha edildiğinde veya iptal edildiğinde ise açık bir
`TYPE_STREAM_CLOSE` paketi gönderir (`NetronWritableStream.finalizing`) ve
`pipeFrom`, engellenmiş `iterator.next()` ile `'drain'` beklemelerini hemen
iptal eder — takılı kalmış bir kaynakta sonlandırmayı (teardown) bloklamadan
`source.destroy()` veya `iterator.return()` çağrısı yapar — bu sırada tüketicinin
okunabilir akışı zorla kapanır (`RemotePeer.handlePacket` içindeki `TYPE_STREAM_CLOSE`
→ `stream.forceClose(reason)`). Bu ikisi birbirini dışlar — zarif (graceful) bir
bitiş EOS parçasını kullanır, imha (destroy) ise kapatma paketini kullanır
(`writable-stream.ts` içindeki `finalizing` koruyucusu her ikisinin de yayılmasını
önler).

**Tüketici → üretici** yönü kablolanmamıştır (*desteklenmez*). Alınan
akış bir `NetronReadableStream` nesnesidir ve `destroy()` yöntemi
(`NetronReadableStream.destroy`) yalnızca yerel olarak sonlandırır — üreticiye
geri **hiçbir** paket göndermez. Bozulmuş/imha edilmiş bir okunabilir akışın
yukarı akıştaki (upstream) yazılabilir akışı bilgilendirdiği hiçbir kod yolu yoktur.
Dolayısıyla istemcinin `for await` döngüsünden temiz bir `break` ile çıkması
sunucuya **sinyal göndermez**: bir sonraki `sendStreamChunk` yazımı ölü sokete
karşı başarısız olana kadar (veya bağlantı kopana kadar) üreteç çekilmeye devam
eder; bu noktada `pipeFrom` hatayı yakalar ve yazılabilir akışı imha eder.
İstemcinin `break` yapmasından hemen sonra sunucu tarafında anında sonlandırma
beklemeyin — sonlandırmayı anlık değil, başarısız yazma işleminin tetiklediği
nihai bir süreç olarak değerlendirin.

Yazma tarafı başarısız olduğunda (veya bağlantı koptuğunda) üreteç *gerçekten*
çözüldüğü (unwind) için, kaynakları her zaman bir `finally` bloğunda serbest bırakın:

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

Deterministik iptal için, yineleyici (iterator) sonlandırmasına güvenmek yerine
istemciye servis üzerinde açık bir "unsubscribe"/"stop" yöntemi sunun.

## Yeniden bağlanma {#reconnection}

WebSocket otomatik olarak yeniden bağlanır (istemci üzerinden yapılandırılabilir).
Yeniden bağlanmada **akışlar kaldığı yerden devam etmez** — istemcinin yeniden
abone olması gerekir. Bu kasıtlı bir tasarımdır: sunucu, istemcinin neyi
kaçırdığını bilemez.

Devam ettirilebilir (resumable) akışlar için sözleşmeniz (contract) bir kontrol
noktası (checkpoint) kabul etmelidir:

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

İstemci, devam etmek için son gördüğü kimliği (ID) iletir:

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

Tek yöntemli bir *duplex* sözdizimi şekeri (sugar) yoktur — bir yöntem iki
yönlü tek bir kanal döndürmez. Ancak tam çift yönlü (full duplex) iletişim
için temel birimler mevcuttur: bir `NetronWritableStream` **istemci→sunucu**
yönünde akış sağlar ve bir akış (okunabilir veya yazılabilir) **yöntem argümanı
olarak geçirilebilir** — Netron bunu bir akış referansı olarak serileştirir
ve karşı tarafta canlı bir akış olarak yeniden oluşturur.

Dolayısıyla tam çift yönlü protokoller (işbirlikli düzenleme, çok oyunculu
oyunlar) için tek yönlü akışları birleştirirsiniz: sunucu→istemci yönünde
bir akış döndürür ve/veya istemci→sunucu yönünde bir akışı argüman olarak
iletirsiniz.

## Performans {#performance}

Her akış aşağıdakilere sahiptir:

- Kalıcı bir bağlantı (WS / TCP / Unix).
- Akış başına bir mesaj ilişkilendirme kimliği (correlation ID).
- Her iki tarafta bir async yineleyici (iterator).

Her `yield` başına maliyet, tekli (unary) bir çağrıyla aynıdır — msgpack
kodlaması + yazma. İşlem hacmi (throughput), aktarım katmanı (transport) ile
sınırlıdır.

## Anti-desenler {#anti-patterns}

- **Önemsiz (trivial) değerlerden oluşan bir akış döndürmek.** Her `yield`
  başına tek bir dize (string) gönderen bir akış savurgandır — mesaj başına ek
  yük (overhead) asıl yükü (payload) aşar. Mümkün olduğunda diziler halinde
  gruplayın (batch).
- **Kaynak serbest bırakma için `finally` kullanmamak.** Her akış, iptal
  durumunda temizlik yapmalıdır. Bunu unutmak, yeniden bağlanmalar boyunca
  katlanarak büyüyen sızıntılara yol açar.
- **Sınırsız tamponlar.** Değerleri geri basınç olmadan tamponlamayın.
  Doğrudan kaynak yineleyiciden `yield` edin ve geri basıncı aktarım
  katmanının uygulamasına izin verin.
- **Yoklama (polling) yeterli olacakken akış kullanmak.** Her 30 saniyede bir
  değer üreten bir akış, yalnızca daha fazla durum (state) tutan bir yoklamadır.
  Bunun yerine bir zamanlayıcı üzerinde çağrılan tekli (unary) bir yöntem kullanın.
