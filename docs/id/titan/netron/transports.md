---
sidebar_position: 2
id: "id/titan/netron/transports"
slug: "/id/docs/titan/netron/transports"
title: "Transpor"
description: "HTTP, WebSocket, TCP, Unix — cara memilih dan mengonfigurasinya."
locale: "id"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# Transpor {#transports}

Transpor adalah protokol kabel (wire protocol) yang digunakan oleh Netron. Empat transpor tersedia secara bawaan;
masing-masing bersifat opt-in. Kelas `@Service` yang sama dapat diakses melalui
transpor mana pun yang Anda bind, dengan konvensi pemanggilan yang sama dan tumpukan
middleware yang sama.

## Keempat transpor {#the-four-transports}

| Transpor   | Paling cocok untuk                                           | Latensi       | Throughput    | Streaming |
| ---------- | ------------------------------------------------------------ | ------------- | ------------- | --------- |
| HTTP       | Browser, integrasi REST, lingkungan reverse-proxy            | Sedang        | Rendah–sedang | Tidak     |
| WebSocket  | Langganan browser, sesi klien persisten                      | Rendah        | Tinggi        | Ya        |
| TCP        | Antar-layanan di dalam klaster                               | Paling rendah | Paling tinggi | Ya        |
| Unix       | Sidecar, CLI ↔ daemon, IPC lokal ber-overhead rendah         | Paling rendah | Paling tinggi | Ya        |

## Mengonfigurasi transpor {#configuring-transports}

Daftarkan transpor pada instance `Netron` aplikasi **sebelum
startup**. `registerTransportServer` menyimpan konfigurasi server;
`app.start()` memulai listener yang terdaftar:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` menerima kunci
transpor, label server, dan objek `options` (`{ host?, port?, path?, … }`).
Hanya transpor yang Anda jalankan yang akan di-bind. Layanan yang dipublikasikan tanpa pembatasan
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
Menghilangkan `transports` tidak menambahkan pembatasan; `[]` menolak semua transpor jarak jauh.
`ws` dinormalisasi menjadi `websocket`. Transpor kustom menggunakan `name` dari
implementasinya, bukan label listener. Deklarasi yang tidak valid akan gagal saat publikasi.
Pembatasan tidak memulai listener atau menggantikan autentikasi dan izin.

Server menentukan transpor ingress. Header permintaan atau argumen RPC
tidak dapat memilih identitas transpor lain. Pemanggilan dan batch HTTP, pemanggilan
metode persisten, serta operasi properti semuanya menerapkan batas yang sama. Discovery,
OpenAPI, dan antarmuka layanan bersarang yang dikembalikan menampilkan permukaan yang sesuai;
memanggil nama layanan atau ID definisi yang diketahui tidak akan melewatinya. Pemanggilan
tepercaya di dalam proses tetap menjadi operasi lokal.

Jika discovery antarmuka ditolak oleh pembatasan transpor, klien menerima
respons layanan-tidak-ditemukan (service-not-found) yang sama seperti untuk layanan yang tidak dikenal. Server mencatat
peringatan berisi layanan yang diminta, ID peer, dan transpor ingress yang sebenarnya, sehingga
operator dapat membedakan rute yang ditolak dari publikasi yang tidak ada tanpa
mengungkap layanan privat kepada pemanggil.

Definisi yang diteruskan (forwarded) membawa pembatasan transpor opsional. Gateway tidak dapat
memperluasnya; definisi dari publisher lama tanpa bidang ini tetap
tidak dibatasi oleh transpor. Penerusan jarak jauh juga memerlukan
[ACL gateway](./authentication.md#forwarding-through-a-gateway) eksplisit.

## Kapan memilih yang mana {#when-to-choose-what}

### HTTP {#http}

Pilih HTTP ketika:

- Browser memanggil layanan Anda secara langsung. (Gunakan WebSocket hanya jika Anda
  memerlukan streaming atau sesi berumur panjang.)
- Reverse proxy berada di antara klien dan server (NGINX, Cloud Load
  Balancer, K8s Ingress). HTTP/1.1 melewatinya tanpa konfigurasi
  khusus.
- Anda menginginkan endpoint yang dapat di-debug dengan curl.

Biaya: overhead framing HTTP per pemanggilan (~50–200 µs). Dapat diabaikan untuk
lalu lintas yang digerakkan manusia; signifikan untuk jalur kritis (hot path) antar-layanan.

### WebSocket {#websocket}

Pilih WebSocket ketika:

- Anda memerlukan server-push (langganan, event berumur panjang).
- Anda memerlukan sesi persisten (pengaturan autentikasi sekali per koneksi,
  digunakan kembali di banyak pemanggilan).
- Anda menginginkan overhead per pemanggilan yang rendah dari browser.

Biaya: state koneksi di server. WebSocket bersifat stateful;
batas koneksi per pod berlaku.

### TCP {#tcp}

Pilih TCP ketika:

- Server-ke-server di dalam klaster, di balik jaringan privat.
- Anda memerlukan latensi serendah mungkin.
- Anda tidak memerlukan reverse proxy (TCP tidak melewati sebagian besar proxy
  khusus HTTP).

Biaya: satu koneksi TCP persisten per pasangan peer. Pemanggilan RPC di-multiplex pada
koneksi tersebut; connection pool tambahan tidak diperlukan.

### Soket Unix {#unix-sockets}

Pilih Unix ketika:

- Dua proses pada host yang sama perlu berkomunikasi (pola sidecar,
  CLI ↔ daemon).
- Anda menginginkan kontrol akses tingkat OS melalui izin sistem file.
- Anda menginginkan nol overhead TCP/TLS.

Batasan: hanya pada host yang sama. Omnitron CLI menggunakan soket Unix untuk
berkomunikasi dengan supervisor lokal.

## Opsi transpor — umum {#transport-options--common}

Semua transpor mewarisi basis `TransportOptions` bersama
(`netron/transport/types.ts`). Bidang yang paling sering digunakan:

| Opsi                | Default                                    | Efek                                                                    |
| ------------------- | ------------------------------------------ | ----------------------------------------------------------------------- |
| `port` / `path`     | —                                          | Tempat mendengarkan (diatur melalui `options` server)                   |
| `host`              | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP) | Antarmuka untuk di-bind                                                 |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | Batas keras pada paket masuk, diperiksa sebelum decode                  |
| `connectTimeout`    | `10_000`                                   | Tenggat waktu pembentukan transpor dan salam peer, pada klien dan server |
| `requestTimeout`    | `5_000`                                    | Batas waktu per permintaan                                              |
| `streamTimeout`     | `30_000`                                   | Batas waktu stream menganggur                                           |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Objek konfigurasi keepalive                                             |
| `compression`       | `false`                                    | Aktifkan kompresi pesan                                                 |

Opsi khusus transpor ditambahkan di atasnya:

- **WebSocket** — `maxPayload`, `perMessageDeflate`, `handshakeTimeout`,
  `protocols`, `pathPrefix`.
- **TCP** — `noDelay` (nonaktifkan Nagle), `keepAliveDelay`, `allowHalfOpen`.
- **HTTP** — `cors`, `maxRequestSize` (mis. `'10mb'`),
  `keepAliveTimeout`, `customRoutes`, `maxAsyncGeneratorItems`,
  `pathPrefix`.

**Tidak ada** opsi terpadu `maxPayloadBytes` / `keepAliveMs` /
`connectionTimeoutMs` — nama-nama tersebut tidak ada; gunakan nama
yang sebenarnya di atas.

## Berbagi anggaran permintaan antara HTTP dan WebSocket {#share-a-request-budget-across-http-and-websocket}

Buat satu limiter per proses dan teruskan objek yang sama ke listener yang melayani klien yang sama. Kunci klien memiliki satu jendela tetap (fixed window) di kedua transpor. Limiter juga memiliki jendela tetap untuk semua klien. Setiap jendela dimulai pada permintaan pertama yang diterima dan direset setelah `windowMs`.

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

HTTP mencadangkan satu unit sebelum membaca body. Satu batch berisi N pemanggilan memerlukan N−1 unit lagi sebelum handler pertama dijalankan. Jika batch melebihi sisa kuota, permintaan ingress tetap dihitung dan tidak ada handler yang dijalankan. Membuka WebSocket dan memulai pemanggilan atau tugas masing-masing mengonsumsi satu unit. Respons terhadap permintaan yang sudah berjalan dapat diselesaikan ketika jendela penuh.

Kunci default adalah alamat soket jarak jauh. Aktifkan `trustProxy` hanya pada listener yang dapat dijangkau secara eksklusif melalui proxy tepercaya yang menimpa header penerusan (forwarding headers) pada permintaan biasa dan upgrade. Permintaan HTTP atau upgrade yang kehabisan kuota menerima `429` dan `Retry-After` dalam detik. Pada WebSocket yang sudah terhubung, pemanggil menerima error batas laju (rate-limit) Netron. Stream yang tidak dapat mengirimkan frame berikutnya, atau peer yang terus mengirim sementara penolakannya masih tertunda, akan ditutup dengan kode WebSocket 1013. Tangani penutupan tersebut dengan backoff koneksi ulang yang dibatasi. Kunci pada `whitelist` opsional melewati kedua batas tersebut. Proses daemon yang terpisah memelihara jendela yang independen. Otorisasi metode tetap berlaku setelah penerimaan transpor.

## Batas koneksi dan siklus hidup {#connection-limits-and-lifecycle}

`Netron` memberlakukan `maxTotalConnections` (default **100**) dan
`maxConnectionsPerPeer` (default **10**) melalui satu pengelola koneksi. Salam masuk (incoming greetings)
yang tertunda menempati kapasitas. Handle peer HTTP keluar juga dihitung;
permintaan HTTP masuk menggunakan batas middleware transpornya. Konfigurasikan batas
berdasarkan konkurensi puncak yang terukur sebelum memperbarui build lama yang sebelumnya
hanya mengeluarkan peringatan untuk pengaturan ini.

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` melaporkan koneksi aktual, jumlah per peer,
dan total byte transpor. Slot dilepaskan saat pemutusan koneksi, handshake yang ditolak,
dan shutdown, termasuk klien yang tidak pernah memulai server listener.

ID peer adalah identitas perutean, **bukan autentikasi**. Salam masuk tidak dapat
menggantikan identitas yang sudah terhubung. Gunakan instance `Netron` terpisah untuk setiap
prinsipal terautentikasi yang bersamaan; putuskan koneksi lama sebelum menggunakan kembali
identitasnya pada server yang sama. ID dibatasi hingga 256 karakter tanpa
spasi atau karakter kontrol. Salam harus muat dalam 4096 byte dan selesai dalam
`connectTimeout`.

Netron mengelola koneksi ulang (reconnect) bersama dengan handshake peer. Koneksi ulang transpor mentah
dinonaktifkan untuk soket yang dimilikinya, guna mencegah loop pemulihan yang saling bersaing. Menghentikan
Netron membatalkan handshake dan koneksi ulang yang tertunda; hasil yang terlambat akan ditutup.

Startup hanya berhasil apabila setiap transpor server yang dikonfigurasi tersedia dan telah
dimulai. Jika ada listener yang gagal, Netron menunggu factory lainnya selesai,
lalu menutup semua listener dan koneksi yang telah dibuat melalui jalur pembersihan yang sama
dengan `stop()`. Factory yang terlambat tidak dapat meninggalkan soket di balik startup yang gagal.
Kesiapan WebSocket menunggu listener asli, termasuk resolusi host dan
server HTTP eksternal. Error bind akan menolak startup alih-alih mengembalikan adapter
yang siap. Port `0`, dalam opsi atau alamat `ws://host:0`, meminta port kosong
dari OS; port ini tidak pernah memilih port default protokol.
`stop()` yang bersamaan bergabung ke siklus hidup tersebut; `start()` atau `connect()` baru ditolak
saat pembersihan sedang berjalan. Konfigurasi tetap tersedia untuk percobaan ulang.

Kegagalan penutupan dilaporkan, bukan dianggap sebagai penghentian yang bersih. Sumber daya lain
tetap dilepaskan; listener yang gagal tetap terdaftar agar `stop()` dapat mencoba lagi.
`start()` tidak dapat mengklaim kesiapan atas listener yang ditinggalkan oleh pembersihan yang tidak lengkap.
Periksa error startup asli dan setiap error pembersihan sebelum mencoba lagi.

Koneksi RPC persisten tetap disewa (leased) hingga koneksi terputus. Ukuran pool, pembersihan menganggur,
dan opsi heartbeat pool berlaku untuk koneksi cadangan yang tidak disewa yang dikelola langsung
melalui `connectionManager`; opsi tersebut tidak membuat soket RPC tambahan maupun mengeluarkan
peer persisten yang sedang menganggur. Keepalive transpor mengelola keaktifannya.

## TLS {#tls}

Transpor Netron saat ini tidak mengekspos opsi TLS/`tls`
bawaan. Terminasi TLS di load balancer, ingress, atau reverse proxy
di depan proses — HTTP dan WebSocket melewatinya dengan mulus.
Untuk TCP antar-host, jalankan melalui jaringan privat atau tunnel.

Soket Unix tidak memerlukan enkripsi transpor; kontrol aksesnya adalah
izin sistem file.

## Layanan yang sama, beberapa transpor — apa yang berubah? {#same-service-multiple-transports--what-changes}

Tidak ada yang berubah di kode layanan. Logika dispatch sama, tumpukan middleware
sama, pemetaan error sama. Transpor tidak terlihat oleh isi
metode.

Beberapa perbedaan di sisi klien:

- **Browser** hanya dapat menggunakan HTTP dan WebSocket.
- **Metode streaming** (mengembalikan `AsyncIterable<T>`) memerlukan WS, TCP,
  atau Unix — HTTP tidak dapat melakukan streaming.
- **State koneksi WS** bertahan di seluruh pemanggilan. Kredensial awal
  divalidasi ulang sebelum setiap pemanggilan; pencabutan dan perubahan peran tidak dibekukan
  pada saat koneksi. HTTP mengautentikasi per permintaan.

## Registri transpor {#the-transport-registry}

Transpor bersifat pluggable. **Setiap instance `Netron` memiliki registrinya
sendiri** (`new TransportRegistry()` di konstruktor), yang
mendaftarkan `tcp`, `ws`/`websocket`, dan `unix` secara otomatis. Tambahkan transpor Anda sendiri dengan
mengimplementasikan antarmuka transpor dan mendaftarkannya **pada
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
didaftarkan terlebih dahulu, sehingga kedua pemanggilan tersebut harus berurutan.

Daftarkan transpor kustom pada setiap instance Netron yang melayaninya. Instance tersebut memiliki registri transpornya sendiri.

## Ketersediaan transport lintas-runtime {#cross-runtime-transport-availability}

| Runtime | HTTP | WebSocket | TCP | Unix |
| ------- | ---- | --------- | --- | ---- |
| Node    | ✓    | ✓         | ✓   | ✓    |
| Bun     | ✓    | ✓         | ✓   | ✓    |
| Deno    | ✓    | ✓         | ✓   | ✓    |
| Browser | ✓    | ✓         | —   | —    |

Instans `Netron` yang baru dibuat sudah memiliki `tcp`, `ws`/`websocket`, dan `unix`.
**HTTP tidak pernah didaftarkan secara otomatis** — daftarkan pada instans tersebut sebelum
memulai server HTTP:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

Untuk browser, gunakan [klien browser Netron](../../frontend/netron/browser.md).

## Kegagalan HTTP dan tenggat waktu {#http-failures-and-deadlines}

Titan dan klien browser mendekode error HTTP melalui kontrak
`netron-protocol` yang sama. Kode numerik, string desimal, dan kode simbolik bersama
mempertahankan kategorinya pada jalur peer, koneksi langsung, dan petunjuk per-permintaan.
Simbol aplikasi yang tidak dikenal tetap berada di `details.errorCode`, dengan status
kegagalan HTTP sebagai kategorinya. Header permintaan, korelasi, dan trace tetap bertahan setelah proses dekode.
Penolakan 401/403 tidak boleh berubah menjadi error internal atau gangguan yang dapat dicoba ulang.

Tenggat waktu permintaan mencakup header respons sekaligus konsumsi body. Setiap
permintaan konkuren memiliki pengendali pembatalannya sendiri; menutup koneksi
akan membatalkan setiap permintaan yang masih tertunda. Permintaan valid yang dikirim melalui `connection.send()`
meneruskan kegagalan transport dan penolakan jarak jauh ke pemanggilnya. Timeout berarti
konfirmasi tidak diterima, bukan berarti mutasi jarak jauh dibatalkan.

## Anti-pola {#anti-patterns}

- **Melakukan binding keempat transport secara default.** Setiap transport yang terbuka
  adalah sebuah port dan permukaan serangan. Lakukan binding hanya pada yang dibutuhkan.
- **HTTP untuk hot path antar-layanan.** Biaya framing per panggilan
  mendominasi. Gunakan TCP atau WS di dalam kluster.
- **WebSocket untuk klien berumur pendek.** Klien berumur pendek yang
  terhubung, melakukan satu panggilan, lalu terputus harus membayar biaya penyiapan
  koneksi berulang kali. HTTP lebih sederhana.
- **Membiarkan batas atas paket pada nilai default 16 MiB.** Sesuaikan ukuran
  `maxPacketSize` (dan `maxRequestSize` milik HTTP) menjadi seperlunya sesuai kebutuhan
  kontrak Anda — ini melindungi dari amplifikasi memori yang tidak disengaja
  pada transport peer yang tidak tepercaya.
