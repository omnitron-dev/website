---
id: "ru/auth/access-policy"
slug: "/ru/docs/auth/access-policy"
title: "Общая политика доступа"
description: "Компактные переносимые роли и разрешения, общие для эмитентов, серверов и интерфейсов."
locale: "ru"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Общая политика доступа {#shared-access-policy}

`@omnitron-dev/access` — это готовое ядро политик без внешних зависимостей. Оно
работает в браузерах, на серверах и в воркерах. Вы можете использовать собственный
словарь ролей и каталог разрешений или импортировать опциональный платформенный пресет.
Аутентификация, хранение данных, владение ресурсами и инфраструктура остаются
отдельными архитектурными решениями.

Установите пакет из [реестра пакетов Omnitron](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Выбирайте только то, что вам нужно {#choose-exactly-what-you-need}

| Точка входа | Что включает |
| --- | --- |
| `@omnitron-dev/access` | Фабрика ролей и базовые примитивы разрешений |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Сопоставление, скомпилированные проверки, вспомогательные функции каталога и типы |
| `@omnitron-dev/access/platform` | Опциональный пресет от `user` до `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Фасад совместимости для ядра и платформенного пресета |

Пакет поставляется в формате ESM с файлами объявлений типов и флагом `sideEffects: false`.
Он не импортирует встроенные модули Node, библиотеки JWT, контейнер Titan, React или
сетевые клиенты. И точечные импорты подмодулей, и именованный импорт из корня
поддерживают tree shaking. Импорт вспомогательных функций для разрешений не создаёт
платформенную иерархию ролей.

## Определите политику ролей {#define-a-role-policy}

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

Ранг и наследование отвечают за разные задачи. `level` задаёт порядок видимости,
модерации и назначения ролей. `inherits` явно добавляет возможности. У рецензента
более высокий ранг, чем у автора, но он не наследует права авторства. Равные по
рангу роли исследователя и клиента могут оставаться независимыми. Граф наследования
должен быть ациклическим; неизвестные родительские роли, недопустимые ранги и пустые
определения вызывают ошибку при создании политики.

Определения копируются, а развёрнутые наборы ролей вычисляются заранее. Возвращаемые
массивы не могут изменить саму политику. Независимые приложения могут повторно
использовать одинаковые имена ролей без глобальной конфигурации и общего состояния.

| Операция | Контракт |
| --- | --- |
| `rolePriority(role)` | Известный ранг; `-1` для неизвестной роли, null или undefined |
| `effectiveLevel(roles)` | Наивысший распознанный ранг; `-1`, если ни одна роль не распознана |
| `canSeeRole(actorRoles, targetRole)` | Известная целевая роль с рангом не выше ранга актора |
| `canModerateRole(actorRoles, targetRole)` | Известная целевая роль с рангом строго ниже ранга актора |
| `visibleRolesFor(actorRoles, candidates)` | Фильтрует кандидатов по правилам видимости |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Известные назначаемые кандидаты в пределах допустимого ранга; исключает переданную текущую роль |
| `expandRoles(role)` / `expandRoleSet(roles)` | Стабильное развёртывание наследования без дубликатов |
| `priorities` | Замороженная таблица поиска без прототипа для адаптеров, например для генерации SQL |

Неизвестные роли никогда не становятся объектами видимости, модерации или назначения.
Развёртывание сохраняет неизвестные утверждения для приложений с независимыми ролями;
сохранение строки не наделяет её полномочиями. Аутентифицируйте субъект до вызова
политики и проверяйте сохранённые права по вашему каталогу.

## Используйте общий каталог разрешений {#share-a-permission-catalog}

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

`PermissionDefinition<Scope>` сохраняет словарь областей видимости конкретного
приложения. Поля `domain`, `category`, `label`, `description` и `risk` предназначены
для административных интерфейсов и не влияют на сопоставление. Перед валидацией нового
выдаваемого права ограничьте каталог соответствующей областью видимости. Валидатор
принимает `*`, поэтому отдельно контролируйте, кто имеет право его делегировать.

## Выбирайте семантику сопоставления явно {#select-matching-semantics-explicitly}

| Выданное → требуемое | `explicit` | `hierarchical` (по умолчанию) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, транспортная совместимость | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → любой ключ | true | true |

Иерархию задают точки; двоеточия являются обычными литеральными символами. Общего
языка glob-шаблонов или регулярных выражений здесь нет. Подстановочный смысл имеют
только полный символ `*` и суффикс `.*`. В каталоге приложения рекомендуется
использовать проверенные непустые конкретные ключи.

`permissionGrants` сравнивает одно выданное право. `hasPermission` просматривает
список в поисках одного требуемого ключа. `createPermissionChecker` однократно
создаёт снимок выданных прав, использует точный поиск по Set и проверяет границы
точек требуемого ключа. Благодаря этому повторные проверки не перебирают весь список
прав. Пересоздавайте проверяющий объект при изменении субъекта или набора прав; не
храните глобальный экземпляр между запросами.

`hasAllPermissions` и `hasAnyPermission` компилируются один раз за вызов. Пустой
список требований удовлетворяет проверке «все из» и не проходит проверку «любое из».
`resolvePermissions` возвращает распознанные действующие ключи в порядке каталога.
`expandWildcards` — вспомогательная функция для совместимости: она раскрывает
подстановочные шаблоны, но сохраняет конкретные выданные права дословно, включая
незарегистрированные.

## Комбинируйте аутентификацию и контроль доступа {#compose-authentication-and-enforcement}

- При использовании непрозрачных сессий загрузите учётную запись и выданные права
  из вашего адаптера сессий, а затем вычислите чистую политику. JWT и Titan Auth
  при этом не требуются.
- При использовании [пресета shared-session](../titan/modules/shared-session.md)
  передайте `roleExpander: rolePolicy.expandRoleSet`. Используйте одно и то же
  определение ролей при выпуске и проверке токенов. Эмитент, пространство имён
  сессий и политику отзыва оставьте в адаптере аутентификации.
- С защитой `@Auth` в Netron сопоставление разрешений остаётся **явным**. Её
  существующие вспомогательные функции теперь делегируют проверку этому ядру, не
  изменяя транспортный контракт.
- В пользовательском интерфейсе используйте те же каталог и сопоставитель, чтобы
  решать, какие действия отображать. Любое изменение данных по-прежнему требует
  серверного решения на основе текущих полномочий.

Перед назначением роли убедитесь, что актор может модерировать текущую роль
целевого пользователя, проверьте запрашиваемую роль по списку допустимых вариантов
и примените правила саморедактирования и мультитенантности. Сами по себе пункты
выпадающего списка не являются барьером контроля доступа. При фильтрации на уровне
SQL отклоняйте неизвестные ранги целей до сравнения уровней: одно лишь условие
`-1 <= 3` ошибочно открыло бы доступ к неизвестным ролям. При сбое поиска в политике
отказывайте в доступе; пустой список исключений означает неограниченный доступ.

Сервисные идентификаторы отделены от рангов пользовательских ролей. Утверждение с
именем `service_role` само по себе не аутентифицирует машину и не обходит политику
доступа к ресурсам. Установить такую идентичность может только доверенная граница
аутентификации.

## Проверяйте ограничения политики сессий {#evaluate-session-policy}

Используйте `@omnitron-dev/access/session-policy` для применения ограничений к уже
аутентифицированной сессии независимо от транспорта и хранилища:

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

`evaluateSessionPolicy` завершается отказом по умолчанию при неизвестных ключах,
недопустимой длительности, некорректных временных окнах (до 64 окон, допустимые
названия часовых поясов IANA) или метках времени `createdAt` из будущего. Ночные
окна (`startHour > endHour`) охватывают период с `startHour` в каждый из указанных
дней до `endHour` следующего дня в часовом поясе этого окна. Передача `null` явно
разрешает сессию без дополнительных ограничений.

## Опциональный платформенный пресет и миграция {#optional-platform-preset-and-migration}

Пресет экспортирует `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` и `expandRoleSet`.

Его ранги таковы: `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Роль security наследует только user; роль admin объединяет
модерацию и security. Устаревшее утверждение `boss` для совместимости
разворачивается в `user`, но не имеет самостоятельного ранга и не может быть
назначено. Неизвестные утверждения проходят через развёртывание, не становясь
назначаемыми платформенными ролями.

Существующие импорты `titan-auth/access` по-прежнему поддерживаются. Новая общая
политика для интерфейса и сервера должна импортировать `access/permissions`, а также
`access/roles` или `access/platform` напрямую. Существенное ужесточение заключается
в том, что неизвестные целевые роли теперь отклоняются. Существующие допустимые
платформенные роли и шаблоны разрешений сохраняют прежнее поведение. При миграции
осознанно разделяйте явный режим Netron и иерархический режим приложения.

## Проверка и бюджет сборки {#verification-and-build-budget}

Запустите `pnpm --filter @omnitron-dev/access test` и
`pnpm --filter @omnitron-dev/access check:bundle` в исходной рабочей области.
Проверка бандла компилирует браузерный ESM, отклоняет внешние модули времени
выполнения и нежелательные пресеты ролей, а также контролирует лимит в 8 KiB
минифицированного кода на каждую проверяемую точку входа. В esbuild 0.28.2
тестовый стенд проверяющего объекта разрешений занимает 328 байт после минификации /
242 байта в gzip; стенд фабрики ролей — 1 651 / 797 байт. Это изолированные
тестовые стенды, а не размеры бандла приложения или замеры задержки.

Регрессионный набор тестов охватывает независимые иерархии, циклы, имена в виде
свойств прототипа, неизвестные роли, неизменяемые снимки и исчерпывающее совпадение
результатов между скомпилированным сопоставлением и проверкой одного права в обоих
режимах. Тесты потребителей также должны покрывать владение ресурсами тенанта,
отзыв токенов и сессий и контроль доступа на уровне базы данных.
