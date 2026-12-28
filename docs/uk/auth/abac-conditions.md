---
sidebar_position: 3
id: "uk/auth/abac-conditions"
slug: "/uk/docs/auth/abac-conditions"
title: "Умови ABAC"
description: "Обчислення контекстних політик доступу (часових вікон, IP-правил, обмежень частоти запитів, прапорців функцій і власних предикатів) за допомогою PolicyEngine та @Auth."
locale: "uk"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Умови ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` і `@Auth({ policies })`
реалізовані та застосовуються в `@omnitron-dev/titan/netron/auth`. Коли перевірки
ролі та дозволу недостатньо — коли доступ також залежить від того, **коли**,
**звідки** або **як нещодавно пройшов автентифікацію** клієнт — зареєструйте
вбудовану або власну ABAC-політику в `PolicyEngine`.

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

`BuiltInPolicies` надає стандартні шаблони:

| Фабрика                                          | Згенерована назва політики / призначення                       |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Відхиляти анонімних клієнтів                                   |
| `requireRole(role)`                               | Потрібна одна конкретна роль                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбінування кількох ролей                                     |
| `requirePermission(perm)`                         | Потрібен один дозвіл (з підтримкою підстановок)                |
| `requireAnyPermission([…])`                       | Будь-який із переліку                                          |
| `requirePermissionPattern(pattern)`               | Зіставлення дозволів клієнта з glob/regex-шаблоном             |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Часове вікно протягом доби (`cacheable: false`)                |
| `requireBusinessHours(config)`                    | Вікно робочих днів і годин (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                 | Списки дозволених (`ip:whitelist:...`) / заблокованих (`ip:blacklist:...`) IP |
| `requireIPRange(cidr)`                            | Дозволяти клієнтів із діапазону CIDR                           |
| `requireAttribute(path, value)`                   | Довільне зіставлення шляху з крапками в `ExecutionContext` (наприклад, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Область дії OAuth2/OIDC                                        |
| `rateLimit(maxRequests, windowMs)`                | Обмеження частоти запитів на клієнта в пам'яті (`cacheable: false`) |
| `requireRateLimit(logger, config)`                | Налаштовуване обмеження частоти запитів із підтримкою логера (`cacheable: false`) |
| `requireTenantIsolation()`                        | Інваріант мультитенантності: тенант актора === тенант ресурсу  |
| `requireEnvironment(env)`                         | Дозвіл лише в конкретному середовищі розгортання               |
| `requireFeatureFlag(flag, enabled?)`              | Керування доступом через прапорець функції (`feature:<flag>:<enabled>`) |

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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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
> не вказано `policy.cacheable === false`. Вбудовані фабрики часових вікон і обмежень
> частоти запитів встановлюють `cacheable: false` автоматично; якщо пропустити
> це налаштування у власній політиці підвищеної MFA або часового обмеження,
> перевірка, термін дії якої вже минув, може продовжувати проходити до 60 с.

Рушій припиняє обчислення за схемою короткого замикання на першій вирішальній
гілці — AND завершується відмовою, щойно один із листків відхиляє запит, а OR
завершується успіхом, щойно один із листків дозволяє доступ.

## Семантика відмов {#failure-semantics}

`PolicyDecision.reason` записується в журнал аудиту разом із рішенням `false`,
щоб оператор бачив, який саме шлюз відмовив у доступі та чому. Показуйте цю
причину адміністраторам через той самий інтерфейс журналу аудиту (див.
[Журнал аудиту](./audit-trail.md)); ніколи не повертайте її клієнту — це
витік інформації.

## Налаштування для окремих викликів {#per-call-configuration}

Деякі вбудовані політики приймають параметри, специфічні для конкретного шлюзу.
`@Auth({ policies })` розв'язує **рядки з назвами політик** у реєстрі
`PolicyEngine` — він не приймає вбудовані об'єкти політик, — тому зареєструйте
параметризовану фабрику один раз під час початкового завантаження, а потім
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

Кожна фабрика детерміновано виводить своє поле `name` з переданих аргументів
(див. вихідний код `BuiltInPolicies`), тому зареєстрований екземпляр і
посилання в `@Auth` завжди залишаються узгодженими.

## Дивіться також {#see-also}

- [Дозволи](./permissions.md) — простіший шлюз лише на основі дозволів,
  який покриває ~80% випадків.
- [Перевизначення для користувачів](./overrides.md) — додаткові права
  понад дозволи, отримані від ролей.
- [Журнал аудиту](./audit-trail.md) — кожне рішення політики
  записується в журнал аудиту разом із причиною відмови.
