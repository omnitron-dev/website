---
sidebar_position: 4
id: "id/testing/cross-runtime"
slug: "/id/docs/testing/cross-runtime"
title: "Pengujian lintas runtime"
description: "Satu sumber pengujian yang berjalan tanpa perubahan di Node, Bun, dan Deno."
locale: "id"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Pengujian lintas runtime {#cross-runtime-testing}

Paket utilitas platform (`common`, `cuid`, `eventemitter`,
`msgpack`) dan Titan sendiri menargetkan tiga runtime:

| Runtime | Runner pengujian |
| ------- | ---------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (kompatibel dengan vitest) |
| Deno 2.x | `Deno.test` |

Sumber pengujian yang sama berjalan di ketiganya ketika ditulis melalui
adaptor runtime `@omnitron-dev/testing`.

## Mengapa ini penting {#why-bother}

| Mengapa | Kapan |
| ------- | ----- |
| **Menangkap divergensi runtime** dalam fitur TS (decorator, top-level await, resolusi ESM) | Penulis pustaka |
| **Memvalidasi jalur performa khusus Bun** tanpa asumsi khusus Node | Kode yang kritis terhadap performa |
| **Berjalan di model izin Deno** untuk mengungkap akses berkas/jaringan implisit | Kode yang kritis terhadap keamanan |

Untuk kode aplikasi (aplikasi Titan yang hanya berjalan di Node), satu
runtime sudah cukup. Untuk **pustaka** yang dikonsumsi oleh ketiganya,
lapisan pengujian lintas runtime adalah jaring pengamannya.

## Adaptor {#the-adapter}

```typescript
import { loadRuntimeAdapter, RUNTIME } from '@omnitron-dev/testing';

const t = await loadRuntimeAdapter();   // resolves to the right runtime's test() + expect()

t.test('basics', () => {
  t.expect(1 + 1).toBe(2);
});

t.test('async', async () => {
  const result = await Promise.resolve(42);
  t.expect(result).toBe(42);
});

t.test('isolation', () => {
  // Each test gets fresh state — same semantics across runtimes
});

t.describe('grouped', () => {
  t.beforeEach(() => { /* ... */ });
  t.test('child', () => { /* ... */ });
});
```

`RUNTIME` adalah salah satu dari `'node' | 'bun' | 'deno'` — berguna untuk
asersi khusus runtime yang jarang terjadi:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test('uses correct platform API', () => {
  if (RUNTIME === 'bun') {
    t.expect(Bun.version).toBeDefined();
  } else if (RUNTIME === 'node') {
    t.expect(process.versions.node).toBeDefined();
  }
});
```

## Menjalankan rangkaian pengujian {#running-the-suite}

Berkas yang sama, tiga perintah:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

Di CI, jalankan ketiganya:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Pengujian yang lolos di ketiganya bersifat portabel.

## Kesalahan umum {#common-pitfalls}

### Resolusi ESM {#esm-resolution}

Node + Bun + Deno semuanya mendukung ESM, tetapi dengan sedikit perbedaan:

| Fitur | Node | Bun | Deno |
| ----- | :--: | :-: | :--: |
| Prefiks `node:` | wajib | opsional | wajib |
| Prefiks `npm:` | t/a | t/a | wajib untuk npm |
| TypeScript secara langsung | dengan flag | ya | ya |
| Top-level await | ya | ya | ya |

Tetap gunakan impor berprefiks `node:` untuk modul bawaan:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Hindari `'path'` tanpa prefiks — berfungsi di Node + Bun, gagal di Deno.

### Akses sistem berkas {#file-system-access}

Deno memerlukan `--allow-read` / `--allow-write` secara eksplisit. Pengujian
yang menyentuh FS membutuhkan:

```bash
deno test --allow-read --allow-write test/...
```

Atau batasi cakupan:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun tidak memiliki padanan — keduanya selalu mengizinkan.

### Proses / Lingkungan {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno memerlukan `--allow-env` untuk pembacaan `process.env`.

### API Performa {#performance-apis}

`performance.now()` berfungsi di ketiganya; `process.hrtime` hanya ada di
Node. Gunakan `performance` untuk pengukuran waktu lintas runtime:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Kripto {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto adalah jalur universal.

## Melewati pengujian secara bersyarat {#conditional-skips}

Ketika suatu pengujian benar-benar tidak dapat berjalan di sebuah runtime:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

Atau:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

Dokumentasikan **mengapa** di dalam komentar. Pengujian yang dilewati tanpa penjelasan akan menjadi usang.

## Konfigurasi tingkat rangkaian pengujian {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include:     ['**/*.test.ts'],
    pool:        'forks',
  },
});
```

### Bun {#bun}

```toml
# bunfig.toml
[test]
preload = ["./test/setup.ts"]
timeout = 10000
```

### Deno {#deno}

```jsonc
// deno.json
{
  "test": {
    "include": ["**/*.test.ts"]
  }
}
```

## Tolok ukur di berbagai runtime {#benchmarks-across-runtimes}

```typescript
import { PerfTimer } from '@omnitron-dev/testing/performance';
import { RUNTIME } from '@omnitron-dev/testing';

const timer = new PerfTimer();

for (let i = 0; i < 10_000; i++) {
  timer.mark('v1:start');
  parseV1(input);
  timer.mark('v1:end');
  timer.measure('v1', 'v1:start', 'v1:end');

  timer.mark('v2:start');
  parseV2(input);
  timer.mark('v2:end');
  timer.measure('v2', 'v2:start', 'v2:end');
}

console.log(RUNTIME, {
  v1: timer.getPercentile('v1', 50),
  v2: timer.getPercentile('v2', 50),
});
```

Bandingkan persentil alih-alih satu kali eksekusi atau rata-rata (mean): satu penundaan
penjadwalan akan menggeser rata-rata tetapi tidak menggeser median, dan pada mesin yang sedang terbebani,
hal itu adalah perbedaan antara mengukur kode dan mengukur
host. Jalankan ketiga runtime dan bandingkan — Bun biasanya unggul dalam eksekusi JS
mentah; Node unggul dalam kematangan ekosistem; Deno unggul dalam waktu startup.

## Di mana platform ini sendiri menggunakannya {#where-the-platform-itself-uses-this}

Paket utilitas (`common`, `cuid`, `eventemitter`,
`msgpack`) memiliki rangkaian pengujian lintas runtime — berkas `test/cross/*.test.ts`
dijalankan di ketiga matriks CI.

Titan + Omnitron hanya menargetkan Node (Bun + Deno berfungsi untuk
runtime; daemon mengasumsikan model child_process milik Node).

## Praktik terbaik {#best-practices}

- **Gunakan lintas runtime secara default** untuk paket pustaka.
- **Khusus Node** untuk kode aplikasi kecuali aplikasi secara eksplisit
  menargetkan Bun/Deno.
- **Gunakan prefiks `node:`** untuk modul bawaan di mana saja.
- **Utamakan standar Web** (Web Crypto, `fetch`, `performance`,
  `URL`) dibandingkan API khusus Node jika keduanya tersedia.
- **Dokumentasikan pengujian yang dilewati** dengan `// skipIf bun: reason`.

## Anti-pola {#anti-patterns}

- Pemeriksaan **`process.platform === 'darwin'`** dalam pengujian yang
  seharusnya portabel. Pindahkan logika khusus platform ke
  modul yang diuji, lalu lakukan asersi perilaku secara umum.
- **API khusus Bun dalam pengujian lintas runtime** tanpa penjaga skip —
  kegagalan tersembunyi di Node.
- **`__dirname` / `__filename`.** Ganti dengan
  `fileURLToPath(import.meta.url)`.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — API adaptor
- [Dokumentasi Bun](https://bun.sh/docs/cli/test)
- [Dokumentasi pengujian Deno](https://docs.deno.com/runtime/manual/basics/testing/)
