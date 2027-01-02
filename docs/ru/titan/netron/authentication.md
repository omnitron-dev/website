---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Менеджеры AuthenticationManager и AuthorizationManager, политики BuiltInPolicies и конфигурация AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "ebc5997c5e2a04e5"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник по уровню Netron для `AuthConfig`,
PolicyEngine и библиотеки `BuiltInPolicies`. Чтобы изучить сквозную модель
авторизации (грамматику прав доступа, индивидуальные переопределения для
пользователей, интеграцию с RLS и аудит), начните с раздела
[Аутентификация и авторизация](../../auth/index.md). Описание высокоуровневых
декораторов фасада, которые компилируются в приведённую ниже форму
`@Auth({policies})`, смотрите в разделе [Права доступа →
Области видимости](../../auth/permissions.md#scopes).
:::

Netron разделяет **аутентификацию** (кто вызывает метод?) и
**авторизацию** (разрешено ли этому вызывающему субъекту выполнять данное действие?).
Два менеджера, один общий движок политик, композируемые политики.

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

| Менеджер                 | Задача                                                          |
| ------------------------ | --------------------------------------------------------------- |
| `AuthenticationManager`  | Проверка учётных данных и формирование контекста аутентификации |
| `AuthorizationManager`   | Вычисление политик на основе контекста аутентификации           |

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

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. В [руководстве по сессиям](../../tutorial/03-auth.md#wire-the-module) пресет общих сессий подключается к PostgreSQL, а оба менеджера привязываются до запуска HTTP-слушателя.

## Единое решение о вызове для всех транспортов {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют одно и то же решение по авторизации:
сначала зарегистрированные ACL сервисов, затем объявленные требования методов и,
при необходимости, `authDefaultDeny`. Отсутствие менеджера аутентификации или
авторизации никогда не отключает явно защищённый метод. Настройте необходимые
провайдеры идентификации и политик; запросы без достаточных полномочий отклоняются
до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное
объявление авторизации. Сам по себе `@Public()` лишь открывает доступ к методу,
а не даёт разрешение. Объявляйте преднамеренный анонимный доступ явно.
Недоступный экземпляр сервиса или отсутствие метаданных авторизации приводят к
ошибке недоступности сервиса, а не к обходу проверок. HTTP-конвейеру при настройке
требуется логгер узла, чтобы неудачные проверки фиксировались в обычном
диагностическом журнале.

Выбор сервиса выполняется до авторизации. Для оценки ACL и политик используется
точный идентификатор опубликованного сервиса, включая пакетные HTTP-вызовы. Выбор
одной версии никогда не приводит к проверке прав другой версии.

## Перенаправление через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт границу
делегирования. Зарегистрируйте ACL в `AuthorizationManager` для перенаправляемого
сервиса или метода на этом шлюзе. Netron проверяет фактического входящего клиента
по этому ACL перед перенаправлением; вышестоящие учётные данные самого шлюза не
предоставляют доступ его клиентам. При отсутствии ACL запрос отклоняется, включая
анонимные запросы и исключения HTTP-аутентификации. Отзыв ACL применяется к
последующим вызовам и операциям со свойствами в уже установленных соединениях.

Вышестоящий сервис по-прежнему применяет собственные защитные механизмы.
Определения содержат транспортные ограничения, а не исполняемые политики
авторизации, поэтому шлюз должен объявлять собственную политику делегирования.
Доверенные локальные вызовы через интерфейс сохраняют свой внутрипроцессный
контракт. Предпочитайте узкие разрешения на уровне отдельных методов и явные
версии сервисов.

## Контекст аутентификации {#auth-context}

Каждый аутентифицированный вызов несёт в себе контекст аутентификации со следующими полями:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Это те данные, с которыми сопоставляются политики `AuthConfig`. (Поля `userId`,
`roles` и `permissions` обязательны; `scopes`, `claims`, `token` и `metadata`
являются необязательными.)

## `@Auth(config)` — настройка метода {#authconfig--configuring-a-method}

`AuthConfig` (из `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.51
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.51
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

Эта же конфигурация также принимается встроенно через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Выберите один стиль для проекта.

## `BuiltInPolicies` — переиспользуемые определения политик {#builtinpolicies--reusable-policy-definitions}

Пространство имён `BuiltInPolicies` создаёт определения политик, которые можно
зарегистрировать в движке политик:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.51: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Ссылка по имени в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Имя политики следует соглашению, показанному во вспомогательной функции
(`role:admin`, `role:any:admin,support` и т. д.) — при регистрации задаётся имя
в соответствии с логикой этой функции.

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
Обратите внимание, что `context.args` **отсутствует** (используйте `context.method?.args`),
а в контексте **нет** перехватчика DI — захватывайте необходимые политике зависимости
через замыкание. Внутри любого метода сервиса с `@Public()` получить проверенные
данные аутентификации и метаданные текущего вызова можно с помощью
`getCurrentInvocationContext()` из `@omnitron-dev/titan/netron`.

## Журналирование аудита, сессии, проверки Origin и аутентификация WebSocket {#audit-sessions-origin-and-ws-auth}

Помимо движка политик, модули `@omnitron-dev/titan/netron/auth` и
`@omnitron-dev/titan/netron/transport/websocket` экспортируют сопутствующие
компоненты безопасности:

| Экспорт | Точка входа | Назначение |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структурированное журналирование аудита аутентификации и RPC с выводом в файл или в память |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверное отслеживание сессий и проверки их отзыва |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точная проверка заголовка `Origin` для браузерных запросов с аутентификацией через cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приём либо HTTP-only cookie, либо токенов `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Аутентификация рукопожатий при обновлении соединения и повторная проверка учётных данных WS при каждом вызове |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Привязка фиксированного фонового `AuthContext` к доверенному локальному транспорту (например, к сокету Unix с правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` и `@omnitron-dev/titan/module/rls` | Декораторы защиты RLS и функции преобразования контекста аутентификации в контекст RLS |

## ACL уровня сервиса и `@Auth` уровня метода {#class-level-vs-method-level}

:::warning{title="В `v0.4.51` декоратор `@Auth` применяется только к методам"}
**Не** размещайте `@Auth(...)` на объявлении класса `@Service`: декоратор `@Auth`
типизирован как декоратор метода, а авторизатор Netron проверяет только
метаданные `METHOD_AUTH` на уровне методов (он никогда не читает `@Auth`
уровня класса, а также `AuthConfig.inherit` / `override`).
:::

Чтобы применить политику по умолчанию ко всем методам сервиса и при этом
переопределять отдельные методы, зарегистрируйте ACL сервиса в `AuthorizationManager`
(используя `__override: true` в ACL метода для замены политики сервиса по умолчанию)
и включите `authDefaultDeny: true` в `NetronOptions` — через
`new Netron(logger, { authDefaultDeny: true })` или
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(обратите внимание: `netron.configureAuth(...)` принимает только
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` и не принимает
`authDefaultDeny`). Для автономных проверок ACL вне `Netron` передайте
`{ authDefaultDeny: true }` напрямую в
`new AuthorizationManager(logger, { authDefaultDeny: true })` (это требует
совпадения ACL до срабатывания обхода для суперадминистратора; автономный
`AuthorizationManager` не проверяет декораторы методов):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Настройка механизмов HTTP-авторизации до начала прослушивания {#install-http-authority-before-listening}

Настраивайте встроенную аутентификацию и защиту cookie до запуска HTTP-транспорта.
Не обращайтесь к внутреннему конвейеру промежуточных обработчиков транспорта из
хука `afterStart`: к этому моменту сокет уже может принимать запросы.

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

HTTP-сервер устанавливает эти проверки во время привязки узла, до вызова `listen`,
как для одиночных, так и для пакетных вызовов. Настройка безопасности HTTP после
запуска транспорта отклоняется. Освобождение начального входа в систему от
проверки двойной отправки CSRF не освобождает его от проверки `Origin`.

Параметр `httpSecurity.authenticateEndpoint` управляет встроенной конечной точкой
`/netron/authenticate`. По умолчанию для существующих клиентов установлено значение
`'enabled'`. Приложения с собственным сервисом входа должны установить `'disabled'`:
тогда встроенный маршрут возвращает 404 без вызова провайдера учётных данных и без
возврата контекста аутентификации. Когда конечная точка включена, она применяет
настроенную политику `Origin`, даже если cookie не отправлен. Список исключений
RPC CSRF не освобождает эту конечную точку от проверки `Origin`.

HTTP-транспорт Node отклоняет объявленные или потоково передаваемые тела запросов,
превышающие `maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не
должно выходить за пределы обработчика запросов Node или завершать работу сервера.
Отключение клиента также отменяет ожидающий поток ответа, в том числе когда ответ
становится готов уже после закрытия соединения.

Проверщик учётных данных может сопоставлять непрозрачный токен сессии с записью в
базе данных; использование JWT не обязательно. `AuthenticationManager` по умолчанию
кэширует проверенные токены (TTL `60_000` мс, `10_000` записей), делает
поверхностную копию `AuthContext` при каждом допуске (`bindToken`), чтобы два
токена или устройства с общим субъектом оставались независимыми в `contextTokens`,
вызывает `validateToken(token)` с исходной строкой токена и возвращает
`AuthenticationUnavailableError` (HTTP `503`), если инвалидация кэша конкурирует с
текущей проверкой. После отзыва сессии в её источнике сбросьте локальный кэш на
**каждом** обслуживающем экземпляре (`netron.revokeToken` /
`netron.revokeUserSessions`, зафиксировав изменение в источнике до инвалидации) —
либо отключите кэш токенов аутентификации, если отзыв должен вступать в силу при
следующем же HTTP-запросе или активном WebSocket-вызове без межэкземплярной
инвалидации. Критические переходы состояния должны повторно проверять
принадлежность сессии внутри той же транзакции, которая изменяет учётные данные.

`issueTokens` и `clearTokens` публикуют cookie через область видимости нативного
запроса. Никогда не принимайте метаданные выпуска токенов или `authContext` от
клиента. HTTP-транспорт восстанавливает полномочия из проверенных учётных данных.
Сервис, использующий `withAuthRLSContext`, может прочитать текущую серверную область
видимости через `getCurrentRLSAuthContext()`; анонимные вызовы должны получать
собственную пустую область видимости, а не наследовать объемлющего субъекта.

## Отказ проверки и сбой сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступность проверщика учётных данных имеют разное
значение. Возвращайте обычный результат недействительных учётных данных для токена,
который проверщик успешно проверил и отклонил. Выбрасывайте
`AuthenticationUnavailableError` при сбое базы данных, провайдера идентификации
или аналогичной инфраструктуры проверки. Тайм-аут нативной аутентификации
использует тот же результат недоступности.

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

Недоступный проверщик возвращает HTTP 503 со стабильным кодом ошибки
`authentication_unavailable`; он не запускает анонимный обработчик и не очищает
cookie. Это различие сохраняется как в одиночных запросах, так и в последовательных
и параллельных пакетах. Оно позволяет редактору сохранить черновик во время сбоя,
не предоставляя полномочий на основе кэшированной идентификации браузера. Публичный
ответ не раскрывает исходную ошибку базы данных или провайдера.

## Семантика ошибок {#failure-semantics}

Механизм принудительного применения политик Netron выбрасывает обычный `TitanError`, содержащий **код** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Сбой                                            | Выбрасываемое исключение                     | Код / Статус                 |
| ----------------------------------------------- | -------------------------------------------- | ---------------------------- |
| Отсутствуют учётные данные                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Недействительный токен                          | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Аутентификация пройдена, но доступ запрещён     | `TitanError`                                 | `FORBIDDEN` / 403            |

Различайте ошибки по **коду**, а не по классу — например, `err.code === ErrorCode.UNAUTHORIZED` и `ErrorCode.FORBIDDEN` (или по HTTP-статусу 401/403). Классы `AuthError` / `PermissionError` действительно существуют в модуле ошибок (оба наследуют `HttpError`, который наследует `TitanError`), но уровень аутентификации не создаёт их экземпляры, поэтому проверка `instanceof AuthError` не сработает для выброшенной ошибки аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки аутентификации и прав в теле методов.** Сводят на нет смысл фреймворка политик. Используйте `@Auth(...)`. Встроенные проверки дублируют политику и со временем расходятся с остальной кодовой базой.
- **Единый супер-scope (`'admin'`).** Плоская модель областей доступа (scope) перестаёт справляться по мере роста системы. Предпочитайте иерархические области (`orders:*`, `orders:read`, `orders:write`), чтобы выдавать минимально необходимые привилегии.
- **Аутентификация и права как единственная проверка.** Они определяют, *кто* может вызывать метод, но не проверяют, *корректны ли входные данные* и *находится ли ресурс в нужном состоянии*. Комбинируйте их с `@Validate` и проверками предметной области.
