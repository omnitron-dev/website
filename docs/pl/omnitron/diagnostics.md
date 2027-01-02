---
id: "pl/omnitron/diagnostics"
slug: "/pl/docs/omnitron/diagnostics"
title: "Diagnostyka operacyjna"
description: "Interpretuj ustalenia diagnostyczne, śledź dowody i weryfikuj odzyskanie sprawności w CLI lub Console."
locale: "pl"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# Diagnostyka operacyjna {#operational-diagnostics}

Ustalenie diagnostyczne musi wskazywać, co zawiodło, co zaobserwowano i co może przywrócić działanie usługi. Omnitron stosuje ten sam kontrakt ustaleń w poleceniach, stanie środowiska uruchomieniowego oraz adapterach powiadomień. Przechwycenie zdarzenia nie oznacza odzyskania sprawności, a przyjęcie komunikatu przez brokera nie gwarantuje, że odbiorca faktycznie go otrzymał.

Polecenie `doctor` sprawdza kompletny wewnętrzny schemat bazy danych, w tym tabelę `metrics_samples` należącą do Titan. Standardowy test `typecheck` weryfikuje, czy lista wymaganych tabel obejmuje zarówno odziedziczone tabele modułów, jak i własne tabele Omnitron. Brakująca tabela metryk jest ustaleniem bazodanowym, a nie prawidłowym, pustym wykresem.

## Badanie awarii {#investigate-a-failure}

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

`doctor --volumes-only` bada zamontowane wolumeny hosta na żądanie (grupując według odcisku gniazda, urządzenia oraz identyfikatora systemu plików, a także oznaczając `capacityVaries`, `infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity` oraz `infra.health-probe`), `--compare-volumes <file>` porównuje różnice względem zapisanej migawki wolumenu (`infra.volume-comparison`), natomiast `--storage-job <file>` (wzajemnie wykluczające się z `--compare-volumes`) weryfikuje lokalny plik JSON `StorageJobPolicy` względem jednego odczytu `OmnitronInfra.observeStorage()` bez rezerwowania miejsca ani weryfikacji zapisu (`data.jobCoverage`, `writeVerified: false`, ustalenie `infra.storage-job` w przypadku niepełnego pokrycia; `data.complete` nadal odzwierciedla wyłącznie wbudowane kontrole).

Diagnostyka węzła w Console prezentuje te same wskaźniki kondycji co CLI. Wskaźnik `runtime-diagnostics` przechowuje nierozwiązane błędy środowiska uruchomieniowego. Rozwiń **Evidence and recovery**, aby zobaczyć przyczyny, liczbę wystąpień i kolejne kroki; odnośnik do logów zachowuje wybrany węzeł. Przełączenie węzła natychmiast czyści odczyty poprzedniego węzła. Okno dialogowe wyświetla stan ładowania do momentu odpowiedzi wybranego węzła, a starsze żądanie nie może nadpisać nowszego sprawdzenia.

| Granica awarii | Dowody i reakcja |
| --- | --- |
| Proces aplikacji | Titan klasyfikuje błędy operacyjne i kontroluje zamykanie; Omnitron nadzoruje stan procesu i przechwytuje logi |
| Proces demona | Nieobsłużone odrzucenia obietnic, nieprzechwycone wyjątki i błędy uruchamiania generują ustrukturyzowaną, zredagowaną diagnostykę |
| Zadania cykliczne | Czyszczenie sesji, metryki, ewaluacja alertów, heartbeat floty, rotacja logów i replikacja zachowują stan awarii do czasu pomyślnego wykonania |
| Zależności startowe | Nieudane migracje, brak rejestracji w harmonogramie, telemetria, ślady oraz wybór lidera pozostają widoczne w stanie zdrowia |
| Baza danych | Odrzucenia zapytań, zagnieżdżone przyczyny, kody sterownika, błędy transakcji/wycofania oraz spójność migracji pozostają rozróżnialne |
| Obserwatory zdarzeń | Asynchroniczne błędy zwykłe i wieloznaczne (wildcard) docierają do wywołującego; błędy obserwatorów cyklu życia powiadomień obniżają stan zdrowia bez ponownego wysyłania dostarczonych wiadomości |
| Dostarczanie alertów | Istniejąca kolejka wychodząca (outbox) alertów zachowuje oczekujące przejścia i rejestruje błędy dostarczania, w tym brak konsumentów |
| Transport powiadomień | Adapter diagnostyczny rozróżnia komunikaty zakolejkowane, zduplikowane, niedostępnego konsumenta oraz nieudane publikacje |

Stan zdrowia środowiska uruchomieniowego jest ograniczoną projekcją tego procesu demona, a nie drugim trwałym magazynem zdarzeń. Przechowuje najwyżej 100 aktywnych kodów diagnostycznych i zlicza powtórzenia. Trwałym zapisem jest log demona. Usunięte wpisy są raportowane jako utracone pokrycie projekcji; restart czyści stan lokalny procesu, lecz nie log. Nieobsłużone awarie nie są automatycznie uznawane za naprawione. Zadania okresowe usuwają własne ustalenie dopiero po kolejnym pomyślnym wykonaniu.

Awaryjna granica `stderr` korzysta z natywnych zapisów synchronicznych. Pełny dysk, zamknięty potok lub deskryptor bez praw zapisu nie mogą wyemitować nieobsłużonego błędu strumienia i zakończyć działania procesu nadrzędnego podczas raportowania innej awarii. Nieudane zapisy zachowują swoją liczbę, ostatni błąd i znacznik czasu w stanie zdrowia `runtime-diagnostics`, nawet po rozwiązaniu pierwotnego ustalenia. Wpisy te pozostają w ograniczonej pamięci; niedostępna pamięć masowa oznacza, że nie są one trwale zapisywane. Kolejna pomyślna próba zapisu wyjścia czyści bieżący błąd wyjścia, podczas gdy licznik błędów pozostaje zachowany. Stan zdrowia odbiornika (sink) loggera Titan oraz trwały dziennik logów raportują własne błędy asynchroniczne i potwierdzenia zatwierdzenia; samo przyjęcie wywołania logowania nie dowodzi trwałości zapisu.

Monitor procesów obserwuje wyjątki bez zastępowania polityki zamykania Titan. Krytyczny wyjątek nie staje się bezpieczny przez samo zalogowanie go. Zdrowy status również nie dowodzi poprawności działania aplikacji: zarejestruj domenowe kontrole stanu zdrowia i monitoruj ich pokrycie. Starsze demony pozbawione wskaźnika środowiska uruchomieniowego pojawiają się w `doctor` jako niezbadane pokrycie.

## Działający host z uszkodzonym dyskiem {#host-storage-health}

*Dostępne od wersji Omnitron 0.4.15.*

Serwer może nadal odpowiadać na żądania po utracie jednej strony dwudyskowego lustra (mirror). Pozostały dysk obsługuje odczyty i zapisy, ale kolejna awaria może wyłączyć całą macierz. Wykres wolnego miejsca lub pomyślna kontrola stanu aplikacji nie powiedzą, ile kopii danych pozostało.

Każdy demon Linuxa odczytuje własny inwentarz pamięci masowej jądra w interwale monitorowania. Wbudowana reguła **Linux storage degraded** otwiera alert krytyczny przy pierwszej potwierdzonej usterce. W przypadku lustra RAID1 te trzy obserwacje mogą pojawić się w ramach tego samego incydentu.

| Obserwacja jądra | Interpretacja operatora |
| --- | --- |
| `md0` zgłasza `degraded=1` oraz jeden z dwóch elementów w synchronizacji | Lustro utraciło redundancję. |
| `nvme1` zgłasza `state=dead` | Linux nie może już korzystać z tego kontrolera. |
| `nvme1n1` zgłasza `sectors=0` | Przestrzeń nazw nie udostępnia obecnie użytecznej pojemności. |

Otwórz **Alerts**, aby zidentyfikować raportujący węzeł. Mając uprawnienia `system-read`, **Inspect storage** przeniesie Cię bezpośrednio do karty **Storage** tego hosta. Użyj `omnitron --json system --node <node-id>`, aby uzyskać te same dane przez uwierzytelnioną sieć mesh. Usterka jądra wskazuje dotknięte urządzenia. Technik sprzętowy może wykorzystać te obserwacje do odróżnienia uszkodzonego dysku od problemów ze slotem, kontrolerem lub zasilaniem.

Kolejne próbki aktualizują ten sam incydent. Rozłączony węzeł, nieczytelne urządzenie lub lustro będące wciąż w trakcie odbudowy nie mogą potwierdzić odzyskania sprawności. Gdy demon zaobserwuje przywrócenie sprawności dotkniętych urządzeń lub powiązanych z nimi luster, rejestruje przejście w stan rozwiązany. Demon źródłowy dostarcza krytyczne przejścia przez skonfigurowany odbiornik alertów. Kontroler wyświetla incydent po zsynchronizowaniu węzła. Najpierw zaktualizuj kontroler, a następnie monitorowane węzły. Starsze demony mogą raportować wolne miejsce bez raportowania stanu sprzętu.

## Procesy, stan zdrowia i wymagania wstępne uruchomienia {#process-health-and-start-prerequisites}

`stack list`, `stack status` oraz Console pokazują cykl życia procesu oddzielnie od stanu zdrowia aplikacji. **Running** oznacza, że oczekiwane procesy zostały zaobserwowane jako aktywne; nie dowodzi to przejścia ich kontroli domenowych. Stany **Healthy**, **Health warning**, **Unhealthy** oraz **Health unknown** opisują właśnie te kontrole. Celowo zatrzymana aplikacja ma stan zdrowia **Not running**, zamiast sztucznie wygenerowanego błędu sondy.

Szczegóły stosu zachowują informację o aplikacji, fizycznym węźle oraz kontrolach zakończonych błędem lub ostrzeżeniem. Zdrowa replika nie może ukryć niezaobserwowanej repliki na innym węźle. Brakujące pomiary oraz nieudane odczyty właściciela lub węzła pozostają w stanie nieznanym. Współbieżne lokalne czytniki stosu współdzielą jedną obserwację właściciela, a proces zastąpiony w trakcie tego odczytu nie może odziedziczyć stanu zdrowia poprzedniego procesu. CLI i Console korzystają z tego samego odczytu za pośrednictwem `stackHealthReading` i `healthLabel` z `@omnitron-dev/omnitron/stack-reading`.

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites** (`stack diagnose`) to osobna kontrola wstępna tylko do odczytu: wyjaśnia, czego wymagałoby lub co zmieniłoby uruchomienie. Nie uruchamia aplikacji i nie może określić stanu zdrowia przyszłego uruchomienia.

## Własność infrastruktury stosu {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` oraz diagnostyka stosu w Console badają uprawnienia do aprowizacji przed sprawdzeniem wywnioskowanych usług. W przypadku własności infrastruktury `controller` i `external` sekcja **Infrastructure ownership** wyjaśnia, kto odpowiada za aprowizację/migracje, a **Application connections** pozostaje w stanie **unknown** do momentu faktycznego sprawdzenia osiągalności punktu końcowego, poświadczeń i schematu. Węzeł nie tworzy zastępczych baz danych ani kontenerów, aby ten odczyt stał się zielony. Sprzeczne deklaracje infrastruktury lub brak powiązania źródła kontrolera blokują diagnostykę z podaniem przyczyny konfiguracyjnej. Zobacz [własność infrastruktury](./infrastructure.md#infrastructure-ownership).

## Połączenie RPC i replikacja {#rpc-connection-and-replication}

Uruchom `omnitron node check <id>` lub otwórz **Węzły → Diagnostyka**. Obie metody korzystają z tego samego odczytu połączenia. Działająca aplikacja, maszyna osiągalna przez SSH oraz działająca uwierzytelniona sesja RPC to odrębne obserwacje.

Widoki stosów i wydań raportują stan **Inwentarz zaobserwowany** lub **Inwentarz niedostępny**. Ten drugi oznacza, że kontroler nie mógł odczytać własności aplikacji; nie dowodzi to, że host lub transport jest offline. Topologia zachowuje ten węzeł jako **nieznany**, a `stack status` raportuje jego inwentarz jako **niezaobserwowany**. Użyj diagnostyki węzła, aby odróżnić awarię połączenia od niedostępnego właściciela procesu; replikacja może pozostawać aktywna nawet wtedy, gdy inwentarz aplikacji jest niedostępny.

| Obserwacja | Znaczenie i następny krok |
| --- | --- |
| Połączono bezpośrednio / przez SSH | Niedawny sygnał heartbeat RPC i zweryfikowane poświadczenie usługi; sprawdź replikację osobno |
| Otwieranie / uwierzytelnianie | Nawiązywanie połączenia jest w toku |
| Rozłączono / ponawianie próby | Odczytaj błąd transportu, błąd czyszczenia, czas następnej próby i numer próby |
| Nieaktualny heartbeat | Bieżąca osiągalność jest nieznana; stary udany ping nie świadczy o bieżącym stanie zdrowia |
| Nadrabianie zaległości | Dostarczanie jest aktywne, ale najstarszy oczekujący wpis ma co najmniej 60 sekund |
| Dostarczanie aktywne, wiek niedostępny | Starszy węzeł raportuje potwierdzenia odbioru, ale nie może potwierdzić wieku kolejki; zaktualizuj go, aby zweryfikować opóźnienie |
| Replikacja opóźniona | Wpisy oczekują, a od 60 sekund nie dotarło żadne potwierdzenie odbioru |
| Awaria replikacji | Sprawdź zgłoszony błąd odczytu, przyjmowania danych lub potwierdzenia; zakolejkowane wpisy pozostają oczekujące |
| Replikacja nieznana | Brak niedawnego uwierzytelnionego połączenia lub świeżego odczytu replikacji |

Węzeł główny (master) standardowo pobiera dane co 15 sekund. **Zsynchronizowano** oznacza pustą kolejkę. **Nadąża** wymaga zarówno niedawnego potwierdzenia odbioru, jak i najstarszego oczekującego wpisu młodszego niż 60 sekund. Samo świeże potwierdzenie nie wystarcza jako dowód: duże, stare zaległości nadal mogą być nadrabiane. Starsze węzły bez dowodu wieku kolejki wyświetlają stan **dostarczanie aktywne, wiek kolejki niedostępny**, zamiast zielonego stanu synchronizacji. Szczegóły diagnostyczne obejmują `oldestPendingAgeMs`, lokalny dla węzła `lastSyncAgeMs` (aby uniknąć rozbieżności zegarów) oraz `deliveryRatePerSecond` w kroczącym 60-sekundowym oknie, uwzględniającym czas bezczynności. Wliczane są wyłącznie nowo potwierdzone wiersze; zduplikowane potwierdzenia nie odświeżają postępu. Błędy odczytu bazy danych propagują się jako stan niedostępny, nigdy jako pusta kolejka. Starsze pole `connected` węzła podrzędnego (slave) reprezentuje jego opcjonalny kanał push i nie stanowi dowodu na replikację sterowaną przez węzeł główny. Nieudane żądanie statusu jest pokazywane jako **niedostępny**, wraz z przyczyną.

Opcjonalny przekaźnik telemetrii (relay) ma własną jawną obserwację, interpretowaną identycznie przez CLI i Console za pomocą `relayReading(data)` z `@omnitron-dev/omnitron/relay-reading`. Kontroler korzystający z lokalnego agregatora bazy danych raportuje **lokalna baza danych** bez wymagania zdalnego transportu. Zatrzymany przekaźnik, brakujący cel, awaria transportu lub odrzucone wpisy pozostają widoczne. Workery raportują **nie dotyczy**, ponieważ ich logi i metryki korzystają z trwałej skrzynki wychodzącej replikacji (outbox); sprawdź powyższe dowody potwierdzeń odbioru. Jest to jawna odpowiedź węzła, nigdy domniemanie na podstawie braku błędu usługi. Starsze węzły bez tego kontraktu, nieudane uwierzytelnienie oraz nieudane odczyty pozostają oznaczone jako **niedostępny** z podaniem przyczyny, bez fabrykowania liczników zerowej utraty danych.

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Zdarzenia rozłączenia Netron oraz błędy heartbeat wyzwalają ponowne łączenie z opóźnieniem wykładniczym (backoff) od 5 sekund do 2 minut. Czyszczenie peera i tunelu SSH działa niezależnie i ma łączny limit czasu wynoszący pięć sekund, dzięki czemu zawieszone zamykanie nie zablokuje ponownych prób. Zastępcze połączenie przechodzi ponowne uwierzytelnienie. Flaga `authenticated` przyjmuje wartość true dopiero po zaakceptowaniu poświadczenia usługi przez danego peera i resetuje się przy rozłączeniu. Odpowiedzi od poprzedniego peera nie mogą nadpisać jego stanu ani potwierdzić nowej pracy. Operacje RPC nie są ponawiane niejawnie; ponawianiu podlegają wyłącznie operacje jawnie oznaczone jako idempotentne i dopuszczające powtórzenie.

`OmnitronNodes.getMeshStatus()` zawiera pola `lastHeartbeat`, `lastError`, `reconnectAt`, `reconnectAttempt`, `cleanupError`, `syncStatus`, `syncStatusAt`, `lastSyncStatusError`, `lastPullError` oraz `lastPullAt`. Te znaczniki czasu opisują obserwacje, a nie gwarancje pomiędzy odpytaniami. Console odświeża otwarte okno diagnostyczne co pięć sekund i wstrzymuje żądania, gdy jest ono ukryte lub zajęte.

## Klasyczne usługi i ukończona praca {#classic-services-and-completed-work}

Aplikacje uruchamiane przez `script` deklarują `readiness` w swoim wpisie ekosystemu. Bez niej pozostają w stanie `degraded` z kodem `readiness_not_configured`: sam stan `online` nie potwierdza gotowości. Natywne aplikacje bootstrap korzystają z `hooks.onHealthCheck`; opcjonalne sondy HTTP mogą uzupełniać ten werdykt.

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

Sonda HTTP wymaga oczekiwanego statusu (domyślnie 200), odrzuca przekierowania i opcjonalnie dopasowuje dokładne pola JSON najwyższego poziomu. Sprawdza to zadeklarowany kontrakt, a nie wszystkie operacje biznesowe. Dla frontendu użyj `/` bez `expect`; dla usługi użyj pól domenowych. Rozmiar odpowiedzi jest ograniczony do 64 KiB; diagnostyka nigdy nie zawiera treści odpowiedzi ani parametrów zapytania URL. Poświadczenia w adresie URL są odrzucane.

Dla klasycznego workera działającego w tle zadeklaruj jedną sondę `heartbeat`:

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

Raportuj **po faktycznie ukończonej pracy**, a nie według timera niezależnego od tej pracy:

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

Awarie powinny publikować stan `unhealthy` wraz z nazwanymi nieudanymi testami i wskazówką naprawy. Początkowy raport `degraded` może wyjaśniać, że pierwszy cykl wciąż trwa. Oczekuj na zakończenie każdego zapisu; funkcja pomocnicza atomowo podmienia plik o uprawnieniach 0600. Poza nadzorcą (supervisorem), gdy ścieżka raportu nie jest skonfigurowana, jest to operacja pusta (no-op). Nie ma automatycznego zdrowego sygnału heartbeat. Ustaw limit świeżości tak, aby obejmował rzeczywistą pracę oraz jej normalny interwał bezczynności; brakujący, nieaktualny, uszkodzony lub pochodzący z przyszłości raport powoduje niepowodzenie testu gotowości.

Omnitron przekazuje do każdego klasycznego uruchomienia zmienne `OMNITRON_HEALTH_FILE` (rozwiązywaną względem `cwd` aplikacji) oraz świeże `OMNITRON_RUN_ID`. Wrappery muszą dziedziczyć te zmienne. Raport z wcześniejszego uruchomienia jest odrzucany. Inne języki mogą atomowo publikować ten sam kontrakt JSON w kodowaniu UTF-8:

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` to czas uniksowy w milisekundach w momencie ukończenia pracy; użyj rzeczywistego czasu, a nie tej przykładowej wartości. Raporty akceptują 1–32 nazwanych testów oraz maksymalnie 64 KiB. Dowiązania symboliczne i pliki specjalne są odrzucane. Ogólna awaria nie może zostać ukryta przez pozytywne wyniki testów. Workery bootstrapowe używają haka zdrowia Titan zamiast plików heartbeat.

Pomiary są wyzwalane na żądanie przez czytniki stanu zdrowia. Równoczesne odczyty współdzielą sondę; wyniki są buforowane przez `intervalMs` (domyślnie 5 sekund). Zmiana konfiguracji lub uruchomienia unieważnia tę pamięć podręczną. Przejścia stanów generują zdarzenia `application.readiness.changed` w logach demona. Polecenie CLI `health`, zadeklarowane sondy `health-check` oraz Console korzystają z tych samych pomiarów. Po dodaniu deklaracji heartbeat uruchom ponownie odpowiedniego workera, aby otrzymał zmienne kanału.

### Niezmienne wydania {#immutable-releases}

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

Scal to pole z istniejącą konfiguracją demona; nie zastępuj innych ustawień. Kontrolowany restart demona aktywuje tę konfigurację. Znaki wieloznaczne (wildcards) i wstrzykiwanie heartbeat są odrzucane. Jest to rozwiązanie rezerwowe, gdy aplikacja nie ma własnej deklaracji gotowości; deklaracja należąca do aplikacji ma pierwszeństwo. Natywny stan zdrowia domeny jest zawsze zachowywany. Nowe wydanie aplikacji powinno deklarować własny kontrakt, co pozwoli usunąć to rezerwowe obejście operatora podczas normalnego wdrożenia.

## Stan kontenerów i intencja stosu {#container-state-and-stack-intent}

Wskaźnik Dockera odczytuje stan z Dockera oraz lokalnego rejestru stosów. Kontenery włączonego lub działającego lokalnego stosu są wymagane: brakujące lub zatrzymane kontenery powodują niepowodzenie testu zdrowia. Kontrole zdrowia w stanie unhealthy lub starting pozostają widoczne. Czysto zatrzymany kontener znanego, wyłączonego lokalnego stosu jest raportowany jako celowo nieaktywny; jego stary, nieudany wynik healthcheck nie jest traktowany jako bieżąca awaria. Mechanizm ten nigdy nie uruchamia, nie usuwa ani nie odtwarza kontenerów. Zatrzymany kontener pominięty w **bieżącym inwentarzu uzgadniacza (reconciler)** jego aktywnego stosu jest raportowany jako wycofany. Sama zgodność nazwy stosu nie może dowodzić wycofania. Wycofany kontener, który nadal działa, pozostaje ostrzeżeniem, a brakujące wymagane kontenery nadal powodują błąd.

Nieznana własność stanowi ostrzeżenie, a nie dowód na to, że kontener jest zbędny. Niezaładowana konfiguracja, niezarejestrowane stosy oraz nieudane odczyty stanu docelowego pozostają jawne. Przed zmianą intencji sprawdź konfigurację projektu, uruchamianie stosu oraz logi kontenera. Niedostępność Dockera powoduje błąd wskaźnika nawet wtedy, gdy buforowany stan uzgadniacza (reconciler) deklarował gotowość. Wszystkie jednoczesne przyczyny awarii są zachowywane.

## Gotowość domenowa {#domain-readiness}

Stan procesu i gotowość odpowiadają na różne pytania. `online` oznacza, że nadzorowany proces działa. Worker z działającą pętlą zdarzeń może nadal nie być w stanie zapisać danych ani ukończyć swojej operacji biznesowej.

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

Nazwij uszkodzoną zależność lub strumień. Dołącz stabilny kod błędu, zaobserwowany warunek, wpływ na usługę oraz następną przydatną czynność diagnostyczną. Zwróć je w `checks[].message`; prywatny obiekt `details` nie jest przekazywany jako testy diagnostyczne. Demon poprzedza je prefiksem z nazwą aplikacji/procesu i przekazuje te same komunikaty do `omnitron health <app>` oraz widoku stanu zdrowia aplikacji w Console.

- Sprawdzaj pomyślnie wykonaną pracę i jej świeżość, a nie samą łączność. Redis może odpowiadać na `PING`, jednocześnie odrzucając zapisy z błędem OOM; kolektor może odbierać zdarzenia bez zapisywania żadnego z nich.
- Uwzględniaj każdy wymagany strumień. Brakujące wyniki, nieaktualne cykle i nieczytelne odpowiedzi nie mogą stawać się zdrowe poprzez pustą listę lub domyślny status.
- Zachowuj werdykt awarii workera podczas adaptowania starszego formatu stanu zdrowia. Nie awansuj go do stanu zdrowego tylko dlatego, że adapter nie potrafi zidentyfikować przyczyny.
- Loguj przejścia między awarią a powrotem do zdrowia za pomocą strukturalnego loggera Titan. Dołącz identyfikator zasobu i dowody, pomijaj niezmienione zdrowe odpytania oraz unikaj sekretów i surowych ładunków żądań.
- Przywracaj stan zdrowy dopiero po pomyślnym wykonaniu wymaganej pracy. Ponowne połączenie źródła może pozostawić okno danych niekompletne przez kilka minut; zachowaj to wyjaśnienie do czasu, aż okno stanie się użyteczne. Nie usuwaj dowodów awarii ani nie zmyślaj brakujących danych.

Aby zwinąć już ukończone testy domenowe w pojedynczy obiekt `AppHealthAnswer` bez powtarzania sond (z zachowaniem tolerowanych niekrytycznych awarii), użyj funkcji `aggregateAppHealth(checks, { running, nonCritical })` eksportowanej z `@omnitron-dev/omnitron/health`.

Aby zweryfikować wymagane tabele, kolumny i klucze obce PostgreSQL podczas uruchamiania bez wciągania środowiska uruchomieniowego demona Omnitron, zaimportuj samodzielny moduł sprawdzania schematu z `@omnitron-dev/omnitron/readiness` (reeksportowany z `@omnitron-dev/titan-database/readiness`):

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

W przypadku zarejestrowanych eksperymentów umieszczaj adaptery diagnostyczne poza niezmiennymi artefaktami workera. Weryfikuj przypięte artefakty przed aktywacją i po niej oraz restartuj wyłącznie dotkniętego workera. Odzyskiwanie operacyjne nie może po cichu tworzyć nowej implementacji pod istniejącą tożsamością eksperymentu.

## Nadzoruj konserwację za pomocą tego samego kontraktu kondycji {#supervise-maintenance-with-the-same-health-contract}

Zadeklaruj konserwację infrastruktury jako aplikację ekosystemu, gdy potrzebuje
niezależnego cyklu życia. Użyj Titan Scheduler do obsługi interwałów,
zapobiegania nakładaniu się wykonań oraz zamykania. Zwracaj nazwane kontrole
przez `onHealthCheck`, aby CLI i Console raportowały tę samą politykę, ostatnią
ukończoną próbę, pojemność zależności i działanie naprawcze. Samo tyknięcie
harmonogramu nie jest dowodem na to, że operacja zakończyła się powodzeniem.

W przypadku trwałego potoku strumieniowego bezpieczna polityka czyszczenia wymaga
zarówno granicy wieku, jak i potwierdzenia przez każdą grupę konsumentów.
Sprawdzaj pozycje grup oraz oczekujące wpisy atomowo wraz z usuwaniem; granica
obliczona na podstawie poprzedniej obserwacji może być już nieaktualna. Odmów
czyszczenia, gdy brakuje wymaganego konsumenta dziennika. Ogranicz zakres pracy
na cykl i ponawiaj próbę, ponownie obliczając granicę po utraconej odpowiedzi.
Ustawiaj domyślnie komponent konserwacyjny wielokrotnego użytku w tryb obserwacji;
aktywne usuwanie uczyń jawną polityką wdrożeniową.

Odzyskiwanie pojemności musi pozostać możliwe wtedy, gdy zwykłe zapisy są
odrzucane. Na przykład przycinanie strumienia w locie dołączone do `XADD` nie
może zwolnić pamięci, gdy Redis odrzuca cały zapis z błędem OOM. Przetestuj
niezależne czyszczenie w warunkach tej rzeczywistej awarii, a także przy
oczekujących wpisach, nieprzeczytanych zaległościach, wielu konsumentach oraz
tworzeniu konsumenta między obserwacją a wykonaniem. Wskaźnik pojemności musi
odczytywać budżet zapisu i zachowywać stan awarii do czasu wznowienia użytecznej
pracy.

Loguj przejścia stanów i ograniczone podsumowania wykonanej pracy, a nie każde
udane odpytanie. Prezentuj tryb wyłącznie obserwacji oraz zablokowane
czyszczenie jako zdegradowaną gotowość wraz z powodem zatrzymania danych.
Oddziel konserwację od niezmiennych artefaktów aplikacji, gdy zmiana polityki
operacyjnej nie może zmieniać zarejestrowanej implementacji eksperymentu.
Udokumentuj również własne limity retencji producenta; mechanizm ochronny
konserwacji nie może obiecywać silniejszych gwarancji niż cały potok.

## Jeden kontrakt niezależny od transportu {#one-transport-independent-contract}

Importuj z `@omnitron-dev/omnitron/diagnostics` albo z
`@omnitron-dev/titan/diagnostics` w samodzielnej aplikacji Titan.

- `DiagnosticFinding`: stabilne `id`, poziom ważności, tytuł, dowody oraz
  opcjonalny środek zaradczy.
- `DiagnosticEvent`: ustalenie diagnostyczne plus `eventId`, znacznik czasu,
  źródło, stan zgłoszony/rozwiązany oraz opcjonalne identyfikatory
  korelacji/zasobu.
- `DiagnosticSink.deliver(event)`: zwraca potwierdzenie zakolejkowania/duplikatu
  albo odrzuca.
- `describeError`: ograniczone, bezpieczne pod względem cykli formatowanie
  zagnieżdżonych przyczyn, w tym `AggregateError` i kodów sterowników baz danych.
  `describeError(error, 0, sensitiveValues)` redaguje również przekazane
  wartości poświadczeń przed przycięciem komunikatów lub zagnieżdżonych
  przyczyn; używaj go, gdy błąd podprocesu może zawierać poświadczenia jako
  argumenty pozycyjne.
- `sanitizeDiagnostic`: waliduje kontrakt, filtruje pola według listy
  dozwolonych, redaguje typowe formy poświadczeń oraz ogranicza rozmiar tekstu i
  dowodów przed dostarczeniem.

Przesyłaj wyłącznie fakty operacyjne. Redakcja poświadczeń jest warstwą obrony,
a nie przyzwoleniem na dołączanie ciał żądań, danych osobowych, literałów SQL czy
dowolnych metadanych. Surowe stosy wywołań, nagłówki i obiekty ładunków nie są
przekazywane przez adapter.

## Opcjonalny adapter powiadomień Titan {#optional-titan-notification-adapter}

Integracje specyficzne dla komunikatorów są celowo odseparowane. Uniwersalny
mostek korzysta ze skonfigurowanego transportu `titan-notifications`, jego
kolejki, polityki ponawiania oraz DLQ. Nie tworzy konkurencyjnego silnika
dostarczania i niczego nie wysyła, dopóki nie zostanie jawnie podpięty i
wywołany.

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
`operational.diagnostic` oraz metadanych `schemaVersion: 1`. Domyślnym kanałem
jest `diagnostics.operational`; zdarzenia krytyczne i błędy żądają priorytetu
pilnego/wysokiego. Deduplikacja wykorzystuje tożsamość zdarzenia oraz przejście
stanu w 24-godzinnym oknie transportowym. Używaj ponownie tej samej tożsamości
przy ponowieniach. Dostarczenie poza tym oknem może skutkować duplikatem, a
odbiorcy muszą pozostać idempotentni. Potwierdzenie zakolejkowania oznacza jedynie
akceptację przez brokera. Potwierdzenie przez konsumenta, ponowienia i obsługa
DLQ decydują o dalszym dostarczaniu; nie deklaruje się gwarancji dokładnie
jednokrotnego dostarczenia end-to-end.

`DiagnosticDeliveryError` oznacza brak konsumenta lub niepotwierdzoną
publikację. Awaria jednego strumienia odrzuca cały fan-out, nawet jeśli inne
strumienie go zaakceptowały. Ponów próbę z tą samą tożsamością zdarzenia:
potwierdzone strumienie zdeduplikują ponowienie, podczas gdy strumienie, które
zawiodły, mogą je przyjąć. Awarie Redis i nieprawidłowe potwierdzenia nigdy nie
są traktowane jako duplikaty. Przyczyny błędów transportu są zachowywane z
redakcją poświadczeń, włącznie z błędem obserwatora błędów występującym
równolegle z publikacją. Pozwala to istniejącemu trwałemu producentowi zachować
swój oczekujący rekord do czasu, aż wszystkie pasujące strumienie potwierdzą
zdarzenie.

Jawne klucze deduplikacji zachowują znaki interpunkcyjne poprzez kodowanie
procentowe. Podczas aktualizacji klucze wcześniej zmieniane przez podstawianie
znaku podkreślenia rozpoczynają nowe okno deduplikacji brokera. Idempotentność
konsumenta musi obejmować ponowienia przekraczające tę granicę wdrożenia.

## Podłącz istniejącą skrzynkę nadawczą alertów Omnitron {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` konwertuje ładunek `monitoring.alertSink`
na wspólny kontrakt. Wywołaj ją z udostępnionej metody skonfigurowanej jako
docelowy odbiornik alertów. Zachowuje ona stabilne tożsamości między
ponowieniami oraz tworzy osobne tożsamości zdarzeń dla aktywacji i rozwiązania
alertu.

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

Skrzynka nadawcza alertów dostarcza obecnie przejścia stanów alertów
krytycznych do skonfigurowanych odbiorników. Ten adapter nie przekazuje
automatycznie wszystkich linii logów ani ustaleń środowiska uruchomieniowego.
Jego znacznik czasu rejestruje moment odbioru w adapterze; oryginalna tożsamość
alertu pozostaje dostępna do korelacji. Routing do komunikatorów, poświadczenia,
polityka odbiorców i eskalacja leżą po stronie konsumenta i należy dodać je
osobno.

## Lista kontrolna wstrzykiwania awarii {#failure-injection-checklist}

Przetestuj odmowę dostępu, nieosiągalną bazę danych, błąd wycofywania
transakcji, brak konsumenta alertów, odrzuconą obsługę zdarzenia oraz odzyskiwanie
sprawności po każdej awarii przejściowej. Sprawdź pierwotną przyczynę, stan
kondycji i kod wyjścia, a następnie zweryfikuj, że ponowienia nie powtarzają
zatwierdzonych efektów. [Gwarancje migracji](migrations.md) opisują granice
transakcji i sum kontrolnych używane przez wszystkie warstwy frameworka.


## Wyczerpanie przestrzeni dyskowej i własność wykonania {#storage-exhaustion-and-execution-ownership}

Nieudany zapis stanu w tle jest obserwowany natychmiast i zachowywany przez
rezydującego właściciela. Nie staje się nieobsłużonym odrzuceniem obietnicy.
Migawki właściciela raportują oczekujące zapisy, liczbę nieudanych zapisów oraz
bieżący błąd utrwalania; `execution.state-persistence` udostępnia to samo
ustalenie w stanie kondycji CLI i Console. Późniejsza udana **pełna** migawka
lub wyczyszczenie może przywrócić trwałość bieżącego stanu. Do tego czasu
opróżnienie stanu właściciela zostaje odrzucone i nie można poświadczyć czystego
zamknięcia.

Wskaźnik kondycji `log-sinks` raportuje awarie docelowych miejsc backendu oraz
luki w bajtach. `execution.log-sinks` raportuje równoważne dowody
rezydującego właściciela. Zdrowe dzienniki nadal odbierają rekordy, gdy inne
miejsce docelowe jest pełne. Późniejsze udane zapisy nie wymazują wcześniejszych
niepotwierdzonych lub utraconych bajtów, a niestandardowy tekst błędu transportu
jest wykluczony z odpowiedzi kondycji. Sprawdź pojemność odbiorników i zachowane
dzienniki przed sformułowaniem twierdzenia o kompletności danych historycznych.

Sam zerowy kod wyjścia backendu nie dowodzi zamierzonego zamknięcia platformy.
Gdy właściciela już nie ma, nadzorca wymaga potwierdzenia `clean:true`
pasującego do obserwowanego PID właściciela i bieżącego rozruchu hosta, zanim
zakończy pracę ze statusem zatrzymania. Brudne, brakujące lub nieaktualne
potwierdzenie utrzymuje strażnika zablokowanego z powodem uzgadniania; nigdy nie
uruchamia on kolejnego właściciela ponad działającymi procesami aplikacji. Jeśli
nie można zapisać własnego pliku stanu nadzorcy, jego status prywatny zachowuje
ten błąd utrwalania w pamięci.

Na zarządzanych węzłach głównych z wirtualnymi `storageRoots` obiekt
`ControllerMetricsStorage` chroni rezerwy hosta, odraczając zapisy metryk
PostgreSQL poniżej progu rezerwy `1/16` (przy jednoczesnym utrzymaniu aktywnego
czyszczenia retencyjnego) oraz ograniczając powtarzające się okresowe wskaźniki
(`sampledOut` vs `droppedSamples`; zobacz
[ochronę rezerw hosta wirtualnego](./observability.md#virtual-host-reserve-protection)).
Zaufane harmonogramy zadań wsadowych wspierane przez
[`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) zgłaszają
`StorageJournalFullError` (`reason: 'limit' | 'storage'`), gdy osiągnięty
zostanie limit przestrzeni lub slotów dziennika, zachowują gotowe wersjonowane
rezerwacje mimo odmów wynikających z braku pojemności aż do zweryfikowanego
wycofania przez `declineReady`, udostępniają `recoverCommitted` (z opcjonalnym
przypisaniem wyłącznej sesji odbiorcy przez `guardStorageRecovery` /
`readStorageRecovery` oraz `storageRecoveryDigest`), włączane opcjonalnie
potwierdzenia zatwierdzenia `retainCommit: true` (`readCommitted` i
`acknowledgeStorageCommit` współdzielące 256 slotów kontrolera), a także metody
tylko do odczytu `readObligation` i `readClaim` (dla udokumentowanych zatwierdzeń
`storage-job/2`) na `TrustedJournal`, uzgadniają przerwane zgłoszenia przez
`reconcile(id)` na uchwycie `bindStorageJob(...)` bez wydawania nowych
rezerwacji oraz podłączają dedykowanych zaufanych workerów przez
`@omnitron-dev/omnitron/storage-bootstrap`.
