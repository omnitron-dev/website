---
sidebar_position: 4
id: "uk/titan/netron/authentication"
slug: "/uk/docs/titan/netron/authentication"
title: "Автентифікація"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies та AuthConfig."
locale: "uk"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Автентифікація {#authentication}

:::info
Ця сторінка є довідником рівня Netron для `AuthConfig`,
PolicyEngine та бібліотеки `BuiltInPolicies`. Щоб ознайомитися з
наскрізною моделлю авторизації (граматика дозволів, індивідуальні
перевизначення для користувачів, міст RLS, аудит), почніть із розділу
[Автентифікація та авторизація](../../auth/index.md). Щодо
високорівневих фасадних декораторів, які компілюються у наведену нижче
форму `@Auth({policies})`, дивіться [Дозволи →
Області видимості](../../auth/permissions.md#scopes).
:::

Netron розділяє **автентифікацію** (хто здійснює виклик?) та
**авторизацію** (чи дозволено цьому ініціатору виклику виконувати цю дію?). Два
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

| Менеджер                 | Завдання                                                       |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Перевірка облікових даних, формування контексту автентифікації |
| `AuthorizationManager`   | Оцінювання політик відносно контексту автентифікації           |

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

Під час запуску застосунку передайте менеджери автентифікації та авторизації в `netron.configureAuth`. [Посібник із сесій](../../tutorial/03-auth.md#wire-the-module) підключає пресет спільної сесії до PostgreSQL та прикріплює обидва менеджери до запуску HTTP-слухача.

## Єдине рішення щодо виклику для всіх транспортів {#one-invocation-decision-across-transports}

HTTP та постійні транспорти Netron використовують те саме рішення щодо авторизації:
зареєстровані ACL сервісу, далі оголошені вимоги методу, а потім опційний
`authDefaultDeny`. Відсутність менеджера автентифікації або авторизації ніколи не вимикає
явно захищений метод. Налаштуйте необхідні провайдери ідентичності та політик;
запити без достатніх повноважень відхиляються до виконання методу.

За `authDefaultDeny: true` опублікований метод потребує ACL або явного
оголошення авторизації. Голий декоратор `@Public()` означає відкритість, а не дозвіл. Оголошуйте
навмисний анонімний доступ явно. Недоступний екземпляр сервісу або відсутні
метадані авторизації призводять до помилки недоступності сервісу, а не до обходу
перевірок. HTTP-конвеєр вимагає наявності peer-логера під час конфігурації, щоб невдалі
перевірки проходили звичайним шляхом діагностики.

Вибір сервісу відбувається до авторизації. Для оцінювання ACL та політик
використовується точна ідентичність опублікованого сервісу, зокрема й у пакетних HTTP-викликах.
Вибір версії ніколи не призводить до оцінювання дозволів іншої версії.

## Перенаправлення через шлюз {#forwarding-through-a-gateway}

Публікація віддаленого `Interface` на іншій кінцевій точці Netron створює межу
делегування. Зареєструйте ACL у `AuthorizationManager` для перенаправленого сервісу чи
методу на цьому шлюзі. Netron перевіряє фактичного вхідного ініціатора виклику за цим
ACL перед перенаправленням; вихідні облікові дані самого шлюзу не надають доступу
його клієнтам. За відсутності ACL запит відхиляється, включно з анонімними запитами
та винятками HTTP-автентифікації. Відкликання ACL застосовується до наступних викликів
та операцій із властивостями на наявних з'єднаннях.

Вищестоящий сервіс усе одно застосовує власні захисні механізми. Визначення містять транспортні
обмеження, а не виконувані політики авторизації, тому шлюз повинен оголошувати
власну політику делегування. Довірені локальні виклики через інтерфейс зберігають свій
внутрішньопроцесний контракт. Надавайте перевагу вузьким дозволам на рівні методів і явним версіям сервісів.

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

Саме з цими даними зіставляються політики `AuthConfig`. (`userId`, `roles`
та `permissions` є обов'язковими; `scopes` є опційним.)

## `@Auth(config)` — налаштування методу {#authconfig--configuring-a-method}

`AuthConfig` (із `@omnitron-dev/titan/decorators`):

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

Таку саму конфігурацію можна передати вбудовано через `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Оберіть один стиль на проєкт.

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
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Посилайтеся на них за іменем в `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Ім'я політики відповідає конвенції, показаній у хелпері
(`role:admin`, `role:any:admin,support` тощо) — реєстрація
встановлює ім'я на основі логіки хелпера.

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

Контекст, що передається до `evaluate`, є `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Зверніть увагу: властивість `context.args` **відсутня** (використовуйте `context.method?.args`), і
в контексті **немає** DI-хука — замикайте залежності, які потрібні
вашій політиці. Точні типи знаходяться у `netron/auth/policy-engine.ts`
та `netron/auth/types.ts`.

## Рівень класу проти рівня методу {#class-level-vs-method-level}

Працюють обидва варіанти; рівень методу перевизначає рівень класу для цього методу:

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

Використовуйте прапорці `inherit` / `override` в `AuthConfig` для керування
семантикою комбінування в тонких випадках.

## Налаштування HTTP-повноважень до початку прослуховування {#install-http-authority-before-listening}

Налаштуйте нативну автентифікацію та безпеку cookie до запуску HTTP-транспорту.
Не втручайтеся у приватний конвеєр проміжного програмного забезпечення транспорту з хука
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

HTTP-сервер встановлює ці перевірки під час прив'язування peer, до `listen`, як для
одиночних, так і для пакетних викликів. Спроба налаштувати HTTP-безпеку після запуску транспорту
відхиляється. Звільнення початкового входу від double-submit CSRF не
звільняє його від перевірки Origin.

`httpSecurity.authenticateEndpoint` керує вбудованою кінцевою точкою `/netron/authenticate`.
За замовчуванням вона має значення `'enabled'` для наявних клієнтів. Застосунки з
власним нативним сервісом входу повинні встановити `'disabled'`: тоді вбудований маршрут
повертає 404 без виконання провайдера облікових даних та без повернення контексту автентифікації.
Коли маршрут увімкнено, він застосовує налаштовану політику Origin навіть тоді, коли cookie не надсилається.
Список винятків RPC CSRF не звільняє цю кінцеву точку від валідації Origin.

Транспорт Node HTTP відхиляє оголошені або потокові тіла запитів, що перевищують
`maxRequestSize`, зі статусом HTTP 413 до виклику сервісу. Відхилення не повинно виходити за межі
колбеку запиту Node або завершувати роботу сервера. Відключення клієнта також скасовує
очікуваний потік відповіді, зокрема й тоді, коли відповідь стає готовою вже після
закриття з'єднання.

Верифікатор облікових даних може розв'язувати непрозору сесію через базу даних; JWT
не є обов'язковим. Вимкніть кеш токенів автентифікації, якщо відкликання ролі або сесії
має впливати вже на наступний запит і немає явного протоколу інвалідації кешу.
Чутливі переходи стану мають повторно перевіряти належність сесії в межах
тієї самої транзакції, яка змінює облікові дані.

`issueTokens` та `clearTokens` публікують cookie через нативну область видимості запиту.
Ніколи не приймайте метадані випуску токенів або `authContext` від клієнта. HTTP-транспорт
відтворює повноваження з перевірених облікових даних. Сервіс, що використовує
`withAuthRLSContext`, може зчитувати поточну серверну область видимості через
`getCurrentRLSAuthContext()`; анонімні виклики повинні отримувати власну порожню
область видимості, а не успадковувати зовнішнього актора.

## Помилка перевірки проти збою сервісу {#verification-failure-versus-service-failure}

Відхилені облікові дані та недоступний верифікатор облікових даних мають різне
значення. Повертайте звичайний результат недійсних облікових даних для токена, який
верифікатор успішно перевірив і відхилив. Викидайте `AuthenticationUnavailableError`
у разі збою бази даних, провайдера ідентичності або еквівалентної інфраструктури перевірки.
Таймаут нативної автентифікації використовує такий самий результат недоступності.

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
`authentication_unavailable`; він не виконує анонімний обробник і не очищає
cookie. Це розрізнення зберігається як в одиночних запитах, так і в послідовних
і паралельних пакетах. Це дає редактору змогу зберегти чернетку під час збою, не
надаючи повноважень із кешованої ідентичності браузера. Публічна відповідь приховує
внутрішню помилку бази даних або провайдера.

## Семантика відмов {#failure-semantics}

Шлях примусового виконання правил у Netron викидає звичайний `TitanError` із
**кодом** помилки (а не підкласи `AuthError`/`PermissionError`):

| Збій                                     | Викидається  | Код / Статус         |
| ---------------------------------------- | ------------ | -------------------- |
| Немає облікових даних                    | `TitanError` | `UNAUTHORIZED` / 401 |
| Недійсний токен                          | `TitanError` | `UNAUTHORIZED` / 401 |
| Автентифіковано, але політика заборонила | `TitanError` | `FORBIDDEN` / 403    |

Розрізняйте помилки за **кодом** — наприклад,
`err.code === ErrorCode.UNAUTHORIZED` проти `ErrorCode.FORBIDDEN` (або за
HTTP-статусом 401/403). Класи `AuthError` / `PermissionError` справді
існують у модулі помилок (обидва розширюють `HttpError`, який розширює
`TitanError`), але шар автентифікації не створює їхні екземпляри, тож
`instanceof AuthError` не спрацює для викинутої помилки автентифікації.

## Антипатерни {#anti-patterns}

- **Перевірки автентифікації в тілах методів.** Нівелює фреймворк політик.
  Використовуйте `@Auth(...)`. Вбудовані перевірки дублюють політику та розходяться
  з рештою кодової бази.
- **Єдина супер-область видимості (`'admin'`).** Плоска модель областей видимості
  руйнується під час зростання проєкту. Надавайте перевагу ієрархічним областям (`orders:*`,
  `orders:read`, `orders:write`), щоб надавати мінімально необхідні привілеї.
- **Автентифікація як єдина перевірка.** Автентифікація визначає, *хто* може викликати метод.
  Вона не перевіряє, *чи коректні вхідні дані* або *чи перебуває ресурс у
  належному стані*. Поєднуйте її з `@Validate` та доменними перевірками.
