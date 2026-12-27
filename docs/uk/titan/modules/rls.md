---
id: "uk/titan/modules/rls"
slug: "/uk/docs/titan/modules/rls"
title: "Гарди контексту RLS"
description: "Вбудовані декоратори-гарди контексту, семантика їх обходу та межа з політиками бази даних."
locale: "uk"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Гарди контексту RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` є публічною точкою входу для
декораторів-гардів. Попри такий шлях, вона не експортує `RlsModule` для реєстрації.
Декоратори зчитують поточний контекст `@kysera/rls` безпосередньо.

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

Встановіть довірений контекст перед викликом методу. Контекст, переданий
із неперевірених даних запиту, не є межею авторизації.

## Гарди та поведінка {#guards-and-behaviour}

| Експорт | Перевірка |
| --- | --- |
| `RequireRlsContext(options?)` | Наявність контексту, а також вибрані вимоги до користувача, тенанта, ролі й дозволу |
| `RequireUser()` | У контексті є користувач |
| `RequireTenant()` | У контексті є тенант |
| `RequireRole(role)` | У контексті є користувач і вказана роль |
| `RequirePermission(permission)` | У контексті є користувач і вказаний дозвіл |
| `RequireAdmin()` | Контекст явно позначений як `auth.isSystem`; самого лише рядка ролі `admin` недостатньо |
| `RlsProtected(message?)` | Присутній будь-який контекст RLS |
| `getRlsGuardRequirements(target, key)` | Зчитує оголошені метадані гарда |
| `RlsGuardError` | Помилка, що виникає, коли вимога гарда не виконана |
| `RLS_GUARD_METADATA_KEY` | Ключ метаданих, що містить оголошені вимоги |

`RequireRlsContextOptions` приймає `requireUser`, `requireTenant`,
`roles`, `permissions` та `message`. У межах `roles` і `permissions`
реалізація приймає **будь-який** відповідний елемент. Якщо вказати обидві групи,
обидві групи мають пройти перевірку. Довірений контекст з `auth.isSystem`
**обходить ці перевірки**.

Обгортка є асинхронною. Очікуйте завершення захищених методів через await і тестуйте як дозволені,
так і відхилені виклики.

## Зв'язування автентифікації Netron з контекстом RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (і `@omnitron-dev/titan-database/rls`)
експортує допоміжні функції часу виконання, які відображають автентифікований `AuthContext` у Netron
на область виконання `@kysera/rls`:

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

Використовуйте `mapAuthToRLSContext(auth, options?)`, коли вам потрібен безпосередньо
відображений об'єкт `RLSContext`, і обмежуйте `withSystemRLSContext` лише внутрішніми завданнями, що проходять аудит.

## Три окремі межі {#three-separate-boundaries}

1. [Автентифікація RPC](../netron/authentication.md) встановлює ідентичність.
2. Гард контексту контролює, чи може метод виконуватися в цьому контексті.
3. [RLS бази даних](./database.mdx) обмежує рядки, які зчитуються або записуються.

Сам лише декоратор не встановлює політики рядків бази даних, не запускає
транзакцію та не передає ідентичність крізь віддалений виклик. Тестуйте ізоляцію
тенантів на межі репозиторію, зокрема відсутній контекст і
міжтенантний запит.

Ширший [міст RLS](../../auth/rls-bridge.md) є проєктною пропозицією
для композиції. Його розширення для версіонування дозволів і відстеження активності
відокремлені від цих вбудованих гардів.
