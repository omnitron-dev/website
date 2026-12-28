---
sidebar_position: 8
id: "ru/titan/di/circular-dependencies"
slug: "/ru/docs/titan/di/circular-dependencies"
title: "Циклические зависимости"
description: "Обнаружение, диагностика и разрыв циклов в графе DI."
locale: "ru"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Циклические зависимости {#circular-dependencies}

Циклическая зависимость — это цикл в графе конструкторов: конструктору A нужен B, а конструктору B нужен A. Контейнер не может создать ни один из них, пока не будет создан другой. Nexus обнаруживает это и выбрасывает ошибку `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Что вы видите {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Сообщение (сформированное инструментом форматирования практических ошибок Nexus) перечисляет каждый узел в цикле по порядку и предлагает способы исправления — вынести общий сервис, использовать ленивое внедрение, перейти на внедрение через свойства или применить `forwardRef()`.

## Почему циклы вредны {#why-cycles-are-bad}

Помимо того, что «контейнер не может выполнить свою работу»:

- **Порядок создания не определён.** Если A и B можно было бы создать в каком-то порядке, этот порядок начал бы влиять на семантику времени выполнения. Тесты проходят при одном порядке и падают при другом.
- **Хрупкий рефакторинг.** Метод переносится из A в B, и цикл внезапно замыкается. Сборка ломается, и никто не понимает почему.
- **Проблема архитектуры.** Два взаимно зависящих модуля обычно опираются на общую концепцию, о которой должны знать оба. Выделение её в отдельный модуль почти всегда является правильным решением.

## Три способа разорвать цикл {#three-ways-to-break-a-cycle}

### 1. Вынесение общей концепции {#1-extract-the-shared-concept}

Большинство циклов скрывают третью концепцию, которая должна стать самостоятельным модулем.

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

Это самое чистое решение. Третьей концепцией обычно выступает «справочник» (directory), «реестр» (registry), «контекст» (context) или «ядро» (core) предметной области.

### 2. Инверсия зависимости {#2-invert-the-dependency}

Если A и B действительно нужны друг другу во время выполнения, измените структуру так, чтобы зависимость в конструкторе шла в одном направлении:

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

### 3. Ленивое разрешение с помощью `@Lazy` или `resolveLazy` {#3-lazy-resolution-with-forwardref}

Используйте **декоратор свойства** `@Lazy(() => Token)` из `@omnitron-dev/titan/decorators` (или `container.resolveLazy(token)`), чтобы отложить разрешение провайдера до первого обращения к свойству:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` предназначен только для массива `imports` в модулях.** В Nexus функция `forwardRef(() => OtherModule)` возвращает саму стрелочную функцию и разворачивается только загрузчиком модулей внутри `@Module({ imports: [...] })`. Передача `forwardRef(() => AuthService)` в `@Inject(...)` регистрирует стрелочную функцию как буквальный DI-токен и приводит к ошибке `DependencyNotFoundError` во время выполнения. Для разрыва циклов между провайдерами используйте `@Lazy(() => AuthService)` на свойстве или `container.resolveLazy(token)` (в паре с `createLazyToken`).

Используйте ленивое разрешение с осторожностью — оно скрывает связи и делает граф зависимостей менее прозрачным, чем выделение общего сервиса.

## Циклы между модулями и циклы между провайдерами {#cycles-between-modules-vs-cycles-between-providers}

| Ошибка                         | Где возникает                  | Обнаружение                            |
| ------------------------------ | ------------------------------ | -------------------------------------- |
| Цикл импорта модулей           | `@Module({ imports: [...] })`  | Обнаружение модулей (при запуске)      |
| Цикл конструкторов провайдеров | Сигнатуры конструкторов        | Анализ графа контейнера                |

Обе ошибки выбрасываются при запуске. Обе указывают на цикл. Для обеих подходят одни и те же три способа исправления.

## Как избежать циклов на этапе проектирования {#avoiding-cycles-in-design}

### Разделяйте модули по слоям {#layer-your-modules}

Распределите модули по слоям: core (без доменных зависимостей), domain (зависит от core), feature (зависит от domain). Цикл указывает на нарушение границ слоёв.

| Слой | Примеры модулей | Направление зависимостей |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain и core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Общая инфраструктура |

Нижние слои могут импортироваться верхними, но никогда наоборот.

### Доменные типы в отдельном модуле {#domain-types-in-their-own-module}

Если и `UsersModule`, и `OrdersModule` нуждаются в типе `User`, поместите этот тип в `UsersTypesModule` (или в общий файл `domain/users.types`, который экспортирует только типы без провайдеров). Оба модуля будут импортировать типы, не завися от реализации друг друга.

## Диагностика цикла в большом графе {#diagnosing-a-cycle-in-a-large-graph}

Когда путь цикла длинный, используйте [DevTools](./devtools.md), чтобы визуализировать полный граф контейнера и наглядно найти цикл.
