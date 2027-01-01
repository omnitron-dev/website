---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj wyniki diagnostyczne, śledź ich dowody i weryfikuj odzyskanie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Diagnostyka musi określać, co zawiodło, co zostało zaobserwowane oraz co może przywrócić działanie usługi. Omnitron stosuje ten sam kontrakt wyniku diagnostycznego w poleceniach, kondycji środowiska uruchomieniowego oraz adapterach powiadomień. Przechwycenie zdarzenia nie oznacza odzyskania sprawności, a przyjęcie komunikatu przez brokera nie oznacza, że osoba go otrzymała.

`doctor` sprawdza kompletny wewnętrzny schemat bazy danych, w tym tabelę `metrics_samples` z Titan. Standardowy test typów weryfikuje, czy lista wymaganych tabel obejmuje zarówno dziedziczone tabele modułów, jak i własne tabele Omnitron. Brakująca tabela metryk jest problemem bazy danych, a nie prawidłowym pustym wykresem.

## Badanie awarii {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` na żądanie sprawdza zamontowane wolumeny hosta (grupując je według odcisku gniazda, urządzenia oraz identyfikatora systemu plików i oznaczając `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` oraz `infra.health-probe`), natomiast `--compare-volumes <file>` porównuje zapisany zrzut wolumenów (`infra.volume-comparison`).

Diagnostyka węzłów w Console pokazuje te same wskaźniki kondycji co CLI. Wskaźnik `runtime-diagnostics` zachowuje nierozwiązane błędy środowiska uruchomieniowego. Rozwiń **Evidence and recovery**, aby zobaczyć przyczyny, liczbę wystąpień i kolejne kroki; link do logów zachowuje wybrany węzeł. Przełączenie węzłów natychmiast czyści odczyty poprzedniego węzła. Okno dialogowe wyświetla stan ładowania do momentu odpowiedzi wybranego węzła, a starsze żądanie nie może nadpisać nowszego sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i steruje zamykaniem; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic, nieprzechwycone wyjątki i błędy uruchomienia tworzą ustrukturyzowaną, zanonimizowaną diagnostykę |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał życia floty, rotacja logów i replikacja zachowują stan awarii do czasu udanego wykonania |
| Zależności startowe | Nieudane migracje, brak rejestracji w harmonogramie, telemetria, ślady oraz wybór lidera pozostają widoczne w kondycji |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofania oraz integralność migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłych i wieloznacznych obserwatorów docierają do wywołującego; błędy obserwatora cyklu życia powiadomień obniżają kondycję bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca kolejka wychodząca alertów zachowuje oczekujące przejścia i rejestruje błędy dostarczania, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia komunikaty zakolejkowane, duplikaty, niedostępnego konsumenta oraz nieudaną publikację |

Kondycja środowiska uruchomieniowego jest ograniczoną projekcją tego procesu demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje maksymalnie 100 aktywnych kodów diagnostycznych i zlicza ich powtórzenia. Trwałym zapisem jest log demona. Usunięte z bufora rekordy są zgłaszane jako utrata pokrycia projekcji; restart czyści stan lokalny procesu, a nie log. Nieobsłużone awarie nie są automatycznie uznawane za naprawione. Zadania okresowe czyszczą własny wynik diagnostyczny dopiero po kolejnym udanym wykonaniu.

Awaryjna granica stderr korzysta z natywnych zapisów synchronicznych. Pełny dysk, zamknięty potok lub niezapisywalny deskryptor nie może wyemitować nieobsłużonego błędu strumienia i zakończyć działania procesu nadrzędnego w trakcie raportowania innej awarii. Nieudane zapisy zachowują swoją liczbę, ostatni błąd i znacznik czasu w kondycji `runtime-diagnostics`, nawet po rozwiązaniu pierwotnego problemu. Rekordy te pozostają w ograniczonej pamięci; niedostępna pamięć masowa oznacza, że nie są trwale zapisywane. Kolejna udana próba zapisu wyjścia czyści bieżący błąd wyjścia, natomiast licznik niepowodzeń pozostaje. Kondycja ujścia logów Titan oraz trwały dziennik logów raportują własne asynchroniczne błędy i potwierdzenia zapisu; przyjęcie wywołania logowania nie dowodzi trwałości zapisu.

Monitor procesu obserwuje wyjątki bez zastępowania polityki zamykania Titan. Wyjątek krytyczny nie staje się bezpieczny przez samo jego zalogowanie. Prawidłowy status nie dowodzi również poprawności aplikacji: należy rejestrować domenowe sprawdzenia kondycji i monitorować ich pokrycie. Starsze demony bez wskaźnika środowiska uruchomieniowego pojawiają się w `doctor` jako niesprawdzone pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowego lustra. Pozostały dysk obsługuje odczyty i zapisy, ale kolejna awaria może wyłączyć całą macierz. Wykres wolnego miejsca ani pomyślne sprawdzenie kondycji aplikacji nie powiedzą, ile kopii danych pozostało.

Każdy demon Linux odczytuje własny inwentarz pamięci masowej jądra w interwale monitorowania. Wbudowana reguła **Linux storage degraded** otwiera krytyczny alert przy pierwszym potwierdzonym błędzie. W przypadku lustra RAID1 te trzy obserwacje mogą pojawić się w ramach tego samego incydentu.

| Obserwacja jądra | Interpretacja operatora |
| --- | --- |
| `md0` raportuje `degraded=1` oraz jeden z dwóch elementów w synchronizacji | Lustro utraciło nadmiarowość. |
| `nvme1` raportuje `state=dead` | Linux nie może już używać tego kontrolera. |
| `nvme1n1` raportuje `sectors=0` | Przestrzeń nazw nie udostępnia obecnie użytecznej pojemności. |

Otwórz **Alerts**, aby zidentyfikować raportujący węzeł. Przy dostępie do odczytu systemu **Inspect storage** przenosi bezpośrednio do karty **Storage** tego hosta. Użyj `omnitron --json system --node <node-id>`, aby uzyskać te same dane przez uwierzytelnioną sieć mesh. Błąd jądra wskazuje dotknięte urządzenia. Technik sprzętowy może użyć tych obserwacji do odróżnienia uszkodzonego dysku od problemów ze slotem, kontrolerem lub zasilaczem.

Powtarzające się próbki aktualizują ten sam incydent. Odłączony węzeł, nieczytelne urządzenie lub nadal odbudowujące się lustro nie mogą potwierdzić odzyskania sprawności. Gdy demon zaobserwuje przywrócenie dotkniętych urządzeń lub powiązanych z nimi luster, rejestruje przejście do stanu rozwiązanego. Demon źródłowy dostarcza krytyczne przejścia przez skonfigurowane ujście alertów. Kontroler pokazuje incydent po zsynchronizowaniu węzła. Najpierw zaktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania kondycji sprzętu.

## Proces, kondycja i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Console pokazują cykl życia procesu oddzielnie od kondycji aplikacji. **Running** oznacza, że oczekiwane procesy zostały zaobserwowane jako działające; nie dowodzi to, że ich sprawdzenia domenowe zakończyły się pomyślnie. **Healthy**, **Health warning**, **Unhealthy** i **Health unknown** opisują te sprawdzenia. Celowo zatrzymana aplikacja ma kondycję **Not running**, a nie wymyślony błąd sondy.

Szczegóły stosu zachowują informację o aplikacji, fizycznym węźle oraz nieudanych lub ostrzegawczych sprawdzeniach. Zdrowa replika nie może ukryć niezaobserwowanej repliki na innym węźle. Brakujące pomiary i nieudane odczyty właściciela lub węzła pozostają nieznane. Współbieżne lokalne procesy odczytujące stos współdzielą jedną obserwację właściciela, a proces zastąpiony podczas tego odczytu nie może odziedziczyć kondycji poprzedniego procesu. CLI i Console używają tego samego odczytu za pośrednictwem `stackHealthReading` i `healthLabel` z `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) to osobne sprawdzenie wstępne tylko do odczytu: wyjaśnia, czego wymagałoby lub co zmieniłoby uruchomienie. Nie uruchamia ono aplikacji i nie może ustalić kondycji przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Console sprawdzają uprawnienia do aprowizacji przed sprawdzeniem wywnioskowanych usług. W przypadku własności infrastruktury `controller` i `external`, sekcja **Infrastructure ownership** wyjaśnia, kto odpowiada za aprowizację i migracje, a **Application connections** pozostaje w stanie **unknown** do momentu faktycznego sprawdzenia osiągalności punktu końcowego, poświadczeń i schematu. Węzeł nie tworzy zastępczych baz danych ani kontenerów, aby ten odczyt stał się zielony. Sprzeczne deklaracje infrastruktury lub brak powiązania źródła kontrolera blokują diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom `omnitron node check <id>` lub otwórz **Węzły → Diagnostyka**. Oba widoki
korzystają z tego samego odczytu połączenia. Działająca aplikacja, maszyna osiągalna
przez SSH oraz działająca uwierzytelniona sesja RPC to odrębne obserwacje.

Widoki stosów i wydań raportują stan **Inwentarz zaobserwowany** lub **Inwentarz niedostępny**.
Ten drugi oznacza, że kontroler nie mógł odczytać własności aplikacji; nie dowodzi to,
że host lub transport jest offline. Topologia zachowuje taki węzeł jako **nieznany**,
a `stack status` raportuje jego inwentarz jako **niezaobserwowany**. Użyj diagnostyki
węzła, aby odróżnić awarię połączenia od niedostępnego właściciela procesu; replikacja
może pozostawać aktywna, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i kolejny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Niedawny heartbeat RPC i zweryfikowane poświadczenie usługi; sprawdź replikację osobno |
| Otwieranie / uwierzytelnianie | Trwa nawiązywanie połączenia |
| Rozłączono / ponawianie próby | Odczytaj błąd transportu, błąd czyszczenia, czas kolejnej próby i numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; stary udany ping nie oznacza bieżącej kondycji |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia, ale nie potrafi wykazać wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy czekają w kolejce, a przez 60 sekund nie nadeszło żadne potwierdzenie |
| Błąd replikacji | Sprawdź zgłoszony błąd odczytu, przetwarzania lub potwierdzenia; zakolejkowane wpisy pozostają oczekujące |
| Replikacja nieznana | Brak niedawnego uwierzytelnionego połączenia lub świeżego odczytu replikacji |

Węzeł główny (master) standardowo pobiera dane co 15 sekund. **Zsynchronizowany** oznacza
pustą kolejkę. **Nadąża** wymaga zarówno niedawnego potwierdzenia, jak i najstarszego
oczekującego wpisu poniżej 60 sekund. Samo świeże potwierdzenie nie może tego dowieść:
duża, stara zaległość może nadal nadrabiać. Starsze węzły bez dowodu wieku kolejki
pokazują stan **dostarczanie aktywne, wiek kolejki niedostępny** zamiast zielonego
stanu synchronizacji. Szczegóły diagnostyczne obejmują `oldestPendingAgeMs`, lokalny
dla węzła `lastSyncAgeMs` (aby uniknąć rozbieżności zegarów) oraz `deliveryRatePerSecond`
w kroczącym 60-sekundowym oknie, z uwzględnieniem czasu bezczynności. Wliczane są
tylko nowo potwierdzone wiersze; zduplikowane potwierdzenia nie odświeżają postępu.
Błędy odczytu bazy danych propagują się jako stan niedostępny, nigdy jako pusta kolejka.
Starsze pole `connected` węzła podrzędnego (slave) reprezentuje jego opcjonalny kanał
push i nie stanowi dowodu na temat replikacji sterowanej przez mastera. Nieudane żądanie
statusu jest wyświetlane jako **niedostępne** wraz z przyczyną.

Opcjonalny przekaźnik telemetrii ma własną jawną obserwację, interpretowaną identycznie
przez CLI i Console za pomocą `relayReading(data)` z `@omnitron-dev/omnitron/relay-reading`.
Kontroler korzystający z lokalnego agregatora bazy danych raportuje **lokalna baza danych**
bez wymagania zdalnego transportu. Zatrzymany przekaźnik, brakujący cel, błąd transportu
lub odrzucone wpisy pozostają widoczne. Workery raportują **nie dotyczy**, ponieważ ich
logi i metryki używają trwałego bufora wyjściowego replikacji; sprawdź dowody jego
potwierdzeń powyżej. Jest to jawna odpowiedź węzła, nigdy wniosek wyciągany z braku
błędu usługi. Starsze węzły bez tego kontraktu, nieudane uwierzytelnienie oraz nieudane
odczyty pozostają jako **niedostępne** z podaną przyczyną, bez fabrykowania liczników
zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz błędy heartbeatów wyzwalają ponowne połączenie
z narastającym opóźnieniem od 5 sekund do 2 minut. Czyszczenie peera i tunelu SSH
działa niezależnie i ma łączny pięciosekundowy limit czasu, dzięki czemu zawieszone
zamykanie nie może zablokować ponownych prób. Zastępcze połączenie uwierzytelnia się
ponownie. `authenticated` staje się prawdą dopiero po zaakceptowaniu poświadczenia
usługi przez tego peera i resetuje się po rozłączeniu. Odpowiedzi od starego peera
nie mogą nadpisać jego stanu ani potwierdzić nowej pracy. Operacje RPC nie są ponawiane
niejawnie; ponawianie dotyczy wyłącznie jawnie oznaczonych jako ponawialne,
idempotentnych operacji.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu opisują
obserwacje, a nie gwarancje między odpytywaniami. Console odświeża otwarte okno
diagnostyczne co pięć sekund i wstrzymuje żądania, gdy jest ono ukryte lub zajęte.

## Klasyczne usługi i ukończona praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ekosystemu.
Bez tego pozostają w stanie `degraded` z kodem `readiness_not_configured`: samo
`online` nie potwierdza gotowości. Natywne aplikacje typu bootstrap używają
`hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać ten werdykt.

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania
i opcjonalnie dopasowuje dokładne pola JSON najwyższego poziomu. Sprawdza to
zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. Dla frontendu użyj `/`
bez `expect`; dla usługi użyj pól domenowych. Odpowiedzi są ograniczone do 64 KiB;
diagnostyka nigdy nie zawiera treści odpowiedzi ani ciągów zapytania z adresu URL.
Poświadczenia w adresie URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po faktycznie ukończonej pracy**, a nie na podstawie timera niezależnego od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować stan `unhealthy` z nazwanymi testami, które zawiodły,
oraz wskazówką naprawczą. Początkowy raport `degraded` może wyjaśniać, że pierwszy
cykl jest nadal w toku. Oczekuj na każdy zapis; helper atomowo podmienia plik w trybie
0600. Poza supervisorem, gdy ścieżka raportu nie jest skonfigurowana, wywołanie nie
wykonuje żadnej operacji. Nie ma automatycznego pozytywnego sygnału heartbeat. Ustaw
limit świeżości tak, aby obejmował rzeczywistą pracę oraz jej normalny przedział
bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości raport
powoduje niepowodzenie testu gotowości.

Omnitron przekazuje `OMNITRON_HEALTH_FILE` (rozwiązywane względem `cwd` aplikacji)
oraz świeże `OMNITRON_RUN_ID` do każdego klasycznego uruchomienia. Wrappery muszą
dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. Inne
języki mogą atomowo publikować ten sam kontrakt JSON w kodowaniu UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas Uniksowy w milisekundach w momencie zakończenia; użyj rzeczywistego
czasu, a nie wartości z tego przykładu. Raporty akceptują 1–32 nazwane testy i maksymalnie
64 KiB. Dowiązania symboliczne oraz pliki specjalne są odrzucane. Ogólnej awarii nie
można ukryć za pomocą przechodzących testów. Workery typu bootstrap używają hooka
kondycji Titan zamiast plików heartbeat.

Pomiary są wyzwalane na żądanie przez czytniki kondycji. Współbieżne odczyty
współdzielą sondę; wyniki są buforowane przez `intervalMs` (domyślnie 5 sekund). Zmiana
konfiguracji lub uruchomienia unieważnia tę pamięć podręczną. Przejścia stanów generują
zdarzenia `application.readiness.changed` w logach demona. Polecenie CLI `health`,
zadeklarowane sondy `health-check` oraz Console korzystają z tych samych pomiarów.
Po dodaniu deklaracji heartbeat zrestartuj dany worker, aby otrzymał zmienne kanału.

### Niemodyfikowalne wydania {#immutable-releases}

Operator może dodać sprawdzanie gotowości HTTP bez edytowania zainstalowanego wydania.
W pliku `~/.omnitron/config.json` węzła klucz `applicationReadiness` mapuje dokładne
kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na przykład:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Scal to pole z istniejącą konfiguracją demona; nie zastępuj innych ustawień.
Kontrolowany restart demona aktywuje tę zmianę. Symbole wieloznaczne oraz wstrzykiwanie
heartbeat są odrzucane. Jest to rozwiązanie awaryjne, gdy aplikacja nie posiada
deklaracji gotowości; deklaracja należąca do aplikacji ma pierwszeństwo. Natywna kondycja
domenowa jest zawsze zachowana. Nowe wydanie aplikacji powinno deklarować własny
kontrakt, co pozwoli usunąć to zastępcze ustawienie operatora podczas standardowego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Dockera odczytuje stan Dockera oraz lokalny rejestr stosów. Kontenery
włączonego lub uruchomionego stosu lokalnego są wymagane: brakujące lub zatrzymane
kontenery powodują negatywny wynik kondycji. Testy kondycji w stanie unhealthy/starting
pozostają widoczne. Czysto zatrzymany kontener znanego wyłączonego stosu lokalnego jest
raportowany jako celowo nieaktywny; jego stary, nieudany wynik healthcheck nie jest
traktowany jako bieżąca awaria. Mechanizm ten nigdy nie uruchamia, nie usuwa ani nie
odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu uzgadniacza**
swojego aktywnego stosu jest raportowany jako wycofany. Sama zgodność nazwy stosu
nie dowodzi wycofania. Wycofany kontener, który wciąż działa, pozostaje ostrzeżeniem,
a brakujące wymagane kontenery nadal powodują błąd.

Nieznana własność stanowi ostrzeżenie, a nie dowód na to, że kontener jest zbędny.
Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty stanu
docelowego pozostają jawne. Przed zmianą intencji sprawdź konfigurację projektu,
rozruch stosu oraz logi kontenerów. Niedostępność Dockera powoduje błąd wskaźnika nawet
wtedy, gdy buforowany stan uzgadniacza deklarował gotowość. Wszystkie jednoczesne
przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany
proces działa. Worker z działającą pętlą zdarzeń może nadal nie być w stanie zatwierdzać
danych ani ukończyć swojej operacji biznesowej.

Zaimplementuj `hooks.onHealthCheck(app)` w funkcji bootstrap i zwróć publiczny
kontrakt `AppHealthAnswer`:

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

Nazwij uszkodzoną zależność lub strumień. Dołącz stabilny kod błędu, zaobserwowany stan,
wpływ na usługę oraz kolejny przydatny krok weryfikacji. Zwróć te informacje w
`checks[].message`; prywatny obiekt `details` nie jest przekazywany jako testy
diagnostyczne. Demon dodaje prefiks z nazwami aplikacji/procesu i przekazuje te same
komunikaty do `omnitron health <app>` oraz widoku kondycji aplikacji w Console.

- Testuj pomyślnie wykonaną pracę oraz świeżość danych, a nie samą łączność. Redis może
  odpowiadać na `PING`, jednocześnie odrzucając zapisy z powodu OOM; kolektor może
  odbierać zdarzenia, nie zatwierdzając żadnego z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle oraz
  nieczytelne odpowiedzi nie mogą stawać się zdrowe poprzez pustą listę lub domyślny status.
- Zachowaj werdykt awarii workera podczas adaptacji starszego formatu kondycji. Nie
  podnoś jego statusu tylko dlatego, że adapter nie potrafi zidentyfikować przyczyny.
- Loguj przejścia awarii i odzyskiwania sprawności za pomocą strukturalnego loggera Titan.
  Dołącz identyfikację zasobu oraz dowody, pomijaj niezmienione zdrowe odpytania i unikaj
  sekretów oraz surowych ładunków żądań.
- Przywracaj stan zdrowia dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne
  połączenie źródła może pozostawić okno danych niekompletne przez kilka minut; zachowaj
  to wyjaśnienie do czasu, aż okno będzie nadawać się do użytku. Nie usuwaj dowodów
  awarii ani nie fabrykuj brakujących danych.

Aby połączyć już ukończone testy domenowe w jeden wynik `AppHealthAnswer` bez
powtarzania sondowania (z zachowaniem tolerowanych niekrytycznych awarii), użyj
`aggregateAppHealth(checks, { running, nonCritical })` eksportowanego z
`@omnitron-dev/omnitron/health`.

Aby zweryfikować wymagane tabele, kolumny i klucze obce PostgreSQL podczas uruchamiania
bez wciągania środowiska wykonawczego demona Omnitron, zaimportuj samodzielny moduł
sprawdzania schematu z `@omnitron-dev/omnitron/readiness` (reeksportowany z
`@omnitron-dev/titan-database/readiness`):

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza
niemodyfikowalnymi artefaktami workerów. Zweryfikuj przypięte artefakty przed i po
aktywacji i zrestartuj wyłącznie dotkniętego workera. Odzyskiwanie operacyjne nie może
po cichu tworzyć nowej implementacji pod istniejącą tożsamością eksperymentu.

## Nadzorowanie konserwacji tym samym kontraktem kondycji {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemu, gdy wymaga ona niezależnego cyklu życia. Użyj komponentu Titan Scheduler do obsługi interwałów, zapobiegania nakładaniu się wykonań oraz zamykania. Zwracaj nazwane sprawdzenia przez `onHealthCheck`, dzięki czemu CLI i Console raportują tę samą politykę, ostatnią ukończoną próbę, pojemność zależności oraz akcję naprawczą. Samo tyknięcie harmonogramu nie jest dowodem na to, że operacja się powiodła.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga zarówno granicy wieku, jak i potwierdzenia przez każdą grupę konsumentów. Sprawdzaj pozycje grup i oczekujące wpisy atomowo wraz z usuwaniem; granica obliczona podczas poprzedniej obserwacji może być już nieaktualna. Odmów czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ogranicz zakres pracy na cykl i ponawiaj, przeliczając granicę na nowo po utraconej odpowiedzi. Domyślnie ustawiaj komponent konserwacyjny wielokrotnego użytku w tryb obserwacji; aktywne usuwanie uczyń jawną polityką wdrożeniową.

Odzyskiwanie pojemności musi pozostać możliwe wtedy, gdy zwykłe zapisy są odrzucane. Na przykład przycinanie strumienia w locie dołączone do `XADD` nie może zwolnić pamięci, gdy Redis odrzuca cały zapis z błędem OOM. Przetestuj niezależne czyszczenie w warunkach tej rzeczywistej awarii, a także przy oczekujących wpisach, nieprzeczytanej kolejce zaległości, wielu konsumentach oraz tworzeniu konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi odczytywać budżet zapisu i zachowywać stan awarii do czasu wznowienia użytecznej pracy.

Loguj przejścia stanów oraz zwięzłe podsumowania wykonanej pracy, a nie każde udane odpytanie. Prezentuj tryb wyłącznie obserwacji i zablokowane czyszczenie jako zdegradowaną gotowość wraz z powodem zatrzymania danych. Oddziel konserwację od niezmiennych artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może zmieniać zarejestrowanej implementacji eksperymentu. Udokumentuj również własne limity retencji producenta; strażnik konserwacji nie może obiecywać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` lub z `@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalne działanie naprawcze.
- `DiagnosticEvent`: znalezisko wraz z `eventId`, znacznikiem czasu, źródłem, stanem zgłoszenia/rozwiązania oraz opcjonalnymi identyfikatorami korelacji i zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania lub duplikatu albo odrzuca.
- `describeError`: ograniczone pod względem długości i bezpieczne wobec cykli formatowanie zagnieżdżonych przyczyn, w tym `AggregateError` i kodów sterowników baz danych. `describeError(error, 0, sensitiveValues)` dodatkowo maskuje przekazane wartości poświadczeń przed przycięciem komunikatów lub zagnieżdżonych przyczyn; użyj tej funkcji, gdy błąd podprocesu może zawierać poświadczenia jako argumenty pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, filtruje pola według listy dozwolonych, maskuje typowe formy poświadczeń oraz ogranicza rozmiar tekstu i dowodów przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Maskowanie poświadczeń jest warstwą obronną, a nie przyzwoleniem na dołączanie treści żądań, danych osobowych, literałów SQL czy dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty ładunku nie są przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo odseparowane. Uniwersalny mostek korzysta ze skonfigurowanego transportu `titan-notifications`, jego kolejki, polityki ponowień oraz DLQ. Nie tworzy żadnego konkurencyjnego silnika dostarczania i niczego nie wysyła, dopóki nie zostanie jawnie podłączony i wywołany.

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

Zarejestruj konsumenta przed publikacją. Komunikaty używają typu `operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem jest `diagnostics.operational`; zdarzenia krytyczne i błędów zgłaszają zapotrzebowanie na priorytet pilny lub wysoki. Deduplikacja wykorzystuje tożsamość zdarzenia oraz przejście stanu w 24-godzinnym oknie transportu. Ponownie używaj tej samej tożsamości przy kolejnych próbach. Dostarczenie poza tym oknem może skutkować duplikatem, a odbiorcy muszą pozostać idempotentni. Potwierdzenie zakolejkowania poświadcza wyłącznie przyjęcie przez brokera. O dalszym dostarczeniu decydują potwierdzenie konsumenta, ponowienia i obsługa DLQ; nie deklaruje się gwarancji dostarczenia dokładnie raz (exactly-once) end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną publikację. Awaria jednego strumienia odrzuca cały fan-out, nawet jeśli inne strumienie go zaakceptowały. Ponawiaj z tą samą tożsamością zdarzenia: potwierdzone strumienie zdeduplikują ponowienie, podczas gdy strumienie z awarią mogą je przyjąć. Awarie Redis i nieprawidłowe potwierdzenia nigdy nie są traktowane jako duplikaty. Przyczyny transportowe są zachowywane z maskowaniem poświadczeń, włącznie z sytuacją, gdy obserwator błędów zawiedzie równocześnie z publikacją. Pozwala to istniejącemu trwałemu producentowi utrzymać swój oczekujący rekord do momentu, aż wszystkie pasujące strumienie potwierdzą zdarzenie.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne poprzez kodowanie procentowe. Podczas aktualizacji klucze wcześniej modyfikowane przez zastępowanie podkreśleniem rozpoczynają nowe okno deduplikacji brokera. Idempotentność konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłączanie istniejącego outboxa alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek `monitoring.alertSink` na wspólny kontrakt. Wywołaj ją z udostępnionej metody skonfigurowanej jako docelowy odbiornik alertów. Zachowuje ona stabilne tożsamości pomiędzy ponowieniami oraz generuje odrębne tożsamości zdarzeń dla aktywacji i rozwiązania.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox alertów dostarcza obecnie krytyczne przejścia stanów alertów do skonfigurowanych odbiorników. Ten adapter nie przekazuje automatycznie wszystkich linii logów ani znalezisk z czasu wykonania. Jego znacznik czasu rejestruje moment odbioru w adapterze; oryginalna tożsamość alertu pozostaje dostępna na potrzeby korelacji. Trasowanie do komunikatorów, poświadczenia, polityka odbiorców i eskalacja należą do obowiązków konsumenta i należy je dodać osobno.

## Lista kontrolna wstrzykiwania awarii {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofywania transakcji, brakującego konsumenta alertów, odrzuconą obsługę zdarzenia oraz odzyskiwanie sprawności po każdej przejściowej awarii. Sprawdź pierwotną przyczynę, stan kondycji i kod wyjścia, a następnie upewnij się, że ponowienia nie powtarzają zatwierdzonych efektów. [Gwarancje migracji](migrations.md) opisują granice transakcji oraz sum kontrolnych stosowane przez wszystkie warstwy frameworka.


## Wyczerpanie miejsca na dysku i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest natychmiast odnotowywany i zachowywany przez rezydującego właściciela wykonania. Nie staje się on nieobsłużonym odrzuceniem obietnicy. Migawki właściciela raportują oczekujące zapisy, liczbę nieudanych zapisów oraz bieżący błąd utrwalania; `execution.state-persistence` udostępnia to samo znalezisko w stanie kondycji CLI i Console. Późniejsza udana **pełna** migawka lub wyczyszczenie mogą przywrócić trwałość bieżącego stanu. Do tego czasu opróżnianie stanu właściciela kończy się odrzuceniem, a czystego zamknięcia nie można poświadczyć.

Wskaźnik kondycji `log-sinks` raportuje awarie docelowych ujść backendu oraz luki bajtowe. `execution.log-sinks` raportuje równoważne dowody z rezydującego właściciela. Zdrowe dzienniki nadal odbierają rekordy, gdy inne miejsce docelowe jest zapełnione. Późniejsze udane zapisy nie wymazują wcześniejszych niepotwierdzonych lub utraconych bajtów, a treść błędów niestandardowych transportów jest wykluczana z odpowiedzi kondycji. Sprawdź pojemność ujść oraz zachowane dzienniki przed sformułowaniem twierdzenia o kompletności historycznej.

Sam zerowy kod wyjścia backendu nie dowodzi celowego zamknięcia platformy. Gdy właściciel zniknie, nadzorca wymaga potwierdzenia `clean:true` zgodnego z zaobserwowanym PID właściciela i bieżącym uruchomieniem hosta, zanim zakończy pracę ze statusem zatrzymanym. Nieczyste, brakujące lub nieaktualne potwierdzenie utrzymuje strażnika zablokowanego z powodem uzgadniania; nigdy nie uruchamia on kolejnego właściciela ponad ocalałymi procesami aplikacji. Jeśli nie można zapisać własnego pliku stanu nadzorcy, jego prywatny status przechowuje ten błąd utrwalania w pamięci.
