---
sidebar_position: 4
id: "uk/testing/cross-runtime"
slug: "/uk/docs/testing/cross-runtime"
title: "Кросрантаймне тестування"
description: "Єдиний початковий код тестів, що працює без змін у Node, Bun і Deno."
locale: "uk"
canonicalId: "testing/cross-runtime"
canonicalSha256: "e9d61808011cf27d"
---

# Кросрантаймне тестування {#cross-runtime-testing}

Утилітарні пакети платформи (`common`, `cuid`, `eventemitter`,
`msgpack`) і сам Titan орієнтовані на три середовища виконання:

| Середовище виконання | Засіб запуску тестів |
| -------------------- | -------------------- |
| Node 22+ | Vitest |
| Bun 1.x | `bun test` (сумісний із vitest) |
| Deno 2.x | `Deno.test` |

Той самий код тестів виконується в усіх трьох середовищах, якщо він написаний через
адаптер середовища виконання з `@omnitron-dev/testing`.

## Навіщо це потрібно {#why-bother}

| Навіщо | Коли |
| ------ | ---- |
| **Виявлення розбіжностей між середовищами виконання** у можливостях TS (декоратори, top-level await, розв'язання ESM) | Авторам бібліотек |
| **Перевірка оптимізованих шляхів продуктивності під Bun** без припущень, притаманних лише Node | Код, критичний до продуктивності |
| **Запуск у моделі дозволів Deno** для виявлення неявного доступу до файлів і мережі | Код, критичний до безпеки |

Для коду застосунків (застосунку Titan, що працює лише на Node) достатньо
одного середовища виконання. Для **бібліотек**, які використовуються в усіх трьох,
кросрантаймний рівень тестування слугує страхувальною сіткою.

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

`RUNTIME` набуває одного зі значень `'node' | 'bun' | 'deno'` — це корисно для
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

Тест, який проходить у всіх трьох середовищах, є переносимим.

## Поширені підводні камені {#common-pitfalls}

### Розв'язання модулів ESM {#esm-resolution}

Node, Bun і Deno підтримують ESM, але з незначними відмінностями:

| Можливість | Node | Bun | Deno |
| ---------- | :--: | :-: | :--: |
| Префікс `node:` | обов'язково | необов'язково | обов'язково |
| Префікс `npm:` | н/д | н/д | обов'язково для npm |
| TypeScript напряму | під прапорцем | так | так |
| Top-level await | так | так | так |

Дотримуйтеся імпортів із префіксом `node:` для вбудованих модулів:

```typescript
import path from 'node:path';        // ✓ all three
import { readFile } from 'node:fs/promises';
```

Уникайте «голого» `'path'` — це працює в Node і Bun, але зазнає збою в Deno.

### Доступ до файлової системи {#file-system-access}

Deno вимагає явних прапорців `--allow-read` / `--allow-write`. Тестам,
які звертаються до файлової системи, потрібно:

```bash
deno test --allow-read --allow-write test/...
```

Або обмежте область дії:

```bash
deno test --allow-read=./fixtures --allow-write=./tmp
```

У Node та Bun аналога немає — вони завжди надають доступ.

### Процес і змінні середовища {#process--environment}

```typescript
// Works on all three (when env access is allowed):
import { env } from 'node:process';

env.NODE_ENV;                // string | undefined
env.NODE_ENV ??= 'test';     // assignment works
```

Для читання `process.env` у Deno потрібен прапорець `--allow-env`.

### API продуктивності {#performance-apis}

`performance.now()` працює в усіх трьох середовищах; `process.hrtime` доступний
лише в Node. Використовуйте `performance` для кросрантаймного вимірювання часу:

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

Web Crypto — універсальний підхід.

## Умовне пропускання тестів {#conditional-skips}

Адаптер середовища виконання Deno експортує `t.test` як звичайну функцію без методів `.skip`
або `.skipIf`. Щоб зберегти переносимість набору тестів між Node, Bun і Deno,
захищайте тести, специфічні для конкретного середовища, перевіркою `RUNTIME` перед реєстрацією або всередині
тіла тесту:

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

Документуйте в коментарі, **чому** середовище виконання виключено. Пропуски без пояснення з часом втрачають актуальність.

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

Порівнюйте перцентилі, а не одиничний запуск чи середнє арифметичне: одна затримка
планувальника зміщує середнє, але не впливає на медіану, а на навантаженій машині
саме це відрізняє вимірювання коду від вимірювання хоста. Запускайте тести
в усіх трьох середовищах виконання та порівнюйте — Bun зазвичай перемагає за чистою
продуктивністю JS; Node перемагає за зрілістю екосистеми; Deno перемагає за часом запуску.

## Де сама платформа використовує цей підхід {#where-the-platform-itself-uses-this}

Утилітарні пакети (`common`, `cuid`, `eventemitter`, `msgpack`) запускають
кросрантаймні набори тестів через `test/*.spec.ts` (і
`test/runtime/{bun,deno}-all.test.ts` у `common` та `eventemitter`) у
матрицях CI.

Titan і Omnitron орієнтовані лише на Node (Bun і Deno працюють для
середовища виконання, але демон розрахований на модель child_process у Node).

## Найкращі практики {#best-practices}

- **За замовчуванням обирайте кросрантаймність** для пакетів бібліотек.
- **Лише Node** для коду застосунків, якщо тільки застосунок явно не
  розрахований на Bun або Deno.
- **Використовуйте префікси `node:`** для вбудованих модулів усюди.
- **Віддавайте перевагу вебстандартам** (Web Crypto, `fetch`, `performance`,
  `URL`) замість специфічних для Node API, коли доступні обидва варіанти.
- **Документуйте пропуски** за допомогою `// skipIf bun: reason`.

## Антипатерни {#anti-patterns}

- Перевірки **`process.platform === 'darwin'`** у тестах, які
  мають бути переносимими. Виносьте платформоспецифічну логіку до
  модуля, що тестується, а в тестах перевіряйте поведінку узагальнено.
- **API, специфічний лише для Bun, у кросрантаймних тестах** без перевірки для пропуску —
  це призводить до прихованого збою в Node.
- **`__dirname` / `__filename`.** Замініть на
  `fileURLToPath(import.meta.url)`.

## Див. також {#see-also}

- [Огляд тестування](./index.md)
- [Пакет тестування](./testing-package.md) — API адаптера
- [Документація Bun](https://bun.sh/docs/cli/test)
- [Документація тестів Deno](https://docs.deno.com/runtime/manual/basics/testing/)
