---
sidebar_position: 8
id: "uk/titan/di/circular-dependencies"
slug: "/uk/docs/titan/di/circular-dependencies"
title: "Циклічні залежності"
description: "Виявлення, діагностика та розривання циклів у графі DI."
locale: "uk"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Циклічні залежності {#circular-dependencies}

Циклічна залежність — це цикл у графі конструкторів: конструктор A потребує B, а конструктор B потребує A. Контейнер не може створити жоден із них, доки інший іще не створений. Nexus виявляє таку ситуацію та викидає `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Що ви бачите {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Повідомлення (сформоване засобом форматування практичних помилок Nexus) перелічує кожен вузол у циклі по порядку та наводить способи виправлення — виокремити спільний сервіс, використати ліниве впровадження, перейти на впровадження через властивості або застосувати `forwardRef()`.

## Чому цикли — це погано {#why-cycles-are-bad}

Окрім того, що «контейнер не може виконати свою роботу»:

- **Порядок створення не визначений.** Навіть якби A і B можна було створити в певному порядку, цей порядок просочився б у семантику часу виконання. Тести проходили б за одного порядку і падали за іншого.
- **Крихкий рефакторинг.** Метод переноситься з A до B, і цикл несподівано замикається. Збірка ламається, і ніхто не розуміє чому.
- **Архітектурний недолік.** Два модулі, що залежать один від одного, зазвичай мають спільну концепцію, про яку мають знати обидва. Виокремлення цієї концепції майже завжди є правильним рішенням.

## Три способи розірвати цикл {#three-ways-to-break-a-cycle}

### 1. Виокремте спільну концепцію {#1-extract-the-shared-concept}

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

Це найчистіше виправлення. Третьою концепцією зазвичай виступає «каталог» (directory), «реєстр» (registry), «контекст» (context) або «ядро» (core) домену.

### 2. Інвертуйте залежність {#2-invert-the-dependency}

Якщо A і B справді потребують одне одного під час виконання, змініть структуру так, щоб залежність у конструкторі була спрямована в один бік:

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

### 3. Ліниве розв'язання через `@Lazy` або `resolveLazy` {#3-lazy-resolution-with-forwardref}

Використовуйте **декоратор властивості** `@Lazy(() => Token)` із `@omnitron-dev/titan/decorators` (або `container.resolveLazy(token)`), щоб відкласти розв'язання провайдера до першого звернення до властивості:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` призначений лише для `imports` модуля.** У Nexus `forwardRef(() => OtherModule)` повертає саму стрілкову функцію й розгортається тільки завантажувачем модулів усередині `@Module({ imports: [...] })`. Передача `forwardRef(() => AuthService)` до `@Inject(...)` реєструє стрілкову функцію як буквальний DI-токен і призводить до помилки `DependencyNotFoundError` під час виконання. Натомість для циклів між провайдерами використовуйте `@Lazy(() => AuthService)` на властивості або `container.resolveLazy(token)` (у парі з `createLazyToken`).

Використовуйте ліниве розв'язання ощадливо — воно приховує зв'язки та ускладнює відстеження графа залежностей порівняно з виокремленням спільного сервісу.

## Цикли між модулями та цикли між провайдерами {#cycles-between-modules-vs-cycles-between-providers}

| Помилка | Де виникає | Виявлення |
| --- | --- | --- |
| Цикл імпортів модулів | `@Module({ imports: [...] })` | Виявлення модулів (під час запуску) |
| Цикл конструкторів провайдерів | Сигнатури конструкторів | Аналіз графа контейнера |

Обидва випадки викидають помилку під час запуску. Обидва вказують цикл. Обидва мають ті самі три способи виправлення.

## Уникнення циклів під час проєктування {#avoiding-cycles-in-design}

### Розділяйте модулі на шари {#layer-your-modules}

Розподіліть модулі по шарах: ядро (без доменних залежностей), домен (залежить від ядра), функціональність (залежить від домену). Цикл свідчить про порушення ієрархії шарів.

| Шар | Приклади модулів | Напрямок залежностей |
| --- | --- | --- |
| Функціональність (Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | Домен і ядро |
| Домен (Domain) | `AuthModule` | Ядро |
| Ядро (Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Спільна інфраструктура |

Нижчі шари можуть імпортуватися вищими шарами, але ніколи навпаки.

### Доменні типи в окремому модулі {#domain-types-in-their-own-module}

Якщо і `UsersModule`, і `OrdersModule` потребують типу `User`, винесіть цей тип у `UsersTypesModule` (або у спільний файл `domain/users.types`, який експортує лише типи без провайдерів). Обидва модулі імпортують типи, не залежачи від реалізації.

## Діагностика циклу у великому графі {#diagnosing-a-cycle-in-a-large-graph}

Коли шлях циклу довгий, скористайтеся [DevTools](./devtools.md), щоб побудувати повний граф контейнера та візуально знайти цикл.
