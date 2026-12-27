---
sidebar_position: 8
id: "uk/titan/di/circular-dependencies"
slug: "/uk/docs/titan/di/circular-dependencies"
title: "Циклічні залежності"
description: "Виявляйте, діагностуйте та розривайте цикли в графі DI."
locale: "uk"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Циклічні залежності {#circular-dependencies}

Циклічна залежність — це цикл у графі конструкторів: конструктор A потребує B, а конструктор B потребує A. Контейнер не може створити жоден із них, поки не створено інший. Nexus виявляє це та викидає `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Що ви бачите {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Повідомлення (сформоване засобом форматування практичних помилок у Nexus) почергово називає кожен вузол у циклі та перелічує способи виправлення — виокремити спільний сервіс, використати ліниве впровадження, перейти до впровадження у властивості або застосувати `forwardRef()`.

## Чому цикли — це погано {#why-cycles-are-bad}

Окрім того, що «контейнер не може виконати свою роботу»:

- **Порядок створення не визначено.** Якби і A, і B можна було створити в певному порядку, цей порядок просочився б у семантику часу виконання. Тести проходили б за одного порядку і падали за іншого.
- **Рефакторинг стає крихким.** Метод переноситься з A до B, і цикл раптово замикається. Збірка ламається, і ніхто не знає чому.
- **Архітектурний недолік.** Два модулі, що взаємно залежать один від одного, зазвичай мають спільну концепцію, про яку мають знати обидва. Виокремлення її майже завжди є правильним рішенням.

## Три способи розірвати цикл {#three-ways-to-break-a-cycle}

### 1. Виокреміть спільну концепцію {#1-extract-the-shared-concept}

Більшість циклів приховують третю концепцію, яка має бути окремим модулем.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

Це найчистіше рішення. Третьою концепцією зазвичай є «каталог» (directory), «реєстр» (registry), «контекст» (context) або «ядро» (core) домену.

### 2. Інвертуйте залежність {#2-invert-the-dependency}

Якщо A і B справді потребують одне одного під час виконання, реструктуруйте їх так, щоб залежність у конструкторі була односпрямованою:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Ліниве розв'язання через `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` відкладає розв'язання посилання до першого використання, розриваючи цикл під час створення:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Контейнер розв'язує `AuthService` у момент першого *звернення* до поля, а не під час створення `UsersService`. Використовуйте це обережно — такий підхід приховує зв'язки; майбутнім читачам коду буде складно простежити граф.

Ліниві токени (`createLazyToken`) служать тій самій меті, але мають інший API.

## Цикли між модулями vs цикли між провайдерами {#cycles-between-modules-vs-cycles-between-providers}

| Помилка                        | Де виникає                     | Виявлення                              |
| ------------------------------ | ------------------------------ | -------------------------------------- |
| Цикл імпорту модулів           | `@Module({ imports: [...] })`  | Виявлення модулів (під час запуску)    |
| Цикл конструкторів провайдерів | Сигнатури конструкторів        | Аналіз графа контейнера                |

Обидва типи викидають помилку під час запуску. Обидва вказують цикл. Обидва мають ті самі три способи виправлення.

## Як уникати циклів під час проєктування {#avoiding-cycles-in-design}

### Розділяйте модулі на шари {#layer-your-modules}

Упорядкуйте модулі за шарами: core (без доменних залежностей), domain (залежить від core), feature (залежить від domain). Цикл свідчить про порушення шарування.

| Шар | Приклади модулів | Напрямок залежностей |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Домен і ядро (Domain та core) |
| Domain | `AuthModule` | Ядро (Core) |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Спільна інфраструктура |

Нижчі шари можуть імпортуватися вищими шарами, але ніколи навпаки.

### Доменні типи у власному модулі {#domain-types-in-their-own-module}

Якщо і `UsersModule`, і `OrdersModule` потрібен тип `User`, винесіть цей тип у `UsersTypesModule` (або у спільний файл `domain/users.types`, який експортує типи без жодних провайдерів). Обидва модулі імпортують типи, не залежачи від реалізації.

## Діагностика циклу у великому графі {#diagnosing-a-cycle-in-a-large-graph}

Коли шлях циклу довгий, скористайтеся [DevTools](./devtools.md), щоб візуалізувати повний граф контейнера та наочно знайти цикл.
