---
sidebar_position: 9
id: "pl/titan/di/devtools"
slug: "/pl/docs/titan/di/devtools"
title: "Narzędzia deweloperskie"
description: "Inspekcja kontenera w czasie wykonywania — graf zależności, wydajność, migawki stanu."
locale: "pl"
canonicalId: "titan/di/devtools"
canonicalSha256: "9a7bb485842587df"
---

# Introspekcja kontenera {#container-introspection}

> **Historia.** Eksperymentalny debugger `DevToolsServer` / `DevToolsPlugin`
> (z własnym protokołem komunikacyjnym) znajdował się kiedyś w
> `src/nexus/devtools.ts`. Nie miał żadnych odbiorców i został **usunięty**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` ma wartość `false`. Podścieżka
> `@omnitron-dev/titan/nexus/devtools` nie istnieje. To, co przetrwało — i
> co dokumentuje ta strona — to eksport grafu zależności oraz
> system obserwatorów cyklu życia, oba udostępniane z głównego
> modułu zbiorczego `@omnitron-dev/titan/nexus`.

Nadal możesz przeprowadzać introspekcję działającego kontenera: sprawdzać, którzy
dostawcy są zarejestrowani, co od czego zależy, jak długo trwa rozwiązywanie
zależności oraz jak wygląda graf w pamięci.

## Dwie rzeczy, które możesz sprawdzić {#two-things-you-can-inspect}

1. **Graf zależności** — `Container.exportGraph()` zwraca
   graf dostawców i zależności, możliwy do wyrenderowania jako DOT, Mermaid lub JSON.
2. **Zdarzenia cyklu życia** — system obserwatorów udostępnia czasy
   rozwiązywania zależności, zużycie pamięci oraz dziennik audytu.

## Graf zależności — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Kontener udostępnia metodę `exportGraph(options?)` bezpośrednio. Przechodzi ona
przez rejestracje kontenera i zwraca stabilny obiekt `DependencyGraph`
(zdefiniowany w `src/nexus/dependency-graph.ts`):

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

Ten sam eksport obsługuje polecenie `omnitron inspect <app> --graph`. Trzy
formatery (`exportToDot` / `exportToMermaid` / `exportToJson`) są
eksportowane z modułu zbiorczego nexus, dzięki czemu możesz wyrenderować graf za pomocą
Graphviz, Mermaid lub przekazać JSON w dowolne miejsce.

## Obserwatory {#observers}

Narzędzia deweloperskie opierają się na systemie obserwacji cyklu życia Nexus. Trzy
wbudowane obserwatory znajdują się w `nexus/lifecycle.ts`:

| Obserwator              | Przeznaczenie                                        |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Audyt każdego zdarzenia cyklu życia dostawcy         |
| `MemoryObserver`        | Śledzenie przyrostu pamięci na dostawcę              |
| `PerformanceObserver`   | Śledzenie czasu rozwiązywania zależności             |

Podpinaj haki rozwiązywania bezpośrednio do działającej instancji `Container` za pomocą
`container.on(event, hook)` / `container.off(event, hook)` (lub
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

> **`LifecycleManager` jest samodzielny:** Każda instancja `Container` posiada prywatny
> `LifecycleManager` i nie udostępnia metod `getLifecycleManager()` ani
> `addObserver()` w wersji `v0.4.47`. Utworzenie samodzielnego
> `new LifecycleManager()` z `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **nie** spowoduje automatycznego odbierania zdarzeń z
> istniejącego `Container`, chyba że przekażesz do niego zdarzenia z `container.on(...)`.

Zdarzenia rozwiązywania to `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) oraz `ResolveFailed`
(`'resolve:failed'`) — zobacz pełną mapę `LifecycleEvent` w
`src/nexus/lifecycle.ts`, aby poznać zdarzenia kontenera, instancji, modułu, pamięci podręcznej (cache),
zakresu (scope) oraz middleware.

## Zalecenia produkcyjne {#production-guidance}

Włączaj obserwatory tylko wtedy, gdy:

- Diagnozujesz konkretny problem (powolny rozruch, podejrzenie wycieku pamięci,
  nieoczekiwane rozwiązywanie zależności).
- Działasz w kontrolowanym środowisku z dodatkowym zapasem zasobów.
- Na ograniczony czas, a następnie je wyłącz.

Obserwatory dodają narzut pracy przy każdym rozwiązywaniu zależności i przechowują dane zdarzeń, więc
narzut wydajnościowy nie jest zerowy. Długo działające procesy produkcyjne z podpiętymi szczegółowymi
obserwatorami będą powoli gromadzić dane w pamięci — podpinaj je na
ograniczone okno czasowe, a potem odpinaj.

## Antywzorce {#anti-patterns}

- **Domyślne pozostawianie włączonych szczegółowych obserwatorów na produkcji.**
  To narzędzie diagnostyczne, a nie wymóg czasu wykonywania.
- **Wykorzystywanie danych z introspekcji do sterowania logiką w czasie wykonywania.** Graf
  oraz dane obserwatorów służą *ludziom do diagnozowania*, a nie kodowi do odczytu.
  Jeśli Twoja aplikacja musi znać swój własny graf DI w czasie wykonywania,
  prawdopodobnie wymyśliłeś na nowo konfigurację w gorszej postaci.

→ Powrót do [Przeglądu DI](./overview.md).
