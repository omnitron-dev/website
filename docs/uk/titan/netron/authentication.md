---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "Менеджери AuthenticationManager та AuthorizationManager, політики BuiltInPolicies і конфігурація AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "8db9496d94a979fd"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматика дозволів, індивідуальні
перевизначення для користувачів, міст RLS, аудит), почніть із розділу
[Автентифікація та авторизація](../../auth/index.md). Про декоратори
фасаду вищого рівня, які компілюються у форму `@Auth({policies})` нижче,
дивіться в розділі [Дозволи → Області дії](../../auth/permissions.md#scopes).
:::

Netron відокремлює **автентифікацію** (хто здійснює виклик?) від
**авторизації** (чи дозволено цьому суб'єкту виконувати цю дію?). Два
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

| Менеджер                 | Завдання                                                         |
| ------------------------ | ---------------------------------------------------------------- |
| `AuthenticationManager`  | Перевіряти облікові дані, формувати контекст автентифікації      |
| `AuthorizationManager`   | Оцінювати політики на основі контексту автентифікації            |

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

## Єдине рішення щодо виклику для всіх транспортів {#one-invocation-decision-across-transports}

HTTP та постійні транспорти Netron використовують одне й те саме рішення авторизації:
зареєстровані списки ACL сервісу, потім оголошені вимоги методу, а далі опційний
`authDefaultDeny`. Відсутність менеджера автентифікації або авторизації ніколи не вимикає
явно захищений метод. Налаштуйте необхідні провайдери ідентифікації та політик;
запити без достатніх повноважень відхиляються до виконання методу.

За `authDefaultDeny: true` опублікований метод потребує ACL або явного
оголошення авторизації. Самий лише `@Public()` є відкриттям доступу, а не дозволом.
Оголошуйте навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації призводять до помилки недоступності сервісу, а не до обходу
перевірок. HTTP-конвеєр вимагає наявності логера вузла під час конфігурації, щоб
невдалі перевірки проходили стандартним шляхом діагностики.

Вибір сервісу відбувається до авторизації. Для оцінювання ACL та політик
використовується точна ідентичність опублікованого сервісу, зокрема й у пакетних
HTTP-викликах. Вибір певної версії ніколи не оцінює дозволи іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу
або методу на цьому шлюзі. Netron перевіряє фактичного вхідного ініціатора виклику
за цим ACL перед перенаправленням; висхідні облікові дані шлюзу не надають доступу
його клієнтам. За відсутності ACL запит відхиляється, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до наступних викликів
і операцій із властивостями на наявних з'єднаннях.

Висхідний сервіс все одно застосовує власні захисні механізми. Визначення містять
лише транспортні обмеження, а не виконувані політики авторизації, тому шлюз повинен
оголошувати власну політику делегування. Довірені локальні виклики через інтерфейс
зберігають свій внутрішньопроцесний контракт. Надавайте перевагу вузьким дозволам
на рівні методів та явним версіям сервісів.

## Контекст автентифікації {#auth-context}

Кожен автентифікований виклик містить контекст автентифікації з такими полями:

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

Саме з цими даними зіставляються політики `AuthConfig`. (`userId`, `roles`
та `permissions` є обов'язковими; `scopes`, `claims`, `token` і `metadata` є
опційними.)

## `@Auth(config)` — налаштування методу {#authconfig--configuring-a-method}

`AuthConfig` (з `@omnitron-dev/titan/decorators`):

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

Цю саму конфігурацію також можна передати вбудовано через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Оберіть один стиль для всього проєкту.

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
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Посилайтеся на них за іменем у `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Ім'я політики відповідає угоді, показаній у допоміжній функції
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
встановлює ім'я на основі логіки допоміжної функції.

## Власні політики {#custom-policies}

Політика — це об'єкт `PolicyDefinition`:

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

Контекст, що передається в `evaluate`, є об'єктом `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Зверніть увагу, що **немає** `context.args` (використовуйте `context.method?.args`) і
**немає** DI-хука в контексті — захоплюйте потрібні вашій політиці залежності через замикання.
Усередині будь-якого методу сервісу з `@Public()` зчитуйте перевірені метадані автентифікації
та запиту поточного виклику за допомогою `getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`.

## Журналювання аудиту, сесії, перевірки походження та автентифікація WebSocket {#audit-sessions-origin-and-ws-auth}

Окрім рушія політик, `@omnitron-dev/titan/netron/auth` та
`@omnitron-dev/titan/netron/transport/websocket` експортують супутні базові
компоненти безпеки:

| Експорт | Точка входу | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структуроване журналювання аудиту автентифікації та RPC із файловим або внутрішньопам'ятним приймачем |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверне відстеження сесій та перевірки відкликання |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точна перевірка `Origin` для браузерних запитів, автентифікованих за допомогою cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приймання як HTTP-only cookie, так і токенів `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Автентифікація рукостискань оновлення з'єднання (upgrade) та повторна перевірка облікових даних WS для кожного виклику |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Прив'язка фіксованого фонового `AuthContext` до довіреного локального транспорту (наприклад, Unix-сокета з правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Декоратори-охоронці RLS та перетворювачі контексту автентифікації в контекст RLS |

## Списки ACL на рівні сервісу проти `@Auth` на рівні методу {#class-level-vs-method-level}

:::warning{title="`@Auth` діє лише на рівні методу у `v0.4.48`"}
**Не** розміщуйте `@Auth(...)` на оголошенні класу `@Service`: `@Auth`
типізовано як декоратор методу, а авторизатор Netron перевіряє лише
метадані `METHOD_AUTH` рівня методу (він ніколи не зчитує `@Auth` рівня класу
або `AuthConfig.inherit` / `override`).
:::

Щоб застосувати політику за замовчуванням до кожного методу сервісу з можливістю
перевизначення окремих методів, зареєструйте ACL сервісу в `AuthorizationManager`
(використовуючи `__override: true` в ACL методу для заміни налаштувань сервісу за
замовчуванням) та увімкніть `authDefaultDeny: true` у `NetronOptions` — через
`new Netron(logger, { authDefaultDeny: true })` або
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(примітка: `netron.configureAuth(...)` приймає лише
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` і не приймає
`authDefaultDeny`). Для автономних перевірок ACL поза `Netron` передайте
`{ authDefaultDeny: true }` безпосередньо до
`new AuthorizationManager(logger, { authDefaultDeny: true })` (це вимагає
відповідного ACL перед обходом для суперадміністратора; автономний `AuthorizationManager`
не перевіряє декоратори методів):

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

## Встановлення HTTP-повноважень до початку прослуховування {#install-http-authority-before-listening}

Налаштуйте вбудовану автентифікацію та безпеку cookie перед запуском
HTTP-транспорту. Не звертайтеся до приватного конвеєра проміжного ПЗ транспорту
з хука `afterStart`: на той момент сокет уже може приймати запити.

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

HTTP-сервер встановлює ці бар'єри під час прив'язки вузла, до виклику `listen`,
як для поодиноких, так і для пакетних викликів. Налаштування безпеки HTTP після
запуску транспорту відхиляється. Звільнення початкового входу від перевірки
double-submit CSRF не звільняє його від перевірки Origin.

Параметр `httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою
`/netron/authenticate`. За замовчуванням вона має значення `'enabled'` для наявних
клієнтів. Застосунки з власним сервісом входу мають встановити значення `'disabled'`:
тоді вбудований маршрут повертатиме 404 без виклику провайдера облікових даних і
без повернення контексту автентифікації. Коли її увімкнено, вона примусово застосовує
налаштовану політику Origin, навіть якщо cookie не надсилається. Список винятків
RPC CSRF не звільняє цю кінцеву точку від валідації Origin.

Транспорт Node HTTP відхиляє оголошені або потокові тіла запитів, розмір яких
перевищує `maxRequestSize`, із кодом HTTP 413 до виклику сервісу. Відхилення не
повинно виходити за межі зворотного виклику запиту Node або завершувати роботу
сервера. Розрив з'єднання клієнтом також скасовує очікуваний потік відповіді,
зокрема коли відповідь стає готовою вже після закриття з'єднання.

Засіб перевірки облікових даних може розпізнавати непрозору сесію через базу даних;
JWT не є обов'язковим. `AuthenticationManager` за замовчуванням кешує перевірені
токени (`60_000` мс TTL, `10_000` записів), виконує поверхневе клонування `AuthContext`
під час кожного допуску (`bindToken`), щоб два токени або пристрої, які використовують
одного суб'єкта, залишалися незалежними в `contextTokens`, передає визначений сервером
об'єкт `{ transport, serviceName, methodName }` у `validateToken(token, target)` для
сервісних токенів із областю дії методу та повертає `AuthenticationUnavailableError`
(HTTP `503`), якщо інвалідація кешу перетинається з активною перевіркою. Після
відкликання сесії в її джерелі інвалідуйте локальний кеш на **кожному** екземплярі,
що обслуговує запити (`netron.revokeToken` / `netron.revokeUserSessions`, зафіксувавши
зміну в джерелі перед інвалідацією) — або вимкніть кеш токенів автентифікації,
якщо відкликання має набути чинності вже на наступному HTTP- чи активному
WebSocket-виклику без міжекземплярної інвалідації. Чутливі переходи стану мають
повторно перевіряти належність сесії в межах тієї самої транзакції, що змінює
облікові дані.

`issueTokens` та `clearTokens` публікують cookie через вбудовану область дії запиту.
Ніколи не приймайте метадані випуску токенів або `authContext` від клієнта.
HTTP-транспорт відновлює повноваження на основі перевірених облікових даних.
Сервіс, що використовує `withAuthRLSContext`, може зчитати поточну серверну область
дії через `getCurrentRLSAuthContext()`; анонімні виклики повинні отримувати власну
порожню область дії, а не успадковувати зовнішнього актора.

## Помилка перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний засіб перевірки облікових даних мають різне
значення. Повертайте стандартний результат недійсних облікових даних для токена,
який засіб перевірки успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, провайдера ідентифікації або аналогічної інфраструктури
перевірки. Вбудований тайм-аут автентифікації використовує той самий результат
недоступності.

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

Недоступний засіб перевірки повертає HTTP 503 зі стабільним кодом помилки
`authentication_unavailable`; він не виконує анонімний обробник і не очищує
cookie. Це розрізнення зберігається в поодиноких запитах, а також у послідовних
і паралельних пакетах. Воно дає змогу редактору зберегти чернетку під час збою,
не надаючи повноважень на основі кешованої ідентичності браузера. Публічна
відповідь не розкриває базову помилку бази даних або провайдера.

## Семантика помилок {#failure-semantics}

Механізм перевірки Netron викидає звичайний `TitanError`, що містить **код** помилки (а не підкласи `AuthError`/`PermissionError`):

| Відмова                                       | Викидається  | Код / Статус         |
| --------------------------------------------- | ------------ | -------------------- |
| Немає облікових даних                         | `TitanError` | `UNAUTHORIZED` / 401 |
| Недійсний токен                               | `TitanError` | `UNAUTHORIZED` / 401 |
| Автентифіковано, але політика заборонила доступ | `TitanError` | `FORBIDDEN` / 403    |

Розрізняйте помилки за **кодом**, а не за класом — наприклад, `err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або за HTTP-статусом 401/403). Класи `AuthError` / `PermissionError` справді існують у модулі помилок (обидва успадковують `HttpError`, який успадковує `TitanError`), однак рівень автентифікації не створює їхні екземпляри, тому `instanceof AuthError` не спрацює для викинутої помилки автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілах методів.** Це зводить нанівець фреймворк політик. Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику та розходяться з рештою кодової бази.
- **Єдина суперобласть доступу (`'admin'`).** Плоска модель областей доступу не витримує масштабування. Віддавайте перевагу ієрархічним областям (`orders:*`, `orders:read`, `orders:write`), щоб надавати мінімально необхідні привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає, *хто* може викликати метод. Вона не перевіряє, *чи є вхідні дані коректними* і *чи перебуває ресурс у належному стані*. Поєднуйте її з `@Validate` та доменними перевірками.
