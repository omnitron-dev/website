---
sidebar_position: 1
id: "ru/titan/modules-system/defining-modules"
slug: "/ru/docs/titan/modules-system/defining-modules"
title: "Определение модулей"
description: "Единица композиции в Titan — что такое модуль, как он компонуется и как правильно проектировать модули."
locale: "ru"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Определение модулей {#defining-modules}

Модуль — это единица композиции в Titan. Он представляет собой класс с
декоратором `@Module`, который объявляет три множества:

- **`providers`** — что этот модуль *добавляет* в контейнер.
- **`imports`** — от каких других модулей этот модуль *зависит*.
- **`exports`** — что этот модуль *предоставляет* импортирующим его модулям.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Этим ограничивается интерфейс большинства модулей.

## Правило видимости {#the-visibility-rule}

Провайдер виден:

1. **Другим провайдерам в том же модуле** — всегда.
2. **Провайдерам в модулях, импортирующих этот модуль** — только если
   провайдер указан в `exports`.

Провайдер, указанный в `providers`, но отсутствующий в `exports`, является **приватным для модуля**.
Его можно внедрить в сервисы этого модуля, но другой модуль,
импортирующий данный, его не увидит.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Это то же правило инкапсуляции, которое дают модули в любой модульной
системе. Пользуйтесь им. Модуль, который экспортирует всё, сложнее
рефакторить, чем модуль, который экспортирует только свой публичный интерфейс.

## Правило композиции {#the-composition-rule}

`imports` транзитивен в одном направлении: если `A` импортирует `B`, то `A`
может использовать экспорты `B`. При этом он **не** транзитивен по цепочке —
если `A` импортирует `B`, а `B` импортирует `C`, то `A` не получает
автоматического доступа к экспортам `C`, если только `B` не реэкспортирует их.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Используйте реэкспорт, когда хотите *включить* зависимость в свой публичный
контракт. В остальных случаях импортирующие модули должны импортировать
необходимое напрямую.

## Полный пример {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Разберём структуру сверху вниз:

- `UsersRepository` является приватным для модуля. В нём хранится внедрённый
  `ConfigService` (он виден, потому что мы импортировали `ConfigModule`).
- `UsersService` экспортируется. Он зависит от `UsersRepository` (из того же
  модуля) и `LoggerService` (импортированного).
- `UsersModule` экспортирует `UsersService`, чтобы другие модули,
  импортирующие `UsersModule`, могли его внедрять.

## Корневой модуль {#the-root-module}

Один модуль занимает особое место — тот, который вы передаёте в `Application.create`. Это
**корень** приложения. Транзитивные `imports` корневого модуля формируют весь
контейнер.

У корневого модуля обычно нет собственных провайдеров — он лишь объединяет
остальные:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Это устоявшееся соглашение. Оно означает, что корневой модуль служит
«манифестом» вашего приложения: достаточно открыть `AppModule`, чтобы увидеть, из чего
состоит приложение.

## Статические и динамические модули {#static-vs-dynamic-modules}

Пример выше — это **статический модуль**: у него фиксированная структура,
объявленная на этапе определения класса. Большинство модулей в вашей кодовой
базе будут статическими.

**Динамический модуль** создаётся с помощью статического метода `forRoot()` /
`forFeature()`, который возвращает `DynamicModule`. Динамические модули
принимают конфигурацию:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Подробнее см. в разделе [Динамические модули](./dynamic-modules.md).

## Идентичность модулей {#module-identity}

Модули идентифицируются по **ссылке на класс**, а не по имени. Повторный
импорт одного и того же класса модуля ничего не делает — фреймворк выполняет
дедупликацию. Импорт двух *разных* классов, которые оба экспортируют один и тот же
класс провайдера, вызывает конфликт — контейнер выбросит понятную ошибку на
этапе регистрации.

Это означает, что в одном приложении не может быть двух модулей `UsersModule`.
Если вам нужно объединить два несвязанных сервиса, которые оба управляют
«пользователями», дайте модулям разные имена.

## Правила хорошего проектирования {#designing-well}

Несколько практических правил, которые окупаются по мере роста кодовой базы:

### Один модуль на один ограниченный контекст {#one-module-per-bounded-context}

Группируйте сервисы по концепции предметной области, которую они обслуживают, а не по
техническому слою. `UsersModule` содержит `UsersService`, `UsersRepository` и
`UsersValidator`. Он **не** содержит `EmailService`, даже если модуль
пользователей отправляет приветственные письма — это относится к `NotificationsModule`,
который `UsersModule` импортирует.

Модуль, разросшийся более чем до 5–10 провайдеров, обычно представляет собой
два модуля, маскирующихся под один. Разделяйте.

### Делайте `exports` минимальными {#keep-exports-minimal}

Если провайдер не должен быть виден за пределами модуля, не
экспортируйте его. Меньшую поверхность экспорта проще рефакторить.

### Избегайте циклических импортов {#avoid-circular-imports}

Если `A` импортирует `B`, а `B` импортирует `A`, оба модуля необходимо
перестроить. Фреймворк обнаружит это при запуске и выбросит ошибку с
точным путём цикла. Типичные способы исправления:

- Вынести третий модуль, от которого зависят и `A`, и `B`.
- Использовать общий интерфейс в отдельном модуле, который реализуют оба.

См. [Циклические зависимости](../di/circular-dependencies.md).

### Объединяйте связанные инфраструктурные модули через `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` лучше, чем требовать от каждого
вызывающего кода самостоятельно связывать `JwtSigner` и `JwtVerifier`. Предоставьте
высокоуровневую точку входа, которая компонует низкоуровневые провайдеры.
