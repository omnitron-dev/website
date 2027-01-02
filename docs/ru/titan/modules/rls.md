---
id: "ru/titan/modules/rls"
slug: "/ru/docs/titan/modules/rls"
title: "Гарды контекста RLS"
description: "Поставляемые декораторы-гарды контекста, семантика их обхода и граница ответственности с политиками базы данных."
locale: "ru"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Гарды контекста RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` — это публичная точка входа для
декораторов-гардов. Несмотря на путь, она не экспортирует `RlsModule` для регистрации.
Декораторы читают текущий контекст `@kysera/rls` напрямую.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Установите доверенный контекст перед вызовом метода. Контекст, полученный
из непроверенных данных запроса, не является границей авторизации.

## Гарды и поведение {#guards-and-behaviour}

| Экспорт | Проверка |
| --- | --- |
| `RequireRlsContext(options?)` | Контекст существует, а также выполняются выбранные требования к пользователю, тенанту, ролям и правам доступа |
| `RequireUser()` | В контексте присутствует пользователь |
| `RequireTenant()` | В контексте присутствует тенант |
| `RequireRole(role)` | В контексте есть пользователь и указанная роль |
| `RequirePermission(permission)` | В контексте есть пользователь и указанное право доступа |
| `RequireAdmin()` | Контекст явно помечен как `auth.isSystem`; одной лишь строки роли `admin` недостаточно |
| `RlsProtected(message?)` | Присутствует любой контекст RLS |
| `getRlsGuardRequirements(target, key)` | Считывает объявленные метаданные гарда |
| `RlsGuardError` | Ошибка, выбрасываемая при невыполнении требования гарда |
| `RLS_GUARD_METADATA_KEY` | Ключ метаданных, содержащий объявленные требования |

`RequireRlsContextOptions` принимает `requireUser`, `requireTenant`,
`roles`, `permissions` и `message`. Внутри `roles` и `permissions`
реализация принимает **любое** совпадающее значение. При указании обеих групп
проверку должна пройти каждая из них. Доверенный контекст с `auth.isSystem`
**обходит эти проверки**.

Обёртка является асинхронной. Дожидайтесь завершения методов с гардами через await и тестируйте как разрешённые,
так и отклонённые вызовы.

## Связывание аутентификации Netron с контекстом RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` экспортирует вспомогательные функции времени выполнения, которые отображают
аутентифицированный `AuthContext` из Netron в область выполнения `@kysera/rls`
(`@omnitron-dev/titan-database/rls` также реэкспортирует `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext` и `RlsGuardError`, тогда как
`getCurrentRLSAuthContext` и `type AuthContext` экспортируются только из
`@omnitron-dev/titan/netron/auth`):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Используйте `mapAuthToRLSContext(auth, options?)`, когда вам нужен непосредственно преобразованный объект `RLSContext`,
и ограничивайте применение `withSystemRLSContext` только проверенными внутренними задачами.

## Три раздельные границы {#three-separate-boundaries}

1. [Аутентификация RPC](../netron/authentication.md) устанавливает личность.
2. Гард контекста контролирует, может ли метод выполняться в этом контексте.
3. [RLS базы данных](./database.mdx) ограничивает читаемые или записываемые строки.

Сам по себе декоратор не устанавливает политики уровня строк в базе данных, не запускает
транзакцию и не передаёт идентификационные данные через удалённый вызов. Тестируйте изоляцию
тенантов на границе репозитория, включая случаи отсутствующего контекста и
межтенантного запроса.

Более широкий [мост RLS](../../auth/rls-bridge.md) является проектным предложением
по композиции. Его расширения для версионирования прав доступа и отслеживания активности
не входят в состав этих поставляемых гардов.
