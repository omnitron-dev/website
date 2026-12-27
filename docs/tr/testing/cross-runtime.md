---
sidebar_position: 4
id: "tr/testing/cross-runtime"
slug: "/tr/docs/testing/cross-runtime"
title: "Çalışma zamanları arası test"
description: "Node, Bun ve Deno üzerinde değişiklik yapılmadan çalışan tek bir test kaynağı."
locale: "tr"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Çalışma zamanları arası test {#cross-runtime-testing}

Platformun yardımcı paketleri (`common`, `cuid`, `eventemitter`,
`msgpack`) ve Titan'ın kendisi üç çalışma zamanını hedefler:

| Çalışma zamanı | Test çalıştırıcı |
| -------------- | ---------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (vitest uyumlu) |
| Deno 2.x | `Deno.test` |

Aynı test kaynağı, `@omnitron-dev/testing`'in çalışma zamanı adaptörü
aracılığıyla yazıldığında bu üçünün hepsinde çalışır.

## Neden uğraşmalı {#why-bother}

| Neden | Ne zaman |
| ----- | -------- |
| TS özelliklerinde (dekoratörler, top-level await, ESM çözümlemesi) **çalışma zamanı farklılıklarını yakalamak** | Kütüphane geliştiricileri |
| Yalnızca Node'a özgü varsayımlar olmadan **Bun'a özgü performans yollarını doğrulamak** | Performans açısından kritik kodlar |
| Örtük dosya/ağ erişimini ortaya çıkarmak için **Deno'nun izin tabanlı modelinde çalıştırmak** | Güvenlik açısından kritik kodlar |

Uygulama kodu için (yalnızca Node üzerinde çalışan bir Titan uygulaması) tek bir
çalışma zamanı yeterlidir. Üçü tarafından da tüketilen **kütüphaneler** için ise
çalışma zamanları arası test katmanı bir güvenlik ağıdır.

## Adaptör {#the-adapter}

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

`RUNTIME`, `'node' | 'bun' | 'deno'` değerlerinden biridir — nadir görülen
çalışma zamanına özgü doğrulamalar için kullanışlıdır:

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

## Test paketini çalıştırma {#running-the-suite}

Aynı dosya, üç komut:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

CI'da üçünü birden çalıştırın:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Üçünde de geçen bir test taşınabilirdir.

## Yaygın tuzaklar {#common-pitfalls}

### ESM çözümlemesi {#esm-resolution}

Node + Bun + Deno'nun tümü ESM'yi destekler, ancak ince farklılıklar vardır:

| Özellik | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` ön eki | zorunlu | isteğe bağlı | zorunlu |
| `npm:` ön eki | geçersiz | geçersiz | npm için zorunlu |
| Doğrudan TypeScript | bayrakla (flagged) | evet | evet |
| Top-level await | evet | evet | evet |

Yerleşik modüller için `node:` ön ekli içe aktarmalara bağlı kalın:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Yalın `'path'` kullanımından kaçının — Node + Bun'da çalışır, Deno'da başarısız olur.

### Dosya sistemi erişimi {#file-system-access}

Deno açıkça `--allow-read` / `--allow-write` gerektirir. Dosya sistemine (FS)
dokunan testler şunlara ihtiyaç duyar:

```bash
deno test --allow-read --allow-write test/...
```

Veya kapsamı daraltın:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun'da bunun bir karşılığı yoktur — her zaman izin verirler.

### Süreç / Ortam {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno, `process.env` okumaları için `--allow-env` gerektirir.

### Performans API'leri {#performance-apis}

`performance.now()` üçünde de çalışır; `process.hrtime` ise
yalnızca Node'a özgüdür. Çalışma zamanları arası zamanlama için `performance` kullanın:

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

Web Crypto evrensel yoldur.

## Koşullu atlamalar {#conditional-skips}

Bir test belirli bir çalışma zamanında gerçekten çalışamadığında:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

Veya:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

**Nedenini** bir yorum satırında belgeleyin. Açıklamasız atlamalar zamanla çürür.

## Paket düzeyinde yapılandırma {#suite-level-configuration}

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

## Çalışma zamanları arası karşılaştırmalı testler (Benchmarks) {#benchmarks-across-runtimes}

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

Tek bir çalıştırma veya ortalama yerine bir yüzdelik dilimi (percentile) karşılaştırın: tek bir
zamanlama gecikmesi ortalamayı değiştirir ama medyanı değiştirmez; yüklü bir makinede
kodu ölçmekle ana makineyi ölçmek arasındaki fark budur. Üç çalışma zamanını da çalıştırıp
karşılaştırın — Bun genellikle ham JS işlerinde öne geçer; Node ekosistem olgunluğunda kazanır; Deno ise başlangıç süresinde kazanır.

## Platformun kendisinin bunu kullandığı yerler {#where-the-platform-itself-uses-this}

Yardımcı paketlerin (`common`, `cuid`, `eventemitter`,
`msgpack`) çalışma zamanları arası test paketleri vardır — `test/cross/*.test.ts`
dosyaları üç CI matrisinin tümünde çalışır.

Titan + Omnitron yalnızca Node'u hedefler (Bun + Deno çalışma zamanı için
çalışır; arka plan servisi (daemon) Node'un child_process modelini varsayar).

## En iyi uygulamalar {#best-practices}

- Kütüphane paketleri için **varsayılan olarak çalışma zamanları arası** testi seçin.
- Uygulama açıkça Bun/Deno'yu hedeflemediği sürece uygulama kodu için **yalnızca Node** kullanın.
- Yerleşik modüller için her yerde **`node:` ön eklerini kullanın**.
- Her ikisi de mevcut olduğunda Node'a özgü API'ler yerine **Web standartlarını** (Web Crypto, `fetch`, `performance`, `URL`) tercih edin.
- **Atlamaları** `// skipIf bun: reason` şeklinde **belgeleyin**.

## Kaçınılması gereken kalıplar {#anti-patterns}

- Taşınabilir olması gereken testlerde **`process.platform === 'darwin'`**
  kontrolleri yapmak. Platforma özgü mantığı test edilen modüle itin,
  ardından davranışı genel olarak doğrulayın.
- Atlama koruması (skip guard) olmadan **çalışma zamanları arası testlerde yalnızca Bun'a özgü API**
  kullanmak — Node'da gizli hataya yol açar.
- **`__dirname` / `__filename`.** Bunları
  `fileURLToPath(import.meta.url)` ile değiştirin.

## Ayrıca bkz. {#see-also}

- [Teste genel bakış](./index.md)
- [Testing paketi](./testing-package.md) — adaptör API'si
- [Bun belgeleri](https://bun.sh/docs/cli/test)
- [Deno test belgeleri](https://docs.deno.com/runtime/manual/basics/testing/)
