---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Менеджеры AuthenticationManager и AuthorizationManager, библиотека BuiltInPolicies и конфигурация AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "8db9496d94a979fd"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник уровня Netron для `AuthConfig`,
PolicyEngine и библиотеки `BuiltInPolicies`. Для знакомства со сквозной системой
авторизации (грамматика разрешений, индивидуальные переопределения для пользователей,
мост RLS, аудит) начните с раздела
[Аутентификация и авторизация](../../auth/index.md). Сведения о декораторах
более высокого уровня, которые компилируются в форму `@Auth({policies})` ниже,
смотрите в разделе [Разрешения → Области видимости](../../auth/permissions.md#scopes).
:::

Netron разделяет **аутентификацию** (кто вызывает?) и **авторизацию**
(разрешено ли этому вызывающему субъекту выполнить данное действие?). Два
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
| `AuthenticationManager`  | Проверка учётных данных и формирование контекста аутентификации |
| `AuthorizationManager`   | Оценка политик на основе контекста аутентификации           |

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

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. В [руководстве по сессиям](../../tutorial/03-auth.md#wire-the-module) показаны подключение пресета общих сессий к PostgreSQL и привязка обоих менеджеров до запуска HTTP-слушателя.

## Единое решение о вызове для всех транспортов {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют одно и то же решение об авторизации:
зарегистрированные ACL сервиса, затем объявленные требования метода, затем необязательный
параметр `authDefaultDeny`. Отсутствие менеджера аутентификации или авторизации никогда
не отключает явно защищённый метод. Настройте необходимые провайдеры идентификации и политик;
запросы без достаточных полномочий отклоняются до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное объявление
авторизации. Сам по себе декоратор `@Public()` лишь открывает метод наружу, а не
выдаёт разрешение. Объявляйте намеренный анонимный доступ явно. Недоступный экземпляр
сервиса или отсутствие метаданных авторизации приводят к ошибке недоступности сервиса,
а не к обходу проверок. Конвейеру HTTP при настройке требуется логгер пира,
чтобы неудачные проверки проходили по стандартному пути диагностики.

Выбор сервиса выполняется до авторизации. Для оценки ACL и политик используется точный
идентификатор опубликованного сервиса, включая пакетные HTTP-вызовы. Выбор одной версии
никогда не приводит к проверке прав другой версии.

## Перенаправление через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт границу
делегирования. Зарегистрируйте ACL в `AuthorizationManager` для перенаправляемого сервиса
или метода на этом шлюзе. Netron проверяет фактического входящего вызывающего субъекта
по этому ACL перед перенаправлением; собственные учётные данные шлюза для вышестоящего
сервиса не предоставляют доступ его клиентам. При отсутствии ACL запрос отклоняется,
включая анонимные запросы и исключения HTTP-аутентификации. Отзыв ACL применяется к
последующим вызовам и операциям со свойствами на уже установленных соединениях.

Вышестоящий сервис по-прежнему применяет собственные защитные механизмы. Определения
несут в себе транспортные ограничения, а не исполняемые политики авторизации, поэтому
шлюз должен объявлять собственную политику делегирования. Доверенные локальные вызовы
через интерфейс сохраняют свой внутрипроцессный контракт. Отдавайте предпочтение узким
разрешениям на уровне методов и явным версиям сервисов.

## Контекст аутентификации {#auth-context}

Каждый аутентифицированный вызов несёт контекст аутентификации со следующими полями:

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

Именно с этими полями сопоставляются политики `AuthConfig`. (Поля `userId`, `roles`
и `permissions` обязательны; `scopes`, `claims`, `token` и `metadata` —
необязательны.)

## `@Auth(config)` — настройка метода {#authconfig--configuring-a-method}

`AuthConfig` (из `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.48
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.48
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

Та же конфигурация также принимается непосредственно внутри `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Выберите один стиль для всего проекта.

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
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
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
(`role:admin`, `role:any:admin,support` и т. д.) — при регистрации имя задаётся
на основе логики этого хелпера.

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
Обратите внимание, что в контексте **нет** поля `context.args` (используйте `context.method?.args`)
и **нет** хука DI — замыкайте нужные вашей политике зависимости из внешней области
видимости. Внутри любого метода сервиса с `@Public()` получить проверенные данные
аутентификации и метаданные запроса текущего вызова можно через
`getCurrentInvocationContext()` из `@omnitron-dev/titan/netron`.

## Журналирование аудита, сессии, проверки Origin и аутентификация WebSocket {#audit-sessions-origin-and-ws-auth}

Помимо движка политик, модули `@omnitron-dev/titan/netron/auth` и
`@omnitron-dev/titan/netron/transport/websocket` экспортируют сопутствующие
строительные блоки безопасности:

| Экспорт | Точка входа | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структурированное журналирование аудита аутентификации и RPC с записью в файл или в память |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверное отслеживание сессий и проверки их отзыва |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точная проверка заголовка `Origin` для браузерных запросов с аутентификацией по cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приём либо HTTP-only cookie, либо токенов `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Аутентификация рукопожатий при обновлении соединения и повторная проверка учётных данных WS для каждого вызова |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Привязка фиксированного фонового `AuthContext` к доверенному локальному транспорту (например, к Unix-сокету с правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Декораторы-гарды RLS и функции преобразования контекста аутентификации в контекст RLS |

## ACL на уровне сервиса и `@Auth` на уровне метода {#class-level-vs-method-level}

:::warning{title="`@Auth` работает только на уровне методов в `v0.4.48`"}
**Не** размещайте `@Auth(...)` на объявлении класса `@Service`: декоратор `@Auth`
типизирован как декоратор метода, а авторизатор Netron проверяет только метаданные
уровня метода `METHOD_AUTH` (он никогда не считывает `@Auth` на уровне класса или
`AuthConfig.inherit` / `override`).
:::

Чтобы применить политику по умолчанию ко всем методам сервиса и при этом переопределить
отдельные методы, зарегистрируйте ACL сервиса в `AuthorizationManager` (используя
`__override: true` в ACL метода для замены политики сервиса по умолчанию) и включите
`authDefaultDeny: true` в `NetronOptions` — через
`new Netron(logger, { authDefaultDeny: true })` или
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(обратите внимание: `netron.configureAuth(...)` принимает только
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` и не принимает
`authDefaultDeny`). Для автономных проверок ACL вне `Netron` передайте
`{ authDefaultDeny: true }` напрямую в
`new AuthorizationManager(logger, { authDefaultDeny: true })` (при этом требуется
совпадающий ACL до срабатывания обхода для суперадминистратора; автономный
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

## Настройка полномочий HTTP до начала прослушивания {#install-http-authority-before-listening}

Настраивайте встроенную аутентификацию и защиту cookie до запуска транспорта HTTP.
Не обращайтесь к приватному конвейеру промежуточного ПО (middleware) транспорта из хука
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

HTTP-сервер устанавливает эти защитные барьеры во время привязки пира, до вызова
`listen`, как для одиночных, так и для пакетных вызовов. Настройка безопасности HTTP
после запуска транспорта отклоняется. Исключение первичного входа из проверки
двойной отправки CSRF не освобождает его от проверки `Origin`.

Параметр `httpSecurity.authenticateEndpoint` управляет встроенной конечной точкой
`/netron/authenticate`. По умолчанию для совместимости с существующими клиентами
установлено значение `'enabled'`. Приложениям с собственным нативным сервисом входа
следует задать `'disabled'`: тогда встроенный маршрут возвращает 404 без выполнения
провайдера учётных данных и без возврата контекста аутентификации. Когда конечная
точка включена, она применяет настроенную политику `Origin`, даже если cookie не
отправляются. Список исключений RPC CSRF не освобождает эту конечную точку от
проверки `Origin`.

Транспорт Node HTTP отклоняет объявленные или потоковые тела запросов, превышающие
`maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не должно выходить
за пределы колбэка запроса Node или завершать работу сервера. Отключение клиента также
отменяет ожидающий поток ответа, в том числе когда ответ становится готов уже после
того, как соединение было закрыто.

Верификатор учётных данных может разрешать непрозрачную (opaque) сессию через базу
данных; наличие JWT не обязательно. `AuthenticationManager` по умолчанию кэширует
проверенные токены (TTL `60_000` мс, `10_000` записей), выполняет поверхностное
клонирование `AuthContext` при каждом допуске (`bindToken`), чтобы два токена или
устройства с одним субъектом оставались независимыми в `contextTokens`, передаёт
разрешённый сервером объект `{ transport, serviceName, methodName }` в
`validateToken(token, target)` для сервисных токенов с областью действия на уровне
метода и возвращает `AuthenticationUnavailableError` (HTTP `503`), если инвалидация
кэша пересекается по времени с выполняющейся проверкой. После отзыва сессии в её
источнике инвалидируйте локальный кэш на **каждом** обслуживающем экземпляре
(`netron.revokeToken` / `netron.revokeUserSessions`, фиксируя изменение в источнике
до инвалидации) — или отключите кэш токенов аутентификации, если отзыв должен вступать
в силу уже на следующем HTTP-вызове или активном WebSocket-вызове без межэкземплярной
инвалидации. Критичные переходы состояния должны повторно проверять принадлежность
сессии в той же транзакции, которая изменяет учётные данные.

Функции `issueTokens` и `clearTokens` публикуют cookie через нативную область видимости
запроса. Никогда не принимайте от клиента метаданные выпуска токенов или `authContext`.
Транспорт HTTP восстанавливает полномочия из проверенных учётных данных. Сервис,
использующий `withAuthRLSContext`, может читать текущую серверную область видимости
через `getCurrentRLSAuthContext()`; анонимные вызовы должны получать собственную
пустую область видимости, а не наследовать контекст объемлющего субъекта.

## Ошибка проверки против сбоя сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступный верификатор учётных данных имеют разный
смысл. Возвращайте обычный результат недействительных учётных данных для токена,
который верификатор успешно проверил и отклонил. Выбрасывайте
`AuthenticationUnavailableError` при сбое базы данных, провайдера идентификации или
аналогичной инфраструктуры проверки. Таймаут нативной аутентификации даёт тот же
результат недоступности.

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
`authentication_unavailable`; при этом не выполняется анонимный обработчик и не
очищаются cookie. Это различие сохраняется как в одиночных запросах, так и в
последовательных и параллельных пакетах. Оно позволяет редактору сохранять черновик
во время сбоя без предоставления полномочий на основании кэшированной браузерной
идентичности. В публичном ответе исходная ошибка базы данных или провайдера не
раскрывается.

## Семантика ошибок {#failure-semantics}

Механизм принудительной проверки Netron выбрасывает обычный `TitanError`
с **кодом** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Ошибка                                              | Исключение   | Код / Статус         |
| --------------------------------------------------- | ------------ | -------------------- |
| Учётные данные отсутствуют                          | `TitanError` | `UNAUTHORIZED` / 401 |
| Недействительный токен                              | `TitanError` | `UNAUTHORIZED` / 401 |
| Аутентификация пройдена, но доступ запрещён политикой | `TitanError` | `FORBIDDEN` / 403    |

Различайте ошибки по **коду**, а не по классу — например,
`err.code === ErrorCode.UNAUTHORIZED` против `ErrorCode.FORBIDDEN` (или по
HTTP-статусу 401/403). Классы `AuthError` / `PermissionError` действительно
существуют в модуле ошибок (оба наследуют `HttpError`, который наследует
`TitanError`), однако слой аутентификации их не инстанцирует, поэтому
`instanceof AuthError` не сработает для выброшенной ошибки аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки аутентификации в теле методов.** Это сводит на нет систему политик.
  Используйте `@Auth(...)`. Встроенные проверки дублируют политику и со временем
  расходятся с остальной кодовой базой.
- **Единый супер-scope (`'admin'`).** Плоская модель областей доступа рушится
  по мере роста системы. Предпочитайте иерархические области (`orders:*`,
  `orders:read`, `orders:write`), чтобы выдавать минимально необходимые права.
- **Аутентификация как единственная проверка.** Аутентификация определяет, *кто* может вызывать метод.
  Она не проверяет, *корректны ли входные данные* и *находится ли ресурс в нужном состоянии*.
  Комбинируйте её с `@Validate` и доменными проверками.
