---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Справочник по AuthenticationManager, AuthorizationManager, BuiltInPolicies и AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "fc3e0c30af8d6401"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник уровня Netron для `AuthConfig`,
PolicyEngine и библиотеки `BuiltInPolicies`. Чтобы ознакомиться со сквозной
моделью авторизации (грамматика разрешений, индивидуальные переопределения
для пользователей, мост RLS, аудит), начните с раздела
[Аутентификация и авторизация](../../auth/index.md). О высокоуровневых
фасадных декораторах, которые компилируются в приведённую ниже форму
`@Auth({policies})`, читайте в разделе [Разрешения →
Области действия](../../auth/permissions.md#scopes).
:::

Netron разделяет **аутентификацию** (кто является вызывающей стороной?) и
**авторизацию** (разрешено ли этой стороне выполнять данное действие?). Два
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

| Менеджер                 | Назначение                                                     |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Проверка учётных данных, формирование контекста аутентификации |
| `AuthorizationManager`   | Вычисление политик применительно к контексту аутентификации    |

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

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. В [руководстве по сессиям](../../tutorial/03-auth.md#wire-the-module) показано, как подключить пресет общих сессий к PostgreSQL и привязать оба менеджера до старта HTTP-слушателя.

## Единое решение о вызове для всех транспортов {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют единую логику принятия решений
при авторизации: сначала зарегистрированные ACL сервиса, затем объявленные
требования метода, а затем опциональный параметр `authDefaultDeny`. Отсутствие
менеджера аутентификации или авторизации никогда не отключает защиту явно
защищённого метода. Настройте необходимые провайдеры идентификации и политик;
запросы без достаточных полномочий отклоняются до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное
объявление авторизации. Сам по себе декоратор `@Public()` означает публикацию,
а не разрешение. Намеренный анонимный доступ необходимо объявлять явно.
Недоступный экземпляр сервиса или отсутствие метаданных авторизации приводят к
ошибке недоступности сервиса, а не к обходу проверок. HTTP-конвейеру при
настройке требуется логгер пира, чтобы неудачные проверки попадали в стандартный
канал диагностики.

Выбор сервиса происходит до авторизации. Для проверки ACL и политик
используется точный идентификатор опубликованного сервиса, включая пакетные
HTTP-вызовы. Выбор одной версии никогда не приводит к проверке разрешений другой
версии.

## Перенаправление через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт
границу делегирования. Зарегистрируйте ACL в `AuthorizationManager` для
перенаправляемого сервиса или метода на этом шлюзе. Netron проверяет фактического
входящего вызывающего по этому ACL перед перенаправлением; исходящие учётные
данные шлюза к вышестоящему сервису не предоставляют доступ его клиентам. При
отсутствии ACL запрос отклоняется, включая анонимные запросы и исключения HTTP-аутентификации.
Отзыв ACL применяется к последующим вызовам и операциям со свойствами на уже
установленных соединениях.

Вышестоящий сервис по-прежнему применяет собственные защитные механизмы.
Определения интерфейсов содержат транспортные ограничения, а не исполняемые
политики авторизации, поэтому шлюз должен объявлять собственную политику
делегирования. Доверенные локальные вызовы через интерфейс сохраняют свой
внутрипроцессный контракт. Отдавайте предпочтение узким разрешениям на уровне
методов и явным версиям сервисов.

## Контекст аутентификации {#auth-context}

Каждый аутентифицированный вызов несёт в себе контекст аутентификации со
следующей структурой:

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

Именно с этими данными сопоставляются политики `AuthConfig`. (Поля `userId`,
`roles` и `permissions` обязательны; поля `scopes`, `claims`, `token` и
`metadata` опциональны.)

## `@Auth(config)` — настройка метода {#authconfig--configuring-a-method}

`AuthConfig` (из `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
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

Ту же конфигурацию можно передать встроенно через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Выберите единый стиль для всего проекта.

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
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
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
(`role:admin`, `role:any:admin,support` и т. д.) — при регистрации имя
задаётся в соответствии с логикой этой функции.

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

В `evaluate` передаётся контекст типа `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Обратите внимание, что свойства `context.args` **нет** (используйте
`context.method?.args`), как **нет** и DI-хука в контексте — захватывайте
необходимые вашей политике зависимости через замыкание. Внутри любого метода
сервиса с `@Public()` получить проверенные метаданные аутентификации и запроса
для текущего вызова можно с помощью `getCurrentInvocationContext()` из
`@omnitron-dev/titan/netron`.

## Журнал аудита, сессии, проверка источника (Origin) и аутентификация WebSocket {#audit-sessions-origin-and-ws-auth}

Помимо движка политик, модули `@omnitron-dev/titan/netron/auth` и
`@omnitron-dev/titan/netron/transport/websocket` экспортируют сопутствующие
строительные блоки безопасности:

| Экспорт | Точка входа | Назначение |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структурированное журналирование аудита аутентификации и RPC с записью в файл или память |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверное отслеживание сессий и проверка отзыва |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точная проверка заголовка `Origin` для браузерных запросов с аутентификацией по cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приём как HTTP-only cookie, так и токенов `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Аутентификация рукопожатий при обновлении соединения и повторная проверка учётных данных WS при каждом вызове |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Привязка фиксированного фонового `AuthContext` к доверенному локальному транспорту (например, Unix-сокету с правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` и `@omnitron-dev/titan/module/rls` | Декораторы-защитники RLS и мапперы контекста аутентификации в контекст RLS |

## ACL на уровне сервиса и `@Auth` на уровне метода {#class-level-vs-method-level}

:::warning{title="`@Auth` действует только на уровне метода в `v0.4.46`"}
**Не** размещайте `@Auth(...)` на объявлении класса `@Service`: `@Auth`
типизирован как декоратор метода, и авторизатор Netron проверяет только
метаданные `METHOD_AUTH` уровня метода (он никогда не считывает `@Auth`
на уровне класса или `AuthConfig.inherit` / `override`).
:::

Чтобы применить политику по умолчанию ко всем методам сервиса с возможностью
переопределения отдельных методов, зарегистрируйте ACL сервиса в
`AuthorizationManager` (используя `__override: true` в ACL метода для замены
политики сервиса по умолчанию) и включите `authDefaultDeny: true` в
`netron.configureAuth(...)` — либо передайте `{ authDefaultDeny: true }`
напрямую в `new AuthorizationManager(logger, { authDefaultDeny: true })` для
автономных проверок ACL (требуя совпадения с ACL до обхода проверки для
суперадминистратора; автономный `AuthorizationManager` не проверяет декораторы
методов):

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

## Установка полномочий HTTP до начала прослушивания {#install-http-authority-before-listening}

Настраивайте встроенную аутентификацию и защиту cookie до запуска HTTP-транспорта.
Не обращайтесь к приватному конвейеру промежуточного ПО транспорта из хука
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

HTTP-сервер устанавливает эти шлюзы на этапе привязки пира, до вызова `listen`,
как для одиночных, так и для пакетных вызовов. Настройка безопасности HTTP после
запуска транспорта отклоняется. Освобождение первичного входа от двойной
CSRF-защиты не освобождает его от проверки Origin.

Параметр `httpSecurity.authenticateEndpoint` управляет встроенной конечной
точкой `/netron/authenticate`. По умолчанию для совместимости с существующими
клиентами установлено значение `'enabled'`. Приложения с собственным нативным
сервисом входа должны задать значение `'disabled'`: в этом случае встроенный
маршрут возвращает 404, не вызывая провайдер учётных данных и не возвращая
контекст аутентификации. Когда конечная точка включена, она применяет
настроенную политику Origin, даже если cookie не передаётся. Список исключений
CSRF для RPC не освобождает эту конечную точку от проверки Origin.

HTTP-транспорт Node отклоняет объявленные или потоковые тела запросов,
превышающие `maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не
должно выходить за пределы коллбэка запроса Node или завершать работу сервера.
Разрыв соединения клиентом также отменяет ожидающий поток ответа, в том числе
если ответ становится готовым уже после закрытия соединения.

Верификатор учётных данных может разрешать непрозрачную сессию через базу
данных; JWT не обязателен. `AuthenticationManager` по умолчанию кэширует
проверенные токены (`60_000` мс TTL, `10_000` записей), выполняет поверхностное
клонирование `AuthContext` при каждом допуске (`bindToken`), чтобы два токена
или устройства с одним принципалом оставались независимыми в `contextTokens`,
передаёт разрешённые сервером `{ transport, serviceName, methodName }` в
`validateToken(token, target)` для сервисных токенов с областью действия на
уровне метода и возвращает `AuthenticationUnavailableError` (HTTP `503`), если
инвалидация кэша совпадает по времени с выполняющейся проверкой. После отзыва
сессии в источнике инвалидируйте локальный кэш на **каждом** обслуживающем
экземпляре (`netron.revokeToken` / `netron.revokeUserSessions`, зафиксировав
изменение в источнике перед инвалидацией) — либо отключите кэш токенов
аутентификации, если отзыв должен вступить в силу на самом следующем HTTP- или
активном WebSocket-вызове без межинстансной инвалидации. Критичные переходы
состояния должны повторно проверять принадлежность сессии в той же транзакции,
которая изменяет учётные данные.

`issueTokens` и `clearTokens` устанавливают cookie через нативную область
запроса. Никогда не принимайте метаданные выпуска токенов или `authContext` от
клиента. HTTP-транспорт восстанавливает полномочия из проверенных учётных
данных. Сервис, использующий `withAuthRLSContext`, может прочитать текущую
серверную область через `getCurrentRLSAuthContext()`; анонимные вызовы должны
получать собственную пустую область, а не наследовать внешний субъект.

## Ошибка проверки против сбоя сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступный верификатор учётных данных имеют разный
смысл. Возвращайте обычный результат недействительных учётных данных для
токена, который верификатор успешно проверил и отклонил. Выбрасывайте
`AuthenticationUnavailableError` при сбое базы данных, провайдера идентификации
или аналогичной инфраструктуры верификации. Таймаут встроенной аутентификации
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

Недоступный верификатор возвращает HTTP 503 со стабильным кодом ошибки
`authentication_unavailable`; при этом не выполняется анонимный обработчик и
не очищаются cookie. Это различие сохраняется как в одиночных запросах, так и в
последовательных и параллельных пакетах. Оно позволяет редактору сохранить
черновик во время сбоя, не предоставляя полномочия на основе кэшированной
браузерной сессии. Публичный ответ не раскрывает исходную ошибку базы данных
или провайдера.

## Семантика ошибок {#failure-semantics}

Механизм принудительного применения политик Netron выбрасывает обычный `TitanError`, содержащий **код** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Сбой                                               | Исключение   | Код / Статус         |
| -------------------------------------------------- | ------------ | -------------------- |
| Отсутствуют учётные данные                         | `TitanError` | `UNAUTHORIZED` / 401 |
| Недействительный токен                             | `TitanError` | `UNAUTHORIZED` / 401 |
| Аутентификация пройдена, но доступ запрещён политикой | `TitanError` | `FORBIDDEN` / 403    |

Различайте ошибки по **коду**, а не по классу — например, `err.code === ErrorCode.UNAUTHORIZED` или `ErrorCode.FORBIDDEN` (либо по HTTP-статусу 401/403). Классы `AuthError` / `PermissionError` действительно существуют в модуле ошибок (оба наследуют `HttpError`, который наследует `TitanError`), однако уровень аутентификации не создаёт их экземпляры, поэтому проверка `instanceof AuthError` не сработает для выброшенной ошибки аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки аутентификации в теле методов.** Сводят на нет смысл фреймворка политик. Используйте `@Auth(...)`. Встроенные в код проверки дублируют политики и со временем расходятся с остальной кодовой базой.
- **Единый супер-scope (`'admin'`).** Плоская модель областей действия (scopes) разрушается по мере роста системы. Отдавайте предпочтение иерархическим областям (`orders:*`, `orders:read`, `orders:write`), чтобы выдавать минимально необходимые привилегии.
- **Аутентификация как единственная проверка.** Аутентификация определяет, *кто* может вызывать метод. Она не проверяет, *корректны ли входные данные* и *находится ли ресурс в нужном состоянии*. Комбинируйте её с `@Validate` и доменными проверками.
