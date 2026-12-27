---
sidebar_position: 5
id: "id/titan/netron/streaming"
slug: "/id/docs/titan/netron/streaming"
title: "Aliran Data (Streaming)"
description: "Metode AsyncIterable, server-push, dan backpressure."
locale: "id"
canonicalId: "titan/netron/streaming"
canonicalSha256: "3595816b0d3ae7c5"
---

# Aliran Data (Streaming) {#streaming}

Netron mendukung metode server-streaming. Di sisi server, Anda menulis generator `async *` (atau langsung mengembalikan `NetronReadableStream`). Ketika sebuah metode mengembalikan generator async dan pemanggilnya berada di remote, stub layanan membungkus generator tersebut ke dalam `NetronWritableStream` dan menyalurkannya (`stream.pipeFrom(generator)`), lalu mengembalikan `StreamReference` melalui jaringan (cabang `isAsyncGenerator` pada `ServiceStub.call`). Peer penerima membangun ulang sisi lainnya sebagai `NetronReadableStream` (`TYPE_STREAM` di `RemotePeer.handlePacket`).

Primitif stream dibangun di atas **paket `readable-stream`** (implementasi stream Node.js di userland), bukan WHATWG Web Streams API dan bukan async iterable bawaan: `NetronReadableStream extends Readable` dan `NetronWritableStream extends Writable`, keduanya dalam `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`). Karena stream yang diterima adalah sebuah `Readable`, Anda dapat mengonsumsinya baik menggunakan event stream (`.on('data')` / `.on('end')`) maupun dengan `for await` — sebuah `Readable` bersifat async-iterable. Contoh-contoh di bawah menggunakan `for await` demi keringkasan.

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

Streaming memerlukan transport WebSocket, TCP, atau Unix. Transport HTTP tidak membuka kanal streaming — sebagai gantinya, transport HTTP **mengumpulkan generator `async *` ke dalam sebuah array** sebelum mengirimkan respons (`collectAsyncGeneratorValues` di `netron/transport/http/server.ts`). Pengumpulan ini dibatasi oleh `maxAsyncGeneratorItems` (opsi server, bawaan `10000`, konstanta `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Ketika generator melebihi batas tersebut, server melempar `TitanError` dengan kode `PAYLOAD_TOO_LARGE` (dari metode yang sama); kegagalan iterasi lainnya (non-`TitanError`) mengembalikan hasil parsial yang sudah terkumpul sejauh ini alih-alih menggagalkan seluruh permintaan. Jadi melalui HTTP Anda mendapatkan batch terbatas, bukan stream langsung — gunakan WS/TCP/Unix untuk streaming sesungguhnya, atau lakukan paginasi.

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

Metode ini adalah generator async (`async *`). Setiap `yield` menjadi nilai yang dikirim ke klien.

## Mengonsumsi stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Loop `for await` berjalan selama server melakukan `yield`. Ketika generator server melakukan `return`, loop berakhir. Jika server melempar error, loop juga akan melempar error.

## Backpressure {#backpressure}

Backpressure di sini nyata. Produser dibungkus dalam `NetronWritableStream`, yang menggunakan loop standar `write()` → `await once('drain')`; karena `sendPacket` juga menunggu callback pengiriman soket untuk paket stream (diperbaiki di T#43), produser merasakan kemacetan soket yang sebenarnya dan generator `async *` secara efektif berhenti sementara di `yield`.

Namun, *memang ada* buffer terbatas: sisi readable menyimpan buffer pengurutan ulang (`MAX_BUFFER_SIZE`, 10.000 chunk) dan **menghancurkan stream** dengan error backpressure jika meluap, serta terdapat batas jumlah stream per-peer. Jadi luapan (overflow) adalah mode kegagalan yang ditangani, bukan sesuatu yang mustahil terjadi.

Ini berarti klien yang lambat dapat memperlambat produser yang cepat. Jika Anda memerlukan pengosongan (draining) di sisi produser (misalnya, produser berupa antrean yang akan meluap), implementasikan logika drop-atau-putus koneksi secara eksplisit:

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

Pembatalan bersifat **satu arah di jaringan (wire)**, dan arahnya berpengaruh penting.

Arah **produser → konsumen** terhubung. Ketika `NetronWritableStream` di server selesai (`end()`), ia mengirim chunk akhir penanda akhir-stream; ketika ia di-`destroy()`, ia mengirim paket eksplisit `TYPE_STREAM_CLOSE` (`NetronWritableStream.finalizing`), dan readable milik konsumen bereaksi dengan menutup paksa (`TYPE_STREAM_CLOSE` di `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Keduanya saling eksklusif — penghentian normal menggunakan chunk EOS, sedangkan destroy menggunakan paket penutupan (penjaga `finalizing` di `writable-stream.ts` mencegah pengiriman keduanya).

Arah **konsumen → produser** *tidak* terhubung. Stream yang diterima adalah `NetronReadableStream`, dan `destroy()` miliknya (`NetronReadableStream.destroy`) hanya membongkar secara lokal — ia **tidak** mengirim paket apa pun kembali ke produser. Tidak ada jalur kode di mana readable yang putus/dihancurkan memberi tahu writable di hulu. Jadi `break` yang bersih oleh klien untuk keluar dari loop `for await` **tidak** memberi sinyal ke server: generator tetap ditarik hingga penulisan `sendStreamChunk` berikutnya gagal pada soket yang sudah mati (atau koneksi terputus), dan pada titik itulah `pipeFrom` menangkap error dan menghancurkan writable. Jangan mengandalkan pembongkaran cepat di sisi server dari `break` klien — perlakukan pembongkaran sebagai sesuatu yang terjadi belakangan (eventual), dipicu oleh penulisan yang gagal, bukan seketika.

Karena generator *memang* berhenti berputar (unwind) ketika sisi tulis gagal (atau koneksi terputus), selalu lepaskan sumber daya di dalam blok `finally`:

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

Untuk pembatalan yang deterministik, berikan metode eksplisit "unsubscribe"/"stop" bagi klien pada layanan alih-alih bergantung pada pembongkaran iterator.

## Penyambungan ulang {#reconnection}

WebSocket menyambung ulang secara otomatis (dapat dikonfigurasi melalui klien). Saat tersambung ulang, **stream tidak dilanjutkan** — klien harus berlangganan ulang. Hal ini disengaja: server tidak dapat mengetahui apa yang terlewat oleh klien.

Untuk stream yang dapat dilanjutkan, kontrak Anda harus menerima checkpoint:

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

Klien meneruskan ID terakhir yang dilihat untuk melanjutkan:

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

Tidak ada sintaks praktis *duplex* satu-metode — sebuah metode tidak mengembalikan satu kanal dua arah sekaligus. Namun primitif untuk full duplex tersedia: `NetronWritableStream` melakukan stream **klien→server**, dan sebuah stream (readable atau writable) dapat **diteruskan sebagai argumen metode** — Netron menserialisasikannya sebagai referensi stream dan membangun ulang stream aktif di sisi seberang.

Jadi untuk protokol full-duplex (pengeditan kolaboratif, gim multi-pemain), Anda menyusun stream satu arah: mengembalikan stream server→klien dan/atau meneruskan stream klien→server sebagai argumen.

## Performa {#performance}

Setiap stream memiliki:

- Koneksi persisten (WS / TCP / Unix).
- ID korelasi pesan per-stream.
- Async iterator di setiap sisi.

Biaya per `yield` sama dengan panggilan unary — encode msgpack + write. Throughput dibatasi oleh transport.

## Anti-pola {#anti-patterns}

- **Mengembalikan stream berisi nilai sepele.** Stream berisi string, satu per `yield`, sangat boros — overhead per-pesan melebihi muatannya. Gabungkan (batch) ke dalam array jika memungkinkan.
- **Tanpa `finally` untuk pelepasan sumber daya.** Setiap stream harus membersihkan diri saat dibatalkan. Lupa melakukannya menyebabkan kebocoran yang menumpuk seiring penyambungan ulang.
- **Buffer tak terbatas.** Jangan menampung nilai di buffer tanpa backpressure. Lakukan `yield` langsung dari iterator sumber dan biarkan transport menerapkan backpressure.
- **Menggunakan streaming padahal polling sudah cukup.** Stream yang melakukan `yield` setiap 30 detik hanyalah polling, tetapi dengan lebih banyak state. Gunakan metode unary yang dipanggil oleh timer.
