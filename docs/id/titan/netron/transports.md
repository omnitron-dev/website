---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transpor"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan cara mengonfigurasinya."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# Transpor {#transports}

Transpor adalah protokol komunikasi dasar (*wire protocol*) yang digunakan Netron. Empat jenis tersedia secara bawaan; masing-masing bersifat opt-in. Kelas `@Service` yang sama dapat diakses melalui transpor mana pun yang Anda ikat, dengan konvensi pemanggilan dan tumpukan middleware yang sama.

## Keempat transpor {#the-four-transports}

| Transpor   | Paling cocok untuk                                   | Latensi  | Throughput    | Streaming |
| ---------- | ---------------------------------------------------- | -------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy    | Sedang   | Rendah–sedang | Tidak     |
| WebSocket  | Langganan browser, sesi klien persisten              | Rendah   | Tinggi        | Ya        |
| TCP        | Layanan-ke-layanan di dalam klaster                  | Terendah | Tertinggi     | Ya        |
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

`registerTransportServer(name, { name, options })` menerima kunci transpor, label server, dan objek `options` (`{ host?, port?, path?, … }`). Hanya transpor yang Anda jalankan yang akan diikat. Layanan terpublikasi yang tidak dibatasi dapat diakses melalui setiap transpor yang diikat. Batasi permukaan jarak jauhnya (*remote surface*) pada deklarasi layanan atau anggotanya:

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

Permukaan efektif adalah irisan antara pembatasan layanan dan pembatasan anggota. Menghilangkan `transports` tidak menambahkan pembatasan; `[]` menolak semua transpor jarak jauh. `ws` dinormalisasi menjadi `websocket`. Transpor kustom menggunakan `name` dari implementasinya, bukan label listener. Deklarasi yang tidak valid akan gagal saat publikasi. Pembatasan ini tidak menjalankan listener maupun menggantikan autentikasi dan izin akses.

Server menentukan transpor masuk (*ingress*). Header permintaan atau argumen RPC tidak dapat memilih identitas transpor lain. Pemanggilan dan batch HTTP, pemanggilan metode persisten, serta operasi properti semuanya menegakkan batas yang sama. Penemuan layanan (*discovery*), OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai; memanggil nama layanan atau ID definisi yang diketahui tidak akan melewatinya. Pemanggilan tepercaya dalam proses yang sama tetap menjadi operasi lokal.

Jika penemuan antarmuka ditolak oleh pembatasan transpor, klien menerima respons layanan tidak ditemukan yang sama seperti untuk layanan yang tidak dikenal. Server mencatat peringatan berisi layanan yang diminta, ID peer, dan transpor masuk yang sebenarnya, sehingga operator dapat membedakan rute yang ditolak dari publikasi yang hilang tanpa mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan membawa pembatasan transpor opsional. Gateway tidak dapat memperluasnya; definisi dari penerbit versi lama tanpa bidang tersebut tetap tidak dibatasi oleh transpor. Penerusan jarak jauh juga memerlukan [ACL gateway](./authentication.md#forwarding-through-a-gateway) yang eksplisit.

## Kapan memilih yang mana {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda memerlukan streaming atau sesi berumur panjang.)
- Terdapat reverse proxy di antara klien dan server (NGINX, Cloud Load Balancer, K8s Ingress). HTTP/1.1 melewatinya tanpa konfigurasi khusus.
- Anda menginginkan endpoint yang dapat di-debug dengan curl.

Biaya: overhead framing HTTP per pemanggilan (~50–200 µs). Dapat diabaikan untuk lalu lintas yang digerakkan manusia; signifikan untuk jalur panas (*hot path*) layanan-ke-layanan.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda memerlukan server-push (langganan, event berumur panjang).
- Anda memerlukan sesi persisten (pengaturan autentikasi sekali per koneksi, digunakan kembali di banyak pemanggilan).
- Anda menginginkan overhead per pemanggilan yang rendah dari browser.

Biaya: status koneksi di server. WebSocket bersifat stateful; batas koneksi per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Server-ke-server di dalam klaster, di balik jaringan privat.
- Anda memerlukan latensi serendah mungkin.
- Anda tidak memerlukan reverse proxy (TCP tidak melewati sebagian besar proxy khusus HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Pemanggilan RPC dimultipleks pada koneksi tersebut; pool koneksi tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses di host yang sama perlu berkomunikasi (pola sidecar, CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem file.
- Anda menginginkan nol overhead TCP/TLS.

Keterbatasan: hanya pada host yang sama. Omnitron CLI menggunakan soket Unix untuk berkomunikasi dengan supervisor lokal.

## Opsi transpor — umum {#transport-options--common}

Semua transpor mewarisi basis `TransportOptions` bersama (`netron/transport/types.ts`). Bidang yang paling sering digunakan:

| Opsi                | Default                                    | Efek                                                                 |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `port` / `path`     | —                                          | Tempat untuk mendengarkan (diatur melalui `options` server)          |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka yang akan diikat                                           |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Batas keras paket masuk, diperiksa sebelum dekode                    |
| `connectTimeout`    | `10_000`                                   | Batas waktu pembentukan transpor dan sapaan peer, pada klien dan server |
| `requestTimeout`    | `5_000`                                    | Batas waktu per permintaan                                           |
| `streamTimeout`     | `30_000`                                   | Batas waktu stream menganggur                                        |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Objek konfigurasi keepalive                                          |
| `compression`       | `false`                                    | Aktifkan kompresi pesan                                              |

Opsi khusus transpor ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`, `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan algoritma Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (mis. `'10mb'`), `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`, `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama opsi yang sebenarnya di atas.

## Berbagi anggaran permintaan di HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu limiter per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Satu kunci klien memiliki satu jendela waktu tetap (*fixed window*) di kedua transpor. Limiter juga memiliki satu jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan direset setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Batch berisi N pemanggilan memerlukan N−1 unit lagi sebelum handler pertama berjalan. Jika batch melebihi sisa kuota, permintaan masuk tetap dihitung dan tidak ada handler yang dijalankan. Membuka WebSocket serta memulai pemanggilan atau tugas masing-masing mengonsumsi satu unit. Respons untuk permintaan yang sedang berlangsung tetap dapat diselesaikan saat jendela penuh.

Kunci default adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang hanya dapat dijangkau melalui proxy tepercaya yang menimpa header penerusan pada permintaan biasa dan upgrade. Permintaan HTTP atau upgrade yang kehabisan kuota menerima `429` dan `Retry-After` dalam detik. Pada WebSocket yang sudah terhubung, pemanggil menerima error pembatasan laju (*rate-limit*) Netron. Stream yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim saat penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan jeda koneksi ulang (*reconnect backoff*) yang dibatasi. Kunci yang ada di `whitelist` opsional melewati kedua batas atas tersebut. Proses daemon yang terpisah mengelola jendela masing-masing secara independen. Otorisasi metode tetap berlaku setelah penerimaan transpor.

## Batas koneksi dan siklus hidup {#connection-limits-and-lifecycle}

`Netron` menegakkan `maxTotalConnections` (default **100**) dan `maxConnectionsPerPeer` (default **10**) melalui satu pengelola koneksi. Sapaan masuk yang tertunda juga menggunakan kapasitas. Handle peer HTTP keluar ikut dihitung; permintaan HTTP masuk menggunakan batas middleware transpornya. Konfigurasikan batas berdasarkan konkurensi puncak yang terukur sebelum memperbarui build lama di mana pengaturan ini hanya memunculkan peringatan.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer, dan total byte transpor. Slot dilepaskan saat koneksi terputus, jabat tangan (*handshake*) ditolak, dan saat shutdown, termasuk klien yang tidak pernah memulai server listener.

ID peer adalah identitas perutean, **bukan autentikasi**. Sapaan masuk tidak dapat menggantikan identitas yang sudah terhubung. Gunakan instans `Netron` terpisah untuk setiap prinsipal terautentikasi yang berjalan bersamaan; putuskan koneksi lama sebelum menggunakan kembali identitasnya pada server yang sama. ID dibatasi hingga 256 karakter tanpa spasi atau karakter kontrol. Sapaan harus muat dalam 4096 byte dan selesai dalam `connectTimeout`.

Netron menangani koneksi ulang bersama dengan jabat tangan peer. Koneksi ulang transpor mentah dinonaktifkan untuk soket yang dimilikinya, sehingga mencegah loop pemulihan yang saling bersaing. Menghentikan Netron membatalkan jabat tangan dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil jika setiap transpor server yang dikonfigurasi tersedia dan telah berjalan. Jika ada listener yang gagal, Netron menunggu factory lainnya selesai, lalu menutup semua listener dan koneksi yang telah dibuat melalui jalur pembersihan yang sama dengan `stop()`. Factory yang terlambat tidak dapat meninggalkan soket setelah startup yang gagal. Kesiapan WebSocket menunggu listener native, termasuk resolusi host dan server HTTP eksternal. Error pengikatan (*bind error*) akan menolak startup alih-alih mengembalikan adaptor yang siap. Port `0`, baik di dalam opsi maupun pada alamat `ws://host:0`, meminta sistem operasi mengalokasikan port yang bebas; nilai ini tidak pernah memilih port default protokol.
Pemanggilan `stop()` secara bersamaan akan bergabung ke siklus hidup tersebut; pemanggilan `start()` atau `connect()` yang baru ditolak selama pembersihan berlangsung. Konfigurasinya tetap tersedia untuk percobaan ulang.

Kegagalan penutupan akan dilaporkan alih-alih dianggap sebagai penghentian yang bersih. Sumber daya lain tetap dilepaskan; listener yang gagal tetap terdaftar agar `stop()` dapat mencoba ulang. `start()` tidak dapat menyatakan siap atas listener yang tersisa akibat pembersihan yang tidak tuntas. Periksa error startup awal serta error pembersihan apa pun sebelum mencoba ulang.

Koneksi RPC persisten tetap disewakan hingga terputus. Opsi ukuran pool, pembersihan koneksi menganggur, dan heartbeat pool berlaku untuk koneksi cadangan yang tidak disewakan yang dikelola langsung melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan peer persisten yang sedang menganggur. Keepalive transpor mengelola status aktifnya.

## TLS {#tls}

Transpor Netron saat ini belum menyediakan opsi TLS/`tls` bawaan. Akhiri (*terminate*) TLS di load balancer, ingress, atau reverse proxy di depan proses — HTTP dan WebSocket melewatinya dengan baik. Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transpor; kontrol aksesnya adalah izin sistem file.

## Layanan sama, banyak transpor — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah pada kode layanan. Logika dispatch sama, tumpukan middleware sama, pemetaan error sama. Transpor tidak terlihat oleh isi metode.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Metode streaming** (yang mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP, atau Unix — HTTP tidak mendukung streaming.
- **Status koneksi WS** bertahan di seluruh pemanggilan. Kredensial awal divalidasi ulang sebelum setiap pemanggilan; pencabutan akses dan perubahan peran tidak dibekukan pada saat koneksi dibuat. HTTP melakukan autentikasi per permintaan.

## Registri transpor {#the-transport-registry}

Transpor bersifat pluggable. **Setiap instans `Netron` memiliki registrinya sendiri** (`new TransportRegistry()` di dalam konstruktor), yang secara otomatis mendaftarkan `tcp`, `ws`/`websocket`, dan `unix`. Tambahkan transpor Anda sendiri dengan mengimplementasikan antarmuka transpor dan mendaftarkannya **pada instans**:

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

`registerTransportServer` melempar `NotFound` kecuali namanya didaftarkan terlebih dahulu, sehingga kedua pemanggilan tersebut harus berurutan.

Daftarkan transpor kustom pada setiap instans Netron yang melayaninya. Instans tersebut memiliki registri transpornya sendiri.

## Ketersediaan transport lintas runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instance `Netron` baru sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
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
mempertahankan kategorinya pada jalur peer, koneksi langsung, dan petunjuk per permintaan.
Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status
kegagalan HTTP sebagai kategorinya. Header permintaan, korelasi, dan trace tetap dipertahankan saat dekode.
Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang dapat dicoba ulang.

Tenggat waktu permintaan mencakup header respons sekaligus pembacaan body. Setiap
permintaan konkuren memiliki pengontrol pembatalannya sendiri; menutup koneksi
akan membatalkan semua permintaan yang tertunda. Permintaan valid yang dikirim melalui `connection.send()`
meneruskan kegagalan transport dan penolakan jarak jauh ke pemanggilnya. Timeout berarti
konfirmasi belum diterima, bukan berarti mutasi jarak jauh telah dibatalkan.

## Anti-pola {#anti-patterns}

- **Melakukan bind pada keempat transport secara default.** Setiap transport yang terbuka
  merupakan port dan permukaan serangan. Bind hanya yang Anda perlukan.
- **HTTP untuk jalur panas antar-layanan.** Biaya framing per panggilan
  mendominasi. Gunakan TCP atau WS di dalam klaster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang
  terhubung, melakukan satu panggilan, lalu terputus harus menanggung biaya penyiapan koneksi
  berulang kali. HTTP lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran
  `maxPacketSize` (dan `maxRequestSize` milik HTTP) ke batas yang benar-benar
  dibutuhkan kontrak Anda — ini melindungi dari amplifikasi memori yang tidak disengaja
  pada transport peer yang tidak tepercaya.
