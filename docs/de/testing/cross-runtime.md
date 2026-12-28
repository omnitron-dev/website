---
sidebar_position: 4
id: "de/testing/cross-runtime"
slug: "/de/docs/testing/cross-runtime"
title: "Runtime-übergreifendes Testen"
description: "Eine Testquelle, die unverändert unter Node, Bun und Deno läuft."
locale: "de"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Runtime-übergreifendes Testen {#cross-runtime-testing}

Die Utility-Pakete der Plattform (`common`, `cuid`, `eventemitter`,
`msgpack`) sowie Titan selbst unterstützen drei Runtimes:

| Runtime | Test-Runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (Vitest-kompatibel) |
| Deno 2.x | `Deno.test` |

Dieselbe Testquelle läuft in allen dreien, wenn sie über den
Runtime-Adapter von `@omnitron-dev/testing` geschrieben wird.

## Warum sich der Aufwand lohnt {#why-bother}

| Grund | Wann |
| --- | ---- |
| **Runtime-Abweichungen bei TS-Features erkennen** (Decorators, Top-Level-Await, ESM-Auflösung) | Bibliotheksautoren |
| **Bun-spezifische Performance-Pfade validieren** ohne reine Node-Annahmen | Performance-kritischer Code |
| **Mit dem Berechtigungsmodell von Deno ausführen**, um implizite Datei- oder Netzwerkzugriffe aufzudecken | Sicherheitskritischer Code |

Für Anwendungscode (eine Titan-App, die nur unter Node läuft) reicht eine
Runtime aus. Für **Bibliotheken**, die in allen drei Runtimes genutzt werden, bildet
die Runtime-übergreifende Testschicht das Sicherheitsnetz.

## Der Adapter {#the-adapter}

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

`RUNTIME` ist einer der Werte `'node' | 'bun' | 'deno'` — nützlich für
seltene Runtime-spezifische Assertions:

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

## Die Suite ausführen {#running-the-suite}

Dieselbe Datei, drei Befehle:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

Führen Sie in der CI alle drei aus:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Ein Test, der auf allen dreien besteht, ist portabel.

## Häufige Fallstricke {#common-pitfalls}

### ESM-Auflösung {#esm-resolution}

Node + Bun + Deno unterstützen alle ESM, jedoch mit feinen Unterschieden:

| Feature | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:` Präfix | erforderlich | optional | erforderlich |
| `npm:` Präfix | n. v. | n. v. | für npm erforderlich |
| TypeScript direkt | per Flag | ja | ja |
| Top-Level-Await | ja | ja | ja |

Bleiben Sie bei Built-ins bei Imports mit `node:`-Präfix:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Vermeiden Sie ein bloßes `'path'` — funktioniert unter Node + Bun, schlägt unter Deno fehl.

### Dateisystemzugriff {#file-system-access}

Deno erfordert explizite Flags `--allow-read` / `--allow-write`. Tests,
die auf das Dateisystem zugreifen, benötigen:

```bash
deno test --allow-read --allow-write test/...
```

Oder eingeschränkt:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun kennen kein Äquivalent — sie erlauben den Zugriff immer.

### Prozess / Umgebung {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno benötigt `--allow-env` für Lesezugriffe auf `process.env`.

### Performance-APIs {#performance-apis}

`performance.now()` funktioniert in allen dreien; `process.hrtime` ist
Node-exklusiv. Verwenden Sie `performance` für Runtime-übergreifende Zeitmessungen:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Crypto {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto ist der universelle Weg.

## Bedingtes Überspringen {#conditional-skips}

Der Deno-Runtime-Adapter exportiert `t.test` als einfache Funktion ohne `.skip`-
oder `.skipIf`-Methoden. Um eine Suite über Node, Bun und Deno hinweg portabel zu halten,
schützen Sie Runtime-spezifische Tests vor der Registrierung oder im Testrumpf
mit `RUNTIME`:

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

Dokumentieren Sie in einem Kommentar, **warum** eine Runtime ausgeschlossen wird. Skips ohne Begründung veralten unbemerkt.

## Suite-Konfiguration {#suite-level-configuration}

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

## Benchmarks über mehrere Runtimes hinweg {#benchmarks-across-runtimes}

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

Vergleichen Sie ein Perzentil statt eines einzelnen Durchlaufs oder eines Mittelwerts: Eine einzelne
Scheduling-Verzögerung verschiebt den Mittelwert, nicht aber den Median, und auf einer ausgelasteten Maschine
macht genau das den Unterschied zwischen dem Messen des Codes und dem Messen des
Hosts aus. Führen Sie alle drei Runtimes aus und vergleichen Sie — Bun gewinnt meist bei reiner
JS-Rechenarbeit; Node punktet bei der Reife des Ökosystems; Deno überzeugt bei der Startzeit.

## Wo die Plattform dies selbst einsetzt {#where-the-platform-itself-uses-this}

Die Utility-Pakete (`common`, `cuid`, `eventemitter`,
`msgpack`) verfügen über Runtime-übergreifende Test-Suiten — Dateien unter `test/cross/*.test.ts`
laufen auf allen drei CI-Matrizen.

Titan + Omnitron zielen nur auf Node ab (Bun + Deno funktionieren für die
Runtime; der Daemon setzt das child_process-Modell von Node voraus).

## Best Practices {#best-practices}

- **Standardmäßig Runtime-übergreifend** für Bibliothekspakete entwickeln.
- **Nur Node** für Anwendungscode, sofern die App nicht ausdrücklich
  auf Bun/Deno abzielt.
- **Überall `node:`-Präfixe** für Built-ins verwenden.
- **Web-Standards bevorzugen** (Web Crypto, `fetch`, `performance`,
  `URL`) gegenüber Node-spezifischen APIs, wenn beide existieren.
- **Skips dokumentieren** mit `// skipIf bun: reason`.

## Anti-Patterns {#anti-patterns}

- **`process.platform === 'darwin'`-Prüfungen** in Tests, die
  portabel sein sollten. Verlagern Sie plattformspezifische Logik in das
  getestete Modul und prüfen Sie das Verhalten anschließend generisch.
- **Bun-exklusive API in Runtime-übergreifenden Tests** ohne Skip-Guard —
  versteckter Fehler unter Node.
- **`__dirname` / `__filename`.** Ersetzen Sie diese durch
  `fileURLToPath(import.meta.url)`.

## Siehe auch {#see-also}

- [Test-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) — Adapter-API
- [Bun-Dokumentation](https://bun.sh/docs/cli/test)
- [Deno-Test-Dokumentation](https://docs.deno.com/runtime/manual/basics/testing/)
