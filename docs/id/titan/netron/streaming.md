---
sidebar_position: 5
id: "id/titan/netron/streaming"
slug: "/id/docs/titan/netron/streaming"
title: "Aliran Data (Streaming)"
description: "Metode AsyncIterable, dorongan server (server-push), dan tekanan balik (backpressure)."
locale: "id"
canonicalId: "titan/netron/streaming"
canonicalSha256: "e12365cb4b66336b"
---

# Aliran Data (Streaming) {#streaming}

Netron mendukung metode server-streaming. Di sisi server, Anda menulis generator `async *` (atau langsung mengembalikan `NetronReadableStream`). Ketika sebuah metode mengembalikan generator asinkron dan pemanggilnya berada di jarak jauh (*remote*), stub layanan membungkus generator tersebut ke dalam `NetronWritableStream` dan menyalurkannya (`stream.pipeFrom(generator)`), lalu mengembalikan `StreamReference` melalui jaringan (cabang `isAsyncGenerator` pada `ServiceStub.call`). Peer penerima membangun kembali sisi lainnya sebagai `NetronReadableStream` (`TYPE_STREAM` pada `RemotePeer.handlePacket`).

Primitif stream dibangun di atas **paket `readable-stream`** (implementasi stream Node.js di *userland*), bukan WHATWG Web Streams API dan bukan *async iterable* bawaan: `NetronReadableStream extends Readable` dan `NetronWritableStream extends Writable`, keduanya dalam `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` juga mengekspor guard `isNetronStream(value)`). Karena stream yang diterima adalah sebuah `Readable`, Anda dapat mengonsumsinya baik dengan event stream (`.on('data')` / `.on('end')`) maupun dengan `for await` — sebuah `Readable` bersifat *async-iterable*. Contoh di bawah ini menggunakan `for await` agar ringkas.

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

Streaming memerlukan transport WebSocket, TCP, atau Unix. Transport HTTP tidak membuka kanal streaming — melainkan **mengumpulkan generator `async *` ke dalam sebuah array** sebelum mengirimkan respons (`collectAsyncGeneratorValues` di `netron/transport/http/server.ts`). Pengumpulan ini dibatasi oleh `maxAsyncGeneratorItems` (opsi server, bawaan `10000`, konstanta `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Ketika generator melampaui batas tersebut, server melempar `TitanError` dengan kode `PAYLOAD_TOO_LARGE` (dari metode yang sama); kegagalan iterasi lainnya (non-`TitanError`) mengembalikan hasil parsial yang telah terkumpul sejauh itu alih-alih menggagalkan seluruh permintaan. Jadi melalui HTTP Anda mendapatkan batch terbatas, bukan stream langsung — gunakan WS/TCP/Unix untuk streaming sesungguhnya, atau lakukan paginasi.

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

Metode ini berupa generator asinkron (`async *`). Setiap `yield` menjadi satu nilai yang dikirim ke klien.

## Mengonsumsi stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

for await (const order of orders.watchAll()) {
  console.log(order);
}
```

Loop `for await` berjalan selama server menghasilkan nilai (`yield`). Ketika generator server selesai (`return`), loop berakhir. Jika server melempar galat, loop juga melempar galat.

## Tekanan Balik (Backpressure) {#backpressure}

Backpressure bersifat nyata. Produsen dibungkus dalam `NetronWritableStream`, yang menggunakan loop standar `write()` → `await once('drain')`; karena `sendPacket` juga menunggu callback pengiriman soket untuk paket stream (diperbaiki pada T#43), produsen merasakan kemacetan soket yang sebenarnya dan generator `async *` secara efektif berhenti sejenak pada `yield`.

Namun, *memang ada* buffer terbatas: sisi pembaca menyimpan buffer pengurutan ulang (`MAX_BUFFER_SIZE`, 10.000 chunk) dan **menghancurkan stream** dengan galat backpressure jika meluap, serta terdapat batas jumlah stream per peer. Jadi peluapan (*overflow*) merupakan mode kegagalan yang ditangani, bukan sesuatu yang mustahil.

Ini berarti klien yang lambat dapat memperlambat produsen yang cepat. Jika Anda memerlukan pengurasan (*draining*) di sisi produsen (misalnya, produsen berupa antrean yang akan meluap), implementasikan logika buang-atau-putuskan (*drop-or-disconnect*) secara eksplisit:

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

Pembatalan bersifat **satu arah di jaringan**, dan arahnya sangat berpengaruh.

Arah **produsen → konsumen** terhubung. Ketika `NetronWritableStream` milik server selesai (`end()`), ia mengirimkan chunk akhir penanda akhir stream (*end-of-stream*); ketika ia di-`destroy()`, ia mengirimkan paket `TYPE_STREAM_CLOSE` secara eksplisit (`NetronWritableStream.finalizing`), dan sisi pembaca konsumen bereaksi dengan menutup paksa (`TYPE_STREAM_CLOSE` di `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Keduanya saling eksklusif — pengakhiran normal menggunakan chunk EOS, sedangkan penghancuran menggunakan paket penutupan (guard `finalizing` di `writable-stream.ts` mencegah pengiriman keduanya sekaligus).

Arah **konsumen → produsen** *tidak* terhubung. Stream yang diterima adalah `NetronReadableStream`, dan `destroy()`-nya (`NetronReadableStream.destroy`) hanya membongkar secara lokal — ia **tidak** mengirimkan paket apa pun kembali ke produsen. Tidak ada jalur kode di mana sisi pembaca yang terputus/dihancurkan memberi tahu sisi penulis di hulu (*upstream*). Jadi, `break` yang bersih dari klien untuk keluar dari loop `for await` **tidak** memberi sinyal kepada server: generator tetap ditarik hingga penulisan `sendStreamChunk` berikutnya gagal pada soket yang sudah mati (atau koneksi terputus), dan pada titik itulah `pipeFrom` menangkap galat tersebut dan menghancurkan sisi penulisnya. Jangan mengandalkan pembongkaran (*teardown*) langsung di sisi server dari `break` klien — perlakukan pembongkaran sebagai sesuatu yang bersifat eventual, dipicu oleh kegagalan penulisan, bukan seketika.

Karena generator *memang* berhenti dan terurai (*unwind*) ketika sisi penulisan gagal (atau koneksi terputus), selalu lepaskan sumber daya di dalam blok `finally`:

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

Untuk pembatalan yang deterministik, berikan klien metode "unsubscribe"/"stop" secara eksplisit pada layanan daripada bergantung pada pembongkaran iterator.

## Penyambungan ulang {#reconnection}

WebSocket tersambung ulang secara otomatis (dapat dikonfigurasi melalui klien). Saat tersambung ulang, **stream tidak dilanjutkan secara otomatis** — klien harus berlangganan ulang. Hal ini disengaja: server tidak dapat mengetahui apa yang terlewat oleh klien.

Untuk stream yang dapat dilanjutkan (*resumable*), kontrak Anda sebaiknya menerima sebuah *checkpoint*:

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

Tidak ada sintaks praktis (*sugar*) *duplex* dalam satu metode — sebuah metode tidak mengembalikan satu kanal dua arah. Namun primitif untuk *full duplex* tersedia: `NetronWritableStream` melakukan streaming **klien→server**, dan sebuah stream (readable atau writable) dapat **diteruskan sebagai argumen metode** — Netron melakukan serialisasi sebagai referensi stream dan membangun kembali stream aktif di sisi seberang.

Jadi untuk protokol *full-duplex* (penyuntingan kolaboratif, gim multipemain), Anda menyusun beberapa stream searah: mengembalikan stream server→klien dan/atau meneruskan stream klien→server sebagai argumen.

## Performa {#performance}

Setiap stream memiliki:

- Koneksi persisten (WS / TCP / Unix).
- ID korelasi pesan per stream.
- Iterator asinkron di masing-masing sisi.

Biaya per `yield` sama dengan panggilan unari — penyandian (*encode*) msgpack + penulisan (*write*). Throughput dibatasi oleh transport yang digunakan.

## Anti-pola {#anti-patterns}

- **Mengembalikan stream berisi nilai-nilai sepele.** Stream berisi string, satu per `yield`, sangat boros — overhead per pesan melebihi muatannya (*payload*). Kelompokkan ke dalam array jika memungkinkan.
- **Tidak ada `finally` untuk pelepasan sumber daya.** Setiap stream harus membersihkan sumber daya saat dibatalkan. Kelalaian ini menyebabkan kebocoran yang menumpuk seiring penyambungan ulang.
- **Buffer tanpa batas.** Jangan menampung nilai dalam buffer tanpa backpressure. Lakukan `yield` langsung dari iterator sumber dan biarkan transport yang menerapkan backpressure.
- **Menggunakan streaming padahal polling sudah cukup.** Stream yang melakukan `yield` setiap 30 detik hanyalah polling dengan state yang lebih banyak. Gunakan metode unari yang dipanggil melalui timer.
