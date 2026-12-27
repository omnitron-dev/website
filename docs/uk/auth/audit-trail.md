---
sidebar_position: 5
id: "uk/auth/audit-trail"
slug: "/uk/docs/auth/audit-trail"
title: "Журнал аудиту"
description: "Проєктна пропозиція щодо фіксації того, хто авторизував дію застосунку, та відстеження її до запису в журналі аудиту."
locale: "uk"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Журнал аудиту {#audit-trail}

:::caution{title="Проєктний RFC"}
Описана тут дисципліна структурованої таблиці `audit_logs` + отримання актора з JWT є частиною запланованого стека автентифікації. Сьогодні Omnitron записує активність оператора лише в журнал демона; типізована таблиця аудиту та наведені нижче допоміжні функції є еталонними проєктами.
:::

Кожна зміна, що має значення для авторизації, потрапляє до таблиці
`audit_logs` платформи. Журнал аудиту є основою підзвітності
платформи — без нього реконструкція подій після інциденту на
закритій анонімній платформі неможлива.

## Структура {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Два інваріанти, які платформа захищає механічно:

1. **`actorId` завжди береться з перевіреного JWT**
   (допоміжна функція `actorId()` у `@yourorg/auth-utils`). Його НІКОЛИ
   не зчитують із DTO запиту. Це усуває цілий клас помилок із підміною
   актора (підробити DTO, щоб записати свою дію на чуже ім'я).
2. **Таблиця `audit_logs` належить до рівня STRICT RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Сирий запит `sql\`SELECT …\`` без автентифікованого контексту
   відмовляється повертати рядки — єдиними легітимними записувачами є
   шляхи коду сервісного рівня, що виконуються з реальним JWT, або
   аварійний обхідний шлях `'system'` (міграції, воркери).

## Що журналюється {#what-gets-logged}

| Область                                       | Префікс дії                              |
|-----------------------------------------------|------------------------------------------|
| Призупинення / блокування / зміна ролі користувача | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD ролей (платформа)                        | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Перевизначення дозволів платформи на рівні користувача | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Перевизначення дозволів організації на рівні працівника | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Примусова передача права власності на організацію (адміністративне відновлення) | `admin.org.ownership.forceTransferred` |
| Життєвий цикл організації (схвалення / призупинення / блокування / верифікація) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Модерація магазинів                           | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Спори                                         | `dispute.moderatorAssigned`, `dispute.resolved` |
| Автентифікація (привілейовані дії над користувачем) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Кожен адміністративний RPC-метод, що змінює привілейований ресурс,
або записує дані безпосередньо через `AuditLogRepository.log()`, або
делегує це сервісу, який це робить (канонічним шаблоном є сервіси
керування окремими дозволами в [Перевизначення на рівні користувача](./overrides.md)).

## Інваріант відновлення та фіксації актора {#recovery--actor-capture-invariant}

Інтерфейс адміністративного відновлення
(`OrganizationsService.forceTransferOwnership`) вимагає від
оператора вказати `reason` (мінімум 8 символів) і
записує її до журналу аудиту разом з ідентифікатором
адміністратора, який виконує відновлення:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Такий самий патерн застосовується до інших дій на кшталт відновлення;
причина примусово перевіряється на рівні схеми RPC-zod, тому вона ніколи
не стає необов'язковою за домовленістю.

## Інтерфейс читання {#read-surface}

Інтерфейс адміністратора зчитує дані через RPC-сервіс `Audit`:

- `/admin/audit` — глобальна стрічка з фільтрацією за `action`,
  `targetType`, `targetId` та діапазоном дат.
- Вкладки аудиту для окремого користувача або організації — той самий запит, обмежений конкретною
  сутністю.

Сам шлях читання захищений дозволом `admin.audit.view` і
подвійно захищений політикою STRICT RLS для `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

Функція `deny(op, condition)` із `@kysera/rls` блокує операцію, коли умова
істинна; викликана без умови, вона **завжди** забороняє доступ. У поєднанні
з `skipFor: ['system']` операції запису заборонені для
кожної ролі, окрім `'system'`, тож записи аудиту можна створювати
лише через авторизований шлях сервісного рівня — і ніколи через
сирий клієнтський запит INSERT.

## Приховування чутливих даних {#redaction}

Довільні об'єкти `details` записуються як є. Діють два правила:

1. **Ніколи не додавайте паролі, секрети чи токени.** Загальноприйнятий
   формат — `{ field: 'password', changed: true }`
   — фіксуйте сам факт зміни поля, а не його значення.
2. **Для текстових полів довільного формату** (наприклад, `reason`) значення
   зберігається таким, як його ввів оператор. Журнал аудиту є внутрішнім
   інструментом для адміністраторів платформи.

Очищення історичних записів від чутливих даних — це окреме
пакетне завдання — процедуру дивіться у чеклісті безпеки.

## Див. також {#see-also}

- [Дозволи](./permissions.md) — `admin.audit.view` та
  реєстр, у якому він міститься.
- [Міст RLS](./rls-bridge.md) — гарантії рівня STRICT для
  `audit_logs`.
- [Ментальна модель](./mental-model.md) — як аудит поєднує чотири
  рівні разом.
