---
sidebar_position: 1
id: "id/titan/netron"
slug: "/id/docs/titan/netron"
title: "RPC Netron"
description: "Bidang RPC yang agnostik terhadap transpor — permukaan layanan yang sama di HTTP, WebSocket, TCP, dan Unix."
locale: "id"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# RPC Netron {#netron-rpc}

Netron adalah bidang RPC yang disertakan bersama Titan. Fungsinya sederhana: mengambil sebuah kelas TypeScript, mengekspos metode-metodenya melalui jaringan, lalu meneruskan panggilan yang masuk kembali ke metode tersebut. Format jaringannya adalah msgpack biner; kontraknya adalah antarmuka TypeScript.

Halaman ini merupakan titik masuk untuk Netron. Pembahasan mekanisme detailnya tersedia di:

| Halaman                                           | Topik                                                           |
| ------------------------------------------------- | --------------------------------------------------------------- |
| [Layanan](./netron/services.md)                   | Mendefinisikan kelas `@Service`, deskriptor, dan peer           |
| [Transpor](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kapan harus memilih masing-masing |
| [Middleware](./netron/middleware.md)              | Pembungkusan per panggilan (autentikasi, pembatasan laju, tracing) |
| [Autentikasi](./netron/authentication.md)         | Identitas, klaim, dan kebijakan                                 |
| [Streaming](./netron/streaming.md)                | Metode AsyncIterable, backpressure                              |
| [Multi-backend](./netron/multi-backend.md)        | Klien → banyak server, failover, dan load balancing             |
| [Serialisasi](./netron/serialization.md)          | Format jaringan, msgpack, dan codec kustom                      |

## Tur singkat {#the-short-tour}

Server — definisikan layanan, lalu ikatkan server transpor pada instans `Netron` yang sedang berjalan:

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

Klien — hubungkan untuk mendapatkan `RemotePeer`, lalu resolve proxy bertipe:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Itulah permukaan API intinya. Pemversian, perutean, serialisasi, pemetaan galat, dan propagasi trace semuanya berlangsung di balik layar.

> Klien dalam browser adalah paket terpisah
> (`@omnitron-dev/netron-browser`) dengan API koneksinya sendiri; halaman ini
> membahas runtime sisi server `@omnitron-dev/titan/netron`.

## Apa itu Netron {#what-netron-is}

Beberapa hal spesifik, masing-masing dengan cakupan yang disengaja:

- **Sistem deskriptor layanan.** `@Service` mendaftarkan kontrak
  bertipe; klien me-resolve-nya berdasarkan nama dan versi.
- **Abstraksi transpor.** Empat transpor bawaan, semuanya berbagi
  permukaan layanan yang sama; dapat diperluas untuk transpor kustom.
- **Pipeline middleware (transpor HTTP).** Pembungkusan per panggilan untuk
  kebutuhan lintas-aspek — autentikasi, pembatasan laju, tracing, dan pencatatan log.
  Transpor persisten (WS/TCP/Unix) menerapkan autentikasi secara inline saat dispatch,
  bukan melalui pipeline.
- **Kerangka kerja kebijakan autentikasi.** Autentikasi dan otorisasi adalah
  dua hal yang terpisah dengan kebijakan yang dapat disusun melalui `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klien multi-backend.** Satu klien dapat merutekan ke banyak server
  dengan failover sadar-kesehatan, circuit breaking, dan aturan perutean
  per layanan.
- **Primitif streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) membawa data berumur panjang melalui
  WebSocket / TCP / Unix. Metode generator `async *` secara otomatis
  dibungkus menjadi stream untuk pemanggil jarak jauh.

## Apa yang bukan Netron {#what-netron-is-not}

- **Bukan service mesh.** Penemuan layanan, mTLS, dan traffic shaping pada
  cakupan klaster berada di luar cakupan. Gunakan mesh sungguhan (Linkerd, Istio,
  Consul Connect) untuk kebutuhan tersebut.
- **Bukan antrean.** Panggilan Netron bersifat permintaan/respons; responsnya
  dapat berupa stream. Untuk pekerjaan yang terpisah, gunakan
  [`titan-events`](./modules/events) atau
  [`titan-notifications`](./modules/notifications).
- **Bukan bahasa skema.** Antarmuka TypeScript itulah skemanya.
  Tidak ada berkas `.proto`, tidak ada OpenAPI YAML.

## Karakteristik performa {#performance-characteristics}

Biaya per panggilan pada koneksi yang sudah siap (HTTP/1.1, localhost,
tanpa middleware):

| Operasi                                | Perkiraan biaya   |
| -------------------------------------- | ----------------- |
| Enkode msgpack (payload kecil)         | 5–10 µs           |
| Pencarian deskriptor layanan           | <1 µs             |
| Validasi (skema umum)                  | 1–5 µs            |
| Pemanggilan metode (kode Anda)         | bervariasi        |
| Dekode msgpack                         | 5–10 µs           |
| Framing HTTP                           | 50–200 µs         |

Untuk throughput berkelanjutan, gunakan WebSocket (tanpa biaya framing HTTP
per panggilan) atau TCP. Untuk klien berumur pendek yang bersifat bursty, HTTP sudah memadai dan dapat bekerja
melalui reverse proxy apa pun.
