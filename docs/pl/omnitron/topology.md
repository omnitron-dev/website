---
id: "pl/omnitron/topology"
slug: "/pl/docs/omnitron/topology"
title: "Obszar roboczy topologii"
description: "Sprawdzaj fizyczne rozmieszczenia i skonfigurowane połączenia, przeglądaj zmiany celu oraz oddzielaj intencję docelową od wykonania w środowisku uruchomieniowym."
locale: "pl"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Obszar roboczy topologii {#topology-workspace}

Skorzystaj z widoku **Topology**, aby odpowiedzieć na trzy pytania: co zostało
zadeklarowane, gdzie działa oraz jakie dowody potwierdzają każde połączenie.
Użyj widoku **Workspace**, aby zaprojektować i przejrzeć docelowe rozmieszczenie
dla projektu i stosu.

:::note{title="Granica wykonania"}
Obszar roboczy zapisuje intencję docelową. **Accept target** oraz
`omnitron topology apply` nie zmieniają wykonywalnej konfiguracji projektu, nie
uruchamiają ani nie zatrzymują aplikacji, nie migrują danych i nie wpływają na
automatyczne wznawianie. Zwykłe wdrażanie stosów nadal korzysta ze stosów
skonfigurowanych w projekcie. Cel nie jest zatwierdzoną migracją w środowisku
uruchomieniowym.

Automatyczne zastępowanie węzłów, harmonogramowanie floty uwzględniające zasoby
oraz przełączanie awaryjne baz danych opisano w [projekcie odpornej płaszczyzny
sterowania](./resilient-control-plane.md). Zapisanie celu nie włącza tych
mechanizmów.
:::

## Odczytywanie mapy infrastruktury {#read-the-infrastructure-map}

Globalna mapa łączy rzeczywistą inwentaryzację procesów i kontenerów tego demona
ze zdalnymi obserwacjami stosów w zarejestrowanych projektach. Wybór projektu lub
stosu zawęża ten widok. Karty replik mają tożsamość fizycznego węzła: dwa węzły
uruchamiające tę samą aplikację pozostają odrębnymi rozmieszczeniami.

| Dowód | Znaczenie |
| --- | --- |
| Obserwacja procesu | Właścicielski demon odpowiedział informacją o tym procesie i jego stanie |
| Obserwacja kontenera | Właścicielskie środowisko uruchomieniowe zwróciło stan i kondycję tego kontenera |
| Skonfigurowany punkt końcowy | Konfiguracja uruchomieniowa aplikacji wskazuje ten adres docelowy |
| Zadeklarowana zależność | Aplikacja deklaruje zależność startową |
| Nieznana obserwacja | Nie udało się odczytać tego źródła; brak ani awaria nie zostały udowodnione |

Połączenia wyprowadzone z konfiguracji nie oznaczają faktycznego ruchu na żywo.
Punkt końcowy loopback łączy się wyłącznie z usługą na tym samym węźle fizycznym.
Niejednoznaczny punkt końcowy nie jest arbitralnie podłączany do pierwszej pasującej
bazy danych. Zatrzymany kontener nie jest uznawany za zdrowy tylko dlatego, że jego
ostatnia kontrola stanu zakończyła się powodzeniem.

Zdalne obserwacje zachowują błędy per węzeł oraz czasy obserwacji. Nieosiągalna
replika nie wymazuje zdrowej repliki, nie zmienia się w pustą inwentaryzację ani
nie liczy się jako potwierdzenie zatrzymania aplikacji. Logiczne podsumowania
aplikacji mogą być zdegradowane, podczas gdy inspektor węzła wyjaśnia, którego
rozmieszczenia nie udało się odczytać.

Przeciąganie grafu zmienia jedynie układ widoku. Wyszukiwanie, widok grafu/listy,
inspektor połączeń oraz [nawigacja klawiaturowa](./console.md#topology) pozostają
dostępne bez edytowania intencji wdrożeniowej.

## Izolacja usług aplikacji {#application-service-isolation}

Topologia procesów to lokalny graf RPC wewnątrz jednego uruchomienia aplikacji.
Każda aplikacja deklarująca `topology.expose` lub `topology.access` otrzymuje
własny natywny kontekst Netron oraz prywatne gniazdo nasłuchujące Unix, należące
do rezydującego właściciela procesu. Przestrzeń nazw zarządzania backendu jest
oddzielna.

Dwa projekty, stosy lub instancje mogą udostępniać tę samą nazwę i wersję usługi
bez współdzielenia dostawcy. Na przykład `sample/dev/quotes` oraz
`sample/test/quotes` mogą jednocześnie udostępniać `CollectorWorker`; każdy
konsument rozwiązuje workera własnej aplikacji poprzez
`createToken('topology:CollectorWorker')`. Nie jest wymagana zmiana nazw usług ani
dodatkowa konfiguracja przestrzeni nazw.

W obrębie jednej aplikacji każda para nazwy i wersji usługi ma jednego
zadeklarowanego dostawcę. Drugi dostawca powoduje błąd uruchamiania; Omnitron
nigdy nie zastępuje innego dostawcy po cichu. Proxy puli zachowują równoważenie
obciążenia PM, a proxy typu singleton rozwiązują bieżący proces potomny po
restarcie bez zastępowania definicji usług u konsumentów.

Te same ograniczone sprawdzenia wykrywania dotyczą pul oraz pojedynczych
procesów. Aplikacja pozostaje w stanie `starting`, dopóki nie uruchomią się jej
zadeklarowane procesy potomne i nie zakończy się publikacja dostawców; sam gotowy
proces potomny nie może ogłosić nieukończonej aplikacji jako dostępnej online.
Brakujące usługi możliwe do wywołania, nieprawidłowe metadane oraz błędy RPC
zachowują nazwy aplikacji i dostawcy w komunikacie błędu uruchamiania. Inspekcja
CLI oraz szczegóły aplikacji w Console odczytują ten sam zapisany błąd. Nieudane
uruchomienie zwalnia zasoby tego uruchomienia; niepełne czyszczenie zasobów
pozostaje pod nadzorem właściciela i może zostać ponowione, zamiast być
raportowane jako pomyślne zatrzymanie.

Zatrzymanie lub przebudowanie jednej aplikacji zamyka wyłącznie jej gniazdo
nasłuchujące i jej dostawców. Przekazanie obsługi backendu zachowuje te konteksty
utrzymywane przez właściciela. Istniejące zapieczętowane zestawy SDK aplikacji
nadal korzystają z własnego kontraktu bootstrap oraz interfejsu API
`topology.access`. Starszy właściciel musi zostać zaktualizowany, aby uzyskać tę
izolację; ta możliwość jest raportowana jako `applicationTopology@1`, a
aktualizacja właściciela wymaga zaplanowanego restartu aplikacji.

Celowe połączenia z publicznymi usługami innej aplikacji używają jawnego punktu
końcowego Netron. Zwykłe wyszukiwanie sąsiedniej usługi nigdy nie odwołuje się
zastępczo do innej aplikacji ani do gniazda zarządzania. Katalogi Unix mają
uprawnienia `0700`, a gniazda `0600`; oddziela to przestrzenie nazw routingu,
natomiast konta systemu operacyjnego oraz kontenery zapewniają izolację między
wzajemnie niezaufanymi obciążeniami.

## Pokrycie deklaracji {#declaration-coverage}

Otwórz **Declarations** dla wybranego projektu, aby odświeżyć metadane bootstrap
używane przez mapę. Ta akcja administracyjna odczytuje każdy unikalny plik
bootstrap w osobnym procesie i zatwierdza jego deklaracje `requires` oraz
`omnitronConfig` w magazynie SQLite demona. Nie wywołuje hooków cyklu życia
aplikacji ani nie uruchamia stosu. Importy mogą wykonywać zaufany kod projektu:
odświeżanie jest jawną operacją administracyjną, podczas gdy zwykłe odczyty
przeglądającego nigdy nie importują kodu bootstrap.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Okno odczytu jest ograniczone do 30 sekund na plik bootstrap oraz 90 sekund dla
całego projektu. Nieudana lub nieodczytana deklaracja zachowuje swoją poprzednią
migawkę oraz widoczne ostrzeżenie o pokryciu; CLI kończy działanie niezerowym
kodem wyjścia w przypadku częściowych wyników. Odświeżaj dane po przebudowie
aplikacji lub zmianie ich zależności. Przekroczenie limitu czasu HTTP nie oznacza
anulowania operacji: przeładuj mapę, aby sprawdzić zatwierdzone pokrycie przed
ponowieniem próby.

Rozwiń **declarations available** pod paskiem narzędzi, aby sprawdzić źródło i
czas przechwycenia dla każdej aplikacji. Graf JSON oraz `topology show`
udostępniają to samo pokrycie:

| Źródło | Znaczenie |
| --- | --- |
| `entry` | Brak pliku bootstrap; zależności pochodzą ze skonfigurowanego punktu wejścia aplikacji |
| `launch` | Deklaracja przechwycona przez właściciela wykonania podczas ładowania tej aplikacji |
| `snapshot` | Trwała deklaracja z jawnego odświeżenia lub przygotowania stosu |
| `memory` | Metadane kompatybilności dostępne wyłącznie w poprzedniej pamięci podręcznej lub punkcie kontrolnym procesu |
| `missing` | Deklaracje bootstrap są niedostępne; sama jawna konfiguracja nie wystarcza do pełnego pokrycia |

Nowy właściciel przenosi deklaracje uruchomieniowe podczas przekazań obsługi
backendu. Trwałe migawki przetrwają również zimny restart backendu. Graf zgłasza
zmianę lub brak przechwyconego pliku bootstrap bez jego wykonywania. Jego skrót
obejmuje wybrany źródłowy lub skompilowany plik bootstrap, **nie całe drzewo
importowanych zależności**. Migawka nie jest ciągłym obserwatorem kodu ani
dowodem aktywnych połączeń. Awaria, źródło i czas przechwycenia pozostają
widoczne zamiast zamieniać nieznaną zależność w nieobecną. Prywatne rekordy
deklaracji pozostają w magazynie demona; odpowiedzi dla przeglądającego zawierają
oczyszczone tożsamości punktów końcowych, dowody zależności oraz pokrycie — nigdy
wartości zmiennych środowiskowych ani poświadczeń.

## Projektowanie celu {#design-a-target}

1. Wybierz projekt i stos, a następnie otwórz **Workspace**.
2. W sekcji **Placement** wybierz włączone aplikacje projektu, przydzielając im
   węzły z rejestru Fleet (`availableNodes[].draining` oznacza węzły objęte
   blokadą umieszczania w Fleet). Gdy stos deklaruje `capacity`, panel
   **Replica capacity** porównuje skonfigurowane, gotowe i planowane repliki z
   budżetem ruchu oraz oferuje przycisk **Add replicas to draft** dla
   kwalifikujących się węzłów. Cel lokalny nie ma węzłów zdalnych; cel zdalny ma
   jeden; cel klastrowy ma jeden lub więcej.
3. Sprawdź sekcję **Connections**. Środowiska uruchomieniowe usług pochodzą z
   tych samych reguł normalizacji infrastruktury i wiązania co provisioning.
   Nieznana stanowość pozostaje niezweryfikowana; diagram nie daje uprawnień do
   przeniesienia bazy danych.
4. Kliknij **Save draft** lub naciśnij Ctrl/Command+S. Zapis jest chroniony przed
   współbieżną edycją z innej sesji Console lub CLI.
5. Wybierz **Review plan**, aby przejrzeć dodania, usunięcia, metadane węzłów
   przed zmianą i po niej oraz problemy blokujące. Plan jest powiązany z bieżącą
   konfiguracją i rewizją szkicu oraz wygasa po dziesięciu minutach.
6. Kliknij **Accept target**, aby zapisać dokładny identyfikator tego planu. Nie
   zmienia to konfiguracji wdrażania ani restartowania. Wyeksportuj przenośny cel
   za pomocą **Export JSON**.

Przeglądający oraz operatorzy mogą sprawdzać obszar roboczy. Jego modyfikacje
wymagają obecnie roli administratora. Serwer wymusza to samo ograniczenie dla
Console oraz CLI. Definicje aplikacji, wartości zmiennych środowiskowych i
poświadczenia SSH nie są przesyłane w przenośnym dokumencie ani w konfiguracji
stosu widocznej dla przeglądającego.

W razie współbieżnej edycji lub zmiany konfiguracji projektu przeładuj zapisany
cel lub wybierz **Rebase edits**. Operacja rebase ładuje najnowszą bazę,
zachowując lokalnie Twoje zmiany; zapisz je i ponownie przejrzyj plan. Nie scala
ona po cichu ani nie stosuje konfliktującego planu. Zamknięcie edytora z
niezapisanymi zmianami pyta przed ich odrzuceniem. Wąskie okna używają okna
dialogowego na pełną wysokość, z treścią mieszczącą się wewnątrz jego obszaru
przewijania.

## Zgodność z CLI {#cli-parity}

| Polecenie | Wynik |
| --- | --- |
| `omnitron topology refresh` | Jawne administracyjne przechwycenie deklaracji bez restartowania obciążeń (przekaż `--release <id>` wraz z dokładnym stosem, aby sprawdzić przygotowane lokalne wydanie) |
| `omnitron topology capacity` | Porównuje zadeklarowaną politykę `capacity` stosu ze skonfigurowanymi, gotowymi i planowanymi replikami (przekaż `--draft`, aby przygotować kwalifikujące się dodania w szkicu) |
| `omnitron topology show` | Skonfigurowany cel, zaakceptowany cel oraz luki w obserwacjach |
| `omnitron topology export` | Przenośny dokument JSON |
| `omnitron topology draft` | Zapis szkicu chroniony rewizją |
| `omnitron topology plan` | Walidacja oraz wygasający plan do przeglądu |
| `omnitron topology apply` | Akceptacja jawnego identyfikatora planu docelowego; bez wykonania w środowisku uruchomieniowym |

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

Zwykłe `topology export` zapisuje przenośny dokument bezpośrednio. Z flagą
`--json` standardowa koperta CLI zawiera ten dokument w polu `data`; wyodrębnij
go przed importem.

Obszar roboczy JSON zawiera `configured`, `desired`, `draft`, `plans`, `observed`,
opcjonalne `capacity` (`CapacityReport`), dowody usług i zależności oraz
dostępne węzły z rejestru (`availableNodes[]`, w tym `draining`). `configured` to
bieżąca wykonywalna konfiguracja projektu. `desired` to zaakceptowany cel lub
skonfigurowane rozmieszczenie, jeśli żaden cel nie został zaakceptowany. Używaj
tego rozróżnienia w automatyzacji.

Przenośny dokument w wersji v1 jest celowo niewielki:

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
lokalna: nie może stać się gotowością między hostami jedynie poprzez umieszczenie
swojego celu w innym miejscu. Pole `port` węzła jest portem RPC demona, a nie
portem bazy danych, usługi Redis ani bramy.

## Trwałość i ograniczenia {#durability-and-limits}

Wersje robocze, zaakceptowane cele oraz odpowiadający im rekord akceptacji korzystają
z lokalnego magazynu SQLite demona. Porównanie rewizji i akceptacja współdzielą
natychmiastową transakcję z trwałością FULL WAL. Jest to trwałość lokalna,
a nie konsensus między wieloma kontrolerami ani gwarancja ochrony przed utratą
maszyny i jej dysku. Twórz kopie zapasowe stanu demona w ramach odzyskiwania
płaszczyzny sterowania.

Okno ostatnich planów mieści dwadzieścia planów. Ponowne przesłanie zachowanego,
zaakceptowanego planu zwraca jego poprzedni wynik; identyfikator planu usuniętego
z okna jest odrzucany i nigdy nie jest wykonywany ponownie. Nieaktualny, wygasły
lub nieprawidłowy niezaakceptowany plan nie może zmienić celu. Audyt w PostgreSQL
to dodatkowy rejestr z możliwością wyszukiwania; nie jest on autorytatywnym
źródłem informacji o tym, czy lokalna akceptacja została zatwierdzona.

Obecny wykonawca obsługuje podzbiory aplikacji dla poszczególnych węzłów
za pośrednictwem istniejącej konfiguracji stosu. Jawna lista `nodes[].apps` ma
pierwszeństwo przed etykietami ról; pusta lista nie przypisuje żadnych procesów
aplikacji. Gdy lista zostanie pominięta, węzły klastra z rolą `database` lub
`cache` zachowują domyślny tryb wyłącznie infrastrukturalny; pozostałe
rozmieszczenia zachowują domyślne przypisanie wszystkich aplikacji. Planer,
obserwator i wykonawca współdzielą te reguły. Deklaracje infrastruktury są nadal
udostępniane na każdym zadeklarowanym węźle. To **nie** jest selektywne
rozmieszczanie usług, replikacja istniejących baz danych ani automatyczne
przenoszenie ich wolumenów.

Zmiana etykiety roli węzła nie tworzy klastra baz danych. Zastąpienie hosta
w definicji celu nie uprawnia do przejęcia tożsamości zapisującego (writer).
Operacje te wymagają kontraktów dotyczących zasobów, wykonywania, izolacji
(fencing) oraz odzyskiwania danych, określonych w projekcie płaszczyzny sterowania.
