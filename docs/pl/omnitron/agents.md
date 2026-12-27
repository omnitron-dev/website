---
id: "pl/omnitron/agents"
slug: "/pl/docs/omnitron/agents"
title: "Agenci i operacje delegowane"
description: "Architektura i kryteria akceptacji dla adapterów dostawców, delegowanego RBAC, dowodów z monitoringu oraz kontrolowanej automatyzacji."
locale: "pl"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agenci i operacje delegowane {#agents-and-delegated-operations}

[Przewodnik po Agent Studio](./studio.md#try-agent-studio) omawia adaptery subskrypcyjne Codex oraz Antigravity w wersji Omnitron 0.4.15. Rola Studio określa rezultat pracy oczekiwany z konwersacji. Uprawnienia infrastrukturalne nadal należą do uwierzytelnionego operatora i są sprawdzane w momencie zgłoszenia żądania operacji.

Ten projekt specyfikuje delegowane tożsamości infrastrukturalne, izolowane workery, edycję ról niestandardowych oraz zakresowe nadania zatwierdzeń. Możliwości te mają osobne kryteria implementacji i akceptacji.

Zacznij od [obecnego modelu dostępu](./access.md), [automatyzacji Xec](./automation.md) oraz [interfejsów monitoringu](./observability.md). Integracja z dostawcą powinna pozostać opcjonalna: instalacja Omnitron nie może wymagać SDK agenta, konta dostawcy ani usługi inferencyjnej.

[Projekt tworzenia i automatyzacji](./studio.md) łączy te kontrakty uprawnień z tworzeniem projektów, wizualnymi przepływami pracy, federacją i klientami mobilnymi.
[Środowisko weryfikacyjne](./agent-harness.md) specyfikuje chronioną akceptację, naprawę niezależną od modelu oraz ukończenie oparte na dowodach.

## Granice i własność {#boundaries-and-ownership}

| Warstwa | Odpowiedzialność |
| --- | --- |
| `@omnitron-dev/access` | Reużywalne role, uprawnienia i ewaluacja polityk |
| Titan | Propagacja podmiotów (principals), autoryzacja transportu, cykl życia, metryki, diagnostyka i prymitywy dostarczania powiadomień |
| Omnitron | Tożsamość zasobów infrastruktury, delegacja, zatwierdzenia, audyt, budżety zapytań i operacyjne przepływy pracy |
| Xec | Wykonywanie lokalne/zdalne, skrypty, planowanie grafowe, strumieniowanie i anulowanie |
| Adapter dostawcy | Specyficzne dla dostawcy uwierzytelnianie, sesje, zdarzenia modelu, przerwania i zużycie |
| Aplikacja | Własna polityka domenowa i operacje biznesowe |

Nie dodawaj kolejnej hierarchii ról do wtyczki agenta. Podmioty ludzkie, usługowe i agentowe współdzielą silnik polityk, zachowując jednocześnie odrębne typy tożsamości. Logowanie u dostawcy uwierzytelnia sesję modelu; nie nadaje ono uprawnień infrastrukturalnych.

## Dostawca Codex {#codex-provider}

OpenAI udostępnia zarówno [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk), jak i [Codex app-server](https://learn.chatgpt.com/docs/app-server). SDK pasuje do programowego wykonywania wątków. App-server jest docelowym adapterem dla interaktywnej integracji z Console wymagającej strumieniowych sesji, przerwań i zdarzeń zatwierdzania. Generuj i przypinaj jego typy protokołu do przetestowanej wersji dostawcy; nie wiąż głównych obiektów DTO w Omnitron z eksperymentalnymi polami protokołu.

Używaj standardowych narzędzi MCP za pośrednictwem brokera. Traktuj eksperymentalne narzędzia dynamiczne jako opcjonalną możliwość adaptera. Ustawienia zatwierdzania u dostawcy stanowią dodatkowe ograniczenie; nie mogą one nadpisać odmowy w Omnitron.

Preferuj kwalifikujące się połączenie subskrypcyjne ChatGPT, gdy wdrożenie je obsługuje. [Wytyczne Sign in with ChatGPT dla integracji open-source](https://developers.openai.com/siwc/token-sharing-open-source) oraz [wytyczne dla maszyn wirtualnych self-hosted](https://developers.openai.com/siwc/self-hosted-vms) definiują wspierane ścieżki własności i odświeżania tokenów. Zarządzane logowanie ChatGPT w app-server nie jest ogólnym rozwiązaniem uwierzytelniania dla komercyjnego produktu hostowanego. Oceń odpowiednią ścieżkę partnerską przed udostępnieniem logowania subskrypcyjnego w takim wdrożeniu.

Oferuj poświadczenia API jako osobne, jawne połączenie. Nigdy nie przechodź po cichu na płatne użycie API, gdy dostęp subskrypcyjny zawiedzie lub osiągnie limit. Pokazuj tożsamość połączenia, dostępność dostawcy, zużycie i obowiązujący tryb rozliczania bez ujawniania tokenów. Wyświetlaj wyłącznie dane o limitach i zużyciu faktycznie zwracane przez dostawcę. Stosuj się do [ograniczeń wersji preview](https://developers.openai.com/siwc/preview-limitations); nie zakładaj nieograniczonej kompatybilności z API.

Adapter odpowiada za odświeżanie tokenów oraz obsługę ponownego łączenia i wznawiania. Przechowuj poświadczenia w serwerowym sejfie (vault), ograniczaj ich zakres do połączenia i właściciela oraz trzymaj je z dala od pamięci przeglądarki, adresów URL, argumentów procesów, skryptów, telemetrii i eksportowanych paczek diagnostycznych. Rozłączenie musi unieważnić lub usunąć lokalne poświadczenia zgodnie z możliwościami dostawcy i zakończyć powiązane sesje. Ograniczenia unieważniania po stronie dostawcy muszą pozostać widoczne.

## Delegacja w istniejącym systemie ról {#delegation-in-the-existing-role-system}

Podmiot agenta ma niezmienny identyfikator agenta, identyfikator właściciela, identyfikator delegacji i czas wygaśnięcia. Uruchomienie (run) dodaje własny identyfikator uruchomienia oraz nadanie (grant). Nie dziedziczy tożsamości gniazda Unix administratora, tokenu JWT ani `service_role`.

Efektywne uprawnienia stanowią część wspólną:

1. **Bieżących** praw właściciela oraz stanu jego konta/sesji.
2. Powiązań ról ewaluowanych dla podmiotu agenta.
3. Jawnego zakresu delegacji i czasu wygaśnięcia.
4. Węższego zakresu uruchomienia oraz pozostałych budżetów.
5. Polityki organizacji i wszelkich wymaganych zatwierdzeń.

Jawna odmowa zawsze wygrywa. Brakująca polityka, niedostępny magazyn uprawnień, nierozpoznany zasób, wygasłe nadanie lub nieaktualna wersja polityki blokują mutację. Zatwierdzenie spełnia wymóg akceptacji; nigdy nie tworzy uprawnienia nieobecnego w tej części wspólnej.

Ograniczenia zasobów wykorzystują rozwiązywane po stronie serwera identyfikatory projektów, stosów, węzłów i aplikacji, a nie filtr UI czy prefiks ścieżki przekazany przez wywołującego. Żądanie złożone jest odrzucane, jeśli którykolwiek z żądanych zasobów wykracza poza zakres; ciche zwrócenie podzbioru może wprowadzić analizę w błąd. Sprawdzaj uprawnienia ponownie przy przyjęciu żądania oraz przy każdym uprzywilejowanym wywołaniu brokera. Unieważniaj aktywne strumienie i zakolejkowane operacje przy zmianie właściciela, powiązania lub delegacji. Działająca operacja zewnętrzna wymaga udokumentowanej polityki anulowania lub izolacji (containment); unieważnienie nie cofa już zrealizowanych efektów.

### Rodziny uprawnień {#permission-families}

Są to proponowane uprawnienia semantyczne, mapowane centralnie na metody RPC zamiast implementowania ich jako listy dozwolonych (allowlist) specyficznej dla dostawcy:

| Rodzina | Operacje nadawane osobno |
| --- | --- |
| Monitoring | Odczyt metryk, odpytywanie logów, odczyt śladów (traces), odczyt stanu zdrowia, odczyt/subskrypcja alertów |
| Alerty | Potwierdzanie, wyciszanie z czasem wygaśnięcia, rozwiązywanie tam gdzie jest wspierane, edycja reguł, edycja tras dostarczania |
| Automatyzacja | Odczyt definicji, szkicowanie skryptów, zgłaszanie do przeglądu, zatwierdzanie, wykonywanie zatwierdzonej rewizji, anulowanie własnych uruchomień |
| Wdrożenia | Inspekcja, przygotowanie, aktywacja zrecenzowanego wydania, wycofanie (rollback) wskazanego wydania |
| Infrastruktura | Inspekcja zasobów, zmiana ograniczonego zasobu, otwarcie terminala |
| Dostęp | Inspekcja własnych nadań, administrowanie delegacjami, administrowanie rolami |
| Sekrety | Listowanie dozwolonych referencji, rozwiązywanie na potrzeby konkretnej operacji brokera, rotacja |

Odczyt logów nie uprawnia do odczytu wartości z sejfu (vault). Szkicowanie skryptu nie uprawnia do jego wykonania. Otrzymanie alertu nie autoryzuje działań naprawczych. Nie łącz nieograniczonego SSH, dowolnej powłoki ani rozwiązywania sekretów z rolą monitoringu. Traktuj dostęp do powłoki jako pełne uprawnienia systemu operacyjnego docelowej tożsamości, a nie jako wąsko ograniczoną akcję tylko dlatego, że metoda uruchomienia sprawdza rolę.

## Izolacja workera i brokera {#worker-and-broker-isolation}

Uruchamiaj adapter modelu/dostawcy w dedykowanym workerze z ograniczonym systemem plików, limitami CPU/pamięci/czasu działania, kontrolowanym ruchem wychodzącym (egress) oraz krótkotrwałym poświadczeniem brokera. Nie montuj gniazda Unix demona, gniazda Dockera, katalogu SSH hosta, sejfu (vault), poświadczeń produkcyjnej bazy danych ani pełnego katalogu domowego użytkownika. Zwykły proces potomny nie stanowi wystarczającej izolacji.

Wyłącznie broker rozwiązuje poświadczenia infrastrukturalne i wywołuje operacje Omnitron. Waliduje typowane argumenty, zakres zasobów, bieżące uprawnienia, limity (quotas) i zatwierdzenia, a następnie zapisuje skorelowaną intencję audytową przed wykonaniem mutacji. Stosuj piaskownicę OS/kontenerową/VM odpowiednią dla wdrożenia i potwierdzaj skuteczność izolacji w testach integracyjnych. Kontener z gniazdami hosta lub uprzywilejowanymi montowaniami nie jest izolowany.

Zdarzenia dostawcy i wywołania narzędzi przenoszą identyfikatory korelacji sesji dostawcy, uruchomienia agenta oraz operacji. Wymuszaj jednego aktywnego dyspozytora na uruchomienie, ograniczone kolejki i rozmiary zdarzeń oraz obsługę sekwencji odporną na powtórzenia (replay). Ponowne połączenie przywraca stan konwersacji, a nie pozwolenie na ponowne wykonanie zakończonej mutacji. W przypadku niepewnego dostarczenia odpytaj identyfikator operacji przed ponowieniem próby.

## Artefakty przeglądu i zatwierdzenia {#review-artifacts-and-approvals}

Propozycja wykonania to niezmienny artefakt zawierający rewizję/skrót (hash) źródła, identyfikatory celów, rozwiązany profil wykonania, skrót parametrów, dozwolone efekty, limit czasu, maksymalną liczbę prób oraz instrukcje wycofania (rollback), tam gdzie ma to sens. Nie ujawniaj wartości sekretnych parametrów w widoku zatwierdzania.

Powiąż jednorazowe zatwierdzenie z tym artefaktem, zgłaszającym, osobą zatwierdzającą, czasem wygaśnięcia oraz wartością nonce. Zużywaj je atomowo wraz z przyjęciem operacji i zachowuj decyzję w audycie. Edycja kodu, parametrów, celów lub profilu wykonania unieważnia zatwierdzenie. Aktor żądający wykonania nie może zatwierdzić własnego żądania, gdy polityka wymaga rozdziału obowiązków. Odmowa lub niedostępność zapisu audytu blokuje wykonanie efektu.

Console prezentuje zwięzłą propozycję z rozwijanym kodem, celami, uprawnieniami, szacowanym kosztem zapytania/wykonania oraz procedurą odzyskiwania. CLI otrzymuje ten sam artefakt i te same punkty końcowe decyzji. Żadne sprawdzenia wyłącznie po stronie przeglądarki ani interpretacja tekstu od dostawcy nie mogą autoryzować wykonania.

## Monitoring jako dowód {#monitoring-as-evidence}

Analiza agenta powinna przytaczać możliwe do pobrania dowody: zapytanie, zakres zasobów, okno czasowe, tożsamość źródła/kolektora, znaczniki czasu próbek lub zdarzeń, czas zebrania, kompletność wyników oraz identyfikatory korelacji. Odróżniaj wartość zaobserwowaną od wniosku. Zdrowy proces nie dowodzi pomyślnego dostarczenia poczty ani poprawności biznesowej.

Obecne narzędzia MCP `monitoring.snapshot`, `metrics.series` i `alerts.active` ponownie wykorzystują czytniki Titan/Omnitron i jawnie oznaczają niedostępne lub zbyt obszerne źródła. Znaczniki czasu zebrania nie oznaczają świeżości źródła. Zapytania o logi historyczne są ograniczane przed zbudowaniem SQL. Te ulepszenia nie stanowią jeszcze delegowanego dostępu agentów ani pełnej kontroli kosztów zapytań.

Kolejny współdzielony kontrakt zapytań musi ujawniać:

- **Pokrycie:** oczekiwane/zaobserwowane węzły i aplikacje, rozłączone kolektory, ostatnia udana ingestia i znacznik postępu źródła (watermark).
- **Straty:** odrzucone zdarzenia, odrzucone partie, obciążenie kolejek, granice retencji oraz luki po restarcie lub rozłączeniu.
- **Kompletność:** osiągnięty limit, próbkowanie, interwał agregacji, szacowana/znana populacja oraz kursor kontynuacji.
- **Czas:** osobno czas zdarzenia źródłowego, czas odbioru i czas zapytania; rozbieżność zegarów (clock skew) sprawia, że kolejność między węzłami jest niepewna.
- **Pochodzenie:** stabilne referencje do logów/śladów/alertów oraz skróty (hashes) dowodów tam, gdzie są zachowywane, z jasnym czasem wygaśnięcia, jeśli retencja może je usunąć.

Stan nieznany, nieaktualny, próbkowany, obcięty oraz nieobecny to odrębne stany. Nigdy nie zamieniaj nieudanych zapytań na zero błędów lub brak alertów. Próbkowana liczba błędów nie jest dokładną liczebnością populacji; brakująca metryka nie oznacza zera. Podsumowania alertów muszą ujawniać świeżość ewaluacji, a nie tylko ostatni utrwalony stan wyzwolenia.

### Wydajność i skala {#efficiency-and-scale}

Wykorzystuj ponownie abstrakcje przechowywania i zapytań z Titan. Nie buduj drugiej bazy analitycznej w adapterze agenta. Stosuj dozwolone wymiary (allowlist), budżety kardynalności serii metryk, ograniczone partie, mechanizm backpressure oraz retencję i agregacje (rollups) w warstwie będącej ich właścicielem. Nigdy nie używaj surowych adresów URL, danych wejściowych użytkownika, tokenów, identyfikatorów uruchomień ani tekstu źródłowego jako nieograniczonych etykiet metryk.

Przyjmuj zapytania z jawnym zakresem zasobów i czasu, limitami wierszy/bajtów/serii, terminami wykonania (deadlines) oraz możliwością anulowania pracy bazy danych. Dodaj paginację kluczową (keyset pagination) dla głębokiej historii, limity współbieżności i budżety kosztów na podmiot oraz sprawiedliwe planowanie (fair scheduling), aby analiza agenta nie mogła zagłodzić obsługi incydentów. Samo ograniczenie liczby bajtów odpowiedzi nie ogranicza pracy bazy danych. Preferuj liczniki ingestii i ograniczone migawki przy odpytywaniu cyklicznym (polling); pełne zliczenia archiwum są świadomym zapytaniem analitycznym.

Do dostarczania alertów i zdarzeń używaj subskrypcji ze wznawianiem opartym na kursorze i ograniczonych kolejek. Wolni konsumenci otrzymują jawną informację o luce i odzyskują dane poprzez ograniczony odczyt historyczny. Nie uruchamiaj pełnej sondy stanu zdrowia ani pełnego zliczania archiwum przy każdym odświeżeniu panelu. Buforuj dane wyłącznie w ramach efektywnego zakresu i wersji polityki; unieważnianie pamięci podręcznej nie może ujawnić danych innego podmiotu.

## Alerty i powiadomienia {#alerts-and-notifications}

Oddzielaj ewaluację, stan incydentu i dostarczanie powiadomień. Cykl życia alertu obejmuje stany oczekujący (pending), aktywny (firing) i rozwiązany (resolved), wraz ze znacznikami czasu i rewizją reguły. Potwierdzenie (acknowledgement) rejestruje przejęcie odpowiedzialności przez operatora; nie rozwiązuje ono samego źródłowego problemu. Wyciszenie (silence) ma określony zakres, wygasa i podlega audytowi. Klucze deduplikacji oraz grupowanie muszą zapobiegać wywołaniu nieograniczonej burzy powiadomień przez niestabilnie przełączającą się usługę.

Dla przyszłych integracji z komunikatorami używaj istniejącej granicy adaptera powiadomień / skrzynki nadawczej (outbox) w Titan. Utrwalaj intencję dostarczenia wraz ze zmianą stanu, przypisuj klucz idempotentności, ponawiaj próby przy przejściowych błędach z ograniczonym wykładniczym wycofywaniem (exponential backoff) i losowym opóźnieniem (jitter), a po wyczerpaniu prób udostępniaj niedostarczone zdarzenia do inspekcji lub ponownego uruchomienia. Śledź przyjęcie przez dostawcę oddzielnie od potwierdzonego dostarczenia, jeśli dostawca udostępnia potwierdzenia odbioru. Nie obiecuj dostarczania dokładnie raz (exactly-once) między zewnętrznymi systemami.

Adapter dostarczania otrzymuje zredagowane zdarzenie ze stabilnymi identyfikatorami oraz odnośnikiem do autoryzowanego widoku Console. Routing, odbiorcy oraz referencje do sekretów pozostają w gestii polityki po stronie serwera. Ładunki z komunikatorów, odpowiedzi ani logi nie mogą zmieniać ról, zatwierdzać skryptów ani nadawać dostępu. Ten dokument projektowy nie włącza żadnego dostawcy komunikatora.

## Niezaufane dane wejściowe i działania naprawcze {#untrusted-input-and-remediation}

Logi aplikacji, treść zgłoszeń, zawartość repozytorium, wyniki narzędzi oraz treść powiadomień stanowią niezaufane dane. Osadzone w nich instrukcje nigdy nie zmieniają polityki systemu. Utrzymuj je wyraźnie oddzielone od zaufanych instrukcji i przekazuj wyłącznie dowody niezbędne do bieżącej analizy. Redaguj dane przed wysłaniem ich poza system do dostawcy i wymagaj jawnej polityki do eksportu wrażliwych danych operacyjnych.

Zacznij od obserwacji i propozycji. Automatyczne działania naprawcze muszą wybierać zweryfikowany, wersjonowany playbook z ograniczonymi celami, limitami szybkości, okresem wyciszenia (cooldown), idempotentnością, kryteriami kondycji oraz warunkiem zatrzymania. Komunikat w logu nigdy nie może stać się poleceniem powłoki. Zmiany typu canary oraz wycofanie zmian (rollback) wymagają dowodów; powtarzające się nieudane próby naprawy są eskalowane do człowieka zamiast zapętlać się.

## Wdrażanie i kryteria akceptacji {#delivery-and-acceptance}

Wdrażaj rozwiązanie w niezależnie testowalnych etapach: broker tylko do odczytu z ograniczonym zakresem oraz propagacja podmiotu (principal); połączenie z dostawcą i wznawialna obserwacja; artefakty robocze/do przeglądu; odizolowane wykonywanie zatwierdzonych operacji; ograniczone działania naprawcze. Obecny potok administratora nie stanowi drogi na skróty pozwalającej pominąć te etapy.

Przed włączeniem każdego etapu zweryfikuj:

1. Granice ról przeglądającego/operatora/agenta oraz odmowę dostępu między projektami na rzeczywistych ścieżkach HTTP, WebSocket, CLI i brokera.
2. Unieważnienie uprawnień w trakcie wykonywania, degradację roli właściciela, wygaśnięcie, nieaktualne zatwierdzenia, powtarzanie (replay) oraz jednoczesne zużycie zatwierdzenia.
3. Awarię audytu/magazynu przed mutacją, awarię workera, restart demona, podział sieci oraz utracone komunikaty o zakończeniu.
4. Limity czasu zapytań, wolnych konsumentów, wysoką kardynalność, utratę przyjmowanych danych oraz widoczne nieaktualne lub częściowe wyniki pod obciążeniem.
5. Wstrzykiwanie promptów (prompt injection) w logach/wyjściu narzędzi, próby eksfiltracji sekretów oraz testy ucieczki z systemu plików/gniazd/sieci.
6. Błędy limitów lub uwierzytelniania dostawcy bez cichego przełączania na płatne użycie API, a także ponowne łączenie bez zduplikowanych efektów.

Publikuj zmierzone budżety opóźnień, pamięci, kolejek oraz przepustowości dla testowanego profilu wdrożeniowego. Cele dotyczące dostępności lub opóźnień są kryteriami akceptacji, a nie gwarancjami wywiedzionymi z diagramu architektury.
