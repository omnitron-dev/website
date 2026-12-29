---
sidebar_position: 1
id: "uk/titan/netron/services"
slug: "/uk/docs/titan/netron/services"
title: "Сервіси"
description: "@Service, @Public, дескриптори сервісів і піри."
locale: "uk"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Сервіси {#services}

Сервіс Netron — це клас TypeScript, який фреймворк прив'язує до іменованого версіонованого ідентифікатора на мережевому рівні.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Ідентифікатор має вигляд `name@semver`. Разом вони формують *публічну ідентичність* сервісу — те, що клієнти передають у `queryInterface`.

Версія є частиною ідентичності, а не деталлю реалізації. `users@1.0.0` і `users@2.0.0` — це **окремі сервіси**, які можуть співіснувати в одному застосунку, надавати різні сигнатури методів і викликатися клієнтами, прив'язаними до тієї чи іншої версії.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Це канонічний спосіб версіонування API. Клієнти фіксують версію, для якої вони були написані; сервери можуть запускати кілька версій паралельно, доки клієнти не оновляться.

## `@Public()` — явне відкриття доступу {#public--opt-in-exposure}

За замовчуванням методи доступні лише всередині процесу. `@Public()` позначає метод як доступний для виклику через RPC.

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

Це *навмисний* бар'єр. Багато фреймворків автоматично відкривають доступ до кожного публічного методу; Netron цього не робить. Причина: методи, які виглядають безпечно всередині процесу, можуть бути небезпечними при зовнішньому доступі (внутрішні операції, допоміжні методи, що обходять валідацію, застарілі маршрути). `@Public()` вимагає явного рішення для кожного методу.

## Дескриптори сервісів {#service-descriptors}

Коли ви реєструєте клас із `@Service`, Netron витягує *метадані сервісу* — запис, побудований на основі типів проєктування з `reflect-metadata`:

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

(Рефлексія записує *імена типів* часу виконання, а не повні схеми — наприклад, `Promise`, `String`, `Object`. Аргументи узагальнених типів стираються.)

Саме з цими метаданими звіряється `queryInterface<T>()`. Узагальнений параметр `<T>` — це ваш інтерфейс TypeScript, який передається на стороні клієнта; мережею ж передаються наведені вище метадані.

Метадані дескриптора записуються на клас декоратором `@Service` (через `reflect-metadata`) і зчитуються назад під час публікації сервісу. Локальний пір доступний через запущений екземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Спільні типізовані контракти — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Замість того щоб дублювати рядкові імена та клієнтські узагальнені типи з обох боків, визначте один спільний `ServiceDescriptor` у пакеті контрактів за допомогою `@omnitron-dev/netron-protocol` і передайте його в `@Service(...)` на сервері та в `client.service(...)` / `client.invoke(...)` у браузерних і React-клієнтах:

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

Усередині будь-якого обробника `@Public()` викликайте `getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`, щоб перевірити активні `serviceName`, `methodName`, `requestId`, `peerId`, `transport` та верифікований контекст `auth`, не вигадуючи декораторів параметрів.

Консоль Omnitron надає доступ до тих самих метаданих через сервіс оператора.

## Вибір версії сервісу {#selecting-a-service-version}

HTTP- та постійні транспорти Netron розв'язують імена однаково. Точна неверсіонована публікація, така як `orders`, має пріоритет над `orders@2.0.0`, коли викликач запитує `orders`. Якщо неверсіонованої публікації немає, некваліфікований запит вибирає найвищу коректну семантичну версію. Явний запит для `orders@1.0.0` вимагає саме цю публікацію; він ніколи не перемикається на іншу версію. Порядок реєстрації не впливає на це рішення. Видалення однієї публікації залишає інші версії доступними. Використовуйте явні версії, коли застосунок залежить від конкретного мережевого контракту.

## Піри {#peers}

Модель виконання Netron має два типи пірів:

- **`LocalPeer`** — представляє поточний процес. Володіє набором зареєстрованих сервісів. Один на `Application`.
- **`RemotePeer`** — проксі до іншого процесу. Виклики на проксі маршалізуються як RPC-пакети.

Доступ до `LocalPeer` застосунку здійснюється через `app.netron?.getLocalPeer()`. Ви рідко взаємодієте з ним напряму — фреймворк самостійно підключає сервіси від його імені.

`RemotePeer` — це представлення на стороні клієнта. `netron.connect(address)` повертає його; ви отримуєте типізований проксі через його метод `queryInterface<T>('name@version')`.

## Локальні та віддалені виклики — однаковий код {#local-vs-remote-calls--the-same-code}

Сервіс у тому самому процесі можна викликати як звичайний метод — без використання RPC:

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

Фреймворк визначає, що `users` є локальним провайдером, і спрямовує виклики напряму. Жодної серіалізації, жодного транспорту, жодного проміжного ПЗ. Той самий код при виклику ззовні процесу проходить через мережу.

Це означає, що **ви пишете сервіси однаково незалежно від того, звідки їх викликають**. Оптимізація вибору між мережею та локальним викликом є невидимою.

## Кілька сервісів в одному класі? Ні. {#multiple-services-per-class-no}

Один клас = один сервіс = один ідентифікатор. Якщо клас містить методи, які належать різним сервісам, розділіть його на два класи.

Це зроблено навмисно. Змішування непов'язаних методів в одному сервісі робить мережевий контракт менш узгодженим і ускладнює версіонування.

## Авторизація на рівні сервісу та на рівні методу {#service-level-decorators}

У версії `v0.4.43` `@Auth(...)` є **декоратором лише рівня методу** — він не компілюється на оголошенні класу, а авторизатор методів Netron ніколи не зчитує метадані `@Auth` рівня класу (або `AuthConfig.inherit` / `override`). Оголошуйте `@Auth(...)` (або `@Public({ auth: ... })`) на кожному відкритому методі `@Public()`:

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

Щоб задати правила за замовчуванням на рівні всього сервісу для кожного методу (з можливістю перевизначення для окремих методів через `methodACL.__override`), зареєструйте ACL сервісу в `AuthorizationManager` і увімкніть `authDefaultDeny: true`, щоб будь-який метод без явної політики або ACL завершувався відмовою за замовчуванням (fail-closed). Див. [Автентифікація](./authentication.md#class-level-vs-method-level).

> Опції `@RateLimit`, `@Cache` та `@Public` також діють лише на рівні методу (і зверніть увагу, що `@RateLimit` / `@Cache` з `@omnitron-dev/titan/decorators` зберігають лише метадані — див. [Проміжне ПЗ RPC](./middleware.md#per-method-policy-via-decorators)).

## Антипатерни {#anti-patterns}

- **Змінний стан сервісу.** Синглтон-сервіси є спільними для всіх викликів. Стан, збережений у `this`, є спільним станом з усіма відповідними ризиками паралельного доступу. Зберігайте у стані екземпляра сервісу лише посилання (база даних, кеш, конфігурація); стан окремого виклику має зберігатися у локальних змінних методу або в контексті з областю видимості `Request`.
- **Декорування приватних методів за допомогою `@Public`.** Приватні методи не призначені для виклику ззовні. Якщо вам потрібен публічний метод, перейменуйте його та зробіть частиною контракту.
- **Змішування ідентичностей сервісів в одному класі.** "UsersService" і "AdminService" мають бути двома окремими класами, навіть якщо вони використовують спільні допоміжні функції. Мережевий контракт визначається на рівні класу.
- **Пропуск версії.** `@Service('users')` залишає версію **порожньою** (повне ім'я — просто `users`, а не `users@1.0.0`). Це коректна ідентичність, але клієнти тоді розв'язуватимуть `'users'` без фіксації версії. Завжди вказуйте версію явно.
