---
sidebar_position: 1
id: "id/titan/testing/overview"
slug: "/id/docs/titan/testing/overview"
title: "Pengujian"
description: "Unit, integrasi, end-to-end — pola pengujian yang dapat diskalakan."
locale: "id"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Pengujian {#testing}

Titan dirancang untuk diuji pada tiga lapisan, masing-masing dengan tujuan yang berbeda:

| Lapisan    | Yang diuji                                              | Kecepatan          |
| ---------- | ------------------------------------------------------- | ------------------ |
| Unit       | Satu kelas dengan dependensi mock                       | <1 ms / pengujian  |
| Integrasi  | Beberapa kelas melalui kontainer, fake nyata            | 10 ms / pengujian  |
| End-to-end | Seluruh aplikasi melalui transport nyata, backend nyata | 100 ms / pengujian |

Piramida pengujian: banyak pengujian unit, lebih sedikit integrasi, dan jauh lebih sedikit lagi e2e.

Halaman ini adalah titik awal. Detail selengkapnya ada di:

- [DI Overrides](./di-overrides.md) — pola untuk melakukan mocking melalui
  kontainer.
- [Integrasi](./integration.md) — boot aplikasi parsial,
  ConfigModule dan LoggerModule nyata, dan fake untuk komponen lainnya.

## Pola pengujian unit {#the-unit-test-pattern}

`@Service` hanyalah sebuah kelas biasa. Ujilah seperti kelas pada umumnya:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Tanpa kontainer, tanpa aplikasi, tanpa Netron. Hanya kelas tersebut dan
dependensinya.

Ini adalah level yang tepat untuk pengujian **logika bisnis**. Pengujian ini
berjalan dalam hitungan mikrodetik. Anda dapat memiliki ribuan pengujian seperti ini.

## Kapan menggunakan kontainer {#when-to-use-the-container}

Gunakan kontainer (dan `Application` nyata) ketika:

- Anda menguji **wiring** — apakah modul ini benar-benar mengekspor
  provider yang tepat?
- Anda menguji **siklus hidup (lifecycle)** — apakah `onInit` Anda berjalan setelah
  basis data terhubung?
- Anda menguji **dekorator** — apakah `@Cacheable` (dari
  `@omnitron-dev/titan-cache`) benar-benar melakukan short-circuit saat terjadi cache hit?

Untuk semua hal tersebut, lihat [DI Overrides](./di-overrides.md) dan
[Integrasi](./integration.md).

## Kapan menggunakan pengujian end-to-end {#when-to-go-end-to-end}

Pengujian end-to-end menjalankan `Application` nyata, melakukan bind pada transport nyata, dan
menjalankannya dengan `Netron` kedua yang bertindak sebagai klien. Gunakan
secukupnya — pengujian ini menangkap bug format wire dan transport yang terlewat oleh
pengujian unit, tetapi eksekusinya lambat.

(`NetronClient` dari `@omnitron-dev/netron-browser` adalah klien *browser*.
Klien ini bekerja dengan server yang sama, tetapi pengujian Node tidak
memerlukannya dan hanya akan menambah dependensi ekstra.)

Pola:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Dua detail yang perlu Anda ketahui sebelum melakukan debugging:

- **`transportServers.get('http')!.port`** adalah port yang terikat (bound) — dengan
  `port: 0`, port tersebut dipilih oleh OS. Server juga memiliki properti
  `address`, tetapi properti ini berupa **string yang menyimpan host**, bukan metode
  `address()` bergaya `net.Server`; memanggilnya akan memicu error.
- **Urutan pendaftaran sangat menentukan.** `app.start()` memulai
  Netron, sehingga transport yang didaftarkan setelahnya tidak akan pernah terikat dan
  `netron.start()` melaporkan `Netron already started`.

## Rasio yang tepat {#the-right-ratio}

Layanan Titan yang umum biasanya memiliki:

- **80% pengujian unit** — cepat, terfokus, khusus logika bisnis.
- **15% pengujian integrasi** — wiring, siklus hidup, komposisi
  modul.
- **5% pengujian e2e** — alur utama (happy path) melalui jaringan.

Jika Anda mendapati diri Anda menulis terlalu banyak pengujian integrasi untuk satu layanan,
layanan tersebut melakukan terlalu banyak hal. Pecahlah menjadi beberapa bagian.

[Pengujian integrasi](./integration.md) menjalankan `Application` nyata dengan infrastruktur tiruan dan menguji layanan melalui kontainer.
