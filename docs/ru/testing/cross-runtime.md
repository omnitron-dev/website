---
sidebar_position: 4
id: "ru/testing/cross-runtime"
slug: "/ru/docs/testing/cross-runtime"
title: "Кросс-рантайм тестирование"
description: "Единый исходный код тестов, работающий без изменений в Node, Bun и Deno."
locale: "ru"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Кросс-рантайм тестирование {#cross-runtime-testing}

Вспомогательные пакеты платформы (`common`, `cuid`, `eventemitter`,
`msgpack`) и сам Titan рассчитаны на три среды выполнения:

| Среда выполнения | Тест-раннер |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (совместимый с Vitest) |
| Deno 2.x | `Deno.test` |

Один и тот же исходный код тестов запускается во всех трёх средах, если он написан через
адаптер среды выполнения из `@omnitron-dev/testing`.

## Зачем это нужно {#why-bother}

| Зачем | Когда |
| --- | ---- |
| **Отлавливать расхождения сред выполнения** в возможностях TS (декораторы, top-level await, разрешение ESM) | Авторы библиотек |
| **Проверять пути выполнения, специфичные для Bun,** без допущений, привязанных только к Node | Критичный к производительности код |
| **Запускать в модели разрешений Deno**, чтобы выявлять неявный доступ к файлам и сети | Критичный к безопасности код |

Для прикладного кода (приложения Titan, работающего только в Node) достаточно одной
среды выполнения. Для **библиотек**, которые используются во всех трёх средах,
кросс-рантайм слой тестирования служит страховкой.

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

`RUNTIME` принимает одно из значений `'node' | 'bun' | 'deno'` — это полезно для
редких проверок, специфичных для конкретной среды выполнения:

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

Один и тот же файл, три команды:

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

## Типичные подводные камни {#common-pitfalls}

### Разрешение ESM {#esm-resolution}

Node, Bun и Deno поддерживают ESM, но с тонкими различиями:

| Возможность | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Префикс `node:` | обязателен | необязателен | обязателен |
| Префикс `npm:` | н/д | н/д | обязателен для npm |
| TypeScript напрямую | с флагом | да | да |
| Top-level await | да | да | да |

Для встроенных модулей используйте импорты с префиксом `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Избегайте голого `'path'` — он работает в Node и Bun, но падает в Deno.

### Доступ к файловой системе {#file-system-access}

Deno требует явных флагов `--allow-read` / `--allow-write`. Тестам,
обращающимся к файловой системе, нужно:

```bash
deno test --allow-read --allow-write test/...
```

Или ограничьте область действия:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

В Node и Bun аналога нет — они разрешают доступ всегда.

### Процесс и окружение {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Для чтения `process.env` в Deno нужен флаг `--allow-env`.

### API производительности {#performance-apis}

`performance.now()` работает во всех трёх средах; `process.hrtime` есть
только в Node. Используйте `performance` для кросс-рантайм замеров времени:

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

Адаптер среды выполнения Deno экспортирует `t.test` как обычную функцию без методов `.skip`
или `.skipIf`. Чтобы набор тестов оставался переносимым между Node, Bun и Deno,
ограждайте тесты, специфичные для среды выполнения, проверкой `RUNTIME` перед регистрацией или внутри
тела теста:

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

Указывайте в комментарии, **почему** среда выполнения исключена. Пропуски без объяснения устаревают.

## Конфигурация на уровне набора тестов {#suite-level-configuration}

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

## Бенчмарки между средами выполнения {#benchmarks-across-runtimes}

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

Сравнивайте процентиль, а не одиночный прогон или среднее значение: одна задержка планировщика
сдвигает среднее, но не сдвигает медиану, а на нагруженной машине
именно в этом разница между измерением кода и измерением
хоста. Запускайте тесты во всех трёх средах выполнения и сравнивайте — Bun обычно выигрывает в чистой производительности JS;
Node выигрывает за счёт зрелости экосистемы; Deno выигрывает по времени запуска.

## Где сама платформа использует этот подход {#where-the-platform-itself-uses-this}

Вспомогательные пакеты (`common`, `cuid`, `eventemitter`, `msgpack`) запускают
кросс-рантайм наборы тестов через `test/*.spec.ts` (и
`test/runtime/{bun,deno}-all.test.ts` в `common` и `eventemitter`) в матрицах
CI.

Titan и Omnitron ориентированы только на Node (Bun и Deno подходят для
самой среды выполнения; демон опирается на модель `child_process` в Node).

## Лучшие практики {#best-practices}

- **По умолчанию используйте кросс-рантайм тестирование** для библиотечных пакетов.
- **Только Node** для прикладного кода, если приложение явно не
  нацелено на Bun/Deno.
- **Везде используйте префиксы `node:`** для встроенных модулей.
- **Предпочитайте веб-стандарты** (Web Crypto, `fetch`, `performance`,
  `URL`) API, специфичным для Node, когда доступны оба варианта.
- **Документируйте пропуски** с помощью `// skipIf bun: reason`.

## Антипаттерны {#anti-patterns}

- Проверки **`process.platform === 'darwin'`** в тестах, которые
  должны быть переносимыми. Выносите логику, зависящую от платформы, в
  тестируемый модуль, а затем проверяйте поведение обобщённо.
- **API, доступные только в Bun, в кросс-рантайм тестах** без защитного пропуска —
  скрытый сбой в Node.
- **`__dirname` / `__filename`.** Заменяйте их на
  `fileURLToPath(import.meta.url)`.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — API адаптера
- [Документация Bun](https://bun.sh/docs/cli/test)
- [Документация тестирования Deno](https://docs.deno.com/runtime/manual/basics/testing/)
