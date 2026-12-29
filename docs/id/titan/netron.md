---
sidebar_position: 1
id: "id/titan/netron"
slug: "/id/docs/titan/netron"
title: "RPC Netron"
description: "Lapisan RPC yang agnostik terhadap transpor — permukaan layanan yang sama di HTTP, WebSocket, TCP, dan Unix."
locale: "id"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# RPC Netron {#netron-rpc}

Netron adalah lapisan RPC yang disertakan bersama Titan. Fungsinya satu: mengambil
kelas TypeScript, mengekspos metode-metodenya melalui jaringan, lalu meneruskan
panggilan masuk kembali ke metode tersebut. Format jaringan yang digunakan adalah
msgpack biner; kontraknya adalah antarmuka TypeScript.

Halaman ini adalah titik masuk untuk Netron. Detail mekanismenya tersedia di:

| Halaman                                           | Topik                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------- |
| [Layanan](./netron/services.md)                   | Mendefinisikan kelas `@Service`, deskriptor, peer                 |
| [Transpor](./netron/transports.md)                | HTTP / WebSocket / TCP / Unix — kapan harus memilih masing-masing |
| [Middleware](./netron/middleware.md)              | Pembungkusan per panggilan (autentikasi, pembatasan laju, pelacakan) |
| [Autentikasi](./netron/authentication.md)         | Identitas, klaim, kebijakan                                       |
| [Streaming](./netron/streaming.md)                | Metode AsyncIterable, backpressure                                |
| [Multi-backend](./netron/multi-backend.md)        | Klien → banyak server, failover, load balancing                   |
| [Serialisasi](./netron/serialization.md)          | Format jaringan, msgpack, codec kustom                            |

## Tur singkat {#the-short-tour}

Server — definisikan layanan, lalu ikat server transpor pada instans
`Netron` yang sedang berjalan:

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

Klien — hubungkan untuk mendapatkan `RemotePeer`, lalu selesaikan proxy bertipe:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Itulah permukaan API intinya. Pembuatan versi, perutean, serialisasi,
pemetaan kesalahan, dan propagasi jejak semuanya terjadi di baliknya.

> Klien di dalam browser merupakan paket terpisah
> (`@omnitron-dev/netron-browser`) dengan API koneksinya sendiri; halaman
> ini membahas runtime `@omnitron-dev/titan/netron` di sisi server.

## Apa itu Netron {#what-netron-is}

Beberapa hal spesifik, masing-masing dengan cakupan yang dirancang secara sengaja:

- **Sistem deskriptor layanan.** `@Service` mendaftarkan kontrak bertipe;
  klien menyelesaikannya berdasarkan nama dan versi.
- **Abstraksi transpor.** Empat transpor bawaan tersedia, semuanya berbagi
  permukaan layanan yang sama; dapat diperluas untuk transpor kustom.
- **Pipeline middleware (transpor HTTP).** Pembungkusan per panggilan untuk
  kebutuhan lintas bagian — autentikasi, pembatasan laju, pelacakan, pencatatan log.
  Transpor persisten (WS/TCP/Unix) menerapkan autentikasi secara langsung saat
  dispatch, bukan melalui pipeline.
- **Kerangka kebijakan autentikasi.** Autentikasi dan otorisasi adalah
  urusan yang terpisah dengan kebijakan yang dapat dikomposisikan melalui `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Klien multi-backend.** Satu klien dapat merutekan ke banyak server
  dengan failover yang sadar kesehatan, circuit breaking, dan aturan perutean
  per layanan.
- **Primitif streaming.** `NetronReadableStream` /
  `NetronWritableStream` (stream Node mode objek melalui `readable-stream`) membawa
  data berumur panjang melalui WebSocket / TCP / Unix. Metode generator `async *`
  dibungkus otomatis menjadi stream bagi pemanggil jarak jauh.

## Apa yang bukan merupakan Netron {#what-netron-is-not}

- **Bukan service mesh.** Penemuan layanan, mTLS, dan pengaturan lalu lintas pada
  cakupan klaster berada di luar cakupan. Gunakan mesh sungguhan (Linkerd, Istio,
  Consul Connect) untuk kebutuhan tersebut.
- **Bukan antrean.** Panggilan Netron bersifat permintaan/respons; responsnya
  dapat berupa stream. Untuk pekerjaan yang terpisah, gunakan
  [`titan-events`](./modules/events) atau
  [`titan-notifications`](./modules/notifications).
- **Bukan bahasa skema.** Antarmuka TypeScript adalah skemanya.
  Tidak ada berkas `.proto`, tidak ada OpenAPI YAML.

## Karakteristik performa {#performance-characteristics}

Biaya per panggilan pada koneksi yang sudah hangat (HTTP/1.1, localhost,
tanpa middleware):

| Operasi                         | Perkiraan biaya   |
| ------------------------------- | ----------------- |
| Enkode msgpack (payload kecil)  | 5–10 µs           |
| Pencarian deskriptor layanan    | <1 µs             |
| Validasi (skema umum)           | 1–5 µs            |
| Pemanggilan metode (kode Anda)  | bervariasi        |
| Dekode msgpack                  | 5–10 µs           |
| Pembingkaian HTTP               | 50–200 µs         |

Untuk throughput yang berkelanjutan, gunakan WebSocket (tanpa biaya pembingkaian HTTP
per panggilan) atau TCP. Untuk klien berumur pendek dengan lalu lintas mendadak, HTTP
sudah memadai dan dapat bekerja melalui reverse proxy apa pun.
