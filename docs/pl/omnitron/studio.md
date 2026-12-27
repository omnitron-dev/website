---
id: "pl/omnitron/studio"
slug: "/pl/docs/omnitron/studio"
title: "Agent Studio i automatyzacja"
description: "Utwórz zespół z modelem prowadzącym, podłącz lokalne adaptery, udostępniaj wyniki pracy i przeglądaj propozycje automatyzacji na żywo w edytorze przepływów."
locale: "pl"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio i automatyzacja {#agent-studio-and-automation}

:::info{title="Dostępność"}
Omnitron 0.4.15 obejmuje pokoje zespołowe, lokalne konektory subskrypcyjne, wizualny edytor przepływów oraz szablony startowe projektów, które można przejrzeć przed utworzeniem. Delegowanie zadań agentów między kontrolerami, natywne klienty mobilne oraz operacje na urządzeniach pozostają celami projektowymi. [Informacje o wydaniu](../community/changelog.md)
:::

Punkt wejścia `@omnitron-dev/omnitron/studio/mcp` udostępnia funkcję `openStudioMcp` na potrzeby lokalnego punktu końcowego narzędzi ograniczonego zakresem tury. Konektor dostarcza funkcję wywołania oraz sygnał przerwania. Pokój i jego delegowana tura określają, które żądania są autoryzowane. [Indeks API](../reference/api-index.mdx)

## Praca z zespołem {#team-room}

Otwórz **Agent Studio → Nowy zespół** w przestrzeni roboczej projektu. Nadaj pokojowi nazwę. Wybierz model prowadzący z obsługą narzędzi pokoju i wskaż, którzy inni dostawcy mogą uczestniczyć. Ustaw maksymalną liczbę członków, limit delegowań oraz poziom kosztów. Pusty zespół możesz przejrzeć przed wysłaniem pierwszej wiadomości.

Podłącz zainstalowany adapter poleceniem `omnitron studio connect <project> --account <id> --provider <name>`. Studio wyświetla polecenie dla wybranego konta i przestrzeni roboczej. Uruchom `omnitron studio doctor` na kontrolerze, aby sprawdzić ich dostępność. Codex oraz obsługiwane, zalogowane instalacje Claude Code mogą prowadzić pokój. Antigravity może wykonać przydzielone zadanie za pomocą swojego ścisłego adaptera bezgłowego (headless). Wbudowana kontrola Kimi informuje, czy instalacja jest dostępna. Uruchomienie Kimi w pokoju wymaga konektora zakwalifikowanego dla danej instalacji.

Aby podłączyć własną usługę inferencji, uruchom konektor na kontrolerze z upoważnienia jego administratora. Konektor wywołuje `OmnitronStudio.connectAdapter` i rozgłasza swoje modele dla jednego konta Console oraz projektu pod nazwą taką jak `example.org/research`. Wybierz go jako prowadzącego, jeśli dostarcza narzędzia pokoju, albo włącz go w sekcji **Limity zespołu → Dozwolone adaptery** przed przydzieleniem mu pracy. Istniejące zespoły zachowują swoich zatwierdzonych dostawców w miarę pojawiania się nowych konektorów.

| Chcesz | Gdzie to zrobić | Co możesz zweryfikować |
| --- | --- | --- |
| Wysłać pytanie do jednego członka | Wybierz odbiorcę w sekcji **Czat** | Dziennik wskazuje nadawcę, odbiorcę oraz wynik dostawcy |
| Podzielić pracę między dwa modele | **Członkowie → Dodaj członka**, a następnie **Zadania**, lub poproś model prowadzący o delegowanie | Niezależne przydziały, status oraz zwrócone wyniki |
| Zachować uzgodnione ograniczenie | **Pamięć → Dodaj notatkę** | Autor i rewizja, w tym konflikt, jeśli ktoś wcześniej edytował notatkę |
| Przekształcić sugestię w automatyzację | **Przepływy → Otwórz w edytorze przepływów** | Oryginalna przestrzeń robocza, edytowalny graf, przykładowe zdarzenie oraz proponowane dostarczenia |

Model prowadzący może przeglądać podłączone katalogi modeli i poprosić kontroler o włączenie zakwalifikowanego specjalisty. Wybór modelu respektuje limity dostawców i kosztów określone dla pokoju. Sama rozgłaszana przez konektor nazwa modelu nie dostarcza informacji o jego koszcie ani umiejętnościach. Gdy przydzieleni wykonawcy zakończą pracę, ich wyniki stają się dostępne dla modelu prowadzącego w celu syntezy w jego pierwotnej konwersacji u dostawcy.

Członkowie zespołu mogą odczytywać jawnie udostępnione tury i notatki. Lokalne subskrypcje, konwersacje u dostawców oraz sesja operatora pozostają prywatne. Aby przekazać propozycję innemu administratorowi, wybierz **Prześlij do przeglądu administratora** w pokoju i skopiuj link do przeglądu. Otwiera on udostępniony graf w przestrzeni roboczej projektu. Administrator może sprawdzić jego parametry oraz przykładowe efekty przed aktywacją. [Zbuduj przepływ monitorowania miejsca na dysku](./flows.md)

## Wypróbuj Agent Studio {#try-agent-studio}

1. Otwórz **Przestrzeń robocza → Agent Studio** jako operator lub administrator. Wybierz Codex lub Antigravity. W sekcji **Szczegóły połączenia** skopiuj polecenie połączenia i uruchom je na hoście demona jako użytkownik systemu operacyjnego, do którego należy subskrypcja. Pozostaw ten proces uruchomiony.
2. Wybierz **Zaplanuj projekt** w systemowej przestrzeni roboczej. Opisz zadanie oraz jeden obserwowalny rezultat. Na przykład: „Zapisz wynik lokalnego sprawdzenia, abym mógł go jutro przejrzeć”. Analityk dopyta o brakujące szczegóły, takie jak to, czy sprawdzenie ma działać na żądanie, czy wymaga usługi rezydującej.
3. Otwórz **Przejrzyj szablon startowy projektu**, gdy rekomendacja będzie gotowa. Formularz pokazuje docelową przestrzeń roboczą, dokładne zależności, polecenia, efekty oraz pliki źródłowe. Możesz zmienić dowolny wybór. Serwer generuje nowy przegląd przy każdej zmianie planu.
4. Administrator może wybrać **Utwórz projekt**, aby zapisać i zarejestrować przejrzane pliki. Wygenerowany plik README zawiera polecenia instalacji i pierwszego uruchomienia. Ten sam formularz jest dostępny bezpośrednio w sekcji **Projekty**.

W przypadku istniejącego, zarejestrowanego projektu wybierz jego przestrzeń roboczą i otwórz w niej konwersację. Konektor wykrywa modele z zainstalowanego CLI dostawcy. Wybierz model jawnie albo podaj kwalifikowaną politykę automatycznego trasowania według zadania i budżetu. Każda zakończona tura rejestruje liczbę tokenów raportowaną przez dostawcę. Prywatny, tymczasowy katalog roboczy oddziela konwersację od plików projektu. Przycisk **Dołącz tekst** dodaje zaznaczony tekst do edytowalnego promptu. Dostawca otrzymuje przesłany tekst za pośrednictwem konta subskrybenta.

[Wybór między Xec, Kysera a usługą](./projects.md#choose-a-project) wyjaśnia dokładnie, co uruchamia każdy szablon startowy.

## Prześlij przepływ do innego kontrolera do przeglądu {#peer-flow-review}

Omnitron 0.4.15 zawiera ten obieg pracy. Oba kontrolery muszą udostępniać **Przepływy**, a kontroler wysyłający musi mieć zarejestrowany kontroler odbierający oraz zatwierdzony jego klucz hosta SSH.

Transfer akceptuje zapisane grafy o rozmiarze do 64 KiB zawierające węzły **Dane ręczne** oraz **Powiadomienie lokalne**. Udostępnia nazwę przepływu, węzły, treść powiadomienia oraz połączenia. Wiadomości Studio, pamięć i poświadczenia dostawców pozostają na kontrolerze źródłowym. W przypadku prywatnej propozycji w Studio użyj najpierw opcji **Prześlij do przeglądu administratora**, aby lokalny administrator mógł otworzyć zapisaną rewizję.

1. **Administrator wysyłający.** Otwórz zapisany przepływ w jego projekcie i wybierz **Udostępnij kontrolerowi**. Wskaż węzeł odbierający, przejrzyj graf, a następnie wybierz **Przygotuj ofertę publiczną**. Przekaż ofertę publiczną administratorowi odbierającemu ustalonym kanałem komunikacji.
2. **Administrator odbierający.** Otwórz **Przepływy** w projekcie o tej samej nazwie i wybierz ten sam stos, jeśli źródło z niego korzysta. Wybierz **Odbierz przepływ**, wklej ofertę i zweryfikuj z nadawcą identyfikator transferu, rejestrację źródłową oraz skrót grafu. Wybierz **Wystaw zaproszenie** i odeślij zaproszenie publiczne. Jest ono ważne przez dziesięć minut i można je wycofać opcją **Cofnij zaproszenie** do momentu dotarcia wersji roboczej.
3. **Administrator wysyłający.** Wklej zaproszenie, zweryfikuj rejestrację odbierającą i wybierz **Wyślij przejrzany graf**. Nadawca weryfikuje instalację wystawiającą na uwierzytelnionym połączeniu Netron przed wysłaniem zaszyfrowanego grafu. Każda strona sprawdza własną rejestrację projektu.
4. **Administrator odbierający.** Użyj pierwotnej oferty w opcji **Sprawdź transfer przychodzący**, a następnie kliknij **Otwórz odebraną wersję roboczą**. Kontroler docelowy zapisuje razem jedną nieaktywną wersję roboczą i jej potwierdzenie odbioru. Wyświetl podgląd grafu i osobno zatwierdź aktywację w ramach sesji lokalnej. Każdy kontroler może teraz niezależnie edytować i obsługiwać własną kopię.

Jeśli odpowiedź zaginie, otwórz ponownie pierwotny zapisany przepływ, wybierz ten sam węzeł, wklej pierwotne zaproszenie i wybierz **Sprawdź potwierdzenie odbioru**. Po zaakceptowaniu transfer zwraca identyfikator i rewizję pierwszej docelowej wersji roboczej niezależnie od restartów, wygaśnięcia zaproszenia oraz późniejszych edycji. Jeśli dostarczenie nadal nie zostało potwierdzone, zachowaj pierwotne zaproszenie do kolejnego sprawdzenia. Cofnięte lub wygasłe niewykorzystane zaproszenie wymaga nowej oferty.

## Obiegi pracy i ich obecne ograniczenia {#the-everyday-experience}

| Obieg pracy | Dostępne w 0.4.15 | Co nadal wymaga implementacji |
| --- | --- | --- |
| Rozpoczęcie projektu | Omawianie wymagań, przeglądanie plików i zależności szablonu startowego oraz zatwierdzanie utworzenia w sekcji Projekty | Edycje agenta w odizolowanym checkoutcie z niezależną akceptacją |
| Zmiana istniejącego projektu | Otwieranie pokoju Studio, dołączanie zaznaczonego tekstu, przydzielanie recenzenta i zapisywanie wyniku | Nanoszenie poprawki zaproponowanej przez agenta na drzewo robocze |
| Automatyzacja operacji | Rysowanie grafu, podgląd próbki, przegląd rewizji oraz śledzenie potwierdzeń dostarczenia | Edycja i aktywacja grafu innego kontrolera z poziomu tego samego edytora |
| Obserwacja siatki (mesh) | Wybór zarejestrowanego węzła i punktu montowania, obserwacja wolnego miejsca oraz sprawdzanie luk po ponownym połączeniu | Odtwarzanie próbek, które nigdy nie dotarły do kontrolera monitorującego |
| Praca z telefonu | Korzystanie z responsywnego interfejsu Console do śledzenia zadań i przeglądania propozycji | Natywne klienty mobilne i operacje na urządzeniach za zgodą użytkownika |

## Podstawy i pozostałe prace {#implementation-baseline}

Zweryfikowano względem [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
oraz [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
dnia 16 listopada 2026 r. Tabela opisuje tamtą historyczną implementację. Powyższe instrukcje krok po kroku opisują wydane później pokoje zespołowe, MCP o zakresie tury oraz trwałą skrzynkę odbiorczą przepływów.

| Istniejąca implementacja | Ponowne wykorzystanie | Luka do usunięcia przed wydaniem tego projektu |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) oraz Xec Pipeline | Walidacja grafu, wykonywanie, anulowanie, sprawdzanie rewizji i rekordy uruchomień | Wyłącznie ręczne wyzwalacze; restart oznacza niedokończoną pracę jako przerwaną; nie jest to trwały silnik dowolnych obiegów pracy |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Przekazywanie danych, porządkowanie zależności i przypisane zakresy poleceń | Stan zadań jest przechowywany w pamięci; wywołania zwrotne JavaScript nie są automatycznie odtwarzalne |
| Operacje wydań i kopii zapasowych Omnitron | Plany o określonym zakresie, tożsamości artefaktów, wybrane dzienniki operacji i uzgadnianie | Brak uniwersalnego kontraktu exactly-once dla dowolnych efektów zewnętrznych |
| Netron, Titan oraz Access | Prymitywy komunikacji, cyklu życia, podmiotów i polityk | Delegowanie agenta o zakresie uruchomienia oraz egzekwowanie uprawnień na każdej granicy narzędzia |
| [Mostek MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Istniejące lokalne narzędzia operatora | Cykl życia protokołu, walidacja, anulowanie oraz ograniczona współbieżność wymagają kwalifikacji przed użyciem jako ograniczony broker agenta |
| Prism oraz Lumen | Współdzielony interfejs użytkownika, interaktywna dokumentacja, wyszukiwanie lokalne i publikacja statyczna | Natywne renderery mobilne oraz wizualne tworzenie dla dodatkowych operacji obiegów pracy |

Mostek MCP w tej rewizji rozgłasza na stałe starszy protokół i wersję, samodzielnie wysyła powiadomienie inicjalizacji oraz ignoruje powiadomienia anulowania.
Istniejący lokalny dostęp operatora nie może być reprezentowany jako tożsamość agenta
w piaskownicy. Dokument [projektu bezpieczeństwa agentów](./agents.md) pozostaje
nadrzędnym źródłem zasad delegowania i izolacji; niniejszy dokument dodaje semantykę
tworzenia, federacji i obiegów pracy bez definiowania drugiego systemu uprawnień.

## Referencje koordynacji i automatyzacji {#reference-systems}

| Referencja | Przydatny wkład projektowy | Decyzja Omnitron |
| --- | --- | --- |
| [Architektura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Przestrzenie robocze zarządzane przez serwer, współdzielony stan klienta, transakcyjna obsługa intencji i efektów | Zachować te granice; użyć Netron/Titan oraz istniejącego modelu operacji |
| [Środowisko połączeń T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Jeden cykl życia połączenia na środowisko; oddzielenie kondycji transportu od świeżości danych | Umieścić współdzieloną synchronizację w warstwie klienta Netron, a nie w poszczególnych widokach |
| [Impeccable](https://impeccable.style/docs/) | Kontekst produktowy, kontekst systemu projektowego, ukierunkowana krytyka oraz deterministyczne kontrole projektu | Wbudowane wersjonowane wytyczne jakościowe oraz niezależne kontrole; subiektywna krytyka pozostaje oznaczona jako ocena |
| [Zespoły Claude Code](https://code.claude.com/docs/en/agent-teams) | Jeden lider, nazwani członkowie zespołu, lista zadań oraz adresowane wiadomości | Każdy uczestnik pokoju może korzystać z innego lokalnego adaptera i konwersacji u dostawcy |
| [Orkiestracja agentów OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Menedżer może zachować odpowiedzialność podczas pracy specjalistów | Zbierać wyniki grupy przydziałów w jedno działanie następcze dla tego samego lidera |
| [Zespoły selektorów AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) oraz [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Wybór ról i jawne zakończenie | Powiązać uczestnictwo ze zweryfikowanymi katalogami i ograniczyć pracę podrzędną na żądanie operatora |
| [Koncepcje Node-RED](https://nodered.org/docs/user-guide/concepts) | Przepływy sterowane komunikatami, wielokrotnego użytku podprzepływy i czytelna kompozycja | Typowane porty oraz jawna polityka trwałości, przeciwciśnienia (backpressure) i efektów |
| [Tryb kolejki n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Rozdzielenie punktu wejścia (ingress), zakolejkowanych zadań i workerów | Ograniczone kolejki projektowe i jawne przyjmowanie zadań (admission); wykonanie pozostaje w Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Jawne kroki agentów, stan przepływu i decyzje człowieka | Kroki agentów korzystają z tego samego kontraktu zadania i weryfikatora co inne punkty wejścia |
| [Wykonanie Temporal](https://docs.temporal.io/workflow-execution) oraz [akcje Restate](https://docs.restate.dev/foundations/actions) | Trwałe przejścia stanów i rejestrowane wyniki zewnętrzne | Przyjąć jawną semantykę trwałości bez cichego dodawania kolejnej usługi wykonawczej |

T3 Code posiada rzeczywiste [klienty mobilne Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
oraz [powłokę desktopową Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Jego [analityka produktowa](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
oraz [granica systemu plików konta serwera](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
nie są tu proponowanymi ustawieniami domyślnymi. Przestrzeń robocza agenta Omnitron musi być odizolowana
od konta kontrolera oraz innych projektów. Ten projekt nie wymaga żadnej zewnętrznej usługi analitycznej dostawcy.

Są to analizy referencyjne, a nie zależności wybrane do skopiowania. T3 Code jest objęty
[licencją MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Licencja Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) projektu Impeccable
oraz związane z nią noty mają zastosowanie do ponownie wykorzystanych materiałów. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
oraz [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) mają
granice licencyjne różniące się w zależności od komponentu. Każde ponowne użycie kodu wymaga
przeglądu licencji konkretnego pliku i zachowania wymaganych not.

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
| Netron | Typowany transport, uwierzytelnione żądania, subskrypcje i przeciwciśnienie (backpressure); zewnętrzne protokoły są adaptowane na brzegu systemu |
| Titan i Access | Cykl życia usług, propagacja podmiotu (principal) oraz współdzielona ewaluacja polityk |
| Xec Core/Ops | Zakresy wykonania, anulowanie, cele (targets), walidacja grafów oraz wielokrotnego użytku prymitywy wykonywania przepływów pracy |
| Omnitron | Projekty, rozmieszczanie (placement), przyjmowanie zadań (admission), trwała orkiestracja, potwierdzenia operacji oraz uzgadnianie (reconciliation) specyficzne dla domeny |
| Prism | Spójne kontrolki środowiska roboczego, edycja grafów, widoki przeglądu, dostępność i współdzielone tokeny projektowe |
| Lumen | Wersjonowana dokumentacja dla ludzi i agentów, przykłady oraz wskazówki inżynieryjne |
| Kysera/Titan Database | Repozytoria transakcyjne i ewolucja schematu; brak doraźnej drugiej warstwy trwałości |

Deterministyczne operacje na grafach i przenośną semantykę zadań utrzymuj w Xec.
Omnitron dostarcza temu silnikowi warstwę trwałości oraz adaptery podmiotów (principals) i zasobów.
Nie implementuj jednego harmonogramu ponowień dla płótna (canvas), drugiego dla agentów i
trzeciego dla CLI. Nie interpretuj dowolnego skryptu Xec jako przepływu pracy bezpiecznego do ponownego odtworzenia:
jest to jawna aktywność z zadeklarowanymi efektami.

## Zadanie, uruchomienie, próba i efekt {#task-run-attempt-and-effect}

**Zadanie** (task) jest właścicielem pożądanego rezultatu i kontraktu akceptacji. **Uruchomienie** (run) przypina jeden
plan, migawkę źródeł, politykę oraz budżet. **Próba** (attempt) to pojedyncze wykonanie
kroku. **Efekt** (effect) identyfikuje jedną zamierzoną zmianę zewnętrzną pomiędzy ponowieniami.
Konwersacja u dostawcy jest powiązana z uruchomieniem; nie stanowi ona autorytatywnego stanu
uruchomienia.

Utrwalaj deduplikację poleceń, weryfikację oczekiwanej rewizji, przejście stanu oraz
intencję outbox w jednej transakcji. Worker przejmuje element z outbox w ramach dzierżawy (lease)
i generacji odgradzającej (fencing generation). Zduplikowane polecenie z tym samym zakresem aktora i
skrótem ładunku zwraca pierwotne potwierdzenie; to samo ID z innym
ładunkiem jest odrzucane. Nigdy nie wykonuj zewnętrznego I/O wewnątrz tej transakcji.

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
niepotwierdzonego efektu. Bez wsparcia idempotentności lub uzgadniania zatrzymaj się w celu podjęcia
decyzji, zamiast obiecywać wykonanie dokładnie raz (exactly-once).

## Trwałe rekordy i granice protokołu {#durable-records}

Poniżej przedstawiono proponowane rekordy semantyczne, a nie jeszcze wyeksportowane typy SDK. Zdefiniuj
schematy uruchomieniowe raz i wyprowadzaj z nich obiekty DTO w TypeScript, formularze CLI, formularze Console oraz
adaptery protokołów zewnętrznych.

| Rekord | Wymagana tożsamość i powiązania |
| --- | --- |
| Kontrakt zadania | ID zadania, odpowiedzialny podmiot, rewizja wymagań, rewizja akceptacji, przestrzeń robocza i polityka danych |
| Plan uruchomienia | ID uruchomienia, rewizja zadania, skróty źródeł/artefaktów, typowane kroki, cele, rewizja polityki i rezerwacja budżetu |
| Uprawnienie (Grant) | Wystawca, podmiot, odbiorcy (audience), delegacja nadrzędna, dozwolone operacje/zasoby, wygaśnięcie i generacja unieważnienia |
| Decyzja | Skrót planu, aktor, decyzja, wygaśnięcie, jednorazowy nonce i wymagany podział obowiązków |
| Intencja efektu | ID uruchomienia/kroku/próby, stabilne ID efektu, odbiorca, skrót danych wejściowych i klasa powtarzania |
| Potwierdzenie (Receipt) | ID efektu, tożsamość odbiorcy, generacja autorytetu, zaobserwowany wynik i referencje do dowodów |
| Zdarzenie | ID strumienia, uporządkowana sekwencja, wersja schematu, ID przyczynowości/korelacji i ograniczona referencja do ładunku |
| Dowód | ID kryterium, tożsamość/wersja weryfikatora, skróty artefaktów/środowiska, wynik, kompletność i referencje do zachowanych artefaktów |

Potwierdzenie nie może dowodzić więcej, niż zaobserwował jego odbiorca. Używaj osobnych wyników
dla stanów: przyjęte (accepted), rozpoczęte (started), zakończone sukcesem (succeeded), nieudane (failed), anulowane (cancelled) i niepotwierdzone (unconfirmed). Nigdy nie
redukuj przekroczenia czasu (timeout) ani utraconej odpowiedzi do niepowodzenia bez efektu. Serializowane liczby całkowite,
jednostki czasu oraz pola nieobecne/nieznane mają jawne schematy. Zachowuj strukturalne
błędy i ograniczoną diagnostykę bez wysyłania sekretów do klienta.

Początkowy protokół wymaga operacji inspekcji (inspect), walidacji (validate), przygotowania (prepare), przyjęcia (admit), obserwacji (observe), anulowania (cancel),
uzgadniania (reconcile) oraz kompensacji (compensate). Metody tylko do odczytu nie uruchamiają pracy.
Operacja prepare zwraca dokładne efekty i nierozwiązane wymagania. Operacja admit porównuje
zweryfikowany skrót z bieżącymi istotnymi rewizjami w sposób atomowy. Operacja reconcile
odpytuje istniejącą operację; nie tworzy po cichu kolejnego uruchomienia.

Utrwalaj stan zadań/uruchomień, decyzje, potwierdzenia poleceń i oczekujące efekty poprzez
istniejącą abstrakcję bazy danych. Dzierżawy zasobów i ograniczenia unikalności
chronią współbieżne przyjmowanie zadań. Duże logi, media i artefakty utrzymuj poza gorącymi
wierszami stanu; przechowuj kontrolowane referencje wraz z metadanymi retencji i dostępu.
Rezerwacja budżetu jest transakcyjna w całym drzewie zadań i zwracana po
potwierdzonym ukończeniu, a nie na podstawie szacunku agenta. Zarezerwuj przepustowość na odzyskiwanie
i diagnostykę, aby przeciążone workery nie mogły zablokować własnego anulowania.

Subskrypcje są wznawiane od sekwencji przypisanej do strumienia i mają ograniczone bufory.
Gdy historia została skompaktowana, zwróć jawną granicę migawki; klient
nie może łączyć niepełnego odtworzenia z nowszą projekcją. Kopie zapasowe bazy danych,
odtwarzanie oraz kompaktowanie historii muszą zachować aktywne uprawnienia (grants), zaległe
efekty oraz deduplikację poleceń przez cały deklarowany horyzont retencji.

## Programy wizualne i kod źródłowy to ten sam artefakt {#visual-programs-and-source}

Użyj jednej wersjonowanej, walidowanej schematem reprezentacji pośredniej dla
przenośnego podzbioru przepływów pracy. Zawiera ona stabilne ID węzłów, typowane porty
wejścia/wyjścia, krawędzie zależności, klasę efektu, referencje celów, limity czasu, politykę ponowień i
kompensacji, wersje artefaktów oraz ograniczone wymagania zasobowe.
Współrzędne na płótnie to metadane prezentacji, a nie znaczenie wykonawcze.

Wygenerowana deklaracja TypeScript tego podzbioru oraz edytor wizualny muszą
przechodzić konwersję w obie strony (round-trip) przez tę samą reprezentację bez utraty semantyki. Dowolny kod
TypeScript pozostaje przypiętą aktywnością kodową z jawnymi wejściami i wyjściami;
nie jest po cichu dekompilowany do edytowalnego grafu. Nieobsługiwane konstrukcje
są pokazywane jako takie, nigdy nie są przybliżane.

Początkowe węzły: wejście (input), typowana transformacja, rozgałęzienie (branch), ograniczona mapa równoległa (bounded parallel map), zadanie Xec,
operacja Netron, zadanie agenta, weryfikacja, decyzja człowieka, licznik czasu (timer) i wyjście (output).
Pętle wymagają budżetu iteracji lub czasu. Semantyka łączenia (join) rozróżnia wyniki: wszystkie (all),
pierwszy udany (first successful) oraz kworum (quorum). Krawędzie błędów i anulowania są
jawne. Sekrety używają referencji rozwiązywanych po stronie serwera, nigdy pól tekstowych na płótnie.

Rewizja przepływu jest niezmienna po przyjęciu (admit). Edycja tworzy nową rewizję.
Aktywne uruchomienia zachowują swoją przypiętą definicję. Aktualizacja lub migracja oczekującego
uruchomienia jest operacją wymagającą przeglądu z weryfikacją kompatybilności schematu stanu. Przyszłe
wyzwalacze cron, webhook i zdarzeń wymagają przed wydaniem trwałych kursorów, deduplikacji,
polityki pominiętych wywołań (misfire), obsługi stref czasowych/zmian czasu (DST) oraz obsługi przeciążenia.

Edytor zapewnia dostępną z klawiatury listę kroków równoważną płótnu,
typowane błędy połączeń, cofanie/ponawianie (undo/redo), czytelne różnice (diffs) oraz dowody dla poszczególnych kroków.
Duże grafy ładują szczegóły na żądanie. Wersja mobilna początkowo służy do inspekcji i kontroli
uruchomień; mały ekran nie jest zmuszany do odwzorowywania desktopowego płótna.

[Projekt środowiska wykonawczego automatyzacji](./workflow-runtime.md) określa semantykę danych i
sterowania, kontrakty konektorów, harmonogramowanie, debugowanie oraz porównawcze
scenariusze akceptacyjne dla tej współdzielonej reprezentacji.

## Federacja agentów podlega uprawnieniom człowieka {#agent-federation}

Każde zadanie ma odpowiedzialnego człowieka lub jawnie administrowany podmiot usługi (service principal). Agent może utworzyć zadanie podrzędne wyłącznie w ramach uprawnienia podlegającego delegacji. Zadanie podrzędne otrzymuje część wspólną bieżących uprawnień nadrzędnych, polityki projektu, dozwolonych miejsc docelowych, zakresu uruchomienia, czasu wygaśnięcia oraz pozostałego budżetu. Delegacja nie może zwiększyć uprawnień, zresetować budżetu ani ukryć pochodzenia zadania.

Każda domena zaufania samodzielnie weryfikuje dopuszczenie żądania. Podpisane komunikaty wiążą nadawcę, odbiorcę, identyfikatory zadania i uruchomienia, skrót ładunku, wartość nonce oraz czas wygaśnięcia. Ogłoszenie możliwości zdalnego węzła opisuje jedynie kompatybilność — nie stanowi ono nadania dostępu. Zarejestrowane węzły przypinają tożsamość i utrzymują ochronę przed atakami powtórzeniowymi (replay protection). Zachowanie w przypadku unieważnienia uprawnień i podziału sieci (network partition) jest jawnie określone: nowe mutacje wymagają aktualnie akceptowalnych uprawnień, a efekty już dopuszczone do wykonania wymagają ograniczenia zasięgu skutków.

Współbieżność jest rozliczana w obrębie przestrzeni roboczej, stosu lub innego zasobu objętego zmianą. Niezależne projekty postępują równolegle. Dwóch agentów nie może jednocześnie promować sprzecznych rewizji tego samego projektu. Blokady należy nakładać w spójnej kolejności, a przy zatwierdzaniu stosować operację compare-and-set; rywalizacja w kolejce musi być widoczna. Zawieszony projekt nie może blokować wdrożeń w całej flocie.

MCP udostępnia narzędzia, [ACP](https://agentclientprotocol.com/get-started/introduction) dostosowuje agentów programistycznych, a [A2A](https://a2a-protocol.org/latest/specification/) może zapewniać zewnętrzną interoperacyjność zadań. Wszystkie te protokoły kończą się na adapterze świadomym polityk bezpieczeństwa. Komunikacją wewnętrzną pozostaje Netron. Tokeny dostawców, sesje transportowe oraz uprawnienia (capabilities) Omnitron to odrębne poświadczenia; żadne z nich nie jest przekazywane dalej w zastępstwie innego.

## Prywatność należy do każdego brzegu {#privacy-on-each-edge}

Kod źródłowy, logi, zrzuty ekranu, kontekst modelu oraz wygenerowane artefakty mają przypisanego właściciela, klasyfikację i dozwolone miejsca docelowe. Ta sama polityka obowiązuje przy wywołaniach modeli, delegowaniu zadań agentom, przesyłaniu artefaktów, podglądach oraz eksportach na potrzeby wsparcia. Pochodne podsumowania zachowują ograniczenia źródła, chyba że autoryzowana operacja redakcji lub odtajnienia ustanowi nową dozwoloną formę.

Lokalne modele oraz prywatnie hostowana inferencja są traktowane jako cele pierwszej kategorii. Model chmurowy to świadomy wybór ruchu wychodzącego, który wyraźnie wskazuje dostawcę, punkt końcowy oraz zakres przesyłanej treści. Awaria modelu lokalnego nigdy nie powoduje cichego wyeksportowania zadania do dostawcy chmurowego. Dane wyjściowe modelu są traktowane jako niezaufane nawet wtedy, gdy inferencja odbywa się lokalnie.

Workery agentów otrzymują wydzieloną przestrzeń roboczą i pośredniczone narzędzia, a nie gniazdo Unix demona, gniazdo Dockera, katalog domowy hosta czy odziedziczony magazyn poświadczeń. Nieograniczony dostęp do powłoki z uprawnieniami konta kontrolera unieważnia logiczne uprawnienia projektu. Należy zablokować montowania z hosta oraz niezadeklarowany ruch wychodzący w rzeczywistym środowisku workera; należy testować ścieżki ucieczki przez dowiązania symboliczne, procesy potomne i sieć. Obsługa izolacji na poziomie systemu operacyjnego i kontenerów musi być raportowana osobno dla każdej platformy.

## Przeglądarka, desktop i urządzenia mobilne {#clients-and-devices}

Należy współdzielić schematy protokołów, synchronizację, znormalizowany stan domenowy, identyfikatory poleceń oraz semantykę błędów. Każde środowisko powinno mieć jednego właściciela połączenia z ograniczoną liczbą ponowień oraz odzyskiwaniem przez powtórzenie zdarzeń lub migawkę. Klienci wyświetlają stan połączenia i świeżość danych oddzielnie. Przełączenie środowiska nigdy nie przełącza się po cichu na inny węzeł w ramach awaryjnego powrotu.

Aplikacje webowe i desktopowe korzystają z Prism/MUI. Natywny renderer mobilny musi współdzielić tokeny i kontrakty interakcji Prism, używając jednocześnie natywnych kontrolek platformy; komponenty DOM z MUI nie są komponentami React Native. Przed utworzeniem osobnego renderera należy wydzielić wspólne zachowania. Powłokę desktopową trzeba oceniać na podstawie zmierzonych wymagań dotyczących czasu uruchomienia, pamięci, aktualizacji i piaskownicy, a nie dobierać jej ze względów wizerunkowych.

Uruchomienia po stronie serwera trwają nadal po zamknięciu lub uśpieniu klienta. Klienci działający offline mogą odczytywać oznaczony stan z pamięci podręcznej i edytować szkice. Polecenia destrukcyjne nie są po cichu kolejkowane do późniejszego wykonania. Zatwierdzenie z poziomu telefonu ponownie weryfikuje po stronie serwera dokładny skrót planu, rewizję docelową, uprawnienia wywołującego oraz czas wygaśnięcia.

Powiadomienia zawierają nieprzejrzyste odniesienie do zdarzenia, a nie kod źródłowy czy sekrety. Natywne powiadomienia push przez APNs/FCM wprowadzają zależność od usług platformowych i ekspozycję metadanych; należy uczynić je opcjonalnymi i opisać tę granicę. Prywatne wdrożenia mogą korzystać z subskrypcji działających na pierwszym planie lub jawnie skonfigurowanej prywatnej trasy powiadomień.

**Zarządzanie urządzeniem mobilnym** różni się od **korzystania z klienta mobilnego**. Rejestracja oraz manifest możliwości urządzenia określają dozwolone operacje. Należy respektować uprawnienia i zgody systemu operacyjnego; interfejsy API systemów iOS, Android, środowisk desktopowych oraz zarządzanych urządzeń nie oferują identycznego poziomu kontroli. Nieobsługiwane operacje na urządzeniu pozostają niedostępne.

## Szybkość dzięki ponownemu wykorzystaniu dowodów {#speed-through-evidence-reuse}

Dowody kwalifikacyjne można wykorzystać ponownie wyłącznie dla dokładnie tego artefaktu, domknięcia zależności, wersji weryfikatora oraz właściwego środowiska wykonawczego, które zostały przetestowane. Identyfikatory te należy zapisać wraz z wynikiem i unieważniać wyłącznie naruszony podgraf zależności. Modyfikowalne drzewo robocze nigdy nie jest wymienne z zapieczętowanym artefaktem. Sprawdzenia bieżących uprawnień docelowych, wybranego wydania oraz nieodwracalnych skutków pozostają świeże w momencie dopuszczenia operacji.

Buduj raz; przesyłaj artefakty adresowane treścią; wykorzystuj ponownie zweryfikowane zainstalowane domknięcia zależności; unikaj wielokrotnego skanowania i kopiowania zależności. Planuj kopie zapasowe na podstawie faktycznej mutacji danych i wymaganego punktu odzyskiwania. Zachowuj politykę świeżości i spójności kopii; nie wyłączaj kopii zapasowych, aby osiągnąć cel opóźnienia. Przygotuj kandydata przed jakąkolwiek przerwą w działaniu usługi.

Proponowany profil testu wydajnościowego: jeden lokalny kontroler, dziesięć niezależnych projektów, 100 oczekujących uruchomień, dziesięć aktywnych workerów, 10 000 zachowanych rekordów operacji, lokalny dysk SSD oraz osobno mierzone ścieżki LAN/WAN. Są to cele początkowe, a nie deklaracje bieżących wyników:

| Pomiar | Cel akceptacyjny |
| --- | --- |
| Lokalny buforowany wynik `--help` / `--version` | p95 poniżej 100 ms; bez skanowania kontrolera ani drzewa pakietów |
| Dopuszczenie przygotowanej operacji lokalnej | p95 poniżej 250 ms, z wyłączeniem jawnie wymaganego udziału człowieka |
| Reakcja interfejsu UI na lokalne wejście | p95 poniżej 100 ms; przetwarzanie strumienia nie może blokować interakcji |
| Ponowne połączenie i ustalenie świeżości w sieci LAN | p95 poniżej 2 s przy ograniczonych rozmiarach migawek |
| Wpływ pomiędzy niezależnymi projektami | Zablokowane uruchomienie nie wprowadza globalnej serializacji dla niepowiązanych dopuszczeń |
| Kwalifikowane małe wydanie, od zainstalowanego kandydata do akceptacji przez węzeł | Cel 1–5 minut, z osobnymi czasami kopii zapasowej, transferu i restartu |

Należy raportować pomiary na zimno i na ciepło, rozmiary ładunków, sprzęt, błędy oraz przekroczenia czasu. Nie wolno wykluczać nieudanych uruchomień ani przenosić prac wstępnych poza mierzoną ścieżkę w celu sztucznego wykazania poprawy.

## Reguły obsługi awarii i kompatybilności {#failure-and-compatibility}

| Sytuacja | Wymagane zachowanie |
| --- | --- |
| Worker znika przed przejęciem zadania | Inny uprawniony worker może przejąć niezmienioną intencję |
| Worker znika po wysłaniu zadania | Odetnij jego dzierżawę (fence lease); uzgodnij stabilny identyfikator efektu przed ponownym wysłaniem |
| Kontroler nie może zatwierdzić dopuszczenia | Z tego niezatwierdzonego żądania nie może rozpocząć się żaden efekt |
| Baza danych staje się niedostępna w trakcie pracy | Nie dopuszczaj nowych mutacji; zachowaj zaobserwowane rezultaty do uzgodnienia bez sztucznego raportowania sukcesu |
| Węzeł ulega podziałowi sieciowemu | Ogranicz już dopuszczone prace; nie przenoś tego samego nieidempotentnego efektu do innego węzła bez odcięcia pierwotnego odbiorcy |
| Klient lub model rozłącza się | Prace należące do serwera oraz ich budżet są kontynuowane zgodnie z polityką; ponowne połączenie transportowe nie tworzy nowego zadania |
| Dwie rewizje rywalizują o przestrzeń roboczą | Zatwierdź jedną rewizję przez compare-and-set; druga otrzymuje błąd konfliktu z wymogiem ponownego przeglądu |
| Zmienia się środowisko uruchomieniowe lub schemat | Sprawdź obsługiwane kontrakty i migracje przed aktywacją; zachowaj kompatybilne artefakty odzyskiwania |
| Wyrocznia (oracle) zmienia się w trakcie uruchomienia | Zachowaj przypięte kryteria uruchomienia; nowa polityka akceptacji wymaga jawnej nowej ewaluacji |
| Wywołania zwrotnego nie można bezpiecznie wznowić | Oznacz jego efekt jako niepotwierdzony lub przerwany i zastosuj zadeklarowane uzgadnianie; nie odtwarzaj ponownie dowolnego kodu |

Bramki wstrzykiwania błędów (fault-injection) muszą obejmować każdą granicę pomiędzy trwałą intencją, wysyłką, efektem zewnętrznym a zatwierdzeniem potwierdzenia wykonania. Należy uruchamiać je na rzeczywistym odbiorniku i workerze, uwzględniając opóźnione lub przemieszane odpowiedzi oraz zduplikowane komunikaty. Testy izolacji między projektami, anulowania, unieważniania uprawnień oraz budżetów muszą również działać współbieżnie. Przejście samych testów opartych na mockach nie jest wystarczające.

## Kolejność wdrożenia i bramki wydania {#implementation-order}

1. **Wspólny fundament operacyjny:** kwalifikacja cyklu życia MCP i ograniczonej tożsamości, centralizacja schematów oraz potwierdzeń wykonania, dodanie trwałego uzgadniania efektów i harmonogramowania o ograniczonym zakresie. Testy wstrzykiwania błędów poprzedzają przyznanie agentom dostępu do zapisu.
2. **Studio projektowe:** inspekcja istniejących projektów i jeden szablon nowego projektu; adapter modelu lokalnego/prywatnego; izolowana edycja, podgląd i niezależna akceptacja. Jako kontraktu wykonawczego używaj [środowiska weryfikacyjnego](./agent-harness.md).
3. **Automatyzacja wizualna:** udostępnienie tego samego przenośnego grafu Xec przez Prism; CLI i płótno wizualne tworzą identyczne rewizje kanoniczne oraz wyniki.
4. **Federacja:** dodanie testów dopuszczania odbiorców, rezerwacji budżetu, unieważniania uprawnień i ponownego łączenia pomiędzy niezależnymi węzłami Omnitron. Brak nieograniczonego zdalnego agenta.
5. **Klienci:** najpierw współdzielony stan aplikacji webowej i desktopowej, następnie natywna inspekcja mobilna, decyzje oraz powiadomienia; sterowanie urządzeniami jest dostarczane osobno dla każdej zwalidowanej funkcji.

Każdy etap dostarcza kompletną ścieżkę pionową wraz z diagnostyką i odzyskiwaniem po awarii. Nie należy publikować niekompletnych przycisków ani ukrywać brakującego kontraktu serwerowego za walidacją wyłącznie po stronie klienta. Istniejące operacje aplikacji pozostają dostępne w trakcie rozwijania tych możliwości.

## Pomysły do udowodnienia, a nie hasła do wdrożenia {#ideas-to-prove}

- **Przegląd według konsekwencji:** wyświetlanie zasobów objętych zmianą, miejsc docelowych danych, przestojów i nieodwracalnych skutków przed proponowaną zmianą. Porównanie tego modelu z rzeczywistym potwierdzeniem operacji po wykonaniu.
- **Selektywna ponowna weryfikacja:** utrzymywanie grafu zależności od wymagań do artefaktów i dowodów, tak aby zmiana niezmiennika unieważniała dokładnie te dowody, które od niego zależały. Testowanie mechanizmu unieważniania za pomocą celowo pominiętych krawędzi.
- **Przenośne dowody o prywatnej zawartości:** inny węzeł może zweryfikować tożsamość artefaktu i pochodzenie akceptacji bez otrzymywania surowego kodu źródłowego ani logów. Dostęp do treści dowodu stanowi osobne uprawnienie; podpisy dowodzą pochodzenia, a nie prawdziwości twierdzenia złośliwego weryfikatora.
- **Autonomia wypracowana w określonych granicach:** wielokrotna pomyślna ewaluacja może zarekomendować węższy, wstępnie zatwierdzony scenariusz działania (playbook). Nigdy jednak nie nadaje ona samodzielnie nowych uprawnień, nie zmienia wyroczni ani nie zwiększa budżetu.

Są to proponowane połączenia sprawdzonych technik. Ich wartość musi być mierzona w porównaniu z prostszą implementacją; nie zakłada się z góry ani ich nowatorskości, ani uniwersalnej wyższości.
