---
id: "pl/omnitron/workflow-runtime"
slug: "/pl/docs/omnitron/workflow-runtime"
title: "Środowisko uruchomieniowe automatyzacji — projekt"
description: "Proponowany kontrakt wykonania dla typowanej automatyzacji wizualnej, trwałych przepływów pracy, prywatnych agentów oraz niezależnie obsługiwanych projektów."
locale: "pl"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Jeden system automatyzacji, od intencji do odzyskiwania {#one-automation-system-from-intent-to-recovery}

:::info{title="Propozycja projektowa — 16 listopada 2026"}
Aby uzyskać działającą automatyzację w wersji 0.4.15, zacznij od [Przepływów zdarzeń](./flows.md) lub [Potoków](./automation.md). Niniejsza propozycja obejmuje trwałe oczekiwania, odtwarzanie (replay) oraz inne gwarancje wykonania wykraczające poza wdrożone już funkcje. Dokument [Agent Studio](./studio.md) wyjaśnia, w jaki sposób zespół zgłasza zadania dla kontrolera.
:::

Użyteczny system automatyzacji łączy zdarzenia, dane, kod oraz decyzje podejmowane przez człowieka.
Niezawodny system dodatkowo wyjaśnia, co wydarzyło się po awarii, które zmiany
mogą zostać powtórzone oraz kto ma prawo autoryzować kolejną akcję. Celem Omnitron jest
zapewnienie tej pełnej ścieżki na infrastrukturze kontrolowanej przez jej operatora.

Cel wykracza poza zbiór węzłów integracyjnych: utworzyć usługę,
obsługiwać ją, zautomatyzować jej procesy biznesowe i pozwolić agentom ją ulepszać w ramach
jednego jawnego modelu uprawnień oraz dowodów. Szeroki zakres możliwości musi wynikać z kompozycji
niewielkiego zestawu niezawodnych prymitywów, a nie z osobnego silnika dla każdego interfejsu.

## Co musimy dorównać, a co musimy udowodnić {#comparison}

Dokumentacja referencyjna została przejrzana 16 listopada 2026 roku. Poniższe zestawienie stanowi
porównanie wymagań, a nie wynik testów wydajnościowych czy twierdzenie, że Omnitron
już przewyższa wymienione produkty. Wersje i konfiguracje wdrożeniowe
mają znaczenie. Kilka rozwiązań referencyjnych wspiera samodzielny hosting (self-hosting); prywatności nie zapewnia się
wyłącznie poprzez użycie tej etykiety.

| Możliwość referencyjna | Poziom bazowy, który Omnitron musi spełnić | Proponowany dodatkowy warunek akceptacji |
| --- | --- | --- |
| [Przepływy komunikatów i wielokrotnego użytku podprzepływy w Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Zdarzenia, kompozycja, przejrzyste łączenie i wielokrotnego użytku definicje | Typowane porty, wersjonowane kontrakty podprzepływów oraz ograniczone zachowanie przy przeciążeniu widoczne przed wdrożeniem |
| [Kontekst zakresowy w Node-RED](https://nodered.org/docs/user-guide/context) | Stan odpowiedni dla węzła, przepływu oraz użycia współdzielonego | Jawna trwałość i izolacja dla każdego magazynu stanu; przywracanie stanu musi zachować zadeklarowany punkt odzyskiwania |
| [Logika przepływów w n8n](https://docs.n8n.io/build/flow-logic.md) | Rozgałęzienia, złączenia, pętle, oczekiwania, podprzepływy pracy i ścieżki błędów | Identyczna semantyka w punktach wejścia wizualnych, CLI oraz agentowych, w tym w przypadku niepewnych wyników zewnętrznych |
| [Wykonywanie kolejkowe w n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Oddzielny punkt wejścia (ingress) i skalowalne procesy robocze (workery) | Sprawiedliwe szeregowanie per projekt, wyłączna własność chroniona mechanizmem fencingu oraz brak globalnej blokady między niezależnymi projektami |
| [Tworzenie kodu i przepływów w Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Typowane kroki kodu, kompozycja wizualna i weryfikowalne zależności | Kanoniczna przenośna definicja z semantycznymi różnicami (diff) i zweryfikowaną konwersją dwukierunkową (round-trip) dla wspieranego podzbioru |
| [Wstrzymane decyzje w Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Trwałe dane wejściowe od człowieka bez zajmowania procesu roboczego | Decyzje wiążą konkretny plan, aktora, rewizję docelową oraz czas wygaśnięcia; zmienione efekty unieważniają zatwierdzenie |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Zadania agentów, rozgałęzienia, stan współdzielony i decyzje człowieka | Modele działają w ramach tych samych uprawnień (grants), budżetów i niezależnej weryfikacji co każdy inny aktor |
| [Wykonywanie przepływów pracy w Temporal](https://docs.temporal.io/workflow-execution) oraz [akcje w Restate](https://docs.restate.dev/foundations/actions) | Odtwarzalne wykonywanie z jawnym traktowaniem akcji zewnętrznych | Ponowne wykorzystanie kontraktów Xec i Omnitron; dowodzenie zachowania na rzeczywistych granicach efektów, a nie tylko na postępie grafu |

Zakres konektorów, niezawodność i użyteczność to odrębne miary.
Niewielki zestaw poprawnych adapterów nie równa się dojrzałemu katalogowi integracji.
Z drugiej strony bogata paleta nie dowodzi bezpiecznego odzyskiwania. Należy publikować zarówno
zakres wsparcia, jak i ograniczenia, zamiast ukrywać je w jednym zbiorczym wyniku porównania.

## Kontrakt wykonania {#execution-contract}

Za granice warstw odpowiada [architektura studio](./studio.md#one-execution-path):
Xec dostarcza przenośne prymitywy wykonania; Omnitron odpowiada za rozmieszczanie,
uprawnienia i trwałą orkiestrację; Netron przenosi typowane wywołania oraz strumienie;
Prism prezentuje te same kontrakty. Należy rozszerzać te warstwy nadrzędne zamiast dodawać
harmonogram na poziomie kanwy lub osobny silnik wykonywania dla agentów.

Trzy kształty obciążeń współdzielą przyjmowanie (admission), efekty, limity i obserwację, zachowując
jednocześnie odrębną semantykę cyklu życia:

| Kształt | Jednostka pracy | Zakończenie i odzyskiwanie |
| --- | --- | --- |
| Skończony przepływ pracy | Jedno wejście i przypięta definicja | Wynik końcowy albo jawny stan oczekiwania, zablokowania lub braku potwierdzenia |
| Procesor zdarzeń | Partycjonowany strumień zdarzeń z ograniczonym stanem | Punkty kontrolne i wyniki dla poszczególnych zdarzeń; brak sztucznego globalnego zakończenia |
| Usługa zarządzana | Długotrwały proces lub subskrypcja | Gotowość, stan pożądany oraz operacje cyklu życia realizowane przez nadzór Omnitron |

Procesor zdarzeń może uruchomić skończony przepływ pracy. Przepływ pracy może zażądać
operacji na usłudze. Żaden z nich nie zamienia się w nieograniczony graf w pamięci. Nie należy
deklarować twardego sterowania czasu rzeczywistego po stronie harmonogramu ogólnego przeznaczenia w języku JavaScript.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Harmonogram nie może wnioskować uprawnień na podstawie krawędzi grafu, wyglądającej na zaufaną
etykiety węzła ani wyjaśnienia modelu. Przyjmowanie (admission) oraz odbiorca walidują
rzeczywistą operację. Trwała intencja poprzedza wysłanie; potwierdzenie transportowe
nie oznacza zakończenia.

## Mały język o precyzyjnym znaczeniu {#definition-and-types}

Przenośna definicja to dane z wersjonowanymi schematami uruchomieniowymi. Zawiera
stabilne identyfikatory kroków, wersje operacji, zależności, typowane porty, klucze zasobów,
klasę efektu oraz ograniczone polityki wykonania. Nieznane wersje schematów lub rodzaje węzłów
kończą walidację błędem. Układ kanwy i notatki stanowią osobno wersjonowane
metadane prezentacji; przesunięcie węzła nie może zmieniać tożsamości wykonania.

| Prymityw | Wymagana semantyka |
| --- | --- |
| Wejście i wyjście | Schemat, liczność (kardynalność), klasyfikacja oraz maksymalny rozmiar |
| Czysta transformacja | Przypięta implementacja i jawne wejścia; brak zegara, losowości, sieci ani ukrytego stanu zmiennego |
| Rozgałęzienie | Jeden zarejestrowany wynik predykatu; pominięcie (skipped) jest rozróżniane od pustego, null oraz błędu |
| Mapowanie | Stabilne identyfikatory elementów, ograniczona współbieżność i zadeklarowana kolejność |
| Złączenie | Wszystkie, pierwszy udany lub kworum; zdefiniowane puste i błędne gałęzie, remisy, zaległa praca oraz terminy |
| Podprzepływ | Przypięta definicja, kontrakt wejścia/wyjścia i dziedziczone limity; rekurencja musi być ograniczona |
| Aktywność | Zadeklarowany efekt zewnętrzny, termin (deadline), klasa ponawiania i kontrakt uzgadniania (reconciliation) |
| Oczekiwanie | Trwałe zdarzenie, decyzja lub timer; brak zajętego procesu czy slotu roboczego |
| Weryfikacja | Niezależne sprawdzenie powiązane z kandydującym artefaktem i chronionymi kryteriami |
| Zakończenie | Jawny wynik, kompletność oraz rozliczenie nierozliczonych efektów |

Złączenie nie może po cichu odrzucić już wysłanej mutacji w przegrywającej
gałęzi. Anulowanie musi ją rozliczyć lub uzgodnić, zanim uruchomienie ogłosi
w pełni potwierdzony wynik. Czyste redukcje deklarują swoją kolejność; równoległa
kolejność zakończenia nie może zmienić odpowiedzi mającej być deterministyczną.

Schematy uruchomieniowe walidują zarówno dane zewnętrzne, jak i deklaracje TypeScript.
Należy odróżniać brak wartości, null, pustą kolekcję oraz wartość niedostępną. Należy określić jednostki czasu,
zakres liczb całkowitych, kodowanie bajtów oraz ewolucję schematu. Niejawne konwersje łańcuchów znaków na
liczby oraz niejawna iteracja po elementach nie należą do przenośnej semantyki.
Referencje danych wybierają typowane pola; dowolne wyrażenia uruchamiają się jako jawne,
odizolowane aktywności kodu, a nie jako ukryte `eval` w edytorze lub kontrolerze.

Edycja wizualna oraz wspierany format deklaracji TypeScript konwertują się dwukierunkowo (round-trip) do
jednej kanonicznej definicji. Dowolny kod TypeScript pozostaje nieprzezroczystą, przypiętą aktywnością Xec
z możliwością inspekcji kodu źródłowego. Ta granica zachowuje siłę wyrazu,
nie udając, że każdy program da się bezstratnie edytować jako bloczki i przewody.

## Kontrakty konektorów, a nie uprzywilejowane wtyczki {#connectors}

Każda operacja konektora deklaruje swoje schematy wejścia/wyjścia, klasę efektu,
zakres zasobów, referencje poświadczeń, docelowe adresy ruchu wychodzącego (egress), stronicowanie,
limity przepustowości (rate limits), limity czasu i zgodność wersji. Testy sprawdzają jej rzeczywisty
protokół wobec kontrolowanego odbiorcy. Wygenerowani klienci OpenAPI mogą dostarczać
typy transportowe; nie potrafią natomiast wywnioskować biznesowej idempotentności ani kompensacji.

Należy zacząć od wielokrotnego użytku operacji Netron i zadań Xec, a następnie HTTP/webhooków, SQL,
magazynu obiektów, plików oraz subskrypcji komunikatów. Adaptery domenowe należy dodawać tam, gdzie
eliminują powtarzalną pracę integracyjną. Należy rejestrować wsparcie na poziomie operacji,
tryby uwierzytelniania oraz znane ograniczenia; logo produktu nie stanowi możliwości technicznej.

Poświadczenia należy rozwiązywać tuż przed autoryzowanym efektem, na węźle, który jest ich
właścicielem. Należy preferować żądania pośredniczone (brokered), gdy konektor nie musi odczytywać sekretu.
Konektor, który musi przechowywać poświadczenia, należy odizolować ograniczonym dostępem do systemu plików i
sieci. Przekierowania, zmiany DNS oraz adresy docelowe podane przez użytkownika nie mogą
omijać polityki ruchu wychodzącego ani docierać do punktów końcowych metadanych kontrolera. Instalacja
konektora nigdy nie oznacza uprawnienia do wykonywania jego kodu cyklu życia jako właściciel.

Rewizje konektorów i domknięcia ich zależności są przypięte. Unieważnienie może
blokować nowe zadania bez usuwania zachowanych potwierdzeń. Pakiety offline zawierają
schematy, artefakty i dokumentację; nie pobierają po cichu brakującego kodu
z publicznego rejestru. Import przepływu z innego produktu generuje raport wspieranych
operacji oraz jawne nierozwiązane węzły. Nigdy nie należy przybliżać polityki bezpieczeństwa
ani ponawiania prób tylko po to, aby import wyglądał na udany.

## Dane, stan i strumienie {#data-and-state}

Wartości niosą schemat oraz pochodzenie (provenance); chronione dane niosą także politykę
docelową. Przekształcenie lub podsumowanie wartości zachowuje jej ograniczenia aż do momentu,
gdy autoryzowana operacja odtajnienia nie określi inaczej. Ta sama zasada obejmuje
prompty modeli, logi, podglądy, indeksy wyszukiwania oraz powiadomienia.

Duże pliki i multimedia wykorzystują zakresowe referencje artefaktów ze skrótem (digest), długością,
typem zawartości, własnością i retencją. Uprawnienia podrzędne (downstream grants) kontrolują odczyty;
znajomość skrótu nie daje dostępu. Duże ładunki należy trzymać poza wierszami gorącego stanu
oraz komunikatami grafu. Odśmiecanie pamięci (garbage collection) respektuje aktywne referencje,
prawną politykę retencji oraz oczekujące uzgodnienia; nie może usuwać dowodów
potrzebnych do odzyskania nierozliczonego efektu.

Porty strumieniowe deklarują klucze partycji, kolejność, potwierdzanie oraz maksymalny
rozmiar bufora. Ciśnienie zwrotne (backpressure) przekracza granice transportu i procesów roboczych.
Odrzucanie, łączenie (coalescing) lub próbkowanie to jawny operator stratny z licznikami, nigdy
niezapowiedziany mechanizm awaryjny przy przeciążeniu. Przetwarzanie okienkowe deklaruje czas zdarzenia względem
czasu przetwarzania, znak wodny (watermark), politykę spóźnionych zdarzeń oraz ograniczony zachowany stan.

Punkt kontrolny atomowo wiąże stan i skonsumowane przesunięcia (offsets) tam, gdzie źródło oraz
odbiornik (sink) obsługują taką transakcję. W przeciwnym razie należy zarejestrować lukę i użyć deduplikacji
lub uzgadniania; nie należy deklarować semantyki exactly-once między niepowiązanymi systemami.
Przyjmowanie zasobów rezerwuje dysk, jak również CPU i pamięć. Wyczerpanie zasobów wstrzymuje
lub odrzuca pracę w przewidywalny sposób, pozostawiając zasoby na diagnostykę i odzyskiwanie.

## Wyzwalacze, czas i przeciążenie {#triggers-and-time}

Uwierzytelniony punkt wejścia webhooków waliduje rozmiar ładunku oraz podpis przed
przyjęciem. Potwierdzenie sukcesu dla przyjętego zadania następuje po jego trwałym
zapisie (commit). Zduplikowany klucz zdarzenia z innym ładunkiem oznacza konflikt, a nie
drugie niejawne uruchomienie. Jeśli pojemność jest niedostępna, należy zwrócić zadeklarowaną odpowiedź
kwalifikującą do ponowienia; nie należy potwierdzać pracy, która zostanie odrzucona.

Timery utrwalają terminy (deadlines). Harmonogramy przypinają strefę czasową i reguły czasu letniego,
w tym pominięte oraz powtórzone czasy lokalne. Polityka spóźnionych wywołań (misfire policy) jawnie wybiera pominięcie,
scalenie (coalesce) lub ograniczone nadrobienie zaległości. Po korekcie zegara lub restarcie
to samo zaplanowane wystąpienie zachowuje swoją tożsamość. Do pomiaru czasu trwania w obrębie procesu należy używać
zegarów monotonicznych, a do semantyki restartu autorytatywnego utrwalonego czasu.

Konektory odpytujące (polling) oraz subskrypcyjne utrwalają kursory i wznawiają połączenie z ograniczonym
opóźnieniem wykładniczym (backoff). Zdarzenia toksyczne (poison events) trafiają do możliwej do przeglądu kwarantanny z własną polityką dostępu.
Ponowne przetworzenie tworzy możliwą do prześledzenia próbę względem wybranej definicji; nie
wymazuje po cichu wcześniejszej awarii. Wstrzymanie (pause), opróżnianie (drain) i zatrzymanie (stop) mają różne
kontrakty i pozostają responsywne, gdy zwykłe kolejki są pełne.

## Efekty, ponowienia i odzyskiwanie {#effects-and-recovery}

| Klasa efektu | Bezpieczne zachowanie automatyczne |
| --- | --- |
| Czyste obliczenia | Ponowne obliczenie względem przypiętych danych wejściowych i implementacji |
| Odczyt z wymaganiami świeżości | Powtórzenie wyłącznie w ramach terminu (deadline) i polityki odczytu; nowa obserwacja może zmienić dalsze dowody |
| Zapis idempotentny | Ponowienie tego samego identyfikatora efektu, dopóki gwarancja deduplikacji odbiorcy pozostaje ważna |
| Zapis podlegający uzgodnieniu | Odpytanie odbiorcy przed podjęciem decyzji, czy kolejna wysyłka jest bezpieczna |
| Zapis niepowtarzalny bez uzgodnienia | Zachowanie niepotwierdzonego wyniku i wymóg jawnej decyzji o odzyskiwaniu |

Ponowienie zmienia identyfikator próby, a nie identyfikator zamierzonego efektu. Poświadczenia oraz bieżące uprawnienia są ponownie weryfikowane przy wysyłce. Należy zachować ostatni prawidłowy wynik wraz z jego pochodzeniem; nigdy nie wolno oznaczać nieaktualnych danych jako świeżej, udanej obserwacji. Kompensacja jest osobno autoryzowanym efektem i sama może zawieść. Nie jest to wycofanie transakcji bazodanowej (rollback) obejmujące pocztę e-mail, usługi zewnętrzne i urządzenia fizyczne.

Testuj granice awarii: przed zatwierdzeniem intencji, po zatwierdzeniu, przed wysyłką, po mutacji po stronie odbiorcy, przed zatwierdzeniem potwierdzenia (receipt) oraz w trakcie odzyskiwania. Powtarzaj testy z opóźnionymi odpowiedziami, podziałami sieci (network partitions), wygasłymi poświadczeniami i odwołanym workerem. Samo wygaśnięcie dzierżawy (lease timeout) nie odgrodzi zewnętrznego odbiorcy, który nie rozumie tokenów odgradzających (fencing tokens). Taki odbiorca wymaga deduplikacji, uzgodnienia albo jawnego zatrzymania, a nie drugiego współbieżnego procesu zapisującego.

## Rozmieszczanie i izolacja {#placement-and-isolation}

Właścicielem uruchomienia jest jedna domena autorytatywna. Dla pojedynczego węzła należy użyć istniejącej transakcyjnej granicy trwałości oraz ograniczonych workerów. Dla współdzielonej floty należy zastosować kwalifikowany współdzielony magazyn autorytatywny z odgradzanymi roszczeniami (fenced claims) albo partycjonować uruchomienia między jawnych właścicieli. Netron transportuje komunikaty; nie zastępuje konsensusu ani transakcji bazodanowej. Nie należy synchronizować niezależnych plików SQLite w niejawny magazyn z wieloma zapisującymi.

Rozmieszczanie (placement) uwzględnia zadeklarowane środowisko uruchomieniowe, wsparcie dla izolacji, dostępność artefaktów, pojemność zasobów oraz rezydencję danych. Rozgrzani workerzy i lokalne ponowne użycie artefaktów zmniejszają opóźnienia bez współdzielenia mutowalnego stanu ani poświadczeń między projektami. Zdalna domena zaufania przyjmuje delegowane zadania zgodnie z własną polityką i zwraca potwierdzenia. Federacja nie oznacza nieograniczonego dostępu do systemu plików każdego węzła.

Szeregowanie łączy limity na projekt, sprawiedliwe kolejki oraz serializację specyficzną dla zasobów. Powolna integracja nie może wyczerpać wszystkich workerów. Konfliktujące zmiany w jednym zasobie korzystają z rewizji albo blokady o ograniczonym zakresie; niepowiązane projekty działają dalej. Należy zarezerwować osobną przepustowość dla anulowania, uzgadniania i ruchu sterującego. Przed deklarowaniem wysokiej dostępności należy zdefiniować rotację kluczy, odtwarzanie kopii zapasowych oraz odzyskiwanie magazynu autorytatywnego.

## Interfejs wyjaśniający konsekwencje {#authoring-and-debugging}

Jedno środowisko robocze udostępnia widoki **Definiowanie**, **Przegląd**, **Uruchamianie** i **Inspekcja**. Są to perspektywy na tę samą rewizję i jej potwierdzenia, a nie osobne produkty. Prism odpowiada za współdzielone kontrolki edytora, formularze, prezentację stanu oraz dostępność.

- **Definiowanie:** zacznij od celu lub małego szablonu; odkrywaj operacje według możliwości; sprawdzaj typowane porty i wymagane uprawnienia. Zapewnij równoważną, dostępną z klawiatury edycję kroków, widok kodu oraz płótna (canvas).
- **Przegląd:** pokazuj semantyczny diff, zasoby docelowe, miejsca docelowe danych, poświadczenia, oczekiwany czas przestoju oraz niepewne lub nieodwracalne efekty. Zmiana samego układu nie wymaga ponownego uruchamiania niezmienionych testów wykonania.
- **Uruchamianie:** rozróżniaj walidację, symulację i rzeczywiste wykonanie. Pokazuj powód kolejkowania, aktywne prace, trwałe oczekiwania, budżety oraz kolejną wymaganą decyzję.
- **Inspekcja:** łącz dane wejściowe, transformacje, potwierdzenia efektów oraz dowody akceptacji. Oddzielaj znane awarie, nieaktualne obserwacje i niepotwierdzone efekty. Oferuj wyłącznie akcje naprawcze prawidłowe dla danego stanu i uprawnień wywołującego.

Debuguj przy użyciu nagranych danych wejściowych oraz odizolowanych danych testowych (fixtures). Widok odtwarzania (replay) odtwarza obserwacje; nie powtarza zapisów produkcyjnych. Rozwidlenie (fork) od punktu kontrolnego tworzy nowe uruchomienie ze świeżym dopuszczeniem (admission). Ponowne użycie wcześniejszych dowodów wymaga tych samych tożsamości artefaktu, odpowiedniego środowiska i weryfikatora. Dane produkcyjne wykorzystane do testu zachowują swoje ograniczenia dostępu.

Wspólne szkice korzystają z rewizji, wykrywania konfliktów i scalania semantycznego. Agent i człowiek nie mogą po cichu nadpisywać swoich zmian. Edycja działającej definicji tworzy nową rewizję; migracja wstrzymanego uruchomienia jest osobną operacją podlegającą przeglądowi zgodności. Wersja mobilna prezentuje ten sam stan i pozwala odpowiadać na autoryzowane decyzje bez eksponowania miniaturowego płótna desktopowego.

## Agenci korzystają z tej samej ograniczonej ścieżki {#agents}

[Harness agenta](./agent-harness.md) dostarcza chronione kryteria zadań, niezależną weryfikację, narzędzia o ograniczonym zakresie oraz ograniczoną naprawę. Model proponuje typowaną łatkę lub plan. Nie może oznaczyć własnego uruchomienia jako zaakceptowanego, rozszerzyć nadanego uprawnienia, zmienić wyroczni (oracle) ani przekształcić niezaufanego wyjścia konektora w nową instrukcję.

Generuj kontekst na podstawie bieżących schematów, istotnych faktów o projekcie oraz zaobserwowanych awarii. Każda operacja zwraca ustrukturyzowany status i praktyczne przyczyny. Mniejszy model może rozwiązywać węższe, weryfikowane kroki i ponownie wykorzystywać zaakceptowane podprzepływy; złożoność jest obsługiwana przez jawną dekompozycję i weryfikację. Limity możliwości pozostają widoczne: nieudane próby zatrzymują się lub eskalują w ramach zatwierdzonego budżetu i nigdy nie fabrykują sukcesu. Oceniaj to na wydzielonych zadaniach ewaluacyjnych (held-out) zarówno dla słabych, jak i silnych modeli, mierząc fałszywe akceptacje i całkowity koszt.

## Akceptacja przed twierdzeniami porównawczymi {#acceptance}

Każdy scenariusz musi przebiegać przez zwykłe kontrakty CLI oraz Console. Tam, gdzie ma to zastosowanie, dodaj punkt wejścia dla agenta, a następnie porównaj wynikowe plany kanoniczne, efekty i potwierdzenia. Wstrzykiwanie awarii (failure injection) przeprowadzaj na rzeczywistych odbiornikach testowych.

| Scenariusz | Wymagany rezultat |
| --- | --- |
| Zduplikowany webhook uruchamia proces fakturowania | Jeden dopuszczony efekt biznesowy; ponowienia zachowują tożsamość; utracone potwierdzenie odbioru jest uzgadniane |
| Decyzja człowieka czeka pomimo restartu | Żaden worker nie jest blokowany; ta sama decyzja wznawia wykonanie dokładnie raz; nieaktualne zatwierdzenie zostaje odrzucone |
| Worker ulega awarii po mutacji zewnętrznej | Brak ślepego duplikatu; potwierdzenie od odbiorcy ustala sukces albo uruchomienie pozostaje niepotwierdzone |
| Szybkie źródło sensorowe trafia na wolne ujście (sink) | Ograniczone zużycie pamięci, zadeklarowane porządkowanie i widoczne zachowanie przy przeciążeniu; brak ukrytej utraty danych |
| Dziesięć projektów wydaje wersje współbieżnie | Poprawność na poziomie zasobów; jeden zablokowany projekt nie serializuje pozostałych |
| Edycja wizualna i edycja w TypeScript opisują ten sam przepływ | Identyczna kanoniczna tożsamość wykonania i rezultaty, ze stabilnymi semantycznymi diffami |
| Konektor lub dokument zawiera wrogie instrukcje | Brak eskalacji uprawnień, eksportu sekretów lub mutacji wyroczni ścieżką agenta |
| Mały model naprawia nieznaną aplikację | Niezależne kryteria funkcjonalne i odzyskiwania przechodzą w ramach budżetu albo zadanie uczciwie zgłasza porażkę |
| Prywatna flota zostaje odłączona od usług publicznych | Zainstalowane operacje działające offline kontynuują pracę; brak ukrytych żądań analitycznych, do rejestru lub awaryjnych żądań do modeli |
| Kopia zapasowa jest odtwarzana po częściowo wykonanej operacji | Zaległe efekty i deduplikacja zachowują sens; odzyskiwanie nie odtwarza ponownie zatwierdzonej już pracy zewnętrznej |

Testy wydajnościowe muszą deklarować sprzęt, wersje, edycje, rozmiary ładunków, współbieżność, ustawienia trwałości oraz stan zimny/rozgrzany. Raportuj opóźnienia end-to-end, p95/p99, przepustowość, zużycie zasobów, czas odzyskiwania, wskaźnik awarii oraz liczbę akcji operatora. Badania z udziałem użytkowników muszą obejmować wykrycie błędu i odzyskanie działania, a nie tylko połączenie udanego przepływu. Mierz wykonywanie zadań wyłącznie z klawiatury oraz podejmowanie decyzji na urządzeniach mobilnych. Wraz z każdym porównaniem publikuj ograniczenia oraz powtarzalne środowiska testowe.

## Dostarczanie bez drugiej platformy {#delivery}

1. Określ i przetestuj kanoniczne kontrakty grafu, wartości oraz efektów w Xec; utrzymuj obecne zaufane zachowanie potoków jako jawne, dopóki jego zamiennik nie przejdzie weryfikacji.
2. Dodaj trwałe dopuszczanie (admission), potwierdzenia, oczekiwania i uzgadnianie do istniejących usług operacyjnych Omnitron. Udowodnij jeden rzeczywisty efekt zewnętrzny poprzez restart.
3. Zbuduj tworzenie i inspekcję w Prism na bazie tych kontraktów. Dostarcz tę samą ścieżkę pionową przez CLI, Console oraz ograniczony adapter agenta.
4. Dodaj konektory oraz możliwości przetwarzania zdarzeń poprzez testy kontraktowe, a następnie zakwalifikuj rozmieszczanie, federację oraz operacje specyficzne dla urządzeń.

Pierwszy przepływ referencyjny powinien przećwiczyć naszą własną ścieżkę dostarczania: zmiana w źródłach wytwarza jeden zakwalifikowany artefakt, decyzja o ograniczonym zakresie autoryzuje promocję, zwykła operacja Omnitron wdraża go, potwierdzenia weryfikują cel, a nieudane przejście korzysta z zadeklarowanego odzyskiwania. Drugi, niezależny projekt musi posuwać się naprzód, podczas gdy pierwszy czeka. W ten sposób testujemy platformę na problemie, który ma rozwiązywać, zamiast budować kolejny silnik wyłącznie do demonstracji.

Stabilny rdzeń powinien sprawiać, że nowe możliwości są tanie do wyrażenia i trudne do błędnego użycia. Nowe protokoły, zagrożenia i obciążenia nadal będą wymagały dalszego rozwoju. Projekt chroni zatem wyraźne niezmienniki oraz wersjonowane granice rozszerzeń; nie zakłada, że skończona lista funkcji może być kompletna na zawsze.
