---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "Довідник менеджера автентифікації та авторизації: AuthenticationManager, AuthorizationManager, BuiltInPolicies і AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматика дозволів,
індивідуальні перевизначення для користувачів, міст RLS, аудит), почніть із
[Автентифікація та авторизація](../../auth/index.md). Про
декоратори-фасади вищого рівня, які компілюються у форму
`@Auth({policies})` нижче, див. [Дозволи → Області дії](../../auth/permissions.md#scopes).
:::

Netron відокремлює **автентифікацію** (хто викликає?) від
**авторизації** (чи дозволено цьому абоненту виконувати цю дію?). Два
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
| `AuthenticationManager`  | Перевірити облікові дані, сформувати контекст автентифікації |
| `AuthorizationManager`   | Оцінити політики відносно контексту автентифікації          |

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

Під час запуску застосунку передайте менеджери автентифікації та авторизації до `netron.configureAuth`. У [посібнику із сесій](../../tutorial/03-auth.md#wire-the-module) пресет спільних сесій підключається до PostgreSQL, а обидва менеджери приєднуються до того, як почне працювати HTTP-слухач.

## Єдине рішення щодо виклику для всіх транспортів {#one-invocation-decision-across-transports}

HTTP і постійні транспорти Netron використовують однакове рішення щодо авторизації:
зареєстровані списки контролю доступу (ACL) сервісу, потім оголошені вимоги методу, а далі необов'язковий
`authDefaultDeny`. Відсутній менеджер автентифікації або авторизації ніколи не вимикає
явно захищений метод. Налаштуйте потрібних постачальників ідентичності та політик;
запити без достатніх повноважень відхиляються до виконання методу.

Коли встановлено `authDefaultDeny: true`, опублікованому методу потрібен ACL або явне
оголошення авторизації. Самого лише `@Public()` достатньо для відкриття доступу, але не для надання дозволу. Оголошуйте
навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації спричиняють помилку недоступності сервісу замість обходу
перевірок. HTTP-конвеєр вимагає наявності peer-логера під час конфігурації, щоб невдалі
перевірки проходили звичайним діагностичним шляхом.

Вибір сервісу відбувається до авторизації. Точна ідентичність опублікованого сервісу
використовується для обчислення ACL і політик, зокрема для пакетних HTTP-викликів. Вибір версії
ніколи не призводить до оцінювання дозволів іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу або
методу на цьому шлюзі. Перед перенаправленням Netron перевіряє фактичного вхідного абонента за цим
ACL; облікові дані висхідного рівня самого шлюзу не надають доступу
його клієнтам. Відсутні ACL відхиляють запит, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до наступних викликів
та операцій із властивостями на наявних з'єднаннях.

Висхідний сервіс все одно застосовує власні захисні механізми. Визначення містять транспортні
обмеження, а не виконувані політики авторизації, тому шлюз повинен оголосити
власну політику делегування. Довірені локальні виклики через інтерфейс зберігають свій
внутрішньопроцесний контракт. Надавайте перевагу вузьким дозволам на рівні методів та явним версіям сервісів.

## Контекст автентифікації {#auth-context}

Кожен автентифікований виклик містить контекст автентифікації з такими полями:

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

Саме з цим контекстом зіставляються політики `AuthConfig`. (`userId`, `roles`
і `permissions` є обов'язковими; `scopes` — необов'язковим.)

## `@Auth(config)` — налаштування методу {#authconfig--configuring-a-method}

`AuthConfig` (з `@omnitron-dev/titan/decorators`):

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

Така сама конфігурація також приймається вбудовано через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Оберіть один стиль для всього проєкту.

## `BuiltInPolicies` — багаторазові визначення політик {#builtinpolicies--reusable-policy-definitions}

Простір імен `BuiltInPolicies` створює визначення політик, які можна
зареєструвати в рушії політик:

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

Посилайтеся за назвою в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Назва політики дотримується конвенції, показаної в допоміжній функції
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
встановлює назву відповідно до логіки цієї функції.

## Власні політики {#custom-policies}

Політика — це об'єкт типу `PolicyDefinition`:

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
Зверніть увагу, що поля `context.args` **немає** (використовуйте `context.method?.args`), а також
у контексті **немає** хука DI — замикайте потрібні вашій політиці залежності
безпосередньо в області видимості. Усередині будь-якого сервісного методу з `@Public()` прочитати перевірені метадані автентифікації та запиту для поточного виклику можна через
`getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`.

## Журналювання аудиту, сесії, перевірки Origin та автентифікація WebSocket {#audit-sessions-origin-and-ws-auth}

Окрім рушія політик, `@omnitron-dev/titan/netron/auth` та
`@omnitron-dev/titan/netron/transport/websocket` експортують супутні
будівельні блоки безпеки:

| Експорт | Точка входу | Роль |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Структуроване журналювання аудиту auth/RPC із файловим або резидентним у пам'яті сховищем |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Серверне відстеження сесій і перевірка відкликання |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Точна перевірка `Origin` для запитів браузера з автентифікацією через cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Приймання або HTTP-only cookie, або токенів `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Автентифікація handshake під час оновлення з'єднання та повторна перевірка облікових даних WS для кожного виклику |

## Рівень класу проти рівня методу {#class-level-vs-method-level}

Працюють обидва варіанти; рівень методу перевизначає рівень класу для цього конкретного методу:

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

Використовуйте прапорці `inherit` / `override` в `AuthConfig`, щоб керувати
семантикою комбінування для тонко налаштованих випадків.

## Встановлення HTTP-повноважень перед прослуховуванням {#install-http-authority-before-listening}

Налаштуйте нативну автентифікацію та безпеку cookie перед запуском HTTP-транспорту.
Не втручайтеся у приватний конвеєр проміжного ПЗ транспорту з хука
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

HTTP-сервер встановлює ці бар'єри під час прив'язки peer, до виклику `listen`, як для
поодиноких, так і для пакетних викликів. Налаштування HTTP-безпеки після запуску
транспорту відхиляється. Звільнення початкового входу від double-submit CSRF не
звільняє його від перевірки Origin.

`httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою `/netron/authenticate`.
За замовчуванням вона має значення `'enabled'` для сумісності з наявними клієнтами. Застосунки з
власним нативним сервісом входу мають встановити значення `'disabled'`: тоді вбудований маршрут
повертає 404 без виклику постачальника облікових даних і без повернення контексту автентифікації.
Коли маршрут увімкнено, він примусово застосовує налаштовану політику Origin навіть без переданого cookie.
Список винятків RPC CSRF не звільняє цю кінцеву точку від перевірки Origin.

HTTP-транспорт Node відхиляє оголошені або потокові тіла запитів, що перевищують
`maxRequestSize`, зі статусом HTTP 413 до виклику сервісу. Відхилення не повинно виходити
за межі зворотного виклику запиту Node або завершувати роботу сервера. Роз'єднання клієнта також скасовує
очікуваний потік відповіді, зокрема й тоді, коли відповідь стає готовою вже після
закриття з'єднання.

Верифікатор облікових даних може розпізнавати непрозорий ідентифікатор сесії за базою даних; JWT
не є обов'язковим. Вимкніть кеш токенів автентифікації, якщо відкликання ролі або сесії
має впливати вже на наступний запит і немає явного протоколу
інвалідації кешу. Чутливі переходи стану мають повторно перевіряти належність сесії в межах
тієї самої транзакції, яка змінює облікові дані.

`issueTokens` та `clearTokens` публікують cookie через нативну область видимості запиту.
Ніколи не приймайте від клієнта метадані випуску токенів або `authContext`. HTTP-транспорт
відтворює повноваження з перевірених облікових даних. Сервіс, що використовує
`withAuthRLSContext`, може прочитати поточну серверну область видимості через
`getCurrentRLSAuthContext()`; анонімні виклики мають отримувати власну порожню
область видимості, а не успадковувати зовнішнього актора.

## Помилка перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний верифікатор облікових даних мають різне
значення. Повертайте звичайний результат недійсних облікових даних для токена, який
верифікатор успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, постачальника ідентичності або подібної інфраструктури перевірки.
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
cookie. Це розрізнення зберігається в поодиноких запитах, а також у послідовних
і паралельних пакетах. Це дає змогу редактору зберігати чернетку під час збою, не
надаючи повноважень на основі кешованої ідентичності браузера. Публічна відповідь приховує
базову помилку бази даних чи постачальника.

## Семантика помилок {#failure-semantics}

Механізм примусового застосування в Netron викидає звичайний `TitanError`, що містить
**код** помилки (а не підкласи `AuthError`/`PermissionError`):

| Збій                               | Викинуто                                     | Код / Статус                 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Немає облікових даних              | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Недійсний токен                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Автентифіковано, але політика заборонила | `TitanError`                           | `FORBIDDEN` / 403            |

Розрізняйте помилки за **кодом**, а не за класом — наприклад,
`err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або HTTP-статусу
401/403). Класи `AuthError` / `PermissionError` справді
існують у модулі помилок (обидва успадковують `HttpError`, який успадковує
`TitanError`), але шар автентифікації не створює їхніх екземплярів, тому
`instanceof AuthError` не спрацює для викинутої помилки автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілах методів.** Нівелює фреймворк політик.
  Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику й розходяться
  з рештою кодової бази.
- **Єдина суперобласть дії (`'admin'`).** Плоска модель областей дії руйнується
  в міру зростання. Надавайте перевагу ієрархічним областям дії (`orders:*`,
  `orders:read`, `orders:write`), щоб надавати мінімально необхідні привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає *хто* може викликати. Вона не
  вказує, *чи є вхідні дані коректними* або *чи перебуває ресурс у
  належному стані*. Поєднуйте з `@Validate` та доменними перевірками.
