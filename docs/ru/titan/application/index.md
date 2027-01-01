---
sidebar_position: 1
id: "ru/titan/application/index"
slug: "/ru/docs/titan/application"
title: "Приложение"
description: "Ядро приложения Titan: чем оно владеет, что предоставляет и как его использовать."
locale: "ru"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# Приложение {#application}

Объект `Application` — это ядро среды выполнения. Оно владеет контейнером, жизненным циклом, реестром модулей и шиной событий. В каждом процессе Titan существует ровно один такой объект.

## Публичный API {#public-surface}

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

| Символ | Назначение |
| ----------------------- | -------------------------------------------------------- |
| `Application` | Класс оркестратора |
| `Application.create()` | Статическая **асинхронная** фабрика; регистрирует модули и базовые модули, возвращает настроенное (но ещё не запущенное) приложение |
| `createApp` | Синхронный вызов `new Application(options)` — оборачивает только конструктор; **не** регистрирует модули и базовые модули (они запускаются лениво при вызове `start()`) |
| `createAndStartApp()` | Инициализация в один вызов: `createApp` + `app.use(...)` для каждого модуля + `app.start()` |
| `startApp` | Синхронный `createApp` + `await app.start()` |
| `IApplication` | Публичный интерфейс |
| `IApplicationOptions` | Параметры конструктора |
| `ApplicationToken` | Токен DI для внедрения экземпляра приложения в провайдер |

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

Последовательно выполняются три действия:

1. `Application.create` создаёт контейнер, регистрирует `AppModule` и разрешает зависимость `CalculatorService` (область видимости singleton, по умолчанию).
2. `app.start()` запускает фазы жизненного цикла для каждого провайдера.
3. Приложение **работает**. Вызовы `CalculatorService.add` диспетчеризуются через контейнер.

> **Сетевой уровень не входит в состав ядра.** Ядро Titan само по себе не привязывает транспорты HTTP/WebSocket/TCP/Unix. Транспорты Netron подключаются через специализированные модули (или через вашу собственную настройку провайдеров, которая конструирует `Netron` и регистрирует транспорт). Паттерны привязки транспортов см. в разделе [Netron RPC](../netron.md).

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
  processHandlers:         true,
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

Все поля являются необязательными. Фреймворк подбирает разумные значения по умолчанию — вызов без аргументов возвращает рабочее (хотя и пустое) приложение.

## Базовые модули {#core-modules}

Когда `disableCoreModules` имеет значение `false` (по умолчанию), фреймворк автоматически загружает три базовых сервиса:

- `ConfigModule` — типизированная конфигурация с источниками из файлов, переменных окружения, объектов и аргументов командной строки. См. [Конфигурация](../configuration/overview.md).
- `LoggerModule` — структурированное логирование на базе pino. См. [Логирование](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — singleton-экземпляр Netron RPC, настроенный из `config.netron`. См. [Netron RPC](../netron.md).

Передайте `disableCoreModules: true`, если вы предоставляете собственные привязки конфигурации, логгера и Netron.

## Приложение как участник DI {#the-application-as-a-di-participant}

Приложение регистрирует само себя в контейнере под токеном `ApplicationToken`. Внедряйте его там, где вам нужен доступ к его публичному API:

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

Большинство сервисов не должны зависеть от `IApplication` напрямую — указывайте в зависимостях конкретный нужный вам сервис (`LoggerService`, `ConfigService`). Обращайтесь к `ApplicationToken` только тогда, когда вам требуется само ядро (управление жизненным циклом, подписка на события, метрики среды выполнения).

## Что предоставляет ядро {#what-the-kernel-exposes}

Изучите справочник на отдельной странице для каждой возможности:

| Возможность | Страница |
| ----------------- | ----------------------------------------------------- |
| Инициализация | [Инициализация](./bootstrap.md) |
| Хуки жизненного цикла | [Жизненный цикл](./lifecycle.md) |
| Корректное завершение работы | [Завершение работы](./shutdown.md) |
| Проверка состояния | [Состояние](./health.md) |
| События | [События](./events.md) |

## Соглашения {#conventions}

- **Одно приложение на процесс.** Повторный вызов `Application.create()` в том же процессе поддерживается, но редко бывает полезен — контейнер, жизненный цикл и реестр Netron привязаны к процессу.
- **`await` на верхнем уровне.** Методы `Application.create` и `start` асинхронны. Всегда ожидайте их выполнения через `await` на верхнем уровне.
- **Не перехватывайте все ошибки подряд.** Сбой в `start()` должен приводить к аварийному завершению процесса. Супервизор (оркестратор Omnitron, systemd, K8s) перезапустит его. Перехват ошибки с продолжением работы оставляет запущенным наполовину инициализированный процесс — именно такого состояния Titan стремится избежать.

→ Справочник: [Omnitron App](../../omnitron/overview.md)
