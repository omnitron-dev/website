---
id: "uk/auth/access-policy"
slug: "/uk/docs/auth/access-policy"
title: "Спільна політика доступу"
description: "Компактні, портативні ролі та дозволи, спільні для емітентів, серверів та інтерфейсів."
locale: "uk"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Спільна політика доступу {#shared-access-policy}

`@omnitron-dev/access` — це реалізоване ядро політик без зовнішніх залежностей. Воно працює в браузерах, на серверах і у воркерах. Використовуйте власний словник ролей і каталог дозволів або імпортуйте опційний платформний пресет. Автентифікація, збереження стану, володіння ресурсами та інфраструктура залишаються окремими виборами.

Установіть його з [реєстру пакетів Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Обирайте лише те, що вам потрібно {#choose-exactly-what-you-need}

| Точка входу | Що містить |
| --- | --- |
| `@omnitron-dev/access` | Фабрика ролей і примітиви дозволів |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Зіставлення, скомпільовані перевірки, допоміжні функції каталогу та типи |
| `@omnitron-dev/access/platform` | Опційний пресет `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Фасад сумісності для ядра та платформного пресета |

Пакет постачається у форматі ESM разом із файлами оголошень типів і має `sideEffects: false`. Він не імпортує вбудованих модулів Node, бібліотек JWT, контейнера Titan, React чи мережевого клієнта. Як вузькі імпорти, так і іменований імпорт із кореня пакета підтримують tree shaking. Імпорт допоміжних функцій дозволів не створює платформну ієрархію.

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

Ранг і успадкування відповідають на різні питання. `level` задає порядок видимості, модерації та призначення ролей. `inherits` явно додає можливості. Рецензент має вищий ранг, ніж автор, але не успадковує авторство. Ролі дослідника та клієнта з однаковим рангом можуть залишатися незалежними. Успадкування має бути ациклічним; невідомі батьківські ролі, некоректні ранги та порожні визначення призводять до помилки під час побудови.

Визначення копіюються, а розгортання обчислюються заздалегідь. Повернуті масиви не можуть змінити політику. Незалежні застосунки можуть повторно використовувати назви ролей без глобальної конфігурації чи спільного стану.

| Операція | Контракт |
| --- | --- |
| `rolePriority(role)` | Відомий ранг; `-1` для невідомої ролі, null або undefined |
| `effectiveLevel(roles)` | Найвищий розпізнаний ранг; `-1`, якщо жодного не знайдено |
| `canSeeRole(actorRoles, targetRole)` | Відома цільова роль із рангом, не вищим за ранг суб'єкта |
| `canModerateRole(actorRoles, targetRole)` | Відома цільова роль із рангом, строго нижчим за ранг суб'єкта |
| `visibleRolesFor(actorRoles, candidates)` | Фільтрує кандидатів за правилами видимості |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Відомі кандидати, доступні для призначення в межах рангу; виключає передану поточну роль |
| `expandRoles(role)` / `expandRoleSet(roles)` | Стабільне, дедупліковане розгортання успадкування |
| `priorities` | Заморожений словник без прототипу для адаптерів, зокрема для генерації SQL |

Невідомі ролі ніколи не стають цілями для видимості, модерації чи призначення. Розгортання зберігає невідомі клейми для застосунків із незалежними ролями; збереження рядка не надає йому повноважень. Виконайте автентифікацію принципала перед викликом політики та перевіряйте збережені права доступу за вашим каталогом.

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

`PermissionDefinition<Scope>` зберігає словник областей дії (scope) застосунку. Поля `domain`, `category`, `label`, `description` та `risk` підтримують адміністративні інтерфейси й не впливають на зіставлення дозволів. Обмежуйте каталог відповідною областю дії перед валідацією нового надання прав. Валідатор приймає `*`, тому право на його делегування потрібно контролювати окремо.

## Явний вибір семантики зіставлення {#select-matching-semantics-explicitly}

| Наданий дозвіл → необхідний | `explicit` | `hierarchical` (за замовчуванням) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, сумісність із транспортом | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → будь-який ключ | true | true |

Крапки визначають ієрархію; двокрапки є звичайними літеральними символами. Тут немає загальної мови шаблонів glob або регулярних виразів. Підстановочне значення мають лише повний ключ `*` і суфікс `.*`. У каталозі застосунку варто використовувати провалідовані непорожні конкретні ключі.

`permissionGrants` порівнює один наданий дозвіл. `hasPermission` переглядає список у пошуках одного необхідного ключа. `createPermissionChecker` один раз робить знімок наданих дозволів, використовує точний пошук у Set і перевіряє межі за крапками необхідного ключа. Тож повторні перевірки не сканують кожен дозвіл. Перебудовуйте засіб перевірки після зміни принципала або наданих дозволів; не зберігайте глобальний екземпляр між запитами.

`hasAllPermissions` і `hasAnyPermission` виконують компіляцію один раз за виклик. Порожній набір вимог задовольняє умову «усі з» (all-of) і не проходить умову «будь-який з» (any-of). `resolvePermissions` повертає розпізнані чинні ключі в порядку каталогу. `expandWildcards` — це допоміжна функція сумісності: вона розгортає символи підстановки, але зберігає конкретні надані дозволи дослівно, включно з незареєстрованими.

## Поєднання автентифікації та контролю доступу {#compose-authentication-and-enforcement}

- У разі непрозорих сесій завантажте обліковий запис і надані дозволи з адаптера сесій, а потім оцініть чисту політику. JWT і Titan Auth не потрібні.
- Із [пресетом shared-session](../titan/modules/shared-session.md) передайте `roleExpander: rolePolicy.expandRoleSet`. Використовуйте те саме визначення під час випуску та перевірки токена. Зберігайте емітента, простір імен сесій і політику відкликання в адаптері автентифікації.
- Із шлюзом `@Auth` у Netron зіставлення дозволів залишається **явним**. Його наявні допоміжні функції тепер делегують роботу цьому ядру, не змінюючи цей транспортний контракт.
- В інтерфейсі користувача використовуйте той самий каталог і механізм зіставлення, щоб визначати, які дії показувати. Кожна мутація все одно потребує рішення на сервері відповідно до поточних повноважень.

Перед призначенням ролі переконайтеся, що суб'єкт може модерувати поточну роль цільового користувача, перевірте запитану роль за списком дозволених варіантів і забезпечте дотримання правил саморедагування та тенанта. Сам лише список варіантів у випадному меню не є контролем доступу. Для SQL-фільтрації відхиляйте невідомі ранги цілей перед порівнянням рівнів: сама умова `-1 <= 3` помилково відкрила б невідомі ролі. У разі помилки пошуку політики відмовляйте в доступі; порожній список виключень означає необмежений дозвіл.

Сервісні ідентичності відокремлені від рангу ролей людей. Клейм із назвою `service_role` сам по собі не автентифікує машину і не обходить політику ресурсів. Лише довірена межа автентифікації може встановити таку ідентичність.

## Оцінка обмежень політики сесій {#evaluate-session-policy}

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

`evaluateSessionPolicy` працює за принципом fail-closed у разі невідомих ключів, некоректних тривалостей, неправильно сформованих часових вікон (до 64 вікон, коректні назви часових поясів IANA) або міток часу `createdAt` у майбутньому. Нічні вікна (`startHour > endHour`) тривають від `startHour` у кожен зазначений день до `endHour` наступного дня в часовому поясі цього вікна. Передача `null` явно дозволяє сесію без додаткових обмежень.

## Опційний платформний пресет і міграція {#optional-platform-preset-and-migration}

Пресет експортує `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` та `expandRoleSet`.

Його ранги такі: `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Security успадковує лише user; admin поєднує модерацію та безпеку. Виведений з обігу клейм `boss` розгортається до `user` для сумісності, але не має незалежного рангу та не може бути призначений. Невідомі клейми проходять крізь розгортання, не стаючи платформними ролями, які можна призначати.

Наявні імпорти `titan-auth/access` і надалі підтримуються. Нові спільні політики для інтерфейсу та сервера мають напряму імпортувати `access/permissions` і `access/roles` або `access/platform`. Суттєвим посиленням вимог є те, що невідомі цільові ролі відхиляються. Наявні коректні платформні ролі та шаблони дозволів зберігають свою поведінку. Під час міграції свідомо розділяйте явний режим Netron та ієрархічний режим застосунку.

## Перевірка та бюджет збірки {#verification-and-build-budget}

Запустіть `pnpm --filter @omnitron-dev/access test` і `pnpm --filter @omnitron-dev/access check:bundle` у вихідному робочому просторі. Перевірка бандла компілює браузерний ESM, відхиляє зовнішні модулі часу виконання та небажані пресети ролей, а також контролює бюджет у 8 КіБ мініфікованого коду на кожну тестовану точку входу. Із esbuild 0.28.2 фікстура засобу перевірки дозволів займає 328 байтів у мініфікованому вигляді / 242 байти у gzip; фікстура фабрики ролей — 1 651 / 797 байтів. Це ізольовані фікстури, а не розміри бандла застосунку чи вимірювання затримок.

Набір регресійних тестів охоплює незалежні ієрархії, цикли, назви у формі властивостей прототипу, невідомі ролі, незмінні знімки та вичерпну узгодженість між скомпільованим зіставленням і зіставленням одного дозволу в обох режимах. Тести споживачів також мають охоплювати володіння тенантами, відкликання токенів/сесій і забезпечення правил на рівні бази даних.
