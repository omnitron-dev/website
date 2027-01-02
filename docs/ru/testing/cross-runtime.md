---
sidebar_position: 4
id: "ru/testing/cross-runtime"
slug: "/ru/docs/testing/cross-runtime"
title: "Кросс-рантайм тестирование"
description: "Один исходный код тестов, работающий без изменений в Node, Bun и Deno."
locale: "ru"
canonicalId: "testing/cross-runtime"
canonicalSha256: "4e18ae13042bf415"
---

# Кросс-рантайм тестирование {#cross-runtime-testing}

Базовые утилитарные пакеты (`common`, `eventemitter`, `msgpack`) и сам Titan
ориентированы на несколько сред выполнения (Node 22+, Bun 1.2+ и Deno 2.x для `common`,
`eventemitter` и `titan`; Vitest + Bun для `msgpack`):

| Среда выполнения | Тест-раннер |
| ---------------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (совместимый с Vitest) |
| Deno 2.x | `Deno.test` |

Один и тот же исходный код тестов выполняется во всех трёх средах, если он написан
через адаптер среды выполнения из `@omnitron-dev/testing`.

## Зачем это нужно {#why-bother}

| Зачем | Когда |
| ----- | ----- |
| **Выявлять расхождения сред выполнения** в возможностях TS (декораторы, top-level await, разрешение ESM) | Авторам библиотек |
| **Проверять пути оптимизации, специфичные для Bun**, без допущений, привязанных только к Node | Критичный к производительности код |
| **Запускать в модели разрешений Deno**, чтобы выявлять неявный доступ к файлам и сети | Критичный к безопасности код |

Для кода приложений (например, приложения Titan, работающего только на Node) достаточно одной
среды выполнения. Для **библиотек**, используемых во всех трёх средах, кросс-рантайм
слой тестирования служит страховкой.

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

Один файл, три команды:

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

Node, Bun и Deno поддерживают ESM, но с небольшими отличиями:

| Возможность | Node | Bun | Deno |
| ----------- | :--: | :-: | :--: |
| Префикс `node:` | обязателен | необязателен | обязателен |
| Префикс `npm:` | неприменимо | неприменимо | обязателен для npm |
| TypeScript напрямую | с флагом | да | да |
| Top-level await | да | да | да |

Для встроенных модулей всегда используйте импорты с префиксом `node:`:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Избегайте голого `'path'` — он работает в Node и Bun, но падает в Deno.

### Доступ к файловой системе {#file-system-access}

Deno требует явных флагов `--allow-read` / `--allow-write`. Тестам,
работающим с ФС, требуется:

```bash
deno test --allow-read --allow-write test/...
```

Либо с ограничением области:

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

Web Crypto — универсальный вариант.

## Условный пропуск тестов {#conditional-skips}

Адаптер среды выполнения Deno экспортирует `t.test` как обычную функцию без методов `.skip`
или `.skipIf`. Чтобы набор тестов оставался переносимым между Node, Bun и Deno,
ограничивайте тесты для конкретных сред с помощью `RUNTIME` до регистрации теста или внутри
его тела:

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

Поясняйте в комментарии, **почему** среда выполнения исключена. Пропуски без объяснений устаревают и теряют смысл.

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

Сравнивайте процентиль, а не единичный запуск или среднее значение: одна задержка
планировщика сдвигает среднее, но не сдвигает медиану, а на нагруженной машине
в этом заключается разница между измерением кода и измерением хоста. Запускайте
все три среды выполнения и сравнивайте — Bun обычно выигрывает в чистых вычислениях JS;
Node выигрывает за счёт зрелости экосистемы; Deno выигрывает по времени запуска.

## Где это использует сама платформа {#where-the-platform-itself-uses-this}

В `v0.4.48` кросс-рантайм раннеры тестов расположены в `common`
(`test/runtime/{bun,deno}-all.test.ts`), `eventemitter`
(`test/runtime/bun-all.test.ts` и `test/runtime/deno.test.ts`), `titan`
(`test/runtime/{bun,deno}-all.test.ts`) и `msgpack` (Vitest + `bun test`, без
набора для Deno).

Titan объявляет `engines` для Node 22+ и Bun 1.2+ (с наборами тестов для сред выполнения
Bun и Deno), тогда как демон Omnitron работает только на Node (он опирается на модель
`child_process` и супервизии Node).

## Лучшие практики {#best-practices}

- **По умолчанию используйте кросс-рантайм подход** для библиотечных пакетов.
- **Ограничивайтесь только Node** для кода приложений, если приложение явно
  не нацелено на Bun/Deno.
- **Везде используйте префиксы `node:`** для встроенных модулей.
- **Предпочитайте веб-стандарты** (Web Crypto, `fetch`, `performance`,
  `URL`) API-интерфейсам, специфичным для Node, когда доступны оба варианта.
- **Документируйте пропуски** с помощью `// skipIf bun: reason`.

## Антипаттерны {#anti-patterns}

- **Проверки `process.platform === 'darwin'`** в тестах, которые
  должны быть переносимыми. Выносите платформо-зависимую логику в
  тестируемый модуль, а затем проверяйте поведение обобщённо.
- **API, доступные только в Bun, в кросс-рантайм тестах** без защиты пропуском —
  скрытый сбой в Node.
- **`__dirname` / `__filename`.** Заменяйте на
  `fileURLToPath(import.meta.url)`.

## Смотрите также {#see-also}

- [Обзор тестирования](./index.md)
- [Пакет тестирования](./testing-package.md) — API адаптера
- [Документация Bun](https://bun.sh/docs/cli/test)
- [Документация по тестированию в Deno](https://docs.deno.com/runtime/manual/basics/testing/)
