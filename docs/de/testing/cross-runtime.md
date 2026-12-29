---
sidebar_position: 4
id: "de/testing/cross-runtime"
slug: "/de/docs/testing/cross-runtime"
title: "Runtime-übergreifendes Testing"
description: "Eine gemeinsame Testquelle, die unverändert unter Node, Bun und Deno ausgeführt wird."
locale: "de"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Runtime-übergreifendes Testing {#cross-runtime-testing}

Die Utility-Pakete der Plattform (`common`, `cuid`, `eventemitter`, `msgpack`) sowie Titan selbst unterstützen drei Runtimes:

| Runtime | Test-Runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (Vitest-kompatibel) |
| Deno 2.x | `Deno.test` |

Dieselbe Testquelle läuft in allen drei Runtimes, wenn sie über den Runtime-Adapter von `@omnitron-dev/testing` geschrieben wird.

## Warum sich der Aufwand lohnt {#why-bother}

| Warum | Wann |
| --- | ---- |
| **Runtime-Abweichungen erkennen** bei TS-Features (Decorators, Top-Level-Await, ESM-Auflösung) | Autoren von Bibliotheken |
| **Bun-spezifische Performance-Pfade validieren** ohne reine Node-Annahmen | Performance-kritischer Code |
| **Im Berechtigungsmodell von Deno ausführen**, um implizite Datei-/Netzwerkzugriffe aufzudecken | Sicherheitskritischer Code |

Für Anwendungscode (eine Titan-App, die nur auf Node läuft) reicht eine einzige Runtime aus. Für **Bibliotheken**, die von allen drei Runtimes verwendet werden, dient die Runtime-übergreifende Testschicht als Sicherheitsnetz.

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

`RUNTIME` hat einen der Werte `'node' | 'bun' | 'deno'` — nützlich für die seltenen Runtime-spezifischen Assertions:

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

## Die Test-Suite ausführen {#running-the-suite}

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

Ein Test, der auf allen drei Runtimes besteht, ist portabel.

## Häufige Fallstricke {#common-pitfalls}

### ESM-Auflösung {#esm-resolution}

Node, Bun und Deno unterstützen alle ESM, allerdings mit feinen Unterschieden:

| Feature | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:`-Präfix | erforderlich | optional | erforderlich |
| `npm:`-Präfix | n. v. | n. v. | für npm erforderlich |
| TypeScript direkt | per Flag | ja | ja |
| Top-Level-Await | ja | ja | ja |

Verwenden Sie für Built-in-Module konsequent Imports mit dem Präfix `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Vermeiden Sie reines `'path'` — das funktioniert unter Node und Bun, schlägt aber unter Deno fehl.

### Dateisystemzugriff {#file-system-access}

Deno erfordert explizite Flags wie `--allow-read` / `--allow-write`. Tests, die auf das Dateisystem zugreifen, benötigen:

```bash
deno test --allow-read --allow-write test/...
```

Oder eingegrenzt:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Unter Node und Bun gibt es kein Äquivalent — dort ist der Zugriff immer erlaubt.

### Prozess / Umgebung {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno benötigt `--allow-env` für Lesezugriffe auf `process.env`.

### Performance-APIs {#performance-apis}

`performance.now()` funktioniert in allen drei Runtimes; `process.hrtime` existiert nur in Node. Verwenden Sie `performance` für Runtime-übergreifende Zeitmessungen:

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

Der Deno-Runtime-Adapter exportiert `t.test` als einfache Funktion ohne `.skip`- oder `.skipIf`-Methoden. Damit eine Suite über Node, Bun und Deno hinweg portabel bleibt, sichern Sie Runtime-spezifische Tests vor der Registrierung oder innerhalb des Testkörpers mit `RUNTIME` ab:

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

Dokumentieren Sie in einem Kommentar, **warum** eine Runtime ausgeschlossen wird. Übersprungene Tests ohne Begründung veralten unbemerkt.

## Konfiguration auf Suite-Ebene {#suite-level-configuration}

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

## Benchmarks über Runtimes hinweg {#benchmarks-across-runtimes}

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

Vergleichen Sie ein Perzentil statt eines einzelnen Durchlaufs oder eines Mittelwerts: Eine einzelne Scheduling-Verzögerung verschiebt den Mittelwert, nicht aber den Median — und auf einem ausgelasteten System macht genau das den Unterschied zwischen der Messung des Codes und der Messung des Hosts aus. Führen Sie alle drei Runtimes aus und vergleichen Sie: Bun ist meist bei reiner JS-Ausführung am schnellsten; Node punktet bei der Reife des Ökosystems; Deno überzeugt bei der Startzeit.

## Wo die Plattform dies selbst einsetzt {#where-the-platform-itself-uses-this}

Die Utility-Pakete (`common`, `cuid`, `eventemitter`, `msgpack`) führen Runtime-übergreifende Test-Suites über `test/*.spec.ts` (sowie `test/runtime/{bun,deno}-all.test.ts` in `common` und `eventemitter`) in den CI-Matrizen aus.

Titan und Omnitron zielen ausschließlich auf Node ab (Bun und Deno funktionieren zwar als Runtime; der Daemon setzt jedoch das child_process-Modell von Node voraus).

## Best Practices {#best-practices}

- **Standardmäßig Runtime-übergreifend** für Bibliothekspakete entwickeln.
- **Nur für Node** bei Anwendungscode, sofern die App nicht ausdrücklich auf Bun/Deno abzielt.
- **Überall `node:`-Präfixe** für Built-in-Module verwenden.
- **Webstandards bevorzugen** (Web Crypto, `fetch`, `performance`, `URL`) gegenüber Node-spezifischen APIs, wenn beide existieren.
- **Übersprungene Tests dokumentieren** mit `// skipIf bun: reason`.

## Anti-Patterns {#anti-patterns}

- **`process.platform === 'darwin'`-Prüfungen** in Tests, die portabel sein sollten. Verlagern Sie plattformspezifische Logik in das zu testende Modul und prüfen Sie das Verhalten anschließend generisch.
- **Reine Bun-APIs in Runtime-übergreifenden Tests** ohne Skip-Guard — führt zu versteckten Fehlern unter Node.
- **`__dirname` / `__filename`.** Durch `fileURLToPath(import.meta.url)` ersetzen.

## Siehe auch {#see-also}

- [Testing-Übersicht](./index.md)
- [Testing-Paket](./testing-package.md) — Adapter-API
- [Bun-Dokumentation](https://bun.sh/docs/cli/test)
- [Deno-Test-Dokumentation](https://docs.deno.com/runtime/manual/basics/testing/)
