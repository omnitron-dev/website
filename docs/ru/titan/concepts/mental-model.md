---
sidebar_position: 3
id: "ru/titan/concepts/mental-model"
slug: "/ru/docs/titan/concepts/mental-model"
title: "Ментальная модель"
description: "Как представлять себе работающее приложение Titan."
locale: "ru"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "017ad18cc1971322"
---

# Ментальная модель {#mental-model}

Представление работающего приложения Titan с трёх точек зрения:

## Точка зрения 1 — Снаружи процесса {#viewpoint-1--from-outside-the-process}

Сервис Titan при взгляде из сети представляет собой **набор именованных
методов за версионированным идентификатором**. Идентификатор имеет вид
`name@semver`, доступными методами становятся все, что помечены `@Public`,
а сетевым протоколом выступает Netron — выберите подходящий транспорт.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Клиенту неважно, какой DI-контейнер создал экземпляр сервиса, какой
модуль его объявил и какая фаза жизненного цикла сейчас выполняется. Его
интересует только сетевой контракт. **Сетевой контракт — это
интерфейс TypeScript.**

## Точка зрения 2 — Изнутри метода сервиса {#viewpoint-2--from-inside-a-service-method}

Внутри тела метода ваш сервис — это обычный класс TypeScript:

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

Что *не* видно в теле метода, но реально происходит:

- Контейнер создал этот объект ровно один раз (область видимости по
  умолчанию — Singleton) и переиспользует его при каждом вызове.
- `this.logger` предоставляется модулем `LoggerModule` (и его можно
  привязать к контексту через `logger.child({ service: 'orders' })` или
  `@Logger('orders')`).
- Поскольку декоратор `@Contract(OrdersContract)` расположен над `@Service`,
  Netron проверяет аргумент `id` по схеме `IdSchema` *до* запуска тела
  метода (при несоответствии выбрасывается `TitanError` `400 INVALID_ARGUMENT`;
  для `@Validate` или валидации `output` с ошибкой `422 ValidationError`
  оберните обработчик в `ValidationMiddleware`).
- Если вы установите `@omnitron-dev/titan/tracing` во входящем middleware
  (`extractTraceparent` + `withTrace`), `currentTrace()` остаётся привязанным
  ко всему асинхронному контексту (учтите, что Netron в `v0.4.49` не
  пробрасывает заголовки `traceparent` автоматически — передавайте исходящие
  заголовки явно с помощью `formatTraceparent`).
- Передача ошибок по сети зависит от транспорта:
  - `TitanError` (включая подклассы вроде `NetronError`, `HttpError`,
    `ValidationError`) передаётся без изменений вместе со своими полями
    `code`, `httpStatus`, `message` и `details` через любые транспорты.
  - Обычная ошибка `Error` / `TypeError`, выброшенная поверх **HTTP**,
    проходит через `toTitanError` и возвращается как `500 INTERNAL_ERROR`.
    Поверх **бинарных транспортов** (WebSocket, TCP, Unix) сериализатор
    msgpack кодирует стандартные подклассы `Error` через ext `126`,
    сохраняя тип класса и сообщение, но по умолчанию удаляя трассировку
    стека (см. [Сериализация](../netron/serialization.md)).

  Это важно учитывать при формировании текста ошибки: в бинарных
  транспортах **сообщение передаётся дословно**, поэтому
  `throw new Error(\`bad password for ${user}\`)` отправит эту строку
  вызывающей стороне. Для ожидаемых сбоев выбрасывайте `TitanError` с
  продуманным пользовательским сообщением, а конфиденциальные подробности
  записывайте в журнал отдельно.

Вы пишете метод так, словно всего этого нет. Фреймворк подключает эти
механизмы сам.

## Точка зрения 3 — С позиции жизненного цикла {#viewpoint-3--from-the-lifecycles-perspective}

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
  `onInit` всех его зависимостей.
- Провайдеры завершают работу (`onDestroy` / `dispose` / `@PreDestroy`)
  раньше, чем модули-владельцы выполнят `onStop` / `onDestroy` в обратном
  порядке зависимостей модулей.
- Сбой во время жадного `onInit` отклоняет `Application.create()`; сбой во
  время `onStart` модуля откатывает уже запущенные модули через `onStop`
  и освобождает контейнер.
- Сбой во время `onStop` / `onDestroy` (без таймаута) записывается в журнал,
  и очистка продолжается для остальных модулей и провайдеров.

Точно такие же гарантии предоставляют современные DI-фреймворки (Spring,
Guice, Dagger). Реализация состояния жизненного цикла доступна в
[исходном репозитории](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/titan/src/application/_internal/lifecycle-state.ts).
Этот исходный файл не является поддерживаемым импортом пакета; используйте
публичные [API приложения и жизненного цикла](../../reference/api-index.mdx).

## Три принципа, которые стоит усвоить {#three-things-to-internalise}

### 1. Контейнер — это весь мир {#1-the-container-is-the-world}

Когда вы задаётесь вопросом «откуда берётся X?», ответ один: «его
разрешил контейнер из провайдера, объявленного в некотором модуле».
Всегда. Никаких глобальных переменных нет. Нет синглтонов, сохранённых
в `Object` или импортированных из файла `state.ts`. Если вы ловите себя
на желании завести состояние уровня модуля, вы выходите за пределы модели
Titan.

### 2. Методы — это просто методы {#2-methods-are-just-methods}

Метод с декоратором `@Public` ничем не отличается от приватного метода,
за исключением того, что Netron может перенаправлять на него вызовы. Вы
можете вызвать `this.findById(...)` внутри того же класса — это обычный
вызов метода. Вы можете вызвать `other.findById(...)` из другого сервиса
в том же процессе — это обычный вызов метода. Netron подключается только
тогда, когда вызов пересекает границу сети, и его участие незаметно для
тела метода.

Именно поэтому сервисы Titan так легко тестировать: создайте экземпляр
класса с мок-зависимостями и вызывайте методы напрямую. «Тестовый
клиент» не нужен, если только вы не тестируете сам сетевой уровень.

### 3. Фреймворк не мешает {#3-the-framework-gets-out-of-the-way}

После запуска `Application` фреймворк во время обработки запроса почти
ничего не делает. Netron декодирует пакет, находит сервис в таблице,
валидирует параметры, вызывает метод и кодирует результат. Обращение к
контейнеру на каждом вызове не происходит (сервисы по умолчанию являются
синглтонами, их экземпляры уже находятся в памяти). К жизненному циклу
обращения тоже нет (он завершил `onStart` и ждёт `onStop`).

Вы просто выполняете метод TypeScript в процессе Node.js. Фреймворк
служит окружающим каркасом, а не интерпретатором каждого вызова.

## Что это означает для производительности {#what-this-means-for-performance}

Горячий путь сервиса Titan выглядит так:

1. Транспорт получает байты.
2. msgpack десериализует их в запрос.
3. Поиск дескриптора сервиса (один поиск в Map).
4. Валидация параметров (предварительно скомпилированный валидатор Zod).
5. Вызов метода.
6. Сериализация результата.
7. Транспорт отправляет байты.

Шаги 3–6 — это код фреймворка. На каждый вызов они выполняются за O(1).
DI-контейнер не находится на горячем пути. Жизненный цикл не находится
на горячем пути. Шина событий не находится на горячем пути.

Когда вы оптимизируете пропускную способность Titan, вы настраиваете
тело своего метода, схемы валидации и конфигурацию транспорта. Сам
фреймворк во время выполнения практически незаметен.

Порядок, в котором Titan собирает контейнер и запускает транспорты,
описан в разделе [инициализации приложения](../application/bootstrap.md).
