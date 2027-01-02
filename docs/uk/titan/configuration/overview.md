---
sidebar_position: 1
id: "uk/titan/configuration/overview"
slug: "/uk/docs/titan/configuration/overview"
title: "Конфігурація"
description: "Багатошарова, валідована конфігурація з гарячим перезавантаженням для застосунків Titan."
locale: "uk"
canonicalId: "titan/configuration/overview"
canonicalSha256: "3d681d94217b6f27"
---

# Конфігурація {#configuration}

`ConfigModule` — це один із базових сервісів, які автоматично завантажуються разом із кожним
застосунком Titan (поряд із `LoggerModule` та синглтоном `Netron` `NETRON_TOKEN`).
Вимкніть його через `disableCoreModules: true`, якщо вам потрібно надати власну реалізацію.

Це точка входу. Детальніше у розділах:

- [Джерела](./sources.md) — файли, env, argv, об'єкти, віддалені джерела.
- [Валідація](./validation.md) — перевірка конфігурації за схемою під час запуску.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і функція зворотного виклику `onChange`.

## Ментальна модель {#the-mental-model}

Конфігурація є **багатошаровою**: кілька джерел об'єднуються в єдиний
типізований об'єкт. Пізніші джерела перевизначають попередні. За потреби
вона валідується за схемою Zod.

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

`ConfigModule.forRoot` також приймає `defaults` (скорочені вбудовані значення за замовчуванням),
`cache: { enabled, ttl }`, `global` та `environment`. Для асинхронного налаштування використовуйте
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, а для
типізованих піддерев функціональності — `ConfigModule.forFeature(name, schema)`.

> **Три застереження щодо `ConfigModule` у `v0.4.49`:**
> - `defaults` **ігнорується щоразу, коли також передано `sources`** — якщо ви передаєте
>   `sources`, натомість розмістіть `{ type: 'object', data: defaults }` першим елементом
>   у `sources`.
> - `ConfigModule.forRootAsync({ imports })` **не** додає `imports` до
>   повернутого `DynamicModule` — імпортуйте модулі, потрібні для `inject`, безпосередньо у
>   вашому кореневому модулі або модулі функціональності.
> - `ConfigModule.forFeature(name, schema)` реєструє свій валідований асинхронний
>   фабричний провайдер під токеном `createToken(\`Config:${name}\`)` (із
>   `@omnitron-dev/titan/nexus`), тож ін'єктуйте цей токен, щоб отримати типізований зріз конфігурації.

## Читання конфігурації {#reading-config}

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

`get<T>(path, default?)` повертає значення за шляхом із крапками, використовуючи
переданий у виклику узагальнений тип `<T>` (він **не** типізується автоматично зі
схеми Zod рівня модуля). Використовуйте `getTyped<T>(schema, path?)` (або
`ConfigModule.forFeature(name, schema)`), коли вам потрібна валідація Zod,
виведені типи повернення та застосування значень Zod `.default()` / `.prefault()`.

### Через декоратори {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` із `@omnitron-dev/titan/module/config` — це декоратор параметра,
що є скороченням для `@Inject(CONFIG_SERVICE_TOKEN)`: він ін'єктує
**екземпляр `ConfigService`**, а не необроблений об'єкт конфігурації. (Примітка:
`@omnitron-dev/titan/decorators` експортує окремий декоратор `@InjectConfig(path)`,
що спирається на внутрішнє сховище конфігурації Nexus.)

:::warning{title="Декоратори конфігурації лише для метаданих у `v0.4.49`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` та `@ConfigProvider` (декоратор методу) з
`@omnitron-dev/titan/module/config` у `v0.4.49` є заглушками лише для метаданих і
**не** підключені до `ConfigModule`, `ConfigService` або Nexus DI (`@Config`
читає `this.__configService`, яку ніщо не встановлює, тому він завжди обчислюється в
`undefined`). Завжди ін'єктуйте `ConfigService` через `@Inject(CONFIG_SERVICE_TOKEN)`
(або `@InjectConfig()`) і підписуйтеся на зміни за допомогою `config.onChange(...)`.
:::

## Навіщо валідувати під час запуску {#why-validate-at-boot}

Типізована схема для вашої конфігурації означає:

- **Неправильна конфігурація спричиняє збій на старті**, а не під час першого виклику,
  якому знадобиться некоректне значення.
- **Типізоване читання піддерев** — `config.getTyped(CacheConfigSchema, 'cache')`
  та `ConfigModule.forFeature('cache', CacheConfigSchema)` повертають
  виведений тип Zod із застосованими значеннями за замовчуванням.
- **Документація міститься в самій схемі** — читачі знають, яку конфігурацію
  приймає застосунок, просто переглянувши схему Zod.

## Що і коли використовувати {#when-to-use-what}

| Підхід | Коли використовувати |
| ------ | -------------------- |
| `ConfigService.get(path, default?)` | Читання окремих ключів або динамічних шляхів до ключів |
| `ConfigService.getTyped(schema, path?)` | Валідоване типізоване читання піддерева із застосованими значеннями за замовчуванням Zod |
| `ConfigModule.forFeature(name, schema)` | Надання модулю валідованого зрізу конфігурації функціональності |
| Константи часу компіляції | Значення часу компіляції, які не змінюються залежно від середовища |

Для значень, які змінюються залежно від середовища, **завжди** використовуйте конфігурацію —
жорстко зашитий у коді `localhost:5432` прив'язує вас до одного розгортання.

## Читайте далі {#read-on}

- [Джерела](./sources.md) — кожен тип джерела та що він приймає.
- [Валідація](./validation.md) — шаблони схем та обробка помилок.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і
  функція зворотного виклику `ConfigService.onChange()`.
