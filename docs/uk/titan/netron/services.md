---
sidebar_position: 1
id: "uk/titan/netron/services"
slug: "/uk/docs/titan/netron/services"
title: "Сервіси"
description: "@Service, @Public, дескриптори сервісів і піри."
locale: "uk"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Сервіси {#services}

Сервіс Netron — це клас TypeScript, який фреймворк прив'язує до іменованого версіонованого ідентифікатора в мережевому обміні.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Ідентифікатор має вигляд `name@semver`. Разом вони утворюють *публічну ідентичність* сервісу — саме її клієнти передають у `queryInterface`.

Версія є частиною ідентичності, а не деталлю реалізації. `users@1.0.0` і `users@2.0.0` — це **окремі сервіси**, які можуть співіснувати в одному застосунку, надавати різні сигнатури методів і викликатися клієнтами, що прив'язуються до тієї чи іншої версії.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Це канонічний спосіб версіонування API. Клієнти фіксують версію, для якої вони були написані; сервери можуть запускати кілька версій паралельно, доки клієнти не мігрують.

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

Це *навмисний* бар'єр. Багато фреймворків автоматично відкривають кожен публічний метод; Netron так не робить. Причина: методи, які виглядають безпечними всередині процесу, можуть бути небезпечними при відкритті назовні (суто внутрішні операції, допоміжні методи, що обходять валідацію, застарілі маршрути). `@Public()` вимагає явного рішення для кожного методу.

## Дескриптори сервісів {#service-descriptors}

Коли ви реєструєте клас `@Service`, Netron витягує *метадані сервісу* — запис, сформований на основі типів дизайну `reflect-metadata`:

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

(Рефлексія записує *імена типів* часу виконання, а не повні схеми — наприклад, `Promise`, `String`, `Object`. Узагальнені аргументи типів стираються.)

Саме з цими метаданими виконує зіставлення `queryInterface<T>()`. Узагальнений параметр `<T>` — це ваш інтерфейс TypeScript, який передається на боці клієнта; через мережу ж передаються наведені вище метадані.

Метадані дескриптора записуються на клас декоратором `@Service` (через `reflect-metadata`) і зчитуються назад під час експозиції сервісу. Локальний пір доступний через запущений екземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Спільні типізовані контракти — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Замість того щоб повторювати рядкові імена та клієнтські узагальнені типи з обох боків, визначте один спільний `ServiceDescriptor` у пакеті контрактів за допомогою `@omnitron-dev/netron-protocol` і передавайте його в `@Service(...)` на сервері та в `client.service(...)` / `client.invoke(...)` у браузерних і React-клієнтах:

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

Усередині будь-якого обробника `@Public()` викличте `getCurrentInvocationContext()` з `@omnitron-dev/titan/netron`, щоб перевірити поточні `serviceName`, `methodName`, `requestId`, `peerId`, `transport` і верифікований контекст `auth`, не вигадуючи декораторів параметрів.

Консоль Omnitron надає доступ до цих самих метаданих через сервіс оператора.

## Вибір версії сервісу {#selecting-a-service-version}

HTTP та постійні транспорти Netron розв'язують імена однаково. Точна неверсіонована публікація, як-от `orders`, має пріоритет над `orders@2.0.0`, коли викликач запитує `orders`. Якщо неверсіонованої публікації немає, некваліфікований запит вибирає найвищу дійсну семантичну версію. Явний запит до `orders@1.0.0` вимагає саме цієї публікації й ніколи не перемикається на іншу версію. Порядок реєстрації не впливає на це рішення. Видалення однієї публікації залишає інші версії доступними. Використовуйте явні версії, коли застосунок залежить від конкретного мережевого контракту.

## Піри {#peers}

Модель часу виконання Netron має два типи пірів:

- **`LocalPeer`** — представляє поточний процес. Володіє набором зареєстрованих сервісів. Один на кожен `Application`.
- **`RemotePeer`** — проксі до іншого процесу. Виклики на цьому проксі серіалізуються як RPC-пакети.

`LocalPeer` застосунку доступний через `app.netron?.getLocalPeer()`. Ви рідко взаємодієте з ним безпосередньо — фреймворк сам підключає сервіси від його імені.

`RemotePeer` — це представлення на боці клієнта. Його повертає `netron.connect(address)`; типізований проксі ви отримуєте через його метод `queryInterface<T>('name@version')`.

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

Фреймворк визначає, що `users` є локальним провайдером, і маршрутизує виклики напряму. Жодної серіалізації, жодного транспорту, жодного middleware. Той самий код при виклику ззовні процесу проходить через мережу.

Це означає, що **ви пишете сервіси однаково незалежно від того, звідки їх викликають**. Оптимізація між мережевим і локальним викликом є прозорою.

## Кілька сервісів в одному класі? Ні. {#multiple-services-per-class-no}

Один клас = один сервіс = один ідентифікатор. Якщо клас містить методи, які належать різним сервісам, розділіть його на два класи.

Це зроблено навмисно. Змішування непов'язаних методів в одному сервісі робить мережевий контракт менш цілісним і ускладнює версіонування.

## Декоратори рівня сервісу {#service-level-decorators}

Окрім декораторів рівня методу, ви можете застосовувати `@Auth` на рівні **класу** — тоді він охоплює кожен метод `@Public` у класі:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

Декоратор `@Auth` рівня методу **перевизначає** конфігурацію рівня класу для цього методу (використовуйте прапорці `inherit` / `override` в `AuthConfig` для точнішого керування). Щоб дозволити анонімний доступ до одного методу, оголосіть `@Auth({ allowAnonymous: true })`.

> `@Auth` — єдиний декоратор, який таким чином поєднується на рівні класу. `@RateLimit`, `@Cache` та інші параметри `@Public` працюють лише на рівні методу.

## Антипатерни {#anti-patterns}

- **Змінний стан сервісу.** Синглтон-сервіси використовуються спільно між викликами. Стан, збережений у `this`, є спільним станом з усіма відповідними ризиками конкурентного доступу. Зберігайте в екземплярі сервісу лише посилання (базу даних, кеш, конфігурацію); стан конкретного виклику має зберігатися в локальних змінних методу або в контексті з областю видимості `Request`.
- **Декорування приватних методів за допомогою `@Public`.** Приватні методи не призначені для виклику ззовні. Якщо вам потрібен публічний метод, перейменуйте його та зробіть частиною контракту.
- **Змішування ідентичностей сервісів в одному класі.** `UsersService` та `AdminService` мають бути двома окремими класами, навіть якщо вони використовують спільні допоміжні функції. Мережевий контракт визначається на рівні класу.
- **Пропуск версії.** `@Service('users')` залишає версію **порожньою** (повне ім'я — просто `users`, а не `users@1.0.0`). Це допустима ідентичність, але тоді клієнти розв'язуватимуть `'users'` без прив'язки до версії. Завжди вказуйте версію явно.
