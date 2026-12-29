---
sidebar_position: 1
id: "ru/titan/configuration/overview"
slug: "/ru/docs/titan/configuration/overview"
title: "Конфигурация"
description: "Многослойная, валидируемая конфигурация с горячей перезагрузкой для приложений Titan."
locale: "ru"
canonicalId: "titan/configuration/overview"
canonicalSha256: "05dead749f17bccd"
---

# Конфигурация {#configuration}

`ConfigModule` — один из двух базовых модулей, автоматически загружаемых в каждое
приложение Titan (второй — `LoggerModule`). Отключите их с помощью
`disableCoreModules: true`, если вам нужно предоставить собственную реализацию.

Это вводная страница. Подробности читайте в разделах:

- [Источники](./sources.md) — файлы, env, argv, объекты, удалённые источники.
- [Валидация](./validation.md) — проверка конфигурации по схеме при запуске.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и обратный вызов `onChange`.

## Ментальная модель {#the-mental-model}

Конфигурация **многослойна**: несколько источников объединяются в единый
типизированный объект. Более поздние источники переопределяют предыдущие. При
необходимости выполняется валидация по схеме Zod.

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

`ConfigModule.forRoot` также принимает `defaults` (краткий способ задать встроенные значения по умолчанию),
`cache: { enabled, ttl }`, `global` и `environment`. Для асинхронной настройки используйте
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, а
для типизированных поддеревьев функциональных модулей — `ConfigModule.forFeature(name, schema)`.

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
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` возвращает значение по пути с точками, используя
переданный вызывающим кодом параметр типа `<T>` (он **не** типизируется автоматически из
схемы Zod уровня модуля). Используйте `getTyped<T>(schema, path?)` (или
`ConfigModule.forFeature(name, schema)`), если вам нужна валидация Zod,
выведенные типы возвращаемых значений и применение значений `.default()` / `.prefault()` из Zod.

### Через декораторы {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` из `@omnitron-dev/titan/module/config` — это декоратор параметра,
представляющий собой сокращённую запись для `@Inject(CONFIG_SERVICE_TOKEN)`: он внедряет
**экземпляр `ConfigService`**, а не необработанный объект конфигурации. (Примечание:
`@omnitron-dev/titan/decorators` экспортирует отдельный декоратор `@InjectConfig(path)`,
опирающийся на внутреннее хранилище конфигурации Nexus.)

:::warning{title="Декораторы конфигурации в `v0.4.43` работают только как метаданные"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` и `@ConfigProvider` (декоратор метода) из
`@omnitron-dev/titan/module/config` в версии `v0.4.43` являются заглушками только с метаданными и
**не** подключены к `ConfigModule`, `ConfigService` или DI Nexus (`@Config`
читает `this.__configService`, который нигде не устанавливается, поэтому всегда вычисляется в
`undefined`). Всегда внедряйте `ConfigService` через `@Inject(CONFIG_SERVICE_TOKEN)`
(или `@InjectConfig()`) и подписывайтесь на изменения с помощью `config.onChange(...)`.
:::

## Зачем валидировать при запуске {#why-validate-at-boot}

Типизированная схема для вашей конфигурации означает следующее:

- **Ошибки конфигурации приводят к сбою при запуске**, а не при первом вызове,
  которому понадобится некорректное значение.
- **Типизированное чтение поддеревьев** — `config.getTyped(CacheConfigSchema, 'cache')`
  и `ConfigModule.forFeature('cache', CacheConfigSchema)` возвращают
  выведенный тип Zod с применёнными значениями по умолчанию.
- **Документация живёт в самой схеме** — читатели сразу видят, какую конфигурацию
  принимает приложение, изучив схему Zod.

## Что и когда использовать {#when-to-use-what}

| Подход | Когда использовать |
| ------ | ------------------ |
| `ConfigService.get(path, default?)` | Чтение отдельных ключей или динамических путей к ключам |
| `ConfigService.getTyped(schema, path?)` | Валидируемое типизированное чтение поддеревьев с применением значений по умолчанию Zod |
| `ConfigModule.forFeature(name, schema)` | Передача валидируемого среза конфигурации конкретному модулю |
| Константы времени компиляции | Значения времени компиляции, которые не меняются между окружениями |

Для значений, которые меняются в зависимости от окружения, **всегда** используйте конфигурацию —
жёстко прописанный в коде `localhost:5432` привязывает вас к одному развёртыванию.

## Читайте далее {#read-on}

- [Источники](./sources.md) — каждый тип источника и что он принимает.
- [Валидация](./validation.md) — паттерны схем и обработка
  ошибок.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и
  обратный вызов `ConfigService.onChange()`.
