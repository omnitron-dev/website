---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj wyniki diagnostyczne, śledź ich dowody i weryfikuj odzyskiwanie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Diagnostyka musi określać, co zawiodło, co zaobserwowano i co może przywrócić
działanie usługi. Omnitron stosuje ten sam kontrakt wyników diagnostycznych w
poleceniach, stanie zdrowia środowiska uruchomieniowego oraz adapterach
powiadomień. Przechwycenie błędu nie oznacza odzyskania sprawności, a przyjęcie
komunikatu przez brokera nie oznacza, że odbiorca faktycznie otrzymał wiadomość.

`doctor` sprawdza kompletny schemat wewnętrznej bazy danych, w tym tabelę
`metrics_samples` należącą do Titan. Standardowe sprawdzanie typów w testach
weryfikuje, czy lista wymaganych tabel obejmuje zarówno odziedziczone tabele
modułów, jak i własne tabele Omnitron. Brakująca tabela metryk jest problemem
bazy danych, a nie prawidłowym, pustym wykresem.

## Badanie awarii {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Diagnostyka węzła w Console pokazuje te same wskaźniki stanu zdrowia co CLI.
Wskaźnik `runtime-diagnostics` przechowuje nierozwiązane awarie środowiska
uruchomieniowego. Rozwiń sekcję **Evidence and recovery** (Dowody i odzyskiwanie),
aby zobaczyć przyczyny, liczbę wystąpień i kolejne kroki; odnośnik do logów
zachowuje wybrany węzeł. Przełączenie węzłów natychmiast czyści odczyty
poprzedniego węzła. Okno dialogowe wyświetla stan ładowania do momentu
odpowiedzi wybranego węzła, a starsze żądanie nie może nadpisać nowszego
sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i steruje zamykaniem; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic (unhandled rejections), nieprzechwycone wyjątki i błędy uruchamiania generują ustrukturyzowaną, zredagowaną diagnostykę |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał życia floty (heartbeat), rotacja logów i replikacja zachowują stan awarii do czasu pomyślnego wykonania |
| Zależności startowe | Nieudane migracje, brakująca rejestracja harmonogramu, telemetria, ślady (traces) oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofania (rollback) oraz naruszenia integralności migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Błędy asynchronicznych obserwatorów zwykłych i wieloznacznych (wildcard) docierają do wywołującego; błędy obserwatora cyklu życia powiadomień obniżają stan zdrowia bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca skrzynka nadawcza (outbox) alertów przechowuje oczekujące przejścia stanów i rejestruje błędy dostarczania, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia wiadomości zakolejkowane, duplikaty, niedostępnego konsumenta oraz nieudaną publikację |

Stan zdrowia środowiska uruchomieniowego jest ograniczoną projekcją tego procesu
demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje najwyżej 100
aktywnych kodów diagnostycznych i zlicza powtórzenia. Trwałym zapisem jest log
demona. Usunięte z pamięci wpisy są raportowane jako utrata pokrycia projekcji;
restart czyści stan lokalny procesu, ale nie log. Nieobsłużone awarie nie są
automatycznie uznawane za naprawione. Zadania okresowe czyszczą własny wynik
diagnostyczny dopiero po kolejnym pomyślnym wykonaniu.

Awaryjna granica wyjścia stderr używa natywnych zapisów synchronicznych. Pełny
dysk, zamknięty potok (pipe) lub niezapisywalny deskryptor nie mogą wyemitować
nieobsłużonego błędu strumienia i zakończyć procesu właściciela podczas
raportowania innej awarii. Nieudane zapisy zachowują swój licznik, ostatni błąd
i znacznik czasu w stanie zdrowia `runtime-diagnostics`, nawet po ustąpieniu
pierwotnego problemu. Rekordy te pozostają w ograniczonej pamięci; niedostępna
pamięć masowa oznacza, że nie są trwale zapisywane. Kolejna udana próba zapisu
czyści bieżący błąd wyjścia, podczas gdy licznik błędów pozostaje zachowany. Stan
zdrowia ujścia (sink) loggera Titan oraz trwały dziennik logów raportują własne
błędy asynchroniczne i potwierdzenia zatwierdzenia (commit); samo przyjęcie
wywołania logowania nie dowodzi trwałości zapisu.

Monitor procesu obserwuje wyjątki bez zastępowania polityki zamykania Titan.
Wyjątek krytyczny nie staje się bezpieczny przez samo zalogowanie go. Zdrowy
status nie dowodzi też poprawności działania aplikacji: należy rejestrować
domenowe testy kondycji (health checks) i monitorować ich pokrycie. Starsze
demony bez wskaźnika środowiska uruchomieniowego pojawiają się w `doctor` jako
niezweryfikowane pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowego lustra (mirror). Pozostały dysk obsługuje odczyty i zapisy, ale kolejna awaria może wyłączyć całą macierz z użytku. Wykres wolnego miejsca ani pomyślny test kondycji aplikacji nie powiedzą, ile kopii danych pozostało.

Każdy demon Linux odczytuje własną inwentaryzację pamięci masowej z jądra systemu w interwale monitorowania. Wbudowana reguła **Linux storage degraded** otwiera alert krytyczny przy pierwszej potwierdzonej usterce. W przypadku lustra RAID1 w tym samym incydencie mogą pojawić się następujące trzy obserwacje.

| Obserwacja jądra | Interpretacja operatora |
| --- | --- |
| `md0` zgłasza `degraded=1` i jeden z dwóch elementów w synchronizacji | Lustro utraciło nadmiarowość. |
| `nvme1` zgłasza `state=dead` | Linux nie może już używać tego kontrolera. |
| `nvme1n1` zgłasza `sectors=0` | Przestrzeń nazw nie udostępnia obecnie żadnej użytecznej pojemności. |

Otwórz **Alerts** (Alerty), aby zidentyfikować raportujący węzeł. Mając uprawnienia do odczytu systemu, przycisk **Inspect storage** (Zbadaj pamięć masową) przeniesie Cię bezpośrednio do karty **Storage** (Pamięć masowa) tego hosta. Użyj `omnitron --json system --node <node-id>`, aby uzyskać te same dane przez uwierzytelnioną sieć mesh. Usterka jądra identyfikuje dotknięte urządzenia. Technik sprzętowy może wykorzystać te obserwacje do odróżnienia uszkodzonego dysku od problemów z gniazdem, kontrolerem lub zasilaniem.

Powtarzające się próbki aktualizują ten sam incydent. Rozłączony węzeł, nieczytelne urządzenie lub lustro wciąż w trakcie odbudowy nie mogą potwierdzić odzyskania sprawności. Gdy demon zaobserwuje przywrócenie sprawności dotkniętych urządzeń lub powiązanych z nimi luster, rejestruje przejście w stan rozwiązany. Demon źródłowy dostarcza krytyczne przejścia stanów przez skonfigurowane ujście alertów. Kontroler pokazuje incydent po zsynchronizowaniu węzła. Najpierw zaktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania stanu sprzętu.

## Proces, stan zdrowia i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Console pokazują cykl życia procesu oddzielnie
od stanu zdrowia aplikacji. **Running** (Działa) oznacza, że oczekiwane procesy
zostały zaobserwowane jako aktywne; nie dowodzi to, że ich testy domenowe
przeszły pomyślnie. **Healthy** (Zdrowa), **Health warning** (Ostrzeżenie o
stanie zdrowia), **Unhealthy** (Niezdrowa) i **Health unknown** (Stan zdrowia
nieznany) opisują właśnie te testy. Celowo zatrzymana aplikacja ma stan zdrowia
**Not running** (Nie działa), zamiast wymyślonego błędu sondy.

Szczegóły stosu zachowują informacje o aplikacji, węźle fizycznym oraz testach
zakończonych niepowodzeniem lub ostrzeżeniem. Zdrowa replika nie może ukryć
niezaobserwowanej repliki na innym węźle. Brakujące pomiary oraz nieudane odczyty
właściciela/węzła pozostają nieznane. Współbieżne lokalne procesy odczytujące
stan stosu współdzielą jedną obserwację właściciela, a proces zastąpiony w
trakcie tego odczytu nie może odziedziczyć stanu zdrowia poprzedniego procesu.
CLI i Console używają tego samego odczytu za pośrednictwem `stackHealthReading`
oraz `healthLabel` z `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Wymagania wstępne uruchomienia** (`stack diagnose`) to osobne sprawdzenie
wstępne w trybie tylko do odczytu: wyjaśnia, czego wymagałoby lub co zmieniłoby
uruchomienie. Nie uruchamia aplikacji i nie może określić stanu zdrowia
przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Console
sprawdzają organ odpowiedzialny za aprowizację przed sprawdzeniem wywnioskowanych
usług. Dla własności infrastruktury typu `controller` i `external`, sekcja
**Infrastructure ownership** (Własność infrastruktury) wyjaśnia, kto odpowiada
za aprowizację/migracje, a **Application connections** (Połączenia aplikacji)
pozostaje w stanie **unknown** (nieznane) do czasu faktycznego sprawdzenia
osiągalności punktu końcowego, poświadczeń i schematu. Węzeł nie tworzy
zastępczych baz danych ani kontenerów, aby ten odczyt był zielony. Sprzeczne
deklaracje infrastruktury lub brakujące powiązanie źródła kontrolera blokują
diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz
[własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom `omnitron node check <id>` lub otwórz **Nodes → Diagnostics** (Węzły →
Diagnostyka). Oba narzędzia korzystają z tego samego odczytu połączenia.
Działająca aplikacja, maszyna osiągalna przez SSH oraz działająca
uwierzytelniona sesja RPC to odrębne obserwacje.

Widoki stosu i wydania raportują **Inventory observed** (Inwentarz
zaobserwowany) lub **Inventory unavailable** (Inwentarz niedostępny). To drugie
oznacza, że kontroler nie mógł odczytać własności aplikacji; nie dowodzi to, że
host lub warstwa transportowa są offline. Topologia zachowuje ten węzeł jako
**unknown** (nieznany), a `stack status` raportuje jego inwentarz jako
**unobserved** (niezaobserwowany). Skorzystaj z diagnostyki węzła, aby odróżnić
awarię połączenia od niedostępnego właściciela procesu; replikacja może
pozostawać aktywna, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i kolejny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Świeży sygnał życia (heartbeat) RPC i zweryfikowane poświadczenie usługi; sprawdź replikację osobno |
| Otwieranie / uwierzytelnianie | Nawiązywanie połączenia jest w toku |
| Rozłączono / ponawianie | Odczytaj błąd transportu, błąd czyszczenia, czas kolejnej próby oraz numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; stary udany ping nie świadczy o bieżącym stanie zdrowia |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia, ale nie potrafi potwierdzić wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy czekają, a przez 60 sekund nie nadeszło żadne potwierdzenie |
| Replikacja kończy się błędem | Sprawdź zgłoszony błąd odczytu, przetwarzania (ingestion) lub potwierdzenia; zakolejkowane wpisy pozostają oczekujące |
| Replikacja nieznana | Brak niedawnego uwierzytelnionego połączenia lub świeżego odczytu replikacji |

Węzeł główny (master) standardowo pobiera dane co 15 sekund. **Zsynchronizowano**
(In sync) oznacza pustą kolejkę. **Nadążanie** (Keeping up) wymaga zarówno
niedawnego potwierdzenia, jak i najstarszego oczekującego wpisu młodszego niż 60
sekund. Samo świeże potwierdzenie nie wystarczy do udowodnienia tego stanu: duża,
stara zaległość wciąż może być w trakcie nadrabiania. Starsze węzły bez dowodu
wieku kolejki pokazują stan **dostarczanie aktywne, wiek kolejki niedostępny**,
zamiast zielonego stanu synchronizacji. Szczegóły diagnostyczne obejmują
`oldestPendingAgeMs`, lokalny dla węzła `lastSyncAgeMs` (aby uniknąć
rozbieżności zegarów) oraz `deliveryRatePerSecond` w kroczącym 60-sekundowym
oknie, wliczając czas bezczynności. Uwzględniane są wyłącznie nowo potwierdzone
wiersze; zduplikowane potwierdzenia nie odświeżają postępu. Błędy odczytu bazy
danych są propagowane jako stan niedostępny, nigdy jako pusta kolejka. Starsze
pole `connected` węzła podrzędnego (slave) reprezentuje jego opcjonalny kanał
push i nie stanowi dowodu na replikację sterowaną przez węzeł główny. Nieudane
żądanie statusu jest wyświetlane jako **unavailable** (niedostępne) wraz z
przyczyną.

Opcjonalny przekaźnik telemetrii (telemetry relay) ma własną jawną obserwację,
interpretowaną identycznie przez CLI i Console za pomocą `relayReading(data)` z
`@omnitron-dev/omnitron/relay-reading`. Kontroler korzystający z lokalnego
agregatora bazy danych raportuje **local database** (lokalna baza danych) bez
wymagania zdalnego transportu. Zatrzymany przekaźnik, brakujący cel, awaria
transportu lub odrzucone wpisy pozostają widoczne. Węzły robocze (workers)
raportują **not applicable** (nie dotyczy), ponieważ ich logi i metryki
korzystają z trwałej skrzynki nadawczej replikacji; sprawdź powyższe dowody jej
potwierdzeń. Jest to jawna odpowiedź węzła, nigdy wnioskowanie na podstawie błędu
braku usługi. Starsze węzły bez tego kontraktu, nieudane uwierzytelnienie oraz
nieudane odczyty pozostają w stanie **unavailable** (niedostępne) z podaniem
przyczyny, bez fabrykowania liczników zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz błędy sygnału życia (heartbeat) wyzwalają
ponowne łączenie z wykładniczym wycofywaniem (backoff) od 5 sekund do 2 minut.
Czyszczenie połączenia równorzędnego (peer) i tunelu SSH działa niezależnie i
ma łączny limit czasu pięciu sekund, więc zablokowane zamknięcie nie może
zablokować ponownych prób. Zastępcze połączenie uwierzytelnia się ponownie. Pole
`authenticated` przyjmuje wartość true dopiero po zaakceptowaniu poświadczenia
usługi przez ten węzeł równorzędny i resetuje się przy rozłączeniu. Odpowiedzi
ze starego połączenia nie mogą nadpisać jego stanu ani potwierdzić nowych zadań.
Operacje RPC nie są odtwarzane niejawnie; ponowne próby dotyczą wyłącznie
operacji jawnie oznaczonych jako ponawialne i idempotentne.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` i `lastPullAt`. Te znaczniki czasu
opisują obserwacje, a nie gwarancje pomiędzy odpytaniami. Console odświeża
otwarte okno diagnostyczne co pięć sekund i wstrzymuje żądania, gdy jest ukryte
lub zajęte.

## Klasyczne usługi i wykonana praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ekosystemu. Bez niego pozostają w stanie `degraded` z kodem `readiness_not_configured`: samo `online` nie potwierdza gotowości. Aplikacje natywnego bootstrapu używają `hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać tę ocenę.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania i opcjonalnie dopasowuje dokładne pola JSON najwyższego poziomu. Sprawdza to zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. W przypadku frontendu użyj `/` bez `expect`; w przypadku usługi użyj pól domenowych. Odpowiedzi są ograniczone do 64 KiB; diagnostyka nigdy nie zawiera ciał odpowiedzi ani ciągów zapytań URL. Dane uwierzytelniające w adresie URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po faktycznie wykonanej pracy**, a nie według timera niezależnego od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Błędy powinny publikować stan `unhealthy` z nazwanymi nieudanymi kontrolami oraz wskazówką dotyczącą naprawy. Początkowy raport `degraded` może wyjaśniać, że pierwszy cykl jest nadal w toku. Oczekuj na zakończenie każdego zapisu; funkcja pomocnicza atomowo zastępuje plik o uprawnieniach 0600. Poza nadzorcą, gdy ścieżka raportu nie jest skonfigurowana, jest to operacja bez efektu (no-op). Nie ma automatycznego sygnału heartbeat potwierdzającego zdrowy stan. Ustaw limit świeżości tak, aby obejmował rzeczywistą pracę wraz z jej normalnym interwałem bezczynności; brakujący, nieaktualny, źle sformułowany lub pochodzący z przyszłości raport powoduje niespełnienie warunku gotowości.

Omnitron przekazuje `OMNITRON_HEALTH_FILE` (rozwiązywane względem `cwd` aplikacji) oraz świeże `OMNITRON_RUN_ID` do każdego klasycznego uruchomienia. Wrappery muszą dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. Inne języki mogą atomowo publikować ten sam kontrakt JSON zakodowany w UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas uniksowy w milisekundach w momencie ukończenia; użyj rzeczywistego czasu, a nie wartości z tego przykładu. Raporty akceptują od 1 do 32 nazwanych kontroli i maksymalnie 64 KiB. Dowiązania symboliczne i pliki specjalne są odrzucane. Ogólna awaria nie może zostać ukryta przez pomyślne kontrole. Workery bootstrapu używają hooka zdrowia Titan zamiast plików heartbeat.

Pomiary są wyzwalane na żądanie przez czytniki stanu zdrowia. Współbieżne odczyty współdzielą sondę; wyniki są buforowane przez czas `intervalMs` (domyślnie 5 sekund). Zmiana konfiguracji lub nowe uruchomienie unieważnia tę pamięć podręczną. Przejścia stanów generują zdarzenia `application.readiness.changed` w logach demona. Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Console korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeat zrestartuj powiązany worker, aby otrzymał zmienne kanału.

### Niezmienne wydania {#immutable-releases}

Operator może dodać gotowość HTTP bez edytowania zainstalowanego wydania. W pliku `~/.omnitron/config.json` węzła `applicationReadiness` mapuje dokładne kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na przykład:

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

Scal to pole z istniejącą konfiguracją demona; nie zastępuj innych ustawień. Kontrolowany restart demona aktywuje tę konfigurację. Symbole wieloznaczne i wstrzykiwanie heartbeat są odrzucane. Jest to rozwiązanie awaryjne (fallback), gdy aplikacja nie ma deklaracji gotowości; deklaracja należąca do aplikacji ma pierwszeństwo. Natywny stan zdrowia domeny jest zawsze zachowywany. Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć to zapasowe ustawienie operatorskie podczas zwykłego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Dockera odczytuje stan z Dockera oraz lokalnego rejestru stosów. Kontenery włączonego lub działającego lokalnego stosu są wymagane: brakujące lub zatrzymane kontenery oznaczają błąd stanu zdrowia. Kontrole zdrowia w stanie unhealthy/starting pozostają widoczne. Czysto zatrzymany kontener znanego, wyłączonego lokalnego stosu jest raportowany jako celowo nieaktywny; jego stary, nieudany healthcheck nie jest traktowany jako bieżąca awaria. Nigdy nie uruchamia to, nie usuwa ani nie odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu reconcilera** jego aktywnego stosu jest raportowany jako wycofany. Sama pasująca nazwa stosu nie może dowodzić wycofania. Wycofany kontener, który nadal działa, pozostaje ostrzeżeniem, a brakujące wymagane kontenery nadal powodują błąd.

Nieznana przynależność jest ostrzeżeniem, a nie dowodem na to, że kontener jest zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty stanu docelowego pozostają jawne. Przed zmianą intencji sprawdź konfigurację projektu, uruchamianie stosu i logi kontenerów. Niedostępność Dockera powoduje błąd wskaźnika, nawet jeśli buforowany stan reconcilera deklarował gotowość. Wszystkie jednoczesne przyczyny błędów są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany proces działa. Worker z działającą pętlą zdarzeń nadal może nie być w stanie zatwierdzać danych ani ukończyć swojej operacji biznesowej.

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

Nazwij niesprawną zależność lub strumień. Dołącz stabilny kod błędu, zaobserwowany warunek, wpływ na usługę oraz kolejne przydatne sprawdzenie. Zwróć te informacje w `checks[].message`; prywatny obiekt `details` nie jest przekazywany jako kontrole diagnostyczne. Demon poprzedza je prefiksem z nazwami aplikacji/procesów i przekazuje te same komunikaty do `omnitron health <app>` oraz widoku stanu zdrowia aplikacji w Console.

- Sonduj pomyślną pracę i aktualność danych, a nie samą łączność. Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy z powodu OOM; kolektor może odbierać zdarzenia bez zatwierdzania któregokolwiek z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle i nieczytelne odpowiedzi nie mogą stać się zdrowe za sprawą pustej listy lub domyślnego statusu.
- Zachowaj werdykt awarii workera podczas adaptowania starszego formatu stanu zdrowia. Nie podnoś jego statusu tylko dlatego, że adapter nie potrafi zidentyfikować przyczyny.
- Loguj przejścia w stan awarii i odzyskiwania za pomocą ustrukturyzowanego loggera Titan. Uwzględniaj tożsamość zasobu i dowody, tłum niezmienione zdrowe odpytywania oraz unikaj sekretów i surowych ładunków żądań.
- Przywracaj zdrowy stan dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne połączenie źródła może pozostawić okno danych niekompletne przez kilka minut; zachowuj to wyjaśnienie, dopóki okno nie stanie się użyteczne. Nie wymazuj dowodów awarii ani nie zmyślaj brakujących danych.

Aby zweryfikować wymagane tabele, kolumny i klucze obce PostgreSQL podczas uruchamiania bez wciągania środowiska wykonawczego demona Omnitron, zaimportuj samodzielny moduł sprawdzający schemat z `@omnitron-dev/omnitron/readiness` (re-eksportowany z `@omnitron-dev/titan-database/readiness`):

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

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza niezmiennymi artefaktami workera. Zweryfikuj przypięte artefakty przed i po aktywacji oraz zrestartuj tylko dotknięty worker. Odzyskiwanie operacyjne nie może po cichu tworzyć nowej implementacji pod istniejącą tożsamością eksperymentu.

## Nadzorowanie konserwacji tym samym kontraktem zdrowia {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemu, gdy potrzebuje niezależnego cyklu życia. Użyj Titan Scheduler do obsługi interwałów, zapobiegania nakładaniu się wykonań i zamykania. Zwracaj nazwane kontrole przez `onHealthCheck`, aby CLI i Console raportowały tę samą politykę, ostatnią ukończoną próbę, pojemność zależności oraz akcję naprawczą. Samo tyknięcie harmonogramu nie jest dowodem na to, że operacja zakończyła się powodzeniem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga zarówno granicy wiekowej, jak i potwierdzenia odbioru przez każdą grupę konsumentów. Sprawdzaj pozycje grup i oczekujące wpisy atomowo wraz z usuwaniem; granica obliczona na podstawie wcześniejszej obserwacji może być już nieaktualna. Odmów czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ograniczaj ilość pracy na cykl i ponawiaj próbę przez ponowne obliczenie granicy po utraconej odpowiedzi. Domyślnie ustaw komponent konserwacji wielokrotnego użytku w tryb obserwacji; aktywne usuwanie uczyń jawną polityką wdrożenia.

Odzyskiwanie pojemności musi pozostać możliwe, gdy zwykłe zapisy są odrzucane. Na przykład przycinanie strumienia w locie dołączone do `XADD` nie zwolni pamięci, gdy Redis odrzuci cały zapis błędem OOM. Przetestuj niezależne czyszczenie w warunkach takiej rzeczywistej awarii, a także przy oczekujących wpisach, nieprzeczytanej kolejce zaległości, wielu konsumentach oraz tworzeniu konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi odczytywać budżet zapisu i utrzymywać stan awarii do czasu wznowienia użytecznej pracy.

Loguj przejścia stanów i ograniczone podsumowania pracy, a nie każde udane odpytanie. Pokazuj tryb wyłącznie obserwacji oraz zablokowane czyszczenie jako zdegradowaną gotowość, wraz z powodem zachowania danych. Utrzymuj konserwację oddzielnie od niezmiennych artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może zmieniać zarejestrowanej implementacji eksperymentu. Udokumentuj także własne limity retencji producenta; strażnik konserwacji nie może obiecywać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` lub z `@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalne zalecenie naprawcze.
- `DiagnosticEvent`: znalezisko plus `eventId`, znacznik czasu, źródło, stan zgłoszenia/rozwiązania oraz opcjonalne identyfikatory korelacji/zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie kolejkowania/duplikatu albo odrzuca.
- `describeError`: ograniczone, odporne na cykle formatowanie zagnieżdżonych przyczyn, w tym `AggregateError` i kodów sterowników baz danych. `describeError(error, 0, sensitiveValues)` dodatkowo redaguje przekazane wartości uwierzytelniające przed obcięciem komunikatów lub zagnieżdżonych przyczyn; używaj go, gdy błąd podprocesu może zawierać dane uwierzytelniające jako argumenty pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, filtruje pola według listy dozwolonych, redaguje typowe formy danych uwierzytelniających oraz ogranicza rozmiar tekstu/dowodów przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Redagowanie danych uwierzytelniających jest linią obrony, a nie pozwoleniem na dołączanie ciał żądań, danych osobowych, literałów SQL czy dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty ładunków nie są przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo odseparowane. Uniwersalny mostek korzysta ze skonfigurowanego transportu `titan-notifications`, jego kolejki, polityki ponawiania oraz kolejki DLQ. Nie tworzy żadnego konkurencyjnego silnika dostarczania i niczego nie wysyła, dopóki nie zostanie jawnie podpięty i wywołany.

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

Zarejestruj konsumenta przed publikacją. Komunikaty używają typu `operational.diagnostic` i metadanych `schemaVersion: 1`. Domyślnym kanałem jest `diagnostics.operational`; zdarzenia krytyczne i błędów żądają priorytetu pilnego lub wysokiego. Deduplikacja wykorzystuje tożsamość zdarzenia i przejście stanu w 24-godzinnym oknie transportu. Ponawiaj próby z tą samą tożsamością. Dostarczenie poza tym oknem może skutkować duplikatem, dlatego odbiorcy muszą pozostać idempotentni. Potwierdzenie kolejkowania pochodzi wyłącznie od brokera. Potwierdzenie przez konsumenta, ponawianie prób oraz obsługa DLQ determinują dalsze dostarczanie; nie jest deklarowana gwarancja dostarczania dokładnie raz end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną publikację. Awaria jednego strumienia odrzuca całą dystrybucję (fan-out), nawet jeśli inne strumienie ją zaakceptowały. Ponów próbę z tą samą tożsamością zdarzenia: potwierdzone strumienie zdeduplikują ponowienie, podczas gdy strumienie, które zawiodły, mogą je zaakceptować. Awarie Redis i nieprawidłowe potwierdzenia nigdy nie liczą się jako duplikaty. Przyczyny po stronie transportu są zachowywane wraz z redakcją danych uwierzytelniających, w tym gdy obserwator błędów zawiedzie równolegle z publikacją. Pozwala to istniejącemu trwałemu producentowi zachować oczekujący rekord do czasu, aż wszystkie pasujące strumienie potwierdzą zdarzenie.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne poprzez kodowanie procentowe. Podczas aktualizacji klucze wcześniej zmieniane przez podstawienie podkreśleniem rozpoczynają nowe okno deduplikacji brokera. Idempotentność konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłączenie istniejącego outboxa alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek `monitoring.alertSink` na wspólny kontrakt. Wywołaj ją z wyeksponowanej metody skonfigurowanej jako docelowy odbiorca alertów. Zachowuje ona stabilne tożsamości między ponowieniami oraz tworzy osobne tożsamości zdarzeń aktywacji i rozwiązania.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Outbox alertów obecnie dostarcza przejścia krytycznych alertów do skonfigurowanych odbiorców. Ten adapter nie przekazuje automatycznie wszystkich linii logów ani znalezisk środowiska uruchomieniowego. Jego znacznik czasu rejestruje moment odbioru w adapterze; oryginalna tożsamość alertu pozostaje dostępna na potrzeby korelacji. Trasowanie do komunikatorów, dane uwierzytelniające, polityka odbiorców oraz eskalacja należą do obowiązków konsumenta i należy dodać je osobno.

## Lista kontrolna wstrzykiwania błędów {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofania transakcji,
brakującego konsumenta alertów, odrzucony handler zdarzeń oraz odzyskiwanie
działania po każdej przejściowej awarii. Sprawdź pierwotną przyczynę, stan
kondycji oraz kod wyjścia, a następnie upewnij się, że ponowne próby nie
powtarzają zatwierdzonych już efektów. [Gwarancje migracji](migrations.md)
opisują granice transakcji i sum kontrolnych stosowane we wszystkich warstwach
frameworka.


## Wyczerpanie przestrzeni dyskowej i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest natychmiast rejestrowany i zachowywany przez
rezydującego właściciela. Nie staje się on nieobsłużonym odrzuceniem Promise.
Migawki właściciela raportują oczekujące zapisy, liczbę nieudanych zapisów oraz
bieżący błąd utrwalania; `execution.state-persistence` udostępnia ten sam wynik
w stanie kondycji CLI i Console. Późniejsza udana **pełna** migawka lub
wyczyszczenie może przywrócić trwałość bieżącego stanu. Do tego czasu zrzut
stanu właściciela kończy się odrzuceniem, a czyste zamknięcie nie może zostać
poświadczone.

Wskaźnik kondycji `log-sinks` raportuje awarie miejsc docelowych backendu oraz
luki w bajtach. `execution.log-sinks` raportuje równoważne dane z rezydującego
właściciela. Sprawne dzienniki nadal przyjmują rekordy, gdy inne miejsce
docelowe jest zapełnione. Późniejsze udane zapisy nie wymazują wcześniejszych
niepotwierdzonych ani utraconych bajtów, a treść niestandardowych błędów
transportu jest wykluczona z odpowiedzi o stanie kondycji. Przed uznaniem danych
historycznych za kompletne sprawdź pojemność ujść logów oraz zachowane dzienniki.

Sam zerowy kod wyjścia backendu nie dowodzi zamierzonego zamknięcia platformy.
Gdy właściciel przestaje istnieć, nadzorca (supervisor) wymaga potwierdzenia
`clean:true` zgodnego z zaobserwowanym PID właściciela oraz bieżącym rozruchem
hosta, zanim zakończy działanie jako zatrzymany. Nieczyste, brakujące lub
nieaktualne potwierdzenie utrzymuje strażnika (guardian) w stanie zablokowania
z powodem wymagającym uzgodnienia stanu; nigdy nie uruchamia on kolejnego
właściciela ponad ocalałymi procesami aplikacji. Jeśli nie można zapisać
własnego pliku stanu nadzorcy, jego prywatny status zachowuje ten błąd
utrwalania w pamięci.
