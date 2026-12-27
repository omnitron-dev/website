---
sidebar_position: 1
id: "ru/titan/configuration/overview"
slug: "/ru/docs/titan/configuration/overview"
title: "Конфигурация"
description: "Многослойная конфигурация для приложений Titan с валидацией и горячей перезагрузкой."
locale: "ru"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Конфигурация {#configuration}

`ConfigModule` — один из двух базовых модулей, автоматически загружаемых в каждом приложении Titan (второй — `LoggerModule`). Отключите их с помощью `disableCoreModules: true`, если вам нужно предоставить собственную реализацию.

Это отправная точка. Подробнее:

- [Источники](./sources.md) — файлы, переменные окружения, argv, объекты, удалённые источники.
- [Валидация](./validation.md) — проверка конфигурации по схеме при запуске.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и колбэк `onChange`.

## Концептуальная модель {#the-mental-model}

Конфигурация является **многослойной**: несколько источников объединяются в единый типизированный объект. Последующие источники переопределяют предыдущие. При необходимости конфигурация валидируется по схеме Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

## Чтение конфигурации {#reading-config}

### Через `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // …
  }
}
```

`get<T>(path, default?)` возвращает типизированное значение по пути с разделителем-точкой. Если ключ отсутствует, возвращается значение по умолчанию.

### Через декораторы {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` внедряет конкретное значение. `@InjectConfig()` внедряет весь объект конфигурации целиком.

Дополнительные декораторы конфигурации:

| Декоратор                  | Действие                                                           |
| -------------------------- | ------------------------------------------------------------------ |
| `@ConfigSchema(schema)`    | Схема Zod на уровне класса для поддерева конфигурации этого класса |
| `@Configuration(prefix?)`  | Привязка класса к префиксу конфигурации (автозаполнение полей)     |
| `@ConfigWatch(path)`       | Метод выполняется при изменении отслеживаемого пути                |
| `@ConfigDefaults({...})`   | Предоставление значений по умолчанию на уровне класса              |
| `@ConfigProvider(name)`    | Пометка класса как пользовательского провайдера конфигурации        |

## Зачем валидировать при запуске {#why-validate-at-boot}

Типизированная схема для вашей конфигурации означает следующее:

- **Ошибки конфигурации приводят к падению при запуске**, а не при первом вызове, которому понадобится некорректное значение.
- **Типобезопасность в коде** — `config.get('database.url')` возвращает тип из схемы, а не `string | undefined`.
- **Документация живёт в самой схеме** — читатели знают, какую конфигурацию принимает приложение, просто изучив схему Zod.

## Что и когда использовать {#when-to-use-what}

| Подход                       | Когда использовать                                                              |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `ConfigService.get(path)`    | Чтение нескольких несвязанных ключей; динамические пути ключей                  |
| `@Config(path, default?)`    | Классу нужны одно или два конкретных значения                                   |
| `@Configuration(prefix)`     | Класс представляет собой *типизированное представление* поддерева конфигурации  |
| Константы времени компиляции | Значения времени компиляции, которые не меняются в зависимости от окружения     |

Для значений, которые меняются в зависимости от окружения, **всегда** используйте конфигурацию — зашитый в код адрес `localhost:5432` привязывает вас к одному развёртыванию.

## Читайте далее {#read-on}

- [Источники](./sources.md) — все типы источников и что они принимают.
- [Валидация](./validation.md) — шаблоны схем и обработка ошибок.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и колбэк `ConfigService.onChange()`.
