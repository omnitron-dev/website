---
sidebar_position: 4
id: "it/testing/cross-runtime"
slug: "/it/docs/testing/cross-runtime"
title: "Test cross-runtime"
description: "Un unico sorgente di test eseguito senza modifiche su Node, Bun e Deno."
locale: "it"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Test cross-runtime {#cross-runtime-testing}

I pacchetti di utilità della piattaforma (`common`, `cuid`, `eventemitter`,
`msgpack`) e la stessa Titan supportano tre runtime:

| Runtime | Test runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatibile con vitest) |
| Deno 2.x | `Deno.test` |

Lo stesso sorgente di test viene eseguito su tutti e tre quando è scritto
tramite l'adapter runtime di `@omnitron-dev/testing`.

## Perché farlo {#why-bother}

| Perché | Quando |
| --- | ---- |
| **Intercettare divergenze tra runtime** nelle funzionalità TS (decoratori, top-level await, risoluzione ESM) | Autori di librerie |
| **Validare i percorsi prestazionali specifici di Bun** senza assunzioni legate solo a Node | Codice critico per le prestazioni |
| **Eseguire sul modello a permessi di Deno** per far emergere accessi impliciti a file o rete | Codice critico per la sicurezza |

Per il codice applicativo (un'app Titan in esecuzione solo su Node), un singolo
runtime è sufficiente. Per le **librerie** utilizzate su tutti e tre, il livello
di test cross-runtime rappresenta la rete di sicurezza.

## L'adapter {#the-adapter}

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

`RUNTIME` assume uno dei valori `'node' | 'bun' | 'deno'` — utile per le
rare asserzioni specifiche di un runtime:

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

## Eseguire la suite {#running-the-suite}

Stesso file, tre comandi:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

In CI, eseguili tutti e tre:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Un test che supera tutti e tre i runtime è portabile.

## Insidie comuni {#common-pitfalls}

### Risoluzione ESM {#esm-resolution}

Node + Bun + Deno supportano tutti ESM, ma con sottili differenze:

| Funzionalità | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefisso `node:` | obbligatorio | opzionale | obbligatorio |
| Prefisso `npm:` | n/d | n/d | obbligatorio per npm |
| TypeScript direttamente | con flag | sì | sì |
| Top-level await | sì | sì | sì |

Attieniti agli import con prefisso `node:` per i moduli built-in:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evita `'path'` senza prefisso — funziona su Node + Bun, fallisce su Deno.

### Accesso al file system {#file-system-access}

Deno richiede flag espliciti `--allow-read` / `--allow-write`. I test
che accedono al FS necessitano di:

```bash
deno test --allow-read --allow-write test/...
```

Oppure delimita l'ambito:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun non hanno un equivalente — consentono sempre l'accesso.

### Processo / Ambiente {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno richiede `--allow-env` per le letture di `process.env`.

### API Performance {#performance-apis}

`performance.now()` funziona su tutti e tre; `process.hrtime` è
specifico di Node. Usa `performance` per misurazioni temporali cross-runtime:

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

Web Crypto è la soluzione universale.

## Skip condizionali {#conditional-skips}

L'adapter runtime per Deno esporta `t.test` come una semplice funzione senza
i metodi `.skip` o `.skipIf`. Per mantenere una suite portabile tra Node, Bun e Deno,
proteggi i test specifici di un runtime con `RUNTIME` prima di registrarli oppure
all'interno del corpo del test:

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

Documenta **perché** un runtime è escluso in un commento. Gli skip senza spiegazione diventano obsoleti.

## Configurazione a livello di suite {#suite-level-configuration}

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

## Benchmark tra runtime {#benchmarks-across-runtimes}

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

Confronta un percentile anziché una singola esecuzione o una media: un singolo
ritardo di scheduling sposta la media ma non sposta la mediana, e su una macchina
sotto carico questa è la differenza tra misurare il codice e misurare l'host.
Esegui tutti e tre i runtime e confrontali — Bun di solito vince sull'esecuzione
JS pura; Node vince per maturità dell'ecosistema; Deno vince sul tempo di avvio.

## Dove la piattaforma stessa utilizza questo approccio {#where-the-platform-itself-uses-this}

I pacchetti di utilità (`common`, `cuid`, `eventemitter`,
`msgpack`) dispongono di suite di test cross-runtime — i file `test/cross/*.test.ts`
vengono eseguiti su tutte e tre le matrici CI.

Titan + Omnitron hanno come target solo Node (Bun + Deno funzionano per il
runtime; il daemon presuppone il modello `child_process` di Node).

## Best practice {#best-practices}

- **Usa il cross-runtime come impostazione predefinita** per i pacchetti libreria.
- **Solo Node** per il codice applicativo, a meno che l'app non abbia
  esplicitamente come target Bun/Deno.
- **Usa i prefissi `node:`** ovunque per i moduli built-in.
- **Preferisci gli standard Web** (Web Crypto, `fetch`, `performance`,
  `URL`) rispetto alle API specifiche di Node quando esistono entrambi.
- **Documenta gli skip** con `// skipIf bun: reason`.

## Anti-pattern {#anti-patterns}

- Controlli **`process.platform === 'darwin'`** in test che dovrebbero
  essere portabili. Sposta la logica specifica della piattaforma nel
  modulo sotto test, poi verifica il comportamento in modo generico.
- **API specifiche di Bun in test cross-runtime** senza guardia di skip —
  fallimento nascosto su Node.
- **`__dirname` / `__filename`.** Sostituiscili con
  `fileURLToPath(import.meta.url)`.

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md)
- [Pacchetto testing](./testing-package.md) — API dell'adapter
- [Documentazione di Bun](https://bun.sh/docs/cli/test)
- [Documentazione dei test Deno](https://docs.deno.com/runtime/manual/basics/testing/)
