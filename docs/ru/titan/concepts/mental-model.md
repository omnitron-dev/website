---
sidebar_position: 3
id: "ru/titan/concepts/mental-model"
slug: "/ru/docs/titan/concepts/mental-model"
title: "Ментальная модель"
description: "Понимание работающего приложения Titan с трёх точек зрения — сетевого контракта Netron, внутреннего устройства DI-сервисов и жизненного цикла модулей."
locale: "ru"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Ментальная модель {#mental-model}

Представление о работающем приложении Titan с трёх точек зрения:

## Точка зрения 1 — Снаружи процесса {#viewpoint-1--from-outside-the-process}

Сервис Titan, если смотреть на него со стороны сети, представляет собой **набор именованных методов
за версионированным идентификатором**. Идентификатором служит `name@semver`,
методами — всё, что помечено декоратором `@Public`, а сетевым форматом —
Netron (выбор транспорта остаётся за вами).

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Клиенту неважно, какой DI-контейнер создал экземпляр сервиса,
какой модуль его объявил и какая фаза жизненного цикла сейчас выполняется. Его интересует
только сетевой контракт. **Сетевой контракт — это TypeScript-интерфейс.**

## Точка зрения 2 — Изнутри метода сервиса {#viewpoint-2--from-inside-a-service-method}

Внутри тела метода ваш сервис — это обычный TypeScript-класс:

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

Что *не* видно из тела метода, но реально происходит:

- Контейнер создал экземпляр этого объекта ровно один раз (область видимости по умолчанию —
  Singleton) и переиспользует его при каждом вызове.
- `this.logger` предоставляется модулем `LoggerModule` (и может быть привязан к области через
  `logger.child({ service: 'orders' })` или `@Logger('orders')`).
- Поскольку `@Contract(OrdersContract)` расположен над `@Service`, Netron проверяет
  аргумент `id` по схеме `IdSchema` *до* выполнения тела метода (выбрасывая
  `TitanError` `400 INVALID_ARGUMENT` при несоответствии; для `@Validate` или валидации `output`
  с ошибкой `422 ValidationError` используйте обёртку `ValidationMiddleware`).
- Если вы подключили `@omnitron-dev/titan/tracing` во входящем middleware
  (`extractTraceparent` + `withTrace`), `currentTrace()` остаётся привязанным на протяжении всей
  асинхронной области (обратите внимание, что в `v0.4.51` Netron не передаёт заголовки `traceparent` автоматически — передавайте исходящие заголовки явно через `formatTraceparent`).
- Поведение ошибок на сетевом уровне зависит от транспорта:
  - `TitanError` (включая подклассы вроде `NetronError`, `HttpError`,
    `ValidationError`) передаётся без изменений вместе с `code`, `httpStatus`, `message`
    и `details` по всем транспортам.
  - Обычная ошибка `Error` / `TypeError`, выброшенная поверх **HTTP**, проходит через
    `toTitanError` и возвращается как `500 INTERNAL_ERROR`. При использовании **бинарных
    транспортов** (WebSocket, TCP, Unix) сериализатор msgpack кодирует
    стандартные подклассы `Error` через расширение ext `126`, сохраняя принадлежность к классу и
    сообщение, но по умолчанию удаляя трассировку стека (см.
    [Сериализация](../netron/serialization.md)).

  Это важно учитывать при формировании текста сообщения: на бинарных транспортах **сообщение
  передаётся дословно**, поэтому `throw new Error(\`bad password for ${user}\`)`
  отправит эту строку вызывающей стороне. Для ожидаемых сбоев выбрасывайте `TitanError` с продуманным
  сообщением для клиента, а конфиденциальные детали записывайте в журнал отдельно.

Вы пишете метод так, будто всего этого нет. Фреймворк подключает эти механизмы
сам.

## Точка зрения 3 — С точки зрения жизненного цикла {#viewpoint-3--from-the-lifecycles-perspective}

Конечный автомат жизненного цикла видит приложение как **топологически
упорядоченный набор провайдеров**:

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

Фреймворк гарантирует следующее:

- Метод `onInit` провайдера вызывается только после того, как завершится
  `onInit` каждой из его зависимостей.
- Провайдеры завершают работу (`onDestroy` / `dispose` / `@PreDestroy`) до того, как
  владеющие ими модули выполнят `onStop` / `onDestroy` в обратном порядке зависимостей модулей.
- Сбой во время энергичного (eager) `onInit` отклоняет `Application.create()`; сбой
  во время `onStart` модуля откатывает запущенные модули через `onStop` и освобождает
  контейнер.
- Сбой во время `onStop` / `onDestroy` (без тайм-аута) логируется, и
  очистка остальных модулей и провайдеров продолжается.

Это те же гарантии, которые предоставляют современные DI-фреймворки (Spring, Guice, Dagger).
Реализация состояния жизненного цикла доступна в
[исходном репозитории](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts).
Этот исходный файл не является поддерживаемым импортом пакета; используйте публичные
[API приложения и жизненного цикла](../../reference/api-index.mdx).

## Три принципа, которые важно усвоить {#three-things-to-internalise}

### 1. Контейнер — это весь мир {#1-the-container-is-the-world}

Когда вы задаётесь вопросом «откуда берётся X?», ответ всегда один: «его
разрешил контейнер из провайдера, объявленного в каком-то модуле». Всегда.
Здесь нет глобальных переменных. Нет синглтонов, сохранённых в `Object` или
импортируемых из файла `state.ts`. Если вам хочется обратиться к
состоянию на уровне модуля, вы выходите за пределы модели Titan.

### 2. Методы — это просто методы {#2-methods-are-just-methods}

Метод `@Public` ничем не отличается от приватного метода, кроме того, что
Netron может направлять к нему вызовы. Вы можете вызвать `this.findById(...)` изнутри
того же класса — это обычный вызов метода. Вы можете вызвать
`other.findById(...)` из другого сервиса в том же процессе — это также обычный вызов метода.
Netron включается в работу только тогда, когда вызов пересекает границу процесса — и участие Netron остаётся невидимым для тела
метода.

Именно поэтому тестировать сервисы Titan так просто: создайте экземпляр класса с
мок-зависимостями и вызывайте методы напрямую. Никакой «тестовый клиент» не нужен,
если только вы не тестируете сам сетевой слой.

### 3. Фреймворк не мешает выполнению {#3-the-framework-gets-out-of-the-way}

Как только `Application` запущено, фреймворк во время обработки запроса почти ничего не делает.
Netron декодирует пакет, находит сервис в карте, валидирует параметры, вызывает метод и кодирует результат.
К контейнеру не происходит обращение на каждый вызов (сервисы по умолчанию являются синглтонами;
их экземпляры уже находятся в памяти). К жизненному циклу также не происходит обращение
(он завершил `onStart` и ожидает `onStop`).

Вы выполняете обычный метод TypeScript в процессе Node.js.
Фреймворк — это окружающий каркас, а не интерпретатор для каждого вызова.

## Что это означает для производительности {#what-this-means-for-performance}

Горячий путь сервиса Titan выглядит так:

1. Транспорт получает байты.
2. msgpack десериализует их в запрос.
3. Поиск дескриптора сервиса (одно обращение к Map).
4. Валидация параметров (предварительно скомпилированный валидатор Zod).
5. Вызов метода.
6. Сериализация результата.
7. Транспорт отправляет байты.

Шаги 3–6 — это код фреймворка. Они выполняются за O(1) на один вызов. DI-контейнер
не находится на горячем пути. Жизненный цикл не находится на горячем пути.
Шина событий не находится на горячем пути.

Когда вы оптимизируете Titan ради пропускной способности, вы оптимизируете тело своего метода,
схемы валидации и конфигурацию транспорта. Сам
фреймворк во время выполнения практически незаметен.

Порядок, в котором Titan собирает контейнер и запускает транспорты, описан в разделе [запуск приложения](../application/bootstrap.md).
