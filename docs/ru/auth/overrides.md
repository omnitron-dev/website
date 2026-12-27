---
sidebar_position: 2
id: "ru/auth/overrides"
slug: "/ru/docs/auth/overrides"
title: "Индивидуальные переопределения прав"
description: "Проектное предложение по выдаче или отзыву отдельных разрешений в дополнение к правам ролей по умолчанию."
locale: "ru"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Индивидуальные переопределения прав {#per-user-overrides}

:::caution{title="Проектный RFC"}
Переопределения разрешений для отдельных пользователей поверх прав ролей по умолчанию являются частью планируемого стека авторизации. Текущая версия Omnitron хранит только пары `(user, role)`; приведённые ниже таблица переопределений и правила слияния представляют собой целевую архитектуру.
:::

**Эффективный набор разрешений** пользователя представляет собой объединение:

1. Разрешений по умолчанию для каждой роли, которой он обладает, И
2. Любых **пользовательских разрешений**, выданных ему напрямую.

Слой переопределений строго аддитивен — переопределения могут только ДОБАВЛЯТЬ права; чтобы убрать разрешение, унаследованное от роли, необходимо сменить роль пользователя, а не отрицать отдельную запись. Это сохраняет путь вычисления прав (`resolve`) в виде простого объединения множеств без неожиданной семантики вычитания.

## Зачем нужны переопределения {#why-overrides-exist}

Без переопределений единственным способом выдать одному модератору одну дополнительную возможность — например, `admin.security.alerts` — было бы повышение его до уровня `security`, который несёт в себе весь набор `admin.security.*`. Переопределения позволяют выразить более узкое намерение без побочных эффектов.

## Две области видимости, единая структура {#two-scopes-identical-shape}

| Область видимости | Столбец хранения                            | Сервис                      |
|-------------------|---------------------------------------------|-----------------------------|
| Платформа         | `users.customPermissions: string[]`         | `UserPermissionService`     |
| Организация       | `employees.customPermissions: string[]`     | `EmployeePermissionService` |

Каждый сервис предоставляет одни и те же три операции:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Каждая мутация атомарно выполняет три действия:

1. **Проверяет** ключ разрешения по каноническому реестру (`isValidPlatformPermission` / `isValidOrgPermission`). Опечатки отклоняются.
2. **Записывает строку в журнал аудита** (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Увеличивает версию разрешений целевого субъекта**, чтобы каждый действующий токен доступа, которым он владеет, стал устаревшим при следующем запросе, а процесс обновления токена выпустил новый токен с обновлённым набором прав.

## Вычисление прав {#resolution}

`auth.service.signin` / `refresh` считывает как набор прав, полученный из ролей, так и переопределения, и зашивает их объединение в JWT:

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

Та же схема применяется в области видимости организации через `DynamicPolicyService.loadPermissions`.

## Оперативное распространение {#live-propagation}

Выдача или отзыв права вызывает `AuthService.bumpPermissionVersion(userId)`, который увеличивает счётчик `omni:perm-v:{userId}` в Redis. При каждом аутентифицированном вызове обёртка вызова ([Мост RLS → проверка permVer](./rls-bridge.md)) сравнивает claim `pv` в JWT с текущим значением счётчика:

- Равны → запрос выполняется дальше.
- Снимок в токене устарел → `PERMISSION_VERSION_STALE` (401). Механизм обновления токена на клиенте выпускает новый JWT с актуальным набором прав; исходный запрос автоматически повторяется. Повторный вход в систему не требуется.

Окно распространения ограничено одним циклом RPC (round-trip).

## Административный RPC-интерфейс {#admin-rpc-surface}

Платформенные конечные точки находятся в `UsersService` и защищены разрешением `admin.users.permissions` (объявлено как `critical` в реестре — обычная роль `admin` НЕ получает его по умолчанию, оператор выдаёт его явно):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Конечные точки на стороне организации находятся в `Organizations` и используют то же разрешение `org.roles.assign`, что и назначение ролей (переопределения для отдельных сотрудников относятся к той же области полномочий, что и назначение ролей внутри организации):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## См. также {#see-also}

- [Разрешения](./permissions.md) — реестр, грамматика, сопоставление.
- [Мост RLS](./rls-bridge.md) — счётчик permVer + обёртка вызова.
- [Журнал аудита](./audit-trail.md) — что записывает каждая мутация.
