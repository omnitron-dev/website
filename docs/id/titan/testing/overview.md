---
sidebar_position: 1
id: "id/titan/testing/overview"
slug: "/id/docs/titan/testing/overview"
title: "Pengujian"
description: "Unit, integrasi, end-to-end — pola yang dapat diskalakan."
locale: "id"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Pengujian {#testing}

Titan dirancang untuk diuji pada tiga lapisan, masing-masing dengan tujuan yang berbeda:

| Lapisan     | Apa yang diuji                                          | Kecepatan         |
| ----------- | ------------------------------------------------------- | ----------------- |
| Unit        | Satu kelas dengan dependensi tiruan                     | <1 ms / pengujian |
| Integrasi   | Beberapa kelas melalui kontainer, tiruan nyata          | 10 ms / pengujian |
| End-to-end  | Seluruh aplikasi melalui transport nyata, backend nyata | 100 ms / pengujian|

Piramidanya: banyak pengujian unit, lebih sedikit integrasi, dan lebih sedikit lagi *end-to-end* (e2e).

Halaman ini adalah titik masuk. Detail selengkapnya ada di:

- [Penggantian DI](./di-overrides.md) — pola untuk melakukan mocking melalui kontainer.
- [Integrasi](./integration.md) — boot aplikasi parsial, `ConfigModule` dan `LoggerModule` nyata, palsukan yang lainnya.

## Pola pengujian unit {#the-unit-test-pattern}

Sebuah `@Service` hanyalah sebuah kelas. Uji layaknya kelas biasa:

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

Tanpa kontainer, tanpa aplikasi, tanpa Netron. Hanya kelas tersebut dan dependensinya.

Ini adalah tingkat yang tepat untuk pengujian **logika bisnis**. Pengujian ini berjalan dalam hitungan mikrodetik. Anda dapat memiliki ribuan pengujian.

## Kapan menggunakan kontainer {#when-to-use-the-container}

Gunakan kontainer (dan `Application` nyata) ketika:

- Anda menguji **pengkabelan (*wiring*)** — apakah modul ini benar-benar mengekspor penyedia yang tepat?
- Anda menguji **siklus hidup (*lifecycle*)** — apakah `onInit` saya berjalan setelah basis data terhubung?
- Anda menguji **dekorator** — apakah `@Cache` benar-benar melakukan *short-circuit* saat terjadi *cache hit*?

Untuk semua hal tersebut, lihat [Penggantian DI](./di-overrides.md) dan [Integrasi](./integration.md).

## Kapan menggunakan pengujian end-to-end {#when-to-go-end-to-end}

Pengujian *end-to-end* menjalankan `Application` nyata, mengikat transport nyata, dan menggerakkannya dengan `Netron` kedua yang bertindak sebagai klien. Gunakan secara hemat — pengujian ini menangkap bug format kabel (*wire-format*) dan transport yang terlewat oleh pengujian unit, tetapi berjalan lambat.

(`NetronClient` dari `@omnitron-dev/netron-browser` adalah klien *browser*. Ini berfungsi terhadap server yang sama, tetapi pengujian Node tidak memerlukannya dan hanya akan menambah dependensi ekstra.)

Polanya:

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

Dua detail yang perlu diketahui sebelum Anda melakukan debugging:

- **`transportServers.get('http')!.port`** adalah port yang terikat — dengan `port: 0`, nilainya adalah port yang dipilih oleh OS. Server juga memiliki properti `address`, tetapi properti tersebut adalah **string yang menyimpan host**, bukan metode `address()` bergaya `net.Server`; memanggilnya akan melempar galat.
- **Urutan pendaftaran sangat menentukan.** `app.start()` memulai Netron, sehingga transport yang didaftarkan setelahnya tidak akan pernah terikat dan `netron.start()` melaporkan `Netron already started`.

## Rasio yang tepat {#the-right-ratio}

Layanan Titan pada umumnya memiliki:

- **80% pengujian unit** — cepat, terfokus, khusus logika bisnis.
- **15% pengujian integrasi** — pengkabelan, siklus hidup, komposisi modul.
- **5% pengujian e2e** — jalur sukses (*happy path*) melalui jaringan.

Jika Anda mendapati diri Anda menulis banyak pengujian integrasi untuk satu layanan, layanan tersebut melakukan terlalu banyak hal. Pecah layanan tersebut.

[Pengujian integrasi](./integration.md) melatih aplikasi yang sedang berjalan melalui transport nyata.
