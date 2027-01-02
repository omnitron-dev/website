---
sidebar_position: 9
id: "ru/titan/di/devtools"
slug: "/ru/docs/titan/di/devtools"
title: "Инструменты отладки"
description: "Инспектирование контейнера во время выполнения — граф зависимостей, производительность, снимки состояния."
locale: "ru"
canonicalId: "titan/di/devtools"
canonicalSha256: "b1704f496d94d44f"
---

# Интроспекция контейнера {#container-introspection}

> **Историческая справка.** Экспериментальный отладчик `DevToolsServer` /
> `DevToolsPlugin` (с собственным сетевым протоколом) раньше находился в
> `src/nexus/devtools.ts`. У него не было ни одного потребителя, поэтому он был **удалён**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` имеет значение `false`. Подпути
> `@omnitron-dev/titan/nexus/devtools` не существует. Сохранилось — и
> описывается на этой странице — экспортирование графа зависимостей и
> система наблюдателей жизненного цикла, которые поставляются из основного
> индексного модуля `@omnitron-dev/titan/nexus`.

Вы по-прежнему можете инспектировать работающий контейнер: какие провайдеры
зарегистрированы, что от чего зависит, сколько времени занимает разрешение зависимостей,
как выглядит граф в памяти.

## Что можно инспектировать {#two-things-you-can-inspect}

1. **Граф зависимостей** — `Container.exportGraph()` возвращает
   граф провайдеров и зависимостей, который можно представить в формате DOT, Mermaid или JSON.
2. **События жизненного цикла** — система наблюдателей предоставляет данные о времени
   разрешения зависимостей, потреблении памяти и журнале аудита.

## Граф зависимостей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер предоставляет метод `exportGraph(options?)` напрямую. Он обходит
регистрации контейнера и возвращает стабильную структуру `DependencyGraph`
(определена в `src/nexus/dependency-graph.ts`):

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

Этот же экспорт лежит в основе команды `omnitron inspect <app> --graph`. Все три
форматтера (`exportToDot` / `exportToMermaid` / `exportToJson`)
экспортируются из индексного модуля nexus, поэтому вы можете визуализировать граф с помощью
Graphviz, Mermaid или передать JSON куда угодно.

## Наблюдатели {#observers}

Инструменты интроспекции строятся на системе наблюдения за жизненным циклом Nexus. Три
встроенных наблюдателя поставляются в `nexus/lifecycle.ts`:

| Наблюдатель             | Назначение                                           |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Аудит каждого события жизненного цикла провайдера    |
| `MemoryObserver`        | Отслеживание роста памяти по каждому провайдеру      |
| `PerformanceObserver`   | Отслеживание времени разрешения зависимостей         |

Подключайте хуки разрешения зависимостей непосредственно к работающему `Container` с помощью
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

> **`LifecycleManager` является автономным:** каждый `Container` владеет приватным
> экземпляром `LifecycleManager` и не предоставляет методы `getLifecycleManager()` или
> `addObserver()` в версии `v0.4.48`. Создание отдельного
> `new LifecycleManager()` с `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **не** будет автоматически получать события от
> существующего `Container`, если вы не перенаправляете туда события из `container.on(...)`.

К событиям разрешения зависимостей относятся `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) и `ResolveFailed`
(`'resolve:failed'`) — полный перечень `LifecycleEvent` смотрите в
`src/nexus/lifecycle.ts` для событий контейнера, экземпляров, модулей, кэша,
областей видимости и промежуточного ПО.

## Рекомендации для продакшена {#production-guidance}

Включайте наблюдателей только в следующих случаях:

- При диагностике конкретной проблемы (медленный запуск, подозрение на утечку памяти,
  необъяснимое разрешение зависимости).
- При работе в контролируемой среде с запасом ресурсов.
- На ограниченный период времени, после чего отключайте их.

Наблюдатели добавляют нагрузку на каждое разрешение зависимости и сохраняют данные о событиях, поэтому
накладные расходы не равны нулю. Долгоживущие процессы в продакшене с подключёнными подробными
наблюдателями будут постепенно накапливать память — подключайте их на
ограниченное окно времени, а затем удаляйте.

## Антипаттерны {#anti-patterns}

- **Оставлять подробных наблюдателей включёнными в продакшене по умолчанию.**
  Это инструмент диагностики, а не требование среды выполнения.
- **Использовать данные интроспекции для принятия решений во время выполнения.** Граф
  и данные наблюдателей предназначены для *диагностики человеком*, а не для программного анализа.
  Если вашему приложению нужно знать о своём собственном DI-графе во время выполнения,
  вы, вероятно, переизобрели конфигурацию в худшем виде.

→ Назад к [Обзору DI](./overview.md).
