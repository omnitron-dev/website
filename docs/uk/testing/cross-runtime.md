---
sidebar_position: 4
id: "uk/testing/cross-runtime"
slug: "/uk/docs/testing/cross-runtime"
title: "Кросрантаймне тестування"
description: "Єдиний вихідний код тестів, який без змін запускається в Node, Bun і Deno."
locale: "uk"
canonicalId: "testing/cross-runtime"
canonicalSha256: "a08cee54f578b2a4"
---

# Кросрантаймне тестування {#cross-runtime-testing}

Утилітарні пакети платформи (`common`, `cuid`, `eventemitter`,
`msgpack`) і сам Titan орієнтовані на три середовища виконання (рантайми):

| Рантайм | Інструмент запуску тестів |
| ------- | ----------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (сумісний із Vitest) |
| Deno 2.x | `Deno.test` |

Один і той самий код тестів запускається в усіх трьох середовищах, якщо він написаний через рантайм-адаптер `@omnitron-dev/testing`.

## Навіщо це потрібно {#why-bother}

| Навіщо | Коли |
| --- | ---- |
| **Виявляти розбіжності між рантаймами** у можливостях TS (декоратори, top-level await, розв'язання ESM) | Авторам бібліотек |
| **Перевіряти оптимізовані для Bun шляхи виконання** без припущень, прив'язаних лише до Node | Код, критичний до продуктивності |
| **Запускати в моделі дозволів Deno**, щоб виявляти неявний доступ до файлів і мережі | Код, критичний до безпеки |

Для коду застосунку (наприклад, застосунку Titan, який працює лише на Node) достатньо одного середовища виконання. Натомість для **бібліотек**, що використовуються в усіх трьох, рівень кросрантаймного тестування слугує страхувальною сіткою.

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

`RUNTIME` набуває одного зі значень `'node' | 'bun' | 'deno'` — це корисно для рідкісних перевірок, специфічних для конкретного рантайма:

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

Один файл, три команди:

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

Тест, який успішно проходить в усіх трьох середовищах, є портативним.

## Типові підводні камені {#common-pitfalls}

### Розв'язання ESM {#esm-resolution}

Node, Bun і Deno підтримують ESM, але з тонкими відмінностями:

| Можливість | Node | Bun | Deno |
| ------- | :--: | :-: | :--: |
| Префікс `node:` | обов'язковий | необов'язковий | обов'язковий |
| Префікс `npm:` | не застосовується | не застосовується | обов'язковий для npm |
| Прямий запуск TypeScript | із прапорцем | так | так |
| Top-level await | так | так | так |

Використовуйте імпорти з префіксом `node:` для вбудованих модулів:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Уникайте голого `'path'` — він працює в Node і Bun, але падає в Deno.

### Доступ до файлової системи {#file-system-access}

Deno вимагає явних прапорців `--allow-read` / `--allow-write`. Тестам, які звертаються до ФС, потрібно:

```bash
deno test --allow-read --allow-write test/...
```

Або з обмеженням області:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

У Node та Bun аналога немає — вони завжди дозволяють доступ.

### Процес / Змінні середовища {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno потребує `--allow-env` для читання `process.env`.

### API продуктивності {#performance-apis}

`performance.now()` працює в усіх трьох середовищах; `process.hrtime` є лише в Node. Використовуйте `performance` для кросрантаймного вимірювання часу:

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

Рантайм-адаптер для Deno експортує `t.test` як звичайну функцію без методів `.skip` або `.skipIf`. Щоб зберегти портативність набору тестів між Node, Bun і Deno, захищайте специфічні для рантайма тести перевіркою `RUNTIME` перед реєстрацією або всередині тіла тесту:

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

Задокументуйте в коментарі, **чому** саме виключено певний рантайм. Пропуски без пояснення швидко втрачають сенс.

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

## Бенчмарки між рантаймами {#benchmarks-across-runtimes}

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

Порівнюйте перцентиль, а не окремий запуск чи середнє значення: одна затримка планувальника зміщує середнє, але не зміщує медіану, і на навантаженій машині саме це відрізняє вимірювання коду від вимірювання самої хост-системи. Запустіть усі три рантайми та порівняйте — Bun зазвичай перемагає у чистому виконанні JS; Node перемагає зрілістю екосистеми; Deno перемагає за часом запуску.

## Де сама платформа використовує це {#where-the-platform-itself-uses-this}

Утилітарні пакети (`common`, `cuid`, `eventemitter`,
`msgpack`) мають кросрантаймні набори тестів — файли `test/cross/*.test.ts` запускаються в усіх трьох матрицях CI.

Titan і Omnitron орієнтовані лише на Node (Bun і Deno працюють на рівні середовища виконання, але демон розраховує на модель child_process у Node).

## Найкращі практики {#best-practices}

- **За замовчуванням обирайте кросрантаймність** для пакетів бібліотек.
- **Лише Node** для коду застосунків, якщо тільки застосунок явно не орієнтований на Bun або Deno.
- **Використовуйте префікси `node:`** для вбудованих модулів усюди.
- **Віддавайте перевагу вебстандартам** (Web Crypto, `fetch`, `performance`,
  `URL`) замість специфічних для Node API, коли існують обидва варіанти.
- **Документуйте пропуски** за допомогою `// skipIf bun: reason`.

## Антипатерни {#anti-patterns}

- Перевірки **`process.platform === 'darwin'`** у тестах, які мають бути портативними. Виносьте платформно-залежну логіку в модуль, що тестується, а в тестах перевіряйте поведінку узагальнено.
- **API, доступні лише в Bun, у кросрантаймних тестах** без перевірки для пропуску — прихована помилка в Node.
- **`__dirname` / `__filename`.** Замініть на
  `fileURLToPath(import.meta.url)`.

## Дивіться також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — API адаптера
- [Документація Bun](https://bun.sh/docs/cli/test)
- [Документація тестів Deno](https://docs.deno.com/runtime/manual/basics/testing/)
