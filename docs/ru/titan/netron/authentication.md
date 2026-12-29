---
sidebar_position: 4
id: "ru/titan/netron/authentication"
slug: "/ru/docs/titan/netron/authentication"
title: "Аутентификация"
description: "Менеджеры AuthenticationManager и AuthorizationManager, встроенные политики BuiltInPolicies и конфигурация AuthConfig."
locale: "ru"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Аутентификация {#authentication}

:::info
Эта страница представляет собой справочник по уровню Netron для `AuthConfig`,
PolicyEngine и библиотеки `BuiltInPolicies`. Для знакомства со сквозной
подсистемой авторизации (грамматика разрешений, индивидуальные переопределения
для пользователей, мост к RLS, аудит) начните с раздела
[Аутентификация и авторизация](../../auth/index.md). Описание высокоуровневых
декораторов-фасадов, которые компилируются в форму `@Auth({policies})` ниже,
смотрите в разделе [Разрешения → Области видимости](../../auth/permissions.md#scopes).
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

| Менеджер                 | Задача                                                      |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Проверка учётных данных, формирование контекста аутентификации |
| `AuthorizationManager`   | Вычисление политик относительно контекста аутентификации    |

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

При запуске приложения передайте менеджеры аутентификации и авторизации в `netron.configureAuth`. В [руководстве по сессиям](../../tutorial/03-auth.md#wire-the-module) пресет общих сессий подключается к PostgreSQL, а оба менеджера регистрируются до запуска HTTP-слушателя.

## Единое решение о вызове для всех транспортов {#one-invocation-decision-across-transports}

HTTP и постоянные транспорты Netron используют одну и ту же логику принятия решений по авторизации:
зарегистрированные ACL сервисов, затем объявленные требования методов, затем опциональный
`authDefaultDeny`. Отсутствие менеджера аутентификации или авторизации никогда не отключает
явно защищённый метод. Настройте необходимые провайдеры идентификации и политик;
запросы без достаточных полномочий отклоняются ещё до выполнения метода.

При `authDefaultDeny: true` опубликованному методу требуется ACL или явное
объявление авторизации. Сам по себе декоратор `@Public()` означает публикацию, а не разрешение.
Намеренный анонимный доступ необходимо объявлять явно. Недоступный экземпляр сервиса или
отсутствие метаданных авторизации приводят к ошибке недоступности сервиса, а не к обходу
проверок. Конвейер HTTP требует передачи логгера узла во время настройки, чтобы при неудачных
проверках работал штатный механизм диагностики.

Выбор сервиса происходит до авторизации. Для оценки ACL и политик используется точный
идентификатор опубликованного сервиса, включая пакетные HTTP-вызовы. Выбор одной версии
никогда не приводит к проверке разрешений другой версии.

## Перенаправление через шлюз {#forwarding-through-a-gateway}

Публикация удалённого `Interface` на другой конечной точке Netron создаёт границу
делегирования. Зарегистрируйте ACL в `AuthorizationManager` для перенаправляемого сервиса
или метода на этом шлюзе. Перед перенаправлением Netron проверяет фактическую входящую
вызывающую сторону по этому ACL; собственные вышестоящие учётные данные шлюза не дают
доступа его клиентам. Отсутствие ACL приводит к отклонению запроса, включая анонимные запросы
и исключения HTTP-аутентификации. Отзыв ACL применяется к последующим вызовам и операциям
со свойствами на уже существующих соединениях.

Вышестоящий сервис по-прежнему применяет собственные защитные механизмы. Определения несут
транспортные ограничения, а не исполняемые политики авторизации, поэтому шлюз должен
объявлять собственную политику делегирования. Доверенные локальные вызовы через интерфейс
сохраняют свой внутрипроцессный контракт. Отдавайте предпочтение узким разрешениям на уровне
методов и явным версиям сервисов.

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

Именно с этими данными сопоставляются политики `AuthConfig` (`userId`, `roles`
и `permissions` обязательны; `scopes`, `claims`, `token` и `metadata` —
опциональны).

## `@Auth(config)` — настройка метода {#authconfig--configuring-a-method}

`AuthConfig` (из `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

Та же конфигурация также принимается в виде встроенного параметра через `@Public`:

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
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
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
(`role:admin`, `role:any:admin,support` и т.д.) — при регистрации
имя устанавливается на основе логики этой функции.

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
Обратите внимание, что в контексте **нет** поля `context.args` (используйте `context.method?.args`) и
**нет** привязки DI — замкните необходимые вашей политике зависимости из внешней области видимости.
Внутри любого метода сервиса с `@Public()` вы можете прочитать проверенные метаданные
аутентификации и запроса текущего вызова с помощью `getCurrentInvocationContext()`
из `@omnitron-dev/titan/netron`.

## Журналирование аудита, сессии, проверки источника и аутентификация WebSocket {#audit-sessions-origin-and-ws-auth}

Помимо движка политик, модули `@omnitron-dev/titan/netron/auth` и
`@omnitron-dev/titan/netron/transport/websocket` экспортируют сопутствующие
строительные блоки безопасности:

| Экспорт | Точка входа | Назначение |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структурированное журналирование аудита аутентификации и RPC с файловым или резидентным приёмником |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверное отслеживание сессий и проверки отзыва |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точная проверка заголовка `Origin` для браузерных запросов с аутентификацией по cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приём либо HTTP-only cookie, либо токенов `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Аутентификация рукопожатий при обновлении протокола и повторная проверка учётных данных WS для каждого вызова |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Привязка фиксированного фонового `AuthContext` к доверенному локальному транспорту (например, Unix-сокету с правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Защитные декораторы RLS и мапперы контекста аутентификации в контекст RLS |

## ACL уровня сервиса против `@Auth` уровня метода {#class-level-vs-method-level}

:::warning{title="`@Auth` в `v0.4.43` работает только на уровне метода"}
**Не** размещайте `@Auth(...)` на объявлении класса `@Service`: `@Auth`
типизирован как декоратор метода, и авторизатор Netron проверяет только
метаданные уровня метода `METHOD_AUTH` (он никогда не читает `@Auth` уровня класса
или `AuthConfig.inherit` / `override`).
:::

Чтобы применять политику по умолчанию ко всем методам сервиса и при этом
переопределять отдельные методы, зарегистрируйте ACL сервиса в `AuthorizationManager`
(используя `__override: true` в ACL метода для замены значения по умолчанию для сервиса)
и включите `authDefaultDeny: true` в `netron.configureAuth(...)`:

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

Настраивайте встроенную аутентификацию и защиту cookie до запуска HTTP-транспорта.
Не вмешивайтесь в приватный конвейер промежуточного ПО транспорта из хука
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

HTTP-сервер устанавливает эти защитные барьеры во время привязки узла, до вызова `listen`,
как для одиночных, так и для пакетных вызовов. Попытка настроить безопасность HTTP после
запуска транспорта отклоняется. Исключение начального входа в систему из двойной проверки
CSRF не освобождает его от проверки Origin.

Параметр `httpSecurity.authenticateEndpoint` управляет встроенной конечной точкой
`/netron/authenticate`. По умолчанию для существующих клиентов она имеет значение `'enabled'`.
Приложения с собственным встроенным сервисом входа должны установить её в `'disabled'`:
в этом случае встроенный маршрут возвращает 404 без вызова провайдера учётных данных и без
возврата контекста аутентификации. Когда конечная точка включена, она применяет настроенную
политику Origin даже при отсутствии cookie. Список исключений RPC CSRF не освобождает эту
конечную точку от проверки Origin.

HTTP-транспорт Node отклоняет объявленные или потоковые тела запросов, размер которых превышает
`maxRequestSize`, с кодом HTTP 413 до вызова сервиса. Отклонение не должно выходить за пределы
колбэка запроса Node или завершать работу сервера. Отключение клиента также отменяет
ожидающий поток ответа, в том числе когда ответ становится готов уже после закрытия соединения.

Верификатор учётных данных может проверять непрозрачный идентификатор сессии в базе данных;
использование JWT не обязательно. Отключите кэш токенов аутентификации, если отзыв роли или
сессии должен действовать уже на следующем запросе и нет явного протокола инвалидации кэша.
Критичные переходы состояния должны повторно проверять владение сессией в той же транзакции,
которая изменяет учётные данные.

Функции `issueTokens` и `clearTokens` публикуют cookie через нативную область видимости запроса.
Никогда не принимайте метаданные выпуска токенов или `authContext` от клиента. HTTP-транспорт
восстанавливает полномочия из проверенных учётных данных. Сервис, использующий
`withAuthRLSContext`, может прочитать текущую серверную область видимости через
`getCurrentRLSAuthContext()`; анонимные вызовы должны получать собственную пустую область
видимости, а не наследовать объемлющего субъекта.

## Ошибка проверки против сбоя сервиса {#verification-failure-versus-service-failure}

Отклонённые учётные данные и недоступный верификатор учётных данных имеют разный смысл.
Возвращайте обычный результат недействительных учётных данных для токена, который верификатор
успешно проверил и отклонил. Выбрасывайте `AuthenticationUnavailableError` при сбое базы
данных, провайдера идентификации или аналогичной инфраструктуры проверки. Тайм-аут
встроенной аутентификации использует тот же результат недоступности.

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
`authentication_unavailable`; он не запускает анонимный обработчик и не очищает cookie.
Это различие сохраняется как для одиночных запросов, так и для последовательных и
параллельных пакетов. Оно позволяет редактору сохранить черновик во время сбоя без
предоставления полномочий из кэшированной браузерной идентификации. Внешний ответ
не раскрывает базовую ошибку базы данных или провайдера.

## Семантика ошибок {#failure-semantics}

Механизм принудительного контроля Netron выбрасывает обычный `TitanError`, содержащий
**код** ошибки (а не подклассы `AuthError`/`PermissionError`):

| Сбой                                   | Исключение   | Код / Статус                 |
| -------------------------------------- | ------------ | ---------------------------- |
| Нет учётных данных                     | `TitanError` | `UNAUTHORIZED` / 401         |
| Недействительный токен                 | `TitanError` | `UNAUTHORIZED` / 401         |
| Аутентифицирован, но политика запретила | `TitanError` | `FORBIDDEN` / 403            |

Различайте ошибки по **коду**, а не по классу — например,
`err.code === ErrorCode.UNAUTHORIZED` против `ErrorCode.FORBIDDEN` (или по
HTTP-статусу 401/403). Классы `AuthError` и `PermissionError` действительно
существуют в модуле ошибок (оба наследуют `HttpError`, который наследует
`TitanError`), но уровень аутентификации их не инстанцирует, поэтому проверка
`instanceof AuthError` не сработает для выброшенной ошибки аутентификации.

## Антипаттерны {#anti-patterns}

- **Проверки авторизации в теле метода.** Сводят на нет работу фреймворка политик.
  Используйте `@Auth(...)`. Встроенные проверки дублируют политику и расходятся
  с остальной кодовой базой.
- **Единая суперобласть видимости (`'admin'`).** Плоская модель областей видимости
  ломается по мере роста системы. Предпочитайте иерархические области (`orders:*`,
  `orders:read`, `orders:write`), чтобы выдавать минимально необходимые права.
- **Аутентификация/авторизация как единственная проверка.** Авторизация определяет, *кто*
  может вызвать метод. Она не проверяет, *корректны ли входные данные* и *находится ли
  ресурс в нужном состоянии*. Сочетайте её с `@Validate` и доменными проверками.
