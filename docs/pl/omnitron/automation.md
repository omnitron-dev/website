---
id: "pl/omnitron/automation"
slug: "/pl/docs/omnitron/automation"
title: "Automatyzacja Xec"
description: "Twórz, przeglądaj, uruchamiaj i analizuj ograniczone potoki Xec za pomocą Console oraz CLI."
locale: "pl"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Automatyzacja Xec {#xec-automation}

Użyj **Pipelines** w Console, aby utworzyć automatyzację, przejrzeć jej źródło i cele, uruchomić ją z parametrami oraz zbadać każdy krok. Definicje należą do demona. Od wersji 0.4.13 wybranie projektu lub stosu wyświetla definicje, których kroki wydania lub wdrożenia są skierowane do tego projektu lub stosu. Uruchomienia korzystają z celów zapisanych w momencie przyjęcia żądania. Przestrzeń robocza Omnitron zawiera definicje wyłącznie powłokowe oraz starsze uruchomienia bez zapisanych celów. Backend weryfikuje autoryzację operatora przy każdej operacji. CLI wywołuje tę samą usługę `OmnitronPipelines`. Omnitron odpowiada za uprawnienia, trwały stan uruchomienia i prezentację; `@xec-sh/ops` odpowiada za graf wykonania, ponowienia i anulowanie; `@xec-sh/core` odpowiada za lokalne i zdalne (SSH) wykonywanie procesów.

Ten mechanizm wykonawczy jest przeznaczony dla zaufanych administratorów. Osobny proces potomny zapobiega blokowaniu pętli zdarzeń JavaScript demona przez skrypt, ale **nie** izoluje go w piaskownicy pod względem systemu plików, sieci ani uprawnień systemu operacyjnego. Nie udostępniaj niezaufanemu agentowi lokalnego gniazda demona ani tego mechanizmu wykonawczego. Zobacz [projekt integracji agentów](./agents.md).

W Omnitron 0.4.15 edytor zależności w Console pozwala łączyć kroki potoku i przeglądać ich poprzedniki za pomocą klawiatury. Zapisuje on te same krawędzie `dependsOn`, które odczytuje CLI, a serwer weryfikuje graf przed zapisaniem. Kryteria akceptacji dla dodatkowych operacji przepływu pracy oraz trwałych oczekiwań znajdują się w [kontrakcie środowiska uruchomieniowego przepływów pracy](./workflow-runtime.md).

Aby skonfigurować zdarzenia dotyczące miejsca na dysku, progi, powiadomienia lokalne oraz przekazywanie zadań członkowi Studio, otwórz **Flows**. Przepływ może zażądać przeglądu lub uruchomić już zatwierdzony potok zawierający wyłącznie kroki wydania. [Przepływy zdarzeń](./flows.md)

## Pierwsza automatyzacja {#first-automation}

Zapisz poniższą zawartość jako `inspect.json`, zastępując katalog roboczy istniejącym katalogiem projektu:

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
`omnitron pipeline qualify-recovery <verifier> <input>`, służące do weryfikacji kopii zapasowych
i kwalifikacji odtwarzania po migracji.

Plik `parameters.json` zawiera obiekt JSON, na przykład `{"label":"candidate"}`. Przechowuj prywatne pliki parametrów poza kontrolą wersji. Wartości parametrów są przesyłane jako dane, a w historii uruchomień są reprezentowane jako `[provided]`. Nie czyni to jednak celowego wypisywania ani kopiowania sekretu bezpiecznym.

Każde polecenie potoku obsługuje globalną flagę `--json` lub zmienną `OMNITRON_OUTPUT=json`. Pomyślne żądania wypisują jeden obiekt `{ok: true, data: ...}` na stdout; błędy żądań wypisują `{ok: false, error: ...}` na stderr. Zapytanie o status nieudanego, anulowanego lub przerwanego uruchomienia nadal zwraca jego rekord, z kodem wyjścia 1.

Aby zaktualizować istniejącą automatyzację bez zastępowania jej tożsamości ani historii uruchomień, najpierw sprawdź jej definicję oraz pole `revision` w `omnitron --json pipeline list`, a następnie uruchom:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Aktualizacja porównuje tę wersję (`revision`) wewnątrz transakcji bazodanowej. Jeśli inny edytor zmienił definicję, zapis kończy się niepowodzeniem bez nadpisania cudzej pracy. Console wysyła wersję wczytaną w momencie otwarcia edytora i zachowuje wersję roboczą w razie konfliktu. Otwórz ponownie bieżącą definicję i uzgodnij obie zmiany przed ponownym zapisem. Gdy nazwy są niejednoznaczne, preferuj identyfikatory.

## Trwałe żądania {#durable-requests}

**Dostępne od wersji Omnitron 0.4.13.**
Przed użyciem tych poleceń zaktualizuj jednocześnie kontroler oraz jego klientów.
Nowi klienci wymagają `prepareRun` oraz `startRun`; nie przełączają się po cichu
na nieidempotentny punkt końcowy wykonania ze starszego demona.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Użyj `omnitron pipeline start`, aby przyjąć zapisane żądanie. Wygeneruj i zachowaj
identyfikator UUID przed wysłaniem. Przygotowanie zapisuje jedno żądanie w stanie
`awaiting-review`, powiązane z rewizją definicji oraz prywatnym zobowiązaniem z kluczem
wobec jej parametrów. Nie wykonuje ono żadnych poleceń i nie zajmuje żadnego workera. Odczytaj
`review.digest` z tego rekordu, zweryfikuj definicję, a następnie uruchom ten sam identyfikator
z tym skrótem i tymi samymi parametrami. Wartości parametrów przekazuje się ponownie;
nie są one kopiowane do rekordu przyjęcia. Żądanie może zatwierdzić inny administrator;
potwierdzenie rozróżnia `triggeredBy` od `startedBy`.

Console stosuje tę samą sekwencję: **Run → Prepare request → Run automation**.
Zamknięcie okna dialogowego zachowuje oczekujące żądanie w historii. Otwórz je ponownie za pomocą
**Review request** albo anuluj bez rozpoczynania pracy. MCP udostępnia te same operacje
`pipeline.prepare`, `pipeline.start` i `pipeline.status`. Pozostają one
narzędziami administracyjnymi, a nie piaskownicą dla niezaufanych agentów.

Warunkowa aktualizacja w bazie danych przejmuje żądanie jednokrotnie. Jeśli odpowiedź zostanie utracona, odpytaj
jego identyfikator lub powtórz `start` z tym samym skrótem i parametrami. Ukończone
potwierdzenie pozostaje odzyskiwalne po restarcie demona. Powtórzenie żądania z
innym potokiem, rewizją lub zestawem parametrów jest odrzucane. Edycja definicji
unieważnia nierozpoczęty przegląd; przygotuj nowe żądanie dla nowej definicji.

Zarejestrowane projekty wydań mają limit dwóch uruchomień w ramach limitu ośmiu uruchomień
demona. Nieskopowane potoki powłokowe i TypeScript współdzielą osobny budżet dwóch uruchomień.
Oczekujący przegląd nie zajmuje żadnego slotu, więc inny projekt może zakończyć działanie niezależnie.
Odrzucenie z powodu braku wolnych zasobów pozostawia pierwotne żądanie w stanie oczekiwania na przegląd; nie
tworzy polecenia zastępczego ani nie kolejkuje po cichu nieograniczonego zadania.

## Wznawianie przerwanego grafu {#continue-an-interrupted-graph}

Omnitron przechowuje prywatnie dokładną przyjętą definicję. Zmiana
edytowalnej automatyzacji nie wpływa na istniejące uruchomienie. Po przerwaniu działania:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` sprawdza dowody po stronie odbiorcy; `omnitron pipeline resume` wznawia zweryfikowany punkt kontrolny.
Pole `recovery` wymienia kroki `completed`, `pending` oraz `blocked`. Odczytaj jego bieżący
`digest` przed wznowieniem. Potwierdzone kroki nigdy nie są uruchamiane ponownie. Kroki bez
utrwalonego rekordu wysłania są kontynuowane w istniejącym grafie Xec. Rozpoczęte operacje powłokowe,
TypeScript oraz skompilowanych punktów wejścia o nieznanych efektach blokują kontynuację;
nie istnieje niebezpieczna operacja „wymuś sukces”. Uzgadnianie jest operacją tylko do odczytu po stronie
odbiorcy i aktualizuje wyłącznie lokalne dowody. Przekaż oryginalne parametry;
zapisane prywatne zobowiązanie odrzuca inne wartości. Powtórzenie tego samego wznowienia
zwraca jego istniejące potwierdzenie. Nieaktualny punkt kontrolny jest odrzucany.

Console udostępnia akcje **Inspect remote receipts** oraz **Continue remaining steps** w
szczegółach uruchomienia. MCP używa `pipeline.reconcile` oraz `pipeline.resume` z tymi samymi
kontrolami przeglądu i uprawnień. Jest to odtwarzanie na granicach kroków, a nie wznawianie
stosów JavaScript czy dowolnych skryptów w połowie wykonania. Historia definicji nie zamraża
dowolnego katalogu roboczego. Zabezpieczone kroki wydania zachowują swoją odrębną weryfikację
ładunku. Deduplikacja kończy się z chwilą usunięcia historii zakończonych uruchomień.

## Uzgadnianie zdalnego wdrożenia {#reconcile-a-remote-deployment}

Krok wdrożenia wywołuje standardowy cykl życia stosu ProjectService, w tym
jego kontrole wydań, blokady i transport do węzłów. Przed zapisaniem tego kroku uzyskaj skrót manifestu wydania
oraz przegląd zachowania stanu ze standardowego przepływu pracy stosu:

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

Zastąp oba symbole zastępcze skrótów zweryfikowanymi wartościami. Celem musi być stos zdalny
lub klastrowy. Nadpisywanie powłoki, środowiska, katalogu roboczego oraz ponowień jest
zabronione: natywne wdrożenie zarządza tymi mechanizmami. Użyj edytora Advanced JSON
lub `pipeline save`; edytor wizualny zachowuje cel.

Przed wysłaniem uruchomienie utrwala oczekiwany zestaw węzeł/aplikacja/artefakt.
Po utraconej odpowiedzi uzgadnianie odczytuje świeże potwierdzenia **verified-launch**
z każdej oczekiwanej repliki. Sprawdza wydania producenta i konsumenta, manifest,
artefakt, dowody zainstalowanego drzewa oraz bieżący stan aplikacji. Brakujące repliki,
zmienione rozmieszczenia, zmodyfikowane ładunki i nieosiągalne węzły pozostają niepotwierdzone.
Samo wybrane wydanie i pliki na dysku nie wystarczą do potwierdzenia działającego wdrożenia.

Pasująca obserwacja ma podstawę `observed-target`: pożądane wydanie jest teraz
uruchomione, ale nie dowodzi to, które żądanie spowodowało jego start ani że dowolne
efekty biznesowe zakończyły się powodzeniem. Uzgadnianie nigdy nie wdraża ponownie. Gdy wszystkie potwierdzenia
się zgadzają, przejrzyj nowy skrót odzyskiwania i kontynuuj kroki zależne. Anulowanie
zatrzymuje późniejsze kroki i czeka na zakończenie już wysłanej operacji natywnej;
nie cofa jednak wdrożenia. Wysyłka outbox między kontrolerami, uzgadnianie dowolnych
konektorów oraz efekty biznesowe typu „dokładnie raz” pozostają poza zakresem.

## Kroki i cele {#steps-and-targets}

| Pole | Znaczenie |
| --- | --- |
| `name` | Unikalny klucz grafu, 1–80 liter, cyfr, `_`, `.` lub `-` |
| `kind` | Domyślnie `shell`; `xec` dla TypeScript; `release` dla przypiętego skompilowanego punktu wejścia; `deploy` dla zweryfikowanego zdalnego stosu; `build-issuer` jako krok 0 przypiętego przepływu budowania (po którym następują zależne lokalne kroki `xec` bez ponowień) |
| `run` | Kod źródłowy powłoki lub skrypt TypeScript; nieobecne dla kroków release/deploy |
| `target` | Release: projekt, stos, aplikacja, artefakt i punkt wejścia; deploy: projekt, stos, identyfikator wydania, manifest i przegląd zachowania stanu |
| `args` | Tylko dla kroku release: dosłowne łańcuchy argumentów |
| `cwd` | Istniejący katalog roboczy; importy modułów są rozwiązywane względem niego |
| `nodeId` | Identyfikator zarejestrowanego węzła; pominięcie lub `local` wybiera maszynę lokalną |
| `dependsOn` | Nazwy kroków, które muszą zakończyć się jako pierwsze |
| `timeout` | Limit czasu kroku w milisekundach; domyślnie pięć minut, maksymalnie 24 godziny |
| `retries` | Dodatkowe próby, 0–5; używaj wyłącznie dla operacji powtarzalnych |
| `env` | Jawne wpisy zmiennych środowiskowych |
| `condition` | Niewielkie wyrażenie oparte na parametrach, takie jak `params.enabled` lub `params.stage == 'test'` |

Skrypt Xec otrzymuje `params`, `$` dla poleceń lokalnych oraz `$target` dla wybranego celu. TypeScript działa w lokalnym procesie potomnym; wybranie zdalnego węzła nie przenosi tego interpretera na węzeł. Do zdalnych poleceń używaj `$target`. Serwer pobiera poświadczenia SSH z rejestru węzłów i sejfu oraz wymaga zaufanego klucza hosta. Przeglądarka nigdy nie otrzymuje poświadczeń.

Kroki powłokowe otrzymują parametry jako JSON w zmiennej `OMNITRON_PARAMS`. Podstawianie `{{parameter}}` w kodzie źródłowym jest odrzucane. Nieobsługiwane warunki oraz wyzwalacze cron/webhook są odrzucane, a nie po cichu ignorowane; to wydanie obsługuje wyzwalacze ręczne. Xec waliduje cały graf zależności przed wykonaniem któregokolwiek kroku.

Od wersji Omnitron 0.3.5 z Xec Ops 0.11.4 kroki powłokowe SSH otrzymują zadeklarowane środowisko oraz `OMNITRON_PARAMS`. Lokalne wywołania zwrotne nadal mogą odczytywać środowisko kontrolera. Konfiguruj poświadczenia i ścieżki na węźle, który jest ich właścicielem.

## Uruchamianie przypiętego wydania {#execute-a-pinned-release}

Użyj `kind: 'release'`, gdy operacja musi uruchomić skompilowany element zainstalowanego wydania aplikacji. Definicja przypina artefakt producenta oraz punkt wejścia określony względem pakietu. Omnitron weryfikuje wybraną instalację i używa środowiska Node rezydującego właściciela wykonania za pośrednictwem istniejącego egzekutora Xec. Definicja nie zawiera fizycznej ścieżki instalacji ani ścieżki interpretera.

Wywołujący uruchomiony w swoim zarejestrowanym skompilowanym punkcie startowym może uzyskać tożsamość producenta przez publiczne API środowiska uruchomieniowego:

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

Pole `artifact` rejestruje `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` oraz `frameworkCommit`. Zaimportowany artefakt zachowuje swojego producenta; uruchomienie rejestruje wybrane wydanie konsumenta osobno. Punkt wejścia musi być fizycznym, skompilowanym elementem JavaScript należącym do tego samego zweryfikowanego domknięcia. Argumenty są literałowymi elementami tablicy; parametry pozostają w formacie JSON w zmiennej `OMNITRON_PARAMS`.

Przygotuj i wybierz wydanie w ramach standardowego cyklu życia stosu przed dopuszczeniem potoku do wykonania. Procedura dopuszczenia ponownie sprawdza instalację, tożsamość źródła, wybrane wydanie, deklarację, środowisko oraz powiązanie z natywnym właścicielem przed każdą próbą. Nie instaluje ani nie przygotowuje brakującego artefaktu, nie aprowizuje infrastruktury, nie zmienia wyboru wydania ani nie uruchamia aplikacji. Ten kontrakt obsługuje lokalne stosy o niezależnych właścicielach; zdalne cele typu release są odrzucane. Dopuszczenie utrzymuje przypisanego właściciela przez cały czas trwania uruchomienia. Powtarzana pełna weryfikacja może być kosztowna w przypadku dużych domknięć.

Korzystaj ze standardowych poleceń zapisu i uruchamiania potoku lub z edytora Advanced JSON w Console. Zapis zachowuje cel oraz argumenty. Zmiana właściciela może zmienić zweryfikowaną instalację fizyczną bez zmiany definicji logicznej, identyfikatora ani historii; wybór innego producenta wymaga jawnej, poddanej przeglądowi aktualizacji. Szczegóły uruchomienia prezentują dla każdej próby artefakt, zainstalowane drzewo plików, plik wykonywalny, cel, czas życia natywnego właściciela, identyfikator procesu oraz odcisk środowiska. Wartości zmiennych środowiskowych nie są kopiowane do tych dowodów wykonania.

Krok typu release nie może ustawiać `PATH`, `NODE_OPTIONS` ani `NODE_PATH`. Zweryfikowana aplikacja dostarcza własne opcje Node dotyczące wyłącznie zasobów. Dziedziczone lub zadeklarowane kontrolki ładowania `LD_*` i `DYLD_*` są odrzucane; linuksowe ścieżki bibliotek są wyprowadzane wyłącznie ze zweryfikowanego domknięcia. `cwd` musi być bezwzględnym katalogiem fizycznym, a dane wyjściowe aplikacji powinny trafiać poza niezmienną instalację.

## Przegląd i uprawnienia {#review-and-authority}

Każda publiczna metoda potoku wymaga roli `admin`. Wywołanie ponownie waliduje sesję człowieka, w tym aktualną rolę jego konta. Wrażliwe mutacje muszą zapisać intencję audytową przed wejściem w życie; nieudany zapis audytu powoduje odmowę wykonania operacji. Gniazdo Unix dostępne wyłącznie dla właściciela pozostaje interfejsem administracyjnym autoryzowanym na poziomie systemu operacyjnego.

Widok przeglądu uruchomienia prezentuje źródło, nazwę i identyfikator celu, katalog roboczy, zależności, ponowienia, warunek oraz środowisko. Rozwiń każdy krok przed dopuszczeniem uruchomienia.

Definicja zawiera skrót SHA-256 w polu `revision`. Console wysyła wersję `revision` wyświetloną do przeglądu; CLI pobiera wybraną definicję bezpośrednio przed dopuszczeniem. Bezpośredni wywołujący RPC oraz MCP muszą przekazać `expectedRevision` zarówno przy wykonywaniu, jak i przy aktualizacjach. Jeśli źródło, cele, środowisko lub inne zapisane pola definicji uległy zmianie, dopuszczenie kończy się niepowodzeniem przed wstawieniem rekordu uruchomienia. Jest to optymistyczna kontrola współbieżności, a nie odrębny wieloosobowy proces zatwierdzania.

Historia poszczególnych kroków rejestruje skrót dopuszczonej definicji, identyfikator celu, aktora, próby, czasy wykonania, wynik oraz ograniczone strumienie stdout/stderr. Nowe dopuszczenia prywatnie przechowują zserializowaną definicję na potrzeby odzyskiwania na granicy kroków. Nie archiwizują dowolnych katalogów roboczych ani nie rozstrzygają nieznanych efektów zewnętrznych.

## Aktualizacja istniejących integracji {#upgrading-existing-integrations}

Podczas aktualizacji kontraktu potoku dokonaj przeglądu zapisanych definicji oraz ich wywołujących:

- Nazwy kroków są stabilnymi identyfikatorami składającymi się z 1–80 liter, cyfr, znaków podkreślenia, kropek lub łączników. Przy zmianie nazwy kroku zaktualizuj odwołania w zależnościach.
- Bezpośredni wywołujący RPC pobierają definicję i przekazują jej pole `revision` jako `expectedRevision`. Przed wykonaniem aktualizacji wymagaj w tej odpowiedzi `conditionalUpdates: true`; starsze demony ignorują dodatkowe pola żądania i nie są w stanie wymusić warunku wstępnego aktualizacji. Cykliczny operator powinien przypiąć zweryfikowaną wersję `revision` i wstrzymać zlecanie po wystąpieniu konfliktu do czasu przeglądu zmiany przez operatora; nie może automatycznie akceptować nowszej definicji.
- Zastąp interpolację kodu źródłowego parametrami danych i usuń nieobsługiwane deskryptory wyzwalaczy. Istniejące zewnętrzne harmonogramy mogą nadal zlecać uruchomienia ręczne.
- Nowe integracje powiązane z wydaniem używają `kind: 'release'` oraz tożsamości artefaktu producenta. Właściciel rozwiązuje fizyczny plik wykonywalny. Istniejące definicje powłoki porównujące ścieżki bezwzględne lub wygenerowane wartości `PATH` wymagają osobno zweryfikowanego wywołującego oraz jawnej warunkowej aktualizacji definicji; ten kontrakt szkieletu nie przepisuje ich automatycznie.

Zwaliduj zaktualizowane definicje przed włączeniem cyklicznego zlecania. Ponowna rejestracja definicji jest operacją odrębną od wykonania jej kroków wdrożeniowych lub publikacyjnych.

Przypięta aplikacja cykliczna nie przypina automatycznie programów uruchamianych przez kroki powłoki. Spakuj jednorazowe punkty wejścia razem z aplikacją i użyj celu typu release dla tych skompilowanych elementów. Przechowuj mutowalne katalogi danych osobno. Mechanizm zlecający musi wymagać zweryfikowanego celu, argumentów, środowiska i wersji `revision`. Przejście na innego producenta wymaga jawnej warunkowej aktualizacji definicji; nie wolno po cichu akceptować zmienionego potoku ani kompilować narzędzia pomocniczego z kopii roboczej środowiska deweloperskiego podczas uruchomienia produkcyjnego.

## Postęp i błędy {#progress-and-failure}

Console prezentuje stany poszczególnych kroków, czas trwania, liczbę prób, kody wyjścia oraz dane wyjściowe. Otwórz uruchomienie, aby zobaczyć szczegóły; tabela historii pobiera podsumowania bez ściągania danych wyjściowych każdego uruchomienia. Nieudane odświeżenie jest wyświetlane jako dane nieaktualne. Na wąskich oknach szczegóły zajmują cały obszar roboczy, a długi kod i dane wyjściowe pozostają w obrębie własnego obszaru przewijania.

Polecenie `omnitron pipeline cancel <run-id>` najpierw rejestruje stan `cancelling`, wysyła sygnał do aktywnej pracy i oczekuje na zakończenie egzekutora przed zwróceniem stanu końcowego. Kroki zależne nie są uruchamiane po anulowaniu. Restart demona oznacza niedokończone uruchomienia jako `interrupted`; nigdy nie ponawia operacji automatycznie. Sprawdź efekty zewnętrzne przed ponownym uruchomieniem przerwanej operacji.

Próby typu release zachowują dowody wykonania o statusie `prepared`, `started`, `completed` lub `unconfirmed`. Jeśli wykonanie się rozpoczęło, ale nie można potwierdzić jego powiązania ani trwałego zakończenia, próba otrzymuje status `unconfirmed`, a automatyczne ponowienia są odrzucane. Odzyskiwanie oznacza niedokończone próby o statusie prepared/started jako unconfirmed, zachowując próby ukończone. Brak potwierdzenia uruchomienia procesu nie dowodzi, że nie wystąpił żaden efekt uboczny. Sprawdź efekty przed jawnym ponownym uruchomieniem. Dowód właściciela jest obserwacją, a nie dzierżawą procesu na poziomie systemu operacyjnego ani gwarancją wykonania dokładnie raz.

Lokalne grupy procesów oraz kanały SSH w Xec uczestniczą w anulowaniu. Polecenie, które celowo odłącza zdalny proces, może przeżyć swój kanał SSH; zamknięcie kanału nie jest dowodem na to, że wszystkie zdalne efekty uboczne ustały. W przypadku długotrwałych usług używaj zarządzanych zadań Omnitron lub jawnie odwracalnych playbooków.

## Własność SSH i niepewne efekty {#ssh-ownership-and-uncertain-effects}

Omnitron odpowiada za autoryzację, zaufane tożsamości węzłów, trwały stan operacji, audyt oraz prezentację. Xec odpowiada za uwierzytelnianie SSH, weryfikację hostów, ponowne użycie połączeń, kanały, SFTP, przekierowywanie oraz anulowanie. Aplikacje muszą korzystać z API i typów publicznych Xec zamiast bezpośredniego importowania biblioteki transportowej czy dodawania równoległej puli połączeń.

Xec 0.12 rozróżnia status `outcome-unknown` od znanego niepowodzenia polecenia: utrata odpowiedzi po wysłaniu zlecenia nie dowodzi, czy operacja została wykonana. Granica wykonania odmawia automatycznego ponowienia i wystawia `recoverable: false`. Sprawdź zdalny efekt lub uzgodnij potwierdzenie operacji przed jawnym ponowieniem. Przerwanie SFTP może pozostawić częściowy plik docelowy; funkcje pomocnicze wysyłania i pobierania nie są atomowymi transakcjami wdrożeniowymi. Trwały model operacji w Omnitron musi zachowywać to rozróżnienie zarówno w CLI, jak i w Console.

[Lista kontrolna wydania](./release-readiness.md) odróżnia tego zweryfikowanego kandydata źródłowego od zachowania zainstalowanej floty. Publikacja zależności oraz skoordynowana aktywacja pozostają odrębnymi krokami. Istniejące aplikacje nie potrzebują bezpośredniej zależności od transportu SSH.

## Ograniczenia zasobów {#resource-bounds}

| Zasób | Limit |
| --- | --- |
| Kroki na definicję | 32 |
| Aktywne uruchomienia na demona | 8 |
| Równoległe kroki na uruchomienie | 4 |
| Kod źródłowy na krok | 128 KiB |
| Parametry | 64 skalarne wartości JSON, łącznie 16 KiB |
| Zachowywane stdout/stderr | 32 KiB na strumień i krok |
| Żądanie historii | Maksymalnie 200 podsumowań |

Trwały zapis danych wyjściowych jest dławiony i oczekiwany, stosując przeciwciśnienie zamiast uruchamiania nieograniczonych zapisów do bazy danych. Strumień SSH w Xec respektuje przeciwciśnienie zapisu i unika drugiego nieograniczonego buforowania. Historia jawnie raportuje obcięcie danych. Znane wartości parametrów i poświadczeń oraz bloki kluczy prywatnych są maskowane; maskowanie działa na zasadzie best effort i nie zastępuje izolacji sekretów.

Demon udostępnia liczniki uruchomień o ograniczonym zestawie etykiet oraz histogramy czasu trwania za pośrednictwem istniejącej ścieżki metryk Titan. Kod, parametry użytkownika i identyfikatory uruchomień nie są etykietami metryk. Zobacz [Obserwowalność](./observability.md), aby dowiedzieć się, jak odpytywać sygnały, oraz [Dostęp do Console](./access.md) w sprawie efektywnych uprawnień.
