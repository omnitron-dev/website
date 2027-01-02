---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "Довідник із AuthenticationManager, AuthorizationManager, BuiltInPolicies та AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "ebc5997c5e2a04e5"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматикою дозволів,
перевизначеннями для окремих користувачів, містком RLS, аудитом), почніть із розділу
[Автентифікація та авторизація](../../auth/index.md). Інформацію про
декоратори-фасади вищого рівня, які компілюються у
форму `@Auth({policies})`, наведену нижче, дивіться в розділі [Дозволи →
Області дії](../../auth/permissions.md#scopes).
:::

Netron відокремлює **автентифікацію** (хто робить виклик?) від
**авторизації** (чи дозволено цьому суб'єкту це робити?). Два
менеджери, один спільний рушій політик, компоновані політики.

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
| `AuthenticationManager`  | Перевіряти облікові дані, формувати контекст автентифікації |
| `AuthorizationManager`   | Оцінювати політики відносно контексту автентифікації        |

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

Під час запуску застосунку передайте менеджери автентифікації та авторизації у `netron.configureAuth`. [Посібник із роботи із сесіями](../../tutorial/03-auth.md#wire-the-module) підключає пресет спільних сесій до PostgreSQL і приєднує обидва менеджери до запуску HTTP-прослуховувача.

## Єдине рішення щодо виклику для всіх транспортів {#one-invocation-decision-across-transports}

HTTP і постійні транспорти Netron використовують однакове рішення щодо авторизації:
зареєстровані ACL сервісу, потім оголошені вимоги методу, а далі необов'язковий
параметр `authDefaultDeny`. Відсутність менеджера автентифікації або авторизації ніколи не вимикає
захист для явно захищеного методу. Налаштуйте потрібні провайдери ідентичності та політик;
запити без достатніх повноважень відхиляються ще до виконання методу.

За `authDefaultDeny: true` опублікований метод потребує ACL або явного
оголошення авторизації. Самий лише декоратор `@Public()` забезпечує відкриття методу, а не дозвіл. Оголошуйте
навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації призводять до помилки недоступності сервісу замість обходу
перевірок. Конвеєр HTTP потребує засіб журналювання вузла під час конфігурації, щоб невдалі
перевірки мали стандартний шлях діагностики.

Вибір сервісу відбувається до авторизації. Для оцінки ACL і політик
використовується точна ідентичність опублікованого сервісу, включно з пакетними HTTP-викликами. Вибір версії
ніколи не призводить до оцінки дозволів іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу або
методу на цьому шлюзі. Netron перевіряє фактичного вхідного ініціатора виклику за цим
ACL перед перенаправленням; облікові дані шлюзу для вихідного сервісу не надають доступу
його клієнтам. Відсутність ACL призводить до відмови в запиті, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до подальших викликів
та операцій із властивостями на наявних з'єднаннях.

Вихідний сервіс усе одно застосовує власні захисники. Визначення містять обмеження
транспорту, а не виконувані політики авторизації, тому шлюз має оголошувати
власну політику делегування. Довірені локальні виклики через інтерфейс зберігають свій
внутрішньопроцесний контракт. Віддавайте перевагу вузьким дозволам на рівні методів і явним версіям сервісів.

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

Саме з цим контекстом зіставляються політики `AuthConfig`. (`userId`, `roles`
і `permissions` є обов'язковими; `scopes`, `claims`, `token` і `metadata` —
необов'язкові.)

## `@Auth(config)` — налаштування методу {#authconfig--configuring-a-method}

`AuthConfig` (із `@omnitron-dev/titan/decorators`):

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

Таку саму конфігурацію також можна передати безпосередньо через `@Public`:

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
  // 21 built-in helpers in v0.4.51: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Посилайтеся на них за назвою в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Назва політики відповідає домовленості, показаній у допоміжній функції
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
задає назву на основі логіки цієї допоміжної функції.

## Власні політики {#custom-policies}

Політика являє собою `PolicyDefinition`:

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
Зверніть увагу, що поля `context.args` **немає** (використовуйте `context.method?.args`), як і
**немає** хука DI в контексті — замикайте залежності, потрібні вашій
політиці. Усередині будь-якого сервісного методу `@Public()` зчитуйте перевірену автентифікацію
та метадані запиту поточного виклику через
`getCurrentInvocationContext()` із `@omnitron-dev/titan/netron`.

## Журналювання аудиту, сесії, перевірки Origin та автентифікація WebSocket {#audit-sessions-origin-and-ws-auth}

Окрім рушія політик, модулі `@omnitron-dev/titan/netron/auth` та
`@omnitron-dev/titan/netron/transport/websocket` експортують супутні будівельні блоки
безпеки:

| Експорт | Точка входу | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структуроване аудиторське журналювання автентифікації/RPC із файловим або оперативним (in-memory) приймачем |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверне відстеження сесій і перевірка відкликання |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точна перевірка `Origin` для браузерних запитів із cookie-автентифікацією |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приймання як HTTP-only cookie, так і токенів `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Автентифікація під час upgrade-рукостискання та повторна перевірка облікових даних WS для кожного виклику |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Прив'язка фіксованого зовнішнього `AuthContext` до довіреного локального транспорту (наприклад, Unix-сокета `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Декоратори-захисники RLS і мапери контексту автентифікації в контекст RLS |

## ACL на рівні сервісу проти `@Auth` на рівні методу {#class-level-vs-method-level}

:::warning{title="`@Auth` діє лише на рівні методу у `v0.4.51`"}
**Не** розміщуйте `@Auth(...)` на оголошенні класу `@Service`: `@Auth`
типізований як декоратор методу, а авторизатор Netron перевіряє лише
метадані `METHOD_AUTH` рівня методу (він ніколи не зчитує `@Auth` рівня класу або
`AuthConfig.inherit` / `override`).
:::

Щоб застосувати політику за замовчуванням до кожного методу сервісу з можливістю перевизначення
окремих методів, зареєструйте ACL сервісу в `AuthorizationManager` (використовуючи
`__override: true` в ACL методу для заміни налаштування сервісу за замовчуванням) і увімкніть
`authDefaultDeny: true` у `NetronOptions` — через
`new Netron(logger, { authDefaultDeny: true })` або
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(зверніть увагу: `netron.configureAuth(...)` приймає лише
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` і не приймає
`authDefaultDeny`). Для автономних перевірок ACL поза `Netron` передайте
`{ authDefaultDeny: true }` безпосередньо в
`new AuthorizationManager(logger, { authDefaultDeny: true })` (вимагає наявності
відповідного ACL перед обходом перевірок для суперадміністратора; автономний `AuthorizationManager`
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

## Налаштування повноважень HTTP перед початком прослуховування {#install-http-authority-before-listening}

Налаштуйте вбудовану автентифікацію та безпеку cookie перед запуском HTTP-транспорту.
Не втручайтеся у приватний конвеєр проміжного ПЗ транспорту з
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

HTTP-сервер встановлює ці бар'єри перевірки під час прив'язки вузла, до виклику `listen`, як
для одиночних, так і для пакетних викликів. Налаштування HTTP-безпеки після запуску транспорту
відхиляється. Звільнення початкового входу від подвійної перевірки CSRF не
звільняє його від перевірки Origin.

`httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою `/netron/authenticate`.
За замовчуванням вона має значення `'enabled'` для наявних клієнтів. Застосунки з
власним вбудованим сервісом входу мають встановити для неї `'disabled'`: тоді вбудований маршрут
повертатиме 404 без виклику провайдера облікових даних і без повернення контексту автентифікації.
Коли її увімкнено, вона застосовує налаштовану політику Origin, навіть якщо cookie не надсилається.
Список винятків CSRF для RPC не звільняє цю кінцеву точку від валідації Origin.

HTTP-транспорт Node відхиляє оголошені або потокові тіла запитів, розмір яких перевищує
`maxRequestSize`, зі статусом HTTP 413 ще до виклику сервісу. Відхилення не повинно виходити
за межі зворотного виклику запиту Node або завершувати роботу сервера. Відключення клієнта також скасовує
потік відповіді, що очікує на завершення, включно з випадками, коли відповідь стає готовою вже після
закриття з'єднання.

Перевіряльник облікових даних може розв'язувати непрозору сесію через базу даних; JWT
не є обов'язковим. `AuthenticationManager` за замовчуванням кешує перевірені токени
(`60_000` мс TTL, `10_000` записів), створює поверхневу копію `AuthContext` для кожного допуску
(`bindToken`), щоб два токени або пристрої, які належать одному суб'єкту, залишалися незалежними в
`contextTokens`, викликає `validateToken(token)` із сирим рядком токена та
повертає `AuthenticationUnavailableError` (HTTP `503`), якщо інвалідація кешу
перетинається в часі з поточною перевіркою. Після відкликання сесії на її джерелі
інвалідуйте локальний
кеш на **кожному** обслуговуючому екземплярі (`netron.revokeToken` /
`netron.revokeUserSessions`, зафіксувавши зміну в джерелі перед інвалідацією) —
або вимкніть кеш токенів автентифікації, якщо відкликання має набути чинності вже під час
наступного HTTP-виклику чи активного WebSocket-виклику без міжінстансної інвалідації.
Чутливі переходи станів мають повторно перевіряти належність сесії в межах
тієї самої транзакції, що змінює облікові дані.

`issueTokens` і `clearTokens` публікують cookie через вбудовану область дії запиту.
Ніколи не приймайте від клієнта метадані випуску токенів або `authContext`. HTTP-транспорт
відновлює повноваження на основі перевірених облікових даних. Сервіс, що використовує
`withAuthRLSContext`, може зчитати поточну серверну область дії через
`getCurrentRLSAuthContext()`; анонімні виклики мають отримувати власну порожню
область дії, а не успадковувати зовнішнього актора.

## Помилка перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний перевіряльник облікових даних мають різне
значення. Повертайте звичайний результат недійсних облікових даних для токена, який
перевіряльник успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, провайдера ідентичності або еквівалентної інфраструктури перевірки.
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

Недоступний перевіряльник повертає HTTP 503 зі стабільним кодом помилки
`authentication_unavailable`; він не виконує анонімний обробник і не очищує
cookie. Це розрізнення зберігається як в одиночних запитах, так і в послідовних
та паралельних пакетах. Це дає змогу редактору зберегти чернетку під час збою, не
надаючи повноважень на основі кешованої браузерної ідентичності. Публічна відповідь не містить
вихідної помилки бази даних чи провайдера.

## Семантика відмов {#failure-semantics}

Шлях примусового застосування політик Netron викидає звичайний `TitanError`, що містить
**код** помилки (а не підкласи `AuthError`/`PermissionError`):

| Відмова                                  | Викидається | Код / Статус         |
| ---------------------------------------- | ----------- | -------------------- |
| Облікові дані відсутні                   | `TitanError` | `UNAUTHORIZED` / 401 |
| Недійсний токен                          | `TitanError` | `UNAUTHORIZED` / 401 |
| Автентифіковано, але відхилено політикою | `TitanError` | `FORBIDDEN` / 403    |

Розрізняйте помилки за **кодом**, а не за класом — наприклад,
`err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або за
HTTP-статусом 401/403). Класи `AuthError` / `PermissionError` справді
існують у модулі помилок (обидва розширюють `HttpError`, який розширює
`TitanError`), але рівень автентифікації не створює їхніх екземплярів,
тому `instanceof AuthError` не збігатиметься з викинутою помилкою автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілах методів.** Нівелюють фреймворк політик.
  Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику та з часом
  розходяться з рештою кодової бази.
- **Єдина суперсфера (`'admin'`).** Плоска модель областей доступу руйнується
  зі зростанням системи. Надавайте перевагу ієрархічним областям (`orders:*`,
  `orders:read`, `orders:write`), щоб надавати мінімально необхідні привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає, *хто* може робити виклик. Вона
  не перевіряє, *чи коректні вхідні дані* або *чи перебуває ресурс
  у потрібному стані*. Поєднуйте її з `@Validate` та доменними перевірками.
