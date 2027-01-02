---
sidebar_position: 4
id: "de/testing/cross-runtime"
slug: "/de/docs/testing/cross-runtime"
title: "Runtime-übergreifendes Testen"
description: "Eine gemeinsame Testquelle, die unverändert unter Node, Bun und Deno läuft."
locale: "de"
canonicalId: "testing/cross-runtime"
canonicalSha256: "71cdd4f276796b97"
---

# Runtime-übergreifendes Testen {#cross-runtime-testing}

Zentrale Utility-Pakete (`common`, `eventemitter`, `msgpack`) und Titan selbst
unterstützen mehrere Runtimes (Node 22+, Bun 1.2+ und Deno 2.x für `common`,
`eventemitter` und `titan`; Vitest + Bun für `msgpack`):

| Runtime | Test-Runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (Vitest-kompatibel) |
| Deno 2.x | `Deno.test` |

Dieselbe Testquelle läuft in allen dreien, wenn sie über den
Runtime-Adapter von `@omnitron-dev/testing` geschrieben wird.

## Warum der Aufwand? {#why-bother}

| Grund | Wann |
| --- | ---- |
| **Runtime-Abweichungen erkennen** bei TS-Features (Decorators, Top-Level-Await, ESM-Auflösung) | Bibliotheksautoren |
| **Bun-spezifische Performance-Pfade validieren** ohne reine Node-Annahmen | Performance-kritischer Code |
| **In Denos Berechtigungsmodell ausführen**, um implizite Datei- und Netzwerkzugriffe aufzudecken | Sicherheitskritischer Code |

Für Anwendungscode (etwa eine Titan-App, die nur unter Node läuft) reicht eine
einzige Runtime aus. Für **Bibliotheken**, die von allen dreien genutzt werden,
bildet die Runtime-übergreifende Testschicht das Sicherheitsnetz.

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

`RUNTIME` ist einer der Werte `'node' | 'bun' | 'deno'` — nützlich für die
seltenen Runtime-spezifischen Assertions:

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

## Die Testsuite ausführen {#running-the-suite}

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

## Häufige Stolperfallen {#common-pitfalls}

### ESM-Auflösung {#esm-resolution}

Node + Bun + Deno unterstützen alle ESM, allerdings mit feinen Unterschieden:

| Feature | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| `node:`-Präfix | erforderlich | optional | erforderlich |
| `npm:`-Präfix | k. A. | k. A. | für npm erforderlich |
| TypeScript direkt | per Flag | ja | ja |
| Top-Level-Await | ja | ja | ja |

Bleiben Sie bei Imports für Built-ins konsequent beim `node:`-Präfix:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Vermeiden Sie ein einfaches `'path'` — das funktioniert unter Node + Bun, schlägt aber unter Deno fehl.

### Dateisystemzugriff {#file-system-access}

Deno erfordert explizite `--allow-read`- / `--allow-write`-Flags. Tests,
die auf das Dateisystem zugreifen, benötigen:

```bash
deno test --allow-read --allow-write test/...
```

Oder mit eingeschränktem Pfadbereich:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun haben kein Äquivalent — dort ist der Zugriff immer erlaubt.

### Prozess / Umgebung {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno benötigt `--allow-env` zum Lesen von `process.env`.

### Performance-APIs {#performance-apis}

`performance.now()` funktioniert auf allen dreien; `process.hrtime` gibt es
nur in Node. Verwenden Sie `performance` für Runtime-übergreifende Zeitmessungen:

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
oder `.skipIf`-Methoden. Damit eine Suite über Node, Bun und Deno hinweg
portabel bleibt, sichern Sie Runtime-spezifische Tests vor der Registrierung
oder innerhalb des Testrumpfs mit `RUNTIME` ab:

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

Vergleichen Sie lieber ein Perzentil als einen einzelnen Durchlauf oder den
Mittelwert: Eine einzige Scheduling-Verzögerung verschiebt den Mittelwert,
lässt den Median jedoch unberührt — und auf einer ausgelasteten Maschine macht
das den Unterschied aus, ob Sie den Code oder den Host messen. Führen Sie
alle drei Runtimes aus und vergleichen Sie: Bun gewinnt meist bei reiner
JS-Ausführung, Node bei der Reife des Ökosystems und Deno bei der Startzeit.

## Wo die Plattform selbst dies einsetzt {#where-the-platform-itself-uses-this}

In `v0.4.49` befinden sich Runtime-übergreifende Test-Runner in `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` und `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`) und `msgpack` (Vitest + `bun test`, ohne
Deno-Suite).

Titan deklariert `engines` für Node 22+ und Bun 1.2+ (mit Bun- und Deno-Runtime-Suites),
während der Omnitron-Daemon ausschließlich für Node ausgelegt ist (er setzt das
`child_process`- und Supervisionsmodell von Node voraus).

## Best Practices {#best-practices}

- **Standardmäßig Runtime-übergreifend** für Bibliothekspakete.
- **Node-only** für Anwendungscode, sofern die App nicht ausdrücklich
  auf Bun/Deno abzielt.
- **Verwenden Sie `node:`-Präfixe** überall für Built-ins.
- **Bevorzugen Sie Web-Standards** (Web Crypto, `fetch`, `performance`,
  `URL`) gegenüber Node-spezifischen APIs, wenn beides existiert.
- **Dokumentieren Sie Skips** mit `// skipIf bun: Grund`.

## Anti-Patterns {#anti-patterns}

- **`process.platform === 'darwin'`-Prüfungen** in Tests, die
  portabel sein sollten. Verlagern Sie plattformspezifische Logik in das
  zu testende Modul und prüfen Sie das Verhalten anschließend generisch.
- **Reine Bun-APIs in Runtime-übergreifenden Tests** ohne Skip-Guard —
  versteckter Fehlschlag unter Node.
- **`__dirname` / `__filename`.** Ersetzen Sie diese durch
  `fileURLToPath(import.meta.url)`.

## Siehe auch {#see-also}

- [Testübersicht](./index.md)
- [Testing-Paket](./testing-package.md) — Adapter-API
- [Bun-Dokumentation](https://bun.sh/docs/cli/test)
- [Deno-Test-Dokumentation](https://docs.deno.com/runtime/manual/basics/testing/)
