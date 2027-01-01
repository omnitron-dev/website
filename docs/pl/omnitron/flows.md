---
id: "pl/omnitron/flows"
slug: "/pl/docs/omnitron/flows"
title: "Przepływy zdarzeń"
description: "Obserwuj hosta, modeluj decyzje i zlecaj powiadomienia, zweryfikowane zadania konserwacyjne lub pracę dla członka Studio."
locale: "pl"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Przepływy zdarzeń {#event-flows}

Przepływ przekształca obserwację w decyzję na kontrolerze będącym właścicielem przestrzeni roboczej. Administrator może narysować go w **Flows**. Lider Studio może zaproponować ten sam graf w pokoju zespołu. Oba otwierają się w tym samym edytorze, z tym samym katalogiem komponentów, walidatorem oraz podglądem na przykładowym zdarzeniu.

:::info{title="Podgląd interaktywny"}
Wypróbuj poniższy monitor dysku na przykładowym zdarzeniu, zanim aktywujesz przepływ na hoście.
:::

Publiczny punkt wejścia `@omnitron-dev/omnitron/flows` udostępnia typy grafu, walidację, rejestr oraz ewaluator podglądu używane przez edytor. Podgląd oblicza odwiedzone węzły i proponowane efekty. Aktywacja upoważnia kontroler do ich dostarczenia. [Indeks API](../reference/api-index.mdx)

## Budowanie monitora przestrzeni dyskowej {#disk-space}

Zacznij od szablonu monitorowania przestrzeni dyskowej. Wybierz wolumen na kontrolerze, ustaw interwał oraz wprowadź dolny próg i wyższy próg odzyskania. Domyślne wyjścia rejestrują lokalne powiadomienie, gdy ilość miejsca spada poniżej progu, oraz kolejne po odzyskaniu przestrzeni.

Poniższy zarejestrowany przykład przechodzi w stan niskiego poziomu poniżej 10 GiB i odzyskuje stan prawidłowy przy 12 GiB. Przechodź przez kolejne obserwacje, aby zobaczyć, kiedy wymagana jest akcja. Próbki zostały ocenione przez silnik przepływów Omnitron.

<DiskFlowTrace hydrate="visible" locale="pl" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wybierz źródło, wprowadź przykładowe zdarzenie i przeanalizuj podświetlone połączenia. Podgląd wymienia dane i efekty, które trafiłyby do każdego miejsca docelowego. Zapisz szkic, sprawdź docelową przestrzeń roboczą i aktywuj jej zweryfikowaną rewizję. Kontroler rejestruje kolejne obserwacje i dostarczenia w swojej lokalnej historii. Operator projektu może wyświetlić podgląd propozycji zespołu i użyć opcji **Submit for administrator review**, aby udostępnić jej definicję administratorom tego kontrolera. Projekt oraz stos decydują o tym, gdzie pojawi się szkic i na jakie akcje może wskazywać. Operator otrzymuje potwierdzenie dla tej rewizji. Prywatny pokój, konwersacje z dostawcą i konektory pozostają przy zespole. Administrator otwiera przesłany szkic w docelowej przestrzeni roboczej i weryfikuje go przed aktywacją.

## Wybór akcji {#actions}

| Komponent | Rezultat |
| --- | --- |
| Powiadomienie lokalne | Rejestruje powiadomienie widoczne dla operatora w przestrzeni roboczej przepływu. |
| Przypisz zadanie Studio | Wysyła skonfigurowane przypisanie do konkretnego zespołu i członka. Dostarczenie identyfikuje wynikową turę. |
| Poproś o przegląd potoku | Przygotowuje wybraną rewizję potoku do wglądu przez administratora. |
| Uruchom zatwierdzony potok wydania | Uruchamia przypięty potok konserwacyjny projektu przy użyciu ograniczonych lokalnych kroków wydania. Odczyty dysku i przychodzące wiadomości nigdy nie stają się parametrami poleceń. |

Aby zautomatyzować czyszczenie, najpierw opublikuj i zakwalifikuj zadanie konserwacyjne projektu, które wie, jakimi danymi zarządza. Powiąż jego lokalny potok wydania i rewizję z gałęzią niskiego poziomu przestrzeni. Drugi sygnał w trakcie tego samego przedziału niskiej ilości miejsca utrzymuje incydent jako otwarty. Kolejne czyszczenie staje się kwalifikowane dopiero po odzyskaniu przestrzeni i ponownym spadku. Administrator może wstrzymać przepływ i sprawdzać poszczególne dostarczenia. [Wykonywanie i odzyskiwanie potoków](./automation.md)

## Podłączanie źródła zdarzeń {#sources}

Źródło ręczne przyjmuje dane testowe. Źródło zdarzeń przychodzących wybiera typ zdarzenia. Uwierzytelnieni klienci Netron przesyłają zdarzenie do konkretnej aktywacji, a kontroler może obserwować na żywo zdarzenia cyklu życia stosu w swojej przestrzeni roboczej. Kontroler będący offline pomija lokalne rozgłoszenia. Przeciążenie (backpressure) przed przyjęciem jest zgłaszane przez kontroler. Źródło dysku odczytuje dostępne bajty systemu plików na koncie systemu operacyjnego kontrolera.

Zdarzenie identyfikuje swój węzeł źródłowy, typ oraz nazwane wartości. Użyj opcji **Select fields**, aby ograniczyć dane docierające do wyjścia. Gałęzie mogą działać niezależnie. Kontroler zatwierdza wspólnie przetworzone zdarzenie, warunek oraz identyfikatory dostarczenia. Ponowne przesłanie tego samego zdarzenia zwraca oryginalne potwierdzenie. Zmiana jego zawartości pod tą samą tożsamością powoduje konflikt.

## Monitorowanie sieci mesh z jednego kontrolera {#mesh}

Wybierz **Enrolled node** jako źródło dysku. Wskaż węzeł z rejestru floty oraz dokładny punkt montowania zgłoszony przez jego demona. Rewizja wiąże identyfikator węzła, punkt końcowy zarządzania oraz zatwierdzony klucz hosta SSH. Świeży, uwierzytelniony odczyt przekazuje do grafu identyfikator węzła, punkt montowania i dostępne bajty. Kontroler, który aktywował przepływ, jest właścicielem jego progów, powiadomień oraz potwierdzeń dostarczenia.

Odłączony węzeł równorzędny (peer), brakujący punkt montowania lub zmieniony klucz hosta pojawiają się jako błąd źródła. Poprzedni stan progu pozostaje w mocy do momentu nadejścia prawidłowej próbki. Zastąpienie rejestracji lub zmiana jej zaufanej tożsamości wymaga nowego przeglądu. Wiele przepływów na tym samym kontrolerze współdzieli migawkę węzła podczas przebiegu próbkowania. Na węzłach Linux komponent `mesh.disk@1` mierzy `/` za pomocą przypiętego `OmnitronInfra.inspectHostServices` (weryfikując `/etc/os-release` zakotwiczone w punkcie montowania `/`) oraz odczytuje punkty montowania inne niż główny za pomocą lekkiego wywołania `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Otwórz **Recent events** w zapisanym przepływie, aby zobaczyć komunikaty **Sampling interrupted** i **Sampling resumed**. Pierwsza nieudana obserwacja otwiera lukę w danych. Powtarzające się błędy utrzymują tę lukę otwartą. Gdy kontroler uruchamia się ponownie po pominięciu interwału, historia wskazuje również przekroczony termin. Kolejny prawidłowy pomiar steruje decyzją. Historyczne wartości wewnątrz luki są nieznane.

Umieść monitor dysku oraz jego zakwalifikowany potok czyszczący na kontrolerze będącym właścicielem wolumenu, jeśli czyszczenie musi być kontynuowane mimo partycji sieciowej. W celu scentralizowanego nadzoru wybierz zarejestrowany węzeł równorzędny jako źródło i pozostaw powiadomienia na kontrolerze operatora. Wdrażanie i odzyskiwanie we flocie mają własne potwierdzenia specyficzne dla celu. Każdy pokój Studio i dziennik przepływu ma jednego kontrolera-właściciela. [Architektura węzłów i floty](./architecture.md)

Aby umożliwić drugiemu kontrolerowi przejęcie własności nad przepływem ręcznych powiadomień, wyślij mu nieaktywny szkic do lokalnego przeglądu. Administrator docelowy decyduje, czy go aktywować. [Wyślij przepływ do innego kontrolera](./studio.md#peer-flow-review)

## Rozszerzanie kontrolera {#components}

Każdy komponent deklaruje swoją wersję, pola oraz porty wyjściowe. Programiści mogą zainstalować ograniczony pakiet komponentów JSON w ścieżce `$OMNITRON_HOME/flow-components.json` (należący do konta demona bez uprawnień zapisu dla grupy i pozostałych użytkowników; maksymalnie `64` komponenty) i załadować go przy uruchomieniu kontrolera:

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

Łącz wbudowane transformacje pól oraz opcjonalną decyzję końcową. Powstały komponent pojawia się w edytorze wizualnym oraz w katalogu MCP lidera. Jego odcisk cyfrowy (fingerprint) współtworzy zweryfikowaną rewizję przepływu.

Przykładowo, powyższy komponent **Disk reserve** wybiera `freeBytes` i stosuje próg z wartościami dolnymi i odzyskania zdefiniowanymi przez operatora. Udostępnia te same porty **low** i **recovered** w każdym projekcie. Błędnie sformułowany pakiet generuje komunikat diagnostyczny, podczas gdy wbudowane komponenty pozostają dostępne. Wersjonowany rejestr jest również dostępny dla niestandardowych hostów poprzez `@omnitron-dev/omnitron/flows`.

Przez RPC obiekt `OmnitronFlows` udostępnia metodę `submitProposal({ project, threadId, proposalId })` do przekazywania propozycji Studio administratorom projektu, stronicowane kursorowo `list` oraz `markNotificationsRead` (z `inboxFor` na `notifications`) do synchronizacji potwierdzeń odczytu poszczególnych użytkowników obok `OmnitronAlerts`. Podczas wycofywania kontrolera do starszego zapieczętowanego wydania należy najpierw upewnić się, że aktywne transfery przepływów i nowsze rekordy dziennika są zgodne z docelowym środowiskiem uruchomieniowym. [Praca z zespołem Studio](./studio.md#team-room)

## Programistyczne API przepływów — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Waliduj, kompiluj i podglądaj przepływy offline bez uruchamiania demona, korzystając z `@omnitron-dev/omnitron/flows` (grafy obsługują maksymalnie `maxFlowNodes` = `64` acykliczne węzły oraz `128` krawędzi):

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Waliduje strukturę, limit węzłów (`maxFlowNodes = 64`), acykliczność oraz schematy pól poszczególnych komponentów |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Jednorazowo kompiluje indeks sąsiedztwa lub uruchamia pojedynczy podgląd zwracający `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Waliduje tożsamość zdarzenia i limity danych skalarnych (maks. 32 klucze, 16 KiB) oraz sprawdza zarezerwowane typy zdarzeń demona (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Rejestrują niestandardowe wersjonowane komponenty (`name@version`) i umożliwiają przeglądanie dostępnych deskryptorów węzłów (`FlowNodeDescriptor`) |
