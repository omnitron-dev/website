---
sidebar_position: 2
id: "uk/auth/overrides"
slug: "/uk/docs/auth/overrides"
title: "Індивідуальні перевизначення"
description: "Проєктна пропозиція щодо надання або заборони окремого дозволу поряд із типовими правами ролі."
locale: "uk"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Індивідуальні перевизначення {#per-user-overrides}

:::caution{title="Проєктний RFC"}
Індивідуальні перевизначення дозволів користувача поверх типових прав ролі є частиною запланованого стеку авторизації. Наразі Omnitron зберігає лише пару `(user, role)`; таблиця перевизначень і правила об'єднання нижче описують цільову архітектуру.
:::

**Ефективний набір дозволів** користувача — це об'єднання:

1. типових дозволів кожної ролі, яку він має, ТА
2. будь-яких **користувацьких дозволів**, наданих йому безпосередньо.

Рівень перевизначень є суворо адитивним — перевизначення можуть лише ДОДАВАТИ права; щоб забрати дозвіл, успадкований від ролі, змініть роль користувача, а не заперечуйте окремий запис. Це зберігає шлях «визначення прав» (resolve) у вигляді єдиного об'єднання множин без несподіваної семантики віднімання.

## Чому існують перевизначення {#why-overrides-exist}

Без перевизначень єдиним способом надати одному модератору окрему додаткову можливість — наприклад, `admin.security.alerts` — було б підвищення його до рівня `security`, який містить увесь набір `admin.security.*`. Перевизначення виражають вужчий намір без побічних ефектів.

## Дві області дії, ідентична структура {#two-scopes-identical-shape}

| Область дії | Стовпець сховища | Сервіс |
|-------------|------------------|--------|
| Платформа | `users.customPermissions: string[]` | `UserPermissionService` |
| Організація | `employees.customPermissions: string[]` | `EmployeePermissionService` |

Кожен сервіс надає ті самі три операції:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Кожна мутація атомарно виконує три дії:

1. **Перевіряє** ключ дозволу за канонічним реєстром (`isValidPlatformPermission` / `isValidOrgPermission`). Помилки введення відхиляються.
2. **Записує рядок у журнал аудиту** (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Збільшує версію дозволів цільового об'єкта**, щоб кожен активний токен доступу, яким він володіє, став застарілим під час наступного запиту, а процес оновлення токена випустив новий JWT з оновленим набором.

## Визначення прав {#resolution}

`auth.service.signin` / `refresh` зчитує як набір, похідний від ролей, так і перевизначення, та записує їхнє об'єднання в JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Та сама структура застосовується в області дії організації через `DynamicPolicyService.loadPermissions`.

## Динамічне поширення {#live-propagation}

Надання або відкликання викликає `AuthService.bumpPermissionVersion(userId)`, що збільшує лічильник `omni:perm-v:{userId}` у Redis. Під час кожного автентифікованого виклику обгортка виклику ([Міст RLS → примусова перевірка permVer](./rls-bridge.md)) порівнює claim `pv` у JWT з актуальним лічильником:

- Рівні → запит виконується далі.
- Знімок токена старіший → `PERMISSION_VERSION_STALE` (401). Клієнтський процес оновлення токена випускає новий JWT з актуальним набором; початковий запит повторюється автоматично. Повторний вхід не потрібен.

Вікно поширення обмежене одним циклом RPC-запиту.

## Адміністративна поверхня RPC {#admin-rpc-surface}

Кінцеві точки на рівні платформи розташовані в `UsersService` і захищені дозволом `admin.users.permissions` (оголошений як `critical` у реєстрі — загальна роль `admin` НЕ отримує його автоматично, оператор надає його явно):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Кінцеві точки на рівні організації розташовані в `Organizations` і використовують той самий дозвіл `org.roles.assign`, що й призначення ролей (індивідуальні перевизначення для співробітника належать до тієї самої поверхні повноважень, що й призначення ролі в межах організації):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Див. також {#see-also}

- [Дозволи](./permissions.md) — реєстр, граматика, зіставлення.
- [Міст RLS](./rls-bridge.md) — лічильник permVer та обгортка виклику.
- [Журнал аудиту](./audit-trail.md) — що записує кожна мутація.
