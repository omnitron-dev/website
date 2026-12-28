---
sidebar_position: 4
id: "id/frontend/netron/transports"
slug: "/id/docs/frontend/netron/transports"
title: "Transpor"
description: "Pilih transpor Netron, batasi masa hidup panggilan, dan pantau pemulihan koneksi."
locale: "id"
canonicalId: "frontend/netron/transports"
canonicalSha256: "c1d29e861c45552e"
---

# Transpor {#transports}

Pilih transpor yang diekspos oleh layanan pada URL yang Anda panggil. Sebuah gateway
dapat melayani RPC HTTP pada satu jalur dan upgrade WebSocket pada jalur lainnya.

| Klien | Kegunaan | Pemilihan transpor |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independen-framework ke satu backend | `http` secara default, atau `websocket` secara eksplisit |
| `HttpClient` | RPC HTTP dengan autentikasi atau middleware kustom | HTTP |
| `WebSocketClient` | RPC biner, tugas yang diinisiasi server, dan event rekoneksi | WebSocket |
| `createMultiBackendClient` | Beberapa backend dengan endpoint dan kebijakan terpisah | Konfigurasikan `http` atau `websocket` per backend |
| `NetronReactClient` | Query, mutasi, dan langganan event React | `http`, `websocket`, atau `auto` khusus React |

## HTTP {#http}

Berikan URL dasar absolut. Klien browser menambahkan `/netron/invoke` dan
mengirimkan JSON POST. HTTP `connect()` menginisialisasi klien secara lokal. Untuk memeriksa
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

`signal` adalah state kontrol lokal, tidak pernah menjadi bagian dari payload jaringan. Pembatalan
menolak dengan `signal.reason`. Tenggat waktu (deadline) mencakup percobaan transpor, backoff,
dekode isi respons, dan middleware respons. Respons yang header-nya tiba
sebelum tenggat waktu masih dapat mengalami timeout saat isinya sedang dibaca.
Pembatalan dan kedaluwarsa tenggat waktu tidak memicu percobaan ulang jaringan atau penyegaran autentikasi.
Membatalkan pemanggil tidak membatalkan operasi yang sudah diterima oleh server.

Percobaan ulang jaringan memerlukan **baik** `http.retry: true` pada klien maupun
`idempotent: true` pada pemanggilan. Opsi kedua adalah pernyataan pemanggil mengenai operasi tersebut,
bukan kunci idempotensi atau jaminan deduplikasi server. Jangan mengaturnya untuk
operasi tulis hanya karena koneksi yang gagal tidak mengembalikan jawaban. Gunakan ID
operasi domain dengan semantik pemutaran ulang sisi server ketika operasi tulis harus dicoba ulang.
Klien HTTP langsung tidak menyimpulkan properti ini dari nama metode.

Untuk endpoint RPC tetap, gunakan `http.redirect` pada `createClient` atau teruskan
`redirect: 'error'` secara langsung ke `HttpClient`.
Fetch kemudian menolak pengalihan sebelum memutar ulang permintaan di alamat lain.
Hal ini melindungi isi publikasi dan header kredensial kustom. Dengan beberapa
backend, atur `http.redirect` pada backend yang membutuhkan kebijakan ini. Menghilangkan
opsi ini mempertahankan perilaku pengalihan Fetch default.

Hook query layanan meneruskan sinyal pembatalan query. Pelepasan komponen (unmount)
tidak secara otomatis membatalkan mutasi: hasil di sisi server mungkin sudah tersimpan.

### Format wire HTTP {#http-wire-format}

Transpor browser langsung mengirimkan JSON melalui POST ke `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Balasan yang berhasil berisi `id` yang sama, `success: true`, dan `data`.
Pemanggilan yang gagal berisi `success: false` dan `error` terstruktur. Titan juga
dapat menolak permintaan sebelum penerimaan RPC dengan kesalahan transpor HTTP. Klien
membedakan penolakan tersebut dari amplop RPC yang berhasil. ID yang tidak cocok,
amplop yang rusak, atau kegagalan HTTP yang membawa keberhasilan RPC akan ditolak.
Payload aplikasi tetap memerlukan skema runtime masing-masing; tipe kembalian TypeScript
tidak dapat memvalidasi byte yang diterima melalui jaringan.

## WebSocket {#websocket}

Gunakan URL dari listener WebSocket Netron biner. Tunggu `connect()` dengan `await` sebelum
melakukan panggilan. Pemanggilan tersebut menunggu jabat tangan (handshake) Netron. Gunakan klien langsung untuk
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

Penemuan layanan menyelesaikan ID definisi wire layanan pada server yang terhubung.
Fitur ini bersifat opsional (opt-in). Hanya aktifkan untuk endpoint yang tepercaya. Sebagai alternatif,
berikan peta `serviceDefinitions` yang diketahui. Daftarkan tugas bernama yang diinisiasi server
dengan `socket.onTask(name, handler)` ketika kontrak layanan memerlukannya.

### Perilaku rekoneksi {#reconnect-behaviour}

Rekoneksi otomatis diaktifkan secara default. Interval percobaan ulang dasar adalah 1.000 ms
dan batas percobaan default-nya adalah `Infinity`. Percobaan ulang biasa menggunakan backoff eksponensial
dengan jitter, dibatasi hingga 30 detik dengan basis default. Mulai ulang server
yang diumumkan oleh kode penutupan 1012 mendapatkan penundaan awal dengan jitter selama 1–3 detik.
Event `reconnecting` mengekspos penundaan aktual. Menghabiskan batas percobaan yang terbatas
akan mengatur state menjadi `failed` dan memancarkan `reconnect-failed`. Pemanggilan `disconnect()` secara eksplisit
mengakhiri loop rekoneksi.

Soket yang tertutup menolak pemanggilan yang tertunda. Untuk operasi tulis yang terganggu,
periksa hasil yang tercatat sebelum mengirimkannya lagi. Untuk event, pengelola langganan
React mendaftarkan ulang nama-nama yang dilanggan setelah rekoneksi. Pulihkan
event yang terlewat selama gangguan menggunakan kursor layanan atau snapshot baru.

Kelas klien langsung juga dapat diimpor secara terpisah dari
`@omnitron-dev/netron-browser/client/http` dan
`@omnitron-dev/netron-browser/client/websocket`.

### Pemilihan pemimpin WebSocket multi-tab {#multi-tab-leader-election}

Untuk menjaga satu WebSocket bersama per profil browser di beberapa tab yang terbuka, gunakan
`createLeaderElection` dari `@omnitron-dev/netron-browser` (didukung oleh
`createWebLocksAdapter` dan `createBroadcastChannelAdapter`, atau adaptor
`ILeaderLock` / `ILeaderChannel` yang dapat diinjeksikan dalam pengujian; melempar
`LeaderElectionUnavailableError` ketika Web Locks maupun BroadcastChannel tidak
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

Ketika tab pemimpin ditutup atau memanggil `dispose()`, browser melepaskan Web
Lock dan secara otomatis mempromosikan tab berikutnya yang sedang menunggu.

## Pemilihan transpor React {#react-transport-selection}

Gunakan `transport: 'http'` untuk API khusus HTTP, termasuk aplikasi React
di balik gateway HTTP. Gunakan `'websocket'` untuk layanan khusus WebSocket.

`NetronReactClient` secara default bernilai `'auto'`. Tanpa `window` browser, ia memilih
HTTP. Di browser, ia membuka WebSocket terlebih dahulu, menunggu jabat tangan (handshake), lalu
menginisialisasi HTTP dengan URL yang sama yang telah dikonfigurasi. Panggilan memprioritaskan WebSocket
yang terhubung dan dapat menggunakan klien HTTP yang telah diinisialisasi saat soket sedang mati.
Jika koneksi WebSocket awal gagal, `connect()` menolak sebelum inisialisasi
HTTP. Untuk mode ini, berikan basis HTTP(S) absolut yang melayani
baik upgrade WebSocket maupun jalur RPC HTTP. Untuk endpoint terpisah,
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

Penghitung ini milik klien ini. `avgLatency` bersifat opsional dan diukur
dalam milidetik. Gunakan cache query atau [antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
ketika pembacaan individual memerlukan caching atau deduplikasi.

## Lihat juga {#see-also}

- [Klien HTTP dan WebSocket](./browser.md)
- [Autentikasi dan transpor cookie](./auth.md)
- [Langganan React](./react.md)
- [Perutean multi-backend](./multi-backend.md)
