---
id: "ru/auth/access-policy"
slug: "/ru/docs/auth/access-policy"
title: "Общая политика доступа"
description: "Компактные переносимые роли и разрешения, общие для издателей, серверов и интерфейсов."
locale: "ru"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Общая политика доступа {#shared-access-policy}

`@omnitron-dev/access` — это готовое ядро политик без внешних зависимостей. Оно работает в браузерах, на серверах и в воркерах. Вы можете использовать собственный словарь ролей и каталог разрешений либо импортировать опциональный пресет платформы. Аутентификация, хранение данных, владение ресурсами и инфраструктура при этом выбираются отдельно.

Установите пакет из [реестра пакетов Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Выбирайте только то, что вам нужно {#choose-exactly-what-you-need}

| Точка входа | Состав |
| --- | --- |
| `@omnitron-dev/access` | Фабрика ролей и примитивы разрешений |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Сопоставление, скомпилированные проверки, вспомогательные функции каталога и типы |
| `@omnitron-dev/access/platform` | Опциональный пресет `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Фасад совместимости для ядра и пресета платформы |

Пакет поставляется в формате ESM с файлами объявлений типов и флагом `sideEffects: false`. Он не импортирует встроенные модули Node, библиотеки JWT, контейнер Titan, React или сетевые клиенты. Tree shaking поддерживается как для узких импортов из подпутей, так и для именованного импорта из корня пакета. Импорт вспомогательных функций разрешений не создаёт иерархию платформы.

## Определение политики ролей {#define-a-role-policy}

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

Ранг и наследование отвечают за разные аспекты. Поле `level` задаёт порядок видимости, модерации и назначения ролей, а `inherits` явно добавляет полномочия. Рецензент имеет более высокий ранг, чем автор, но не наследует права авторства. Роли исследователя и клиента с одинаковым рангом могут оставаться независимыми. Граф наследования должен быть ациклическим; неизвестные родительские роли, некорректные ранги и пустые определения вызывают ошибку при создании.

Определения копируются, а развёрнутые наборы ролей вычисляются заранее. Возвращаемые массивы не могут изменить политику. Независимые приложения могут повторно использовать одинаковые имена ролей без глобальной конфигурации или общего состояния.

| Операция | Контракт |
| --- | --- |
| `rolePriority(role)` | Известный ранг; `-1` для неизвестной роли, null или undefined |
| `effectiveLevel(roles)` | Наивысший распознанный ранг; `-1`, если ни одного не найдено |
| `canSeeRole(actorRoles, targetRole)` | Известная целевая роль с рангом не выше ранга субъекта |
| `canModerateRole(actorRoles, targetRole)` | Известная целевая роль с рангом строго ниже ранга субъекта |
| `visibleRolesFor(actorRoles, candidates)` | Фильтрует кандидатов по правилам видимости |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Известные и доступные для назначения кандидаты в пределах ранга; исключает переданную текущую роль |
| `expandRoles(role)` / `expandRoleSet(roles)` | Стабильное разворачивание наследования без дубликатов |
| `priorities` | Замороженная таблица поиска без прототипа для адаптеров, например генерации SQL |

Неизвестные роли никогда не становятся объектами видимости, модерации или назначения. Разворачивание сохраняет неизвестные утверждения (claims) для приложений с независимыми ролями; само по себе сохранение строки не наделяет её полномочиями. Аутентифицируйте субъект перед вызовом политики и проверяйте сохранённые выданные права по вашему каталогу.

## Общий каталог разрешений {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` сохраняет словарь областей видимости приложения. Поля `domain`, `category`, `label`, `description` и `risk` предназначены для административных интерфейсов и не влияют на сопоставление. Перед валидацией нового выдаваемого права ограничьте каталог соответствующей областью видимости. Значение `*` принимается валидатором, поэтому отдельно контролируйте, кто вправе делегировать его.

## Явный выбор семантики сопоставления {#select-matching-semantics-explicitly}

| Выданное → требуемое | `explicit` | `hierarchical` (по умолчанию) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, совместимость транспорта | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → любой ключ | true | true |

Точки определяют иерархию; двоеточия являются обычными символами. Общего языка glob-шаблонов или регулярных выражений нет. Маской обладают только полное значение `*` и суффикс `.*`. В каталоге приложения отдавайте предпочтение провалидированным непустым конкретным ключам.

Функция `permissionGrants` сравнивает одно выданное разрешение. `hasPermission` сканирует список в поисках одного требуемого ключа. `createPermissionChecker` один раз делает снимок выданных разрешений, использует точный поиск по Set и проверяет границы точек требуемого ключа. Благодаря этому повторные проверки не перебирают все разрешения заново. Пересоздавайте проверяющий объект после изменения субъекта или его разрешений; не храните глобальный проверяющий объект между запросами.

`hasAllPermissions` и `hasAnyPermission` выполняют компиляцию один раз за вызов. Пустой список требований удовлетворяет проверке «все из» (all-of) и не проходит проверку «любое из» (any-of). `resolvePermissions` возвращает распознанные эффективные ключи в порядке каталога. `expandWildcards` — вспомогательная функция для совместимости: она разворачивает шаблоны с масками, но сохраняет конкретные выданные разрешения дословно, включая незарегистрированные.

## Композиция аутентификации и контроля доступа {#compose-authentication-and-enforcement}

- При использовании непрозрачных сессий загрузите учётную запись и выданные разрешения из адаптера сессий, а затем примените чистую политику. JWT и Titan Auth для этого не требуются.
- При использовании [пресета shared-session](../titan/modules/shared-session.md) передайте `roleExpander: rolePolicy.expandRoleSet`. Используйте одно и то же определение при выпуске и проверке токенов. Издателя, пространство имён сессии и политику отзыва храните в адаптере аутентификации.
- При использовании шлюза `@Auth` из Netron сопоставление разрешений остаётся **явным**. Его существующие вспомогательные функции теперь делегируют работу этому ядру, не меняя транспортный контракт.
- В пользовательском интерфейсе используйте тот же каталог и сопоставитель, чтобы определять, какие действия отображать. Любая мутация всё равно требует решения на сервере с учётом текущих полномочий.

Перед назначением роли убедитесь, что субъект имеет право модерировать текущую роль цели, проверьте запрашиваемую роль по списку допустимых вариантов и примените правила саморедактирования и мультитенантности. Одних лишь вариантов в выпадающем списке недостаточно для ограничения доступа. При фильтрации в SQL отклоняйте неизвестные целевые ранги до сравнения уровней: одно лишь условие `-1 <= 3` ошибочно сделает неизвестные роли видимыми. При сбое поиска политики отказывайте в доступе: пустой список исключений означает неограниченный доступ.

Сервисные идентификаторы отделены от рангов ролей пользователей. Утверждение с именем `service_role` само по себе не аутентифицирует машину и не обходит политику доступа к ресурсам. Установить такой идентификатор может только доверенная граница аутентификации.

## Оценка ограничений политики сессий {#evaluate-session-policy}

Используйте `@omnitron-dev/access/session-policy` для применения ограничений к уже аутентифицированной сессии независимо от транспорта и хранилища:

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

`evaluateSessionPolicy` следует принципу fail-closed при обнаружении неизвестных ключей, некорректных длительностей, неверно заданных временных окон (до 64 окон, допустимые названия часовых поясов IANA) или меток времени `createdAt` из будущего (проверяются всегда, когда задано `maxSessionDuration`). Ночные окна (`startHour > endHour`) охватывают интервал от `startHour` в каждый указанный день до `endHour` следующего дня в часовом поясе этого окна. Явная передача `null` разрешает сессию без дополнительных ограничений.

## Опциональный пресет платформы и миграция {#optional-platform-preset-and-migration}

Пресет экспортирует `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` и `expandRoleSet`.

Его ранги: `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Роль security наследует только user; admin объединяет модерацию и безопасность. Выведенное из обращения утверждение `boss` для совместимости разворачивается в `user`, но не имеет собственного ранга и недоступно для назначения. Неизвестные утверждения проходят через разворачивание, не становясь назначаемыми ролями платформы.

Существующие импорты `titan-auth/access` по-прежнему поддерживаются. Новые общие политики для UI и сервера должны импортировать `access/permissions` и либо `access/roles`, либо `access/platform` напрямую. Важным ужесточением является то, что неизвестные целевые роли отклоняются. Существующие допустимые роли платформы и шаблоны разрешений сохраняют своё поведение. При миграции осознанно разделяйте явный режим Netron и иерархический режим приложения.

## Проверка и бюджет сборки {#verification-and-build-budget}

Запустите `pnpm --filter @omnitron-dev/access test` и `pnpm --filter @omnitron-dev/access check:bundle` в рабочем пространстве с исходным кодом. Проверка бандла компилирует браузерный ESM, отклоняет внешние модули времени выполнения и нежелательные пресеты ролей, а также контролирует бюджет в 8 КиБ после минификации для каждой проверяемой точки входа. С esbuild 0.28.2 тестовый стенд для проверки разрешений занимает 328 байт после минификации / 242 байта в gzip, а для фабрики ролей — 1 651 / 797 байт. Это изолированные тестовые стенды, а не размеры бандла приложения или замеры задержек.

Регрессионный набор тестов охватывает независимые иерархии, циклы, имена в форме свойств прототипа, неизвестные роли, неизменяемые снимки и исчерпывающее совпадение результатов между скомпилированным сопоставлением и сопоставлением одного разрешения в обоих режимах. Тесты на стороне потребителя также должны охватывать владение со стороны тенанта, отзыв токенов и сессий и контроль доступа на уровне базы данных.
