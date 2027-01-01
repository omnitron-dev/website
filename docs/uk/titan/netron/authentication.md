---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "Менеджери AuthenticationManager, AuthorizationManager, бібліотека BuiltInPolicies та AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматика дозволів,
перевизначення на рівні користувача, міст RLS, аудит), почніть із розділу
[Автентифікація та авторизація](../../auth/index.md). Інформацію про
високорівневі фасадні декоратори, що компілюються у форму
`@Auth({policies})` нижче, дивіться в [Дозволи →
Області видимості](../../auth/permissions.md#scopes).
:::

Netron розділяє **автентифікацію** (хто викликає?) та
**авторизацію** (чи дозволено цьому абоненту виконувати цю дію?). Два
менеджери, один спільний рушій політик, композиційні політики.

Шлях імпорту:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Два менеджери {#the-two-managers}

| Менеджер                 | Завдання                                                    |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Перевірка облікових даних, формування контексту автентифікації |
| `AuthorizationManager`   | Оцінка політик відносно контексту автентифікації            |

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

Під час запуску застосунку передайте менеджери автентифікації та авторизації до `netron.configureAuth`. [Посібник із сесій](../../tutorial/03-auth.md#wire-the-module) підключає пресет спільних сесій до PostgreSQL і приєднує обидва менеджери перед запуском HTTP-слухача.

## Єдине рішення про виклик для всіх транспортів {#one-invocation-decision-across-transports}

HTTP і постійні транспорти Netron використовують однакове рішення щодо авторизації:
зареєстровані ACL сервісу, потім оголошені вимоги методу, а далі необов'язковий
`authDefaultDeny`. Відсутність менеджера автентифікації або авторизації ніколи не вимикає
явно захищений метод. Налаштуйте необхідні провайдери ідентичності та політик;
запити без достатніх повноважень відхиляються до виконання методу.

За `authDefaultDeny: true` опублікований метод потребує ACL або явного
оголошення авторизації. Голий `@Public()` означає відкритість, а не дозвіл. Оголошуйте
навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації спричиняють помилку недоступності сервісу замість обходу
перевірок. Конвеєр HTTP потребує логер вузла під час налаштування, щоб невдалі
перевірки мали стандартний шлях діагностики.

Вибір сервісу відбувається перед авторизацією. Для оцінки ACL і політик
використовується точна ідентичність опублікованого сервісу, включно з пакетними HTTP-викликами. Вибір версії
ніколи не оцінює дозволи іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу або
методу на цьому шлюзі. Netron перевіряє фактичного вхідного абонента за цим
ACL перед перенаправленням; вихідні облікові дані шлюзу не надають доступу
його клієнтам. Відсутні ACL призводять до відхилення запиту, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до наступних викликів
та операцій із властивостями на наявних з'єднаннях.

Вихідний сервіс усе одно застосовує власні захисники. Визначення містять транспортні
обмеження, а не виконувані політики авторизації, тому шлюз повинен оголосити
власну політику делегування. Довірені локальні виклики через інтерфейс зберігають свій
внутрішньопроцесний контракт. Віддавайте перевагу вузьким дозволам на рівні методів і явним версіям сервісів.

## Контекст автентифікації {#auth-context}

Кожен автентифікований виклик несе контекст автентифікації, що містить:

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

Саме з цим зіставляються політики `AuthConfig`. (`userId`, `roles`
і `permissions` є обов'язковими; `scopes`, `claims`, `token` та `metadata` —
необов'язковими.)

## `@Auth(config)` — налаштування методу {#authconfig--configuring-a-method}

`AuthConfig` (з `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
}
```

Використання:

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

Таку саму конфігурацію також можна передати вбудовано через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Оберіть один стиль для проєкту.

## `BuiltInPolicies` — багаторазові визначення політик {#builtinpolicies--reusable-policy-definitions}

Простір імен `BuiltInPolicies` створює визначення політик, які ви можете
зареєструвати в рушії політик:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Посилання за назвою в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Назва політики відповідає угоді, показаній у допоміжній функції
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
встановлює назву на основі логіки допоміжної функції.

## Користувацькі політики {#custom-policies}

Політика — це `PolicyDefinition`:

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

Контекст, що передається до `evaluate`, є об'єктом `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Зверніть увагу, що в ньому **немає** `context.args` (використовуйте `context.method?.args`) і
**немає** DI-хука в контексті — замикайте залежності, потрібні вашій
політиці, у замиканні. Усередині будь-якого сервісного методу `@Public()` отримуйте перевірений контекст автентифікації та метадані запиту поточного
виклику через `getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`.

## Журналювання аудиту, сесії, перевірки походження та автентифікація WebSocket {#audit-sessions-origin-and-ws-auth}

Окрім рушія політик, `@omnitron-dev/titan/netron/auth` та
`@omnitron-dev/titan/netron/transport/websocket` експортують супутні будівельні блоки
безпеки:

| Експорт | Точка входу | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структуроване журналювання аудиту автентифікації/RPC із файловим або оперативним сховищем |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверне відстеження сесій і перевірки відкликання |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точна перевірка `Origin` для браузерних запитів з автентифікацією через cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приймання або HTTP-only cookie, або токенів `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Автентифікація рукостискань оновлення протоколу та повторна перевірка облікових даних WS для кожного виклику |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Прив'язка фіксованого зовнішнього `AuthContext` до довіреного локального транспорту (наприклад, Unix-сокет `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Декоратори-захисники RLS та мапери контексту автентифікації в контекст RLS |

## ACL на рівні сервісу проти `@Auth` на рівні методу {#class-level-vs-method-level}

:::warning{title="`@Auth` підтримується лише на рівні методу у `v0.4.45`"}
Не розміщуйте `@Auth(...)` на оголошенні класу `@Service`: `@Auth`
типізовано як декоратор методу, і авторизатор Netron перевіряє лише
метадані `METHOD_AUTH` на рівні методу (він ніколи не читає `@Auth` на рівні класу чи
`AuthConfig.inherit` / `override`).
:::

Щоб застосувати політику за замовчуванням до кожного методу сервісу з можливістю перевизначення
окремих методів, зареєструйте ACL сервісу в `AuthorizationManager` (використовуючи
`__override: true` у ACL методу для заміни стандартної політики сервісу) і ввімкніть
`authDefaultDeny: true` в `netron.configureAuth(...)` — або передайте
`{ authDefaultDeny: true }` безпосередньо до `new AuthorizationManager(logger, { authDefaultDeny: true })`
для автономних перевірок ACL (що вимагає відповідного ACL перед обходом суперадміністратора;
автономний `AuthorizationManager` не перевіряє декоратори методів):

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

## Налаштування повноважень HTTP перед прослуховуванням {#install-http-authority-before-listening}

Налаштуйте вбудовану автентифікацію та безпеку cookie перед запуском HTTP-транспорту. Не звертайтеся до приватного конвеєра проміжного ПЗ транспорту з
хука `afterStart`: на той момент сокет уже може приймати запити.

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

HTTP-сервер встановлює ці шлюзи під час прив'язки вузла, до виклику `listen`, як
для одиничних, так і для пакетних викликів. Налаштування безпеки HTTP після запуску
транспорту відхиляється. Звільнення початкового входу від подвійної перевірки CSRF не
звільняє його від перевірки Origin.

`httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою `/netron/authenticate`.
За замовчуванням встановлено `'enabled'` для наявних клієнтів. Застосунки з
власним вбудованим сервісом входу мають установити `'disabled'`: тоді вбудований маршрут
повертає 404 без виклику провайдера облікових даних або повернення контексту автентифікації.
Коли маршрут увімкнено, він застосовує налаштовану політику Origin, навіть якщо cookie не надіслано.
Список винятків RPC CSRF не звільняє цю кінцеву точку від перевірки Origin.

HTTP-транспорт Node відхиляє оголошені або потокові тіла запитів розміром понад
`maxRequestSize` із кодом HTTP 413 перед викликом сервісу. Відхилення не повинно виходити за межі
колбека запиту Node або завершувати роботу сервера. Роз'єднання клієнта також скасовує
очікуваний потік відповіді, зокрема коли відповідь стає готовою вже після
закриття з'єднання.

Верифікатор облікових даних може розв'язувати непрозору сесію через базу даних; JWT
не є обов'язковим. `AuthenticationManager` кешує перевірені токени за замовчуванням
(TTL `60_000` мс, `10_000` записів), виконує поверхневе клонування `AuthContext` для кожного допуску
(`bindToken`), щоб два токени або пристрої одного принципала залишалися незалежними в
`contextTokens`, передає визначений сервером `{ transport, serviceName, methodName }`
до `validateToken(token, target)` для сервісних токенів з обмеженням на метод і повертає
`AuthenticationUnavailableError` (HTTP `503`), якщо інвалідація кешу перетинається з
перевіркою, що триває. Після відкликання сесії у її джерелі інвалідуйте локальний
кеш на **кожному** робочому екземплярі (`netron.revokeToken` /
`netron.revokeUserSessions`, фіксуючи зміну в джерелі перед інвалідацією) —
або вимкніть кеш токенів автентифікації, якщо відкликання має набувати чинності вже на
наступному HTTP- або активному WebSocket-виклику без міжінстансної інвалідації.
Чутливі переходи стану мають повторно перевіряти належність сесії в межах
тієї самої транзакції, що змінює облікові дані.

`issueTokens` та `clearTokens` публікують cookie через нативну область запиту.
Ніколи не приймайте метадані випуску токенів або `authContext` від клієнта. HTTP-транспорт
відтворює повноваження з перевірених облікових даних. Сервіс, що використовує
`withAuthRLSContext`, може читати поточну серверну область через
`getCurrentRLSAuthContext()`; анонімні виклики повинні отримувати власну порожню
область, а не успадковувати зовнішнього актора.

## Помилка перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний верифікатор облікових даних мають різне
значення. Повертайте звичайний результат недійсних облікових даних для токена, який
верифікатор успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, провайдера ідентичності або аналогічної інфраструктури перевірки.
Вбудований тайм-аут автентифікації використовує такий самий результат недоступності.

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

Недоступний верифікатор повертає HTTP 503 зі стабільним кодом помилки
`authentication_unavailable`; він не виконує анонімний обробник і не очищує
cookie. Це розрізнення зберігається в одиничних запитах, а також у послідовних
і паралельних пакетах. Це дає змогу редактору зберегти чернетку під час збою, не
надаючи повноважень на основі кешованої браузерної ідентичності. Публічна відповідь не містить
деталей базової помилки бази даних або провайдера.

## Семантика помилок {#failure-semantics}

Шлях застосування політик Netron викидає звичайний `TitanError`, що містить
**код** помилки (а не підкласи `AuthError`/`PermissionError`):

| Помилка                                 | Виняток      | Код / Статус         |
| --------------------------------------- | ------------ | -------------------- |
| Відсутні облікові дані                  | `TitanError` | `UNAUTHORIZED` / 401 |
| Недійсний токен                         | `TitanError` | `UNAUTHORIZED` / 401 |
| Автентифіковано, але політика забороняє | `TitanError` | `FORBIDDEN` / 403    |

Розрізняйте помилки за **кодом**, а не за класом — наприклад,
`err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або за
HTTP-статусом 401/403). Класи `AuthError` / `PermissionError` справді
існують у модулі помилок (обидва розширюють `HttpError`, який розширює
`TitanError`), але шар автентифікації не створює їхніх екземплярів, тому
`instanceof AuthError` не спрацює для викинутої помилки автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілі методів.** Нівелює фреймворк політик.
  Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику та
  розходяться з рештою кодової бази.
- **Єдина суперсфера доступу (`'admin'`).** Плоска модель сфер доступу
  ламається під час зростання системи. Надавайте перевагу ієрархічним сферам
  (`orders:*`, `orders:read`, `orders:write`), щоб надавати мінімально необхідні
  привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає, *хто* може
  викликати метод. Вона не перевіряє, *чи коректні вхідні дані* або *чи перебуває
  ресурс у правильному стані*. Поєднуйте її з `@Validate` та доменними перевірками.
