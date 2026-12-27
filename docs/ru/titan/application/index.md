---
sidebar_position: 1
id: "ru/titan/application/index"
slug: "/ru/docs/titan/application"
title: "Приложение"
description: "Ядро приложения Titan — чем оно владеет, что предоставляет и как его использовать."
locale: "ru"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# Приложение {#application}

Объект `Application` — это ядро среды выполнения. Он владеет контейнером,
жизненным циклом, реестром модулей и шиной событий. В каждом процессе
Titan существует ровно один такой объект.

## Публичный интерфейс {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Символ                  | Назначение                                               |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Класс-оркестратор                                        |
| `Application.create()`  | Статическая **асинхронная** фабрика; регистрирует модули и базовые модули, возвращает настроенное (ещё не запущенное) приложение |
| `createApp`             | Синхронный вызов `new Application(options)` — оборачивает только конструктор; **не** регистрирует пользовательские и базовые модули (они запускаются лениво при вызове `start()`) |
| `createAndStartApp()`   | Инициализация одним вызовом: `createApp` + `app.use(...)` для каждого модуля + `app.start()` |
| `startApp`              | Синхронный `createApp` + `await app.start()`              |
| `IApplication`          | Публичный интерфейс                                      |
| `IApplicationOptions`   | Параметры конструктора                                   |
| `ApplicationToken`      | DI-токен для внедрения приложения в провайдер            |

## Минимальное приложение {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Последовательно происходят три действия:

1. `Application.create` создаёт контейнер, регистрирует `AppModule`
   и разрешает `CalculatorService` (область видимости singleton, по умолчанию).
2. `app.start()` выполняет фазы жизненного цикла для каждого провайдера.
3. Приложение **запущено**. Вызовы `CalculatorService.add`
   маршрутизируются через контейнер.

> **Сетевое взаимодействие не входит в ядро.** Ядро Titan само по себе
> не привязывает транспорты HTTP/WebSocket/TCP/Unix. Транспорты Netron
> подключаются через специализированные модули (или через вашу
> собственную настройку провайдера, который создаёт `Netron` и регистрирует
> транспорт). Паттерны привязки транспортов описаны в разделе
> [Netron RPC](../netron.md).

## `Application.create` — две перегрузки {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` расширяет `IApplicationOptions` параметрами подключения модулей:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Все поля необязательные. Фреймворк подбирает разумные значения по
умолчанию — вызов без аргументов возвращает готовое к работе (хотя и
пустое) приложение.

## Базовые модули {#core-modules}

Когда `disableCoreModules` имеет значение `false` (по умолчанию),
фреймворк автоматически загружает два модуля:

- `ConfigModule` — типизированная конфигурация с источниками
  file/env/object/argv. См. [Конфигурация](../configuration/overview.md).
- `LoggerModule` — структурированное логирование на основе pino. См.
  [Логирование](../logging/overview.md).

Передайте `disableCoreModules: true`, если вы предоставляете собственные
источники конфигурации и логирования.

## Приложение как участник DI {#the-application-as-a-di-participant}

Приложение регистрирует само себя в контейнере под токеном
`ApplicationToken`. Внедряйте его там, где вам нужен доступ к его
публичному API:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

Большинство сервисов не должны зависеть от `IApplication` напрямую —
указывайте зависимость от конкретного нужного вам сервиса (`LoggerService`,
`ConfigService`). Обращайтесь к `ApplicationToken` только тогда, когда вам
необходимо само ядро (управление жизненным циклом, подписка на события,
метрики среды выполнения).

## Что предоставляет ядро {#what-the-kernel-exposes}

Подробный справочник по каждой возможности приведён на отдельных страницах:

| Возможность                 | Страница                                                |
| --------------------------- | ------------------------------------------------------- |
| Инициализация               | [Инициализация](./bootstrap.md)                         |
| Хуки жизненного цикла       | [Жизненный цикл](./lifecycle.md)                        |
| Корректное завершение работы | [Завершение работы](./shutdown.md)                     |
| Проверка состояния          | [Состояние](./health.md)                                |
| События                     | [События](./events.md)                                  |

## Соглашения {#conventions}

- **Один Application на процесс.** Повторный вызов `Application.create()`
  в том же процессе поддерживается, но редко бывает полезен — контейнер,
  жизненный цикл и реестр Netron привязаны к уровню процесса.
- **`await` на верхнем уровне.** `Application.create` и `start` —
  асинхронные. Всегда ожидайте их завершения с помощью `await` на верхнем уровне.
- **Не перехватывайте каждую ошибку.** Сбой в `start()` должен приводить
  к аварийному завершению процесса. Супервизор (оркестратор Omnitron,
  systemd, K8s) перезапустит его. Перехват ошибки с продолжением работы
  оставляет запущенным полуинициализированный процесс — именно такого
  состояния Titan стремится избежать.

→ Справочник: [Приложение Omnitron](../../omnitron/overview.md)
