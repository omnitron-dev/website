---
id: "pl/omnitron/studio"
slug: "/pl/docs/omnitron/studio"
title: "Agent Studio i automatyzacja"
description: "Utwórz zespół z modelem prowadzącym, podłącz lokalne adaptery, udostępniaj wyniki pracy i przeglądaj propozycje automatyzacji na żywo w edytorze przepływów."
locale: "pl"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio i automatyzacja {#agent-studio-and-automation}

:::info{title="Dostępność"}
Omnitron 0.4.15 zawiera pokoje zespołów, lokalne konektory subskrypcji, wizualny edytor przepływów oraz szablony startowe projektów, które możesz przejrzeć przed utworzeniem. Delegowanie zadań agentom między kontrolerami, natywne klienty mobilne oraz operacje na urządzeniach to cele projektowe. [Informacje o wydaniu](../community/changelog.md)
:::

Punkt wejścia `@omnitron-dev/omnitron/studio/mcp` udostępnia funkcję `openStudioMcp` dla lokalnego punktu końcowego narzędzi o zakresie ograniczonym do tury. Konektor dostarcza funkcję wywołania oraz sygnał przerwania. Pokój i przypisana mu tura decydują o tym, które żądania są autoryzowane. [Indeks API](../reference/api-index.mdx)

## Praca w zespole {#team-room}

Otwórz **Agent Studio → Nowy zespół** w przestrzeni roboczej projektu. Nadaj pokojowi nazwę. Wybierz model prowadzący z obsługą narzędzi pokoju i wskaż, którzy inni dostawcy mogą uczestniczyć w pracy. Określ maksymalną liczbę członków, limit delegowań oraz poziom kosztów. Możesz sprawdzić pusty zespół przed wysłaniem pierwszej wiadomości.

Podłącz zainstalowany adapter poleceniem `omnitron studio connect <project> --account <id> --provider <name>`. Studio wyświetla polecenie dla wybranego konta i przestrzeni roboczej. Uruchom `omnitron studio doctor` na kontrolerze, aby sprawdzić ich dostępność. Codex oraz obsługiwane, zalogowane instalacje Claude Code mogą pełnić rolę prowadzącego w pokoju. Antigravity może realizować przydzielone zadania za pomocą swojego ścisłego adaptera headless. Wbudowane sprawdzanie Kimi informuje, czy instalacja jest dostępna. Uruchomienie Kimi w pokoju wymaga konektora zakwalifikowanego dla tej instalacji.

Aby podłączyć własną usługę inferencji, uruchom konektor na kontrolerze z uprawnieniami jego administratora. Konektor wywołuje `OmnitronStudio.connectAdapter` i ogłasza swoje modele dla jednego konta Console i projektu pod nazwą taką jak `example.org/research`. Wybierz go jako prowadzącego, jeśli udostępnia narzędzia pokoju, albo włącz go w sekcji **Limity zespołu → Dozwolone adaptery** przed przydzieleniem mu pracy. Istniejące zespoły zachowują swoich zatwierdzonych dostawców wraz z pojawianiem się nowych konektorów.

| Chcesz | Gdzie to zrobić | Co możesz zweryfikować |
| --- | --- | --- |
| Wysłać pytanie do jednego członka | Wybierz odbiorcę w sekcji **Czat** | Dziennik podaje nadawcę, odbiorcę oraz wynik dostawcy |
| Podzielić pracę między dwa modele | **Członkowie → Dodaj członka**, a następnie **Zadania**, lub poproś prowadzącego o delegowanie | Niezależne przypisania, status oraz zwrócone wyniki |
| Zachować uzgodnione ograniczenie | **Pamięć → Dodaj notatkę** | Autor i rewizja, w tym konflikt, jeśli ktoś wcześniej zmodyfikował notatkę |
| Zamienić sugestię w automatyzację | **Przepływy → Otwórz w edytorze przepływów** | Pierwotna przestrzeń robocza, edytowalny graf, przykładowe zdarzenie i proponowane dostarczenia |

Prowadzący może przeglądać katalogi podłączonych modeli i poprosić kontroler o włączenie wykwalifikowanego specjalisty. Wybór modelu respektuje limity dostawców i ceny ustawione dla pokoju. Sama nazwa modelu ogłaszana przez konektor nie informuje o jego koszcie ani możliwościach. Gdy przydzieleni wykonawcy zakończą pracę, ich wyniki stają się dostępne dla prowadzącego w celu syntezy w jego pierwotnej konwersacji u dostawcy.

Członkowie zespołu mogą czytać jawnie udostępnione tury i notatki. Lokalne subskrypcje, konwersacje u dostawców oraz sesja operatora pozostają prywatne. Aby przekazać propozycję innemu administratorowi, wybierz w pokoju **Prześlij do przeglądu administratora** i skopiuj link do przeglądu. Otwiera on udostępniony graf w przestrzeni roboczej projektu. Administrator może sprawdzić jego parametry i przykładowe skutki przed aktywacją. [Zbuduj przepływ monitorowania miejsca na dysku](./flows.md)

### CLI lokalnego konektora, polityka modeli i niestandardowe adaptery {#studio-cli-and-model-policy}

Sprawdź zainstalowane narzędzia CLI dostawców i podłącz lokalny adapter subskrypcji z hosta kontrolera:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Współbieżność i limity ładunku:** `--jobs` akceptuje `1–8` współbieżnych tur (domyślnie `1` aktywna; łącznie `16` oczekujących tur na konektor, licząc zarówno uruchomione, jak i zakolejkowane). Pojedyncze wiadomości oraz dołączane fragmenty tekstu są ograniczone do `32 KiB`. Przerwane tury udostępniają jawne akcje: **Zatrzymaj turę**, **Ponów to samo żądanie** oraz **Wycofaj żądanie**.
- **Zakresy odpowiedzialności i polityka wyboru modelu:** każde zadanie w Studio deklaruje jeden zakres odpowiedzialności — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) lub `operator` (`general`/`reasoning`). Określają one oczekiwany rezultat (`analysis`, `patch`, `review`, `runbook`) i nigdy nie zastępują systemu RBAC w Omnitron. Współdzielone, bezpieczne dla przeglądarki funkcje pomocnicze eksportowane z `@omnitron-dev/omnitron/dto/services` (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`) wymagają jawnego limitu `maxPrice` lub `maxCostTier` do automatycznego wyboru, rozstrzygają remisy według identyfikatora modelu w kolejności punktów kodowych, zachowują brakujące liczniki tokenów lub opłat jako `null` (nigdy `0`) oraz odmawiają cichego przełączenia zapasowego przy ponowieniu.
- **Niestandardowe adaptery dostawców:** lokalny proces administratora łączy się przez `UnixSocketTransport`, rejestruje do `32` podłączonych dostawców na przestrzeń roboczą Studio (w zakresie konta, projektu i katalogu) pod identyfikatorem dostawcy z przestrzenią nazw (takim jak `example.org/research`) i uruchamia pętlę `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` na `OmnitronStudio`, udostępniając narzędzia o zakresie tury przez `openStudioMcp` → `OmnitronStudio.teamTool`.

## Wypróbuj Agent Studio {#try-agent-studio}

1. Otwórz **Przestrzeń robocza → Agent Studio** jako operator lub administrator. Wybierz Codex lub Antigravity. W sekcji **Szczegóły połączenia** skopiuj polecenie połączenia i uruchom je na hoście demona jako użytkownik systemu operacyjnego będący właścicielem subskrypcji. Pozostaw ten proces uruchomiony.
2. Wybierz **Zaplanuj projekt** w przestrzeni roboczej systemu. Opisz pracę oraz jeden rezultat, który możesz zaobserwować. Na przykład: „Zapisz wynik lokalnego sprawdzenia, abym mógł go obejrzeć jutro”. Analityk dopyta o brakujące szczegóły, takie jak to, czy sprawdzenie ma się uruchamiać na żądanie, czy wymaga usługi działającej na stałe.
3. Otwórz **Przejrzyj szablon startowy projektu**, gdy rekomendacja będzie gotowa. Formularz pokazuje docelową przestrzeń roboczą, dokładne zależności, polecenia, skutki oraz pliki źródłowe. Możesz zmienić dowolny wybór. Serwer wygeneruje nowy przegląd po zmianie planu.
4. Administrator może wybrać **Utwórz projekt**, aby zapisać i zarejestrować przejrzane pliki. Wygenerowany plik README zawiera polecenia instalacji i pierwszego uruchomienia. Ten sam formularz jest dostępny bezpośrednio w sekcji **Projekty**.

Jeśli projekt jest już zarejestrowany, wybierz jego przestrzeń roboczą i otwórz w niej konwersację. Konektor wykrywa modele na podstawie zainstalowanego CLI dostawcy. Wybierz model jawnie lub wskaż odpowiednią politykę do automatycznego kierowania według zadania i budżetu. Każda zakończona tura zapisuje liczby tokenów raportowane przez dostawcę. Prywatny tymczasowy katalog roboczy oddziela konwersację od plików projektu. Przycisk **Dołącz tekst** dodaje zaznaczony tekst do edytowalnego promptu. Dostawca otrzymuje przesłany tekst za pośrednictwem konta subskrybenta.

Strona [Wybór Xec, Kysera i usługi](./projects.md#choose-a-project) wyjaśnia dokładnie, co uruchamia każdy szablon startowy.

## Przesyłanie przepływu do innego kontrolera w celu przeglądu {#peer-flow-review}

Omnitron 0.4.15 zawiera ten przepływ pracy. Oba kontrolery muszą udostępniać usługę **Przepływy**, a kontroler wysyłający musi mieć zarejestrowanego odbiorcę oraz zatwierdzony jego klucz hosta SSH.

Transfer akceptuje zapisane grafy o rozmiarze do 64 KiB zawierające węzły **Dane wejściowe ręczne** oraz **Powiadomienie lokalne**. Udostępnia nazwę przepływu, węzły, treść powiadomienia oraz połączenia. Wiadomości ze Studio, pamięć i poświadczenia dostawców pozostają na kontrolerze źródłowym. W przypadku prywatnej propozycji ze Studio użyj najpierw opcji **Prześlij do przeglądu administratora**, aby lokalny administrator mógł otworzyć zapisaną rewizję.

1. **Administrator wysyłający.** Otwórz zapisany przepływ w jego projekcie i wybierz **Udostępnij kontrolerowi**. Wybierz węzeł odbierający, przejrzyj graf, a następnie wybierz **Przygotuj ofertę publiczną**. Przekaż ofertę publiczną administratorowi odbierającemu ustalonym kanałem komunikacji.
2. **Administrator odbierający.** Otwórz **Przepływy** w projekcie o tej samej nazwie i wybierz ten sam stos, jeśli źródło z niego korzysta. Wybierz **Odbierz przepływ**, wklej ofertę i zweryfikuj z nadawcą identyfikator transferu, rejestrację źródłową oraz skrót grafu. Wybierz **Wystaw zaproszenie** i odeślij publiczne zaproszenie. Jest ono ważne przez dziesięć minut i można je wycofać za pomocą **Unieważnij zaproszenie** do momentu nadejścia wersji roboczej.
3. **Administrator wysyłający.** Wklej zaproszenie, zweryfikuj rejestrację odbiorcy i wybierz **Wyślij przejrzany graf**. Nadawca weryfikuje instalację wystawiającą na uwierzytelnionym połączeniu Netron przed wysłaniem zaszyfrowanego grafu. Każda ze stron sprawdza własną rejestrację projektu.
4. **Administrator odbierający.** Użyj pierwotnej oferty z opcją **Sprawdź przychodzący transfer**, a następnie **Otwórz odebraną wersję roboczą**. Miejsce docelowe zapisuje jednocześnie jedną nieaktywną wersję roboczą oraz jej potwierdzenie odbioru. Podejrzyj graf i osobno zatwierdź aktywację w ramach sesji lokalnej. Każdy kontroler może teraz niezależnie edytować i obsługiwać własną kopię.

Jeśli odpowiedź zaginie, otwórz ponownie pierwotny zapisany przepływ, wybierz ten sam węzeł, wklej pierwotne zaproszenie i wybierz **Sprawdź potwierdzenie odbioru**. Po zaakceptowaniu transfer zwraca identyfikator i rewizję pierwszej docelowej wersji roboczej niezależnie od restartów, wygaśnięcia zaproszenia oraz późniejszych edycji. Jeśli dostarczenie nadal nie jest potwierdzone, zachowaj pierwotne zaproszenie do kolejnego sprawdzenia. Unieważnione lub wygasłe niewykorzystane zaproszenie wymaga nowej oferty.

## Przepływy pracy i ich obecne ograniczenia {#the-everyday-experience}

| Przepływ pracy | Dostępne w wersji 0.4.15 | Co nadal wymaga implementacji |
| --- | --- | --- |
| Rozpoczęcie projektu | Omawianie wymagań, przegląd plików i zależności szablonu startowego oraz zatwierdzanie utworzenia w sekcji Projekty | Edycje agenta w izolowanej kopii roboczej z niezależną akceptacją |
| Zmiana istniejącego projektu | Otwarcie pokoju Studio, dołączenie zaznaczonego tekstu, przypisanie recenzenta i zapisanie wyniku | Nanoszenie poprawki proponowanej przez agenta na drzewo robocze |
| Automatyzacja operacji | Rysowanie grafu, podgląd próbki, przegląd rewizji oraz śledzenie potwierdzeń dostarczenia | Edytowanie i aktywowanie grafu innego kontrolera z tego samego edytora |
| Obserwacja sieci mesh | Wybór zarejestrowanego węzła i punktu montowania, obserwacja wolnego miejsca oraz przegląd luk po ponownym połączeniu | Odtwarzanie próbek, które nigdy nie dotarły do kontrolera monitorującego |
| Praca z telefonu | Korzystanie z responsywnej konsoli Console do śledzenia zadań i przeglądania propozycji | Natywne klienty mobilne i operacje na urządzeniach za zgodą użytkownika |

## Podstawy i pozostałe prace {#implementation-baseline}

Zweryfikowano na podstawie wersji [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
oraz [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
z 16 listopada 2026 roku. Tabela opisuje tamtą historyczną implementację. Powyższe omówienia przedstawiają wydane później pokoje zespołowe, MCP o zakresie tury oraz trwałą skrzynkę odbiorczą przepływów.

| Dotychczasowa implementacja | Ponowne wykorzystanie | Luki do uzupełnienia przed wdrożeniem projektu |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) oraz Xec Pipeline | Walidacja grafu, wykonywanie, anulowanie, sprawdzanie rewizji i rekordy uruchomień | Wyłącznie wyzwalacze ręczne; restart oznacza niedokończone prace jako przerwane; nie jest to trwały silnik dowolnych przepływów pracy |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Przekazywanie danych, kolejność zależności oraz własne zakresy poleceń | Stan zadania jest przechowywany w pamięci; wywołania zwrotne JavaScript nie nadają się automatycznie do ponownego odtworzenia |
| Operacje wydań i kopii zapasowych Omnitron | Plany o określonym zakresie, tożsamości artefaktów, wybrane dzienniki operacji oraz uzgadnianie | Brak uniwersalnego kontraktu jednokrotnego wykonania (exactly-once) dla dowolnych efektów zewnętrznych |
| Netron, Titan i Access | Prymitywy komunikacji, cyklu życia, podmiotów oraz polityk | Delegacja agenta o zakresie uruchomienia oraz egzekwowanie uprawnień na granicy każdego narzędzia |
| [Mostek MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Dotychczasowe lokalne narzędzia operatora | Cykl życia protokołu, walidacja, anulowanie oraz ograniczona współbieżność wymagają kwalifikacji przed użyciem w roli ograniczonego brokera agentów |
| Prism i Lumen | Współdzielony interfejs użytkownika, interaktywna dokumentacja, wyszukiwanie lokalne oraz publikacja statyczna | Natywne renderery mobilne oraz wizualne tworzenie dodatkowych operacji przepływów pracy |

Mostek MCP w tamtej rewizji rozgłasza starszy protokół i wersję przypisane na stałe, samodzielnie wysyła
powiadomienie o inicjalizacji oraz ignoruje powiadomienia o anulowaniu.
Dotychczasowy lokalny dostęp operatora nie może być reprezentowany jako odizolowana tożsamość
agenta. Nadrzędnym dokumentem w kwestii delegacji i izolacji pozostaje [projekt bezpieczeństwa agentów](./agents.md);
niniejszy dokument dodaje semantykę tworzenia, federacji oraz przepływów pracy,
nie definiując drugiego systemu uprawnień.

## Odniesienia w zakresie koordynacji i automatyzacji {#reference-systems}

| System odniesienia | Przydatne wnioski projektowe | Decyzja w Omnitron |
| --- | --- | --- |
| [Architektura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Przestrzenie robocze zarządzane przez serwer, współdzielony stan klienta, transakcyjne intencje oraz obsługa efektów | Zachować te granice; wykorzystać Netron/Titan oraz dotychczasowy model operacji |
| [Środowisko uruchomieniowe połączeń T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Jeden cykl życia połączenia na środowisko; oddzielenie kondycji transportu od świeżości danych | Umieścić współdzieloną synchronizację w warstwie klienta Netron, a nie w poszczególnych widokach |
| [Impeccable](https://impeccable.style/docs/) | Kontekst produktu, kontekst systemu projektowego, ukierunkowana krytyka oraz deterministyczne sprawdzenia projektu | Wbudowane wersjonowane wytyczne jakościowe oraz niezależne sprawdzenia; subiektywna krytyka pozostaje oznaczona jako ocena ekspercka |
| [Zespoły Claude Code](https://code.claude.com/docs/en/agent-teams) | Jeden lider, nazwani członkowie zespołu, lista zadań oraz adresowane wiadomości | Każdy uczestnik pokoju może korzystać z innego lokalnego adaptera i konwersacji u dostawcy |
| [Orkiestracja agentów OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Menedżer może zachować odpowiedzialność podczas pracy specjalistów | Zbierać wyniki grupy przypisań do jednego działania następczego dla tego samego lidera |
| [Zespoły selektora AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) i [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Dobór ról oraz jawne zakończenie | Powiązać uczestnictwo ze zweryfikowanymi katalogami i ograniczyć zadania podrzędne przypadające na jedno żądanie operatora |
| [Koncepcje Node-RED](https://nodered.org/docs/user-guide/concepts) | Przepływy sterowane komunikatami, wielokrotnego użytku podprzepływy oraz przejrzysta kompozycja | Typowane porty oraz jawna polityka trwałości, przeciwciśnienia (backpressure) i efektów |
| [Tryb kolejkowania n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Oddzielny punkt wejścia (ingress), kolejkowane zadania i workery | Ograniczone kolejki projektów i jawne dopuszczanie zadań; wykonywanie pozostaje w Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Jawne kroki agenta, stan przepływu i decyzje człowieka | Kroki agenta korzystają z tego samego kontraktu zadania i weryfikatora co pozostałe punkty wejścia |
| [Wykonywanie w Temporal](https://docs.temporal.io/workflow-execution) i [akcje Restate](https://docs.restate.dev/foundations/actions) | Trwałe przejścia stanów oraz rejestrowane wyniki zewnętrzne | Przyjąć jawną semantykę trwałości, bez cichego dodawania kolejnej usługi wykonawczej |

T3 Code ma rzeczywiste [klienty mobilne Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
oraz [powłokę desktopową Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Jego [analityka produktowa](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
oraz [granica systemu plików konta serwerowego](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
nie stanowią domyślnych założeń proponowanych w tym projekcie. Przestrzeń robocza agenta w Omnitron musi być odizolowana
od konta kontrolera oraz innych projektów. Ten projekt nie wymaga żadnej
zewnętrznej usługi analitycznej dostawcy.

Są to analizy referencyjne, a nie zależności wybrane do skopiowania. T3 Code jest objęte
[licencją MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Do ponownie wykorzystanych materiałów mają zastosowanie [licencja Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
projektu Impeccable oraz jego noty licencyjne. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
oraz [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) mają
granice licencyjne różniące się w zależności od komponentu. Każde ponowne użycie kodu wymaga
weryfikacji licencji dla konkretnego pliku oraz zachowania odpowiednich not.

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
| Netron | Typowany transport, uwierzytelnione żądania, subskrypcje oraz przeciwciśnienie (backpressure); protokoły zewnętrzne są adaptowane na brzegu systemu |
| Titan i Access | Cykl życia usług, propagacja podmiotów oraz współdzielona ewaluacja polityk |
| Xec Core/Ops | Zakresy wykonania, anulowanie, cele, walidacja grafu oraz prymitywy wielokrotnego użytku do wykonywania przepływów pracy |
| Omnitron | Projekty, rozmieszczanie, dopuszczanie zadań, trwała orkiestracja, potwierdzenia operacji oraz uzgadnianie specyficzne dla domeny |
| Prism | Spójne kontrolki środowiska pracy, edycja grafu, widoki przeglądu, dostępność oraz współdzielone tokeny projektowe |
| Lumen | Wersjonowana dokumentacja dla ludzi i agentów, przykłady oraz wytyczne inżynierskie |
| Kysera/Titan Database | Transakcyjne repozytoria i ewolucja schematu; brak doraźnej drugiej warstwy trwałości |

Deterministyczne operacje na grafie oraz przenośną semantykę zadań należy utrzymywać w Xec.
Omnitron dostarcza temu silnikowi warstwę trwałości, podmioty oraz adaptery zasobów.
Nie należy implementować osobnego harmonogramu ponowień dla płótna, innego dla agentów
i trzeciego dla CLI. Nie należy interpretować dowolnego skryptu Xec jako przepływu pracy
bezpiecznego do ponownego odtworzenia: jest to jawna aktywność o zadeklarowanych efektach.

## Zadanie, uruchomienie, próba i efekt {#task-run-attempt-and-effect}

**Zadanie** (task) jest właścicielem pożądanego rezultatu oraz kontraktu akceptacji. **Uruchomienie** (run) przypina jeden
plan, migawkę źródeł, politykę oraz budżet. **Próba** (attempt) to pojedyncze wykonanie
kroku. **Efekt** (effect) identyfikuje jedną zamierzoną zmianę zewnętrzną pomiędzy ponowieniami.
Konwersacja u dostawcy jest powiązana z uruchomieniem; nie stanowi ona nadrzędnego stanu
uruchomienia.

Deduplikację poleceń, sprawdzanie oczekiwanej rewizji, zmianę stanu oraz
intencję w tabeli outbox należy utrwalać w jednej transakcji. Worker przejmuje element z outboxa w ramach dzierżawy
i generacji izolującej (fencing generation). Zduplikowane polecenie o tym samym zakresie aktora i
skrócie ładunku zwraca pierwotne potwierdzenie; ten sam identyfikator z innym
ładunkiem zostaje odrzucony. Wewnątrz tej transakcji nigdy nie należy wykonywać zewnętrznych operacji wejścia/wyjścia.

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

Zgłoszenie anulowania nie oznacza zakończenia anulowania. Kompensacja jest nową,
autoryzowaną operacją z własnym wynikiem; nie wymazuje ona pierwotnej
historii. Przywrócenie kodu źródłowego nie cofa wysłanej wiadomości e-mail, płatności ani migracji
bazy danych. Procedura odzyskiwania musi sprawdzić potwierdzenie odbiorcy przed ponowieniem
niepotwierdzonego efektu. Bez wsparcia dla idempotentności lub uzgadniania należy zatrzymać pracę w oczekiwaniu na
decyzję, zamiast obiecywać wykonanie dokładnie jednokrotne (exactly-once).

## Trwałe rekordy i granice protokołu {#durable-records}

Poniżej opisano proponowane rekordy semantyczne, a nie wyeksportowane jeszcze typy SDK. Schematy
uruchomieniowe należy zdefiniować raz i wyprowadzać z nich obiekty DTO TypeScript, formularze CLI, formularze Console oraz
adaptery protokołów zewnętrznych.

| Rekord | Wymagana tożsamość i powiązania |
| --- | --- |
| Kontrakt zadania | Identyfikator zadania, odpowiedzialny podmiot, rewizja wymagań, rewizja akceptacji, przestrzeń robocza i polityka danych |
| Plan uruchomienia | Identyfikator uruchomienia, rewizja zadania, skróty źródeł i artefaktów, typowane kroki, cele, rewizja polityki oraz rezerwacja budżetu |
| Nadanie uprawnień (Grant) | Wystawca, podmiot, odbiorca, delegacja nadrzędna, dozwolone operacje i zasoby, czas wygaśnięcia oraz generacja unieważnienia |
| Decyzja | Skrót planu, aktor, decyzja, czas wygaśnięcia, jednorazowy nonce oraz wymagany rozdział obowiązków |
| Intencja efektu | Identyfikatory uruchomienia, kroku i próby, stabilny identyfikator efektu, odbiorca, skrót danych wejściowych oraz klasa ponawiania |
| Potwierdzenie (Receipt) | Identyfikator efektu, tożsamość odbiorcy, generacja uprawnień, zaobserwowany wynik oraz odniesienia do dowodów |
| Zdarzenie | Identyfikator strumienia, uporządkowany numer sekwencyjny, wersja schematu, identyfikatory przyczynowości i korelacji oraz odniesienie do ograniczonego ładunku |
| Dowód | Identyfikator kryterium, tożsamość i wersja weryfikatora, skróty artefaktów i środowiska, wynik, kompletność oraz odniesienia do zachowanych artefaktów |

Potwierdzenie nie może dowodzić więcej, niż zaobserwował jego odbiorca. Należy stosować rozróżnienie wyników
dla stanów: przyjęte (accepted), rozpoczęte (started), zakończone powodzeniem (succeeded), nieudane (failed), anulowane (cancelled) oraz niepotwierdzone (unconfirmed). Nigdy nie należy
sprowadzać przekroczenia limitu czasu ani utraconej odpowiedzi do stanu niepowodzenia bez efektu. Serializowane liczby całkowite,
jednostki czasu oraz pola nieobecne lub nieznane mają jawne schematy. Należy zachować ustrukturyzowane
błędy i ograniczoną diagnostykę bez wysyłania sekretów do klienta.

Początkowy protokół wymaga operacji inspekcji (inspect), walidacji (validate), przygotowania (prepare), dopuszczenia (admit), obserwacji (observe), anulowania (cancel),
uzgodnienia (reconcile) i kompensacji (compensate). Metody tylko do odczytu nie uruchamiają prac.
Operacja prepare zwraca dokładne efekty oraz nierozwiązane wymagania. Operacja admit atomowo porównuje
przejrzany skrót z bieżącymi odpowiednimi rewizjami. Operacja reconcile
odpytuje bieżącą operację; nie tworzy potajemnie kolejnego uruchomienia.

Stan zadań i uruchomień, decyzje, potwierdzenia poleceń oraz oczekujące efekty należy utrwalać za pośrednictwem
dotychczasowej abstrakcji bazy danych. Dzierżawy zasobów oraz ograniczenia unikalności
chronią współbieżne dopuszczanie zadań. Duże logi, multimedia i artefakty należy trzymać poza gorącymi
wierszami stanu; należy zapisywać kontrolowane odniesienia wraz z metadanymi retencji i dostępu.
Rezerwacja budżetu jest transakcyjna w całym drzewie zadań i zwracana po
potwierdzonym zakończeniu, a nie na podstawie szacunków agenta. Należy zarezerwować zasoby na potrzeby odzyskiwania
i diagnostyki, aby przeciążone workery nie mogły zablokować własnego anulowania.

Subskrypcje wznawiają działanie od numeru sekwencyjnego przypisanego do strumienia i mają ograniczone bufory.
Gdy historia została skompaktowana, należy zwrócić jawną granicę migawki; klient
nie może scalać niekompletnego odtworzenia z nowszą projekcją. Kopie zapasowe bazy danych,
przywracanie oraz kompaktowanie historii muszą zachować aktywne nadania uprawnień, zaległe
efekty oraz deduplikację poleceń przez cały deklarowany okres retencji.

## Programy wizualne i kod źródłowy to ten sam artefakt {#visual-programs-and-source}

Dla przenośnego podzbioru przepływów pracy używaj jednej wersjonowanej,
walidowanej schematem reprezentacji pośredniej. Zawiera ona stabilne identyfikatory
węzłów, typowane porty wejścia/wyjścia, krawędzie zależności, klasę efektu,
referencje docelowe, limity czasu, politykę ponowień i kompensacji, wersje
artefaktów oraz ograniczone wymagania dotyczące zasobów. Współrzędne na płótnie
to metadane prezentacyjne, a nie semantyka wykonywalna.

Wygenerowana deklaracja TypeScript tego podzbioru oraz edytor wizualny muszą
wykonywać konwersję w obie strony przez tę samą reprezentację bez utraty
semantyki. Dowolny kod TypeScript pozostaje przypiętą aktywnością kodową
z jawnymi wejściami i wyjściami; nie jest po cichu dekompilowany do
edytowalnego grafu. Nieobsługiwane konstrukcje są pokazywane jako takie
i nigdy nie są przybliżane.

Początkowe węzły: wejście, typowana transformacja, rozgałęzienie, ograniczona
mapa równoległa, zadanie Xec, operacja Netron, zadanie agenta, weryfikacja,
decyzja człowieka, timer oraz wyjście. Pętle wymagają budżetu iteracji lub
czasu. Semantyka złączeń rozróżnia wyniki wszystkich gałęzi, pierwszego udanego
wykonania oraz kworum. Krawędzie błędów i anulowania są jawne. Sekrety
korzystają z referencji rozwiązywanych po stronie serwera, a nigdy z pól
tekstowych na płótnie.

Po przyjęciu rewizja przepływu jest niezmienna. Edycja tworzy nową rewizję.
Aktywne uruchomienia zachowują swoją przypiętą definicję. Aktualizacja lub
migracja oczekującego uruchomienia to recenzowana operacja z kontrolą zgodności
schematu stanu. Przyszłe wyzwalacze cron, webhook oraz zdarzeniowe przed
wydaniem wymagają trwałych kursorów, deduplikacji, polityki opóźnień (misfire),
obsługi stref czasowych i zmiany czasu (DST) oraz obsługi przeciążeń.

Edytor zapewnia dostępną z klawiatury listę kroków równoważną płótnu, typowane
błędy połączeń, cofanie/ponawianie, czytelne różnice (diffy) oraz dowody dla
każdego kroku. Duże grafy ładują szczegóły na żądanie. Wersja mobilna
początkowo służy do inspekcji i kontroli uruchomień; mały ekran nie jest
zmuszany do odwzorowywania płótna desktopowego.

Dokument [projekt środowiska uruchomieniowego automatyzacji](./workflow-runtime.md)
określa semantykę danych i sterowania, kontrakty konektorów, planowanie,
debugowanie oraz porównawcze scenariusze akceptacyjne dla tej współdzielonej
reprezentacji.

## Federacja agentów podlega ludzkim uprawnieniom {#agent-federation}

Każde zadanie ma odpowiedzialną osobę lub jawnie administrowane konto usługi
(service principal). Agent może utworzyć zadanie podrzędne wyłącznie w ramach
uprawnienia podlegającego delegacji. Zadanie podrzędne otrzymuje część wspólną
bieżących uprawnień rodzica, polityki projektu, dozwolonych miejsc docelowych,
zakresu uruchomienia, czasu wygaśnięcia oraz pozostałego budżetu. Delegacja nie
może zwiększyć uprawnień, zresetować budżetów ani ukryć pochodzenia.

Każda domena zaufania samodzielnie waliduje przyjęcie. Podpisane komunikaty
wiążą nadawcę, odbiorcę, identyfikatory zadania/uruchomienia, skrót ładunku,
nonce i czas wygaśnięcia. Ogłoszenie możliwości zdalnego węzła opisuje
kompatybilność; nie jest nadaniem dostępu. Zarejestrowane węzły przypinają
tożsamość i utrzymują ochronę przed atakami powtórzeniowymi (replay protection).
Zachowanie przy unieważnieniu i podziale sieci jest jawne: nowe mutacje
wymagają aktualnych akceptowalnych uprawnień, a już przyjęte efekty wymagają
ograniczonej izolacji.

Współbieżność jest rozliczana na przestrzeń roboczą, stos lub inny modyfikowany
zasób. Niezależne projekty postępują równolegle. Dwóch agentów nie może
równocześnie promować sprzecznych rewizji tego samego projektu. Blokady należy
szeregować spójnie, a przy zatwierdzaniu stosować operację compare-and-set;
rywalizacja o kolejkę musi być widoczna. Zawieszony projekt nie może blokować
wydań dla całej floty.

MCP udostępnia narzędzia, [ACP](https://agentclientprotocol.com/get-started/introduction)
integruje agentów kodujących, a [A2A](https://a2a-protocol.org/latest/specification/)
może zapewniać zewnętrzną interoperacyjność zadań. Wszystkie kończą się na
adapterze świadomym polityk. Komunikacją wewnętrzną pozostaje Netron. Tokeny
dostawców, sesje transportowe oraz uprawnienia Omnitron są odrębnymi
poświadczeniami; żadne nie jest przekazywane dalej jako zamiennik innego.

## Prywatność należy do każdej krawędzi {#privacy-on-each-edge}

Kod źródłowy, logi, zrzuty ekranu, kontekst modelu oraz wygenerowane artefakty
posiadają właściciela, klasyfikację i dozwolone miejsca docelowe. Ta sama
polityka dotyczy wywołań modeli, delegacji agentów, przesyłania artefaktów,
podglądów i eksportów wsparcia. Pochodne podsumowania zachowują ograniczenia
źródła, chyba że autoryzowana operacja redakcji lub odtajnienia ustanowi nową
dozwoloną postać.

Modele lokalne oraz prywatnie hostowana inferencja są celami pierwszej klasy.
Model chmurowy to świadomy wybór ruchu wychodzącego, pokazujący dostawcę, punkt
końcowy oraz zakres treści. Awaria modelu lokalnego nigdy nie eksportuje po
cichu zadania do dostawcy chmurowego. Wynik działania modelu jest niezaufany
nawet wtedy, gdy inferencja odbywa się lokalnie.

Workery agentów otrzymują ograniczoną przestrzeń roboczą oraz narzędzia za
pośrednictwem brokera, a nie gniazdo Unix demona, gniazdo Dockera, katalog
domowy hosta czy dziedziczony magazyn poświadczeń. Nieograniczony dostęp do
powłoki na koncie kontrolera niweczy logiczne uprawnienia projektu.
W rzeczywistym środowisku workera należy blokować montowania hosta
i niezadeklarowany ruch wychodzący; należy testować ścieżki ucieczki przez
dowiązania symboliczne, procesy potomne i sieć. Obsługa izolacji na poziomie
systemu operacyjnego i kontenerów musi być raportowana osobno dla każdej
platformy.

## Przeglądarka, desktop i urządzenia mobilne {#clients-and-devices}

Współdziel schematy protokołów, synchronizację, znormalizowany stan domeny,
identyfikatory poleceń oraz semantykę błędów. Każdemu środowisku zapewnij
jednego właściciela połączenia z ograniczoną liczbą ponowień oraz
odzyskiwaniem przez odtwarzanie lub migawkę. Klienci wyświetlają stan
połączenia i świeżość danych oddzielnie. Przełączanie środowisk nigdy nie
przełącza się po cichu na inny węzeł.

Wersje webowa i desktopowa korzystają z Prism/MUI. Natywny renderer mobilny
musi współdzielić tokeny oraz kontrakty interakcji Prism, używając natywnych
kontrolek platformy; komponenty DOM z MUI nie są komponentami React Native.
Wydziel wspólne zachowanie przed utworzeniem osobnego renderera. Powłokę
desktopową oceniaj na podstawie zmierzonego czasu uruchamiania, zużycia pamięci,
wymagań aktualizacji i piaskownicy, a nie ze względu na wizerunek marki.

Uruchomienia po stronie serwera przetrwają zamknięcie lub uśpienie klienta.
Klienci offline mogą odczytywać oznaczony stan z pamięci podręcznej i edytować
szkice. Polecenia destrukcyjne nie są po cichu kolejkowane do późniejszego
wykonania. Zatwierdzenie z telefonu ponownie waliduje na serwerze dokładny
skrót planu, docelową rewizję, uprawnienia wywołującego oraz czas wygaśnięcia.

Powiadomienia zawierają nieprzezroczystą referencję zdarzenia, a nie kod
źródłowy czy sekrety. Natywne powiadomienia push przez APNs/FCM wprowadzają
usługi platformowe i ekspozycję metadanych; uczyń je opcjonalnymi i opisz tę
granicę. Prywatne wdrożenia mogą korzystać z subskrypcji na pierwszym planie
lub z jawnie skonfigurowanej prywatnej trasy powiadomień.

**Zarządzanie urządzeniem mobilnym** różni się od **korzystania z klienta
mobilnego**. Rejestracja oraz manifest możliwości urządzenia określają
dozwolone operacje. Respektuj uprawnienia systemu operacyjnego i zgodę
użytkownika; interfejsy API iOS, Androida, systemów desktopowych i urządzeń
zarządzanych nie oferują identycznej kontroli. Nieobsługiwane operacje na
urządzeniu pozostają niedostępne.

## Szybkość dzięki ponownemu wykorzystaniu dowodów {#speed-through-evidence-reuse}

Dowód kwalifikacji można wykorzystać ponownie wyłącznie dla dokładnie tego
artefaktu, domknięcia zależności, wersji weryfikatora oraz odpowiedniego
środowiska uruchomieniowego, które zostały przetestowane. Zapisuj te tożsamości
razem z wynikiem i unieważniaj jedynie dotknięty podgraf zależności. Zmienne
drzewo robocze nigdy nie jest wymienne z zapieczętowanym artefaktem. Kontrole
bieżących uprawnień docelowych, wybranego wydania oraz nieodwracalnych efektów
pozostają świeże w momencie przyjęcia.

Buduj raz; przesyłaj artefakty adresowane treścią; wykorzystuj ponownie
zweryfikowane zainstalowane domknięcia; unikaj wielokrotnych skanów i kopiowania
zależności. Planuj kopie zapasowe według rzeczywistej mutacji danych
i wymaganego punktu odzyskiwania. Zachowaj politykę ich świeżości i spójności;
nie wyłączaj kopii zapasowych, aby osiągnąć cel opóźnień. Przygotuj kandydata
(staging) przed jakąkolwiek przerwą w działaniu usługi.

Proponowany profil benchmarku: jeden lokalny kontroler, dziesięć niezależnych
projektów, 100 oczekujących uruchomień, dziesięciu aktywnych workerów, 10 000
zachowanych rekordów operacji, lokalny dysk SSD oraz osobno mierzone ścieżki
LAN/WAN. Są to cele początkowe, a nie obecne deklaracje:

| Pomiar | Cel akceptacyjny |
| --- | --- |
| Lokalne zapamiętane w cache `--help` / `--version` | p95 poniżej 100 ms; bez skanowania kontrolera ani drzewa pakietów |
| Przyjęcie przygotowanej operacji lokalnej | p95 poniżej 250 ms, z wyłączeniem jawnie wymaganego udziału człowieka |
| Odpowiedź interfejsu na lokalne wejście | p95 poniżej 100 ms; przetwarzanie strumienia nie może blokować interakcji |
| Ponowne połączenie i potwierdzenie świeżości w sieci LAN | p95 poniżej 2 s przy ograniczonych rozmiarach migawek |
| Wpływ niezależnych projektów | Zablokowane uruchomienie nie wprowadza globalnej serializacji dla niepowiązanych przyjęć |
| Zakwalifikowane małe wydanie, od zainstalowanego kandydata do akceptacji węzła | Cel 1–5 minut, z osobnymi czasami kopii zapasowej, transferu i restartu |

Raportuj pomiary na zimno i na ciepło, rozmiary ładunków, sprzęt, awarie oraz
przekroczenia czasu. Nie wykluczaj nieudanych uruchomień ani nie przenoś prac
wstępnych poza mierzoną ścieżkę w celu sztucznego poprawienia wyników.

## Zasady obsługi awarii i zgodności {#failure-and-compatibility}

| Sytuacja | Wymagane zachowanie |
| --- | --- |
| Worker znika przed przejęciem zadania | Inny uprawniony worker może przejąć niezmienioną intencję |
| Worker znika po wysłaniu zlecenia | Zablokuj (fence) jego dzierżawę; uzgodnij stabilny identyfikator efektu przed ponownym wysłaniem |
| Kontroler nie może zatwierdzić przyjęcia | Żaden efekt nie może wystartować z tego niezatwierdzonego żądania |
| Baza danych staje się niedostępna podczas pracy | Nie przyjmuj nowych mutacji; zachowaj zaobserwowane wyniki do uzgodnienia bez fabrykowania sukcesu |
| Węzeł ulega podziałowi sieciowemu | Ogranicz już przyjęte prace; nie przenoś tego samego nieidempotentnego efektu na inny węzeł bez odizolowania pierwotnego odbiorcy |
| Rozłączenie klienta lub modelu | Praca należąca do serwera oraz jej budżet są kontynuowane zgodnie z polityką; ponowne połączenie transportu nie tworzy nowego zadania |
| Dwie rewizje rywalizują o przestrzeń roboczą | Zatwierdź jedną rewizję przez compare-and-set; druga otrzymuje konflikt z wymogiem nowej recenzji |
| Zmiana środowiska uruchomieniowego lub schematu | Sprawdź obsługiwane kontrakty i migracje przed aktywacją; zachowaj zgodne artefakty odzyskiwania |
| Zmiana wyroczni podczas uruchomienia | Zachowaj przypięte kryteria uruchomienia; nowa polityka akceptacji wymaga jawnej nowej ewaluacji |
| Nie można bezpiecznie wznowić wywołania zwrotnego | Oznacz jego efekt jako niepotwierdzony lub przerwany i użyj zadeklarowanego uzgodnienia; nie odtwarzaj ponownie dowolnego kodu |

Bramki wstrzykiwania błędów muszą obejmować każdą granicę między trwałą
intencją, wysyłką, efektem zewnętrznym a zatwierdzeniem potwierdzenia
(receipt). Uruchamiaj je na rzeczywistym odbiorniku i workerze, uwzględniając
opóźnione lub przestawione odpowiedzi oraz zduplikowane komunikaty. Testy
izolacji międzyprojektowej, anulowania, unieważniania i budżetu muszą również
działać w warunkach współbieżności. Przejście wyłącznie na mockach nie jest
wystarczające.

## Kolejność wdrażania i bramki wydań {#implementation-order}

1. **Wspólny fundament operacyjny:** zakwalifikuj cykl życia MCP i ograniczoną
   tożsamość, scentralizuj schematy i potwierdzenia, dodaj trwałe uzgadnianie
   efektów oraz planowanie o ograniczonym zakresie. Testy wstrzykiwania błędów
   poprzedzają dostęp agenta do zapisu.
2. **Studio projektowe:** przegląd istniejących projektów i jeden szablon
   nowego projektu; adapter modelu lokalnego/prywatnego; izolowana edycja,
   podgląd oraz niezależna akceptacja. Użyj
   [zestawu weryfikacyjnego](./agent-harness.md) jako kontraktu wykonania.
3. **Automatyzacja wizualna:** udostępnij ten sam przenośny graf Xec przez
   Prism; CLI i płótno generują identyczne kanoniczne rewizje oraz wyniki.
4. **Federacja:** dodaj testy przyjmowania po stronie odbiorcy, rezerwacji
   budżetu, unieważniania i ponownego łączenia między niezależnymi węzłami
   Omnitron. Brak nieograniczonego agenta zdalnego.
5. **Klienci:** najpierw współdzielony stan webowy/desktopowy, następnie
   natywna mobilna inspekcja, decyzje i powiadomienia; sterowanie urządzeniami
   jest dostarczane osobno dla każdej zwalidowanej możliwości.

Każdy etap dostarcza kompletną ścieżkę pionową z diagnostyką i odzyskiwaniem.
Nie publikuj niekompletnych przycisków ani nie ukrywaj brakującego kontraktu
serwerowego za walidacją wyłącznie po stronie klienta. Istniejące operacje
aplikacji pozostają dostępne w trakcie rozwijania tych możliwości.

## Pomysły do udowodnienia, a nie hasła do wdrożenia {#ideas-to-prove}

- **Przegląd według konsekwencji:** przed proponowaną zmianą pokaż zasoby
  objęte zmianą, miejsca docelowe danych, przestoje oraz nieodwracalne skutki.
  Po wykonaniu porównaj ten model z rzeczywistym potwierdzeniem operacji.
- **Selektywna ponowna weryfikacja:** utrzymuj graf zależności od wymagań do
  artefaktów i dowodów, tak aby zmiana niezmiennika unieważniała dokładnie te
  dowody, które od niego zależały. Przetestuj mechanizm unieważniania na
  celowo pominiętych krawędziach.
- **Przenośne dowody z prywatną zawartością:** inny węzeł może zweryfikować
  tożsamość artefaktu oraz pochodzenie akceptacji bez otrzymywania surowego
  kodu źródłowego ani logów. Dostęp do treści dowodu wymaga osobnego
  uprawnienia; podpisy potwierdzają pochodzenie, a nie prawdziwość twierdzeń
  złośliwego weryfikatora.
- **Autonomia wypracowana w określonych granicach:** powtarzająca się pomyślna
  ocena może zarekomendować węższy, wstępnie zatwierdzony scenariusz działania.
  Nigdy jednak nie nadaje samodzielnie nowych uprawnień, nie zmienia wyroczni
  ani nie zwiększa budżetu.

Są to proponowane połączenia sprawdzonych technik. Ich wartość należy zmierzyć
w zestawieniu z prostszą implementacją; nie zakłada się ani ich nowatorskości,
ani uniwersalnej wyższości.
