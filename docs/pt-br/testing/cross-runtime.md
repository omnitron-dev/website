---
sidebar_position: 4
id: "pt-br/testing/cross-runtime"
slug: "/pt-br/docs/testing/cross-runtime"
title: "Testes entre runtimes"
description: "Um único código-fonte de teste rodando sem alterações no Node, Bun e Deno."
locale: "pt-br"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Testes entre runtimes {#cross-runtime-testing}

Os pacotes utilitários da plataforma (`common`, `cuid`, `eventemitter`,
`msgpack`) e o próprio Titan têm como alvo três runtimes:

| Runtime | Executor de testes |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (compatível com vitest) |
| Deno 2.x | `Deno.test` |

O mesmo código-fonte de teste roda nos três quando escrito por meio do
adaptador de runtime de `@omnitron-dev/testing`.

## Por que se importar {#why-bother}

| Por quê | Quando |
| --- | ---- |
| **Detectar divergências entre runtimes** em recursos de TS (decorators, top-level await, resolução ESM) | Autores de bibliotecas |
| **Validar caminhos de desempenho específicos do Bun** sem suposições exclusivas do Node | Código crítico de desempenho |
| **Executar no modelo de permissões do Deno** para expor acesso implícito a arquivos ou rede | Código crítico de segurança |

Para código de aplicação (um app Titan rodando apenas no Node), um único
runtime é suficiente. Para **bibliotecas** consumidas pelos três, a camada
de testes entre runtimes é a rede de segurança.

## O adaptador {#the-adapter}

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

`RUNTIME` é um dentre `'node' | 'bun' | 'deno'` — útil para a
rara asserção específica de runtime:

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

## Executando a suíte {#running-the-suite}

O mesmo arquivo, três comandos:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

Na CI, execute os três:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Um teste que passa nos três é portável.

## Armadilhas comuns {#common-pitfalls}

### Resolução ESM {#esm-resolution}

Node + Bun + Deno todos oferecem suporte a ESM, mas com diferenças sutis:

| Recurso | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Prefixo `node:` | obrigatório | opcional | obrigatório |
| Prefixo `npm:` | n/a | n/a | obrigatório para npm |
| TypeScript diretamente | com flag | sim | sim |
| Top-level await | sim | sim | sim |

Mantenha-se nos imports com o prefixo `node:` para módulos nativos:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Evite `'path'` sem prefixo — funciona no Node + Bun, mas falha no Deno.

### Acesso ao sistema de arquivos {#file-system-access}

O Deno exige `--allow-read` / `--allow-write` explícitos. Testes
que acessam o sistema de arquivos precisam de:

```bash
deno test --allow-read --allow-write test/...
```

Ou escopo:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

Node + Bun não têm equivalente — eles sempre permitem.

### Processo / Ambiente {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

O Deno precisa de `--allow-env` para leituras de `process.env`.

### APIs de desempenho {#performance-apis}

`performance.now()` funciona nos três; `process.hrtime` é exclusivo
do Node. Use `performance` para medição de tempo entre runtimes:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Criptografia {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

A Web Crypto é o caminho universal.

## Pular testes condicionalmente {#conditional-skips}

O adaptador de runtime do Deno exporta `t.test` como uma função simples, sem os
métodos `.skip` ou `.skipIf`. Para manter uma suíte portável entre Node, Bun e
Deno, proteja testes específicos de runtime com `RUNTIME` antes de registrá-los
ou dentro do corpo do teste:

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

Documente **por que** um runtime foi excluído em um comentário. Testes ignorados sem explicação deterioram.

## Configuração em nível de suíte {#suite-level-configuration}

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

Compare um percentil em vez de uma única execução ou de uma média: um atraso de
agendamento altera a média, mas não altera a mediana, e em uma máquina carregada
essa é a diferença entre medir o código e medir o host. Execute nos três
runtimes e compare — o Bun geralmente vence em trabalho bruto de JS; o Node
vence em maturidade do ecossistema; o Deno vence em tempo de inicialização.

## Onde a própria plataforma usa isso {#where-the-platform-itself-uses-this}

Os pacotes utilitários (`common`, `cuid`, `eventemitter`,
`msgpack`) possuem suítes de testes entre runtimes — os arquivos
`test/cross/*.test.ts` rodam em todas as três matrizes de CI.

Titan + Omnitron têm como alvo apenas o Node (Bun + Deno funcionam para o
runtime; o daemon assume o modelo child_process do Node).

## Boas práticas {#best-practices}

- **Adote testes entre runtimes por padrão** para pacotes de biblioteca.
- **Apenas Node** para código de aplicação, a menos que o app tenha
  Bun/Deno explicitamente como alvo.
- **Use prefixos `node:`** para módulos nativos em todos os lugares.
- **Prefira padrões Web** (Web Crypto, `fetch`, `performance`,
  `URL`) em vez de APIs específicas do Node quando ambos existirem.
- **Documente testes ignorados** com `// skipIf bun: reason`.

## Antipadrões {#anti-patterns}

- Verificações de **`process.platform === 'darwin'`** em testes que
  deveriam ser portáveis. Empurre a lógica específica de plataforma para o
  módulo sob teste e, em seguida, faça a asserção do comportamento de forma genérica.
- **API exclusiva do Bun em testes entre runtimes** sem guarda para pular —
  falha oculta no Node.
- **`__dirname` / `__filename`.** Substitua por
  `fileURLToPath(import.meta.url)`.

## Veja também {#see-also}

- [Visão geral de testes](./index.md)
- [Pacote de testes](./testing-package.md) — API do adaptador
- [Documentação do Bun](https://bun.sh/docs/cli/test)
- [Documentação de testes do Deno](https://docs.deno.com/runtime/manual/basics/testing/)
