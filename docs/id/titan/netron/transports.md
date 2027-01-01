---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transport"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan cara mengonfigurasi."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# Transport {#transports}

Transport adalah protokol jaringan (*wire protocol*) yang digunakan oleh Netron. Empat transport sudah tersedia secara bawaan; masing-masing bersifat opsional (*opt-in*). Kelas `@Service` yang sama dapat diakses melalui transport apa pun yang Anda bind, dengan konvensi pemanggilan dan stack middleware yang sama.

## Empat transport {#the-four-transports}

| Transport  | Paling cocok untuk                                   | Latensi  | Throughput    | Streaming |
| ---------- | ---------------------------------------------------- | -------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy    | Sedang   | Rendah–sedang | Tidak     |
| WebSocket  | Subscription dari browser, sesi klien persisten      | Rendah   | Tinggi        | Ya        |
| TCP        | Antar-layanan di dalam klaster                       | Terendah | Tertinggi     | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal ber-overhead rendah | Terendah | Tertinggi     | Ya        |

## Mengonfigurasi transport {#configuring-transports}

Daftarkan transport pada instans `Netron` aplikasi **sebelum startup**. `registerTransportServer` menyimpan konfigurasi server; `app.start()` memulai listener yang terdaftar:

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

`registerTransportServer(name, { name, options })` menerima kunci transport, label server, dan objek `options` (`{ host?, port?, path?, … }`). Hanya transport yang Anda jalankan yang akan di-bind. Layanan terpublikasi tanpa pembatasan dapat diakses melalui setiap transport yang ter-bind. Batasi permukaan jarak jauhnya pada deklarasi layanan atau anggota:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektif adalah irisan dari pembatasan layanan dan pembatasan anggota. Menghilangkan `transports` tidak menambahkan pembatasan; `[]` menolak semua transport jarak jauh. `ws` dinormalisasi menjadi `websocket`. Transport kustom menggunakan `name` dari implementasinya, bukan label listener. Deklarasi yang tidak valid akan gagal saat publikasi. Pembatasan tidak memulai listener atau menggantikan autentikasi dan izin akses.

Server menentukan transport ingress. Header permintaan atau argumen RPC tidak dapat memilih identitas transport lain. Pemanggilan dan batch HTTP, pemanggilan metode persisten, serta operasi properti semuanya menerapkan batas yang sama. Discovery, OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai; memanggil nama layanan atau ID definisi yang diketahui tidak akan melewatinya. Pemanggilan tepercaya di dalam proses tetap menjadi operasi lokal.

Jika penemuan antarmuka ditolak oleh pembatasan transport, klien menerima respons layanan-tidak-ditemukan yang sama seperti untuk layanan yang tidak dikenal. Server mencatat peringatan dengan layanan yang diminta, peer ID, dan transport ingress aktual, sehingga operator dapat membedakan rute yang ditolak dari publikasi yang hilang tanpa mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transport opsional. Gateway tidak dapat memperluasnya; definisi dari penerbit yang lebih lama tanpa bidang ini tetap tidak dibatasi oleh transport. Penerusan jarak jauh juga memerlukan [ACL gateway](./authentication.md#forwarding-through-a-gateway) yang eksplisit.

## Kapan memilih masing-masing {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda membutuhkan streaming atau sesi berumur panjang.)
- Terdapat reverse proxy di antara klien dan server (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 melewatinya tanpa konfigurasi khusus.
- Anda menginginkan endpoint yang dapat di-debug dengan curl.

Biaya: overhead framing HTTP per panggilan (~50–200 µs). Dapat diabaikan untuk lalu lintas yang digerakkan manusia; signifikan untuk jalur panas (*hot path*) antar-layanan. Di Node.js, `HttpNativeServer` mengikat `AbortController` ke `res.once('close', ...)` (menyelesaikan pembatas laju dengan status `499` jika klien memutus koneksi saat membaca body), menggunakan kembali instans `Request` tanpa body tanpa mengkloningnya, dan menulis balasan `/netron/invoke` HTTP `200` `application/json` berukuran kecil (`<= 4096` karakter, tanpa `content-encoding`) langsung ke `ServerResponse` dengan pengurasan tekanan balik (*backpressure draining*) alih-alih membungkusnya dalam Web `ReadableStream`.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda membutuhkan server-push (subscription, event berumur panjang).
- Anda membutuhkan sesi persisten (pengaturan autentikasi sekali per koneksi, digunakan kembali di banyak panggilan).
- Anda menginginkan overhead per panggilan yang rendah dari browser.

Biaya: status koneksi pada server. WebSocket bersifat stateful; batas koneksi per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Komunikasi server-ke-server di dalam klaster, di balik jaringan privat.
- Anda membutuhkan latensi serendah mungkin.
- Anda tidak membutuhkan reverse proxy (TCP tidak dapat melewati sebagian besar proxy khusus HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Panggilan RPC di-multiplex pada koneksi tersebut; connection pool tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar, CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem berkas.
- Anda menginginkan nol overhead TCP/TLS.

Batasan: hanya pada host yang sama. Omnitron CLI menggunakan soket Unix untuk berkomunikasi dengan supervisor lokal.

## Opsi transport — umum {#transport-options--common}

Semua transport memperluas basis `TransportOptions` bersama (`netron/transport/types.ts`). Bidang yang paling sering digunakan:

| Opsi                | Default                                    | Efek                                                                                   |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------- |
| `port` / `path`     | —                                          | Tempat untuk mendengarkan (diatur melalui `options` server)                            |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan di-bind                                                            |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Batas keras pada paket masuk, diperiksa sebelum dekode                                 |
| `connectTimeout`    | `10_000`                                   | Batas waktu pembuatan transport dan sapaan (*greeting*) peer, di klien dan server       |
| `requestTimeout`    | `5_000` (dasar); `30_000` pada `HttpNativeServer` (`0` menonaktifkan) | Batas waktu per permintaan                                   |
| `streamTimeout`     | `30_000`                                   | Batas waktu aliran menganggur (*idle stream*)                                          |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Objek konfigurasi keepalive                                                            |
| `compression`       | `false`                                    | Mengaktifkan kompresi pesan                                                            |

Opsi khusus transport ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (menonaktifkan Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (misalnya `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama yang sebenarnya di atas.

## Berbagi anggaran permintaan antara HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu pembatas (*limiter*) per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Satu kunci klien memiliki satu jendela tetap di kedua transport. Pembatas juga memiliki satu jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan diatur ulang setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Batch berisi N panggilan membutuhkan N−1 unit lagi sebelum handler pertama dijalankan. Jika batch melebihi sisa kuota, permintaan ingress tetap dihitung dan tidak ada handler yang dijalankan. Membuka WebSocket dan memulai panggilan atau tugas masing-masing mengonsumsi satu unit. Respons terhadap permintaan yang sudah berjalan tetap dapat diselesaikan saat jendela penuh.

Kunci default adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa dan upgrade. Permintaan HTTP atau upgrade yang kehabisan kuota menerima `429` dan `Retry-After` dalam detik (yang diurai oleh `HttpClient` menjadi `retryAfterMs` tanpa mengirimkan pengiriman kedua; kebijakan default `RetryManager` bersama memerlukan `idempotent: true` sebelum mencoba ulang HTTP `429` secara otomatis, karena handler dapat mengembalikan `429` setelah melakukan penulisan). Ketika jendela per klien dan jendela global habis secara bersamaan, pembatas menghitung penolakan sekali di bawah `clientRefusals` tanpa menghabiskan kedua anggaran, melaporkan `limit: maxRequests`, dan menghitung `resetAt = Math.max(client.resetAt, global.resetAt)` sehingga `retryAfter` mencakup kedua jendela.

Panggil `requestLimiter.getStats()` untuk memeriksa total penerimaan langsung di bawah `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (menghitung unit biaya yang diterima/dikembalikan dan penolakan sejak pembuatan atau `destroy()` terakhir, yang mengatur ulang keempat penghitung ke `0`). Pada WebSocket yang sudah terhubung, pemanggil menerima galat batas laju Netron. Aliran (*stream*) yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim saat penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan backoff koneksi ulang yang dibatasi. Kunci pada `whitelist` opsional melewati kedua batas maksimum tersebut. Proses daemon yang terpisah mempertahankan jendela yang independen. Otorisasi metode tetap berlaku setelah penerimaan transport.

## Batas koneksi dan siklus hidup {#connection-limits-and-lifecycle}

`Netron` menerapkan `maxTotalConnections` (default **100**) dan `maxConnectionsPerPeer` (default **10**) melalui satu manajer koneksi. Sapaan masuk yang tertunda juga menggunakan kapasitas. Handle peer HTTP keluar juga ikut dihitung; permintaan HTTP masuk menggunakan batas middleware transport-nya. Konfigurasikan batas berdasarkan konkurensi puncak yang terukur sebelum memperbarui build yang lebih lama di mana pengaturan ini hanya mengeluarkan peringatan.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer, dan total byte transport. Slot dilepaskan saat pemutusan koneksi, jabat tangan (*handshake*) yang ditolak, dan pematian (*shutdown*), termasuk klien yang tidak pernah memulai server pendengar.

Peer ID adalah identitas perutean, **bukan autentikasi**. Sapaan masuk tidak dapat menggantikan identitas yang sudah terhubung. Gunakan instans `Netron` terpisah untuk setiap prinsipal terautentikasi yang bersamaan; putuskan koneksi lama sebelum menggunakan kembali identitasnya di server yang sama. ID dibatasi hingga 256 karakter tanpa spasi/karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam `connectTimeout`.

Netron mengelola koneksi ulang bersamaan dengan jabat tangan peer. Koneksi ulang transport mentah dinonaktifkan untuk soket yang dimilikinya, guna mencegah loop pemulihan yang saling bersaing. Menghentikan Netron membatalkan jabat tangan dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil ketika setiap transport server yang dikonfigurasi tersedia dan telah dimulai. Jika ada listener yang gagal, Netron menunggu factory lain selesai, lalu menutup semua listener dan koneksi yang dibuat melalui jalur pembersihan yang sama seperti `stop()`. Factory yang terlambat tidak dapat meninggalkan soket di balik startup yang gagal. Kesiapan WebSocket menunggu listener asli (*native*), termasuk resolusi host dan server HTTP eksternal. Galat bind menolak startup alih-alih mengembalikan adapter yang siap. Port `0`, dalam opsi atau alamat `ws://host:0`, meminta OS untuk memberikan port yang kosong; port ini tidak pernah memilih port default protokol. `stop()` yang bersamaan bergabung dengan siklus hidup tersebut; `start()` atau `connect()` baru ditolak saat pembersihan sedang berjalan. Konfigurasi tetap tersedia untuk percobaan ulang.

Kegagalan penutupan dilaporkan, bukan diperlakukan sebagai penghentian yang bersih. Sumber daya lain tetap dilepaskan; listener yang gagal tetap terdaftar sehingga `stop()` dapat mencoba ulang. `start()` tidak dapat mengklaim kesiapan di atas listener yang tersisa akibat pembersihan yang tidak lengkap. Periksa galat startup awal dan galat pembersihan apa pun sebelum mencoba ulang.

Koneksi RPC persisten tetap disewakan (*leased*) hingga terputus. Ukuran pool, pembersihan menganggur, dan opsi detak jantung (*heartbeat*) pool berlaku untuk koneksi cadangan yang tidak disewakan yang dikelola secara langsung melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan peer persisten yang sedang menganggur. `ConnectionManager` membatalkan pemeriksaan kesehatan (*health probe*) yang kedaluwarsa saat checkout/acquire/error/close, menyerialisasi penutupan transport (menunggu koneksi yang sudah dalam proses penutupan di `stop()`), memeriksa ulang kandidat menganggur setelah `connection:idle`, dan mengisolasi pengecualian listener. `BaseConnection` menyerahkan paket biner yang telah didekode langsung ke satu-satunya listener `BinaryTransportAdapter` → `RemotePeer` tanpa pengkodean ulang sambil tetap mengirimkan event `'packet'` / `'message'` secara berurutan setiap kali listener tambahan terdaftar. Keepalive transport mengelola keaktifannya.

## TLS {#tls}

Transport Netron saat ini belum menyediakan opsi TLS/`tls` bawaan. Hentikan (terminate) TLS di load balancer, ingress, atau reverse proxy di depan proses — HTTP dan WebSocket dapat melewatinya dengan mulus. Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transport; kontrol aksesnya menggunakan izin sistem berkas.

## Layanan yang sama, banyak transport — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah pada kode layanan. Logika dispatch sama, tumpukan middleware sama, pemetaan error sama. Transport tidak terlihat oleh isi metode.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Metode streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP, atau Unix — HTTP tidak dapat melakukan streaming.
- **Status koneksi WS** tetap bertahan di seluruh pemanggilan. Kredensial awal divalidasi ulang sebelum setiap pemanggilan; pencabutan akses dan perubahan peran tidak dibekukan pada saat koneksi dibuat. HTTP melakukan autentikasi per permintaan.

## Registri transport {#the-transport-registry}

Transport bersifat pluggable. **Setiap instans `Netron` memiliki registrinya sendiri** (`new TransportRegistry()` di konstruktor), yang mendaftarkan `tcp`, `ws`/`websocket`, dan `unix` secara otomatis. Tambahkan transport Anda sendiri dengan mengimplementasikan antarmuka transport dan mendaftarkannya **pada instans**:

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

`registerTransportServer` akan melempar `NotFound` jika nama tersebut belum didaftarkan terlebih dahulu, sehingga kedua pemanggilan tersebut harus berurutan.

Daftarkan transport kustom pada setiap instans Netron yang melayaninya. Instans tersebut memiliki registri transportnya sendiri.

## Ketersediaan transport lintas-runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instans `Netron` baru sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`. **HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instans sebelum memulai server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan HTTP dan tenggat waktu {#http-failures-and-deadlines}

Titan dan klien browser mendekode error HTTP melalui kontrak `netron-protocol` yang sama. Kode numerik, string desimal, dan simbolik bersama mempertahankan kategorinya pada jalur peer, koneksi langsung, dan hint per permintaan. Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status kegagalan HTTP sebagai kategorinya. Header permintaan, korelasi, dan pelacakan tetap bertahan setelah proses dekode. Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang dapat dicoba ulang.

Tenggat waktu permintaan mencakup header respons maupun konsumsi isi (body). Pada server HTTP, tenggat waktu pemanggilan yang berlaku adalah nilai positif yang lebih pendek antara `requestTimeout` dan `hints.timeout` dari pemanggil (dibatasi maksimal `2_147_483_647` ms; `requestTimeout: 0` menonaktifkan batas server sementara hint pemanggil yang bernilai positif tetap berlaku). Item batch berurutan masing-masing mengukur tenggat waktunya sejak awal batch dan tetap terurut sementara item pendahulu yang melewati tenggat waktu sedang diselesaikan (unwind). Baik pemanggilan fast-path maupun middleware mengekspos `signal` (`AbortSignal`) dan `deadline` (jam lokal `performance.now()`) pada `getCurrentInvocationContext()` dan `NetronMiddlewareContext`, dengan memeriksa pembatalan di sekitar middleware, handler, dan yield async-generator; handler yang terinterupsi tetap dilacak dalam `finishing` sehingga `HttpServer.drain()` menunggunya (hingga batas waktu drain). Klien HTTP Netron Node (`HttpTransportClient`, `HttpConnection`, `HttpRemotePeer`) mewarisi `signal`/`deadline` pemanggilan induk secara otomatis, hanya mengirimkan sisa `hints.timeout` relatif melalui jaringan, dan memberlakukan `redirect: 'error'` pada POST `/netron/invoke`. Setiap permintaan konkuren memiliki pengontrol pembatalannya masing-masing; menutup koneksi akan membatalkan setiap permintaan yang tertunda. Permintaan valid yang dikirim melalui `connection.send()` menyebarkan kegagalan transport dan penolakan jarak jauh ke pemanggilnya. Batas waktu yang habis berarti konfirmasi tidak diterima, bukan berarti mutasi jarak jauh telah dibatalkan.

## Anti-pola {#anti-patterns}

- **Melakukan bind ke keempat transport secara default.** Setiap transport yang terbuka merupakan sebuah port dan permukaan serangan. Lakukan bind hanya pada yang dibutuhkan.
- **HTTP untuk jalur kritis (hot path) antar-layanan.** Biaya framing per pemanggilan sangat mendominasi. Gunakan TCP atau WS di dalam klaster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang terhubung, melakukan satu pemanggilan, lalu terputus harus menanggung biaya penyiapan koneksi berulang kali. HTTP lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran `maxPacketSize` (dan `maxRequestSize` milik HTTP) hingga sesuai dengan kebutuhan kontrak Anda yang sebenarnya — ini melindungi dari amplifikasi memori yang tidak disengaja pada transport dengan peer yang tidak tepercaya.
