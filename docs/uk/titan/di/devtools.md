---
sidebar_position: 9
id: "uk/titan/di/devtools"
slug: "/uk/docs/titan/di/devtools"
title: "Інструменти розробника DevTools"
description: "Інспектування контейнера під час виконання — граф залежностей, продуктивність, знімки стану."
locale: "uk"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Інтроспекція контейнера {#container-introspection}

> **Історична довідка.** Експериментальний зневаджувач `DevToolsServer` / `DevToolsPlugin`
> (із власним мережевим протоколом) колись містився в
> `src/nexus/devtools.ts`. Він не мав жодного споживача й був **видалений**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` має значення `false`. Підшляху
> `@omnitron-dev/titan/nexus/devtools` не існує. Те, що збереглося — і
> що описує ця сторінка — це експорт графа залежностей і система спостерігачів
> життєвого циклу, обидва з яких постачаються з основного
> бареля `@omnitron-dev/titan/nexus`.

Ви все одно можете інспектувати запущений контейнер: які провайдери
зареєстровані, що від чого залежить, скільки триває розв'язання залежностей
та як виглядає граф у пам'яті.

## Дві речі, які можна інспектувати {#two-things-you-can-inspect}

1. **Граф залежностей** — `Container.exportGraph()` повертає граф
   провайдерів і залежностей, який можна візуалізувати у форматах DOT, Mermaid або JSON.
2. **Події життєвого циклу** — система спостерігачів надає дані про час
   розв'язання, пам'ять і журнал аудиту.

## Граф залежностей — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Контейнер безпосередньо надає метод `exportGraph(options?)`. Він обходить
реєстрації контейнера та повертає стабільний `DependencyGraph`
(визначений у `src/nexus/dependency-graph.ts`):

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

Цей самий експорт лежить в основі команди `omnitron inspect <app> --graph`. Усі три
форматери (`exportToDot` / `exportToMermaid` / `exportToJson`) експортуються
з бареля nexus, тож ви можете візуалізувати граф за допомогою
Graphviz, Mermaid або передати JSON куди завгодно.

## Спостерігачі {#observers}

Інструменти діагностики спираються на систему спостереження за життєвим циклом Nexus. У `nexus/lifecycle.ts` постачаються три
вбудовані спостерігачі:

| Спостерігач             | Призначення                                              |
| ----------------------- | -------------------------------------------------------- |
| `AuditObserver`         | Аудит кожної події життєвого циклу провайдера            |
| `MemoryObserver`        | Відстеження зростання пам'яті для кожного провайдера     |
| `PerformanceObserver`   | Відстеження часу розв'язання залежностей                 |

Підключайте спостерігачів через `LifecycleManager`:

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

Події розв'язання — це `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) та `ResolveFailed`
(`'resolve:failed'`); повну карту `LifecycleEvent` у
`src/nexus/lifecycle.ts` для подій контейнера, екземплярів, модулів, кешу,
областей видимості та middleware дивіться у відповідному файлі.

## Рекомендації для продакшену {#production-guidance}

Вмикайте спостерігачів лише тоді, коли:

- Діагностуєте конкретну проблему (повільний запуск, підозра на витік пам'яті,
  незрозуміле розв'язання залежності).
- Працюєте в контрольованому середовищі із запасом ресурсів.
- Потрібно зібрати дані протягом обмеженого часу, після чого вимкнути їх.

Спостерігачі додають навантаження на кожне розв'язання та зберігають дані про події, тому
накладні витрати не є нульовими. Довготривалі продакшен-процеси з підключеними детальними
спостерігачами поступово накопичуватимуть пам'ять — підключайте їх на
обмежений проміжок часу, а потім видаляйте.

## Антипатерни {#anti-patterns}

- **Залишення детальних спостерігачів увімкненими в продакшені за замовчуванням.**
  Це інструмент діагностики, а не вимога для середовища виконання.
- **Використання даних інтроспекції для прийняття рішень під час виконання.** Граф
  і дані спостерігачів призначені для *діагностики людьми*, а не для читання кодом.
  Якщо вашому застосунку потрібно знати про власний DI-граф під час виконання,
  імовірно, ви винайшли конфігурацію в гіршій формі.

→ Повернутися до [Огляду DI](./overview.md).
