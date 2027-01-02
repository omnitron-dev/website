---
sidebar_position: 4
id: "it/testing/cross-runtime"
slug: "/it/docs/testing/cross-runtime"
title: "Test cross-runtime"
description: "Un unico sorgente di test eseguibile senza modifiche su Node, Bun e Deno."
locale: "it"
canonicalId: "testing/cross-runtime"
canonicalSha256: "3766303dcf63630a"
---

# Test cross-runtime {#cross-runtime-testing}

I pacchetti di utilità principali (`common`, `eventemitter`, `msgpack`) e Titan stesso
supportano più runtime (Node 22+, Bun 1.2+ e Deno 2.x per `common`,
`eventemitter` e `titan`; Vitest + Bun per `msgpack`):

| Runtime | Test runner |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatibile con vitest) |
| Deno 2.x | `Deno.test` |

Lo stesso sorgente di test viene eseguito su tutti e tre quando è scritto tramite
l'adattatore di runtime di `@omnitron-dev/testing`.

## Perché farlo {#why-bother}

| Perché | Quando |
| ------ | ------ |
| **Individuare divergenze tra runtime** nelle funzionalità TS (decoratori, top-level await, risoluzione ESM) | Autori di librerie |
| **Validare percorsi ad alte prestazioni specifici di Bun** senza presupposti legati solo a Node | Codice critico per le prestazioni |
| **Eseguire sul modello a permessi di Deno** per far emergere accessi impliciti a file o rete | Codice critico per la sicurezza |

Per il codice applicativo (un'app Titan eseguita solo su Node), un solo
runtime è sufficiente. Per le **librerie** consumate da tutti e tre, il
livello di test cross-runtime costituisce la rete di sicurezza.

## L'adattatore {#the-adapter}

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

## Esecuzione della suite {#running-the-suite}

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

Un test che supera l'esecuzione su tutti e tre è portabile.

## Insidie comuni {#common-pitfalls}

### Risoluzione ESM {#esm-resolution}

Node + Bun + Deno supportano tutti ESM, ma con sottili differenze:

| Funzionalità | Node | Bun | Deno |
| ------------ | :--: | :-: | :--: |
| Prefisso `node:` | obbligatorio | opzionale | obbligatorio |
| Prefisso `npm:` | n/d | n/d | obbligatorio per npm |
| TypeScript diretto | con flag | sì | sì |
| Top-level await | sì | sì | sì |

Attieniti agli import con prefisso `node:` per i moduli built-in:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evita `'path'` senza prefisso — funziona su Node + Bun, ma fallisce su Deno.

### Accesso al file system {#file-system-access}

Deno richiede esplicitamente `--allow-read` / `--allow-write`. I test
che accedono al FS necessitano di:

```bash
deno test --allow-read --allow-write test/...
```

Oppure limita l'ambito:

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

Deno richiede `--allow-env` per le letture da `process.env`.

### API Performance {#performance-apis}

`performance.now()` funziona su tutti e tre; `process.hrtime` è
specifico di Node. Usa `performance` per le misurazioni temporali cross-runtime:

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

## Esclusioni condizionali {#conditional-skips}

L'adattatore di runtime di Deno esporta `t.test` come funzione semplice senza i metodi `.skip`
o `.skipIf`. Per mantenere una suite portabile tra Node, Bun e Deno,
proteggi i test specifici di un runtime con `RUNTIME` prima della registrazione o all'interno del
corpo del test:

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

Documenta in un commento **perché** un runtime viene escluso. Gli skip senza spiegazione si deteriorano nel tempo.

## Configurazione a livello di suite {#suite-level-configuration}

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

Confronta un percentile anziché una singola esecuzione o una media: un singolo ritardo
di scheduling sposta la media ma non sposta la mediana, e su una macchina carica
questa è la differenza tra misurare il codice e misurare l'host.
Esegui tutti e tre i runtime e confrontali — Bun di solito vince nel lavoro JS puro;
Node vince per maturità dell'ecosistema; Deno vince nel tempo di avvio.

## Dove la piattaforma stessa lo utilizza {#where-the-platform-itself-uses-this}

Nella `v0.4.51`, i runner di test cross-runtime si trovano in `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` e `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`) e `msgpack` (Vitest + `bun test`, nessuna
suite Deno).

Titan dichiara `engines` per Node 22+ e Bun 1.2+ (con suite di runtime Bun e
Deno), mentre il daemon Omnitron è solo per Node (presuppone il modello di
`child_process` e supervisione di Node).

## Best practice {#best-practices}

- **Imposta il cross-runtime come predefinito** per i pacchetti di libreria.
- **Solo Node** per il codice applicativo, a meno che l'app non abbia esplicitamente
  come target Bun/Deno.
- **Usa i prefissi `node:`** per i moduli built-in ovunque.
- **Preferisci gli standard Web** (Web Crypto, `fetch`, `performance`,
  `URL`) rispetto alle API specifiche di Node quando esistono entrambi.
- **Documenta gli skip** con `// skipIf bun: reason`.

## Anti-pattern {#anti-patterns}

- **Controlli `process.platform === 'darwin'`** nei test che
  dovrebbero essere portabili. Sposta la logica specifica della piattaforma nel
  modulo sottoposto a test, quindi verifica il comportamento in modo generico.
- **API specifiche di Bun nei test cross-runtime** senza guardia di skip —
  fallimento nascosto su Node.
- **`__dirname` / `__filename`.** Sostituiscili con
  `fileURLToPath(import.meta.url)`.

## Vedi anche {#see-also}

- [Panoramica sui test](./index.md)
- [Pacchetto di testing](./testing-package.md) — API dell'adattatore
- [Documentazione di Bun](https://bun.sh/docs/cli/test)
- [Documentazione dei test di Deno](https://docs.deno.com/runtime/manual/basics/testing/)
