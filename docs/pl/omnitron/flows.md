---
id: "pl/omnitron/flows"
slug: "/pl/docs/omnitron/flows"
title: "Przepływy zdarzeń"
description: "Obserwuj hosta, modeluj decyzje i wysyłaj powiadomienia, zweryfikowane zadania konserwacyjne lub zlecenia dla członka Studio."
locale: "pl"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Przepływy zdarzeń {#event-flows}

Przepływ zamienia obserwację w decyzję na kontrolerze będącym właścicielem przestrzeni roboczej. Administrator może go narysować w sekcji **Przepływy**. Lider Studio może zaproponować ten sam graf w pokoju zespołowym. Oba otwierają się w tym samym edytorze, z tym samym katalogiem komponentów, walidatorem i podglądem przykładowych zdarzeń.

:::info{title="Interaktywny podgląd"}
Wypróbuj poniższy monitor dysku z przykładowym zdarzeniem przed aktywacją przepływu na hoście.
:::

Publiczny punkt wejścia `@omnitron-dev/omnitron/flows` udostępnia typy grafu, walidację, rejestr oraz ewaluator podglądu używane przez edytor. Podgląd oblicza odwiedzone węzły i proponowane efekty. Aktywacja upoważnia kontroler do ich dostarczenia. [Indeks API](../reference/api-index.mdx)

## Budowanie monitora miejsca na dysku {#disk-space}

Zacznij od szablonu monitorowania miejsca na dysku. Wybierz wolumin na kontrolerze, ustaw interwał oraz wprowadź niski próg i wyższy próg odzyskania. Domyślne wyjścia rejestrują lokalne powiadomienie, gdy miejsce się kończy, oraz kolejne po jego odzyskaniu.

Poniższy zarejestrowany przykład przechodzi w stan niskiego poziomu poniżej 10 GiB i powraca do normy przy 12 GiB. Przechodź przez obserwacje, aby zobaczyć, kiedy wymagana jest akcja. Próbki zostały ocenione przez silnik przepływów Omnitron.

<DiskFlowTrace hydrate="visible" locale="pl" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wybierz źródło, wprowadź przykładowe zdarzenie i sprawdź podświetlone połączenia. Podgląd zawiera listę danych i efektów, które dotarłyby do każdego miejsca docelowego. Zapisz szkic, sprawdź docelową przestrzeń roboczą i aktywuj jej zweryfikowaną rewizję. Kontroler zapisuje kolejne obserwacje i dostarczenia w swojej lokalnej historii. Operator projektu może wyświetlić podgląd propozycji zespołu i użyć opcji **Prześlij do przeglądu administratora**, aby udostępnić jej definicję administratorom tego kontrolera. Projekt i stos określają, gdzie pojawi się szkic oraz na jakie akcje może być skierowany. Operator otrzymuje potwierdzenie dla tej rewizji. Prywatny pokój, konwersacje z dostawcami oraz konektory pozostają przy zespole. Administrator otwiera przesłany szkic w docelowej przestrzeni roboczej i weryfikuje go przed aktywacją.

## Wybór akcji {#actions}

| Komponent | Rezultat |
| --- | --- |
| Lokalne powiadomienie | Rejestruje powiadomienie widoczne dla operatora w przestrzeni roboczej przepływu. |
| Przypisz zadanie Studio | Wysyła skonfigurowane przypisanie do konkretnego zespołu i członka. Dostarczenie identyfikuje wynikową turę. |
| Poproś o przegląd potoku | Przygotowuje wybraną rewizję potoku do weryfikacji przez administratora. |
| Uruchom zatwierdzony potok wydania | Uruchamia przypięty potok konserwacji projektu z użyciem ograniczonych lokalnych kroków wydania. Odczyty dysku i przychodzące komunikaty nigdy nie stają się parametrami poleceń. |

Aby zautomatyzować czyszczenie, najpierw opublikuj i zakwalifikuj zadanie konserwacji projektu, które wie, jakimi danymi zarządza. Powiąż jego lokalny potok wydania i rewizję z gałęzią niskiego poziomu. Drugi sygnał w tym samym przedziale małej ilości miejsca utrzymuje incydent jako otwarty. Kolejne czyszczenie staje się dostępne po odzyskaniu miejsca i ponownym spadku. Administrator może wstrzymać przepływ i sprawdzić poszczególne dostarczenia. [Wykonywanie i odzyskiwanie potoków](./automation.md)

## Podłączanie źródła zdarzeń {#sources}

Źródło ręczne przyjmuje dane testowe. Źródło zdarzeń przychodzących wybiera typ zdarzenia. Uwierzytelnieni klienci Netron wysyłają zdarzenie do konkretnej aktywacji, a kontroler może obserwować na żywo zdarzenia cyklu życia stosu w swojej przestrzeni roboczej. Kontroler będący offline pomija lokalne rozgłoszenia. Przeciążenie (backpressure) przed przyjęciem jest zgłaszane przez kontroler. Źródło dyskowe odczytuje dostępne bajty systemu plików w ramach konta systemu operacyjnego kontrolera.

Zdarzenie identyfikuje swój węzeł źródłowy, typ oraz nazwane wartości. Użyj opcji **Wybierz pola**, aby ograniczyć dane docierające do wyjścia. Gałęzie mogą działać niezależnie. Kontroler zatwierdza przetworzone zdarzenie, warunek oraz identyfikatory dostarczeń razem. Powtórzenie tego samego przesłanego zdarzenia zwraca oryginalne potwierdzenie. Zmiana jego zawartości przy zachowaniu tej samej tożsamości powoduje konflikt.

## Monitorowanie sieci mesh z jednego kontrolera {#mesh}

Wybierz **Zarejestrowany węzeł** jako źródło dysku. Wskaż węzeł z rejestru floty oraz dokładny punkt montowania zgłoszony przez jego demona. Rewizja wiąże identyfikator węzła, punkt końcowy zarządzania i zatwierdzony klucz hosta SSH. Świeży, uwierzytelniony odczyt przekazuje do grafu identyfikator węzła, punkt montowania i liczbę dostępnych bajtów. Kontroler, który aktywował przepływ, jest właścicielem jego progów, powiadomień oraz potwierdzeń dostarczenia.

Odłączony węzeł równorzędny, brakujący punkt montowania lub zmieniony klucz hosta pojawia się jako błąd źródła. Poprzedni stan progu pozostaje zachowany do momentu nadejścia poprawnej próbki. Zastąpienie rejestracji lub zmiana jej zaufanej tożsamości wymaga nowego przeglądu. Wiele przepływów na tym samym kontrolerze współdzieli migawkę węzła podczas jednego przebiegu próbkowania.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Otwórz **Ostatnie zdarzenia** w zapisanym przepływie, aby zobaczyć komunikaty **Próbkowanie przerwane** oraz **Próbkowanie wznowione**. Pierwsza nieudana obserwacja otwiera lukę. Powtarzające się błędy utrzymują tę lukę otwartą. Gdy kontroler uruchamia się ponownie po pominięciu interwału, historia wskazuje również przekroczony termin. Kolejny prawidłowy pomiar steruje decyzją. Wartości historyczne wewnątrz luki są nieznane.

Umieść monitor dysku i jego zakwalifikowany potok czyszczenia na kontrolerze własnym woluminu, gdy czyszczenie musi być kontynuowane mimo partycji sieciowej. Aby uzyskać centralny nadzór, wybierz zarejestrowany węzeł równorzędny jako źródło i zachowaj powiadomienia na kontrolerze operatora. Wdrażanie i odzyskiwanie we flocie mają własne potwierdzenia specyficzne dla celu. Każdy pokój Studio i dziennik przepływu ma jeden kontroler będący właścicielem. [Architektura węzłów i floty](./architecture.md)

Aby drugi kontroler stał się właścicielem ręcznego przepływu powiadomień, wyślij do niego nieaktywny szkic do lokalnego przeglądu. Administrator docelowy decyduje, czy go aktywować. [Wyślij przepływ do innego kontrolera](./studio.md#peer-flow-review)

## Rozszerzanie kontrolera {#components}

Każdy komponent deklaruje swoją wersję, pola oraz porty wyjściowe. Programiści mogą zainstalować ograniczony pakiet komponentów JSON w `$OMNITRON_HOME/flow-components.json` (należący do konta demona bez uprawnień zapisu dla grupy ani innych użytkowników; maksymalnie `64` komponenty) i załadować go przy uruchomieniu kontrolera:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Łącz wbudowane transformacje pól oraz opcjonalną decyzję końcową. Powstały komponent pojawia się w edytorze dla użytkowników oraz w katalogu MCP lidera. Jego odcisk cyfrowy wchodzi w skład zweryfikowanej rewizji przepływu.

Na przykład powyższy komponent **Rezerwa dysku** wybiera `freeBytes` i stosuje próg ze zdefiniowanymi przez operatora wartościami dolnej granicy i odzyskania. Udostępnia on te same porty **niski poziom** i **odzyskano** w każdym projekcie. Nieprawidłowo sformatowany pakiet generuje komunikat diagnostyczny, podczas gdy wbudowane komponenty pozostają dostępne. Wersjonowany rejestr jest również dostępny dla niestandardowych hostów poprzez `@omnitron-dev/omnitron/flows`.

Poprzez RPC interfejs `OmnitronFlows` udostępnia `submitProposal({ project, threadId, proposalId })` do przekazywania propozycji Studio administratorom projektów, stronicowaną kursorowo metodę `list` oraz `markNotificationsRead` (z parametrem `inboxFor` w `notifications`) do synchronizacji potwierdzeń odczytu poszczególnych użytkowników równolegle z `OmnitronAlerts`. Przed wycofaniem kontrolera do starszego zapieczętowanego wydania upewnij się najpierw, że aktywne transfery przepływów oraz nowsze rekordy dziennika są zgodne z docelowym środowiskiem uruchomieniowym. [Praca z zespołem Studio](./studio.md#team-room)

## Programowe API przepływów — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Waliduj, kompiluj i podglądaj przepływy offline bez uruchamiania demona, korzystając z `@omnitron-dev/omnitron/flows` (grafy obsługują do `maxFlowNodes` = `64` węzłów acyklicznych oraz `128` krawędzi):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Eksport | Rola |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Buduje standardowy czterowęzłowy monitor dysku (`host.disk@1` → `logic.threshold@1` → dwie gałęzie `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Waliduje strukturę, limit węzłów (`maxFlowNodes = 64`), acykliczność oraz schematy pól dla poszczególnych komponentów |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Kompiluje jednorazowo indeks sąsiedztwa lub uruchamia pojedynczy podgląd zwracający `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Waliduje tożsamość zdarzenia i limity danych skalarnych (maks. 32 klucze, 16 KiB) oraz sprawdza zastrzeżone typy zdarzeń demona (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Rejestruje niestandardowe komponenty wersjonowane (`name@version`) i sprawdza dostępne deskryptory węzłów (`FlowNodeDescriptor`) |
