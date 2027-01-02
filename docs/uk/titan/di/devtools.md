---
sidebar_position: 9
id: "uk/titan/di/devtools"
slug: "/uk/docs/titan/di/devtools"
title: "Інструменти розробника (DevTools)"
description: "Інспектування контейнера під час виконання — граф залежностей, продуктивність, знімки стану."
locale: "uk"
canonicalId: "titan/di/devtools"
canonicalSha256: "221148b13507aad1"
---

# Інтроспекція контейнера {#container-introspection}

> **Історія.** Експериментальний зневаджувач `DevToolsServer` / `DevToolsPlugin`
> (із власним мережевим протоколом) колись містився в
> `src/nexus/devtools.ts`. Він не мав жодного споживача і був **видалений**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` має значення `false`. Підшляху
> `@omnitron-dev/titan/nexus/devtools` не існує. Те, що збереглося — і
> що документує ця сторінка — це експорт графа залежностей та
> система спостерігачів життєвого циклу, які постачаються з головного
> barrel-файлу `@omnitron-dev/titan/nexus`.

Ви все ще можете проводити інтроспекцію запущеного контейнера: які провайдери
зареєстровані, що від чого залежить, скільки часу займає розв'язання, як
виглядає граф у пам'яті.

## Дві речі, які ви можете інспектувати {#two-things-you-can-inspect}

1. **Граф залежностей** — `Container.exportGraph()` повертає
   граф провайдерів/залежностей, який можна візуалізувати як DOT, Mermaid або JSON.
2. **Події життєвого циклу** — система спостерігачів розкриває час
   розв'язання, використання пам'яті та журнал аудиту.

## Граф залежностей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер надає `exportGraph(options?)` безпосередньо. Він обходить
реєстрації контейнера та повертає стабільний `DependencyGraph`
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

Цей самий експорт лежить в основі `omnitron inspect <app> --graph`. Три
форматери (`exportToDot` / `exportToMermaid` / `exportToJson`)
експортуються з barrel-файлу nexus, тож ви можете візуалізувати граф за допомогою
Graphviz, Mermaid або передати JSON куди завгодно.

## Спостерігачі {#observers}

Інструменти розробника базуються на системі спостереження життєвого циклу Nexus. Три
вбудовані спостерігачі постачаються в `nexus/lifecycle.ts`:

| Спостерігач             | Призначення                                          |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Аудит кожної події життєвого циклу провайдера        |
| `MemoryObserver`        | Відстеження зростання пам'яті для кожного провайдера |
| `PerformanceObserver`   | Відстеження часу розв'язання                         |

Підключайте хуки розв'язання безпосередньо до живого `Container` за допомогою
`container.on(event, hook)` / `container.off(event, hook)`:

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
> `LifecycleManager` і не надає `getLifecycleManager()` або
> `addObserver()` у `v0.4.51`. Створення автономного
> `new LifecycleManager()` із `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **не** отримуватиме автоматично події від
> наявного `Container`, якщо ви не перенаправите події з `container.on(...)` до
> нього.

Подіями розв'язання є `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) та `ResolveFailed`
(`'resolve:failed'`) — дивіться повну мапу `LifecycleEvent` у
`src/nexus/lifecycle.ts` для подій контейнера, екземпляра, модуля, кешу,
області видимості та middleware.

## Рекомендації для продакшену {#production-guidance}

Вмикайте спостерігачів лише коли:

- Діагностуєте конкретну проблему (повільний запуск, підозра на витік,
  загадкове розв'язання).
- Працюєте в контрольованому середовищі з достатнім запасом ресурсів.
- На обмежений період часу, а потім вимикаєте.

Спостерігачі додають роботу на кожне розв'язання та зберігають дані подій, тому
накладні витрати не є нульовими. Довготривалі продакшен-процеси з підключеними
детальними спостерігачами повільно накопичуватимуть пам'ять — підключайте їх на
обмежений проміжок часу, а потім видаляйте.

## Антипатерни {#anti-patterns}

- **Залишати детальних спостерігачів увімкненими в продакшені за замовчуванням.**
  Це інструмент діагностики, а не вимога часу виконання.
- **Використання даних інтроспекції для прийняття рішень під час виконання.** Граф
  і дані спостерігачів призначені для *діагностики людьми*, а не для читання кодом.
  Якщо вашому застосунку потрібно знати про власний DI-граф під час виконання,
  ви, ймовірно, винайшли конфігурацію в гіршій формі.

→ Повернутися до [Огляду DI](./overview.md).
