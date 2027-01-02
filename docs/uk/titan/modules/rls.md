---
id: "uk/titan/modules/rls"
slug: "/uk/docs/titan/modules/rls"
title: "Захисники контексту RLS"
description: "Вбудовані декоратори захисту контексту, семантика їхнього обходу та межа з політиками бази даних."
locale: "uk"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Захисники контексту RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` — це публічна точка входу для декораторів
захисту. Попри свій шлях, вона не експортує `RlsModule` для реєстрації.
Декоратори безпосередньо зчитують поточний контекст `@kysera/rls`.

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

Встановлюйте довірений контекст перед викликом методу. Контекст, переданий
із неперевірених даних запиту, не є межею авторизації.

## Захисники та поведінка {#guards-and-behaviour}

| Експорт | Перевірка |
| --- | --- |
| `RequireRlsContext(options?)` | Контекст існує, а також виконуються вибрані вимоги до користувача, тенанта, ролей і дозволів |
| `RequireUser()` | У контексті є користувач |
| `RequireTenant()` | У контексті є тенант |
| `RequireRole(role)` | У контексті є користувач і вказана роль |
| `RequirePermission(permission)` | У контексті є користувач і вказаний дозвіл |
| `RequireAdmin()` | Контекст явно позначений як `auth.isSystem`; самого лише рядка ролі `admin` недостатньо |
| `RlsProtected(message?)` | Присутній будь-який контекст RLS |
| `getRlsGuardRequirements(target, key)` | Зчитує оголошені метадані захисника |
| `RlsGuardError` | Помилка, що виникає, коли вимога захисника не виконана |
| `RLS_GUARD_METADATA_KEY` | Ключ метаданих, що містить оголошені вимоги |

`RequireRlsContextOptions` приймає `requireUser`, `requireTenant`,
`roles`, `permissions` та `message`. У межах `roles` і `permissions`
реалізація приймає **будь-який** відповідний запис. Якщо вказано обидві групи,
кожна з них має пройти перевірку. Довірений контекст із `auth.isSystem`
**обходить ці перевірки**.

Обгортка є асинхронною. Очікуйте виконання захищених методів і тестуйте
як прийняті, так і відхилені виклики.

## Поєднання автентифікації Netron із контекстом RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` експортує допоміжні функції часу виконання,
які зіставляють автентифікований `AuthContext` Netron з областю виконання `@kysera/rls`
(`@omnitron-dev/titan-database/rls` також повторно експортує `mapAuthToRLSContext`,
`withAuthRLSContext`, `withSystemRLSContext` та `RlsGuardError`, тоді як
`getCurrentRLSAuthContext` і `type AuthContext` експортуються лише з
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

Використовуйте `mapAuthToRLSContext(auth, options?)`, коли вам потрібен
безпосередньо зіставлений об'єкт `RLSContext`, і обмежуйте використання
`withSystemRLSContext` лише внутрішніми завданнями, що проходять аудит.

## Три окремі межі {#three-separate-boundaries}

1. [RPC-автентифікація](../netron/authentication.md) встановлює ідентичність.
2. Захисник контексту контролює, чи може метод виконуватися в цьому контексті.
3. [RLS бази даних](./database.mdx) обмежує рядки, що зчитуються або записуються.

Сам лише декоратор не встановлює політики рядків у базі даних, не запускає
транзакцію та не поширює ідентичність через віддалений виклик. Тестуйте
ізоляцію тенантів на межі репозиторію, включно з відсутнім контекстом та
міжтенантним запитом.

Ширший [міст RLS](../../auth/rls-bridge.md) — це проєктна пропозиція для
композиції. Його розширення для версіонування дозволів і відстеження активності
існують окремо від цих вбудованих захисників.
