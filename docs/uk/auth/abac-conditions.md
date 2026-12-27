---
sidebar_position: 3
id: "uk/auth/abac-conditions"
slug: "/uk/docs/auth/abac-conditions"
title: "Умови ABAC"
description: "Проєктна пропозиція щодо оцінювання контекстних правил доступу, як-от часові вікна, мережеві умови та нещодавня автентифікація."
locale: "uk"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Умови ABAC {#abac-conditions}

:::caution{title="Проєктний RFC"}
Умови ABAC (перевірки за часом доби, IP-адресою, нещодавньою MFA) є частиною запланованого стека авторизації. Наразі Omnitron не обчислює предикати атрибутів запиту; наведені нижче структури політик відображають цільовий дизайн.
:::

Коли перевірки ролі та дозволу недостатньо — коли доступ також залежить від того, **коли**, **звідки** або **наскільки нещодавно пройшов автентифікацію** ініціатор виклику — використовуйте політику ABAC.

`PolicyDefinition` — це іменована, асинхронна функція без побічних ефектів, яка приймає `ExecutionContext` запиту та повертає `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Вбудовані політики {#built-in-policies}

`BuiltInPolicies` містить типові шаблони політик:

| Фабрика                                          | Призначення                                                    |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Відхилити анонімні виклики                                     |
| `requireRole(role)`                               | Потрібна одна роль                                             |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбінація кількох ролей                                       |
| `requirePermission(perm)`                         | Потрібен один дозвіл (із підтримкою символів узагальнення)    |
| `requireAnyPermission([…])`                       | Будь-який із перелічених дозволів                              |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Часове вікно доби                                              |
| `requireIP([…])` / `blockIP([…])`                 | Списки дозволених / заблокованих IP-адрес                      |
| `requireAttribute(path, value)`                   | Зіставлення за довільним шляхом через крапку в `ExecutionContext` (наприклад, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Область дії (scope) OAuth2/OIDC                                |
| `rateLimit(maxRequests, windowMs)`                | Обмеження частоти запитів на ініціатора виклику (політика повертає відмову при перевищенні ліміту) |
| `requireTenantIsolation()`                        | Інваріант мультитенантності: тенант суб'єкта === тенант ресурсу |
| `requireEnvironment(env)`                         | Дозвіл лише в конкретному середовищі розгортання               |
| `requireFeatureFlag(flag, enabled?)`              | Обмеження доступу за прапорцем функції (feature flag)          |

## Власні політики {#custom-policies}

Власна політика є звичайним об'єктом — зареєструйте її в PolicyEngine та посилайтеся на неї за назвою з `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Рушій виконує коротке замикання на першій вирішальній гілці — AND завершується відмовою, щойно один із листків забороняє доступ, а OR завершується успіхом, щойно один із них дозволяє.

## Семантика відмов {#failure-semantics}

`PolicyDecision.reason` записується до журналу аудиту разом із рішенням `false`, щоб оператор бачив, яка саме перевірка відхилила запит і чому. Показуйте цю причину адміністраторам через той самий інтерфейс журналу аудиту (див. [Журнал аудиту](./audit-trail.md)); ніколи не повертайте її ініціатору виклику — це витік інформації.

## Налаштування на рівні виклику {#per-call-configuration}

Деякі з вбудованих політик приймають параметри, специфічні для конкретної перевірки. `@Auth({ policies })` розв'язує **рядки з назвами політик** через реєстр `PolicyEngine` — він не приймає вбудовані об'єкти політик безпосередньо — тому зареєструйте параметризовану фабрику один раз під час ініціалізації, а потім посилайтеся на неї за назвою, яку генерує фабрика:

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

Кожна фабрика детерміновано формує своє поле `name` на основі переданих аргументів (див. вихідний код `BuiltInPolicies`), тому зареєстрований екземпляр і посилання в `@Auth` залишаються синхронізованими.

## Див. також {#see-also}

- [Дозволи](./permissions.md) — простіша перевірка лише за дозволами, що покриває ~80% випадків.
- [Перевизначення для користувачів](./overrides.md) — додаткові права поверх дозволів, успадкованих від ролей.
- [Журнал аудиту](./audit-trail.md) — кожне рішення політики фіксується в журналі аудиту разом із причиною відмови.
