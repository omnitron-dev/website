---
sidebar_position: 4
id: "id/testing/cross-runtime"
slug: "/id/docs/testing/cross-runtime"
title: "Pengujian lintas runtime"
description: "Satu sumber pengujian yang berjalan tanpa perubahan di Node, Bun, dan Deno."
locale: "id"
canonicalId: "testing/cross-runtime"
canonicalSha256: "71cdd4f276796b97"
---

# Pengujian lintas runtime {#cross-runtime-testing}

Paket utilitas inti (`common`, `eventemitter`, `msgpack`) dan Titan sendiri
menargetkan beberapa runtime (Node 22+, Bun 1.2+, dan Deno 2.x untuk `common`,
`eventemitter`, dan `titan`; Vitest + Bun untuk `msgpack`):

| Runtime | Test runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (kompatibel dengan vitest) |
| Deno 2.x | `Deno.test` |

Sumber pengujian yang sama berjalan di ketiganya ketika ditulis melalui
adapter runtime milik `@omnitron-dev/testing`.

## Mengapa perlu {#why-bother}

| Mengapa | Kapan |
| --- | ---- |
| **Menangkap divergensi runtime** pada fitur TS (decorator, top-level await, resolusi ESM) | Penulis pustaka |
| **Memvalidasi jalur performa khusus Bun** tanpa asumsi khusus Node | Kode yang kritis terhadap performa |
| **Menjalankan pada model izin Deno** untuk mengungkap akses file/jaringan implisit | Kode yang kritis terhadap keamanan |

Untuk kode aplikasi (aplikasi Titan yang hanya berjalan di Node), satu
runtime sudah cukup. Untuk **pustaka** yang digunakan oleh ketiganya, lapisan
pengujian lintas runtime adalah jaring pengaman.

## Adapter {#the-adapter}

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
assertion khusus runtime yang jarang diperlukan:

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

## Menjalankan suite pengujian {#running-the-suite}

File yang sama, tiga perintah:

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

## Jebakan umum {#common-pitfalls}

### Resolusi ESM {#esm-resolution}

Node + Bun + Deno semuanya mendukung ESM, tetapi dengan sedikit perbedaan:

| Fitur | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefiks `node:` | wajib | opsional | wajib |
| Prefiks `npm:` | n/a | n/a | wajib untuk npm |
| TypeScript secara langsung | menggunakan flag | ya | ya |
| Top-level await | ya | ya | ya |

Tetap gunakan impor berprefiks `node:` untuk modul bawaan:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Hindari `'path'` tanpa prefiks — berjalan di Node + Bun, gagal di Deno.

### Akses sistem file {#file-system-access}

Deno memerlukan `--allow-read` / `--allow-write` secara eksplisit. Pengujian
yang menyentuh sistem file memerlukan:

```bash
deno test --allow-read --allow-write test/...
```

Atau tentukan cakupannya:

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

## Melewati pengujian secara kondisional {#conditional-skips}

Adapter runtime Deno mengekspor `t.test` sebagai fungsi biasa tanpa metode `.skip`
atau `.skipIf`. Agar suite tetap portabel di seluruh Node, Bun, dan Deno,
lindungi pengujian khusus runtime dengan `RUNTIME` sebelum mendaftarkannya atau di dalam
badan pengujian:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

// Portable across Node, Bun, and Deno:
if (RUNTIME !== 'deno') {
  t.test('uses Node/Bun-specific API', () => {
    // ... Node/Bun test
  });
}

if (RUNTIME === 'bun') {
  t.test('Bun-only feature', () => {
    // ... Bun-specific test
  });
}
```

Dokumentasikan **mengapa** suatu runtime dikecualikan dalam komentar. Pengujian yang dilewati tanpa penjelasan akan menjadi usang.

## Konfigurasi tingkat suite {#suite-level-configuration}

### Vitest {#vitest}

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals:     true,             // required by `loadRuntimeAdapter()` on Node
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

## Benchmark lintas runtime {#benchmarks-across-runtimes}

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

Bandingkan persentil alih-alih satu kali eksekusi atau nilai rata-rata (mean): satu penundaan
penjadwalan menggeser nilai rata-rata tetapi tidak menggeser median, dan pada mesin yang sibuk
hal tersebut membedakan antara mengukur kode dan mengukur
host. Jalankan ketiga runtime dan bandingkan — Bun biasanya unggul dalam pekerjaan
JS mentah; Node unggul dalam kematangan ekosistem; Deno unggul dalam waktu startup.

## Di mana platform ini sendiri menggunakannya {#where-the-platform-itself-uses-this}

Di `v0.4.49`, test runner lintas runtime berada di `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` dan `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`), dan `msgpack` (Vitest + `bun test`, tanpa
suite Deno).

Titan mendeklarasikan `engines` untuk Node 22+ dan Bun 1.2+ (dengan suite runtime Bun dan
Deno), sedangkan daemon Omnitron hanya mendukung Node (daemon tersebut mengasumsikan
`child_process` dan model supervisi Node).

## Praktik terbaik {#best-practices}

- **Jadikan lintas runtime sebagai standar** untuk paket pustaka.
- **Khusus Node** untuk kode aplikasi kecuali aplikasi secara eksplisit
  menargetkan Bun/Deno.
- **Gunakan prefiks `node:`** untuk modul bawaan di mana saja.
- **Utamakan standar Web** (Web Crypto, `fetch`, `performance`,
  `URL`) dibandingkan API khusus Node jika keduanya tersedia.
- **Dokumentasikan pengujian yang dilewati** dengan `// skipIf bun: reason`.

## Anti-pola {#anti-patterns}

- Pemeriksaan **`process.platform === 'darwin'`** dalam pengujian yang
  seharusnya portabel. Pindahkan logika khusus platform ke
  modul yang diuji, lalu lakukan assertion perilaku secara generik.
- **API khusus Bun dalam pengujian lintas runtime** tanpa penjaga skip —
  kegagalan tersembunyi di Node.
- **`__dirname` / `__filename`.** Ganti dengan
  `fileURLToPath(import.meta.url)`.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — API adapter
- [Dokumentasi Bun](https://bun.sh/docs/cli/test)
- [Dokumentasi pengujian Deno](https://docs.deno.com/runtime/manual/basics/testing/)
