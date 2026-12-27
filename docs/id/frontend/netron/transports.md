---
sidebar_position: 4
id: "id/frontend/netron/transports"
slug: "/id/docs/frontend/netron/transports"
title: "Transpor"
description: "Pilih transpor Netron, batasi masa aktif pemanggilan, dan amati pemulihan koneksi."
locale: "id"
canonicalId: "frontend/netron/transports"
canonicalSha256: "9c09021dbb39c9a8"
---

# Transpor {#transports}

Pilih transpor yang diekspos layanan pada URL yang Anda panggil. Sebuah gateway
dapat melayani HTTP RPC di satu path dan peningkatan koneksi (upgrade) WebSocket
di path lainnya.

| Klien | Kegunaan | Pemilihan transpor |
| --- | --- | --- |
| `createClient` / `NetronClient` | RPC independen-kerangka kerja ke satu backend | `http` secara default, atau `websocket` secara eksplisit |
| `HttpClient` | HTTP RPC dengan autentikasi atau middleware kustom | HTTP |
| `WebSocketClient` | RPC biner, tugas yang diinisiasi server, dan event koneksi ulang | WebSocket |
| `createMultiBackendClient` | Beberapa backend dengan endpoint dan kebijakan terpisah | Konfigurasikan `http` atau `websocket` per backend |
| `NetronReactClient` | Kueri React, mutasi, dan langganan event | `http`, `websocket`, atau `auto` khusus React |

## HTTP {#http}

Berikan URL dasar absolut. Klien browser menambahkan `/netron/invoke` dan
mengirimkan POST JSON. `connect()` HTTP menginisialisasi klien secara lokal.
Untuk memeriksa apakah layanan dapat dijangkau, panggil operasi baca yang
diizinkan atau probe kesiapannya (readiness probe).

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

### Masa aktif pemanggilan dan pemutaran ulang {#invocation-lifetime-and-replay}

```typescript
const controller = new AbortController();
const result = await client.invoke('Catalog', 'list', [], {
  signal: controller.signal,
  timeout: 10_000,
  idempotent: true,
});
```

`signal` adalah state kontrol lokal, bukan bagian dari payload jaringan.
Pembatalan akan menolak promise dengan `signal.reason`. Batas waktu (deadline)
mencakup percobaan transpor, backoff, pendekodean body respons, dan middleware
respons. Respons yang header-nya tiba sebelum batas waktu tetap dapat
mengalami timeout saat body-nya sedang dibaca. Pembatalan dan habisnya batas
waktu tidak memicu percobaan ulang jaringan atau penyegaran autentikasi.
Membatalkan pemanggil tidak membatalkan (roll back) operasi yang sudah diterima
oleh server.

Percobaan ulang jaringan memerlukan **keduanya**: `http.retry: true` pada klien
dan `idempotent: true` pada pemanggilan. Opsi kedua adalah pernyataan pemanggil
mengenai operasi tersebut, bukan kunci idempotensi atau jaminan deduplikasi
server. Jangan mengaturnya untuk operasi tulis hanya karena koneksi yang gagal
tidak mengembalikan jawaban. Gunakan ID operasi domain dengan semantik
pemutaran ulang (replay) di sisi server ketika operasi tulis harus dicoba
ulang. Klien HTTP langsung tidak menyimpulkan properti ini dari nama metode.

Untuk endpoint RPC tetap, gunakan `http.redirect` pada `createClient` atau
teruskan `redirect: 'error'` secara langsung ke `HttpClient`. Fetch kemudian
akan menolak pengalihan (redirect) sebelum mengirim ulang permintaan ke alamat
lain. Hal ini melindungi body publikasi dan header kredensial kustom. Dengan
beberapa backend, atur `http.redirect` pada backend yang membutuhkan kebijakan
ini. Mengabaikan opsi ini akan mempertahankan perilaku pengalihan Fetch
default.

Hook kueri layanan meneruskan sinyal pembatalan kueri. Unmount komponen tidak
secara otomatis membatalkan mutasi: hasilnya di sisi server mungkin sudah
dikomit.

### Format wire HTTP {#http-wire-format}

Transpor browser langsung mengirimkan JSON melalui POST ke `/netron/invoke`:

```json
{"id":"request-id","service":"Catalog","method":"list","input":[]}
```

Balasan yang berhasil berisi `id` yang sama, `success: true`, dan `data`.
Pemanggilan yang gagal berisi `success: false` dan `error` terstruktur. Titan
juga dapat menolak permintaan sebelum admisi RPC dengan error transpor HTTP.
Klien membedakan penolakan tersebut dari amplop RPC yang berhasil. ID yang tidak
cocok, amplop yang cacat format, atau kegagalan HTTP yang membawa status sukses
RPC akan ditolak. Payload aplikasi tetap memerlukan skema runtime-nya sendiri;
tipe kembalian TypeScript tidak dapat memvalidasi byte yang diterima melalui
jaringan.

## WebSocket {#websocket}

Gunakan URL dari listener WebSocket Netron biner. Tunggu (`await`) `connect()`
sebelum melakukan pemanggilan. Metode ini menunggu jabat tangan (handshake)
Netron. Gunakan klien langsung untuk event koneksi, penemuan layanan (service
discovery), atau handler tugas yang diinisiasi server.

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
terhubung. Fitur ini bersifat opt-in. Aktifkan hanya untuk endpoint tepercaya.
Sebagai alternatif, berikan map `serviceDefinitions` yang sudah diketahui.
Daftarkan tugas bernama yang diinisiasi server dengan
`socket.onTask(name, handler)` jika kontrak layanan memerlukannya.

### Perilaku koneksi ulang {#reconnect-behaviour}

Koneksi ulang otomatis diaktifkan secara default. Interval percobaan ulang
dasar adalah 1.000 ms dan batas percobaan default-nya adalah `Infinity`.
Percobaan ulang biasa menggunakan exponential backoff dengan jitter, dibatasi
maksimal 30 detik dengan nilai dasar default. Mulai ulang server yang diumumkan
dengan kode penutupan 1012 mendapatkan jeda awal ber-jitter sebesar 1–3 detik.
Event `reconnecting` mengekspos jeda yang sebenarnya. Menghabiskan batas yang
terbatas akan mengatur state menjadi `failed` dan memancarkan
`reconnect-failed`. Pemanggilan `disconnect()` secara eksplisit mengakhiri
loop koneksi ulang.

Soket yang tertutup menolak pemanggilan yang tertunda. Untuk operasi tulis yang
terputus, periksa hasil yang tercatat sebelum mengirimkannya kembali. Untuk
event, pengelola langganan React mendaftarkan ulang nama-nama yang dilanggan
setelah terhubung kembali. Pulihkan event yang terlewat selama gangguan
menggunakan kursor layanan atau snapshot baru.

## Pemilihan transpor React {#react-transport-selection}

Gunakan `transport: 'http'` untuk API khusus HTTP, termasuk aplikasi React di
balik gateway HTTP. Gunakan `'websocket'` untuk layanan khusus WebSocket.

`NetronReactClient` menggunakan `'auto'` secara default. Tanpa `window` browser,
ia memilih HTTP. Di dalam browser, ia membuka WebSocket terlebih dahulu, menunggu
jabat tangan (handshake), lalu menginisialisasi HTTP dengan URL yang
dikonfigurasi sama. Pemanggilan lebih memprioritaskan WebSocket yang terhubung
dan dapat menggunakan klien HTTP yang telah diinisialisasi saat soket sedang
terputus. Jika koneksi WebSocket awal gagal, `connect()` akan menolak sebelum
inisialisasi HTTP. Untuk mode ini, berikan basis HTTP(S) absolut yang melayani
baik peningkatan koneksi WebSocket maupun path HTTP RPC. Untuk endpoint yang
terpisah, konfigurasikan setiap backend secara eksplisit.

## State koneksi dan metrik {#connection-state-and-metrics}

Klien browser langsung mengekspos `getState()` dan `getMetrics()`. State koneksi
meliputi `disconnected`, `connecting`, `connected`, `reconnecting`, dan
`failed`. Komponen React di dalam `NetronProvider` dapat membaca `state`,
`error`, dan `reconnect` dari `useNetronConnection()`.

```typescript
const { transport, state, requestsSent, responsesReceived, errors, avgLatency } =
  client.getMetrics();
```

Penghitung (counter) ini dimiliki oleh klien ini. `avgLatency` bersifat opsional
dan diukur dalam milidetik. Gunakan cache kueri atau
[antarmuka HTTP fluent](./browser.md#fluent-http-interface--caching-retry-circuit-breaking)
ketika operasi baca individual memerlukan caching atau deduplikasi.

## Lihat juga {#see-also}

- [Klien HTTP dan WebSocket](./browser.md)
- [Autentikasi dan transpor cookie](./auth.md)
- [Langganan React](./react.md)
- [Perutean multi-backend](./multi-backend.md)
