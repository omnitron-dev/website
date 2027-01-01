---
sidebar_position: 1
id: "uk/titan/netron/services"
slug: "/uk/docs/titan/netron/services"
title: "Сервіси"
description: "@Service, @Public, дескриптори сервісів і піри."
locale: "uk"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Сервіси {#services}

Сервіс Netron — це клас TypeScript, який фреймворк прив’язує до іменованого версіонованого ідентифікатора в мережевому протоколі.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Ідентифікатор має формат `name@semver`. Разом вони утворюють *публічну ідентичність* сервісу — саме її клієнти передають у `queryInterface`.

Версія є частиною ідентифікатора, а не деталлю реалізації. `users@1.0.0` і `users@2.0.0` — це **різні сервіси**, які можуть співіснувати в одному застосунку, надавати різні сигнатури методів і викликатися клієнтами, прив’язаними до тієї чи іншої версії.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Це канонічний спосіб версіонування API. Клієнти фіксують версію, для якої вони написані; сервери можуть одночасно запускати кілька версій, доки клієнти не виконають міграцію.

## `@Public()` — явне відкриття доступу {#public--opt-in-exposure}

За замовчуванням методи доступні лише всередині процесу. Декоратор `@Public()` позначає метод як доступний для RPC-виклику.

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

Це *навмисний* бар’єр. Багато фреймворків автоматично відкривають кожен публічний метод; Netron цього не робить. Причина полягає в тому, що методи, які виглядають безпечними всередині процесу, можуть становити загрозу при відкритті назовні (внутрішні операції, допоміжні методи в обхід валідації, застарілі маршрути). `@Public()` вимагає явного рішення для кожного методу.

## Дескриптори сервісів {#service-descriptors}

Коли ви реєструєте клас `@Service`, Netron витягує *метадані сервісу* — запис, сформований із типів часу проєктування `reflect-metadata`:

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

(Рефлексія фіксує *імена типів* часу виконання, а не повні схеми — наприклад, `Promise`, `String`, `Object`. Узагальнені аргументи типів стираються.)

Саме за цими метаданими `queryInterface<T>()` виконує зіставлення. Узагальнений параметр `<T>` — це ваш інтерфейс TypeScript, який передається на стороні клієнта; протоколом передаються наведені вище метадані.

Метадані дескриптора записуються на клас декоратором `@Service` (через `reflect-metadata`) і зчитуються під час публікації сервісу. Локальний пір доступний через запущений екземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Спільні типізовані контракти — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Замість того щоб дублювати рядкові імена та клієнтські узагальнені типи з обох боків, визначте один спільний `ServiceDescriptor` у пакеті контрактів за допомогою `@omnitron-dev/netron-protocol` і передайте його в `@Service(...)` на сервері та в `client.service(...)` / `client.invoke(...)` у браузерних та React-клієнтах:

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

Усередині будь-якого обробника `@Public()` викличте `getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`, щоб отримати поточні `serviceName`, `methodName`, `requestId`, `peerId`, `transport` і перевірений контекст `auth` без необхідності створювати декоратори параметрів.

Консоль Omnitron розкриває ці самі метадані через операторський сервіс.

## Вибір версії сервісу {#selecting-a-service-version}

HTTP-транспорти та постійні транспорти Netron розв’язують імена однаково. Точна неверсіонована публікація, як-от `orders`, має пріоритет над `orders@2.0.0`, коли викликач запитує `orders`. Якщо неверсіонованої публікації немає, запит без зазначення версії обирає найвищу коректну семантичну версію. Явний запит `orders@1.0.0` вимагає саме цієї публікації; він ніколи не перемикається на іншу версію. Порядок реєстрації не впливає на це рішення. Видалення однієї публікації залишає інші версії доступними. Використовуйте явні версії, коли застосунок залежить від конкретного мережевого контракту.

## Піри {#peers}

Модель часу виконання Netron має два типи пірів:

- **`LocalPeer`** — представляє поточний процес. Володіє набором зареєстрованих сервісів. Один на кожен `Application`.
- **`RemotePeer`** — проксі до іншого процесу. Виклики на проксі маршаляться як RPC-пакети.

Екземпляр `LocalPeer` застосунку доступний через `app.netron?.getLocalPeer()`. Ви рідко взаємодієте з ним напряму — фреймворк сам зв’язує сервіси від його імені.

`RemotePeer` — це представлення на стороні клієнта. Його повертає `netron.connect(address)`; типізований проксі ви отримуєте через його метод `queryInterface<T>('name@version')`.

## Локальні та віддалені виклики — один і той самий код {#local-vs-remote-calls--the-same-code}

Сервіс у тому самому процесі можна викликати як звичайний метод — без жодного RPC:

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

Фреймворк виявляє, що `users` є локальним провайдером, і спрямовує виклики напряму. Без серіалізації, без транспорту, без проміжного ПЗ. Той самий код із-за меж процесу проходить через мережу.

Це означає, що **ви пишете сервіси однаково незалежно від того, звідки їх викликають**. Оптимізація між мережевим і локальним викликом залишається прозорою.

## Кілька сервісів в одному класі? Ні. {#multiple-services-per-class-no}

Один клас = один сервіс = один ідентифікатор. Якщо клас містить методи, що належать різним сервісам, розділіть його на два класи.

Це зроблено навмисно. Об’єднання непов’язаних методів в одному сервісі робить мережевий контракт менш цілісним і ускладнює версіонування.

## Авторизація на рівні сервісу та на рівні методу {#service-level-decorators}

`@Service` виявляє поля екземпляра з `@Public()` із метаданих прототипу (`netron:public-fields`) без створення екземпляра класу під час імпорту, а підкласи успадковують і можуть перевизначати метадані полів без мутації батьківського класу. Базові мережеві задачі Netron (`CORE_TASK_*`) реєструються з явними мережевими іменами (`TaskManager.addTask(fn, wireName)`), тому мініфікація ніколи не порушує маршрутизацію.

`@Auth(...)` у версії `v0.4.46` є **лише декоратором рівня методу** — він не компілюється на оголошенні класу, а авторизатор методів Netron ніколи не зчитує метадані `@Auth` рівня класу (або `AuthConfig.inherit` / `override`). Оголошуйте `@Auth(...)` (або `@Public({ auth: ... })`) для кожного відкритого методу з `@Public()`:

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

Щоб задати спільні правила за замовчуванням на рівні всього сервісу для кожного методу (з можливістю перевизначення для окремих методів через `methodACL.__override`), зареєструйте ACL сервісу в `AuthorizationManager` і увімкніть `authDefaultDeny: true`, щоб будь-який метод без явної політики або ACL завершувався відмовою. Див. [Автентифікація](./authentication.md#class-level-vs-method-level).

> Декоратори `@RateLimit`, `@Cache` та параметри `@Public` також діють лише на рівні методів (і зверніть увагу, що `@RateLimit` / `@Cache` з `@omnitron-dev/titan/decorators` зберігають лише метадані — див. [Проміжне ПЗ RPC](./middleware.md#per-method-policy-via-decorators)).

## Антипатерни {#anti-patterns}

- **Змінний стан сервісу.** Синглтон-сервіси використовуються спільно між викликами. Стан, збережений у `this`, є спільним станом з усіма відповідними ризиками паралельного виконання. Обмежуйте стан екземпляра сервісу посиланнями (база даних, кеш, конфігурація); стан окремого виклику має зберігатися в локальних змінних методу або в контексті з областю дії `Request`.
- **Декорування приватних методів за допомогою `@Public`.** Приватні методи не призначені для виклику ззовні. Якщо вам потрібен публічний метод, перейменуйте його та зробіть частиною контракту.
- **Змішування ідентичностей сервісів в одному класі.** "UsersService" і "AdminService" мають бути двома окремими класами, навіть якщо вони використовують спільні допоміжні функції. Мережевий контракт визначається на рівні класу.
- **Пропуск версії.** `@Service('users')` залишає версію **порожньою** (повне ім’я — просто `users`, а не `users@1.0.0`). Це коректна ідентифікація, але тоді клієнти розв’язують `'users'` без прив’язки до версії. Завжди вказуйте версію явно.
