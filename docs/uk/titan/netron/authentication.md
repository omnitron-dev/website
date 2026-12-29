---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "Менеджери AuthenticationManager, AuthorizationManager, вбудовані політики BuiltInPolicies та конфігурація AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматика дозволів,
індивідуальні перевизначення для користувачів, міст RLS, аудит), почніть з розділу
[Автентифікація та авторизація](../../auth/index.md). Щоб дізнатися про
декоратори-фасади вищого рівня, які компілюються у форму
`@Auth({policies})` нижче, дивіться [Дозволи →
Області дії (Scopes)](../../auth/permissions.md#scopes).
:::

Netron розділяє **автентифікацію** (хто здійснює виклик?) та
**авторизацію** (чи дозволено цьому клієнту виконувати цю дію?). Два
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

| Менеджер                 | Призначення                                                 |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Перевірка облікових даних, формування контексту автентифікації |
| `AuthorizationManager`   | Обчислення політик відносно контексту автентифікації        |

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

Під час запуску застосунку передайте менеджери автентифікації та авторизації у `netron.configureAuth`. [Посібник із сесій](../../tutorial/03-auth.md#wire-the-module) підключає пресет спільних сесій до PostgreSQL і прикріплює обидва менеджери до запуску HTTP-слухача.

## Єдине рішення щодо виклику для всіх транспортів {#one-invocation-decision-across-transports}

HTTP та постійні (persistent) транспорти Netron використовують однакове рішення щодо авторизації:
спочатку зареєстровані ACL сервісу, далі оголошені вимоги методу, а потім опційний
`authDefaultDeny`. Відсутність менеджера автентифікації або авторизації ніколи не вимикає
явно захищений метод. Налаштуйте необхідні провайдери ідентичності та політик;
запити без достатніх повноважень відхиляються до виконання методу.

За `authDefaultDeny: true` опублікований метод повинен мати ACL або явне
оголошення авторизації. Самий лише `@Public()` означає відкритість, а не дозвіл. Оголошуйте
навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації призводять до помилки недоступності сервісу замість обходу
перевірок. HTTP-конвеєр вимагає peer-логер під час конфігурації, щоб невдалі
перевірки мали стандартний шлях діагностики.

Вибір сервісу відбувається до авторизації. Для оцінювання ACL та політик
використовується точна опублікована ідентичність сервісу, включно з пакетними HTTP-викликами. Вибір версії
ніколи не оцінює дозволи іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу або
методу на цьому шлюзі. Netron перевіряє фактичного вхідного клієнта за цим
ACL перед перенаправленням; вихідні (upstream) облікові дані шлюзу не надають доступу
його клієнтам. Відсутні ACL відхиляють запит, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до наступних викликів
та операцій із властивостями на наявних з'єднаннях.

Вихідний (upstream) сервіс усе ще застосовує власні захисні механізми (guards). Визначення містять транспортні
обмеження, а не виконувані політики авторизації, тому шлюз повинен оголосити
власну політику делегування. Довірені локальні виклики через інтерфейс зберігають свій
внутрішньопроцесний контракт. Надавайте перевагу вузьким дозволам на методи та явним версіям сервісів.

## Контекст автентифікації {#auth-context}

Кожен автентифікований виклик несе контекст автентифікації з такими полями:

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

Саме з цим контекстом зіставляються політики `AuthConfig`. (`userId`, `roles`
і `permissions` є обов'язковими; `scopes`, `claims`, `token` та `metadata` —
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
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

Таку саму конфігурацію можна передати вбудовано через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Оберіть один стиль для всього проєкту.

## `BuiltInPolicies` — повторно використовувані визначення політик {#builtinpolicies--reusable-policy-definitions}

Простір імен `BuiltInPolicies` створює визначення політик, які можна
зареєструвати в рушії політик:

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

Посилайтеся за іменем в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Ім'я політики відповідає угоді, показаній у допоміжній функції
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
встановлює ім'я на основі логіки цієї функції.

## Власні політики {#custom-policies}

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

Контекст, що передається у `evaluate`, — це `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Зверніть увагу: властивості `context.args` **немає** (використовуйте `context.method?.args`), і
на контексті **немає** DI-хука — захоплюйте залежності, потрібні вашій політиці,
через замикання. Усередині будь-якого методу сервісу з `@Public()` отримуйте перевірені
дані автентифікації та метадані запиту поточного виклику за допомогою
`getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`.

## Журналювання аудиту, сесії, перевірки origin та WebSocket-автентифікація {#audit-sessions-origin-and-ws-auth}

Крім рушія політик, `@omnitron-dev/titan/netron/auth` і
`@omnitron-dev/titan/netron/transport/websocket` експортують супутні будівельні
блоки безпеки:

| Експорт | Точка входу | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структуроване журналювання аудиту автентифікації/RPC із записом у файл або в пам'ять |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверне відстеження сесій та перевірки відкликання |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точна перевірка заголовка `Origin` для браузерних запитів із cookie-автентифікацією |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приймання як HTTP-only cookie, так і токенів `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Автентифікація upgrade-рукостискань та повторна перевірка WS-облікових даних для кожного виклику |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Прив'язка фіксованого фонового `AuthContext` до довіреного локального транспорту (наприклад, Unix-сокета з правами `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Декоратори RLS-захисту (guards) та мапери контексту автентифікації у RLS-контекст |

## ACL рівня сервісу проти `@Auth` рівня методу {#class-level-vs-method-level}

:::warning{title="`@Auth` працює лише на рівні методу у `v0.4.43`"}
**Не** розміщуйте `@Auth(...)` на оголошенні класу `@Service`: `@Auth` типізовано
як декоратор методу, і авторизатор Netron перевіряє лише метадані `METHOD_AUTH`
рівня методу (він ніколи не читає `@Auth` рівня класу або
`AuthConfig.inherit` / `override`).
:::

Щоб застосувати політику за замовчуванням до кожного методу сервісу з можливістю
перевизначення окремих методів, зареєструйте ACL сервісу в `AuthorizationManager` (використовуючи
`__override: true` в ACL методу для заміни політики сервісу за замовчуванням) та увімкніть
`authDefaultDeny: true` у `netron.configureAuth(...)`:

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

Налаштуйте нативну автентифікацію та безпеку cookie перед запуском HTTP-транспорту.
Не втручайтеся в приватний конвеєр проміжного програмного забезпечення (middleware) транспорту з хука
`afterStart`: на той момент сокет уже може приймати запити.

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

HTTP-сервер встановлює ці перевірки під час прив'язки peer, до `listen`, як
для одиночних, так і для пакетних викликів. Налаштування HTTP-безпеки після запуску
транспорту відхиляється. Звільнення початкового входу від подвійної перевірки CSRF (double-submit CSRF) не
звільняє його від перевірки Origin.

`httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою `/netron/authenticate`.
За замовчуванням встановлено `'enabled'` для наявних клієнтів. Застосунки з
власним нативним сервісом входу мають встановити значення `'disabled'`: тоді вбудований маршрут
повертатиме 404 без виконання провайдера облікових даних або повернення контексту автентифікації.
Коли маршрут увімкнено, він застосовує налаштовану політику Origin, навіть якщо cookie не надсилаються.
Список винятків RPC CSRF не звільняє цю кінцеву точку від валідації Origin.

HTTP-транспорт Node відхиляє оголошені або потокові тіла запитів, що перевищують
`maxRequestSize`, зі статусом HTTP 413 до виклику сервісу. Відхилення не повинно виходити за межі
колбека запиту Node або завершувати роботу сервера. Роз'єднання клієнта також скасовує
очікуваний потік відповіді, зокрема коли відповідь стає готовою вже після
закриття з'єднання.

Верифікатор облікових даних може розв'язувати непрозору (opaque) сесію через базу даних; JWT
не є обов'язковим. Вимкніть кеш токенів автентифікації, якщо відкликання ролі/сесії
має впливати на найближчий наступний запит і немає явного протоколу інвалідації кешу.
Чутливі переходи стану мають повторно перевіряти належність сесії в межах
тієї самої транзакції, яка змінює облікові дані.

`issueTokens` та `clearTokens` публікують cookie через нативну область запиту.
Ніколи не приймайте метадані видачі токенів або `authContext` від клієнта. HTTP-транспорт
відновлює повноваження з перевірених облікових даних. Сервіс, що використовує
`withAuthRLSContext`, може зчитувати поточну серверну область через
`getCurrentRLSAuthContext()`; анонімні виклики мають отримувати власну порожню
область замість успадкування зовнішнього актора.

## Збій перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний верифікатор облікових даних мають різне
значення. Повертайте звичайний результат недійсних облікових даних для токена, який
верифікатор успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, провайдера ідентичності або аналогічної інфраструктури верифікації.
Тайм-аут нативної автентифікації використовує такий самий результат недоступності.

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
cookie. Це розрізнення зберігається в одиночних запитах, а також у послідовних
і паралельних пакетах. Це дає редактору змогу зберегти чернетку під час збою, не
надаючи повноважень із кешованої ідентичності браузера. Публічна відповідь не містить
внутрішньої помилки бази даних чи провайдера.

## Семантика збоїв {#failure-semantics}

Шлях примусового застосування політик (enforcement) у Netron викидає звичайний `TitanError` із
**кодом** помилки (не підкласи `AuthError`/`PermissionError`):

| Збій                               | Викидається                                  | Код / Статус                 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Немає облікових даних              | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Недійсний токен                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Автентифіковано, але політика заборонила | `TitanError`                           | `FORBIDDEN` / 403            |

Розрізняйте помилки за **кодом**, а не за класом — наприклад,
`err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або статус HTTP
401/403). Класи `AuthError` / `PermissionError` справді
існують у модулі помилок (обидва розширюють `HttpError`, який розширює
`TitanError`), але шар автентифікації не створює їхніх екземплярів, тому
`instanceof AuthError` не спрацює для викинутої помилки автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілі методів.** Зводить нанівець фреймворк політик.
  Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику та розходяться
  з рештою кодової бази.
- **Єдина супер-область дії (`'admin'`).** Плоска модель областей дії (scopes) руйнується
  зі зростанням системи. Надавайте перевагу ієрархічним областям (`orders:*`,
  `orders:read`, `orders:write`), щоб надавати мінімально необхідні привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає, *хто* може викликати метод. Вона
  не перевіряє, *чи є вхідні дані валідними* або *чи перебуває ресурс у
  належному стані*. Поєднуйте з `@Validate` та доменними перевірками.
