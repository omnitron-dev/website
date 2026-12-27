---
sidebar_position: 4
id: "ru/testing/cross-runtime"
slug: "/ru/docs/testing/cross-runtime"
title: "Кросс-рантаймовое тестирование"
description: "Один исходный код тестов, выполняемый без изменений в Node, Bun и Deno."
locale: "ru"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Кросс-рантаймовое тестирование {#cross-runtime-testing}

Утилитарные пакеты платформы (`common`, `cuid`, `eventemitter`,
`msgpack`) и сам Titan ориентированы на три среды выполнения:

| Среда выполнения | Инструмент запуска тестов |
| ---------------- | ------------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (совместим с Vitest) |
| Deno 2.x | `Deno.test` |

Один и тот же исходный код тестов запускается во всех трёх средах,
если он написан с использованием адаптера среды выполнения из
`@omnitron-dev/testing`.

## Зачем это нужно {#why-bother}

| Зачем | Когда |
| ----- | ----- |
| **Выявлять расхождения сред выполнения** в возможностях TS (декораторы, top-level await, разрешение модулей ESM) | Авторы библиотек |
| **Проверять специфичные для Bun пути оптимизации производительности** без допущений, привязанных только к Node | Критичный к производительности код |
| **Запускать в модели разрешений Deno**, чтобы выявлять неявный доступ к файлам и сети | Критичный к безопасности код |

Для прикладного кода (приложения Titan, работающего только на Node)
достаточно одной среды выполнения. Для **библиотек**, используемых во
всех трёх средах, уровень кросс-рантаймового тестирования служит
страховкой.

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

`RUNTIME` принимает одно из значений `'node' | 'bun' | 'deno'` — это
полезно для редких проверок, специфичных для конкретной среды выполнения:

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

## Распространённые подводные камни {#common-pitfalls}

### Разрешение модулей ESM {#esm-resolution}

Node, Bun и Deno поддерживают ESM, но с тонкими различиями:

| Возможность | Node | Bun | Deno |
| ----------- | :--: | :-: | :--: |
| Префикс `node:` | обязателен | опционален | обязателен |
| Префикс `npm:` | н/д | н/д | обязателен для npm |
| TypeScript напрямую | с флагом | да | да |
| Top-level await | да | да | да |

Для встроенных модулей используйте импорты с префиксом `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Избегайте импорта без префикса вроде `'path'` — он работает в Node и
Bun, но завершается ошибкой в Deno.

### Доступ к файловой системе {#file-system-access}

Deno требует явных флагов `--allow-read` / `--allow-write`. Тестам,
обращающимся к файловой системе, требуется:

```bash
deno test --allow-read --allow-write test/...
```

Или с ограничением области действия:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

В Node и Bun эквивалента нет — там доступ разрешён всегда.

### Процесс и переменные окружения {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Для чтения `process.env` в Deno требуется флаг `--allow-env`.

### API производительности {#performance-apis}

`performance.now()` работает во всех трёх средах; `process.hrtime`
доступен только в Node. Используйте `performance` для
кросс-рантаймового замера времени:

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

Web Crypto — универсальный путь.

## Условный пропуск тестов {#conditional-skips}

Когда тест действительно не может выполняться в определённой среде:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

Или:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

Обязательно документируйте **причину** в комментарии. Пропуски без
объяснений со временем устаревают и становятся проблемой.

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

Сравнивайте процентиль, а не отдельный запуск или среднее значение: одна
задержка планировщика сдвигает среднее, но не сдвигает медиану, а на
нагруженной машине именно в этом заключается разница между измерением
кода и измерением хоста. Запустите тесты во всех трёх средах выполнения
и сравните результаты — Bun обычно выигрывает в скорости чистого
JS-кода, Node лидирует по зрелости экосистемы, а Deno показывает лучшее
время запуска.

## Где это использует сама платформа {#where-the-platform-itself-uses-this}

Утилитарные пакеты (`common`, `cuid`, `eventemitter`, `msgpack`) имеют
наборы кросс-рантаймовых тестов — файлы `test/cross/*.test.ts`
запускаются во всех трёх матрицах CI.

Titan и Omnitron ориентированы только на Node (Bun и Deno подходят для
среды выполнения, но демон предполагает использование модели
child_process из Node).

## Лучшие практики {#best-practices}

- **Используйте кросс-рантаймовое тестирование по умолчанию** для
  пакетов библиотек.
- **Только Node** для кода приложений, если приложение явно не нацелено
  на Bun/Deno.
- **Везде используйте префиксы `node:`** для встроенных модулей.
- **Отдавайте предпочтение веб-стандартам** (Web Crypto, `fetch`,
  `performance`, `URL`) вместо специфичных для Node API, когда доступны
  оба варианта.
- **Документируйте пропуски** с помощью `// skipIf bun: reason`.

## Антипаттерны {#anti-patterns}

- **Проверки `process.platform === 'darwin'`** в тестах, которые должны
  быть переносимыми. Выносите платформозависимую логику в тестируемый
  модуль, а в тестах проверяйте поведение обобщённо.
- **API, доступные только в Bun, в кросс-рантаймовых тестах** без
  защитного пропуска — это приводит к скрытому сбою в Node.
- **`__dirname` / `__filename`.** Заменяйте их на
  `fileURLToPath(import.meta.url)`.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — API адаптера
- [Документация Bun](https://bun.sh/docs/cli/test)
- [Документация по тестированию в Deno](https://docs.deno.com/runtime/manual/basics/testing/)
