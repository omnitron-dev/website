---
id: "pl/omnitron/automation"
slug: "/pl/docs/omnitron/automation"
title: "Automatyzacja Xec"
description: "Twórz, weryfikuj, uruchamiaj i inspekcjonuj ograniczone potoki Xec z poziomu Console oraz CLI."
locale: "pl"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Automatyzacja Xec {#xec-automation}

Użyj sekcji **Pipelines** w Console, aby utworzyć automatyzację, przejrzeć jej kod źródłowy oraz cele, uruchomić ją z parametrami i sprawdzić każdy krok. Definicje należą do demona. Od wersji 0.4.13 wybranie projektu lub stosu wyświetla definicje, których kroki wydania lub wdrożenia są w niego wycelowane. Uruchomienia korzystają z celów zapisanych w momencie przyjęcia żądania. Przestrzeń robocza Omnitron zawiera definicje wyłącznie powłokowe oraz starsze uruchomienia bez zapisanych celów. Backend weryfikuje uprawnienia operatora przy każdej operacji. CLI wywołuje tę samą usługę `OmnitronPipelines`. Omnitron odpowiada za autoryzację, trwały stan uruchomień oraz prezentację; `@xec-sh/ops` odpowiada za graf wykonania, ponowienia i anulowanie; `@xec-sh/core` odpowiada za lokalne i zdalne (SSH) wykonywanie procesów.

Ten mechanizm wykonawczy jest przeznaczony dla zaufanych administratorów. Osobny proces potomny zapobiega blokowaniu pętli zdarzeń JavaScript demona przez skrypt, ale **nie** izoluje go w piaskownicy pod względem systemu plików, sieci ani uprawnień systemu operacyjnego. Nie udostępniaj niezaufanemu agentowi lokalnego gniazda demona ani tego mechanizmu wykonawczego. Zobacz [projekt integracji agentów](./agents.md).

W Omnitron 0.4.15 edytor zależności w Console pozwala łączyć kroki potoku oraz przeglądać ich poprzedników za pomocą klawiatury. Zapisuje on te same krawędzie `dependsOn`, które odczytuje CLI, a serwer weryfikuje graf przed zapisem. Kryteria akceptacji dla dodatkowych operacji przepływów pracy i trwałych oczekiwań znajdują się w dokumencie [kontrakt środowiska uruchomieniowego workflow](./workflow-runtime.md).

Aby obsługiwać zdarzenia miejsca na dysku, progi, lokalne powiadomienia oraz przekazywanie zadań członkowi Studio, otwórz **Flows**. Przepływ może zażądać przeglądu lub uruchomić już zatwierdzony potok typu release-only. [Przepływy zdarzeń](./flows.md)

## Pierwsza automatyzacja {#first-automation}

Zapisz ten plik jako `inspect.json`, zastępując katalog roboczy istniejącym katalogiem projektu:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Dodatkowe wyspecjalizowane polecenia potoków obejmują
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` oraz
`omnitron pipeline qualify-recovery <verifier> <input>` do weryfikacji kopii zapasowych
i kwalifikacji odzyskiwania po migracji.

Plik `parameters.json` zawiera obiekt JSON, na przykład `{"label":"candidate"}`. Prywatne pliki parametrów należy trzymać poza kontrolą wersji. Wartości parametrów są przesyłane jako dane i w historii uruchomień są reprezentowane jako `[provided]`. Nie czyni to jednak celowego wypisywania ani kopiowania sekretu bezpiecznym.

Każde polecenie potoku obsługuje globalną flagę `--json` lub zmienną `OMNITRON_OUTPUT=json`. Pomyślne żądania wypisują jeden obiekt `{ok: true, data: ...}` na stdout; błędy żądań wypisują `{ok: false, error: ...}` na stderr. Żądanie statusu dla uruchomienia zakończonego błędem, anulowanego lub przerwanego nadal zwraca jego rekord z kodem wyjścia 1.

Aby zaktualizować istniejącą automatyzację bez zastępowania jej tożsamości ani historii uruchomień, najpierw sprawdź jej definicję oraz pole `revision` w `omnitron --json pipeline list`, a następnie uruchom:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Aktualizacja porównuje tę rewizję wewnątrz transakcji bazodanowej. Jeśli inny edytor zmienił definicję, zapis zakończy się niepowodzeniem bez nadpisania cudzej pracy. Console wysyła rewizję wczytaną w momencie otwarcia edytora i w razie konfliktu zachowuje Twój szkic. Otwórz ponownie bieżącą definicję i uzgodnij obie edycje przed ponownym zapisaniem. Gdy nazwy są niejednoznaczne, używaj identyfikatorów.

## Trwałe żądania {#durable-requests}

**Dostępne od wersji Omnitron 0.4.13.**
Przed użyciem tych poleceń zaktualizuj jednocześnie kontroler i jego klientów.
Nowi klienci wymagają metod `prepareRun` i `startRun`; nie przełączają się po cichu
na nieidempotentny punkt końcowy wykonania starszego demona.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Użyj `omnitron pipeline start`, aby przyjąć zapisane żądanie. Wygeneruj i zachowaj
UUID przed wysłaniem. Przygotowanie zapisuje jedno żądanie w stanie
`awaiting-review`, powiązane z rewizją definicji oraz prywatnym zobowiązaniem
z kluczem wobec jego parametrów. Nie wykonuje ono żadnych poleceń i nie zajmuje
żadnego workera. Odczytaj `review.digest` z tego rekordu, zweryfikuj definicję,
a następnie uruchom to samo ID z tym samym skrótem (digest) i tymi samymi
parametrami. Wartości parametrów należy podać ponownie; nie są one kopiowane do
rekordu przyjęcia. Zatwierdzenia może dokonać inny administrator; potwierdzenie
odróżnia `triggeredBy` od `startedBy`.

Console używa tej samej sekwencji: **Run → Prepare request → Run automation**.
Zamknięcie okna dialogowego zachowuje oczekujące żądanie w historii. Otwórz je
ponownie przez **Review request** lub anuluj bez rozpoczynania pracy. MCP
udostępnia te same operacje: `pipeline.prepare`, `pipeline.start` oraz
`pipeline.status`. Pozostają one narzędziami administracyjnymi, a nie piaskownicą
dla niezaufanych agentów.

Warunkowa aktualizacja bazy danych przejmuje żądanie dokładnie raz. Jeśli odpowiedź
zostanie utracona, odpytaj jej ID lub powtórz `start` z tym samym skrótem i
parametrami. Zakończone potwierdzenie pozostaje możliwe do odzyskania po restarcie
demona. Powtórzenie żądania z innym potokiem, rewizją lub zestawem parametrów
zostanie odrzucone. Edycja definicji unieważnia nierozpoczęty przegląd; należy
przygotować nowe żądanie dla nowej definicji.

Zarejestrowane projekty wydań mają limit dwóch uruchomień w ramach limitu ośmiu
uruchomień demona. Potoki powłokowe i TypeScript bez przypisanego zakresu dzielą
osobny budżet dwóch uruchomień. Oczekujący przegląd nie zajmuje żadnego slotu,
dzięki czemu inny projekt może zakończyć się niezależnie. Odrzucenie z powodu
braku pojemności pozostawia pierwotne żądanie w stanie oczekiwania na przegląd;
nie tworzy zastępczego polecenia ani nie kolejkuje po cichu nieograniczonego
zadania.

## Wznawianie przerwanego grafu {#continue-an-interrupted-graph}

Omnitron prywatnie przechowuje dokładną przyjętą definicję. Zmiana edytowalnej
automatyzacji nie zmienia istniejącego uruchomienia. Po przerwaniu:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` sprawdza dowody po stronie odbiorcy; `omnitron pipeline resume` wznawia zweryfikowany punkt kontrolny.
Sekcja `recovery` zawiera listy kroków `completed`, `pending` oraz `blocked`.
Przed wznowieniem odczytaj jej bieżący `digest`. Potwierdzone kroki nigdy nie
zostaną uruchomione ponownie. Kroki bez utrwalonego rekordu wysłania są
kontynuowane w istniejącym grafie Xec. Rozpoczęte operacje powłoki, TypeScript
oraz skompilowanych punktów wejścia o nieznanych skutkach blokują kontynuację;
nie istnieje niebezpieczna operacja „wymuś sukces”. Uzgadnianie jest po stronie
odbiorcy operacją tylko do odczytu i aktualizuje wyłącznie lokalne dowody. Podaj
oryginalne parametry; zapisane prywatne zobowiązanie odrzuci inne wartości.
Powtórzenie tego samego wznowienia zwraca istniejące potwierdzenie. Nieaktualny
punkt kontrolny jest odrzucany.

Console udostępnia w szczegółach uruchomienia akcje **Inspect remote receipts**
oraz **Continue remaining steps**. MCP używa `pipeline.reconcile` oraz
`pipeline.resume` z tymi samymi kontrolami przeglądu i uprawnień. Jest to
odzyskiwanie na granicy kroków, a nie wznawianie stosów JavaScript ani dowolnych
skryptów w połowie wykonania. Historia definicji nie zamraża dowolnego katalogu
roboczego. Zapieczętowane kroki wydań zachowują oddzielną weryfikację ładunku.
Deduplikacja kończy się po usunięciu końcowej historii uruchomień.

## Uzgadnianie zdalnego wdrożenia {#reconcile-a-remote-deployment}

Krok wdrożenia wywołuje standardowy cykl życia stosu ProjectService, w tym jego
weryfikacje wydania, blokady oraz transport do węzłów. Przed zapisaniem tego kroku
uzyskaj skrót manifestu wydania oraz przegląd zachowania danych (preservation
review) ze zwykłego przepływu pracy stosu:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Zastąp oba symbole zastępcze skrótów zweryfikowanymi wartościami. Celem musi być
stos zdalny lub klastrowy. Nadpisania powłoki, środowiska, katalogu roboczego
oraz ponowień są zabronione: natywne wdrożenie zarządza tą mechaniką. Użyj
zaawansowanego edytora JSON lub `pipeline save`; edytor wizualny zachowuje cel.

Przed wysłaniem uruchomienie utrwala oczekiwany zestaw węzeł/aplikacja/artefakt.
Po utracie odpowiedzi uzgadnianie odczytuje świeże potwierdzenia
**verified-launch** z każdej oczekiwanej repliki. Weryfikuje wydania producenta
i konsumenta, manifest, artefakt, dowody zainstalowanego drzewa plików oraz
bieżący stan aplikacji. Brakujące repliki, zmienione rozmieszczenia, zmodyfikowane
ładunki oraz nieosiągalne węzły pozostają niepotwierdzone. Samo wybrane wydanie
i pliki na dysku nie mogą potwierdzić działającego wdrożenia.

Pasująca obserwacja ma podstawę `observed-target`: pożądane wydanie jest teraz
uruchomione, ale nie dowodzi to, które żądanie spowodowało jego start ani że
dowolne efekty biznesowe zakończyły się powodzeniem. Uzgadnianie nigdy nie
przeprowadza ponownego wdrożenia. Gdy wszystkie potwierdzenia będą się zgadzać,
przejrzyj nowy skrót odzyskiwania i kontynuuj zależne kroki. Anulowanie
zatrzymuje kolejne kroki i czeka na zakończenie już wysłanej operacji
natywnej; nie cofa wdrożenia. Wysyłka outbox między kontrolerami, uzgadnianie
dowolnych konektorów oraz efekty biznesowe dokładnie-raz pozostają poza zakresem.

## Kroki i cele {#steps-and-targets}

| Pole | Znaczenie |
| --- | --- |
| `name` | Unikalny klucz w grafie, 1–80 liter, cyfr, `_`, `.` lub `-` |
| `kind` | Domyślnie `shell`; `xec` dla TypeScript; `release` dla przypiętego skompilowanego punktu wejścia; `deploy` dla zweryfikowanego zdalnego stosu; `build-issuer` jako krok 0 przypiętego przepływu budowania (po którym następują zależne lokalne kroki `xec` bez ponowień) |
| `run` | Kod źródłowy powłoki lub skrypt TypeScript; brak dla kroków release/deploy |
| `target` | Release: projekt, stos, aplikacja, artefakt i punkt wejścia; deploy: projekt, stos, ID wydania, manifest oraz przegląd zachowania danych |
| `args` | Tylko dla kroku release: dosłowne ciągi argumentów |
| `cwd` | Istniejący katalog roboczy; importy modułów są rozwiązywane względem niego |
| `nodeId` | ID zarejestrowanego węzła; pominięcie lub `local` wybiera maszynę lokalną |
| `dependsOn` | Nazwy kroków, które muszą zakończyć się wcześniej |
| `timeout` | Limit czasu kroku w milisekundach; domyślnie pięć minut, maksymalnie 24 godziny |
| `retries` | Dodatkowe próby, 0–5; używaj wyłącznie z powtarzalnymi operacjami |
| `env` | Jawne wpisy środowiska |
| `condition` | Proste wyrażenie na parametrach, takie jak `params.enabled` lub `params.stage == 'test'` |

Skrypt Xec otrzymuje `params`, `$` dla poleceń lokalnych oraz `$target` dla wybranego celu. TypeScript działa w lokalnym procesie potomnym; wybranie zdalnego węzła nie przenosi tego interpretera na węzeł. Do zdalnych poleceń użyj `$target`. Serwer pobiera poświadczenia SSH z rejestru węzłów oraz sejfu i wymaga zaufanego klucza hosta. Przeglądarka nigdy nie otrzymuje poświadczeń.

Kroki powłoki otrzymują parametry jako JSON w zmiennej `OMNITRON_PARAMS`. Podstawianie `{{parameter}}` w kodzie źródłowym jest odrzucane. Nieobsługiwane warunki oraz wyzwalacze cron/webhook są odrzucane zamiast być po cichu ignorowane; to wydanie obsługuje wyzwalacze ręczne. Xec weryfikuje cały graf zależności przed wykonaniem jakiegokolwiek kroku.

Od Omnitron 0.3.5 z Xec Ops 0.11.4 kroki powłoki SSH otrzymują zadeklarowane środowisko oraz `OMNITRON_PARAMS`. Lokalne wywołania zwrotne nadal mogą odczytywać środowisko kontrolera. Poświadczenia i ścieżki należy konfigurować na węźle, który jest ich właścicielem.

## Wykonywanie przypiętego wydania {#execute-a-pinned-release}

Użyj `kind: 'release'`, gdy operacja musi uruchomić skompilowany element zainstalowanego
wydania aplikacji. Definicja przypina artefakt producenta oraz punkt wejścia względem
pakietu. Omnitron weryfikuje wybraną instalację i korzysta z środowiska Node rezydującego
właściciela wykonania za pośrednictwem istniejącego egzekutora Xec. Definicja nie zawiera
żadnej fizycznej ścieżki instalacji ani ścieżki interpretera.

Wywołujący uruchomiony w swoim zarejestrowanym skompilowanym punkcie wejścia może uzyskać
tożsamość producenta poprzez publiczne API środowiska uruchomieniowego:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` rejestruje `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`,
`projectCommit` oraz `frameworkCommit`. Zaimportowany artefakt zachowuje swojego producenta;
uruchomienie osobno rejestruje wybrane wydanie konsumenta. Punkt wejścia musi być
fizycznym, skompilowanym elementem JavaScript należącym do tego samego zweryfikowanego domknięcia.
Argumenty są literałowymi elementami tablicy; parametry pozostają w formacie JSON w zmiennej `OMNITRON_PARAMS`.

Przygotuj i wybierz wydanie poprzez standardowy cykl życia stosu przed dopuszczeniem
potoku. Dopuszczenie ponownie sprawdza instalację, tożsamość źródła, wybrane wydanie,
deklarację, środowisko oraz powiązanie z natywnym właścicielem przed każdą próbą.
Nie instaluje ono ani nie przygotowuje brakującego artefaktu, nie udostępnia infrastruktury,
nie zmienia wyboru wydania ani nie uruchamia aplikacji. Ten kontrakt obsługuje lokalne
stosy o niezależnej własności; zdalne cele wydań są odrzucane. Zachowuje on dopuszczonego
właściciela na czas trwania uruchomienia. Powtarzana pełna weryfikacja może być kosztowna
w przypadku dużych domknięć.

Użyj standardowych poleceń zapisu/uruchamiania potoków lub zaawansowanego edytora JSON
w Console. Zapisanie zachowuje cel oraz argumenty. Zmiana właściciela może zmienić
zweryfikowaną fizyczną instalację bez zmiany logicznej definicji, identyfikatora ani
historii; wybór innego producenta wymaga jawnej, zweryfikowanej aktualizacji.
Szczegóły uruchomienia pokazują dla każdej próby artefakt, drzewo instalacji, plik
wykonywalny, cel, czas życia natywnego właściciela, identyfikator procesu oraz odcisk
środowiska. Wartości zmiennych środowiskowych nie są kopiowane do tego dowodu.

Krok wydania nie może ustawiać `PATH`, `NODE_OPTIONS` ani `NODE_PATH`. Zweryfikowana
aplikacja dostarcza swoje opcje Node dotyczące wyłącznie zasobów. Dziedziczone lub
zadeklarowane zmienne sterujące loadera `LD_*` oraz `DYLD_*` są odrzucane; ścieżki
bibliotek systemu Linux są wyprowadzane wyłącznie ze zweryfikowanego domknięcia. `cwd`
musi być bezwzględnym katalogiem fizycznym, a dane wyjściowe aplikacji powinny trafiać
poza niezmienną instalację.

## Przegląd i uprawnienia {#review-and-authority}

Każda publiczna metoda potoku wymaga uprawnień `admin`. Wywołanie ponownie weryfikuje sesję użytkownika, w tym aktualną rolę jego konta. Wrażliwe mutacje muszą zapisać intencję audytu przed wejściem w życie; nieudany zapis audytu blokuje operację. Gniazdo Unix dostępne wyłącznie dla właściciela pozostaje interfejsem administracyjnym autoryzowanym przez system operacyjny.

Przegląd uruchomienia pokazuje źródło, nazwę i identyfikator celu, katalog roboczy, zależności, ponowienia, warunek oraz środowisko. Rozwiń każdy krok przed jego dopuszczeniem.

Definicja zawiera pole `revision` będące skrótem SHA-256. Console przesyła rewizję wyświetlaną do przeglądu; CLI pobiera wybraną definicję bezpośrednio przed dopuszczeniem. Bezpośredni wywołujący RPC oraz MCP muszą podać `expectedRevision` zarówno przy wykonywaniu, jak i przy aktualizacjach. Jeśli źródło, cele, środowisko lub inne zapisane pola definicji uległy zmianie, dopuszczenie kończy się niepowodzeniem przed wstawieniem uruchomienia. Jest to optymistyczna kontrola współbieżności, a nie odrębny wieloosobowy przepływ zatwierdzania.

Historia dla każdego kroku rejestruje skrót dopuszczonej definicji, identyfikator celu, aktora, próby, czasy, wynik oraz ograniczone strumienie stdout/stderr. Nowe dopuszczenia prywatnie zachowują zserializowaną definicję na potrzeby odzyskiwania na granicach kroków. Nie archiwizują one dowolnych katalogów roboczych ani nie rozwiązują nieznanych efektów zewnętrznych.

## Aktualizacja istniejących integracji {#upgrading-existing-integrations}

Podczas aktualizacji kontraktu potoków dokonaj przeglądu zapisanych definicji oraz ich wywołujących:

- Nazwy kroków są stabilnymi identyfikatorami składającymi się z 1–80 liter, cyfr, podkreśleń, kropek lub łączników. Zaktualizuj odniesienia do zależności podczas zmiany nazwy kroku.
- Bezpośredni wywołujący RPC pobierają definicję i przekazują jej pole `revision` jako `expectedRevision`. Przed aktualizacją wymagaj `conditionalUpdates: true` w tej odpowiedzi; starsze demony ignorują dodatkowe pola żądania i nie potrafią wymusić warunku wstępnego aktualizacji. Cykliczny operator powinien przypiąć przejrzaną rewizję i przerwać zlecanie po wystąpieniu konfliktu do czasu przejrzenia zmiany przez operatora; nie wolno mu automatycznie akceptować nowszej definicji.
- Zastąp interpolację źródła parametrami danych i usuń nieobsługiwane deskryptory wyzwalaczy. Istniejące zewnętrzne harmonogramy mogą nadal zlecać uruchomienia ręczne.
- Nowe integracje powiązane z wydaniami używają `kind: 'release'` oraz tożsamości artefaktu producenta. Właściciel rozwiązuje fizyczny plik wykonywalny. Istniejące definicje powłoki porównujące ścieżki bezwzględne lub wygenerowane wartości `PATH` wymagają osobno przejrzanego wywołującego oraz jawnej, warunkowej aktualizacji definicji; ten kontrakt szkieletu nie przepisuje ich automatycznie.

Zwaliduj zaktualizowane definicje przed włączeniem cyklicznego zlecania. Ponowna rejestracja definicji jest oddzielona od wykonywania jej kroków wdrożenia lub publikacji.

Przypięta aplikacja cykliczna nie przypina automatycznie programów uruchamianych przez kroki powłoki. Spakuj jednorazowe punkty wejścia razem z aplikacją i użyj celu wydania dla tych skompilowanych elementów. Utrzymuj katalogi z danymi mutowalnymi oddzielnie. Dyspozytor musi wymagać przejrzanego celu, argumentów, środowiska oraz rewizji. Przejście na innego producenta wymaga jawnej, warunkowej aktualizacji definicji; nie wolno mu po cichu akceptować zmienionego potoku ani kompilować narzędzia pomocniczego z roboczej kopii deweloperskiej podczas uruchomienia produkcyjnego.

## Postęp i niepowodzenia {#progress-and-failure}

Console pokazuje stany poszczególnych kroków, czas trwania, liczbę prób, kody wyjścia oraz dane wyjściowe. Otwórz uruchomienie, aby zobaczyć szczegóły; tabela historii pobiera podsumowania bez pobierania danych wyjściowych każdego uruchomienia. Nieudane odświeżenie jest wyświetlane jako nieaktualne dane. W wąskich oknach szczegóły wykorzystują cały obszar widoku, a długi kod lub dane wyjściowe pozostają w swoim obszarze przewijania.

`omnitron pipeline cancel <run-id>` najpierw zapisuje stan `cancelling`, wysyła sygnał do aktywnych zadań i oczekuje na zakończenie egzekutora przed zwróceniem `{ success, status?, unconfirmed? }`. Anulowanie nie cofa zdalnych zapisów ani nie dowodzi, że odłączony proces zdalny został zatrzymany; kroki zależne nie są uruchamiane po anulowaniu. Jeśli odpowiedź RPC anulowania zostanie utracona lub zakończy się niepowodzeniem, CLI oraz Console uzgadniają stan, odczytując oryginalne uruchomienie przez `getRunStatus` bez automatycznego ponawiania (`pipeline cancel` zwraca `{ runId, outcome: 'unconfirmed', observedStatus }` i kończy pracę z kodem `1`). `pipeline status` oraz historia i szczegóły uruchomień w Console ostrzegają operatorów o konieczności weryfikacji zdalnej pracy przy uruchomieniach o statusach `cancelling`, `cancelled` oraz `interrupted`. Restart demona oznacza niedokończone uruchomienia jako `interrupted`; nigdy nie odtwarza operacji automatycznie. Zbadaj efekty zewnętrzne przed ponownym uruchomieniem przerwanego zadania.

Każdy zdalny krok trwale zapisuje `remoteOutcome: 'unconfirmed'` przed wysłaniem, przerywa ponowienia w przypadku niepewności lub awarii i przechodzi do `remoteOutcome: 'completed'` dopiero po potwierdzonym zakończeniu (`exitCode >= 0`, `exitCode === 0` dla `xec`, bez przerwania i bez sygnału). `pipeline status` wypisuje `· remote command <unconfirmed|completed>` dla każdego kroku. Uruchomienia zawierające dowolny krok z `remoteOutcome === 'unconfirmed'` wymuszają status `interrupted` w kompilacjach wystawcy, blokują kontynuację i odzyskiwanie kroków (`completedStep`/`recoverableStep`) oraz wstrzymują `releaseBuild` i potwierdzenia odbioru wdrożenia w CLI, Console (`Unconfirmed` w aktywności wdrożeń), `preparationFromRun` i `deploymentConfirmed`.

Próby wydań przechowują dowody wykonania o wartości `prepared`, `started`, `completed`
lub `unconfirmed`. Jeśli wykonanie się rozpoczęło, ale jego powiązanie lub trwałe
zakończenie nie mogą zostać potwierdzone, próba otrzymuje status `unconfirmed`, a
automatyczne ponowienia są odrzucane. Odzyskiwanie oznacza niedokończone próby
prepared/started jako niepotwierdzone, zachowując próby ukończone. Brak potwierdzenia
uruchomienia procesu nie dowodzi, że żaden efekt nie wystąpił. Sprawdź efekty przed
jawnym ponownym uruchomieniem. Dowód właściciela jest obserwacją, a nie dzierżawą procesu
systemu operacyjnego ani gwarancją wykonania dokładnie raz.

Lokalne grupy procesów oraz kanały SSH Xec uczestniczą w anulowaniu. Polecenie, które celowo odłącza proces zdalny, może przetrwać swój kanał SSH; zamknięcie kanału nie stanowi dowodu, że wszystkie zdalne efekty uboczne ustały. W przypadku długotrwałych usług korzystaj z zarządzanych zadań Omnitron lub jawnie odwracalnego playbooka.

## Własność SSH i niepewne efekty {#ssh-ownership-and-uncertain-effects}

Omnitron odpowiada za autoryzację, zaufane tożsamości węzłów, trwały stan operacji,
audyt oraz prezentację. Xec odpowiada za uwierzytelnianie SSH, weryfikację hostów,
ponowne użycie połączeń, kanały, SFTP, przekierowywanie oraz anulowanie. Aplikacje
muszą korzystać z API Xec oraz jego publicznych typów, zamiast importować jego
bibliotekę transportową lub dodawać równoległą pulę połączeń.

Xec 0.12 odróżnia `outcome-unknown` od znanego niepowodzenia polecenia: utrata
odpowiedzi po wysłaniu nie dowodzi, czy operacja się wykonała. Granica wykonania
odrzuca automatyczne ponowne odtworzenie i udostępnia `recoverable: false`. Przed jawnym
ponowieniem zbadaj efekt zdalny lub uzgodnij potwierdzenie operacji. Przerwanie SFTP
może pozostawić niekompletny plik docelowy; funkcje pomocnicze wysyłania i pobierania
nie są atomowymi transakcjami wdrożeniowymi. Trwały model operacji Omnitron musi
zachowywać to rozróżnienie zarówno w CLI, jak i w Console.

[Lista kontrolna wydania](./release-readiness.md) odróżnia tego zweryfikowanego
kandydata źródłowego od zachowania zainstalowanej floty. Publikacja zależności oraz
skoordynowana aktywacja pozostają odrębnymi krokami. Istniejące aplikacje nie
potrzebują bezpośredniej zależności od transportu SSH.

## Limity zasobów {#resource-bounds}

| Zasób | Limit |
| --- | --- |
| Kroki na definicję | 32 |
| Aktywne uruchomienia na demona | 8 |
| Równoległe kroki na uruchomienie | 4 |
| Kod źródłowy na krok | 128 KiB |
| Parametry | 64 skalarne wartości JSON, łącznie 16 KiB |
| Zachowane stdout/stderr | 32 KiB na strumień i krok |
| Żądanie historii | Maksymalnie 200 podsumowań |

Zapisywanie danych wyjściowych jest dławione i oczekiwane, stosując mechanizm backpressure zamiast uruchamiania nieograniczonych zapisów do bazy danych. Strumień SSH w Xec respektuje mechanizm backpressure dla zapisu i unika drugiego nieograniczonego przechwytywania. Historia jawnie zgłasza obcięcie danych. Znane wartości parametrów i poświadczeń oraz bloki kluczy prywatnych są maskowane; maskowanie działa w trybie best effort i nie zastępuje izolacji sekretów.

Demon udostępnia liczniki uruchomień oraz histogramy czasu trwania o ograniczonych etykietach poprzez istniejącą ścieżkę metryk Titan. Kod, parametry użytkownika oraz identyfikatory uruchomień nie są etykietami metryk. Zobacz [Obserwowalność](./observability.md), aby dowiedzieć się, jak odpytywać sygnały, oraz [Dostęp do Console](./access.md), aby sprawdzić efektywne uprawnienia.
