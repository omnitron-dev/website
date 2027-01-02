---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transpor"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan cara mengonfigurasinya."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# Transpor {#transports}

Transpor adalah protokol komunikasi (*wire protocol*) yang digunakan Netron. Empat di antaranya sudah terpasang bawaan; masing-masing bersifat *opt-in*. Kelas `@Service` yang sama dapat dijangkau melalui transpor mana pun yang Anda ikat, dengan konvensi pemanggilan, otorisasi pemanggilan, dan pemetaan galat yang sama (HTTP juga menjalankan `MiddlewarePipeline`).

## Empat transpor {#the-four-transports}

| Transpor   | Paling cocok untuk                                  | Latensi  | Throughput    | Streaming |
| ---------- | --------------------------------------------------- | -------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy   | Sedang   | Rendah–sedang | Tidak     |
| WebSocket  | Langganan browser, sesi klien persisten             | Rendah   | Tinggi        | Ya        |
| TCP        | Layanan-ke-layanan di dalam klaster                 | Terendah | Tertinggi     | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal ber-overhead rendah | Terendah | Tertinggi     | Ya        |

## Mengonfigurasi transpor {#configuring-transports}

Daftarkan transpor pada instans `Netron` aplikasi **sebelum startup**. `registerTransportServer` menyimpan konfigurasi server; `app.start()` memulai listener yang telah didaftarkan:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` menerima kunci transpor, label server, dan objek `options` (`{ host?, port?, path?, … }`). Hanya transpor yang Anda jalankan yang akan diikat (*bound*). Layanan yang dipublikasikan tanpa pembatasan dapat dijangkau melalui setiap transpor yang terikat. Batasi permukaan jarak jauhnya (*remote surface*) pada deklarasi layanan atau anggota:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektifnya adalah irisan dari pembatasan layanan dan pembatasan anggota. Mengabaikan `transports` tidak menambahkan pembatasan apa pun; `[]` menolak semua transpor jarak jauh. `ws` dinormalisasi menjadi `websocket`. Transpor kustom menggunakan `name` implementasinya, bukan label listener. Deklarasi yang tidak valid akan gagal saat publikasi. Pembatasan tidak memulai listener atau menggantikan autentikasi dan izin.

Server menentukan transpor ingress. Header permintaan atau argumen RPC tidak dapat memilih identitas transpor lain. Pemanggilan dan batch HTTP, pemanggilan metode persisten, serta operasi properti semuanya menerapkan batas yang sama. Penemuan layanan (*discovery*), OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai; memanggil nama layanan atau ID definisi yang diketahui tidak dapat melewatinya. Pemanggilan dalam proses (*in-process*) yang tepercaya tetap menjadi operasi lokal.

Jika penemuan antarmuka ditolak oleh pembatasan transpor, klien menerima respons layanan-tidak-ditemukan yang sama seperti untuk layanan yang tidak dikenal. Server mencatat peringatan beserta layanan yang diminta, ID peer, dan transpor ingress yang sebenarnya, sehingga operator dapat membedakan rute yang ditolak dari publikasi yang hilang tanpa mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transpor opsional. Gateway tidak dapat memperluasnya; definisi dari penerbit (*publisher*) lama tanpa kolom ini tetap tidak dibatasi oleh transpor. Penerusan jarak jauh juga memerlukan [ACL gateway](./authentication.md#forwarding-through-a-gateway) secara eksplisit.

## Kapan memilih yang mana {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda memerlukan streaming atau sesi berumur panjang.)
- Reverse proxy berada di antara klien dan server (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 melewati komponen-komponen ini tanpa konfigurasi khusus.
- Anda menginginkan endpoint yang dapat di-debug dengan curl.

Biaya: overhead framing HTTP per pemanggilan (~50–200 µs). Dapat diabaikan untuk lalu lintas yang digerakkan manusia; signifikan untuk jalur panas (*hot path*) layanan-ke-layanan. Di Node.js, `HttpNativeServer` mengikat `AbortController` ke `res.once('close', ...)` (menyelesaikan pembatas laju dengan status `499` jika klien terputus saat membaca isi permintaan), menggunakan kembali instans `Request` tanpa isi (*bodyless*) tanpa mengkloning, dan menulis balasan `/netron/invoke` HTTP `200` `application/json` berukuran kecil (`<= 4096` karakter, tanpa `content-encoding`) secara langsung ke `ServerResponse` dengan pengosongan *backpressure* alih-alih membungkusnya dalam Web `ReadableStream`.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda memerlukan *server-push* (langganan, event berumur panjang).
- Anda memerlukan sesi persisten (pengaturan autentikasi sekali per koneksi, digunakan kembali di banyak pemanggilan).
- Anda menginginkan overhead per pemanggilan yang rendah dari browser.

Biaya: status koneksi di server. WebSocket bersifat *stateful*; batas koneksi per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Server-ke-server di dalam klaster, di balik jaringan privat.
- Anda memerlukan latensi serendah mungkin.
- Anda tidak memerlukan reverse proxy (TCP tidak melewati sebagian besar proxy yang hanya mendukung HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Pemanggilan RPC di-multiplex pada koneksi tersebut; *connection pool* tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar, CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem berkas.
- Anda menginginkan nol overhead TCP/TLS.

Batasan: hanya pada host yang sama. CLI Omnitron menggunakan soket Unix untuk berkomunikasi dengan supervisor lokal.

## Opsi transpor — umum {#transport-options--common}

Semua transpor mewarisi dasar `TransportOptions` bersama (`netron/transport/types.ts`). Kolom yang paling sering digunakan:

| Opsi                | Default                | Efek                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Tempat mendengarkan (diatur melalui `options` server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan diikat     |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Batas keras pada paket masuk, diperiksa sebelum decode |
| `connectTimeout`    | `10_000`               | Batas waktu pembentukan transpor dan sapaan peer (*peer greeting*), pada klien dan server |
| `requestTimeout`    | `5_000` (dasar); `30_000` pada `HttpNativeServer` (`0` menonaktifkan) | Batas waktu per permintaan |
| `streamTimeout`     | `60_000` (pada `NetronOptions`) | Batas waktu aliran menganggur (*idle-stream*) (`NetronReadableStream` membaca `NetronOptions.streamTimeout`, bukan `TransportOptions` per transpor) |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objek konfigurasi keepalive        |
| `compression`       | `false`                | Mengaktifkan kompresi pesan                     |

Opsi khusus transpor ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan algoritma Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (misalnya `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama yang sebenarnya
di atas.

## Berbagi anggaran permintaan di seluruh HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu pembatas (*limiter*) per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Satu kunci klien memiliki satu jendela tetap (*fixed window*) di kedua transpor. Pembatas ini juga memiliki jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan diatur ulang setelah `windowMs`.

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP mencadangkan satu unit sebelum membaca isi permintaan. Satu batch berisi N pemanggilan memerlukan N−1 unit lagi sebelum handler pertama berjalan. Jika batch melebihi sisa kuota, permintaan ingress tetap dihitung dan tidak ada handler yang berjalan. Membuka WebSocket dan memulai pemanggilan atau tugas masing-masing mengonsumsi satu unit. Respons terhadap permintaan yang sudah berjalan dapat diselesaikan ketika jendela penuh.

Kunci default-nya adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa dan upgrade. Permintaan atau upgrade HTTP yang kuotanya habis menerima `429` dan `Retry-After` dalam detik (yang diuraikan `HttpClient` menjadi `retryAfterMs` tanpa mengirim ulang; kebijakan default `RetryManager` bersama memerlukan `idempotent: true` sebelum mencoba ulang HTTP `429` secara otomatis, karena handler dapat mengembalikan `429` setelah melakukan penulisan). Ketika jendela per klien dan jendela global habis secara bersamaan, pembatas menghitung penolakan satu kali di bawah `clientRefusals` tanpa membelanjakan kedua anggaran, melaporkan `limit: maxRequests`, dan menghitung `resetAt = Math.max(client.resetAt, global.resetAt)` sehingga `retryAfter` mencakup kedua jendela.

Panggil `requestLimiter.getStats()` untuk memeriksa total penerimaan langsung di bawah `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (menghitung unit biaya yang diterima/dikembalikan dan penolakan sejak pembuatan atau `destroy()` terakhir, yang mengatur ulang keempat penghitung ke `0`). Pada WebSocket yang sudah terhubung, pemanggil menerima galat batas laju Netron. Aliran (*stream*) yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim saat penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan *reconnect backoff* yang dibatasi. Kunci pada `whitelist` opsional melewati kedua batas atas tersebut. Proses daemon yang terpisah mempertahankan jendela yang independen. Otorisasi metode tetap berlaku setelah penerimaan transpor.

## Batas dan siklus hidup koneksi {#connection-limits-and-lifecycle}

`Netron` memberlakukan `maxTotalConnections` (default **100**) dan
`maxConnectionsPerPeer` (default **10**) melalui satu pengelola koneksi (*connection manager*). Sapaan masuk (*incoming greeting*)
yang tertunda turut menempati kapasitas. Handle peer HTTP keluar juga dihitung;
permintaan HTTP masuk menggunakan batas middleware transportnya. Konfigurasikan batas
berdasarkan konkurensi puncak yang terukur sebelum memperbarui build lama yang sebelumnya
hanya mengeluarkan peringatan untuk pengaturan ini.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer,
dan total byte transport. Slot dilepaskan saat pemutusan koneksi, handshake yang ditolak,
dan shutdown, termasuk klien yang tidak pernah menjalankan server listener.

ID peer adalah identitas perutean (*routing*), **bukan autentikasi**. Sapaan masuk tidak dapat
menggantikan identitas yang sudah terhubung. Gunakan instance `Netron` terpisah untuk setiap
principal terautentikasi yang berjalan bersamaan; putuskan koneksi lama sebelum menggunakan kembali
identitasnya pada server yang sama. ID dibatasi hingga 256 karakter tanpa
spasi atau karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam
`connectTimeout`.

Netron mengelola penyambungan ulang (*reconnect*) bersama dengan handshake peer. Reconnect transport mentah
dinonaktifkan untuk soket yang dimilikinya, guna mencegah loop pemulihan yang saling bersaing. Menghentikan
Netron akan membatalkan handshake dan reconnect yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil jika setiap transport server yang dikonfigurasi tersedia dan telah
berjalan. Jika ada listener yang gagal, Netron menunggu factory lainnya selesai,
lalu menutup semua listener dan koneksi yang telah dibuat melalui jalur pembersihan yang sama
dengan `stop()`. Factory yang terlambat tidak dapat meninggalkan soket di balik startup yang gagal.
Kesiapan WebSocket menunggu listener native, termasuk resolusi host dan
server HTTP eksternal. Error bind menolak startup alih-alih mengembalikan
adapter yang siap. Port `0`, dalam opsi maupun alamat `ws://host:0`, meminta sistem operasi untuk mengalokasikan port yang
tersedia; nilai ini tidak pernah memilih port default protokol.
Pemanggilan `stop()` yang bersamaan akan bergabung dengan siklus hidup tersebut; `start()` atau `connect()` baru akan ditolak
selama pembersihan berlangsung. Konfigurasi tetap tersedia untuk percobaan ulang.

Kegagalan penutupan dilaporkan alih-alih diperlakukan sebagai penghentian yang bersih. Resource lainnya
tetap dilepaskan; listener yang gagal tetap terdaftar agar `stop()` dapat mencoba ulang.
`start()` tidak dapat mengklaim kesiapan atas listener yang tersisa akibat pembersihan yang tidak tuntas.
Periksa error startup awal serta error pembersihan apa pun sebelum mencoba ulang.

Koneksi RPC persisten tetap disewakan (*leased*) hingga terputus. Opsi ukuran pool, pembersihan idle,
dan heartbeat pool berlaku untuk koneksi cadangan yang belum disewakan yang dikelola langsung
melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan
peer persisten yang sedang idle. `ConnectionManager` membatalkan probe kesehatan yang usang
saat checkout/acquire/error/close, menserialisasi penutupan transport (menunggu
koneksi yang sedang ditutup dalam `stop()`), memeriksa ulang kandidat idle setelah
`connection:idle`, dan mengisolasi pengecualian listener. `BaseConnection` meneruskan
paket biner yang telah didekode langsung ke satu-satunya listener `BinaryTransportAdapter` → `RemotePeer`
tanpa melakukan pengodean ulang (*re-encoding*), sambil tetap mengirimkan event `'packet'` /
`'message'` secara berurutan setiap kali ada listener tambahan yang terdaftar. Keepalive transport mengelola keaktifannya (*liveness*) sendiri.

## TLS {#tls}

Transport Netron saat ini tidak mengekspos opsi TLS/`tls`
bawaan. Lakukan terminasi TLS pada load balancer, ingress, atau reverse proxy
di depan proses — HTTP dan WebSocket dapat melewatinya dengan baik.
Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transport; kontrol aksesnya menggunakan
izin sistem file (*filesystem permissions*).

## Layanan yang sama, beberapa transport — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah pada kode layanan. Logika dispatch sama, otorisasi pemanggilan
sama, dan pemetaan error sama (HTTP sebagai tambahan menjalankan
`MiddlewarePipeline`). Transport tidak terlihat oleh isi metode.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Metode streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP,
  atau Unix — HTTP tidak dapat melakukan streaming.
- **Status koneksi WS** bertahan di antara pemanggilan. Kredensial awal
  divalidasi ulang sebelum setiap pemanggilan; pencabutan dan perubahan peran tidak dibekukan
  pada saat koneksi dibuat. HTTP melakukan autentikasi per permintaan.

## Registri transport {#the-transport-registry}

Transport bersifat *pluggable* (dapat dipasang-lepas). **Setiap instance `Netron` memiliki
registrinya sendiri** (`new TransportRegistry()` di dalam konstruktor), yang
secara otomatis mendaftarkan `tcp`, `ws`/`websocket`, dan `unix`. Tambahkan transport Anda sendiri dengan
mengimplementasikan antarmuka transport dan mendaftarkannya **pada
instance**:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

`registerTransportServer` melempar `NotFound` kecuali namanya telah
didaftarkan terlebih dahulu, sehingga urutan kedua pemanggilan tersebut harus dijaga.

Daftarkan transport kustom pada setiap instance Netron yang melayaninya. Instance tersebut memiliki registri transportnya sendiri.

## Ketersediaan transport lintas runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instance `Netron` yang baru sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
**HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instance sebelum
menjalankan server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan HTTP dan tenggat waktu {#http-failures-and-deadlines}

Titan dan klien browser mendekode error HTTP melalui kontrak
`netron-protocol` yang sama. Kode numerik, string desimal, dan kode simbolik bersama
mempertahankan kategorinya pada jalur peer, koneksi langsung, dan petunjuk per permintaan (*per-request-hint*).
Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status kegagalan HTTP
sebagai kategorinya. Header request, korelasi, dan trace tetap dipertahankan selama dekode.
Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang dapat dicoba ulang.

Tenggat waktu (*deadline*) permintaan mencakup header respons maupun konsumsi body. Pada
server HTTP, tenggat pemanggilan efektif adalah nilai positif yang lebih pendek antara
`requestTimeout` dan `hints.timeout` pemanggil (dibatasi maksimal `2_147_483_647` ms;
`requestTimeout: 0` menonaktifkan batas server sementara petunjuk positif dari pemanggil tetap
berlaku). Setiap item batch sekuensial mengukur tenggatnya dari awal batch dan
tetap berurutan saat pendahulu yang habis waktunya melakukan *unwind*. Baik pemanggilan fast-path maupun
middleware mengekspos `signal` (`AbortSignal`) dan `deadline` (jam
`performance.now()` lokal) pada `getCurrentInvocationContext()` dan
`NetronMiddlewareContext`, serta memeriksa pembatalan di sekitar middleware, handler, dan
yield generator asinkron; handler yang terinterupsi tetap dilacak dalam `finishing` sehingga
`HttpServer.drain()` menunggunya (hingga batas waktu drain). Klien HTTP Netron Node
(`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) mewarisi
`signal`/`deadline` pemanggilan induk secara otomatis, hanya mengirimkan
sisa `hints.timeout` relatif di jaringan, dan memberlakukan `redirect: 'error'`
pada POST `/netron/invoke`. Setiap
permintaan yang berjalan bersamaan memiliki pengontrol pembatalannya sendiri; menutup koneksi
membatalkan setiap permintaan yang tertunda. Permintaan valid yang dikirim melalui `connection.send()`
menyebarkan kegagalan transport dan penolakan jarak jauh ke pemanggilnya. Terjadinya timeout berarti
konfirmasi tidak diterima, bukan berarti mutasi jarak jauh dibatalkan.

## Anti-pola {#anti-patterns}

- **Melakukan bind ke keempat transport secara default.** Setiap transport yang terbuka
  adalah sebuah port dan permukaan serangan (*attack surface*). Lakukan bind hanya pada yang dibutuhkan.
- **Menggunakan HTTP untuk jalur panas (*hot path*) antar-layanan.** Biaya framing per pemanggilan
  akan mendominasi. Gunakan TCP atau WS di dalam klaster.
- **Menggunakan WebSocket untuk klien berumur pendek.** Klien berumur pendek yang
  terhubung, melakukan satu pemanggilan, lalu terputus akan membayar biaya penyiapan koneksi
  berulang kali. HTTP jauh lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran
  `maxPacketSize` (dan `maxRequestSize` pada HTTP) ke bawah hingga batas yang benar-benar
  dibutuhkan kontrak Anda — hal ini melindungi dari amplifikasi memori yang tidak disengaja
  pada transport dengan peer yang tidak tepercaya.
