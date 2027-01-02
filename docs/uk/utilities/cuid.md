---
sidebar_position: 3
id: "uk/utilities/cuid"
slug: "/uk/docs/utilities/cuid"
title: "Генератор ідентифікаторів cuid"
description: "Стійкі до колізій URL-безпечні унікальні ідентифікатори для розподілених систем."
locale: "uk"
canonicalId: "utilities/cuid"
canonicalSha256: "1c5d9eff80b031da"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Швидкий, стійкий до колізій генератор унікальних ідентифікаторів. URL-безпечні,
непрозорі та невідсортовані, придатні для розподілених систем, де
потрібна генерація ID без координації.

Перевірено за кодом у `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — генерує ідентифікатор (типово 16 символів).
- `isCuid(id)` — швидка перевірка валідності (перший символ `a-z`, решта `[a-z0-9]`, довжина 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — повертає замикання,
  яке генерує ідентифікатори із заданою довжиною, відбитком або початковим значенням
  лічильника. Залишайте `length` у межах `2..32`, якщо згенеровані ID перевірятимуться
  за допомогою `isCuid()` (значення понад `32` перевищують максимальну довжину для `isCuid()`).

## Властивості {#properties}

| Властивість | Значення |
| ----------- | -------- |
| Довжина | 16 символів (типово; налаштовується через `createOptimizedCuid`) |
| Алфавіт | `[a-z0-9]` (URL-безпечний, нечутливий до регістру) |
| Із часовим початковим значенням | Так — `Date.now()` та лічильник процесу передаються у хеш, але результатом є дайджест SHA3-512, а **не** буквальний часовий префікс |
| Стійкість до колізій | Хеш від часу + солі для кожного виклику + монотонного лічильника + відбитка процесу |
| Передбачуваність | Ні — хешований вивід із сіллю |
| Швидкість | ~3 млн ID/с на сучасних CPU |

## Формат {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Перший символ — випадкова літера `a–z`; решта — це дайджест SHA3-512 у системі
числення base36 від мітки часу, солі для кожного виклику, монотонного лічильника та
відбитка процесу. У значенні **немає** буквального підрядка часу чи лічильника,
який можна було б розібрати назад — ідентифікатори є повністю невідсортованими.

## Коли використовувати cuid {#when-to-use-cuid}

- **Розподілені первинні ключі** — генеруйте на клієнті та передавайте на
  сервер без додаткових мережевих запитів для координації.
- **Публічні ідентифікатори** — достатньо короткі для URL і достатньо непрозорі,
  щоб не розкривати порядок створення чи обсяги даних.
- **Непрозорі ідентифікатори без координації** — генеруйте будь-де
  без центрального розподільника та без розкриття кількості записів чи
  порядку вставки.

## Коли НЕ варто використовувати cuid {#when-not-to-use-cuid}

- **Криптографічна випадковість** — cuid стійкий до колізій, але
  не є криптографічно випадковим. Для токенів сесії або ключів API
  використовуйте `crypto.randomBytes`.
- **Ключі з лексичним сортуванням за часом** — результатом є хеш із сіллю,
  а не сортований часовий префікс. Сортування за cuid **не** дає
  хронологічного порядку. Якщо вам це потрібно, використовуйте схему snowflake або ULID.
- **Числові ідентифікатори** — cuid є рядком. Якщо вам потрібні цілочислові
  первинні ключі, використовуйте схему на зразок snowflake.

## Приклади {#examples}

### Генерація ID для сутностей {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### Ідентифікатори запитів {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Ключі ідемпотентності {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Клієнт генерує ключ і в разі мережевої помилки повторює запит із
тим самим ключем — сервер виконує дедуплікацію.

### Типові значення в базі даних {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` не залежить від `@omnitron-dev/cuid` — його
вбудованим помічником для ID у базі даних є `UUID_V7_DEFAULT` (`uuid_v7()`) для PostgreSQL
у парі з `generateUuidV7()` із `@omnitron-dev/titan/utils`. Генеруйте
значення `cuid()` явно в коді застосунку, коли вам потрібні короткі, URL-безпечні
рядкові ідентифікатори.

## Продуктивність {#performance}

| Сценарій | Пропускна здатність |
| -------- | ------------------- |
| Однопотоковий сучасний CPU | ~3 млн ID/с |
| У гарячому циклі (без I/O) | ~5+ млн ID/с |
| Між процесами (лічильник скидається для кожного процесу) | лінійна, без конкуренції за блокування |

З погляду викликача генератор не зберігає стану — між
викликами немає конкуренції за блокування.

## Де використовується в стеку {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — клієнтська кореляція та ідентифікатори
  запитів (внутрішній споживач пакета у версії `v0.4.48`).
- **Код застосунку** — URL-безпечні ідентифікатори, зручні для поширення (коротші за
  36-символьний UUID). Серверні пакети Titan/Omnitron використовують `generateUuidV7()` із
  `@omnitron-dev/titan/utils` або UUID з `node:crypto` для збережених рядків і
  внутрішніх ідентифікаторів замість залежності від `@omnitron-dev/cuid`.

## Дивіться також {#see-also}

- [common](./common.md) — суміжна утиліта (предикати, проміси тощо)
- [titan-database](../titan/modules/database.mdx) — первинні ключі бази даних (використовує `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  криптографічна альтернатива, коли самої лише стійкості до колізій недостатньо
