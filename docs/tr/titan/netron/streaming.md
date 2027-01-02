---
sidebar_position: 5
id: "tr/titan/netron/streaming"
slug: "/tr/docs/titan/netron/streaming"
title: "Akış"
description: "AsyncIterable metotları, sunucu gönderimi (server-push), geri basınç."
locale: "tr"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Akış {#streaming}

Netron, sunucu akışı (server-streaming) metotlarını destekler. Sunucu tarafında bir
`async *` üreteci (generator) yazarsınız (veya doğrudan bir `NetronReadableStream` döndürürsünüz).
Bir metot asenkron bir üreteç döndürdüğünde ve çağıran taraf uzak bir uç olduğunda,
servis saplaması (service stub) üreteci bir `NetronWritableStream` içine sarar, ona
yönlendirir (`stream.pipeFrom(generator)`) ve ağ üzerinden bir `StreamReference` döndürür
(`ServiceStub.call` içindeki `isAsyncGenerator` dalı). Alıcı eş ise diğer yarıyı bir
`NetronReadableStream` olarak yeniden oluşturur (`RemotePeer.handlePacket` içindeki `TYPE_STREAM`).

Akış ilkelleri, WHATWG Web Streams API'si veya yerleşik asenkron yinelenebilirler yerine
**`readable-stream` paketi** (kullanıcı alanı Node.js stream uygulaması) üzerine kuruludur:
`NetronReadableStream extends Readable` ve `NetronWritableStream extends Writable`
sınıflarının her ikisi de `objectMode` modunda çalışır (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; ayrıca `@omnitron-dev/titan/netron`,
`isNetronStream(value)` koruyucusunu dışa aktarır). Alınan akış bir `Readable` olduğundan,
onu hem akış olaylarıyla (`.on('data')` / `.on('end')`) hem de `for await` ile
tüketebilirsiniz — bir `Readable`, asenkron olarak yinelenebilirdir (async-iterable).
Aşağıdaki örneklerde kısalık açısından `for await` kullanılmıştır.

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

Akış iletimi WebSocket, TCP veya Unix aktarım katmanı gerektirir. HTTP
aktarım katmanı bir akış kanalı açmaz — bunun yerine yanıtı göndermeden önce
**`async *` üretecini bir diziye toplar** (`netron/transport/http/server.ts` içindeki
`collectAsyncGeneratorValues`). Toplama işlemi `maxAsyncGeneratorItems` (bir sunucu seçeneği;
varsayılan `10000`, `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS` sabiti) ile sınırlandırılmıştır.
Üreteç bu sınırı aştığında sunucu `PAYLOAD_TOO_LARGE` kodlu bir `TitanError` fırlatır
(aynı metot içinden); diğer (`TitanError` olmayan) yineleme hataları ise tüm isteği
başarısız kılmak yerine o ana kadar toplanan kısmi sonuçları döndürür. Dolayısıyla HTTP
üzerinden canlı bir akış değil, sınırlı bir toplu yanıt alırsınız — gerçek akış için
WS/TCP/Unix kullanın veya sayfalama uygulayın.

## Bir akış metodu tanımlama {#defining-a-streaming-method}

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

Metot bir asenkron üreteçtir (`async *`). Her `yield`, istemciye gönderilen bir değere dönüşür.

## Bir akışı tüketme {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

`for await` döngüsü, sunucu değer ürettiği sürece çalışır. Sunucudaki üreteç
sonlanıp döndüğünde döngü biter. Sunucu hata fırlatırsa döngü de hata fırlatır.

## Geri basınç (Backpressure) {#backpressure}

Geri basınç gerçektir. Üretici, standart `write()` → `await once('drain')` döngüsünü
kullanan bir `NetronWritableStream` içine sarılır; `sendPacket`, akış paketleri için de
soket gönderim geri çağırımını beklediğinden (T#43 ile düzeltilmiştir), üretici gerçek
soket tıkanıklığını hisseder ve `async *` üreteci fiilen `yield` noktasında duraklar.

Bununla birlikte sınırlı tampon bellekler *mevcuttur*: okunabilir taraftaki yeniden
sıralama ve duraklatılmış okuyucu kuyruğu **hem** `10,000` paket (`MAX_BUFFER_SIZE`)
**hem de** `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`) ile sınırlandırılmıştır; bu sınırlardan
herhangi biri aşılırsa **akışı bir geri basınç hatasıyla yok eder** ve okuyucu talebi
geri döndüğünde `_read()` içinde boşaltmaya devam eder. Yinelenen veya yeniden iletilen
paketler zaman aşımlarını sıfırlamadan yok sayılır; geçersiz indeksler, son olmayan
`null` yükler veya tutarsız sonlandırmalar reddedilir. `streamTimeout`, `isLive: true`
akışları için bile eksik çerçeve boşluklarında uygulanır (kesintisiz canlı akışlar hâlâ
süresiz olarak boşta kalabilir ve daha sonra gelen paketler daha önceki bir eksik çerçeve
süresini uzatamaz). `closeStream()`, tamponlanmış bitişik paketleri boşaltır ve bir
boşlukta eksik çerçeveler varsa akışı `streamClosed` ile yok eder; `forceClose()` ise
teslim edilmemiş herhangi bir tamponlanmış çerçeve kalmışsa `streamClosed` ile yok eder;
ayrıca parçalar RPC sonucundan önce ulaştığında `StreamReference.to` mevcut bir hevesli
(eager) alıcıyı yeniden kullanır. Eş başına akış sayısı üst sınırları da vardır; bu
nedenle taşma imkânsız bir durum değil, yönetilen bir hata modudur.

Bu, yavaş bir istemcinin hızlı bir üreticiyi yavaşlatabileceği anlamına gelir. Üretici
tarafında boşaltmaya ihtiyacınız varsa (örneğin, üretici taşacak bir kuyruksa),
açık bir paket düşürme veya bağlantıyı kesme mantığı uygulayın:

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

İptal işlemi **ağ üzerinde tek yönlüdür** ve yönü önemlidir.

**Üretici → tüketici** yönü ağ üzerinden bağlıdır. Hem `NetronReadableStreamOptions`
hem de `NetronWritableStreamOptions` isteğe bağlı bir `signal?: AbortSignal` kabul eder
(zaten iptal edilmişse hata fırlatır). Sunucunun `NetronWritableStream` akışı tamamlandığında
(`end()`) bir akış sonu (EOS) son parçası gönderir; `destroy()` edildiğinde veya iptal
edildiğinde ise açık bir `TYPE_STREAM_CLOSE` paketi gönderir (`NetronWritableStream.finalizing`)
ve `pipeFrom`, bloke olmuş `iterator.next()` ile `'drain'` beklemelerini hemen iptal eder —
takılı kalmış bir kaynakta kapanışı engellemeden `source.destroy()` veya `iterator.return()`
çağırır — bu sırada tüketicinin okunabilir akışı zorla kapatılır (`RemotePeer.handlePacket`
içindeki `TYPE_STREAM_CLOSE` → `stream.forceClose(reason)`). Bu iki yol birbirini dışlar —
düzgün bir sonlandırma EOS parçasını, yok etme ise kapatma paketini kullanır
(`writable-stream.ts` içindeki `finalizing` koruması her ikisinin birden gönderilmesini engeller).

**Tüketici → üretici** yönü ağ üzerinden bağlı *değildir*. Alınan akış bir
`NetronReadableStream` nesnesidir ve `destroy()` metodu (`NetronReadableStream.destroy`)
yalnızca yerel olarak sonlandırma yapar — üreticiye geri **hiçbir** paket göndermez.
Bozulmuş/yok edilmiş bir okunabilir akışın yukarı yöndeki yazılabilir akışı bilgilendirdiği
bir kod yolu yoktur. Dolayısıyla istemcinin `for await` döngüsünden temiz bir `break` ile
çıkması sunucuya sinyal **göndermez**: bir sonraki `sendStreamChunk` yazımı ölü sokete karşı
başarısız olana (veya bağlantı kopana) kadar üreteçten değer çekilmeye devam edilir; bu
noktada `pipeFrom` hatayı yakalar ve yazılabilir akışı yok eder. İstemcideki bir `break`
sonrasında sunucu tarafında anında kapanma gerçekleşeceğine güvenmeyin — kapanmayı anlık
değil, başarısız yazma işlemiyle tetiklenen nihai bir süreç olarak ele alın.

Yazma tarafı başarısız olduğunda (veya bağlantı koptuğunda) üreteç sonlandırıldığı için
kaynakları her zaman bir `finally` bloğunda serbest bırakın:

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

Deterministik bir iptal için, yineleyici kapanışına güvenmek yerine istemciye servis
üzerinde açık bir "unsubscribe"/"stop" metodu sunun.

## Yeniden bağlanma {#reconnection}

WebSocket otomatik olarak yeniden bağlanır (istemci üzerinden yapılandırılabilir). Yeniden
bağlanmada **akışlar kaldığı yerden devam etmez** — istemcinin yeniden abone olması gerekir.
Bu kasıtlı bir tasarımdır: sunucu, istemcinin neleri kaçırdığını bilemez.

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

İstemci, kaldığı yerden devam etmek için en son gördüğü kimliği iletir:

```typescript
let lastSeen: string | undefined;
while (true) {
  try {
    const stream = await orders.watchAll(lastSeen);
    for await (const order of stream) {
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

Tek metotluk bir *çift yönlü (duplex)* sözdizimi kolaylığı yoktur — bir metot tek bir
iki yönlü kanal döndürmez. Ancak tam çift yönlü iletişim için gerekli ilkeller mevcuttur:
bir `NetronWritableStream` **istemci→sunucu** yönünde akış sağlar ve bir akış (okunabilir
veya yazılabilir) **metot argümanı olarak geçirilebilir** — Netron bunu bir akış referansı
olarak serileştirir ve karşı tarafta canlı bir akış olarak yeniden oluşturur.

Dolayısıyla tam çift yönlü protokoller (ortak düzenleme, çok oyunculu oyunlar) için tek
yönlü akışları birleştirirsiniz: bir sunucu→istemci akışı döndürür ve/veya argüman olarak
bir istemci→sunucu akışı geçirirsiniz.

## Performans {#performance}

Her akış şunlara sahiptir:

- Kalıcı bir bağlantı (WS / TCP / Unix).
- Akış başına bir mesaj ilişkilendirme kimliği.
- Her iki tarafta birer asenkron yineleyici.

Her `yield` başına maliyet, tekli (unary) bir çağrıyla aynıdır — msgpack kodlaması +
yazma işlemi. Veri aktarım hızı, aktarım katmanı tarafından sınırlanır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Önemsiz değerlerden oluşan bir akış döndürmek.** Her `yield` için tek bir dize
  göndermek savurgancadır — mesaj başına düşen ek yük, gerçek yükü aşar. Mümkün
  olduğunda değerleri diziler halinde gruplayın.
- **Kaynakları serbest bırakmak için `finally` kullanmamak.** Her akış iptal edildiğinde
  temizlik yapmalıdır. Bunun unutulması, yeniden bağlanmalar boyunca katlanarak büyüyen
  sızıntılara yol açar.
- **Sınırsız tampon bellekler.** Geri basınç olmadan değerleri tamponlamayın. Doğrudan
  kaynak yineleyiciden `yield` edin ve aktarım katmanının geri basınç uygulamasına izin verin.
- **Yoklama (polling) yeterli olacakken akış kullanmak.** Her 30 saniyede bir değer üreten
  bir akış, yalnızca daha fazla durum barındıran bir yoklamadan ibarettir. Bunun yerine
  zamanlayıcıyla çağrılan tekli bir metot kullanın.
