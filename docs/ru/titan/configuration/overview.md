---
sidebar_position: 1
id: "ru/titan/configuration/overview"
slug: "/ru/docs/titan/configuration/overview"
title: "Конфигурация"
description: "Многослойная конфигурация с валидацией и горячей перезагрузкой для приложений Titan."
locale: "ru"
canonicalId: "titan/configuration/overview"
canonicalSha256: "416d07e754694a65"
---

# Конфигурация {#configuration}

`ConfigModule` — один из базовых сервисов, автоматически загружаемых с каждым
приложением Titan (наряду с `LoggerModule` и синглтоном `Netron` с токеном `NETRON_TOKEN`).
Отключите его с помощью `disableCoreModules: true`, если вам нужно предоставить собственный модуль.

Это вводная страница. Подробности смотрите в разделах:

- [Источники](./sources.md) — файлы, env, argv, объекты, удалённые источники.
- [Валидация](./validation.md) — проверка конфигурации по схеме при запуске.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и колбэк `onChange`.

## Ментальная модель {#the-mental-model}

Конфигурация является **многослойной**: несколько источников объединяются в единый
типизированный объект. Более поздние источники переопределяют более ранние. При желании
конфигурация может проходить валидацию по схеме Zod.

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

`ConfigModule.forRoot` также принимает `defaults` (сокращённое задание значений по умолчанию прямо в параметрах),
`cache: { enabled, ttl }`, `global` и `environment`. Для асинхронной настройки используйте
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, а для
типизированных поддеревьев функциональности — `ConfigModule.forFeature(name, schema)`.

> **Три нюанса `ConfigModule` в `v0.4.47`:**
> - `defaults` **игнорируется всякий раз, когда также передан `sources`** — если вы передаёте
>   `sources`, вместо этого поместите `{ type: 'object', data: defaults }` первым элементом в `sources`.
> - `ConfigModule.forRootAsync({ imports })` **не** прикрепляет `imports` к
>   возвращаемому `DynamicModule` — импортируйте модули, необходимые для `inject`, непосредственно в
>   корневой или функциональный модуль.
> - `ConfigModule.forFeature(name, schema)` регистрирует свой провайдер с валидированной асинхронной
>   фабрикой под токеном `createToken(\`Config:${name}\`)` (из
>   `@omnitron-dev/titan/nexus`), поэтому внедряйте этот токен, чтобы получить типизированный фрагмент.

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

`get<T>(path, default?)` возвращает значение по пути с разделителем-точкой, используя
переданный вызывающей стороной дженерик `<T>` (тип **не** выводится автоматически из
схемы Zod уровня модуля). Используйте `getTyped<T>(schema, path?)` (или
`ConfigModule.forFeature(name, schema)`), когда вам нужна валидация Zod,
автоматически выведенные типы возвращаемых значений и применение `.default()` / `.prefault()` из Zod.

### Через декораторы {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` из `@omnitron-dev/titan/module/config` — это сокращённый декоратор
параметра для `@Inject(CONFIG_SERVICE_TOKEN)`: он внедряет **экземпляр `ConfigService`**,
а не «сырой» объект конфигурации. (Примечание:
`@omnitron-dev/titan/decorators` экспортирует отдельный декоратор `@InjectConfig(path)`,
работающий поверх внутреннего хранилища конфигурации Nexus.)

:::warning{title="Декораторы конфигурации только для метаданных в `v0.4.47`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` и `@ConfigProvider` (декоратор метода) из
`@omnitron-dev/titan/module/config` в версии `v0.4.47` являются заглушками только для метаданных и
**не** подключены к `ConfigModule`, `ConfigService` или Nexus DI (`@Config`
читает `this.__configService`, который ничем не устанавливается, поэтому всегда возвращает
`undefined`). Всегда внедряйте `ConfigService` через `@Inject(CONFIG_SERVICE_TOKEN)`
(или `@InjectConfig()`) и подписывайтесь на изменения с помощью `config.onChange(...)`.
:::

## Зачем выполнять валидацию при запуске {#why-validate-at-boot}

Наличие типизированной схемы для вашей конфигурации означает следующее:

- **Ошибки конфигурации приводят к падению при запуске**, а не при первом обращении,
  которому потребовалось некорректное значение.
- **Типизированное чтение поддеревьев** — `config.getTyped(CacheConfigSchema, 'cache')`
  и `ConfigModule.forFeature('cache', CacheConfigSchema)` возвращают
  выведенный тип Zod с применёнными значениями по умолчанию.
- **Документация живёт в самой схеме** — разработчики видят, какую конфигурацию
  принимает приложение, просто читая схему Zod.

## Когда и что использовать {#when-to-use-what}

| Подход | Когда использовать |
| -------- | ---- |
| `ConfigService.get(path, default?)` | Чтение отдельных ключей или динамических путей ключей |
| `ConfigService.getTyped(schema, path?)` | Валидированное типизированное чтение поддеревьев с применёнными значениями по умолчанию из Zod |
| `ConfigModule.forFeature(name, schema)` | Предоставление модулю валидированного фрагмента конфигурации функциональности |
| Константы времени компиляции | Значения времени компиляции, которые не меняются в зависимости от окружения |

Для значений, которые меняются в зависимости от окружения, **всегда** используйте конфигурацию —
жёстко зашитый в коде `localhost:5432` привязывает вас к одному развёртыванию.

## Читайте далее {#read-on}

- [Источники](./sources.md) — все типы источников и принимаемые ими параметры.
- [Валидация](./validation.md) — паттерны схем и обработка
  ошибок.
- [Горячая перезагрузка](./hot-reload.md) — `ConfigWatcherService` и
  колбэк `ConfigService.onChange()`.
