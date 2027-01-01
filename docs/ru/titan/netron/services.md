---
sidebar_position: 1
id: "ru/titan/netron/services"
slug: "/ru/docs/titan/netron/services"
title: "Сервисы"
description: "@Service, @Public, дескрипторы сервисов и пиры."
locale: "ru"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Сервисы {#services}

Сервис Netron — это класс TypeScript, который фреймворк привязывает к именованному версионированному идентификатору в сетевом протоколе.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Идентификатор имеет вид `name@semver`. Вместе они образуют *публичный идентификатор* сервиса — именно его клиенты передают в `queryInterface`.

Версия является частью идентификатора, а не деталью реализации. `users@1.0.0` и `users@2.0.0` — это **разные сервисы**, которые могут сосуществовать в одном приложении, предоставлять разные сигнатуры методов и вызываться клиентами, привязанными к той или иной версии.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Это канонический способ версионирования API. Клиенты привязываются к версии, для которой они были написаны; серверы могут одновременно обслуживать несколько версий, пока клиенты не выполнят миграцию.

## `@Public()` — явный доступ {#public--opt-in-exposure}

По умолчанию методы доступны только внутри процесса. Декоратор `@Public()` помечает метод как доступный для вызова по RPC.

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

Это *преднамеренное* ограничение. Многие фреймворки открывают доступ к каждому публичному методу автоматически; Netron так не делает. Причина в том, что методы, которые выглядят безопасно внутри процесса, могут стать опасными при открытии наружу (внутренние операции, вспомогательные методы в обход валидации, устаревшие маршруты). `@Public()` требует явного решения для каждого метода.

## Дескрипторы сервисов {#service-descriptors}

Когда вы регистрируете класс `@Service`, Netron извлекает *метаданные сервиса* — запись, сформированную на основе типов времени проектирования из `reflect-metadata`:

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

(Рефлексия записывает *имена типов* времени выполнения, а не полные схемы — например, `Promise`, `String`, `Object`. Аргументы обобщённых типов стираются.)

Именно с этими метаданными работает `queryInterface<T>()`. Обобщённый параметр `<T>` — это ваш интерфейс TypeScript, передаваемый на стороне клиента; по сети же передаются указанные выше метаданные.

Метаданные дескриптора записываются в класс декоратором `@Service` (через `reflect-metadata`) и считываются при публикации сервиса. Локальный пир доступен через запущенный экземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Общие типизированные контракты — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Вместо того чтобы дублировать строковые имена и клиентские дженерики на обеих сторонах, определите один общий `ServiceDescriptor` в пакете контрактов с помощью `@omnitron-dev/netron-protocol` и передавайте его в `@Service(...)` на сервере и в `client.service(...)` / `client.invoke(...)` в браузерных и React-клиентах:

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

Внутри любого обработчика `@Public()` вы можете вызвать `getCurrentInvocationContext()` из `@omnitron-dev/titan/netron`, чтобы получить текущие `serviceName`, `methodName`, `requestId`, `peerId`, `transport` и проверенный контекст `auth`, не придумывая декораторов параметров.

Консоль Omnitron предоставляет те же метаданные через сервис оператора.

## Выбор версии сервиса {#selecting-a-service-version}

HTTP и постоянные транспорты Netron разрешают имена одинаково. Точная публикация без версии, например `orders`, имеет приоритет перед `orders@2.0.0`, когда вызывающая сторона запрашивает `orders`. Если публикации без версии не существует, запрос без указания версии выбирает наибольшую корректную семантическую версию. Явный запрос `orders@1.0.0` требует именно этой публикации и никогда не откатывается к другой версии. Порядок регистрации на это решение не влияет. Удаление одной публикации оставляет остальные версии доступными. Используйте явные версии, когда приложение зависит от конкретного сетевого контракта.

## Пиры {#peers}

Модель среды выполнения Netron включает два типа пиров:

- **`LocalPeer`** — представляет текущий процесс. Владеет набором зарегистрированных сервисов. Создаётся по одному на каждый `Application`.
- **`RemotePeer`** — прокси для другого процесса. Вызовы этого прокси маршалятся в виде RPC-пакетов.

Доступ к `LocalPeer` приложения можно получить через `app.netron?.getLocalPeer()`. Напрямую с ним приходится взаимодействовать редко — фреймворк связывает сервисы самостоятельно.

`RemotePeer` — это представление на стороне клиента. Вызов `netron.connect(address)` возвращает такой объект, а типизированный прокси вы получаете через его метод `queryInterface<T>('name@version')`.

## Локальные и удалённые вызовы — один и тот же код {#local-vs-remote-calls--the-same-code}

Сервис в том же процессе вызывается как обычный метод — без задействования RPC:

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

Фреймворк определяет, что `users` является локальным провайдером, и направляет вызовы напрямую. Без сериализации, транспорта и промежуточного ПО. Тот же самый код, вызванный извне процесса, идёт по сети.

Это означает, что **вы пишете сервисы одинаково независимо от того, откуда они вызываются**. Оптимизация между сетевым и локальным вызовом остаётся незаметной.

## Несколько сервисов в одном классе? Нет. {#multiple-services-per-class-no}

Один класс = один сервис = один идентификатор. Если в классе есть методы, относящиеся к разным сервисам, разделите его на два класса.

Это сделано намеренно. Объединение несвязанных методов в одном сервисе делает сетевой контракт менее цельным и усложняет версионирование.

## Авторизация на уровне сервиса и на уровне метода {#service-level-decorators}

`@Service` обнаруживает поля экземпляра с декоратором `@Public()` по метаданным прототипа (`netron:public-fields`) без инстанцирования класса во время импорта, а подклассы наследуют и могут переопределять метаданные полей без мутации родительского класса. Базовые сетевые задачи Netron (`CORE_TASK_*`) регистрируются с явными сетевыми именами (`TaskManager.addTask(fn, wireName)`), поэтому минификация никогда не нарушает маршрутизацию.

В версии `v0.4.46` декоратор `@Auth(...)` работает **только на уровне методов** — он не компилируется на объявлении класса, а авторизатор методов Netron никогда не читает метаданные `@Auth` уровня класса (или `AuthConfig.inherit` / `override`). Объявляйте `@Auth(...)` (или `@Public({ auth: ... })`) для каждого открытого метода `@Public()`:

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

Чтобы задать общие правила по умолчанию для всех методов сервиса (с возможностью переопределения для отдельных методов через `methodACL.__override`), зарегистрируйте ACL сервиса в `AuthorizationManager` и включите `authDefaultDeny: true`, чтобы любой метод без явной политики или ACL отклонял доступ (fail-closed). Подробнее см. в разделе [Аутентификация](./authentication.md#class-level-vs-method-level).

> Декораторы `@RateLimit`, `@Cache`, а также параметры `@Public` также применяются только на уровне методов (причём `@RateLimit` / `@Cache` из `@omnitron-dev/titan/decorators` сохраняют только метаданные — см. [Промежуточное ПО RPC](./middleware.md#per-method-policy-via-decorators)).

## Антипаттерны {#anti-patterns}

- **Изменяемое состояние сервиса.** Синглтон-сервисы разделяются между вызовами. Состояние, хранящееся в `this`, является общим состоянием со всеми вытекающими рисками конкурентного доступа. Храните в экземпляре сервиса только ссылки (база данных, кэш, конфигурация); состояние конкретного вызова должно находиться в локальных переменных метода или в контексте с областью видимости `Request`.
- **Применение `@Public` к приватным методам.** Приватные методы не предназначены для вызова извне. Если вам нужен публичный метод, переименуйте его и сделайте частью контракта.
- **Смешивание идентификаторов сервисов в одном классе.** «UsersService» и «AdminService» должны быть двумя разными классами, даже если они используют общие вспомогательные функции. Сетевой контракт определяется на уровне класса.
- **Пропуск версии.** Запись `@Service('users')` оставляет версию **пустой** (полное имя будет просто `users`, а не `users@1.0.0`). Это допустимый идентификатор, но тогда клиенты разрешают `'users'` без привязки к версии. Всегда указывайте версию явно.
