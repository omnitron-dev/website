---
id: "pl/omnitron/flows"
slug: "/pl/docs/omnitron/flows"
title: "Przepływy zdarzeń"
description: "Obserwuj hosta, modeluj decyzje i wysyłaj powiadomienia, zweryfikowane zadania konserwacyjne lub pracę dla członka Studio."
locale: "pl"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Przepływy zdarzeń {#event-flows}

Przepływ zamienia obserwację w decyzję na kontrolerze będącym właścicielem przestrzeni roboczej. Administrator może narysować go w widoku **Flows**. Lider Studio może zaproponować ten sam graf w pokoju zespołu. Oba otwierają się w tym samym edytorze, z tym samym katalogiem komponentów, walidatorem i podglądem przykładowych zdarzeń.

:::info{title="Interaktywny podgląd"}
Wypróbuj poniższy monitor dysku z przykładowym zdarzeniem przed aktywowaniem przepływu na hoście.
:::

Publiczny punkt wejścia `@omnitron-dev/omnitron/flows` udostępnia typy grafu, walidację, rejestr i ewaluator podglądu używane przez edytor. Podgląd wylicza odwiedzone węzły i proponowane efekty. Aktywacja upoważnia kontroler do ich dostarczania. [Indeks API](../reference/api-index.mdx)

## Budowanie monitora przestrzeni dyskowej {#disk-space}

Zacznij od szablonu przestrzeni dyskowej. Wybierz wolumen na kontrolerze, ustaw interwał oraz wprowadź niski próg i wyższy próg przywrócenia. Domyślne wyjścia rejestrują lokalne powiadomienie, gdy zaczyna brakować miejsca, oraz kolejne po odzyskaniu przestrzeni.

Poniższy zarejestrowany przykład wchodzi w stan niski poniżej 10 GiB i wraca do normy przy 12 GiB. Przechodź przez kolejne obserwacje, aby zobaczyć, kiedy wymagana jest akcja. Próbki zostały przetworzone przez silnik przepływów Omnitron.

<DiskFlowTrace hydrate="visible" locale="pl" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Wybierz źródło, wprowadź przykładowe zdarzenie i sprawdź podświetlone połączenia. Podgląd wyświetla dane i efekty, które dotarłyby do każdego miejsca docelowego. Zapisz szkic, sprawdź docelową przestrzeń roboczą i aktywuj jej zweryfikowaną rewizję. Kontroler zapisuje kolejne obserwacje i dostarczenia w swojej lokalnej historii. Operator projektu może podejrzeć propozycję zespołu i użyć opcji **Prześlij do przeglądu administratora**, aby udostępnić jej definicję administratorom tego kontrolera. Projekt i stos określają, gdzie pojawi się szkic oraz na jakie akcje może kierować. Operator otrzymuje potwierdzenie dla tej rewizji. Prywatny pokój, rozmowy z dostawcami i konektory pozostają przy zespole. Administrator otwiera przesłany szkic w docelowej przestrzeni roboczej i przegląda go przed aktywacją.

## Wybór akcji {#actions}

| Komponent | Rezultat |
| --- | --- |
| Powiadomienie lokalne | Rejestruje powiadomienie widoczne dla operatora w przestrzeni roboczej przepływu. |
| Przypisz zadanie Studio | Wysyła skonfigurowane przypisanie do konkretnego zespołu i członka. Dostarczenie identyfikuje wynikową turę. |
| Zażądaj przeglądu potoku | Przygotowuje wybraną rewizję potoku do inspekcji przez administratora. |
| Uruchom zatwierdzony potok wydania | Uruchamia przypięty potok konserwacyjny projektu za pomocą ograniczonych lokalnych kroków wydania. Odczyty dysku i przychodzące komunikaty nigdy nie stają się parametrami poleceń. |

Aby zautomatyzować czyszczenie, najpierw opublikuj i zakwalifikuj zadanie konserwacyjne projektu, które wie, jakimi danymi zarządza. Powiąż jego lokalny potok wydania i rewizję z gałęzią niskiego poziomu. Drugi sygnał w trakcie tego samego przedziału niskiej ilości miejsca utrzymuje incydent otwarty. Kolejne czyszczenie staje się dopuszczalne dopiero po powrocie do normy i ponownym spadku. Administrator może wstrzymać przepływ i sprawdzić poszczególne dostarczenia. [Wykonywanie i odzyskiwanie potoków](./automation.md)

## Podłączanie źródła zdarzeń {#sources}

Źródło ręczne przyjmuje dane testowe. Źródło zdarzeń przychodzących wybiera typ zdarzenia. Uwierzytelnieni klienci Netron wysyłają zdarzenie do konkretnej aktywacji, a kontroler może obserwować na żywo zdarzenia cyklu życia stosu w swojej przestrzeni roboczej. Kontroler będący offline pomija lokalne rozgłoszenia. Przeciążenie (backpressure) przed przyjęciem jest zgłaszane przez kontroler. Źródło dyskowe odczytuje dostępne bajty systemu plików na koncie systemowym kontrolera.

Zdarzenie identyfikuje swój węzeł źródłowy, typ oraz nazwane wartości. Użyj opcji **Wybierz pola**, aby ograniczyć dane docierające do wyjścia. Gałęzie mogą działać niezależnie. Kontroler zatwierdza przetworzone zdarzenie, warunek oraz identyfikatory dostarczenia razem. Ponowne przesłanie tego samego zdarzenia zwraca pierwotne potwierdzenie. Zmiana jego zawartości przy zachowaniu tej samej tożsamości powoduje konflikt.

## Monitorowanie siatki mesh z jednego kontrolera {#mesh}

Wybierz **Zarejestrowany węzeł** jako źródło dyskowe. Wskaż węzeł z rejestru floty oraz dokładny punkt montowania zgłoszony przez jego demona. Rewizja wiąże identyfikator węzła, punkt końcowy zarządzania i zatwierdzony klucz hosta SSH. Świeży, uwierzytelniony odczyt przekazuje do grafu identyfikator węzła, punkt montowania i liczbę dostępnych bajtów. Kontroler, który aktywował przepływ, jest właścicielem jego progów, powiadomień oraz potwierdzeń dostarczenia.

Rozłączony peer, brakujący punkt montowania lub zmieniony klucz hosta pojawia się jako błąd źródła. Poprzedni stan progu pozostaje utrzymany do momentu nadejścia prawidłowej próbki. Zastąpienie rejestracji lub zmiana jej zaufanej tożsamości wymaga ponownego przeglądu. Wiele przepływów na tym samym kontrolerze współdzieli migawkę peera podczas przebiegu próbkowania.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Otwórz **Ostatnie zdarzenia** na zapisanym przepływie, aby zobaczyć wpisy **Próbkowanie przerwane** i **Próbkowanie wznowione**. Pierwsza nieudana obserwacja otwiera lukę. Kolejne błędy utrzymują tę lukę otwartą. Gdy kontroler uruchamia się ponownie po pominięciu interwału, historia wskazuje również przekroczony termin. Następny prawidłowy pomiar steruje decyzją. Historyczne wartości wewnątrz luki są nieznane.

Umieść monitor dysku i jego zakwalifikowany potok czyszczenia na własnym kontrolerze wolumenu, jeśli czyszczenie musi działać mimo podziału sieci. Aby zapewnić centralny nadzór, wybierz zarejestrowanego peera jako źródło i utrzymuj powiadomienia na kontrolerze operatora. Wdrażanie i odzyskiwanie na flocie mają własne potwierdzenia przypisane do celu. Każdy pokój Studio i dziennik przepływu ma jednego kontrolera będącego właścicielem. [Architektura węzłów i floty](./architecture.md)

Aby pozwolić drugiemu kontrolerowi przejąć własność ręcznego przepływu powiadomień, wyślij mu nieaktywny szkic do lokalnego przeglądu. Docelowy administrator decyduje, czy go aktywować. [Wyślij przepływ do innego kontrolera](./studio.md#peer-flow-review)

## Rozszerzanie kontrolera {#components}

Każdy komponent deklaruje swoją wersję, pola i porty wyjściowe. Programiści mogą zainstalować ograniczony pakiet komponentów JSON w `$OMNITRON_HOME/flow-components.json` i załadować go podczas uruchamiania kontrolera. Komponuj wbudowane transformacje pól oraz opcjonalną decyzję końcową. Powstały komponent pojawia się w edytorze dla użytkownika oraz w katalogu MCP lidera. Jego odcisk palca (fingerprint) wchodzi w skład przeglądanej rewizji przepływu.

Na przykład komponent **Rezerwa dysku** może wybrać `freeBytes` i zastosować próg z wartościami dolną i przywrócenia zdefiniowanymi przez operatora. Udostępnia te same porty **low** i **recovered** w każdym projekcie. Błędnie sformatowany pakiet generuje komunikat diagnostyczny, podczas gdy wbudowane komponenty pozostają dostępne. Wersjonowany rejestr jest również dostępny dla niestandardowych hostów poprzez `@omnitron-dev/omnitron/flows`. [Praca z zespołem Studio](./studio.md#team-room)

## Programistyczne API przepływów — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Waliduj, kompiluj i podglądaj przepływy offline bez uruchamiania demona za pomocą
`@omnitron-dev/omnitron/flows` (grafy obsługują do `maxFlowNodes` = `64`
acyklicznych węzłów i `128` krawędzi):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Tworzy standardowy czterowęzłowy monitor dysku (`host.disk@1` → `logic.threshold@1` → dwie gałęzie `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Waliduje strukturę, limit węzłów (`maxFlowNodes = 64`), acykliczność oraz schematy pól dla poszczególnych komponentów |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Jednorazowo kompiluje indeks sąsiedztwa lub uruchamia pojedynczy podgląd zwracający `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Waliduje tożsamość zdarzenia i limity danych skalarnych (maks. 32 klucze, 16 KiB) oraz sprawdza zastrzeżone typy zdarzeń demona (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Rejestrują niestandardowe wersjonowane komponenty (`name@version`) i pozwalają przeglądać dostępne deskryptory węzłów (`FlowNodeDescriptor`) |
