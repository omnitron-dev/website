---
sidebar_position: 4
id: "fr/testing/cross-runtime"
slug: "/fr/docs/testing/cross-runtime"
title: "Tests multi-runtimes"
description: "Une même source de tests exécutée sans modification sur Node, Bun et Deno."
locale: "fr"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Tests multi-runtimes {#cross-runtime-testing}

Les paquets utilitaires de la plateforme (`common`, `cuid`, `eventemitter`,
`msgpack`) ainsi que Titan lui-même ciblent trois runtimes :

| Runtime | Exécuteur de tests |
| ------- | ------------------ |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatible Vitest) |
| Deno 2.x | `Deno.test` |

La même source de tests s'exécute sur les trois lorsqu'elle est écrite
via l'adaptateur de runtime de `@omnitron-dev/testing`.

## Pourquoi s'en soucier {#why-bother}

| Pourquoi | Quand |
| -------- | ----- |
| **Détecter les divergences de runtime** sur les fonctionnalités TS (décorateurs, top-level await, résolution ESM) | Auteurs de bibliothèques |
| **Valider les chemins de performance spécifiques à Bun** sans suppositions propres à Node | Code critique en performance |
| **Exécuter sous le modèle de permissions de Deno** pour révéler les accès implicites aux fichiers ou au réseau | Code critique en sécurité |

Pour du code applicatif (une application Titan s'exécutant uniquement sur Node),
un seul runtime suffit. Pour les **bibliothèques** consommées par les trois,
la couche de tests multi-runtimes constitue le filet de sécurité.

## L'adaptateur {#the-adapter}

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

`RUNTIME` vaut `'node' | 'bun' | 'deno'` — utile pour les
rares assertions spécifiques à un runtime :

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

## Exécuter la suite {#running-the-suite}

Un même fichier, trois commandes :

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

En CI, exécutez les trois :

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Un test qui réussit sur les trois est portable.

## Pièges courants {#common-pitfalls}

### Résolution ESM {#esm-resolution}

Node, Bun et Deno prennent tous en charge ESM, mais avec de subtiles différences :

| Fonctionnalité | Node | Bun | Deno |
| -------------- | :--: | :-: | :--: |
| Préfixe `node:` | requis | optionnel | requis |
| Préfixe `npm:` | s/o | s/o | requis pour npm |
| TypeScript direct | via un flag | oui | oui |
| Top-level await | oui | oui | oui |

Tenez-vous-en aux imports préfixés par `node:` pour les modules intégrés :

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Évitez `'path'` nu — cela fonctionne sur Node et Bun, mais échoue sur Deno.

### Accès au système de fichiers {#file-system-access}

Deno exige explicitement `--allow-read` / `--allow-write`. Les tests
qui manipulent le système de fichiers nécessitent :

```bash
deno test --allow-read --allow-write test/...
```

Ou un périmètre restreint :

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node et Bun n'ont pas d'équivalent — ils autorisent toujours l'accès.

### Processus / Environnement {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno a besoin de `--allow-env` pour lire `process.env`.

### API de performance {#performance-apis}

`performance.now()` fonctionne sur les trois ; `process.hrtime` est
propre à Node. Utilisez `performance` pour des mesures de temps multi-runtimes :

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

Web Crypto est la voie universelle.

## Tests ignorés conditionnellement {#conditional-skips}

L'adaptateur de runtime Deno exporte `t.test` comme une simple fonction sans méthodes `.skip`
ni `.skipIf`. Pour garder une suite portable entre Node, Bun et Deno,
protégez les tests spécifiques à un runtime avec `RUNTIME` avant leur enregistrement ou à l'intérieur du
corps du test :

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

Documentez **pourquoi** un runtime est exclu dans un commentaire. Les tests ignorés sans explication finissent par se dégrader.

## Configuration au niveau de la suite {#suite-level-configuration}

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

## Benchmarks entre runtimes {#benchmarks-across-runtimes}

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

Comparez un centile plutôt qu'une exécution unique ou une moyenne : un retard
d'ordonnancement déplace une moyenne mais pas une médiane, et sur une machine chargée
c'est toute la différence entre mesurer le code et mesurer
l'hôte. Exécutez les trois runtimes et comparez — Bun l'emporte généralement sur le traitement JS
brut ; Node sur la maturité de l'écosystème ; Deno sur le temps de démarrage.

## Où la plateforme elle-même utilise cette approche {#where-the-platform-itself-uses-this}

Les paquets utilitaires (`common`, `cuid`, `eventemitter`,
`msgpack`) disposent de suites de tests multi-runtimes — les fichiers `test/cross/*.test.ts`
s'exécutent sur les trois matrices de CI.

Titan et Omnitron ciblent uniquement Node (Bun et Deno fonctionnent pour le
runtime ; le démon repose sur le modèle child_process de Node).

## Bonnes pratiques {#best-practices}

- **Privilégiez le multi-runtimes par défaut** pour les paquets de bibliothèques.
- **Node uniquement** pour le code applicatif, sauf si l'application cible
  explicitement Bun ou Deno.
- **Utilisez le préfixe `node:`** partout pour les modules intégrés.
- **Préférez les standards Web** (Web Crypto, `fetch`, `performance`,
  `URL`) aux API spécifiques à Node lorsque les deux existent.
- **Documentez les tests ignorés** avec `// skipIf bun: reason`.

## Anti-patterns {#anti-patterns}

- **Les vérifications `process.platform === 'darwin'`** dans des tests censés
  être portables. Déplacez la logique spécifique à la plateforme dans le
  module testé, puis vérifiez le comportement de manière générique.
- **Les API propres à Bun dans des tests multi-runtimes** sans garde d'exclusion —
  échec masqué sur Node.
- **`__dirname` / `__filename`.** Remplacez-les par
  `fileURLToPath(import.meta.url)`.

## Voir aussi {#see-also}

- [Aperçu des tests](./index.md)
- [Paquet testing](./testing-package.md) — API de l'adaptateur
- [Documentation Bun](https://bun.sh/docs/cli/test)
- [Documentation des tests Deno](https://docs.deno.com/runtime/manual/basics/testing/)
