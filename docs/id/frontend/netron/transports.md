---
sidebar_position: 4
id: "id/frontend/netron/transports"
slug: "/id/docs/frontend/netron/transports"
title: "Transpor"
description: "Pilih transpor Netron, batasi masa hidup panggilan, dan pantau pemulihan koneksi."
locale: "id"
canonicalId: "frontend/netron/transports"
canonicalSha256: "4ff3413f5424bbb7"
---

# Transpor {#transports}

Pilih transpor yang diekspos oleh layanan pada URL yang Anda panggil. Sebuah gateway
dapat melayani RPC HTTP pada satu jalur dan upgrade WebSocket pada jalur lain.

| Klien | Kegunaan | Pemilihan transpor |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC yang independen dari framework ke satu backend | `http` secara default, atau `websocket` secara eksplisit |
| `HttpClient` | RPC HTTP dengan autentikasi atau middleware kustom | HTTP |
| `WebSocketClient` | RPC biner, tugas yang diinisiasi server, dan event koneksi ulang | WebSocket |
| `createMultiBackendClient` | Beberapa backend dengan endpoint dan kebijakan terpisah | Konfigurasikan `http` atau `websocket` per backend |
| `NetronReactClient` | Query React, mutasi, dan langganan event | `http`, `websocket`, atau `auto` khusus React |

## HTTP {#http}

Berikan base URL absolut. Klien browser menambahkan `/netron/invoke` dan
mengirimkan JSON POST. `connect()` HTTP menginisialisasi klien secara lokal.
Untuk memeriksa apakah layanan dapat dijangkau, panggil operasi baca yang
diizinkan atau probe kesiapannya.

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  timeout: 10_000,
  headers: { 'X-Client': 'web/1.0' },
  http: { retry: true, maxRetries: 3, redirect: 'error' },
});
await client.connect();
```

### Masa hidup pemanggilan dan pemutaran ulang {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` adalah status kontrol lokal, bukan bagian dari payload wire. Pembatalan
akan menolak dengan `signal.reason`. Tenggat waktu pemanggilan dimulai **sebelum
middleware `PRE_REQUEST`** (middleware dapat memperketat `ctx.request.timeout`,
tetapi tidak dapat memulai ulang atau memperpanjang penghitung waktu) dan mencakup
`PRE_REQUEST`, penemuan WebSocket, percobaan transpor, backoff, dekode isi respons,
serta middleware `POST_RESPONSE`. Respons yang header-nya tiba sebelum tenggat
waktu tetap dapat mengalami timeout saat isi responsnya sedang dibaca. Memanggil
`disconnect()` pada `HttpClient` atau menutup/memutuskan `WebSocketClient` akan
membatalkan semua pemanggilan yang aktif dan yang ada dalam antrean sehingga
tidak pernah dilanjutkan melalui koneksi pengganti. Pembatalan dan habisnya
tenggat waktu tidak memicu percobaan ulang jaringan atau penyegaran autentikasi.
Membatalkan pemanggil tidak menggulung balik operasi yang sudah diterima oleh server.

Percobaan ulang jaringan memerlukan **keduanya**: `http.retry: true` pada klien
dan `idempotent: true` pada pemanggilan. Opsi kedua adalah pernyataan pemanggil
mengenai operasi tersebut, bukan kunci idempotensi atau jaminan deduplikasi server.
Jangan mengaturnya untuk operasi tulis hanya karena koneksi yang gagal tidak
mengembalikan jawaban. Gunakan ID operasi domain dengan semantik replay sisi
server saat operasi tulis harus dicoba ulang. Klien HTTP langsung tidak
menyimpulkan properti ini dari nama metode.

Untuk endpoint RPC tetap, gunakan `http.redirect` pada `createClient` atau
teruskan `redirect: 'error'` langsung ke `HttpClient`. Fetch kemudian akan
menolak pengalihan sebelum memutar ulang permintaan di alamat lain. Hal ini
melindungi isi publikasi dan header kredensial kustom. Dengan beberapa backend,
atur `http.redirect` pada backend yang membutuhkan kebijakan ini. Mengabaikan
opsi ini akan mempertahankan perilaku pengalihan Fetch default.

Hook query layanan meneruskan sinyal pembatalan query. Unmount komponen tidak
secara otomatis membatalkan mutasi: hasil di sisi server mungkin sudah di-commit.

### Format wire HTTP {#http-wire-format}

Transpor browser langsung mengirimkan JSON POST ke `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Balasan yang berhasil berisi `id` yang sama, `success: true`, dan `data`.
Pemanggilan yang gagal berisi `success: false` dan `error` terstruktur. Titan
atau gateway upstream juga dapat menolak permintaan sebelum admisi RPC dengan
penolakan HTTP `429`/`503` yang tidak berkorelasi (`{ success: false, error: { code, message, details? } }`
tanpa `id`/`data`/`result`, atau format datar Titan `error: true` tanpa
`id`/`success`/`data`/`result`), dengan mempertahankan `Retry-After` sebagai
`HttpRefusalError.retryAfterMs`. ID yang tidak cocok, amplop campuran/cacat,
atau kegagalan HTTP yang membawa keberhasilan RPC akan ditolak dengan
`InvalidResponseError`. Payload aplikasi tetap memerlukan skema runtime-nya
sendiri; tipe return TypeScript tidak dapat memvalidasi byte yang diterima
melalui jaringan.

## WebSocket {#websocket}

Gunakan URL dari listener WebSocket Netron biner. Tunggu (`await`) `connect()`
sebelum melakukan panggilan. Pemanggilan ini menunggu handshake Netron selesai.
Gunakan klien langsung untuk event koneksi, penemuan layanan, atau handler
tugas yang diinisiasi server.

```typescript
import { WebSocketClient } from '@omnitron-dev/netron-browser';

const socket = new WebSocketClient({
  url: 'wss://api.example.com/rpc',
  enableServiceDiscovery: true,
  reconnect: true,
  reconnectInterval: 1_000,
  maxReconnectAttempts: 12,
});

socket.on('reconnecting', ({ attempt, delay, announced }) => {
  console.info(announced ? 'Server restarting' : 'Connection lost', { attempt, delay });
});
await socket.connect();
try {
  const items = await socket.invoke('Catalog@1.0.0', 'list', []);
  console.info(items);
} finally {
  await socket.disconnect();
}
```

Penemuan layanan menyelesaikan ID definisi wire layanan pada server yang terhubung.
Fitur ini bersifat opt-in. Aktifkan hanya untuk endpoint yang tepercaya. Sebagai
alternatif, sediakan peta `serviceDefinitions` yang sudah diketahui. Daftarkan
tugas bernama yang diinisiasi server dengan `socket.onTask(name, handler)`
apabila kontrak layanan memerlukannya. `discoverServices()` menggabungkan
pencarian bersamaan dengan penemuan `invoke()` otomatis, sementara
`clearDiscoveredDefinitions()` dan koneksi ulang menghentikan pencarian yang
tertunda (balasan yang terlambat ditolak dengan `ConnectionError`). Jika suatu
pemanggilan mengalami error definisi kedaluwarsa, `WebSocketClient` menghapus
`defId` yang di-cache dan melakukan penemuan ulang otomatis + percobaan ulang
dalam panggilan yang sama **hanya ketika `options.idempotent === true`**;
panggilan non-idempoten akan membatalkan validasi definisi yang di-cache dan
melempar ulang error tersebut.

`isConnected()` menjadi `true` dan `'connect'` dipancarkan hanya setelah
handshake Netron selesai. Listener soket terikat secara ketat pada instance
soket saat ini sehingga callback atau balasan tugas dari soket yang sudah
pensiun/tertutup akan diabaikan.

Untuk koneksi WebSocket peer-to-peer, `WebSocketPeer.connect()` mengaktifkan
`netronHandshake: true` secara default (mencakup sapaan teks atau biner UTF-8
kecil `{ type: 'id' }` / `{ type: 'client-id' }` di dalam `connectTimeout`;
`WebSocketConnection` mentah mengatur default `netronHandshake` ke `false`,
menutup soket `CLOSING` apa pun sebelum menyambung ulang, dan mencocokkan pong
keep-alive secara ketat berdasarkan `keepAlivePingId`). `WebSocketPeer`
mengirimkan `set`, `get`, `call`, `query_interface`, dan `invalidate_cache`
dalam format wire array posisional Titan, mendelegasikan tugas
`subscribe`/`unsubscribe`/`emit` masuk ke `RemoteSubscriptions` bersama, serta
menghapus cache definisi maupun entri/alias layanan penemuan saat
`invalidateDefinitionCache(pattern)` atau pemutusan koneksi.

### Perilaku koneksi ulang {#reconnect-behaviour}

Koneksi ulang otomatis aktif secara default. Interval percobaan ulang dasar
adalah 1.000 ms dan batas percobaan default adalah `Infinity`. Percobaan ulang
biasa menggunakan exponential backoff dengan jitter, dibatasi maksimal 30 detik
dengan basis default. Mulai ulang server yang diumumkan dengan kode penutupan
1012 mendapat jeda awal ber-jitter sebesar 1–3 detik. Event `reconnecting`
mengekspos jeda yang sebenarnya. Menghabiskan batas percobaan yang terbatas
akan mengatur status menjadi `failed` dan memancarkan `reconnect-failed`.
Pemanggilan `disconnect()` secara eksplisit mengakhiri loop koneksi ulang.

Soket yang tertutup menolak pemanggilan yang tertunda. Untuk operasi tulis yang
terputus, periksa hasil yang tercatat sebelum mengirimkannya lagi. Untuk event,
pengelola langganan React mendaftarkan ulang nama-nama yang dilanggani setelah
koneksi ulang. Pulihkan event yang terlewat selama gangguan menggunakan kursor
layanan atau snapshot baru.

Kelas klien langsung juga dapat diimpor secara terpisah dari
`@omnitron-dev/netron-browser/client/http` dan
`@omnitron-dev/netron-browser/client/websocket`.

### Pemilihan leader WebSocket multi-tab {#multi-tab-leader-election}

Untuk mempertahankan satu WebSocket bersama per profil browser di beberapa tab
yang terbuka, gunakan `createLeaderElection` dari `@omnitron-dev/netron-browser`
(didukung oleh `createWebLocksAdapter` dan `createBroadcastChannelAdapter`, atau
adapter `ILeaderLock` / `ILeaderChannel` yang dapat diinjeksi dalam pengujian;
melempar `LeaderElectionUnavailableError` apabila baik Web Locks maupun
BroadcastChannel tidak tersedia, kecuali Anda memilih `fallback: 'single-tab'`,
yang berjalan dalam `mode: 'single-tab'` dengan pengiriman mandiri microtask
lokal):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
    heartbeatIntervalMs: 5_000, // default 5000 ms; pass `heartbeatChannel` when supplying a custom `channel`
    fallback: 'single-tab',
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onLeaderStatusChange((status) => {
    console.debug('leader liveness:', status); // 'unknown' | 'alive' | 'stale' (after 3 missed intervals)
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Handle mengekspos `mode` (`'coordinated' | 'single-tab'`) dan `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), menggunakan saluran kontrol
heartbeat terpisah sehingga pemeriksaan keaktifan tidak pernah mengambil alih
kepemilikan Web Lock. Pada `pagehide` atau `freeze` dokumen, tab melepaskan
Web Lock-nya (membatalkan `ILeaderLock.acquire(..., signal)` yang ada dalam
antrean), menjeda `broadcast`/pengiriman saat tersembunyi atau dibekukan, dan
bergabung kembali pada `pageshow`/`resume`. Ketika tab leader ditutup atau
memanggil `dispose()`, browser melepaskan Web Lock dan mempromosikan tab
berikutnya yang menunggu secara otomatis.

## Pemilihan transpor React {#react-transport-selection}

Gunakan `transport: 'http'` untuk API khusus HTTP, termasuk aplikasi React di
belakang gateway HTTP. Gunakan `'websocket'` untuk layanan khusus WebSocket.

`NetronReactClient` menggunakan `'auto'` secara default. Tanpa `window` browser,
klien ini memilih HTTP. Di browser, klien ini membuka WebSocket terlebih dahulu,
menunggu handshake, lalu menginisialisasi HTTP dengan URL terkonfigurasi yang
sama. Panggilan lebih memilih WebSocket yang terhubung dan dapat menggunakan
klien HTTP yang telah diinisialisasi saat soket sedang terputus. Jika koneksi
WebSocket awal gagal, `connect()` akan menolak sebelum inisialisasi HTTP. Untuk
mode ini, berikan base HTTP(S) absolut yang melayani baik upgrade WebSocket
maupun jalur RPC HTTP. Untuk endpoint yang terpisah, konfigurasikan setiap
backend secara eksplisit.

## Status koneksi dan metrik {#connection-state-and-metrics}

Klien browser langsung mengekspos `getState()` dan `getMetrics()`. Status
koneksi meliputi `disconnected`, `connecting`, `connected`, `reconnecting`,
dan `failed`. Komponen React di dalam `NetronProvider` dapat membaca `state`,
`error`, dan `reconnect` dari `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Penghitung ini milik klien ini. `avgLatency` bersifat opsional dan diukur dalam
milidetik. Gunakan cache query atau [antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
apabila operasi baca individual memerlukan caching atau deduplikasi.

## Lihat juga {#see-also}

- [Klien HTTP dan WebSocket](./browser.md)
- [Autentikasi dan transpor cookie](./auth.md)
- [Langganan React](./react.md)
- [Perutean multi-backend](./multi-backend.md)
