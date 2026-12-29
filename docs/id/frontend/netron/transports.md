---
sidebar_position: 4
id: "id/frontend/netron/transports"
slug: "/id/docs/frontend/netron/transports"
title: "Transpor"
description: "Pilih transpor Netron, batasi masa hidup panggilan, dan pantau pemulihan koneksi."
locale: "id"
canonicalId: "frontend/netron/transports"
canonicalSha256: "31abc4a471d5b770"
---

# Transpor {#transports}

Pilih transpor yang diekspos oleh layanan pada URL yang Anda panggil. Sebuah
gateway dapat melayani HTTP RPC di satu path dan peningkatan WebSocket di path lain.

| Klien | Kegunaan | Pemilihan transpor |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independen-kerangka kerja ke satu backend | `http` secara default, atau `websocket` secara eksplisit |
| `HttpClient` | HTTP RPC dengan autentikasi atau middleware kustom | HTTP |
| `WebSocketClient` | RPC biner, tugas yang diinisiasi server, dan event koneksi ulang | WebSocket |
| `createMultiBackendClient` | Beberapa backend dengan endpoint dan kebijakan terpisah | Konfigurasikan `http` atau `websocket` per backend |
| `NetronReactClient` | Query React, mutasi, dan langganan event | `http`, `websocket`, atau `auto` khusus React |

## HTTP {#http}

Berikan URL dasar absolut. Klien browser akan menambahkan `/netron/invoke` dan
mengirim permintaan POST JSON. `connect()` HTTP menginisialisasi klien secara lokal. Untuk memeriksa
apakah layanan dapat dijangkau, panggil operasi baca yang diizinkan atau probe kesiapannya.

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

`signal` adalah state kontrol lokal, dan tidak pernah menjadi bagian dari payload wire. Pembatalan
akan melakukan reject dengan `signal.reason`. Tenggat waktu pemanggilan dimulai **sebelum
middleware `PRE_REQUEST`** (middleware dapat memperketat `ctx.request.timeout` tetapi
tidak dapat memulai ulang atau memperpanjang waktu) dan mencakup `PRE_REQUEST`, penemuan
WebSocket, percobaan transpor, backoff, dekode body respons, dan
middleware `POST_RESPONSE`. Respons yang header-nya tiba sebelum tenggat waktu
tetap dapat mengalami timeout saat body-nya sedang dibaca. Memanggil `disconnect()` pada
`HttpClient` atau menutup/memutuskan `WebSocketClient` akan membatalkan semua pemanggilan yang aktif dan
dalam antrean sehingga tidak pernah dilanjutkan melalui koneksi pengganti.
Pembatalan dan habisnya tenggat waktu tidak memicu percobaan ulang jaringan atau penyegaran autentikasi.
Membatalkan pemanggil tidak menggulung balik operasi yang sudah diterima oleh server.

Percobaan ulang jaringan memerlukan **keduanya**: `http.retry: true` pada klien dan
`idempotent: true` pada pemanggilan. Opsi kedua adalah pernyataan dari pemanggil mengenai operasi tersebut,
bukan kunci idempotensi atau jaminan deduplikasi server. Jangan mengaturnya untuk operasi
tulis hanya karena koneksi yang gagal tidak mengembalikan jawaban. Gunakan ID operasi
domain dengan semantik pemutaran ulang sisi server ketika operasi tulis harus dicoba ulang.
Klien HTTP langsung tidak menyimpulkan properti ini dari nama metode.

Untuk endpoint RPC tetap, gunakan `http.redirect` pada `createClient` atau teruskan
`redirect: 'error'` secara langsung ke `HttpClient`.
Fetch kemudian akan menolak pengalihan sebelum mengirim ulang permintaan ke alamat lain.
Hal ini melindungi body publikasi dan header kredensial kustom. Dengan beberapa
backend, atur `http.redirect` pada backend yang memerlukan kebijakan ini. Menghilangkan
opsi ini mempertahankan perilaku pengalihan default Fetch.

Hook query layanan meneruskan sinyal pembatalan query. Unmount komponen tidak
secara otomatis membatalkan mutasi: hasilnya di sisi server mungkin sudah di-commit.

### Format wire HTTP {#http-wire-format}

Transpor browser langsung mengirim JSON melalui POST ke `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Balasan yang berhasil berisi `id` yang sama, `success: true`, dan `data`.
Pemanggilan yang gagal berisi `success: false` dan `error` terstruktur. Titan juga
dapat menolak permintaan sebelum penerimaan RPC dengan galat transpor HTTP. Klien
membedakan penolakan tersebut dari amplop RPC yang berhasil. ID yang tidak cocok,
amplop yang cacat, atau kegagalan HTTP yang membawa keberhasilan RPC akan ditolak.
Payload aplikasi tetap memerlukan skema runtime-nya sendiri; tipe kembalian TypeScript
tidak dapat memvalidasi byte yang diterima melalui jaringan.

## WebSocket {#websocket}

Gunakan URL dari listener WebSocket Netron biner. Tunggu `connect()` sebelum
melakukan panggilan. Pemanggilan ini menunggu handshake Netron selesai. Gunakan klien langsung untuk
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

Penemuan layanan me-resolve ID definisi wire sebuah layanan pada server yang
terhubung. Fitur ini bersifat opt-in. Aktifkan hanya untuk endpoint yang tepercaya. Sebagai alternatif,
berikan peta `serviceDefinitions` yang sudah diketahui. Daftarkan tugas bernama yang diinisiasi server
dengan `socket.onTask(name, handler)` ketika kontrak layanan memerlukannya.
`discoverServices()` menggabungkan pencarian bersamaan dengan penemuan otomatis `invoke()`,
sementara `clearDiscoveredDefinitions()` dan koneksi ulang menghentikan pencarian yang
tertunda (balasan yang terlambat akan di-reject dengan `ConnectionError`). Jika pemanggilan mengalami
galat definisi usang, `WebSocketClient` menghapus `defId` yang di-cache lalu
melakukan penemuan ulang otomatis + percobaan ulang dalam panggilan yang sama **hanya ketika `options.idempotent === true`**;
panggilan non-idempoten membatalkan validitas definisi yang di-cache dan melempar ulang galat tersebut.

`isConnected()` menjadi `true` dan `'connect'` dipancarkan hanya setelah handshake Netron
selesai. Listener soket terikat secara ketat ke instance soket saat ini
sehingga callback atau balasan tugas dari soket yang sudah dihentikan/ditutup akan diabaikan.

### Perilaku koneksi ulang {#reconnect-behaviour}

Koneksi ulang otomatis diaktifkan secara default. Interval percobaan ulang dasar adalah 1.000 ms
dan batas percobaan default-nya adalah `Infinity`. Percobaan ulang biasa menggunakan exponential
backoff dengan jitter, dibatasi hingga maksimal 30 detik dengan nilai dasar default. Restart server
yang diumumkan oleh kode penutupan 1012 mendapatkan penundaan awal ber-jitter selama 1–3 detik.
Event `reconnecting` mengekspos penundaan aktual. Menghabiskan batas percobaan yang terbatas
akan mengatur state menjadi `failed` dan memancarkan `reconnect-failed`. Pemanggilan `disconnect()` secara eksplisit
mengakhiri loop koneksi ulang.

Soket yang tertutup me-reject pemanggilan yang tertunda. Untuk operasi tulis yang terputus,
periksa hasil yang tercatat sebelum mengirimkannya lagi. Untuk event, manajer langganan React
mendaftarkan ulang nama-nama yang dilanggani setelah koneksi ulang. Pulihkan
event yang terlewat selama gangguan menggunakan kursor layanan atau snapshot baru.

Kelas klien langsung juga dapat diimpor secara terpisah dari
`@omnitron-dev/netron-browser/client/http` dan
`@omnitron-dev/netron-browser/client/websocket`.

### Pemilihan leader WebSocket multi-tab {#multi-tab-leader-election}

Untuk menjaga satu WebSocket bersama per profil browser di beberapa tab yang terbuka, gunakan
`createLeaderElection` dari `@omnitron-dev/netron-browser` (didukung oleh
`createWebLocksAdapter` dan `createBroadcastChannelAdapter`, atau adapter
`ILeaderLock` / `ILeaderChannel` yang dapat diinjeksi dalam pengujian; melempar
`LeaderElectionUnavailableError` saat Web Locks maupun BroadcastChannel tidak
tersedia):

```typescript
import { createLeaderElection } from '@omnitron-dev/netron-browser';

export function startTabElection(userId: string, onOpen: () => void, onClose: () => void) {
  const election = createLeaderElection({
    lockName: `ws:${userId}`,
    channelName: `ws:${userId}:bus`,
  });

  election.onRoleChange((role) => {
    if (role === 'leader') onOpen();
    else onClose();
  });

  election.onMessage((data) => {
    console.debug('broadcast event', data);
  });

  return election;
}
```

Saat tab leader ditutup atau memanggil `dispose()`, browser melepaskan Web
Lock dan mempromosikan tab berikutnya yang menunggu secara otomatis.

## Pemilihan transpor React {#react-transport-selection}

Gunakan `transport: 'http'` untuk API khusus HTTP, termasuk aplikasi React
di balik gateway HTTP. Gunakan `'websocket'` untuk layanan khusus WebSocket.

`NetronReactClient` secara default bernilai `'auto'`. Tanpa `window` browser, klien memilih
HTTP. Di dalam browser, klien membuka WebSocket terlebih dahulu, menunggu handshake, lalu
menginisialisasi HTTP dengan URL terkonfigurasi yang sama. Panggilan lebih memilih WebSocket yang terhubung
dan dapat menggunakan klien HTTP yang telah diinisialisasi saat soket sedang terputus.
Jika koneksi WebSocket awal gagal, `connect()` melakukan reject sebelum inisialisasi
HTTP. Untuk mode ini, berikan basis HTTP(S) absolut yang melayani
peningkatan WebSocket sekaligus path HTTP RPC. Untuk endpoint terpisah,
konfigurasikan setiap backend secara eksplisit.

## State dan metrik koneksi {#connection-state-and-metrics}

Klien browser langsung mengekspos `getState()` dan `getMetrics()`.
State koneksi meliputi `disconnected`, `connecting`, `connected`,
`reconnecting`, dan `failed`. Komponen React di dalam `NetronProvider`
dapat membaca `state`, `error`, dan `reconnect` dari `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Penghitung ini dimiliki oleh klien ini. `avgLatency` bersifat opsional dan diukur
dalam milidetik. Gunakan cache query atau [antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
ketika pembacaan individual memerlukan caching atau deduplikasi.

## Lihat juga {#see-also}

- [Klien HTTP dan WebSocket](./browser.md)
- [Autentikasi dan transpor cookie](./auth.md)
- [Langganan React](./react.md)
- [Perutean multi-backend](./multi-backend.md)
