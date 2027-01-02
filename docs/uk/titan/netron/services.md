---
sidebar_position: 1
id: "uk/titan/netron/services"
slug: "/uk/docs/titan/netron/services"
title: "Сервіси"
description: "@Service, @Public, дескриптори сервісів і піри."
locale: "uk"
canonicalId: "titan/netron/services"
canonicalSha256: "2b81a2e652698acb"
---

# Сервіси {#services}

Сервіс Netron — це клас TypeScript, який фреймворк прив'язує до
іменованого версіонованого ідентифікатора на мережевому рівні.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Ідентифікатор має вигляд `name@semver`. Разом вони утворюють
*публічну ідентичність* сервісу — саме її клієнти передають у `queryInterface`.

Версія є частиною ідентичності, а не деталлю реалізації.
`users@1.0.0` та `users@2.0.0` — це **різні сервіси**, які можуть
співіснувати в одному застосунку, надавати різні сигнатури методів і
викликатися клієнтами, прив'язаними до тієї чи іншої версії.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Вимога токена класу для автоматичної публікації:** `ServiceExposer` перевіряє
> `container.has(serviceClass)` під час прив'язки класів `@Service` до `LocalPeer`.
> Реєструйте кожен `@Service`-клас, що публікується автоматично, під власним токеном класу
> (наприклад, `providers: [UsersServiceV1]`) — якщо його зареєстровано **лише** під
> символьним токеном (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), автоматична
> публікація його пропустить. Якщо вам також потрібен символьний токен, створіть для нього псевдонім через
> `useExisting: UsersServiceV1`.

Це канонічний спосіб версіонування API. Клієнти фіксують версію,
для якої вони написані; сервери можуть одночасно запускати кілька версій,
поки клієнти не виконають міграцію.

## `@Public()` — явна публікація {#public--opt-in-exposure}

Усталено методи є приватними для процесу. `@Public()` позначає метод
як доступний для виклику через RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Це *навмисний* бар'єр. Багато фреймворків автоматично відкривають кожен
публічний метод; Netron цього не робить. Причина: методи,
які цілком безпечні всередині процесу, можуть бути небезпечними при відкритті назовні
(виключно внутрішні операції, допоміжні методи, що обходять валідацію,
застарілі маршрути). `@Public()` вимагає явного рішення для кожного
методу.

## Дескриптори сервісів {#service-descriptors}

Коли ви реєструєте клас `@Service`, Netron витягує *метадані
сервісу* — запис, побудований на основі типів проєктування з `reflect-metadata`:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Рефлексія фіксує *назви типів* під час виконання, а не повні схеми — наприклад,
`Promise`, `String`, `Object`. Узагальнені аргументи типів стираються.)

Саме з цими метаданими узгоджується `queryInterface<T>()`.
Узагальнений параметр `<T>` — це ваш інтерфейс TypeScript, який передається на боці клієнта;
мережею передаються наведені вище метадані.

Метадані дескриптора записуються на клас декоратором `@Service`
(через `reflect-metadata`) і зчитуються під час публікації
сервісу. Локальний пір доступний через запущений екземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Спільні типізовані контракти — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Замість повторювати рядкові імена та клієнтські дженеріки з обох боків, визначте
один спільний `ServiceDescriptor` у пакеті контрактів за допомогою
`@omnitron-dev/netron-protocol` і передайте його в `@Service(...)` на сервері
та в `client.service(...)` / `client.invoke(...)` у браузерних і React-клієнтах:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Усередині будь-якого обробника `@Public()` викличте `getCurrentInvocationContext()` з
`@omnitron-dev/titan/netron`, щоб перевірити поточні `serviceName`, `methodName`,
`requestId`, `peerId`, `transport` і верифікований контекст `auth`, не
вигадуючи декораторів параметрів.

Консоль Omnitron надає ті самі метадані через операторський
сервіс.

## Вибір версії сервісу {#selecting-a-service-version}

HTTP і постійні транспорти Netron розв'язують імена однаково. Точна
неверсіонована публікація, наприклад `orders`, має пріоритет над `orders@2.0.0`,
коли сторона виклику запитує `orders`. Якщо неверсіонованої публікації немає,
некваліфікований запит вибирає найвищу дійсну семантичну версію. Явний
запит на `orders@1.0.0` вимагає саме цю публікацію; він ніколи не переходить
на іншу версію. Порядок реєстрації не змінює цього рішення.
Видалення однієї публікації залишає інші версії доступними. Використовуйте явні
версії, коли застосунок залежить від конкретного мережевого контракту.

## Піри {#peers}

Модель виконання Netron має два типи пірів:

- **`LocalPeer`** — представляє поточний процес. Володіє набором
  зареєстрованих сервісів. Один на `Application`.
- **`RemotePeer`** — проксі до іншого процесу. Виклики на проксі
  маршаляться як RPC-пакети.

Доступ до `LocalPeer` застосунку можна отримати через
`app.netron?.getLocalPeer()`. Ви рідко взаємодієте з ним напряму —
фреймворк підключає сервіси від його імені.

`RemotePeer` — це клієнтське представлення. `netron.connect(address)`
повертає його; типізований проксі ви отримуєте через його метод
`queryInterface<T>('name@version')`.

## Локальні та віддалені виклики — один і той самий код {#local-vs-remote-calls--the-same-code}

Сервіс у тому самому процесі можна викликати як звичайний метод —
без залучення RPC:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Фреймворк визначає, що `users` є локальним провайдером, і спрямовує
виклики напряму. Жодної серіалізації, транспорту чи middleware. Той
самий код ззовні процесу проходить через мережу.

Це означає, що **ви пишете сервіси однаково незалежно від того, звідки їх
викликають**. Оптимізація між мережевим і локальним викликом є непомітною.

## Кілька сервісів в одному класі? Ні. {#multiple-services-per-class-no}

Один клас = один сервіс = один ідентифікатор. Якщо клас містить методи, що
належать до різних сервісів, розділіть його на два класи.

Це зроблено навмисно. Об'єднання непов'язаних методів в один сервіс робить
мережевий контракт менш цілісним і ускладнює версіонування.

## Авторизація на рівні сервісу та на рівні методу {#service-level-decorators}

`@Service` знаходить поля екземпляра з `@Public()` у метаданих прототипу
(`netron:public-fields`) без інстанціювання класу під час імпорту, а
підкласи успадковують і можуть перевизначати метадані полів без мутації батьківського
класу. Базові мережеві завдання Netron (`CORE_TASK_*`) реєструються з явними мережевими
іменами (`TaskManager.addTask(fn, wireName)`), тому мініфікація ніколи не ламає маршрутизацію.

У `v0.4.48` `@Auth(...)` є **декоратором виключно рівня методу** — він не
компілюється на оголошенні класу, і авторизатор методів Netron ніколи не зчитує
метадані `@Auth` рівня класу (або `AuthConfig.inherit` / `override`). Оголошуйте
`@Auth(...)` (або `@Public({ auth: ... })`) на кожному відкритому методі `@Public()`:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Для спільних правил за замовчуванням на рівні всього сервісу для кожного методу (з необов'язковими
перевизначеннями на рівні методу через `methodACL.__override`), зареєструйте ACL сервісу в
`AuthorizationManager` і ввімкніть `authDefaultDeny: true`, щоб будь-який метод без
явної політики або ACL відмовляв у доступі за замовчуванням. Див.
[Автентифікація](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` і параметри `@Public` також діють лише на рівні методу
> (і зверніть увагу, що `@RateLimit` / `@Cache` з `@omnitron-dev/titan/decorators`
> лише зберігають метадані — див. [RPC Middleware](./middleware.md#per-method-policy-via-decorators)).

## Антипатерни {#anti-patterns}

- **Змінний стан сервісу.** Синглтон-сервіси є спільними для всіх
  викликів. Стан, збережений у `this`, є спільним станом з усіма
  ризиками конкурентного доступу, які з цього випливають. Зберігайте у стані екземпляра сервісу лише
  посилання (база даних, кеш, конфігурація); стан окремого виклику належить
  локальним змінним методу або контексту з областю видимості `Request`.
- **Декорування приватних методів за допомогою `@Public`.** Приватні методи не
  призначені для виклику ззовні. Якщо вам потрібен публічний метод,
  перейменуйте його та зробіть частиною контракту.
- **Змішування ідентичностей сервісів в одному класі.** "UsersService" та
  "AdminService" мають бути двома окремими класами, навіть якщо вони використовують спільні допоміжні функції.
  Мережевий контракт визначається для кожного класу окремо.
- **Пропуск версії.** `@Service('users')` залишає версію
  **порожньою** (повне ім'я стає просто `users`, а не `users@1.0.0`).
  Це коректна ідентичність, але тоді клієнти розв'язують `'users'` без
  фіксації версії. Завжди вказуйте версію явно.
