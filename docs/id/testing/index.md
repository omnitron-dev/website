---
sidebar_position: 1
id: "id/testing/index"
slug: "/id/docs/testing"
title: "Ikhtisar"
description: "Cara menguji aplikasi yang dibangun di atas stack ini — pengujian unit, integrasi, lintas-runtime, dan E2E."
locale: "id"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Pengujian {#testing}

Panduan pragmatis untuk melakukan pengujian pada stack ini. Mencakup empat level — mulai dari pengujian unit untuk satu kelas hingga pengujian E2E yang menggerakkan aplikasi React nyata melalui klien Netron nyata.

## Piramida Pengujian {#the-pyramid}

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

| Level | Apa yang Diuji | Alat | Kecepatan | Kapan Digunakan |
| ----- | -------------- | ---- | --------- | --------------- |
| **Unit** | Satu kelas / fungsi | Vitest | μs–ms | Logika murni |
| **Modul** | Graf DI + mock | Vitest + `Application.create({ overrides })` | ms | Interaksi layanan |
| **Integrasi** | Aplikasi nyata, infrastruktur in-memory | Vitest + utilitas pengujian Titan | Puluhan ms | Alur lintas-modul |
| **E2E** | Daemon nyata, klien nyata | Vitest / Playwright | Detik | Sistem penuh |

## Perkakas {#tooling}

| Paket | Peran |
| ----- | ----- |
| [`vitest`](https://vitest.dev/) | Test runner. ESM asli, TypeScript, cepat. |
| [`@omnitron-dev/testing`](./testing-package.md) | Helper lintas-runtime + primitif asinkron + penghubung pengujian khusus Titan |
| [`@playwright/test`](https://playwright.dev/) | Otomatisasi browser E2E. Digunakan oleh aplikasi web. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | `TestNetronProvider` untuk komponen React yang memanggil Netron |
| Basis data test-fixture | Basis data PostgreSQL khusus dengan migrasi aplikasi nyata; jangan pernah menggunakan basis data daemon yang sedang berjalan |

Suite integrasi SQL Omnitron membuat satu basis data per suite pada server PostgreSQL pengujian dan menghapusnya setelah selesai. `pnpm test:ci` mengelola layanan pengujian untuk eksekusi seluruh workspace. Server pengujian yang tidak tersedia akan dilaporkan sebagai skip beserta alasannya; hal tersebut bukan bukti bahwa perilaku SQL telah lulus uji.

## Penempatan File Pengujian {#what-lives-where}

- **Pengujian unit + modul** berada di sebelah kode sumbernya: `src/foo.ts` + `src/__tests__/foo.test.ts`.
- **Pengujian integrasi** berada di `<package>/test/` atau `<app>/test/`.
- **Pengujian E2E** berada di `<app>/e2e/` (menggunakan Playwright secara konvensi).
- **Pengujian performa + beban** berada di `<package>/benchmark/`.

## Empat Halaman {#the-four-pages}

| Halaman | Cakupan |
| ------- | ------- |
| [Referensi paket pengujian](./testing-package.md) | API `@omnitron-dev/testing` — helper asinkron, adaptor runtime, primitif mock |
| [Pola integrasi](./integration.md) | `Application.create({ overrides })`, DB in-memory, fake clock, rollback transaksi |
| [Pengujian lintas-runtime](./cross-runtime.md) | Sumber pengujian yang sama dijalankan pada Node + Bun + Deno |
| [Pengujian komponen React](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, error boundary |

Ditambah referensi pengujian per modul: [Titan / Pengujian / Modul](../titan/testing/modules.md) — resep mock untuk modul-modul yang dibahas di halaman tersebut.

## Referensi Cepat — Satu Pengujian per Level {#quick-reference--one-test-per-level}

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

Tanpa DI, tanpa async, tanpa mock — hanya fungsi dan ekspektasinya.

### Modul {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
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

Kontainer DI bersifat nyata; dependensi di-mock melalui mekanisme override.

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
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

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

`Application` nyata, DI nyata, alur lintas-modul nyata — hanya integrasi paling luar (mailer) yang dipalsukan.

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

Daemon nyata, aplikasi React nyata, browser nyata. Lapisan paling lambat; jalankan seperlunya.

## Mocking per Modul {#per-module-mocking}

Untuk setiap dari 14 modul Titan, cara paling ringan untuk membuat mock tersedia di [Titan / Pengujian / Modul](../titan/testing/modules.md). Beberapa tautan cepat:

| Modul | Pola |
| ----- | ---- |
| `ConfigModule` | `useValue` ConfigService dengan `get: () => ...` |
| `LoggerModule` | `createNullLogger()` dari `@omnitron-dev/titan/module/logger` |
| `TitanDatabaseModule` | SQLite in-memory atau Postgres dengan rollback transaksi |
| `TitanCacheModule` | L1-only in-memory |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | `useValue` layanan JWT yang mengembalikan klaim siap pakai |
| `TitanMetricsModule` | Penyimpanan `'memory'`; verifikasi melalui spy `recordTyped` |
| `TitanHealthModule` | Satu indikator yang mengembalikan `'healthy'` |

Setiap modul menyertakan cuplikan "Smallest mock" di halamannya.

## Praktik Terbaik {#best-practices}

- **Uji pada level terendah yang dapat membuktikan perilaku.** Pengujian unit lebih baik daripada pengujian modul, dan pengujian modul lebih baik daripada pengujian integrasi untuk asersi yang sama — dengan kecepatan 1000×.
- **Satu asersi per maksud perilaku.** Menggunakan beberapa `expect` tidak masalah; mencampur beberapa maksud dalam satu pengujian membuat kegagalan sulit dibaca.
- **DI nyata untuk pengujian modul.** Melakukan mock pada kontainer menutupi bug wiring yang akan muncul di produksi.
- **Application nyata untuk pengujian integrasi.** Melakukan mock pada siklus hidup menutupi bug urutan eksekusi.
- **Rollback transaksi untuk pengujian DB.** Lebih cepat + terisolasi. Tanpa boilerplate pembersihan.
- **`disableGracefulShutdown: true`** pada `Application.create` pengujian untuk melewati pemasangan signal handler.
- **Jalankan pengujian secara paralel.** Vitest melakukannya secara default — jaga agar pengujian tetap independen (tanpa state modul bersama, tanpa baris DB bersama).

## Anti-Pola {#anti-patterns}

- **Melakukan mock pada framework.** Melakukan mock pada `Application` atau `Container` berarti Anda tidak menguji kode Anda — Anda hanya menguji mock tersebut.
- **Menggunakan sleep untuk async.** Gunakan fake timer Vitest atau `await someEvent` — `await delay(100)` adalah sumber pengujian yang tidak stabil (flaky).
- **Hanya mengandalkan end-to-end.** E2E menangkap bug integrasi tetapi memperlambat siklus pengembangan. Dorong asersi ke bagian bawah piramida.
- **Menempatkan file pengujian di sebelah `dist/`.** Pengujian harus dijalankan dari kode sumber; pengujian hasil kompilasi mudah mengalami ketidaksinkronan.

## Lihat Juga {#see-also}

- [Referensi paket pengujian](./testing-package.md) — API `@omnitron-dev/testing`
- [Titan / Pengujian](../titan/testing/overview.md) — panduan tingkat framework
- [Titan / Pengujian / Modul](../titan/testing/modules.md) — resep mock per modul
- [Pengujian Netron React](../frontend/netron/testing.md) — `TestNetronProvider`
