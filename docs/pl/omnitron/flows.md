---
id: "pl/omnitron/flows"
slug: "/pl/docs/omnitron/flows"
title: "Przepływy zdarzeń"
description: "Obserwuj hosta, modeluj decyzje i wysyłaj powiadomienia, zatwierdzone zadania konserwacyjne lub pracę dla członka Studio."
locale: "pl"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Przepływy zdarzeń {#event-flows}

Przepływ zamienia obserwację w decyzję na kontrolerze, który jest właścicielem przestrzeni roboczej. Administrator może narysować go w widoku **Przepływy**. Lider w Studio może zaproponować ten sam graf w pokoju zespołu. Oba otwierają się w tym samym edytorze, z tym samym katalogiem komponentów, walidatorem oraz podglądem na przykładowych zdarzeniach.

:::info{title="Podgląd interaktywny"}
Wypróbuj poniższy monitor dysku na przykładowym zdarzeniu przed aktywacją przepływu na hoście.
:::

Publiczny punkt wejścia `@omnitron-dev/omnitron/flows` udostępnia typy grafu, walidację, rejestr oraz ewaluator podglądu używane przez edytor. Podgląd oblicza odwiedzone węzły i proponowane efekty. Aktywacja upoważnia kontroler do ich dostarczenia. [Indeks API](../reference/api-index.mdx)

## Zbuduj monitor przestrzeni dyskowej {#disk-space}

Zacznij od szablonu monitorowania przestrzeni dyskowej. Wybierz wolumen na kontrolerze, ustaw interwał oraz wprowadź dolny próg i wyższy próg odzyskania. Domyślne wyjścia rejestrują lokalne powiadomienie, gdy kończy się miejsce, oraz kolejne po jego odzyskaniu.

Zarejestrowany przykład poniżej wchodzi w stan niskiego poziomu poniżej 10 GiB i wraca do normy przy 12 GiB. Przejdź przez obserwacje, aby zobaczyć, kiedy należy podjąć akcję. Próbki zostały ocenione przez silnik przepływów Omnitron.

<DiskFlowTrace hydrate="visible" locale="pl" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wybierz źródło, wprowadź przykładowe zdarzenie i sprawdź podświetlone połączenia. Podgląd wyświetla dane i efekty, które dotarłyby do każdego miejsca docelowego. Zapisz wersję roboczą, sprawdź docelową przestrzeń roboczą i aktywuj jej sprawdzoną rewizję. Kontroler zapisuje kolejne obserwacje i dostarczenia w swojej lokalnej historii. Operator projektu może wyświetlić podgląd propozycji zespołu i użyć opcji **Wyślij do przeglądu administratora**, aby udostępnić jej definicję administratorom tego kontrolera. Projekt i stos określają, gdzie pojawi się wersja robocza oraz do jakich akcji może być kierowana. Operator otrzymuje potwierdzenie dla tej rewizji. Prywatny pokój, konwersacje z dostawcami oraz konektory pozostają przy zespole. Administrator otwiera przesłaną wersję roboczą w docelowej przestrzeni roboczej i dokonuje jej przeglądu przed aktywacją.

## Wybierz akcję {#actions}

| Komponent | Rezultat |
| --- | --- |
| Powiadomienie lokalne | Rejestruje powiadomienie widoczne dla operatora w przestrzeni roboczej przepływu. |
| Przypisz zadanie Studio | Wysyła skonfigurowane przypisanie do określonego zespołu i członka. Dostarczenie identyfikuje wynikową turę. |
| Poproś o przegląd potoku | Przygotowuje wybraną rewizję potoku do inspekcji przez administratora. |
| Uruchom zatwierdzony potok wydania | Uruchamia przypięty potok konserwacyjny projektu, wykorzystując ograniczone lokalne kroki wydania. Odczyty dysku i przychodzące komunikaty nigdy nie stają się parametrami poleceń. |

Aby zautomatyzować czyszczenie, najpierw opublikuj i zakwalifikuj zadanie konserwacyjne projektu, które wie, jakimi danymi zarządza. Powiąż jego lokalny potok wydania i rewizję z gałęzią niskiego poziomu. Drugi sygnał w tym samym przedziale niskiego poziomu miejsca utrzymuje incydent otwarty. Kolejne czyszczenie staje się kwalifikowane po odzyskaniu przestrzeni i ponownym spadku. Administrator może wstrzymać przepływ i sprawdzać poszczególne dostarczenia. [Wykonywanie potoków i odzyskiwanie](./automation.md)

## Podłącz źródło zdarzeń {#sources}

Źródło ręczne przyjmuje dane testowe. Źródło zdarzeń przychodzących wybiera typ zdarzenia. Uwierzytelnieni klienci Netron wysyłają zdarzenie do konkretnej aktywacji, a kontroler może obserwować zdarzenia cyklu życia aktywnego stosu w swojej przestrzeni roboczej. Kontroler będący offline pomija lokalne rozgłoszenia. Przeciążenie (backpressure) przed przyjęciem jest zgłaszane przez kontroler. Źródło dysku odczytuje dostępne bajty systemu plików w ramach konta systemu operacyjnego kontrolera.

Zdarzenie identyfikuje swój węzeł źródłowy, typ oraz nazwane wartości. Użyj opcji **Wybierz pola**, aby ograniczyć dane docierające do wyjścia. Gałęzie mogą działać niezależnie. Kontroler zatwierdza przetworzone zdarzenie, warunek oraz identyfikatory dostarczeń razem. Powtórzenie tego samego wysłanego zdarzenia zwraca oryginalne potwierdzenie. Zmiana jego zawartości pod tą samą tożsamością powoduje konflikt.

## Monitoruj sieć mesh z jednego kontrolera {#mesh}

Wybierz **Zarejestrowany węzeł** jako źródło dysku. Wskaż węzeł z rejestru floty oraz dokładny punkt montowania zgłoszony przez jego demona. Rewizja wiąże identyfikator węzła, punkt końcowy zarządzania oraz zatwierdzony klucz hosta SSH. Świeży, uwierzytelniony odczyt przekazuje do grafu identyfikator węzła, punkt montowania oraz dostępne bajty. Kontroler, który aktywował przepływ, jest właścicielem jego progów, powiadomień oraz potwierdzeń dostarczenia.

Rozłączony węzeł równorzędny (peer), brakujący punkt montowania lub zmieniony klucz hosta pojawia się jako błąd źródła. Poprzedni stan progu pozostaje aktywny do czasu nadejścia prawidłowej próbki. Zastąpienie rejestracji lub zmiana jej zaufanej tożsamości wymaga nowego przeglądu. Wiele przepływów na tym samym kontrolerze współdzieli migawkę węzła podczas przebiegu próbkowania. Na węzłach Linux komponent `mesh.disk@1` mierzy `/` poprzez przypięte `OmnitronInfra.inspectHostServices` (weryfikując `/etc/os-release` zakotwiczone w punkcie montowania `/`) i odczytuje punkty montowania inne niż główny za pomocą lekkiego `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Otwórz **Ostatnie zdarzenia** w zapisanym przepływie, aby zobaczyć wpisy **Próbkowanie przerwane** oraz **Próbkowanie wznowione**. Pierwsza nieudana obserwacja otwiera lukę. Powtarzające się błędy utrzymują tę lukę otwartą. Gdy kontroler uruchomi się ponownie po pominięciu interwału, historia wskazuje również przekroczony termin. Kolejny prawidłowy pomiar steruje decyzją. Historyczne wartości wewnątrz luki są nieznane.

Umieść monitor dysku i jego zakwalifikowany potok czyszczenia na własnym kontrolerze wolumenu, gdy czyszczenie musi być kontynuowane pomimo podziału sieci. Na potrzeby centralnego nadzoru wybierz zarejestrowanego peera jako źródło, a powiadomienia utrzymuj na kontrolerze operatora. Wdrażanie we flocie i odzyskiwanie mają własne potwierdzenia specyficzne dla celu. Każdy pokój Studio oraz dziennik przepływów ma jednego kontrolera-właściciela. [Architektura węzłów i floty](./architecture.md)

Aby pozwolić drugiemu kontrolerowi na posiadanie przepływu powiadomień ręcznych, wyślij mu nieaktywną wersję roboczą do lokalnego przeglądu. Administrator docelowy decyduje, czy go aktywować. [Wyślij przepływ do innego kontrolera](./studio.md#peer-flow-review)

## Rozszerz kontroler {#components}

Każdy komponent deklaruje swoją wersję, pola i porty wyjściowe. Programiści mogą zainstalować ograniczony pakiet komponentów JSON w `$OMNITRON_HOME/flow-components.json` (należący do konta demona, bez uprawnień zapisu dla grupy i innych użytkowników; maksymalnie `64` komponenty) i załadować go podczas uruchamiania kontrolera:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Łącz wbudowane transformacje pól oraz opcjonalną decyzję końcową. Powstały komponent pojawia się w edytorze graficznym oraz w katalogu MCP lidera. Jego odcisk palca (fingerprint) wchodzi w skład przeglądanej rewizji przepływu.

Na przykład powyższy komponent **Rezerwa dysku** wybiera `freeBytes` i stosuje próg ze zdefiniowanymi przez operatora wartościami dolnej granicy i odzyskania. W każdym projekcie udostępnia te same porty **low** i **recovered**. Nieprawidłowo sformatowany pakiet generuje komunikat diagnostyczny, podczas gdy komponenty wbudowane pozostają dostępne. Wersjonowany rejestr jest również dostępny dla niestandardowych hostów poprzez `@omnitron-dev/omnitron/flows`.

Poprzez RPC `OmnitronFlows` udostępnia `submitProposal({ project, threadId, proposalId })` do przekazywania propozycji Studio administratorom projektu, stronicowane kursorowo `list` oraz `markNotificationsRead` (z `inboxFor` na `notifications`) do synchronizacji potwierdzeń odczytu poszczególnych użytkowników obok `OmnitronAlerts`. Podczas wycofywania kontrolera do starszego zapieczętowanego wydania należy najpierw upewnić się, że aktywne transfery przepływów i nowsze rekordy dziennika są zgodne z docelowym środowiskiem uruchomieniowym. [Praca z zespołem Studio](./studio.md#team-room)

## Programistyczne API przepływów — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Waliduj, kompiluj i testuj podgląd przepływów offline bez uruchamiania demona za pomocą
`@omnitron-dev/omnitron/flows` (grafy obsługują do `maxFlowNodes` = `64`
węzłów acyklicznych oraz `128` krawędzi):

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
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Kompiluje jednorazowo indeks sąsiedztwa lub uruchamia jednorazowy podgląd zwracający `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Waliduje tożsamość zdarzenia oraz ograniczenia danych skalarnych (maks. 32 klucze, 16 KiB) i sprawdza zastrzeżone typy zdarzeń demona (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Rejestrują niestandardowe wersjonowane komponenty (`name@version`) i pozwalają sprawdzić dostępne deskryptory węzłów (`FlowNodeDescriptor`) |
