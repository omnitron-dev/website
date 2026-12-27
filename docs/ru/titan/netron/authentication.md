---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Справочник по AuthenticationManager, AuthorizationManager, BuiltInPolicies и AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник по уровню Netron для `AuthConfig`,
PolicyEngine и библиотеки `BuiltInPolicies`. Чтобы изучить сквозную модель
авторизации (грамматику разрешений, переопределения на уровне пользователей,
мост RLS, аудит), начните с раздела
[Аутентификация и авторизация](../../auth/index.md). Описание высокоуровневых
декораторов-фасадов, которые компилируются в форму `@Auth({policies})` ниже,
смотрите в разделе [Разрешения →
Области действия](../../auth/permissions.md#scopes).
:::

Netron разделяет **аутентификацию** (кто вызывает метод?) и
**авторизацию** (разрешено ли этому вызывающему выполнять данное действие?). Два
менеджера, один общий движок политик, композируемые политики.

Путь импорта:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Два менеджера {#the-two-managers}

| Менеджер                 | Задача                                                      |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Проверка учётных данных, формирование контекста аутентификации |
| `AuthorizationManager`   | Вычисление политик в отношении контекста аутентификации     |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. В [руководстве по сессиям](../../tutorial/03-auth.md#wire-the-module) пресет общих сессий подключается к PostgreSQL, а оба менеджера прикрепляются до запуска HTTP-слушателя.

## Единое решение о вызове для всех транспортов {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют одно и то же решение об авторизации:
зарегистрированные ACL сервисов, затем объявленные требования методов, затем необязательный
параметр `authDefaultDeny`. Отсутствующий менеджер аутентификации или авторизации никогда
не отключает явно защищённый метод. Настройте необходимые провайдеры идентификации и политик;
запросы без достаточных полномочий отклоняются до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное
объявление авторизации. Один только декоратор `@Public()` означает доступность извне, а не разрешение.
Объявляйте намеренный анонимный доступ явно. Недоступный экземпляр сервиса или отсутствие
метаданных авторизации приводят к ошибке недоступности сервиса, а не к обходу
проверок. Конвейеру HTTP при настройке требуется логгер узла (peer logger), чтобы для неудачных
проверок сохранялся стандартный диагностический путь.

Выбор сервиса происходит до авторизации. Для оценки ACL и политик используется
точный идентификатор опубликованного сервиса, включая пакетные HTTP-вызовы. Выбор версии
никогда не приводит к проверке разрешений другой версии.

## Пересылка через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт границу
делегирования. Зарегистрируйте ACL в `AuthorizationManager` для пересылаемого сервиса или
метода на этом шлюзе. Перед пересылкой Netron проверяет фактического входящего вызывающего по этому
ACL; собственные вышестоящие учётные данные шлюза не дают доступа
его клиентам. Отсутствующие ACL приводят к отклонению запроса, включая анонимные запросы
и исключения HTTP-аутентификации. Отзыв ACL применяется к последующим вызовам
и операциям со свойствами в существующих соединениях.

Вышестоящий сервис по-прежнему применяет собственные механизмы защиты. Определения несут транспортные
ограничения, а не исполняемые политики авторизации, поэтому шлюз должен объявлять
собственную политику делегирования. Доверенные локальные вызовы через интерфейс сохраняют свой
внутрипроцессный контракт. Отдавайте предпочтение узким разрешениям на уровне методов и явным версиям сервисов.

## Контекст аутентификации {#auth-context}

Каждый аутентифицированный вызов несёт контекст аутентификации, содержащий:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Именно с ним сопоставляются политики `AuthConfig`. (`userId`, `roles`
и `permissions` обязательны; `scopes` необязателен.)

## `@Auth(config)` — настройка метода {#authconfig--configuring-a-method}

`AuthConfig` (из `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

Использование:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Та же конфигурация также принимается встроенно через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Выберите один стиль для всего проекта.

## `BuiltInPolicies` — переиспользуемые определения политик {#builtinpolicies--reusable-policy-definitions}

Пространство имён `BuiltInPolicies` создаёт определения политик, которые вы можете
зарегистрировать в движке политик:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Ссылайтесь по имени в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Имя политики следует соглашению, показанному во вспомогательной функции
(`role:admin`, `role:any:admin,support` и т. д.) — при регистрации
имя задаётся на основе логики этой вспомогательной функции.

## Пользовательские политики {#custom-policies}

Политика представляет собой `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Контекст, передаваемый в `evaluate`, имеет тип `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Обратите внимание, что свойства `context.args` **нет** (используйте `context.method?.args`), как и
хука DI в контексте — захватывайте нужные политике зависимости через замыкание. Точные типы
находятся в `netron/auth/policy-engine.ts` и `netron/auth/types.ts`.

## Уровень класса и уровень метода {#class-level-vs-method-level}

Работают оба варианта; уровень метода переопределяет уровень класса для этого метода:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Используйте флаги `inherit` / `override` в `AuthConfig` для управления
семантикой комбинирования в тонко настраиваемых случаях.

## Настройка полномочий HTTP до начала прослушивания {#install-http-authority-before-listening}

Настраивайте встроенную аутентификацию и безопасность cookie до запуска HTTP-транспорта.
Не вмешивайтесь в приватный конвейер middleware транспорта из хука
`afterStart`: к этому моменту сокет уже может принимать запросы.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP-сервер устанавливает эти защитные барьеры во время привязки узла, до `listen`, как для
одиночных, так и для пакетных вызовов. Настройка безопасности HTTP после запуска транспорта
отклоняется. Освобождение первоначального входа от double-submit CSRF не
освобождает его от проверки Origin.

Параметр `httpSecurity.authenticateEndpoint` управляет встроенной конечной точкой
`/netron/authenticate`. По умолчанию для совместимости с существующими клиентами он имеет значение `'enabled'`.
Приложениям с собственным сервисом входа следует установить `'disabled'`: тогда встроенный маршрут
возвращает 404, не вызывая провайдер учётных данных и не возвращая контекст аутентификации.
Когда он включён, он применяет настроенную политику Origin, даже если cookie не передаётся.
Список исключений RPC CSRF не освобождает эту конечную точку от проверки Origin.

HTTP-транспорт Node отклоняет объявленные или потоковые тела запросов, превышающие
`maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не должно выходить за пределы
обработчика запроса Node или завершать работу сервера. Разрыв соединения клиентом также отменяет
ожидающий поток ответа, в том числе когда ответ становится готов уже после того, как
соединение было закрыто.

Верификатор учётных данных может разрешать непрозрачную сессию через базу данных; JWT
не является обязательным. Отключите кэш токенов аутентификации, если отзыв роли или сессии
должен действовать уже на следующем запросе и нет явного протокола инвалидации кэша.
Чувствительные переходы состояния должны повторно проверять принадлежность сессии внутри
той же транзакции, которая изменяет учётные данные.

`issueTokens` и `clearTokens` публикуют cookie через область видимости нативного запроса.
Никогда не принимайте метаданные выпуска токенов или `authContext` от клиента. HTTP-транспорт
восстанавливает полномочия из проверенных учётных данных. Сервис, использующий
`withAuthRLSContext`, может прочитать текущую серверную область видимости через
`getCurrentRLSAuthContext()`; анонимные вызовы должны получать собственную пустую
область видимости, а не наследовать объемлющего актора.

## Ошибка проверки и сбой сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступный верификатор учётных данных имеют разный
смысл. Возвращайте обычный результат недействительных учётных данных для токена, который
верификатор успешно проверил и отклонил. Выбрасывайте `AuthenticationUnavailableError`
при сбое базы данных, провайдера идентификации или аналогичной инфраструктуры проверки.
Таймаут встроенной аутентификации использует тот же результат недоступности.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Недоступный верификатор возвращает HTTP 503 со стабильным кодом ошибки
`authentication_unavailable`; он не запускает анонимный обработчик и не очищает
cookie. Это различие сохраняется как в одиночных запросах, так и в последовательных
и параллельных пакетах. Оно позволяет редактору сохранить черновик во время сбоя без
предоставления полномочий на основе кэшированной в браузере идентификации. Публичный ответ
скрывает исходную ошибку базы данных или провайдера.

## Семантика ошибок {#failure-semantics}

Путь принудительного применения проверок в Netron выбрасывает обычный `TitanError`, несущий
**код** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Сбой                                   | Выбрасывается                                | Код / Статус                 |
| -------------------------------------- | -------------------------------------------- | ---------------------------- |
| Нет учётных данных                     | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Недействительный токен                 | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Аутентифицирован, но политика запретила | `TitanError`                                 | `FORBIDDEN` / 403            |

Различайте ошибки по **коду**, а не по классу — например,
`err.code === ErrorCode.UNAUTHORIZED` против `ErrorCode.FORBIDDEN` (или по
HTTP-статусу 401/403). Классы `AuthError` / `PermissionError` действительно
существуют в модуле ошибок (оба наследуют `HttpError`, который наследует
`TitanError`), но слой аутентификации их не инстанцирует, поэтому
`instanceof AuthError` не сработает для выброшенной ошибки аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки аутентификации в теле методов.** Сводят на нет работу фреймворка политик.
  Используйте `@Auth(...)`. Встроенные проверки дублируют политику и со временем
  расходятся с остальной кодовой базой.
- **Единая супер-область действия (`'admin'`).** Плоская модель областей действия разрушается
  по мере роста системы. Предпочитайте иерархические области действия (`orders:*`,
  `orders:read`, `orders:write`), чтобы выдавать минимально необходимые привилегии.
- **Аутентификация как единственная проверка.** Аутентификация отвечает на вопрос, *кто* может вызывать метод. Она не
  говорит, *корректны ли входные данные* и *находится ли ресурс в
  нужном состоянии*. Комбинируйте её с `@Validate` и доменными проверками.
