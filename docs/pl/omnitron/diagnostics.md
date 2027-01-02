---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj wyniki diagnostyczne, śledź ich dowody i weryfikuj odzyskiwanie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Diagnostyka musi wskazywać, co zawiodło, co zaobserwowano oraz co może przywrócić działanie usługi. Omnitron stosuje ten sam kontrakt wyników diagnostycznych w poleceniach, raportowaniu stanu zdrowia środowiska uruchomieniowego oraz adapterach powiadomień. Zarejestrowanie błędu nie oznacza przywrócenia sprawności, a przyjęcie wiadomości przez brokera nie oznacza, że odbiorca ją otrzymał.

`doctor` sprawdza kompletny wewnętrzny schemat bazy danych, w tym tabelę `metrics_samples` należącą do Titan. Standardowe sprawdzanie typów w testach weryfikuje, czy lista wymaganych tabel obejmuje zarówno dziedziczone tabele modułów, jak i własne tabele Omnitron. Brakująca tabela metryk to wynik diagnostyczny bazy danych, a nie poprawny, pusty wykres.

## Analiza awarii {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` na żądanie sprawdza zamontowane wolumeny hosta (grupując je według odcisku gniazda, identyfikatora urządzenia oraz systemu plików i oznaczając `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` oraz `infra.health-probe`), `--compare-volumes <file>` porównuje różnice względem zapisanej migawki wolumenów (`infra.volume-comparison`), a `--storage-job <file>` (wzajemnie wykluczające się z `--compare-volumes`) sprawdza lokalny plik JSON `StorageJobPolicy` na podstawie pojedynczego odczytu `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani weryfikacji zapisów (`data.jobCoverage`, `writeVerified: false`, wynik `infra.storage-job` przy niepełnym pokryciu; `data.complete` nadal odzwierciedla wyłącznie wbudowane sprawdzenia).

Diagnostyka węzła w Console wyświetla te same wskaźniki stanu zdrowia co CLI. Wskaźnik `runtime-diagnostics` zachowuje nierozwiązane awarie środowiska uruchomieniowego. Rozwiń sekcję **Dowody i odzyskiwanie**, aby zobaczyć przyczyny, liczbę wystąpień i kolejne kroki; odnośnik do logów zachowuje wybrany węzeł. Przełączenie węzłów natychmiast czyści odczyty poprzedniego węzła. Okno dialogowe wyświetla stan ładowania do momentu odpowiedzi wybranego węzła, a starsze żądanie nie może nadpisać nowszego sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i steruje zamykaniem; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic (unhandled rejections), nieprzechwycone wyjątki i błędy uruchamiania generują ustrukturyzowaną, zredagowaną diagnostykę |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, sygnał heartbeat floty, rotacja logów i replikacja zachowują stan awarii do czasu pomyślnego wykonania |
| Zależności startowe | Nieudane migracje, brakująca rejestracja w harmonogramie, telemetria, ślady (traces) oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofywania oraz integralność migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłych obserwatorów i obserwatorów z wieloznacznikiem (wildcard) docierają do wywołującego; błędy obserwatora cyklu życia powiadomień obniżają stan zdrowia bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca skrzynka nadawcza alertów (outbox) zachowuje oczekujące przejścia stanów i rejestruje błędy dostarczania, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia wiadomości zakolejkowane, duplikaty, niedostępnego konsumenta oraz nieudaną publikację |

Stan zdrowia środowiska uruchomieniowego jest ograniczoną projekcją tego procesu demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje najwyżej 100 aktywnych kodów diagnostycznych i zlicza powtórzenia. Trwałym zapisem jest log demona. Usunięte z bufora rekordy są zgłaszane jako utrata pokrycia projekcji; restart czyści stan lokalny procesu, a nie log. Nieobsłużone awarie nie są automatycznie uznawane za naprawione. Zadania okresowe czyszczą swój wynik diagnostyczny dopiero po kolejnym pomyślnym wykonaniu.

Awaryjna granica stderr korzysta z natywnych zapisów synchronicznych. Pełny dysk, zamknięty potok lub deskryptor bez uprawnień do zapisu nie mogą wyemitować nieobsłużonego błędu strumienia i zakończyć procesu nadrzędnego w trakcie raportowania innej awarii. Nieudane zapisy zachowują w stanie zdrowia `runtime-diagnostics` swój licznik, ostatni błąd oraz znacznik czasu, nawet po ustąpieniu pierwotnego problemu. Rekordy te pozostają w ograniczonej pamięci; niedostępna pamięć masowa oznacza, że nie są trwale zapisywane. Kolejna udana próba zapisu wyjścia czyści bieżący błąd wyjścia, podczas gdy licznik błędów pozostaje zachowany. Stan zdrowia ujścia loggera Titan oraz trwały dziennik logów raportują własne błędy asynchroniczne i potwierdzenia zatwierdzenia (commit); samo przyjęcie wywołania logowania nie stanowi dowodu trwałego zapisu.

Monitor procesu obserwuje wyjątki, nie zastępując polityki zamykania Titan. Krytyczny wyjątek nie staje się bezpieczny przez samo zalogowanie go. Stan zdrowia „zdrowy” również nie dowodzi poprawności aplikacji: rejestruj domenowe testy zdrowia i monitoruj ich pokrycie. Starsze demony bez wskaźnika środowiska uruchomieniowego pojawiają się w `doctor` jako niezweryfikowane pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowego lustra (RAID1). Pozostały dysk obsługuje odczyty i zapisy, jednak kolejna awaria może całkowicie wyłączyć macierz. Wykres wolnego miejsca ani pozytywny test zdrowia aplikacji nie powiedzą Ci, ile kopii danych pozostało.

Każdy demon systemu Linux odczytuje własny inwentarz pamięci masowej jądra zgodnie z interwałem monitorowania. Wbudowana reguła **Zdegradowana pamięć masowa Linux** otwiera alert krytyczny przy pierwszym potwierdzonym błędzie. W przypadku lustra RAID1 w tym samym incydencie mogą pojawić się następujące trzy obserwacje.

| Obserwacja jądra | Interpretacja operatora |
| --- | --- |
| `md0` zgłasza `degraded=1` oraz jeden z dwóch dysków składowych w synchronizacji | Lustro utraciło nadmiarowość. |
| `nvme1` zgłasza `state=dead` | Linux nie może już używać tego kontrolera. |
| `nvme1n1` zgłasza `sectors=0` | Przestrzeń nazw nie udostępnia obecnie żadnej użytecznej pojemności. |

Otwórz **Alerty**, aby zidentyfikować węzeł zgłaszający problem. Mając uprawnienia do odczytu systemu, opcja **Sprawdź pamięć masową** przeniesie Cię bezpośrednio do karty **Pamięć masowa** tego hosta. Użyj `omnitron --json system --node <node-id>`, aby uzyskać te same dane przez uwierzytelnioną sieć mesh. Błąd jądra wskazuje dotknięte urządzenia. Technik sprzętowy może wykorzystać te obserwacje do odróżnienia uszkodzonego dysku od problemów ze slotem, kontrolerem lub zasilaniem.

Kolejne próbki aktualizują ten sam incydent. Odłączony węzeł, nieczytelne urządzenie lub nadal odbudowujące się lustro nie mogą potwierdzić przywrócenia sprawności. Gdy demon zaobserwuje przywrócenie dotkniętych urządzeń lub powiązanych z nimi luster, rejestruje przejście w stan rozwiązany. Demon źródłowy dostarcza krytyczne przejścia stanów przez skonfigurowane ujście alertów. Kontroler wyświetla incydent po zsynchronizowaniu węzła. Najpierw aktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania stanu zdrowia sprzętu.

## Proces, stan zdrowia i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Console prezentują cykl życia procesu oddzielnie od stanu zdrowia aplikacji. **Działa** oznacza, że oczekiwane procesy zaobserwowano jako aktywne (online); nie dowodzi to, że ich domenowe testy zdrowia zakończyły się pomyślnie. Te testy opisują statusy **Zdrowa**, **Ostrzeżenie o stanie zdrowia**, **Niezdrowa** oraz **Nieznany stan zdrowia**. Celowo zatrzymana aplikacja ma stan zdrowia **Nie działa**, zamiast sztucznie wygenerowanego błędu sondy.

Szczegóły stosu zachowują informacje o aplikacji, węźle fizycznym oraz testach zakończonych błędem lub ostrzeżeniem. Zdrowa replika nie może ukryć niezaobserwowanej repliki na innym węźle. Brakujące pomiary oraz nieudane odczyty właściciela lub węzła pozostają w stanie nieznanym. Współbieżne lokalne procesy odczytujące stan stosu współdzielą jedną obserwację właściciela, a proces zastąpiony w trakcie tego odczytu nie może odziedziczyć stanu zdrowia poprzedniego procesu. CLI i Console korzystają z tego samego odczytu za pośrednictwem `stackHealthReading` oraz `healthLabel` z `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Wymagania wstępne uruchomienia** (`stack diagnose`) to osobna kontrola wstępna (preflight) w trybie tylko do odczytu: wyjaśnia, czego wymagałoby lub co zmieniłoby uruchomienie. Nie uruchamia aplikacji i nie może określić stanu zdrowia przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Console sprawdzają uprawnienia do aprowizacji przed weryfikacją wywnioskowanych usług. W przypadku własności infrastruktury typu `controller` oraz `external`, sekcja **Własność infrastruktury** wyjaśnia, kto odpowiada za aprowizację/migracje, a **Połączenia aplikacji** pozostają **nieznane**, dopóki osiągalność punktu końcowego, poświadczenia oraz schemat nie zostaną rzeczywiście sprawdzone. Węzeł nie tworzy zastępczych baz danych ani kontenerów, aby ten odczyt stał się zielony. Sprzeczne deklaracje infrastruktury lub brakujące powiązanie źródła kontrolera blokują diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom `omnitron node check <id>` lub otwórz **Węzły → Diagnostyka**. Oba widoki
korzystają z tego samego odczytu połączenia. Działająca aplikacja, maszyna
osiągalna przez SSH oraz aktywna, uwierzytelniona sesja RPC to odrębne
obserwacje.

Widoki stosów i wydań raportują stan **Inwentarz zaobserwowany** lub **Inwentarz
niedostępny**. Ten drugi oznacza, że kontroler nie zdołał odczytać własności
aplikacji; nie dowodzi to, że host lub transport jest offline. Topologia
zachowuje taki węzeł jako **nieznany**, a `stack status` raportuje jego
inwentarz jako **niezaobserwowany**. Skorzystaj z diagnostyki węzła, aby
odróżnić awarię połączenia od niedostępności właściciela procesu; replikacja
może pozostawać aktywna nawet wtedy, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i kolejny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Świeży sygnał heartbeat RPC i zweryfikowane poświadczenie usługi; replikację sprawdź osobno |
| Otwieranie / uwierzytelnianie | Trwa nawiązywanie połączenia |
| Rozłączono / ponawianie | Odczytaj błąd transportu, błąd czyszczenia, czas kolejnej próby oraz numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; stary udany ping nie świadczy o aktualnej kondycji |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia, ale nie potrafi potwierdzić wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Opóźnienie replikacji | Wpisy oczekują w kolejce, a od 60 sekund nie nadeszło żadne potwierdzenie |
| Błąd replikacji | Sprawdź zgłoszony błąd odczytu, przetwarzania lub potwierdzenia; zakolejkowane wpisy nadal oczekują |
| Replikacja nieznana | Brak niedawnego uwierzytelnionego połączenia lub świeżego odczytu replikacji |

Węzeł główny standardowo pobiera dane co 15 sekund. **Zsynchronizowany** oznacza
pustą kolejkę. **Nadąża** wymaga zarówno niedawnego potwierdzenia, jak i
najstarszego oczekującego wpisu młodszego niż 60 sekund. Samo świeże
potwierdzenie nie wystarczy: przy dużych, starych zaległościach węzeł wciąż
może nadrabiać opóźnienie. Starsze węzły bez dowodu wieku kolejki pokazują stan
**dostarczanie aktywne, wiek kolejki niedostępny** zamiast zielonego stanu
synchronizacji. Szczegóły diagnostyczne zawierają `oldestPendingAgeMs`, lokalne
dla węzła `lastSyncAgeMs` (aby uniknąć rozbieżności zegarów) oraz
`deliveryRatePerSecond` w kroczącym oknie 60-sekundowym, z uwzględnieniem czasu
bezczynności. Liczą się wyłącznie nowo potwierdzone wiersze; zduplikowane
potwierdzenia nie odświeżają postępu. Błędy odczytu bazy danych propagują się
jako stan niedostępny, nigdy jako pusta kolejka. Starsze pole `connected` węzła
podrzędnego reprezentuje jego opcjonalny kanał push i nie stanowi dowodu na
replikację sterowaną przez węzeł główny. Nieudane żądanie statusu jest
wyświetlane jako **niedostępne** wraz z przyczyną.

Opcjonalny przekaźnik telemetrii ma własną, jawną obserwację, interpretowaną
identycznie przez CLI i Console za pośrednictwem `relayReading(data)` z pakietu
`@omnitron-dev/omnitron/relay-reading`. Kontroler korzystający z lokalnego
agregatora bazy danych raportuje **lokalna baza danych**, nie wymagając zdalnego
transportu. Zatrzymany przekaźnik, brakujący cel, awaria transportu lub
odrzucone wpisy pozostają widoczne. Workery raportują **nie dotyczy**, ponieważ
ich logi i metryki wykorzystują trwałą skrzynkę wychodzącą replikacji; jej
dowody potwierdzeń opisano powyżej. Jest to jawna odpowiedź węzła, nigdy
domniemanie na podstawie błędu brakującej usługi. Starsze węzły bez tego
kontraktu, nieudane uwierzytelnienie oraz błędy odczytu pozostają **niedostępne**
wraz z podaniem przyczyny, bez zmyślonych liczników zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz błędy sygnału heartbeat wyzwalają ponowne
łączenie z narastającym opóźnieniem od 5 sekund do 2 minut. Czyszczenie
połączenia peer oraz tunelu SSH działa niezależnie i ma łączny limit czasu
wynoszący pięć sekund, dzięki czemu zawieszone zamykanie nie blokuje kolejnych
prób. Zastępcze połączenie przechodzi ponowne uwierzytelnienie. Flaga
`authenticated` przyjmuje wartość true dopiero po zaakceptowaniu poświadczenia
usługi przez danego peera i resetuje się przy rozłączeniu. Odpowiedzi od
poprzedniego peera nie mogą nadpisać jego stanu ani potwierdzić nowych zadań.
Operacje RPC nie są ponawiane niejawnie; ponawianie dotyczy wyłącznie operacji
jawnie oznaczonych jako idempotentne i dopuszczające powtórzenie.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`,
`reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`,
`lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu
opisują obserwacje, a nie gwarancje między kolejnymi odpytaniami. Console
odświeża otwarte okno diagnostyczne co pięć sekund i wstrzymuje żądania, gdy
jest ono ukryte lub zajęte.

## Klasyczne usługi i ukończona praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie
ekosystemu. Bez tej deklaracji pozostają w stanie `degraded` z kodem
`readiness_not_configured`: sam stan `online` nie potwierdza gotowości. Natywne
aplikacje bootstrapowe korzystają z `hooks.onHealthCheck`; opcjonalne sondy HTTP
mogą uzupełniać ten werdykt.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania i
opcjonalnie dopasowuje dokładne pola najwyższego poziomu w JSON. Sprawdza to
zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. Dla frontendu użyj `/`
bez `expect`; dla usługi użyj pól domenowych. Rozmiar odpowiedzi jest ograniczony
do 64 KiB; diagnostyka nigdy nie zawiera treści odpowiedzi ani parametrów
zapytania URL. Poświadczenia w URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po faktycznie ukończonej pracy**, a nie według timera niezależnego
od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować stan `unhealthy` wraz z nazwanymi nieudanymi
kontrolami oraz wskazówką dotyczącą odzyskiwania sprawności. Początkowy raport
`degraded` może wyjaśniać, że pierwszy cykl wciąż trwa. Oczekuj na każdy zapis;
funkcja pomocnicza atomowo zastępuje plik o uprawnieniach 0600. Poza
supervisorem, gdy ścieżka raportu nie jest skonfigurowana, jest to operacja
pusta. Nie ma automatycznego pozytywnego sygnału heartbeat. Ustaw limit
świeżości tak, aby obejmował faktyczny czas pracy oraz normalny interwał
bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości
raport powoduje niepowodzenie testu gotowości.

Omnitron przekazuje do każdego klasycznego uruchomienia zmienne
`OMNITRON_HEALTH_FILE` (rozwiązywaną względem katalogu roboczego `cwd` aplikacji)
oraz świeży `OMNITRON_RUN_ID`. Skrypty opakowujące muszą dziedziczyć te zmienne.
Raport z wcześniejszego uruchomienia jest odrzucany. Inne języki mogą atomowo
publikować ten sam kontrakt JSON w kodowaniu UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas Uniksowy w milisekundach w momencie zakończenia; użyj
rzeczywistego czasu, a nie wartości z przykładu. Raporty przyjmują od 1 do 32
nazwanych kontroli i maksymalnie 64 KiB. Dowiązania symboliczne oraz pliki
specjalne są odrzucane. Ogólnego niepowodzenia nie można ukryć za pomocą
przechodzących kontroli. Workery bootstrapowe korzystają z haka kondycji Titan
zamiast plików heartbeat.

Pomiary są wyzwalane na żądanie przez czytniki kondycji. Współbieżne odczyty
współdzielą jedną sondę; wyniki są buforowane przez `intervalMs` (domyślnie
5 sekund). Zmiana konfiguracji lub ponowne uruchomienie unieważnia ten cache.
Zmiany stanu generują zdarzenia w logach demona `application.readiness.changed`.
Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Console
korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeat uruchom
ponownie powiązanego workera, aby otrzymał zmienne kanału.

### Niezmienne wydania {#immutable-releases}

Operator może dodać kontrolę gotowości HTTP bez edytowania zainstalowanego
wydania. W pliku `~/.omnitron/config.json` węzła pole `applicationReadiness`
mapuje dokładne kwalifikowane nazwy aplikacji na ten sam kontrakt sondy. Na
przykład:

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
Kontrolowany restart demona aktywuje tę konfigurację. Znaki wieloznaczne oraz
wstrzykiwanie sond heartbeat są odrzucane. Jest to rozwiązanie awaryjne na
wypadek, gdy aplikacja nie ma deklaracji gotowości; deklaracja należąca do
aplikacji ma pierwszeństwo. Natywna kondycja domenowa jest zawsze zachowywana.
Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć to
tymczasowe obejście operatora podczas standardowego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Docker odczytuje stan z Dockera oraz lokalnego rejestru stosów.
Kontenery włączonego lub działającego lokalnego stosu są wymagane: brakujące
lub zatrzymane kontenery powodują niepowodzenie testu kondycji. Kontrole
healthcheck w stanie unhealthy/starting pozostają widoczne. Czysto zatrzymany
kontener znanego, wyłączonego lokalnego stosu jest raportowany jako celowo
nieaktywny; jego stary, nieudany wynik healthcheck nie jest traktowany jako
bieżąca awaria. Mechanizm ten nigdy nie uruchamia, nie usuwa ani nie odtwarza
kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu uzgadniacza**
aktywnego stosu jest raportowany jako wycofany. Sama zgodna nazwa stosu nie
dowodzi wycofania. Wciąż działający wycofany kontener pozostaje ostrzeżeniem, a
brakujące wymagane kontenery nadal powodują błąd.

Nieznana własność stanowi ostrzeżenie, a nie dowód na to, że kontener jest
zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty
stanu docelowego pozostają jawne. Przed zmianą intencji sprawdź konfigurację
projektu, uruchamianie stosu oraz logi kontenerów. Niedostępność Dockera
powoduje błąd wskaźnika nawet wtedy, gdy buforowany stan uzgadniacza deklarował
gotowość. Wszystkie jednoczesne przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że
nadzorowany proces jest uruchomiony. Worker z działającą pętlą zdarzeń wciąż
może nie być w stanie zatwierdzać danych ani realizować swojej operacji
biznesowej.

Zaimplementuj `hooks.onHealthCheck(app)` w bootstrapie i zwróć publiczny kontrakt
`AppHealthAnswer`:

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

Nazwij uszkodzoną zależność lub strumień. Dołącz stabilny kod błędu,
zaobserwowany warunek, wpływ na usługę oraz kolejną przydatną weryfikację. Zwróć
te informacje w `checks[].message`; prywatny obiekt `details` nie jest
przekazywany jako kontrole diagnostyczne. Demon poprzedza je prefiksem z nazwą
aplikacji/procesu i przekazuje te same komunikaty do `omnitron health <app>`
oraz widoku kondycji aplikacji w Console.

- Sprawdzaj pomyślnie wykonaną pracę i świeżość danych, a nie samą łączność.
  Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy z powodu OOM;
  kolektor może odbierać zdarzenia, nie zatwierdzając żadnego z nich.
- Uwzględnij każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle i
  nieczytelne odpowiedzi nie mogą stawać się zdrowe za sprawą pustej listy lub
  domyślnego statusu.
- Zachowaj werdykt awarii workera podczas adaptacji starszego formatu kondycji.
  Nie podnoś jego statusu tylko dlatego, że adapter nie potrafi zidentyfikować
  przyczyny.
- Rejestruj przejścia w stan awarii i odzyskiwania sprawności za pomocą
  strukturalnego loggera Titan. Dołączaj tożsamość zasobu i dowody, pomijaj
  niezmienione zdrowe odczyty oraz unikaj zapisywania sekretów i surowych
  ładunków żądań.
- Przywracaj stan zdrowia dopiero po pomyślnym wykonaniu wymaganej pracy.
  Ponowne połączenie źródła może sprawić, że okno danych będzie niekompletne
  przez kilka minut; zachowaj to wyjaśnienie do czasu, aż okno będzie nadawać
  się do użycia. Nie usuwaj dowodów awarii ani nie wymyślaj brakujących danych.

Aby zagregować już ukończone kontrole domenowe w pojedynczy obiekt
`AppHealthAnswer` bez powtarzania sond (z zachowaniem tolerowanych
niekrytycznych błędów), użyj `aggregateAppHealth(checks, { running, nonCritical })`
eksportowanego z `@omnitron-dev/omnitron/health`.

Aby zweryfikować wymagane tabele, kolumny i klucze obce PostgreSQL podczas
uruchamiania bez wciągania środowiska wykonawczego demona Omnitron, zaimportuj
samodzielny moduł sprawdzania schematu z `@omnitron-dev/omnitron/readiness`
(reeksportowany z `@omnitron-dev/titan-database/readiness`):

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

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne
poza niezmiennymi artefaktami workera. Zweryfikuj przypięte artefakty przed
aktywacją i po niej oraz uruchom ponownie wyłącznie odpowiedniego workera.
Odzyskiwanie operacyjne nie może po cichu tworzyć nowej implementacji pod
istniejącą tożsamością eksperymentu.

## Nadzoruj konserwację za pomocą tego samego kontraktu kondycji {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemu, gdy wymaga ona
niezależnego cyklu życia. Użyj Titan Scheduler do obsługi interwałów,
zapobiegania nakładaniu się wykonań oraz zamykania. Zwracaj nazwane sprawdzenia
przez `onHealthCheck`, aby CLI i Console raportowały tę samą politykę, ostatnią
ukończoną próbę, pojemność zależności oraz akcję naprawczą. Samo tyknięcie
harmonogramu nie stanowi dowodu, że operacja zakończyła się powodzeniem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga
zarówno granicy wieku, jak i potwierdzenia przez każdą grupę konsumentów.
Sprawdzaj pozycje grup oraz oczekujące wpisy atomowo wraz z usuwaniem; granica
wyliczona na podstawie poprzedniej obserwacji może być już nieaktualna. Odmów
wykonania czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ograniczaj
ilość pracy w cyklu i ponawiaj próby, ponownie wyliczając granicę po utraconej
odpowiedzi. Ustaw domyślnie komponent konserwacyjny wielokrotnego użytku w tryb
obserwacji; uczyń aktywne usuwanie jawną polityką wdrożeniową.

Odzyskiwanie pojemności musi pozostać możliwe nawet wtedy, gdy zwykłe zapisy są
odrzucane. Na przykład przycinanie strumienia w locie dołączone do `XADD` nie
zwolni pamięci, gdy Redis odrzuci cały zapis błędem OOM. Przetestuj niezależne
czyszczenie w warunkach takiej rzeczywistej awarii, a także przy oczekujących
wpisach, nieprzeczytanych zaległościach, wielu konsumentach oraz tworzeniu
konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi odczytywać
budżet zapisu i zachowywać stan awarii do momentu wznowienia użytecznej pracy.

Loguj przejścia stanów oraz ograniczone podsumowania pracy, a nie każde udane
odpytanie. Prezentuj tryb tylko obserwacji oraz zablokowane czyszczenie jako
zdegradowaną gotowość wraz z powodem zachowania danych. Oddzielaj konserwację od
niezmiennych artefaktów aplikacji, gdy zmiana polityki operacyjnej nie może
zmieniać zarejestrowanej implementacji eksperymentu. Udokumentuj również własne
limity retencji producenta; strażnik konserwacji nie może składać silniejszych
gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` albo z
`@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz opcjonalne działanie naprawcze.
- `DiagnosticEvent`: znalezisko (`finding`) wraz z `eventId`, znacznikiem czasu,
  źródłem, stanem zgłoszenia/rozwiązania (`raised/resolved`) oraz opcjonalnymi
  identyfikatorami korelacji lub zasobów.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania/duplikatu albo odrzuca wywołanie.
- `describeError`: ograniczone, odporne na cykle formatowanie zagnieżdżonych
  przyczyn, w tym `AggregateError` oraz kodów sterowników baz danych.
  `describeError(error, 0, sensitiveValues)` maskuje również przekazane wartości
  poświadczeń przed obcięciem komunikatów lub zagnieżdżonych przyczyn; używaj tej
  funkcji, gdy błąd podprocesu może zawierać poświadczenia jako argumenty
  pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, filtruje pola według listy
  dozwolonych, maskuje typowe formy poświadczeń oraz ogranicza rozmiar tekstu
  i dowodów przed dostarczeniem.

Wysyłaj wyłącznie fakty operacyjne. Maskowanie poświadczeń jest warstwą
obronną, a nie pozwoleniem na dołączanie treści żądań, danych osobowych,
literałów SQL czy dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty
ładunków nie są przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo odseparowane. Uniwersalny
mostek wykorzystuje skonfigurowany transport `titan-notifications`, jego
kolejkę, politykę ponowień oraz DLQ. Nie tworzy konkurencyjnego silnika
dostarczania i niczego nie wysyła, dopóki nie zostanie jawnie podpięty i wywołany.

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

Zarejestruj konsumenta przed publikacją. Wiadomości używają typu
`operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem
jest `diagnostics.operational`; zdarzenia krytyczne i błędy żądają priorytetu
pilnego lub wysokiego (`urgent/high`). Deduplikacja wykorzystuje tożsamość
zdarzenia oraz przejście stanu z 24-godzinnym oknem transportowym. Używaj tej
samej tożsamości przy kolejnych ponowieniach. Dostarczenie poza tym oknem może
powodować duplikaty, a odbiorcy muszą pozostać idempotentni. Potwierdzenie
zakolejkowania oznacza wyłącznie potwierdzenie ze strony brokera. O dalszym
dostarczeniu decydują potwierdzenie konsumenta, ponowienia i obsługa DLQ; nie
jest gwarantowane dostarczanie dokładnie raz end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną
publikację. Awaria jednego strumienia odrzuca cały fan-out, nawet jeśli inne
strumienie przyjęły zdarzenie. Ponów próbę z tą samą tożsamością zdarzenia:
potwierdzone strumienie zdeduplikują ponowienie, podczas gdy strumienie, które
zawiodły, mogą je przyjąć. Awarie Redisa oraz nieprawidłowe potwierdzenia nigdy
nie są traktowane jako duplikaty. Przyczyny transportowe są zachowywane
z maskowaniem poświadczeń, włącznie z błędem obserwatora występującym
równolegle z publikacją. Pozwala to istniejącemu trwałemu producentowi utrzymać
oczekujący rekord do momentu, aż wszystkie pasujące strumienie potwierdzą
zdarzenie.

Jawne klucze deduplikacji zachowują interpunkcję dzięki kodowaniu procentowemu.
Podczas aktualizacji klucze wcześniej modyfikowane przez podstawianie
podkreślnikiem otwierają nowe okno deduplikacji brokera. Idempotentność
konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłącz istniejącą skrzynkę nadawczą alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek z `monitoring.alertSink`
na wspólny kontrakt. Wywołuj ją z udostępnionej metody skonfigurowanej jako ujście
alertów. Funkcja zachowuje stabilne tożsamości między ponowieniami oraz tworzy
osobne tożsamości zdarzeń dla aktywacji i rozwiązania alertu.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Skrzynka nadawcza alertów dostarcza obecnie przejścia alertów krytycznych do
skonfigurowanych ujść. Ten adapter nie przekazuje automatycznie wszystkich linii
logów ani znalezisk z czasu wykonania. Jego znacznik czasu rejestruje moment
odebrania w adapterze; oryginalna tożsamość alertu pozostaje dostępna do
korelacji. Trasowanie do komunikatorów, poświadczenia, polityka odbiorców oraz
eskalacja należą do obowiązków konsumenta i należy je dodać osobno.

## Lista kontrolna wstrzykiwania awarii {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofania transakcji
(`rollback`), brakującego konsumenta alertów, odrzucony handler zdarzeń oraz
odzyskiwanie sprawności po każdej przejściowej awarii. Sprawdź pierwotną
przyczynę, stan kondycji i kod wyjścia, a następnie zweryfikuj, czy ponowienia
nie powtarzają zatwierdzonych już efektów. Dokument [Gwarancje migracji](migrations.md)
opisuje granice transakcji i sum kontrolnych używane przez wszystkie warstwy
frameworka.


## Wyczerpanie pamięci masowej i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest obserwowany natychmiast i zachowywany przez
rezydującego właściciela wykonania. Nie staje się on nieobsłużonym odrzuceniem
obietnicy (`unhandled promise rejection`). Migawki właściciela raportują
oczekujące zapisy, liczbę nieudanych zapisów oraz bieżący błąd utrwalania;
`execution.state-persistence` udostępnia to samo znalezisko w raportach kondycji
CLI oraz Console. Późniejszy udany **pełny** zrzut stanu albo wyczyszczenie
może przywrócić trwałość bieżącego stanu. Do tego czasu zrzut stanu właściciela
kończy się odrzuceniem i nie można poświadczyć czystego zamknięcia.

Wskaźnik kondycji `log-sinks` raportuje awarie docelowych ujść backendu oraz
luki bajtowe. `execution.log-sinks` raportuje równoważne dowody dla
rezydującego właściciela. Zdrowe dzienniki nadal odbierają rekordy, gdy inne
miejsce docelowe jest pełne. Późniejsze udane zapisy nie wymazują wcześniejszych
niepotwierdzonych lub utraconych bajtów, a niestandardowy tekst błędu transportu
jest wykluczany z odpowiedzi kondycji. Sprawdź pojemność ujść oraz zachowane
dzienniki przed sformułowaniem twierdzenia o kompletności danych historycznych.

Sam zerowy kod wyjścia backendu nie dowodzi celowego zamknięcia platformy. Gdy
właściciel zniknie, nadzorca wymaga potwierdzenia `clean:true` zgodnego
z obserwowanym numerem PID właściciela i bieżącym rozruchem hosta, zanim
zakończy działanie ze statusem zatrzymanym. Brudne, brakujące lub nieaktualne
potwierdzenie utrzymuje guardiana w stanie zablokowanym z podaniem powodu
uzgadniania; nigdy nie uruchamia on kolejnego właściciela ponad ocalałymi
procesami aplikacji. Jeśli nie można zapisać własnego pliku stanu nadzorcy,
jego prywatny status zachowuje ten błąd utrwalania w pamięci.

Na zarządzanych węzłach głównych z wirtualnymi `storageRoots`,
`ControllerMetricsStorage` chroni rezerwy hosta, odraczając zapisy metryk
PostgreSQL poniżej progu rezerwy `1/16` (przy zachowaniu aktywnego czyszczenia
retencyjnego) oraz ograniczając częstotliwość powtarzających się wskaźników
okresowych (`sampledOut` vs `droppedSamples`; zobacz
[ochrona rezerw hosta wirtualnego](./observability.md#virtual-host-reserve-protection)).
Zaufane harmonogramy wsadowe oparte na [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs)
zgłaszają `StorageJournalFullError` (`reason: 'limit' | 'storage'`) po osiągnięciu
limitu przydziału lub slotów dziennika, zachowują gotowe wersjonowane rezerwacje
mimo odmów wynikających z braku pojemności aż do zweryfikowanego wycofania przez
`declineReady`, udostępniają `recoverCommitted` oraz metody tylko do odczytu
`readObligation` i `readClaim` (dla udokumentowanych zatwierdzeń `storage-job/2`)
na `TrustedJournal`, uzgadniają przerwane zgłoszenia przez `reconcile(id)` na
uchwycie `bindStorageJob(...)` bez wydawania nowych rezerwacji oraz podłączają
dedykowanych zaufanych workerów przez `@omnitron-dev/omnitron/storage-bootstrap`.
