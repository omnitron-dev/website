---
sidebar_position: 9
id: "ru/titan/di/devtools"
slug: "/ru/docs/titan/di/devtools"
title: "Инструменты разработчика (DevTools)"
description: "Инспекция контейнера во время выполнения — граф зависимостей, производительность, снимки состояния."
locale: "ru"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Интроспекция контейнера {#container-introspection}

> **История.** Ранее в `src/nexus/devtools.ts` находился экспериментальный
> отладчик `DevToolsServer` / `DevToolsPlugin` (с собственным сетевым
> протоколом). У него не было ни одного потребителя, и он был **удалён**
> (NX-5); флаг `NEXUS_FEATURES.DEVTOOLS` имеет значение `false`. Подпути
> `@omnitron-dev/titan/nexus/devtools` не существует. Из того, что осталось —
> и что описано на этой странице — доступны экспорт графа зависимостей и
> система наблюдателей жизненного цикла; оба механизма поставляются из
> основного корневого модуля `@omnitron-dev/titan/nexus`.

Вы по-прежнему можете проводить интроспекцию работающего контейнера: проверять, какие провайдеры зарегистрированы, что от чего зависит, сколько времени занимает разрешение зависимостей и как выглядит граф в памяти.

## Две возможности инспекции {#two-things-you-can-inspect}

1. **Граф зависимостей** — `Container.exportGraph()` возвращает граф провайдеров и зависимостей, который можно отобразить в формате DOT, Mermaid или JSON.
2. **События жизненного цикла** — система наблюдателей раскрывает время разрешения зависимостей, потребление памяти и журнал аудита.

## Граф зависимостей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер напрямую предоставляет метод `exportGraph(options?)`. Он обходит регистрации контейнера и возвращает стабильный объект `DependencyGraph` (определённый в `src/nexus/dependency-graph.ts`):

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

Этот же экспорт лежит в основе команды `omnitron inspect <app> --graph`. Все три форматтера (`exportToDot` / `exportToMermaid` / `exportToJson`) экспортируются из корневого модуля Nexus, поэтому вы можете визуализировать граф с помощью Graphviz, Mermaid или передать JSON куда угодно.

## Наблюдатели {#observers}

DevTools опираются на систему наблюдения за жизненным циклом Nexus. В `nexus/lifecycle.ts` поставляются три встроенных наблюдателя:

| Наблюдатель             | Назначение                                           |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Аудит каждого события жизненного цикла провайдера    |
| `MemoryObserver`        | Отслеживание роста памяти по каждому провайдеру      |
| `PerformanceObserver`   | Отслеживание времени разрешения зависимостей         |

Подключайте наблюдатели через `LifecycleManager`:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

События разрешения — это `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) и `ResolveFailed` (`'resolve:failed'`); полную карту `LifecycleEvent` для событий контейнера, экземпляра, модуля, кэша, области видимости и промежуточного ПО (middleware) смотрите в `src/nexus/lifecycle.ts`.

## Рекомендации для продакшена {#production-guidance}

Включайте наблюдатели только в следующих случаях:

- При диагностике конкретной проблемы (медленный запуск, подозреваемая утечка памяти, загадочное разрешение зависимости).
- При запуске в контролируемой среде с запасом ресурсов.
- На ограниченный период времени, после чего отключайте их.

Наблюдатели добавляют работу при каждом разрешении зависимости и сохраняют данные о событиях, поэтому накладные расходы не равны нулю. Длительно работающие продакшен-процессы с подключёнными подробными наблюдателями будут постепенно накапливать память — подключайте их на ограниченное время, а затем удаляйте.

## Антипаттерны {#anti-patterns}

- **Оставлять подробные наблюдатели включёнными в продакшене по умолчанию.** Это инструмент диагностики, а не требование времени выполнения.
- **Использовать данные интроспекции для принятия решений во время выполнения.** Граф и данные наблюдателей предназначены для *диагностики человеком*, а не для чтения из кода. Если вашему приложению нужно знать о собственном DI-графе во время выполнения, скорее всего, вы заново изобрели конфигурацию в худшем виде.

→ Назад к [Обзору DI](./overview.md).
