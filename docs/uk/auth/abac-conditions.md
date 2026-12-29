---
sidebar_position: 3
id: "uk/auth/abac-conditions"
slug: "/uk/docs/auth/abac-conditions"
title: "Умови ABAC"
description: "Оцінювання контекстних політик доступу (часові вікна, IP-правила, обмеження частоти запитів, прапорці функцій та власні предикати) за допомогою PolicyEngine і @Auth."
locale: "uk"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Умови ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` та `@Auth({ policies })`
реалізовані й застосовуються в `@omnitron-dev/titan/netron/auth`. Коли перевірки
ролі та дозволу недостатньо — коли доступ також залежить від того, **коли**,
**звідки** або **наскільки нещодавно** абонент пройшов автентифікацію —
зареєструйте вбудовану або власну ABAC-політику в `PolicyEngine`.

`PolicyDefinition` — це іменована асинхронна функція без побічних ефектів,
яка приймає `ExecutionContext` запиту та повертає `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Вбудовані політики {#built-in-policies}

`BuiltInPolicies` надає типові заготовки:

| Фабрика                                          | Згенерована назва політики / призначення                                |
|--------------------------------------------------|-------------------------------------------------------------------------|
| `requireAuth()`                                  | Відхиляти анонімні виклики                                              |
| `requireRole(role)`                              | Потрібна одна конкретна роль                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбінування кількох ролей                                              |
| `requirePermission(perm)`                        | Потрібен один дозвіл (із підтримкою масок `*`)                          |
| `requireAnyPermission([…])`                      | Будь-який із переліку                                                   |
| `requirePermissionPattern(pattern)`              | Зіставлення дозволів абонента з шаблоном glob або регулярним виразом    |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                                        |
| `requireTimeWindow(start, end, tz?)`             | Часове вікно протягом доби (`cacheable: false`)                         |
| `requireBusinessHours(config)`                   | Вікно робочих днів і годин (`cacheable: false`)                         |
| `requireIP([…])` / `blockIP([…])`                | Списки дозволених (`ip:whitelist:...`) / заблокованих (`ip:blacklist:...`) IP-адрес |
| `requireIPRange(cidr)`                           | Дозволяти виклики з указаного CIDR-діапазону                            |
| `requireAttribute(path, value)`                  | Перевірка довільного шляху через крапку в `ExecutionContext` (наприклад, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область доступу (scope) OAuth2/OIDC                                     |
| `rateLimit(maxRequests, windowMs)`               | Обмеження частоти запитів у пам'яті на абонента (`cacheable: false`)    |
| `requireRateLimit(logger, config)`               | Налаштовуване обмеження частоти запитів із логером (`cacheable: false`) |
| `requireTenantIsolation()`                       | Інваріант мультитенантності: тенант актора === тенант ресурсу           |
| `requireEnvironment(env)`                        | Дозвіл лише в конкретному середовищі розгортання                        |
| `requireFeatureFlag(flag, enabled?)`             | Перевірка за прапорцем функцій (`feature:<flag>:<enabled>`)             |

## Власні політики {#custom-policies}

Власна політика — це звичайний об'єкт: зареєструйте його в
PolicyEngine і посилайтеся на нього за назвою з `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Композиція {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Встановлюйте `cacheable: false` для власних політик, чутливих до часу та частоти запитів.**
> За замовчуванням `PolicyEngine` кешує рішення політик протягом 60 секунд, якщо
> не задано `policy.cacheable === false`. Вбудовані фабрики часових вікон та
> обмеження частоти запитів встановлюють `cacheable: false` автоматично; якщо
> пропустити це у власній політиці додаткової MFA-перевірки або обмеженій у часі
> політиці, прострочена перевірка продовжить пропускати запити ще до 60 с.

Рушій виконує скорочене обчислення на першій вирішальній гілці — AND
завершується відмовою, щойно один лист відмовляє, а OR завершується
успіхом, щойно один із них надає доступ.

## Семантика відмов {#failure-semantics}

`enforceMethodAuthorization` створює `TitanError` (`ErrorCode.FORBIDDEN`),
у якого `message` дорівнює `PolicyDecision.reason || 'Access denied by policy'`, і
HTTP-транспорт серіалізує це повідомлення безпосередньо в JSON-відповідь HTTP `403`.
Залишайте `PolicyDecision.reason` узагальненим і безпечним для клієнтів — ніколи
не додавайте в `reason` внутрішню діагностику, часові мітки, секретні пороги
чи стан облікового запису. Деталі, призначені лише для операторів, записуйте в
`PolicyDecision.metadata` і в журнал аудиту (див. [Журнал аудиту](./audit-trail.md)).

## Конфігурація для окремого виклику {#per-call-configuration}

Деякі вбудовані політики приймають параметри, специфічні для конкретної
перевірки. `@Auth({ policies })` розпізнає **рядки з назвами політик** у
реєстрі `PolicyEngine` — він не приймає вбудовані об'єкти політик напряму —
тому зареєструйте параметризовану фабрику один раз під час запуску, а потім
посилайтеся на неї за назвою, яку генерує фабрика:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Кожна фабрика детерміновано формує своє поле `name` з переданих аргументів
(див. вихідний код `BuiltInPolicies`), тому зареєстрований екземпляр і
посилання в `@Auth` завжди залишаються узгодженими.

## Дивіться також {#see-also}

- [Дозволи](./permissions.md) — простіший механізм контролю доступу лише на
  основі дозволів, який покриває ~80% випадків.
- [Індивідуальні перевизначення](./overrides.md) — додаткові надання доступу
  понад дозволи, отримані з ролей.
- [Журнал аудиту](./audit-trail.md) — кожне рішення політики реєструється в
  журналі аудиту разом із причиною відмови.
