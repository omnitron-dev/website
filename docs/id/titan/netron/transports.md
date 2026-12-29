---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transport"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan cara mengonfigurasinya."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# Transport {#transports}

Transport adalah protokol jaringan (wire protocol) yang digunakan Netron.
Tersedia empat transport bawaan; masing-masing bersifat opsional (opt-in).
Kelas `@Service` yang sama dapat dijangkau melalui transport mana pun yang Anda
bind, dengan konvensi pemanggilan dan stack middleware yang sama.

## Keempat transport {#the-four-transports}

| Transport  | Paling cocok untuk                                   | Latensi       | Throughput    | Streaming |
| ---------- | ---------------------------------------------------- | ------------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy    | Sedang        | Rendah–sedang | Tidak     |
| WebSocket  | Langganan browser, sesi klien persisten              | Rendah        | Tinggi        | Ya        |
| TCP        | Layanan-ke-layanan di dalam klaster                  | Paling rendah | Paling tinggi | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal ber-overhead rendah | Paling rendah | Paling tinggi | Ya        |

## Mengonfigurasi transport {#configuring-transports}

Daftarkan transport pada instance `Netron` aplikasi **sebelum
startup**. `registerTransportServer` menyimpan konfigurasi server;
`app.start()` memulai listener yang terdaftar:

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

`registerTransportServer(name, { name, options })` menerima kunci transport,
label server, dan objek `options` (`{ host?, port?, path?, … }`).
Hanya transport yang Anda mulai yang akan di-bind. Layanan terpublikasi yang tidak dibatasi
dapat dijangkau melalui setiap transport yang di-bind. Batasi permukaan jarak jauhnya pada
deklarasi layanan atau anggota:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektif adalah irisan dari pembatasan layanan dan anggota.
Menghilangkan `transports` tidak menambahkan pembatasan; `[]` menolak semua transport jarak jauh.
`ws` dinormalisasi menjadi `websocket`. Transport kustom menggunakan `name`
implementasinya, bukan label listener. Deklarasi yang tidak valid gagal saat publikasi.
Pembatasan tidak memulai listener atau menggantikan autentikasi dan izin.

Server menentukan transport masuk. Header permintaan atau argumen RPC
tidak dapat memilih identitas transport lain. Pemanggilan dan batch HTTP, pemanggilan
metode persisten, dan operasi properti semuanya menegakkan batas yang sama. Penemuan (discovery),
OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai;
memanggil nama layanan atau ID definisi yang diketahui tidak memintasnya. Pemanggilan tepercaya
di dalam proses tetap menjadi operasi lokal.

Jika penemuan antarmuka ditolak oleh pembatasan transport, klien menerima
respons layanan tidak ditemukan yang sama seperti untuk layanan yang tidak dikenal. Server mencatat
peringatan beserta layanan yang diminta, ID peer, dan transport masuk yang sebenarnya, sehingga
operator dapat membedakan rute yang ditolak dari publikasi yang hilang tanpa
mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transport opsional. Gateway tidak dapat
memperlebarnya; definisi dari penerbit lama tanpa field ini tetap tidak
dibatasi oleh transport. Penerusan jarak jauh juga memerlukan
[ACL gateway](./authentication.md#forwarding-through-a-gateway) yang eksplisit.

## Kapan memilih yang mana {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda
  membutuhkan streaming atau sesi berumur panjang.)
- Reverse proxy berada di antara klien dan server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 melintasi semuanya tanpa konfigurasi
  khusus.
- Anda menginginkan endpoint yang dapat di-debug dengan curl.

Biaya: overhead framing HTTP per pemanggilan (~50–200 µs). Dapat diabaikan untuk
lalu lintas yang digerakkan manusia; signifikan untuk jalur panas layanan-ke-layanan. Pada Node.js,
`HttpNativeServer` menulis balasan HTTP `200` `application/json` `/netron/invoke`
berukuran kecil (`<= 4096` karakter, tanpa `content-encoding`) secara langsung ke
`ServerResponse` dengan pengurasan backpressure alih-alih membungkusnya dalam Web
`ReadableStream`.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda membutuhkan server-push (langganan, event berumur panjang).
- Anda membutuhkan sesi persisten (pengaturan autentikasi sekali per koneksi,
  digunakan kembali di banyak pemanggilan).
- Anda menginginkan overhead per pemanggilan yang rendah dari browser.

Biaya: status koneksi di server. WebSocket bersifat stateful; batas koneksi
per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Server-ke-server di dalam klaster, di balik jaringan privat.
- Anda membutuhkan latensi serendah mungkin.
- Anda tidak membutuhkan reverse proxy (TCP tidak melintasi sebagian besar
  proxy khusus HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Pemanggilan RPC di-multiplex pada
koneksi tersebut; pool koneksi tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar,
  CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem berkas.
- Anda menginginkan nol overhead TCP/TLS.

Keterbatasan: hanya pada host yang sama. CLI Omnitron menggunakan soket Unix untuk
berkomunikasi dengan supervisor lokal.

## Opsi transport — umum {#transport-options--common}

Semua transport memperluas basis `TransportOptions` bersama
(`netron/transport/types.ts`). Field yang paling sering digunakan:

| Opsi                | Default                | Efek                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Lokasi untuk mendengarkan (diatur melalui `options` server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan di-bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Batas keras paket masuk, diperiksa sebelum decode |
| `connectTimeout`    | `10_000`               | Batas waktu pembentukan transport dan sapaan peer, di klien dan server |
| `requestTimeout`    | `5_000`                | Timeout per permintaan                          |
| `streamTimeout`     | `30_000`               | Timeout stream menganggur                       |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objek konfigurasi keepalive        |
| `compression`       | `false`                | Aktifkan kompresi pesan                         |

Opsi khusus transport ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (misalnya `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama asli
di atas.

## Berbagi anggaran permintaan di HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu limiter per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Sebuah kunci klien memiliki satu jendela tetap di kedua transport. Limiter juga memiliki jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertamanya yang diterima dan direset setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Batch berisi N pemanggilan memerlukan N−1 unit lagi sebelum handler pertama berjalan. Jika batch melebihi sisa kuota, permintaan masuk tetap dihitung dan tidak ada handler yang berjalan. Membuka WebSocket serta memulai pemanggilan atau tugas masing-masing mengonsumsi satu unit. Respons atas permintaan yang sudah berjalan dapat selesai ketika jendela penuh.

Kunci default-nya adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa dan upgrade. Permintaan atau upgrade HTTP yang kehabisan kuota menerima `429` dan `Retry-After` dalam detik (yang di-parse oleh `HttpClient` menjadi `retryAfterMs` tanpa mengeluarkan pengiriman kedua; kebijakan default `RetryManager` bersama memerlukan `idempotent: true` sebelum mencoba ulang HTTP `429` secara otomatis, karena handler dapat mengembalikan `429` setelah melakukan commit penulisan). Ketika jendela per klien dan jendela global habis secara bersamaan, limiter menghitung penolakan sekali di bawah `clientRefusals` tanpa membelanjakan salah satu anggaran, melaporkan `limit: maxRequests`, dan menghitung `resetAt = Math.max(client.resetAt, global.resetAt)` sehingga `retryAfter` mencakup kedua jendela.

Panggil `requestLimiter.getStats()` untuk memeriksa total penerimaan langsung di bawah `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (menghitung unit biaya yang diterima/dikembalikan dan penolakan sejak pembuatan atau `destroy()` terakhir, yang mereset keempat penghitung ke `0`). Pada WebSocket yang sudah terhubung, pemanggil menerima error pembatasan laju (rate-limit) Netron. Stream yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim saat penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan backoff koneksi ulang yang dibatasi. Kunci pada `whitelist` opsional melewati kedua batas atas tersebut. Proses daemon terpisah mempertahankan jendela yang independen. Otorisasi metode tetap berlaku setelah penerimaan transport.

## Batas koneksi dan siklus hidup {#connection-limits-and-lifecycle}

`Netron` menegakkan `maxTotalConnections` (default **100**) dan
`maxConnectionsPerPeer` (default **10**) melalui satu manajer koneksi. Sapaan
masuk yang tertunda menempati kapasitas. Handle peer HTTP keluar juga dihitung;
permintaan HTTP masuk menggunakan batas middleware transport-nya. Konfigurasikan batas
dari konkurensi puncak yang terukur sebelum melakukan upgrade dari build lama yang mana
pengaturan ini hanya mengeluarkan peringatan.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer,
dan total byte transport. Slot dilepaskan saat pemutusan koneksi, handshake yang ditolak,
dan shutdown, termasuk klien yang tidak pernah memulai server pendengar.

ID peer adalah identitas perutean, **bukan autentikasi**. Sapaan masuk tidak dapat
menggantikan identitas yang sudah terhubung. Gunakan instance `Netron` terpisah untuk setiap
prinsipal terautentikasi yang bersamaan; putuskan koneksi lama sebelum menggunakan kembali
identitasnya pada server yang sama. ID dibatasi hingga 256 karakter tanpa
spasi putih/karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam
`connectTimeout`.

Netron memiliki kendali atas koneksi ulang bersama dengan handshake peer. Koneksi ulang transport mentah
dinonaktifkan untuk soket yang dimilikinya, mencegah loop pemulihan yang saling bersaing. Menghentikan
Netron membatalkan handshake dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil jika setiap transport server yang dikonfigurasi tersedia dan telah
dimulai. Jika ada listener yang gagal, Netron menunggu factory lain selesai,
lalu menutup semua listener dan koneksi yang telah dibuat melalui jalur pembersihan yang sama
seperti `stop()`. Factory yang terlambat tidak dapat meninggalkan soket di balik startup yang gagal.
Kesiapan WebSocket menunggu listener native, termasuk resolusi host dan
server HTTP eksternal. Error bind menolak startup alih-alih mengembalikan adaptor yang
siap. Port `0`, dalam opsi atau alamat `ws://host:0`, meminta OS memberikan port
bebas; ia tidak pernah memilih port default protokol.
`stop()` bersamaan bergabung dengan siklus hidup tersebut; `start()` atau `connect()` baru ditolak
saat pembersihan sedang berjalan. Konfigurasi tetap tersedia untuk percobaan ulang.

Kegagalan penutupan dilaporkan alih-alih diperlakukan sebagai penghentian yang bersih. Sumber daya lain
tetap dilepaskan; listener yang gagal tetap terdaftar agar `stop()` dapat mencoba ulang.
`start()` tidak dapat mengklaim kesiapan atas listener yang tertinggal oleh pembersihan yang tidak lengkap.
Periksa error startup asli dan setiap error pembersihan sebelum mencoba ulang.

Koneksi RPC persisten tetap disewa hingga terputus. Ukuran pool, pembersihan menganggur,
dan opsi heartbeat pool berlaku untuk koneksi cadangan yang tidak disewa yang dikelola langsung
melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan
peer persisten yang sedang menganggur. Keepalive transport menjaga keaktifannya.

## TLS {#tls}

Transport Netron saat ini belum menyediakan opsi TLS/`tls`
bawaan. Hentikan (terminate) TLS di load balancer, ingress, atau reverse proxy
di depan proses — HTTP dan WebSocket melintasinya dengan lancar.
Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transport; kontrol aksesnya adalah
izin sistem berkas.

## Layanan yang sama, beberapa transport — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah di kode layanan. Logika dispatch sama, tumpukan
middleware sama, pemetaan error juga sama. Transport tidak terlihat oleh isi
method.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Method streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP,
  atau Unix — HTTP tidak dapat melakukan streaming.
- **State koneksi WS** bertahan di seluruh pemanggilan. Kredensial awal
  divalidasi ulang sebelum setiap pemanggilan; pencabutan akses dan perubahan
  peran tidak dibekukan pada saat koneksi dibuat. HTTP melakukan autentikasi
  per permintaan.

## Registri transport {#the-transport-registry}

Transport bersifat pluggable. **Setiap instance `Netron` memiliki registrinya
sendiri** (`new TransportRegistry()` di konstruktor), yang secara otomatis
mendaftarkan `tcp`, `ws`/`websocket`, dan `unix`. Tambahkan transport Anda
sendiri dengan mengimplementasikan antarmuka transport dan mendaftarkannya
**pada instance**:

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

`registerTransportServer` melempar `NotFound` kecuali namanya telah didaftarkan
terlebih dahulu, sehingga kedua pemanggilan tersebut harus berurutan.

Daftarkan transport kustom pada setiap instance Netron yang melayaninya. Instance tersebut memiliki registri transportnya sendiri.

## Ketersediaan transport lintas runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instance `Netron` yang baru dibuat sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
**HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instance
sebelum menjalankan server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan HTTP dan tenggat waktu {#http-failures-and-deadlines}

Titan dan klien browser mendekode error HTTP melalui kontrak
`netron-protocol` yang sama. Kode numerik, string desimal, dan kode simbolik
bersama mempertahankan kategorinya pada jalur peer, koneksi langsung, dan
petunjuk per permintaan. Simbol aplikasi yang tidak dikenal tetap berada di
`details.errorCode`, dengan status kegagalan HTTP sebagai kategorinya. Header
permintaan, korelasi, dan trace tetap terjaga setelah pendekodean.
Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang
dapat dicoba ulang.

Tenggat waktu permintaan mencakup header respons maupun pembacaan body. Setiap
permintaan konkuren memiliki pengontrol pembatalannya sendiri; menutup koneksi
akan membatalkan setiap permintaan yang tertunda. Permintaan valid yang dikirim
melalui `connection.send()` meneruskan kegagalan transport dan penolakan jarak
jauh ke pemanggilnya. Timeout berarti konfirmasi tidak diterima, bukan berarti
mutasi jarak jauh telah dibatalkan.

## Anti-pola {#anti-patterns}

- **Melakukan binding keempat transport secara default.** Setiap transport yang
  terbuka adalah port sekaligus permukaan serangan. Lakukan binding hanya untuk
  yang diperlukan.
- **HTTP untuk hot path antar-layanan.** Biaya framing per pemanggilan menjadi
  dominan. Gunakan TCP atau WS di dalam klaster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang terhubung,
  melakukan satu pemanggilan, lalu terputus harus membayar biaya pembuatan
  koneksi berulang kali. HTTP lebih sederhana.
- **Membiarkan batas paket pada nilai default 16 MiB.** Sesuaikan ukuran
  `maxPacketSize` (dan `maxRequestSize` milik HTTP) agar sesuai dengan kebutuhan
  kontrak Anda — ini melindungi dari amplifikasi memori yang tidak disengaja
  pada transport dengan peer yang tidak tepercaya.
