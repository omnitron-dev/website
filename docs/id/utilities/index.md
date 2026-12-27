---
sidebar_position: 1
id: "id/utilities/index"
slug: "/id/docs/utilities"
title: "Ringkasan"
description: "Pilih utilitas untuk promise, ID, event, data biner, atau basis pengetahuan yang dapat dicari."
locale: "id"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Utilitas {#utilities}

Paket-paket ini dapat dipasang secara terpisah dan berbagi versi rilis Omnitron yang sama. Pilih yang paling sesuai untuk aplikasi Anda.

| Tugas | Paket | Yang disediakan |
| --- | --- | --- |
| Mengoordinasikan pekerjaan asinkron | [Common](./common.md) | Pembantu Promise, konkurensi terbatas, predikat tipe, dan struktur data |
| Membuat pengidentifikasi yang aman untuk URL | [Cuid](./cuid.md) | ID string yang tahan terhadap tabrakan |
| Mengirimkan event di dalam satu proses | [EventEmitter](./eventemitter.md) | Listener dengan mode paralel, serial, dan reduksi |
| Mengodekan nilai untuk penyimpanan atau transport | [MessagePack](./msgpack.md) | Serialisasi biner dengan ekstensi terdaftar untuk tipe tambahan |
| Mengindeks basis kode untuk pencarian | [KB](./kb.md) | Ekstraksi sumber, pengindeksan, dan kueri |

## Tempat penggunaannya {#where-theyre-used}

Titan Events menggunakan EventEmitter untuk event bus-nya. Serializer paket Netron menggunakan MessagePack untuk RPC biner. CLI Omnitron mengekspos pencarian dan pengindeksan KB ke agen melalui `omnitron kb mcp`.

## Penggunaan mandiri {#standalone-use}

Untuk melakukan round-trip sebuah nilai di proyek Node.js, pasang codec tersebut dan impor kedua operasinya.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Manajer paket memasang dependensi runtime codec, termasuk Common. [Indeks paket](../reference/packages.md) mencantumkan paket platform lainnya beserta perannya.
