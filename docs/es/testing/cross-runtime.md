---
sidebar_position: 4
id: "es/testing/cross-runtime"
slug: "/es/docs/testing/cross-runtime"
title: "Pruebas entre runtimes"
description: "Un único código fuente de pruebas ejecutándose sin cambios en Node, Bun y Deno."
locale: "es"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Pruebas entre runtimes {#cross-runtime-testing}

Los paquetes de utilidades de la plataforma (`common`, `cuid`, `eventemitter`,
`msgpack`) y el propio Titan están orientados a tres runtimes:

| Runtime | Ejecutor de pruebas |
| ------- | ------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatible con vitest) |
| Deno 2.x | `Deno.test` |

El mismo código fuente de pruebas se ejecuta en los tres cuando se escribe
a través del adaptador de runtime de `@omnitron-dev/testing`.

## Por qué vale la pena {#why-bother}

| Por qué | Cuándo |
| ------- | ------ |
| **Detectar divergencias entre runtimes** en características de TS (decoradores, top-level await, resolución ESM) | Autores de bibliotecas |
| **Validar rutas de rendimiento específicas de Bun** sin suposiciones exclusivas de Node | Código crítico en rendimiento |
| **Ejecutar sobre el modelo de permisos de Deno** para detectar accesos implícitos a archivos o red | Código crítico en seguridad |

Para código de aplicación (una aplicación Titan que se ejecuta solo en Node),
un único runtime es suficiente. Para **bibliotecas** consumidas por los tres,
la capa de pruebas entre runtimes es la red de seguridad.

## El adaptador {#the-adapter}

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

`RUNTIME` es uno de `'node' | 'bun' | 'deno'` — útil para las
pocas aserciones específicas de un runtime:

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

## Ejecución de la suite {#running-the-suite}

El mismo archivo, tres comandos:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

En CI, ejecuta los tres:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Una prueba que pasa en los tres es portable.

## Problemas comunes {#common-pitfalls}

### Resolución ESM {#esm-resolution}

Node + Bun + Deno admiten ESM, pero con diferencias sutiles:

| Característica | Node | Bun | Deno |
| -------------- | :--: | :-: | :--: |
| Prefijo `node:` | obligatorio | opcional | obligatorio |
| Prefijo `npm:` | n/d | n/d | obligatorio para npm |
| TypeScript directamente | mediante flag | sí | sí |
| Top-level await | sí | sí | sí |

Mantente en importaciones con el prefijo `node:` para los módulos integrados:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evita `'path'` sin prefijo — funciona en Node + Bun, falla en Deno.

### Acceso al sistema de archivos {#file-system-access}

Deno requiere `--allow-read` / `--allow-write` de forma explícita. Las pruebas
que tocan el sistema de archivos necesitan:

```bash
deno test --allow-read --allow-write test/...
```

O bien limitar el alcance:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun no tienen equivalente — siempre lo permiten.

### Proceso / Entorno {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno necesita `--allow-env` para las lecturas de `process.env`.

### APIs de rendimiento {#performance-apis}

`performance.now()` funciona en los tres; `process.hrtime` es
exclusivo de Node. Usa `performance` para mediciones de tiempo entre runtimes:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Criptografía {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto es la ruta universal.

## Omisiones condicionales {#conditional-skips}

El adaptador de runtime de Deno exporta `t.test` como una función simple sin métodos
`.skip` ni `.skipIf`. Para mantener una suite portable entre Node, Bun y Deno,
protege las pruebas específicas de un runtime con `RUNTIME` antes de registrarlas o dentro del
cuerpo de la prueba:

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

Documenta **por qué** se excluye un runtime en un comentario. Las omisiones sin explicación se vuelven obsoletas.

## Configuración a nivel de suite {#suite-level-configuration}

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

Compara un percentil en lugar de una única ejecución o una media: un retraso de
planificación altera la media pero no la mediana, y en una máquina con carga
esa es la diferencia entre medir el código y medir el
host. Ejecuta los tres runtimes y compara — Bun suele ganar en trabajo JS
puro; Node gana en madurez del ecosistema; Deno gana en tiempo de arranque.

## Dónde lo utiliza la propia plataforma {#where-the-platform-itself-uses-this}

Los paquetes de utilidades (`common`, `cuid`, `eventemitter`,
`msgpack`) tienen suites de pruebas entre runtimes — los archivos
`test/cross/*.test.ts` se ejecutan en las tres matrices de CI.

Titan + Omnitron apuntan solo a Node (Bun + Deno funcionan para el
runtime; el daemon asume el modelo `child_process` de Node).

## Mejores prácticas {#best-practices}

- **Usa pruebas entre runtimes por defecto** para paquetes de bibliotecas.
- **Solo Node** para código de aplicación, a menos que la aplicación apunte explícitamente
  a Bun/Deno.
- **Usa prefijos `node:`** para módulos integrados en todas partes.
- **Prefiere estándares web** (Web Crypto, `fetch`, `performance`,
  `URL`) frente a APIs específicas de Node cuando existan ambos.
- **Documenta las omisiones** con `// skipIf bun: reason`.

## Antipatrones {#anti-patterns}

- **Comprobaciones `process.platform === 'darwin'`** en pruebas que
  deberían ser portables. Mueve la lógica específica de plataforma al
  módulo bajo prueba y luego verifica el comportamiento de forma genérica.
- **APIs exclusivas de Bun en pruebas entre runtimes** sin guarda de omisión —
  fallo oculto en Node.
- **`__dirname` / `__filename`.** Reemplázalos por
  `fileURLToPath(import.meta.url)`.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — API del adaptador
- [Documentación de Bun](https://bun.sh/docs/cli/test)
- [Documentación de Deno test](https://docs.deno.com/runtime/manual/basics/testing/)
