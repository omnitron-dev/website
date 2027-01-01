---
sidebar_position: 3
id: "uk/auth/abac-conditions"
slug: "/uk/docs/auth/abac-conditions"
title: "Умови ABAC"
description: "Обчислення контекстних політик доступу (часові вікна, IP-правила, обмеження частоти запитів, прапорці функцій та власні предикати) за допомогою PolicyEngine та @Auth."
locale: "uk"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Умови ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` та `@Auth({ policies })`
реалізовані й застосовуються в `@omnitron-dev/titan/netron/auth`. Коли перевірки
ролі та дозволу недостатньо — коли доступ також залежить від того, **коли**,
**де** або **як нещодавно пройшов автентифікацію** викликач, — зареєструйте
вбудовану або власну політику ABAC у `PolicyEngine`.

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

`BuiltInPolicies` містить поширені варіанти:

| Фабрика                                          | Згенерована назва політики / призначення                       |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Відхиляти анонімних викликачів                                 |
| `requireRole(role)`                              | Потрібна одна роль                                             |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Поєднання кількох ролей                                        |
| `requirePermission(perm)`                        | Потрібен один дозвіл (з підтримкою шаблонів підстановки)       |
| `requireAnyPermission([…])`                      | Будь-який із перелічених                                       |
| `requirePermissionPattern(pattern)`              | Зіставляти дозволи викликача з glob- або regex-шаблоном        |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Часове вікно доби (`cacheable: false`)                         |
| `requireBusinessHours(config)`                   | Вікно робочих днів і годин (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                | Списки дозволених (`ip:whitelist:...`) / заблокованих (`ip:blacklist:...`) IP-адрес |
| `requireIPRange(cidr)`                           | Дозволяти викликачів у межах блоку CIDR                        |
| `requireAttribute(path, value)`                  | Перевірка довільного шляху через крапку в `ExecutionContext` (наприклад, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область видимості (scope) OAuth2/OIDC                          |
| `rateLimit(maxRequests, windowMs)`               | Обмеження частоти запитів у пам'яті на одного викликача (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Налаштовуване обмеження частоти запитів із журналюванням через logger (`cacheable: false`) |
| `requireTenantIsolation()`                       | Інваріант мультитенантності: тенант суб'єкта === тенант ресурсу |
| `requireEnvironment(env)`                        | Дозволяти лише в певному середовищі розгортання                |
| `requireFeatureFlag(flag, enabled?)`             | Обмеження за допомогою прапорця функції (`feature:<flag>:<enabled>`) |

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

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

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
> За замовчуванням `PolicyEngine` кешує рішення політик на 60 секунд, якщо не вказано
> `policy.cacheable === false`. Вбудовані фабрики часових вікон та обмеження частоти
> запитів встановлюють `cacheable: false` автоматично; якщо пропустити цей параметр у власній
> політиці підвищеної MFA-перевірки або обмеженій у часі політиці, прострочена перевірка
> продовжуватиме проходити успішно до 60 секунд.

`or` / `evaluateAny` виконують послідовне скорочене обчислення, щойно одна з гілок дозволяє доступ;
`and` / `evaluateAll` запускають усі гілки одночасно через `Promise.all` (вони **не**
виконують скороченого обчислення).

## Семантика відмов {#failure-semantics}

`enforceMethodAuthorization` створює помилку `TitanError` (`ErrorCode.FORBIDDEN`),
повідомленням (`message`) якої є `PolicyDecision.reason || 'Access denied by policy'`, а
HTTP-транспорт серіалізує це повідомлення безпосередньо в JSON-відповідь HTTP `403`.
Залишайте `PolicyDecision.reason` загальним і безпечним для викликачів — ніколи не додавайте
до `reason` внутрішню діагностику, часові мітки, секретні порогові значення чи стан облікового
запису. Деталі лише для операторів поміщайте в `PolicyDecision.metadata` та у ваш
журнал аудиту (див. [Журнал аудиту](./audit-trail.md)).

## Налаштування для окремого виклику {#per-call-configuration}

Деякі вбудовані політики приймають параметри, специфічні для конкретної перевірки.
`@Auth({ policies })` розпізнає **рядки з назвами політик** у реєстрі
`PolicyEngine` — він не приймає вбудованих об'єктів політик безпосередньо, — тому
зареєструйте параметризовану фабрику один раз під час ініціалізації,
а потім посилайтеся на неї за назвою, яку генерує фабрика:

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

Кожна фабрика формує своє значення `name` детерміновано на основі переданих
аргументів (див. вихідний код `BuiltInPolicies`), тож зареєстрований
екземпляр і посилання в `@Auth` завжди узгоджені.

## Див. також {#see-also}

- [Дозволи](./permissions.md) — простіший контроль лише за дозволами,
  який покриває ~80% випадків.
- [Індивідуальні перевизначення](./overrides.md) — додаткові права
  поверх дозволів, отриманих із ролей.
- [Журнал аудиту](./audit-trail.md) — кожне рішення політики
  фіксується в журналі аудиту разом із причиною відмови.
