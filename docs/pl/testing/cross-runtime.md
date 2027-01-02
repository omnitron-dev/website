---
sidebar_position: 4
id: "pl/testing/cross-runtime"
slug: "/pl/docs/testing/cross-runtime"
title: "Testowanie międzyśrodowiskowe"
description: "Ten sam kod testów uruchamiany bez zmian w Node, Bun i Deno."
locale: "pl"
canonicalId: "testing/cross-runtime"
canonicalSha256: "4e18ae13042bf415"
---

# Testowanie międzyśrodowiskowe {#cross-runtime-testing}

Podstawowe pakiety narzędziowe (`common`, `eventemitter`, `msgpack`) oraz sam Titan
są projektowane z myślą o wielu środowiskach uruchomieniowych (Node 22+, Bun 1.2+ oraz Deno 2.x dla `common`,
`eventemitter` i `titan`; Vitest + Bun dla `msgpack`):

| Środowisko | Narzędzie do uruchamiania testów |
| ---------- | -------------------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (kompatybilne z Vitest) |
| Deno 2.x | `Deno.test` |

Ten sam kod źródłowy testów działa we wszystkich trzech środowiskach, jeśli jest napisany
z użyciem adaptera środowiskowego z pakietu `@omnitron-dev/testing`.

## Dlaczego warto {#why-bother}

| Dlaczego | Kiedy |
| -------- | ----- |
| **Wykrywanie rozbieżności między środowiskami** w funkcjach TS (dekoratory, top-level await, rozwiązywanie ESM) | Autorzy bibliotek |
| **Weryfikacja ścieżek wydajnościowych specyficznych dla Bun** bez założeń typowych wyłącznie dla Node | Kod krytyczny wydajnościowo |
| **Uruchamianie w modelu uprawnień Deno** w celu ujawnienia niejawnego dostępu do plików i sieci | Kod krytyczny pod względem bezpieczeństwa |

W przypadku kodu aplikacyjnego (aplikacji Titan działającej wyłącznie na Node) jedno
środowisko uruchomieniowe w zupełności wystarcza. Dla **bibliotek** wykorzystywanych we wszystkich trzech
warstwa testów międzyśrodowiskowych stanowi siatkę bezpieczeństwa.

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

`RUNTIME` przyjmuje jedną z wartości `'node' | 'bun' | 'deno'` — co przydaje się w przypadku
rzadkich asercji specyficznych dla konkretnego środowiska:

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

W CI należy uruchamiać wszystkie trzy:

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

Node, Bun i Deno obsługują ESM, ale występują między nimi subtelne różnice:

| Funkcja | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefiks `node:` | wymagany | opcjonalny | wymagany |
| Prefiks `npm:` | nd. | nd. | wymagany dla npm |
| TypeScript bezpośrednio | za flagą | tak | tak |
| Top-level await | tak | tak | tak |

W przypadku wbudowanych modułów trzymaj się importów z prefiksem `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Unikaj gołego `'path'` — działa w Node i Bun, ale kończy się błędem w Deno.

### Dostęp do systemu plików {#file-system-access}

Deno wymaga jawnych flag `--allow-read` / `--allow-write`. Testy,
które operują na systemie plików, potrzebują:

```bash
deno test --allow-read --allow-write test/...
```

Lub zawężonego zakresu:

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

Deno wymaga flagi `--allow-env` do odczytu `process.env`.

### Interfejsy API wydajności {#performance-apis}

`performance.now()` działa we wszystkich trzech środowiskach; `process.hrtime` jest
dostępne wyłącznie w Node. Do międzyśrodowiskowych pomiarów czasu używaj `performance`:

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

Web Crypto to uniwersalna ścieżka.

## Warunkowe pomijanie testów {#conditional-skips}

Adapter środowiska Deno eksportuje `t.test` jako zwykłą funkcję bez metod `.skip`
ani `.skipIf`. Aby zachować przenośność zestawu testów między Node, Bun i Deno,
zabezpiecz testy specyficzne dla środowiska przy użyciu `RUNTIME` przed ich rejestracją lub wewnątrz
ciała testu:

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

Opisz w komentarzu, **dlaczego** dane środowisko zostało wykluczone. Pominięcia bez wyjaśnienia z czasem ulegają degradacji.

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

## Benchmarki w różnych środowiskach uruchomieniowych {#benchmarks-across-runtimes}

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

Porównuj percentyl zamiast pojedynczego uruchomienia lub średniej: jedno opóźnienie
planisty przesuwa średnią, ale nie przesuwa mediany, a na obciążonej maszynie
stanowi to różnicę między mierzeniem kodu a mierzeniem
hosta. Uruchom testy we wszystkich trzech środowiskach i porównaj wyniki — Bun zazwyczaj wygrywa w surowym wykonaniu JS,
Node wygrywa dojrzałością ekosystemu, a Deno wygrywa czasem uruchamiania.

## Gdzie sama platforma z tego korzysta {#where-the-platform-itself-uses-this}

W wersji `v0.4.48` międzyśrodowiskowe narzędzia uruchamiania testów znajdują się w pakietach `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` i `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`) oraz `msgpack` (Vitest + `bun test`, bez
zestawu dla Deno).

Titan deklaruje w `engines` obsługę Node 22+ oraz Bun 1.2+ (wraz z zestawami uruchomieniowymi dla Bun i Deno),
natomiast demon Omnitron działa wyłącznie na Node (zakłada użycie `child_process`
oraz modelu nadzoru z Node).

## Dobre praktyki {#best-practices}

- **Domyślnie wspieraj wiele środowisk** w pakietach bibliotecznych.
- **Ograniczaj się do Node** w kodzie aplikacji, chyba że aplikacja jawnie
  celuje w Bun/Deno.
- **Wszędzie używaj prefiksów `node:`** dla wbudowanych modułów.
- **Preferuj standardy webowe** (Web Crypto, `fetch`, `performance`,
  `URL`) zamiast API specyficznych dla Node, gdy oba są dostępne.
- **Dokumentuj pominięcia** za pomocą komentarzy `// skipIf bun: reason`.

## Antywzorce {#anti-patterns}

- Sprawdzanie **`process.platform === 'darwin'`** w testach, które
  powinny być przenośne. Przenieś logikę zależną od platformy do
  testowanego modułu, a następnie sprawdzaj zachowanie w sposób ogólny.
- **API dostępne wyłącznie w Bun w testach międzyśrodowiskowych** bez zabezpieczenia pomijającego —
  ukryta awaria w Node.
- **`__dirname` / `__filename`.** Zastąp je za pomocą
  `fileURLToPath(import.meta.url)`.

## Zobacz także {#see-also}

- [Przegląd testowania](./index.md)
- [Pakiet testowy](./testing-package.md) — API adaptera
- [Dokumentacja Bun](https://bun.sh/docs/cli/test)
- [Dokumentacja testów Deno](https://docs.deno.com/runtime/manual/basics/testing/)
