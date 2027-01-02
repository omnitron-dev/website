---
sidebar_position: 5
id: "id/titan/netron/streaming"
slug: "/id/docs/titan/netron/streaming"
title: "Aliran Data (Streaming)"
description: "Metode AsyncIterable, server-push, dan backpressure."
locale: "id"
canonicalId: "titan/netron/streaming"
canonicalSha256: "cebcc69b44fcc0f5"
---

# Aliran Data (Streaming) {#streaming}

Netron mendukung metode server-streaming. Di sisi server, Anda menulis generator `async *` (atau langsung mengembalikan `NetronReadableStream`). Ketika sebuah metode mengembalikan async generator dan pemanggilnya bersifat jarak jauh (remote), stub layanan membungkus generator tersebut dalam `NetronWritableStream` dan menyalurkannya (`stream.pipeFrom(generator)`), lalu mengembalikan `StreamReference` melalui jaringan (cabang `isAsyncGenerator` pada `ServiceStub.call`). Peer penerima membangun kembali sisi lainnya sebagai `NetronReadableStream` (`TYPE_STREAM` pada `RemotePeer.handlePacket`).

Primitif stream dibangun di atas **paket `readable-stream`** (implementasi stream Node.js di userland), bukan WHATWG Web Streams API dan bukan async iterable bawaan: `NetronReadableStream extends Readable` dan `NetronWritableStream extends Writable`, keduanya dalam `objectMode` (`netron/streams/readable-stream.ts`, `netron/streams/writable-stream.ts`; `@omnitron-dev/titan/netron` juga mengekspor guard `isNetronStream(value)`). Karena stream yang diterima adalah `Readable`, Anda dapat mengonsumsinya baik dengan event stream (`.on('data')` / `.on('end')`) maupun dengan `for await` — sebuah `Readable` bersifat async-iterable. Contoh-contoh di bawah ini menggunakan `for await` agar ringkas.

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

Streaming memerlukan transport WebSocket, TCP, atau Unix. Transport HTTP tidak membuka saluran streaming — melainkan **mengumpulkan generator `async *` ke dalam array** sebelum mengirim respons (`collectAsyncGeneratorValues` pada `netron/transport/http/server.ts`). Pengumpulan dibatasi oleh `maxAsyncGeneratorItems` (opsi server, default `10000`, konstanta `DEFAULT_MAX_ASYNC_GENERATOR_ITEMS`). Ketika generator melampaui batas tersebut, server melempar `TitanError` dengan kode `PAYLOAD_TOO_LARGE` (dari metode yang sama); kegagalan iterasi lainnya (non-`TitanError`) mengembalikan hasil parsial yang telah dikumpulkan sejauh ini alih-alih menggagalkan seluruh permintaan. Jadi melalui HTTP Anda mendapatkan batch yang dibatasi, bukan live stream — gunakan WS/TCP/Unix untuk streaming sejati, atau lakukan paginasi.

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

Metode ini berupa async generator (`async *`). Setiap `yield` menjadi satu nilai yang dikirim ke klien.

## Mengonsumsi stream {#consuming-a-stream}

```typescript
const orders = await client.queryInterface<OrdersService>('orders@1.0.0');

// Proxied service methods return a Promise<NetronReadableStream>; await it first:
const stream = await orders.watchAll();
for await (const order of stream) {
  console.log(order);
}
```

Loop `for await` berjalan selama server melakukan yield. Ketika generator server kembali (selesai), loop berakhir. Jika server melempar error, loop ikut melempar error.

## Tekanan Balik (Backpressure) {#backpressure}

Backpressure bersifat nyata. Produsen dibungkus dalam `NetronWritableStream`, yang menggunakan loop standar `write()` → `await once('drain')`; karena `sendPacket` juga menunggu callback pengiriman soket untuk paket stream (diperbaiki di T#43), produsen merasakan kemacetan soket yang sebenarnya dan generator `async *` secara efektif berhenti sejenak di `yield`.

Namun, *memang ada* buffer terbatas: antrean pengurutan ulang dan pembaca yang dijeda di sisi readable dibatasi oleh **keduanya** yaitu `10,000` paket (`MAX_BUFFER_SIZE`) dan `16 MiB` (`DEFAULT_MAX_PACKET_SIZE`), **menghancurkan stream** dengan error backpressure jika salah satu batas terlampaui, dan melanjutkan pengurasan (draining) di `_read()` ketika permintaan pembaca kembali ada. Paket duplikat atau yang ditransmisikan ulang diabaikan tanpa mengatur ulang tenggat waktu, dan indeks yang tidak valid, payload non-final bernilai null, atau pengakhiran yang tidak konsisten akan ditolak. `streamTimeout` diberlakukan pada celah frame yang hilang bahkan untuk stream `isLive: true` (live stream yang berurutan tetap dapat menganggur tanpa batas waktu, dan paket berikutnya tidak dapat memperpanjang tenggat waktu frame hilang sebelumnya). `closeStream()` menguras paket yang tersimpan berurutan di buffer dan menghancurkan stream dengan `streamClosed` jika ada frame yang hilang dalam celah, sementara `forceClose()` menghancurkan dengan `streamClosed` jika masih ada frame di buffer yang belum terkirim; dan `StreamReference.to` menggunakan kembali penerima eager yang sudah ada ketika chunk tiba sebelum hasil RPC. Ada juga batas jumlah stream per-peer, sehingga luapan (overflow) merupakan mode kegagalan yang ditangani, bukan hal yang mustahil.

Ini berarti klien yang lambat dapat memperlambat produsen yang cepat. Jika Anda memerlukan pengurasan di sisi produsen (misalnya, produsen adalah antrean yang akan meluap), implementasikan logika pembuangan (drop) atau pemutusan koneksi secara eksplisit:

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

Pembatalan bersifat **satu arah melalui jaringan**, dan arahnya penting.

Arah **produsen → konsumen** terhubung melalui jaringan. Baik `NetronReadableStreamOptions` maupun `NetronWritableStreamOptions` menerima `signal?: AbortSignal` opsional (melempar error jika sudah dibatalkan/aborted). Ketika `NetronWritableStream` server selesai (`end()`), ia mengirim chunk akhir end-of-stream; ketika di-`destroy()` atau dibatalkan, ia mengirim paket `TYPE_STREAM_CLOSE` secara eksplisit (`NetronWritableStream.finalizing`), dan `pipeFrom` segera membatalkan penantian `iterator.next()` dan `'drain'` yang terblokir — memanggil `source.destroy()` atau `iterator.return()` tanpa memblokir pembongkaran pada sumber yang macet — sementara readable di sisi konsumen menutup paksa (`TYPE_STREAM_CLOSE` pada `RemotePeer.handlePacket` → `stream.forceClose(reason)`). Keduanya saling eksklusif — pengakhiran normal menggunakan chunk EOS, sedangkan penghancuran menggunakan paket close (guard `finalizing` di `writable-stream.ts` mencegah pengiriman keduanya).

Arah **konsumen → produsen** *tidak* terhubung melalui jaringan. Stream yang diterima adalah `NetronReadableStream`, dan `destroy()`-nya (`NetronReadableStream.destroy`) hanya membongkar secara lokal — ia **tidak** mengirim paket kembali ke produsen. Tidak ada jalur kode di mana readable yang rusak/dihancurkan memberi tahu writable di hulu. Jadi `break` klien yang bersih keluar dari loop `for await` **tidak** memberi sinyal ke server: generator terus ditarik hingga penulisan `sendStreamChunk` berikutnya gagal terhadap soket yang mati (atau koneksi terputus), di mana pada titik tersebut `pipeFrom` menangkap error dan menghancurkan writable. Jangan mengandalkan pembongkaran cepat di sisi server dari `break` klien — perlakukan pembongkaran sebagai sesuatu yang terjadi pada akhirnya, dipicu oleh penulisan yang gagal, bukan segera.

Karena generator *memang* berhenti dan melepas eksekusinya ketika sisi penulisan gagal (atau koneksi terputus), selalu lepaskan sumber daya di dalam `finally`:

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

Untuk pembatalan yang deterministik, berikan klien metode "unsubscribe"/"stop" eksplisit pada layanan alih-alih mengandalkan pembongkaran iterator.

## Penyambungan Ulang {#reconnection}

WebSocket menyambung ulang secara otomatis (dapat dikonfigurasi melalui klien). Saat tersambung ulang, **stream tidak dilanjutkan** — klien harus berlangganan ulang (re-subscribe). Hal ini disengaja: server tidak dapat mengetahui apa yang dilewatkan oleh klien.

Untuk stream yang dapat dilanjutkan (resumable), kontrak Anda harus menerima sebuah checkpoint:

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

Klien mengirimkan ID terakhir yang terlihat untuk melanjutkan:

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

## Streaming Dua Arah {#bidirectional-streaming}

Tidak ada sintaks praktis (sugar) *duplex* metode tunggal — sebuah metode tidak mengembalikan satu saluran dua arah. Namun primitif untuk full duplex sudah ada: `NetronWritableStream` mengalirkan data **klien→server**, dan sebuah stream (readable atau writable) dapat **dikirim sebagai argumen metode** — Netron menserialisasikannya sebagai referensi stream dan membangun kembali stream aktif di sisi seberang.

Jadi untuk protokol full-duplex (penyuntingan kolaboratif, game multipemain), Anda menggabungkan stream searah: mengembalikan stream server→klien dan/atau mengirimkan stream klien→server sebagai argumen.

## Performa {#performance}

Setiap stream memiliki:

- Koneksi persisten (WS / TCP / Unix).
- ID korelasi pesan per-stream.
- Async iterator di masing-masing sisi.

Biaya per yield sama dengan panggilan unary — encode msgpack + write. Throughput dibatasi oleh transport.

## Anti-pola {#anti-patterns}

- **Mengembalikan stream berisi nilai-nilai sepele.** Stream string, satu per yield, sangat boros — overhead per pesan melebihi payload-nya. Kelompokkan menjadi array jika memungkinkan.
- **Tidak ada `finally` untuk pelepasan sumber daya.** Setiap stream harus melakukan pembersihan saat pembatalan. Kelalaian menyebabkan kebocoran yang menumpuk seiring penyambungan ulang.
- **Buffer tak terbatas.** Jangan menampung nilai tanpa backpressure. Lakukan yield langsung dari iterator sumber dan biarkan transport menerapkan backpressure.
- **Menggunakan streaming padahal polling sudah cukup.** Stream yang melakukan yield setiap 30 detik hanyalah polling, dengan lebih banyak state. Gunakan metode unary yang dipanggil pada timer.
