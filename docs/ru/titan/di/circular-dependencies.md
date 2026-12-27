---
sidebar_position: 8
id: "ru/titan/di/circular-dependencies"
slug: "/ru/docs/titan/di/circular-dependencies"
title: "Циклические зависимости"
description: "Обнаружение, диагностика и разрыв циклов в графе DI."
locale: "ru"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Циклические зависимости {#circular-dependencies}

Циклическая зависимость — это цикл в графе конструкторов: конструктору A
требуется B, а конструктору B требуется A. Контейнер не может создать ни
один из них без того, чтобы другой уже был создан. Nexus обнаруживает это
и выбрасывает `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Что вы видите {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Сообщение (сформированное форматером практических ошибок Nexus)
перечисляет все узлы в цикле по порядку и предлагает способы исправления —
выделить общий сервис, использовать ленивое внедрение, перейти на внедрение
через свойства или применить `forwardRef()`.

## Почему циклы вредны {#why-cycles-are-bad}

Помимо того, что «контейнер не может выполнить свою работу»:

- **Порядок конструирования не определён.** Если бы и A, и B можно было
  создать в некотором порядке, этот порядок просочился бы в семантику
  времени выполнения. Тесты проходят при одном порядке и падают при
  другом.
- **Рефакторинг становится хрупким.** Метод перемещается из A в B, и цикл
  внезапно замыкается. Сборка ломается, и никто не понимает почему.
- **Признак проблем в архитектуре.** Два взаимно зависящих модуля обычно
  разделяют общую концепцию, о которой нужно знать обоим. Вынести её —
  почти всегда правильное решение.

## Три способа разорвать цикл {#three-ways-to-break-a-cycle}

### 1. Выделите общую концепцию {#1-extract-the-shared-concept}

Большинство циклов скрывают третью концепцию, которая должна быть
вынесена в отдельный модуль.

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

Это самое чистое решение. Третьей концепцией обычно выступает «каталог»,
«реестр», «контекст» или «ядро» предметной области.

### 2. Инвертируйте зависимость {#2-invert-the-dependency}

Если A и B действительно нужны друг другу во время выполнения, измените
структуру так, чтобы зависимость в конструкторах была однонаправленной:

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

### 3. Ленивое разрешение с помощью `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` откладывает разрешение ссылки до первого использования,
разрывая цикл на этапе конструирования:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Контейнер разрешает `AuthService` при первом *обращении* к полю, а не
при конструировании `UsersService`. Используйте этот приём экономно — он
скрывает связи, и будущим читателям кода будет сложнее отследить граф.

Ленивые токены (`createLazyToken`) служат той же цели, но предоставляют
другой API.

## Циклы между модулями и циклы между провайдерами {#cycles-between-modules-vs-cycles-between-providers}

| Ошибка | Где возникает | Обнаружение |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Цикл импорта модулей | `@Module({ imports: [...] })` | Обнаружение модулей (при запуске) |
| Цикл конструкторов провайдеров | Сигнатуры конструкторов | Анализ графа контейнера |

Обе ошибки выбрасываются при запуске. Обе перечисляют цикл. Для обеих
применяются одни и те же три способа исправления.

## Предотвращение циклов при проектировании {#avoiding-cycles-in-design}

### Разделите модули по слоям {#layer-your-modules}

Распределите модули по слоям: ядро (без доменных зависимостей), домен
(зависит от ядра), фичи (зависят от домена). Цикл означает нарушение
иерархии слоёв.

| Слой | Примеры модулей | Направление зависимостей |
| --- | --- | --- |
| Фичи | `BillingModule`, `UsersModule`, `OrdersModule` | Домен и ядро |
| Домен | `AuthModule` | Ядро |
| Ядро | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Общая инфраструктура |

Нижние слои могут импортироваться верхними слоями, но никогда наоборот.

### Доменные типы в отдельном модуле {#domain-types-in-their-own-module}

Если и `UsersModule`, и `OrdersModule` нуждаются в типе `User`, поместите
его в модуль `UsersTypesModule` (или в общий файл `domain/users.types`,
который экспортирует типы, но не провайдеры). Оба модуля импортируют типы,
не завися от реализации.

## Диагностика цикла в большом графе {#diagnosing-a-cycle-in-a-large-graph}

Когда путь цикла длинный, используйте [DevTools](./devtools.md), чтобы
отрисовать полный граф контейнера и визуально найти цикл.
