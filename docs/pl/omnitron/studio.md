---
id: "pl/omnitron/studio"
slug: "/pl/docs/omnitron/studio"
title: "Agent Studio i automatyzacja"
description: "Utwórz zespół z modelem prowadzącym, podłącz lokalne adaptery, dziel się pracą i przeglądaj propozycje automatyzacji na żywo w edytorze przepływów."
locale: "pl"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio i automatyzacja {#agent-studio-and-automation}

:::info{title="Dostępność"}
Omnitron 0.4.15 zawiera pokoje zespołowe, lokalne konektory subskrypcyjne, wizualny edytor przepływów oraz szablony startowe projektów, które możesz przejrzeć przed utworzeniem. Międzykontrolerowe delegowanie agentów, natywne klienty mobilne oraz operacje na urządzeniach są planowanymi kierunkami rozwoju. [Informacje o wydaniu](../community/changelog.md)
:::

Punkt wejścia `@omnitron-dev/omnitron/studio/mcp` udostępnia funkcję `openStudioMcp` dla lokalnego punktu końcowego narzędzi o zasięgu pojedynczej tury. Konektor dostarcza funkcję wywołania oraz sygnał przerwania. Pokój i jego delegowana tura określają, które żądania są autoryzowane. [Indeks API](../reference/api-index.mdx)

## Praca w zespole {#team-room}

Otwórz **Agent Studio → New team** w przestrzeni roboczej projektu. Nadaj pokojowi nazwę. Wybierz model prowadzący z obsługą narzędzi pokoju i wskaż, którzy inni dostawcy mogą uczestniczyć. Ustaw maksymalną liczbę członków, liczbę delegacji oraz poziom kosztów. Możesz obejrzeć pusty zespół przed wysłaniem pierwszej wiadomości.

Podłącz zainstalowany adapter za pomocą `omnitron studio connect <project> --account <id> --provider <name>`. Studio wyświetla polecenie dla wybranego konta i przestrzeni roboczej. Uruchom `omnitron studio doctor` na kontrolerze, aby sprawdzić ich dostępność. Codex oraz obsługiwane, zalogowane instalacje Claude Code mogą pełnić rolę prowadzącego w pokoju. Antigravity może wykonać przydzielone zadanie za pomocą swojego ścisłego adaptera headless. Wbudowane sprawdzenie dla Kimi raportuje, czy instalacja jest dostępna. Uruchomienie Kimi w pokoju wymaga konektora zakwalifikowanego dla tej instalacji.

Aby podłączyć własną usługę wnioskowania, uruchom konektor na kontrolerze z uprawnieniami jego administratora. Konektor wywołuje `OmnitronStudio.connectAdapter` i ogłasza swoje modele dla jednego konta Console oraz projektu pod nazwą taką jak `example.org/research`. Wybierz go jako prowadzącego, jeśli dostarcza narzędzia pokoju, lub włącz go w **Team limits → Allowed adapters** przed przydzieleniem mu pracy. Istniejące zespoły zachowują swoich zatwierdzonych dostawców w miarę pojawiania się nowych konektorów.

| Co chcesz zrobić | Gdzie to zrobić | Co możesz zweryfikować |
| --- | --- | --- |
| Wysłać pytanie do jednego członka | Wybierz odbiorcę w **Chat** | Dziennik wskazuje nadawcę, odbiorcę i wynik od dostawcy |
| Podzielić pracę między dwa modele | **Members → Add member**, następnie **Tasks**, albo poproś prowadzącego o delegację | Niezależne przydziały zadań, status i zwrócone wyniki |
| Zachować uzgodnione ograniczenie | **Memory → Add note** | Autor i rewizja, w tym konflikt, jeśli ktoś wcześniej zmodyfikował notatkę |
| Przekształcić sugestię w automatyzację | **Flows → Open in flow editor** | Oryginalna przestrzeń robocza, edytowalny graf, przykładowe zdarzenie i proponowane dostarczenia |

Prowadzący może przeglądać katalogi podłączonych modeli i poprosić kontroler o włączenie wykwalifikowanego specjalisty. Wybór modelu respektuje limity dostawców i cen w pokoju. Sama nazwa modelu ogłaszana przez konektor nie daje żadnych informacji o jego koszcie ani możliwościach. Gdy przydzieleni wykonawcy zakończą pracę, ich wyniki stają się dostępne dla prowadzącego w celu syntezy w jego oryginalnej konwersacji z dostawcą.

Członkowie zespołu mogą czytać jawnie udostępnione tury i notatki. Lokalne subskrypcje, konwersacje z dostawcami oraz sesja operatora pozostają prywatne. Aby przekazać propozycję innemu administratorowi, wybierz **Submit for administrator review** w pokoju i skopiuj link do przeglądu. Otwiera on udostępniony graf w przestrzeni roboczej projektu. Administrator może przejrzeć jego parametry oraz przykładowe efekty przed aktywacją. [Zbuduj przepływ monitorowania przestrzeni dyskowej](./flows.md)

### CLI lokalnego konektora, polityka wyboru modeli i własne adaptery {#studio-cli-and-model-policy}

Sprawdź zainstalowane narzędzia CLI dostawców i podłącz lokalny adapter subskrypcyjny z
hosta kontrolera:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Limity współbieżności i rozmiaru danych:** `--jobs` akceptuje `1–8` współbieżnych tur
  (domyślnie `1` aktywna, `16` w kolejce). Pojedyncze wiadomości oraz dołączone fragmenty
  tekstu są ograniczone do `32 KiB`. Przerwane tury udostępniają jawne akcje kontrolne:
  **Stop turn**, **Retry same request** oraz **Withdraw request**.
- **Role i polityka wyboru modeli:** każde przydzielenie zadania w Studio
  deklaruje jedną rolę — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) lub `operator` (`general`/`reasoning`).
  Określają one oczekiwany rezultat (`analysis`, `patch`, `review`,
  `runbook`) i nigdy nie zastępują systemu RBAC w Omnitronie. Współdzielone, bezpieczne dla przeglądarki funkcje pomocnicze
  eksportowane z `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  wymagają jawnego progu `maxPrice` lub `maxCostTier` przy automatycznym
  wyborze, rozstrzygają remisy według identyfikatora modelu w kolejności punktów kodowych, zachowują brakujące liczniki tokenów
  lub opłat jako `null` (nigdy `0`) i odmawiają cichego przełączenia awaryjnego przy ponowieniu próby.
- **Własne adaptery dostawców:** lokalny proces administratora łączy się przez
  `UnixSocketTransport`, ogłasza do `32` katalogów na konto pod
  identyfikatorem dostawcy z przestrzenią nazw (takim jak `example.org/research`) i wykonuje pętlę
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` na `OmnitronStudio`, udostępniając narzędzia o zasięgu tury przez
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Wypróbuj Agent Studio {#try-agent-studio}

1. Otwórz **Workspace → Agent Studio** jako operator lub administrator. Wybierz Codex lub Antigravity. W sekcji **Connection details** skopiuj polecenie połączenia i uruchom je na hoście demona jako użytkownik systemu operacyjnego będący właścicielem subskrypcji. Pozostaw ten proces uruchomiony.
2. Wybierz **Plan a project** w przestrzeni roboczej systemu. Opisz pracę oraz jeden rezultat, który możesz zaobserwować. Na przykład: „Zapisuj wynik lokalnego sprawdzenia, abym mógł go jutro przejrzeć”. Analityk zapyta o brakujące szczegóły, takie jak to, czy sprawdzenie ma się uruchamiać na żądanie, czy wymaga stale działającej usługi.
3. Otwórz **Review project starter**, gdy rekomendacja będzie gotowa. Formularz pokazuje docelową przestrzeń roboczą, dokładne zależności, polecenia, efekty i pliki źródłowe. Możesz zmienić dowolny wybór. Serwer generuje nowy przegląd po każdej zmianie planu.
4. Administrator może wybrać **Create project**, aby zapisać i zarejestrować przejrzane pliki. Wygenerowany plik README zawiera polecenia instalacji i pierwszego uruchomienia. Ten sam formularz jest dostępny bezpośrednio w **Projects**.

Dla istniejącego, zarejestrowanego projektu wybierz jego przestrzeń roboczą i otwórz tam konwersację. Konektor wykrywa modele z zainstalowanego CLI dostawcy. Wybierz model jawnie lub podaj kwalifikowaną politykę automatycznego kierowania według zadania i budżetu. Każda zakończona tura rejestruje liczbę tokenów zgłoszoną przez dostawcę. Prywatny, tymczasowy katalog roboczy oddziela konwersację od plików projektu. **Attach text** dodaje zaznaczony tekst do edytowalnego promptu. Dostawca otrzymuje przesłany tekst przez konto subskrybenta.

[Wybór Xec, Kysera i usługi](./projects.md#choose-a-project) wyjaśnia dokładnie, co uruchamia każdy szablon startowy.

## Wysyłanie przepływu do innego kontrolera w celu przeglądu {#peer-flow-review}

Omnitron 0.4.15 zawiera ten przepływ pracy. Oba kontrolery muszą udostępniać **Flows**, a kontroler wysyłający musi mieć zarejestrowany kontroler odbierający oraz zatwierdzony jego klucz hosta SSH.

Transfer akceptuje zapisane grafy o rozmiarze do 64 KiB zawierające węzły **Manual input** oraz **Local notification**. Udostępnia nazwę przepływu, węzły, treść powiadomienia oraz połączenia. Wiadomości Studio, pamięć i poświadczenia dostawców pozostają na kontrolerze źródłowym. W przypadku prywatnej propozycji ze Studio użyj najpierw **Submit for administrator review**, aby lokalny administrator mógł otworzyć zapisaną rewizję.

1. **Administrator wysyłający.** Otwórz zapisany przepływ w jego projekcie i wybierz **Share with a controller**. Wybierz węzeł odbierający, przejrzyj graf, a następnie wybierz **Prepare public offer**. Przekaż publiczną ofertę administratorowi odbierającemu przez ustalony kanał komunikacji.
2. **Administrator odbierający.** Otwórz **Flows** w projekcie o tej samej nazwie i wybierz ten sam stos, jeśli źródło z niego korzysta. Wybierz **Receive a flow**, wklej ofertę oraz zweryfikuj z nadawcą identyfikator transferu, rejestrację źródłową i skrót grafu. Wybierz **Issue invitation** i odeślij publiczne zaproszenie. Jest ono ważne przez dziesięć minut i może zostać wycofane za pomocą **Revoke invitation** do momentu nadejścia szkicu.
3. **Administrator wysyłający.** Wklej zaproszenie, zweryfikuj rejestrację odbierającą i wybierz **Send reviewed graph**. Nadawca weryfikuje instalację wystawiającą na uwierzytelnionym połączeniu Netron przed wysłaniem zaszyfrowanego grafu. Każda ze stron sprawdza własną rejestrację projektu.
4. **Administrator odbierający.** Użyj oryginalnej oferty z opcją **Check incoming transfer**, a następnie **Open received draft**. Miejsce docelowe zapisuje razem jeden nieaktywny szkic oraz jego potwierdzenie odbioru. Obejrzyj podgląd grafu i osobno zatwierdź aktywację w lokalnej sesji. Każdy kontroler może teraz niezależnie edytować i obsługiwać własną kopię.

Jeśli odpowiedź zostanie utracona, otwórz ponownie oryginalny zapisany przepływ, wybierz ten sam węzeł, wklej oryginalne zaproszenie i wybierz **Check receipt**. Po zaakceptowaniu transfer zwraca swój pierwszy docelowy identyfikator szkicu i rewizję niezależnie od restartów, wygaśnięcia zaproszenia oraz późniejszych edycji. Jeśli dostarczenie jest nadal niepotwierdzone, zachowaj oryginalne zaproszenie do kolejnego sprawdzenia. Wycofane lub wygasłe nieużyte zaproszenie wymaga nowej oferty.

## Przepływy pracy i ich obecne ograniczenia {#the-everyday-experience}

| Przepływ pracy | Dostępne w 0.4.15 | Co nadal wymaga implementacji |
| --- | --- | --- |
| Rozpoczęcie projektu | Omówienie wymagań, przejrzenie plików i zależności szablonu startowego oraz zatwierdzenie utworzenia w Projects | Edycje agenta w odizolowanym checkoucie z niezależną akceptacją |
| Zmiana istniejącego projektu | Otwarcie jego pokoju Studio, dołączenie zaznaczonego tekstu, przydzielenie recenzenta i zapisanie wyniku | Zastosowanie proponowanej przez agenta łatki w drzewie roboczym |
| Automatyzacja operacji | Narysowanie grafu, podgląd próbki, przegląd rewizji i śledzenie potwierdzeń dostarczenia | Edycja i aktywacja grafu innego kontrolera z tego samego edytora |
| Obserwacja siatki (mesh) | Wybranie zarejestrowanego węzła i punktu montowania, obserwacja wolnego miejsca oraz sprawdzanie luk po ponownym połączeniu | Odtwarzanie próbek, które nigdy nie dotarły do kontrolera monitorującego |
| Praca z telefonu | Korzystanie z responsywnej Console do śledzenia zadań i przeglądania propozycji | Natywne klienty mobilne oraz operacje na urządzeniach za zgodą użytkownika |

## Podstawy i pozostałe prace {#implementation-baseline}

Zweryfikowano względem [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
oraz [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
16 listopada 2026 r. Tabela opisuje tę historyczną implementację. Powyższe przewodniki opisują wydane później pokoje zespołowe, MCP o zakresie tury oraz trwałą skrzynkę odbiorczą przepływów.

| Istniejąca implementacja | Ponowne wykorzystanie | Luka przed wdrożeniem tego projektu |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) i Xec Pipeline | Walidacja grafu, wykonywanie, anulowanie, sprawdzanie rewizji i rekordy uruchomień | Tylko ręczne wyzwalacze; restart oznacza niedokończoną pracę jako przerwaną; nie jest trwałym silnikiem dowolnych przepływów pracy |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Przekazywanie danych, kolejność zależności i posiadane zakresy poleceń | Stan zadań jest utrzymywany w pamięci; wywołania zwrotne JavaScript nie są automatycznie odtwarzalne |
| Operacje wydań i kopii zapasowych Omnitron | Plany o określonym zakresie, tożsamości artefaktów, wybrane dzienniki operacji i uzgadnianie | Brak uniwersalnego kontraktu exactly-once dla dowolnych efektów zewnętrznych |
| Netron, Titan i Access | Prymitywy komunikacji, cyklu życia, podmiotów i polityk | Delegacja agenta o zakresie uruchomienia oraz egzekwowanie na każdej granicy narzędzia |
| [Mostek MCP](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Istniejące lokalne narzędzia operatora | Cykl życia protokołu, walidacja, anulowanie i ograniczona współbieżność wymagają kwalifikacji przed użyciem jako ograniczony broker agentów |
| Prism i Lumen | Współdzielony interfejs użytkownika, interaktywna dokumentacja, lokalne wyszukiwanie i statyczna publikacja | Natywne renderery mobilne oraz wizualne tworzenie dodatkowych operacji przepływu pracy |

Mostek MCP w tamtej rewizji rozgłasza stały starszy protokół i wersję,
samodzielnie wysyła powiadomienie o inicjalizacji i ignoruje powiadomienia o anulowaniu.
Istniejący lokalny dostęp operatora nie może być reprezentowany jako odizolowana
tożsamość agenta w piaskownicy. [Projekt bezpieczeństwa agentów](./agents.md) pozostaje źródłem
autorytatywnym w zakresie delegacji i izolacji; niniejszy dokument dodaje semantykę
tworzenia, federacji i przepływów pracy bez definiowania drugiego systemu uprawnień.

## Referencje w zakresie koordynacji i automatyzacji {#reference-systems}

| Referencja | Przydatna inspiracja projektowa | Decyzja w Omnitron |
| --- | --- | --- |
| [Architektura T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Przestrzenie robocze zarządzane przez serwer, współdzielony stan klienta, transakcyjna obsługa intencji i efektów | Zachować te granice; użyć Netron/Titan i istniejącego modelu operacji |
| [Środowisko uruchomieniowe połączeń T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Jeden cykl życia połączenia na środowisko; oddzielenie kondycji transportu od świeżości danych | Umieścić współdzieloną synchronizację w warstwie klienta Netron, a nie w poszczególnych widokach |
| [Impeccable](https://impeccable.style/docs/) | Kontekst produktu, kontekst systemu projektowego, ukierunkowana krytyka i deterministyczne kontrole projektu | Wbudowane wersjonowane wytyczne jakościowe oraz niezależne kontrole; subiektywna krytyka pozostaje oznaczona jako ocena |
| [Zespoły Claude Code](https://code.claude.com/docs/en/agent-teams) | Jeden lider, nazwani członkowie zespołu, lista zadań i adresowane wiadomości | Każdy uczestnik pokoju może korzystać z innego lokalnego adaptera i konwersacji u dostawcy |
| [Orkiestracja agentów OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Menedżer może zachować odpowiedzialność podczas pracy specjalistów | Zbierać wyniki grupy przypisań w jedną wiadomość zwrotną dla tego samego lidera |
| [Zespoły selektora AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) i [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Wybór ról i jawne zakończenie | Powiązać uczestnictwo ze zweryfikowanymi katalogami i ograniczyć pracę podrzędną na jedno żądanie operatora |
| [Koncepcje Node-RED](https://nodered.org/docs/user-guide/concepts) | Przepływy sterowane komunikatami, wielokrotnego użytku podprzepływy i zrozumiała kompozycja | Typowane porty oraz jawna polityka trwałości, przeciwciśnienia i efektów |
| [Tryb kolejki n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Oddzielne przyjmowanie żądań, kolejkowana praca i workery | Ograniczone kolejki projektowe i jawne przyjmowanie; wykonanie pozostaje w Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Jawne kroki agenta, stan przepływu i decyzje człowieka | Kroki agenta używają tego samego kontraktu zadania i weryfikatora co inne punkty wejścia |
| [Wykonanie Temporal](https://docs.temporal.io/workflow-execution) i [akcje Restate](https://docs.restate.dev/foundations/actions) | Trwałe przejścia stanów i zapisywane wyniki zewnętrzne | Przyjąć jawną semantykę trwałości bez cichego dodawania kolejnej usługi wykonawczej |

T3 Code ma rzeczywiste [klienty mobilne Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
oraz [powłokę desktopową Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Jego [analityka produktu](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
oraz [granica systemu plików konta serwera](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
nie są tutaj domyślnie proponowane. Przestrzeń robocza agenta w Omnitron musi być
odizolowana od konta kontrolera oraz innych projektów. Ten projekt nie wymaga
żadnej zewnętrznej usługi analitycznej dostawcy.

Są to studia referencyjne, a nie zależności wybrane do kopiowania. T3 Code jest
objęty [licencją MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Licencja Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
oraz noty projektu Impeccable mają zastosowanie do ponownie wykorzystanych materiałów. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
i [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) mają
granice licencyjne różniące się w zależności od komponentu. Każde ponowne użycie kodu wymaga
przeglądu licencji konkretnego pliku oraz zachowania odpowiednich not.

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
| Netron | Typowany transport, uwierzytelnione żądania, subskrypcje i przeciwciśnienie; zewnętrzne protokoły są adaptowane na brzegu |
| Titan i Access | Cykl życia usług, propagacja podmiotów i współdzielona ewaluacja polityk |
| Xec Core/Ops | Zakresy wykonania, anulowanie, cele, walidacja grafu oraz wielokrotnego użytku prymitywy wykonywania przepływów pracy |
| Omnitron | Projekty, rozmieszczenie, przyjmowanie zadań, trwała orkiestracja, potwierdzenia operacji oraz uzgadnianie specyficzne dla domeny |
| Prism | Spójne kontrolki środowiska roboczego, edycja grafu, powierzchnie przeglądu, dostępność i współdzielone tokeny projektowe |
| Lumen | Wersjonowana dokumentacja dla ludzi i agentów, przykłady oraz wytyczne inżynieryjne |
| Kysera/Titan Database | Repozytoria transakcyjne i ewolucja schematu; brak drugiej warstwy trwałości tworzonej ad hoc |

Deterministyczne operacje na grafach i przenośną semantykę zadań należy utrzymywać w Xec.
Omnitron dostarcza temu silnikowi trwałość oraz adaptery podmiotów i zasobów.
Nie należy implementować jednego harmonogramu ponawiania dla kanwy, drugiego dla agentów,
a trzeciego dla CLI. Nie należy interpretować dowolnego skryptu Xec jako bezpiecznie
odtwarzalnego przepływu pracy: jest to jawna aktywność z zadeklarowanymi efektami.

## Zadanie, uruchomienie, próba i efekt {#task-run-attempt-and-effect}

**Zadanie** jest właścicielem pożądanego rezultatu i kontraktu akceptacji. **Uruchomienie** przypina
jeden plan, migawkę źródeł, politykę i budżet. **Próba** to pojedyncze wykonanie
kroku. **Efekt** identyfikuje jedną zamierzoną zmianę zewnętrzną pomiędzy ponownymi próbami.
Konwersacja u dostawcy jest powiązana z uruchomieniem; nie stanowi ona autorytatywnego
stanu uruchomienia.

Deduplikację poleceń, sprawdzenia oczekiwanej rewizji, przejście stanu oraz
intencję w skrzynce nadawczej (outbox) należy utrwalać w jednej transakcji. Worker przejmuje element
ze skrzynki nadawczej w ramach dzierżawy i generacji odgradzającej (fencing generation). Zduplikowane polecenie o tym samym
zakresie aktora i skrócie ładunku zwraca oryginalne potwierdzenie; to samo ID z innym
ładunkiem jest odrzucane. Wewnątrz tej transakcji nigdy nie należy wykonywać zewnętrznego I/O.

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

Żądanie anulowania nie oznacza zakończenia anulowania. Kompensacja jest nową,
autoryzowaną operacją z własnym wynikiem; nie wymazuje ona pierwotnej
historii. Przywrócenie kodu źródłowego nie cofa wiadomości e-mail, płatności ani
migracji bazy danych. Odzyskiwanie musi sprawdzić potwierdzenie odbiorcy przed ponownym
wykonaniem niepotwierdzonego efektu. Bez obsługi idempotentności lub uzgadniania należy zatrzymać
wykonanie i poczekać na decyzję, zamiast obiecywać wykonanie exactly-once.

## Trwałe rekordy i granice protokołu {#durable-records}

Poniżej przedstawiono proponowane rekordy semantyczne, które nie są jeszcze eksportowanymi typami SDK.
Schematy czasu wykonania należy zdefiniować raz i wyprowadzać z nich obiekty DTO w TypeScript,
formularze CLI, formularze Console oraz adaptery zewnętrznych protokołów.

| Rekord | Wymagana tożsamość i powiązania |
| --- | --- |
| Kontrakt zadania | ID zadania, odpowiedzialny podmiot, rewizja wymagań, rewizja akceptacji, przestrzeń robocza i polityka danych |
| Plan uruchomienia | ID uruchomienia, rewizja zadania, skróty źródeł/artefaktów, typowane kroki, cele, rewizja polityki i rezerwacja budżetu |
| Uprawnienie (Grant) | Wystawca, podmiot, odbiorcy (audience), delegacja nadrzędna, dozwolone operacje/zasoby, wygaśnięcie i generacja unieważnienia |
| Decyzja | Skrót planu, aktor, decyzja, wygaśnięcie, jednorazowy nonce oraz wymagany podział obowiązków |
| Intencja efektu | ID uruchomienia/kroku/próby, stabilne ID efektu, odbiorca, skrót danych wejściowych i klasa odtwarzania |
| Potwierdzenie (Receipt) | ID efektu, tożsamość odbiorcy, generacja autorytetu, zaobserwowany wynik i referencje do dowodów |
| Zdarzenie | ID strumienia, uporządkowana sekwencja, wersja schematu, ID przyczynowości/korelacji i ograniczona referencja do ładunku |
| Dowód | ID kryterium, tożsamość/wersja weryfikatora, skróty artefaktu/środowiska, wynik, kompletność i referencje do zachowanych artefaktów |

Potwierdzenie nie może dowodzić więcej, niż zaobserwował jego odbiorca. Należy stosować rozróżnialne
wyniki dla stanów: przyjęto, rozpoczęto, zakończono sukcesem, zakończono niepowodzeniem,
anulowano oraz niepotwierdzono. Nigdy nie należy sprowadzać przekroczenia czasu oczekiwania ani
utraconej odpowiedzi do porażki bez efektu. Serializowane liczby całkowite, jednostki czasu oraz
brakujące/nieznane pola mają jawne schematy. Należy zachowywać ustrukturyzowane błędy
i ograniczoną diagnostykę bez wysyłania sekretów do klienta.

Początkowy protokół wymaga operacji inspekcji, walidacji, przygotowania, przyjęcia (admit),
obserwacji, anulowania, uzgadniania i kompensacji. Metody tylko do odczytu nie rozpoczynają pracy.
Przygotowanie zwraca dokładne efekty i nierozwiązane wymagania. Przyjęcie atomowo
porównuje przejrzany skrót z bieżącymi odpowiednimi rewizjami. Uzgadnianie
odpytuje istniejącą operację; nie tworzy po cichu kolejnego uruchomienia.

Stan zadań/uruchomień, decyzje, potwierdzenia poleceń oraz oczekujące efekty należy utrwalać
za pośrednictwem istniejącej abstrakcji bazy danych. Dzierżawy zasobów i ograniczenia unikalności
chronią współbieżne przyjmowanie. Duże logi, multimedia i artefakty należy utrzymywać poza
gorącymi wierszami stanu; zamiast tego należy przechowywać kontrolowane referencje z metadanymi retencji
i dostępu. Rezerwacja budżetu jest transakcyjna w całym drzewie zadań i zwracana po
potwierdzonym zakończeniu, a nie na podstawie szacunku agenta. Należy zarezerwować przepustowość na potrzeby
odzyskiwania i diagnostyki, aby przeciążone workery nie mogły zablokować własnego anulowania.

Subskrypcje wznawiają działanie od sekwencji dla danego strumienia i mają ograniczone bufory.
Gdy historia została skompaktowana, należy zwrócić jawną granicę migawki; klient
nie może łączyć niepełnego odtwarzania z nowszą projekcją. Kopie zapasowe bazy danych,
przywracanie oraz kompaktowanie historii muszą zachowywać aktywne uprawnienia, oczekujące
efekty i deduplikację poleceń przez cały deklarowany horyzont retencji.

## Programy wizualne i kod źródłowy to ten sam artefakt {#visual-programs-and-source}

Używaj jednej, wersjonowanej i walidowanej za pomocą schematu reprezentacji pośredniej dla przenośnego podzbioru przepływów pracy. Zawiera ona stabilne identyfikatory węzłów, typowane porty wejścia/wyjścia, krawędzie zależności, klasę efektów, referencje docelowe, limity czasu, politykę ponowień i kompensacji, wersje artefaktów oraz ograniczone wymagania dotyczące zasobów. Współrzędne na płótnie to metadane prezentacji, a nie znaczenie wykonywalne.

Wygenerowana deklaracja TypeScript tego podzbioru oraz edytor wizualny muszą wykonywać konwersję w obie strony przez tę samą reprezentację bez utraty semantyki. Dowolny kod TypeScript pozostaje przypiętą aktywnością kodową z jawnymi wejściami i wyjściami; nie jest po cichu dekompilowany do edytowalnego grafu. Nieobsługiwane konstrukcje są oznaczane jako takie i nigdy nie są przybliżane.

Początkowe węzły to: wejście, typowana transformacja, rozgałęzienie, ograniczona mapa równoległa, zadanie Xec, operacja Netron, zadanie agenta, weryfikacja, decyzja człowieka, timer i wyjście. Pętle wymagają limitu iteracji lub czasu. Semantyka łączenia rozróżnia wyniki wszystkie, pierwszy pomyślny oraz kworum. Krawędzie błędów i anulowania są jawne. Sekrety wykorzystują referencje rozwiązywane po stronie serwera, a nigdy pola tekstowe na płótnie.

Rewizja przepływu staje się niezmienna po przyjęciu. Edycja tworzy nową rewizję. Aktywne uruchomienia zachowują swoją przypiętą definicję. Aktualizacja lub migracja oczekującego uruchomienia to recenzowana operacja ze sprawdzeniem zgodności schematu stanu. Przyszłe wyzwalacze cron, webhook i zdarzeń wymagają przed wydaniem trwałych kursorów, deduplikacji, polityki pominiętych wywołań, obsługi stref czasowych/DST oraz obsługi przeciążenia.

Edytor zapewnia dostępną z klawiatury listę kroków równoważną płótnu, typowane błędy połączeń, cofanie/ponawianie, czytelne diffy oraz dowody dla każdego kroku. Duże grafy ładują szczegóły na żądanie. Urządzenia mobilne początkowo służą do inspekcji i kontroli uruchomień; mały ekran nie jest zmuszany do odwzorowywania płótna desktopowego.

[Projekt środowiska uruchomieniowego automatyzacji](./workflow-runtime.md) określa semantykę danych i sterowania, kontrakty konektorów, harmonogramowanie, debugowanie oraz porównawcze scenariusze akceptacyjne dla tej współdzielonej reprezentacji.

## Federacja agentów podąża za uprawnieniami człowieka {#agent-federation}

Każde zadanie ma odpowiedzialnego człowieka lub jawnie administrowaną jednostkę serwisową. Agent może utworzyć zadanie potomne wyłącznie w ramach delegowalnego upoważnienia. Zadanie potomne otrzymuje część wspólną bieżących uprawnień rodzica, polityki projektu, dozwolonych miejsc docelowych, zakresu uruchomienia, czasu wygaśnięcia i pozostałego budżetu. Delegacja nie może zwiększać uprawnień, resetować budżetów ani ukrywać pochodzenia.

Każda domena zaufania waliduje własne przyjmowanie zadań. Podpisane komunikaty wiążą nadawcę, odbiorcę, identyfikatory zadania/uruchomienia, skrót ładunku, wartość nonce oraz czas wygaśnięcia. Ogłoszenie możliwości zdalnego węzła opisuje zgodność; nie stanowi ono nadania dostępu. Zarejestrowane węzły przypinają tożsamość i utrzymują ochronę przed atakami powtórzeniowymi. Zachowanie przy unieważnieniu i partycji sieciowej jest jawne: nowe mutacje wymagają bieżących akceptowalnych uprawnień; już przyjęte efekty wymagają ograniczonego odizolowania.

Współbieżność obowiązuje na poziomie przestrzeni roboczej, stosu lub innego zasobu objętego operacją. Niezależne projekty postępują równolegle. Dwaj agenci nie mogą jednocześnie promować kolidujących rewizji tego samego projektu. Blokady należy zamawiać w spójnej kolejności i używać compare-and-set przy zatwierdzaniu; rywalizacja o kolejkę musi być widoczna. Zawieszony projekt nie może wstrzymywać globalnej blokady wydań dla całej floty.

MCP udostępnia narzędzia, [ACP](https://agentclientprotocol.com/get-started/introduction) adaptuje agentów programistycznych, a [A2A](https://a2a-protocol.org/latest/specification/) może zapewniać zewnętrzną interoperacyjność zadań. Kończą się one na adapterze świadomym polityk. Komunikacją wewnętrzną pozostaje Netron. Tokeny dostawców, sesje transportowe oraz możliwości Omnitron są odrębnymi poświadczeniami; żadne z nich nie jest przekazywane w zastępstwie innego.

## Prywatność przypisana do każdej krawędzi {#privacy-on-each-edge}

Kod źródłowy, logi, zrzuty ekranu, kontekst modelu oraz wygenerowane artefakty mają przypisanego właściciela, klasyfikację i dozwolone miejsca docelowe. Ta sama polityka dotyczy wywołań modeli, delegacji agentów, przesyłania artefaktów, podglądów oraz eksportów dla wsparcia technicznego. Pochodne podsumowania zachowują ograniczenia źródła, chyba że autoryzowana operacja redakcji lub odtajnienia ustanowi nową dozwoloną formę.

Lokalne modele oraz inferencja hostowana prywatnie są celami pierwszej klasy. Model chmurowy to świadomy wybór ruchu wychodzącego, wyświetlający dostawcę, punkt końcowy oraz zakres treści. Awaria modelu lokalnego nigdy po cichu nie eksportuje jego zadania do dostawcy chmurowego. Wyjście modelu jest traktowane jako niezaufane, nawet gdy inferencja odbywa się lokalnie.

Workery agentów otrzymują ograniczoną przestrzeń roboczą i pośredniczone narzędzia, a nie gniazdo Unix demona, gniazdo Docker, katalog domowy hosta czy odziedziczony magazyn poświadczeń. Nieograniczony dostęp do powłoki na koncie kontrolera obchodzi logiczne uprawnienia projektu. W rzeczywistym środowisku workera należy zablokować montowania hosta i niezadeklarowany ruch wychodzący; należy testować ścieżki ucieczki przez dowiązania symboliczne, procesy potomne i sieć. Obsługa izolacji na poziomie systemu operacyjnego i kontenerów musi być raportowana osobno dla każdej platformy.

## Web, desktop i urządzenia mobilne {#clients-and-devices}

Współdziel schematy protokołów, synchronizację, znormalizowany stan domeny, identyfikatory poleceń oraz semantykę błędów. Zapewnij każdemu środowisku jednego właściciela połączenia z ograniczonymi ponowieniami oraz odzyskiwaniem przez odtwarzanie/migawki. Klienci wyświetlają kondycję połączenia i świeżość danych osobno. Przełączanie środowisk nigdy nie przełącza się po cichu na inny węzeł w trybie awaryjnym.

Wersje web i desktop używają Prism/MUI. Natywny renderer mobilny musi współdzielić tokeny oraz kontrakty interakcji Prism, korzystając jednocześnie z natywnych kontrolek platformy; komponenty DOM z MUI nie są komponentami React Native. Przed utworzeniem osobnego renderera wyodrębnij współdzielone zachowanie. Wybór powłoki desktopowej oceniaj na podstawie zmierzonych wymagań dotyczących uruchamiania, pamięci, aktualizacji i piaskownicy, a nie dla spójności marki.

Uruchomienia po stronie serwera przetrwają zamknięcie lub uśpienie klienta. Klienci w trybie offline mogą odczytywać oznaczone dane z pamięci podręcznej i edytować szkice. Polecenia destrukcyjne nie są po cichu kolejkowane do późniejszego wykonania. Zatwierdzenie z poziomu telefonu ponownie waliduje na serwerze dokładny skrót planu, docelową rewizję, uprawnienia wywołującego oraz czas wygaśnięcia.

Powiadomienia zawierają nieprzezroczystą referencję zdarzenia, a nie kod źródłowy czy sekrety. Natywne powiadomienia push przez APNs/FCM wprowadzają usługi platformy i ekspozycję metadanych; należy uczynić je opcjonalnymi i opisać tę granicę. Wdrożenia prywatne mogą korzystać z subskrypcji na pierwszym planie lub jawnie skonfigurowanej prywatnej ścieżki powiadomień.

**Zarządzanie urządzeniem mobilnym** różni się od **korzystania z klienta mobilnego**. Rejestracja oraz manifest możliwości urządzenia definiują dozwolone operacje. Szanuj uprawnienia systemu operacyjnego i zgodę użytkownika; interfejsy API iOS, Androida, systemów desktopowych oraz urządzeń zarządzanych nie oferują identycznej kontroli. Nieobsługiwane operacje urządzenia pozostają niedostępne.

## Szybkość dzięki ponownemu wykorzystaniu dowodów {#speed-through-evidence-reuse}

Dowody kwalifikacji nadają się do ponownego użycia wyłącznie dla dokładnego artefaktu, domknięcia zależności, wersji weryfikatora oraz odpowiedniego środowiska wykonawczego, które zostały przetestowane. Przechowuj te tożsamości wraz z wynikiem i unieważniaj jedynie naruszony podgraf zależności. Modyfikowalne drzewo robocze nigdy nie jest wymienne z zapieczętowanym artefaktem. Sprawdzenia bieżących uprawnień celu, wybranego wydania oraz efektów nieodwracalnych pozostają świeże w momencie przyjęcia.

Buduj raz; przesyłaj artefakty adresowane treścią; ponownie wykorzystuj zweryfikowane zainstalowane domknięcia; unikaj powtarzanych skanów i kopiowania zależności. Planuj prace kopii zapasowych na podstawie faktycznej mutacji danych i wymaganego punktu odzyskiwania. Zachowuj ich politykę świeżości i spójności; nie wyłączaj kopii zapasowych w celu osiągnięcia celu opóźnienia. Przygotuj kandydata przed jakąkolwiek przerwą w działaniu usługi.

Proponowany profil benchmarku: jeden lokalny kontroler, dziesięć niezależnych projektów, 100 oczekujących uruchomień, dziesięciu aktywnych workerów, 10 000 zachowanych rekordów operacji, lokalny dysk SSD oraz osobno mierzone ścieżki LAN/WAN. Początkowe cele, a nie obecne deklaracje:

| Pomiar | Cel akceptacyjny |
| --- | --- |
| Lokalne zbuforowane `--help` / `--version` | p95 poniżej 100 ms; brak skanowania kontrolera lub drzewa pakietów |
| Przyjęcie przygotowanej lokalnej operacji | p95 poniżej 250 ms, z wyłączeniem jawnie wymaganego udziału człowieka |
| Reakcja UI na lokalne dane wejściowe | p95 poniżej 100 ms; przetwarzanie strumienia nie może blokować interakcji |
| Ponowne połączenie i ustalenie świeżości w LAN | p95 poniżej 2 s przy ograniczonych rozmiarach migawek |
| Zakłócenia między niezależnymi projektami | Zablokowane uruchomienie nie wprowadza globalnej serializacji do niepowiązanego przyjmowania zadań |
| Kwalifikowane małe wydanie, od zainstalowanego kandydata do akceptacji węzła | Cel 1–5 minut, z osobnymi czasami kopii zapasowej, transferu i restartu |

Raportuj pomiary na zimno i na ciepło, rozmiary ładunków, sprzęt, błędy oraz przekroczenia czasu. Nie wykluczaj nieudanych uruchomień ani nie przenoś prac wstępnych poza mierzoną ścieżkę w celu sztucznego wykazania poprawy.

## Reguły awarii i zgodności {#failure-and-compatibility}

| Sytuacja | Wymagane zachowanie |
| --- | --- |
| Worker znika przed przejęciem zadania | Inny uprawniony worker może przejąć niezmienioną intencję |
| Worker znika po rozesłaniu zadania | Odizoluj jego dzierżawę; uzgodnij stabilne ID efektu przed ponownym rozesłaniem |
| Kontroler nie może zatwierdzić przyjęcia | Z tego niezatwierdzonego żądania nie może rozpocząć się żaden efekt |
| Baza danych staje się niedostępna podczas pracy | Nie przyjmuj nowych mutacji; zachowaj zaobserwowane wyniki do uzgodnienia bez fabrykowania sukcesu |
| Węzeł zostaje odizolowany przez partycję sieciową | Ogranicz już przyjęte prace; nie przenoś tego samego nieidempotentnego efektu na inny węzeł bez odizolowania pierwotnego odbiorcy |
| Klient lub model rozłącza się | Praca będąca własnością serwera oraz jej budżet kontynuują zgodnie z polityką; ponowne połączenie transportu nie tworzy nowego zadania |
| Dwie rewizje rywalizują o przestrzeń roboczą | Zatwierdź jedną rewizję przez compare-and-set; druga otrzymuje konflikt z wymogiem nowej recenzji |
| Zmienia się środowisko uruchomieniowe lub schemat | Sprawdź obsługiwane kontrakty i migracje przed aktywacją; zachowaj zgodne artefakty odzyskiwania |
| Wyrocznia zmienia się w trakcie uruchomienia | Zachowaj przypięte kryteria uruchomienia; nowa polityka akceptacji wymaga jawnej nowej ewaluacji |
| Wywołania zwrotnego nie można bezpiecznie wznowić | Oznacz jego efekt jako niepotwierdzony lub przerwany i użyj zadeklarowanego uzgodnienia; nie odtwarzaj ponownie dowolnego kodu |

Bramki wstrzykiwania błędów muszą obejmować każdą granicę między trwałą intencją, rozesłaniem, efektem zewnętrznym a zatwierdzeniem potwierdzenia. Uruchamiaj je na rzeczywistym odbiorniku i workerze, w tym dla opóźnionych lub zmienionych w kolejności odpowiedzi oraz duplikatów komunikatów. Testy izolacji między projektami, anulowania, unieważnienia oraz budżetów muszą być również uruchamiane w warunkach współbieżności. Przejście wyłącznie na mockach nie jest wystarczające.

## Kolejność implementacji i bramki wydań {#implementation-order}

1. **Wspólny fundament operacji:** kwalifikacja cyklu życia MCP i ograniczonej tożsamości,
   centralizacja schematów i potwierdzeń, dodanie trwałego uzgadniania efektów oraz
   ograniczonego harmonogramowania. Testy wstrzykiwania błędów poprzedzają dostęp zapisu dla agentów.
2. **Studio projektowe:** inspekcja istniejących projektów i jeden szablon nowego projektu;
   adapter modelu lokalnego/prywatnego; izolowana edycja, podgląd i niezależna akceptacja.
   Użyj [zestawu weryfikacyjnego](./agent-harness.md) jako kontraktu wykonania.
3. **Automatyzacja wizualna:** udostępnienie tego samego przenośnego grafu Xec przez Prism;
   CLI i płótno generują identyczne kanoniczne rewizje i wyniki.
4. **Federacja:** dodanie testów przyjmowania po stronie odbiorcy, rezerwacji budżetu,
   unieważniania oraz ponownego łączenia między niezależnymi węzłami Omnitron. Brak nieograniczonego agenta zdalnego.
5. **Klienci:** najpierw współdzielony stan web/desktop, następnie natywna mobilna inspekcja,
   decyzje i powiadomienia; sterowanie urządzeniem dostarczane jest osobno dla każdej zwalidowanej możliwości.

Każdy etap dostarcza kompletną ścieżkę pionową z diagnostyką i odzyskiwaniem. Nie publikuj niekompletnych przycisków ani nie ukrywaj brakującego kontraktu serwera za sprawdzeniem wyłącznie po stronie klienta. Istniejące operacje aplikacji pozostają dostępne podczas rozwijania tych możliwości.

## Pomysły do udowodnienia, nie slogany do wdrożenia {#ideas-to-prove}

- **Przegląd według konsekwencji:** pokaż zasoby objęte zmianą, miejsca docelowe danych,
  przestoje oraz nieodwracalne skutki przed wprowadzeniem proponowanej zmiany. Porównaj ten
  model z rzeczywistym potwierdzeniem operacji po jej wykonaniu.
- **Selektywna ponowna weryfikacja:** utrzymuj graf zależności od wymagań
  do artefaktów i dowodów, tak aby zmieniony niezmiennik unieważniał dokładnie te
  dowody, które od niego zależały. Przetestuj mechanizm unieważniania za pomocą celowo pominiętych krawędzi.
- **Przenośne dowody z prywatną zawartością:** inny węzeł może zweryfikować tożsamość
  artefaktu i pochodzenie akceptacji bez otrzymywania surowego kodu źródłowego ani logów.
  Dostęp do treści dowodu wymaga osobnego uprawnienia; podpisy potwierdzają pochodzenie,
  a nie prawdziwość twierdzenia złośliwego weryfikatora.
- **Autonomia wypracowana w określonych granicach:** powtarzająca się pomyślna ewaluacja może
  zarekomendować węższy, wstępnie zatwierdzony scenariusz działania. Nigdy nie nadaje ona samodzielnie nowych uprawnień,
  nie zmienia wyroczni ani nie zwiększa budżetu.

Są to proponowane połączenia sprawdzonych technik. Ich wartość musi być
mierzona w odniesieniu do prostszej implementacji; nowatorskość i uniwersalna przewaga
nie są zakładane z góry.
