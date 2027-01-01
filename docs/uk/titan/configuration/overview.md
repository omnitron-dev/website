---
sidebar_position: 1
id: "uk/titan/configuration/overview"
slug: "/uk/docs/titan/configuration/overview"
title: "Конфігурація"
description: "Багатошарова, валідована конфігурація з гарячим перезавантаженням для застосунків Titan."
locale: "uk"
canonicalId: "titan/configuration/overview"
canonicalSha256: "7df5436bad0c4410"
---

# Конфігурація {#configuration}

`ConfigModule` — один із двох базових модулів, що автоматично завантажуються з кожним застосунком Titan (другий — `LoggerModule`). Вимкніть його через `disableCoreModules: true`, якщо вам потрібно надати власний.

Це початковий огляд. Детальніше у розділах:

- [Джерела](./sources.md) — файли, env, argv, об'єкти, віддалені джерела.
- [Валідація](./validation.md) — перевірка конфігурації за схемою під час запуску.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і зворотний виклик `onChange`.

## Ментальна модель {#the-mental-model}

Конфігурація є **багатошаровою**: кілька джерел об'єднуються в єдиний типізований об'єкт. Пізніші джерела перевизначають попередні. За потреби виконується валідація за схемою Zod.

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

`ConfigModule.forRoot` також приймає `defaults` (скорочений запис вбудованих значень за замовчуванням), `cache: { enabled, ttl }`, `global` та `environment`. Для асинхронного налаштування використовуйте `ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, а для типізованих піддерев функціональності — `ConfigModule.forFeature(name, schema)`.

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

`get<T>(path, default?)` повертає значення за шляхом через крапку, використовуючи переданий у виклику узагальнений тип `<T>` (воно **не** типізується автоматично зі схеми Zod рівня модуля). Використовуйте `getTyped<T>(schema, path?)` (або `ConfigModule.forFeature(name, schema)`), коли потрібна валідація Zod, виведені типи повернення та застосування значень Zod `.default()` / `.prefault()`.

### Через декоратори {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` з `@omnitron-dev/titan/module/config` — це скорочений декоратор параметра для `@Inject(CONFIG_SERVICE_TOKEN)`: він впроваджує **екземпляр `ConfigService`**, а не сирий об'єкт конфігурації. (Примітка: `@omnitron-dev/titan/decorators` експортує окремий декоратор `@InjectConfig(path)`, що спирається на внутрішнє сховище конфігурації Nexus.)

:::warning{title="Декоратори конфігурації лише з метаданими у `v0.4.45`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`, `@ConfigDefaults` та `@ConfigProvider` (декоратор методу) з `@omnitron-dev/titan/module/config` у версії `v0.4.45` є заглушками, що зберігають лише метадані, і **не** підключені до `ConfigModule`, `ConfigService` або Nexus DI (`@Config` зчитує `this.__configService`, яке ніщо не встановлює, тому воно завжди повертає `undefined`). Завжди впроваджуйте `ConfigService` через `@Inject(CONFIG_SERVICE_TOKEN)` (або `@InjectConfig()`) та підписуйтеся на зміни за допомогою `config.onChange(...)`.
:::

## Навіщо валідувати під час запуску {#why-validate-at-boot}

Типізована схема для вашої конфігурації означає:

- **Неправильна конфігурація спричиняє збій під час запуску**, а не при першому виклику, якому знадобиться хибне значення.
- **Типізоване читання піддерев** — `config.getTyped(CacheConfigSchema, 'cache')` та `ConfigModule.forFeature('cache', CacheConfigSchema)` повертають виведений тип Zod із застосованими значеннями за замовчуванням.
- **Документація живе в самій схемі** — читачі знають, яку конфігурацію приймає застосунок, просто переглянувши схему Zod.

## Коли і що використовувати {#when-to-use-what}

| Підхід | Коли використовувати |
| ------ | -------------------- |
| `ConfigService.get(path, default?)` | Читання окремих ключів або динамічних шляхів до ключів |
| `ConfigService.getTyped(schema, path?)` | Валідоване типізоване читання піддерев із застосованими значеннями за замовчуванням Zod |
| `ConfigModule.forFeature(name, schema)` | Надання модулю валідованого фрагмента конфігурації функціональності |
| Константи часу компіляції | Значення часу компіляції, які не змінюються залежно від середовища |

Для значень, що змінюються залежно від середовища, **завжди** використовуйте конфігурацію — жорстко прописаний у коді `localhost:5432` прив'язує вас до одного розгортання.

## Читайте далі {#read-on}

- [Джерела](./sources.md) — кожен тип джерела та що він приймає.
- [Валідація](./validation.md) — шаблони схем і обробка помилок.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і зворотний виклик `ConfigService.onChange()`.
