---
id: "pl/omnitron/automation"
slug: "/pl/docs/omnitron/automation"
title: "Automatyzacja Xec"
description: "Twórz, przeglądaj, uruchamiaj i analizuj ograniczone potoki Xec z poziomu Console oraz CLI."
locale: "pl"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Automatyzacja Xec {#xec-automation}

Użyj widoku **Pipelines** w Console, aby utworzyć automatyzację, przejrzeć jej kod źródłowy oraz cele, uruchomić ją z parametrami i sprawdzić każdy krok. Definicje należą do demona. Od wersji 0.4.13 wybranie projektu lub stosu wyświetla definicje, których kroki wydania lub wdrożenia są w niego wycelowane. Uruchomienia korzystają z celów zapisanych w momencie przyjęcia żądania. Przestrzeń robocza Omnitron zawiera definicje wyłącznie powłokowe oraz starsze uruchomienia bez zapisanych celów. Backend weryfikuje uprawnienia operatora przy każdej operacji. CLI wywołuje tę samą usługę `OmnitronPipelines`. Omnitron odpowiada za autoryzację, trwały stan uruchomień oraz prezentację; `@xec-sh/ops` odpowiada za graf wykonania, ponowne próby i anulowanie; `@xec-sh/core` odpowiada za lokalne i zdalne (SSH) wykonywanie procesów.

Ten mechanizm wykonawczy jest przeznaczony dla zaufanych administratorów. Osobny proces potomny zapobiega blokowaniu pętli zdarzeń JavaScript demona przez skrypt, ale **nie** izoluje w piaskownicy dostępu do systemu plików, sieci ani uprawnień systemu operacyjnego. Nie udostępniaj niezaufanemu agentowi lokalnego gniazda demona ani tego mechanizmu wykonawczego. Zobacz [projekt integracji agentów](./agents.md).

Od wersji Omnitron 0.4.15 edytor zależności w Console pozwala łączyć kroki potoku i przeglądać ich poprzedniki za pomocą klawiatury. Zapisuje on te same krawędzie `dependsOn`, które odczytuje CLI, a serwer weryfikuje graf przed zapisaniem. Kryteria akceptacji dla dodatkowych operacji przepływu pracy oraz trwałych oczekiwań znajdują się w [kontrakcie środowiska uruchomieniowego przepływów pracy](./workflow-runtime.md).

Aby skonfigurować zdarzenia miejsca na dysku, progi, lokalne powiadomienia oraz przekazywanie zadań członkowi Studio, otwórz **Flows**. Przepływ może zażądać przeglądu lub uruchomić zatwierdzony już potok składający się wyłącznie z kroków wydania. [Przepływy zdarzeń](./flows.md)

## Pierwsza automatyzacja {#first-automation}

Zapisz poniższą definicję jako `inspect.json`, zastępując katalog roboczy istniejącym katalogiem projektu:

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

Plik `parameters.json` zawiera obiekt JSON, na przykład `{"label":"candidate"}`. Prywatne pliki parametrów przechowuj poza systemem kontroli wersji. Wartości parametrów są przekazywane jako dane, a w historii uruchomień są reprezentowane jako `[provided]`. Nie czyni to jednak celowego wypisywania ani kopiowania sekretu bezpiecznym.

Każde polecenie potoku obsługuje globalną flagę `--json` lub zmienną `OMNITRON_OUTPUT=json`. Udane żądania wypisują jeden obiekt `{ok: true, data: ...}` na standardowe wyjście (stdout); nieudane żądania wypisują `{ok: false, error: ...}` na standardowe wyjście błędów (stderr). Zapytanie o status nieudanego, anulowanego lub przerwanego uruchomienia nadal zwraca jego rekord z kodem wyjścia 1.

Aby zaktualizować istniejącą automatyzację bez zastępowania jej tożsamości ani historii uruchomień, najpierw sprawdź jej definicję i `revision` za pomocą `omnitron --json pipeline list`, a następnie uruchom:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Aktualizacja porównuje tę rewizję wewnątrz transakcji bazodanowej. Jeśli inny edytor zmienił definicję, zapis zakończy się niepowodzeniem bez nadpisania jego pracy. Console wysyła rewizję wczytaną w momencie otwarcia edytora i zachowuje wersję roboczą w razie konfliktu. Otwórz ponownie bieżącą definicję i uzgodnij obie zmiany przed ponownym zapisem. Gdy nazwy są niejednoznaczne, używaj identyfikatorów.

## Trwałe żądania {#durable-requests}

**Dostępne od wersji Omnitron 0.4.13.**
Przed użyciem tych poleceń zaktualizuj jednocześnie kontroler i jego klientów. Nowi klienci wymagają `prepareRun` oraz `startRun`; nie przełączają się po cichu na nieidempotentny punkt końcowy wykonania ze starszego demona.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Użyj `omnitron pipeline start`, aby przyjąć zapisane żądanie. Wygeneruj i zachowaj identyfikator UUID przed wysłaniem. Przygotowanie zapisuje jedno żądanie w stanie `awaiting-review`, powiązane z rewizją definicji oraz prywatnym zobowiązaniem kryptograficznym z kluczem wobec jego parametrów. Nie wykonuje ono żadnych poleceń i nie zajmuje żadnego procesu roboczego. Odczytaj `review.digest` z tego rekordu, zweryfikuj definicję, a następnie uruchom ten sam identyfikator z tym skrótem i tymi samymi parametrami. Wartości parametrów podaje się ponownie; nie są one kopiowane do rekordu przyjęcia. Inny administrator może zatwierdzić żądanie; potwierdzenie rozróżnia `triggeredBy` od `startedBy`.

Console stosuje tę samą sekwencję: **Run → Prepare request → Run automation**. Zamknięcie okna dialogowego zachowuje oczekujące żądanie w historii. Otwórz je ponownie przez **Review request** albo anuluj bez rozpoczynania pracy. MCP udostępnia te same operacje `pipeline.prepare`, `pipeline.start` i `pipeline.status`. Pozostają one narzędziami administracyjnymi, a nie piaskownicą dla niezaufanych agentów.

Warunkowa aktualizacja w bazie danych przejmuje żądanie jednokrotnie. Jeśli odpowiedź zaginie, odpytaj o jego identyfikator lub powtórz `start` z tym samym skrótem i parametrami. Ukończone potwierdzenie pozostaje możliwe do odzyskania po restarcie demona. Powtórzenie żądania z innym potokiem, rewizją lub zestawem parametrów zostanie odrzucone. Edycja definicji unieważnia nierozpoczęty przegląd; przygotuj nowe żądanie dla nowej definicji.

Zarejestrowane projekty wydań mają limit dwóch jednoczesnych uruchomień w ramach limitu ośmiu uruchomień demona. Potoki powłokowe i TypeScript bez przypisanego projektu współdzielą osobny budżet dwóch uruchomień. Oczekujący przegląd nie zajmuje żadnego miejsca, więc inny projekt może zakończyć działanie niezależnie. Odrzucenie z powodu braku wolnych zasobów pozostawia pierwotne żądanie w stanie oczekiwania na przegląd; nie tworzy polecenia zastępczego ani nie kolejkuje po cichu nieograniczonego zadania.

## Kontynuacja przerwanego grafu {#continue-an-interrupted-graph}

Gałąź deweloperska `main` zachowuje prywatnie dokładną przyjętą definicję. Zmiana edytowalnej automatyzacji nie wpływa na istniejące uruchomienie. Po przerwaniu działania:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

Polecenie `omnitron pipeline reconcile` sprawdza dowody po stronie odbiorcy, a `omnitron pipeline resume` kontynuuje działanie od zweryfikowanego punktu kontrolnego. Pole `recovery` zawiera listy kroków `completed`, `pending` oraz `blocked`. Przed wznowieniem odczytaj bieżącą wartość `digest`. Potwierdzone kroki nigdy nie są uruchamiane ponownie. Kroki bez trwale zapisanego rekordu wysłania są kontynuowane w istniejącym grafie Xec. Rozpoczęte operacje powłoki, TypeScript oraz skompilowanych punktów wejścia o nieznanych efektach blokują kontynuację — nie istnieje niebezpieczna operacja „wymuszenia sukcesu”. Uzgadnianie jest operacją tylko do odczytu po stronie odbiorcy i aktualizuje wyłącznie lokalne dowody. Podaj oryginalne parametry; zapisane prywatne zobowiązanie odrzuci inne wartości. Powtórzenie tego samego wznowienia zwraca istniejące potwierdzenie. Nieaktualny punkt kontrolny jest odrzucany.

Console udostępnia w szczegółach uruchomienia akcje **Inspect remote receipts** oraz **Continue remaining steps**. MCP korzysta z operacji `pipeline.reconcile` i `pipeline.resume` z takimi samymi kontrolami przeglądu i uprawnień. Jest to odzyskiwanie na granicach kroków, a nie wznawianie stosów JavaScript ani dowolnych skryptów w połowie wykonania. Historia definicji nie zamraża dowolnego katalogu roboczego. Zapieczętowane kroki wydania zachowują własną, odrębną weryfikację ładunku. Deduplikacja kończy się w momencie usunięcia historii zakończonych uruchomień.

## Uzgadnianie zdalnego wdrożenia {#reconcile-a-remote-deployment}

Krok wdrożenia wywołuje standardowy cykl życia stosu ProjectService, w tym kontrole wydania, blokady i transport do węzłów. Przed zapisaniem tego kroku uzyskaj skrót manifestu wydania oraz przegląd zachowania stanu ze zwykłego przepływu pracy stosu:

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

Zastąp oba symbole zastępcze skrótów zweryfikowanymi wartościami. Celem musi być stos zdalny lub klastrowy. Nadpisywanie powłoki, środowiska, katalogu roboczego oraz liczby ponownych prób jest zabronione: za te mechanizmy odpowiada natywne wdrożenie. Użyj zaawansowanego edytora JSON lub polecenia `pipeline save`; edytor wizualny zachowuje zdefiniowany cel.

Przed wysłaniem uruchomienie trwale zapisuje oczekiwany zestaw węzłów, aplikacji i artefaktów. Po utracie odpowiedzi uzgadnianie odczytuje świeże potwierdzenia **verified-launch** z każdej oczekiwanej repliki. Sprawdza wydania producenta i konsumenta, manifest, artefakt, dowody zainstalowanego drzewa plików oraz bieżący stan aplikacji. Brakujące repliki, zmienione rozmieszczenie, zmodyfikowane ładunki i nieosiągalne węzły pozostają niepotwierdzone. Samo wybrane wydanie i pliki na dysku nie wystarczą do potwierdzenia działającego wdrożenia.

Zgodna obserwacja ma podstawę `observed-target`: pożądane wydanie aktualnie działa, ale nie dowodzi to, które żądanie spowodowało jego uruchomienie ani czy dowolne efekty biznesowe zakończyły się powodzeniem. Uzgadnianie nigdy nie wdraża ponownie. Gdy wszystkie potwierdzenia będą zgodne, przejrzyj nowy skrót odzyskiwania i kontynuuj zależne kroki. Anulowanie zatrzymuje późniejsze kroki i czeka na ustabilizowanie się już wysłanej operacji natywnej; nie cofa ono wdrożenia. Międzykontrolerowa wysyłka typu outbox, uzgadnianie dowolnych konektorów oraz gwarancje jednokrotnych efektów biznesowych pozostają poza zakresem.

## Kroki i cele {#steps-and-targets}

| Pole | Znaczenie |
| --- | --- |
| `name` | Unikalny klucz w grafie, 1–80 liter, cyfr, `_`, `.` lub `-` |
| `kind` | Domyślnie `shell`; `xec` dla TypeScript; `release` dla przypiętego skompilowanego punktu wejścia; `deploy` dla zweryfikowanego stosu zdalnego |
| `run` | Kod powłoki lub skrypt TypeScript; nie występuje w krokach release i deploy |
| `target` | Dla release: projekt, stos, aplikacja, artefakt i punkt wejścia; dla deploy: projekt, stos, identyfikator wydania, manifest i przegląd zachowania stanu |
| `args` | Tylko dla kroku release: dosłowne ciągi argumentów |
| `cwd` | Istniejący katalog roboczy; importy modułów są rozwiązywane względem niego |
| `nodeId` | Identyfikator zarejestrowanego węzła; pominięcie lub `local` wybiera maszynę lokalną |
| `dependsOn` | Nazwy kroków, które muszą zakończyć się wcześniej |
| `timeout` | Limit czasu kroku w milisekundach; domyślnie pięć minut, maksymalnie 24 godziny |
| `retries` | Dodatkowe próby, 0–5; używaj wyłącznie przy operacjach powtarzalnych |
| `env` | Jawne wpisy zmiennych środowiskowych |
| `condition` | Proste wyrażenie na parametrach, na przykład `params.enabled` lub `params.stage == 'test'` |

Skrypt Xec otrzymuje `params`, `$` dla poleceń lokalnych oraz `$target` dla wybranego celu. TypeScript działa w lokalnym procesie potomnym; wskazanie zdalnego węzła nie przenosi tego interpretera na ten węzeł. Do zdalnych poleceń używaj `$target`. Serwer pobiera poświadczenia SSH z rejestru węzłów oraz sejfu i wymaga zaufanego klucza hosta. Przeglądarka nigdy nie otrzymuje poświadczeń.

Kroki powłokowe otrzymują parametry jako JSON w zmiennej `OMNITRON_PARAMS`. Podstawianie `{{parameter}}` bezpośrednio w kodzie źródłowym jest odrzucane. Nieobsługiwane warunki oraz wyzwalacze cron lub webhook są odrzucane zamiast być po cichu ignorowane; to wydanie obsługuje wyzwalacze ręczne. Xec waliduje cały graf zależności przed wykonaniem któregokolwiek kroku.

Od wersji Omnitron 0.3.5 z Xec Ops 0.11.4 kroki powłokowe SSH otrzymują zadeklarowane zmienne środowiskowe oraz `OMNITRON_PARAMS`. Lokalne wywołania zwrotne nadal mogą odczytywać środowisko kontrolera. Poświadczenia i ścieżki konfiguruj na węźle, do którego należą.

## Wykonywanie przypiętego wydania {#execute-a-pinned-release}

Użyj `kind: 'release'`, gdy operacja musi uruchomić skompilowany element zainstalowanego
wydania aplikacji. Definicja przypina artefakt producenta oraz punkt wejścia względny
wobec pakietu. Omnitron weryfikuje wybraną instalację i wykorzystuje środowisko Node
rezydującego właściciela wykonania za pośrednictwem istniejącego mechanizmu wykonawczego
Xec. Definicja nie zawiera fizycznej ścieżki instalacji ani ścieżki interpretera.

Wywołujący uruchomiony w zarejestrowanym skompilowanym punkcie startowym może pobrać
tożsamość producenta za pośrednictwem publicznego API środowiska uruchomieniowego:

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

Obiekt `artifact` zapisuje `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`,
`projectCommit` oraz `frameworkCommit`. Zaimportowany artefakt zachowuje swojego producenta;
uruchomienie rejestruje wybrane wydanie konsumenta osobno. Punkt wejścia musi być
fizycznym skompilowanym elementem JavaScript tego samego zweryfikowanego domknięcia. Argumenty są
dosłownymi elementami tablicy; parametry pozostają w formacie JSON w `OMNITRON_PARAMS`.

Przygotuj i wybierz wydanie w ramach standardowego cyklu życia stosu przed
dopuszczeniem potoku. Dopuszczenie ponownie sprawdza instalację, tożsamość źródła,
wybrane wydanie, deklarację, środowisko oraz powiązanie natywnego właściciela przed
każdą próbą. Nie instaluje ono ani nie przygotowuje brakującego artefaktu, nie aprowizuje
infrastruktury, nie zmienia wyboru wydania ani nie uruchamia aplikacji. Ten kontrakt
obsługuje lokalne stosy o niezależnych właścicielach; zdalne cele wydań są odrzucane.
W trakcie uruchomienia utrzymywany jest dopuszczony właściciel. Powtarzana pełna weryfikacja może być
kosztowna w przypadku dużych domknięć.

Użyj zwykłych poleceń zapisu/uruchamiania potoków lub zaawansowanego edytora JSON w Console.
Zapisanie zachowuje cel oraz argumenty. Zmiana właściciela może zmienić
zweryfikowaną fizyczną instalację bez zmiany logicznej definicji, identyfikatora ani
historii; wybór innego producenta wymaga jawnej, zweryfikowanej aktualizacji.
Szczegóły uruchomienia pokazują dla każdej próby artefakt, drzewo instalacji, plik wykonywalny, cel,
czas życia natywnego właściciela, identyfikator procesu oraz odcisk środowiska. Wartości zmiennych środowiskowych
nie są kopiowane do tego materiału dowodowego.

Krok wydania nie może ustawiać `PATH`, `NODE_OPTIONS` ani `NODE_PATH`. Zweryfikowana
aplikacja dostarcza własne opcje Node dotyczące wyłącznie zasobów. Dziedziczone lub zadeklarowane
zmienne sterujące ładowaniem `LD_*` i `DYLD_*` są odrzucane; ścieżki bibliotek systemu Linux są wyprowadzane
wyłącznie ze zweryfikowanego domknięcia. `cwd` musi być bezwzględnym katalogiem fizycznym,
a dane wyjściowe aplikacji powinny trafiać poza niemutowalną instalację.

## Przegląd i uprawnienia {#review-and-authority}

Każda publiczna metoda potoku wymaga roli `admin`. Wywołanie ponownie weryfikuje sesję użytkownika, w tym aktualną rolę konta. Wrażliwe mutacje muszą zapisać intencję audytu przed wejściem w życie; nieudany zapis audytu powoduje odmowę wykonania operacji. Gniazdo Unix dostępne wyłącznie dla właściciela pozostaje interfejsem administracyjnym autoryzowanym przez system operacyjny.

Przegląd uruchomienia pokazuje źródło, nazwę i identyfikator celu, katalog roboczy, zależności, ponowienia, warunek oraz środowisko. Rozwiń każdy krok przed jego dopuszczeniem.

Definicja zawiera wartość `revision` w postaci skrótu SHA-256. Console przesyła rewizję wyświetlaną do przeglądu; CLI pobiera wybraną definicję bezpośrednio przed dopuszczeniem. Bezpośredni wywołujący RPC oraz MCP muszą podać `expectedRevision` zarówno przy wykonywaniu, jak i przy aktualizacjach. Jeśli źródło, cele, środowisko lub inne zapisane pola definicji uległy zmianie, dopuszczenie kończy się niepowodzeniem przed wstawieniem uruchomienia. Jest to optymistyczna kontrola współbieżności, a nie osobny wieloosobowy przepływ zatwierdzania.

Historia poszczególnych kroków rejestruje skrót dopuszczonej definicji, identyfikator celu, aktora, próby, czasy wykonania, wynik oraz ograniczone strumienie stdout/stderr. Nowe dopuszczenia zachowują prywatnie zserializowaną definicję na potrzeby odzyskiwania na granicach kroków. Nie archiwizują one dowolnych katalogów roboczych ani nie rozstrzygają nieznanych efektów zewnętrznych.

## Aktualizacja istniejących integracji {#upgrading-existing-integrations}

Podczas aktualizacji kontraktu potoku przejrzyj zapisane definicje oraz ich wywołujących:

- Nazwy kroków są stabilnymi identyfikatorami o długości 1–80 znaków złożonymi z liter, cyfr, podkreśleń, kropek lub łączników. Podczas zmiany nazwy kroku zaktualizuj odwołania w zależnościach.
- Bezpośredni wywołujący RPC pobierają definicję i przesyłają jej pole `revision` jako `expectedRevision`. Przed aktualizacją wymagaj pola `conditionalUpdates: true` w tej odpowiedzi; starsze demony ignorują dodatkowe pola żądania i nie potrafią wymusić warunku wstępnego aktualizacji. Cykliczny operator powinien przypiąć zweryfikowaną rewizję i przerwać wysyłanie po wystąpieniu konfliktu, dopóki operator nie sprawdzi zmiany; nie może automatycznie akceptować nowszej definicji.
- Zastąp interpolację źródła parametrami danych i usuń nieobsługiwane deskryptory wyzwalaczy. Istniejące zewnętrzne harmonogramy mogą nadal uruchamiać zadania ręcznie.
- Nowe integracje powiązane z wydaniami używają `kind: 'release'` oraz tożsamości artefaktu producenta. Właściciel rozwiązuje fizyczny plik wykonywalny. Istniejące definicje powłoki porównujące ścieżki bezwzględne lub wygenerowane wartości `PATH` wymagają osobno zweryfikowanego wywołującego oraz jawnej warunkowej aktualizacji definicji; ten kontrakt frameworka nie przepisuje ich automatycznie.

Zwaliduj zaktualizowane definicje przed włączeniem cyklicznego uruchamiania. Ponowna rejestracja definicji jest oddzielona od wykonywania jej kroków wdrożenia lub publikacji.

Przypięta aplikacja cykliczna nie przypina automatycznie programów uruchamianych przez kroki powłoki. Spakuj jednorazowe punkty wejścia razem z aplikacją i użyj celu wydania dla tych skompilowanych elementów. Utrzymuj katalogi z danymi mutowalnymi osobno. Dyspozytor musi wymagać zweryfikowanego celu, argumentów, środowiska oraz rewizji. Przejście do innego producenta wymaga jawnej warunkowej aktualizacji definicji; nie może po cichu akceptować zmienionego potoku ani kompilować narzędzia pomocniczego z kopii deweloperskiej podczas uruchomienia produkcyjnego.

## Postęp i błędy {#progress-and-failure}

Console pokazuje stany poszczególnych kroków, czas trwania, liczbę prób, kody zakończenia oraz wyjście. Otwórz uruchomienie, aby zobaczyć szczegóły; tabela historii pobiera podsumowania bez pobierania wyjścia każdego uruchomienia. Nieudane odświeżenie jest wyświetlane jako dane nieaktualne. W wąskich oknach szczegóły wykorzystują cały obszar widoku, a długi kod lub wyjście pozostaje w swoim obszarze przewijania.

Polecenie `omnitron pipeline cancel <run-id>` najpierw zapisuje stan `cancelling`, wysyła sygnał do aktywnych zadań i oczekuje na zakończenie mechanizmu wykonawczego przed zwróceniem stanu końcowego. Kroki zależne nie uruchamiają się po anulowaniu. Restart demona oznacza niedokończone uruchomienia jako `interrupted`; nigdy nie odtwarza operacji automatycznie. Przed ponownym uruchomieniem przerwanej operacji sprawdź jej efekty zewnętrzne.

Próby wydań zachowują materiał dowodowy wykonania o statusie `prepared`, `started`, `completed`
lub `unconfirmed`. Jeśli wykonanie się rozpoczęło, ale nie można potwierdzić jego powiązania lub trwałego
zakończenia, próba otrzymuje status `unconfirmed`, a automatyczne ponowienia są
odrzucane. Odzyskiwanie oznacza niedokończone próby w stanie `prepared` lub `started` jako `unconfirmed`,
zachowując próby ukończone. Brak potwierdzenia uruchomienia procesu nie dowodzi, że
nie wystąpił żaden efekt. Przed jawnym ponownym uruchomieniem sprawdź efekty. Dowód właściciela
jest obserwacją, a nie dzierżawą procesu w systemie operacyjnym ani gwarancją
wykonania dokładnie raz.

Lokalne grupy procesów oraz kanały SSH Xec uczestniczą w anulowaniu. Polecenie, które celowo odłącza zdalny proces, może przetrwać swój kanał SSH; zamknięcie kanału nie jest dowodem na to, że wszystkie zdalne efekty uboczne ustały. W przypadku długotrwałych usług używaj zarządzanych zadań Omnitron lub jawnie odwracalnego playbooka.

## Własność SSH i niepewne efekty {#ssh-ownership-and-uncertain-effects}

Omnitron odpowiada za autoryzację, zaufane tożsamości węzłów, trwały stan operacji,
audyt oraz prezentację. Xec odpowiada za uwierzytelnianie SSH, weryfikację hostów, ponowne użycie
połączeń, kanały, SFTP, przekierowywanie i anulowanie. Aplikacje muszą korzystać z API Xec
oraz publicznych typów zamiast importować jego bibliotekę transportową lub dodawać
równoległą pulę połączeń.

Xec 0.12 odróżnia stan `outcome-unknown` od znanego niepowodzenia
polecenia: utrata odpowiedzi po wysłaniu nie dowodzi, czy operacja została wykonana.
Granica wykonania odmawia automatycznego powtórzenia i udostępnia `recoverable: false`. Przed jawnym
ponowieniem sprawdź efekt zdalny lub uzgodnij potwierdzenie operacji.
Przerwanie SFTP może pozostawić niekompletny plik docelowy; funkcje pomocnicze wysyłania i pobierania nie są
atomowymi transakcjami wdrożeniowymi. Trwały model operacji Omnitron musi zachowywać
to rozróżnienie zarówno w CLI, jak i w Console.

[Lista kontrolna wydania](./release-readiness.md) odróżnia tego zweryfikowanego kandydata
źródłowego od zachowania zainstalowanej floty. Publikacja zależności i skoordynowana
aktywacja pozostają odrębnymi krokami. Istniejące aplikacje nie potrzebują bezpośredniej zależności
od transportu SSH.

## Limity zasobów {#resource-bounds}

| Zasób | Limit |
| --- | --- |
| Kroki na definicję | 32 |
| Aktywne uruchomienia na demona | 8 |
| Równoległe kroki na uruchomienie | 4 |
| Kod źródłowy na krok | 128 KiB |
| Parametry | 64 skalarnych wartości JSON, łącznie 16 KiB |
| Zachowywany stdout/stderr | 32 KiB na strumień i krok |
| Żądanie historii | Maksymalnie 200 podsumowań |

Zapisywanie wyjścia jest dławione i wyczekiwane, co nakłada przeciwciśnienie zamiast uruchamiania nieograniczonych zapisów do bazy danych. Strumień SSH w Xec respektuje przeciwciśnienie zapisu i unika drugiego nieograniczonego buforowania. Historia jawnie zgłasza obcięcie danych. Znane wartości parametrów i poświadczeń oraz bloki kluczy prywatnych są maskowane; maskowanie działa na zasadzie dołożenia należytej staranności i nie zastępuje izolacji sekretów.

Demon udostępnia liczniki uruchomień i histogramy czasu trwania o ograniczonych etykietach poprzez istniejącą ścieżkę metryk Titan. Kod, parametry użytkownika oraz identyfikatory uruchomień nie są etykietami metryk. Zobacz [Obserwowalność](./observability.md), aby dowiedzieć się, jak odpytywać sygnały, oraz [Dostęp do Console](./access.md) dla efektywnych uprawnień.
