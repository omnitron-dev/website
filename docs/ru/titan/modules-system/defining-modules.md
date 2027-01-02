---
sidebar_position: 1
id: "ru/titan/modules-system/defining-modules"
slug: "/ru/docs/titan/modules-system/defining-modules"
title: "Определение модулей"
description: "Единица композиции в Titan — что такое модуль, как он компонуется и как правильно проектировать модули."
locale: "ru"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Определение модулей {#defining-modules}

Модуль — это единица композиции в Titan. Он представляет собой класс с
декоратором `@Module`, который объявляет три множества:

- **`providers`** — то, что этот модуль *добавляет* в контейнер.
- **`imports`** — то, от чего этот модуль *зависит* в других модулях.
- **`exports`** — то, что этот модуль *открывает* импортирующим модулям.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Для большинства модулей этим их интерфейс и исчерпывается.

## Правило видимости {#the-visibility-rule}

Провайдер виден:

1. **Другим провайдерам в том же модуле** — всегда.
2. **Провайдерам в модулях, импортирующих этот модуль** — только если
   провайдер указан в `exports`.

Провайдер, указанный в `providers`, но отсутствующий в `exports`, является **приватным для модуля**.
Сервисы этого модуля могут внедрять его, но другой модуль, который
импортирует данный, не сможет его увидеть.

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

Это то же самое правило инкапсуляции, которое предоставляют модули в любой
модульной системе. Используйте его. Модуль, экспортирующий всё подряд,
сложнее рефакторить, чем модуль, который экспортирует только свой публичный интерфейс.

## Правило композиции {#the-composition-rule}

`imports` работает в одном направлении: если `A` импортирует `B`, то `A`
может использовать экспорты `B`. Это правило **не** транзитивно — если `A`
импортирует `B`, а `B` импортирует `C`, то `A` не видит экспорты `C`
автоматически, если только `B` их не реэкспортирует.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Реэкспортируйте зависимость тогда, когда хотите *включить* её в свой публичный
контракт. В остальных случаях импортирующие модули должны импортировать то, что им нужно, напрямую.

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
    this.logger.info({ id }, 'findById');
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

- `UsersRepository` приватен для модуля. В нём хранится внедрённый
  `ConfigService` (видимый, поскольку мы импортировали `ConfigModule`).
- `UsersService` экспортируется. Он зависит от `UsersRepository` (из того же
  модуля) и `LoggerService` (импортированного).
- `UsersModule` экспортирует `UsersService`, чтобы другие модули, импортирующие
  `UsersModule`, могли его внедрять.

## Корневой модуль {#the-root-module}

Один модуль является особенным — тот, который вы передаёте в `Application.create`. Это
**корень**. Транзитивные `imports` корневого модуля образуют весь
контейнер целиком.

Обычно у корневого модуля нет собственных провайдеров — он лишь компонует
остальные:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Это устойчивое соглашение. Оно означает, что корневой модуль служит
«манифестом» вашего приложения — откройте `AppModule`, и вы увидите, из чего
состоит приложение.

## Статические и динамические модули {#static-vs-dynamic-modules}

Приведённый выше пример — это **статический модуль**: он имеет фиксированную структуру,
объявленную на этапе определения класса. Большинство модулей в вашей кодовой базе будут
статическими.

**Динамический модуль** создаётся с помощью статического метода `forRoot()` /
`forFeature()`, который возвращает `DynamicModule`. Динамические модули
принимают конфигурацию:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Подробности см. в разделе [Динамические модули](./dynamic-modules.md).

## Идентичность модулей {#module-identity}

Модули идентифицируются по **ссылке на класс**, а не по имени. Повторный импорт
одного и того же класса модуля ничего не делает — фреймворк выполняет дедупликацию.
Импорт двух *разных* классов, оба из которых экспортируют один и тот же класс
провайдера, вызывает конфликт — контейнер выбросит понятную ошибку на этапе регистрации.

Это означает, что в одном приложении не может быть двух `UsersModule`.
Если вам нужно скомпоновать два несвязанных сервиса, оба из которых
управляют «пользователями», дайте модулям разные имена.

## Хорошее проектирование {#designing-well}

Несколько практических правил, которые окупаются по мере роста кодовой базы:

### Один модуль на ограниченный контекст {#one-module-per-bounded-context}

Группируйте сервисы по доменной концепции, которую они обслуживают, а не по техническому
слою. `UsersModule` содержит `UsersService`, `UsersRepository` и
`UsersValidator`. Он **не** содержит `EmailService`, даже если
модуль пользователей отправляет приветственные письма — место этому сервису в `NotificationsModule`,
который импортирует `UsersModule`.

Модуль, разросшийся сверх 5–10 провайдеров, обычно представляет собой два модуля,
маскирующихся под один. Разделяйте его.

### Держите `exports` минимальными {#keep-exports-minimal}

Если провайдер не обязан быть видимым за пределами модуля, не
экспортируйте его. Меньший экспортный интерфейс проще рефакторить.

### Избегайте циклических импортов {#avoid-circular-imports}

Если `A` импортирует `B`, а `B` импортирует `A`, оба модуля необходимо
перестроить. Фреймворк обнаружит это при запуске и выбросит ошибку с
понятным путём цикла. Типичные способы исправления:

- Выделите третий модуль, от которого зависят и `A`, и `B`.
- Используйте общий интерфейс в отдельном модуле, который реализуют оба модуля.

См. [Циклические зависимости](../di/circular-dependencies.md).

### Объединяйте связанные инфраструктурные модули с помощью `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` лучше, чем требовать от каждого
вызывающего кода самостоятельно связывать `JwtSigner` и `JwtVerifier`. Предоставляйте
высокоуровневую точку входа, которая компонует низкоуровневые провайдеры.
