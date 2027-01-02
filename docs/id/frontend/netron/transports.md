---
sidebar_position: 4
id: "id/frontend/netron/transports"
slug: "/id/docs/frontend/netron/transports"
title: "Transpor"
description: "Pilih transpor Netron, batasi masa hidup panggilan, dan pantau pemulihan koneksi."
locale: "id"
canonicalId: "frontend/netron/transports"
canonicalSha256: "04c16a36e3fcd684"
---

# Transpor {#transports}

Pilih transpor yang diekspos layanan pada URL yang Anda panggil. Gateway
dapat melayani HTTP RPC di satu path dan upgrade WebSocket di path lain.

| Klien | Digunakan untuk | Pemilihan transpor |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC yang independen terhadap framework ke satu backend | `http` secara default, atau `websocket` secara eksplisit |
| `HttpClient` | HTTP RPC dengan autentikasi atau middleware kustom | HTTP |
| `WebSocketClient` | RPC biner, tugas yang diinisiasi server, dan event sambung ulang | WebSocket |
| `createMultiBackendClient` | Beberapa backend dengan endpoint dan kebijakan terpisah | Konfigurasikan `http` atau `websocket` per backend |
| `NetronReactClient` | Kueri React, mutasi, dan langganan event | `http`, `websocket`, atau `auto` khusus React |

## HTTP {#http}

Berikan URL dasar absolut. Klien browser menambahkan `/netron/invoke` dan
mengirimkan POST JSON. `connect()` HTTP menginisialisasi klien secara lokal. Untuk memeriksa
apakah suatu layanan dapat dijangkau, panggil operasi baca yang diizinkan atau probe kesiapannya.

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

`signal` adalah state kontrol lokal, tidak pernah menjadi bagian dari payload wire. Pembatalan
menolak dengan `signal.reason`. Tenggat waktu pemanggilan dimulai **sebelum
middleware `PRE_REQUEST`** (middleware dapat memperketat `ctx.request.timeout` tetapi
tidak dapat memulai ulang atau memperpanjang waktu) dan mencakup `PRE_REQUEST`, penemuan WebSocket,
percobaan transpor, backoff, dekode isi respons, dan
middleware `POST_RESPONSE`. Respons yang header-nya tiba sebelum tenggat waktu
masih dapat mengalami timeout saat isinya sedang dibaca. Memanggil `disconnect()` pada
`HttpClient` atau menutup/memutus `WebSocketClient` membatalkan semua pemanggilan yang aktif dan
dalam antrean sehingga tidak pernah dilanjutkan melalui koneksi pengganti.
Pembatalan dan berakhirnya tenggat waktu tidak memicu percobaan ulang jaringan atau penyegaran autentikasi.
Membatalkan pemanggil tidak membatalkan operasi yang sudah diterima oleh server.

Percobaan ulang jaringan memerlukan **keduanya**, yaitu `http.retry: true` pada klien dan
`idempotent: true` pada pemanggilan. Opsi kedua adalah pernyataan pemanggil mengenai operasi tersebut,
bukan kunci idempotensi atau jaminan deduplikasi server. Jangan mengaturnya untuk
operasi tulis hanya karena koneksi yang gagal tidak mengembalikan jawaban. Gunakan ID
operasi domain dengan semantik pemutaran ulang sisi server ketika operasi tulis harus dicoba ulang.
Klien HTTP langsung tidak menyimpulkan properti ini dari nama metode.

Untuk endpoint RPC tetap, gunakan `http.redirect` pada `createClient` atau teruskan
`redirect: 'error'` langsung ke `HttpClient`.
Fetch kemudian menolak pengalihan sebelum memutar ulang permintaan di alamat lain.
Ini melindungi isi publikasi dan header kredensial kustom. Dengan beberapa
backend, atur `http.redirect` pada backend yang memerlukan kebijakan ini. Mengabaikan
opsi ini mempertahankan perilaku pengalihan Fetch default.

Hook kueri layanan meneruskan sinyal pembatalan kueri. Unmount komponen tidak
secara otomatis membatalkan mutasi: hasil sisi servernya mungkin sudah diterapkan.

### Format wire HTTP {#http-wire-format}

Transpor browser langsung mengirimkan JSON melalui POST ke `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Balasan yang berhasil berisi `id` yang sama, `success: true`, dan `data`.
Pemanggilan yang gagal berisi `success: false` dan `error` terstruktur. Titan
atau gateway hulu juga dapat menolak permintaan sebelum penerimaan RPC dengan
penolakan HTTP `429`/`503` yang tidak berkorelasi (`{ success: false, error: { code, message, details? } }`
tanpa `id`/`data`/`result`, atau `error: true` datar milik Titan tanpa
`id`/`success`/`data`/`result`), dengan mempertahankan `Retry-After` sebagai
`HttpRefusalError.retryAfterMs`. ID yang tidak cocok, envelope yang campur aduk/cacat, atau
kegagalan HTTP yang membawa keberhasilan RPC ditolak dengan `InvalidResponseError`.
Payload aplikasi tetap memerlukan skema runtime-nya sendiri; tipe pengembalian TypeScript
tidak dapat memvalidasi byte yang diterima melalui jaringan.

## WebSocket {#websocket}

Gunakan URL listener WebSocket Netron biner. Tunggu `connect()` sebelum
mengeluarkan panggilan. Metode ini menunggu jabat tangan Netron. Gunakan klien langsung untuk
event koneksi, penemuan layanan, atau handler tugas yang diinisiasi server.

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

Penemuan layanan menyelesaikan ID definisi wire suatu layanan pada server yang
terhubung. Fitur ini bersifat opsional. Aktifkan hanya untuk endpoint tepercaya. Sebagai alternatif,
berikan peta `serviceDefinitions` yang sudah diketahui. Daftarkan tugas bernama yang diinisiasi server
dengan `socket.onTask(name, handler)` saat kontrak layanan memerlukannya.
`discoverServices()` menggabungkan pencarian bersamaan dengan penemuan `invoke()` otomatis,
sementara `clearDiscoveryCache()` dan sambung ulang menghentikan pencarian yang tertunda
(balasan yang terlambat ditolak dengan `ConnectionError`). Jika pemanggilan mengalami
galat definisi usang, `WebSocketClient` menghapus `defId` yang di-cache dan
menemukan ulang + mencoba ulang secara otomatis dalam panggilan yang sama **hanya ketika `options.idempotent === true`**;
panggilan non-idempoten membatalkan validasi definisi yang di-cache dan melempar ulang galat.

`isConnected()` menjadi `true` dan `'connect'` dipancarkan hanya setelah jabat tangan Netron
selesai. Listener socket terikat secara ketat pada instance socket saat ini
sehingga callback atau balasan tugas dari socket yang dihentikan/ditutup diabaikan.

Untuk koneksi WebSocket peer-to-peer, `WebSocketPeer.connect()` mengaktifkan
`netronHandshake: true` secara default (mencakup sapaan teks atau UTF-8 biner kecil
`{ type: 'id' }` / `{ type: 'client-id' }` di dalam `connectTimeout`;
`WebSocketConnection` mentah menetapkan default `netronHandshake` ke `false`, menutup socket
yang berstatus `CLOSING` sebelum menyambung ulang, dan mencocokkan pong keep-alive secara ketat berdasarkan
`keepAlivePingId`). `WebSocketPeer` mengirimkan `set`, `get`, `call`,
`query_interface`, dan `invalidate_cache` dalam format wire array posisional Titan,
mendelegasikan tugas `subscribe`/`unsubscribe`/`emit` masuk ke
`RemoteSubscriptions` bersama, serta mengeluarkan baik cache definisi maupun entri/alias
layanan penemuan pada `invalidateDefinitionCache(pattern)` atau saat terputus.

### Perilaku sambung ulang {#reconnect-behaviour}

Sambung ulang otomatis diaktifkan secara default. Interval percobaan ulang dasar adalah 1.000 ms
dan batas percobaan default-nya adalah `Infinity`. Percobaan ulang biasa menggunakan backoff
eksponensial dengan jitter, dibatasi hingga 30 detik dengan basis default. Mulai ulang server
yang diumumkan oleh kode penutupan 1012 mendapatkan jeda awal ber-jitter selama 1–3 detik.
Event `reconnecting` mengekspos jeda yang sebenarnya. Menghabiskan batas yang terhingga
mengatur status menjadi `failed` dan memancarkan `reconnect-failed`. `disconnect()` eksplisit
mengakhiri loop sambung ulang.

Socket yang tertutup menolak pemanggilan yang tertunda. Untuk operasi tulis yang terganggu,
periksa hasil yang tercatat sebelum mengirimkannya lagi. Untuk event, pengelola
langganan React mendaftarkan ulang nama yang dilanggani setelah sambung ulang. Pulihkan
event yang terlewat selama gangguan menggunakan kursor layanan atau snapshot baru.

Kelas klien langsung juga dapat diimpor secara terpisah dari
`@omnitron-dev/netron-browser/client/http` dan
`@omnitron-dev/netron-browser/client/websocket`.

### Pemilihan leader WebSocket multi-tab {#multi-tab-leader-election}

Untuk mempertahankan satu WebSocket bersama per profil browser di beberapa tab yang terbuka, gunakan
`createLeaderElection` dari `@omnitron-dev/netron-browser` (didukung oleh
`createWebLocksAdapter` dan `createBroadcastChannelAdapter`, atau adaptor
`ILeaderLock` / `ILeaderChannel` yang dapat disuntikkan dalam pengujian; melempar
`LeaderElectionUnavailableError` ketika Web Locks maupun BroadcastChannel tidak
tersedia kecuali Anda memilih `fallback: 'single-tab'`, yang berjalan dalam
`mode: 'single-tab'` dengan pengiriman mandiri microtask lokal):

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

Handle tersebut mengekspos `mode` (`'coordinated' | 'single-tab'`) dan `leaderStatus`
(`LeaderStatus`: `'unknown' | 'alive' | 'stale'`), menggunakan saluran kontrol
heartbeat terpisah sehingga pemeriksaan keaktifan tidak pernah mengambil alih kepemilikan Web Lock. Pada `pagehide` atau
`freeze` dokumen, tab melepaskan Web Lock-nya (membatalkan setiap
`ILeaderLock.acquire(..., signal)` yang ada dalam antrean), menjeda `broadcast`/pengiriman saat tersembunyi
atau dibekukan, dan bergabung kembali pada `pageshow`/`resume`. Saat tab leader ditutup atau
memanggil `dispose()`, browser melepaskan Web Lock dan mempromosikan tab
berikutnya yang menunggu secara otomatis.

## Pemilihan transpor React {#react-transport-selection}

Gunakan `transport: 'http'` untuk API khusus HTTP, termasuk aplikasi React
di balik gateway HTTP. Gunakan `'websocket'` untuk layanan khusus WebSocket.

`NetronReactClient` memiliki nilai default `'auto'`. Tanpa `window` browser, klien ini memilih
HTTP. Di browser, klien ini membuka WebSocket terlebih dahulu, menunggu jabat tangan, lalu
menginisialisasi HTTP dengan URL yang dikonfigurasi sama. Panggilan lebih memilih WebSocket yang
terhubung dan dapat menggunakan klien HTTP yang telah diinisialisasi saat socket mati.
Jika koneksi WebSocket awal gagal, `connect()` menolak sebelum inisialisasi HTTP.
Untuk mode ini, berikan URL dasar HTTP(S) absolut yang melayani
baik upgrade WebSocket maupun path HTTP RPC. Untuk endpoint yang terpisah,
konfigurasikan setiap backend secara eksplisit.

## Status koneksi dan metrik {#connection-state-and-metrics}

Klien browser langsung mengekspos `getState()` dan `getMetrics()`.
Status koneksi adalah `disconnected`, `connecting`, `connected`,
`reconnecting`, dan `failed`. Komponen React di dalam `NetronProvider`
dapat membaca `state`, `error`, dan `reconnect` dari `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Penghitung ini milik klien ini. `avgLatency` bersifat opsional dan diukur
dalam milidetik. Gunakan cache kueri atau [antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
saat pembacaan individual memerlukan caching atau deduplikasi.

## Lihat juga {#see-also}

- [Klien HTTP dan WebSocket](./browser.md)
- [Autentikasi dan transpor cookie](./auth.md)
- [Langganan React](./react.md)
- [Perutean multi-backend](./multi-backend.md)
