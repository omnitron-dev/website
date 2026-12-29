---
sidebar_position: 1
id: "id/testing/index"
slug: "/id/docs/testing"
title: "Ikhtisar"
description: "Cara menguji aplikasi yang dibangun di atas stack ini — unit, integrasi, lintas-runtime, dan E2E."
locale: "id"
canonicalId: "testing/index"
canonicalSha256: "24df374c2aa24f33"
---

# Pengujian {#testing}

Panduan pragmatis untuk pengujian pada stack ini. Mencakup empat
tingkat — mulai dari pengujian unit untuk satu kelas hingga pengujian E2E
yang menggerakkan aplikasi React nyata melalui klien Netron nyata.

## Piramida pengujian {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Tingkat | Apa yang Diuji | Alat | Kecepatan | Kapan Digunakan |
| ------- | -------------- | ---- | --------- | --------------- |
| **Unit** | Satu kelas / fungsi | Vitest | μs–ms | Logika murni |
| **Modul** | Graf DI + mock | Vitest + `Container` / `createTestModule` | ms | Interaksi layanan |
| **Integrasi** | Aplikasi nyata, infrastruktur in-memory | Vitest + utilitas pengujian Titan | Puluhan ms | Alur lintas-modul |
| **E2E** | Daemon nyata, klien nyata | Vitest / Playwright | Detik | Sistem penuh |

## Perkakas {#tooling}

| Paket | Peran |
| ----- | ----- |
| [`vitest`](https://vitest.dev/) | Test runner. Mendukung ESM native, TypeScript, dan cepat. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper lintas-runtime + primitif asinkron + penghubung pengujian khusus Titan |
| [`@playwright/test`](https://playwright.dev/) | Otomasi browser E2E. Digunakan oleh aplikasi web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` untuk komponen React yang memanggil Netron |
| Database test-fixture | Database PostgreSQL khusus dengan migrasi aplikasi nyata; tidak pernah menggunakan database daemon yang sedang berjalan |

Suite integrasi SQL Omnitron membuat satu database per suite pada server
PostgreSQL pengujian dan menghapusnya setelah selesai. `pnpm test:ci` mengelola
layanan pengujian untuk eksekusi seluruh workspace. Server pengujian yang tidak
tersedia akan dilaporkan sebagai skip beserta alasannya; hal itu bukan bukti
bahwa perilaku SQL telah lulus.

## Lokasi berkas pengujian {#what-lives-where}

- **Pengujian unit + modul** berada di sebelah kode sumbernya: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Pengujian integrasi** berada di `<package>/test/` atau `<app>/test/`.
- **Pengujian E2E** berada di `<app>/e2e/` (menggunakan Playwright secara konvensi).
- **Pengujian performa + beban** berada di `<package>/benchmark/`.

## Empat halaman panduan {#the-four-pages}

| Halaman | Cakupan |
| ------- | ------- |
| [Referensi paket pengujian](./testing-package.md) | API `@omnitron-dev/testing` — helper asinkron, adaptor runtime, primitif mock |
| [Pola integrasi](./integration.md) | `createTestModule`, `Application.create()`, DB in-memory, fake clock, pembersihan database |
| [Pengujian lintas-runtime](./cross-runtime.md) | Kode sumber pengujian yang sama dijalankan di Node + Bun + Deno |
| [Pengujian komponen React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Ditambah referensi pengujian per modul:
[Titan / Pengujian / Modul](../titan/testing/modules.md) —
resep mock untuk modul-modul yang dibahas pada halaman tersebut.

## Referensi cepat — satu pengujian per tingkat {#quick-reference--one-test-per-level}

### Unit {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

Tanpa DI, tanpa asinkron, tanpa mock — hanya fungsi dan
ekspektasinya.

### Modul {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

Kontainer DI-nya nyata; dependensinya berupa mock melalui
mekanisme override.

### Integrasi {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:                 [AppModule],
      providers:               [[MAILER_TOKEN, { useClass: FakeMailer }]],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.start();

    try {
      const users  = app.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

`Application` nyata, DI nyata, alur lintas-modul nyata — hanya integrasi
paling luar (mailer) yang dipalsukan. (`app.resolve()` bersifat sinkron; gunakan
`await app.resolveAsync()` untuk provider factory asinkron.)

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Daemon nyata, aplikasi React nyata, browser nyata. Lapisan paling lambat; jalankan
seperlunya saja.

## Mocking per modul {#per-module-mocking}

Untuk masing-masing dari 17 modul Titan mandiri, cara paling ringan untuk membuat mock
tersedia di [Titan / Pengujian / Modul](../titan/testing/modules.md).
Beberapa tautan cepat:

| Modul | Pola |
| ----- | ---- |
| `ConfigModule` | `useValue` ConfigService dengan `get: () => ...` |
| `LoggerModule` | `createNullLogger()` dari `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory atau Postgres dengan transaction-rollback |
| `TitanCacheModule` | In-memory hanya L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` layanan JWT yang mengembalikan klaim siap pakai |
| `TitanMetricsModule` | Penyimpanan `'memory'`; verifikasi melalui spy `recordTyped` |
| `TitanHealthModule` | Satu indikator yang mengembalikan `'healthy'` |

Setiap modul menyertakan cuplikan "Smallest mock" pada halamannya.

## Praktik terbaik {#best-practices}

- **Uji pada tingkat terendah yang membuktikan perilaku.** Untuk asersi
  yang sama, pengujian unit lebih unggul daripada pengujian modul, dan pengujian
  modul lebih unggul daripada pengujian integrasi — dengan kecepatan 1000× lebih tinggi.
- **Satu asersi per maksud perilaku.** Menggunakan beberapa `expect`
  tidak masalah; mencampur beberapa maksud dalam satu pengujian membuat kegagalan sulit dibaca.
- **Gunakan DI nyata untuk pengujian modul.** Melakukan mock terhadap kontainer
  akan menutupi bug pengkabelan yang baru muncul di produksi.
- **Gunakan Application nyata untuk pengujian integrasi.** Melakukan mock
  terhadap siklus hidup akan menutupi bug urutan eksekusi.
- **Gunakan transaction-rollback untuk pengujian DB.** Lebih cepat dan terisolasi,
  tanpa boilerplate pembersihan.
- **`processHandlers: false`** (opsional bersama `disableGracefulShutdown: true`) pada `Application.create` pengujian
  untuk melewati pemasangan handler sinyal `SIGINT`/`SIGTERM`.
- **Jalankan pengujian secara paralel.** Vitest melakukannya secara default — jaga
  agar pengujian tetap independen (tanpa state modul bersama, tanpa baris DB bersama).

## Anti-pola {#anti-patterns}

- **Melakukan mock terhadap framework.** Melakukan mock terhadap `Application` atau
  `Container` berarti Anda tidak menguji kode Anda — Anda hanya
  menguji mock-nya.
- **Menggunakan sleep untuk proses asinkron.** Gunakan fake timer Vitest atau
  `await someEvent` — `await delay(100)` adalah sumber pengujian yang tidak stabil (flaky).
- **Hanya mengandalkan end-to-end.** E2E memang menangkap bug integrasi, tetapi
  memperlambat siklus pengembangan. Dorong asersi ke bagian bawah piramida.
- **Menaruh berkas pengujian bersama `dist/`.** Pengujian harus dijalankan dari
  kode sumber; pengujian hasil kompilasi dapat menjadi tidak sinkron.

## Lihat juga {#see-also}

- [Referensi paket pengujian](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Pengujian](../titan/testing/overview.md) — panduan tingkat framework
- [Titan / Pengujian / Modul](../titan/testing/modules.md) — resep mock per modul
- [Pengujian Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
