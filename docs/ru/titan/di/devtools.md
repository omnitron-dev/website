---
sidebar_position: 9
id: "ru/titan/di/devtools"
slug: "/ru/docs/titan/di/devtools"
title: "Инструменты отладки"
description: "Инспектирование контейнера во время выполнения — граф зависимостей, производительность, снимки состояния."
locale: "ru"
canonicalId: "titan/di/devtools"
canonicalSha256: "6e492726af153a58"
---

# Интроспекция контейнера {#container-introspection}

> **История.** Экспериментальный отладчик `DevToolsServer` / `DevToolsPlugin`
> (со своим собственным протоколом обмена) ранее находился в
> `src/nexus/devtools.ts`. У него не было ни одного потребителя, и он был **удалён**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` равен `false`. Подпути
> `@omnitron-dev/titan/nexus/devtools` не существует. Сохранилось — и
> описывается на этой странице — экспортирование графа зависимостей и
> система наблюдателей жизненного цикла; оба механизма экспортируются из основного
> индексного модуля `@omnitron-dev/titan/nexus`.

Вы по-прежнему можете инспектировать работающий контейнер: какие провайдеры
зарегистрированы, что от чего зависит, сколько времени занимает разрешение зависимостей
и как выглядит граф в памяти.

## Два аспекта для инспектирования {#two-things-you-can-inspect}

1. **Граф зависимостей** — `Container.exportGraph()` возвращает
   граф провайдеров и зависимостей, который можно визуализировать в формате DOT, Mermaid или JSON.
2. **События жизненного цикла** — система наблюдателей предоставляет
   замеры времени разрешения зависимостей, данные о памяти и журнал аудита.

## Граф зависимостей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер предоставляет метод `exportGraph(options?)` напрямую. Он обходит
регистрации контейнера и возвращает стабильную структуру `DependencyGraph`
(определённую в `src/nexus/dependency-graph.ts`):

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

Этот же экспорт лежит в основе команды `omnitron inspect <app> --graph`. Три
форматтера (`exportToDot` / `exportToMermaid` / `exportToJson`)
экспортируются из индексного модуля nexus, поэтому вы можете визуализировать граф с помощью
Graphviz, Mermaid или передать JSON куда угодно.

## Наблюдатели {#observers}

Инструменты отладки опираются на систему наблюдения за жизненным циклом в Nexus. Три
встроенных наблюдателя поставляются в `nexus/lifecycle.ts`:

| Наблюдатель             | Назначение                                           |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Аудит каждого события жизненного цикла провайдера    |
| `MemoryObserver`        | Отслеживание роста памяти по каждому провайдеру      |
| `PerformanceObserver`   | Отслеживание времени разрешения зависимостей         |

Подключайте хуки разрешения зависимостей непосредственно к работающему экземпляру `Container` с помощью
`container.on(event, hook)` / `container.off(event, hook)` (или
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

> **`LifecycleManager` работает автономно:** каждый `Container` владеет приватным
> экземпляром `LifecycleManager` и в версии `v0.4.46` не предоставляет `getLifecycleManager()` или
> `addObserver()`. Создание отдельного
> `new LifecycleManager()` с `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **не** будет автоматически получать события от
> существующего `Container`, если вы не перенаправите в него события из `container.on(...)`.

События разрешения зависимостей — это `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) и `ResolveFailed`
(`'resolve:failed'`); полную карту `LifecycleEvent` для событий контейнера,
экземпляра, модуля, кэша, области видимости и промежуточного ПО смотрите в
`src/nexus/lifecycle.ts`.

## Рекомендации для продакшена {#production-guidance}

Включайте наблюдателей только в следующих случаях:

- При диагностике конкретной проблемы (медленный запуск, подозрение на утечку памяти,
  непонятное разрешение зависимостей).
- При запуске в контролируемой среде с запасом ресурсов.
- На ограниченный период времени, после чего отключайте их.

Наблюдатели добавляют дополнительную работу при каждом разрешении зависимостей и сохраняют данные о событиях, поэтому
накладные расходы не нулевые. Длительно работающие продакшен-процессы с подключёнными подробными
наблюдателями будут постепенно накапливать память — подключайте их на
ограниченное время, а затем отключайте.

## Антипаттерны {#anti-patterns}

- **Оставлять подробных наблюдателей включёнными в продакшене по умолчанию.**
  Это диагностический инструмент, а не требование среды выполнения.
- **Использовать данные интроспекции для принятия решений во время выполнения.** Граф
  и данные наблюдателей предназначены для *диагностики человеком*, а не для чтения кодом.
  Если вашему приложению нужно знать о собственном DI-графе во время выполнения,
  вы, вероятно, переизобрели конфигурацию в худшем виде.

→ Назад к [Обзору DI](./overview.md).
