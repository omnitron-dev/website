---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj wyniki diagnostyczne, analizuj dowody i weryfikuj przywracenie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Diagnostyka musi określać, co zawiodło, co zaobserwowano i co może przywrócić
działanie usługi. Omnitron stosuje ten sam kontrakt wyniku diagnostycznego w
poleceniach, stanie zdrowia środowiska uruchomieniowego oraz adapterach
powiadomień. Przechwycenie zdarzenia nie oznacza odzyskania sprawności, a
akceptacja przez brokera nie oznacza, że wiadomość dotarła do odbiorcy.

`doctor` sprawdza kompletny schemat wewnętrznej bazy danych, w tym tabelę
`metrics_samples` systemu Titan. Standardowa weryfikacja typów w testach
sprawdza, czy lista wymaganych tabel obejmuje zarówno tabele dziedziczone po
modułach, jak i własne tabele Omnitron. Brakująca tabela metryk to problem
bazodanowy, a nie poprawny, pusty wykres.

## Analiza awarii {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` bada na żądanie zamontowane wolumeny hosta (grupując po
odcisku gniazda, urządzeniu oraz identyfikatorze systemu plików i oznaczając
`capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`,
`infra.volume-capacity` oraz `infra.health-probe`), natomiast
`--compare-volumes <file>` porównuje różnice względem zapisanej migawki
wolumenów (`infra.volume-comparison`).

Widok diagnostyki węzła w Console pokazuje te same wskaźniki stanu zdrowia co
CLI. Wskaźnik `runtime-diagnostics` przechowuje nierozwiązane awarie środowiska
uruchomieniowego. Rozwiń sekcję **Dowody i przywracanie sprawności**, aby
zobaczyć przyczyny, liczbę wystąpień i kolejne kroki; odnośnik do logów
zachowuje wybrany węzeł. Przełączenie węzła natychmiast czyści odczyty
poprzedniego węzła. Okno dialogowe wyświetla stan ładowania do momentu
odpowiedzi wybranego węzła, a starsze żądanie nie może nadpisać nowszego
sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i kontroluje zamykanie procesu; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic (unhandled rejections), nieprzechwycone wyjątki i błędy uruchamiania generują ustrukturyzowaną, zredagowaną diagnostykę |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał życia floty (fleet heartbeat), rotacja logów i replikacja zachowują stan awarii do czasu pomyślnego wykonania |
| Zależności startowe | Nieudane migracje, brak rejestracji w harmonogramie, telemetria, ślady (traces) oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofania (rollback) oraz naruszenia integralności migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłe i wieloznaczne (wildcard) docierają do wywołującego; awarie obserwatorów cyklu życia powiadomień obniżają stan zdrowia bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca kolejka wychodząca alertów (outbox) zachowuje oczekujące przejścia stanów i rejestruje błędy dostarczania, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia komunikaty zakolejkowane, duplikaty, niedostępnego konsumenta oraz nieudaną publikację |

Stan zdrowia środowiska uruchomieniowego to ograniczona projekcja tego procesu
demona, a nie drugi trwały magazyn zdarzeń. Przechowuje najwyżej 100 aktywnych
kodów diagnostycznych i zlicza powtórzenia. Trwałym zapisem jest log demona.
Usunięte z bufora rekordy są raportowane jako utracone pokrycie projekcji;
restart czyści stan lokalny procesu, a nie log. Nieobsłużone awarie nie są
automatycznie uznawane za naprawione. Zadania okresowe czyszczą swój własny
wynik diagnostyczny dopiero po kolejnym pomyślnym wykonaniu.

Awaryjna granica wyjścia stderr używa natywnych zapisów synchronicznych. Pełny
dysk, zamknięty potok lub deskryptor bez uprawnień do zapisu nie może wyemitować
nieobsłużonego błędu strumienia i zakończyć działania właściciela podczas
raportowania innej awarii. Nieudane zapisy zachowują swoją liczbę, ostatni błąd i
znacznik czasu w stanie zdrowia `runtime-diagnostics`, nawet po ustąpieniu
pierwotnego problemu. Rekordy te pozostają w ograniczonej pamięci; niedostępność
pamięci masowej oznacza, że nie są trwale zapisywane. Kolejna udana próba
zapisu czyści bieżący błąd wyjścia, podczas gdy licznik niepowodzeń pozostaje.
Stan zdrowia ujścia (sink) loggera Titan oraz trwały dziennik logów raportują
własne błędy asynchroniczne i potwierdzenia zapisu (commit); samo przyjęcie
wywołania logowania nie dowodzi trwałości zapisu.

Monitor procesów obserwuje wyjątki bez zastępowania polityki zamykania Titan.
Krytyczny wyjątek nie staje się bezpieczny przez samo zalogowanie go. Zdrowy
status nie dowodzi również poprawności aplikacji: rejestruj domenowe testy
stanu zdrowia i monitoruj ich pokrycie. Starsze demony bez wskaźnika
środowiska uruchomieniowego pojawiają się w `doctor` jako niezbadane pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowego
lustra (mirror). Pozostały dysk obsługuje odczyty i zapisy, ale kolejna awaria
może wyłączyć macierz. Wykres wolnego miejsca ani pomyślny test stanu zdrowia
aplikacji nie powiedzą Ci, ile kopii danych pozostało.

Każdy demon Linux odczytuje własny inwentarz pamięci masowej jądra w interwale
monitorowania. Wbudowana reguła **Degradacja pamięci masowej Linux** otwiera
krytyczny alert przy pierwszej potwierdzonej usterce. Dla lustra RAID1 w tym
samym incydencie mogą pojawić się te trzy obserwacje.

| Obserwacja jądra | Interpretacja operatorska |
| --- | --- |
| `md0` zgłasza `degraded=1` oraz jednego z dwóch członków w synchronizacji | Lustro utraciło nadmiarowość. |
| `nvme1` zgłasza `state=dead` | Linux nie może już używać tego kontrolera. |
| `nvme1n1` zgłasza `sectors=0` | Przestrzeń nazw (namespace) nie udostępnia obecnie użytecznej pojemności. |

Otwórz **Alerty**, aby zidentyfikować raportujący węzeł. Mając uprawnienia do
odczytu systemu, przycisk **Sprawdź pamięć masową** przenosi Cię bezpośrednio do
karty **Pamięć masowa** tego hosta. Użyj `omnitron --json system --node <node-id>`,
aby uzyskać te same dane przez uwierzytelnioną sieć mesh. Błąd jądra wskazuje
dotknięte urządzenia. Technik sprzętowy może użyć tych obserwacji do odróżnienia
uszkodzonego dysku od problemów ze slotem, kontrolerem lub zasilaniem.

Powtarzające się próbki aktualizują ten sam incydent. Rozłączony węzeł,
nieczytelne urządzenie lub lustro w trakcie odbudowy nie mogą potwierdzić
odzyskania sprawności. Gdy demon zaobserwuje przywrócenie dotkniętych urządzeń lub
powiązanych z nimi luster, rejestruje przejście do stanu rozwiązanego. Demon
źródłowy dostarcza przejścia krytyczne przez skonfigurowane ujście alertów.
Kontroler wyświetla incydent po synchronizacji węzła. Najpierw zaktualizuj
kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne
miejsce bez raportowania stanu zdrowia sprzętu.

## Proces, stan zdrowia i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Console wyświetlają cykl życia procesu
oddzielnie od stanu zdrowia aplikacji. **Działa** oznacza, że oczekiwane procesy
zostały zaobserwowane w trybie online; nie dowodzi to, że ich testy domenowe
zakończyły się sukcesem. **Zdrowy**, **Ostrzeżenie o stanie**, **Niezdrowy** i
**Stan zdrowia nieznany** opisują te testy. Celowo zatrzymana aplikacja ma stan
zdrowia **Nie działa**, zamiast sztucznie wygenerowanego błędu sondy.

Szczegóły stosu zachowują informacje o aplikacji, węźle fizycznym oraz
nieudanych lub ostrzegawczych testach. Zdrowa replika nie może ukryć
niezaobserwowanej repliki na innym węźle. Brakujące pomiary oraz nieudane
odczyty właściciela lub węzła pozostają nieznane. Współbieżne lokalne
czytniki stosu współdzielą jeden odczyt właściciela, a proces zastąpiony w
trakcie tego odczytu nie może odziedziczyć stanu zdrowia poprzedniego procesu.
CLI i Console używają tego samego odczytu za pośrednictwem `stackHealthReading`
oraz `healthLabel` z pakietu `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Wymagania wstępne uruchomienia** (`stack diagnose`) to osobna kontrola
wstępna (preflight) tylko do odczytu: wyjaśnia, czego wymagałoby lub co
zmieniłoby uruchomienie. Nie uruchamia aplikacji i nie może ustalić stanu
zdrowia przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Console
badają uprawnienia do aprowizacji (provisioning authority) przed sprawdzeniem
wywnioskowanych usług. W przypadku własności infrastruktury `controller` i
`external`, sekcja **Własność infrastruktury** wyjaśnia, kto jest właścicielem
aprowizacji/migracji, a sekcja **Połączenia aplikacji** pozostaje **nieznana**
do czasu faktycznego sprawdzenia osiągalności punktów końcowych, poświadczeń i
schematu. Węzeł nie tworzy zastępczych baz danych ani kontenerów, aby ten odczyt
stał się zielony. Sprzeczne deklaracje infrastruktury lub brak powiązania źródła
kontrolera blokują diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom polecenie `omnitron node check <id>` lub otwórz **Węzły → Diagnostyka**. Oba widoki korzystają z tego samego odczytu połączenia. Działająca aplikacja, maszyna osiągalna przez SSH oraz działająca uwierzytelniona sesja RPC to odrębne obserwacje.

Widoki stosów i wydań raportują stan **Inwentarz zaobserwowany** lub **Inwentarz niedostępny**. Ten drugi oznacza, że kontroler nie mógł odczytać własności aplikacji; nie dowodzi to, że host lub warstwa transportowa są offline. Topologia zachowuje taki węzeł jako **nieznany**, a `stack status` raportuje jego inwentarz jako **niezaobserwowany**. Użyj diagnostyki węzła, aby odróżnić awarię połączenia od niedostępnego właściciela procesu — replikacja może pozostawać aktywna nawet wtedy, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i następny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Świeży heartbeat RPC i zweryfikowane poświadczenie usługi; sprawdź replikację osobno |
| Otwieranie / uwierzytelnianie | Trwa nawiązywanie połączenia |
| Rozłączono / ponawianie próby | Odczytaj błąd transportu, błąd czyszczenia, czas kolejnej próby i numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; stary udany ping nie świadczy o bieżącej kondycji |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia, ale nie potrafi potwierdzić wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy czekają w kolejce i przez 60 sekund nie dotarło żadne potwierdzenie |
| Błąd replikacji | Sprawdź zgłoszony błąd odczytu, przetwarzania lub potwierdzenia; zakolejkowane wpisy nadal oczekują |
| Stan replikacji nieznany | Brak świeżego uwierzytelnionego połączenia lub aktualnego odczytu replikacji |

Węzeł główny (master) zazwyczaj pobiera dane co 15 sekund. **Zsynchronizowany** oznacza pustą kolejkę. **Nadąża** wymaga zarówno niedawnego potwierdzenia, jak i najstarszego oczekującego wpisu młodszego niż 60 sekund. Samo świeże potwierdzenie nie wystarczy do potwierdzenia tego stanu: duży, stary zaległy bufor może nadal nadrabiać zaległości. Starsze węzły bez danych o wieku kolejki wyświetlają **dostarczanie aktywne, wiek kolejki niedostępny** zamiast zielonego stanu synchronizacji. Szczegóły diagnostyczne obejmują `oldestPendingAgeMs`, lokalny dla węzła `lastSyncAgeMs` (aby uniknąć rozbieżności zegarów) oraz `deliveryRatePerSecond` w kroczącym 60-sekundowym oknie, z uwzględnieniem czasu bezczynności. Uwzględniane są wyłącznie nowo potwierdzone wiersze; zduplikowane potwierdzenia nie odświeżają postępu. Błędy odczytu bazy danych propagują się jako stan niedostępny, nigdy jako pusta kolejka. Starsze pole `connected` węzła podrzędnego (slave) reprezentuje jego opcjonalny kanał wypychania (push) i nie stanowi dowodu na działanie replikacji sterowanej przez węzeł główny. Nieudane żądanie statusu jest wyświetlane jako **niedostępne**, wraz z podaniem przyczyny.

Opcjonalny przekaźnik telemetrii (telemetry relay) ma własną jawną obserwację, interpretowaną identycznie przez CLI oraz Console za pomocą `relayReading(data)` z `@omnitron-dev/omnitron/relay-reading`. Kontroler korzystający z lokalnego agregatora bazy danych raportuje **lokalna baza danych**, bez wymagania zdalnego transportu. Zatrzymany przekaźnik, brakujący cel, awaria transportu lub odrzucone wpisy pozostają widoczne. Workery raportują **nie dotyczy**, ponieważ ich logi i metryki korzystają z trwałej skrzynki nadawczej replikacji (outbox); jej potwierdzenia należy sprawdzać powyżej. Jest to jawna odpowiedź węzła, nigdy domysł na podstawie błędu braku usługi. Starsze węzły bez tego kontraktu, nieudane uwierzytelnienie oraz nieudane odczyty pozostają **niedostępne** wraz z podaniem przyczyny, bez fabrykowania liczników zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz błędy heartbeatów wyzwalają ponowne połączenie z narastającym opóźnieniem (backoff) od 5 sekund do 2 minut. Czyszczenie peera oraz tunelu SSH działa niezależnie i ma łączny pięciosekundowy limit czasu, dzięki czemu zawieszone zamykanie nie może zablokować ponownych prób. Zastępcze połączenie przechodzi ponowne uwierzytelnienie. `authenticated` przyjmuje wartość true dopiero po zaakceptowaniu poświadczenia usługi przez tego peera i resetuje się przy rozłączeniu. Odpowiedzi ze starego peera nie mogą nadpisać jego stanu ani potwierdzić nowych zadań. Operacje RPC nie są ponawiane niejawnie; jedynie operacje jawnie oznaczone jako ponawialne i idempotentne korzystają z ponawiania.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu opisują zaobserwowane stany, a nie gwarancje między odpytywaniami. Console odświeża otwarte okno diagnostyczne co pięć sekund i wstrzymuje żądania, gdy jest ono ukryte lub zajęte.

## Klasyczne usługi i wykonana praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ecosystem. Bez tego pozostają w stanie `degraded` z kodem `readiness_not_configured`: sam status `online` nie oznacza gotowości. Natywne aplikacje bootstrapowe korzystają z `hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać ten werdykt.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania i opcjonalnie dopasowuje dokładne pola JSON najwyższego poziomu. Sprawdza to zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. W przypadku frontendu użyj `/` bez `expect`; w przypadku usługi użyj pól domenowych. Odpowiedzi są ograniczone do 64 KiB; diagnostyka nigdy nie zawiera treści odpowiedzi ani parametrów zapytania URL. Poświadczenia w adresie URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po rzeczywistym ukończeniu pracy**, a nie według timera niezależnego od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować status `unhealthy` wraz z nazwanymi testami, które zawiodły, oraz wskazówką naprawczą. Początkowy raport `degraded` może wyjaśniać, że pierwszy cykl jest jeszcze w toku. Oczekuj na każdy zapis; funkcja pomocnicza atomowo zastępuje plik o uprawnieniach 0600. Poza supervisorem, gdy ścieżka raportu nie jest skonfigurowana, jest to operacja pusta (no-op). Nie ma automatycznego zdrowego heartbeatu. Ustaw limit świeżości tak, aby obejmował faktyczną pracę oraz jej normalny interwał bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości raport powoduje niespełnienie warunku gotowości.

Omnitron przekazuje do każdego klasycznego uruchomienia zmienne `OMNITRON_HEALTH_FILE` (rozwiązywaną względem `cwd` aplikacji) oraz świeże `OMNITRON_RUN_ID`. Wrappery muszą dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. Inne języki mogą atomowo publikować ten sam kontrakt JSON w kodowaniu UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas uniksowy w milisekundach w chwili ukończenia; użyj rzeczywistego czasu, a nie tego z przykładu. Raporty akceptują od 1 do 32 nazwanych testów i maksymalnie 64 KiB. Dowiązania symboliczne oraz pliki specjalne są odrzucane. Ogólnej awarii nie da się ukryć za pomocą przechodzących testów. Workery bootstrapowe korzystają z hooka kondycji Titan zamiast plików heartbeat.

Pomiary są wyzwalane na żądanie przez czytniki kondycji. Współbieżne odczyty współdzielą sondę; wyniki są buforowane przez `intervalMs` (domyślnie 5 sekund). Zmiana konfiguracji lub nowe uruchomienie unieważnia tę pamięć podręczną. Przejścia stanów generują w logach demona zdarzenia `application.readiness.changed`. Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Console korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeatu uruchom ponownie dany worker, aby otrzymał zmienne kanału.

### Niemodyfikowalne wydania {#immutable-releases}

Operator może dodać kontrolę gotowości HTTP bez edytowania zainstalowanego wydania. W pliku `~/.omnitron/config.json` węzła pole `applicationReadiness` mapuje dokładne kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na przykład:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Scal to pole z istniejącą konfiguracją demona; nie zastępuj innych ustawień. Kontrolowany restart demona aktywuje tę zmianę. Symbole wieloznaczne oraz wstrzykiwanie heartbeatu są odrzucane. Jest to mechanizm zapasowy na wypadek, gdy aplikacja nie ma własnej deklaracji gotowości; deklaracja zdefiniowana przez aplikację ma pierwszeństwo. Natywna kondycja domenowa jest zawsze zachowywana. Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć ten zapasowy wpis operatora podczas standardowego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Docker odczytuje stan z Dockera oraz lokalnego rejestru stosów. Kontenery włączonego lub działającego stosu lokalnego są wymagane: brakujące lub zatrzymane kontenery powodują niepowodzenie testu kondycji. Kontrole kondycji w stanie unhealthy/starting pozostają widoczne. Czysto zatrzymany kontener znanego, wyłączonego stosu lokalnego jest raportowany jako celowo nieaktywny; jego stary, nieudany wynik healthchecku nie jest traktowany jako bieżąca awaria. Mechanizm ten nigdy nie uruchamia, nie usuwa ani nie odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu reconcilera** swojego aktywnego stosu jest raportowany jako wycofany. Sama zgodna nazwa stosu nie wystarcza do potwierdzenia wycofania. Wycofany kontener, który nadal działa, pozostaje ostrzeżeniem, a brakujące wymagane kontenery nadal powodują błąd.

Nieznana własność jest ostrzeżeniem, a nie dowodem na to, że kontener jest zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty stanu docelowego pozostają jawne. Przed zmianą intencji sprawdź konfigurację projektu, uruchamianie stosu oraz logi kontenera. Niedostępność Dockera powoduje błąd wskaźnika nawet wtedy, gdy zapisany w pamięci podręcznej stan reconcilera deklarował gotowość. Wszystkie jednoczesne przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany proces działa. Worker ze sprawną pętlą zdarzeń nadal może nie być w stanie zatwierdzać danych ani ukończyć swojej operacji biznesowej.

Zaimplementuj `hooks.onHealthCheck(app)` w bootstrapie i zwróć publiczny kontrakt `AppHealthAnswer`:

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

Nazwij uszkodzoną zależność lub strumień. Dołącz stabilny kod błędu, zaobserwowany stan, wpływ na usługę oraz kolejny przydatny krok weryfikacji. Zwróć te informacje w `checks[].message`; prywatny obiekt `details` nie jest przekazywany jako testy diagnostyczne. Demon dodaje prefiksy z nazwami aplikacji/procesów i przekazuje te same komunikaty do `omnitron health <app>` oraz widoku kondycji aplikacji w Console.

- Badaj pomyślnie wykonaną pracę i jej świeżość, a nie samą łączność. Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy z powodu OOM; kolektor może odbierać zdarzenia, nie zatwierdzając żadnego z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle oraz nieczytelne odpowiedzi nie mogą zostać uznane za zdrowe przez pustą listę lub domyślny status.
- Zachowaj werdykt awarii workera podczas adaptowania starszego formatu kondycji. Nie podnoś jego statusu tylko dlatego, że adapter nie potrafi zidentyfikować przyczyny.
- Loguj przejścia w stan awarii i powrotu do zdrowia za pomocą strukturalnego loggera Titan. Dołączaj identyfikację zasobu oraz dowody, pomijaj niezmienione zdrowe odpytania i unikaj sekretów oraz surowych ładunków żądań.
- Przywracaj status zdrowy dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne połączenie źródła może pozostawić niekompletne okno danych przez kilka minut; zachowaj to wyjaśnienie do czasu, aż okno będzie nadawać się do użycia. Nie usuwaj dowodów awarii ani nie wymyślaj brakujących danych.

Aby zagregować już zakończone testy domenowe do pojedynczego obiektu `AppHealthAnswer` bez powtarzania sondowania (z zachowaniem tolerowanych błędów niekrytycznych), użyj funkcji `aggregateAppHealth(checks, { running, nonCritical })` eksportowanej z `@omnitron-dev/omnitron/health`.

Aby zweryfikować wymagane tabele, kolumny i klucze obce PostgreSQL podczas uruchamiania bez wciągania środowiska uruchomieniowego demona Omnitron, zaimportuj samodzielny moduł sprawdzania schematu z `@omnitron-dev/omnitron/readiness` (eksportowany ponownie z `@omnitron-dev/titan-database/readiness`):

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

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza niemodyfikowalnymi artefaktami workera. Zweryfikuj przypięte artefakty przed aktywacją i po niej oraz uruchom ponownie tylko właściwy worker. Odzyskiwanie operacyjne nie może po cichu tworzyć nowej implementacji pod istniejącą tożsamością eksperymentu.

## Nadzoruj konserwację za pomocą tego samego kontraktu kondycji {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemu, gdy wymaga ona
niezależnego cyklu życia. Użyj Titan Schedulera do obsługi interwałów, zapobiegania
nakładaniu się zadań i zamykania. Zwracaj nazwane sprawdzenia przez `onHealthCheck`,
aby CLI i Console raportowały tę samą politykę, ostatnią ukończoną próbę, pojemność
zależności oraz akcję naprawczą. Samo tyknięcie harmonogramu nie jest dowodem na to,
że jego operacja zakończyła się sukcesem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga
zarówno granicy wieku, jak i potwierdzenia przez każdą grupę konsumentów. Sprawdzaj
pozycje grup i oczekujące wpisy atomowo wraz z usuwaniem; granica obliczona podczas
poprzedniej obserwacji może być już nieaktualna. Odmów czyszczenia, gdy brakuje
wymaganego konsumenta dziennika. Ograniczaj ilość pracy na cykl i ponawiaj,
przeliczając granicę na nowo po utraconej odpowiedzi. Domyślnie ustaw komponent
konserwacyjny wielokrotnego użytku w trybie obserwacji; aktywne usuwanie uczyń
jawną polityką wdrożeniową.

Odzyskiwanie pojemności musi pozostać możliwe wtedy, gdy zwykłe zapisy są odrzucane.
Na przykład wbudowane przycinanie strumienia dołączone do `XADD` nie może zwolnić
pamięci, gdy Redis odrzuca cały zapis z błędem OOM. Przetestuj niezależne czyszczenie
w warunkach tej rzeczywistej awarii, a także dla oczekujących wpisów, nieprzeczytanych
zaległości, wielu konsumentów oraz tworzenia konsumenta między obserwacją a
wykonaniem. Wskaźnik pojemności musi odczytywać budżet zapisu i zachowywać stan
awarii do momentu wznowienia użytecznej pracy.

Loguj przejścia stanów i ograniczone podsumowania pracy, a nie każde udane odpytanie.
Prezentuj tryb samej obserwacji oraz zablokowane czyszczenie jako zdegradowaną
gotowość wraz z powodem zachowania danych. Oddziel konserwację od niezmiennych
artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może zmieniać zarejestrowanej
implementacji eksperymentu. Udokumentuj również własne limity retencji producenta;
strażnik konserwacji nie może składać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` lub z
`@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalny środek zaradczy.
- `DiagnosticEvent`: znalezisko wraz z `eventId`, znacznikiem czasu, źródłem,
  stanem zgłoszonym/rozwiązanym (raised/resolved) oraz opcjonalnymi identyfikatorami
  korelacji lub zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania/duplikatu albo odrzuca.
- `describeError`: ograniczone pod względem rozmiaru i bezpieczne wobec cykli formatowanie
  zagnieżdżonych przyczyn, w tym `AggregateError` oraz kodów sterowników baz danych.
  `describeError(error, 0, sensitiveValues)` maskuje również przekazane wartości
  poświadczeń przed przycięciem komunikatów lub zagnieżdżonych przyczyn; używaj tego,
  gdy błąd podprocesu może zawierać poświadczenia jako argumenty pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, filtruje pola według listy dozwolonych
  (allowlist), maskuje typowe formy poświadczeń i ogranicza rozmiar tekstu oraz dowodów
  przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Maskowanie poświadczeń jest warstwą obronną, a
nie pozwoleniem na dołączanie ciał żądań, danych osobowych, literałów SQL czy
dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty ładunków nie są
przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo oddzielone. Uniwersalny mostek
korzysta ze skonfigurowanego transportu `titan-notifications`, jego kolejki, polityki
ponowień oraz DLQ. Nie tworzy żadnego konkurencyjnego silnika dostarczania i niczego
nie wysyła, dopóki nie zostanie jawnie podpięty i wywołany.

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

Zarejestruj konsumenta przed publikacją. Komunikaty używają typu
`operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem jest
`diagnostics.operational`; zdarzenia krytyczne i błędy żądają odpowiednio pilnego i
wysokiego priorytetu. Deduplikacja wykorzystuje tożsamość zdarzenia i przejście stanu
w 24-godzinnym oknie transportowym. Używaj tej samej tożsamości przy kolejnych
ponowieniach. Dostarczenie poza tym oknem może powodować duplikaty, dlatego odbiorcy
muszą pozostać idempotentni. Potwierdzenie zakolejkowania potwierdza jedynie przyjęcie
przez brokera. O dalszym dostarczaniu decydują potwierdzenia konsumenta, ponowienia i
obsługa DLQ; nie jest deklarowana gwarancja dokładnie jednokrotnego dostarczenia
end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną publikację.
Awaria jednego strumienia odrzuca cały fan-out, nawet jeśli inne strumienie go
zaakceptowały. Ponów próbę z tą samą tożsamością zdarzenia: potwierdzone strumienie
zdeduplikują ponowienie, podczas gdy strumienie, które zawiodły, będą mogły je
przyjąć. Awarie Redisa i nieprawidłowe potwierdzenia nigdy nie są traktowane jako
duplikaty. Przyczyny błędów transportowych są zachowywane z maskowaniem poświadczeń,
włącznie z sytuacją, gdy obserwator błędów zawiedzie równolegle z publikacją. Pozwala
to istniejącemu trwałemu producentowi utrzymać oczekujący rekord do czasu, aż wszystkie
pasujące strumienie potwierdzą zdarzenie.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne poprzez kodowanie procentowe.
Podczas aktualizacji klucze wcześniej zmieniane przez podstawianie podkreśleniem
rozpoczynają nowe okno deduplikacji brokera. Idempotentność konsumenta musi obejmować
ponowienia przekraczające tę granicę wdrożenia.

## Podłącz istniejący outbox alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek `monitoring.alertSink` na
wspólny kontrakt. Wywołuj go z udostępnionej metody skonfigurowanej jako twój
odbiornik alertów (`alertSink`). Zachowuje stabilne tożsamości między ponowieniami
oraz generuje osobne tożsamości dla zdarzeń wywołania (firing) i rozwiązania
(resolved).

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox alertów dostarcza obecnie przejścia alertów krytycznych do skonfigurowanych
odbiorników. Ten adapter nie przekazuje automatycznie wszystkich linii logów ani
znalezisk z czasu wykonania. Jego znacznik czasu rejestruje moment odbioru w
adapterze; oryginalna tożsamość alertu pozostaje dostępna na potrzeby korelacji.
Trasowanie w komunikatorach, poświadczenia, polityka odbiorców i eskalacja pozostają
po stronie konsumenta i należy je dodać osobno.

## Lista kontrolna wstrzykiwania awarii {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofywania transakcji
(rollback), brak konsumenta alertów, odrzucony handler zdarzeń oraz odzyskiwanie
sprawności po każdej awarii przejściowej. Sprawdź pierwotną przyczynę, stan kondycji
oraz kod wyjścia, a następnie zweryfikuj, że ponowienia nie powtarzają już
zatwierdzonych efektów. [Gwarancje migracji](migrations.md) opisują granice transakcji
i sum kontrolnych używane przez wszystkie warstwy frameworka.


## Wyczerpanie przestrzeni dyskowej i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest obserwowany natychmiast i zachowywany przez
rezydującego właściciela wykonania. Nie staje się nieobsłużonym odrzuceniem obietnicy
(unhandled promise rejection). Migawki właściciela raportują oczekujące zapisy,
liczbę nieudanych zapisów oraz bieżący błąd persystencji; `execution.state-persistence`
udostępnia to samo znalezisko w statusie kondycji CLI i Console. Późniejsza udana
**pełna** migawka lub wyczyszczenie może przywrócić trwałość bieżącego stanu. Do tego
czasu zrzut stanu właściciela jest odrzucany i nie można poświadczyć czystego
zamknięcia.

Wskaźnik kondycji `log-sinks` raportuje awarie miejsc docelowych backendu oraz luki
bajtowe. `execution.log-sinks` raportuje równoważne dowody dla rezydującego
właściciela. Zdrowe dzienniki nadal otrzymują rekordy, gdy inne miejsce docelowe jest
pełne. Późniejsze udane zapisy nie wymazują wcześniejszych niepotwierdzonych lub
utraconych bajtów, a niestandardowy tekst błędu transportu jest wykluczony z
odpowiedzi kondycji. Sprawdź pojemność odbiorników oraz zachowane dzienniki przed
sformułowaniem wniosku o kompletności danych historycznych.

Sam zerowy kod wyjścia backendu nie dowodzi zamierzonego zamknięcia platformy. Gdy
właściciel zniknie, nadzorca (supervisor) wymaga potwierdzenia `clean:true`
pasującego do obserwowanego PID właściciela oraz bieżącego uruchomienia hosta, zanim
zakończy działanie ze statusem zatrzymania. Brudne, brakujące lub nieaktualne
potwierdzenie utrzymuje strażnika (guardian) w stanie zablokowanym z powodem
uzgadniania (reconciliation); nigdy nie uruchamia on kolejnego właściciela ponad
ocalałymi procesami aplikacji. Jeśli własny plik stanu nadzorcy nie może zostać
zapisany, jego prywatny status zachowuje ten błąd persystencji w pamięci.

Na zarządzanych hostach głównych (master) z wirtualnymi `storageRoots`,
`ControllerMetricsStorage` chroni rezerwy hosta, odraczając zapisy metryk PostgreSQL
poniżej progu rezerwy `1/16` (przy jednoczesnym utrzymaniu aktywnego czyszczenia
retencyjnego) oraz dławiąc powtarzające się okresowe wskaźniki (`sampledOut` względem
`droppedSamples`; zobacz
[ochrona rezerwy hosta wirtualnego](./observability.md#virtual-host-reserve-protection)).
Zaufane harmonogramy wsadowe wspierane przez [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
zgłaszają `StorageJournalFullError` (`reason: 'limit' | 'storage'`), gdy osiągnięty
zostanie limit przestrzeni lub slotów dziennika, udostępniają `declineReady` oraz
`recoverCommitted` na `TrustedJournal`, a także uzgadniają przerwane zgłoszenia za
pomocą `reconcile(id)` na uchwycie `bindStorageJob(...)` bez wydawania nowych
rezerwacji.
