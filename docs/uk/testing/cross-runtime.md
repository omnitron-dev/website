---
sidebar_position: 4
id: "uk/testing/cross-runtime"
slug: "/uk/docs/testing/cross-runtime"
title: "Тестування в різних середовищах виконання"
description: "Єдиний вихідний код тестів, що працює без змін у Node, Bun і Deno."
locale: "uk"
canonicalId: "testing/cross-runtime"
canonicalSha256: "4e18ae13042bf415"
---

# Тестування в різних середовищах виконання {#cross-runtime-testing}

Базові утилітні пакети (`common`, `eventemitter`, `msgpack`) і сам Titan орієнтовані на декілька середовищ виконання (Node 22+, Bun 1.2+ і Deno 2.x для `common`, `eventemitter` та `titan`; Vitest + Bun для `msgpack`):

| Середовище виконання | Засіб запуску тестів |
| -------------------- | -------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (сумісний із vitest) |
| Deno 2.x | `Deno.test` |

Один і той самий код тестів виконується в усіх трьох середовищах, якщо написаний через адаптер середовища виконання з `@omnitron-dev/testing`.

## Навіщо це потрібно {#why-bother}

| Навіщо | Коли |
| ------ | ---- |
| **Виявляти розбіжності між середовищами виконання** у можливостях TS (декоратори, top-level await, розв'язання ESM) | Авторам бібліотек |
| **Перевіряти оптимізовані під Bun шляхи виконання** без прив'язки лише до Node | Критичний до продуктивності код |
| **Запускати в моделі дозволів Deno**, щоб виявити неявний доступ до файлів чи мережі | Критичний до безпеки код |

Для коду застосунку (наприклад, застосунку Titan, що працює лише на Node) достатньо одного середовища виконання. Для **бібліотек**, які використовуються в усіх трьох середовищах, рівень тестування для різних середовищ виконання слугує страхувальною сіткою.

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

`RUNTIME` має одне зі значень `'node' | 'bun' | 'deno'` — це корисно для поодиноких перевірок, специфічних для конкретного середовища виконання:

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

Один файл — три команди:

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

Тест, який проходить у всіх трьох середовищах, є переносимим.

## Поширені підводні камені {#common-pitfalls}

### Розв'язання ESM {#esm-resolution}

Node, Bun і Deno підтримують ESM, але з тонкими відмінностями:

| Можливість | Node | Bun | Deno |
| ---------- | :--: | :-: | :--: |
| Префікс `node:` | обов'язково | необов'язково | обов'язково |
| Префікс `npm:` | н/д | н/д | обов'язково для npm |
| TypeScript напряму | з прапорцем | так | так |
| Top-level await | так | так | так |

Дотримуйтеся імпортів із префіксом `node:` для вбудованих модулів:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Уникайте голого `'path'` — це працює в Node і Bun, але падає в Deno.

### Доступ до файлової системи {#file-system-access}

Deno вимагає явних прапорців `--allow-read` / `--allow-write`. Тестам, які звертаються до ФС, потрібно:

```bash
deno test --allow-read --allow-write test/...
```

Або обмеження області:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

У Node та Bun аналога немає — там доступ дозволено завжди.

### Процес і змінні середовища {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Deno потрібен прапорець `--allow-env` для читання `process.env`.

### API продуктивності {#performance-apis}

`performance.now()` працює в усіх трьох середовищах; `process.hrtime` існує лише в Node. Використовуйте `performance` для вимірювання часу в різних середовищах виконання:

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

Web Crypto — універсальний шлях.

## Умовні пропуски тестів {#conditional-skips}

Адаптер середовища виконання для Deno експортує `t.test` як звичайну функцію без методів `.skip` або `.skipIf`. Щоб набір тестів залишався переносимим між Node, Bun і Deno, захищайте тести, специфічні для певного середовища виконання, за допомогою `RUNTIME` перед реєстрацією або всередині тіла тесту:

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

Обов'язково зазначайте в коментарі, **чому** середовище виконання виключене. Пропуски без пояснення застарівають.

## Конфігурація на рівні набору тестів {#suite-level-configuration}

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

## Бенчмарки в різних середовищах виконання {#benchmarks-across-runtimes}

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

Порівнюйте перцентиль, а не один запуск чи середнє арифметичне: одна затримка планувальника зміщує середнє, але не зміщує медіану, а на навантаженій машині це різниця між вимірюванням коду та вимірюванням хоста. Запускайте тести в усіх трьох середовищах виконання та порівнюйте — Bun зазвичай виграє в чистих обчисленнях JS; Node виграє зрілістю екосистеми; Deno виграє за часом запуску.

## Де сама платформа це використовує {#where-the-platform-itself-uses-this}

У версії `v0.4.48` скрипти запуску тестів для різних середовищ виконання містяться в `common` (`test/runtime/{bun,deno}-all.test.ts`), `eventemitter` (`test/runtime/bun-all.test.ts` і `test/runtime/deno.test.ts`), `titan` (`test/runtime/{bun,deno}-all.test.ts`) та `msgpack` (Vitest + `bun test`, без набору для Deno).

Titan оголошує `engines` для Node 22+ і Bun 1.2+ (із наборами тестів для середовищ виконання Bun та Deno), тоді як демон Omnitron працює лише на Node (він покладається на `child_process` та модель супервізії Node).

## Найкращі практики {#best-practices}

- **За замовчуванням орієнтуйтеся на різні середовища виконання** для бібліотечних пакетів.
- **Лише Node** для коду застосунків, якщо тільки застосунок явно не націлений на Bun/Deno.
- **Використовуйте префікси `node:`** для вбудованих модулів скрізь.
- **Надавайте перевагу вебстандартам** (Web Crypto, `fetch`, `performance`, `URL`) замість специфічних для Node API, коли існують обидва варіанти.
- **Документуйте пропуски** коментарем `// skipIf bun: reason`.

## Антипатерни {#anti-patterns}

- **Перевірки `process.platform === 'darwin'`** у тестах, які мають бути переносимими. Виносьте платформозалежну логіку в модуль, що тестується, а потім перевіряйте поведінку узагальнено.
- **Специфічні лише для Bun API у тестах для різних середовищ виконання** без перевірки пропуску — це призводить до прихованого збою в Node.
- **`__dirname` / `__filename`.** Замініть на `fileURLToPath(import.meta.url)`.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — API адаптера
- [Документація Bun](https://bun.sh/docs/cli/test)
- [Документація тестів Deno](https://docs.deno.com/runtime/manual/basics/testing/)
