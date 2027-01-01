---
sidebar_position: 3
id: "uk/titan/concepts/mental-model"
slug: "/uk/docs/titan/concepts/mental-model"
title: "Ментальна модель"
description: "Як уявляти роботу запущеного застосунку Titan."
locale: "uk"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "8017e2ef1b5f0742"
---

# Ментальна модель {#mental-model}

Картина роботи запущеного застосунку Titan з трьох точок зору:

## Погляд 1 — Ззовні процесу {#viewpoint-1--from-outside-the-process}

Сервіс Titan, якщо дивитися на нього з боку мережі, — це **набір
іменованих методів за версіонованим ідентифікатором**. Ідентифікатор
має вигляд `name@semver`, методами є все, що позначено декоратором
`@Public`, а мережевим форматом виступає Netron — транспорт ви
обираєте самі.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Клієнту байдуже, який DI-контейнер створив екземпляр сервісу, який
модуль його оголосив або яка фаза життєвого циклу зараз виконується.
Йому важливий лише мережевий контракт. **Мережевим контрактом є
TypeScript-інтерфейс.**

## Погляд 2 — Зсередини методу сервісу {#viewpoint-2--from-inside-a-service-method}

Усередині тіла методу ваш сервіс — це звичайний клас TypeScript:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Що *не* видно з тіла методу, але насправді відбувається:

- Контейнер створив екземпляр цього об'єкта рівно один раз (область
  видимості за замовчуванням: Singleton) і повторно використовує його
  для кожного виклику.
- `this.logger` надходить із `LoggerModule` (і може бути обмежений
  областю видимості за допомогою `logger.child({ service: 'orders' })`
  або `@Logger('orders')`).
- Оскільки `@Contract(OrdersContract)` розташований над `@Service`,
  Netron валідує аргумент `id` за схемою `IdSchema` *до* виконання тіла
  методу (викидаючи `TitanError` `400 INVALID_ARGUMENT` у разі
  невідповідності; для `@Validate` або валідації `output` із
  `422 ValidationError` обгорніть сервіс за допомогою
  `ValidationMiddleware`).
- Якщо ви підключите `@omnitron-dev/titan/tracing` у своєму вхідному
  middleware (`extractTraceparent` + `withTrace`), `currentTrace()`
  залишатиметься прив'язаним у межах асинхронного контексту (зверніть
  увагу, що Netron у версії `v0.4.46` не передає автоматично заголовки
  `traceparent` — налаштовуйте вихідні заголовки явно через
  `formatTraceparent`).
- Поведінка помилок у мережі залежить від транспорту:
  - `TitanError` (включно з підкласами на кшталт `NetronError`,
    `HttpError`, `ValidationError`) передається без змін разом зі
    своїми `code`, `httpStatus`, `message` та `details` через усі
    транспорти.
  - Звичайні `Error` / `TypeError`, викинуті через **HTTP**, проходять
    через `toTitanError` і повертаються як `500 INTERNAL_ERROR`. Через
    **бінарні транспорти** (WebSocket, TCP, Unix) серіалізатор msgpack
    кодує стандартні підкласи `Error` через ext `126`, зберігаючи
    ідентичність класу та повідомлення, але за замовчуванням видаляючи
    трасування стека (див. [Серіалізація](../netron/serialization.md)).

  Це важливо враховувати при формуванні тексту повідомлення: у бінарних
  транспортах **повідомлення передається дослівно**, тож
  `throw new Error(\`bad password for ${user}\`)` надішле цей рядок
  клієнту. Для очікуваних збоїв викидайте `TitanError` із продуманим
  клієнтським повідомленням, а конфіденційні деталі логуйте окремо.

Ви пишете метод так, ніби всього цього немає. Фреймворк підключає це
самостійно.

## Погляд 3 — З перспективи життєвого циклу {#viewpoint-3--from-the-lifecycles-perspective}

Скінченний автомат життєвого циклу бачить застосунок як **топологічно
впорядкований набір провайдерів**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Фреймворк гарантує:

- `onInit` провайдера викликається лише після того, як завершиться
  `onInit` кожної з його залежностей.
- Провайдери завершують роботу (`onDestroy` / `dispose` / `@PreDestroy`)
  перед тим, як модулі, яким вони належать, виконають `onStop` /
  `onDestroy` у зворотному порядку залежностей модулів.
- Помилка під час негайного (eager) `onInit` відхиляє
  `Application.create()`; помилка під час `onStart` модуля відкочує вже
  запущені модулі через `onStop` і звільняє контейнер.
- Помилка під час `onStop` / `onDestroy` (без тайм-ауту) записується в
  журнал, а очищення продовжується для решти модулів і провайдерів.

Це та сама гарантія, яку надають сучасні DI-фреймворки (Spring, Guice,
Dagger). Реалізація станів життєвого циклу доступна у
[вихідному репозиторії](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts).
Цей вихідний файл не є підтримуваним імпортом пакета; використовуйте
публічні [API застосунку та життєвого циклу](../../reference/api-index.mdx).

## Три речі, які варто засвоїти {#three-things-to-internalise}

### 1. Контейнер — це весь світ {#1-the-container-is-the-world}

Коли ви запитуєте себе «звідки береться X?», відповідь — «контейнер
розв'язав його з провайдера, оголошеного в якомусь модулі». Завжди.
Глобальних змінних немає. Немає синглтонів, збережених на `Object` або
імпортованих із файла `state.ts`. Якщо ви ловите себе на бажанні
звернутися до стану на рівні модуля, ви виходите за межі моделі Titan.

### 2. Методи — це просто методи {#2-methods-are-just-methods}

Метод `@Public` нічим не відрізняється від приватного методу, окрім
того, що Netron може спрямовувати до нього виклики. Ви можете викликати
`this.findById(...)` зсередини того самого класу — це звичайний виклик
методу. Ви можете викликати `other.findById(...)` з іншого сервісу в
тому самому процесі — це звичайний виклик методу. Лише коли виклик
перетинає межу мережі, в роботу вступає Netron — і участь Netron є
невидимою для тіла методу.

Саме тому тестувати сервіси Titan просто: створіть екземпляр класу з
мок-залежностями та викликайте методи напряму. Жоден «тестовий клієнт»
не потрібен, якщо тільки ви не тестуєте сам мережевий рівень.

### 3. Фреймворк не заважає {#3-the-framework-gets-out-of-the-way}

Щойно `Application` запущено, фреймворк майже нічого не робить під час
обробки запиту. Netron декодує пакет, знаходить сервіс у мапі, валідує
параметри, викликає метод, кодує результат. До контейнера не
звертаються при кожному виклику (сервіси за замовчуванням є
синглтонами; їхні екземпляри вже в пам'яті). До життєвого циклу також
не звертаються (він завершив `onStart` і чекає на `onStop`).

Ви виконуєте метод TypeScript у процесі Node.js. Фреймворк — це
навколишній каркас, а не інтерпретатор для кожного виклику.

## Що це означає для продуктивності {#what-this-means-for-performance}

Гарячий шлях сервісу Titan виглядає так:

1. Транспорт отримує байти.
2. msgpack десеріалізує дані в запит.
3. Пошук дескриптора сервісу (один пошук у Map).
4. Валідація параметрів (попередньо скомпільований валідатор Zod).
5. Виклик методу.
6. Серіалізація результату.
7. Транспорт надсилає байти.

Кроки 3–6 — це код фреймворку. Вони виконуються за O(1) на кожен
виклик. DI-контейнер не перебуває на гарячому шляху. Життєвий цикл не
перебуває на гарячому шляху. Шина подій не перебуває на гарячому шляху.

Коли ви оптимізуєте Titan для підвищення пропускної здатності, ви
оптимізуєте тіло свого методу, свої схеми валідації та конфігурацію
транспорту. Сам фреймворк під час виконання практично непомітний.

Див. [початкове завантаження застосунку](../application/bootstrap.md), щоб дізнатися про порядок, у якому Titan будує контейнер і запускає транспорти.
