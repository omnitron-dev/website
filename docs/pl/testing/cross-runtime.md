---
sidebar_position: 4
id: "pl/testing/cross-runtime"
slug: "/pl/docs/testing/cross-runtime"
title: "Testowanie międzyśrodowiskowe"
description: "Jedno źródło testów uruchamiane bez zmian w Node, Bun i Deno."
locale: "pl"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Testowanie międzyśrodowiskowe {#cross-runtime-testing}

Pakiety narzędziowe platformy (`common`, `cuid`, `eventemitter`, `msgpack`) oraz sam Titan są projektowane z myślą o trzech środowiskach uruchomieniowych:

| Środowisko | Runner testów |
| ---------- | ------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (kompatybilne z Vitest) |
| Deno 2.x | `Deno.test` |

To samo źródło testów działa we wszystkich trzech środowiskach, jeśli zostanie napisane przy użyciu adaptera środowiskowego z `@omnitron-dev/testing`.

## Dlaczego warto {#why-bother}

| Dlaczego | Kiedy |
| -------- | ----- |
| **Wykrywanie rozbieżności między środowiskami** w funkcjach TS (dekoratory, top-level await, rozwiązywanie ESM) | Autorzy bibliotek |
| **Walidacja ścieżek wydajnościowych specyficznych dla Bun** bez założeń właściwych wyłącznie dla Node | Kod krytyczny wydajnościowo |
| **Uruchamianie w modelu uprawnień Deno** w celu ujawnienia niejawnego dostępu do plików i sieci | Kod krytyczny pod względem bezpieczeństwa |

W przypadku kodu aplikacji (aplikacji Titan działającej wyłącznie na Node) wystarczy jedno środowisko uruchomieniowe. Dla **bibliotek** używanych we wszystkich trzech środowiskach warstwa testów międzyśrodowiskowych stanowi siatkę bezpieczeństwa.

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

`RUNTIME` przyjmuje jedną z wartości `'node' | 'bun' | 'deno'` — co przydaje się przy rzadkich asercjach zależnych od środowiska uruchomieniowego:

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

Node, Bun i Deno obsługują ESM, ale z subtelnymi różnicami:

| Funkcja | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| prefiks `node:` | wymagany | opcjonalny | wymagany |
| prefiks `npm:` | nie dotyczy | nie dotyczy | wymagany dla npm |
| TypeScript bezpośrednio | za flagą | tak | tak |
| Top-level await | tak | tak | tak |

Trzymaj się importów z prefiksem `node:` dla modułów wbudowanych:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Unikaj gołego `'path'` — działa w Node i Bun, ale zawodzi w Deno.

### Dostęp do systemu plików {#file-system-access}

Deno wymaga jawnych flag `--allow-read` / `--allow-write`. Testy korzystające z systemu plików potrzebują:

```bash
deno test --allow-read --allow-write test/...
```

Lub ograniczenia zakresu:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node i Bun nie mają odpowiednika — zezwalają na dostęp zawsze.

### Proces / Środowisko {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno wymaga `--allow-env` do odczytu `process.env`.

### Interfejsy API wydajności {#performance-apis}

`performance.now()` działa we wszystkich trzech środowiskach; `process.hrtime` jest dostępne tylko w Node. Używaj `performance` do międzyśrodowiskowego pomiaru czasu:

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

Web Crypto to uniwersalne podejście.

## Warunkowe pomijanie testów {#conditional-skips}

Adapter środowiska uruchomieniowego Deno eksportuje `t.test` jako zwykłą funkcję bez metod `.skip` ani `.skipIf`. Aby zestaw testów pozostał przenośny między Node, Bun i Deno, zabezpieczaj testy specyficzne dla środowiska przy pomocy `RUNTIME` przed rejestracją lub wewnątrz ciała testu:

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

Dokumentuj w komentarzu, **dlaczego** dane środowisko zostało wykluczone. Pominięcia bez wyjaśnienia z czasem ulegają degradacji.

## Konfiguracja na poziomie zestawu testów {#suite-level-configuration}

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

## Benchmarki między środowiskami {#benchmarks-across-runtimes}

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

Porównuj percentyle zamiast pojedynczego uruchomienia czy średniej: pojedyncze opóźnienie planisty przesuwa średnią, ale nie przesuwa mediany, a na obciążonej maszynie to właśnie stanowi różnicę między mierzeniem kodu a mierzeniem hosta. Uruchamiaj wszystkie trzy środowiska i porównuj wyniki — Bun zazwyczaj wygrywa w surowym wykonaniu JS; Node wygrywa dojrzałością ekosystemu; Deno wygrywa czasem startu.

## Gdzie sama platforma to wykorzystuje {#where-the-platform-itself-uses-this}

Pakiety narzędziowe (`common`, `cuid`, `eventemitter`, `msgpack`) uruchamiają międzyśrodowiskowe zestawy testów za pośrednictwem `test/*.spec.ts` (oraz `test/runtime/{bun,deno}-all.test.ts` w `common` i `eventemitter`) w ramach macierzy CI.

Titan i Omnitron są przeznaczone wyłącznie dla Node (Bun i Deno działają dla samego środowiska uruchomieniowego; demon zakłada model child_process z Node).

## Dobre praktyki {#best-practices}

- **Domyślnie wybieraj podejście międzyśrodowiskowe** dla pakietów bibliotekowych.
- **Tylko Node** dla kodu aplikacji, chyba że aplikacja jawnie celuje w Bun/Deno.
- **Używaj prefiksów `node:`** dla modułów wbudowanych wszędzie.
- **Preferuj standardy Web** (Web Crypto, `fetch`, `performance`, `URL`) zamiast interfejsów API specyficznych dla Node, gdy dostępne są oba.
- **Dokumentuj pominięcia** komentarzem `// skipIf bun: reason`.

## Antywzorce {#anti-patterns}

- Sprawdzanie **`process.platform === 'darwin'`** w testach, które powinny być przenośne. Przenieś logikę zależną od platformy do testowanego modułu, a w teście weryfikuj zachowanie w sposób ogólny.
- **API specyficzne dla Bun w testach międzyśrodowiskowych** bez strażnika pominięcia — ukryty błąd w Node.
- **`__dirname` / `__filename`.** Zastąp przez `fileURLToPath(import.meta.url)`.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — API adaptera
- [Dokumentacja Bun](https://bun.sh/docs/cli/test)
- [Dokumentacja testów Deno](https://docs.deno.com/runtime/manual/basics/testing/)
