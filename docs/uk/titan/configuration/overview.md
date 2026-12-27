---
sidebar_position: 1
id: "uk/titan/configuration/overview"
slug: "/uk/docs/titan/configuration/overview"
title: "Конфігурація"
description: "Багатошарова, валідована конфігурація з гарячим перезавантаженням для застосунків Titan."
locale: "uk"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Конфігурація {#configuration}

`ConfigModule` — один із двох базових модулів, які автоматично
завантажуються з кожним застосунком Titan (інший — `LoggerModule`).
Вимкніть їх за допомогою `disableCoreModules: true`, якщо вам потрібно
надати власні.

Це відправна точка. Деталі дивіться в розділах:

- [Джерела](./sources.md) — файли, змінні середовища, argv, об'єкти, віддалені джерела.
- [Валідація](./validation.md) — перевірка конфігурації за схемою під час запуску.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і зворотний виклик `onChange`.

## Ментальна модель {#the-mental-model}

Конфігурація є **багатошаровою**: кілька джерел об'єднуються в єдиний
типізований об'єкт. Пізніші джерела перевизначають попередні. За потреби
виконується валідація за схемою Zod.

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
    // …
  }
}
```

`get<T>(path, default?)` повертає типізоване значення за шляхом через
крапку. Якщо ключ відсутній, повертається значення за замовчуванням.

### Через декоратори {#through-decorators}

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

`@Config(path, default?)` впроваджує конкретне значення. `@InjectConfig()`
впроваджує повний об'єкт конфігурації.

Додаткові декоратори конфігурації:

| Декоратор                  | Дія                                                              |
| -------------------------- | ---------------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Схема Zod на рівні класу для піддерева конфігурації цього класу  |
| `@Configuration(prefix?)`  | Прив'язує клас до префікса конфігурації (автоматично заповнює поля) |
| `@ConfigWatch(path)`       | Метод запускається, коли змінюється відстежуваний шлях           |
| `@ConfigDefaults({...})`   | Надає значення за замовчуванням на рівні класу                   |
| `@ConfigProvider(name)`    | Позначає клас як власний постачальник конфігурації               |

## Навіщо валідувати під час запуску {#why-validate-at-boot}

Типізована схема для вашої конфігурації означає:

- **Неправильна конфігурація призводить до збою під час запуску**, а не
  під час першого виклику, якому потрібне хибне значення.
- **Типобезпека в коді** — `config.get('database.url')` повертає тип зі
  схеми, а не `string | undefined`.
- **Документація міститься в самій схемі** — читачі знають, яку конфігурацію
  приймає застосунок, просто переглянувши схему Zod.

## Коли що використовувати {#when-to-use-what}

| Підхід                    | Коли застосовувати                                                   |
| ------------------------- | -------------------------------------------------------------------- |
| `ConfigService.get(path)` | Читання кількох непов'язаних ключів; динамічні шляхи до ключів       |
| `@Config(path, default?)` | Класу потрібні одне або два конкретні значення                       |
| `@Configuration(prefix)`  | Клас є *типізованим представленням* піддерева конфігурації           |
| Константи часу компіляції | Значення часу компіляції, які не змінюються залежно від середовища   |

Для значень, що змінюються залежно від середовища, **завжди**
використовуйте конфігурацію — жорстко прописаний у коді `localhost:5432`
прив'язує вас до одного розгортання.

## Читайте далі {#read-on}

- [Джерела](./sources.md) — кожен тип джерела та що він приймає.
- [Валідація](./validation.md) — патерни схем і обробка помилок.
- [Гаряче перезавантаження](./hot-reload.md) — `ConfigWatcherService` і
  зворотний виклик `ConfigService.onChange()`.
