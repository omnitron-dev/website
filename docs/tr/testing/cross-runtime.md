---
sidebar_position: 4
id: "tr/testing/cross-runtime"
slug: "/tr/docs/testing/cross-runtime"
title: "Çapraz çalışma zamanı testi"
description: "Node, Bun ve Deno üzerinde değişiklik yapılmadan çalışan tek bir test kaynağı."
locale: "tr"
canonicalId: "testing/cross-runtime"
canonicalSha256: "3766303dcf63630a"
---

# Çapraz çalışma zamanı testi {#cross-runtime-testing}

Çekirdek yardımcı paketler (`common`, `eventemitter`, `msgpack`) ve Titan'ın kendisi
birden fazla çalışma zamanını hedefler (`common`, `eventemitter` ve `titan` için
Node 22+, Bun 1.2+ ve Deno 2.x; `msgpack` için Vitest + Bun):

| Çalışma zamanı | Test çalıştırıcı |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (vitest uyumlu) |
| Deno 2.x | `Deno.test` |

`@omnitron-dev/testing` paketinin çalışma zamanı adaptörü üzerinden yazıldığında
aynı test kaynağı her üçünde de çalışır.

## Neden gerek var {#why-bother}

| Neden | Ne zaman |
| --- | ---- |
| **TS özelliklerindeki çalışma zamanı farklılıklarını yakalamak** (dekoratörler, top-level await, ESM çözümlemesi) | Kütüphane yazarları |
| **Node'a özgü varsayımlar olmadan Bun'a özgü performans yollarını doğrulamak** | Performans açısından kritik kod |
| **Örtük dosya/ağ erişimlerini ortaya çıkarmak için Deno'nun izin tabanlı modelinde çalıştırmak** | Güvenlik açısından kritik kod |

Yalnızca Node üzerinde çalışan bir Titan uygulaması gibi uygulama kodları için tek bir
çalışma zamanı yeterlidir. Her üçü tarafından da tüketilen **kütüphaneler** içinse
çapraz çalışma zamanı test katmanı bir güvenlik ağıdır.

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

`RUNTIME` değeri `'node' | 'bun' | 'deno'` seçeneklerinden biridir — çalışma
zamanına özgü nadir doğrulamalar için kullanışlıdır:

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

CI ortamında üçünü de çalıştırın:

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

Node + Bun + Deno üçlüsünün tamamı ESM'yi destekler, ancak aralarında ince farklar vardır:

| Özellik | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` ön eki | zorunlu | isteğe bağlı | zorunlu |
| `npm:` ön eki | geçerli değil | geçerli değil | npm için zorunlu |
| Doğrudan TypeScript | bayrak gerektirir | evet | evet |
| Top-level await | evet | evet | evet |

Yerleşik modüller için `node:` ön ekli içe aktarımlara bağlı kalın:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Yalın `'path'` kullanımından kaçının — Node + Bun'da çalışır, Deno'da başarısız olur.

### Dosya sistemi erişimi {#file-system-access}

Deno açıkça `--allow-read` / `--allow-write` gerektirir. Dosya sistemine (FS)
dokunan testlerin şunlara ihtiyacı vardır:

```bash
deno test --allow-read --allow-write test/...
```

Veya kapsam belirleyin:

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

`performance.now()` her üçünde de çalışır; `process.hrtime` yalnızca
Node'a özgüdür. Çapraz çalışma zamanı zamanlaması için `performance` kullanın:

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

Deno çalışma zamanı adaptörü `t.test` işlevini `.skip` veya `.skipIf` metotları
olmayan düz bir fonksiyon olarak dışa aktarır. Bir test paketini Node, Bun ve Deno
genelinde taşınabilir tutmak için çalışma zamanına özgü testleri kaydetmeden önce
veya test gövdesi içinde `RUNTIME` ile koruyun:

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

Bir çalışma zamanının **neden** hariç tutulduğunu bir yorumda belgeleyin. Açıklamasız atlamalar zamanla çürür.

## Test paketi düzeyinde yapılandırma {#suite-level-configuration}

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

## Çalışma zamanları arasında performans karşılaştırmaları {#benchmarks-across-runtimes}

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

Tek bir çalıştırma veya ortalama yerine bir yüzdelik dilimi (percentile) karşılaştırın:
tek bir zamanlama gecikmesi ortalamayı kaydırır ancak medyanı değiştirmez ve yüklü bir
makinede bu, kodu ölçmek ile ana makineyi ölçmek arasındaki farktır. Üç çalışma zamanını
da çalıştırıp karşılaştırın — ham JS işlerinde genellikle Bun; ekosistem olgunluğunda
Node; başlangıç süresinde ise Deno kazanır.

## Platformun kendisi bunu nerede kullanıyor {#where-the-platform-itself-uses-this}

`v0.4.51` sürümünde çapraz çalışma zamanı test çalıştırıcıları `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` ve `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`) ve `msgpack` (Vitest + `bun test`,
Deno paketi yok) paketlerinde yer alır.

Titan, Node 22+ ve Bun 1.2+ için `engines` tanımlar (Bun ve Deno çalışma zamanı
paketleriyle birlikte), buna karşın Omnitron arka plan servisi (daemon) yalnızca
Node içindir (Node'un `child_process` ve gözetim modelini varsayar).

## En iyi uygulamalar {#best-practices}

- Kütüphane paketleri için **varsayılan olarak çapraz çalışma zamanı** kullanın.
- Uygulama açıkça Bun/Deno hedeflemiyorsa uygulama kodu için **yalnızca Node** kullanın.
- Yerleşik modüller için her yerde **`node:` ön eklerini kullanın**.
- İkisi de mevcut olduğunda Node'a özgü API'ler yerine **Web standartlarını tercih edin**
  (Web Crypto, `fetch`, `performance`, `URL`).
- Atlamaları `// skipIf bun: reason` ile **belgeleyin**.

## Kaçınılması gereken kalıplar {#anti-patterns}

- Taşınabilir olması gereken testlerde **`process.platform === 'darwin'`**
  kontrolleri yapmak. Platforma özgü mantığı test edilen modüle itin, ardından
  davranışı genel olarak doğrulayın.
- Atlama koruması olmadan **çapraz çalışma zamanı testlerinde Bun'a özgü API**
  kullanmak — Node'da gizli hataya yol açar.
- **`__dirname` / `__filename`.** Yerine
  `fileURLToPath(import.meta.url)` kullanın.

## Ayrıca bkz. {#see-also}

- [Teste genel bakış](./index.md)
- [Testing paketi](./testing-package.md) — adaptör API'si
- [Bun dokümantasyonu](https://bun.sh/docs/cli/test)
- [Deno test dokümantasyonu](https://docs.deno.com/runtime/manual/basics/testing/)
