---
id: "pl/omnitron/studio"
slug: "/pl/docs/omnitron/studio"
title: "Agent Studio i automatyzacja"
description: "Utwórz zespół z modelem wiodącym, podłącz lokalne adaptery, dziel się pracą i przeglądaj propozycje automatyzacji na żywo w edytorze przepływów."
locale: "pl"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio i automatyzacja {#agent-studio-and-automation}

:::info{title="Dostępność"}
Omnitron 0.4.15 zawiera pokoje zespołowe, lokalne konektory subskrypcyjne, wizualny edytor przepływów oraz szablony startowe projektów, które można przejrzeć przed utworzeniem. Delegowanie zadań między kontrolerami, natywne klienty mobilne oraz operacje na urządzeniach pozostają celami projektowymi. [Informacje o wydaniu](../community/changelog.md)
:::

Punkt wejścia `@omnitron-dev/omnitron/studio/mcp` udostępnia funkcję `openStudioMcp` dla lokalnego punktu końcowego narzędzi o zakresie ograniczonym do tury. Konektor dostarcza funkcję wywołania oraz sygnał przerwania. Pokój i jego delegowana tura określają, które żądania są autoryzowane. [Indeks API](../reference/api-index.mdx)

## Praca z zespołem {#team-room}

Otwórz **Agent Studio → Nowy zespół** w przestrzeni roboczej projektu. Nadaj pokojowi nazwę. Wybierz model wiodący obsługujący narzędzia pokoju i wskaż, którzy inni dostawcy mogą uczestniczyć. Ustaw maksymalną liczbę członków, limit delegacji oraz poziom kosztów. Możesz sprawdzić pusty zespół przed wysłaniem pierwszej wiadomości.

Podłącz zainstalowany adapter za pomocą polecenia `omnitron studio connect <project> --account <id> --provider <name>`. Studio wyświetla polecenie dla wybranego konta i przestrzeni roboczej. Uruchom `omnitron studio doctor` na kontrolerze, aby sprawdzić ich dostępność. Codex oraz obsługiwane, zalogowane instalacje Claude Code mogą pełnić rolę modelu wiodącego w pokoju. Antigravity może wykonać przydzielone zadanie za pomocą swojego ścisłego adaptera bezgłowego. Wbudowane sprawdzenie dla Kimi informuje, czy instalacja jest dostępna. Uruchomienie Kimi w pokoju wymaga konektora zakwalifikowanego dla tej instalacji.

Aby podłączyć własną usługę inferencji, uruchom konektor na kontrolerze z uprawnieniami jego administratora. Konektor wywołuje `OmnitronStudio.connectAdapter` i ogłasza swoje modele dla jednego konta Console oraz projektu pod nazwą taką jak `example.org/research`. Wybierz go jako model wiodący, jeśli udostępnia narzędzia pokoju, lub włącz go w **Limity zespołu → Dozwolone adaptery** przed przydzieleniem mu pracy. Istniejące zespoły zachowują swoich zatwierdzonych dostawców w miarę pojawiania się nowych konektorów.

| Chcesz | Gdzie to zrobić | Co możesz zweryfikować |
| --- | --- | --- |
| Wysłać pytanie do jednego członka | Wybierz odbiorcę w sekcji **Czat** | Dziennik wskazuje nadawcę, odbiorcę oraz wynik dostawcy |
| Podzielić pracę między dwa modele | **Członkowie → Dodaj członka**, następnie **Zadania**, lub poproś model wiodący o delegowanie | Niezależne zadania, status i zwrócone wyniki |
| Zachować uzgodnione ograniczenie | **Pamięć → Dodaj notatkę** | Autor i rewizja, w tym konflikt, jeśli ktoś inny wcześniej edytował notatkę |
| Przekształcić sugestię w automatyzację | **Przepływy → Otwórz w edytorze przepływów** | Oryginalna przestrzeń robocza, edytowalny graf, przykładowe zdarzenie i proponowane dostarczenia |

Model wiodący może przeglądać katalogi podłączonych modeli i poprosić kontroler o włączenie wykwalifikowanego specjalisty. Wybór modelu respektuje limity dostawców i ceny ustawione dla pokoju. Sama nazwa modelu ogłaszana przez konektor nie daje żadnych informacji o jego koszcie ani możliwościach. Gdy przydzieleni wykonawcy zakończą pracę, ich wyniki stają się dostępne dla modelu wiodącego w celu syntezy w jego pierwotnej konwersacji u dostawcy.

Członkowie zespołu mogą czytać jawnie udostępnione tury i notatki. Lokalne subskrypcje, konwersacje u dostawców oraz sesja operatora pozostają prywatne. Aby przekazać propozycję innemu administratorowi, wybierz w pokoju **Prześlij do przeglądu administratora** i skopiuj link do przeglądu. Otwiera on udostępniony graf w przestrzeni roboczej projektu. Administrator może sprawdzić jego parametry oraz przykładowe efekty przed aktywacją. [Utwórz przepływ monitorowania miejsca na dysku](./flows.md)

### Lokalny interfejs CLI konektora, polityka modeli i niestandardowe adaptery {#studio-cli-and-model-policy}

Sprawdź zainstalowane narzędzia CLI dostawców i podłącz lokalny adapter subskrypcyjny z hosta kontrolera:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Współbieżność i limity ładunku:** opcja `--jobs` przyjmuje `1–8` równoległych tur (domyślnie `1` aktywna, `16` w kolejce). Pojedyncze wiadomości oraz załączone fragmenty tekstu są ograniczone do `32 KiB`. Przerwane tury udostępniają jawne akcje: **Zatrzymaj turę**, **Ponów to samo żądanie** oraz **Wycofaj żądanie**.
- **Odpowiedzialności i polityka wyboru modelu:** każde zadanie w Studio deklaruje jedną odpowiedzialność — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) lub `operator` (`general`/`reasoning`). Określają one oczekiwany rezultat (`analysis`, `patch`, `review`, `runbook`) i nigdy nie zastępują systemu RBAC w Omnitron. Współdzielone funkcje pomocnicze bezpieczne dla przeglądarki (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`) wymagają jawnego pułapu `maxPrice` lub `maxCostTier` przy automatycznym wyborze, rozstrzygają remisy według identyfikatora modelu w kolejności punktów kodowych, zachowują brakujące liczniki tokenów lub opłat jako `null` (nigdy `0`) oraz odmawiają cichego przełączenia na model zastępczy przy ponowieniu.
- **Niestandardowe adaptery dostawców:** lokalny proces administratora łączy się przez `UnixSocketTransport`, ogłasza do `32` katalogów na konto pod identyfikatorem dostawcy z przestrzenią nazw (takim jak `example.org/research`) i wykonuje pętlę `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` na `OmnitronStudio`, serwując narzędzia o zakresie tury za pośrednictwem `openStudioMcp` → `OmnitronStudio.teamTool`.

## Wypróbuj Agent Studio {#try-agent-studio}

1. Otwórz **Przestrzeń robocza → Agent Studio** jako operator lub administrator. Wybierz Codex lub Antigravity. W sekcji **Szczegóły połączenia** skopiuj polecenie połączenia i uruchom je na hoście demona jako użytkownik systemu operacyjnego będący właścicielem subskrypcji. Pozostaw ten proces uruchomiony.
2. Wybierz **Zaplanuj projekt** w systemowej przestrzeni roboczej. Opisz pracę oraz jeden wynik, który można zaobserwować. Na przykład: „Zapisuj wynik lokalnego sprawdzenia, abym mógł go obejrzeć jutro”. Analityk dopyta o brakujące szczegóły, takie jak to, czy sprawdzenie uruchamia się na żądanie, czy wymaga stałej usługi działającej w tle.
3. Otwórz **Przejrzyj szablon startowy projektu**, gdy rekomendacja będzie gotowa. Formularz pokazuje docelową przestrzeń roboczą, dokładne zależności, polecenia, efekty oraz pliki źródłowe. Możesz zmienić dowolny wybór. Serwer wygeneruje nowy przegląd po zmianie planu.
4. Administrator może wybrać **Utwórz projekt**, aby zapisać i zarejestrować przejrzane pliki. Wygenerowany plik README zawiera polecenia instalacji i pierwszego uruchomienia. Ten sam formularz jest dostępny bezpośrednio w sekcji **Projekty**.

W przypadku istniejącego, zarejestrowanego projektu wybierz jego przestrzeń roboczą i otwórz tam konwersację. Konektor wykrywa modele z zainstalowanego CLI dostawcy. Wybierz model jawnie lub podaj kwalifikowaną politykę do automatycznego kierowania według zadania i budżetu. Każda zakończona tura zapisuje liczby tokenów raportowane przez dostawcę. Prywatny, tymczasowy katalog roboczy oddziela konwersację od plików projektu. **Załącz tekst** dodaje zaznaczony tekst do edytowalnego promptu. Dostawca otrzymuje przesłany tekst przez konto subskrybenta.

[Wybór między Xec, Kysera i usługą](./projects.md#choose-a-project) wyjaśnia dokładnie, co uruchamia każdy szablon startowy.

## Przekazywanie przepływu do przeglądu na inny kontroler {#peer-flow-review}

Omnitron 0.4.15 zawiera ten przepływ pracy. Oba kontrolery muszą hostować **Przepływy**, a kontroler wysyłający musi mieć zarejestrowany kontroler odbierający oraz zatwierdzony jego klucz hosta SSH.

Transfer akceptuje zapisane grafy o rozmiarze do 64 KiB zawierające węzły **Ręczne wejście** oraz **Lokalne powiadomienie**. Udostępnia nazwę przepływu, węzły, treść powiadomienia oraz połączenia. Wiadomości ze Studio, pamięć i poświadczenia dostawców pozostają na kontrolerze źródłowym. W przypadku prywatnej propozycji ze Studio użyj najpierw opcji **Prześlij do przeglądu administratora**, aby lokalny administrator mógł otworzyć zapisaną rewizję.

1. **Administrator wysyłający.** Otwórz zapisany przepływ w jego projekcie i wybierz **Udostępnij kontrolerowi**. Wybierz węzeł odbierający, przejrzyj graf, a następnie wybierz **Przygotuj ofertę publiczną**. Przekaż ofertę publiczną administratorowi odbierającemu przez ustalony kanał komunikacji.
2. **Administrator odbierający.** Otwórz **Przepływy** w projekcie o tej samej nazwie i wybierz ten sam stos, jeśli źródło go używa. Wybierz **Odbierz przepływ**, wklej ofertę i zweryfikuj z nadawcą identyfikator transferu, rejestrację źródłową oraz skrót grafu. Wybierz **Wystaw zaproszenie** i odeślij zaproszenie publiczne. Jest ono ważne przez dziesięć minut i może zostać wycofane za pomocą **Odwołaj zaproszenie** do czasu nadejścia szkicu.
3. **Administrator wysyłający.** Wklej zaproszenie, zweryfikuj rejestrację odbierającą i wybierz **Wyślij przejrzany graf**. Nadawca weryfikuje instalację wystawiającą na uwierzytelnionym połączeniu Netron przed wysłaniem zaszyfrowanego grafu. Każda strona sprawdza własną rejestrację projektu.
4. **Administrator odbierający.** Użyj pierwotnej oferty z opcją **Sprawdź przychodzący transfer**, a następnie **Otwórz odebrany szkic**. Miejsce docelowe zapisuje razem jeden nieaktywny szkic oraz jego potwierdzenie odbioru. Podejrzyj graf i osobno zatwierdź aktywację w ramach sesji lokalnej. Każdy kontroler może teraz niezależnie edytować i obsługiwać swoją kopię.

Jeśli odpowiedź zostanie utracona, otwórz ponownie oryginalny zapisany przepływ, wybierz ten sam węzeł, wklej oryginalne zaproszenie i wybierz **Sprawdź potwierdzenie odbioru**. Po zaakceptowaniu transfer zwraca swój pierwszy docelowy identyfikator szkicu oraz rewizję niezależnie od restartów, wygaśnięcia zaproszenia i późniejszych edycji. Jeśli dostarczenie nadal nie jest potwierdzone, zachowaj oryginalne zaproszenie do kolejnego sprawdzenia. Odwołane lub wygasłe, nieużyte zaproszenie wymaga utworzenia nowej oferty.

## Przepływy pracy i ich obecne ograniczenia {#the-everyday-experience}

| Przepływ pracy | Dostępne w 0.4.15 | Co nadal wymaga implementacji |
| --- | --- | --- |
| Rozpoczęcie projektu | Omawianie wymagań, przeglądanie plików i zależności szablonu startowego oraz zatwierdzanie utworzenia w Projektach | Edycje agenta w odizolowanym katalogu roboczym z niezależną akceptacją |
| Zmiana istniejącego projektu | Otwieranie pokoju Studio, załączanie wybranego tekstu, przydzielanie recenzenta i zapisywanie wyniku | Stosowanie zaproponowanej przez agenta łatki w drzewie roboczym |
| Automatyzacja operacji | Rysowanie grafu, podgląd próbki, przegląd rewizji oraz śledzenie potwierdzeń dostarczenia | Edycja i aktywacja grafu innego kontrolera z poziomu tego samego edytora |
| Obserwacja sieci mesh | Wybieranie zarejestrowanego węzła i punktu montowania, obserwacja wolnego miejsca oraz sprawdzanie luk po ponownym połączeniu | Odtwarzanie próbek, które nigdy nie dotarły do kontrolera monitorującego |
| Praca z telefonu | Korzystanie z responsywnej konsoli Console do śledzenia zadań i przeglądania propozycji | Natywne klienty mobilne oraz operacje na urządzeniach wymagające zgody |

## Podstawy i pozostałe prace {#implementation-baseline}

Zweryfikowano względem [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
oraz [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
16 listopada 2026 roku. Tabela opisuje tamtą historyczną implementację. Powyższe przewodniki opisują wydane później pokoje zespołowe, MCP o zakresie tury oraz trwałą skrzynkę odbiorczą przepływów.

| Istniejąca implementacja | Ponowne wykorzystanie | Luki do uzupełnienia przed wdrożeniem tego projektu |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) i Xec Pipeline | Walidacja grafu, wykonywanie, anulowanie, sprawdzanie rewizji i rekordy uruchomień | Wyłącznie wyzwalacze ręczne; restart oznacza nieukończone prace jako przerwane; nie jest to trwały silnik dowolnych przepływów pracy |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Przekazywanie danych, kolejność zależności i posiadane zakresy poleceń | Stan zadania jest przechowywany w pamięci; wywołania zwrotne JavaScript nie są automatycznie odtwarzalne |
| Operacje wydań i kopii zapasowych w Omnitron | Plany z określonym zakresem, tożsamości artefaktów, wybrane dzienniki operacji i uzgadnianie | Brak uniwersalnego kontraktu dokładnie-raz (exactly-once) dla dowolnych efektów zewnętrznych |
| Netron, Titan i Access | Prymitywy komunikacji, cyklu życia, podmiotów i polityk | Delegacja agentów o zakresie uruchomienia i egzekwowanie na każdej granicy narzędzia |
| [Mostek MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Istniejące lokalne narzędzia operatora | Cykl życia protokołu, walidacja, anulowanie i ograniczona współbieżność wymagają kwalifikacji przed użyciem jako broker agenta o ograniczonych uprawnieniach |
| Prism i Lumen | Współdzielone UI, interaktywna dokumentacja, lokalne wyszukiwanie i statyczna publikacja | Natywne renderery mobilne oraz wizualne tworzenie dodatkowych operacji przepływu pracy |

Mostek MCP w tej rewizji ogłasza na sztywno starszy protokół i wersję, samodzielnie wysyła
powiadomienie o inicjalizacji oraz ignoruje powiadomienia o anulowaniu.
Istniejący lokalny dostęp operatora nie może być reprezentowany jako tożsamość
agenta w piaskownicy. Autorytetem w zakresie delegacji i izolacji pozostaje
[projekt bezpieczeństwa agentów](./agents.md); niniejszy dokument dodaje semantykę
tworzenia, federacji i przepływów pracy bez definiowania drugiego systemu uprawnień.

## Systemy referencyjne dla koordynacji i automatyzacji {#reference-systems}

| System referencyjny | Przydatny wkład projektowy | Decyzja Omnitron |
| --- | --- | --- |
| [Architektura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/overview.md) | Przestrzenie robocze zarządzane przez serwer, współdzielony stan klienta, transakcyjna obsługa intencji i efektów | Zachować te granice; używać Netron/Titan oraz istniejącego modelu operacji |
| [Środowisko uruchomieniowe połączeń T3](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/connection-runtime.md) | Jeden cykl życia połączenia na środowisko; oddzielenie kondycji transportu od świeżości danych | Umieścić współdzieloną synchronizację w warstwie klienta Netron, a nie w poszczególnych widokach |
| [Impeccable](https://impeccable.style/docs/) | Kontekst produktu, kontekst systemu projektowego, ukierunkowana krytyka i deterministyczne kontrole projektu | Wbudowane wersjonowane wytyczne jakościowe oraz niezależne kontrole; subiektywna krytyka pozostaje oznaczoną oceną |
| [Zespoły Claude Code](https://code.claude.com/docs/en/agent-teams) | Jeden lider, nazwani członkowie zespołu, lista zadań i adresowane wiadomości | Każdy uczestnik pokoju może korzystać z innego lokalnego adaptera i konwersacji dostawcy |
| [Orkiestracja agentów OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Menedżer może zachować odpowiedzialność podczas pracy specjalistów | Zbierać wyniki grupy przydziału w jedną akcję następczą dla tego samego lidera |
| [Zespoły selektorów AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) i [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Wybór ról i jawne zakończenie | Powiązać uczestnictwo ze zweryfikowanymi katalogami i ograniczać pracę podrzędną na żądanie operatora |
| [Koncepcje Node-RED](https://nodered.org/docs/user-guide/concepts) | Przepływy sterowane komunikatami, podprzepływy wielokrotnego użytku i czytelna kompozycja | Typowane porty oraz jawna trwałość, ciśnienie wsteczne (backpressure) i polityka efektów |
| [Tryb kolejki n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Oddzielne przyjmowanie zgłoszeń (ingress), kolejkowanie zadań i workery | Ograniczone kolejki projektów i jawne dopuszczanie (admission); wykonanie pozostaje w Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Jawne kroki agenta, stan przepływu i decyzje człowieka | Kroki agenta korzystają z tego samego kontraktu zadania i weryfikatora co inne punkty wejścia |
| [Wykonanie Temporal](https://docs.temporal.io/workflow-execution) i [akcje Restate](https://docs.restate.dev/foundations/actions) | Trwałe przejścia stanów i rejestrowane wyniki zewnętrzne | Przyjąć jawną semantykę trwałości bez cichego dodawania kolejnej usługi wykonawczej |

T3 Code posiada pełnoprawnych [klientów mobilnych Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/apps/mobile/package.json)
oraz [powłokę desktopową Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/apps/desktop/package.json).
Jego [analityka produktu](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/product-analytics.md)
oraz [granica systemu plików konta serwera](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/environment-auth.md)
nie są ustawieniami domyślnymi proponowanymi w tym dokumencie. Przestrzeń robocza agenta w Omnitron musi być
odizolowana od konta kontrolera i innych projektów. Ten projekt nie wymaga
żadnej zewnętrznej usługi analitycznej.

Są to opracowania referencyjne, a nie zależności wybrane do kopiowania. T3 Code jest
objęte [licencją MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/LICENSE).
[Licencja Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) projektu Impeccable
oraz odpowiednie noty mają zastosowanie do ponownie wykorzystanych materiałów. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
oraz [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) mają
granice licencyjne różniące się w zależności od komponentu. Każde ponowne użycie kodu wymaga
przeglądu licencji na poziomie konkretnego pliku i zachowania not licencyjnych.

## Jedna ścieżka wykonania {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Warstwa | Pojedyncza odpowiedzialność |
| --- | --- |
| Netron | Typowany transport, uwierzytelnione żądania, subskrypcje i ciśnienie wsteczne (backpressure); zewnętrzne protokoły są adaptowane na brzegu |
| Titan i Access | Cykl życia usług, propagacja podmiotów i współdzielona ewaluacja polityk |
| Xec Core/Ops | Zakresy wykonania, anulowanie, cele, walidacja grafu i prymitywy wykonywania przepływów pracy wielokrotnego użytku |
| Omnitron | Projekty, rozmieszczenie (placement), dopuszczanie zadań, trwała orkiestracja, potwierdzenia operacji i uzgadnianie specyficzne dla domeny |
| Prism | Spójne kontrolki środowiska roboczego, edycja grafów, widoki przeglądu, dostępność i współdzielone tokeny projektowe |
| Lumen | Wersjonowana dokumentacja dla ludzi i agentów, przykłady oraz wytyczne inżynierskie |
| Kysera/Titan Database | Repozytoria transakcyjne i ewolucja schematu; brak doraźnej drugiej warstwy trwałości |

Deterministyczne operacje na grafach i przenośną semantykę zadań należy utrzymywać w Xec.
Omnitron dostarcza do tego silnika adaptery trwałości, podmiotów i zasobów.
Nie należy implementować jednego harmonogramu ponowień dla płótna (canvas), drugiego dla agentów
i trzeciego dla CLI. Nie wolno interpretować dowolnego skryptu Xec jako bezpiecznie odtwarzalnego
przepływu pracy: jest to jawna aktywność z zadeklarowanymi efektami.

## Zadanie, uruchomienie, próba i efekt {#task-run-attempt-and-effect}

**Zadanie** (task) przechowuje pożądany rezultat oraz kontrakt akceptacji. **Uruchomienie** (run) przypina jeden
plan, migawkę źródeł, politykę i budżet. **Próba** (attempt) to pojedyncze wykonanie
kroku. **Efekt** (effect) identyfikuje jedną zamierzoną zmianę zewnętrzną w kolejnych ponowieniach.
Konwersacja dostawcy jest powiązana z uruchomieniem; nie stanowi ona autorytatywnego stanu
uruchomienia.

Deduplikację poleceń, weryfikację oczekiwanej rewizji, przejście stanu oraz
intencję w tabeli outbox należy utrwalać w jednej transakcji. Worker przejmuje element z outboxa na podstawie dzierżawy (lease)
i generacji odgradzającej (fencing generation). Zduplikowane polecenie o tym samym zakresie aktora i
skrócie ładunku zwraca pierwotne potwierdzenie; to samo ID z innym
ładunkiem jest odrzucane. Wewnątrz tej transakcji nigdy nie należy wykonywać zewnętrznych operacji I/O.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Żądanie anulowania nie oznacza zakończenia anulowania. Kompensacja to nowa,
autoryzowana operacja z własnym wynikiem; nie wymazuje ona pierwotnej
historii. Przywrócenie kodu źródłowego nie cofa wysłanego e-maila, płatności ani migracji
bazy danych. Procedura odzyskiwania musi sprawdzić potwierdzenie odbiorcy przed ponowieniem
niepotwierdzonego efektu. Bez obsługi idempotencji lub uzgadniania należy zatrzymać wykonanie i poczekać na
decyzję, zamiast obiecywać wykonanie dokładnie-raz (exactly-once).

## Trwałe rekordy i granice protokołu {#durable-records}

Poniższe elementy to proponowane rekordy semantyczne, a nie wyeksportowane jeszcze typy SDK. Schematy
uruchomieniowe należy zdefiniować raz i wyprowadzać z nich obiekty DTO TypeScript, formularze CLI, formularze Console oraz
adaptery zewnętrznych protokołów.

| Rekord | Wymagana tożsamość i powiązania |
| --- | --- |
| Kontrakt zadania | ID zadania, odpowiedzialny podmiot, rewizja wymagań, rewizja akceptacji, przestrzeń robocza i polityka danych |
| Plan uruchomienia | ID uruchomienia, rewizja zadania, skróty źródeł/artefaktów, typowane kroki, cele, rewizja polityki i rezerwacja budżetu |
| Uprawnienie (Grant) | Wystawca, podmiot, odbiorca (audience), delegacja nadrzędna, dozwolone operacje/zasoby, wygaśnięcie i generacja unieważnienia |
| Decyzja | Skrót planu, aktor, decyzja, wygaśnięcie, jednorazowy nonce i wymagany podział obowiązków |
| Intencja efektu | ID uruchomienia/kroku/próby, stabilne ID efektu, odbiorca, skrót danych wejściowych i klasa odtwarzania (replay) |
| Potwierdzenie (Receipt) | ID efektu, tożsamość odbiorcy, generacja autorytetu, zaobserwowany wynik i referencje do dowodów |
| Zdarzenie | ID strumienia, uporządkowana sekwencja, wersja schematu, ID przyczynowości/korelacji i ograniczona referencja ładunku |
| Dowód | ID kryterium, tożsamość/wersja weryfikatora, skróty artefaktów/środowiska, wynik, kompletność i referencje do zachowanych artefaktów |

Potwierdzenie nie może udowodnić więcej, niż zaobserwował jego odbiorca. Należy używać odrębnych wyników
dla stanów: przyjęte (accepted), rozpoczęte (started), zakończone powodzeniem (succeeded), zakończone niepowodzeniem (failed), anulowane (cancelled) i niepotwierdzone (unconfirmed). Nigdy nie należy
sprowadzać przekroczenia czasu (timeout) ani utraconej odpowiedzi do niepowodzenia bez efektu. Serializowane liczby całkowite,
jednostki czasu oraz brakujące/nieznane pola mają jawne schematy. Należy zachowywać ustrukturyzowane
błędy i ograniczoną diagnostykę bez wysyłania sekretów do klienta.

Początkowy protokół wymaga operacji inspekcji (inspect), walidacji (validate), przygotowania (prepare), dopuszczenia (admit), obserwacji (observe), anulowania (cancel),
uzgadniania (reconcile) oraz kompensacji (compensate). Metody tylko do odczytu nie rozpoczynają pracy.
Przygotowanie zwraca dokładne efekty oraz nierozwiązane wymagania. Dopuszczenie atomowo porównuje
przejrzany skrót z bieżącymi odpowiednimi rewizjami. Uzgadnianie
odpytuje istniejącą operację; nie tworzy po cichu kolejnego uruchomienia.

Stan zadań i uruchomień, decyzje, potwierdzenia poleceń oraz oczekujące efekty należy utrwalać za pośrednictwem
istniejącej abstrakcji bazy danych. Dzierżawy zasobów i ograniczenia unikalności
chronią współbieżne dopuszczanie. Duże logi, media i artefakty należy trzymać poza gorącymi wierszami
stanu; należy przechowywać kontrolowane referencje z metadanymi retencji i dostępu.
Rezerwacja budżetu jest transakcyjna w całym drzewie zadań i zwracana po
potwierdzonym ukończeniu, a nie na podstawie szacunków agenta. Należy zarezerwować przepustowość na odzyskiwanie
i diagnostykę, aby przeciążone workery nie mogły zablokować własnego anulowania.

Subskrypcje wznawiają działanie od sekwencji przypisanej do danego strumienia i mają ograniczone bufory.
Gdy historia została skompaktowana, należy zwrócić jawną granicę migawki; klient
nie może łączyć niepełnego odtwarzania z nowszą projekcją. Kopie zapasowe bazy danych,
odtwarzanie z kopii oraz kompaktowanie historii muszą zachować aktywne uprawnienia (grants), zaległe
efekty oraz deduplikację poleceń przez cały deklarowany horyzont retencji.

## Programy wizualne i kod źródłowy to ten sam artefakt {#visual-programs-and-source}

Używaj jednej wersjonowanej, walidowanej schematem reprezentacji pośredniej dla
przenośnego podzbioru przepływów pracy. Zawiera ona stabilne identyfikatory
węzłów, typowane porty wejścia/wyjścia, krawędzie zależności, klasę efektów,
referencje celów, limity czasu, politykę ponawiania i kompensacji, wersje
artefaktów oraz ograniczone wymagania dotyczące zasobów. Współrzędne na płótnie
to metadane prezentacji, a nie znaczenie wykonawcze.

Wygenerowana deklaracja TypeScript tego podzbioru oraz edytor wizualny muszą
konwertować się w obie strony przez tę samą reprezentację bez utraty semantyki.
Dowolny kod TypeScript pozostaje przypiętą aktywnością kodową z jawnymi
wejściami i wyjściami; nie jest po cichu dekompilowany do edytowalnego grafu.
Nieobsługiwane konstrukcje są oznaczane jako takie i nigdy nie są przybliżane.

Początkowe węzły: wejście, typowana transformacja, rozgałęzienie, ograniczone
mapowanie równoległe, zadanie Xec, operacja Netron, zadanie agenta, weryfikacja,
decyzja człowieka, timer i wyjście. Pętle wymagają budżetu iteracji lub czasu.
Semantyka złączeń rozróżnia wszystkie wyniki, pierwszy udany wynik oraz kworum.
Krawędzie błędów i anulowania są jawne. Sekrety używają referencji
rozwiązywanych po stronie serwera, nigdy pól tekstowych na płótnie.

Rewizja przepływu jest niezmienna po dopuszczeniu. Edycja tworzy nową rewizję.
Aktywne uruchomienia zachowują swoją przypiętą definicję. Aktualizacja lub
migracja oczekującego uruchomienia to operacja podlegająca przeglądowi ze
sprawdzeniem kompatybilności schematu stanu. Przyszłe wyzwalacze cron, webhook i
zdarzeniowe wymagają przed wydaniem trwałych kursorów, deduplikacji, polityki
pominiętych wywołań, obsługi stref czasowych/DST oraz ochrony przed
przeciążeniem.

Edytor udostępnia dostępną z klawiatury listę kroków równoważną płótnu,
typowane błędy połączeń, cofanie/ponawianie, czytelne różnice (diffy) oraz
dowody dla każdego kroku. Duże grafy ładują szczegóły na żądanie. Wersja
mobilna początkowo służy do inspekcji i kontroli uruchomień; mały ekran nie jest
zmuszany do odwzorowywania płótna desktopowego.

[Projekt środowiska wykonawczego automatyzacji](./workflow-runtime.md) określa
semantykę danych i sterowania, kontrakty konektorów, harmonogramowanie,
debugowanie oraz porównawcze scenariusze akceptacyjne dla tej wspólnej
reprezentacji.

## Federacja agentów podlega uprawnieniom człowieka {#agent-federation}

Każde zadanie ma odpowiedzialnego człowieka lub jawnie administrowany podmiot
usługi (service principal). Agent może utworzyć zadanie podrzędne wyłącznie w
ramach nadania podlegającego delegacji. Zadanie podrzędne otrzymuje część
wspólną bieżących uprawnień nadrzędnych, polityki projektu, dozwolonych miejsc
docelowych, zakresu uruchomienia, czasu wygaśnięcia oraz pozostałego budżetu.
Delegacja nie może zwiększać uprawnień, resetować budżetów ani ukrywać
pochodzenia.

Każda domena zaufania samodzielnie waliduje swoje dopuszczenia. Podpisane
wiadomości wiążą nadawcę, odbiorcę, identyfikatory zadania/uruchomienia, skrót
ładunku, nonce oraz czas wygaśnięcia. Ogłoszenie możliwości zdalnego węzła
opisuje kompatybilność; nie jest nadaniem dostępu. Zarejestrowane węzły
przypinają tożsamość i utrzymują ochronę przed powtórzeniami (replay).
Zachowanie przy unieważnieniu uprawnień i podziale sieci jest jawne: nowe
mutacje wymagają bieżących akceptowalnych uprawnień, a już dopuszczone efekty
wymagają ograniczonej izolacji.

Współbieżność jest rozliczana na przestrzeń roboczą, stos lub inny zasób,
którego dotyczy operacja. Niezależne projekty postępują równolegle. Dwaj agenci
nie mogą jednocześnie promować sprzecznych rewizji tego samego projektu. Blokady
należy porządkować spójnie, a przy zatwierdzaniu używać compare-and-set;
rywalizacja w kolejce musi być widoczna. Zawieszony projekt nie może blokować
wydań w całej flocie.

MCP udostępnia narzędzia, [ACP](https://agentclientprotocol.com/get-started/introduction)
adaptuje agentów programistycznych, a [A2A](https://a2a-protocol.org/latest/specification/)
może zapewniać zewnętrzną interoperacyjność zadań. Kończą się one na adapterze
świadomym polityk. Wewnętrzna komunikacja pozostaje oparta na Netron. Tokeny
dostawców, sesje transportowe oraz uprawnienia (capabilities) Omnitron to odrębne
poświadczenia; żadne z nich nie jest przekazywane jako zamiennik innego.

## Prywatność obowiązuje na każdej krawędzi {#privacy-on-each-edge}

Kod źródłowy, logi, zrzuty ekranu, kontekst modelu i wygenerowane artefakty
mają właściciela, klasyfikację oraz dozwolone miejsca docelowe. Ta sama polityka
dotyczy wywołań modeli, delegacji agentów, przesyłania artefaktów, podglądów i
eksportów na potrzeby wsparcia. Pochodne podsumowania zachowują ograniczenia
źródła, chyba że autoryzowana operacja redakcji/odtajnienia ustanowi nową
dozwoloną postać.

Modele lokalne i prywatnie hostowana inferencja są celami pierwszej kategorii.
Model chmurowy to świadomy wybór ruchu wychodzącego, wyświetlający dostawcę,
punkt końcowy oraz zakres treści. Awaria modelu lokalnego nigdy po cichu nie
eksportuje zadania do dostawcy chmurowego. Dane wyjściowe modelu są niezaufane
nawet wtedy, gdy inferencja odbywa się lokalnie.

Workery agentów otrzymują ograniczoną zakresem przestrzeń roboczą i narzędzia
za pośrednictwem brokera, a nie gniazdo Unix demona, gniazdo Docker, katalog
domowy hosta czy dziedziczony magazyn poświadczeń. Nieograniczony dostęp do
powłoki na koncie kontrolera podważa logiczne uprawnienia projektu. Należy
blokować montowania hosta i niezadeklarowany ruch wychodzący w rzeczywistym
środowisku workera; testować ścieżki ucieczki przez dowiązania symboliczne,
procesy potomne i sieć. Obsługa izolacji systemu operacyjnego i kontenerów musi
być raportowana osobno dla każdej platformy.

## Aplikacje webowe, desktopowe i mobilne {#clients-and-devices}

Współdziel schematy protokołów, synchronizację, znormalizowany stan domenowy,
identyfikatory poleceń oraz semantykę błędów. Każde środowisko powinno mieć
jednego właściciela połączenia z ograniczonymi ponowieniami oraz odzyskiwaniem
przez odtworzenie zdarzeń lub migawkę. Klienci wyświetlają stan połączenia i
świeżość danych osobno. Przełączanie środowisk nigdy nie powoduje cichego powrotu
do innego węzła.

Wersje webowa i desktopowa korzystają z Prism/MUI. Natywny renderer mobilny musi
współdzielić tokeny i kontrakty interakcji Prism, używając natywnych kontrolek
platformy; komponenty DOM z MUI nie są komponentami React Native. Przed
utworzeniem osobnego renderera wyodrębnij wspólne zachowanie. Powłokę desktopową
oceniaj na podstawie zmierzonych wymagań dotyczących uruchamiania, pamięci,
aktualizacji i piaskownicy, zamiast wybierać ją ze względu na markę.

Uruchomienia po stronie serwera przetrwają zamknięcie lub uśpienie klienta.
Klienci offline mogą odczytywać oznaczone dane z pamięci podręcznej i edytować
szkice. Polecenia destrukcyjne nie są po cichu kolejkowane do późniejszego
wykonania. Zatwierdzenie z telefonu ponownie waliduje na serwerze dokładny skrót
planu, docelową rewizję, uprawnienia wywołującego oraz czas wygaśnięcia.

Powiadomienia zawierają nieprzezroczystą referencję do zdarzenia, a nie kod
źródłowy czy sekrety. Natywne powiadomienia push przez APNs/FCM wprowadzają
usługi platformowe i ekspozycję metadanych; uczyń je opcjonalnymi i opisz tę
granicę. Prywatne wdrożenia mogą korzystać z subskrypcji pierwszoplanowych lub
jawnie skonfigurowanej prywatnej ścieżki powiadomień.

**Zarządzanie urządzeniem mobilnym** różni się od **korzystania z klienta
mobilnego**. Rejestracja oraz manifest możliwości urządzenia określają
dozwolone operacje. Szanuj uprawnienia systemu operacyjnego i zgody użytkownika;
API systemów iOS, Android, desktopowych oraz zarządzanych urządzeń nie oferują
identycznej kontroli. Nieobsługiwane operacje na urządzeniu pozostają
niedostępne.

## Szybkość dzięki ponownemu wykorzystaniu dowodów {#speed-through-evidence-reuse}

Dowody kwalifikacyjne można wykorzystać ponownie wyłącznie dla dokładnie tego
artefaktu, domknięcia zależności, wersji weryfikatora oraz odpowiedniego
środowiska wykonawczego, które zostały przetestowane. Zapisz te tożsamości
wraz z wynikiem i unieważniaj jedynie naruszony podgraf zależności.
Modyfikowalne drzewo robocze nigdy nie jest wymienne z zapieczętowanym
artefaktem. Sprawdzenia bieżących uprawnień celu, wybranego wydania oraz
nieodwracalnych efektów pozostają świeże w momencie dopuszczenia.

Buduj raz; przesyłaj artefakty adresowane treścią; ponownie wykorzystuj
zweryfikowane zainstalowane domknięcia; unikaj wielokrotnych skanów i kopiowania
zależności. Planuj kopie zapasowe według faktycznej mutacji danych i wymaganego
punktu odzyskiwania. Zachowuj politykę ich świeżości i spójności; nie wyłączaj
kopii zapasowych, aby osiągnąć docelowe opóźnienie. Przygotuj kandydata
(staging) przed jakąkolwiek przerwą w działaniu usługi.

Proponowany profil benchmarkowy: jeden lokalny kontroler, dziesięć niezależnych
projektów, 100 oczekujących uruchomień, dziesięć aktywnych workerów, 10 000
zachowanych rekordów operacji, lokalny dysk SSD oraz osobno mierzone ścieżki
LAN/WAN. Cele początkowe, nie bieżące deklaracje:

| Pomiar | Cel akceptacyjny |
| --- | --- |
| Lokalne zbuforowane `--help` / `--version` | p95 poniżej 100 ms; bez skanowania kontrolera ani drzewa pakietów |
| Dopuszczenie przygotowanej operacji lokalnej | p95 poniżej 250 ms, z wyłączeniem jawnie wymaganego udziału człowieka |
| Reakcja UI na lokalne dane wejściowe | p95 poniżej 100 ms; przetwarzanie strumienia nie może blokować interakcji |
| Ponowne połączenie i potwierdzenie świeżości w sieci LAN | p95 poniżej 2 s przy ograniczonych rozmiarach migawek |
| Wpływ między niezależnymi projektami | Zablokowane uruchomienie nie wprowadza globalnej serializacji dla niepowiązanych dopuszczeń |
| Kwalifikowane małe wydanie, od zainstalowanego kandydata do akceptacji węzła | Cel 1–5 minut, z osobnymi czasami kopii zapasowej, transferu i restartu |

Raportuj pomiary na zimno i na ciepło, rozmiary ładunków, sprzęt, błędy oraz
przekroczenia czasu. Nie wykluczaj nieudanych uruchomień ani nie przenoś prac
wstępnych poza mierzoną ścieżkę, aby sztucznie poprawić wynik.

## Zasady obsługi awarii i kompatybilności {#failure-and-compatibility}

| Sytuacja | Wymagane zachowanie |
| --- | --- |
| Worker znika przed przejęciem zadania | Inny uprawniony worker może przejąć niezmienioną intencję |
| Worker znika po wysłaniu zlecenia | Odgrodź (fence) jego dzierżawę; uzgodnij stabilne ID efektu przed ponownym wysłaniem |
| Kontroler nie może zatwierdzić dopuszczenia | Żaden efekt nie może rozpocząć się z tego niezatwierdzonego żądania |
| Baza danych staje się niedostępna w trakcie pracy | Nie dopuszczaj nowych mutacji; zachowaj zaobserwowane wyniki do uzgodnienia bez fabrykowania sukcesu |
| Węzeł ulega podziałowi sieciowemu | Ogranicz już dopuszczoną pracę; nie przenoś tego samego nieidempotentnego efektu na inny węzeł bez odgrodzenia pierwotnego odbiorcy |
| Klient lub model rozłącza się | Praca utrzymywana przez serwer i jej budżet są kontynuowane zgodnie z polityką; ponowne połączenie transportu nie tworzy nowego zadania |
| Dwie rewizje rywalizują o przestrzeń roboczą | Zatwierdź jedną rewizję za pomocą compare-and-set; druga otrzymuje konflikt z wymogiem nowego przeglądu |
| Zmienia się środowisko wykonawcze lub schemat | Sprawdź obsługiwane kontrakty i migracje przed aktywacją; zachowaj kompatybilne artefakty odzyskiwania |
| Wyrocznia (oracle) zmienia się w trakcie uruchomienia | Zachowaj przypięte kryteria uruchomienia; nowa polityka akceptacji wymaga jawnej nowej oceny |
| Wywołania zwrotnego nie można bezpiecznie wznowić | Oznacz jego efekt jako niepotwierdzony lub przerwany i użyj zadeklarowanego uzgadniania; nie odtwarzaj dowolnego kodu |

Bramki wstrzykiwania błędów muszą obejmować każdą granicę między trwałą
intencją, wysyłką, efektem zewnętrznym a zatwierdzeniem pokwitowania.
Uruchamiaj je na rzeczywistym odbiorniku i workerze, uwzględniając
opóźnione/zmienione kolejnościowo odpowiedzi oraz zduplikowane komunikaty. Testy
izolacji między projektami, anulowania, unieważniania uprawnień oraz budżetów
muszą również działać w warunkach współbieżności. Przejście wyłącznie na
mockach nie jest wystarczające.

## Kolejność wdrożenia i bramki wydania {#implementation-order}

1. **Wspólny fundament operacyjny:** kwalifikacja cyklu życia MCP i ograniczonej
   tożsamości, centralizacja schematów i pokwitowań, dodanie trwałego
   uzgadniania efektów oraz harmonogramowania o ograniczonym zakresie. Testy
   wstrzykiwania błędów poprzedzają dostęp zapisu dla agentów.
2. **Studio projektu:** inspekcja istniejącego projektu i jeden szablon nowego
   projektu; lokalny/prywatny adapter modelu; izolowana edycja, podgląd i
   niezależna akceptacja. Użyj [zestawu weryfikacyjnego](./agent-harness.md)
   jako kontraktu wykonania.
3. **Automatyzacja wizualna:** udostępnienie tego samego przenośnego grafu Xec
   przez Prism; CLI i płótno generują identyczne kanoniczne rewizje i wyniki.
4. **Federacja:** dodanie testów dopuszczenia odbiorcy, rezerwacji budżetu,
   unieważniania uprawnień i ponownego łączenia między niezależnymi węzłami
   Omnitron. Brak nieograniczonych zdalnych agentów.
5. **Klienci:** najpierw współdzielony stan webowy/desktopowy, następnie natywna
   mobilna inspekcja, decyzje i powiadomienia; sterowanie urządzeniem jest
   wydawane osobno dla każdej zwalidowanej możliwości.

Każdy etap dostarcza kompletną ścieżkę pionową z diagnostyką i odzyskiwaniem.
Nie publikuj niekompletnych przycisków ani nie ukrywaj brakującego kontraktu
serwerowego za walidacją wyłącznie po stronie klienta. Istniejące operacje
aplikacji pozostają dostępne podczas rozwijania tych możliwości.

## Koncepcje do udowodnienia, nie slogany do wdrożenia {#ideas-to-prove}

- **Przegląd według konsekwencji:** przed wprowadzeniem proponowanej zmiany pokaż
  zasoby, których ona dotyczy, miejsca docelowe danych, przestoje oraz skutki
  nieodwracalne. Po wykonaniu porównaj ten model z rzeczywistym potwierdzeniem
  operacji.
- **Selektywna ponowna weryfikacja:** utrzymuj graf zależności od wymagań do
  artefaktów i materiału dowodowego, aby zmieniony niezmiennik unieważniał
  dokładnie te dowody, które od niego zależały. Przetestuj mechanizm
  unieważniania za pomocą celowo pominiętych krawędzi.
- **Przenośne dowody z prywatną zawartością:** inny węzeł może zweryfikować
  tożsamość artefaktu i pochodzenie akceptacji bez otrzymywania surowego kodu
  źródłowego ani logów. Dostęp do treści dowodu stanowi osobne uprawnienie;
  podpisy potwierdzają pochodzenie, a nie prawdziwość twierdzenia złośliwego
  weryfikatora.
- **Autonomia wypracowana w określonych granicach:** wielokrotna pomyślna
  ewaluacja może zarekomendować węższy, wstępnie zatwierdzony playbook. Sama w
  sobie nigdy nie nadaje nowych uprawnień, nie zmienia wyroczni ani nie
  zwiększa budżetu.

Są to proponowane połączenia sprawdzonych technik. Ich wartość należy mierzyć
w odniesieniu do prostszej implementacji; nie zakłada się przy tym ani ich
nowości, ani uniwersalnej wyższości.
