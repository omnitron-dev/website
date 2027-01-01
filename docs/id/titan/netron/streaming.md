---
sidebar_position: 5
id: "id/titan/netron/streaming"
slug: "/id/docs/titan/netron/streaming"
title: "Aliran Data (Streaming)"
description: "Metode AsyncIterable, server-push, dan backpressure."
locale: "id"
canonicalId: "titan/netron/streaming"
canonicalSha256: "bf6f932dfffa92aa"
---

# Aliran Data (Streaming) {#streaming}

Netron mendukung metode server-streaming. Di sisi server, Anda menulis
generator `async *` (atau mengembalikan `NetronReadableStream` secara langsung). Ketika
sebuah metode mengembalikan async generator dan pemanggilnya bersifat jarak jauh (remote),
service stub membungkus generator tersebut ke dalam `NetronWritableStream` dan menyalurkannya
(`stream.pipeFrom(generator)`), lalu mengembalikan `StreamReference` melalui
jaringan (cabang `isAsyncGenerator` pada `ServiceStub.call`). Peer penerima membangun
kembali sisi pasangannya sebagai `NetronReadableStream` (`TYPE_STREAM` pada `RemotePeer.handlePacket`).

Primitif stream dibangun di atas **paket `readable-stream`**
(implementasi stream Node.js di userland), bukan WHATWG Web
Streams API dan bukan async iterable bawaan: `NetronReadableStream
extends Readable` dan `NetronWritableStream extends Writable`, keduanya dalam
`objectMode` (`netron/streams/readable-stream.ts`,
`netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` juga mengekspor
penjaga tipe `isNetronStream(value)`). Karena stream yang diterima adalah
sebuah `Readable`, Anda dapat mengonsumsinya baik menggunakan event stream
(`.on('data')` / `.on('end')`) maupun dengan `for await` — sebuah `Readable`
bersifat async-iterable. Contoh-contoh di bawah ini menggunakan `for await` agar ringkas.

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

Streaming memerlukan transport WebSocket, TCP, atau Unix. Transport HTTP
tidak membuka kanal streaming — sebaliknya, ia **mengumpulkan
generator `async *` ke dalam sebuah array** sebelum mengirimkan respons
(`collectAsyncGeneratorValues` pada `netron/transport/http/server.ts`).
Pengumpulan ini dibatasi oleh `maxAsyncGeneratorItems` (opsi server,
bawaan `10000`, konstanta `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Ketika generator melampaui
batas tersebut, server melemparkan `TitanError` dengan kode `PAYLOAD_TOO_LARGE`
(dari metode yang sama); kegagalan iterasi lainnya (non-`TitanError`) mengembalikan
hasil parsial yang telah dikumpulkan sejauh itu alih-alih menggagalkan seluruh
permintaan. Jadi, melalui HTTP Anda mendapatkan batch terbatas, bukan live stream — gunakan
WS/TCP/Unix untuk streaming sesungguhnya, atau gunakan paginasi.

## Mendefinisikan metode streaming {#defining-a-streaming-method}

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

Metode ini adalah sebuah async generator (`async *`). Setiap `yield` menjadi
nilai yang dikirim ke klien.

## Mengonsumsi stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Perulangan `for await` berjalan selama server melakukan `yield`. Ketika
generator milik server melakukan `return`, perulangan berakhir. Jika server melemparkan error,
perulangan juga akan melemparkan error.

## Penanganan Backpressure {#backpressure}

Backpressure bekerja secara nyata. Produsen dibungkus dalam `NetronWritableStream`,
yang menggunakan perulangan standar `write()` → `await once('drain')`; karena
`sendPacket` juga menunggu callback pengiriman socket untuk paket stream
(diperbaiki di T#43), produsen merasakan kemacetan socket yang sebenarnya dan
generator `async *` secara efektif berhenti sejenak pada `yield`.

Meskipun demikian, *memang ada* buffer terbatas: antrean pengurutan ulang (reorder) dan
pembaca yang dijeda di sisi readable dibatasi oleh **keduanya**: `10,000` paket (`MAX_BUFFER_SIZE`)
dan `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), yang **menghancurkan stream** dengan error
backpressure jika salah satu batas terlampaui, serta melanjutkan pengosongan di `_read()`
ketika permintaan pembaca kembali ada. Paket duplikat atau yang dikirim ulang diabaikan
tanpa mengatur ulang tenggat waktu, dan indeks yang tidak valid, payload non-final bernilai null, atau
penghentian yang tidak konsisten akan ditolak. `streamTimeout` diberlakukan pada
celah frame yang hilang bahkan untuk stream dengan `isLive: true` (live stream yang berurutan tetap
dapat menganggur tanpa batas waktu, dan paket berikutnya tidak dapat memperpanjang tenggat waktu
frame yang hilang sebelumnya). `close()` dan `forceClose()` menghancurkan stream dengan error `streamClosed`
jika masih ada frame yang hilang atau belum terkirim, dan `StreamReference.to` menggunakan kembali
penerima eager yang sudah ada ketika chunk tiba sebelum hasil RPC. Terdapat
juga batas jumlah stream per peer, sehingga luapan (overflow) merupakan mode kegagalan yang tertangani, bukan
sesuatu yang mustahil terjadi.

Hal ini berarti klien yang lambat dapat memperlambat produsen yang cepat. Jika Anda memerlukan
pengosongan di sisi produsen (misalnya, produsen adalah sebuah antrean yang
akan meluap), terapkan logika pembuangan (drop) atau pemutusan koneksi secara eksplisit:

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

## Pembatalan {#cancellation}

Pembatalan bersifat **satu arah melalui jaringan**, dan arahnya
sangat berpengaruh.

Arah **produsen → konsumen** terhubung melalui jaringan. Baik `NetronReadableStreamOptions`
maupun `NetronWritableStreamOptions` menerima `signal?: AbortSignal` opsional
(melemparkan error jika sudah dibatalkan). Ketika `NetronWritableStream` di server selesai
(`end()`), ia mengirimkan chunk akhir penanda akhir stream (end-of-stream); ketika di-`destroy()` atau
dibatalkan, ia mengirimkan paket `TYPE_STREAM_CLOSE` secara eksplisit
(`NetronWritableStream.finalizing`), dan `pipeFrom` segera membatalkan penantian
`iterator.next()` dan `'drain'` yang terblokir — memanggil `source.destroy()`
atau `iterator.return()` tanpa memblokir proses pembersihan (teardown) pada sumber yang macet — sementara
sisi readable milik konsumen tertutup paksa (`TYPE_STREAM_CLOSE` pada
`RemotePeer.handlePacket` → `stream.forceClose(reason)`). Keduanya saling
eksklusif — penghentian normal menggunakan chunk EOS, sedangkan destroy menggunakan paket close
(penjaga `finalizing` di `writable-stream.ts` mencegah pengiriman keduanya).

Arah **konsumen → produsen** *tidak* terhubung melalui jaringan. Stream yang diterima
adalah `NetronReadableStream`, dan pemanggilan `destroy()`-nya
(`NetronReadableStream.destroy`) hanya menghentikan secara lokal — tidak
mengirimkan paket **apa pun** kembali ke produsen. Tidak ada jalur kode di mana
readable yang rusak/dihancurkan memberi tahu writable di hulu. Jadi, `break`
yang bersih oleh klien untuk keluar dari perulangan `for await` **tidak** memberi sinyal ke
server: generator terus ditarik hingga penulisan
`sendStreamChunk` berikutnya gagal terhadap socket yang sudah mati (atau
koneksi terputus), yang pada titik tersebut `pipeFrom` menangkap error dan
menghancurkan writable. Jangan bergantung pada pembersihan sisi server yang cepat dari
`break` klien — perlakukan pembersihan tersebut sebagai sesuatu yang terjadi pada akhirnya, dipicu oleh kegagalan
penulisan, bukan secara langsung.

Karena generator *memang* berhenti ketika sisi penulisan gagal (atau
koneksi terputus), selalu lepaskan resource di dalam blok `finally`:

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

Untuk pembatalan yang deterministik, berikan metode
"unsubscribe"/"stop" secara eksplisit kepada klien pada layanan alih-alih bergantung pada
teardown iterator.

## Penyambungan Ulang {#reconnection}

WebSocket menyambung ulang secara otomatis (dapat dikonfigurasi melalui klien). Saat
tersambung ulang, **stream tidak dilanjutkan** — klien harus berlangganan ulang (re-subscribe).
Hal ini disengaja: server tidak dapat mengetahui apa yang terlewat oleh klien.

Untuk stream yang dapat dilanjutkan, kontrak Anda harus menerima sebuah checkpoint:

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

Klien mengirimkan ID terakhir yang dilihat untuk melanjutkan:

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

## Streaming dua arah {#bidirectional-streaming}

Tidak ada sintaksis praktis (sugar) *duplex* dalam satu metode — sebuah metode tidak mengembalikan satu
kanal dua arah. Namun, primitif untuk full duplex sudah tersedia:
`NetronWritableStream` mengalirkan data **klien→server**, dan sebuah stream
(readable atau writable) dapat **diteruskan sebagai argumen metode** —
Netron menserialisasikannya sebagai referensi stream dan membangun kembali stream aktif
di sisi seberang.

Jadi, untuk protokol full-duplex (pengeditan kolaboratif, game
multipemain), Anda menggabungkan stream searah: mengembalikan stream server→klien
dan/atau meneruskan stream klien→server sebagai argumen.

## Performa {#performance}

Setiap stream memiliki:

- Satu koneksi persisten (WS / TCP / Unix).
- Satu ID korelasi pesan per stream.
- Satu async iterator di setiap sisi.

Biaya per `yield` sama dengan panggilan unary — enkode msgpack +
tulis. Throughput dibatasi oleh transport.

## Pola yang Harus Dihindari (Anti-pattern) {#anti-patterns}

- **Mengembalikan stream berisi nilai-nilai sepele.** Stream berisi string,
  satu per `yield`, sangat boros — overhead per pesan melebihi
  ukuran payload-nya. Kelompokkan ke dalam array jika memungkinkan.
- **Tidak ada `finally` untuk pelepasan resource.** Setiap stream harus membersihkan resource
  saat pembatalan. Kelupaan akan menyebabkan kebocoran yang menumpuk seiring
  penyambungan ulang.
- **Buffer tanpa batas.** Jangan menampung nilai tanpa backpressure.
  Lakukan `yield` langsung dari iterator sumber dan biarkan transport
  menerapkan backpressure.
- **Menggunakan streaming padahal polling sudah cukup.** Stream yang melakukan `yield`
  setiap 30 detik hanyalah polling dengan lebih banyak state. Gunakan metode unary
  yang dipanggil berdasarkan timer.
