---
sidebar_position: 4
id: "fr/testing/cross-runtime"
slug: "/fr/docs/testing/cross-runtime"
title: "Tests multi-runtimes"
description: "Une seule source de tests exécutée sans modification sur Node, Bun et Deno."
locale: "fr"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Tests multi-runtimes {#cross-runtime-testing}

Les paquets utilitaires de la plateforme (`common`, `cuid`, `eventemitter`,
`msgpack`) ainsi que Titan lui-même ciblent trois runtimes :

| Runtime | Exécuteur de tests |
| ------- | ------------------ |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatible Vitest) |
| Deno 2.x | `Deno.test` |

La même source de tests s'exécute dans les trois environnements lorsqu'elle est écrite
via l'adaptateur de runtime de `@omnitron-dev/testing`.

## Pourquoi s'en soucier {#why-bother}

| Pourquoi | Quand |
| -------- | ----- |
| **Détecter les divergences de runtime** dans les fonctionnalités TS (décorateurs, top-level await, résolution ESM) | Auteurs de bibliothèques |
| **Valider les chemins d'exécution performants propres à Bun** sans hypothèses spécifiques à Node | Code critique pour les performances |
| **Exécuter avec le modèle de permissions de Deno** pour révéler les accès implicites aux fichiers ou au réseau | Code critique pour la sécurité |

Pour du code applicatif (une application Titan exécutée uniquement sur Node), un seul
runtime suffit. Pour les **bibliothèques** consommées par les trois, la
couche de tests multi-runtimes constitue votre filet de sécurité.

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

`RUNTIME` est l'une des valeurs `'node' | 'bun' | 'deno'` — utile pour les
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

## Exécuter la suite de tests {#running-the-suite}

Même fichier, trois commandes :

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
| Préfixe `npm:` | n/a | n/a | requis pour npm |
| TypeScript directement | avec drapeau | oui | oui |
| Top-level await | oui | oui | oui |

Tenez-vous-en aux imports préfixés par `node:` pour les modules intégrés :

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Évitez `'path'` sans préfixe — cela fonctionne sur Node et Bun, mais échoue sur Deno.

### Accès au système de fichiers {#file-system-access}

Deno exige explicitement `--allow-read` / `--allow-write`. Les tests
qui accèdent au système de fichiers nécessitent :

```bash
deno test --allow-read --allow-write test/...
```

Ou restreignez la portée :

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

Deno nécessite `--allow-env` pour les lectures de `process.env`.

### API de performance {#performance-apis}

`performance.now()` fonctionne sur les trois ; `process.hrtime` est
propre à Node. Utilisez `performance` pour des mesures de temps multi-runtimes :

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Cryptographie {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto est l'approche universelle.

## Tests ignorés conditionnellement {#conditional-skips}

L'adaptateur de runtime Deno exporte `t.test` comme une simple fonction sans méthodes `.skip`
ni `.skipIf`. Pour garder une suite portable entre Node, Bun et Deno,
protégez les tests spécifiques à un runtime avec `RUNTIME` avant l'enregistrement ou à l'intérieur du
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

Documentez **pourquoi** un runtime est exclu dans un commentaire. Les tests ignorés sans explication finissent par devenir obsolètes.

## Configuration au niveau de la suite {#suite-level-configuration}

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

Comparez un centile plutôt qu'une exécution unique ou une moyenne : un seul délai
d'ordonnancement déplace une moyenne sans déplacer une médiane, et sur une machine chargée,
c'est toute la différence entre mesurer le code et mesurer l'hôte.
Exécutez les trois runtimes et comparez — Bun l'emporte généralement sur le travail JS
brut ; Node l'emporte sur la maturité de l'écosystème ; Deno l'emporte sur le temps de démarrage.

## Où la plateforme elle-même utilise cette approche {#where-the-platform-itself-uses-this}

Les paquets utilitaires (`common`, `cuid`, `eventemitter`, `msgpack`) exécutent
des suites de tests multi-runtimes via `test/*.spec.ts` (et
`test/runtime/{bun,deno}-all.test.ts` dans `common` et `eventemitter`) à travers les
matrices CI.

Titan et Omnitron ciblent Node uniquement (Bun et Deno fonctionnent pour le
runtime ; le démon suppose le modèle `child_process` de Node).

## Bonnes pratiques {#best-practices}

- **Adoptez le multi-runtime par défaut** pour les paquets de bibliothèques.
- **Limitez-vous à Node uniquement** pour le code applicatif, sauf si l'application
  cible explicitement Bun/Deno.
- **Utilisez les préfixes `node:`** partout pour les modules intégrés.
- **Privilégiez les standards Web** (Web Crypto, `fetch`, `performance`,
  `URL`) aux API propres à Node lorsque les deux existent.
- **Documentez les exclusions** avec `// skipIf bun: reason`.

## Anti-patterns {#anti-patterns}

- **Les vérifications `process.platform === 'darwin'`** dans des tests qui
  devraient être portables. Déplacez la logique spécifique à la plateforme dans le
  module testé, puis vérifiez le comportement de manière générique.
- **Une API propre à Bun dans des tests multi-runtimes** sans garde d'exclusion —
  échec caché sur Node.
- **`__dirname` / `__filename`.** Remplacez-les par
  `fileURLToPath(import.meta.url)`.

## Voir aussi {#see-also}

- [Présentation des tests](./index.md)
- [Paquet de tests](./testing-package.md) — API de l'adaptateur
- [Documentation de Bun](https://bun.sh/docs/cli/test)
- [Documentation des tests Deno](https://docs.deno.com/runtime/manual/basics/testing/)
