---
sidebar_position: 5
id: "tr/titan/netron/streaming"
slug: "/tr/docs/titan/netron/streaming"
title: "Akış"
description: "AsyncIterable metotları, sunucu itmesi, geri basınç."
locale: "tr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Akış {#streaming}

Netron, sunucu akışı (server-streaming) metotlarını destekler. Sunucu tarafında bir
`async *` üreteci (generator) yazarsınız (veya doğrudan bir `NetronReadableStream` döndürürsünüz).
Bir metot asenkron bir üreteç döndürdüğünde ve çağıran taraf uzak (remote) olduğunda,
servis vekili (service stub) üreteci bir `NetronWritableStream` içine sarar,
yönlendirir (`stream.pipeFrom(generator)`) ve ağ üzerinden bir `StreamReference`
döndürür (`ServiceStub.call` içindeki `isAsyncGenerator` dalı). Alıcı eş (peer),
diğer yarıyı bir `NetronReadableStream` olarak yeniden oluşturur (`RemotePeer.handlePacket` içindeki `TYPE_STREAM`).

Akış temel yapı taşları, WHATWG Web Streams API veya yerleşik asenkron yinelenebilirler
(async iterables) yerine **`readable-stream` paketi**
(kullanıcı alanı Node.js streams uygulaması) üzerine kurulmuştur: her ikisi de
`objectMode` modunda çalışan `NetronReadableStream extends Readable` ve
`NetronWritableStream extends Writable` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`). Alınan akış bir `Readable` olduğu için
onu hem akış olaylarıyla (`.on('data')` / `.on('end')`) hem de `for await` ile
tüketebilirsiniz — bir `Readable` asenkron olarak yinelenebilirdir. Aşağıdaki örnekler
kısalık açısından `for await` kullanmaktadır.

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
aktarımı bir akış kanalı açmaz — bunun yerine yanıtı göndermeden önce **bir
`async *` üretecini bir diziye toplar**
(`netron/transport/http/server.ts` içindeki `collectAsyncGeneratorValues`).
Toplama işlemi `maxAsyncGeneratorItems` ile sınırlandırılmıştır (bir sunucu seçeneği,
varsayılanı `10000`, yani `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS` sabiti). Üreteç bu
sınırı aştığında sunucu `PAYLOAD_TOO_LARGE` kodlu bir `TitanError` fırlatır
(aynı metot içinden); diğer (`TitanError` olmayan) yineleme hataları, tüm isteği
başarısız kılmak yerine o ana kadar toplanmış kısmi sonuçları döndürür.
Dolayısıyla HTTP üzerinden canlı bir akış değil, sınırlı bir toplu sonuç (batch) alırsınız —
gerçek akış için WS/TCP/Unix kullanın veya sayfalama yapın.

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

Metot bir asenkron üreteçtir (`async *`). Her `yield` ifadesi,
istemciye gönderilen bir değere dönüşür.

## Bir akışı tüketme {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

`for await` döngüsü sunucu değer ürettiği (`yield`) sürece çalışır.
Sunucunun üreteci sonlandığında (`return`) döngü biter. Sunucu hata fırlatırsa
döngü de hata fırlatır.

## Geri basınç {#backpressure}

Geri basınç (backpressure) gerçektir. Üretici, standart `write()` → `await once('drain')`
döngüsünü kullanan bir `NetronWritableStream` içine sarılır; `sendPacket` akış
paketleri için de soket gönderme geri çağırımını beklediğinden (T#43'te düzeltildi),
üretici gerçek soket tıkanıklığını hisseder ve `async *` üreteci `yield`
noktasında etkin bir şekilde duraklar.

Yine de sınırlı tamponlar *mevcuttur*: okunabilir (readable) taraf bir
yeniden sıralama tamponu (`MAX_BUFFER_SIZE`, 10.000 parça) tutar ve taşma durumunda
**akışı bir geri basınç hatasıyla yok eder**; ayrıca eş başına akış sayısı
sınırları da vardır. Dolayısıyla taşma imkânsız değildir, ancak ele alınan bir hata durumudur.

Bu, yavaş bir istemcinin hızlı bir üreticiyi yavaşlatabileceği anlamına gelir.
Üretici tarafında boşaltma (draining) gerekiyorsa (örneğin üretici taşabilecek
bir kuyruksa), açık bir veri düşürme veya bağlantıyı kesme mantığı uygulayın:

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

İptal işlemi **ağ üzerinde tek yönlüdür** ve yönü önem taşır.

**Üretici → tüketici** yönü bağlıdır. Sunucunun `NetronWritableStream`
nesnesi tamamlandığında (`end()`) bir akış sonu final parçası gönderir;
`destroy()` ile yok edildiğinde ise açık bir `TYPE_STREAM_CLOSE` paketi gönderir
(`NetronWritableStream.finalizing`) ve tüketicinin okunabilir akışı zorla kapanarak
yanıt verir (`RemotePeer.handlePacket` içindeki `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`).
Bu ikisi birbirini dışlar — düzgün bir sonlandırma EOS parçasını, yok etme işlemi ise
kapatma paketini kullanır (`writable-stream.ts` içindeki `finalizing` koruması
her ikisinin birden yayılmasını engeller).

**Tüketici → üretici** yönü ise *bağlı değildir*. Alınan akış bir
`NetronReadableStream` nesnesidir ve `destroy()` metodu
(`NetronReadableStream.destroy`) yalnızca yerel olarak sonlandırma yapar —
üreticiye geri **hiçbir** paket göndermez. Bozulmuş/yok edilmiş bir okunabilir
akışın yukarı akıştaki yazılabilir akışı bilgilendirdiği bir kod yolu yoktur.
Bu nedenle istemcinin `for await` döngüsünden temiz bir `break` ile çıkması
sunucuya **sinyal göndermez**: üreteç, bir sonraki `sendStreamChunk` yazma işlemi
ölü soket üzerinde başarısız olana (veya bağlantı kopana) kadar çekilmeye devam eder;
bu noktada `pipeFrom` hatayı yakalar ve yazılabilir akışı yok eder. İstemci tarafındaki
bir `break` sonrasında sunucu tarafında anında sonlandırma yapılacağına güvenmeyin —
sonlandırmayı anlık değil, başarısız yazma işlemiyle tetiklenen nihai bir süreç
olarak değerlendirin.

Yazma tarafı başarısız olduğunda (veya bağlantı koptuğunda) üreteç çözüleceği
(unwind) için, kaynakları her zaman bir `finally` bloğu içinde serbest bırakın:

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

Deterministik bir iptal için, yineleyici (iterator) sonlandırmasına güvenmek
yerine istemciye servis üzerinde açık bir "unsubscribe"/"stop" metodu sunun.

## Yeniden bağlanma {#reconnection}

WebSocket otomatik olarak yeniden bağlanır (istemci üzerinden yapılandırılabilir).
Yeniden bağlanıldığında **akışlar kaldığı yerden devam etmez** — istemcinin
yeniden abone olması gerekir. Bu kasıtlı bir tasarımdır: sunucu, istemcinin
neleri kaçırdığını bilemez.

Kaldığı yerden devam edebilen akışlar için sözleşmeniz bir kontrol noktası (checkpoint) kabul etmelidir:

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

İstemci devam etmek için en son gördüğü kimliği iletir:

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

Tek metotlu bir *çift yönlü (duplex)* sözdizimi kolaylığı yoktur — bir metot tek bir
iki yönlü kanal döndürmez. Ancak tam çift yönlü (full duplex) iletişim için gerekli
temel yapı taşları mevcuttur: bir `NetronWritableStream` **istemci→sunucu** yönünde
akış sağlar ve bir akış (okunabilir veya yazılabilir) **metot argümanı olarak
geçirilebilir** — Netron bunu bir akış referansı olarak serileştirir ve karşı
tarafta canlı bir akış olarak yeniden oluşturur.

Dolayısıyla tam çift yönlü protokoller (ortak düzenleme, çok oyunculu oyunlar)
için tek yönlü akışları birleştirirsiniz: sunucu→istemci yönlü bir akış döndürür
ve/veya argüman olarak istemci→sunucu yönlü bir akış geçirirsiniz.

## Performans {#performance}

Her akış şunlara sahiptir:

- Kalıcı bir bağlantı (WS / TCP / Unix).
- Akış başına bir mesaj korelasyon kimliği.
- Her iki tarafta birer asenkron yineleyici.

Her `yield` başına maliyet, tekli (unary) bir çağrıyla aynıdır — msgpack
kodlaması + yazma işlemi. Veri işleme hızı (throughput) aktarım katmanıyla sınırlıdır.

## Anti-kalıplar {#anti-patterns}

- **Önemsiz değerlerden oluşan bir akış döndürmek.** Her `yield` başına tek
  bir dize gönderen bir akış savurgandır — mesaj başına düşen ek yük,
  taşınan veriden daha fazladır. Mümkün olduğunda verileri diziler halinde
  gruplayın (batch).
- **Kaynak serbest bırakmak için `finally` kullanmamak.** Her akış, iptal
  durumunda temizlik yapmalıdır. Bunu unutmak, yeniden bağlanmalar boyunca
  biriken sızıntılara yol açar.
- **Sınırsız tamponlar.** Değerleri geri basınç olmadan tamponlamayın.
  Doğrudan kaynak yineleyiciden `yield` edin ve aktarım katmanının geri basınç
  uygulamasına izin verin.
- **Yoklamanın yeterli olacağı yerde akış kullanmak.** Her 30 saniyede bir
  değer üreten bir akış, yalnızca daha fazla durum (state) barındıran bir
  yoklamadan ibarettir. Bunun yerine bir zamanlayıcı üzerinde çağrılan tekli
  bir metot kullanın.
