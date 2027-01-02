---
sidebar_position: 1
id: "uk/titan/modules-system/defining-modules"
slug: "/uk/docs/titan/modules-system/defining-modules"
title: "Визначення модулів"
description: "Одиниця композиції в Titan — що таке модуль, як він компонується та як проєктувати його вдало."
locale: "uk"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Визначення модулів {#defining-modules}

Модуль — це одиниця композиції в Titan. Це клас із декоратором
`@Module`, який оголошує три набори:

- **`providers`** — те, що цей модуль *додає* до контейнера.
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

Це вся зовнішня поверхня для більшості модулів.

## Правило видимості {#the-visibility-rule}

Провайдер видимий для:

1. **Інших провайдерів у тому ж модулі** — завжди.
2. **Провайдерів у модулях, що імпортують цей модуль** — лише якщо
   провайдер перелічено в `exports`.

Провайдер, який є в `providers`, але відсутній в `exports`, є **приватним для модуля**.
Його можуть інжектувати сервіси в цьому модулі, але інший
модуль, який імпортує цей, не може його бачити.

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

Це те саме правило інкапсуляції, яке надають модулі в будь-якій модульній
системі. Користуйтеся ним. Модуль, який експортує все, складніше рефакторити,
ніж модуль, що експортує лише свій публічний інтерфейс.

## Правило композиції {#the-composition-rule}

`imports` є транзитивним в одному напрямку: якщо `A` імпортує `B`, то `A`
може використовувати експорти `B`. Проте він **не** є транзитивним крізь рівні — якщо `A`
імпортує `B`, а `B` імпортує `C`, то `A` не бачить автоматично
експорти `C`, доки `B` не реекспортує їх.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Використовуйте реекспорт тоді, коли хочете *включити* залежність до свого публічного
контракту. Інакше модулі-імпортери мають напряму імпортувати те, що їм потрібно.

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

Прочитайте структуру згори донизу:

- `UsersRepository` є приватним для модуля. Він містить інжектований
  `ConfigService` (видимий, оскільки ми імпортували `ConfigModule`).
- `UsersService` експортується. Він залежить від `UsersRepository` (той самий
  модуль) та `LoggerService` (імпортований).
- `UsersModule` експортує `UsersService`, щоб інші модулі, які імпортують
  `UsersModule`, могли його інжектувати.

## Кореневий модуль {#the-root-module}

Один модуль особливий: той, який ви передаєте в `Application.create`. Це
**кореневий** модуль. Транзитивні `imports` кореневого модуля формують увесь
контейнер.

Кореневий модуль зазвичай не має власних провайдерів — він лише компонує
інші модулі:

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

Це стійка домовленість. Вона означає, що кореневий модуль є
«маніфестом» вашого застосунку — відкрийте `AppModule`, і ви побачите,
з чого складається застосунок.

## Статичні та динамічні модулі {#static-vs-dynamic-modules}

Наведений вище приклад — це **статичний модуль**: він має фіксовану структуру,
оголошену під час визначення класу. Більшість модулів у вашій кодовій базі
будуть статичними.

**Динамічний модуль** створюється статичним методом `forRoot()` /
`forFeature()`, який повертає `DynamicModule`. Динамічні модулі
приймають конфігурацію:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Докладніше дивіться в розділі [Динамічні модулі](./dynamic-modules.md).

## Ідентичність модуля {#module-identity}

Модулі ідентифікуються за **посиланням на клас**, а не за назвою. Подвійний імпорт
того самого класу модуля нічого не змінює — фреймворк виконує дедуплікацію.
Імпорт двох *різних* класів, які обидва експортують один і той самий клас провайдера,
спричиняє конфлікт — контейнер викине чітку помилку під час реєстрації.

Це означає, що ви не можете мати два `UsersModule` в одному
застосунку. Якщо ви хочете поєднати два непов’язані сервіси, які обидва
керують «користувачами», дайте модулям різні назви.

## Принципи вдалого проєктування {#designing-well}

Кілька практичних правил, які окупаються в міру зростання кодової бази:

### Один модуль на один обмежений контекст {#one-module-per-bounded-context}

Групуйте сервіси за концепцією предметної області, яку вони обслуговують, а не за технічним
шаром. `UsersModule` містить `UsersService`, `UsersRepository` та
`UsersValidator`. Він **не** містить `EmailService`, навіть якщо
модуль користувачів надсилає вітальні листи — це належить до `NotificationsModule`,
який імпортує `UsersModule`.

Модуль, який розростається понад 5–10 провайдерів, зазвичай є двома модулями,
що маскуються під один. Розділіть його.

### Зберігайте `exports` мінімальним {#keep-exports-minimal}

Якщо провайдеру не потрібно бути видимим за межами модуля, не
експортуйте його. Менші поверхні експорту легше рефакторити.

### Уникайте циклічних імпортів {#avoid-circular-imports}

Якщо `A` імпортує `B`, а `B` імпортує `A`, обидва модулі потрібно
реструктурувати. Фреймворк виявить це під час запуску й викине помилку з
чітким шляхом циклу. Поширені способи виправлення:

- Виділити третій модуль, від якого залежать і `A`, і `B`.
- Використати спільний інтерфейс в окремому модулі, який реалізують обидва модулі.

Дивіться [Циклічні залежності](../di/circular-dependencies.md).

### Об’єднуйте пов’язані інфраструктурні модулі за допомогою `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` — кращий підхід, ніж вимагати від кожного
клієнта самостійно підключати `JwtSigner` і `JwtVerifier`. Надавайте
високорівневу точку входу, яка компонує низькорівневі провайдери.
