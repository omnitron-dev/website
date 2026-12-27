---
sidebar_position: 4
id: "pl/testing/cross-runtime"
slug: "/pl/docs/testing/cross-runtime"
title: "Testowanie wielośrodowiskowe"
description: "Jedno źródło testów uruchamiane bez zmian w Node, Bun i Deno."
locale: "pl"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Testowanie wielośrodowiskowe {#cross-runtime-testing}

Pakiety narzędziowe platformy (`common`, `cuid`, `eventemitter`,
`msgpack`) oraz sam Titan są projektowane z myślą o trzech
środowiskach uruchomieniowych:

| Środowisko uruchomieniowe | Runner testów |
| ------------------------- | ------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (kompatybilny z Vitest) |
| Deno 2.x | `Deno.test` |

Ten sam kod źródłowy testów działa we wszystkich trzech środowiskach,
jeśli zostanie napisany z użyciem adaptera środowiska uruchomieniowego
z `@omnitron-dev/testing`.

## Dlaczego warto {#why-bother}

| Dlaczego | Kiedy |
| -------- | ----- |
| **Wykrywanie rozbieżności między środowiskami** w funkcjach TS (dekoratory, top-level await, rozwiązywanie ESM) | Autorzy bibliotek |
| **Weryfikacja ścieżek wydajnościowych specyficznych dla Bun** bez założeń właściwych wyłącznie dla Node | Kod krytyczny wydajnościowo |
| **Uruchamianie w modelu uprawnień Deno** w celu ujawnienia niejawnego dostępu do plików lub sieci | Kod krytyczny pod kątem bezpieczeństwa |

W przypadku kodu aplikacyjnego (aplikacji Titan działającej wyłącznie w Node)
jedno środowisko uruchomieniowe w zupełności wystarcza. Dla **bibliotek**
używanych we wszystkich trzech środowiskach wielośrodowiskowa warstwa
testów stanowi sieć bezpieczeństwa.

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

`RUNTIME` przyjmuje jedną z wartości `'node' | 'bun' | 'deno'` — przydatne
w rzadkich przypadkach asercji specyficznych dla danego środowiska:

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

## Uruchamianie zestawu testów {#running-the-suite}

Ten sam plik, trzy polecenia:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

W CI uruchamiaj wszystkie trzy:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Test, który przechodzi we wszystkich trzech środowiskach, jest przenośny.

## Typowe pułapki {#common-pitfalls}

### Rozwiązywanie modułów ESM {#esm-resolution}

Node, Bun i Deno obsługują ESM, ale z drobnymi różnicami:

| Funkcja | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefiks `node:` | wymagany | opcjonalny | wymagany |
| Prefiks `npm:` | nie dotyczy | nie dotyczy | wymagany dla npm |
| Bezpośrednia obsługa TypeScriptu | za flagą | tak | tak |
| Top-level await | tak | tak | tak |

Dla modułów wbudowanych trzymaj się importów z prefiksem `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Unikaj samego `'path'` — działa w Node i Bun, ale kończy się błędem w Deno.

### Dostęp do systemu plików {#file-system-access}

Deno wymaga jawnych flag `--allow-read` / `--allow-write`. Testy
korzystające z systemu plików potrzebują:

```bash
deno test --allow-read --allow-write test/...
```

Lub zawężenia zakresu:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node i Bun nie mają odpowiednika — zezwalają zawsze.

### Proces i środowisko {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno wymaga flagi `--allow-env` do odczytu `process.env`.

### API wydajności {#performance-apis}

`performance.now()` działa we wszystkich trzech środowiskach; `process.hrtime`
jest dostępne wyłącznie w Node. Do wielośrodowiskowego pomiaru czasu
używaj `performance`:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Kryptografia {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto to uniwersalne rozwiązanie.

## Warunkowe pomijanie testów {#conditional-skips}

Gdy test naprawdę nie może zostać uruchomiony w danym środowisku:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

Lub:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

Opisz **dlaczego** w komentarzu. Pominięcia bez uzasadnienia szybko tracą aktualność.

## Konfiguracja na poziomie zestawu testów {#suite-level-configuration}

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

## Benchmarki między środowiskami uruchomieniowymi {#benchmarks-across-runtimes}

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

Porównuj percentyl zamiast pojedynczego uruchomienia czy średniej: jedno
opóźnienie planisty przesuwa średnią, ale nie wpływa na medianę, a na
obciążonej maszynie stanowi to różnicę między mierzeniem kodu a mierzeniem
hosta. Uruchom testy we wszystkich trzech środowiskach i porównaj wyniki —
Bun zazwyczaj wygrywa w surowym wykonaniu JS; Node wygrywa dojrzałością
ekosystemu; Deno wygrywa czasem uruchamiania.

## Gdzie sama platforma to wykorzystuje {#where-the-platform-itself-uses-this}

Pakiety narzędziowe (`common`, `cuid`, `eventemitter`,
`msgpack`) mają wielośrodowiskowe zestawy testów — pliki
`test/cross/*.test.ts` są uruchamiane we wszystkich trzech macierzach CI.

Titan i Omnitron są przeznaczone wyłącznie dla Node (Bun i Deno działają
jako środowisko uruchomieniowe, ale demon zakłada model child_process z Node).

## Dobre praktyki {#best-practices}

- **Domyślnie projektuj pod wiele środowisk** w przypadku pakietów bibliotecznych.
- **Tylko Node** dla kodu aplikacyjnego, chyba że aplikacja jawnie
  celuje w Bun/Deno.
- **Wszędzie używaj prefiksów `node:`** dla modułów wbudowanych.
- **Preferuj standardy Web** (Web Crypto, `fetch`, `performance`,
  `URL`) zamiast API specyficznych dla Node, gdy oba są dostępne.
- **Dokumentuj pominięcia** za pomocą `// skipIf bun: reason`.

## Antywzorce {#anti-patterns}

- **Sprawdzenia `process.platform === 'darwin'`** w testach, które
  powinny być przenośne. Przenieś logikę specyficzną dla platformy do
  testowanego modułu, a w teście weryfikuj zachowanie w sposób ogólny.
- **API specyficzne dla Bun w testach wielośrodowiskowych** bez
  warunku pominięcia — ukryty błąd w Node.
- **`__dirname` / `__filename`.** Zastąp je przez
  `fileURLToPath(import.meta.url)`.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — API adaptera
- [Dokumentacja Bun](https://bun.sh/docs/cli/test)
- [Dokumentacja testów Deno](https://docs.deno.com/runtime/manual/basics/testing/)
