---
sidebar_position: 1
id: "id/titan/netron"
slug: "/id/docs/titan/netron"
title: "RPC Netron"
description: "Bidang RPC yang agnostik terhadap transpor — permukaan layanan yang sama di HTTP, WebSocket, TCP, dan Unix."
locale: "id"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# RPC Netron {#netron-rpc}

Netron adalah bidang RPC yang disertakan bersama Titan. Fungsinya satu: mengambil
kelas TypeScript, mengekspos metode-metodenya melalui jaringan, dan meneruskan panggilan
masuk kembali ke metode tersebut. Format jaringannya adalah msgpack biner;
kontraknya adalah antarmuka TypeScript.

Halaman ini adalah titik masuk untuk Netron. Detail mekanismenya dibahas di:

| Halaman                                           | Topik                                                           |
| ------------------------------------------------- | --------------------------------------------------------------- |
| [Layanan](./netron/services.md)                   | Mendefinisikan kelas `@Service`, deskriptor, peer               |
| [Transpor](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kapan harus memilih yang mana   |
| [Middleware](./netron/middleware.md)              | Pembungkusan per panggilan (autentikasi, pembatasan laju, penelusuran) |
| [Autentikasi](./netron/authentication.md)         | Identitas, klaim, kebijakan                                     |
| [Streaming](./netron/streaming.md)                | Metode AsyncIterable, backpressure                              |
| [Multi-backend](./netron/multi-backend.md)        | Klien → banyak server, failover, penyeimbangan beban            |
| [Serialisasi](./netron/serialization.md)          | Format jaringan, msgpack, codec kustom                          |

## Tur singkat {#the-short-tour}

Server — definisikan layanan, lalu ikat server transpor pada
instans `Netron` yang berjalan:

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

Klien — hubungkan untuk mendapatkan `RemotePeer`, lalu resolusikan proksi bertipe:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Itulah permukaan API intinya. Pembuatan versi, perutean, serialisasi, dan pemetaan
galat semuanya terjadi di baliknya (untuk propagasi pelacakan terdistribusi, hubungkan
`@omnitron-dev/titan/tracing` secara eksplisit di middleware dan pemanggil keluar).

> Klien di dalam peramban adalah paket terpisah
> (`@omnitron-dev/netron-browser`) dengan API koneksinya sendiri; halaman
> ini membahas runtime `@omnitron-dev/titan/netron` di sisi server.

## Apa itu Netron {#what-netron-is}

Beberapa hal spesifik, masing-masing dengan cakupan yang terarah:

- **Sistem deskriptor layanan.** `@Service` mendaftarkan kontrak
  bertipe; klien meresolusikannya berdasarkan nama dan versi.
- **Abstraksi transpor.** Empat transpor bawaan, semuanya berbagi
  permukaan layanan yang sama; dapat diperluas untuk transpor kustom.
- **Alur middleware (transpor HTTP).** Pembungkusan per panggilan untuk
  kebutuhan lintas-bagian — autentikasi, pembatasan laju, penelusuran, pencatatan log.
  Transpor persisten (WS/TCP/Unix) menegakkan autentikasi secara inline saat pengiriman
  alih-alih melalui alur middleware.
- **Kerangka kerja kebijakan autentikasi.** Autentikasi dan otorisasi adalah
  dua hal yang terpisah dengan kebijakan yang dapat disusun melalui `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klien multi-backend.** Satu klien dapat merutekan ke banyak server
  dengan failover yang sadar kesehatan, pemutus sirkuit, dan aturan
  perutean per layanan.
- **Primitif streaming.** `NetronReadableStream` /
  `NetronWritableStream` (stream Node mode-objek melalui `readable-stream`) membawa
  data berumur panjang melalui WebSocket / TCP / Unix. Metode generator `async *`
  dibungkus secara otomatis menjadi stream untuk pemanggil jarak jauh.

## Apa yang bukan merupakan Netron {#what-netron-is-not}

- **Bukan service mesh.** Penemuan layanan, mTLS, dan pengaturan lalu lintas pada
  cakupan kluster berada di luar cakupan. Gunakan mesh sungguhan (Linkerd, Istio,
  Consul Connect) untuk itu.
- **Bukan antrean.** Panggilan Netron bersifat permintaan/respons; responsnya
  dapat berupa stream. Untuk pekerjaan yang terpisah, gunakan
  [`titan-events`](./modules/events) atau
  [`titan-notifications`](./modules/notifications).
- **Bukan bahasa skema.** Antarmuka TypeScript adalah skemanya.
  Tidak ada file `.proto`, tidak ada YAML OpenAPI.

## Karakteristik performa {#performance-characteristics}

Biaya per panggilan pada koneksi yang sudah dipanaskan (HTTP/1.1, localhost,
tanpa middleware):

| Operasi                         | Perkiraan biaya   |
| ------------------------------- | ----------------- |
| Enkode msgpack (payload kecil)  | 5–10 µs           |
| Pencarian deskriptor layanan    | <1 µs             |
| Validasi (skema umum)           | 1–5 µs            |
| Pemanggilan metode (kode Anda)  | bervariasi        |
| Dekode msgpack                  | 5–10 µs           |
| Pembingkaian HTTP               | 50–200 µs         |

Untuk throughput berkelanjutan, gunakan WebSocket (tanpa biaya pembingkaian HTTP per
panggilan) atau TCP. Untuk klien berumur pendek yang bersifat bursty, HTTP sudah memadai
dan bekerja melalui reverse proxy apa pun.
