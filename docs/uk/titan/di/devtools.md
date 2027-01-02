---
sidebar_position: 9
id: "uk/titan/di/devtools"
slug: "/uk/docs/titan/di/devtools"
title: "Інструменти розробника"
description: "Інспектування контейнера під час виконання — граф залежностей, продуктивність, знімки стану."
locale: "uk"
canonicalId: "titan/di/devtools"
canonicalSha256: "9a7bb485842587df"
---

# Інтроспекція контейнера {#container-introspection}

> **Історична довідка.** Експериментальний зневаджувач `DevToolsServer` / `DevToolsPlugin`
> (із власним мережевим протоколом) колись містився в
> `src/nexus/devtools.ts`. Він не мав жодного споживача і був **видалений**
> (NX-5); значення `NEXUS_FEATURES.DEVTOOLS` — `false`. Підшляху
> `@omnitron-dev/titan/nexus/devtools` не існує. Те, що збереглося — і про що
> розповідає ця сторінка — це експорт графа залежностей та система
> спостерігачів життєвого циклу, обидва з яких постачаються з основного
> модуля експорту `@omnitron-dev/titan/nexus`.

Ви все одно можете інспектувати запущений контейнер: які провайдери
зареєстровано, що від чого залежить, скільки часу займає розв'язання
залежностей, як виглядає граф у пам'яті.

## Дві речі, які ви можете інспектувати {#two-things-you-can-inspect}

1. **Граф залежностей** — `Container.exportGraph()` повертає граф
   провайдерів і залежностей, який можна візуалізувати у форматах DOT, Mermaid або JSON.
2. **Події життєвого циклу** — система спостерігачів надає дані про час
   розв'язання залежностей, використання пам'яті та журнал аудиту.

## Граф залежностей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер безпосередньо надає метод `exportGraph(options?)`. Він обходить
реєстрації контейнера та повертає стабільний об'єкт `DependencyGraph`
(визначений у `src/nexus/dependency-graph.ts`):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

Цей самий експорт лежить в основі команди `omnitron inspect <app> --graph`.
Три форматувальники (`exportToDot` / `exportToMermaid` / `exportToJson`)
експортуються з головного модуля nexus, тож ви можете візуалізувати граф
за допомогою Graphviz, Mermaid або передати JSON куди завгодно.

## Спостерігачі {#observers}

Інструменти розробника спираються на систему спостереження за життєвим
циклом у Nexus. Три вбудовані спостерігачі постачаються в `nexus/lifecycle.ts`:

| Спостерігач             | Призначення                                              |
| ----------------------- | -------------------------------------------------------- |
| `AuditObserver`         | Аудит кожної події життєвого циклу провайдера            |
| `MemoryObserver`        | Відстеження зростання споживання пам'яті на провайдера   |
| `PerformanceObserver`   | Відстеження часу розв'язання залежностей                 |

Прикріплюйте хуки розв'язання безпосередньо до активного `Container` за
допомогою `container.on(event, hook)` / `container.off(event, hook)` (або
`container.addLifecycleHook(...)`):

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` є автономним:** Кожен `Container` володіє приватним
> екземпляром `LifecycleManager` і у версії `v0.4.47` не відкриває методи
> `getLifecycleManager()` або `addObserver()`. Створення окремого
> `new LifecycleManager()` зі спостерігачами `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **не** отримуватиме автоматично події від
> наявного `Container`, якщо ви не пересилатимете події з `container.on(...)` до
> нього.

Подіями розв'язання є `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) та `ResolveFailed`
(`'resolve:failed'`) — дивіться повну карту `LifecycleEvent` у
`src/nexus/lifecycle.ts` для подій контейнера, екземпляра, модуля, кешу,
області видимості та проміжного ПЗ.

## Рекомендації для продакшену {#production-guidance}

Вмикайте спостерігачів лише тоді, коли:

- Діагностуєте конкретну проблему (повільний запуск, підозра на витік
  пам'яті, незрозуміле розв'язання залежності).
- Виконуєте застосунок у контрольованому середовищі із запасом ресурсів.
- На обмежений проміжок часу, після чого вимикайте їх.

Спостерігачі додають накладні витрати на кожне розв'язання та зберігають
дані про події, тому їхній вплив не є нульовим. Тривалі продакшен-процеси з
підключеними детальними спостерігачами поступово накопичуватимуть пам'ять —
підключайте їх на обмежене вікно часу, а потім відключайте.

## Антипатерни {#anti-patterns}

- **Залишати детальних спостерігачів увімкненими в продакшені за замовчуванням.**
  Це діагностичний інструмент, а не вимога середовища виконання.
- **Використання даних інтроспекції для ухвалення рішень під час виконання.** Граф
  і дані спостерігачів призначені *для діагностики людьми*, а не для програмного
  зчитування. Якщо вашому застосунку потрібно знати про власний DI-граф під час
  виконання, ви, ймовірно, заново винайшли конфігурацію в гіршому вигляді.

→ Назад до [Огляду DI](./overview.md).
