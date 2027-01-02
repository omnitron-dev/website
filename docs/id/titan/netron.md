---
sidebar_position: 1
id: "id/titan/netron"
slug: "/id/docs/titan/netron"
title: "RPC Netron"
description: "Bidang RPC agnostik-transpor — permukaan layanan yang sama di seluruh HTTP, WebSocket, TCP, Unix."
locale: "id"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# RPC Netron {#netron-rpc}

Netron adalah bidang RPC yang disertakan oleh Titan. Tugasnya satu: mengambil kelas TypeScript, mengekspos metode-metodenya melalui jaringan, dan mengirimkan panggilan masuk kembali ke metode tersebut. Transpor paket persisten (WebSocket, TCP, Unix) menggunakan msgpack biner sementara HTTP menggunakan JSON; kontraknya adalah antarmuka TypeScript.

Halaman ini adalah titik masuk untuk Netron. Mekanisme detailnya tersedia di:

| Halaman                                            | Topik                                                        |
| -------------------------------------------------- | ------------------------------------------------------------ |
| [Layanan](./netron/services.md)                    | Mendefinisikan kelas `@Service`, deskriptor, peer            |
| [Transpor](./netron/transports.md)                 | HTTP / WebSocket / TCP / Unix — kapan memilih masing-masing  |
| [Middleware](./netron/middleware.md)               | Pembungkusan per panggilan (autentikasi, pembatasan laju, tracing) |
| [Autentikasi](./netron/authentication.md)          | Identitas, klaim, kebijakan                                  |
| [Streaming](./netron/streaming.md)                 | Metode AsyncIterable, backpressure                           |
| [Multi-backend](./netron/multi-backend.md)         | Klien → banyak server, failover, penyeimbangan beban         |
| [Serialisasi](./netron/serialization.md)           | Format jaringan, msgpack, codec kustom                       |

## Tur singkat {#the-short-tour}

Server — definisikan layanan, lalu ikat server transpor pada
instance `Netron` yang sedang berjalan:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Klien — sambungkan untuk mendapatkan `RemotePeer`, lalu selesaikan proxy bertipe:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Itulah permukaan API intinya. Pembuatan versi, perutean, serialisasi, dan pemetaan
kesalahan semuanya terjadi di baliknya (untuk propagasi jejak terdistribusi, hubungkan
`@omnitron-dev/titan/tracing` secara eksplisit di middleware dan pemanggil keluar).

> Klien di dalam browser merupakan paket terpisah
> (`@omnitron-dev/netron-browser`) dengan API koneksinya sendiri; halaman ini
> membahas runtime sisi server `@omnitron-dev/titan/netron`.

## Apa itu Netron {#what-netron-is}

Beberapa hal spesifik, masing-masing dengan cakupan yang dirancang secara sadar:

- **Sistem deskriptor layanan.** `@Service` mendaftarkan kontrak bertipe;
  klien menyelesaikannya berdasarkan nama dan versi.
- **Abstraksi transpor.** Empat transpor bawaan, semuanya berbagi
  permukaan layanan yang sama; dapat diperluas untuk transpor kustom.
- **Pipeline middleware (transpor HTTP).** Pembungkusan per panggilan untuk
  urusan lintas-aspek — autentikasi, pembatasan laju, tracing, logging. Transpor
  persisten (WS/TCP/Unix) menegakkan autentikasi secara inline saat pengiriman
  alih-alih melalui pipeline.
- **Kerangka kerja kebijakan autentikasi.** Autentikasi dan otorisasi adalah
  urusan terpisah dengan kebijakan yang dapat disusun melalui `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klien multi-backend.** Satu klien dapat merutekan ke banyak server
  dengan failover yang sadar kesehatan, pemutus sirkuit, dan aturan perutean
  per layanan.
- **Primitif streaming.** `NetronReadableStream` /
  `NetronWritableStream` (stream Node mode-objek melalui `readable-stream`) membawa
  data berumur panjang melalui WebSocket / TCP / Unix. Metode generator `async *`
  secara otomatis dibungkus menjadi stream untuk pemanggil jarak jauh.

## Apa yang bukan merupakan Netron {#what-netron-is-not}

- **Bukan service mesh.** Penemuan layanan, mTLS, dan pengaturan lalu lintas pada
  cakupan klaster berada di luar cakupan. Gunakan mesh yang sebenarnya (Linkerd, Istio,
  Consul Connect) untuk hal tersebut.
- **Bukan antrean.** Panggilan Netron bersifat permintaan/respons; responsnya
  dapat berupa stream. Untuk pekerjaan yang terpisah, gunakan
  [`titan-events`](./modules/events) atau
  [`titan-notifications`](./modules/notifications).
- **Bukan bahasa skema.** Antarmuka TypeScript adalah skemanya.
  Tidak ada file `.proto`, tidak ada OpenAPI YAML.

## Karakteristik performa {#performance-characteristics}

Biaya per panggilan pada koneksi yang sudah dipanaskan (HTTP/1.1 dengan JSON, localhost,
tanpa middleware — encode/decode msgpack biner pada WebSocket/TCP/Unix adalah ~5–10 µs):

| Operasi                         | Perkiraan biaya   |
| ------------------------------- | ----------------- |
| Encode JSON (payload kecil)     | 5–15 µs           |
| Pencarian deskriptor layanan    | <1 µs             |
| Validasi (skema umum)           | 1–5 µs            |
| Pemanggilan metode (kode Anda)  | bervariasi        |
| Decode JSON                     | 5–15 µs           |
| Framing HTTP                    | 50–200 µs         |

Untuk throughput berkelanjutan, gunakan WebSocket (tanpa biaya framing HTTP
per panggilan) atau TCP. Untuk klien berumur pendek yang bersifat bursty, HTTP sudah memadai dan bekerja
melalui reverse proxy apa pun.
