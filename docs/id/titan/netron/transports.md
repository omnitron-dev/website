---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transpor"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan cara mengonfigurasi."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# Transpor {#transports}

Transpor adalah protokol komunikasi tingkat jaringan (*wire protocol*) yang digunakan Netron. Empat transpor sudah tersedia secara bawaan; masing-masing bersifat opsional (*opt-in*). Kelas `@Service` yang sama dapat dijangkau melalui transpor mana pun yang Anda ikat, dengan konvensi pemanggilan dan tumpukan middleware yang sama.

## Empat transpor {#the-four-transports}

| Transpor   | Paling cocok untuk                                      | Latensi  | Throughput    | Streaming |
| ---------- | ------------------------------------------------------- | -------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse proxy       | Sedang   | Rendah–sedang | Tidak     |
| WebSocket  | Langganan browser, sesi klien persisten                 | Rendah   | Tinggi        | Ya        |
| TCP        | Layanan ke layanan di dalam klaster                     | Terendah | Tertinggi     | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal dengan overhead rendah | Terendah | Tertinggi     | Ya        |

## Mengonfigurasi transpor {#configuring-transports}

Daftarkan transpor pada instans `Netron` aplikasi **sebelum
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
Hanya transpor yang Anda jalankan yang akan diikat. Layanan yang dipublikasikan
tanpa pembatasan dapat dijangkau melalui setiap transpor yang terikat. Batasi
permukaan jarak jauhnya (*remote surface*) pada deklarasi layanan atau anggota:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektifnya adalah irisan dari pembatasan layanan dan anggota.
Tidak menyertakan `transports` berarti tidak ada pembatasan; `[]` menolak semua
transpor jarak jauh. `ws` dinormalisasi menjadi `websocket`. Transpor kustom
menggunakan `name` dari implementasinya, bukan label listener. Deklarasi yang
tidak valid akan gagal saat publikasi. Pembatasan tidak memulai listener ataupun
menggantikan autentikasi dan izin.

Server menentukan transpor ingress. Header permintaan atau argumen RPC tidak
dapat memilih identitas transpor lain. Panggilan dan batch HTTP, panggilan
metode persisten, serta operasi properti semuanya menerapkan batas yang sama.
Penemuan layanan (*discovery*), OpenAPI, dan antarmuka layanan bersarang yang
dikembalikan akan menampilkan permukaan yang sesuai; memanggil nama layanan atau
ID definisi yang diketahui tidak dapat melewatinya. Panggilan dalam proses
(*in-process*) yang tepercaya tetap menjadi operasi lokal.

Jika penemuan antarmuka ditolak oleh pembatasan transpor, klien menerima
respons layanan tidak ditemukan (*service-not-found*) yang sama seperti untuk
layanan yang tidak dikenal. Server mencatat peringatan berisi layanan yang
diminta, ID peer, dan transpor ingress yang sebenarnya, sehingga operator dapat
membedakan rute yang ditolak dari publikasi yang tidak ada tanpa mengungkapkan
layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transpor opsional. Gateway tidak
dapat memperluasnya; definisi dari penerbit (*publisher*) versi lama tanpa kolom
ini tetap tidak dibatasi oleh transpor. Penerusan jarak jauh juga memerlukan
[ACL gateway](./authentication.md#forwarding-through-a-gateway) secara eksplisit.

## Kapan memilih masing-masing {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika
  Anda memerlukan streaming atau sesi berumur panjang.)
- Terdapat reverse proxy di antara klien dan server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 dapat melewati komponen tersebut tanpa
  konfigurasi khusus.
- Anda menginginkan endpoint yang mudah di-debug dengan curl.

Biaya: overhead framing HTTP per panggilan (~50–200 µs). Tidak signifikan untuk
lalu lintas yang dipicu manusia; signifikan untuk jalur panas (*hot path*)
antarlayanan.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda memerlukan server-push (langganan, event berumur panjang).
- Anda memerlukan sesi persisten (pengaturan autentikasi sekali per koneksi,
  digunakan kembali di banyak panggilan).
- Anda menginginkan overhead per panggilan yang rendah dari browser.

Biaya: status koneksi pada server. WebSocket bersifat stateful; batas koneksi
per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Komunikasi server ke server di dalam klaster, di balik jaringan privat.
- Anda memerlukan latensi serendah mungkin.
- Anda tidak memerlukan reverse proxy (TCP tidak dapat melewati sebagian besar
  proxy yang hanya mendukung HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Panggilan RPC
dimultiplekskan pada koneksi tersebut; pool koneksi tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar,
  CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem berkas.
- Anda menginginkan tanpa overhead TCP/TLS sama sekali.

Batasan: hanya pada host yang sama. Omnitron CLI menggunakan soket Unix untuk
berkomunikasi dengan supervisor lokal.

## Opsi transpor — umum {#transport-options--common}

Semua transpor mewarisi basis `TransportOptions` bersama
(`netron/transport/types.ts`). Kolom yang paling sering digunakan:

| Opsi                | Bawaan                 | Efek                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | Tempat untuk mendengarkan (diatur melalui `options` server) |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan diikat    |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | Batas keras pada paket masuk, diperiksa sebelum dekode |
| `connectTimeout`    | `10_000`               | Batas waktu pembentukan transpor dan sapaan peer, pada klien dan server |
| `requestTimeout`    | `5_000`                | Batas waktu per permintaan                      |
| `streamTimeout`     | `30_000`               | Batas waktu stream menganggur (*idle*)          |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Objek konfigurasi keepalive        |
| `compression`       | `false`                | Aktifkan kompresi pesan                         |

Opsi khusus transpor ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (misalnya `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama opsi yang
sebenarnya di atas.

## Berbagi anggaran permintaan di HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu pembatas (*limiter*) per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Satu kunci klien memiliki satu jendela tetap (*fixed window*) di kedua transpor. Pembatas ini juga memiliki satu jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan diatur ulang setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Satu batch berisi N panggilan memerlukan N−1 unit tambahan sebelum handler pertama berjalan. Jika batch melebihi sisa kuota, permintaan ingress tetap dihitung dan tidak ada handler yang dijalankan. Membuka WebSocket serta memulai panggilan atau tugas masing-masing mengonsumsi satu unit. Respons terhadap permintaan yang sudah berjalan (*in flight*) tetap dapat diselesaikan ketika jendela penuh.

Kunci bawaannya adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa maupun upgrade. Permintaan atau upgrade HTTP yang kehabisan kuota akan menerima `429` dan `Retry-After` dalam detik (yang diurai oleh `HttpClient` menjadi `retryAfterMs` tanpa melakukan pengiriman ulang kedua). Ketika jendela per klien dan jendela global habis secara bersamaan, pembatas menghitung penolakan satu kali di bawah `clientRefusals` tanpa mengurangi kedua anggaran, melaporkan `limit: maxRequests`, dan menghitung `resetAt = Math.max(client.resetAt, global.resetAt)` sehingga `retryAfter` mencakup kedua jendela.

Panggil `requestLimiter.getStats()` untuk memeriksa total penerimaan langsung di bawah `totals`: `{ admitted, refunded, clientRefusals, globalRefusals }` (menghitung unit biaya yang diterima/dikembalikan dan penolakan sejak dibuat atau sejak `destroy()` terakhir, yang mengatur ulang keempat penghitung menjadi `0`). Pada WebSocket yang sudah terhubung, pemanggil menerima error batas laju (*rate-limit*) Netron. Stream yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim sementara penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan jeda koneksi ulang berbatas (*bounded reconnect backoff*). Kunci yang ada di `whitelist` opsional akan melewati kedua batas maksimum tersebut. Proses daemon yang terpisah memelihara jendela secara independen. Otorisasi metode tetap berlaku setelah penerimaan transpor.

## Batas koneksi dan siklus hidup {#connection-limits-and-lifecycle}

`Netron` menerapkan `maxTotalConnections` (bawaan **100**) dan
`maxConnectionsPerPeer` (bawaan **10**) melalui satu pengelola koneksi. Sapaan
masuk yang tertunda turut memakan kapasitas. Handle peer HTTP keluar juga
dihitung; permintaan HTTP masuk menggunakan batas middleware transpornya.
Konfigurasikan batas berdasarkan konkurensi puncak yang terukur sebelum
memperbarui build lama yang sebelumnya hanya mengeluarkan peringatan untuk
pengaturan ini.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per
peer, dan total byte transpor. Slot dilepaskan saat pemutusan koneksi,
handshake yang ditolak, dan shutdown, termasuk klien yang tidak pernah memulai
server pendengar.

ID peer adalah identitas perutean (*routing identity*), **bukan autentikasi**.
Sapaan masuk tidak dapat menggantikan identitas yang sudah terhubung. Gunakan
instans `Netron` terpisah untuk setiap prinsipal terautentikasi yang berjalan
bersamaan; putuskan koneksi lama sebelum menggunakan kembali identitasnya pada
server yang sama. ID dibatasi hingga 256 karakter tanpa spasi putih atau
karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam
`connectTimeout`.

Netron mengelola koneksi ulang (*reconnect*) bersama dengan handshake peer.
Koneksi ulang transpor mentah dinonaktifkan untuk soket yang dimilikinya, guna
mencegah loop pemulihan yang saling bersaing. Menghentikan Netron membatalkan
handshake dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil jika setiap transpor server yang dikonfigurasi tersedia
dan telah dimulai. Jika ada listener yang gagal, Netron menunggu factory
lainnya selesai, lalu menutup semua listener dan koneksi yang telah dibuat
melalui jalur pembersihan yang sama dengan `stop()`. Factory yang terlambat
tidak dapat meninggalkan soket di balik startup yang gagal. Kesiapan WebSocket
menunggu listener native, termasuk resolusi host dan server HTTP eksternal.
Error pengikatan (*bind error*) menolak startup alih-alih mengembalikan adaptor
yang siap. Port `0`, dalam opsi atau alamat `ws://host:0`, meminta port kosong
dari OS; port ini tidak pernah memilih port bawaan protokol. Pemanggilan
`stop()` secara bersamaan bergabung ke siklus hidup tersebut; `start()` atau
`connect()` baru ditolak selama pembersihan berjalan. Konfigurasi tetap
tersedia untuk percobaan ulang.

Kegagalan penutupan akan dilaporkan alih-alih dianggap sebagai penghentian yang
bersih. Sumber daya lainnya tetap dilepaskan; listener yang gagal tetap
terdaftar agar `stop()` dapat mencoba ulang. `start()` tidak dapat mengklaim
kesiapan atas listener yang tersisa akibat pembersihan yang tidak tuntas.
Periksa error startup awal serta error pembersihan apa pun sebelum mencoba
ulang.

Koneksi RPC persisten tetap disewakan (*leased*) hingga terputus. Opsi ukuran
pool, pembersihan menganggur, dan heartbeat pool berlaku untuk koneksi cadangan
tak tersewa yang dikelola langsung melalui `connectionManager`; opsi tersebut
tidak membuat soket RPC tambahan maupun mengeluarkan peer persisten yang sedang
menganggur. Keepalive transpor yang mengelola keaktifannya (*liveness*).

## TLS {#tls}

Transpor Netron saat ini belum menyediakan opsi TLS/`tls` bawaan. Akhiri TLS
(*TLS termination*) di load balancer, ingress, atau reverse proxy di depan
proses — HTTP dan WebSocket dapat melewatinya dengan mulus. Untuk TCP
antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transpor; kontrol aksesnya menggunakan
izin sistem berkas.

## Layanan yang sama, banyak transpor — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah di kode layanan. Logika pengiriman (*dispatch*), tumpukan
middleware, dan pemetaan error semuanya sama. Transpor tidak terlihat oleh isi
metode.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Metode streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS,
  TCP, atau Unix — HTTP tidak dapat melakukan streaming.
- **Status koneksi WS** bertahan di seluruh panggilan. Kredensial awal
  divalidasi ulang sebelum setiap pemanggilan; pencabutan dan perubahan peran
  tidak dibekukan pada saat koneksi dibuat. HTTP mengautentikasi per
  permintaan.

## Registri transport {#the-transport-registry}

Transport bersifat pluggable. **Setiap instance `Netron` memiliki registrinya sendiri**
(`new TransportRegistry()` di dalam constructor), yang secara otomatis mendaftarkan
`tcp`, `ws`/`websocket`, dan `unix`. Tambahkan transport Anda sendiri dengan
mengimplementasikan antarmuka transport dan mendaftarkannya **pada instance**:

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

`registerTransportServer` melemparkan `NotFound` kecuali namanya telah
didaftarkan terlebih dahulu, sehingga kedua pemanggilan tersebut harus berurutan.

Daftarkan transport kustom pada setiap instance Netron yang melayaninya. Instance tersebut memiliki registri transportnya sendiri.

## Ketersediaan transport lintas-runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instance `Netron` yang baru sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
**HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instance sebelum
memulai server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan dan batas waktu HTTP {#http-failures-and-deadlines}

Titan dan klien browser melakukan dekode error HTTP melalui kontrak
`netron-protocol` yang sama. Kode numerik, string desimal, dan kode simbolik bersama
mempertahankan kategorinya pada jalur peer, koneksi langsung, dan petunjuk per-request.
Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status
kegagalan HTTP sebagai kategorinya. Header request, korelasi, dan trace tetap
dipertahankan setelah dekode. Penolakan 401/403 tidak boleh berubah menjadi error
internal atau gangguan yang dapat dicoba ulang.

Batas waktu request mencakup header respons sekaligus konsumsi body. Setiap
request konkuren memiliki pengontrol pembatalannya sendiri; menutup koneksi akan
membatalkan setiap request yang masih tertunda. Request valid yang dikirim melalui
`connection.send()` meneruskan kegagalan transport dan penolakan jarak jauh ke
pemanggilnya. Timeout berarti konfirmasi tidak diterima, bukan berarti mutasi jarak
jauh telah dibatalkan.

## Anti-pattern {#anti-patterns}

- **Melakukan binding keempat transport secara default.** Setiap transport yang terbuka
  adalah sebuah port dan permukaan serangan. Lakukan binding hanya pada yang diperlukan.
- **HTTP untuk hot path antar-layanan.** Biaya framing per-panggilan mendominasi.
  Gunakan TCP atau WS di dalam klaster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang terhubung,
  melakukan satu panggilan, lalu memutus koneksi harus membayar biaya penyiapan
  koneksi berulang kali. HTTP lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran
  `maxPacketSize` (dan `maxRequestSize` pada HTTP) menjadi sebatas yang benar-benar
  dibutuhkan oleh kontrak Anda — hal ini melindungi dari amplifikasi memori yang tidak
  disengaja pada transport peer yang tidak tepercaya.
