---
sidebar_position: 4
id: "uk/testing/cross-runtime"
slug: "/uk/docs/testing/cross-runtime"
title: "Кросрантаймове тестування"
description: "Єдиний вихідний код тестів, який без змін працює в Node, Bun і Deno."
locale: "uk"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a34142c0fc47c430"
---

# Кросрантаймове тестування {#cross-runtime-testing}

Утилітні пакети платформи (`common`, `cuid`, `eventemitter`,
`msgpack`) і сам Titan орієнтовані на три середовища виконання:

| Середовище виконання | Засіб запуску тестів |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (сумісний із vitest) |
| Deno 2.x | `Deno.test` |

Один і той самий вихідний код тестів працює в усіх трьох середовищах, якщо він написаний через
адаптер середовища виконання пакета `@omnitron-dev/testing`.

## Навіщо це потрібно {#why-bother}

| Навіщо | Коли |
| --- | ---- |
| **Виявляти розбіжності між середовищами виконання** у можливостях TS (декоратори, top-level await, розв'язання ESM) | Авторам бібліотек |
| **Перевіряти оптимізовані для Bun шляхи продуктивності** без припущень, притаманних лише Node | Для критичного до продуктивності коду |
| **Запускати в моделі дозволів Deno**, щоб виявити неявний доступ до файлів чи мережі | Для критичного до безпеки коду |

Для коду застосунку (застосунку Titan, що працює лише в Node) достатньо
одного середовища виконання. Для **бібліотек**, які використовуються в усіх трьох,
рівень кросрантаймового тестування слугує надійною страховкою.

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

`RUNTIME` має одне зі значень `'node' | 'bun' | 'deno'` — це корисно для
рідкісних перевірок, специфічних для конкретного середовища виконання:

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

## Запуск набору тестів {#running-the-suite}

Той самий файл, три команди:

```bash
# Node + Vitest:
vitest run test/cross.test.ts

# Bun:
bun test test/cross.test.ts

# Deno:
deno test --allow-read --allow-write --allow-env test/cross.test.ts
```

У CI запускайте всі три:

```yaml
# .github/workflows/test.yml
matrix:
  include:
    - { runtime: 'node', cmd: 'vitest run' }
    - { runtime: 'bun',  cmd: 'bun test' }
    - { runtime: 'deno', cmd: 'deno test --allow-all' }
```

Тест, який проходить у всіх трьох середовищах, є портативним.

## Поширені підводні камені {#common-pitfalls}

### Розв'язання ESM {#esm-resolution}

Node, Bun і Deno підтримують ESM, але з тонкими відмінностями:

| Можливість | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Префікс `node:` | обов'язковий | необов'язковий | обов'язковий |
| Префікс `npm:` | н/з | н/з | обов'язковий для npm |
| TypeScript напряму | за прапорцем | так | так |
| Top-level await | так | так | так |

Використовуйте імпорти з префіксом `node:` для вбудованих модулів:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Уникайте голого `'path'` — працює в Node та Bun, але не спрацює в Deno.

### Доступ до файлової системи {#file-system-access}

Deno вимагає явних `--allow-read` / `--allow-write`. Тестам,
які звертаються до ФС, потрібно:

```bash
deno test --allow-read --allow-write test/...
```

Або обмежте область дії:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

У Node та Bun немає аналога — вони завжди дозволяють доступ.

### Процес та змінні середовища {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Для читання `process.env` у Deno потрібен прапорець `--allow-env`.

### API продуктивності {#performance-apis}

`performance.now()` працює в усіх трьох середовищах; `process.hrtime` доступний
лише в Node. Використовуйте `performance` для вимірювання часу в різних середовищах виконання:

```typescript
const start = performance.now();
await work();
const elapsed = performance.now() - start;
```

### Криптографія {#crypto}

```typescript
import { randomUUID } from 'node:crypto';     // ✓ all three
crypto.randomUUID();                            // also ✓ — global Web Crypto
```

Web Crypto — це універсальний шлях.

## Умовне пропускання тестів {#conditional-skips}

Коли тест справді не може виконуватися в певному середовищі виконання:

```typescript
import { RUNTIME } from '@omnitron-dev/testing';

t.test.skipIf(RUNTIME === 'deno')('uses Node-only API', () => {
  // ... Node-specific test
});
```

Або:

```typescript
if (RUNTIME !== 'bun') t.test.skip('Bun-only feature', ...);
```

Обов'язково задокументуйте **чому** в коментарі. Пропуски без пояснень із часом втрачають актуальність.

## Конфігурація на рівні набору тестів {#suite-level-configuration}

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

## Бенчмарки між середовищами виконання {#benchmarks-across-runtimes}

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

Порівнюйте перцентиль, а не один запуск чи середнє значення: одна затримка
планувальника зміщує середнє значення, але не зміщує медіану, а на навантаженій машині
це і є різниця між вимірюванням коду та вимірюванням
хоста. Запускайте всі три середовища виконання та порівнюйте — Bun зазвичай перемагає в чистій роботі
JS; Node перемагає зрілістю екосистеми; Deno перемагає за часом запуску.

## Де сама платформа це використовує {#where-the-platform-itself-uses-this}

Утилітні пакети (`common`, `cuid`, `eventemitter`,
`msgpack`) мають кросрантаймові набори тестів — файли `test/cross/*.test.ts`
запускаються в усіх трьох матрицях CI.

Titan та Omnitron орієнтовані лише на Node (Bun і Deno працюють для
середовища виконання; демон покладається на модель `child_process` у Node).

## Найкращі практики {#best-practices}

- **За замовчуванням кросрантаймові тести** для бібліотечних пакетів.
- **Лише Node** для коду застосунку, якщо застосунок явно
  не орієнтований на Bun/Deno.
- **Використовуйте префікси `node:`** для вбудованих модулів усюди.
- **Віддавайте перевагу вебстандартам** (Web Crypto, `fetch`, `performance`,
  `URL`) замість специфічних для Node API, коли доступні обидва варіанти.
- **Документуйте пропуски** за допомогою `// skipIf bun: reason`.

## Антипатерни {#anti-patterns}

- Перевірки **`process.platform === 'darwin'`** у тестах, які
  мають бути портативними. Виносьте платформно-залежну логіку в
  модуль, що тестується, а в тестах перевіряйте поведінку узагальнено.
- **API, доступні лише в Bun, у кросрантаймових тестах** без умови пропуску —
  прихований збій у Node.
- **`__dirname` / `__filename`.** Замініть на
  `fileURLToPath(import.meta.url)`.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — API адаптера
- [Документація Bun](https://bun.sh/docs/cli/test)
- [Документація тестів Deno](https://docs.deno.com/runtime/manual/basics/testing/)
