---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transpor"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan mengonfigurasinya."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# Transpor {#transports}

Transpor adalah protokol wire yang digunakan oleh Netron. Empat protokol sudah tersedia secara bawaan;
masing-masing bersifat opt-in. Kelas `@Service` yang sama dapat diakses melalui transpor mana pun
yang Anda bind, dengan konvensi pemanggilan dan stack middleware
yang sama.

## Keempat transpor {#the-four-transports}

| Transpor   | Terbaik untuk                                            | Latensi | Throughput | Streaming |
| ---------- | -------------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy        | Sedang  | Rendah–sedang | Tidak  |
| WebSocket  | Langganan browser, sesi klien persisten                  | Rendah  | Tinggi     | Ya        |
| TCP        | Antar-layanan di dalam kluster                           | Terendah | Tertinggi | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal ber-overhead rendah     | Terendah | Tertinggi | Ya        |

## Mengonfigurasi transpor {#configuring-transports}

Daftarkan transpor pada instance `Netron` milik aplikasi **sebelum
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

`registerTransportServer(name, { name, options })` menerima kunci transpor,
label server, dan objek `options` (`{ host?, port?, path?, … }`).
Hanya transpor yang Anda jalankan yang akan di-bind. Layanan yang dipublikasikan tanpa batasan
dapat diakses melalui setiap transpor yang di-bind. Batasi permukaan jarak jauhnya pada
deklarasi layanan atau anggota:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektif adalah irisan dari pembatasan layanan dan anggota.
Tidak menyertakan `transports` tidak menambahkan batasan apa pun; `[]` menolak semua transpor jarak jauh.
`ws` dinormalisasi menjadi `websocket`. Transpor kustom menggunakan `name` milik
implementasinya, bukan label listener. Deklarasi yang tidak valid akan gagal saat publikasi.
Pembatasan tidak memulai listener atau menggantikan autentikasi dan izin.

Server menentukan transpor ingress. Header permintaan atau argumen RPC
tidak dapat memilih identitas transpor lain. Pemanggilan dan batch HTTP, pemanggilan metode
persisten, serta operasi properti semuanya menegakkan batas yang sama. Discovery,
OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai;
memanggil nama layanan atau ID definisi yang diketahui tidak akan melewatinya. Pemanggilan tepercaya
di dalam proses tetap menjadi operasi lokal.

Jika discovery antarmuka ditolak oleh pembatasan transpor, klien menerima
respons layanan-tidak-ditemukan yang sama seperti untuk layanan yang tidak dikenal. Server mencatat
peringatan beserta layanan yang diminta, peer ID, dan transpor ingress yang sebenarnya, sehingga
operator dapat membedakan rute yang ditolak dari publikasi yang hilang tanpa
mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transpor opsional. Gateway tidak dapat
memperluasnya; definisi dari penerbit yang lebih lama tanpa bidang ini tetap
tidak dibatasi oleh transpor. Penerusan jarak jauh juga memerlukan
[ACL gateway](./authentication.md#forwarding-through-a-gateway) yang eksplisit.

## Kapan memilih masing-masing {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP saat:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda
  memerlukan streaming atau sesi berumur panjang.)
- Reverse proxy berada di antara klien dan server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 melewatinya tanpa konfigurasi
  khusus.
- Anda menginginkan endpoint yang mudah di-debug dengan curl.

Biaya: overhead framing HTTP per pemanggilan (~50–200 µs). Dapat diabaikan untuk
lalu lintas yang digerakkan manusia; signifikan untuk jalur panas antar-layanan. Di Node.js,
`HttpNativeServer` menulis balasan HTTP `200` `application/json` `/netron/invoke`
berukuran kecil (`<= 4096` karakter, tanpa `content-encoding`) langsung ke
`ServerResponse` dengan pengurasan backpressure alih-alih membungkusnya dalam Web
`ReadableStream`.

### WebSocket {#websocket}

Pilih WebSocket saat:

- Anda memerlukan server-push (langganan, event berumur panjang).
- Anda memerlukan sesi persisten (pengaturan autentikasi sekali per koneksi,
  digunakan kembali di banyak pemanggilan).
- Anda menginginkan overhead per pemanggilan yang rendah dari browser.

Biaya: state koneksi di server. WebSocket bersifat stateful; batas
koneksi per pod berlaku.

### TCP {#tcp}

Pilih TCP saat:

- Server-ke-server di dalam kluster, di balik jaringan privat.
- Anda memerlukan latensi serendah mungkin.
- Anda tidak memerlukan reverse proxy (TCP tidak melewati sebagian besar proxy
  khusus HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Pemanggilan RPC di-multiplex pada
koneksi tersebut; pool koneksi tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix saat:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar,
  CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem berkas.
- Anda menginginkan overhead TCP/TLS nol.

Batasan: hanya pada host yang sama. Omnitron CLI menggunakan soket Unix untuk
berkomunikasi dengan supervisor lokal.

## Opsi transpor — umum {#transport-options--common}

Semua transpor memperluas basis `TransportOptions` bersama
(`netron/transport/types.ts`). Bidang yang paling sering digunakan:

| Opsi                | Default                | Efek                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Tempat untuk mendengarkan (diatur melalui `options` server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan di-bind |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Batas keras pada paket masuk, diperiksa sebelum decode |
| `connectTimeout`    | `10_000`               | Tenggat waktu pembentukan transpor dan sapaan peer, pada klien dan server |
| `requestTimeout`    | `5_000` (dasar); `30_000` pada `HttpNativeServer` (`0` menonaktifkan) | Batas waktu per permintaan |
| `streamTimeout`     | `30_000`               | Batas waktu stream menganggur                   |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objek konfigurasi keepalive        |
| `compression`       | `false`                | Mengaktifkan kompresi pesan                     |

Opsi khusus transpor ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (mis. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan opsi
sebenarnya di atas.

## Berbagi anggaran permintaan di HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu pembatas per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Satu kunci klien memiliki satu jendela tetap di kedua transpor. Pembatas tersebut juga memiliki satu jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan direset setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Satu batch berisi N pemanggilan memerlukan N−1 unit tambahan sebelum handler pertama berjalan. Jika batch melebihi sisa jatah, permintaan ingress tetap dihitung dan tidak ada handler yang berjalan. Membuka WebSocket serta memulai pemanggilan atau tugas masing-masing mengonsumsi satu unit. Respons terhadap permintaan yang sudah berjalan dapat selesai ketika jendela penuh.

Kunci default adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa dan upgrade. Permintaan HTTP atau upgrade yang kehabisan jatah menerima `429` dan `Retry-After` dalam hitungan detik (yang diuraikan `HttpClient` menjadi `retryAfterMs` tanpa mengirim ulang; kebijakan default `RetryManager` bersama memerlukan `idempotent: true` sebelum mencoba ulang HTTP `429` secara otomatis, karena handler dapat mengembalikan `429` setelah melakukan commit penulisan). Ketika jendela per klien dan jendela global habis secara bersamaan, pembatas menghitung penolakan satu kali di bawah `clientRefusals` tanpa menghabiskan anggaran mana pun, melaporkan `limit: maxRequests`, dan menghitung `resetAt = Math.max(client.resetAt, global.resetAt)` sehingga `retryAfter` mencakup kedua jendela.

Panggil `requestLimiter.getStats()` untuk memeriksa total penerimaan langsung di bawah `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (menghitung unit biaya yang diterima/dikembalikan dan penolakan sejak pembuatan atau `destroy()` terakhir, yang mereset keempat penghitung ke `0`). Pada WebSocket yang sudah terhubung, pemanggil menerima kesalahan batas laju Netron. Stream yang tidak dapat mengirim frame berikutnya, atau peer yang terus mengirim saat penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan backoff koneksi ulang yang dibatasi. Kunci pada `whitelist` opsional melewati kedua batas tersebut. Proses daemon yang terpisah memelihara jendela yang independen. Otorisasi metode tetap berlaku setelah penerimaan transpor.

## Batas dan siklus hidup koneksi {#connection-limits-and-lifecycle}

`Netron` menegakkan `maxTotalConnections` (default **100**) dan
`maxConnectionsPerPeer` (default **10**) melalui satu pengelola koneksi. Sapaan
masuk yang tertunda memakan kapasitas. Handle peer HTTP keluar juga dihitung;
permintaan HTTP masuk menggunakan batas middleware transpornya. Konfigurasikan batas
dari konkurensi puncak yang terukur sebelum melakukan upgrade dari build lama di mana pengaturan ini
hanya mengeluarkan peringatan.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer,
dan total byte transpor. Slot dilepaskan saat pemutusan koneksi, handshake yang ditolak,
dan shutdown, termasuk klien yang tidak pernah memulai server pendengar.

Peer ID adalah identitas perutean, **bukan autentikasi**. Sapaan masuk tidak dapat
menggantikan identitas yang sudah terhubung. Gunakan instance `Netron` terpisah untuk setiap
prinsipal terautentikasi yang bersamaan; putuskan koneksi lama sebelum menggunakan kembali
identitasnya pada server yang sama. ID dibatasi hingga 256 karakter tanpa
spasi atau karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam
`connectTimeout`.

Netron mengelola koneksi ulang bersama dengan handshake peer. Koneksi ulang transpor mentah
dinonaktifkan untuk soket yang dimilikinya, mencegah loop pemulihan yang saling bersaing. Menghentikan
Netron membatalkan handshake dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil jika setiap transpor server yang dikonfigurasi tersedia dan telah
berjalan. Jika ada listener yang gagal, Netron menunggu factory lain selesai,
lalu menutup semua listener dan koneksi yang telah dibuat melalui jalur pembersihan yang sama
seperti `stop()`. Factory yang terlambat tidak dapat meninggalkan soket di balik startup yang gagal.
Kesiapan WebSocket menunggu listener native, termasuk resolusi host dan
server HTTP eksternal. Kesalahan bind menolak startup alih-alih mengembalikan adaptor yang
siap. Port `0`, baik pada opsi maupun alamat `ws://host:0`, meminta port kosong dari
OS; itu tidak pernah memilih port default protokol.
`stop()` yang bersamaan bergabung dengan siklus hidup tersebut; `start()` atau `connect()` baru ditolak
selama pembersihan sedang berjalan. Konfigurasi tetap tersedia untuk percobaan ulang.

Kegagalan penutupan dilaporkan, bukan dianggap sebagai penghentian yang bersih. Sumber daya lain
tetap dilepaskan; listener yang gagal tetap terdaftar sehingga `stop()` dapat mencoba lagi.
`start()` tidak dapat mengklaim kesiapan di atas listener yang tersisa akibat pembersihan yang tidak lengkap.
Periksa kesalahan startup asli dan setiap kesalahan pembersihan sebelum mencoba lagi.

Koneksi RPC persisten tetap disewa hingga pemutusan koneksi. Opsi ukuran pool, pembersihan menganggur,
dan heartbeat pool berlaku untuk koneksi cadangan yang belum disewa yang dikelola langsung
melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan
peer persisten yang sedang menganggur. Keepalive transpor mengelola keaktifannya.

## TLS {#tls}

Transpor Netron saat ini belum menyediakan opsi TLS/`tls`
bawaan. Akhiri TLS di load balancer, ingress, atau reverse proxy
di depan proses — HTTP dan WebSocket melewatinya dengan bersih.
Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transpor; kontrol aksesnya adalah
izin sistem berkas.

## Layanan yang sama, beberapa transport — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah di kode layanan. Logika dispatch sama, tumpukan middleware sama, pemetaan error juga sama. Transport tidak terlihat oleh badan method.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Method streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP, atau Unix — HTTP tidak dapat melakukan streaming.
- **Status koneksi WS** tetap bertahan di seluruh panggilan. Kredensial awal divalidasi ulang sebelum setiap pemanggilan; pencabutan akses dan perubahan peran tidak dibekukan pada waktu koneksi. HTTP melakukan autentikasi per permintaan.

## Registri transport {#the-transport-registry}

Transport bersifat pluggable. **Setiap instance `Netron` memiliki registrinya sendiri** (`new TransportRegistry()` di konstruktor), yang otomatis mendaftarkan `tcp`, `ws`/`websocket`, dan `unix`. Tambahkan transport Anda sendiri dengan mengimplementasikan antarmuka transport dan mendaftarkannya **pada instance**:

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

`registerTransportServer` melemparkan `NotFound` kecuali namanya didaftarkan terlebih dahulu, sehingga kedua panggilan tersebut harus berurutan.

Daftarkan transport kustom pada setiap instance Netron yang melayaninya. Instance tersebut memiliki registri transportnya sendiri.

## Ketersediaan transport lintas runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instance `Netron` baru sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
**HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instance sebelum memulai server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan HTTP dan tenggat waktu {#http-failures-and-deadlines}

Titan dan klien browser mendekode error HTTP melalui kontrak `netron-protocol` yang sama. Kode numerik, string desimal, dan kode simbolik bersama mempertahankan kategorinya pada jalur peer, koneksi langsung, dan per-request-hint. Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status kegagalan HTTP sebagai kategorinya. Header permintaan, korelasi, dan pelacakan tetap dipertahankan setelah dekode. Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang dapat dicoba ulang.

Tenggat waktu permintaan mencakup header respons sekaligus konsumsi body. Setiap permintaan konkuren memiliki pengontrol pembatalannya sendiri; menutup koneksi akan membatalkan semua permintaan yang tertunda. Permintaan valid yang dikirim melalui `connection.send()` meneruskan kegagalan transport dan penolakan jarak jauh ke pemanggilnya. Timeout berarti konfirmasi tidak diterima, bukan berarti mutasi jarak jauh dibatalkan.

## Anti-pattern {#anti-patterns}

- **Mengikat keempat transport secara default.** Setiap transport yang terbuka adalah sebuah port dan permukaan serangan. Ikat hanya yang dibutuhkan.
- **HTTP untuk jalur kritis antar-layanan.** Biaya framing per panggilan mendominasi. Gunakan TCP atau WS di dalam klaster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang terhubung, melakukan satu panggilan, lalu terputus harus membayar biaya penyiapan koneksi berulang kali. HTTP lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran `maxPacketSize` (dan `maxRequestSize` milik HTTP) agar sesuai dengan kebutuhan kontrak Anda yang sebenarnya — ini melindungi dari amplifikasi memori yang tidak disengaja pada transport peer yang tidak tepercaya.
