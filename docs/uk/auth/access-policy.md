---
id: "uk/auth/access-policy"
slug: "/uk/docs/auth/access-policy"
title: "Спільна політика доступу"
description: "Компактні переносні ролі та дозволи, спільні для емітентів, серверів та інтерфейсів."
locale: "uk"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Спільна політика доступу {#shared-access-policy}

`@omnitron-dev/access` — це реалізоване ядро політики доступу без зовнішніх залежностей. Воно працює в браузерах, на серверах і у воркерах. Ви можете використовувати власний словник ролей і каталог дозволів або імпортувати необов'язковий пресет платформи. Автентифікація, збереження даних, володіння ресурсами та інфраструктура залишаються окремими рішеннями.

Установіть його з [реєстру пакетів Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Обирайте саме те, що вам потрібно {#choose-exactly-what-you-need}

| Точка входу | Включає |
| --- | --- |
| `@omnitron-dev/access` | Фабрика ролей і примітиви дозволів |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Зіставлення, скомпільовані перевірки, допоміжні функції каталогу та типи |
| `@omnitron-dev/access/platform` | Необов'язковий пресет `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Фасад сумісності для ядра та пресету платформи |

Пакет постачається у форматі ESM із файлами декларацій та `sideEffects: false`. Він не імпортує вбудовані модулі Node, бібліотеки JWT, контейнер Titan, React або мережеві клієнти. Як вузькі імпорти, так і іменований імпорт із кореня пакета підтримують tree shaking. Імпорт допоміжних функцій дозволів не конструює ієрархію платформи.

## Визначення політики ролей {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Ранг і успадкування відповідають на різні питання. `level` впорядковує видимість, модерацію та призначення ролей. `inherits` явно додає можливості. Рецензент має вищий ранг, ніж автор, але не успадковує права авторства. Ролі дослідника та клієнта з однаковим рангом можуть залишатися незалежними. Успадкування має бути ациклічним; невідомі батьківські ролі, некоректні ранги та порожні визначення призводять до помилки під час конструювання.

Визначення копіюються, а розгортання ролей обчислюються заздалегідь. Повернені масиви не можуть змінювати політику. Незалежні застосунки можуть повторно використовувати назви ролей без глобальної конфігурації або спільного стану.

| Операція | Контракт |
| --- | --- |
| `rolePriority(role)` | Відомий ранг; `-1` для невідомої ролі, null або undefined |
| `effectiveLevel(roles)` | Найвищий розпізнаний ранг; `-1`, якщо такого немає |
| `canSeeRole(actorRoles, targetRole)` | Відома цільова роль на рівні рангу суб'єкта дії або нижче |
| `canModerateRole(actorRoles, targetRole)` | Відома цільова роль строго нижче рангу суб'єкта дії |
| `visibleRolesFor(actorRoles, candidates)` | Фільтрує кандидатів за видимістю |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Відомі кандидати, доступні для призначення в межах рангу; виключає передану поточну роль |
| `expandRoles(role)` / `expandRoleSet(roles)` | Стабільне, дедупліковане розгортання успадкування |
| `priorities` | Заморожений об'єкт пошуку без прототипу для адаптерів, наприклад для генерації SQL |

Невідомі ролі ніколи не стають об'єктами видимості, модерації чи призначення. Розгортання зберігає невідомі твердження (claims) для застосунків із незалежними ролями; збереження рядка не надає йому повноважень. Автентифікуйте суб'єкта перед викликом політики та перевіряйте збережені права доступу за вашим каталогом.

## Спільний каталог дозволів {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` зберігає словник областей дії (scope) застосунку. Поля `domain`, `category`, `label`, `description` та `risk` підтримують адміністративні інтерфейси; вони не впливають на зіставлення. Обмежте каталог відповідною областю дії перед валідацією нового права доступу. Валідатор приймає `*`, тому право делегувати його потрібно контролювати окремо.

## Явний вибір семантики зіставлення {#select-matching-semantics-explicitly}

| Надане право → необхідне | `explicit` | `hierarchical` (за замовчуванням) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, сумісність із транспортом | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → будь-який ключ | true | true |

Крапки визначають ієрархію; двокрапки є буквальними символами. Загальної мови шаблонів glob або регулярних виразів немає. Підстановлювальне значення мають лише повне `*` і суфікс `.*`. У каталозі застосунку надавайте перевагу провалідованим непорожнім конкретним ключам.

`permissionGrants` порівнює одне надане право. `hasPermission` переглядає список у пошуках одного необхідного ключа. `createPermissionChecker` одноразово створює знімок наданих прав, використовує точний пошук у Set і перевіряє межі за крапками необхідного ключа. Завдяки цьому повторні перевірки не сканують кожне право доступу. Перестворюйте засіб перевірки після зміни суб'єкта або наданих прав; не зберігайте глобальний екземпляр між запитами.

`hasAllPermissions` і `hasAnyPermission` компілюються один раз за виклик. Порожній список вимог задовольняє умову «усі з» (all-of) і не проходить умову «будь-який з» (any-of). `resolvePermissions` повертає розпізнані чинні ключі в порядку каталогу. `expandWildcards` — це допоміжна функція сумісності: вона розгортає символи підстановки, але зберігає конкретні права доступу без змін, включно з незареєстрованими.

## Поєднання автентифікації та контролю доступу {#compose-authentication-and-enforcement}

- У разі використання непрозорих сесій завантажте обліковий запис і надані права з вашого адаптера сесій, а потім оцініть чисту політику. JWT і Titan Auth не потрібні.
- Із [пресетом shared-session](../titan/modules/shared-session.md) передайте `roleExpander: rolePolicy.expandRoleSet`. Використовуйте одне й те саме визначення під час випуску та перевірки токенів. Зберігайте емітента, простір імен сесій і політику відкликання в адаптері автентифікації.
- Із захисним механізмом `@Auth` у Netron зіставлення дозволів залишається **явним (explicit)**. Його наявні допоміжні функції тепер делегують роботу цьому ядру без зміни цього транспортного контракту.
- В інтерфейсі користувача використовуйте той самий каталог і механізм зіставлення для визначення, які дії відображати. Кожна мутація все одно потребує рішення сервера на основі поточних повноважень.

Перед призначенням ролі переконайтеся, що суб'єкт дії може модерувати поточну роль цільового користувача, перевірте запитану роль за списком дозволених варіантів та застосуйте правила саморедагування і тенанта. Самі лише варіанти у випадному списку не є механізмом контролю доступу. Для SQL-фільтрації відхиляйте невідомі цільові ранги до порівняння рівнів: саме по собі порівняння `-1 <= 3` помилково відкрило б доступ до невідомих ролей. У разі збою пошуку політики відмовляйте в доступі; порожній список винятків означає необмежений доступ.

Сервісні ідентичності відокремлені від рангів ролей користувачів. Твердження з назвою `service_role` саме по собі не автентифікує машину і не обходить політику ресурсів. Лише довірена межа автентифікації може встановити таку ідентичність.

## Оцінка обмежень політики сесії {#evaluate-session-policy}

Використовуйте `@omnitron-dev/access/session-policy`, щоб застосовувати незалежні від транспорту та сховища обмеження до вже автентифікованої сесії:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` завершується відмовою (fail-closed) у разі невідомих ключів, некоректної тривалості, неправильно сформованих часових вікон (до 64 вікон, валідні назви часових поясів IANA) або міток часу `createdAt` у майбутньому (перевіряється щоразу, коли задано `maxSessionDuration`). Нічні вікна (`startHour > endHour`) тривають від `startHour` кожного зазначеного дня до `endHour` наступного дня у часовому поясі цього вікна. Передача `null` явно дозволяє сесію без додаткових обмежень.

## Необов'язковий пресет платформи та міграція {#optional-platform-preset-and-migration}

Пресет експортує `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` та `expandRoleSet`.

Його ранги: `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. `security` успадковує лише `user`; `admin` поєднує модерацію та безпеку. Застаріле твердження `boss` для сумісності розгортається у `user`, але не має незалежного рангу та не може призначатися. Невідомі твердження проходять крізь розгортання без змін, не стаючи ролями платформи, доступними для призначення.

Наявні імпорти `titan-auth/access` залишаються підтримуваними. Нова спільна політика для інтерфейсу користувача та сервера має імпортувати `access/permissions` і безпосередньо `access/roles` або `access/platform`. Суттєвим посиленням є те, що невідомі цільові ролі відхиляються. Наявні валідні ролі платформи та шаблони дозволів зберігають свою поведінку. Під час міграції свідомо розрізняйте явний режим Netron та ієрархічний режим застосунку.

## Перевірка та бюджет збірки {#verification-and-build-budget}

Запустіть `pnpm --filter @omnitron-dev/access test` і `pnpm --filter @omnitron-dev/access check:bundle` у робочій області вихідного коду. Перевірка бандла компілює браузерний ESM, відхиляє зовнішні модулі часу виконання та небажані пресети ролей, а також контролює ліміт у 8 КіБ мініфікованого коду на кожну тестовану точку входу. З esbuild 0.28.2 фікстура засобу перевірки дозволів займає 328 байтів у мініфікованому вигляді / 242 байти у gzip; фікстура фабрики ролей — 1 651 / 797 байтів. Це ізольовані фікстури, а не розміри бандлів реальних застосунків чи вимірювання затримки.

Регресійний набір тестів охоплює незалежні ієрархії, цикли, імена у формі властивостей прототипу, невідомі ролі, незмінні знімки та вичерпну узгодженість між скомпільованим і поодиноким зіставленням прав доступу в обох режимах. Тести споживачів також мають охоплювати володіння тенантами, відкликання токенів/сесій і забезпечення дотримання прав на рівні бази даних.
