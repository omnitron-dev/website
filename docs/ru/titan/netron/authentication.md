---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Справочник по AuthenticationManager, AuthorizationManager, BuiltInPolicies и AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник уровня Netron по `AuthConfig`,
PolicyEngine и библиотеке `BuiltInPolicies`. Для знакомства со сквозной
моделью авторизации (грамматика разрешений, индивидуальные переопределения
пользователей, мост RLS, аудит) начните с раздела
[Аутентификация и авторизация](../../auth/index.md). О декораторах
более высокого уровня, которые компилируются в форму `@Auth({policies})`
ниже, смотрите в разделе [Разрешения →
Области действия](../../auth/permissions.md#scopes).
:::

Netron разделяет **аутентификацию** (кто вызывает?) и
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

| Менеджер                 | Задача                                                         |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Проверка учётных данных, формирование контекста аутентификации |
| `AuthorizationManager`   | Вычисление политик относительно контекста аутентификации       |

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

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. [Руководство по сессиям](../../tutorial/03-auth.md#wire-the-module) подключает предустановку общих сессий к PostgreSQL и прикрепляет оба менеджера до запуска HTTP-прослушивателя.

## Единое решение о вызове во всех транспортах {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют одно и то же решение по авторизации:
зарегистрированные ACL сервисов, затем объявленные требования методов и, при наличии,
`authDefaultDeny`. Отсутствующий менеджер аутентификации или авторизации никогда не отключает
явно защищённый метод. Настройте необходимые провайдеры удостоверений и политик;
запросы без достаточных полномочий отклоняются до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное
объявление авторизации. Сам по себе `@Public()` означает публикацию, а не разрешение. Объявляйте
намеренный анонимный доступ явно. Недоступный экземпляр сервиса или отсутствие
метаданных авторизации приводит к ошибке недоступности сервиса вместо обхода
проверок. Конвейеру HTTP требуется логгер узла во время настройки, чтобы при неудачных
проверках использовался стандартный путь диагностики.

Выбор сервиса происходит до авторизации. Для оценки ACL и политик используется точный
идентификатор опубликованного сервиса, включая пакетные HTTP-вызовы. Выбор одной версии
никогда не проверяет разрешения другой версии.

## Переадресация через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт границу
делегирования. Зарегистрируйте ACL в `AuthorizationManager` для переадресуемого сервиса или
метода на этом шлюзе. Netron проверяет фактического входящего вызывающего по этому
ACL до переадресации; собственные вышестоящие учётные данные шлюза не предоставляют доступ
его клиентам. Отсутствие ACL приводит к отклонению запроса, включая анонимные запросы
и исключения аутентификации HTTP. Отзыв ACL применяется к последующим вызовам
и операциям со свойствами в уже существующих соединениях.

Вышестоящий сервис по-прежнему применяет собственные защитные механизмы. Определения несут ограничения
транспорта, а не исполняемые политики авторизации, поэтому шлюз должен объявлять
собственную политику делегирования. Доверенные локальные вызовы через интерфейс сохраняют свой
внутрипроцессный контракт. Предпочитайте узкие разрешения для отдельных методов и явные версии сервисов.

## Контекст аутентификации {#auth-context}

Каждый аутентифицированный вызов несёт контекст аутентификации со следующими полями:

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

Именно с этим контекстом сопоставляются политики `AuthConfig`. (`userId`, `roles`
и `permissions` являются обязательными; `scopes` — опциональным.)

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

Та же конфигурация также принимается встраиваемо через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Выберите один стиль для проекта.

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

Ссылайтесь на них по имени в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Имя политики следует соглашению, показанному во вспомогательной функции
(`role:admin`, `role:any:admin,support` и т.д.) — при регистрации
имя устанавливается на основе логики вспомогательной функции.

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

Контекст, передаваемый в `evaluate`, представляет собой `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Обратите внимание, что свойства `context.args` **нет** (используйте `context.method?.args`) и
**нет** DI-хука в контексте — захватывайте нужные политике зависимости через замыкание.
Внутри любого метода сервиса с `@Public()` получить проверенный контекст аутентификации и
метаданные запроса текущего вызова можно через `getCurrentInvocationContext()` из `@omnitron-dev/titan/netron`.

## Журналирование аудита, сессии, проверки Origin и аутентификация WebSocket {#audit-sessions-origin-and-ws-auth}

Помимо движка политик, `@omnitron-dev/titan/netron/auth` и
`@omnitron-dev/titan/netron/transport/websocket` экспортируют сопутствующие строительные блоки
безопасности:

| Экспорт | Точка входа | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структурированное журналирование аудита аутентификации/RPC с файловым или оперативным приёмником |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Отслеживание серверных сессий и проверки отзыва |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точная проверка `Origin` для браузерных запросов с аутентификацией по cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приём либо HTTP-only cookie, либо токенов `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Аутентификация рукопожатий обновления соединения и повторная проверка учётных данных WS для каждого вызова |

## Уровень класса и уровень метода {#class-level-vs-method-level}

Оба варианта работают; уровень метода переопределяет уровень класса для этого метода:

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
семантикой объединения в детально настраиваемых случаях.

## Установка полномочий HTTP до начала прослушивания {#install-http-authority-before-listening}

Настраивайте встроенную аутентификацию и безопасность cookie до запуска транспорта
HTTP. Не вмешивайтесь в закрытый конвейер middleware транспорта из хука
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

HTTP-сервер устанавливает эти защитные барьеры при привязке узла, до вызова `listen`, как для
одиночных, так и для пакетных вызовов. Настройка безопасности HTTP после запуска
транспорта отклоняется. Исключение первичного входа из проверки CSRF методом двойной отправки
не освобождает его от проверки Origin.

`httpSecurity.authenticateEndpoint` управляет встроенной конечной точкой `/netron/authenticate`.
По умолчанию для существующих клиентов установлено значение `'enabled'`. Приложениям с
собственным встроенным сервисом входа следует установить значение `'disabled'`: в этом случае
встроенный маршрут возвращает 404 без выполнения провайдера учётных данных и возврата контекста аутентификации.
Когда он включён, он применяет настроенную политику Origin, даже если cookie не отправлен.
Список исключений RPC CSRF не освобождает эту конечную точку от проверки Origin.

Транспорт Node HTTP отклоняет объявленные или потоковые тела запросов, превышающие
`maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не должно выходить за пределы
колбэка запроса Node или завершать работу сервера. Отключение клиента также отменяет
ожидающий поток ответа, в том числе если ответ становится готов уже после того, как
соединение было закрыто.

Верификатор учётных данных может разрешать непрозрачную сессию через базу данных; JWT
не является обязательным. Отключите кеш токенов аутентификации, если отзыв роли или сессии
должен вступать в силу на следующем же запросе и нет явного протокола инвалидации
кеша. Критические переходы состояния должны повторно проверять владение сессией внутри
той же транзакции, которая изменяет учётные данные.

`issueTokens` и `clearTokens` публикуют cookie через встроенную область запроса.
Никогда не принимайте метаданные выпуска токенов или `authContext` от клиента. Транспорт HTTP
восстанавливает полномочия из проверенных учётных данных. Сервис, использующий
`withAuthRLSContext`, может читать текущую серверную область через
`getCurrentRLSAuthContext()`; анонимные вызовы должны получать собственную пустую
область, а не наследовать объемлющего субъекта.

## Ошибка проверки и сбой сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступный верификатор учётных данных имеют разное
значение. Возвращайте обычный результат недействительных учётных данных для токена, который
верификатор успешно проверил и отклонил. Выбрасывайте `AuthenticationUnavailableError`
при сбое базы данных, провайдера удостоверений или аналогичной инфраструктуры проверки.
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
предоставления полномочий на основе кешированного удостоверения в браузере. Публичный ответ скрывает
базовую ошибку базы данных или провайдера.

## Семантика ошибок {#failure-semantics}

Путь принудительного применения проверок Netron выбрасывает обычный `TitanError`, содержащий
**код** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Сбой                                    | Выбрасывается | Код / Статус         |
| --------------------------------------- | ------------- | -------------------- |
| Нет учётных данных                      | `TitanError`  | `UNAUTHORIZED` / 401 |
| Недействительный токен                  | `TitanError`  | `UNAUTHORIZED` / 401 |
| Аутентифицирован, но политика отклонила | `TitanError`  | `FORBIDDEN` / 403    |

Различайте ошибки по **коду**, а не по классу — например,
`err.code === ErrorCode.UNAUTHORIZED` против `ErrorCode.FORBIDDEN` (или по
HTTP-статусу 401/403). Классы `AuthError` / `PermissionError` действительно
существуют в модуле ошибок (оба наследуют `HttpError`, который наследует
`TitanError`), но слой аутентификации их не инстанцирует, поэтому
`instanceof AuthError` не сработает на выброшенной ошибке аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки авторизации в телах методов.** Обесценивает фреймворк политик.
  Используйте `@Auth(...)`. Встроенные проверки дублируют политику и расходятся
  с остальной частью кодовой базы.
- **Единая суперобласть (`'admin'`).** Плоская модель областей действия разрушается
  по мере роста системы. Предпочитайте иерархические области (`orders:*`,
  `orders:read`, `orders:write`), чтобы выдавать минимально необходимые привилегии.
- **Аутентификация как единственная проверка.** Она отвечает за то, *кто* может вызывать,
  но не за то, *валидны ли входные данные* и *находится ли ресурс в нужном состоянии*.
  Комбинируйте её с `@Validate` и доменными проверками.
