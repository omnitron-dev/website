---
id: "ru/titan/modules/rls"
slug: "/ru/docs/titan/modules/rls"
title: "Защита контекста RLS"
description: "Поставляемые декораторы защиты контекста, семантика их обхода и разграничение с политиками базы данных."
locale: "ru"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Защита контекста RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` — это публичная точка входа для
декораторов защиты. Несмотря на свой путь, этот модуль не экспортирует `RlsModule` для регистрации.
Декораторы считывают текущий контекст `@kysera/rls` напрямую.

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

Перед вызовом метода необходимо установить доверенный контекст. Контекст, переданный
из непроверенных данных запроса, не является границей авторизации.

## Декораторы защиты и их поведение {#guards-and-behaviour}

| Экспорт | Проверка |
| --- | --- |
| `RequireRlsContext(options?)` | Контекст существует, а также выполнены выбранные требования к пользователю, тенанту, ролям и разрешениям |
| `RequireUser()` | В контексте присутствует пользователь |
| `RequireTenant()` | В контексте присутствует тенант |
| `RequireRole(role)` | В контексте присутствуют пользователь и указанная роль |
| `RequirePermission(permission)` | В контексте присутствуют пользователь и указанное разрешение |
| `RequireAdmin()` | Контекст явно помечен как `auth.isSystem`; одной только строковой роли `admin` недостаточно |
| `RlsProtected(message?)` | Присутствует любой контекст RLS |
| `getRlsGuardRequirements(target, key)` | Считывает объявленные метаданные защиты |
| `RlsGuardError` | Ошибка, возникающая при невыполнении требования защиты |
| `RLS_GUARD_METADATA_KEY` | Ключ метаданных, содержащий объявленные требования |

`RequireRlsContextOptions` принимает `requireUser`, `requireTenant`,
`roles`, `permissions` и `message`. Внутри `roles` и `permissions`
реализация принимает **любое** подходящее значение. Если переданы обе группы,
проверку должна пройти каждая из них. Доверенный контекст с `auth.isSystem`
**обходит эти проверки**.

Обёртка является асинхронной. Вызывайте защищённые методы с await и тестируйте как разрешённые,
так и отклонённые вызовы.

## Связывание аутентификации Netron с контекстом RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (и `@omnitron-dev/titan-database/rls`)
экспортирует вспомогательные функции среды выполнения, которые преобразуют аутентифицированный Netron `AuthContext` в
область выполнения `@kysera/rls`:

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
а `withSystemRLSContext` применяйте только для проверенных внутренних задач.

## Три отдельные границы {#three-separate-boundaries}

1. [Аутентификация RPC](../netron/authentication.md) устанавливает личность.
2. Защита контекста определяет, может ли метод выполняться в этом контексте.
3. [RLS базы данных](./database.mdx) ограничивает чтение и запись строк.

Сам по себе декоратор не устанавливает политики на уровне строк в базе данных, не запускает
транзакцию и не передаёт данные о личности через удалённый вызов. Тестируйте изоляцию
тенантов на границе репозитория, включая случаи отсутствующего контекста и
межтенантного запроса.

Более общий [мост RLS](../../auth/rls-bridge.md) представляет собой проектное предложение
по композиции. Его расширения для версионирования разрешений и отслеживания активности
не входят в состав этих поставляемых механизмов защиты.
