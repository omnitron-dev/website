---
sidebar_position: 4
id: "es/testing/cross-runtime"
slug: "/es/docs/testing/cross-runtime"
title: "Pruebas entre entornos de ejecución"
description: "Un único código fuente de pruebas ejecutándose sin cambios en Node, Bun y Deno."
locale: "es"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Pruebas entre entornos de ejecución {#cross-runtime-testing}

Los paquetes de utilidades de la plataforma (`common`, `cuid`, `eventemitter`,
`msgpack`) y el propio Titan apuntan a tres entornos de ejecución:

| Entorno de ejecución | Ejecutor de pruebas |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatible con Vitest) |
| Deno 2.x | `Deno.test` |

El mismo código fuente de pruebas se ejecuta en los tres cuando se escribe a través del
adaptador de entorno de ejecución de `@omnitron-dev/testing`.

## Por qué vale la pena {#why-bother}

| Por qué | Cuándo |
| --- | ---- |
| **Detectar divergencias entre entornos de ejecución** en características de TS (decoradores, await de nivel superior, resolución de ESM) | Autores de bibliotecas |
| **Validar rutas de rendimiento específicas de Bun** sin suposiciones exclusivas de Node | Código crítico para el rendimiento |
| **Ejecutar bajo el modelo de permisos de Deno** para revelar accesos implícitos a archivos o red | Código crítico para la seguridad |

Para código de aplicación (una aplicación Titan que se ejecuta solo en Node), un
entorno de ejecución es suficiente. Para **bibliotecas** consumidas por los tres, la
capa de pruebas entre entornos de ejecución es la red de seguridad.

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
escasas aserciones específicas de un entorno de ejecución:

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

Mismo archivo, tres comandos:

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

## Errores comunes {#common-pitfalls}

### Resolución de ESM {#esm-resolution}

Node, Bun y Deno admiten ESM, pero con diferencias sutiles:

| Característica | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefijo `node:` | obligatorio | opcional | obligatorio |
| Prefijo `npm:` | n/a | n/a | obligatorio para npm |
| TypeScript directamente | bajo bandera | sí | sí |
| Await de nivel superior | sí | sí | sí |

Mantén las importaciones con prefijo `node:` para los módulos integrados:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evita `'path'` sin prefijo — funciona en Node y Bun, falla en Deno.

### Acceso al sistema de archivos {#file-system-access}

Deno requiere explícitamente `--allow-read` / `--allow-write`. Las pruebas
que acceden al sistema de archivos necesitan:

```bash
deno test --allow-read --allow-write test/...
```

O limitar el alcance:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node y Bun no tienen equivalente — siempre lo permiten.

### Procesos y entorno {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno necesita `--allow-env` para las lecturas de `process.env`.

### APIs de rendimiento {#performance-apis}

`performance.now()` funciona en los tres; `process.hrtime` es
exclusivo de Node. Usa `performance` para mediciones de tiempo entre entornos de ejecución:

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

Web Crypto es la vía universal.

## Omisiones condicionales {#conditional-skips}

El adaptador de entorno de ejecución de Deno exporta `t.test` como una función simple sin métodos `.skip`
ni `.skipIf`. Para mantener una suite portable entre Node, Bun y Deno,
protege las pruebas específicas de un entorno de ejecución con `RUNTIME` antes de registrarlas o dentro del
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

Documenta **por qué** se excluye un entorno de ejecución en un comentario. Las omisiones sin explicación se vuelven obsoletas.

## Configuración a nivel de suite {#suite-level-configuration}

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

## Benchmarks entre entornos de ejecución {#benchmarks-across-runtimes}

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

Compara un percentil en lugar de una sola ejecución o una media: un retraso de
planificación altera la media y no altera la mediana, y en una máquina con carga
esa es la diferencia entre medir el código y medir el
host. Ejecuta los tres entornos de ejecución y compara — Bun suele ganar en trabajo puro
de JS; Node gana en madurez del ecosistema; Deno gana en tiempo de arranque.

## Dónde lo usa la propia plataforma {#where-the-platform-itself-uses-this}

Los paquetes de utilidades (`common`, `cuid`, `eventemitter`, `msgpack`) ejecutan
suites de pruebas entre entornos de ejecución mediante `test/*.spec.ts` (y
`test/runtime/{bun,deno}-all.test.ts` en `common` y `eventemitter`) a lo largo de las
matrices de CI.

Titan y Omnitron apuntan únicamente a Node (Bun y Deno funcionan para el
entorno de ejecución; el demonio asume el modelo child_process de Node).

## Mejores prácticas {#best-practices}

- **Por defecto entre entornos de ejecución** para paquetes de bibliotecas.
- **Solo Node** para código de aplicación, a menos que la aplicación apunte
  explícitamente a Bun/Deno.
- **Usa prefijos `node:`** para módulos integrados en todas partes.
- **Prefiere estándares web** (Web Crypto, `fetch`, `performance`,
  `URL`) frente a APIs específicas de Node cuando ambas existan.
- **Documenta las omisiones** con `// skipIf bun: reason`.

## Antipatrones {#anti-patterns}

- Comprobaciones **`process.platform === 'darwin'`** en pruebas que
  deberían ser portables. Lleva la lógica específica de la plataforma al
  módulo bajo prueba y luego verifica el comportamiento de forma genérica.
- **APIs exclusivas de Bun en pruebas entre entornos de ejecución** sin guarda de omisión —
  fallo oculto en Node.
- **`__dirname` / `__filename`.** Reemplázalos con
  `fileURLToPath(import.meta.url)`.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — API del adaptador
- [Documentación de Bun](https://bun.sh/docs/cli/test)
- [Documentación de pruebas de Deno](https://docs.deno.com/runtime/manual/basics/testing/)
