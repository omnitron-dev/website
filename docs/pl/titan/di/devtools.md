---
sidebar_position: 9
id: "pl/titan/di/devtools"
slug: "/pl/docs/titan/di/devtools"
title: "Narzędzia deweloperskie"
description: "Inspekcja kontenera w czasie wykonywania — graf zależności, wydajność, migawki stanu."
locale: "pl"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspekcja kontenera {#container-introspection}

> **Historia.** Eksperymentalny debugger `DevToolsServer` / `DevToolsPlugin`
> (z własnym protokołem sieciowym) znajdował się kiedyś w
> `src/nexus/devtools.ts`. Nie miał żadnych odbiorców i został **usunięty**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` ma wartość `false`. Nie istnieje
> podścieżka `@omnitron-dev/titan/nexus/devtools`. To, co przetrwało — i
> co opisuje ta strona — to eksport grafu zależności oraz system
> obserwatorów cyklu życia, oba udostępniane z głównego punktu wejścia
> `@omnitron-dev/titan/nexus`.

Wciąż możesz przeprowadzać introspekcję działającego kontenera: sprawdzać,
którzy dostawcy są zarejestrowani, co od czego zależy, ile czasu zajmuje
rozwiązywanie zależności oraz jak wygląda graf w pamięci.

## Dwa obszary inspekcji {#two-things-you-can-inspect}

1. **Graf zależności** — `Container.exportGraph()` zwraca graf
   dostawców i zależności, który można wyrenderować jako DOT, Mermaid lub JSON.
2. **Zdarzenia cyklu życia** — system obserwatorów udostępnia czasy
   rozwiązywania, zużycie pamięci oraz dziennik audytu.

## Graf zależności — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Kontener udostępnia bezpośrednio metodę `exportGraph(options?)`. Przechodzi
ona po rejestracjach kontenera i zwraca stabilny obiekt `DependencyGraph`
(zdefiniowany w `src/nexus/dependency-graph.ts`):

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

Ten sam eksport zasila polecenie `omnitron inspect <app> --graph`. Trzy
formatery (`exportToDot` / `exportToMermaid` / `exportToJson`) są
eksportowane z głównego modułu nexus, dzięki czemu możesz wyrenderować graf
w Graphviz, Mermaid lub przekazać JSON dalej potokiem.

## Obserwatory {#observers}

Narzędzia diagnostyczne opierają się na systemie obserwacji cyklu życia
modułu Nexus. W `nexus/lifecycle.ts` dostępne są trzy wbudowane obserwatory:

| Obserwator              | Przeznaczenie                                           |
| ----------------------- | ------------------------------------------------------- |
| `AuditObserver`         | Rejestruje w audycie każde zdarzenie cyklu życia dostawcy |
| `MemoryObserver`        | Śledzi przyrost pamięci dla każdego dostawcy            |
| `PerformanceObserver`   | Śledzi czasy rozwiązywania zależności                   |

Dołącz obserwatory przez `LifecycleManager`:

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

Zdarzenia rozwiązywania to `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) oraz `ResolveFailed`
(`'resolve:failed'`) — pełną mapę `LifecycleEvent` dla zdarzeń kontenera,
instancji, modułu, pamięci podręcznej, zakresu i middleware znajdziesz w
`src/nexus/lifecycle.ts`.

## Zalecenia produkcyjne {#production-guidance}

Włączaj obserwatory wyłącznie wtedy, gdy:

- Diagnozujesz konkretny problem (powolny rozruch, podejrzenie wycieku,
  nieoczekiwane rozwiązywanie zależności).
- Działasz w kontrolowanym środowisku z dodatkowym zapasem zasobów.
- Na ograniczony czas, po czym je wyłączasz.

Obserwatory dodają narzut pracy przy każdym rozwiązywaniu zależności i
przechowują dane zdarzeń, więc koszt wydajnościowy jest niezerowy. Długo
działające procesy produkcyjne z podłączonymi szczegółowymi obserwatorami
będą powoli gromadzić pamięć — podłączaj je na określone okno czasowe,
a następnie usuwaj.

## Antywzorce {#anti-patterns}

- **Pozostawianie szczegółowych obserwatorów włączonych domyślnie na produkcji.**
  To narzędzia diagnostyczne, a nie wymaganie środowiska uruchomieniowego.
- **Wykorzystywanie danych z introspekcji do podejmowania decyzji w czasie wykonywania.**
  Graf i dane z obserwatorów służą *ludziom do diagnozy*, a nie kodowi do odczytu.
  Jeśli Twoja aplikacja musi w czasie działania wiedzieć o swoim własnym grafie DI,
  prawdopodobnie wymyśliłeś konfigurację na nowo w gorszej postaci.

→ Powrót do [Przeglądu DI](./overview.md).
