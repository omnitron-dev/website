---
sidebar_position: 3
id: "uk/titan/concepts/mental-model"
slug: "/uk/docs/titan/concepts/mental-model"
title: "Ментальна модель"
description: "Зрозумійте роботу запущеного застосунку Titan із трьох точок зору — мережевого контракту Netron, внутрішньої будови DI-сервісів та життєвого циклу модулів."
locale: "uk"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Ментальна модель {#mental-model}

Уявлення про запущений застосунок Titan із трьох точок зору:

## Точка зору 1 — Ззовні процесу {#viewpoint-1--from-outside-the-process}

Сервіс Titan з погляду мережі — це **набір іменованих методів за версіонованим ідентифікатором**. Ідентифікатор має вигляд `name@semver`, методами є все, що позначено `@Public`, а мережевим форматом слугує Netron — обирайте будь-який транспорт.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Клієнту байдуже, який DI-контейнер створив екземпляр сервісу, який модуль його оголосив або яка фаза життєвого циклу зараз виконується. Його цікавить лише мережевий контракт. **Мережевий контракт — це TypeScript-інтерфейс.**

## Точка зору 2 — Зсередини методу сервісу {#viewpoint-2--from-inside-a-service-method}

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

Чого *не* видно з тіла методу, але що відбувається насправді:

- Контейнер створив екземпляр цього об'єкта рівно один раз (область видимості за замовчуванням: Singleton) і повторно використовує його для кожного виклику.
- `this.logger` надходить із `LoggerModule` (і може бути обмежений областю видимості через `logger.child({ service: 'orders' })` або `@Logger('orders')`).
- Оскільки `@Contract(OrdersContract)` розташований над `@Service`, Netron валідує аргумент `id` за схемою `IdSchema` *до* виконання тіла методу (викидаючи `TitanError` `400 INVALID_ARGUMENT` у разі невідповідності; для `@Validate` або валідації `output` із `422 ValidationError` обгорніть виклик у `ValidationMiddleware`).
- Якщо ви підключите `@omnitron-dev/titan/tracing` у вхідному проміжному ПЗ (`extractTraceparent` + `withTrace`), `currentTrace()` залишається прив'язаним у межах асинхронної області виконання (зверніть увагу, що Netron не поширює автоматично заголовки `traceparent` у версії `v0.4.51` — передавайте вихідні заголовки явно через `formatTraceparent`).
- Поведінка помилок під час передачі мережею залежить від транспорту:
  - `TitanError` (включно з підкласами, як-от `NetronError`, `HttpError`, `ValidationError`) передається без змін разом зі своїми `code`, `httpStatus`, `message` та `details` через усі транспорти.
  - Звичайний `Error` / `TypeError`, викинутий через **HTTP**, проходить через `toTitanError` і повертається як `500 INTERNAL_ERROR`. У **бінарних транспортах** (WebSocket, TCP, Unix) серіалізатор msgpack кодує стандартні підкласи `Error` через розширення ext `126`, зберігаючи ідентичність класу та повідомлення, але за замовчуванням видаляючи трасування стека (див. [Серіалізація](../netron/serialization.md)).

  Це важливо враховувати при формуванні тексту повідомлення: у бінарних транспортах **повідомлення передається дослівно**, тож `throw new Error(\`bad password for ${user}\`)` надішле цей рядок абоненту. Для очікуваних збоїв викидайте `TitanError` із продуманим повідомленням для клієнта, а конфіденційні деталі журналюйте окремо.

Ви пишете метод так, ніби всього цього немає. Фреймворк підключає це самостійно.

## Точка зору 3 — Із позиції життєвого циклу {#viewpoint-3--from-the-lifecycles-perspective}

Автомат станів життєвого циклу бачить застосунок як **топологічно впорядкований набір провайдерів**:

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

- Метод `onInit` провайдера викликається лише після того, як завершиться `onInit` усіх його залежностей.
- Провайдери завершують роботу (`onDestroy` / `dispose` / `@PreDestroy`) до того, як модулі-власники виконають `onStop` / `onDestroy` у зворотному порядку залежностей модулів.
- Збій під час негайного `onInit` відхиляє `Application.create()`; збій під час `onStart` модуля відкочує вже запущені модулі через `onStop` та звільняє контейнер.
- Збій під час `onStop` / `onDestroy` (без тайм-ауту) журналюється, і очищення триває для решти модулів/провайдерів.

Це та сама гарантія, яку надають сучасні DI-фреймворки (Spring, Guice, Dagger). Реалізація станів життєвого циклу доступна у [вихідному репозиторії](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts). Цей вихідний файл не є підтримуваним імпортом пакета; використовуйте публічні [API застосунку та життєвого циклу](../../reference/api-index.mdx).

## Три речі, які варто засвоїти {#three-things-to-internalise}

### 1. Контейнер — це весь світ {#1-the-container-is-the-world}

Коли ви запитуєте себе «звідки береться X?», відповідь така: «контейнер розв'язав його з провайдера, оголошеного в якомусь модулі». Завжди. Глобальних змінних не існує. Немає жодних синглтонів, збережених у `Object` або імпортованих із файла `state.ts`. Якщо ви ловите себе на спробі використати стан рівня модуля, ви виходите за межі моделі Titan.

### 2. Методи — це просто методи {#2-methods-are-just-methods}

Метод із `@Public` нічим не відрізняється від приватного методу, крім того, що Netron може скеровувати до нього виклики. Ви можете викликати `this.findById(...)` зсередини того самого класу — це звичайний виклик методу. Ви можете викликати `other.findById(...)` з іншого сервісу в тому самому процесі — це теж звичайний виклик методу. Netron вступає в гру лише тоді, коли виклик перетинає межу мережі, — і участь Netron залишається невидимою для тіла методу.

Саме тому тестувати сервіси Titan легко: створіть екземпляр класу з мок-залежностями та викликайте методи напряму. Жоден «тестовий клієнт» не потрібен, якщо ви не тестуєте безпосередньо мережевий рівень.

### 3. Фреймворк не заважає роботі {#3-the-framework-gets-out-of-the-way}

Щойно `Application` запущено, фреймворк майже нічого не робить під час запиту. Netron декодує пакет, знаходить сервіс у мапі, валідує параметри, викликає метод і кодує результат. Звернення до контейнера не відбувається на кожен виклик (сервіси за замовчуванням є синглтонами; їхні екземпляри вже в пам'яті). До життєвого циклу теж немає звернень (він завершив `onStart` і очікує на `onStop`).

Ви виконуєте TypeScript-метод у процесі Node.js. Фреймворк — це навколишній каркас, а не інтерпретатор для кожного виклику.

## Що це означає для продуктивності {#what-this-means-for-performance}

Гарячий шлях сервісу Titan виглядає так:

1. Транспорт отримує байти.
2. msgpack десеріалізує їх у запит.
3. Пошук дескриптора сервісу (один пошук у Map).
4. Валідація параметрів (попередньо скомпільований валідатор Zod).
5. Виклик методу.
6. Серіалізація результату.
7. Транспорт надсилає байти.

Кроки 3–6 — це код фреймворку. Вони мають складність O(1) на кожен виклик. DI-контейнер не перебуває на гарячому шляху. Життєвий цикл не перебуває на гарячому шляху. Шина подій не перебуває на гарячому шляху.

Коли ви налаштовуєте Titan для підвищення пропускної здатності, ви оптимізуєте тіло свого методу, схеми валідації та конфігурацію транспорту. Сам фреймворк під час виконання практично непомітний.

Див. [ініціалізацію застосунку](../application/bootstrap.md), щоб дізнатися порядок, у якому Titan будує контейнер і запускає транспорти.
