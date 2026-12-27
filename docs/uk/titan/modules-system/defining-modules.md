---
sidebar_position: 1
id: "uk/titan/modules-system/defining-modules"
slug: "/uk/docs/titan/modules-system/defining-modules"
title: "Визначення модулів"
description: "Одиниця композиції в Titan — що таке модуль, як він компонується та як правильно проєктувати модулі."
locale: "uk"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Визначення модулів {#defining-modules}

Модуль є одиницею композиції в Titan. Це клас із декоратором `@Module`, який оголошує три набори:

- **`providers`** — те, що цей модуль *надає* контейнеру.
- **`imports`** — те, від чого цей модуль *залежить* в інших модулях.
- **`exports`** — те, що цей модуль *відкриває* для модулів, які його імпортують.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Для більшості модулів це вся поверхня інтерфейсу.

## Правило видимості {#the-visibility-rule}

Провайдер видимий для:

1. **Інших провайдерів у тому самому модулі** — завжди.
2. **Провайдерів у модулях, які імпортують цей модуль** — лише якщо провайдер перелічений в `exports`.

Провайдер, зазначений у `providers`, але не в `exports`, є **приватним для модуля**. Його можуть інжектувати сервіси в цьому модулі, але інший модуль, що імпортує цей, не може його бачити.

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

Це те саме правило інкапсуляції, яке надають модулі в будь-якій модульній системі. Користуйтеся ним. Модуль, який експортує все, складніше рефакторити, ніж модуль, що експортує лише свій публічний інтерфейс.

## Правило композиції {#the-composition-rule}

`imports` є транзитивним в одному напрямку: якщо `A` імпортує `B`, то `A` може використовувати експорти `B`. Він **не** є наскрізно транзитивним — якщо `A` імпортує `B`, а `B` імпортує `C`, то `A` не бачить експорти `C` автоматично, якщо тільки `B` не реекспортує їх.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Використовуйте реекспорт, коли хочете *включити* залежність у свій публічний контракт. В іншому разі модулі-імпортери повинні напряму імпортувати те, що їм потрібно.

## Повний приклад {#a-complete-example}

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

Розгляньмо структуру зверху вниз:

- `UsersRepository` є приватним для модуля. Він зберігає інжектований `ConfigService` (видимий, оскільки ми імпортували `ConfigModule`).
- `UsersService` експортується. Він залежить від `UsersRepository` (той самий модуль) і `LoggerService` (імпортований).
- `UsersModule` експортує `UsersService`, щоб інші модулі, які імпортують `UsersModule`, могли його інжектувати.

## Кореневий модуль {#the-root-module}

Один модуль є особливим: той, який ви передаєте в `Application.create`. Це **кореневий** модуль. Транзитивні `imports` кореневого модуля формують увесь контейнер.

Кореневий модуль зазвичай не має власних провайдерів — він лише компонує інші модулі:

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

Це стійка домовленість. Вона означає, що кореневий модуль є «маніфестом» вашого застосунку — відкрийте `AppModule`, і ви побачите, з чого складається застосунок.

## Статичні та динамічні модулі {#static-vs-dynamic-modules}

Наведений вище приклад — це **статичний модуль**: він має фіксовану структуру, оголошену під час визначення класу. Більшість модулів у вашій кодовій базі будуть статичними.

**Динамічний модуль** створюється статичним методом `forRoot()` / `forFeature()`, який повертає `DynamicModule`. Динамічні модулі приймають конфігурацію:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Докладніше див. у розділі [Динамічні модулі](./dynamic-modules.md).

## Ідентичність модуля {#module-identity}

Модулі ідентифікуються за **посиланням на клас**, а не за назвою. Повторний імпорт того самого класу модуля не виконує жодної дії — фреймворк виконує дедуплікацію. Імпорт двох *різних* класів, які обидва експортують один і той самий клас провайдера, спричиняє конфлікт — контейнер викине чітку помилку під час реєстрації.

Це означає, що в одному застосунку не може бути двох модулів `UsersModule`. Якщо вам потрібно скомпонувати два непов'язані сервіси, які обидва керують «користувачами», дайте модулям різні назви.

## Рекомендації щодо проєктування {#designing-well}

Кілька практичних правил, які окупаються в міру зростання кодової бази:

### Один модуль на обмежений контекст {#one-module-per-bounded-context}

Групуйте сервіси за предметною концепцією, яку вони обслуговують, а не за технічним шаром. `UsersModule` містить `UsersService`, `UsersRepository` та `UsersValidator`. Він **не** містить `EmailService`, навіть якщо модуль користувачів надсилає вітальні листи — це належить до `NotificationsModule`, який імпортує `UsersModule`.

Модуль, що розростається понад 5–10 провайдерів, зазвичай є двома модулями під виглядом одного. Розділяйте його.

### Мінімізуйте `exports` {#keep-exports-minimal}

Якщо провайдер не повинен бути видимим за межами модуля, не експортуйте його. Меншу поверхню експорту легше рефакторити.

### Уникайте циклічних імпортів {#avoid-circular-imports}

Якщо `A` імпортує `B`, а `B` імпортує `A`, обидва модулі потрібно реструктуризувати. Фреймворк виявить це під час запуску й викине помилку з чітким шляхом циклу. Поширені рішення:

- Винести третій модуль, від якого залежать і `A`, і `B`.
- Використати спільний інтерфейс в окремому модулі, який реалізують обидва модулі.

Див. [Циклічні залежності](../di/circular-dependencies.md).

### Об'єднуйте пов'язані інфраструктурні модулі через `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` краще, ніж вимагати від кожного місця виклику самостійно підключати `JwtSigner` і `JwtVerifier`. Надайте високорівневу точку входу, яка компонує низькорівневі провайдери.
