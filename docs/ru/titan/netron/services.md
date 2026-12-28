---
sidebar_position: 1
id: "ru/titan/netron/services"
slug: "/ru/docs/titan/netron/services"
title: "Сервисы"
description: "@Service, @Public, дескрипторы сервисов и пиры."
locale: "ru"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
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

Идентификатор имеет вид `name@semver`. Вместе они образуют *публичную идентичность* сервиса — именно её клиенты передают в `queryInterface`.

Версия является частью идентичности, а не деталью реализации. `users@1.0.0` и `users@2.0.0` — это **разные сервисы**, которые могут сосуществовать в одном приложении, предоставлять разные сигнатуры методов и вызываться клиентами, привязанными к той или иной версии.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Это канонический способ версионирования API. Клиенты привязываются к версии, для которой были написаны; серверы могут запускать несколько версий параллельно до тех пор, пока клиенты не перейдут на новую.

## `@Public()` — явная публикация {#public--opt-in-exposure}

По умолчанию методы доступны только внутри процесса. `@Public()` помечает метод как доступный для вызова по RPC.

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

Это *намеренный* барьер. Многие фреймворки автоматически открывают доступ ко всем публичным методам; Netron так не делает. Причина в том, что методы, которые выглядят безопасно внутри процесса, могут быть опасны при публикации наружу (внутренние операции, вспомогательные методы в обход валидации, устаревшие маршруты). `@Public()` требует явного решения для каждого метода.

## Дескрипторы сервисов {#service-descriptors}

Когда вы регистрируете класс с `@Service`, Netron извлекает *метаданные сервиса* — запись, построенную на основе типов времени проектирования из `reflect-metadata`:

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

(Рефлексия фиксирует *имена типов* времени выполнения, а не полные схемы — например, `Promise`, `String`, `Object`. Обобщённые аргументы типов стираются.)

Именно с этими метаданными работает `queryInterface<T>()`. Обобщённый параметр `<T>` — это ваш интерфейс TypeScript, передаваемый на стороне клиента; по сети передаются приведённые выше метаданные.

Метаданные дескриптора записываются на класс декоратором `@Service` (через `reflect-metadata`) и считываются при публикации сервиса. Локальный пир доступен через запущенный экземпляр `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Общие типизированные контракты — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Вместо того чтобы дублировать строковые имена и клиентские обобщённые типы на обеих сторонах, определите один общий `ServiceDescriptor` в пакете контрактов с помощью `@omnitron-dev/netron-protocol` и передайте его в `@Service(...)` на сервере и в `client.service(...)` / `client.invoke(...)` в браузерных и React-клиентах:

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

Внутри любого обработчика `@Public()` вызовите `getCurrentInvocationContext()` из `@omnitron-dev/titan/netron`, чтобы получить текущие `serviceName`, `methodName`, `requestId`, `peerId`, `transport` и проверенный контекст `auth`, не придумывая декораторы параметров.

Консоль Omnitron предоставляет те же метаданные через операторский сервис.

## Выбор версии сервиса {#selecting-a-service-version}

HTTP и постоянные транспорты Netron разрешают имена одинаково. Точная неверсионированная публикация, такая как `orders`, имеет приоритет над `orders@2.0.0`, когда вызывающая сторона запрашивает `orders`. Если неверсионированной публикации не существует, неквалифицированный запрос выбирает наивысшую корректную семантическую версию. Явный запрос `orders@1.0.0` требует именно эту публикацию и никогда не переключается на другую версию. Порядок регистрации не влияет на это решение. Удаление одной публикации оставляет доступными остальные версии. Используйте явные версии, когда приложение зависит от конкретного сетевого контракта.

## Пиры {#peers}

Модель времени выполнения Netron включает два типа пиров:

- **`LocalPeer`** — представляет текущий процесс. Владеет набором зарегистрированных сервисов. По одному на каждый `Application`.
- **`RemotePeer`** — прокси к другому процессу. Вызовы через прокси сериализуются в RPC-пакеты.

`LocalPeer` приложения доступен через `app.netron?.getLocalPeer()`. Вы редко взаимодействуете с ним напрямую — фреймворк связывает сервисы самостоятельно.

`RemotePeer` — это представление на стороне клиента. Его возвращает `netron.connect(address)`; типизированный прокси вы получаете через его метод `queryInterface<T>('name@version')`.

## Локальные и удалённые вызовы — один и тот же код {#local-vs-remote-calls--the-same-code}

Сервис в том же процессе вызывается как обычный метод — без участия RPC:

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

Фреймворк определяет, что `users` является локальным провайдером, и направляет вызовы напрямую. Никакой сериализации, никакого транспорта, никаких middleware. Тот же код при вызове извне процесса идёт по сети.

Это значит, что **вы пишете сервисы одинаково независимо от того, откуда они вызываются**. Оптимизация «сеть или локальный вызов» остаётся незаметной.

## Несколько сервисов в одном классе? Нет. {#multiple-services-per-class-no}

Один класс = один сервис = один идентификатор. Если в классе есть методы, относящиеся к разным сервисам, разделите его на два класса.

Это сделано намеренно. Смешивание несвязанных методов в одном сервисе делает сетевой контракт менее целостным и усложняет версионирование.

## Декораторы уровня сервиса {#service-level-decorators}

Помимо декораторов уровня метода, вы можете применять `@Auth` на уровне **класса** — тогда он распространяется на каждый метод `@Public` в этом классе:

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

`@Auth` на уровне метода **переопределяет** конфигурацию уровня класса для этого метода (для более тонкого управления используйте флаги `inherit` / `override` в `AuthConfig`). Чтобы разрешить анонимный доступ к одному методу, укажите `@Auth({ allowAnonymous: true })`.

> `@Auth` — единственный декоратор, который таким образом комбинируется на уровне класса. `@RateLimit`, `@Cache` и остальные параметры `@Public` работают только на уровне методов.

## Антипаттерны {#anti-patterns}

- **Изменяемое состояние сервиса.** Синглтон-сервисы разделяются между вызовами. Состояние, хранящееся в `this`, является общим состоянием со всеми вытекающими рисками конкурентного доступа. Храните в состоянии экземпляра сервиса только ссылки (база данных, кэш, конфигурация); состояние конкретного вызова должно находиться в локальных переменных метода или в контексте с областью видимости `Request`.
- **Использование `@Public` для приватных методов.** Приватные методы не предназначены для вызова извне. Если вам нужен публичный метод, переименуйте его и сделайте частью контракта.
- **Смешивание идентичностей сервисов в одном классе.** «UsersService» и «AdminService» должны быть двумя разными классами, даже если они используют общие вспомогательные методы. Сетевой контракт задаётся на уровне класса.
- **Пропуск версии.** `@Service('users')` оставляет версию **пустой** (квалифицированное имя будет просто `users`, а не `users@1.0.0`). Это допустимая идентичность, но клиенты будут разрешать `'users'` без привязки к версии. Всегда указывайте версию явно.
