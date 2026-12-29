---
id: "pl/omnitron/topology"
slug: "/pl/docs/omnitron/topology"
title: "Obszar roboczy topologii"
description: "Analizuj fizyczne rozmieszczenie i skonfigurowane połączenia, przeglądaj docelowe zmiany oraz oddzielaj intencję docelową od wykonywania w środowisku uruchomieniowym."
locale: "pl"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Obszar roboczy topologii {#topology-workspace}

Korzystaj z widoku **Topology**, aby odpowiedzieć na trzy pytania: co zostało
zadeklarowane, gdzie działa oraz jakie dowody potwierdzają poszczególne
połączenia. Widok **Workspace** służy do projektowania i przeglądania
docelowego rozmieszczenia dla wybranego projektu i stosu.

:::note{title="Granica wykonania"}
Obszar roboczy zapisuje intencję docelową. **Accept target** oraz
`omnitron topology apply` nie modyfikują wykonywalnej konfiguracji projektu,
nie uruchamiają ani nie zatrzymują aplikacji, nie migrują danych i nie wpływają
na automatyczne wznawianie. Zwykłe wdrażanie stosu nadal korzysta ze
skonfigurowanych stosów projektu. Cel nie jest zatwierdzoną migracją środowiska
uruchomieniowego.

Automatyczne zastępowanie węzłów, harmonogramowanie infrastruktury z uwzględnieniem zasobów oraz przełączanie awaryjne baz danych opisano w [projekcie odpornej płaszczyzny sterowania](./resilient-control-plane.md). Zapisanie celu nie włącza tych mechanizmów.
:::

## Odczytywanie mapy infrastruktury {#read-the-infrastructure-map}

Mapa globalna łączy rzeczywisty inwentarz procesów i kontenerów tego demona ze
zdalnymi obserwacjami stosów w zarejestrowanych projektach. Wybór projektu lub
stosu zawęża ten widok. Karty replik mają tożsamość fizycznego węzła: dwa węzły
uruchamiające tę samą aplikację pozostają osobnymi rozmieszczeniami.

| Dowód | Znaczenie |
| --- | --- |
| Obserwacja procesu | Demon będący właścicielem zwrócił ten proces i jego stan |
| Obserwacja kontenera | Środowisko uruchomieniowe będące właścicielem zwróciło stan i kondycję tego kontenera |
| Skonfigurowany punkt końcowy | Konfiguracja uruchamiania aplikacji wskazuje ten cel |
| Zadeklarowana zależność | Aplikacja deklaruje zależność startową |
| Nieznana obserwacja | Nie udało się odczytać tego źródła; brak ani awaria nie zostały udowodnione |

Połączenia wyprowadzone z konfiguracji nie oznaczają rzeczywistego ruchu na żywo.
Punkt końcowy pętli zwrotnej (loopback) łączy się wyłącznie z usługą na tym
samym fizycznym węźle. Niejednoznaczny punkt końcowy nie jest arbitralnie
dołączany do pierwszej pasującej bazy danych. Kontener, który został
zatrzymany, nie jest uznawany za zdrowy tylko dlatego, że jego ostatnie
sprawdzenie stanu (health check) zakończyło się powodzeniem.

Zdalne obserwacje zachowują błędy dla poszczególnych węzłów oraz znaczniki czasu
obserwacji. Nieosiągalna replika nie wymazuje zdrowej repliki, nie zamienia się
w pusty inwentarz ani nie jest liczona jako potwierdzone zatrzymanie aplikacji.
Logiczne podsumowania aplikacji mogą mieć status zdegradowany, podczas gdy
inspektor węzła wyjaśnia, którego rozmieszczenia nie udało się odczytać.

Przeciąganie grafu zmienia wyłącznie układ widoku. Wyszukiwanie, widok grafu
lub listy, inspektor połączeń oraz [nawigacja klawiaturą](./console.md#topology)
pozostają dostępne bez edytowania intencji wdrożeniowej.

## Izolacja usług aplikacji {#application-service-isolation}

Topologia procesów to lokalny graf RPC w ramach jednego uruchomienia aplikacji.
Każda aplikacja deklarująca `topology.expose` lub `topology.access` otrzymuje
własny natywny kontekst Netron oraz prywatne gniazdo nasłuchujące Unix, należące
do rezydującego właściciela procesów. Przestrzeń nazw zarządzania backendu jest
oddzielna.

Dwa projekty, stosy lub instancje mogą udostępniać tę samą nazwę i wersję usługi
bez współdzielenia dostawcy. Na przykład `sample/dev/quotes` i
`sample/test/quotes` mogą jednocześnie udostępniać `CollectorWorker`; każdy
konsument rozwiązuje własny proces roboczy aplikacji przez
`createToken('topology:CollectorWorker')`. Nie jest wymagana zmiana nazwy
usługi ani dodatkowa konfiguracja przestrzeni nazw.

W obrębie jednej aplikacji każda para nazwa/wersja usługi ma jednego
zadeklarowanego dostawcę. Drugi dostawca powoduje błąd uruchamiania; Omnitron
nigdy po cichu nie zastępuje innego dostawcy. Proxy puli zachowują
równoważenie obciążenia PM, a proxy singletonów rozwiązują bieżący proces
potomny po restarcie bez zastępowania definicji usług u konsumentów.

Te same ograniczone sprawdzenia wykrywania dotyczą pul oraz pojedynczych
procesów. Aplikacja pozostaje w stanie `starting`, dopóki jej zadeklarowane
procesy potomne się nie uruchomią i nie zakończy się publikacja dostawców; sam
gotowy proces potomny nie może oznaczyć niedokończonej aplikacji jako online.
Brakujące wywoływalne usługi, nieprawidłowe metadane oraz błędy RPC zachowują
nazwy aplikacji i dostawcy w błędzie uruchamiania. Inspekcja z poziomu CLI oraz
szczegóły aplikacji w Console odczytują ten sam zapisany błąd. Nieudane
uruchomienie zwalnia zasoby tego uruchomienia; niepełne sprzątanie pozostaje
pod nadzorem właściciela i może zostać ponowione zamiast raportowania udanego
zatrzymania.

Zatrzymanie lub przebudowa jednej aplikacji zamyka wyłącznie jej gniazdo
nasłuchujące i dostawców. Przekazanie obsługi backendu zachowuje te konteksty
utrzymywane przez właściciela. Istniejące zapieczętowane pakiety SDK aplikacji
nadal korzystają ze swojego kontraktu bootstrapu i API `topology.access`.
Starszy właściciel wymaga aktualizacji, aby uzyskać tę izolację; ta możliwość
jest zgłaszana jako `applicationTopology@1`, a aktualizacja właściciela wymaga
zaplanowanego restartu aplikacji.

Celowe połączenia z publicznymi usługami innej aplikacji używają jawnego
punktu końcowego Netron. Proste wyszukiwanie sąsiedniej usługi nigdy nie
kieruje odwołania do innej aplikacji ani do gniazda zarządzania. Katalogi Unix
mają uprawnienia `0700`, a gniazda `0600`; rozdziela to przestrzenie nazw
routingu, natomiast konta systemu operacyjnego i kontenery zapewniają izolację
między wzajemnie niezaufanymi obciążeniami.

## Pokrycie deklaracji {#declaration-coverage}

Otwórz **Declarations** dla wybranego projektu, aby odświeżyć metadane
bootstrapu wykorzystywane przez mapę. Ta czynność administracyjna odczytuje
każdy unikalny bootstrap w osobnym procesie i zatwierdza jego deklaracje
`requires` oraz `omnitronConfig` w magazynie SQLite demona. Nie wywołuje ona
hooków cyklu życia aplikacji ani nie uruchamia stosu. Importy mogą wykonywać
zaufany kod projektu: odświeżanie jest jawną operacją administratora, natomiast
zwykłe odczyty w trybie podglądu nigdy nie importują kodu bootstrapu.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Okno odczytu jest ograniczone do 30 sekund na pojedynczy bootstrap i 90 sekund
dla całego projektu. Nieudana lub nieodczytana deklaracja zachowuje poprzednią
migawkę oraz widoczne ostrzeżenie o pokryciu; CLI kończy działanie niezerowym
kodem wyjścia w przypadku częściowych wyników. Odświeżaj dane po przebudowie
aplikacji lub zmianie ich zależności. Przekroczenie limitu czasu HTTP nie
oznacza anulowania: przeładuj mapę, aby sprawdzić zatwierdzone pokrycie przed
ponowną próbą.

Rozwiń **declarations available** poniżej paska narzędzi, aby sprawdzić źródło
i czas przechwycenia dla każdej aplikacji. Graf JSON oraz `topology show`
udostępniają to samo pokrycie:

| Źródło | Znaczenie |
| --- | --- |
| `entry` | Brak bootstrapu; zależności pochodzą ze skonfigurowanego punktu wejścia aplikacji |
| `launch` | Deklaracja przechwycona przez właściciela wykonania podczas ładowania tej aplikacji |
| `snapshot` | Trwała deklaracja pochodząca z jawnego odświeżenia lub przygotowania stosu |
| `memory` | Metadane zgodności dostępne wyłącznie w poprzedniej pamięci podręcznej lub punkcie kontrolnym procesu |
| `missing` | Deklaracje bootstrapu niedostępne; sama jawna konfiguracja nie wystarcza do pełnego pokrycia |

Nowy właściciel przenosi deklaracje z chwili uruchomienia podczas przekazywania
obsługi backendu. Trwałe migawki przetrwają również zimny restart backendu. Graf
zgłasza zmieniony lub brakujący przechwycony plik bootstrapu bez jego
wykonywania. Jego skrót obejmuje wybrany źródłowy lub skompilowany plik
bootstrapu, **a nie całe zaimportowane drzewo zależności**. Migawka nie jest
ciągłym obserwatorem kodu ani dowodem aktywnych połączeń. Błąd, źródło i czas
przechwycenia pozostają widoczne zamiast zamieniać nieznaną zależność w
nieobecną. Prywatne rekordy deklaracji pozostają w magazynie demona; odpowiedzi
w trybie podglądu zawierają oczyszczone tożsamości punktów końcowych, dowody
zależności oraz pokrycie, nigdy wartości zmiennych środowiskowych ani
poświadczeń.

## Projektowanie celu {#design-a-target}

1. Wybierz projekt i stos, a następnie otwórz **Workspace**.
2. W sekcji **Placement** wybierz włączone aplikacje projektu i przydziel je węzłom infrastruktury zapisanym w rejestrze. Cel lokalny nie zawiera węzłów zdalnych; cel zdalny zawiera jeden; cel klastrowy zawiera jeden lub więcej.
3. Sprawdź **Connections**. Środowiska uruchomieniowe usług pochodzą z tych samych reguł normalizacji infrastruktury i wiązania co provisioning. Nieznana stanowość pozostaje niezweryfikowana; diagram nie daje uprawnień do przeniesienia bazy danych.
4. Kliknij **Save draft** lub naciśnij Ctrl/Command+S. Zapis jest chroniony przed równoczesnymi zmianami z innej sesji Console lub CLI.
5. Wybierz **Review plan**, aby sprawdzić dodane i usunięte elementy, metadane węzłów przed i po zmianie oraz problemy blokujące. Plan jest powiązany z bieżącą konfiguracją i rewizją szkicu oraz wygasa po dziesięciu minutach.
6. Wybierz **Accept target**, aby zapisać ten konkretny identyfikator planu. Nie zmienia to konfiguracji wdrażania ani restartu. Wyeksportuj przenośny cel za pomocą **Export JSON**.

Obserwatorzy i operatorzy mogą przeglądać obszar roboczy. Jego modyfikacje
wymagają obecnie roli administratora. Serwer egzekwuje tę samą kontrolę dla
Console i CLI. Definicje aplikacji, wartości zmiennych środowiskowych oraz
poświadczenia SSH nie są przesyłane w przenośnym dokumencie ani w konfiguracji
stosu udostępnianej do podglądu.

W przypadku równoczesnej edycji lub zmiany konfiguracji projektu przeładuj
zapisany cel albo wybierz **Rebase edits**. Operacja rebase ładuje najnowszą
bazę, zachowując lokalnie Twoje zmiany; zapisz i przejrzyj plan ponownie. Nie
scala ona po cichu zmian ani nie stosuje sprzecznego planu. Zamknięcie
edytora z niezapisanymi zmianami pyta przed ich odrzuceniem. Wąskie okna używają
okna dialogowego na pełną wysokość, z treścią mieszczącą się wewnątrz jego
obszaru przewijania.

## Zgodność z CLI {#cli-parity}

| Polecenie | Rezultat |
| --- | --- |
| `omnitron topology refresh` | Jawne przechwycenie deklaracji przez administratora bez restartu obciążenia (przekaż `--release <id>` z dokładnym stosem, aby sprawdzić przygotowane lokalne wydanie) |
| `omnitron topology show` | Skonfigurowany cel, zaakceptowany cel oraz luki w obserwacji |
| `omnitron topology export` | Przenośny dokument JSON |
| `omnitron topology draft` | Zapis szkicu chroniony rewizją |
| `omnitron topology plan` | Walidacja i wygasający plan przeglądu |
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

Standardowe polecenie `topology export` zapisuje przenośny dokument
bezpośrednio. Z flagą `--json` standardowa koperta odpowiedzi CLI zawiera ten
dokument w polu `data`; wyodrębnij go przed importem.

Obszar roboczy JSON zawiera pola `configured`, `desired`, `draft`, `plans`,
`observed`, dowody usług i zależności oraz listę zarejestrowanych węzłów do
wyboru. `configured` to bieżąca wykonywalna konfiguracja projektu. `desired` to
zaakceptowany cel albo skonfigurowane rozmieszczenie, jeśli żaden cel nie
został zaakceptowany. Uwzględniaj to rozróżnienie w automatyzacji.

Przenośny dokument v1 jest celowo niewielki:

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

Nazwy muszą wskazywać włączone aplikacje. Nieznane pola, poświadczenia osadzone
w dokumencie, zduplikowane węzły lub aplikacje, nieprzypisane aplikacje oraz
nieprawidłowe zależności są odrzucane. Zależność startowa `dependsOn` pozostaje
lokalna: nie staje się weryfikacją gotowości między hostami przez samo
umieszczenie jej celu w innym miejscu. Pole `port` węzła to port RPC demona, a
nie port bazy danych, usługi Redis ani bramy.

## Trwałość i ograniczenia {#durability-and-limits}

Szkice, zaakceptowane cele oraz powiązany rekord akceptacji korzystają z
lokalnego magazynu SQLite demona. Porównanie rewizji i akceptacja współdzielą
natychmiastową transakcję z trwałością FULL WAL. Jest to trwałość lokalna, a
nie konsensus wielu kontrolerów ani gwarancja na wypadek utraty maszyny i jej
dysku. Wykonuj kopie zapasowe stanu demona w ramach odzyskiwania płaszczyzny
sterowania.

Okno ostatnich planów mieści dwadzieścia planów. Powtórzenie zachowanego
zaakceptowanego planu zwraca jego poprzedni wynik; identyfikator planu
usunięty z okna jest odrzucany i nigdy nie jest wykonywany ponownie.
Nieaktualny, wygasły lub nieprawidłowy niezaakceptowany plan nie może zmienić
celu. Audyt PostgreSQL jest dodatkowym przeszukiwalnym rejestrem; nie jest on
źródłem prawdy rozstrzygającym, czy lokalna akceptacja została zatwierdzona.

Obecny egzekutor obsługuje podzbiory aplikacji dla poszczególnych węzłów za
pośrednictwem istniejącej konfiguracji stosu. Jawna lista `nodes[].apps` ma
pierwszeństwo przed etykietami ról; pusta lista nie przydziela żadnych procesów
aplikacji. W przypadku jej pominięcia węzły klastra z rolą `database` lub
`cache` zachowują domyślne ustawienie wyłącznie dla infrastruktury; pozostałe
rozmieszczenia zachowują domyślne uruchamianie wszystkich aplikacji. Planista,
obserwator i egzekutor współdzielą te reguły. Deklaracje infrastruktury nadal
są udostępniane na każdym zadeklarowanym węźle. To **nie** jest selektywne
rozmieszczanie usług, replikacja istniejących baz danych ani automatyczne
przenoszenie ich wolumenów.

Zmiana etykiety roli węzła nie tworzy klastra baz danych. Zastąpienie hosta w
celu nie uprawnia do przejęcia tożsamości węzła zapisującego. Operacje te
wymagają kontraktów zasobów, wykonania, izolacji (fencing) oraz odzyskiwania
danych opisanych w projekcie płaszczyzny sterowania.
