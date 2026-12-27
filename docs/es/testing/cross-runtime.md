---
sidebar_position: 4
id: "es/testing/cross-runtime"
slug: "/es/docs/testing/cross-runtime"
title: "Pruebas multi-runtime"
description: "Un mismo código fuente de pruebas ejecutándose sin cambios en Node, Bun y Deno."
locale: "es"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Pruebas multi-runtime {#cross-runtime-testing}

Los paquetes de utilidades de la plataforma (`common`, `cuid`, `eventemitter`, `msgpack`) y el propio Titan apuntan a tres runtimes:

| Runtime | Ejecutor de pruebas |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatible con vitest) |
| Deno 2.x | `Deno.test` |

El mismo código fuente de pruebas se ejecuta en los tres cuando se escribe mediante el adaptador de runtime de `@omnitron-dev/testing`.

## Por qué vale la pena {#why-bother}

| Por qué | Cuándo |
| --- | ---- |
| **Detectar divergencias entre runtimes** en características de TS (decoradores, top-level await, resolución de ESM) | Autores de bibliotecas |
| **Validar rutas de rendimiento específicas de Bun** sin suposiciones exclusivas de Node | Código crítico en rendimiento |
| **Ejecutar sobre el modelo de permisos de Deno** para revelar accesos implícitos a archivos o red | Código crítico en seguridad |

Para código de aplicación (una aplicación Titan que se ejecuta únicamente en Node), un solo runtime es suficiente. Para **bibliotecas** consumidas por los tres, la capa de pruebas multi-runtime es la red de seguridad.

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

`RUNTIME` es uno de `'node' | 'bun' | 'deno'`, útil para las pocas aserciones específicas de cada runtime:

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

## Errores frecuentes {#common-pitfalls}

### Resolución de ESM {#esm-resolution}

Node + Bun + Deno admiten ESM, pero con diferencias sutiles:

| Característica | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefijo `node:` | obligatorio | opcional | obligatorio |
| Prefijo `npm:` | n/a | n/a | obligatorio para npm |
| TypeScript directamente | con flag | sí | sí |
| Top-level await | sí | sí | sí |

Limítate a importaciones con el prefijo `node:` para los módulos integrados:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evita `'path'` sin prefijo: funciona en Node + Bun, pero falla en Deno.

### Acceso al sistema de archivos {#file-system-access}

Deno requiere explícitamente `--allow-read` / `--allow-write`. Las pruebas que acceden al sistema de archivos necesitan:

```bash
deno test --allow-read --allow-write test/...
```

O bien limitar el alcance:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun no tienen equivalente: siempre lo permiten.

### Proceso y entorno {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno necesita `--allow-env` para leer `process.env`.

### APIs de rendimiento {#performance-apis}

`performance.now()` funciona en los tres; `process.hrtime` es exclusivo de Node. Usa `performance` para mediciones de tiempo multi-runtime:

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

Cuando una prueba realmente no puede ejecutarse en un runtime:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

O bien:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

Documenta **por qué** en un comentario. Las omisiones sin explicación se vuelven obsoletas.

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

Compara un percentil en lugar de una sola ejecución o una media: un retraso de planificación desplaza la media y no desplaza la mediana, y en una máquina con carga esa es la diferencia entre medir el código y medir el host. Ejecuta los tres runtimes y compara: Bun suele ganar en trabajo puro de JS; Node gana en madurez del ecosistema; Deno gana en tiempo de arranque.

## Dónde lo utiliza la propia plataforma {#where-the-platform-itself-uses-this}

Los paquetes de utilidades (`common`, `cuid`, `eventemitter`, `msgpack`) cuentan con suites de pruebas multi-runtime: los archivos `test/cross/*.test.ts` se ejecutan en las tres matrices de CI.

Titan + Omnitron apuntan únicamente a Node (Bun + Deno funcionan para el runtime; el daemon asume el modelo `child_process` de Node).

## Buenas prácticas {#best-practices}

- **Usa multi-runtime por defecto** para paquetes de bibliotecas.
- **Solo Node** para código de aplicación, a menos que la aplicación apunte explícitamente a Bun/Deno.
- **Usa prefijos `node:`** para módulos integrados en todas partes.
- **Prefiere estándares web** (Web Crypto, `fetch`, `performance`, `URL`) frente a APIs específicas de Node cuando existan ambas opciones.
- **Documenta las omisiones** con `// skipIf bun: reason`.

## Antipatrones {#anti-patterns}

- Comprobaciones de **`process.platform === 'darwin'`** en pruebas que deberían ser portables. Lleva la lógica específica de la plataforma al módulo bajo prueba y luego verifica el comportamiento de forma genérica.
- **APIs exclusivas de Bun en pruebas multi-runtime** sin guarda de omisión: fallo oculto en Node.
- **`__dirname` / `__filename`.** Reemplázalos con `fileURLToPath(import.meta.url)`.

## Véase también {#see-also}

- [Resumen de pruebas](./index.md)
- [Paquete de pruebas](./testing-package.md) — API del adaptador
- [Documentación de Bun](https://bun.sh/docs/cli/test)
- [Documentación de pruebas de Deno](https://docs.deno.com/runtime/manual/basics/testing/)
