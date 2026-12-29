---
sidebar_position: 1
id: "ru/titan/netron/services"
slug: "/ru/docs/titan/netron/services"
title: "Сервисы"
description: "@Service, @Public, дескрипторы сервисов и пиры."
locale: "ru"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Сервисы {#services}

Сервис Netron — это класс TypeScript, который фреймворк привязывает к
именованному версионированному идентификатору на уровне сетевого взаимодействия.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Идентификатор имеет формат `name@semver`. Вместе они образуют *публичную
идентичность* сервиса — именно её клиенты передают в `queryInterface`.

Версия является частью идентичности, а не деталью реализации.
`users@1.0.0` и `users@2.0.0` — это **разные сервисы**, которые могут
сосуществовать в одном приложении, предоставлять разные сигнатуры
методов и вызываться клиентами, привязанными к той или иной версии.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Это канонический способ версионирования API. Клиенты привязываются к
версии, для которой они были написаны, а серверы могут параллельно
поддерживать несколько версий, пока клиенты не выполнят миграцию.

## `@Public()` — явная публикация методов {#public--opt-in-exposure}

По умолчанию методы доступны только внутри процесса. Декоратор `@Public()`
помечает метод как доступный для вызова по RPC.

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

Такой барьер сделан *намеренно*. Многие фреймворки автоматически
открывают доступ ко всем публичным методам, но Netron так не делает.
Причина в том, что методы, которые безопасно выглядят внутри процесса,
могут оказаться опасными при внешнем вызове (внутренние операции,
вспомогательные методы в обход валидации, устаревшие маршруты). Декоратор
`@Public()` требует явного решения для каждого метода.

## Дескрипторы сервисов {#service-descriptors}

Когда вы регистрируете класс с декоратором `@Service`, Netron извлекает
*метаданные сервиса* — запись, сформированную на основе типов времени
проектирования из `reflect-metadata`:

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

(Рефлексия сохраняет *имена типов* времени выполнения, а не полные схемы —
например, `Promise`, `String`, `Object`. Обобщённые аргументы типов при
этом стираются.)

Именно с этими метаданными работает `queryInterface<T>()`. Обобщённый
параметр `<T>` — это ваш интерфейс TypeScript, передаваемый на стороне
клиента, тогда как по сети передаются приведённые выше метаданные.

Метаданные дескриптора записываются в класс декоратором `@Service` (через
`reflect-metadata`) и считываются обратно при публикации сервиса. Доступ
к локальному пиру можно получить через запущенный экземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Общие типизированные контракты — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Вместо того чтобы дублировать строковые имена и клиентские обобщения на
обеих сторонах, определите единый общий `ServiceDescriptor` в пакете
контрактов с помощью `@omnitron-dev/netron-protocol` и передавайте его в
`@Service(...)` на сервере, а также в `client.service(...)` / `client.invoke(...)`
в браузерных и React-клиентах:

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

Внутри любого обработчика `@Public()` вызовите `getCurrentInvocationContext()`
из `@omnitron-dev/titan/netron`, чтобы получить текущие `serviceName`,
`methodName`, `requestId`, `peerId`, `transport` и проверенный контекст
`auth`, не придумывая декораторы параметров.

Консоль Omnitron предоставляет те же метаданные через сервис оператора.

## Выбор версии сервиса {#selecting-a-service-version}

HTTP и постоянные транспорты Netron разрешают имена одинаково. Точная
публикация без версии, например `orders`, имеет приоритет над `orders@2.0.0`,
когда вызывающая сторона запрашивает `orders`. Если публикации без версии
нет, запрос без указания версии выбирает самую старшую допустимую
семантическую версию. Явный запрос `orders@1.0.0` требует именно эту
публикацию и никогда не откатывается к другой версии. Порядок регистрации
не влияет на это решение. Удаление одной публикации оставляет остальные
версии доступными. Используйте явные версии, если приложение зависит от
конкретного сетевого контракта.

## Пиры {#peers}

Модель выполнения Netron включает два типа пиров:

- **`LocalPeer`** — представляет текущий процесс. Владеет набором
  зарегистрированных сервисов. По одному на каждый экземпляр `Application`.
- **`RemotePeer`** — прокси для другого процесса. Вызовы через этот прокси
  сериализуются в RPC-пакеты.

Экземпляр `LocalPeer` приложения доступен через
`app.netron?.getLocalPeer()`. Напрямую с ним взаимодействовать приходится
редко — фреймворк связывает сервисы самостоятельно.

`RemotePeer` представляет клиентскую сторону. Метод `netron.connect(address)`
возвращает его экземпляр, а типизированный прокси вы получаете через его
метод `queryInterface<T>('name@version')`.

## Локальные и удалённые вызовы — один и тот же код {#local-vs-remote-calls--the-same-code}

Сервис в том же процессе вызывается как обычный метод — без использования RPC:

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

Фреймворк определяет, что `users` является локальным провайдером, и
направляет вызовы напрямую. Без сериализации, транспорта и промежуточного
ПО (middleware). Тот же самый код за пределами процесса проходит по сети.

Это означает, что **вы пишете сервисы одинаково независимо от того, откуда
их вызывают**. Оптимизация между локальным и сетевым вызовом остаётся
прозрачной.

## Несколько сервисов в одном классе? Нет. {#multiple-services-per-class-no}

Один класс = один сервис = один идентификатор. Если в классе есть методы,
относящиеся к разным сервисам, разделите его на два класса.

Это сделано намеренно. Объединение несвязанных методов в один сервис делает
сетевой контракт менее целостным и усложняет версионирование.

## Авторизация на уровне сервиса и на уровне метода {#service-level-decorators}

В `v0.4.43` декоратор `@Auth(...)` является **декоратором только уровня метода** —
он не компилируется на объявлении класса, а авторизатор методов Netron
никогда не считывает метаданные `@Auth` уровня класса (или `AuthConfig.inherit` / `override`).
Указывайте `@Auth(...)` (или `@Public({ auth: ... })`) на каждом открытом
методе с `@Public()`:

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

Чтобы задать правила по умолчанию для всех методов сервиса (с возможностью
переопределения для отдельных методов через `methodACL.__override`),
зарегистрируйте ACL сервиса в `AuthorizationManager` и включите
`authDefaultDeny: true`, чтобы любой метод без явной политики или ACL
отклонял доступ по умолчанию (fail closed). Подробнее см. в разделе
[Аутентификация](./authentication.md#class-level-vs-method-level).

> Декораторы `@RateLimit`, `@Cache` и параметры `@Public` также действуют только
> на уровне метода (и обратите внимание, что `@RateLimit` / `@Cache` из
> `@omnitron-dev/titan/decorators` лишь сохраняют метаданные — см.
> [Промежуточное ПО RPC](./middleware.md#per-method-policy-via-decorators)).

## Антипаттерны {#anti-patterns}

- **Изменяемое состояние сервиса.** Синглтон-сервисы разделяются между
  вызовами. Состояние, хранящееся в `this`, становится общим, со всеми
  вытекающими рисками многопоточности и конкурентного доступа. Ограничьте
  состояние экземпляра сервиса ссылками на зависимости (базу данных, кэш,
  конфигурацию); состояние конкретного вызова должно находиться в локальных
  переменных метода или в контексте с областью видимости `Request`.
- **Декорирование приватных методов с помощью `@Public`.** Приватные
  методы не предназначены для вызова извне. Если вам нужен публичный метод,
  переименуйте его и сделайте частью контракта.
- **Смешивание идентичностей сервисов в одном классе.** «UsersService» и
  «AdminService» должны быть двумя разными классами, даже если они используют
  общие вспомогательные функции. Сетевой контракт определяется на уровне класса.
- **Пропуск версии.** Декоратор `@Service('users')` оставляет версию **пустой**
  (полное имя будет просто `users`, а не `users@1.0.0`). Это допустимая
  идентичность, но тогда клиенты будут разрешать `'users'` без привязки к
  версии. Всегда указывайте версию явно.
