---
id: "pl/omnitron/topology"
slug: "/pl/docs/omnitron/topology"
title: "Obszar roboczy topologii"
description: "Inspekcja fizycznego rozmieszczenia i skonfigurowanych połączeń, przegląd zmian docelowych oraz oddzielenie zamierzonej topologii od jej wykonania w środowisku uruchomieniowym."
locale: "pl"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Obszar roboczy topologii {#topology-workspace}

Korzystaj z widoku **Topologia**, aby odpowiedzieć na trzy pytania: co zostało
zadeklarowane, gdzie działa oraz jakie dowody potwierdzają każde połączenie.
Korzystaj z widoku **Obszar roboczy**, aby zaprojektować i przejrzeć docelowe
rozmieszczenie dla projektu i stosu.

:::note{title="Granica wykonania"}
Obszar roboczy zapisuje intencję docelową. Polecenia **Zaakceptuj cel** oraz
`omnitron topology apply` nie zmieniają wykonywalnej konfiguracji projektu, nie
uruchamiają ani nie zatrzymują aplikacji, nie migrują danych i nie wpływają na
automatyczne wznawianie. Zwykłe wdrażanie stosów nadal korzysta ze stosów
skonfigurowanych w projekcie. Stan docelowy nie jest zatwierdzoną migracją w
środowisku uruchomieniowym.

Automatyczne zastępowanie węzłów, szeregowanie zadań na flocie uwzględniające
zasoby oraz przełączanie awaryjne baz danych zostały określone w
[projekcie odpornej płaszczyzny sterowania](./resilient-control-plane.md).
Nie są one włączane przez samo zapisanie celu.
:::

## Odczytywanie mapy infrastruktury {#read-the-infrastructure-map}

Mapa globalna łączy rzeczywistą inwentaryzację procesów i kontenerów tego demona
ze zdalnymi obserwacjami stosów w zgłoszonych projektach. Wybór projektu lub stosu
zawęża ten widok. Karty replik mają tożsamość węzła fizycznego: dwa węzły
uruchamiające tę samą aplikację pozostają odrębnymi rozmieszczeniami.

| Dowód | Znaczenie |
| --- | --- |
| Obserwacja procesu | Demon będący właścicielem odpowiedział, podając ten proces i jego stan |
| Obserwacja kontenera | Środowisko uruchomieniowe będące właścicielem zwróciło stan i kondycję tego kontenera |
| Skonfigurowany punkt końcowy | Konfiguracja uruchamiania aplikacji wskazuje to miejsce docelowe |
| Zadeklarowana zależność | Aplikacja deklaruje zależność startową |
| Nieznana obserwacja | Nie udało się odczytać tego źródła; brak zasobu lub awaria nie zostały udowodnione |

Połączenia wyprowadzone z konfiguracji nie oznaczają aktywnego ruchu sieciowego.
Punkt końcowy loopback łączy się wyłącznie z usługą na tym samym węźle fizycznym.
Niejednoznaczny punkt końcowy nie jest arbitralnie łączony z pierwszą pasującą
bazą danych. Kontener, który został zatrzymany, nie jest uznawany za sprawny
tylko dlatego, że jego ostatnia kontrola kondycji zakończyła się powodzeniem.

Zdalne obserwacje zachowują błędy dla poszczególnych węzłów oraz czasy obserwacji.
Nieosiągalna replika nie usuwa sprawnej repliki, nie zamienia inwentaryzacji w
pustą listę ani nie jest liczona jako potwierdzone zatrzymanie aplikacji. Logiczne
podsumowania aplikacji mogą być oznaczone jako zdegradowane, podczas gdy
inspektor węzła wyjaśnia, którego rozmieszczenia nie udało się odczytać.

Przeciąganie grafu zmienia wyłącznie układ widoku. Wyszukiwanie, widok grafu lub
listy, inspektor połączeń oraz [nawigacja klawiaturą](./console.md#topology)
pozostają dostępne bez edytowania intencji wdrożeniowej.

## Izolacja usług aplikacji {#application-service-isolation}

Topologia procesów to lokalny graf RPC wewnątrz pojedynczego uruchomienia
aplikacji. Każda aplikacja deklarująca `topology.expose` lub `topology.access`
otrzymuje własny natywny kontekst Netron oraz prywatne gniazdo nasłuchujące Unix,
którego właścicielem jest rezydentny właściciel procesu. Przestrzeń nazw
zarządzania backendu jest oddzielna.

Dwa projekty, stosy lub instancje mogą udostępniać tę samą nazwę i wersję usługi
bez współdzielenia dostawcy. Na przykład `sample/dev/quotes` i
`sample/test/quotes` mogą jednocześnie udostępniać `CollectorWorker`; każdy
konsument rozwiązuje usługę roboczą własnej aplikacji za pomocą
`createToken('topology:CollectorWorker')`. Nie jest wymagana zmiana nazw usług
ani dodatkowa konfiguracja przestrzeni nazw.

W obrębie jednej aplikacji każda para nazwy i wersji usługi ma jednego
zadeklarowanego dostawcę. Drugi dostawca powoduje błąd uruchamiania; Omnitron
nigdy nie zastępuje innego dostawcy po cichu. Obiekty proxy puli zachowują
równoważenie obciążenia PM, a obiekty proxy typu singleton wskazują bieżący
proces potomny po restarcie bez zastępowania definicji usług u konsumentów.

Te same ograniczone sprawdzenia wykrywania dotyczą pul oraz pojedynczych
procesów. Aplikacja pozostaje w stanie `starting` do momentu uruchomienia
zadeklarowanych procesów potomnych i zakończenia publikacji dostawców; sam
gotowy proces potomny nie może ogłosić nieukończonej aplikacji jako dostępnej
online. Brakujące wywoływalne usługi, nieprawidłowe metadane oraz błędy RPC
zachowują w błędzie uruchamiania nazwy aplikacji i dostawcy. Inspekcja w CLI oraz
szczegóły aplikacji w Console odczytują ten sam zapisany błąd. Nieudane
uruchomienie zwalnia zasoby tego startu; niepełne czyszczenie pozostaje objęte
zarządzaniem i nadaje się do ponowienia, zamiast być zgłaszane jako pomyślne
zatrzymanie.

Zatrzymanie lub przebudowa jednej aplikacji zamyka wyłącznie jej gniazdo
nasłuchujące i dostawców. Przekazanie backendu zachowuje te konteksty utrzymywane
przez właściciela. Istniejące zapieczętowane pakiety SDK aplikacji nadal
korzystają ze swojego kontraktu bootstrap oraz interfejsu API `topology.access`.
Starszy właściciel musi zostać zaktualizowany, aby uzyskać tę izolację;
możliwość ta jest raportowana jako `applicationTopology@1`, a aktualizacja
właściciela wymaga zaplanowanego restartu aplikacji.

Celowe połączenia z publicznymi usługami innej aplikacji wykorzystują jawny
punkt końcowy Netron. Zwykłe wyszukiwanie równorzędnej usługi nigdy nie przełącza
się awaryjnie na inną aplikację ani na gniazdo sterujące. Katalogi Unix używają
uprawnień `0700`, a gniazda `0600`; oddziela to przestrzenie nazw routingu,
natomiast konta systemu operacyjnego i kontenery zapewniają izolację między
wzajemnie niezaufanymi obciążeniami.

## Zakres pokrycia deklaracji {#declaration-coverage}

Otwórz sekcję **Deklaracje** dla wybranego projektu, aby odświeżyć metadane
bootstrap wykorzystywane przez mapę. Ta akcja administracyjna odczytuje każdy
unikalny plik bootstrap w osobnym procesie i zatwierdza jego deklaracje
`requires` oraz `omnitronConfig` w magazynie SQLite demona. Nie wywołuje ona
hooków cyklu życia aplikacji ani nie uruchamia stosu. Importy mogą wykonywać
zaufany kod projektu: odświeżanie jest jawną operacją administracyjną, podczas
gdy zwykłe odczyty przeglądającego nigdy nie importują kodu bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

Okno odczytu jest ograniczone do 30 sekund na pojedynczy plik bootstrap oraz 90
sekund dla całego projektu. Nieudana lub nieodczytana deklaracja zachowuje
poprzednią migawkę oraz widoczne ostrzeżenie o pokryciu; CLI kończy działanie z
niezerowym kodem wyjścia w przypadku częściowych wyników. Odśwież dane po
przebudowaniu aplikacji lub zmianie ich zależności. Przekroczenie limitu czasu
HTTP nie oznacza anulowania: przeładuj mapę, aby sprawdzić zatwierdzone pokrycie
przed ponowną próbą.

Rozwiń sekcję **dostępne deklaracje** poniżej paska narzędzi, aby sprawdzić
źródło i czas przechwycenia każdej aplikacji. Graf JSON oraz polecenie
`topology show` ujawniają to samo pokrycie:

| Źródło | Znaczenie |
| --- | --- |
| `entry` | Brak pliku bootstrap; zależności pochodzą ze skonfigurowanego punktu wejścia aplikacji |
| `launch` | Deklaracja przechwycona przez właściciela wykonania podczas ładowania tej aplikacji |
| `snapshot` | Trwale zapisana deklaracja z jawnego odświeżenia lub przygotowania stosu |
| `memory` | Metadane zgodności dostępne wyłącznie w poprzedniej pamięci podręcznej procesu lub punkcie kontrolnym |
| `missing` | Deklaracje bootstrap są niedostępne; sama jawna konfiguracja nie wystarcza do pełnego pokrycia |

Nowy właściciel zachowuje deklaracje uruchomieniowe podczas przekazywania
backendu. Trwale zapisane migawki przetrwają również zimny restart backendu. Graf
zgłasza zmieniony lub brakujący przechwycony plik bootstrap bez jego uruchamiania.
Jego skrót obejmuje wybrany źródłowy lub skompilowany plik bootstrap, a **nie
całe zaimportowane drzewo zależności**. Migawka nie jest ciągłym obserwatorem
zmian w kodzie ani dowodem aktywnych połączeń. Awaria, źródło i czas
przechwycenia pozostają widoczne zamiast zamieniać nieznaną zależność w
nieobecną. Prywatne rekordy deklaracji pozostają w magazynie demona; odpowiedzi
dla przeglądającego zawierają oczyszczone tożsamości punktów końcowych, dowody
zależności i pokrycie — nigdy wartości zmiennych środowiskowych ani poświadczeń.

## Projektowanie stanu docelowego {#design-a-target}

1. Wybierz projekt i stos, a następnie otwórz **Obszar roboczy**.
2. W sekcji **Rozmieszczenie** wybierz włączone aplikacje danego projektu i
   rozmieść je na węzłach dodanych do floty. Cel lokalny nie ma węzłów
   zdalnych; cel zdalny ma jeden; cel klastrowy ma co najmniej jeden.
3. Sprawdź sekcję **Połączenia**. Środowiska uruchomieniowe usług pochodzą z
   tych samych reguł normalizacji infrastruktury i wiązania co proces
   prowizjonowania. Nieznana stanowość pozostaje niezweryfikowana; diagram nie
   nadaje uprawnień do przenoszenia bazy danych.
4. Wybierz **Zapisz szkic** lub naciśnij Ctrl/Command+S. Zapis jest chroniony
   przed jednoczesnymi edycjami z innej sesji Console lub CLI.
5. Wybierz **Przejrzyj plan**, aby sprawdzić dodania, usunięcia, metadane
   węzłów przed zmianą i po niej oraz problemy blokujące. Plan jest powiązany z
   bieżącą konfiguracją oraz rewizją szkicu i wygasa po dziesięciu minutach.
6. Wybierz **Zaakceptuj cel**, aby zapisać ten dokładny identyfikator planu.
   Pozostawia to konfigurację wdrażania i restartów bez zmian. Wyeksportuj
   przenośny cel za pomocą opcji **Eksportuj JSON**.

Przeglądający i operatorzy mogą przeglądać obszar roboczy. Jego modyfikacje
wymagają obecnie roli administratora. Serwer egzekwuje tę samą kontrolę dla
Console oraz CLI. Definicje aplikacji, wartości zmiennych środowiskowych oraz
poświadczenia SSH nie trafiają do przenośnego dokumentu ani do konfiguracji
stosu udostępnianej przeglądającemu.

W przypadku jednoczesnej edycji lub zmiany konfiguracji projektu przeładuj
zapisany cel albo wybierz **Przebazuj zmiany**. Operacja przebazowania ładuje
najnowszą bazę, zachowując lokalnie Twoje zmiany; następnie ponownie zapisz
szkic i przejrzyj plan. Nie scala ona po cichu ani nie stosuje sprzecznego
planu. Zamknięcie edytora z niezapisanymi zmianami pyta przed odrzuceniem
lokalnych edycji. Na wąskich oknach wyświetlany jest dialog o pełnej wysokości,
którego treść mieści się w przewijanym obszarze.

## Równoważność interfejsu CLI {#cli-parity}

| Polecenie | Rezultat |
| --- | --- |
| `omnitron topology refresh` | Jawne administracyjne przechwycenie deklaracji bez restartu obciążeń |
| `omnitron topology show` | Skonfigurowany cel, zaakceptowany cel oraz luki w obserwacji |
| `omnitron topology export` | Przenośny dokument JSON |
| `omnitron topology draft` | Zapis szkicu chroniony kontrolą rewizji |
| `omnitron topology plan` | Walidacja oraz plan przeglądu z ograniczonym czasem ważności |
| `omnitron topology apply` | Akceptacja jawnego identyfikatora planu docelowego; brak wykonania w środowisku uruchomieniowym |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Standardowe wywołanie `topology export` zapisuje bezpośrednio przenośny
dokument. Z flagą `--json` standardowa koperta CLI zawiera ten dokument w polu
`data`; wyodrębnij go przed importem.

Obszar roboczy JSON zawiera pola `configured`, `desired`, `draft`, `plans`,
`observed`, dowody usług i zależności oraz opcje wyboru węzłów zgłoszonych do
floty. `configured` to bieżąca wykonywalna konfiguracja projektu. `desired` to
zaakceptowany cel lub skonfigurowane rozmieszczenie, jeśli żaden cel nie został
zaakceptowany. Wykorzystuj to rozróżnienie w automatyzacji.

Przenośny dokument v1 jest celowo zwięzły:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Nazwy muszą wskazywać włączone aplikacje. Nieznane pola, osadzone w dokumencie
poświadczenia, zduplikowane węzły lub aplikacje, nieprzypisane aplikacje oraz
nieprawidłowe zależności są odrzucane. Zależność startowa `dependsOn` pozostaje
lokalna: nie może stać się gotowością między hostami wyłącznie przez
umieszczenie jej celu w innym miejscu. Pole `port` węzła to port RPC demona, a
nie port bazy danych, usługi Redis ani bramy.

## Trwałość i ograniczenia {#durability-and-limits}

Szkice, zaakceptowane cele oraz powiązany rekord akceptacji korzystają z
lokalnego magazynu SQLite demona. Porównanie rewizji i akceptacja współdzielą
natychmiastową transakcję z trwałością FULL WAL. Jest to trwałość lokalna, a nie
konsensus wielu kontrolerów ani gwarancja na wypadek utraty maszyny i jej dysku.
Wykonuj kopię zapasową stanu demona w ramach odzyskiwania płaszczyzny sterowania.

Okno ostatnich planów mieści dwadzieścia planów. Powtórzenie zachowanego
zaakceptowanego planu zwraca jego poprzedni wynik; wyparty identyfikator planu
jest odrzucany i nigdy nie jest ponownie wykonywany. Nieaktualny, wygasły lub
nieprawidłowy niezaakceptowany plan nie może zmienić celu. Audyt PostgreSQL jest
dodatkowym rekordem możliwym do przeszukiwania; nie stanowi on źródła prawdy o
tym, czy lokalna akceptacja została zatwierdzona.

Obecny egzekutor obsługuje podzbiory aplikacji na poziomie węzła za
pośrednictwem istniejącej konfiguracji stosu. Jawna lista `nodes[].apps` ma
pierwszeństwo przed etykietami ról; pusta lista nie przypisuje żadnych procesów
aplikacji. W przypadku jej pominięcia węzły klastrowe z rolą `database` lub
`cache` zachowują domyślne zachowanie wyłącznie dla infrastruktury; pozostałe
rozmieszczenia zachowują domyślne przypisanie wszystkich aplikacji. Planer,
obserwator i egzekutor współdzielą te reguły. Deklaracje infrastruktury nadal są
prowizjonowane dla każdego zadeklarowanego węzła. **Nie** jest to selektywne
rozmieszczanie usług, replikacja istniejących baz danych ani automatyczne
przenoszenie ich wolumenów.

Zmiana etykiety roli węzła nie tworzy klastra baz danych. Zastąpienie hosta w
celu nie uprawnia do przejęcia tożsamości węzła zapisującego. Operacje te
wymagają kontraktów zasobów, wykonania, odgradzania (fencing) oraz odzyskiwania
danych opisanych w projekcie płaszczyzny sterowania.
