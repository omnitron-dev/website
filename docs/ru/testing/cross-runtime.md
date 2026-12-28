---
sidebar_position: 4
id: "ru/testing/cross-runtime"
slug: "/ru/docs/testing/cross-runtime"
title: "Кросс-рантайм тестирование"
description: "Один исходный код тестов, выполняющийся без изменений в Node, Bun и Deno."
locale: "ru"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Кросс-рантайм тестирование {#cross-runtime-testing}

Утилитарные пакеты платформы (`common`, `cuid`, `eventemitter`, `msgpack`) и сам Titan ориентированы на три среды выполнения:

| Среда выполнения | Инструмент запуска тестов |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (совместимый с Vitest) |
| Deno 2.x | `Deno.test` |

Один и тот же исходный код тестов выполняется во всех трёх средах, если написан через адаптер среды выполнения из `@omnitron-dev/testing`.

## Зачем это нужно {#why-bother}

| Зачем | Когда |
| --- | ---- |
| **Выявлять расхождения сред выполнения** в возможностях TS (декораторы, top-level await, разрешение модулей ESM) | Авторам библиотек |
| **Проверять оптимизированные для Bun пути** без допущений, привязанных только к Node | Код, критичный к производительности |
| **Запускать в модели разрешений Deno**, чтобы выявлять неявный доступ к файлам и сети | Код, критичный к безопасности |

Для кода приложений (приложения Titan, работающего только в Node) достаточно одной среды выполнения. Для **библиотек**, используемых во всех трёх средах, кросс-рантайм слой тестирования служит страховкой.

## Адаптер {#the-adapter}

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

`RUNTIME` принимает одно из значений `'node' | 'bun' | 'deno'` — это полезно для редких проверок, зависящих от конкретной среды выполнения:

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

## Запуск набора тестов {#running-the-suite}

Один файл — три команды:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

В CI запускайте все три:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Тест, который проходит во всех трёх средах, является переносимым.

## Частые проблемы {#common-pitfalls}

### Разрешение модулей ESM {#esm-resolution}

Node, Bun и Deno поддерживают ESM, но с тонкими различиями:

| Возможность | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Префикс `node:` | обязателен | опционален | обязателен |
| Префикс `npm:` | н/д | н/д | обязателен для npm |
| Прямой запуск TypeScript | под флагом | да | да |
| Top-level await | да | да | да |

Для встроенных модулей используйте импорты с префиксом `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Избегайте голого `'path'` — он работает в Node и Bun, но не работает в Deno.

### Доступ к файловой системе {#file-system-access}

Deno требует явного указания `--allow-read` / `--allow-write`. Тестам, обращающимся к файловой системе, нужны:

```bash
deno test --allow-read --allow-write test/...
```

Или с ограничением области:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

В Node и Bun аналогов нет — там доступ разрешён всегда.

### Процесс и окружение {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno требует `--allow-env` для чтения `process.env`.

### API производительности {#performance-apis}

`performance.now()` работает во всех трёх средах; `process.hrtime` доступен только в Node. Используйте `performance` для кросс-рантайм замеров времени:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Криптография {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto — универсальный вариант.

## Условный пропуск тестов {#conditional-skips}

Адаптер среды выполнения Deno экспортирует `t.test` как обычную функцию без методов `.skip` или `.skipIf`. Чтобы набор тестов оставался переносимым между Node, Bun и Deno, защищайте тесты, специфичные для среды выполнения, проверкой `RUNTIME` до регистрации или внутри тела теста:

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

Указывайте в комментарии, **почему** среда выполнения исключена. Пропуски без объяснения устаревают и теряют смысл.

## Конфигурация на уровне набора тестов {#suite-level-configuration}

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

## Бенчмарки в разных средах выполнения {#benchmarks-across-runtimes}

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

Сравнивайте процентили, а не единичный запуск или среднее значение: одна задержка планировщика смещает среднее, но не сдвигает медиану, а на нагруженной машине именно в этом разница между измерением кода и измерением хоста. Запускайте тесты во всех трёх средах выполнения и сравнивайте результаты — Bun обычно быстрее в чистом JS, Node выигрывает за счёт зрелости экосистемы, а Deno лидирует по времени запуска.

## Где это использует сама платформа {#where-the-platform-itself-uses-this}

Утилитарные пакеты (`common`, `cuid`, `eventemitter`, `msgpack`) имеют кросс-рантайм наборы тестов — файлы `test/cross/*.test.ts` запускаются во всех трёх матрицах CI.

Titan и Omnitron ориентированы только на Node (среда выполнения работает в Bun и Deno, но демон предполагает модель child_process из Node).

## Лучшие практики {#best-practices}

- **Используйте кросс-рантайм подход по умолчанию** для пакетов библиотек.
- **Выбирайте только Node** для кода приложений, если приложение явно не нацелено на Bun или Deno.
- **Везде применяйте префиксы `node:`** для встроенных модулей.
- **Отдавайте предпочтение веб-стандартам** (Web Crypto, `fetch`, `performance`, `URL`) вместо API, специфичных для Node, если доступны оба варианта.
- **Документируйте пропуски** с помощью `// skipIf bun: reason`.

## Антипаттерны {#anti-patterns}

- **Проверки `process.platform === 'darwin'`** в тестах, которые должны быть переносимыми. Выносите платформозависимую логику в тестируемый модуль, а в тесте проверяйте поведение в общем виде.
- **Использование API только для Bun в кросс-рантайм тестах** без защитной проверки пропуска — скрытый сбой в Node.
- **`__dirname` / `__filename`.** Заменяйте их на `fileURLToPath(import.meta.url)`.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет testing](./testing-package.md) — API адаптера
- [Документация Bun](https://bun.sh/docs/cli/test)
- [Документация тестов Deno](https://docs.deno.com/runtime/manual/basics/testing/)
