---
sidebar_position: 9
id: "pl/titan/di/devtools"
slug: "/pl/docs/titan/di/devtools"
title: "Narzędzia deweloperskie"
description: "Inspekcja kontenera w czasie wykonywania — graf zależności, wydajność, migawki stanu."
locale: "pl"
canonicalId: "titan/di/devtools"
canonicalSha256: "3496c1d349a115e6"
---

# Introspekcja kontenera {#container-introspection}

> **Historia.** Eksperymentalny debugger `DevToolsServer` / `DevToolsPlugin`
> (z własnym protokołem sieciowym) znajdował się kiedyś w
> `src/nexus/devtools.ts`. Nie miał żadnych odbiorców i został **usunięty**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` ma wartość `false`. Nie istnieje
> podścieżka `@omnitron-dev/titan/nexus/devtools`. To, co przetrwało —
> i co opisuje ta strona — to eksport grafu zależności oraz system
> obserwatorów cyklu życia, oba udostępniane z głównego
> modułu zbiorczego `@omnitron-dev/titan/nexus`.

Nadal możesz dokonywać introspekcji działającego kontenera: sprawdzać, jacy
dostawcy są zarejestrowani, co od czego zależy, ile czasu trwa rozwiązywanie
zależności oraz jak wygląda graf w pamięci.

## Dwie rzeczy, które możesz zbadać {#two-things-you-can-inspect}

1. **Graf zależności** — `Container.exportGraph()` zwraca graf
   dostawców i zależności, możliwy do wyrenderowania jako DOT, Mermaid lub JSON.
2. **Zdarzenia cyklu życia** — system obserwatorów udostępnia czasy
   rozwiązywania zależności, zużycie pamięci oraz ślad audytowy.

## Graf zależności — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Kontener bezpośrednio udostępnia metodę `exportGraph(options?)`. Przechodzi ona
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

## Obserwatorzy {#observers}

Narzędzia DevTools bazują na systemie obserwacji cyklu życia Nexus. Trzech
wbudowanych obserwatorów znajduje się w `nexus/lifecycle.ts`:

| Obserwator              | Przeznaczenie                                        |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Audyt każdego zdarzenia cyklu życia dostawcy         |
| `MemoryObserver`        | Śledzenie przyrostu pamięci dla każdego dostawcy     |
| `PerformanceObserver`   | Śledzenie czasu rozwiązywania zależności             |

Podpinaj hooki rozwiązywania bezpośrednio do działającej instancji `Container` za pomocą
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

> **`LifecycleManager` działa samodzielnie:** Każdy `Container` posiada prywatny
> `LifecycleManager` i w wersji `v0.4.49` nie udostępnia metod `getLifecycleManager()` ani
> `addObserver()`. Utworzenie samodzielnego obiektu
> `new LifecycleManager()` z `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` **nie** spowoduje automatycznego odbierania zdarzeń z
> istniejącego obiektu `Container`, chyba że przekażesz do niego zdarzenia z `container.on(...)`.

Zdarzenia rozwiązywania to `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) oraz `ResolveFailed`
(`'resolve:failed'`) — pełną mapę `LifecycleEvent` ze zdarzeniami kontenera,
instancji, modułu, pamięci podręcznej, zakresu i middleware znajdziesz w
`src/nexus/lifecycle.ts`.

## Wytyczne produkcyjne {#production-guidance}

Włączaj obserwatorów wyłącznie wtedy, gdy:

- Diagnozujesz konkretny problem (powolne uruchamianie, podejrzenie wycieku pamięci,
  nieoczekiwane rozwiązywanie zależności).
- Działasz w kontrolowanym środowisku z zapasem zasobów.
- Robisz to przez ograniczony czas, po czym ich wyłączasz.

Obserwatorzy dokładają narzut przy każdym rozwiązywaniu zależności i przechowują dane zdarzeń, więc
ich koszt nie jest zerowy. Długo działające procesy produkcyjne z podpiętymi szczegółowymi
obserwatorami będą powoli kumulować pamięć — podpinaj je na
ograniczone okno czasowe, a następnie odpinaj.

## Antywzorce {#anti-patterns}

- **Domyślne pozostawianie szczegółowych obserwatorów włączonych na produkcji.**
  To narzędzie diagnostyczne, a nie element wymagany w czasie wykonywania.
- **Wykorzystywanie danych introspekcji do podejmowania decyzji w czasie wykonywania.** Graf
  oraz dane obserwatorów służą *ludziom do diagnozowania*, a nie kodowi do odczytu.
  Jeśli Twoja aplikacja musi znać własny graf DI w czasie wykonywania,
  prawdopodobnie wymyśliła konfigurację na nowo w gorszej formie.

→ Powrót do [Przeglądu DI](./overview.md).
